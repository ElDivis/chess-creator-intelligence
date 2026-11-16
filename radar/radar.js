(()=>{
"use strict";
const DATA=RADAR_DATA;
if(!DATA||!Array.isArray(DATA.creators))return;
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const valid=x=>typeof x==="number"&&Number.isFinite(x);
const esc=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const pathKey=String(params.get("d")||"30");
const state={lang:"es",days:pathKey==="7"?"7":"30",sort:"priority",
 search:"",signal:"",category:"",
 selected:new Set(String(params.get("ids")||"").split(",").filter(id=>DATA.creators.some(c=>c.id===id)).slice(0,5))};
const vocab={
es:{
 title:"Radar de oportunidades",intro:"Qué creadores están creciendo, quiénes mantienen su alcance y qué contenidos recientes aportan señales útiles. Recomendaciones automáticas basadas en evidencia, no decisiones comerciales definitivas.",
 source:"YouTube · vidIQ + API oficial · Instagram pendiente",
 creatorLabel:"Creadores analizados",reachLabel:"Con visitas comparables",growthLabel:"Creciendo en 30 días",scoresLabel:"Con rating provisional auditable",
 filtersTitle:"Explorar oportunidades",filtersHelp:"Las recomendaciones priorizan una revisión humana. No predicen ROI, encaje de marca ni disponibilidad.",
 searchLabel:"Buscar creador",searchPlace:"Nombre del creador",signalLabel:"Oportunidad",categoryLabel:"Categoría",sortLabel:"Ordenar",allTypes:"Todos los tipos",allCategories:"Todas",
 prioritySort:"Prioridad de revisión",reachSort:"Visitas ganadas",progressSort:"Mayor progreso",ratingSort:"Mayor Creator Rating",impactSort:"Mayor Partnerships Impact",stabilitySort:"Mayor estabilidad semanal",
 results:"resultados de",basketTitle:"Candidatos para Campaign Shortlist",basketHelp:"Selecciona entre 3 y 5 creadores; se abrirán precargados en la comparativa.",basketOpen:"Abrir shortlist",basketClear:"Limpiar selección",
 tags:{explore:"Explorar colaboración",validate:"Validar engagement",momentum:"En aceleración",stable:"Alcance sostenido",watch:"En observación",review_data:"Revisar datos"},
 days7:"7 días",days30:"30 días",growth:"Crecimiento",views:"Visitas ganadas",subscribers:"Nuevos subs. netos",rating:"Creator Rating",estimate:"Provisional",noScore:"No evaluable",
 week:"Última semana",month:"Últimos 30 días",periodEarlier:"Período anterior",weekly:"Estabilidad: 3 semanas",monthly:"Consistencia: 3 meses",
 stable:"Estable",variable:"Variable",volatile:"Volátil",pending:"Pendiente de histórico",pending90:"Se requieren 90 días de datos para tres meses independientes.",
 evidence:"Explicación automática",content:"Contenido reciente observado",topVideos:"Publicaciones con más visitas en la muestra",lifetime:"Visitas acumuladas de esa publicación",short:"Breve (proxy de Short)",long:"Largo",noContent:"Sin muestra reciente suficiente para evaluar formatos.",
 sampleLabel:"En la muestra de publicaciones recientes; no representa el tráfico completo del canal.",warning:"Esta fluctuación semanal no demuestra que haya un único vídeo viral.",
 recommended:"Siguiente acción",add:"Añadir a shortlist",remove:"Quitar de shortlist",profile:"Abrir canal",comparison:"Comparador",noResults:"Ningún creador coincide con estos filtros.",
 methodTitle:"Cómo interpretar el radar",
 method1:"Las visitas y los cambios de 7/30 días proceden de diferencias de contadores históricos vidIQ y YouTube Data API. Cada ficha muestra su fecha de corte.",
 method2:"Creator Rating y Partnerships Impact se calculan de forma independiente; el segundo valora potencial observable, no ROI ni encaje de marca. La nota Creator es provisional cuando depende de likes/comentarios acumulados de vídeos recientes y de un mix de formatos estimado. Si la muestra es insuficiente, no se asigna cero: se deja la nota pendiente.",
 method3:"La estabilidad observada compara tres semanas consecutivas SIN solapamiento. La valoración de consistencia de tres períodos de 30 días requiere al menos 90 días de datos; no la simulamos.",
 method4:"Las recomendaciones son reglas transparentes para priorizar revisión. No significan que exista contacto comercial, consentimiento, afinidad de marca, calidad editorial verificada, disponibilidad o ROI. La decisión requiere revisión humana.",
 footer:"Fuentes: vidIQ (series históricas) y YouTube Data API (capturas diarias). El engagement de vídeos recientes refleja contadores acumulados, no incrementos de 7/30 días. Instagram continúa reuniendo histórico. El sitio solo está protegido si se configura Cloudflare Access; noindex no es autenticación.",
 trendNote:"Trend Rating completo pendiente de engagement histórico comparable; aquí mostramos cambio de visitas medido.",
 review:"Señales de rendimiento",watching:"Seguimiento recomendado",sourceAsOf:"Corte",verified:"Verificado",unknown:"—",category:"Categoría"
},
en:{
 title:"Partnership Opportunity Radar",intro:"Discover which creators are accelerating, which deliver steady reach, and what recent content offers useful evidence. Evidence-based suggestions, not definitive commercial decisions.",
 source:"YouTube · vidIQ + official API · Instagram pending",
 creatorLabel:"Creators analyzed",reachLabel:"With comparable reach",growthLabel:"Growing over 30 days",scoresLabel:"With auditable provisional score",
 filtersTitle:"Explore opportunities",filtersHelp:"Suggestions prioritize human review, not predicted ROI, brand fit, or availability.",
 searchLabel:"Find a creator",searchPlace:"Creator name",signalLabel:"Opportunity",categoryLabel:"Category",sortLabel:"Sort by",allTypes:"All signals",allCategories:"All",
 prioritySort:"Review priority",reachSort:"Views gained",progressSort:"Fastest growth",ratingSort:"Highest Creator Rating",impactSort:"Highest Partnerships Impact",stabilitySort:"Steadiest weekly reach",
 results:"results out of",basketTitle:"Campaign Shortlist candidates",basketHelp:"Select 3–5 creators to open a prefilled comparison.",basketOpen:"Open shortlist",basketClear:"Clear selection",
 tags:{explore:"Explore partnership",validate:"Validate engagement",momentum:"Accelerating",stable:"Sustained reach",watch:"Watchlist",review_data:"Review data"},
 days7:"7 days",days30:"30 days",growth:"Growth",views:"Views gained",subscribers:"Net subscribers gained",rating:"Creator Rating",estimate:"Provisional",noScore:"Not rateable",
 week:"Last 7 days",month:"Last 30 days",periodEarlier:"Previous period",weekly:"Stability: 3 weeks",monthly:"Consistency: 3 months",
 stable:"Stable",variable:"Variable",volatile:"Volatile",pending:"Awaiting history",pending90:"Three independent 30-day periods require at least 90 days of historical data.",
 evidence:"Automated explanation",content:"Observed recent content",topVideos:"Top-viewed uploads in the sample",lifetime:"Lifetime views on that upload",short:"Short-form (Short proxy)",long:"Long-form",noContent:"Insufficient recent sample to assess formats.",
 sampleLabel:"Cumulative views of observed recent uploads, not all channel traffic.",warning:"Weekly volatility alone does not identify a single viral video.",
 recommended:"Suggested next step",add:"Add to shortlist",remove:"Remove from shortlist",profile:"Open channel",comparison:"Creator comparison",noResults:"No creators match these filters.",
 methodTitle:"How to interpret this radar",
 method1:"7/30-day reach and growth come from dated vidIQ and YouTube Data API channel-counter differences. Each profile displays its reporting cutoff.",
 method2:"Creator Rating and Partnerships Impact are independent; the latter measures observable potential, not ROI or brand fit. Creator Rating is provisional when it relies on lifetime reactions of recently published videos and an inferred format mix. Missing evidence produces no score, never zero.",
 method3:"Observed stability compares three NON-overlapping seven-day windows. Three separate 30-day windows require at least 90 days of history, and are not fabricated.",
 method4:"Recommendations are transparent triage rules, not verified ROI, contact consent, brand fit, editorial safety, availability, or commercial interest. Humans must review.",
 footer:"Sources: vidIQ historical series and YouTube Data API daily snapshots. Recent-video engagement uses cumulative counters, not 7/30-day gains. Instagram remains pending. The site is private only with effective Cloudflare Access; noindex is not authentication.",
 trendNote:"Full Trend Rating awaits comparable engagement history; growth percentages here are measured.",
 review:"Performance signals",watching:"Review recommended",sourceAsOf:"As of",verified:"Verified",unknown:"—",category:"Category"
}};
const locale=()=>state.lang==="es"?"es-ES":"en-US";
const fmt=v=>valid(v)?new Intl.NumberFormat(locale(),{maximumFractionDigits:0}).format(v):"—";
const fixed=v=>valid(v)?new Intl.NumberFormat(locale(),{maximumFractionDigits:1}).format(v):"—";
const growth=v=>valid(v)?'<span class="'+(v>0?"positive":v<0?"negative":"")+'">'+(v>0?"+":"")+fixed(v)+' %</span>':"—";
const urlSafe=raw=>{
 try{const u=new URL(raw);return u.protocol==="https:"&&
  (u.hostname==="www.youtube.com"||u.hostname==="youtube.com")?u.href:null;}catch{return null;}
};
function metricFor(c,field){
 if(field==="rating"){
  const official=c.scores.verifiedByPeriod?.[state.days];
  return official?.status==="rated"&&valid(official.rating)?
   official.rating:c.scores.byPeriod?.[state.days]?.rating;
 }
 if(field==="impact")return c.scores.byPeriod?.[state.days]?.impact;
 if(field==="stability")return c.consistency["7"].status==="observed"?c.consistency["7"].stability:null;
 return c.metrics[state.days][field];
}
const priority={explore:0,validate:1,momentum:2,stable:3,watch:4,review_data:5};
function sorter(a,b){
 let field=state.sort==="progress"?"progressPct":state.sort==="rating"?"rating":
  state.sort==="impact"?"impact":
  state.sort==="stability"?"stability":"gainedViews";
 if(state.sort==="priority" && priority[a.signal]!==priority[b.signal])
  return priority[a.signal]-priority[b.signal];
 const av=metricFor(a,field),bv=metricFor(b,field);
 return (valid(bv)?bv:-Infinity)-(valid(av)?av:-Infinity)||
  (valid(b.metrics["30"].gainedViews)?b.metrics["30"].gainedViews:0)-
  (valid(a.metrics["30"].gainedViews)?a.metrics["30"].gainedViews:0)||
  a.name.localeCompare(b.name,locale());
}
function card(c){
 const t=vocab[state.lang],m=c.metrics[state.days],hasRating=valid(metricFor(c,"rating"));
 const rating=metricFor(c,"rating");
 const impact=metricFor(c,"impact");
 const official=c.scores.verifiedByPeriod?.[state.days];
 const periodScore=c.scores.byPeriod?.[state.days]||c.scores.creator;
 const confirmed=official?.status==="rated"&&valid(official.rating);
 const weekly=c.consistency["7"],monthly=c.consistency["30"],sample=c.content;
 const thumb=(c.signal==="review_data"||c.signal==="validate")?"warn":"neutral";
 const url=urlSafe(c.url);
 const selected=state.selected.has(c.id);
 const examples=sample.status==="observed"?
  '<div class="top-videos">'+sample.topVideos.slice(0,2).map(v=>{
   const href=urlSafe(v.url);
   const label=v.title||((v.kind==="long"?t.long:t.short)+" · "+v.publishedAt);
   return '<div>'+(href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':esc(label))+
   '<span> · '+fmt(v.viewsLifetime)+' '+esc(t.lifetime.toLowerCase())+'</span></div>';
  }).join("")+'</div>':'<p class="muted tiny">'+t.noContent+'</p>';
 const fmts=sample.status==="observed"?
  '<p class="help">'+sample.n+' '+(state.lang==="es"?"vídeos":"videos")+
  ' · '+t.long+': '+fixed(sample.longShare)+' % · '+t.short+': '+fixed(sample.briefShare)+' %</p>':'';
 const rate=hasRating&&periodScore?.engagementRate!=null?
  '<p class="audit">'+(state.lang==="es"?"Engagement muestral: ":"Sample engagement: ")+
  fixed(periodScore.engagementRate)+' % · '+t.estimate+'</p>':"";
 const evidence=(c.evidence[state.lang]||[]).map(s=>'<li>'+esc(s)+'</li>').join("");
 const consistency=weekly.status==="observed"?
  (weekly.pattern==="stable"?t.stable:weekly.pattern==="variable"?t.variable:t.volatile)+
  " · CV "+fixed(weekly.coefficientOfVariation*100)+" %":"—";
 const weeklyNote=weekly.status==="observed" && weekly.pattern==="volatile"?
  '<p class="help">'+t.warning+'</p>':"";
 const months=monthly.status==="observed"?
  t.monthly+" · CV "+fixed(monthly.coefficientOfVariation*100)+" %":
  t.monthly+" · "+t.pending90;
 const latest=m.asOf||c.sourceDates.channel||"—";
 const ratedHint=confirmed?t.verified:hasRating?t.estimate:t.noScore;
 const first7=state.lang==="es"?
  "En los últimos 7 días ha ganado "+fmt(m.gainedViews)+" vistas de canal (corte "+esc(latest)+").":
  "Channel views gained over the latest 7 days: "+fmt(m.gainedViews)+" (as of "+esc(latest)+").";
 const second7=state.lang==="es"?
  "Variación frente a la semana anterior: "+(valid(m.progressPct)?(m.progressPct>0?"+":"")+fixed(m.progressPct)+" %":"aún sin base comparable")+".": 
  "Change versus the previous week: "+(valid(m.progressPct)?(m.progressPct>0?"+":"")+fixed(m.progressPct)+"%":"not yet comparable")+".";
 const previewNarrative=state.days==="7"?[first7,second7]:c.evidence[state.lang].slice(0,2);
 return '<article class="creator" id="creator-'+esc(c.id)+'">'+
 '<div class="card-head"><div><h3>'+esc(c.name)+'</h3><span class="muted tiny">'+esc(c.category||"—")+
 '</span></div><span class="badge '+thumb+'">'+esc(t.tags[c.signal])+'</span></div>'+
 '<div class="metrics">'+
 '<div class="metric"><strong>'+fmt(m.gainedViews)+'</strong><small>'+t.views+' · '+state.days+'d</small></div>'+
 '<div class="metric"><strong>'+growth(m.progressPct)+'</strong><small>'+t.growth+' · '+state.days+'d</small></div>'+
 '<div class="metric"><strong>'+fixed(rating)+'/100</strong><small>'+t.rating+' · '+state.days+'d · '+ratedHint+'</small>'+ 
 '<small>Partnerships Impact: '+fixed(impact)+'/100 · '+t.estimate+'</small></div></div>'+
 '<div class="narrative"><p>'+esc(previewNarrative[0]||"")+'</p>'+
 (previewNarrative[1]?'<p>'+esc(previewNarrative[1])+'</p>':"")+
 '</div><div class="audit">'+t.sourceAsOf+': '+esc(latest)+' · '+t.weekly+': '+esc(consistency)+'</div>'+
 weeklyNote+'<div class="audit">'+esc(months)+'</div>'+ 
 (c.metrics90?'<div class="audit">90d · '+fmt(c.metrics90.gainedViews)+' '+t.views+
 ' · '+t.growth+': '+(valid(c.metrics90.progressPct)?fixed(c.metrics90.progressPct)+' %':'—')+
 ' · Momentum '+fixed(c.metrics90.momentumScore)+'/100</div>':'')+rate+
 '<div class="recommend"><strong>'+t.recommended+':</strong> '+esc(c.recommendation[state.lang])+'</div>'+
 '<details class="details"><summary>'+t.evidence+' · '+t.content+'</summary>'+
 '<ul>'+evidence+'</ul><div style="padding:9px 0"><strong class="tiny">'+t.topVideos+'</strong>'+
 fmts+examples+'<p class="help" style="margin-top:8px">'+t.sampleLabel+'</p></div></details>'+
 '<div class="cards-links">'+
 (url?'<a class="outline" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+t.profile+'</a>':"")+
 '<button class="'+(selected?"outline":"action")+'" data-select="'+esc(c.id)+'">'+
 (selected?t.remove:t.add)+'</button>'+
 '<a class="outline" href="/creator-compare.html">'+t.comparison+'</a>'+
 '</div></article>';
}
function syncUrl(){
 const p=new URLSearchParams(location.search);
 if(state.days==="7")p.set("d","7");else p.delete("d");
 if(state.selected.size)p.set("ids",[...state.selected].join(","));else p.delete("ids");
 history.replaceState(null,"",location.pathname+(p.toString()?"?"+p.toString():"")+location.hash);
}
function renderBasket(){
 const t=vocab[state.lang],count=state.selected.size,link=$("basketLink");
 $("basketTitle").textContent=t.basketTitle;$("basketHelp").textContent=t.basketHelp;
 $("basketCount").textContent=count+"/5";$("basketClear").textContent=t.basketClear;
 link.textContent=t.basketOpen;link.setAttribute("aria-disabled",String(count<3));
 link.href=count>=3?"/campaign-shortlist.html?ids="+encodeURIComponent([...state.selected].join(",")):
  "/campaign-shortlist.html";
}
function render(){
 const t=vocab[state.lang];
 document.documentElement.lang=state.lang;
 $("es").setAttribute("aria-pressed",String(state.lang==="es"));
 $("en").setAttribute("aria-pressed",String(state.lang==="en"));
 $("pageTitle").textContent=t.title;$("pageIntro").textContent=t.intro;
 $("sourceTag").textContent=t.source;
 $("kpiCreators").textContent=DATA.creators.length;
 $("kpiReach").textContent=DATA.creators.filter(c=>valid(c.metrics["30"].gainedViews)).length;
 $("kpiGrowth").textContent=DATA.creators.filter(c=>valid(c.metrics["30"].progressPct)&&c.metrics["30"].progressPct>0).length;
 $("kpiScores").textContent=DATA.creators.filter(c=>valid(metricFor(c,"rating"))).length;
 ["Creators","Reach","Growth","Scores"].forEach((x,i)=>{
  $(["kpiCreatorsLabel","kpiReachLabel","kpiGrowthLabel","kpiScoresLabel"][i]).textContent=
  [t.creatorLabel,t.reachLabel,t.growthLabel,t.scoresLabel+" · "+state.days+"d"][i];});
 $("filtersTitle").textContent=t.filtersTitle;$("filtersHelp").textContent=t.filtersHelp;
 $("searchLabel").textContent=t.searchLabel;$("search").placeholder=t.searchPlace;
 $("signalLabel").textContent=t.signalLabel;$("categoryLabel").textContent=t.categoryLabel;
 $("sortLabel").textContent=t.sortLabel;
 document.querySelectorAll("[data-days]").forEach(b=>{
  b.textContent=b.dataset.days==="7"?t.days7:t.days30;
  b.setAttribute("aria-pressed",String(b.dataset.days===state.days));
 });
 const options=[["",t.allTypes],...["explore","validate","momentum","stable","watch","review_data"].map(k=>[k,t.tags[k]])];
 $("signalFilter").innerHTML=options.map(([v,label])=>'<option value="'+esc(v)+'"'+(v===state.signal?" selected":"")+'>'+esc(label)+'</option>').join("");
 const cats=[...new Set(DATA.creators.map(c=>c.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,locale()));
 $("categoryFilter").innerHTML=[["",t.allCategories],...cats.map(x=>[x,x])].map(([v,label])=>'<option value="'+esc(v)+'"'+(v===state.category?" selected":"")+'>'+esc(label)+'</option>').join("");
 const sorts=[["priority",t.prioritySort],["reach",t.reachSort],["progress",t.progressSort],["rating",t.ratingSort],["impact",t.impactSort],["stability",t.stabilitySort]];
 $("sort").innerHTML=sorts.map(([v,label])=>'<option value="'+v+'"'+(v===state.sort?" selected":"")+'>'+esc(label)+'</option>').join("");
 const q=state.search.trim().toLocaleLowerCase(locale());
 const records=DATA.creators.filter(c=>
  (!q||c.name.toLocaleLowerCase(locale()).includes(q))&&
  (!state.signal||c.signal===state.signal)&&
  (!state.category||c.category===state.category)
 ).sort(sorter);
 $("resultCount").textContent=records.length+" "+t.results+" "+DATA.creators.length;
 $("radarCards").innerHTML=records.length?records.map(card).join(""):
  '<div class="empty">'+t.noResults+'</div>';
 renderBasket();
 $("methodTitle").textContent=t.methodTitle;
 $("methodBody").innerHTML=[t.method1,t.method2,t.method3,t.method4,t.trendNote].map(x=>'<p>'+esc(x)+'</p>').join("");
 $("footerSources").textContent=t.footer;
 $("navCompare").textContent=t.comparison;
 syncUrl();
}
for(const button of document.querySelectorAll("[data-days]"))
 button.addEventListener("click",()=>{state.days=button.dataset.days;render();});
$("es").addEventListener("click",()=>{state.lang="es";render();});
$("en").addEventListener("click",()=>{state.lang="en";render();});
$("search").addEventListener("input",e=>{state.search=e.target.value;render();$("search").focus();$("search").setSelectionRange(state.search.length,state.search.length);});
$("signalFilter").addEventListener("change",e=>{state.signal=e.target.value;render();});
$("categoryFilter").addEventListener("change",e=>{state.category=e.target.value;render();});
$("sort").addEventListener("change",e=>{state.sort=e.target.value;render();});
$("radarCards").addEventListener("click",e=>{
 const button=e.target.closest("button[data-select]");if(!button)return;
 const id=button.dataset.select;if(!DATA.creators.some(x=>x.id===id))return;
 if(state.selected.has(id))state.selected.delete(id);
 else if(state.selected.size<5)state.selected.add(id);
 render();
});
$("basketClear").addEventListener("click",()=>{state.selected.clear();render();});
$("basketLink").addEventListener("click",e=>{if(state.selected.size<3)e.preventDefault();});
render();
})();