import {connect} from './private-access.js'
const el=id=>document.getElementById(id)
export function client(){
 let account,initial
 return {
  load:market=>{
   if(initial&&market==='ES'){const cached=initial;initial=null;return cached}
   return account.load(market)
  },
  session:()=>new Promise(resolve=>{
   const input=el('password'),submit=el('enter'),warning=el('warning')
   const en=navigator.language.startsWith('en')
   const t=(a,b)=>en?b:a
   if(en){
    document.documentElement.lang='en'
    document.querySelector('.loginCard h1').textContent='My workspace'
    document.querySelector('.loginCard p').textContent='Daily priorities, creators and campaigns. Sign in with your individual key.'
    document.querySelector('label[for="password"]').textContent='Personal key'
    document.querySelector('.demoLink').textContent='← Back to reports'
    document.querySelector('.backHome').textContent='← Public dashboard'
    document.querySelector('.eyebrow').lastChild.textContent=' Private access'
    submit.textContent='Open workspace'
   }
   el('reveal').onclick=()=>{
    const show=input.type==='password'
    input.type=show?'text':'password'
    el('reveal').setAttribute('aria-pressed',String(show))
    el('reveal').setAttribute('aria-label',show?t('Ocultar clave','Hide key'):t('Mostrar clave','Show key'))
   }
   addEventListener('pagehide',()=>{input.value=''})
   el('login').onsubmit=async e=>{
    e.preventDefault()
    e.stopPropagation()
    if(submit.disabled)return
    submit.disabled=true
    warning.textContent=''
    submit.textContent=t('Abriendo mi panel…','Opening workspace…')
    try{
     const pending=connect(input.value.trim())
     input.value=''
     account=await pending
     initial=await account.load('ES')
     const css=document.createElement('link')
     css.rel='stylesheet'
     css.href='/partnerships/personal/desk.css'
     await new Promise((ok,fail)=>{css.onload=ok;css.onerror=fail;document.head.append(css)})
     document.querySelector('link[href="/partnerships/app.css"]').remove()
     document.body.replaceChildren(el('pilot').content.cloneNode(true))
     resolve(account.session)
    }catch(error){
     warning.textContent=error.status===401?t('Usa tu clave personal. La contraseña compartida solo abre los informes y la demo.','Enter your personal key. The shared password only opens reports and the demo.'):
      t('No se pudo cargar el panel. Vuelve a intentarlo.','Could not load the workspace. Try again.')
     input.focus()
    }finally{
     submit.disabled=false
     submit.textContent=t('Abrir mi panel','Open workspace')
    }
   }
  })
 }
}
