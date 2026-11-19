/* Editorial v2: three-action daily digest, source-linked analyst, and
   cross-market title-derived topic convergence. No external JS dependencies. */
(()=>{
"use strict";
const D=typeof INTELLIGENCE_DATA!=="undefined"?INTELLIGENCE_DATA:null;
if(!D||!D.quality)return;
const $=id=>document.getElementById(id);
const es=D.market!=="en",locale=es?"es-ES":"en-US";
const tr=(esValue,enValue)=>es?esValue:enValue;
const fmt=v=>typeof v==="number"&&Number.isFinite(v)?
  new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(v):"—";
const escapeHtml=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;")
 .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const videoLink=v=>/^[A-Za-z0-9_-]{11}$/.test(v||"")?
  "https://www.youtube.com/watch?v="+v:null;
const imageFor=id=>videoLink(id)?"https://i.ytimg.com/vi/"+id+"/mqdefault.jpg":null;
const safeTitle=v=>escapeHtml(v.title||v.creator||v.id);
const sourceLink=(v,label)=>videoLink(v)?'<a target="_blank" rel="noopener noreferrer" href="'+videoLink(v)+'">'+escapeHtml(label||v)+'</a>':escapeHtml(label||v);
const mode=D.editorial?.llmStatus||"not_configured";
if($("rssFeed"))$("rssFeed").href=(D.market==="en"?"/markets/en/":"/")+"intelligence-feed.xml";
const h=(id,value)=>{if($(id))$(id).textContent=value;};
h("dailyTitle",tr("Las tres oportunidades de hoy","Today's three opportunities"));
h("dailySub",tr("Nuevas señales primero; las que siguen activas se etiquetan en seguimiento.",
 "New signals first. Continuing signals are explicitly marked as ongoing."));
h("topicTitle",tr("Convergencia de temas · Español + English","Topic convergence · Spanish + English"));
h("topicSub",tr("Titulares similares en varios canales, respaldados por ratios reales. No es prueba de causalidad.",
 "Similar titles across creators, supported by measured outliers. Not evidence of causation."));
h("analystTitle",tr("Analista de Partnerships","Partnerships analyst"));
h("analystSub",tr("Hechos comprobables, hipótesis editoriales, información pendiente y fuentes.",
 "Measured facts, editorial hypotheses, missing evidence and source links."));
h("copyDaily",tr("Copiar briefing","Copy briefing"));
h("editorialMode",mode==="generated"?
 tr("Análisis generativo verificado con fuentes","Generative analysis validated against source IDs"):
 tr("Análisis automático basado en evidencias · IA generativa no activada",
 "Rule-based evidence analysis · generative AI not enabled"));
const latest=D.videoAsOf||tr("sin fecha","no date");
h("digestDate",tr("Corte: ","As of: ")+latest);
function renderDaily(){
 const alerts=D.dailyTop3||[];
 const host=$("dailyCards");if(!host)return;
 if(!alerts.length){
  host.innerHTML='<div class="empty">'+escapeHtml(tr(
   "No hay alertas nuevas suficientemente verificadas en el último corte. Esto no equivale a que no haya vídeos interesantes.",
   "No evidence-qualified alerts in the latest snapshot. This does not mean there are no interesting videos."))+'</div>';return;
 }
 host.innerHTML=alerts.map((x,i)=>{
  const thumb=imageFor(x.videoId);
  const title=x.title||x.creator;
  return '<article class="editorial-card"><div class="editorial-top"><span class="editorial-rank">'+
   (i+1).toString().padStart(2,"0")+'</span><span class="signal-tag '+(x.status==="new"?"signal-new":"")+'">'+
   escapeHtml(x.status==="new"?tr("NUEVA SEÑAL","NEW SIGNAL"):tr("EN SEGUIMIENTO","ONGOING"))+
   '</span></div>'+
   '<div class="editorial-body">'+(thumb?'<a href="'+videoLink(x.videoId)+'" target="_blank" rel="noopener noreferrer"><img class="editorial-thumb" src="'+thumb+'" alt="" loading="lazy"></a>':"")+
   '<div><strong>'+sourceLink(x.videoId,title)+'</strong><div class="subtitle">'+escapeHtml(x.creator)+
   ' · '+escapeHtml(x.market?.toUpperCase())+'</div>'+
   '<div class="editorial-metric">'+fmt(x.ratio)+'× <span>'+escapeHtml(tr("mediana del canal","channel median"))+'</span></div></div></div>'+
   '<div class="subtitle">'+escapeHtml(tr("Siguiente paso: revisar el vídeo, su enfoque y la audiencia antes de contactar.",
   "Next: inspect the video and audience before outreach."))+'</div></article>';
 }).join("");
}
renderDaily();
let topicFilter="all";
function renderTopics(){
 const data=(D.topicTrends||[]).filter(x=>topicFilter==="all"||(topicFilter==="cross"&&x.crossMarket)||(topicFilter==="canon"&&x.kind==="canonical"));
 const host=$("topicCards");if(!host)return;
 host.innerHTML=data.length?data.map(x=>{
  const label=es?x.labelEs:x.labelEn;
  return '<article class="topic-card">'+
   '<div class="editorial-top"><strong>'+escapeHtml(label)+'</strong><span class="signal-tag">'+
   escapeHtml(x.crossMarket?"ES + EN":x.markets.map(m=>m.toUpperCase()).join(" + "))+'</span></div>'+
   '<div class="topic-stats"><b>'+fmt(x.creatorCount)+'</b> '+escapeHtml(tr("creadores independientes","independent creators"))+
   ' · <b>'+fmt(x.videoCount)+'</b> '+escapeHtml(tr("vídeos destacados","overperforming videos"))+
   ' · '+escapeHtml(tr("máximo","maximum"))+' '+fmt(x.topRatio)+'×</div>'+
   '<p class="subtitle">'+escapeHtml(x.kind==="phrase"?
     tr("Frase repetida en títulos: hipótesis temática pendiente de revisión.",
        "Repeated phrase in titles: tentative theme, needs review."):
     tr("Coincidencia temática detectada en títulos; no establece por qué aumentaron las visitas.",
        "Title topic match; does not explain why views grew."))+'</p>'+
   '<div class="topic-evidence">'+(x.examples||[]).slice(0,4).map(item=>
    '<div><span>'+escapeHtml((item.market||"").toUpperCase())+'</span> · '+
    sourceLink(item.id,item.title||item.creator)+' <b>'+fmt(item.outlierRatio)+'×</b></div>').join("")+
   '</div></article>';
 }).join(""):'<div class="empty">'+escapeHtml(tr(
    "Aún no hay coincidencias entre dos creadores con rendimiento medido superior a su referencia. La cobertura de títulos mejorará con nuevas capturas.",
    "No two-creator topic convergence with qualifying measured outliers yet. Title coverage will improve with new captures."))+'</div>';
}
for(const b of document.querySelectorAll("[data-topic-filter]")){
 b.textContent=b.dataset.topicFilter==="all"?tr("Todos","All"):
 b.dataset.topicFilter==="cross"?tr("Ambos idiomas","Both markets"):tr("Temas identificados","Named topics");
 b.addEventListener("click",()=>{
  topicFilter=b.dataset.topicFilter;
  for(const x of document.querySelectorAll("[data-topic-filter]"))
    x.setAttribute("aria-pressed",String(x===b));
  renderTopics();
 });
}
renderTopics();
function renderAnalyst(){
 const host=$("analystCards");if(!host)return;
 const cards=D.analyst||[];
 host.innerHTML=cards.length?cards.map(x=>{
  const ai=x.ai,insight=ai?(es?ai.insightEs:ai.insightEn):null;
  const action=ai?(es?ai.nextActionEs:ai.nextActionEn):(es?x.actionEs:x.actionEn);
  const sources=(x.sources||[]).filter(link=>/^https:\/\/(www\.)?youtube\.com\//.test(link));
  return '<article class="analyst-card"><div class="editorial-top"><strong>'+escapeHtml(x.creator)+'</strong>'+
   '<span class="signal-tag">'+escapeHtml(ai?tr("IA VALIDADA","VALIDATED AI"):tr("REGLAS AUDITABLES","AUDITABLE RULES"))+'</span></div>'+
   '<div class="subtitle" style="margin-bottom:10px">'+sourceLink(x.videoId,x.title||x.creator)+'</div>'+
   (insight?'<p class="ai-insight">'+escapeHtml(insight)+'</p>':"")+
   '<h3>'+escapeHtml(tr("Hechos comprobables","Verified facts"))+'</h3><ul class="facts-list">'+
   (x.facts||[]).map(f=>'<li>'+escapeHtml(es?f.es:f.en)+'</li>').join("")+'</ul>'+
   '<h3>'+escapeHtml(tr("Hipótesis — no causal","Hypothesis — not causal"))+'</h3><p>'+
   escapeHtml(es?x.hypothesisEs:x.hypothesisEn)+'</p>'+
   '<h3>'+escapeHtml(tr("Qué falta saber","What remains unknown"))+'</h3><p>'+
   escapeHtml(es?x.unknownEs:x.unknownEn)+'</p>'+
   '<div class="editorial-action"><b>'+escapeHtml(tr("Acción sugerida","Suggested action"))+':</b> '+
   escapeHtml(action)+'</div>'+
   '<div class="source-line">'+escapeHtml(tr("Fuentes","Sources"))+': '+
    sources.map(link=>'<a href="'+escapeHtml(link)+'" target="_blank" rel="noopener noreferrer">'+
     escapeHtml(link.includes("watch?")?tr("Vídeo","Video"):tr("Canal","Channel"))+'</a>').join(" · ")+
   '</div></article>';
 }).join(""):'<div class="empty">'+escapeHtml(tr(
   "El analista no publica conclusiones sin vídeos con evidencia comparable.",
   "No analyst conclusions are published without comparable video evidence."))+'</div>';
}
renderAnalyst();
const cp=$("copyDaily");
if(cp)cp.addEventListener("click",async()=>{
 const lines=[tr("Intelligence Briefing — ","Intelligence Briefing — ")+latest];
 for(const [i,x] of (D.dailyTop3||[]).entries())
  lines.push((i+1)+". "+x.creator+" · "+(x.title||"")+
   " · "+fmt(x.ratio)+"× · "+x.status+" · "+(videoLink(x.videoId)||""));
 lines.push(tr("Las señales requieren revisión editorial. Fuente: YouTube Data API.",
                 "Signals require editorial review. Source: YouTube Data API."));
 try{await navigator.clipboard.writeText(lines.join("\n"));cp.textContent=tr("Copiado","Copied");}
 catch{cp.textContent=tr("Copia no permitida en este navegador","Copy unavailable");}
});
})();
