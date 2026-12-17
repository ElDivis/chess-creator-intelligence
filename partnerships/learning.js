// Join by exact platform identifiers. Handles, titles, file order and dates alone are not identifiers.
export function mediaKey(link){
 try{
  const u=new URL(link),host=u.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./,''),s=u.pathname.split('/').filter(Boolean);
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port)return '';
  const token=(net,id)=>typeof id==='string'&&/^[a-zA-Z0-9_-]{5,96}$/.test(id)?net+'_'+id:'';
  if(host==='instagram.com'&&['p','reel','reels','tv'].includes(s[0]))return token('instagram',s[1]);
  if(host==='youtu.be')return token('youtube',s[0]);
  if(host==='youtube.com')return token('youtube',s[0]==='watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(s[0])?s[1]:'');
  if(host==='tiktok.com'&&s[0]?.startsWith('@')&&s[1]==='video')return token('tiktok',s[2]);
  if(host==='twitch.tv'&&s[0]==='videos')return token('twitch',s[1]);
  if(host==='facebook.com')return token('facebook',s[0]==='watch'?u.searchParams.get('v'):s[0]==='reel'?s[1]:s[1]==='videos'?s[2]:'');
 }catch{}
 return '';
}
export async function fingerprint(key){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('CCI/clip/1/'+key));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export function catalog(db){
 const byKey=new Map(),ambiguous=new Set();
 for(const [month,data] of Object.entries(db.months))for(const o of data.rows)for(const p of o.ps){
  if(p[5]==='Directo'||p[0]===-1||!Number.isFinite(p[6])||p[6]<0)continue;
  const key=mediaKey(p[4]);
  if(!key||!key.startsWith(p[2]+'_')||ambiguous.has(key))continue;
  const existing=byKey.get(key);
  if(o.why?.includes('Conflicto')||existing&&(existing.o.n!==o.n||existing.p[1]!==p[1]||existing.month!==month||existing.p[5]!==p[5])){
   ambiguous.add(key);byKey.delete(key);continue;
  }
  if(!existing||existing.p[6]<p[6])byKey.set(key,{key,o,p,month});
 }
 return byKey;
}
export async function attachClips(index,data){
 const sources=new Map(),files=new Map();
 for(const r of data?.auto||[])sources.set(r[0],r);
 for(const r of data?.files||[])files.set(r[0],r);
 const pending=[];
 if(sources.size||files.size)for(const row of index.values()){
  const own=row.p[2]==='instagram'&&row.p[1].toLowerCase().replace(/^@/,'')==='eldivis';
  if(!files.size&&!own)continue;
  pending.push(fingerprint(row.key).then(id=>{
   row.hash=id;row.clip=files.get(id)||(own?sources.get(id):undefined);
   row.uploaded=files.has(id);
  }));
  if(pending.length>=256){await Promise.all(pending);pending.length=0}
 }
 await Promise.all(pending);
 return index;
}

// A compact numeric record. -1 = unobserved, -2 = measured without a qualifying event.
export function descriptors(id,clip,closing=null){
 const tenths=v=>v==null?-2:Math.round(v*10);
 const face=clip.faces[0]?.face;
 return [id,tenths(clip.d),tenths(clip.changes[0]),clip.audio?tenths(clip.audio.onset):-1,
  face==null?-1:Number(face),clip.changes.filter(x=>x<=10).length,closing==null?-1:Number(closing)];
}
export const features=[
 ['quick','Cambio visual fuerte antes de 1,5 s','Strong visual change before 1.5 s',
 '¿Probamos a pasar del primer plano a la posición clave antes del segundo y medio, con el mismo audio?',
 'Could we cut from the opening shot to the key position before 1.5 seconds, keeping the sound unchanged?'],
 ['sound','Sonido en los primeros 0,4 s','Sound in the first 0.4 seconds',
 '¿Qué tal si haces coincidir el inicio del audio con la primera imagen, sin alterar el resto del montaje?',
 'Could we bring the audio in on the first frame and leave the rest of the edit untouched?'],
 ['portrait','Posible rostro en la primera imagen','Possible face in the first frame',
 '¿Probamos a empezar con tu reacción a cámara antes de enseñar el tablero? Mantendría la misma pregunta inicial.',
 'Could we start with your reaction on camera before showing the board? I’d keep the opening question the same.'],
 ['pace','Tres o más cambios visuales en 10 s','At least three visual changes in 10 seconds',
 '¿Y si en los diez primeros segundos alternamos la posición, tu reacción y una variante y volvemos al tablero?',
 'What if we cut between the position, your reaction and a variation, then return to the board within ten seconds?'],
 ['short','Duración de hasta 30 s frente a 31–90 s','Up to 30 seconds vs. over 30 to 90 seconds',
 '¿Probamos una versión de 30 segundos que explique una sola decisión de la partida?',
 'Could we try a 30-second cut focused on one decision in the game?'],
 ['ending','Pregunta en el último subtítulo','Question in the last caption',
 '¿Qué tal si cerramos preguntando qué habría jugado la gente en tu lugar?',
 'Could we end by asking what people would have played in your place?'],
 ['question','Pregunta en el texto','Question in the post text',
 '¿Y si en el texto damos dos jugadas a elegir y pedimos que nos cuenten cuál descartarían primero?',
 'Could we offer two moves in the post text and ask which one people would rule out first?'],
 ['number','Cifra en el texto','Number in the post text',
 '¿Probamos a destacar en el texto un dato concreto de la partida, como los segundos que quedaban en el reloj?',
 'Could we feature one number from the game in the post text, such as the seconds left on the clock?'],
 ['brief','Texto de hasta 60 caracteres','Post text up to 60 characters',
 '¿Te apetece probar un título de una sola línea que deje la decisión en manos del espectador?',
 'Could we try a one-line headline that leaves the decision up to the viewer?']
];
function flags({p,clip}){
 const text=String(p[12]||'').replace(/https?:\/\/\S+|(?:^|\s)@[\w.]+/giu,' ').replace(/\s+/g,' ').trim();
 const f=text?{question:/[?¿？؟]/.test(text),number:/\d/.test(text),brief:Array.from(text).length<=60}:{};
 if(clip){
  const [,length,cut,sound,face,pace,ending]=clip;
  if(length>=15&&cut!==-1)f.quick=cut>=0&&cut<15;
  if(length>=5&&sound!==-1)f.sound=sound>=0&&sound<=4;
  if(face>=0)f.portrait=!!face;
  if(length>=100)f.pace=pace>=3;
  if(length<=900)f.short=length<=300;
  if(ending>=0)f.ending=!!ending;
 }
 return f;
}
const middle=a=>{const s=[...a].sort((a,b)=>a-b),k=s.length>>1;return s.length%2?s[k]:(s[k-1]+s[k])/2};
function bucket(map,id,create){if(!map.has(id))map.set(id,create());return map.get(id)}
// One comparison per matched month/account, then one median per creator.
// Unknown observations never enter the control group. No comparisons across markets, platforms or formats.
export function study(index,{month,market='ALL',network='',format='',exclude='',owner='',account=''}){
 const from=new Date(month+'-01T00:00:00Z');from.setUTCMonth(from.getUTCMonth()-11);
 const start=from.toISOString().slice(0,7);
 const groups=new Map(),panel=new Map(),names=new Set(),unassigned=new Set();
 let total=0,videos=0;
 for(const r of index.values()){
  const {p,o}=r;
  if(owner&&o.n!==owner||account&&p[1]!==account||r.month<start||r.month>month||o.n===exclude||market!=='ALL'&&market!==o.market||
     network&&network!==p[2]||format&&format!==p[5])continue;
  names.add(o.n);total++;if(r.clip)videos++;
  if(o.market==='OT')unassigned.add(o.n);
  const group=JSON.stringify([o.market,p[2],p[5],r.month,p[1],o.n]);
  bucket(groups,group,()=>[]).push(r);
 }
 for(const rows of groups.values()){
  if(rows.length<4)continue;
  const {o,p}=rows[0];
  const split=new Map();
  for(const r of rows)for(const [key,on] of Object.entries(flags(r))){
   bucket(split,key,()=>[[],[]])[Number(on)].push(r.p[6]);
  }
  for(const [key,[without,withFeature]] of split){
   if(without.length<2||withFeature.length<2)continue;
   const control=middle(without);
   if(control<=0)continue;
   const k=JSON.stringify([owner?p[1]:o.market,p[2],p[5],key]);
   const group=bucket(panel,k,()=>({market:o.market,account:owner?p[1]:'',net:p[2],format:p[5],key,units:new Map(),n:0,with:0}));
   group.n+=without.length+withFeature.length;group.with+=withFeature.length;
   bucket(group.units,owner?rows[0].month:o.n,()=>[]).push(middle(withFeature)/control);
  }
 }
 const signals=[];
 for(const {units,...item} of panel.values()){
  const ratios=[...units.values()].map(middle),up=ratios.filter(r=>r>1).length;
  const count=ratios.length,ratio=middle(ratios),video=!['question','brief','number'].includes(item.key);
  if(!owner&&(count<3||item.market==='OT'))continue;
  signals.push({...item,people:owner?1:count,months:owner?count:null,ratio,up,video,
    supported:count>=3&&ratio>=1.15&&up/count>=.6,
    opposite:count>=3&&ratio<=.85&&ratios.filter(r=>r<1).length/count>=.6});
 }
 signals.sort((a,b)=>Number(b.supported)-Number(a.supported)||(b.months||b.people)-(a.months||a.people)||b.ratio-a.ratio||b.n-a.n);
 return {start,month,total,videos,people:names.size,unassigned:unassigned.size,signals};
}
export function featureText(k,en,pitch=false){return features.find(r=>r[0]===k)[(pitch?3:1)+Number(en)]}
