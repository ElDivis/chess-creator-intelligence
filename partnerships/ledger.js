// Composed into the worker only. No raw media, URLs, names, facial templates or captions.
const learningPrefix='cci:learning:1:';
const clipId=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function validClip(r){
 return Array.isArray(r)&&r.length===7&&clipId(r[0])&&r.slice(1).every(Number.isSafeInteger)&&
  r[1]>=4&&r[1]<=864000&&r[2]>=-2&&r[2]<=r[1]&&r[3]>=-2&&r[3]<=r[1]&&
  r[4]>=-1&&r[4]<=1&&r[5]>=0&&r[5]<=40&&r[6]>=-1&&r[6]<=1;
}
const learningAge=365*86400000;
async function readLedger(env,source){
 const path=learningPrefix+source;
 const raw=await env.TIKTOK_STORE.get(path);
 if(!raw)return {rev:'',rows:[],paused:false,at:null,status:'new'};
 const bytes=fromBase64(raw),enc=new TextEncoder();
 const payload=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:enc.encode(path)},await aesKey(env),bytes.slice(12));
 const state=JSON.parse(new TextDecoder().decode(payload));
 state.rev=await teamHash(bytes);
 state.rows=state.rows.filter(x=>x[0]>Date.now()-learningAge);
 return state;
}
async function writeLedger(env,source,state){
 const path=learningPrefix+source,enc=new TextEncoder(),iv=crypto.getRandomValues(new Uint8Array(12));
 delete state.rev;
 state.at=new Date().toISOString();
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(path)},await aesKey(env),enc.encode(JSON.stringify(state)));
 const all=new Uint8Array(12+ciphertext.byteLength);all.set(iv);all.set(new Uint8Array(ciphertext),12);
 let packed='';
 for(let i=0;i<all.length;i+=12288)packed+=toBase64(all.subarray(i,i+12288));
 await env.TIKTOK_STORE.put(path,packed,{expirationTtl:365*86400});
 state.rev=await teamHash(all);
 return state;
}
const learningRows=state=>state.rows.map(x=>x[1]);
const learningReply=(data,status=200)=>teamResponse(status,JSON.stringify(data),'application/json');
async function readLearning(env,owner=false){
 const [a,b]=await Promise.all(['auto','files'].map(k=>readLedger(env,k)));
 return learningReply({auto:learningRows(a),files:learningRows(b),...(owner?{paused:a.paused,at:a.at,status:a.status,autoRev:a.rev,filesRev:b.rev}:{})});
}
async function writeLearning(env,body,admin=false){
 const {op,rows,revision}=body;
 if(op==='list'&&!admin)return readLearning(env,true);
 const source=admin||op==='switch'?'auto':'files';
 const state=await readLedger(env,source);
 if(op==='queue'&&admin)return learningReply({paused:state.paused,revision:state.rev,known:state.rows.map(x=>x[1][0])});
 if(revision!==state.rev)return teamResponse(409);
 if(op==='switch'&&!admin&&typeof body.pause==='boolean'){
  if(body.pause)state.rows=[];
  state.paused=body.pause;state.status=body.pause?'paused':'new';
 }else if(op==='remove'&&!admin&&Array.isArray(body.ids)&&body.ids.length&&body.ids.every(clipId)){
  const removed=new Set(body.ids);state.rows=state.rows.filter(x=>!removed.has(x[1][0]));
 }else if(op==='save'&&Array.isArray(rows)&&rows.length<=100&&rows.every(validClip)){
  if(state.paused)return teamResponse(409);
  if(!admin&&(body.authorized!==true||!rows.length))return teamResponse(422);
  if(admin&&!['ok','partial','denied','unavailable','empty','decoder'].includes(body.status))return teamResponse(422);
  const known=new Map(state.rows.map(x=>[x[1][0],x]));
  for(const record of rows)if(!known.has(record[0]))known.set(record[0],[Date.now(),record]);
  if(known.size>20000)return teamResponse(413);
  state.rows=[...known.values()];state.status=admin?body.status:'ok';
 }else return teamResponse(422);
 await writeLedger(env,source,state);
 return learningReply({revision:state.rev,total:state.rows.length,paused:state.paused,at:state.at});
}
async function captureLearning(req,env){
 if(!env.TIKTOK_ADMIN_KEY||!safeEqual(req.headers.get('Authorization'),'Bearer '+env.TIKTOK_ADMIN_KEY))return teamResponse(403);
 if(req.headers.get('Content-Type')!=='application/json'||Number(req.headers.get('Content-Length')||Infinity)>32000)return teamResponse(413);
 const data=await req.json().catch(()=>null);
 if(!data||!['queue','save'].includes(data.op))return teamResponse(422);
 return writeLearning(env,data,true);
}
