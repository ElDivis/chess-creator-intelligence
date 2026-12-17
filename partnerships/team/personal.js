import {setupLanguage,warning,busy} from '../language.js'
import {connect} from './private-access.js'
const el=id=>document.getElementById(id)
export function client(){
 let account,initial
 return {
  learning:en=>account.learning(en),
  inspect:file=>account.inspect(file),
  publish:month=>account.publish(month),
  assign:(id,from,to)=>account.assign(id,from,to),
  load:market=>{
   if(initial&&market==='ES'){const cached=initial;initial=null;return cached}
   return account.load(market)
  },
  session:()=>new Promise(resolve=>{
   const input=el('password'),submit=el('enter')
   setupLanguage('personal')
   addEventListener('pagehide',()=>{input.value=''})
   el('login').onsubmit=async e=>{
    e.preventDefault()
    e.stopPropagation()
    if(submit.disabled)return
    warning()
    busy('Abriendo mi panel…','Opening workspace…')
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
     if(error.status===401)warning('Usa tu clave personal. La contraseña compartida solo abre los informes y la demo.','Enter your personal key. The shared password only opens reports and the demo.')
     else warning('No se pudo cargar el panel. Vuelve a intentarlo.','Could not load the workspace. Try again.')
     input.focus()
    }finally{
     busy()
    }
   }
  })
 }
}
