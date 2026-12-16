import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const data=JSON.parse(readFileSync("data/youtube_yoy_2025_2026.json","utf8"));
const page=readFileSync("comparison/youtube_template.html","utf8");
const logic=readFileSync("comparison/youtube.js","utf8");
const panel=readFileSync("dashboard_template.html","utf8");
const builder=readFileSync("construir_panel.py","utf8");
const workflow=readFileSync(".github/workflows/actualizacion-diaria.yml","utf8");
assert.equal(data.rosterCount,36);
assert.equal(data.channels.length,36);
assert.equal(new Set(data.channels.map(c=>c.id)).size,36);
assert.equal(data.completeCount,30,"Same-cohort comparisons must require all ten months");
const comparable=data.channels.filter(c=>c.comparability==="complete");
assert.equal(comparable.length,30);
assert.equal(data.channels.filter(c=>c.comparability!=="complete").length,6);
const x=comparable.reduce((t,c)=>t+c.views2025,0);
const y=comparable.reduce((t,c)=>t+c.views2026,0);
assert.equal(data.aggregate.views2025,x);
assert.equal(data.aggregate.views2026,y);
assert.equal(data.aggregate.viewsYoY,(y/x-1)*100);
const reydama=data.channels.find(c=>c.name==="Reydama");
assert.equal(reydama.views2025,9943549,"2025 must use previous month-end baselines");
assert.equal(reydama.views2026,12024148,"Use January–October only, excluding partial November");
assert.ok(reydama.months2025.every((x,i)=>x.month===i+1&&x.coverage==="complete"));
assert.ok(reydama.months2026.every((x,i)=>x.month===i+1&&x.coverage==="complete"));
const missing=data.channels.find(c=>c.name==="Alba de Lomas");
assert.equal(missing.comparability,"insufficient");
assert.equal(missing.views2025,null);
assert.equal(missing.viewsYoY,null);
const revised=data.channels.find(c=>c.name==="Tactiquero");
assert.equal(revised.views2025,-205446);
assert.equal(revised.viewsYoY,null,"Percentages must not be calculated against a negative prior baseline");
assert.ok(data.channels.every(c=>c.months2025.length===10&&c.months2026.length===10));
assert.ok(data.channels.every(c=>c.historicalYears.length===4));
assert.ok(page.includes("/*__YOUTUBE_YOY__*/"));
assert.ok(builder.includes("/*__YOUTUBE_YOY__*/"));
assert.ok(builder.includes("youtube-comparison.html"));
assert.ok(panel.includes('/youtube-comparison.html'));
assert.ok(workflow.includes("cp youtube-comparison.html site/youtube-comparison.html"));
assert.ok(workflow.includes("cp comparison/youtube.js site/comparison/youtube.js"));
assert.ok(workflow.includes("node comparison/tests.mjs"));
assert.ok(!logic.includes("localStorage"));
new vm.Script(logic,{filename:"comparison/youtube.js"});

const ids=["scope","creator","creatorBox","metric","sort","kpiLabelA","kpiLabelB","valueA","valueB",
"valueChange","kpiCoverage","valueCoverage","coverageNote","changeCaption","chartSubtitle","insight",
"monthlyPlot","historySubtitle","annualPlot","movementTitle","movementSubtitle","movers","tableCount","rankingRows"];
const elements=new Map();
for(const id of ids){
 elements.set(id,{id,value:"",innerHTML:"",textContent:"",options:[],listeners:{},classList:{add(){},remove(){},toggle(){}},
  append(opt){this.options.push(opt);if(!this.value)this.value=opt.value;},
  setAttribute(){},addEventListener(event,handler){this.listeners[event]=handler;},
  querySelectorAll(){return[{dataset:{scope:"market"},setAttribute(){}},{dataset:{scope:"creator"},setAttribute(){}}]}
 });
}
const doc={readyState:"complete",getElementById:id=>elements.get(id),createElement:tag=>({tag,value:"",textContent:""}),addEventListener(){}};
const win={location:{href:"https://example.test/youtube-comparison.html?scope=market",search:"?scope=market"},
 history:{replaceState(){} }};
const ctx=vm.createContext({YOUTUBE_YOY:data,document:doc,window:win,URL,URLSearchParams,
 Intl,Date,Math,JSON,Number,Object,Map,Set,Array,String,console});
new vm.Script(logic,{filename:"comparison/youtube.js"}).runInContext(ctx);
assert.match(elements.get("valueCoverage").textContent,/30 \/ 36/);
assert.match(elements.get("monthlyPlot").innerHTML,/<svg/);
assert.ok(elements.get("rankingRows").innerHTML.includes("Reydama"));
assert.ok(elements.get("rankingRows").innerHTML.includes("Cobertura insuficiente"));
const creator=elements.get("creator");
creator.value=reydama.id;
creator.listeners.change({target:{value:reydama.id}});
assert.equal(elements.get("valueA").textContent,"9.943.549");
assert.equal(elements.get("valueB").textContent,"12.024.148");
assert.ok(elements.get("annualPlot").innerHTML.includes("2026*"));
const metric=elements.get("metric");
metric.listeners.change({target:{value:"subs"}});
assert.match(elements.get("monthlyPlot").innerHTML,/<svg/);
metric.listeners.change({target:{value:"uploads"}});
assert.match(elements.get("monthlyPlot").innerHTML,/<svg/);
console.log("YouTube YoY: 36 channels, 30 aligned, correct 2025 baselines, partial exclusions, chart and 3 metrics OK");
