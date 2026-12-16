import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {validEvent} from './contract.js'
import {project,funnel,priorities,matches,tracking,scouting,shift,recommend} from './domain.js'
import {impact,advisor,digest} from './reports.js'
import {workbook,batches} from './ingest.mjs'
import {run} from './jobs.mjs'
import {discover} from './scout.mjs'
import daily from './feed.cjs'
import {collectDaily} from './daily-scout.mjs'
import {combineArchive} from './archive.js'
for(const market of ['ES','EN']){
 const rows=daily.collect(market)
 if(!rows.length)continue
 const at=rows.map(o=>o.at).sort().at(-1)
 const state=project(rows,[],at)
 const posts=[...state.people.values()].reduce((n,p)=>n+p.posts.length,0)
 assert(state.people.size>0&&posts>0)
 assert(![...state.people.values()].some(p=>p.posts.some(post=>!post.format||!post.day)))
 console.log('Team feed',market,at,state.people.size,'profiles',posts,'posts',priorities(state).length,'signals')
}
const today='2026-12-16',id='sq:1',cid='campaign:2'
const post=(i,views)=>({title:'Final #demo',format:'Reel',day:shift(today,-i),net:'instagram',account:'demo',views,url:'https://example.test/'+i})
const row={id,name:'Sample',source:'Sideqik',at:today,posts:Array.from({length:10},(_,i)=>post(i,i===0?7260:100))}
const p=project([row],[],today)
const archived={months:{'2026-11':{date:today,rows:[{n:'Old',market:'ES',alias:{instagram:'newhandle'},
 ps:[[0,'former','instagram',Date.parse('2026-11-18')/1000,'https://instagram.com/reel/abcd/','Reel',44,-1,null,null,null,null,'demo']]}]}},
 editorial:{month:'2026-11',channels:[['ES','Old','1']],rows:[['Old','Idea del mes','An idea for this month']]}}
const linked=await combineArchive(archived,[{...row,id:'ig:newhandle',name:'Current',source:'Instagram',posts:[]}],'ES',today)
const joinedPerson=project(linked,[],today).people.get('yt:1')
assert.equal(joinedPerson.observations.length,2)
assert.equal(joinedPerson.posts[0].interactions,null)
assert.match(advisor(joinedPerson,project(linked,[],today),'2026-11',true),/An idea for this month/)
assert.match(priorities(p)[0].reason,/72,6/)
assert.match(digest(p,'alert',true),/72.6/)
assert.equal(priorities(project([row],[{type:'snooze',id,until:'2026-12-17'}],today)).length,0)
assert.equal(priorities(project([row],[{type:'log',id,kind:'contact',day:today}],today)).length,0)
assert.equal(priorities(project([{...row,posts:[],source:'YouTube'}],[],today)).length,0)
assert.equal(scouting(project([{...row,prospect:true,source:'YouTube',subs:5000,base:1000,since:'2026-11-16'}],[],today))[0].reasons.length,1)
const campaign={type:'campaign',cid,name:'Demo',goal:'reach',nets:['instagram'],terms:'#demo,@demo',link:'https://example.test/t',start:'2026-12-15',end:today}
const member={type:'member',stage:'accepted',id,day:today,cid}
const review={type:'review',id,cid,accept:true,url:row.posts[0].url,day:today,views:7260}
assert.equal(recommend({...campaign,members:new Map()},p)[0].score,100)
const selection={type:'selection',ids:Array.from({length:120},(_,i)=>'sq:'+i),day:today,cid}
assert(validEvent(selection,today))
assert.equal(funnel(project([row],[campaign,selection],today).campaigns.get(cid)).selected,120)
const pending=project([row],[campaign,member],today).campaigns.get(cid)
assert.equal(funnel(pending).pending,1)
assert.equal(funnel(pending).views,null)
assert.equal(matches(pending.members.get(id),p.people.get(id)).length,2)
assert.equal(new URL(tracking(campaign,id,'ES')).searchParams.get('utm_content'),id)
const confirmed=project([row],[campaign,member,review,review],today).campaigns.get(cid)
assert.equal(funnel(confirmed).views,7260)
assert.equal(funnel(confirmed).published,1)
assert.equal(funnel(confirmed).pending,0)
assert.equal(funnel(confirmed).contacted,0)
assert.equal(funnel(confirmed).received,0)
const delivered=project([row],[campaign,{...member,stage:'contacted',day:shift(today,-1)},
 {...member,stage:'received'},member,review,{...review,url:review.url+'/?utm_source=tracking'}],today).campaigns.get(cid)
assert.equal(funnel(delivered).contacted,1)
assert.equal(funnel(delivered).received,1)
assert.equal(delivered.members.get(id).sentOn,shift(today,-1))
assert.equal(delivered.members.get(id).receivedOn,today)
assert.equal(funnel(delivered).views,7260)
const receivedOnly=funnel(project([row],[campaign,{...member,stage:'received'}],today).campaigns.get(cid))
assert.equal(receivedOnly.responded,0)
assert.equal(receivedOnly.published,0)
const staleRecord=project([{...row,posts:[...row.posts,post(34,9500)]}],[],today)
assert.equal(priorities(staleRecord)[0].url,review.url)
const sessions=[0,1,2].map(i=>({...post(0,null),format:'Directo',net:'twitch',avg:60,startedAt:Date.parse(today)/1000+3600*i}))
const streams=project([{...row,posts:sessions},{...row,posts:[{...sessions[0],avg:75}]}],[],today)
assert.equal(streams.people.get(id).posts.length,3)
assert.equal(priorities(streams)[0].code,'live')
assert.throws(()=>batches([{...row,posts:[{...sessions[0],note:'hidden'}]}],today))
assert(!validEvent({...review,url:'javascript:alert()'},today))
assert(validEvent(campaign,today))
const profile={type:'profile',id,name:'Rename',aliases:['yt:abcdef'],owner:'A',next:'',action:'',interests:''}
const due=project([row],[{...profile,next:today,action:'private detail',interests:'private detail'}],today)
assert.equal(priorities(due)[0].action,'private detail')
assert(!digest(due,'daily').includes('private detail'))
assert.equal(project([row,{...row,id:'yt:abcdef'}],[profile],today).people.size,1)
const log={type:'log',id,kind:'chessTV',day:'2026-11-11'}
const feed=Array.from({length:4},(_,i)=>({...row,id:'sq:'+(i+1),posts:Array.from({length:30},(_,j)=>post(30+j,j<=5?(i?110:150):100))}))
const joined=impact(project([{...row,source:'YouTube',at:log.day,subs:100,posts:[]},{...row,source:'YouTube',at:today,subs:120}],[{...log,kind:'joined'}],today),'2026-11')
assert.equal(Math.round(joined[0].subs),20)
const study=project(feed,[log],today)
const result=impact(study,'2026-11')[0]
assert.equal(result.peers,3)
assert.equal(Math.round(result.delta),40)
assert.equal(impact(project(feed.slice(0,3),[log],today),'2026-11')[0].delta,null)
assert.match(advisor(study.people.get(id),study,'2026-11',true),/Five ideas/)
const dir=mkdtempSync(join(tmpdir(),'team-'))
const original=globalThis.fetch
try{
 const path=join(dir,'2026-12-16.csv')
 const out=join(dir,'scouting.json')
 const scoutSample=async()=>[{...row,source:'YouTube',id:'yt:found',prospect:true}]
 const probe=await collectDaily(out,today,{YOUTUBE_API_KEY:'fake'},scoutSample)
 assert.equal(probe.count,1)
 assert((await collectDaily(out,today,{YOUTUBE_API_KEY:'fake'},scoutSample)).reused)
 const h='Creator ID,Creator,Market,Handle,Platform,Format,Date,Link,Views,Note\n'
 const line='12,Test,ES,name,instagram,Reel,2026-12-10,https://example.org/a,400,secret\n'
 writeFileSync(path,h+line+line)
 assert.throws(()=>workbook(path,'ES',today))
 const sessionLine=line.replace('instagram,Reel','twitch,live')
 writeFileSync(path,h+sessionLine+sessionLine.replace('2026-12-10','2026-12-10T12:15:00Z'))
 const realSessions=workbook(path,'ES',today)
 assert.equal(project([],batches(realSessions,today),today).people.get('sq:12').posts.length,2)
 writeFileSync(path,h+sessionLine+sessionLine)
 assert.throws(()=>workbook(path,'ES',today))
 writeFileSync(path,h+line)
 assert.throws(()=>workbook(path,'EN',today))
 const packets=batches(workbook(path,'ES',today),today)
 const excel=join(dir,'input.xlsx')
 execFileSync('python3',['-c',`import openpyxl,csv,sys
book=openpyxl.Workbook()
for row in csv.reader(open(sys.argv[1])): book.active.append(row)
book.save(sys.argv[2])`,path,excel])
 assert.deepEqual(workbook(excel,'ES',today),packets[0].rows)
 assert.equal(packets.length,1)
 assert(!JSON.stringify(packets).includes('secret'))
 assert.throws(()=>batches([{...row,posts:[post(0,-1)]}],today))
 const events=[],notices=[],prompts=[]
 globalThis.fetch=async(url,init)=>{
  if(url.includes('googleapis.com')){
   if(url.includes('/search?'))return Response.json({items:[{id:{videoId:'1'},snippet:{channelId:'a'}}]})
   if(url.includes('/channels?'))return Response.json({items:[{id:'a',snippet:{title:'sample'},statistics:{subscriberCount:'500'}}]})
   return Response.json({items:[{id:'1',snippet:{title:'chess',publishedAt:today,channelId:'a'},statistics:{viewCount:'100'}}]})
  }
  const b=JSON.parse(init.body)
  if(url.includes('hooks.slack.com')){notices.push(b);return new Response('ok')}
  if(url.includes('ai.example')){prompts.push(b);return Response.json({choices:[{message:{content:'draft'}}]})}
  if(b.op==='feed')return new Response(gzipSync(JSON.stringify([...feed,row])))
  if(b.op==='read')return Response.json({events,more:false})
  if(b.op==='append'){events.push(b.event);return Response.json({event:b.event})}
  throw Error('unexpected network request')
 }
 assert.equal((await discover('ES',today,{YOUTUBE_API_KEY:'fake'}))[0].id,'yt:a')
 const env={TEAM_STATE:dir,TEAM_MARKET:'ES',TEAM_JOB_TOKEN:'fake',SIDEQIK_INBOX:dir,ENABLE_AI:'yes',AI_KEY:'fake',AI_MODEL:'test',AI_ENDPOINT:'https://ai.example',SLACK_WEBHOOK:'https://hooks.slack.com/services/test'}
 await run(env,today)
 assert.equal(notices.length,0)
 assert.equal(prompts.length,4)
 assert(!JSON.stringify(prompts).includes('secret'))
 env.SEND_SLACK='yes'
 await run(env,today)
 const sent=notices.length
 assert(sent>0)
 await run(env,today)
 assert.equal(notices.length,sent)
 assert.equal(prompts.length,4)
 assert.equal(events.filter(e=>e.type==='snapshot').length,1)
 console.log('Team · priorities, campaigns, cohorts, imports and mocked job integrations OK')
}finally{
 globalThis.fetch=original
 rmSync(dir,{recursive:true,force:true})
}
