"""Captura pública de Twitch Helix: emisiones en español de Chess y clips recientes.
Usa únicamente credenciales de aplicación. No imprime secretos.
"""
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "data" / "twitch_official.json"
CLIENT_ID = os.getenv("TWITCH_CLIENT_ID", "")
CLIENT_SECRET = os.getenv("TWITCH_CLIENT_SECRET", "")
NOW = datetime.now(timezone.utc)
LOOKBACK = NOW - timedelta(days=30)
MAX_DISCOVERY = 100
MAX_CLIP_CHANNELS = 20

def request(url, params=None, headers=None, method="GET", data=None):
    if params:
        url += "?" + urlencode(params, doseq=True)
    try:
        with urlopen(Request(url, data=data, headers=headers or {}, method=method), timeout=30) as res:
            return json.load(res)
    except HTTPError as exc:
        raise RuntimeError("Twitch HTTP " + str(exc.code)) from None
    except (URLError, TimeoutError):
        raise RuntimeError("Twitch network failure") from None

def chunks(items, n):
    for i in range(0, len(items), n):
        yield items[i:i+n]

def main():
    if not CLIENT_ID or not CLIENT_SECRET:
        print("Twitch: faltan los dos secretos; se conserva la captura anterior.")
        return 1
    token = request(
        "https://id.twitch.tv/oauth2/token",
        method="POST",
        data=urlencode({"client_id": CLIENT_ID, "client_secret": CLIENT_SECRET,
                        "grant_type": "client_credentials"}).encode("utf-8")
    )["access_token"]
    headers = {"Client-Id": CLIENT_ID, "Authorization": "Bearer " + token}
    def helix(endpoint, params):
        return request("https://api.twitch.tv/helix/" + endpoint, params, headers)
    games = helix("games", {"name": "Chess"}).get("data", [])
    chess = next((g for g in games if g.get("name", "").lower() == "chess"), None)
    if not chess:
        raise RuntimeError("Categoría Chess no encontrada")
    game_id = chess["id"]
    live = helix("streams", {"game_id": game_id, "language": "es", "first": MAX_DISCOVERY}).get("data", [])
    config = ROOT / "data" / "twitch_creators.json"
    handles = []
    if config.exists():
        raw = json.loads(config.read_text(encoding="utf-8"))
        handles = [str(x).lower().strip().lstrip("@") for x in raw.get("handles", []) if str(x).strip()]
    users = {}
    for batch in chunks(sorted(set(handles + [x["user_login"] for x in live])), 100):
        if batch:
            for u in helix("users", {"login": batch}).get("data", []):
                users[u["id"]] = {"id": u["id"], "login": u["login"],
                                   "name": u["display_name"], "url": "https://www.twitch.tv/" + u["login"]}
    streams = [{
        "id": x["id"], "userId": x["user_id"], "login": x["user_login"],
        "name": x["user_name"], "title": x.get("title", ""),
        "viewers": x["viewer_count"], "startedAt": x["started_at"],
        "language": x.get("language"), "url": "https://www.twitch.tv/" + x["user_login"],
        "thumbnail": x.get("thumbnail_url", "").replace("{width}", "320").replace("{height}", "180"),
    } for x in live]
    # Clips de los creadores en directo más populares + los perfiles configurados.
    ranked = sorted(streams, key=lambda s: s["viewers"], reverse=True)
    selected = list(dict.fromkeys([x["userId"] for x in ranked] +
                                  [u["id"] for u in users.values() if u["login"] in handles]))[:MAX_CLIP_CHANNELS]
    clips = []
    for uid in selected:
        response = helix("clips", {
            "broadcaster_id": uid, "started_at": LOOKBACK.isoformat().replace("+00:00", "Z"),
            "ended_at": NOW.isoformat().replace("+00:00", "Z"), "first": 100
        })
        for c in response.get("data", []):
            clips.append({"id": c["id"], "broadcasterId": uid,
                          "broadcaster": c.get("broadcaster_name"),
                          "title": c.get("title", ""), "url": c["url"],
                          "views": c["view_count"], "createdAt": c["created_at"],
                          "duration": c.get("duration")})
    out = {
        "capturedAt": NOW.isoformat().replace("+00:00", "Z"),
        "source": "Twitch Helix API",
        "category": "Chess", "language": "es",
        "discoveredLive": len(streams), "configuredHandles": len(handles),
        "clipChannelsQueried": len(selected),
        "streamCoverage": "instantánea de emisiones en español en la categoría Chess; no promedio mensual",
        "clipCoverage": "top 100 clips por canal consultado, ordenados por vistas; muestra parcial cuando hay más de 100",
        "users": list(users.values()), "streams": streams,
        "clips": sorted(clips, key=lambda x: x["views"], reverse=True)
    }
    OUT.parent.mkdir(exist_ok=True, parents=True)
    temp = OUT.with_suffix(".tmp")
    temp.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    temp.replace(OUT)
    print(f"Twitch: {len(streams)} directos ES de Chess; {len(selected)} canales consultados; {len(clips)} clips.")
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, KeyError, ValueError) as exc:
        print("Twitch: consulta fallida: " + str(exc)[:120])
        sys.exit(1)
