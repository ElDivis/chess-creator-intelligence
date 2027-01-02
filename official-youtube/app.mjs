import {officialView} from '../reports/annual-official.mjs';
import {METRICS,isNumber,periodRange,periodStats,monthRange,sumKnown,yoy,sortRows,validateData} from './model.mjs';
const $=id=>document.getElementById(id);
const words={
 es:{heading:'Canales oficiales de YouTube',intro:'Benchmark independiente de los creadores. Compara los canales oficiales, sus mercados, formatos y evolución histórica.',ranking:'Ranking de canales',period:'Periodo',market:'Mercado',role:'Tipo',sort:'Ordenar por',search:'Buscar canal',csv:'Exportar CSV',monthly:'Comparativa mensual 2025 vs. 2026',channel:'Canal',metric:'Métrica',chartNote:'Barras positivas; valores netos exactos en la tabla.',formats:'Shorts vs. vídeos largos',formatNote:'Estimaciones de inventario móvil de vidIQ (channel_search). No equivalen al incremento del contador total de YouTube ni permiten reconstruir meses históricos. La duración media está en segundos.',outliers:'Radar de vídeos destacados',format:'Formato',sources:'Datos y metodología',method1:'Los contadores diarios son acumulados públicos de vidIQ; las variaciones se calculan entre las fechas exactas de cada periodo, sin rellenar fechas ausentes. Un descenso puede ser una corrección de contador; los vídeos netos no son necesariamente publicaciones brutas. Los suscriptores de YouTube están redondeados y la suma no mide personas únicas.',method2:'Los canales de Chess24 están excluidos. La selección de outliers no es un inventario completo. Los datos se actualizarán cuando se incorpore una nueva extracción, no en directo.',raw:'Descargar histórico JSON',rawVideos:'Descargar vídeos destacados JSON',repo:'Repositorio',all:'Todos',snapshot:'Última captura',views:'Visualizaciones',subscribers:'Suscriptores',videos:'Vídeos',netVideos:'Vídeos netos',currentSubs:'Suscriptores (total)',currentViews:'Visualizaciones (total)',currentVideos:'Vídeos (total)',coverage:'Cobertura',date:'Fecha',channels:'Canales',last:'Última observación',known:'con dato',outlierScore:'Outlier score',short:'Shorts',long:'Largos',main:'Principal',events:'Eventos',secondary:'Secundario',legacy:'Histórico · gestión por confirmar',support:'Soporte',month:'Mes',change:'Variación',viewsShort:'Vistas Shorts',viewsLong:'Vistas largos',uploadsShort:'Shorts publicados',uploadsLong:'Largos publicados',durationShort:'Dur. Shorts (s)',durationLong:'Dur. largos (s)',title:'Vídeo',published:'Publicado',likes:'Me gusta',comments:'Comentarios',engagement:'Engagement',empty:'Sin datos para esta selección.',sample:'Muestra de outliers; no representa todos los vídeos ni todos los canales.',actual:'Corte vidIQ',daily:'observaciones diarias',records:'vídeos destacados',complete:'fechas límite disponibles',missing:'Falta alguna fecha límite',range:'Ventana exacta',legacyNote:'Gestión actual por confirmar.',asOf:'Datos hasta',lastUpload:'Último vídeo según vidIQ',yoy:'Variación interanual',videoCountNote:'La suma de vídeos es cambio neto de catálogo.',period7:'Últimos 7 días',period30:'Últimos 30 días',noCoverage:'Sin datos en la ventana',reported:'Última captura de contadores',sampleNote:'Datos acumulados a la fecha de extracción. El outlier score compara con el rendimiento típico según vidIQ.',notUnique:'Suma de suscriptores, no personas únicas'},
 en:{heading:'Official YouTube channels',intro:'Independent benchmark of corporate channels. Compare markets, formats and historical performance.',ranking:'Channel ranking',period:'Period',market:'Market',role:'Type',sort:'Sort by',search:'Search channels',csv:'Export CSV',monthly:'Monthly comparison: 2025 vs. 2026',channel:'Channel',metric:'Metric',chartNote:'Positive bars; the table shows exact net changes.',formats:'Shorts vs. long-form',formatNote:'Rolling vidIQ inventory estimates (channel_search). These do not equal total YouTube counter growth or reconstruct historical months. Average duration is in seconds.',outliers:'Breakout video radar',format:'Format',sources:'Data and methodology',method1:'Daily figures are cumulative public vidIQ counters; period changes require observations on both exact boundary dates. Missing days are not filled. A decrease can be a counter correction; net video count is not necessarily gross uploads. YouTube subscribers are rounded and summed subscribers are not unique people.',method2:'Chess24 channels are excluded. The outlier selection is not an exhaustive video inventory. Data will change after a new extraction, not live.',raw:'Download historical JSON',rawVideos:'Download breakout video JSON',repo:'Repository',all:'All',snapshot:'Latest snapshot',views:'Views',subscribers:'Subscribers',videos:'Videos',netVideos:'Net videos',currentSubs:'Subscribers (total)',currentViews:'Views (total)',currentVideos:'Videos (total)',coverage:'Coverage',date:'Date',channels:'Channels',last:'Last observation',known:'with data',outlierScore:'Outlier score',short:'Shorts',long:'Long-form',main:'Main',events:'Events',secondary:'Secondary',legacy:'Legacy · management unverified',support:'Support',month:'Month',change:'Change',viewsShort:'Shorts views',viewsLong:'Long-form views',uploadsShort:'Shorts published',uploadsLong:'Long-form published',durationShort:'Avg shorts (s)',durationLong:'Avg long-form (s)',title:'Video',published:'Published',likes:'Likes',comments:'Comments',engagement:'Engagement',empty:'No data for this selection.',sample:'Outlier sample; it does not represent every video or every channel.',actual:'vidIQ snapshot',daily:'daily observations',records:'breakout videos',complete:'boundary dates available',missing:'Missing boundary date',range:'Exact window',legacyNote:'Current management unverified.',asOf:'Data through',lastUpload:'Last upload according to vidIQ',yoy:'Year-over-year change',videoCountNote:'Video count is net catalog change.',period7:'Last 7 days',period30:'Last 30 days',noCoverage:'No data for this period',reported:'Latest channel counters',sampleNote:'Lifetime counts at extraction date. Outlier score compares with typical performance according to vidIQ.',notUnique:'Sum of subscribers, not unique people'}
};
const markets={EN:['Inglés','English'],ES:['Español','Spanish'],IN:['India','India'],PT:['Portugués','Portuguese'],FR:['Francés','French'],DE:['Alemán','German'],IT:['Italiano','Italian'],PL:['Polaco','Polish'],TR:['Turco','Turkish'],RU:['Ruso','Russian'],AR:['Árabe','Arabic'],ID:['Indonesio','Indonesian'],KO:['Coreano','Korean'],NO:['Noruego','Norwegian']};
let lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'es',data,outlierData,selectedRows=[];
const t=k=>words[lang][k]??k;
const local=()=>lang==='es'?'es-ES':'en-US';
const metricLabel=(key,snapshot=false)=>key==='videos'?t(snapshot?'currentVideos':'netVideos'):key==='views'&&snapshot?t('currentViews'):key==='subscribers'&&snapshot?t('currentSubs'):t(key);
const marketLabel=k=>markets[k]?.[lang==='es'?0:1]??k;
const fmt=(n,dec=0)=>isNumber(n)?new Intl.NumberFormat(local(),{maximumFractionDigits:dec}).format(n):'—';
const pct=n=>isNumber(n)?(n>0?'+':'')+fmt(n,1)+'%':'—';
const val=(n,net=false)=>isNumber(n)?(net&&n>0?'+':'')+fmt(n):'—';
const el=(tag,content,cls)=>{let n=document.createElement(tag);if(content!==undefined&&content!==null)n.textContent=content;if(cls)n.className=cls;return n};
function options(id,items,initial){
 const select=$(id),old=select.value||initial;select.replaceChildren();
 for(const [value,title] of items){const o=el('option',title);o.value=value;select.append(o)}
 select.value=items.some(([v])=>v===old)?old:initial;
}
function head(id,labels){const r=el('tr');labels.forEach(([label,cls])=>{const th=el('th',label,cls);th.scope='col';r.append(th)});$(id).replaceChildren(r)}
function td(r,value,cls){const cell=el('td',value,cls);r.append(cell);return cell}
function linkCell(r,c,extra){
 const cell=td(r,'','text');const a=el('a',c.name);a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';cell.append(a,el('small',extra??marketLabel(c.market)+' · '+t(c.role)));return cell;
}
function empty(body,cols){const row=el('tr'),cell=td(row,t('empty'),'text muted');cell.colSpan=cols;body.append(row)}
function visibleChannels(){const q=$('query').value.toLocaleLowerCase().trim();return data.channels.filter(c=>($('market').value==='all'||c.market===$('market').value)&&($('role').value==='all'||c.role===$('role').value)&&(!q||[c.name,c.handle,marketLabel(c.market),c.id].some(x=>String(x??'').toLocaleLowerCase().includes(q))))}
function updateLabels(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-i18n]').forEach(n=>n.textContent=t(n.dataset.i18n));
 $('language').textContent=lang==='es'?'EN':'ES';
 $('source').textContent=t('actual')+' · '+data.retrievedAt;
 const monthOpts=[];
 for(let year of [2026,2025])for(let month=12;month>=1;month--) {
  const d=new Date(Date.UTC(year,month-1,1));
  monthOpts.push([year+'-'+String(month).padStart(2,'0'),new Intl.DateTimeFormat(local(),{month:'long',year:'numeric',timeZone:'UTC'}).format(d)]);
 }
 options('period',[['2026','2026'],['2025','2025'],['7d',t('period7')],['30d',t('period30')],['current',t('snapshot')],...monthOpts],'2026');
 options('market',[['all',t('all')],...Array.from(new Set(data.channels.map(c=>c.market))).map(m=>[m,marketLabel(m)])],'all');
 options('role',[['all',t('all')],...['main','events','secondary','support'].map(k=>[k,t(k)])],'all');
 options('sort',[['views',t('views')],['subscribers',t('subscribers')],['videos',t('netVideos')]],'views');
 options('metric',METRICS.map(k=>[k,metricLabel(k)]),'views');
 options('channel',data.channels.map(c=>[c.id,c.name]),data.channels[0].id);
 options('outlierFormat',[['all',t('all')],['long',t('long')],['short',t('short')]],'all');
 options('outlierSort',[['outlierScore',t('outlierScore')],['viewCount',t('views')],['vph','VPH'],['engagementRate',t('engagement')]],'outlierScore');
 $('coverage').textContent=fmt(data.channels.length)+' '+t('channels').toLowerCase()+' · '+fmt(data.channels.reduce((n,c)=>n+c.daily.length,0))+' '+t('daily')+' · '+fmt(outlierData.videos.length)+' '+t('records')+' · '+data.requestedFrom+' → '+data.requestedTo+'.';
}
function renderRanking(){
 const range=periodRange($('period').value,data.requestedTo);
 const rows=visibleChannels().map(channel=>({channel,stats:periodStats(channel,range)}));
 selectedRows=sortRows(rows,$('sort').value);
 const sums=METRICS.map(k=>sumKnown(rows.map(r=>r.stats),k));const kpis=$('kpis');kpis.replaceChildren();
 const card=(label,number,foot)=>{const box=el('div',null,'stat');box.append(el('div',label,'muted'),el('strong',number),el('div',foot,'muted'));kpis.append(box)};
 card(t('channels'),fmt(rows.length),t('actual')+' · '+data.retrievedAt);
 for(const [i,key] of METRICS.entries()){
  const s=sums[i];let foot=s.known+'/'+s.total+' '+t('known');
  if(key==='subscribers'&&!range)foot+=' · '+t('notUnique');
  card(metricLabel(key,!range),val(s.value,!!range),foot);
 }
 const labels=[[t('channel'),'text'],[metricLabel('subscribers',!range)],[metricLabel('views',!range)],[metricLabel('videos',!range)],[t('yoy')],[t('coverage')]];
 head('rankHead',labels);const b=$('rankBody');b.replaceChildren();
 if(!selectedRows.length)empty(b,labels.length);
 const metric=$('sort').value,max=Math.max(1,...selectedRows.map(r=>r.stats[metric]??0));
 for(const {channel:c,stats:s} of selectedRows){
  const r=el('tr');linkCell(r,c);
  for(const key of METRICS){
   const cell=td(r,val(s[key],!!range),s[key]<0?'neg':'');
   if(key===metric&&isNumber(s[key])&&s[key]>0){
    const bar=el('div',null,'bar'),fill=el('span');fill.style.width=(100*s[key]/max)+'%';bar.append(fill);cell.append(bar);
   }
  }
  const p25=periodStats(c,periodRange('2025',data.requestedTo)),p26=periodStats(c,periodRange('2026',data.requestedTo));
  const y=yoy(p26[metric],p25[metric]);td(r,pct(y),isNumber(y)?y>=0?'pos':'neg':'');
  td(r,range?(s.coverage==='boundaries'?t('complete'):t('missing')):(c.current.asOf??'—'),'coverage');
  b.append(r);
 }
 $('rankNote').textContent=(range?t('range')+': '+range.start+' → '+range.end+'. ':t('reported')+'. ')+t('yoy')+' = 2026 vs. 2025 ('+metricLabel(metric)+'). '+t('videoCountNote');
}
function renderMonthly(){
 const c=data.channels.find(c=>c.id===$('channel').value);if(!c)return;
 const key=$('metric').value,months=Array.from({length:12},(_,i)=>i+1).map(m=>{
  const y25=periodStats(c,monthRange(2025,m)),y26=periodStats(c,monthRange(2026,m));
  return {label:new Intl.DateTimeFormat(local(),{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m-1,1))),a:y25[key],b:y26[key]};
 });
 const top=Math.max(1,...months.flatMap(m=>[m.a??0,m.b??0]));const chart=$('chart');chart.replaceChildren();
 head('monthHead',[[t('month'),'text'],['2025'],['2026'],[t('change')]]);
 const body=$('monthBody');body.replaceChildren();
 for(const m of months){
  const r=el('tr');td(r,m.label,'text');td(r,val(m.a,true),m.a<0?'neg':'');td(r,val(m.b,true),m.b<0?'neg':'');td(r,pct(yoy(m.b,m.a)));body.append(r);
  const line=el('div',null,'chartrow'),track=el('div',null,'track'),b1=el('div',null,'series y25'),b2=el('div',null,'series y26');
  b1.style.width=100*Math.max(0,m.a??0)/top+'%';b2.style.width=100*Math.max(0,m.b??0)/top+'%';
  b1.title='2025: '+val(m.a,true);b2.title='2026: '+val(m.b,true);track.append(b1,b2);
  line.append(el('span',m.label.toUpperCase()),track,el('span',fmt(m.b),'muted'));chart.append(line);
 }
 $('channelNote').textContent=c.name+' · '+fmt(c.daily.length)+' '+t('daily')+' · '+t('asOf')+' '+(c.current.asOf??'—')+(c.role==='legacy'?' · '+t('legacyNote'):'');
}
function renderFormats(){
 const body=$('formatBody');body.replaceChildren();const period=$('formatWindow').value;
 const labels=[[t('channel'),'text'],[t('viewsShort')],[t('viewsLong')],[t('uploadsShort')],[t('uploadsLong')],[t('durationShort')],[t('durationLong')]];
 head('formatHead',labels);
 const rows=visibleChannels().map(c=>({c,s:c.formatSnapshot?.metrics?.[period]})).sort((a,b)=>(b.s?.short?.views??-1)-(a.s?.short?.views??-1));
 if(!rows.length)empty(body,labels.length);
 for(const {c,s} of rows){const r=el('tr');linkCell(r,c);td(r,fmt(s?.short?.views));td(r,fmt(s?.long?.views));td(r,fmt(s?.short?.uploads));td(r,fmt(s?.long?.uploads));td(r,fmt(s?.short?.averageDurationSeconds,1));td(r,fmt(s?.long?.averageDurationSeconds,1));body.append(r)}
}
function renderVideos(){
 const body=$('videoBody');body.replaceChildren();const ids=new Set(visibleChannels().map(c=>c.id)),format=$('outlierFormat').value,key=$('outlierSort').value;
 const items=outlierData.videos.filter(v=>ids.has(v.channelId)&&(format==='all'||v.formats.includes(format))).sort((a,b)=>(b[key]??-1)-(a[key]??-1));
 const labels=[[t('title'),'text'],[t('channel'),'text'],[t('format'),'text'],[t('published')],[t('views')],[t('outlierScore')],['VPH'],[t('likes')],[t('comments')],[t('engagement')]];
 head('videoHead',labels);if(!items.length)empty(body,labels.length);
 for(const v of items){
  const r=el('tr'),cell=td(r,'','text video-title'),a=el('a',v.title);
  a.href='https://www.youtube.com/watch?v='+v.id;a.target='_blank';a.rel='noopener noreferrer';cell.append(a);
  const c=data.channels.find(c=>c.id===v.channelId);td(r,c?.name??v.channelId,'text');td(r,v.formats.map(t).join(' / '),'text');td(r,v.publishedAt?.slice(0,10)??'—');
  td(r,fmt(v.viewCount));td(r,isNumber(v.outlierScore)?fmt(v.outlierScore,2)+'×':'—');td(r,fmt(v.vph,1));td(r,fmt(v.likeCount));td(r,fmt(v.commentCount));td(r,isNumber(v.engagementRate)?fmt(v.engagementRate*100,2)+'%':'—');body.append(r);
 }
 $('videoNote').textContent=fmt(items.length)+' / '+fmt(outlierData.videos.length)+' · '+t('sample')+' '+t('sampleNote');
}
function render(){
 renderRanking();renderMonthly();renderFormats();renderVideos();
 const en=lang==='en';
 const previous=$('reviewMarket').value || 'all';
 const teams=[...new Set(data.channels.map(c=>c.market))];
 options('reviewMarket',[['all',t('all')],...teams.map(k=>[k,marketLabel(k)])],previous);
 const selected=previous==='all'?teams:[previous];
 $('reviewTitle').textContent=en?'2025–2026 · Team decisions':'2025–2026 · Prioridades por equipo';
 $('reviewPrint').textContent=en?'Print team review / PDF':'Imprimir informe / PDF';
 $('reviewBody').innerHTML=selected.length?officialView(data,outlierData,selected,en):'';
}
$('reviewPrint').onclick=()=>{
 document.body.classList.add('review-print');
 window.print();
};
window.addEventListener('afterprint',()=>document.body.classList.remove('review-print'));
function safeCsv(v){let s=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function exportCSV(){
 const range=periodRange($('period').value,data.requestedTo);
 const records=[['channel_id','channel_name','market','role','period','start','end','subscribers','views','net_videos_or_total','coverage','snapshot_date','source']];
 for(const {channel:c,stats:s} of selectedRows)records.push([c.id,c.name,c.market,c.role,$('period').value,range?.start,range?.end,s.subscribers,s.views,s.videos,s.coverage,c.current.asOf,'vidIQ channel_stats']);
 const blob=new Blob(['\uFEFF'+records.map(r=>r.map(safeCsv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=el('a');a.href=URL.createObjectURL(blob);a.download='chesscom-official-'+$('period').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function init(){
 try{
  const responses=await Promise.all([fetch('./data.json'),fetch('./outliers.json')]);
  if(responses.some(r=>!r.ok))throw Error('HTTP '+responses.map(r=>r.status).join('/'));
  [data,outlierData]=await Promise.all(responses.map(r=>r.json()));
  validateData(data,outlierData);updateLabels();render();$('content').hidden=false;$('loading').hidden=true;
  $('language').addEventListener('click',()=>{lang=lang==='es'?'en':'es';updateLabels();render()});
  for(const id of ['period','market','role','sort'])$(id).addEventListener('change',render);
  $('query').addEventListener('input',render);
  for(const id of ['channel','metric'])$(id).addEventListener('change',renderMonthly);
  $('formatWindow').addEventListener('change',renderFormats);
  for(const id of ['outlierFormat','outlierSort'])$(id).addEventListener('change',renderVideos);
  $('reviewMarket').addEventListener('change',render);
  $('csv').addEventListener('click',exportCSV);
 }catch(e){$('loading').textContent='Error loading vidIQ data / Error al cargar datos: '+e.message;console.error(e)}
}
init();
