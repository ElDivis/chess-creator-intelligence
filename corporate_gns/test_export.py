import json
import tempfile
import unittest
from pathlib import Path
from build_snapshot import build, export_creator, export_signal, safe_yt_url

class ExportTest(unittest.TestCase):
    def fixtures(self, root):
        for market in ("es", "en"):
            folder = root if market == "es" else root / "markets" / "en"
            (folder / "data").mkdir(parents=True, exist_ok=True)
            (folder / "datos_dashboard.json").write_text(json.dumps({"creators": [
                {"id":"UC-example","name":"Creador prueba","subs":1200,"views":50000,
                 "url":"https://www.youtube.com/channel/UC-example","growthAsOf":"2026-11-23","v30":5000},
                {"id":"UC-corporate","name":"Chess.com ES","benchmark":True}
            ]}), encoding="utf-8")
            (folder / "data" / "youtube_trends.json").write_text(json.dumps({
                "capturedAt":"2026-11-23","channels":{"UC-example":{"subs":1250,
                "deltas":{"7":{"views":1000,"subs":50,"baseDate":"2026-11-16","latestDate":"2026-11-23"},"30":None}}}}), encoding="utf-8")
            (folder / "intelligence-feed.json").write_text(json.dumps({
                "market":market,"asOf":"2026-11-22","dataQuality":{"snapshotCount":14},
                "top3":[{"id":"video:test","creator":"Creador prueba","title":"Vídeo prueba",
                         "url":"https://www.youtube.com/watch?v=x","ratio":2.8,
                         "signal":"breakout","sourceDate":"2026-11-22"}],
                "newAlerts":[],"topics":[]}), encoding="utf-8")

    def test_public_only_and_both_markets(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);self.fixtures(root)
            p=build(root)
            self.assertEqual(p["schema"],1)
            for m in p["markets"].values():
                self.assertEqual(m["trackedCreators"],1)
                self.assertEqual(m["creators"][0]["growth"]["7"]["views"],1000)
                self.assertEqual(m["creators"][0]["growth"]["30"]["views"],5000)
                self.assertEqual(m["signals"][0]["ratio"],2.8)
            self.assertNotIn("UC-corporate",json.dumps(p))

    def test_untrusted_link_and_private_fields(self):
        self.assertIsNone(safe_yt_url("https://evil.example.com/password"))
        self.assertIsNone(export_signal({"url":"javascript:alert(1)","title":"x"}))
        row=export_creator({"id":"UC-test","name":"Name","privateBudget":"$1000"},
                           {"channels":{}},"es")
        self.assertNotIn("privateBudget",json.dumps(row))
        self.assertIsNone(row["growth"]["7"]["views"])

    def test_missing_source_fails_closed(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(FileNotFoundError):
                build(Path(d))

if __name__=="__main__":
    unittest.main()
