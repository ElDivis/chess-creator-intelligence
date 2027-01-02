"""Public counters for official channels, plus the latest rolling video sample."""
import os
from datetime import datetime, timezone, timedelta
from pathlib import Path

from markets.collect_en import read, save, request, fetch_media, number, ID_RE

ROOT = Path(__file__).resolve().parents[1]


def collect(token, day, root=ROOT):
    folder = root / "data/official"
    path = folder / "channels.json"
    records = read(path, {})
    roster = read(root / "reports/annual-channels.json", [])
    used = set()
    for code, role, name, key, *known in roster:
        previous = records.get(key, {})
        pinned = known[0] if known else previous.get("id")
        query = {"id": pinned or key} if pinned or key.startswith("UC") else {"forHandle": key}
        try:
            matches = request("channels", token, part="statistics,contentDetails,snippet", **query).get("items", [])
            if len(matches) != 1:
                raise ValueError("unresolved")
            channel = matches[0]
            cid = channel["id"]
            if not ID_RE.fullmatch(cid) or cid in used or cid != query.get("id", cid):
                raise ValueError("invalid or duplicate ID")
            used.add(cid)
            stats = channel["statistics"]
            counters = {"views": number(stats.get("viewCount")), "videos": number(stats.get("videoCount")),
                        "subs": None if stats.get("hiddenSubscriberCount") else number(stats.get("subscriberCount"))}
            if counters["views"] is None:
                raise ValueError("missing views")
            history = previous.get("history", {}) if previous.get("id") == cid else {}
            history[day.isoformat()] = counters
            row = {"id": cid, "history": history, "title": channel["snippet"]["title"]}
            records[key] = row
            if known:  # Existing English and Spanish collectors already store their videos.
                continue
            if previous.get("id") == cid:
                row.update({field: previous[field] for field in ("snapshot","posts","partial") if field in previous})
            playlist = channel["contentDetails"]["relatedPlaylists"]["uploads"]
            capture = fetch_media(cid, playlist, token, (day - timedelta(days=30)).isoformat())
            row.update(snapshot=day.isoformat(), partial=capture["partial"], posts=[
                {field: video[field] for field in ("id","publishedAt","views","kind","title")}
                for video in capture["videos"]])
        except (RuntimeError, ValueError, KeyError) as error:
            print(f"::warning::{code} {role} · {name} · {error}")
    if records:
        save(path, records)


if __name__ == "__main__":
    collect(os.environ["YOUTUBE_API_KEY"], datetime.now(timezone.utc).date())
