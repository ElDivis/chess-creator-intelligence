"""Calendar-month reports from the two tracked creator cohorts and public archives."""
import calendar
import json
import sys
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from markets.history import counter_pair, load_series, number
from vidiq_provisional import daily_backfill


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def boundaries(month):
    year, m = map(int, month.split("-"))
    return (date(year, m, 1) - timedelta(days=1)).isoformat(), date(
        year, m, calendar.monthrange(year, m)[1]).isoformat()


def measured(series, start, end):
    rows = {}
    for cid, item in series.items():
        pair = counter_pair(item, start, end)
        if pair and pair["views"] is not None:
            rows[cid] = [pair["views"], pair["subs"], bool(pair["revisions"])]
    return rows


def es_archive(ids):
    archive = defaultdict(dict)
    for channel in read(ROOT / "data/youtube_multiyear.json")["channels"]:
        cid = channel["id"]
        if cid not in ids:
            continue
        for year in channel["years"]:
            for m in year.get("monthly", []):
                key = m["month"]
                _, end = boundaries(key)
                if m.get("days") == int(end[-2:]) and number(m.get("viewsObservedDelta")) is not None:
                    archive[key][cid] = [m["viewsObservedDelta"], m.get("subscribersObservedDelta"), None]
    observations = {k: (k+"-01", boundaries(k)[1], v) for k, v in archive.items()}
    exact = defaultdict(dict)
    for channel in read(ROOT / "data/youtube_yoy_2025_2026.json")["channels"]:
        if channel["id"] not in ids:
            continue
        for year in (2025, 2026):
            for m in channel.get(f"months{year}", []):
                if m.get("coverage") == "complete" and number(m.get("views")) is not None:
                    exact[f"{year}-{m['month']:02d}"][channel["id"]] = [m["views"], m.get("subs"), None]
    observations.update({k: (*boundaries(k), v) for k, v in exact.items()})
    return observations


def periods(series, archive):
    by_month = defaultdict(set)
    dates = set()
    for channel in series.values():
        dates.update(channel["dates"])
    for day in dates:
        by_month[day[:7]].add(day)
    results = dict(archive)
    for month, points in by_month.items():
        base, close = boundaries(month)
        start = base if base in dates else min(points)
        end = max(points)
        if end <= start or (month in archive and (start, end) != (base, close)):
            continue
        rows = measured(series, start, end)
        if rows:
            results[month] = start, end, rows
    return results


def comparison(month, current, previous, series, names):
    start, end, rows = current
    base, close = boundaries(month)
    prev_month = base[:7]
    prev_start, prev_end = boundaries(prev_month)
    if start == base and end == close and previous and previous[:2] == (prev_start, prev_end):
        prior = previous[2]
    else:
        # Match the start convention and day of month for partial observations.
        if start != base:
            if start[:7] != month or start[-2:] > prev_end[-2:]:
                return None
            prev_start = prev_month + start[-3:]
        if end[-2:] > prev_end[-2:]:
            return None
        prev_end = prev_month + end[-3:]
        if previous and previous[:2] == (prev_start, prev_end):
            prior = previous[2]
        else:
            prior = measured(series, prev_start, prev_end)
    common = rows.keys() & prior.keys()
    before = sum(prior[c][0] for c in common)
    if not common or not before:
        return None
    now = sum(rows[c][0] for c in common)
    leader = max(common, key=lambda cid: (rows[cid][0] - prior[cid][0], cid))
    gain = rows[leader][0] - prior[leader][0]
    return dict(n=len(common), pct=round(100*(now/before-1), 1), start=prev_start, end=prev_end,
                mover=[names[leader], gain] if gain > 0 else None)


def video_sample(path, names, end):
    if not path.exists():
        return None
    snaps = [s for s in read(path)["snapshots"] if s["date"] <= end]
    if not snaps:
        return None
    snap = max(snaps, key=lambda s: s["date"])
    groups = defaultdict(list)
    for c in snap["channels"]:
        if c["id"] not in names:
            continue
        for v in c["videos"]:
            published = (v.get("publishedAt") or "")[:10]
            if published[:7] != end[:7] or published > snap["date"] or number(v.get("views")) is None:
                continue
            if v.get("kind") in ("long", "brief"):
                groups[v["kind"]].append(dict(name=names[c["id"]], id=v["id"], views=v["views"], date=published))
    if groups:
        return dict(date=snap["date"], formats={k: dict(n=len(v), leader=max(v, key=lambda x:x["views"])) for k,v in groups.items()})


def instagram():
    snaps = {}
    for path in sorted((ROOT / "data/instagram_history").glob("????-??.json")):
        snaps.update({s["date"]: s for s in read(path)["snapshots"]})
    result = {}
    for month in sorted({d[:7] for d in snaps}):
        days = sorted(d for d in snaps if d.startswith(month))
        base, _ = boundaries(month)
        start, end = (base if base in snaps else days[0]), days[-1]
        if start == end:
            continue
        a, b = snaps[start]["profiles"], snaps[end]["profiles"]
        rows = sorted(([h, b[h]["followers"]-a[h]["followers"]] for h in a.keys() & b.keys()
                       if h != "chesscom_es" and all(number(p[h].get("followers")) is not None for p in (a,b))),
                      key=lambda x:(-x[1],x[0]))
        if rows:
            result[month] = dict(start=start, end=end, rows=rows)
    return result


def build():
    months = defaultdict(dict)
    for market in ("es", "en"):
        if market == "es":
            roster = read(ROOT / "datos_dashboard.json")["creators"]
        else:
            roster = read(ROOT / "markets/en/roster.json")["channels"]
        names = {c["id"]: c["name"] for c in roster if not c.get("benchmark")}
        folder = ROOT / ("data" if market == "es" else "markets/en/data")
        series = daily_backfill() if market == "es" else load_series(folder, names)
        history = periods(series, es_archive(names) if market == "es" else {})
        for month, cur in history.items():
            start, end, rows = cur
            prev = history.get(boundaries(month)[0][:7])
            ordered = sorted(rows.items(), key=lambda p:(-p[1][0], names[p[0]]))
            months[month][market] = dict(start=start, end=end, roster=len(names),
                rows=[[names[cid], *values] for cid, values in ordered],
                change=comparison(month, cur, prev, series, names),
                sample=video_sample(folder/"youtube_video_history"/(month+".json"), names, end))
    for month, obs in instagram().items():
        months[month]["ig"] = obs
    return dict(sorted(months.items()))


def render():
    data = json.dumps(build(), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    template = (ROOT / "reports/monthly_template.html").read_text(encoding="utf-8")
    return template.replace("/*__MONTHS__*/", data)


if __name__ == "__main__":
    (ROOT / "monthly-report.html").write_text(render(), encoding="utf-8")
