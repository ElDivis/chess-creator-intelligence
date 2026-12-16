import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {createDecipheriv,createHash,pbkdf2Sync} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {validEvent,platforms} from './contract.js'
export const hash=v=>createHash('sha256').update(v).digest('hex')
export function workbook(path,market,at){
 return JSON.parse(execFileSync('python3',[fileURLToPath(new URL('./sideqik.py',import.meta.url)),path,market,at],
  {maxBuffer:128*1024*1024,stdio:['ignore','pipe','pipe']}))
}
// Same authenticated envelope as partnerships/pack.cjs. Decryption stays off Pages.
export function edition(dir,keyFile,market,at){
 const meta=JSON.parse(read(join(dir,'manifest.json')))
 if(meta.version!==1||!Number.isInteger(meta.parts)||meta.parts<1||meta.parts>60)throw Error('Manifest')
 const buf=Buffer.concat(Array.from({length:meta.parts},(_,i)=>read(join(dir,'part-'+String(i).padStart(3,'0')+'.bin'))))
 if(buf.length!==meta.size||hash(buf)!==meta.sha256)throw Error('Checksum')
 const material=pbkdf2Sync(read(keyFile,'utf8').trim(),Buffer.from(meta.salt,'hex'),600000,64,'sha256')
 const cipher=createDecipheriv('aes-256-gcm',material.subarray(32),buf.subarray(0,12))
 cipher.setAuthTag(buf.subarray(-16))
 cipher.setAAD(Buffer.from('CCI/partnerships/1'))
 const db=JSON.parse(gunzipSync(Buffer.concat([cipher.update(buf.subarray(12,-16)),cipher.final()])))
 const rows=[]
 for(const [month,data] of Object.entries(db.months)){
  for(const row of data.rows.filter(r=>r.market===market)){
   const id=row.channelId?'yt:'+row.channelId:'v8:'+hash(row.n).slice(0,24)
   const posts=row.ps.filter(p=>p[0]!==-1).map(p=>({
    day:new Date(p[3]*1000).toISOString().slice(0,10),net:platforms.includes(p[2])?p[2]:'other',
    account:p[1],format:p[5],url:p[4]?.startsWith('https://')?p[4]:'',title:p[12]||'',views:p[6],
    // The historical v8 edition uses -1 for unavailable interactions. New inputs stay strict.
    interactions:p[7]===-1?null:p[7],avg:p[9],
    ...(p[5]==='Directo'?{startedAt:p[3]}:{})
   }))
   if(posts.length)rows.push({id,name:row.n,source:'Sideqik',at:/^20\d\d-\d\d-\d\d/.test(data.date)?data.date.slice(0,10):at,posts,month})
  }
 }
 return rows
}
export function batches(rows,today){
 // Validate the entire input before the first write. Limit each request by UTF-8 bytes.
 const chunks=[]
 let batch=[],size=0
 function flush(){
  if(!batch.length)return
  const event={type:'snapshot',rows:batch,batch:hash(JSON.stringify(batch))}
  if(!validEvent(event,today))throw Error('Invalid snapshot')
  chunks.push(event)
  batch=[]
  size=0
 }
 for(const row of rows){
  for(let i=0;i<Math.max(1,row.posts.length);i+=60){
   const part={...row,posts:row.posts.slice(i,i+60)}
   const bytes=Buffer.byteLength(JSON.stringify(part))+1
   if(bytes>245000)throw Error('Oversize input')
   if(size+bytes>245000||batch.length>=500)flush()
   batch.push(part)
   size+=bytes
  }
 }
 flush()
 return chunks
}
