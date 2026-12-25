import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import compose from './bundle.cjs';
import {createModel} from './model.js';
import './video.test.mjs';
import './learning.test.mjs';
const origin='https://chess-creator-intelligence.pages.dev';
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=crypto.randomBytes(32), data=crypto.randomBytes(105);
const manifest={version:1,salt:'ab'.repeat(16),sha256:sha256(data),verifier:sha256(proof),size:data.length};
const supplement=crypto.randomBytes(96);
const source=compose(manifest,{edition:manifest.sha256,sealed:supplement.toString('base64')});
assert(!compose(manifest,{edition:'other',sealed:supplement.toString('base64')}).includes(supplement.toString('base64')));
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const store=new Map();
const env={TIKTOK_ADMIN_KEY:crypto.randomBytes(24).toString('hex'),
 TIKTOK_STORE:{async get(key){return store.get(key)},async put(k,b){store.set(k,b)}},
 ASSETS:{fetch:async r=>new Response('asset')}};
const run=(path,body,headers={},host=origin)=>worker.fetch(new Request(host+path,{
 method:body?'POST':'GET',body,headers:{'Origin':origin,'Content-Type':'application/octet-stream',
 ...(body?{'Content-Length':String(body.length)}:{}),...headers}}),env);
const open='/api/partnerships/open',install='/api/partnerships/install';
const admin={Authorization:'Bearer '+env.TIKTOK_ADMIN_KEY,'X-Release':manifest.sha256};
for(const url of ['/','/partnerships-radar.html','/reports.html']){
 assert.equal(await (await run(url)).text(),'asset');
}
assert.equal((await run('/api/tiktok/health')).status,200);
const page=await run('/partnerships/');
assert.equal((await run('/partnerships/language.js')).status,200);
assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
assert.match(page.headers.get('Content-Security-Policy'),/media-src blob:/);
for(const name of ['video.js','video-analysis.js','facefinder.bin'])assert.equal((await run('/partnerships/'+name)).status,200);
assert.equal((await run('/partnerships/team/video-test.webm')).status,404);
assert.equal((await run('/partnerships/manifest.json')).status,404);
assert.equal((await run(open)).status,405);
assert.equal((await run(open,proof,{},'https://preview.example')).status,404);
assert.equal((await run(open,proof,{'Origin':'https://example.invalid'})).status,403);
assert.equal((await run(open,proof)).status,503);
const preview={'X-Workspace-Demo':'1'};
assert.equal((await run(open,crypto.randomBytes(32),preview)).status,401);
const fake=await run(open,proof,preview);
assert.equal(fake.status,200);
assert.equal(fake.headers.get('Content-Type'),'application/json');
const sample=await fake.json();
assert.deepEqual(Object.keys(sample),['names']);
assert.equal(sample.names.length,9);
assert.equal((await run('/partnerships/demo/')).status,200);
assert.equal((await run('/partnerships/demo/manifest.json')).status,404);
assert.equal((await run('/api/partnerships/team',Buffer.from('{}'),{...preview,'Content-Type':'application/json'})).status,503);
assert.equal((await run(install,data)).status,403);
assert.equal((await run(install,Buffer.alloc(105),admin)).status,400);
assert.equal(store.size,0);
assert.equal((await run(install,data,admin)).status,202);
assert.equal((await run(install,data,admin)).status,200);
for(const attempt of [Buffer.alloc(32),Buffer.from('abc')]){
 const res=await run(open,attempt);assert.equal(res.status,401);assert.equal(await res.text(),'');
}
const res=await run(open,proof);
assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/no-store/);
assert.deepEqual(Buffer.from(await res.arrayBuffer()),data);
const extras={'X-Report-Ideas':'1'};
assert.equal((await run(open,crypto.randomBytes(32),extras)).status,401);
const combined=await run(open,proof,extras);
assert.equal(combined.headers.get('X-Edition-Bytes'),String(data.length));
assert.deepEqual(Buffer.from(await combined.arrayBuffer()),Buffer.concat([data,supplement]));
const js=readFileSync('partnerships/app.js','utf8');
assert(!/localStorage|sessionStorage|document.cookie|indexedDB/.test(js));
const row=(market,k=1)=>({market,n:market,ps:Array.from({length:10},(_,i)=>
 [0,'<test>','youtube',1765000000,'https://example.org/'+i,'Vídeo',k*(i===0?100:10),5,null,null,null,null,'<script>'])});
const M=createModel({version:1,topics:['Pruebas'],months:{'2025-12':{rows:[row('ES')]},'2026-01':{rows:[row('ES',2),row('EN')]}}});
const a=M.rows();
assert.equal(a.length,1);assert.equal(M.detect(a)[0].ratio,10);
assert.equal(M.agenda(a)[0].v.chosen.change,100);assert.equal(M.candidates(a,'growth','youtube')[0].score,100);
assert(!M.monthlyReport(a[0]).includes('<script>'));
assert(M.monthlyReport(a[0],true).includes('Measured videos'));
assert.equal(M.monthLabel('2026-11',true),'November 2026');
assert.equal(M.metric(12345.6,true),'12,345.6');
assert.equal(M.matchLabel('Mismo nombre y cuenta de YouTube en otro mes · Programa FR / Etiqueta ES',true),'Same name and YouTube account in another month · Programa FR / ES tag');
assert.equal(M.matchLabel('Programa IT',false),'Programa IT');
assert.equal(M.formatLabel('Historia · imagen',true),'Photo story');
assert.match(M.draftText(M.agenda(a)[0],true),/January 2026/);
assert.match(M.reason(M.agenda(a)[0].v,true),/Best result/);
const personal=createModel({version:1,topics:['Pruebas'],months:{'2025-12':{rows:[row('ES')]},'2026-01':{rows:[row('ES')]}},
 editorial:{month:'2026-01',rows:[['ES','Idea privada <b>','Sample idea']]}});
assert(personal.monthlyReport(personal.rows()[0]).includes('Idea privada &lt;b&gt;'));
assert(personal.monthlyReport(personal.rows()[0],true).includes('Sample idea'));
personal.filters('2025-12','ES','');
assert(!personal.monthlyReport(personal.rows()[0]).includes('Idea privada'));
M.filters('2026-01','ALL','');
assert.equal(M.rows().length,2);assert.equal(M.candidates(a,'growth','youtube').length,0);
console.log('Partnerships · access, isolation, publication, market rules and report export OK');

// Outreach uses creator-level comparisons, never absolute reach across accounts.
{
 const clip=(id,i,views,title,net='instagram',format='Reel')=>[8,id,net,1780400000+i,
  'https://example.test/'+id+'/'+i,format,views,2,null,null,null,null,title]
 const account=(id,mult=2,size=1,market='ES',k=5,net='instagram',format='Reel')=>({n:id,market,
  ps:Array.from({length:k},(_,i)=>clip(id,i,size*100*(i<2?mult:1),i<2?'Would you play this?':'Quiet move',net,format))})
 const hero=account('alpha',40,10,'ES',11)
 hero.ps[0][12]='My opponent forgot the clock. Would you tell them?'
 const large=account('large',.5,1000,'ES',80)
 const peers=[large,account('small',2),account('medium',3,20)]
 const outsider=account('other',20,3,'FR')
 const decoy=account('other-channel',20,2,'ES',6,'youtube')
 const different=account('other-format',20,2,'ES',6,'instagram','Story')
 const alias=account('alias-name',20,1)
 alias.ps.forEach(p=>p[1]='alpha')
 const data={version:1,topics:Array(9).fill('Chess'),months:{
  '2026-03':{rows:[account('expired')]},
  '2026-04':{rows:[peers[1]]},
  '2026-05':{rows:[peers[2]]},
  '2026-06':{rows:[hero,large,outsider,decoy,different,alias]},
  '2026-07':{rows:[account('future')]}
 },editorial:{month:'2026-06',rows:[['alpha','Nota interna','Internal note']]}}
 const m=createModel(data)
 m.filters('2026-06','ES','instagram')
 const v=m.insight(m.rows()[0])
 const lead=m.outreach.describe(v)
 assert.equal(lead.code,'courtesy')
 assert.equal(lead.signal.tag,'question')
 assert.deepEqual([lead.signal.n,lead.signal.up,lead.signal.count,lead.signal.ratio],[3,2,6,2])
 assert(lead.signal.supported)
 // One viral post must not hide an otherwise poor fit with a peer trend.
 const counter=account('counter',.5,1,'ES',11)
 counter.ps[0][12]='Forgot the clock. Would you tell them?'
 counter.ps[0][6]=5000
 counter.ps[2][12]='What would you play?'
 counter.ps[2][6]=50
 const divergent=createModel({...data,months:{'2026-06':{rows:[counter,...peers]}}})
 const contrarian=divergent.outreach.describe(divergent.insight(divergent.rows()[0]),true)
 assert(contrarian.signal.conflict&&contrarian.signal.personal.ratio===.5)
 assert(contrarian.personalText.includes('below')&&contrarian.metricPlan.includes('without'))
 assert(!contrarian.draft.includes('below')&&!contrarian.draft.includes('caption'))
 assert.equal(lead.editorial,'Nota interna')
 assert.equal(new Set([0,1,2].map(i=>m.draftText({v},false,i))).size,3)
 for(const en of [true,false])for(const i of [0,1,2]){
  const msg=m.draftText({v},en,i)
  assert(!/example\.test|Nota interna|Internal note|medium|other-channel|alias-name|undefined|NaN/.test(msg))
  assert.equal(m.outreach.describe(v,en,i).post[1],'alpha')
 }
 m.filters('2026-06','ALL','instagram')
 assert(m.outreach.describe(v).market.off)
 assert.equal(m.outreach.overview(m.agenda(m.rows())),null)
 m.filters('2026-06','ES','instagram')
 assert.equal(m.outreach.describe(v).signal.n,3)
 const scarce=createModel({...data,months:{'2026-06':{rows:[hero,peers[0],peers[1],decoy,outsider,different]}}})
 assert.equal(scarce.outreach.describe(scarce.insight(scarce.rows()[0])).signal,undefined)
 const quiz=account('quiz',1,1,'ES',6)
 quiz.ps.forEach((p,i)=>{p[12]=i<3?'¿Cuál es tu nivel?':'A game';p[6]=i<3?220:80})
 const live=account('stream',1,1,'ES',5,'twitch','Directo')
 live.ps.forEach((p,i)=>{p[6]=null;p[9]=100+i;p[0]=-2})
 const single=createModel({...data,months:{'2026-06':{rows:[quiz,live]}}})
 const [q,l]=single.rows().map(o=>single.outreach.describe(single.insight(o),true))
 assert(q.code==='identity'&&q.claim.includes('220')&&q.claim.includes('80'))
 assert(l.metricPlan.includes('average viewers')&&!l.metricPlan.includes('views at'))
 console.log('Outreach · evidence by creator, scope, market window, small samples, languages and streams OK')
}

// A gap in a monthly report is not a zero and does not expand the year.
{
 const gaps=createModel({version:1,topics:['Pruebas'],months:{
  '2024-06':{rows:[row('ES')]},'2025-07':{rows:[row('ES')]},'2025-09':{rows:[row('ES',3)]}
 }});
 assert.deepEqual(gaps.months(),['2024-06','2025-07','2025-09']);
 for(const series of [gaps.timeline(),gaps.timeline(gaps.rows()[0])]){
   assert.equal(series.length,12);
   assert.equal(series[0].k,'2024-10');
   assert.deepEqual(series.slice(-3).map(x=>[x.k,x.views]),[['2025-07',190],['2025-08',null],['2025-09',570]]);
   assert.equal(series.at(-2).creators,null);
 }
 assert.equal(gaps.insight(gaps.rows()[0]).then.missing,true);
}

// Pinned history uses the same authenticated update stream as personal uploads.
{
 const {openUpdates,sealUpdate,attachUpdates}=await import('./updates.js');
 const key=await crypto.webcrypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const seal=async(slot,source)=>Buffer.from(await sealUpdate(key,manifest.sha256,slot,{rows:[],source}),'base64');
 const slots=['2025-01','2025-02','2025-03'];
 const parts=await Promise.all(slots.map(k=>seal(k,k)));
 const packed=Buffer.concat(parts);
 const history={version:1,edition:manifest.sha256,sha256:sha256(packed),size:packed.length,parts:1,
  layout:slots.map((k,i)=>[k,parts[i].length])};
 for(const changes of [{edition:'f'.repeat(64)},{size:packed.length+1},{layout:[['regions',packed.length]]},
                        {layout:[[slots[0],60],[slots[0],packed.length-60]]}]){
   assert.throws(()=>compose(manifest,null,null,{...history,...changes}));
 }
 const src=compose(manifest,{edition:manifest.sha256,sealed:supplement.toString('base64')},null,history);
 assert(!src.includes(packed.toString('base64')));
 const {default:withHistory}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const add='cci:reports:additions:1:'+manifest.sha256+':';
 const releases={...admin,'X-Release':history.sha256};
 const call=(path,body,headers)=>withHistory.fetch(new Request(origin+path,{
  method:'POST',body,headers:{Origin:origin,'Content-Type':'application/octet-stream',
   'Content-Length':String(body.length),...headers}}),env);
 env.TIKTOK_STORE.list=async({prefix})=>({list_complete:true,keys:[...store.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))});
 const read=async()=>{
  const result=await call(open,proof,{...extras,'X-Report-Updates':'1'});
  assert.equal(result.status,200);
  assert.equal(result.headers.get('X-Archive-Id'),manifest.sha256);
  const bytes=await result.arrayBuffer();
  const {original,updates}=await openUpdates(result,bytes,key);
  assert.deepEqual(Buffer.from(original),Buffer.concat([data,supplement]));
  return updates;
 };
 assert.equal((await read()).size,0);
 assert.equal((await call(install,packed,{'X-Release':history.sha256})).status,403);
 assert.equal((await call(install,packed,{...admin,'X-Release':'x'})).status,409);
 assert.equal((await call(install,Buffer.alloc(0),releases)).status,428);
 assert.equal((await call(install,Buffer.alloc(packed.length),releases)).status,400);
 assert.equal((await call(install,packed,releases)).status,202);
 assert.equal(await (await call(install,Buffer.alloc(0),releases)).text(),history.sha256);
 assert.equal((await call(open,crypto.randomBytes(32),{'X-Report-Updates':'1'})).status,401);
 assert.deepEqual(Buffer.from(await (await call(open,proof,{})).arrayBuffer()),data);
 assert.deepEqual([...(await read()).keys()],slots);
 store.set(add+slots[1],Uint8Array.from(await seal(slots[1],'owner')).buffer);
 const updates=await read(), result={months:{[slots[0]]:{source:'base',rows:[]}}};
 assert.equal(updates.size,3);
 attachUpdates(result,updates);
 assert.deepEqual(slots.map(k=>result.months[k].source),['base','owner',slots[2]]);
 console.log('Encrypted history · edition pin, owner precedence, calendar gaps and authenticated readback OK');
}
