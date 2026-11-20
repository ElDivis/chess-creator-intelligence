"""English Scout candidate ranking without mixing unverified vidIQ and YouTube data."""
from __future__ import annotations
import re
from datetime import date,timedelta
from pathlib import Path
from intelligence.engine import read_snapshots

CHANNEL_RE=re.compile(r"^UC[A-Za-z0-9_-]{22}$")


def parse_date(value):
    try:return date.fromisoformat(str(value)[:10])
    except(ValueError,TypeError):return None


def closest(snapshots,target):
    matches=[]
    for snap in snapshots:
        stamp=parse_date(snap.get("date"))
        if stamp is not None and 0<=(target-stamp).days<=1:
            matches.append(((target-stamp).days,snap))
    return min(matches,key=lambda pair:pair[0])[1] if matches else None


def proper(value):
    return (isinstance(value,(int,float)) and not isinstance(value,bool)
            and value>=0)


def read_en_history(folder):
    return read_snapshots(folder)


def build_external_candidates(seed,history,active_roster,*,today=None):
    """YouTube ID verification is independent from the vidIQ niche/language tag."""
    from scout.collect_en import validate_candidates
    verified_candidates=validate_candidates(seed,{"channels":active_roster})
    latest=history[-1] if history else {"date":None,"channels":[]}
    asof=latest.get("date")
    d=parse_date(asof)
    by_id={x.get("id"):x for x in latest.get("channels",[])}
    prior=closest(history,d-timedelta(days=7)) if d is not None else None
    prior_by={x.get("id"):x for x in prior.get("channels",[])} if prior else {}
    now=today if isinstance(today,date) else date.today()
    warnings=[]
    if d is None:
        warnings.append("No independent YouTube API verification snapshot yet; all candidates provisional.")
    elif (now-d).days>2:
        warnings.append("External Scout YouTube snapshot older than two days.")
    if len(verified_candidates)<len(seed.get("channels",[])):
        warnings.append("Candidates already promoted to active roster excluded from discovery.")
    cards=[]
    for item in verified_candidates:
        cid=item["id"]
        observed=by_id.get(cid,{})
        prior_counter=prior_by.get(cid,{})
        official=bool(observed.get("verified"))
        views=observed.get("views")
        previous_views=prior_counter.get("views")
        views7=(views-previous_views if official and prior_counter.get("verified") and
                proper(views) and proper(previous_views) and views>=previous_views else None)
        subs=observed.get("subs")
        previous_subs=prior_counter.get("subs")
        subs7=(subs-previous_subs if official and prior_counter.get("verified") and
               proper(subs) and proper(previous_subs) and subs>=previous_subs else None)
        videos=observed.get("videos",[])
        # Public-title chess relevance is only a coarse classifier, not
        # independent validation of ownership, originality or audience.
        chess_terms=("chess","checkmate","carlsen","chessboard","gambit",
                     "sacrifice","grandmaster","opening","elo","blitz",
                     "candidates","chess960","chesscom")
        title_hits=sum(any(term in str(v.get("title","")).lower() for term in chess_terms)
                       for v in videos)
        relevance="titles_chess_related" if title_hits>=2 else "editorial_review_required"
        secondary=item.get("vidiq",{})
        growth=secondary.get("viewsGrowth30Pct")
        growth=round(growth,2) if isinstance(growth,(int,float)) and not isinstance(growth,bool) else None
        sub_growth=secondary.get("subsGrowth30Pct")
        sub_growth=round(sub_growth,2) if isinstance(sub_growth,(int,float)) and not isinstance(sub_growth,bool) else None
        card={
            "id":cid,"name":observed.get("title") or item["name"],
            "vidiqName":item["name"],"handle":item.get("handle"),
            "url":"https://www.youtube.com/channel/"+cid,"source":"vidIQ discovery + YouTube API"
                if official else "vidIQ discovery only",
            "firstSeen":seed.get("discoveredAt"),"language":"en",
            "englishLanguageVerified":False,
            "identityVerified":official,"editorialReview":"pending",
            "relevance":relevance if official else "not_yet_checked",
            "observedAt":asof if official else None,
            "subscribers":subs if official else secondary.get("subscribers"),
            "subscriberSource":"YouTube API" if official else "vidIQ provisional",
            "viewsLifetime":views if official else None,
            "gainedViews7d":views7,"gainedSubs7d":subs7,
            "views30GrowthPctVidiq":growth,"subs30GrowthPctVidiq":sub_growth,
            "vidiqAsOf":secondary.get("asOf"),"formatHint":item.get("formatHint"),
            "lastVideoPublishedVidiq":secondary.get("lastVideoPublished"),
            "recentVideos":[{"id":v["id"],"title":v.get("title"),"url":v.get("url"),
                             "publishedAt":v.get("publishedAt"),
                             "viewsLifetime":v.get("views"),
                             "kind":v.get("kind"),"outlierRatio":None}
                            for v in videos[:5] if re.fullmatch(r"[A-Za-z0-9_-]{11}",v.get("id",""))],
            "score":None,
            "warnings":(
                ["Public channel identity not yet verified by YouTube API"] if not official else
                ["Chess/language/originality require editorial verification"] if relevance!="titles_chess_related" else
                ["Language/originality/brand fit need editorial verification"]
            ),
        }
        cards.append(card)
    def priority(row):
        # Official seven-day measured growth is preferred; otherwise ranking
        # uses vidIQ *provisional* reported % (never converted to official views).
        verified=row["identityVerified"]
        g=row["gainedViews7d"]
        provisional=row["views30GrowthPctVidiq"]
        return (0 if verified and g is not None else 1 if verified else 2,
                -(g if g is not None else -1),
                -(provisional if provisional is not None else -999),row["id"])
    cards.sort(key=priority)
    return {
        "schema":1,"market":"en","discoveryDate":seed.get("discoveredAt"),
        "officialAsOf":asof,
        "seedSource":seed.get("provider"),
        "verification":"YouTube channel ID only, not English language or creator commercial fit",
        "candidates":cards,
        "count":len(cards),"youtubeVerified":sum(x["identityVerified"] for x in cards),
        "officialWeekMeasured":sum(x["gainedViews7d"] is not None for x in cards),
        "warnings":warnings,
        "method":"Distinct external candidates, daily YouTube API counters, 7d gains only from dated official endpoints; vidIQ 30d percent estimates stay separately labeled.",
    }
