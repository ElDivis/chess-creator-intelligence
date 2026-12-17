import assert from 'node:assert/strict'
import {randomBytes,createHash} from 'node:crypto'
import compose from '../bundle.cjs'
import {accessKey,generate} from './provision.mjs'
import {connect} from './private-access.js'
const origin='https://chess-creator-intelligence.pages.dev'
const code='CCI2-'+randomBytes(32).toString('base64url'),other='CCI2-'+randomBytes(32).toString('base64url')
const hash=b=>createHash('sha256').update(b).digest('hex')
const shared=randomBytes(32),admin=randomBytes(32).toString('hex')
const config=generate(code,'ff'.repeat(32),randomBytes(32))
const meta={version:1,salt:'ab'.repeat(16),sha256:'cd'.repeat(32),verifier:hash(shared),size:1}
const vault=new Map()
const env={TIKTOK_ENCRYPTION_KEY:randomBytes(32).toString('base64'),TIKTOK_ADMIN_KEY:admin,TIKTOK_STORE:{
 async put(k,v){vault.set(k,v)},async get(k){return Array.isArray(k)?new Map(k.map(x=>[x,vault.get(x)])):vault.get(k)},
 async list({prefix,limit,cursor}){const keys=[...vault.keys()].filter(k=>k.startsWith(prefix)).sort(),i=Number(cursor||0)
  return {keys:keys.slice(i,i+limit).map(name=>({name})),list_complete:keys.length<=i+limit,cursor:String(i+limit)}}
}}
async function setup(config){
 const script=compose(meta,null,config)
 assert(!script.includes(code)&&!script.includes(accessKey(code).toString('hex')))
 const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'))
 return async(path,opts)=>worker.fetch(new Request(origin+path,{...opts,headers:{Origin:origin,'Content-Length':String(Buffer.byteLength(opts.body)),...opts.headers}}),env)
}
const send=await setup(config)
const run=(body,headers={},path='personal')=>send('/api/partnerships/'+path,{method:'POST',body:JSON.stringify(body),
 headers:{'Content-Type':'application/json',Authorization:'Bearer '+accessKey(code).toString('hex'),...headers}})
assert.equal((await run({op:'session'},{Authorization:'Bearer '+shared.toString('hex')})).status,401)
assert.equal((await run({op:'session'},{Origin:'https://example.invalid'})).status,403)
assert.notEqual((await run({op:'session'},{},'team')).status,200)
assert.notEqual((await run({op:'session'},{},'job')).status,200)
assert.equal((await run({op:'read',market:'XX'})).status,403)
assert.equal((await run({op:'edition'})).status,403)
assert.equal((await run({}, {Authorization:'Bearer '+admin,'X-Release':meta.sha256,'X-Private-Check':'1'},'install')).status,200)
await assert.rejects(connect(other,send),e=>e.status===401)
const account=await connect(code,send),data=await account.load('ES')
const event={type:'log',id:'crm:synthetic',kind:'contact',day:'2025-01-01',note:''}
await assert.rejects(data.append({...event,note:'private'}),e=>e.status===422)
await assert.rejects(data.append({...event,actor:'fake'}),e=>e.status===422)
await assert.rejects(data.append({type:'advice',id:'crm:x',month:'2025-01',body:'forged'}),e=>e.status===422)
await Promise.all(Array.from({length:42},(_,i)=>data.append({...event,id:event.id+i})))
const next=await connect(code,send)
const results=await next.load('ES')
assert.equal(results.events.length,42)
assert.equal(new Set(results.events.map(e=>e.id)).size,42)
assert.equal((await next.load('EN')).events.length,0)
assert(![...vault.values()].some(e=>e.includes('synthetic')))
const rotated=generate(other,'ff'.repeat(32),randomBytes(32),config,code)
const newSend=await setup(rotated)
await assert.rejects(connect(code,newSend),e=>e.status===401)
assert.equal((await (await connect(other,newSend)).load('ES')).events.length,42)
console.log('Personal workspace · isolation, encrypted writes, pagination, parallel updates, key rotation and privacy OK')
{
 const edition=meta.sha256,sendCurrent=await setup(generate(code,edition,randomBytes(32)))
 const publish=(slot,prior='',token=accessKey(code))=>{
  const body=JSON.stringify({op:'publish',slot,prior,edition,payload:randomBytes(64).toString('base64')})
  return sendCurrent('/api/partnerships/personal',{method:'POST',body,headers:{
   'Content-Type':'application/json',Authorization:'Bearer '+token.toString('hex')}})
 }
 assert.equal((await publish('regions','',shared)).status,401)
 assert.equal((await publish('../history')).status,422)
 assert.equal((await publish('2099-01')).status,409)
 assert.equal((await publish('2025-01')).status,200)
 assert.equal((await publish('2025-01')).status,409)
 const {revision}=await (await publish('regions')).json()
 assert.equal((await publish('regions')).status,409)
 assert.equal((await publish('regions',revision)).status,200)
 console.log('Personal workspace · report updates isolated, closed months, repeated and stale submissions OK')
}
{
 const edition=meta.sha256,sendCurrent=await setup(generate(code,edition,randomBytes(32)))
 const write=(path,data,token)=>sendCurrent('/api/partnerships/'+path,{method:'POST',body:JSON.stringify(data),headers:{
  'Content-Type':'application/json',Authorization:'Bearer '+token}})
 const adminCall=data=>write('capture',data,admin)
 const owner=action=>write('personal',{op:'learning',edition,action},accessKey(code).toString('hex'))
 const read=proof=>sendCurrent('/api/partnerships/open',{method:'POST',body:proof,headers:{'Content-Type':'application/octet-stream','X-Report-Learning':'1'}})
 const id=hash('test clip'),row=[id,150,12,5,0,2,-1],add={op:'save',revision:'',rows:[row],status:'ok'}
 assert.equal((await write('capture',add,shared.toString('hex'))).status,403)
 assert.equal((await read(randomBytes(32))).status,401)
 assert.equal((await owner(add)).status,422)
 assert.equal((await owner({...add,authorized:true,rows:[[...row,'secret']]})).status,422)
 assert.equal((await adminCall(add)).status,200)
 assert.equal((await adminCall(add)).status,409)
 assert.equal((await owner({...add,authorized:true})).status,200)
 assert(![...vault.values()].some(e=>typeof e==='string'&&e.includes(id)))
 assert.deepEqual(await (await read(shared)).json(),{auto:[row],files:[row]})
 const state=await (await owner({op:'list'})).json()
 assert.equal((await owner({op:'switch',pause:true,revision:state.autoRev})).status,200)
 const paused=await (await adminCall({op:'queue'})).json()
 assert.equal(paused.paused,true)
 assert.equal((await adminCall({...add,revision:paused.revision})).status,409)
 assert.equal((await owner({op:'remove',ids:[id],revision:state.filesRev})).status,200)
 assert.deepEqual(await (await read(shared)).json(),{auto:[],files:[]})
 console.log('Editorial ledger · role separation, encryption, validation, revocation and stale writes OK')
}
