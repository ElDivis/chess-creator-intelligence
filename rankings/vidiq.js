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
es:{title:"YouTube · ranking con histórico vidIQ",creator:"Creador",views:"Vistas ganadas",prev:"Período anterior",progress:"Crecimiento",subs:"Suscriptores netos",score:"Creator /100",source:"Datos de canal: vidIQ y YouTube Data API.",intro:"Ya tenemos series históricas para los {count} creadores. Las vistas y la evolución proceden de contadores fechados. La nota Creator es provisional porque los likes/comentarios son acumulados de vídeos recientes, no interacciones ganadas durante todo el período.",method:"Creator Rating y Partnerships Impact son distintos: el segundo prioriza alcance ponderado (50 %), aceleración absoluta y relativa (25 %), reacciones (15 %) y formatos largos observados (10 %); no predice ROI ni encaje de marca. El Momentum muestra aceleración sin inventar interacciones. IMPORTANTE: se exigen 3 vídeos, 10.000 vistas ponderadas en la muestra, 75 % de completitud de likes/comentarios y una relación muestra/visitas mensuales del 15 % (indicador orientativo; NO es cobertura real). El ×3 de los largos se atenúa si los vídeos observados son poco representativos. Las notas son estimaciones con suscriptores públicos redondeados; un guion significa datos insuficientes.",coverage:"creadores · con vistas medidas",ratings:"notas Creator provisionales",estimated:"Estimado",noInteractions:"Sin muestra de likes/comentarios suficiente para puntuar",counter:"Contador de vistas corregido o reducido; excluido hasta resolver la anomalía",none:"No disponible",warn:"Ajuste del catálogo de vídeos",shortLabel:"Visitas",progressLabel:"Progreso",estLabel:"Creator estimado",stable:"sin cambios"},
en:{title:"YouTube · vidIQ historical ranking",creator:"Creator",views:"Views gained",prev:"Prior period",progress:"Growth",subs:"Net subscribers",score:"Creator /100",source:"Channel data: vidIQ and YouTube Data API.",intro:"We now have historical series for all {count} creators. Reach and growth come from dated public channel counters. Creator scores are provisional: like/comment evidence comes from cumulative totals on recent uploads, not from all engagement gained in the selected period.",method:"Creator Rating and Partnerships Impact differ: the latter weights observed reach (50%), absolute + relative acceleration (25%), reactions (15%) and long-form mix (10%); it does not predict ROI or brand fit. Reach momentum does not invent engagement. IMPORTANT: scores require 3 videos, 10,000 weighted sample views, 75% like/comment completeness and a 15% recent-video-lifetime/channel-period view ratio (heuristic, NOT measured coverage). The long-form ×3 is discounted when the sample is weak. Scores remain estimates; subscriber counters are rounded and missing is not zero.",coverage:"creators · measured reach",ratings:"provisional Creator scores",estimated:"Estimated",noInteractions:"Insufficient sampled likes/comments to score",counter:"View counter corrected or reduced; excluded pending review",none:"Unavailable",warn:"Video catalog adjustment",shortLabel:"Views",progressLabel:"Growth",estLabel:"Estimated Creator",stable:"no change"}};
function currentState(){
 const platform=document.querySelector('[data-platform][aria-pressed="true"]')?.dataset.platform||"youtube";
 const days=document.querySelector('[data-days][aria-pressed="true"]')?.dataset.days||"30";
 const lang=$("en")?.getAttribute("aria-pressed")==="true"?"en":"es";
 const mode=document.querySelector('[data-ranking-mode][aria-pressed="true"]')?.dataset.rankingMode||"rating";
 return {platform,days,lang,mode};
}
function sortedRows(rows){
 const col=state.sort==="rating"?"rating":state.sort==="impact"?"partnershipsImpact":
  state.sort==="momentum"?"momentumScore":state.sort==="progress"?"progressPct":"gainedViews";
 return [...rows].sort((a,b)=>{
  const av=num(a[col])?a[col]:-Infinity;
  const bv=num(b[col])?b[col]:-Infinity;
  return bv-av || (b.gainedViews??0)-(a.gainedViews??0) || a.name.localeCompare(b.name);
 });
}
const reasons={
es:{counter_anomaly:"Contador de vistas corregido o reducido",missing_engagement_sample:"No hay vídeos recientes observados",missing_interactions:"Likes o comentarios incompletos",too_few_videos:"Menos de 3 vídeos comparables",too_few_sample_views:"Muy pocas vistas en la muestra",unrepresentative_sample:"Muestra demasiado pequeña frente al tráfico del canal",missing_previous_period:"Falta el período anterior",unreliable_upload_count:"Número de publicaciones no comparable",missing_subscriber_change:"Sin capturas comparables de suscriptores",missing_period_views:"Sin vistas comparables",insufficient_dimensions:"Faltan componentes fiables"},
en:{counter_anomaly:"Corrected or reduced channel view counter",missing_engagement_sample:"No recent uploads observed",missing_interactions:"Missing likes or comments",too_few_videos:"Fewer than three comparable videos",too_few_sample_views:"Too few sample views",unrepresentative_sample:"Sample too small relative to channel traffic",missing_previous_period:"Missing previous period",unreliable_upload_count:"Publishing counts are not comparable",missing_subscriber_change:"No comparable subscriber data",missing_period_views:"No comparable channel views",insufficient_dimensions:"Missing reliable components"}
};
function evidenceDetails(r,lang){
 const sample=r.observedEngagement;
 if(!sample)return "";
 const es=lang==="es";
 const lines=[
 (es?"Vídeos válidos: ":"Valid videos: ")+fmt(sample.n,lang)+"/"+fmt(sample.observed,lang),
 (es?"Vistas acumuladas de la muestra: ":"Lifetime sampled views: ")+fmt(sample.views,lang),
 (es?"Relación muestra/visitas mensuales: ":"Sample/monthly view ratio: ")+dec((sample.sampleToChannelRatio||0)*100,lang)+" %"+
 (es?" (NO mide cobertura real)":" (NOT measured coverage)"),
 (es?"Completitud de métricas: ":"Interaction completeness: ")+dec(sample.interactionCompleteness*100,lang)+" %",
 ];
 if(num(r.effectiveFormatMultiplier)){
  lines.push((es?"Multiplicador de largos aplicado: ":"Effective long multiplier: ")+
   dec(r.effectiveFormatMultiplier,lang)+"×"+
   (es?" (máximo editorial ×3)":" (editorial maximum ×3)"));
 }
 if(r.contributions){
  lines.push((es?"Aportes a la nota: ":"Rating contributions: ")+Object.entries(r.contributions).map(([k,v])=>k+" "+dec(v,lang)).join(" · "));
  lines.push((es?"Engagement: interacciones ":"Engagement: reactions ")+dec(r.reactionContribution,lang)+" + "+
             (es?"captación ":"community ")+dec(r.communityContribution,lang));
 }
 if(r.weightSensitivity){
  lines.push((es?"Sensibilidad al peso de largos: ":"Long-form weight sensitivity: ")+
   Object.entries(r.weightSensitivity).map(([k,v])=>k+"× "+dec(v.rating,lang)+"/100").join(" · "));
 }
 if(num(r.momentumScore)){
  lines.push((es?"Momentum 7/30d (relativo + absoluto): ":"Reach momentum (relative + absolute): ")+
    dec(r.momentumScore,lang)+"/100");
 }
 if(r.growth90){
  lines.push((es?"Últimos 90 días: ":"Last 90 days: ")+fmt(r.growth90.gainedViews,lang)+
    (es?" vistas netas; crecimiento ":" net views; growth ")+
    (num(r.growth90.progressPct)?dec(r.growth90.progressPct,lang)+" %":"—")+
    "; Momentum "+dec(r.growth90.momentumScore,lang)+"/100");
 }
 if(r.impactDimensions){
  lines.push("Partnerships Impact: "+dec(r.partnershipsImpact,lang)+"/100 · "+
    Object.entries(r.impactDimensions).map(([k,v])=>k+" "+dec(v,lang)).join(" · "));
 }
 if(r.subscriberRounding){
  lines.push((es?"Rango indicativo por redondeo de suscriptores: ":"Indicative range from rounded subscribers: ")+
   dec(r.subscriberRounding.range[0],lang)+"–"+dec(r.subscriberRounding.range[1],lang)+"/100");
 }
 return '<details class="vdq-info"><summary>'+(es?"Ver fuentes y sensibilidad":"Sources & sensitivity")+
 '</summary>'+lines.map(x=>'<p>'+esc(x)+'</p>').join("")+'</details>';
}
function rowHTML(r,i,lang){
 const t=tr[lang],es=lang==="es",ok=num(r.gainedViews),rated=num(r.rating);
 const isRanked=ok&&(state.sort!=="rating"||rated)&&
  (state.sort!=="impact"||num(r.partnershipsImpact))&&
  (state.sort!=="momentum"||num(r.momentumScore))&&
  (state.sort!=="progress"||num(r.progressPct));
 const impact=num(r.partnershipsImpact)?dec(r.partnershipsImpact,lang)+"/100":"—";
 const creator=rated?dec(r.rating,lang)+"/100":"—";
 const impactPrimary=state.sort==="impact";
 const score=impactPrimary?
  '<strong>'+impact+'</strong><div class="vdq-meta">Partnerships Impact · '+t.estimated+'</div>'+ 
  '<div class="vdq-meta">Creator: '+creator+'</div>':
  '<strong>'+creator+'</strong><small class="vdq-pill">'+t.estimated+'</small>'+ 
  '<div class="vdq-meta">Partnerships Impact: '+impact+'</div>';
 const progress=num(r.progressPct)?'<strong class="vdq-change '+(r.progressPct>0?"up":r.progressPct<0?"down":"")+'">'+
 (r.progressPct>0?"+":"")+dec(r.progressPct,lang)+' %</strong>':"—";
 const issue=!rated?(reasons[lang][r.status]||t.noInteractions):"";
 const link=r.url&&r.url.startsWith("https://www.youtube.com/")?'<a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.name)+'</a>':esc(r.name);
 const asOf=r.asOf?esc(r.asOf):"—";
 const confidence=rated?'<div class="vdq-meta">'+fmt(r.observedEngagement?.n,lang)+" "+
 (es?"vídeos con métricas":"videos with metrics")+" · "+
 (r.confidence==="medium"?(es?"confianza media":"medium confidence"):(es?"confianza baja":"low confidence"))+'</div>':"";
 return '<div class="vdq-row">'+
 '<div class="vdq-pos">'+(isRanked?i+1:"—")+'</div>'+
 '<div><strong>'+link+'</strong><div class="vdq-meta">'+asOf+
 (r.catalogWarning?' · '+t.warn:'')+'</div></div>'+
 '<div><div class="vdq-number">'+fmt(r.gainedViews,lang)+'</div><div class="vdq-meta">'+r.periodDays+'d · '+esc(r.sourceEnd||"vidIQ")+'</div></div>'+
 '<div class="vdq-previous"><div class="vdq-number">'+fmt(r.previousViews,lang)+'</div><div class="vdq-meta">'+(r.fromDate?esc(r.fromDate):"")+'</div></div>'+
 '<div>'+progress+(num(r.momentumScore)?'<div class="vdq-meta">Momentum '+dec(r.momentumScore,lang)+'/100</div>':'')+
 (r.growth90&&num(r.growth90.progressPct)?'<div class="vdq-meta">90d '+(r.growth90.progressPct>0?'+':'')+dec(r.growth90.progressPct,lang)+' %</div>':'')+'</div>'+
 '<div class="vdq-subs"><strong>'+(num(r.subscribersGained)&&r.subscribersGained>0?"+":"")+fmt(r.subscribersGained,lang)+'</strong><div class="vdq-meta">'+t.subs+'</div></div>'+
 '<div><div class="vdq-score">'+score+'</div>'+
 (issue?'<div class="vdq-error">'+esc(issue)+'</div>':'')+
 confidence+evidenceDetails(r,lang)+'</div></div>';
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
 $("vidiqIntro").textContent=text.intro.replace("{count}",String(preview.windows?.["30"]?.length??0));
 $("vidiqMethod").textContent=text.method+" "+text.source;
 $("vidiqCoverage").textContent=data.length+" "+text.coverage+" · "+data.filter(x=>num(x.rating)).length+" "+text.ratings;
 $("vidiqHealth").textContent=lang==="es"?
  data.filter(x=>num(x.gainedViews)).length+" canales con vistas comparables · "+
  data.filter(x=>num(x.rating)).length+" con nota provisional auditable · "+
  data.filter(x=>!num(x.rating)).length+" sin nota por falta de evidencia. Sin nota NO equivale a cero.":
  data.filter(x=>num(x.gainedViews)).length+" channels with measured views · "+
  data.filter(x=>num(x.rating)).length+" with auditable provisional ratings · "+
  data.filter(x=>!num(x.rating)).length+" without a score due to limited evidence. Missing is NOT zero.";
 $("vidiqHCreator").textContent=text.creator;$("vidiqHViews").textContent=text.views;
 $("vidiqHPrev").textContent=text.prev;$("vidiqHProgress").textContent=text.progress;
 $("vidiqHSubs").textContent=text.subs;$("vidiqHScore").textContent=text.score+" / Partnerships";
 for(const button of document.querySelectorAll("[data-vidiq-sort]")){
  button.setAttribute("aria-pressed",String(state.sort===button.dataset.vidiqSort));
  button.textContent=button.dataset.vidiqSort==="views"?text.shortLabel:
   button.dataset.vidiqSort==="rating"?text.estLabel:
   button.dataset.vidiqSort==="impact"?"Partnerships Impact":
   button.dataset.vidiqSort==="momentum"?"Momentum":text.progressLabel;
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