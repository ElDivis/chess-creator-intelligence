// Composed in its own scope by bundle.cjs. No trust in client-provided identity.
const utf = new TextEncoder()
const decode = bytes => new TextDecoder().decode(bytes)
function unbase(s) {
 return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0))
}
function base(bytes) {
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s)
}
async function employee(req,env) {
 const issuer=env.TEAM_ISSUER
 const token=req.headers.get('Cf-Access-Jwt-Assertion')
 if(!token || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !env.TEAM_AUD)return
 const parts=token.split('.')
 if(parts.length!==3)return
 const [head,payload,sig]=parts
 const h=JSON.parse(decode(unbase(head)))
 if(h.alg!=='RS256'||!h.kid)return
 const {keys}=await (await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'error'})).json()
 const jwk=keys.find(k=>k.kid===h.kid&&k.kty==='RSA')
 if(!jwk)return
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unbase(sig),utf.encode(head+'.'+payload)))return
 const p=JSON.parse(decode(unbase(payload))), now=Date.now()/1000
 if(p.iss!==issuer||![].concat(p.aud).includes(env.TEAM_AUD)||!Number.isFinite(p.exp)||
    p.exp<=now||p.nbf>now||p.iat>now+60||!p.sub||!p.email)return
 const email=p.email.toLowerCase(), users=JSON.parse(env.TEAM_USERS||'{}')
 if(!/^[^@\s]+@chess\.com$/.test(email)||!Object.hasOwn(users,email))return
 return {email,roles:users[email]}
}
async function crypt(env,market,rev,event) {
 const key=await crypto.subtle.importKey('raw',unbase(env.TEAM_KEY),'AES-GCM',false,['encrypt','decrypt'])
 const additionalData=utf.encode('cci/team/v1/'+market+'/'+rev)
 if(typeof event==='string'){
  const buf=unbase(event)
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12),additionalData},key,buf.slice(12))
  return JSON.parse(decode(raw))
 }
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,utf.encode(JSON.stringify(event)))
 return base(iv)+base(new Uint8Array(buf))
}
const reply=(status,data)=>teamResponse(status,data?JSON.stringify(data):null,'application/json')
// Authenticated deployment check. No identity, key, record, or binding value leaves the Worker.
async function checkSetup(env){
 const result={
  access:/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.TEAM_ISSUER)&&!!env.TEAM_AUD,
  permissions:false,key:false,database:!!env.PARTNERSHIPS_DB,schema:false,jobs:false
 }
 try{
  result.permissions=Object.entries(JSON.parse(env.TEAM_USERS)).some(([email,roles])=>
    email===email.toLowerCase()&&/^[^@\s]+@chess\.com$/.test(email)&&roles&&
    Object.entries(roles).some(([m,r])=>/^[A-Z]{2}$/.test(m)&&['viewer','manager','admin'].includes(r)))
 }catch{}
 try{result.key=unbase(env.TEAM_KEY).length===32}catch{}
 try{
  result.jobs=Object.entries(JSON.parse(env.TEAM_JOBS)).some(([m,key])=>
    /^[A-Z]{2}$/.test(m)&&typeof key==='string'&&key.length>=32)
 }catch{}
 try{
  const check=await env.PARTNERSHIPS_DB.prepare('SELECT market, revision, payload FROM team_events LIMIT 0').all()
  result.schema=check.success!==false&&Array.isArray(check.results)
 }catch{}
 return reply(200,result)
}
async function handle(req,env,job) {
 if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return reply(405)
 if(Number(req.headers.get('Content-Length')||Infinity)>260000)return reply(413)
 let user
 if(job){
  // Separate machine token for each market. Never grant the job access to notes.
  const market=req.headers.get('X-Market')
  const secret=JSON.parse(env.TEAM_JOBS||'{}')[market]
  if(typeof secret!=='string'||secret.length<32||!safeEqual(req.headers.get('Authorization'),'Bearer '+secret))return reply(403)
  user={email:'batch',roles:{[market]:'job'}}
 }else{
  if(req.headers.get('Origin')!==(env.TEAM_ORIGIN||TEAM_ORIGIN))return reply(403)
  if(!env.TEAM_ISSUER||!env.TEAM_AUD||!env.TEAM_USERS||!env.PARTNERSHIPS_DB||!env.TEAM_KEY)return reply(503)
  try{user=await employee(req,env)}catch{return reply(403)}
 }
 if(!user?.roles||typeof user.roles!=='object')return reply(403)
 const {roles,email}=user
 const markets=Object.keys(roles).filter(m=>/^[A-Z]{2}$/.test(m)&&(job?roles[m]==='job':['viewer','manager','admin'].includes(roles[m])))
 if(!markets.length)return reply(403)
 const db=env.PARTNERSHIPS_DB
 if(!db||!env.TEAM_KEY||unbase(env.TEAM_KEY).length!==32)return reply(503)
 let body
 try{body=await req.json()}catch{return reply(400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return reply(400)
 const {market,op,revision,event}=body
 if(op==='session')return reply(200,{email,markets,roles})
 if(!markets.includes(market))return reply(403)
 if(op==='feed')return teamResponse(200,unbase(dailyFeed[market]||dailyFeed.empty),'application/gzip')
 if(!Number.isSafeInteger(revision)||revision<0)return reply(400)
 if(op==='read'){
  const {results}=await db.prepare('SELECT revision,payload FROM team_events WHERE market=? AND revision>? ORDER BY revision LIMIT 12').bind(market,revision).all()
  const events=await Promise.all(results.map(async r=>{
   const e=await crypt(env,market,r.revision,r.payload)
   if(!job)return e
   const {actor,note,interests,owner,action,...publicFields}=e
   return publicFields
  }))
  return reply(200,{events,more:results.length===12})
 }
 if(op!=='append'||roles[market]==='viewer')return reply(403)
 if(job&&!['snapshot','advice','metrics','assessment'].includes(event?.type))return reply(403)
 if(!job&&['snapshot','advice','assessment'].includes(event?.type)&&roles[market]!=='admin')return reply(403)
 const at=new Date().toISOString()
 if(!validEvent(event,at.slice(0,10)))return reply(422)
 const record={...event,actor:email,recorded:at}
 const payload=await crypt(env,market,revision+1,record)
 const result=await db.prepare('INSERT OR IGNORE INTO team_events (market,revision,payload) SELECT ?,?,? WHERE (SELECT COALESCE(MAX(revision),0) FROM team_events WHERE market=?)=?')
   .bind(market,revision+1,payload,market,revision).run()
 return result.meta.changes===1?reply(200,{event:record}):reply(409)
}
