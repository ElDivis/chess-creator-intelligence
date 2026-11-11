// Self-contained smoke test for TikTok Worker. No network or real credentials.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {webcrypto} from "node:crypto";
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
\n// Regression check: chart rendering must declare fill separately (no reference to an undeclared variable).\nconst analyticsHtml=await readFile("tiktok/analytics.html","utf8");\nassert.match(analyticsHtml,/const fill=document\\.createElement\\("div"\\)/);\nassert.doesNotMatch(analyticsHtml,/track\\.className="track",fill=document/);\n