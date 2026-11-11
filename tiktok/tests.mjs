// Self-contained smoke test for TikTok Worker. No network or real credentials.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {webcrypto} from "node:crypto";
import vm from "node:vm";
globalThis.crypto ||= webcrypto;
const source=await readFile("tiktok/worker.js","utf8");
const {default:worker}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
class FakeKV {
  store=new Map();
  async get(key,format){const raw=this.store.get(key);return format==="json" && raw?JSON.parse(raw):raw??null;}
  async put(key,value){this.store.set(key,value);}
  async delete(key){this.store.delete(key);}
  async list({prefix}){return {keys:[...this.store.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}
}
const kv=new FakeKV();
const env={TIKTOK_CLIENT_KEY:"sandbox-key",TIKTOK_CLIENT_SECRET:"sandbox-secret",TIKTOK_ADMIN_KEY:"private-test-key",
  TIKTOK_ENCRYPTION_KEY:Buffer.alloc(32,7).toString("base64"),__OFFLINE_TEST_ONLY:true,TIKTOK_STORE:kv,ASSETS:{fetch:async()=>new Response("asset",{status:200})}};
let videoPage=0;
const newer=Math.floor(Date.now()/1000)-5000;
const earlier=newer-86400*60;
const video=(id,views,time)=>({id:String(id),title:"Chess "+id,create_time:time,view_count:views,like_count:10,comment_count:2,share_count:1,share_url:"https://www.tiktok.com/@el_divis/video/"+id});
globalThis.fetch=async(uri,opts={})=>{
 const path=String(uri);
 if(path.endsWith("/v2/oauth/token/"))return Response.json({access_token:"fake-access",refresh_token:"fake-refresh",expires_in:86400,refresh_expires_in:31536000,open_id:"fake-open",scope:"user.info.stats,video.list,user.info.basic"});
 if(path.includes("/v2/video/list/")){
  videoPage++;
  if(videoPage%2===1)return Response.json({data:{videos:[video("7706620305573154081",3000,newer)],has_more:true,cursor:12345},error:{code:"ok"}});
  return Response.json({data:{videos:[video("7706297211499351328",1000,earlier)],has_more:false,cursor:23456},error:{code:"ok"}});
 }
 if(path.includes("/v2/user/info/"))return Response.json({data:{user:{display_name:"el_divis",follower_count:500,following_count:10,video_count:200,likes_count:5000}},error:{code:"ok"}});
 throw new Error("Unexpected outbound fetch "+path);
};
const base="https://chess-creator-intelligence.pages.dev";
const req=(path,method="GET",headers={})=>worker.fetch(new Request(base+path,{method,headers}),env);
const auth={Authorization:"Bearer private-test-key"};
let response=await req("/api/tiktok/analytics");assert.equal(response.status,401);
response=await req("/api/tiktok/analytics","GET",auth);assert.equal((await response.json()).connected,false);
response=await req("/api/tiktok/start","POST",auth);
assert.equal(response.status,200);
const cookie=response.headers.get("set-cookie").split(";")[0];
const url=new URL((await response.json()).authorize_url);
const state=url.searchParams.get("state");
assert.equal(state.length,64);
response=await req("/api/tiktok/callback?code=testcode&state="+state,"GET",{Cookie:cookie});
assert.equal(response.status,303);
assert.equal(kv.store.has("sandbox:el_divis"),true);
assert.equal(kv.store.get("sandbox:el_divis").includes("fake-access"),false,"Token must be encrypted in KV");
response=await req("/api/tiktok/collect","POST",auth);
assert.equal(response.status,200,"Collector response: "+JSON.stringify(await response.clone().json()));
const collection=await response.json();
assert.equal(collection.videos,2);assert.equal(collection.status,"fresh");assert.equal(collection.pages,2);
assert.equal(kv.store.get("sandbox:snapshot:"+new Date().toISOString().slice(0,10)) !== undefined,true,"Expected daily snapshot in KV");
response=await req("/api/tiktok/analytics","GET",auth);
assert.equal(response.status,200);
const data=await response.json();
assert.equal(data.connected,true);assert.equal(data.profile.followers,500);
assert.equal(data.videoCount,2);assert.equal(data.recent30Count,1);assert.equal(data.historyDays,1);
assert.equal(data.topAll[0].views,3000);assert.equal(data.topAll[0].gained["7"],null);
assert.equal(data.baselines["7"],null);
assert.equal(kv.store.size,2,"Only ciphertext tokens and a dated snapshot should be stored");
console.log("TikTok OAuth, encryption, pagination, snapshot and private analytics: OK");

// Regression check: chart rendering declares fill separately (no undefined variable).
const analyticsHtml = await readFile("tiktok/analytics.html", "utf8");
assert.ok(analyticsHtml.includes('const fill=document.createElement("div")'));
assert.ok(!analyticsHtml.includes('track.className="track",fill=document'));


// Session regression: login once, HttpOnly cookie, 14-day expiration, logout and CSRF enforcement.
const noOriginLogin=await req("/api/tiktok/session","POST",{"Content-Type":"application/json"});
assert.equal(noOriginLogin.status,403,"Cross-site session creation must be denied");
const browserLogin=await worker.fetch(new Request(base+"/api/tiktok/session",{
 method:"POST",headers:{"Content-Type":"application/json","Origin":base},
 body:JSON.stringify({admin_key:"private-test-key"})
}),env);
assert.equal(browserLogin.status,200,"Valid same-origin admin login should succeed");
const sessionCookie=browserLogin.headers.get("set-cookie");
assert.match(sessionCookie,/HttpOnly/);assert.match(sessionCookie,/SameSite=Strict/);
assert.match(sessionCookie,/Secure/);assert.match(sessionCookie,/Max-Age=1209600/);
const clientCookie=sessionCookie.split(";")[0];
let sessionResponse=await req("/api/tiktok/session","GET",{Cookie:clientCookie});
assert.equal((await sessionResponse.json()).authenticated,true);
sessionResponse=await req("/api/tiktok/analytics","GET",{Cookie:clientCookie});
assert.equal(sessionResponse.status,200,"Cookie should authorize protected analytics without retyping key");
sessionResponse=await worker.fetch(new Request(base+"/api/tiktok/collect",{
 method:"POST",headers:{Cookie:clientCookie,Origin:"https://malicious.example"}
}),env);
assert.equal(sessionResponse.status,403,"Cookie-only cross-site POST must be blocked");
sessionResponse=await worker.fetch(new Request(base+"/api/tiktok/logout",{
 method:"POST",headers:{Cookie:clientCookie,Origin:base}
}),env);
assert.equal(sessionResponse.status,200);
assert.match(sessionResponse.headers.get("set-cookie"),/Max-Age=0/);
const dashboardHtml=await readFile("dashboard_template.html","utf8");
assert.ok(dashboardHtml.includes('id="tiktok"'),"Main dashboard should have TikTok section");
assert.ok(dashboardHtml.includes('"/api/tiktok/session"'),"Main dashboard should use a server session");
assert.ok(!dashboardHtml.includes("TIKTOK_CLIENT_SECRET"),"Never embed a TikTok secret in HTML");


// Static script syntax: template data injection markers are replaced with valid JSON.
for(const [name,html] of [["main dashboard",dashboardHtml],["TikTok details",analyticsHtml]]) {
  const matches=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  assert.ok(matches.length>0,name+" should contain scripts");
  for(const [index,match] of matches.entries()) {
    const code=match[1].replace(/\/\*__[A-Z_]+__\*\//g,"null");
    new vm.Script(code,{filename:name+":script-"+index});
  }
}

