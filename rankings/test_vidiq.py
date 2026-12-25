"""Regression tests for the vidIQ backfill and dated YouTube previews."""
import sys, unittest
from collections import Counter
from datetime import date, timedelta
from unittest.mock import patch
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from creator_rankings import archive_snapshots, read
from vidiq_provisional import (build_previews,daily_backfill,window,
                               recent_engagement,weight_model,sample_diagnostic,
                               subscriber_uncertainty)
class VidIQPreviewTests(unittest.TestCase):
    def test_live_windows_match_the_available_counters(self):
        roster=[c for c in read(ROOT/"datos_dashboard.json",{})["creators"]
                if not c.get("benchmark")]
        expected={c["id"] for c in roster}
        self.assertTrue(expected)
        self.assertEqual(len(expected),len(roster))
        data=daily_backfill()
        self.assertEqual(set(data),expected)
        preview=build_previews(roster)
        inventory=archive_snapshots("youtube_video_history")[-1]
        samples={c["id"]:c for c in inventory["channels"]}
        for period in ("7","30"):
            rows=preview["windows"][period]
            coverage=preview["coverage"][period]
            self.assertCountEqual([r["key"] for r in rows],expected)
            self.assertEqual(coverage["statuses"],Counter(r["status"] for r in rows))
            self.assertEqual(coverage["excludedAnomalies"],coverage["statuses"].get("counter_anomaly",0))
            self.assertEqual(coverage["channelVisibility"],sum(r.get("gainedViews") is not None for r in rows))
            self.assertEqual(coverage["provisionalRatings"],sum(r["rating"] is not None for r in rows))
            print(f'{period}d: {coverage["channelVisibility"]}/{len(rows)} measured, '
                  f'{coverage["provisionalRatings"]} provisional, {coverage["statuses"]}')
            for row in rows:
                with self.subTest(period=period,channel=row["key"]):
                    self.check_window(row,data[row["key"]],int(period),samples.get(row["key"]),inventory["date"])

    def check_window(self,row,series,days,video_sample,video_date):
        # Reconstruct the expected delta from the source, independently of window().
        dates=series["dates"]
        end=max(dates)
        self.assertEqual(row["asOf"],end)
        def base(day,span):
            target=date.fromisoformat(day)-timedelta(days=span)
            return max((d for d in dates if 0<=(target-date.fromisoformat(d)).days<=2),default=None)
        start=base(end,days)
        if not start or dates[end]["views"]<dates[start]["views"]:
            self.assertEqual(row["status"],"counter_anomaly" if start else "missing_baseline")
            self.assertIsNone(row.get("gainedViews"))
            self.assertIsNone(row["rating"])
            return
        self.assertEqual((row["fromDate"],row["toDate"]),(start,end))
        self.assertEqual(row["sourceEnd"],series["sources"][end])
        self.assertIn(row["sourceEnd"],("vidIQ channel_stats","YouTube Data API v3"))
        gain=dates[end]["views"]-dates[start]["views"]
        self.assertEqual(row["gainedViews"],gain)
        before=base(start,days)
        previous=dates[start]["views"]-dates[before]["views"] if before else None
        if previous is None or previous<0:
            self.assertIsNone(row["previousViews"])
            self.assertIsNone(row.get("progressPct"))
            self.assertIsNone(row["rating"])
            self.assertEqual(row["status"],"missing_previous_period")
            return
        self.assertEqual(row["previousViews"],previous)
        self.assertEqual(row["progressPct"],round(100*(gain-previous)/max(previous,1000),1))
        if row.get("growth90") is not None:
            self.assertGreaterEqual(row["growth90"]["gainedViews"],0)
        thirty=base(end,30)
        reach=dates[end]["views"]-dates[thirty]["views"] if thirty else None
        sample=recent_engagement(video_sample,video_date)
        if sample:
            sample["sampleToChannelRatio"]=round(sample["views"]/reach,4) if reach and reach>0 else 0
        uploads=[dates[d].get("videos") for d in (before,start,end)]
        if None in uploads or uploads!=sorted(uploads):
            reason="unreliable_upload_count"
        elif any(dates[d].get("subs") is None for d in (start,end)):
            reason="missing_subscriber_change"
        else:
            reason=sample_diagnostic(sample,reach)
        if reason:
            self.assertEqual(row["status"],reason)
            self.assertIsNone(row["rating"])
            return
        self.assertEqual(row["status"],"provisional")
        self.assertEqual(row["observedEngagement"],sample)
        self.assertTrue(0<=row["rating"]<=100)
        self.assertTrue(0<=row["partnershipsImpact"]<=100)
        self.assertIn("impactDimensions",row)
        self.assertIn(row["confidence"],("low","medium"))
        self.assertIn("weightSensitivity",row)
        self.assertIn("subscriberRounding",row)

    def test_creator_can_qualify_and_lose_coverage_without_imputation(self):
        # Fixed evidence, independent of anyone's future activity or ranking.
        end=date(2026,12,24)
        points={(end-timedelta(days=i)).isoformat():
                {"views":1_000_000-i*10000,"subs":10000-i,"videos":200-i}
                for i in [0,7,14,30,60]}
        data={"a":{"dates":points,"sources":{d:"YouTube Data API v3" for d in points}}}
        def preview(count,views=20000):
            videos=[{"kind":"brief","publishedAt":end.isoformat(),"views":views,
                     "likes":100,"comments":4} for _ in range(count)]
            snap={"date":end.isoformat(),"channels":[{"id":"a","videos":videos}]}
            with patch("vidiq_provisional.daily_backfill",return_value=data), \
                 patch("vidiq_provisional.archive_snapshots",return_value=[snap]):
                return build_previews([{"id":"a","name":"Example"}])["windows"]
        for count,views,status in [(2,50000,"too_few_videos"),(3,14000,"unrepresentative_sample"),
                                   (3,15000,"provisional")]:
            for period,rows in preview(count,views).items():
                row=rows[0]
                self.assertEqual(row["status"],status)
                self.assertEqual(row["gainedViews"],int(period)*10000)
                self.assertEqual(row["rating"] is not None,status=="provisional")
        del points["2026-12-17"]
        windows=preview(3)
        self.assertEqual(windows["7"][0]["status"],"missing_baseline")
        self.assertIsNone(windows["7"][0].get("gainedViews"))
        self.assertIsNone(windows["7"][0]["rating"])
        self.assertEqual(windows["30"][0]["status"],"provisional")
        points["2026-12-17"]={"views":1_000_001,"subs":9993,"videos":193}
        weekly=preview(3)["7"][0]
        self.assertEqual(weekly["status"],"counter_anomaly")
        self.assertIsNone(weekly["rating"])
        self.assertIsNone(weekly.get("gainedViews"))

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
