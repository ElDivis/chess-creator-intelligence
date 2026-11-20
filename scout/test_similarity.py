"""Regression tests for non-dictionary multilingual headline vector similarity."""
import sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from scout.similarity import groups,tokens,normalize_title

def v(id,cid,title,market="en",date="2026-11-19"):
    return {"id":id,"creatorId":cid,"creator":cid,"title":title,
            "publishedAt":date,"market":market,"url":"https://www.youtube.com/watch?v="+id,
            "outlierRatio":None,"source":"monitored"}

class SimilarityTests(unittest.TestCase):
    def test_cross_lingual_concept_normalization(self):
        self.assertEqual(tokens("Ding sacrifica dama"),
                         tokens("Ding sacrifices queen"))
        self.assertIn("absence",tokens("Magnus no aparece hoy"))
        self.assertIn("absence",tokens("Magnus didn't show up"))
        self.assertIn("blunder",tokens("Grave error de Ding"))
        self.assertIn("blunder",tokens("Ding blunder"))

    def test_find_novel_shared_headline_without_dictionary_event(self):
        a=v("abcdefghijk","CA","Ding comete error grave Nepo","es")
        b=v("12345678901","CB","Nepo Ding blunder shocking","en")
        found=groups([a,b],"2026-11-20")
        self.assertEqual(len(found),1)
        self.assertEqual(found[0]["status"],"similar_title_candidate")
        self.assertTrue(found[0]["crossMarket"])
        self.assertIn("review",found[0]["warning"].lower())
        self.assertIsNone(found[0].get("probability"))
        self.assertEqual(found[0]["creatorCount"],2)

    def test_does_not_group_generic_or_opposing_events(self):
        a=v("abcdefghijk","CA","Magnus Carlsen loses again","es")
        b=v("12345678901","CB","Magnus Carlsen wins again","en")
        self.assertEqual(groups([a,b],"2026-11-20"),[])
        c=v("12345678901","CB","Best chess openings today","en")
        d=v("zzzzzzzzzzz","CD","Best chess openings ever","en")
        self.assertEqual(groups([c,d],"2026-11-20"),[])
        self.assertEqual(groups([a,{**b,"creatorId":"CA"}],"2026-11-20"),[])
        self.assertEqual(groups([a,{**b,"publishedAt":"2026-10-20"}],"2026-11-20"),[])

    def test_no_duplicate_known_event(self):
        a=v("abcdefghijk","CA","Bibisara esperando a Magnus","es")
        b=v("12345678901","CB","Carlsen didn't show","en")
        self.assertEqual(groups([a,b],"2026-11-20"),[])

    def test_deterministic_and_limited(self):
        items=[v(f"abcdefgh{i:03d}","CREATOR"+str(i),
                 "Ding Nepo blunder shocking"+str(i),
                 "en" if i%2 else "es") for i in range(20)]
        a=groups(items,"2026-11-20",limit=5)
        self.assertLessEqual(len(a),5)
        self.assertEqual(a,groups(items,"2026-11-20",limit=5))

if __name__=="__main__":
    unittest.main(verbosity=2)
