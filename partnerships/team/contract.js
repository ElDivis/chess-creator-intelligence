// Shared by the Pages Worker, the browser and the private batch runner.
export const kinds = ['contact','conversation','proposal','joined','chessTV','bot','event','collaboration','recommendation','reactivation']
export const goals = ['reach','engagement','live','growth']
export const stages = ['selected','contacted','received','responded','accepted','published','declined']
export const platforms = ['youtube','instagram','twitch','tiktok','kick','facebook','twitter','blog','other']
export const dateOK = d => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) &&
 Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d
export function webURL(s) {
 try {
  const u = new URL(s)
  return u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 2048
 } catch { return false }
}
export function validEvent(e, today) {
 const str = (v, max=200, min=0) => typeof v==='string' && v.length<=max && v.trim().length>=min
 const id = s => str(s,180,1) && /^[\w.-]+:[^\s]+$/u.test(s)
 const num = n => Number.isSafeInteger(n) && n>=0
 const metric = n => n==null || (Number.isFinite(n) && n>=0 && n<=Number.MAX_SAFE_INTEGER)
 const past = d => dateOK(d) && d<=today
 const list = (a,fn,max=100) => Array.isArray(a) && a.length<=max && a.every(x=>fn(x))
 const fields=(v,keys)=>typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k))
 const postFields='day net account format url title views interactions avg startedAt'.split(' ')
 const rowFields='id name source at posts month subs base since context prospect complete'.split(' ')
 const post = p => p && fields(p,postFields) && past(p.day) && (p.url===''||webURL(p.url)) && str(p.title,600) &&
   (p.startedAt===undefined || num(p.startedAt)&&Math.floor(p.startedAt/86400)===Date.parse(p.day)/86400000) &&
   str(p.format,80,1) && platforms.includes(p.net) && str(p.account,180,1) &&
   [p.views,p.interactions,p.avg].every(metric)
 const observation = x => x && fields(x,rowFields) && id(x.id) && str(x.name,180,1) && past(x.at) &&
   [x.complete,x.prospect].every(v=>v===undefined||typeof v==='boolean') &&
   (x.month===undefined||str(x.month,7)&&dateOK(x.month+'-01')) &&
   ['Sideqik','YouTube','Twitch'].includes(x.source) && [x.subs,x.base].every(metric) &&
   (!x.since || past(x.since) && x.since<x.at) && (!x.context || str(x.context)) &&
   list(x.posts,p=>post(p)&&p.day<=x.at,10000)
 if(!e || typeof e!=='object'||!allowedKeys(e))return false
 switch(e.type){
  case 'profile': return (e.program===undefined||['unknown','active','inactive'].includes(e.program))&&id(e.id)&&str(e.name,180,1)&&str(e.owner)&&str(e.interests,1200)&&
    (e.next===''||dateOK(e.next))&&str(e.action,500)&&list(e.aliases,id,60)&&!e.aliases.includes(e.id)
  case 'log': return id(e.id)&&kinds.includes(e.kind)&&past(e.day)&&str(e.note,4000)
  case 'snooze': return id(e.id)&&dateOK(e.until)&&e.until>today
  case 'campaign': return id(e.cid)&&str(e.name,150,1)&&goals.includes(e.goal)&&
    dateOK(e.start)&&dateOK(e.end)&&e.start<=e.end&&str(e.terms,600)&&
    (e.link===''||webURL(e.link))&&e.nets?.length>0&&list(e.nets,n=>platforms.includes(n))
  case 'selection': return id(e.cid)&&past(e.day)&&e.ids?.length>0&&list(e.ids,id,500)&&new Set(e.ids).size===e.ids.length
  case 'member': return id(e.cid)&&id(e.id)&&stages.includes(e.stage)&&past(e.day)
  case 'commitment': return id(e.cid)&&id(e.id)&&(e.due===''||dateOK(e.due))
  case 'trial': return id(e.id)&&past(e.day)&&dateOK(e.month+'-01')&&e.month<e.day.slice(0,7)&&
    str(e.account,180,1)&&str(e.format,80,1)&&platforms.includes(e.net)&&num(e.idea)&&e.idea<=5&&
    metric(e.baseline)&&e.baseline>0&&num(e.n)&&e.n>=3&&['es','en'].includes(e.lang)
  case 'review': return id(e.cid)&&id(e.id)&&webURL(e.url)&&typeof e.accept==='boolean'&&
    metric(e.views)&&past(e.day)
  case 'assessment': return id(e.cid)&&id(e.id)&&webURL(e.url)&&['likely','uncertain','unlikely'].includes(e.relevance)
  case 'metrics': return id(e.cid)&&id(e.id)&&num(e.registrations)&&num(e.conversions)
  case 'snapshot': return (!e.batch||/^[a-f0-9]{64}$/.test(e.batch))&&e.rows?.length>0 && list(e.rows,observation,500)
  case 'advice': return id(e.id)&&dateOK(e.month+'-01')&&str(e.body,8000,1)
  default: return false
 }
}

// Reject unrecognised event properties at the boundary, including client-injected
// state and audit fields. Only a verified employee can set a CRM field.
export function allowedKeys(event) {
 const schema={
  profile:'id name owner next action interests aliases program',
  commitment:'cid id due',
  trial:'id day month account net format idea baseline n lang',
  log:'id day kind note',
  snooze:'id until',
  campaign:'cid name start end goal nets terms link',
  selection:'cid ids day',
  member:'cid id stage day',
  review:'cid id url views day accept',
  metrics:'cid id registrations conversions',
  snapshot:'rows batch',
  advice:'id month body',
  assessment:'id cid url relevance'
 }
 if(!event||typeof event.type!=='string'||!Object.hasOwn(schema,event.type))return false
 const fields=new Set(['type',...schema[event.type].split(' ')])
 return Object.keys(event).every(k=>fields.has(k))
}
