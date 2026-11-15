"""Regression tests for the vidIQ backfill and dated YouTube previews."""
import sys, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from creator_rankings import read
from vidiq_provisional import (build_previews,daily_backfill,window,
                               recent_engagement,MIN_REACTION_VIEWS)
class VidIQPreviewTests(unittest.TestCase):
    def setUp(self):
        self.roster=[c for c in read(ROOT/"datos_dashboard.json",{}).get("creators",[])
                     if not c.get("benchmark")]
    def test_all_36_channels_have_measured_7_and_30day_deltas(self):
        self.assertEqual(len(self.roster),36)
        data=daily_backfill()
        self.assertEqual(len(data),36)
        preview=build_previews(self.roster)
        for period in ("7","30"):
            records=preview["windows"][period]
            self.assertEqual(len(records),36)
            self.assertEqual(len({r["key"] for r in records}),36)
            self.assertGreaterEqual(sum(isinstance(r.get("gainedViews"),int) for r in records),34)
            self.assertGreaterEqual(sum(isinstance(r.get("rating"),float) for r in records),18)
            self.assertTrue(all(r["rating"] is None or 0<=r["rating"]<=100 for r in records))
        self.assertEqual(preview["coverage"]["30"]["excludedAnomalies"],1)
    def test_broken_view_counter_is_anomaly_not_negative_growth(self):
        preview=build_previews(self.roster)
        for days in ("7","30"):
            record=next(r for r in preview["windows"][days] if r["name"]=="Chess Excelsior")
            self.assertIsNone(record["rating"])
            self.assertIsNone(record.get("gainedViews"))
            self.assertEqual(record["status"],"counter_anomaly")
    def test_measured_reach_and_progress_pepe(self):
        previews=build_previews(self.roster)
        row=next(r for r in previews["windows"]["30"] if r["name"]=="Pepe Cuenca")
        self.assertEqual(row["toDate"],"2026-11-15" if row["asOf"]=="2026-11-15" else "2026-11-14")
        self.assertGreater(row["gainedViews"],100000)
        self.assertIsNotNone(row["previousViews"])
        self.assertIsNotNone(row["progressPct"])
        self.assertIn(row["sourceEnd"],["vidIQ channel_stats","YouTube Data API v3"])
    def test_reaction_sample_is_not_period_gain(self):
        videos=[{"kind":"long","publishedAt":"2026-11-07","views":10000,
                 "likes":200,"comments":20},
                {"kind":"brief","publishedAt":"2026-11-01","views":5000,
                 "likes":100,"comments":10},
                {"kind":"long","publishedAt":"2025-01-01","views":99999,
                 "likes":9999,"comments":99}]
        sample=recent_engagement({"videos":videos,"partial":False},"2026-11-15")
        self.assertEqual(sample["n"],2)
        self.assertEqual(sample["weightedViews"],35000)
        self.assertEqual(sample["views"],15000)
        self.assertIn("Lifetime",sample["basis"])
        self.assertIsNone(recent_engagement({"videos":videos,"partial":True},"2026-11-15"))
    def test_window_detects_negative_views_and_catalog_edits(self):
        dates={"2026-11-01":{"views":20000,"subs":1000,"videos":100},
               "2026-11-08":{"views":19000,"subs":990,"videos":80}}
        sources={k:"vidIQ channel_stats" for k in dates}
        result=window(dates,sources,"2026-11-08",7)
        self.assertEqual(result["anomaly"],"negative_views")
        dates["2026-11-08"]["views"]=24000
        result=window(dates,sources,"2026-11-08",7)
        self.assertEqual(result["subs"],-10)
        self.assertIsNone(result["uploads"])
        self.assertEqual(result["anomaly"],"video_catalog_adjustment")
    def test_deploy_integration(self):
        main=(ROOT/"creator_rankings.py").read_text(encoding="utf8")
        template=(ROOT/"rankings/template.html").read_text(encoding="utf8")
        frontend=(ROOT/"rankings/vidiq.js").read_text(encoding="utf8")
        workflow=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text(encoding="utf8")
        self.assertIn('"vidiqPreview": vidIQ',main)
        self.assertIn('id="vidiqPanel"',template)
        self.assertIn("rankings/vidiq.js",template)
        self.assertIn("rankings/vidiq.js",workflow)
        self.assertIn("test_vidiq.py",workflow)
        self.assertIn('data-vidiq-sort="views"',template)
        self.assertIn('data-vidiq-sort="rating"',template)
        self.assertIn('data-vidiq-sort="progress"',template)
        self.assertIn("PROVISIONAL", (ROOT/"vidiq_provisional.py").read_text(encoding="utf8"))
if __name__=="__main__":unittest.main(verbosity=2)
