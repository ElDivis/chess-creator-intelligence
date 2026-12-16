// Local demo, no authentication, no persistence. Never include in the Pages bundle.
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {shift} from './domain.js'
import {validEvent} from './contract.js'
import feed from './feed.cjs'
import {generate} from './provision.mjs'
import compose from '../bundle.cjs'
import {randomBytes} from 'node:crypto'
// Synthetic integration harness on loopback only. No account data or service secrets.
const trialCode='CCI2-'+'z'.repeat(43)
const metadata={version:1,salt:'ab'.repeat(16),sha256:'cd'.repeat(32),verifier:'00'.repeat(32),size:1}
const testConfig=generate(trialCode,'ff'.repeat(32),randomBytes(32))
const server=compose(metadata,null,testConfig)
const {default:probe}=await import('data:text/javascript;base64,'+Buffer.from(server).toString('base64'))
const store=new Map()
const fake={TIKTOK_STORE:{
 async put(k,v){store.set(k,v)},async get(k){return Array.isArray(k)?new Map(k.map(x=>[x,store.get(x)])):store.get(k)},
 async list({prefix}){return {keys:[...store.keys()].filter(k=>k.startsWith(prefix)).sort().map(name=>({name})),list_complete:true}}
}}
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
 if(req.method==='GET'&&/^\/partnerships\/personal\/((client|contract|domain|reports|desk|private-access|archive)\.js|desk\.css)?$/.test(req.url)){
  const file='site'+req.url+(req.url.endsWith('/')?'index.html':'')
  if(existsSync(file))return send(200,readFileSync(file),types[file.split('.').at(-1)])
  return send(404)
 }
 if(req.url==='/api/partnerships/personal'&&req.method==='POST'&&req.headers.origin===origin){
  const chunks=[]
  for await(const part of req)chunks.push(part)
  const data=Buffer.concat(chunks)
  const production='https://chess-creator-intelligence.pages.dev'
  const headers={'Content-Type':'application/json','Content-Length':String(data.length),Origin:production,Authorization:req.headers.authorization||''}
  const result=await probe.fetch(new Request(production+req.url,{method:'POST',headers,body:data}),fake)
  if(result.ok&&JSON.parse(data).op==='feed')return send(200,gzipSync(JSON.stringify(sample)),'application/gzip')
  return send(result.status,Buffer.from(await result.arrayBuffer()),result.headers.get('Content-Type'))
 }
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
