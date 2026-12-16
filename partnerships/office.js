import * as op from './ops.js';

const $=id=>document.getElementById(id);
const modes=['today','crm','projects','brief','discover','impact','team'];
export const dedicated=t=>modes.includes(t);
const validLink=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}};
export function makeOffice(M,api){
 const E=M.esc,T=(es,en)=>api.en()?en:es,N=n=>M.metric(n,api.en()),today=()=>op.dayInMadrid();
 const {render,refresh,modal,nav,download}=api;
 const s={data:null,events:[],failed:false,busy:false,loading:true,dir:null,people:new Map(),market:null,actions:[],selected:'',period:'daily',project:'',filter:'',logError:false};
 const who=api.access?.actor;
 const edit=who&&who.role!=='viewer';
 const owner=who?.role==='owner';
 const act=(name,label,id='',cls='secondary')=>`<button type="button" class="${cls}" data-do="${name}" data-key="${E(id)}">${label}</button>`;
 const a=(url,label)=>validLink(url)?`<a target="_blank" rel="noopener noreferrer" href="${E(validLink(url))}">${E(label)} ↗</a>`:E(label);
 const tag=(x,c='blue')=>`<span class="tag ${c}">${E(x)}</span>`;
 const note=x=>`<div class="caption">${x}</div>`;
 const head=(x,r='')=>`<div class="line"><h2>${x}</h2>${r}</div>`;
 const line=(x,y)=>`<div class="row"><span>${x}</span><b>${y}</b></div>`;
 const opts=(arr,v)=>arr.map(([k,n])=>`<option value="${E(k)}" ${k===v?'selected':''}>${E(n)}</option>`).join('');
 const input=(key,label,val='',type='text',attrs='')=>`<label>${label}<input name="${key}" type="${type}" value="${E(val)}" maxlength="240" ${attrs}></label>`;
 const pick=(key,label,arr,v)=>`<label>${label}<select name="${key}">${opts(arr,v)}</select></label>`;
 const memo=(key,label,val='')=>`<label class="span2">${label}<textarea maxlength="1200" name="${key}" rows="3">${E(val)}</textarea></label>`;
 const recent=()=>s.events.filter(e=>M.market()==='ALL'||e.market===M.market());
 const whoTag=()=>who?tag(who.name,'mint'):tag(T('Acceso compartido','Shared access'),'');
 const handlers={},views={},forms={};
 function show(title,html){modal(`<h2 id="modalHeading">${title}</h2>${html}`)}
 function form(key,name,html,subtitle=''){
   show(name,subtitle+`<form class="opsform" id="opsform" data-kind="${key}">${html}<div id="formerr" role="alert" class="span2"></div><button class="primary" type="submit">${T('Guardar','Save')}</button></form>`);
 }
 function issue(msg){if($('formerr'))$('formerr').textContent=msg;else show(T('Atención','Notice'),'<p>'+E(msg)+'</p>')}
 function promptPersonal(){show(T('Acceso personal','Personal access'),'<p>'+T('Para consultar el historial del equipo y guardar cambios, entra con tu clave personal. David puede crearla en Equipo.','Sign in with a personal key to view the team history and save changes. David can issue a key under Team.')+'</p>')}
 function editable(){if(!edit||s.logError||s.loading){if(!edit)promptPersonal();else issue(T('Sincroniza el historial antes de guardar.','Sync team activity before saving.'));return false}return true}
 const names=()=>({video:T('Vídeo destacado','Breakout video'),growth:T('Canal en ascenso','Channel growth'),ig:T('Crecimiento en Instagram','Instagram growth'),due:T('Seguimiento','Follow-up')});
 function describe(x){
  if(x.type==='video')return T(`${N(x.v.viewsLifetime)} vistas · ${N(x.v.outlierRatio)} veces la mediana de ${x.v.sampleCount} vídeos del mismo canal, formato y antigüedad.`,`${N(x.v.viewsLifetime)} views · ${N(x.v.outlierRatio)} times the median of ${x.v.sampleCount} videos from this channel at the same age and format.`);
  if(x.type==='growth')return T(`${N(x.c.weekViews)} vistas en 7 días · ${N(x.c.weekRatio)} veces la semana anterior.`,`${N(x.c.weekViews)} views in 7 days · ${N(x.c.weekRatio)} times the previous week.`);
  if(x.type==='ig')return T(`+${N(x.i.gain)} seguidores en 7 días (+${N(x.rate)} %).`,`+${N(x.i.gain)} followers in 7 days (+${N(x.rate)}%).`);
  return x.memo||T('Retomar la conversación.','Follow up with the creator.');
 }
 function suggestion(x){
  return x.type==='video'?T('Comentar el resultado y proponer una segunda parte.','Discuss the result and suggest a follow-up video.'):x.type==='due'?T('Revisar el último contacto antes de escribir.','Review the last contact before reaching out.'):T('Preguntar qué ha cambiado y explorar una colaboración.','Ask what changed and explore a collaboration.');
 }
 function draft(x,en){
  const example=x.type==='video'?x.url:'';
  const ask=x.type==='video'?(en?'I saw your video '+example+' and would love to hear what resonated with your viewers. Would you be interested in a follow-up together?':'He visto tu vídeo '+example+' y me encantaría saber qué ha gustado más a tu audiencia. ¿Te apetece que pensemos juntos en una segunda parte?'):x.type==='due'?(en?'I wanted to follow up on our last conversation. Would it be useful to discuss the next steps this week?':'Quería retomar nuestra última conversación. ¿Te viene bien que veamos los próximos pasos esta semana?'):(en?'I noticed your recent growth. What has been working best for you lately? I’d love to explore how we could support your next project.':'He visto lo mucho que has crecido últimamente. ¿Qué te está funcionando mejor? Me gustaría ver cómo podemos apoyar tu próximo proyecto.');
  return (en?'Hi ':'¡Hola, ')+x.name+'! '+ask;
 }
 function directory(){
   const market=M.market();
   if(s.market!==market){s.market=market;s.dir=op.roster(M,market)}
   s.people=new Map(s.dir.rows);
   for(const e of recent())if(e.person&&!s.people.has(e.person))s.people.set(e.person,{id:e.person,name:e.name,market:e.market});
   for(const x of s.actions)if(!s.people.has(x.person))s.people.set(x.person,{id:x.person,name:x.name,market:x.market});
 }
 function day(){
   const r=op.buildDay({data:s.data,market:M.market(),net:M.filterNet(),directory:s.dir,events:recent(),today:today()});
   s.actions=r.all;directory();return r;
 }
 const sourceNote=()=>[...op.sources(s.data,M.market()).map(([m,v])=>'YouTube '+m+' · '+v.date),...(['ES','ALL'].includes(M.market())&&s.data?.instagram?['Instagram ES · '+s.data.instagram.date]:[])].join('   /   ');
 const banners=()=>s.logError?`<div class="notice">${T('No se pudo leer el historial. No se guardarán cambios.','Unable to load activity. Changes are disabled.')} ${act('sync',T('Reintentar','Retry'))}</div>`:'';
 views.today=()=>{
   const r=day(),d=today();
   const list=r.main.map((x,i)=>`<section class="task">
    <strong class="ordinal">${String(i+1).padStart(2,'0')}</strong>
    <div><div class="taskname"><h2>${E(x.name)}</h2>${tag(names()[x.type],x.type==='due'?'amber':'mint')}</div>
    <p>${E(describe(x))}</p><small>${E(suggestion(x))}</small>
    <div class="controls">${act('review',T('Ver análisis','View analysis'),i,'link')}${act('draft',T('Preparar mensaje','Draft message'),i,'link')}</div></div>
    <div class="choices">${act('contact',T('Marcar contacto','Log contact'),i,'primary')}${act('later',T('Recordar después','Remind me later'),i)}${act('dismiss',T('Descartar','Dismiss'),i,'link')}</div>
    </section>`).join('');
   return `<article class="focusDay"><div class="line"><div>${tag(d,'mint')} &nbsp; ${whoTag()}</div><div class="controls">${act('sync',T('Actualizar','Refresh'),'','link')}${act('brief',T('Resumen para Slack','Slack briefing'))}</div></div>
    <h2>${r.main.length?T('Prioridades del día','Today’s priorities'):T('Sin tareas urgentes','No urgent tasks')}</h2>
    ${note(T('Hasta cinco creadores. Primero los seguimientos pendientes. Una recomendación por persona.','Up to five creators. Due follow-ups first. One recommendation per person.'))}
    ${note(E(sourceNote())||T('Sin capturas diarias para este mercado.','No daily snapshots for this market.'))}
    ${s.failed?'<p>'+T('Datos diarios no disponibles. Reintenta o consulta el histórico mensual.','Daily data unavailable. Retry or open the monthly archive.')+'</p>':''}
    ${!who?note(T('La clave compartida permite consultar y preparar borradores. Para ver o guardar seguimientos usa tu clave personal.','The shared key allows browsing and drafting. Use your personal key to view or save follow-ups.')):''}
    </article>
    <article class="taskList">${list||`<div class="empty">${T('No hay señales nuevas con estos filtros. Las capturas de más de dos días quedan fuera.','No new signals under these filters. Snapshots older than two days are excluded.')} ${act('monthly',T('Consultar agenda mensual','Monthly agenda'),'','link')}</div>`}</article>
    <div class="grid"><article>${head(T('Próximos recordatorios','Upcoming reminders'))}${r.scheduled.slice(0,5).map(e=>line(act('record',E(e.name),e.person,'link'),E(e.due))).join('')||note(T('Sin recordatorios visibles.','No visible reminders.'))}</article>
    <article>${head(T('Histórico de Sideqik','Sideqik history'),act('reports',T('Ver informes →','Reports →'),'','link'))}${note(T('Los informes mensuales tienen su propia fecha de corte.','Monthly reports have a separate cut-off date.'))}${act('monthly',T('Revisar oportunidades del mes','Review monthly opportunities'),'','link')}</article></div>`;
 };
 handlers.review=k=>{
   const x=s.actions[k],person=s.people.get(x.person);
   show(E(x.name),`<p>${E(x.date)} · ${E(x.market)} · ${E(names()[x.type])}</p><p>${E(describe(x))}</p>
   <p>${a(x.url,x.v?.title||T('Ver fuente','Source'))}</p>${x.v?note(T('Mediana comparable','Comparable median')+' · '+N(x.v.medianAtSameAge)+' · '+E(x.v.publishedAt)):''}
   <p>${E(suggestion(x))}</p><div class="controls">${act('draft',T('Preparar mensaje','Draft message'),k,'primary')}${act('record','CRM',x.person)}${person?.profile?act('profile',T('Informe individual','Individual report'),x.person):''}</div>`);
 };
 handlers.draft=(k,en=api.en())=>{
   show(T('Borrador','Draft'),`<p>${T('No se enviará automáticamente.','Nothing is sent automatically.')}</p>${act('draftES','ES',k)} ${act('draftEN','EN',k)}<textarea id="officeText" rows="7">${E(draft(s.actions[k],en))}</textarea>${act('copyText',T('Copiar','Copy'),'','primary')}`);
 };
 handlers.draftES=k=>handlers.draft(k,false);handlers.draftEN=k=>handlers.draft(k,true);
 handlers.copyText=async()=>{const el=$('officeText');el.select();try{await navigator.clipboard.writeText(el.value);el.nextElementSibling.textContent=T('Copiado','Copied')}catch{el.focus()}};
 handlers.monthly=()=>nav('agenda');handlers.reports=()=>nav('directory');
 handlers.profile=id=>{const p=s.people.get(id);if(p?.profile)api.profile(p)};
 handlers.brief=()=>nav('brief');

 // Relationship history. Every save appends an attributed entry rather than replacing a shared spreadsheet.
 const kinds=()=>({contact:T('Contacto','Contact'),later:T('Recordatorio','Reminder'),done:T('Resuelto','Completed'),note:T('Nota','Note'),owner:T('Responsable y preferencias','Owner & preferences'),tv:'ChessTV',bot:'Bot',event:T('Evento','Event'),support:T('Inicio de apoyo','Support started'),sent:T('Enviado','Sent'),delivered:T('Recibido','Delivered'),reply:T('Respuesta','Reply'),accepted:T('Aceptado','Accepted'),declined:T('Declinado','Declined'),published:T('Publicado','Published'),metrics:T('Resultados','Metrics'),join:T('Seleccionado','Shortlisted'),dismiss:T('Descartado','Dismissed'),test:T('Prueba iniciada','Experiment started'),result:T('Resultado de la prueba','Experiment result'),scout:T('En observación','Watchlist'),review:T('Revisión','Review')});
 function merge(list){
   const map=new Map(s.events.map(x=>[x.id,x]));
   for(const e of list)map.set(e.id,e);
   s.events=[...map.values()].sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
 }
 const findPerson=id=>s.people.get(id);
 const identify=p=>({person:p.id,name:p.name,market:p.market});
 const logOf=id=>recent().filter(e=>e.person===id);
 const last=(arr,fn)=>arr.findLast(fn);
 const canEdit=market=>edit&&(who.scope==='ALL'||who.scope===market);
 function personLog(p){
   const entries=logOf(p.id),assignee=last(entries,e=>e.owner),contact=last(entries,e=>['contact','sent','reply'].includes(e.kind)),reminder=last(entries,e=>e.due||['contact','sent','reply','done','published'].includes(e.kind));
   return {entries,owner:assignee?.owner,last:contact?.date,due:reminder?.due,reminder};
 }
 async function save(e){
  if(!editable())return;
  if(!canEdit(e.market))throw Error(T('No tienes acceso de edición a este mercado.','Your access does not cover this market.'));
  const {event}=await api.access.request('activity',{add:{date:today(),...e}});
  merge([event]);return event;
 }
 function rowLog(e){
   const campaign=recent().find(x=>x.id===e.campaign)?.title;
   return `<div class="history"><div class="line">${tag(kinds()[e.kind]||e.kind)}<small>${E(e.date)} · ${E(e.actor)}</small></div>
    ${campaign?'<b>'+E(campaign)+'</b>':''}<p>${E([e.owner,e.note,e.next,e.due].filter(Boolean).join(' · '))}</p>
    ${e.url?a(e.url,T('Ver enlace','View link')):''}</div>`;
 }
 const markets=()=>Object.entries(api.groups()).filter(([k])=>k!=='ALL'&&canEdit(k));
 function logDialog(p,kind,task){
   if(!editable())return;
   const opts=['contact','later','done','owner','note','tv','bot','event','support','dismiss'].filter(k=>k!=='dismiss'||kind==='dismiss').map(k=>[k,kinds()[k]]);
   form('log',E(p.name),pick('kind',T('Acción','Action'),opts,kind)+input('date',T('Fecha','Date'),today(),'date','required max="'+today()+'"')+
   input('owner',T('Responsable','Owner'),personLog(p).owner||'')+input('due',T('Recordar el','Follow up on'),kind==='later'?op.shift(today(),3):'','date','min="'+today()+'"')+
   memo('note',T('Nota breve o preferencias','Short note or preferences'),task?.v?.title||'')+
   input('next',T('Próximo paso','Next step'),task?.memo||'')+input('url',T('Enlace','Link'),task?.url||'','url'),
   note(T('Registra solo lo que ha ocurrido. Guardar aquí no envía mensajes.','Record only what has happened. Saving does not send a message.')));
   forms.log=async v=>{
     if(v.kind==='later'&&!v.due)throw Error(T('Elige una fecha para el recordatorio.','Choose a reminder date.'));
     if(v.kind==='owner'&&!v.owner.trim())throw Error(T('Indica un responsable.','Enter an owner.'));
     if(v.kind==='done'||v.kind==='dismiss')v.due='';
     await save({...identify(p),...v,task:task?.task||''});
   };
 }
 for(const [cmd,kind] of [['contact','contact'],['later','later'],['dismiss','dismiss']]){
   handlers[cmd]=k=>{const task=s.actions[k];logDialog(findPerson(task.person),kind,task)};
 }
 handlers.log=id=>logDialog(findPerson(id),'contact');
 handlers.assign=id=>logDialog(findPerson(id),'owner');
 handlers.new=()=>{
  if(!editable())return;
  form('new',T('Añadir creador','Add creator'),input('name',T('Nombre','Name'),'','text','required')+pick('market',T('Mercado','Market'),markets(),M.market())+input('url',T('Canal','Channel'),'','url')+input('owner',T('Responsable','Owner'),who.name));
 };
 forms.new=async v=>{
  if(!op.keyName(v.name)||s.dir.match(v.name)||[...s.people.values()].some(p=>op.keyName(v.name)===op.keyName(p.name)))throw Error(T('Usa un nombre único o abre el perfil existente.','Use a distinct name or open the existing profile.'));
  const id='new:'+crypto.randomUUID();
  await save({kind:'owner',person:id,...v});s.selected=id;
 };
 const emptyCRM=()=>`<article>${head(T('Historial del equipo','Team activity'))}<p>${T('Las notas y contactos requieren una clave personal. Puedes seguir usando los informes y las tendencias con tu acceso actual.','Notes and contacts require a personal key. Reports and trends remain available with your current access.')}</p>${act('reports',T('Consultar informes','Browse reports'))}</article>`;
 function record(p){
  const info=personLog(p),isEditor=canEdit(p.market);
  return `<div class="subnav">${act('crmHome',T('← Todos los creadores','← All creators'),'','link')}
   <div class="controls">${p.profile?act('profile',T('Ver informe','View report'),p.id):''}${isEditor?act('assign',T('Asignar','Assign'),p.id)+act('log',T('Registrar actividad','Log activity'),p.id,'primary'):''}</div></div>
   <div class="grid wide"><article>${head(E(p.name),tag(p.market))}
    ${line(T('Responsable','Owner'),E(info.owner||'—'))}${line(T('Último contacto','Last contact'),E(info.last||'—'))}${line(T('Recordatorio','Follow-up'),E(info.due||'—'))}
    ${info.due?note(E(info.reminder.next||info.reminder.note)):''}${p.profile?note(E(p.profile)+' · Sideqik · '+E(p.month)):''}
    ${isEditor?act('coach',T('Preparar experimento','Plan an experiment'),p.id):''}</article>
    <article>${head(T('Historial','History'),tag(String(info.entries.length)))}${[...info.entries].reverse().map(rowLog).join('')||note(T('Aún no hay actividad registrada.','No activity logged yet.'))}</article></div>`;
 }
 function crmList(){
  const q=op.keyName(s.filter);
  const items=[...s.people.values()].map(p=>({p,...personLog(p)})).filter(({p,owner})=>!q||op.keyName([p.name,p.profile,owner].join(' ')).includes(q)||s.dir.match(s.filter)?.id===p.id)
    .sort((a,b)=>(a.due||'~').localeCompare(b.due||'~','en',{ignorePunctuation:false})||b.entries.length-a.entries.length||a.p.name.localeCompare(b.p.name));
  return items.map(({p,last,due,owner})=>`<div class="crmrow">${act('record',E(p.name),p.id,'link')}<small>${E(p.market)} · ${E(owner||T('Sin asignar','Unassigned'))}</small><small>${T('Contacto','Contact')} · ${last||'—'}</small>${due?tag(due,due<=today()?'amber':'mint'):'<small>—</small>'}</div>`).join('')||note(T('Sin coincidencias.','No matches.'));
 }
 views.crm=()=>{
   if(!who)return emptyCRM();
   if(findPerson(s.selected))return record(findPerson(s.selected));
   return `<article>${head(T('Directorio','Directory'),`<div class="controls">${whoTag()}${act('sync',T('Sincronizar','Sync'),'','link')}${edit?act('new',T('Añadir creador','Add creator'),'','primary'):''}</div>`)}
   <input type="search" class="opsSearch" id="crmFind" aria-label="CRM" placeholder="${T('Creador, cuenta o responsable','Creator, account or owner')}" value="${E(s.filter)}">
   <div id="crmList">${crmList()}</div></article>`;
 };
 handlers.record=id=>{s.selected=id;nav('crm')};handlers.crmHome=()=>{s.selected='';render()};
 document.addEventListener('input',e=>{if(e.target.id==='crmFind'){s.filter=e.target.value;$('crmList').innerHTML=crmList()}});

 const projects=()=>recent().filter(e=>e.kind==='campaign'&&!recent().some(x=>x.kind==='archive'&&x.campaign===e.id));
 const project=()=>projects().find(x=>x.id===s.project);
 const stats=c=>op.campaignStats(recent(),c.id);
 const jf=()=>({join:T('Seleccionado','Shortlisted'),sent:T('Enviado','Sent'),delivered:T('Recibido','Delivered'),reply:T('Respuesta','Reply'),accepted:T('Aceptado','Accepted'),declined:T('Declinado','Declined'),published:T('Publicado','Published'),metrics:T('Actualizar totales','Update totals')});
 const tiles=arr=>`<div class="miniKPIs">${arr.map(([k,v])=>`<div><small>${k}</small><strong>${E(v)}</strong></div>`).join('')}</div>`;
 function campaignHeader(){
  return `<div class="subnav"><div class="controls">${act('candidates',T('Seleccionar candidatos','Find candidates'),'','primary')}${who?act('sync',T('Sincronizar','Sync'),'','link'):''}</div>${edit?act('newProject',T('Crear campaña','Create campaign')):whoTag()}</div>`;
 }
 const company=(row,c)=>{
  const raw=c.url;
  if(!validLink(raw))return '';
  const url=new URL(raw);
  url.searchParams.set('utm_source','creator');url.searchParams.set('utm_medium','partnerships');
  url.searchParams.set('utm_campaign',c.id);
  const marker=recent().find(x=>x.campaign===c.id&&x.person===row.id);
  url.searchParams.set('utm_content',marker.id);
  return url.href;
 };
 function collect(c){
   if(s.cacheId===c.id)return s.feed;
   const by=new Map();
   const add=(id,v)=>{if(!by.has(id))by.set(id,[]);by.get(id).push(v)};
   const [key,market,net]=[M.monthKey(),M.market(),M.filterNet()];
   M.filters(key,c.market,'');
   for(const k of M.months().filter(m=>m>=c.start.slice(0,7)&&m<=c.end.slice(0,7))){
    for(const o of M.rows(k,true))for(const p of o.ps){
     if(p[4]&&(!c.network||p[2]===c.network))add('sq:'+o.n,{date:new Date(p[3]*1000).toISOString().slice(0,10),title:p[12],url:p[4]});
    }
   }
   M.filters(key,market,net);
   if(!c.network||c.network==='youtube'){
    for(const v of s.data?.markets?.[c.market]?.videos||[]){
     const id=s.dir.match(v.creator)?.id||'yt:'+v.creatorId;
     add(id,{date:v.publishedAt,title:v.title,url:'https://www.youtube.com/watch?v='+encodeURIComponent(v.id)});
    }
   }
   s.cacheId=c.id;s.feed=by;return by;
 }
 function campaignRow(c,r){
   const evidence=op.matches(c,r,collect(c).get(r.id)||[]);
   const tracking=company(r,c);
   return `<div class="memberLine"><div class="line"><div>${act('record',E(r.name),r.id,'link')} &nbsp; ${tag(jf()[r.status],'mint')}</div>
    <div class="controls">${canEdit(c.market)?act('step',T('Actualizar','Update'),r.id):''}${act('campDraft',T('Borrador','Draft'),r.id,'link')}</div></div>
    ${note([r.date,r.due?T('Seguimiento','Follow-up')+' '+r.due:'',...['views','clicks','conversions'].map((k,i)=>r[k]!=null?N(r[k])+' '+[T('vistas','views'),T('clics','clicks'),T('conversiones','conversions')][i]:'')].filter(Boolean).map(E).join(' · '))}
    <details><summary>${T('Historial y enlaces','Activity and links')} · ${r.steps.size}</summary>
    ${tracking?`<input aria-label="URL" value="${E(tracking)}" readonly>`:''}
    ${recent().filter(e=>e.person===r.id&&e.campaign===c.id).reverse().map(rowLog).join('')}</details>
    ${evidence.slice(0,3).map(v=>`<div class="notice">${tag(T('Por confirmar','Unverified'),'amber')} ${a(v.url,v.title||v.date)} ${canEdit(c.market)?act('confirmPost',T('Revisar','Review'),JSON.stringify([r.id,v.url,v.date]),'link'):''}</div>`).join('')}</div>`;
 }
 views.projects=()=>{
  const header=campaignHeader();
  if(!who)return header+emptyCRM();
  const c=project();
  if(!c)return header+`<article>${head(T('Campañas activas','Active campaigns'))}${projects().reverse().map(p=>{
   const r=stats(p);
   return line(act('openProject',E(p.title),p.id,'link')+note(E(p.market+' · '+p.start+' — '+p.end)),N(r.published)+' / '+N(r.total)+' '+T('publicados','published'));
  }).join('')||note(T('Crea la primera campaña e incorpora creadores desde la selección o el CRM.','Create your first campaign and add creators from the shortlist or CRM.'))}</article>`;
  const r=stats(c),all=[...s.people.values()].filter(p=>p.market===c.market&&!r.rows.some(row=>row.id===p.id)).sort((a,b)=>a.name.localeCompare(b.name));
  return `<div class="subnav">${act('projectHome',T('← Campañas','← Campaigns'),'','link')}<div class="controls">${act('exportProject','CSV')}${act('candidates',T('Buscar candidatos','Find candidates'))}${canEdit(c.market)?act('archive',T('Archivar','Archive'),'','link'):''}</div></div>
  <article>${head(E(c.title),tag(c.market))}${note(E(c.start+' — '+c.end+' · '+(c.network||T('Todas las redes','All platforms'))))}<p>${E(c.brief)}</p>
  ${tiles([[T('Selección','Shortlist'),r.total],...['sent','delivered','reply','accepted','published'].map(k=>[jf()[k],r[k]]),[T('Seguimiento','Follow-up'),r.waiting],[T('Vistas','Views'),N(r.views)],[T('Clics','Clicks'),N(r.clicks)],[T('Conversiones','Conversions'),N(r.conversions)]])}
  ${note(T('Cada estado requiere un registro. Las coincidencias de palabras no confirman una publicación. Los resultados son los últimos totales informados por creador.','Each step needs a logged event. Keyword matches need human review. Results use the latest reported totals per creator.'))}
  </article><article>${head(T('Participantes','Participants'))}
  ${canEdit(c.market)&&all.length?`<div class="controls"><select id="addPerson" aria-label="CRM">${opts(all.map(p=>[p.id,p.name]))}</select>${act('join',T('Añadir','Add'),'','primary')}</div>`:''}
  ${r.rows.map(p=>campaignRow(c,p)).join('')}</article>`;
 };
 handlers.candidates=()=>nav('campaign');
 handlers.projectHome=()=>{s.project='';render()};
 handlers.openProject=id=>{s.project=id;nav('projects')};
 handlers.newProject=()=>{
  if(!editable())return;
  form('project',T('Nueva campaña','New campaign'),input('title',T('Nombre','Name'),'','text','required')+pick('market',T('Mercado','Market'),markets(),M.market())+
   input('start',T('Inicio','Start'),today(),'date','required')+input('end',T('Fin','End'),op.shift(today(),14),'date','required')+
   pick('network',T('Plataforma','Platform'),[['',T('Todas','All')],...[...M.networks].map(k=>[k,M.net(k)])],M.filterNet())+
   input('keywords',T('Términos o hashtags separados por comas','Terms or hashtags, comma separated'))+
   input('url',T('Destino para enlaces UTM','Destination for UTM links'),'','url')+
   memo('brief',T('Objetivo y propuesta para el creador','Goal and proposal for the creator')));
 };
 forms.project=async v=>{
   if(v.end<v.start)throw Error(T('Revisa las fechas.','Check the dates.'));
   const c=await save({kind:'campaign',...v});s.project=c.id;api.selectMarket(v.market);nav('projects');
 };
 handlers.archive=()=>form('archive',T('Archivar campaña','Archive campaign'),note(T('Se conservará el histórico y dejará de aparecer en campañas activas.','The history will remain in the CRM and this campaign will leave the active list.')));
 forms.archive=async()=>{const c=project();await save({kind:'archive',campaign:c.id,market:c.market});s.project=''};
 async function join(c,p){
   if(p.market!==c.market||stats(c).rows.some(row=>row.id===p.id))return;
   await save({...identify(p),campaign:c.id,kind:'join'});
 }
 handlers.join=async()=>{await join(project(),findPerson($('addPerson').value));render()};
 handlers.assignPicks=()=>{
  if(!editable())return;
  const chosen=api.picks(),open=projects().filter(c=>c.market===M.market()&&canEdit(c.market));
  if(!chosen.length)return issue(T('Selecciona al menos un creador.','Select a creator first.'));
  if(!open.length)return handlers.newProject();
  form('assignPicks',T('Añadir a una campaña','Add to campaign'),pick('campaign',T('Campaña','Campaign'),open.map(c=>[c.id,c.title]),s.project)+note(chosen.map(o=>E(o.label)).join(' · ')));
  forms.assignPicks=async v=>{
   const c=open.find(c=>c.id===v.campaign);
   for(const o of chosen)await join(c,{id:'sq:'+o.n,name:o.label,market:o.market});
   handlers.openProject(c.id);
  };
 };
 function statusDialog(id,url='',date=today()){
  if(!editable())return;
  const c=project(),p=stats(c).rows.find(r=>r.id===id);
  form('status',E(p.name),pick('kind',T('Estado','Status'),Object.entries(jf()).slice(1),url?'published':'sent')+
    input('date',T('Fecha','Date'),date,'date','required max="'+today()+'"')+input('due',T('Recordar el','Follow up on'),'','date','min="'+today()+'"')+input('url',T('Evidencia o enlace de publicación','Evidence or post link'),url,'url')+
    ['views','clicks','conversions'].map((k,i)=>input(k,[T('Vistas totales','Total views'),T('Clics totales','Total clicks'),T('Conversiones totales','Total conversions')][i],'','number','min="0" step="1"')).join('')+
    memo('note',T('Evidencia, respuesta o siguiente paso','Evidence, response or next step')),note(T('Recibido y publicado requieren enlace o nota de confirmación. Solo se guardan totales en Publicado o Actualizar totales.','Delivery and publication require a link or confirmation note. Enter totals under Published or Update totals only.')));
  forms.status=async v=>{
    if(['delivered','published'].includes(v.kind)&&!v.url&&!v.note.trim())throw Error(T('Añade evidencia.','Add evidence.'));
    for(const k of ['views','clicks','conversions']){
      if(v[k]==='')delete v[k];else if(!['published','metrics'].includes(v.kind))throw Error(T('Elige Publicado o Actualizar totales.','Select Published or Update totals.'));else v[k]=Number(v[k]);
    }
    await save({...identify(p),campaign:c.id,...v});
  };
 }
 handlers.step=id=>statusDialog(id);
 handlers.confirmPost=key=>statusDialog(...JSON.parse(key));
 handlers.campDraft=id=>{
  const c=project(),p=stats(c).rows.find(r=>r.id===id);
  const msg=[T('¡Hola, ','Hi ')+p.name+'!',c.brief||c.title,company(p,c),T('¿Te gustaría participar?','Would you be interested in joining?')].filter(Boolean).join('\n\n');
  show(E(c.title),`<textarea id="officeText" rows="8">${E(msg)}</textarea>${act('copyText',T('Copiar','Copy'),'','primary')}`);
 };
 handlers.exportProject=()=>{
  const c=project(),r=stats(c);
  const data=[['Campaign','Creator','Status','Sent','Delivered','Reply','Accepted','Published','Next','Views','Clicks','Conversions','URLs'],...r.rows.map(p=>[c.title,p.name,p.status,...['sent','delivered','reply','accepted','published'].map(k=>p.steps.has(k)?'✓':''),p.due,p.views,p.clicks,p.conversions,[...p.links].join(' ')])];
  const cell=x=>'"'+(/^\s*[=+\-@]/.test(String(x))?"'":'')+String(x??'').replaceAll('"','""')+'"';
  download('Partnerships_'+c.start+'.csv','\ufeff'+data.map(row=>row.map(cell).join(';')).join('\r\n'),'text/csv;charset=utf-8');
 };

 views.team=()=>`<article>${head(T('Acceso al equipo','Team access'),whoTag())}
  <p>${T('La clave compartida abre los informes. Las claves individuales permiten consultar o actualizar el CRM y las campañas. El alcance por mercado se aplica al historial del equipo. Todos los accesos incluyen los informes de Sideqik de todos los mercados.','The shared key opens reports. Personal keys grant access to CRM and campaigns. Market scope applies to the team activity log. All keys can read Sideqik reports across all markets.')}</p>
  ${owner?`<div class="controls">${act('invite',T('Crear acceso','Create access'),'','primary')}${act('members',T('Ver accesos','View access'))}</div><div id="seats"></div>`:note(who?E(who.role+' · '+who.scope):T('Pide tu clave personal a David.','Ask David for a personal key.'))}
  </article>`;
 handlers.invite=()=>{
   if(!owner)return;
   form('invite',T('Nueva clave personal','New personal key'),input('name',T('Nombre','Name'),'','text','required maxlength="60"')+
   pick('role',T('Permiso','Permission'),[['viewer',T('Lectura','Viewer')],['editor',T('Edición','Editor')]],'viewer')+
   pick('scope',T('Mercado del CRM','CRM market'),Object.entries(api.groups()),M.market()),
   note(T('Comparte la clave individualmente por un canal privado. Quien tenga la clave podrá usar sus permisos.','Share each key privately. Anyone with the key can use its permissions.')));
 };
 forms.invite=async v=>{
   if(!v.name.trim())throw Error(T('Indica el nombre.','Enter a name.'));
   const code=await api.access.issue(v.name.trim(),v.role,v.scope);
   show(T('Guarda esta clave','Save this key'),note(T('Se muestra una sola vez. No se ha enviado. La activación puede tardar un minuto.','Shown once. Not sent. Activation can take a minute.'))+`<textarea id="officeText" readonly rows="3">${E(code)}</textarea>${act('copyText',T('Copiar clave','Copy key'),'','primary')}`);
   return true;
 };
 handlers.members=async()=>{
   if(!owner)return;
   s.members=(await api.access.request('members')).list;
   if($('seats'))$('seats').innerHTML=s.members.map(x=>line(E(x.name+' · '+x.role+' · '+x.scope),act('revoke',T('Revocar','Revoke'),x.id,'link'))).join('')||note(T('Sin otras claves activas.','No additional keys active.'));
 };
 handlers.revoke=id=>{
   const user=s.members.find(x=>x.id===id);
   form('remove',E(user.name),note(T('Revocar esta clave bloquea futuras consultas tras propagarse el cambio. Las descargas previas se conservan.','Revocation prevents future access after propagation. It cannot revoke previous downloads.')));
   forms.remove=async()=>{await api.access.request('members',{revoke:id})};
 };
 const coachButton=()=>"";

 async function sync(){
  if(s.syncing)return;
  s.syncing=true;s.cacheId=null;
  try{
   const [signals,activity]=await Promise.allSettled([
    fetch('/partnerships/signals.json',{cache:'no-store',credentials:'omit'}).then(r=>r.json()).then(data=>{if(data.version!==2)throw Error();return data}),
    api.access?api.access.list():Promise.resolve([])
   ]);
   s.failed=signals.status==='rejected';
   if(!s.failed)s.data=signals.value;
   s.logError=activity.status==='rejected';
   if(!s.logError)merge(activity.value);
   s.loading=false;
  }finally{s.syncing=false;if(api.live()&&!$('dialog').open)render()}
 }
 handlers.sync=sync;
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-do]');
  if(!b||!api.live()||s.busy)return;
  s.busy=true;b.disabled=true;
  const {do:cmd,key}=b.dataset;
  if($('dialog').open&&$('dialog').contains(b)&&!['copyText','draftES','draftEN'].includes(cmd))$('dialog').close();
  try{await handlers[cmd](key)}catch{issue(T('No se pudo completar. Sincroniza antes de volver a intentarlo.','Action failed. Sync before retrying.'))}
  finally{b.disabled=false;s.busy=false}
 });
 document.addEventListener('submit',async e=>{
  if(e.target.id!=='opsform')return;
  e.preventDefault();if(!api.live()||s.busy)return;
  const btn=e.target.querySelector('button[type="submit"]');
  btn.disabled=true;s.busy=true;
  try{
    const v=Object.fromEntries(new FormData(e.target));
    if(v.url&&!validLink(v.url))throw Error(T('Enlace no válido.','Invalid link.'));
    const keep=await forms[e.target.dataset.kind](v);
    if(!keep){$('dialog').close();render()}
  }catch(err){
   const el=$('formerr');
   if(el)el.textContent=err.message.startsWith('HTTP')?T('No se ha podido confirmar. Actualiza el historial antes de reintentar.','Unable to confirm. Refresh the history before trying again.'):err.message;
  }finally{s.busy=false;btn.disabled=false}
 });
 $('dialog').addEventListener('close',()=>{if(!$('dialog').open)$('modal').replaceChildren()});
 return {sync,html(t){
   directory();
   if(s.loading)return '<article>'+T('Consultando datos…','Loading data…')+'</article>';
   const fn=views[t];
   return banners()+(fn?fn():emptyCRM());
 },shortcut:()=>edit?act('assignPicks',T('Añadir selección a campaña','Add selection to campaign')):'',
 profileTools(o){directory();const id='sq:'+o.n;return who?act('record','CRM',id)+coachButton(o):''},
 reset(t){if(t==='crm')s.selected='';if(t==='projects')s.project=''}};
}
