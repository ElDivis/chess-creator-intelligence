// Public API evidence only. A keyword hit is a lead, never identity verification.
import {shift} from './domain.js'
const queries={ES:'ajedrez',EN:'chess',PT:'xadrez',FR:'échecs',DE:'Schach',TR:'satranç',IT:'scacchi',PL:'szachy',IN:'chess India'}
async function json(url,headers={}){
 const res=await fetch(url,{headers,signal:AbortSignal.timeout(20000),redirect:'error'})
 if(!res.ok)throw Error('Discovery HTTP '+res.status)
 return res.json()
}
export async function discover(market,today,env){
 const lang=env.SCOUT_LANGUAGE||(market==='IN'?'en':market.toLowerCase())
 const term=env.SCOUT_TERM||queries[market]
 const rows=[]
 if(env.YOUTUBE_API_KEY&&term){
  const yt=async (path,params)=>(await json('https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams(params),
   {'X-Goog-Api-Key':env.YOUTUBE_API_KEY})).items
  const hits=await yt('search',{part:'snippet',type:'video',order:'date',maxResults:40,q:term,relevanceLanguage:lang,
   publishedAfter:shift(today,-7)+'T00:00:00Z'})
  const channelIds=[...new Set(hits.map(h=>h.snippet.channelId))]
  if(channelIds.length){
   const channels=await yt('channels',{part:'snippet,statistics',id:channelIds.join(','),maxResults:50})
   const videos=await yt('videos',{part:'snippet,statistics',id:hits.map(h=>h.id.videoId).join(','),maxResults:50})
   for(const c of channels){
    const posts=videos.filter(x=>x.snippet.channelId===c.id&&x.snippet.publishedAt.slice(0,10)<=today).map(x=>({
     account:c.id,day:x.snippet.publishedAt.slice(0,10),title:x.snippet.title,url:'https://www.youtube.com/watch?v='+x.id,
     net:'youtube',format:'video',views:x.statistics.viewCount==null?null:Number(x.statistics.viewCount),
     interactions:x.statistics.likeCount!=null&&x.statistics.commentCount!=null?Number(x.statistics.likeCount)+Number(x.statistics.commentCount):null
    }))
    if(!posts.length)continue
    rows.push({id:'yt:'+c.id,name:c.snippet.title,at:today,source:'YouTube',prospect:true,
     subs:c.statistics.hiddenSubscriberCount||!c.statistics.subscriberCount?null:Number(c.statistics.subscriberCount),posts})
   }
  }
 }
 if(env.TWITCH_CLIENT_ID&&env.TWITCH_ACCESS_TOKEN){
  const helix=async (path,params)=>(await json('https://api.twitch.tv/helix/'+path+'?'+new URLSearchParams(params),
   {'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+env.TWITCH_ACCESS_TOKEN})).data
  const game=(await helix('games',{name:'Chess'}))[0]
  if(game){
   const streams=await helix('streams',{game_id:game.id,language:lang,first:'20'})
   for(const s of streams){
    const history=await helix('videos',{user_id:s.user_id,type:'archive',first:'10'})
    const crossover=history.length>=3&&!history.slice(1).some(x=>/chess|ajedrez|xadrez|schach|échecs|scacchi|satranç|szachy/i.test(x.title))
    rows.push({id:'twitch:'+s.user_id,name:s.user_name,at:today,source:'Twitch',prospect:true,
     context:crossover?'crossover':'',posts:[{account:s.user_id,net:'twitch',format:'live',title:s.title,
      url:'https://www.twitch.tv/'+s.user_login,day:s.started_at.slice(0,10),startedAt:Math.floor(Date.parse(s.started_at)/1000)}]})
   }
  }
 }
 return rows
}
