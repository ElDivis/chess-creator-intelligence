import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {personal,provision} from './keys.js';
import compose from './bundle.cjs';
const store=new Map();
const env={TIKTOK_STORE:{
 async put(k,v){store.set(k,v)},
 async get(k,type){if(Array.isArray(k))return new Map(await Promise.all(k.map(async id=>[id,await this.get(id,type)])));
 const v=store.get(k);return type==='json'&&v?JSON.parse(v):v??null},
 async list({prefix}){return {keys:[...store.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}
},TIKTOK_ENCRYPTION_KEY:crypto.randomBytes(32).toString('base64')};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const raw=crypto.randomBytes(32),salt='11'.repeat(16);
const admin=await provision(raw,salt,'Owner','owner','ALL');
import http from 'node:http';
import zlib from 'node:zlib';
const db=JSON.parse(fs.readFileSync(0,'utf8'));
const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',raw,iv);
cipher.setAAD(Buffer.from('CCI/partnerships/1'));
const data=Buffer.concat([iv,cipher.update(zlib.gzipSync(Buffer.from(JSON.stringify(db)))),cipher.final(),cipher.getAuthTag()]);
const meta={version:1,salt,verifier:sha('fixture'),sha256:sha(data),size:data.length};
store.set('cci:partnerships:v1:'+meta.sha256,data);
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(compose(meta,admin.seat)).toString('base64'));
const origin='https://chess-creator-intelligence.pages.dev';
const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
const videos=db.months['2026-11'].rows.map((o,i)=>({id:'i'+i,creatorId:'c'+i,creator:o.channel,format:'brief',title:'Chess tactics',publishedAt:date,asOf:date,viewsLifetime:123456,sampleCount:17,medianAtSameAge:10288,outlierRatio:12-i,signal:'breakout',isNew:true}));
const signals={version:2,markets:{ES:{date,videos,scout:[{id:'c0',name:videos[0].creator,weekViews:120934,weekRatio:1.9,subscribers:8491}],external:[]}}};
env.ASSETS={fetch:async r=>{
 const path=new URL(r.url).pathname.slice(1)||'';
 const asset=path.endsWith('/')?path+'index.html':path;
 if(asset.endsWith('signals.json'))return Response.json(signals);
 return new Response(fs.readFileSync(asset,'utf8').replace('PUBLIC_SALT',salt),{headers:{'Content-Type':asset.endsWith('.html')?'text/html':asset.endsWith('.css')?'text/css':'application/javascript'}});
}};
const server=http.createServer(async(req,res)=>{
 try{
 if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return}
 const parts=[];for await(const p of req)parts.push(p);
 const r=await worker.fetch(new Request(origin+req.url,{method:req.method,body:parts.length?Buffer.concat(parts):undefined,headers:{...req.headers,origin}}),env);
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(500);res.end()}
});
server.listen(0,'127.0.0.1',()=>console.log(JSON.stringify([server.address().port,admin.code])));
