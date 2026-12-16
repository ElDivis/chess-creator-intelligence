// Only repositories' tracked public counters go in this feed. Never read sealed/.
const fs=require('node:fs'),zlib=require('node:zlib')
const snapshots=dir=>fs.existsSync(dir)?fs.readdirSync(dir).filter(x=>/^20\d\d-\d\d\.json$/.test(x))
 .sort().slice(-3).flatMap(f=>JSON.parse(fs.readFileSync(dir+'/'+f)).snapshots).sort((a,b)=>a.date.localeCompare(b.date)):[]
function collect(market){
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
 return rows
}
const encode=rows=>zlib.gzipSync(JSON.stringify(rows)).toString('base64')
module.exports={collect,build:()=>({ES:encode(collect('ES')),EN:encode(collect('EN')),empty:encode([])})}
