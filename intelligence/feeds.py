"""Public dated briefing feeds. No private contracts, emails or estimates."""
from __future__ import annotations
from datetime import datetime, timezone
import json
from xml.etree import ElementTree as ET


def public_feed(payload):
    """A small stable JSON contract for morning monitoring/automation."""
    return {
        "schema": 2,
        "market": payload.get("market"),
        "asOf": payload.get("videoAsOf"),
        "generatedAt": payload.get("generatedAt"),
        "source": payload.get("method"),
        "dataQuality": {
            "snapshotCount": payload.get("quality", {}).get("snapshotCount"),
            "ratedVideos": payload.get("quality", {}).get("ratedVideos"),
            "staleDays": payload.get("quality", {}).get("staleDays"),
        },
        "top3": payload.get("dailyTop3", [])[:3],
        # Full signal index allows feed subscribers to deduplicate evidence.
        "newAlerts": [x for x in payload.get("dailyAlerts", []) if x.get("status") == "new"][:30],
        "topics": payload.get("topicTrends", [])[:12],
        "analystMode": payload.get("editorial", {}).get("llmStatus"),
        "methodology": "Measured YouTube public video counters; titles are classified, not watched. Missing evidence is not zero.",
    }


def public_rss(payload):
    """RSS emits only new evidence-qualified events, never repeats ongoing."""
    market = payload.get("market", "unknown")
    root = ET.Element("rss", attrib={"version": "2.0"})
    channel = ET.SubElement(root, "channel")
    ET.SubElement(channel, "title").text = f"Chess Creator Intelligence · {market.upper()} · Nuevas señales"
    ET.SubElement(channel, "description").text = (
        "Video alerts from measured same-age public YouTube counters. "
        "No causality or campaign outcome implied.")
    base = ("https://chess-creator-intelligence.pages.dev/markets/en/intelligence.html"
            if market == "en" else "https://chess-creator-intelligence.pages.dev/intelligence.html")
    ET.SubElement(channel, "link").text = base
    ET.SubElement(channel, "language").text = "en" if market == "en" else "es"
    seen = set()
    for a in payload.get("dailyAlerts", []):
        if a.get("status") != "new" or a.get("kind") != "video":
            continue
        vid = a.get("videoId")
        if not isinstance(vid, str) or vid in seen:
            continue
        seen.add(vid)
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = f"{a.get('creator')}: {a.get('title')}"
        ET.SubElement(item, "link").text = a.get("url")
        ET.SubElement(item, "guid", attrib={"isPermaLink": "false"}).text = a.get("id") + ":" + str(a.get("signal"))
        ET.SubElement(item, "description").text = (
            f"{a.get('ratio')}x against same-creator, same-age videos. "
            "Requires editorial verification.")
        source_date = a.get("sourceDate")
        try:
            utc = datetime.strptime(source_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            ET.SubElement(item, "pubDate").text = utc.strftime("%a, %d %b %Y %H:%M:%S +0000")
        except (TypeError, ValueError):
            pass
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def json_feed(payload):
    return json.dumps(public_feed(payload), ensure_ascii=False, separators=(",", ":")) + "\n"
