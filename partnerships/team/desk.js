import {client} from './client.js'
import {kinds,goals,platforms,stages,webURL,validEvent} from './contract.js'
import {mediaLabel,project,signals,priorities,matches,tracking,funnel,recommend,scouting,shift,previous,fmt,days} from './domain.js'
import {advisor,summary,impact,digest} from './reports.js'
const $=id=>document.getElementById(id)
const api=client(),data=new Map()
let user,market,state,tab='today',personId,cid,search='',busy=false,timer,selected
const requestedLanguage=new URLSearchParams(location.search).get('lang')
let en=requestedLanguage==='en'||requestedLanguage!=='es'&&!/^es\b/i.test(navigator.language||'es')
const today=new Date().toISOString().slice(0,10)
let month=previous(today.slice(0,7))
const t=(a,b)=>en?b:a,N=x=>fmt(x,en)
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const labels={
 likely:['Probable','Likely'],uncertain:['Dudoso','Uncertain'],unlikely:['Poco probable','Unlikely'],
 today:['Hoy','Today'],crm:['Creadores','Creators'],campaigns:['Campañas','Campaigns'],advisor:['Asesor','Advisor'],scout:['Talento','Scouting'],
 impact:['Impacto','Impact'],contact:['Contacto','Contact'],conversation:['Conversación','Conversation'],proposal:['Propuesta','Proposal'],
 joined:['Alta','Joined'],bot:['Bot','Bot'],event:['Evento','Event'],collaboration:['Colaboración','Collaboration'],
 recommendation:['Recomendación','Recommendation'],reactivation:['Reactivación','Reactivation'],chessTV:['ChessTV','ChessTV'],
 reach:['Alcance','Reach'],engagement:['Interacción','Engagement'],live:['Directos','Live'],growth:['Crecimiento','Growth'],
 selected:['Selección','Selected'],contacted:['Enviado','Sent'],received:['Recibido','Received'],responded:['Respuestas','Responded'],accepted:['Aceptaron','Accepted'],
 published:['Publicaron','Published'],pending:['Pendientes','Pending'],declined:['Declinaron','Declined'],views:['Vistas','Views'],
 registrations:['Registros','Registrations'],conversions:['Conversiones','Conversions'],daily:['Diario','Daily'],weekly:['Semanal','Weekly'],
 monthly:['Mensual','Monthly'],alert:['Excepcional','Exceptional']}
const L=k=>Object.hasOwn(labels,k)?labels[k][+en]:k
const btn=(a,s,id='',cls='')=>`<button type="button" class="${cls}" data-a="${a}" data-id="${E(id)}">${E(s)}</button>`
const opts=(items,val)=>items.map(k=>`<option value="${E(k)}" ${val===k?'selected':''}>${E(L(k))}</option>`).join('')
const field=(key,label,value='',type='text',attrs='')=>`<label>${label}<input name="${key}" type="${type}" value="${E(value)}" ${attrs}></label>`
const area=(key,label,value='',max=4000)=>`<label>${label}<textarea maxlength="${max}" name="${key}">${E(value)}</textarea></label>`
const card=s=>`<div class="card">${s}</div>`
const small=s=>`<div class="muted">${E(s)}</div>`
const badge=(s,w=false)=>`<span class="badge ${w?'warn':''}">${E(s)}</span>`
const details=(s,h)=>`<details><summary>${E(s)}</summary>${h}</details>`
const link=(url,title)=>webURL(url)?`<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(title||url)} ↗</a>`:E(title)
const table=(heads,rows)=>`<div class="table"><table><thead><tr>${heads.map(h=>'<th>'+E(h)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const stats=items=>`<div class="stats">${items.map(([k,v])=>`<div class="stat"><small>${E(L(k))}</small><b>${E(N(v))}</b></div>`).join('')}</div>`
const edit=()=>user.roles[market]!=='viewer'
const save=()=>edit()?`<button class="primary">${t('Guardar','Save')}</button>`:''
const empty=()=>card(t('Sin datos suficientes para esta selección.','Insufficient data for this selection.'))
const person=()=>state.people.get(personId)
const personButton=p=>btn('person',p.name,p.id)
const noOwner=()=>t('Sin responsable','Unassigned')
const owner=()=>t('Responsable','Owner')
const last=()=>t('Último contacto','Last contact')
const next=()=>t('Próxima acción','Next action')
const creator=()=>t('Creador','Creator')
const review=()=>t('Revisar','Review')
const monthPicker=()=>`<input type="month" id="month" aria-label="Mes / Month" value="${month}" max="${today.slice(0,7)}">`
const quality=p=>p.latest?badge(p.latest.source+' · '+(p.latest.month||p.latest.at),
 p.latest.month?p.latest.month<previous(today.slice(0,7)):days(today,p.latest.at)>7):badge(t('Sin captura','No snapshot'),true)
function notice(msg){
 clearTimeout(timer)
 const node=$('notice')
 node.textContent=msg
 node.hidden=false
 timer=setTimeout(()=>node.hidden=true,5500)
}
function modal(title,html){
 $('modal').innerHTML=`<h2>${E(title)}</h2>${html}`
 $('dialog').showModal()
}
function heading(title,tools=''){
 return `<div class="title"><div><div class="kicker">${E(market)} · ${today} UTC</div><h1>${E(title)}</h1></div><div class="tools">${tools}</div></div>`
}
const all=()=>[...state.people.values()]
function todayPage(){
 const queue=priorities(state,en),people=all()
 const captures=new Map()
 for(const p of people)for(const o of p.observations)if(o.source!=='Sideqik'&&o.at>(captures.get(o.source)||''))captures.set(o.source,o.at)
 const coverage=[user.month?'Sideqik · '+user.month:t('Histórico sin vincular','Archive unavailable'),
  ...[...captures].map(([s,d])=>s+' · '+d+(days(today,d)>7?t(' · revisar fecha',' · check date'):''))]
 return heading(t('Prioridades de hoy','Today’s priorities'),btn('refresh',t('Actualizar','Refresh')))+
 (user.personal?small(t('Espacio personal · Guardado cifrado. No añadas conversaciones privadas.','Personal workspace · Encrypted storage. Do not enter private correspondence.')):'')+
 (user.personal?small(coverage.join('  /  ')):'')+
 stats([[t('Oportunidades','Opportunities'),queue.length],[t('Con fecha vencida','Overdue'),people.filter(p=>p.next&&p.next<today&&(!p.last||p.last<p.next)).length],
 [t('Pospuestos','Snoozed'),people.filter(p=>p.until>today).length],[t('Campañas activas','Active campaigns'),[...state.campaigns.values()].filter(c=>c.start<=today&&today<=c.end).length]])+
 small(t('Hasta cinco prioridades. Un contacto pausa las sugerencias durante siete días, salvo una nueva cita.','Up to five priorities. A contact pauses suggestions for seven days unless a new follow-up is due.'))+
 (queue.slice(0,5).map((a,i)=>`<section class="task card">
 <div><h3>${i+1}. ${E(a.p.name)}</h3>${small(a.p.owner||noOwner())}</div>
 <div><strong>${E(a.reason)}</strong>${small(a.evidence)}</div>
 <div>${E(a.action)}</div>
 <div class="actions">${btn('person',t('Ver análisis','View analysis'),a.p.id,'primary')}${btn('draft',t('Preparar mensaje','Draft message'),a.p.id)}
 ${edit()?btn('contact',t('Marcar como contactado','Mark contacted'),a.p.id)+btn('snooze',t('Recordar más adelante','Remind me later'),a.p.id):''}</div></section>`).join('')||empty())+
 details(t('Avisos para Slack · vista previa','Slack messages · preview'),
 small(t('Revisa el texto antes de compartirlo. Copiar no envía mensajes.','Review before sharing. Copying does not send anything.'))+
 ['daily','weekly','monthly','alert'].map(f=>{
  const text=digest(state,f,en)
  return card('<h3>'+L(f)+'</h3><pre>'+E(text||t('Sin novedades','No updates'))+'</pre>'+(text?btn('digest',t('Copiar texto','Copy text'),f):''))
 }).join(''))
}
function crm(){
 if(person())return profile(person())
 const people=all().filter(p=>!p.prospect)
 return heading(L('crm'),edit()?btn('new',t('Añadir creador','Add creator')):'')+
 card(`<input id="search" type="search" aria-label="Search" placeholder="${t('Nombre, ID o responsable','Name, ID or owner')}" value="${E(search)}">`+
 table([creator(),owner(),last(),next(),t('Fuente y fecha','Source and date')],people.sort((a,b)=>(a.next||'z').localeCompare(b.next||'z')).map(p=>
 [personButton(p)+small(p.id),E(p.owner||noOwner()),E(p.last||'—'),E([p.next,p.action,p.until>today?'⏰ '+p.until:''].filter(Boolean).join(' · ')),quality(p)])))
}
function profileForm(p={}){
 return `<form id="profile"><div class="grid">${field('name',t('Nombre','Name'),p.name,'text','required maxlength="180"')}
 ${field('owner',owner(),p.owner,'text','maxlength="200"')}${field('next',t('Fecha de seguimiento','Follow-up date'),p.next,'date')}
 ${field('action',next(),p.action,'text','maxlength="500"')}</div>
 ${user.personal?'<input type="hidden" name="interests" value="">':area('interests',t('Preferencias e intereses','Preferences and interests'),p.interests,1200)}
 ${details(t('Vincular identidades','Link identities'),small(t('IDs estables separados por comas. Comprueba la titularidad antes de unir cuentas.','Comma-separated stable IDs. Verify ownership before linking accounts.'))+
 field('aliases','IDs',p.aliases?.join(', ')))}${save()}</form>`
}
function profile(p){
 const signalsNow=signals(p,today,en)
 return heading(p.name,btn('back','← '+L('crm'))+btn('advice',L('advisor'),p.id))+
 quality(p)+small(p.id+' · '+last()+' '+(p.last||'—')+' · '+(p.owner||noOwner()))+
 (p.until>today?badge('⏰ '+p.until):'')+
 signalsNow.map(a=>card('<b>'+E(a.reason)+'</b> · '+E(a.action)+small(a.evidence)+link(a.url,t('Ver fuente','Source')))).join('')+
 card(`<h2>${next()}</h2>${E([p.next,p.action,p.interests].filter(Boolean).join(' · ')||'—')}
 ${edit()?details(t('Editar ficha','Edit profile'),profileForm(p)):''}`)+
 card(`<h2>${t('Historial de la relación','Relationship history')}</h2>
 ${edit()?`<form id="log"><div class="row"><select name="kind">${opts(kinds)}</select><input name="day" type="date" value="${today}" max="${today}" required></div>${user.personal?'':area('note',t('Nota interna','Internal note'))}${save()}</form>`:''}
 ${p.log.map(x=>`<article>${badge(L(x.kind))} ${E(x.day)} · ${E(x.actor)}<p>${E(x.note)}</p></article>`).join('')}
 ${p.members.map(m=>`<article>${btn('campaign',m.campaign.name,m.campaign.cid)} ${badge(L(m.current))}${small(m.history.map(h=>h.day+' '+L(h.stage)).join(' · '))}</article>`).join('')}</div>`)+
 card(`<h2>${t('Evolución y evidencia','Performance and evidence')}</h2>`+
 table([t('Fecha','Date'),t('Fuente','Source'),t('Suscriptores','Subscribers'),t('Publicaciones observadas','Observed posts')],p.observations.slice().reverse().map(o=>[E(o.at),E(o.source),N(o.subs),N(o.posts.length)]))+
 details(t('Contenido','Content'),table(['',t('Título','Title'),L('views'),t('Espectadores medios','Average viewers')],p.posts.map(x=>[E(x.day),link(x.url,x.title)+small(x.net+' · '+mediaLabel(x.format,en)+' · '+x.source+' · '+x.at),N(x.views),N(x.avg)]))))
}
function draft(a){
 const name=a.p.name
 const text={
  viral:t('¡Enhorabuena por la acogida de tu publicación! ¿Te apetece preparar una segunda parte juntos?','Congratulations on the response to your post! Interested in making a follow-up together?'),
  live:t('Me gustaría hablar contigo sobre un posible directo en ChessTV. ¿Qué formato te apetece probar?','Could we discuss a possible ChessTV stream? What format would you like to try?'),
  campaign:t('¿Cómo vas con la publicación que teníamos prevista? ¿Te podemos ayudar con algo?','How is the planned post coming along? Can we help with anything?'),
  growth:t('¡Enhorabuena por el crecimiento del canal! ¿Exploramos juntos una colaboración?','Congratulations on the growth of your channel! Could we explore a collaboration?')
 }[a.code]||t('¿Cómo va todo? Me encantaría saber qué tienes en mente y cómo podemos ayudarte.','How are things going? I’d love to hear what you are planning and how we can help.')
 modal(name,area('draft',t('Borrador editable · sin envío','Editable draft · no delivery'),(en?'Hi ':'¡Hola ')+name+(en?'! ':'! ')+text+' '+a.url)+btn('copy',t('Copiar','Copy')))
}
function campaignForm(){
 const checks=(key,values,defaults)=>`<div class="row">${values.map(v=>`<label class="check"><input type="checkbox" name="${key}" value="${E(v)}" ${defaults.includes(v)?'checked':''}>${E(v)}</label>`).join('')}</div>`
 return `<form id="create">${field('name',t('Nombre','Name'),'','text','required maxlength="150"')}
 <label>${t('Objetivo','Goal')}<select name="goal">${opts(goals)}</select></label>
 ${t('Mercados','Markets')}${checks('markets',user.markets.filter(m=>user.roles[m]!=='viewer'),[market])}
 ${t('Plataformas','Platforms')}${checks('nets',platforms,['youtube'])}
 <div class="grid">${field('start',t('Inicio','Start'),today,'date','required')}${field('end',t('Fin','End'),shift(today,14),'date','required')}</div>
 ${field('terms',t('Enlaces, títulos, #tags y @menciones separados por comas','Links, titles, #tags and @mentions separated by commas'),'','text','maxlength="600"')}
 ${field('link',t('Destino HTTPS para seguimiento','HTTPS tracking destination'),'','url')}${save()}</form>`
}
function campaigns(){
 const list=[...state.campaigns.values()].reverse(),c=state.campaigns.get(cid)
 const title=heading(L('campaigns'),edit()?btn('create',t('Nueva campaña','New campaign')):'')
 if(!list.length)return title+empty()
 if(!c)return title+list.map(x=>card(btn('campaign',x.name,x.cid,'primary')+' '+badge(L(x.goal))+
 small(x.start+' → '+x.end+' · '+x.nets.join(', '))+stats(Object.entries(funnel(x)).slice(0,6)))).join('')
 const f=funnel(c),rec=recommend(c,state)
 return title+card(btn('campaign','← '+L('campaigns'))+' <h2>'+E(c.name)+'</h2>'+badge(L(c.goal))+
 small([c.start+' → '+c.end,c.nets.join(', '),c.terms].join(' · '))+
 stats(Object.entries(f).filter(([k])=>!['posts','measured'].includes(k)))+
 small(t('Envío y recepción requieren registro manual. Las respuestas y aceptaciones incluyen etapas posteriores.','Sent and received require a manual record. Responses and acceptances include later stages.'))+
 small(t('Enlaces confirmados con vistas','Confirmed links with views')+' · '+f.measured+'/'+f.posts))+
 card('<h2>'+t('Participantes','Participants')+'</h2>'+
 table([creator(),t('Estado','Stage'),L('contacted'),L('received'),t('Coincidencias','Matches'),''],[...c.members.values()].map(m=>{
  const p=state.people.get(m.id)
  return [personButton(p),badge(L(m.current)),E(m.sentOn||'—'),E(m.receivedOn||'—'),matches(m,p).length,btn('manage',review(),p.id)]
 })) )+
 card('<h2>'+t('Recomendaciones','Recommendations')+'</h2>'+
 small(t('Últimos 90 días · mediana de vistas, interacción/vistas (%), espectadores medios o variación de suscriptores (%).','Last 90 days · median views, interactions/views (%), average viewers or subscriber change (%).'))+
 (edit()&&rec.length?'<form id="bulk" class="row">'+field('limit',t('Seleccionar los primeros','Select top'),Math.min(10,rec.length),'number','min="1" required max="'+Math.min(500,rec.length)+'"')+save()+'</form>':'')+
 table([creator(),L(c.goal),'n',t('Publicó / aceptó · mismo objetivo','Published / accepted · same goal'),last(),''],rec.map(({p,score,n,track,total})=>
 [personButton(p),N(score),n,track+'/'+total,E(p.last||'—'),edit()?btn('add','+ '+L('selected'),p.id):'']))+
 (edit()?details(t('Selección manual','Manual selection'),`<form id="select"><select name="id">${all().filter(p=>!c.members.has(p.id)).map(p=>`<option value="${E(p.id)}">${E(p.name)}</option>`).join('')}</select> ${save()}</form>`):''))
}
function manage(p){
 selected=p.id
 const c=state.campaigns.get(cid),m=c.members.get(p.id)
 const url=tracking(c,p.id,market)
 modal(p.name,badge(L(m.current))+' '+E(c.name)+small(last()+' · '+(p.last||'—'))+
 small(m.history.map(h=>h.day+' '+L(h.stage)).join(' · '))+
 (edit()?`<form id="stage"><div class="row"><select name="stage">${opts(stages,m.stage)}</select>${save()}</div></form>`:'')+
 (url?field('url','UTM',url,'text','readonly'):'')+
 (edit()?`<form id="metrics"><div class="grid">${['registrations','conversions'].map(k=>field(k,L(k),m.metrics?.[k],'number','required min="0"')).join('')}</div>${save()}</form>`:'')+
 '<h3>'+t('Publicaciones para revisar','Posts for review')+'</h3>'+
 matches(m,p).map((x,i)=>`<article>${link(x.url,x.title)}${(x.relevance?badge('AI · '+L(x.relevance)):'')+small(x.hits.join(' · ')+' · '+x.day+' · '+N(x.views))}
 ${edit()?btn('approve',t('Confirmar','Confirm'),i)+btn('reject',t('Descartar','Dismiss'),i):''}</article>`).join('')+
 [...m.reviews.values()].map(r=>`<article>${r.accept?'✓':'×'} ${link(r.url,r.day)} · ${N(r.views)} ${edit()?btn('reverse',t('Corregir','Reverse'),r.url):''}</article>`).join('')+
 (edit()?details(t('Añadir enlace verificado','Add verified link'),`<form id="manual">${field('url','HTTPS','','url','required')}
 ${field('day',t('Fecha','Date'),c.start,'date',`required min="${c.start}" max="${c.end<today?c.end:today}"`)}
 ${field('views',L('views'),'','number','min="0"')}${save()}</form>`):''))
}
function talent(){
 const candidates=scouting(state,en)
 return heading(L('scout'))+small(t('Candidatos sin verificar. Revisa idioma, identidad y afinidad antes del contacto.','Unverified candidates. Check language, identity and fit before contacting.'))+
 (candidates.map(({p,reasons})=>card(personButton(p)+' '+quality(p)+
 small([p.latest.source,N(p.subs),...reasons].join(' · '))+
 (p.posts[0]?link(p.posts[0].url,p.posts[0].title):'')+
 (edit()?'<div>'+btn('adopt',t('Asignarme','Assign to me'),p.id,'primary')+'</div>':''))).join('')||empty())
}
function advicePage(){
 const list=all().filter(p=>!p.prospect||p.id===personId)
 const p=person()||list[0]
 if(!p)return empty()
 personId=p.id
 const text=advisor(p,state,month,en)
 return heading(L('advisor'),monthPicker())+card(`<select id="creator">${list.map(x=>`<option value="${E(x.id)}" ${x.id===p.id?'selected':''}>${E(x.name)}</option>`).join('')}</select> ${quality(p)}`)+
 (text?card(`<h2>${E(p.name)} · ${month}</h2><pre>${E(text)}</pre>`+
 (p.advice.has(month)?details(t('Borrador de IA · revisar','AI draft · review'),'<pre>'+E(p.advice.get(month))+'</pre>'):'')+
 btn('print',t('Imprimir / PDF','Print / PDF'))+' '+(edit()?btn('record',t('Registrar recomendación compartida','Log shared recommendation'),p.id):'')):empty())
}
function impactPage(){
 const rows=impact(state,month)
 return heading(L('impact'),monthPicker()+btn('report',t('Informe de mercados','Market report'))+btn('print','PDF'))+
 card('<pre>'+E(summary(state,month,en))+'</pre>')+
 card('<h2>'+t('Antes y después','Before and after')+'</h2>'+
 small(t('Ventanas de 28 días, mínimo tres publicaciones a cada lado. Ajuste en puntos porcentuales frente a tres o más cuentas de tamaño comparable por mediana, mismo formato y plataforma, sin intervenciones registradas.','28-day windows, at least three posts on each side. Percentage-point adjustment against at least three accounts with similar medians, same format and platform, no logged interventions.'))+
 table([creator(),t('Acción','Action'),'n',t('Antes','Before'),t('Después','After'),'Δ %',t('Pares','Peers'),'Δ pp','YouTube Δ %'],rows.map(({p,e,w,peers,delta,subs})=>
 [personButton(p),L(e.kind)+small(e.day)+(e.note?details(t('Nota interna','Internal note'),E(e.note)):''),E(w?.n||'—'),N(w?.base),N(w?.after),N(w?.change),peers,N(delta),N(subs)])))
}
function render(){
 document.documentElement.lang=en?'en':'es'
 const sample=document.querySelector('.sampleNotice')
 if(sample)sample.textContent=t('DEMO · Datos ficticios. No introduzcas datos reales. Los cambios se borran al salir.','DEMO · Sample data only. Do not enter real information. Changes reset on exit.')
 document.querySelector('.close')?.setAttribute('aria-label',t('Cerrar','Close'))
 const d=data.get(market)
 state=project(d.feed,d.events,today)
 $('tools').innerHTML=`<small>${E(user.email)} · ${E(({viewer:t('Lectura','Viewer'),manager:t('Gestión','Manager'),admin:t('Administración','Admin')})[user.roles[market]])}</small>
 <select id="market" aria-label="${t('Mercado','Market')}">${opts(user.markets,market)}</select>${btn('lang',en?'ES':'EN')}<a href="${user.personal?'/partnerships/':'/cdn-cgi/access/logout'}">${t('Salir','Exit')}</a>`
 const tabs={today:todayPage,crm,campaigns,advisor:advicePage,scout:talent,impact:impactPage}
 $('nav').innerHTML=Object.keys(tabs).map(k=>btn('tab',L(k),k,k===tab?'active':'')).join('')
 $('view').innerHTML=tabs[tab]()
 filter()
}
function filter(){
 if(!$('search'))return
 document.querySelectorAll('tbody tr').forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(search.toLowerCase()))
}
function navigate(page,id){
 tab=page
 personId=['crm','advisor'].includes(page)?id:null
 cid=page==='campaigns'?id:null
 search=''
 render()
 scrollTo(0,0)
}
async function write(event,m=market){
 if(user.personal&&event.type==='log')event={...event,note:''}
 if(!validEvent(event,today))throw {status:422}
 await data.get(m).append(event)
}
async function run(fn){
 if(busy)return
 busy=true
 try{await fn()}catch(err){
  if(err.status===403){document.body.replaceChildren();location.reload();return}
  const msg=err.status===409?t('Otro compañero ha guardado cambios. Actualiza antes de continuar.','Someone saved changes. Refresh before continuing.'):
    err.status===422?t('Revisa los campos, fechas e identificadores.','Check fields, dates and IDs.'):
    t('No se pudo completar la operación. Actualiza y comprueba el historial.','Could not complete the operation. Refresh and check history.')
  if($('dialog').open){
   let warning=$('modal').querySelector('[role=alert]')
   if(!warning){warning=document.createElement('p');warning.role='alert';$('modal').prepend(warning)}
   warning.textContent=msg
  }else notice(msg)
 }finally{busy=false}
}
function done(){
 $('dialog').close()
 render()
 notice(user.personal?t('Guardado · Puede tardar un minuto en sincronizarse','Saved · Sync may take a minute'):t('Guardado','Saved'))
}
async function load(m){
 const value=await api.load(m)
 data.set(m,value)
 market=m
 navigate('today')
}
async function action(key,id){
 const p=state.people.get(id)
 const c=state.campaigns.get(cid)
 const m=c?.members.get(selected)
 switch(key){
  case 'tab':return navigate(id)
  case 'lang':en=!en;return render()
  case 'refresh':return user.personal?load(market):location.reload()
  case 'person':return navigate('crm',id)
  case 'back':return navigate('crm')
  case 'advice':return navigate('advisor',id)
  case 'campaign':return navigate('campaigns',id)
  case 'digest':{
   const text=market+' · '+L(id)+' · '+today+'\n'+digest(state,id,en)
   try{await navigator.clipboard.writeText(text);return notice(t('Texto copiado','Text copied'))}
   catch{return modal(L(id),area('draft',t('Selecciona el texto para copiarlo','Select text to copy'),text,20000))}
  }
  case 'print':return print()
  case 'new':personId=null;return modal(creator(),profileForm())
  case 'create':return modal(L('campaigns'),campaignForm())
  case 'manage':return manage(p)
  case 'draft':return draft(signals(p,today,en)[0])
  case 'copy':await navigator.clipboard.writeText($('modal').querySelector('textarea').value);$('dialog').close();return notice(t('Copiado','Copied'))
  case 'snooze':
   selected=id
   return modal(p.name,`<form id="later">${field('until',t('Recordar el','Remind on'),shift(today,3),'date',`required min="${shift(today,1)}"`)}${save()}</form>`)
  case 'record':await write({type:'log',kind:'recommendation',id,day:today,note:advisor(p,state,month,en).slice(0,4000)});break
  case 'contact':await write({type:'log',kind:'contact',day:today,id,note:signals(p,today,en)[0].reason});break
  case 'add':await write({type:'member',stage:'selected',cid,id,day:today});break
  case 'adopt':await write({type:'profile',id,name:p.name,owner:user.email,action:'',next:'',interests:'',aliases:[]});break
  case 'approve':
  case 'reject':{
   const {url,views,day}=matches(m,state.people.get(selected))[Number(id)]
   await write({type:'review',id:selected,cid,url,views,day,accept:key==='approve'})
   break
  }
  case 'reverse':{
   const r=[...m.reviews.values()].find(x=>x.url===id)
   await write({type:'review',id:selected,cid,url:r.url,views:r.views,day:r.day,accept:!r.accept})
   break
  }
  case 'report':{
   const output=[]
   for(const marketName of user.markets){
    const d=await api.load(marketName)
    output.push(marketName+'\n'+summary(project(d.feed,d.events,today),month,en))
   }
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([output.join('\n\n')],{type:'text/plain;charset=utf-8'}))
   a.download='Partnerships-'+month+'.txt'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
   return
  }
 }
 done()
}
async function submit(form){
 const fd=new FormData(form),v=Object.fromEntries(fd)
 switch(form.id){
  case 'profile':{
   const id=personId||'crm:'+crypto.randomUUID()
   const aliases=[...new Set(v.aliases.split(',').map(s=>s.trim()).filter(Boolean))]
   if(aliases.some(a=>state.people.get(a)?.type==='profile'||all().some(p=>p.id!==id&&p.aliases?.includes(a))))throw {status:422}
   await write({...v,id,type:'profile',aliases})
   personId=id
   break
  }
  case 'log':await write({...v,id:personId,type:'log'});break
  case 'later':await write({...v,type:'snooze',id:selected});break
  case 'create':{
   const markets=fd.getAll('markets')
   if(!markets.length)throw {status:422}
   const event={type:'campaign',name:v.name,terms:v.terms,goal:v.goal,nets:fd.getAll('nets'),start:v.start,end:v.end,link:v.link,cid:'campaign:'+crypto.randomUUID()}
   const saved=[]
   try{
    for(const k of markets){
     if(k!==market)data.set(k,await api.load(k))
     await write(event,k)
     saved.push(k)
    }
   }catch(error){
    if(!saved.length)throw error
    $('dialog').close()
    render()
    return notice(t('Guardado solo en ','Saved only in ')+saved.join(', '))
   }
   market=markets.includes(market)?market:markets[0]
   cid=event.cid
   break
  }
  case 'bulk':{
   const ids=recommend(state.campaigns.get(cid),state).slice(0,Number(v.limit)).map(x=>x.p.id)
   await write({type:'selection',cid,ids,day:today})
   break
  }
  case 'select':await write({type:'member',cid,id:v.id,stage:'selected',day:today});break
  case 'stage':await write({type:'member',cid,id:selected,stage:v.stage,day:today});break
  case 'metrics':await write({type:'metrics',cid,id:selected,registrations:Number(v.registrations),conversions:Number(v.conversions)});break
  case 'manual':await write({type:'review',cid,id:selected,accept:true,url:v.url,day:v.day,views:v.views?Number(v.views):null});break
 }
 done()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]')
 if(b)run(()=>action(b.dataset.a,b.dataset.id))
})
document.addEventListener('submit',e=>{
 if(e.target.method==='dialog')return
 e.preventDefault()
 run(()=>submit(e.target))
})
document.addEventListener('change',e=>{
 const {id,value}=e.target
 if(id==='market'){
  e.target.value=market
  run(()=>load(value))
 }
 if(id==='month'&&/^20[0-9]{2}-[0-9]{2}$/.test(value)){month=value;render()}
 if(id==='creator')navigate('advisor',value)
})
document.addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;filter()}})
let lastActive=Date.now()
function lock(){
 document.body.replaceChildren()
 location.replace(user?.personal?'/partnerships/':'/cdn-cgi/access/logout')
}
function expire(){
 if(Date.now()-lastActive>1800000||today!==new Date().toISOString().slice(0,10))lock()
}
for(const ev of ['pointerdown','keydown','touchstart'])addEventListener(ev,()=>{expire();lastActive=Date.now()})
setInterval(expire,15000)
document.addEventListener('visibilitychange',expire)
addEventListener('pagehide',()=>{document.body.hidden=true})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
try{
 user=await api.session()
 if(document.documentElement.dataset.ui)en=document.documentElement.dataset.ui==='en'
 await load(user.markets[0])
}catch(error){
 const message=error.status===503?
   t('El CRM aún no está disponible. Los informes privados siguen accesibles con contraseña.','The CRM is currently unavailable. Password-protected reports remain available.'):
   t('Para entrar al CRM necesitas una sesión corporativa y permisos para tu mercado.','Sign in with your work account and request access to your market to use the CRM.')
 document.documentElement.lang=en?'en':'es'
 const home='https://chess-creator-intelligence.pages.dev/partnerships/'
 const lang='?lang='+document.documentElement.lang
 $('view').innerHTML=card('<h2>'+t('Panel del equipo','Team workspace')+'</h2><p>'+message+'</p><div class="row"><a href="'+home+lang+'">'+t('Abrir informes','Open reports')+'</a><a href="'+home+'demo/'+lang+'">'+t('Probar con datos ficticios','Try the demo')+'</a><a href="/partnerships/team/">'+t('Reintentar','Retry')+'</a></div>')
}
