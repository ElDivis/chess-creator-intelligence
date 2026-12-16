"""Captura diaria de datos públicos de canales YouTube."""
import datetime as dt
import json
import os
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE = Path(__file__).resolve().parent
CREATORS = json.loads((BASE / "datos_dashboard.json").read_text(encoding="utf-8"))["creators"]
BY_ID = {c["id"]: c for c in CREATORS}
KEY = os.environ.get("YOUTUBE_API_KEY", "").strip()
if not KEY:
    raise SystemExit("Falta el secreto YOUTUBE_API_KEY.")
TODAY = dt.datetime.now(dt.timezone.utc).date()
query = urlencode({"part": "statistics,snippet", "id": ",".join(BY_ID), "maxResults": 50, "key": KEY})
try:
    with urlopen(Request("https://www.googleapis.com/youtube/v3/channels?" + query, headers={"User-Agent": "ChessCreatorIntelligence/1.0"}), timeout=30) as req:
        result = json.load(req)
except HTTPError as err:
    raise SystemExit(f"YouTube Data API: HTTP {err.code}. Revisa la clave y los permisos.") from None
except (URLError, TimeoutError) as err:
    raise SystemExit(f"No se pudo contactar con YouTube: {type(err).__name__}") from None

items = result.get("items", [])
if len(items) != len(BY_ID) or {x["id"] for x in items} != set(BY_ID):
    raise SystemExit(f"Respuesta incompleta: {len(items)}/{len(BY_ID)} canales. No se guardan datos parciales.")
rows = []
for obj in items:
    s = obj.get("statistics", {})
    snippet = obj.get("snippet", {})
    thumbnails = snippet.get("thumbnails", {})
    avatar = next((thumb.get("url") for key in ("high", "medium", "default")
                   if (thumb := thumbnails.get(key, {})).get("url")), None)
    rows.append({"id": obj["id"], "title": snippet.get("title") or BY_ID[obj["id"]]["name"],
                 "avatarUrl": avatar,
                 "views": int(s["viewCount"]) if s.get("viewCount") is not None else None,
                 "subs": int(s["subscriberCount"]) if s.get("subscriberCount") is not None else None,
                 "videos": int(s["videoCount"]) if s.get("videoCount") is not None else None})
rows.sort(key=lambda x: BY_ID[x["id"]]["name"].casefold())
path = BASE / "data" / "api_rolling.json"
path.parent.mkdir(exist_ok=True)
try:
    old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
except json.JSONDecodeError:
    raise SystemExit("Archivo de capturas corrupto: no se sobrescribe.")
old = [x for x in old if x.get("date") != TODAY.isoformat()
       and 0 <= (TODAY-dt.date.fromisoformat(x["date"])).days <= 30]
# Previous reports may contain creators removed from the current roster.
for snapshot in old:
    snapshot["channels"] = [c for c in snapshot.get("channels", []) if c.get("id") in BY_ID]
old.append({"date": TODAY.isoformat(), "source": "YouTube Data API v3", "channels": rows})
old.sort(key=lambda x: x["date"])
path.write_text(json.dumps(old, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Captura {TODAY.isoformat()}: {len(rows)} canales, {len(old)} días.")
