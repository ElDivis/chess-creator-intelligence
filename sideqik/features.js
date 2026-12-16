// Monthly partnership workspace. No remote calls or browser storage.
const navItems=[[5,'Agenda'],[0,'Creadores'],[6,'Tendencias'],[1,'Destacados'],[7,'Campañas'],[8,'Informes'],[2,'Evolución'],[4,'Últimos 12 meses'],[3,'Cruce de cuentas'],[9,'Selección']];
const ranked=()=>!['ALL','OT'].includes($('market').value);
const actionMode=()=>[1,5,6,7,8].includes(tab);
const strictMode=()=>actionMode()||tab!==3&&$('scope').value!=='full';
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
function switchTab(j){if(j===7)shortlistOnly=false;tab=j;if(j===9||fromPolicy){$('query').value='';fromPolicy=j===9}render()}
let fromPolicy=false;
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
const monthKey=()=>$('month').value,filterNet=()=>$('network').value;
const metric=(x,en=false)=>x==null?'—':x.toLocaleString(en?'en-US':'de-DE',{maximumFractionDigits:1});
const formatLabel=(x,en=false)=>en?({'Vídeo ≤3 min':'Video ≤3 min','Vídeo >3 min':'Video >3 min','Vídeo':'Video','Directo':'Live','Historia · vídeo':'Story','Imagen':'Image','Historia · imagen':'Story','text':'Post'})[x]||x:x;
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
 const summary={h,now,then,clips,streams,briefs,chosen,kind,regular,outlier};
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
 if(!b)return en?'Save a link and record views seven days after each of your next three chess videos to set a baseline.':'Guarda los enlaces y anota las vistas de tus próximos tres vídeos de ajedrez al séptimo día para fijar una referencia.';
 if(b.s)return (v.kind===2?(en?'Review the last change of schedule. ':'Revisa el último cambio de horario. '):'')+(en?'Run two sessions in the same time slot. Open one with a viewer game and the other with a live puzzle poll. Compare average viewers and hours watched per hour on air.':'Haz dos directos en la misma franja. Abre uno con una partida de un espectador y el otro con una votación táctica. Compara los espectadores medios y las horas vistas por hora emitida.');
 let prompt=tests[topic(b.p)][+en],action=v.kind===2?(en?'Compare the opening of your strongest and weakest videos. ':'Compara el inicio de tus vídeos de mayor y menor alcance. '):v.kind===0?(en?'Try a follow-up to your standout video. ':'Prueba una segunda parte del vídeo destacado. '):'';
 return action+prompt+(en?' Test this opening in two more videos of the same format. Compare seven-day views with two similar videos using your usual opening.':'Prueba ese inicio en dos vídeos más del mismo formato. Compara las vistas a siete días con dos vídeos similares que usen tu inicio habitual.')
}

function navButton(t,label){return '<button onclick="switchTab('+t+')">'+esc(label)+'</button>'}
function changeMsg(){ $('status').textContent='Cambio aplicado en esta sesión. Usa «Guardar copia» para conservar los ajustes y los datos juntos.' }
function fileOut(name,content,type='text/html;charset=utf-8'){
 let url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000)
}
const csvCell=v=>{let s=String(v??'');return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"'};
function downloadCSV(name,rows){fileOut(name+'.csv','\ufeff'+rows.map(a=>a.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8')}
function selectBox(label,options,value,handler){
 return '<label>'+esc(label)+'<select onchange="'+handler+'">'+Object.entries(options).map(([v,t])=>'<option value="'+esc(v)+'" '+(String(value)===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
}
const signed=n=>n==null?'—':(n>=0?'+':'')+num(n);
function counters(o){
 let lines=[];
 for(let id of o.ids){
  let s=own(db.map.ytStats,id);if(!s)continue;
  let d=s.deltas?.['30'];
  lines.push('<tr><td>YouTube · '+esc(s.name)+'</td><td>'+esc(s.date)+'</td><td>'+num(s.subs)+'</td><td>'+signed(d?.subs)+'</td><td>'+signed(d?.views)+'</td></tr>')
 }
 for(let a of o.ig){
  let s=own(db.map.igStats?.profiles,a.toLowerCase());if(!s)continue;
  lines.push('<tr><td>Instagram · '+esc(a)+'</td><td>'+esc(db.map.igStats.capturedAt)+'</td><td>'+num(s.followers)+'</td><td>'+signed(s.deltas?.['30']?.value)+'</td><td>—</td></tr>')
 }
 return lines.length?'<h3>Creator Intelligence · último corte de canal</h3><small>Lectura independiente del mes de Sideqik. Los cambios de contador abarcan todo el canal y no se suman a las vistas de las publicaciones.</small>'+table(['Cuenta vinculada','Corte','Seguidores / subs','Cambio 30 d','Vistas 30 d'],lines):''
}
function summaryLine(v){
 let m=v.now;
 return '<p>'+num(m.ps.length)+' de '+num(m.all.length)+' registros con indicios de ajedrez en la red o redes seleccionadas. '+num(m.clips.length)+' vídeos medidos y '+num(m.streams.length)+' directos Chess.</p>'
}
function reportBtns(o){return '<div class="actions"><button class="btn2" onclick="exportOne('+o.i+',false)">Informe ES ↓</button><button onclick="exportOne('+o.i+',true)">Report EN ↓</button></div>'}
function smartProfile(o){
 let v=insight(o),b=v.chosen,history=v.h.filter(r=>!r.missing),mx=Math.max(...history.map(r=>sum(r.clips,6)),1);
 let head='<div class="focus"><div class="line"><h2>'+esc(v.now.ps.length?kinds[v.kind]:'Sin indicios suficientes este mes')+'</h2>'+(v.now.ps.length?reportBtns(o):'')+'</div>'+summaryLine(v);
 if(v.now.ps.length)head+='<p><b>'+esc(reason(v))+'</b></p>'+(b?'<p>'+post(b.p)+' · '+date(b.p)+'</p>':'')+'<p>'+esc(experiment(v))+'</p>'+(b&&b.n<5?'<small>Muestra pequeña. Utiliza esta referencia para diseñar una prueba.</small>':'');
 if(b&&v.kind===2&&!b.s)head+='<p>Contrasta con '+post(best(b.valid,p=>-p[6]))+'.</p>';
 if(v.regular&&!b?.s)head+='<p><b>Directos</b> · '+esc(reason({chosen:v.regular,kind:3}))+' '+esc(experiment({chosen:v.regular,kind:3}))+'</p>';
 head+='</div>';
 const series=history.map(r=>'<tr><td>'+monthName(r.m)+'</td><td>'+r.ps.length+' / '+r.all.length+'</td><td>'+r.clips.length+'</td><td>'+num(agg(r.clips,6))+'<div class="bar" style="width:'+100*sum(r.clips,6)/mx+'%"></div></td><td>'+num(med(r.clips.map(p=>p[6])))+'</td><td>'+r.streams.length+'</td><td>'+num(agg(r.streams,8))+'</td></tr>');
 let stats=table(['Cuenta y formato','Muestra','Mediana','vs. mes anterior','Mejor resultado'],v.briefs.sort((a,b)=>b.n-a.n).map(z=>'<tr><td>'+esc(acct(z.p))+'</td><td>'+z.n+'</td><td>'+num(z.base)+(z.s?' esp.':' vistas')+'</td><td>'+numberChange(z.change,false)+'</td><td class="txt">'+post(z.p)+'</td></tr>'));
 return head+'<h3>Rendimiento de ajedrez por formato</h3><small>Medianas de vistas o de espectadores medios por directo. El cambio exige al menos tres registros en cada mes de esa cuenta, plataforma y formato.</small>'+stats+'<details open><summary>Evolución de ajedrez · '+history.length+' meses con archivo</summary>'+table(['Mes','Indicios / total','Vídeos','Vistas','Mediana','Directos','Horas vistas'],series)+'<p class="note">Una barra por mes de publicación. Un vídeo antiguo ha podido acumular más días de exposición. Una raya indica que falta el dato. Se agrupa por nombre de Sideqik y se respeta el filtro de red.</p></details>'+counters(o)
}
// Selection uses complete account activity before topic detection.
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
function restoreDefaults(i){
 const d=auditRows[i];if(d.key)delete db.accountEdits[d.key];else delete db.decisions[d.n];
 changeMsg();indexMatches();render()
}
function decide(i){
 const d=auditRows[i];
 if(d.key){
  if(!d.out&&![...units.values()].some(x=>x.n===d.n&&!x.out&&x.key!==d.key)){
   $('status').textContent='Es la última cuenta de este perfil. Para apartar el perfil completo usa «Perfiles incluidos».';return
  }
  db.accountEdits[d.key]=!d.out
 }else Object.defineProperty(db.decisions,d.n,{value:!excluded(d.n),writable:true,configurable:true,enumerable:true});
 changeMsg();indexMatches();render()
}
let auditRows=[],auditView='out';
function explain(d){
 const manual=own(d.key?db.accountEdits:db.decisions,d.key||d.n)!=null;
 const pol=!d.key&&own(db.policy,d.n);
 return (manual?'Manual · ':'')+(pol?pol.group+' · '+pol.why:cutLabel[d.why])
}
function togglePriority(){
 db.prioritize=!db.prioritize;changeMsg();indexMatches();render()
}
function audit(){
 const q=fold($('query').value.trim().replace(/^@/,''));
 const activeNames=[...cuts.values()].filter(d=>d.why!=='blank'&&!excluded(d.n));
 const archived=[...cuts.values()].filter(d=>excluded(d.n)&&!own(db.policy,d.n));
 const accounts=['channels','allunits'].includes(auditView);
 const candidates=accounts?[...units.values()].filter(d=>!excluded(d.n)&&(auditView==='allunits'||d.out)):[...cuts.values()].filter(d=>{
  if(auditView==='empty')return d.why==='blank';
  if(auditView==='policy')return !!own(db.policy,d.n);
  if(auditView==='out')return excluded(d.n);
  if(auditView==='all')return true;
  if(auditView==='included')return !excluded(d.n)&&d.why!=='blank';
  if(auditView==='unknown')return !excluded(d.n)&&d.why!=='blank'&&!directory.get(d.n).matched;
  return excluded(d.n)&&!own(db.policy,d.n)&&(auditView==='pause'||auditView===d.why)
 });
 const id=d=>d.key?d.ids:own(db.profileCodes,d.n)||'';
 const handles=d=>d.key?net(d.network)+' · '+d.user:[...directory.get(d.n).accounts].join(' · ');
 const desc=d=>[id(d),d.n,own(db.policy,d.n)?.alias,handles(d)].join(' ');
 auditRows=candidates.filter(d=>fold(desc(d)).includes(q)).sort((a,b)=>id(a).localeCompare(id(b))||a.n.localeCompare(b.n,'es'));
 $('subtitle').textContent='Selección operativa · '+startOfSample+' a '+endOfSample+' · Todos los mercados';
 $('kpis').innerHTML=annualCard('Perfiles incluidos',num(activeNames.length),'Con actividad en el histórico')+annualCard('Perfiles apartados',num(archived.length),'Además del acuerdo A y B')+annualCard('Cuentas secundarias apartadas',num(dropCount()),'En perfiles que siguen incluidos')+annualCard('Sin actividad en origen',num([...cuts.values()].filter(d=>d.why==='blank').length),'Sin filas en todo el histórico');
 const views={out:'Todos los excluidos',pause:'Apartados fuera de A y B',none:'Sin registros recientes',few:'Actividad escasa',small:'Alcance reducido',low:'Resultados bajos',channels:'Cuentas secundarias apartadas',allunits:'Cuentas de perfiles incluidos',included:'Perfiles incluidos',policy:'Acuerdo A y B',unknown:'Sin indicios automáticos',empty:'Sin registros en origen',all:'Todos los perfiles'};
 let html='<div class="line"><h2>Selección de creadores</h2>'+selectBox('Ver',views,auditView,'auditView=this.value;render()')+'</div><p>Se usa el último trimestre cargado, incluso al consultar meses anteriores. La selección se recalcula al importar un mes. Las decisiones manuales tienen prioridad. Los originales se conservan.</p>';
 html+='<details><summary>Umbrales y excepciones</summary><p class="note">Se considera el perfil completo antes de clasificar el tema. El alcance es el último Reach positivo del trimestre en Sideqik, tomando el máximo entre filas del mismo mes. No equivale a seguidores únicos. Los totales son del trimestre de publicación. Una raya indica que falta el dato. Un dato ausente no aporta evidencia de impacto.</p><p class="note">Se aparta un perfil si no hay registros, si tiene menos de 6, si el alcance observado es inferior a 2.000 o si suma menos de 3.000 vistas y 150 interacciones. Basta alcanzar 10.000 vistas, 100 horas vistas, 500 interacciones o una mediana de 15 espectadores medios en al menos 3 directos para conservarlo.</p><p class="note">En las cuentas secundarias se apartan las que no figuran, las que tienen menos de 3 registros o las que no llegan a 1.000 vistas, 25 horas vistas ni 50 interacciones. Se conservan con 3.000 vistas, 50 horas, 150 interacciones o 10 espectadores de mediana en al menos 3 directos. Con actividad reciente se protege también el historial de 100.000 vistas o 1.000 horas en 12 meses. Se agrupan las diferencias de mayúsculas por red y usuario.</p><p class="note">Se protege el crecimiento si se duplica la mediana de una misma cuenta, red y formato frente al trimestre anterior, con al menos tres piezas por periodo y una mediana actual de 500 vistas o 10 espectadores. La antigüedad de las publicaciones puede influir. Solo se activa el recorte si están los tres meses consecutivos. Los acuerdos A y B se controlan por separado.</p></details>';
 html+='<div class="tools"><span class="pill">'+auditRows.length+' resultados</span><button onclick="auditCSV()">Exportar revisión CSV ↓</button><button onclick="togglePriority()">'+(db.prioritize?'Desactivar recorte automático':'Activar recorte automático')+'</button></div>';
 if(!validWindow||!db.prioritize)html+='<p class="note">El recorte automático está inactivo.</p>';
 html+=table(['Perfil y cuenta','Criterio','Último mes','Registros','Vistas','Horas vistas','Interacciones',accounts?'Mediana en vivo':'Alcance','Estado','Cambiar'],auditRows.map((d,i)=>{
  const out=d.key?d.out:excluded(d.n),manual=own(d.key?db.accountEdits:db.decisions,d.key||d.n)!=null;
  return '<tr><td><b>'+esc(id(d)+' · '+d.n)+'</b><small>'+esc(handles(d))+'</small></td><td class="txt">'+esc(explain(d))+'</td><td>'+esc(d.last)+'</td>'+[d.count,d.views,d.hours,d.eng,accounts?d.cc:d.reach].map(x=>'<td>'+num(x)+'</td>').join('')+'<td>'+(out?'Apartado':d.why==='blank'?'Sin registros':'Incluido')+'</td><td><button onclick="decide('+i+')">'+(out?'Reincorporar':'Apartar')+'</button>'+(manual?'<br><button onclick="restoreDefaults('+i+')">Automático</button>':'')+'</td></tr>'
 }));
 return [html,'Busca por código, nombre o cuenta. En «Cuentas secundarias apartadas» puedes recuperar una sola plataforma. Recuperar un perfil mantiene el filtro de cuentas secundarias. Guarda una copia después de cada revisión.']
}
function auditCSV(){
 downloadCSV('Seleccion_'+endOfSample,[['Código','Perfil','Red','Cuenta','Criterio','Estado','Último mes','Registros','Vistas','Horas','Interacciones','Alcance','Mediana directo'],...auditRows.map(d=>[d.key?d.ids:own(db.profileCodes,d.n),d.n,d.network,d.user,explain(d),(d.key?d.out:excluded(d.n))?'Apartado':'Incluido',d.last,d.count,d.views,d.hours,d.eng,d.reach,d.cc])])
}
function needMarket(){return ['<h2>Elige un mercado para comparar</h2><p>La selección actual es un inventario. Usa el filtro de mercado para comparar perfiles del mismo grupo o revisa los perfiles pendientes de asignación.</p><div class="actions">'+navButton(3,'Revisar cuentas')+navButton(0,'Abrir inventario')+'</div>','También puedes asignar un mercado manualmente en «Cruce de cuentas».']}
function trends(m){
 if(!ranked())return needMarket();
 let old=db.months[prev(m)],last=old?selected(old,true):[];
 const clips=a=>a.flatMap(o=>uniqueClips(o.ps).map(p=>({p,o,key:JSON.stringify([o.n,p[1],p[2]]),t:topic(p)})));
 const now=clips(active),before=clips(last),a=new Set(now.map(i=>i.key)),b=new Set(before.map(i=>i.key));
 const current=now.filter(i=>b.has(i.key)),prior=before.filter(i=>a.has(i.key));
 let rankedTopics=topics.map(([title],i)=>{
  let seen=now.filter(x=>x.t===i),cur=current.filter(x=>x.t===i),pre=prior.filter(x=>x.t===i),makers=new Set(cur.map(x=>x.o.n)).size;
  let shift=cur.length+pre.length>=5&&current.length>=15&&prior.length>=15?100*(cur.length/current.length-pre.length/prior.length):null;
  let source=best([...groupedBy(cur,r=>r.o.n).values()],a=>a.length),share=source?source.length/cur.length:0;
  return {i,title,seen,cur,pre,makers,shift,share,source,leader:best(seen,x=>x.p[6]),hits:signals.filter(z=>topic(z.p)===i)}
 }).filter(x=>x.seen.length||x.pre.length).sort((a,b)=>(b.shift??-101)-(a.shift??-101)||b.seen.length-a.seen.length);
 let leading=rankedTopics.find(x=>x.shift>0&&x.makers>=2&&x.cur.length>=5&&x.share<=.5&&x.i<topics.length-1);
 let html='<h2>Temas que ganan espacio</h2><p>La variación mide el cambio en la cuota de publicaciones, en puntos porcentuales. Se comparan las mismas cuentas y redes en los dos meses.</p>';
 let spike=rankedTopics.find(x=>x.shift>0&&x.cur.length>=5&&x.share>.5&&x.i<topics.length-1);
 if(spike)html+='<div class="focus"><h3>'+esc(spike.title)+' · señal concentrada</h3><p>'+esc(spike.source[0].o.n)+' aporta '+spike.source.length+' de '+spike.cur.length+' vídeos comparables ('+num(spike.share*100)+' %). La cuota del tema varía '+signed(spike.shift)+' puntos. Revisa esa cuenta antes de generalizar al mercado.</p></div>';
 if(leading)html+='<div class="focus"><h3>'+leading.title+' · '+signed(leading.shift)+' puntos</h3><p>'+leading.cur.length+' de '+current.length+' vídeos comparables este mes frente a '+leading.pre.length+' de '+prior.length+' en el anterior. Participan '+leading.makers+' creadores este mes.</p><b>Prueba editorial</b> · '+esc(tests[leading.i][0])+'</div>';
 else html+='<p class="note">Ningún tema específico cumple los criterios de subida diversificada.</p>';
 html+='<small>Base comparable · '+current.length+' vídeos en '+m+' y '+prior.length+' en '+prev(m)+'. Los totales y ejemplos abarcan toda la selección actual.</small>'+table(['Tema','Vídeos','Creadores','Peso del primero','Cuota comparable','Anterior','Cambio','≥5 ×','Ejemplo más visto'],rankedTopics.map(x=>'<tr><td><b>'+esc(x.title)+'</b></td><td>'+x.seen.length+'</td><td>'+new Set(x.seen.map(y=>y.o.n)).size+'</td><td>'+(x.source?num(100*x.share)+' %':'—')+'</td><td>'+(current.length?num(100*x.cur.length/current.length)+' %':'—')+'</td><td>'+(prior.length?num(100*x.pre.length/prior.length)+' %':'—')+'</td><td>'+signed(x.shift)+'</td><td>'+x.hits.length+'</td><td class="txt">'+(x.leader?person(x.leader.o)+post(x.leader.p)+'<small>'+num(x.leader.p[6])+' vistas · '+esc(net(x.leader.p[2]))+'</small>':'—')+'</td></tr>'));
 html+='<div class="tools">'+navButton(1,'Ver vídeos destacados')+navButton(7,'Preparar campaña')+'</div>';
 return [html,'Se asigna un tema principal por palabras del título, texto o etiquetas. El cambio se muestra con 15 vídeos comparables por mes y 5 del tema entre ambos. El peso del primero indica la cuota del creador más activo en la muestra comparable de cada tema. Una subida diversificada requiere al menos 5 vídeos actuales del tema y que nadie aporte más del 50 %. La frecuencia editorial no mide la demanda. Los destacados alcanzan 5 veces la mediana de la misma cuenta, red y formato, con un mínimo de 10 vídeos en el mes.']
}

let goal='reach',channel='youtube',theme='any',minN=5,shortlistOnly=false,campaignRows=[];
const goals={reach:'Alcance habitual',react:'Interacción por vista',live:'Directos · ChessTV',growth:'Mejora de rendimiento'};
const objectives={reach:'Mediana de vistas por vídeo',react:'Mediana de interacciones por 1.000 vistas',live:'Mediana de espectadores medios por directo',growth:'Cambio de la mediana de vistas frente al mes anterior'};
const campNets=()=>goal==='live'?{twitch:'Twitch',kick:'Kick',youtube:'YouTube'}:{youtube:'YouTube',instagram:'Instagram',tiktok:'TikTok',twitch:'Twitch',facebook:'Facebook',twitter:'X'};
const listID=()=>JSON.stringify([monthKey(),$('market').value,goal,filterNet()||channel,goal==='live'?'any':theme]);
function pick(i){
 let x=campaignRows[i];if(!x||excluded(x.o.n))return;
 let k=listID(),s=new Set(db.savedLists[k]||[]);
 if(s.has(x.o.n))s.delete(x.o.n);else s.add(x.o.n);
 db.savedLists[k]=[...s];changeMsg();render()
}
function campaignCSV(){
 let picked=campaignRows.filter(x=>x.picked);
 downloadCSV('Campana_'+monthKey()+'_'+$('market').value+'_'+goal,[['Mes','Mercado','Objetivo','Tema','Perfil','Cuenta','Plataforma','Formato','n','Métrica','Resultado','Muestra anterior','Mediana anterior','Ejemplo'],...picked.map(x=>[monthKey(),x.o.market,goals[goal],goal==='live'||theme==='any'?'Todos':topics[+theme][0],x.o.n,x.p[1],x.p[2],x.p[5],x.n,objectives[goal],num(x.score),x.prevN,num(x.before),x.p[4]])])
}
function candidates(){
 let network=filterNet()||channel;
 if(!Object.hasOwn(campNets(),network))return [];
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
   choices.push({p,n:items.length,base,score,before,prevN:last.length,o,picked:(db.savedLists[listID()]||[]).includes(o.n)})
  }
  if(choices.length)all.push(best(choices,x=>x.score))
 }
 return all.sort((a,b)=>b.score-a.score||b.n-a.n)
}
function campaigns(m){
 if(!ranked()){campaignRows=[];return needMarket()}
 if(!Object.hasOwn(campNets(),channel))channel=Object.keys(campNets())[0];
 const network=filterNet()||channel,allowed=Object.hasOwn(campNets(),network);
 let ui=selectBox('Objetivo',goals,goal,'goal=this.value;shortlistOnly=false;render()');
 ui+=filterNet()?'<span class="pill">'+esc(net(network))+' · filtro superior</span>':selectBox('Plataforma',campNets(),channel,'channel=this.value;shortlistOnly=false;render()');
 if(goal!=='live')ui+=selectBox('Tema',{any:'Todos',...Object.fromEntries(topics.map((v,i)=>[i,v[0]]))},theme,'theme=this.value;shortlistOnly=false;render()');
 ui+=selectBox('Muestra mínima',{3:'3 registros',5:'5 registros',10:'10 registros',20:'20 registros'},minN,'minN=+this.value;render()');
 let html='<h2>Selección para una campaña</h2><p>Compara una plataforma y un mercado. Cada creador aparece con su mejor combinación de cuenta y formato para el objetivo elegido.</p><div class="tools">'+ui+'</div>';
 if(!allowed)campaignRows=[];
 if(!allowed)return [html+'<p class="focus">La red elegida arriba no es compatible con este objetivo. Cambia la plataforma o elige «Todas las redes».</p>',''];
 campaignRows=candidates();
 let rows=campaignRows.filter(z=>!shortlistOnly||z.picked),picked=campaignRows.filter(z=>z.picked).length;
 html+='<div class="line"><div><b>'+objectives[goal]+'</b><small>'+campaignRows.length+' candidatos · '+picked+' seleccionados visibles</small></div><div class="actions"><button onclick="shortlistOnly=!shortlistOnly;render()">'+(shortlistOnly?'Ver candidatos':'Ver mi selección')+'</button><button class="btn2" '+(picked?'':'disabled')+' onclick="campaignCSV()">Exportar selección ↓</button></div></div>';
 html+=table(['Perfil','Cuenta y formato','Muestra','Resultado','Mediana anterior','Ejemplo','Lista'],rows.map(x=>'<tr><td>'+person(x.o)+'</td><td class="txt">'+esc(acct(x.p))+'</td><td>'+x.n+'</td><td><b>'+(goal==='growth'?numberChange(x.score,false):num(x.score))+'</b>'+(goal==='growth'?'<small>'+num(x.base)+' vistas</small>':'')+'</td><td>'+(x.prevN>=minN?num(x.before)+'<small>n = '+x.prevN+'</small>':'—')+'</td><td class="txt">'+post(x.p)+'</td><td><button class="'+(x.picked?'btn2':'')+'" onclick="pick('+campaignRows.indexOf(x)+')">'+(x.picked?'✓ Quitar':'+ Añadir')+'</button></td></tr>'));
 return [html,(goal==='react'?'Se requieren 100 vistas por vídeo e interacciones disponibles. ':'')+(goal==='growth'?'Solo aumentos con muestra mínima en los dos meses. Los vídeos han tenido tiempos de exposición distintos. ':'')+'La lista se guarda por mes, mercado, objetivo, tema y plataforma. La exportación abarca la selección visible con los filtros y la búsqueda actuales. Verifica audiencia, disponibilidad y coste. Las métricas históricas no predicen conversiones.']
}
const taskKey=(m,o)=>JSON.stringify([m,o.n]),states={todo:'Pendiente',sent:'Contactado',later:'Seguimiento',done:'Cerrado'};
let agendaRows=[],stateFilter='open',agendaType='all';
function localDay(){
 let parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});return parts.format(new Date())
}
function biz(start,steps){
 let d=new Date(start+'T12:00Z');
 while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);
 while(steps>0){d.setUTCDate(d.getUTCDate()+1);if(![0,6].includes(d.getUTCDay()))steps--}
 return d.toISOString().slice(0,10)
}
const planDay=()=>db.agendaStart||localDay();
function modifyTask(i,key,value){
 let x=agendaRows[i];if(!x||!value)return;
 let t=db.tasks[taskKey(monthKey(),x.o)]??={date:x.when,status:x.status};
 t[key]=value;
 if(key==='status'&&value==='sent')t.date=biz(localDay(),5);
 changeMsg();render()
}
function schedule(){
 const m=monthKey(),network=filterNet(),f=$('market').value;
 let source=getRows(db.months[m]).filter(o=>!excluded(o.n)&&(f==='ALL'||o.market===f)&&o.ps.some(p=>(!network||network===p[2])&&thematic(p)));
 const rank=(z)=>z.v.kind===0?z.v.chosen.multiple:z.v.kind<=2?Math.abs(z.v.chosen.change):z.v.chosen?.n||0;
 let all=source.map(o=>({o,v:insight(o)})).filter(x=>x.v.chosen);
 if(agendaType==='live')all=all.filter(x=>x.v.regular).map(x=>({...x,v:{...x.v,kind:3,chosen:x.v.regular}}));
 all.sort((a,b)=>ranked()?a.v.kind-b.v.kind||rank(b)-rank(a)||a.o.n.localeCompare(b.o.n):a.o.n.localeCompare(b.o.n));
 let day=planDay(),q=fold($('query').value.trim().replace(/^@/,''));
 return all.map((x,j)=>{let t=own(db.tasks,taskKey(m,x.o));return {...x,when:t?.date||biz(day,Math.floor(j/4)),status:t?.status||'todo'}}).filter(x=>x.o.search.includes(q)&&(stateFilter==='all'||(stateFilter==='open'?x.status!=='done':x.status===stateFilter))).sort((a,b)=>a.when.localeCompare(b.when))
}
function draftText(x,en=false){
 let b=x.v.chosen,p=b.p,name=p[1],link=p[4]&&/^https?:\/\//.test(p[4])?' '+p[4]:'';
 let value=metric(p[b.k],en),intro=en?'Hi '+name+'! I was looking at your '+net(p[2])+' results for '+monthKey()+'. ':'¡Hola, '+name+'! Estaba viendo tus resultados de '+net(p[2])+' de '+monthName(monthKey())+'. ';
 let lead=b.s?(en?'Your stream on '+date(p)+' averaged '+value+' viewers.':'Tu directo del '+date(p)+' tuvo una media de '+value+' espectadores.'):(en?'Your post on '+date(p)+' reached '+value+' views.':'Tu publicación del '+date(p)+' llegó a '+value+' vistas.');
 return intro+lead+link+'\n\n'+(en?'Here is an idea to test. ':'Te propongo una prueba. ')+experiment(x.v,en)+'\n\n'+(en?'Would you like to try it together?':'¿Te apetece que lo probemos juntos?')
}
function compose(i,en=false){
 let x=agendaRows[i],d=$('detail');if(!x||excluded(x.o.n))return;
 d.innerHTML='<div class="line"><h2>Borrador · '+esc(x.o.n)+'</h2><button onclick="$(\'detail\').close()">Cerrar ×</button></div><p>Comprueba el usuario, el enlace y la fecha antes de contactar. No se envía nada desde el panel.</p><div class="tools"><button onclick="compose('+i+',false)">Español</button><button onclick="compose('+i+',true)">English</button></div><textarea id="draft" rows="10" aria-label="Borrador editable">'+esc(draftText(x,en))+'</textarea><div class="tools"><button onclick="$(\'draft\').select()">Seleccionar texto</button>'+reportBtns(x.o)+'</div>';
 if(!d.open)d.showModal()
}
function agendaCSV(){downloadCSV('Agenda_'+monthKey()+'_'+$('market').value,[['Mes','Fecha propuesta','Estado','Mercado','Perfil','Usuario','Motivo','Dato','Enlace','Propuesta'],...agendaRows.map(x=>[monthKey(),x.when,states[x.status],x.o.market,x.o.n,x.v.chosen.p[1],kinds[x.v.kind],reason(x.v),x.v.chosen.p[4],experiment(x.v)])])}
function agenda(){
 agendaRows=schedule();
 let html='<div class="line"><div><h2>Agenda de Partnerships</h2><p>Cuatro propuestas por día laborable en la selección inicial. Puedes cambiar cada fecha y preparar el mensaje.</p></div><button onclick="agendaCSV()">Exportar agenda ↓</button></div>';
 html+='<div class="tools"><label>Empezar el<input type="date" value="'+esc(planDay())+'" onchange="if(this.value){db.agendaStart=this.value;changeMsg();render()}"></label>'+selectBox('Plan',{all:'Todas las oportunidades',live:'Directos · ChessTV'},agendaType,'agendaType=this.value;render()')+selectBox('Estado',{open:'Sin cerrar',all:'Todos',...states},stateFilter,'stateFilter=this.value;render()')+'<span class="pill">'+agendaRows.length+' propuestas</span></div>';
 let top=agendaRows[0];
 if(top)html+='<div class="focus"><div class="accent">PRIMER CONTACTO DE LA LISTA</div><h2>'+esc(top.o.n)+' · '+kinds[top.v.kind]+'</h2><p>'+esc(reason(top.v))+'</p><p>'+esc(experiment(top.v))+'</p><div class="tools"><button class="btn2" onclick="compose(0)">Preparar mensaje</button><button onclick="showCreator('+top.o.i+')">Ver ficha</button>'+post(top.v.chosen.p)+'</div></div>';
 html+=table(['Fecha sugerida','Creador','Motivo y dato de referencia','Estado','Acciones'],agendaRows.map((x,i)=>'<tr><td><input type="date" aria-label="Fecha para '+esc(x.o.n)+'" value="'+esc(x.when)+'" onchange="modifyTask('+i+',\'date\',this.value)"></td><td>'+person(x.o)+'</td><td class="txt"><b>'+kinds[x.v.kind]+'</b><small>'+esc(reason(x.v))+'</small></td><td>'+selectBox('',states,x.status,"modifyTask("+i+",'status',this.value)")+'</td><td><button onclick="compose('+i+')">Borrador</button></td></tr>'));
 return [html,(ranked()?'Primero los vídeos de 5 × o más, después subidas y bajadas de la mediana de al menos el 30 %, directos regulares y otras pruebas.':'Se ordena alfabéticamente dentro de cada fecha porque hay perfiles sin mercado o de varios grupos.')+' El cambio de mediana exige 5 observaciones este mes y 3 en el anterior. El plan de directos requiere 3 emisiones comparables. Al marcar «Contactado» se sugiere un seguimiento cinco días laborables después de hoy. Estado y fecha se comparten por mes y perfil. Las fechas sin editar se recalculan si cambias de plan, mercado o red.']
}

const readableName=(v,o)=>v.chosen?.p[1]||v.now.ps[0]?.[1]||o.n;
function reportFile(o,en=false){
 let v=insight(o),id=fold(readableName(v,o)).replace(/[^a-z0-9._-]+/g,'-').replace(/^\.+/,'').slice(0,60)||'creator';
 return (/^[A-Z]{2}$/.test(o.market)?o.market:'OT')+'/'+String(o.i+1).padStart(3,'0')+'_'+id+'_'+monthKey()+'_'+(en?'EN':'ES')+'.html'
}
function monthlyReport(o,en=false){
 const v=insight(o),b=v.chosen,now=v.now,prior=v.then;
 check(now.ps.length&&!excluded(o.n),'El perfil no tiene publicaciones elegibles');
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
  html+='<p><b>'+date(p)+' · '+esc(net(p[2]))+'</b> &nbsp; '+(/^https?:\/\//i.test(p[4])?'<a rel="noopener noreferrer" href="'+esc(p[4])+'">'+esc(label)+' ↗</a>':esc(label))+'</p>'
 }
 html+='<footer>'+t('Fuente · Sideqik, mes de publicación. Selección automática por categoría Chess, título o texto. Puede omitir contenido o incluir menciones incidentales. Las vistas se acumulan hasta la fecha de extracción, por lo que las publicaciones antiguas han tenido más tiempo. Las publicaciones en distintas redes se cuentan por separado. Una raya indica que falta el dato.','Source · Sideqik, grouped by publication month. Selection uses the Chess category, title or text. Some posts may be missed or included on incidental mentions. Views accumulate until export, giving older posts more time. Cross-platform posts are counted separately. A dash means data is unavailable.')+' '+(db.months[m].date?t('Corte del mes','Report snapshot')+' · '+esc(db.months[m].date):'')+'</footer></body></html>';
 return html
}
function exportOne(i,en){
 let o=active.find(o=>o.i===i);if(o&&!excluded(o.n)&&insight(o).now.ps.length)fileOut(reportFile(o,en).split('/').pop(),monthlyReport(o,en))
}
// Uncompressed ZIP with UTF-8 filenames. Every document is an independent, script-free file.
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
let language='auto';
const englishFor=o=>language==='auto'?o.market!=='ES':language==='EN';
function reportIndex(entries){
 const groups=groupedBy(entries,o=>o.market),keys=[...groups.keys()].sort((a,b)=>(a==='ES'?-1:b==='ES'?1:a==='OT'?1:b==='OT'?-1:a.localeCompare(b)));
 let header='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\'"><title>Informes · '+monthKey()+'</title><style>body{margin:0 auto;padding:30px 5%;font:16px/1.5 system-ui;color:#173253;background:#f4f7fb;max-width:1070px}h1{margin:5px 0 0;letter-spacing:-.7px}b{color:#21508b}a{color:#165394;text-decoration:none}a:hover{text-decoration:underline}nav{display:flex;gap:8px;flex-wrap:wrap}nav a{background:#e2ecfc;border-radius:8px;padding:7px 12px;font-weight:600}small{color:#48617e;display:block;font-size:13px}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:10px}section a{padding:14px;background:white;border-radius:10px;border:1px solid #dfe6f1;overflow-wrap:anywhere}h2{margin-bottom:10px}p{max-width:85ch}</style><body id="inicio"><b>CREATOR INTELLIGENCE · USO INTERNO</b><h1>'+entries.length+' informes de '+monthName(monthKey())+'</h1><p>Extrae la carpeta completa antes de abrir el índice. Busca por perfil o cuenta con Ctrl + F o ⌘ + F. Revisa cada informe y comparte únicamente el HTML de ese creador. El grupo OT reúne perfiles pendientes de asignación o de otros mercados.</p><nav>'+keys.map(k=>'<a href="#'+esc(k)+'">'+esc(k)+' · '+groups.get(k).length+'</a>').join('')+'</nav>';
 return header+keys.map(k=>'<h2 id="'+esc(k)+'">'+esc(k)+' · '+groups.get(k).length+' &nbsp; <a href="#inicio">↑</a></h2><section>'+groups.get(k).sort((a,b)=>a.n.localeCompare(b.n,'es')).map(o=>{
  let v=insight(o);return '<a href="'+esc(reportFile(o,englishFor(o)))+'"><b>'+esc(o.n)+' ↗</b><small>'+esc(readableName(v,o))+' · '+(englishFor(o)?'EN':'ES')+'</small><small>'+v.clips.length+' vídeos medidos · '+v.streams.length+' directos</small></a>'
 }).join('')+'</section>').join('')+'</body></html>'
}
function reportBatch(){
 let entries=active.filter(o=>!excluded(o.n)&&insight(o).chosen);
 return zipReports([['Indice_interno.html',reportIndex(entries)],...entries.map(o=>[reportFile(o,englishFor(o)),monthlyReport(o,englishFor(o))])])
}
function exportBatch(){fileOut('Informes_'+monthKey()+'_'+$('market').value+'.zip',reportBatch(),'application/zip')}
function reports(){
 let n=active.filter(o=>insight(o).chosen).length;
 let html='<div class="line"><h2>Informes para creadores</h2><span class="pill">'+n+' informes con métricas</span></div><p>Elige una cuenta para descargar su informe o genera el lote filtrado. Cada archivo se abre de forma independiente y se puede imprimir en PDF.</p>';
 html+='<div class="tools">'+selectBox('Idioma del lote',{auto:'ES para español, EN para el resto',ES:'Todos en español',EN:'Todos en inglés'},language,'language=this.value;render()')+'<button class="btn2" '+(n?'':'disabled')+' onclick="exportBatch()">Descargar '+n+' informes en ZIP ↓</button></div><p class="note">Extrae el ZIP y abre Indice_interno.html para localizar cada perfil. Comparte únicamente el archivo individual después de comprobar la cuenta y las publicaciones. El lote omite las fichas sin vistas ni espectadores medios.</p>';
 html+=table(['Perfil','Cuenta principal del informe','Vídeos','Directos','Señal','Descargar'],[...active].sort((a,b)=>a.n.localeCompare(b.n,'es')).map(o=>{let v=insight(o);return '<tr><td>'+person(o)+'</td><td class="txt">'+esc(readableName(v,o))+'</td><td>'+v.clips.length+'</td><td>'+v.streams.length+'</td><td class="txt">'+kinds[v.kind]+'</td><td>'+reportBtns(o)+'</td></tr>'}));
 return [html,'Cada informe contiene solo los datos del perfil seleccionado con indicios de ajedrez, su evolución y una prueba sugerida. El idioma por defecto del lote es una preferencia de exportación, no una inferencia sobre el idioma de la audiencia.']
}
function special(j,m){return ({5:agenda,6:trends,7:campaigns,8:reports,9:audit})[j](m)}

