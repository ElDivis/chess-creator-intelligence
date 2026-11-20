"""External creator intake and cross-lingual semantic title evidence tests."""
from __future__ import annotations
import json
import tempfile
import sys
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from scout import collect_en as collector
from scout.engine import build_external_candidates
from scout.semantic import signature,signature_keys,cross_language_stories,build_semantic_payload

A="UC"+"A"*22
B="UC"+"B"*22
C="UC"+"C"*22
V1="abcdefghijk"
V2="12345678901"
V3="zzzzzzzzzzz"


def seed():
    return {"schema":1,"market":"en","discoveredAt":"2026-11-20",
            "provider":"vidIQ channel search","channels":[
         {"id":A,"name":"Alpha","language":"en","vidiq":
             {"subscribers":25000,"viewsGrowth30Pct":18.5,"subsGrowth30Pct":8.1,
              "asOf":"2026-11-20"},"formatHint":"long"},
         {"id":B,"name":"Beta","language":"en","vidiq":
             {"subscribers":4000,"viewsGrowth30Pct":None,"asOf":"2026-11-20"}}]}


def fake(endpoint,token,**params):
    assert token=="fake"
    if endpoint=="channels":
        return {"items":[
            {"id":id,"snippet":{"title":name},
             "statistics":{"viewCount":str(count),"subscriberCount":str(subs),
                           "videoCount":"100"},
             "contentDetails":{"relatedPlaylists":{"uploads":"UU"+id[2:]}}}
            for id,name,count,subs in ((A,"Alpha verified",200000,25000),(B,"Beta verified",100000,4000))
            if id in params["id"].split(",")
        ]}
    if endpoint=="playlistItems":
        return {"items":[{"contentDetails":{"videoId":V1 if params["playlistId"]=="UU"+A[2:] else V2}}]}
    if endpoint=="videos":
        return {"items":[
            {"id":vid,"snippet":{"title":"Chess checkmate tactics",
              "publishedAt":"2026-11-19T00:00:00Z"},"statistics":{"viewCount":"1500"},
             "contentDetails":{"duration":"PT5M0S"}}
            for vid in params["id"].split(",")
        ]}
    raise AssertionError(endpoint)


class ScoutTests(unittest.TestCase):
    def test_seed_existing_roster_exclusion_and_invalid_duplicates(self):
        approved=collector.validate_candidates(seed(),{"channels":[{"id":B}]})
        self.assertEqual([x["id"] for x in approved],[A])
        bad=seed()
        bad["channels"].append(dict(bad["channels"][0]))
        with self.assertRaises(ValueError):
            collector.validate_candidates(bad,{"channels":[]})
        bad=seed()
        bad["channels"][0]["language"]="es"
        with self.assertRaises(ValueError):
            collector.validate_candidates(bad,{"channels":[]})

    def test_official_capture_never_invents_channel_id_verification(self):
        with tempfile.TemporaryDirectory() as temp:
            source=Path(temp)/"seed.json"
            roster=Path(temp)/"roster.json"
            source.write_text(json.dumps(seed()),encoding="utf-8")
            roster.write_text('{"channels":[]}',encoding="utf-8")
            with patch.object(collector,"SEED",source),patch.object(collector,"ROSTER",roster):
                snap=collector.collect("fake",today=date(2026,11,20),
                                       request_fn=fake,archive=False)
            self.assertEqual(snap["date"],"2026-11-20")
            self.assertEqual(len(snap["channels"]),2)
            a=snap["channels"][0]
            self.assertTrue(a["verified"])
            self.assertFalse(a["languageVerified"])
            self.assertEqual(a["views"],200000)
            self.assertEqual(len(a["videos"]),1)
            self.assertEqual(a["videos"][0]["title"],"Chess checkmate tactics")
            self.assertNotIn("fake",json.dumps(snap))

    def test_provisional_vidiq_and_verified_7d_are_separate(self):
        older={"date":"2026-11-13","channels":[
            {"id":A,"verified":True,"views":170000,"subs":24000}]}
        latest={"date":"2026-11-20","channels":[
            {"id":A,"verified":True,"title":"Alpha verified","views":200000,"subs":25000,
             "videos":[]},
            {"id":B,"verified":False,"videos":[]}]}
        report=build_external_candidates(seed(),[older,latest],[],
                                         today=date(2026,11,20))
        a=next(x for x in report["candidates"] if x["id"]==A)
        b=next(x for x in report["candidates"] if x["id"]==B)
        self.assertEqual(a["gainedViews7d"],30000)
        self.assertEqual(a["gainedSubs7d"],1000)
        self.assertEqual(a["views30GrowthPctVidiq"],18.5)
        self.assertEqual(a["subscriberSource"],"YouTube API")
        self.assertFalse(a["englishLanguageVerified"])
        self.assertIsNone(b["gainedViews7d"])
        self.assertEqual(b["subscriberSource"],"vidIQ provisional")
        self.assertIsNone(b["score"])
        self.assertEqual(report["officialWeekMeasured"],1)
        no_history=build_external_candidates(seed(),[],[],today=date(2026,11,20))
        self.assertEqual(no_history["youtubeVerified"],0)
        self.assertTrue(no_history["warnings"])

    def test_semantics_disambiguates_absence_from_winning(self):
        absent=signature("Bibisara esperando a Magnus")
        absent2=signature("Carlsen didn't show up, tournament shocked")
        winning=signature("Carlsen wins another game")
        self.assertIn(("entity-event","magnus-carlsen","absence"),signature_keys(absent))
        self.assertIn(("entity-event","magnus-carlsen","absence"),signature_keys(absent2))
        self.assertNotIn(("entity-event","magnus-carlsen","absence"),signature_keys(winning))
        self.assertNotIn(("entity-event","magnus-carlsen","win"),signature_keys(winning))
        self.assertIn(("person","magnus-carlsen",""),signature_keys(winning))
        self.assertIn(("topic","jobava-opening",""),signature_keys(signature("Jobava system explained")))

    def test_cross_market_semantic_event_and_candidate_without_outlier(self):
        rows=[
           {"id":V1,"creatorId":A,"creator":"Alpha","market":"en",
            "title":"Bibisara waiting for Magnus","source":"external_scout",
            "publishedAt":"2026-11-19","url":"https://www.youtube.com/watch?v="+V1,
            "outlierRatio":None},
           {"id":V2,"creatorId":C,"creator":"C","market":"es",
            "title":"Carlsen no aparece al torneo","source":"monitored",
            "publishedAt":"2026-11-19","url":"https://www.youtube.com/watch?v="+V2,
            "outlierRatio":2.7},
           {"id":V3,"creatorId":B,"creator":"B","market":"en",
            "title":"Magnus Carlsen wins!","source":"monitored",
            "publishedAt":"2026-11-18","url":"https://www.youtube.com/watch?v="+V3,
            "outlierRatio":3},
        ]
        clusters=cross_language_stories(rows,"2026-11-20")
        incident=next(x for x in clusters if x["id"]=="entity-event|magnus-carlsen|absence")
        self.assertEqual(incident["creatorCount"],2)
        self.assertEqual(incident["newExternalCreators"],1)
        self.assertEqual(incident["outlierCreatorCount"],1)
        self.assertEqual(incident["status"],"headline_event_review")
        person=next(x for x in clusters if x["id"]=="person|magnus-carlsen|")
        self.assertEqual(person["status"],"same_subject_only")
        self.assertEqual(person["creatorCount"],3)

    def test_full_semantic_payload_only_contains_public_evidence(self):
        es=[{"date":"2026-11-20","channels":[{
            "id":C,"videos":[{"id":V2,"title":"Carlsen no aparece","kind":"long",
                            "publishedAt":"2026-11-19"}]}]}]
        en=[{"date":"2026-11-20","channels":[]}]
        out=[{"date":"2026-11-20","channels":[{
            "id":A,"title":"Alpha verified","verified":True,
            "videos":[{"id":V1,"title":"Bibisara waiting for Magnus",
                       "kind":"brief","publishedAt":"2026-11-18"}]}]}]
        result=build_semantic_payload("en","2026-11-20",es,en,
                                     [{"id":C,"name":"C"}],[],
                                     {(C,V2):2.7},{},out)
        self.assertEqual(result["sourceVideos"]["externalEn"],1)
        self.assertEqual(result["sourceVideos"]["es"],1)
        self.assertTrue(any(x["id"]=="entity-event|magnus-carlsen|absence"
                            for x in result["clusters"]))

    def test_build_and_static_assets(self):
        for p in ("markets/build.py","construir_panel.py"):
            code=(ROOT/p).read_text(encoding="utf-8")
            self.assertIn("build_semantic_payload(",code)
        en=(ROOT/"markets/build.py").read_text(encoding="utf-8")
        self.assertIn("build_external_candidates(",en)
        template=(ROOT/"strategy/template.html").read_text(encoding="utf-8")
        self.assertIn('id="externalCards"',template)
        self.assertIn('id="semanticCards"',template)
        self.assertIn('src="/scout/app.js"',template)
        js=(ROOT/"scout/app.js").read_text(encoding="utf-8")
        for forbidden in ("fetch(","localStorage","sessionStorage","OPENAI_API_KEY"):
            self.assertNotIn(forbidden,js)
        flow=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        self.assertIn("python scout/test_scout.py",flow)
        self.assertIn("cp scout/app.js site/scout/app.js",flow)
        self.assertIn("python scout/collect_en.py",flow)
        self.assertIn("scout/data/en_history",flow)

if __name__=="__main__":
    unittest.main(verbosity=2)
