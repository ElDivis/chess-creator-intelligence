"""Guarda métricas oficiales de Instagram en archivos mensuales versionados y calcula tendencias.
Sin credenciales, datos privados de Insights ni estimaciones de crecimiento sin capturas comparables.
"""
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "data" / "instagram_official.json"
ARCHIVE = ROOT / "data" / "instagram_history"
SUMMARY = ROOT / "data" / "instagram_trends.json"
PERIODS = (7, 30, 90)


def read(path, fallback):
    if not path.exists():
        return fallback
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(path)


def current_snapshot(doc):
    profiles = {}
    for p in doc.get("profiles", []):
        if p.get("stale"):
            continue
        handle = p.get("handle")
        followers = p.get("followers")
        profiles[handle] = {
            "followers": followers if isinstance(followers, int) and followers >= 0 else None,
            "mediaCount": p.get("mediaCount"),
            "completeWindow": p.get("completeWindow", False),
        }
    reels = {}
    for r in doc.get("reels", []):
        handle = r.get("handle")
        if handle not in profiles:
            continue
        rid = r.get("mediaId") or r.get("id")
        if not rid:
            continue
        obj = {"handle": handle, "id": r.get("id"), "published": r.get("date")}
        for field in ("views", "likes", "comments"):
            val = r.get(field)
            obj[field] = val if isinstance(val, int) and val >= 0 else None
        reels[str(handle) + "/" + str(rid)] = obj
    posts = {}
    for p in doc.get("posts", []):
        handle = p.get("handle")
        if handle not in profiles:
            continue
        media_id = p.get("mediaId")
        if not media_id:
            continue
        entry = {"handle": handle, "mediaId": str(media_id),
                 "published": p.get("date"), "mediaType": p.get("mediaType")}
        for field in ("views", "likes", "comments"):
            value = p.get(field)
            entry[field] = value if isinstance(value, int) and value >= 0 else None
        posts[handle + "/" + str(media_id)] = entry
    return {"date": doc["capturedAt"], "capturedAtUTC": doc.get("capturedAtUTC"),
            "profiles": profiles, "reels": reels, "posts": posts}


def eligible_baseline(day, snapshots, tolerance=2):
    target = date.fromisoformat(day)
    choices = [s for s in snapshots if 0 <= (target-date.fromisoformat(s["date"])).days <= tolerance]
    return max(choices, key=lambda x: x["date"]) if choices else None


def trends(snapshots):
    latest = snapshots[-1] if snapshots else None
    if not latest:
        return {"capturedAt": None, "availableDays": 0, "profiles": {}, "topReels": {}}
    today = date.fromisoformat(latest["date"])
    by_handle = {}
    for handle, p in latest["profiles"].items():
        if not isinstance(p.get("followers"), int):
            continue
        item = {"followers": p["followers"], "deltas": {}}
        for window in PERIODS:
            base = eligible_baseline((today - timedelta(days=window)).isoformat(), snapshots)
            prev = base and base["profiles"].get(handle)
            prev_follow = prev and prev.get("followers")
            if isinstance(prev_follow, int):
                item["deltas"][str(window)] = {
                    "value": p["followers"] - prev_follow,
                    "baseDate": base["date"],
                    "latestDate": latest["date"],
                }
            else:
                item["deltas"][str(window)] = None
        by_handle[handle] = item
    top_reels = {}
    counts = {}
    for window in PERIODS:
        base = eligible_baseline((today - timedelta(days=window)).isoformat(), snapshots)
        leader = []
        counts[str(window)] = {"baselineDate": base["date"] if base else None,
                               "comparableReels": 0}
        if base:
            for key, r in latest["reels"].items():
                prior = base["reels"].get(key)
                if not prior:
                    continue
                a, b = r.get("views"), prior.get("views")
                if not isinstance(a, int) or not isinstance(b, int) or a < b:
                    continue
                counts[str(window)]["comparableReels"] += 1
                leader.append({"handle": r["handle"], "id": r.get("id"),
                               "published": r.get("published"), "viewsGained": a-b,
                               "viewsLatest": a, "viewsBase": b,
                               "baseDate": base["date"], "latestDate": latest["date"]})
        top_reels[str(window)] = sorted(leader, key=lambda x: x["viewsGained"], reverse=True)[:25]
    return {"capturedAt": latest["date"], "firstCapturedAt": snapshots[0]["date"],
            "availableDays": len(snapshots), "profiles": by_handle,
            "topReels": top_reels, "coverage": counts,
            "methodology": "Diferencia entre dos capturas reales para seguidores y Reels existentes en ambas fechas. Base con hasta 2 días de tolerancia. No incluye reproducciones anteriores a la primera captura ni publicaciones ausentes de la captura base."}


def main():
    state = read(ROOT / "data" / "meta_run_status.json", {})
    if state.get("outcome") not in ("success", "partial"):
        print("Instagram histórico: consulta Meta no confirmada; sin añadir captura.")
        return
    doc = read(SOURCE, {})
    if not doc.get("capturedAt") or not doc.get("successfulProfiles"):
        print("Instagram histórico: sin captura oficial válida. Se conserva el archivo anterior.")
        return
    snapshot = current_snapshot(doc)
    if not snapshot["profiles"]:
        print("Instagram histórico: sin cuentas verificadas; se omite.")
        return
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    monthfile = ARCHIVE / (snapshot["date"][:7] + ".json")
    month = read(monthfile, {"month": snapshot["date"][:7], "snapshots": []})
    existing = [x for x in month.get("snapshots", []) if x.get("date") != snapshot["date"]]
    existing.append(snapshot)
    existing.sort(key=lambda x: x["date"])
    month["snapshots"] = existing
    save(monthfile, month)
    all_snapshots = []
    for file in sorted(ARCHIVE.glob("????-??.json")):
        raw = read(file, {})
        all_snapshots.extend(raw.get("snapshots", []))
    all_snapshots.sort(key=lambda x: x["date"])
    recent = [x for x in all_snapshots if (date.fromisoformat(snapshot["date"]) - date.fromisoformat(x["date"])).days <= 95]
    summary = trends(recent)
    save(SUMMARY, summary)
    print(f"Instagram histórico: {len(all_snapshots)} días conservados, {len(snapshot['profiles'])} cuentas, {len(snapshot['reels'])} Reels, {len(snapshot['posts'])} posts de feed; tendencias recalculadas.")


if __name__ == "__main__":
    main()
