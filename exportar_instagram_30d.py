"""Exporta inventarios oficiales de Reels y posts de feed en los últimos 30 días.
Las vistas son acumuladas desde la publicación, NO vistas ganadas en 30 días.
"""
import csv
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "data" / "instagram_official.json"
OUTPUT = ROOT / "data" / "instagram_30d"
OUTPUT.mkdir(parents=True, exist_ok=True)

def write_csv(path, fields, rows):
    with path.open("w", encoding="utf-8-sig", newline="") as output:
        writer = csv.DictWriter(output, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)

def main():
    if not SOURCE.exists():
        print("Instagram 30d: no hay captura oficial; se omite el informe.")
        return
    doc = json.loads(SOURCE.read_text(encoding="utf-8"))
    captured = doc.get("capturedAt")
    if not captured or not doc.get("successfulProfiles"):
        print("Instagram 30d: la captura no es válida.")
        return
    day = date.fromisoformat(captured)
    cutoff = (day - timedelta(days=30)).isoformat()
    profiles = {p["handle"]: p for p in doc.get("profiles", [])}
    reels = [r for r in doc.get("reels", [])
             if cutoff <= (r.get("date") or "") <= captured
             and not profiles.get(r.get("handle"), {}).get("stale", True)]
    counts = {}
    totals = {}
    for reel in reels:
        h = reel["handle"]
        counts[h] = counts.get(h, 0) + 1
        if isinstance(reel.get("views"), int):
            totals[h] = totals.get(h, 0) + reel["views"]
    prows = []
    for p in doc.get("profiles", []):
        h = p["handle"]
        prows.append({
            "captured_at": captured, "handle": h, "name": p.get("name", ""),
            "followers": p.get("followers"), "reels_30d": counts.get(h, 0),
            "views_lifetime_of_30d_reels": totals.get(h, 0),
            "window_coverage_complete_90d": p.get("completeWindow", False),
            "stale": p.get("stale", False),
            "access_mode": p.get("accessMode", ""),
            "status": "stale" if p.get("stale") else
                      "complete" if p.get("completeWindow") else "partial",
        })
    write_csv(OUTPUT / "creadores_30d.csv",
              ["captured_at", "handle", "name", "followers", "reels_30d",
               "views_lifetime_of_30d_reels", "window_coverage_complete_90d",
               "stale", "access_mode", "status"], prows)
    rrows = []
    for r in sorted(reels, key=lambda x: (x.get("handle", ""), x.get("date", "")), reverse=True):
        rrows.append({
            "captured_at": captured, "handle": r["handle"],
            "published_at": r.get("date", ""), "url": r.get("url", ""),
            "views_lifetime": r.get("views"), "likes": r.get("likes"),
            "comments": r.get("comments"), "caption": r.get("caption", ""),
            "source": "Meta Graph API",
        })
    write_csv(OUTPUT / "reels_30d.csv",
              ["captured_at", "handle", "published_at", "url",
               "views_lifetime", "likes", "comments", "caption", "source"], rrows)
    posts = [p for p in doc.get("posts", [])
             if cutoff <= (p.get("date") or "") <= captured
             and not profiles.get(p.get("handle"), {}).get("stale", True)]
    post_rows = [{
        "captured_at": captured, "handle": p.get("handle"),
        "published_at": p.get("date"), "url": p.get("url"),
        "media_type": p.get("mediaType"), "views_lifetime_video_only": p.get("views"),
        "likes": p.get("likes"), "comments": p.get("comments"),
        "caption": p.get("caption"), "source": "Meta Graph API",
    } for p in posts]
    write_csv(OUTPUT / "posts_30d.csv",
              ["captured_at", "handle", "published_at", "url", "media_type",
               "views_lifetime_video_only", "likes", "comments", "caption", "source"],
              post_rows)
    summary = {
        "capturedAt": captured, "cutoffInclusive": cutoff, "profileCount": len(prows),
        "freshProfiles": sum(not p.get("stale") for p in doc.get("profiles", [])),
        "reels30d": len(reels),
        "feedPosts30d": len(posts),
        "methodology": "Reels publicados en los ultimos 30 dias (corte UTC). "
          "Las visualizaciones son acumuladas desde la publicacion. "
          "Una ventana completa de 90 dias cubre tambien los 30 dias; "
          "una ventana incompleta puede infrarepresentar publicaciones. "
          "No se estima crecimiento retrospectivo."
    }
    (OUTPUT / "resumen_30d.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Instagram 30d: {len(prows)} cuentas, {len(reels)} Reels y {len(posts)} posts exportados.")

if __name__ == "__main__":
    main()
