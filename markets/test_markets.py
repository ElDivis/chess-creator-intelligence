"""Regression tests for independent English chess creator market."""
import json
import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from markets import build, collect_en as collect
from registrar_youtube_historico import build_trends

class MarketTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.roster=build.read(build.ROSTER,{})
        cls.spanish=build.read(ROOT/"datos_dashboard.json",{})

    def test_verified_language_roster_distinct_from_spanish(self):
        english=self.roster["channels"]
        ids={c["id"] for c in english}
        self.assertEqual(len(ids),len(english))
        self.assertGreaterEqual(len(ids),10)
        self.assertTrue(all(collect.ID_RE.fullmatch(x) for x in ids))
        self.assertFalse(ids & {c["id"] for c in self.spanish["creators"]},
                         "English pilot must not silently include Spanish channels")
        self.assertEqual(sum(c.get("benchmark",False) for c in english),1)
        self.assertIn("GothamChess",[c["name"] for c in english])

    def test_all_12_channels_have_dated_historical_vidiq(self):
        from markets.history import load_series, date_range, month_rows, counter_pair
        ids={c["id"] for c in self.roster["channels"]}
        series=load_series(ids=ids)
        self.assertEqual(set(series),ids)
        for cid,entry in series.items():
            dates=date_range(entry)
            self.assertLessEqual(dates["first"],"2024-12-31")
            self.assertGreaterEqual(dates["last"],"2026-11-16")
            self.assertGreaterEqual(dates["observations"],680)
            self.assertEqual(len(month_rows(entry,2025)),10)
            self.assertEqual(len(month_rows(entry,2026)),10)
            self.assertTrue(all(k in entry["sources"] for k in entry["dates"]))
        gotham=series["UCQHX6ViZmPsWiYSFAyS0a3Q"]
        self.assertGreater(counter_pair(gotham,"2025-01-31","2025-02-28")["views"],0)

    def test_historical_months_and_7_30_day_metrics_are_derived_not_guessed(self):
        from markets.history import yoy_entry, load_series, counter_pair
        data,captures,trend=build.data_for_market()
        self.assertEqual(data["meta"]["market"],"en")
        self.assertEqual(len(data["creators"]),len(self.roster["channels"]))
        series=load_series(ids={c["id"] for c in self.roster["channels"]})
        self.assertGreaterEqual(data["meta"]["historicalCoverage"],680)
        for row in data["creators"]:
            entry=series[row["id"]]
            yoy=yoy_entry(row["id"],row["name"],entry)
            self.assertEqual(row["months"],[x["views"] for x in yoy["months2026"]])
            self.assertEqual(row["subsM"],[x["subs"] for x in yoy["months2026"]])
            self.assertEqual(row["videosM"],[x["uploads"] for x in yoy["months2026"]])
            self.assertEqual(row["ytd"],yoy["views2026"])
            end=max(entry["dates"])
            start=(date.fromisoformat(end)-__import__("datetime").timedelta(days=30)).isoformat()
            period=counter_pair(entry,start,end,with_tolerance=True)
            self.assertEqual(row["v30"],period["views"] if period else None)
            self.assertTrue(row["v30"] is None or row["v30"]>=0)
        # A missing baseline affects the whole window. The comparison above
        # checks each row, including withheld views, against its source dates.

    def test_missing_history_remains_null_and_negative_revisions_flagged(self):
        from markets.history import month_rows,counter_pair
        missing={"dates":{},"sources":{}}
        self.assertTrue(all(x["views"] is None for x in month_rows(missing,2025)))
        series={"dates":{
            "2024-12-31":{"views":100,"subs":500,"videos":10},
            "2025-01-15":{"views":90,"subs":505,"videos":11},
            "2025-01-31":{"views":160,"subs":510,"videos":12}},
            "sources":{"2024-12-31":"vidIQ channel_stats",
                       "2025-01-15":"vidIQ channel_stats",
                       "2025-01-31":"vidIQ channel_stats"}}
        month=month_rows(series,2025)[0]
        self.assertEqual(month["views"],60,"Net change from observed counters, not sum of positives")
        self.assertEqual(month["coverage"],"revised_counters")
        self.assertEqual(month["revisions"],1)
        series["dates"]["2025-01-31"]["views"]=80
        period=counter_pair(series,"2024-12-31","2025-01-31")
        self.assertIsNone(period["views"],"Overall counter decline cannot be described as positive growth")
        self.assertEqual(period["status"],"counter_decrease")

    def test_english_30_day_inventory_complete_despite_65_day_pagination(self):
        from vidiq_provisional import recent_inventory_complete, recent_engagement, build_previews
        doc=build.read(build.SOURCE/"youtube_video_history"/"2026-11.json",{})
        snap=doc["snapshots"][-1]
        by_id={x["id"]:x for x in snap["channels"]}
        # The collector now fetches up to 750 videos. Reproduce the old
        # 250-video 65d page cap independently of newer captures.
        hikaru={**by_id["UCweCc7bSMX5J4jEH7HFImng"],
                "partial":True,
                "videos":by_id["UCweCc7bSMX5J4jEH7HFImng"]["videos"][:250]}
        india={**by_id["UCIsEhwBMPkRHsEgqYAPQHsA"],
               "partial":True,
               "videos":by_id["UCIsEhwBMPkRHsEgqYAPQHsA"]["videos"][:250]}
        talk=by_id["UC6HDXr-sNPnWLF_Q-y3KduA"]
        self.assertEqual(len(hikaru["videos"]),250)
        self.assertEqual(len(india["videos"]),250)
        with build.engine_market():
            # Whether the first 250 uploads reach the 30-day boundary
            # changes over time for high-volume channels. A capped sample
            # that stops inside the window must stay incomplete.
            cutoff=(date.fromisoformat(snap["date"])-timedelta(days=30)).isoformat()
            for sample in (hikaru,india):
                covers=min(v["publishedAt"][:10] for v in sample["videos"])<cutoff
                self.assertEqual(recent_inventory_complete(sample,snap["date"]),covers)
                if covers:
                    self.assertIsNotNone(recent_engagement(sample,snap["date"]))
                else:
                    self.assertIsNone(recent_engagement(sample,snap["date"]))
            # An incomplete channel may legitimately have no engagement sample.
            if not recent_inventory_complete(talk,snap["date"]):
                self.assertIsNone(recent_engagement(talk,snap["date"]))
            # A truncated inventory that does not reach the 30d boundary
            # remains unscored, even if 250 videos were fetched.
            truncated={**hikaru,"videos":[{**v,"publishedAt":"2026-11-10"}
                for v in hikaru["videos"]]}
            self.assertFalse(recent_inventory_complete(truncated,snap["date"]))
            missing={**hikaru,"videos":hikaru["videos"][:-1]}
            self.assertFalse(recent_inventory_complete(missing,snap["date"]))
            # Test the live preview against the same inventory it actually used.
            # The fixed November examples above only exercise the old page cap.
            from creator_rankings import archive_snapshots
            latest=archive_snapshots("youtube_video_history")[-1]
            current={x["id"]:x for x in latest["channels"]}
            roster=build.data_for_market()[0]["creators"]
            preview=build_previews(roster)
            rows={r["key"]:r for r in preview["windows"]["30"]}
            self.assertEqual(len(rows),11,"Corporate Chess.com benchmark excluded")
            for cid,entry in rows.items():
                full=current.get(cid)
                complete=recent_inventory_complete(full,latest["date"])
                if entry["status"] in ("missing_history","missing_baseline","counter_anomaly"):
                    self.assertIsNone(entry["rating"])
                    self.assertIsNone(entry.get("gainedViews"))
                    continue
                self.assertEqual(entry["recent30InventoryComplete"],complete)
                if not complete:
                    self.assertIsNone(entry["rating"],
                        "Truncated 30d inventory must never receive a provisional rating")
                if entry["rating"] is not None:
                    self.assertEqual(entry["status"],"provisional")
                self.assertFalse(entry["paginationRecovered30d"] and not (full or {}).get("partial"))
        # Spanish market must not relax its conservative partial-inventory rule.
        self.assertFalse(recent_inventory_complete(hikaru,snap["date"]))

    def test_gotham_vs_hikaru_calibration_30d_and_90d(self):
        # The ordering is a calibration example from one historical snapshot,
        # not a rule that either channel must always beat the other.
        from vidiq_provisional import build_previews,daily_backfill
        creators=build.data_for_market()[0]["creators"]
        snap=build.read(build.SOURCE/"youtube_video_history"/"2026-11.json",{})["snapshots"][-1]
        with build.engine_market():
            history=daily_backfill()
            for series in history.values():
                series["dates"]={d:v for d,v in series["dates"].items() if d<=snap["date"]}
            with patch("vidiq_provisional.daily_backfill",return_value=history), \
                 patch("vidiq_provisional.archive_snapshots",return_value=[snap]):
                preview=build_previews(creators)
        rows={r["name"]:r for r in preview["windows"]["30"]}
        gotham,hikaru=rows["GothamChess"],rows["GMHikaru"]
        self.assertGreater(gotham["gainedViews"],hikaru["gainedViews"])
        self.assertIsNotNone(gotham["growth90"])
        self.assertIsNotNone(hikaru["growth90"])
        self.assertGreater(gotham["dimensions"]["visibility"],
                           hikaru["dimensions"]["visibility"])
        self.assertGreater(gotham["partnershipsImpact"],hikaru["partnershipsImpact"])
        self.assertTrue(all(0<=r["momentumScore"]<=100 for r in (gotham,hikaru)))
        print("Recalibration check (30d):",{
            name:{"creator":row["rating"],"impact":row["partnershipsImpact"],
                  "reach":row["gainedViews"],"momentum":row["momentumScore"],
                  "growth90":row["growth90"]["progressPct"]}
            for name,row in (("GothamChess",gotham),("GMHikaru",hikaru))})

    def test_archive_and_view_deltas_use_comparable_official_captures(self):
        original=collect.DATA
        with tempfile.TemporaryDirectory() as tmp:
            collect.DATA=Path(tmp)
            try:
                a={"date":"2026-10-31","source":"YouTube Data API v3",
                   "channels":[{"id":"c1","title":"Creator", "views":10000,"subs":5000,"videos":100}]}
                b={"date":"2026-11-07","source":"YouTube Data API v3",
                   "channels":[{"id":"c1","title":"Creator", "views":18000,"subs":5100,"videos":104}]}
                collect.archive("youtube_history",a)
                collect.archive("youtube_history",b)
                collect.archive("youtube_history",b)
                snaps=collect.all_snapshots("youtube_history")
                self.assertEqual(len(snaps),2)
                trends=build_trends(snaps)
                self.assertEqual(trends["channels"]["c1"]["deltas"]["7"]["views"],8000)
                self.assertIsNone(trends["channels"]["c1"]["deltas"]["30"])
            finally:
                collect.DATA=original

    def test_upload_classification_and_no_unobserved_zero(self):
        self.assertEqual(collect.duration("PT4M15S"),255)
        self.assertEqual(collect.duration("PT2M59S"),179)
        self.assertEqual(collect.duration("P1DT10S"),86410)
        self.assertIsNone(collect.duration("INVALID"))
        day="2026-11-16"
        def fake(endpoint,token,**kwargs):
            if endpoint=="playlistItems":
                return {"items":[{"contentDetails":{"videoId":"abcdefghijk","videoPublishedAt":day+"T09:00:00Z"}},
                                 {"contentDetails":{"videoId":"12345678901","videoPublishedAt":day+"T08:00:00Z"}}]}
            if endpoint=="videos":
                return {"items":[{"id":"abcdefghijk","contentDetails":{"duration":"PT4M10S"},
                                  "statistics":{"viewCount":"1000","likeCount":"44"}},
                                 {"id":"12345678901","contentDetails":{"duration":"PT1M40S"},
                                  "statistics":{"viewCount":"2000","likeCount":"100","commentCount":"15"}}]}
            raise AssertionError(endpoint)
        with patch.object(collect,"request",side_effect=fake):
            sample=collect.fetch_media("test","uploads","token","2026-09-10")
        by_id={v["id"]:v for v in sample["videos"]}
        self.assertFalse(sample["partial"])
        self.assertEqual(by_id["abcdefghijk"]["kind"],"long")
        self.assertEqual(by_id["12345678901"]["kind"],"brief")
        self.assertEqual(by_id["abcdefghijk"]["comments"],None)

    def test_every_market_route_scoped_and_zero_spanish_creator_leakage(self):
        build.build()
        expected=["campaign-learning.html","intelligence.html","index.html","creator-rankings.html","partnerships-radar.html",
                  "creator-compare.html","campaign-shortlist.html","reports.html",
                  "youtube-comparison.html","audit.html"]
        for path in expected:
            content=(build.OUT/path).read_text(encoding="utf-8")
            self.assertIn('markets/switch.js',content)
            self.assertNotIn("/*__MARKET_DATA__*/",content)
            self.assertNotIn("/*__RANKINGS_DATA__*/",content)
            self.assertNotIn("/*__RADAR_DATA__*/",content)
            self.assertNotIn("/*__SHORTLIST_DATA__*/",content)
        data=json.loads((build.OUT/"datos_dashboard.json").read_text(encoding="utf-8"))
        self.assertFalse({c["id"] for c in data["creators"]}-
                         {c["id"] for c in self.roster["channels"]})
        html=(build.OUT/"partnerships-radar.html").read_text(encoding="utf-8")
        self.assertIn("GothamChess",html)
        self.assertNotIn("UCyXPeJgcUAnyvqHhXClVu5g",html)
        self.assertIn('"creatorCount":11',html)

    def test_all_english_accounts_have_explicit_evidence_audit(self):
        import re
        build.build()
        html=(build.OUT/"audit.html").read_text(encoding="utf-8")
        match=re.search(r'const MARKET_AUDIT=(\{.*?\});</script>',html,re.DOTALL)
        self.assertIsNotNone(match)
        audit=json.loads(match.group(1))
        c=audit["coverage"]
        self.assertEqual(c["channels"],12)
        self.assertEqual(c["creatorChannels"],11)
        self.assertEqual(c["benchmarks"],1)
        rows=audit["creators"]
        # Compare with the verified engine on matched channel + upload dates.
        # As the archive grows, a real 30d score may become available.
        from creator_rating import build_ratings
        with build.engine_market():
            verified=build_ratings(self.roster["channels"],[])["youtube"]["30"]
        self.assertEqual(c["verified30"],sum(r["rating"] is not None for r in verified.values()))
        self.assertEqual(c["withDatedReach30"],sum(r["gainedViews30"] is not None
                                                 for r in rows if not r["benchmark"]))
        self.assertEqual(len({x["id"] for x in rows}),12)
        for x in rows:
            self.assertGreaterEqual(x["gainedViews30"] or 0,0)
            self.assertGreater(len(x["flags"]),0)
            actual=verified.get(x["id"],{})
            for field,key in (("verified30","rating"),("verifiedTrend30","trendRating"),
                              ("verifiedConsistency30","consistencyRating")):
                self.assertEqual(x[field],actual.get(key))
                if x[field] is not None:
                    self.assertTrue(0<=x[field]<=100)
                    self.assertEqual(actual["status"],"rated")
            if x["benchmark"] or not x["recent30InventoryComplete"]:
                self.assertIsNone(x["creator30"])
            if x["creator30"] is not None:
                self.assertIn(x["confidence30"],("low","medium"))
                self.assertIn("visibility",x["dimensions30"])
                self.assertIsNotNone(x["sensitivity30"])
        self.assertIn("GothamChess",html)
        self.assertIn("Chess Talk",html)
        self.assertIn("ChessBase India",html)
        self.assertIn("Creator Rating",html)
        self.assertNotIn("UCyXPeJgcUAnyvqHhXClVu5g",html)

    def test_more_upload_pages_mitigates_truncation(self):
        self.assertGreaterEqual(collect.MAX_UPLOAD_PAGES,12)
        self.assertGreaterEqual(collect.MAX_UPLOAD_PAGES*50,600)

    def test_site_and_cicd_integration(self):
        daily=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        pr=(ROOT/".github/workflows/rankings-pr.yml").read_text()
        self.assertIn("markets/collect_en.py",daily)
        self.assertIn("markets/build.py",daily)
        self.assertIn("markets/test_markets.py",daily)
        self.assertIn("markets/en/data/youtube_history",daily)
        self.assertIn("cp markets/en/*.html site/markets/en/",daily)
        self.assertIn("markets/**",pr)
        self.assertIn("markets/tests.mjs",pr)
        self.assertTrue((ROOT/"markets/en/data/vidiq_backfill").exists())
        self.assertIn("markets/build.py",daily)

if __name__=="__main__":
    unittest.main(verbosity=2)
