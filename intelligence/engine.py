"""Evidence-first daily video intelligence for independent creator markets.

All observations are dated public YouTube counters. No LLM claims, inferred
cross-platform reach or extrapolated 24/48/72-hour views. Scoring is withheld
until there are enough comparable same-creator, same-format, same-age peers.
"""
from __future__ import annotations

import json
import statistics
from datetime import date, timedelta
from pathlib import Path

MIN_PEERS = 5
HIGH_CONFIDENCE_PEERS = 10
MIN_BASELINE_VIEWS = 200
MAX_VIDEO_AGE_DAYS = 14
MAX_SNAPSHOT_STALENESS_DAYS = 2
SOURCE = "YouTube Data API v3 · dated cumulative video counters"


def read_snapshots(folder: Path) -> list[dict]:
    """Deduplicate dated monthly archives. Invalid/missing folders stay empty."""
    if not folder.exists():
        return []
    dated = {}
    for path in sorted(folder.glob("????-??.json")):
        try:
            rows = json.loads(path.read_text(encoding="utf-8")).get("snapshots", [])
        except (OSError, ValueError, AttributeError):
            continue
        for snap in rows:
            try:
                day = date.fromisoformat(snap["date"])
            except (KeyError, ValueError, TypeError):
                continue
            if isinstance(snap.get("channels"), list):
                dated[day.isoformat()] = snap
    return [dated[k] for k in sorted(dated)]


def number(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x >= 0


def daily_index(snapshots):
    """One record per video/date, never equate missing with zero."""
    indexed = {}
    for snap in snapshots:
        stamp = snap["date"]
        for channel in snap.get("channels", []):
            cid = channel.get("id")
            if not cid:
                continue
            for video in channel.get("videos", []):
                vid = video.get("id")
                published = video.get("publishedAt")
                if not vid or not isinstance(published, str):
                    continue
                try:
                    if date.fromisoformat(published[:10]) > date.fromisoformat(stamp):
                        continue
                except ValueError:
                    continue
                indexed.setdefault(cid, {}).setdefault(vid, {})[stamp] = {
                    "views": video.get("views"),
                    "likes": video.get("likes"),
                    "comments": video.get("comments"),
                    "kind": video.get("kind"),
                    "publishedAt": published[:10],
                    "partial": bool(channel.get("partial")),
                    "title": str(video.get("title") or "")[:240],
                    "thumbnailUrl": video.get("thumbnailUrl"),
                    "durationSeconds": video.get("durationSeconds"),
                }
    return indexed


def age_days(stamp, published):
    return (date.fromisoformat(stamp) - date.fromisoformat(published)).days


def closest_observation(versions, age, published):
    """Matched age band ±1d. At most one observation per distinct older video."""
    candidates = []
    for stamp, value in versions.items():
        if not number(value.get("views")) or value.get("partial"):
            continue
        diff = abs(age_days(stamp, published) - age)
        if diff <= 1:
            candidates.append((diff, stamp, value["views"]))
    if not candidates:
        return None
    return min(candidates, key=lambda x: (x[0], x[1]))[2]


def comparable_peers(channel_videos, target_id, published, kind, age):
    samples = []
    for vid, versions in channel_videos.items():
        if vid == target_id:
            continue
        values = list(versions.values())
        if not values:
            continue
        peer = values[-1]
        if peer.get("kind") != kind or peer.get("publishedAt", "") >= published:
            continue
        matched = closest_observation(versions, age, peer["publishedAt"])
        if matched is not None:
            samples.append(matched)
    return samples


def measured_delta(versions, current_day, horizon):
    """Increment measured across ~horizon days, not a publication-age estimate."""
    current = versions.get(current_day)
    if not current or not number(current.get("views")):
        return None
    goal = date.fromisoformat(current_day) - timedelta(days=horizon)
    matches = []
    for stamp, earlier in versions.items():
        offset = (goal - date.fromisoformat(stamp)).days
        if 0 <= offset <= 1 and number(earlier.get("views")):
            if current["views"] >= earlier["views"]:
                matches.append((offset, stamp, current["views"] - earlier["views"]))
    return min(matches, key=lambda x: (x[0], x[1]))[2] if matches else None


def recent_outliers(creators, snapshots):
    if not snapshots:
        return [], {"snapshotCount": 0, "trackedVideos": 0,
                    "eligibleVideos": 0, "ratedVideos": 0,
                    "coverage": "missing", "asOf": None}
    latest = snapshots[-1]
    asof = latest["date"]
    by_channel = {x.get("id"): x for x in latest.get("channels", [])}
    history = daily_index(snapshots)
    result = []
    tracked = eligible = 0
    for creator in creators:
        if creator.get("benchmark"):
            continue
        channel = by_channel.get(creator["id"])
        if not channel:
            continue
        cid = creator["id"]
        for v in channel.get("videos", []):
            if v.get("kind") not in ("long", "brief") or not number(v.get("views")):
                continue
            try:
                age = age_days(asof, v.get("publishedAt", "")[:10])
            except ValueError:
                continue
            if age < 1 or age > MAX_VIDEO_AGE_DAYS:
                continue
            tracked += 1
            kind = v["kind"]
            pub = v["publishedAt"][:10]
            # A partial inventory cannot support a distributional claim.
            if channel.get("partial"):
                continue
            eligible += 1
            peers = comparable_peers(history.get(cid, {}), v["id"], pub, kind, age)
            baseline = statistics.median(peers) if len(peers) >= MIN_PEERS else None
            if baseline is not None and baseline < MIN_BASELINE_VIEWS:
                baseline = None
            ratio = round(v["views"] / baseline, 2) if baseline else None
            signal = ("breakout" if ratio is not None and ratio >= 2.5 else
                      "rising" if ratio is not None and ratio >= 1.5 else
                      "expected" if ratio is not None else "insufficient_baseline")
            versions = history.get(cid, {}).get(v["id"], {})
            row = {
                "id": v["id"], "creatorId": cid, "creator": creator.get("name"),
                "market": creator.get("market"), "format": kind,
                "url": "https://www.youtube.com/watch?v=" + v["id"],
                "title": str(v.get("title") or "")[:240],
                "thumbnailUrl": v.get("thumbnailUrl"),
                "durationSeconds": v.get("durationSeconds"),
                "topics": [],
                "publishedAt": pub, "asOf": asof, "ageDays": age,
                "viewsLifetime": v["views"], "likesLifetime": v.get("likes"),
                "commentsLifetime": v.get("comments"),
                "sampleCount": len(peers), "medianAtSameAge": baseline,
                "outlierRatio": ratio, "signal": signal,
                "confidence": ("high" if len(peers) >= HIGH_CONFIDENCE_PEERS
                               else "medium" if baseline else "insufficient"),
                "viewsGained24h": measured_delta(versions, asof, 1),
                "viewsGained48h": measured_delta(versions, asof, 2),
                "viewsGained72h": measured_delta(versions, asof, 3),
                "method": "Distinct older uploads from the same channel/format observed at age ±1 day",
            }
            # Measured consecutive day-on-day velocity, NOT a claim about the
            # first 24h since upload (our snapshots are dated, not hourly).
            prior_day=(date.fromisoformat(asof)-timedelta(days=1)).isoformat()
            previous_day_gain=measured_delta(versions, prior_day, 1)
            current_day_gain=row["viewsGained24h"]
            ratio_velocity=(round(current_day_gain/previous_day_gain,2)
                if previous_day_gain and current_day_gain is not None else None)
            row["previous24hGain"]=previous_day_gain
            row["dayOnDayVelocityRatio"]=ratio_velocity
            row["velocitySignal"]=(
                "accelerating" if ratio_velocity is not None
                    and ratio_velocity>=1.3 and current_day_gain>=100 else
                "steady_or_slower" if ratio_velocity is not None else
                "insufficient_history"
            )
            result.append(row)
    result.sort(key=lambda v: (
        0 if v["signal"] == "breakout" else 1 if v["signal"] == "rising" else 2 if v["outlierRatio"] is not None else 3,
        -(v["outlierRatio"] or 0), -(v["viewsGained72h"] or 0), -v["viewsLifetime"]))
    return result, {
        "snapshotCount": len(snapshots), "trackedVideos": tracked,
        "eligibleVideos": eligible,
        "ratedVideos": sum(v["outlierRatio"] is not None for v in result),
        "breakouts": sum(v["signal"] == "breakout" for v in result),
        "asOf": asof,
        "coverage": "observed" if result else "insufficient",
        "source": SOURCE,
    }


def build_intelligence(creators, video_snapshots, previews=None, *, market="es", today=None,
                       channel_snapshots=None, external_videos=None, external_market=None):
    """Deterministic source-grounded briefing, never a fabricated AI analysis."""
    rows, quality = recent_outliers(creators, video_snapshots)
    from intelligence.editorial import classify_title, multi_creator_topics, three_week_channel_acceleration
    for item in rows:
        item["market"] = market
        item["topics"] = classify_title(item.get("title", ""))
    indexed = {c["id"]: c for c in creators if not c.get("benchmark")}
    ranked = list((previews or {}).get("windows", {}).get("30", []))
    momentum = [x for x in ranked
                if x.get("key") in indexed
                and number(x.get("gainedViews")) and x["gainedViews"] >= 100000
                and isinstance(x.get("progressPct"), (int, float)) and x["progressPct"] >= 25]
    momentum.sort(key=lambda x: (x["progressPct"], x["gainedViews"]), reverse=True)
    opportunities = []
    for x in rows:
        if x["signal"] not in ("breakout", "rising"):
            continue
        opportunities.append({
            "type": "outlier", "priority": "high" if x["signal"] == "breakout" else "medium",
            "creatorId": x["creatorId"], "videoId": x["id"], "title": x["creator"],
            "headline": "Video above channel's historical same-age median",
            "action": "Inspect topic and format; validate audience fit before outreach",
            "evidence": {"ratio": x["outlierRatio"], "peerVideos": x["sampleCount"],
                         "viewsLifetime": x["viewsLifetime"], "publishedAt": x["publishedAt"],
                         "kind": x["format"]},
            "confidence": x["confidence"],
        })
    for x in momentum[:8]:
        opportunities.append({
            "type": "momentum", "priority": "medium", "creatorId": x["key"],
            "title": x.get("name", indexed[x["key"]].get("name")),
            "headline": "Channel view velocity is increasing",
            "action": "Review recent content and compare long-form vs short-form performance",
            "evidence": {"views30": x["gainedViews"], "progress30": x["progressPct"],
                         "asOf": x.get("asOf")},
            "confidence": "measured_channel_counters",
        })
    asof = quality.get("asOf")
    now = today if isinstance(today, date) else date.today()
    stale_days = (now - date.fromisoformat(asof)).days if asof else None
    warnings = []
    if not asof:
        warnings.append("No dated video captures. Video outlier scoring is unavailable.")
    elif stale_days is not None and stale_days > MAX_SNAPSHOT_STALENESS_DAYS:
        warnings.append("Last video snapshot is older than 2 days; alerts are not live.")
    if quality["trackedVideos"] > quality["ratedVideos"]:
        warnings.append("Some videos lack 5 comparable same-age earlier uploads; scores withheld, not zero.")
    if quality["eligibleVideos"] < quality["trackedVideos"]:
        warnings.append("Channels with partial video inventory are excluded from outlier scoring.")
    titled=sum(bool(x.get("title")) for x in rows)
    if rows and titled<len(rows):
        warnings.append("Some historical video captures have no public title yet; topic discovery is incomplete.")

    # Identical creator cohorts remain isolated; only the *topic convergence*
    # calculation uses independent market evidence, never pooled view counts.
    foreign=[]
    if external_videos:
        foreign=[{**x, "market":external_market or "other",
                  "topics":classify_title(x.get("title",""))}
                 for x in external_videos]
        if asof:
            foreign=[x for x in foreign if x.get("asOf") and
                     0 <= (date.fromisoformat(asof)-date.fromisoformat(x["asOf"])).days <= 2]
    topics=multi_creator_topics([*rows,*foreign],asof=asof)
    weekly=three_week_channel_acceleration(channel_snapshots or [], indexed)

    # A daily alert is NEW only if the same evidence-qualified signal was not
    # present in the preceding dated archive. Continuing alerts are labelled
    # explicitly and are not pushed as novel each morning.
    previous_rows=[]
    if len(video_snapshots)>=2:
        previous_rows,_=recent_outliers(creators,video_snapshots[:-1])
    previous_keys={(x["id"],x["signal"]) for x in previous_rows
                   if x["signal"] in ("breakout","rising")}
    signals=[]
    for x in rows:
        if x["signal"] not in ("breakout","rising"):continue
        key=(x["id"],x["signal"])
        signals.append({
            "id":"video:"+market+":"+x["id"],"kind":"video",
            "status":"ongoing" if key in previous_keys else "new",
            "severity":"high" if x["signal"]=="breakout" else "medium",
            "creator":x["creator"],"creatorId":x["creatorId"],
            "title":x.get("title") or x["creator"],
            "signal":x["signal"],"ratio":x["outlierRatio"],"videoId":x["id"],
            "sourceDate":asof,"url":x["url"],"market":market,
        })
    # Display at most one video per creator for an editorially useful top 3.
    signals.sort(key=lambda x:(x["status"]!="new",x["severity"]!="high",
                               -(x["ratio"] or 0),x["id"]))
    digest=[];selected=set()
    for x in signals:
        if x["creatorId"] in selected:continue
        digest.append(x);selected.add(x["creatorId"])
        if len(digest)>=3:break

    # Multidimensional analyst cards expose observed facts and hypotheses
    # separately. No three-week acceleration is asserted without four real
    # dated channel counter endpoints.
    video_by_id={x["id"]:x for x in rows}
    analyst=[]
    for alert in digest:
        x=video_by_id[alert["videoId"]]
        facts=[
            {"es":f"Vídeo con {x['outlierRatio']}× la mediana de {x['sampleCount']} publicaciones comparables.",
             "en":f"Video at {x['outlierRatio']}× the median of {x['sampleCount']} comparable uploads.",
             "sources":[x["url"]]},
            {"es":f"Captura del {asof}; {x['viewsLifetime']} vistas acumuladas.",
             "en":f"Snapshot {asof}; {x['viewsLifetime']} lifetime views.",
             "sources":[x["url"]]},
        ]
        if x.get("viewsGained24h") is not None:
            facts.append({
                "es":f"+{x['viewsGained24h']} vistas entre las últimas capturas diarias comparables.",
                "en":f"+{x['viewsGained24h']} views between comparable daily captures.",
                "sources":[x["url"]]})
        state=weekly.get(x["creatorId"],{})
        if state.get("accelerating"):
            facts.append({
                "es":f"Tres intervalos semanales completos con vistas ganadas crecientes: {state['weeklyViews']}.",
                "en":f"Three complete successive weekly periods with increasing gained views: {state['weeklyViews']}.",
                "sources":["https://www.youtube.com/channel/"+x["creatorId"]]})
        tags=classify_title(x.get("title",""))
        analyst.append({
            "id":alert["id"],"creatorId":x["creatorId"],"creator":x["creator"],
            "videoId":x["id"],"title":x.get("title"),"market":market,
            "status":alert["status"],"confidence":x["confidence"],
            "facts":facts,"topics":tags,
            "hypothesisEs":("El tema mencionado en el título podría estar generando interés; el ratio por sí solo no demuestra la causa."
                if tags else "El formato o el enfoque editorial podrían merecer una prueba; el ratio no explica la causa."),
            "hypothesisEn":("The topic mentioned in the title may be attracting interest; the ratio alone does not establish why."
                if tags else "The format or editorial angle may merit testing; the ratio does not establish causation."),
            "unknownEs":"Sin CTR, retención, geografía, afinidad de marca ni conversiones verificadas.",
            "unknownEn":"No verified CTR, retention, geography, brand fit or conversions.",
            "actionEs":"Inspeccionar el vídeo y su audiencia antes de proponer una colaboración.",
            "actionEn":"Review the video and its audience before proposing a collaboration.",
            "sources":[x["url"],"https://www.youtube.com/channel/"+x["creatorId"]],
        })
    return {
        "schema": 1, "market": market, "generatedAt": now.isoformat(),
        "videoAsOf": asof, "channelAsOf": (previews or {}).get("asOf"),
        "method": SOURCE, "live": False, "quality": {**quality, "staleDays": stale_days},
        "videos": rows, "opportunities": opportunities,
        "topicTrends": topics,"weeklyEvidence":weekly,
        "dailyAlerts":signals,"dailyTop3":digest,"analyst":analyst,
        "editorial": {"source":"public video title only","llmStatus":"not_configured",
                      "interpretation":"Measured facts, tentative hypotheses and missing evidence are distinct."},
        "briefing": {
            "breakouts": len([x for x in opportunities if x["type"] == "outlier" and x["priority"] == "high"]),
            "acceleratingChannels": len(momentum),
            "nextActions": opportunities[:7],
            "warnings": warnings,
            "interpretation": "Rule-based evidence digest; not AI-generated forecasts, commercial fit or campaign ROI.",
        },
    }
