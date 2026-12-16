"""Assemble the private, offline Sideqik workbench. Standard library only."""
import argparse
import base64
import gzip
import json
from pathlib import Path
import re
from urllib.parse import urlparse, parse_qs

HERE = Path(__file__).resolve().parent

def read_payload(path):
    if not path:
        return {"months": {}, "edits": {}, "map": {}}
    raw = path.read_text(encoding="utf-8")
    if raw.lstrip().startswith("{"):
        return json.loads(raw)
    match = re.search(r'<script id="data" type="application/octet-stream">([A-Za-z0-9+/=]+)</script>', raw)
    if not match:
        raise ValueError("No compatible monthly archive found")
    return json.loads(gzip.decompress(base64.b64decode(match[1], validate=True)))

def video_id(url):
    try:
        p = urlparse(url)
        if p.hostname == "youtu.be":
            return p.path.strip("/")
        if p.hostname and (p.hostname == "youtube.com" or p.hostname.endswith(".youtube.com")):
            return parse_qs(p.query).get("v", [None])[0] or (
                p.path.split("/")[2] if p.path.startswith(("/live/", "/shorts/")) else None)
    except (ValueError, IndexError):
        pass
    return None

def refresh(db, root):
    refs = db.setdefault("map", {})
    for field in ("video", "titles", "channels", "ytStats", "igStats"):
        refs.setdefault(field, {})
    refs.setdefault("ig", [])
    ids = {video_id(p[4]) for month in db["months"].values()
           for p in month["posts"] if p[2] == "youtube" and p[5] != "Directo"}
    ids.discard(None)
    for territory, directory in (("ES", root / "data"), ("EN", root / "markets/en/data")):
        path = directory / "youtube_trends.json"
        if path.exists():
            yt = json.loads(path.read_bytes())
            for key, channel in yt["channels"].items():
                existing = refs["channels"].get(key)
                if existing and existing[1] != territory:
                    raise ValueError("Resolve cross-market channel before building")
                refs["channels"][key] = [channel["name"], territory]
                if (refs["ytStats"].get(key, {}).get("date") or "") <= yt["capturedAt"]:
                    refs["ytStats"][key] = dict(channel, date=yt["capturedAt"])
        if not ids:
            continue
        for archive in sorted((directory / "youtube_video_history").glob("????-??.json")):
            history = json.loads(archive.read_bytes())
            for snap in history["snapshots"]:
                for channel in snap["channels"]:
                    key = channel["id"]
                    if key not in refs["channels"] or refs["channels"][key][1] != territory:
                        continue
                    for video in channel.get("videos", []):
                        vid = video["id"]
                        if vid not in ids:
                            continue
                        if refs["video"].get(vid, key) != key:
                            raise ValueError("Video with conflicting channel IDs")
                        refs["video"][vid] = key
                        if video.get("title"):
                            refs["titles"][vid] = video["title"]
    path = root / "data/instagram_trends.json"
    if path.exists():
        ig = json.loads(path.read_bytes())
        if (refs["igStats"].get("capturedAt") or "") <= ig["capturedAt"]:
            refs["igStats"] = ig
            refs["ig"] = sorted(set(refs["ig"]) | {a.lower() for a in ig["profiles"]})

def assemble(db):
    template = (HERE / "index.template.html").read_text(encoding="utf-8")
    core = (HERE / "core.js").read_text(encoding="utf-8")
    features = (HERE / "features.js").read_text(encoding="utf-8")
    body = core.replace("/*FEATURES*/", features)
    if "</script" in body.lower():
        raise ValueError("Unescaped inline script terminator")
    data = json.dumps(db, separators=(",", ":"), ensure_ascii=True).encode()
    encoded = base64.b64encode(gzip.compress(data, compresslevel=6, mtime=0)).decode()
    return template.replace(">SEED<", ">" + encoded + "<").replace("/*SOURCE*/", body)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Local archive HTML or private seed")
    parser.add_argument("--root", type=Path, default=HERE.parent)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if args.source and args.source.resolve() == args.output.resolve():
        parser.error("Use a new output file to preserve the original")
    db = read_payload(args.source)
    refresh(db, args.root)
    args.output.write_text(assemble(db), encoding="utf-8")
    print(len(db["months"]), "months,", len(db["map"]["video"]), "matched video IDs")

if __name__ == "__main__":
    main()
