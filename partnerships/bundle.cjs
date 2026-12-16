'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(f,'utf8');
function compose(meta,owner=null){
  assert(meta.version===1&&/^[a-f0-9]{32}$/.test(meta.salt)&&[meta.sha256,meta.verifier].every(x=>/^[a-f0-9]{64}$/.test(x))&&Number.isInteger(meta.size));
  const oauth=read('tiktok/worker.js');
  assert.equal(oauth.split('export default {').length,2);
  return oauth.replace('export default {','const baseWorker = {')+'\n'+
    read('partnerships/ledger.js').replace('/*PRIVATE_OWNER*/null',JSON.stringify(owner))+'\n'+read('partnerships/gate.js').replace('/*SEALED_MANIFEST*/null',JSON.stringify(meta));
}
if(require.main===module){
  const meta=JSON.parse(read('sealed/manifest.json'));
  const hash=crypto.createHash('sha256');
  for(let i=0;i<meta.parts;i++)hash.update(fs.readFileSync('sealed/part-'+String(i).padStart(3,'0')+'.bin'));
  assert.equal(hash.digest('hex'),meta.sha256);
  fs.mkdirSync('site/partnerships',{recursive:true});
  // Explicit allowlist. Neither the workbook nor its ciphertext is a static asset.
  for(const name of ['app.js','app.css','model.js','index.html','keys.js','ops.js','office.js','language.js']){
    fs.writeFileSync('site/partnerships/'+name,read('partnerships/'+name).replace('PUBLIC_SALT',meta.salt));
  }
  const owner=JSON.parse(read('sealed/owner.json'));
  assert(owner.edition===meta.salt && owner.role==='owner');
  fs.writeFileSync('site/_worker.js',compose(meta,owner));
}
module.exports=compose;
