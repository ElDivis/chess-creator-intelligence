"""Language-independent concept extraction for EN/ES chess headlines.

This is an auditable lexical-semantic bridge (entity + event + intent), not
a neural embedding model or claim to have watched videos. Distinguishes same
person from same event; disagreements are disclosed as review candidates.
"""
from __future__ import annotations
from collections import Counter,defaultdict
from datetime import date
import re
import unicodedata

ENTITIES={
    "magnus-carlsen":(r"\bmagnus\b",r"\bcarlsen\b"),
    "bibisara-assaubayeva":(r"\bbibisara\b",r"\bassaubayeva\b"),
    "faustino-oro":(r"\bfausti\b",r"\bfaustino\b"),
    "gukesh":(r"\bgukesh\b",),
    "hikaru-nakamura":(r"\bhikaru\b",r"\bnakamura\b"),
    "fabiano-caruana":(r"\bfabiano\b",r"\bcaruana\b"),
    "alireza-firouzja":(r"\balireza\b",r"\bfirouzja\b"),
    "levy-rozman":(r"\bgothamchess\b",r"\blevy\b",r"\brozman\b"),
    "paco-vallejo":(r"\bvallejo\b",r"\bpaco\s+vallejo\b"),
    "judit-polgar":(r"\bpolgar\b",r"\bjudit\b"),
    "anand":(r"\banand\b",r"\bviswanathan\b"),
    "fide":(r"\bfide\b",)
}
EVENTS={
    "absence":(r"\bno[\s-]?show\b",r"\bdoesn.t\s+(?:show|arrive|appear)\b",
       r"\bdidn.t\s+(?:show|arrive|appear)\b",r"\bmissing\b",r"\babsen[ct]\b",
       r"\bincomparecencia\b",r"\bno\s+(?:se\s+)?presenta\b",r"\bno\s+aparece\b",
       r"\bwaiting\s+for\b",r"\besperando\s+a\b",r"\bespera\s+a\b"),
    "gm-norm":(r"\b(?:gm|grandmaster)\s+norm\b",r"\bnorma\s+de\s+gm\b",
       r"\bnorma\s+de\s+gran\s+maestro\b",r"\bsecond\s+norm\b",
       r"\btercera\s+norma\b"),
    "win":(r"\bwins?\b",r"\bbeat(?:s|ing)?\b",r"\bvictory\b",r"\bgana\b",
       r"\bvence\b",r"\bganador\b",r"\bchampion\b",r"\bcampeon\b"),
    "loss":(r"\bloses?\b",r"\blost\b",r"\bdefeat(?:ed)?\b",r"\bpierde\b",
       r"\bperdio\b",r"\bderrotado\b"),
    "controversy":(r"\bcontrovers(?:y|ial)\b",r"\bscandal\b",r"\bdrama\b",
       r"\bpolemica\b",r"\bescandalo\b",r"\bvuelve\s+a\s+liarla\b",
       r"\bincident\b"),
    "return":(r"\bcomeback\b",r"\breturns?\b",r"\bback\s+to\s+chess\b",
       r"\bvuelve\b",r"\bregresa\b",r"\bretorno\b"),
    "interview":(r"\binterview\b",r"\bentrevista\b"),
    "explainer":(r"\bexplained\b",r"\bexplains?\b",r"\bhow\s+to\b",
       r"\bexplicado\b",r"\bexplica\b",r"\bcomo\s+(?:jugar|ganar|funciona)\b"),
    "final":(r"\bgrand\s+final\b",r"\b(?:la\s+)?final\b",r"\bfinals\b"),
}
TOPICS={
    "jobava-opening":(r"\bjobava\b",),
    "london-system":(r"\blondon\s+system\b",r"\bsistema\s+londres\b"),
    "chess960":(r"\bchess\s*960\b",r"\bfreestyle\s+chess\b",r"\bajedrez\s*960\b"),
    "total-chess":(r"\btotal\s+chess\b",),
    "world-championship":(r"\bworld\s+chess\s+championship\b",
        r"\bchess\s+world\s+championship\b",r"\bmundial\s+de\s+ajedrez\b",
        r"\bcampeonato\s+del\s+mundo\b"),
    "candidates":(r"\bcandidates\s+tournament\b",r"\btorneo\s+de\s+candidatos\b"),
    "60+30":(r"\b60\s*\+\s*30\b",),
}
EVENT_NAMES={
"absence":("Incomparecencia / espera","No-show / waiting"),
"gm-norm":("Norma de GM","GM norm"),
"win":("Victoria","Victory"),"loss":("Derrota","Defeat"),
"controversy":("Polémica","Controversy"),
"return":("Regreso","Comeback"),"interview":("Entrevista","Interview"),
"explainer":("Explicación","Explainer"),"final":("Final","Final")
}
TOPIC_NAMES={
"jobava-opening":("Apertura Jobava","Jobava opening"),
"london-system":("Sistema Londres","London System"),
"chess960":("Chess960 / Freestyle","Chess960 / Freestyle"),
"total-chess":("Total Chess","Total Chess"),
"world-championship":("Campeonato del Mundo","World Championship"),
"candidates":("Candidatos","Candidates"),
"60+30":("Ritmo 60+30","60+30 time controls"),
}
ENTITY_NAMES={
"magnus-carlsen":"Magnus Carlsen","bibisara-assaubayeva":"Bibisara Assaubayeva",
"faustino-oro":"Faustino Oro","gukesh":"Gukesh",
"hikaru-nakamura":"Hikaru Nakamura","fabiano-caruana":"Fabiano Caruana",
"alireza-firouzja":"Alireza Firouzja","levy-rozman":"Levy Rozman",
"paco-vallejo":"Paco Vallejo","judit-polgar":"Judit Polgar",
"anand":"Vishy Anand","fide":"FIDE"
}
STOP={"chess","ajedrez","the","a","an","and","on","of","es","un","una","los","las",
"partida","game","shorts","short","video","new","el","la","de","del","en",
"con","por","para","that","this","and","chesscom","com","gm","vs","versus"}


def normalize(value):
    raw=unicodedata.normalize("NFKD",str(value or "").casefold())
    return "".join(c for c in raw if not unicodedata.combining(c))


def matches(text,patterns):
    return any(re.search(p,text) for p in patterns)


def signature(title):
    t=normalize(title)
    entities=[key for key,p in ENTITIES.items() if matches(t,p)]
    topics=[key for key,p in TOPICS.items() if matches(t,p)]
    events=[key for key,p in EVENTS.items() if matches(t,p)]
    # When text says someone "lost to" another, never label the target as a
    # winner without reading the video. This taxonomy describes a headline,
    # not who won or who was absent.
    tokens={x for x in re.findall(r"[a-z0-9]{4,}",t)
            if x not in STOP}
    return {"entities":entities,"events":events,"topics":topics,"tokens":sorted(tokens)}


def signature_keys(sig):
    keys=[]
    for entity in sig["entities"]:
        for event in sig["events"]:
            if event in ("absence","gm-norm","controversy","return","interview","explainer","final"):
                keys.append(("entity-event",entity,event))
            # Win/loss alone is ambiguous (who is the winner?) and not a
            # stable event key. It remains visible as topical context only.
    for topic in sig["topics"]:
        for event in sig["events"]:
            if event in ("absence","gm-norm","controversy","return","explainer","final"):
                keys.append(("topic-event",topic,event))
        if topic in ("jobava-opening","london-system","chess960","60+30"):
            keys.append(("topic",topic,""))
    # Broader same-person coverage gets a separate lower-confidence topic
    # cluster, never mistaken for the same incident.
    for entity in sig["entities"]:
        if entity!="fide":
            keys.append(("person",entity,""))
    return list(dict.fromkeys(keys))


def label(key):
    kind,subject,event=key
    if kind=="topic":
        return TOPIC_NAMES.get(subject,(subject,subject))
    if kind=="person":
        name=ENTITY_NAMES.get(subject,subject)
        return name,name
    prefix=(ENTITY_NAMES.get(subject) if kind=="entity-event" else
            TOPIC_NAMES.get(subject,(subject,subject))[0])
    e=EVENT_NAMES[event]
    return f"{prefix} · {e[0]}",f"{prefix} · {e[1]}"


def snapshot_video_rows(snapshots,roster,market,asof,ratios=None,*,source="monitored"):
    """Use up to 14d dated public titles; score if an actual baseline exists."""
    if not snapshots:return []
    latest=snapshots[-1]
    cutoff=date.fromisoformat(asof)
    people={r["id"]:r.get("name") or r.get("title") or r["id"]
            for r in roster if not r.get("benchmark")}
    accepted={}
    for ch in latest.get("channels",[]):
        cid=ch.get("id")
        if cid not in people:continue
        for v in ch.get("videos",[]):
            vid=v.get("id")
            title=str(v.get("title") or "").strip()[:240]
            if not re.fullmatch(r"[A-Za-z0-9_-]{11}",vid or "") or not title:
                continue
            try:d=date.fromisoformat(str(v.get("publishedAt"))[:10])
            except (TypeError,ValueError):continue
            if not 0<=(cutoff-d).days<=14:continue
            if v.get("kind")=="live":continue
            ratio=(ratios or {}).get((cid,vid))
            accepted[(cid,vid)]={
                "id":vid,"creatorId":cid,"creator":people[cid],"market":market,
                "title":title,"publishedAt":d.isoformat(),
                "url":"https://www.youtube.com/watch?v="+vid,
                "outlierRatio":ratio,"source":source,
                "channelUrl":"https://www.youtube.com/channel/"+cid,
            }
    return list(accepted.values())


def cross_language_stories(rows,asof,*,min_creators=2):
    """Headline concept similarity, conservative identity and event boundaries."""
    grouped=defaultdict(dict)
    now=date.fromisoformat(asof)
    for v in rows:
        cid=v.get("creatorId")
        market=v.get("market")
        title=v.get("title")
        vid=v.get("id")
        if not cid or market not in ("es","en") or not title or not vid:
            continue
        try:published=date.fromisoformat(v.get("publishedAt",""))
        except (TypeError,ValueError):continue
        if not 0<=(now-published).days<=14:continue
        concepts=signature(title)
        for key in signature_keys(concepts):
            grouped[key][(cid,vid)]=v
    results=[]
    for key,values in grouped.items():
        elements=list(values.values())
        distinct={x["creatorId"] for x in elements}
        if len(distinct)<min_creators:continue
        qualified={x["creatorId"] for x in elements if
            isinstance(x.get("outlierRatio"),(int,float)) and
            not isinstance(x["outlierRatio"],bool) and x["outlierRatio"]>=1.5}
        kind=key[0]
        status=("verified_overperformance" if kind not in ("person",) and len(qualified)>=2 else
                "headline_event_review" if kind not in ("person",) else
                "same_subject_only")
        markets=sorted({x["market"] for x in elements})
        discovered={x["creatorId"] for x in elements if x.get("source")=="external_scout"}
        order=sorted(elements,key=lambda x:(
            x.get("source")!="external_scout",
            -(x.get("outlierRatio") or 0),x["id"]))
        chosen=[];seen=set()
        for v in order:
            if v["creatorId"] in seen:continue
            chosen.append({k:v.get(k) for k in (
                "id","title","creator","creatorId","market","url",
                "outlierRatio","source","publishedAt")})
            seen.add(v["creatorId"])
            if len(chosen)>=8:break
        es,en=label(key)
        results.append({
            "id":"|".join(key),"kind":kind,"nameEs":es,"nameEn":en,
            "status":status,"creatorCount":len(distinct),
            "outlierCreatorCount":len(qualified),
            "newExternalCreators":len(discovered),
            "markets":markets,"crossMarket":len(markets)>1,
            "examples":chosen,
            "method":"Normalized ES/EN entities + event concepts from public titles; not video understanding.",
            "warning":("Same person ≠ same news event. Verify dates and content."
                       if kind=="person" else
                       "Headline event similarity is a hypothesis, not independent verification."),
        })
    rank={"verified_overperformance":0,"headline_event_review":1,"same_subject_only":2}
    results.sort(key=lambda r:(rank[r["status"]],r["kind"]=="person",
        -int(r["crossMarket"]),-r["newExternalCreators"],-r["creatorCount"],r["id"]))
    return results[:25]


def build_semantic_payload(market,asof,es_snapshots,en_snapshots,
                           es_roster,en_roster,es_ratios,en_ratios,external_snapshots):
    if not asof:return {"market":market,"asOf":None,"clusters":[]}
    es=snapshot_video_rows(es_snapshots,es_roster,"es",asof,es_ratios)
    en=snapshot_video_rows(en_snapshots,en_roster,"en",asof,en_ratios)
    external=[]
    if external_snapshots:
        last=external_snapshots[-1]
        verified=[{"id":c["id"],"name":c.get("title") or c["id"]}
                  for c in last.get("channels",[]) if c.get("verified")]
        external=snapshot_video_rows(external_snapshots,verified,"en",asof,
                                     source="external_scout")
    all_rows=[*es,*en,*external]
    grouped=cross_language_stories(all_rows,asof)
    from scout.similarity import groups as open_similarity_groups
    # Discover titles connected by informative bilingual concepts, even when
    # the news is absent from the hand-maintained event dictionary. Every
    # unsupervised cluster remains explicitly marked as human-review only.
    inferred=open_similarity_groups(all_rows,asof)
    grouped=[*grouped,*inferred]
    return {
        "schema":2,"market":market,"asOf":asof,"clusters":grouped,
        "automaticSimilarityCandidates":len(inferred),
        "sourceVideos":{"es":len(es),"en":len(en),"externalEn":len(external)},
        "dataQuality":"Auditable event aliases + bilingual IDF weighted headline similarity; no transcripts, embeddings or image analysis.",
        "explanation":"Events require entity+intent; generic same-person matches are lower confidence. Reported outlier ratios only from existing validated baselines.",
    }
