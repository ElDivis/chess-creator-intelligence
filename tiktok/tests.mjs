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
assert.equal(kv.store.size,3,"Encrypted tokens, cursor checkpoint, and dated snapshot should be stored");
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
assert.match(sessionCookie,/Path=\/api\//,"Admin cookie must also reach the protected Meta API");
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



// Backfill regression: 45 pages of videos must be captured over two runs,
// without deleting the original 500 videos and without inventing zero deltas
// for records not refreshed in a later snapshot.
const deepKv=new FakeKV();
deepKv.store.set("sandbox:el_divis",kv.store.get("sandbox:el_divis"));
const deepEnv={...env,TIKTOK_STORE:deepKv};
let version=0;
globalThis.fetch=async(uri,opts={})=>{
  const path=String(uri);
  if(path.includes("/v2/video/list/")){
    const body=JSON.parse(opts.body);
    const page=body.cursor==null?0:Number(body.cursor);
    const vids=Array.from({length:20},(_,i)=>
      video(String(7700000000000000000n+BigInt(page*20+i)),10000-page*100+version,
            newer-(page*20+i)*500));
    return Response.json({data:{videos:vids,has_more:page<44,cursor:page+1},error:{code:"ok"}});
  }
  if(path.includes("/v2/user/info/")){
    return Response.json({data:{user:{display_name:"el_divis",follower_count:5000,
      video_count:900,likes_count:70000}},error:{code:"ok"}});
  }
  throw Error("Unexpected request during deep test "+path);
};
const deepReq=(path,method="GET")=>worker.fetch(new Request(base+path,{method,headers:auth}),deepEnv);
let deep=await deepReq("/api/tiktok/collect","POST");
let deepResult=await deep.json();
assert.equal(deepResult.status,"partial");
assert.equal(deepResult.videos,500);
assert.equal(deepResult.inventoryComplete,false);
assert.equal(deepResult.pages,25);
// Simulate a new day of collection without changing the Node test clock.
const snapshotKey="sandbox:snapshot:"+new Date().toISOString().slice(0,10);
const oldDay=new Date(Date.now()-86400000).toISOString().slice(0,10);
const prior=JSON.parse(deepKv.store.get(snapshotKey));
prior.videos.forEach(v=>{v.observedAt=oldDay;});
deepKv.store.set(snapshotKey,JSON.stringify(prior));
deep=await deepReq("/api/tiktok/collect","POST");
deepResult=await deep.json();
assert.equal(deepResult.videos,900,"Second run must retain the prior 500 and add older pages");
assert.equal(deepResult.inventoryComplete,true,"The older-page cursor is exhausted");
const dateKey="sandbox:snapshot:"+new Date().toISOString().slice(0,10);
let current=JSON.parse(deepKv.store.get(dateKey));
assert.equal(current.videos.length,900);
assert.equal(current.observedToday,500);
assert.equal(current.staleVideoCount,400);
assert.equal(new Set(current.videos.map(v=>v.id)).size,900);
assert.equal(deepKv.store.get("sandbox:backfill:fake-open").includes('"complete":true'),true);
version=30;
// Simulate advancing to another day: older stored counters are stale again.
const prior3=JSON.parse(deepKv.store.get(dateKey));
prior3.videos.forEach(v=>{v.observedAt=oldDay;});
deepKv.store.set(dateKey,JSON.stringify(prior3));
deep=await deepReq("/api/tiktok/collect","POST");
deepResult=await deep.json();
assert.equal(deepResult.pages,5,"Once backfill is complete, only refresh a recent window");
assert.equal(deepResult.videos,900);
assert.equal(deepResult.staleVideoCount,800);
current=JSON.parse(deepKv.store.get(dateKey));
assert.equal(current.videos.find(v=>v.id===String(7700000000000000000n)).views,10030);
const baselineDate=new Date(Date.now()-7*86400000).toISOString().slice(0,10);
const before={...current,date:baselineDate,
  videos:current.videos.map(v=>({...v,observedAt:baselineDate,views:v.views-10}))};
deepKv.store.set("sandbox:snapshot:"+baselineDate,JSON.stringify(before));
deep=await deepReq("/api/tiktok/analytics");
const checked=await deep.json();
const refreshed=checked.topAll.find(x=>x.id===String(7700000000000000000n));
const stale=checked.topAll.find(x=>x.id===String(7700000000000000200n));
assert.equal(refreshed.gained["7"],10);
assert.equal(stale.gained["7"],null,"Stale inventory must not produce a fake zero view delta");
assert.equal(checked.inventoryComplete,true);
assert.equal(checked.staleVideoCount,800);
console.log("TikTok >500 incremental backfill, freshness, and safe deltas: OK");


// Meta private storage shares an admin session but never publishes Insights.
const privateDate=new Date().toISOString().slice(0,10);
const insightPayload={date:privateDate,account:"eldivis",source:"Meta Graph API",
  status:"available",metrics:{reach:{status:"available",values:[{date:privateDate,value:1234}]},
   saves:{status:"permissions_required",values:[]}},
  media:[{id:"17910000000000001",date:privateDate,mediaType:"REELS",
          saved:22,shares:7,views:5000}]};
let metaResponse=await req("/api/meta/insights");
assert.equal(metaResponse.status,401,"Public visitors must not read owner Insights");
metaResponse=await worker.fetch(new Request(base+"/api/meta/insights",{
 method:"POST",headers:{"Content-Type":"application/json",...auth},
 body:JSON.stringify(insightPayload)
}),env);
assert.equal(metaResponse.status,200);
const privateStored=kv.store.get("cci:meta:own-insights:"+privateDate);
assert.ok(privateStored && !privateStored.includes("1234"),
          "Owner statistics must be AES encrypted in KV");
metaResponse=await req("/api/meta/insights","GET",{Cookie:clientCookie});
assert.equal(metaResponse.status,200,"Admin session must authorize own Meta Insights");
metaResponse=await req("/api/meta/insights","GET",auth);
const privateHistory=await metaResponse.json();
assert.equal(privateHistory.private,true);
assert.equal(privateHistory.snapshots[0].metrics.reach.values[0].value,1234);
assert.equal(privateHistory.snapshots[0].media[0].saved,22);
metaResponse=await worker.fetch(new Request(base+"/api/meta/insights",{
 method:"POST",headers:{"Content-Type":"application/json",...auth},
 body:JSON.stringify({...insightPayload,account:"not-authorized"})
}),env);
assert.equal(metaResponse.status,400,"Reject unverified account write attempts");
console.log("Private Meta Insights: admin-only, encrypted, and validated: OK");


// Invite-only creator OAuth: independent credentials, collection and revocation.
const previousFetch=globalThis.fetch;
globalThis.fetch=async(uri,opts={})=>{
 const path=String(uri);
 if(path.endsWith("/v2/oauth/token/"))
  return Response.json({access_token:"creator-secret-access",
    refresh_token:"creator-secret-refresh",expires_in:86400,
    refresh_expires_in:31536000,open_id:"creator-open-1",
    scope:"user.info.basic,user.info.stats,video.list"});
 if(path.endsWith("/v2/oauth/revoke/"))return Response.json({success:true});
 return previousFetch(uri,opts);
};
let invited=await req("/api/tiktok/invites","POST");
assert.equal(invited.status,403,"Unauthenticated cross-origin-style requests are rejected before auth");
invited=await req("/api/tiktok/invites","POST",{...auth,Origin:base});
assert.equal(invited.status,200);
const invitation=await invited.json();
assert.equal(invitation.oneTime,true);
const invitationUrl=new URL(invitation.invite_url);
const invitationCode=invitationUrl.searchParams.get("invite");
assert.match(invitationCode,/^[a-f0-9]{64}$/);
let connected=await worker.fetch(new Request(base+"/api/tiktok/creator/start",{
 method:"POST",headers:{"Content-Type":"application/json",Origin:base},
 body:JSON.stringify({invite:invitationCode})
}),env);
assert.equal(connected.status,200);
const creatorCookie=connected.headers.get("set-cookie").split(";")[0];
const creatorAuth=new URL((await connected.json()).authorize_url);
const creatorState=creatorAuth.searchParams.get("state");
connected=await req("/api/tiktok/callback?code=creator-code&state="+creatorState,"GET",{Cookie:creatorCookie});
assert.equal(connected.status,303);
assert.equal(connected.headers.get("location"),"/tiktok-join.html?connected=1");
assert.equal(kv.store.has("sandbox:el_divis"),true,"Owner token must remain intact");
let roster=await req("/api/tiktok/creators","GET",auth);
let rosterData=await roster.json();
assert.equal(rosterData.count,1);
const key=rosterData.creators[0].key;
assert.match(key,/^[a-f0-9]{64}$/);
assert.equal(kv.store.get("cci:creator:token:"+key).includes("creator-secret-access"),false);
connected=await worker.fetch(new Request(base+"/api/tiktok/creator/start",{
 method:"POST",headers:{"Content-Type":"application/json",Origin:base},
 body:JSON.stringify({invite:invitationCode})
}),env);
assert.equal(connected.status,403,"A used invitation must not be reusable");
let creatorResp=await worker.fetch(new Request(base+"/api/tiktok/creator/collect",{
 method:"POST",headers:{...auth,Origin:base,"Content-Type":"application/json"},
 body:JSON.stringify({key})
}),env);
assert.equal(creatorResp.status,200);
const creatorCollection=await creatorResp.json();
assert.equal(creatorCollection.videos,500);
assert.equal(kv.store.has("creator:snapshot:"+key+":"+new Date().toISOString().slice(0,10)),true);
creatorResp=await req("/api/tiktok/creator/analytics?key="+key,"GET",auth);
const creatorAnalytics=await creatorResp.json();
assert.equal(creatorAnalytics.connected,true);
assert.equal(creatorAnalytics.videoCount,500);
assert.equal(creatorAnalytics.account,"creator:"+key);
creatorResp=await worker.fetch(new Request(base+"/api/tiktok/creator/remove",{
 method:"POST",headers:{...auth,Origin:base,"Content-Type":"application/json"},
 body:JSON.stringify({key})
}),env);
assert.equal(creatorResp.status,200);
assert.equal((await creatorResp.json()).removed,true);
assert.equal(kv.store.has("cci:creator:token:"+key),false);
assert.equal(kv.store.has("sandbox:el_divis"),true,"Removing a creator must not revoke the owner's token");
console.log("TikTok creator invites, OAuth isolation, collection and revoke/delete: OK");
