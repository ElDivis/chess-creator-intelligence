"""Isolated English-market YouTube Data API capture.

The English pilot never reads, overwrites or ranks Spanish channel histories.
Uses inexpensive uploads playlists (not search.list) plus videos.list;
publishes no guessed 7/30-day growth or unobserved engagement.
"""
from __future__ import annotations
import json
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent))
ROSTER = ROOT / "en" / "roster.json"
DATA = ROOT / "en" / "data"
API = "https://www.googleapis.com/youtube/v3/"
WINDOW_DAYS = 65  # 30d score needs two adjacent 30-day windows
MAX_UPLOAD_PAGES = 15  # up to 750 uploads in 65d; high-volume channels no longer truncate at 250
ID_RE = re.compile(r"^UC[A-Za-z0-9_-]{22}$")
VIDEO_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
DURATION_RE = re.compile(r"^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$")


def read(path: Path, fallback):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else fallback


def save(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(path)


def request(endpoint, token, **params):
    params["key"] = token
    url = API + endpoint + "?" + urlencode(params)
    try:
        with urlopen(Request(url, headers={"User-Agent": "ChessCreatorIntelligence-MultiMarket/1.0"}), timeout=40) as response:
            result = json.load(response)
    except HTTPError as exc:
        raise RuntimeError(f"YouTube {endpoint}: HTTP {exc.code}") from None
    except (URLError, TimeoutError):
        raise RuntimeError(f"YouTube {endpoint}: connection unavailable") from None
    if "error" in result:
        raise RuntimeError(f"YouTube {endpoint}: API error")
    return result


def number(value):
    if value is None:
        return None
    try:
        parsed = int(value)
        return parsed if parsed >= 0 else None
    except (ValueError, TypeError):
        return None


def duration(value):
    match = DURATION_RE.fullmatch(value or "")
    if not match:
        return None
    d, h, m, s = (int(v or 0) for v in match.groups())
    return d * 86400 + h * 3600 + m * 60 + s


def archive(folder, snapshot):
    file = DATA / folder / (snapshot["date"][:7] + ".json")
    previous = read(file, {"month": snapshot["date"][:7], "snapshots": []})
    dates = {row["date"]: row for row in previous.get("snapshots", []) if row.get("date")}
    dates[snapshot["date"]] = snapshot
    save(file, {"month": snapshot["date"][:7], "snapshots": [dates[day] for day in sorted(dates)]})


def all_snapshots(folder):
    seen = {}
    for path in sorted((DATA / folder).glob("????-??.json")):
        for row in read(path, {}).get("snapshots", []):
            if row.get("date"):
                seen[row["date"]] = row
    return [seen[k] for k in sorted(seen)]


def uploads(playlist, token, until):
    found = {}
    next_page = None
    partial = False
    for _ in range(MAX_UPLOAD_PAGES):
        params = {"part": "contentDetails", "playlistId": playlist, "maxResults": 50}
        if next_page:
            params["pageToken"] = next_page
        data = request("playlistItems", token, **params)
        too_old = False
        for entry in data.get("items", []):
            detail = entry.get("contentDetails", {})
            vid = detail.get("videoId")
            published = (detail.get("videoPublishedAt") or "")[:10]
            if published and published < until:
                too_old = True
            if VIDEO_RE.fullmatch(vid or "") and published and published >= until:
                found[vid] = published
        next_page = data.get("nextPageToken")
        if not next_page or too_old:
            return found, False
    partial = bool(next_page)
    return found, partial


def fetch_media(channel, playlist, token, cutoff):
    if not playlist:
        return {"id": channel, "partial": True, "videos": []}
    items, partial = uploads(playlist, token, cutoff)
    videos = []
    for off in range(0, len(items), 50):
        ids = list(items)[off:off + 50]
        result = request("videos", token, part="statistics,snippet,contentDetails,liveStreamingDetails",
                         id=",".join(ids), maxResults=50)
        by_id = {row.get("id"): row for row in result.get("items", [])}
        # Deleted/private videos cannot be assigned zero views.
        if len(by_id) < len(ids):
            partial = True
        for vid in ids:
            item = by_id.get(vid)
            if not item:
                continue
            sec = duration(item.get("contentDetails", {}).get("duration"))
            if sec is None:
                partial = True
                continue
            kind = ("live" if item.get("liveStreamingDetails") else
                    "long" if sec > 180 else "brief")
            stats = item.get("statistics", {})
            videos.append({
                "id": vid, "publishedAt": items[vid], "kind": kind,
                "views": number(stats.get("viewCount")),
                "likes": number(stats.get("likeCount")),
                "comments": number(stats.get("commentCount")),
                "title": str(item.get("snippet", {}).get("title") or "")[:240],
                "durationSeconds": sec,
                "thumbnailUrl": f"https://i.ytimg.com/vi/{vid}/mqdefault.jpg",
                "tags": [str(tag)[:60] for tag in (item.get("snippet", {}).get("tags") or [])[:12]
                         if isinstance(tag, str)],
            })
    return {"id": channel, "partial": partial, "videos": videos}


def collect(token, today=None):
    roster = read(ROSTER, {})
    creators = roster.get("channels", [])
    ids = [c["id"] for c in creators]
    if not ids or len(ids) > 50 or len(ids) != len(set(ids)) or any(not ID_RE.fullmatch(x) for x in ids):
        raise ValueError("English market roster has invalid or duplicate channel IDs")
    day = today or datetime.now(timezone.utc).date()
    result = request("channels", token, part="statistics,snippet,contentDetails",
                     id=",".join(ids), maxResults=50)
    indexed = {x["id"]: x for x in result.get("items", [])}
    if set(indexed) != set(ids):
        raise RuntimeError("English market incomplete channel capture; nothing overwritten")
    channels = []
    video_channels = []
    cutoff = (day - timedelta(days=WINDOW_DAYS)).isoformat()
    for c in creators:
        obj = indexed[c["id"]]
        stats, snippet = obj.get("statistics", {}), obj.get("snippet", {})
        thumb = snippet.get("thumbnails", {})
        avatar = next((thumb[k].get("url") for k in ("high", "medium", "default")
                       if thumb.get(k, {}).get("url")), None)
        channels.append({
            "id": c["id"], "title": snippet.get("title") or c["name"],
            "views": number(stats.get("viewCount")),
            "subs": number(stats.get("subscriberCount")),
            "videos": number(stats.get("videoCount")),
            "avatarUrl": avatar,
        })
        playlist = obj.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
        video_channels.append(fetch_media(c["id"], playlist, token, cutoff))
    stamp = day.isoformat()
    channel_snap = {"date": stamp, "source": "YouTube Data API v3", "channels": channels}
    video_snap = {"date": stamp, "source": "YouTube Data API v3 / uploads playlists",
                  "publicationWindowDays": WINDOW_DAYS,
                  "methodology": "Observed uploads within last 65 days; durations >180 s count as long; live excluded from scored samples. Incomplete pagination flagged partial.",
                  "channels": video_channels}
    archive("youtube_history", channel_snap)
    archive("youtube_video_history", video_snap)
    recent = [x for x in all_snapshots("youtube_history")
              if (day - date.fromisoformat(x["date"])).days <= 30]
    save(DATA / "api_rolling.json", recent)
    from registrar_youtube_historico import build_trends
    trends = build_trends(all_snapshots("youtube_history"))
    save(DATA / "youtube_trends.json", trends)
    print(f"English market: {len(channels)} official channels, {sum(len(x['videos']) for x in video_channels)} observed videos, {len(recent)} daily captures. Partial inventories: {sum(x['partial'] for x in video_channels)}.")
    return channel_snap, video_snap


def main():
    key = os.getenv("YOUTUBE_API_KEY", "").strip()
    if not key:
        print("English market: YouTube API key unavailable; keeping previous valid snapshots.")
        return 0
    try:
        collect(key)
    except (RuntimeError, ValueError) as exc:
        print(f"English market: {exc}. Existing historical snapshots preserved.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
