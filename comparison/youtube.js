/* Historical YouTube comparison. All numbers are source-derived; missing periods remain null. */
(() => {
"use strict";
const $=id=>document.getElementById(id);
const source=YOUTUBE_YOY;
const creators=[...source.channels].sort((a,b)=>a.name.localeCompare(b.name,"es"));
const byId=new Map(creators.map(c=>[c.id,c]));
const metricLabels={
 views:{unit:"vistas",long:"visualizaciones"},
 subs:{unit:"suscriptores",long:"suscriptores netos"},
 uploads:{unit:"publicaciones",long:"cambio neto de publicaciones"}
};
const months=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct"];
const valid=n=>typeof n==="number"&&Number.isFinite(n);
const fmt=(n,sign=false)=>valid(n)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:0,signDisplay:sign?"exceptZero":"auto"}).format(n):"—";
const pct=n=>valid(n)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:1,signDisplay:"exceptZero"}).format(n)+" %":"—";
const compact=n=>{if(!valid(n))return "—";const abs=Math.abs(n);return abs>=1e9?(n/1e9).toLocaleString("es-ES",{maximumFractionDigits:1})+" mil M":abs>=1e6?(n/1e6).toLocaleString("es-ES",{maximumFractionDigits:1})+" M":abs>=1e3?(n/1e3).toLocaleString("es-ES",{maximumFractionDigits:1})+" mil":fmt(n);};
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state={scope:"market",id:"",metric:"views",sort:"views2026"};
function pair(c,m){
 const a=(c.months2025||[]).map(v=>v[m]);
 const b=(c.months2026||[]).map(v=>v[m]);
 const ok=a.length===10&&b.length===10&&a.every(valid)&&b.every(valid);
 if(!ok)return {valid:false,a,b,x:null,y:null,rate:null,diff:null,hasCorrections:false};
 const x=a.reduce((s,v)=>s+v,0),y=b.reduce((s,v)=>s+v,0);
 return{valid:true,a,b,x,y,diff:y-x,rate:x>0?(y-x)/x*100:null,hasCorrections:a.some(n=>n<0)||b.some(n=>n<0)};
}
function market(){
 const eligible=creators.filter(c=>pair(c,state.metric).valid);
 const sum=(year)=>Array.from({length:10},(_,i)=>eligible.reduce((s,c)=>s+c[year][i][state.metric],0));
 const a=sum("months2025"),b=sum("months2026"),x=a.reduce((s,v)=>s+v,0),y=b.reduce((s,v)=>s+v,0);
 return {eligible,a,b,x,y,diff:y-x,rate:x>0?(y-x)/x*100:null,valid:eligible.length>0,hasCorrections:eligible.some(c=>pair(c,state.metric).hasCorrections)};
}
function active(){
 if(state.scope==="market")return market();
 return {...pair(byId.get(state.id),state.metric),eligible:[]};
}
function colorize(el,n){
 el.classList.remove("positive","negative");
 if(valid(n))el.classList.add(n<0?"negative":"positive");
}
function changeStatus(text){$("insight").textContent=text;}
function renderKPIs(p){
 $("kpiLabelA").textContent="2025 · enero–octubre · "+metricLabels[state.metric].long;
 $("kpiLabelB").textContent="2026 · enero–octubre · "+metricLabels[state.metric].long;
 $("valueA").textContent=p.valid?fmt(p.x):"—";
 $("valueB").textContent=p.valid?fmt(p.y):"—";
 $("valueChange").textContent=pct(p.rate);
 colorize($("valueChange"),p.rate);
 if(state.scope==="market"){
   $("kpiCoverage").textContent="Canales comparables";
   $("valueCoverage").textContent=fmt(p.eligible.length)+" / "+fmt(source.rosterCount);
   $("coverageNote").textContent="La muestra es idéntica en ambos años";
   $("changeCaption").textContent=p.rate===null?"Sin base positiva comparable":"Variación de la suma de la misma cohorte";
 }else{
   const c=byId.get(state.id),complete=(c.months2025||[]).filter(v=>valid(v[state.metric])).length;
   $("kpiCoverage").textContent="Cobertura mensual 2025";
   $("valueCoverage").textContent=fmt(complete)+" / 10";
   $("coverageNote").textContent=p.valid?"Ambos años con meses comparables":"Faltan cierres mensuales; no se extrapola";
   $("changeCaption").textContent=p.rate===null?(p.valid?"Base 2025 no positiva":"Sin cobertura suficiente"):"Mismo período, distinto año";
 }
 $("chartSubtitle").textContent=(state.scope==="market"?"Cohorte comparable":"Canal seleccionado")+" · "+metricLabels[state.metric].long+" por mes · enero–octubre";
 if(!p.valid){changeStatus("No hay diez meses comparables para este creador y esta métrica. Las ausencias de datos no se sustituyen por ceros.");return;}
 const positive=p.rate!==null&&p.rate>=0,word=p.rate===null?"no permite obtener una tasa de crecimiento interpretable":positive?"muestra un aumento":"muestra una reducción";
 const subject=state.scope==="market"?"La cohorte de "+p.eligible.length+" canales":"El canal "+byId.get(state.id).name;
 changeStatus(subject+" "+word+(p.rate!==null?" de "+pct(Math.abs(p.rate)).replace("+",""):"")+" al comparar enero–octubre de 2026 con los mismos meses de 2025 ("+fmt(p.y)+" frente a "+fmt(p.x)+" "+metricLabels[state.metric].unit+"). "+(p.hasCorrections?"Se han observado revisiones negativas del contador: no atribuir todo el cambio a actividad real de audiencia.":"Son cambios del contador público, no reproducciones de vídeos publicados únicamente en ese período."));
}
function lineChart(p){
 if(!p.valid){$("monthlyPlot").innerHTML='<div class="empty">No hay cobertura equivalente para los diez meses de ambos años.</div>';return;}
 const w=1050,h=286,left=80,right=26,top=24,bottom=51;
 const vv=[...p.a,...p.b].filter(valid),minimum=Math.min(0,...vv),maximum=Math.max(1,...vv);
 const span=(maximum-minimum)||1;
 const X=i=>left+i*(w-left-right)/9;
 const Y=v=>top+(maximum-v)/span*(h-top-bottom);
 const poly=a=>a.map((n,i)=>X(i).toFixed(1)+","+Y(n).toFixed(1)).join(" ");
 const grid=[0,.25,.5,.75,1].map(q=>{const value=maximum-(maximum-minimum)*q,y=top+q*(h-top-bottom);return '<line class="gridline" x1="'+left+'" x2="'+(w-right)+'" y1="'+y+'" y2="'+y+'"/><text class="axistext" x="'+(left-10)+'" y="'+(y+4)+'" text-anchor="end">'+esc(compact(value))+'</text>';}).join("");
 const labels=months.map((m,i)=>'<text class="axistext" x="'+X(i)+'" y="'+(h-19)+'" text-anchor="middle">'+m+'</text>').join("");
 const dots=(data,year,klass)=>data.map((n,i)=>'<circle class="'+klass+'" cx="'+X(i)+'" cy="'+Y(n)+'" r="4.7"><title>'+months[i]+" "+year+": "+fmt(n)+" "+metricLabels[state.metric].unit+'</title></circle>').join("");
 $("monthlyPlot").innerHTML='<svg viewBox="0 0 '+w+" "+h+'" role="img" aria-label="Evolución mensual comparada de 2025 y 2026"><desc>Datos mensuales de enero a octubre para los dos años, en las mismas unidades.</desc>'+grid+
 '<line class="baseline" x1="'+left+'" x2="'+(w-right)+'" y1="'+Y(0)+'" y2="'+Y(0)+'"/>'+
 '<polyline class="plot25" points="'+poly(p.a)+'"/><polyline class="plot26" points="'+poly(p.b)+'"/>'+
 dots(p.a,2025,"dot25")+dots(p.b,2026,"dot26")+labels+"</svg>";
}
function annualData(){
 const names=[2022,2023,2024,2025];
 const field=state.metric;
 if(state.scope==="creator"){
   const c=byId.get(state.id),byYear=new Map((c.historicalYears||[]).map(y=>[y.year,y]));
   return [...names.map(year=>({year,label:String(year),value:byYear.get(year)?.quality==="complete"?byYear.get(year)?.[field]:null,quality:byYear.get(year)?.quality||"unavailable"})),
     {year:2026,label:"2026*",value:pair(c,field).valid?pair(c,field).y:null,quality:"partial-year"}];
 }
 // A stable cohort across all four historical years and 2026, never changing the universe year by year.
 const stable=creators.filter(c=>pair(c,field).valid&&names.every(y=>(c.historicalYears||[]).some(z=>z.year===y&&z.quality==="complete"&&valid(z[field]))));
 const rows=names.map(year=>({year,label:String(year),value:stable.length?stable.reduce((s,c)=>s+c.historicalYears.find(y=>y.year===year)[field],0):null,quality:"complete"}));
 rows.push({year:2026,label:"2026*",value:stable.length?stable.reduce((s,c)=>s+pair(c,field).y,0):null,quality:"partial-year"});
 return {rows,stableCount:stable.length};
}
function renderAnnual(){
 const data=annualData(),rows=Array.isArray(data)?data:data.rows;
 const max=Math.max(1,...rows.map(x=>valid(x.value)&&x.value>0?x.value:0));
 $("historySubtitle").textContent=state.scope==="market"?
   "Misma cohorte de "+data.stableCount+" canales con 2022–2025 completos. 2026* solo enero–octubre; no es un año completo.":
   "2022–2025: solo anualidades completas disponibles; 2026* solo enero–octubre. No comparar barras como períodos idénticos.";
 $("annualPlot").innerHTML='<div class="bar-chart">'+rows.map(r=>{
 const q=r.quality==="complete"||r.quality==="partial-year"&&valid(r.value);
 const h=q&&r.value>0?Math.max(2,Math.round(r.value/max*100)):0;
 return '<div class="annual '+(r.year===2026?"partial":"")+'"><div class="pillar">'+(q?'<div class="fill" style="height:'+h+'%"></div>':'')+'</div><div class="year-label">'+r.label+'</div><div class="value-label">'+(q?esc(compact(r.value)):'—')+'</div></div>';
 }).join("")+'</div><p class="progress">* 2026 comprende únicamente enero–octubre. Barras históricas: diferencias de contadores del año completo. Los valores negativos o ausentes no se presentan como volumen positivo.</p>';
}
function renderMovers(){
 const m=state.metric;
 if(state.scope==="creator"){
   const c=byId.get(state.id),q=pair(c,m);
   $("movementTitle").textContent="Meses que marcan la diferencia";
   $("movementSubtitle").textContent="Cambios de 2026 respecto al mismo mes de 2025";
   if(!q.valid){$("movers").innerHTML='<div class="empty">No hay diez meses comparables.</div>';return;}
   const monthsRank=Array.from({length:10},(_,i)=>({month:months[i],change:q.b[i]-q.a[i],old:q.a[i],now:q.b[i]})).sort((a,b)=>b.change-a.change);
   $("movers").innerHTML='<div class="tablewrap"><table class="rank-table" style="min-width:0"><thead><tr><th>Mes</th><th class="num">2025</th><th class="num">2026</th><th class="num">Δ</th></tr></thead><tbody>'+monthsRank.map(v=>'<tr><td>'+v.month+'</td><td class="num">'+fmt(v.old)+'</td><td class="num">'+fmt(v.now)+'</td><td class="num '+(v.change<0?"negative":"positive")+'">'+fmt(v.change,true)+'</td></tr>').join("")+'</tbody></table></div>';
   return;
 }
 $("movementTitle").textContent="Señales de crecimiento y retroceso";
 $("movementSubtitle").textContent="Mayores variaciones relativas con 2025 positivo; no equivalen a causalidad";
 const sorted=creators.map(c=>({c,p:pair(c,m)})).filter(x=>x.p.valid&&x.p.rate!==null).sort((a,b)=>b.p.rate-a.p.rate);
 const top=sorted.slice(0,4),bottom=sorted.slice(-4).reverse();
 $("movers").innerHTML='<div class="tablewrap"><table class="rank-table" style="min-width:0"><thead><tr><th>Mayor crecimiento</th><th class="num">Δ</th></tr></thead><tbody>'+
 top.map(x=>'<tr><td>'+esc(x.c.name)+'</td><td class="num '+(x.p.rate<0?"negative":"positive")+'">'+pct(x.p.rate)+'</td></tr>').join("")+
 '</tbody></table><table class="rank-table" style="min-width:0;margin-top:15px"><thead><tr><th>Mayor retroceso</th><th class="num">Δ</th></tr></thead><tbody>'+
 bottom.map(x=>'<tr><td>'+esc(x.c.name)+'</td><td class="num '+(x.p.rate<0?"negative":"positive")+'">'+pct(x.p.rate)+'</td></tr>').join("")+
 '</tbody></table></div>';
}
function ranking(){
 const field=state.metric;
 const rows=creators.map(c=>({c,p:pair(c,field)}));
 const mode=state.sort;
 rows.sort((a,b)=>{
  if(a.p.valid!==b.p.valid)return a.p.valid?-1:1;
  if(mode==="name")return a.c.name.localeCompare(b.c.name,"es");
  const key=mode==="views2026"?"y":mode==="growth"?"rate":"diff";
  const x=valid(a.p[key])?a.p[key]:-Infinity,z=valid(b.p[key])?b.p[key]:-Infinity;
  return z-x||a.c.name.localeCompare(b.c.name,"es");
 });
 $("tableCount").textContent=rows.filter(x=>x.p.valid).length+" de "+rows.length+" con los diez meses";
 $("rankingRows").innerHTML=rows.map(({c,p})=>{
  const link='<a href="?scope=creator&creator='+encodeURIComponent(c.id)+'&metric='+state.metric+'" data-id="'+esc(c.id)+'">'+esc(c.name)+'</a>';
  const note=!p.valid?'Cobertura insuficiente':p.hasCorrections?'Revisión de contador':'Comparable';
  return '<tr><td>'+link+'</td><td class="num">'+(p.valid?fmt(p.x):"—")+'</td><td class="num">'+(p.valid?fmt(p.y):"—")+'</td>'+
  '<td class="num '+(p.valid?(p.diff<0?"negative":"positive"):"")+'">'+(p.valid?fmt(p.diff,true):"—")+'</td>'+
  '<td class="num '+(p.rate!==null?(p.rate<0?"negative":"positive"):"")+'">'+pct(p.rate)+'</td><td class="'+(p.valid?"":"quality")+'">'+note+'</td></tr>';
 }).join("");
}
function render(){
 const one=state.scope==="creator";
 $("creatorBox").classList.toggle("hidden",!one);
 for(const btn of $("scope").querySelectorAll("button"))btn.setAttribute("aria-pressed",String(btn.dataset.scope===state.scope));
 $("creator").value=state.id;$("metric").value=state.metric;$("sort").value=state.sort;
 const p=active();renderKPIs(p);lineChart(p);renderAnnual();renderMovers();ranking();
 const u=new URL(window.location.href);u.searchParams.set("scope",state.scope);u.searchParams.set("metric",state.metric);if(one)u.searchParams.set("creator",state.id);else u.searchParams.delete("creator");
 window.history.replaceState(null,"",u.href);
}
function init(){
 const params=new URLSearchParams(window.location.search);
 state.id=byId.has(params.get("creator"))?params.get("creator"):(creators.find(c=>c.name==="Reydama")??creators[0])?.id;
 if(params.get("scope")==="creator")state.scope="creator";
 if(["views","subs","uploads"].includes(params.get("metric")))state.metric=params.get("metric");
 const selector=$("creator");
 for(const c of creators){const opt=document.createElement("option");opt.value=c.id;opt.textContent=c.name;selector.append(opt);}
 $("scope").addEventListener("click",e=>{const button=e.target.closest("button[data-scope]");if(!button)return;state.scope=button.dataset.scope;render();});
 selector.addEventListener("change",e=>{state.id=e.target.value;state.scope="creator";render();});
 $("metric").addEventListener("change",e=>{state.metric=e.target.value;render();});
 $("sort").addEventListener("change",e=>{state.sort=e.target.value;render();});
 render();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();