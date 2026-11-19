"""Multilingual, source-linked editorial topics and measured weekly channel momentum.

A detected phrase is a headline match, not evidence about a video's content
or the cause of its performance. Cross-market trends never pool audiences.
"""
from __future__ import annotations
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date, timedelta

TOPICS = {
    "magnus-carlsen": ("Magnus Carlsen", "Magnus Carlsen",
        (r"\bmagnus\b", r"\bcarlsen\b")),
    "faustino-oro": ("Faustino Oro", "Faustino Oro",
        (r"\bfaustino\s+oro\b", r"\bfausti\b", r"\bfaustino\b")),
    "hikaru-nakamura": ("Hikaru Nakamura", "Hikaru Nakamura",
        (r"\bhikaru\b", r"\bnakamura\b")),
    "gukesh": ("Gukesh", "Gukesh", (r"\bgukesh\b",)),
    "alireza-firouzja": ("Alireza Firouzja", "Alireza Firouzja",
        (r"\bfirouzja\b", r"\balireza\b")),
    "fabiano-caruana": ("Fabiano Caruana", "Fabiano Caruana",
        (r"\bcaruana\b", r"\bfabiano\b")),
    "ju-wenjun": ("Ju Wenjun", "Ju Wenjun", (r"\bju\s+wenjun\b",)),
    "gothamchess": ("GothamChess", "GothamChess",
        (r"\bgothamchess\b", r"\blevy\s+rozman\b")),
    "women-chess": ("Ajedrez femenino", "Women's chess",
        (r"\bajedrez\s+femenino\b", r"\bwomens\s+chess\b", r"\bwomen.s\s+chess\b")),
    "world-championship": ("Mundial de ajedrez", "World Chess Championship",
        (r"\bmundial\s+de\s+ajedrez\b", r"\bcampeonato\s+del\s+mundo\b",
         r"\bworld\s+chess\s+championship\b", r"\bworld\s+championship\b")),
    "candidates": ("Torneo de Candidatos", "Candidates Tournament",
        (r"\bcandidates\s+tournament\b", r"\btorneo\s+de\s+candidatos\b", r"\bcandidates\b")),
    "total-chess": ("Total Chess", "Total Chess", (r"\btotal\s+chess\b",)),
    "chess-olympiad": ("Olimpiada de ajedrez", "Chess Olympiad",
        (r"\bolimpiada\s+de\s+ajedrez\b", r"\bchess\s+olympiad\b")),
    "cheating": ("Polémicas de trampas", "Cheating controversies",
        (r"\btrampas\s+en\s+ajedrez\b", r"\bchess\s+cheating\b",
         r"\bcheating\s+scandal\b", r"\bchess\s+cheater\b")),
    "blitz": ("Blitz", "Blitz", (r"\bblitz\b", r"\bajedrez\s+relampago\b")),
    "freestyle": ("Chess960 / Freestyle", "Chess960 / Freestyle",
        (r"\bfreestyle\s+chess\b", r"\bchess\s*960\b", r"\bajedrez\s+960\b")),
}
STOP = set("""the a an and or is are of to in for with on at from this that who how what why
el la los las de del un una unos unas en con por para que como cuando quien quienes
es son su sus fue ser no si se lo al ya hoy nuevo nueva mejor peores en vivo video
videos videos chess ajedrez game games partida partidas games jugar jugando vs
versus chesscom official reaction best epic amazing crazy insane top latest last
video shorts short long live analysis analisis world mundial torneo championship
campeonato esta este estos estas ahora gana pierde won lost playing plays
magnus carlsen faustino oro hikaru nakamura gukesh chesscom com
""".split())


def normalize(text):
    raw = unicodedata.normalize("NFKD", str(text or "").casefold())
    return "".join(c for c in raw if not unicodedata.combining(c))


def classify_title(title):
    """Canonical ES/EN topics. Matches title only, not audience/video content."""
    text = normalize(title)
    return [topic for topic,(_,_,patterns) in TOPICS.items()
            if any(re.search(p,text) for p in patterns)]


def phrases(title):
    """Conservative title n-grams for emerging-topic discovery (low confidence)."""
    tokens = re.findall(r"[a-z0-9]{3,}", normalize(title))
    grams = set()
    for size in (2,3):
        for i in range(len(tokens)-size+1):
            seq = tokens[i:i+size]
            if all(x not in STOP for x in seq) and not all(x.isdigit() for x in seq):
                grams.add(" ".join(seq))
    return grams


def _date(text):
    try:
        return date.fromisoformat(str(text)[:10])
    except (ValueError, TypeError):
        return None


def multi_creator_topics(rows, *, asof=None, include_phrases=True, max_topics=12):
    """Require distinct creators AND measured above-baseline video evidence.

    Supports two markets but never adds views together across markets. A
    repeated title phrase is a *candidate*, not automatic proof of viral trend.
    """
    latest = _date(asof) if asof else max(
        (_date(x.get("asOf")) for x in rows if _date(x.get("asOf"))), default=None)
    if latest is None:
        return []
    groups = defaultdict(dict)
    for row in rows:
        vid, cid, title = row.get("id"), row.get("creatorId"), row.get("title")
        published = _date(row.get("publishedAt"))
        if not vid or not cid or not isinstance(title,str) or not title.strip() or published is None:
            continue
        if not (0 <= (latest-published).days <= 7):
            continue
        ratio = row.get("outlierRatio")
        # Same-age measured evidence is necessary before claiming a breakout
        # across creators. Null and below 1.5 are not viral evidence.
        if not isinstance(ratio,(int,float)) or isinstance(ratio,bool) or ratio<1.5:
            continue
        market = row.get("market") or "unknown"
        keys = [("canonical",x) for x in classify_title(title)]
        if include_phrases:
            keys += [("phrase",x) for x in phrases(title)]
        for key in keys:
            groups[key][(market,cid,vid)]=row
    results=[]
    for (mode,key),unique in groups.items():
        videos=list(unique.values())
        creator_ids={v["creatorId"] for v in videos}
        if len(creator_ids)<2:
            continue
        if mode=="phrase" and len(videos)<3:
            continue
        markets=sorted({v.get("market") or "unknown" for v in videos})
        if mode=="canonical":
            label_es,label_en=TOPICS[key][0:2]
        else:
            label_es=label_en=key
        ranked=sorted(videos,key=lambda v:(
            -(v.get("outlierRatio") or 0), -v.get("viewsLifetime",0),v["id"]))
        # One representative per creator prevents a high-frequency uploader
        # swamping the topic's list of source videos.
        chosen=[];seen=set()
        for row in ranked:
            if row["creatorId"] not in seen:
                chosen.append({"id":row["id"],"creator":row.get("creator"),
                    "creatorId":row["creatorId"],"market":row.get("market"),
                    "url":row["url"],"title":row["title"],
                    "outlierRatio":row["outlierRatio"]})
                seen.add(row["creatorId"])
            if len(chosen)==6:break
        results.append({
            "id":("topic:" if mode=="canonical" else "phrase:")+key,
            "kind":mode,"labelEs":label_es,"labelEn":label_en,
            "creatorCount":len(creator_ids),"videoCount":len(videos),
            "markets":markets,"crossMarket":len(markets)>1,
            "topRatio":round(max(v["outlierRatio"] for v in videos),2),
            "examples":chosen,
            "confidence":"measured_multi_creator" if mode=="canonical" else "candidate_phrase",
            "interpretation":"Repeated video title/topic match with independent creators and >=1.5x age-matched performance. Not causal evidence.",
        })
    results.sort(key=lambda x:(x["kind"]!="canonical",not x["crossMarket"],
                              -x["creatorCount"],-x["topRatio"],x["id"]))
    return results[:max_topics]


def archived_channel_snapshots(folder):
    from intelligence.engine import read_snapshots
    return read_snapshots(folder)


def three_week_channel_acceleration(snapshots, ids=None):
    """Three non-overlapping measured 7d windows, four independent endpoints."""
    if not snapshots:return {}
    records=sorted(snapshots,key=lambda s:s.get("date",""))
    latest=_date(records[-1]["date"])
    if latest is None:return {}
    def endpoint(target):
        possibilities=[]
        for snap in records:
            d=_date(snap.get("date"))
            if d is not None and 0 <= (target-d).days <= 2:
                possibilities.append((target-d,snap))
        return min(possibilities,key=lambda x:x[0])[1] if possibilities else None
    bounds=[endpoint(latest-timedelta(days=7*i)) for i in range(4)]
    if any(b is None for b in bounds):return {}
    mapping=[{c.get("id"):c for c in snap.get("channels",[])}
             for snap in bounds]
    keys=set(mapping[0]) if ids is None else set(ids)
    out={}
    for cid in keys:
        values=[m.get(cid,{}).get("views") for m in mapping]
        if any(not isinstance(x,int) or isinstance(x,bool) for x in values):
            continue
        gains=[values[i]-values[i+1] for i in range(3)]
        if min(gains)<0:continue
        # Chronological order oldest -> newest; strictly accelerating.
        out[cid]={
            "weeklyViews":[*reversed(gains)],
            "accelerating":gains[2]<gains[1]<gains[0] and gains[2]>0,
            "weeklyDates":[s["date"] for s in reversed(bounds)],
            "source":"YouTube Data API v3 · channel counters",
        }
    return out
