import {sideqikAnnual,sideqikCreators} from '../reports/annual.mjs';
import {sideqikView} from '../reports/annual-view.mjs';
import {reviewVideo,closeVideo} from './video.js';
import {catalog,attachClips,study,featureText,mediaKey} from './learning.js';
import {createModel} from './model.js';
import {requestAccess} from './access.js';
import {openUpdates,attachUpdates} from './updates.js';
import {english as en,t,setupLanguage,warning,busy,reportsURL} from './language.js';
const $=id=>document.getElementById(id);
let M, locked=true, lastActive, timer, lastAnnual;
let learningIndex,learningReady=false;
const expire=30*60*1000;
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
function closeSpace(){
  locked=true; closeVideo();clearInterval(timer); M=null;lastAnnual=null;learningIndex=null;
  $('space').remove(); $('dialog').remove(); $('password').value='';
  location.replace(reportsURL());
}
$('leave').onclick=closeSpace;
window.addEventListener('pagehide',()=>{
 $('password').value='';
 if(!locked){closeVideo();$('space').hidden=true;$('dialog').close();}
});
window.addEventListener('pageshow',e=>{if(e.persisted)closeSpace()});
function checkExpiry(){
 if(!locked&&Date.now()-lastActive>=expire){closeSpace();return true}
 return false;
}
for(const event of ['pointerdown','keydown','scroll','touchstart']){
 window.addEventListener(event,()=>{if(!locked&&!checkExpiry())lastActive=Date.now()},{passive:true,capture:true});
}
document.addEventListener('visibilitychange',checkExpiry);
async function unlock(){
 const encoder=new TextEncoder(),subtle=crypto.subtle;
 const {response,aes,learning}=await requestAccess($('password'));
 if(response.status===401)return null;
 if(!response.ok||response.headers.get('Content-Type')!=='application/octet-stream')throw Error();
 busy('Abriendo informes…','Opening reports…');
 const {original:buf,updates}=await openUpdates(response,await response.arrayBuffer(),aes);
 async function decode(bytes,context){
   const data=await subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:encoder.encode(context)},aes,bytes.slice(12));
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Response(stream).json();
 }
 const limit=Number(response.headers.get('X-Edition-Bytes'))||buf.byteLength;
 const db=await decode(buf.slice(0,limit),'CCI/partnerships/1');
 if(limit<buf.byteLength){
   try{db.editorial=await decode(buf.slice(limit),'CCI/partnerships/editorial/1')}
   catch{console.warn(t('Suplemento editorial no disponible. Se usarán las sugerencias del informe.','Editorial supplement unavailable. Using report suggestions.'))}
 }
 attachUpdates(db,updates);
 const intake=await learning;
 learningReady=!!intake;
 learningIndex=catalog(db);
 if(intake)try{await attachClips(learningIndex,intake)}catch{learningReady=false;learningIndex=catalog(db)}
 return createModel(db);
}
$('login').onsubmit=async e=>{
 e.preventDefault();
 if($('enter').disabled)return;
 warning();busy('Comprobando…','Checking password…');
 try{
   if(!globalThis.DecompressionStream||!crypto.subtle){warning('Abre el panel en un navegador actualizado con HTTPS.','Use an up-to-date browser over HTTPS to open the dashboard.');return}
   M=await unlock();
   if(!M){warning('Contraseña incorrecta. Vuelve a intentarlo.','Incorrect password. Please try again.');$('password').focus();return}
   start(); $('gate').hidden=true;$('space').hidden=false;
   locked=false;lastActive=Date.now();timer=setInterval(checkExpiry,15000);
   $('page').focus({preventScroll:true});
 }catch{M=null;$('content').replaceChildren();warning('No se ha podido abrir el panel. Recarga la página y vuelve a intentarlo.','Could not open the dashboard. Reload the page and try again.')}
 finally{$('password').value='';busy()}
};
let groups,tabs,fields,labels;
function chrome(){
 groups=en?{ES:'Spanish',EN:'English',PT:'Portuguese',FR:'French',IT:'Italian',DE:'German',TR:'Turkish',PL:'Polish',IN:'India',OT:'Other / unassigned',ALL:'All markets'}:
  {ES:'Español',EN:'Inglés',PT:'Portugués',FR:'Francés',IT:'Italiano',DE:'Alemán',TR:'Turco',PL:'Polaco',IN:'India',OT:'Otros / sin asignar',ALL:'Todos los mercados'};
 tabs=en?{home:'Overview',directory:'Reports',annual:'2025–2026',trends:'Trends',agenda:'Outreach',campaign:'Campaigns'}:
  {home:'Resumen',directory:'Informes',annual:'2025–2026',trends:'Tendencias',agenda:'Agenda',campaign:'Campañas'};
 fields=en?{views:'Video views',hours:'Hours watched',n:'Measured videos',s:'Live streams',creators:'Creators',interactions:'Interactions'}:
  {views:'Vistas de vídeo',hours:'Horas vistas',n:'Vídeos medidos',s:'Directos',creators:'Creadores',interactions:'Interacciones'};
 $('leave').setAttribute('aria-label',t('Cerrar sesión','Sign out'));
 $('leave').querySelector('span').textContent=t('Salir','Sign out');
 document.querySelector('#space .brand').title=t('Volver a Chess Creator Intelligence','Back to Chess Creator Intelligence');
 for(const [key,name] of Object.entries({market:t('Mercado','Market'),month:t('Mes','Month'),network:t('Plataforma','Platform')}))$(key).setAttribute('aria-label',name);
 document.querySelector('[data-action="method"]').textContent=t('Cómo se calculan los datos','How the metrics are calculated');
 $('closeDialog').textContent=t('Cerrar','Close');
}
const state={tab:'home',name:null,annualId:'',annualQuery:'',back:'home',q:'',order:'views',full:false,trends:'topics',graph:'views',topic:-1,goal:'reach',theme:'any',kind:'all',picks:new Set(),lang:en?'EN':'ES',postType:'all',postLimit:10};
const E=x=>M.esc(x),N=x=>M.metric(x,en),fmt=x=>x==null?'—':x>=1e6?N(x/1e6)+' M':x>=10000?N(x/1000)+t(' mil','K'):N(x);
const differ=x=>x==null?'—':(x>0?'+':'')+N(x);
const cap=x=>x[0].toUpperCase()+x.slice(1);
const monthText=k=>cap(M.monthLabel(k,en).replace(' de ',' '));
const format=x=>M.formatLabel(x,en);
const snapshotDate=d=>en?new Date(d.slice(0,10)+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):d.slice(0,10).split('-').reverse().join('/');
const pct=()=>t(' %','%');
const opts=(obj,value)=>Object.entries(obj).map(([v,n])=>`<option value="${E(v)}" ${String(value)===v?'selected':''}>${E(n)}</option>`).join('');
const action=(a,text,value='',cls='link')=>`<button class="${cls}" data-action="${a}" data-id="${E(value)}">${text}</button>`;
const empty=msg=>`<div class="empty">${msg||t('Sin resultados con estos filtros.','No results for these filters.')} ${action('reset',t('Restablecer filtros','Reset filters'))}</div>`;
const title=(name,right='')=>`<div class="line"><h2>${name}</h2>${right}</div>`;
const smallLink=(page,label=t('Ver todo','View all'))=>action('tab',label+' '+icon('arrow'),page);
const caption=t=>`<span class="caption">${t}</span>`;
const badge=(s,c='')=>`<span class="tag ${c}">${s}</span>`;
const segmented=(obj,current,key)=>`<div class="seg">${Object.entries(obj).map(([k,v])=>`<button data-action="${key}" data-id="${k}" aria-pressed="${current===k}">${v}</button>`).join('')}</div>`;
const table=(heads,lines)=>lines.length?`<div class="overflow"><table><thead><tr>${heads.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${lines.join('')}</tbody></table></div>`:empty();
const href=(p,text)=>/^https?:\/\//i.test(p[4])?`<a href="${E(p[4])}" rel="noopener noreferrer" target="_blank">${text} ↗</a>`:text;
const search=()=>`<label class="search">${icon('search')}<input type="search" aria-label="${t('Buscar creador o cuenta','Search for a creator or account')}" id="query" autocomplete="off" placeholder="${t('Nombre, canal o @usuario','Name, channel or @handle')}" value="${E(state.q)}"></label>`;
const avatar=o=>`<span class="avatar a${o.i%5}" aria-hidden="true">${E(o.label.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase())}</span>`;
const identity=(o,sub='')=>action('person',avatar(o)+`<span><b>${E(o.label)}</b><small>${sub||E(o.n===o.label?o.handles.slice(0,2).join(' · '):o.n)}</small></span>`,o.i,'person');
let active=[],inventory=[],agenda=[],highlights=[],topics=[],series=[],campaign=[],directory=[],searchable=[];
function filtersUI(market,month,network){
 labels=M.labels(en);
 $('market').innerHTML=opts(Object.fromEntries(Object.entries(groups).filter(([k])=>M.markets.has(k)||k==='ALL')),market);
 $('month').innerHTML=opts(Object.fromEntries(M.months().reverse().map(k=>[k,monthText(k)])),month);
 $('network').innerHTML=opts({'':t('Todas las redes','All platforms'),...Object.fromEntries([...M.networks].sort().map(k=>[k,M.net(k)]))},network);
}
function start(){
 filtersUI(M.markets.has('ES')?'ES':'ALL',M.monthKey(),'');
 refresh();
}
// A language switch is a view change only. Keep the current report, filters and campaign selection.
function languageChanged(){
 chrome();
 state.lang=en?'EN':'ES';
 if(!M||locked)return;
 const open=document.querySelector('.profile details')?.open;
 filtersUI(M.market(),M.monthKey(),M.filterNet());
 render();
 if(open&&document.querySelector('.profile details'))document.querySelector('.profile details').open=true;
}
setupLanguage('reports',languageChanged);
chrome();
function refresh(){
 M.filters($('month').value,$('market').value,$('network').value);
 active=M.rows(); inventory=M.rows(M.monthKey(),true);
 for(const o of [...active,...inventory]){
   const {n,...stats}=M.totals(o.ps);Object.assign(o,stats,{videos:n});
 }
 agenda=M.agenda(active);series=M.timeline();topics=M.trends(active);highlights=M.detect(active);
 state.picks.clear();state.postLimit=10;
 if(!series.some(o=>o[state.graph]!=null))state.graph=series.some(o=>o.views!=null)?'views':'hours';
 render();
}
function render(){
 const tab=state.tab;
 $('month').hidden=tab==='annual';
 $('tabs').innerHTML=Object.entries(tabs).map(([k,v])=>`<button data-action="tab" data-id="${k}" ${k===(state.name?'directory':tab)?'aria-current="page"':''}>${v}</button>`).join('');
 $('scope').innerHTML=icon('lock')+' Sideqik &nbsp; / &nbsp; '+E(groups[M.market()]);
 $('page').textContent=state.name?(en?'Creator report':'Informe individual'):(en?
  {home:'Monthly overview',annual:'2025–2026 review',directory:'Creator reports',trends:'Trends',agenda:'Outreach priorities',campaign:'Campaign shortlist'}:
  {home:'Resumen del mes',annual:'Informe 2025–2026',directory:t('Informes individuales','Creator reports'),trends:t('Tendencias','Trends'),agenda:'Agenda de contactos',campaign:'Selección para campañas'})[tab];
 $('source').textContent=tab==='annual'?'Sideqik · 2025 / 2026':'Sideqik · '+monthText(M.monthKey())+(M.snapshot()?t(' · Corte ',' · Snapshot ')+snapshotDate(M.snapshot()):'');
 $('content').innerHTML=state.name?profile():({home,directory:reports,annual:annualPage,trends:trendPage,agenda:agendaPage,campaign:campaignPage})[tab]();
 if(!state.name&&['directory','home'].includes(tab))lookup();
 if(tab==='annual')updateAnnual();
}
function nav(tab,name=null){
 if(!name&&tab!==state.tab&&!(state.tab==='home'&&tab==='directory'))state.q='';
 if(name){state.back=state.tab;state.postLimit=10;state.postType='all'}
 state.name=name;state.tab=tab;state.topic=-1;render();
 window.scrollTo(0,0);$('page').focus({preventScroll:true});
}
function kpis(now,before,personal=false){
 return '<div class="kpis">'+(personal?['views','n','hours','s']:['creators','views','n','hours']).map(key=>{
   const a=now?.[key],b=before?.[key];
   const change=b>0&&a!=null?(a/b-1)*100:null;
   const delta=change==null?t('Sin referencia','No baseline'):badge(differ(change)+pct(),change<0?'amber':'mint')+' vs. '+M.monthLabel(before.k,en).split(' ')[0];
   return `<article class="kpi"><div>${icon(({creators:'people',views:'eye',n:'video',hours:'clock',s:'video'})[key])}${fields[key]}</div><strong>${N(a)}</strong><small>${delta}</small></article>`;
 }).join('')+'</div>';
}
function graph(data,individual=false){
 const key=state.graph,peak=Math.max(1,...data.map(x=>x[key]||0));
 const max=Math.ceil(peak/(10**Math.floor(Math.log10(peak))))*(10**Math.floor(Math.log10(peak)));
 const bars=data.map((x,i)=>{
   const v=x[key],label=M.monthLabel(x.k,en).slice(0,3),desc=monthText(x.k)+' · '+N(v);
   if(x.missing){
     const gap=monthText(x.k)+' · '+t('Sin datos','No data');
     return `<button disabled aria-label="${gap}" title="${gap}" class="barItem"><svg width="100%" height="140" aria-hidden="true"><text x="50%" y="130" text-anchor="middle" fill="currentColor">—</text></svg><span>${label}</span></button>`;
   }
   const h=v==null?0:Math.max(v?1:0,Math.round(v/max*136));
   return `<button data-action="period" aria-label="${desc}" title="${desc}" data-id="${x.k}" class="barItem ${i===data.length-1?'current':''}"><svg width="100%" height="140" aria-hidden="true"><rect x="17%" y="${140-h}" width="66%" height="${h}" rx="4"/></svg><span>${label}</span></button>`
 }).join('');
 const gaps=data.filter(x=>x.missing).map(x=>monthText(x.k));
 const coverage=gaps.length?'<p class="muted">'+t('Sin datos en ','No data for ')+gaps.join(', ')+'.</p>':'';
 const panel=segmented({views:t('Vistas','Views'),hours:t('Horas','Hours')},key,'graph');
 return `<article class="chart">${title(t('Evolución','Performance over time'),panel)}<p class="muted" id="chartLabel">${fields[key]} · ${monthText(data[0].k)} – ${monthText(data.at(-1).k)}</p>${coverage}
 <div class="plot"><div class="ticks">${[max,max/2,0].map(v=>'<span>'+fmt(v)+'</span>').join('')}</div><div class="bars">${bars}</div></div>
 <div class="footnote"><span>${individual?t('Histórico del creador','Creator history'):t('Actividad de las cuentas seleccionadas','Selected accounts')}</span><b id="readout">${monthText(data.at(-1).k)} · ${N(data.at(-1)[key])}</b></div></article>`;
}
function home(){
 if(!active.length)return empty(t('Sin actividad de ajedrez en esta selección.','No chess activity for this selection.'))+action('all',t('Ver todo el perfil de las cuentas','View all account activity'),'', 'secondary');
 return kpis(series.at(-1),series.at(-2))+`<div class="grid wide">${graph(series)}
 <article class="find">${title(t('Informes individuales','Creator reports'),smallLink('directory',t('Ver todos','View all')))}${search()}<div id="result"></div></article></div>
 <div class="grid"><article>${title(t('Prioridades de contacto','Outreach priorities'),smallLink('agenda',t('Agenda','Outreach')))}
 ${agenda.slice(0,3).map(({o,v})=>`<div class="row">${identity(o,E(M.net(v.chosen.p[2]))+' · '+N(v.chosen.p[v.chosen.k])+(v.chosen.s?t(' esp. medios',' avg. viewers'):t(' vistas',' views')))}${action('reason',E(labels.kinds[v.kind]),o.i,'tag blue')}</div>`).join('')||caption(t('Faltan métricas de audiencia.','Audience metrics are unavailable.'))}</article>
 <article>${title(t('Temas en alza','Rising topics'),smallLink('trends',t('Tendencias','Trends')))}${topics.filter(t=>t.shift>0&&t.i<labels.topics.length-1).slice(0,3).map(t=>`<div class="row">${action('topic',E(labels.topics[t.i]),t.i,'plain')}${badge(differ(t.shift)+' pp','mint')}</div>`).join('')||caption(t('No hay subidas comparables en este mercado y mes.','No comparable increases for this market and month.'))}</article></div>`;
}

function reports(){
 return `<article class="directory">
 <div class="line"><div>${search()}</div><div class="controls">
 ${segmented({chess:t('Ajedrez · ','Chess · ')+active.length,full:t('Toda la actividad · ','All activity · ')+inventory.length},state.full?'full':'chess','scope')}
 <select id="sort" aria-label="${t('Ordenar por','Sort by')}">${opts({views:t('Más vistas','Most views'),hours:t('Más horas vistas','Most hours watched'),videos:t('Más vídeos','Most videos'),interactions:t('Más interacciones','Most interactions'),label:t('Nombre A–Z','Name A–Z')},state.order)}</select></div></div>
 <div id="result"></div></article>`;
}
const matches=(list,q)=>list.filter(o=>o.search.includes(M.compactName(q)));
function lookup(){
 if(!$('result'))return;
 const full=state.tab==='directory'&&state.full,order=state.tab==='home'?'views':state.order;
 const rows=matches(full?inventory:active,state.q).sort((a,b)=>(order==='label'?0:(b[order]??-1)-(a[order]??-1))||a.label.localeCompare(b.label,t('es','en')));
 directory=rows;
 let other='';
 if(!rows.length&&state.q){
   if(!full&&matches(inventory,state.q).length)other=action('all',t('Buscar en toda la actividad','Search all activity'));
   else if(M.market()!=='ALL'||M.filterNet())other=action('global',t('Buscar en todos los mercados y redes','Search all markets and platforms'));
 }
 if(!rows.length){$('result').innerHTML=`<div class="empty">${t('No hay coincidencias.','No matches.')} ${other||action('clear',t('Limpiar filtros','Clear filters'))}</div>`;return}
 if(state.tab==='home'){
  $('result').innerHTML=rows.slice(0,4).map(o=>`<div class="row">${identity(o)}${action('person',t('Ver informe ','View report ')+icon('arrow'),o.i)}</div>`).join('');
  return;
 }
 const list=rows.map(o=>`<tr><td>${identity(o)}</td><td>${E(o.market)}</td><td data-label="${t('Vídeos','Videos')}">${N(o.videos)}</td><td data-label="${t('Vistas','Views')}">${N(o.views)}</td><td data-label="${fields.hours}">${N(o.hours)}</td><td>${N(o.interactions)}</td><td>${action('person',t('Ver informe ','View report ')+icon('arrow'),o.i)}</td></tr>`);
 const canDownload=rows.some(o=>active.some(a=>a.i===o.i));
 $('result').innerHTML=`<div class="line listHead">${caption(N(rows.length)+t(' perfiles · ',' profiles · ')+(full?t('Toda la actividad de las cuentas seleccionadas','All activity for the selected accounts'):t('Publicaciones con indicios de ajedrez','Posts identified as chess content')))}${!full&&canDownload?`<div class="controls">${downloads('zip')}</div>`:''}</div>`+
 table([t('Creador','Creator'),t('Mercado','Market'),t('Vídeos','Videos'),t('Vistas','Views'),t('Horas vistas','Hours watched'),t('Interacciones','Interactions'),''],list)+caption(t('Cada ficha permite consultar todas las publicaciones de la cuenta. Los informes descargables incluyen solo contenido de ajedrez.','Open a profile to see all posts for the account. Downloaded reports cover chess content only.'));
}
function downloads(kind){
 return (en?['EN','ES']:['ES','EN']).map((id,i)=>{
  const label=kind==='zip'?'ZIP':t('Informe','Report');
  return action(kind,(i?'':icon('download')+' ')+label+' '+id,id,kind==='report'&&!i?'primary':'secondary');
 }).join('');
}
function profile(){
 const o=inventory.find(o=>o.n===state.name);
 let back=action('back',t('← Volver a ','← Back to ')+tabs[state.back].toLowerCase());
 if(!o)return back+empty(t('Sin actividad para este creador con los filtros actuales.','No activity for this creator with the current filters.'));
 const data=M.timeline(o),v=M.insight(o),has=v.now.ps.length>0;
 const source=o.alias?.instagram?` · <a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/${encodeURIComponent(o.alias.instagram)}/">@${E(o.alias.instagram)} ↗</a>`:'';
 const annual=action('annual',t('Informe 2025–2026','2025–2026 review'),o.n,'secondary');
 const actions=`<div class="controls">${annual}${has?downloads('report')+action('print',t('Imprimir','Print'),'','secondary'):''}</div>`;
 let out=`<div class="subnav">${back}${actions}</div><article class="profile"><div class="bio">${avatar(o)}<div><h2>${E(o.label)}</h2>${caption(E(o.n)+' · '+E(groups[o.market])+' · '+monthText(M.monthKey())+' · '+E(M.filterNet()?M.net(M.filterNet()):t('Todas las redes','All platforms'))+source)}</div></div>
 <details><summary>${t('Cuentas y origen del cruce','Accounts and how they were matched')}</summary><p>${E(M.matchLabel(o.why,en))}</p>${[...M.groupedBy(o.ps,p=>p[2])].map(([n,ps])=>`<p><b>${E(M.net(n))}</b> · ${E([...new Set(ps.map(p=>p[1]))].join(', '))}</p>`).join('')}
 ${o.counters?.length?table([t('Referencia de canal','Channel'),t('Fecha','Date'),t('Seguidores','Followers'),t('Cambio 30 d','30-day change')],o.counters.map(([k,user,d,s,c])=>`<tr><td>${E(M.net(k))} · ${E(user)}</td><td>${E(en&&/^\d{4}-\d{2}-\d{2}/.test(d)?snapshotDate(d):d)}</td><td>${N(s)}</td><td>${differ(c)}</td></tr>`))+caption(t('Corte de canal independiente del mes de Sideqik.','The channel snapshot date is independent of the selected Sideqik month.')):''}</details></article>`;
 if(has){
   const f=v.briefs.sort((a,b)=>b.n-a.n).map(b=>`<tr><td><b>${E(M.net(b.p[2]))} · ${E(format(b.p[5]))}</b>${caption(E(b.p[1]))}</td><td>${N(b.n)}</td><td>${N(b.base)}</td><td>${N(b.prior.length>=3?b.before:null)}</td><td>${differ(b.change)}${b.change!=null?pct():''}</td><td>${href(b.p,N(b.p[b.k]))}</td></tr>`);
   out+=kpis(data.at(-1),data.at(-2),true)+`<div class="grid wide">${graph(data,true)}<article class="idea">${badge(t('Siguiente paso','Next step'),'mint')}<h2>${E(labels.kinds[v.kind])}</h2><p>${E(M.reason(v,en))}</p><p>${E(v.chosen?M.outreach.describe(v,en).pitch:M.experiment(v,en))}</p>${v.chosen?action('reason',t('Preparar mensaje ','Draft message ')+icon('arrow'),o.i):''}</article></div>`;
   if(f.length)out+='<article>'+title(t('Rendimiento por formato','Performance by format'))+table([t('Cuenta y formato','Account and format'),t('Muestra','Sample'),t('Mediana','Median'),t('Mes anterior','Previous month'),t('Cambio','Change'),t('Mejor resultado','Best result')],f)+caption(t('Vídeos en vistas y directos en espectadores medios. El cambio necesita al menos tres publicaciones por periodo.','Videos show views and live streams show average viewers. A comparison requires at least three posts in each period.'))+'</article>';
   out+=creatorLearning(o);
 }else{
   out+='<article>'+t('Sin publicaciones identificadas como ajedrez con estos filtros. Puedes revisar la actividad completa debajo.','No chess posts were identified with these filters. You can review all activity below.')+'</article>';
   state.postType='full';
 }
 const posts=(state.postType==='full'?o.ps:v.now.ps).filter(p=>state.postType==='videos'?p[5]!=='Directo'&&p[6]!=null:state.postType==='live'?p[5]==='Directo':true);
 const postRows=[...posts].sort((a,b)=>(b[6]??-1)-(a[6]??-1)||(b[8]??-1)-(a[8]??-1)||b[3]-a[3]).slice(0,state.postLimit).map(p=>`<tr><td class="post">${href(p,E(p[12]||p[1]))}${caption(M.date(p,en)+' · '+E(M.net(p[2]))+' · '+E(p[1])+' · '+E(format(p[5])))}${p[5]==='Directo'||p[6]!=null||/video|vídeo|reel|short/i.test(p[5])?action('videoPost',t('Analizar vídeo','Review video'),o.ps.indexOf(p)):''}</td><td>${N(p[6])}</td><td>${N(p[7])}</td><td>${N(p[8])}</td><td>${N(p[9])}</td><td>${N(p[10])}</td></tr>`);
 const options=has?{all:t('Ajedrez','Chess'),videos:t('Vídeos','Videos'),live:t('Directos','Live streams'),full:t('Toda la actividad','All activity')}:{full:t('Toda la actividad','All activity')};
 return out+`<article id="posts">${title(t('Publicaciones · ','Posts · ')+N(posts.length),segmented(options,state.postType,'posts'))}${table([t('Contenido','Content'),t('Vistas','Views'),t('Interacciones','Interactions'),t('Horas vistas','Hours watched'),t('Media en vivo','Avg. viewers'),t('Pico','Peak viewers')],postRows)}${posts.length>state.postLimit?action('more',t('Ver más publicaciones','Show more posts')):''}</article>`;
}
function trendPage(){
 const sub=state.trends;
 let out=`<div class="subnav">${segmented({topics:t('Temas','Topics'),highlights:t('Destacados','Highlights'),series:t('Evolución','Performance over time')},sub,'sub')}</div>`;
 if(sub==='series')return out+graph(series)+'<article>'+title(t('Histórico mensual','Monthly history'))+table([t('Mes','Month'),t('Creadores','Creators'),t('Vídeos','Videos'),t('Vistas','Views'),t('Directos','Live streams'),t('Horas vistas','Hours watched'),t('Interacciones','Interactions')],[...series].reverse().map(x=>`<tr><td>${action('period',monthText(x.k),x.k)}</td>${['creators','n','views','s','hours','interactions'].map(k=>'<td>'+N(x[k])+'</td>').join('')}</tr>`))+caption(t('Cada mes agrupa el contenido por publicación. Las vistas se acumulan hasta la fecha de extracción.','Posts are grouped by publication month. Views are cumulative up to the export date.'))+'</article>';
 if(sub==='highlights'){
   const lines=highlights.map(({o,p,ratio,med,n})=>`<tr><td class="post">${href(p,E(p[12]||p[1]))}${caption(E(M.net(p[2]))+' · '+M.date(p,en)+' · '+E(format(p[5])))}</td><td>${action('person',E(o.label),o.i)}</td><td>${N(p[6])}</td><td>${N(med)}</td><td>${N(n)}</td><td>${badge(N(ratio)+' ×','blue')}</td></tr>`);
   return out+'<article>'+title(t('Vídeos destacados · ','Standout videos · ')+lines.length)+caption(t('Al menos cinco veces la mediana de la misma cuenta, red y formato en el mes. Mínimo de diez vídeos medidos.','At least five times the monthly median for the same account, platform and format. At least ten measured videos are required.'))+table([t('Publicación','Post'),t('Creador','Creator'),t('Vistas','Views'),t('Mediana','Median'),t('Muestra','Sample'),t('Resultado','Result')],lines)+'</article>';
 }
 if(!M.ranked())return out+empty(t('Elige un mercado concreto para comparar temas. Puedes consultar los destacados y el histórico con los filtros actuales.','Choose a specific market to compare topics. You can still view highlights and history with the current filters.'));
 if(!topics.length)return out+empty(t('No hay vídeos medidos en este mes y red.','No measured videos for this month and platform.'));
 const current=topics.find(t=>t.i===state.topic)||topics.find(t=>t.shift>0&&t.makers>=2&&t.share<=.5&&t.i<labels.topics.length-1)||topics[0];
 const lines=topics.map(z=>`<tr ${current===z?'class="chosen"':''}><td>${action('topic',E(labels.topics[z.i]),z.i)}</td><td>${N(z.seen.length)}</td><td>${N(z.makers)}</td><td>${N(z.pre.length)} → ${N(z.cur.length)}</td><td>${badge(z.shift==null?'—':differ(z.shift)+' pp',z.shift==null?'':z.shift>=0?'mint':'amber')}</td></tr>`);
 const change=current.shift==null?t('Sin muestra comparable suficiente.','Not enough comparable videos.'):
  t('La cuota de vídeos varió <b>'+differ(current.shift)+' puntos</b> frente al mes anterior.','The share of videos changed by <b>'+differ(current.shift)+' percentage points</b> from last month.');
 const concentration=current.share>.5?t('Una cuenta aporta el '+N(current.share*100)+' % de los vídeos comparables de este tema.','One account contributed '+N(current.share*100)+'% of comparable videos on this topic.'):'';
 const details=`<article class="idea">${badge(t('Tema seleccionado','Selected topic'),'blue')}<h2>${E(labels.topics[current.i])}</h2><p>${change} ${concentration}</p>
 <b>${t('Idea para probar','Idea to try')}</b><p>${E(M.tests[current.i][+en])}</p>
 ${current.leader?`<b>${t('Ejemplo del mes','Example from this month')}</b><p>${href(current.leader.p,E(current.leader.p[12]||current.leader.o.label))}</p>${identity(current.leader.o,N(current.leader.p[6])+t(' vistas · ',' views · ')+E(M.net(current.leader.p[2])))}`:''}</article>`;
 return out+`<div class="grid topics"><article>${title(t('Cuota de publicación','Share of videos'))}${caption(t('Cambio en puntos porcentuales (pp) entre las mismas cuentas y redes. Mide la frecuencia de publicación.','Change in each topic’s share of videos, in percentage points (pp), using the same accounts and platforms in both months.'))}${table(en?['Topic','Videos','Creators¹','Comparable videos¹','Change']:['Tema',t('Vídeos','Videos'),'Creadores¹','Comparables¹',t('Cambio','Change')],lines)}${caption(t('¹ Muestra común del mes anterior y el seleccionado. Mínimo de 15 vídeos por periodo y 5 del tema entre ambos.','¹ Accounts active in both months. At least 15 videos per month and 5 on the topic across both months are required.'))}</article>${details}</div>`;
}
const ratioText=x=>x.toLocaleString(en?'en-US':'es-ES',{maximumFractionDigits:2})+'×';
function marketOverview(){
 const study=M.outreach.overview(agenda,en);
 if(!study)return '';
 const label=E(groups[study.market])+' · '+E(study.platform)+' · '+E(study.format);
 const first=study.rows[0];
 const insight=first?t('Señales del periodo','Patterns this period'):
  t('Sin una tendencia clara para recomendar','No clear pattern to recommend');
 return `<details class="marketIntro">
 <summary><span>${t('Qué funciona en el mercado','What works in this market')}</span> <span>${label}</span></summary>
 <p>${insight}</p>
 ${study.rows.map(x=>`<div class="marketRow"><div><b>${E(cap(x.label))}</b>${caption(x.up+'/'+x.n+t(' creadores por encima de su referencia · ',' creators above baseline · ')+x.count+t(' publicaciones',' posts'))}</div><div><b>${ratioText(x.ratio)}</b>${caption(E(x.unit))}</div>${href(x.example,t('Ejemplo','Example'))}</div>`).join('')}
 ${caption(study.start+' — '+study.end+' · '+study.n+t(' perfiles con muestra suficiente para el formato más frecuente de la agenda. Para cada creador se compara el rendimiento con su propia mediana en otras publicaciones del mismo formato, cuenta y mes. Cada creador pesa lo mismo. Los filtros de prioridad no cambian esta referencia.',
 ' profiles with enough data for the most common format in this list. Each creator is compared with their own median for other posts in the same format, account and month. Each creator gets equal weight. Priority filters do not affect this reference.'))}
 ${caption(t('Se muestran hasta cuatro señales con al menos tres creadores, dos publicaciones por creador, un 60 % por encima de la referencia y una mediana de 1,15× o más. La comparación individual excluye al propio creador y puede ser diferente. Un mismo contenido puede tener varios rasgos. Los resultados son descriptivos.',
 'Up to four patterns are shown with at least three creators, two posts per creator, 60% above baseline and a median of 1.15× or more. Individual comparisons exclude that creator and can differ. A single post may have several features. Results are descriptive.'))}
 </details>`;
}
function creatorLearning(o){
 const own=study(learningIndex,{owner:o.n,month:M.monthKey(),network:M.filterNet()});
 if(!own.total)return '';
 const label=t('Qué le funciona a esta cuenta','What works for this account');
 const sorted=[...own.signals].sort((a,b)=>Number(b.video)-Number(a.video));
 return `<details class="learning ownStudy"><summary>${label} · ${own.start} — ${own.month}</summary>
  <p>${N(own.total)} ${t('publicaciones con vistas','posts with views')} · ${learningReady?N(own.videos):'—'} ${t('vídeos analizados y vinculados','analyzed videos matched')}</p>
  ${caption(t('Comparamos la mediana de vistas con y sin cada rasgo dentro del mismo mes, red, cuenta y formato. Se necesitan dos publicaciones por lado. Cada mes pesa igual. Probar exige tres meses comparables, un 60 % por encima de la referencia y una mediana de 1,15× o más. Es una pista editorial.',
   'We compare median views with and without each feature within the same month, platform, account and format. Two posts per side are required. Months have equal weight. Test requires three comparable months, 60% above baseline and a median of 1.15× or more. This is an editorial clue.'))}
  ${sorted.map(x=>`<div class="learnRow"><div><b>${E(featureText(x.key,en))}</b>${caption(E(x.account)+' · '+E(M.net(x.net))+' · '+E(format(x.format)))}</div>
   <div><b>${ratioText(x.ratio)}</b> · ${x.up}/${x.months} ${t('meses por encima','months above baseline')}
   ${caption(N(x.with)+t(' con el rasgo · ',' with feature · ')+N(x.n-x.with)+t(' sin él',' without'))}</div>
   ${badge(x.supported?t('Probar','Test'):x.opposite?t('Revisar','Review'):t('Observar','Watch'),x.supported?'mint':'blue')}</div>`).join('')||
   caption(t('Aún no hay meses con muestras en ambos grupos.','No months with samples on both sides yet.'))}</details>`;
}
function learningPanel(){
 const results=study(learningIndex,{market:M.market(),month:M.monthKey(),network:M.filterNet()});
 const section=video=>{
  const rows=results.signals.filter(x=>x.video===video);
  const head=video?t('Vídeo y sonido','Picture and sound'):t('Texto de las publicaciones','Post text');
  const note=video&&!learningReady?t('No se pudieron leer las medidas guardadas.','Saved measurements unavailable.'):
   video&&!results.videos?t('Todavía no hay vídeos analizados con resultados de Sideqik en este filtro.','No analyzed videos with matching Sideqik results in this filter yet.'):
    t('Faltan comparaciones válidas en este grupo.','Not enough matched observations in this group.');
  return `<h3>${head}</h3>`+(!rows.length?caption(note):rows.map(x=>`<div class="learnRow">
    <div><b>${E(featureText(x.key,en))}</b>${caption(E(groups[x.market])+' · '+E(M.net(x.net))+' · '+E(format(x.format)))}</div>
    <div><b>${ratioText(x.ratio)}</b> · ${x.up}/${x.people} ${t('creadores por encima','creators above baseline')}
     ${caption(N(x.with)+t(' con el rasgo · ',' with feature · ')+N(x.n-x.with)+t(' sin él',' without'))}</div>
    ${badge(x.supported?t('Probar','Test'):t('Observar','Watch'),x.supported?'mint':'blue')}
   </div>`).join(''));
 };
 return `<details class="learning"><summary>${t('Aprendizaje editorial','Editorial learning')} · ${results.start} — ${results.month}</summary>
   <div class="learnStats"><span>${N(results.people)} ${t('creadores','creators')}</span>
   <span>${N(results.total)} ${t('publicaciones con vistas','posts with views')}</span>
   <span>${learningReady?N(results.videos):'—'} ${t('vídeos analizados y vinculados','analyzed videos matched')}</span></div>
   ${results.unassigned?caption(N(results.unassigned)+t(' perfiles sin mercado aportan datos a su informe individual y se excluyen de la comparación por mercados.',' profiles without an assigned market contribute to their own report and are excluded from market comparisons.')):''}
   ${section(true)}
   <a class="learnOwner" href="/partnerships/personal/?lang=${en?'en':'es'}" target="_blank" rel="noopener noreferrer">${t('Gestionar vídeos en Mi panel → Importar','Manage videos in My workspace → Import')} ↗</a>
   ${section(false)}
   <details><summary>${t('Cómo se comparan','How this works')}</summary>
   <p>${t('Hasta 12 meses de publicaciones de ajedrez con enlace único y vistas en Sideqik. Se compara la mediana de vistas con y sin cada rasgo dentro de la misma cuenta, red, formato y mes. Se exigen dos publicaciones por lado. Las medidas ausentes quedan fuera. Cada creador aporta una mediana, con el mismo peso. Se separan los mercados y se omiten los que no estén asignados.',
   'Up to 12 months of chess posts with unique links and Sideqik views. We compare median views with and without each feature within the same account, platform, format and month. Each side needs two posts. Missing measurements are excluded. Creators contribute one median each, with equal weight. Markets are separate and unassigned markets are omitted.')}</p>
   <p>${t('Se muestran grupos de tres o más creadores. Probar requiere una mediana de al menos 1,15× y un 60 % por encima de su referencia. Los textos son extractos y las vistas corresponden al momento de exportación. La fecha, el tema y el alcance pueden influir. Los resultados son asociaciones. Un rostro puede ser una foto. Los cambios de plano y el sonido se estiman mediante muestreo.',
   'Groups need three or more creators. Test requires a median of at least 1.15× and 60% above baseline. Post texts are excerpts and views are snapshots taken at export. Timing, topic and reach may affect results. These are associations. Faces may include photos. Visual changes and audio levels are sampled.')}</p></details></details>`;
}
function learningProposal(o,x){
 const post=x.post;
 const clip=learningIndex.get(mediaKey(post[4]))?.clip;
 const scope={month:M.monthKey(),network:post[2],format:post[5]};
 const own=study(learningIndex,{...scope,owner:o.n,account:post[1]}).signals;
 const peers=study(learningIndex,{...scope,market:o.market,exclude:o.n}).signals;
 const rows=[...own,...peers.filter(s=>!own.some(r=>r.key===s.key&&r.opposite))];
 const signal=rows.find(s=>s.supported&&s.video)||rows.find(s=>s.supported);
 composer.pattern=null;
 let detail='';
 if(clip){
  const [,length,cut,sound,face]=clip;
  detail=`<p><b>${t('Vídeo analizado','Analyzed video')}</b> · ${N(length/10)} s`+
   (cut>=0?' · '+t('primer cambio fuerte','first strong change')+' ≈ '+N(cut/10)+' s':'')+
   (sound>=0?' · '+t('sonido desde','sound from')+' ≈ '+N(sound/10)+' s':'')+
   (face===1?' · '+t('posible rostro al inicio','possible face at start'):'')+'</p>';
 }
 if(!signal)return detail;
 const item=english=>({name:featureText(signal.key,english),pitch:featureText(signal.key,english,true),
   observation:ratioText(signal.ratio)+' · '+signal.up+'/'+(signal.months?
    signal.months+(english?' months above baseline':' meses por encima de su referencia'):
    signal.people+(english?' other creators above baseline':' otros creadores por encima de su referencia')),
   test:english?'Change only this feature. Compare seven-day views on two tests and two usual posts in the same format.':
    'Cambia solo este rasgo. Compara las vistas a siete días de dos pruebas y dos publicaciones habituales del mismo formato.'});
 const hint=item(en);
 composer.pattern={ES:item(false),EN:item(true)};
 return detail+`<details class="marketStudy"><summary>${signal.months?t('Prueba basada en su historial','Test based on their history'):t('Prueba basada en otros creadores','Test based on other creators')} · ${E(hint.name)}</summary>
  <p>${E(hint.observation)} · ${N(signal.n)} ${t('publicaciones en hasta 12 meses','posts over up to 12 months')}</p>
  <p>${E(hint.pitch)}</p>${action('usePattern',t('Usar en el borrador','Use in draft'))}</details>`;
}
function agendaPage(){
 const list=agenda.filter(x=>state.kind==='all'||x.v.kind===+state.kind);
 return `<article>${title(t('A quién contactar · ','Who to contact · ')+list.length,`<select id="kind" aria-label="${t('Prioridad','Priority')}">${opts({all:t('Todas las prioridades','All priorities'),...labels.kinds.slice(0,5)},state.kind)}</select>`)}
 ${caption(t('Las propuestas combinan el historial de la cuenta y los resultados de su mercado. Elige un enfoque y edita el mensaje antes de copiarlo.','Suggestions combine account history with market performance. Pick an angle and edit the message before copying.'))}
 ${action('video',t('Analizar un vídeo','Review a video'),'','secondary avStandalone')}
 ${learningPanel()}
 ${marketOverview()}
 ${list.map(({o,v})=>`<div class="agendaRow">${identity(o)}<div>${badge(E(labels.kinds[v.kind]),v.kind===2?'amber':'blue')}<h3 class="agendaLead">${E(M.outreach.describe(v,en).title)}</h3><p>${E(M.reason(v,en))}</p></div>${action('reason',t('Ver propuesta','View suggestion'),o.i,'secondary')}</div>`).join('')||empty(t('Sin prioridades en este filtro.','No priorities for this filter.'))}</article>`;
}
function campaignPage(){
 if(!M.ranked())return empty(t('Selecciona un mercado concreto para comparar candidatos.','Choose a specific market to compare creators.'));
 const live=state.goal==='live',options=(live?['twitch','kick','youtube']:['youtube','instagram','tiktok','facebook','twitch','twitter']).filter(n=>M.networks.has(n));
 const channel=M.filterNet()||options[0];
 const incompatible=!options.includes(channel);
 campaign=incompatible?[]:M.candidates(active,state.goal,channel,state.theme,live?3:5);
 const controls=`<div class="controls"><select id="goal" aria-label="${t('Objetivo','Goal')}">${opts(labels.goals,state.goal)}</select><select id="channel" aria-label="${t('Red de campaña','Campaign platform')}">${opts(Object.fromEntries((incompatible?[channel,...options]:options).map(n=>[n,M.net(n)])),channel)}</select>
 ${!live?`<select id="theme" aria-label="${t('Tema','Topic')}">${opts({any:t('Cualquier tema','Any topic'),...labels.topics},state.theme)}</select>`:''}</div>`;
 const lines=campaign.map(r=>`<tr><td><label class="choose"><input type="checkbox" data-choose="${r.o.i}" aria-label="${t('Seleccionar','Select')} ${E(r.o.label)}" ${state.picks.has(r.o.i)?'checked':''}> ${E(r.o.label)}</label>${caption(E(r.p[1]))}</td><td>${E(format(r.p[5]))}</td><td>${N(r.n)}</td><td><b>${N(r.score)}${state.goal==='growth'?pct():''}</b></td><td>${action('person',t('Ver informe','View report'),r.o.i)}</td></tr>`);
 const minimum=live?t('3 directos','3 streams'):t('5 vídeos','5 videos');
 const rule=t(minimum+' como mínimo por cuenta y formato.','At least '+minimum+' per account and format.');
 const extra=state.goal==='react'?t('Cada vídeo necesita al menos 100 vistas y un registro de interacciones.','Each video needs at least 100 views and a recorded interaction count.'):
  state.goal==='growth'?t('El mínimo se exige en ambos meses.','The minimum applies to both months.'):'';
 return `<article>${title(t('Buscar candidatos','Find creators'),controls)}<p>${E(labels.objectives[state.goal])} · ${rule} ${extra}</p>
 ${lines.length?`<div class="line">${caption(t('Se muestra el mejor formato elegible de cada creador.','Each creator is shown with their best qualifying format.'))}${action('csv',icon('download')+t(' Exportar CSV ',' Export CSV ')+'<span id="picked">'+(state.picks.size||lines.length)+'</span>','','secondary')}</div>`+table([t('Creador','Creator'),t('Formato','Format'),t('Muestra','Sample'),t('Resultado','Result'),''],lines):empty(incompatible?t('Elige una red compatible con el objetivo.','Choose a platform that supports this goal.'):t('Ninguna cuenta alcanza el mínimo con estos filtros.','No accounts meet the minimum with these filters.'))}</article>`;
}

function modal(html){
 $('modal').innerHTML=html;
 if(!$('dialog').open)$('dialog').showModal();
}
let composer;
$('dialog').addEventListener('close',()=>{
 composer=null;
 if($('draft'))$('modal').replaceChildren();
});
function marketDetails(x){
 const rows=x.rows.sort((a,b)=>Number(b.tag===x.signal?.tag&&b.rate===x.signal?.rate)-Number(a.tag===x.signal?.tag&&a.rate===x.signal?.rate)).slice(0,6);
 const info=x.market.off?'':`<div class="scopeLine">${E(groups[x.market.market]||x.market.market)} · ${E(M.net(x.post[2]))} · ${E(format(x.post[5]))} · ${E(x.market.start)} — ${E(x.market.end)}</div>`;
 const rule=t('Se analizan los textos y temas de hasta tres meses. Cada publicación se compara con la mediana de al menos tres publicaciones sin ese rasgo, de la misma cuenta, red, formato y mes. Se exigen cinco observaciones por mes y al menos dos ejemplos por creador. Cada creador aporta una mediana. Se excluye al perfil analizado.',
 'Captions and topics cover up to three months. Each post is compared with the median of at least three other posts without that feature on the same account, platform, format and month. We require five observations per month and at least two examples per creator. Each creator contributes one median. The current creator is excluded.');
 const tableHTML=rows.length?`<div class="overflow"><table><thead><tr><th>${t('Rasgo','Feature')}</th><th>${t('Por encima','Above baseline')}</th><th>${t('Muestra','Posts')}</th><th>${t('Mediana','Median')}</th></tr></thead><tbody>${rows.map(r=>
  `<tr><td>${E(cap(r.label))}${caption(E(r.unit))}</td><td>${r.up}/${r.n}</td><td>${r.count}</td><td>${ratioText(r.ratio)}</td></tr>`).join('')}</tbody></table></div>`:'';
 const extra=x.signal?.example;
 return `<details class="marketStudy"><summary>${t('Ver datos y método','See data and method')}</summary>
 ${info}${x.caption?`<p>${href(x.post,E(x.caption))}</p>`:''}
 ${x.market.off?'':tableHTML+
  (extra?`<p>${href(extra,t('Ver un ejemplo del mercado','View a market example'))}</p>`:'')+
  caption(rule)+caption(t('Una señal requiere al menos tres creadores, un 60 % por encima de su referencia y una mediana de 1,15× o más. Se usan las vistas al exportar. Los directos se comparan por audiencia media y la interacción exige al menos 100 vistas por pieza. Las asociaciones no demuestran causalidad.',
  'A signal requires at least three creators, 60% above baseline and a median ratio of at least 1.15×. Views are measured at export. Streams use average viewers. Engagement requires at least 100 views per post. Associations do not establish cause.'))}
 ${x.editorial?`<div class="editorial"><b>${t('Nota editorial del perfil · todas las redes','Profile editorial note · all platforms')}</b><p>${E(x.editorial)}</p></div>`:''}</details>`;
}
function proposal(id,mode='open',value=''){
 const o=active.find(o=>o.i===+id); if(!o)return;
 const v=M.insight(o);
 if(!v.chosen)return;
 if(mode==='open')composer={id,choice:0,edits:new Map(),reviews:new Map()};
 if(!composer||composer.id!==id)return;
 const c=composer,key=()=>c.choice+'-'+state.lang;
 const old=$('draft');
 if(old&&mode!=='open')c.edits.set(key(),old.value);
 if(mode==='language')state.lang=value;
 if(mode==='angle')c.choice=Number(value);
 const x=M.outreach.describe(v,en,c.choice);
 const message=c.edits.get(key())??M.draftText({v},state.lang==='EN',c.choice);
 const review=c.reviews.get(key())?.[en?'EN':'ES'];
 const marketHint=x.signal?cap(x.marketText):x.marketText;
 const other=x.rows.find(r=>r.supported&&!r.conflict);
 const context=x.signal||!other?marketHint:
  t('Como referencia para otro enfoque, ','For a different angle, consider ')+other.label+' · '+ratioText(other.ratio)+' '+other.unit+' ('+other.n+t(' creadores).',' creators).');
 const langSwitch=segmented({ES:'ES',EN:'EN'},state.lang,'language');
 modal(`<section class="proposal">
 <div class="line"><h2 id="modalHeading">${E(o.label)}</h2>${badge(E(labels.kinds[v.kind]),v.kind===2?'amber':'blue')}</div>
 ${caption(E(v.chosen.p[1])+' · '+E(monthText(M.monthKey()))+' · '+E(groups[o.market]||o.market))}
 <div class="angles" role="group" aria-label="${t('Enfoque','Angle')}">${segmented(x.buttonNames,String(c.choice),'angle')}</div>
 <div class="evidence" aria-live="polite">
 <h3>${E(x.title)}</h3>
 <p>${E(x.claim)} ${href(x.post,t('Ver fuente','View source'))}</p>
 <p><b>${t('Mercado','Market')}</b> · ${E(context)}</p>
 ${x.personalText?`<p>${x.signal.conflict?badge(t('Resultados opuestos','Opposite results'),'amber')+' ':''}${E(x.personalText)}</p>`:''}
 <div class="avSource">${action('videoDraft',t('Analizar vídeo','Review video'),'','secondary')}
 ${review?`<span>${E(review.name)} · ${E(review.observation)}</span>`:''}</div>
 ${learningProposal(o,x)}
 ${marketDetails(x)}</div>
 <div class="line"><label for="draft">${t('Borrador de contacto','Outreach draft')}</label>${langSwitch}</div>
 <textarea id="draft" rows="6" spellcheck="true"></textarea>
 <div class="line">${action('copy',t('Copiar mensaje','Copy message'),'','primary')}
 ${action('original',t('Restaurar borrador','Reset draft'),'','link')}</div>
 <div class="measure"><b>${t('Cómo evaluarlo','How to evaluate')}</b> · ${E(review?.test||x.metricPlan)}</div>
 </section>`);
 const draft=$('draft');draft.value=message;draft.lang=state.lang.toLowerCase();draft.dataset.id=id;
 if(mode!=='open')$('modal').querySelector('[data-action="'+mode+'"][aria-pressed=true]')?.focus({preventScroll:true});
 else $('dialog').scrollTop=0;
}
function openVideo(action,id){
 const shared={en,download};
 if(action==='video')return reviewVideo(shared);
 const draft=action==='videoDraft',c=composer;
 const o=draft?active.find(o=>o.i===+c?.id):inventory.find(o=>o.n===state.name);
 if(!o)return;
 const v=draft?M.insight(o):null;
 const p=draft?M.outreach.describe(v,en,c.choice).post:o.ps[Number(id)];
 if(!p)return;
 const context=[o.label,M.net(p[2]),format(p[5]),M.date(p,en),p[12],
  p[6]!=null?N(p[6])+t(' vistas',' views'):''].filter(Boolean).join(' · ');
 reviewVideo({...shared,context,source:p[4],apply:draft?review=>applyEvidence(c,v,review):null});
}
function applyEvidence(c,v,review){
  if(locked||checkExpiry()||composer!==c||!$('draft'))return;
  c.edits.set(c.choice+'-'+state.lang,$('draft').value);
  for(const lang of ['ES','EN']){
   const key=c.choice+'-'+lang,original=M.outreach.describe(v,lang==='EN',c.choice);
   const current=c.edits.get(key)??original.draft;
   const last=c.reviews.get(key)?.[lang]?.pitch??original.pitch;
   // Replace only our own suggested ending. Never discard changes to a custom draft.
   const message=current.endsWith(last)?current.slice(0,-last.length)+review[lang].pitch:
    current.trimEnd()+'\n\n'+review[lang].pitch;
   c.edits.set(key,message);c.reviews.set(key,review);
  }
  $('draft').value=c.edits.get(c.choice+'-'+state.lang);
  proposal(c.id,'review');$('draft').focus();
}
function annualPage(){
 return `<div class="annual-controls">
 <label><span>${t('Buscar creador','Find a creator')}</span><input id="annual-query" type="search" autocomplete="off" value="${E(state.annualQuery)}"></label>
 <label><span>${t('Informe','Report')}</span><select id="annual-person"></select></label>
 ${action('annual-download',t('Descargar informe HTML','Download HTML report'),'','secondary')}
 </div><div id="annual-result" class="annual-result"></div>`;
}
function updateAnnual(){
 const db=M.annualSource(), roster=sideqikCreators(db,M.market());
 const key=M.compactName(state.annualQuery);
 const matches=roster.filter(o=>!key||M.compactName(o.search).includes(key));
 if(!matches.some(o=>o.name===state.annualId))state.annualId='';
 if(key&&matches.length===1)state.annualId=matches[0].name;
 $('annual-person').replaceChildren(new Option(t('Panorama del mercado','Market overview'),''),...matches.map(o=>new Option(o.label,o.name)));
 $('annual-person').value=state.annualId;
 const scope={market:M.market(),creatorId:state.annualId,network:M.filterNet()};
 const cacheKey=JSON.stringify(scope);
 if(lastAnnual?.key!==cacheKey)lastAnnual={key:cacheKey,report:sideqikAnnual(db,scope)};
 const {report}=lastAnnual;
 const display=roster.find(o=>o.name===state.annualId)?.label||groups[M.market()]||M.market();
 const label=display+(scope.network?' · '+M.net(scope.network):'');
 $('annual-result').innerHTML=`<h2>${E(label)}</h2>`+
  (key&&!matches.length?`<p role="status">${t('No se encontró un creador. Se muestra el mercado.','No matching creator. Showing the market.')}</p>`:'')+
  sideqikView(report,{en,creator:!!state.annualId,formats:format});
}
function downloadAnnual(){
 const content=$('annual-result').cloneNode(true);
 content.querySelectorAll('details').forEach(section=>{section.open=true});
 const header=t('Informe Sideqik 2025–2026','Sideqik 2025–2026 review');
 const style='body{font:16px/1.6 system-ui;color:#172734;max-width:900px;margin:2rem auto;padding:0 1rem}article{padding:1rem;margin:1rem 0;border:1px solid #b1c2ca;border-radius:8px}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:.4rem;border-bottom:1px solid #b1c2ca}a{color:#087562}.overflow{overflow:auto}@media print{article{break-inside:avoid}}';
 download('Sideqik-2025-2026-'+M.compactName(state.annualId||M.market())+'-'+(en?'en':'es')+'.html',
  `<!doctype html><html lang="${en?'en':'es'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${header}</title><style>${style}</style><main><h1>${header}</h1>${content.innerHTML}</main></html>`);
}
function download(name,data,type='text/html;charset=utf-8'){
 const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
function csv(){
 const rows=campaign.filter(r=>!state.picks.size||state.picks.has(r.o.i));
 const lines=[[t('Mes','Month'),t('Mercado','Market'),t('Creador','Creator'),t('Red','Platform'),t('Cuenta','Account'),t('Formato','Format'),t('Objetivo','Goal'),t('Muestra','Sample'),t('Resultado','Result'),t('Ejemplo','Example')],...rows.map(r=>[M.monthKey(),M.market(),r.o.label,M.net(r.p[2]),r.p[1],format(r.p[5]),labels.objectives[state.goal],r.n,N(r.score),r.p[4]])];
 const cell=x=>'"'+(/^[\s]*[=@+\-]/.test(String(x))?"'":'')+String(x).replaceAll('"','""')+'"';
 download(t('Campaña_','Campaign_')+M.market()+'_'+M.monthKey()+'.csv','\ufeff'+lines.map(row=>row.map(cell).join(t(';',','))).join('\r\n'),'text/csv;charset=utf-8');
}
$('closeDialog').onclick=()=>$('dialog').close();
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]');if(!b||locked||checkExpiry())return;
 const {action:a,id}=b.dataset;
 if(a==='tab'){if(id==='directory')state.full=false;return nav(id)}
 if(a==='annual'){state.annualQuery='';state.annualId=id;return nav('annual')}
 if(a==='annual-download')return downloadAnnual();
 if(a==='person')return nav(state.tab,inventory.find(o=>o.i===+id)?.n);
 if(a==='back')return nav(state.back);
 if(a==='reset'||a==='clear'){
  Object.assign(state,{q:'',kind:'all',theme:'any',goal:'reach',name:null,full:false,graph:'views',topic:-1});
  $('month').selectedIndex=0;$('network').value='';$('market').value=M.markets.has('ES')?'ES':'ALL';
  return refresh();
 }
 if(a==='all'){state.full=true;state.tab='directory';return render()}
 if(a==='global'){state.tab='directory';state.full=true;$('market').value='ALL';$('network').value='';return refresh()}
 if(a==='scope'){state.full=id==='full';return render()}
 if(a==='period'){$('month').value=id;return refresh()}
 if(a==='graph'){state.graph=id;return render()}
 if(a==='sub'){state.trends=id;return render()}
 if(a==='topic'){
  state.trends='topics';state.topic=+id;state.tab='trends';render();
  if(innerWidth<960)document.querySelector('.topics .idea')?.scrollIntoView({block:'start'});else window.scrollTo(0,0);
  return;
 }
 if(a==='posts'||a==='more'){
   const y=$('posts').getBoundingClientRect().top;
   if(a==='posts'){state.postType=id;state.postLimit=10}else state.postLimit+=30;
   render();window.scrollBy(0,$('posts').getBoundingClientRect().top-y);return;
 }
 if(a==='print')return window.print();
 if(a==='report'){
  const o=active.find(o=>o.n===state.name);
  if(o)download(M.reportFile(o,id==='EN').split('/').pop(),M.monthlyReport(o,id==='EN'));
  return;
 }
 if(a==='zip'){
   const items=directory.map(o=>[M.reportFile(o,id==='EN'),M.monthlyReport(o,id==='EN')]);
   return download(t('Informes_','Reports_')+M.market()+'_'+M.monthKey()+'_'+id+'.zip',M.zipReports(items));
 }
 if(a==='csv')return csv();
 if(['video','videoPost','videoDraft'].includes(a))return openVideo(a,id);
 if(a==='usePattern'&&composer?.pattern){
  const o=active.find(o=>o.i===+composer.id);
  if(o)return applyEvidence(composer,M.insight(o),composer.pattern);
 }
 if(a==='reason')return proposal(id);
 if(a==='language'||a==='angle')return proposal($('draft').dataset.id,a,id);
  if(a==='original'&&composer){
   const o=active.find(o=>o.i===+composer.id);
   composer.reviews.delete(composer.choice+'-'+state.lang);
   $('draft').value=M.draftText({v:M.insight(o)},state.lang==='EN',composer.choice);
   proposal(composer.id,'resetDraft');
   $('draft').focus();
   return;
  }
 if(a==='copy'){
   try{await navigator.clipboard.writeText($('draft').value);b.textContent=t('Copiado','Copied')}
   catch{$('draft').select();b.textContent=t('Texto seleccionado · usa Ctrl/Cmd + C','Text selected · press Ctrl/Cmd + C')}
 }
 if(a==='method')modal(en?`<h2 id="modalHeading">How to read the reports</h2>
  <p><b>Coverage.</b> The same roster applies to every month. Market assignments come from program data and account matches. They do not describe where the audience lives.</p>
  <p><b>Chess.</b> We identify posts using the Chess category and keywords in the title or text. The filter can miss posts or include passing mentions. “All activity” expands the directory and post list. Creator analysis and downloads cover chess content only.</p>
  <p><b>Views.</b> Views are grouped by publication month and reflect the count at export. We keep the best observation for each platform, account and link. A post published on two platforms counts twice.</p>
  <p><b>Live streams.</b> Hours watched and average viewers are separate metrics. A dash means data is unavailable. Recordings and broadcasts may overlap.</p>
  <p><b>Access.</b> Reloading the page or being inactive for 30 minutes signs you out. Downloads open without a password. Share them only with the intended recipients.</p>`:`<h2 id="modalHeading">Cómo leer los informes</h2>
  <p><b>Alcance.</b> La selección del equipo se aplica a todos los meses. Los mercados se asignan por el programa y las coincidencias de cuentas. No indican dónde vive la audiencia.</p>
  <p><b>Ajedrez.</b> El filtro usa la categoría Chess y palabras del título o texto. Puede omitir contenido o incluir menciones accidentales. «Toda la actividad» amplía la tabla y las publicaciones de las cuentas seleccionadas. La ficha y las descargas se centran en ajedrez.</p>
  <p><b>Vistas.</b> Se agrupan por mes de publicación y reflejan el contador en el momento de la extracción. Se conserva la mejor observación por red, cuenta y enlace. Una publicación en dos redes cuenta dos veces.</p>
  <p><b>Directos.</b> Las horas vistas y los espectadores medios se leen por separado. Una raya indica que falta el dato. Las grabaciones y las emisiones pueden coincidir.</p>
  <p><b>Acceso.</b> La sesión se cierra al recargar o tras 30 minutos de inactividad. Los archivos que descargues se abren sin contraseña. El equipo decide con quién compartirlos.</p>`);
});
document.addEventListener('input',e=>{
 if(e.target.id==='query'){state.q=e.target.value;lookup()}
 if(e.target.id==='annual-query'){
   state.annualQuery=e.target.value;
   updateAnnual();
 }
});
document.addEventListener('change',e=>{
 if(e.target.id==='annual-person'){state.annualId=e.target.value;state.annualQuery='';$('annual-query').value='';updateAnnual();return}
 const el=e.target,k=el.id,val=el.value;
 if(['month','market','network','channel'].includes(k)){
    if(k==='channel')$('network').value=val;
    state.topic=-1;state.postType='all';state.q='';
    if(k==='market')state.name=null;
    refresh();
 }else if(['sort','kind','goal','theme'].includes(k)){
    state[k==='sort'?'order':k]=val;state.picks.clear();
    if(k==='goal'){
     state.theme='any';
     if(val==='live'&&!['twitch','youtube','kick'].includes(M.filterNet()))$('network').value='';
     return refresh();
    }
    render();
 }else if(el.hasAttribute('data-choose')){
    if(el.checked)state.picks.add(+el.dataset.choose);else state.picks.delete(+el.dataset.choose);
    $('picked').textContent=state.picks.size||campaign.length;
 }
});
for(const event of ['pointerover','focusin'])document.addEventListener(event,e=>{
 const bar=e.target.closest('.barItem');
 if(bar&&$('readout'))$('readout').textContent=bar.title;
});
