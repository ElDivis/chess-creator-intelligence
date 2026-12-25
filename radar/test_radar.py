"""Tests for evidence-bound Partnerships Opportunity Radar."""
import sys, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from creator_rankings import build_payload,read
from partnerships_radar import (
    build_radar,get_windows,consistency,recent_content,classify,explain,BUCKETS
)

class OpportunityRadarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.roster=read(ROOT/"datos_dashboard.json",{})
        ranking=build_payload()
        cls.previews={d:{r["key"]:r for r in rows}
                      for d,rows in ranking["vidiqPreview"]["windows"].items()}
        cls.payload=build_radar(ranking,cls.roster)

    def test_all_creators_and_categories_without_corporate_benchmark(self):
        data=self.payload
        expected={c["id"] for c in self.roster["creators"] if not c.get("benchmark")}
        self.assertEqual(data["creatorCount"],len(expected))
        self.assertCountEqual([c["id"] for c in data["creators"]],expected)
        self.assertEqual(sum(data["categories"].values()),len(expected))
        self.assertEqual(set(data["categories"]),set(BUCKETS))
        self.assertNotIn("Chess.com ES",[c["name"] for c in data["creators"]])
        for c in data["creators"]:
            self.assertIn(c["signal"],BUCKETS)
            self.assertEqual(c["platforms"]["instagram"],"awaiting_comparable_history")
            self.assertEqual(set(c["scores"]["byPeriod"]),{"7","30"})
            self.assertEqual(set(c["scores"]["verifiedByPeriod"]),{"7","30"})

    def test_no_fabricated_monthly_consistency(self):
        series = {"dates": {
            "2026-09-01": {"views": 10000},
            "2026-10-01": {"views": 12000},
            "2026-10-31": {"views": 14000},
        }, "sources": {}}
        self.assertEqual(consistency(series, 30)["status"], "pending_history")

        series["dates"]["2026-11-30"] = {"views": 16000}
        monthly = consistency(series, 30)
        self.assertEqual(monthly["status"], "observed")
        self.assertEqual([w["views"] for w in monthly["windows"]], [2000] * 3)

    def test_no_imputed_creator_rating_and_recommendations(self):
        for row in self.payload["creators"]:
            for period in ("7","30"):
                source=self.previews[period][row["id"]]
                self.assertEqual(row["scores"]["byPeriod"][period]["rating"],source["rating"])
                self.assertEqual(row["metrics"][period]["gainedViews"],source.get("gainedViews"))
            score=self.previews["30"][row["id"]]["rating"]
            self.assertEqual(row["scores"]["creator"]["rating"],score)
            for lang,missing,rated in (("es","no tiene cobertura suficiente","Creator Rating estimado"),
                                       ("en","coverage is insufficient","Estimated Creator Rating")):
                evidence=" ".join(row["evidence"][lang])
                self.assertEqual(missing in evidence,score is None,row["name"])
                self.assertEqual(rated in evidence,score is not None,row["name"])
            for days in ("7","30"):
                result=row["consistency"][days]
                if result["status"]=="observed":
                    self.assertEqual(len(result["windows"]),3)
                    self.assertTrue(all(w["views"]>=1000 for w in result["windows"]))
            # A counter correction can leave the rolling 30-day window.
            # Check every creator against the actual window, not a forever label.
            reach = row["metrics"]["30"]["gainedViews"]
            self.assertEqual(row["signal"] == "review_data",
                             reach is None or reach < 0, row["name"])
            self.assertGreaterEqual(len(row["evidence"]["es"]),4)
            self.assertEqual(len(row["evidence"]["es"]),len(row["evidence"]["en"]))
            self.assertEqual(row["recommendation"]["es"],
                             row["recommendation"]["es"].strip())

    def test_rolling_counter_correction_and_recovery(self):
        for reach, signal in [(None, "review_data"), (-1, "review_data"),
                              (0, "watch"), (25000, "watch")]:
            with self.subTest(reach=reach):
                self.assertEqual(classify({}, {"gainedViews": reach}, {}), signal)

    def test_consistency_requires_non_overlapping_windows(self):
        dates=["2026-10-25","2026-11-01","2026-11-08","2026-11-15"]
        series={"dates":dict(zip(dates,[
            {"views":100000,"subs":1000,"videos":10},
            {"views":110000,"subs":1010,"videos":11},
            {"views":120000,"subs":1020,"videos":12},
            {"views":130000,"subs":1030,"videos":13},
        ])),"sources":{d:"vidIQ" for d in dates}}
        weeks=get_windows(series,7,3)
        self.assertEqual([w["views"] for w in weeks],[10000,10000,10000])
        self.assertEqual(consistency(series,7)["pattern"],"stable")
        self.assertEqual(consistency(series,30)["status"],"pending_history")
        series["dates"]["2026-11-15"]["views"]=8000
        self.assertIsNone(get_windows(series,7,3))

    def test_recent_content_is_lifetime_sample_with_safe_links(self):
        row={"id":"c","partial":False,"videos":[
            {"id":"abcdefghijk","kind":"long","publishedAt":"2026-11-12","views":35000,"likes":1000,"comments":30},
            {"id":"12345678901","kind":"brief","publishedAt":"2026-11-13","views":10000,"likes":None,"comments":None},
            {"id":"zzzzzzzzzzz","kind":"long","publishedAt":"2026-07-01","views":1000000,"likes":50000,"comments":1000},
        ]}
        out=recent_content(row,"2026-11-15",{"abcdefghijk":{"title":"Un final explicado"}})
        self.assertEqual(out["n"],2)
        self.assertEqual(out["totalLifetimeViews"],45000)
        self.assertEqual(out["longShare"],77.8)
        self.assertEqual(out["topVideos"][0]["title"],"Un final explicado")
        self.assertNotIn("zzzzzzzzzzz",[v["id"] for v in out["topVideos"]])
        self.assertIn("NOT period-gained",out["basis"])
        row["partial"]=True
        self.assertEqual(recent_content(row,"2026-11-15",{})["status"],
                         "missing_or_partial")

    def test_triage_never_labels_unrated_high_reach_as_validated_partnership(self):
        p7={"progressPct":15}
        p30={"gainedViews":7_000_000,"progressPct":25,"rating":None}
        w={"status":"observed","pattern":"stable"}
        self.assertEqual(classify(p7,p30,w),"validate")
        p30.update(rating=83.5,confidence="low")
        self.assertNotEqual(classify(p7,p30,w),"explore")
        p30.update(confidence="medium")
        self.assertEqual(classify(p7,p30,w),"explore")
        self.assertEqual(classify({},{"gainedViews":None},w),"review_data")

    def test_build_pipeline_and_navigation(self):
        builder=(ROOT/"construir_panel.py").read_text(encoding="utf-8")
        home=(ROOT/"dashboard_template.html").read_text(encoding="utf-8")
        rank=(ROOT/"rankings/template.html").read_text(encoding="utf-8")
        short=(ROOT/"shortlist/template.html").read_text(encoding="utf-8")
        template=(ROOT/"radar/template.html").read_text(encoding="utf-8")
        js=(ROOT/"radar/radar.js").read_text(encoding="utf-8")
        workflow=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text(encoding="utf-8")
        self.assertIn("partnerships-radar.html",builder)
        self.assertIn("/*__RADAR_DATA__*/",template)
        self.assertIn("const RADAR_DATA=",template)
        for page in (home,rank,short):
            self.assertIn("partnerships-radar.html",page)
        self.assertIn("partnerships-radar.html",workflow)
        self.assertIn("radar/radar.js",workflow)
        self.assertIn("radar/test_radar.py",workflow)
        self.assertIn("campaign-shortlist.html?ids=",js)
        self.assertIn("document.documentElement.lang",js)
        self.assertIn("verifiedByPeriod?.[state.days]",js)
        self.assertIn("state.days===\"7\"",js)

if __name__=="__main__":
    unittest.main(verbosity=2)
