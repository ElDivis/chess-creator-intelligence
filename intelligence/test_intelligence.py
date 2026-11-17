"""Synthetic quality gates for daily video intelligence. No live API calls."""
from __future__ import annotations
import sys
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from intelligence.engine import (
    build_intelligence, recent_outliers, measured_delta, closest_observation,
    read_snapshots, comparable_peers,
)


def make_fixture(*, partial=False, peer_count=6):
    """Older comparable uploads at age 1, then a genuine recent breakout."""
    cid="UC_FAKE_CHANNEL"
    def item(vid, published, views, kind="long"):
        return {"id":vid,"publishedAt":published,"kind":kind,
                "views":views,"likes":20,"comments":2}
    peers=[item(f"peer{i}","2026-11-04",1000+i*100) for i in range(peer_count)]
    earlier={"date":"2026-11-05",
             "channels":[{"id":cid,"partial":False,"videos":peers}]}
    prior={"date":"2026-11-09","channels":[
        {"id":cid,"partial":False,
         "videos":peers+[item("viral01","2026-11-09",2100)]}]}
    latest={"date":"2026-11-10","channels":[
        {"id":cid,"partial":partial,
         "videos":peers+[item("viral01","2026-11-09",5000)]}]}
    creators=[{"id":cid,"name":"Example Creator","benchmark":False}]
    return creators,[earlier,prior,latest]


class IntelligenceTests(unittest.TestCase):
    def test_same_age_baseline_breakout_and_measured_delta(self):
        creators,snaps=make_fixture()
        rows,quality=recent_outliers(creators,snaps)
        viral=next(x for x in rows if x["id"]=="viral01")
        self.assertEqual(viral["sampleCount"],6)
        self.assertEqual(viral["medianAtSameAge"],1250)
        self.assertEqual(viral["outlierRatio"],4.0)
        self.assertEqual(viral["signal"],"breakout")
        self.assertEqual(viral["viewsGained24h"],2900)
        self.assertIsNone(viral["viewsGained72h"],"No matched 72h video snapshot")
        self.assertEqual(quality["breakouts"],1)
        self.assertEqual(viral["confidence"],"medium")

    def test_no_fake_outlier_when_peers_are_missing(self):
        creators,snaps=make_fixture(peer_count=2)
        rows,_=recent_outliers(creators,snaps)
        viral=next(x for x in rows if x["id"]=="viral01")
        self.assertEqual(viral["signal"],"insufficient_baseline")
        self.assertIsNone(viral["outlierRatio"])
        self.assertIsNone(viral["medianAtSameAge"])
        self.assertEqual(viral["sampleCount"],2)

    def test_partial_inventory_does_not_generate_outliers(self):
        creators,snaps=make_fixture(partial=True)
        rows,coverage=recent_outliers(creators,snaps)
        self.assertEqual(rows,[])
        self.assertEqual(coverage["eligibleVideos"],0)
        self.assertGreater(coverage["trackedVideos"],0)

    def test_no_invalid_deltas_and_no_benchmark_leak(self):
        versions={"2026-11-09":{"views":5000},"2026-11-10":{"views":2000}}
        self.assertIsNone(measured_delta(versions,"2026-11-10",1))
        self.assertIsNone(measured_delta(versions,"2026-11-10",3))
        creators,snaps=make_fixture()
        creators.append({"id":"benchmark","name":"Bench","benchmark":True})
        signal=build_intelligence(creators,snaps,{"windows":{"30":[
            {"key":creators[0]["id"],"name":"Example Creator",
             "gainedViews":200000,"progressPct":30,"asOf":"2026-11-10"},
            {"key":"benchmark","gainedViews":900000,"progressPct":100},
        ]}},market="en")
        self.assertEqual(signal["market"],"en")
        self.assertEqual(signal["briefing"]["breakouts"],1)
        self.assertEqual(signal["briefing"]["acceleratingChannels"],1)
        self.assertTrue(all(x.get("creatorId")!="benchmark" for x in signal["opportunities"]))
        self.assertEqual(signal["videoAsOf"],"2026-11-10")

    def test_no_snapshots_produces_no_misleading_alert(self):
        signal=build_intelligence([{"id":"id","name":"No data"}],[],{},market="es")
        self.assertEqual(signal["quality"]["snapshotCount"],0)
        self.assertEqual(signal["videos"],[])
        self.assertEqual(signal["briefing"]["breakouts"],0)
        self.assertTrue(signal["briefing"]["warnings"])

    def test_repo_build_wiring_and_privacy(self):
        panel=(ROOT/"construir_panel.py").read_text(encoding="utf-8")
        market=(ROOT/"markets/build.py").read_text(encoding="utf-8")
        workflow=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        template=(ROOT/"intelligence/template.html").read_text(encoding="utf-8")
        js=(ROOT/"intelligence/app.js").read_text(encoding="utf-8")
        self.assertIn('intelligence.html',panel)
        self.assertIn('intelligence.html',market)
        self.assertIn('cp intelligence.html site/intelligence.html',workflow)
        self.assertIn('cp markets/en/*.html site/markets/en/',workflow)
        self.assertIn('src="/intelligence/app.js"',template)
        self.assertIn("outlierRatio",js)
        self.assertNotIn("META_ACCESS_TOKEN",template)
        self.assertNotIn("TIKTOK_ADMIN_KEY",template)
        self.assertNotIn("/*__INTELLIGENCE_DATA__*/",(
            (ROOT/"intelligence.html").read_text(encoding="utf-8")
            if (ROOT/"intelligence.html").exists() else ""))

if __name__=="__main__":
    unittest.main(verbosity=2)
