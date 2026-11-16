"""Evidence-first creator opportunity radar for Chess.com Partnerships.

Deterministic executive summaries based ONLY on measured channel view deltas,
audited provisional YouTube scores, and explicitly labeled sampled recent uploads.
Never estimate Instagram, ROI, brand fit, cost, or commercial availability.
Three 30-day windows remain pending until >=90 days of comparable snapshots.
"""
from __future__ import annotations

import math
import re
from datetime import date, timedelta
from creator_rankings import archive_snapshots, n
from creator_rating import stability_points
from vidiq_provisional import daily_backfill, window, recent_inventory_complete

VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
DAYS=(7,30)
BUCKETS=("explore","validate","momentum","stable","watch","review_data")


def get_windows(series, period, count):
    """Return non-overlapping complete channel-view windows, oldest first."""
    if not series or not series.get("dates"):
        return None
    points, sources = series["dates"], series["sources"]
    end = max(points)
    found=[]
    for _ in range(count):
        item=window(points,sources,end,period)
        if (item is None or item.get("anomaly") == "negative_views" or
                not n(item.get("views")) or item["views"] < 0):
            return None
        found.append({"from":item["start"],"to":item["end"],"views":item["views"],
                      "sources":item.get("sources")})
        end=item["start"]
    return found[::-1]


def consistency(series, period):
    windows=get_windows(series,period,3)
    if not windows:
        return {"status":"pending_history","periodDays":period,"windows":[]}
    values=[w["views"] for w in windows]
    stability=stability_points(values)
    if stability is None:
        return {"status":"insufficient_views","periodDays":period,"windows":windows}
    cv=stability["coefficientOfVariation"]
    tag=("stable" if cv<=.20 else "variable" if cv<=.45 else "volatile")
    return {"status":"observed","periodDays":period,"windows":windows,
            "coefficientOfVariation":cv,"stability":stability["stability"],
            "pattern":tag,
            "note":"Channel views in three disjoint windows; does not identify a viral video."}


def recent_content(channel, snapshot_date, title_map):
    """Observed upload composition, NOT views gained over a historical period."""
    if not recent_inventory_complete(channel,snapshot_date):
        return {"status":"missing_or_partial","n":0,"formats":[],"topVideos":[]}
    cutoff=(date.fromisoformat(snapshot_date)-timedelta(days=30)).isoformat()
    observed=[]
    for v in channel.get("videos",[]):
        if (v.get("kind") not in ("long","brief") or not n(v.get("views"))
                or v["views"]<0 or not v.get("publishedAt")
                or v["publishedAt"][:10]<cutoff):
            continue
        observed.append(v)
    if not observed:
        return {"status":"missing_or_partial","n":0,"formats":[],"topVideos":[]}
    total=sum(v["views"] for v in observed)
    metrics=sum(v["views"] for v in observed
                if n(v.get("likes")) and n(v.get("comments")))
    fmt={}
    for kind in ("long","brief"):
        subset=[v for v in observed if v["kind"]==kind]
        fmt[kind]={"kind":kind,"n":len(subset),
                   "views":sum(v["views"] for v in subset)}
        fmt[kind]["share"]=round(fmt[kind]["views"]/total*100,1) if total else None
    videos=[]
    for v in sorted(observed,key=lambda v:v["views"],reverse=True):
        vid=v.get("id")
        if not isinstance(vid,str) or not VIDEO_ID.fullmatch(vid):
            continue
        old=title_map.get(vid,{})
        videos.append({"id":vid,"title":str(old.get("title") or "")[:160] or None,
                       "kind":v["kind"],"publishedAt":v["publishedAt"][:10],
                       "viewsLifetime":v["views"],
                       "likesLifetime":v.get("likes") if n(v.get("likes")) else None,
                       "commentsLifetime":v.get("comments") if n(v.get("comments")) else None,
                       "url":"https://www.youtube.com/watch?v="+vid})
        if len(videos)==3:
            break
    return {"status":"observed","n":len(observed),"totalLifetimeViews":total,
            "likesCommentsCompleteness":round(metrics/total,3) if total else None,
            "formats":[fmt["long"],fmt["brief"]],
            "longShare":fmt["long"]["share"],"briefShare":fmt["brief"]["share"],
            "topVideos":videos,"snapshotDate":snapshot_date,
            "basis":"Cumulative views since upload, on videos posted in the latest 30 days; NOT period-gained channel views."}


def change_label(growth):
    if not n(growth):
        return "unknown"
    if growth>=25: return "strong_growth"
    if growth>=5: return "growth"
    if growth>=-10: return "flat"
    if growth>=-25: return "declining"
    return "sharp_decline"


def classify(p7,p30,weekly):
    """Actionable TRIAGE, not a fourth opaque numeric creator rating."""
    reach=p30.get("gainedViews")
    growth=p30.get("progressPct")
    recent=p7.get("progressPct")
    rated=n(p30.get("rating"))
    if not n(reach) or reach<0:
        return "review_data"
    if (rated and p30.get("confidence")=="medium" and reach>=500_000
            and n(growth) and growth>=-10 and
            n(recent) and recent>=-25):
        return "explore"
    if reach>=1_000_000 and not rated:
        return "validate"
    if (n(growth) and growth>=25 and reach>=100_000 and
            n(recent) and recent>=0):
        return "momentum"
    if (reach>=300_000 and n(growth) and growth>=-15 and
            weekly.get("status")=="observed" and
            weekly.get("pattern")=="stable"):
        return "stable"
    if reach>=500_000 and not rated:
        return "validate"
    return "watch"


def explain(row,lang="es"):
    """Constrained, source-specific natural language. No invented attribution."""
    es=lang=="es"
    p30=row["metrics"]["30"]
    p7=row["metrics"]["7"]
    measured=p30.get("gainedViews")
    pct=p30.get("progressPct")
    w=row["consistency"]["7"]
    content=row["content"]
    preview=row["scores"]["creator"]
    phrases=[]
    if n(measured):
        phrases.append(
            (f"En los últimos 30 días ha ganado {measured:,.0f} vistas de canal".replace(","," ") if es
             else f"Channel views gained over 30 days: {measured:,.0f}")
            + (f" (corte {p30['asOf']})." if es else f" (as of {p30['asOf']}).")
        )
    else:
        phrases.append("No disponemos de una comparación válida de vistas a 30 días." if es
                       else "Comparable 30-day channel reach is unavailable.")
    if n(pct):
        msg=(f"El ritmo de visitas {'sube' if pct>0 else 'baja' if pct<0 else 'se mantiene'} "
             f"{abs(pct):.1f} % frente a los 30 días anteriores." if es else
             f"30-day view velocity changed {pct:+.1f}% versus the previous 30-day period.")
        phrases.append(msg)
    else:
        phrases.append("Todavía no se puede cuantificar el progreso mensual." if es else
                       "Monthly growth cannot be quantified yet.")
    if n(p7.get("progressPct")) and n(pct):
        faster=p7["progressPct"]-pct
        if faster>25:
            phrases.append("La última semana muestra una aceleración relativa respecto a la tendencia mensual." if es else
                           "The latest week is accelerating relative to the monthly trend.")
        elif faster<-25:
            phrases.append("La última semana se ha enfriado respecto a la tendencia mensual." if es else
                           "The latest week has slowed relative to the monthly trend.")
    if w.get("status")=="observed":
        phrase={"stable":("El tráfico de las últimas tres semanas es relativamente estable.","Channel reach has been relatively steady across the past three weeks."),
                "variable":("Las visitas presentan cierta variación entre semanas.","Weekly channel views have varied."),
                "volatile":("El tráfico presenta fuertes oscilaciones semanales; todavía no sabemos si proceden de un solo vídeo.","Weekly channel views fluctuate strongly; the source cannot be attributed to one video.")}[w["pattern"]]
        phrases.append(phrase[0] if es else phrase[1])
    else:
        phrases.append("Falta evidencia para valorar estabilidad semanal." if es else
                       "There is insufficient evidence for weekly stability.")
    if content["status"]=="observed" and content["n"]>=3:
        longshare=content["longShare"]
        phrases.append(
            (f"Entre {content['n']} vídeos recientes observados, los largos representan el {longshare:.1f} % "
             "de las vistas acumuladas de esa muestra (no del tráfico total del canal)." if es else
             f"Long-form videos account for {longshare:.1f}% of lifetime views across "
             f"{content['n']} observed recent uploads, not all channel traffic.")
        )
    else:
        phrases.append("No hay una muestra suficiente para señalar qué formato está funcionando." if es
                       else "The observed uploads are insufficient to identify a leading format.")
    if n(preview.get("rating")):
        phrases.append(
            (f"Creator Rating estimado: {preview['rating']:.1f}/100, confianza "
             f"{'media' if preview.get('confidence')=='medium' else 'baja'}; "
             "el engagement usa contadores acumulados de vídeos recientes." if es else
             f"Estimated Creator Rating: {preview['rating']:.1f}/100 with "
             f"{preview.get('confidence')} confidence; engagement uses cumulative recent-upload counts.")
        )
    else:
        phrases.append("El engagement no tiene cobertura suficiente para una nota fiable; esto no implica mal rendimiento." if es else
                       "Engagement coverage is insufficient for a reliable rating; this does not mean poor performance.")
    return phrases


RECOMMENDATIONS={
 "explore":{"es":"Priorizar una revisión humana de colaboración: alcance fuerte y rating provisional respaldado por una muestra más sólida.",
            "en":"Prioritize human partnership review: strong reach and a better-supported provisional rating."},
 "validate":{"es":"Alcance relevante: revisar el inventario de vídeos y el engagement antes de comparar comercialmente.",
             "en":"Meaningful reach: audit the video inventory and engagement before a commercial comparison."},
 "momentum":{"es":"Seguir de cerca y estudiar una colaboración exploratoria si la aceleración persiste y encaja con la campaña.",
             "en":"Watch closely and consider an exploratory collaboration if momentum persists and campaign fit is confirmed."},
 "stable":{"es":"Perfil de interés por resultados sostenidos: contrastar engagement y afinidad antes de avanzar.",
           "en":"Interesting sustained reach: verify engagement and campaign fit before proceeding."},
 "watch":{"es":"Mantener en observación; revisar periódicamente visitas, contenido y confianza de los datos.",
          "en":"Keep on the watchlist; review reach, content and data confidence periodically."},
 "review_data":{"es":"Primero resolver el histórico o el ajuste de contador; no extraer una recomendación de rendimiento.",
               "en":"Resolve the missing history or counter adjustment before drawing performance conclusions."},
}


def build_radar(rankings_payload, roster):
    """Assemble deterministic, source-identified, bilingual per-creator profiles."""
    previews=rankings_payload.get("vidiqPreview",{}).get("windows",{})
    verified=rankings_payload.get("rating4",{}).get("youtube",{})
    by_days={d:{r["key"]:r for r in previews.get(str(d),[])} for d in DAYS}
    channel_series=daily_backfill()
    snapshots=archive_snapshots("youtube_video_history")
    last=snapshots[-1] if snapshots else {"date":None,"channels":[]}
    observed={c.get("id"):c for c in last["channels"]}
    title_map={v.get("id"):v for v in roster.get("videos",[]) if v.get("id")}
    items=[]
    for creator in roster.get("creators",[]):
        if creator.get("benchmark"):
            continue
        cid=creator["id"]
        weekly=consistency(channel_series.get(cid),7)
        monthly=consistency(channel_series.get(cid),30)
        p7=by_days[7].get(cid,{"key":cid,"status":"missing_history"})
        p30=by_days[30].get(cid,{"key":cid,"status":"missing_history"})
        content=recent_content(observed.get(cid),last["date"],title_map) if last["date"] else {
            "status":"missing_or_partial","n":0,"formats":[],"topVideos":[]}
        category=classify(p7,p30,weekly)
        provisional_by_period={
            str(d):{
                "rating":by_days[d].get(cid,{}).get("rating"),
                "impact":by_days[d].get(cid,{}).get("partnershipsImpact"),
                "impactDimensions":by_days[d].get(cid,{}).get("impactDimensions"),
                "momentumScore":by_days[d].get(cid,{}).get("momentumScore"),
                "confidence":by_days[d].get(cid,{}).get("confidence","insufficient"),
                "status":by_days[d].get(cid,{}).get("status"),
                "engagementRate":by_days[d].get(cid,{}).get("engagementRate"),
                "contributions":by_days[d].get(cid,{}).get("contributions"),
                "communityConversionPercent":by_days[d].get(cid,{}).get("communityConversionPercent"),
                "sample":by_days[d].get(cid,{}).get("observedEngagement"),
            } for d in DAYS
        }
        verified_by_period={
            str(d):{k:verified.get(str(d),{}).get(cid,{}).get(k)
                    for k in ("rating","trendRating","consistencyRating","status","confidence")}
            for d in DAYS
        }
        item={
            "id":cid,"name":creator["name"],"category":creator.get("category"),
            "style":creator.get("style"),"url":creator.get("url"),
            "signal":category,
            "metrics":{
                str(d):{k:by_days[d].get(cid,{}).get(k) for k in (
                    "gainedViews","previousViews","progressPct",
                    "subscribersGained","uploads","asOf","fromDate","toDate",
                    "status","sourceStart","sourceEnd")}
                for d in DAYS
            },
            "metrics90":p30.get("growth90"),
            "scores":{
                "creator":provisional_by_period["30"],
                "byPeriod":provisional_by_period,
                "verified":verified_by_period["30"],
                "verifiedByPeriod":verified_by_period,
            },
            "consistency":{"7":weekly,"30":monthly},
            "content":content,
            "platforms":{"youtube":"historical_channel_and_sampled_uploads",
                         "instagram":"awaiting_comparable_history"},
            "sourceDates":{"channel":p30.get("asOf"),"videos":last.get("date")},
            "recommendation":RECOMMENDATIONS[category],
        }
        item["evidence"]={"es":explain(item,"es"),"en":explain(item,"en")}
        items.append(item)
    counts={key:sum(x["signal"]==key for x in items) for key in BUCKETS}
    return {
        "generatedAt":date.today().isoformat(),"scope":"YouTube only",
        "method":"Rule-based source-grounded summaries; no LLM inference, no contact, ROI or brand-safety assessment. Engagement, format, and Creator Rating remain provisional where sampled.",
        "platformCoverage":{"youtube":"historical","instagram":"pending"},
        "comparisonPeriods":[7,30],
        "historicalConsistencyRequiredDays":{"7":21,"30":90},
        "creatorCount":len(items),"categories":counts,
        "creators":items,
        "partnershipsImpactMethod":"Observed potential: 50% weighted reach, 25% absolute/relative momentum, 15% sampled reactions, 10% observed long-form mix. Not ROI or brand fit.",
    }
