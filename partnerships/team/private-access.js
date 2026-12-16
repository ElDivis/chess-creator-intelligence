import {combineArchive} from './archive.js'
const encoder=new TextEncoder()
const digest=s=>crypto.subtle.digest('SHA-256',encoder.encode(s))
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
async function unpack(response,book,edition,code){
 const envelope=Uint8Array.from(atob(book),c=>c.charCodeAt(0))
 const local=await crypto.subtle.importKey('raw',await digest('CCI/personal/book/1/'+code),'AES-GCM',false,['decrypt'])
 const material=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:envelope.slice(0,12),
  additionalData:encoder.encode('CCI/personal/edition/1/'+edition)},local,envelope.slice(12)))
 const key=await crypto.subtle.importKey('raw',material,'AES-GCM',false,['decrypt'])
 material.fill(0)
 const file=await response.arrayBuffer()
 const size=Number(response.headers.get('X-Edition-Bytes'))||file.byteLength
 const open=async(bytes,context)=>{
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:encoder.encode(context)},key,bytes.slice(12))
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 }
 const db=await open(file.slice(0,size),'CCI/partnerships/1')
 if(size<file.byteLength)db.editorial=await open(file.slice(size),'CCI/partnerships/editorial/1')
 return db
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
 const db=session.book?await unpack(await request({op:'edition'}),session.book,session.edition,code):null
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
 return {session,load}
}
