"""Regression tests for title-derived trends, analysts, and novel daily feeds."""
from __future__ import annotations
import json
import sys
import unittest
from datetime import date
from pathlib import Path
from xml.etree import ElementTree

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from intelligence.editorial import (classify_title,multi_creator_topics,
                                    three_week_channel_acceleration,phrases)
from intelligence.ai_analyst import (validate_completion,request_payload,enrich)
from intelligence.feeds import public_feed,public_rss
from intelligence.engine import build_intelligence


def item(vid,creator,title,market="es",ratio=2.2,day="2026-11-17"):
    return {
        "id":vid,"creatorId":creator,"creator":creator,"title":title,
        "market":market,"outlierRatio":ratio,
        "publishedAt":day,"asOf":"2026-11-19",
        "url":"https://www.youtube.com/watch?v="+vid,
        "viewsLifetime":1400,
    }


class EditorialTests(unittest.TestCase):
    def test_multilingual_topic_id_and_conservative_matching(self):
        self.assertIn("magnus-carlsen",classify_title("¡La LOCURA de Carlsen!"))
        self.assertIn("magnus-carlsen",classify_title("MAGNUS beats everyone"))
        self.assertIn("faustino-oro",classify_title("FAUSTINO ORO gana otra vez"))
        self.assertIn("faustino-oro",classify_title("Fausti scores another norm"))
        self.assertIn("world-championship",classify_title("Campeonato del Mundo de ajedrez"))
        self.assertIn("world-championship",classify_title("World Chess Championship"))
        self.assertNotIn("faustino-oro",classify_title("La medalla de oro"))
        self.assertNotIn("cheating",classify_title("This chess game is unbelievable"))
        self.assertEqual(phrases("A CHESS GAME with THE best player"),set())

    def test_cross_market_topics_need_distinct_creators_and_outlier_evidence(self):
        rows=[
            item("video000001","one","Magnus Carlsen is back!",ratio=3.4),
            item("video000002","two","¡Carlsen vuelve a hacer de las suyas!",market="en",ratio=2.5),
            item("video000003","two","Magnus Carlsen controversial video",market="en",ratio=1.8),
        ]
        topics=multi_creator_topics(rows,asof="2026-11-19")
        magnus=next(x for x in topics if x["id"]=="topic:magnus-carlsen")
        self.assertTrue(magnus["crossMarket"])
        self.assertEqual(magnus["creatorCount"],2)
        self.assertEqual(magnus["videoCount"],3)
        self.assertEqual(len(magnus["examples"]),2)
        self.assertEqual(magnus["markets"],["en","es"])
        self.assertNotIn("totalViews",magnus)
        insufficient=[
            item("video000001","one","Magnus Carlsen",ratio=3),
            item("video000002","two","Carlsen news",market="en",ratio=None),
        ]
        self.assertFalse(multi_creator_topics(insufficient,asof="2026-11-19"))
        aged=[
            item("video000001","one","Magnus Carlsen",day="2026-11-01"),
            item("video000002","two","Carlsen news",day="2026-11-01"),
        ]
        self.assertFalse(multi_creator_topics(aged,asof="2026-11-19"))

    def test_full_three_weeks_required_before_acceleration(self):
        def snap(stamp,views):
            return {"date":stamp,"channels":[{"id":"creator-a","views":views}]}
        full=[
            snap("2026-11-01",1000),
            snap("2026-11-08",2000),
            snap("2026-11-15",3500),
            snap("2026-11-22",6000),
        ]
        evidence=three_week_channel_acceleration(full)
        self.assertEqual(evidence["creator-a"]["weeklyViews"],[1000,1500,2500])
        self.assertTrue(evidence["creator-a"]["accelerating"])
        self.assertFalse(three_week_channel_acceleration(full[1:]))
        falling=full[:-1]+[snap("2026-11-22",4000)]
        self.assertFalse(three_week_channel_acceleration(falling)["creator-a"]["accelerating"])

    def test_analyst_claims_are_separated_and_video_alerts_are_new_only(self):
        old=[
            {"date":"2026-11-17","channels":[{"id":"X","partial":False,
             "videos":[{"id":f"peer{i}","publishedAt":"2026-11-16","kind":"long",
                        "views":800+i*100} for i in range(6)]}]},
            {"date":"2026-11-18","channels":[{"id":"X","partial":False,
             "videos":[{"id":f"peer{i}","publishedAt":"2026-11-16","kind":"long",
                        "views":900+i*100} for i in range(6)]}]},
        ]
        old[0]["channels"][0]["videos"].extend([])
        # Current video has no 5 same-age peers yet: do not fabricate an alert.
        current={"date":"2026-11-19","channels":[{"id":"X","partial":False,
                 "videos":[{"id":"testtest001","publishedAt":"2026-11-18",
                            "kind":"long","views":5000,"title":"Carlsen returns"}]}]}
        result=build_intelligence([{"id":"X","name":"Creator"}],[*old,current],market="es",
                                  today=date(2026,11,19))
        self.assertEqual(result["dailyTop3"],[])
        self.assertTrue(result["editorial"]["source"])
        self.assertFalse(result["analyst"])

    def test_public_feeds_are_novel_and_exclude_ongoing(self):
        evidence={"market":"es","videoAsOf":"2026-11-19",
            "generatedAt":"2026-11-19","method":"YouTube API",
            "quality":{"snapshotCount":3,"ratedVideos":2,"staleDays":0},
            "editorial":{"llmStatus":"not_configured"},"topicTrends":[],
            "dailyTop3":[],"dailyAlerts":[
                {"id":"video:es:abcdefghijk","status":"new","kind":"video",
                 "videoId":"abcdefghijk","signal":"breakout","creator":"Creator",
                 "title":"New title","sourceDate":"2026-11-19",
                 "url":"https://www.youtube.com/watch?v=abcdefghijk",
                 "ratio":2.5},
                {"id":"video:es:12345678901","status":"ongoing","kind":"video",
                 "videoId":"12345678901","signal":"rising","creator":"Creator",
                 "title":"Old title","sourceDate":"2026-11-19",
                 "url":"https://www.youtube.com/watch?v=12345678901",
                 "ratio":1.8},
            ]}
        feed=public_feed(evidence)
        self.assertEqual(len(feed["newAlerts"]),1)
        root=ElementTree.fromstring(public_rss(evidence))
        titles=[x.text for x in root.findall("./channel/item/title")]
        self.assertEqual(titles,["Creator: New title"])
        self.assertIn("video:es:abcdefghijk:breakout",
                      public_rss(evidence))

    def test_llm_requires_explicit_optin_and_rejects_unsupported_sources(self):
        card={"id":"video:es:abcdefghijk","videoId":"abcdefghijk",
              "creator":"Creator","title":"Carlsen returns","facts":[
              {"es":"Vídeo 3 veces la mediana.","en":"Video 3 times median."}],
              "topics":["magnus-carlsen"],"unknownEs":"No conversion data"}
        sample={"market":"es","videoAsOf":"2026-11-19",
                "analyst":[card],"editorial":{}}
        no_key=enrich(json.loads(json.dumps(sample)),api_key="",enabled=False)
        self.assertEqual(no_key["editorial"]["llmStatus"],"not_configured")
        request=request_payload(sample,"gpt-4.1-mini")
        self.assertFalse("Bearer" in json.dumps(request))
        wrong={"cards":[{"cardId":card["id"],"insightEs":"Una hipótesis razonable.",
                "insightEn":"A tentative interpretation.",
                "nextActionEs":"Revisar contexto editorial.",
                "nextActionEn":"Review editorial context.",
                "evidenceVideoIds":["wrong-video"]}]}
        self.assertEqual(validate_completion(wrong,[card]),[])
        good=json.loads(json.dumps(wrong))
        good["cards"][0]["evidenceVideoIds"]=["abcdefghijk"]
        def transport(_):
            return {"output":[{"content":[{"type":"output_text","text":json.dumps(good)}]}]}
        result=enrich(json.loads(json.dumps(sample)),api_key="test",
                      enabled=True,transport=transport)
        self.assertEqual(result["editorial"]["llmStatus"],"generated")
        self.assertEqual(result["analyst"][0]["ai"]["evidenceVideoIds"],["abcdefghijk"])

    def test_site_wiring_and_rss_assets(self):
        for path in ("construir_panel.py","markets/build.py"):
            code=(ROOT/path).read_text(encoding="utf-8")
            self.assertIn("public_rss",code)
            self.assertIn("enrich(",code)
            self.assertIn("external_videos",code)
        t=(ROOT/"intelligence/template.html").read_text(encoding="utf-8")
        self.assertIn('id="dailyCards"',t)
        self.assertIn('id="topicCards"',t)
        self.assertIn('id="analystCards"',t)
        self.assertIn('src="/intelligence/v2.js"',t)
        wf=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        self.assertIn("intelligence-feed.json",wf)
        self.assertIn("intelligence-feed.xml",wf)
        self.assertIn("intelligence/v2.js",wf)


if __name__=="__main__":
    unittest.main(verbosity=2)
