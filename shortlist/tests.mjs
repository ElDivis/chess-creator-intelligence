import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import vm from "node:vm";
const html=readFileSync("shortlist/template.html","utf8");
const js=readFileSync("shortlist/shortlist.js","utf8");
const builder=readFileSync("construir_panel.py","utf8");
const workflow=readFileSync(".github/workflows/actualizacion-diaria.yml","utf8");
const main=readFileSync("dashboard_template.html","utf8");
const duel=readFileSync("compare/template.html","utf8");
const roster=JSON.parse(readFileSync("datos_dashboard.json","utf8"));
new vm.Script(js,{filename:"shortlist.js"});
assert.equal(roster.creators.length,37);
assert.equal(roster.creators.filter(c=>!c.benchmark).length,36);
for(const id of ["campaign","category","style","scope","candidate","search","metric","add","chips","rows","summary","pdf","share","notes","method"]){
 assert.ok(html.includes('id="'+id+'"'),"Missing control: "+id);
}
assert.ok(js.includes("selected.length<3"),"Require at least three channels for PDF/share");
assert.ok(js.includes("selected.length>=5"),"Prevent adding sixth channel");
assert.ok(js.includes("new Set(allowed)")&&js.includes("map.has(id)"),"Deduplicate and validate URL selections");
assert.ok(js.includes("esc(c.name)")&&js.includes("esc(c.category"),"Escape source-derived HTML");
assert.ok(js.includes("n>=5")||js.includes("a.length<5"),"Do not display percentiles from tiny samples");
assert.ok(js.includes("before>0")&&js.includes("months.length===10"),"YoY comparison must use complete months and positive base");
assert.ok(js.includes("window.print()"),"PDF must have real print action");
assert.ok(html.includes("@media print")&&html.includes("A4 landscape"),"Provide printable A4 sheet");
assert.ok(html.includes("SHORTLIST_DATA")&&builder.includes("shortlist_template.replace(shortlist_marker, encode(compare_data))"),"Reuse comparison's normalized inputs");
assert.ok(workflow.includes("node shortlist/tests.mjs")&&workflow.includes("cp campaign-shortlist.html site/campaign-shortlist.html")&&workflow.includes("cp shortlist/shortlist.js site/shortlist/shortlist.js"),"CI and deployment wired");
assert.ok(main.includes('href="/campaign-shortlist.html"')&&duel.includes('href="/campaign-shortlist.html"'),"Shortlist discoverable from both entry points");
if(existsSync("campaign-shortlist.html")){
 const built=readFileSync("campaign-shortlist.html","utf8");
 assert.ok(!built.includes("/*__SHORTLIST_DATA__*/"),"Built shortlist must embed actual data");
 assert.ok(built.includes('"creators":['),"Shortlist must include its creator roster");
}

for(const id of ["shortlistView","comparisonView","reportView","quickCards","historyChart","formatCards","reportCards","reportGoal","reportInsights","reportNotes","goal","budget"]){
 assert.ok(html.includes('id="'+id+'"'),"Missing Campaign Intelligence 2.1 component "+id);
}
assert.ok(html.includes('role="tablist"')&&html.includes('role="tabpanel"'),"Views must expose semantic tabs");
assert.ok(js.includes("setView(v)")&&js.includes("renderDeep()"),"Tabs and deep comparison must update from shortlist selection");
assert.ok(js.includes('chartMode==="indexed"')&&js.includes("x.values[0]>0"),"Index view must require positive base");
assert.ok(js.includes("months2026")&&js.includes("length===10"),"Never interpolate incomplete historical series");
assert.ok(js.includes("partial")&&js.includes("n>0&&!partial"),"Avoid media-per-video claims from incomplete inventories");
assert.ok(js.includes("No hay datos suficientes para inferir conversiones"),"Disclose absence of conversion data");
assert.ok(js.includes("no se fabrican scores")||js.includes("no se fabrican scores")===false&&html.includes("No se calculan scores subjetivos."),"No synthetic scoring");
assert.ok(html.includes(".view[hidden]")&&html.includes("@media print"),"Hide inactive views but show report in print");
assert.ok(js.includes("reportStats")&&js.includes("reportNotes"),"Executive report must contain traceable fields");

console.log("Campaign Shortlist: data reuse, selection limits, filters, benchmarks, links, PDF, CI and deploy hooks OK");