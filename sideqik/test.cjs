// Local integration tests with artificial data. No browser or third-party dependency.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-sideqik-'));
const write = (p,d) => {
  const name = path.join(temp,p);
  fs.mkdirSync(path.dirname(name), {recursive:true});
  fs.writeFileSync(name,JSON.stringify(d));
};
const db0={map:{},edits:{},policy:{Other:{group:'A',alias:'Example',why:'Test'}},months:{}};
for (const m of ['2025-01','2025-02']) {
  const roster=[['One','Spanish Program Streamer',12,0],['Other','Spanish Program Streamer',1,0],['Two','',1,0],['Idle','',0,0]];
  const posts=[];
  const row=(i,account,id,n,category='',txt='chess opening')=>[i,account,'youtube',Date.parse(m+'-05')/1000,'https://youtube.com/watch?v='+m+id,'Vídeo',n,10,null,null,null,category,txt];
  for(let i=0;i<10;i++)posts.push(row(0,'first',i,i===9?900:100));
  posts.push(row(0,'food','f',50000,'','cake recipe'));
  posts.push([0,'first','twitch',Date.parse(m+'-06')/1000,'https://www.twitch.tv/first','Directo',null,0,45,15,20,'Chess','']);
  posts.push(row(1,'ignored','b',50000));
  posts.push(row(2,'second','en',12));
  db0.months[m]={month:m,roster,posts,edge:0};
}
write('seed.json',db0);
write('markets/en/data/youtube_trends.json',{capturedAt:'2025-03-01',channels:{xyz:{name:'Example EN',subs:91}}});
write('markets/en/data/youtube_video_history/2025-02.json',{snapshots:[{channels:[{id:'xyz',videos:[{id:'2025-02en',title:'Chess puzzle'}]}]}]});
const build=(source,target)=>execFileSync('python3',[path.join(__dirname,'build.py'),'--root',temp,'--source',path.join(temp,source),'--output',path.join(temp,target)]);
build('seed.json','test.html');
const source=fs.readFileSync(path.join(temp,'test.html'),'utf8').replace(/^<!doctype html>\s*/i,'');
const nodes={};
const document={documentElement:{outerHTML:source},getElementById(id){return nodes[id]??={value:id==='market'?'ES':'',textContent:'',showModal(){}}}};
const data=document.getElementById('data');
data.outerHTML=source.match(/<script id="data".*?<\/script>/)[0];
data.textContent=data.outerHTML.split('>')[1].split('<')[0];
const code=source.split('<script>')[1].split('</script>')[0].split('start().catch')[0];
async function tests(){
  await start();
  assert.equal(agendaRows.length,1);
  assert.equal(active.length,1);
  assert.equal(active[0].v,1800);
  assert.equal(signals.length,1);
  assert.equal(signals[0].ratio,9);
  for(let j=0;j<10;j++){switchTab(j);assert(!/undefined|NaN/.test($('body').innerHTML))}
  assert.equal(auditRows.length,1);
  decide(0);assert(!excluded('Other'));
  auditView='policy';render();decide(0);assert(excluded('Other'));
  switchTab(4);$('scope').value='full';render();
  assert.equal(annual(monthKey()).views,103600);
  switchTab(5);modifyTask(0,'status','sent');
  switchTab(7);assert.equal(campaignRows.length,1);pick(0);assert(campaignRows[0].picked);
  switchTab(8);const output=monthlyReport(active[0]);
  assert(!/Other|food|<script|second/.test(output));
  const zip=new Uint8Array(await reportBatch().arrayBuffer());
  assert.equal(zip[0],80);assert.equal(zip[1],75);
  fs.writeFileSync(path.join(temp,'out.zip'),zip);
  execFileSync('python3',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert not z.testzip() and len(z.namelist()) == 2',path.join(temp,'out.zip')]);
  $('market').value='ALL';switchTab(7);assert.equal(campaignRows.length,0);
  $('market').value='EN';switchTab(0);assert.deepEqual(active.map(x=>x.n),['Two']);
  assert.equal(titleOf(active[0].ps[0]),'Chess puzzle');
  assert(!thematic([0,'chess','kick',0,'','Directo',null,0,1,1,2,'Chess, Sports','chess']));
  const clip=title=>[0,'user','youtube',1738720000,'','Vídeo',10,0,null,null,null,'',title];
  for(const t of ['Estudio de Réti','Mate con un solo alfil','Platov se basa en Saavedra','Ganó un peón','Ataque Trompowsky','Jaque mates','Enroque']){
    assert(thematic(clip(t)),t);
  }
  for(const t of ['Saavedra en concierto','Trabajo de peón de obra','Puso en jaque al gobierno','Cena con el rey','https://example.com/alfil'])assert(!thematic(clip(t)),t);
  assert.equal(topic(clip('Final de torres')),1);
  assert.equal(topic(clip('Ataque Trompowsky')),0);
  const html=await pack();
  fs.writeFileSync(path.join(temp,'copy.html'),html);
  build('copy.html','again.html');
  const payload=fs.readFileSync(path.join(temp,'again.html'),'utf8').match(/octet-stream">([^<]+)<\/script>/)[1];
  const saved=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(payload,'base64')));
  assert.equal(Object.keys(saved.tasks).length,1);
  assert.equal(Object.keys(saved.savedLists).length,1);
  assert.equal(saved.decisions.Other,true);
  const keep=db;
  await assert.rejects(restoreArchive(new File([html],'other.html')),/sesión nueva/);
  db={months:{}};
  await assert.rejects(restoreArchive(new File(['<html>wrong</html>'],'wrong.html')),/copia HTML/);
  const bad=structuredClone(keep);
  bad.months['2025-01'].roster[0][3]=12345;
  assert.throws(()=>validateArchive(bad),/totales/);
  assert.deepEqual(months(),[]);
  const valid=structuredClone(keep);
  for(const m of Object.values(valid.months))m.roster.forEach((r,i)=>r[3]=sum(m.posts.filter(p=>p[0]===i),6));
  db=valid;
  const copy=await pack();
  db={months:{}};
  await restoreArchive(new File(['<script>throw Error("ignore")</script>'+copy],'copy.html'));
  assert.deepEqual(db,valid);
  db=keep;init();
  db.prioritize=true;
  const feb=db.months['2025-02'];
  const march=structuredClone(feb);
  march.month='2025-03';
  for(let p of march.posts)p[4]=p[4].replace('2025-02','2025-03');
  march.posts.push([0,'inactive','instagram',1741305600,'https://www.instagram.com/p/example/','Reel',10,1,null,null,null,'','chess']);
  db.months[march.month]=march;
  init();assert.equal(validWindow,true);assert(excluded('Two'));assert(!excluded('One'));
  assert(dropUnit('One',march.posts.at(-1)));
  assert(!dropUnit('One',march.posts[0]));
  switchTab(9);auditView='pause';render();
  decide(auditRows.findIndex(x=>x.n==='Two'));assert(!excluded('Two'));
  auditView='channels';render();decide(auditRows.findIndex(x=>x.user==='inactive'));
  assert(!dropUnit('One',march.posts.at(-1)));
  togglePriority();assert(excluded('Other'));
  assert.equal(flag({count:0},null,false),'disabled');
}
eval(code+'\n('+tests.toString()+')()')
  .then(()=>console.log('Offline workbench tests passed.'))
  .catch(e=>{console.error(e);process.exitCode=1})
  .finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
