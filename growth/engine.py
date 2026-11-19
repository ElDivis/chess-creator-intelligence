"""Public-signal Growth Intelligence. No audience demographics or attributed signups."""
from __future__ import annotations

import re
import unicodedata
from datetime import date, timedelta
from intelligence.engine import recent_outliers

VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
STARTER = ("principiante", "desde cero", "aprender", "aprende", "primeros pasos",
           "como jugar", "reglas del ajedrez", "iniciacion", "nivel cero",
           "beginner", "learn chess", "how to play", "chess basics", "chess rules",
           "first chess game", "starting chess", "new to chess")
ACCESS = ("facil", "en 5 minutos", "en 10 minutos", "sin saber", "sin experiencia",
          "no se por donde", "sin rival", "jugar solo", "easy chess", "in minutes",
          "without knowing", "no opponent", "start playing")
PARTICIPATION = ("reto", "desafio", "adivina", "resuelve", "tu turno", "juega conmigo",
                 "puedes ganar", "challenge", "guess the move", "your turn",
                 "solve this", "play with me", "can you win", "chess puzzle")
BROAD = ("magnus", "carlsen", "hikaru", "gotham", "polémica", "escandalo",
         "record", "campeon del mundo", "viral", "world champion", "drama",
         "scandal", "chess boxing", "faustino oro")
CATEGORIES = ("starter", "access", "participation", "broad")


def normalize(value):
    return "".join(c for c in unicodedata.normalize("NFKD", str(value).lower())
                   if not unicodedata.combining(c))


def classify(title):
    """Headline-only editorial hypotheses, never actual viewer identity."""
    t = normalize(title)
    return [label for label, words in (
        ("starter", STARTER), ("access", ACCESS),
        ("participation", PARTICIPATION), ("broad", BROAD)
    ) if any(word in t for word in words)]


def build_growth(creators, snapshots, *, market="es"):
    """Build isolated per-market public-signal cards with explicit coverage."""
    if market not in ("es", "en"):
        raise ValueError("Unknown market")
    if not snapshots:
        return {"schema": 1, "market": market, "asOf": None, "creators": [],
                "coverage": {"status": "missing", "videos": 0, "titled": 0},
                "method": "Public YouTube cumulative counters and headline signals only."}
    latest = snapshots[-1]
    asof = date.fromisoformat(latest["date"])
    cutoff = asof - timedelta(days=30)
    tracked = {c.get("id"): c for c in latest.get("channels", [])}
    outliers, _ = recent_outliers(creators, snapshots)
    outlier_by_video = {(r["creatorId"], r["id"]): r for r in outliers}
    cards = []
    covered_videos = titled_videos = 0
    for creator in creators:
        if creator.get("benchmark"):
            continue
        cid = creator.get("id")
        channel = tracked.get(cid)
        if not channel:
            cards.append({"id": cid, "name": creator.get("name"), "status": "missing_snapshot",
                          "sample": 0, "titled": 0, "videos": [], "discoveryIndex": None,
                          "beginnerIndex": None, "action": "validate_data"})
            continue
        partial = bool(channel.get("partial"))
        videos = []
        seen = set()
        for v in channel.get("videos", []):
            vid = v.get("id")
            stamp = str(v.get("publishedAt") or "")[:10]
            if not isinstance(vid, str) or not VIDEO_ID.fullmatch(vid) or vid in seen:
                continue
            try:
                published = date.fromisoformat(stamp)
            except ValueError:
                continue
            if not cutoff <= published <= asof or v.get("kind") not in ("long", "brief"):
                continue
            seen.add(vid)
            title = str(v.get("title") or "").strip()[:240]
            tags = classify(title) if title else []
            evidence = outlier_by_video.get((cid, vid), {})
            ratio = evidence.get("outlierRatio")
            peers = evidence.get("sampleCount", 0)
            videos.append({
                "id": vid, "title": title, "publishedAt": stamp,
                "kind": v["kind"], "viewsLifetime": v.get("views") if
                    isinstance(v.get("views"), int) and v["views"] >= 0 else None,
                "tags": tags, "url": "https://www.youtube.com/watch?v=" + vid,
                "outlierRatio": ratio if ratio is not None and peers >= 5 else None,
                "peerCount": peers if ratio is not None and peers >= 5 else None,
                "outlierConfidence": evidence.get("confidence") if ratio is not None and peers >= 5 else None,
            })
        titled = sum(bool(v["title"]) for v in videos)
        covered_videos += len(videos)
        titled_videos += titled
        adequate = not partial and len(videos) >= 3 and titled >= 3 and titled / len(videos) >= .80
        starter = [v for v in videos if "starter" in v["tags"] or "access" in v["tags"]]
        interest = [v for v in videos if "broad" in v["tags"] or "participation" in v["tags"]]
        strong = [v for v in videos if v["outlierRatio"] is not None and v["outlierRatio"] >= 1.5]
        # These are explicitly editorial content-screening indices, NOT audience
        # acquisition, actual first-time viewers, or a validated probability.
        discovery = (min(100, round(
            100 * (0.7 * len(interest) / titled +
                   0.3 * len(strong) / titled)))
                     if adequate else None)
        beginner = (min(100, round(100 * len(starter) / titled))
                    if adequate else None)
        if not adequate:
            action = "validate_data"
        elif starter and any(v in strong for v in starter):
            action = "pilot_onboarding"
        elif len(starter) >= 2:
            action = "pilot_onboarding"
        elif interest and strong:
            action = "pilot_discovery"
        else:
            action = "monitor"
        videos.sort(key=lambda v: (
            0 if ("starter" in v["tags"] or "access" in v["tags"]) else
            1 if v["tags"] else 2,
            -(v["outlierRatio"] or 0), -(v["viewsLifetime"] or 0)))
        cards.append({
            "id": cid, "name": creator.get("name"), "channelUrl": creator.get("url"),
            "status": "observed" if adequate else ("partial_inventory" if partial else "insufficient_titles_or_sample"),
            "sample": len(videos), "titled": titled, "starterCount": len(starter),
            "interestCount": len(interest), "breakoutCount": len(strong),
            "discoveryIndex": discovery, "beginnerIndex": beginner,
            "action": action, "videos": videos[:8],
        })
    rank = {"pilot_onboarding": 0, "pilot_discovery": 1, "monitor": 2, "validate_data": 3}
    cards.sort(key=lambda c: (rank.get(c["action"], 9),
                              -(c["beginnerIndex"] if c["beginnerIndex"] is not None else -1),
                              -(c["discoveryIndex"] if c["discoveryIndex"] is not None else -1),
                              c.get("name") or ""))
    return {
        "schema": 1, "market": market, "asOf": asof.isoformat(),
        "creators": cards, "coverage": {
            "status": "partial" if titled_videos < covered_videos else "observed",
            "videos": covered_videos, "titled": titled_videos,
            "ratedCreators": sum(c["beginnerIndex"] is not None for c in cards)},
        "method": "Dated public YouTube Data API snapshots; title keyword screening; "
                  "same-format same-age outliers only with >=5 historical peers. "
                  "Indices are editorial hypotheses, not new-audience or acquisition measurements.",
    }
