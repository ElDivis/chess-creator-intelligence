"""Build a fully scoped English market pilot from shared engines and templates.

ES files never contain EN creators and vice versa. The English pages are
served at /markets/en/*, while Spanish pages keep their existing URLs.
"""
from __future__ import annotations
import json
import sys
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from datetime import timedelta

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from markets.history import load_series, counter_pair, yoy_entry
MARKET=ROOT/"markets"/"en"
OUT=MARKET
ROSTER=MARKET/"roster.json"
SOURCE=MARKET/"data"
DATES=[7,30,90]
PAGES={
 "creator-rankings.html":"rankings/template.html",
 "partnerships-radar.html":"radar/template.html",
 "creator-compare.html":"compare/template.html",
 "campaign-shortlist.html":"shortlist/template.html",
}


def read(path, fallback):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else fallback


def encode(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(",",":")).replace("</","<\\/").replace("\u2028","\\u2028").replace("\u2029","\\u2029")


def write(path,content):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(content,encoding="utf-8")


def site_html(content,title=None,missing_notice=False):
    """Add selector at runtime and make the market origin explicit."""
    if "</body>" not in content:
        raise ValueError("Template without body")
    badge='<div style="border:1px solid #477065;border-radius:9px;background:#153a39;color:#caf6e9;padding:8px 12px;margin:12px auto;max-width:1260px;font:600 12px system-ui">English market · Dated vidIQ history (2025–2026) plus official YouTube captures. Verified Creator Ratings require video evidence; missing ratings are not zero.</div>'
    if missing_notice:
        content=content.replace("<body>", "<body>"+badge,1)
    if title:
        content=content.replace("<title>", "<title>"+title+" · ",1)
    if 'src="/markets/switch.js"' in content:
        return content
    return content.replace("</body>",'<script src="/markets/switch.js" defer></script></body>',1)


def channel_moving(snapshot,days,channel):
    value=(snapshot.get("channels",{}).get(channel,{}).get("deltas",{}) or {}).get(str(days))
    return value if isinstance(value,dict) else None


def data_for_market():
    roster=read(ROSTER,{})
    series=read(SOURCE/"youtube_trends.json",{})
    captures=read(SOURCE/"api_rolling.json",[])
    latest=captures[-1] if captures else None
    official={c["id"]:c for c in (latest or {}).get("channels",[])}
    historical=load_series(SOURCE,{c["id"] for c in roster["channels"]})
    video_history=read(SOURCE/"youtube_video_history"/(
        (latest or {}).get("date",date.today().isoformat())[:7]+".json"),{})
    video_snaps=video_history.get("snapshots",[])
    latest_videos=video_snaps[-1] if video_snaps else None
    video_by_id={v["id"]:v for v in (latest_videos or {}).get("channels",[])}
    creators=[]
    for src in roster["channels"]:
        cid=src["id"]
        current=official.get(cid)
        hist=historical.get(cid,{"dates":{},"sources":{}})
        dates=sorted(hist.get("dates",{}))
        end=dates[-1] if dates else None
        if current and end and latest["date"] < end:
            current=None
        def gain(days):
            if not end:
                return None
            return counter_pair(hist,(date.fromisoformat(end)-timedelta(days=days)).isoformat(),
                                end,with_tolerance=True)
        d7,d30=gain(7),gain(30)
        yearly=yoy_entry(cid,src["name"],hist)
        m2026=yearly["months2026"]
        def total(field):
            return sum(row[field] for row in m2026) if all(
                type(row.get(field)) is int for row in m2026) else None
        observed=video_by_id.get(cid) or {}
        window_start=(date.fromisoformat(latest_videos["date"])-timedelta(days=30)).isoformat() if latest_videos else None
        observed_videos=[v for v in observed.get("videos",[]) if
                         v.get("publishedAt","")>=window_start] if window_start else []
        fresh_formats={}
        if observed_videos and latest_videos:
            for kind in ("long","brief","live"):
                subset=[v for v in observed_videos if v.get("kind")==kind]
                fresh_formats["short" if kind=="brief" else kind]={
                    "uploads":len(subset),
                    "views":sum(v["views"] for v in subset if type(v.get("views")) is int),
                    "partial":bool(observed.get("partial")),
                }
        f_long=fresh_formats.get("long")
        f_short=fresh_formats.get("short")
        sum_formats=sum(x.get("views") or 0 for x in (f_long or {},f_short or {}))
        oct_views=m2026[9]["views"]
        sept_views=m2026[8]["views"]
        nov_views=m2026[10]["views"]
        dec_views=m2026[11]["views"]
        obj={
            "id":cid,"name":src["name"],"handle":src["handle"],
            "url":src["url"],"category":src["category"],"style":src["style"],
            "country":src["country"],"benchmark":bool(src.get("benchmark")),
            "views":current.get("views") if current else
                    hist["dates"].get(end,{}).get("views") if end else src.get("views"),
            "subs":current.get("subs") if current else
                   hist["dates"].get(end,{}).get("subs") if end else src.get("subs"),
            "videos":current.get("videos") if current else
                     hist["dates"].get(end,{}).get("videos") if end else None,
            "months":[m.get("views") for m in m2026],
            "subsM":[m.get("subs") for m in m2026],
            "videosM":[m.get("uploads") for m in m2026],
            "v7":d7.get("views") if d7 else None,
            "v30":d30.get("views") if d30 else None,
            "subs7":d7.get("subs") if d7 else None,
            "subs30":d30.get("subs") if d30 else None,
            "long30":f_long.get("views") if f_long else None,
            "short30":f_short.get("views") if f_short else None,
            "shareShorts30":round(100*f_short["views"]/sum_formats,1) if
                sum_formats and f_short else None,
            "ytd":total("views"),"uploadsytd":total("uploads"),
            "subsYtd":total("subs"),
            "oct":oct_views,"sept":sept_views,"nov":nov_views,"dec":dec_views,
            "monthOverMonth":round(100*(dec_views/nov_views-1),1) if
                type(dec_views) is int and type(nov_views) is int and nov_views>0 else None,
            "issues":(["Historical public view counter revisions observed: "+str(yearly["revisionCount"])]
                      if yearly["revisionCount"] else []),
            "dataEnd":end,
            "growthAsOf":end,
            "formatFresh":{"capturedAt":latest_videos["date"],
                "windowStart":(date.fromisoformat(latest_videos["date"])-timedelta(days=30)).isoformat(),
                "basis":"Current lifetime counters of recently published observed videos; NOT views gained in a month",
                **fresh_formats} if latest_videos and observed_videos else None,
            "seedSource":"Dated vidIQ channel_stats + YouTube Data API v3" if end
                else "vidIQ creator discovery snapshot",
            "historicalSeries":{ "first":dates[0] if dates else None,
                "last":end,"observedDates":len(dates),
                "sourceLast":hist["sources"].get(end) if end else None,
                "yearOverYear":yearly["viewsYoY"]},
        }
        creators.append(obj)
    return {
        "meta":{
            "market":"en","language":"en","through":"2026-12-31",
            "growthAsOf":max((c["growthAsOf"] for c in creators if c["growthAsOf"]),default=None),
            "source":"vidIQ channel_stats / YouTube Data API v3",
            "pilot":True,"historicalCoverage":min((c["historicalSeries"]["observedDates"] for c in creators),default=0),
            "historyNote":"Measured public channel counter history from 2024-12-30 through 2027-01-02 (vidIQ), merged with official API daily captures. 2025 vs Jan–Dec 2026 comparable data are available; no 2022–2024 annual backfill. Ratings based on historical reactions still require matched video samples.",
        },
        "creators":creators,"videos":[],"outliers":[],
        "topicResearch":{"topics":[],"trendingExamples":[]},
    },captures,series


@contextmanager
def engine_market():
    """Scoped, single-process adapter for existing ranking/radar engines."""
    import creator_rankings
    import vidiq_provisional
    original=(creator_rankings.ROOT,vidiq_provisional.ROOT)
    creator_rankings.ROOT=MARKET
    vidiq_provisional.ROOT=MARKET
    try:
        yield
    finally:
        creator_rankings.ROOT,vidiq_provisional.ROOT=original


def comparison_data(creators,source):
    """2025–2026 measured year-over-year samples for the selected market."""
    series=load_series(SOURCE,{c["id"] for c in creators})
    official=read(SOURCE/"api_rolling.json",[])
    latest={c["id"]:c for c in (official[-1] if official else {}).get("channels",[])}
    entries=[]
    for creator in creators:
        s=series.get(creator["id"],{"dates":{},"sources":{}})
        y=yoy_entry(creator["id"],creator["name"],s)
        entries.append({
          "id":creator["id"],"name":creator["name"],
          "avatarUrl":latest.get(creator["id"],{}).get("avatarUrl"),
          "avatarAsOf":official[-1]["date"] if official else None,
          "category":creator["category"],"style":creator["style"],
          "benchmark":creator["benchmark"],"url":creator["url"],
          "subs":creator["subs"],"views":creator["views"],
          "v30":creator["v30"],"subs30":creator["subs30"],
          "formatFresh":creator.get("formatFresh"),
          "yoy":y,
        })
    return {"version":2,"market":"en","through":source.get("through"),
            "growthAsOf":source.get("growthAsOf"),
            "source":"vidIQ channel_stats + YouTube Data API v3",
            "comparisonPeriod":"Jan–Dec 2025 vs Jan–Dec 2026",
            "creators":entries}


def build():
    roster=read(ROSTER,{})
    if roster.get("code")!="en" or not roster.get("channels"):
        raise ValueError("English market roster is missing")
    ids=[c["id"] for c in roster["channels"]]
    if len(ids)!=len(set(ids)):
        raise ValueError("Duplicate channel IDs inside English roster")
    data,captures,trends=data_for_market()
    if {c["id"] for c in data["creators"]} != set(ids):
        raise ValueError("Creator market scope mismatch")
    write(MARKET/"datos_dashboard.json",encode(data)+"\n")
    compare=comparison_data(data["creators"],data["meta"])
    yoy_doc={"schema":2,"market":"en","source":"vidIQ channel_stats",
             "period":"2025 vs 2026, Jan–Dec equal dates",
             "cutoff2026":"2026-12-31",
             "channels":[c["yoy"] for c in compare["creators"]]}
    write(SOURCE/"youtube_yoy_2025_2026.json",encode(yoy_doc)+"\n")
    with engine_market():
        from creator_rankings import build_payload
        from partnerships_radar import build_radar
        ranking=build_payload()
        radar=build_radar(ranking,data)
    from markets.audit import build_audit
    from creator_rankings import archive_snapshots
    with engine_market():
        snapshots=archive_snapshots("youtube_video_history")
    latest_video=snapshots[-1] if snapshots else {"channels":[],"date":None}
    audit=build_audit(roster,ranking,radar,latest_video,data)
    audit_template=(ROOT/"markets"/"templates"/"audit.html").read_text(encoding="utf-8")
    if "/*__AUDIT_DATA__*/" not in audit_template:
        raise ValueError("Audit template missing data marker")
    write(OUT/"audit.html",site_html(audit_template.replace("/*__AUDIT_DATA__*/",encode(audit))))
    print("EN rating audit:",audit["coverage"])
    for account in audit["creators"]:
        print("EN audited account:",json.dumps({
            "name":account["name"],"rating30":account["creator30"],
            "confidence":account["confidence30"],"status":account["creatorStatus30"],
            "views30":account["gainedViews30"],"sample":account["sampleN"],
            "formatCounts":account["recentFormats"],
            "revisions30":account["counterRevisions30"],
            "flags":len(account["flags"]),
        },ensure_ascii=False))
    allowed=set(ids)
    for window in ("7","30"):
        for row in ranking["youtube"][window]["all"]:
            if row["key"] not in allowed:
                raise ValueError("Creator leaked between markets in ranking")
    if any(x["id"] not in allowed for x in radar["creators"]):
        raise ValueError("Creator leaked between markets in Partnerships radar")
    inputs={
        "creator-rankings.html":("/*__RANKINGS_DATA__*/",ranking),
        "partnerships-radar.html":("/*__RADAR_DATA__*/",radar),
        "creator-compare.html":("/*__COMPARE_DATA__*/",compare),
        "campaign-shortlist.html":("/*__SHORTLIST_DATA__*/",compare),
    }
    # English market uses its own video archive, not any Spanish captures.
    from intelligence.engine import build_intelligence, read_snapshots, recent_outliers
    spanish_creators=read(ROOT/"datos_dashboard.json",{}).get("creators",[])
    other_rows,_=recent_outliers(
        spanish_creators,read_snapshots(ROOT/"data"/"youtube_video_history"))
    briefing = build_intelligence(
        data["creators"], read_snapshots(SOURCE/"youtube_video_history"),
        ranking.get("vidiqPreview"),market="en",
        channel_snapshots=read_snapshots(SOURCE/"youtube_history"),
        external_videos=other_rows, external_market="es",
    )
    from intelligence.ai_analyst import enrich
    briefing = enrich(briefing)
    brief_template=(ROOT/"intelligence"/"template.html").read_text(encoding="utf-8")
    if "/*__INTELLIGENCE_DATA__*/" not in brief_template:
        raise ValueError("Intelligence template missing data marker")
    write(OUT/"intelligence.html",
          site_html(brief_template.replace("/*__INTELLIGENCE_DATA__*/",encode(briefing))))
    from intelligence.feeds import json_feed, public_rss
    write(OUT/"intelligence-feed.json",json_feed(briefing))
    write(OUT/"intelligence-feed.xml",public_rss(briefing))
    campaign_template=(ROOT/"campaigns"/"template.html").read_text(encoding="utf-8")
    setup={"market":"en","creators":[
        {"id":c["id"],"name":c["name"],"benchmark":bool(c.get("benchmark"))}
        for c in data["creators"]]}
    if "/*__CAMPAIGN_SETUP__*/" not in campaign_template:
        raise ValueError("Campaign Learning setup marker missing")
    write(OUT/"campaign-learning.html",site_html(
        campaign_template.replace("/*__CAMPAIGN_SETUP__*/",encode(setup))))
    # Independent English Growth Intelligence uses this market's own video snapshots.
    from growth.engine import build_growth
    from intelligence.engine import read_snapshots as growth_snapshots
    growth_data = build_growth(data["creators"], growth_snapshots(SOURCE/"youtube_video_history"), market="en")
    growth_template = (ROOT/"growth"/"template.html").read_text(encoding="utf-8")
    if "/*__GROWTH_DATA__*/" not in growth_template:
        raise ValueError("Growth Intelligence template marker missing")
    write(OUT/"growth-intelligence.html",site_html(
        growth_template.replace("/*__GROWTH_DATA__*/",encode(growth_data))))
    # Strategy Lab: ES/EN topic evidence may overlap; scores and Scout stay EN-only.
    from strategy.engine import build_strategy
    strategy_payload=build_strategy(
        data["creators"],read_snapshots(SOURCE/"youtube_video_history"),
        read_snapshots(SOURCE/"youtube_history"),briefing,growth_data,
        {"videos":[{**v,"market":"es"} for v in other_rows]},market="en"
    )
    # Separately verified external EN prospects never enter current creator ratings.
    from scout.collect_en import all_snapshots as external_en_snapshots
    from scout.engine import build_external_candidates
    from scout.semantic import build_semantic_payload
    from intelligence.engine import read_snapshots as scout_read_snapshots
    external_history=external_en_snapshots()
    seed=read(ROOT/"scout"/"en_candidates.json",{})
    strategy_payload["externalDiscovery"]=build_external_candidates(
        seed,external_history,data["creators"])
    strategy_payload["semanticStories"]=build_semantic_payload(
        "en",briefing["videoAsOf"],
        scout_read_snapshots(ROOT/"data"/"youtube_video_history"),
        scout_read_snapshots(SOURCE/"youtube_video_history"),
        spanish_creators,data["creators"],
        {(x["creatorId"],x["id"]):x.get("outlierRatio") for x in other_rows},
        {(x["creatorId"],x["id"]):x.get("outlierRatio") for x in briefing["videos"]},
        external_history)
    strategy_template=(ROOT/"strategy"/"template.html").read_text(encoding="utf-8")
    if "/*__STRATEGY_DATA__*/" not in strategy_template:
        raise ValueError("Strategy Lab template marker missing")
    write(OUT/"strategy-lab.html",site_html(
        strategy_template.replace("/*__STRATEGY_DATA__*/",encode(strategy_payload))))
    for outfile,template in PAGES.items():
        marker,payload=inputs[outfile]
        html=(ROOT/template).read_text(encoding="utf-8")
        if marker not in html:
            raise ValueError("Missing market template marker: "+marker)
        html=html.replace(marker,encode(payload))
        write(OUT/outfile,site_html(html,missing_notice=True))
    seed={"market":"en","creators":data["creators"],"meta":data["meta"],
          "captureDate":(captures[-1]["date"] if captures else None),
          "officialSnapshots":len(captures),"trends":trends,
          "radar":radar,"yoy":compare}
    main=(ROOT/"markets"/"templates"/"home.html").read_text(encoding="utf-8")
    if "/*__MARKET_DATA__*/" not in main:
        raise ValueError("Missing home market marker")
    write(OUT/"index.html",site_html(main.replace("/*__MARKET_DATA__*/",encode(seed))))
    report=(ROOT/"markets"/"templates"/"report.html").read_text(encoding="utf-8")
    if "/*__MARKET_DATA__*/" not in report:
        raise ValueError("Missing report market marker")
    write(OUT/"reports.html",site_html(report.replace("/*__MARKET_DATA__*/",encode(seed))))
    comparison=(ROOT/"markets"/"templates"/"historical.html").read_text(encoding="utf-8")
    token="/*__MARKET_DATA__*/"
    if token not in comparison:
        raise ValueError("English historical template missing market data marker")
    write(OUT/"youtube-comparison.html",site_html(comparison.replace(token,encode(seed))))
    print("English market built:",len(data["creators"]),"channels,",
          len(captures),"official snapshots, 7 independent pages,",
          sum(r.get("rating") is not None for r in ranking["vidiqPreview"]["windows"]["30"]),
          "provisional 30d ratings.")


if __name__=="__main__":
    build()
