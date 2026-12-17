import assert from 'node:assert/strict';
import {catalog,mediaKey,attachClips,fingerprint,study} from './learning.js';
import {matchBatch} from './batch.js';
assert.equal(mediaKey('https://instagram.com/p/aBcD_1/?utm_id=test'),'instagram_aBcD_1');
assert.equal(mediaKey('https://www.instagram.com/reel/aBcD_1/'),'instagram_aBcD_1');
assert.equal(mediaKey('https://www.instagram.com.invalid/reel/aBcD_1/'),'');
assert.equal(mediaKey('https://youtu.be/aBcD_1'),'youtube_aBcD_1');
assert.equal(mediaKey('https://www.tiktok.com/@demo/video/7654321'),'tiktok_7654321');
const rows=[],files=[];
for(let i=0;i<5;i++){
 const ps=[];
 for(let n=0;n<6;n++){
  const id='id000'+i+n;
  const has=n<2;
  ps.push([0,'actor'+i,'instagram',0,'https://instagram.com/p/'+id,'Reel',n>3?999999:has?[1000,200,150,1,1][i]:100,0,null,null,null,null,has?'Two moves?':'An idea']);
  if(n<=3)files.push([await fingerprint('instagram_'+id),340,has?10:-2,-1,-1,2,-1]);
 }
 rows.push({n:'actor'+i,ps,market:i===4?'EN':'ES'});
}
const index=await attachClips(catalog({months:{'2026-08':{rows}}}),{files});
const opts={market:'ES',month:'2026-08',network:'instagram'};
const result=study(index,opts);
const signal=result.signals.find(r=>r.video);
assert.equal(result.videos,16);assert.equal(result.people,4);
assert(signal.supported&&signal.n===16&&signal.people===4&&signal.up===3&&signal.ratio===1.75);
assert(!result.signals.some(r=>r.key==='portrait'||r.key==='sound'));
assert.equal(study(index,{...opts,exclude:'actor0'}).signals.find(r=>r.video).people,3);
for(const change of [{network:'youtube'},{month:'2026-07'},{month:'2027-08'},{market:'EN'},{format:'Other'}])
 assert.equal(study(index,{...opts,...change}).signals.length,0);
const vid={name:'instagram_id00000.mp4'};
assert(matchBatch([vid],index)[0].row);
assert(matchBatch([vid,vid],index).every(x=>!x.row));
assert(matchBatch([{name:'real.mov'}],index,'real.mov\thttps://instagram.com/reel/id00000/')[0].row);
assert.throws(()=>matchBatch([vid],index,'file.mp4\tbad'));
assert(!matchBatch([vid],index,vid.name+'\thttps://instagram.com/reel/id00010/')[0].row);
console.log('Editorial learning · stable links, matched controls, missing features, outliers, scope and excluded creator OK');

// Personal signals do not require a market or borrow the creator's performance from a different account.
const solo=new Map();
for(const month of ['2026-06','2026-07','2026-08'])for(const row of index.values())if(row.o.n==='actor0'&&row.clip){
 solo.set(month+row.key,{...row,month,o:{...row.o,market:'OT'}});
}
const personal=study(solo,{owner:'actor0',month:'2026-08'});
assert.equal(personal.unassigned,1);
assert(personal.signals.some(r=>r.video&&r.supported&&r.months===3&&r.people===1));
assert.equal(study(solo,{market:'ALL',month:'2026-08'}).signals.length,0);
assert(!study(solo,{owner:'actor0',month:'2026-07'}).signals.some(r=>r.supported));
for(const r of solo.values())r.p=[...r.p.slice(0,6),r.clip[2]===10?10:100,...r.p.slice(7)];
assert(study(solo,{owner:'actor0',month:'2026-08'}).signals.some(r=>r.video&&r.opposite&&!r.supported));
