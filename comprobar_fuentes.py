"""Estado verificable de las fuentes; nunca confundir ejecución correcta con captura correcta."""
import json
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "data"
NOW = datetime.now(timezone.utc).date()
STATUS = ROOT / "data_health.json"


def load(filename, default):
    path = ROOT / filename
    try:
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default
    except (ValueError, OSError):
        return default


def source(label, latest, count, expected=None, note=None, *, allow_empty=False):
    try:
        age = (NOW-date.fromisoformat(latest)).days
    except (ValueError, TypeError):
        age = None
    ok = age == 0 and (count > 0 or allow_empty)
    status = ("fresh" if ok else "stale" if age is not None else "missing")
    if expected is not None and count < expected and ok:
        status = "partial"
    return {"name": label, "date": latest, "ageDays": age,
            "count": count, "expected": expected, "status": status, "note": note}


def main():
    yt = load("api_rolling.json", [])
    d = yt[-1] if yt else {}
    insta = load("instagram_official.json", {})
    twitch = load("twitch_official.json", {})
    # A successful Helix request can legitimately find no live channels.
    streams = twitch.get("streams")
    twitch_info = source("Twitch Helix", (twitch.get("capturedAt") or "")[:10] or None,
                         len(streams) if isinstance(streams, list) else 0,
                         allow_empty=isinstance(streams, list))
    trends_yt = load("youtube_trends.json", {})
    trends_ig = load("instagram_trends.json", {})
    meta_result = load("meta_run_status.json", {})
    expected = len(json.loads((ROOT.parent/"datos_dashboard.json").read_text(encoding="utf-8"))["creators"])
    measured = sum(type(c.get("views")) is int and c["views"] >= 0
                   for c in d.get("channels", []))
    yt_info = source("YouTube Data API", d.get("date"), measured, expected)
    ig_info = source("Instagram Meta", insta.get("capturedAt"),
                     insta.get("successfulProfiles", 0),
                     len(insta.get("profiles", [])) or None,
                     meta_result.get("outcome", "unknown"))
    if meta_result.get("outcome") == "partial":
        ig_info["status"] = "partial"
        ig_info["note"] = "rate_limit; las cuentas sin lectura nueva están marcadas stale"
    elif meta_result.get("outcome") != "success":
        ig_info["status"] = "error" if meta_result.get("outcome") == "error" else "missing"
    missing = [p["handle"] for p in insta.get("profiles", []) if p.get("stale") and p.get("handle")]
    ig_info["missingHandles"] = missing
    if missing and ig_info["note"] == "success":
        ig_info["note"] = "Perfiles sin captura actual"
        if ig_info["status"] == "fresh":
            ig_info["status"] = "partial"
    health = {"generatedAt": datetime.now(timezone.utc).isoformat(),
              "sources": {"youtube": yt_info, "instagram": ig_info, "twitch": twitch_info},
              "history": {
                  "youtubeDays": trends_yt.get("availableDays", 0),
                  "instagramDays": trends_ig.get("availableDays", 0),
              }}
    problems = [k for k, val in health["sources"].items() if val["status"] != "fresh"]
    health["alert"] = bool(problems)
    health["alerts"] = problems
    STATUS.write_text(json.dumps(health, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    lines = ["### Estado de fuentes", f"YouTube: {yt_info['status']} · {yt_info['count']}/{expected} canales · {yt_info['date']}",
             f"Instagram: {ig_info['status']} · {ig_info['count']} cuentas · {ig_info['date'] or 'sin captura'}",
             f"Twitch: {twitch_info['status']} · {twitch_info['count']} directos · {twitch_info['date'] or 'sin captura'}",
             f"Histórico: YouTube {health['history']['youtubeDays']} días · Instagram {health['history']['instagramDays']} días"]
    if missing:
        lines.append("Instagram sin lectura: " + ", ".join("@" + h for h in missing))
    summary = __import__("os").environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as output:
            output.write("\n".join(lines)+"\n")
    print(" | ".join(lines[1:]))


if __name__ == "__main__":
    main()
