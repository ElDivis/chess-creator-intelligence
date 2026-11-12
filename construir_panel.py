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
print(f"Panel listo: {len(data['creators'])} canales y {len(api)} capturas; largos diarios: {bool(longform)}.")
