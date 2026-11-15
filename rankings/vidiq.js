(()=>{
"use strict";
const preview=RANKING_DATA.vidiqPreview;
if(!preview||!preview.windows)return;
const $=id=>document.getElementById(id);
const state={sort:"views"};
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const num=x=>typeof x==="number"&&Number.isFinite(x);
const fmt=(v,lang)=>num(v)?new Intl.NumberFormat(lang==="es"?"es-ES":"en-US",{maximumFractionDigits:0}).format(v):"—";
const dec=(v,lang)=>num(v)?new Intl.NumberFormat(lang==="es"?"es-ES":"en-US",{maximumFractionDigits:1}).format(v):"—";
const tr={
es:{title:"YouTube · ranking con histórico vidIQ",creator:"Creador",views:"Vistas ganadas",prev:"Período anterior",progress:"Crecimiento",subs:"Suscriptores netos",score:"Creator /100",source:"Datos de canal: vidIQ y YouTube Data API.",intro:"Ya tenemos series históricas para los 36 creadores. Las vistas y la evolución proceden de contadores fechados. La nota Creator es provisional porque los likes/comentarios son acumulados de vídeos recientes, no interacciones ganadas durante todo el período.",method:"IMPORTANTE: la nota estimada utiliza las vistas reales del canal y una muestra de vídeos publicados en los últimos 30 días para aproximar engagement y la proporción de largos (×3). La muestra no equivale al tráfico total del canal. Los suscriptores públicos pueden estar redondeados. Un guion significa datos insuficientes, no cero. Las cifras incluyen el día final indicado en cada fila.",coverage:"creadores · con vistas medidas",ratings:"notas Creator provisionales",estimated:"Estimado",noInteractions:"Sin muestra de likes/comentarios suficiente para puntuar",counter:"Contador de vistas corregido o reducido; excluido hasta resolver la anomalía",none:"No disponible",warn:"Ajuste del catálogo de vídeos",shortLabel:"Visitas",progressLabel:"Progreso",estLabel:"Creator estimado",stable:"sin cambios"},
en:{title:"YouTube · vidIQ historical ranking",creator:"Creator",views:"Views gained",prev:"Prior period",progress:"Growth",subs:"Net subscribers",score:"Creator /100",source:"Channel data: vidIQ and YouTube Data API.",intro:"We now have historical series for all 36 creators. Reach and growth come from dated public channel counters. Creator scores are provisional: like/comment evidence comes from cumulative totals on recent uploads, not from all engagement gained in the selected period.",method:"IMPORTANT: estimated rating combines measured channel views with a sample of videos published in the past 30 days to approximate engagement and the long-form mix (×3). That sample is not all channel traffic. Public subscriber counts may be rounded. A dash means insufficient evidence, not zero. Row dates are explicit.",coverage:"creators · measured reach",ratings:"provisional Creator scores",estimated:"Estimated",noInteractions:"Insufficient sampled likes/comments to score",counter:"View counter corrected or reduced; excluded pending review",none:"Unavailable",warn:"Video catalog adjustment",shortLabel:"Views",progressLabel:"Growth",estLabel:"Estimated Creator",stable:"no change"}};
function currentState(){
 const platform=document.querySelector('[data-platform][aria-pressed="true"]')?.dataset.platform||"youtube";
 const days=document.querySelector('[data-days][aria-pressed="true"]')?.dataset.days||"30";
 const lang=$("en")?.getAttribute("aria-pressed")==="true"?"en":"es";
 const mode=document.querySelector('[data-ranking-mode][aria-pressed="true"]')?.dataset.rankingMode||"rating";
 return {platform,days,lang,mode};
}
function sortedRows(rows){
 const col=state.sort==="rating"?"rating":state.sort==="progress"?"progressPct":"gainedViews";
 return [...rows].sort((a,b)=>{
  const av=num(a[col])?a[col]:-Infinity;
  const bv=num(b[col])?b[col]:-Infinity;
  return bv-av || (b.gainedViews??0)-(a.gainedViews??0) || a.name.localeCompare(b.name);
 });
}
function rowHTML(r,i,lang){
 const t=tr[lang];const ok=num(r.gainedViews);
 const score=num(r.rating)?dec(r.rating,lang)+'<small class="vdq-pill">'+t.estimated+'</small>':"—";
 const progress=num(r.progressPct)?'<strong class="vdq-change '+(r.progressPct>0?"up":r.progressPct<0?"down":"")+'">'+(r.progressPct>0?"+":"")+dec(r.progressPct,lang)+' %</strong>':"—";
 const issue=r.status==="counter_anomaly"?t.counter:!num(r.rating)?t.noInteractions:"";
 const link=r.url&&r.url.startsWith("https://www.youtube.com/")?'<a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.name)+'</a>':esc(r.name);
 const asOf=r.asOf?esc(r.asOf):"—";
 return '<div class="vdq-row">'+
 '<div class="vdq-pos">'+(ok?i+1:"—")+'</div>'+
 '<div><strong>'+link+'</strong><div class="vdq-meta">'+asOf+(r.catalogWarning?' · '+t.warn:'')+'</div></div>'+
 '<div><div class="vdq-number">'+fmt(r.gainedViews,lang)+'</div><div class="vdq-meta">'+r.periodDays+'d · '+esc(r.sourceEnd||"vidIQ")+'</div></div>'+
 '<div class="vdq-previous"><div class="vdq-number">'+fmt(r.previousViews,lang)+'</div><div class="vdq-meta">'+(r.fromDate?esc(r.fromDate):"")+'</div></div>'+
 '<div>'+progress+'</div>'+
 '<div class="vdq-subs"><strong>'+(num(r.subscribersGained)&&r.subscribersGained>0?"+":"")+fmt(r.subscribersGained,lang)+'</strong><div class="vdq-meta">'+t.subs+'</div></div>'+
 '<div><div class="vdq-score">'+score+'</div>'+(issue?'<div class="vdq-error">'+esc(issue)+'</div>':num(r.rating)?'<div class="vdq-meta">'+(r.observedEngagement?.n||0)+' '+(lang==="es"?"vídeos observados":"videos observed")+' · '+(r.confidence==="medium"?"medium":"low")+'</div>':'')+'</div>'+
 '</div>';
}
function refresh(){
 const {platform,days,lang,mode}=currentState();
 const visible=platform==="youtube"&&mode==="rating";
 $("vidiqPanel").hidden=!visible;
 if(!visible){$("verifiedRatingArea").hidden=false;return;}
 const text=tr[lang],data=preview.windows[days]||[],rows=sortedRows(data);
 const verified=RANKING_DATA.rating4?.youtube?.[days]||{};
 const verifiedCount=Object.values(verified).filter(x=>num(x?.rating)).length;
 $("verifiedRatingArea").hidden=verifiedCount===0;
 $("vidiqTitle").textContent=text.title+" · "+days+"d";
 $("vidiqIntro").textContent=text.intro;
 $("vidiqMethod").textContent=text.method+" "+text.source;
 $("vidiqCoverage").textContent=data.length+" "+text.coverage+" · "+data.filter(x=>num(x.rating)).length+" "+text.ratings;
 $("vidiqHCreator").textContent=text.creator;$("vidiqHViews").textContent=text.views;
 $("vidiqHPrev").textContent=text.prev;$("vidiqHProgress").textContent=text.progress;
 $("vidiqHSubs").textContent=text.subs;$("vidiqHScore").textContent=text.score;
 for(const button of document.querySelectorAll("[data-vidiq-sort]")){
  button.setAttribute("aria-pressed",String(state.sort===button.dataset.vidiqSort));
  button.textContent=button.dataset.vidiqSort==="views"?text.shortLabel:button.dataset.vidiqSort==="rating"?text.estLabel:text.progressLabel;
 }
 $("vidiqRows").innerHTML=rows.map((x,i)=>rowHTML(x,i,lang)).join("")||
 '<div class="empty">'+text.none+'</div>';
}
for(const b of document.querySelectorAll("[data-vidiq-sort]"))
 b.addEventListener("click",()=>{state.sort=b.dataset.vidiqSort;refresh();});
for(const b of document.querySelectorAll("[data-platform],[data-days],[data-ranking-mode],#es,#en"))
 b.addEventListener("click",refresh);
refresh();
})();