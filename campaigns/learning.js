import {HEADER,validateRows,analyze,scenario,csvEncode} from "./model.mjs";
const D=CAMPAIGN_SETUP;
const $=id=>document.getElementById(id);
const es=D.market==="es",lang=es?"es-ES":"en-US";
const loc=D.market==="en"?"/markets/en/":"/";
const fmt=v=>v==null||!Number.isFinite(v)?"—":new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(v);
const money=v=>v==null||!Number.isFinite(v)?"—":new Intl.NumberFormat(lang,{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(v);
const esc=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const txt=es?{
 heading:"Campaign Learning",intro:"Compara el rendimiento real de campañas anteriores, sin convertir las visitas orgánicas en conversiones. El CSV se analiza en este navegador y se descarta al cerrar o recargar.",
 importTitle:"Importar resultados reales",privacy:"Procesamiento 100 % local: ninguna fila se envía al servidor ni se guarda en el navegador. No incluyas datos sensibles en un dispositivo no confiable. Hace falta Cloudflare Access antes de almacenar datos corporativos de forma persistente.",
 file:"Archivo CSV con resultados",analyze:"Analizar campañas",template:"Descargar plantilla CSV vacía",reset:"Borrar datos importados",results:"Histórico por creador y objetivo",objective:"Objetivo",budget:"Presupuesto hipotético (€)",export:"Exportar informe agregado",
 all:"Todos",awareness:"Reconocimiento",traffic:"Tráfico",acquisition:"Registros",noData:"Importa un CSV válido para obtener las métricas observadas.",count:"Campañas válidas",errors:"Filas rechazadas",markets:"Mercado",
 creator:"Creador",platform:"Plataforma",campaigns:"Campañas",spent:"Inversión total",units:"Resultado acumulado",median:"Coste mediano",scenario:"Escenario histórico",basis:"Muestra",insufficient:"Se requieren al menos 3 campañas comparables para la mediana y 5 para un rango.",method:"La mediana y el intervalo intercuartílico (25.º–75.º percentil) se calculan sobre costes reales por resultado, por creador, plataforma y objetivo. Nunca mezclamos plataformas ni objetivos. Un escenario con presupuesto es una ilustración retrospectiva, NO una predicción de conversiones.",
 done:"Campañas importadas y analizadas localmente.",invalid:"No se pudieron importar los datos.",resetText:"Datos borrados de la sesión. No se conservó ninguna copia.",footer:"No hay atribución de causalidad, garantías de alcance, precios de creadores ni resultados sintéticos. Para seguimiento persistente, activar autenticación, almacenamiento restringido, roles y auditoría."
}:{
 heading:"Campaign Learning",intro:"Compare actual campaign outcomes without treating organic reach as conversions. Your CSV is processed in-browser and cleared on reload.",
 importTitle:"Import actual outcomes",privacy:"100% local processing: no imported rows are sent to a server or stored in the browser. Do not use a sensitive file on an untrusted device. Configure Cloudflare Access before any persistent corporate campaign store.",
 file:"Campaign outcomes CSV",analyze:"Analyze campaigns",template:"Download blank CSV template",reset:"Clear imported data",results:"Observed results by creator and objective",objective:"Objective",budget:"Hypothetical budget (€)",export:"Export aggregated report",
 all:"All",awareness:"Awareness",traffic:"Traffic",acquisition:"Registrations",noData:"Import a valid CSV to see measured results.",count:"Valid campaigns",errors:"Rejected rows",markets:"Market",
 creator:"Creator",platform:"Platform",campaigns:"Campaigns",spent:"Total spend",units:"Measured outcomes",median:"Median cost",scenario:"Historical scenario",basis:"Sample",insufficient:"At least 3 comparable campaigns are required for a median, and 5 for an interquartile range.",method:"Median and interquartile (25th–75th percentile) costs per outcome use real observations grouped by creator, platform and campaign objective. Different platforms/objectives are never pooled. Budget scenarios are retrospective illustrations, NOT conversion forecasts.",
 done:"Campaigns imported and analyzed locally.",invalid:"Data import failed.",resetText:"Imported data cleared. No copy was retained.",footer:"No causal attribution, reach guarantees, invented partner pricing or synthetic conversions. Persistent use requires authentication, restricted storage, access roles and audit trails."
};
document.documentElement.lang=es?"es":"en";
$("homeLink").href=loc;$("intelligenceLink").href=loc+"intelligence.html";$("shortlistLink").href=loc+"campaign-shortlist.html";
for(const [id,value] of Object.entries({heading:txt.heading,intro:txt.intro,importTitle:txt.importTitle,
privacyNotice:txt.privacy,fileLabel:txt.file,analyzeButton:txt.analyze,templateButton:txt.template,
resetButton:txt.reset,resultsTitle:txt.results,objectiveLabel:txt.objective,budgetLabel:txt.budget,exportButton:txt.export,
resultsMethod:txt.method,footerNote:txt.footer}))$(id).textContent=value;
for(const opt of $("objectiveFilter").options)opt.textContent=txt[opt.value];
let dataset=[],aggregated=[],rejected=[];
const markets=new Set(D.creators.map(c=>c.id));
function download(filename,csv){
 const link=document.createElement("a");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
 link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("templateButton").addEventListener("click",()=>download("campaign-outcomes-template.csv",csvEncode([HEADER])));
function reset(){
 dataset=[];aggregated=[];rejected=[];$("fileInput").value="";$("budgetInput").value="";
 $("importStatus").textContent=txt.resetText;show();
}
$("resetButton").addEventListener("click",reset);
$("importForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const file=$("fileInput").files?.[0];if(!file)return;
 try{
  if(file.size>2_000_000)throw Error("CSV exceeds 2 MB");
  const text=await file.text();
  const result=validateRows(text,D.market,D.creators);
  if(!result.accepted.length)throw Error("No valid campaign records. "+result.errors.slice(0,3).map(x=>x.line+": "+x.reason).join("; "));
  dataset=result.accepted;rejected=result.errors;aggregated=analyze(dataset,D.creators);
  $("importStatus").textContent=txt.done+" "+dataset.length+" "+txt.count+" · "+rejected.length+" "+txt.errors+
   (rejected.length?". "+rejected.slice(0,4).map(x=>"#"+x.line+": "+x.reason).join("; "):"");
  $("fileInput").value="";show();
 }catch(e){$("importStatus").textContent=txt.invalid+" "+String(e.message||e);}
});
$("objectiveFilter").addEventListener("change",show);$("budgetInput").addEventListener("input",show);
function show(){
 $("summary").innerHTML=dataset.length?
  '<span class="chip">'+fmt(dataset.length)+' '+esc(txt.count)+'</span><span class="chip">'+fmt(rejected.length)+' '+esc(txt.errors)+'</span>':"";
 $("exportButton").disabled=!aggregated.length;
 const filter=$("objectiveFilter").value;
 const budget=Number($("budgetInput").value);
 const rows=aggregated.filter(x=>filter==="all"||x.objective===filter);
 const heading='<table><thead><tr><th>'+[txt.creator,txt.platform,txt.objective,txt.campaigns,txt.spent,txt.units,txt.median,txt.scenario].map(esc).join('</th><th>')+'</th></tr></thead><tbody>';
 $("results").innerHTML=rows.length?heading+rows.map(r=>{
  const unit=r.objective==="awareness"?"CPM":r.objective==="traffic"?"CPC":"CPA";
  const forecast=Number.isFinite(budget)&&budget>0?scenario(r,budget):null;
  const range=forecast?fmt(forecast.low)+" – "+fmt(forecast.high):"—";
  const median=r.measuredCostPerUnit==null?'<span class="warning">'+esc(txt.insufficient)+'</span>':
    '<strong class="highlight">'+money(r.measuredCostPerUnit)+' '+unit+'</strong>';
  return '<tr><td><strong>'+esc(r.name)+'</strong><span class="muted">'+esc(r.creatorId)+'</span></td>'+
   '<td>'+esc(r.platform)+'</td><td>'+esc(txt[r.objective])+'</td><td>'+fmt(r.campaigns)+'</td>'+
   '<td>'+money(r.spendTotal)+'</td><td>'+fmt(r.unitsTotal)+'</td><td>'+median+'</td>'+
   '<td>'+range+'<div class="muted">'+esc(r.confidence)+'</div></td></tr>';
 }).join("")+'</tbody></table>':'<div class="empty">'+esc(txt.noData)+'</div>';
}
$("exportButton").addEventListener("click",()=>{
 if(!aggregated.length)return;
 const columns=["creator_id","creator_name","platform","objective","campaigns","spend_total_eur","measured_outcomes",
  "median_cost","q25_cost","q75_cost","basis"];
 const rows=aggregated.map(r=>[r.creatorId,r.name,r.platform,r.objective,r.campaigns,r.spendTotal,r.unitsTotal,
   r.measuredCostPerUnit,r.lowCost,r.highCost,r.confidence]);
 download("campaign-learning-"+D.market+"-summary.csv",csvEncode([columns,...rows]));
});
show();
