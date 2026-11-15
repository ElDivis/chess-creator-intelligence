"""Creator Rating 4.0: deterministic synthetic cases and deployment integration."""
import sys
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from creator_rating import (rubric,evaluate,platform_ratings,global_ratings,
                            build_ratings,WEIGHTS)

def video(id, published, views, likes, comments, kind="long"):
    return {"id":id,"publishedAt":published,"kind":kind,
            "views":views,"likes":likes,"comments":comments}

def sample():
    d0={"date":"2026-10-31","channels":[{"id":"c1","views":1_000_000,"partial":False,
        "videos":[video("a","2026-10-30",10000,200,10)]}]}
    d1={"date":"2026-11-07","channels":[{"id":"c1","views":1_020_000,"partial":False,
        "videos":[video("a","2026-10-30",15000,360,18),
                  video("b","2026-11-04",8000,200,10)]}]}
    d2={"date":"2026-11-14","channels":[{"id":"c1","views":1_050_000,"partial":False,
        "videos":[video("a","2026-10-30",19000,450,22),
                  video("b","2026-11-04",13000,340,20),
                  video("c","2026-11-12",10000,250,15)]}]}
    return [d0,d1,d2]

def insta_snapshots():
    def reel(id, date, views, likes, comments):
        return {"handle":"pepe_cuenca","id":id,"published":date,
                "views":views,"likes":likes,"comments":comments}
    items=[
       {"date":"2026-10-31","profiles":{"pepe_cuenca":{"completeWindow":True}},
         "reels":{"a":reel("a","2026-10-30",10000,200,10)}},
       {"date":"2026-11-07","profiles":{"pepe_cuenca":{"completeWindow":True}},
         "reels":{"a":reel("a","2026-10-30",15000,360,18),
                  "b":reel("b","2026-11-04",8000,200,10)}},
       {"date":"2026-11-14","profiles":{"pepe_cuenca":{"completeWindow":True}},
         "reels":{"a":reel("a","2026-10-30",19000,450,22),
                  "b":reel("b","2026-11-04",13000,340,20),
                  "c":reel("c","2026-11-12",10000,250,15)}}]
    return items

class CreatorRatingTests(unittest.TestCase):
    def test_weights_and_clamping(self):
        self.assertEqual(sum(WEIGHTS.values()),1)
        self.assertEqual(WEIGHTS["progress"],.35)
        values=rubric(100_000,50_000,.04,4,3,7,weighted_views=300_000)
        self.assertTrue(all(0<=x<=100 for x in values.values()))
        self.assertEqual(values["progress"],100)
        self.assertGreater(values["visibility"],60)
        self.assertGreater(values["engagement"],35)
        # Subscriber counts are not an argument to the score, by design.

    def test_youtube_score_requires_comparable_progress(self):
        snaps=sample()
        self.assertEqual(evaluate(snaps[:2],"c1",7,"youtube")["status"],"pending_progress")
        result=evaluate(snaps,"c1",7,"youtube")
        self.assertEqual(result["status"],"rated")
        self.assertEqual(result["reachGained"],30_000)
        self.assertEqual(result["priorReachGained"],20_000)
        self.assertEqual(result["progressPercent"],50)
        self.assertEqual(result["posts"],1)
        self.assertEqual(result["previousPosts"],1)
        self.assertEqual(result["weightedSampleViews"],57000)
        self.assertTrue(0<=result["rating"]<=100)
        self.assertIsNone(result["ratingChange"])

    def test_coverage_is_not_a_rating_penalty(self):
        snaps=sample()
        result=evaluate(snaps,"c1",7,"youtube")
        self.assertEqual(result["confidence"],"medium")
        # Raise observed-video traffic share without changing channel counter.
        high=sample()
        high[-1]["channels"][0]["videos"][0]["views"]=25_000
        higher=evaluate(high,"c1",7,"youtube")
        self.assertEqual(higher["confidence"],"high")
        self.assertIsNotNone(higher["rating"])

    def test_ig_real_reels_not_followers(self):
        snaps=insta_snapshots()
        result=evaluate(snaps,"pepe_cuenca",7,"instagram")
        self.assertEqual(result["status"],"rated")
        self.assertEqual(result["reachGained"],19_000)
        self.assertEqual(result["priorReachGained"],13_000)
        self.assertIn("dimensions",result)
        self.assertTrue(result["rating"]>0)

    def test_partial_or_missing_engagement_is_not_zero_rating(self):
        snaps=sample()
        snaps[-1]["channels"][0]["partial"]=True
        self.assertIsNone(evaluate(snaps,"c1",7,"youtube")["rating"])
        snaps=sample()
        for v in snaps[-1]["channels"][0]["videos"]:
            v["likes"]=None
        res=evaluate(snaps,"c1",7,"youtube")
        self.assertEqual(res["status"],"missing_engagement")
        self.assertIsNone(res["rating"])

    def test_global_really_requires_both_platforms(self):
        yt=platform_ratings(sample(),["c1"],7,"youtube")
        ig=platform_ratings(insta_snapshots(),["pepe_cuenca"],7,"instagram")
        combined=global_ratings(yt,ig,{"c1":"Pepe Cuenca"},{"pepe_cuenca":"Pepe Cuenca"},7)
        result=combined["c1"]
        self.assertEqual(result["status"],"rated")
        self.assertAlmostEqual(result["rating"],round((yt["c1"]["rating"]+ig["pepe_cuenca"]["rating"])/2,1))
        self.assertEqual(result["platforms"]["youtube"],yt["c1"]["rating"])
        self.assertEqual(result["platforms"]["instagram"],ig["pepe_cuenca"]["rating"])
        ig["pepe_cuenca"]["rating"]=None
        self.assertIsNone(global_ratings(yt,ig,{"c1":"Pepe Cuenca"},
                                         {"pepe_cuenca":"Pepe Cuenca"},7)["c1"]["rating"])

    def test_real_repository_and_ui_wiring(self):
        payload=build_ratings([],[])
        self.assertIn("youtube",payload)
        template=(ROOT/"rankings/template.html").read_text(encoding="utf-8")
        frontend=(ROOT/"rankings/rating.js").read_text(encoding="utf-8")
        pipeline=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text(encoding="utf-8")
        builder=(ROOT/"creator_rankings.py").read_text(encoding="utf-8")
        self.assertIn('id="ratingPanel"',template)
        self.assertIn('id="ratingCards"',template)
        self.assertIn('id="ratingHistory"',template)
        self.assertIn('src="/rankings/rating.js"',template)
        self.assertIn("rating4",builder)
        self.assertIn("rankings/rating.js",pipeline)
        self.assertIn("python rankings/test_rating.py",pipeline)
        self.assertIn("ratingChange",frontend)
        self.assertIn("dimensions",frontend)

if __name__=="__main__":
    unittest.main(verbosity=2)
