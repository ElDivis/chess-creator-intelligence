"""Build the public annual report inputs from the approved public datasets."""
import json
from datetime import date, timedelta
from pathlib import Path

from markets.history import load_series, yoy_entry


def build(root: Path, output: Path):
    def read(path):
        return json.loads((root / path).read_text(encoding="utf-8"))

    markets = {}
    registry = read("markets/registry.json")
    for market in registry["markets"]:
        if market["status"] != "active":
            continue
        roster = read(market["roster"])
        creators = roster.get("creators", roster.get("channels", []))
        code = market["code"]
        if code == "en":
            history = load_series((root / market["roster"]).parent / "data", {c["id"] for c in creators})
            channels = []
            for creator in creators:
                row = yoy_entry(creator["id"], creator["name"], history.get(creator["id"], {}))
                channels.append({
                    **{key: row[key] for key in ("id", "name", "months2025", "months2026")},
                    "category": creator.get("category"), "handle": creator.get("handle"),
                    "reference": bool(creator.get("benchmark")),
                })
            markets[code] = {"name": market["name"], "months": [f"{i:02}" for i in range(1, 11)],
                             "source": "vidIQ / YouTube Data API", "channels": channels}
            continue
        if code != "es":
            markets[code] = {"name": market["name"], "channels": [
                {"id": c["id"], "name": c["name"]} for c in creators
            ]}
            continue

        yoy = read("data/youtube_yoy_2025_2026.json")
        historical = {row["id"]: row for row in yoy["channels"]}
        known = {row["id"] for row in creators}
        names = {row["name"]: row["id"] for row in creators}
        examples = {}
        for post in [*roster.get("videos", []), *roster.get("outliers", [])]:
            channel = post.get("channelId") or names.get(post.get("channel"))
            if channel in known and (post.get("breakout") or 0) > 0 and str(post.get("date", "")).startswith("2026-"):
                examples[post["id"]] = {
                    "creatorId": channel, **{key: post.get(key) for key in ("title", "format", "date", "url", "breakout", "views")}
                }
        # Infer the widest window backed by a common set of complete closes.
        windows = []
        for row in yoy["channels"]:
            if row["comparability"] == "complete":
                windows.append(
                    {m["month"] for m in row["months2025"] if m["coverage"] == "complete"}
                    & {m["month"] for m in row["months2026"] if m["coverage"] == "complete"}
                )
        months = sorted(set.intersection(*windows)) if windows else []
        markets[code] = {"name": market["name"], "months": [f"{month:02}" for month in months],
                         "source": "vidIQ", "examplesAsOf": roster["meta"].get("outliersAsOf"), "examples": list(examples.values()), "channels": [
            {
                **{key: historical.get(c["id"], {}).get(key, []) for key in ("months2025", "months2026")},
                "id": c["id"], "name": c["name"], "handle": c.get("handle"), "category": c.get("category"),
                "reference": c.get("category") == "Referencia corporativa",
            } for c in creators
        ]}
    for code, market in markets.items():
        folder = root if code == "es" else root / "markets" / code
        history = sorted((folder / "data/youtube_video_history").glob("????-??.json"))
        if not history:
            continue
        snapshots = read(history[-1].relative_to(root)).get("snapshots", [])
        if not snapshots:
            continue
        latest = max(snapshots, key=lambda snap: snap["date"])
        by_id = {row["id"]: row for row in latest["channels"]}
        for channel in market["channels"]:
            if channel.get("reference") and channel["id"] in by_id:
                channel["snapshot"] = latest["date"]
                channel["posts"] = [
                    {field: post.get(field) for field in ("title", "id", "publishedAt", "kind", "views")}
                    for post in by_id[channel["id"]]["videos"]
                ]
    archive = root / "data/official/channels.json"
    records = json.loads(archive.read_text(encoding="utf-8")) if archive.exists() else {}
    official = []
    for code, role, name, key, *known in read("reports/annual-channels.json"):
        record = records.get(key, {})
        channel_id = known[0] if known else record.get("id", key)
        history = record.get("history", {})
        latest = max(history, default=None)
        entry = {"id": channel_id, "name": name, "handle": key, "reference": True,
                 "code": code, "role": role, "asOf": latest, "counters": history.get(latest)}
        if latest:
            prior = (date.fromisoformat(latest) - timedelta(days=28)).isoformat()
            entry["prior"] = history.get(prior)
        for field in ("snapshot", "posts", "partial", "title"):
            if field in record:
                entry[field] = record[field]
        official.append(entry)
    markets["official"] = {"name": "Chess.com · YouTube", "channels": official}
    output.write_text(json.dumps(markets, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
