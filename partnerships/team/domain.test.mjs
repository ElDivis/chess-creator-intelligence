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
 assert.equal(sent,0)
 await run(env,today)
 assert.equal(notices.length,sent)
 assert.equal(prompts.length,4)
 assert.equal(events.filter(e=>e.type==='snapshot').length,1)
 console.log('Team · priorities, campaigns, cohorts, imports and mocked job integrations OK')
}finally{
 globalThis.fetch=original
 rmSync(dir,{recursive:true,force:true})
}
import {campaignCSV,pipeline,identityIssues,languageHint} from './domain.js'
import {plan,outcomes} from './reports.js'
import {inspectExport,archiveIndex} from './sideqik.js'
import {sealUpdate,openUpdates,attachUpdates} from '../updates.js'
{
 const rows=[{id,name:'=formula',source:'Sideqik',at:today,posts:[post(20,40),post(21,50),post(22,70),post(23,60)]
  .map((x,i)=>({...x,title:'Una partida de ajedrez '+i}))}]
 const events=[campaign,{type:'member',stage:'accepted',day:today,id,cid},{type:'commitment',id,cid,due:shift(today,-1)}]
 const s=project(rows,events,today),p=s.people.get(id),c=s.campaigns.get(cid)
 assert(languageHint(p)?.code==='ES')
 assert.equal(identityIssues([p,{...p,id:'other:1'}]).size,2)
 assert.equal(pipeline(c,s)[0].late,true)
 const backfill=project(rows,[...events,{type:'member',stage:'received',id,cid,day:shift(today,-1)}],today)
 assert.equal(funnel(backfill.campaigns.get(cid)).accepted,1)
 assert.equal(funnel(backfill.campaigns.get(cid)).received,1)
 assert(campaignCSV(c,s,'ES').includes("'=formula"))
 const trial=plan(p,'2026-11',today,3)
 assert(validEvent(trial,today)&&trial.baseline===55)
 assert(!validEvent({...trial,idea:6},today))
 assert(!plan(p,'2026-12',today))
 rows[0].posts.push(post(-1,115),post(-2,110),post(-3,95),post(-4,1),{...post(-5,5),account:'different'})
 const future=project(rows,[...events,trial],shift(today,31)).people.get(id)
 assert.equal(outcomes(future,shift(today,2))[0].score,null)
 assert.equal(outcomes(future,shift(today,31))[0].change,100)
}
{
 const base={months:{'2026-09':{rows:[{n:'Demo',market:'OT',ps:[[1,'user0','youtube']]}]}}}
 const index=archiveIndex(base)
 const head='Name,Username,Network,Timestamp,URL,Post Type,Video views,Text\n'
 const sample='Demo,user0,youtube,2026-11-03,https://example.test/1,video,120,Chess\n'
 const check=s=>inspectExport(new File([head+s],'test.csv'),index,today)
 const data=await check(sample+sample.replace('user0','unknown').replace('/1','/2'))
 assert.equal(data.month,'2026-11')
 assert.equal(data.kept,1)
 assert.equal(data.skipped.length,1)
 assert(!data.existing)
 await assert.rejects(check(sample+sample),{code:'duplicate'})
 await assert.rejects(check(sample.replace('2026','2029')),{code:'date'})
 await assert.rejects(check(sample.replace('https://','javascript:')),{code:'url'})
 await assert.rejects(check(sample+sample.replace('-11-','-09-')),{code:'month'})
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const bytes=Buffer.from(await sealUpdate(key,'edition',data.month,data.record),'base64')
 const response=new Response(null,{headers:{'X-Archive-Id':'edition','X-Update-Layout':JSON.stringify([[data.month,bytes.length]])}})
 const packed=new Uint8Array([1,2,...bytes])
 const {original,updates}=await openUpdates(response,packed.buffer,key)
 assert.equal(original.byteLength,2)
 updates.set('regions',[['Demo','FR']])
 attachUpdates(base,updates)
 assert.equal(base.months[data.month].rows[0].market,'FR')
 assert.equal(base.months['2026-09'].rows[0].market,'FR')
 packed[3]^=1
 await assert.rejects(openUpdates(response,packed.buffer,key))
 console.log('Team · identity, campaign deadlines, experiment windows, imports and authenticated archive updates OK')
}
