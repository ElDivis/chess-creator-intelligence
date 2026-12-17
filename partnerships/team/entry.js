import {setupLanguage,warning,busy} from '../language.js'
import {requestAccess} from '../access.js'
const el=id=>document.getElementById(id)
const input=el('password'),submit=el('enter')
setupLanguage('demo')
addEventListener('pagehide',()=>{input.value=''})
el('login').onsubmit=async e=>{
 e.preventDefault()
 if(submit.disabled)return
 warning()
 busy('Comprobando…','Checking password…')
 try{
  const {response}=await requestAccess(input,true)
  if(response.status===401){
   warning('Contraseña incorrecta. Vuelve a intentarlo.','Incorrect password. Please try again.')
   input.focus()
   return
  }
  if(!response.ok||response.headers.get('Content-Type')!=='application/json')throw Error()
  const {names}=await response.json()
  if(!Array.isArray(names)||names.length!==9||!names.every(n=>typeof n==='string'))throw Error()
  const {preview}=await import('./preview.js')
  const css=document.createElement('link')
  css.rel='stylesheet'
  css.href='/partnerships/demo/desk.css'
  await new Promise((ok,fail)=>{
    css.onload=ok
    css.onerror=fail
    document.head.append(css)
  })
  document.querySelector('link[href="/partnerships/app.css"]').remove()
  document.body.replaceChildren(el('sample').content.cloneNode(true))
  await preview(names)
 }catch{
  if(!input.isConnected){location.reload();return}
  warning('No se ha podido abrir la prueba. Vuelve a intentarlo.','Could not open the demo. Try again.')
 }finally{
  input.value=''
  busy()
 }
}
