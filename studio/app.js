/* Divis Studio: public daily evidence + local annotations, private reads in memory only. */
(()=>{
"use strict";
const D=typeof STUDIO_DATA==="undefined"?null:STUDIO_DATA;if(!D)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const num=x=>typeof x==="number"&&Number.isFinite(x);
const fmt=x=>num(x)?new Intl.NumberFormat("es-ES",{maximumFractionDigits:2}).format(x):"—";
const delta=x=>num(x)?(x>0?"+":"")+fmt(x):"—";
const median=a=>{const z=a.filter(num).sort((x,y)=>x-y);return z.length?(z[Math.floor((z.length-1)/2)]+z[Math.ceil((z.length-1)/2)])/2:null};
const safeUrl=u=>typeof u==="string"&&/^https:\/\/(?:www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}|www\.instagram\.com\/reel\/[A-Za-z0-9_-]{5,32}\/)$/.test(u);
const link=(u,label)=>safeUrl(u)?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':esc(label);
const stat=(label,value,detail)=>'<div class="card"><small>'+esc(label)+'</small><span class="stat">'+esc(value)+'</span><small>'+esc(detail)+'</small></div>';
const empty=s=>'<div class="empty">'+esc(s)+'</div>';
const all=[...(D.youtube?.videos||[]),...(D.instagram?.videos||[])];
const byKey=new Map(all.map(v=>[v.platform+":"+v.id,v]));
const STORE="divis-studio-public-post-labels-v1";
function validateLabels(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};
 const out={};
 for(const [k,v] of Object.entries(raw).slice(0,2000)){
  if(!/^(youtube:[A-Za-z0-9_-]{11}|instagram:[A-Za-z0-9_-]{5,32}|tiktok:[0-9]{5,30})$/.test(k)||!v||typeof v!=="object")continue;
  out[k]={edition:["studio","other"].includes(v.edition)?v.edition:"unknown",
    group:typeof v.group==="string"?v.group.trim().slice(0,100):""};
 }
 return out;
}
let labels={};try{labels=validateLabels(JSON.parse(localStorage.getItem(STORE)||"{}"));}catch{}
function save(){try{localStorage.setItem(STORE,JSON.stringify(labels));$("labelStatus").textContent="Etiquetas guardadas en este navegador."}catch{$("labelStatus").textContent="No se pudieron guardar localmente; exporta una copia."}}
const key=v=>v.platform+":"+v.id;
const label=v=>labels[key(v)]||{edition:"unknown",group:""};
const modeNames={brief:"Breve",long:"Largo",live:"Directo",reel:"Reel",unknown:"Sin formato"};
$("overview").innerHTML=[
 stat("YouTube · suscriptores",fmt(D.community.youtube.followers),"Δ 7 días "+delta(D.community.youtube.followers7)),
 stat("YouTube · vistas ganadas 7d",fmt(D.community.youtube.views7),D.community.youtube.asOf||"Sin captura"),
 stat("Instagram · seguidores",fmt(D.community.instagram.followers),"Δ 7 días "+delta(D.community.instagram.followers7)),
 stat("Publicaciones observadas",fmt(D.youtube.currentCount+D.instagram.currentCount),"YouTube "+fmt(D.youtube.currentCount)+" · Instagram "+fmt(D.instagram.currentCount))
].join("");
function plot(rows){
 const data=rows.filter(r=>num(r.followers));
 if(data.length<2)return empty("Faltan capturas comparables.");
 const lo=Math.min(...data.map(x=>x.followers)),hi=Math.max(...data.map(x=>x.followers));
 const points=data.map((x,i)=>(18+i*564/(data.length-1))+","+(138-(x.followers-lo)*115/Math.max(hi-lo,1))).join(" ");
 return '<svg viewBox="0 0 600 150" class="chart" role="img" aria-label="Evolución de seguidores"><path d="M18 138 H582" fill="none" stroke="#456171"/><polyline points="'+points+'" fill="none" stroke="#73daca" stroke-width="3" stroke-linejoin="round"/></svg><div class="small">'+esc(data[0].date)+" · "+fmt(lo)+"–"+fmt(hi)+" · "+esc(data.at(-1).date)+'</div>';
}
$("community").innerHTML=["youtube","instagram"].map(p=>{
 const c=D.community[p];return '<div class="card"><h3>'+ (p==="youtube"?"YouTube":"Instagram")+'</h3><div class="metric">'+fmt(c.followers)+'</div>'+plot(c.history||[])+'</div>';
}).join("");
function selectedRows(){
 const p=$("platform").value, f=$("format").value, pro=$("production").value, order=$("order").value,term=$("search").value.trim().toLowerCase();
 return all.filter(v=>v.platform===p&&(f==="all"||v.kind===f)&&(pro==="all"||label(v).edition===pro)&&(!term||(v.title+" "+v.id+" "+label(v).group).toLowerCase().includes(term)))
 .sort((a,b)=>order==="recent"?b.published.localeCompare(a.published)||(b.views-a.views):
  (order==="views"?b.views-a.views:order==="delta"?(b.delta1??-1)-(a.delta1??-1):(b.milestones["3"].ratio??-1)-(a.milestones["3"].ratio??-1))||b.published.localeCompare(a.published));
}
function milestone(m){return fmt(m.views)+(num(m.ratio)?'<br><strong>'+fmt(m.ratio)+'×</strong><br><small>'+fmt(m.peers)+' refs.</small>':m.date?'<br><small>'+fmt(m.peers)+' refs.</small>':"");}
function renderRows(){
 const p=$("platform").value,summary=D[p],rows=selectedRows();
 $("coverage").textContent=rows.length+" publicaciones · corte "+(summary.asOf||"—")+" · puntos exactos disponibles 1d / 3d / 7d: "+[1,3,7].map(d=>fmt(summary.milestoneCoverage[String(d)])).join(" / ");
 $("rows").innerHTML=rows.map(v=>{
  const k=key(v),l=label(v);
  return '<tr><td><div class="video">'+(v.platform==="youtube"?'<img alt="" loading="lazy" src="https://i.ytimg.com/vi/'+esc(v.id)+'/mqdefault.jpg">':"")+
  '<div>'+link(v.url,v.title||v.id)+'<div class="small">'+esc(v.published)+" · "+esc(modeNames[v.kind]||v.kind)+(v.current?"":" · última lectura "+esc(v.asOf))+'</div><button type="button" data-detail="'+esc(k)+'">Evolución</button></div></div></td>'+
  '<td>'+fmt(v.views)+'</td><td>'+delta(v.delta1)+'</td>'+
  [1,3,7].map(d=>'<td>'+milestone(v.milestones[String(d)])+'</td>').join("")+
  '<td>'+fmt(v.likes)+" / "+fmt(v.comments)+'</td><td><select data-label="'+esc(k)+'" aria-label="Producción '+esc(v.id)+'">'+
  [["unknown","Sin etiquetar"],["studio","Divis Studio"],["other","Otra edición"]].map(([value,name])=>'<option value="'+value+'"'+(value===l.edition?" selected":"")+'>'+name+'</option>').join("")+
  '</select></td><td><input data-group="'+esc(k)+'" aria-label="Grupo para '+esc(v.id)+'" placeholder="Ej. Carlsen-01" maxlength="100" value="'+esc(l.group)+'"></td></tr>';
 }).join("")||'<tr><td colspan="9">No hay publicaciones para estos filtros.</td></tr>';
}
$("dailySignals").innerHTML=["youtube","instagram"].map(p=>{
 const rows=all.filter(v=>v.platform===p&&v.current&&num(v.delta1)&&v.delta1>0).sort((a,b)=>b.delta1-a.delta1).slice(0,5);
 return '<div class="card"><h3>'+esc(p)+'</h3>'+(rows.length?rows.map(v=>'<div class="item">'+link(v.url,v.title||v.id)+'<div class="small">'+esc(v.published)+' · '+delta(v.delta1)+' vistas desde ayer</div></div>').join(""):empty("Sin incrementos diarios observados comparables."))+'</div>';
}).join("");
$("formatStats").innerHTML=[["youtube","brief"],["youtube","long"],["youtube","live"],["instagram","reel"]].map(([p,k])=>{
 const rows=all.filter(v=>v.platform===p&&v.kind===k&&v.current);
 const ages=rows.map(v=>v.milestones["3"].views).filter(num);
 return stat(p+" · "+modeNames[k],ages.length>=5?fmt(median(ages)):"—",rows.length+" publicaciones · "+ages.length+" capturas 3d");
}).join("");
function compare(){
 const groups=[];
 for(const [platform,kind] of [["youtube","brief"],["youtube","long"],["instagram","reel"]]){
  const xs=all.filter(v=>v.platform===platform&&v.kind===kind);
  const studio=xs.filter(v=>label(v).edition==="studio").map(v=>v.milestones["3"].views).filter(num);
  const other=xs.filter(v=>label(v).edition==="other").map(v=>v.milestones["3"].views).filter(num);
  groups.push('<div class="card"><h3>'+esc(platform+" · "+modeNames[kind])+'</h3><div class="metric">'+fmt(studio.length)+" / "+fmt(other.length)+'</div><small>Divis Studio / otra edición con captura 3d</small><p>Medianas: '+fmt(median(studio))+" / "+fmt(median(other))+'</p><small>'+ (studio.length>=5&&other.length>=5?"Comparación descriptiva; no demuestra causalidad.":"Muestra insuficiente para interpretar diferencias.")+'</small></div>');
 }
 $("productionStats").innerHTML=groups.join("");
 const themeGroups=new Map();
 for(const v of all.filter(x=>x.platform==="youtube"&&x.kind==="brief"&&num(x.milestones["3"].views))){
  if(!themeGroups.has(v.topicHint))themeGroups.set(v.topicHint,[]);
  themeGroups.get(v.topicHint).push(v.milestones["3"].views);
 }
 $("themes").innerHTML=[...themeGroups].sort((a,b)=>b[1].length-a[1].length).map(([name,xs])=>stat(name.replaceAll("_"," "),xs.length>=5?fmt(median(xs)):"—",xs.length+" vídeos a edad 3d · mínimo 5")).join("")||empty("Todavía no hay suficientes capturas a tres días.");
 const paired=new Map();
 for(const v of all){const g=label(v).group;if(!g)continue;if(!paired.has(g))paired.set(g,[]);paired.get(g).push(v)}
 $("pairs").innerHTML=[...paired].filter(([,xs])=>new Set(xs.map(v=>v.platform)).size>=2).map(([g,xs])=>'<article class="item"><h3>'+esc(g)+'</h3>'+
 xs.map(v=>'<div>'+esc(v.platform)+" · "+link(v.url,v.title||v.id)+" · 1d: "+fmt(v.milestones["1"].views)+" · 3d: "+fmt(v.milestones["3"].views)+" · 7d: "+fmt(v.milestones["7"].views)+'</div>').join("")+'</article>').join("")||empty("Asigna un mismo grupo a publicaciones de dos plataformas para compararlas.");
}
$("rows").addEventListener("change",e=>{
 const k=e.target.dataset.label||e.target.dataset.group;
 if(!k||!byKey.has(k))return;
 const current={...label(byKey.get(k))};
 if(e.target.dataset.label)current.edition=e.target.value;
 else current.group=e.target.value.trim().slice(0,100);
 labels[k]=current;save();compare();
 if($("production").value!=="all")renderRows();
});
$("rows").addEventListener("click",e=>{
 const v=byKey.get(e.target.dataset.detail);if(!v)return;
 const panel=$("selectedVideo");panel.hidden=false;
 panel.innerHTML='<h3>'+link(v.url,v.title||v.id)+'</h3><p class="small">Contadores acumulados observados (sin interpolación)</p>'+v.observations.map(o=>'<div class="item">'+esc(o.date)+" · edad "+fmt(o.age)+"d · <strong>"+fmt(o.views)+" vistas</strong></div>").join("");
 panel.scrollIntoView({block:"nearest"});
});
for(const id of ["platform","format","production","order"])$(id).addEventListener("change",()=>{if(id==="platform")$("format").value="all";renderRows()});
$("search").addEventListener("input",renderRows);
renderRows();compare();
function download(name,body,type){
 const url=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("exportLabels").onclick=()=>download("divis-studio-labels.json",JSON.stringify(labels,null,2),"application/json");
$("importLabels").onchange=async e=>{try{const f=e.target.files[0];if(!f||f.size>1000000)throw Error("Archivo demasiado grande.");labels={...labels,...validateLabels(JSON.parse(await f.text()))};save();renderRows();compare()}catch{$("labelStatus").textContent="No se pudo importar la copia de etiquetas."}e.target.value=""};
$("clearLabels").onclick=()=>{if(confirm("¿Borrar las etiquetas de este navegador?")){labels={};save();renderRows();compare()}};
$("csv").onclick=()=>{
 const q=x=>{let s=String(x??"");if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const cols=["platform","id","title","published","as_of","format","views","gained_day","views_d1","views_d3","views_d7","ratio_d3","edition","group"];
 const rows=selectedRows().map(v=>[v.platform,v.id,v.title,v.published,v.asOf,v.kind,v.views,v.delta1,v.milestones["1"].views,v.milestones["3"].views,v.milestones["7"].views,v.milestones["3"].ratio,label(v).edition,label(v).group]);
 download("divis-studio-public.csv",'\ufeff'+[cols,...rows].map(r=>r.map(q).join(",")).join("\n"),"text/csv;charset=utf-8");
};
$("ideas").innerHTML=(D.opportunities||[]).map(o=>'<article class="item"><h3>'+esc(o.name)+'</h3><p>Señales comparables: mercado inglés '+fmt(o.otherQualified)+" · español "+fmt(o.localQualified)+'</p>'+o.sources.map(s=>'<div>'+link(s.url,s.title)+" · "+fmt(s.ratio)+'×</div>').join("")+'</article>').join("")||empty("No hay oportunidades entre mercados que cumplan los criterios actuales.");
let privateRequest=0;
$("privateLoad").onclick=async()=>{
 const ticket=++privateRequest;$("privateLoad").disabled=true;$("privateStatus").textContent="Consultando las rutas protegidas…";$("privateOutput").hidden=true;$("privateOutput").replaceChildren();
 const read=async path=>{const r=await fetch(path,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}});if(!r.ok)throw Error(r.status===401?"Sesión de administrador necesaria":"HTTP "+r.status);return r.json()};
 const result=await Promise.allSettled([read("/api/meta/insights"),read("/api/tiktok/analytics")]);
 if(ticket!==privateRequest)return;
 const sections=[];
 if(result[0].status==="fulfilled"){
  const latest=result[0].value.snapshots?.[0];
  if(latest){sections.push('<section><h3>Instagram privado · '+esc(latest.date)+'</h3><div class="grid">'+Object.entries(latest.metrics||{}).map(([k,v])=>stat(k.replaceAll("_"," "),fmt(v?.values?.at(-1)?.value),v?.status||"Sin datos")).join("")+'</div><div class="table"><table><thead><tr><th>Fecha</th><th>Formato</th><th>Guardados</th><th>Compartidos</th><th>Vistas</th></tr></thead><tbody>'+ (latest.media||[]).slice(0,30).map(p=>'<tr>'+[p.date,p.mediaType,fmt(p.saved),fmt(p.shares),fmt(p.views)].map(x=>'<td>'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div></section>');}
  else sections.push(empty("Meta: no hay capturas privadas disponibles."));
 }else sections.push(empty("Meta: "+result[0].reason.message));
 if(result[1].status==="fulfilled"&&result[1].value.connected){
  const t=result[1].value;
  sections.push('<section><h3>TikTok privado · '+esc(t.date||t.capturedAt||"")+'</h3><div class="grid">'+stat("Seguidores",fmt(t.profile?.followers),"Captura autorizada")+stat("Vídeos",fmt(t.videoCount),"Inventario observado")+stat("Mediana de vistas",fmt(t.medianViews),"Contadores acumulados")+stat("Días archivados",fmt(t.historyDays),"Histórico privado")+'</div><div class="table"><table><thead><tr><th>Vídeo</th><th>Vistas</th><th>Δ7d</th><th>Δ30d</th></tr></thead><tbody>'+(t.recent30||[]).slice(0,50).map(v=>'<tr><td>'+esc(v.title||"Vídeo")+'</td><td>'+fmt(v.views)+'</td><td>'+delta(v.gained?.["7"])+'</td><td>'+delta(v.gained?.["30"])+'</td></tr>').join("")+'</tbody></table></div></section>');
 }else sections.push(empty("TikTok: "+(result[1].status==="rejected"?result[1].reason.message:"sin capturas autorizadas.")));
 $("privateOutput").innerHTML=sections.join("");$("privateOutput").hidden=false;$("privateStatus").textContent="Lectura finalizada. Los datos no se guardan en esta página.";$("privateLoad").disabled=false;
};
$("privateClear").onclick=()=>{privateRequest++;$("privateOutput").replaceChildren();$("privateOutput").hidden=true;$("privateLoad").disabled=false;$("privateStatus").textContent="Datos privados ocultos."};
$("source").textContent=D.method+" · "+D.studioLabels;
})();