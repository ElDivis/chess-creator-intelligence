import {webURL} from './contract.js'
export const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000)
export const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
export const previous=m=>shift(m+'-01',-1).slice(0,7)
export const fmt=(v,en=false)=>v==null?'—':v.toLocaleString(en?'en-US':'es-ES',{maximumFractionDigits:1})
export function median(values){
 const a=values.filter(Number.isFinite).sort((a,b)=>a-b),mid=a.length>>1
 return a.length?(a.length%2?a[mid]:(a[mid-1]+a[mid])/2):null
}
const group=(items,key)=>{
 const g=new Map()
 for(const item of items){
  const k=key(item)
  if(!g.has(k))g.set(k,[])
  g.get(k).push(item)
 }
 return [...g.values()]
}
// Keep account and format keys intact for comparisons across languages.
export function mediaLabel(value,en=false){
 const names={'Vídeo ≤3 min':'Video ≤3 min','Vídeo >3 min':'Video >3 min','Vídeo':'Video','Directo':'Live stream','Historia · vídeo':'Video story','Imagen':'Image','Historia · imagen':'Photo story',text:'Post',unknown:'Unknown'}
 return en&&Object.hasOwn(names,value)?names[value]:value
}
export const comparable=p=>JSON.stringify([p.net,p.account,p.format])
export const live=p=>['live','directo','stream'].includes(p.format.toLowerCase())
export const value=p=>live(p)?p.avg:p.views
const byDay=(a,b)=>b.day.localeCompare(a.day)
const postKey=p=>{
 if(!webURL(p.url))return JSON.stringify([p.account,p.net,p.title,p.day,p.format])
 const u=new URL(p.url)
 if(/(^|\.)youtube\.com$/.test(u.hostname)||u.hostname==='youtu.be'){
  const id=u.searchParams.get('v')||u.pathname.split('/').pop()
  if(id)return 'yt:'+id
 }
 if(/(^|\.)instagram\.com$/.test(u.hostname)){
  const match=/^\/(?:p|reels?|tv)\/([\w-]+)/.exec(u.pathname)
  if(match)return 'ig:'+match[1]
 }
 for(const name of [...u.searchParams.keys()])if(/^(utm_.*|fbclid|gclid|igsh)$/i.test(name))u.searchParams.delete(name)
 u.searchParams.sort()
 return u.origin+u.pathname.replace(/\/$/,'')+u.search
}
// A channel URL is routinely reused across broadcasts. Keep session identity
// separate from campaign evidence, where only distinct confirmed links count.
const observationKey=p=>live(p)&&p.startedAt!=null?
 JSON.stringify(['session',p.net,p.account,p.startedAt]):postKey(p)
export function project(feed,events,today){
 const people=new Map(),campaigns=new Map(),aliases=new Map()
 const profiles=new Map(events.filter(e=>e.type==='profile').map(e=>[e.id,e]))
 for(const p of profiles.values())for(const id of p.aliases)if(!profiles.has(id)&&!aliases.has(id))aliases.set(id,p.id)
 function person(raw){
  const id=aliases.get(raw)||raw
  if(!people.has(id))people.set(id,{id,name:id,observations:[],log:[],advice:new Map(),members:[],postMap:new Map()})
  return people.get(id)
 }
 const rows=[...feed,...events.flatMap(e=>e.type==='snapshot'?e.rows:[])].sort((a,b)=>a.at.localeCompare(b.at))
 for(const o of rows){
  const p=person(o.id)
  p.observations.push(o)
  if(o.source!=='Sideqik'||!p.currentName)p.name=o.name
  if(o.source!=='Sideqik')p.currentName=true
  for(const post of o.posts)p.postMap.set(observationKey(post),{...post,at:o.at,source:o.source})
 }
 const expanded=events.flatMap(e=>e.type==='selection'?e.ids.map(id=>({...e,type:'member',stage:'selected',id})):e)
 for(const e of expanded){
  if(e.type==='snapshot')continue
  if(e.type==='campaign'){
   campaigns.set(e.cid,{...e,members:campaigns.get(e.cid)?.members||new Map()})
   continue
  }
  const p=person(e.id)
  if(e.type==='profile')Object.assign(p,{type:'profile',name:e.name,owner:e.owner,next:e.next,action:e.action,interests:e.interests,aliases:e.aliases})
  if(e.type==='snooze')p.until=e.until
  if(e.type==='advice')p.advice.set(e.month,e.body)
  if(e.type==='log')p.log.unshift(e)
  const c=campaigns.get(e.cid)
  if(!c)continue
  if(!c.members.has(p.id)){
   const member={id:p.id,campaign:c,history:[],reviews:new Map(),ratings:new Map(),stage:'selected'}
   c.members.set(p.id,member)
   p.members.push(member)
  }
  const m=c.members.get(p.id)
  if(e.ids&&m.history.length)continue
  if(e.type==='member'){
   m.stage=e.stage
   m.history.push(e)
   if(e.stage==='contacted')p.log.unshift({...e,kind:'contact',note:c.name})
  }
  if(e.type==='assessment')m.ratings.set(postKey(e),e.relevance)
  if(e.type==='review')m.reviews.set(postKey(e),e)
  if(e.type==='metrics')m.metrics=e
 }
 for(const p of people.values()){
  p.log.sort(byDay)
  p.last=p.log.find(e=>['contact','conversation','proposal','recommendation'].includes(e.kind))?.day
  p.posts=[...p.postMap.values()].sort(byDay)
  p.latest=p.observations.filter(o=>o.source!=='Sideqik').at(-1)||p.observations.at(-1)
  p.prospect=!!p.latest&&p.observations.every(o=>o.prospect)&&p.type!=='profile'&&!p.owner&&!p.log.length&&!p.members.length
  const counter=p.observations.filter(o=>o.source==='YouTube'&&o.subs!=null).at(-1)
  p.subs=counter?.subs
  const base=counter&&p.observations.find(o=>o.id===counter.id&&o.subs>0&&days(counter.at,o.at)>=7&&days(counter.at,o.at)<=35)
  if(counter?.base>0||base){
   p.growth=100*(counter.subs/(counter.base>0?counter.base:base.subs)-1)
   p.period=[counter.base>0?counter.since:base.at,counter.at]
  }
  for(const m of p.members){
   m.confirmed=[...m.reviews.values()].filter(r=>r.accept)
   m.current=m.confirmed.length?'published':m.stage
   m.level=({selected:0,contacted:1,received:1,responded:2,accepted:3,published:4,declined:2})[m.current]
   m.sentOn=m.history.findLast(h=>h.stage==='contacted')?.day
   m.receivedOn=m.history.findLast(h=>h.stage==='received')?.day
  }
 }
 return {people,campaigns,today}
}
export function funnel(c){
 const members=[...c.members.values()]
 const posts=new Map(members.flatMap(m=>m.confirmed.map(r=>[postKey(r),r])))
 const sum=values=>values.some(Number.isFinite)?values.reduce((a,b)=>a+(b??0),0):null
 return {selected:members.length,contacted:members.filter(m=>m.sentOn).length,
  received:members.filter(m=>m.receivedOn).length,
  responded:members.filter(m=>m.level>=2).length,accepted:members.filter(m=>m.level>=3).length,
  published:members.filter(m=>m.current==='published').length,
  pending:members.filter(m=>m.current==='accepted').length,views:sum([...posts.values()].map(r=>r.views)),
  measured:[...posts.values()].filter(r=>r.views!=null).length,posts:posts.size,
  registrations:sum(members.map(m=>m.metrics?.registrations)),conversions:sum(members.map(m=>m.metrics?.conversions))}
}
export function tracking(c,id,market){
 if(!c.link)return ''
 const u=new URL(c.link)
 for(const [k,v] of Object.entries({source:market,medium:'creator',campaign:c.cid,content:id}))u.searchParams.set('utm_'+k,v)
 return u.href
}
export function matches(m,p){
 const c=m.campaign
 const rank={likely:3,uncertain:2,unlikely:0}
 const terms=c.terms.toLowerCase().split(',').map(t=>t.trim()).filter(Boolean)
 if(c.link)terms.push(c.link.toLowerCase())
 return p.posts.filter(x=>x.day>=c.start&&x.day<=c.end&&c.nets.includes(x.net)&&webURL(x.url)&&!m.reviews.has(postKey(x)))
 .map(x=>({...x,relevance:m.ratings?.get(postKey(x)),hits:terms.filter(t=>(x.title+' '+x.url).toLowerCase().includes(t))}))
 .filter(x=>x.hits.length).sort((a,b)=>(rank[b.relevance]??1)-(rank[a.relevance]??1)||b.hits.length-a.hits.length)
}
export function recommend(c,state){
 const out=[]
 for(const p of state.people.values()){
  if(c.members.has(p.id)||p.prospect)continue
  const posts=p.posts.filter(x=>c.nets.includes(x.net)&&days(state.today,x.day)<=90)
  if(!posts.length)continue
  const score={
   reach:median(posts.filter(x=>!live(x)).map(x=>x.views)),
   live:median(posts.filter(live).map(x=>x.avg)),
   engagement:median(posts.filter(x=>x.views>0&&x.interactions!=null).map(x=>100*x.interactions/x.views)),
   growth:c.nets.includes('youtube')&&p.period&&days(state.today,p.period[1])<=7?p.growth:null
  }[c.goal]
  if(score==null)continue
  const past=p.members.filter(m=>m.campaign.goal===c.goal&&m.level>=3)
  const track=past.filter(m=>m.current==='published').length
  const eligible={reach:x=>!live(x)&&x.views!=null,live:x=>live(x)&&x.avg!=null,
   engagement:x=>x.views>0&&x.interactions!=null,growth:()=>false}
  const n=c.goal==='growth'?2:posts.filter(eligible[c.goal]).length
  out.push({p,score,track,total:past.length,n})
 }
 return out.sort((a,b)=>b.score-a.score||b.track-a.track)
}
export function signals(p,today,en=false){
 const t=(a,b)=>en?b:a,n=x=>fmt(x,en),out=[]
 const add=(code,score,reason,action,evidence='',url='')=>out.push({p,code,score,reason,action,evidence,url})
 if(p.prospect)return []
 if(p.until>today||p.last&&days(today,p.last)<7&&!(p.next>p.last&&p.next<=today))return []
 if(p.next&&p.next<=today&&(!p.last||p.last<p.next))
  add('due',130,t('Seguimiento pendiente','Follow-up due')+' · '+p.next,p.action||t('Retomar el contacto','Get in touch'))
 for(const m of p.members)if(m.current==='accepted'&&days(m.campaign.end,today)<=3)
  add('campaign',120,m.campaign.name+' · '+m.campaign.end,t('Confirmar cuándo publicará','Confirm publication date'))
 for(const posts of group(p.posts.filter(x=>days(today,x.day)<=45&&value(x)!=null),comparable)){
  const recent=posts.filter(x=>days(today,x.day)<=(live(x)?14:30))
  if(!recent.length)continue
  const top=recent.reduce((a,b)=>value(a)>value(b)?a:b),med=median(posts.map(value))
  const evidence=top.net+' · '+mediaLabel(top.format,en)+' · '+n(value(top))+' / '+n(med)+' · n='+posts.length+' · '+top.day
  if(!live(top)&&posts.length>=10&&med>0&&value(top)>=med*5&&days(today,top.day)<=30){
   const ratio=value(top)/med
   add('viral',Math.min(118,80+ratio),n(ratio)+t(' × su mediana',' × usual median'),t('Felicitar y proponer una continuación','Congratulate and suggest a sequel'),evidence,top.url)
  }
  if(live(top)&&posts.length>=3&&med>=30&&med<300&&days(today,top.day)<=14)
   add('live',65,n(med)+t(' espectadores de mediana',' median viewers'),t('Valorar un espacio en ChessTV','Consider a ChessTV slot'),evidence,top.url)
 }
 if(p.growth>=30&&days(today,p.period[1])<=7)
  add('growth',Math.min(115,70+p.growth/2),'YouTube +'+n(p.growth)+'%',t('Explorar una colaboración','Explore a collaboration'),p.period.join(' → '))
 const yt=p.observations.filter(o=>o.source==='YouTube').at(-1)
 if(yt?.complete&&days(today,yt.at)<=3&&!yt.posts.some(x=>days(yt.at,x.day)<21))
  add('inactive',75,t('21 días sin publicar en YouTube','21 days without a YouTube upload'),t('Preguntar cómo podemos ayudar','Ask how we can help'),yt.at)
 if(p.last&&days(today,p.last)>=45)add('neglected',50,t('Último contacto','Last contact')+' · '+p.last,t('Revisar sus objetivos','Check in on goals'))
 return out.sort((a,b)=>b.score-a.score)
}
export function priorities(state,en=false){
 return [...state.people.values()].map(p=>signals(p,state.today,en)[0]).filter(Boolean)
 .sort((a,b)=>b.score-a.score||a.p.id.localeCompare(b.p.id))
}
export function scouting(state,en=false){
 const t=(a,b)=>en?b:a
 return [...state.people.values()].filter(p=>p.prospect).map(p=>{
  const posts=p.posts.filter(x=>days(state.today,x.day)<=60)
  const rate=median(posts.filter(x=>x.views>=100&&x.interactions!=null).map(x=>100*x.interactions/x.views))
  const reasons=[]
  if(p.subs!=null&&p.subs<50000&&p.growth>=20)reasons.push('+'+fmt(p.growth,en)+'% · '+p.period.join(' → '))
  if(rate>=5)reasons.push(fmt(rate,en)+t('% interacciones/vistas','% interactions/views'))
  if(p.latest.context==='crossover')reasons.push(t('Posible cambio de temática','Possible topic crossover'))
  if(p.latest.context==='new')reasons.push(t('Primera señal observada','First observed signal'))
  if(p.subs>=500000)reasons.push(t('Gran audiencia · verificar perfil','Large audience · verify profile'))
  return {p,reasons,rate,score:reasons.length*100+Math.min(99,p.growth||0)}
 }).sort((a,b)=>b.score-a.score)
}
