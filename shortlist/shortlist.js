(()=>{
"use strict";
const D=SHORTLIST_DATA, $=id=>document.getElementById(id), roster=[...D.creators].sort((a,b)=>a.name.localeCompare(b.name,"es")), map=new Map(roster.map(c=>[c.id,c]));
const valid=n=>typeof n==="number"&&Number.isFinite(n), fmt=n=>valid(n)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:0}).format(n):"—", pct=n=>valid(n)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:1,signDisplay:"exceptZero"}).format(n)+" %":"—";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const total=(c,year)=>{const months=c.yoy?.[year===2025?"months2025":"months2026"];return Array.isArray(months)&&months.length===12&&months.every(m=>valid(m.views))?months.reduce((a,b)=>a+b.views,0):null;};
const value=(c,k)=>{if(k==="yoy"){const before=total(c,2025),after=total(c,2026);return valid(before)&&before>0&&valid(after)?(after/before-1)*100:null;}const n=c[k];return valid(n)&&(k==="v30"||k==="subs30"?n>=0:true)?n:null;};
const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
const percentile=(a,v)=>{if(a.length<5||!valid(v))return null;return 100*(a.filter(x=>x<v).length+a.filter(x=>x===v).length/2)/a.length;};
const market=roster.filter(c=>!c.benchmark&&c.id!=="UC3Pi-wg_YPjnd3RSEDQ2V8w"&&valid(c.subs)&&c.subs>0);
const sized=[...market].sort((a,b)=>a.subs-b.subs||a.id.localeCompare(b.id));
const tiers=new Map(sized.map((c,i)=>[c.id,Math.min(2,Math.floor(i*3/sized.length))]));
const sampleFor=c=>{if($("scope").value!=="size"||!tiers.has(c.id))return market;return market.filter(x=>tiers.get(x.id)===tiers.get(c.id));};
const qs=new URLSearchParams(location.search), allowed=String(qs.get("ids")||"").split(",").filter(id=>map.has(id));
let selected=[...new Set(allowed)].slice(0,5);if(selected.length===0)selected=[];
function putOptions(el,arr){el.innerHTML=arr.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join("");}
function filters(){
 const cats=[...new Set(roster.map(c=>c.category).filter(Boolean))].sort(),styles=[...new Set(roster.map(c=>c.style).filter(Boolean))].sort();
 $("category").innerHTML='<option value="">Todos los perfiles</option>'+cats.map(s=>'<option>'+esc(s)+'</option>').join("");
 $("style").innerHTML='<option value="">Todos los formatos</option>'+styles.map(s=>'<option>'+esc(s)+'</option>').join("");
}
function renderChoices(){
 const q=$("search").value.trim().toLocaleLowerCase("es"),category=$("category").value,style=$("style").value;
 const shown=roster.filter(c=>(!category||c.category===category)&&(!style||c.style===style)&&(!q||c.name.toLocaleLowerCase("es").includes(q))&&!selected.includes(c.id));
 const keep=$("candidate").value;
 $("candidate").innerHTML=shown.length?shown.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join(""):'<option value="">Sin resultados</option>';
 if(shown.some(c=>c.id===keep))$("candidate").value=keep;
 $("add").disabled=!shown.length||selected.length>=5;
 $("filterStatus").textContent=shown.length+" candidatos disponibles · "+(selected.length>=5?"Límite de 5 alcanzado":"elige uno para añadir");
}
function syncUrl(){const p=new URLSearchParams(location.search);if(selected.length)p.set("ids",selected.join(","));else p.delete("ids");history.replaceState(null,"",location.pathname+(p.toString()?"?"+p.toString():"")+location.hash);}
function render(){
 $("count").textContent=selected.length+"/5 · mínimo 3 para exportar";
 $("chips").innerHTML=selected.map(id=>{const c=map.get(id);return '<span class="pill">'+esc(c.name)+' <button type="button" data-remove="'+esc(id)+'" class="no-print" aria-label="Quitar '+esc(c.name)+'">×</button></span>';}).join("");
 $("selectionMessage").textContent=selected.length<3?"Añade al menos "+(3-selected.length)+" candidato(s) más para preparar una shortlist.":"Cesta lista para evaluar; las cifras no sustituyen las comprobaciones comerciales.";
 $("pdf").disabled=selected.length<3;$("share").disabled=selected.length<3;
 const metric=$("metric").value;
 const ordered=selected.map(id=>map.get(id)).sort((a,b)=>(value(b,metric)??-Infinity)-(value(a,metric)??-Infinity)||a.name.localeCompare(b.name));
 $("rows").innerHTML=ordered.map(c=>{
 const refs=sampleFor(c),values=refs.map(x=>value(x,"v30")).filter(valid),p=percentile(values,value(c,"v30")),m=median(values);
 return '<tr><td><strong>'+esc(c.name)+'</strong><small>'+esc(c.category||"Sin clasificar")+' · '+esc(c.style||"Formato desconocido")+'</small></td>'+
 '<td class="num">'+fmt(value(c,"v30"))+'</td><td class="num">'+fmt(value(c,"subs30"))+'</td><td class="num">'+pct(value(c,"yoy"))+'</td><td class="num">'+fmt(value(c,"subs"))+'</td>'+
 '<td>'+(p===null?"—":'<strong>P'+Math.round(p)+'</strong><div class="bar" role="img" aria-label="Percentil '+Math.round(p)+'"><span style="width:'+Math.max(0,Math.min(100,p))+'%"></span></div>')+
 '<small>Mediana '+fmt(m)+' · n='+values.length+' · '+($("scope").value==="size"&&tiers.has(c.id)?"cohorte de tamaño":"mercado")+'</small></td></tr>';
 }).join("");
 const best=ordered.filter(c=>valid(value(c,"v30"))).sort((a,b)=>value(b,"v30")-value(a,"v30"))[0];
 const growing=ordered.filter(c=>valid(value(c,"yoy"))).sort((a,b)=>value(b,"yoy")-value(a,"yoy"))[0];
 $("summary").innerHTML=selected.length<3?'<p class="muted">Selecciona de 3 a 5 creadores para generar el resumen.</p>':
 '<p><strong>Campaña:</strong> '+esc($("campaign").value.trim()||"Sin título")+' · <strong>Canales:</strong> '+selected.length+'</p>'+
 '<p>'+(best?"Mayor alcance en el corte de 30 días: <strong>"+esc(best.name)+"</strong> ("+fmt(value(best,"v30"))+" vistas ganadas).":"No hay muestras de vistas 30d completas.")+'</p>'+
 '<p>'+(growing?"Mayor variación interanual válida: <strong>"+esc(growing.name)+"</strong> ("+pct(value(growing,"yoy"))+").":"No hay base interanual comparable suficiente.")+'</p>'+
 '<p class="muted">No equivale a una recomendación automática: comprobar audiencia, presupuesto, disponibilidad, derechos y adecuación editorial.</p>';
 $("printNotes").textContent=$("notes").value.trim()?"Evaluación humana: "+$("notes").value.trim():"";
 $("cutoff").textContent="Fuente de la comparativa: "+D.source+" · corte crecimiento: "+(D.growthAsOf||"sin fecha")+" · meses interanuales: enero–diciembre (2025 y 2026) · datos incompletos marcados —.";
 $("method").textContent="Metodología: las vistas 30d y los nuevos suscriptores proceden del corte vidIQ fechado; no son cifras en tiempo real. YoY = (vistas ene–dic 2026 / vistas ene–dic 2025 − 1) × 100; base 2025 debe ser positiva y las doce mensualidades completas. P = percentil empírico con empates por rango medio, n≥5; mediana por métrica con datos válidos. Mercado: "+market.length+" creadores independientes; se excluye referencia corporativa. Tamaño similar: terciles del mercado por suscriptores. Perfiles: categorización editorial del directorio, no certificación de audiencia. Suscriptores públicos redondeados. No se comparan cifras entre plataformas ni se fabrican scores. Fechas y fuentes han de revisarse antes de contratar.";
 renderChoices();
 renderDeep();
}
$("chips").addEventListener("click",e=>{const btn=e.target.closest("button[data-remove]");if(!btn)return;selected=selected.filter(id=>id!==btn.dataset.remove);syncUrl();render();});
$("add").addEventListener("click",()=>{const id=$("candidate").value;if(map.has(id)&&!selected.includes(id)&&selected.length<5){selected.push(id);syncUrl();render();}});
for(const id of ["category","style","search"])$(id).addEventListener(id==="search"?"input":"change",renderChoices);
for(const id of ["metric","scope","campaign"])$(id).addEventListener(id==="campaign"?"input":"change",render);
$("notes").addEventListener("input",render);
$("pdf").addEventListener("click",()=>{if(selected.length>=3)window.print();});
$("share").addEventListener("click",async()=>{if(selected.length<3)return;const u=new URL(location.href);u.searchParams.set("ids",selected.join(","));try{await navigator.clipboard.writeText(u.href);$("share").textContent="Enlace copiado";}catch{$("share").textContent="Copia la URL del navegador";}});

/* 2.1: visually contextualized comparison from the same dated vidIQ inventory. */
const goalText={
 event:["Promocionar evento","El alcance reciente, la regularidad y la capacidad de movilizar una audiencia son criterios de evaluación; confirmar disponibilidad y calendario."],
 course:["Promocionar cursos","Examinar especialmente los vídeos largos educativos y el encaje temático; los formatos no prueban conversiones."],
 brand:["Campaña de marca","Comparar estabilidad, mezcla de formatos y alcance; validar derechos, público y seguridad de marca."],
 growth:["Captar nuevos usuarios","Examinar el crecimiento de suscriptores y el rendimiento reciente; las visualizaciones no equivalen a altas o conversiones."]
};
let activeView="shortlist", chartMode="absolute";
const palette=["#53d7c0","#83a9ff","#e8b771","#d9a2e8","#ee958f"];
const avatar=c=>{try{const u=new URL(c.avatarUrl);if(u.protocol==="https:"&&["ggpht.com","googleusercontent.com","ytimg.com"].some(d=>u.hostname===d||u.hostname.endsWith("."+d)))return '<img src="'+esc(u.href)+'" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">';}catch{}return esc(c.name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase());};
function card(c){
 const refs=sampleFor(c),nums=refs.map(x=>value(x,"v30")).filter(valid),percent=percentile(nums,value(c,"v30"));
 return '<article class="candidate-card"><div class="card-top"><div class="face">'+avatar(c)+'</div><div><h3>'+esc(c.name)+'</h3><small>'+esc(c.category||"No clasificado")+' · '+esc(c.style||"Sin formato")+'</small></div></div>'+
 '<div class="stat-pair"><div><small>Vistas ganadas · 30d</small><b>'+fmt(value(c,"v30"))+'</b></div><div><small>Suscriptores · 30d</small><b>'+fmt(value(c,"subs30"))+'</b></div>'+
 '<div><small>YoY ene–dic</small><b>'+pct(value(c,"yoy"))+'</b></div><div><small>Percentil vistas 30d</small><b class="percentage">'+(percent===null?"—":"P"+Math.round(percent))+'</b></div></div>'+
 '<div class="card-meta">Referencia: mediana '+fmt(median(nums))+' · n='+nums.length+( $("scope").value==="size"&&tiers.has(c.id)?" · cohorte por tamaño":" · mercado")+'</div>'+
 (c.url?'<div class="card-meta"><a href="'+esc(c.url)+'" target="_blank" rel="noopener noreferrer">Canal de YouTube ↗</a></div>':"")+'</article>';
}
function historySeries(c){
 const a=c.yoy?.months2026;
 return Array.isArray(a)&&a.length===12&&a.every(x=>valid(x.views))?a.map(x=>x.views):null;
}
function drawHistory(){
 const series=selected.map(id=>map.get(id)).map((c,i)=>({c,color:palette[i],values:historySeries(c)}));
 const ready=series.filter(x=>x.values&&(! (chartMode==="indexed")||x.values[0]>0));
 const missing=series.filter(x=>!ready.includes(x)).map(x=>x.c.name);
 $("chartLegend").innerHTML=series.map(x=>'<span style="color:'+x.color+'">●</span> '+esc(x.c.name)).join(" · ");
 $("historyNote").textContent=(chartMode==="indexed"?"Índice base 100 en enero de 2026 por canal; solo canales con enero positivo.":"Vistas ganadas cada mes; la escala es absoluta.")+(missing.length?" Sin curva comparable para: "+missing.join(", ")+".":"")+" Misma fuente: vidIQ, enero–diciembre 2026.";
 if(!ready.length){$("historyChart").innerHTML='<div class="empty">Selecciona canales con doce mensualidades completas para ver el histórico.</div>';return;}
 const lines=ready.map(x=>({...x,plot:chartMode==="indexed"?x.values.map(v=>v/x.values[0]*100):x.values}));
 const all=lines.flatMap(x=>x.plot),lo=Math.min(0,...all),hi=Math.max(1,...all),range=hi-lo||1;
 const w=920,h=320,l=79,r=24,t=26,b=45,X=i=>l+(w-l-r)*i/11,Y=v=>t+(h-t-b)*(hi-v)/range;
 const text=v=>chartMode==="indexed"?v.toFixed(0):fmt(Math.round(v));
 const guides=[0,.25,.5,.75,1].map(q=>{const y=t+q*(h-t-b);return '<line class="gridline" x1="'+l+'" x2="'+(w-r)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(l-9)+'" y="'+(y+4)+'" text-anchor="end">'+esc(text(hi-q*range))+'</text>';}).join("");
 const labels=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"].map((v,i)=>'<text x="'+X(i)+'" y="'+(h-17)+'" text-anchor="middle">'+v+'</text>').join("");
 const paths=lines.map(x=>{const path=x.plot.map((v,i)=>(i?"L":"M")+X(i).toFixed(2)+","+Y(v).toFixed(2)).join(" ");return '<path d="'+path+'" fill="none" stroke="'+x.color+'" stroke-width="3"/>'+x.plot.map((v,i)=>'<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="4" fill="'+x.color+'"><title>'+esc(x.c.name+" · "+["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"][i]+": "+text(v))+'</title></circle>').join("");}).join("");
 $("historyChart").innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Evolución mensual comparada de los canales seleccionados">'+guides+labels+paths+'</svg>';
}
function formatBlock(c){
 const f=c.formatFresh,parts=[["Shorts","short"],["Vídeos largos","long"],["Directos","live"]];
 return '<article class="format-card"><h3>'+esc(c.name)+'</h3>'+parts.map(([label,key])=>{
  const d=f?.[key],n=d?.uploads,v=d?.views,partial=d?.partial;
  const per=valid(v)&&valid(n)&&n>0&&!partial?v/n:null;
  return '<div class="format-row"><span>'+label+'<br><small>'+ (partial?"Muestra parcial":"Publicados: "+fmt(n)) +'</small></span><strong>'+fmt(v)+' vistas acumuladas<br><small>Media/pieza: '+fmt(per)+'</small></strong></div>';
 }).join("")+'<p class="foot">Corte: '+esc(f?.capturedAt||"no disponible")+' · desde '+esc(f?.windowStart||"sin fecha")+'</p></article>';
}
function renderDeep(){
 const creators=selected.map(id=>map.get(id));
 $("quickCards").innerHTML=creators.length?creators.map(card).join(""):'<div class="empty">Añade candidatos para ver sus fichas.</div>';
 $("reportCards").innerHTML=creators.length>=3?creators.map(card).join(""):'<div class="empty">Selecciona al menos tres canales.</div>';
 $("formatCards").innerHTML=creators.length?creators.map(formatBlock).join(""):'<div class="empty">Añade candidatos para comparar formatos.</div>';
 $("formatNote").textContent="vidIQ · inventario de publicaciones recientes; cada vista es acumulada desde la publicación, no ganada en la ventana. La media por pieza se oculta ante muestras parciales o sin publicaciones. Una media no es la mediana y no permite medir espectadores únicos.";
 const goal=goalText[$("goal").value]||goalText.event;
 $("reportTitle").textContent=$("campaign").value.trim()||"Campaña sin título";
 $("reportGoal").textContent=goal[0]+": "+goal[1];
 $("reportMeta").textContent=""+creators.length+" candidatos · "+(D.growthAsOf||"sin corte")+" · fuente vidIQ · revisión comercial pendiente";
 const metrics=[["Alcance reciente","v30",fmt],["Crecimiento interanual","yoy",pct],["Comunidad","subs",fmt]];
 $("reportStats").innerHTML=metrics.map(([label,key,formatter])=>{
 const vals=creators.map(c=>({c,v:value(c,key)})).filter(x=>valid(x.v)).sort((a,b)=>b.v-a.v);
 return '<div><small>'+label+'</small><h3 style="margin:6px 0">'+(vals.length?esc(vals[0].c.name):"Sin cobertura")+'</h3><strong>'+ (vals.length?formatter(vals[0].v):"—")+'</strong><p class="foot">Mayor valor observado; no implica mejor elección.</p></div>';
 }).join("");
 $("reportInsights").innerHTML=creators.length>=3?'<p>La cesta cubre '+creators.length+' perfiles. Contrastar alcance reciente y evolución histórica antes de asignar presupuesto. No hay datos suficientes para inferir conversiones o afinidad de audiencia.</p>':'<p>Faltan candidatos para una comparación de campaña.</p>';
 const budget=Number($("budget").value);
 $("reportNotes").textContent=($("notes").value.trim()||"Pendiente: confirmar afinidad, audiencia, tarifas, disponibilidad, entregables y derechos de uso.")+( $("budget").value!==""&&valid(budget)&&budget>=0?"\nPresupuesto total introducido manualmente: "+fmt(budget)+" € (no atribuido a candidatos).":"");
 drawHistory();
}
function setView(v){
 if(!["shortlist","comparison","report"].includes(v))return;
 activeView=v;
 for(const id of ["shortlist","comparison","report"]){
  $(id+"View").hidden=id!==v;
  const b=document.querySelector('[data-view="'+id+'"]');b.setAttribute("aria-selected",String(v===id));
 }
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
document.querySelectorAll("[data-chart]").forEach(b=>b.addEventListener("click",()=>{
 chartMode=b.dataset.chart;
 document.querySelectorAll("[data-chart]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.chart===chartMode)));
 drawHistory();
}));
$("goal").addEventListener("change",render);
$("budget").addEventListener("input",render);

filters();render();
})();