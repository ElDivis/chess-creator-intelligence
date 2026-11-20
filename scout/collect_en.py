"""Official YouTube verification and daily monitoring for external EN Scout.

Candidate sourcing uses dated vidIQ research (seeded separately). Only a
channels.list match confirms ID/account existence. No channel is added to the
rated EN roster automatically, nor is the vidIQ language label verified by API.
"""
from __future__ import annotations
import json
import os
import re
import sys
from datetime import date,datetime,timezone
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from markets.collect_en import request,number,duration,save,read

SEED=ROOT/"scout"/"en_candidates.json"
ROSTER=ROOT/"markets"/"en"/"roster.json"
ARCHIVE=ROOT/"scout"/"data"/"en_history"
CHANNEL_RE=re.compile(r"^UC[A-Za-z0-9_-]{22}$")
VIDEO_RE=re.compile(r"^[A-Za-z0-9_-]{11}$")
MAX_CHANNELS=45
MAX_VIDEOS=5


def validate_candidates(candidates,primary):
    if candidates.get("market")!="en" or candidates.get("schema")!=1:
        raise ValueError("English Scout seed invalid")
    channels=candidates.get("channels",[])
    if not 1<=len(channels)<=MAX_CHANNELS:
        raise ValueError("Expected 1-45 seeded channel candidates")
    ids=set()
    existing={x["id"] for x in primary.get("channels",[])}
    normalized=[]
    for c in channels:
        cid=c.get("id")
        if not isinstance(cid,str) or not CHANNEL_RE.fullmatch(cid) or cid in ids:
            raise ValueError("Invalid or duplicate candidate ID")
        ids.add(cid)
        if cid in existing:
            continue  # Promoted creators must not appear in external candidate pool.
        if not isinstance(c.get("name"),str) or not c["name"].strip():
            raise ValueError("Candidate missing channel name")
        if c.get("language")!="en":
            raise ValueError("Unverified market leakage in candidate source")
        normalized.append(c)
    return normalized


def extract_video(item):
    vid=item.get("id")
    if not isinstance(vid,str) or not VIDEO_RE.fullmatch(vid):
        return None
    sn=item.get("snippet",{})
    seconds=duration(item.get("contentDetails",{}).get("duration"))
    if seconds is None:
        return None
    kind="live" if item.get("liveStreamingDetails") else "long" if seconds>180 else "brief"
    published=str(sn.get("publishedAt") or "")[:10]
    try:date.fromisoformat(published)
    except (ValueError,TypeError):return None
    stats=item.get("statistics",{})
    return {
        "id":vid,"title":str(sn.get("title") or "")[:240],
        "publishedAt":published,"kind":kind,"durationSeconds":seconds,
        "views":number(stats.get("viewCount")),
        "likes":number(stats.get("likeCount")),
        "comments":number(stats.get("commentCount")),
        "thumbnailUrl":"https://i.ytimg.com/vi/"+vid+"/mqdefault.jpg",
        "url":"https://www.youtube.com/watch?v="+vid,
        "tags":[t[:60] for t in sn.get("tags",[])[:12] if isinstance(t,str)],
    }


def collect(token, *, today=None, request_fn=None, archive=True):
    if not token:
        raise ValueError("YouTube API key absent")
    execute=request_fn or request
    candidates=validate_candidates(read(SEED,{}),read(ROSTER,{}))
    if not candidates:
        raise ValueError("No external candidate channels remain")
    day=today or datetime.now(timezone.utc).date()
    ids=[c["id"] for c in candidates]
    indexed={}
    for offset in range(0,len(ids),50):
        data=execute("channels",token,part="statistics,snippet,contentDetails",
                     id=",".join(ids[offset:offset+50]),maxResults=50)
        indexed.update({x["id"]:x for x in data.get("items",[]) if x.get("id")})
    # Do not accept a channel that YouTube did not return. No fake zero counts.
    rejected=[x for x in ids if x not in indexed]
    uploads={}
    by_video={}
    for c in candidates:
        cid=c["id"]
        if cid not in indexed:continue
        playlist=indexed[cid].get("contentDetails",{}).get("relatedPlaylists",{}).get("uploads")
        if not playlist:
            uploads[cid]={"ids":[],"partial":True}
            continue
        try:
            response=execute("playlistItems",token,part="contentDetails",
                             playlistId=playlist,maxResults=MAX_VIDEOS)
            chosen=[]
            for v in response.get("items",[]):
                vid=v.get("contentDetails",{}).get("videoId")
                if VIDEO_RE.fullmatch(vid or "") and vid not in chosen:
                    chosen.append(vid)
            uploads[cid]={"ids":chosen,"partial":False}
            for vid in chosen:by_video[vid]=cid
        except (ValueError,RuntimeError):
            uploads[cid]={"ids":[],"partial":True}
    details={}
    video_ids=list(by_video)
    for off in range(0,len(video_ids),50):
        response=execute("videos",token,part="statistics,snippet,contentDetails,liveStreamingDetails",
                         id=",".join(video_ids[off:off+50]),maxResults=50)
        for item in response.get("items",[]):
            video=extract_video(item)
            if video and video["id"] in by_video:
                details[video["id"]]=video
    rows=[]
    for c in candidates:
        cid=c["id"]
        obj=indexed.get(cid)
        if not obj:
            rows.append({"id":cid,"verified":False,"status":"not_returned_by_youtube",
                         "videos":[]})
            continue
        stats=obj.get("statistics",{})
        sn=obj.get("snippet",{})
        thumb=sn.get("thumbnails",{})
        portrait=next((thumb[k]["url"] for k in ("high","medium","default")
                       if thumb.get(k,{}).get("url")),None)
        listed=uploads.get(cid,{"ids":[],"partial":True})
        found=[details[vid] for vid in listed["ids"] if vid in details]
        rows.append({
            "id":cid,"verified":True,"title":str(sn.get("title") or "")[:160],
            "avatarUrl":portrait,
            "views":number(stats.get("viewCount")),
            "subs":number(stats.get("subscriberCount")),
            "videoCount":number(stats.get("videoCount")),
            "videos":found,
            "videoSamplePartial":bool(listed["partial"] or len(found)!=len(listed["ids"])),
            "languageVerified":False,
            "status":"youtube_channel_id_verified_editorial_review_pending",
        })
    snap={"schema":1,"market":"en","date":day.isoformat(),
          "source":"YouTube Data API v3 · channel counters + latest five uploads",
          "verification":"Channel identity verified, NOT language, rights, authorship or collaboration suitability",
          "channels":rows}
    if archive:
        path=ARCHIVE/(day.isoformat()[:7]+".json")
        previous=read(path,{"month":day.isoformat()[:7],"snapshots":[]})
        existing={x["date"]:x for x in previous.get("snapshots",[]) if x.get("date")}
        existing[snap["date"]]=snap
        save(path,{"month":day.isoformat()[:7],
                   "snapshots":[existing[x] for x in sorted(existing)]})
    return snap


def all_snapshots(root=ARCHIVE):
    rows={}
    for path in sorted(root.glob("????-??.json")):
        for row in read(path,{}).get("snapshots",[]):
            if row.get("date") and row.get("market")=="en":
                rows[row["date"]]=row
    return [rows[x] for x in sorted(rows)]


def main():
    key=os.getenv("YOUTUBE_API_KEY","").strip()
    if not key:
        print("External EN Scout: API key missing; keeping last dated captures")
        return 0
    try:
        snap=collect(key)
        verified=sum(x["verified"] for x in snap["channels"])
        print(f"External EN Scout {snap['date']}: {verified}/{len(snap['channels'])} channel IDs verified; "
              f"{sum(len(x['videos']) for x in snap['channels'])} current public video samples.")
    except (ValueError,RuntimeError,OSError) as error:
        print(f"External EN Scout unavailable: {error}. Earlier data unchanged.")
        return 1
    return 0

if __name__=="__main__":
    sys.exit(main())
