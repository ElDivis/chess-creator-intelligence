/* Strategy Lab: ES/EN, client-side presentation of dated public evidence.
   No HTTP requests, analytics cookies, or corporate campaign data. */
(()=>{
"use strict";
const D=typeof STRATEGY_DATA!=="undefined"?STRATEGY_DATA:null;if(!D||!D.quality)return;
const $=id=>document.getElementById(id),es=D.market==="es",l=es?"es-ES":"en-GB";
const T=(esValue,enValue)=>es?esValue:enValue;
const clean=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const fmt=v=>typeof v==="number"&&Number.isFinite(v)?new Intl.NumberFormat(l,{maximumFractionDigits:1}).format(v):"—";
const pct=v=>typeof v==="number"&&Number.isFinite(v)?fmt(v*100)+"%":"—";
const set=(id,value)=>{const n=$(id);if(n)n.textContent=value};
const channel=id=>/^UC[A-Za-z0-9_-]{22}$/.test(id||"")?
 "https://www.youtube.com/channel/"+id:null;
const video=id=>/^[A-Za-z0-9_-]{11}$/.test(id||"")?
 "https://www.youtube.com/watch?v="+id:null;
const link=(url,label)=>url&&(/^https:\/\/www\.youtube\.com\/(watch\?v=|channel\/)/.test(url))?
 '<a href="'+clean(url)+'" target="_blank" rel="noopener noreferrer">'+clean(label)+'</a>':clean(label);
const attr=(xs,key)=>xs.map(x=>x[key]).filter(x=>x!=null);
const empty=message=>'<div class="empty">'+clean(message)+'</div>';
const stat=(label,note,value)=>'<article class="stat"><small>'+clean(label)+'</small><strong>'+clean(value)+'</strong><small>'+clean(note)+'</small></article>';
const warnTag=(label,flag)=>'<span class="badge '+(flag?"caution":"gray")+'">'+clean(label)+'</span>';
function proof(videos,max=3){
 const unique=new Set();let rows=[];
 for(const item of (videos||[])){
  const id=item.id||item.videoId||"";
  if(unique.has(id)||!video(id))continue;unique.add(id);
  rows.push('<div>'+link(video(id),item.title||item.creator||id)+
   (typeof item.outlierRatio==="number"?'<small>'+fmt(item.outlierRatio)+'×</small>':"")+'</div>');
  if(rows.length>=max)break;
 }
 return rows.length?'<div class="facts">'+rows.join("")+'</div>':"";
}
const base=es?"/":"/markets/en/";
$("back").href=base;$("briefLink").href=base+"intelligence.html";
$("growthLink").href=base+"growth-intelligence.html";
$("shortlistLink").href=base+"campaign-shortlist.html";
set("heroTitle",T("Strategy Lab · Partnerships","Strategy Lab · Partnerships"));
set("heroIntro",T(
 "Seis herramientas para descubrir creadores, analizar historias y tomar mejores decisiones. Señales verificables y límites explícitos, sin inventar resultados comerciales.",
 "Six tools to scout creators, connect stories and make better decisions. Measured signals and explicit limits, never fictional commercial outcomes."));
set("asof",T("Último corte de vídeo: ","Latest video snapshot: ")+(D.asOf||"—")+" · "+D.market.toUpperCase());
set("headlineStats",""); // Replaced below using safe static labels and computed numbers.
$("headlineStats").innerHTML=[
 stat(T("Creadores monitorizados","Tracked creators"),T("Mercado seleccionado","Selected market"),fmt(D.quality.cohort)),
 stat(T("Vídeos recientes","Recent videos"),T("De subidas observadas","Observed uploads"),fmt(D.quality.recentUploads)),
 stat(T("Outliers evaluados","Rateable outliers"),T("Muestra comparable","Comparable baseline"),fmt(D.quality.outlierRated)),
 stat(T("Historias agrupadas","Grouped storylines"),T("Por títulos públicos","Public headline matches"),fmt((D.stories||[]).length))
].join("");
for(const [id,ES,EN] of [
 ["scoutTitle","Creator Scout · creadores en crecimiento","Creator Scout · emerging channels"],
 ["scoutIntro","Prioriza canales ya monitorizados. La aceleración exige cortes comparables: un único vídeo viral no implica crecimiento sostenido.","Prioritize monitored channels. Acceleration requires comparable snapshots: one viral video is not sustained growth."],
 ["storyTitle","Story Intelligence · historias conectadas","Story Intelligence · connected stories"],
 ["storyIntro","Agrupación editorial por nombres y acontecimientos identificables en títulos. El sistema no ve ni transcribe los vídeos.","Editorial clustering by recognizable people and events in titles. The system does not watch or transcribe videos."],
 ["opportunityTitle","Content Opportunity Engine","Content Opportunity Engine"],
 ["opportunityIntro","Hipótesis de pruebas entre mercados y formatos basadas en vídeos observados. Una ausencia de vídeos no prueba falta de oferta ni demanda.","Cross-market and format experiments based on observed videos. Absence of videos does not prove a gap or demand."],
 ["scorecardTitle","Creator Scorecards · fichas verificables","Creator Scorecards · evidence-based profiles"],
 ["scorecardIntro","Separa alcance medido, formatos observados, señales de interés y límites. Ninguna ficha presume disponibilidad, precio o retorno de inversión.","Separates measured reach, observed formats, editorial signals and evidence gaps. No claims of availability, price or ROI."],
 ["predictiveTitle","Predictive Radar · predicciones experimentales","Predictive Radar · experimental early warnings"],
 ["predictiveIntro","Simulación cronológica sobre capturas anteriores. Una señal de alerta temprana no es una probabilidad individual calibrada.","Walk-forward evaluation on dated snapshots. An early warning is not an individually calibrated probability."],
 ["labTitle","Intelligence Lab · auditoría permanente","Intelligence Lab · continuous audit"],
 ["labIntro","Cobertura y errores visibles. Los vídeos y canales sin histórico comparable no reciben valoraciones inventadas.","Coverage and errors remain visible. Videos without comparable history receive no manufactured score."],
 ["navStories","Historias","Stories"],["navOpportunities","Oportunidades","Opportunities"],
 ["navScorecards","Fichas de creadores","Creator scorecards"],["navPredictive","Predicción","Forecast test"],
 ["navLab","Auditoría","Data audit"]]){
 set(id,T(ES,EN));
}
const statusLabel={
 three_week_acceleration:T("3 SEMANAS DE ACELERACIÓN","3 WEEKS ACCELERATING"),
 emerging_content:T("VÍDEOS DESTACADOS","STANDOUT VIDEOS"),
 weekly_acceleration:T("ACELERACIÓN SEMANAL","WEEK-ON-WEEK UP"),
 monitor:T("OBSERVACIÓN","MONITOR"),
};
let cohort="all";const scout=D.scout||[];
function renderScout(){
 const filtered=scout.filter(x=>cohort==="all"||x.cohort===cohort);
 $("scoutCards").innerHTML=filtered.length?filtered.slice(0,14).map(x=>'<article class="card">'+
 '<span class="badge">'+clean(statusLabel[x.status]||x.status)+'</span>'+
 '<h3 style="margin-top:12px">'+link(channel(x.id),x.name)+'</h3>'+
 '<div class="meta">'+clean(x.cohort||"")+" · "+fmt(x.subscribers)+" "+
 clean(T("suscriptores públicos","public subscribers"))+'</div>'+
 '<div class="metrics"><div class="metric">'+clean(T("Visitas ganadas 7d","Gained views · 7d"))+
 '<strong>'+fmt(x.weekViews)+'</strong></div><div class="metric">'+clean(T("Cambio del ritmo","Pace vs prior 7d"))+
 '<strong>'+(typeof x.weekRatio==="number"?fmt(x.weekRatio)+"×":"—")+
 '</strong></div><div class="metric">'+clean(T("Outliers verificados","Rateable breakouts"))+
 '<strong>'+fmt(x.breakouts)+'</strong></div></div>'+
 '<p>'+clean(T("Nivel de evidencia: ","Evidence: "))+clean(x.confidence)+'. '+
 clean(T("Revisión humana necesaria.","Human review required."))+'</p>'+proof(x.evidence,2)+'</article>').join(""):
 empty(T("Con los datos actuales no hay creadores que cumplan este filtro. No equivale a que no existan talentos emergentes.",
 "No monitored creators meet this filter. It does not imply an absence of emerging talent."));
}
for(const b of document.querySelectorAll("[data-cohort]")){
 const value=b.dataset.cohort;
 b.textContent=value==="all"?T("Todos","All"):value==="small"?T("Pequeños","Small"):
 value==="medium"?T("Medianos","Mid-size"):T("Grandes","Large");
 b.addEventListener("click",()=>{
  cohort=value;for(const el of document.querySelectorAll("[data-cohort]"))
    el.setAttribute("aria-pressed",String(el===b));
  renderScout();
 });
}
set("scoutFoot",T("Alcance: canales presentes en el censo actual ES/EN. Descubrir canales externos requiere una fase de incorporación con ID verificado.",
 "Scope: currently tracked ES/EN channels. Untracked creator discovery requires verified-channel intake."));
renderScout();
let storyMode="all";
const stories=D.stories||[];
function renderStories(){
 const xs=stories.filter(x=>storyMode==="all"||(storyMode==="event"&&x.type==="event")||
 (storyMode==="proven"&&x.signal==="multi_creator_outperformance"));
 $("storyCards").innerHTML=xs.length?xs.slice(0,14).map(x=>{
 const qualified=x.signal==="multi_creator_outperformance";
 return '<article class="card"><span class="badge '+(qualified?"":"caution")+'">'+
 clean(qualified?T("VÍDEOS DESTACADOS EN VARIOS CANALES","MULTI-CREATOR OUTPERFORMANCE"):
 T("COINCIDENCIA DE TÍTULOS · NO VALIDADA","TITLE MATCH · UNVALIDATED"))+'</span>'+
 '<h3 style="margin-top:12px">'+clean(es?x.nameEs:x.nameEn)+'</h3>'+
 '<div class="metrics"><div class="metric">'+clean(T("Creadores coincidentes","Creators with matches"))+
 '<strong>'+fmt(x.creatorCount)+'</strong></div><div class="metric">'+clean(T("Creadores con outlier","Creators with outlier"))+
 '<strong>'+fmt(x.qualifiedCreatorCount)+'</strong></div></div>'+
 '<p>'+clean(T("Mercados: ","Markets: "))+clean(x.markets.map(m=>m.toUpperCase()).join(" + "))+
 '. '+clean(T("La coincidencia semántica es una hipótesis de títulos, no una verificación de la noticia.",
 "This title-based semantic grouping is a hypothesis, not independent news verification."))+'</p>'+
 proof(x.evidence,4)+'</article>';
 }).join(""):empty(T("Aún no hay historias que superen este filtro con evidencias suficientes.",
 "No storylines pass this evidence filter yet."));
}
for(const b of document.querySelectorAll("[data-story]")){
 const value=b.dataset.story;
 b.textContent=value==="all"?T("Todas","All"):value==="event"?T("Eventos específicos","Events"):
 T("Con outliers","With outliers");
 b.addEventListener("click",()=>{
  storyMode=value;
  for(const el of document.querySelectorAll("[data-story]"))
    el.setAttribute("aria-pressed",String(el===b));
  renderStories();
 });
}
renderStories();
const ideas=D.contentOpportunities||[];
$("opportunityCards").innerHTML=ideas.length?ideas.map(x=>{
 const transfer=x.type==="cross_market_editorial_test";
 return '<article class="card"><span class="badge">'+clean(transfer?
 T("PRUEBA ENTRE MERCADOS","CROSS-MARKET TEST"):
 x.type==="local_story_follow_up"?T("SEGUIMIENTO LOCAL","LOCAL FOLLOW-UP"):
 T("EXPERIMENTO DE FORMATO","FORMAT EXPERIMENT"))+'</span>'+
 '<h3 style="margin-top:12px">'+clean(es?x.nameEs:x.nameEn)+'</h3>'+
 '<div class="metrics"><div class="metric">'+clean(T("Señales locales","Local signals"))+
 '<strong>'+fmt(x.localQualified)+'</strong></div><div class="metric">'+clean(T("Otros mercados","Other markets"))+
 '<strong>'+fmt(x.otherQualified)+'</strong></div></div>'+
 '<p>'+clean(transfer?T(
 "Idea: adaptar y probar esta historia en el mercado seleccionado; comprobar actualidad y audiencia antes de publicar.",
 "Idea: adapt and test this story locally; verify news and audience before publishing."):
 T("Idea: probar otra interpretación o formato; medir resultados antes de repetir.",
 "Idea: test another format or angle, then measure results."))+'</p>'+
 '<p class="hint">'+clean(T("No se han medido demanda insatisfecha, conversiones ni efecto causal.",
 "No evidence of unmet demand, conversions or causal effect."))+'</p>'+
 proof(x.sources,3)+'</article>';
 }).join("") :empty(T("El sistema aún no ha reunido pruebas multicanal suficientes para recomendar experimentos editoriales.",
 "Insufficient multi-creator evidence to recommend a content experiment yet."));
let search="",order="evidence";
function renderCards(){
 const all=(D.scorecards||[]).filter(x=>x.name.toLowerCase().includes(search));
 all.sort((a,b)=>order==="name"?a.name.localeCompare(b.name):
 order==="reach"?(b.viewsWeek??-1)-(a.viewsWeek??-1):
 b.rateableUploads-a.rateableUploads||b.qualifiedBreakouts-a.qualifiedBreakouts);
 const count=all.length;
 $("scorecardCards").innerHTML=all.slice(0,18).map(x=>{
 const warnings=x.warnings||[];
 const coverage=x.sampleUploads30?fmt(x.rateableUploads)+"/"+fmt(x.sampleUploads30):"—";
 return '<article class="card"><div class="score"><div class="first"><h3>'+
 link(channel(x.id),x.name)+'</h3><div class="meta">'+clean(x.category||"")+" · "+x.market?.toUpperCase()+'</div></div>'+
 warnTag(warnings.length?T("DATOS PARCIALES","PARTIAL EVIDENCE"):T("COBERTURA OBSERVADA","OBSERVED SAMPLE"),!!warnings.length)+'</div>'+
 '<div class="metrics"><div class="metric">'+clean(T("Visitas ganadas 7d","Views gained · 7d"))+
 '<strong>'+fmt(x.viewsWeek)+'</strong></div><div class="metric">'+clean(T("Largos / breves 30d","Long / brief · 30d"))+
 '<strong>'+fmt(x.longUploads30)+" / "+fmt(x.briefUploads30)+'</strong></div>'+
 '<div class="metric">'+clean(T("Outliers comparables","Comparable outliers"))+
 '<strong>'+coverage+'</strong></div></div>'+
 '<div class="label">'+clean(T("Lectura editorial","Editorial screening"))+'</div>'+
 '<p>'+clean(T("Discovery Index: ","Discovery Index: "))+fmt(x.discoveryEditorialIndex)+
 ' · '+clean(T("Beginner Index: ","Beginner Index: "))+fmt(x.beginnerEditorialIndex)+
 '. '+clean(T("No representan nuevas altas ni conversión.","These are not measured signups or conversion."))+'</p>'+
 '<div class="label">'+clean(T("Fortalezas observadas","Observed strengths"))+'</div>'+
 '<p>'+clean(T("Breakouts: ","Breakouts: "))+fmt(x.qualifiedBreakouts)+
 ' · '+clean(T("mediana de ratio con muestra suficiente: ","median outlier ratio when sampled: "))+fmt(x.sampleOutlierMedian)+'</p>'+
 (warnings.length?'<p class="hint">'+clean(T("Limitaciones: ","Limitations: "))+clean(warnings.join(", "))+'</p>':"")+
 proof(x.sampledTopVideos,2)+'</article>';
 }).join("")||empty(T("No hay creadores que coincidan con la búsqueda.",
 "No matching creators."));
 if(count>18)$("scorecardCards").innerHTML+='<div class="hint">'+
 clean(T("Mostrando 18 de ","Showing 18 of "))+fmt(count)+'</div>';
}
$("creatorSearch").placeholder=T("Buscar creador","Search creator");
$("creatorSearch").addEventListener("input",e=>{search=e.target.value.toLowerCase().trim();renderCards()});
for(const o of $("creatorOrder").options){
 o.textContent=o.value==="name"?T("Nombre","Name"):o.value==="reach"?T("Vistas 7 días","7d views"):
 T("Más evidencia","Most evidence");
}
$("creatorOrder").addEventListener("change",e=>{order=e.target.value;renderCards()});
renderCards();
const audit=D.backtest||{},qualified=audit.readiness==="retrospective_sample";
$("predictiveWarning").textContent=qualified?
 T("Evaluación retrospectiva disponible, pero todavía no es una probabilidad calibrada ni una validación prospectiva independiente. Revisa falsos positivos y cambios de metodología.",
 "A retrospective evaluation exists, but it is not a calibrated probability or independent prospective validation. Review false positives and methodology changes."):
 T("Predicción experimental: faltan al menos 20 vídeos evaluables, 5 breakouts posteriores y seguimiento independiente. No asignamos probabilidades ficticias.",
 "Experimental forecasting: at least 20 evaluated videos, 5 later breakouts and independent follow-up are needed. No made-up probabilities.");
$("backtestStats").innerHTML=[
 stat(T("Vídeos evaluados","Evaluated videos"),T("Orígenes y futuros fechados","Dated origin/outcome pairs"),fmt(audit.evaluated)),
 stat(T("Precisión retrospectiva","Retrospective precision"),T("Alertas que acabaron en breakout","Alerts later becoming breakouts"),pct(audit.precision)),
 stat(T("Recall retrospectivo","Retrospective recall"),T("Breakouts que se anticiparon","Breakouts correctly signaled"),pct(audit.recall)),
 stat(T("Falsos positivos","False positives"),T("Señales que no terminaron breakout","Alerts not followed by breakout"),fmt(audit.falsePositive))
].join("");
const early=D.predictiveWatchlist||[];
const headers=[T("Vídeo / creador","Video / creator"),T("Ratio actual","Current ratio"),T("Aceleración","Velocity"),T("Confianza","Confidence")];
$("predictiveTable").innerHTML=early.length?
 '<table><thead><tr>'+headers.map(x=>'<th>'+clean(x)+'</th>').join("")+'</tr></thead><tbody>'+
 early.map(x=>'<tr><td>'+link(video(x.videoId),x.title||x.creator)+
 '<div class="hint">'+clean(x.creator)+'</div></td><td><b>'+fmt(x.ratio)+'×</b></td>'+
 '<td>'+clean(x.velocity==="accelerating"?T("Medida","Measured"):T("No verificada","Not verified"))+'</td>'+
 '<td>'+clean(T("Experimental · ","Experimental · "))+clean(x.evidenceQuality||"insufficient")+'</td></tr>').join("")+
 '</tbody></table>':empty(T("No hay señales predictivas con baseline comparable en la ventana actual.",
 "No early-warning signals have an eligible comparable baseline in the current window."));
const quality=D.quality||{};
$("qualityStats").innerHTML=[
 stat(T("Cobertura de títulos","Title coverage"),T("Subidas recientes","Recent uploads"),pct(quality.titleCoverage)),
 stat(T("Outliers evaluables","Rateable outliers"),T("De observados","Of observed"),pct(quality.outlierCoverage)),
 stat(T("Días de capturas","Snapshot days"),T("Archivo por vídeo","Per-video archive"),fmt(quality.videoSnapshotDays)),
 stat(T("Inventarios parciales","Partial inventories"),T("Canales con límites de muestra","Channels with sample gaps"),fmt((quality.partialChannels||[]).length))
].join("");
const evidence=[
 {name:T("Evaluación temporal","Walk-forward evaluation"),
  description:T("Cada decisión usa únicamente capturas disponibles hasta su fecha; el resultado se comprueba tres días después. Cada vídeo se cuenta una sola vez.",
  "Every alert uses only data available at origin time; outcome checked three days later. Each video is counted once.")},
 {name:T("Sesgo de selección","Selection bias"),
  description:T("Solo se pueden evaluar vídeos que continúan presentes en la muestra y tienen referencias suficientes al inicio y al final; esto no permite inferir precisión para toda la plataforma.",
  "Only videos retained in the sample with valid baseline at both endpoints can be evaluated; scores cannot generalize to all YouTube.")},
 {name:T("Separación de mercados","Market isolation"),
  description:T("No se mezclan rankings ni tamaños de audiencia entre idiomas; únicamente se comparan titulares en el análisis editorial.",
  "Rankings and audience counts stay market-specific. Only headline-based editorial story signals cross cohorts.")},
 {name:T("Uso profesional","Commercial scope"),
  description:T("No incluye datos comerciales privados, precios, contactos, conversiones ni resultados causales. Las recomendaciones requieren revisión humana.",
  "No private budgets, contacts, conversions or causal results are included. All decisions require human review.")}
];
$("qualityCards").innerHTML=evidence.map(x=>'<article class="card"><h3>'+clean(x.name)+
 '</h3><p>'+clean(x.description)+'</p></article>').join("");
$("labWarnings").textContent=(quality.warnings||[]).length?
 T("Advertencias activas: ","Active warnings: ")+(quality.warnings||[]).join(", "):
 T("Sin alertas de calidad importantes; los límites metodológicos siguen aplicándose.",
 "No major quality flags; methodological limitations still apply.");
$("footerText").textContent=T("Solo fuentes públicas de YouTube. Las historias se infieren de títulos; la predicción es experimental y las fichas requieren revisión humana. No se publican datos comerciales.",
 "Public YouTube sources only. Stories are inferred from titles; prediction is experimental and profiles require human review. No commercial data is published.");
})();