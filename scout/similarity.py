"""Unsupervised ES/EN headline candidate similarity (no paid embeddings).

A conservative second pass beyond hand-written entity/event definitions:
canonical phrase paraphrases -> IDF-weighted token vectors -> anchored matching
of dated distinct-creator public titles. Reports *possible shared narratives*,
not verified events or causation. No future data, private data, or transcripts.
"""
from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter,defaultdict
from datetime import date
from scout.semantic import signature,signature_keys

PHRASES=(
    (r"\b(?:didn.t|doesn.t|did not|does not)\s+(?:show|appear|arrive)\b"," absence "),
    (r"\b(?:no[\s-]?show|fail(?:ed)?\s+to\s+appear|absent|absence|waiting\s+for)\b"," absence "),
    (r"\b(?:incomparecencia|no\s+(?:se\s+)?presenta|no\s+aparece|esperando\s+a|espera\s+a)\b"," absence "),
    (r"\b(?:grandmaster\s+norm|gm\s+norm|norma\s+de\s+(?:gm|gran\s+maestro))\b"," gmnorm "),
    (r"\b(?:chess\s+world\s+championship|world\s+chess\s+championship|campeonato\s+del\s+mundo|mundial\s+de\s+ajedrez)\b"," worldchamp "),
    (r"\b(?:candidates\s+tournament|torneo\s+de\s+candidatos)\b"," candidates "),
    (r"\b(?:chess\s*960|freestyle\s+chess|ajedrez\s*960)\b"," chess960 "),
    (r"\b(?:comeback|returns?|back\s+to|regresa|regreso|retorno|vuelve)\b"," return "),
    (r"\b(?:blunder|blunders|blundered|blundering|error\s+grave|grave\s+error|fallo\s+garrafal)\b"," blunder "),
    (r"\b(?:sacrifice|sacrifices|sacrificio|sacrifica|sacrificando)\b"," sacrifice "),
    (r"\b(?:checkmate|jaque\s+mate|mate)\b"," checkmate "),
    (r"\b(?:opening|apertura|opening\s+repertoire|repertorio)\b"," opening "),
    (r"\b(?:great|brilliant|amazing|crazy|increible|espectacular|brillante)\b"," remarkable "),
    (r"\b(?:won|wins|winning|victory|beats|gana|gano|vence|victoria)\b"," victory "),
    (r"\b(?:lost|loses|defeated|pierde|perdio|derrota)\b"," loss "),
    (r"\b(?:scandal|controversy|controversial|polemica|escandalo|drama)\b"," controversy "),
    (r"\b(?:interview|entrevista)\b"," interview "),
    (r"\b(?:explained|explainer|explains?|explicado|explica)\b"," explain "),
    (r"\b(?:queen|dama)\b"," queen "),
    (r"\b(?:trick|trap|trampa|tactica|tactical|tactics)\b"," tactics "),
    (r"\b(?:magnus\s+carlsen|magnus|carlsen)\b"," carlsen "),
    (r"\b(?:bibisara\s+assaubayeva|assaubayeva|bibisara)\b"," assaubayeva "),
    (r"\b(?:faustino\s+oro|faustino|fausti)\b"," faustinooro "),
    (r"\b(?:hikaru\s+nakamura|hikaru|nakamura)\b"," nakamura "),
    (r"\b(?:fabiano\s+caruana|fabiano|caruana)\b"," caruana "),
    (r"\b(?:alireza\s+firouzja|alireza|firouzja)\b"," firouzja "),
    (r"\b(?:levy\s+rozman|gothamchess)\b"," levyrozman "),
    (r"\b(?:paco\s+vallejo|vallejo)\b"," vallejo "),
)
STOP={
    "the","and","this","that","with","from","about","for","you","your",
    "just","only","here","again","when","what","why","who","which","could",
    "would","will","should","have","has","had","did","does","was","were",
    "isnt","is","are","not","but","game","games","video","videos",
    "chess","ajedrez","chesscom","youtube","shorts","short","real",
    "you","today","new","latest","look","after","then","more","less",
    "una","uno","las","los","del","por","para","como","cuando","quien",
    "esto","esta","este","sobre","pero","otra","otro","tiene","ahora",
    "partida","partidas","jugada","jugadas","visto","esto","muy",
    "gana","hace","hacer","siempre","donde","puede","esta","mas",
    "best","top","great","ever","first","last",
}


def normalize_title(text):
    raw=unicodedata.normalize("NFKD",str(text or "").casefold())
    raw="".join(x for x in raw if not unicodedata.combining(x))
    raw=raw.replace("#"," ").replace("_"," ")
    # Concepts simplify Spanish/English variants before statistical matching.
    for pattern,replacement in PHRASES:
        raw=re.sub(pattern,replacement,raw)
    return raw


def tokens(title):
    raw=normalize_title(title)
    return set(x for x in re.findall(r"[a-z][a-z0-9]{3,}",raw)
               if x not in STOP)


def _date(value):
    try:return date.fromisoformat(str(value)[:10])
    except (TypeError,ValueError):return None


def groups(rows,asof,limit=12):
    """Weighted cosine candidate matching with creator/topic/event safeguards.

    We never infer that a title is true. Reused creator uploads and generic
    'same celebrity' mentions are not evidence of a shared news incident.
    """
    now=_date(asof)
    if not now:return []
    docs=[];used=set()
    for v in rows:
        d=_date(v.get("publishedAt"))
        cid=v.get("creatorId")
        vid=v.get("id")
        title=v.get("title")
        if not d or not 0<=(now-d).days<=10 or not cid or not vid or not title:
            continue
        if (cid,vid) in used:continue
        used.add((cid,vid))
        ts=tokens(title)
        if len(ts)<2:continue
        docs.append({"row":v,"tokens":ts,"signature":signature(title)})
    if len(docs)<2:return []
    # Per-document vocabulary, not raw term counts (spam repetition gets no boost).
    freq=Counter(term for d in docs for term in d["tokens"])
    n=len(docs)
    weights={term:math.log((n+1)/(count+1))+1 for term,count in freq.items()}
    index=defaultdict(set)
    for i,d in enumerate(docs):
        for term in d["tokens"]:index[term].add(i)
    norms=[math.sqrt(sum(weights[t]**2 for t in d["tokens"])) for d in docs]
    candidates=Counter()
    for term,positions in index.items():
        if len(positions)>max(50,int(.40*n)):
            continue  # Extremely common terms cannot produce pairs.
        ordered=sorted(positions)
        for pi,a in enumerate(ordered):
            for b in ordered[pi+1:]:
                candidates[(a,b)]+=1
    edges=[]
    for (i,j),overlap in candidates.items():
        if overlap<2:continue
        a,b=docs[i],docs[j]
        if a["row"]["creatorId"]==b["row"]["creatorId"]:continue
        da=_date(a["row"]["publishedAt"]);db=_date(b["row"]["publishedAt"])
        if abs((da-db).days)>7:continue
        common=a["tokens"] & b["tokens"]
        if len(common)<2:continue
        # Need evidence beyond a shared person's name: at least one action,
        # topic, or two uncommon non-name narrative terms.
        ai=a["signature"];bj=b["signature"]
        same_event=bool(set(ai["events"]) & set(bj["events"]))
        same_topic=bool(set(ai["topics"]) & set(bj["topics"]))
        name_keys={"carlsen","assaubayeva","faustinooro","nakamura","caruana",
                   "firouzja","levyrozman","vallejo"}
        shared_non_names=[t for t in common if t not in name_keys]
        if not (same_event or same_topic or len(shared_non_names)>=2):
            continue
        # Opposing event classifications are not silently conflated.
        if ("win" in ai["events"] and "loss" in bj["events"] or
            "loss" in ai["events"] and "win" in bj["events"]):
            continue
        dot=sum(weights[t]**2 for t in common)
        cosine=dot/(norms[i]*norms[j]) if norms[i] and norms[j] else 0
        topical={"blunder","sacrifice","absence","checkmate","gmnorm",
                 "controversy","candidates","worldchamp","victory","loss",
                 "return","explain","chess960","tactics","opening"}
        threshold=(.54 if same_event or same_topic else
                   .58 if len(common)>=3 and common & topical else .72)
        if cosine<threshold:continue
        if n>=20 and common and all(freq[t]>(.80*n) for t in common):
            continue
        # Do not duplicate high-confidence explicit entity/event or topic
        # clusters already emitted by the transparent alias matcher.
        strong_a={k for k in signature_keys(ai) if k[0] in ("entity-event","topic-event","topic")}
        strong_b={k for k in signature_keys(bj) if k[0] in ("entity-event","topic-event","topic")}
        if strong_a & strong_b:continue
        edges.append((cosine,i,j,common))
    edges.sort(reverse=True)
    output=[]
    assigned=set()
    for similarity,i,j,common in edges:
        if i in assigned or j in assigned:continue
        # A pair is already a useful candidate for human review. Adding
        # transitive matches without a common anchor risks collapsing stories.
        pair=[docs[i]["row"],docs[j]["row"]]
        names=sorted(common,key=lambda k:(-weights[k],k))[:3]
        hint=" · ".join(names)
        labels=("Posible historia compartida: "+hint,
                "Possible shared story: "+hint)
        output.append({
            "id":"similarity:"+str(i)+":"+str(j),
            "kind":"semantic-similarity",
            "nameEs":labels[0],"nameEn":labels[1],
            "status":"similar_title_candidate",
            "creatorCount":2,"outlierCreatorCount":sum(
                isinstance(x.get("outlierRatio"),(int,float))
                and x.get("outlierRatio")>=1.5 for x in pair),
            "newExternalCreators":sum(x.get("source")=="external_scout" for x in pair),
            "markets":sorted({x.get("market") for x in pair}),
            "crossMarket":len({x.get("market") for x in pair})>1,
            "examples":[{k:v.get(k) for k in (
                "id","title","creator","creatorId","market","url",
                "outlierRatio","source","publishedAt")} for v in pair],
            "method":"IDF-weighted bilingual title concept cosine + 2-token overlap, human review",
            "warning":"Human review required: unsupervised title resemblance is not a verified same event, author intent or audience demand.",
        })
        assigned.add(i);assigned.add(j)
        if len(output)>=limit:break
    return output
