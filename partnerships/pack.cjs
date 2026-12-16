// Run locally on the owner's machine. Never read or execute embedded JavaScript.
// Mirrors the verified v8 Sideqik selection rules, including account overrides.
'use strict';
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib'), crypto=require('node:crypto');
const check=(x,msg)=>{if(!x)throw Error(msg)};
const fold=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const isMetric=x=>x==null||Number.isFinite(x),textField=x=>typeof x==='string',isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x);
const getid=url=>{try{let u=new URL(url);if(/(^|\.)youtube\.com$/.test(u.hostname))return u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1];if(u.hostname==='youtu.be')return u.pathname.slice(1)}catch{}};
function bestObservation(a,b){
 if(!a)return b;
 for(let k of [6,7])if((a[k]??-1)!==(b[k]??-1))return (a[k]??-1)>(b[k]??-1)?a:b;
 return a
}
const kept=new WeakMap();
function monthly(m){
 if(!kept.has(m)){
  const ig=new Map(),rest=[];
  for(const p of m.posts){
   if(p[2]==='instagram'&&p[4]&&!p[5].startsWith('Historia ·')){
     const id=JSON.stringify([p[0],p[1],p[3],p[4],p[5]]);
     ig.set(id,bestObservation(ig.get(id),p))
   }else rest.push(p)
  }
  kept.set(m,rest.concat([...ig.values()]))
 }
 return kept.get(m)
}
const overlaps=new Map(),known=new Map(),pair=p=>JSON.stringify([p[0],p[1]]);
function indexMatches(){
 known.clear();overlaps.clear();rebuildDirectory();computeCuts();
 const seen=new Map();
 for(let m of Object.values(db.months))for(let p of m.posts){
  if(!p[4]||p[5]==='Directo'||p[5].startsWith('Historia ·'))continue;
  const k=JSON.stringify([p[2],p[1],p[4]]);
  if(!seen.has(k))seen.set(k,[]);
  const a=seen.get(k);a.push([m.month,p]);
  if(a.length>1)overlaps.set(k,a)
 }
 for(let m of Object.values(db.months)){
  cache.delete(m);
  for(let p of m.posts){
   if(p[2]!=='youtube'||p[5]==='Directo')continue;
   let id=db.map.video[getid(p[4])];if(!db.map.channels[id])continue;
   let key=pair([m.roster[p[0]][0],p[1]]);
   if(!known.has(key))known.set(key,new Set());known.get(key).add(id)
  }
 }
}
function prepare(m){
 const grouped=new Map();
 const byRow=m.roster.map(([n,l,c],i)=>{
  let o=grouped.get(n);
  if(!o){o={i,n,l,accounts:new Set(),ids:new Set(),ig:new Set(),hits:0,tag:l.includes('Spanish Program Streamer'),ps:[],profiles:0};grouped.set(n,o)}
  if(c>0){if(o.profiles===0)o.tag=false;o.profiles++;o.tag=o.tag||l.includes('Spanish Program Streamer')}
  return o
 });
 let rows=[...grouped.values()];
 for(const p of monthly(m)){const o=byRow[p[0]];if(dropUnit(o.n,p))continue;o.accounts.add(p[1]);o.ps.push(p);if(p[2]==='youtube'&&p[5]!=='Directo'){let id=db.map.video[getid(p[4])];if(db.map.channels[id]){o.ids.add(id);o.hits++}}if(p[2]==='instagram'&&db.map.ig.includes(p[1].toLowerCase()))o.ig.add(p[1])}
 for(let o of rows){
 let inferred=new Set();
 if(!o.ids.size)for(let p of o.ps)if(p[2]==='youtube')for(let id of known.get(pair([o.n,p[1]]))||[])inferred.add(id);
 let markets=new Set([...o.ids,...inferred].map(id=>db.map.channels[id][1]));if(o.tag||o.ig.size)markets.add('ES');let label=program(o.l);if(label)markets.add(label);if(!markets.size){let mapped=directory.get(o.n)?.markets;if(mapped?.size===1)markets.add([...mapped][0])}o.market=Object.hasOwn(db.edits,o.n)?db.edits[o.n]:markets.size===1?[...markets][0]:'OT';o.channel=[...o.ids,...inferred].map(id=>db.map.channels[id][0]).join(', ');o.why=[o.profiles>1?o.profiles+' filas activas agrupadas por nombre · '+[...o.accounts].join(', '):'',Object.hasOwn(db.edits,o.n)?'Manual':'',inferred.size?'Mismo nombre y cuenta de YouTube en otro mes · '+o.channel:o.channel?'YouTube · '+o.channel+' ('+o.hits+')':'',o.ig.size?'IG · '+[...o.ig].join(', '):'',o.tag?'Etiqueta ES':label?'Programa '+label:!o.channel&&!o.ig.size&&markets.size===1?'Etiqueta de programa en otro mes':'',markets.size>1?'Conflicto':''].filter(Boolean).join(' / ')||'Sin cruce';o.search=fold([o.n,o.channel,...o.accounts].join(' '))}
 return rows.map((o,i)=>({...o,i}))
}
const cache=new WeakMap(),getRows=m=>{if(!cache.has(m))cache.set(m,prepare(m));return cache.get(m)},sum=(a,k)=>a.reduce((t,p)=>t+(p[k]||0),0),median=a=>{a.sort((x,y)=>x-y);let k=Math.floor(a.length/2);return a.length%2?a[k]:(a[k-1]+a[k])/2};
const  prev=m=>{let d=new Date(m+'-01');d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7)},agg=(a,k)=>a.length&&a.some(x=>x[k]!=null)?sum(a,k):null;
function months(){return Object.keys(db.months).sort()}
function validateArchive(x){
 const keys=Object.keys(x.months);
 check(keys.length&&Array.isArray(x.map.ig)&&['video','channels','titles'].every(k=>isRecord(x.map[k])),'Falta el histórico o el cruce de cuentas.');
 for(const k of keys){
  const m=x.months[k];
  check(/^20\d\d-(0[1-9]|1[012])$/.test(k)&&m?.month===k&&Array.isArray(m.roster)&&Array.isArray(m.posts)&&m.posts.length,'Mes no válido.');
  check(!m.reach||(Array.isArray(m.reach)&&m.reach.length===m.roster.length&&m.reach.every(isMetric)),'Alcance dañado.');
  check(m.roster.every(r=>Array.isArray(r)&&textField(r[0])&&textField(r[1])&&isMetric(r[2])&&isMetric(r[3])),'Listado de perfiles dañado.');
  const counts=m.roster.map(()=>[0,0]);
  for(const p of m.posts){
   check(Array.isArray(p)&&Number.isInteger(p[0])&&counts[p[0]]&&Number.isFinite(new Date(p[3]*1000).getTime())&&
    [1,2,4,5,11,12].every(i=>textField(p[i]))&&[6,7,8,9,10].every(i=>isMetric(p[i])),'Publicación dañada.');
   counts[p[0]][0]++;counts[p[0]][1]+=p[6]||0;
  }
  check(m.roster.every((r,i)=>counts[i][0]===(r[2]??0)&&counts[i][1]===(r[3]??0)),'Los totales por perfil no coinciden.');
 }
}
const directory=new Map(),evidence=new WeakMap();let insightCache=new WeakMap();
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
const groupedBy=(a,fn)=>{let b=new Map();for(let x of a){let k=fn(x);if(!b.has(k))b.set(k,[]);b.get(k).push(x)}return b};
const program=s=>Object.entries({Spanish:'ES',Portuguese:'PT',French:'FR',Turkish:'TR',Italian:'IT',Polish:'PL',German:'DE',Indian:'IN'}).find(([v])=>s.includes(v+(v==='Indian'?' Streamer':' Program Streamer')))?.[1];
function rebuildDirectory(){
 directory.clear();insightCache=new WeakMap();
 for(const x of Object.values(db.months)){
  for(const [n,l] of x.roster){
   if(!directory.has(n))directory.set(n,{n,accounts:new Set(),markets:new Set(),ps:[],matched:0});
   let v=program(l);if(v)directory.get(n).markets.add(v)
  }
  for(const p of x.posts){let d=directory.get(x.roster[p[0]][0]);d.accounts.add(p[1]);d.ps.push(p);if(thematic(p))d.matched++}
 }
}
const titleOf=p=>String(p[2]==='youtube'&&own(db.map.titles,getid(p[4]))||p[12]||'').replace(/&amp;/g,'&');
const topics=[
 ['Aperturas','Openings',/\b(apertur\w*|openings?|ataque trompowsky|gambit\w*|defensa siciliana|sicilian\w*|ruy lopez|najdorf|caro.kann|london system|sistema londres|kings indian|ouverture|eröffnung|abertura\w*|rossolimo|a[cç]ilis)\b/],
 ['Finales de partida','Endgames',/\b(endgames?|final de (peones|torres|alfiles|damas|caballos)|finales de ajedrez|pawn ending|opposition|final de peoes|finale de tours|endspiel\w*)\b/],
 ['Táctica y retos','Puzzles and tactics',/\b(puzzles?|mat(e|es) (en|in|em) [1-9]|jaque mate|checkmate\w*|tactica\w*|tactics?|sacrific\w*|brillian\w*|brillante\w*|find the move|encuentra la jugada|zugzwang|xadrez tatico|ajedrezproblemas|x[eé]que.mate|fork|blunder\w*|chesspuzzle\w*)\b/],
 ['Torneos y actualidad','Events and news',/\b(mundial\w*|campeonat\w*|world chess|world champ\w*|championship|tata steel|candidatos|candidates|fide|olympiad|olimpiada|olimpiadas|olympiades|titled tuesday|freestyle|grand chess tour|torneo\w*|tournament\w*|tournoi\w*|torneio|turnuva\w*|bundesliga)\b/],
 ['Figuras del ajedrez','Chess players',/\b(carlsen|magnuscarlsen|gukesh\w*|sindarov|faustino oro|faustioro|hikaru|nakamura|praggnanandhaa|gothamchess|botez|rey enigma|kramnik|kasparov|karpov|capablanca|fischer|tal memorial|firouzja|nepomniachtchi|caruana|alireza|ding liren|polgar|pepe cuenca|leontxo|abd(usattorov|usatorov))\b/],
 ['Rápidas y blitz','Speed chess',/\b(blitz|bullet|hyperbullet|ultrabullet|rapid chess|speedchess|bala|relampago|flagging)\b/],
 ['Aprendizaje y nivel','Learning and rating',/\b(elo|rating|principiante\w*|beginners?|errores|mistakes|learnchess|tips|leccion\w*|entrena\w*|tutorial|clases?|coach\w*|ajedrezeducativo|improve|lesson\w*|chesslesson\w*|treino|debutant\w*)\b/],
 ['Humor y comunidad','Humour and community',/\b(memes?|funny|humor|chessmemes?|chesshumor|comedy|suscriptores|subs|viewers|seguidores|comedia|chessmeme\w*)\b/],
 ['Otros temas de ajedrez','General chess',null]
];
const chessWords=/(?:\b(?:chess\w*|ajedrez\w*|ajedrec\w*|xadrez\w*|echecs|schach\w*|szach\w*|scacch\w*|satranc\w*|sahmat\w*|catur|xadras|escacs|xakea|lichess\w*|chess960|checkmate\w*|en passant|jaque mate|zugzwang|gmhikaru|gmchess|titled tuesday|xeque.mate|ruy lopez|najdorf|caro.kann|defensa siciliana|gambito de dama|gambito de rey|sicilian defense|sistema colle|london system|grandmaster\w*|gran maestro de ajedrez|gukesh\w*|sindarov|faustino oro|faustioro|carlsen|magnuscarlsen|hikaru nakamura|praggnanandhaa|gothamchess|rey enigma|kramnik|kasparov|karpov|capablanca|firouzja|nepomniachtchi|caruana|ding liren|pepe cuenca|fide|bobby fischer|blitzchess)\b|шахмат|шахов|шахи|शतरंज|চেস|체스|チェス|国际象棋|國際象棋|شطرنج|♟|♞|♜|♛|♚|♝)/u;
// Prefer technical terms or a phrase over ambiguous names and everyday nouns.
const esEndgame=/\b(?:final(?:es)? de (?:peones|torres|alfiles|damas|caballos|saavedra)|(?:platov.{0,30}|estudio de )saavedra|estudio de reti|casilla de coronacion|tablas por ahogado|dama contra torre|peon de torre)\b/;
const esChess=/\b(?:alfil(?:es)?|peon(?:es)?(?! (?:de obra|de campo|de construccion|agricola|caminero)\b)|enroque|enrocar|jaque mates?|mate en [1-9]|ataque trompowsky)\b/;
function classify(p){
 const cat=fold(p[11]||'').trim();
 if(p[5]==='Directo')return cat==='chess'?-2:-1;
 if(['twitch','kick'].includes(p[2])&&cat&&cat!=='chess')return -1;
 const t=fold(titleOf(p)).replace(/https?:\/\/\S+|@[\w.]+/g,' ').replace(/(?:follow|sigueme|suscribete|join my|sign up|consigue tu|play on|descarga la app|try chess\.com|free trial|follow me|inscreva.se)\b.{0,65}/g,' ');
 if(esEndgame.test(t))return 1;
 if(cat!=='chess'&&!chessWords.test(t)&&!esChess.test(t))return -1;
 return topics.findIndex(([,e,r])=>!r||r.test(t))
}
function topic(p){if(!evidence.has(p))evidence.set(p,classify(p));return evidence.get(p)}
const thematic=p=>topic(p)!==-1,video=p=>p[5]!=='Directo'&&p[6]!=null,live=p=>p[5]==='Directo';
const groupKey=p=>JSON.stringify([p[1],p[2],p[5]]);
function uniqueClips(ps){
 let a=new Map();
 for(let p of ps)if(video(p)){let k=JSON.stringify([p[2],p[1],p[4]||p[3]]);a.set(k,bestObservation(a.get(k),p))}
 return [...a.values()]
}
const hitCount=(ps,k)=>ps.filter(p=>p[k]!=null).length;
const best=(a,key)=>a.reduce((b,x)=>b==null||key(x)>key(b)?x:b,null);
const med=a=>a.length?median([...a]):null;
const cuts=new Map(), units=new Map();
const accountKey=(n,p)=>JSON.stringify([n,p[2],p[1].toLowerCase()]);
const excluded=n=>own(db.decisions,n)??(!!own(db.policy,n)||!!cuts.get(n)?.out);
const dropUnit=(n,p)=>!!units.get(accountKey(n,p))?.out;
const excludedCount=()=>[...directory.keys()].filter(excluded).length;
const dropCount=()=>[...units.values()].filter(x=>x.out&&!excluded(x.n)).length;
let endOfSample='',startOfSample='',validWindow=false;
function activity(ps){
 const vs=uniqueClips(ps),ls=ps.filter(live);
 const avgs=ls.map(p=>p[9]).filter(x=>x!=null);
 return {count:ps.length,views:agg(vs,6),hours:agg(ls,8),eng:agg(ps,7),cc:med(avgs),sessions:avgs.length}
}
function gaining(now,old){
 const byType=ps=>groupedBy(ps.filter(p=>video(p)||(live(p)&&p[9]!=null)),groupKey);
 const prior=byType(old);
 for(const [k,a] of byType(now)){
  const b=prior.get(k);if(a.length<3||!b||b.length<3)continue;
  const col=live(a[0])?9:6,base=med(b.map(p=>p[col])),latest=med(a.map(p=>p[col]));
  if(base>0&&latest>=base*2&&latest>=(col===9?10:500))return true
 }
 return false
}
const cutLabel={none:'Sin registros recientes',few:'Actividad escasa',small:'Alcance reducido',low:'Resultados bajos',ok:'Supera el mínimo',impact:'Impacto suficiente',up:'Crecimiento',past:'Histórico destacado',unmeasured:'Datos insuficientes',disabled:'Sin recorte automático',blank:'Sin registros en origen',only:'Se mantiene una cuenta',manual:'Decisión manual',policy:'Acuerdo A y B'};
function flag(v,reach,single){
 if(!db.prioritize||!validWindow)return 'disabled';
 if(!v.count)return 'none';
 if(single){
  if(v.views>=3000||v.hours>=50||v.eng>=150||(v.sessions>=3&&v.cc>=10))return 'impact';
  if(v.count<3)return 'few';
  if(v.views==null&&v.eng==null&&v.hours==null&&v.cc==null)return 'unmeasured';
  if(v.views<1000&&v.hours<25&&v.eng<50)return 'low'
 }else{
  if(v.views>=10000||v.hours>=100||v.eng>=500||(v.sessions>=3&&v.cc>=15))return 'impact';
  if(v.count<6)return 'few';
  if(v.views==null&&v.eng==null&&v.hours==null&&v.cc==null)return 'unmeasured';
  if(reach>0&&reach<2000)return 'small';
  if(v.views<3000&&v.eng<150)return 'low'
 }
 return 'ok'
}
const paused=why=>['none','few','small','low'].includes(why);
function computeCuts(){
 cuts.clear();units.clear();
 const keys=months();endOfSample=keys.at(-1);if(!endOfSample)return;
 const m=[endOfSample];while(m.length<12)m.unshift(prev(m[0]));
 startOfSample=m[9];validWindow=m.slice(-3).every(k=>db.months[k]);
 const dated=new WeakMap(),reaches=new Map(),hist=new Map();
 for(const k of keys){
  const x=db.months[k],same=new Map();
  x.roster.forEach(([n,l,count],j)=>{let v=x.reach?.[j];if(count&&v>0)same.set(n,Math.max(v,same.get(n)||0))});
  if(k>=startOfSample)for(const [n,v] of same)reaches.set(n,v);
  for(const p of monthly(x)){
   const n=x.roster[p[0]][0];if(!hist.has(n))hist.set(n,[]);
   hist.get(n).push(p);dated.set(p,k)
  }
 }
 function assess(n,ps,single){
  const recent=ps.filter(p=>dated.get(p)>=startOfSample),reach=single?null:reaches.get(n)??null;
  const v=activity(recent);let why=flag(v,reach,single);
  if(paused(why)&&v.count){
   if(m.slice(-6).every(k=>db.months[k])&&gaining(recent,ps.filter(p=>dated.get(p)>=m[6]&&dated.get(p)<startOfSample)))why='up';
   else if(single){
    const annual=activity(ps.filter(p=>dated.get(p)>=m[0]));
    if(annual.views>=100000||annual.hours>=1000)why='past'
   }
  }
  return {n,reach,...v,why,out:paused(why),last:dated.get(ps.at(-1))||'—'}
 }
 for(const [n,d] of directory){
  const ps=hist.get(n)||[],parent=assess(n,ps,false);
  if(!ps.length){parent.out=false;parent.why='blank'}
  cuts.set(n,parent);
  const items=[];
  for(const [key,a] of groupedBy(ps,p=>accountKey(n,p))){
   const u=assess(n,a,true);u.key=key;u.network=a[0][2];u.user=[...new Set(a.map(p=>p[1]))].join(' / ');
   u.ids=[...new Set(a.map(p=>own(db.accountCodes,JSON.stringify([n,p[2],p[1]]))).filter(Boolean))].join(', ');
   const edit=own(db.accountEdits,key);if(edit!=null)u.out=edit;
   units.set(key,u);items.push(u)
  }
  if(items.length&&items.every(u=>u.out)){
   const possible=items.filter(u=>own(db.accountEdits,u.key)==null);
   if(possible.length){
    const preferred=best(possible,x=>x.count+(x.views||0)/1000+(x.hours||0)/20+(x.eng||0)/50);
    preferred.out=false;preferred.why='only'
   }
  }
 }
}

const [input,keyFile,output,aliasesFile]=process.argv.slice(2);
check(output,'Use node pack.cjs <v8.html> <local key file> <sealed directory>');
const code=fs.readFileSync(keyFile,'utf8').trim();
check(/^[A-Za-z0-9]{5}(-[A-Za-z0-9]{5}){4}$/.test(code),'Expected five random groups of five characters');
const html=fs.readFileSync(input,'utf8');
const seed=html.match(/<script id="data" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/);
check(seed,'Missing archive');
const db=JSON.parse(zlib.gunzipSync(Buffer.from(seed[1],'base64')));
validateArchive(db);
db.edits??={};
indexMatches();
const aliases=aliasesFile?JSON.parse(fs.readFileSync(aliasesFile,'utf8')):{};
const published={version:1,months:{},topics:topics.map(t=>t[0])};
let observations=0, measured=0, names=new Set(), accounts=new Set();
const removed=s=>/chess\s*exc[ea]l[sc]ior/i.test(s.replace(/[_-]/g,''));
for(const k of months()){
 const data=db.months[k],rows=[];
 for (const o of getRows(data)){
  if(excluded(o.n)||removed(o.n))continue;
  const ps=[];
  for(const p of o.ps){
   if(removed(p[1]))continue;
   let url='';
   try { const u=new URL(p[4]); if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)url=u.href; }catch{}
   const title=titleOf(p).replace(/\s+/g,' ').trim().slice(0,128);
   // No internal notes, contacts, raw workbook, excluded accounts or profile decisions.
   ps.push([topic(p),p[1],p[2],p[3],url,...p.slice(5,11),null,title]);
   observations++; if(thematic(p))measured++;
   accounts.add(accountKey(o.n,p));
  }
  if(!ps.length)continue;
  names.add(o.n);
  const alias=own(aliases,o.n);
  const counters=[];
  for(const id of o.ids){
   const row=own(db.map.ytStats,id);
   if(row)counters.push(['youtube',row.name,row.date,row.subs,row.deltas?.['30']?.subs]);
  }
  for(const user of o.ig){
   const row=own(db.map.igStats?.profiles,user.toLowerCase());
   if(row)counters.push(['instagram',user,db.map.igStats.capturedAt,row.followers,row.deltas?.['30']?.value]);
  }
  rows.push({n:o.n,market:o.market,channelId:o.ids.size===1?[...o.ids][0]:null,channel:o.channel,why:o.why,alias,counters,ps});
 }
 published.months[k]={date:data.date,rows};
}
check(names.size&&measured,'Empty archive');
const clear=Buffer.from(JSON.stringify(published));
const zipped=zlib.gzipSync(clear,{level:9,mtime:0});
const salt=crypto.randomBytes(16), nonce=crypto.randomBytes(12);
const material=crypto.pbkdf2Sync(code,salt,600000,64,'sha256');
const cipher=crypto.createCipheriv('aes-256-gcm',material.subarray(32),nonce);
cipher.setAAD(Buffer.from('CCI/partnerships/1'));
const data=Buffer.concat([nonce,cipher.update(zipped),cipher.final(),cipher.getAuthTag()]);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest={version:1,salt:salt.toString('hex'),verifier:digest(material.subarray(0,32)),sha256:digest(data),size:data.length,parts:0};
check(data.length<24*1024*1024,'Over storage limit');
const out=path.resolve(output);
fs.mkdirSync(out,{recursive:true});
for(let i=0;i<data.length;i+=510000){
 fs.writeFileSync(path.join(out,'part-'+String(manifest.parts++).padStart(3,'0')+'.bin'),data.subarray(i,i+510000));
}
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log({months:months().length,creators:names.size,accounts:accounts.size,observations,chess:measured,compressed:data.length,parts:manifest.parts});
