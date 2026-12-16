// Downloadable build for review. Offline and ephemeral, with entirely fictitious data.
import {readFileSync as read, writeFileSync, mkdirSync} from 'node:fs'
const source=name=>read(new URL(name,import.meta.url),'utf8')
const script=name=>source(name+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')
const demo=`
const api=(()=>{
 const now=new Date().toISOString().slice(0,10)
 const history={ES:[],EN:[]}
 const names=['Aurora','Bruno','Celia','Dani','Elo','Fran','Gala','Hugo','Inés']
 const feed=names.map((name,i)=>({
  id:'test:'+i,name,at:now,source:'Sideqik',prospect:i===8,
  posts:Array.from({length:62},(_,j)=>({account:'test'+i,net:i===5?'twitch':'instagram',format:i===5?'live':'Reel',
    day:shift(now,-j),title:'Demo #chess '+j,url:'https://example.org/'+i+'/'+j,
    views:i===5?null:j===0&&i<3?(10+i)*100:100,avg:i===5?70:null,interactions:10}))
 }))
 const campaign={type:'campaign',cid:'campaign:demo',name:'Demo · Open',goal:'reach',nets:['instagram'],
  terms:'#chess',link:'https://example.org/open',start:shift(now,-5),end:shift(now,1)}
 history.ES.push(campaign,{type:'member',stage:'accepted',id:'test:4',day:shift(now,-4),cid:campaign.cid},
  {type:'profile',id:'test:3',aliases:[],name:'Dani',owner:'Demo',next:now,interests:'Blitz',action:'ChessTV'},
  {type:'log',kind:'chessTV',id:'test:3',actor:'Demo',day:shift(now,-30),note:'Blitz'})
 return {session:async()=>({email:'DEMO',markets:['ES','EN'],roles:{ES:'manager',EN:'viewer'}}),
  load:async market=>({feed,events:history[market],append:async e=>{
   if(market!=='ES'||!validEvent(e,now))throw Error('Demo')
   history[market].push({...e,actor:'DEMO'})
  }})}
})()
`
const js=['contract','domain','reports','desk'].map(script).join('\n')
 .replace('const api=client(),data=new Map()',demo+'\nconst data=new Map()')
 .replaceAll("user?.personal?'/partnerships/':'/cdn-cgi/access/logout'","'/cdn-cgi/access/logout'")
 .replaceAll("user.personal?'/partnerships/':'/cdn-cgi/access/logout'","'/cdn-cgi/access/logout'")
 .replace('href="${\'/cdn-cgi/access/logout\'}"','href="/cdn-cgi/access/logout"')
 .replace("location.replace('/cdn-cgi/access/logout')","location.reload()")
 .replaceAll('/cdn-cgi/access/logout','#')
 .replace('<a href="#">','<a href="" target="_self">')
const html=source('index.html')
 .replace(/<link rel="stylesheet".*>/,'<style>'+source('desk.css')+'</style>')
 .replace(/<script type="module".*<\/script>/,'')
 .replaceAll('href="https://chess-creator-intelligence.pages.dev/partnerships/"','href=""')
 .replace('<header>', '<div class="card">DEMO · Datos ficticios. Los cambios se borran al recargar. No introduzcas datos reales. / Fictional data. Changes reset on reload. Do not enter real information.</div><header>')
 .replace('</body>',()=>'<script type="module">'+js+'</script></body>')
if(process.argv.includes('--web')){
 const dir='site/partnerships/demo/'
 mkdirSync(dir,{recursive:true})
 const login=read('site/partnerships/index.html','utf8').split('<div id="space"')[0]
  .replace('/partnerships/app.js','/partnerships/demo/entry.js')
  .replace('<title>Partnerships','<title>Demo · Partnerships')
  .replace('<h1>Partnerships</h1>','<h1>Demo del equipo</h1>')
  .replace('Informes de creadores y tendencias de Sideqik.','Prueba el CRM y las campañas con datos ficticios. Los cambios se borran al recargar.')
  .replace('Ver informes','Probar el panel')
  .replace(/<a class="teamLink".*<\/a>/,'')
  .replace(/<a class="demoLink".*<\/a>/,'<a class="demoLink" href="/partnerships/">← Volver a los informes</a>')
 const shell=source('index.html').split('<body>')[1].split('</body>')[0]
  .replace('<header>','<aside class="sampleNotice"><strong>DEMO</strong> · Datos ficticios. No introduzcas datos reales. Los cambios se borran al salir. <span lang="en">Fictional data only. Changes reset on exit.</span></aside><header>')
 const script=js.replace(/const names=\[.*?\]/,'const names=participants')
  .replace('name:\'Dani\'','name:names[3]')
  .replaceAll('href="" target="_self"','href="/partnerships/"')
  .replace('location.reload()','location.replace("/partnerships/")')
 if(!script.includes('const names=participants')||!script.includes('const api=(()=>')||
    /fetch\s*\(|\/api\/partnerships|localStorage|sessionStorage|indexedDB|client\(\)/.test(script))throw Error('Preview must be isolated')
 writeFileSync(dir+'index.html',login+'<template id="sample">'+shell+'</template></body></html>\n')
 writeFileSync(dir+'entry.js',source('entry.js'))
 writeFileSync(dir+'preview.js','export async function preview(participants){\n'+script+'\n}\n')
 writeFileSync(dir+'desk.css',source('desk.css')+'\n.sampleNotice{padding:10px 4%;text-align:center;background:#fff2c9;color:#533a0e;font-size:13px}.sampleNotice span{display:inline-block;margin-left:6px}\n')
}else writeFileSync('Partnerships-Demo.html',html)
