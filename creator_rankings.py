"""Rankings auditables de YouTube, Instagram y coincidencias entre plataformas.

Dos niveles deliberadamente distintos:
- Alcance de canal YouTube: vistas ganadas por diferencias de contadores completos.
- Impacto (3:1, 75:25): exclusivamente vistas/interacciones ganadas en
  publicaciones observadas con dos capturas o posteriores a la captura base.
No extrapola esa muestra a toda la audiencia ni iguala reproducciones de plataformas.
"""
from __future__ import annotations
import json
import unicodedata
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WINDOWS = (7, 30)
KINDS = ("all", "long", "brief")
PRIOR_VIEWS = 5000
MIN_VIEWS = 1000
MIN_COVERAGE = 0.80
MIN_PEERS = 5
LONG_MULTIPLIER = 3


def read(path: Path, fallback):
    try:
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else fallback
    except (ValueError, OSError):
        return fallback


def n(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0 and value < float("inf")


def archive_snapshots(folder: str):
    records = {}
    for file in sorted((ROOT / "data" / folder).glob("????-??.json")):
        for snap in read(file, {}).get("snapshots", []):
            if isinstance(snap, dict) and isinstance(snap.get("date"), str):
                try:
                    date.fromisoformat(snap["date"])
                    records[snap["date"]] = snap
                except ValueError:
                    pass
    return [records[k] for k in sorted(records)]


def baseline(snaps, days):
    if not snaps:
        return None
    target = date.fromisoformat(snaps[-1]["date"]) - timedelta(days=days)
    valid = [s for s in snaps[:-1] if 0 <= (target - date.fromisoformat(s["date"])).days <= 2]
    return max(valid, key=lambda s: s["date"]) if valid else None


def delta(current, previous, published, base_date):
    if not n(current):
        return None
    if previous is not None:
        return current - previous if n(previous) and current >= previous else None
    # Only a genuinely new publication can start at zero after the baseline.
    if isinstance(published, str) and published > base_date:
        return current
    return None


def metric_sample(latest_videos, old_videos, base_date, kind="all", weighted=False):
    """Return comparable views and interactions of observed publications only."""
    previous = {v.get("id"): v for v in old_videos if v.get("id")}
    total_views, weighted_views, interactions, denominator = 0, 0, 0, 0
    likes, comments, pieces, omitted = 0, 0, 0, 0
    for item in latest_videos:
        category = item.get("kind")
        if category not in ("long", "brief") or (kind != "all" and category != kind):
            continue
        previous_item = previous.get(item.get("id"))
        if previous_item and previous_item.get("kind") != category:
            omitted += 1
            continue
        base = previous_item or {}
        views = delta(item.get("views"), base.get("views"), item.get("publishedAt"), base_date)
        if views is None:
            omitted += 1
            continue
        pieces += 1
        factor = LONG_MULTIPLIER if category == "long" and weighted else 1
        total_views += views
        weighted_views += factor * views
        change_likes = delta(item.get("likes"), base.get("likes"), item.get("publishedAt"), base_date)
        change_comments = delta(item.get("comments"), base.get("comments"), item.get("publishedAt"), base_date)
        if change_likes is not None and change_comments is not None:
            likes += change_likes
            comments += change_comments
            interactions += factor * (change_likes + 3 * change_comments)
            denominator += factor * views
    coverage = denominator / weighted_views if weighted_views else None
    return {"views": total_views, "weightedViews": weighted_views,
            "likes": likes, "comments": comments, "interactions": interactions,
            "engagementDenominator": denominator, "engagementCoverage": coverage,
            "pieces": pieces, "omitted": omitted}


def score_rows(rows, key="weightedViews"):
    """Normalize reach and smoothed engagement within a SINGLE platform/cohort."""
    candidates = [r for r in rows if r["status"] == "ready" and n(r.get(key)) and n(r.get("interactions"))]
    # The rate is shrunk toward the observed pooled sample, not a fabricated 4%.
    pooled_views = sum(r["engagementDenominator"] for r in candidates)
    pooled_rate = sum(r["interactions"] for r in candidates) / pooled_views if pooled_views else 0
    for r in candidates:
        r["smoothedEngagement"] = (r["interactions"] + PRIOR_VIEWS * pooled_rate) / (r["engagementDenominator"] + PRIOR_VIEWS) * 100
        r["engagementRate"] = r["interactions"] / r["engagementDenominator"] * 100 if r["engagementDenominator"] else None
    if len(candidates) < MIN_PEERS:
        for r in candidates:
            r["status"] = "insufficient_peers"
        return
    def rank(values, v):
        return 100 * (sum(x < v for x in values) + sum(x == v for x in values) / 2) / len(values)
    reach_values = [r[key] for r in candidates]
    engagement_values = [r["smoothedEngagement"] for r in candidates]
    for r in candidates:
        r["reachPercentile"] = round(rank(reach_values, r[key]), 1)
        r["engagementPercentile"] = round(rank(engagement_values, r["smoothedEngagement"]), 1)
        r["impactScore"] = round(.75 * r["reachPercentile"] + .25 * r["engagementPercentile"], 1)
        r["peerCount"] = len(candidates)


def youtube_rankings(roster, video_snaps, youtube_trends, vid_meta):
    current = video_snaps[-1] if video_snaps else None
    trend_by_id = youtube_trends.get("channels") or {}
    result = {}
    for days in WINDOWS:
        old = baseline(video_snaps, days)
        latest_channels = {c["id"]: c for c in (current or {}).get("channels", [])}
        old_channels = {c["id"]: c for c in (old or {}).get("channels", [])}
        result[str(days)] = {}
        for kind in KINDS:
            rows = []
            for c in roster:
                if c.get("benchmark"):
                    continue
                current_row = latest_channels.get(c["id"])
                previous_row = old_channels.get(c["id"])
                record = {
                    "key": c["id"], "name": c["name"], "url": c.get("url"),
                    "category": c.get("category"), "format": kind,
                    "platform": "YouTube", "status": "pending_baseline",
                    "visibility": None, "visibilitySource": None,
                    "snapshotDate": (current or {}).get("date"),
                    "baseDate": (old or {}).get("date"),
                    "impactScore": None,
                    "note": "Subidas de 30 días observadas; pueden faltar visitas de vídeos antiguos.",
                }
                yt_delta = (trend_by_id.get(c["id"], {}).get("deltas") or {}).get(str(days))
                if kind == "all":
                    if yt_delta and n(yt_delta.get("views")):
                        record["visibility"] = yt_delta["views"]
                        record["visibilitySource"] = "youtube_channel_delta"
                        record["visibilityDate"] = yt_delta.get("latestDate")
                    elif n(c.get("v7" if days == 7 else "v30")):
                        record["previewViews"] = c["v7" if days == 7 else "v30"]
                        record["previewSource"] = "vidIQ historical channel delta"
                        record["previewDate"] = vid_meta.get("growthAsOf")
                if old and current_row and previous_row:
                    sampled = metric_sample(current_row.get("videos", []), previous_row.get("videos", []),
                                            old["date"], kind, weighted=(kind == "all"))
                    record.update(sampled)
                    if kind != "all":
                        record["visibility"] = sampled["views"]
                        record["visibilitySource"] = "youtube_sampled_video_delta"
                        record["visibilityDate"] = current["date"]
                    if current_row.get("partial") or previous_row.get("partial"):
                        record["status"] = "partial"
                    elif sampled["weightedViews"] < MIN_VIEWS:
                        record["status"] = "small_sample"
                    elif sampled["engagementCoverage"] is None or sampled["engagementCoverage"] < MIN_COVERAGE:
                        record["status"] = "incomplete_engagement"
                    else:
                        record["status"] = "ready"
                rows.append(record)
            score_rows(rows)
            result[str(days)][kind] = rows
    return result


def instagram_rankings(ig_snaps, source, profiles_meta):
    latest = ig_snaps[-1] if ig_snaps else None
    source_profiles = {p.get("handle"): p for p in source.get("profiles", [])}
    latest_reels = (latest or {}).get("reels", {})
    result = {}
    for days in WINDOWS:
        base = baseline(ig_snaps, days)
        old_reels = (base or {}).get("reels", {})
        rows = []
        for profile in profiles_meta:
            if profile.get("benchmark"):
                continue
            handle = profile.get("handle")
            cur_profile = (latest or {}).get("profiles", {}).get(handle)
            src_profile = source_profiles.get(handle, {})
            record = {
                "key": handle, "name": profile.get("name") or handle,
                "url": profile.get("url"), "platform": "Instagram",
                "snapshotDate": (latest or {}).get("date"), "baseDate": (base or {}).get("date"),
                "visibility": None, "impactScore": None,
                "status": "pending_baseline", "note": "Reels con capturas comparables; no representa todo el alcance del perfil.",
            }
            # Optional provisional discovery ranking: current lifetime views on reels
            # published within the requested window. NEVER call these gained views.
            if source.get("capturedAt") and not src_profile.get("stale"):
                since = date.fromisoformat(source["capturedAt"]) - timedelta(days=days)
                recent = [r for r in source.get("reels", [])
                          if r.get("handle") == handle and
                          r.get("date") and r["date"] >= since.isoformat() and n(r.get("views"))]
                if recent:
                    record["previewViews"] = sum(r["views"] for r in recent)
                    record["previewSource"] = "instagram_new_reels_lifetime"
                    record["previewDate"] = source.get("capturedAt")
                    record["previewCount"] = len(recent)
            if base and cur_profile and not src_profile.get("stale"):
                now = []
                old = []
                for vid, reel in latest_reels.items():
                    if reel.get("handle") == handle:
                        now.append({"id": vid, "kind": "brief", "publishedAt": reel.get("published"),
                                    "views": reel.get("views"), "likes": reel.get("likes"),
                                    "comments": reel.get("comments")})
                for vid, reel in old_reels.items():
                    if reel.get("handle") == handle:
                        old.append({"id": vid, "kind": "brief", "publishedAt": reel.get("published"),
                                    "views": reel.get("views"), "likes": reel.get("likes"),
                                    "comments": reel.get("comments")})
                sample = metric_sample(now, old, base["date"], weighted=False)
                record.update(sample)
                record["visibility"] = sample["views"]
                record["visibilitySource"] = "instagram_sampled_reels_delta"
                record["visibilityDate"] = latest["date"]
                if not cur_profile.get("completeWindow"):
                    record["status"] = "partial"
                elif sample["weightedViews"] < MIN_VIEWS:
                    record["status"] = "small_sample"
                elif sample["engagementCoverage"] is None or sample["engagementCoverage"] < MIN_COVERAGE:
                    record["status"] = "incomplete_engagement"
                else:
                    record["status"] = "ready"
            rows.append(record)
        score_rows(rows)
        result[str(days)] = rows
    return result


def name_key(name):
    return "".join(x for x in unicodedata.normalize("NFKD", name.lower()) if x.isalnum())


ALIASES = {"cartonmaster": "cartonmojado"}


def combined_rankings(youtube, instagram):
    results = {}
    for days in WINDOWS:
        yt = youtube[str(days)]["all"]
        ig = {name_key(r["name"]): r for r in instagram[str(days)]}
        rows = []
        for creator in yt:
            match = ig.get(ALIASES.get(name_key(creator["name"]), name_key(creator["name"])))
            if match is None:
                continue
            try:
                aligned = abs((date.fromisoformat(creator["snapshotDate"]) -
                               date.fromisoformat(match["snapshotDate"])).days) <= 1
            except (KeyError, TypeError, ValueError):
                aligned = False
            ready = (aligned and creator.get("impactScore") is not None
                     and match.get("impactScore") is not None)
            rows.append({
                "key": creator["key"], "name": creator["name"],
                "url": creator.get("url"), "instagramUrl": match.get("url"),
                "youtubeImpact": creator.get("impactScore"), "instagramImpact": match.get("impactScore"),
                "impactScore": round((creator["impactScore"] + match["impactScore"]) / 2, 1) if ready else None,
                "status": "ready" if ready else "pending_platform_coverage",
                "note": "Media 50:50 de scores normalizados dentro de cada plataforma; exige ambas plataformas con capturas finales separadas como máximo un día.",
            })
        results[str(days)] = rows
    return results


def build_payload():
    data = read(ROOT / "datos_dashboard.json", {"creators": [], "meta": {}})
    youtube_trends = read(ROOT / "data/youtube_trends.json", {})
    ig_current = read(ROOT / "data/instagram_official.json", {})
    if not ig_current:
        ig_current = read(ROOT / "data/instagram_snapshot.json", {})
    ig_profiles = read(ROOT / "data/instagram_snapshot.json", {}).get("profiles", [])
    ys = archive_snapshots("youtube_video_history")
    ins = archive_snapshots("instagram_history")
    yt = youtube_rankings(data.get("creators", []), ys, youtube_trends, data.get("meta", {}))
    ig = instagram_rankings(ins, ig_current, ig_profiles)
    from creator_rating import build_ratings
    ratings = build_ratings(data.get("creators", []), ig_profiles)
    from vidiq_provisional import build_previews
    vidIQ = build_previews(data.get("creators", []))
    return {  
        "vidiqPreview": vidIQ,
        "rating4": ratings,
        "generatedAt": date.today().isoformat(),
        "configuration": {"longWeight": 3, "briefWeight": 1, "commentWeight": 3,
                          "reachWeight": .75, "engagementWeight": .25,
                          "minimumViews": MIN_VIEWS, "minimumEngagementCoverage": MIN_COVERAGE,
                          "minimumPeers": MIN_PEERS, "smoothingPriorViews": PRIOR_VIEWS},
        "sources": {"youtubeChannel": youtube_trends.get("capturedAt"),
                    "youtubeVideos": ys[-1]["date"] if ys else None,
                    "instagramReels": ins[-1]["date"] if ins else None,
                    "instagramOfficial": ig_current.get("capturedAt"),
                    "historicalVidIQ": data.get("meta", {}).get("growthAsOf")},
        "youtube": yt, "instagram": ig, "combined": combined_rankings(yt, ig),
        "method": "Impacto = 75 % percentil de alcance ponderado (largo x3, breve x1) + 25 % percentil de engagement estabilizado; comentario x3. Solo piezas con incrementos reales comparables y n>=5 creadores. YouTube videos breves <=180s son un proxy NO garantizado de Shorts. Global exige ambos scores y promedia 50:50. Los videos anteriores a la muestra pueden no estar representados.",
    }


if __name__ == "__main__":
    report = build_payload()
    for platform in ("youtube", "instagram", "combined"):
        for days in WINDOWS:
            rows = report[platform][str(days)]
            if platform == "youtube":
                rows = rows["all"]
            print(f"{platform} {days}d: {sum(r.get('impactScore') is not None for r in rows)} scores válidos / {len(rows)} perfiles")
