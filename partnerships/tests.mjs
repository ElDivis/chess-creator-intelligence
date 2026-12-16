import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import compose from './bundle.cjs';
import {createModel} from './model.js';
const origin='https://chess-creator-intelligence.pages.dev';
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=crypto.randomBytes(32), data=crypto.randomBytes(105);
const manifest={version:1,salt:'ab'.repeat(16),sha256:sha256(data),verifier:sha256(proof),size:data.length};
const source=compose(manifest);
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
assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
assert.equal((await run('/partnerships/manifest.json')).status,404);
assert.equal((await run(open)).status,405);
assert.equal((await run(open,proof,{},'https://preview.example')).status,404);
assert.equal((await run(open,proof,{'Origin':'https://example.invalid'})).status,403);
assert.equal((await run(open,proof)).status,503);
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
M.filters('2026-01','ALL','');
assert.equal(M.rows().length,2);assert.equal(M.candidates(a,'growth','youtube').length,0);
console.log('Partnerships · access, isolation, publication, market rules and report export OK');
