"""Regenera index.html con el histórico vidIQ y las capturas oficiales."""
import json
from pathlib import Path
P = Path(__file__).resolve().parent
template = (P / "dashboard_template.html").read_text(encoding="utf-8")
data = json.loads((P / "datos_dashboard.json").read_text(encoding="utf-8"))
file = P / "data" / "api_rolling.json"
api = json.loads(file.read_text(encoding="utf-8")) if file.exists() else []
long_file = P / "data" / "api_longform.json"
longform = json.loads(long_file.read_text(encoding="utf-8")) if long_file.exists() else None
instagram_file = P / "data" / "instagram_snapshot.json"
instagram = json.loads(instagram_file.read_text(encoding="utf-8")) if instagram_file.exists() else None
official_file = P / "data" / "instagram_official.json"
instagram_official = json.loads(official_file.read_text(encoding="utf-8")) if official_file.exists() else None
instagram_trends_file = P / "data" / "instagram_trends.json"
instagram_trends = json.loads(instagram_trends_file.read_text(encoding="utf-8")) if instagram_trends_file.exists() else None
youtube_trends_file = P / "data" / "youtube_trends.json"
youtube_trends = json.loads(youtube_trends_file.read_text(encoding="utf-8")) if youtube_trends_file.exists() else None
twitch_file = P / "data" / "twitch_official.json"
twitch_official = json.loads(twitch_file.read_text(encoding="utf-8")) if twitch_file.exists() else None
data_health_file = P / "data" / "data_health.json"
data_health = json.loads(data_health_file.read_text(encoding="utf-8")) if data_health_file.exists() else None
if any(marker not in template for marker in ("/*__DATA__*/", "/*__API_ROLLING__*/", "/*__API_LONGFORM__*/", "/*__INSTAGRAM__*/", "/*__INSTAGRAM_OFFICIAL__*/", "/*__INSTAGRAM_TRENDS__*/", "/*__YOUTUBE_TRENDS__*/", "/*__DATA_HEALTH__*/", "/*__TWITCH_OFFICIAL__*/")):
    raise SystemExit("La plantilla no contiene los marcadores de datos.")
def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
template = template.replace("/*__DATA__*/", encode(data))
template = template.replace("/*__API_ROLLING__*/", encode(api))
template = template.replace("/*__API_LONGFORM__*/", encode(longform))
template = template.replace("/*__INSTAGRAM__*/", encode(instagram))
template = template.replace("/*__INSTAGRAM_OFFICIAL__*/", encode(instagram_official))
template = template.replace("/*__INSTAGRAM_TRENDS__*/", encode(instagram_trends))
template = template.replace("/*__YOUTUBE_TRENDS__*/", encode(youtube_trends))
template = template.replace("/*__DATA_HEALTH__*/", encode(data_health))
template = template.replace("/*__TWITCH_OFFICIAL__*/", encode(twitch_official))
(P / "index.html").write_text(template, encoding="utf-8")
# Executive reports use the same normalized data already present in the dashboard.
# TikTok authorized analytics are NOT serialized into the static report.
report_path = P / "reports" / "report_template.html"
if report_path.exists():
    report = report_path.read_text(encoding="utf-8")
    manual_tiktok_path = P / "data" / "tiktok_reydama_manual.json"
    manual_tiktok = json.loads(manual_tiktok_path.read_text(encoding="utf-8")) if manual_tiktok_path.exists() else None
    report_sources = {
        "/*__TIKTOK_REYDAMA_MANUAL__*/": manual_tiktok,
        "/*__INSTAGRAM_REYDAMA_MANUAL__*/": json.loads((P / "data" / "instagram_reydama_manual_2026.json").read_text(encoding="utf-8")),
        "/*__YOUTUBE_MULTIYEAR__*/": json.loads((P / "data" / "youtube_multiyear.json").read_text(encoding="utf-8")),
        "/*__YOUTUBE_YOY__*/": json.loads((P / "data" / "youtube_yoy_2025_2026.json").read_text(encoding="utf-8")),
        "/*__DATA__*/": data,
        "/*__YOUTUBE_TRENDS__*/": youtube_trends,
        "/*__INSTAGRAM_TRENDS__*/": instagram_trends,
        "/*__INSTAGRAM_OFFICIAL__*/": instagram_official,
        "/*__TWITCH_OFFICIAL__*/": twitch_official,
        "/*__DATA_HEALTH__*/": data_health,
    }
    for marker, value in report_sources.items():
        if marker not in report:
            raise SystemExit(f"Reports template missing marker: {marker}")
        report = report.replace(marker, encode(value))
    (P / "reports.html").write_text(report, encoding="utf-8")
    from reports.monthly import render as render_monthly_report
    (P / "monthly-report.html").write_text(render_monthly_report(), encoding="utf-8")
    from reports.annual_data import build as build_annual_data
    build_annual_data(P, P / "reports" / "annual-data.json")
    print("Executive Intelligence Reports construido con las mismas fuentes del panel.")
# Interactive YouTube YoY page: source-derived public vidIQ snapshots, no private TikTok tokens.
comparison_path = P / "comparison" / "youtube_template.html"
if comparison_path.exists():
    comparison = comparison_path.read_text(encoding="utf-8")
    marker = "/*__YOUTUBE_YOY__*/"
    if marker not in comparison:
        raise SystemExit("Comparison template missing YOUTUBE_YOY marker")
    comparison = comparison.replace(marker, encode(json.loads((P / "data" / "youtube_yoy_2025_2026.json").read_text(encoding="utf-8"))))
    (P / "youtube-comparison.html").write_text(comparison, encoding="utf-8")
    print("Comparativa interanual de YouTube generada con cifras vidIQ de años equivalentes.")
# Side-by-side comparison. Embed only normalized public, non-sensitive YouTube signals.
compare_template_path = P / "compare" / "template.html"
if compare_template_path.exists():
    compare_template = compare_template_path.read_text(encoding="utf-8")
    compare_yoy = json.loads((P / "data" / "youtube_yoy_2025_2026.json").read_text(encoding="utf-8"))
    compare_index = {c["id"]: c for c in compare_yoy["channels"]}
    # YouTube channels.list returns official thumbnail URLs in the daily snapshot.
    # Join by immutable channel ID; a missing image must never block the report.
    from urllib.parse import urlparse
    def official_avatar(url):
        if not isinstance(url, str):
            return None
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower()
        trusted = ("ggpht.com", "googleusercontent.com", "ytimg.com")
        if parsed.scheme != "https" or not any(host == d or host.endswith("." + d) for d in trusted):
            return None
        return url
    avatar_index = {}
    for snapshot in sorted(api, key=lambda x: x.get("date", ""), reverse=True):
        for row in snapshot.get("channels", []):
            channel_id = row.get("id")
            if channel_id not in avatar_index:
                avatar = official_avatar(row.get("avatarUrl"))
                if avatar:
                    avatar_index[channel_id] = (avatar, snapshot.get("date"))

    compare_data = {
        "version": 1,
        "through": data["meta"].get("through"),
        "growthAsOf": data["meta"].get("growthAsOf"),
        "source": "vidIQ",
        "creators": []
    }
    for creator in data["creators"]:
        match = compare_index.get(creator["id"])
        if match is None:
            raise SystemExit(f"No matched-year comparison entry for {creator['id']}")
        compare_data["creators"].append({
            "id": creator["id"],
            "name": creator["name"],
            "avatarUrl": avatar_index.get(creator["id"], (None, None))[0],
            "avatarAsOf": avatar_index.get(creator["id"], (None, None))[1],
            "category": creator.get("category"),
            "benchmark": creator.get("benchmark", False),
            "style": creator.get("style"),
            "url": creator.get("url"),
            "subs": creator.get("subs"),
            "views": creator.get("views"),
            "v30": creator.get("v30"),
            "subs30": creator.get("subs30"),
            "formatFresh": creator.get("formatFresh"),
            "yoy": {
                "comparability": match.get("comparability"),
                "months2025": match.get("months2025"),
                "months2026": match.get("months2026"),
            },
        })
    token = "/*__COMPARE_DATA__*/"
    if token not in compare_template:
        raise SystemExit("Creator Comparison template missing data marker")
    (P / "creator-compare.html").write_text(
        compare_template.replace(token, encode(compare_data)), encoding="utf-8"
    )
    print(f"Creator Comparison built for {len(compare_data['creators'])} creators.")
    shortlist_template_path = P / "shortlist" / "template.html"
    if shortlist_template_path.exists():
        shortlist_template = shortlist_template_path.read_text(encoding="utf-8")
        shortlist_marker = "/*__SHORTLIST_DATA__*/"
        if shortlist_marker not in shortlist_template:
            raise SystemExit("Campaign Shortlist template missing data marker")
        (P / "campaign-shortlist.html").write_text(
            shortlist_template.replace(shortlist_marker, encode(compare_data)), encoding="utf-8"
        )
        print(f"Campaign Shortlist built for {len(compare_data['creators'])} creators.")

# Rankings YouTube / Instagram / Global: métricas con procedencia y límites explícitos.
from creator_rankings import build_payload
rankings_template_path = P / "rankings" / "template.html"
if rankings_template_path.exists():
    ranking_html = rankings_template_path.read_text(encoding="utf-8")
    ranking_token = "/*__RANKINGS_DATA__*/"
    if ranking_token not in ranking_html:
        raise SystemExit("Ranking template missing RANKINGS_DATA marker")
    ranking_payload = build_payload()
    (P / "creator-rankings.html").write_text(
        ranking_html.replace(ranking_token, encode(ranking_payload)), encoding="utf-8"
    )
    print("Creator Impact Rankings generado (YouTube, Instagram, Global).")
    from partnerships_radar import build_radar
    radar_template_path = P / "radar" / "template.html"
    if radar_template_path.exists():
        template_radar = radar_template_path.read_text(encoding="utf-8")
        token_radar = "/*__RADAR_DATA__*/"
        if token_radar not in template_radar:
            raise SystemExit("Partnerships Radar template missing RADAR_DATA marker")
        radar_payload = build_radar(ranking_payload, data)
        (P / "partnerships-radar.html").write_text(
            template_radar.replace(token_radar, encode(radar_payload)), encoding="utf-8"
        )
        print(f"Partnerships Opportunity Radar generado: {radar_payload['creatorCount']} creadores.")
# Evidence-first daily Intelligence Briefing for Spanish-market creators.
# No token, private campaign terms, or TikTok/Meta insights enter this static page.
from intelligence.engine import build_intelligence, read_snapshots, recent_outliers
video_snapshots = read_snapshots(P / "data" / "youtube_video_history")
channel_snapshots = read_snapshots(P / "data" / "youtube_history")
# Topic convergence can use ES + EN; rating cohorts remain independent.
english_roster = json.loads((P / "markets" / "en" / "roster.json").read_text(encoding="utf-8"))
external_rows, _ = recent_outliers(
    english_roster["channels"],
    read_snapshots(P / "markets" / "en" / "data" / "youtube_video_history")
)
intelligence_payload = build_intelligence(
    data["creators"], video_snapshots, ranking_payload.get("vidiqPreview"),
    market="es", channel_snapshots=channel_snapshots,
    external_videos=external_rows, external_market="en",
)
from intelligence.ai_analyst import enrich
intelligence_payload = enrich(intelligence_payload)
intelligence_template = (P / "intelligence" / "template.html").read_text(encoding="utf-8")
intelligence_marker = "/*__INTELLIGENCE_DATA__*/"
if intelligence_marker not in intelligence_template:
    raise SystemExit("Intelligence template missing data marker")
(P / "intelligence.html").write_text(
    intelligence_template.replace(intelligence_marker, encode(intelligence_payload)),
    encoding="utf-8"
)
from intelligence.feeds import json_feed, public_rss
(P / "intelligence-feed.json").write_text(json_feed(intelligence_payload), encoding="utf-8")
(P / "intelligence-feed.xml").write_text(public_rss(intelligence_payload), encoding="utf-8")
print("Daily Intelligence Briefing generado:", intelligence_payload["quality"])
# Campaign Learning runs entirely in-browser; the generated HTML includes
# PUBLIC creator IDs/names only. Never serialize campaign outcomes or budget.
campaign_template=(P/"campaigns"/"template.html").read_text(encoding="utf-8")
campaign_setup={"market":"es","creators":[
    {"id":c["id"],"name":c["name"],"benchmark":bool(c.get("benchmark"))}
    for c in data["creators"]]}
if "/*__CAMPAIGN_SETUP__*/" not in campaign_template:
    raise SystemExit("Campaign Learning template missing setup marker")
(P/"campaign-learning.html").write_text(
    campaign_template.replace("/*__CAMPAIGN_SETUP__*/",encode(campaign_setup)),
    encoding="utf-8")
# Public-signal Growth Intelligence: separate editorial hypotheses from acquisition.
from growth.engine import build_growth
payload_growth = build_growth(data["creators"], video_snapshots, market="es")
growth_template = (P / "growth" / "template.html").read_text(encoding="utf-8")
growth_marker = "/*__GROWTH_DATA__*/"
if growth_marker not in growth_template:
    raise SystemExit("Growth Intelligence template missing data marker")
(P / "growth-intelligence.html").write_text(
    growth_template.replace(growth_marker, encode(payload_growth)), encoding="utf-8")
# Strategy Lab v3: public-only scouting, storylines and audited early warnings.
from strategy.engine import build_strategy
strategy_payload=build_strategy(
    data["creators"],video_snapshots,channel_snapshots,
    intelligence_payload,payload_growth,
    {"videos":[{**row,"market":"en"} for row in external_rows]},
    market="es"
)
# Semantic story matching spans public ES/EN titles, including newly verified
# external EN candidate samples. Local rankings are never pooled across markets.
from scout.collect_en import all_snapshots as external_en_snapshots
from scout.semantic import build_semantic_payload
en_video_snaps=read_snapshots(P/"markets"/"en"/"data"/"youtube_video_history")
semantic_external=external_en_snapshots()
strategy_payload["semanticStories"]=build_semantic_payload(
    "es",intelligence_payload["videoAsOf"],video_snapshots,en_video_snaps,
    data["creators"],english_roster["channels"],
    {(x["creatorId"],x["id"]):x.get("outlierRatio") for x in intelligence_payload["videos"]},
    {(x["creatorId"],x["id"]):x.get("outlierRatio") for x in external_rows},
    semantic_external
)
strategy_payload["externalDiscovery"]=None  # EN candidate Scout has its own market.
strategy_template=(P/"strategy"/"template.html").read_text(encoding="utf-8")
strategy_marker="/*__STRATEGY_DATA__*/"
if strategy_marker not in strategy_template:
    raise SystemExit("Strategy Lab template missing data marker")
(P/"strategy-lab.html").write_text(
    strategy_template.replace(strategy_marker,encode(strategy_payload)),
    encoding="utf-8")
print("Strategy Lab ES:",len(strategy_payload["scout"]),"Scout candidates;",
      len(strategy_payload["stories"]),"storylines;",
      strategy_payload["backtest"]["readiness"])
# Divis Studio uses only the public counter archives, never authorized analytics.
from studio.engine import build_studio, archive as studio_archive
studio_payload=build_studio(video_snapshots,channel_snapshots,
    studio_archive(P/"data"/"instagram_history"),strategy_payload)
studio_template=(P/"studio"/"template.html").read_text(encoding="utf-8")
if "/*__STUDIO_DATA__*/" not in studio_template:
    raise SystemExit("Divis Studio template missing data marker")
(P/"divis-studio.html").write_text(
    studio_template.replace("/*__STUDIO_DATA__*/",encode(studio_payload)),encoding="utf-8")
print("Divis Studio:",studio_payload["youtube"]["currentCount"],"YouTube;",
      studio_payload["instagram"]["currentCount"],"Instagram;",
      "public snapshot observations.")
print("Growth Intelligence ES generado:", payload_growth["coverage"])
print(f"Panel listo: {len(data['creators'])} canales y {len(api)} capturas; largos diarios: {bool(longform)}.")
