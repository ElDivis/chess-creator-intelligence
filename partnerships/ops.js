// Deterministic daily signals. Older months may inform a profile, never a new alert.
export const dayInMadrid=(date=new Date())=>date.toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
export const shift=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*86400000).toISOString().slice(0,10);
export const fresh=(d,today)=>!!d&&d>=shift(today,-2)&&d<=today;
export const keyName=s=>String(s||'').normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^\p{N}\p{L}]/gu,'');
export function roster(M,market){
 const rows=new Map(),lookup=new Map(),raw=M.market(),month=M.monthKey(),platform=M.filterNet();
 M.filters(month,market,'');
 for(const k of M.months().reverse()){
  for(const o of M.rows(k,true)){
   const id='sq:'+o.n;
   if(!rows.has(id))rows.set(id,{id,name:o.label,market:o.market,month:k,profile:o.n});
   const names=[o.label,o.n,o.alias?.name,o.alias?.instagram,...o.handles];
   for(const name of names){
    const tag=keyName(name);
    if(!tag)continue;
    if(!lookup.has(tag))lookup.set(tag,id);
    else if(lookup.get(tag)!==id)lookup.set(tag,null);
   }
  }
 }
 M.filters(month,raw,platform);
 return {rows,match:(name)=>rows.get(lookup.get(keyName(name)))};
}
export function sources(data,market){
 return Object.entries(data?.markets||{}).filter(([k])=>k===market||market==='ALL');
}
export function buildDay({data,market,net='',directory,events=[],today=dayInMadrid()}){
 const signal=[],done=new Map(),closed=new Set(),pending=new Map();
 for(const e of events){
  if(e.kind==='contact'||e.kind==='sent'||e.kind==='reply'){
   if(e.date<=today)done.set(e.person,e.date);
   if(e.task)closed.add(e.task);
  }
  if(e.kind==='dismiss')closed.add(e.task);
  if(e.due)pending.set(e.person,e);
  else if(['contact','sent','reply','done','published'].includes(e.kind))pending.delete(e.person);
 }
 for(const e of pending.values()){
  if(e.due>today||closed.has('due:'+e.id))continue;
  signal.push({person:e.person,name:e.name,market:e.market,task:'due:'+e.id,type:'due',priority:10000,date:e.due,url:e.url,memo:e.next||e.note||'',campaign:e.campaign});
 }
 if(!net||net==='youtube'){
  for(const [m,source] of sources(data,market)){
   if(!fresh(source.date,today))continue;
   for(const v of source.videos){
    if(!v.isNew||!fresh(v.asOf,today)||!(v.sampleCount>=5&&v.outlierRatio>=2&&v.medianAtSameAge>0))continue;
    const match=directory.match(v.creator);
    signal.push({task:'yt:'+v.id,person:match?.id||'yt:'+v.creatorId,name:match?.name||v.creator,market:m,
     type:'video',priority:400+Math.min(v.outlierRatio,300),date:v.asOf,url:'https://www.youtube.com/watch?v='+encodeURIComponent(v.id),v});
   }
   for(const c of source.scout){
    if(!(c.weekRatio>=1.3&&c.weekViews>0))continue;
    const match=directory.match(c.name);
    signal.push({task:'grow:'+c.id+':'+source.date,person:match?.id||'yt:'+c.id,name:match?.name||c.name,market:m,
     type:'growth',priority:200+Math.min(c.weekRatio,10),date:source.date,url:'https://www.youtube.com/channel/'+encodeURIComponent(c.id),c});
   }
  }
 }
 if(['ALL','ES'].includes(market)&&(!net||net==='instagram')&&fresh(data?.instagram?.date,today)){
  for(const i of data.instagram.accounts){
   if(!(i.gain>=100&&i.followers>i.gain))continue;
   const rate=100*i.gain/(i.followers-i.gain);
   if(rate<1)continue;
   const match=directory.match(i.user);
   signal.push({task:'ig:'+i.user+':'+data.instagram.date,person:match?.id||'ig:'+i.user,name:match?.name||'@'+i.user,
    market:'ES',type:'ig',priority:200+Math.min(rate,15),date:data.instagram.date,i,rate,url:'https://www.instagram.com/'+encodeURIComponent(i.user)+'/'});
  }
 }
 const seen=new Set(),last=shift(today,-6);
 const available=signal.sort((a,b)=>b.priority-a.priority||a.date.localeCompare(b.date)).filter(s=>{
  if(seen.has(s.person)||closed.has(s.task))return false;
  if(s.type!=='due'&&(done.get(s.person)>=last||pending.has(s.person)))return false;
  seen.add(s.person);return true;
 });
 return {main:available.slice(0,5),all:available,scheduled:[...pending.values()].filter(e=>e.due>today).sort((a,b)=>a.due.localeCompare(b.due))};
}

// Campaign metrics are cumulative per participant, never a sum of repeated snapshots.
export function campaignStats(events,id){
 const entries=events.filter(e=>e.campaign===id),people=new Map();
 for(const e of entries){
  if(!e.person)continue;
  const r=people.get(e.person)||{id:e.person,name:e.name,market:e.market,steps:new Set(),date:e.date,links:new Set(),status:'join'};
  r.steps.add(e.kind);r.date=e.date;
  if(e.kind==='published'&&e.url)r.links.add(e.url);
  if(['sent','delivered','reply','accepted','declined','published'].includes(e.kind))r.status=e.kind;
  if(e.due)r.due=e.due;
  else if(['reply','declined','published','done'].includes(e.kind))r.due='';
  if(e.kind==='metrics'||e.kind==='published')for(const k of ['views','clicks','conversions'])if(Number.isFinite(e[k]))r[k]=e[k];
  people.set(e.person,r);
 }
 const rows=[...people.values()],out={rows,total:rows.length};
 for(const k of ['sent','delivered','reply','accepted','declined','published'])out[k]=rows.filter(r=>r.steps.has(k)).length;
 out.waiting=rows.filter(r=>['sent','delivered','accepted'].includes(r.status)).length;
 for(const k of ['views','clicks','conversions']){
  const valid=rows.filter(r=>Number.isFinite(r[k]));
  out[k]=valid.length?valid.reduce((sum,r)=>sum+r[k],0):null;
  out[k+'N']=valid.length;
 }
 return out;
}
export function matches(project,p,posts){
 const terms=project.keywords?.split(',').map(t=>t.trim().toLowerCase()).filter(x=>x.length>2)||[];
 if(!terms.length)return [];
 const seen=new Set(p.links);
 return posts.filter(v=>{
  if(!v.url||seen.has(v.url)||v.date<project.start||v.date>project.end)return false;
  const t=(v.title+' '+v.url).toLowerCase();
  if(!terms.some(s=>t.includes(s)))return false;
  seen.add(v.url);return true;
 });
}
