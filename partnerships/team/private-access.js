import {combineArchive} from './archive.js'
import {openUpdates,sealUpdate,attachUpdates} from '../updates.js'
import {archiveIndex,inspectExport} from './sideqik.js'
const encoder=new TextEncoder()
const digest=s=>crypto.subtle.digest('SHA-256',encoder.encode(s))
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
async function unpack(response,book,edition,code){
 const envelope=Uint8Array.from(atob(book),c=>c.charCodeAt(0))
 const local=await crypto.subtle.importKey('raw',await digest('CCI/personal/book/1/'+code),'AES-GCM',false,['decrypt'])
 const material=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:envelope.slice(0,12),
  additionalData:encoder.encode('CCI/personal/edition/1/'+edition)},local,envelope.slice(12)))
 const key=await crypto.subtle.importKey('raw',material,'AES-GCM',false,['encrypt','decrypt'])
 material.fill(0)
 const {original:file,updates,regionsHash}=await openUpdates(response,await response.arrayBuffer(),key)
 const size=Number(response.headers.get('X-Edition-Bytes'))||file.byteLength
 const open=async(bytes,context)=>{
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:encoder.encode(context)},key,bytes.slice(12))
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 }
 const db=await open(file.slice(0,size),'CCI/partnerships/1')
 if(size<file.byteLength)db.editorial=await open(file.slice(size),'CCI/partnerships/editorial/1')
 const regions=attachUpdates(db,updates)
 return {db,key,regions,regionsHash}
}
export async function connect(code,send=fetch){
 if(!/^CCI2-[\w-]{43}$/.test(code))throw Object.assign(Error('Credentials'),{status:401})
 const auth='Bearer '+hex(await digest('CCI/personal/proof/1/'+code))
 async function request(body){
  const res=await send('/api/partnerships/personal',{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',
   headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!res.ok)throw Object.assign(Error('HTTP '+res.status),{status:res.status})
  if(body.op==='feed')return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
  if(body.op==='edition')return res
  return res.json()
 }
 const session=await request({op:'session'})
 const archive=session.book?await unpack(await request({op:'edition',updates:true}),session.book,session.edition,code):null
 const db=archive?.db
 code=''
 delete session.book
 session.month=db?Object.keys(db.months).sort().at(-1):''
 const cached=new Map(),local=new Map()
 async function load(market){
  if(!session.markets.includes(market))throw Error('Market')
  if(!cached.has(market))cached.set(market,await combineArchive(db,await request({op:'feed',market}),market,new Date().toISOString().slice(0,10)))
  if(!local.has(market))local.set(market,new Map())
  const known=local.get(market)
  let cursor
  do{
   const page=await request({op:'read',market,cursor})
   for(const e of page.events)known.set(e.eid,e)
   if(cursor&&cursor===page.cursor)throw Error('Pagination')
   cursor=page.cursor
  }while(cursor)
  const events=[...known.values()].sort((a,b)=>a.recorded.localeCompare(b.recorded)||a.eid.localeCompare(b.eid))
  return {feed:cached.get(market),events,async append(event){
   const {event:record}=await request({op:'append',market,event})
   known.set(record.eid,record)
   events.push(record)
  }}
 }
 async function save(slot,record){
  if(!archive)throw {status:422}
  const payload=await sealUpdate(archive.key,session.edition,slot,record)
  const {revision}=await request({op:'publish',edition:session.edition,slot,payload,prior:archive.regionsHash})
  if(slot==='regions')archive.regionsHash=revision
  cached.clear()
 }
 let staged
 async function inspect(file){
  staged=null
  if(!archive)throw {status:422}
  const index=archiveIndex(db),today=new Date().toISOString().slice(0,10)
  if(typeof Worker==='undefined')staged=await inspectExport(file,index,today)
  else staged=await new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./reader.js',import.meta.url),{type:'module'})
   const stop=()=>{clearTimeout(timer);worker.terminate()}
   const timer=setTimeout(()=>{stop();reject({code:'size'})},120000)
   worker.onerror=()=>{stop();reject({code:'xlsx'})}
   worker.onmessage=({data})=>{stop();data.error?reject({code:data.error}):resolve(data.result)}
   worker.postMessage({file,index,today})
  })
  const {record,...stats}=staged
  return {...stats,profiles:record.rows.length,closed:stats.month<today.slice(0,7)}
 }
 async function publish(month){
  if(!staged||staged.month!==month||staged.existing||!staged.kept||db.months[month]||
     month>=new Date().toISOString().slice(0,7))throw {status:422}
  const record=staged.record
  await save(month,record)
  db.months[month]=record
  attachUpdates(db,new Map([['regions',[...archive.regions]]]))
  session.month=Object.keys(db.months).sort().at(-1)
  staged=null
 }
 // Only market labels cross the boundary to the password-protected reports.
 // Refuse to detach an established relationship or reassign a disputed identity.
 async function assign(id,source,target){
  if(!db||!session.markets.includes(target)||!session.markets.includes(source)||source===target)throw {status:422}
  const {feed,events}=await load(source)
  const names=new Set(feed.filter(r=>r.id===id&&r.archiveName).map(r=>r.archiveName))
  const [name]=names,from=archive.regions.get(name)||'OT'
  if(names.size!==1||source!==from||events.some(e=>e.id===id||e.ids?.includes(id)||e.aliases?.includes(id)))throw {status:422}
  const records=Object.values(db.months).flatMap(d=>d.rows.filter(r=>r.n===name))
  if(!records.length||records.some(r=>r.market!==source||r.why?.includes('Conflicto')))throw {status:422}
  const next=new Map(archive.regions)
  if(target==='OT')next.delete(name)
  else next.set(name,target)
  await save('regions',[...next])
  staged=null
  archive.regions=next
  for(const row of records){row.market=target;row.why=target==='OT'?'Sin cruce':'Manual'}
 }
 async function learning(en){
  const {openBatch}=await import('../batch.js')
  return openBatch({db,en,send:action=>request({op:'learning',edition:session.edition,action})})
 }
 return {session,load,inspect,publish,assign,learning}
}
