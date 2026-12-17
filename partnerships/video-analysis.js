// Local audiovisual measurements. No identity matching, network calls or persistent state.
/*
facefinder.bin — pico v6, core/facefinder (unchanged)
https://github.com/nenadmarkus/pico/tree/6ed0feb156a66965b0383fa0e1f5cf2573239567
Markuš et al., Object Detection with Pixel Intensity Comparisons Organized in Decision Trees
https://arxiv.org/abs/1305.4537
The MIT License

Copyright (c) 2013 Nenad Markus

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/

export const weightsHash='280b47a50201ab7c62d7efd4203d69d36e4a62c108bf8b702b11a7e8e2f2fae1';

// Read the fixed v6 cascade layout, with signed offsets and quantized leaves.
// We keep one presence flag per frame. A portrait on a slide also counts as a face.
export function faceScanner(buffer){
 const view=new DataView(buffer), b=new Int8Array(buffer);
 if(b.length!==209688||[6,2139193217,6,468,4096,16].some((v,i)=>view.getUint32(i*4,true)!==v))throw Error('cascade');
 function score(gray,w,x,y,s){
  let sum=0,threshold=0;
  for(let tree=24;tree<b.length;tree+=448){
   let i=1;
   while(i<64){
    const j=tree+4*i-4;
    const a=gray[(y+((b[j]*s)>>8))*w+x+((b[j+1]*s)>>8)];
    const c=gray[(y+((b[j+2]*s)>>8))*w+x+((b[j+3]*s)>>8)];
    i=2*i+(a-c<=b[tree+252+i]);
   }
   sum+=view.getInt16(tree+316+(i-64)*2,true);
   threshold=view.getInt32(tree+444,true);
   if(sum<=threshold)return 0;
  }
  return (sum-threshold)/4096;
 }
 return function detect(rgba,w,h){
  const gray=new Uint8Array(w*h), hits=[];
  for(let i=0,k=0;i<gray.length;i++,k+=4)gray[i]=(77*rgba[k]+150*rgba[k+1]+29*rgba[k+2])>>8;
  // Require spatial agreement to suppress single hits on textures, pieces and lettering.
  for(let s=26;s<=Math.min(w,h);s=Math.ceil(1.16*s)){
   const margin=Math.ceil(s/2),step=Math.max(2,Math.floor(s*.09));
   for(let y=margin;y<=h-margin;y+=step)for(let x=margin;x<=w-margin;x+=step){
    const q=score(gray,w,x,y,s);
    if(!q)continue;
    let support=q,n=1;
    for(const a of hits)if(a.s>.55*s&&Math.abs(a.x-x)<.25*s&&Math.abs(a.y-y)<.25*s){
     support+=a.q;n++;
    }
    if(n>=3&&support>5)return true;
    if(hits.length<128)hits.push({x,y,s,q});
   }
  }
  return false;
 };
}

export function samplePlan(d){
 if(!Number.isFinite(d)||d<.4||d>86400)throw Error('duration');
 const end=Math.max(.2,d-.08);
 const windows=d<=90?[[0,end]]:[[0,20],[d/2-8,d/2+8],[d-10,end]];
 const times=[];
 for(const [a,b] of windows){
  for(let t=a;t<b-.09;t+=t<2.99?.2:d>60?.75:.5)times.push(+t.toFixed(3));
  if(b-times.at(-1)>.09)times.push(+b.toFixed(3));
 }
 // Equal-time sampling for camera presence, independent of the denser opening pass.
 const camera=Array.from({length:Math.min(16,Math.ceil(d*2))},(_,i)=>i);
 const points=camera.map(i=>+(i*end/Math.max(1,camera.length-1)).toFixed(3));
 const frames=[...new Set([...times,...points])].sort((a,b)=>a-b).map(time=>({
  time,camera:points.includes(time),edit:times.includes(time),
  window:windows.findIndex(([a,b])=>time>=a-.001&&time<=b+.001)
 }));
 return {frames,windows};
}

// Mean color distance, proportion of changed cells and normalized color histogram distance.
// We report sampled changes, never an exact edit count or an audience metric.
export function comparePixels(a,b){
 if(!a.length||a.length!==b.length||a.length%4)throw Error('frame');
 let total=0,changed=0;
 const bins=new Int32Array(64),n=a.length/4;
 for(let i=0;i<a.length;i+=4){
  const diff=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
  total+=diff;
  if(diff>=32)changed++;
  bins[(a[i]>>6)*16+(a[i+1]>>6)*4+(a[i+2]>>6)]++;
  bins[(b[i]>>6)*16+(b[i+1]>>6)*4+(b[i+2]>>6)]--;
 }
 const distance=total/n,area=changed/n,hist=bins.reduce((s,v)=>s+Math.abs(v),0)/(2*n);
 return {distance,area,hist,major:distance>=28&&area>=.29&&(hist>=.17||distance>=55)};
}

export function editing(samples){
 const changes=[],frames=samples.filter(s=>s.edit);
 let firstMove=null,stable=null,start=0;
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i];
  if(a.window!==b.window){start=b.time;continue}
  const dt=comparePixels(a.pixels,b.pixels);
  if(b.time<=3&&dt.distance>=7&&dt.area>=.045&&firstMove===null)firstMove=b.time;
  if(dt.major&&b.time-(changes.at(-1)??-1)>.32)changes.push(b.time);
  if(dt.distance>=7||dt.area>=.06)start=b.time;
  if(b.time-start>=2&&b.time-start>(stable?.length||0))stable={time:start,length:b.time-start};
 }
 return {firstMove,changes,stable};
}

export function soundtrack(channels,rate){
 if(!channels.length||!channels[0].length)return null;
 const n=channels[0].length,step=Math.max(1,Math.round(rate*.04)),levels=[];
 for(let i=0;i<n;i+=step){
  let sum=0;
  const end=Math.min(n,i+step);
  for(const a of channels)for(let j=i;j<end;j++)sum+=a[j]**2;
  levels.push(Math.sqrt(sum/((end-i)*channels.length)));
 }
 const sorted=[...levels].sort((a,b)=>b-a),threshold=Math.max(.005,sorted[Math.floor(levels.length*.08)]*.09);
 let onset=null,gap=null,quiet=0;
 for(let i=0;i<levels.length;i++){
  if(levels[i]<threshold){quiet++;continue}
  if(onset==null&&levels[i+1]>=threshold)onset=i*step/rate;
  else if(onset!=null&&quiet*step/rate>=.72&&quiet*step/rate>(gap?.length||0))
   gap={time:(i-quiet)*step/rate,length:quiet*step/rate};
  quiet=0;
 }
 return {onset,gap};
}

function seconds(stamp){
 const parts=stamp.replace(',','.').split(':').map(Number);
 if(parts.at(-2)>=60||parts.at(-1)>=60)return NaN;
 return parts.reduce((s,n)=>60*s+n,0);
}
export function readCaptions(text,duration){
 if(text.length>1000000)throw Error('size');
 const cues=[];
 for(const block of text.replace(/\r\n?/g,'\n').split(/\n[ \t]*\n/)){
  const lines=block.trim().split('\n');
  if(/^NOTE(?:\s|$)/.test(lines[0]))continue;
  const i=lines.findIndex(l=>l.includes('-->'));
  if(i<0||i>1)continue;
  const m=lines[i].match(/^\s*((?:\d{1,2}:)?\d\d:\d\d[.,]\d{1,3})\s+-->\s+((?:\d{1,2}:)?\d\d:\d\d[.,]\d{1,3})(?:\s|$)/);
  if(!m)continue;
  const time=seconds(m[1]),end=seconds(m[2]);
  const words=lines.slice(i+1).join(' ').replace(/<[^<>\n]{0,160}>/g,'').replace(/\s+/g,' ').trim().slice(0,400);
  if(words&&time>=0&&time<duration&&end>time)cues.push({time,end:Math.min(end,duration),words});
  if(cues.length>10000)throw Error('size');
 }
 if(!cues.length)throw Error('format');
 return cues.sort((a,b)=>a.time-b.time);
}
export function narrative(cues,d,terms=''){
 if(!cues.length)return {};
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\d]+/gu,' ').trim();
 const list=terms.split(',').map(norm).filter(s=>s.length>=2).slice(0,10);
 const mentions=(c,i)=>list.some(t=>(' '+norm(c.words+' '+(cues[i+1]?.words||''))+' ').includes(' '+t+' ')&&
  (' '+norm(c.words)+' ').includes(' '+t.split(' ')[0]+' '));
 const first=cues[0],last=cues.at(-1);
 const mention=cues.find(mentions);
 const turn=cues.find(c=>/(?:^|\s)(pero|sin embargo|hasta que|de repente|en cambio|entonces|but|instead|suddenly|however|until|then)\b/i.test(c.words));
 const evidence=cues.find(c=>/\b(?:según|public[oó]|publicar|fuente|demuestra|prueba|resultado|soluci[oó]n|respuesta|according|posted|source|shows|result|solution|answer)\b/i.test(c.words));
 const ends=last.end>=d-Math.min(5,d*.2);
 const quote=(from,to)=>cues.filter(c=>c.time>=from&&c.time<to).map(c=>c.words).join(' ').slice(0,130);
 const intro=quote(0,Math.min(3,d));
 const question=ends?cues.find(c=>c.time>=last.time-5&&c.words.includes('¿')):undefined;
 const outro=ends?quote(question?.time??Math.max(0,last.time-3),d):'';
 return {first,last,mention,turn,evidence,intro,outro,ends,question,
  asks:/[¿?؟？]/.test(intro),openQuestion:/[?؟？][»"’”)]?\s*$/.test(outro)};
}

export function clock(t){
 const units=Math.round(10*t);
 return String(Math.floor(units/600)).padStart(2,'0')+':'+String(Math.floor(units/10)%60).padStart(2,'0')+'.'+units%10;
}
export function insights(data,en=false){
 const t=(a,b)=>en?b:a;
 const {d,changes,firstMove,stable,faces,audio,cues=[],terms='',marks={}}=data;
 const n=narrative(cues,d,terms), out=[];
 const add=(name,time,observation,pitch='',test='')=>out.push({name,time,observation,pitch,test});
 const retention=t('Compara la retención a los tres segundos con la de una versión que solo cambie el arranque, si la plataforma la ofrece.',
 'Compare three-second retention with an edit that only changes the opening, if the platform reports it.');
 const watch=t('Mantén la duración y compara el porcentaje medio visto, si está disponible.',
 'Keep the length fixed and compare average percentage viewed, if available.');
 const opener=changes.find(v=>v<=3);
 const late=audio?.onset>=.6;
 const moment=late?audio.onset:opener??firstMove??0;
 const start=opener!=null?t('Primer cambio visual fuerte cerca de ','First strong visual change near ')+clock(opener):
 firstMove!=null?t('Movimiento apreciable desde ','Visible movement from ')+clock(firstMove):
 t('Sin movimiento claro en las muestras iniciales.','Little movement in the opening samples.');
 const sound=audio==null?t('Audio sin medir.','Audio not measured.'):audio.onset==null?
 t('Sin sonido sostenido por encima del umbral.','No sustained sound above the threshold.'):
 t('Sonido desde ','Sound from ')+clock(audio.onset)+'.';
 add(t('Arranque','Opening'),moment,start+' · '+sound,
  late?t(`¿Probamos a llevar el sonido de ${clock(moment)} al primer fotograma y mantener la imagen inicial?`,
         `Could we bring the sound at ${clock(moment)} up to the first frame and keep the opening shot?`):
  opener!=null?t(`¿Qué tal si abrimos con medio segundo del plano de ${clock(opener)} y después recuperamos el inicio original?`,
                `What if we opened with half a second from ${clock(opener)}, then went back to the original opening?`):
  firstMove!=null?t(`¿Y si el primer movimiento de ${clock(firstMove)} coincidiera con la primera palabra del titular?`,
                    `Could we time the first movement at ${clock(firstMove)} to the first word of the headline?`):
  t('¿Probamos a abrir con la pregunta del vídeo escrita sobre la primera imagen, sin cambiar el audio?',
    'Could we put the central question over the first frame and keep the sound unchanged?'),retention);
 const gap=audio?.gap;
 if(gap)add(t('Pausa de audio','Audio lull'),gap.time,
  t(`Unos ${gap.length.toFixed(1)} s de nivel bajo. Puede ser una pausa intencional.`,`About ${gap.length.toFixed(1)} s at low volume. This could be intentional.`),
  t(`En ${clock(gap.time)}, ¿probamos a dejar solo la mitad de la pausa y mantener la misma imagen?`,`At ${clock(gap.time)}, could we halve the pause while keeping the same shot?`),
  t('Revisa la curva de retención antes y después de esa pausa en ambas versiones.','Check retention before and after the pause in both versions.'));
 const dense=changes.find((x,i)=>i>=2&&x-changes[i-2]<=1.65);
 let editTime=dense!=null?changes[changes.indexOf(dense)-2]:stable?.time??changes[0]??0;
 let observation=changes.length===1?t('Un cambio fuerte en las muestras.','One strong change in the samples.'):
  t(`${changes.length} cambios fuertes en las muestras.`,`${changes.length} strong changes in the samples.`);
 if(dense!=null)observation+=t(' Hay tres muy seguidos.',' Three are close together.');
 else if(stable)observation+=t(` Hay ${stable.length.toFixed(1)} s de imagen estable.`,` The image stays steady for ${stable.length.toFixed(1)} s.`);
 add(t('Montaje','Editing'),editTime,observation,
  dense!=null?t(`A partir de ${clock(editTime)} hay tres cambios rápidos. ¿Probamos a mantener el plano central un segundo más para darle aire?`,
   `There are three quick changes from ${clock(editTime)}. Could we hold the middle shot a second longer?`):
  stable?t(`En el tramo estable de ${clock(editTime)}, ¿qué tal si resaltamos un único detalle justo cuando lo comentas? Así mantenemos el tiempo de lectura.`,
   `In the steady section at ${clock(editTime)}, could we highlight one detail as you mention it, leaving the full reading time?`):
   t(`¿Probamos a superponer una pista visual en ${clock(editTime)} sin cambiar el ritmo del audio?`,
   `Could we add one visual clue at ${clock(editTime)} while keeping the audio pacing?`),watch);
 const hook=marks.hook,answer=marks.answer;
 if(hook!=null||answer!=null){
  const at=answer??hook;
  add(t('Narrativa · revisión manual','Story · manual review'),at,[
   hook!=null?t('Premisa en pantalla en ','On-screen premise at ')+clock(hook):'',
   answer!=null?t('Momento clave en ','Key moment at ')+clock(answer):''
  ].filter(Boolean).join(' · '),
   hook>3?t(`¿Y si anticipamos en la primera imagen la premisa de ${clock(hook)} y mantenemos el desenlace en su sitio?`,`Could we tease the premise from ${clock(hook)} in the first shot and keep the ending in place?`):
   answer!=null&&answer>3?t(`¿Te apetece dar una pista de lo que sucede en ${clock(answer)} al principio, sin enseñar aún el resultado?`,`Could we give a hint of what happens at ${clock(answer)} in the opening without revealing the outcome?`):'',watch);
 }
 if(n.first){
  if(n.mention&&n.mention.time>3){
   const when=clock(n.mention.time);
   add(t('Tema en los subtítulos','Topic in captions'),n.mention.time,t('Primera mención buscada en ','First matching caption at ')+when+' · “'+n.mention.words+'”',
    t(`¿Probamos a nombrar en la primera frase el tema que aparece en los subtítulos en ${when}? Mantendría la portada para aislar el efecto de la voz.`,
    `Could we name the topic from the caption at ${when} in the first line? I’d keep the opening image to isolate the voice change.`),retention);
  }
  const cue=n.openQuestion?n.question||n.last:n.asks?n.first:n.evidence||n.turn||n.first;
  const detail=n.openQuestion?t('El cierre plantea una pregunta.','The ending asks a question.'):
   n.asks?t('Los primeros subtítulos plantean una pregunta.','The first captions ask a question.'):
   n.evidence?t('Posible explicación o fuente.','Possible explanation or source.'):
   n.turn?t('Posible giro en el relato.','Possible turn in the story.'):t('Primer subtítulo disponible.','First available caption.');
  add(t('Narrativa · subtítulos','Story · captions'),cue.time,detail+' “'+(n.openQuestion?n.outro:n.asks?n.intro:cue.words)+'”',
   n.openQuestion?t('Me quedaría con la pregunta final. ¿Y si dejamos dos opciones en pantalla al terminar y luego respondemos al argumento más interesante?',
   'I’d keep the final question. Could we leave two choices on screen at the end and follow up on the most interesting argument?'):
   n.asks?t('¿Y si retomamos la pregunta de apertura en la última imagen con una respuesta de una sola frase?',
   'Could we return to the opening question in the final shot with a one-line answer?'):
   n.evidence?t(`Al llegar a ${clock(cue.time)}, ¿probamos a señalar en pantalla el detalle que respalda lo que cuentas?`,`At ${clock(cue.time)}, could we point out the detail that supports what you’re saying?`):
   n.turn?t(`¿Hacemos coincidir el giro de ${clock(cue.time)} con un cambio entre tu cámara y el recurso visual?`,`Could we cut between your camera and the supporting visual at the turn around ${clock(cue.time)}?`):'',
   n.openQuestion?t('Compara respuestas que justifican una opción por cada mil vistas a siete días.','Compare reasoned replies per thousand views after seven days.'):watch);
 }else if(hook==null&&answer==null)add(t('Narrativa','Story'),0,
   t('Añade subtítulos o marca la premisa y el momento clave en el reproductor.','Add captions or mark the premise and key moment in the player.'));
 const measured=faces.filter(f=>f.face!=null),hits=measured.filter(f=>f.face);
 const confirmed=faces.filter(f=>f.creator!=null),on=confirmed.filter(f=>f.creator);
 const first=on[0]?.time;
 let label=measured.length?t(`Posible rostro en ${hits.length} de ${measured.length} muestras.`,`Possible face in ${hits.length} of ${measured.length} samples.`):
  t('Detector no disponible. Revisa las muestras.','Detector unavailable. Review the samples.');
 if(confirmed.length)label+=t(` Creador en ${on.length} de ${confirmed.length} muestras revisadas.`,` Creator in ${on.length} of ${confirmed.length} reviewed samples.`);
 else label+=t(' Falta confirmar quién aparece.',' Confirm who appears.');
 add(t('Presencia en cámara','On camera'),first??hits[0]?.time??0,label,
  first!=null?t(`Me gusta el plano en el que apareces en ${clock(first)}. ¿Y si recuperamos ese encuadre para dar tu opinión justo antes del cierre?`,`I like your shot at ${clock(first)}. Could we return to that framing for your take just before the close?`):
  confirmed.length===faces.length?t('¿Probamos a reservar el último segundo para tu reacción a cámara en lugar de añadir otra explicación?','Could we use the final second for your on-camera reaction in place of another explanation?'):'',watch);
 return out;
}
