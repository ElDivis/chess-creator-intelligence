/* Chess Creator Intelligence · Executive Reports v1
 * Data-driven, deterministic commentary. No invented trend baselines.
 * Private TikTok data is fetched after same-origin cookie auth, never embedded in HTML.
 */
(() => {
"use strict";
const $=id=>document.getElementById(id);
const creators=Array.isArray(REPORT_DATA?.creators)?REPORT_DATA.creators:[];
const meta=REPORT_DATA?.meta||{};
const instagramHandle={
 "El Divis":"eldivis","Pepe Cuenca":"pepe_cuenca","Rey Enigma":"rey.enigma",
 "Ajedrez con Miguelito":"miguelsantosrz","Tactiquero":"tactiquero",
 "Alba de Lomas":"albadelomass","Sergio Chero":"ajedrezsergiochero",
 "Spider Ibarra":"gmspideribarra","Faustino Oro":"faustioro",
 "Carton Master":"cartonmaster64","Chess.com ES":"chesscom_es",
 "Reydama":"reydamaoficial","ReyDama":"reydamaoficial"
};
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const int=x=>typeof x==="number"&&Number.isFinite(x);
const fmt=x=>int(x)?new Intl.NumberFormat("es-ES").format(x):"No disponible";
const signed=x=>int(x)?(x>0?"+":"")+fmt(x):"No disponible";
const percent=x=>int(x)?(x>0?"+":"")+new Intl.NumberFormat("es-ES",{maximumFractionDigits:1}).format(x)+" %":"No disponible";
const monthNames=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const labelPeriod=p=>p==="7"?"7 días":p==="30"?"30 días":"2026 acumulado";
const readableDate=x=>x?new Date(String(x).length===10?x+"T12:00:00":x).toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"}):"Sin fecha";
const numCell=x=>int(x)?fmt(x):"—";
const row=(name,value,context="")=>'<tr><td>'+esc(name)+'</td><td class="num">'+esc(value)+'</td><td>'+esc(context)+'</td></tr>';
const table=(headers,rows)=>'<table><thead><tr>'+headers.map((h,i)=>'<th'+(i===1?' class="num"':'')+'>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table>';
const section=(id,title,html)=>'<section class="report-section"><div class="section-index">'+esc(id)+'</div><h3>'+esc(title)+'</h3>'+html+'</section>';
const kpi=(name,value,note)=>'<div class="kpi"><small>'+esc(name)+'</small><strong>'+esc(value)+'</strong><em>'+esc(note)+'</em></div>';
const callout=(heading,text)=>'<div class="tile"><h4>'+esc(heading)+'</h4><p>'+esc(text)+'</p></div>';
const textBullet=items=>'<ul class="bullet">'+items.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul>';
const url=x=>/^https:\/\/(www\.)?(youtube\.com|youtu\.be|tiktok\.com|instagram\.com)\//.test(String(x||""))?String(x):"";
function creatorById(id){return creators.find(c=>c.id===id)||null;}
function ytTrend(c,p) {
 const rec=YOUTUBE_TRENDS?.channels?.[c.id];
 const value=rec?.deltas?.[p]?.subs;
 return int(value)?value:null;
}
function igTrend(c,p) {
 const name=instagramHandle[String(c.name||"").trim()]||instagramHandle[String(c.name||"").trim().replace(/\bDe\b/g,"de")];
 if(!name)return {handle:null,rec:null,delta:null};
 const rec=INSTAGRAM_TRENDS?.profiles?.[name]||null;
 const x=rec?.deltas?.[p]?.value;
 return {handle:name,rec,delta:int(x)?x:null};
}
function monthlyBars(c){
 const v=Array.isArray(c.months)?c.months:[];
 if(!v.length)return '<div class="empty">Sin serie mensual comparable.</div>';
 const max=Math.max(1,...v.filter(int));
 return '<div class="bars">'+v.map((n,i)=>'<div class="bar-wrap" title="'+esc(monthNames[i]+': '+fmt(n))+'"><div class="bar-base"><div class="bar-fill" style="height:'+(int(n)?Math.max(2,Math.round(n/max*100)):0)+'%"></div></div><div class="bar-label">'+esc(monthNames[i])+'</div></div>').join("")+'</div>';
}
const reportHeader=(title,subtitle,period)=>'<header class="report-head"><div><div class="report-brand">♟ CHESS CREATOR INTELLIGENCE <span class="pill">INTERNAL · PARTNERSHIPS</span></div><h2>'+esc(title)+'</h2><div class="scope">'+esc(subtitle)+'</div></div><div class="report-meta">EXECUTIVE INTELLIGENCE REPORT<br>'+esc(labelPeriod(period))+'<br>Emitido: '+esc(readableDate(new Date().toISOString().slice(0,10)))+'</div></header>';
const methodology=(items)=>'<div class="method"><strong>Fuentes, período y límites de interpretación</strong>'+items.map(x=>'<p>• '+esc(x)+'</p>').join("")+'<p>El informe se genera mediante reglas explicables a partir de datos existentes; las observaciones editoriales son hipótesis, no predicciones ni mediciones causales. No confundir vistas acumuladas de vídeos con vistas ganadas durante un período.</p></div>';
const footer=()=>'<div class="report-footer"><span>CHESS CREATOR INTELLIGENCE · PARTNERSHIPS</span><span>Confidencial para distribución interna autorizada</span></div>';
const analystNote=()=>{const note=$("comment").value.trim();return note?section("PERSPECTIVA DEL ANALISTA","Comentario editorial",'<div class="analysis"><strong>Interpretación del analista · no es una métrica</strong><br>'+esc(note).replace(/\n/g,"<br>")+'</div>'):"";};
let lastSummary="";

const yoyIndex=new Map((YOUTUBE_YOY?.channels||[]).map(c=>[c.id,c]));
function yoyFor(c){
 const d=yoyIndex.get(c.id),a=d?.months2025||[],b=d?.months2026||[];
 const ok=a.length===10&&b.length===10&&a.every(x=>Number.isFinite(x.views))&&b.every(x=>Number.isFinite(x.views));
 if(!ok)return{complete:false,source:d};
 const x=a.reduce((n,v)=>n+v.views,0),y=b.reduce((n,v)=>n+v.views,0);
 return {complete:true,source:d,x,y,delta:y-x,change:x>0?(y-x)/x*100:null};
}
function yoyCreatorSection(c){
 const q=yoyFor(c),d=q.source;
 if(!q.complete)return section("01C / YOY","Comparación interanual · mismos meses",'<div class="empty">El canal no dispone de los diez meses completos en ambos años. No se infiere crecimiento ni se considera cero el período ausente.</div><p class="notice"><a href="/youtube-comparison.html?scope=creator&creator='+encodeURIComponent(c.id)+'">Abrir comparador interactivo</a></p>');
 const peaks=d.months2025.map((m,i)=>({i,prev:m.views,next:d.months2026[i].views}));const max=Math.max(1,...peaks.flatMap(x=>[x.prev,x.next]).filter(v=>Number.isFinite(v)&&v>0));
 const bars='<div class="bars" style="gap:10px">'+peaks.map(v=>'<div class="bar-wrap"><div style="display:flex;align-items:end;gap:2px;height:95px;background:#edf4f5;border-radius:4px 4px 0 0;padding:2px"><div title="2025: '+fmt(v.prev)+'" style="width:50%;height:'+(v.prev>0?Math.max(2,100*v.prev/max):0)+'%;background:#5a79b4;border-radius:3px 3px 0 0"></div><div title="2026: '+fmt(v.next)+'" style="width:50%;height:'+(v.next>0?Math.max(2,100*v.next/max):0)+'%;background:#148a79;border-radius:3px 3px 0 0"></div></div><div class="bar-label">'+monthNames[v.i]+'</div></div>').join("")+'</div>';
 const note=q.change!==null?'Variación interanual de los mismos diez meses: '+percent(q.change)+'.':'La base 2025 no es positiva; la variación porcentual no es interpretable.';
 return section("01C / YOY","Comparación enero–octubre · 2025 vs 2026",
 '<div class="kpis">'+kpi("2025 · ene–oct",fmt(q.x),"Vistas ganadas · vidIQ")+kpi("2026 · ene–oct",fmt(q.y),"Vistas ganadas · vidIQ")+kpi("YoY",q.change!==null?percent(q.change):"—","Mismo período de calendario")+kpi("Δ "+(q.delta>=0?"+":"−"),fmt(Math.abs(q.delta)),"Variación absoluta")+'</div>'+
 '<div class="analysis">'+esc(note)+'</div><p class="notice">2025 utiliza cierres mensuales recalculados; 2026, los cierres vidIQ del panel. Cambios del contador público, no vistas de vídeos estrenados.</p>'+
 '<div style="font-size:10px;color:#516271">2025 <span style="display:inline-block;width:9px;height:9px;background:#5a79b4"></span>　2026 <span style="display:inline-block;width:9px;height:9px;background:#148a79"></span></div>'+bars+
 '<p class="notice"><a href="/youtube-comparison.html?scope=creator&creator='+encodeURIComponent(c.id)+'">Ver gráfico mensual ampliado y rankings</a></p>');
}
function yoyMarketSection(){
 const d=YOUTUBE_YOY,valid=(d?.channels||[]).filter(c=>c.comparability==="complete"),total=d?.aggregate;
 const ordered=valid.filter(c=>Number.isFinite(c.viewsYoY)).sort((a,b)=>b.viewsYoY-a.viewsYoY);
 const top=ordered.slice(0,7).map(c=>'<tr><td>'+esc(c.name)+'</td><td class="num">'+fmt(c.views2025)+'</td><td class="num">'+fmt(c.views2026)+'</td><td class="num">'+percent(c.viewsYoY)+'</td></tr>').join("");
 return section("01C / YOY","Enero–octubre · 2025 frente a 2026",
 '<div class="kpis">'+kpi("Canales comparables",fmt(valid.length)+"/"+fmt(d.rosterCount),"Misma cohorte en ambos años")+kpi("2025 · ene–oct",fmt(total.views2025),"Vistas de la cohorte")+kpi("2026 · ene–oct",fmt(total.views2026),"Vistas de la cohorte")+kpi("YoY",percent(total.viewsYoY),"Suma sobre la misma cohorte")+'</div>'+
 '<div class="analysis">Comparación de períodos idénticos para los canales con diez meses válidos en ambos años. No extrapolamos los seis canales que carecen de serie completa.</div>'+
 '<h4>Creadores con mejor variación relativa verificable</h4><table><thead><tr><th>Canal</th><th class="num">2025</th><th class="num">2026</th><th class="num">YoY</th></tr></thead><tbody>'+top+'</tbody></table>'+
 '<p class="notice">Las revisiones negativas de contadores no se interpretan como pérdida de interés. La clasificación solo incluye bases 2025 positivas. <a href="/youtube-comparison.html">Explorar los '+d.rosterCount+' canales y sus gráficos</a></p>');
}


const historyIndex=new Map((YOUTUBE_MULTIYEAR?.channels||[]).map(c=>[c.id,c]));
const historicStatus=y=>y?.quality==="complete"&&int(y.views)?"complete":y?.quality||"pending_credits";
const historicValue=y=>historicStatus(y)==="complete"?fmt(y.views):"—";
function creatorHistoric(c){
 const history=historyIndex.get(c.id);
 if(!history)return '<div class="empty">Sin histórico plurianual recuperado.</div>';
 const rows=(history.years||[]).map(y=>row(String(y.year),historicValue(y),historicStatus(y)==="complete"?
  'vidIQ · año completo':
  historicStatus(y)==="partial"?'Cobertura parcial; no comparable':
  historicStatus(y)==="unavailable"?'Sin datos históricos':
  historicStatus(y)==="failed"?'Consulta rechazada (sin créditos)':
  'Pendiente (créditos vidIQ agotados)'));
 const y24=history.years.find(x=>x.year===2024),y25=history.years.find(x=>x.year===2025);
 const change=historicStatus(y24)==="complete"&&historicStatus(y25)==="complete"&&y24.views>0?
   (y25.views/y24.views-1)*100:null;
 const years=history.years||[];
 const highest=Math.max(1,...years.filter(y=>historicStatus(y)==="complete"&&y.views>0).map(y=>y.views));
 const annualChart='<div class="bars" aria-label="Histórico anual de visualizaciones">'+years.map(y=>'<div class="bar-wrap" title="'+esc(String(y.year)+": "+(historicStatus(y)==="complete"?fmt(y.views):"Sin datos comparables"))+'"><div class="bar-base"><div class="bar-fill" style="height:'+(historicStatus(y)==="complete"&&y.views>0?Math.max(2,Math.round(y.views/highest*100)):0)+'%"></div></div><div class="bar-label">'+esc(y.year)+'</div></div>').join("")+'</div>';
 const sectionIntro=change!==null?
  'Comparación 2025 frente a 2024: '+percent(change)+'. Cambio interanual observado en el contador público; no implica causalidad.':
  'No hay dos años completos consecutivos suficientes para calcular variación interanual fiable.';
 return '<div class="analysis">'+esc(sectionIntro)+'</div>'+annualChart+
 table(["Año","Vistas ganadas","Cobertura"],rows)+
 '<p class="notice">2026 no se compara aún con años completos; las cifras 2026 del panel son parciales. Las revisiones y eliminaciones pueden producir deltas negativos. Los años incompletos no se consideran cero.</p>';
}
function marketHistoric(){
 const all=(YOUTUBE_MULTIYEAR?.channels||[]).map(c=>({c,y24:c.years?.find(y=>y.year===2024),y25:c.years?.find(y=>y.year===2025)}));
 const ready=all.filter(x=>historicStatus(x.y24)==="complete"&&historicStatus(x.y25)==="complete"&&x.y24.views>0).sort((a,b)=>b.y25.views-a.y25.views);
 const rowItems=ready.slice(0,18).map(x=>'<tr><td>'+esc(x.c.name)+'</td><td class="num">'+fmt(x.y24.views)+'</td><td class="num">'+fmt(x.y25.views)+'</td><td class="num">'+percent((x.y25.views/x.y24.views-1)*100)+'</td></tr>');
 const headers='<table><thead><tr><th>Canal</th><th class="num">2024</th><th class="num">2025</th><th class="num">YoY</th></tr></thead><tbody>'+rowItems.join("")+'</tbody></table>';
 const missing=all.length-ready.length;
 return '<div class="analysis">'+esc(ready.length+' canales con 2024 y 2025 completos y comparables de los '+all.length+' monitorizados. '+missing+' carecen al menos de una anualidad válida.')+'</div>'+
 (ready.length?headers:'<div class="empty">Todavía no hay pares históricos verificables.</div>')+
 '<p class="notice">Se consultaron los '+all.length+' canales (2022–2025). La clasificación exige ambos años completos y excluye años parciales o sin registros. Los períodos sin datos NO se contabilizan como cero.</p>';
}

function buildCreator(c,p,tiktok){
 const trendYT=ytTrend(c,p);
 const ig=igTrend(c,p);
 const validMonth=int(c.monthOverMonth)&&c.months?.length>1;
 const periodMetric=p==="7"?c.v7:p==="30"?c.v30:c.ytd;
 const periodName=p==="ytd"?"Vistas 2026 hasta cierre de datos":"Vistas ganadas según vidIQ · "+labelPeriod(p);
 const periodValue=int(periodMetric)?fmt(periodMetric):"No disponible";
 const metricNote=p==="ytd"?"Histórico vidIQ · "+(meta.through||"sin fecha"):p==="7"||p==="30"?"Corte vidIQ · "+(c.growthAsOf||meta.growthAsOf||"sin fecha"):"";
 const recentSubs=p==="7"?c.subs7:p==="30"?c.subs30:c.subsYtd;
 const observed=validMonth?(c.monthOverMonth>=10?"aceleración significativa":c.monthOverMonth<=-10?"desaceleración significativa":"evolución relativamente estable"):"cambio mensual no concluyente";
 const trendName=validMonth?percent(c.monthOverMonth):"Sin comparación";
 const insight=[];
 if(validMonth)insight.push("Las vistas mensuales muestran "+observed+" ("+percent(c.monthOverMonth)+" entre los dos últimos meses completos comparables según vidIQ).");
 else insight.push("No hay suficientes datos mensuales comparables para afirmar aceleración o desaceleración.");
 if(p==="7"||p==="30"){
   if(int(recentSubs))insight.push("El cambio observado de suscriptores en "+labelPeriod(p)+" es "+signed(recentSubs)+". Los contadores públicos pueden estar redondeados.");
   if(trendYT!==null)insight.push("La serie diaria de YouTube confirma una variación de "+signed(trendYT)+" suscriptores en "+labelPeriod(p)+".");
   else insight.push("Todavía no existe una base diaria suficiente en la API de YouTube para contrastar ese horizonte. No se infiere crecimiento diario.");
 }
 const fmtFresh=c.formatFresh;
 if(fmtFresh?.short&&fmtFresh?.long){
   const shorts=fmtFresh.short,largos=fmtFresh.long;
   insight.push("Muestra de publicaciones recientes: "+fmt(shorts.uploads)+" Shorts y "+fmt(largos.uploads)+" vídeos largos. Sus visualizaciones son acumuladas, no ganadas en la ventana.");
 }
 lastSummary=c.name+" | "+labelPeriod(p)+": "+(int(periodMetric)?fmt(periodMetric)+" vistas registradas (vidIQ)":"vistas no disponibles")+". "+(validMonth?"Variación entre meses: "+percent(c.monthOverMonth)+". ":"")+insight.join(" ");
 const ytKpis='<div class="kpis">'+
   kpi(periodName,periodValue,metricNote)+
   kpi("Suscriptores actuales · vidIQ",fmt(c.subs),"Contador acumulado")+
   kpi("Cambio suscriptores · "+labelPeriod(p),signed(recentSubs),"vidIQ; no equivale a altas netas exactas")+
   kpi("Última variación mensual",trendName,"Meses completos; no es una predicción")+
 '</div>';
 const monthly=section("01 / AUDIENCIA","Rendimiento de YouTube",ytKpis+'<div class="grid2">'+callout("Lectura de tendencia",validMonth?"La última comparación mensual registra "+percent(c.monthOverMonth)+". Conviene evaluar continuidad y volumen de publicaciones antes de atribuir causas.":"Los datos disponibles no permiten una comparación mensual fiable.")+callout("Volumen acumulado",fmt(c.views)+" vistas y "+fmt(c.videos)+" vídeos registrados. Estos contadores NO son actividad del período seleccionado.")+'</div><div style="margin-top:19px"><h4>Serie mensual de vistas · vidIQ</h4>'+monthlyBars(c)+'</div>');
 let formatHtml='<div class="empty">No existe desglose reciente verificable por formato para este canal.</div>';
 if(fmtFresh){
 const typeRows=[["Shorts",fmtFresh.short],["Largos",fmtFresh.long],["Directos",fmtFresh.live]].filter(x=>x[1]).map(([name,x])=>row(name,fmt(x.uploads)+" publicados",fmt(x.views)+" vistas acumuladas"+(x.partial?" · muestra parcial":"")));
 formatHtml=table(["Formato","Publicaciones","Rendimiento de publicaciones recientes"],typeRows)+
 '<p class="notice">Vídeos publicados entre '+esc(fmtFresh.windowStart||"fecha no disponible")+' y '+esc(fmtFresh.capturedAt||"fecha no disponible")+'. Las vistas mostradas son acumuladas a la captura, no vistas ganadas en 30 días.</p>';
 }
 const longHistory=section("01B / HISTÓRICO","Evolución histórica · 2022–2025",creatorHistoric(c));
 const sources=section("02 / CONTENIDO","Mix de formatos y publicaciones",formatHtml);
 let igCards=ig.rec?'<div class="kpis">'+kpi("Seguidores Instagram",fmt(ig.rec.followers),"Captura "+(INSTAGRAM_TRENDS?.capturedAt||"sin fecha"))+kpi("Variación Instagram · "+labelPeriod(p),p==="ytd"?"No disponible":signed(ig.delta),"Solo si existe captura base válida")+'</div>':'<div class="empty">No hay un perfil de Instagram asociado de forma verificable en la tabla de correspondencias. No se realiza una vinculación automática por nombre.</div>';
 if(c.name==="Reydama" && INSTAGRAM_REYDAMA_MANUAL?.status==="provisional_manual"){
   const manual=INSTAGRAM_REYDAMA_MANUAL,m=manual.counts||{};
   const top1Share=int(m.top1ShareApprox)?(m.top1ShareApprox*100).toFixed(1).replace(".",","):null;
   const top3Share=int(m.top3ShareApprox)?(m.top3ShareApprox*100).toFixed(1).replace(".",","):null;
   igCards+='<div class="analysis"><strong>Estimación manual · Instagram @reydamaoficial · NO API oficial</strong><br>Reels identificados por el usuario como publicados en 2026. Contadores acumulados observados en 16 capturas el 11/11/2026; no representan vistas ganadas durante 2026, ni en los últimos 30 días.</div>'+
   '<div class="kpis">'+
   kpi("Reels observados",fmt(m.videos),"16 capturas · muestra pendiente de cotejar por ID")+
   kpi("Vistas acumuladas · muestra",int(m.totalViewsApprox)?"≈ "+fmt(m.totalViewsApprox):"No disponible","Suma aproximada, no audiencia única")+
   kpi("Mediana por Reel",fmt(m.medianViews),"Vistas acumuladas de cada publicación")+
   kpi("Reels con 10.000+ vistas",fmt(m.atLeast10000),"No equivale a reproducciones nuevas")+
   '</div><div class="grid2">'+
   callout("Potencial viral observado","Los cinco Reels más vistos registran aproximadamente "+(m.top5ViewsApprox||[]).map(x=>fmt(x)).join(" · ")+" visualizaciones. El mayor supone "+(top1Share||"un porcentaje no calculable")+" % y los tres mayores "+(top3Share||"un porcentaje no calculable")+" % de la suma de la muestra.")+
   callout("Lectura de consistencia","La mediana es "+fmt(m.medianViews)+" vistas frente a una media de aproximadamente "+fmt(Math.round(m.meanViewsApprox||0))+". Los vídeos destacados elevan considerablemente la media; la mediana describe mejor el resultado típico. No pueden deducirse mejoras temporales sin fechas individuales.")+'</div>'+
   '<p class="notice">Origen: transcripción manual de 124 contadores visibles facilitados por el usuario, con valores K redondeados. Las fechas individuales no están verificadas. Estos datos no sustituyen a las métricas de Meta Graph API ni se suman a los contadores de TikTok o YouTube.</p>';
   insight.push("En Instagram, la muestra manual de 124 Reels de 2026 (según el usuario) presenta una mediana de "+fmt(m.medianViews)+" vistas y "+fmt(m.atLeast10000)+" piezas con 10.000 o más. Los resultados son acumulados, no una curva de crecimiento.");
 }
 let tikTokHtml='<div class="empty">TikTok: no se atribuyen cifras sin consentimiento y correspondencia de cuenta. El directorio de perfiles no equivale a cobertura analítica.</div>';
 if(c.name==="El Divis"){
   if(tiktok?.connected){const deltaTT=p==="7"?tiktok.profileGrowth?.["7"]:p==="30"?tiktok.profileGrowth?.["30"]:null;
     tikTokHtml='<div class="kpis">'+kpi("Seguidores TikTok",fmt(tiktok.profile?.followers),"API oficial · @el_divis")+
     kpi("Vídeos recuperados",fmt(tiktok.videoCount),tiktok.hasMore?"Cobertura parcial":"Paginación completa")+
     kpi("Mediana de vistas",fmt(tiktok.medianViews),"Vistas acumuladas por vídeo")+
     kpi("Cambio seguidores · "+labelPeriod(p),p==="ytd"?"No disponible":signed(deltaTT),"Solo con capturas comparables")+'</div>'+
     '<p class="notice">Fuente: TikTok Display API, Sandbox, captura '+esc(tiktok.date||"sin fecha")+'. Este bloque se recupera bajo sesión autorizada y solo se incluye en el PDF que tú guardes.</p>';
   } else tikTokHtml='<div class="empty">Para incorporar TikTok de @el_divis, inicia sesión en la sección TikTok del dashboard y vuelve a generar el informe.</div>';
 }
 if(c.name==="Reydama" && TIKTOK_REYDAMA_MANUAL?.status==="provisional_manual"){
   const manual=TIKTOK_REYDAMA_MANUAL,m=manual.counts||{},n=m.videos||0;
   const totalShare=int(m.top1ShareApprox)?Math.round(m.top1ShareApprox*1000)/10:null;
   const top3Share=int(m.top3ShareApprox)?Math.round(m.top3ShareApprox*1000)/10:null;
   tikTokHtml='<div class="analysis"><strong>Estimación manual · TikTok @reydamayt · NO API oficial</strong><br>Contadores acumulados transcritos de 7 capturas aportadas el 11/11/2026; no equivalen a visualizaciones obtenidas durante 2025, 2026 ni los últimos 30 días.</div>'+
   '<div class="kpis">'+
     kpi("Vídeos observados",fmt(n),"7 capturas de pantalla; no inventario certificado")+
     kpi("Vistas acumuladas · muestra",int(m.totalViewsApprox)?"≈ "+fmt(m.totalViewsApprox):"No disponible","Suma aproximada de contadores, NO vistas del período")+
     kpi("Mediana de vistas",fmt(m.medianViews),"Más robusta que la media ante vídeos virales")+
     kpi("Vídeos con al menos 10.000 vistas",fmt(m.above10000),"Según contadores visibles")+'</div>'+
   '<div class="grid2">'+
      callout("Distribución concentrada","Excluido el vídeo fijado de 2020, el vídeo más visto de la muestra presenta aproximadamente "+fmt(m.top5ViewsApprox?.[0])+" vistas y representa "+(totalShare===null?"una parte no calculable":totalShare+" %")+" de la suma aproximada. Los tres mayores suman "+(top3Share===null?"una proporción no disponible":top3Share+" %")+". El rendimiento típico es bastante inferior a estos casos destacados.")+
      callout("Alcance 2025–2026","Se excluye expresamente un vídeo fijado de 2020, con aproximadamente 1,4 millones de vistas. Las otras 119 tarjetas corresponden a 2025–2026 según el usuario; sin fechas individuales no se pueden separar ambos años ni inferir crecimiento cronológico.")+'</div>'+
   '<p class="notice">Origen: fotografías del usuario y lectura manual de 120 tarjetas; 119 incluidas tras excluir el vídeo de 2020. Los contadores expresados en K/M están redondeados. Esta estimación es independiente de la API oficial y se excluye de los rankings competitivos automáticos.</p>';
   insight.push("Tras excluir el vídeo fijado de 2020, las 119 publicaciones de 2025–2026 identificadas por el usuario acumulan aproximadamente "+fmt(m.totalViewsApprox)+" vistas; la mediana es "+fmt(m.medianViews)+" y el mayor vídeo incluido alcanza aproximadamente "+fmt(m.top5ViewsApprox?.[0])+". Esto describe una distribución desigual, no una evolución anual.");
 }
 const channels=section("03 / MULTIPLATAFORMA","Cobertura y señales verificables",'<h4>Instagram</h4>'+igCards+'<h4 style="margin-top:18px">TikTok</h4>'+tikTokHtml+'<h4 style="margin-top:18px">Twitch</h4><div class="empty">La fuente Twitch no está normalizada por identidad de creador en este informe. Se omiten métricas en lugar de atribuir emisiones o espectadores a otra cuenta.</div>');
 const next=[];
 if(validMonth&&c.monthOverMonth>=10)next.push("Explorar los contenidos y formatos asociados al repunte, identificando piezas replicables antes de ampliar inversión.");
 else if(validMonth&&c.monthOverMonth<=-10)next.push("Revisar cadencia de publicación y mezcla de formatos antes de interpretar la caída como pérdida estructural de audiencia.");
 else next.push("Mantener observación durante las próximas capturas para distinguir una tendencia real de la variación puntual.");
 if(!int(ig.delta))next.push("Completar el histórico de Instagram y no presentar todavía evolución de seguidores en ese canal.");
 if(!int(trendYT))next.push("Contrastar las variaciones de vidIQ con una serie diaria de YouTube suficientemente extensa.");
 next.push("Definir un experimento de contenido con objetivo, fecha de publicación y evaluación posterior de 7 y 30 días.");
 const conclusion=section("04 / EXECUTIVE VIEW","Conclusiones y recomendación",'<div class="analysis">'+esc(insight.join(" "))+'</div><h4>Acciones recomendadas</h4>'+textBullet(next));
 const caveats=[
 "YouTube: histórico vidIQ, última fecha "+(meta.through||"no disponible")+". Variación 7/30 de vidIQ capturada "+(c.growthAsOf||meta.growthAsOf||"sin fecha")+".",
 "Los contadores actuales de YouTube por API y los históricos vidIQ pueden tener distintos cortes; no se suman ni se presentan como la misma serie.",
 "Instagram: "+(ig.rec?"captura Meta "+(INSTAGRAM_TRENDS?.capturedAt||"no disponible")+", handle "+ig.handle:"sin captura Meta verificable")+(c.name==="Reydama"&&INSTAGRAM_REYDAMA_MANUAL?.status==="provisional_manual"?"; muestra manual aparte de 124 Reels de 2026 según el usuario, visualizaciones acumuladas en capturas del 11/11/2026, sin fechas individuales ni validación de IDs":"")+". Ventanas 7/30 requieren baseline observada.",
 "Datos de publicaciones recientes: "+(fmtFresh?.capturedAt||"no disponible")+", muestra limitada por formato; reproducción acumulada, no crecimiento.",
 "TikTok: "+(c.name==="Reydama"&&TIKTOK_REYDAMA_MANUAL?.status==="provisional_manual"?"estimación manual de 7 capturas, 119 vídeos de 2025–2026 según el usuario, excluido un fijado de 2020 (1,4M); fechas individuales sin verificar; sin API oficial":c.name==="El Divis"&&tiktok?.connected?"API autorizada a @el_divis; histórico iniciado en "+(tiktok.date||"sin fecha"):"no incorporado por falta de cobertura verificable")+"."
 ];
 return reportHeader(c.name,"Creator Performance & Partnership Assessment",p)+
 '<p class="lead">'+esc(int(periodMetric)?c.name+" registra "+fmt(periodMetric)+" vistas en "+labelPeriod(p)+" según la serie vidIQ, con "+fmt(c.subs)+" suscriptores acumulados.":"Se dispone de un perfil del creador, pero el indicador de vistas correspondiente al período no está disponible.")+'</p>'+
 monthly+longHistory+yoyCreatorSection(c)+sources+channels+conclusion+'<p class="notice"><a href="/creator-compare.html?a='+encodeURIComponent(c.id)+'&b='+encodeURIComponent(creators.find(other=>other.id!==c.id&&other.name==="Reydama")?.id||creators.find(other=>other.id!==c.id)?.id||c.id)+'">Comparar este creador frente a otro ↗</a></p>'+analystNote()+methodology(caveats)+footer();
}
function buildMarket(p){
 const prop=p==="7"?"v7":p==="30"?"v30":"ytd";
 const valid=creators.filter(c=>int(c[prop])&&c[prop]>=0).sort((a,b)=>b[prop]-a[prop]);
 const top=valid.slice(0,12);
 const total=valid.reduce((sum,c)=>sum+c[prop],0);
 const fast=creators.filter(c=>int(c.monthOverMonth)).sort((a,b)=>b.monthOverMonth-a.monthOverMonth).slice(0,6);
 const leader=top[0];
 const counts={tracked:creators.length,valid:valid.length,missing:creators.length-valid.length};
 const has7=creators.filter(c=>ytTrend(c,"7")!==null).length;
 const has30=creators.filter(c=>ytTrend(c,"30")!==null).length;
 lastSummary="Market Intelligence | "+labelPeriod(p)+": "+counts.tracked+" canales monitorizados, "+counts.valid+" con vistas del período según vidIQ. Líder: "+(leader?leader.name+" ("+fmt(leader[prop])+" vistas)":"sin datos verificables")+". Histórico diario YouTube con base 7d: "+has7+"/"+creators.length+"; 30d: "+has30+"/"+creators.length+".";
 const tableRows=top.map((c,i)=>'<tr><td>'+String(i+1)+'</td><td>'+esc(c.name)+'</td><td class="num">'+fmt(c[prop])+'</td><td class="num">'+fmt(c.subs)+'</td><td class="num">'+(int(c.monthOverMonth)?percent(c.monthOverMonth):"—")+'</td></tr>');
 const board='<table><thead><tr><th>#</th><th>Canal</th><th class="num">Vistas del período</th><th class="num">Subs acumulados</th><th class="num">Último mes vs anterior</th></tr></thead><tbody>'+tableRows.join("")+'</tbody></table>';
 const kpis='<div class="kpis">'+kpi("Canales monitorizados",fmt(counts.tracked),"Fuente: universo vidIQ")+
 kpi("Canales con vistas del período",fmt(counts.valid),"Se excluyen períodos sin dato")+
 kpi("Vistas agregadas del período",fmt(total),"Solo canales con dato; no audiencia única")+
 kpi("Líder del período",leader?.name||"No disponible","Según vistas vidIQ")+'</div>';
 const growthRows=fast.map(c=>'<tr><td>'+esc(c.name)+'</td><td class="num">'+percent(c.monthOverMonth)+'</td><td>'+esc("Variación entre meses completos; no implica causalidad")+'</td></tr>');
 const trendTable=table(["Canal","Última variación mensual","Interpretación"],growthRows);
 const insight=[
   "La clasificación utiliza vistas registradas por vidIQ en "+labelPeriod(p)+", no seguidores acumulados ni visualizaciones de vídeos publicados recientemente.",
   "El seguimiento diario propio de YouTube permite calcular Δ7d en "+has7+" de "+creators.length+" canales y Δ30d en "+has30+". Estas ventanas se mostrarán conforme existan capturas de base.",
   "La comparación entre plataformas es descriptiva: una vista de YouTube, un Reel y un vídeo de TikTok no representan la misma unidad de alcance ni están necesariamente medidos en las mismas fechas."
 ];
 const action=[
 "Evaluar oportunidades en creadores con crecimiento mensual verificable, contrastando su tamaño, formato y cadencia antes de priorizar inversión.",
 "Seleccionar 3–5 contenidos recientes con comportamiento atípico y revisar si el tema, gancho o formato es replicable.",
 "Esperar a baselines de 7/30 días para rankings propios de crecimiento; no extrapolar desde una sola captura.",
 "Para una evaluación de campaña, registrar entregables, enlaces y fecha de publicación antes de medir resultados."
 ];
 const instagramProfiles=Object.entries(INSTAGRAM_TRENDS?.profiles||{}).filter(([handle,rec])=>int(rec?.followers)).sort((a,b)=>b[1].followers-a[1].followers);
 const instagramTable=instagramProfiles.length?'<h4 style="margin:18px 0 5px">Instagram · audiencias observadas (Meta)</h4>'+
 table(["Cuenta","Seguidores públicos","Corte"],instagramProfiles.slice(0,8).map(([handle,rec])=>row("@"+handle,fmt(rec.followers),"Meta Graph API · "+(INSTAGRAM_TRENDS.capturedAt||"sin fecha")))):
 '<div class="empty">No existen capturas verificadas de Instagram disponibles.</div>';
 const twitchCount=Array.isArray(TWITCH_OFFICIAL?.streams)?TWITCH_OFFICIAL.streams.length:null;
 const twitchClips=Array.isArray(TWITCH_OFFICIAL?.clips)?TWITCH_OFFICIAL.clips.length:null;
 const twitchBlock=twitchCount===null?'<div class="empty">Sin captura Twitch disponible; no se infiere audiencia.</div>':
 '<div class="grid2">'+callout("Directos de ajedrez en español",fmt(twitchCount)+" emisiones encontradas en la captura puntual "+(TWITCH_OFFICIAL?.capturedAt||"sin fecha")+". No equivale a audiencia media.")+
 callout("Clips recuperados",fmt(twitchClips)+" clips en muestra consultada de los últimos 30 días. No son todos los clips de Twitch.")+'</div>';
 const coverage='<div class="grid2">'+callout("YouTube","Ranking de vistas, meses históricos, formato y variaciones proceden de vidIQ; el histórico diario de YouTube es una fuente independiente.")+callout("Integridad multiplataforma","Instagram, Twitch y TikTok no se suman a las vistas de YouTube. Cada bloque utiliza su ventana y unidad original, sin alcance unificado ficticio.")+'</div>'+
 '<div style="margin-top:18px">'+instagramTable+'<h4 style="margin:20px 0 10px">Twitch · capturas Helix</h4>'+twitchBlock+
 '<h4 style="margin:20px 0 10px">TikTok</h4><div class="empty">Cobertura oficial actualmente limitada a la cuenta autorizada @el_divis (Sandbox); sin clasificación competitiva de cuentas de terceros.</div></div>';
 return reportHeader("Panorama de creadores","Market Landscape · Chess Creators in Spanish",p)+
 '<p class="lead">'+esc(leader?"En "+labelPeriod(p)+", "+leader.name+" encabeza la muestra por visualizaciones de YouTube registradas, entre "+counts.valid+" canales con datos disponibles.":"La cobertura del período seleccionado todavía no permite identificar un líder verificable.")+'</p>'+
 section("01 / LANDSCAPE","Mapa del mercado",kpis+coverage)+
 section("01B / HISTORY","Comparativa histórica 2024–2025",marketHistoric())+
 yoyMarketSection()+
 section("02 / LEADERBOARD","Creadores destacados por vistas",board+'<p class="notice">Ranking limitado a canales con métrica disponible. Las audiencias de distintos canales pueden solaparse.</p>')+
 section("03 / MOMENTUM","Señales de evolución",trendTable+'<div class="analysis">'+esc(insight.join(" "))+'</div>')+
 section("04 / RECOMMENDATIONS","Oportunidades para Partnerships",textBullet(action))+
 analystNote()+methodology(["Universo: "+creators.length+" canales; histórico vidIQ cortado en "+(meta.through||"sin fecha")+".",
 "La columna 'variación mensual' compara períodos completos registrados; no necesariamente coincide con el horizonte elegido.",
 "Instagram: "+(INSTAGRAM_TRENDS?.availableDays??0)+" días de capturas acumuladas hasta "+(INSTAGRAM_TRENDS?.capturedAt||"sin fecha")+".",
 "YouTube API: "+(YOUTUBE_TRENDS?.availableDays??0)+" días acumulados hasta "+(YOUTUBE_TRENDS?.capturedAt||"sin fecha")+".",
 "Datos de TikTok con autorización no se incorporan a rankings de mercado por carecer de cobertura de terceros. Twitch tampoco se mezcla con vistas de YouTube."])+footer();
}
async function fetchPrivateTikTok(c){
 if(c?.name!=="El Divis")return null;
 try{
  const response=await fetch("/api/tiktok/analytics",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)return null;
  return await response.json();
 }catch{return null;}
}
async function generate(){
 const mode=$("mode").value,p=$("period").value,c=creatorById($("creator").value);
 $("generate").disabled=true;$("status").textContent="Preparando informe con las fuentes disponibles…";
 try{
  if(mode==="creator"&&!c)throw Error("Selecciona un creador.");
  const tiktok=mode==="creator"?await fetchPrivateTikTok(c):null;
  const html=mode==="creator"?buildCreator(c,p,tiktok):buildMarket(p);
  $("report").innerHTML=html;
  $("status").textContent="Informe generado. Revisa las conclusiones y utiliza «Guardar como PDF / Imprimir».";
 }catch(err){$("report").textContent="No se pudo generar: "+err.message;$("status").textContent="Error al generar el informe.";}
 finally{$("generate").disabled=false;}
}
function init(){
 const selector=$("creator");
 const params=new URLSearchParams(window.location.search);
 if(["creator","market"].includes(params.get("mode")))$("mode").value=params.get("mode");
 if(["7","30","ytd"].includes(params.get("period")))$("period").value=params.get("period");
 for(const c of [...creators].sort((a,b)=>a.name.localeCompare(b.name,"es"))){
  const option=document.createElement("option");option.value=c.id;option.textContent=c.name;selector.append(option);
 }
 if(params.get("creator")&&creators.some(c=>c.id===params.get("creator")))selector.value=params.get("creator");
 $("creatorWrap").classList.toggle("hidden",$("mode").value!=="creator");
 $("mode").addEventListener("change",()=>{$("creatorWrap").classList.toggle("hidden",$("mode").value!=="creator");});
 $("generate").addEventListener("click",generate);
 $("print").addEventListener("click",()=>{if(!$("report").querySelector(".report-head"))return;$("status").textContent="En el diálogo de impresión, selecciona «Guardar como PDF». El archivo se guarda en tu equipo.";window.print();});
 $("copy").addEventListener("click",async()=>{if(!lastSummary)return;try{await navigator.clipboard.writeText(lastSummary);$("status").textContent="Resumen copiado.";}catch{$("status").textContent="No se pudo copiar automáticamente; selecciona el texto del informe.";}});
 generate();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();