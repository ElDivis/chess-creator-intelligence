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

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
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
    badge='<div style="border:1px solid #477065;border-radius:9px;background:#153a39;color:#caf6e9;padding:8px 12px;margin:12px auto;max-width:1260px;font:600 12px system-ui">English market pilot · Only English-market creators · YouTube history is growing from real daily snapshots. Missing ratings and comparisons are not zero.</div>'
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
    creators=[]
    for src in roster["channels"]:
        cid=src["id"]
        current=official.get(cid)
        d7=channel_moving(series,7,cid)
        d30=channel_moving(series,30,cid)
        # The discovery-indexed subscribers and views are point-in-time
        # references, never used as a historic baseline for channel deltas.
        obj={
            "id":cid,"name":src["name"],"handle":src["handle"],
            "url":src["url"],"category":src["category"],"style":src["style"],
            "country":src["country"],"benchmark":bool(src.get("benchmark")),
            "views":current.get("views") if current else src.get("views"),
            "subs":current.get("subs") if current else src.get("subs"),
            "videos":current.get("videos") if current else None,
            "months":[None]*10,"subsM":[None]*10,"videosM":[None]*10,
            "v7":d7.get("views") if d7 else None,
            "v30":d30.get("views") if d30 else None,
            "subs7":d7.get("subs") if d7 else None,
            "subs30":d30.get("subs") if d30 else None,
            "long30":None,"short30":None,"shareShorts30":None,
            "ytd":None,"uploadsytd":None,"subsYtd":None,
            "oct":None,"sept":None,"monthOverMonth":None,
            "issues":[],"dataEnd":latest.get("date") if latest else None,
            "growthAsOf":series.get("capturedAt"),
            "formatFresh":None,
            "seedSource":"YouTube Data API v3" if current else "vidIQ channel discovery snapshot 2026-11-16",
        }
        creators.append(obj)
    return {
        "meta":{
            "market":"en","language":"en","through":series.get("capturedAt") or roster.get("seedDate"),
            "growthAsOf":series.get("capturedAt"),"source":"YouTube Data API v3",
            "pilot":True,"historicalCoverage":series.get("availableDays",0),
            "historyNote":"English pilot. 7/30-day views require real dated official baselines. "
                          "The 2025 YoY history has not been imported for this market.",
        },
        "creators":creators,"videos":[],"outliers":[],"topicResearch":{"topics":[],"trendingExamples":[]},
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
    """No 2025 YoY estimates. Explicit nulls in shared comparison components."""
    months=lambda:[{"month":m,"views":None,"subs":None,"uploads":None,
                     "coverage":"no_historical_coverage"} for m in range(1,11)]
    return {"version":1,"market":"en",
      "through":source.get("through"),
      "growthAsOf":source.get("growthAsOf"),
      "source":"YouTube Data API v3",
      "creators":[{
          "id":c["id"],"name":c["name"],"avatarUrl":None,"avatarAsOf":None,
          "category":c["category"],"style":c["style"],"benchmark":c["benchmark"],
          "url":c["url"],"subs":c["subs"],"views":c["views"],
          "v30":c["v30"],"subs30":c["subs30"],
          "formatFresh":None,
          "yoy":{"comparability":"no_historical_coverage",
                 "months2025":months(),"months2026":months()},
      } for c in creators],
    }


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
    with engine_market():
        from creator_rankings import build_payload
        from partnerships_radar import build_radar
        ranking=build_payload()
        radar=build_radar(ranking,data)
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
          "radar":radar}
    main=(ROOT/"markets"/"templates"/"home.html").read_text(encoding="utf-8")
    if "/*__MARKET_DATA__*/" not in main:
        raise ValueError("Missing home market marker")
    write(OUT/"index.html",site_html(main.replace("/*__MARKET_DATA__*/",encode(seed))))
    report=(ROOT/"markets"/"templates"/"report.html").read_text(encoding="utf-8")
    if "/*__MARKET_DATA__*/" not in report:
        raise ValueError("Missing report market marker")
    write(OUT/"reports.html",site_html(report.replace("/*__MARKET_DATA__*/",encode(seed))))
    comparison=(ROOT/"markets"/"templates"/"historical.html").read_text(encoding="utf-8")
    write(OUT/"youtube-comparison.html",site_html(comparison))
    print("English market built:",len(data["creators"]),"channels,",
          len(captures),"official snapshots, 7 independent pages,",
          sum(r.get("rating") is not None for r in ranking["vidiqPreview"]["windows"]["30"]),
          "provisional 30d ratings.")


if __name__=="__main__":
    build()
