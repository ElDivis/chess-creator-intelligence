import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const roster=JSON.parse(readFileSync("datos_dashboard.json","utf8"));
const yoy=JSON.parse(readFileSync("data/youtube_yoy_2025_2026.json","utf8"));
const index=new Map(yoy.channels.map(c=>[c.id,c]));
const bundle={version:1,through:roster.meta.through,creators:roster.creators.map(c=>({
 id:c.id,name:c.name,category:c.category,style:c.style,url:c.url,subs:c.subs,views:c.views,benchmark:c.benchmark,
 v30:c.v30,subs30:c.subs30,formatFresh:c.formatFresh,
 avatarUrl:c.name==="Reydama"?"https://yt3.googleusercontent.com/test-avatar":c.name==="Pepe Cuenca"?"https://example.invalid/untrusted.jpg":null,
 yoy:{comparability:index.get(c.id)?.comparability,months2025:index.get(c.id)?.months2025,months2026:index.get(c.id)?.months2026}
}))};
assert.equal(bundle.creators.length,yoy.rosterCount);
assert.ok(bundle.creators.every(c=>c.yoy.months2025.length===12&&c.yoy.months2026.length===12));
const template=readFileSync("compare/template.html","utf8");
const js=readFileSync("compare/compare.js","utf8");
const builder=readFileSync("construir_panel.py","utf8");
const youtubeApi=readFileSync("actualizar_api.py","utf8");
const dashboard=readFileSync("dashboard_template.html","utf8");
const workflow=readFileSync(".github/workflows/actualizacion-diaria.yml","utf8");
assert.ok(template.includes("/*__COMPARE_DATA__*/"));
assert.ok(youtubeApi.includes("snippet.get(\"thumbnails\"")&&youtubeApi.includes("\"avatarUrl\": avatar"),"Daily YouTube API should capture official avatar thumbnails");
assert.ok(builder.includes("avatar_index")&&builder.includes("official_avatar")&&builder.includes("\"avatarUrl\": avatar_index"),"Comparison builder should match and validate official thumbnail URLs");
assert.ok(template.includes("avatar-image")&&template.includes("border-radius:50%"),"Avatar photos should be circular, responsive and printable");
assert.ok(builder.includes("creator-compare.html")&&builder.includes("/*__COMPARE_DATA__*/"));
assert.ok(dashboard.includes("/creator-compare.html"));
assert.ok(workflow.includes("cp creator-compare.html site/creator-compare.html"));
assert.ok(workflow.includes("cp compare/compare.js site/compare/compare.js"));
assert.ok(workflow.includes("node compare/tests.mjs"));
assert.ok(template.includes("@media print")&&template.includes("size:A4"));
assert.ok(!js.includes("localStorage")&&!js.includes("eval("));
new vm.Script(js,{filename:"compare/compare.js"});

const ids=["creatorA","creatorB","swap","period","export","profileA","profileB","kpis","legendA","legendB",
 "plot","plotTitle","plotSub","plotNote","insights","formats","formatSub","positioning","detailRows","thA","thB","cutoff","method","benchmarkScope","benchmarkCards","benchmarkSubtitle","benchmarkNote"];
const elements=new Map();
for(const id of ids){
 elements.set(id,{
   value:"",innerHTML:"",textContent:"",listeners:{},options:[],
   append(child){this.options.push(child);if(!this.value)this.value=child.value;},
   addEventListener(event,fn){this.listeners[event]=fn;},
   querySelectorAll(selector){return selector.includes("data-bench")?["market","size"].map(bench=>({dataset:{bench},setAttribute(){}})):["yoy","current","30"].map(period=>({dataset:{period},setAttribute(){}}));},
   setAttribute(){},classList:{add(){},remove(){},toggle(){}}
 });
}
const document={
 readyState:"complete",
 getElementById:id=>elements.get(id)??{textContent:"",innerHTML:""},
 createElement:tag=>({tag,value:"",textContent:""}),
 addEventListener(){}
};
let prints=0,latestUrl="";
const window={
 location:{href:"https://example.test/creator-compare.html?a=UC9XbAzqINqIMyQ41xujKnaQ&b=UC__DpjEd5qt7fBIpKEmVR-A",search:"?a=UC9XbAzqINqIMyQ41xujKnaQ&b=UC__DpjEd5qt7fBIpKEmVR-A"},
 history:{replaceState(_a,_b,url){latestUrl=url;}},
 print(){prints++;}
};
const sandbox=vm.createContext({COMPARE_DATA:bundle,document,window,URL,URLSearchParams,Intl,Date,Math,JSON,console});
new vm.Script(js,{filename:"compare/compare.js"}).runInContext(sandbox);
const el=id=>elements.get(id);
assert.equal(el("creatorA").options.length,roster.creators.length);
assert.equal(el("creatorB").options.length,roster.creators.length);
assert.ok(el("profileA").innerHTML.includes("Reydama"));
assert.ok(el("profileA").innerHTML.includes('src="https://yt3.googleusercontent.com/test-avatar"'),"Allowed official YouTube avatar should render");
assert.ok(el("profileA").innerHTML.includes("avatar-fallback"),"Initials should remain behind official portrait");
assert.ok(!el("profileB").innerHTML.includes("<img"),"Untrusted thumbnail hosts must never be embedded");
assert.ok(el("profileB").innerHTML.includes("Pepe Cuenca"));
let avatarRemoved=false;
el("profileA").listeners.error({target:{classList:{contains(name){return name==="avatar-image";}},remove(){avatarRemoved=true;}}});
assert.ok(avatarRemoved,"Broken avatar should be removed to reveal the initials fallback");
assert.ok(el("kpis").innerHTML.includes("11,15")||el("kpis").innerHTML.includes("11,2"));
assert.ok(el("plot").innerHTML.includes("<svg"));
assert.ok(el("benchmarkCards").innerHTML.includes("mediana"),"Benchmark must display market medians");
assert.ok(el("benchmarkCards").innerHTML.includes("P"),"Benchmark must show empirical percentiles");
assert.ok(el("benchmarkCards").innerHTML.includes(`Mercado general · ${roster.creators.filter(c=>!c.benchmark).length} canales`),"Exclude Chess.com ES as corporate reference");
assert.ok(el("benchmarkCards").innerHTML.includes("n="+roster.creators.filter(c=>!c.benchmark&&index.get(c.id)?.comparability==="complete"&&index.get(c.id).views2025>0).length),"YOY benchmark excludes missing/negative baselines");
el("benchmarkScope").listeners.click({target:{closest(){return {dataset:{bench:"size"}};}}});
assert.ok(el("benchmarkCards").innerHTML.includes("Tamaño similar · grandes · 11 canales"),"Segment selected creator against subscriber tercile");
assert.ok(el("benchmarkCards").innerHTML.includes("Tamaño similar · medianos · 12 canales"),"Compare different-sized creators against their own peers");
assert.ok(latestUrl.includes("bench=size"),"Benchmark choice should be shareable in URL");

assert.ok(el("positioning").innerHTML.includes("<svg"));
assert.ok(el("insights").innerHTML.includes("Momentum interanual"));
assert.ok(el("formats").innerHTML.includes("Shorts"));
assert.ok(el("detailRows").innerHTML.includes("Crecimiento vistas YoY"));
assert.ok(latestUrl.includes("a=UC9XbAzqINqIMyQ41xujKnaQ"));
el("swap").listeners.click();
assert.ok(el("profileA").innerHTML.includes("Pepe Cuenca"));
assert.ok(!el("profileA").innerHTML.includes("<img"),"Swapping creators preserves thumbnail validation");
assert.ok(el("profileB").innerHTML.includes("Reydama"));
const missing=roster.creators.find(x=>x.name==="Alba de Lomas");
el("creatorB").listeners.change({target:{value:missing.id}});
assert.ok(el("profileB").innerHTML.includes("Alba de Lomas"));
assert.ok(el("insights").innerHTML.includes("carecen")||el("insights").innerHTML.includes("Faltan"));
assert.ok(el("kpis").innerHTML.includes("—"),"No fabricated YoY for missing baseline");
assert.ok(el("benchmarkCards").innerHTML.includes("Sin muestra o base comparable suficiente"),"No percentile should be invented for missing historical data");
el("period").listeners.click({target:{closest(){return {dataset:{period:"30"}}}}});
assert.ok(el("kpis").innerHTML.includes("Visualizaciones · 30 días"));
el("period").listeners.click({target:{closest(){return {dataset:{period:"current"}}}}});
assert.ok(el("kpis").innerHTML.includes("Suscriptores · ene–dic 2026"));
el("export").listeners.click();
assert.equal(prints,1,"PDF action must open browser print dialog");
assert.ok(el("method").innerHTML.includes("vidIQ"));
assert.ok(!el("kpis").innerHTML.includes("undefined"));
console.log("Creator Comparison: duel, charts, missing data, period changes, links and PDF OK");
