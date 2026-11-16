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

WEIGHTS = {"progress": .15, "visibility": .40, "engagement": .35, "regularity": .10}
# The 35% engagement component includes observable reactions (70%) and
# a community-acquisition proxy (30%), i.e. 24.5/10.5 points of total rating.
ENGAGEMENT_PARTS = {"reactions": .70, "community": .30}
TREND_WEIGHTS = {"progress": .40, "absoluteGrowth": .20,
                 "engagementTrend": .20, "visibility": .15, "regularity": .05}
CONSISTENCY_WEIGHTS = {"stability": .75, "regularity": .25}
MIN_INTERACTION_COVERAGE = .80
MIN_OBSERVED_VIEWS = 1000
MIN_YT_TRAFFIC_COVERAGE = .30
WINDOWS = (7, 30)
# YouTube requires a higher ceiling than 15M weighted monthly views; Instagram
# retains its separate Reels scale. No cohort percentiles or follower-size bonus.
YT_REACH_ANCHORS = [(0,0),(1_000,12),(10_000,28),(100_000,42),
                    (1_000_000,58),(5_000_000,68),(15_000_000,77),
                    (50_000_000,84),(150_000_000,92),(500_000_000,98),
                    (1_000_000_000,100)]
IG_REACH_ANCHORS = [(0,0),(1_000,15),(10_000,35),(100_000,60),
                    (1_000_000,82),(5_000_000,94),(15_000_000,100)]
ABSOLUTE_GROWTH_ANCHORS = [(0,0),(1_000,12),(10_000,25),
                           (100_000,45),(1_000_000,65),(10_000_000,83),
                           (100_000_000,98),(300_000_000,100)]


def interpolate(value, anchors):
    if value <= anchors[0][0]:
        return float(anchors[0][1])
    for (x0, y0), (x1, y1) in zip(anchors, anchors[1:]):
        if value <= x1:
            return y0 + (y1 - y0) * (value - x0) / (x1 - x0)
    return float(anchors[-1][1])


def rubric(views, previous, eng_rate, uploads, prior_uploads, days,
           weighted_views=None, community_rate=None, platform="youtube"):
    """Return four editorial dimensions, each 0–100, or None on missing data."""
    if not all(n(x) for x in (views, previous, eng_rate, uploads, prior_uploads)):
        return None
    # Previous-period denominator floor prevents explosive percentages from 0–100 views.
    relative = (views - previous) / max(previous, 1000)
    progress = interpolate(relative, [(-.5, 0), (-.2, 25), (0, 50),
                                     (.25, 70), (.5, 85), (1, 100)])
    month_equivalent = (weighted_views if n(weighted_views) else views) * 30 / days
    anchors = YT_REACH_ANCHORS if platform == "youtube" else IG_REACH_ANCHORS
    reach = interpolate(math.log10(1 + month_equivalent),
                        [(math.log10(1 + v), score) for v, score in anchors])
    reaction = interpolate(eng_rate * 100, [(0, 0), (1, 20), (2, 35),
                                           (4, 55), (8, 85), (12, 100)])
    # community_rate is subscribers/followers NET gained divided by channel
    # views gained (YT) or observed Reel views (IG). It measures correlation,
    # NOT causal attribution to content and is rounded for public YT counts.
    community = community_score(community_rate) if community_rate is not None else None
    eng = (ENGAGEMENT_PARTS["reactions"] * reaction +
           ENGAGEMENT_PARTS["community"] * community) if community is not None else None
    monthly_uploads = uploads * 30 / days
    cadence = interpolate(monthly_uploads, [(0, 0), (1, 35), (2, 55),
                                             (4, 70), (7, 85), (12, 95), (20, 100)])
    # Discourage irregular one-off bursts, but don't reward raw volume too heavily.
    stability = (min(1, uploads / prior_uploads) if prior_uploads > 0
                 else (1 if uploads > 0 else 0))
    regularity = cadence * (.75 + .25 * stability)
    return {"progress": round(progress, 1), "visibility": round(reach, 1),
            "engagement": round(eng, 1) if eng is not None else None,
            "regularity": round(regularity, 1)}


def community_score(community_rate):
    """Editorial points from net new subscribers/followers per gained view."""
    if community_rate is None or not math.isfinite(community_rate):
        return None
    return interpolate(max(0, community_rate) * 100, [
        (0, 0), (.05, 25), (.15, 50), (.30, 75), (.60, 100)])


def people_delta(a, b, key, platform):
    """Net change, including negative growth; never infer missing data as zero."""
    if platform == "youtube":
        old, new = indexed_channels(a).get(key), indexed_channels(b).get(key)
        old = old.get("subs") if old else None
        new = new.get("subs") if new else None
    else:
        old_p = a.get("profiles", {}).get(key)
        new_p = b.get("profiles", {}).get(key)
        old = old_p.get("followers") if old_p else None
        new = new_p.get("followers") if new_p else None
    return new-old if n(old) and n(new) else None


def absolute_growth_score(current, previous, days):
    """Absolute acceleration in views, normalized to a 30-day window."""
    if not n(current) or not n(previous) or days <= 0:
        return None
    accelerated = max(0, current - previous) * 30 / days
    return round(interpolate(math.log10(1 + accelerated),
        [(math.log10(1 + v), score) for v, score in ABSOLUTE_GROWTH_ANCHORS]), 1)


def reach_momentum_score(current, previous, days):
    """Reach-only signal: 60% relative acceleration, 40% absolute acceleration."""
    if not n(current) or not n(previous) or days <= 0:
        return None
    relative = (current - previous) / max(previous, 1000)
    progress = interpolate(relative, [(-.5, 0),(-.2,25),(0,50),
                                       (.25,70),(.5,85),(1,100)])
    absolute = absolute_growth_score(current, previous, days)
    return round(.60 * progress + .40 * absolute, 1)


def trend_rubric(dimensions, current_rate, previous_rate, current_reach, previous_reach, days):
    """A separate 0–100 score for momentum, never used in Creator Rating."""
    if (not n(current_rate) or not n(previous_rate) or
            any(not n(dimensions.get(k)) for k in ("progress","visibility","regularity"))):
        return None
    rate_change_pp = (current_rate - previous_rate) * 100
    engagement_trend = interpolate(rate_change_pp, [
        (-3, 0), (-1, 25), (0, 50), (1, 75), (3, 100)])
    absolute = absolute_growth_score(current_reach, previous_reach, days)
    if absolute is None:
        return None
    trend_dimensions = {"progress": dimensions["progress"],
                        "absoluteGrowth": absolute,
                        "engagementTrend": round(engagement_trend, 1),
                        "visibility": dimensions["visibility"],
                        "regularity": dimensions["regularity"]}
    score = round(sum(trend_dimensions[k]*weight for k,weight in TREND_WEIGHTS.items()),1)
    return {"rating": score, "dimensions": trend_dimensions,
            "engagementChangePP": round(rate_change_pp, 2)}


def stability_points(views):
    if len(views)!=3 or any(not n(x) or x < 1000 for x in views):
        return None
    mean = sum(views)/3
    volatility = math.sqrt(sum((x-mean)**2 for x in views)/3)/mean
    stability = interpolate(volatility, [
        (0,100),(.15,90),(.30,70),(.50,45),(1,0)])
    return {"stability": round(stability,1),"coefficientOfVariation":round(volatility,3)}


def consistency_for(snaps, key, days, platform, dimensions):
    """Three NON-overlapping consecutive windows, not a volatility guess."""
    latest = snaps[-1]
    base1 = baseline(snaps,days)
    if not base1:
        return None
    base2 = baseline([s for s in snaps if s["date"]<=base1["date"]],days)
    if not base2:
        return None
    base3 = baseline([s for s in snaps if s["date"]<=base2["date"]],days)
    if not base3:
        return None
    ordered = [base3,base2,base1,latest]
    if platform=="youtube":
        reaches = [channel_views(a,b,key) for a,b in zip(ordered,ordered[1:])]
    else:
        if any(not as_videos(s,key,platform)[1] for s in ordered):
            return None
        reaches = []
        for a,b in zip(ordered,ordered[1:]):
            current,_=as_videos(b,key,platform)
            previous,_=as_videos(a,key,platform)
            reaches.append(metric_sample(current,previous,a["date"])["views"])
    stable = stability_points(reaches)
    if stable is None or not n(dimensions.get("regularity")):
        return None
    score = round(CONSISTENCY_WEIGHTS["stability"]*stable["stability"] +
                  CONSISTENCY_WEIGHTS["regularity"]*dimensions["regularity"],1)
    return {"rating":score, "stability":stable["stability"],
            "regularity":dimensions["regularity"],
            "coefficientOfVariation":stable["coefficientOfVariation"],
            "periodReaches":reaches,
            "dates":[s["date"] for s in ordered]}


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
            "ratingChange": None, "history": [],
            "trendRating": None,"consistencyRating": None}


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
    current_subs = people_delta(recent, latest, key, platform)
    if current_subs is None:
        return status("missing_community_growth", end, recent["date"])
    # The proxy normalizes net subscriber/follower gains to period views.
    # Small channels are not rewarded just because they have fewer followers.
    community_rate = current_subs/max(current_reach,1000)
    reaction_points = interpolate(interaction_rate*100, [
        (0,0),(1,20),(2,35),(4,55),(8,85),(12,100)])
    community_points = community_score(community_rate)
    recent_posts = count_posts(new_videos, recent["date"], end)
    prior_posts = count_posts(base_videos, historical["date"], recent["date"])
    dimensions = rubric(current_reach, previous_reach, interaction_rate,
                        recent_posts, prior_posts, days,
                        weighted_views=cur["weightedViews"],community_rate=community_rate,
                        platform=platform)
    if dimensions is None or any(x is None for x in dimensions.values()):
        return status("missing_evidence", end, recent["date"])
    prior_rate = (prior["interactions"]/prior["engagementDenominator"]
                  if prior["engagementDenominator"] > 0 and
                     n(prior["engagementCoverage"]) and
                     prior["engagementCoverage"] >= MIN_INTERACTION_COVERAGE
                  else None)
    trend = trend_rubric(dimensions,interaction_rate,prior_rate,
                         current_reach,previous_reach,days)
    consistency = consistency_for(eligible,key,days,platform,dimensions)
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
            "subscribersGained": current_subs,
            "communityConversionPercent": round(community_rate*100,3),
            "engagementBreakdown": {"reactions":round(reaction_points,1),
                                    "community":round(community_points,1)},
            "reachMomentum": reach_momentum_score(current_reach,previous_reach,days),
            "absoluteGrowthScore": absolute_growth_score(current_reach,previous_reach,days),
            "trendRating": trend["rating"] if trend else None,
            "trendDimensions": trend["dimensions"] if trend else None,
            "engagementChangePP": trend["engagementChangePP"] if trend else None,
            "consistencyRating": consistency["rating"] if consistency else None,
            "consistencyBreakdown": consistency,
            "ratingChange": None, "history": [],
            "method": ("YouTube channel views gained; interactions from sampled videos"
                       if platform == "youtube" else "Instagram observed Reels only")}


def rating_timeline(snaps, key, days, platform, max_points=18):
    history = []
    for snapshot in snaps[-max_points-70:]:
        result = evaluate(snaps, key, days, platform, until=snapshot["date"])
        if result["rating"] is not None:
            history.append({"date": snapshot["date"], "rating": result["rating"],
                            "trendRating": result.get("trendRating"),
                            "consistencyRating": result.get("consistencyRating"),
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
                for metric in ("trendRating", "consistencyRating"):
                    older_valid = [p for p in older if n(p.get(metric))]
                    if n(result.get(metric)) and older_valid:
                        result[metric.replace("Rating","Change")] = round(
                            result[metric] - older_valid[-1][metric], 1)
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
        h1 = {p["date"]: p for p in a["history"]}
        h2 = {p["date"]: p for p in b["history"]}
        combined_history = []
        for day in sorted(set(h1)&set(h2)):
            row = {"date":day}
            for metric in ("rating","trendRating","consistencyRating"):
                if n(h1[day].get(metric)) and n(h2[day].get(metric)):
                    row[metric] = round((h1[day][metric]+h2[day][metric])/2,1)
            combined_history.append(row)
        older = [p for p in combined_history if
                 (date.fromisoformat(a["currentDate"]) - date.fromisoformat(p["date"])).days >= days]
        rating_now = round((a["rating"] + b["rating"]) / 2, 1)
        change = round(rating_now - older[-1]["rating"], 1) if older else None
        trend = (round((a["trendRating"]+b["trendRating"])/2,1)
                 if n(a.get("trendRating")) and n(b.get("trendRating")) else None)
        consistency = (round((a["consistencyRating"]+b["consistencyRating"])/2,1)
                       if n(a.get("consistencyRating")) and n(b.get("consistencyRating")) else None)
        def metric_change(metric, now):
            earlier = [p for p in combined_history if n(p.get(metric)) and
                       (date.fromisoformat(a["currentDate"]) -
                        date.fromisoformat(p["date"])).days >= days]
            return round(now - earlier[-1][metric],1) if n(now) and earlier else None
        trend_dims = ({k:round((a["trendDimensions"][k]+b["trendDimensions"][k])/2,1)
                       for k in TREND_WEIGHTS} if trend is not None else None)
        consistency_details = ({
            "stability":round((a["consistencyBreakdown"]["stability"]+
                               b["consistencyBreakdown"]["stability"])/2,1),
            "regularity":round((a["dimensions"]["regularity"]+
                                b["dimensions"]["regularity"])/2,1)
        } if consistency is not None else None)
        result[key] = {"rating": rating_now,
                       "trendRating":trend,"consistencyRating":consistency,
                       "trendDimensions":trend_dims,
                       "consistencyBreakdown":consistency_details,
                       "trendChange":metric_change("trendRating",trend),
                       "consistencyChange":metric_change("consistencyRating",consistency),
                       "engagementBreakdown": {
                           "reactions":round((a["engagementBreakdown"]["reactions"]+
                                              b["engagementBreakdown"]["reactions"])/2,1),
                           "community":round((a["engagementBreakdown"]["community"]+
                                              b["engagementBreakdown"]["community"])/2,1)},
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
                channel["subs"] = matching.get("subs")
        s.pop("channelCounters", None)
    ins = archive_snapshots("instagram_history")
    yt_names = {c["id"]: c["name"] for c in creators if not c.get("benchmark")}
    ig_names = {p["handle"]: p["name"] for p in instagram_profiles if not p.get("benchmark")}
    output = {"youtube": {}, "instagram": {}, "combined": {},
              "method": "Creator Rating = 40% visibility (YT scale to 1B weighted monthly views; IG retains Reels anchors), 35% engagement (70% likes/comments interaction, 30% net community acquisition per view), 15% progress, 10% regularity. Trend = 40% relative progress, 20% absolute view acceleration, 20% engagement acceleration, 15% visibility, 5% regularity. Consistency requires three separate comparable windows. Ratings require real dated data, not percentiles or audience size.",
              "engagementParts": ENGAGEMENT_PARTS,
              "trendWeights": TREND_WEIGHTS,
              "consistencyWeights": CONSISTENCY_WEIGHTS,
              "weights": WEIGHTS}
    for days in WINDOWS:
        yt = platform_ratings(integrated, yt_names, days, "youtube")
        ig = platform_ratings(ins, ig_names, days, "instagram")
        combined = global_ratings(yt, ig, yt_names, ig_names, days)
        output["youtube"][str(days)] = yt
        output["instagram"][str(days)] = ig
        output["combined"][str(days)] = combined
    return output
