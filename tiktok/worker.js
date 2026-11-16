// TikTok Sandbox OAuth for Cloudflare Pages advanced mode.
// Copy into site/_worker.js only after Cloudflare secrets and KV binding are configured.
const REDIRECT_PATH = "/api/tiktok/callback";
const SCOPES = "user.info.basic,user.info.stats,video.list";
const TOKEN_KEY = "sandbox:el_divis";
const COOKIE_NAME = "tiktok_oauth_state";
const TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const JSON_HEADERS = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const textResponse = (message, status=200) => new Response(message,{status,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});
const jsonResponse = (value, status=200) => new Response(JSON.stringify(value),{status,headers:JSON_HEADERS});
const fromBase64 = (value) => Uint8Array.from(atob(value), c=>c.charCodeAt(0));
const toBase64 = (data) => btoa(String.fromCharCode(...data));
const randomString = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), x=>x.toString(16).padStart(2,"0")).join("");
const redirectUri = origin => origin + REDIRECT_PATH;
const clearCookie = "; Path=/api/tiktok; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
const safeEqual = (a,b) => {
  if (typeof a !== "string" || typeof b !== "string" || !a.length || a.length !== b.length) return false;
  let diff = 0;
  for (let i=0;i<a.length;i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
// Session cookie is scoped to /api/tiktok and never accessible to page JavaScript.
// Bearer auth remains supported for the GitHub Actions collector.
const CREATOR_TOKEN_PREFIX="cci:creator:token:";
const CREATOR_PROFILE_PREFIX="cci:creator:profile:";
const CREATOR_INVITE_PREFIX="cci:creator:invite:";
const CREATOR_PENDING_PREFIX="cci:creator:pending:";
const CREATOR_MAX=30;
const INVITE_SECONDS=72*3600;
async function sha256hex(input) {
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(input)));
  return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function validCreatorKey(value){return typeof value==="string" && /^[a-f0-9]{64}$/.test(value);}
async function authorizedCreators(env) {
  const out=[];let cursor=undefined;
  do {
    const list=await env.TIKTOK_STORE.list({prefix:CREATOR_PROFILE_PREFIX,limit:1000,...(cursor?{cursor}:{})});
    for(const item of list.keys||[]){
      const v=await env.TIKTOK_STORE.get(item.name,"json");
      if(v?.key&&validCreatorKey(v.key))out.push(v);
    }
    cursor=list.list_complete?undefined:list.cursor;
  }while(cursor&&out.length<CREATOR_MAX+2);
  return out;
}
const SESSION_COOKIE="cci_tiktok_session";
const SESSION_SECONDS=14*86400;
const SESSION_MAX_AGE=SESSION_SECONDS;
const encoder=new TextEncoder();
function b64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function b64decode(value) {
  const s=value.replace(/-/g,"+").replace(/_/g,"/");
  return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),ch=>ch.charCodeAt(0));
}
async function sessionSignature(payload,secret) {
  const key=await crypto.subtle.importKey("raw",encoder.encode("cci:tiktok:session:v1:"+secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(payload))));
}
async function sessionCreate(env) {
  const payload=b64url(encoder.encode(JSON.stringify({v:1,exp:Math.floor(Date.now()/1000)+SESSION_SECONDS})));
  return payload+"."+await sessionSignature(payload,env.TIKTOK_ADMIN_KEY);
}
async function sessionValid(request,env) {
  const cookies=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim());
  const entry=cookies.find(x=>x.startsWith(SESSION_COOKIE+"="));
  if(!entry || !env.TIKTOK_ADMIN_KEY)return false;
  const token=entry.slice(SESSION_COOKIE.length+1);
  const parts=token.split(".");
  if(parts.length!==2||parts[0].length>256||parts[1].length!==43)return false;
  try {
    const signature=await sessionSignature(parts[0],env.TIKTOK_ADMIN_KEY);
    if(!safeEqual(signature,parts[1]))return false;
    const data=JSON.parse(new TextDecoder().decode(b64decode(parts[0])));
    return data.v===1 && Number.isInteger(data.exp) && data.exp>Math.floor(Date.now()/1000) && data.exp<=Math.floor(Date.now()/1000)+SESSION_SECONDS;
  } catch{return false;}
}
async function requireAdmin(request,env) {
  const auth=request.headers.get("Authorization")||"";
  if(env.TIKTOK_ADMIN_KEY && safeEqual(auth,"Bearer "+env.TIKTOK_ADMIN_KEY))return true;
  return sessionValid(request,env);
}
function sessionCookie(value,maxAge) {
  return SESSION_COOKIE+"="+value+"; Path=/api/tiktok; HttpOnly; Secure; SameSite=Strict; Max-Age="+maxAge;
}
function validPostOrigin(request) {
  const origin=request.headers.get("Origin");
  return origin === new URL(request.url).origin;
}
function configOk(env) {
  return !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET && env.TIKTOK_ENCRYPTION_KEY && env.TIKTOK_STORE);
}
async function aesKey(env) {
  const raw = fromBase64(env.TIKTOK_ENCRYPTION_KEY);
  if(raw.byteLength !== 32) throw new Error("Invalid TIKTOK_ENCRYPTION_KEY length");
  return crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function seal(value,env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await aesKey(env),plaintext));
  return JSON.stringify({v:1,iv:toBase64(iv),cipher:toBase64(cipher)});
}
async function unseal(value,env) {
  const obj = JSON.parse(value);
  if(obj.v!==1) throw new Error("Unknown encryption version");
  const plain = await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64(obj.iv)},await aesKey(env),fromBase64(obj.cipher));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function tokenPost(body) {
  const response=await fetch(TOKEN_URL,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Cache-Control":"no-store"},body:new URLSearchParams(body)});
  const data=await response.json();
  if(!response.ok || !data.access_token) {
    // TikTok documents these stable OAuth categories. Never return error_description,
    // authorization codes, request bodies, access tokens or refresh tokens.
    const allowed = new Set(["invalid_client","invalid_grant","invalid_request","invalid_scope",
      "unauthorized_client","unsupported_grant_type","server_error","temporarily_unavailable"]);
    const reason = allowed.has(data?.error) ? data.error : "provider_error";
    const fault = new Error("TikTok token request unsuccessful");
    fault.safeReason = reason;
    if (typeof data?.log_id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(data.log_id)) {
      fault.safeLogId = data.log_id;
    }
    throw fault;
  }
  return data;
}
async function readTokens(env,key=TOKEN_KEY) {
  const encrypted=await env.TIKTOK_STORE.get(key);
  return encrypted ? unseal(encrypted,env) : null;
}
async function saveTokens(data,env,key=TOKEN_KEY) {
  const now=Date.now();
  const record={open_id:data.open_id,scope:data.scope,access_token:data.access_token,refresh_token:data.refresh_token,
    access_expires_at:now+Number(data.expires_in||0)*1000,
    refresh_expires_at:now+Number(data.refresh_expires_in||0)*1000,
    updated_at:new Date(now).toISOString()};
  await env.TIKTOK_STORE.put(key,await seal(record,env));
  return record;
}
async function currentTokens(env,key=TOKEN_KEY) {
  let data=await readTokens(env,key);
  if(!data) return null;
  if(data.access_expires_at>Date.now()+300000) return data;
  if(!data.refresh_token || data.refresh_expires_at < Date.now()+60000) throw new Error("TikTok refresh token expired; reconnect");
  const refreshed=await tokenPost({client_key:env.TIKTOK_CLIENT_KEY,client_secret:env.TIKTOK_CLIENT_SECRET,
    grant_type:"refresh_token",refresh_token:data.refresh_token});
  return saveTokens({...refreshed,open_id:data.open_id},env,key); // Replace rotated refresh token immediately.
}
async function getVideos(token) {
  const response=await fetch("https://open.tiktokapis.com/v2/video/list/?fields=id,create_time,title,video_description,share_url,view_count,like_count,comment_count,share_count,duration",{
    method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify({max_count:20})
  });
  const data=await response.json();
  if(!response.ok || data.error?.code && data.error.code!=="ok") throw new Error("TikTok video.list request unsuccessful");
  return data.data || {};
}

const SNAP_PREFIX = "sandbox:snapshot:";
const MAX_PAGES = 25; // Maximum of 500 videos fetched per run, backfill resumes over runs.
const REFRESH_PAGES = 5; // Refresh the most recent ~100 videos on resumed runs.
const PAGE_SIZE = 20;
const BACKFILL_PREFIX = "sandbox:backfill:";
const WINDOWS = [7,30,90];
const nonNegative = v => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : null;
const numericDelta = (a,b) => Number.isInteger(a) && Number.isInteger(b) && a >= b ? a-b : null;
const signedDelta = (a,b) => Number.isInteger(a) && Number.isInteger(b) ? a-b : null;
const utcDay = value => new Date(value).toISOString().slice(0,10);
function median(values) {
  const sorted=values.filter(v=>Number.isFinite(v)).sort((a,b)=>a-b);
  if(!sorted.length) return null;
  const n=sorted.length, mid=Math.floor(n/2);
  return n%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}
async function fetchPage(accessToken, cursor) {
  const body={max_count:PAGE_SIZE};
  if(cursor!==null) body.cursor=cursor;
  const response=await fetch("https://open.tiktokapis.com/v2/video/list/?fields=id,create_time,title,video_description,share_url,view_count,like_count,comment_count,share_count,duration",{
    method:"POST",headers:{"Authorization":"Bearer "+accessToken,"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  const data=await response.json();
  if(!response.ok || (data.error?.code && data.error.code!=="ok")) {
    const err=new Error("TikTok video page failed");
    err.stage="video_pagination";
    throw err;
  }
  return data.data||{};
}
async function fetchProfile(accessToken) {
  const response=await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url,follower_count,following_count,likes_count,video_count",{
    headers:{"Authorization":"Bearer "+accessToken}
  });
  const data=await response.json();
  if(!response.ok || (data.error?.code && data.error.code!=="ok")) throw new Error("TikTok profile lookup failed");
  const user=data.data?.user||{};
  return {displayName:String(user.display_name||"el_divis").slice(0,160),
    followers:nonNegative(user.follower_count),following:nonNegative(user.following_count),
    likes:nonNegative(user.likes_count),videoCount:nonNegative(user.video_count)};
}
function cleanVideo(v,ownerHandle="el_divis") {
  const id=String(v.id||"");
  if(!/^\d{8,25}$/.test(id))return null;
  const url=String(v.share_url||"");
  const link=/^https:\/\/www\.tiktok\.com\//.test(url) ? url.split("?")[0] :
    ownerHandle ? "https://www.tiktok.com/@"+ownerHandle+"/video/"+id : null;
  return {id,title:String(v.title||v.video_description||"Sin título").slice(0,260),
    createdAt:nonNegative(v.create_time),duration:nonNegative(v.duration),url:link,
    views:nonNegative(v.view_count),likes:nonNegative(v.like_count),
    comments:nonNegative(v.comment_count),shares:nonNegative(v.share_count)};
}
async function captureTikTok(env,creatorKey=null) {
  const external=creatorKey!==null;
  const tokenKey=external?CREATOR_TOKEN_PREFIX+creatorKey:TOKEN_KEY;
  const snapshotPrefix=external?"creator:snapshot:"+creatorKey+":":SNAP_PREFIX;
  const credentials=await currentTokens(env,tokenKey);
  if(!credentials)return {error:"not_connected",status:409};
  const now=new Date().toISOString(),day=now.slice(0,10);
  const existing=(await dailyRecords(env,1,snapshotPrefix))[0];
  const previous=existing?.openId===credentials.open_id?existing:null;
  const seen=new Map((previous?.videos||[]).map(v=>[v.id,v]));
  const progressKey=external?"creator:backfill:"+creatorKey:BACKFILL_PREFIX+credentials.open_id;
  const stored=await env.TIKTOK_STORE.get(progressKey,"json");
  const progress=stored?.openId===credentials.open_id?stored:null;
  const finished=progress?.complete===true;
  const resumeCursor=progress&&!finished?progress.cursor:null;
  const recentlyCaptured=new Set();
  let pages=0,failures=[],hasMore=false,nextCursor=null,complete=finished,partial=false;
  async function collect(cursor,budget) {
    let current=cursor,more=true,failed=false;
    for(let i=0;i<budget && more;i++){
      try{
        const page=await fetchPage(credentials.access_token,current);
        pages++;
        for(const video of page.videos||[]){
          const clean=cleanVideo(video,external?null:"el_divis");
          if(clean){
            clean.observedAt=day;
            seen.set(clean.id,clean);
            recentlyCaptured.add(clean.id);
          }
        }
        more=!!page.has_more;
        const next=page.cursor;
        if(more&&(next==null||String(next)===String(current))){
          failed=true;failures.push("cursor_missing_or_repeated");break;
        }
        current=more?next:null;
      }catch(_err){
        failed=true;failures.push("video_page_"+(pages+1));break;
      }
    }
    return {cursor:current,hasMore:more,failed};
  }
  // First run: 25 pages. Later: 5 newest pages plus 20 pages of older media.
  // Once archive backfill finishes, refresh only 5 newest pages daily.
  const canResume=resumeCursor!==null&&resumeCursor!==undefined;
  const first=await collect(null,(canResume||finished)?REFRESH_PAGES:MAX_PAGES);
  if(first.failed){
    partial=true;nextCursor=canResume?resumeCursor:first.cursor;hasMore=true;
  }else if(finished){
    complete=true;hasMore=false;
  }else if(canResume){
    const older=await collect(resumeCursor,MAX_PAGES-pages);
    if(older.failed)partial=true;
    nextCursor=older.cursor;
    hasMore=older.hasMore;
    complete=!older.failed&&!older.hasMore;
  }else{
    nextCursor=first.cursor;
    hasMore=first.hasMore;
    complete=!first.hasMore;
  }
  if(!pages)return {error:"video_collection_unavailable",status:502};
  let profile=null;
  try{profile=await fetchProfile(credentials.access_token);}
  catch(_err){partial=true;failures.push("profile_unavailable");}
  const stale=[...seen.values()].filter(v=>v.observedAt!==day).length;
  partial=partial||hasMore||stale>0||!complete;
  const record={schemaVersion:2,date:day,capturedAt:now,
    account:external?"creator:"+creatorKey:"el_divis",openId:credentials.open_id,
    profile,videos:[...seen.values()].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)),
    status:partial?"partial":"fresh",pages,hasMore:!complete,
    issues:failures,coverageLimit:MAX_PAGES*PAGE_SIZE,
    inventoryComplete:complete,observedToday:recentlyCaptured.size,
    staleVideoCount:stale,backfillInProgress:!complete};
  const sameDay=await env.TIKTOK_STORE.get(snapshotPrefix+day,"json");
  if(sameDay?.openId===credentials.open_id&&sameDay.videos?.length>record.videos.length){
    return {date:day,status:"partial",preservedPrevious:true,videos:sameDay.videos.length,
      inventoryComplete:sameDay.inventoryComplete??false,issues:failures};
  }
  await env.TIKTOK_STORE.put(snapshotPrefix+day,JSON.stringify(record));
  await env.TIKTOK_STORE.put(progressKey,JSON.stringify({openId:credentials.open_id,
    cursor:complete?null:nextCursor,complete,updatedAt:now,totalVideos:record.videos.length}));
  return {date:day,status:record.status,videos:record.videos.length,pages,
    observedToday:record.observedToday,staleVideoCount:stale,
    inventoryComplete:complete,hasMore:record.hasMore,issues:failures};
}
async function dailyRecords(env,limit=100,prefix=SNAP_PREFIX) {
  const snapshots=[];
  let cursor=undefined;
  do {
    const result=await env.TIKTOK_STORE.list({prefix,limit:1000,...(cursor?{cursor}:{})});
    for(const key of result.keys||[]) {
      const date=key.name.slice(prefix.length);
      if(/^\d{4}-\d{2}-\d{2}$/.test(date)) snapshots.push({date,key:key.name});
    }
    cursor=result.list_complete ? undefined : result.cursor;
  }while(cursor && snapshots.length<500);
  snapshots.sort((a,b)=>b.date.localeCompare(a.date));
  const selected=snapshots.slice(0,limit);
  const records=await Promise.all(selected.map(x=>env.TIKTOK_STORE.get(x.key,"json")));
  return records.filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date));
}
function baselineFor(records,target) {
  const targetMs=Date.parse(target+"T00:00:00Z");
  const candidates=records.filter(r=> {
    const diff=(targetMs-Date.parse(r.date+"T00:00:00Z"))/86400000;
    return diff>=0 && diff<=2;
  });
  return candidates[candidates.length-1]||null;
}
function buildTikTokAnalytics(records) {
  const current=records[records.length-1];
  if(!current)return {connected:false,status:"missing",historyDays:0,videos:[]};
  const views=current.videos.map(v=>v.views).filter(Number.isFinite);
  const medianViews=median(views);
  const entries=current.videos.map(video=>({
    ...video,
    engagementRate:video.views>0 && Number.isFinite(video.likes) && Number.isFinite(video.comments) && Number.isFinite(video.shares)
      ? Math.round((video.likes+video.comments+video.shares)/video.views*10000)/100 : null,
    outlierScore:medianViews>0 && video.views!==null ? Math.round(video.views/medianViews*100)/100:null,
    gained:{}
  }));
  const baselines={};
  for(const days of WINDOWS) {
    const target=utcDay(Date.parse(current.date+"T00:00:00Z")-days*86400000);
    const base=baselineFor(records,target);
    baselines[String(days)]=base?.date||null;
    const previous=new Map((base?.videos||[]).map(v=>[v.id,v]));
    for(const video of entries){
      const prior=previous.get(video.id);
      const freshNow=!video.observedAt||video.observedAt===current.date;
      const freshBefore=!prior?.observedAt||prior.observedAt===base?.date;
      video.gained[String(days)]=prior&&freshNow&&freshBefore?
        numericDelta(video.views,prior.views):null;
    }
  }
  const latest=current.profile||{},profileGrowth={};
  for(const days of WINDOWS) {
    const b=records.find(r=>r.date===baselines[String(days)]);
    profileGrowth[String(days)]=b?.profile ? signedDelta(latest.followers,b.profile.followers) : null;
  }
  const monthStart=Date.parse(current.date+"T00:00:00Z")-30*86400000;
  const recent=entries.filter(v=>v.createdAt && v.createdAt*1000>=monthStart);
  return {connected:true,account:current.account||"el_divis",date:current.date,capturedAt:current.capturedAt,
    status:current.status,issues:current.issues,historyDays:records.length,hasMore:current.hasMore,
    pages:current.pages,coverageLimit:current.coverageLimit,
    inventoryComplete:current.inventoryComplete??false,
    observedToday:current.observedToday??current.videos.length,
    staleVideoCount:current.staleVideoCount??0,
    profile:latest,profileGrowth,
    baselines,medianViews,videoCount:entries.length,recent30Count:recent.length,
    recent30:recent.sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,500),
    topAll:entries.sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,500),
    timeline:records.slice(-90).map(r=>({date:r.date,followers:r.profile?.followers??null,
      videos:r.videos.length,status:r.status})),
    methodology:"Contadores acumulados de TikTok. Crecimiento 7/30/90 días solo entre dos capturas reales del mismo vídeo; baseline con tolerancia de 2 días. Sin baseline: null. Outlier = vistas acumuladas / mediana de vistas de vídeos capturados; muestra limitada a paginación y cobertura autorizada."};
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith("/api/tiktok/") && !url.pathname.startsWith("/api/meta/")) return env.ASSETS.fetch(request);
    if(request.method==="GET" && url.pathname==="/api/tiktok/health") return jsonResponse({service:"tiktok-sandbox",configured:configOk(env),storage:!!env.TIKTOK_STORE});
    if(!configOk(env)) return jsonResponse({error:"Cloudflare TikTok secrets or KV binding not configured"},503);
    // Session endpoints: login once per browser, auto-expire after 14 days.
    // SameSite=Strict plus an exact Origin check prevents cross-site state changes.
    if(request.method==="GET" && url.pathname==="/api/tiktok/session")
      return jsonResponse({authenticated:await sessionValid(request,env)});
    if(request.method==="POST" && url.pathname==="/api/tiktok/session") {
      if(!validPostOrigin(request))return jsonResponse({error:"Invalid origin"},403);
      if(!request.headers.get("Content-Type")?.startsWith("application/json"))return jsonResponse({error:"JSON required"},415);
      const size=Number(request.headers.get("Content-Length")||0);
      if(size>2048)return jsonResponse({error:"Too large"},413);
      let body;
      try {body=JSON.parse(await request.text());}catch{return jsonResponse({error:"Bad JSON"},400);}
      if(!env.TIKTOK_ADMIN_KEY || !safeEqual(body?.admin_key,env.TIKTOK_ADMIN_KEY))
        return jsonResponse({error:"Unauthorized"},401);
      const session=await sessionCreate(env);
      return new Response(JSON.stringify({authenticated:true,expiresInDays:14}),{
        headers:{...JSON_HEADERS,"Set-Cookie":sessionCookie(session,SESSION_MAX_AGE)}
      });
    }
    if(request.method==="POST" && url.pathname==="/api/tiktok/logout") {
      if(!validPostOrigin(request))return jsonResponse({error:"Invalid origin"},403);
      return new Response(JSON.stringify({authenticated:false}),{
        headers:{...JSON_HEADERS,"Set-Cookie":sessionCookie("",0)}
      });
    }
    const bearer=request.headers.get("Authorization")||"";
    const adminBearer=!!env.TIKTOK_ADMIN_KEY && safeEqual(bearer,"Bearer "+env.TIKTOK_ADMIN_KEY);
    if(request.method==="POST" && !validPostOrigin(request) && !adminBearer)
      return jsonResponse({error:"Invalid origin"},403);
    // Private Meta owner Insights. Never publish or expose these through
    // public ranking JSON or static assets. Access requires the same admin
    // session / bearer and the payload is AES-GCM encrypted in Cloudflare KV.
    if(url.pathname==="/api/meta/insights"){
      if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
      const prefix="cci:meta:own-insights:";
      if(request.method==="POST"){
        if(!request.headers.get("Content-Type")?.startsWith("application/json"))
          return jsonResponse({error:"JSON required"},415);
        const bodyText=await request.text();
        if(bodyText.length>30000)return jsonResponse({error:"Payload too large"},413);
        let data;
        try{data=JSON.parse(bodyText);}catch{return jsonResponse({error:"Bad JSON"},400);}
        if(!/^\d{4}-\d{2}-\d{2}$/.test(data?.date||"")||data?.account!=="eldivis")
          return jsonResponse({error:"Bad account or date"},400);
        const allowed=["reach","views","accounts_engaged","total_interactions","shares","saves"];
        const metrics={};
        for(const key of allowed){
          const val=data.metrics?.[key];
          // Keep a compact, validated metric summary rather than raw Meta JSON.
          if(!val||typeof val!=="object")continue;
          const records=Array.isArray(val.values)?val.values.slice(-8):[];
          metrics[key]={status:typeof val.status==="string"?val.status.slice(0,40):"unavailable",
            values:records.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date||"")&&
              (x.value===null||(typeof x.value==="number"&&Number.isFinite(x.value)&&x.value>=0)))
              .map(x=>({date:x.date,value:x.value}))};
        }
        const media=Array.isArray(data.media)?data.media.slice(0,50).filter(x=>
          /^\d{8,25}$/.test(String(x.id||""))).map(x=>({
            id:String(x.id),date:/^\d{4}-\d{2}-\d{2}$/.test(x.date||"")?x.date:null,
            mediaType:typeof x.mediaType==="string"?x.mediaType.slice(0,32):null,
            saved:Number.isInteger(x.saved)&&x.saved>=0?x.saved:null,
            shares:Number.isInteger(x.shares)&&x.shares>=0?x.shares:null,
            views:Number.isInteger(x.views)&&x.views>=0?x.views:null
          })): [];
        const stored={date:data.date,account:"eldivis",source:typeof data.source==="string"?data.source.slice(0,80):"Meta Graph API",
          status:typeof data.status==="string"?data.status.slice(0,60):"partial",metrics,media};
        await env.TIKTOK_STORE.put(prefix+data.date,await seal(stored,env));
        return jsonResponse({saved:true,date:data.date,status:stored.status,
          metricsAvailable:Object.values(metrics).filter(m=>m.values.length).length});
      }
      if(request.method==="GET"){
        const listing=await env.TIKTOK_STORE.list({prefix,limit:1000});
        const keys=(listing.keys||[]).map(x=>x.name).filter(x=>
          /^\d{4}-\d{2}-\d{2}$/.test(x.slice(prefix.length))).sort().reverse().slice(0,30);
        const rows=[];
        for(const key of keys){
          const value=await env.TIKTOK_STORE.get(key);
          if(!value)continue;
          try{rows.push(await unseal(value,env));}catch(_err){/*skip damaged entry*/}
        }
        return jsonResponse({private:true,account:"eldivis",snapshots:rows});
      }
      return jsonResponse({error:"Method not allowed"},405);
    }
    let diagnosticStage = "routing";
    try {
      if(request.method==="GET" && url.pathname==="/api/tiktok/client-check") {
        if(!await requireAdmin(request,env)) return jsonResponse({error:"Unauthorized"},401);
        // Reveal only non-sensitive diagnostics. Never expose a client secret or token.
        const clientKey=env.TIKTOK_CLIENT_KEY;
        const clientSecret=env.TIKTOK_CLIENT_SECRET;
        const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(clientSecret));
        const fingerprint=Array.from(new Uint8Array(hash)).slice(0,12).map(x=>x.toString(16).padStart(2,"0")).join("");
        return jsonResponse({
          client_key_last_6: clientKey.slice(-6),
          client_key_length: clientKey.length,
          client_secret_length: clientSecret.length,
          client_secret_sha256_first_12_bytes: fingerprint,
          client_key_outer_whitespace: clientKey!==clientKey.trim(),
          client_secret_outer_whitespace: clientSecret!==clientSecret.trim(),
          note:"Use Compare Secret in the test page; it hashes the Sandbox Secret locally in your browser, without sending it to Cloudflare."
        });
      }
      // Invitation-only creator onboarding. No unauthenticated access to other
      // creators' data; a single-use invitation only starts provider OAuth.
      if(request.method==="POST" && url.pathname==="/api/tiktok/invites") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        const creators=await authorizedCreators(env);
        if(creators.length>=CREATOR_MAX)return jsonResponse({error:"Account limit reached"},409);
        const token=randomString(),hash=await sha256hex(token),expiresAt=Date.now()+INVITE_SECONDS*1000;
        await env.TIKTOK_STORE.put(CREATOR_INVITE_PREFIX+hash,
          JSON.stringify({expiresAt,used:false}),{expirationTtl:INVITE_SECONDS});
        return jsonResponse({invite_url:url.origin+"/tiktok-join.html?invite="+token,
          expiresInHours:72,oneTime:true});
      }
      if(request.method==="POST" && url.pathname==="/api/tiktok/creator/start") {
        if(!request.headers.get("Content-Type")?.startsWith("application/json"))
          return jsonResponse({error:"JSON required"},415);
        let body;
        try {const raw=await request.text();if(raw.length>600)return jsonResponse({error:"Too large"},413);
             body=JSON.parse(raw);}catch{return jsonResponse({error:"Bad JSON"},400);}
        const invite=body?.invite;
        if(typeof invite!=="string"||!/^[a-f0-9]{64}$/.test(invite))
          return jsonResponse({error:"Invitation invalid"},403);
        const hash=await sha256hex(invite);
        const entry=await env.TIKTOK_STORE.get(CREATOR_INVITE_PREFIX+hash,"json");
        if(!entry||entry.used||entry.expiresAt<Date.now())
          return jsonResponse({error:"Invitation expired or already used"},403);
        const state=randomString();
        await env.TIKTOK_STORE.put(CREATOR_PENDING_PREFIX+state,
          JSON.stringify({hash,expiresAt:Date.now()+600000}),{expirationTtl:600});
        const authorize=new URL("https://www.tiktok.com/v2/auth/authorize/");
        authorize.searchParams.set("client_key",env.TIKTOK_CLIENT_KEY);
        authorize.searchParams.set("response_type","code");
        authorize.searchParams.set("scope",SCOPES);
        authorize.searchParams.set("redirect_uri",redirectUri(url.origin));
        authorize.searchParams.set("state",state);
        const cookie=COOKIE_NAME+"="+state+"; Path=/api/tiktok; HttpOnly; Secure; SameSite=Lax; Max-Age=600";
        return new Response(JSON.stringify({authorize_url:authorize.toString()}),
          {headers:{...JSON_HEADERS,"Set-Cookie":cookie}});
      }
      if(request.method==="GET" && url.pathname==="/api/tiktok/creators") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        const list=await authorizedCreators(env);
        return jsonResponse({count:list.length,creators:list.map(x=>({
          key:x.key,displayName:x.displayName||"Connected creator",
          connectedAt:x.connectedAt,lastCollection:x.lastCollection||null,
          status:x.status||"connected"}))});
      }
      if(request.method==="GET" && url.pathname==="/api/tiktok/creator/analytics") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        const key=url.searchParams.get("key");
        if(!validCreatorKey(key)||!await env.TIKTOK_STORE.get(CREATOR_PROFILE_PREFIX+key))
          return jsonResponse({error:"Unknown creator"},404);
        const records=await dailyRecords(env,100,"creator:snapshot:"+key+":");
        return jsonResponse(buildTikTokAnalytics(records));
      }
      if(request.method==="POST" && url.pathname==="/api/tiktok/creator/collect") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        let body;
        try{const raw=await request.text();if(raw.length>1000)return jsonResponse({error:"Too large"},413);
            body=JSON.parse(raw);}catch{return jsonResponse({error:"Bad JSON"},400);}
        const key=body?.key;
        const meta=validCreatorKey(key)?
          await env.TIKTOK_STORE.get(CREATOR_PROFILE_PREFIX+key,"json"):null;
        if(!meta)return jsonResponse({error:"Unknown creator"},404);
        const captured=await captureTikTok(env,key);
        if(captured?.date){
          meta.lastCollection=captured.date;
          meta.status=captured.status;
          await env.TIKTOK_STORE.put(CREATOR_PROFILE_PREFIX+key,JSON.stringify(meta));
        }
        return jsonResponse(captured,Number.isInteger(captured.status)?captured.status:200);
      }
      if(request.method==="POST" && url.pathname==="/api/tiktok/creator/remove") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        let body;
        try{const raw=await request.text();if(raw.length>600)return jsonResponse({error:"Too large"},413);
            body=JSON.parse(raw);}catch{return jsonResponse({error:"Bad JSON"},400);}
        const key=body?.key;
        if(!validCreatorKey(key)||!await env.TIKTOK_STORE.get(CREATOR_PROFILE_PREFIX+key))
          return jsonResponse({error:"Unknown creator"},404);
        const token=await readTokens(env,CREATOR_TOKEN_PREFIX+key);
        if(token?.access_token){
          const res=await fetch("https://open.tiktokapis.com/v2/oauth/revoke/",{
            method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
            body:new URLSearchParams({client_key:env.TIKTOK_CLIENT_KEY,
              client_secret:env.TIKTOK_CLIENT_SECRET,token:token.access_token})});
          if(!res.ok)return jsonResponse({error:"TikTok revocation failed; no local data deleted"},502);
        }
        await env.TIKTOK_STORE.delete(CREATOR_TOKEN_PREFIX+key);
        await env.TIKTOK_STORE.delete(CREATOR_PROFILE_PREFIX+key);
        await env.TIKTOK_STORE.delete("creator:backfill:"+key);
        const prefix="creator:snapshot:"+key+":";
        let cursor=undefined,deleted=0;
        do{
          const listing=await env.TIKTOK_STORE.list({prefix,limit:1000,...(cursor?{cursor}:{})});
          for(const snapshot of listing.keys||[]){
            await env.TIKTOK_STORE.delete(snapshot.name);deleted++;
          }
          cursor=listing.list_complete?undefined:listing.cursor;
        }while(cursor);
        return jsonResponse({removed:true,deletedSnapshots:deleted});
      }
      if(request.method==="POST" && url.pathname==="/api/tiktok/start") {
        if(!await requireAdmin(request,env)) return jsonResponse({error:"Unauthorized"},401);
        const state=randomString();
        const authorize=new URL("https://www.tiktok.com/v2/auth/authorize/");
        authorize.searchParams.set("client_key",env.TIKTOK_CLIENT_KEY);
        authorize.searchParams.set("response_type","code");
        authorize.searchParams.set("scope",SCOPES);
        authorize.searchParams.set("redirect_uri",redirectUri(url.origin));
        authorize.searchParams.set("state",state);
        const cookie=COOKIE_NAME+"="+state+"; Path=/api/tiktok; HttpOnly; Secure; SameSite=Lax; Max-Age=600";
        return new Response(JSON.stringify({authorize_url:authorize.toString()}),{headers:{...JSON_HEADERS,"Set-Cookie":cookie}});
      }
      if(request.method==="GET" && url.pathname===REDIRECT_PATH) {
        const cookies=request.headers.get("Cookie")||"";
        const matched=cookies.match(/(?:^|;\s*)tiktok_oauth_state=([a-f0-9]{64})(?:;|$)/);
        if(!matched || !safeEqual(matched[1],url.searchParams.get("state"))) return textResponse("Invalid or expired OAuth state. Start again.",403);
        if(url.searchParams.has("error")) return new Response("TikTok authorization was cancelled or rejected.",{status:400,headers:{"Set-Cookie":COOKIE_NAME+"="+clearCookie,"Cache-Control":"no-store"}});
        const code=url.searchParams.get("code");
        if(!code) return textResponse("Missing OAuth code",400);
        diagnosticStage = "token_exchange";
        const token=await tokenPost({client_key:env.TIKTOK_CLIENT_KEY,client_secret:env.TIKTOK_CLIENT_SECRET,
          code,grant_type:"authorization_code",redirect_uri:redirectUri(url.origin)});
        const state=url.searchParams.get("state");
        const pending=await env.TIKTOK_STORE.get(CREATOR_PENDING_PREFIX+state,"json");
        if(pending){
          const invite=await env.TIKTOK_STORE.get(CREATOR_INVITE_PREFIX+pending.hash,"json");
          if(pending.expiresAt<Date.now()||!invite||invite.used||invite.expiresAt<Date.now())
            return jsonResponse({error:"Invitation expired or used"},403);
          const scopes=new Set(String(token.scope||"").split(","));
          if(!scopes.has("video.list")||!scopes.has("user.info.basic"))
            return jsonResponse({error:"Required scopes not granted"},400);
          if(!token.open_id||typeof token.open_id!=="string")
            return jsonResponse({error:"TikTok account ID missing"},400);
          const owner=await readTokens(env);
          if(owner?.open_id===token.open_id)
            return jsonResponse({error:"Owner account is already linked"},409);
          const key=await sha256hex(token.open_id);
          await saveTokens(token,env,CREATOR_TOKEN_PREFIX+key);
          let displayName="Connected creator";
          try{const profile=await fetchProfile(token.access_token);
              displayName=profile.displayName||displayName;}catch(_err){}
          await env.TIKTOK_STORE.put(CREATOR_PROFILE_PREFIX+key,JSON.stringify({
            key,displayName,connectedAt:new Date().toISOString(),
            status:"connected",lastCollection:null,consent:"TikTok OAuth"
          }));
          invite.used=true;
          await env.TIKTOK_STORE.put(CREATOR_INVITE_PREFIX+pending.hash,JSON.stringify(invite));
          await env.TIKTOK_STORE.delete(CREATOR_PENDING_PREFIX+state);
          return new Response(null,{status:303,headers:{"Location":"/tiktok-join.html?connected=1",
            "Set-Cookie":COOKIE_NAME+"="+clearCookie,
            "Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
        }
        // Prevent accidental mixing of data if another test user authorizes the app.
        const existing=await readTokens(env);
        if(existing?.open_id && existing.open_id!==token.open_id) return jsonResponse({error:"Different account; disconnect the previous Sandbox user before connecting another."},409);
        diagnosticStage = "token_storage";
        await saveTokens(token,env);
        return new Response(null,{status:303,headers:{"Location":"/tiktok-connect.html?connected=1","Set-Cookie":COOKIE_NAME+"="+clearCookie,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
      }
      if(request.method==="POST" && url.pathname==="/api/tiktok/collect") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        diagnosticStage="collection";
        const result=await captureTikTok(env);
        return jsonResponse(result,Number.isInteger(result.status) ? result.status : 200);
      }
      if(request.method==="POST" && url.pathname==="/api/tiktok/disconnect") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        diagnosticStage="revocation";
        const token=await readTokens(env);
        if(token?.access_token) {
          const response=await fetch("https://open.tiktokapis.com/v2/oauth/revoke/",{
            method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
            body:new URLSearchParams({client_key:env.TIKTOK_CLIENT_KEY,client_secret:env.TIKTOK_CLIENT_SECRET,token:token.access_token})
          });
          if(!response.ok) return jsonResponse({error:"TikTok revocation failed. No local data deleted; retry or revoke access in TikTok settings."},502);
        }
        await env.TIKTOK_STORE.delete(TOKEN_KEY);
        // Consent withdrawal removes the Sandbox account's entire local history.
        let more=true,cursor=undefined,deleted=0;
        while(more) {
          const listing=await env.TIKTOK_STORE.list({prefix:SNAP_PREFIX,limit:1000,...(cursor?{cursor}:{})});
          await Promise.all((listing.keys||[]).map(k=>env.TIKTOK_STORE.delete(k.name)));
          deleted+=(listing.keys||[]).length;
          more=!listing.list_complete;
          cursor=listing.cursor;
        }
        return jsonResponse({disconnected:true,deletedSnapshots:deleted});
      }
      if(request.method==="GET" && url.pathname==="/api/tiktok/analytics") {
        if(!await requireAdmin(request,env))return jsonResponse({error:"Unauthorized"},401);
        diagnosticStage="analytics";
        const records=await dailyRecords(env);
        return jsonResponse(buildTikTokAnalytics(records));
      }
      if(request.method==="GET" && url.pathname==="/api/tiktok/preview") {
        if(!await requireAdmin(request,env)) return jsonResponse({error:"Unauthorized"},401);
        diagnosticStage = "token_load_or_refresh";
        const token=await currentTokens(env);
        if(!token) return jsonResponse({connected:false});
        diagnosticStage = "video_list";
        const videos=await getVideos(token.access_token);
        return jsonResponse({connected:true,open_id:token.open_id,scopes:token.scope,
          updated_at:token.updated_at,videos:videos.videos||[],has_more:!!videos.has_more,
          notice:"First page of public videos; metrics are cumulative and not 30-day gained views."});
      }
      return jsonResponse({error:"Not found"},404);
    } catch(error) {
      // Only return whitelisted OAuth category and a non-secret provider log ID.
      // Never expose raw TikTok responses, codes or tokens.
      const result = {error:"TikTok operation failed",stage:diagnosticStage};
      if (error?.safeReason) result.reason = error.safeReason;
      if (error?.safeLogId) result.log_id = error.safeLogId;
      // Offline tests may inspect exceptions. Never enable this field in Cloudflare.
      if (env.__OFFLINE_TEST_ONLY === true) result.testError = String(error?.stack || error?.message).slice(0,400);
      return jsonResponse(result,502);
    }
  }
};
