
'use strict';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=x=>x==null?'—':x.toLocaleString('de-DE',{maximumFractionDigits:1}),fold=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''), monthName=m=>new Date(m+'-01T12:00Z').toLocaleString('es',{month:'long',year:'numeric',timeZone:'UTC'}),net=n=>({twitter:'X',youtube:'YouTube',facebook:'Facebook',twitch:'Twitch',instagram:'Instagram',tiktok:'TikTok',kick:'Kick',blog:'Blog'})[n]||n;
let db,tab=5,sort='v',active=[],people=[],signals=[],skeleton=document.documentElement.outerHTML.replace($('data').outerHTML,'<script id="data" type="application/octet-stream">SEED<\/script>');
const decode=new TextDecoder(),err=m=>{throw Error(m)},check=(b,m)=>{if(!b)err(m)};
async function unzip(file){
 const bytes=new Uint8Array(await file.arrayBuffer()),d=new DataView(bytes.buffer),u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true);
 let e=bytes.length-22;while(e>=0&&e>bytes.length-66000&&l(e)!==0x06054b50)e--;
 check(e>=0&&l(e)===0x06054b50,'No se reconoce el XLSX');
 let p=l(e+16),index=new Map();
 for(let j=0;j<u(e+10);j++){check(l(p)===0x02014b50,'Directorio XLSX no válido');const name=decode.decode(bytes.subarray(p+46,p+46+u(p+28)));index.set(name,p);p+=46+u(p+28)+u(p+30)+u(p+32)}
 return async name=>{const i=index.get(name);if(i==null)return '';let o=l(i+42),start=o+30+u(o+26)+u(o+28),buf=bytes.subarray(start,start+l(i+20));check(l(i+24)<220000000&&[8,0].includes(u(i+10)),'Hoja demasiado grande o comprimida en formato no admitido');if(u(i+10)===0)return decode.decode(buf);
 const reader=new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),dec=new TextDecoder();let size=0,out='';while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;check(size<=l(i+24),'Tamaño incorrecto');out+=dec.decode(value,{stream:true})}check(size===l(i+24),'Hoja incompleta');return out+dec.decode()}
}
const unxml=s=>s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,k)=>k[0]==='#'?String.fromCodePoint(k[1]==='x'?parseInt(k.slice(2),16):+k.slice(1)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[k]);
function txt(s){return [...s.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>unxml(m[1])).join('')}
function rows(xml,shared,cb){
 for(const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){
 let a={};for(const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!c[2])continue;let key=c[1].match(/\br="([A-Z]+)\d+"/)?.[1],v=c[2].match(/<v>(.*?)<\/v>/)?.[1];if(key)a[key]=c[1].includes('t="s"')?shared[+v]:v==null?txt(c[2]):unxml(v)}
 if(Object.keys(a).length)cb(a)
 }}
const getid=url=>{try{let u=new URL(url);if(/(^|\.)youtube\.com$/.test(u.hostname))return u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1];if(u.hostname==='youtu.be')return u.pathname.slice(1)}catch{}};
const scalar=v=>{if(v==null||v==='')return null;check(Number.isFinite(+v),'Valor numérico no reconocido');return +v};
async function parse(file){
 const read=await unzip(file),doc=s=>new DOMParser().parseFromString(s,'application/xml'),book=doc(await read('xl/workbook.xml')),rels=doc(await read('xl/_rels/workbook.xml.rels'));
 check(book.querySelector('workbookPr')?.getAttribute('date1904')!=='true','Calendario 1904 no admitido');
 const sheet=name=>{let id=[...book.getElementsByTagName('sheet')].find(x=>x.getAttribute('name')===name)?.getAttribute('r:id');let t=[...rels.getElementsByTagName('Relationship')].find(x=>x.getAttribute('Id')===id)?.getAttribute('Target');check(t,'Falta la hoja '+name);return read(t.startsWith('/')?t.slice(1):'xl/'+t)};
 const shared=[...(await read('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>txt(m[1])),summary={},roster=[],posts=[],names=new Map(),counts={},keys=new Set(),dates=[];
 rows(await sheet('Summary'),shared,a=>summary[a.A]=a.B);
 function table(xml,cols,fn){let head;rows(xml,shared,a=>{if(!head){head=cols.map(h=>Object.keys(a).find(k=>a[k]===h));check(head.every(Boolean),'Columnas ausentes: '+cols.filter((h,i)=>!head[i]).join(', '));return}fn(...head.map(k=>a[k]))});check(head,'Hoja vacía')}
 const activeIndices=new Map(),interactions=[],reach=[];
 table(await sheet('Influencers'),['Name','Labels','Posts','Video views','Engagements','Reach'],(n,l,c,v,g,a)=>{check(n,'Nombre vacío en Influencers');
 const count=scalar(c),existing=roster[names.get(n)];
 interactions.push(scalar(g)??0);reach.push(scalar(a));
 if(count>0){if(!activeIndices.has(n))activeIndices.set(n,[]);activeIndices.get(n).push(roster.length)}
 if(!existing||count>0)names.set(n,roster.length);
 roster.push([n,l||'',count,scalar(v)])});
 table(await sheet('Posts'),['Name','Username','Network','Timestamp','URL','Post Type','Media Type','Video views','Engagements','Hours watched','Avg Viewers','Max Viewers','Games','Text','Duration'],(n,a,d,t,u,s,f,v,g,h,av,mx,b,r,len)=>{
 const story=s==='story'&&(d==='instagram story'||d==='instagram');
 if(story){d='instagram';u=u||''}
 check(names.has(n)&&a&&d&&(u||story)&&+t>40000&&+t<70000,'Fila sin identidad, fecha o URL válida');
 const stamp=Math.round((+t-25569)*86400),day=new Date(stamp*1000).toISOString().slice(0,10),m=day.slice(0,7);counts[m]=(counts[m]||0)+1;dates.push(day);
 const key=JSON.stringify([d,a,u,s,stamp]);check(!keys.has(key)||(d==='instagram'&&u&&!story),'Filas repetidas en Posts. Revisar la descarga');keys.add(key);
 let fmt=story?(f==='video'?'Historia · vídeo':'Historia · imagen'):s==='stream'?'Directo':s==='reel'?'Reel':f==='video'?'Vídeo':f==='image'?'Imagen':f;
 if(d==='youtube'&&len&&f==='video'){let secs=[...len.matchAll(/(\d+) (hours?|minutes?|seconds?)/g)].reduce((t,m)=>t+(+m[1])*({h:3600,m:60,s:1})[m[2][0]],0);if(secs)fmt=secs<=180?'Vídeo ≤3 min':'Vídeo >3 min'}
 posts.push([names.get(n),a,d,stamp,u,fmt,scalar(v),scalar(g),scalar(h),scalar(av),scalar(mx),b||'',(r||'').replace(/\s+/g,' ').slice(0,165)])
 });
 check(posts.length&&posts.length===+summary.Posts&&roster.length===+summary.Influencers,'El volumen no coincide con Summary');
 const total=posts.reduce((t,p)=>t+(p[6]||0),0);check(total===+summary['Video views'],'Las vistas no cuadran con Summary');
 // Match complete network accounts to split profile rows by their three published totals.
 for(const [name,indices] of activeIndices){
  if(indices.length===1)continue;
  const groups=new Map();
  for(const p of posts)if(roster[p[0]][0]===name){
   const key=JSON.stringify([p[2],p[1]]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(p)
  }
  const sets=[...groups.values()].sort((a,b)=>b.length-a.length);
  const target=indices.map(i=>[roster[i][2],roster[i][3]??0,interactions[i]]);
  const metrics=sets.map(g=>[g.length,sum(g,6),sum(g,7)]);
  let result=null,tries=0,ambiguous=false;
  function split(j,plan){
   if(ambiguous||++tries>50000)return;
   if(j===sets.length){
    if(target.every(t=>t.every(v=>v===0))){if(result)ambiguous=true;else result=plan}
    return
   }
   for(let i=0;i<target.length;i++){
    const t=target[i],v=metrics[j];
    if(v.some((a,k)=>a>t[k]))continue;
    v.forEach((a,k)=>t[k]-=a);split(j+1,[...plan,indices[i]]);v.forEach((a,k)=>t[k]+=a)
   }
  }
  split(0,[]);
  check(result&&!ambiguous&&tries<=50000,'No se han podido conciliar las cuentas de '+name);
  sets.forEach((group,i)=>group.forEach(p=>p[0]=result[i]))
 }
 const audit=roster.map(()=>[0,0]);for(let p of posts){audit[p[0]][0]++;audit[p[0]][1]+=p[6]||0}
 check(roster.every((a,i)=>audit[i][0]===(a[2]??0)&&audit[i][1]===(a[3]??0)),'El detalle no coincide con Influencers');
 const discrepancies=[];
 const engagementTotals=roster.map(()=>0);
 for(const p of posts)engagementTotals[p[0]]+=p[7]??0;
 roster.forEach((r,i)=>{if(engagementTotals[i]!==interactions[i])discrepancies.push([r[0],engagementTotals[i],interactions[i]])});
 const totalReactions=sum(posts,7);
 if(summary.Engagements!=null&&totalReactions!==+summary.Engagements)discrepancies.push(['Total del archivo',totalReactions,+summary.Engagements]);
 const month=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0],start=Date.parse(month+'-01'),end=new Date(start);end.setUTCMonth(end.getUTCMonth()+1);
 check(counts[month]>=.8*posts.length&&dates.every(d=>Date.parse(d)>=start-86400000&&Date.parse(d)<=+end),'Se esperaba un solo mes');
 let digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
 return {month,posts,roster,reach,digest,discrepancies,edge:posts.length-counts[month],date:file.name.match(/\d{4}-\d{2}-\d{2}/)?.[0]||''}
}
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
function selected(m,strict=strictMode(),inactive=false){let f=$('market').value,q=fold($('query').value.trim().replace(/^@/,'')),net=$('network').value;
return getRows(m).filter(o=>!excluded(o.n)&&(f==='ALL'||o.market===f)&&o.search.includes(q)).map(o=>{let ps=o.ps.filter(p=>(!net||p[2]===net)&&(!strict||thematic(p))),vs=ps.filter(p=>p[6]!=null),ss=ps.filter(p=>p[5]==='Directo'),hours=ss.filter(p=>p[8]!=null);return {...o,ps,v:vs.length?sum(vs,6):null,h:hours.length?sum(hours,8):null,g:sum(ps,7),count:ps.length,streams:ss.length,peak:ss.length?ss.reduce((a,p)=>Math.max(a,p[10]||0),0):null,vs:vs.length}}).filter(o=>inactive||o.count)}
function detect(rows){let out=[];for(let o of rows){const groups=new Map();for(let p of o.ps){if(!thematic(p)||p[6]==null||p[5]==='Directo')continue;let key=JSON.stringify([p[1],p[2],p[5]]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 for(let a of groups.values()){if(a.length<10)continue;let med=median(a.map(p=>p[6]));if(med>0)for(let p of a)if(p[6]>=5*med)out.push({o,p,med,n:a.length,ratio:p[6]/med})}}
return out.sort((a,b)=>b.ratio-a.ratio)}
const table=(heads,lines)=>lines.length?'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+lines.join('')+'</tbody></table></div>':'<p class="empty">Sin resultados para esta selección.</p>';
const person=o=>'<button class="link" onclick="showCreator('+o.i+')">'+esc(o.n)+'</button><small>'+esc(o.channel||[...o.accounts].slice(0,1).join(''))+'</small>',date=p=>new Date(p[3]*1000).toISOString().slice(5,10).split('-').reverse().join('/'),post=p=>/^https?:\/\//i.test(p[4])?'<a target="_blank" rel="noopener noreferrer" href="'+esc(p[4])+'">'+esc(titleOf(p).slice(0,95)||'Abrir publicación')+' ↗</a>':'Sin enlace',
 delta=(a,b)=>a==null||!b?'—':'<span class="'+(a>=b?'up':'down')+'">'+(a>=b?'+':'')+num((a/b-1)*100)+' %</span>',
 prev=m=>{let d=new Date(m+'-01');d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7)},agg=(a,k)=>a.length&&a.some(x=>x[k]!=null)?sum(a,k):null;
function months(){return Object.keys(db.months).sort()}
function init(m){indexMatches();showWorkspace(true);$('month').innerHTML=months().reverse().map(v=>'<option value="'+v+'">'+monthName(v)+'</option>').join('');$('month').value=m||months().at(-1);let n=$('network').value;$('network').innerHTML='<option value="">Todas las redes</option>'+[...new Set(Object.values(db.months).flatMap(x=>x.posts.map(p=>p[2])))].sort().map(v=>'<option value="'+esc(v)+'">'+esc(net(v))+'</option>').join('');$('network').value=n;render()}
function showWorkspace(loaded){
 $('welcome').hidden=loaded;
 $('workspace').hidden=!loaded;
 $('save').disabled=!loaded;
}
function reset(){$('query').value='';$('network').value='';$('market').value=initialMarket;$('scope').value='strict';render()}
function annual(end){
 const windowMonths=[end];while(windowMonths.length<12)windowMonths.unshift(prev(windowMonths[0]));
 const available=windowMonths.filter(k=>db.months[k]),missing=windowMonths.filter(k=>!db.months[k]);
 const channels=new Map(),videos=new Map(),seenMonths=new Set();let streams=0,hours=0,withHours=0,raw=0;
 for(const k of available){
  const period=db.months[k];
  for(const person of selected(period)){
   for(const p of person.ps){
    if(p[5]!=='Directo'&&p[6]==null)continue;
    const network=p[2];
    if(!channels.has(network))channels.set(network,{periods:new Set(),views:[],s:0,h:0,hw:0});
    const group=channels.get(network);group.periods.add(k);seenMonths.add(k);
    if(p[5]==='Directo'){streams++;group.s++;if(p[8]!=null){hours+=p[8];group.h+=p[8];group.hw++;withHours++}continue}
    const id=JSON.stringify([network,p[1],p[4]||p[3]]);
    raw++;videos.set(id,bestObservation(videos.get(id),p))
   }
  }
 }
 let views=0;
 for(const p of videos.values()){channels.get(p[2]).views.push(p[6]);views+=p[6]}
 const rows=[...channels].map(([n,g])=>({n,...g,v:g.views.length?g.views.reduce((a,b)=>a+b,0):null})).sort((a,b)=>(b.v||0)-(a.v||0));
 return {windowMonths,available,missing,rows,views,n:videos.size,streams,hours:withHours?hours:null,raw,seen:seenMonths.size}
}
function annualCard(a,b,c){return '<article><small>'+a+'</small><strong>'+b+'</strong><small>'+c+'</small></article>'}
function render(){
 let m=$('month').value,x=db.months[m],all=!ranked();if(!x)return;
 const focus=actionMode(),strict=strictMode();people=getRows(x);
 active=selected(x,strict,tab===3);signals=detect(active);
 if(all)signals.sort((a,b)=>a.o.n.localeCompare(b.o.n));
 $('scope').disabled=focus||tab===3||tab===9;
 if(focus)$('scope').value='strict';
 if($('scope').parentElement)$('scope').parentElement.hidden=(tab===3||tab===9);
 $('month').disabled=$('market').disabled=$('network').disabled=tab===9;
 $('coverage').innerHTML=tab===9?'Revisión del histórico · Perfiles y cuentas por plataforma':(tab===3?'Inventario de perfiles con y sin actividad':strict?'Solo publicaciones con indicios de ajedrez':'Todas las temáticas de las cuentas incluidas')+' · <button class="link" onclick="switchTab(9)">'+excludedCount()+' perfiles y '+dropCount()+' cuentas secundarias apartados</button>'+(strict?' · Las categorías genéricas y mixtas de directos se quedan fuera.':' · Los destacados siempre requieren indicios de ajedrez.');
 
 let last=db.months[prev(m)],before=new Map((last?selected(last):[]).map(o=>[o.n,o]));
 $('subtitle').textContent=monthName(m)+' · '+months().length+' meses cargados · '+num(x.posts.length)+' filas originales en este mes'+(x.date?' · Exportado el '+x.date.split('-').reverse().join('/'):'');
 $('kpis').innerHTML=[['Creadores',active.length,num(sum(active,'count'))+' registros en la selección'],['Vistas de vídeo',agg(active,'v'),num(sum(active,'vs'))+' vídeos con dato'],['Horas vistas',agg(active,'h'),num(sum(active,'streams'))+' directos'],['Vídeos destacados',signals.length,'Al menos 5 × la mediana']].map(([t,v,d])=>'<article><small>'+t+'</small><strong>'+num(v)+'</strong><small>'+d+'</small></article>').join('');
 $('tabs').innerHTML=navItems.map(([j,t])=>'<button class="'+(j===tab?'on':'')+'" aria-pressed="'+(j===tab)+'" onclick="switchTab('+j+')">'+t+'</button>').join('');
 let html='',note='';
 if(tab===0){
 let sorted=[...active].sort((a,b)=>all?a.n.localeCompare(b.n,'es'):(b[sort]??-1)-(a[sort]??-1)),top=Math.max(1,...active.map(o=>o.v||0));
 html='<div class="line"><div><h2>'+ (all?'Inventario alfabético':'Resultados del mes')+'</h2><p>Abre un nombre para revisar sus publicaciones y directos.</p></div>'+(all?'':'<label>Ordenar por<select onchange="sort=this.value;render()">'+Object.entries({v:'Vistas de vídeo',h:'Horas vistas',g:'Interacciones',count:'Registros'}).map(([v,n])=>'<option value="'+v+'" '+(sort===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>')+'</div>';
 html+=table(['Creador','Registros','Vistas de vídeo','vs. mes anterior','Interacciones','Directos','Horas vistas','Pico'],sorted.map(o=>'<tr><td>'+person(o)+'</td><td>'+num(o.count)+'</td><td><b>'+num(o.v)+'</b><div class="bar" style="width:'+100*o.v/top+'%"></div></td><td>'+delta(o.v,before.get(o.n)?.v)+'</td><td>'+num(o.g)+'</td><td>'+num(o.streams)+'</td><td>'+num(o.h)+'</td><td>'+num(o.peak)+'</td></tr>'));
 note=(last?'El cambio compara las vistas de los vídeos publicados en cada mes por el mismo nombre de Sideqik.':'Falta el mes anterior. La variación queda en blanco.')+' El pico es el máximo de espectadores de un solo directo. Una raya indica que falta el dato o la base de comparación.';
 }
 if(tab===1){html='<h2>Qué merece una segunda mirada</h2><p>Compara cada vídeo con la mediana de la misma cuenta, red y formato durante el mes. Mínimo de 10 vídeos con dato.</p>'+table(['Creador','Cuenta y red','Fecha','Publicación','Vistas','Mediana','Muestra','Veces'],signals.map(({o,p,med,n,ratio})=>'<tr><td>'+person(o)+'</td><td>'+esc(net(p[2]))+'<small>'+esc(p[1])+'</small></td><td>'+date(p)+'</td><td class="txt">'+post(p)+'</td><td>'+num(p[6])+'</td><td>'+num(med)+'</td><td>'+n+'</td><td><span class="pill">'+num(ratio)+' ×</span></td></tr>'));note='El umbral de 5 veces es exploratorio. Revisa colaboraciones, antigüedad y contexto antes de recomendar un formato. En YouTube la duración aproxima el formato.'}
 if(tab===2){let series=months().map(k=>{let a=selected(db.months[k]);return {k,n:a.length,v:agg(a,'v'),h:agg(a,'h'),s:sum(a,'streams'),c:sum(a,'vs')}}),max=Math.max(1,...series.map(v=>v.v||0));
 html='<h2>Vistas por mes de publicación</h2><p>Se aplican los filtros actuales a todos los meses. La composición del grupo puede variar.</p><div id="chart">'+series.map(a=>'<div class="col '+(a.k===m?'sel':'')+'">'+num(a.v)+'<div style="height:'+130*a.v/max+'px"></div>'+a.k+'</div>').join('')+'</div>'+table(['Mes','Perfiles','Vídeos con dato','Vistas','vs. anterior','Directos','Horas vistas'],series.map(a=>'<tr><td>'+monthName(a.k)+'</td><td>'+a.n+'</td><td>'+a.c+'</td><td>'+num(a.v)+'</td><td>'+delta(a.v,series.find(b=>b.k===prev(a.k))?.v)+'</td><td>'+a.s+'</td><td>'+num(a.h)+'</td></tr>'));note='Solo se comparan meses consecutivos disponibles. Los meses antiguos han podido acumular más visualizaciones. Para medir crecimiento de canal utiliza las capturas diarias de Creator Intelligence.'}
 if(tab===3){html='<h2>Correspondencias con Creator Intelligence</h2><p>'+num(sum(active,'hits'))+' vídeos coinciden por ID en '+new Set(active.flatMap(o=>[...o.ids])).size+' canales de YouTube. '+active.filter(o=>o.ig.size).length+' perfiles coinciden por usuario de Instagram. Estas cifras incluyen todas las redes de los perfiles visibles.</p>'+table(['Nombre de Sideqik','Grupo','Evidencia del mes','Asignar en todos los meses'],active.map(o=>'<tr><td>'+person(o)+'</td><td>'+esc(o.market)+'</td><td class="txt">'+esc(o.why)+'</td><td><select aria-label="Grupo de '+esc(o.n)+'" onchange="assign('+o.i+',this.value)">'+[['','Automático'],...Object.entries({"ES": "Español", "EN": "Inglés", "PT": "Portugués", "FR": "Francés", "IT": "Italiano", "TR": "Turco", "PL": "Polaco", "DE": "Alemán", "IN": "India · programa", "OT": "Sin asignar / otros"})].map(([v,t])=>'<option value="'+v+'" '+(db.edits[o.n]===v?'selected':'')+'>'+t+'</option>').join('')+'</select></td></tr>'));
 note='Sin coincidencia de vídeo, el mismo nombre de Sideqik y la misma cuenta de YouTube de otro mes sugieren el grupo. Confirma los casos dudosos. Selecciona «Todos» para localizar perfiles sin asignar. Guarda una copia después de corregir. En el archivo hay '+x.edge+' registros en el límite del mes siguiente o anterior. Se conserva el periodo de la exportación.'}
 if(tab===4){
  const a=annual(m),period=monthName(a.windowMonths[0])+' – '+monthName(m);
  $('subtitle').textContent=period+' · '+a.available.length+' de 12 archivos mensuales · Filtros aplicados a todo el periodo';
  $('kpis').innerHTML=annualCard('Vídeos con dato',num(a.n),'Una lectura por cuenta y enlace')+annualCard('Vistas de vídeo',num(a.n?a.views:null),'Acumuladas al exportar')+annualCard('Directos',num(a.streams),'Emisiones por plataforma')+annualCard('Horas vistas',num(a.hours),'En los directos con dato');
  html='<div class="line"><h2>Resultados por plataforma</h2><span class="pill">'+esc(period)+'</span></div><p>El periodo termina en el mes seleccionado. La cobertura indica en cuántos meses hay vídeos con vistas o directos.</p>';
  if(a.missing.length)html+='<p class="note"><b>Periodo parcial.</b> Faltan los archivos de '+a.missing.map(monthName).join(', ')+'.</p>';
  const lines=a.rows.map(g=>'<tr><td><b>'+esc(net(g.n))+'</b></td><td>'+g.periods.size+' / 12</td><td>'+num(g.views.length)+'</td><td><b>'+num(g.v)+'</b><div class="bar" style="width:'+(a.views?100*g.v/a.views:0)+'%"></div></td><td>'+num(g.views.length?median(g.views):null)+'</td><td>'+num(g.s)+'</td><td>'+num(g.hw?g.h:null)+'</td></tr>');
  if(lines.length)lines.push('<tr><td><b>Total</b></td><td>'+a.seen+' / 12</td><td>'+num(a.n)+'</td><td><b>'+num(a.n?a.views:null)+'</b></td><td>'+num(a.n?median(a.rows.flatMap(g=>g.views)):null)+'</td><td>'+num(a.streams)+'</td><td>'+num(a.hours)+'</td></tr>');
  html+=table(['Red','Cobertura','Vídeos','Vistas','Mediana por vídeo','Directos','Horas vistas'],lines);
  note='Se cuenta una vez cada combinación de red, cuenta y enlace de vídeo. Cuando hay varias lecturas se usa la que tiene más vistas. Una pieza publicada en varias redes cuenta una vez en cada una. Los directos se contabilizan aparte. Las vistas corresponden a vídeos publicados en el periodo y pueden incluir reproducciones posteriores. La cobertura de las cuentas puede variar.';
 }
 if(tab>=5){[html,note]=special(tab,m)}
 let review='',annualScope=[m];if(tab===4){for(let j=1;j<12;j++)annualScope.unshift(prev(annualScope[0]));annualScope=annualScope.filter(k=>db.months[k])}
 if(tab===2||tab===4){
 const scope=tab===2?months():annualScope;
 const visiblePosts=new Set(scope.flatMap(k=>selected(db.months[k]).flatMap(o=>o.ps)));const found=[...overlaps.values()].map(a=>a.filter(([k,p])=>scope.includes(k)&&visiblePosts.has(p))).filter(a=>a.length>1&&a.some(([k,p])=>visiblePosts.has(p)));
 if(found.length)review='<details><summary>Enlaces repetidos · '+found.length+'</summary><p class="note">Las filas originales se muestran aquí. Si coinciden perfil, cuenta de Instagram, URL, formato y hora, el informe mensual toma una sola fila, la de más vistas y, en caso de empate, más interacciones. Las fechas distintas se conservan en su mes. En la vista anual cada enlace de vídeo se cuenta una vez por red y cuenta.</p>'+table(['Cuenta','Red','Mes','Fecha','Publicación','Vistas'],found.flatMap(a=>[...a].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,p])=>'<tr><td>'+esc(p[1])+'</td><td>'+esc(net(p[2]))+'</td><td>'+k+'</td><td>'+date(p)+'</td><td class="txt">'+post(p)+'</td><td>'+num(p[6])+'</td></tr>')))+'</details>'
 }
 const issues=(tab===9||tab===2?months():tab===4?annualScope:[m]).flatMap(k=>(db.months[k].discrepancies||[]).map(([name,value,reported])=>[k,name,value,reported]));
 if(issues.length&&tab===9)review+='<details><summary>Diferencias de interacciones en el Excel · '+[...new Set(issues.map(a=>monthName(a[0])))].join(', ')+'</summary><p class="note">El informe suma las interacciones de cada publicación. Esta comprobación incluye todas las cuentas y redes del Excel. La fila total ya incluye las diferencias individuales.</p>'+table(['Mes','Perfil','Detalle de Posts','Perfil o resumen','Diferencia'],issues.map(([k,n,v,r])=>'<tr><td>'+k+'</td><td>'+esc(n)+'</td><td>'+num(v)+'</td><td>'+num(r)+'</td><td>'+num(v-r)+'</td></tr>'))+'</details>';
 $('body').innerHTML='<section>'+html+'<p class="note">'+note+'</p></section>'+review;
}
function assign(i,v){let name=people[i].n;if(v)Object.defineProperty(db.edits,name,{value:v,enumerable:true,writable:true,configurable:true});else delete db.edits[name];for(let x of Object.values(db.months))cache.delete(x);$('status').textContent='Asignación actualizada para '+name+'. Guarda una copia para conservarla.';render()}
function showCreator(i){let o=active.find(o=>o.i===i);if(!o||excluded(o.n))return;let d=$('detail'),nets=[...new Set(o.ps.map(p=>p[2]))];d.innerHTML='<div class="sticky line"><div><h2>'+esc(o.n)+'</h2><small>'+monthName($('month').value)+' · '+esc(o.why)+'</small></div><button onclick="$(\'detail\').close()">Cerrar ×</button></div>'+smartProfile(o)+'<h3>Datos del filtro actual</h3>'+table(['Red','Registros','Vistas','Mediana de vídeo','Directos','Horas vistas'],nets.map(n=>{let ps=o.ps.filter(p=>p[2]===n),v=ps.filter(p=>p[6]!=null);return '<tr><td>'+esc(net(n))+'</td><td>'+ps.length+'</td><td>'+num(agg(ps,6))+'</td><td>'+num(v.length?median(v.map(p=>p[6])):null)+'</td><td>'+ps.filter(p=>p[5]==='Directo').length+'</td><td>'+num(agg(ps,8))+'</td></tr>'}))+'<h3 class="note">Publicaciones y directos por fecha</h3>'+table(['Fecha','Red y formato','Contenido','Vistas','Interacciones','Horas','Pico'],[...o.ps].sort((a,b)=>b[3]-a[3]).map(p=>'<tr><td>'+date(p)+'</td><td>'+esc(net(p[2]))+'<small>'+esc(p[5])+'</small></td><td class="txt">'+post(p)+'<small>'+esc(p[11])+'</small></td><td>'+num(p[6])+'</td><td>'+num(p[7])+'</td><td>'+num(p[8])+'</td><td>'+num(p[10])+'</td></tr>'));d.showModal();d.scrollTop=0}

function conflict(x){
 const key=p=>JSON.stringify([p[2],p[1],p[4],p[5],p[3]]),keys=new Set(x.posts.map(key));
 for(let month of months()){if(month===x.month)continue;
 if(db.months[month].posts.some(p=>keys.has(key(p))))return month}
}
function confirmReplacement(message){
 const modal=$('replaceMonth');
 $('replaceMessage').textContent=message;
 modal.returnValue='';
 return new Promise(resolve=>{
  modal.onclose=()=>resolve(modal.returnValue==='replace');
  $('cancelMonth').onclick=()=>modal.close('cancel');
  $('acceptMonth').onclick=()=>modal.close('replace');
  modal.showModal();
 })
}
$('files').onchange=async e=>{
 const files=Array.from(e.target.files),log=[];let changed=false;
 $('restore').disabled=$('files').disabled=$('save').disabled=true;
 for(let f of files){$('status').textContent=log.concat('Leyendo '+f.name+'…').join('\n');await new Promise(r=>setTimeout(r,20));
 try{let x=await parse(f),old=db.months[x.month];
 if(old?.digest===x.digest){log.push(x.month+' · Copia idéntica omitida.');continue}
 let clash=conflict(x);check(!clash,'Hay publicaciones repetidas con '+clash+'. Revisa los intervalos.');
 if(old&&!await confirmReplacement('¿Sustituir '+x.month+' ('+old.posts.length+' registros) por '+f.name+' ('+x.posts.length+' registros)? Se conservarán las asignaciones.')){log.push(x.month+' · Sin cambios.');continue}
 db.months[x.month]=x;changed=true;log.push(x.month+' · '+num(x.posts.length)+' registros validados.')
 }catch(ex){log.push(f.name+' · No se ha importado. '+ex.message)}
 }
 if(changed){init();log.push('Guarda una copia para conservar los cambios.')}
 $('status').textContent=log.join('\n');e.target.value='';$('restore').disabled=$('files').disabled=false;showWorkspace(!!months().length)
};
async function pack(){let data=await new Response(new Blob([JSON.stringify(db)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),a=new Uint8Array(data),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return '<!doctype html>\n'+skeleton.replace('>SEED<','>'+btoa(s)+'<')}
$('save').onclick=async()=>{let b=$('save');b.disabled=true;try{let url=URL.createObjectURL(new Blob([await pack()],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Creator_Intelligence_'+months()[0]+'_'+months().at(-1)+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);$('status').textContent='Copia preparada. Comprueba la descarga y abre el nuevo HTML para continuar.'}catch(e){$('status').textContent='Error al guardar. '+e.message}finally{b.disabled=false}};
$('month').onchange=$('scope').onchange=$('market').onchange=$('network').onchange=$('query').oninput=render;
const initialMarket=document.documentElement.getAttribute?.('data-market')==='EN'?'EN':'ES';
const isRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const textField=x=>typeof x==='string';
const isMetric=x=>x==null||Number.isFinite(x);
async function decodeArchive(seed){
 check(seed.length<=85000000,'Copia demasiado grande.');
 const stream=new Blob([Uint8Array.from(atob(seed),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
 const reader=stream.getReader(), chunks=[];
 let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   size+=value.length;
   check(size<=256*1024*1024,'El histórico supera los 256 MiB descomprimidos.');
   chunks.push(value);
  }
 }finally{await reader.cancel()}
 const candidate=JSON.parse(await new Blob(chunks).text());
 check(isRecord(candidate)&&isRecord(candidate.months)&&isRecord(candidate.map),'Estructura de copia no válida.');
 for(const k of ['policy','decisions','tasks','savedLists','edits','accountEdits']){
  candidate[k]??={};check(isRecord(candidate[k]),'Preferencias dañadas.');
 }
 return candidate
}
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
async function restoreArchive(file){
 check(!months().length,'Para abrir otra copia, empieza una sesión nueva.');
 check(file.size<90000000,'Archivo demasiado grande.');
 // Extract only the data block. Never insert or execute the uploaded markup.
 const match=(await file.text()).match(/<script id="data" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/);
 check(match,'Selecciona una copia HTML guardada con Creator Intelligence.');
 const next=await decodeArchive(match[1]);
 validateArchive(next);
 const previous=db;
 try{db=next;init()}
 catch(error){db=previous;indexMatches();showWorkspace(false);throw error}
}
$('restore').onchange=async e=>{
 const input=e.target,file=input.files[0];if(!file)return;
 input.disabled=$('save').disabled=$('files').disabled=true;
 $('status').textContent='Validando los meses y sus totales…';
 try{
  await restoreArchive(file);
  $('status').textContent=months().length+' meses recuperados · '+num(months().reduce((n,k)=>n+db.months[k].posts.length,0))+' registros. Guarda una copia después de cada cambio.';
 }catch(error){$('status').textContent='No se ha abierto la copia. '+error.message}
 finally{input.value='';input.disabled=$('files').disabled=false;showWorkspace(!!months().length)}
};
async function start(){
 $('market').value=initialMarket;
 db=await decodeArchive($('data').textContent);
 if(months().length)init();else showWorkspace(false)
}
/*FEATURES*/
start().catch(e=>$('status').textContent='Abre el informe descargado en Chrome o Edge actualizado. '+e.message)
