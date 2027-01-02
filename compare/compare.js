(()=>{
"use strict";
const D=COMPARE_DATA;
const $=id=>document.getElementById(id);
const names=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const NF=new Intl.NumberFormat("es-ES",{maximumFractionDigits:0});
const valid=x=>typeof x==="number"&&Number.isFinite(x);
const f=x=>valid(x)?NF.format(x):"—";
const compact=x=>!valid(x)?"—":Math.abs(x)>=1e9?(x/1e9).toLocaleString("es-ES",{maximumFractionDigits:2})+" mil M":Math.abs(x)>=1e6?(x/1e6).toLocaleString("es-ES",{maximumFractionDigits:2})+" M":Math.abs(x)>=1e3?(x/1e3).toLocaleString("es-ES",{maximumFractionDigits:1})+" mil":f(x);
const pct=x=>valid(x)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:1,signDisplay:"exceptZero"}).format(x)+" %":"—";
const signed=x=>valid(x)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:0,signDisplay:"exceptZero"}).format(x):"—";
const esc=x=>String(x??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const short=x=>String(x??"").trim().split(/\s+/).map(s=>s[0]).slice(0,2).join("").toUpperCase();
const avatarUrl=x=>{
 if(typeof x!=="string")return null;
 try{
  const parsed=new URL(x);
  const host=parsed.hostname.toLowerCase();
  return parsed.protocol==="https:"&&["ggpht.com","googleusercontent.com","ytimg.com"].some(root=>host===root||host.endsWith("."+root))?parsed.href:null;
 }catch{return null;}
};
const avatarHtml=c=>{
 const url=avatarUrl(c.avatarUrl);
 return '<div class="avatar">'+
 '<span class="avatar-fallback" aria-hidden="true">'+esc(short(c.name))+'</span>'+
 (url?'<img class="avatar-image" src="'+esc(url)+'" alt="Avatar oficial de '+esc(c.name)+' en YouTube" referrerpolicy="no-referrer" decoding="async" loading="eager">':'')+
 '</div>';
};
const avatarError=e=>{
 if(e.target?.classList?.contains("avatar-image"))e.target.remove();
};

const items=[...D.creators].sort((a,b)=>a.name.localeCompare(b.name,"es"));
const byId=new Map(items.map(c=>[c.id,c]));
const state={a:null,b:null,period:"yoy",benchmark:"market"};
const safePct=(a,b)=>valid(a)&&valid(b)&&b>0?(a/b-1)*100:null;
function history(c){return c?.yoy||{}}
function total(c,field,year){
 const h=history(c),series=year===2025?h.months2025:h.months2026;
 if(!Array.isArray(series)||series.length!==12||!series.every(x=>valid(x[field])))return null;
 return series.reduce((s,x)=>s+x[field],0);
}
function ratio(a,b){if(!valid(a)||!valid(b))return [0,0];const m=Math.max(Math.abs(a),Math.abs(b),1);return [100*Math.max(a,0)/m,100*Math.max(b,0)/m];}
function addStat(a,b,label,hint,kind="num"){
 const [pa,pb]=ratio(a,b);
 const show=kind==="pct"?pct:kind==="compact"?compact:f;
 return '<div class="kpi"><div class="kpi-label">'+esc(label)+'</div>'+
 '<div class="comparison"><div class="value-row"><span class="namechip" id="aName">'+esc(state.a.name)+'</span><span class="number">'+esc(show(a))+'</span></div><div class="meter"><div class="fill" style="width:'+pa+'%"></div></div>'+
 '<div class="value-row"><span class="namechip">'+esc(state.b.name)+'</span><span class="number">'+esc(show(b))+'</span></div><div class="meter"><div class="fill blue" style="width:'+pb+'%"></div></div></div>'+
 '<div class="sub">'+esc(hint)+(valid(a)&&valid(b)&&a!==b?' · '+esc(a>b?state.a.name:state.b.name)+' lidera':"")+'</div></div>';
}
/* Empirical percentiles: active creator market, corporate channel separate.
   Size cohorts are equal-count subscriber terciles; never calculate synthetic scores. */
const referenceCreators=items.filter(c=>c.benchmark!==true&&c.id!=="UC3Pi-wg_YPjnd3RSEDQ2V8w"&&valid(c.subs)&&c.subs>0);
const subscriberOrder=[...referenceCreators].sort((a,b)=>a.subs-b.subs||a.id.localeCompare(b.id));
const tierById=new Map(subscriberOrder.map((c,i)=>[c.id,Math.min(2,Math.floor(3*i/subscriberOrder.length))]));
const tierNames=["Pequeños","Medianos","Grandes"];
const benchmarkMetrics=[
 {key:"views30",label:"Vistas ganadas · 30 días",format:compact},
 {key:"growth",label:"Variación interanual · ene–dic",format:pct},
 {key:"subs30",label:"Suscriptores ganados · 30 días",format:f}
];
function benchmarkMetricValue(c,key){
 if(key==="views30")return valid(c.v30)&&c.v30>=0?c.v30:null;
 if(key==="growth")return safePct(total(c,"views",2026),total(c,"views",2025));
 if(key==="subs30")return valid(c.subs30)&&c.subs30>=0?c.subs30:null;
 return null;
}
function referenceFor(c){
 if(state.benchmark!=="size")return {creators:referenceCreators,label:"Mercado general",tier:null};
 const tier=tierById.get(c.id);
 if(tier===undefined)return {creators:referenceCreators,label:"Referencia corporativa · mercado general",tier:null};
 return {creators:referenceCreators.filter(x=>tierById.get(x.id)===tier),label:"Tamaño similar · "+tierNames[tier].toLowerCase(),tier};
}
function empiricalPercentile(sorted,value){
 const n=sorted.length;
 if(!n||!valid(value))return null;
 const below=sorted.filter(v=>v<value).length,equal=sorted.filter(v=>v===value).length;
 return 100*(below+equal/2)/n;
}
function benchmarkCard(c,which){
 const group=referenceFor(c),metrics=benchmarkMetrics.map(metric=>{
  const value=benchmarkMetricValue(c,metric.key);
  const sample=group.creators.map(x=>benchmarkMetricValue(x,metric.key)).filter(valid).sort((a,b)=>a-b);
  const median=sample.length?(sample.length%2?sample[(sample.length-1)/2]:(sample[sample.length/2-1]+sample[sample.length/2])/2):null;
  const percentile=sample.length>=5?empiricalPercentile(sample,value):null;
  const label=percentile===null?'—':"P"+Math.round(percentile);
  const bar=percentile===null?0:Math.min(100,Math.max(0,percentile));
  return '<div class="bench-metric"><div class="bench-metric-top"><span class="bench-metric-title">'+esc(metric.label)+'</span><span class="bench-percentile">'+label+'</span></div>'+
   (percentile!==null?'<div class="bench-track" role="img" aria-label="Percentil '+Math.round(percentile)+' de '+sample.length+' canales"><span class="bench-bar" style="width:'+bar+'%"></span></div>':'<p class="bench-missing">Sin muestra o base comparable suficiente</p>')+
   '<div class="bench-metric-foot">'+esc(metric.format(value))+' · mediana '+esc(metric.format(median))+' · n='+sample.length+'</div></div>';
 });
 return '<div class="bench-card '+(which==="b"?"b":"")+'"><div class="bench-card-head"><span class="bench-name">'+esc(c.name)+'</span><span class="bench-cohort">'+esc(group.label)+' · '+group.creators.length+' canales</span></div>'+metrics.join("")+'</div>';
}
function renderBenchmark(){
 const container=$("benchmarkCards");if(!container)return;
 for(const btn of $("benchmarkScope").querySelectorAll("button[data-bench]"))btn.setAttribute("aria-pressed",String(btn.dataset.bench===state.benchmark));
 container.innerHTML=benchmarkCard(state.a,"a")+benchmarkCard(state.b,"b");
 $("benchmarkSubtitle").textContent=state.benchmark==="market"?"Percentiles y mediana entre creadores independientes del directorio (Chess.com ES aparte).":"Cada canal frente a su tercil de tamaño según suscriptores, calculado sobre el directorio.";
 $("benchmarkNote").textContent="P = posición percentil empírica (empates con rango medio); la marca central indica P50. n se calcula por métrica y excluye datos incompletos o bases interanuales no positivas; mínimo n=5 para mostrar percentiles. "+(state.benchmark==="size"?"Cada creador puede pertenecer a una cohorte distinta; los percentiles no comparan alcance absoluto.":"El benchmark excluye Chess.com ES como referencia corporativa.")+" Los suscriptores públicos son aproximados; no es una puntuación global de calidad.";
}
function profile(c,which){
 const h=history(c);
 const current=state.period==="30"?c.v30:total(c,"views",2026);
 const headline=state.period==="30"?"Vistas ganadas · últimos 30 días":"Vistas ganadas · enero–diciembre 2026";
 const trend=safePct(total(c,"views",2026),total(c,"views",2025));
 const info=valid(trend)?'YoY de vistas: '+pct(trend):'Sin base YoY completa';
 const txt=c.category||"YouTube";
 return '<div class="topline">'+avatarHtml(c)+'<div><div class="name">'+esc(c.name)+'</div><div class="tagline">'+esc(txt)+'</div></div></div>'+
 '<div class="metric">'+esc(headline)+'</div><div class="big">'+esc(compact(current))+'</div><div class="micro">'+esc(info)+'</div>'+
 (c.url?'<a class="profileLink" href="'+esc(c.url)+'" target="_blank" rel="noopener noreferrer">Ver canal de YouTube ↗</a>':"");
}
function cardData(){
 const a=state.a,b=state.b;
 const y25a=total(a,"views",2025),y25b=total(b,"views",2025),y26a=total(a,"views",2026),y26b=total(b,"views",2026);
 if(state.period==="30")return [
  [a.v30,b.v30,"Visualizaciones · 30 días","Corte vidIQ · misma ventana","compact"],
  [a.subs30,b.subs30,"Suscriptores · 30 días","Contador público redondeado"],
  [a.subs,b.subs,"Suscriptores actuales","Tamaño de la comunidad","compact"],
  [safePct(y26a,y25a),safePct(y26b,y25b),"Crecimiento interanual","Enero–diciembre 2026 vs 2025","pct"]
 ];
 if(state.period==="current")return [
  [y26a,y26b,"Visualizaciones · ene–dic 2026","Doce meses completos","compact"],
  [total(a,"subs",2026),total(b,"subs",2026),"Suscriptores · ene–dic 2026","Cambio del contador público"],
  [total(a,"uploads",2026),total(b,"uploads",2026),"Publicaciones netas · 2026","Cambios del inventario"],
  [a.subs,b.subs,"Suscriptores actuales","Contador público","compact"]
 ];
 return [
  [y25a,y25b,"Vistas · ene–dic 2025","Mismo período del calendario","compact"],
  [y26a,y26b,"Vistas · ene–dic 2026","Mismo período del calendario","compact"],
  [safePct(y26a,y25a),safePct(y26b,y25b),"Variación interanual de vistas","No se calcula con base 2025 ≤ 0","pct"],
  [a.subs,b.subs,"Tamaño actual · suscriptores","Contadores públicos","compact"]
 ];
}
function plotChart(){
 const a=state.a,b=state.b;
 const seriesA=history(a).months2026??[],seriesB=history(b).months2026??[];
 // A and B always use the same calendar months and the same unit.
 const arrA=seriesA.map(x=>x.views),arrB=seriesB.map(x=>x.views);
 $("plotTitle").textContent="Evolución mensual · "+a.name+" vs "+b.name;
 $("plotSub").textContent="Vistas ganadas en cada mes de enero a diciembre de 2026";
 $("plotNote").textContent=state.period==="30"?"Los valores de la curva son mensuales, no la suma de los últimos 30 días.":"Los doce meses son idénticos para ambos creadores. Los valores negativos pueden reflejar revisiones del contador.";
 if(arrA.length!==12||arrB.length!==12||![...arrA,...arrB].every(valid)){
  $("plot").innerHTML='<div class="empty">La serie mensual de alguno de los dos canales está incompleta. No se interpolan valores.</div>';return;
 }
 const w=720,h=315,pl=73,pr=21,pt=25,pb=49;
 const low=Math.min(0,...arrA,...arrB),high=Math.max(1,...arrA,...arrB),span=high-low||1;
 const X=i=>pl+(w-pl-pr)*i/11,Y=v=>pt+(h-pt-pb)*(high-v)/span;
 const lines=[0,.25,.5,.75,1].map(t=>{const y=pt+t*(h-pt-pb),v=high-t*span;return '<line class="gridline" x1="'+pl+'" x2="'+(w-pr)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-8)+'" y="'+(y+4)+'" text-anchor="end" class="axis">'+esc(compact(v))+'</text>'}).join("");
 const path=values=>values.map((v,i)=>(i?"L":"M")+X(i).toFixed(2)+","+Y(v).toFixed(2)).join(" ");
 const dots=(data,cls,creator)=>data.map((v,i)=>'<circle class="'+cls+'" cx="'+X(i)+'" cy="'+Y(v)+'" r="4.8"><title>'+esc(creator.name+" · "+names[i]+": "+f(v)+" vistas")+'</title></circle>').join("");
 const labels=names.map((m,i)=>'<text x="'+X(i)+'" y="'+(h-17)+'" text-anchor="middle" class="axis">'+m+'</text>').join("");
 $("plot").innerHTML='<svg role="img" aria-label="Evolución de visualizaciones de dos creadores en 2026" viewBox="0 0 '+w+" "+h+'">'+lines+
 '<line x1="'+pl+'" x2="'+(w-pr)+'" y1="'+Y(0)+'" y2="'+Y(0)+'" stroke="#557080" stroke-width="1"/>'+
 '<path d="'+path(arrA)+'" class="a-line"/><path d="'+path(arrB)+'" class="b-line"/>'+dots(arrA,"a-dot",a)+dots(arrB,"b-dot",b)+labels+"</svg>";
}
function insights(){
 const a=state.a,b=state.b;
 const viewsA=total(a,"views",2026),viewsB=total(b,"views",2026);
 const growthA=safePct(viewsA,total(a,"views",2025)),growthB=safePct(viewsB,total(b,"views",2025));
 const recentA=a.v30,recentB=b.v30;
 const messages=[];
 function push(title,body,cls=""){messages.push('<div class="insight '+cls+'"><div class="title">'+esc(title)+'</div><p>'+esc(body)+'</p></div>');}
 if(valid(viewsA)&&valid(viewsB)){
 const leader=viewsA===viewsB?"Ambos":viewsA>viewsB?a.name:b.name;
 push("Mayor alcance en 2026",leader==="Ambos"?"Ambos registran las mismas vistas entre enero y diciembre.":leader+" registra más vistas durante enero–diciembre ("+compact(Math.max(viewsA,viewsB))+" frente a "+compact(Math.min(viewsA,viewsB))+").");
 }else push("Alcance comparable no disponible","Faltan meses para al menos un canal; se omite cualquier ganador.");
 if(valid(growthA)&&valid(growthB)){
 const leader=growthA===growthB?"Ninguno":growthA>growthB?a.name:b.name;
 push("Momentum interanual",leader==="Ninguno"?"La evolución porcentual interanual es equivalente.":leader+" muestra el mayor cambio relativo de 2025 a 2026: "+pct(Math.max(growthA,growthB))+" frente a "+pct(Math.min(growthA,growthB))+".","blue");
 }else push("Crecimiento interanual","Uno o ambos creadores carecen de una base 2025 positiva y completa; no se calcula una ventaja.");
 if(valid(recentA)&&valid(recentB)){
 const leader=recentA===recentB?"Empate":recentA>recentB?a.name:b.name;
 push("Tracción reciente",leader==="Empate"?"Ambos obtienen el mismo volumen en la ventana reciente.":leader+" lidera las vistas ganadas en los últimos 30 días ("+compact(Math.max(recentA,recentB))+" frente a "+compact(Math.min(recentA,recentB))+").");
 }
 push("Para una decisión de Partnerships","Prioriza el alcance cuando importe la distribución inmediata; considera también crecimiento, formato, coste y adecuación editorial antes de elegir partner.","blue");
 $("insights").innerHTML=messages.join("");
}
function formats(){
 $("formatSub").textContent="Vídeos publicados entre 10 oct y 9 nov 2026; vistas acumuladas en la fecha de captura";
 $("formats").innerHTML=[state.a,state.b].map((c,i)=>{
 const fresh=c.formatFresh;
 if(!fresh)return '<article class="analysis-card"><h3>'+esc(c.name)+'</h3><p>Sin muestra verificable de formatos recientes.</p></article>';
 const list=[["Vídeos largos",fresh.long],["Shorts",fresh.short],["Directos",fresh.live]];
 return '<article class="analysis-card"><h3><span style="color:'+(i?"var(--blue)":"var(--teal)")+'">●</span> '+esc(c.name)+'</h3>'+
 '<p>'+esc(c.style||"Formato no clasificado")+'</p>'+
 list.map(([label,data])=>'<p><span class="strong">'+esc(label)+': '+(data?f(data.uploads):"—")+'</span> · '+(data?compact(data.views):"—")+' vistas de la muestra'+(data?.partial?' (inventario parcial)':'')+'</p>').join("")+
 '</article>';
 }).join("");
}
function positioning(){
 const a=state.a,b=state.b,ys=[a,b].map(c=>safePct(total(c,"views",2026),total(c,"views",2025))),xs=[a,b].map(c=>c.subs);
 if(!ys.every(valid)||!xs.every(v=>valid(v)&&v>0)){
 $("positioning").innerHTML='<div class="empty">Sin datos comparables de crecimiento o tamaño para situar ambos canales. No se infieren posiciones.</div>';return;
 }
 // Shared logarithmic X scale, relative padding for legibility. No industry benchmarks or invented thresholds.
 const logs=xs.map(x=>Math.log10(x)),min=Math.min(...logs)-.25,max=Math.max(...logs)+.25;
 const lo=Math.min(0,...ys)-Math.max(7,Math.abs(ys[1]-ys[0])*.2),hi=Math.max(0,...ys)+Math.max(7,Math.abs(ys[1]-ys[0])*.2);
 const x=v=>78+480*(Math.log10(v)-min)/(max-min),y=v=>31+205*(hi-v)/(hi-lo);
 const labels=[a,b].map((c,i)=>'<circle cx="'+x(c.subs)+'" cy="'+y(ys[i])+'" r="9" fill="'+(i?"#83a9ff":"#53d7c0")+'" stroke="#0b1724" stroke-width="3"><title>'+esc(c.name)+": "+f(c.subs)+" subs · "+pct(ys[i])+' YoY</title></circle>'+
 '<text x="'+x(c.subs)+'" y="'+(y(ys[i])+(i?26:-15))+'" text-anchor="middle" fill="'+(i?"#b3c9ff":"#a5f5e6")+'" font-size="12" font-weight="800">'+esc(c.name)+'</text>').join("");
 $("positioning").innerHTML='<svg viewBox="0 0 640 287" role="img" aria-label="Tamaño de audiencia frente a cambio interanual en vistas" style="width:100%;height:auto">'+
 '<line x1="78" x2="562" y1="236" y2="236" stroke="#506b7a"/><line x1="78" x2="78" y1="24" y2="236" stroke="#506b7a"/>'+
 '<line x1="78" x2="562" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#355361" stroke-dasharray="5 4"/>'+
 '<text x="318" y="276" text-anchor="middle" fill="#a9bcca" font-size="11">Tamaño · suscriptores (escala log)</text>'+
 '<text x="4" y="17" fill="#a9bcca" font-size="11">YoY vistas</text><text x="70" y="'+(y(0)+4)+'" text-anchor="end" fill="#a9bcca" font-size="10">0 %</text>'+
 labels+'</svg><p class="note">Posición relativa entre estos dos canales, no percentiles del mercado. Eje X logarítmico; eje Y: variación enero–diciembre 2026 frente a 2025.</p>';
}
function table(){
 const a=state.a,b=state.b;
 const row=(label,x,y,unit="n")=>'<tr><td>'+esc(label)+'</td><td class="num">'+esc(unit==="p"?pct(x):f(x))+'</td><td class="num">'+esc(unit==="p"?pct(y):f(y))+'</td></tr>';
 const av=total(a,"views",2026),bv=total(b,"views",2026),oa=total(a,"views",2025),ob=total(b,"views",2025);
 const arr=[
 ["Suscriptores actuales",a.subs,b.subs],
 ["Vistas enero–diciembre 2025",oa,ob],
 ["Vistas enero–diciembre 2026",av,bv],
 ["Crecimiento vistas YoY",safePct(av,oa),safePct(bv,ob),"p"],
 ["Vistas ganadas en 30 días",a.v30,b.v30],
 ["Suscriptores ganados en 30 días",a.subs30,b.subs30],
 ["Publicaciones netas ene–dic 2026",total(a,"uploads",2026),total(b,"uploads",2026)],
 ["Suscriptores netos ene–dic 2026",total(a,"subs",2026),total(b,"subs",2026)]
 ];
 $("detailRows").innerHTML=arr.map(x=>row(...x)).join("");
 $("thA").textContent=a.name;$("thB").textContent=b.name;
}
function render(){
 if(state.a.id===state.b.id){state.b=items.find(c=>c.id!==state.a.id)||state.a;}
 $("creatorA").value=state.a.id;$("creatorB").value=state.b.id;
 for(const btn of $("period").querySelectorAll("button"))btn.setAttribute("aria-pressed",String(btn.dataset.period===state.period));
 $("profileA").innerHTML=profile(state.a,"a");$("profileB").innerHTML=profile(state.b,"b");
 $("kpis").innerHTML=cardData().map(x=>addStat(...x)).join("");
 renderBenchmark();
 $("legendA").textContent=state.a.name;$("legendB").textContent=state.b.name;
 plotChart();insights();formats();positioning();table();
 $("cutoff").textContent="vidIQ · histórico 2026 hasta "+(D.through||"fecha no disponible");
 $("method").innerHTML='<strong>Fuentes y límites.</strong> YouTube: vidIQ, histórico mensual 2025–2026 y snapshots de los últimos 30 días. Los meses de 2025 se calculan entre cierres mensuales; 2026 se toma del histórico ya guardado. Noviembre es parcial y no se incluye en las comparaciones anuales. Los contadores pueden revisarse por borrados, cambios de visibilidad o correcciones; una vista no es una persona única. Las cifras recientes y las de formatos pueden tener fechas de corte distintas. Los 30 días son una ventana reciente y no deben confundirse con las reproducciones acumuladas de los vídeos publicados en el mismo período. Los suscriptores públicos pueden estar redondeados; los cambios de publicaciones son netos. No hay score subjetivo de ganador ni se inventan datos de Instagram, TikTok o Twitch. <a href="/reports.html">Abrir Executive Intelligence Reports</a>.';
 const u=new URL(window.location.href);u.searchParams.set("a",state.a.id);u.searchParams.set("b",state.b.id);u.searchParams.set("period",state.period);u.searchParams.set("bench",state.benchmark);
 window.history.replaceState(null,"",u.href);
}
function init(){
 const params=new URLSearchParams(window.location.search);
 const defaultA=items.find(c=>c.name==="Reydama")||items[0];
 const defaultB=items.find(c=>c.name==="Pepe Cuenca")||items.find(c=>c.id!==defaultA?.id);
 state.a=byId.get(params.get("a"))||defaultA;
 state.b=byId.get(params.get("b"))||defaultB;
 if(["yoy","current","30"].includes(params.get("period")))state.period=params.get("period");
 if(["market","size"].includes(params.get("bench")))state.benchmark=params.get("bench");
 if(!state.a||!state.b){$("kpis").textContent="No hay suficientes canales para comparar.";return;}
 for(const id of ["creatorA","creatorB"]){
 for(const c of items){const option=document.createElement("option");option.value=c.id;option.textContent=c.name;$(id).append(option);}
 }
 $("profileA").addEventListener("error",avatarError,true);
 $("profileB").addEventListener("error",avatarError,true);
 $("creatorA").addEventListener("change",x=>{state.a=byId.get(x.target.value);render();});
 $("creatorB").addEventListener("change",x=>{state.b=byId.get(x.target.value);render();});
 $("swap").addEventListener("click",()=>{[state.a,state.b]=[state.b,state.a];render();});
 $("benchmarkScope").addEventListener("click",event=>{const btn=event.target.closest("button[data-bench]");if(!btn)return;state.benchmark=btn.dataset.bench;render();});
 $("period").addEventListener("click",e=>{const btn=e.target.closest("button[data-period]");if(!btn)return;state.period=btn.dataset.period;render();});
 $("export").addEventListener("click",()=>window.print());
 render();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();