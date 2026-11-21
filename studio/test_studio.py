from __future__ import annotations
import unittest,sys
from datetime import date,timedelta
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from studio.engine import CHANNEL,HANDLE,build_studio,platform_rows,community,opportunities

def youtube(day,videos,others=None):
    return {"date":day,"channels":[{"id":CHANNEL,"videos":videos}]+(others or [])}

def video(i,pub,views,title="Mate espectacular",kind="brief"):
    return {"id":f"video{i:06d}","publishedAt":pub,"views":views,
            "title":title,"kind":kind,"likes":10,"comments":2}
    
class StudioTests(unittest.TestCase):
    def test_exact_age_baseline_has_no_future_leakage(self):
        snaps=[]
        start=date(2026,11,1)
        for i in range(10):
            d=start+timedelta(days=i)
            peers=[video(j,(start+timedelta(days=j)).isoformat(),1000+(i-j)*100)
                   for j in range(i+1)]
            snaps.append(youtube(d.isoformat(),peers))
        p=platform_rows(snaps,"youtube")
        r=next(v for v in p["videos"] if v["id"]=="video000006")
        self.assertEqual(r["milestones"]["3"]["views"],1300)
        self.assertEqual(r["milestones"]["3"]["peers"],6)
        self.assertEqual(r["milestones"]["3"]["median"],1300)
        self.assertEqual(r["milestones"]["3"]["ratio"],1)
        self.assertIsNone(r["milestones"]["7"]["views"])
        self.assertEqual(r["delta1"],100)
    def test_missing_captures_and_counter_revisions(self):
        initial=youtube("2026-11-02",[video(0,"2026-11-01",1000)])
        latest=youtube("2026-11-04",[video(0,"2026-11-01",900)])
        row=platform_rows([initial,latest],"youtube")["videos"][0]
        self.assertIsNone(row["delta1"])
        self.assertEqual(row["milestones"]["1"]["views"],1000)
        self.assertEqual(row["milestones"]["3"]["views"],900)
        self.assertIsNone(row["milestones"]["3"]["ratio"])
    def test_only_owner_and_public_fields(self):
        snap=youtube("2026-11-02",[dict(video(0,"2026-11-01",1000),retention=75,privateSecret="SECRET")],
                     [{"id":"other","videos":[video(1,"2026-11-01",999999)]}])
        ig={"date":"2026-11-02","profiles":{HANDLE:{"followers":1000}},
            "reels":{"a":{"handle":HANDLE,"id":"IGpublic","published":"2026-11-01","views":5000,"saved":200},
            "b":{"handle":"other","id":"IGother","published":"2026-11-01","views":900000}}}
        d=build_studio([snap],[],[ig],{})
        self.assertEqual(d["youtube"]["currentCount"],1)
        self.assertEqual(d["instagram"]["currentCount"],1)
        self.assertNotIn("SECRET",str(d))
        self.assertNotIn("'saved':",str(d))
        self.assertNotIn("'retention':",str(d))
        self.assertEqual(d["instagram"]["videos"][0]["title"],"")
    def test_community_deltas_exactly_seven_days(self):
        a={"date":"2026-11-01","channels":[{"id":CHANNEL,"subs":39000,"views":10000}]}
        b={"date":"2026-11-08","channels":[{"id":CHANNEL,"subs":39000,"views":17000}]}
        result=community([a,b],[])["youtube"]
        self.assertEqual(result["views7"],7000)
        self.assertEqual(result["followers7"],0)
        self.assertIsNone(community([b],[])["youtube"]["views7"])
    def test_no_private_or_unsafe_opportunity_links(self):
        item={"type":"cross_market_editorial_test","nameEs":"Tema","sources":[
            {"title":"a","url":"https://www.youtube.com/watch?v=abcdefghijk","outlierRatio":2},
            {"title":"b","url":"javascript:alert(1)","outlierRatio":42}]}
        self.assertEqual(len(opportunities({"contentOpportunities":[item]})[0]["sources"]),1)
    def test_build_and_assets(self):
        self.assertIn("build_studio(",(ROOT/"construir_panel.py").read_text())
        template=(ROOT/"studio/template.html").read_text()
        self.assertIn("/*__STUDIO_DATA__*/",template)
        self.assertIn("/studio/app.js",template)
        wf=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        self.assertIn("cp divis-studio.html site/divis-studio.html",wf)
        self.assertIn("python studio/test_studio.py",wf)

if __name__=="__main__":
    unittest.main(verbosity=2)
