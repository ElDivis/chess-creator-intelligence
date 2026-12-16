// Downloadable build for review. Offline and ephemeral, with entirely fictitious data.
import {readFileSync as read, writeFileSync} from 'node:fs'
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
 .replace("location.replace('/cdn-cgi/access/logout')","location.reload()")
 .replaceAll('/cdn-cgi/access/logout','#')
 .replace('<a href="#">','<a href="" target="_self">')
const html=source('index.html')
 .replace(/<link rel="stylesheet".*>/,'<style>'+source('desk.css')+'</style>')
 .replace(/<script type="module".*<\/script>/,'')
 .replaceAll('href="https://chess-creator-intelligence.pages.dev/partnerships/"','href=""')
 .replace('<header>', '<div class="card">DEMO · Datos ficticios. Los cambios se borran al recargar. No introduzcas datos reales. / Fictional data. Changes reset on reload. Do not enter real information.</div><header>')
 .replace('</body>',()=>'<script type="module">'+js+'</script></body>')
writeFileSync('Partnerships-Demo.html',html)
