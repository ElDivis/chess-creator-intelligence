"""Offline regression tests for public Instagram formats and private owner insights."""
import sys
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import actualizar_instagram as ig
import registrar_instagram_historico as history
import capturar_meta_insights as own

PROFILE={"handle":"eldivis","name":"Divis","benchmark":False}

class MetaTests(unittest.TestCase):
    def test_reels_and_posts_not_mixed(self):
        source={"id":"17910000000000001","caption":"Post","media_type":"CAROUSEL_ALBUM",
            "media_product_type":"FEED","permalink":"https://www.instagram.com/p/ABCdef12/",
            "timestamp":"2026-11-15T09:00:00+0000","like_count":100,"comments_count":5}
        post=ig.normalize_post(source,PROFILE)
        self.assertEqual(post["mediaType"],"CAROUSEL_ALBUM")
        self.assertIsNone(post["views"])
        self.assertIsNone(ig.normalize(source,PROFILE))
        reel=dict(source,media_type="VIDEO",media_product_type="REELS",
                  permalink="https://www.instagram.com/reel/ABCdef12/",view_count=2500)
        self.assertIsNone(ig.normalize_post(reel,PROFILE))
        self.assertEqual(ig.normalize(reel,PROFILE)["views"],2500)
        image=dict(source,media_type="IMAGE",view_count=999)
        self.assertIsNone(ig.normalize_post(image,PROFILE)["views"],
                          "Photo impressions must never be invented from view_count")

    def test_daily_history_preserves_separate_feed_metrics(self):
        doc={"capturedAt":"2026-11-16",
             "profiles":[{"handle":"eldivis","followers":15000,"mediaCount":500,
                           "stale":False,"completeWindow":True}],
             "reels":[{"handle":"eldivis","id":"R1","mediaId":"17920000000000001","date":"2026-11-15",
                       "views":4000,"likes":100,"comments":10}],
             "posts":[{"handle":"eldivis","mediaId":"17910000000000001","date":"2026-11-15",
                       "mediaType":"IMAGE","views":None,"likes":120,"comments":3}]}
        snap=history.current_snapshot(doc)
        self.assertEqual(len(snap["reels"]),1)
        self.assertEqual(len(snap["posts"]),1)
        self.assertIsNone(snap["posts"]["eldivis/17910000000000001"]["views"])
        self.assertEqual(snap["posts"]["eldivis/17910000000000001"]["likes"],120)

    def test_owner_permissions_and_metrics(self):
        original=(own.TOKEN,own.IG_ID,own.graph)
        try:
            own.TOKEN="mock-access";own.IG_ID="17841400501150826"
            def deny(path,params):
                raise own.GraphFailure(200,400)
            own.graph=deny
            result=own.collect()
            self.assertEqual(result["status"],"permissions_required")
            self.assertEqual(result["media"],[])
            def allow(path,params):
                if path.endswith("/insights"):
                    return {"data":[{"values":[{"end_time":"2026-11-15T00:00:00+0000",
                                                "value":1234}]}]}
                if path.endswith("/media"):
                    return {"data":[{"id":"17910000000000001","media_type":"IMAGE",
                                     "timestamp":"2026-11-14T00:00:00+0000"}]}
                return {"saved_count":22,"shares_count":12,"total_views_count":0}
            own.graph=allow
            result=own.collect()
            self.assertEqual(result["status"],"available")
            self.assertTrue(result["metrics"]["reach"]["values"])
            self.assertEqual(result["media"][0]["saved"],22)
            self.assertEqual(result["media"][0]["shares"],12)
        finally:
            own.TOKEN,own.IG_ID,own.graph=original

    def test_private_path_is_not_bundled_as_public_data(self):
        workflow=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        self.assertIn("capturar_meta_insights.py",workflow)
        self.assertIn("instagram/meta-private.html",workflow)
        self.assertIn("/api/meta/insights",workflow)
        public=(ROOT/"construir_panel.py").read_text()
        self.assertNotIn("instagram_owner_insights",public)
        self.assertNotIn("capturar_meta_insights",public)
        worker=(ROOT/"tiktok/worker.js").read_text()
        self.assertIn("await seal(stored,env)",worker)
        self.assertIn("await requireAdmin(request,env)",worker)

if __name__=="__main__":
    unittest.main(verbosity=2)
