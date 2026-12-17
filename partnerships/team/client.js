export function client(endpoint='/api/partnerships/team',headers={}){
 async function request(body){
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...headers},
   body:JSON.stringify(body),cache:'no-store',redirect:'error'})
  if(!res.ok)throw Object.assign(new Error('HTTP '+res.status),{status:res.status})
  if(body.op==='feed')return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
  return res.json()
 }
 async function load(market){
  const feed=await request({market,op:'feed'}),events=[]
  let more=true
  while(more){
   const page=await request({market,op:'read',revision:events.length})
   events.push(...page.events)
   more=page.more
  }
  return {feed,events,async append(event){
   const r=await request({op:'append',market,revision:events.length,event})
   events.push(r.event)
  }}
 }
 return {load,session:()=>request({op:'session'}),
  permissions:market=>request({op:'permissions',market}),
  grant:(market,email,role,revision)=>request({op:'grant',market,email,role,revision})}
}
