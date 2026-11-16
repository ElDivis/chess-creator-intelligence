"""Transparent 12-account audit of the English-market provisional Creator Rating.

Only public channel and upload counters. Separate observed facts from
calculation caveats. Never fill missing ratings or infer partnership ROI.
"""
from __future__ import annotations
from datetime import date, timedelta
from markets.history import load_series, counter_pair


def number(x):
    return type(x) in (int, float) and x >= 0


def count_revisions(series, days, end):
    if not end or not series:
        return 0
    start=(date.fromisoformat(end)-timedelta(days=days)).isoformat()
    dates=sorted(k for k in series.get("dates",{}) if start <= k <= end)
    return sum(series["dates"][b]["views"] < series["dates"][a]["views"]
               for a,b in zip(dates,dates[1:]))


def build_audit(roster, ranking, radar, snapshot, market_data):
    sample_by_id={v["id"]:v for v in snapshot.get("channels",[])}
    registered={c["id"]:c for c in roster.get("channels",[])}
    periods={p:{r["key"]:r for r in ranking["vidiqPreview"]["windows"][p]} for p in ("7","30")}
    verified=ranking["rating4"]["youtube"]
    historical=load_series(ids=set(registered))
    radar_by_id={c["id"]:c for c in radar.get("creators",[])}
    rows=[]
    for c in roster["channels"]:
        cid=c["id"]
        p7=periods["7"].get(cid,{})
        p30=periods["30"].get(cid,{})
        full=sample_by_id.get(cid,{"videos":[],"partial":True})
        samples=full.get("videos",[])
        at=snapshot.get("date")
        cutoff=(date.fromisoformat(at)-timedelta(days=30)).isoformat() if at else None
        recent=[x for x in samples if x.get("publishedAt") and
                x["publishedAt"][:10]>=cutoff] if cutoff else []
        recent_type={k:sum(x.get("kind")==k for x in recent)
                     for k in ("long","brief","live")}
        quality=p30.get("observedEngagement") or {}
        dimensions=p30.get("dimensions") or {}
        subs_precision=p30.get("subscriberRounding") or {}
        radar_row=radar_by_id.get(cid,{})
        consistency=radar_row.get("consistency") or {}
        series=historical.get(cid,{})
        end=p30.get("asOf") or max(series.get("dates",{}),default=None)
        def benchmark_window(days, latest=end):
            return counter_pair(series,(date.fromisoformat(latest)-timedelta(days=days)).isoformat(),
                                latest,with_tolerance=True) if latest else None
        fallback30=benchmark_window(30) if c.get("benchmark") else None
        fallback7=benchmark_window(7) if c.get("benchmark") else None
        recent_changes=count_revisions(series,30,end)
        total_changes=count_revisions(series,687,end)
        flags=[]
        if c.get("benchmark"):
            flags.append("Corporate benchmark: retained for context, excluded from creator ratings")
        if full.get("partial"):
            if p30.get("paginationRecovered30d"):
                flags.append("65-day upload inventory is partial, but all recent 30-day uploads are covered; provisional score is allowed with explicit pagination evidence")
            else:
                flags.append("30-day video inventory incomplete: provisional score deliberately withheld")
        if not recent:
            flags.append("No observed uploads in the past 30 days: catalog-driven channel traffic cannot supply recent engagement")
        elif recent_type["brief"] and not recent_type["long"]:
            flags.append("All recent eligible videos are <=180 seconds: no evidence for long-video performance")
        if recent_type["live"] >= 8 and recent_type["live"] >= recent_type["brief"]+recent_type["long"]:
            flags.append("Live-heavy channel: livestreams excluded from interaction sample while channel reach includes them")
        if recent_type["brief"] >= 3*max(1,recent_type["long"]):
            flags.append("Short-form-heavy publishing mix; <=180s is a duration proxy, not verified YouTube Shorts metadata")
        if number(dimensions.get("visibility")) and dimensions["visibility"]>=99.9:
            flags.append("Visibility saturates at 100; compare absolute 30-day views alongside the score")
        ratio=quality.get("sampleToChannelRatio")
        if number(ratio) and ratio<.25:
            flags.append("Low recent-upload sample/channel ratio: measured with lifetime views, NOT true 30-day traffic coverage")
        if number(ratio) and ratio>1:
            flags.append("Recent-upload lifetime views exceed dated channel gain; numerator and denominator cover different periods")
        if subs_precision.get("width",0)>3:
            flags.append("Subscriber counter rounding materially affects community-acquisition contribution")
        if number(p30.get("scoreWeightSpread")) and p30["scoreWeightSpread"]>=3:
            flags.append("Creator Rating sensitive to assumed long-form weighting (1–4x)")
        if recent_changes:
            flags.append(f"{recent_changes} downward channel-view counter revision(s) in the latest 30-day interval")
        elif total_changes:
            flags.append(f"{total_changes} historical downward channel-view counter revision(s), outside the latest 30-day window")
        if not number(p30.get("rating")) and not c.get("benchmark"):
            statuses={
                "missing_engagement_sample":"No eligible recent long/short uploads",
                "missing_interactions":"Incomplete like/comment fields on observed uploads",
                "too_few_videos":"Fewer than 3 usable video samples",
                "too_few_sample_views":"Fewer than 10,000 format-weighted sample views",
                "unrepresentative_sample":"Recent-upload sample falls below the 15% lifetime/period proxy threshold",
                "unreliable_upload_count":"Historical channel video counters have catalog adjustments",
                "missing_previous_period":"Insufficient two adjacent comparable reach windows",
                "missing_subscriber_change":"No comparable subscriber counter change",
                "counter_anomaly":"Net channel view counter declined in the chosen period",
            }
            flags.insert(0,"Rating unavailable: "+statuses.get(p30.get("status"),p30.get("status","Missing compatible evidence")))
        elif not c.get("benchmark") and p30.get("confidence")=="low":
            flags.insert(0,"Provisional rating · low confidence; not comparable to a verified score")
        elif not c.get("benchmark"):
            flags.insert(0,"Provisional rating · medium confidence; per-video increment history is still incomplete")
        row={
            "id":cid,"name":c["name"],"benchmark":bool(c.get("benchmark")),
            "url":c.get("url"),"sourceDate":end,
            "gainedViews7":p7.get("gainedViews") if not c.get("benchmark") else (fallback7 or {}).get("views"),
            "gainedViews30":p30.get("gainedViews") if not c.get("benchmark") else (fallback30 or {}).get("views"),
            "previousViews30":p30.get("previousViews"),
            "progress30":p30.get("progressPct"),
            "subscribersGained30":p30.get("subscribersGained") if not c.get("benchmark") else (fallback30 or {}).get("subs"),
            "videoCountNet30":p30.get("uploads") if not c.get("benchmark") else (fallback30 or {}).get("uploads"),
            "creator7":p7.get("rating"),"creator30":p30.get("rating"),
            "creatorStatus7":p7.get("status"),"creatorStatus30":p30.get("status"),
            "confidence30":p30.get("confidence"),
            "verified7":verified["7"].get(cid,{}).get("rating"),
            "verified30":verified["30"].get(cid,{}).get("rating"),
            "verifiedTrend30":verified["30"].get(cid,{}).get("trendRating"),
            "verifiedConsistency30":verified["30"].get(cid,{}).get("consistencyRating"),
            "dimensions30":dimensions,
            "sensitivity30":p30.get("weightSensitivity"),
            "spread30":p30.get("scoreWeightSpread"),
            "subscriberPrecision":subs_precision,
            "engagementRatePct":p30.get("engagementRate"),
            "longSharePct":round(100*quality["longShare"],1) if number(quality.get("longShare")) else None,
            "sampleRatioPct":round(100*ratio,1) if number(ratio) else None,
            "evidenceStrength":p30.get("formatEvidenceStrength"),
            "effectiveMultiplier":p30.get("effectiveFormatMultiplier"),
            "sampleN":quality.get("n"),"sampleViews":quality.get("views"),
            "sampleWeightedViews":quality.get("weightedViews"),
            "sampleBasis":quality.get("basis"),
            "observedTotal":len(samples),"inventoryPartial":bool(full.get("partial")),
            "recent30InventoryComplete":bool(p30.get("recent30InventoryComplete")),
            "paginationRecovered30d":bool(p30.get("paginationRecovered30d")),
            "recentFormats":recent_type,
            "counterRevisions30":recent_changes,
            "historicalCounterRevisions":total_changes,
            "radarConsistency7":consistency.get("7"),
            "radarConsistency30":consistency.get("30"),
            "flags":flags,
        }
        rows.append(row)
    scored=[r for r in rows if not r["benchmark"] and number(r["creator30"])]
    coverage={
      "market":"en","asOf":snapshot.get("date"),"channels":len(rows),
      "creatorChannels":len(rows)-sum(r["benchmark"] for r in rows),
      "benchmarks":sum(r["benchmark"] for r in rows),
      "provisional30":len(scored),
      "mediumConfidence30":sum(r["confidence30"]=="medium" for r in scored),
      "lowConfidence30":sum(r["confidence30"]=="low" for r in scored),
      "verified30":sum(number(r["verified30"]) for r in rows),
      "withDatedReach30":sum(number(r["gainedViews30"]) for r in rows if not r["benchmark"]),
      "partialInventories":sum(r["inventoryPartial"] for r in rows),
      "withRecentContent":sum(r["recentFormats"]["long"]+r["recentFormats"]["brief"]>0 for r in rows),
      "counterRevisionsIn30":sum(r["counterRevisions30"] for r in rows),
    }
    return {
      "coverage":coverage,"creators":rows,
      "methodology":{
        "weights":{"visibility":.40,"engagement":.35,"progress":.15,"regularity":.10},
        "engagementParts":{"likesAndComments":.70,"netSubscriberAcquisition":.30},
        "formatWeight":{"longVideos":3,"briefVideos":1,"comments":3,"live":"excluded from reaction sample"},
        "basis":"Dated vidIQ channel counters for reach (public), current YouTube API lifetime reactions on recent uploads for provisional engagement",
        "limits":[
          "12 accounts: 11 creator/editorial channels and Chess.com as non-scored corporate benchmark",
          "0–100 provisional Creator Rating is NOT verified; per-video reactions were not historically observed on 2 comparable dates",
          "Recent-upload lifetime views divided by channel 30d views is only a sampling heuristic, not a true coverage percentage",
          "Brief videos <=180s are a proxy for Shorts, not the official Shorts category",
          "Absolute audience reach does not scale indefinitely inside the 0–100 visibility dimension (15m monthly saturates)",
          "Subscriber counts are rounded; modeled community-acquisition points can carry substantial uncertainty",
          "Radar weekly stability is a separate statistical observation, not a verified Consistency Rating",
          "One upload snapshot: reach history does not replace dated historical engagement",
        ],
      },
    }
