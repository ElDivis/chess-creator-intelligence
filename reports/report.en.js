/* Chess Creator Intelligence · Executive Reports v1
 * Data-driven, deterministic commentary. No invented trend baselines.
 * Private TikTok data is fetched after same-origin cookie auth, never embedded in HTML.
 */
(() => {
"use strict";
const $=id=>document.getElementById(id);
const creators=Array.isArray(REPORT_DATA?.creators)?REPORT_DATA.creators:[];
const meta=REPORT_DATA?.meta||{};
const instagramHandle={
 "El Divis":"eldivis","Pepe Cuenca":"pepe_cuenca","Rey Enigma":"rey.enigma",
 "Ajedrez con Miguelito":"miguelsantosrz","Tactiquero":"tactiquero",
 "Alba de Lomas":"albadelomass","Sergio Chero":"ajedrezsergiochero",
 "Spider Ibarra":"gmspideribarra","Faustino Oro":"faustioro",
 "Carton Master":"cartonmaster64","Chess.com ES":"chesscom_es",
 "Reydama":"reydamaoficial","ReyDama":"reydamaoficial"
};
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const int=x=>typeof x==="number"&&Number.isFinite(x);
const fmt=x=>int(x)?new Intl.NumberFormat("en-US").format(x):"Not available";
const signed=x=>int(x)?(x>0?"+":"")+fmt(x):"Not available";
const percent=x=>int(x)?(x>0?"+":"")+new Intl.NumberFormat("en-US",{maximumFractionDigits:1}).format(x)+" %":"Not available";
const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const labelPeriod=p=>p==="7"?"7 days":p==="30"?"30 days":"2026 year to date";
const readableDate=x=>x?new Date(String(x).length===10?x+"T12:00:00":x).toLocaleDateString("en-US",{day:"2-digit",month:"short",year:"numeric"}):"Date unavailable";
const numCell=x=>int(x)?fmt(x):"—";
const row=(name,value,context="")=>'<tr><td>'+esc(name)+'</td><td class="num">'+esc(value)+'</td><td>'+esc(context)+'</td></tr>';
const table=(headers,rows)=>'<table><thead><tr>'+headers.map((h,i)=>'<th'+(i===1?' class="num"':'')+'>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table>';
const section=(id,title,html)=>'<section class="report-section"><div class="section-index">'+esc(id)+'</div><h3>'+esc(title)+'</h3>'+html+'</section>';
const kpi=(name,value,note)=>'<div class="kpi"><small>'+esc(name)+'</small><strong>'+esc(value)+'</strong><em>'+esc(note)+'</em></div>';
const callout=(heading,text)=>'<div class="tile"><h4>'+esc(heading)+'</h4><p>'+esc(text)+'</p></div>';
const textBullet=items=>'<ul class="bullet">'+items.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul>';
const url=x=>/^https:\/\/(www\.)?(youtube\.com|youtu\.be|tiktok\.com|instagram\.com)\//.test(String(x||""))?String(x):"";
function creatorById(id){return creators.find(c=>c.id===id)||null;}
function ytTrend(c,p) {
 const rec=YOUTUBE_TRENDS?.channels?.[c.id];
 const value=rec?.deltas?.[p]?.subs;
 return int(value)?value:null;
}
function igTrend(c,p) {
 const name=instagramHandle[String(c.name||"").trim()]||instagramHandle[String(c.name||"").trim().replace(/\bDe\b/g,"de")];
 if(!name)return {handle:null,rec:null,delta:null};
 const rec=INSTAGRAM_TRENDS?.profiles?.[name]||null;
 const x=rec?.deltas?.[p]?.value;
 return {handle:name,rec,delta:int(x)?x:null};
}
function monthlyBars(c){
 const v=Array.isArray(c.months)?c.months:[];
 if(!v.length)return '<div class="empty">No comparable monthly series available.</div>';
 const max=Math.max(1,...v.filter(int));
 return '<div class="bars">'+v.map((n,i)=>'<div class="bar-wrap" title="'+esc(monthNames[i]+': '+fmt(n))+'"><div class="bar-base"><div class="bar-fill" style="height:'+(int(n)?Math.max(2,Math.round(n/max*100)):0)+'%"></div></div><div class="bar-label">'+esc(monthNames[i])+'</div></div>').join("")+'</div>';
}
const reportHeader=(title,subtitle,period)=>'<header class="report-head"><div><div class="report-brand">♟ CHESS CREATOR INTELLIGENCE <span class="pill">INTERNAL · PARTNERSHIPS</span></div><h2>'+esc(title)+'</h2><div class="scope">'+esc(subtitle)+'</div></div><div class="report-meta">EXECUTIVE INTELLIGENCE REPORT<br>'+esc(labelPeriod(period))+'<br>Issued: '+esc(readableDate(new Date().toISOString().slice(0,10)))+'</div></header>';
const methodology=(items)=>'<div class="method"><strong>Sources, reporting period and interpretation limits</strong>'+items.map(x=>'<p>• '+esc(x)+'</p>').join("")+'<p>This report applies transparent, explainable rules to available source data. Editorial observations are working hypotheses, not predictions or causal findings. Lifetime video views must not be confused with views gained within a reporting window.</p></div>';
const footer=()=>'<div class="report-footer"><span>CHESS CREATOR INTELLIGENCE · PARTNERSHIPS</span><span>Confidential — authorized internal distribution only</span></div>';
const analystNote=()=>{const note=$("comment").value.trim();return note?section("ANALYST PERSPECTIVE","Analyst commentary",'<div class="analysis"><strong>Analyst interpretation · not a measured metric</strong><br>'+esc(note).replace(/\n/g,"<br>")+'</div>'):"";};
let lastSummary="";
function buildCreator(c,p,tiktok){
 const trendYT=ytTrend(c,p);
 const ig=igTrend(c,p);
 const validMonth=int(c.monthOverMonth)&&c.months?.length>1;
 const periodMetric=p==="7"?c.v7:p==="30"?c.v30:c.ytd;
 const periodName=p==="ytd"?"2026 views through data cutoff":"Views gained according to vidIQ · "+labelPeriod(p);
 const periodValue=int(periodMetric)?fmt(periodMetric):"Not available";
 const metricNote=p==="ytd"?"vidIQ historical data · "+(meta.through||"date unavailable"):p==="7"||p==="30"?"vidIQ snapshot · "+(c.growthAsOf||meta.growthAsOf||"date unavailable"):"";
 const recentSubs=p==="7"?c.subs7:p==="30"?c.subs30:c.subsYtd;
 const observed=validMonth?(c.monthOverMonth>=10?"meaningful acceleration":c.monthOverMonth<=-10?"desmeaningful acceleration":"relatively stable momentum"):"inconclusive monthly movement";
 const trendName=validMonth?percent(c.monthOverMonth):"No comparison";
 const insight=[];
 if(validMonth)insight.push("Monthly view counts indicate "+observed+" ("+percent(c.monthOverMonth)+" between the two latest comparable complete months in vidIQ).");
 else insight.push("Insufficient comparable monthly data to establish acceleration or deceleration.");
 if(p==="7"||p==="30"){
   if(int(recentSubs))insight.push("The observed subscriber change over "+labelPeriod(p)+" is "+signed(recentSubs)+". Public subscriber counts may be rounded.");
   if(trendYT!==null)insight.push("The daily YouTube series confirms a change of "+signed(trendYT)+" subscribers over "+labelPeriod(p)+".");
   else insight.push("The YouTube API does not yet provide a sufficient daily baseline for this period; no daily growth is inferred.");
 }
 const fmtFresh=c.formatFresh;
 if(fmtFresh?.short&&fmtFresh?.long){
   const shorts=fmtFresh.short,largos=fmtFresh.long;
   insight.push("Recent upload sample: "+fmt(shorts.uploads)+" Shorts and "+fmt(largos.uploads)+" long-form videos. Their view counts are lifetime totals, not views gained during the period.");
 }
 lastSummary=c.name+" | "+labelPeriod(p)+": "+(int(periodMetric)?fmt(periodMetric)+" recorded views (vidIQ)":"vistas unavailables")+". "+(validMonth?"Month-over-month change: "+percent(c.monthOverMonth)+". ":"")+insight.join(" ");
 const ytKpis='<div class="kpis">'+
   kpi(periodName,periodValue,metricNote)+
   kpi("Current subscribers · vidIQ",fmt(c.subs),"Lifetime counter")+
   kpi("Subscriber change · "+labelPeriod(p),signed(recentSubs),"vidIQ; not necessarily an exact net subscriber gain")+
   kpi("Latest monthly change",trendName,"Meses completos; no is una predicción")+
 '</div>';
 const monthly=section("01 / AUDIENCE","YouTube performance",ytKpis+'<div class="grid2">'+callout("Trend assessment",validMonth?"The latest monthly comparison shows "+percent(c.monthOverMonth)+". Assess the persistence of this change and posting volume before assigning causes.":"Available data do not support a reliable monthly comparison.")+callout("Lifetime volume",fmt(c.views)+" views and "+fmt(c.videos)+" published videos on record. These are lifetime counts, NOT activity within the selected period.")+'</div><div style="margin-top:19px"><h4>Monthly view series · vidIQ</h4>'+monthlyBars(c)+'</div>');
 let formatHtml='<div class="empty">No verified recent breakdown by content format is available for this channel.</div>';
 if(fmtFresh){
 const typeRows=[["Shorts",fmtFresh.short],["Long-form",fmtFresh.long],["Live streams",fmtFresh.live]].filter(x=>x[1]).map(([name,x])=>row(name,fmt(x.uploads)+" published",fmt(x.views)+" lifetime views"+(x.partial?" · partial sample":"")));
 formatHtml=table(["Format","Uploads","Recent upload performance"],typeRows)+
 '<p class="notice">Vídeos published entre '+esc(fmtFresh.windowStart||"fecha unavailable")+' and '+esc(fmtFresh.capturedAt||"fecha unavailable")+'. Las vistas mostradas son acumuladas a la captura, no vistas ganadas en 30 days.</p>';
 }
 const sources=section("02 / CONTENT","Mix de formatos and publicaciones",formatHtml);
 let igCards=ig.rec?'<div class="kpis">'+kpi("Instagram followers",fmt(ig.rec.followers),"Snapshot "+(INSTAGRAM_TRENDS?.capturedAt||"date unavailable"))+kpi("Instagram change · "+labelPeriod(p),p==="ytd"?"Not available":signed(ig.delta),"Only where a valid baseline snapshot exists")+'</div>':'<div class="empty">No Instagram profile is linked through the verified identity mapping. Accounts are never automatically matched by a similar name.</div>';
 if(c.name==="Reydama" && INSTAGRAM_REYDAMA_MANUAL?.status==="provisional_manual"){
   const manual=INSTAGRAM_REYDAMA_MANUAL,m=manual.counts||{};
   const top1Share=int(m.top1ShareApprox)?(m.top1ShareApprox*100).toFixed(1).replace(".",","):null;
   const top3Share=int(m.top3ShareApprox)?(m.top3ShareApprox*100).toFixed(1).replace(".",","):null;
   igCards+='<div class="analysis"><strong>Manual estimate · Instagram @reydamaoficial · NOT official API data</strong><br>Reels identificados por el usuario como published en 2026. Contadores acumulados observados en 16 capturas el 11/11/2026; no representan vistas ganadas durante 2026, ni en los últimos 30 days.</div>'+
   '<div class="kpis">'+
   kpi("Reels observed",fmt(m.videos),"16 screenshots · individual Reel IDs not independently verified")+
   kpi("Lifetime views · sample",int(m.totalViewsApprox)?"≈ "+fmt(m.totalViewsApprox):"Not available","Approximate total, not unique audience")+
   kpi("Median views per Reel",fmt(m.medianViews),"Lifetime views per published Reel")+
   kpi("Reels with 10,000+ views",fmt(m.atLeast10000),"Not newly gained views")+
   '</div><div class="grid2">'+
   callout("Observed breakout potential","The five most-viewed Reels recorded approximately "+(m.top5ViewsApprox||[]).map(x=>fmt(x)).join(" · ")+" views. The leading Reel accounts for "+(top1Share||"an unavailable share")+" % and los tres mayores "+(top3Share||"an unavailable share")+"% of total sampled views.")+
   callout("Consistency assessment","La mediana is "+fmt(m.medianViews)+" views, compared with an average of approximately "+fmt(Math.round(m.meanViewsApprox||0))+". Los vídeos destacados elevan considerablemente la media; la mediana describe mejor el resultado típico. No pueden deducirse mejoras temporales date unavailables individuales.")+'</div>'+
   '<p class="notice">Source: manual transcription of 124 user-provided visible counters, with rounded K values. Individual publication dates have not been verified. These figures do not replace Meta Graph API metrics and must not be added to TikTok or YouTube totals.</p>';
   insight.push("The user-provided manual sample of 124 Instagram Reels from 2026 has a median of "+fmt(m.medianViews)+" views and "+fmt(m.atLeast10000)+" posts exceeding 10,000 views. These are cumulative observations, not a growth curve.");
 }
 let tikTokHtml='<div class="empty">TikTok: no se atribuyen cifras sin consentimiento and correspondencia de cuenta. El directorio de perfiles no equivale a cobertura analítica.</div>';
 if(c.name==="El Divis"){
   if(tiktok?.connected){const deltaTT=p==="7"?tiktok.profileGrowth?.["7"]:p==="30"?tiktok.profileGrowth?.["30"]:null;
     tikTokHtml='<div class="kpis">'+kpi("TikTok followers",fmt(tiktok.profile?.followers),"Official API · @el_divis")+
     kpi("Videos retrieved",fmt(tiktok.videoCount),tiktok.hasMore?"Partial coverage":"Pagination complete")+
     kpi("Median views",fmt(tiktok.medianViews),"Lifetime views per video")+
     kpi("Follower change · "+labelPeriod(p),p==="ytd"?"Not available":signed(deltaTT),"Only with comparable snapshots")+'</div>'+
     '<p class="notice">Source: TikTok Display API, Sandbox, snapshot '+esc(tiktok.date||"date unavailable")+'. Este bloque se recupera bajo sesión autorizada and solo se incluye en el PDF que tú guardes.</p>';
   } else tikTokHtml='<div class="empty">Para incorporar TikTok de @el_divis, inicia sesión en la sección TikTok del dashboard and vuelve a generar el informe.</div>';
 }
 if(c.name==="Reydama" && TIKTOK_REYDAMA_MANUAL?.status==="provisional_manual"){
   const manual=TIKTOK_REYDAMA_MANUAL,m=manual.counts||{},n=m.videos||0;
   const totalShare=int(m.top1ShareApprox)?Math.round(m.top1ShareApprox*1000)/10:null;
   const top3Share=int(m.top3ShareApprox)?Math.round(m.top3ShareApprox*1000)/10:null;
   tikTokHtml='<div class="analysis"><strong>Manual estimate · TikTok @reydamayt · NOT official API data</strong><br>Contadores acumulados transcritos de 7 capturas aportadas el 11/11/2026; no equivalen a visualizaciones obtenidas durante 2025, 2026 ni los últimos 30 days.</div>'+
   '<div class="kpis">'+
     kpi("Videos observed",fmt(n),"Seven screenshots; not a certified complete inventory")+
     kpi("Lifetime views · sample",int(m.totalViewsApprox)?"≈ "+fmt(m.totalViewsApprox):"Not available","Approximate sum of counters; NOT views gained within the period")+
     kpi("Median views",fmt(m.medianViews),"Less skewed than the average by viral outliers")+
     kpi("Videos with at least 10,000 views",fmt(m.above10000),"Based on visible counters")+'</div>'+
   '<div class="grid2">'+
      callout("Concentrated distribution","Excluding the pinned 2020 video, the most-viewed eligible post has approximately "+fmt(m.top5ViewsApprox?.[0])+" views and representa "+(totalShare===null?"an unavailable share":totalShare+" %")+" of the approximate total. The top three contribute "+(top3Share===null?"una proporción unavailable":top3Share+" %")+". El rendimiento típico is bastante inferior a estos casos destacados.")+
      callout("2025–2026 scope","Se excluye expresamente un vídeo fijado de 2020, con aproximadamente 1,4 millones de vistas. Las otras 119 tarjetas corresponden a 2025–2026 según el usuario; date unavailables individuales no se pueden separar ambos años ni inferir crecimiento cronológico.")+'</div>'+
   '<p class="notice">Origen: fotografías del usuario and lectura manual de 120 tarjetas; 119 incluidas tras excluir el vídeo de 2020. Los contadores expresados en K/M están redondeados. Esta estimación is independiente de la API oficial and se excluye de los rankings competitivos automáticos.</p>';
   insight.push("After excluding the pinned 2020 post, the 119 user-identified posts from 2025–2026 have approximately "+fmt(m.totalViewsApprox)+" vistas; la mediana is "+fmt(m.medianViews)+" and el mayor vídeo incluido alcanza aproximadamente "+fmt(m.top5ViewsApprox?.[0])+". This describes an uneven distribution, not year-over-year growth.");
 }
 const channels=section("03 / CROSS-PLATFORM","Cobertura and señales verificables",'<h4>Instagram</h4>'+igCards+'<h4 style="margin-top:18px">TikTok</h4>'+tikTokHtml+'<h4 style="margin-top:18px">Twitch</h4><div class="empty">Twitch identities are not yet normalized to creator profiles in this report. Rather than misattribute streams or viewers, those metrics are omitted.</div>');
 const next=[];
 if(validMonth&&c.monthOverMonth>=10)next.push("Explorar los contenidos and formatos asociados al repunte, identificando piezas replicables antes de ampliar inversión.");
 else if(validMonth&&c.monthOverMonth<=-10)next.push("Revisar cadencia de publicación and mezcla de formatos antes de interpretar la caída como pérdida estructural de audiencia.");
 else next.push("Continue monitoring subsequent snapshots to distinguish an enduring trend from short-term volatility.");
 if(!int(ig.delta))next.push("Completar el histórico de Instagram and no presentar todavía evolución de seguidores en ese canal.");
 if(!int(trendYT))next.push("Validate vidIQ changes against a sufficiently long daily YouTube series.");
 next.push("Definir un experimento de contenido con objetivo, fecha de publicación and evaluación posterior de 7 and 30 days.");
 const conclusion=section("04 / EXECUTIVE ASSESSMENT","Conclusiones and recomendación",'<div class="analysis">'+esc(insight.join(" "))+'</div><h4>Recommended next steps</h4>'+textBullet(next));
 const caveats=[
 "YouTube: histórico vidIQ, última fecha "+(meta.through||"unavailable")+". Variación 7/30 de vidIQ capturada "+(c.growthAsOf||meta.growthAsOf||"date unavailable")+".",
 "Los contadores actuales de YouTube por API and los históricos vidIQ pueden tener distintos cortes; no se suman ni se presentan como la misma serie.",
 "Instagram: "+(ig.rec?"captura Meta "+(INSTAGRAM_TRENDS?.capturedAt||"unavailable")+", handle "+ig.handle:"sin captura Meta verificable")+(c.name==="Reydama"&&INSTAGRAM_REYDAMA_MANUAL?.status==="provisional_manual"?"; muestra manual aparte de 124 Reels de 2026 según el usuario, visualizaciones acumuladas en capturas del 11/11/2026, date unavailables individuales ni validación de IDs":"")+". Ventanas 7/30 requieren baseline observada.",
 "Datos de publicaciones recientes: "+(fmtFresh?.capturedAt||"unavailable")+", muestra limitada por formato; reproducción acumulada, no crecimiento.",
 "TikTok: "+(c.name==="Reydama"&&TIKTOK_REYDAMA_MANUAL?.status==="provisional_manual"?"estimación manual de 7 capturas, 119 vídeos de 2025–2026 según el usuario, excluido un fijado de 2020 (1,4M); fechas individuales sin verificar; sin API oficial":c.name==="El Divis"&&tiktok?.connected?"API autorizada a @el_divis; histórico iniciado en "+(tiktok.date||"date unavailable"):"no incorporado por falta de cobertura verificable")+"."
 ];
 return reportHeader(c.name,"Creator Performance & Partnership Assessment",p)+
 '<p class="lead">'+esc(int(periodMetric)?c.name+" registra "+fmt(periodMetric)+" vistas en "+labelPeriod(p)+" según la serie vidIQ, con "+fmt(c.subs)+" suscriptores acumulados.":"Se dispone de un perfil del creador, pero el indicador de vistas correspondiente al período no está disponible.")+'</p>'+
 monthly+sources+channels+conclusion+analystNote()+methodology(caveats)+footer();
}
function buildMarket(p){
 const prop=p==="7"?"v7":p==="30"?"v30":"ytd";
 const valid=creators.filter(c=>int(c[prop])&&c[prop]>=0).sort((a,b)=>b[prop]-a[prop]);
 const top=valid.slice(0,12);
 const total=valid.reduce((sum,c)=>sum+c[prop],0);
 const fast=creators.filter(c=>int(c.monthOverMonth)).sort((a,b)=>b.monthOverMonth-a.monthOverMonth).slice(0,6);
 const leader=top[0];
 const counts={tracked:creators.length,valid:valid.length,missing:creators.length-valid.length};
 const has7=creators.filter(c=>ytTrend(c,"7")!==null).length;
 const has30=creators.filter(c=>ytTrend(c,"30")!==null).length;
 lastSummary="Market Intelligence | "+labelPeriod(p)+": "+counts.tracked+" canales monitorizados, "+counts.valid+" con vistas del período según vidIQ. Líder: "+(leader?leader.name+" ("+fmt(leader[prop])+" vistas)":"sin datos verificables")+". Histórico diario YouTube con base 7d: "+has7+"/"+creators.length+"; 30d: "+has30+"/"+creators.length+".";
 const tableRows=top.map((c,i)=>'<tr><td>'+String(i+1)+'</td><td>'+esc(c.name)+'</td><td class="num">'+fmt(c[prop])+'</td><td class="num">'+fmt(c.subs)+'</td><td class="num">'+(int(c.monthOverMonth)?percent(c.monthOverMonth):"—")+'</td></tr>');
 const board='<table><thead><tr><th>#</th><th>Canal</th><th class="num">Vistas del período</th><th class="num">Subs acumulados</th><th class="num">Último mes vs anterior</th></tr></thead><tbody>'+tableRows.join("")+'</tbody></table>';
 const kpis='<div class="kpis">'+kpi("Canales monitorizados",fmt(counts.tracked),"Fuente: universo vidIQ")+
 kpi("Canales con vistas del período",fmt(counts.valid),"Se excluyen períodos sin dato")+
 kpi("Vistas agregadas del período",fmt(total),"Solo canales con dato; no audiencia única")+
 kpi("Líder del período",leader?.name||"Not available","Según vistas vidIQ")+'</div>';
 const growthRows=fast.map(c=>'<tr><td>'+esc(c.name)+'</td><td class="num">'+percent(c.monthOverMonth)+'</td><td>'+esc("Variación entre meses completos; no implica causalidad")+'</td></tr>');
 const trendTable=table(["Canal","Latest monthly change","Interpretación"],growthRows);
 const insight=[
   "La clasificación utiliza vistas registradas por vidIQ en "+labelPeriod(p)+", no seguidores acumulados ni visualizaciones de vídeos published recientemente.",
   "El seguimiento diario propio de YouTube permite calcular Δ7d en "+has7+" de "+creators.length+" canales and Δ30d en "+has30+". Estas ventanas se mostrarán conforme existan capturas de base.",
   "La comparación entre plataformas is descriptiva: una vista de YouTube, un Reel and un vídeo de TikTok no representan la misma unidad de alcance ni están necesariamente medidos en las mismas fechas."
 ];
 const action=[
 "Evaluar oportunidades en creadores con crecimiento mensual verificable, contrastando su tamaño, formato and cadencia antes de priorizar inversión.",
 "Seleccionar 3–5 contenidos recientes con comportamiento atípico and revisar si el tema, gancho o formato is replicable.",
 "Esperar a baselines de 7/30 days para rankings propios de crecimiento; no extrapolar desde una sola captura.",
 "Para una evaluación de campaña, registrar entregables, enlaces and fecha de publicación antes de medir resultados."
 ];
 const instagramProfiles=Object.entries(INSTAGRAM_TRENDS?.profiles||{}).filter(([handle,rec])=>int(rec?.followers)).sort((a,b)=>b[1].followers-a[1].followers);
 const instagramTable=instagramProfiles.length?'<h4 style="margin:18px 0 5px">Instagram · audiencias observadas (Meta)</h4>'+
 table(["Cuenta","Seguidores públicos","Corte"],instagramProfiles.slice(0,8).map(([handle,rec])=>row("@"+handle,fmt(rec.followers),"Meta Graph API · "+(INSTAGRAM_TRENDS.capturedAt||"date unavailable")))):
 '<div class="empty">No existen capturas verificadas de Instagram disponibles.</div>';
 const twitchCount=Array.isArray(TWITCH_OFFICIAL?.streams)?TWITCH_OFFICIAL.streams.length:null;
 const twitchClips=Array.isArray(TWITCH_OFFICIAL?.clips)?TWITCH_OFFICIAL.clips.length:null;
 const twitchBlock=twitchCount===null?'<div class="empty">Sin captura Twitch disponible; no se infiere audiencia.</div>':
 '<div class="grid2">'+callout("Live streams de ajedrez en español",fmt(twitchCount)+" emisiones encontradas en la captura puntual "+(TWITCH_OFFICIAL?.capturedAt||"date unavailable")+". No equivale a audiencia media.")+
 callout("Clips recuperados",fmt(twitchClips)+" clips en muestra consultada de los últimos 30 days. No son todos los clips de Twitch.")+'</div>';
 const coverage='<div class="grid2">'+callout("YouTube","Ranking de vistas, meses históricos, formato and variaciones proceden de vidIQ; el histórico diario de YouTube is una fuente independiente.")+callout("Integridad multiplataforma","Instagram, Twitch and TikTok no se suman a las vistas de YouTube. Cada bloque utiliza su ventana and unidad original, sin alcance unificado ficticio.")+'</div>'+
 '<div style="margin-top:18px">'+instagramTable+'<h4 style="margin:20px 0 10px">Twitch · capturas Helix</h4>'+twitchBlock+
 '<h4 style="margin:20px 0 10px">TikTok</h4><div class="empty">Cobertura oficial actualmente limitada a la cuenta autorizada @el_divis (Sandbox); sin clasificación competitiva de cuentas de terceros.</div></div>';
 return reportHeader("Panorama de creadores","Market Landscape · Chess Creators in Spanish",p)+
 '<p class="lead">'+esc(leader?"En "+labelPeriod(p)+", "+leader.name+" encabeza la muestra por visualizaciones de YouTube registradas, entre "+counts.valid+" canales con datos disponibles.":"La cobertura del período seleccionado todavía no permite identificar un líder verificable.")+'</p>'+
 section("01 / LANDSCAPE","Mapa del mercado",kpis+coverage)+
 section("02 / LEADERBOARD","Creadores destacados por vistas",board+'<p class="notice">Ranking limitado a canales con métrica disponible. Las audiencias de distintos canales pueden solaparse.</p>')+
 section("03 / MOMENTUM","Señales de evolución",trendTable+'<div class="analysis">'+esc(insight.join(" "))+'</div>')+
 section("04 / RECOMMENDATIONS","Oportunidades para Partnerships",textBullet(action))+
 analystNote()+methodology(["Universo: "+creators.length+" canales; histórico vidIQ cortado en "+(meta.through||"date unavailable")+".",
 "La columna 'variación mensual' compara períodos completos registrados; no necesariamente coincide con el horizonte elegido.",
 "Instagram: "+(INSTAGRAM_TRENDS?.availableDays??0)+" días de capturas acumuladas hasta "+(INSTAGRAM_TRENDS?.capturedAt||"date unavailable")+".",
 "YouTube API: "+(YOUTUBE_TRENDS?.availableDays??0)+" días acumulados hasta "+(YOUTUBE_TRENDS?.capturedAt||"date unavailable")+".",
 "Datos de TikTok con autorización no se incorporan a rankings de mercado por carecer de cobertura de terceros. Twitch tampoco se mezcla con vistas de YouTube."])+footer();
}
async function fetchPrivateTikTok(c){
 if(c?.name!=="El Divis")return null;
 try{
  const response=await fetch("/api/tiktok/analytics",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)return null;
  return await response.json();
 }catch{return null;}
}
async function generate(){
 const mode=$("mode").value,p=$("period").value,c=creatorById($("creator").value);
 $("generate").disabled=true;$("status").textContent="Preparando informe con las fuentes disponibles…";
 try{
  if(mode==="creator"&&!c)throw Error("Selecciona un creador.");
  const tiktok=mode==="creator"?await fetchPrivateTikTok(c):null;
  const html=mode==="creator"?buildCreator(c,p,tiktok):buildMarket(p);
  $("report").innerHTML=html;
  $("status").textContent="Informe generado. Revisa las conclusiones and utiliza «Guardar como PDF / Imprimir».";
 }catch(err){$("report").textContent="No se pudo generar: "+err.message;$("status").textContent="Error al generar el informe.";}
 finally{$("generate").disabled=false;}
}
function init(){
 const selector=$("creator");
 const params=new URLSearchParams(window.location.search);
 if(["creator","market"].includes(params.get("mode")))$("mode").value=params.get("mode");
 if(["7","30","ytd"].includes(params.get("period")))$("period").value=params.get("period");
 for(const c of [...creators].sort((a,b)=>a.name.localeCompare(b.name,"es"))){
  const option=document.createElement("option");option.value=c.id;option.textContent=c.name;selector.append(option);
 }
 if(params.get("creator")&&creators.some(c=>c.id===params.get("creator")))selector.value=params.get("creator");
 $("creatorWrap").classList.toggle("hidden",$("mode").value!=="creator");
 $("mode").addEventListener("change",()=>{$("creatorWrap").classList.toggle("hidden",$("mode").value!=="creator");});
 $("generate").addEventListener("click",generate);
 $("print").addEventListener("click",()=>{if(!$("report").querySelector(".report-head"))return;$("status").textContent="En el diálogo de impresión, selecciona «Guardar como PDF». El archivo se guarda en tu equipo.";window.print();});
 $("copy").addEventListener("click",async()=>{if(!lastSummary)return;try{await navigator.clipboard.writeText(lastSummary);$("status").textContent="Resumen copiado.";}catch{$("status").textContent="No se pudo copiar automáticamente; selecciona el texto del informe.";}});
 generate();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();