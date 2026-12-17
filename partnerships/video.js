import {faceScanner,weightsHash,readCaptions,narrative,samplePlan,editing,soundtrack,insights,clock} from './video-analysis.js';

const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const timeout=(promise,ms,signal)=>new Promise((resolve,reject)=>{
 const end=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel)};
 const cancel=()=>{end();reject(Error('stopped'))};
 const timer=setTimeout(cancel,ms);
 signal.addEventListener('abort',cancel,{once:true});
 if(signal.aborted)cancel();
 promise.then(v=>{end();resolve(v)},e=>{end();reject(e)});
});
function waitFor(v,event,signal,begin){
 return new Promise((resolve,reject)=>{
  const finish=ok=>{
   clearTimeout(timer);
   v.removeEventListener(event,ready);
   v.removeEventListener('error',failed);
   signal.removeEventListener('abort',failed);
   ok?resolve():reject(Error('media'));
  };
  const failed=()=>finish(false),ready=()=>finish(true);
  const timer=setTimeout(failed,15000);
  v.addEventListener(event,ready);
  v.addEventListener('error',failed);
  signal.addEventListener('abort',failed,{once:true});
  if(signal.aborted)return failed();
  try{begin()}catch{failed()}
 });
}
async function loadScanner(signal){
 // Same-origin, fixed public model only. No user-controlled URL or media in this request.
 try{
  const path=new URL('./facefinder.bin',import.meta.url);
  const response=await fetch(path,{signal,credentials:'omit',redirect:'error'});
  if(!response.ok)return null;
  const bytes=await response.arrayBuffer();
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!==weightsHash)return null;
  return faceScanner(bytes);
 }catch{return null}
}
async function analyzeAudio(file,d,signal){
 if(file.size>96*1024**2||d>180||!globalThis.OfflineAudioContext)return null;
 try{
  const ctx=new OfflineAudioContext(1,1,16000);
  const bytes=await file.arrayBuffer();
  if(signal.aborted)return null;
  const audio=await ctx.decodeAudioData(bytes);
  if(signal.aborted||Math.abs(audio.duration-d)>Math.max(.5,d*.02))return null;
  return soundtrack(Array.from({length:Math.min(audio.numberOfChannels,2)},(_,i)=>audio.getChannelData(i)),audio.sampleRate);
 }catch{return null}
}
function surface(w,h){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 return canvas.getContext('2d',{alpha:false,willReadFrequently:true});
}
export async function analyze(file,url,v,signal,progress){
 await waitFor(v,'loadeddata',signal,()=>{v.src=url;v.load()});
 if(v.duration===Infinity)await waitFor(v,'seeked',signal,()=>{v.currentTime=1e10});
 const d=v.duration,{frames,windows}=samplePlan(d);
 if(!v.videoWidth||!v.videoHeight)throw Error('video');
 const scale=Math.min(1,320/Math.max(v.videoWidth,v.videoHeight));
 const w=Math.max(1,Math.round(v.videoWidth*scale)),h=Math.max(1,Math.round(v.videoHeight*scale));
 const thumb=surface(w,h),small=surface(24,40);
 const scan=await timeout(loadScanner(signal),8000,signal).catch(()=>null);
 const audio=timeout(analyzeAudio(file,d,signal),18000,signal).catch(()=>null);
 const faces=[],opening=[];
 for(const [i,s] of frames.entries()){
  if(signal.aborted)throw Error('stop');
  if(Math.abs(v.currentTime-s.time)>.001)await waitFor(v,'seeked',signal,()=>{v.currentTime=s.time});
  if(Math.abs(v.currentTime-s.time)>.12)throw Error('seek');
  thumb.drawImage(v,0,0,w,h);
  if(s.edit){
   small.drawImage(thumb.canvas,0,0,24,40);
   s.pixels=small.getImageData(0,0,24,40).data;
   if([0,1,2,3].includes(s.time))opening.push({time:s.time,src:thumb.canvas.toDataURL('image/jpeg',.78)});
  }
  if(s.camera)faces.push({time:s.time,face:scan?scan(thumb.getImageData(0,0,w,h).data,w,h):null,src:thumb.canvas.toDataURL('image/jpeg',.76)});
  progress(i+1,frames.length);
 }
 v.currentTime=0;
 return {d,windows,count:frames.length,...editing(frames),faces,opening,audio:await audio,cues:[],terms:'',marks:{}};
}

let activeReview;
export function closeVideo(){
 if(activeReview)activeReview();
}
export function reviewVideo({en,context='',source='',apply,download}){
 closeVideo();
 const t=(a,b)=>en?b:a;
 const title=t('Análisis audiovisual','Video review');
 const panel=document.createElement('dialog');
 panel.id='videoReview';panel.setAttribute('aria-labelledby','avTitle');
 panel.innerHTML=`<div class="avHead"><h2 id="avTitle">${title}</h2><button class="secondary" id="avClose" autofocus>${t('Cerrar','Close')}</button></div>
 <div class="avBody">
 ${context?`<div class="avContext">${safe(context)} ${/^https?:\/\//i.test(source)?`<a href="${safe(source)}" rel="noopener noreferrer" target="_blank">${t('Ver publicación','View post')} ↗</a>`:''}</div>`:''}
 <div class="avChoose">
 <label for="avFile">${t('Elige el vídeo original','Choose the original video')}</label>
 <input id="avFile" type="file" accept="video/*,.mov,.webm,.mp4,.m4v">
 <small>${t('MP4 o WebM compatible. Usa un vídeo autorizado. Se analiza en este dispositivo y se descarta al cerrar.', 'Use an authorized MP4 or WebM supported by this browser. Analysis runs on this device and is discarded on close.')}
 ${context?t('Comprueba que el archivo corresponde a la publicación. Sideqik solo aporta el enlace y los datos.','Check that the file matches the post. Sideqik provides the link and data only.'):t('También puedes revisar una pieza antes de publicarla.','You can review an unpublished edit too.')}</small></div>
 <div id="avStatus" role="status"></div><progress id="avProgress" hidden></progress>
 <div class="avLayout">
 <aside id="avViewer" hidden></aside>
 <section id="avResults" hidden></section>
 </div>
 </div>`;
 document.body.append(panel);
 const $=key=>panel.querySelector('#av'+key);
 let job,clip,rows,subtitleRequest=0;
 function clear(){
  subtitleRequest++;
  if(job){
   job.abort.abort();job.v.pause();job.v.removeAttribute('src');job.v.load();URL.revokeObjectURL(job.url);
  }
  job=null;clip=null;rows=null;
  for(const key of ['Viewer','Results']){$(key).replaceChildren();$(key).hidden=true}
  $('Status').textContent='';$('Progress').hidden=true;
 }
 function close(){
  if(!panel.isConnected)return;
  clear();
  if(panel.open)panel.close();
  panel.remove();
  activeReview=null;
 }
 activeReview=close;
 panel.addEventListener('cancel',e=>{e.preventDefault();close()});
 panel.addEventListener('close',close);
 $('Close').onclick=close;
 panel.showModal();
 const jump=(time,label=clock(time))=>`<button class="avTime" data-seek="${time}" aria-label="${t('Ir a ','Go to ')+clock(time)}">${safe(label)}</button>`;
 function render(){
  const {cues,d,terms,marks,faces}=clip;
  rows=insights(clip,en);
  const n=narrative(cues,d,terms);
  $('Ideas').innerHTML=rows.map(({name,time,observation,pitch,test},i)=>`<section class="avItem">
   <div class="line"><h3>${name}</h3>${jump(time)}</div>
   <div class="avFact">${safe(observation)}</div>
   ${pitch?`<p>${safe(pitch)}</p><small>${safe(test)}</small>
   ${apply?`<button class="link" data-use="${i}">${t('Usar en el borrador','Use in draft')} →</button>`:''}`:''}
   </section>`).join('');
  $('Story').innerHTML=!n.first?'':[[t('Inicio','Start'),n.first],[t('Tema','Topic'),n.mention],[t('Posible giro','Possible turn'),n.turn],
   [t('Posible fuente o respuesta','Possible source or answer'),n.evidence],[t('Último subtítulo','Last caption'),n.last]]
   .filter(([,c])=>c).map(([label,c])=>`<p>${jump(c.time)} <b>${label}</b> · ${safe(c.words)}</p>`).join('')+
   (terms.trim()&&!n.mention?`<small>${t('No se encontró el término en los subtítulos.','No caption matched the term.')}</small>`:'')+
   (!n.ends?`<small>${t('El último subtítulo termina antes del cierre.','The last caption ends before the close.')}</small>`:'');
  $('Marks').innerHTML=Object.entries(marks).map(([key,time])=>`<span>${jump(time)} ${key==='hook'?t('Premisa','Premise'):t('Momento clave','Key moment')} <button class="link" data-drop="${key}">${t('Quitar','Remove')}</button></span>`).join(' ');
  $('Reviewed').textContent=faces.filter(f=>f.creator!=null).length+' / '+faces.length+t(' revisadas',' reviewed');
 }
 function show(){
  const {v}=job;
  const {d,changes,windows,faces,count}=clip;
  const coverage=d>90?windows.map(([a,b])=>clock(a)+' – '+clock(b)).join(' · '):t('Muestreo de principio a fin','Sampled from start to finish');
  $('Status').textContent=clock(d)+' · '+v.videoWidth+' × '+v.videoHeight+' · '+count+t(' muestras',' samples');
  v.controls=true;v.muted=false;v.hidden=false;
  $('Viewer').hidden=false;
  $('Viewer').insertAdjacentHTML('beforeend',`<div id="avOpening" role="group" aria-label="${t('Arranque','Opening')}">${clip.opening.map(f=>
   `<button data-seek="${f.time}" aria-label="${t('Ir a ','Go to ')+clock(f.time)}"><img alt="" src="${f.src}">${f.time} s</button>`).join('')}</div>
   <div class="avJump">${jump(0,t('Inicio','Start'))}${d>3?jump(d/2,t('Mitad','Middle')):''}${jump(Math.max(0,d-3),t('Cierre','Ending'))}</div>
   <details id="avStoryTools"><summary>${t('Revisar narrativa','Review story')}</summary>
    <label for="avSub">${t('Subtítulos opcionales · SRT o VTT','Optional captions · SRT or VTT')}</label>
    <input id="avSub" type="file" accept=".srt,.vtt">
    <small id="avSubStatus" role="status"></small>
    <div id="avTermRow" hidden><label for="avTerms">${t('Tema o nombres, separados por comas','Subject or names, comma separated')}</label>
    <input type="text" id="avTerms" maxlength="160" placeholder="Sindarov, Carlsen" autocomplete="off"></div>
    <div id="avStory"></div>
    <small>${t('El análisis busca pistas en el texto y sus tiempos. No transcribe el audio ni lee rótulos. Pausa donde se vea cada momento y márcalo aquí.',
     'Uses caption text and timing cues. It does not transcribe speech or read on-screen text. Pause at each moment and mark it here.')}</small>
    <div class="avJump"><button class="secondary" data-mark="hook">${t('Marcar premisa','Mark premise')}</button><button class="secondary" data-mark="answer">${t('Momento clave','Key moment')}</button></div>
    <div id="avMarks"></div><small role="status" id="avOrder"></small>
   </details>
   <details><summary>${t('Cambios de imagen','Visual changes')} · ${changes.length}</summary><div class="avJump">${changes.map(v=>jump(v)).join('')}</div>
    <small>${t('Ventanas de montaje','Editing windows')} · ${coverage}</small></details>`);
  $('Results').hidden=false;
  $('Results').innerHTML=`<div class="line"><h3>${t('Pruebas editoriales','Editorial tests')}</h3>
   <button id="avDownload" class="secondary">${t('Guardar informe','Save report')}</button></div>
   <small>${t('Los tiempos son aproximados. Cada propuesta es una hipótesis. No se ha medido la retención.',
   'Times are estimates. Each suggestion is a hypothesis. Retention has not been measured.')}</small>
   ${d>90?`<div class="avNote">${t('Montaje por tramos','Editing sampled in windows')} · ${coverage}</div>`:''}
   <div id="avIdeas"></div>
   <details id="avCamera"><summary>${t('Confirmar quién aparece','Confirm who appears')} · <span id="avReviewed"></span></summary>
   <small>${t('El detector local puede incluir fotografías u omitir caras. Marca solo los planos del creador en cámara. El recuento refleja muestras, no segundos.',
    'The local detector can include photos and miss faces. Mark only shots with the creator on camera. Counts refer to samples, not seconds.')}</small>
   <div class="avGrid">${faces.map((f,i)=>`<div><button data-seek="${f.time}" aria-label="${t('Ver en ','View at ')+clock(f.time)}"><img alt="" src="${f.src}">${clock(f.time)}</button>
   <small>${f.face==null?'—':f.face?t('Posible rostro','Possible face'):t('Sin detección','No detection')}</small>
   <select aria-label="${t('Creador en cámara en ','Creator on camera at ')+clock(f.time)}" data-face="${i}"><option value="">${t('Sin revisar','Unreviewed')}</option>
   <option value="yes">${t('Aparece','On camera')}</option><option value="no">${t('No aparece','Off camera')}</option></select></div>`).join('')}</div></details>
   <details><summary>${t('Alcance y límites','Scope and limits')}</summary>
   <p>${t('Se comparan el color y el movimiento entre imágenes, con más muestras al inicio. Un cambio fuerte puede ser movimiento o un efecto. Pueden faltar cortes breves. En vídeos de más de 90 s solo se revisa el montaje en tres tramos.',
   'Color and motion are compared between images, sampled more often at the start. Movement or effects can look like cuts. Quick cuts may be missed. Editing is sampled in three windows for videos over 90 s.')}</p>
   <p>${t('Se estima el volumen, sin distinguir voz de música, en pistas compatibles de hasta 3 min y archivos de hasta 96 MiB. Los rostros se estiman con pico en hasta 16 imágenes repartidas por todo el vídeo. El detector no identifica a las personas.',
   'Audio levels are measured without distinguishing speech and music, on supported tracks up to 3 min in files up to 96 MiB. Pico estimates face presence in up to 16 evenly spaced images across the video. The detector does not identify people.')}</p>
   <p>${t('Las pistas de giro y fuente usan expresiones en español e inglés. El informe de texto se descarga sin contraseña, sin imágenes ni audio.',
   'Turn and source cues use Spanish and English phrases. The downloaded text report has no password and contains no images or audio.')}</p>
   </details>`;
  $('Sub').onchange=async e=>{
   const file=e.target.files[0],ticket=++subtitleRequest;
   clip.cues=[];$('SubStatus').textContent='';$('TermRow').hidden=true;render();
   if(!file)return;
   try{
    if(file.size>1000000)throw Error('size');
    const text=await file.text();
    if(ticket!==subtitleRequest)return;
    clip.cues=readCaptions(text,d);
    $('SubStatus').textContent=clip.cues.length+t(' subtítulos · comprueba la sincronización',' captions · check the timing');
    $('TermRow').hidden=false;
    render();
   }catch{
    if(ticket===subtitleRequest)$('SubStatus').textContent=t('Usa un SRT o VTT sincronizado de hasta 1 MB.','Use a synchronized SRT or VTT file up to 1 MB.');
   }
  };
  $('Terms').oninput=e=>{clip.terms=e.target.value;render()};
  $('Download').onclick=()=>{
   const header=[title,context,/^https?:\/\//i.test(source)?source:'',job.file.name,$('Status').textContent,coverage,
    t('Revisión por muestreo. Tiempos aproximados. No mide la retención ni identifica personas.','Sampled review. Times are approximate. Does not measure retention or identify people.'),
    t('Cambios visuales · ','Visual changes · ')+changes.map(clock).join(' · '),$('Story').innerText];
   const notes=rows.map(r=>[r.name+' · '+clock(r.time),r.observation,r.pitch,r.pitch?r.test:''].filter(Boolean).join('\n'));
   download(en?'Video_review.txt':'Analisis_audiovisual.txt','\ufeff'+header.filter(Boolean).join('\n')+'\n\n'+notes.join('\n\n'),'text/plain;charset=utf-8');
  };
  render();
 }

 $('File').onchange=async e=>{
  const file=e.target.files[0];clear();
  if(!file)return;
  if(!file.size||!(file.type.startsWith('video/')||/\.(webm|mov|mp4|m4v)$/i.test(file.name))){
   $('Status').textContent=t('Elige un archivo de vídeo compatible.','Choose a supported video file.');return;
  }
  const abort=new AbortController(),v=document.createElement('video'),url=URL.createObjectURL(file);
  job={file,abort,v,url};
  v.hidden=true;v.playsInline=true;v.preload='auto';v.muted=true;
  $('Viewer').append(v);
  $('Status').textContent=t('Preparando el vídeo…','Preparing video…');
  $('Progress').hidden=false;$('Progress').removeAttribute('value');
  try{
   const result=await analyze(file,url,v,abort.signal,(i,n)=>{
    if(abort.signal.aborted)return;
    $('Progress').max=n;$('Progress').value=i;
    $('Status').textContent=t('Analizando imágenes','Analyzing frames')+' · '+i+' / '+n;
   });
   if(abort.signal.aborted)return;
   $('Progress').hidden=true;clip=result;show();
  }catch{
   if(abort.signal.aborted)return;
   clear();$('File').value='';
   $('Status').textContent=t('No se pudo leer el vídeo. Prueba con un MP4 H.264 o WebM de entre 0,4 s y 24 h que puedas reproducir en este navegador.',
   'Could not read the video. Try a playable MP4 H.264 or WebM between 0.4 seconds and 24 hours.');
  }
 };
 panel.addEventListener('change',e=>{
  if(clip&&e.target.matches('[data-face]')){
   clip.faces[+e.target.dataset.face].creator=e.target.value?e.target.value==='yes':null;
   render();
  }
 });
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||!clip)return;
  const {seek,mark,drop,use}=b.dataset;
  if(seek!=null){
   job.v.pause();job.v.currentTime=+seek;
   job.v.scrollIntoView({block:'nearest'});job.v.focus({preventScroll:true});
  }
  if(mark||drop){
   $('Order').textContent='';
   const m=clip.marks,timestamp=job.v.currentTime;
   if(mark){
    if(mark==='hook'&&timestamp>m.answer||mark==='answer'&&timestamp<m.hook){
     $('Order').textContent=t('La premisa debe ir antes del momento clave.','Mark the premise before the key moment.');return;
    }
    m[mark]=timestamp;
   }else delete m[drop];
   render();
  }
  if(use!=null&&apply&&rows[+use]?.pitch){
   const es=insights(clip,false)[+use],english=insights(clip,true)[+use];
   close();
   apply({ES:es,EN:english});
  }
 });
}
