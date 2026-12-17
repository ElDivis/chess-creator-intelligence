import {platforms} from './contract.js'
export function editionRows(db,market,at,identity){
 const rows=[]
 for(const [month,data] of Object.entries(db.months)){
  for(const row of data.rows.filter(r=>r.market===market)){
   const id=identity(row)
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

// Verified channel IDs and unambiguous platform handles only. No display-name joins.
export async function combineArchive(db,feed,market,today){
 if(!db)return feed
 const links=new Map((db.editorial?.channels||[]).filter(([m])=>m===market).map(([,name,id])=>[name,id]))
 const ids=new Map(),claimed=new Map(),aliases=new Map()
 const source=Object.values(db.months).flatMap(d=>d.rows.filter(o=>o.market===market))
 const names=[...new Set(source.map(o=>o.n))]
 const claim=(key,name)=>{
  if(!claimed.has(key))claimed.set(key,name)
  if(claimed.get(key)!==name)claimed.set(key,null)
 }
 for(const o of source){
  if(o.channelId)links.set(o.n,links.has(o.n)&&links.get(o.n)!==o.channelId?null:o.channelId)
  if(o.alias?.instagram)claim('ig:'+o.alias.instagram.toLowerCase(),o.n)
  for(const p of o.ps)if(p[2]==='instagram')claim('ig:'+p[1].toLowerCase().replace(/^@/,''),o.n)
 }
 for(const [name,id] of links)if(id)claim('yt:'+id,name)
 await Promise.all(names.map(async name=>{
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(name))
  const id='yt:'+links.get(name)
  ids.set(name,links.get(name)&&claimed.get(id)===name?id:'v8:'+Array.from(new Uint8Array(hash).slice(0,12),x=>x.toString(16).padStart(2,'0')).join(''))
 }))
 for(const [key,name] of claimed)if(name&&key.startsWith('ig:'))aliases.set(key,ids.get(name))
 const rows=editionRows(db,market,today,o=>ids.get(o.n))
 const history=new Set(rows.map(r=>r.name))
 const programs=new Set(db.editorial?.program||[])
 for(const name of names)if(!history.has(name)){
  const [month,data]=Object.entries(db.months).sort(([a],[b])=>b.localeCompare(a)).find(([,x])=>x.rows.some(r=>r.market===market&&r.n===name))
  rows.push({id:ids.get(name),name,source:'Sideqik',at:data.date||today,month,posts:[]})
 }
 const meta=new Map()
 for(const [month,data] of Object.entries(db.months))for(const r of data.rows){
  if(r.market!==market)continue
  if(!meta.has(r.n))meta.set(r.n,{accounts:new Set(),why:r.why})
  const item=meta.get(r.n)
  for(const p of r.ps)item.accounts.add(p[2]+' · '+p[1])
  if((month===db.editorial?.month&&programs.has(r.n))||r.program)item.labelMonth=month
 }
 const ideas=new Map((db.editorial?.rows||[]).map(([name,es,en])=>[name,[es,en]]))
 const labels=new Map(source.map(o=>[o.n,o.alias?.name||o.channel||o.n]))
 for(const row of rows){
  const m=meta.get(row.name)
  row.archiveName=row.name
  row.accounts=[...m.accounts]
  row.labelMonth=m.labelMonth
  row.disputed=m.why?.includes('Conflicto')
  row.assigned=m.why==='Manual'
  if(row.month===db.editorial?.month&&ideas.has(row.name))row.idea=ideas.get(row.name)
  row.name=labels.get(row.name)
 }
 return rows.concat(feed.map(o=>aliases.has(o.id)?{...o,id:aliases.get(o.id)}:o))
}
