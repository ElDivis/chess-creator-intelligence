"""Captura pública diaria de Instagram Graph API. Nunca imprime ni persiste credenciales."""
import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "data" / "instagram_official.json"
GRAPH = "https://graph.facebook.com/v27.0"
IG_USER_ID = "17841400501150826"  # @eldivis, cuenta propia autorizada
TOKEN = os.getenv("META_ACCESS_TOKEN", "")
SOURCE = json.loads((ROOT / "data" / "instagram_snapshot.json").read_text(encoding="utf-8"))
PROFILES = SOURCE["profiles"]
MEDIA_FIELDS = "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count,view_count"
NOW = datetime.now(timezone.utc)
WINDOW_DAYS = min(90, max(7, int(os.getenv('INSTAGRAM_WINDOW_DAYS', '30'))))
CUTOFF = NOW - timedelta(days=WINDOW_DAYS)


class MetaRateLimited(Exception):
    """Meta quota reached; stop requests for the current run."""


def get(path, params):
    values = dict(params)
    values["access_token"] = TOKEN
    url = f"{GRAPH}/{path}?{urlencode(values)}"
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "ChessCreatorIntelligence/1.0"}), timeout=35) as response:
                return json.load(response)
        except HTTPError as exc:
            # Never print request URLs, query strings or raw Graph errors: they can contain tokens.
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            # Never print tokens, request URLs, or raw Meta messages.
            try:
                graph = json.load(exc).get("error", {})
                code = graph.get("code")
                subcode = graph.get("error_subcode")
            except (ValueError, TypeError, AttributeError):
                code = subcode = None
            if code in (4, 17, 32, 613, 80002):
                raise MetaRateLimited(f"Meta quota: Graph code={code}; subcode={subcode}") from None
            raise RuntimeError(f"Meta HTTP {exc.code}; Graph code={code}; subcode={subcode}") from None
        except (URLError, TimeoutError):
            if attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue
            raise RuntimeError("No se pudo conectar con Meta") from None


def normalize(item, profile):
    if item.get("media_product_type") != "REELS":
        return None
    url = item.get("permalink", "")
    timestamp = item.get("timestamp", "")
    if not url.startswith("https://www.instagram.com/") or not timestamp:
        return None
    shortcode = url.split("/reel/")[-1].split("/")[0]
    if not shortcode or "/reel/" not in url:
        return None
    return {
        "id": shortcode,
        "mediaId": str(item.get("id", "")),
        "handle": profile["handle"],
        "name": profile["name"],
        "url": url,
        "date": timestamp[:10],
        "timestamp": timestamp,
        "views": item.get("view_count"),
        "likes": item.get("like_count"),
        "comments": item.get("comments_count"),
        "durationSec": None,
        "caption": str(item.get("caption") or "")[:500],
        "pinned": False,
        "benchmark": profile["benchmark"],
        "source": "Meta Graph API",
    }


def normalize_post(item, profile):
    """Separate public feed media from Reels; do not invent photo views."""
    if item.get("media_product_type") == "REELS":
        return None
    media_type = item.get("media_type")
    if media_type not in ("IMAGE", "CAROUSEL_ALBUM", "VIDEO"):
        return None
    url = str(item.get("permalink") or "")
    timestamp = str(item.get("timestamp") or "")
    if not url.startswith("https://www.instagram.com/") or not timestamp:
        return None
    media_id = str(item.get("id") or "")
    if not media_id:
        return None
    return {
        "mediaId": media_id, "handle": profile["handle"], "name": profile["name"],
        "url": url, "date": timestamp[:10], "timestamp": timestamp,
        "mediaType": media_type,
        "views": item.get("view_count") if media_type == "VIDEO" else None,
        "likes": item.get("like_count"), "comments": item.get("comments_count"),
        "caption": str(item.get("caption") or "")[:500],
        "benchmark": profile["benchmark"], "source": "Meta Graph API",
        "metricScope": "public_content_counter",
    }


def discovery(profile):
    handle = profile["handle"]
    fields = (
        f"business_discovery.username({handle})"
        "{username,followers_count,media_count,"
        "media.limit(30){"+MEDIA_FIELDS+"}}"
    )
    payload = get(IG_USER_ID, {"fields": fields})
    business = payload.get("business_discovery") or {}
    if not business.get("username"):
        raise RuntimeError("Business Discovery no ha devuelto la cuenta")
    items = business.get("media", {}).get("data", [])
    # No se asume que 30 publicaciones cubran siempre 30 días. La API devuelve
    # un cursor para la continuación; se recuperan páginas adicionales si procede.
    after = (business.get("media", {}).get("paging", {}).get("cursors") or {}).get("after")
    pages = 1
    while after and len(items) < 540:
        oldest = min((i.get("timestamp", "9999") for i in items), default="9999")
        if oldest < CUTOFF.isoformat()[:10]:
            break
        paged_fields = (
            f"business_discovery.username({handle})"
            "{username,media.limit(30).after("+after+"){"+MEDIA_FIELDS+"}}"
        )
        extra = get(IG_USER_ID, {"fields": paged_fields}).get("business_discovery", {}).get("media", {})
        new = extra.get("data", [])
        if not new:
            break
        items.extend(new)
        after = (extra.get("paging", {}).get("cursors") or {}).get("after")
        pages += 1
        if pages >= 18:
            break
    return {
        "followers": business.get("followers_count"),
        "media_count": business.get("media_count"),
        "items": items,
        "completeWindow": not after or any(i.get("timestamp", "9999") < CUTOFF.isoformat()[:10] for i in items),
        "pages": pages,
    }


def own_account(profile):
    info = get(IG_USER_ID, {"fields": "username,followers_count,media_count"})
    rows = []
    after = None
    pages = 0
    while pages < 18:
        params = {"fields": MEDIA_FIELDS, "limit": 100}
        if after:
            params["after"] = after
        res = get(f"{IG_USER_ID}/media", params)
        chunk = res.get("data", [])
        rows.extend(chunk)
        pages += 1
        after = (res.get("paging", {}).get("cursors") or {}).get("after")
        if not after or not chunk or any(i.get("timestamp", "9999") < CUTOFF.isoformat()[:10] for i in chunk):
            break
    return {
        "followers": info.get("followers_count"),
        "media_count": info.get("media_count"),
        "items": rows,
        "completeWindow": not after or any(i.get("timestamp", "9999") < CUTOFF.isoformat()[:10] for i in rows),
        "pages": pages,
    }


def main():
    if not TOKEN:
        print("Instagram: META_ACCESS_TOKEN ausente. Conservando captura anterior, si existe.")
        return 1
    try:
        get(IG_USER_ID, {"fields": "id,username"})
    except Exception as exc:
        print(f"Instagram: token precheck failed ({exc}).")
        return 1
    previous = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else None
    previous_by_handle = {p["handle"]: p for p in (previous or {}).get("profiles", [])}
    previous_posts = {}
    for post in (previous or {}).get("posts", []):
        previous_posts.setdefault(post.get("handle"), []).append(post)
    previous_reels = {}
    for r in (previous or {}).get("reels", []):
        previous_reels.setdefault(r.get("handle"), []).append(r)
    profiles = []
    reels = []
    posts = []
    successes = 0
    rate_limited = False
    # Rotar el orden a diario para no dejar siempre las mismas cuentas al final.
    ordered_profiles = PROFILES[NOW.date().toordinal() % len(PROFILES):] + PROFILES[:NOW.date().toordinal() % len(PROFILES)]
    for p in ordered_profiles:
        try:
            if p["handle"] == "eldivis":
                try:
                    result = own_account(p)
                except RuntimeError as own_error:
                    # Fallback público bajo el mismo token; sin inventar métricas privadas.
                    print(f"Instagram @eldivis: ruta propia no disponible ({own_error}); probando Business Discovery.")
                    try:
                        result = discovery(p)
                        result["accessMode"] = "business_discovery_fallback"
                    except RuntimeError as discovery_error:
                        print(f"Instagram @eldivis: Business Discovery rechazado ({discovery_error}).")
                        for label, endpoint, params in (
                            ("self_username", IG_USER_ID, {"fields": "username"}),
                            ("self_followers", IG_USER_ID, {"fields": "followers_count"}),
                            ("self_media_count", IG_USER_ID, {"fields": "media_count"}),
                            ("self_media_edge", f"{IG_USER_ID}/media", {"fields": "id,media_type,timestamp", "limit": 1}),
                        ):
                            try:
                                get(endpoint, params)
                                print(f"Instagram @eldivis: diagnóstico {label}=OK")
                            except RuntimeError as detail:
                                print(f"Instagram @eldivis: diagnóstico {label}={detail}")
                        raise own_error
            else:
                result = discovery(p)
            records = [normalize(i, p) for i in result["items"]]
            records = [r for r in records if r and r["date"] >= CUTOFF.date().isoformat()]
            unique = {r["id"]: r for r in records}
            new_posts = [normalize_post(i, p) for i in result["items"]]
            new_posts = [item for item in new_posts if item and item["date"] >= CUTOFF.date().isoformat()]
            unique_posts = {item["mediaId"]: item for item in new_posts}
            oldp = previous_by_handle.get(p["handle"]) or {}
            profile = dict(p)
            profile.update({
                "followers": result["followers"],
                "followersApprox": result["followers"] or oldp.get("followers") or p["followersApprox"],
                "mediaCount": result["media_count"],
                "observedReels": len(unique),
                "observedPosts": len(unique_posts),
                "completeWindow": result["completeWindow"],
                "windowDays": WINDOW_DAYS,
                "stale": False,
                "accessMode": result.get("accessMode", "own_media" if p["handle"] == "eldivis" else "business_discovery"),
            })
            profiles.append(profile)
            reels.extend(unique.values())
            posts.extend(unique_posts.values())
            successes += 1
            print(f"Instagram @{p['handle']}: {len(unique)} reels, {len(unique_posts)} publicaciones de feed en {WINDOW_DAYS}d; {result['pages']} páginas.")
        except MetaRateLimited as exc:
            print(f"Instagram: límite de Meta alcanzado ({exc}). Parando consultas.")
            rate_limited = True
            break
        except Exception as exc:
            # Limitar a códigos internos: no imprimir URL ni mensajes de Meta.
            print(f"Instagram @{p['handle']}: consulta no disponible ({str(exc)[:80]}).")
            old = dict(previous_by_handle.get(p["handle"]) or p)
            old["stale"] = True
            old["completeWindow"] = False
            old["windowDays"] = WINDOW_DAYS
            old["observedReels"] = len(previous_reels.get(p["handle"], []))
            old["observedPosts"] = len(previous_posts.get(p["handle"], []))
            profiles.append(old)
            reels.extend(r for r in previous_reels.get(p["handle"], []) if r.get("date", "") >= CUTOFF.date().isoformat())
            posts.extend(r for r in previous_posts.get(p["handle"], []) if r.get("date", "") >= CUTOFF.date().isoformat())
    if rate_limited:
        # Recuperar la captura anterior, si existe, para las cuentas no consultadas.
        # Nunca confundir el dato anterior con una lectura fresca.
        included = {p["handle"] for p in profiles}
        for p in PROFILES:
            if p["handle"] in included:
                continue
            old = dict(previous_by_handle.get(p["handle"]) or p)
            old["stale"] = True
            old["completeWindow"] = False
            old["windowDays"] = WINDOW_DAYS
            old["observedReels"] = len(previous_reels.get(p["handle"], []))
            profiles.append(old)
            reels.extend(r for r in previous_reels.get(p["handle"], []) if r.get("date", "") >= CUTOFF.date().isoformat())
            posts.extend(r for r in previous_posts.get(p["handle"], []) if r.get("date", "") >= CUTOFF.date().isoformat())
        print(f"Instagram: cuota agotada; conservando {successes} cuentas frescas y marcando el resto como stale.")
    if successes == 0:
        print("Instagram: sin consultas válidas. No se reemplaza el archivo de datos.")
        return 1
    out = {
        "capturedAt": NOW.date().isoformat(),
        "capturedAtUTC": NOW.isoformat(),
        "source": "Meta Graph API v27.0 (Business Discovery y cuenta propia)",
        "refresh": "daily",
        "windowDays": WINDOW_DAYS,
        "successfulProfiles": successes,
        "failedProfiles": len(PROFILES) - successes,
        "rateLimited": rate_limited,
        "captureStatus": "partial" if rate_limited or successes < len(PROFILES) else "complete",
        "methodology": f"Reels publicados en los últimos {WINDOW_DAYS} días por cuentas profesionales accesibles vía Meta. Reproducciones acumuladas hasta la captura, no reproducciones conseguidas en el período. Algunos creadores pueden tener muestra incompleta; consulte completeWindow y stale. No mezclar con vidIQ.",
        "profiles": profiles,
        "reels": reels,
        "posts": posts,
        "postMethodology": "Posts IMAGE, CAROUSEL_ALBUM and non-Reels VIDEO are tracked separately from Reels. Image and carousel views are unavailable (null), not zero. Story insights require authorized owner access.",
    }
    OUT.parent.mkdir(exist_ok=True, parents=True)
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(OUT)
    print(f"Instagram Meta: {successes}/{len(PROFILES)} cuentas verificadas, {len(reels)} Reels, {len(posts)} posts; sin credenciales en archivos.")
    return 2 if rate_limited else 0


if __name__ == "__main__":
    sys.exit(main())
