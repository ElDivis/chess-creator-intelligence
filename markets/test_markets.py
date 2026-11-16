"""Regression tests for independent English chess creator market."""
import json
import sys
import tempfile
import unittest
from datetime import date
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

    def test_missing_baselines_are_null_not_zeros_or_estimates(self):
        data,captures,trend=build.data_for_market()
        self.assertEqual(data["meta"]["market"],"en")
        self.assertEqual(len(data["creators"]),len(self.roster["channels"]))
        for row in data["creators"]:
            self.assertEqual(row["months"],[None]*10)
            self.assertEqual(row["subsM"],[None]*10)
            self.assertEqual(row["videosM"],[None]*10)
            self.assertEqual(row["ytd"],None)
            d7=build.channel_moving(trend,7,row["id"])
            d30=build.channel_moving(trend,30,row["id"])
            self.assertEqual(row["v7"],d7.get("views") if d7 else None)
            self.assertEqual(row["v30"],d30.get("views") if d30 else None)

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
        expected=["index.html","creator-rankings.html","partnerships-radar.html",
                  "creator-compare.html","campaign-shortlist.html","reports.html",
                  "youtube-comparison.html"]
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

if __name__=="__main__":
    unittest.main(verbosity=2)
