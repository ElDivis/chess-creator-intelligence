"""Chess Creator Intelligence 3.0: six source-grounded editorial workspaces.

All rankings are per market. Only public YouTube channel/video counters and
public title metadata enter static pages. Confidence, unavailable baselines,
temporal leakage rules, and retrospective-only evaluation are explicit.
"""
from __future__ import annotations

import re
import statistics
import unicodedata
from collections import Counter, defaultdict
from datetime import date, timedelta
from typing import Any

from intelligence.engine import recent_outliers, number
from intelligence.editorial import classify_title, three_week_channel_acceleration

HORIZON = 3
MIN_BACKTEST = 20
MIN_POSITIVES = 5
MAX_PUBLISHED_DAYS = 30
KNOWN_MARKETS = ("es", "en")

# Limited, inspectable EVENT-level aliases. This is not transcription, image
# understanding or a full multilingual semantic embedding model.
STORY_RULES = {
    "carlsen-no-show": {
        "es": "Incomparecencia de Carlsen", "en": "Carlsen no-show",
        "subject": (r"\bmagnus\b", r"\bcarlsen\b", r"\bbibisara\b",
                    r"\bassaubayeva\b"),
        "context": (r"\bno[\s-]?show\b", r"\bno\s+aparece\b", r"\bno\s+se\s+presenta\b",
                    r"\bincomparecencia\b", r"\bwaiting\b", r"\bwaits?\b", r"\bespera(?:ndo)?\b",
                    r"\babsent\b", r"\babsence\b", r"\bdidn.t\s+show\b"),
        "second": (r"\bmagnus\b", r"\bcarlsen\b", r"\bbibisara\b", r"\bassaubayeva\b"),
    },
    "faustino-gm-norm": {
        "es": "Normas de GM de Faustino Oro", "en": "Faustino Oro GM norms",
        "subject": (r"\bfaustino\b", r"\bfausti\b"),
        "context": (r"\bnorma\b", r"\bnorm\b", r"\bgrandmaster\b", r"\bgran\s+maestro\b",
                    r"\b(?:gm|record|re(́)?cord)\b"),
    },
    "paco-vallejo-comeback": {
        "es": "Regreso de Paco Vallejo", "en": "Paco Vallejo comeback",
        "subject": (r"\bvallejo\b", r"\bpaco\b"),
        "context": (r"\bregresa\b", r"\bvuelve\b", r"\bcomeback\b", r"\breturns\b",
                    r"\bsalamanca\b", r"\bwin(?:s|ning)?\b"),
    },
    "jobava-system": {
        "es": "Sistema Jobava", "en": "Jobava opening",
        "subject": (r"\bjobava\b",),
        "context": (r"\bsistema\b", r"\bopening\b", r"\bapertura\b", r"\blondon\b",
                    r"\battack\b", r"\bataque\b"),
    },
    "time-controls": {
        "es": "Ritmos clásicos 60+30", "en": "60+30 classical time controls",
        "subject": (r"\b60\s*\+\s*30\b",),
        "context": (r"\bfide\b", r"\bclasic\b", r"\bclassical\b", r"\bcontrol\b",
                    r"\britmo\b", r"\btime\b"),
    },
}

STORY_TOPIC = {
    "magnus-carlsen": ("Magnus Carlsen", "Magnus Carlsen"),
    "faustino-oro": ("Faustino Oro", "Faustino Oro"),
    "gukesh": ("Gukesh", "Gukesh"),
    "hikaru-nakamura": ("Hikaru Nakamura", "Hikaru Nakamura"),
    "candidates": ("Torneo de Candidatos", "Candidates Tournament"),
    "world-championship": ("Campeonato del Mundo", "World Championship"),
    "total-chess": ("Total Chess", "Total Chess"),
    "freestyle": ("Chess960 / Freestyle", "Chess960 / Freestyle"),
}

def norm(value: Any) -> str:
    text=unicodedata.normalize("NFKD",str(value or "").casefold())
    return "".join(ch for ch in text if not unicodedata.combining(ch))

def as_date(value):
    try:return date.fromisoformat(str(value)[:10])
    except (ValueError,TypeError):return None

def safe_number(value):
    return value if isinstance(value,(int,float)) and not isinstance(value,bool) and value>=0 else None

def channel_url(cid):
    return "https://www.youtube.com/channel/"+cid

def video_url(vid):
    return "https://www.youtube.com/watch?v="+vid

def stories_for_title(title):
    t=norm(title)
    if not t.strip():return []
    found=[]
    for key,rule in STORY_RULES.items():
        if any(re.search(pattern,t) for pattern in rule["subject"]) and \
           any(re.search(pattern,t) for pattern in rule["context"]):
            found.append(key)
    # Don't replace a specific story with the generic person-only grouping.
    known=classify_title(title)
    for key in known:
        if key in STORY_TOPIC and not (key=="magnus-carlsen" and "carlsen-no-show" in found) \
           and not (key=="faustino-oro" and "faustino-gm-norm" in found):
            found.append("topic:"+key)
    return found

def source_label(key):
    if key.startswith("topic:"):return STORY_TOPIC[key[6:]]
    r=STORY_RULES[key]
    return r["es"],r["en"]

def exact_endpoint(snaps,target,max_lag=2):
    matches=[]
    for s in snaps:
        d=as_date(s.get("date"))
        if d is not None and 0 <= (target-d).days <= max_lag:
            matches.append(((target-d).days,s))
    return min(matches,key=lambda x:x[0])[1] if matches else None

def channel_weekly(roster,snaps):
    if not snaps:return {}
    latest=as_date(snaps[-1].get("date"))
    if latest is None:return {}
    ends=[exact_endpoint(snaps,latest-timedelta(days=n)) for n in (0,7,14,21)]
    values_by_date=[{v.get("id"):v for v in s.get("channels",[])} if s else {} for s in ends]
    result={}
    for c in roster:
        if c.get("benchmark"):continue
        cid=c["id"]
        ends_views=[safe_number(m.get(cid,{}).get("views")) for m in values_by_date]
        increments=[ends_views[i]-ends_views[i+1] if
            ends_views[i] is not None and ends_views[i+1] is not None and
            ends_views[i]>=ends_views[i+1] else None for i in range(3)]
        current=values_by_date[0].get(cid,{})
        recent=ends_views[0]
        subs=safe_number(current.get("subs"))
        ratio=(round(increments[0]/increments[1],2) if increments[0] is not None
               and increments[1] and increments[1]>0 else None)
        accel=(all(x is not None for x in increments) and
               increments[0]>increments[1]>increments[2]>0)
        result[cid]={
            "asOf":latest.isoformat(),"viewsLifetime":recent,
            "subscribers":subs,"uploadsLifetime":safe_number(current.get("videos")),
            "weekViews":increments[0],"priorWeekViews":increments[1],
            "thirdWeekViews":increments[2],"weekOverWeekRatio":ratio,
            "threeWeekAcceleration":accel,"fullThreeWeeks":all(x is not None for x in increments),
            "sourceDates":[s["date"] if s else None for s in ends],
            "observedWeek":increments[0] is not None,
        }
    return result

def recent_video_groups(roster,video_snapshots,outliers):
    latest=video_snapshots[-1] if video_snapshots else {}
    asof=as_date(latest.get("date"))
    mapping={c["id"]:c for c in latest.get("channels",[])}
    outlier_by={(o["creatorId"],o["id"]):o for o in outliers}
    result={}
    for creator in roster:
        if creator.get("benchmark"):continue
        cid=creator["id"]
        ch=mapping.get(cid,{})
        grouped=[]
        for v in ch.get("videos",[]):
            d=as_date(v.get("publishedAt"))
            if not d or asof is None or (asof-d).days not in range(0,MAX_PUBLISHED_DAYS+1):
                continue
            if v.get("kind") not in ("long","brief"):continue
            if not isinstance(v.get("id"),str):continue
            e=outlier_by.get((cid,v["id"]),{})
            grouped.append({
                "id":v["id"],"title":str(v.get("title") or "")[:240],
                "date":d.isoformat(),"kind":v["kind"],"url":video_url(v["id"]),
                "views":safe_number(v.get("views")),"outlierRatio":e.get("outlierRatio"),
                "sampleCount":e.get("sampleCount"),"velocitySignal":e.get("velocitySignal"),
                "confidence":e.get("confidence"),"stories":stories_for_title(v.get("title"))
            })
        result[cid]={"items":grouped,"partial":bool(ch.get("partial")),
                     "titleCoverage":round(sum(bool(x["title"]) for x in grouped)/len(grouped),3)
                        if grouped else None}
    return result

def scorecards(roster,weekly,groups,growth=None):
    growth_by={x["id"]:x for x in (growth or {}).get("creators",[])}
    result=[]
    for c in roster:
        if c.get("benchmark"):continue
        cid=c["id"];w=weekly.get(cid,{});group=groups.get(cid,{"items":[],"partial":True})
        uploads=group["items"];verified=[v for v in uploads if v.get("outlierRatio") is not None]
        ratios=[v["outlierRatio"] for v in verified]
        longs=[v for v in uploads if v["kind"]=="long"]
        briefs=[v for v in uploads if v["kind"]=="brief"]
        growth_card=growth_by.get(cid,{})
        warnings=[]
        if group["partial"]:warnings.append("partial_video_inventory")
        if group["titleCoverage"] is None or group["titleCoverage"]<.80:
            warnings.append("low_title_coverage")
        if len(verified)<3:warnings.append("few_comparable_videos")
        if not w.get("observedWeek"):warnings.append("insufficient_channel_history")
        sample=len(uploads)
        evidence=sorted(verified,key=lambda x:(-(x["outlierRatio"] or 0),- (x["views"] or 0)))[:3]
        med=(round(statistics.median(ratios),2) if len(ratios)>=3 else None)
        card={
            "id":cid,"name":c.get("name") or c.get("title") or cid,
            "market":growth.get("market") if growth else None,
            "channelUrl":channel_url(cid),"category":c.get("category"),
            "size":w.get("subscribers"),"viewsWeek":w.get("weekViews"),
            "subscribersAsOf":w.get("asOf") if w.get("subscribers") is not None else None,
            "weekly":w,"sampleUploads30":sample,"longUploads30":len(longs),
            "briefUploads30":len(briefs),"titleCoverage":group["titleCoverage"],
            "rateableUploads":len(verified),"qualifiedBreakouts":sum(x>=2.5 for x in ratios),
            "sampleOutlierMedian":med,"sampledTopVideos":evidence,
            "contentStrength":("long" if len(longs)>len(briefs) else
                               "brief" if len(briefs)>len(longs) else "mixed"),
            "discoveryEditorialIndex":growth_card.get("discoveryIndex"),
            "beginnerEditorialIndex":growth_card.get("beginnerIndex"),
            "warnings":warnings,
            "scope":"observed_public_content_not_commercial_fitness",
        }
        result.append(card)
    return result

def creator_scout(cards):
    results=[]
    for card in cards:
        w=card["weekly"]
        sample=card["sampleUploads30"]
        if sample==0:continue
        subs=card["size"]
        cohort=("small" if subs is not None and subs<100_000 else
                "medium" if subs is not None and subs<1_000_000 else
                "large" if subs is not None else "unknown")
        enough=not card["warnings"] or (len(card["warnings"])==1 and
                                          card["warnings"][0]=="insufficient_channel_history")
        ratio=w.get("weekOverWeekRatio")
        proof=(w.get("fullThreeWeeks") and w.get("threeWeekAcceleration") and
               w.get("weekViews") is not None and w["weekViews"]>=10_000)
        emerging=(cohort in ("small","medium") and card["qualifiedBreakouts"]>=2 and
                  card["rateableUploads"]>=3 and not "partial_video_inventory" in card["warnings"])
        notable=(ratio is not None and ratio>=1.25 and
                 w.get("weekViews") is not None and w["weekViews"]>=10_000)
        status=("three_week_acceleration" if proof else "emerging_content" if emerging
                 else "weekly_acceleration" if notable else "monitor")
        if status=="monitor" and (cohort=="large" or not enough):
            # The Scout prioritizes genuine smaller-creator opportunities,
            # rather than relabeling a huge incumbent based on a single spike.
            continue
        results.append({
            "id":card["id"],"name":card["name"],"market":card["market"],
            "url":card["channelUrl"],"cohort":cohort,"status":status,
            "weekViews":w.get("weekViews"),"weekRatio":ratio,
            "threeWeekHistory":w.get("fullThreeWeeks"),
            "breakouts":card["qualifiedBreakouts"],
            "samples":card["rateableUploads"],"subscribers":subs,
            "confidence":("observed_3_weeks" if proof else "measured_week"
                if notable else "video_sample" if emerging else "insufficient_history"),
            "evidence":card["sampledTopVideos"],
            "limitations":card["warnings"],
        })
    order={"three_week_acceleration":0,"emerging_content":1,"weekly_acceleration":2,"monitor":3}
    results.sort(key=lambda x:(order[x["status"]],x["cohort"]=="large",
                               -(x["breakouts"] or 0),-(x["weekViews"] or 0),x["id"]))
    return results[:20]

def build_stories(market,local_rows,external_rows,asof):
    latest=as_date(asof)
    by={}
    for row in [*local_rows,*external_rows]:
        vid=row.get("id");cid=row.get("creatorId")
        title=str(row.get("title") or "")
        published=as_date(row.get("publishedAt"))
        if not title.strip() or not cid or not vid or not published or latest is None:
            continue
        if not 0 <= (latest-published).days <= 14:continue
        source_market=row.get("market")
        if source_market not in KNOWN_MARKETS:continue
        for story in stories_for_title(title):
            by.setdefault(story,{})[(source_market,cid,vid)]=row
    stories=[]
    for key,videos in by.items():
        entries=list(videos.values())
        creators={(v["market"],v["creatorId"]) for v in entries}
        if len(creators)<2:continue
        good=[v for v in entries if safe_number(v.get("outlierRatio")) is not None and
              v["outlierRatio"]>=1.5]
        qualified={(v["market"],v["creatorId"]) for v in good}
        qualified_markets=Counter(source_market for source_market,_ in qualified)
        named=source_label(key)
        chosen=sorted(entries,key=lambda x:(
            -int(x in good),-(x.get("outlierRatio") or 0),x["id"]))[:8]
        stories.append({
            "id":key,"nameEs":named[0],"nameEn":named[1],
            "type":"event" if not key.startswith("topic:") else "topic",
            "creatorCount":len(creators),"qualifiedCreatorCount":len(qualified),
            "qualifiedPerMarket":dict(qualified_markets),
            "markets":sorted({v["market"] for v in entries}),
            "crossMarket":len({v["market"] for v in entries})>1,
            "signal":("multi_creator_outperformance" if len(qualified)>=2
                      else "title_overlap_unverified"),
            "source":"public titles and independently measured same-age video counters",
            "evidence":[{
                "market":v["market"],"creator":v.get("creator"),
                "creatorId":v["creatorId"],"videoId":v["id"],
                "title":v.get("title"),"url":v.get("url") or video_url(v["id"]),
                "outlierRatio":v.get("outlierRatio")
            } for v in chosen],
        })
    stories.sort(key=lambda x:(x["signal"]!="multi_creator_outperformance",
        x["type"]!="event",-x["qualifiedCreatorCount"],-x["creatorCount"],x["id"]))
    return stories[:18]

def content_opportunities(market,stories,cards,other_rows):
    results=[]
    for story in stories:
        if story["signal"]!="multi_creator_outperformance":continue
        here=story["qualifiedPerMarket"].get(market,0)
        other="en" if market=="es" else "es"
        abroad=story["qualifiedPerMarket"].get(other,0)
        if abroad>=2 and here==0:
            action="cross_market_editorial_test"
            hypothesis="Similar titles overperformed in the other market; audience fit here is unknown."
        elif here>=2:
            action="local_story_follow_up"
            hypothesis="Multiple local creators overperformed; format, timeliness and audience should be reviewed."
        else:continue
        results.append({
            "id":"story:"+market+":"+story["id"],"type":action,
            "market":market,"nameEs":story["nameEs"],"nameEn":story["nameEn"],
            "localQualified":here,"otherQualified":abroad,
            "hypothesis":hypothesis,
            "sources":story["evidence"][:5],
            "confidence":"review_with_measured_video_evidence",
            "warning":"Title pattern is not demand, causality or business outcome.",
        })
    # Opportunity to test a format: sample must include >=3 measured
    # above-baseline uploads in the other market from >=2 creators.
    foreign=[v for v in other_rows if v.get("market")!=market]
    for fmt in ("long","brief"):
        proof=[v for v in foreign if v.get("format")==fmt and
               safe_number(v.get("outlierRatio")) is not None and v["outlierRatio"]>=1.5
               and v.get("title")]
        own=[c for c in cards if c["contentStrength"]==fmt and c["rateableUploads"]>=3]
        if len(proof)>=3 and len({v["creatorId"] for v in proof})>=2 and not own:
            results.append({
                "id":"format:"+market+":"+fmt,"type":"format_experiment",
                "market":market,"nameEs":"Probar formato "+("largo" if fmt=="long" else "breve"),
                "nameEn":"Test "+("long-form" if fmt=="long" else "short-form")+" format",
                "localQualified":0,"otherQualified":len(proof),
                "hypothesis":"Observed high performers elsewhere; local format opportunity is unverified.",
                "sources":[{"title":v["title"],"url":v["url"],"outlierRatio":v["outlierRatio"],
                            "market":v["market"],"creator":v["creator"]} for v in proof[:5]],
                "confidence":"experimental_transfer","warning":"Not a proven content gap or demand estimate."
            })
    return results[:12]

def backtest_videos(roster,video_snapshots,horizon=HORIZON):
    """Walk-forward simulation: at t, features may only access captures <= t.

    Future labels are observed at t+3..4 days. Each (channel,video) counts at
    most once, preventing repeated days inflating measured precision.
    """
    stats={"horizonDays":horizon,"evaluated":0,"truePositive":0,"falsePositive":0,
           "falseNegative":0,"trueNegative":0,"precision":None,"recall":None,
           "baselineBreakoutRate":None,"readiness":"insufficient_history",
           "outcomeMissing":0,"asOf":video_snapshots[-1]["date"] if video_snapshots else None,
           "examples":[],"method":"Frozen early signals versus later same-age measured breakout; no future features"}
    if len(video_snapshots)<4:return stats
    snaps=sorted(video_snapshots,key=lambda x:x["date"])[-65:]
    cache={}
    def snapshot_rows(i):
        if i not in cache:
            rows,_=recent_outliers(roster,snaps[:i+1])
            cache[i]={(r["creatorId"],r["id"]):r for r in rows}
        return cache[i]
    seen=set(); records=[]
    # Sparse origin points avoid re-scoring one viral video repeatedly.
    for i in range(len(snaps)-1):
        d=as_date(snaps[i].get("date"))
        if d is None:continue
        futures=[(j,(as_date(snaps[j].get("date"))-d).days)
                 for j in range(i+1,len(snaps)) if as_date(snaps[j].get("date"))]
        futures=[(j,days) for j,days in futures if horizon<=days<=horizon+1]
        if not futures:continue
        j=min(futures,key=lambda item:item[1])[0]
        earlier=snapshot_rows(i);later=snapshot_rows(j)
        for key,r in earlier.items():
            if key in seen or r["ageDays"]>7 or r["ageDays"]<1 or r["outlierRatio"] is None:
                continue
            seen.add(key)
            future=later.get(key)
            if not future or future["outlierRatio"] is None:
                stats["outcomeMissing"]+=1
                continue
            prediction=(r["outlierRatio"]>=1.5 or r.get("velocitySignal")=="accelerating")
            label=future["outlierRatio"]>=2.5
            name=("truePositive" if prediction and label else
                  "falsePositive" if prediction else
                  "falseNegative" if label else "trueNegative")
            stats[name]+=1
            records.append({"videoId":r["id"],"creatorId":r["creatorId"],
                "origin":d.isoformat(),"outcome":snaps[j]["date"],
                "signal":prediction,"becameBreakout":label,
                "initialRatio":r["outlierRatio"],"laterRatio":future["outlierRatio"],
                "url":r["url"]})
    n=sum(stats[k] for k in ("truePositive","falsePositive","falseNegative","trueNegative"))
    stats["evaluated"]=n
    if n:
        actual=stats["truePositive"]+stats["falseNegative"]
        predicted=stats["truePositive"]+stats["falsePositive"]
        stats["baselineBreakoutRate"]=round(actual/n,3)
        if predicted:stats["precision"]=round(stats["truePositive"]/predicted,3)
        if actual:stats["recall"]=round(stats["truePositive"]/actual,3)
    stats["readiness"]=("retrospective_sample" if n>=MIN_BACKTEST and
         (stats["truePositive"]+stats["falseNegative"])>=MIN_POSITIVES
         else "insufficient_validation")
    stats["examples"]=records[-10:]
    return stats

def predictive_watchlist(intelligence,backtest):
    evidence=[]
    for x in intelligence.get("videos",[]):
        if x.get("outlierRatio") is None or not 1 <= (x.get("ageDays") or 0) <= 7:
            continue
        if not (x["outlierRatio"]>=1.5 or x.get("velocitySignal")=="accelerating"):
            continue
        evidence.append({
            "videoId":x["id"],"creatorId":x["creatorId"],"creator":x.get("creator"),
            "title":x.get("title"),"url":x["url"],"format":x.get("format"),
            "ratio":x["outlierRatio"],"asOf":x.get("asOf"),
            "velocity":x.get("velocitySignal"),"ageDays":x.get("ageDays"),
            "status":"experimental_early_warning",
            "probability":None,
            "evidenceQuality":x.get("confidence"),
            "caveat":"Early warning from measured public counters; not a calibrated probability."
        })
    evidence.sort(key=lambda x:(-x["ratio"],x["videoId"]))
    return evidence[:12]

def quality_report(roster,channels,videos,intelligence,groups,backtest):
    current=videos[-1] if videos else {}
    creators=[r for r in roster if not r.get("benchmark")]
    observed_ids={r.get("id") for r in current.get("channels",[])}
    assessed=intelligence.get("quality",{})
    snapshots=len(videos)
    n=sum(len(group["items"]) for group in groups.values())
    title=sum(sum(bool(x["title"]) for x in group["items"]) for group in groups.values())
    partial=[r["id"] for r in creators if groups.get(r["id"],{}).get("partial")]
    ch_latest=channels[-1]["date"] if channels else None
    warnings=[]
    if snapshots<7:warnings.append("short_video_history")
    if assessed.get("ratedVideos",0)<20:warnings.append("few_comparable_outliers")
    if n and title/n<.8:warnings.append("incomplete_titles")
    if partial:warnings.append("partial_channel_video_inventory")
    if backtest.get("readiness")!="retrospective_sample":warnings.append("predictive_not_validated")
    return {
        "asOf":current.get("date"),"channelAsOf":ch_latest,
        "cohort":len(creators),"observedChannels":len(observed_ids),
        "partialChannels":partial,"videoSnapshotDays":snapshots,
        "recentUploads":n,"titled":title,
        "titleCoverage":round(title/n,3) if n else None,
        "outlierRated":assessed.get("ratedVideos"),
        "outlierObserved":assessed.get("trackedVideos"),
        "outlierCoverage":(round(assessed["ratedVideos"]/assessed["trackedVideos"],3)
            if assessed.get("trackedVideos") else None),
        "backtestReadiness":backtest.get("readiness"),
        "warnings":warnings,
        "method":"Observed YouTube public counters only; independent markets and conservative missingness",
    }

def build_strategy(roster,video_snapshots,channel_snapshots,intelligence,growth,
                   foreign_intelligence,*,market="es"):
    if market not in KNOWN_MARKETS:raise ValueError("Unsupported market")
    local_rows=[{**row,"market":market} for row in intelligence.get("videos",[])]
    foreign=[dict(row) for row in foreign_intelligence.get("videos",[])
             if row.get("market") in KNOWN_MARKETS and row.get("market")!=market]
    dated=video_snapshots[-1]["date"] if video_snapshots else None
    w=channel_weekly(roster,channel_snapshots)
    groups=recent_video_groups(roster,video_snapshots,local_rows)
    score=scorecards(roster,w,groups,growth)
    scout=creator_scout(score)
    stories=build_stories(market,local_rows,foreign,dated)
    opportunities=content_opportunities(market,stories,score,foreign)
    audit=backtest_videos(roster,video_snapshots)
    quality=quality_report(roster,channel_snapshots,video_snapshots,intelligence,groups,audit)
    return {
        "schema":3,"market":market,"asOf":dated,
        "scope":"only_monitored_roster_no_unverified_external_creator_discovery",
        "scout":scout,"stories":stories,"contentOpportunities":opportunities,
        "scorecards":score,"predictiveWatchlist":predictive_watchlist(intelligence,audit),
        "backtest":audit,"quality":quality,
        "limitations":[
            "Experimental editorial screening, not commercial fit or conversion attribution.",
            "Story grouping uses inspectable event/entity aliases in titles, not video/transcript understanding.",
            "Predictive watchlist shows no calibrated probabilities until independent prospective validation.",
            "Scout covers existing tracked channels only; new channel onboarding requires verified roster additions."
        ],
    }
