// Optional encrypted additions to a pinned Sideqik edition. The base is immutable.
const encoder=new TextEncoder()
const context=(edition,slot)=>encoder.encode('CCI/partnerships/updates/1/'+edition+'/'+slot)
export async function sealUpdate(key,edition,slot,record){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const stream=new Blob([JSON.stringify(record)]).stream().pipeThrough(new CompressionStream('gzip'))
 const packed=await new Response(stream).arrayBuffer()
 const bytes=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(edition,slot)},key,packed))
 let binary=String.fromCharCode(...iv)
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(binary)
}
export async function openUpdates(response,file,key){
 const sizes=JSON.parse(response.headers.get('X-Update-Layout')||'[]')
 const edition=response.headers.get('X-Archive-Id')
 let offset=file.byteLength-sizes.reduce((a,[,n])=>a+n,0),regionsHash=''
 const original=file.slice(0,offset),updates=new Map()
 for(const [slot,n] of sizes){
  const buf=file.slice(offset,offset+n)
  if(slot==='regions')regionsHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('')
  offset+=n
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12),additionalData:context(edition,slot)},key,buf.slice(12))
  const stream=new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'))
  const update=await new Response(stream).json()
  updates.set(slot,update)
 }
 return {original,updates,regionsHash}
}
export function attachUpdates(db,updates){
 for(const [slot,record] of updates)if(/^20\d\d-(0[1-9]|1[0-2])$/.test(slot)&&!Object.hasOwn(db.months,slot)){
  db.months[slot]=record
 }
 const markets=new Map(updates.get('regions')||[])
 for(const {rows} of Object.values(db.months))for(const row of rows){
  const market=markets.get(row.n)
  if(row.market==='OT'&&/^(ES|EN|IT|FR|DE|TR|IN|PT|PL)$/.test(market)){
   row.market=market
   row.why='Manual'
  }
 }
 return markets
}
