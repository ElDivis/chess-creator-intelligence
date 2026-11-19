(()=>{
"use strict";
const D=INTELLIGENCE_DATA;
if(!D||!D.quality)return;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const lang=D.market==="en"?"en":"es",es=lang==="es",lc=es?"es-ES":"en-US";
const fmt=v=>typeof v==="number"&&Number.isFinite(v)?new Intl.NumberFormat(lc,{maximumFractionDigits:0}).format(v):"—";
const dec=v=>typeof v==="number"&&Number.isFinite(v)?new Intl.NumberFormat(lc,{maximumFractionDigits:1}).format(v):"—";
const t=es?{
 title:"Intelligence Briefing",intro:"Qué vídeos están superando su rendimiento habitual y qué creadores aceleran. Evidencias fechadas y limitaciones visibles.",
 videos:"Vídeos observados",scored:"Outliers evaluables",breakout:"Breakouts detectados",growth:"Canales acelerando",
 scoredSub:"Con muestra comparable",breakoutSub:"Rendimiento ≥2,5× mediana",growthSub:"Vistas 30d vs período anterior",
 brief:"Prioridades para Partnerships",briefSub:"Briefing automático basado en reglas y datos públicos. No predice conversiones, afinidad de marca ni disponibilidad.",
 videoTitle:"Radar diario de vídeos",videoSub:"Comparación con vídeos anteriores del mismo canal, formato y edad (±1 día).",all:"Todos",long:"Largos",briefFormat:"Breves*",
 noOut:"No hay nuevas oportunidades con evidencia suficiente. Se siguen recopilando capturas; esto no equivale a ausencia de oportunidades.",
 noVideos:"Todavía no hay suficientes observaciones comparables para publicar un ranking de outliers fiable.",
 ratio:"vs mediana",format:"Formato",age:"Días desde publicación",sample:"Referencias comparables",gained:"Vistas ganadas (72h)",views:"Vistas acumuladas",
 method:"Metodología y límites",export:"Exportar CSV de evidencias",
 outHeadline:"Vídeo destacando frente al histórico",trendHeadline:"Crecimiento de visitas de canal",outAction:"Revisar tema y formato; validar afinidad antes de contactar.",trendAction:"Comparar formatos largos y breves antes de priorizar la colaboración.",
 medium:"Crecimiento destacado",high:"Breakout",measured:"Contadores medidos",period:"Últimos 30 días",watch:"Muestra insuficiente",
 warnings:"Calidad de los datos",unknown:"No disponible",
 footer:"Las vistas son contadores públicos y no audiencia única. *Breves: vídeos de hasta 3 minutos, proxy imperfecto de Shorts."
}:{
 title:"Intelligence Briefing",intro:"Discover exceptional videos and accelerating creators with dated evidence and visible limitations.",
 videos:"Videos observed",scored:"Rateable outliers",breakout:"Breakouts detected",growth:"Accelerating channels",
 scoredSub:"Comparable samples",breakoutSub:"At least 2.5× same-age median",growthSub:"30d view velocity",
 brief:"Partnerships priorities",briefSub:"Automated, rule-based briefing based on public signals. Not a forecast of conversions, brand fit or availability.",
 videoTitle:"Daily video radar",videoSub:"Compared with older uploads from the same channel, format and publication age (±1 day).",all:"All",long:"Long-form",briefFormat:"Short-form*",
 noOut:"No recent evidence-qualified opportunities yet. More captures are required; that does not mean there are no opportunities.",
 noVideos:"Not enough comparable observations yet for a defensible outlier ranking.",
 ratio:"vs median",format:"Format",age:"Days since publication",sample:"Comparable references",gained:"Views gained (72h)",views:"Lifetime views",
 method:"Methodology & limitations",export:"Export evidence CSV",
 outHeadline:"Video outperforming historical baseline",trendHeadline:"Accelerating channel views",outAction:"Review topic and format; validate audience fit before outreach.",trendAction:"Compare long-form and short-form formats before outreach.",
 medium:"Elevated",high:"Breakout",measured:"Measured counters",period:"Last 30 days",watch:"Insufficient sample",
 warnings:"Data quality",unknown:"Unavailable",
 footer:"Views are public counts, not unique viewers. *Short-form: videos up to 3 minutes, an imperfect Shorts proxy."
};
document.documentElement.lang=lang;
const base=D.market==="en"?"/markets/en/":"/";
$("backHome").href=base;$("toRadar").href=base+"partnerships-radar.html";$("toShortlist").href=base+"campaign-shortlist.html";
$("mainTitle").textContent=t.title;$("mainIntro").textContent=t.intro;
$("statsVideosLabel").textContent=t.videos;$("statsScoredLabel").textContent=t.scored;$("statsBreakoutsLabel").textContent=t.breakout;$("statsGrowthLabel").textContent=t.growth;
$("statsVideos").textContent=fmt(D.quality.trackedVideos);$("statsScored").textContent=fmt(D.quality.ratedVideos);$("statsBreakouts").textContent=fmt(D.briefing.breakouts);
$("statsGrowth").textContent=fmt(D.briefing.acceleratingChannels);
$("statsVideoDate").textContent=(D.videoAsOf||t.unknown)+(D.quality.staleDays>2?" · stale":"");
$("statsScoredSub").textContent=t.scoredSub;$("statsBreakoutsSub").textContent=t.breakoutSub;$("statsGrowthSub").textContent=t.growthSub;
$("briefingTitle").textContent=t.brief;$("briefingSub").textContent=t.briefSub;$("videoTitle").textContent=t.videoTitle;$("videoSub").textContent=t.videoSub;
$("methodTitle").textContent=t.method;$("exportCsv").textContent=t.export;
for(const b of document.querySelectorAll("[data-format]"))b.textContent=b.dataset.format==="all"?t.all:b.dataset.format==="long"?t.long:t.briefFormat;
const warnings=D.briefing.warnings||[];
$("qualityWarnings").innerHTML=warnings.length?'<div class="note"><strong>'+esc(t.warnings)+'</strong><ul>'+warnings.map(w=>'<li>'+esc(w)+'</li>').join("")+'</ul></div>':"";
const jobs=D.opportunities.slice(0,7);
$("opportunityCards").innerHTML=jobs.length?jobs.map(x=>{
 const e=x.evidence||{},viral=x.type==="outlier";
 const fact=viral?dec(e.ratio)+"× "+t.ratio+" · "+fmt(e.peerVideos)+" "+t.sample.toLowerCase():
 (e.progress30>0?"+":"")+dec(e.progress30)+" % · "+fmt(e.views30)+" "+t.views.toLowerCase();
 const href=viral&&/^[a-zA-Z0-9_-]{11}$/.test(x.videoId||"")?
 'https://www.youtube.com/watch?v='+x.videoId:null;
 const name=esc(x.title),title=href?'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+name+'</a>':name;
 return '<article class="item"><div class="headline"><strong>'+title+'</strong><span class="chip '+(x.priority==="high"?"":"watch")+'">'+
 esc(x.priority==="high"?t.high:viral?t.medium:t.measured)+'</span></div>'+
 '<div class="metric">'+esc(fact)+'</div><p>'+esc(viral?t.outHeadline:t.trendHeadline)+'</p>'+
 '<p style="margin-top:9px">'+esc(viral?t.outAction:t.trendAction)+'</p>'+
 '<div class="facts"><span>'+esc(viral?e.publishedAt:e.asOf||t.unknown)+'</span><span>'+esc(x.confidence||"")+'</span></div></article>';
}).join(""):'<div class="empty">'+t.noOut+'</div>';
let active="all";
function render(){
 const rows=D.videos.filter(v=>active==="all"||v.format===active);
 const ordered=[...rows].sort((a,b)=>((b.outlierRatio??-1)-(a.outlierRatio??-1))||
  ((b.viewsGained72h??-1)-(a.viewsGained72h??-1)));
 $("videoRows").innerHTML=ordered.length?ordered.slice(0,80).map(v=>{
 const badge=v.outlierRatio==null?t.watch:dec(v.outlierRatio)+"×";
 const style=v.outlierRatio!=null&&v.outlierRatio>=2.5?"":"watch";
 const view=Number.isFinite(v.viewsGained72h)?"+"+fmt(v.viewsGained72h):t.unknown;
 const image=/^[A-Za-z0-9_-]{11}$/.test(v.id||"")?
  '<img class="video-thumb" loading="lazy" alt="" src="https://i.ytimg.com/vi/'+v.id+'/mqdefault.jpg">':"";
 const momentum=v.velocitySignal==="accelerating"?
  '<span class="velocity">'+(es?"Aceleración diaria medida":"Measured day-on-day acceleration")+
  ' · '+dec(v.dayOnDayVelocityRatio)+'×</span>':"";
 return '<div class="video">'+
 '<div class="video-identity">'+image+'<div><a target="_blank" rel="noopener noreferrer" href="'+esc(v.url)+'">'+
 esc(v.title||v.creator)+'</a><small>'+esc(v.creator)+' · '+
 esc(v.publishedAt)+' · '+v.ageDays+' '+t.age.toLowerCase()+' · '+
 esc(v.format==="long"?t.long:t.briefFormat)+'</small>'+momentum+'</div></div>'+
 '<div><span class="chip '+style+'">'+badge+'</span><small>'+t.ratio+'</small></div>'+
 '<div><b>'+fmt(v.viewsLifetime)+'</b><small>'+t.views+'</small></div>'+
 '<div class="video-meta">'+fmt(v.sampleCount)+'<small>'+t.sample+'</small></div>'+
 '<div class="video-meta">'+view+'<small>'+t.gained+'</small></div>'+
 '</div>';
 }).join(""):'<div class="empty">'+t.noVideos+'</div>';
}
for(const b of document.querySelectorAll("[data-format]"))b.addEventListener("click",()=>{
 active=b.dataset.format;for(const el of document.querySelectorAll("[data-format]"))el.setAttribute("aria-pressed",String(el===b));render();
});
render();
$("exportCsv").addEventListener("click",()=>{
 const hdr=["market","creator","video_id","title","published_at","as_of","format","age_days","views_lifetime","views_gained_24h","views_gained_72h","day_on_day_velocity","same_age_peer_videos","same_age_median","outlier_ratio","confidence","topics"];
 const quote=x=>'"'+String(x??"").replace(/"/g,'""')+'"';
 const lines=[hdr,...D.videos.map(v=>[D.market,v.creator,v.id,v.title||"",v.publishedAt,v.asOf,v.format,v.ageDays,v.viewsLifetime,v.viewsGained24h,v.viewsGained72h,v.dayOnDayVelocityRatio,v.sampleCount,v.medianAtSameAge,v.outlierRatio,v.confidence,(v.topics||[]).join(";")])];
 const csv="\uFEFF"+lines.map(x=>x.map(quote).join(",")).join("\r\n");
 const a=document.createElement("a"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
 a.href=url;a.download="chess-intelligence-"+D.market+"-"+(D.videoAsOf||"unknown")+".csv";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("methodText").innerHTML='<p class="subtitle">'+esc(es?
 "Un Outlier Score solo aparece si existen al menos cinco vídeos ANTERIORES del mismo canal y formato, observados a una edad de publicación comparable (±1 día), con mediana de al menos 200 vistas. Se exige inventario completo. 2,5× indica breakout; 1,5× indica señal destacada. Las vistas de 24/48/72 horas son diferencias entre capturas fechadas y se omiten si falta una base comparable. No se conocen CTR, demografía, visualizaciones únicas, afiliación comercial ni conversiones. El briefing es determinista y revisable; no es un modelo generativo.":"Outlier scores require at least five OLDER same-channel, same-format videos observed at comparable age (±1 day), baseline median >=200 views, and a complete inventory. 2.5× signals a breakout; 1.5× signals elevated performance. 24/48/72h views are dated counter differences, omitted without a matching baseline. This product does not know CTR, unique audience, demographics, sponsorship suitability or conversions. The briefing is deterministic, not a generative model.")+
 '</p>';
$("footerNotes").textContent=t.footer+" · "+D.method+" · "+(D.videoAsOf||t.unknown);
})();