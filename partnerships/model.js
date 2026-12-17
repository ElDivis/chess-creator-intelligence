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

function draftText(x,en=false){
 let b=x.v.chosen,p=b.p,name=p[1],link=p[4]&&/^https?:\/\//.test(p[4])?' '+p[4]:'';
 let value=metric(p[b.k],en),intro=en?'Hi '+name+'! I was looking at your '+net(p[2])+' results for '+monthLabel(monthKey(),true)+'. ':'¡Hola, '+name+'! Estaba viendo tus resultados de '+net(p[2])+' de '+monthName(monthKey())+'. ';
 let lead=b.s?(en?'Your stream on '+date(p,true)+' averaged '+value+' viewers.':'Tu directo del '+date(p)+' tuvo una media de '+value+' espectadores.'):(en?'Your post on '+date(p,true)+' reached '+value+' views.':'Tu publicación del '+date(p)+' llegó a '+value+' vistas.');
 return intro+lead+link+'\n\n'+(en?'Here is an idea to test. ':'Te propongo una prueba. ')+experiment(x.v,en)+'\n\n'+(en?'Would you like to try it together?':'¿Te apetece que lo probemos juntos?')
}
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
 return months().filter(k=>k<=m).slice(-12).map(k=>{
   const a=person?getRows(db.months[k]).filter(o=>o.n===person.n).map(o=>({...o,ps:o.ps.filter(p=>thematic(p)&&(!network||network===p[2]))})).filter(o=>o.ps.length):rows(k);
   return {k,creators:a.length,...totals(a.flatMap(o=>o.ps))};
 });
}
function agenda(active){
 return active.map(o=>({o,v:insight(o)})).filter(x=>x.v.chosen).sort((a,b)=>a.v.kind-b.v.kind||
    (a.v.kind===0?b.v.chosen.multiple-a.v.chosen.multiple:
     a.v.kind<=2?Math.abs(b.v.chosen.change)-Math.abs(a.v.chosen.change):b.v.chosen.n-a.v.chosen.n));
}
return {months,networks,markets,filters,rows,totals,timeline,agenda,detect,trends,insight,monthlyReport,zipReports,reportFile,
 monthKey,filterNet,market:()=>market,ranked,monthName,monthLabel,labels,matchLabel,formatLabel,prev,metric,net,compactName,esc,date,groupedBy,
 kinds,reason,experiment,draftText,candidates,goals,objectives,tests,topics:db.topics,med,agg,uniqueClips,
 snapshot:()=>db.months[m].date,allPosts:o=>db.months[m].rows[o.i].ps.filter(p=>!network||network===p[2])};
}
