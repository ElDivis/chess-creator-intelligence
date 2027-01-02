// Shared calculations and stand-alone ES/EN reports, compatible with Sideqik v8.
export function createModel(db){
'use strict';
const check=(x,msg)=>{if(!x)throw Error(msg)};
check(db.version===1&&db.months,'Formato desconocido');
// The v8 export can use -1 for an unavailable interaction count.
for(const data of Object.values(db.months))for(const row of data.rows)for(const p of row.ps)if(p[7]===-1)p[7]=null;
const topic=p=>p[0],titleOf=p=>p[12]||'';
const topics=db.topics.map(t=>[t]), getRows=m=>m.rows;
let insightCache=new WeakMap();
let m=Object.keys(db.months).sort().at(-1),network='',market='ES';
const monthKey=()=>m,filterNet=()=>network;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=x=>x==null?'—':x.toLocaleString('de-DE',{maximumFractionDigits:1}),fold=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''), monthName=m=>new Date(m+'-01T12:00Z').toLocaleString('es',{month:'long',year:'numeric',timeZone:'UTC'}),net=n=>({twitter:'X',youtube:'YouTube',facebook:'Facebook',twitch:'Twitch',instagram:'Instagram',tiktok:'TikTok',kick:'Kick',blog:'Blog'})[n]||n;
function bestObservation(a,b){
 if(!a)return b;
 for(let k of [6,7])if((a[k]??-1)!==(b[k]??-1))return (a[k]??-1)>(b[k]??-1)?a:b;
 return a
}
const sum=(a,k)=>a.reduce((t,p)=>t+(p[k]||0),0),median=a=>{a.sort((x,y)=>x-y);let k=Math.floor(a.length/2);return a.length%2?a[k]:(a[k-1]+a[k])/2};
const date=(p,en=false)=>en?new Date(p[3]*1000).toLocaleString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):new Date(p[3]*1000).toISOString().slice(5,10).split('-').reverse().join('/'),
 prev=m=>{let d=new Date(m+'-01');d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7)},agg=(a,k)=>a.length&&a.some(x=>x[k]!=null)?sum(a,k):null;
function months(){return Object.keys(db.months).sort()}
function detect(rows){let out=[];for(let o of rows){const groups=new Map();for(let p of o.ps){if(!thematic(p)||p[6]==null||p[5]==='Directo')continue;let key=JSON.stringify([p[1],p[2],p[5]]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 for(let a of groups.values()){if(a.length<10)continue;let med=median(a.map(p=>p[6]));if(med>0)for(let p of a)if(p[6]>=5*med)out.push({o,p,med,n:a.length,ratio:p[6]/med})}}
return out.sort((a,b)=>b.ratio-a.ratio)}
const groupedBy=(a,fn)=>{let b=new Map();for(let x of a){let k=fn(x);if(!b.has(k))b.set(k,[]);b.get(k).push(x)}return b};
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
const metric=(x,en=false)=>x==null?'—':x.toLocaleString(en?'en-US':'de-DE',{maximumFractionDigits:1});
const formats={'Vídeo ≤3 min':'Video ≤3 min','Vídeo >3 min':'Video >3 min','Vídeo':'Video','Directo':'Live stream','Historia · vídeo':'Video story','Imagen':'Image','Historia · imagen':'Photo story',text:'Post',unknown:'Unknown'};
const formatLabel=(x,en=false)=>en?(Object.hasOwn(formats,x)?formats[x]:x):x==='text'?'Publicación':x==='unknown'?'Sin identificar':x;
// Translate only the matching rules, never account names or the posts themselves.
function matchLabel(why,en=false){
 if(!en||!why)return why;
 return why.split(' / ').map(part=>part
   .replace(/^Mismo nombre y cuenta de YouTube en otro mes · /,'Same name and YouTube account in another month · ')
   .replace(/^(\d+) filas activas agrupadas por nombre · /,'$1 active rows grouped by name · ')
   .replace(/^Programa ([A-Z]{2})$/,'$1 program').replace(/^Etiqueta ES$/,'ES tag')
   .replace(/^Etiqueta de programa en otro mes$/,'Program tag in another month')
   .replace(/^Sin cruce$/,'No account match').replace(/^Conflicto$/,'Conflicting matches')
 ).join(' / ');
}
const acct=(p,en=false)=>net(p[2])+' · '+formatLabel(p[5],en)+' · '+p[1];
function historyFor(n,m,network=filterNet(),len=12){
 let v=[];
 for(let i=0;i<len;i++,m=prev(m)){
  if(!db.months[m]){v.unshift({m,missing:true,ps:[],clips:[],streams:[]});continue}
  let o=getRows(db.months[m]).find(x=>x.n===n);
  let all=(o?.ps||[]).filter(p=>!network||network===p[2]),ps=all.filter(thematic);
  v.unshift({m,all,ps,clips:uniqueClips(ps),streams:ps.filter(live),o})
 }
 return v
}
function insight(o,m=monthKey(),network=filterNet()){
 const ref=db.months[m],key=JSON.stringify([o.n,network]);
 if(!insightCache.has(ref))insightCache.set(ref,new Map());
 const cacheNow=insightCache.get(ref);if(cacheNow.has(key))return cacheNow.get(key);
 let h=historyFor(o.n,m,network),now=h.at(-1),then=h.at(-2),clips=now.clips,streams=now.streams;
 let groups=groupedBy(clips,groupKey),squads=groupedBy(streams,groupKey),briefs=[];
 for(let [key,items] of [...groups,...squads]){
  let s=live(items[0]),k=s?9:6,valid=items.filter(p=>p[k]!=null);
  if(!valid.length)continue;
  let p=best(valid,p=>p[k]),base=med(valid.map(p=>p[k])),multiple=base>0?p[k]/base:null;
  let prior=(s?then.streams:then.clips).filter(q=>groupKey(q)===key&&q[k]!=null);
  let before=med(prior.map(q=>q[k]));
  let change=prior.length>=3&&valid.length>=3&&before>0?100*(base/before-1):null;
  briefs.push({s,k,p,base,items,valid,prior,before,change,multiple,n:valid.length})
 }
 const videos=briefs.filter(v=>!v.s),shows=briefs.filter(v=>v.s);
 let outlier=best(videos.filter(b=>b.n>=10&&b.multiple>=5),v=>v.multiple);
 let rising=best(briefs.filter(b=>b.change>=30&&b.n>=5),v=>v.change);
 let falling=best(briefs.filter(b=>b.change!=null&&b.change<=-30&&b.n>=5),v=>-v.change);
 let regular=best(shows.filter(b=>b.n>=3),v=>v.n);
 let chosen=outlier||rising||falling||regular||best(briefs,b=>b.n);
 let kind=outlier?0:rising?1:falling?2:regular?3:chosen?4:5;
 const custom=!network&&db.editorial?.month===m?db.editorial.rows.find(r=>r[0]===o.n):null;
 const summary={h,now,then,clips,streams,briefs,chosen,kind,regular,outlier,custom};
 cacheNow.set(key,summary);return summary
}
const kinds=['Repetir un acierto','Aprovechar la subida','Revisar el formato','Proponer un directo','Preparar una prueba','Completar datos'];
function numberChange(v,en){return v!=null?(v>0?'+':'')+metric(v,en)+' %':'—'}
function reason(v,en=false){
 let b=v.chosen,c=x=>metric(x,en);
 if(!b)return en?'No comparable viewing metrics for the selected posts.':'Las publicaciones seleccionadas carecen de vistas comparables.';
 let unit=b.s?(en?'average viewers':'espectadores medios'):(en?'views':'vistas'),prefix=acct(b.p,en)+' · ';
 if([1,2].includes(v.kind))return prefix+(en?'Median went from ':'La mediana pasó de ')+c(b.before)+(en?' to ':' a ')+c(b.base)+' '+unit+' ('+numberChange(b.change,en)+'). '+(en?'Samples of ':'Muestras de ')+b.prior.length+(en?' and ':' y ')+b.n+'.';
 return prefix+(en?'Best result of ':'Mejor resultado de ')+c(b.p[b.k])+' '+unit+(en?' against a median of ':' frente a una mediana de ')+c(b.base)+' (n = '+b.n+')'+(b.n>=5&&b.multiple?' · '+c(b.multiple)+' ×':'')+'.'
}
const tests=[
 ['Muestra el primer movimiento y ofrece dos respuestas. Revela la trampa en el tablero antes de explicar la variante.','Show the first move and offer two replies. Reveal the trap on the board before explaining the line.'],
 ['Detén el tablero justo antes de la decisión y deja elegir entre dos planes de final.','Freeze the board at the turning point and let viewers choose between two endgame plans.'],
 ['Da cinco segundos para encontrar la jugada. Explica por qué falla la alternativa más tentadora.','Give viewers five seconds to find the move. Explain why the most tempting alternative fails.'],
 ['Abre con la posición que cambió el resultado y explica qué se jugaba cada rival en el torneo.','Start with the position that changed the result and explain what was at stake for each player.'],
 ['Oculta los nombres y pide reconocer al jugador por una de sus decisiones antes de mostrar la partida.','Hide the names. Ask viewers to identify the player from one decision before revealing the game.'],
 ['Enseña el reloj y pide una jugada con tres segundos de margen. Compara la intuición con el análisis.','Show the clock and ask for a move with three seconds left. Compare intuition with analysis.'],
 ['Presenta un error típico de un nivel concreto y termina con un ejercicio de la misma dificultad.','Show a common mistake at a specific rating and end with a puzzle of similar difficulty.'],
 ['Convierte un comentario en un reto contra la comunidad. Pide otra posición para el siguiente episodio.','Turn one comment into a community challenge. Ask viewers for a position for the next episode.'],
 ['Abre con una posición crítica y dos jugadas candidatas. Explica la respuesta sobre el tablero y pregunta qué habría jugado el público.','Open with a critical position and two candidate moves. Explain the solution on the board and ask what the audience would play.']
];
function experiment(v,en=false){
 let b=v.chosen;
 if(v.custom)return v.custom[en?2:1];
 if(!b)return en?'Save a link and record views seven days after each of your next three chess videos to set a baseline.':'Guarda los enlaces y anota las vistas de tus próximos tres vídeos de ajedrez al séptimo día para fijar una referencia.';
 if(b.s)return (v.kind===2?(en?'Review the last change of schedule. ':'Revisa el último cambio de horario. '):'')+(en?'Run two sessions in the same time slot. Open one with a viewer game and the other with a live puzzle poll. Compare average viewers and hours watched per hour on air.':'Haz dos directos en la misma franja. Abre uno con una partida de un espectador y el otro con una votación táctica. Compara los espectadores medios y las horas vistas por hora emitida.');
 let prompt=tests[topic(b.p)][+en],action=v.kind===2?(en?'Compare the opening of your strongest and weakest videos. ':'Compara el inicio de tus vídeos de mayor y menor alcance. '):v.kind===0?(en?'Try a follow-up to your standout video. ':'Prueba una segunda parte del vídeo destacado. '):'';
 return action+prompt+(en?' Test this opening in two more videos of the same format. Compare seven-day views with two similar videos using your usual opening.':' Prueba ese inicio en dos vídeos más del mismo formato. Compara las vistas a siete días con dos vídeos similares que usen tu inicio habitual.')
}

function draftText(x,en=false,choice=0){return outreach.describe(x.v,en,choice).draft}
const readableName=(v,o)=>v.chosen?.p[1]||v.now.ps[0]?.[1]||o.n;
function reportFile(o,en=false){
 let v=insight(o),id=fold(readableName(v,o)).replace(/[^a-z0-9._-]+/g,'-').replace(/^\.+/,'').slice(0,60)||'creator';
 return (/^[A-Z]{2}$/.test(o.market)?o.market:'OT')+'/'+String(o.i+1).padStart(3,'0')+'_'+id+'_'+monthKey()+'_'+(en?'EN':'ES')+'.html'
}
function monthlyReport(o,en=false){
 const v=insight(o),b=v.chosen,now=v.now,prior=v.then;
 check(now.ps.length,'El perfil no tiene publicaciones elegibles');
 const t=(a,b)=>en?b:a,c=x=>metric(x,en),name=esc(readableName(v,o)),m=monthKey(),dateLabel=new Date(m+'-01T12:00Z').toLocaleString(en?'en-US':'es-ES',{month:'long',year:'numeric',timeZone:'UTC'});
 let tiles=[[t('Vídeos medidos','Measured videos'),now.clips.length],[t('Vistas de vídeo','Video views'),agg(now.clips,6)],[t('Directos de ajedrez','Chess streams'),now.streams.length],[t('Horas vistas','Hours watched'),agg(now.streams,8)]];
 let html='<!doctype html><html lang="'+(en?'en':'es')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'"><title>'+name+' · '+dateLabel+'</title><style>'+
 '*{box-sizing:border-box}body{max-width:925px;margin:0 auto;padding:30px 5%;font:16px/1.48 system-ui,sans-serif;color:#142d4b;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}header{border-top:6px solid #144e90;padding-top:13px;font-size:12px;letter-spacing:1.6px;font-weight:bold;color:#155197}h1{font-size:clamp(25px,4vw,36px);line-height:1.2;margin:16px 0 5px}h2{font-size:20px;margin:18px 0 6px}p{margin:6px 0 11px}aside{font-size:15px;color:#425b74}.tiles{display:grid;grid-template-columns:repeat(4,1fr);margin:18px 0;gap:8px}.tiles div{padding:10px 12px;border:1px solid #cad9e8;border-radius:10px;color:#45607d;font-size:12px}.tiles b{display:block;color:#112e52;font-size:clamp(17px,2.4vw,24px);letter-spacing:-.6px}article{padding:15px 19px;margin:14px 0;background:#eaf3ff;border-left:4px solid #1964a2;border-radius:5px;break-inside:avoid}article h2{margin-top:0}a{color:#14539d}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:right;border-bottom:1px solid #dfe6ef;padding:8px 5px}th{font-size:12px;color:#425d7a}td:first-child,th:first-child{text-align:left}small,footer{display:block;color:#526984;font-size:12px}footer{margin-top:18px;border-top:1px solid #d5deeb;padding-top:10px}tr,h2{break-inside:avoid}h2{break-after:avoid}.charts{display:flex;align-items:end;gap:10px}.charts div{text-align:center;flex:1;min-width:0;font-size:12px}.charts span{display:block;width:52%;margin:3px auto;border-radius:3px;background:#95b9de}.charts div:last-child span{background:#154f95} @page{size:A4;margin:13mm}@media(max-width:620px){.tiles{grid-template-columns:1fr 1fr}body{padding:20px 4%;font-size:15px}table{font-size:12px}.charts{gap:4px}.charts div{font-size:10px}}@media print{body{padding:0;font-size:13px}h1{font-size:26px}h2{font-size:16px;margin-top:12px}article{margin:10px 0;padding:10px}thead{display:table-header-group}td{padding:4px}small,footer{font-size:11px}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style><body><header>CREATOR INTELLIGENCE &nbsp; / &nbsp; '+t('AJEDREZ','CHESS')+' &nbsp; / &nbsp; '+esc(dateLabel.toUpperCase())+'</header><h1>'+name+'</h1><aside>'+t('Tu mes de ajedrez','Your chess month')+' · '+esc(filterNet()?net(filterNet()):t('Todas las redes analizadas','All tracked platforms'))+'</aside>';
 html+='<div class="tiles">'+tiles.map(([k,a])=>'<div>'+k+'<b>'+c(a)+'</b></div>').join('')+'</div>';
 html+='<article><h2>'+t('Una idea para el próximo mes','An idea for next month')+'</h2><p><b>'+esc(reason(v,en))+'</b></p><p>'+esc(experiment(v,en))+'</p>';
 if(b&&b.n<5)html+='<small>'+t('Muestra pequeña. Una sola publicación puede cambiar mucho el resultado.','Small sample. One post could change the result significantly.')+'</small>';
 html+='</article>';
 const displays=[...v.briefs].sort((a,b)=>b.n-a.n).filter(x=>x!==b);
 let main=b?[b,...displays].slice(0,4):[];
 if(main.length){
  html+='<h2>'+t('Rendimiento por formato','Performance by format')+'</h2><table><thead><tr>'+[t('Cuenta y formato','Account and format'),t('Muestra','Sample'),t('Mediana','Median'),t('Mes anterior','Last month'),t('Mejor dato','Best result')].map(a=>'<th>'+a+'</th>').join('')+'</tr></thead><tbody>';
  for(const z of main)html+='<tr><td>'+esc(acct(z.p,en))+'</td><td>'+z.n+'</td><td>'+c(z.base)+'</td><td>'+c(z.prior.length>=3?z.before:null)+'</td><td>'+c(z.p[z.k])+'</td></tr>';
  html+='</tbody></table><small>'+t('Hasta cuatro formatos. Se muestran vistas por vídeo y espectadores medios por directo. La referencia anterior requiere tres observaciones.','Up to four formats. Video views and average viewers per stream are shown separately. Previous medians require three observations.')+'</small>';
 }
 const last=v.h.slice(-6).filter(r=>!r.missing),field=now.clips.length?'clips':'streams',col=field==='clips'?6:8,peak=Math.max(...last.map(r=>sum(r[field],col)),1);
 if(last.length>1&&last.some(r=>r[field].some(p=>p[col]!=null))){
  html+='<h2>'+ (col===6?t('Vistas por mes de publicación','Views by publication month'):t('Horas vistas por mes','Hours watched each month'))+'</h2><div class="charts">'+last.map(r=>'<div>'+c(agg(r[field],col))+'<span style="height:'+Math.round(52*sum(r[field],col)/peak)+'px"></span>'+r.m.slice(5)+' / '+r.m.slice(2,4)+'</div>').join('')+'</div>'
 }
 let examples=b?[b.p,...displays.map(z=>z.p)].slice(0,2):now.ps.slice(0,2);
 html+='<h2>'+t('Para volver a ver','Worth revisiting')+'</h2>';
 for(let p of examples){
  let label=live(p)?t('Canal del directo','Stream channel'):titleOf(p).slice(0,100)||t('Publicación','Post');
  html+='<p><b>'+date(p,en)+' · '+esc(net(p[2]))+'</b> &nbsp; '+(/^https?:\/\//i.test(p[4])?'<a rel="noopener noreferrer" href="'+esc(p[4])+'">'+esc(label)+' ↗</a>':esc(label))+'</p>'
 }
 html+='<footer>'+t('Fuente · Sideqik, mes de publicación. Selección automática por categoría Chess, título o texto. Puede omitir contenido o incluir menciones incidentales. Las vistas se acumulan hasta la fecha de extracción, por lo que las publicaciones antiguas han tenido más tiempo. Las publicaciones en distintas redes se cuentan por separado. Una raya indica que falta el dato.','Source · Sideqik, grouped by publication month. Selection uses the Chess category, title or text. Some posts may be missed or included on incidental mentions. Views accumulate until export, giving older posts more time. Cross-platform posts are counted separately. A dash means data is unavailable.')+' '+(db.months[m].date?t('Corte del mes','Report snapshot')+' · '+esc(db.months[m].date):'')+'</footer></body></html>';
 return html
}
const crcMap=Array.from({length:256},(_,c)=>{for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function zipReports(items){
 let encode=new TextEncoder(),blocks=[],central=[],offset=0,size=0;
 const bytes=(...arr)=>new Uint8Array(arr.flatMap(([n,v])=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255)));
 for(const [name,text] of items){
  let label=encode.encode(name),data=encode.encode(text),crc=0xffffffff;
  for(let b of data)crc=(crc>>>8)^crcMap[(crc^b)&255];crc^=0xffffffff;
  let common=bytes([2,20],[2,2048],[2,0],[2,0],[2,33],[4,crc],[4,data.length],[4,data.length],[2,label.length],[2,0]);
  let ch=bytes([4,0x02014b50],[2,20]),tail=bytes([2,0],[2,0],[2,0],[4,0],[4,offset]);
  blocks.push(bytes([4,0x04034b50]),common,label,data);central.push(ch,common,tail,label);
  size+=ch.length+common.length+tail.length+label.length;offset+=4+common.length+label.length+data.length
 }
 return new Blob([...blocks,...central,bytes([4,0x06054b50],[2,0],[2,0],[2,items.length],[2,items.length],[4,size],[4,offset],[2,0])],{type:'application/zip'})
}
const goals={reach:'Alcance habitual',react:'Interacción por vista',live:'Directos · ChessTV',growth:'Mejora de rendimiento'};
const objectives={reach:'Mediana de vistas por vídeo',react:'Mediana de interacciones por 1.000 vistas',live:'Mediana de espectadores medios por directo',growth:'Cambio de la mediana de vistas frente al mes anterior'};
const monthLabel=(key,en=false)=>en?new Date(key+'-01T12:00Z').toLocaleString('en-US',{month:'long',year:'numeric',timeZone:'UTC'}):monthName(key);
const topicsEN={'Aperturas':'Openings','Finales de partida':'Endgames','Táctica y retos':'Puzzles and tactics','Torneos y actualidad':'Events and news','Figuras del ajedrez':'Chess players','Rápidas y blitz':'Speed chess','Aprendizaje y nivel':'Learning and rating','Humor y comunidad':'Humor and community','Otros temas de ajedrez':'General chess'};
function labels(en=false){
 if(!en)return {kinds,goals,objectives,topics:db.topics};
 return {
  kinds:['Build on a hit','Make the most of growth','Review the format','Suggest a stream','Plan a test','Fill in missing data'],
  goals:{reach:'Typical reach',react:'Engagement per view',live:'Live streams · ChessTV',growth:'Performance growth'},
  objectives:{reach:'Median views per video',react:'Median interactions per 1,000 views',live:'Median average viewer count per stream',growth:'Change in median views compared with last month'},
  topics:db.topics.map(name=>Object.hasOwn(topicsEN,name)?topicsEN[name]:name)
 };
}
function candidates(active,goal,channel,theme='any',minN=5){
 if(!ranked())return [];
  let network=filterNet()||channel;
 const all=[];
 for(let o of active){
  let v=insight(o),show=goal==='live',k=show?9:6;
  let filter=p=>p[2]===network&&p[k]!=null&&(show||theme==='any'||topic(p)===+theme)&&(goal!=='react'||(p[6]>=100&&p[7]!=null));
  let a=(show?v.streams:v.clips).filter(filter),prior=(show?v.then.streams:v.then.clips).filter(filter);
  let choices=[];
  for(let [key,items] of groupedBy(a,groupKey)){
   if(items.length<minN)continue;
   const val=p=>goal==='react'?1000*p[7]/p[6]:p[k];
   let p=best(items,val),base=med(items.map(val)),last=prior.filter(q=>groupKey(q)===key),before=med(last.map(val));
   if(goal==='growth'&&(last.length<minN||!(before>0)||base<=before))continue;
   if(base<=0)continue;
   let score=goal==='growth'?100*(base/before-1):base;
   choices.push({p,n:items.length,base,score,before,prevN:last.length,o})
  }
  if(choices.length)all.push(best(choices,x=>x.score))
 }
 return all.sort((a,b)=>b.score-a.score||b.n-a.n)
}

const ranked=()=>!['ALL','OT'].includes(market);
function trends(active){
 if(!ranked())return [];
 const last=rows(prev(m)),signals=detect(active);
 const clips=a=>a.flatMap(o=>uniqueClips(o.ps).map(p=>({p,o,key:JSON.stringify([o.n,p[1],p[2]]),t:topic(p)})));
 const now=clips(active),before=clips(last),a=new Set(now.map(i=>i.key)),b=new Set(before.map(i=>i.key));
 const current=now.filter(i=>b.has(i.key)),prior=before.filter(i=>a.has(i.key));
 let rankedTopics=topics.map(([title],i)=>{
  let seen=now.filter(x=>x.t===i),cur=current.filter(x=>x.t===i),pre=prior.filter(x=>x.t===i),makers=new Set(cur.map(x=>x.o.n)).size;
  let shift=cur.length+pre.length>=5&&current.length>=15&&prior.length>=15?100*(cur.length/current.length-pre.length/prior.length):null;
  let source=best([...groupedBy(cur,r=>r.o.n).values()],a=>a.length),share=source?source.length/cur.length:0;
  return {i,title,seen,cur,pre,makers,shift,share,source,leader:best(seen,x=>x.p[6]),hits:signals.filter(z=>topic(z.p)===i)}
 }).filter(x=>x.seen.length||x.pre.length).sort((a,b)=>(b.shift??-101)-(a.shift??-101)||b.seen.length-a.seen.length);
return rankedTopics
}
const compactName=x=>fold(x).replace(/[^\p{L}\p{N}]/gu,'');
const networks=new Set(), markets=new Set();
for(const k of months()){
 getRows(db.months[k]).forEach((o,i)=>{
   o.i=i;
   markets.add(o.market);
   const handles=new Set();
   for(const p of o.ps){networks.add(p[2]);handles.add(p[1]);}
   o.handles=[...handles];
   o.label=o.alias?.name||o.channel||o.n;
   o.search=compactName([o.n,o.channel,o.alias?.name,o.alias?.instagram,...handles].join(' '));
 });
}
function filters(month,group,platform){
 m=month;market=group;network=platform;
}
function rows(key=m,full=false){
 return (db.months[key]?.rows||[]).filter(o=>market==='ALL'||o.market===market)
  .map(o=>({...o,ps:o.ps.filter(p=>(!network||network===p[2])&&(full||thematic(p)))})).filter(o=>o.ps.length);
}
function totals(posts){
 const clips=uniqueClips(posts),streams=posts.filter(live);
 return {views:agg(clips,6),n:clips.length,hours:agg(streams,8),s:streams.length,interactions:agg(posts,7),
    median:med(clips.map(p=>p[6])),audience:med(streams.map(p=>p[9]).filter(x=>x!=null)),count:posts.length};
}
function timeline(person=null){
 // Calendar months, including gaps. A missing month is never a zero or
 // a reason to compare two non-consecutive months.
 const keys=[],first=months()[0];
 for(let k=m;k>=first&&keys.length<12;k=prev(k))keys.unshift(k);
 return keys.map(k=>{
   if(!db.months[k])return {k,missing:true,creators:null,views:null,n:null,hours:null,s:null,interactions:null};
   const a=person?getRows(db.months[k]).filter(o=>o.n===person.n).map(o=>({...o,ps:o.ps.filter(p=>thematic(p)&&(!network||network===p[2]))})).filter(o=>o.ps.length):rows(k);
   return {k,creators:a.length,...totals(a.flatMap(o=>o.ps))};
 });
}
function agenda(active){
 return active.map(o=>({o,v:insight(o)})).filter(x=>x.v.chosen).sort((a,b)=>a.v.kind-b.v.kind||
    (a.v.kind===0?b.v.chosen.multiple-a.v.chosen.multiple:
     a.v.kind<=2?Math.abs(b.v.chosen.change)-Math.abs(a.v.chosen.change):b.v.chosen.n-a.v.chosen.n));
}
const outreach=outreachLab({db,prev,metric,date,net,med,uniqueClips,groupKey,live,formatLabel,monthLabel,ranked,monthKey});
return {outreach,annualSource:()=>db,months,networks,markets,filters,rows,totals,timeline,agenda,detect,trends,insight,monthlyReport,zipReports,reportFile,
 monthKey,filterNet,market:()=>market,ranked,monthName,monthLabel,labels,matchLabel,formatLabel,prev,metric,net,compactName,esc,date,groupedBy,
 kinds,reason,experiment,draftText,candidates,goals,objectives,tests,topics:db.topics,med,agg,uniqueClips,
 snapshot:()=>db.months[m].date,allPosts:o=>db.months[m].rows[o.i].ps.filter(p=>!network||network===p[2])};
}


// Outreach is computed from the unlocked edition in this tab. Headlines are
// evidence of a subject, never a transcript or a claim about a creative cause.
function outreachLab({db,prev,metric,date,net,med,uniqueClips,groupKey,live,formatLabel,monthLabel,ranked,monthKey}){
 const memo=new WeakMap(),markets=new Map(),classified=new WeakMap();
 const words=p=>String(p[12]||'').replace(/(?:https?:\/\/|(?:www\.|go\.)[\w.-]+\.)\S+|(?:^|\s)[@#]\S+/gi,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
 const clean=p=>words(p).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const tests=[
  ['courtesy',/no ha pulsado|pulsar (?:el |tu )?reloj|le avisarias|forgot (?:to hit|to press)|would you tell|forgot (?:the|their) clock/],
  ['identity',/te identificas|juegas como|cual es tu nivel|tipos de (?:jugadores|ajedrecistas)|que tipo de (?:jugador|ajedrecista)|what(?:'s| is) your (?:chess )?level|which (?:one|player) are you|types of chess players/],
  ['flashback',/os acordais|te acuerdas|recuerdas|hace \d+ anos|remember when|do you remember|years ago|throwback/],
  ['tandem',/\b(hand\s*(?:&|and|y)\s*brain|parejas de ajedrez|ajedrez por parejas)\b/],
  ['host',/multiple challengers|hosting (?:a )?(?:gm|simul)|giving a simul/],
  ['exhibition',/simultan|multiple challengers|simul\b|contra (?:todos|varios|[1-9]\d* (?:rivales|jugadores))/],
  ['pieces',/valor de las piezas|piece values?|worth (?:a|the) (?:rook|knight|bishop)/],
  ['attack',/\b(ataqu[e]+|ataca\w*|attack\w*|angriff|attaque|ataque|en prise)\b/],
  ['forecast',/apuesta|pronostic|predicc|prediction|predict|who will win|quien ganara/],
  ['gambit',/\b(gambit\w*|gambito)\b/],
  ['sacrifice',/\b(sacrifi\w*|sacrifi[cz]\w*|opfer\w*)\b/],
  ['shared',/solo si eres|solo los que|only chess players|only if you play/],
  ['comic',/solo si eres|yo jugando|cuando (?:juegas|sabes|tu |te )|mi rival|my opponent|when (?:you|your)|pov\b|jajaja|humor|comedy|meme|😂|🤣|🙈/u],
  ['community',/seguidores|suscriptores|comunidad|viewer\w*|followers|subscribers|chat decides|partida de un alumno/],
  ['clock',/\b(reloj|apuros de tiempo|sin tiempo|time trouble|time scramble|flagged|clock|blitz|bullet|zeitnot)\b/],
  ['finish',/\b(perfect game|partida perfecta|remate|jaque mate|checkmate|mate en \d|mate in \d)\b/],
  ['lesson',/\b(elo|errores?|mistakes?|entren\w+|principiante\w*|aprende|beginner\w*|training|practi[sc]e|lesson\w*|improve|rating|nivel)\b/],
  ['event',/\b(torneo|campeonato|mundial|tournament|championship|candidatos|candidates|fide|festival|olympiad)\b/],
  ['people',/\b(carlsen|caruana|magnus|gukesh|sindarov|hikaru|nakamura|kasparov|fischer|capablanca|faustino oro|polgar|firouzja|nepomniachtchi|ding liren|karpov|kramnik|mikhail tal|praggnanandhaa|leontxo)\b/],
  ['question',/[?¿]/]
 ];
 const thematic=['opening','ending','tactic','event','people','clock','lesson','comic'];
 const names={
  courtesy:['dilemas de juego limpio','fair play dilemmas'],identity:['tipos de jugador y nivel','player types and skill levels'],
  flashback:['historias del pasado','chess memories'],tandem:['ajedrez por parejas','team chess'],host:['exhibiciones','exhibitions'],exhibition:['simultáneas','simuls'],
  pieces:['valor de las piezas','piece values'],attack:['ataques','attacking play'],forecast:['pronósticos','predictions'],
  gambit:['gambitos','gambits'],sacrifice:['sacrificios','sacrifices'],comic:['situaciones de humor','humorous situations'],
  shared:['humor entre ajedrecistas','chess in-jokes'],community:['participación de la comunidad','community participation'],clock:['apuros de tiempo y blitz','time pressure and blitz'],
  finish:['remates','finishing moves'],lesson:['aprendizaje y nivel','learning and rating'],event:['torneos y actualidad','events and news'],
  people:['figuras del ajedrez','chess personalities'],question:['textos con pregunta','captions with a question'],
  opening:['aperturas','openings'],ending:['finales','endgames'],tactic:['táctica y retos','tactics and puzzles']
 };
 function tags(p){
  if(classified.has(p))return classified.get(p);
  const s=clean(p),keys=new Set(tests.filter(([,re])=>re.test(s)).map(([key])=>key));
  if(thematic[p[0]])keys.add(thematic[p[0]]);
  classified.set(p,keys);return keys;
 }
 const metricFor=(p,rate)=>rate?(p[6]>=100&&p[7]!=null?1000*p[7]/p[6]:null):p[live(p)?9:6];
 const measured=(items,rate)=>items.filter(p=>Number.isFinite(metricFor(p,rate)));
 const middle=(items,rate)=>med(items.map(p=>metricFor(p,rate)));
 const keyOf=p=>JSON.stringify([p[2],p[5]]);
 const sampleKey=p=>live(p)?JSON.stringify([p[1],p[3]]):p[4]||JSON.stringify([p[1],p[3]]);
 const unique=items=>[...new Map(items.map(p=>[sampleKey(p),p])).values()];
 // Index one market/month window once. Every observation is compared only
 // with other subjects on its own account, platform, format and month.
 function index(end,market){
  const key=JSON.stringify([end,market]);
  if(markets.has(key))return markets.get(key);
  const sets=new Map();
  for(let k=end,i=0;i<3;i++,k=prev(k)){
   for(const o of db.months[k]?.rows||[]){
    if(o.market!==market)continue;
    const groups=new Map();
    for(const p of o.ps){
     if(p[0]===-1||metricFor(p,false)==null)continue;
     const id=groupKey(p);
     if(!groups.has(id))groups.set(id,[]);
     groups.get(id).push(p);
    }
    for(const raw of groups.values()){
     if(raw.length<5)continue;
     const items=live(raw[0])?unique(raw):uniqueClips(raw);
     if(items.length<5)continue;
     const fk=keyOf(items[0]);
     if(!sets.has(fk))sets.set(fk,[]);
     const stats=[];
     for(const rate of live(items[0])?[false]:[false,true]){
      const valid=measured(items,rate);
      if(valid.length<5)continue;
      const byTag=new Map();
      for(const p of valid)for(const tag of tags(p)){
       if(!byTag.has(tag))byTag.set(tag,[]);
       byTag.get(tag).push(p);
      }
      for(const [tag,posts] of byTag){
       const rest=valid.filter(p=>!tags(p).has(tag));
       if(rest.length<3)continue;
       const base=middle(rest,rate);
       if(!(base>0))continue;
       stats.push({tag,rate,posts,base});
      }
     }
     sets.get(fk).push({name:o.n,handle:items[0][1].toLowerCase(),items,stats,k});
    }
   }
  }
  if(markets.size>=4)markets.delete(markets.keys().next().value);
  markets.set(key,sets);return sets;
 }
 function peers(v,all=false){
  const b=v.chosen,o=v.now.o,market=o.market,end=v.now.m;
  if(!ranked()||!market||market==='OT')return {off:true,signals:[],n:0};
  const data=index(end,market).get(keyOf(b.p))||[];
  const history=all?[]:v.h.slice(-3);
  const own=new Set(history.flatMap(x=>x.ps.filter(p=>keyOf(p)===keyOf(b.p)).map(p=>p[1].toLowerCase())));
  const links=new Set(history.flatMap(x=>x.ps.map(sampleKey)));
  const collected=new Map(),creators=new Set(),owners=new Map(),urlOwners=new Map(),ownResults=new Map();
  for(const a of data){
   if(!owners.has(a.handle))owners.set(a.handle,new Set());
   owners.get(a.handle).add(a.name);
   for(const p of a.items){
    const id=sampleKey(p);
    if(urlOwners.has(id)&&urlOwners.get(id)!==a.name)urlOwners.set(id,null);
    else if(!urlOwners.has(id))urlOwners.set(id,a.name);
   }
  }
  for(const a of data){
   if(owners.get(a.handle).size!==1)continue;
   // Use exactly the same normalization for the target as for its peers.
   // A creator may have multiple handles on a platform. Keep them separate.
   if(!all&&a.name===o.n){
    if(a.handle!==b.p[1].toLowerCase()||a.items.some(p=>urlOwners.get(sampleKey(p))!==a.name))continue;
    for(const {tag,rate,posts,base} of a.stats){
     const id=tag+Number(rate);
     if(!ownResults.has(id))ownResults.set(id,new Map());
     const sample=ownResults.get(id);
     for(const p of posts)if(!sample.has(sampleKey(p)))sample.set(sampleKey(p),metricFor(p,rate)/base);
    }
    continue;
   }
   if(own.has(a.handle))continue;
   if(a.items.some(p=>links.has(sampleKey(p))||urlOwners.get(sampleKey(p))!==a.name))continue;
   creators.add(a.name);
   for(const {tag,rate,posts,base} of a.stats){
    const id=tag+Number(rate);
    if(!collected.has(id))collected.set(id,{tag,rate,by:new Map()});
    const {by}=collected.get(id);
    if(!by.has(a.name))by.set(a.name,new Map());
    const seen=by.get(a.name);
    for(const p of posts)if(!seen.has(sampleKey(p)))seen.set(sampleKey(p),{p,ratio:metricFor(p,rate)/base});
   }
  }
  const signals=[];
  for(const {tag,rate,by} of collected.values()){
   const groups=[...by.values()].filter(g=>g.size>=2).map(g=>[...g.values()]);
   if(groups.length<3)continue;
   const ratios=groups.map(g=>med(g.map(r=>r.ratio))),ratio=med(ratios),up=ratios.filter(x=>x>1).length;
   const supported=ratio>=1.15&&up/groups.length>=.6;
   const examples=groups.flat().sort((a,b)=>Math.abs(a.ratio-ratio)-Math.abs(b.ratio-ratio));
   const self=ownResults.get(tag+Number(rate));
   const personal=self?.size>=3?{n:self.size,ratio:med([...self.values()])}:null;
   const conflict=!!(supported&&personal&&personal.ratio<1);
   signals.push({tag,rate,n:groups.length,count:examples.length,ratio,up,supported,personal,conflict,example:examples.find(x=>x.p[4])?.p||examples[0].p});
  }
  signals.sort((a,b)=>Number(b.supported)-Number(a.supported)||b.up/b.n-a.up/a.n||b.n-a.n||b.ratio-a.ratio);
  return {signals,n:creators.size,market,start:prev(prev(end)),end};
 }

 // Each brief has a concrete creative test and a distinct question for
 // the caption. The selected subject comes from the source post, not a name.
 const briefs={
  courtesy:['¿Llamarías al árbitro?','Would you call the arbiter?',
   '¿Y si hacemos una serie de dilemas de torneo? En el siguiente, alguien toca una pieza sin querer y el rival lo ve. Corta ahí y pregunta en el texto «¿Llamarías al árbitro?». Luego puedes contar las dos versiones.',
   'How about a series of tournament dilemmas? Someone touches a piece by accident and their opponent sees it. Cut there and ask in the caption “Would you call the arbiter?” Then tell both sides of the story.',
   'Tu rival se olvida del reloj y te quedan diez segundos. ¿Le avisas igualmente?','Your opponent forgets to hit the clock and you have ten seconds left. Do you still tell them?'],
  identity:['Descubre tu estilo de juego','Find your playing style',
   '¿Hacemos un test de estilo? Enseña tres posiciones para elegir entre atacar, cambiar piezas o mejorar la posición. Al final, que cada uno descubra qué tipo de jugador ha sido.',
   'How about a playing style quiz? Show three positions and let people choose an attack, a trade or a quiet move. Reveal their playing style at the end.',
   'Cuando vas ganando, ¿cambias damas o buscas el mate?','When you’re ahead, do you trade queens or go for mate?'],
  flashback:['La partida detrás de la historia','The game behind the story',
   '¿Te apetecería volver a esa partida y contarla sin dar los nombres? Muestra primero la jugada que cambió la evaluación y deja la historia de los protagonistas para el final.',
   'Would you revisit that game without naming the players? Show the move that changed the evaluation first, then tell the story behind it.',
   '¿De qué partida te acuerdas más por lo que pasó fuera del tablero que por las jugadas?','Which game do you remember more for what happened off the board than for the moves?'],
  tandem:['Cambio de papeles en parejas','Trading roles in hand and brain',
   '¿Y si repetís una posición intercambiando los papeles? Enseñad las dos jugadas y contad en qué momento dejasteis de entenderos.',
   'Would you replay one position with your roles reversed? Show both moves and explain where your plans diverged.',
   'Si tu pareja dice «caballo», ¿sabrías a cuál de los dos se refiere?','If your teammate says “knight”, would you know which one they mean?'],
  host:['La mesa más difícil de la noche','The toughest board of the night',
   'Si puedes volver a hablar con el protagonista de la exhibición, ¿le preguntarías en qué mesa tuvo que detenerse más tiempo? Podrías reconstruir esa posición y dejarnos probarla.',
   'If you can catch up with the player who gave the exhibition, could you ask which board made them stop the longest? Recreate that position and let us try it.',
   '¿En qué mesa habrías invertido más tiempo?','Which board would have taken most of your time?'],
  exhibition:['La simultánea desde el otro lado','The other side of a simul',
   '¿Le darías la palabra a uno de los rivales? Que cuente qué estaba preparando mientras el maestro recorría las otras mesas. Después, volved juntos a ese momento.',
   'Could one of the challengers tell us what they were preparing while the master visited the other boards? Revisit that moment together.',
   'Si pudieras hacerle una sola pregunta al maestro después de la partida, ¿cuál sería?','If you could ask the master one question after the game, what would it be?'],
  pieces:['Cuando el caballo vale más que la torre','When a knight is worth more than a rook',
   '¿Mostrarías dos posiciones con el mismo material? En una, un caballo domina a una torre. Mueve un solo peón en la otra y enseña cómo cambia la valoración.',
   'Could you show two positions with the same material? In one, a knight dominates a rook. Change one pawn in the other and show how the evaluation changes.',
   '¿En qué posición rechazarías ganar una torre por un caballo?','When would you turn down the chance to win a rook for a knight?'],
  attack:['Salva al rey que está bajo ataque','Save the king under attack',
   '¿Y si das la vuelta al tablero y nos pones en la piel del defensor? Retrocede hasta la última oportunidad de frenar el ataque y enseña la defensa que más te costó encontrar.',
   'What if you flip the board and put us in the defender’s seat? Go back to the last chance to stop the attack and show the defense you found hardest to spot.',
   '¿En qué jugada empezarías a preocuparte por tu rey?','At which move would you start worrying about your king?'],
  forecast:['Revisar el pronóstico','Revisit the prediction',
   '¿Recuperas tu pronóstico y eliges una posición que te hizo cambiar de opinión? Me gustaría ver juntos el corte original y lo que piensas ahora.',
   'Would you revisit your prediction with a position that changed your mind? It would be fun to see the original take alongside your view now.',
   '¿Qué partida te hizo cambiar de favorito?','Which game made you change your pick?'],
  gambit:['La mejor respuesta al gambito','How to meet the gambit',
   '¿Y si juegas contra tu propio gambito? Muestra primero cómo funciona la trampa y después dale al rival la defensa que menos te gustaría ver.',
   'What if you play against your own gambit? Show the trap first, then give your opponent the defense you would least like to face.',
   '¿Aceptarías el peón si tuvieras que jugar las próximas cinco jugadas sin pensar?','Would you take the pawn if you had to play the next five moves instantly?'],
  sacrifice:['El sacrificio que casi funciona','The sacrifice that almost works',
   '¿Comparas un sacrificio correcto con otro casi idéntico que pierde? Guarda para el final el detalle que hace que uno funcione.',
   'Could you compare a sound sacrifice with an almost identical losing one? Save the detail that makes one work for the reveal.',
   '¿Qué tendría que cambiar para que aceptaras el sacrificio?','What would have to change for you to take the sacrifice?'],
  comic:['Lo que pienso y lo que juego','What I think and what I play',
   '¿Grabarías dos versiones de la misma jugada? En la primera escuchamos tu cálculo de gran maestro. En la segunda vemos lo que terminaste jugando con cinco segundos.',
   'Would you film the same move twice? First we hear the grandmaster calculation in your head. Then we see what you actually played with five seconds left.',
   '¿Qué excusa has dado alguna vez después de colgarte la dama?','What excuse have you used after hanging your queen?'],
  shared:['Solo lo entiende quien juega','Only chess players get it',
   '¿Y si haces el mismo chiste con alguien que no juega? Que intente explicar por qué te quedas mirando un tablero al terminar la partida y después enseñas la jugada que se te escapó.',
   'What about doing the joke with someone who doesn’t play? Have them guess why you’re staring at the board after the game, then reveal the move you missed.',
   '¿Qué costumbre de ajedrecista le resulta más rara a tu familia?','Which of your chess habits does your family find strangest?'],
  community:['El reto lo propone la comunidad','Let viewers set the challenge',
   '¿Le pedirías a alguien de tu comunidad una partida que todavía le duela? Deja que explique primero su plan y luego enséñale una salida que pueda recordar.',
   'Could a viewer send in a game they still think about? Let them explain their plan first and give them a way out they can remember.',
   '¿Qué posición de una partida tuya te gustaría jugar de nuevo?','Which position from one of your games would you like to play again?'],
  clock:['La misma posición con dos relojes','One position, two clocks',
   '¿Juegas la misma posición con tres segundos y con un minuto? Me interesa ver qué amenaza dejó de ser invisible cuando tuviste tiempo.',
   'Would you play the same position with three seconds and then with a minute? Show the threat that became visible with more time.',
   'Con tres segundos, ¿darías jaques o buscarías una jugada segura?','With three seconds left, would you keep checking or play it safe?'],
  finish:['Encuentra la única escapatoria','Find the escape',
   '¿Enseñas primero el mate y rebobinas hasta donde el rival aún podía salvarse? Dale a la comunidad el bando perdedor y juega contra la mejor defensa que te propongan.',
   'Could you start at checkmate and rewind to where the opponent could still escape? Give viewers the losing side and play against their best defense.',
   '¿Cuántas jugadas antes del mate viste venir el final?','How many moves before checkmate did you see the finish?'],
  lesson:['Una rutina que se pueda copiar','A routine viewers can try',
   '¿Podrías abrir tu entrenamiento y enseñarnos un ejercicio que de verdad repites? Muéstralo una vez con tus pistas y deja un segundo ejemplo para que lo prueben solos.',
   'Would you share a training exercise you actually repeat? Guide us through one example and leave a second one for viewers to try on their own.',
   'Si solo tuvieras diez minutos al día para entrenar, ¿a qué los dedicarías?','If you had only ten minutes a day to train, how would you spend them?'],
  event:['Un resultado cambia el torneo','A result that changes the tournament',
   '¿Reconstruyes la clasificación justo antes de una decisión difícil? Enseña qué cambiaba con tablas o victoria y cómo ese dato afectaba al riesgo que convenía asumir.',
   'Could you reconstruct the standings before a tough decision? Show what a draw or a win would change and how that affects the risk worth taking.',
   'Si las tablas te aseguran un premio, ¿arriesgas para ganar el torneo?','If a draw secures a prize, would you risk it to win the event?'],
  people:['Adivina quién hizo la jugada','Guess the player',
   '¿Ocultas los nombres en dos partidas del mismo jugador? Elige una decisión muy de su estilo y otra que parezca de otra persona. Al final revela qué tienen en común.',
   'Would you hide the names in two games by the same player? Show a trademark decision and one that looks out of character, then reveal what connects them.',
   '¿Qué jugador reconocerías por una sola jugada?','Which player would you recognize from just one move?'],
  opening:['Sobrevive sin memorizar','Play beyond memorization',
   '¿Seguirías la variante hasta la primera jugada que ya no te sabes? Cuenta qué pieza quieres mejorar y cómo encuentras el plan sin memoria.',
   'Could you play the line up to the first move you don’t remember? Explain which piece needs improving and how you find a plan from there.',
   '¿En qué jugada de esta apertura se te acaba la teoría?','At which move in this opening do you run out of theory?'],
  ending:['Un peón cambia el resultado','One pawn changes the result',
   '¿Nos enseñas un final dos veces, con un peón una casilla más lejos? Deja que la gente decida en cuál se gana antes de demostrarlo.',
   'Could you show an endgame twice with a pawn one square further up? Let viewers pick the winning version before showing why.',
   '¿Qué peón moverías una casilla para salvar este final?','Which pawn would you move one square to save this endgame?'],
  tactic:['La trampa dentro del problema','The trap inside the puzzle',
   '¿Empezamos por la solución equivocada más tentadora? Enseña el recurso del rival y deja unos segundos para encontrar la jugada correcta.',
   'Could you start with the most tempting wrong solution? Show the opponent’s resource and pause for viewers to find the right move.',
   '¿Qué respuesta del rival estropea tu primera idea?','Which reply ruins your first idea?'],
  question:['La respuesta más inesperada','The unexpected answer',
   '¿Retomas la pregunta y escoges una respuesta que te haya hecho pensar? Pruébala sobre el tablero y cuenta en qué momento cambia tu opinión.',
   'Could you revisit your question with a reply that made you think? Try it on the board and explain where your opinion changes.',
   '¿Qué respuesta defenderías aunque nadie más la haya elegido?','Which answer would you defend even if nobody else picked it?'],
  story:['El momento que no se vio','The moment we missed',
   '¿Contarías qué pasó justo antes de ese momento? Empieza por el desenlace y vuelve atrás para enseñar el detalle que le da otro sentido.',
   'Would you tell us what happened just before that moment? Start with the outcome and rewind to the detail that changes its meaning.',
   '¿Qué parte de esta historia te gustaría ver desde el otro lado?','Which part of this story would you like to see from the other side?'],
  live:['El chat dirige la primera partida','Let chat play the first game',
   '¿Abrirías el siguiente directo con una partida dirigida por el chat? Déjales elegir el plan y reserva el cierre para revisar juntos la decisión más discutida.',
   'Would you open your next stream with a game directed by chat? Let them pick the plan and save the ending to revisit the most debated decision.',
   '¿Qué apertura queréis que juegue sin salir de la línea que elija el chat?','Which opening should I play entirely on chat’s instructions?']
 };

 function style(p){
  return [...tags(p)].find(key=>key!=='question')||[...tags(p)][0]||'story';
 }
 function split(items,key,rate){
  const valid=measured(items,rate),a=valid.filter(p=>tags(p).has(key)),b=valid.filter(p=>!tags(p).has(key));
  if(a.length<3||b.length<3||!(middle(b,rate)>0))return null;
  return {key,rate,n:a.length,rest:b.length,base:middle(b,rate),median:middle(a,rate)};
 }
 function options(v){
  const key=ranked()?'scoped':'unscoped';
  if(!memo.has(v))memo.set(v,{});
  const cached=memo.get(v);
  if(cached[key])return cached[key];
  const b=v.chosen,items=unique(b.valid),market=peers(v),best=b.p;
  const byStrength=items.slice().sort((a,c)=>c[b.k]-a[b.k]);
  const support=market.signals.filter(x=>x.supported);
  const ownTag=style(best);
  const compatible=(p,tag)=>tags(p).has(tag)||tag==='comic'&&tags(p).has('shared');
  const relevant=(p,tag)=>support.find(r=>!r.rate&&r.tag===tag)||
   support.find(r=>!r.rate&&compatible(p,r.tag)&&r.tag!=='question')||
   support.find(r=>!r.rate&&compatible(p,r.tag));
  const result=[];
  // A single standout is a starting point. Only call a pattern repeated
  // if there are at least three examples and three other observations.
  const comparisons=Object.keys(names).map(k=>split(items,k,false)).filter(Boolean)
   .sort((a,c)=>c.median/c.base-a.median/a.base);
  const lead=comparisons.find(x=>x.key===ownTag&&x.median>x.base)||
   comparisons.find(x=>tags(best).has(x.key)&&x.median/x.base>=1.15);
  const primary=b.s&&ownTag==='story'?'live':ownTag;
  const mainSignal=ownTag==='courtesy'&&tags(best).has('question')?
   support.find(x=>!x.rate&&x.tag==='question')||relevant(best,ownTag):relevant(best,ownTag);
  result.push({role:'own',p:best,code:primary,local:lead,signal:mainSignal});
  // Prefer proven fit, then a different experiment motivated by the market.
  const choices=[];
  for(const entry of support){
   if(entry===mainSignal||entry.rate||entry.conflict)continue;
   const hit=byStrength.find(p=>compatible(p,entry.tag));
   const test=entry.tag==='question';
   if(!hit&&!test)continue;
   const p=test?(ownTag==='finish'||ownTag==='shared'?byStrength.find(x=>x!==best&&style(x)!==ownTag&&style(x)!=='story'&&x[b.k]>=b.base)||best:best):hit;
   const code=test?style(p):entry.tag;
   if(!test&&(code===primary||code==='comic'&&primary==='shared'))continue;
   const local=split(items,entry.tag,false);
   if(local&&local.median/local.base<.8)continue;
   const score=(test?2:hit?3:0)+(local&&local.median>local.base?1:0)+entry.up/entry.n;
   choices.push({p,code,role:'market',signal:entry,local,test,score});
  }
  const marketPick=choices.sort((a,c)=>c.score-a.score)[0];
  if(marketPick)result.push(marketPick);
  const rates=measured(items,true);
  if(!b.s&&rates.length>=5){
   const rankedRates=rates.filter(p=>p[6]>=Math.max(100,b.base*.25)&&p[7]>0&&!/\b(escribeme|te lo envio|dm me|link in bio|inscri[bv]|signup|sign up)\b/i.test(clean(p))&&!result.some(r=>r.p===p))
    .sort((a,c)=>metricFor(c,true)-metricFor(a,true));
   const p=rankedRates.find(p=>metricFor(p,true)>1.15*middle(rates,true)&&!result.some(r=>r.code===style(p)))||
    rankedRates.find(p=>metricFor(p,true)>1.15*middle(rates,true));
   if(p&&middle(rates,true)>0)result.push({role:'participation',p,code:style(p),rate:metricFor(p,true),rateBase:middle(rates,true),rateN:rates.length,
    signal:support.find(r=>r.rate&&!r.conflict&&compatible(p,r.tag))});
  }
  // With sparse data, ask the creator a useful question or suggest a
  // low-cost comparison. A possible collaborator is never promised.
  if(result.length<3){
   const next=byStrength.find(p=>!result.some(r=>r.code===style(p)||r.p===p)&&style(p)!=='story'&&p[b.k]>=b.base);
   if(next)result.push({role:'contrast',p:next,code:style(next),signal:relevant(next,style(next))});
   else result.push({role:b.s?'live':'partner',p:best,code:primary});
  }
  if(result.length<3)result.push({role:'listen',p:best,code:primary});
  return cached[key]={result,market};
 }
 function short(p){
  const title=words(p).replace(/^[^\p{L}\p{N}¿¡]+/u,'').replace(/[\s.·,;:–—-]+$/u,'');
  if(title.length<5)return '';
  return title.length>68?title.slice(0,68).replace(/\s+\S*$/,'').replace(/[\uD800-\uDBFF]$/,'')+'…':title;
 }
 function editorial(v,en){
  const ed=db.editorial;
  if(ed?.month!==v.now.m)return '';
  return ed.rows?.find(x=>x[0]===v.now.o.n)?.[en?2:1]||'';
 }
 function overview(agenda,en=false){
  if(!ranked()||!agenda.length)return null;
  const byFormat=new Map();
  for(const {v} of agenda){
   const k=keyOf(v.chosen.p);
   if(!byFormat.has(k))byFormat.set(k,{v,count:0});
   byFormat.get(k).count++;
  }
  const {v}=Array.from(byFormat.values()).sort((a,b)=>b.count-a.count)[0];
  const sample=peers(v,true),p=v.chosen.p;
  const rows=sample.signals.filter(x=>x.supported).slice(0,4).map(x=>({
   ...x,label:names[x.tag][+en],unit:x.rate?(en?'interactions per 1,000 views':'interacciones por 1.000 vistas'):
    live(p)?(en?'average viewers':'espectadores medios'):(en?'views':'vistas')
  }));
  return {...sample,rows,platform:net(p[2]),format:formatLabel(p[5],en)};
 }
 function describe(v,en=false,which=0){
  if(!v?.chosen)return null;
  const {result,market}=options(v),r=result[which]||result[0],{p,role,code,local,signal}=r;
  const t=(a,b)=>en?b:a,n=x=>metric(x,en),label=key=>names[key]?.[+en]||'';
  const b=v.chosen,s=v.now.o,when=monthLabel(v.now.m,en),format=formatLabel(p[5],en);
  const source=net(p[2])+' · '+format+' · '+date(p,en);
  const measure=b.s?t('espectadores medios','average viewers'):t('vistas','views');
  const units=rate=>rate?t('interacciones por 1.000 vistas','interactions per 1,000 views'):measure;
  const topic=briefs[code]||briefs.story;
  const namesByRole={
   own:t('Su contenido','Their content'),market:t('Mercado','Market'),participation:t('Interacción','Engagement'),
   contrast:t('Otro tema','Another subject'),partner:t('Colaboración','Collaboration'),live:t('Directo','Live test'),listen:t('Preguntar','Ask first')
  };
  const buttonNames=result.map(x=>namesByRole[x.role]);
  const title=signal?.conflict&&code==='courtesy'?t('Un dilema contado desde ambos lados','One dilemma, two perspectives'):
   role==='participation'?t('Dar voz a los seguidores','Give viewers a voice'):
   role==='partner'?t('Dos miradas sobre la misma historia','Two perspectives on the same story'):
   role==='live'?t('Una sección fija en directo','A recurring live segment'):
   role==='listen'?t('Averiguar qué quiere repetir','Find out what they want to repeat'):
   r.test?t('Una pregunta para la comunidad','A question for the audience'):topic[+en];
  const caption=short(p),ref=caption?'«'+caption+'»':(b.s?t('el directo del ','the stream on '):t('la publicación del ','the post on '))+date(p,en);
  const alias=s.alias?.name||s.channel;
  const greetingName=(alias||p[1]).replace(/^@/,'').trim().replace(/\s+\|\s+.*$/,'');
  const greeting=(en?'Hi ':'¡Hola, ')+greetingName+'!';
  let claim=source+' · '+n(p[b.k])+' '+measure+'.';
  if(role==='participation')claim+=' '+n(r.rate)+' '+units(true)+t(' frente a una mediana de ',' against a median of ')+n(r.rateBase)+' (n = '+r.rateN+').';
  else if(local)claim+=' '+t('Mediana para ','Median for ')+label(local.key)+' (n = '+local.n+') · '+n(local.median)+t(' frente a ',' vs ')+n(local.base)+t(' en el resto',' for the rest')+' (n = '+local.rest+').';
  else if(b.n<3)claim+=' '+t('Solo hay '+b.n+' observaciones. Es una idea exploratoria.','Only '+b.n+' observations. Treat this as exploratory.');
  else claim+=' '+t('Mediana de la cuenta en este formato','Account median for this format')+' · '+n(b.base)+' (n = '+b.n+').';
  const context=t('En ','In ')+when+', ';
  const reached=b.s?t(' tuvo una media de ',' averaged '):t(' llegó a ',' reached ');
  const reach=ref+reached+n(p[b.k])+' '+measure+t(' en ',' on ')+net(p[2])+'.';
  let lead=context+reach;
  if(role==='participation')lead=context+ref+t(' consiguió ',' earned ')+n(r.rate)+' '+units(true)+t(' en ',' on ')+net(p[2])+'.';
  else if(local&&local.median>local.base&&v.kind!==0)
   lead=context+t('destacaron tus publicaciones sobre ','your posts about ')+label(local.key)+
    (en?' stood out. I was thinking of ':' en '+net(p[2])+'. Me acordé de ')+ref+'.';
  else if(v.kind===2||b.n<3||role==='listen')
   lead=t('Estuve mirando lo que publicaste en ','I looked through your ')+
    (en?when+' posts on '+net(p[2])+'. '+ 'I was curious about ':net(p[2])+' en '+when+'. Me llamó la atención ')+ref+'.';
  if(role==='own'&&!b.s){
   if(code==='courtesy'&&/pulsado|reloj|clock/.test(clean(p))){
    lead=t('El vídeo del reloj de '+when+' llegó a '+n(p[b.k])+' vistas en '+net(p[2])+'. Me quedé pensando en tu pregunta.',
     'Your clock post from '+when+' reached '+n(p[b.k])+' views on '+net(p[2])+'. Your question stuck with me.');
   }else if(v.kind===0&&code==='attack'){
    lead=t('De tus '+b.n+' publicaciones en este formato en '+when+', la del ataque fue la más vista. '+ref+' llegó a '+n(p[b.k])+' vistas.',
     'Of your '+b.n+' posts in this format in '+when+', the attack came out on top. '+ref+' reached '+n(p[b.k])+' views.');
   }else if(v.kind===1){
    lead=t('En '+when+' tu mediana en '+net(p[2])+' subió un '+n(b.change)+' %. Me gustó especialmente la idea de '+ref+'.',
     'Your median on '+net(p[2])+' rose '+n(b.change)+'% in '+when+'. I especially liked the idea behind '+ref+'.');
   }else if(b.n<3){
    lead=t('Vi '+ref+' entre tus publicaciones de '+when+'. Me gustaría saber qué te parecería darle otra vuelta.',
     'I noticed '+ref+' among your '+when+' posts. I’d love your take on a follow-up.');
   }
  }
  let pitch=topic[2+Number(en)];
  if(r.test){
   pitch=t('¿Probamos a abrir el texto de la siguiente publicación con esta pregunta?','Could we start the next caption with this question?')+
    '\n“'+topic[4+Number(en)]+'” '+t('Me gustaría que dieras tu respuesta al final.','I’d love to hear your own answer at the end.');
  }else if(role==='participation'){
   pitch=t('¿Te apetece pedir a la gente que mande sus propias versiones? Podrías elegir dos respuestas que se contradigan y probarlas en la siguiente entrega.',
    'Would you invite viewers to send their own versions? Pick two opposing replies and put them to the test in your next piece.');
  }else if(role==='partner'){
   pitch=t('¿Con quién te gustaría volver a contar esa historia? Podríais preparar cada uno vuestra versión sin ver la del otro y comparar el resultado. Si te interesa, puedo ayudarte a buscar a la persona adecuada.',
    'Who would you like to retell that story with? Each of you could prepare a version without seeing the other’s, then compare them. I can help find someone if you’re interested.');
  }else if(role==='live'){
   pitch=t('¿Te apetecería reservar los diez últimos minutos de dos directos para revisar partidas del chat? Podríamos comparar la audiencia con dos emisiones de la misma franja.',
    'Would you save the last ten minutes of two streams for viewer game reviews? We could compare the audience with two streams in the same time slot.');
  }else if(role==='listen'){
   pitch=t('¿Qué parte de la preparación disfrutaste más? Si pudieras repetirla con ayuda de Chess.com, ¿qué te gustaría que te facilitáramos?',
    'What did you enjoy most about making it? If you did it again with help from Chess.com, what would you like us to help with?');
  }else if(role==='contrast')pitch=t('Para variar un poco, se me ocurre otra vía. ','Here’s a different direction to try. ')+pitch;
  if(b.s&&role==='own'&&primaryNeedsChat(code))pitch+=t(' Haz que el chat vote antes de enseñar tu respuesta.','Let chat vote before you reveal your answer.');
  if(role==='participation'&&code!=='story')pitch=t('Se me ocurre pedir respuestas a esta pregunta','I’d invite replies to this question')+' — “'+topic[4+Number(en)]+'” '+t('Podrías elegir dos opiniones opuestas y comentarlas en la siguiente entrega.','Pick two opposing views and discuss them in your next piece.');
  if(signal?.conflict&&code==='courtesy')
   pitch=t('¿Te apetece hacer una serie de dilemas de torneo? Una escena podría empezar cuando alguien toca una pieza sin querer. Primero vemos lo que piensa quien la ha tocado y después lo que se imagina su rival. ¿Lo probarías?',
    'How about a series of tournament dilemmas? Someone touches a piece by accident. First we hear what’s going through their head, then what the opponent thinks just happened. Would you try it?');
  else if(signal?.conflict&&code==='question')pitch=briefs.story[2+Number(en)];
  const draft=greeting+' '+lead+'\n\n'+pitch;
  const marketText=signal?
   label(signal.tag)+' · '+signal.up+'/'+signal.n+t(' creadores superaron su referencia',' creators beat their baseline')+
    ' · '+signal.ratio.toLocaleString(en?'en-US':'es-ES',{maximumFractionDigits:2})+'× '+units(signal.rate)+' · '+signal.count+t(' publicaciones',' posts'):
   market.off?t('Elige un mercado asignado para comparar perfiles.','Select an assigned market to compare creators.'):
   market.n<3?t('Faltan creadores comparables en este formato.','Too few comparable creators in this format.'):
   t('La propuesta se basa en la cuenta. No hay un patrón de mercado suficientemente claro para este enfoque.',
     'This idea draws on the account. No clear market pattern supports this angle.');
  const personalText=signal?.personal?t('En esta cuenta','On this account')+' · '+
   signal.personal.ratio.toLocaleString(en?'en-US':'es-ES',{maximumFractionDigits:2})+'× '+units(signal.rate)+' · '+
   signal.personal.n+t(' publicaciones con el mismo rasgo',' posts with the same feature')+
   (signal.conflict?t('. El perfil queda por debajo de su referencia aunque el mercado la supere. Prueba la idea a pequeña escala.','. The account is below its baseline even though peers beat theirs. Try a small test first.'):''):'';
  const metricPlan=signal?.conflict&&signal.tag==='question'&&!b.s?
   t('Alterna dos publicaciones con pregunta en el texto y dos sin ella. Mantén el tema, el formato y la franja. Compara la mediana de vistas tras siete días.',
    'Alternate two captions with questions and two without. Keep the subject, format and time slot similar. Compare median views after seven days.'):
   role==='listen'?t('Anota el interés del creador y acuerda el siguiente paso.','Record the creator’s interest and agree on a next step.'):
   b.s?t('Alterna dos directos de prueba y dos habituales en la misma franja. Compara los espectadores medios.',
    'Alternate two test streams with two usual streams in the same slot. Compare average viewers.'):
   t('Alterna dos pruebas y dos publicaciones habituales del mismo formato. Registra a los siete días la mediana de ',
    'Alternate two tests with two usual posts in this format. At seven days record median ')+
    units(role==='participation'||!!signal?.rate)+t(' de cada grupo.',' for each group.');
  if(p===b.p&&v.kind===0)claim+=' '+n(b.multiple)+t(' veces su mediana mensual.',' times the monthly median.');
  else if(p===b.p&&[1,2].includes(v.kind))claim+=' '+t('Cambio mensual de la mediana','Monthly change in median')+' · '+(b.change>0?'+':'')+n(b.change)+'%.';
  return {role,code,title,source,claim,caption,post:p,draft,pitch,buttonNames,market,marketText,personalText,signal,metricPlan,editorial:editorial(v,en),
   rows:market.signals.map(x=>({key:x.tag,label:label(x.tag),unit:units(x.rate),...x}))};
 }
 function primaryNeedsChat(code){return !['live','community'].includes(code)}
 return {describe,overview};
}
