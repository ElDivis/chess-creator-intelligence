// Only repositories' tracked public counters go in this feed. Never read sealed/.
const fs=require('node:fs'),zlib=require('node:zlib')
const snapshots=dir=>fs.existsSync(dir)?fs.readdirSync(dir).filter(x=>/^20\d\d-\d\d\.json$/.test(x))
 .sort().slice(-3).flatMap(f=>JSON.parse(fs.readFileSync(dir+'/'+f)).snapshots).sort((a,b)=>a.date.localeCompare(b.date)):[]
function collect(market){
 if(!['ES','EN'].includes(market)){
  const file='data/team_scout.json'
  if(!fs.existsSync(file))return []
  return JSON.parse(fs.readFileSync(file)).filter(o=>o.market===market&&o.prospect&&o.source==='YouTube')
 }
 const path=market==='ES'?'data':'markets/en/data'
 const rows=[]
 function add(history,videos,prospect){
  const last=history.at(-1)
  if(!last)return
  const closes=new Map(history.map(s=>[s.date.slice(0,7),s]))
  const days=history.filter((s,i)=>i===history.length-1||new Date(s.date).getUTCDay()===1||i===0||s.date.slice(0,7)!==history[i+1].date.slice(0,7))
  const prior=history.filter(s=>s.date<=new Date(Date.parse(last.date)-28*86400000).toISOString().slice(0,10)).at(-1)
  for(const s of days)for(const c of s.channels){
   if(c.verified===false||!c.title)continue
   const recent=s===last, v=(recent||s===closes.get(s.date.slice(0,7)))&&videos.find(x=>x.date===s.date)
   const clips=prospect?c:v&&v.channels.find(x=>x.id===c.id)
   const base=recent&&prior?.channels.find(x=>x.id===c.id)
   rows.push({id:'yt:'+c.id,name:c.title,source:'YouTube',at:s.date,subs:c.subs,prospect,
    ...(base?{base:base.subs,since:prior.date}:{}),
    ...(recent&&clips&&!prospect&&!clips.partial&&v.date===s.date&&v.publicationWindowDays>=21?{complete:true}:{}),
    posts:v&&clips&&v.date===s.date?clips.videos.map(p=>({day:p.publishedAt.slice(0,10),title:p.title||'',url:'https://www.youtube.com/watch?v='+p.id,
     account:c.id,format:p.kind,net:'youtube',views:p.views,interactions:p.likes!=null&&p.comments!=null?p.likes+p.comments:null})):[]})
  }
 }
 add(snapshots(path+'/youtube_history'),snapshots(path+'/youtube_video_history'),false)
 if(market==='EN'){const scout=snapshots('scout/data/en_history');add(scout,scout,true)}
 if(market==='ES')rows.push(...publicSocial('data'))
 return rows
}
function publicSocial(dir){
 const read=name=>fs.existsSync(dir+'/'+name+'.json')?JSON.parse(fs.readFileSync(dir+'/'+name+'.json')):null
 const out=[],ig=read('instagram_official'),tw=read('twitch_official')
 const title=v=>String(v||'').replace(/\s+/g,' ').trim().slice(0,320)
 if(ig?.capturedAt)for(const p of ig.profiles||[]){
  if(p.benchmark||p.stale||!/^business_discovery(_fallback)?$/.test(p.accessMode))continue
  const account=p.handle.toLowerCase(),items=[...(ig.reels||[]),...(ig.posts||[]).filter(x=>x.metricScope==='public_content_counter')]
  const posts=items.filter(x=>x.handle===p.handle&&x.date<=ig.capturedAt&&!x.benchmark&&x.url).map(x=>({
   account,net:'instagram',format:x.mediaType==='IMAGE'?'Imagen':x.mediaType==='CAROUSEL_ALBUM'?'Carrusel':'Reel',
   title:title(x.caption),day:x.date,url:x.url,views:x.views??null,
   interactions:x.likes!=null&&x.comments!=null?x.likes+x.comments:null
  }))
  out.push({id:'ig:'+account,name:p.name||p.handle,source:'Instagram',at:ig.capturedAt,posts})
 }
 if(tw?.capturedAt)for(const p of tw.users||[]){
  const posts=(tw.clips||[]).filter(x=>x.broadcasterId===p.id&&x.url&&x.createdAt).map(x=>({
   account:p.login,net:'twitch',format:'Clip',title:title(x.title),day:x.createdAt.slice(0,10),url:x.url,views:x.views??null
  }))
  // The live viewer count is an instant observation, not a stream average.
  for(const s of tw.streams||[])if(s.userId===p.id&&s.startedAt)posts.push({
   account:p.login,net:'twitch',format:'live',title:title(s.title),day:s.startedAt.slice(0,10),
   startedAt:Math.floor(Date.parse(s.startedAt)/1000),url:s.url,avg:null
  })
  if(posts.length)out.push({id:'twitch:'+p.id,name:p.name,source:'Twitch',at:tw.capturedAt.slice(0,10),prospect:true,posts})
 }
 return out
}
const encode=rows=>zlib.gzipSync(JSON.stringify(rows)).toString('base64')
module.exports={collect,publicSocial,build:()=>Object.fromEntries(['ES','EN','PT','FR','DE','IT','PL','TR','IN','empty'].map(m=>[m,encode(collect(m))]))}
