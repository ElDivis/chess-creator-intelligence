(()=>{
"use strict";
const $=id=>document.getElementById(id);
const dataset=RANKING_DATA.rating4||{};
const ratings=dataset;
const scoreFromUrl=new URLSearchParams(location.search).get("score");
const state={mode:"rating",platform:"youtube",days:"30",lang:"es",selected:null,
 score:["creator","trend","consistency"].includes(scoreFromUrl)?scoreFromUrl:"creator"};
const t={
es:{title:"Evaluación editorial de creadores",note:"Valoración editorial: visibilidad 40 %, engagement 35 % (interacción + captación), progreso 15 % y regularidad 10 %. La confianza de los datos se muestra aparte.",
list:"Creator Rating · 0–100",historical:"Evolución del Creator Rating",method:"Cómo interpretar la nota",ready:"Evaluaciones verificadas",pending:"En espera de histórico",window:"Ventana",coverage:"Plataformas",until:"Fecha del último corte",
explanation:"La nota no depende del total de seguidores ni de percentiles. El crecimiento neto de seguidores por visita es una señal orientativa de captación, no una conversión atribuida. Las escalas son editoriales y Global exige YouTube e Instagram verificados.",
history:"Evolución real de la puntuación calculada sobre capturas comparables. El cambio de nota solo se muestra frente a otra puntuación anterior separada por una ventana completa.",
confidence:"Confianza",high:"Alta",medium:"Media",insufficient:"No evaluable",gain:"Vistas ganadas",progress:"Progreso",visibility:"Visibilidad",engagement:"Interacción",regularity:"Regularidad",previous:"Período anterior",change:"Variación de rating",evidence:"Cobertura",platforms:"plataformas verificadas",missing:"Sin nota fiable",rating:"Rating",show:"Ver evolución",no_history:"Aún no hay dos calificaciones suficientemente separadas para mostrar una tendencia.",rating_pending:"La evaluación aparecerá cuando existan capturas completas de dos ventanas consecutivas y muestra de interacciones suficiente.",
statuses:{pending_history:"Falta histórico de la ventana actual",pending_progress:"Falta el período anterior para medir progreso",missing_profile:"Datos de este perfil no observados",partial_inventory:"Catálogo incompleto o desactualizado",missing_channel_reach:"Faltan vistas oficiales del canal",inconsistent_sources:"Diferencia anómala entre fuentes",limited_video_coverage:"Vídeos observados cubren poco tráfico del canal",small_sample:"Muestra de vistas insuficiente",missing_engagement:"Faltan likes/comentarios comparables",missing_evidence:"Evidencia insuficiente",missing_community_growth:"Faltan capturas comparables de suscriptores/seguidores",missing_platform_rating:"Falta rating verificable de una plataforma",unaligned_dates:"Fechas de plataformas no alineadas"}},
en:{title:"Editorial creator evaluation",note:"Editorial rating: visibility 40%, engagement 35% (interaction + community growth), progress 15%, regularity 10%. Data confidence is shown separately.",
list:"Creator Rating · 0–100",historical:"Creator Rating evolution",method:"How the rating works",ready:"Verified ratings",pending:"Awaiting historical evidence",window:"Window",coverage:"Platforms",until:"Latest observation",
explanation:"The rating does not use total subscriber size or percentiles. Net followers per gained view is an acquisition proxy, not attributable conversions. Editorial anchors are explicit. Global requires verified YouTube and Instagram data.",
history:"Rating calculated from genuine comparable snapshots. A rating change requires another rating at least one full window earlier.",
confidence:"Confidence",high:"High",medium:"Medium",insufficient:"Not rateable",gain:"Views gained",progress:"Progress",visibility:"Visibility",engagement:"Interaction",regularity:"Regularity",previous:"Previous period",change:"Rating change",evidence:"Coverage",platforms:"verified platforms",missing:"No reliable rating",rating:"Rating",show:"Show evolution",no_history:"There are not yet two sufficiently separated ratings to show a trend.",rating_pending:"A rating will appear after two consecutive complete comparison windows and sufficient interaction coverage.",
statuses:{pending_history:"Window history not yet available",pending_progress:"Previous period missing for progress",missing_profile:"Profile data not observed",partial_inventory:"Incomplete or stale content inventory",missing_channel_reach:"Missing official channel reach",inconsistent_sources:"Inconsistent sources",limited_video_coverage:"Video sample covers too little channel traffic",small_sample:"Insufficient view sample",missing_engagement:"Missing comparable likes/comments",missing_evidence:"Insufficient evidence",missing_community_growth:"Missing comparable subscriber/follower history",missing_platform_rating:"One platform rating is missing",unaligned_dates:"Platforms have misaligned dates"}}};
const scoreInfo={
 es:{
  creator:{label:"Creator Rating",summary:"Valor actual: 40 % visibilidad, 35 % engagement (70 % reacción y 30 % captación dentro del engagement), 15 % progreso y 10 % regularidad.",
   detail:"Engagement combina likes + 3×comentarios por vista con seguidores netos ganados por visita. YouTube muestra seguidores redondeados; son indicadores, no atribución de altas."},
  trend:{label:"Trend Rating",summary:"Quién está de moda y acelera: 40 % progreso relativo, 20 % crecimiento absoluto, 20 % cambio del engagement, 15 % visibilidad y 5 % regularidad.",
   detail:"Comparación de dos ventanas consecutivas; el cambio del engagement requiere interacciones válidas también en la ventana anterior."},
  consistency:{label:"Consistency Rating",summary:"Quién mantiene resultados: 75 % estabilidad de vistas en tres ventanas independientes y 25 % regularidad editorial.",
   detail:"Necesita tres períodos completos de 7 o 30 días sin solapamientos. La nota no se inventa cuando falta histórico."}
 },
 en:{
  creator:{label:"Creator Rating",summary:"Current performance: 40% visibility, 35% engagement (70% reactions + 30% community growth within engagement), 15% progress and 10% regularity.",
   detail:"Engagement combines (likes + 3×comments) per view and net new subscribers per view. Public YouTube counts are rounded; this is a proxy, not attributed signups."},
  trend:{label:"Trend Rating",summary:"What's gaining momentum: 40% relative growth, 20% absolute acceleration, 20% engagement acceleration, 15% visibility and 5% regularity.",
   detail:"Compares consecutive non-overlapping windows; prior-window interaction coverage is required."},
  consistency:{label:"Consistency Rating",summary:"Who delivers reliably: 75% view stability over three independent windows, 25% publishing regularity.",
   detail:"Requires three full non-overlapping 7- or 30-day windows; insufficient history never creates a score."}
 }
};
const scoreKey=()=>state.score==="trend"?"trendRating":state.score==="consistency"?"consistencyRating":"rating";
const changeKey=()=>state.score==="trend"?"trendChange":state.score==="consistency"?"consistencyChange":"ratingChange";
const detailsFor=(e)=>state.score==="trend"?e?.trendDimensions:state.score==="consistency"?e?.consistencyBreakdown:e?.dimensions;
const scoreFor=e=>e?.[scoreKey()];
const copyScoreUrl=()=>{
 const url=new URL(location.href);
 url.searchParams.set("score",state.score);
 history.replaceState(null,"",url.pathname+url.search+url.hash);
};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const valid=x=>typeof x==="number"&&Number.isFinite(x);
const fmt=n=>valid(n)?new Intl.NumberFormat(state.lang==="es"?"es-ES":"en-US",{maximumFractionDigits:1}).format(n):"—";
const findRows=()=>state.platform==="youtube"?(RANKING_DATA.youtube?.[state.days]?.all||[]):state.platform==="instagram"?(RANKING_DATA.instagram?.[state.days]||[]):(RANKING_DATA.combined?.[state.days]||[]);
function refreshControls(){
 const current=document.querySelector('[data-platform][aria-pressed="true"]');
 const days=document.querySelector('[data-days][aria-pressed="true"]');
 const lang=document.getElementById("en")?.getAttribute("aria-pressed")==="true"?"en":"es";
 state.platform=current?.dataset.platform||"youtube";
 state.days=days?.dataset.days||"30";
 state.lang=lang;
}
function ratingOf(row){return ratings[state.platform]?.[state.days]?.[row.key]||null;}
function notice(reason){return t[state.lang].statuses[reason]||t[state.lang].missing;}
function bar(label,value){
 return '<div class="rating-component"><span>'+label+'</span><div class="rating-track"><span style="width:'+Math.min(100,Math.max(0,value))+'%"></span></div><strong>'+fmt(value)+'</strong></div>';
}
function card(row,entry){
 const tr=t[state.lang],rating=scoreFor(entry),rated=valid(rating),current=state.selected===row.key;
 const confidence=rated?tr[entry.confidence]||tr.insufficient:tr.insufficient;
 const diff=entry?.[changeKey()];
 const change=rated&&valid(diff)?'<span class="rating-change '+(diff>0?"rating-up":diff<0?"rating-down":"")+'">'+
 (diff>0?"+":"")+fmt(diff)+' '+tr.change+'</span>':'<span class="tiny">'+tr.no_history+'</span>';
 const dims=rated?detailsFor(entry):null;
 const titles=state.score==="trend"?
  [tr.progress,state.lang==="es"?"Crecimiento absoluto":"Absolute growth",state.lang==="es"?"Aceleración de interacción":"Engagement momentum",tr.visibility,tr.regularity]:
  state.score==="consistency"?
  [state.lang==="es"?"Estabilidad":"Stability",tr.regularity]:
  [tr.progress,tr.visibility,tr.engagement,tr.regularity];
 const names=state.score==="trend"?["progress","absoluteGrowth","engagementTrend","visibility","regularity"]:
  state.score==="consistency"?["stability","regularity"]:["progress","visibility","engagement","regularity"];
 const stats=dims?'<div class="rating-details">'+names.map((k,i)=>valid(dims[k])?bar(titles[i],dims[k]):"").join("")+'</div>':"";
 const confidenceLabel='<span class="badge '+(rated&&entry.confidence==="high"?"":"warn")+'">'+tr.confidence+': '+confidence+'</span>';
 const platformText=state.platform==="combined"?"2/2":state.platform==="youtube"?"1/1 YouTube":"1/1 Instagram";
 let fact;
 if(!rated)fact='<p class="rating-facts">'+esc(notice(entry?.status||"pending_history"))+'</p>';
 else if(state.platform==="combined")fact='<div class="rating-facts">YouTube: '+fmt(entry.platforms?.youtube)+'/100 · Instagram: '+fmt(entry.platforms?.instagram)+'/100 · '+tr.evidence+': 2/2</div>';
 else fact='<div class="rating-facts">'+tr.gain+': '+fmt(entry.reachGained)+' · '+tr.previous+': '+fmt(entry.priorReachGained)+
 '<br>'+tr.progress+': '+(entry.progressPercent>0?"+":"")+fmt(entry.progressPercent)+' % · '+tr.evidence+': '+platformText+'</div>';
 const community=state.score==="creator"&&rated&&entry?.engagementBreakdown?
 '<div class="rating-facts">'+(state.lang==="es"?"Interacciones":"Reactions")+': '+fmt(entry.engagementBreakdown.reactions)+'/100 · '+
 (state.lang==="es"?"Captación":"Community")+': '+fmt(entry.engagementBreakdown.community)+'/100'+
 (state.platform!=="combined"?' · '+(state.lang==="es"?"Nuevos seguidores netos":"Net new followers")+': '+
 ((entry.subscribersGained>0)?"+":"")+fmt(entry.subscribersGained):"")+'</div>':"";
 const secondary=state.score==="creator"?
 '<div class="rating-facts">Trend: '+fmt(entry?.trendRating)+'/100 · Consistency: '+fmt(entry?.consistencyRating)+'/100</div>':
 state.score==="trend"?'<div class="rating-facts">Creator: '+fmt(entry?.rating)+'/100 · Consistency: '+fmt(entry?.consistencyRating)+'/100</div>':
 '<div class="rating-facts">Creator: '+fmt(entry?.rating)+'/100 · Trend: '+fmt(entry?.trendRating)+'/100</div>';
 const disabled=!rated?" disabled":"";
 return '<article class="rating-card" aria-pressed="'+current+'"><div class="flex"><div><h3>'+esc(row.name)+'</h3><span class="tiny">'+esc(row.category||row.platform||"")+'</span></div>'+
 confidenceLabel+'</div><div style="margin-top:12px">'+(rated?'<span class="rating-number">'+fmt(rating)+'<small> / 100</small></span>':
 '<span class="rating-pending">— / 100</span>')+'</div>'+change+stats+fact+community+secondary+
 '<div class="flex" style="margin-top:14px"><span class="tiny">'+esc(entry?.currentDate||row.snapshotDate||"—")+'</span><button type="button" data-rating-key="'+esc(row.key)+'"'+disabled+'>'+tr.show+'</button></div></article>';
}
function plot(entry,name){
 const tr=t[state.lang],series=entry?.history||[],metric=scoreKey();
 $("ratingHistoryTitle").textContent=tr.historical+" · "+scoreInfo[state.lang][state.score].label+" · "+name;
 $("ratingHistorySub").textContent=entry?.currentDate||"";
 if(series.length<2){$("ratingHistory").innerHTML='<div class="empty">'+tr.no_history+'</div>';return;}
 const records=series.filter(p=>valid(p[metric]));
 if(records.length<2){$("ratingHistory").innerHTML='<div class="empty">'+tr.no_history+'</div>';return;}
 const w=800,h=245,left=46,right=20,top=19,bottom=40;
 const x=i=>left+i*(w-left-right)/Math.max(1,records.length-1);
 const y=n=>top+(100-n)*(h-top-bottom)/100;
 const grid=[0,25,50,75,100].map(val=>'<line x1="'+left+'" y1="'+y(val)+'" x2="'+(w-right)+'" y2="'+y(val)+'" stroke="#294354" stroke-dasharray="4 4"/><text x="'+(left-9)+'" y="'+(y(val)+4)+'" text-anchor="end" class="axis">'+val+'</text>').join("");
 const p=records.map((item,i)=>(i?"L":"M")+x(i).toFixed(1)+","+y(item[metric]).toFixed(1)).join(" ");
 const dots=records.map((item,i)=>'<circle cx="'+x(i)+'" cy="'+y(item.rating)+'" r="4" fill="#53d7c0"><title>'+esc(item.date+" · "+fmt(item[metric])+"/100")+'</title></circle>').join("");
 const labels=[0,Math.floor((records.length-1)/2),records.length-1].filter((i,pos,arr)=>arr.indexOf(i)===pos).map(i=>'<text x="'+x(i)+'" y="'+(h-13)+'" text-anchor="middle" class="axis">'+esc(records[i].date.slice(5))+'</text>').join("");
 $("ratingHistory").innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(tr.historical+" "+name)+'">'+grid+'<path d="'+p+'" fill="none" stroke="#53d7c0" stroke-width="3"/>'+dots+labels+'</svg>';
}
function render(){
 refreshControls();
 const tr=t[state.lang],activeScore=scoreInfo[state.lang][state.score];
 const cat=$("category")?.value||"all";
 const records=findRows().filter(row=>state.platform!=="youtube"||cat==="all"||row.category===cat).map(row=>({row,entry:ratingOf(row)}));
 $("metric").disabled=state.mode==="rating"||state.platform==="combined";
 $("display").disabled=state.mode==="rating";
 $("format").disabled=state.mode==="rating"||state.platform!=="youtube";
 const rated=records.filter(x=>valid(scoreFor(x.entry))).sort((a,b)=>scoreFor(b.entry)-scoreFor(a.entry)||a.row.name.localeCompare(b.row.name));
 const pending=records.filter(x=>!valid(scoreFor(x.entry))).sort((a,b)=>a.row.name.localeCompare(b.row.name));
 const list=rated.concat(pending);
 $("ratingModeTitle").textContent=tr.title;
 $("ratingModeNote").textContent=tr.note;
 $("ratingListTitle").textContent=activeScore.label+" · 0–100";
 $("scoreDescription").textContent=activeScore.summary;
 $("ratingHistoryMethod").textContent=tr.history;
 $("ratingMethodTitle").textContent=tr.method;
 $("ratingMethodNote").textContent=activeScore.summary+" "+activeScore.detail+" "+tr.explanation;
 const latest=state.platform==="youtube"?RANKING_DATA.sources?.youtubeVideos:state.platform==="instagram"?RANKING_DATA.sources?.instagramReels:null;
 const coverage=state.platform==="combined"?"2": "1";
 const stats=[[tr.ready,String(rated.length)],[tr.pending,String(pending.length)],[tr.window,state.days+"d"],[tr.coverage,coverage+"/2"]];
 $("ratingSummary").innerHTML=stats.map(([label,value])=>'<div><b>'+esc(value)+'</b><span>'+esc(label)+'</span></div>').join("");
 $("ratingDataStatus").textContent=rated.length?tr.ready:tr.pending;
 $("ratingDataStatus").className="badge"+(!rated.length?" warn":"");
 $("ratingCoverageMessage").textContent=rated.length?
 tr.ready+": "+rated.length+". "+activeScore.summary:
 tr.rating_pending+" "+activeScore.detail+" · "+(latest||"");
 document.querySelectorAll("[data-score-kind]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.scoreKind===state.score)));
 $("ratingCards").innerHTML=list.length?list.map(({row,entry})=>card(row,entry)).join(""):'<div class="empty">'+tr.rating_pending+'</div>';
 const chosen=rated.find(x=>x.row.key===state.selected)||rated[0];
 state.selected=chosen?.row.key||null;
 if(chosen)plot(chosen.entry,chosen.row.name);
 else{$("ratingHistoryTitle").textContent=tr.historical;$("ratingHistorySub").textContent="";$("ratingHistory").innerHTML='<div class="empty">'+tr.no_history+'</div>';}
 copyScoreUrl();
}
function changeMode(mode){
 state.mode=mode;
 $("ratingPanel").hidden=mode!=="rating";
 $("legacyRankings").hidden=mode!=="metrics";
 $("metric").disabled=mode==="rating"||state.platform==="combined";
 $("display").disabled=mode==="rating";
 $("format").disabled=mode==="rating"||state.platform!=="youtube";
 for(const b of document.querySelectorAll("[data-ranking-mode]"))
  b.setAttribute("aria-pressed",String(b.dataset.rankingMode===mode));
}
for(const b of document.querySelectorAll("[data-ranking-mode]"))
 b.addEventListener("click",()=>changeMode(b.dataset.rankingMode));
$("ratingCards").addEventListener("click",event=>{
 const button=event.target.closest("button[data-rating-key]");if(!button)return;
 state.selected=button.dataset.ratingKey;render();
});
for(const b of document.querySelectorAll("[data-score-kind]"))
 b.addEventListener("click",()=>{state.score=b.dataset.scoreKind;state.selected=null;render();});
for(const b of document.querySelectorAll("[data-platform],[data-days],#es,#en"))
 b.addEventListener("click",()=>{state.selected=null;render();});
$("category").addEventListener("change",render);
changeMode("rating");render();
})();