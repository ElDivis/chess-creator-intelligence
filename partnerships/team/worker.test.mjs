import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomBytes,generateKeyPairSync,sign} from 'node:crypto'
import compose from '../bundle.cjs'
const source=compose({version:1,salt:'ab'.repeat(16),sha256:'cd'.repeat(32),verifier:'00'.repeat(32),size:1})
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('partnerships/team/schema.sql','utf8'))
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const cert={...publicKey.export({format:'jwk'}),kid:'k'}
const realFetch=globalThis.fetch
globalThis.fetch=async()=>Response.json({keys:[cert]})
const email='tester@chess.com',secret=randomBytes(32).toString('hex')
const env={TEAM_USERS:JSON.stringify({[email]:{ES:'manager',FR:'viewer'},'admin@chess.com':{ES:'admin'}}),TEAM_AUD:'team',
 TEAM_JOBS:JSON.stringify({ES:secret}),TEAM_KEY:randomBytes(32).toString('base64'),
 TEAM_ISSUER:'https://test.cloudflareaccess.com',
 PARTNERSHIPS_DB:{prepare(sql){
  const stmt=db.prepare(sql)
  return {all:()=>({results:stmt.all()}),bind(...args){return {all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}}}
 }}}
const origin='https://chess-creator-intelligence.pages.dev'
function jwt(extra={}){
 const b=v=>Buffer.from(JSON.stringify(v)).toString('base64url')
 const part=b({alg:'RS256',kid:'k'})+'.'+b({sub:'1',email,iss:env.TEAM_ISSUER,aud:['team'],exp:Date.now()/1000+120,...extra})
 return part+'.'+sign('sha256',Buffer.from(part),privateKey).toString('base64url')
}
const token=jwt()
async function call(body,auth=token,headers={},job=false){
 const text=JSON.stringify({market:'ES',revision:0,...body})
 const req=new Request(origin+'/api/partnerships/'+(job?'job':'team'),{method:'POST',body:text,headers:{
  'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(text)),
  'Origin':origin,'Cf-Access-Jwt-Assertion':auth,...headers}})
 return worker.fetch(req,env)
}
const event={type:'log',day:'2025-01-02',id:'yt:1',kind:'contact',note:'private message'}
const append={op:'append',event}
try{
 env.TIKTOK_ADMIN_KEY=randomBytes(32).toString('hex')
 const check=auth=>worker.fetch(new Request(origin+'/api/partnerships/install',{method:'POST',headers:{
  'X-Team-Check':'1','X-Release':'cd'.repeat(32),Authorization:'Bearer '+auth}}),env)
 assert.equal((await check(secret)).status,403)
 assert.deepEqual(await (await check(env.TIKTOK_ADMIN_KEY)).json(),{
  access:true,permissions:true,key:true,database:true,schema:true,jobs:true})
 const missing={...env,PARTNERSHIPS_DB:undefined}
 assert.equal((await worker.fetch(new Request(origin+'/api/partnerships/team',{method:'POST',body:'{}',
   headers:{'Content-Type':'application/json','Content-Length':'2',Origin:origin}}),missing)).status,503)
 assert.equal((await worker.fetch(new Request(origin+'/api/partnerships/team',{method:'POST',body:'{',
   headers:{'Content-Type':'application/json','Content-Length':'1',Origin:origin,'Cf-Access-Jwt-Assertion':token}}),env)).status,400)
 for(const bad of ['',jwt({exp:0}),jwt({iss:'x'}),jwt({aud:'other'}),jwt({email:'other@chess.com'}),token+'abc'])
  assert.equal((await call(append,bad)).status,403)
 assert.equal((await call(append,token,{Origin:'https://example.org'})).status,403)
 assert.equal((await call({...append,market:'FR'})).status,403)
 assert.equal((await call({op:'read',market:'EN'})).status,403)
 assert.equal((await call({op:'append',event:{...event,day:'2025-02-31'}})).status,422)
 assert.equal((await call({op:'session'})).status,200)
 assert.equal((await call({op:'feed'})).status,200)
 assert.equal((await call({...append,revision:1})).status,409)
 assert.equal((await call({...append,event:{...event,actor:'forged'}})).status,422)
 assert.equal((await call(append)).status,200)
 assert.equal((await call(append)).status,409)
 const res=await call({op:'read'})
 assert.match(res.headers.get('Cache-Control'),/no-store/)
 const e=(await res.json()).events[0]
 assert.equal(e.actor,email)
 assert.equal(e.note,event.note)
 assert(!db.prepare('SELECT payload FROM team_events').get().payload.includes(event.note))
 const machine={'X-Market':'ES',Authorization:'Bearer '+secret}
 const snapshot={type:'snapshot',rows:[{id:'yt:1',name:'Sample',source:'YouTube',at:event.day,posts:[]}]}
 assert.equal((await call({op:'append',event:snapshot,revision:1})).status,403)
 assert.equal((await call({op:'append',event:{...snapshot,rows:[{...snapshot.rows[0],owner:email}]},revision:1},'',machine,true)).status,422)
 assert.equal((await call({op:'append',event:snapshot,revision:1},'',machine,true)).status,200)
 assert.equal((await call(append,'',machine,true)).status,403)
 assert.equal((await call({op:'read',market:'FR'},'',machine,true)).status,403)
 const read=await call({op:'read'},'',machine,true)
 assert.equal(read.status,200)
 assert(!(await read.text()).includes(event.note))
 assert.equal((await call({op:'read',market:'FR'})).status,200)
 const admin=jwt({email:'admin@chess.com'}),newcomer=jwt({email:'new@chess.com'})
 const grant={op:'grant',email:'New@chess.com',role:'viewer'}
 for(const [req,auth,code] of [
  [{op:'permissions'},token,403],[grant,token,403],[{...grant,market:'FR'},admin,403],
  [{...grant,email:'admin@chess.com'},admin,403],[{...grant,role:'admin'},admin,422],
  [{...grant,email:'new@chess.com.test'},admin,422],[{op:'session'},newcomer,403],
  [grant,admin,200],[grant,admin,409],[{op:'read'},newcomer,200],[append,newcomer,403],
  [{op:'read',market:'FR'},newcomer,403],[{...grant,role:'manager',revision:1},admin,200],
  [{...append,revision:2},newcomer,200],[{...grant,role:'none',revision:2},admin,200],
  [{op:'read'},newcomer,403]
 ])assert.equal((await call(req,auth)).status,code)
 const list=await (await call({op:'permissions'},admin)).json()
 assert.equal(list.revision,3)
 assert.deepEqual(list.members.map(x=>x.email).sort(),['admin@chess.com',email])
 assert.equal((await call(grant,'',machine,true)).status,403)
 assert(!JSON.stringify(db.prepare('SELECT * FROM team_roles').all()).includes('@chess.com'))
 console.log('Team · scoped grants, revocation on next request, revision conflicts and encrypted audit OK')
 env.TEAM_ORIGIN='https://workspace.example.org'
 assert.equal((await call({op:'session'})).status,404)
 assert.equal((await worker.fetch(new Request(env.TEAM_ORIGIN+'/partnerships/'),env)).status,404)
 assert.equal((await worker.fetch(new Request(origin+'/partnerships/team/'),env)).status,302)
 console.log('Team · signed SSO, market isolation, roles, encrypted storage and stale writes OK')
}finally{
 globalThis.fetch=realFetch
 db.close()
}
