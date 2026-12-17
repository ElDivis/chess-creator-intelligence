import {mediaLabel,median,days,previous,live,value,comparable,fmt,funnel,priorities,scouting,shift} from './domain.js'
const measured=(p,month)=>p.posts.filter(x=>x.day.startsWith(month)&&value(x)!=null)
function groups(posts){
 const map=new Map()
 for(const x of posts){
  const k=comparable(x)
  if(!map.has(k))map.set(k,[])
  map.get(k).push(x)
 }
 return [...map.values()].sort((a,b)=>b.length-a.length)
}
export function advisor(p,state,month,en=false,structured=false){
 const t=(a,b)=>en?b:a,n=x=>fmt(x,en)
 const posts=measured(p,month),before=measured(p,previous(month))
 const formats=groups(posts)
 if(!formats.length)return null
 const top=items=>items.reduce((a,b)=>value(a)>value(b)?a:b)
 const lines=[],main=formats[0],best=top(main),base=median(main.map(value))
 const label=x=>x.net+' · '+mediaLabel(x.format,en)
 for(const a of formats){
  const winner=top(a)
  const prior=before.filter(x=>comparable(x)===comparable(winner))
  const med=median(a.map(value)),old=median(prior.map(value))
  lines.push(label(winner)+' · '+t('Mejor','Best')+' “'+winner.title+'” · '+n(value(winner))+
   (live(winner)?t(' espectadores medios',' average viewers'):t(' vistas',' views'))+
   ' · '+t('mediana','median')+' '+n(med)+' (n='+a.length+')')
  if(a.length>=3&&prior.length>=3&&old>0)lines.push((med<old?t('Retroceso','Decline'):t('Evolución','Change'))+' '+n(100*(med/old-1))+'% · '+previous(month)+' → '+month)
 }
 const peers=[]
 for(const other of state.people.values()){
  if(other===p||other.prospect)continue
  for(const sample of groups(measured(other,month))){
   const x=top(sample),m=median(sample.map(value))
   if(sample.length<3||x.net!==best.net||x.format!==best.format||!base||m<base/2||m>base*2)continue
   peers.push({x,m})
  }
 }
 const peer=peers.sort((a,b)=>value(b.x)/b.m-value(a.x)/a.m)[0]
 const theme=best.title||label(best)
 lines.push(t('Repite el enfoque de ','Repeat the approach of ')+theme+'.')
 lines.push(peer?t('En una cuenta comparable destaca ','A comparable account stands out with ')+peer.x.title+' ('+n(value(peer.x)/peer.m)+'×).':
  t('Sin una cuenta de referencia comparable.','No comparable account available.'))
 const opportunity=posts.some(live)&&!posts.some(x=>!live(x))?t('Recorta una decisión crítica de tu directo.','Clip a turning point from your stream.'):
  t('Invita a tu audiencia a elegir la continuación.','Let your audience choose the continuation.')
 const custom=p.observations.find(o=>o.month===month&&o.idea)?.idea?.[+en]
 const compact=s=>String(s||'').replace(/\s+/g,' ').slice(0,85)
 const anchor='“'+compact(theme)+'”'
 const runner=main.filter(x=>x!==best&&x.title&&x.title!==best.title).sort((a,b)=>value(b)-value(a))[0]
 const ideas=[
  custom||t('Cuenta la misma posición desde el otro lado del tablero en una continuación de ','Switch to the opposing side of the board in a follow-up to ')+anchor+'.',
  (live(best)?t('Abre el siguiente directo con una votación sobre ','Start the next stream with a vote on '):t('Abre un vídeo con una pregunta de cinco segundos sobre ','Open a video with a five-second question about '))+anchor+'.',
  runner?t('Compara dos decisiones de ','Compare two decisions from ')+anchor+t(' y “',' and “')+compact(runner.title)+t('”. Pide que elijan la más difícil.','”. Ask which was harder.'):
    t('Recrea la decisión más difícil de ','Recreate the toughest decision from ')+anchor+t(' con diez segundos de reloj.',' with ten seconds on the clock.'),
  peer&&peer.x.title?t('Prueba el formato de “','Test the format of “')+compact(peer.x.title)+t('” con una partida de tu comunidad.','” with a game from your community.'):
    t('Pide a tus seguidores una partida que recuerde a ','Ask for a viewer game reminiscent of ')+anchor+'.',
  t('Cierra la serie con una alternativa propuesta en los comentarios de ','Close the series with an alternative suggested in the comments on ')+anchor+'.']
 const experiment=(live(best)?t('Abre tres directos con una votación.','Start three streams with a poll.'):
   t('Empieza tres vídeos con la posición final.','Start three videos with the final position.'))+
  (main.length>=3&&base>0?t(' Compara la mediana del mismo formato con ',' Compare the same format’s median with ')+n(base)+'.':
  t(' Reúne al menos tres publicaciones comparables antes de medir el cambio.','Collect at least three comparable posts before measuring change.'))
 const heading=t('Cinco ideas para ','Five ideas for ')+label(best)
 if(structured)return {lines,opportunity,heading,ideas,experiment,best,base,count:main.length,theme}
 lines.push(t('Oportunidad','Opportunity')+' · '+opportunity,'',heading+' · '+theme,
  ...ideas.map((s,i)=>(i+1)+'. '+s),
  '',t('Experimento del próximo mes','Next month’s experiment')+' · '+
  experiment)
 return lines.join('\n')
}
// Symmetric, non-overlapping publication windows. Never treat missing data as zero.
function windows(p,day,net,format){
 const packets=groups(p.posts.filter(x=>value(x)!=null&&days(x.day,day)>=-28&&days(x.day,day)<28&&
  (!net||x.net===net&&x.format===format)))
 for(const sample of packets){
  const left=sample.filter(x=>x.day<day),right=sample.filter(x=>x.day>=day)
  const base=median(left.map(value)),after=median(right.map(value))
  if(left.length>=3&&right.length>=3&&base>0)return {net:sample[0].net,format:sample[0].format,base,after,
    change:100*(after/base-1),n:left.length+' / '+right.length}
 }
}
export function impact(state,month){
 const results=[]
 for(const p of state.people.values())for(const e of p.log){
  if(!e.day.startsWith(month)||!['joined','recommendation','chessTV','event','bot','collaboration','reactivation'].includes(e.kind))continue
  const w=days(state.today,e.day)>=28&&windows(p,e.day)
  const peers=[]
  if(w)for(const other of state.people.values()){
   if(other===p||other.prospect||other.log.some(l=>Math.abs(days(e.day,l.day))<=28))continue
   const ref=windows(other,e.day,w.net,w.format)
   if(ref&&ref.base>=w.base/2&&ref.base<=2*w.base)peers.push(ref.change)
  }
  const control=peers.length>=3?median(peers):null
  const counters=p.observations.filter(o=>o.source==='YouTube'&&o.subs!=null)
  const base=counters.filter(o=>days(e.day,o.at)>=0&&days(e.day,o.at)<=7).at(-1)
  const after=base&&counters.find(o=>o.id===base.id&&days(o.at,e.day)>=28&&days(o.at,e.day)<=35)
  const subs=base?.subs>0&&after?100*(after.subs/base.subs-1):null
  results.push({p,e,w,subs,peers:peers.length,control,delta:control==null?null:w.change-control})
 }
 return results
}
export function summary(state,month,en=false){
 const t=(a,b)=>en?b:a,n=x=>fmt(x,en)
 const people=[...state.people.values()]
 const contacts=people.filter(p=>p.log.some(x=>x.day.startsWith(month)&&['contact','conversation','proposal','recommendation'].includes(x.kind)))
 const results=impact(state,month)
 const back=new Set(results.filter(({p,e})=>e.kind==='reactivation'&&p.posts.some(x=>x.day>=e.day&&days(x.day,e.day)<28)&&
   p.posts.some(x=>days(e.day,x.day)>21)&&!p.posts.some(x=>days(e.day,x.day)>0&&days(e.day,x.day)<=21)).map(x=>x.p.id))
 const kindLabel={joined:t('Alta','Joined'),recommendation:t('Recomendación','Recommendation'),reactivation:t('Reactivación','Reactivation'),event:t('Evento','Event'),collaboration:t('Colaboración','Collaboration')}
 const lines=[month+' · '+contacts.length+' '+t('creadores contactados','creators contacted')+' · '+back.size+' '+t('reactivaciones observadas','observed reactivations')]
 for(const kind of new Set(results.map(r=>r.e.kind))){
  const subset=results.filter(r=>r.e.kind===kind),measured=subset.filter(r=>r.w),adjusted=measured.filter(r=>r.delta!=null)
  lines.push((kindLabel[kind]||kind)+' · '+measured.length+'/'+subset.length+' '+t('comparables','comparable')+
   ' · '+n(median(measured.map(r=>r.w.change)))+'% · '+t('ajustado','adjusted')+' '+n(median(adjusted.map(r=>r.delta)))+' pp (n='+adjusted.length+')')
 }
 const joined=results.filter(r=>r.e.kind==='joined'&&r.subs!=null)
 if(joined.length)lines.push(t('Suscriptores tras el alta','Subscribers after joining')+' · '+n(median(joined.map(r=>r.subs)))+'% (n='+joined.length+')')
 const leads=scouting(state,en).filter(r=>r.reasons.length&&days(state.today,r.p.latest.at)<=14)
 const unowned=people.filter(p=>!p.prospect&&!p.owner&&p.latest&&days(state.today,p.latest.at)<=14)
 lines.push(t('Ahora mismo','Currently')+' · '+leads.length+t(' candidatos para revisar',' leads for review')+' · '+unowned.length+t(' cuentas recientes sin responsable',' recent unassigned accounts'))
 for(const c of state.campaigns.values()){
  if(c.start.slice(0,7)>month||c.end.slice(0,7)<month)continue
  const f=funnel(c)
  lines.push(c.name+' · '+f.published+'/'+f.selected+' '+t('publicaron','published')+' · '+f.contacted+t(' envíos',' sent')+' · '+f.received+t(' recepciones',' received')+' · '+f.pending+t(' pendientes',' pending')+' · '+n(f.views)+' '+t('vistas verificadas','verified views')+' · '+n(f.conversions)+' '+t('conversiones','conversions'))
 }
 lines.push(t('Campañas a fecha de consulta. Comparaciones descriptivas de medianas, sin atribución causal.','Campaigns as of query date. Descriptive median comparisons, no causal attribution.'))
 return lines.join('\n')
}
export function digest(state,frequency,en=false){
 const t=(a,b)=>en?b:a
 if(frequency==='monthly')return summary(state,previous(state.today.slice(0,7)),en)
 const queue=priorities(state,en)
 const lines=[]
 if(frequency==='weekly'){
  const rising=[...state.people.values()].filter(p=>p.growth>0&&days(state.today,p.period[1])<=7).sort((a,b)=>b.growth-a.growth)
  for(const p of rising.slice(0,3))lines.push(p.name+' · +'+fmt(p.growth,en)+'% · '+p.period.join(' → ')+t(' · Revisar crecimiento',' · Review growth'))
  for(const {p,reasons} of scouting(state,en).filter(s=>s.reasons.length).slice(0,3))
   lines.push(p.name+' · '+reasons.join(' · ')+t(' · Verificar afinidad',' · Verify fit'))
  for(const c of state.campaigns.values())if(c.end>=shift(state.today,-7)){
   const f=funnel(c)
   lines.push(c.name+' · '+f.published+'/'+f.selected+' · '+f.pending+t(' por publicar · Revisar compromisos',' pending · Check commitments'))
  }
 }
 if(frequency==='alert')for(const s of scouting(state,en)){
  if(s.p.latest.at===state.today&&s.p.growth>=50&&s.p.subs<50000)lines.push(s.p.name+' · +'+fmt(s.p.growth,en)+'% · '+s.p.period.join(' → ')+t(' · Validar talento emergente',' · Review emerging talent'))
 }
 const selected=frequency==='alert'?queue.filter(a=>a.score>=100&&(a.code==='viral'||a.code==='growth'||a.code==='campaign')):queue.slice(0,5)
 for(const a of selected){
  // The interactive preview and the machine digest use the same safe wording.
  const action=a.code==='due'?t('Revisar el seguimiento en el CRM','Review the follow-up in the CRM'):a.action
  lines.push([a.p.name,a.reason,a.evidence,action,a.url].filter(Boolean).join(' · '))
 }
 return lines.join('\n')
}
// The proposed test uses one account and format. Keep the original benchmark fixed.
export function plan(p,month,today,idea=0,en=false){
 const sample=groups(measured(p,month))[0]
 if(!sample||sample.length<3||median(sample.map(value))<=0||month>=today.slice(0,7))return null
 const {net,account,format}=sample[0]
 return {type:'trial',id:p.id,day:today,month,net,account,format,idea,lang:en?'en':'es',
  baseline:median(sample.map(value)),n:sample.length}
}
export function outcomes(p,today){
 return p.log.filter(e=>e.type==='trial').map(e=>{
  const until=shift(e.day,28)
  const posts=p.posts.filter(x=>x.day>e.day&&x.day<=until&&x.day<=today&&comparable(x)===comparable(e)&&value(x)!=null)
   .sort((a,b)=>a.day.localeCompare(b.day)).slice(0,3)
  const score=posts.length===3?median(posts.map(value)):null
  return {e,until,posts,score,change:score==null?null:100*(score/e.baseline-1),closed:today>until||score!=null}
 })
}
