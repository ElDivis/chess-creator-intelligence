"""YouTube rankings backed by vidIQ daily history and YouTube API snapshots.

The 7/30-day channel deltas and subscriber gains are measured from historical
public counters. Engagement is a *proxy* from current cumulative like/comment
counts on videos uploaded recently; NOT engagement gained in the same window.
The preview never overwrites the stricter Creator Rating verified series.
"""
from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
from creator_rating import rubric, WEIGHTS, interpolate, community_score
from creator_rankings import archive_snapshots, n, read

ROOT = Path(__file__).resolve().parent
REFERENCE_WINDOW = 30
MIN_REACTION_VIEWS = 10000
MIN_OBSERVED_VIDEOS = 3
MIN_SAMPLE_TO_CHANNEL = .15
MIN_INTERACTION_COMPLETENESS = .75
REFERENCE_FORMAT_RATIO = .50
EDITORIAL_LONG_WEIGHT = 3

def daily_backfill():
    channels={}
    for filename in sorted((ROOT/"data"/"vidiq_backfill").glob("*.json")):
        doc=read(filename,{})
        if doc.get("source") != "vidIQ channel_stats":
            continue
        for record in doc.get("channels", []):
            if not isinstance(record.get("dailyStats"),list):
                continue
            cid=record.get("id")
            if not cid:
                continue
            rows=channels.setdefault(cid,{"name":record.get("name"),
                                          "dates":{},"sources":{}})
            for point in record["dailyStats"]:
                day=point.get("date")
                if not isinstance(day,str):
                    continue
                try:
                    date.fromisoformat(day)
                except ValueError:
                    continue
                if not n(point.get("views")):
                    continue
                rows["dates"][day]={"views":point["views"],
                   "subs":point.get("subscribers"),"videos":point.get("videos")}
                rows["sources"][day]="vidIQ channel_stats"
    # Subsequent daily data arrives from the official YouTube API.
    # For overlapping dates prefer official source, and transparently label
    # source transitions in each measured period.
    for snap in archive_snapshots("youtube_history"):
        for row in snap.get("channels", []):
            cid=row.get("id")
            if cid not in channels or not n(row.get("views")):
                continue
            channels[cid]["dates"][snap["date"]]={
                "views":row["views"],"subs":row.get("subs"),"videos":row.get("videos")}
            channels[cid]["sources"][snap["date"]]="YouTube Data API v3"
    return channels

def closest_before(points, target):
    """Accept at most two extra days; never a newer baseline."""
    for i in range(3):
        d=(target-timedelta(days=i)).isoformat()
        if d in points:
            return d
    return None

def window(points, sources, last, days):
    finish=date.fromisoformat(last)
    base=closest_before(points,finish-timedelta(days=days))
    if base is None:
        return None
    a,b=points[base],points[last]
    gained=b["views"]-a["views"]
    if gained<0:
        return {"anomaly":"negative_views","start":base,"end":last}
    gained_subs=(b["subs"]-a["subs"] if n(b.get("subs")) and n(a.get("subs")) else None)
    count_change=(b["videos"]-a["videos"] if n(b.get("videos")) and n(a.get("videos")) else None)
    return {"views":gained,"subs":gained_subs,
            "uploads":count_change if count_change is not None and count_change>=0 else None,
            "anomaly":None if count_change is None or count_change>=0 else "video_catalog_adjustment",
            "start":base,"end":last,
            "sources":[sources.get(base),sources.get(last)]}

def recent_engagement(sample_row, at):
    """Cumulative 30-day upload sample, with explicit missing-metric coverage."""
    if not sample_row or sample_row.get("partial"):
        return None
    since=(date.fromisoformat(at)-timedelta(days=30)).isoformat()
    seen=[]
    for v in sample_row.get("videos",[]):
        if v.get("kind") not in ("long","brief"):
            continue
        if not v.get("publishedAt") or v["publishedAt"][:10]<since:
            continue
        if not n(v.get("views")) or v["views"]<=0:
            continue
        seen.append(v)
    if not seen:
        return None
    valid=[v for v in seen if n(v.get("likes")) and n(v.get("comments"))]
    allviews=sum(v["views"] for v in seen)
    goodviews=sum(v["views"] for v in valid)
    formats={}
    for kind in ("long","brief"):
        subset=[v for v in valid if v["kind"]==kind]
        formats[kind]={"n":len(subset),"views":sum(v["views"] for v in subset),
                       "likes":sum(v["likes"] for v in subset),
                       "comments":sum(v["comments"] for v in subset)}
    long,brief=formats["long"],formats["brief"]
    weighted=3*long["views"]+brief["views"]
    reactions=3*(long["likes"]+3*long["comments"])+brief["likes"]+3*brief["comments"]
    return {
        "n":len(valid),"observed":len(seen),
        "views":goodviews,"seenViews":allviews,
        "interactionCompleteness":round(goodviews/allviews,4),
        "weightedViews":weighted,
        "likes":long["likes"]+brief["likes"],
        "comments":long["comments"]+brief["comments"],
        "engagementRate":reactions/weighted if weighted else None,
        "longShare":long["views"]/goodviews if goodviews else None,
        "byFormat":formats,"observedAt":at,
        "basis":"Lifetime counters of observed videos published in the last 30 days; NOT period-gained engagement",
    }


def sample_diagnostic(sample,channel_views):
    """Exclude only misleading ratings; creator remains in reach leaderboards."""
    if sample is None:
        return "missing_engagement_sample"
    if sample["n"]==0:
        return "missing_interactions"
    if sample["n"]<MIN_OBSERVED_VIDEOS:
        return "too_few_videos"
    if sample["weightedViews"]<MIN_REACTION_VIEWS:
        return "too_few_sample_views"
    if sample["interactionCompleteness"]<MIN_INTERACTION_COMPLETENESS:
        return "missing_interactions"
    if not n(channel_views) or channel_views<=0:
        return "missing_period_views"
    if sample["sampleToChannelRatio"]<MIN_SAMPLE_TO_CHANNEL:
        return "unrepresentative_sample"
    return None


def weight_model(sample,current,previous,days,factor):
    """Compute impact from views + sampled reactions with a conservative mix."""
    long,brief=sample["byFormat"]["long"],sample["byFormat"]["brief"]
    weighted=factor*long["views"]+brief["views"]
    if not weighted:
        return None
    reactions=factor*(long["likes"]+3*long["comments"])+brief["likes"]+3*brief["comments"]
    rate=reactions/weighted
    # The sample-to-channel ratio uses LIFETIME views of recent uploads, not
    # actual traffic coverage. Accordingly, it is only an evidence heuristic.
    evidence=min(1,max(0,sample["sampleToChannelRatio"])/REFERENCE_FORMAT_RATIO)
    evidence*=sample["interactionCompleteness"]
    effective=1+(factor-1)*sample["longShare"]*evidence
    weighted_reach=current["views"]*effective
    community=current["subs"]/max(current["views"],1000)
    dimensions=rubric(current["views"],previous["views"],rate,
                      current["uploads"],previous["uploads"],days,
                      weighted_views=weighted_reach,community_rate=community)
    if any(not n(x) for x in dimensions.values()):
        return None
    contributions={k:round(v*WEIGHTS[k],2) for k,v in dimensions.items()}
    reaction_points=interpolate(rate*100,[
        (0,0),(1,20),(2,35),(4,55),(8,85),(12,100)])
    community_points=community_score(community)
    return {
        "rating":round(sum(contributions.values()),1),
        "dimensions":dimensions,"contributions":contributions,
        "reactionContribution":round(WEIGHTS["engagement"]*.7*reaction_points,2),
        "communityContribution":round(WEIGHTS["engagement"]*.3*community_points,2),
        "observedFormatMultiplier":round(1+(factor-1)*sample["longShare"],3),
        "effectiveFormatMultiplier":round(effective,3),
        "formatEvidenceStrength":round(evidence,3),
        "estimatedWeightedViews":round(weighted_reach),
        "engagementRate":round(rate*100,3),
    }


def build_previews(creators):
    backfill=daily_backfill()
    snaps=archive_snapshots("youtube_video_history")
    recent=snaps[-1] if snaps else {"channels":[]}
    videos={x.get("id"):x for x in recent.get("channels",[])}
    result={"source":"vidIQ historical channel_stats + daily YouTube Data API",
            "retrievedDate":"2026-11-15",
            "definition":"PROVISIONAL creator score. Reach/progress/subscribers from dated channel counter deltas; likes/comments use LIFETIME counts of recently published observed videos as a proxy, NOT period engagement. Long weight x3 is inferred from this sample, never measured for whole-channel period traffic. No imputation of missing engagement.",
            "windows":{}}
    for days in (7,30):
        rows=[]
        for creator in creators:
            if creator.get("benchmark"):
                continue
            cid=creator["id"]
            item=backfill.get(cid)
            row={"key":cid,"name":creator["name"],"url":creator.get("url"),
                 "periodDays":days,"status":"missing_history","rating":None,
                 "confidence":"insufficient","source":"vidIQ / YouTube API"}
            if not item:
                rows.append(row);continue
            all_dates=sorted(item["dates"])
            end=all_dates[-1]
            cur=window(item["dates"],item["sources"],end,days)
            if not cur or cur.get("anomaly")=="negative_views":
                row.update(status="counter_anomaly" if cur else "missing_baseline",asOf=end)
                rows.append(row);continue
            prev=window(item["dates"],item["sources"],cur["start"],days)
            row.update(status="visibility_only",asOf=end,
                       fromDate=cur["start"],toDate=end,
                       gainedViews=cur["views"],subscribersGained=cur["subs"],
                       uploads=cur["uploads"],previousViews=prev.get("views") if prev and not prev.get("anomaly")=="negative_views" else None,
                       sourceStart=cur["sources"][0],sourceEnd=cur["sources"][1],
                       catalogWarning=cur.get("anomaly")=="video_catalog_adjustment")
            if prev and n(prev.get("views")):
                row["progressPct"]=round(100*(cur["views"]-prev["views"])/max(prev["views"],1000),1)
            # This *catalog sample* is not period engagement. Its age and
            # representativeness are labeled explicitly in the UI.
            observed=recent_engagement(videos.get(cid),recent.get("date") or end)
            if observed:
                row["observedEngagement"]=observed
            if not (prev and n(prev.get("views")) and
                    isinstance(cur.get("subs"), (int,float)) and
                    n(cur.get("uploads")) and n(prev.get("uploads")) and
                    observed and observed["weightedViews"]>=MIN_REACTION_VIEWS):
                row["status"]="no_engagement_sample" if not observed or observed["weightedViews"]<MIN_REACTION_VIEWS else "insufficient_dimensions"
                rows.append(row);continue
            community_rate=cur["subs"]/max(cur["views"],1000)
            # 30-day upload composition is a proxy, never claimed to be actual
            # format mix of 7/30-day views. This is the only extrapolation.
            mix_multiplier=1+2*observed["longShare"]
            weighted_reach=cur["views"]*mix_multiplier
            dimensions=rubric(cur["views"],prev["views"],
                observed["engagementRate"],cur["uploads"],prev["uploads"],
                days,weighted_views=weighted_reach,community_rate=community_rate)
            if any(not n(x) for x in dimensions.values()):
                row["status"]="insufficient_dimensions";rows.append(row);continue
            rating=round(sum(dimensions[k]*WEIGHTS[k] for k in WEIGHTS),1)
            confidence="medium" if observed["n"]>=5 and observed["weightedViews"]>=20000 else "low"
            row.update(status="provisional",rating=rating,
                       confidence=confidence,dimensions=dimensions,
                       observedFormatMultiplier=round(mix_multiplier,3),
                       estimatedWeightedViews=round(weighted_reach),
                       communityConversionPercent=round(community_rate*100,3),
                       note="Estimated score: 30-day recent-video lifetime likes/comments, sampled long/brief format mix; period channel reach is measured.")
            rows.append(row)
        result["windows"][str(days)]=rows
    result["coverage"]={day:{
        "channelVisibility":sum(n(r.get("gainedViews")) for r in rows),
        "provisionalRatings":sum(n(r.get("rating")) for r in rows),
        "excludedAnomalies":sum(r["status"]=="counter_anomaly" for r in rows)}
        for day,rows in result["windows"].items()}
    return result

if __name__=="__main__":
    import json
    doc=read(ROOT/"datos_dashboard.json",{})
    result=build_previews(doc.get("creators",[]))
    print(json.dumps(result["coverage"],indent=2))
