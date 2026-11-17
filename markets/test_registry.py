"""Market registry validation without external API credentials."""
import sys, tempfile, unittest, json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from markets.registry import validate_registry,prepare_draft,normalize_draft

VID="UC"+"A"*22
class RegistryTests(unittest.TestCase):
    def test_current_registry_and_isolation(self):
        doc=json.loads((ROOT/"markets/registry.json").read_text(encoding="utf-8"))
        validate_registry(doc)
        self.assertEqual({x["code"] for x in doc["markets"]},{"es","en"})
        self.assertTrue(all(x["status"]=="active" for x in doc["markets"]))

    def test_draft_is_not_published_and_roster_has_no_fake_metrics(self):
        with tempfile.TemporaryDirectory() as tmp:
            base=Path(tmp)
            (base/"markets").mkdir()
            (base/"markets"/"registry.json").write_text(
                (ROOT/"markets"/"registry.json").read_text(encoding="utf-8"),encoding="utf-8")
            entry=prepare_draft(base,"fr","Français","fr",
                {"channels":[{"id":VID,"name":"Mon créateur"}]})
            self.assertEqual(entry["status"],"draft")
            self.assertEqual(entry["publication"],"not_enabled")
            self.assertEqual(entry["route"],"/markets/fr/")
            saved=json.loads((base/entry["roster"]).read_text(encoding="utf-8"))
            self.assertEqual(saved["channels"][0]["url"],f"https://www.youtube.com/channel/{VID}")
            self.assertNotIn("subs",saved["channels"][0])
            self.assertNotIn("views",saved["channels"][0])
            updated=validate_registry(json.loads(
                (base/"markets"/"registry.json").read_text(encoding="utf-8")))
            self.assertEqual(len(updated["markets"]),3)
            with self.assertRaises(ValueError):
                prepare_draft(base,"fr","Duplicate","fr",{"channels":[{"id":VID,"name":"C"}]})

    def test_reject_directory_traversal_and_invalid_ids(self):
        for code in ("../de","fr/../../x","ab_01","es"):
            with self.assertRaises(ValueError):
                normalize_draft(code,"New market","fr",[{"id":VID,"name":"C"}])
        with self.assertRaises(ValueError):
            normalize_draft("de","Deutsch","de",[{"id":"bad","name":"Bad"}])
        with self.assertRaises(ValueError):
            normalize_draft("de","Deutsch","de",[
                {"id":VID,"name":"First"},{"id":VID,"name":"Duplicate"}])
        with self.assertRaises(ValueError):
            validate_registry({"version":1,"markets":[
                {"code":"es","name":"Español","language":"es","status":"active",
                 "route":"/../../","roster":"datos_dashboard.json"},
                {"code":"en","name":"English","language":"en","status":"active",
                 "route":"/markets/en/","roster":"markets/en/roster.json"}]})

if __name__=="__main__":unittest.main(verbosity=2)
