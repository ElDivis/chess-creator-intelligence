// Only a deliberately chosen UI language may be remembered. Never serialize the workspace.
const preference='cci.partnerships.language'
const valid=lang=>lang==='en'||lang==='es'
function initial(){
 const requested=new URLSearchParams(location.search).get('lang')?.toLowerCase()
 if(valid(requested))return requested
 try{
  const saved=localStorage.getItem(preference)
  if(valid(saved))return saved
 }catch{/* A blocked preference store must never prevent access. */}
 return /^es\b/i.test(navigator.language||'es')?'es':'en'
}
export let english=initial()==='en'
export const t=(es,en)=>english?en:es
export const reportsURL=()=>'/partnerships/?lang='+t('es','en')
const $=id=>document.getElementById(id)
const find=selector=>document.querySelector(selector)
let message=[],pending=[],screen
const labels={
 reports:[['Partnerships','Partnerships'],['Informes de creadores y tendencias de Sideqik.','Creator reports and trends from Sideqik.'],['Ver informes','View reports']],
 demo:[['Demo del equipo','Team demo'],['Prueba el CRM y las campañas con datos ficticios. Los cambios se borran al recargar.','Try the CRM and campaigns with sample data. Changes reset on reload.'],['Probar el panel','Try the demo']],
 personal:[['Mi panel','My workspace'],['Prioridades, creadores y campañas. Usa tu clave personal para entrar.','Daily priorities, creators and campaigns. Sign in with your personal key.'],['Abrir mi panel','Open workspace']]
}
export function warning(...copy){
 message=copy
 if($('warning'))$('warning').textContent=t(...copy)||''
}
export function busy(...copy){
 pending=copy
 if(!$('enter'))return
 $('enter').disabled=!!copy.length
 $('enter').querySelector('span').textContent=t(...(copy.length?copy:labels[screen][2]))
}
function revealLabel(){
 const shown=$('password').type==='text'
 $('reveal').setAttribute('aria-pressed',String(shown))
 $('reveal').setAttribute('aria-label',screen==='personal'?
  (shown?t('Ocultar clave','Hide key'):t('Mostrar clave','Show key')):
  (shown?t('Ocultar contraseña','Hide password'):t('Mostrar contraseña','Show password')))
}
function translate(){
 const lang=t('es','en')
 document.documentElement.lang=lang
 document.documentElement.dataset.ui=lang
 for(const block of document.querySelectorAll('.locale')){
  block.setAttribute('aria-label',t('Idioma de la interfaz','Interface language'))
  for(const button of block.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.lang===lang))
 }
 if(!$('gate'))return
 const [title,subtitle]=labels[screen]
 document.title=(screen==='reports'?'':t(...title)+' · ')+'Partnerships · Chess Creator Intelligence'
 $('accessTitle').textContent=t('Acceso privado','Private access')
 find('.loginCard h1').textContent=t(...title)
 find('.loginCard p').textContent=t(...subtitle)
 find('label[for="password"]').textContent=screen==='personal'?t('Clave personal','Personal key'):t('Contraseña del equipo','Team password')
 find('.backHome').textContent=t('← Volver al panel público','← Back to the public dashboard')
 for(const [selector,head,detail] of [
  ['.ownerLink',t('Mi panel','My workspace'),t('Acciones diarias, creadores y campañas','Daily actions, creators and campaigns')],
  ['.teamLink',t('Panel del equipo','Team workspace'),t('Acceso corporativo','Company sign-in')]
 ]){
  const link=find(selector)
  if(!link)continue
  link.querySelector('span').firstChild.textContent=head
  link.querySelector('small').textContent=detail
 }
 find('.demoLink').textContent=screen==='reports'?t('Probar con datos ficticios →','Try the demo with sample data →'):t('← Volver a los informes','← Back to reports')
 for(const link of document.querySelectorAll('#gate a[href^="/partnerships/"]'))link.href=link.pathname+'?lang='+lang
 revealLabel()
 busy(...pending)
 warning(...message)
}
export function setupLanguage(kind,onChange=()=>{}){
 screen=kind
 function choose(lang){
  if(!valid(lang))return
  const changed=english!==(lang==='en')
  english=lang==='en'
  try{localStorage.setItem(preference,lang)}catch{}
  try{history.replaceState(null,'',location.pathname+'?lang='+lang+location.hash)}catch{}
  translate()
  if(changed)onChange()
 }
 for(const block of document.querySelectorAll('.locale')){
  for(const [lang,name] of [['es','Español'],['en','English']]){
   const button=document.createElement('button')
   button.type='button'
   button.lang=lang
   button.textContent=lang.toUpperCase()
   button.setAttribute('aria-label',name)
   button.title=name
   button.onclick=()=>choose(lang)
   block.append(button)
  }
 }
 $('reveal').onclick=()=>{
  const input=$('password')
  input.type=input.type==='password'?'text':'password'
  revealLabel()
 }
 translate()
}
