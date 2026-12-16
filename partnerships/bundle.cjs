'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(f,'utf8');
function compose(meta,editorial=null){
  assert(meta.version===1&&/^[a-f0-9]{32}$/.test(meta.salt)&&[meta.sha256,meta.verifier].every(x=>/^[a-f0-9]{64}$/.test(x))&&Number.isInteger(meta.size));
  const supplement=editorial?.edition===meta.sha256?editorial.sealed:'';
  assert(typeof supplement==='string'&&supplement.length<=65536&&/^[a-zA-Z0-9+/]*={0,2}$/.test(supplement));
  const oauth=read('tiktok/worker.js');
  assert.equal(oauth.split('export default {').length,2);
  return oauth.replace('export default {','const baseWorker = {')+'\n'+
    'const {handle:teamApi,checkSetup:checkTeamSetup}=(()=>{const dailyFeed='+JSON.stringify(require('./team/feed.cjs').build())+';\n'+
    read('partnerships/team/contract.js').replace(/^export /gm,'')+'\n'+
    read('partnerships/team/server.js')+'\nreturn {handle,checkSetup}})()\n'+
    read('partnerships/gate.js').replace('/*SEALED_MANIFEST*/null',JSON.stringify(meta))
      .replace('/*SEALED_EDITORIAL*/""',JSON.stringify(supplement));
}
if(require.main===module){
  const meta=JSON.parse(read('sealed/manifest.json'));
  const hash=crypto.createHash('sha256');
  for(let i=0;i<meta.parts;i++)hash.update(fs.readFileSync('sealed/part-'+String(i).padStart(3,'0')+'.bin'));
  assert.equal(hash.digest('hex'),meta.sha256);
  fs.mkdirSync('site/partnerships',{recursive:true});
  // Explicit allowlist. Neither the workbook nor its ciphertext is a static asset.
  for(const name of ['app.js','app.css','model.js','index.html','access.js']){
    fs.writeFileSync('site/partnerships/'+name,read('partnerships/'+name).replace('PUBLIC_SALT',meta.salt));
  }
  fs.mkdirSync('site/partnerships/team',{recursive:true});
  for(const name of ['index.html','desk.css','desk.js','contract.js','domain.js','reports.js','client.js']){
    fs.copyFileSync('partnerships/team/'+name,'site/partnerships/team/'+name);
  }
  require('node:child_process').execFileSync(process.execPath,['partnerships/team/offline.mjs','--web']);
  const editorial=fs.existsSync('sealed/editorial.json')?JSON.parse(read('sealed/editorial.json')):null;
  fs.writeFileSync('site/_worker.js',compose(meta,editorial));
}
module.exports=compose;
