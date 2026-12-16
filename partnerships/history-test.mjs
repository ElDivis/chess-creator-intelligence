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
const data=crypto.randomBytes(1024);
const meta={version:1,salt,verifier:sha('fixture'),sha256:sha(data),size:data.length};
store.set('cci:partnerships:v1:'+meta.sha256,data);
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(compose(meta,admin.seat)).toString('base64'));
const origin='https://chess-creator-intelligence.pages.dev';
function call(path,opts){
 return worker.fetch(new Request(origin+path,{...opts,headers:{...opts.headers,Origin:origin,'Content-Length':String(opts.body.byteLength||Buffer.byteLength(opts.body))}}),env);
}
const login=async c=>(await personal(c,salt,call))?.access;
assert(!(await login(admin.code.slice(0,-2)+'!!'.replaceAll('!','z')===admin.code?admin.code.slice(0,-2)+'aa':admin.code.slice(0,-2)+'zz')));
const root=await login(admin.code);
const editor=await login(await root.issue('Editor','editor','ES'));
const viewer=await login(await root.issue('Viewer','viewer','ALL'));
assert.equal((await root.request('members')).list.length,2);
assert.equal((await viewer.list()).length,0);
const e={market:'ES',kind:'contact',person:'profile1',date:'2026-12-16',note:'private fixture',name:'A'};
await assert.rejects(viewer.request('activity',{add:e}),/403/);
await assert.rejects(editor.request('members',{}),/403/);
await editor.request('activity',{add:{...e,actor:'not valid'}});
await root.request('activity',{add:{...e,market:'EN'}});
await assert.rejects(editor.request('activity',{add:{...e,market:'EN'}}),/400/);
assert.equal((await editor.list()).length,1);
assert.equal((await viewer.list()).length,2);
assert.equal((await editor.list())[0].actor,'Editor');
assert(![...store.values()].some(x=>String(x).includes('private fixture')));
await root.request('members',{revoke:editor.actor.id});
await assert.rejects(editor.list(),/401/);
console.log('Member issuance, access roles, scopes, attribution, encrypted history and revocation passed.');
