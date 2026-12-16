"""Histórico diario persistente de estadísticas públicas de canales YouTube.
Nunca fabrica cambios para días sin captura o saltos de contadores.
"""
import json
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROLLING = BASE / "data" / "api_rolling.json"
ARCHIVE = BASE / "data" / "youtube_history"
OUTPUT = BASE / "data" / "youtube_trends.json"
WINDOWS = (7, 30, 90)


def read(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(path)


def baseline(target, snapshots):
    """Accept an earlier baseline up to two days off, never interpolate."""
    goal = date.fromisoformat(target)
    candidates = [r for r in snapshots
                  if 0 <= (goal-date.fromisoformat(r["date"])).days <= 2]
    return max(candidates, key=lambda r: r["date"]) if candidates else None


def build_trends(snapshots):
    if not snapshots:
        return {"capturedAt": None, "availableDays": 0, "channels": {}}
    last = snapshots[-1]
    today = date.fromisoformat(last["date"])
    by_id = {x["id"]: x for x in last.get("channels", [])}
    result = {}
    for channel_id, item in by_id.items():
        info = {"name": item.get("title"), "views": item.get("views"),
                "subs": item.get("subs"), "deltas": {}}
        for window in WINDOWS:
            old = baseline((today-timedelta(days=window)).isoformat(), snapshots)
            prev = next((c for c in old["channels"] if c.get("id") == channel_id), None) if old else None
            changes = {}
            for metric in ("views", "subs", "videos"):
                newer = item.get(metric)
                earlier = prev.get(metric) if prev else None
                # YouTube deletes/hidden videos can reduce total channel view count.
                if isinstance(newer, int) and isinstance(earlier, int) and newer >= earlier:
                    changes[metric] = newer-earlier
                else:
                    changes[metric] = None
            info["deltas"][str(window)] = {
                "baseDate": old["date"], "latestDate": last["date"], **changes
            } if old else None
        result[channel_id] = info
    return {"capturedAt": last["date"], "firstCapturedAt": snapshots[0]["date"],
            "availableDays": len(snapshots), "channels": result,
            "methodology": "Variaciones de contadores públicos del canal. Capturas separadas 7/30/90 días con tolerancia de dos días hacia atrás. Un descenso de contador se marca sin comparación, no se inventa crecimiento."}


def main():
    data = read(ROLLING, [])
    if not data:
        print("YouTube histórico: sin captura nueva; se conserva el histórico anterior.")
        return
    # Only today's validated capture may replace a date. Never rewrite older
    # months from a rolling cache filtered to the current roster.
    latest = max(data, key=lambda x: x["date"])
    key = date.fromisoformat(latest["date"]).isoformat()
    roster = {x["id"] for x in read(BASE / "datos_dashboard.json", {})["creators"]}
    ids = [row["id"] for row in latest["channels"]]
    if not roster or len(ids) != len(roster) or set(ids) != roster:
        raise ValueError("Captura incompleta o duplicada. Se mantiene el histórico.")
    folder = ARCHIVE / (key[:7] + ".json")
    month = read(folder, {"month": key[:7], "snapshots": []})
    rows = [x for x in month["snapshots"] if x["date"] != key]
    month["snapshots"] = sorted(rows + [latest], key=lambda x: x["date"])
    write(folder, month)
    saved = []
    for file in sorted(ARCHIVE.glob("????-??.json")):
        saved.extend(read(file, {}).get("snapshots", []))
    saved = sorted({x["date"]: x for x in saved}.values(), key=lambda x: x["date"])
    # The versioned archive is the source of truth, including across month boundaries.
    today = date.fromisoformat(key)
    rolling = []
    for row in saved:
        if 0 <= (today - date.fromisoformat(row["date"])).days <= 30:
            channels = [c for c in row["channels"] if c.get("id") in roster]
            if channels:
                rolling.append({**row, "channels": channels})
    write(ROLLING, rolling)
    print(f"YouTube: {len(rolling)} capturas reales en la ventana de 30 días.")
    summary = build_trends(saved)
    write(OUTPUT, summary)
    print(f"YouTube histórico: {len(saved)} días permanentes, {len(summary.get('channels', {}))} canales. Primera captura: {summary.get('firstCapturedAt')}")


if __name__ == "__main__":
    main()
