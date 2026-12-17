'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(f,'utf8');
function compose(meta,editorial=null,personal=null){
  if(personal){
    assert.deepEqual(Object.keys(personal).sort(),['book','edition','vault','verifier','version']);
    assert(personal.version===1&&[personal.verifier,personal.edition].every(s=>/^[a-f0-9]{64}$/.test(s)));
    assert([personal.book,personal.vault].every(s=>/^[a-zA-Z0-9+/]{80}$/.test(s)));
  }
  assert(meta.version===1&&/^[a-f0-9]{32}$/.test(meta.salt)&&[meta.sha256,meta.verifier].every(x=>/^[a-f0-9]{64}$/.test(x))&&Number.isInteger(meta.size));
  const supplement=editorial?.edition===meta.sha256?editorial.sealed:'';
  assert(typeof supplement==='string'&&supplement.length<=65536&&/^[a-zA-Z0-9+/]*={0,2}$/.test(supplement));
  const oauth=read('tiktok/worker.js');
  assert.equal(oauth.split('export default {').length,2);
  return oauth.replace('export default {','const baseWorker = {')+'\n'+
    'const {handle:teamApi,checkSetup:checkTeamSetup,personalHandle:personalApi,testPersonalStore:privateCheck}=(()=>{const dailyFeed='+JSON.stringify(require('./team/feed.cjs').build())+';\n'+
    read('partnerships/team/contract.js').replace(/^export /gm,'')+'\n'+
    read('partnerships/team/server.js')+'\n'+
    read('partnerships/team/personal-worker.js').replace('/*PERSONAL_CONFIG*/null',JSON.stringify(personal))+
    '\nreturn {handle,checkSetup,personalHandle,testPersonalStore}})()\n'+
    read('partnerships/ledger.js')+'\n'+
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
  for(const name of ['app.js','app.css','model.js','index.html','access.js','language.js','updates.js','video.js','video-analysis.js','learning.js','batch.js']){
    fs.writeFileSync('site/partnerships/'+name,read('partnerships/'+name).replace('PUBLIC_SALT',meta.salt));
  }
  fs.copyFileSync('partnerships/facefinder.bin','site/partnerships/facefinder.bin');
  fs.mkdirSync('site/partnerships/team',{recursive:true});
  for(const name of ['index.html','desk.css','desk.js','contract.js','domain.js','reports.js','client.js']){
    fs.copyFileSync('partnerships/team/'+name,'site/partnerships/team/'+name);
  }
  require('node:child_process').execFileSync(process.execPath,['partnerships/team/offline.mjs','--web']);
  const editorial=fs.existsSync('sealed/editorial.json')?JSON.parse(read('sealed/editorial.json')):null;
  const personal=fs.existsSync('sealed/personal.json')?JSON.parse(read('sealed/personal.json')):null;
  const dest='site/partnerships/personal/';
  fs.mkdirSync(dest,{recursive:true});
  for(const name of ['desk.css','desk.js','contract.js','domain.js','reports.js','archive.js','private-access.js','reader.js','sideqik.js']){
    fs.copyFileSync('partnerships/team/'+name,dest+name);
  }
  fs.copyFileSync('partnerships/team/personal.js',dest+'client.js');
  const gate=read('site/partnerships/index.html').split('<div id="space"')[0]
    .replace('/partnerships/app.js','/partnerships/personal/desk.js')
    .replace('<title>Partnerships','<title>Mi panel · Partnerships')
    .replace('<h1>Partnerships</h1>','<h1>Mi panel</h1>')
    .replace('Informes de creadores y tendencias de Sideqik.','Prioridades, creadores y campañas. Usa tu clave personal para entrar.')
    .replace('Contraseña del equipo','Clave personal')
    .replace('Ver informes','Abrir mi panel')
    .replace(/<a class="(?:ownerLink|teamLink|demoLink)".*<\/a>/g,'')
    .replace('<noscript>','<a class="demoLink" href="/partnerships/">← Volver a los informes</a><noscript>');
  const shell=read('partnerships/team/index.html').split('<body>')[1].split('</body>')[0];
  fs.writeFileSync(dest+'index.html',gate+'<template id="pilot">'+shell+'</template></body></html>\n');
  fs.writeFileSync('site/_worker.js',compose(meta,editorial,personal));
}
module.exports=compose;
