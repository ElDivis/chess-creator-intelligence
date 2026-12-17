import {client} from './client.js'
import {kinds,goals,platforms,stages,webURL,validEvent} from './contract.js'
import {mediaLabel,project,signals,priorities,matches,tracking,funnel,recommend,scouting,shift,previous,fmt,days,pipeline,campaignCSV,languageHint,identityIssues,value} from './domain.js'
import {advisor,summary,impact,digest,plan,outcomes} from './reports.js'
const $=id=>document.getElementById(id)
const api=client(),data=new Map()
let user,market,state,tab='today',personId,cid,search='',busy=false,timer,selected
let reviewMode='all',participantFilter='all',importPreview=null,importError='',teamMembers
let clue='',programFilter=''
const requestedLanguage=new URLSearchParams(location.search).get('lang')
let en=requestedLanguage==='en'||requestedLanguage!=='es'&&!/^es\b/i.test(navigator.language||'es')
const today=new Date().toISOString().slice(0,10)
let month=previous(today.slice(0,7))
const t=(a,b)=>en?b:a,N=x=>fmt(x,en)
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const labels={
 directory:['Identidades','Identities'],imports:['Importar','Import'],permissions:['Permisos','Permissions'],
 unknown:['Sin confirmar','Unverified'],active:['En el programa','In program'],inactive:['Fuera del programa','Outside program'],
 viewer:['Lectura','Viewer'],manager:['Gestión','Manager'],admin:['Administración','Admin'],none:['Sin acceso','No access'],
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
 if(!$('dialog').open)$('dialog').showModal()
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
 details(t('Resúmenes y alertas','Briefings and alerts'),
 small(t('Resúmenes para uso interno.','Internal summaries.'))+
 ['daily','weekly','monthly','alert'].map(f=>{
  const text=digest(state,f,en)
  return card('<h3>'+L(f)+'</h3><pre>'+E(text||t('Sin novedades','No updates'))+'</pre>'+(text?btn('digest',t('Copiar texto','Copy text'),f):''))
 }).join(''))
}
function crm(){
 if(person())return profile(person())
 const people=all().filter(p=>!p.prospect)
 return heading(L('crm'),btn('tab',L('directory'),'directory')+(edit()?btn('new',t('Añadir creador','Add creator')):''))+
 card(`<input id="search" type="search" aria-label="Search" placeholder="${t('Nombre, ID o responsable','Name, ID or owner')}" value="${E(search)}">`+
 table([creator(),owner(),last(),next(),t('Fuente y fecha','Source and date')],people.sort((a,b)=>(a.next||'z').localeCompare(b.next||'z')).map(p=>
 [personButton(p)+small(p.id)+small(p.accounts.slice(0,3).join(' · ')),E(p.owner||noOwner()),E(p.last||'—'),E([p.next,p.action,p.until>today?'⏰ '+p.until:''].filter(Boolean).join(' · ')),quality(p)])))
}
function profileForm(p={}){
 return `<form id="profile"><div class="grid">${field('name',t('Nombre','Name'),p.name,'text','required maxlength="180"')}
 ${field('owner',owner(),p.owner,'text','maxlength="200"')}${field('next',t('Fecha de seguimiento','Follow-up date'),p.next,'date')}
 ${field('action',next(),p.action,'text','maxlength="500"')}
 <label>${t('Programa de streamers','Streamer program')}<select name="program">${opts(['unknown','active','inactive'],p.program||'unknown')}</select></label></div>
 ${user.personal?'<input type="hidden" name="interests" value="">':area('interests',t('Preferencias e intereses','Preferences and interests'),p.interests,1200)}
 ${details(t('Vincular identidades','Link identities'),small(t('IDs estables separados por comas. Comprueba la titularidad antes de unir cuentas.','Comma-separated stable IDs. Verify ownership before linking accounts.'))+
 field('aliases','IDs',p.aliases?.join(', '))+
 '<label>'+t('Añadir una cuenta verificada','Add a verified account')+'<select name="linkAccount"><option value="">—</option>'+
 all().filter(o=>o.id!==p.id&&!o.type&&!o.members.length).map(o=>'<option value="'+E(o.id)+'">'+E(o.name+' · '+o.id)+'</option>').join('')+'</select></label>')}${save()}</form>`
}
function profile(p){
 const signalsNow=signals(p,today,en)
 return heading(p.name,btn('back','← '+L('crm'))+btn('advice',L('advisor'),p.id))+
 quality(p)+small(p.id+' · '+last()+' '+(p.last||'—')+' · '+(p.owner||noOwner()))+
 (p.until>today?badge('⏰ '+p.until):'')+small(programLabel(p))+small(p.accounts.join('  /  '))+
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
 small(x.start+' → '+x.end+' · '+x.nets.join(', '))+stats(Object.entries(funnel(x)).filter(([k])=>['selected','contacted','accepted','published','pending','views'].includes(k))))).join('')
 const f=funnel(c),rec=recommend(c,state)
 return title+card(btn('campaign','← '+L('campaigns'))+' <h2>'+E(c.name)+'</h2>'+badge(L(c.goal))+
 small([c.start+' → '+c.end,c.nets.join(', '),c.terms].join(' · '))+
 stats(Object.entries(f).filter(([k])=>!['posts','measured'].includes(k)))+
 small(t('Envío y recepción requieren registro manual. Las respuestas y aceptaciones incluyen etapas posteriores.','Sent and received require a manual record. Responses and acceptances include later stages.'))+
 small(t('Enlaces confirmados con vistas','Confirmed links with views')+' · '+f.measured+'/'+f.posts))+
 participantList(c)+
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
 (edit()?`<form id="stage"><div class="row"><select name="stage">${opts(stages.filter(s=>s!=='published'),m.stage)}</select>
 ${field('day',t('Fecha real','Actual date'),today,'date','required max="'+today+'"')}${save()}</div></form>
 <form id="commitment" class="row">${field('due',t('Plazo acordado','Agreed deadline'),m.due||c.end,'date','min="'+c.start+'"')}${save()}</form>`:'')+
 btn('followUp',m.current==='published'?t('Preparar agradecimiento','Draft thank you'):t('Preparar mensaje','Draft message'))+
 small(t('Para marcar como publicado, confirma un enlace.','Confirm a link to record publication.'))+
 (url?field('url','UTM',url,'text','readonly'):'')+
 (edit()?`<form id="metrics"><div class="grid">${['registrations','conversions'].map(k=>field(k,L(k),m.metrics?.[k],'number','required min="0"')).join('')}</div>${save()}</form>`:'')+
 '<h3>'+t('Publicaciones para revisar','Posts for review')+'</h3>'+
 matches(m,p).map((x,i)=>`<article>${link(x.url,x.title)}${(x.relevance?badge('AI · '+L(x.relevance)):'')+small(x.hits.join(' · ')+' · '+x.day+' · '+N(x.views))}
 ${edit()?btn('approve',t('Confirmar','Confirm'),i)+btn('reject',t('Descartar','Dismiss'),i):''}</article>`).join('')+
 [...m.reviews.values()].map(r=>`<article>${r.accept?'✓':'×'} ${link(r.url,r.day)} · ${N(r.views)} ${edit()?btn('reverse',t('Corregir','Reverse'),r.url):''}</article>`).join('')+
 (edit()?details(t('Añadir enlace verificado','Add verified link'),`<form id="manual">${field('url','HTTPS','','url','required')}
 ${field('day',t('Fecha','Date'),c.start,'date',`required min="${c.start}" max="${today}"`)}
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
 const measured=new Set(list.filter(p=>p.posts.some(x=>x.day.startsWith(month)&&value(x)!=null)).map(p=>p.id))
 list.sort((a,b)=>Number(measured.has(b.id))-Number(measured.has(a.id))||a.name.localeCompare(b.name))
 const p=person()||list[0]
 if(!p)return empty()
 personId=p.id
 const report=advisor(p,state,month,en,true)
 return heading(L('advisor'),monthPicker())+card(`<label>${creator()} · ${measured.size}/${list.length} ${t('con datos en el mes','with data this month')}
 <select id="creator">${list.map(x=>`<option value="${E(x.id)}" ${x.id===p.id?'selected':''}>${E(x.name)}${measured.has(x.id)?'':t(' · sin datos',' · no data')}</option>`).join('')}</select></label> ${quality(p)}`)+
 (report?card(adviceBody(p,report)+
 (p.advice.has(month)?details(t('Borrador de IA · revisar','AI draft · review'),'<pre>'+E(p.advice.get(month))+'</pre>'):'')+
 '<div class="pills">'+btn('downloadPlan',t('Descargar informe','Download report'),p.id,'primary')+btn('print',t('Imprimir / PDF','Print / PDF'))+'</div>')+trialForm(p,report):empty())+trialHistory(p)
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
 const tabs={today:todayPage,crm,campaigns,advisor:advicePage,scout:talent,impact:impactPage,directory:identities}
 if(user.personal&&user.month)tabs.imports=importsPage
 if(user.roles[market]==='admin')tabs.permissions=permissions
 $('nav').innerHTML=Object.keys(tabs).map(k=>btn('tab',L(k),k,k===tab?'active':'')).join('')
 $('view').innerHTML=tabs[tab]()
 filter()
}
function filter(){
 if(!$('search'))return
 document.querySelectorAll('tbody tr').forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(search.toLowerCase()))
}
function navigate(page,id){
 participantFilter='all'
 teamMembers=undefined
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
  const msg=err.status===409?t('Los datos han cambiado. Recarga la página antes de continuar.','Data has changed. Reload the page before continuing.'):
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
  case 'tab':
   navigate(id)
   if(id==='permissions'){teamMembers=await api.permissions(market);render()}
   return
  case 'setRole':
   $('grant').elements.email.value=id
   $('grant').elements.role.value=teamMembers.members.find(x=>x.email===id).role
   $('grant').elements.role.focus()
   return
  case 'reviewMode':
   reviewMode=id
   if(id==='all'){clue='';programFilter='';search=''}
   return render()
  case 'unassigned':
   clue='';programFilter=''
   reviewMode='all'
   await load('OT')
   return navigate('directory')
  case 'learning':if(user.personal)return api.learning(en);return
  case 'assign':return reviewMarket(p)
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
  case 'markets':return marketsReport(c)
  case 'participantFilter':participantFilter=id;return render()
  case 'pipelineCSV':return downloadFile('Campaign-'+market+'-'+today+'.csv',campaignCSV(c,state,market,en,pipelineRows(c)),'text/csv')
  case 'followUp':return followUp(state.people.get(selected),c,m)
  case 'draft':return draft(signals(p,today,en)[0])
  case 'copy':await navigator.clipboard.writeText($('modal').querySelector('textarea').value);$('dialog').close();return notice(t('Copiado','Copied'))
  case 'snooze':
   selected=id
   return modal(p.name,`<form id="later">${field('until',t('Recordar el','Remind on'),shift(today,3),'date',`required min="${shift(today,1)}"`)}${save()}</form>`)
  case 'downloadPlan':return downloadPlan(p)
  case 'record':{
   const trial=plan(p,month,today,Number($('ideaChoice')?.value||0),en)
   if(p.log.some(e=>e.kind==='recommendation'&&e.day===today))return
   await write(trial||{type:'log',kind:'recommendation',id,day:today,note:advisor(p,state,month,en).slice(0,4000)})
   break
  }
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
  case 'grant':{
   if(teamMembers?.market!==market)throw {status:409}
   await api.grant(market,v.email,v.role,teamMembers.revision)
   teamMembers=await api.permissions(market)
   break
  }
  case 'publish':{
   const next=importPreview.month
   await api.publish(next)
   importPreview=null
   data.clear()
   await load(market)
   navigate('imports')
   notice(next+t(' publicado. La sincronización puede tardar un minuto.',' published. Allow a minute for synchronization.'))
   return
  }
  case 'assign':{
   await api.assign(selected,market,v.to)
   importPreview=null
   $('dialog').close()
   data.clear()
   await load(market)
   navigate('directory')
   notice(t('Mercado actualizado · ','Market updated · ')+v.to)
   return
  }
  case 'profile':{
   const id=personId||'crm:'+crypto.randomUUID()
   const aliases=[...new Set([...v.aliases.split(','),v.linkAccount].map(s=>s.trim()).filter(Boolean))]
   delete v.linkAccount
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
  case 'stage':await write({type:'member',cid,id:selected,stage:v.stage,day:v.day});break
  case 'commitment':await write({type:'commitment',cid,id:selected,due:v.due});break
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
 if(id==='exportFile')return run(()=>inspectFile(e.target.files[0]))
 if(id==='clue'){clue=value;return render()}
 if(id==='programFilter'){programFilter=value;return render()}
 if(id==='market'){
  clue='';programFilter=''
  reviewMode='all'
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
function programLabel(p){
 return (p.program&&p.program!=='unknown'?L(p.program):L('unknown'))+
  (p.programAsOf?' · Sideqik “Program Streamer New” · '+p.programAsOf:'')
}
function identities(){
 const people=all().filter(p=>!p.prospect)
 const conflicts=identityIssues(people)
 const list=people.map(p=>({p,clash:conflicts.get(p.id),hint:market==='OT'?languageHint(p):null}))
 const filters={all:t('Todos','All'),duplicates:t('Posibles duplicados','Possible duplicates'),unowned:t('Sin responsable','Without owner'),signals:t('Con pista de idioma','Language clues')}
 const hints=new Map()
 for(const {hint} of list)if(hint)hints.set(hint.code,(hints.get(hint.code)||0)+1)
 const programs={label:t('Etiqueta histórica','Historical tag'),active:L('active'),inactive:L('inactive'),unknown:L('unknown')}
 const selectedRows=list.filter(({p,clash,hint})=>reviewMode==='duplicates'?clash:reviewMode==='unowned'?!p.owner:reviewMode==='signals'?hint:true)
  .filter(({p,hint})=>(!clue||hint?.code===clue)&&(!programFilter||(programFilter==='label'?p.programAsOf:(p.program||'unknown')===programFilter)))
  .sort((a,b)=>Number(!!b.clash)-Number(!!a.clash)||Number(!!b.hint)-Number(!!a.hint)||b.p.posts.length-a.p.posts.length)
 return heading(L('directory'),market!=='OT'&&user.markets.includes('OT')?btn('unassigned',t('Revisar sin asignar','Review unassigned'),'','primary'):'')+
 stats([[t('Perfiles','Profiles'),people.length],[filters.unowned,people.filter(p=>!p.owner).length],[filters.duplicates,conflicts.size],[t('Con etiqueta del programa','With program label'),people.filter(p=>p.programAsOf).length]])+
 card('<div class="row">'+Object.entries(filters).filter(([key])=>key!=='signals'||market==='OT').map(([key,title])=>btn('reviewMode',title,key,reviewMode===key?'primary':'')).join('')+
 '</div><div class="row">'+
 (market==='OT'?`<label>${t('Posible idioma','Possible language')}<select id="clue"><option value="">${filters.all}</option>${[...hints].sort().map(([k,n])=>`<option value="${k}" ${clue===k?'selected':''}>${k} · ${n}</option>`).join('')}</select></label>`:'')+
 `<label>${t('Programa de streamers','Streamer program')}<select id="programFilter"><option value="">${filters.all}</option>${Object.entries(programs).map(([k,v])=>`<option value="${k}" ${programFilter===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>${t('Buscar cuenta','Search accounts')}<input type="search" id="search" value="${E(search)}" placeholder="${t('Nombre o cuenta','Name or account')}"></label></div>`+
 small(t('La pista de idioma procede de los títulos. Verifica quién gestiona la cuenta antes de asignarla. La etiqueta de Sideqik es histórica.','Language clues come from titles. Check who manages the account before assigning it. The Sideqik label is historical.'))+
 table([creator(),owner(),t('Cuentas','Accounts'),t('Verificación','Review'),''],selectedRows.map(({p,clash,hint})=>[
  personButton(p)+small(p.id),E(p.owner||noOwner())+small(programLabel(p)),
  small(p.accounts.join(' / ')||'—'),
  (clash?badge(t('Revisar coincidencia','Check match'),true)+small([...clash].map(o=>o.name).join(' · ')):'')+
  (p.archive?.disputed?badge(t('Conflicto','Conflict'),true):'')+
  (hint?details(hint.code+' · '+hint.n+'/'+hint.total,hint.examples.map(x=>'<p>'+link(x.url,x.title)+'</p>').join('')):'')+
  (!clash&&!hint&&!p.archive?.disputed?'—':''),
  user.personal&&p.archive&&(market==='OT'||p.archive.assigned)&&!p.archive.disputed&&!clash?
   (p.log.length||p.members.length||p.type||p.until?small(t('Tiene historial','Has history')):btn('assign',t('Asignar mercado','Assign market'),p.id)):''
 ])))
}
function reviewMarket(p){
 selected=p.id
 const hint=languageHint(p)
 modal(p.name,small(p.accounts.join(' · '))+
  (hint?'<p>'+E(t('Pista de idioma','Language clue')+' · '+hint.code+' · '+hint.n+'/'+hint.total)+'</p>':'')+
  '<p>'+t('La asignación se aplicará a los informes compartidos de todos los meses y a tu panel. El responsable y la actividad del CRM se mantienen privados.','The assignment applies to all months in the shared reports and your workspace. Ownership and CRM activity remain private.')+'</p>'+
  `<form id="assign"><label>${t('Mercado verificado','Verified market')}<select name="to" required><option value="">—</option>${opts(user.markets.filter(k=>k!==market))}</select></label>${save()}</form>`)
}
function importsPage(){
 const x=importPreview
 const errors={
  headers:t('Revisa las hojas y columnas de Sideqik.','Check Sideqik sheets and headers.'),
  totals:t('Los totales de las hojas no coinciden.','Sheet totals do not match.'),
  identity:t('Hay cuentas sin identificar o en conflicto.','Missing or conflicting account identity.'),
  duplicate:t('Hay publicaciones repetidas.','Duplicate posts found.'),
  date:t('Hay fechas inválidas o futuras.','Invalid or future dates.'),
  month:t('Se espera un archivo de un solo mes.','Expected one month per file.'),
  url:t('Falta un enlace válido.','Missing or invalid link.'),
  size:t('Archivo demasiado grande o lectura incompleta.','File too large or could not finish reading.'),
  metric:t('Hay métricas inválidas.','Invalid metrics.')
 }
 return heading(t('Importar Sideqik','Import Sideqik'),badge('Sideqik · '+user.month))+
 card('<h2>'+t('Vídeos autorizados','Authorized videos')+'</h2>'+small(t('Captura de Instagram, lotes de originales y retirada de permisos.','Instagram capture, original files and permission withdrawal.'))+btn('learning',t('Gestionar vídeos','Manage videos')))+
 card('<h2>'+t('1. Selecciona la exportación mensual','1. Choose the monthly export')+'</h2>'+
 small(t('El Excel se analiza en tu navegador. Solo se publican datos cifrados de cuentas reconocidas tras revisar el resumen.','The workbook is processed in your browser. Only encrypted data from recognized accounts is published after review.'))+
 `<label class="picker">Campaign Dashboard · XLSX / CSV · 32 MB<input type="file" id="exportFile" accept=".xlsx,.csv"></label>`+
 details(t('Formato admitido','Supported format'),small(t('Excel original con Summary, Influencers y Posts. El CSV necesita como mínimo estas columnas.','Original Excel with Summary, Influencers and Posts. A CSV needs these columns at a minimum.'))+
  '<pre>Name,Username,Network,Timestamp,URL,Post Type,Video views,Text</pre>'+
  small(t('Usa fechas ISO y una fila por publicación. El CSV no tiene hoja de control.','Use ISO dates and one row per post. CSV has no control sheet.')))+
 '<div id="importStatus" role="status">'+(importError?badge(errors[importError]||t('No se pudo leer el archivo.','Could not read the file.'),true):'')+'</div>')+
 (!x?'':card('<h2>2. '+E(x.month)+' · '+t('Validación','Validation')+'</h2>'+
 badge(x.excel?t('Totales conciliados','Totals reconciled'):t('CSV sin Summary','CSV without Summary'),!x.excel)+
 stats([[t('Filas originales','Original rows'),x.count],[t('Vistas originales','Original views'),x.allViews],[t('Perfiles incluidos','Included profiles'),x.profiles],
 [t('Publicaciones incluidas','Included posts'),x.kept],[t('De ajedrez','Chess posts'),x.matched],[t('Duplicados combinados','Duplicates combined'),x.dedup]])+
 (x.engagementWarning?'<p>'+badge(t('Las interacciones del detalle y Summary difieren. Se usa el detalle.','Engagement totals differ. Post-level data is used.'),true)+'</p>':'')+
 (x.edge?small(x.edge+t(' filas en el límite del mes según UTC. Se conserva el mes del archivo.',' rows at the UTC month boundary. The export month is used.')):'')+
 (x.skipped.length?details(t('Cuentas omitidas','Skipped accounts')+' · '+x.skipped.length,table([t('Plataforma','Platform'),t('Cuenta','Account'),t('Motivo','Reason')],x.skipped.map(r=>[E(r.net),E(r.account),
  ({new:t('Sin coincidencia','No match'),conflict:t('Conflicto','Conflict'),excluded:t('Excluida','Excluded')})[r.reason]]))):'')+
 (x.existing?badge(t('Mes ya publicado. Se conserva la edición existente.','Already published. Existing edition retained.')):
  !x.closed||!x.kept?badge(t('Se necesita un mes cerrado con cuentas reconocidas.','A closed month with matched accounts is required.'),true):
  `<form id="publish"><label class="check"><input type="checkbox" required>${t('He revisado las exclusiones y quiero añadir este mes a los informes compartidos.','I reviewed exclusions and want to add this month to shared reports.')}</label><button class="primary">${t('Publicar mes cifrado','Publish encrypted month')}</button></form>`)))
}
async function inspectFile(file){
 if(!file||!user.personal)return
 importError='';importPreview=null
 $('importStatus').textContent=t('Validando datos y cuentas…','Validating data and accounts…')
 try{importPreview=await api.inspect(file)}
 catch(error){importError=error.code||'xlsx'}
 render()
}
function pipelineRows(c){
 return pipeline(c,state).filter(r=>participantFilter==='all'||(participantFilter==='matches'?r.hits.length:
  participantFilter==='late'?r.late:participantFilter==='pending'?r.pending:participantFilter==='waiting'?r.waiting:r.m.current===participantFilter))
}
function participantList(c){
 const items=pipeline(c,state)
 const filters={all:t('Todos','All'),selected:L('selected'),waiting:t('Sin respuesta','Awaiting reply'),pending:L('pending'),late:t('Vencidos','Overdue'),matches:t('Por revisar','For review'),published:L('published'),declined:L('declined')}
 const rows=pipelineRows(c)
 const count=k=>items.filter(r=>k==='matches'?r.hits.length:k==='late'?r.late:k==='pending'?r.pending:k==='waiting'?r.waiting:k==='all'||r.m.current===k).length
 const rate=(a,b)=>b?N(100*a/b)+'%':'—'
 const f=funnel(c)
 return card('<div class="title"><h2>'+t('Participantes','Participants')+'</h2><div class="toolsInline">'+
  btn('markets',t('Comparar mercados','Compare markets'))+' '+(rows.length?btn('pipelineCSV',t('Exportar selección','Export selection')+' · CSV'):'')+'</div></div>'+
  small(t('Publicaron / seleccionados','Published / selected')+' · '+rate(f.published,f.selected)+'   ·   '+t('Publicaron / aceptaron','Published / accepted')+' · '+rate(f.published,f.accepted))+
  '<div class="pills">'+Object.entries(filters).map(([k,label])=>btn('participantFilter',label+' · '+count(k),k,k===participantFilter?'primary':'')).join('')+'</div>'+
  (rows.length?table([creator(),t('Estado','Stage'),L('contacted'),L('received'),t('Plazo','Due'),t('Coincidencias','Matches'),''],rows.map(({p,m,hits,due,late})=>[
   personButton(p)+small(p.owner||noOwner()),badge(L(m.current)),E(m.sentOn||'—'),E(m.receivedOn||'—'),
   m.current==='published'||m.current==='declined'?'—':badge((late?t('Vencido · ','Overdue · '):'')+due,late),
   N(hits.length),btn('manage',review(),p.id)
  ])):small(t('No hay participantes con este filtro.','No participants match this filter.'))))
}
async function marketsReport(c){
 const rows=[]
 for(const k of user.markets){
  const d=k===market?data.get(k):await api.load(k)
  const local=project(d.feed,d.events,today)
  const other=local.campaigns.get(c.cid)
  if(!other)continue
  const f=funnel(other)
  rows.push([E(k),N(f.selected),N(f.contacted),N(f.received),N(f.accepted),N(f.published),N(f.pending),N(f.views)])
 }
 modal(c.name,small(t('Mercados autorizados. Un creador puede aparecer en más de un mercado.','Authorized markets. A creator may appear in multiple markets.'))+
 table([t('Mercado','Market'),L('selected'),L('contacted'),L('received'),L('accepted'),L('published'),L('pending'),L('views')],rows))
}
function downloadFile(filename,text,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}))
 a.download=filename
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function followUp(p,c,m){
 const due=m.due||c.end
 const finished=m.current==='published'||m.current==='declined'
 const msg=m.current==='published'?t('¡Gracias por participar en '+c.name+'! ¿Cómo te ha funcionado la publicación?','Thanks for taking part in '+c.name+'! How did the post perform for you?'):
  m.current==='declined'?t('Gracias por avisarme. ¡Espero que tengamos otra ocasión de colaborar!','Thanks for letting me know. I hope we get another chance to work together!'):
  m.current==='accepted'?
  t('¿Cómo vas con la publicación de '+c.name+' prevista para el '+due+'? ¿Te puedo ayudar con algo?','How is your post for '+c.name+' coming along for '+due+'? Can I help with anything?'):
  m.sentOn?t('Quería saber si has podido ver la propuesta de '+c.name+'. ¿Qué te parece?','Have you had a chance to look at the proposal for '+c.name+'? What do you think?'):
  t('Nos encantaría contar contigo para '+c.name+'. ¿Te interesa que te pase los detalles?','We would love to have you join '+c.name+'. Would you like the details?')
 const text=(en?'Hi ':'¡Hola ')+p.name+'! '+msg+(!finished&&c.link?'\n\n'+tracking(c,p.id,market):'')
 modal(p.name,area('draft',t('Borrador editable','Editable draft'),text)+btn('copy',t('Copiar','Copy')))
}
function permissions(){
 const title=heading(L('permissions'),btn('tab',t('Actualizar','Refresh'),'permissions'))
 if(teamMembers?.market!==market)return title+small(t('Consultando permisos…','Loading permissions…'))
 return title+card('<h2>'+t('Acceso a ','Access to ')+E(market)+'</h2>'+
 small(t('Cada empleado entra con su cuenta corporativa. Lectura permite consultar el mercado. Gestión permite editarlo. Los permisos de administración se configuran por separado.','Employees sign in with their work account. Viewers can read this market. Managers can edit it. Administrators are configured separately.'))+
 `<form id="grant"><div class="row">${field('email',t('Correo de Chess.com','Chess.com email'),'','email','required maxlength="254" pattern=".+@chess[.]com" autocomplete="off"')}
 <label>${t('Permiso','Role')}<select name="role">${opts(['viewer','manager','none'],'viewer')}</select></label>${save()}</div></form>`+
 table([t('Empleado','Employee'),t('Permiso','Role'),''],teamMembers.members.sort((a,b)=>a.email.localeCompare(b.email)).map(x=>[
 E(x.email),E(L(x.role)),x.role==='admin'?'':btn('setRole',t('Editar','Edit'),x.email)])))
}
function adviceBody(p,r){
 return `<section class="advice"><div class="kicker">Chess.com · Partnerships · ${month}</div>
 <h2>${E(p.name)}</h2>
 <h3>${t('Qué ha funcionado','What worked')}</h3>
 ${r.lines.map(text=>'<p>'+E(text)+'</p>').join('')}
 ${link(r.best.url,t('Ver publicación destacada','View featured post'))}
 <p><strong>${t('Oportunidad','Opportunity')}</strong> · ${E(r.opportunity)}</p>
 <h3>${E(r.heading)}</h3><ol>${r.ideas.map(idea=>'<li>'+E(idea)+'</li>').join('')}</ol>
 <div class="experiment"><h3>${t('Experimento del próximo mes','Next month’s experiment')}</h3>${E(r.experiment)}</div></section>`
}
function downloadPlan(p){
 const report=advisor(p,state,month,en,true)
 if(!report)return
 const html=`<!doctype html><html lang="${en?'en':'es'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <meta name="referrer" content="no-referrer"><title>${E(p.name)} · ${month}</title>
 <style>body{margin:4vw auto;max-width:760px;padding:22px;font:17px/1.5 system-ui;color:#162f38;overflow-wrap:anywhere}h2{font-size:2em;margin:.2em 0}li{margin:12px 0}.kicker,h3,a{color:#176757}.kicker{font-size:.85em;letter-spacing:.04em}.experiment{background:#edf6f1;border-left:4px solid #297b66;padding:6px 20px 20px;break-inside:avoid}h3{break-after:avoid}</style>
 <body>${adviceBody(p,report)}</body></html>`
 const name=p.name.replace(/[^\p{L}\d_-]+/gu,'-').slice(0,60)
 downloadFile('Chess-'+name+'-'+month+(en?'-EN':'-ES')+'.html',html,'text/html')
}
function trialForm(p,r){
 if(!edit())return ''
 if(p.log.some(e=>e.kind==='recommendation'&&e.day===today))return '<div class="internal">'+badge(t('Recomendación registrada hoy','Recommendation logged today'))+'</div>'
 const trial=plan(p,month,today,0,en)
 return '<div class="card internal"><h3>'+t('Seguimiento interno','Internal follow-up')+'</h3>'+
 (trial?`<label>${t('Qué vas a probar','What to test')}<select id="ideaChoice"><option value="0">${t('Experimento del próximo mes','Next month’s experiment')}</option>${r.ideas.map((s,i)=>`<option value="${i+1}">${i+1}. ${E(s)}</option>`).join('')}</select></label>`+
 small(trial.account+' · '+mediaLabel(trial.format,en)+' · '+t('Mediana de referencia','Baseline median')+' '+N(trial.baseline)+' (n='+trial.n+'). '+
 t('Se medirán las tres primeras publicaciones comparables de los próximos 28 días.','The first three comparable posts in the next 28 days will be measured.')):
 small(t('Para medir un experimento hace falta un mes cerrado, tres publicaciones comparables y una mediana positiva.','Tracking requires a closed month, three comparable posts and a positive median.')))+
 '<div class="pills">'+btn('record',t('Registrar recomendación compartida','Log shared recommendation'),p.id)+'</div>'+
 small(t('Solo registra la acción. No se envía ningún mensaje.','Logs the action only. No message is sent.'))+'</div>'
}
function trialHistory(p){
 const rows=outcomes(p,today)
 if(!rows.length)return ''
 return '<div class="internal card"><h3>'+t('Resultados de los experimentos','Experiment results')+'</h3>'+
 small(t('Comparación descriptiva. Verifica si el creador aplicó la idea antes de interpretar el cambio.','Descriptive comparison. Check whether the creator tried the idea before interpreting the change.'))+
 rows.map(({e,until,posts,score,change,closed})=>'<article><strong>'+E(e.month+' · '+e.account+' · '+mediaLabel(e.format,en))+'</strong> '+
 badge(e.idea?'Idea '+e.idea:t('Experimento','Experiment'))+
 small(e.day+' → '+until+' · '+posts.length+'/3')+
 (score==null?badge(closed?t('Muestra insuficiente','Insufficient sample'):t('En seguimiento','Tracking'),closed):
 '<p>'+N(e.baseline)+' → '+N(score)+' · <strong>'+(change>0?'+':'')+N(change)+'%</strong></p>')+
 (posts.length?details(t('Publicaciones comparadas','Compared posts'),posts.map(x=>'<p>'+link(x.url,x.day+' · '+x.title)+'</p>').join('')):'')+'</article>').join('')+'</div>'
}
