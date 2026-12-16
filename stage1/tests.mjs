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
 assert.ok(ui.weeklyPulseCards.innerHTML.includes("JaqueMati"),"Historical sample leader is source-derived");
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
