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
function requireAdmin(request, env) {
  const auth = request.headers.get("Authorization") || "";
  return !!env.TIKTOK_ADMIN_KEY && safeEqual(auth, "Bearer " + env.TIKTOK_ADMIN_KEY);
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
async function readTokens(env) {
  const encrypted=await env.TIKTOK_STORE.get(TOKEN_KEY);
  return encrypted ? unseal(encrypted,env) : null;
}
async function saveTokens(data,env) {
  const now=Date.now();
  const record={open_id:data.open_id,scope:data.scope,access_token:data.access_token,refresh_token:data.refresh_token,
    access_expires_at:now+Number(data.expires_in||0)*1000,
    refresh_expires_at:now+Number(data.refresh_expires_in||0)*1000,
    updated_at:new Date(now).toISOString()};
  await env.TIKTOK_STORE.put(TOKEN_KEY,await seal(record,env));
  return record;
}
async function currentTokens(env) {
  let data=await readTokens(env);
  if(!data) return null;
  if(data.access_expires_at>Date.now()+300000) return data;
  if(!data.refresh_token || data.refresh_expires_at < Date.now()+60000) throw new Error("TikTok refresh token expired; reconnect");
  const refreshed=await tokenPost({client_key:env.TIKTOK_CLIENT_KEY,client_secret:env.TIKTOK_CLIENT_SECRET,
    grant_type:"refresh_token",refresh_token:data.refresh_token});
  return saveTokens(refreshed,env); // Replace rotated refresh token immediately.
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
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith("/api/tiktok/")) return env.ASSETS.fetch(request);
    if(request.method==="GET" && url.pathname==="/api/tiktok/health") return jsonResponse({service:"tiktok-sandbox",configured:configOk(env),storage:!!env.TIKTOK_STORE});
    if(!configOk(env)) return jsonResponse({error:"Cloudflare TikTok secrets or KV binding not configured"},503);
    let diagnosticStage = "routing";
    try {
      if(request.method==="GET" && url.pathname==="/api/tiktok/client-check") {
        if(!requireAdmin(request,env)) return jsonResponse({error:"Unauthorized"},401);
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
      if(request.method==="POST" && url.pathname==="/api/tiktok/start") {
        if(!requireAdmin(request,env)) return jsonResponse({error:"Unauthorized"},401);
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
        // The sandbox stores a single authorized test account; never log tokens or codes.
        diagnosticStage = "token_storage";
        await saveTokens(token,env);
        return new Response(null,{status:303,headers:{"Location":"/tiktok-connect.html?connected=1","Set-Cookie":COOKIE_NAME+"="+clearCookie,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
      }
      if(request.method==="GET" && url.pathname==="/api/tiktok/preview") {
        if(!requireAdmin(request,env)) return jsonResponse({error:"Unauthorized"},401);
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
      return jsonResponse(result,502);
    }
  }
};
