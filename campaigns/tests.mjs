import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseCsv,validateRows,analyze,scenario,csvEncode,HEADER} from "./model.mjs";

const creators=[{id:"UC_TEST",name:"Test Creator"},{id:"UC_OTH",name:"Other Creator"}];
const lines=[HEADER.join(",")];
for(let i=1;i<=5;i++){
 lines.push(["es","UC_TEST","youtube","launch-"+i,"2026-11-0"+i,"awareness",
    i*10,10000,1500,200].join(","));
}
const result=validateRows(lines.join("\n"),"es",creators);
assert.equal(result.accepted.length,5);
assert.equal(result.errors.length,0);
const groups=analyze(result.accepted,creators);
assert.equal(groups.length,1);
assert.equal(groups[0].measuredCostPerUnit,3);
assert.equal(groups[0].lowCost,2);
assert.equal(groups[0].highCost,4);
const projection=scenario(groups[0],30);
assert.equal(projection.median,10000);
assert.equal(projection.low,7500);
assert.equal(projection.high,15000);
assert.equal(projection.basis,5);
assert.equal(scenario({...groups[0],confidence:"descriptive_median"},30),null);
assert.equal(scenario(groups[0],0),null);

const clipped=validateRows(lines.slice(0,3).join("\n"),"es",creators);
assert.equal(analyze(clipped.accepted,creators)[0].measuredCostPerUnit,null);
const mismatch=validateRows(lines.join("\n"),"en",creators);
assert.equal(mismatch.accepted.length,0);
assert.equal(mismatch.errors.length,5);

const dup=validateRows([lines[0],lines[1],lines[1]].join("\n"),"es",creators);
assert.equal(dup.accepted.length,1);
assert.equal(dup.errors[0].reason,"duplicate campaign");
const noOutcome=validateRows([lines[0],
  "es,UC_TEST,youtube,missing,2026-11-01,acquisition,20,1000,50,"].join("\n"),"es",creators);
assert.equal(noOutcome.accepted.length,0);
assert.match(noOutcome.errors[0].reason,/missing/);
const withoutOthers=validateRows([lines[0],
  "es,UC_TEST,youtube,x,2026-11-02,traffic,20,1000,10,"].join("\n"),"es",creators);
assert.equal(withoutOthers.accepted[0].registrations,null);
assert.equal(withoutOthers.accepted[0].clicks,10);
assert.equal(parseCsv('"one,two","a""b"\r\nc,d')[0][0],"one,two");
assert.ok(csvEncode([["=HYPERLINK(\"https://example.com\")"]]).includes("'=HYPERLINK"));
const frontend=readFileSync(new URL("./learning.js",import.meta.url),"utf8");
assert.ok(!frontend.includes("localStorage"));
assert.ok(!frontend.includes("sessionStorage"));
assert.ok(!frontend.includes("fetch("));
assert.ok(frontend.includes("file.text()"));
console.log("Campaign Learning: private local CSV parsing, market isolation, outcome groups, ranges and no fake projections OK");
