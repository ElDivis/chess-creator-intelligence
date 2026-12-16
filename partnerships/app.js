import {makeOffice,dedicated} from './office.js';
import {personal} from './keys.js';
import {translate,localize} from './language.js';
let english=new URL(location.href).searchParams.get('lang')==='en';
let access=null,office=null;
const tr=x=>english?translate(x):x;
import {createModel} from './model.js';
const $=id=>document.getElementById(id);
let M, locked=true, lastActive, timer;
const expire=30*60*1000;
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
const teach='No se ha podido abrir el panel. Recarga la página y vuelve a intentarlo.';
const originals=new Map();
for(const node of document.querySelectorAll('#gate .eyebrow,#gate p,#gate label,.backHome,#leave,footer button,#closeDialog')){
 originals.set(node,node.innerHTML);
}
function langUI(){
 document.documentElement.lang=english?'en':'es';
 for(const [node,html] of originals){node.innerHTML=html;if(english)localize(node)}
 $('enter').innerHTML=tr('Entrar')+' '+icon('arrow');
 $('loginLang').textContent=english?'Español':'English';
 $('lang').textContent=english?'ES':'EN';
 for(const [id,k] of [['leave','Cerrar sesión'],['reveal','Mostrar contraseña'],['network','Plataforma'],['market','Mercado'],['month','Mes']])$(id).setAttribute('aria-label',tr(k));
}
langUI();
$('lang').onclick=$('loginLang').onclick=()=>{
 if($('enter').disabled)return;
 english=!english;langUI();state.lang=english?'EN':'ES';
 if(!locked){fillFilters(M.market(),M.monthKey(),M.filterNet());render()}
};
function closeSpace(){
  locked=true; clearInterval(timer); M=null;
  $('space').remove(); $('dialog').remove(); $('password').value='';
  location.replace('/partnerships/'+(english?'?lang=en':''));
}
$('leave').onclick=closeSpace;
$('reveal').onclick=()=>{
 const on=$('password').type==='password';
 $('password').type=on?'text':'password';
 $('reveal').setAttribute('aria-pressed',String(on));
 $('reveal').setAttribute('aria-label',on?'Ocultar contraseña':'Mostrar contraseña');
};
window.addEventListener('pagehide',()=>{
 $('password').value='';
 if(!locked){$('space').hidden=true;$('dialog').close();}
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
 const salt=Uint8Array.from(document.querySelector('meta[name=edition]').content.match(/../g),h=>parseInt(h,16));
 const code=$('password').value.trim();
 access=null;
 if(code.startsWith('CCI1-')){
  $('password').value='';
  if(!/^CCI1-[a-f0-9]{16}-[\w-]{43}$/.test(code))return null;
  const grant=await personal(code,document.querySelector('meta[name=edition]').content);
  if(!grant)return null;
  access=grant.access;
  return openArchive(grant.response,grant.aes,encoder);
 }
 const pass=encoder.encode(code);
 $('password').value='';
 const key=await subtle.importKey('raw',pass,'PBKDF2',false,['deriveBits']);
 pass.fill(0);
 const bits=new Uint8Array(await subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,512));
 const aes=await subtle.importKey('raw',bits.subarray(32),'AES-GCM',false,['decrypt']);
 const res=fetch('/api/partnerships/open',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   headers:{'Content-Type':'application/octet-stream'},body:bits.slice(0,32)});
 bits.fill(0);
 const response=await res;
 if(response.status===401)return null;
 return openArchive(response,aes,encoder);
}
async function openArchive(response,aes,encoder){
 if(!response.ok||response.headers.get('Content-Type')!=='application/octet-stream')throw Error();
 $('enter').textContent=tr('Abriendo informes…');
 const buf=await response.arrayBuffer();
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12),additionalData:encoder.encode('CCI/partnerships/1')},aes,buf.slice(12));
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
 return createModel(await new Response(stream).json());
}
$('login').onsubmit=async e=>{
 e.preventDefault();
 if($('enter').disabled)return;
 $('enter').disabled=true;$('warning').textContent='';$('enter').textContent=tr('Comprobando…');
 try{
   if(!globalThis.DecompressionStream||!crypto.subtle){$('warning').textContent=tr('Abre el panel en un navegador actualizado con HTTPS.');return}
   M=await unlock();
   if(!M){$('warning').textContent=tr('Contraseña incorrecta. Vuelve a intentarlo.');$('password').focus();return}
   start(); $('gate').hidden=true;$('space').hidden=false;
   locked=false;lastActive=Date.now();timer=setInterval(checkExpiry,15000);office.sync();
   $('page').focus({preventScroll:true});
 }catch{M=null;$('content').replaceChildren();$('warning').textContent=tr(teach)}
 finally{$('password').value='';$('enter').disabled=false;$('enter').innerHTML=tr('Entrar')+' '+icon('arrow')}
};
const groups={ES:'Español',EN:'Inglés',PT:'Portugués',FR:'Francés',IT:'Italiano',DE:'Alemán',TR:'Turco',PL:'Polaco',IN:'India',OT:'Otros / sin asignar',ALL:'Todos los mercados'};
const tabs={today:'Hoy',directory:'Informes',trends:'Tendencias',crm:'CRM',projects:'Campañas',home:'Resumen',agenda:'Agenda',campaign:'Candidatos',brief:'Slack',discover:'Descubrimiento',impact:'Impacto',team:'Equipo'};
const fields={views:'Vistas de vídeo',hours:'Horas vistas',n:'Vídeos medidos',s:'Directos',creators:'Creadores',interactions:'Interacciones'};
const state={tab:'today',name:null,back:'home',q:'',order:'views',full:false,trends:'topics',graph:'views',topic:-1,goal:'reach',theme:'any',kind:'all',picks:new Set(),lang:'ES',postType:'all',postLimit:10};
const E=x=>M.esc(x),N=x=>M.metric(x,english),fmt=x=>x==null?'—':x>=1e6?N(x/1e6)+' M':x>=10000?N(x/1000)+' mil':N(x);
const differ=x=>x==null?'—':(x>0?'+':'')+N(x);
const cap=x=>x[0].toUpperCase()+x.slice(1);
const monthText=k=>cap(M.monthName(k).replace(' de ',' '));
const opts=(obj,value)=>Object.entries(obj).map(([v,n])=>`<option value="${E(v)}" ${String(value)===v?'selected':''}>${E(n)}</option>`).join('');
const action=(a,text,value='',cls='link')=>`<button class="${cls}" data-action="${a}" data-id="${E(value)}">${text}</button>`;
const empty=msg=>`<div class="empty">${msg||'Sin resultados con estos filtros.'} ${action('reset','Restablecer filtros')}</div>`;
const title=(name,right='')=>`<div class="line"><h2>${name}</h2>${right}</div>`;
const smallLink=(page,label='Ver todo')=>action('tab',label+' '+icon('arrow'),page);
const caption=t=>`<span class="caption">${t}</span>`;
const badge=(s,c='')=>`<span class="tag ${c}">${s}</span>`;
const segmented=(obj,current,key)=>`<div class="seg">${Object.entries(obj).map(([k,v])=>`<button data-action="${key}" data-id="${k}" aria-pressed="${current===k}">${v}</button>`).join('')}</div>`;
const table=(heads,lines)=>lines.length?`<div class="overflow"><table><thead><tr>${heads.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${lines.join('')}</tbody></table></div>`:empty();
const href=(p,text)=>/^https?:\/\//i.test(p[4])?`<a href="${E(p[4])}" rel="noopener noreferrer" target="_blank">${text} ↗</a>`:text;
const search=()=>`<label class="search">${icon('search')}<input type="search" aria-label="Buscar creador o cuenta" id="query" autocomplete="off" placeholder="Nombre, canal o @usuario" value="${E(state.q)}"></label>`;
const avatar=o=>`<span class="avatar a${o.i%5}" aria-hidden="true">${E(o.label.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase())}</span>`;
const identity=(o,sub='')=>action('person',avatar(o)+`<span><b>${E(o.label)}</b><small>${sub||E(o.n===o.label?o.handles.slice(0,2).join(' · '):o.n)}</small></span>`,o.i,'person');
let active=[],inventory=[],agenda=[],highlights=[],topics=[],series=[],campaign=[],directory=[],searchable=[];
function fillFilters(m,k,n){
 $('market').innerHTML=opts(Object.fromEntries(Object.entries(groups).filter(([g])=>M.markets.has(g)||g==='ALL').map(([g,v])=>[g,tr(v)])),m);
 $('month').innerHTML=opts(Object.fromEntries(M.months().reverse().map(key=>[key,tr(monthText(key))])),k);
 $('network').innerHTML=opts({'':tr('Todas las redes'),...Object.fromEntries([...M.networks].sort().map(key=>[key,M.net(key)]))},n);
}
function start(){
 state.lang=english?'EN':'ES';
 const first=access?.actor.scope&&access.actor.scope!=='ALL'?access.actor.scope:english&&M.markets.has('EN')?'EN':M.markets.has('ES')?'ES':'ALL';
 fillFilters(first,M.monthKey(),'');
 office=makeOffice(M,{access,en:()=>english,live:()=>!locked&&!checkExpiry(),modal,nav,render,refresh,download,groups:()=>Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,tr(v)])),picks:()=>campaign.filter(r=>state.picks.has(r.o.i)).map(r=>r.o),
 selectMarket:m=>{$('market').value=m;refresh()},
 profile:p=>{$('month').value=p.month;$('market').value=p.market;$('network').value='';refresh();nav(state.tab,p.profile)}});
 refresh();
}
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
 const t=state.tab;
 const appView=dedicated(t)&&!state.name;
 const current=state.name?'directory':t;
 const btn=([k,v])=>`<button data-action="tab" data-id="${k}" ${k===current?'aria-current="page"':''}>${tr(v)}</button>`;
 const links=Object.entries(tabs);
 $('tabs').innerHTML=links.slice(0,5).map(btn).join('')+`<details class="other"><summary>${tr('Más')} ▾</summary><div>${links.slice(5).map(btn).join('')}</div></details>`;
 $('month').hidden=appView;
 $('network').hidden=appView&&t!=='today';
 $('market').hidden=appView&&t==='team';
 $('scope').innerHTML=icon('lock')+(appView?' Partnerships':' Sideqik')+' &nbsp; / &nbsp; '+E(tr(groups[M.market()]));
 $('page').textContent=tr(state.name?'Informe individual':({today:'Inicio del día',home:'Resumen del mes',directory:'Informes individuales',trends:'Tendencias',agenda:'Agenda de contactos',campaign:'Selección para campañas'})[t]||tabs[t]);
 $('source').textContent=appView?(english?'Team workspace · Madrid time':'Espacio del equipo · Hora de Madrid'):tr('Sideqik · '+monthText(M.monthKey())+(M.snapshot()?' · Corte '+M.snapshot().slice(0,10).split('-').reverse().join('/'):''));
 $('content').innerHTML=state.name?profile():appView?office.html(t):({home,directory:reports,trends:trendPage,agenda:agendaPage,campaign:campaignPage})[t]();
 if(!state.name&&['directory','home'].includes(t))lookup();
 if(english&&!appView)localize($('content'));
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
   const delta=change==null?'Sin referencia':badge(differ(change)+' %',change<0?'amber':'mint')+' vs. '+M.monthName(before.k).split(' ')[0];
   return `<article class="kpi"><div>${icon(({creators:'people',views:'eye',n:'video',hours:'clock',s:'video'})[key])}${fields[key]}</div><strong>${N(a)}</strong><small>${delta}</small></article>`;
 }).join('')+'</div>';
}
function graph(data,individual=false){
 const key=state.graph,peak=Math.max(1,...data.map(x=>x[key]||0));
 const max=Math.ceil(peak/(10**Math.floor(Math.log10(peak))))*(10**Math.floor(Math.log10(peak)));
 const bars=data.map((x,i)=>{
   const v=x[key],label=M.monthName(x.k).slice(0,3),desc=monthText(x.k)+' · '+N(v);
   const h=v==null?0:Math.max(v?1:0,Math.round(v/max*136));
   return `<button data-action="period" aria-label="${desc}" title="${desc}" data-id="${x.k}" class="barItem ${i===data.length-1?'current':''}"><svg width="100%" height="140" aria-hidden="true"><rect x="17%" y="${140-h}" width="66%" height="${h}" rx="4"/></svg><span>${label}</span></button>`
 }).join('');
 const panel=segmented({views:'Vistas',hours:'Horas'},key,'graph');
 return `<article class="chart">${title('Evolución',panel)}<p class="muted" id="chartLabel">${fields[key]} · ${monthText(data[0].k)} – ${monthText(data.at(-1).k)}</p>
 <div class="plot"><div class="ticks">${[max,max/2,0].map(v=>'<span>'+fmt(v)+'</span>').join('')}</div><div class="bars">${bars}</div></div>
 <div class="footnote"><span>${individual?'Histórico del creador':'Actividad de las cuentas seleccionadas'}</span><b id="readout">${monthText(data.at(-1).k)} · ${N(data.at(-1)[key])}</b></div></article>`;
}
function home(){
 if(!active.length)return empty('Sin actividad de ajedrez en esta selección.')+action('all','Ver todo el perfil de las cuentas','', 'secondary');
 return kpis(series.at(-1),series.at(-2))+`<div class="grid wide">${graph(series)}
 <article class="find">${title('Informes individuales',smallLink('directory','Ver todos'))}${search()}<div id="result"></div></article></div>
 <div class="grid"><article>${title('Prioridades de contacto',smallLink('agenda','Agenda'))}
 ${agenda.slice(0,3).map(({o,v})=>`<div class="row">${identity(o,E(M.net(v.chosen.p[2]))+' · '+N(v.chosen.p[v.chosen.k])+(v.chosen.s?' esp. medios':' vistas'))}${action('reason',E(M.kinds[v.kind]),o.i,'tag blue')}</div>`).join('')||caption('Faltan métricas de audiencia.')}</article>
 <article>${title('Temas en alza',smallLink('trends','Tendencias'))}${topics.filter(t=>t.shift>0&&t.i<M.topics.length-1).slice(0,3).map(t=>`<div class="row">${action('topic',E(t.title),t.i,'plain')}${badge(differ(t.shift)+' pp','mint')}</div>`).join('')||caption('No hay subidas comparables en este mercado y mes.')}</article></div>`;
}

function reports(){
 return `<article class="directory">
 <div class="line"><div>${search()}</div><div class="controls">
 ${segmented({chess:'Ajedrez · '+active.length,full:'Toda la actividad · '+inventory.length},state.full?'full':'chess','scope')}
 <select id="sort" aria-label="Ordenar por">${opts({views:'Más vistas',hours:'Más horas vistas',videos:'Más vídeos',interactions:'Más interacciones',label:'Nombre A–Z'},state.order)}</select></div></div>
 <div id="result"></div></article>`;
}
const matches=(list,q)=>list.filter(o=>o.search.includes(M.compactName(q)));
function lookup(){
 if(!$('result'))return;
 const full=state.tab==='directory'&&state.full,order=state.tab==='home'?'views':state.order;
 const rows=matches(full?inventory:active,state.q).sort((a,b)=>(order==='label'?0:(b[order]??-1)-(a[order]??-1))||a.label.localeCompare(b.label,'es'));
 directory=rows;
 let other='';
 if(!rows.length&&state.q){
   if(!full&&matches(inventory,state.q).length)other=action('all','Buscar en toda la actividad');
   else if(M.market()!=='ALL'||M.filterNet())other=action('global','Buscar en todos los mercados y redes');
 }
 if(!rows.length){$('result').innerHTML=`<div class="empty">No hay coincidencias. ${other||action('clear','Limpiar filtros')}</div>`;return}
 if(state.tab==='home'){
  $('result').innerHTML=rows.slice(0,4).map(o=>`<div class="row">${identity(o)}${action('person','Ver informe '+icon('arrow'),o.i)}</div>`).join('');
  return;
 }
 const list=rows.map(o=>`<tr><td>${identity(o)}</td><td>${E(o.market)}</td><td>${N(o.videos)}</td><td>${N(o.views)}</td><td>${N(o.hours)}</td><td>${N(o.interactions)}</td><td>${action('person','Ver informe '+icon('arrow'),o.i)}</td></tr>`);
 const canDownload=rows.some(o=>active.some(a=>a.i===o.i));
 $('result').innerHTML=`<div class="line listHead">${caption(rows.length+' perfiles · '+(full?'Toda la actividad de las cuentas seleccionadas':'Publicaciones con indicios de ajedrez'))}${!full&&canDownload?`<div class="controls">${action('zip',icon('download')+' ZIP español','ES','secondary')}${action('zip','ZIP English','EN','secondary')}</div>`:''}</div>`+
 table(['Creador','Mercado','Vídeos','Vistas','Horas vistas','Interacciones',''],list)+caption('Cada ficha permite consultar todas las publicaciones de la cuenta. Los informes descargables incluyen solo contenido de ajedrez.');
}
function profile(){
 const o=inventory.find(o=>o.n===state.name);
 let back=action('back','← Volver a '+tabs[state.back].toLowerCase());
 if(!o)return back+empty('Sin actividad para este creador con los filtros actuales.');
 const data=M.timeline(o),v=M.insight(o),has=v.now.ps.length>0;
 const source=o.alias?.instagram?` · <a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/${encodeURIComponent(o.alias.instagram)}/">@${E(o.alias.instagram)} ↗</a>`:'';
 const actions=has?`<div class="controls">${action('report',icon('download')+' Informe ES','ES','primary')}${action('report','Report EN','EN','secondary')}${action('print','Imprimir','','secondary')}</div>`:'';
 let out=`<div class="subnav">${back}<div class="controls">${office.profileTools(o)}${actions}</div></div><article class="profile"><div class="bio">${avatar(o)}<div><h2>${E(o.label)}</h2>${caption(E(o.n)+' · '+E(groups[o.market])+' · '+monthText(M.monthKey())+' · '+E(M.filterNet()?M.net(M.filterNet()):'Todas las redes')+source)}</div></div>
 <details><summary>Cuentas y origen del cruce</summary><p>${E(o.why)}</p>${[...M.groupedBy(o.ps,p=>p[2])].map(([n,ps])=>`<p><b>${E(M.net(n))}</b> · ${E([...new Set(ps.map(p=>p[1]))].join(', '))}</p>`).join('')}
 ${o.counters?.length?table(['Referencia de canal','Fecha','Seguidores','Cambio 30 d'],o.counters.map(([k,user,d,s,c])=>`<tr><td>${E(M.net(k))} · ${E(user)}</td><td>${E(d)}</td><td>${N(s)}</td><td>${differ(c)}</td></tr>`))+caption('Corte de canal independiente del mes de Sideqik.'):''}</details></article>`;
 if(has){
   const f=v.briefs.sort((a,b)=>b.n-a.n).map(b=>`<tr><td><b>${E(M.net(b.p[2]))} · ${E(b.p[5])}</b>${caption(E(b.p[1]))}</td><td>${N(b.n)}</td><td>${N(b.base)}</td><td>${N(b.prior.length>=3?b.before:null)}</td><td>${differ(b.change)}${b.change!=null?' %':''}</td><td>${href(b.p,N(b.p[b.k]))}</td></tr>`);
   out+=kpis(data.at(-1),data.at(-2),true)+`<div class="grid wide">${graph(data,true)}<article class="idea">${badge('Siguiente paso','mint')}<h2>${E(M.kinds[v.kind])}</h2><p>${E(M.reason(v,english))}</p><p>${E(M.experiment(v,english))}</p>${v.chosen?action('reason','Preparar mensaje '+icon('arrow'),o.i):''}</article></div>`;
   if(f.length)out+='<article>'+title('Rendimiento por formato')+table(['Cuenta y formato','Muestra','Mediana','Mes anterior','Cambio','Mejor resultado'],f)+caption('Vídeos en vistas y directos en espectadores medios. El cambio necesita al menos tres publicaciones por periodo.')+'</article>';
 }else{
   out+='<article>Sin publicaciones identificadas como ajedrez con estos filtros. Puedes revisar la actividad completa debajo.</article>';
   state.postType='full';
 }
 const posts=(state.postType==='full'?o.ps:v.now.ps).filter(p=>state.postType==='videos'?p[5]!=='Directo'&&p[6]!=null:state.postType==='live'?p[5]==='Directo':true);
 const postRows=[...posts].sort((a,b)=>(b[6]??-1)-(a[6]??-1)||(b[8]??-1)-(a[8]??-1)||b[3]-a[3]).slice(0,state.postLimit).map(p=>`<tr><td class="post">${href(p,E(p[12]||p[1]))}${caption(M.date(p)+' · '+E(M.net(p[2]))+' · '+E(p[1])+' · '+E(p[5]))}</td><td>${N(p[6])}</td><td>${N(p[7])}</td><td>${N(p[8])}</td><td>${N(p[9])}</td><td>${N(p[10])}</td></tr>`);
 const options=has?{all:'Ajedrez',videos:'Vídeos',live:'Directos',full:'Toda la actividad'}:{full:'Toda la actividad'};
 return out+`<article id="posts">${title('Publicaciones · '+N(posts.length),segmented(options,state.postType,'posts'))}${table(['Contenido','Vistas','Interacciones','Horas vistas','Media en vivo','Pico'],postRows)}${posts.length>state.postLimit?action('more','Ver más publicaciones'):''}</article>`;
}
function trendPage(){
 const sub=state.trends;
 let out=`<div class="subnav">${segmented({topics:'Temas',highlights:'Destacados',series:'Evolución'},sub,'sub')}</div>`;
 if(sub==='series')return out+graph(series)+'<article>'+title('Histórico mensual')+table(['Mes','Creadores','Vídeos','Vistas','Directos','Horas vistas','Interacciones'],[...series].reverse().map(x=>`<tr><td>${action('period',monthText(x.k),x.k)}</td>${['creators','n','views','s','hours','interactions'].map(k=>'<td>'+N(x[k])+'</td>').join('')}</tr>`))+caption('Cada mes agrupa el contenido por publicación. Las vistas se acumulan hasta la fecha de extracción.')+'</article>';
 if(sub==='highlights'){
   const lines=highlights.map(({o,p,ratio,med,n})=>`<tr><td class="post">${href(p,E(p[12]||p[1]))}${caption(E(M.net(p[2]))+' · '+M.date(p)+' · '+E(p[5]))}</td><td>${action('person',E(o.label),o.i)}</td><td>${N(p[6])}</td><td>${N(med)}</td><td>${N(n)}</td><td>${badge(N(ratio)+' ×','blue')}</td></tr>`);
   return out+'<article>'+title('Vídeos destacados · '+lines.length)+caption('Al menos cinco veces la mediana de la misma cuenta, red y formato en el mes. Mínimo de diez vídeos medidos.')+table(['Publicación','Creador','Vistas','Mediana','Muestra','Resultado'],lines)+'</article>';
 }
 if(!M.ranked())return out+empty('Elige un mercado concreto para comparar temas. Puedes consultar los destacados y el histórico con los filtros actuales.');
 if(!topics.length)return out+empty('No hay vídeos medidos en este mes y red.');
 const t=topics.find(t=>t.i===state.topic)||topics.find(t=>t.shift>0&&t.makers>=2&&t.share<=.5&&t.i<M.topics.length-1)||topics[0];
 const lines=topics.map(z=>`<tr ${t===z?'class="chosen"':''}><td>${action('topic',E(z.title),z.i)}</td><td>${N(z.seen.length)}</td><td>${N(z.makers)}</td><td>${N(z.pre.length)} → ${N(z.cur.length)}</td><td>${badge(z.shift==null?'—':differ(z.shift)+' pp',z.shift==null?'':z.shift>=0?'mint':'amber')}</td></tr>`);
 const details=`<article class="idea">${badge('Tema seleccionado','blue')}<h2>${E(t.title)}</h2><p>${t.shift==null?'Sin muestra comparable suficiente.':`La cuota de vídeos varió <b>${differ(t.shift)} puntos</b> frente al mes anterior.`} ${t.share>.5?`Una cuenta aporta el ${N(t.share*100)} % de los vídeos comparables de este tema.`:''}</p><b>Idea para probar</b><p>${E(M.tests[t.i][+english])}</p>${t.leader?`<b>Ejemplo del mes</b><p>${href(t.leader.p,E(t.leader.p[12]||t.leader.o.label))}</p>${identity(t.leader.o,N(t.leader.p[6])+' vistas · '+E(M.net(t.leader.p[2])))}`:''}</article>`;
 return out+`<div class="grid topics"><article>${title('Cuota de publicación')}${caption('Cambio en puntos porcentuales (pp) entre las mismas cuentas y redes. Mide la frecuencia de publicación.')}${table(['Tema','Vídeos','Creadores¹','Comparables¹','Cambio'],lines)}${caption('¹ Muestra común del mes anterior y el seleccionado. Mínimo de 15 vídeos por periodo y 5 del tema entre ambos.')}</article>${details}</div>`;
}
function agendaPage(){
 const list=agenda.filter(x=>state.kind==='all'||x.v.kind===+state.kind);
 return `<article>${title('A quién contactar · '+list.length,`<select id="kind" aria-label="Prioridad">${opts({all:'Todas las prioridades',...M.kinds.slice(0,5)},state.kind)}</select>`)}
 ${caption('Primero los destacados, después los cambios de mediana del 30 % o más, los directos regulares y las pruebas. Los mensajes son borradores.')}
 ${list.map(({o,v})=>`<div class="agendaRow">${identity(o)}<div>${badge(E(M.kinds[v.kind]),v.kind===2?'amber':'blue')}<p>${E(M.reason(v,english))}</p></div>${action('reason','Ver propuesta',o.i,'secondary')}</div>`).join('')||empty('Sin prioridades en este filtro.')}</article>`;
}
function campaignPage(){
 if(!M.ranked())return empty('Selecciona un mercado concreto para comparar candidatos.');
 const live=state.goal==='live',options=(live?['twitch','kick','youtube']:['youtube','instagram','tiktok','facebook','twitch','twitter']).filter(n=>M.networks.has(n));
 const channel=M.filterNet()||options[0];
 const incompatible=!options.includes(channel);
 campaign=incompatible?[]:M.candidates(active,state.goal,channel,state.theme,live?3:5);
 const controls=`<div class="controls"><select id="goal" aria-label="Objetivo">${opts(M.goals,state.goal)}</select><select id="channel" aria-label="Red de campaña">${opts(Object.fromEntries((incompatible?[channel,...options]:options).map(n=>[n,M.net(n)])),channel)}</select>
 ${!live?`<select id="theme" aria-label="Tema">${opts({any:'Cualquier tema',...M.topics},state.theme)}</select>`:''}</div>`;
 const lines=campaign.map(r=>`<tr><td><label class="choose"><input type="checkbox" data-choose="${r.o.i}" aria-label="Seleccionar ${E(r.o.label)}" ${state.picks.has(r.o.i)?'checked':''}> ${E(r.o.label)}</label>${caption(E(r.p[1]))}</td><td>${E(r.p[5])}</td><td>${N(r.n)}</td><td><b>${N(r.score)}${state.goal==='growth'?' %':''}</b></td><td>${action('person','Ver informe',r.o.i)}</td></tr>`);
 return `<div class="subnav">${action('tab',english?'← Campaigns':'← Campañas','projects')}${office.shortcut()}</div><article>${title('Buscar candidatos',controls)}<p>${E(M.objectives[state.goal])} · ${live?'3 directos':'5 vídeos'} como mínimo por cuenta y formato. ${state.goal==='react'?'Se requieren 100 vistas e interacciones registradas por vídeo.':''}${state.goal==='growth'?'El mínimo se exige en ambos meses.':''}</p>
 ${lines.length?`<div class="line">${caption('Se muestra el mejor formato elegible de cada creador.')}${action('csv',icon('download')+' Exportar CSV <span id="picked">'+(state.picks.size||lines.length)+'</span>','','secondary')}</div>`+table(['Creador','Formato','Muestra','Resultado',''],lines):empty(incompatible?'Elige una red compatible con el objetivo.':'Ninguna cuenta alcanza el mínimo con estos filtros.')}</article>`;
}

function modal(html){
 $('modal').innerHTML=html;if(english&&!html.includes('opsform'))localize($('modal'));
 if(!$('dialog').open)$('dialog').showModal();
}
function proposal(id){
 const o=active.find(o=>o.i===+id); if(!o)return;
 const v=M.insight(o),en=state.lang==='EN';
 if(!v.chosen)return;
 modal(`<h2 id="modalHeading">${E(o.label)}</h2><p>${E(M.reason(v,english))}</p><div class="line"><b>Borrador de contacto</b>${segmented({ES:'ES',EN:'EN'},state.lang,'language')}</div><textarea aria-label="Borrador de contacto" id="draft" rows="9"></textarea>${action('copy','Copiar mensaje','','primary')}`);
 $('draft').value=M.draftText({v},en);$('draft').dataset.id=id;
}
function download(name,data,type='text/html;charset=utf-8'){
 const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
function csv(){
 const rows=campaign.filter(r=>!state.picks.size||state.picks.has(r.o.i));
 const lines=[['Mes','Mercado','Creador','Red','Cuenta','Formato','Objetivo','Muestra','Resultado','Ejemplo'],...rows.map(r=>[M.monthKey(),M.market(),r.o.label,M.net(r.p[2]),r.p[1],r.p[5],M.objectives[state.goal],r.n,N(r.score),r.p[4]])];
 const cell=x=>'"'+(/^[\s]*[=@+\-]/.test(String(x))?"'":'')+String(x).replaceAll('"','""')+'"';
 download('Campaña_'+M.market()+'_'+M.monthKey()+'.csv','\ufeff'+lines.map(row=>row.map(cell).join(';')).join('\r\n'),'text/csv;charset=utf-8');
}
$('closeDialog').onclick=()=>$('dialog').close();
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]');if(!b||locked||checkExpiry())return;
 const {action:a,id}=b.dataset;
 if(a==='tab'){office.reset(id);if(id==='directory')state.full=false;return nav(id)}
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
   return download('Informes_'+M.market()+'_'+M.monthKey()+'_'+id+'.zip',M.zipReports(items));
 }
 if(a==='csv')return csv();
 if(a==='reason')return proposal(id);
 if(a==='language'){state.lang=id;return proposal($('draft').dataset.id)}
 if(a==='copy'){
   try{await navigator.clipboard.writeText($('draft').value);b.textContent='Copiado'}
   catch{$('draft').select();b.textContent='Texto seleccionado · usa Ctrl/Cmd + C'}
 }
 if(a==='method'&&english)return modal('<h2 id="modalHeading">How to read this workspace</h2><p>Today shows dated signals from the daily feeds. Sideqik covers the months in the selector. Chess content is estimated from categories, titles and descriptions and may be misclassified.</p><p>Views are captured by publication month. Streams and recorded views are separate. A dash means unavailable. Campaign metrics are manually confirmed. A match does not imply a promotion or a conversion.</p><p>Keys expire from this browser on reload or after 30 minutes idle. Downloads can be opened without a key.</p>');
 if(a==='method')modal(`<h2 id="modalHeading">Cómo leer los informes</h2>
  <p><b>Alcance.</b> La selección del equipo se aplica a todos los meses. Los mercados se asignan por el programa y las coincidencias de cuentas. No indican dónde vive la audiencia.</p>
  <p><b>Ajedrez.</b> El filtro usa la categoría Chess y palabras del título o texto. Puede omitir contenido o incluir menciones accidentales. «Toda la actividad» amplía la tabla y las publicaciones de las cuentas seleccionadas. La ficha y las descargas se centran en ajedrez.</p>
  <p><b>Vistas.</b> Se agrupan por mes de publicación y reflejan el contador en el momento de la extracción. Se conserva la mejor observación por red, cuenta y enlace. Una publicación en dos redes cuenta dos veces.</p>
  <p><b>Directos.</b> Las horas vistas y los espectadores medios se leen por separado. Una raya indica que falta el dato. Las grabaciones y las emisiones pueden coincidir.</p>
  <p><b>Acceso.</b> La sesión se cierra al recargar o tras 30 minutos de inactividad. Los archivos que descargues se abren sin contraseña. El equipo decide con quién compartirlos.</p>`);
});
document.addEventListener('input',e=>{if(e.target.id==='query'){state.q=e.target.value;lookup();if(english)localize($('result'))}});
document.addEventListener('change',e=>{
 const el=e.target,k=el.id,val=el.value;
 if(['month','market','network','channel'].includes(k)){
    if(k==='channel')$('network').value=val;
    state.topic=-1;state.postType='all';state.q='';
    if(k==='market'){state.name=null;office.reset('crm');office.reset('projects')}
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

window.addEventListener('click',e=>{if(!e.target.closest('.other'))document.querySelector('.other[open]')?.removeAttribute('open')});
window.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.other[open]')?.removeAttribute('open')});
