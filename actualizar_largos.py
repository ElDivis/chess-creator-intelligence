"""Actualiza el ranking diario de vídeos convencionales largos con YouTube Data API v3.

La API no expone de forma fiable si un vídeo es un Short. Se considera
«largo verificado por duración» únicamente contenido de más de 180 segundos;
se excluyen transmisiones que incluyen liveStreamingDetails. Los vídeos de
hasta 3 minutos se dejan fuera, aunque algunos sean vídeos normales.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
CREATORS = json.loads((ROOT / "datos_dashboard.json").read_text(encoding="utf-8"))["creators"]
CREATORS = [c for c in CREATORS if not c.get("benchmark")]
API_KEY = os.environ.get("YOUTUBE_API_KEY", "").strip()
if not API_KEY:
    sys.exit("Falta YOUTUBE_API_KEY")
TODAY = dt.datetime.now(dt.timezone.utc).date()
START = TODAY - dt.timedelta(days=30)
MAX_PAGES = 8  # hasta 400 subidas recientes/canal; si se alcanza, declarar parcial
BASE_URL = "https://www.googleapis.com/youtube/v3/"

def request(endpoint: str, **params: object) -> dict:
    params["key"] = API_KEY
    url = BASE_URL + endpoint + "?" + urlencode(params)
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "ChessCreatorIntelligence/1.0"}), timeout=35) as response:
                result = json.load(response)
            if "error" in result:
                raise RuntimeError(f"YouTube {endpoint}: {result['error']}")
            return result
        except HTTPError as exc:
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            raise RuntimeError(f"YouTube {endpoint}: HTTP {exc.code}") from exc
        except (URLError, TimeoutError) as exc:
            if attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            raise RuntimeError(f"YouTube {endpoint}: fallo de red") from exc
    raise RuntimeError("Solicitud no completada")

def groups(items: list, size: int = 50):
    for i in range(0, len(items), size):
        yield items[i:i + size]

def duration_seconds(value: str) -> int | None:
    m = re.fullmatch(r"P(?:([0-9]+)D)?T?(?:([0-9]+)H)?(?:([0-9]+)M)?(?:([0-9]+)S)?", value or "")
    if not m:
        return None
    d, h, mn, s = (int(v or 0) for v in m.groups())
    return d * 86400 + h * 3600 + mn * 60 + s

channel_ids = [c["id"] for c in CREATORS]
uploads = {}
for chunk in groups(channel_ids):
    response = request("channels", part="contentDetails", id=",".join(chunk), maxResults=50)
    for ch in response.get("items", []):
        uploads[ch["id"]] = ch["contentDetails"]["relatedPlaylists"]["uploads"]
if len(uploads) != len(channel_ids):
    sys.exit(f"Faltan listas de subidas: {len(uploads)}/{len(channel_ids)}")

found = {}
truncated = {}
for c in CREATORS:
    cid = c["id"]
    cursor = None
    collected = {}
    partial = False
    for page in range(MAX_PAGES):
        params = dict(part="contentDetails", playlistId=uploads[cid], maxResults=50)
        if cursor:
            params["pageToken"] = cursor
        response = request("playlistItems", **params)
        past_window = False
        for item in response.get("items", []):
            d = item.get("contentDetails") or {}
            published = (d.get("videoPublishedAt") or "")[:10]
            vid = d.get("videoId")
            if not published or not vid:
                continue
            if published < START.isoformat():
                past_window = True
                continue
            if published <= TODAY.isoformat():
                collected[vid] = published
        cursor = response.get("nextPageToken")
        if past_window or not cursor:
            break
        if page == MAX_PAGES - 1:
            partial = True
    found[cid] = collected
    truncated[cid] = partial

all_ids = list(dict.fromkeys(vid for group in found.values() for vid in group))
details = {}
for chunk in groups(all_ids):
    response = request("videos", part="contentDetails,statistics,snippet,liveStreamingDetails", id=",".join(chunk), maxResults=50)
    for video in response.get("items", []):
        details[video["id"]] = video

rows = []
for c in CREATORS:
    cid = c["id"]
    long_items = []
    excluded_short = 0
    excluded_live = 0
    excluded_unknown = 0
    for vid, published in found[cid].items():
        v = details.get(vid)
        if v is None:
            excluded_unknown += 1
            continue
        content = v.get("contentDetails") or {}
        snip = v.get("snippet") or {}
        if "liveStreamingDetails" in v or snip.get("liveBroadcastContent") in ("live", "upcoming"):
            excluded_live += 1
            continue
        duration = duration_seconds(content.get("duration", ""))
        if duration is None:
            excluded_unknown += 1
            continue
        if duration <= 180:
            excluded_short += 1
            continue
        views = v.get("statistics", {}).get("viewCount")
        if views is None:
            excluded_unknown += 1
            continue
        long_items.append({"id": vid, "publishedAt": published, "views": int(views)})
    views_total = sum(v["views"] for v in long_items)
    rows.append({
        "id": cid,
        "uploads": len(long_items),
        "views": views_total,
        "average": round(views_total / len(long_items)) if long_items else None,
        "partial": truncated[cid] or excluded_unknown > 0,
        "excludedUpTo3m": excluded_short,
        "excludedLive": excluded_live,
        "excludedUnknown": excluded_unknown,
        "videos": sorted(long_items, key=lambda x: x["views"], reverse=True)[:5]
    })
    print(f"{c['name']}: {len(long_items)} largos, {views_total} vistas" +
          (" (parcial)" if rows[-1]["partial"] else ""))

output = {
    "date": TODAY.isoformat(),
    "windowStart": START.isoformat(),
    "source": "YouTube Data API v3",
    "definition": "Vídeos subidos en los últimos 30 días con duración >180s, sin liveStreamingDetails. Vistas acumuladas de esos vídeos al corte; no vistas ganadas durante el periodo.",
    "maxPagesPerChannel": MAX_PAGES,
    "channels": rows
}
target = ROOT / "data" / "api_longform.json"
target.parent.mkdir(exist_ok=True)
target.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Ranking de largos de {len(rows)} creadores guardado en {target}.")


# Impact Ranking: conservar estadísticas por pieza de las subidas recientes.
# Métricas *acumuladas*: los incrementos se calculan solo desde dos capturas.
# <=180 s es un proxy "corto/posible Short", NO una clasificación oficial.
archive = ROOT / "data" / "youtube_video_history"
archive.mkdir(parents=True, exist_ok=True)
day_rows = []
for c in CREATORS:
    cid = c["id"]
    videos = []
    unresolved = 0
    for vid, published in found[cid].items():
        obj = details.get(vid)
        if not obj:
            unresolved += 1
            continue
        content, snippet, stats = (obj.get("contentDetails") or {},
                                   obj.get("snippet") or {},
                                   obj.get("statistics") or {})
        duration = duration_seconds(content.get("duration", ""))
        if "liveStreamingDetails" in obj or snippet.get("liveBroadcastContent") in ("live", "upcoming"):
            kind = "live"
        elif duration is None:
            kind = "unknown"
            unresolved += 1
        else:
            kind = "long" if duration > 180 else "brief"
        def nonnegative_int(key):
            raw = stats.get(key)
            try:
                value = int(raw) if raw is not None else None
                return value if value is not None and value >= 0 else None
            except (TypeError, ValueError):
                return None
        videos.append({
            "id": vid, "publishedAt": published, "kind": kind,
            "views": nonnegative_int("viewCount"),
            "likes": nonnegative_int("likeCount"),
            "comments": nonnegative_int("commentCount"),
            # Public metadata from the same videos.list response; no extra API calls.
            "title": str(snippet.get("title") or "")[:240],
            "durationSeconds": duration,
            "thumbnailUrl": "https://i.ytimg.com/vi/" + vid + "/mqdefault.jpg",
            "tags": [str(tag)[:60] for tag in (snippet.get("tags") or [])[:12]
                     if isinstance(tag, str)],
        })
    day_rows.append({
        "id": cid, "partial": bool(truncated[cid] or unresolved),
        "videos": videos,
    })
day_snapshot = {
    "date": TODAY.isoformat(), "source": "YouTube Data API v3",
    "publicationWindowDays": 30,
    "methodology": "Contadores de videos publicados en los ultimos 30 dias, capturados diariamente. No representan todo el trafico de un canal. Breve <=180s es proxy; live excluido del impacto.",
    "channels": day_rows,
}
month_file = archive / (TODAY.isoformat()[:7] + ".json")
if month_file.exists():
    month_doc = json.loads(month_file.read_text(encoding="utf-8"))
else:
    month_doc = {"month": TODAY.isoformat()[:7], "snapshots": []}
month_doc["snapshots"] = sorted(
    [x for x in month_doc.get("snapshots", []) if x.get("date") != TODAY.isoformat()] + [day_snapshot],
    key=lambda x: x["date"],
)
tmp = month_file.with_suffix(".tmp")
tmp.write_text(json.dumps(month_doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
tmp.replace(month_file)
print(f"Impact Ranking: captura por video guardada; {sum(len(x['videos']) for x in day_rows)} piezas, {len(day_rows)} canales.")
