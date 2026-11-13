"""Regression and synthetic data tests for Creator Impact Rankings."""
import sys
import json
import unittest
from pathlib import Path
from datetime import date, timedelta

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from creator_rankings import (metric_sample, score_rows, youtube_rankings,
                              instagram_rankings, combined_rankings, baseline,
                              build_payload)


class RankingTests(unittest.TestCase):
    def test_long_multiplier_and_comment_weight(self):
        new = [
            {"id":"l","kind":"long","publishedAt":"2026-11-10","views":100,"likes":10,"comments":2},
            {"id":"s","kind":"brief","publishedAt":"2026-11-01","views":30,"likes":5,"comments":2},
            {"id":"old","kind":"long","publishedAt":"2025-01-01","views":1_000_000,"likes":1000,"comments":100},
            {"id":"live","kind":"live","publishedAt":"2026-11-11","views":70000,"likes":100,"comments":10},
        ]
        previous=[{"id":"s","kind":"brief","views":10,"likes":1,"comments":0}]
        result=metric_sample(new,previous,"2026-11-06",weighted=True)
        self.assertEqual(result["views"],120)
        self.assertEqual(result["weightedViews"],320)
        self.assertEqual(result["interactions"],58) # long 3*(10+3*2), brief (4+3*2)
        self.assertEqual(result["engagementDenominator"],320)
        self.assertEqual(result["pieces"],2)
        self.assertEqual(result["omitted"],1)

    def test_unknown_interactions_not_zero(self):
        sample=metric_sample([{"id":"new","kind":"long","publishedAt":"2026-11-10",
                              "views":2000,"likes":None,"comments":None}], [], "2026-11-06", weighted=True)
        self.assertEqual(sample["engagementCoverage"],0.0)  # coverage ratio, not zero engagement
        self.assertEqual(sample["interactions"],0)
        self.assertEqual(sample["weightedViews"],6000)

    def test_baseline_excludes_noncomparable_early_dates(self):
        stamps=[{"date":"2026-11-01"},{"date":"2026-11-10"},{"date":"2026-11-13"}]
        self.assertIsNone(baseline(stamps,7))
        self.assertEqual(baseline(stamps,30),None)
        self.assertEqual(baseline([{"date":"2026-11-06"},{"date":"2026-11-13"}],7)["date"],"2026-11-06")

    def test_score_uses_percentiles_not_subscriber_size(self):
        rows=[{"status":"ready","weightedViews":(i+1)*2000,"interactions":(i+1)*100,
               "engagementDenominator":(i+1)*2000,"subscribers":10**i} for i in range(5)]
        score_rows(rows)
        self.assertTrue(all(isinstance(r.get("impactScore"),float) for r in rows))
        self.assertGreater(rows[-1]["impactScore"],rows[0]["impactScore"])
        self.assertEqual(rows[0]["peerCount"],5)
        self.assertAlmostEqual(rows[-1]["engagementRate"],5)
        rows2=rows[:4]
        for r in rows2:r["status"]="ready"
        score_rows(rows2)
        self.assertTrue(all(r["status"]=="insufficient_peers" for r in rows2))

    def test_channel_views_not_conflated_with_video_views(self):
        day0={"date":"2026-11-06","channels":[{"id":"one","partial":False,
              "videos":[{"id":"a","kind":"long","publishedAt":"2026-11-01","views":1000,"likes":10,"comments":1}]}]}
        day1={"date":"2026-11-13","channels":[{"id":"one","partial":False,
              "videos":[{"id":"a","kind":"long","publishedAt":"2026-11-01","views":4000,"likes":80,"comments":4}]}]}
        roster=[{"id":"one","name":"One","subs":100000,"v7":9000,"v30":30000}]
        trends={"channels":{"one":{"deltas":{"7":{"views":12000,"baseDate":"2026-11-06",
                                                  "latestDate":"2026-11-13"}}}}}
        row=youtube_rankings(roster,[day0,day1],trends,{"growthAsOf":"2026-11-09"})["7"]["all"][0]
        self.assertEqual(row["visibility"],12000)
        self.assertEqual(row["weightedViews"],9000)
        self.assertEqual(row["views"],3000)
        self.assertEqual(row["status"],"insufficient_peers")

    def test_instagram_recent_reels_are_provisional_only(self):
        source={"capturedAt":"2026-11-13","profiles":[{"handle":"someone","stale":False}],
                "reels":[{"handle":"someone","date":"2026-11-12","views":2200,"likes":40,"comments":2}]}
        profiles=[{"handle":"someone","name":"Someone","benchmark":False}]
        r=instagram_rankings([],source,profiles)["7"][0]
        self.assertEqual(r["previewViews"],2200)
        self.assertIsNone(r["visibility"])
        self.assertIsNone(r["impactScore"])
        self.assertEqual(r["status"],"pending_baseline")

    def test_global_requires_both_independent_scores(self):
        yt={"7":{"all":[{"key":"one","name":"Same","impactScore":60,"snapshotDate":"2026-11-13"}],
                 "long":[],"brief":[]},"30":{"all":[],"long":[],"brief":[]}}
        ig={"7":[{"name":"Same","impactScore":80,"snapshotDate":"2026-11-13"},{"name":"Else","impactScore":100}],
            "30":[]}
        ranked=combined_rankings(yt,ig)["7"]
        self.assertEqual(ranked[0]["impactScore"],70)
        ig["7"][0]["snapshotDate"]="2026-11-10"
        self.assertIsNone(combined_rankings(yt,ig)["7"][0]["impactScore"])
        ig["7"][0]["snapshotDate"]="2026-11-13"
        yt["7"]["all"][0]["impactScore"]=None
        self.assertIsNone(combined_rankings(yt,ig)["7"][0]["impactScore"])

    def test_integration(self):
        template=(ROOT/"rankings/template.html").read_text(encoding="utf-8")
        ui=(ROOT/"rankings/rankings.js").read_text(encoding="utf-8")
        pipeline=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text(encoding="utf-8")
        builder=(ROOT/"construir_panel.py").read_text(encoding="utf-8")
        nav=(ROOT/"dashboard_template.html").read_text(encoding="utf-8")
        self.assertIn("/*__RANKINGS_DATA__*/",template)
        self.assertIn("creator-rankings.html",pipeline)
        self.assertIn("data/youtube_video_history",pipeline)
        self.assertIn("rankings/test_rankings.py",pipeline)
        self.assertIn("creator-rankings.html",nav)
        self.assertIn("build_payload()",builder)
        for key in ('data-platform="youtube"','data-platform="instagram"','data-platform="combined"',
                    'data-days="7"','data-days="30"','data-platform','RANKING_DATA'):
            self.assertTrue(key in template or key in ui, key)
        # Full data can be absent when a workflow has just started; the builder
        # must still produce a structurally correct, transparent empty state.
        payload=build_payload()
        self.assertIn("youtube",payload)
        self.assertIn("instagram",payload)
        self.assertIn("combined",payload)
        self.assertEqual(payload["configuration"]["longWeight"],3)


if __name__ == "__main__":
    unittest.main(verbosity=2)
