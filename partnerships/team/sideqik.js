// Read Sideqik Campaign Dashboard exports on the owner's device. Read cell values only.
const decode=new TextDecoder('utf-8',{fatal:true})
const check=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code})}
const fold=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const titleOf=p=>p[12]||''
async function unzip(file){
 check(file.size<=32*1024*1024,'size');
 const bytes=new Uint8Array(await file.arrayBuffer()),d=new DataView(bytes.buffer),u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true);
 let e=bytes.length-22;while(e>=0&&e>bytes.length-66000&&l(e)!==0x06054b50)e--;
 check(e>=0&&l(e)===0x06054b50,'xlsx');
 let p=l(e+16),index=new Map();
 for(let j=0;j<u(e+10);j++){check(l(p)===0x02014b50,'xlsx');const name=decode.decode(bytes.subarray(p+46,p+46+u(p+28)));index.set(name,p);p+=46+u(p+28)+u(p+30)+u(p+32)}
 return async name=>{const i=index.get(name);if(i==null)return '';let o=l(i+42),start=o+30+u(o+26)+u(o+28),buf=bytes.subarray(start,start+l(i+20));check(l(i+24)<150000000&&[8,0].includes(u(i+10)),'xlsx');if(u(i+10)===0){check(buf.length===l(i+24),'size');return decode.decode(buf)}
 const reader=new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),dec=new TextDecoder();let size=0,out='';while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;check(size<=l(i+24),'xlsx');out+=dec.decode(value,{stream:true})}check(size===l(i+24),'xlsx');return out+dec.decode()}
}
const unxml=s=>s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,k)=>k[0]==='#'?String.fromCodePoint(k[1]==='x'?parseInt(k.slice(2),16):+k.slice(1)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[k]);
function txt(s){return [...s.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>unxml(m[1])).join('')}
function rows(xml,shared,cb){
 for(const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){
 let a={};for(const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!c[2])continue;let key=c[1].match(/\br="([A-Z]+)\d+"/)?.[1],v=c[2].match(/<v>(.*?)<\/v>/)?.[1];if(key)a[key]=c[1].includes('t="s"')?shared[+v]:v==null?txt(c[2]):unxml(v)}
 if(Object.keys(a).length)cb(a)
 }}

// Same nine topics and v8 chess filter as pack.cjs.
const topics=[
 ['Aperturas','Openings',/\b(apertur\w*|openings?|ataque trompowsky|gambit\w*|defensa siciliana|sicilian\w*|ruy lopez|najdorf|caro.kann|london system|sistema londres|kings indian|ouverture|eröffnung|abertura\w*|rossolimo|a[cç]ilis)\b/],
 ['Finales de partida','Endgames',/\b(endgames?|final de (peones|torres|alfiles|damas|caballos)|finales de ajedrez|pawn ending|opposition|final de peoes|finale de tours|endspiel\w*)\b/],
 ['Táctica y retos','Puzzles and tactics',/\b(puzzles?|mat(e|es) (en|in|em) [1-9]|jaque mate|checkmate\w*|tactica\w*|tactics?|sacrific\w*|brillian\w*|brillante\w*|find the move|encuentra la jugada|zugzwang|xadrez tatico|ajedrezproblemas|x[eé]que.mate|fork|blunder\w*|chesspuzzle\w*)\b/],
 ['Torneos y actualidad','Events and news',/\b(mundial\w*|campeonat\w*|world chess|world champ\w*|championship|tata steel|candidatos|candidates|fide|olympiad|olimpiada|olimpiadas|olympiades|titled tuesday|freestyle|grand chess tour|torneo\w*|tournament\w*|tournoi\w*|torneio|turnuva\w*|bundesliga)\b/],
 ['Figuras del ajedrez','Chess players',/\b(carlsen|magnuscarlsen|gukesh\w*|sindarov|faustino oro|faustioro|hikaru|nakamura|praggnanandhaa|gothamchess|botez|rey enigma|kramnik|kasparov|karpov|capablanca|fischer|tal memorial|firouzja|nepomniachtchi|caruana|alireza|ding liren|polgar|pepe cuenca|leontxo|abd(usattorov|usatorov))\b/],
 ['Rápidas y blitz','Speed chess',/\b(blitz|bullet|hyperbullet|ultrabullet|rapid chess|speedchess|bala|relampago|flagging)\b/],
 ['Aprendizaje y nivel','Learning and rating',/\b(elo|rating|principiante\w*|beginners?|errores|mistakes|learnchess|tips|leccion\w*|entrena\w*|tutorial|clases?|coach\w*|ajedrezeducativo|improve|lesson\w*|chesslesson\w*|treino|debutant\w*)\b/],
 ['Humor y comunidad','Humour and community',/\b(memes?|funny|humor|chessmemes?|chesshumor|comedy|suscriptores|subs|viewers|seguidores|comedia|chessmeme\w*)\b/],
 ['Otros temas de ajedrez','General chess',null]
];
const chessWords=/(?:\b(?:chess\w*|ajedrez\w*|ajedrec\w*|xadrez\w*|echecs|schach\w*|szach\w*|scacch\w*|satranc\w*|sahmat\w*|catur|xadras|escacs|xakea|lichess\w*|chess960|checkmate\w*|en passant|jaque mate|zugzwang|gmhikaru|gmchess|titled tuesday|xeque.mate|ruy lopez|najdorf|caro.kann|defensa siciliana|gambito de dama|gambito de rey|sicilian defense|sistema colle|london system|grandmaster\w*|gran maestro de ajedrez|gukesh\w*|sindarov|faustino oro|faustioro|carlsen|magnuscarlsen|hikaru nakamura|praggnanandhaa|gothamchess|rey enigma|kramnik|kasparov|karpov|capablanca|firouzja|nepomniachtchi|caruana|ding liren|pepe cuenca|fide|bobby fischer|blitzchess)\b|шахмат|шахов|шахи|शतरंज|চেস|체스|チェス|国际象棋|國際象棋|شطرنج|♟|♞|♜|♛|♚|♝)/u;
// Prefer technical terms or a phrase over ambiguous names and everyday nouns.
const esEndgame=/\b(?:final(?:es)? de (?:peones|torres|alfiles|damas|caballos|saavedra)|(?:platov.{0,30}|estudio de )saavedra|estudio de reti|casilla de coronacion|tablas por ahogado|dama contra torre|peon de torre)\b/;
const esChess=/\b(?:alfil(?:es)?|peon(?:es)?(?! (?:de obra|de campo|de construccion|agricola|caminero)\b)|enroque|enrocar|jaque mates?|mate en [1-9]|ataque trompowsky)\b/;
function classify(p){
 const cat=fold(p[11]||'').trim();
 if(p[5]==='Directo')return cat==='chess'?-2:-1;
 if(['twitch','kick'].includes(p[2])&&cat&&cat!=='chess')return -1;
 const t=fold(titleOf(p)).replace(/https?:\/\/\S+|@[\w.]+/g,' ').replace(/(?:follow|sigueme|suscribete|join my|sign up|consigue tu|play on|descarga la app|try chess\.com|free trial|follow me|inscreva.se)\b.{0,65}/g,' ');
 if(esEndgame.test(t))return 1;
 if(cat!=='chess'&&!chessWords.test(t)&&!esChess.test(t))return -1;
 return topics.findIndex(([,e,r])=>!r||r.test(t))
}
const identity=(net,a)=>net+':'+String(a).trim().toLowerCase().replace(/^@/,'')
const excluded=x=>/chess\s*exc[ea]l[sc]ior/i.test(x.replace(/[_-]/g,''))
const number=(s,sentinel=false)=>{
 if(s==null||s===''||s==='N/A'||s==='-'||sentinel&&s==='-1')return null
 check(/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)&&Number(s)<=Number.MAX_SAFE_INTEGER,'metric')
 return Number(s)
}
function csv(text,cb){
 const sep=text.split(/\r?\n/,1)[0].split('').filter(c=>',;\t'.includes(c))[0]
 check(sep,'headers')
 let row=[],quoted=false,value=''
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n'
  if(c==='"'&&quoted&&text[i+1]==='"'){value+='"';i++;continue}
  if(c==='"'){quoted=!quoted;continue}
  if(!quoted&&(c===sep||c==='\n'||c==='\r')){
   row.push(value);value=''
   if(c!==sep){if(row.some(s=>s.trim()))cb(row);row=[]}
  }else value+=c
 }
 check(!quoted,'headers')
}
function table(emit,columns,cb){
 let keys
 emit(row=>{
  if(!keys){
   const header=new Map(Object.entries(row).map(([k,v])=>[String(v).toLowerCase().trim(),k]))
   keys=columns.map(choices=>choices.split('|').map(v=>header.get(v)).find(k=>k!==undefined))
   check(keys.slice(0,7).every(k=>k!==undefined),'headers')
   return
  }
  cb(...keys.map(k=>row[k]??''))
 })
 check(keys,'headers')
}
async function sheets(file){
 const read=await unzip(file),book=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels')
 check(!/date1904="(true|1)"/.test(book),'xlsx')
 const shared=[...(await read('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>txt(m[1]))
 const attrs=s=>Object.fromEntries([...s.matchAll(/([\w:]+)="([^"]*)"/g)].map(x=>[x[1],x[2]]))
 const files=new Map([...rels.matchAll(/<Relationship\b([^>]*)>/g)].map(x=>attrs(x[1])).map(x=>[x.Id,x.Target]))
 const names=new Map([...book.matchAll(/<sheet\b([^>]*)>/g)].map(x=>attrs(x[1])).map(x=>[x.name,files.get(x['r:id'])]))
 return async name=>{
  const path=names.get(name)
  check(path&&/^(?:\/xl\/)?worksheets\/sheet\d+\.xml$/.test(path),'headers')
  const xml=await read(path.startsWith('/')?path.slice(1):'xl/'+path)
  return cb=>rows(xml,shared,cb)
 }
}
function timestamp(x){
 if(/^\d+(\.\d+)?$/.test(x)&&+x>40000&&+x<70000)return Math.round((Number(x)-25569)*86400)
 check(/^20\d\d-\d\d-\d\d(?:[ T]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)?)?$/.test(x),'date')
 const normalized=x.replace(' ','T')
 const time=Date.parse(normalized+(normalized.includes('T')&&!/(Z|[+-]\d\d:\d\d)$/.test(x)?'Z':''))
 check(Number.isFinite(time)&&new Date(x.slice(0,10)).toISOString().slice(0,10)===x.slice(0,10),'date')
 return Math.floor(time/1000)
}
export function archiveIndex(db){
 const claims=new Map(),profiles=new Map()
 for(const k of Object.keys(db.months).sort())for(const row of db.months[k].rows){
  const {n,alias,market,channelId,channel,why}=row
  profiles.set(n,{n,alias,market:why==='Manual'?'OT':market,channelId,channel,why:why==='Manual'?'Sin cruce':why})
  const add=key=>claims.set(key,claims.has(key)&&claims.get(key)!==n?null:n)
  if(alias?.instagram)add(identity('instagram',alias.instagram))
  for(const p of row.ps)add(identity(p[2],p[1]))
 }
 return {claims,profiles,months:Object.keys(db.months)}
}
export async function inspectExport(file,index,today){
 const {claims,profiles,months}=index
 check(file.size>0&&file.size<=32*1024*1024,'size')
 const summary=new Map(),roster=new Map(),found=new Map(),periods=new Map(),skipped=new Map()
 let emit,count=0,allViews=0,contacts=0,matched=0,dedup=0,engagement=0
 const excel=/\.xlsx$/i.test(file.name)
 if(excel){
  const sheet=await sheets(file)
  ;(await sheet('Summary'))(r=>summary.set(r.A,r.B))
  table(await sheet('Influencers'),['name','labels','posts','video views'],(name,tags,n,v)=>{
   check(name,'headers')
   const record=roster.get(name)||{count:0,views:0,actual:0,total:0,label:false}
   record.count+=number(n)||0;record.views+=number(v)||0
   record.label||=tags.split(',').some(t=>t.trim()==='Program Streamer New')
   roster.set(name,record);contacts++
  })
  emit=await sheet('Posts')
 }else{
  check(/\.csv$/i.test(file.name),'headers')
  const text=decode.decode(await file.arrayBuffer());emit=cb=>csv(text,cb)
 }
 const posts=new Map(),seen=new Set(),dates=[]
 table(emit,['name|creator|creator name|influencer name','username|account|handle','network|platform','timestamp|date|published at','url|link|permalink','post type|format','video views|views','media type','engagements|interactions','hours watched','avg viewers|average viewers','max viewers','games','text|title|caption','duration'],
 (name,account,network,ts,url,type,v,media,eng,h,avg,peak,games,text,duration)=>{
  check(name&&account&&ts&&network&&account.length<200&&name.length<210,'identity')
  const stamp=timestamp(ts),day=new Date(stamp*1000).toISOString().slice(0,10),month=day.slice(0,7)
  check(day<=today,'date')
  dates.push(day);periods.set(month,(periods.get(month)||0)+1)
  const views=number(v),interactions=number(eng,true)
  allViews+=views||0;engagement+=interactions||0;count++
  if(excel){
   const rec=roster.get(name);check(rec,'identity')
   rec.actual++;rec.total+=views||0
  }
  const net=fold(network).replace(/^instagram story$/,'instagram').replace(/^x$/,'twitter')
  const kind=fold(type),story=kind==='story'
  check(url||story,'url')
  if(url){
   let u
   try{u=new URL(url)}catch{check(false,'url')}
   check(/^https?:$/.test(u.protocol)&&!u.username&&!u.password&&u.href.length<=4096,'url')
   url=u.href
  }
  const key=JSON.stringify([net,account,url,kind,stamp])
  if(seen.has(key))check(net==='instagram'&&url&&!story,'duplicate')
  seen.add(key)
  const owner=claims.get(identity(net,account))
  if(excluded(account)||excluded(name)||!owner||profiles.has(name)&&owner!==name){
   const reason=excluded(account)||excluded(name)?'excluded':owner===undefined?'new':'conflict'
   skipped.set(identity(net,account),{net,account,reason});return
  }
  const fmtVideo=fold(media)==='video'||kind==='video'
  let fmt=story?fmtVideo?'Historia · vídeo':'Historia · imagen':/^(live|stream|directo)$/.test(kind)?'Directo':kind==='reel'?'Reel':fmtVideo?'Vídeo':media==='image'?'Imagen':media||type||'unknown'
  if(net==='youtube'&&fmtVideo&&duration){
   const seconds=[...duration.matchAll(/(\d+) (hours?|minutes?|seconds?)/g)].reduce((a,m)=>a+Number(m[1])*({h:3600,m:60,s:1})[m[2][0]],0)
   if(seconds)fmt=seconds<=180?'Vídeo ≤3 min':'Vídeo >3 min'
  }
  const p=[-1,account,net,stamp,url,fmt,views,interactions,number(h),number(avg),number(peak),games,text.replace(/\s+/g,' ').trim().slice(0,165)]
  p[0]=classify(p);p[11]=null;p[12]=p[12].slice(0,128)
  const previous=posts.get(key)
  if(previous){
   dedup++
   check(owner===previous.owner,'identity')
   if((previous.p[6]??-1)>(views??-1)||previous.p[6]===views&&(previous.p[7]??-1)>=(interactions??-1))return
  }
  posts.set(key,{owner,p,program:roster.get(name)?.label})
 })
 if(excel){
  check(count===number(summary.get('Posts'))&&contacts===number(summary.get('Influencers'))&&allViews===number(summary.get('Video views')),'totals')
  for(const r of roster.values())check(r.count===r.actual&&r.views===r.total,'totals')
 }
 const month=[...periods].sort((a,b)=>b[1]-a[1])[0]?.[0]
 check(month&&periods.get(month)>=count*.8,'month')
 const start=Date.parse(month+'-01'),end=new Date(start);end.setUTCMonth(end.getUTCMonth()+1)
 check(dates.every(d=>Date.parse(d)>=start-86400000&&Date.parse(d)<=+end),'month')
 for(const {owner,p,program} of posts.values()){
  if(!found.has(owner))found.set(owner,{...profiles.get(owner),program:!!program,ps:[]})
  const row=found.get(owner);row.ps.push(p);if(p[0]!==-1)matched++
 }
 const record={date:today,rows:[...found.values()]}
 return {record,month,count,allViews,skipped:[...skipped.values()],dedup,kept:posts.size,matched,existing:months.includes(month),
  engagementWarning:excel&&summary.has('Engagements')&&engagement!==number(summary.get('Engagements')),
  edge:count-periods.get(month),excel}
}
