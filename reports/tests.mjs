import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const html=readFileSync("reports/report_template.html","utf8");
const js=readFileSync("reports/report.js","utf8");
const englishJs=readFileSync("reports/report.en.js","utf8");
const builder=readFileSync("construir_panel.py","utf8");
const workflow=readFileSync(".github/workflows/actualizacion-diaria.yml","utf8");
const data=JSON.parse(readFileSync("datos_dashboard.json","utf8"));
const youtubeTrends=JSON.parse(readFileSync("data/youtube_trends.json","utf8"));
const instagramTrends=JSON.parse(readFileSync("data/instagram_trends.json","utf8"));
const manualTikTok=JSON.parse(readFileSync("data/tiktok_reydama_manual.json","utf8"));
const manualInstagram=JSON.parse(readFileSync("data/instagram_reydama_manual_2026.json","utf8"));
const multiyear=JSON.parse(readFileSync("data/youtube_multiyear.json","utf8"));
const yoy=JSON.parse(readFileSync("data/youtube_yoy_2025_2026.json","utf8"));
assert.equal(yoy.channels.length,data.creators.length);
assert.equal(yoy.completeCount,30);
assert.equal(yoy.channels.find(c=>c.name==="Reydama").views2025,11151969);
assert.equal(multiyear.channels.length,data.creators.length,"Must cover all roster entries, including missing history");
const sourceRoster=new Set(data.creators.map(c=>c.id));
assert.ok(multiyear.channels.every(c=>sourceRoster.has(c.id)),"History must join by exact channel IDs");
const allHistoricalYears=multiyear.channels.flatMap(c=>c.years);
assert.equal(allHistoricalYears.length,data.creators.length*4,"All channels across four requested years");
assert.equal(allHistoricalYears.filter(y=>y.quality==="complete").length,108,"Validate recovered annual full-year coverage");
assert.equal(allHistoricalYears.filter(y=>y.quality==="partial").length,11,"Preserve genuinely incomplete years");
assert.equal(allHistoricalYears.filter(y=>y.quality==="unavailable").length,25,"Unobserved years must not be represented as zero");
assert.ok(allHistoricalYears.every(y=>!["pending_credits","failed"].includes(y.quality)),"All channels must have completed historical API requests");
assert.ok(allHistoricalYears.filter(y=>y.quality==="unavailable").every(y=>y.views===null),"Missing data must remain null");
assert.ok(allHistoricalYears.filter(y=>y.quality==="complete").every(y=>Number.isInteger(y.views)),"Every complete year needs a numeric, unmodified observed delta");
assert.equal(new Set(multiyear.channels.map(c=>c.id)).size,data.creators.length,"No duplicated channel IDs");
assert.ok(multiyear.channels.some(c=>c.years.some(y=>y.quality==="partial")),"Incomplete historical years should retain a coverage flag");
assert.equal(multiyear.channels.find(c=>c.name==="Reydama").years.find(y=>y.year===2024).views,14377235);

const instagramValues=manualInstagram.pages.flatMap(page=>page.views);
assert.equal(instagramValues.length,124,"Expect 124 visible Instagram Reel counters across 16 screenshots");
assert.equal(instagramValues.reduce((sum,n)=>sum+n,0),manualInstagram.counts.totalViewsApprox);
assert.equal(manualInstagram.counts.medianViews,4211);
assert.equal(manualInstagram.verifiedPublicationDates,false,"Never invent a chronological Instagram trend");
const manualValues=manualTikTok.pages.flatMap(page=>page.views);
assert.equal(manualValues.length,120,"Seven screenshots must contain 120 transcribed videos");
const excluded=manualTikTok.excludedVideos||[];
assert.equal(excluded.length,1,"Exactly one old pinned video is excluded");
assert.equal(excluded[0].viewsApprox,1400000);
assert.equal(excluded[0].publishedYear,2020);
const included=manualValues.filter((v,i)=>i!==excluded[0].indexInScreenshot);
assert.equal(included.length,119);
assert.equal(included.reduce((total,n)=>total+n,0),manualTikTok.counts.totalViewsApprox);
assert.equal(manualTikTok.counts.totalViewsApprox,283903);
assert.equal(manualTikTok.counts.medianViews,584);
assert.equal(manualTikTok.verifiedPublicationDates,false,"Do not fabricate a chronological TikTok history");
const instagramRoster=JSON.parse(readFileSync("data/instagram_snapshot.json","utf8"));
assert.ok(instagramRoster.profiles.some(p=>p.handle==="reydamaoficial"&&p.url==="https://www.instagram.com/reydamaoficial/"&&p.followersApprox===null),"ReyDama monitored without invented statistics");
assert.ok(js.includes('"Reydama":"reydamaoficial"'),"ReyDama identity mapped to creator reports");

for(const marker of ["DATA","YOUTUBE_TRENDS","INSTAGRAM_TRENDS","INSTAGRAM_OFFICIAL","TWITCH_OFFICIAL","DATA_HEALTH","TIKTOK_REYDAMA_MANUAL","INSTAGRAM_REYDAMA_MANUAL","YOUTUBE_MULTIYEAR","YOUTUBE_YOY"]){
 assert.ok(html.includes("/*__"+marker+"__*/"),"Missing report placeholder "+marker);
 assert.ok(builder.includes("/*__"+marker+"__*/"),"Builder must inject "+marker);
}
assert.ok(workflow.includes("cp reports.html site/reports.html"),"Reports must deploy with website");
assert.ok(workflow.includes("cp reports/report.js site/reports/report.js"),"Reports JS must deploy");
assert.ok(workflow.includes("cp reports/report.en.js site/reports/report.en.js"),"English report engine must be deployed");
assert.ok(html.includes('id="language"'),"Language selector must be available");
assert.ok(html.includes("@media screen{")&&html.includes("--bg:#08111c")&&html.includes("--accent:#53d7c0"),"Executive reports should use the dashboard dark screen palette");
assert.ok(html.includes("@media print{")&&html.includes("color-scheme:light")&&html.includes("--ink:#142534"),"Printed reports must preserve light high-contrast palette");
assert.ok(html.includes("@page{size:A4;margin:15mm 12mm}"),"A4 PDF print layout must remain intact");
assert.ok(html.includes('data-en="Generate report"'),"Generator interface should have English controls");
assert.ok(html.includes('/reports/report.en.js'),"English report engine must be selected by language");
assert.ok(!html.includes("TIKTOK_ADMIN_KEY"),"Never embed admin secrets in report");
assert.ok(!js.includes("localStorage"),"No private reports persisted in browser storage");
assert.match(js,/credentials:"same-origin"/,"Private TikTok query should use existing secured cookie");

const mock = {};
function element(id){
 const e={id,value:"",textContent:"",innerHTML:"",disabled:false,options:[],
  querySelector(selector){return selector===".report-head" && this.innerHTML.includes('class="report-head"') ? {} : null;},
  classList:{toggle(){}},listeners:{},
  append(child){this.options.push(child);if(!this.value)this.value=child.value;},
  addEventListener(name,cb){this.listeners[name]=cb;}};
 mock[id]=e;return e;
}
for(const id of ["creator","mode","period","comment","report","generate","status","creatorWrap","print","copy"])
 element(id);
mock.mode.value="creator";mock.period.value="30";
mock.comment.value='Análisis <script>alert("x")</script> & cierre';
const document={
 readyState:"complete",
 getElementById:id=>mock[id],
 createElement:tag=>({tag,value:"",textContent:""}),
 addEventListener(){}
};
let prints=0;
const ctx=vm.createContext({document,window:{print(){prints++;},location:{search:""}},URLSearchParams,
 navigator:{clipboard:{async writeText(){}}},fetch:async()=>({ok:false,status:401}),
 Intl,Date,Math,JSON,console,
 REPORT_DATA:data,YOUTUBE_TRENDS:youtubeTrends,INSTAGRAM_TRENDS:instagramTrends,
 INSTAGRAM_OFFICIAL:null,TWITCH_OFFICIAL:null,DATA_HEALTH:null,YOUTUBE_MULTIYEAR:multiyear,YOUTUBE_YOY:yoy,TIKTOK_REYDAMA_MANUAL:manualTikTok,INSTAGRAM_REYDAMA_MANUAL:manualInstagram});
new vm.Script(js,{filename:"reports/report.js"}).runInContext(ctx);
await new Promise(resolve=>setImmediate(resolve));
assert.ok(mock.creator.options.length>=20,"All creators should populate selector");
assert.match(mock.report.innerHTML,/Creator Performance &amp; Partnership Assessment/);
const selected=data.creators.find(c=>c.name==="Rey Enigma");
assert.ok(selected,"Expected Rey Enigma in the fixture");
mock.creator.value=selected.id;
await mock.generate.listeners.click();
await new Promise(resolve=>setImmediate(resolve));
assert.ok(mock.report.innerHTML.includes("Rey Enigma"),"Explicitly selected creator report should have real data");
assert.ok(!mock.report.innerHTML.includes('<script>alert("x")</script>'),"Analyst comment must be escaped");
assert.ok(mock.report.innerHTML.includes("Histórico")&&mock.report.innerHTML.includes("2024"),"Historical YoY creator section should render");
assert.ok(mock.report.innerHTML.includes("Fuentes, período y límites"),"Methodology should appear");
assert.ok(mock.report.innerHTML.includes("no equivalen a vistas ganadas")||mock.report.innerHTML.includes("no vistas ganadas"),"Must distinguish accumulated video views from period views");
// Counterfactual fixtures test real schema of observed 30-day baselines, not guessed numeric deltas.
const first=selected;
youtubeTrends.channels[first.id].deltas["30"]={baseDate:"2026-10-11",latestDate:"2026-11-10",views:5000,subs:100,videos:1};
instagramTrends.profiles["rey.enigma"].deltas["30"]={value:9,baseDate:"2026-10-11",latestDate:"2026-11-10"};
mock.generate.listeners.click();
await new Promise(resolve=>setImmediate(resolve));
assert.ok(mock.report.innerHTML.includes("+100"),"Use YouTube delta.subs from observed-baseline structure");
assert.ok(mock.report.innerHTML.includes("+9"),"Use Instagram delta.value from observed-baseline structure");
const reydama=data.creators.find(c=>c.name==="Reydama");
assert.ok(reydama,"Reydama must exist in the YouTube creator catalog");
mock.creator.value=reydama.id;
await mock.generate.listeners.click();
await new Promise(resolve=>setImmediate(resolve));
assert.ok(mock.report.innerHTML.includes("Estimación manual · TikTok"),"ReyDama provisional TikTok metrics must be labeled");
assert.ok(mock.report.innerHTML.includes("283.903"),"Show aggregate excluding pinned 2020 video");
assert.ok(mock.report.innerHTML.includes("119"),"Report must clearly scope 119 eligible posts");
assert.ok(mock.report.innerHTML.includes("fijado de 2020"),"Explain the old viral exclusion");
assert.ok(mock.report.innerHTML.includes("Estimación manual · Instagram"),"Instagram screenshot metrics should be labeled as manually observed");
assert.ok(mock.report.innerHTML.includes("1.572.275"),"ReyDama report should display estimated observed Instagram total");
assert.ok(mock.report.innerHTML.includes("124"),"Show Reel sample size without claiming official completeness");
assert.ok(mock.report.innerHTML.includes("no representan vistas ganadas durante 2026"),"Accumulated counts cannot be described as period growth");
assert.ok(mock.report.innerHTML.includes("no equivalen a visualizaciones obtenidas durante 2025"),"Avoid assigning aggregate views to a calendar year");
mock.mode.value="market";mock.generate.listeners.click();
await new Promise(resolve=>setImmediate(resolve));
assert.ok(mock.report.innerHTML.includes("Panorama de creadores"));
assert.ok(mock.report.innerHTML.includes("Comparativa histórica"),"Spanish market report includes multiyear comparisons");
assert.ok(mock.report.innerHTML.includes("Enero–diciembre"),"Spanish market report includes matched-month Jan–Dec comparison");
assert.ok(mock.report.innerHTML.includes(`${yoy.completeCount}/${yoy.rosterCount}`),"Market report uses identical comparable cohort");
assert.ok(mock.report.innerHTML.includes("Oportunidades para Partnerships"));
assert.ok(mock.report.innerHTML.includes("La clasificación utiliza vistas"));
mock.print.listeners.click();
assert.equal(prints,1,"User should be able to print / save as PDF");
assert.ok(!mock.report.innerHTML.includes("undefined"),"No undefined values in the report output");
console.log("Executive Reports: placeholders, rendering, analyst escaping, methodology, market view and PDF action OK");

// Exercise the complete English renderer with identical source data, including manual ReyDama evidence.
const en={};
for(const id of ["creator","mode","period","comment","report","generate","status","creatorWrap","print","copy"]){
  en[id]={id,value:"",textContent:"",innerHTML:"",disabled:false,options:[],
    querySelector(selector){return selector===".report-head" && this.innerHTML.includes('class="report-head"')?{}:null;},
    classList:{toggle(){}},listeners:{},
    append(child){this.options.push(child);if(!this.value)this.value=child.value;},
    addEventListener(name,cb){this.listeners[name]=cb;}};
}
en.mode.value="creator";en.period.value="30";
en.comment.value="Partnership interpretation <b>must be escaped</b>.";
const enDocument={
  readyState:"complete",
  getElementById:id=>en[id],
  createElement:tag=>({tag,value:"",textContent:""}),
  addEventListener(){}
};
let enPrinted=0;
const enContext=vm.createContext({
  document:enDocument,window:{print(){enPrinted++;},location:{search:"?lang=en&mode=creator&creator="+reydama.id+"&period=30"}},
  URLSearchParams,Intl,Date,Math,JSON,console,
  navigator:{clipboard:{async writeText(){}}},fetch:async()=>({ok:false,status:401}),
  REPORT_DATA:data,YOUTUBE_TRENDS:youtubeTrends,INSTAGRAM_TRENDS:instagramTrends,
  INSTAGRAM_OFFICIAL:null,TWITCH_OFFICIAL:null,DATA_HEALTH:null,YOUTUBE_MULTIYEAR:multiyear,YOUTUBE_YOY:yoy,
  TIKTOK_REYDAMA_MANUAL:manualTikTok,INSTAGRAM_REYDAMA_MANUAL:manualInstagram
});
new vm.Script(englishJs,{filename:"reports/report.en.js"}).runInContext(enContext);
await new Promise(resolve=>setImmediate(resolve));
assert.ok(en.report.innerHTML.includes("Creator Performance &amp; Partnership Assessment"));
assert.ok(en.report.innerHTML.includes("Reydama"),"English report must preserve creator selection");
assert.ok(en.report.innerHTML.includes("Historical performance"),"English creator profile includes years 2022–2025");
assert.ok(en.report.innerHTML.includes("Sources, reporting period and interpretation limits"));
assert.ok(en.report.innerHTML.includes("Manual estimate · Instagram @reydamaoficial"));
assert.ok(en.report.innerHTML.includes("Manual estimate · TikTok @reydamayt"));
assert.ok(en.report.innerHTML.includes("11,151,969"),"ReyDama exact 2025 matched-period baseline");
assert.ok(en.report.innerHTML.includes("16,184,092"),"ReyDama 2026 Jan-Dec observed views");
assert.ok(en.report.innerHTML.includes("1,572,275"),"Use en-US number formatting with same Meta screenshot counts");
assert.ok(en.report.innerHTML.includes("283,903"),"Use identical 119-video TikTok scope excluding 2020 post");
assert.ok(en.report.innerHTML.includes("pinned 2020 video"),"English commentary must explain excluded viral post");
assert.ok(en.report.innerHTML.includes("NOT views gained"),"English caveats must distinguish lifetime vs period views");
assert.ok(!en.report.innerHTML.includes("<b>must be escaped</b>"),"English analyst commentary must be escaped");
en.mode.value="market";
await en.generate.listeners.click();
await new Promise(resolve=>setImmediate(resolve));
assert.ok(en.report.innerHTML.includes("Creator landscape"));
assert.ok(en.report.innerHTML.includes("Historical comparison"),"English report includes multiyear comparison");
assert.ok(en.report.innerHTML.includes("January–December"),"English market report includes matched-month analysis");
assert.ok(en.report.innerHTML.includes("Partnership opportunities"));
assert.ok(en.report.innerHTML.includes("This ranking uses views recorded by vidIQ"));
en.print.listeners.click();
assert.equal(enPrinted,1,"English report must support Save as PDF");
assert.ok(!en.report.innerHTML.includes("undefined"));
console.log("Executive Reports English: source parity, translation, privacy caveats, market view and print OK");

