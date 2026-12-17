"""Capture owner-only Instagram Insights, never export them to the public dashboard.

This script writes a short-lived JSON file ONLY for encrypted upload into
the admin-authenticated Cloudflare KV endpoint. It does not persist to GitHub.
Supports Facebook Login (graph.facebook.com) and optional Instagram Login
(graph.instagram.com with META_OWN_IG_TOKEN + META_OWN_IG_USER_ID).
"""
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

NOW = datetime.now(timezone.utc)
DAY = NOW.date().isoformat()
OUTPUT = Path(os.getenv("META_OWN_INSIGHTS_FILE", "/tmp/cci-meta-insights.json"))
IG_TOKEN = os.getenv("META_OWN_IG_TOKEN", "").strip()
FACEBOOK_TOKEN = os.getenv("META_ACCESS_TOKEN", "").strip()
TOKEN = IG_TOKEN or FACEBOOK_TOKEN
IG_ID = os.getenv("META_OWN_IG_USER_ID") or "17841400501150826"
BASE = "https://graph.instagram.com/v27.0" if IG_TOKEN else "https://graph.facebook.com/v27.0"
METRICS = ("reach", "views", "accounts_engaged", "total_interactions", "shares", "saves")
BLOCKED_CODES = {190, 200, 36104, 102}
PERMITTED_MEDIA_TYPES = {"REELS", "IMAGE", "CAROUSEL_ALBUM", "VIDEO"}

class GraphFailure(Exception):
    def __init__(self, code=None, status=None):
        super().__init__("Meta Graph request unavailable")
        self.code, self.status = code, status


def graph(path, params):
    url = f"{BASE}/{path}?{urlencode({**params, 'access_token': TOKEN})}"
    try:
        with urlopen(Request(url, headers={"User-Agent": "ChessCreatorIntelligence/1.0"}), timeout=25) as response:
            return json.load(response)
    except HTTPError as exc:
        try:
            body = json.load(exc)
            code = body.get("error", {}).get("code")
        except (ValueError, TypeError, AttributeError):
            code = None
        raise GraphFailure(code, exc.code) from None
    except (URLError, TimeoutError):
        raise GraphFailure(None, "network") from None


def simple_metric(payload):
    values = []
    for row in payload.get("data", []):
        for point in row.get("values", []):
            val = point.get("value")
            raw_day = str(point.get("end_time") or "")[:10]
            if isinstance(val, (int, float)) and not isinstance(val, bool) and val >= 0 and len(raw_day) == 10:
                values.append({"date": raw_day, "value": val})
        total = row.get("total_value", {}).get("value") if isinstance(row.get("total_value"), dict) else None
        if isinstance(total, (int, float)) and not isinstance(total, bool) and total >= 0:
            values.append({"date": DAY, "value": total})
    seen = {}
    for row in values:
        seen[row["date"]] = row
    return list(seen.values())[-8:]


def collect():
    data = {"date": DAY, "account": "eldivis",
            "source": "Instagram Login API" if IG_TOKEN else "Facebook Login Graph API",
            "status": "pending", "metrics": {}, "media": []}
    if not TOKEN or not IG_ID.isdigit():
        data["status"] = "missing_owner_token_or_user_id"
        return data
    start = (NOW.date() - timedelta(days=8)).isoformat()
    permitted = False
    for metric in METRICS:
        try:
            raw = graph(f"{IG_ID}/insights", {
                "metric": metric, "period": "day", "since": start, "until": DAY
            })
            points = simple_metric(raw)
            data["metrics"][metric] = {"status": "available" if points else "empty",
                                        "values": points}
            permitted = True
        except GraphFailure as exc:
            blocked = exc.code in BLOCKED_CODES or exc.status in (401, 403)
            data["metrics"][metric] = {"status": "permissions_required" if blocked
                                       else "unsupported_or_temporarily_unavailable",
                                       "values": []}
            if blocked and not permitted:
                data["status"] = "permissions_required"
                return data
    data["status"] = "available" if permitted else "unavailable"
    # Private owner-only media insights. A failed route never contaminates
    # public Business Discovery or modifies any creator's public metrics.
    try:
        result = graph(f"{IG_ID}/media", {
            "fields": "id,media_type,media_product_type,timestamp", "limit": 30
        })
        for row in result.get("data", [])[:30]:
            media_id = str(row.get("id") or "")
            media_type = str(row.get("media_product_type") or row.get("media_type") or "")
            if not media_id.isdigit() or media_type not in PERMITTED_MEDIA_TYPES:
                continue
            item = {"id": media_id, "date": str(row.get("timestamp") or "")[:10],
                    "mediaType": media_type, "saved": None, "shares": None, "views": None}
            try:
                stats = graph(media_id, {"fields": "saved_count,shares_count,total_views_count"})
                for field, key in (("saved_count", "saved"),("shares_count", "shares"),
                                   ("total_views_count", "views")):
                    value = stats.get(field)
                    if isinstance(value, int) and value >= 0:
                        item[key] = value
            except GraphFailure:
                pass
            data["media"].append(item)
    except GraphFailure:
        pass
    return data


def main():
    data = collect()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False),
                      encoding="utf-8")
    count = sum(m["status"] == "available" for m in data["metrics"].values())
    print(f"Meta owner Insights: status={data['status']}, metrics_available={count}, media_checked={len(data['media'])}; valores privados no impresos.")
    # Optional independent job after deployment. Never send public discovery media or log signed URLs.
    if os.getenv("GITHUB_REF") == "refs/heads/main" and os.getenv("GITHUB_ACTIONS") == "true" and os.getenv("TIKTOK_ADMIN_KEY") and TOKEN and IG_ID.isdigit():
        try:
            import runpy
            capture = runpy.run_path(str(Path(__file__).parent / 'partnerships' / 'capture.py'))
            capture['run'](graph, IG_ID)
        except Exception as exc:
            # Only the type and code location are safe. Network exceptions may contain a signed URL.
            frame = exc.__traceback__
            while frame.tb_next:
                frame = frame.tb_next
            where = Path(frame.tb_frame.f_code.co_filename).name
            print(f"::warning::Editorial capture unavailable ({type(exc).__name__} in {where} at {frame.tb_lineno}). Owner Insights export unchanged.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
