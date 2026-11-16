"""YouTube rankings backed by vidIQ daily history and YouTube API snapshots.

The 7/30-day channel deltas and subscriber gains are measured from historical
public counters. Engagement is a *proxy* from current cumulative like/comment
counts on videos uploaded recently; NOT engagement gained in the same window.
The preview never overwrites the stricter Creator Rating verified series.
"""
from __future__ import annotations

from datetime import date, timedelta
import math
from pathlib import Path
from creator_rating import (rubric, WEIGHTS, interpolate, community_score,
                            absolute_growth_score, reach_momentum_score)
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
    # Each language market defines a distinct eligible cohort. Do not append
    # corporate benchmarks or channels from another market to this series.
    eligible={c["id"] for c in read(ROOT/"datos_dashboard.json",{}).get("creators",[])
              if not c.get("benchmark") and c.get("id")}
    for filename in sorted((ROOT/"data"/"vidiq_backfill").glob("*.json")):
        doc=read(filename,{})
        if doc.get("source") != "vidIQ channel_stats":
            continue
        for record in doc.get("channels", []):
            if not isinstance(record.get("dailyStats"),list):
                continue
            cid=record.get("id")
            if not cid or (eligible and cid not in eligible):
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
            if not n(row.get("views")) or (eligible and cid not in eligible):
                continue
            # New language markets start with official snapshots only, before
            # any vidIQ historical backfill. Seed the series instead of dropping
            # perfectly measured YouTube Data API counters.
            channels.setdefault(cid, {"name": row.get("title"), "dates": {}, "sources": {}})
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

EN_UPLOAD_PAGE_CAP = 250  # 5 upload-playlist pages x 50 items (markets/collect_en.py)


def recent_inventory_complete(sample_row, at):
    """Is the *30-day* EN scoring window complete despite a 65-day page cap?

    English collection fetches 65 days. A 250-item cap can mark that entire
    inventory partial even if all videos in the latest 30 days were fetched.
    Recover ONLY when exactly 250 unique, dated and successfully parsed videos
    are present and the oldest fetched upload predates the scoring cutoff.
    Any missing/invalid video (fewer than 250 returned), or a page cap reached
    within the 30-day window, remains incomplete. Spanish behavior unchanged.
    """
    if not sample_row:
        return False
    if not sample_row.get("partial"):
        return True
    if ROOT.name != "en":
        return False
    videos=sample_row.get("videos",[])
    if not isinstance(videos,list) or len(videos)!=EN_UPLOAD_PAGE_CAP:
        return False
    if len({v.get("id") for v in videos if isinstance(v,dict)})!=len(videos):
        return False
    dates=[v.get("publishedAt") for v in videos]
    if any(not isinstance(day,str) or len(day)<10 for day in dates):
        return False
    try:
        cutoff=(date.fromisoformat(at)-timedelta(days=30)).isoformat()
    except (ValueError,TypeError):
        return False
    return min(day[:10] for day in dates)<cutoff


def recent_engagement(sample_row, at):
    """Cumulative 30-day upload sample, with explicit missing-metric coverage."""
    if not recent_inventory_complete(sample_row, at):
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


def subscriber_uncertainty(channel_subscribers, net_change, period_views, score, contribution):
    """Public subscriber counts have about three significant digits."""
    if not n(channel_subscribers) or not isinstance(net_change,(int,float)):
        return None
    magnitude=(10**max(0,int(math.floor(math.log10(max(channel_subscribers,1))))-2)
               if channel_subscribers>=1000 else 1)
    floor=community_score((net_change-magnitude)/max(period_views,1000))
    ceiling=community_score((net_change+magnitude)/max(period_views,1000))
    factor=WEIGHTS["engagement"]*.30
    low=max(0,round(score-contribution+factor*floor,1))
    high=min(100,round(score-contribution+factor*ceiling,1))
    return {"precision":magnitude,"range":[low,high],
            "width":round(high-low,1),
            "basis":"Approximate public subscriber counter precision; not a statistical confidence interval"}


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
    # Separate evidence-based reach/engagement potential, NOT brand fit or ROI.
    momentum=reach_momentum_score(current["views"],previous["views"],days)
    long_capacity=interpolate(sample["longShare"] or 0,[(0,35),(.2,55),
                           (.4,70),(.6,85),(.8,95),(1,100)])
    impact_dimensions={"reach":dimensions["visibility"],
                       "momentum":momentum,"reactions":round(reaction_points,1),
                       "longFormCapacity":round(long_capacity,1)}
    impact=round(.50*impact_dimensions["reach"]+.25*impact_dimensions["momentum"]+
                 .15*impact_dimensions["reactions"]+.10*impact_dimensions["longFormCapacity"],1)
    return {
        "rating":round(sum(contributions.values()),1),
        "partnershipsImpact":impact,
        "impactDimensions":impact_dimensions,
        "momentumScore":momentum,
        "absoluteGrowthScore":absolute_growth_score(current["views"],previous["views"],days),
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
    result={
        "source":"vidIQ historical channel_stats + YouTube Data API",
        "retrievedDate":date.today().isoformat(),
        "definition":(
            "PROVISIONAL rating: channel reach and growth from dated public counters; "
            "recent uploads' lifetime likes/comments and format mix are only proxies. "
            "A minimum of 3 videos, 10,000 weighted sampled views, 75% interaction "
            "completeness and 15% sample-to-channel ratio is required. That ratio "
            "uses lifetime views and is NOT measured reach coverage. "
            "Unobserved channel traffic does not automatically inherit a 3x multiplier."
        ),
        "partnershipsImpactMethod":("Observed potential only: 50% evidence-discounted weighted reach, "
            "25% acceleration blending relative and absolute views, 15% sampled "
            "reactions, 10% observed recent long-form mix. NOT audience geography, "
            "brand fit, unique viewers, ad inventory, conversion or ROI."),
        "qualityRules":{
            "minimumVideoCount":MIN_OBSERVED_VIDEOS,
            "minimumWeightedSampleViews":MIN_REACTION_VIEWS,
            "minimumInteractionCompleteness":MIN_INTERACTION_COMPLETENESS,
            "minimumSampleToChannelRatio":MIN_SAMPLE_TO_CHANNEL,
            "fullFormatEvidenceRatio":REFERENCE_FORMAT_RATIO,
            "longFormWeight":EDITORIAL_LONG_WEIGHT,
        },
        "windows":{},
    }
    for days in (7,30):
        rows=[]
        for creator in creators:
            if creator.get("benchmark"):
                continue
            cid=creator["id"]
            item=backfill.get(cid)
            row={"key":cid,"name":creator["name"],"url":creator.get("url"),
                 "periodDays":days,"status":"missing_history",
                 "rating":None,"confidence":"insufficient",
                 "source":"vidIQ / YouTube API"}
            if not item or not item["dates"]:
                rows.append(row)
                continue
            end=sorted(item["dates"])[-1]
            cur=window(item["dates"],item["sources"],end,days)
            if not cur or cur.get("anomaly")=="negative_views":
                row.update(status="counter_anomaly" if cur else "missing_baseline",
                           asOf=end)
                rows.append(row)
                continue
            prev=window(item["dates"],item["sources"],cur["start"],days)
            thirty=window(item["dates"],item["sources"],end,REFERENCE_WINDOW)
            ninety=window(item["dates"],item["sources"],end,90)
            older90=(window(item["dates"],item["sources"],ninety["start"],90)
                     if ninety and ninety.get("start") else None)
            row["growth90"]=(dict(gainedViews=ninety["views"],
                previousViews=older90["views"] if older90 and n(older90.get("views")) else None,
                fromDate=ninety["start"],toDate=ninety["end"],
                progressPct=round(100*(ninety["views"]-older90["views"])/max(older90["views"],1000),1)
                    if older90 and n(older90.get("views")) else None,
                momentumScore=reach_momentum_score(ninety["views"],older90["views"],90)
                    if older90 and n(older90.get("views")) else None,
                sourceStart=ninety["sources"][0],sourceEnd=ninety["sources"][1])
                if ninety and n(ninety.get("views")) else None)
            row.update(
                status="visibility_only",asOf=end,fromDate=cur["start"],toDate=end,
                gainedViews=cur["views"],subscribersGained=cur["subs"],
                uploads=cur["uploads"],
                previousViews=prev.get("views") if prev and n(prev.get("views")) else None,
                sourceStart=cur["sources"][0],sourceEnd=cur["sources"][1],
                catalogWarning=cur.get("anomaly")=="video_catalog_adjustment",
            )
            if prev and n(prev.get("views")):
                row["progressPct"]=round(100*(cur["views"]-prev["views"])/
                                         max(prev["views"],1000),1)
                row["momentumScore"]=reach_momentum_score(cur["views"],prev["views"],days)
                row["absoluteGrowthScore"]=absolute_growth_score(cur["views"],prev["views"],days)
                row["absoluteAccelerationViews"]=cur["views"]-prev["views"]
            row["recent30InventoryComplete"]=recent_inventory_complete(videos.get(cid),recent.get("date") or end)
            row["paginationRecovered30d"]=bool(videos.get(cid,{}).get("partial") and row["recent30InventoryComplete"])
            observed=recent_engagement(videos.get(cid),recent.get("date") or end)
            if observed:
                ref=thirty.get("views") if thirty and n(thirty.get("views")) else None
                observed["sampleToChannelRatio"]=round(observed["views"]/ref,4) if ref and ref>0 else 0
                row["observedEngagement"]=observed
            if not prev or not n(prev.get("views")):
                row["status"]="missing_previous_period"
            elif cur.get("uploads") is None or prev.get("uploads") is None:
                row["status"]="unreliable_upload_count"
            elif cur.get("subs") is None:
                row["status"]="missing_subscriber_change"
            else:
                row["status"]=sample_diagnostic(
                    observed,thirty.get("views") if thirty else None) or "candidate"
            if row["status"]!="candidate":
                rows.append(row)
                continue
            sensitivity={str(weight):weight_model(observed,cur,prev,days,weight)
                         for weight in (1,2,3,4)}
            chosen=sensitivity[str(EDITORIAL_LONG_WEIGHT)]
            if chosen is None:
                row["status"]="insufficient_dimensions"
                rows.append(row)
                continue
            subscriber_precision=subscriber_uncertainty(
                item["dates"][end].get("subs"),cur["subs"],cur["views"],
                chosen["rating"],chosen["communityContribution"])
            confidence=("medium" if observed["n"]>=8 and
                        observed["interactionCompleteness"]>=.90 and
                        observed["sampleToChannelRatio"]>=.40 and
                        (subscriber_precision is None or subscriber_precision["width"]<=3)
                        else "low")
            row.update(
                status="provisional",rating=chosen["rating"],
                partnershipsImpact=chosen["partnershipsImpact"],
                impactDimensions=chosen["impactDimensions"],
                confidence=confidence,dimensions=chosen["dimensions"],
                contributions=chosen["contributions"],
                reactionContribution=chosen["reactionContribution"],
                communityContribution=chosen["communityContribution"],
                subscriberRounding=subscriber_precision,
                observedFormatMultiplier=chosen["observedFormatMultiplier"],
                effectiveFormatMultiplier=chosen["effectiveFormatMultiplier"],
                formatEvidenceStrength=chosen["formatEvidenceStrength"],
                estimatedWeightedViews=chosen["estimatedWeightedViews"],
                engagementRate=chosen["engagementRate"],
                momentumScore=chosen["momentumScore"],
                absoluteGrowthScore=chosen["absoluteGrowthScore"],
                communityConversionPercent=round(100*cur["subs"]/
                                                 max(cur["views"],1000),3),
                weightSensitivity={k:{
                    "rating":v["rating"],
                    "visibility":v["dimensions"]["visibility"],
                    "engagement":v["dimensions"]["engagement"]}
                    for k,v in sensitivity.items() if v},
                scoreWeightSpread=round(
                    max(v["rating"] for v in sensitivity.values() if v)-
                    min(v["rating"] for v in sensitivity.values() if v),1),
                note=("Estimated rating: channel reach measured; sampled cumulative "
                      "likes/comments and evidence-discounted long-form mix."),
            )
            rows.append(row)
        result["windows"][str(days)]=rows
    result["coverage"]={}
    for day,rows in result["windows"].items():
        statuses={}
        for row in rows:
            statuses[row["status"]]=statuses.get(row["status"],0)+1
        rated=[r for r in rows if n(r.get("rating"))]
        result["coverage"][day]={
            "creators":len(rows),
            "channelVisibility":sum(n(r.get("gainedViews")) for r in rows),
            "provisionalRatings":len(rated),
            "excludedAnomalies":statuses.get("counter_anomaly",0),
            "statuses":statuses,
            "mediumConfidence":sum(r["confidence"]=="medium" for r in rated),
            "lowConfidence":sum(r["confidence"]=="low" for r in rated),
            "weight3ComparedWith1":round(
                sum(r["weightSensitivity"]["3"]["rating"]-
                    r["weightSensitivity"]["1"]["rating"] for r in rated)/
                len(rated),2) if rated else None,
        }
    return result

if __name__=="__main__":
    import json
    doc=read(ROOT/"datos_dashboard.json",{})
    result=build_previews(doc.get("creators",[]))
    print(json.dumps(result["coverage"],indent=2))
