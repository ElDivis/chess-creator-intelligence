(()=>{
"use strict";
const D=RANKING_DATA,$=id=>document.getElementById(id);
const qs=new URLSearchParams(location.search);
const state={platform:["youtube","instagram","combined"].includes(qs.get("platform"))?qs.get("platform"):"youtube",
 days:["7","30"].includes(qs.get("days"))?qs.get("days"):"30",
 metric:["impact","visibility","engagement"].includes(qs.get("metric"))?qs.get("metric"):"visibility",
 format:["all","long","brief"].includes(qs.get("format"))?qs.get("format"):"all",
 display:["verified","discovery"].includes(qs.get("display"))?qs.get("display"):"discovery",
 lang:qs.get("lang")==="en"?"en":"es",category:"all"};
const i18n={
es:{intro:"Quién consigue más atención e interacción ahora. Sin utilizar el tamaño de la audiencia para ordenar: rendimiento en 7 o 30 días, por plataforma, con fuentes y cobertura verificables.",
metricLabel:"Ranking por",formatLabel:"Formato YouTube",categoryLabel:"Tipo de creador",displayLabel:"Tipo de datos",rankingHeading:"Clasificación de creadores",dualHeading:"Explorador multiplataforma",
dualNote:"YouTube e Instagram se presentan por separado. No sumamos sus reproducciones ni inventamos un ranking global sin métricas comparables.",
methodTitle:"Cómo interpretar los rankings",methodVisibility:"Visibilidad",methodEngagement:"Interacción",methodScore:"Impacto",
methodVisibilityText:"YouTube: vistas ganadas por el canal. El desglose por formatos solo incluye vídeos observados. Instagram: cambios de Reels observados; la vista exploratoria muestra vistas acumuladas de publicaciones recientes, no vistas ganadas.",
methodEngagementText:"Likes + 3 × comentarios, dividido entre vistas comparables; el índice estabiliza muestras pequeñas y exige cobertura. No equivale a espectadores únicos.",
methodScoreText:"75 % percentil de visibilidad ponderada y 25 % percentil de engagement. Largos ×3; breves ×1. Global exige ambos scores válidos y promedia YouTube e Instagram 50:50.",
caveat:"La API pública de YouTube no identifica todos los Shorts de forma fiable. Los vídeos de hasta tres minutos son una aproximación; los directos se excluyen del score. El inventario de subidas recientes no representa todo el tráfico del canal. No se rellenan datos ausentes.",
columns:["CREADOR","VISIBILIDAD","ENGAGEMENT","IMPACTO / RESULTADO","COBERTURA"],metricNames:{impact:"Impact Score",visibility:"Visibilidad",engagement:"Engagement ponderado"},
states:{pending_baseline:"Esperando 7/30 días de histórico",partial:"Muestra incompleta",small_sample:"Volumen de muestra insuficiente",incomplete_engagement:"Interacciones incompletas",insufficient_peers:"Menos de cinco candidatos comparables",pending_platform_coverage:"Faltan datos comparables en ambas plataformas",ready:"Muestra comparable"},
noData:"Todavía no hay una clasificación verificable para estos filtros. No se sustituyen métricas ausentes por cero.",
provisional:"VISTA EXPLORATORIA · No equivale a impacto validado ni a vistas ganadas en la ventana actual.",
full:"Vistas ganadas del canal",sample:"Incremento de piezas observadas",historic:"vidIQ histórico, corte",reels:"Reels publicados en la ventana: vistas acumuladas",
provisionalBadge:"Exploratorio",verifiedBadge:"Verificado",pendingBadge:"Sin serie completa",
stats:["Candidatos","Con impacto calculable","Ventana","Corte de vídeo/Reels"],empty:"Sin datos comparables todavía",link:"Ver canal",missing:"Sin datos",period:"días",weighted:"Puntos de visibilidad",unweighted:"Vistas",likes:"Likes",comments:"Comentarios",data:"Datos",sources:"Fuentes",minutes:"Breves ≤3 min (proxy de Shorts)",noGlobal:"Global requiere puntuaciones de ambas plataformas en la misma ventana; se muestra un explorador paralelo sin sumarlas."},
en:{intro:"Who is earning attention and interaction right now. Audience size does not determine ranking: 7- or 30-day performance with traceable sources and coverage.",
metricLabel:"Rank by",formatLabel:"YouTube format",categoryLabel:"Creator category",displayLabel:"Data availability",rankingHeading:"Creator rankings",dualHeading:"Cross-platform explorer",
dualNote:"YouTube and Instagram are shown independently. We do not add their plays or invent a global rank without comparable metrics.",
methodTitle:"How to interpret these rankings",methodVisibility:"Visibility",methodEngagement:"Interaction",methodScore:"Impact",
methodVisibilityText:"YouTube: views gained by the channel. Format-specific breakdown covers observed videos only. Instagram: observed Reels deltas; the discovery view shows lifetime plays of newly published Reels, not period views gained.",
methodEngagementText:"Likes + 3 × comments divided by comparable views. The index smooths small samples and requires coverage. This does not measure unique viewers.",
methodScoreText:"75% weighted-reach percentile and 25% engagement percentile. Long-form ×3; brief ×1. Global requires valid scores on both platforms and averages them 50:50.",
caveat:"The YouTube public API does not reliably identify every Short. Videos up to three minutes are only a proxy; livestreams are excluded. Recently uploaded videos do not capture all historical channel traffic. Missing values are never filled as zero.",
columns:["CREATOR","VISIBILITY","ENGAGEMENT","IMPACT / RESULT","COVERAGE"],metricNames:{impact:"Impact Score",visibility:"Visibility",engagement:"Weighted engagement"},
states:{pending_baseline:"Awaiting 7/30-day history",partial:"Incomplete sample",small_sample:"Sample volume too small",incomplete_engagement:"Missing interaction coverage",insufficient_peers:"Fewer than five comparable creators",pending_platform_coverage:"Both platforms required",ready:"Comparable sample"},
noData:"No verified ranking is available for these filters yet. Missing data is never replaced with zero.",
provisional:"DISCOVERY VIEW · Not validated impact or verified views gained in the selected window.",
full:"Channel views gained",sample:"Observed video deltas",historic:"Historical vidIQ cutoff",reels:"Reels published in period: lifetime views",
provisionalBadge:"Discovery only",verifiedBadge:"Verified",pendingBadge:"Incomplete history",
stats:["Creators","With valid impact","Window","Video/Reels cutoff"],empty:"No comparable data yet",link:"View channel",missing:"Unavailable",period:"days",weighted:"Weighted reach points",unweighted:"Views",likes:"Likes",comments:"Comments",data:"Data",sources:"Sources",minutes:"Brief ≤3 min (Shorts proxy)",noGlobal:"Global requires a valid score on both platforms in the same window. Showing parallel results instead of adding incomparable views."}};
const nf=new Intl.NumberFormat("es-ES",{maximumFractionDigits:0});
const nf1=new Intl.NumberFormat("es-ES",{maximumFractionDigits:1});
const num=x=>typeof x==="number"&&Number.isFinite(x);
const f=x=>num(x)?nf.format(x):"—";
const decimal=x=>num(x)?nf1.format(x):"—";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const T=()=>i18n[state.lang];
const getRows=(p=state.platform,days=state.days,format=state.format)=>{
 const scope=D[p]?.[days];
 if(!scope)return[];
 return p==="youtube"?(scope[format]||[]):scope;
};
const score=(r,m=state.metric)=>{
 if(m==="impact")return r.impactScore;
 if(m==="engagement")return r.status==="ready"?r.engagementRate:null;
 return r.visibility;
};
function sources(){
 const s=D.sources;
 return state.lang==="es"?
 "YouTube canal: "+(s.youtubeChannel||"—")+" · vídeos: "+(s.youtubeVideos||"—")+" · Instagram: "+(s.instagramReels||"—")+" · vidIQ histórico: "+(s.historicalVidIQ||"—"):
 "YouTube channel: "+(s.youtubeChannel||"—")+" · videos: "+(s.youtubeVideos||"—")+" · Instagram: "+(s.instagramReels||"—")+" · historical vidIQ: "+(s.historicalVidIQ||"—");
}
function localized(){
 const tr=T(), ids=["intro","metricLabel","formatLabel","categoryLabel","displayLabel","rankingHeading","dualHeading","dualNote","methodTitle","methodVisibility","methodVisibilityText","methodEngagement","methodEngagementText","methodScore","methodScoreText","caveat"];
 for(const id of ids)$(id).textContent=tr[id];
 $("columns").innerHTML='<span>#</span>'+tr.columns.map((x,i)=>'<span class="'+(i===0?'':i===1?'detail1':i===2?'detail2':i===4?'ranknote':'')+'">'+esc(x)+'</span>').join("");
 const categories=[...new Set(D.youtube["30"].all.map(r=>r.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 $("category").innerHTML='<option value="all">'+(state.lang==="es"?"Todos":"All")+'</option>'+categories.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
 $("category").value=categories.includes(state.category)?state.category:"all";
 $("metric").options[0].textContent="Impact Score (75% + 25%)";
 $("metric").options[1].textContent=tr.metricNames.visibility;
 $("metric").options[2].textContent=tr.metricNames.engagement;
 $("format").options[0].textContent=state.lang==="es"?"Largos ×3 + breves ×1":"Long ×3 + brief ×1";
 $("format").options[1].textContent=state.lang==="es"?"Solo largos verificados":"Verified long-form only";
 $("format").options[2].textContent=tr.minutes;
 $("display").options[0].textContent=state.lang==="es"?"Solo ventanas verificadas":"Verified windows only";
 $("display").options[1].textContent=state.lang==="es"?"Incluir vista exploratoria fechada":"Include dated discovery previews";
}
function updateUrl(){
 const u=new URL(location.href);
 for(const x of ["platform","days","metric","format","display","lang"])u.searchParams.set(x,state[x]);
 history.replaceState(null,"",u.pathname+u.search+u.hash);
}
function rowValue(r){
 const direct=score(r);
 if(num(direct))return {value:direct,verified:true,source:r.visibilitySource};
 if(state.metric==="visibility"&&state.display==="discovery"&&num(r.previewViews))
  return {value:r.previewViews,verified:false,source:r.previewSource};
 return null;
}
function labelOf(r,available){
 const tr=T();
 if(!available)return tr.states[r.status]||tr.missing;
 if(state.metric==="impact")return "Impact Score / 100";
 if(state.metric==="engagement")return "Likes + 3× comments / "+(state.lang==="es"?"vistas":"views");
 if(!available.verified)return r.previewSource==="instagram_new_reels_lifetime"?tr.reels:tr.historic+" "+(r.previewDate||"");
 if(r.visibilitySource==="youtube_channel_delta")return tr.full;
 return tr.sample;
}
function showValue(v){
 if(!v)return "—";
 if(state.metric==="impact"&&v.verified)return decimal(v.value)+" / 100";
 if(state.metric==="engagement")return decimal(v.value)+" %";
 return f(v.value);
}
function singleEntry(r,index,v,max,compact=false){
 const tr=T();
 const initials=(r.name||"?").split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 const full=r.status==="ready",eng=num(r.engagementRate)?decimal(r.engagementRate)+" %":"—";
 const visibility=v?showValue(v):"—";
 const url=r.url&&/^https:\/\/(www\.)?(youtube\.com|instagram\.com)\//.test(r.url)?r.url:null;
 const main='<div class="who"><div class="avatar" aria-hidden="true">'+esc(initials)+'</div><div>'+(url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'"><strong>'+esc(r.name)+'</strong></a>':'<strong>'+esc(r.name)+'</strong>')+
 '<small>'+esc(r.category||r.platform||"")+'</small></div></div>';
 const rankingValue=v?(num(v.value)&&max>0?Math.max(0,Math.min(100,v.value/max*100)):0):0;
 if(compact)return '<div class="entry '+(index===0?"first":"")+'"><span class="rank">'+(index+1)+'</span>'+main+'<div class="value">'+visibility+'<small>'+esc(labelOf(r,v))+'</small></div></div>';
 const cap=r.pieces!==undefined?r.pieces+" "+(state.lang==="es"?"piezas":"items"):"—";
 const visibleAmount=num(r.visibility)?f(r.visibility):num(r.previewViews)?f(r.previewViews):"—";
 return '<article class="entry '+(index===0?"first":"")+'"><div class="rank">'+(index+1)+'</div>'+main+
 '<div class="detail1"><div class="value">'+visibleAmount+'</div><small>'+esc(r.visibilitySource||r.previewSource||tr.missing)+'</small></div>'+
 '<div class="detail2"><div class="value">'+eng+'</div><small>'+tr.likes+' '+f(r.likes)+' · '+tr.comments+' '+f(r.comments)+'</small></div>'+
 '<div><div class="value">'+visibility+'</div><div class="meter"><span style="width:'+rankingValue.toFixed(2)+'%"></span></div><small>'+esc(labelOf(r,v))+'</small></div>'+
 '<div class="ranknote"><span class="badge '+(!v||!v.verified?"warn":"")+'">'+(v&&v.verified?tr.verifiedBadge:v?tr.provisionalBadge:tr.pendingBadge)+'</span><small>'+cap+'</small></div></article>';
}
function applicable(){
 const rows=getRows().filter(r=>state.category==="all"||r.category===state.category);
 const valid=rows.map(r=>({r,v:rowValue(r)})).filter(x=>x.v&&num(x.v.value));
 valid.sort((a,b)=>b.v.value-a.v.value||a.r.name.localeCompare(b.r.name,"es"));
 return {rows,valid};
}
function render(){
 const tr=T();
 if(state.platform!=="youtube"){state.category="all";$("category").value="all";}
 $("format").disabled=state.platform!=="youtube";
 $("category").disabled=state.platform!=="youtube";
 if(state.platform==="combined")state.metric="impact";
 $("metric").disabled=state.platform==="combined";
 $("format").value=state.format;
 $("metric").value=state.metric;
 $("display").value=state.display;
 document.querySelectorAll("[data-platform]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.platform===state.platform)));
 document.querySelectorAll("[data-days]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.days===state.days)));
 for(const k of ["es","en"])$(k).setAttribute("aria-pressed",String(k===state.lang));
 $("sourceDates").textContent=sources();
 const {rows,valid}=applicable(),canImpact=rows.filter(r=>num(r.impactScore)).length;
 const latest=state.platform==="youtube"?D.sources.youtubeVideos:state.platform==="instagram"?D.sources.instagramReels:null;
 const labels=[String(rows.length),String(canImpact),state.days+" "+tr.period,latest||"—"];
 $("stats").innerHTML=labels.map((x,i)=>'<div class="mini"><strong>'+esc(x)+'</strong><span>'+esc(tr.stats[i])+'</span></div>').join("");
 const shown=valid.filter(x=>state.display==="discovery"||x.v.verified),available=shown.length;
 $("rankingSub").textContent=tr.metricNames[state.metric]+" · "+state.days+" "+tr.period+
 (state.platform==="youtube"&&state.format!=="all"?" · "+(state.format==="long"?"Long-form":"≤3 min"):"");
 $("rankingStatus").textContent=available?shown.some(x=>!x.v.verified)?tr.provisionalBadge:tr.verifiedBadge:tr.pendingBadge;
 $("rankingStatus").className="badge"+(shown.some(x=>!x.v.verified)||!available?" warn":"");
 $("methodHeadline").textContent=shown.some(x=>!x.v.verified)?tr.provisional:state.platform==="combined"?tr.noGlobal:D.method;
 const max=available?Math.max(...shown.map(x=>x.v.value),1):1;
 $("rankingRows").innerHTML=available?shown.map((x,i)=>singleEntry(x.r,i,x.v,max)).join(""):'<div class="empty">'+esc(tr.noData)+'</div>';
 $("dualPanel").hidden=state.platform!=="combined";
 if(state.platform==="combined"){
  const yt=D.youtube[state.days].all,ig=D.instagram[state.days];
  function top(arr){const filtered=arr.map(r=>({r,v:num(r.visibility)?{value:r.visibility,verified:true}:state.display==="discovery"&&num(r.previewViews)?{value:r.previewViews,verified:false}:null})).filter(x=>x.v).sort((a,b)=>b.v.value-a.v.value).slice(0,6);
   const maximum=filtered.length?Math.max(...filtered.map(x=>x.v.value),1):1;
   return filtered.length?filtered.map((x,i)=>singleEntry(x.r,i,x.v,maximum,true)).join(""):'<div class="empty">'+esc(tr.empty)+'</div>';
  }
  $("dualYoutube").innerHTML=top(yt);$("dualInstagram").innerHTML=top(ig);
 }
 updateUrl();
}
document.querySelectorAll("[data-platform]").forEach(b=>b.addEventListener("click",()=>{state.platform=b.dataset.platform;render();}));
document.querySelectorAll("[data-days]").forEach(b=>b.addEventListener("click",()=>{state.days=b.dataset.days;render();}));
for(const key of ["metric","format","display","category"])$(key).addEventListener("change",()=>{state[key]=$(key).value;render();});
for(const k of ["es","en"])$(k).addEventListener("click",()=>{state.lang=k;document.documentElement.lang=k;localized();render();});
document.documentElement.lang=state.lang;
localized();render();
})();