"""Safe multi-market registry and offline draft onboarding.

Does not publish, fetch YouTube stats, grant user permissions or expose private
data. Draft markets are invisible on the public selector until approved/built.
"""
from __future__ import annotations
import argparse
import json
import re
from datetime import date
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REGISTRY=ROOT/"markets"/"registry.json"
CODE=re.compile(r"^[a-z]{2}(?:-[a-z]{2})?$")
CHANNEL=re.compile(r"^UC[A-Za-z0-9_-]{22}$")
LANGUAGE=re.compile(r"^[a-z]{2}$")
STATUS={"active","draft","paused"}


def validate_registry(registry):
    if type(registry) is not dict or registry.get("version")!=1:
        raise ValueError("Unknown market registry version")
    markets=registry.get("markets")
    if not isinstance(markets,list) or not markets:
        raise ValueError("Market registry must include ES and EN")
    seen=set()
    for item in markets:
        code=item.get("code")
        if not isinstance(code,str) or not CODE.fullmatch(code) or code in seen:
            raise ValueError("Invalid or duplicate market code")
        seen.add(code)
        if not isinstance(item.get("name"),str) or not (2<=len(item["name"])<=65):
            raise ValueError("Invalid market label")
        if not LANGUAGE.fullmatch(item.get("language","")):
            raise ValueError("Invalid language code")
        if item.get("status") not in STATUS:
            raise ValueError("Invalid publication status")
        if item.get("route")!=("/" if code=="es" else f"/markets/{code}/"):
            raise ValueError("Unsafe or noncanonical market route")
        expected="datos_dashboard.json" if code=="es" else f"markets/{code}/roster.json"
        if item.get("roster")!=expected:
            raise ValueError("Unexpected roster source")
    if not {"es","en"}.issubset(seen):
        raise ValueError("ES/EN active markets are required")
    return registry


def normalize_draft(code,name,language,source):
    if not CODE.fullmatch(code or "") or code in ("es","en"):
        raise ValueError("Use a new ISO-like code (e.g. fr, de, pt-br)")
    if not isinstance(name,str) or not (2<=len(name.strip())<=65):
        raise ValueError("Market label is required")
    if not LANGUAGE.fullmatch(language or ""):
        raise ValueError("Invalid market language")
    rows=source.get("channels") if isinstance(source,dict) else source
    if not isinstance(rows,list) or not 1<=len(rows)<=50:
        raise ValueError("Provide between 1 and 50 verified channel IDs")
    normalized=[]
    seen=set()
    for row in rows:
        if not isinstance(row,dict):
            raise ValueError("Every channel must be an object")
        cid=row.get("id")
        title=row.get("name")
        if not isinstance(cid,str) or not CHANNEL.fullmatch(cid) or cid in seen:
            raise ValueError("Channel IDs must be unique immutable UC... IDs")
        if not isinstance(title,str) or not 1<=len(title.strip())<=120:
            raise ValueError("Each channel needs a name")
        seen.add(cid)
        normalized.append({
          "id":cid,"name":title.strip(),
          "handle":str(row.get("handle") or "").strip()[:90],
          "category":str(row.get("category") or "Creator")[:90],
          "style":str(row.get("style") or "Unclassified")[:90],
          "country":str(row.get("country") or "")[:8],
          "url":f"https://www.youtube.com/channel/{cid}",
          "benchmark":bool(row.get("benchmark",False))
        })
    if not any(not c["benchmark"] for c in normalized):
        raise ValueError("At least one editorial creator is required")
    # No subscriber/view estimates are materialized. First official capture
    # and verified channel IDs are separate requirements for publication.
    return {"code":code,"name":name.strip(),"description":f"Draft {name.strip()} market",
            "rosterSource":"Proposed roster, IDs require independent API verification",
            "seedDate":date.today().isoformat(),"channels":normalized}


def prepare_draft(root,code,name,language,source):
    reg_path=root/"markets"/"registry.json"
    current=validate_registry(json.loads(reg_path.read_text(encoding="utf-8")))
    if any(m["code"]==code for m in current["markets"]):
        raise ValueError("Market already exists")
    path=root/"markets"/code/"roster.json"
    if path.exists():
        raise ValueError("Market roster already exists; no overwrite")
    draft=normalize_draft(code,name,language,source)
    entry={"code":code,"name":name.strip(),"language":language,
           "status":"draft","route":f"/markets/{code}/",
           "roster":f"markets/{code}/roster.json",
           "source":"Unverified manual shortlist", "publication":"not_enabled"}
    updated={"version":1,"markets":[*current["markets"],entry]}
    validate_registry(updated)
    path.parent.mkdir(parents=True,exist_ok=False)
    path.write_text(json.dumps(draft,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    tmp=reg_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(updated,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    tmp.replace(reg_path)
    return entry


def main():
    parser=argparse.ArgumentParser(description="CCI safe market registry onboarding")
    sub=parser.add_subparsers(dest="action",required=True)
    sub.add_parser("validate")
    new=sub.add_parser("draft")
    new.add_argument("--code",required=True);new.add_argument("--name",required=True)
    new.add_argument("--language",required=True);new.add_argument("--input",required=True)
    args=parser.parse_args()
    if args.action=="validate":
        doc=validate_registry(json.loads(REGISTRY.read_text(encoding="utf-8")))
        print("Registry valid:",[(x["code"],x["status"]) for x in doc["markets"]])
    else:
        source=json.loads(Path(args.input).read_text(encoding="utf-8"))
        entry=prepare_draft(ROOT,args.code,args.name,args.language,source)
        print("Draft created (NOT published):",entry["roster"])


if __name__=="__main__":
    main()
