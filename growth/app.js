import {parseCsv,csvEncode} from "/campaigns/model.mjs";
const D=window.GROWTH_DATA;
if(!D||!["es","en"].includes(D.market))throw Error("Invalid growth market data");
const es=D.market==="es",loc=es?"/":"/markets/en/";
const $=id=>document.getElementById(id);
const fmt=v=>v==null||!Number.isFinite(v)?"—":new Intl.NumberFormat(es?"es-ES":"en-US",{maximumFractionDigits:1}).format(v);
const money=v=>v==null||!Number.isFinite(v)?"—":new Intl.NumberFormat(es?"es-ES":"en-US",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(v);
const esc=t=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const label=es?{
 heading:"¿Qué creadores pueden hacer crecer el ajedrez?",
 intro:"Radar de temas para principiantes y posibles contenidos de descubrimiento. Hipótesis editoriales basadas en títulos y datos públicos, nunca conversiones atribuidas.",
 creators:"Oportunidades por creador",all:"Todos",pilot_onboarding:"Piloto iniciación",pilot_discovery:"Piloto descubrimiento",monitor:"Seguimiento",validate_data:"Validar datos",
 search:"Buscar creador",sample:"Vídeos observados",titles:"Con título",starter:"Sobre iniciación",discovery:"Discovery Index*",beginner:"Beginner Index*",missing:"Insuficiente",
 observed:"Muestra 30d",video:"Vídeos y evidencias",ratio:"× mediana de vídeos comparables",lifetime:"vistas acumuladas",noVideo:"No hay títulos recientes verificables.",empty:"Sin creadores para estos filtros.",
 funnel:"Del contenido a jugadores activos",funnelIntro:"Solo con seguimiento autorizado y datos agregados de Chess.com. Las señales públicas no demuestran adquisición.",
 visits:"Visitas",signups:"Registros",first:"Primera partida",active7:"Activos D7",active30:"Activos D30",
 warning:"Sin atribución interna, todas estas métricas están pendientes. D7 y D30 requieren cohortes con suficiente tiempo de maduración.",
 pilot:"Qué probaría Partnerships",pilot1:"Comparar campañas de iniciación (aprender y jugar la primera partida) con campañas de descubrimiento (historias, retos y personalidades). Medir registros y primera partida con enlaces específicos.",
 pilot2:"Ejecutar pruebas por mercado y creador, idealmente con grupos de control o lanzamientos escalonados. No tratar un clic ni un aumento de búsquedas como causalidad.",
 acq:"Importar métricas agregadas de campaña",privacy:"Solo agregados por campaña, sin datos personales. CSV procesado íntegramente en este navegador: no se envía ni almacena. Utiliza información corporativa únicamente en un entorno autorizado.",
 import:"Analizar CSV",blank:"Descargar plantilla vacía",clear:"Borrar resultados",footer:"* Índices heurísticos de clasificación de contenido (0–100), no porcentajes de nuevas audiencias. Solo aparecen con ≥3 vídeos y ≥80% de títulos disponibles. Comparaciones de outlier: ≥5 vídeos históricos comparables de la misma antigüedad y formato. No inferimos origen de jugadores, demografía ni conversiones.",
 importEmpty:"Selecciona un CSV agregado.",done:"Campañas válidas",rejected:"filas rechazadas",noCampaign:"No hay campañas verificadas importadas.",wrong:"No se pudo importar el CSV:",
 colCreator:"Creador",colViews:"Vistas",colClicks:"Visitas",colRegs:"Registros",colFirst:"1ª partida",colD7:"D7",colD30:"D30",colCPA:"€/registro",colActiveCPA:"€/activo D30",
 invalid:"Revisa métricas incoherentes, duplicados, mercado y cohortes."
}:{
 heading:"Which creators could help chess grow?",intro:"Radar of beginner-friendly topics and potential discovery content. Editorial hypotheses from public titles and metrics, not attributed acquisitions.",
 creators:"Creator opportunities",all:"All",pilot_onboarding:"Onboarding pilot",pilot_discovery:"Discovery pilot",monitor:"Monitor",validate_data:"Validate data",
 search:"Search creators",sample:"Observed videos",titles:"With title",starter:"Beginner-oriented",discovery:"Discovery Index*",beginner:"Beginner Index*",missing:"Insufficient",
 observed:"30d sample",video:"Videos and evidence",ratio:"× same-age peer median",lifetime:"lifetime views",noVideo:"No verified recent titles available.",empty:"No creators match these filters.",
 funnel:"From content to active players",funnelIntro:"Only with authorized tracking and aggregated Chess.com data. Public signals do not establish acquisition.",
 visits:"Visits",signups:"Signups",first:"First game",active7:"D7 active",active30:"D30 active",
 warning:"Without internal attribution, all these metrics are pending. D7/D30 require fully matured cohorts.",
 pilot:"What Partnerships should test",pilot1:"Compare onboarding content (learn and play a first game) against discovery content (stories, challenges, personalities). Attribute signups and first games via campaign-specific links.",
 pilot2:"Run tests by creator and market, preferably with control groups or staggered rollouts. Neither clicks nor search uplift imply causation.",
 acq:"Import aggregated campaign results",privacy:"Campaign aggregates only, no personal records. CSV runs entirely in this browser; nothing is uploaded or stored. Use corporate data only in an authorized environment.",
 import:"Analyze CSV",blank:"Download empty template",clear:"Clear results",footer:"* Editorial content-screening indices (0–100), not shares of new audiences. Shown only with ≥3 videos and ≥80% titles. Outliers require ≥5 same-age, same-format historical video peers. No inferred viewer origin, demographics, or conversion.",
 importEmpty:"Select an aggregate CSV.",done:"Valid campaigns",rejected:"rejected rows",noCampaign:"No verified campaigns imported.",wrong:"CSV import failed:",
 colCreator:"Creator",colViews:"Views",colClicks:"Visits",colRegs:"Signups",colFirst:"First games",colD7:"D7",colD30:"D30",colCPA:"€/signup",colActiveCPA:"€/D30 active",
 invalid:"Review inconsistent metrics, duplicates, market and cohort maturity."
};
document.documentElement.lang=es?"es":"en";
$("home").href=loc;$("navBrief").href=loc+"intelligence.html";$("navCampaign").href=loc+"campaign-learning.html";$("navRadar").href=loc+"partnerships-radar.html";
$("navMarket").href=es?"/markets/en/growth-intelligence.html":"/growth-intelligence.html";$("navMarket").textContent=es?"English market ↗":"Mercado español ↗";
for(const [id,v] of Object.entries({heading:label.heading,intro:label.intro,creatorHeading:label.creators,funnelHeading:label.funnel,
funnelIntro:label.funnelIntro,funnelWarning:label.warning,pilotHeading:label.pilot,pilotInfo:label.pilot1,pilotInfo2:label.pilot2,
acqHeading:label.acq,privacy:label.privacy,footer:label.footer,import:label.import,blank:label.blank,clear:label.clear})){
  const target=$(id==="import"?"import":id);target.textContent=v;
}
$("search").placeholder=label.search;
for(const option of $("filter").options)option.textContent=label[option.value];
$("scopeNote").textContent=D.market.toUpperCase()+" · "+(D.asOf||"—")+" · YouTube Data API v3 · "+fmt(D.coverage.videos)+" "+label.sample.toLowerCase()+" · "+fmt(D.coverage.titled)+" "+label.titles.toLowerCase();
const observed=D.creators.filter(x=>x.status==="observed").length;
$("summary").innerHTML=[
 [fmt(D.creators.length),es?"Creadores analizados":"Creators checked"],
 [fmt(observed),es?"Con índice experimental":"With editorial index"],
 [fmt(D.creators.filter(x=>x.action==="pilot_onboarding").length),es?"Candidatos a iniciación":"Onboarding candidates"]
].map(([num,description])=>'<div class="metric"><strong>'+esc(num)+'</strong><small>'+esc(description)+'</small></div>').join("");
$("funnelSteps").innerHTML=[label.visits,label.signups,label.first,label.active7,label.active30].map((x,i)=>'<div class="step">'+esc(x)+'<small>'+(es?"Pendiente":"Pending")+'</small></div>').join("");
const actions={pilot_onboarding:label.pilot_onboarding,pilot_discovery:label.pilot_discovery,
 monitor:label.monitor,validate_data:label.validate_data};
function renderCreators(){
 const search=$("search").value.toLowerCase().trim(),filter=$("filter").value;
 const cards=D.creators.filter(c=>(filter==="all"||filter===c.action)&&c.name?.toLowerCase().includes(search));
 $("creators").innerHTML=cards.length?cards.map(c=>{
   const evid=c.videos.filter(v=>v.title).slice(0,3).map(v=>
     '<div><a href="'+esc(v.url)+'" target="_blank" rel="noopener noreferrer">'+esc(v.title)+'</a>'+
     '<span class="meta">'+esc(v.publishedAt)+" · "+fmt(v.viewsLifetime)+" "+label.lifetime+
     (v.outlierRatio==null?"":" · "+fmt(v.outlierRatio)+label.ratio)+"</span></div>").join("");
   const score=v=>v===null?'<strong>—</strong>':'<strong>'+fmt(v)+'</strong>';
   return '<article class="creator"><div class="top"><h3><a href="'+esc(c.channelUrl||"#")+'" target="_blank" rel="noopener noreferrer">'+esc(c.name)+'</a></h3>'+
     '<span class="chip '+(c.status==="observed"?"":"dim")+'">'+esc(actions[c.action])+'</span></div>'+
     '<div class="scores"><div class="score">'+score(c.discoveryIndex)+'<span>'+label.discovery+'</span></div>'+
     '<div class="score">'+score(c.beginnerIndex)+'<span>'+label.beginner+'</span></div></div>'+
     '<p class="meta">'+fmt(c.sample)+' '+label.sample.toLowerCase()+' · '+fmt(c.starterCount??0)+' '+label.starter.toLowerCase()+
     (c.status==="partial_inventory"?" · "+(es?"muestra parcial":"partial sample"):"")+'</p>'+
     '<div class="evidence"><div class="eyebrow">'+label.video+'</div>'+(evid||'<p class="note">'+label.noVideo+'</p>')+'</div></article>';
 }).join(""):'<p class="empty">'+label.empty+'</p>';
}
$("search").addEventListener("input",renderCreators);$("filter").addEventListener("change",renderCreators);renderCreators();
const HEADER=["market","creator_id","campaign_id","platform","date","cohort_matured","spend_eur","views","clicks","registrations","first_games","active_d7","active_d30"];
const columns=["views","clicks","registrations","first_games","active_d7","active_d30"];
const number=v=>{
 if(v==null||v==="")return null;
 if(!/^\d+(?:\.\d+)?$/.test(v.trim()))return NaN;
 return Number(v);
};
const integer=v=>v===null||(Number.isSafeInteger(v)&&v>=0);
let imported=[];
function download(name,content){
 const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),500);
}
$("blank").addEventListener("click",()=>download("creator-growth-campaign-template.csv",csvEncode([HEADER])));
function clear(){
 imported=[];$("csv").value="";$("importStatus").textContent="";renderCampaigns();
}
$("clear").addEventListener("click",clear);
$("import").addEventListener("click",async()=>{
 const file=$("csv").files?.[0];
 if(!file){$("importStatus").textContent=label.importEmpty;return;}
 try{
  if(file.size>1_000_000)throw Error("Max CSV 1 MB");
  const rows=parseCsv(await file.text()),cols=rows.shift().map(x=>x.trim().toLowerCase());
  if(HEADER.some(h=>!cols.includes(h)))throw Error("Required columns: "+HEADER.join(", "));
  const known=new Set(D.creators.map(c=>c.id)),seen=new Set(),accepted=[];let rejected=0;
  if(rows.length>1000)throw Error("Max 1,000 campaigns");
  for(const row of rows){
    const src=Object.fromEntries(HEADER.map(h=>[h,(row[cols.indexOf(h)]??"").trim()]));
    const vals=Object.fromEntries(["spend_eur",...columns].map(h=>[h,number(src[h])]));
    const key=src.market+"|"+src.campaign_id;
    const dateOk=/^\d{4}-\d{2}-\d{2}$/.test(src.date)&&!Number.isNaN(Date.parse(src.date))&&new Date(src.date+"T00:00:00Z").toISOString().slice(0,10)===src.date;
    const correct=src.market===D.market&&known.has(src.creator_id)&&!!src.campaign_id&&
      ["youtube","instagram","tiktok"].includes(src.platform)&&dateOk&&
      ["yes","no"].includes(src.cohort_matured)&&!seen.has(key)&&
      Object.values(vals).every(x=>x===null||(Number.isFinite(x)&&x>=0))&&
      columns.every(h=>integer(vals[h]))&&
      (vals.clicks==null||vals.views==null||vals.clicks<=vals.views)&&
      (vals.registrations==null||vals.clicks==null||vals.registrations<=vals.clicks)&&
      (vals.first_games==null||vals.registrations==null||vals.first_games<=vals.registrations)&&
      (vals.active_d7==null||vals.first_games==null||vals.active_d7<=vals.first_games)&&
      (vals.active_d30==null||vals.first_games==null||vals.active_d30<=vals.first_games)&&
      (src.cohort_matured==="yes"||vals.active_d30===null);
    if(!correct){rejected++;continue;}seen.add(key);
    accepted.push({creatorId:src.creator_id,...vals,cohortMatured:src.cohort_matured==="yes"});
  }
  imported=accepted;$("csv").value="";
  $("importStatus").textContent=fmt(accepted.length)+" "+label.done+" · "+fmt(rejected)+" "+label.rejected+(rejected?". "+label.invalid:"");
  renderCampaigns();
 }catch(e){$("importStatus").textContent=label.wrong+" "+String(e.message||e);}
});
function renderCampaigns(){
 if(!imported.length){$("results").innerHTML='<p class="empty">'+label.noCampaign+'</p>';return;}
 const groups=new Map();
 for(const x of imported){if(!groups.has(x.creatorId))groups.set(x.creatorId,[]);groups.get(x.creatorId).push(x);}
 const creatorNames=new Map(D.creators.map(x=>[x.id,x.name]));
 const sum=(rows,field)=>rows.every(x=>x[field]!==null)?rows.reduce((a,x)=>a+x[field],0):null;
 const head=[label.colCreator,label.colViews,label.colClicks,label.colRegs,label.colFirst,label.colD7,label.colD30,label.colCPA,label.colActiveCPA];
 const data=[...groups.entries()].map(([id,rows])=>{
   const v=Object.fromEntries(["spend_eur",...columns].map(field=>[field,sum(rows,field)]));
   // D30 is only comparable when ALL campaign cohorts are matured.
   if(!rows.every(x=>x.cohortMatured))v.active_d30=null;
   const cpa=v.spend_eur!==null&&v.registrations>0?v.spend_eur/v.registrations:null;
   const activeCpa=v.spend_eur!==null&&v.active_d30>0?v.spend_eur/v.active_d30:null;
   return [creatorNames.get(id)||id,...columns.map(c=>fmt(v[c])),money(cpa),money(activeCpa)];
 });
 $("results").innerHTML='<table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+
 data.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
renderCampaigns();
