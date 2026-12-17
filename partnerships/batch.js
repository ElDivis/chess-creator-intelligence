// Personal workspace only. The video itself and any captions stay in this browser.
import {catalog,mediaKey,attachClips,fingerprint,descriptors} from './learning.js';
import {analyze} from './video.js';
import {readCaptions,narrative} from './video-analysis.js';

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const stem=name=>name.replace(/\.[^.]+$/,'');
export function matchBatch(files,index,mapping=''){
 const associations=new Map(),used=new Set(),duplicates=new Set(),subs=new Map(),results=[];
 for(const text of mapping.replace(/^\ufeff/,'').split(/\r?\n/)){
  if(!text.trim()||text.startsWith('file\turl'))continue;
  const [file,url]=text.split('\t');
  if(!file||!mediaKey(url)||associations.has(file))throw Error('map');
  associations.set(file,mediaKey(url));
 }
 for(const file of files)if(/\.(srt|vtt)$/i.test(file.name))subs.set(stem(file.name),file);
 for(const file of files){
  if(/\.(srt|vtt|tsv)$/i.test(file.name))continue;
  const base=stem(file.name),key=associations.get(file.name)||base;
  const row=index.get(key);
  const valid=/\.(mp4|mov|webm|m4v)$/i.test(file.name)&&row&&(!index.has(base)||base===key);
  if(valid&&used.has(key))duplicates.add(key);
  if(valid)used.add(key);
  results.push({file,row:valid?row:null,sub:subs.get(base)});
 }
 for(const r of results)if(duplicates.has(r.row?.key))r.row=null;
 return results;
}

export async function openBatch({db,en,send}){
 const t=(a,b)=>en?b:a;
 const state=await send({op:'list'}),index=await attachClips(catalog(db),state);
 const panel=document.createElement('dialog'),controller=new AbortController();
 panel.id='batch';panel.setAttribute('aria-labelledby','batchTitle');
 panel.innerHTML=`<div class="title"><h2 id="batchTitle">${t('Vídeos autorizados','Authorized videos')}</h2>
  <button id="batchClose">${t('Cerrar','Close')}</button></div>
  <div class="card"><strong>Instagram · @eldivis</strong><p id="ownerStatus"></p>
  <small>${t('Cada día se revisan hasta 80 publicaciones de la cuenta propia y se procesan hasta 10 Reels nuevos. El vídeo se descarta al terminar. Pausar elimina estas medidas.',
    'Every day up to 80 owner posts are checked and up to 10 new Reels processed. Video is discarded afterwards. Pausing clears these measurements.')}</small>
  <p><button id="toggleAuto"></button></p></div>
  <h3>${t('Originales de otros creadores','Other creators’ originals')}</h3>
  <p>${t('Selecciona los originales de los que tienes autorización. El nombre debe incluir la red y el identificador exacto, por ejemplo instagram_ABC123.mp4. Admite subtítulos SRT o VTT con el mismo nombre.',
   'Choose originals you have permission to analyze. Use the platform and exact ID, e.g. instagram_ABC123.mp4. You can include matching SRT or VTT files.')}</p>
  <details><summary>${t('Plantilla de nombres y enlaces','Filename and link template')}</summary>
  <p>${t('Para conservar los nombres originales, cambia la columna file de la plantilla y adjunta el TSV junto con los vídeos. Contiene enlaces del informe privado. Guárdala de forma segura.',
  'To keep original names, edit the file column and include the TSV alongside your videos. The template includes private report links. Store it securely.')}</p>
  <label>${t('Creador','Creator')}<select id="batchCreator"></select></label>
  <button id="getTemplate">${t('Descargar TSV','Download TSV')}</button></details>
  <label class="picker">${t('Elegir lote · hasta 100 vídeos','Select batch · up to 100 videos')}
  <input type="file" id="batchFiles" multiple accept=".webm,.mov,.mp4,.m4v,.srt,.vtt,.tsv"></label>
  <div id="matches"></div>
  <label class="check"><input id="authorized" type="checkbox">${t('He comprobado las correspondencias y tengo permiso para analizar estos originales y compartir sus medidas con el equipo.',
  'I have verified the matches and have permission to analyze the originals and share their measurements with the team.')}</label>
  <small>${t('Solo se guardan indicadores numéricos y una referencia cifrada por publicación durante un máximo de 365 días. Los archivos permanecen en el dispositivo.',
    'Only numeric features and an encrypted post reference are stored for up to 365 days. Files stay on this device.')}</small>
  <p><button id="runBatch" class="primary" disabled>${t('Analizar y guardar','Analyze and save')}</button></p>
  <div id="batchStatus" role="status"></div><details id="revokePanel"><summary>${t('Retirar medidas de originales','Remove measurements from original files')}</summary>
  <label>${t('Creador','Creator')}<select id="removeCreator"></select></label>
  <button id="removeBatch">${t('Retirar del aprendizaje','Remove from analysis')}</button></details>`;
 document.body.append(panel);
 const $=id=>panel.querySelector('#'+id);
 let pending=[],running=false,seq=0;
 const stop=()=>{
  if(controller.signal.aborted)return;
  controller.abort();
  if(panel.open)panel.close();
  panel.remove();
 };
 $('batchClose').onclick=stop;panel.onclose=stop;
 panel.oncancel=e=>{e.preventDefault();stop()};
 window.addEventListener('pagehide',stop,{signal:controller.signal});
 panel.showModal();
 function header(){
  const labels={paused:t('Pausado','Paused'),new:t('Pendiente de captura','Awaiting capture'),ok:t('Al día','Up to date'),empty:t('Sin Reels elegibles','No eligible Reels'),
   partial:t('Captura parcial','Partial capture'),denied:t('Revisar el acceso de Meta','Check Meta access'),unavailable:t('Origen no disponible','Source unavailable'),decoder:t('Analizador no disponible','Decoder unavailable')};
  const known=new Set(state.auto.map(r=>r[0]));
  const joined=[...index.values()].filter(r=>r.hash&&known.has(r.hash)&&r.p[2]==='instagram'&&r.p[1].toLowerCase().replace(/^@/,'')==='eldivis').length;
  $('ownerStatus').textContent=[labels[state.status],state.at?.slice(0,10),state.auto.length+t(' analizados',' analyzed'),joined+t(' con resultados de Sideqik',' matched to Sideqik')].filter(Boolean).join(' · ');
  $('toggleAuto').textContent=state.paused?t('Reactivar','Resume'):t('Pausar y borrar medidas','Pause and clear measurements');
  const removed=new Map();
  for(const r of index.values())if(r.uploaded)removed.set(r.o.n,(removed.get(r.o.n)||0)+1);
  $('revokePanel').hidden=!state.files.length;
  $('removeCreator').innerHTML=[...removed].map(([n,k])=>`<option value="${esc(n)}">${esc(n)} · ${k}</option>`).join('')+
   `<option value="">${t('Todos los originales','All original files')} · ${state.files.length}</option>`;
 }
 header();
 const names=[...new Set([...index.values()].map(r=>r.o.n))].sort();
 $('batchCreator').innerHTML=names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
 $('getTemplate').onclick=()=>{
  const text=['file\turl',...[...index.values()].filter(r=>r.o.n===$('batchCreator').value).map(r=>r.key+'.mp4\t'+new URL(r.p[4]).href)].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/tab-separated-values'}));
  a.download='Creator_videos.tsv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
 const status=msg=>{$('batchStatus').textContent=msg};
 const fail=()=>status(t('No se pudo guardar. Vuelve a abrir la ventana y comprueba el estado antes de reintentar.',
   'Could not save. Reopen this window and check the status before retrying.'));
 function buttons(){
  $('runBatch').disabled=running||!pending.length||!$('authorized').checked;
  for(const id of ['toggleAuto','batchFiles','authorized','removeBatch'])$(id).disabled=running;
 }
 $('authorized').onchange=buttons;
 $('batchFiles').onchange=async e=>{
  const files=[...e.target.files],ticket=++seq;
  pending=[];$('authorized').checked=false;buttons();status('');$('matches').replaceChildren();
  try{
   const manifests=files.filter(f=>/\.tsv$/i.test(f.name));
   if(manifests.length>1||manifests[0]?.size>2000000||files.length>201)throw Error();
   const items=matchBatch(files,index,await manifests[0]?.text());
   if(ticket!==seq)return;
   if(items.length>100)throw Error();
   pending=items.filter(x=>x.row&&!x.row.clip);
   const detail=document.createElement('details'),head=document.createElement('summary');
   head.textContent=pending.length+t(' listas de ',' ready out of ')+items.length+t(' · Ver correspondencias',' · Check matches');detail.append(head);
   for(const {file,row} of items){
    const p=document.createElement('p');
    p.textContent=file.name+' · '+(!row?t('Sin coincidencia única','No unique match'):row.o.n+' · '+row.month+' · '+row.key+(row.clip?t(' · Ya analizado',' · Already analyzed'):''));
    detail.append(p);
   }
   $('matches').append(detail);buttons();
  }catch{status(t('Revisa el TSV, los nombres y el límite de 100 vídeos.','Check the TSV, filenames and 100-video limit.'))}
 };
 $('toggleAuto').onclick=async()=>{
  const pause=!state.paused;
  if(pause&&!confirm(t('¿Pausar Instagram y eliminar sus medidas automáticas?','Pause Instagram and clear its automatic measurements?')))return;
  running=true;buttons();
  try{
   const r=await send({op:'switch',pause,revision:state.autoRev});
   state.paused=pause;state.autoRev=r.revision;state.at=r.at;state.status=pause?'paused':'new';
   if(pause){state.auto=[];for(const row of index.values())if(!row.uploaded)delete row.clip}
   header();status(t('Cambio guardado.','Change saved.'));
  }catch{fail()}finally{running=false;buttons()}
 };
 $('removeBatch').onclick=async()=>{
  const name=$('removeCreator').value,ids=name?[...index.values()].filter(r=>r.uploaded&&r.o.n===name).map(r=>r.hash):state.files.map(r=>r[0]);
  if(!ids.length||!confirm(t('¿Retirar estas medidas de los informes?','Remove these measurements from reports?')+' · '+ids.length))return;
  running=true;buttons();
  try{
   const r=await send({op:'remove',ids,revision:state.filesRev});
   state.filesRev=r.revision;
   const remove=new Set(ids);
   state.files=state.files.filter(r=>!remove.has(r[0]));
   for(const row of index.values())if(remove.has(row.hash)){delete row.clip;row.uploaded=false}
   header();status(t('Medidas retiradas. Abre de nuevo los informes para actualizar la vista.','Measurements removed. Reopen reports to refresh the view.'));
  }catch{fail()}finally{running=false;buttons()}
 };
 $('runBatch').onclick=async()=>{
  if(running||!pending.length||!$('authorized').checked)return;
  running=true;buttons();
  const rows=[],done=[],missed=[];
  for(const {file,row,sub} of pending){
   if(controller.signal.aborted)return;
   const v=document.createElement('video'),url=URL.createObjectURL(file),num=done.length+missed.length+1;
   v.muted=true;v.hidden=true;v.playsInline=true;v.preload='auto';panel.append(v);
   try{
    const c=await analyze(file,url,v,controller.signal,(i,n)=>status(t('Analizando ','Analyzing ')+num+'/'+pending.length+' · '+i+'/'+n));
    let end=null;
    if(sub&&sub.size<=1000000)try{
     const story=narrative(readCaptions(await sub.text(),c.d),c.d);
     if(story.ends)end=story.openQuestion;
    }catch{}
    rows.push(descriptors(await fingerprint(row.key),c,end));done.push(row);
   }catch{missed.push(file.name)}
   finally{v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(url)}
  }
  if(controller.signal.aborted)return;
  try{
   if(rows.length){
    const r=await send({op:'save',revision:state.filesRev,authorized:true,rows});
    state.filesRev=r.revision;state.files.push(...rows);
    done.forEach((v,i)=>{v.clip=rows[i];v.hash=v.clip[0];v.uploaded=true});
   }
   $('matches').replaceChildren();$('batchFiles').value='';$('authorized').checked=false;
   pending=[];header();
   status(rows.length+t(' guardados. Vuelve a abrir los informes para ver el análisis.',' saved. Reopen reports to see the analysis.')+
    (missed.length?t(' Sin procesar · ',' Could not process · ')+missed.join(', '):''));
  }catch{fail()}finally{running=false;buttons()}
 };
}
