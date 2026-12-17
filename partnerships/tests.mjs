import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import compose from './bundle.cjs';
import {createModel} from './model.js';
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
