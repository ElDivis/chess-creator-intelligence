import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const html=readFileSync("dashboard_template.html","utf8");
const roster=JSON.parse(readFileSync("datos_dashboard.json","utf8"));
const youtubeTrends=JSON.parse(readFileSync("data/youtube_trends.json","utf8"));
const compare=readFileSync("compare/compare.js","utf8");
const comparePage=readFileSync("compare/template.html","utf8");
const builder=readFileSync("construir_panel.py","utf8");
const workflow=readFileSync(".github/workflows/actualizacion-diaria.yml","utf8");

// Source and navigation: five coherent menus, duel as the primary comparison entry.
const nav=html.match(/<nav class="nav" id="mainNav"[\s\S]*?<\/nav>/)?.[0];
assert.ok(nav,"Main navigation must be present");
assert.equal((nav.match(/class="nav-group"/g)||[]).length,5,"Five clear top-level groups");
for(const label of ["Mercado","Creadores","Contenido","Plataformas","Informes"])
 assert.ok(nav.includes("<summary>"+label+"</summary>"),"Missing menu "+label);
assert.ok(nav.includes('class="nav-primary" href="/creator-compare.html"'),"Direct access to the primary duel");
assert.ok(nav.includes('href="/youtube-comparison.html"'),"Keep history as a contextual secondary view");
assert.ok(!/>Formatos<\/a>.*>Formatos<\/a>/s.test(nav),"Avoid duplicate navigation labels");
assert.ok(html.includes('id="mobileNavToggle"')&&html.includes("setupMainNavigation()"),"Responsive navigation must be operable");
assert.ok(html.includes('aria-expanded="false"')&&html.includes("Escape"),"Mobile navigation requires accessible toggle and Escape");
assert.ok(html.includes("Object.assign(UI_EN")&&html.includes('"Comparar creadores ↗"'),"Navigation must support ES/EN");
assert.ok(html.includes('id="weeklyPulse"')&&html.includes('id="weeklyPulseCards"'),"Weekly briefing is visible near the top");
assert.ok(html.includes("ÚLTIMO CORTE VIDIQ"),"Never misleadingly label a real vidIQ cutoff as entirely unavailable");
assert.ok(comparePage.includes('id="marketBenchmark"')&&comparePage.includes('id="benchmarkScope"'),"Show benchmark in the duel");
assert.ok(comparePage.includes('id="benchmarkCards"'),"Visual benchmark cards must exist");
assert.ok(compare.includes("empiricalPercentile")&&compare.includes("referenceCreators"),"Use transparent empirical percentiles");
assert.ok(builder.includes('"benchmark": creator.get("benchmark", False)'),"Preserve corporate reference classification");
assert.ok(workflow.includes("node stage1/tests.mjs"),"Run Stage 1 tests in CI");

const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length>=3);
for(const [i,block] of scripts.entries())
 new vm.Script(block[1].replace(/\/\*__[A-Z_]+__\*\//g,"null"),{filename:"dashboard-inline-"+i});

// Isolate and exercise the actual weekly briefing implementation using source records.
const start=html.indexOf("function renderWeeklyPulse(){");
const end=html.indexOf("function setupMainNavigation(){",start);
assert.ok(start>=0&&end>start,"Missing weekly pulse renderer");
const weeklyJs=html.slice(start,end);
const ui={
 weeklyPulseCards:{innerHTML:""},
 weeklyPulseSubtitle:{textContent:""},
 weeklyPulseFoot:{textContent:""}
};
const all=roster.creators.filter(c=>c.benchmark!==true);
assert.equal(all.length,roster.creators.length-1,"One corporate channel is excluded from creator market summaries");
const ctx=vm.createContext({
 D:roster,all,youtubeTrends,uiLanguage:"es",
 $:id=>ui[id],esc:value=>String(value??"").replace(/</g,"&lt;"),
 num:n=>Number(n).toLocaleString("es-ES"),
 short:n=>Math.abs(n)>=1e6?(n/1e6).toLocaleString("es-ES",{maximumFractionDigits:2})+" M":Math.abs(n)>=1000?(n/1000).toLocaleString("es-ES",{maximumFractionDigits:1})+" mil":String(n),
 Intl,Date,Number,Math,encodeURIComponent
});
new vm.Script(weeklyJs,{filename:"weeklyPulse.js"}).runInContext(ctx);
ctx.renderWeeklyPulse();
assert.equal((ui.weeklyPulseCards.innerHTML.match(/class="weekly-card"/g)||[]).length,5,"Exactly five brief signals");
// The weekly pulse switches automatically from static vidIQ to verified API
// data once >=75% of channel baselines exist. The test must follow the actual
// dated source rather than freeze a historical creator/date expectation.
const live=all.map(c=>{
 const d=youtubeTrends.channels?.[c.id]?.deltas?.["7"];
 return d&&d.latestDate===youtubeTrends.capturedAt&&Number.isFinite(d.views)&&d.views>=0&&d.baseDate?
  {...c,v7:d.views,baseDate:d.baseDate}:null;
}).filter(Boolean);
const officialReady=live.length>=Math.ceil(all.length*.75);
const expectedCutoff=officialReady?youtubeTrends.capturedAt:roster.meta.growthAsOf;
const formattedCutoff=new Intl.DateTimeFormat("es-ES",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(expectedCutoff+"T12:00:00Z")).replace(/\./g,"");
assert.ok(ui.weeklyPulseSubtitle.textContent.includes(formattedCutoff),"The weekly sample must display its actual dated cutoff");
if(officialReady){
 const mostCommonBase=[...live].sort((a,b)=>
  live.filter(x=>x.baseDate===b.baseDate).length-live.filter(x=>x.baseDate===a.baseDate).length)[0].baseDate;
 const top=[...live].filter(x=>x.baseDate===mostCommonBase).sort((a,b)=>b.v7-a.v7)[0];
 assert.ok(ui.weeklyPulseCards.innerHTML.includes(top.name),"Weekly leader must reflect measured API reach");
 assert.ok(ui.weeklyPulseFoot.textContent.includes("YouTube Data API"),"Official 7d data should supersede historical vidIQ");
}else{
 const historical=all.filter(c=>(c.growthAsOf||roster.meta.growthAsOf)===roster.meta.growthAsOf&&
  Number.isFinite(c.v7)&&c.v7>=0&&Number.isFinite(c.v30)&&c.v30>=0);
 const leader=historical.sort((a,b)=>b.v7-a.v7)[0];
 assert.ok(leader&&ui.weeklyPulseCards.innerHTML.includes(leader.name),"Historical sample leader is source-derived");
 assert.ok(ui.weeklyPulseFoot.textContent.includes("vidIQ"),"Before 7d official coverage, preserve vidIQ provenance");
}
assert.ok(!ui.weeklyPulseCards.innerHTML.includes("Chess.com ES"),"Corporate channel excluded");
ctx.uiLanguage="en";ctx.renderWeeklyPulse();
assert.ok(ui.weeklyPulseCards.innerHTML.includes("Most views"),"Weekly briefing translations");
assert.ok(ui.weeklyPulseFoot.textContent.includes(officialReady?"Source: YouTube Data API":"Source: vidIQ"),
 "English source must match the measured 7d coverage, not a hard-coded vidIQ fallback");

// In future the official API seven-day series should override the static vidIQ snapshot.
const syntheticDate="2026-11-20",syntheticBase="2026-11-13";
ctx.youtubeTrends={capturedAt:syntheticDate,channels:Object.fromEntries(all.map((c,i)=>[c.id,{
 deltas:{"7":{baseDate:syntheticBase,latestDate:syntheticDate,views:1000+i*10,subs:Math.floor(i/3),videos:i%4},
         "30":null}
}]))};
ctx.uiLanguage="es";ctx.renderWeeklyPulse();
assert.ok(ui.weeklyPulseFoot.textContent.includes("YouTube Data API"),"Prefer refreshed official seven-day counter snapshots");
assert.ok(ui.weeklyPulseCards.innerHTML.includes(`${all.length}/${all.length}`),"Cohort coverage should be visible");
ctx.uiLanguage="en";ctx.renderWeeklyPulse();
assert.ok(ui.weeklyPulseFoot.textContent.includes("Source: YouTube Data API"),
 "English weekly mode must also use official coverage when available");
ctx.uiLanguage="es";ctx.renderWeeklyPulse();
assert.ok(ui.weeklyPulseCards.innerHTML.includes("Más publicaciones netas"),"Do not invent 30-day pace without a 30-day API baseline");
assert.ok(!ui.weeklyPulseCards.innerHTML.includes("Mayor ritmo relativo"),"Never mix official 7-day data with historic vidIQ 30-day rates");
console.log("Stage 1: five grouped navigation menus, accessible mobile menu, 5-line weekly pulse, source fallback, fresh API priority and benchmark hooks OK");

// Run the actual recent-window selectors and CSV export with deliberately
// different historical values, missing comparisons and a corporate benchmark.
{
 const elements={};
 const el=id=>elements[id]??={innerHTML:"",textContent:"",querySelectorAll:()=>[]};
 const cutoff='2026-12-16';
 const creator=id=>({id,name:id,issues:[],months:[32],ytd:55,v7:111,v30:999,subs:180,subs30:51});
 const example=vm.createContext({
  D:{creators:[creator('A'),creator('B'),{...creator('Corp'),benchmark:true}]},
  document:{getElementById:el},dataHealth:{},apiRolling:[{date:cutoff,channels:[]}],
  youtubeTrends:{capturedAt:cutoff,channels:Object.fromEntries(['A','B','Corp'].map(id=>[id,{
   subs:200,deltas:{
    7:{baseDate:'2026-12-09',latestDate:cutoff,views:id==='B'?null:0,subs:0},
    30:{baseDate:'2026-11-16',latestDate:cutoff,views:80,subs:id==='B'?null:10}
   }
  }]))},download:(name,csv)=>{elements.csv=csv}
 });
 const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 vm.runInContext([slice("const recentCut=","function barChart("),slice("function metrics(","function growthRows("),slice("function renderRanking(","function lineSVG("),slice("function toCSV(","function download("),slice("function exportRanking(","function exportMonthly(")].join("\n"),example);
 const run=code=>vm.runInContext(code,example);
 run("drawStats();renderDataReliability();renderRanking();exportRanking()");
 assert.equal(run("state.period"),"30d");
 assert.equal(run("getVal(all[0],'ytd')"),55);
 assert.equal(run("getVal(all[0],'0')"),32);
 assert.equal(run("metrics(all[1]).v7"),null);
 assert.equal(run("metrics(all[0]).v7"),0);
 assert.equal(run("metrics(all[1]).gained"),null);
 assert.match(el("stats").innerHTML,/>160</);
 assert.match(el("reliabilityPanel").innerHTML,/>160</);
 assert.match(elements.csv,/"A";"Últimos 30 días";"80";"0";"80";"200"/);
 assert.doesNotMatch(elements.csv,/Corp|999|111/);
 run("state.search='B';state.period='7d';drawStats();exportRanking()");
 assert.match(el('stats').innerHTML,/0 de 1 canales/);
 assert.match(elements.csv,/"B";"Últimos 7 días";"";"";"80"/);
 assert.doesNotMatch(elements.csv,/"A"/);
 assert.equal(run("youtubeTrends.channels.A.deltas[30].latestDate='2026-12-15';recentCreator(D.creators[0]).v30"),null);
 // The browser must flag an old build even if the server marked it fresh.
 const now=Date.parse("2026-12-25T02:00:00Z");
 assert.equal(example.captureState({date:"2026-12-24",status:"fresh"},now),"fresh");
 assert.equal(example.captureState({date:"2026-12-24",status:"partial"},now),"partial");
 assert.equal(example.captureState({date:"2026-12-23",status:"fresh"},now),"stale");
 assert.equal(example.captureState({date:"2026-12-26",status:"fresh"},now),"missing");
 assert.equal(example.captureState({date:"2026-02-31",status:"fresh"},now),"missing");
 assert.equal(example.captureState(null,now),"missing");
 run("dataHealth.sources={youtube:{date:'2001-01-01',status:'fresh'},instagram:{status:'error'}};renderDataReliability()");
 assert.equal(el("captureAlert").hidden,false);
 assert.match(el("captureAlert").innerHTML,/YouTube · Sin actualizar/);
 assert.match(el("captureAlert").innerHTML,/Instagram · Error de API/);
 assert.match(el("captureAlert").innerHTML,/Twitch · Sin captura/);
 run("uiLanguage='en';renderDataReliability()");
 assert.match(el("captureAlert").innerHTML,/YouTube · Outdated/);
 assert.match(el("reliabilityPanel").innerHTML,/Outdated/);
 const today=new Date().toISOString().slice(0,10);
 example.dataHealth.sources=Object.fromEntries(["youtube","instagram","twitch"].map(key=>[key,{date:today,status:"fresh",count:key==="twitch"?0:2}]));
 run("renderDataReliability()");
 assert.match(el("captureAlert").innerHTML,/7 days · 1\/2 comparable channels/);
 run("youtubeTrends.channels.A.deltas[30].latestDate=recentCut;youtubeTrends.channels.B.deltas[7].views=250;renderDataReliability()");
 assert.equal(el("captureAlert").hidden,true);
 assert.match(el("reliabilityPanel").innerHTML,/0 live channels/);
 run("dataHealth.sources.instagram.status='partial';uiLanguage='es';renderDataReliability()");
 assert.match(el("captureAlert").innerHTML,/Instagram · Parcial/);
 console.log('Recent dashboard, filters, source dates, missing data and CSV agree.');
}
