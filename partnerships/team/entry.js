import {requestAccess} from '../access.js'
const el=id=>document.getElementById(id)
const input=el('password'),submit=el('enter'),warning=el('warning')
el('reveal').onclick=()=>{
 const show=input.type==='password'
 input.type=show?'text':'password'
 el('reveal').setAttribute('aria-pressed',String(show))
 el('reveal').setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña')
}
addEventListener('pagehide',()=>{input.value=''})
el('login').onsubmit=async e=>{
 e.preventDefault()
 if(submit.disabled)return
 submit.disabled=true
 warning.textContent=''
 submit.textContent='Comprobando…'
 try{
  const {response}=await requestAccess(input,true)
  if(response.status===401){
   warning.textContent='Contraseña incorrecta. Vuelve a intentarlo.'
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
  if(!warning.isConnected){location.reload();return}
  warning.textContent='No se ha podido abrir la prueba. Vuelve a intentarlo.'
 }finally{
  input.value=''
  submit.disabled=false
  submit.textContent='Probar el panel'
 }
}
