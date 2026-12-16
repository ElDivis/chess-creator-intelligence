// Retrospective search only. Never calls the Worker or assigns campaign results.
import {collect} from './feed.cjs'
import {project,recommend,matches} from './domain.js'
for(const market of ['ES','EN']){
 const rows=collect(market)
 const campaign={type:'campaign',name:'Review',cid:'test:1',goal:'reach',nets:['youtube'],
  start:'2026-11-24',end:'2026-11-30',terms:'mundial,world chess championship,gukesh,sindarov'}
 const state=project(rows,[campaign],'2026-12-16')
 const c=state.campaigns.get(campaign.cid)
 const results=recommend(c,state).map(({p})=>matches({campaign:c,reviews:new Map()},p))
 console.log(market,{eligible:results.length,channelsWithHits:results.filter(a=>a.length).length,
  urlsForReview:new Set(results.flat().map(x=>x.url)).size})
}
