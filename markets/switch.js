/* Chess Creator Intelligence · Market switcher.
 * Market != UI language. Links cannot silently cross into another market.
 * Shared by every ES page and English-market page. No persistent cookies.
 */
(()=>{
"use strict";
const prefix="/markets/en/";
const routes=new Set([
 "index.html","creator-rankings.html","partnerships-radar.html",
 "creator-compare.html","campaign-shortlist.html","reports.html","intelligence.html",
 "youtube-comparison.html","campaign-learning.html","growth-intelligence.html","strategy-lab.html"
]);
const isEnglish=location.pathname.startsWith(prefix);
const localPath=isEnglish?location.pathname.slice(prefix.length):location.pathname.replace(/^\//,"");
const logical=routes.has(localPath)?localPath:(localPath===""?"index.html":"index.html");
const originalQuery=location.search;
function destination(market,page=logical){
 return market==="en"?prefix+(page==="index.html"?"":page):
  (page==="index.html"?"/":"/"+page);
}
// Dynamically-generated anchors (shortlist, radar and reports) retain market
// scope without changing their source scripts or importing external data.
function scopeLinks(){
 if(!isEnglish)return;
 for(const link of document.querySelectorAll("a[href]")){
  const raw=link.getAttribute("href");
  if(!raw||raw.startsWith("#")||raw.startsWith("mailto:")||raw.startsWith("javascript:"))continue;
  let url;
  try{url=new URL(raw,location.href);}catch{continue;}
  if(url.origin!==location.origin)continue;
  const from=url.pathname.replace(/^\//,"");
  if(from.startsWith("markets/en/"))continue;
  const page=from||"index.html";
  if(!routes.has(page))continue;
  const target=destination("en",page)+url.search+url.hash;
  if(link.getAttribute("href")!==target)link.setAttribute("href",target);
 }
}
function addMarketSelector(){
 if(document.getElementById("cciMarketSelect"))return;
 const bar=document.createElement("div");
 bar.id="cciMarketBar";
 bar.style.cssText="position:sticky;top:0;z-index:9999;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;background:#102d37;color:#eaf8fa;border-bottom:1px solid #446c75;padding:9px 12px;font:600 12px/1.45 system-ui,sans-serif;box-shadow:0 3px 10px #06152144";
 const label=document.createElement("label");
 label.setAttribute("for","cciMarketSelect");
 label.textContent=isEnglish?"Market / Mercado":"Mercado / Market";
 const select=document.createElement("select");
 select.id="cciMarketSelect";
 select.setAttribute("aria-label","Choose creator market / Elegir mercado");
 select.style.cssText="padding:7px 11px;border:1px solid #568687;background:#183e46;color:#f0fbfa;border-radius:8px;font:700 12px system-ui;max-width:280px;min-width:160px";
 const es=document.createElement("option");es.value="es";es.textContent="Español · ES";
 const en=document.createElement("option");en.value="en";en.textContent="English · EN (pilot)";
 select.append(es,en);
 select.value=isEnglish?"en":"es";
 select.addEventListener("change",()=>{
  // A selected creator ID belongs to exactly one market. Drop cross-market
  // query parameters instead of loading a mismatched profile or shortlist.
  location.assign(destination(select.value));
 });
 const small=document.createElement("span");small.style.cssText="color:#afcad0;font-size:11px";
 small.textContent=isEnglish?"English creators only · isolated data":"Creadores hispanohablantes · datos independientes";
 bar.append(label,select,small);
 document.body.insertBefore(bar,document.body.firstChild);
}
function init(){
 addMarketSelector();
 scopeLinks();
 if(isEnglish&&typeof MutationObserver!=="undefined"){
  const observer=new MutationObserver(records=>{
   if(records.some(r=>r.addedNodes.length))scopeLinks();
  });
  observer.observe(document.body,{subtree:true,childList:true});
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
else init();
})();
