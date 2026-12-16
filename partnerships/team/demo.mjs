// Local demo, no authentication, no persistence. Never include in the Pages bundle.
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {shift} from './domain.js'
import {validEvent} from './contract.js'
import feed from './feed.cjs'
const now=new Date().toISOString().slice(0,10)
const history={ES:[],EN:[]}
const port=Number(process.env.PORT||4173),origin='http://127.0.0.1:'+port
const sample=Array.from({length:9},(_,i)=>({
 id:'test:'+i,name:'Demo '+(i+1),at:now,source:'Sideqik',prospect:i===8,
 posts:Array.from({length:45},(_,j)=>({account:'test'+i,net:'instagram',format:'Reel',
 day:shift(now,-j),title:'Demo #chess '+j,url:'https://example.org/'+i+'/'+j,
 views:j===0?(10+i)*100:100,interactions:10}))
}))
const types={js:'text/javascript',html:'text/html',css:'text/css'}
createServer(async(req,res)=>{
 function send(code,body='',type='application/json'){
  res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'})
  res.end(body)
 }
 if(req.headers.host!=='127.0.0.1:'+port)return send(403)
 if(req.url==='/favicon.ico')return send(204)
 if(req.method==='GET'&&/^\/partnerships\/((app|model|access)\.js|app\.css|demo\/((entry|preview)\.js|desk\.css)?)?$/.test(req.url)){
  const file='site'+req.url+(req.url.endsWith('/')?'index.html':'')
  if(existsSync(file))return send(200,readFileSync(file),types[file.split('.').at(-1)])
  return send(404)
 }
 if(req.url==='/api/partnerships/open'){
  if(req.headers['x-workspace-demo']==='1'){
   const chunks=[]
   for await(const part of req)chunks.push(part)
   const {pbkdf2Sync}=await import('node:crypto')
   const salt=JSON.parse(readFileSync('sealed/manifest.json')).salt
   const expected=pbkdf2Sync('only-local-fake-data',Buffer.from(salt,'hex'),600000,64,'sha256')
   if(Buffer.concat(chunks).equals(expected.subarray(0,32)))
    return send(200,JSON.stringify({names:['Aurora','Bruno','Celia','Dani','Elo','Fran','Gala','Hugo','Inés']}))
  }
  return send(401)
 }
 if(req.url==='/'){res.writeHead(302,{location:'/partnerships/team/'});return res.end()}
 if(req.url==='/api/partnerships/team'&&req.method==='POST'&&req.headers.origin===origin){
  const chunks=[]
  for await(const part of req)chunks.push(part)
  try{
   const {op,market,event,revision}=JSON.parse(Buffer.concat(chunks))
   const events=history[market]
   if(op==='session')return send(200,JSON.stringify({email:'DEMO',markets:['ES','EN'],roles:{ES:'manager',EN:'viewer'}}))
   if(op==='feed')return send(200,gzipSync(JSON.stringify(market==='ES'?sample:feed.collect('EN'))),'application/gzip')
   if(op==='read')return send(200,JSON.stringify({events:events.slice(revision),more:false}))
   if(market!=='ES')return send(403)
   if(events.length!==revision)return send(409)
   if(!validEvent(event,now))return send(422)
   events.push({...event,actor:'DEMO'})
   return send(200,JSON.stringify({event:events.at(-1)}))
  }catch{return send(400)}
 }
 if(req.url==='/partnerships/team/')req.url+='index.html'
 if(!/^\/partnerships\/team\/(index\.html|desk\.css|(desk|contract|domain|reports|client)\.js)$/.test(req.url))return send(404)
 const file=req.url.slice(1)
 send(200,readFileSync(file),types[file.split('.').at(-1)])
}).listen(port,'127.0.0.1',()=>console.log(origin+'/partnerships/team/'))
