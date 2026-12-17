// Separate single-owner workspace. No fallback to shared credentials or SSO roles.
const personalConfig=/*PERSONAL_CONFIG*/null
const pilotMarkets=['ES','EN','PT','FR','DE','IT','PL','TR','IN','OT']
const pilotPrefix='cci:personal:v1:'
async function unlockVault(proof){
 const k=await crypto.subtle.importKey('raw',proof,'AES-GCM',false,['decrypt'])
 const box=unbase(personalConfig.vault)
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:box.slice(0,12),additionalData:utf.encode('CCI/personal/vault/1')},k,box.slice(12))
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
async function vaultWrite(store,key,path,event,ttl){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode(path)},key,utf.encode(JSON.stringify(event)))
 await store.put(path,base(iv)+base(new Uint8Array(cipher)),ttl?{expirationTtl:ttl}:undefined)
}
async function vaultRead(key,path,cipher){
 const buf=unbase(cipher)
 const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12),additionalData:utf.encode(path)},key,buf.slice(12))
 return JSON.parse(decode(decoded))
}
async function vaultBatch(store,keys){
 if(!keys.length)return new Map()
 let rows
 try{rows=await store.get(keys,'text')}catch{}
 if(rows instanceof Map&&keys.every(k=>rows.get(k)))return rows
 const values=await Promise.all(keys.map(k=>store.get(k,'text')))
 return new Map(keys.map((k,i)=>[k,values[i]]))
}
// Deployment can test an expiring random value only, never inspect a contact.
async function testPersonalStore(env){
 if(!personalConfig||!env.TIKTOK_STORE)return false
 const store=env.TIKTOK_STORE
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const path='cci:personal:check:'+crypto.randomUUID(),nonce=crypto.randomUUID()
 await vaultWrite(store,key,path,{nonce},180)
 const row=(await vaultBatch(store,[path])).get(path)
 return !!row&&(await vaultRead(key,path,row)).nonce===nonce
}
async function personalHandle(req,env){
 if(!personalConfig||req.headers.get('Origin')!==TEAM_ORIGIN||req.headers.get('Content-Type')!=='application/json')return reply(403)
 if(Number(req.headers.get('Content-Length')||Infinity)>4200000)return reply(413)
 const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization')||'')
 if(!m)return reply(401)
 const proof=Uint8Array.from(m[1].match(/../g),s=>parseInt(s,16))
 if(!safeEqual(await teamHash(proof),personalConfig.verifier))return reply(401)
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object')return reply(400)
 const {op,market,event,cursor}=body,store=env.TIKTOK_STORE
 if(!store)return reply(503)
 const key=await unlockVault(proof)
 if(op==='session'){
  const ready=personalConfig.edition===TEAM.sha256
  return reply(200,{personal:true,email:'Personal',markets:pilotMarkets,
   roles:Object.fromEntries(pilotMarkets.map(m=>[m,'manager'])),
   book:ready?personalConfig.book:null,edition:ready?personalConfig.edition:null})
 }
 if(op==='learning'&&personalConfig.edition===TEAM.sha256&&body.edition===TEAM.sha256&&body.action&&typeof body.action==='object')return writeLearning(env,body.action)
 if(op==='edition'&&personalConfig.edition===TEAM.sha256)return reportResponse(store,true,body.updates===true)
 if(op==='publish'&&personalConfig.edition===TEAM.sha256&&body.edition===TEAM.sha256){
  const {slot,payload}=body
  if(typeof slot!=='string'||! /^(regions|20\d\d-(0[1-9]|1[0-2]))$/.test(slot)||
     typeof payload!=='string'||payload.length<60||!/^[a-zA-Z0-9+/]+={0,2}$/.test(payload))return reply(422)
  const path=updatesPrefix()+slot
  // Best-effort stale-tab check for a single owner. KV itself is eventually consistent.
  const prior=await store.get(path,'arrayBuffer')
  if(slot==='regions'){
   if(body.prior!==(prior?await teamHash(prior):''))return reply(409)
  }else if(slot>=new Date().toISOString().slice(0,7)||prior)return reply(409)
  const bytes=unbase(payload)
  await store.put(path,bytes)
  return reply(200,{saved:true,revision:await teamHash(bytes)})
 }
 if(Number(req.headers.get('Content-Length'))>125000)return reply(413)
 if(!pilotMarkets.includes(market))return reply(403)
 if(op==='feed')return teamResponse(200,unbase(dailyFeed[market]||dailyFeed.empty),'application/gzip')
 const prefix=pilotPrefix+market+':'
 if(op==='read'){
  if(cursor!==undefined&&(typeof cursor!=='string'||cursor.length>4096))return reply(400)
  const page=await store.list({prefix,limit:40,...(cursor?{cursor}:{})})
  const keys=page.keys.map(x=>x.name)
  if(keys.some(k=>!k.startsWith(prefix)))return reply(403)
  const raw=await vaultBatch(store,keys)
  const records=await Promise.all(keys.map(path=>vaultRead(key,path,raw.get(path))))
  if(!page.list_complete&&!page.cursor)return reply(503)
  return reply(200,{events:records,cursor:page.list_complete?null:page.cursor})
 }
 if(op!=='append')return reply(403)
 const at=new Date().toISOString()
 if(!validEvent(event,at.slice(0,10))||!['profile','log','snooze','campaign','selection','member','review','metrics','commitment','trial'].includes(event.type))return reply(422)
 if(event.type==='log'&&event.note!==''||event.type==='profile'&&event.interests!=='')return reply(422)
 // An immutable key for each action prevents concurrent KV writes from replacing one another.
 const eid=crypto.randomUUID(),record={...event,actor:'Personal',recorded:at,eid}
 await vaultWrite(store,key,prefix+at+':'+eid,record)
 return reply(200,{event:record})
}
