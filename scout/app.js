/* Public-only external EN discovery and bilingual semantic headline bridge. */
(()=>{
"use strict";
const D=typeof STRATEGY_DATA!=="undefined"?STRATEGY_DATA:null;
if(!D||!D.quality)return;
const $=id=>document.getElementById(id),es=D.market==="es";
const t=(a,b)=>es?a:b;
const escapeHtml=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;")
  .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const n=x=>typeof x==="number"&&Number.isFinite(x)?
  new Intl.NumberFormat(es?"es-ES":"en-US",{maximumFractionDigits:1}).format(x):"—";
const pct=x=>typeof x==="number"&&Number.isFinite(x)?(x>=0?"+":"")+n(x)+"%":"—";
const put=(id,x)=>{if($(id))$(id).textContent=x;};
const link=(u,title)=>{
 if(typeof u!=="string"||!/^https:\/\/www\.youtube\.com\/(channel\/UC[A-Za-z0-9_-]{22}|watch\?v=[A-Za-z0-9_-]{11})$/.test(u))
   return escapeHtml(title);
 return '<a target="_blank" rel="noopener noreferrer" href="'+escapeHtml(u)+'">'+escapeHtml(title)+'</a>';
};
const stat=(name,value,detail)=>'<article class="stat"><small>'+escapeHtml(name)+
 '</small><strong>'+escapeHtml(value)+'</strong><small>'+escapeHtml(detail)+'</small></article>';
let activeExternal="all";
const ext=D.externalDiscovery;
put("navExternal",t("Nuevos creadores EN","New EN creators"));
put("navSemantic",t("Historias conectadas","Linked stories"));
put("externalTitle",t("Creator Scout · Canales nuevos en inglés","Creator Scout · New English channels"));
put("externalIntro",t("Búsqueda fuera de la lista oficial. Identificador del canal verificado por YouTube cuando hay captura; inglés, autoría y encaje comercial pendientes de revisión.",
 "Outside the active roster. YouTube verifies channel ID when captured; English-language content, originality and partner fit still require review."));
if(ext){
 $("externalStats").innerHTML=[
  stat(t("Candidatos externos","External candidates"),n(ext.count),t("Sin añadir al ranking","Not added to ratings")),
  stat(t("ID verificado en YouTube","YouTube ID verified"),n(ext.youtubeVerified),ext.officialAsOf||"—"),
  stat(t("Crecimiento oficial 7d","Official 7d growth"),n(ext.officialWeekMeasured),t("Capturas fechadas","Dated counter pairs")),
  stat(t("Candidatos sin verificación API","Pending API verification"),
       n(ext.count-ext.youtubeVerified),t("Sin inventar vistas","No estimated views")),
 ].join("");
 $("externalNotes").textContent=t(
  "Fuente: búsqueda de canales vidIQ del 20-11-2026. Las variaciones porcentuales a 30 días son provisionales de vidIQ; las visitas ganadas 7 días solo se muestran con dos capturas oficiales comparables. Una identidad verificada no significa idioma, contenido original ni elegibilidad comercial verificados.",
  "Source: vidIQ channel discovery 2026-11-20. The 30-day percentage changes are provisional vidIQ signals; 7-day view gains require two official comparable snapshots. A verified channel ID does not verify language, originality or partnership suitability."
 )+(ext.warnings?.length?" "+ext.warnings.join("; "):"");
}else{
 $("externalStats").innerHTML="";
 $("externalNotes").textContent=t("El scouting externo se desarrolla primero en English. Esta página mantiene la clasificación española independiente.",
 "External candidate discovery is enabled for English first.");
}
function cardsExternal(){
 const all=ext?.candidates||[];
 const rows=all.filter(x=>activeExternal==="all"||
  (activeExternal==="verified"&&x.identityVerified)||
  (activeExternal==="emerging"&&x.subscribers!=null&&x.subscribers<100000));
 $("externalCards").innerHTML=rows.length?
 rows.slice(0,30).map(c=>{
  const label=c.identityVerified?t("ID VERIFICADO","YOUTUBE ID VERIFIED"):
    t("PENDIENTE DE VERIFICAR","PENDING API VERIFICATION");
  const profile=c.url;const portrait=/^https:\/\/(yt3\.ggpht\.com|yt3\.googleusercontent\.com)\//.test(c.avatarUrl||"")?
   '<img src="'+escapeHtml(c.avatarUrl)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':"";
  return '<article class="card"><div class="source-card">'+portrait+'<div>'+
   '<span class="badge '+(c.identityVerified?"":"caution")+'">'+label+'</span>'+
   '<h3>'+link(profile,c.name)+'</h3>'+
   '<div class="hint">'+escapeHtml(c.handle||"")+" · "+escapeHtml(c.formatHint||"—")+'</div>'+
   '</div></div><div class="source-split">'+
   '<div><small>'+escapeHtml(t("Suscriptores","Subscribers"))+'</small><strong>'+n(c.subscribers)+'</strong></div>'+
   '<div><small>'+escapeHtml(t("Visitas ganadas 7d (API)","7d gained views (API)"))+
   '</small><strong>'+n(c.gainedViews7d)+'</strong></div>'+
   '<div><small>'+escapeHtml(t("Crecimiento de visitas 30d (vidIQ, provisional)",
   "30d view growth (vidIQ, provisional)"))+'</small><strong>'+pct(c.views30GrowthPctVidiq)+'</strong></div>'+
   '</div><div class="source-meta">'+escapeHtml(t("Última captura oficial: ","Last official snapshot: "))+
   escapeHtml(c.observedAt||"—")+" · "+escapeHtml(c.relevance||"—")+'</div>'+
   '<div class="label">'+escapeHtml(t("Vídeos recientes para inspeccionar","Recent videos to inspect"))+'</div>'+
   '<div class="source-links">'+(c.recentVideos?.length?
    c.recentVideos.slice(0,3).map(x=>'<div>'+link(x.url,x.title||x.id)+
     ' <span class="hint">'+escapeHtml(x.publishedAt||"")+'</span></div>').join(""):
    '<div class="hint">'+escapeHtml(t("Todavía sin muestras verificadas de vídeos.",
      "No verified recent-video samples yet."))+'</div>')+'</div>'+
   '<p class="hint">'+escapeHtml((c.warnings||[]).join("; "))+'</p>'+
   '</article>';
 }).join(""):'<div class="empty">'+escapeHtml(t(
  "Este filtro no devuelve candidatos. Los perfiles no verificados siguen visibles en «Todos».",
  "No matching candidates. Unverified profiles remain visible under All."))+'</div>';
}
for(const b of document.querySelectorAll("[data-external]")){
 const type=b.dataset.external;
 b.textContent=type==="all"?t("Todos","All"):
   type==="verified"?t("ID verificado","Verified ID"):t("Menos de 100K","Under 100K");
 b.addEventListener("click",()=>{
  activeExternal=type;
  for(const el of document.querySelectorAll("[data-external]"))
    el.setAttribute("aria-pressed",String(el===b));
  cardsExternal();
 });
}
cardsExternal();

const semantic=D.semanticStories||{},clusters=semantic.clusters||[];
put("semanticTitle",t("Semantic Stories · Historias en toda la comunidad",
 "Semantic Stories · Across the chess community"));
put("semanticIntro",t(
 "Unifica conceptos, protagonistas y situaciones entre titulares en inglés y español. Distingue la misma noticia de compartir simplemente protagonista; todas las coincidencias requieren revisión.",
 "Connects concepts, people and events across English/Spanish headlines. Keeps a shared news event separate from a shared subject; every match needs editorial review."
));
$("semanticStats").innerHTML=[
 stat(t("Grupos detectados","Detected clusters"),n(clusters.length),
      t("Con al menos dos creadores","At least two independent creators")),
 stat(t("Eventos con outliers","Events with measured outliers"),
      n(clusters.filter(x=>x.status==="verified_overperformance").length),
      t("No confirman la noticia","Does not independently verify news")),
 stat(t("Con creadores externos","Including new channels"),
      n(clusters.filter(x=>x.newExternalCreators>0).length),
      t("Fuente pública YouTube","Public YouTube titles")),
 stat(t("Muestra externa EN","External EN video samples"),
      n(semantic.sourceVideos?.externalEn||0),
      t("Sin baseline histórico aún","Historical baselines still accruing"))
].join("");
let semanticMode="all";
function showSemantic(){
 const filtered=clusters.filter(x=>semanticMode==="all"||
  (semanticMode==="events"&&x.kind!=="person")||
  (semanticMode==="cross"&&x.crossMarket));
 $("semanticCards").innerHTML=filtered.length?filtered.slice(0,20).map(x=>{
  const event=x.kind!=="person";const measured=x.status==="verified_overperformance";
  const tag=x.kind==="semantic-similarity"?
    t("SIMILITUD DE TITULARES · REVISIÓN","TITLE SIMILARITY · REVIEW"):
    measured?t("OUTLIERS EN VARIOS CANALES","MULTI-CREATOR OUTLIERS"):
    event?t("MISMA SITUACIÓN · REVISAR","SAME EVENT TYPE · REVIEW"):
    t("MISMO PROTAGONISTA, NO MISMO SUCESO","SAME SUBJECT, NOT SAME EVENT");
  const rows=(x.examples||[]).map(v=>'<div>'+
     '<span class="hint">'+escapeHtml((v.market||"").toUpperCase())+
     (v.source==="external_scout"?" · NEW SCOUT":"")+' · '+escapeHtml(v.creator||"")+'</span>'+
     '<div>'+link(v.url,v.title||v.id)+
     (typeof v.outlierRatio==="number"?
      ' <span class="badge">'+n(v.outlierRatio)+'×</span>':"")+'</div></div>').join("");
  return '<article class="card semantic-card">'+
   '<span class="badge '+(measured?"":"caution")+'">'+tag+'</span>'+
   '<h3 style="margin-top:12px">'+escapeHtml(es?x.nameEs:x.nameEn)+'</h3>'+
   '<div class="source-split">'+
   '<div><small>'+escapeHtml(t("Creadores","Creators"))+'</small><strong>'+n(x.creatorCount)+'</strong></div>'+
   '<div><small>'+escapeHtml(t("Con outlier","With outlier"))+'</small><strong>'+n(x.outlierCreatorCount)+'</strong></div>'+
   '<div><small>'+escapeHtml(t("Nuevos","New Scout"))+'</small><strong>'+n(x.newExternalCreators)+'</strong></div>'+
   '</div><p class="hint">'+escapeHtml(t("Mercados: ","Markets: "))+
   escapeHtml((x.markets||[]).map(v=>v.toUpperCase()).join(" + "))+
   " · "+escapeHtml(x.warning)+'</p><div class="evidence-lines">'+rows+'</div></article>';
 }).join(""):'<div class="empty">'+escapeHtml(t(
  "No hay suficientes titulares de creadores distintos para esta combinación de evidencias.",
  "Not enough independent creator headlines for this evidence filter."))+'</div>';
}
for(const b of document.querySelectorAll("[data-semantic]")){
 const value=b.dataset.semantic;
 b.textContent=value==="all"?t("Todos","All"):value==="events"?
  t("Noticias y eventos","Events"):t("Ambos idiomas","Both markets");
 b.addEventListener("click",()=>{
  semanticMode=value;
  for(const el of document.querySelectorAll("[data-semantic]"))
    el.setAttribute("aria-pressed",String(el===b));
  showSemantic();
 });
}
showSemantic();
})();