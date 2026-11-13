(()=>{
"use strict";
const D=SHORTLIST_DATA, $=id=>document.getElementById(id), roster=[...D.creators].sort((a,b)=>a.name.localeCompare(b.name,"es")), map=new Map(roster.map(c=>[c.id,c]));
const valid=n=>typeof n==="number"&&Number.isFinite(n), fmt=n=>valid(n)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:0}).format(n):"—", pct=n=>valid(n)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:1,signDisplay:"exceptZero"}).format(n)+" %":"—";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const total=(c,year)=>{const months=c.yoy?.[year===2025?"months2025":"months2026"];return Array.isArray(months)&&months.length===10&&months.every(m=>valid(m.views))?months.reduce((a,b)=>a+b.views,0):null;};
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
 $("cutoff").textContent="Fuente de la comparativa: "+D.source+" · corte crecimiento: "+(D.growthAsOf||"sin fecha")+" · meses interanuales: enero–octubre (2025 y 2026) · datos incompletos marcados —.";
 $("method").textContent="Metodología: las vistas 30d y los nuevos suscriptores proceden del corte vidIQ fechado; no son cifras en tiempo real. YoY = (vistas ene–oct 2026 / vistas ene–oct 2025 − 1) × 100; base 2025 debe ser positiva y las diez mensualidades completas. P = percentil empírico con empates por rango medio, n≥5; mediana por métrica con datos válidos. Mercado: "+market.length+" creadores independientes; se excluye referencia corporativa. Tamaño similar: terciles del mercado por suscriptores. Perfiles: categorización editorial del directorio, no certificación de audiencia. Suscriptores públicos redondeados. No se comparan cifras entre plataformas ni se fabrican scores. Fechas y fuentes han de revisarse antes de contratar.";
 renderChoices();
}
$("chips").addEventListener("click",e=>{const btn=e.target.closest("button[data-remove]");if(!btn)return;selected=selected.filter(id=>id!==btn.dataset.remove);syncUrl();render();});
$("add").addEventListener("click",()=>{const id=$("candidate").value;if(map.has(id)&&!selected.includes(id)&&selected.length<5){selected.push(id);syncUrl();render();}});
for(const id of ["category","style","search"])$(id).addEventListener(id==="search"?"input":"change",renderChoices);
for(const id of ["metric","scope","campaign"])$(id).addEventListener(id==="campaign"?"input":"change",render);
$("notes").addEventListener("input",render);
$("pdf").addEventListener("click",()=>{if(selected.length>=3)window.print();});
$("share").addEventListener("click",async()=>{if(selected.length<3)return;const u=new URL(location.href);u.searchParams.set("ids",selected.join(","));try{await navigator.clipboard.writeText(u.href);$("share").textContent="Enlace copiado";}catch{$("share").textContent="Copia la URL del navegador";}});
filters();render();
})();