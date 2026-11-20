"""Tests for all six Strategy Lab modules with realistic fake dated data."""
from __future__ import annotations
import copy
import sys
import unittest
from datetime import date,timedelta
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from strategy.engine import (
 stories_for_title,build_stories,channel_weekly,recent_video_groups,
 creator_scout,scorecards,content_opportunities,backtest_videos,
 quality_report,build_strategy,predictive_watchlist
)
from intelligence.engine import recent_outliers

CID="UC"+"A"*22
C2="UC"+"B"*22
C3="UC"+"C"*22
CREATORS=[{"id":CID,"name":"Alpha Chess","benchmark":False,"subs":15000},
          {"id":C2,"name":"Beta Chess","benchmark":False,"subs":200000},
          {"id":C3,"name":"Chess.com","benchmark":True}]

def row(vid,creator,title,market,ratio,day="2026-11-18",kind="long"):
    return {"id":vid,"creatorId":creator,"creator":"Test","title":title,
            "market":market,"outlierRatio":ratio,"format":kind,
            "publishedAt":day,"asOf":"2026-11-20","url":"https://www.youtube.com/watch?v="+vid,
            "viewsLifetime":20000}

def snapshot(day,views,subs=50000):
    return {"date":day,"channels":[
        {"id":CID,"views":views,"subs":subs,"videos":120},
        {"id":C2,"views":views*3,"subs":200000,"videos":450},
        {"id":C3,"views":500000,"subs":3000000,"videos":1200}
    ]}

def make_long_archive():
    """Peer videos were published first; snapshots capture them at matching ages."""
    start=date(2026,10,25);end=date(2026,11,20)
    snaps=[]
    for i in range((end-start).days+1):
        day=start+timedelta(days=i)
        peers=[{"id":"peer"+str(n),"publishedAt":"2026-10-24",
                "kind":"long","views":1000+n*80,"title":"Original opening"}
               for n in range(6)]
        target=[]
        if day>=date(2026,11,10):
            views=1800 if day<date(2026,11,14) else 5000
            target=[{"id":"newvideo001","publishedAt":"2026-11-10",
                     "kind":"long","views":views,"title":"Magnus Carlsen no-show"}]
        snaps.append({"date":day.isoformat(),
                      "channels":[{"id":CID,"partial":False,"videos":peers+target}]})
    return snaps


class StrategyTests(unittest.TestCase):
    def test_lexical_event_does_not_invent_unrelated_context(self):
        self.assertIn("carlsen-no-show",stories_for_title("Magnus CARLSEN no-show"))
        self.assertIn("carlsen-no-show",stories_for_title("Bibisara espera a Magnus"))
        self.assertIn("carlsen-no-show",stories_for_title("Bibisara was waiting for Magnus"))
        self.assertNotIn("carlsen-no-show",stories_for_title("Magnus Carlsen wins the title"))
        self.assertIn("jobava-system",stories_for_title("Sistema Jobava explicado"))
        self.assertIn("faustino-gm-norm",stories_for_title("Faustino Oro logra norma de GM"))
        self.assertNotIn("faustino-gm-norm",stories_for_title("Una medalla de oro"))

    def test_multilingual_stories_require_independent_evidence(self):
        own=[row("onevideo001",CID,"Magnus Carlsen no-show","es",3)]
        foreign=[row("twovideo002",C2,"Bibisara waiting for Magnus","en",2)]
        found=build_stories("es",own,foreign,"2026-11-20")
        story=next(x for x in found if x["id"]=="carlsen-no-show")
        self.assertEqual(story["qualifiedCreatorCount"],2)
        self.assertTrue(story["crossMarket"])
        self.assertEqual(story["signal"],"multi_creator_outperformance")
        self.assertNotIn("totalViews",story)
        incomplete=build_stories("es",own,[{**foreign[0],"outlierRatio":None}],"2026-11-20")
        self.assertEqual(next(x for x in incomplete if x["id"]=="carlsen-no-show")["signal"],
                         "title_overlap_unverified")
        same_creator=build_stories("es",own,[{**foreign[0],"creatorId":CID,"market":"es"}],"2026-11-20")
        self.assertFalse(any(x["id"]=="carlsen-no-show" for x in same_creator))

    def test_scout_week_boundaries_and_no_corporate_leak(self):
        snapshots=[snapshot("2026-10-30",100000),
                   snapshot("2026-11-06",102000),
                   snapshot("2026-11-13",105000),
                   snapshot("2026-11-20",110000)]
        weekly=channel_weekly(CREATORS,snapshots)
        self.assertEqual(weekly[CID]["weekViews"],5000)
        self.assertEqual(weekly[CID]["priorWeekViews"],3000)
        self.assertTrue(weekly[CID]["threeWeekAcceleration"])
        self.assertNotIn(C3,weekly)
        self.assertIsNone(channel_weekly(CREATORS,snapshots[-1:])[CID]["weekViews"])

    def test_scorecards_scout_and_experiments_remain_conservative(self):
        videos=[row("firstvideo1",CID,"Magnus Carlsen no-show","es",3),
                row("secondvid02",CID,"Carlsen no-show","es",2.7),
                row("thirdvideo3",CID,"Carlsen story","es",1.7)]
        asof="2026-11-20"
        daily=[{"date":asof,"channels":[{"id":CID,"partial":False,"videos":[
            {"id":v["id"],"publishedAt":v["publishedAt"],"kind":v["format"],
             "views":20000,"title":v["title"]} for v in videos]}]}]
        groups=recent_video_groups(CREATORS,daily,videos)
        weekly={CID:{"weekViews":12000,"priorWeekViews":9000,"thirdWeekViews":5000,
                     "weekOverWeekRatio":1.33,"fullThreeWeeks":True,
                     "threeWeekAcceleration":True,"subscribers":18000,
                     "asOf":asof,"observedWeek":True}}
        score=scorecards(CREATORS,weekly,groups,{"market":"es","creators":[]})
        card=next(x for x in score if x["id"]==CID)
        self.assertEqual(card["qualifiedBreakouts"],2)
        self.assertIsNone(card["beginnerEditorialIndex"])
        self.assertNotIn(C3,[x["id"] for x in score])
        scout=creator_scout(score)
        self.assertEqual(scout[0]["status"],"three_week_acceleration")
        self.assertEqual(scout[0]["cohort"],"small")
        stories=build_stories("es",[],
              [row("enavideo001",C2,"Magnus no-show","en",3),
               row("enbvideo002",C3,"Carlsen no-show","en",2.9)],asof)
        opportunities=content_opportunities("es",stories,score,[])
        self.assertEqual(opportunities[0]["type"],"cross_market_editorial_test")
        self.assertIn("unverified",opportunities[0]["warning"].lower()
                      if "unverified" in opportunities[0]["warning"].lower()
                      else opportunities[0]["hypothesis"].lower())

    def test_backtest_uses_past_for_features_and_future_only_for_label(self):
        archive=make_long_archive()
        result=backtest_videos(CREATORS[:1],archive)
        self.assertEqual(result["horizonDays"],3)
        self.assertGreaterEqual(result["evaluated"],1)
        self.assertEqual(result["readiness"],"insufficient_validation")
        self.assertIsNone(result.get("probability"))
        self.assertGreaterEqual(result["truePositive"],1)
        self.assertEqual(result["examples"][0]["initialRatio"],1.5)
        changed=copy.deepcopy(archive)
        for snap in changed:
            if snap["date"]>="2026-11-14":
                for vid in snap["channels"][0]["videos"]:
                    if vid["id"]=="newvideo001":vid["views"]=1100
        later=backtest_videos(CREATORS[:1],changed)
        self.assertEqual(later["examples"][0]["initialRatio"],
                         result["examples"][0]["initialRatio"],
                         "Predictions must not access future outcomes")
        self.assertNotEqual(result["truePositive"],later["truePositive"])

    def test_no_outlier_and_no_forecast_probability(self):
        archive=make_long_archive()
        current=archive[-1:]
        intel={"videos":[],"quality":{"ratedVideos":0,"trackedVideos":5}}
        report=build_strategy(CREATORS[:1],current,[],intel,
                              {"market":"es","creators":[]},
                              {"videos":[]},market="es")
        self.assertEqual(report["backtest"]["readiness"],"insufficient_history")
        self.assertFalse(report["predictiveWatchlist"])
        self.assertEqual(report["scope"],
                         "only_monitored_roster_no_unverified_external_creator_discovery")
        self.assertGreater(len(report["quality"]["warnings"]),0)
        with self.assertRaises(ValueError):
            build_strategy([],[],[],{},None,{},market="fr")

    def test_template_and_deploy_wiring(self):
        html=(ROOT/"strategy"/"template.html").read_text(encoding="utf-8")
        app=(ROOT/"strategy"/"app.js").read_text(encoding="utf-8")
        for k in ("scoutCards","storyCards","opportunityCards","scorecardCards",
                  "predictiveTable","qualityStats","/*__STRATEGY_DATA__*/"):
            self.assertIn(k,html)
        self.assertNotIn("fetch(",app)
        self.assertNotIn("localStorage",app)
        for p in ("construir_panel.py","markets/build.py"):
            code=(ROOT/p).read_text(encoding="utf-8")
            self.assertIn('strategy-lab.html',code)
            self.assertIn("build_strategy(",code)
        workflow=(ROOT/".github/workflows/actualizacion-diaria.yml").read_text()
        self.assertIn("python strategy/test_strategy.py",workflow)
        self.assertIn("cp strategy/app.js site/strategy/app.js",workflow)
        self.assertIn("cp strategy-lab.html site/strategy-lab.html",workflow)

if __name__=="__main__":
    unittest.main(verbosity=2)
