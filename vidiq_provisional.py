"""YouTube rankings backed by vidIQ daily history and YouTube API snapshots.

The 7/30-day channel deltas and subscriber gains are measured from historical
public counters. Engagement is a *proxy* from current cumulative like/comment
counts on videos uploaded recently; NOT engagement gained in the same window.
The preview never overwrites the stricter Creator Rating verified series.
"""
from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
from creator_rating import rubric, WEIGHTS, stability_points
from creator_rankings import archive_snapshots, n, read

ROOT = Path(__file__).resolve().parent
REFERENCE_WINDOW = 30
MIN_REACTION_VIEWS = 3000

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
    if not sample_row or sample_row.get("partial"):
        return None
    since=(date.fromisoformat(at)-timedelta(days=30)).isoformat()
    selected=[]
    for v in sample_row.get("videos", []):
        if v.get("kind") not in ("long","brief"):
            continue
        if not v.get("publishedAt") or v["publishedAt"][:10]<since:
            continue
        if not all(n(v.get(k)) for k in ("views","likes","comments")):
            continue
        if v["views"]<=0:
            continue
        selected.append(v)
    if not selected:
        return None
    weighted_views=sum((3 if x["kind"]=="long" else 1)*x["views"] for x in selected)
    observed_views=sum(x["views"] for x in selected)
    likes=sum(x["likes"] for x in selected)
    comments=sum(x["comments"] for x in selected)
    reactions=sum((3 if x["kind"]=="long" else 1)*(x["likes"]+3*x["comments"]) for x in selected)
    return {"n":len(selected),"views":observed_views,
            "weightedViews":weighted_views,"likes":likes,"comments":comments,
            "engagementRate":reactions/weighted_views,
            "longShare":sum(x["views"] for x in selected if x["kind"]=="long")/observed_views,
            "observedAt":at,"basis":"Lifetime counters of observed videos published in the last 30 days; NOT period-gained engagement"}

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
