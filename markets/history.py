"""Audited historical views/subscribers/videos for one language market.

vidIQ channel_stats contains dated cumulative *public channel counters*. We
derive gains ONLY by subtracting two observed dated counters. A channel's
lifetime total is never presented as views gained during a reporting window.
"""
from __future__ import annotations
import calendar
from datetime import date, timedelta
from pathlib import Path
import json

BASE=Path(__file__).resolve().parent/"en"/"data"
SOURCE="vidIQ channel_stats"
OFFICIAL="YouTube Data API v3"


def read(path,default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError,ValueError):
        return default


def number(v):
    return v if type(v) is int and v>=0 else None


def checked_date(value):
    if not isinstance(value,str):
        return None
    try:
        parsed=date.fromisoformat(value)
        return value if parsed.isoformat()==value else None
    except ValueError:
        return None


def load_series(directory=None, ids=None):
    """Merge backfilled dates with independently captured YouTube API dates.

    Official values win on matching dates; no assumptions about earlier years.
    """
    root=directory or BASE
    allowed=set(ids) if ids is not None else None
    channels={}
    for path in sorted((root/"vidiq_backfill").glob("*.json")):
        doc=read(path,{})
        if doc.get("source")!=SOURCE:
            continue
        for item in doc.get("channels",[]):
            cid=item.get("id")
            if not isinstance(cid,str) or (allowed is not None and cid not in allowed):
                continue
            if path.stem!=cid and not (path.stem.endswith("-priority") and len(doc.get("channels", [])) == len({c.get("id") for c in doc.get("channels", [])})):
                raise ValueError("vidIQ historical channel ID does not match filename: "+path.name)
            entry=channels.setdefault(cid,{"name":item.get("name"),"dates":{},"sources":{}})
            for row in item.get("dailyStats",[]):
                day=checked_date(row.get("date"))
                v=number(row.get("views"))
                if day is None or v is None:
                    continue
                entry["dates"][day]={
                    "views":v,"subs":number(row.get("subscribers")),
                    "videos":number(row.get("videos"))}
                entry["sources"][day]=SOURCE
    for path in sorted((root/"youtube_history").glob("????-??.json")):
        doc=read(path,{})
        for snap in doc.get("snapshots",[]):
            day=checked_date(snap.get("date"))
            if not day:
                continue
            for item in snap.get("channels",[]):
                cid=item.get("id")
                if not isinstance(cid,str) or (allowed is not None and cid not in allowed):
                    continue
                v=number(item.get("views"))
                if v is None:
                    continue
                entry=channels.setdefault(cid,{"name":item.get("title"),"dates":{},"sources":{}})
                entry["dates"][day]={"views":v,"subs":number(item.get("subs")),
                                     "videos":number(item.get("videos"))}
                entry["sources"][day]=OFFICIAL
    return channels


def counter_pair(series,start,end,with_tolerance=False):
    """Compare two real dates; never synthesize a boundary counter."""
    points=series.get("dates",{})
    if with_tolerance:
        a=next((x for d in range(3) if (x:=(date.fromisoformat(start)-timedelta(days=d)).isoformat()) in points),None)
        b=end if end in points else None
    else:
        a=start if start in points else None
        b=end if end in points else None
    if a is None or b is None:
        return None
    old,new=points[a],points[b]
    views=old.get("views"),new.get("views")
    if views is None or new is None:
        return None
    if new["views"] < old["views"]:
        return {"start":a,"end":b,"views":None,"subs":None,"uploads":None,
                "status":"counter_decrease","sourceStart":series["sources"].get(a),
                "sourceEnd":series["sources"].get(b),"revisions":None}
    ordered=sorted(x for x in points if a<=x<=b)
    revised=sum(1 for p,q in zip(ordered,ordered[1:])
                if points[q]["views"]<points[p]["views"])
    diffs={}
    for key,out in (("views","views"),("subs","subs"),("videos","uploads")):
        x,y=old.get(key),new.get(key)
        # Subscriber counts are rounded by YouTube; allow negative sub losses.
        # Catalog/videoCount deletions can be true net negative: report null
        # rather than implying a negative upload rate.
        if number(x) is None or number(y) is None or (key=="videos" and y<x):
            diffs[out]=None
        else:
            diffs[out]=y-x
    return {"start":a,"end":b,**diffs,
            "status":"revised_counters" if revised else "complete",
            "sourceStart":series["sources"].get(a),"sourceEnd":series["sources"].get(b),
            "revisions":revised}


def month_end(year,month):
    return date(year,month,calendar.monthrange(year,month)[1]).isoformat()


def month_rows(series,year,last_month=10):
    result=[]
    for m in range(1,last_month+1):
        start=month_end(year-1,12) if m==1 else month_end(year,m-1)
        end=month_end(year,m)
        pair=counter_pair(series,start,end)
        result.append({"month":m,"views":pair.get("views") if pair else None,
                       "subs":pair.get("subs") if pair else None,
                       "uploads":pair.get("uploads") if pair else None,
                       "coverage":pair["status"] if pair else "missing_baseline",
                       "start":pair["start"] if pair else start,
                       "end":pair["end"] if pair else end,
                       "source":SOURCE,"revisions":pair.get("revisions") if pair else None})
    return result


def joined_year(series,year):
    pair=counter_pair(series,month_end(year-1,12),month_end(year,12))
    if not pair:
        return None
    return {"year":year,"views":pair["views"],"subs":pair["subs"],
            "uploads":pair["uploads"],"quality":pair["status"],
            "source":SOURCE,"start":pair["start"],"end":pair["end"]}


def yoy_entry(cid,name,series):
    m2025=month_rows(series,2025)
    m2026=month_rows(series,2026)
    complete=all(type(x["views"]) is int for x in m2025+m2026)
    compared=lambda s:sum(r["views"] for r in s) if all(type(r["views"]) is int for r in s) else None
    total_a,total_b=compared(m2025),compared(m2026)
    percent=round(100*(total_b-total_a)/total_a,1) if total_a and total_b is not None else None
    full2025=joined_year(series,2025)
    history=[full2025] if full2025 else []
    return {"id":cid,"name":name,"months2025":m2025,"months2026":m2026,
            "comparability":"complete" if complete else "partial",
            "views2025":total_a,"views2026":total_b,"viewsYoY":percent,
            "historicalYears":history,
            "revisionCount":sum(x.get("revisions") or 0 for x in m2025+m2026),
            "source":SOURCE,"cutoff2026":"2026-10-31"}


def date_range(series):
    days=sorted(series.get("dates",{}))
    return {"first":days[0] if days else None,
            "last":days[-1] if days else None,
            "observations":len(days)}


def market_audit(series_by_id,roster):
    creators=[]
    for c in roster:
        s=series_by_id.get(c["id"],{})
        window30=counter_pair(
            s,(date.fromisoformat(max(s["dates"]))-timedelta(days=30)).isoformat(),max(s["dates"]),
            with_tolerance=True) if s.get("dates") else None
        creators.append({"id":c["id"],"name":c["name"],"benchmark":bool(c.get("benchmark")),
                         "coverage":date_range(s),"last30":window30,
                         "has2025":bool(joined_year(s,2025)) if s else False})
    return creators
