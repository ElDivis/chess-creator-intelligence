#!/usr/bin/env python3
"""Allowlisted public-only ES/EN snapshot for the offline GNS corporate window.
Run after construir_panel.py and markets/build.py. Never publish private API data.
"""
from __future__ import annotations
import argparse
from datetime import datetime, timezone, date
import json
from pathlib import Path
from urllib.parse import urlsplit

SCHEMA = 1
MAX_CREATORS = 120
MAX_ALERTS = 30
MAX_TOPICS = 12
ALLOWED_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}

def load(path: Path) -> dict:
    if not path.is_file():
        raise FileNotFoundError(f"Required generated source missing: {path}")
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"Invalid object: {path}")
    return value

def short(value, limit=160):
    return str(value or "")[:limit].strip()

def number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if value < 0 or value != value or value == float("inf"):
        return None
    return value

def count_delta(value):
    return value if isinstance(value, int) and not isinstance(value, bool) else None

def iso_date(value):
    value = short(value, 30)[:10]
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        return None

def safe_yt_url(url):
    value = short(url, 300)
    p = urlsplit(value)
    if p.scheme == "https" and p.hostname in ALLOWED_HOSTS and not p.username and not p.password:
        return value
    return None

def export_creator(c, trends, market):
    cid = short(c.get("id"), 50)
    if not cid or c.get("benchmark") or c.get("name", "").casefold().startswith("chess.com"):
        return None
    trend = trends.get("channels", {}).get(cid, {})
    deltas = trend.get("deltas") or {}
    vals = {}
    for d in (7, 30):
        delta = deltas.get(str(d)) or {}
        vals[str(d)] = {
            "views": count_delta(delta.get("views")),
            "subs": count_delta(delta.get("subs")),
            "asOf": iso_date(delta.get("latestDate")),
            "from": iso_date(delta.get("baseDate")),
            "source": "YouTube Data API v3" if isinstance(delta.get("views"), int) else None,
        }
        if vals[str(d)]["views"] is None:
            historical_date = iso_date(c.get("growthAsOf"))
            historical_value = count_delta(c.get(f"v{d}"))
            latest_date = iso_date(trends.get("capturedAt"))
            if historical_value is not None and historical_date and latest_date:
                age = (date.fromisoformat(latest_date) - date.fromisoformat(historical_date)).days
                if 0 <= age <= 7:
                    vals[str(d)] = {
                        "views": historical_value,
                        "subs": count_delta(c.get(f"subs{d}")),
                        "asOf": historical_date,
                        "from": None,
                        "source": "vidIQ (historical measured counter delta)",
                    }
    return {
        "id": cid,
        "name": short(c.get("name"), 100),
        "url": safe_yt_url(c.get("url")) or f"https://www.youtube.com/channel/{cid}",
        "category": short(c.get("category"), 50),
        "subscribers": number(trend.get("subs")) if number(trend.get("subs")) is not None else number(c.get("subs")),
        "viewsLifetime": number(trend.get("views")) if number(trend.get("views")) is not None else number(c.get("views")),
        "growth": vals,
        "market": market,
    }

def export_signal(x):
    if not isinstance(x, dict):
        return None
    url = safe_yt_url(x.get("url"))
    if not url:
        return None
    return {
        "id": short(x.get("id"), 90),
        "creator": short(x.get("creator"), 90),
        "title": short(x.get("title"), 180),
        "signal": short(x.get("signal"), 30),
        "status": short(x.get("status"), 30),
        "ratio": number(x.get("ratio")),
        "sourceDate": iso_date(x.get("sourceDate")),
        "url": url,
    }

def export_topic(x, market):
    if not isinstance(x, dict):
        return None
    return {
        "id": short(x.get("id"), 90),
        "label": short(x.get("labelEs") if market == "es" else x.get("labelEn"), 110),
        "creators": number(x.get("creatorCount")),
        "videos": number(x.get("videoCount")),
        "topRatio": number(x.get("topRatio")),
        "confidence": short(x.get("confidence"), 45),
    }

def export_market(root, market):
    folder = root if market == "es" else root / "markets" / "en"
    roster = load(folder / "datos_dashboard.json")
    trends = load(folder / "data" / "youtube_trends.json")
    feed = load(folder / "intelligence-feed.json")
    if feed.get("market") != market:
        raise ValueError(f"Incorrect market in feed: {market}")
    creators = [x for c in roster.get("creators", [])
                if (x := export_creator(c, trends, market)) is not None]
    if not creators or len(creators) > MAX_CREATORS:
        raise ValueError(f"Suspicious creator count for {market}: {len(creators)}")
    signals, seen = [], set()
    for x in [*feed.get("top3", []), *feed.get("newAlerts", [])]:
        row = export_signal(x)
        if row is not None and row["id"] not in seen:
            seen.add(row["id"])
            signals.append(row)
    topics = [y for x in feed.get("topics", [])
              if (y := export_topic(x, market)) is not None]
    as_of = iso_date(feed.get("asOf"))
    captured = iso_date(trends.get("capturedAt"))
    if not as_of or not captured:
        raise ValueError(f"Missing observed capture dates: {market}")
    return {
        "market": market,
        "asOf": as_of,
        "channelAsOf": captured,
        "trackedCreators": len(creators),
        "creators": creators,
        "signals": signals[:MAX_ALERTS],
        "topics": topics[:MAX_TOPICS],
        "quality": {
            "snapshotCount": number((feed.get("dataQuality") or {}).get("snapshotCount")),
            "ratedVideos": number((feed.get("dataQuality") or {}).get("ratedVideos")),
            "staleDays": number((feed.get("dataQuality") or {}).get("staleDays")),
        },
        "sources": {
            "channels": "YouTube Data API v3 / explicitly dated vidIQ history",
            "signals": "Dated YouTube public video counters; age-matched peers",
            "scope": "YouTube only; no private Meta/TikTok Insights or Chess.com conversion data",
        },
    }

def build(root: Path):
    return {
        "schema": SCHEMA,
        "product": "Chess Creator Intelligence · GNS Window",
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "markets": {market: export_market(root, market) for market in ("es", "en")},
        "methodology": "Public dated metrics only. Missing data is null, not zero. Separate market cohorts. No conversion or ROI claims.",
    }

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "snapshot.json")
    args = parser.parse_args()
    obj = build(args.root)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"GNS snapshot ready: {args.out} ({args.out.stat().st_size:,} bytes), "
          f"ES {obj['markets']['es']['trackedCreators']}, EN {obj['markets']['en']['trackedCreators']} creators")

if __name__ == "__main__":
    main()
