"""Regression tests for the vidIQ backfill and dated YouTube previews."""
import sys, unittest
from datetime import date
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from creator_rankings import read
from vidiq_provisional import (build_previews,daily_backfill,window,
                               recent_engagement,MIN_REACTION_VIEWS,weight_model,sample_diagnostic,
                               subscriber_uncertainty)
class VidIQPreviewTests(unittest.TestCase):
    def setUp(self):
        self.roster=[c for c in read(ROOT/"datos_dashboard.json",{}).get("creators",[])
                     if not c.get("benchmark")]
    def test_all_active_channels_have_measured_7_and_30day_deltas(self):
        expected={c["id"] for c in self.roster}
        self.assertEqual(len(expected),len(self.roster))
        data=daily_backfill()
        self.assertEqual(set(data),expected)
        preview=build_previews(self.roster)
        for period in ("7","30"):
            records=preview["windows"][period]
            self.assertCountEqual([r["key"] for r in records],expected)
            self.assertGreaterEqual(sum(isinstance(r.get("gainedViews"),int) for r in records),34)
            self.assertGreaterEqual(sum(isinstance(r.get("rating"),float) for r in records),12)
            self.assertTrue(all(r["rating"] is None or 0<=r["rating"]<=100 for r in records))
        for record in preview["windows"]["30"]:
            if record["rating"] is not None:
                self.assertTrue(0 <= record["partnershipsImpact"] <= 100)
                self.assertIn("impactDimensions",record)
            if record.get("growth90") is not None:
                self.assertGreaterEqual(record["growth90"]["gainedViews"],0)
        # Live windows recover as old counter anomalies age out.
        for period in ("7","30"):
            anomalous=[r for r in preview["windows"][period] if r["status"]=="counter_anomaly"]
            self.assertEqual(preview["coverage"][period]["excludedAnomalies"],len(anomalous))
            for record in anomalous:
                self.assertIsNone(record["rating"])
                self.assertIsNone(record.get("gainedViews"))
        self.assertGreater(preview["coverage"]["30"]["provisionalRatings"],0)
        self.assertLess(preview["coverage"]["30"]["provisionalRatings"],len(expected))
        self.assertIn("unrepresentative_sample",preview["coverage"]["30"]["statuses"])
    def test_counter_anomaly_is_withheld_until_its_window_recovers(self):
        # Live source counters can recover: do not freeze an anomalous status.
        # Negative counter windows must remain excluded, while a subsequent
        # nonnegative measured window may legitimately report gained views.
        preview=build_previews(self.roster)
        for days in ("7","30"):
            for record in preview["windows"][days]:
                if record["status"]=="counter_anomaly":
                    self.assertIsNone(record["rating"])
                    self.assertIsNone(record.get("gainedViews"))
                elif record.get("gainedViews") is not None:
                    self.assertGreaterEqual(record["gainedViews"],0)
    def test_measured_reach_and_progress_pepe(self):
        previews=build_previews(self.roster)
        row=next(r for r in previews["windows"]["30"] if r["name"]=="Pepe Cuenca")
        # This series updates daily. Never freeze an expected as-of date.
        self.assertEqual(row["toDate"],row["asOf"])
        self.assertLess(row["fromDate"],row["toDate"])
        self.assertGreaterEqual((date.fromisoformat(row["toDate"])-
                                 date.fromisoformat(row["fromDate"])).days,30)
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
    def test_extreme_scores_require_representative_evidence(self):
        data=build_previews(self.roster)
        for days in ("7","30"):
            records={r["name"]:r for r in data["windows"][days]}
            for name in ("Sergio Chero","Ajedrez con Germán","NeedHelpChess","JaqueMati"):
                self.assertIsNone(records[name]["rating"],name)
                self.assertIsNotNone(records[name].get("gainedViews"),name)
            self.assertIsNotNone(records["Reydama"]["rating"])
            self.assertIn(records["Reydama"]["confidence"],("low","medium"))
            self.assertIn("weightSensitivity",records["Reydama"])
            self.assertIn("subscriberRounding",records["Reydama"])

    def test_evidence_driven_multiplier_and_engagement_contribution(self):
        vids=[{"kind":"long","publishedAt":"2026-11-12","views":30000,
               "likes":1000,"comments":40},
              {"kind":"long","publishedAt":"2026-11-13","views":15000,
               "likes":500,"comments":20},
              {"kind":"brief","publishedAt":"2026-11-14","views":5000,
               "likes":100,"comments":3}]
        sample=recent_engagement({"videos":vids,"partial":False},"2026-11-15")
        sample["sampleToChannelRatio"]=.2
        current={"views":250000,"subs":200,"uploads":3}
        previous={"views":200000,"subs":150,"uploads":3}
        one=weight_model(sample,current,previous,30,1)
        three=weight_model(sample,current,previous,30,3)
        self.assertTrue(0<=three["partnershipsImpact"]<=100)
        self.assertIn("longFormCapacity",three["impactDimensions"])
        self.assertGreater(three["momentumScore"],0)
        self.assertAlmostEqual(one["effectiveFormatMultiplier"],1.0)
        self.assertGreater(three["effectiveFormatMultiplier"],1.0)
        self.assertLess(three["effectiveFormatMultiplier"],3.0)
        self.assertEqual(sample_diagnostic(sample,current["views"]),None)
        self.assertAlmostEqual(sum(three["contributions"].values()),
                               three["rating"],delta=.15)
        self.assertAlmostEqual(three["reactionContribution"]+
                               three["communityContribution"],
                               three["contributions"]["engagement"],delta=.15)
        sample["sampleToChannelRatio"]=.001
        self.assertEqual(sample_diagnostic(sample,current["views"]),"unrepresentative_sample")

    def test_missing_reactions_reduce_completeness_and_withhold_grade(self):
        videos=[{"kind":"long","publishedAt":"2026-11-12","views":80000,"likes":None,"comments":None},
                {"kind":"brief","publishedAt":"2026-11-14","views":5000,"likes":100,"comments":10},
                {"kind":"brief","publishedAt":"2026-11-14","views":6000,"likes":100,"comments":5},
                {"kind":"brief","publishedAt":"2026-11-14","views":8000,"likes":100,"comments":5}]
        sample=recent_engagement({"videos":videos,"partial":False},"2026-11-15")
        sample["sampleToChannelRatio"]=.20
        self.assertLess(sample["interactionCompleteness"],.75)
        self.assertEqual(sample_diagnostic(sample,60000),"missing_interactions")

    def test_public_subscriber_rounding_has_visible_range(self):
        r=subscriber_uncertainty(136000,0,300000,75,0)
        self.assertEqual(r["precision"],1000)
        self.assertGreater(r["width"],0)
        self.assertGreaterEqual(r["range"][1],r["range"][0])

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
        self.assertIn('data-vidiq-sort="impact"',template)
        self.assertIn('data-vidiq-sort="momentum"',template)
        self.assertIn("partnershipsImpact",frontend)
        self.assertIn("PROVISIONAL", (ROOT/"vidiq_provisional.py").read_text(encoding="utf8"))
        self.assertIn("vdq-health",template)
        self.assertIn("fuentes y sensibilidad",frontend)
        self.assertIn("subscriberRounding",frontend)
if __name__=="__main__":unittest.main(verbosity=2)
