"""Editorial Creator Rating 0–100, with independent evidence and confidence.

No percentile in the rating formula. Requires THREE comparable dated snapshots
for two adjacent equal windows, PLUS genuine likes/comments and publishing data.
YouTube reach uses full channel counter deltas; Instagram reach uses the observable
Reels sample, never estimated platform-wide reach. Missing != zero.
"""
from __future__ import annotations
import math
from datetime import date
from creator_rankings import (
    archive_snapshots, baseline, metric_sample, n, name_key, ALIASES
)

WEIGHTS = {"progress": .35, "visibility": .30, "engagement": .25, "regularity": .10}
MIN_INTERACTION_COVERAGE = .80
MIN_OBSERVED_VIEWS = 1000
MIN_YT_TRAFFIC_COVERAGE = .30
WINDOWS = (7, 30)


def interpolate(value, anchors):
    if value <= anchors[0][0]:
        return float(anchors[0][1])
    for (x0, y0), (x1, y1) in zip(anchors, anchors[1:]):
        if value <= x1:
            return y0 + (y1 - y0) * (value - x0) / (x1 - x0)
    return float(anchors[-1][1])


def rubric(views, previous, eng_rate, uploads, prior_uploads, days, weighted_views=None):
    """Return four editorial dimensions, each 0–100, or None on missing data."""
    if not all(n(x) for x in (views, previous, eng_rate, uploads, prior_uploads)):
        return None
    # Previous-period denominator floor prevents explosive percentages from 0–100 views.
    relative = (views - previous) / max(previous, 1000)
    progress = interpolate(relative, [(-.5, 0), (-.2, 25), (0, 50),
                                     (.25, 70), (.5, 85), (1, 100)])
    month_equivalent = (weighted_views if n(weighted_views) else views) * 30 / days
    reach = interpolate(math.log10(1 + month_equivalent), [
        (0, 0), (math.log10(1001), 15), (math.log10(10001), 35),
        (math.log10(100001), 60), (math.log10(1000001), 85),
        (math.log10(5000001), 100),
    ])
    eng = interpolate(eng_rate * 100, [(0, 0), (1, 20), (2, 35),
                                      (4, 55), (8, 85), (12, 100)])
    monthly_uploads = uploads * 30 / days
    cadence = interpolate(monthly_uploads, [(0, 0), (1, 35), (2, 55),
                                             (4, 70), (7, 85), (12, 95), (20, 100)])
    # Discourage irregular one-off bursts, but don't reward raw volume too heavily.
    stability = (min(1, uploads / prior_uploads) if prior_uploads > 0
                 else (1 if uploads > 0 else 0))
    regularity = cadence * (.75 + .25 * stability)
    return {"progress": round(progress, 1), "visibility": round(reach, 1),
            "engagement": round(eng, 1), "regularity": round(regularity, 1)}


def indexed_channels(snap):
    return {r.get("id"): r for r in snap.get("channels", [])}


def as_videos(snapshot, key, platform):
    if platform == "youtube":
        row = indexed_channels(snapshot).get(key)
        if not row:
            return None, False
        return row.get("videos") or [], not row.get("partial", True)
    profile = snapshot.get("profiles", {}).get(key)
    if not profile:
        return None, False
    videos = []
    for reel_id, reel in snapshot.get("reels", {}).items():
        if reel.get("handle") == key:
            videos.append({"id": reel_id, "kind": "brief", "publishedAt": reel.get("published"),
                           "views": reel.get("views"), "likes": reel.get("likes"),
                           "comments": reel.get("comments")})
    return videos, bool(profile.get("completeWindow"))


def count_posts(videos, start, end):
    if videos is None:
        return None
    return len({v.get("id") for v in videos
                if v.get("publishedAt") and start < v["publishedAt"] <= end and
                v.get("kind") in ("long", "brief")})


def channel_views(a, b, key):
    old = indexed_channels(a).get(key)
    new = indexed_channels(b).get(key)
    if not old or not new:
        return None
    v0, v1 = old.get("views"), new.get("views")
    return v1 - v0 if n(v0) and n(v1) and v1 >= v0 else None


def status(reason, current_date=None, base_date=None):
    return {"rating": None, "status": reason, "confidence": "insufficient",
            "dimensions": None, "currentDate": current_date,
            "baseDate": base_date, "previousBaseDate": None,
            "ratingChange": None, "history": []}


def evaluate(snaps, key, days, platform, until=None):
    """Compute one dated rating; no automatic fallbacks from old vidIQ previews."""
    eligible = [s for s in snaps if until is None or s["date"] <= until]
    if not eligible:
        return status("pending_history")
    latest = eligible[-1]
    end = latest["date"]
    recent = baseline(eligible, days)
    if not recent:
        return status("pending_history", end)
    historical = baseline([s for s in eligible if s["date"] <= recent["date"]], days)
    if not historical:
        return status("pending_progress", end, recent["date"])

    old_videos, old_ok = as_videos(historical, key, platform)
    base_videos, base_ok = as_videos(recent, key, platform)
    new_videos, new_ok = as_videos(latest, key, platform)
    if old_videos is None or base_videos is None or new_videos is None:
        return status("missing_profile", end, recent["date"])
    if not (old_ok and base_ok and new_ok):
        return status("partial_inventory", end, recent["date"])

    cur = metric_sample(new_videos, base_videos, recent["date"],
                        weighted=platform == "youtube")
    prior = metric_sample(base_videos, old_videos, historical["date"],
                          weighted=platform == "youtube")
    if platform == "youtube":
        current_reach = channel_views(recent, latest, key)
        previous_reach = channel_views(historical, recent, key)
        # Full channel counters are authoritative for period reach; sampled
        # videos are only the interaction and content mix evidence.
        if current_reach is None or previous_reach is None:
            return status("missing_channel_reach", end, recent["date"])
        if current_reach > 0 and cur["views"] > current_reach * 1.05:
            return status("inconsistent_sources", end, recent["date"])
        sample_share = cur["views"] / current_reach if current_reach else 0
        if sample_share < MIN_YT_TRAFFIC_COVERAGE:
            return status("limited_video_coverage", end, recent["date"])
    else:
        current_reach, previous_reach = cur["views"], prior["views"]
        sample_share = None

    if current_reach < MIN_OBSERVED_VIEWS or cur["weightedViews"] < MIN_OBSERVED_VIEWS:
        return status("small_sample", end, recent["date"])
    if not n(cur["engagementCoverage"]) or cur["engagementCoverage"] < MIN_INTERACTION_COVERAGE:
        return status("missing_engagement", end, recent["date"])
    if not n(previous_reach):
        return status("pending_progress", end, recent["date"])
    denominator = cur["engagementDenominator"]
    if not denominator:
        return status("missing_engagement", end, recent["date"])
    interaction_rate = cur["interactions"] / denominator
    recent_posts = count_posts(new_videos, recent["date"], end)
    prior_posts = count_posts(base_videos, historical["date"], recent["date"])
    dimensions = rubric(current_reach, previous_reach, interaction_rate,
                        recent_posts, prior_posts, days, weighted_views=cur["weightedViews"])
    if dimensions is None:
        return status("missing_evidence", end, recent["date"])
    rating = round(sum(dimensions[k] * w for k, w in WEIGHTS.items()), 1)
    # Confidence is independent from quality/performance. Never subtract from rating.
    confidence = ("high" if cur["engagementCoverage"] >= .95
                  and (platform != "youtube" or sample_share >= .65)
                  else "medium")
    progress_pct = round((current_reach - previous_reach) / max(previous_reach, 1000) * 100, 1)
    return {"rating": rating, "dimensions": dimensions, "confidence": confidence,
            "status": "rated", "currentDate": end, "baseDate": recent["date"],
            "previousBaseDate": historical["date"], "reachGained": current_reach,
            "priorReachGained": previous_reach, "progressPercent": progress_pct,
            "engagementRate": round(interaction_rate * 100, 2),
            "sampleViews": cur["views"], "weightedSampleViews": cur["weightedViews"],
            "sampleShare": round(sample_share, 3) if sample_share is not None else None,
            "engagementCoverage": round(cur["engagementCoverage"], 3),
            "posts": recent_posts, "previousPosts": prior_posts,
            "ratingChange": None, "history": [],
            "method": ("YouTube channel views gained; interactions from sampled videos"
                       if platform == "youtube" else "Instagram observed Reels only")}


def rating_timeline(snaps, key, days, platform, max_points=18):
    history = []
    for snapshot in snaps[-max_points-70:]:
        result = evaluate(snaps, key, days, platform, until=snapshot["date"])
        if result["rating"] is not None:
            history.append({"date": snapshot["date"], "rating": result["rating"],
                            "reach": result["reachGained"]})
    # Daily series can be longer, but cap payload and keep weekly/30-day granularity legible.
    return history[-max_points:]


def platform_ratings(snaps, keys, days, platform):
    ratings = {}
    for key in keys:
        result = evaluate(snaps, key, days, platform)
        series = rating_timeline(snaps, key, days, platform)
        result["history"] = series
        # Compare against last rating at least one full window back, not yesterday's
        # overlapping window; avoids portraying daily noise as weekly progress.
        if result["rating"] is not None:
            cutoff = date.fromisoformat(result["currentDate"]).toordinal() - days
            older = [p for p in series if date.fromisoformat(p["date"]).toordinal() <= cutoff]
            if older:
                result["ratingChange"] = round(result["rating"] - older[-1]["rating"], 1)
        ratings[key] = result
    return ratings


def global_ratings(yt, ig, yt_names, ig_names, days):
    ig_by_name = {name_key(v): k for k, v in ig_names.items()}
    result = {}
    for key, name in yt_names.items():
        alias = ALIASES.get(name_key(name), name_key(name))
        match_id = ig_by_name.get(alias)
        if match_id is None:
            continue
        a, b = yt[key], ig[match_id]
        if a["rating"] is None or b["rating"] is None:
            result[key] = {"rating": None, "status": "missing_platform_rating",
                           "confidence": "insufficient", "platforms": {
                               "youtube": a["rating"], "instagram": b["rating"]},
                           "platformStatus": {"youtube": a["status"], "instagram": b["status"]},
                           "history": [], "ratingChange": None}
            continue
        try:
            aligned = abs((date.fromisoformat(a["currentDate"]) -
                           date.fromisoformat(b["currentDate"])).days) <= 1
        except (TypeError, ValueError):
            aligned = False
        if not aligned:
            result[key] = {"rating": None, "status": "unaligned_dates",
                           "confidence": "insufficient", "history": [],
                           "ratingChange": None, "platforms": {
                               "youtube": a["rating"], "instagram": b["rating"]}}
            continue
        h1 = {p["date"]: p["rating"] for p in a["history"]}
        h2 = {p["date"]: p["rating"] for p in b["history"]}
        combined_history = [{"date": day, "rating": round((h1[day]+h2[day])/2, 1)}
                            for day in sorted(set(h1) & set(h2))]
        older = [p for p in combined_history if
                 (date.fromisoformat(a["currentDate"]) - date.fromisoformat(p["date"])).days >= days]
        rating_now = round((a["rating"] + b["rating"]) / 2, 1)
        change = round(rating_now - older[-1]["rating"], 1) if older else None
        result[key] = {"rating": rating_now,
                       "confidence": "high" if a["confidence"] == b["confidence"] == "high" else "medium",
                       "status": "rated", "platforms": {"youtube": a["rating"], "instagram": b["rating"]},
                       "platformStatus": {"youtube": a["status"], "instagram": b["status"]},
                       "history": combined_history, "ratingChange": change,
                       "dimensions": {k: round((a["dimensions"][k] + b["dimensions"][k]) / 2, 1)
                                      for k in WEIGHTS},
                       "currentDate": a["currentDate"],
                       "note": "Media editorial 50:50 YouTube/Instagram; requiere ambas."}
    return result


def build_ratings(creators, instagram_profiles):
    ys = archive_snapshots("youtube_video_history")
    # Full YT channel views are stored in a separate, already-persisted archive.
    full_youtube = archive_snapshots("youtube_history")
    by_date = {s["date"]: s for s in full_youtube}
    # Attach full official channel counters ONLY for matching dates.
    integrated = []
    for sample in ys:
        full = by_date.get(sample["date"])
        if full:
            integrated.append({**sample, "channelCounters": full.get("channels", [])})
    # keep published-video metadata from the sample and full counters from
    # independently captured channel data.
    for s in integrated:
        for channel in s["channels"]:
            matching = next((x for x in s["channelCounters"] if x.get("id") == channel.get("id")), None)
            if matching:
                channel["views"] = matching.get("views")
        s.pop("channelCounters", None)
    ins = archive_snapshots("instagram_history")
    yt_names = {c["id"]: c["name"] for c in creators if not c.get("benchmark")}
    ig_names = {p["handle"]: p["name"] for p in instagram_profiles if not p.get("benchmark")}
    output = {"youtube": {}, "instagram": {}, "combined": {},
              "method": "Editorial score 0–100 = progress 35%, visibility 30%, engagement 25%, regularity 10%. Requires three comparable dates and high-quality evidence. Global needs both platforms; confidence is reported separately.",
              "weights": WEIGHTS}
    for days in WINDOWS:
        yt = platform_ratings(integrated, yt_names, days, "youtube")
        ig = platform_ratings(ins, ig_names, days, "instagram")
        combined = global_ratings(yt, ig, yt_names, ig_names, days)
        output["youtube"][str(days)] = yt
        output["instagram"][str(days)] = ig
        output["combined"][str(days)] = combined
    return output
