"""Public-counter dashboard for El Divis. All snapshots are calendar-dated.

Private platform analytics, inferred content matches, paid outcomes and secrets
must not enter this static payload. Production labels and cross-platform matches
are user-maintained in the browser, not inferred from titles.
"""
from __future__ import annotations
from collections import defaultdict
from datetime import date,timedelta
import json
import re
import statistics

CHANNEL="UCzG72cyWI8X4C5vHqr7QESw"
HANDLE="eldivis"
YT_ID=re.compile(r"^[A-Za-z0-9_-]{11}$")
IG_ID=re.compile(r"^[A-Za-z0-9_-]{5,32}$")


def day(value):
    try:return date.fromisoformat(str(value)[:10])
    except (ValueError,TypeError):return None


def count(value):
    return value if isinstance(value,int) and not isinstance(value,bool) and value>=0 else None


def archive(folder):
    """Read both YouTube and Instagram monthly snapshots (different schemas)."""
    rows={}
    for path in sorted(folder.glob("????-??.json")):
        try:items=json.loads(path.read_text(encoding="utf-8")).get("snapshots",[])
        except (OSError,ValueError,AttributeError):continue
        for item in items:
            if isinstance(item,dict) and day(item.get("date")):
                rows[item["date"]]=item
    return [rows[k] for k in sorted(rows)]


def series(snapshots,platform):
    histories=defaultdict(dict)
    for snap in snapshots:
        d=day(snap.get("date"))
        if d is None:continue
        if platform=="youtube":
            owner=next((c for c in snap.get("channels",[]) if c.get("id")==CHANNEL),{})
            items=owner.get("videos",[])
        else:
            items=[v for v in snap.get("reels",{}).values() if v.get("handle")==HANDLE]
        for v in items:
            vid=v.get("id")
            if not isinstance(vid,str) or not (YT_ID if platform=="youtube" else IG_ID).fullmatch(vid):
                continue
            published=day(v.get("publishedAt") if platform=="youtube" else v.get("published"))
            if published is None or published>d:continue
            views=count(v.get("views"))
            if views is None:continue
            histories[vid][d.isoformat()]={
                "date":d.isoformat(),"age":(d-published).days,
                "views":views,"likes":count(v.get("likes")),"comments":count(v.get("comments")),
                "published":published.isoformat(),
                "kind":v.get("kind","unknown") if platform=="youtube" else "reel",
                "title":str(v.get("title") or "")[:240] if platform=="youtube" else "",
                "duration":count(v.get("durationSeconds")) if platform=="youtube" else None,
            }
    return {k:[v[x] for x in sorted(v)] for k,v in histories.items()}


def classify(title):
    t=title.casefold()
    if re.search(r"carlsen|magnus|total chess|fide|federaci[oó]n|faustino|vallejo|campeonato|norma de",t):
        return "actualidad_candidata"
    if re.search(r"mate|sacrific|remate|milagro|estudio|brillante|incre[ií]ble|zugzwang",t):
        return "espectacular_candidato"
    if re.search(r"final|lecci[oó]n|t[aá]ctica|estrateg|aprend|entrena",t):
        return "formacion_candidata"
    return "sin_clasificar"


def pick_age(observations,age):
    # Exact calendar age only. No nearest-date interpolation or invented hours.
    matches=[x for x in observations if x["age"]==age]
    return matches[-1] if matches else None


def platform_rows(snapshots,platform):
    histories=series(snapshots,platform)
    asof=snapshots[-1]["date"] if snapshots else None
    rows=[]
    for vid,obs in histories.items():
        last=obs[-1];published=day(last["published"]);latest=day(asof)
        if latest is None or not 0<=(latest-published).days<=30:continue
        # Historical samples retain original dates, so missing current videos
        # aren't silently treated as having stopped growing.
        milestones={}
        for age in (1,3,7):
            sample=pick_age(obs,age)
            peers=[]
            if sample:
                for other,history in histories.items():
                    if other==vid:continue
                    old=pick_age(history,age)
                    if (old and old["kind"]==sample["kind"] and
                        old["published"]<sample["published"] and old["date"]<sample["date"]):
                        peers.append(old["views"])
            median=statistics.median(peers) if len(peers)>=5 else None
            if median is not None and median<200:median=None
            milestones[str(age)]={"views":sample["views"] if sample else None,
                "date":sample["date"] if sample else None,
                "peers":len(peers),"median":median,
                "ratio":round(sample["views"]/median,2) if sample and median else None}
        previous=next((o for o in obs if day(o["date"])==day(last["date"])-timedelta(days=1)),None)
        delta=last["views"]-previous["views"] if previous and last["views"]>=previous["views"] else None
        url=("https://www.youtube.com/watch?v="+vid if platform=="youtube" else
             "https://www.instagram.com/reel/"+vid+"/")
        rows.append({"platform":platform,"id":vid,"url":url,
            "title":last["title"],"published":last["published"],"asOf":last["date"],
            "age":last["age"],"kind":last["kind"],"duration":last["duration"],
            "views":last["views"],"likes":last["likes"],"comments":last["comments"],
            "delta1":delta,"milestones":milestones,
            "topicHint":classify(last["title"]) if platform=="youtube" else "sin_clasificar",
            "current":last["date"]==asof,
            "observations":[{k:x[k] for k in ("date","age","views")} for x in obs]})
    rows.sort(key=lambda x:(x["published"],x["views"],x["id"]),reverse=True)
    current=[x for x in rows if x["current"]]
    return {"asOf":asof,"videos":rows,"currentCount":len(current),
        "median":statistics.median([r["views"] for r in current]) if current else None,
        "viewsCumulative":sum(r["views"] for r in current) if current else None,
        "milestoneCoverage":{str(age):sum(x["milestones"][str(age)]["views"] is not None for x in rows)
                          for age in (1,3,7)}}


def community(channel_snapshots,ig_snapshots):
    yt=[];ig=[]
    for s in channel_snapshots:
        c=next((x for x in s.get("channels",[]) if x.get("id")==CHANNEL),None)
        if c:
            yt.append({"date":s["date"],"followers":count(c.get("subs")),
                       "views":count(c.get("views"))})
    for s in ig_snapshots:
        c=s.get("profiles",{}).get(HANDLE)
        if c:
            ig.append({"date":s["date"],"followers":count(c.get("followers"))})
    result={}
    for name,rows in (("youtube",yt),("instagram",ig)):
        last=rows[-1] if rows else {}
        d=day(last.get("date"))
        prev=next((r for r in rows if d and day(r["date"])==d-timedelta(days=7)),{})
        def delta(key):
            a,b=last.get(key),prev.get(key)
            return a-b if a is not None and b is not None else None
        result[name]={"asOf":last.get("date"),"followers":last.get("followers"),
            "followers7":delta("followers"),"views7":delta("views"),
            "baseDate":prev.get("date"),"history":rows[-90:]}
    return result


def opportunities(strategy):
    """Only already qualified English/Spanish editorial hypotheses, public URLs."""
    safe=[]
    for item in strategy.get("contentOpportunities",[]):
        if item.get("type")!="cross_market_editorial_test":continue
        safe.append({"name":str(item.get("nameEs") or item.get("nameEn") or "")[:160],
            "sources":[{"title":str(v.get("title") or "")[:240],"url":v.get("url"),
                        "ratio":v.get("outlierRatio")}
                       for v in item.get("sources",[])[:3]
                       if re.fullmatch(r"https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}",str(v.get("url") or ""))],
            "localQualified":item.get("localQualified"),"otherQualified":item.get("otherQualified")})
    return safe[:8]


def build_studio(video_snapshots,channel_snapshots,ig_snapshots,strategy):
    return {"schema":1,"youtube":platform_rows(video_snapshots,"youtube"),
        "instagram":platform_rows(ig_snapshots,"instagram"),
        "community":community(channel_snapshots,ig_snapshots),
        "opportunities":opportunities(strategy),
        "method":"Public dated counters only. Exact calendar age 1/3/7, not first 24/72/168 hours. Minimum five older same-format exact-age peers. No missing-to-zero conversion.",
        "privateMetrics":"Not serialized. Use authenticated Meta/TikTok views or local user import.",
        "studioLabels":"Manual user labels only; title classifier is a provisional editorial hint."}
