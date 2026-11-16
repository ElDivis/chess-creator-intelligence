// English market HTML regression checks (no browser, no credentials).
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";

const routes=["index.html","creator-rankings.html","partnerships-radar.html",
 "creator-compare.html","campaign-shortlist.html","reports.html",
 "youtube-comparison.html","audit.html"];
for(const page of routes){
 const content=await readFile("markets/en/"+page,"utf8");
 const scripts=[...content.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
 for(const [index,match] of scripts.entries()){
  new vm.Script(match[1],{filename:"markets/en/"+page+":script-"+index});
 }
 assert.match(content,/\/markets\/switch\.js/);
 assert.doesNotMatch(content,/\/\*__(?:MARKET_DATA|RANKINGS_DATA|RADAR_DATA|COMPARE_DATA|SHORTLIST_DATA|AUDIT_DATA)__\*\//);
}
const js=await readFile("markets/switch.js","utf8");
new vm.Script(js);
for(const endpoint of ["/creator-rankings.html","/partnerships-radar.html",
 "/campaign-shortlist.html","/creator-compare.html","/reports.html"]){
 assert.ok(js.includes(endpoint.slice(1)),endpoint+" should stay in market scope");
}
assert.ok(js.includes("location.assign(destination(select.value))"));
assert.ok(js.includes("MutationObserver"),"Dynamically generated shortlist links must keep scope");
const english=JSON.parse(await readFile("markets/en/datos_dashboard.json","utf8"));
const spanish=JSON.parse(await readFile("datos_dashboard.json","utf8"));
assert.equal(english.meta.market,"en");
const englishIds=new Set(english.creators.map(x=>x.id));
assert.equal(englishIds.size,12);
assert.equal(english.creators.filter(x=>!x.benchmark).length,11);
assert.ok(spanish.creators.every(x=>!englishIds.has(x.id)),"No creator can leak between markets");
assert.ok(english.creators.every(x=>x.v7===null||Number.isFinite(x.v7)));
assert.ok(english.creators.every(x=>x.v30===null||Number.isFinite(x.v30)));
console.log("Multi-market: 8 English pages, selectors, JS syntax, creator scope and measured-delta semantics: OK");
