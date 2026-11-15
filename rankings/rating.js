(()=>{
"use strict";
const $=id=>document.getElementById(id);
const dataset=RANKING_DATA.rating4||{};
const ratings=dataset;
const state={mode:"rating",platform:"youtube",days:"30",lang:"es",selected:null};
const t={
es:{title:"Evaluación editorial de creadores",note:"Valoración reproducible: progreso 35 %, visibilidad 30 %, engagement 25 % y regularidad 10 %. La confianza de los datos se muestra aparte.",
list:"Creator Rating · 0–100",historical:"Evolución del Creator Rating",method:"Cómo interpretar la nota",ready:"Evaluaciones verificadas",pending:"En espera de histórico",window:"Ventana",coverage:"Plataformas",until:"Fecha del último corte",
explanation:"La nota no depende de suscriptores ni de percentiles. Los umbrales y pesos son criterios editoriales explícitos. Sin capturas para dos períodos consecutivos, no se calcula una puntuación. Global exige YouTube e Instagram con fechas alineadas; TikTok todavía no forma parte de esta nota.",
history:"Evolución real de la puntuación calculada sobre capturas comparables. El cambio de nota solo se muestra frente a otra puntuación anterior separada por una ventana completa.",
confidence:"Confianza",high:"Alta",medium:"Media",insufficient:"No evaluable",gain:"Vistas ganadas",progress:"Progreso",visibility:"Visibilidad",engagement:"Interacción",regularity:"Regularidad",previous:"Período anterior",change:"Variación de rating",evidence:"Cobertura",platforms:"plataformas verificadas",missing:"Sin nota fiable",rating:"Rating",show:"Ver evolución",no_history:"Aún no hay dos calificaciones suficientemente separadas para mostrar una tendencia.",rating_pending:"La evaluación aparecerá cuando existan capturas completas de dos ventanas consecutivas y muestra de interacciones suficiente.",
statuses:{pending_history:"Falta histórico de la ventana actual",pending_progress:"Falta el período anterior para medir progreso",missing_profile:"Datos de este perfil no observados",partial_inventory:"Catálogo incompleto o desactualizado",missing_channel_reach:"Faltan vistas oficiales del canal",inconsistent_sources:"Diferencia anómala entre fuentes",limited_video_coverage:"Vídeos observados cubren poco tráfico del canal",small_sample:"Muestra de vistas insuficiente",missing_engagement:"Faltan likes/comentarios comparables",missing_evidence:"Evidencia insuficiente",missing_platform_rating:"Falta rating verificable de una plataforma",unaligned_dates:"Fechas de plataformas no alineadas"}},
en:{title:"Editorial creator evaluation",note:"Reproducible editorial rating: progress 35%, visibility 30%, engagement 25%, regularity 10%. Data confidence is shown separately.",
list:"Creator Rating · 0–100",historical:"Creator Rating evolution",method:"How the rating works",ready:"Verified ratings",pending:"Awaiting historical evidence",window:"Window",coverage:"Platforms",until:"Latest observation",
explanation:"The rating is not based on subscriber size or percentiles. Thresholds and weights are explicit editorial decisions. No rating is calculated until two consecutive comparable periods exist. Global requires YouTube and Instagram with aligned dates; TikTok is not included yet.",
history:"Rating calculated from genuine comparable snapshots. A rating change requires another rating at least one full window earlier.",
confidence:"Confidence",high:"High",medium:"Medium",insufficient:"Not rateable",gain:"Views gained",progress:"Progress",visibility:"Visibility",engagement:"Interaction",regularity:"Regularity",previous:"Previous period",change:"Rating change",evidence:"Coverage",platforms:"verified platforms",missing:"No reliable rating",rating:"Rating",show:"Show evolution",no_history:"There are not yet two sufficiently separated ratings to show a trend.",rating_pending:"A rating will appear after two consecutive complete comparison windows and sufficient interaction coverage.",
statuses:{pending_history:"Window history not yet available",pending_progress:"Previous period missing for progress",missing_profile:"Profile data not observed",partial_inventory:"Incomplete or stale content inventory",missing_channel_reach:"Missing official channel reach",inconsistent_sources:"Inconsistent sources",limited_video_coverage:"Video sample covers too little channel traffic",small_sample:"Insufficient view sample",missing_engagement:"Missing comparable likes/comments",missing_evidence:"Insufficient evidence",missing_platform_rating:"One platform rating is missing",unaligned_dates:"Platforms have misaligned dates"}}};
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
 const tr=t[state.lang],rated=entry&&valid(entry.rating),current=state.selected===row.key;
 const confidence=rated?tr[entry.confidence]||tr.insufficient:tr.insufficient;
 const change=rated&&valid(entry.ratingChange)?'<span class="rating-change '+(entry.ratingChange>0?"rating-up":entry.ratingChange<0?"rating-down":"")+'">'+
 (entry.ratingChange>0?"+":"")+fmt(entry.ratingChange)+' '+tr.change+'</span>':'<span class="tiny">'+tr.no_history+'</span>';
 const dims=rated?entry.dimensions:null;
 const stats=dims?'<div class="rating-details">'+bar(tr.progress,dims.progress)+bar(tr.visibility,dims.visibility)+bar(tr.engagement,dims.engagement)+bar(tr.regularity,dims.regularity)+'</div>':"";
 const confidenceLabel='<span class="badge '+(rated&&entry.confidence==="high"?"":"warn")+'">'+tr.confidence+': '+confidence+'</span>';
 const platformText=state.platform==="combined"?"2/2":state.platform==="youtube"?"1/1 YouTube":"1/1 Instagram";
 const fact=rated&&state.platform==="combined"?'<div class="rating-facts">YouTube: '+fmt(entry.platforms?.youtube)+'/100 · Instagram: '+fmt(entry.platforms?.instagram)+'/100 · '+tr.evidence+': 2/2</div>':rated?'<div class="rating-facts">'+tr.gain+': '+fmt(entry.reachGained)+' · '+tr.previous+': '+fmt(entry.priorReachGained)+
 '<br>'+tr.progress+': '+(entry.progressPercent>0?"+":"")+fmt(entry.progressPercent)+' % · '+tr.evidence+': '+platformText+
 (state.platform==="combined"?" · YouTube "+fmt(entry.platforms?.youtube)+" / Instagram "+fmt(entry.platforms?.instagram):"")+'</div>':
 '<p class="rating-facts">'+esc(notice(entry?.status||"pending_history"))+'</p>';
 const disabled=!rated?" disabled":"";
 return '<article class="rating-card" aria-pressed="'+current+'"><div class="flex"><div><h3>'+esc(row.name)+'</h3><span class="tiny">'+esc(row.category||row.platform||"")+'</span></div>'+
 confidenceLabel+'</div><div style="margin-top:12px">'+(rated?'<span class="rating-number">'+fmt(entry.rating)+'<small> / 100</small></span>':
 '<span class="rating-pending">— / 100</span>')+'</div>'+change+stats+fact+
 '<div class="flex" style="margin-top:14px"><span class="tiny">'+esc(entry?.currentDate||row.snapshotDate||"—")+'</span><button type="button" data-rating-key="'+esc(row.key)+'"'+disabled+'>'+tr.show+'</button></div></article>';
}
function plot(entry,name){
 const tr=t[state.lang],series=entry?.history||[];
 $("ratingHistoryTitle").textContent=tr.historical+" · "+name;
 $("ratingHistorySub").textContent=entry?.currentDate||"";
 if(series.length<2){$("ratingHistory").innerHTML='<div class="empty">'+tr.no_history+'</div>';return;}
 const records=series.filter(p=>valid(p.rating));
 if(records.length<2){$("ratingHistory").innerHTML='<div class="empty">'+tr.no_history+'</div>';return;}
 const w=800,h=245,left=46,right=20,top=19,bottom=40;
 const x=i=>left+i*(w-left-right)/Math.max(1,records.length-1);
 const y=n=>top+(100-n)*(h-top-bottom)/100;
 const grid=[0,25,50,75,100].map(val=>'<line x1="'+left+'" y1="'+y(val)+'" x2="'+(w-right)+'" y2="'+y(val)+'" stroke="#294354" stroke-dasharray="4 4"/><text x="'+(left-9)+'" y="'+(y(val)+4)+'" text-anchor="end" class="axis">'+val+'</text>').join("");
 const p=records.map((item,i)=>(i?"L":"M")+x(i).toFixed(1)+","+y(item.rating).toFixed(1)).join(" ");
 const dots=records.map((item,i)=>'<circle cx="'+x(i)+'" cy="'+y(item.rating)+'" r="4" fill="#53d7c0"><title>'+esc(item.date+" · "+fmt(item.rating)+"/100")+'</title></circle>').join("");
 const labels=[0,Math.floor((records.length-1)/2),records.length-1].filter((i,pos,arr)=>arr.indexOf(i)===pos).map(i=>'<text x="'+x(i)+'" y="'+(h-13)+'" text-anchor="middle" class="axis">'+esc(records[i].date.slice(5))+'</text>').join("");
 $("ratingHistory").innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(tr.historical+" "+name)+'">'+grid+'<path d="'+p+'" fill="none" stroke="#53d7c0" stroke-width="3"/>'+dots+labels+'</svg>';
}
function render(){
 refreshControls();
 const tr=t[state.lang];
 const cat=$("category")?.value||"all";
 const records=findRows().filter(row=>state.platform!=="youtube"||cat==="all"||row.category===cat).map(row=>({row,entry:ratingOf(row)}));
 $("metric").disabled=state.mode==="rating"||state.platform==="combined";
 $("display").disabled=state.mode==="rating";
 $("format").disabled=state.mode==="rating"||state.platform!=="youtube";
 const rated=records.filter(x=>valid(x.entry?.rating)).sort((a,b)=>b.entry.rating-a.entry.rating||a.row.name.localeCompare(b.row.name));
 const pending=records.filter(x=>!valid(x.entry?.rating)).sort((a,b)=>a.row.name.localeCompare(b.row.name));
 const list=rated.concat(pending);
 $("ratingModeTitle").textContent=tr.title;
 $("ratingModeNote").textContent=tr.note;
 $("ratingListTitle").textContent=tr.list;
 $("ratingHistoryMethod").textContent=tr.history;
 $("ratingMethodTitle").textContent=tr.method;
 $("ratingMethodNote").textContent=tr.explanation;
 const latest=state.platform==="youtube"?RANKING_DATA.sources?.youtubeVideos:state.platform==="instagram"?RANKING_DATA.sources?.instagramReels:null;
 const coverage=state.platform==="combined"?"2": "1";
 const stats=[[tr.ready,String(rated.length)],[tr.pending,String(pending.length)],[tr.window,state.days+"d"],[tr.coverage,coverage+"/2"]];
 $("ratingSummary").innerHTML=stats.map(([label,value])=>'<div><b>'+esc(value)+'</b><span>'+esc(label)+'</span></div>').join("");
 $("ratingDataStatus").textContent=rated.length?tr.ready:tr.pending;
 $("ratingDataStatus").className="badge"+(!rated.length?" warn":"");
 $("ratingCoverageMessage").textContent=rated.length?
 tr.ready+": "+rated.length+". "+tr.explanation:
 tr.rating_pending+" "+(latest||"");
 $("ratingCards").innerHTML=list.length?list.map(({row,entry})=>card(row,entry)).join(""):'<div class="empty">'+tr.rating_pending+'</div>';
 const chosen=rated.find(x=>x.row.key===state.selected)||rated[0];
 state.selected=chosen?.row.key||null;
 if(chosen)plot(chosen.entry,chosen.row.name);
 else{$("ratingHistoryTitle").textContent=tr.historical;$("ratingHistorySub").textContent="";$("ratingHistory").innerHTML='<div class="empty">'+tr.no_history+'</div>';}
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
for(const b of document.querySelectorAll("[data-platform],[data-days],#es,#en"))
 b.addEventListener("click",()=>{state.selected=null;render();});
$("category").addEventListener("change",render);
changeMode("rating");render();
})();