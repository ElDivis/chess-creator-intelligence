// Separate from the shared read-only passphrase. No browser cookies or public history.
const TEAM_OWNER=/*PRIVATE_OWNER*/null;
const teamScopes=['ALL','ES','EN','PT','FR','TR','IT','PL','DE','IN','OT'];
const personalBase='cci:partnerships:members:v1:';
const eventBase='cci:partnerships:history:v1:';
const teamText=new TextEncoder();
const teamJson=value=>teamResponse(200,JSON.stringify(value),'application/json');
const packHeader=o=>toBase64(teamText.encode(JSON.stringify(o)));
async function account(id,env){
 if(!/^[a-f0-9]{16}$/.test(id))return null;
 if(TEAM_OWNER?.id===id)return TEAM_OWNER;
 const seat=await env.TIKTOK_STORE.get(personalBase+id,'json');
 return seat&&!seat.revoked&&seat.edition===TEAM.salt?seat:null;
}
async function personalOpen(env,id,proof,key){
 const seat=await account(id,env);
 if(!seat||!safeEqual(await teamHash(proof),seat.verifier))return teamResponse(401);
 const blob=await env.TIKTOK_STORE.get(key,'arrayBuffer');
 if(!blob||blob.byteLength!==TEAM.size)return teamResponse(503);
 const r=teamResponse(200,blob,'application/octet-stream');
 const {name,role,scope,wrapped}=seat;
 r.headers.set('X-Seat',packHeader({name,role,scope,wrapped,id}));
 return r;
}
async function historyKey(env){
 const base=await crypto.subtle.importKey('raw',fromBase64(env.TIKTOK_ENCRYPTION_KEY),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',salt:teamText.encode(TEAM_ORIGIN),info:teamText.encode(eventBase),hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encodeEvent(k,key,event){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:teamText.encode(k)},key,teamText.encode(JSON.stringify(event)));
 return toBase64(new Uint8Array([...iv,...new Uint8Array(buf)]));
}
async function decodeEvent(k,key,raw){
 const bytes=fromBase64(raw);
 const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:teamText.encode(k)},key,bytes.slice(12));
 return JSON.parse(new TextDecoder().decode(buf));
}
const kindsAllowed=new Set(['contact','later','dismiss','done','note','owner','tv','bot','event','support','campaign','join','sent','delivered','reply','accepted','declined','published','metrics','idea','test','result','scout','review','archive','link']);
const datesOK=d=>!d||(/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d);
const labelsOK=x=>typeof x==='string'&&x.trim().length>0&&x.length<=250;
function validateEvent(e,seat){
 if(!e||!kindsAllowed.has(e.kind)||!teamScopes.includes(e.market)||e.market==='ALL'||(seat.scope!=='ALL'&&e.market!==seat.scope))return false;
 if(e.kind==='campaign'){if(!labelsOK(e.title))return false}
 else if(e.kind!=='archive'&&(!labelsOK(e.name)||!labelsOK(e.person)))return false;
 if(!e.date||![e.date,e.due,e.start,e.end].every(datesOK))return false;
 if(e.url&&!/^https?:\/\/[^\s]+$/i.test(e.url))return false;
 for(const [k,v] of Object.entries(e)){
   if(!/^[a-zA-Z][a-zA-Z0-9]{0,20}$/.test(k))return false;
   if(typeof v==='number'){if(!Number.isFinite(v)||Math.abs(v)>1e13)return false}
   else if(typeof v!=='string'||v.length>(['note','next','url','brief'].includes(k)?1600:300))return false;
 }
 return true;
}
async function teamOps(req,env,path){
 if(req.headers.get('Origin')!==TEAM_ORIGIN||req.headers.get('Content-Type')!=='application/json')return teamResponse(403);
 const id=req.headers.get('X-Partner')||'',proof=req.headers.get('X-Partner-Proof')||'';
 if(!/^[a-f0-9]{64}$/.test(proof)||!id)return teamResponse(401);
 const seat=await account(id,env),store=env.TIKTOK_STORE;
 if(!seat||!safeEqual(await teamHash(Uint8Array.from(proof.match(/../g),s=>parseInt(s,16))),seat.verifier))return teamResponse(401);
 const size=Number(req.headers.get('Content-Length'));
 if(!size||size>14000)return teamResponse(413);
 const body=await req.json().catch(()=>null);
 if(!body||typeof body!=='object'||Array.isArray(body))return teamResponse(400);
 if(path==='/api/partnerships/members'){
   if(seat.role!=='owner')return teamResponse(403);
   if(body.create){
    const c=body.create;
    if(!/^[a-f0-9]{16}$/.test(c.id)||c.id===id||!labelsOK(c.name)||!['viewer','editor'].includes(c.role)||!teamScopes.includes(c.scope)||
       c.edition!==TEAM.salt||!/^[a-f0-9]{64}$/.test(c.verifier)||!/^[a-zA-Z0-9+/]{80}$/.test(c.wrapped))return teamResponse(400);
    if(await store.get(personalBase+c.id))return teamResponse(409);
    const {id:uid,name,role,scope,edition,verifier,wrapped}=c;
    await store.put(personalBase+uid,JSON.stringify({id:uid,name,role,scope,edition,verifier,wrapped}));
    return teamJson({ok:true});
   }
   if(body.revoke){
    if(!/^[a-f0-9]{16}$/.test(body.revoke)||body.revoke===id)return teamResponse(400);
    await store.put(personalBase+body.revoke,JSON.stringify({revoked:true}));
    return teamJson({ok:true});
   }
   let list=[],cursor;
   do {
    const page=await store.list({prefix:personalBase,limit:100,...(cursor?{cursor}:{})});
    if(page.keys.length){
     const seats=await store.get(page.keys.map(x=>x.name),'json');
     for(const u of seats.values())if(u&&!u.revoked&&u.edition===TEAM.salt)list.push({id:u.id,name:u.name,role:u.role,scope:u.scope});
    }
    cursor=page.list_complete?null:page.cursor;
   }while(cursor);
   return teamJson({list});
 }
 if(path!=='/api/partnerships/activity')return teamResponse(404);
 const key=await historyKey(env);
 if(body.add){
   if(!['owner','editor'].includes(seat.role))return teamResponse(403);
   if(!validateEvent(body.add,seat))return teamResponse(400);
   const time=Date.now(),event={...body.add,id:crypto.randomUUID(),actor:seat.name,by:id,time};
   const k=eventBase+event.market+':'+time+':'+event.id;
   await store.put(k,await encodeEvent(k,key,event));
   return teamJson({event});
 }
 const prefix=eventBase+(seat.scope==='ALL'?'':seat.scope+':');
 const page=await store.list({prefix,limit:100,...(body.cursor?{cursor:body.cursor}:{})});
 const keys=page.keys.map(x=>x.name).filter(k=>k.startsWith(prefix));
 const items=[];
 if(keys.length){
  const values=await store.get(keys,'text');
  for(const k of keys){
   const raw=values.get(k);
   if(!raw)continue;
   const obj=await decodeEvent(k,key,raw);
   if(seat.scope==='ALL'||seat.scope===obj.market)items.push(obj);
  }
 }
 return teamJson({items,cursor:page.list_complete?null:page.cursor});
}
