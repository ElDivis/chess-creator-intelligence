// Public observations only. Retain at most five weeks and never write CRM data.
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs'
import {dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {shift} from './domain.js'
import {discover} from './scout.mjs'
import {validEvent} from './contract.js'
const rotation=['PT','FR','DE','IT','PL','TR','IN']
export async function collectDaily(file,day,env,search=discover){
 const market=rotation[new Date(day).getUTCDay()]
 const history=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):[]
 const rows=history.filter(o=>rotation.includes(o.market)&&o.at>=shift(day,-34)&&o.at<=day)
 if(rows.some(o=>o.market===market&&o.at===day))return {market,reused:true}
 if(!env.YOUTUBE_API_KEY)throw Error('Missing API configuration')
 const found=await search(market,day,{YOUTUBE_API_KEY:env.YOUTUBE_API_KEY})
 const records=[]
 for(const row of found){
  if(!row.prospect||row.source!=='YouTube'||!row.posts.length||/chess\s*exc[ea]l[sc]ior/i.test(row.name))continue
  if(!validEvent({type:'snapshot',rows:[row]},day))continue
  const past=rows.filter(o=>o.market===market&&o.id===row.id)
  const base=past.find(o=>o.subs>0&&o.at<=shift(day,-7))
  records.push({...row,market,...(!past.length?{context:'new'}:{}),...(base?{base:base.subs,since:base.at}:{})})
 }
 if(!records.length)throw Error('No usable sample')
 mkdirSync(dirname(file),{recursive:true})
 writeFileSync(file+'.tmp',JSON.stringify([...rows,...records]))
 renameSync(file+'.tmp',file)
 return {market,count:records.length}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const result=await collectDaily('data/team_scout.json',new Date().toISOString().slice(0,10),process.env)
  console.log('International discovery',result.market,result.reused?'existing daily sample':result.count+' unverified candidates')
 }catch{
  console.warn('::warning::International discovery unavailable. Retained any previous captures.')
 }
}
