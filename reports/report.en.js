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

const yoyIndex=new Map((YOUTUBE_YOY?.channels||[]).map(c=>[c.id,c]));
function yoyFor(c){
 const d=yoyIndex.get(c.id),a=d?.months2025||[],b=d?.months2026||[];
 const ok=a.length===12&&b.length===12&&a.every(x=>Number.isFinite(x.views))&&b.every(x=>Number.isFinite(x.views));
 if(!ok)return{complete:false,source:d};
 const x=a.reduce((n,v)=>n+v.views,0),y=b.reduce((n,v)=>n+v.views,0);
 return {complete:true,source:d,x,y,delta:y-x,change:x>0?(y-x)/x*100:null};
}
function yoyCreatorSection(c){
 const q=yoyFor(c),d=q.source;
 if(!q.complete)return section("01C / YOY","Year-over-year · same calendar months",'<div class="empty">This creator lacks ten complete months in both years. Missing observations are never treated as zero or extrapolated into growth.</div><p class="notice"><a href="/youtube-comparison.html?scope=creator&creator='+encodeURIComponent(c.id)+'">Open interactive comparison</a></p>');
 const peaks=d.months2025.map((m,i)=>({i,prev:m.views,next:d.months2026[i].views}));const max=Math.max(1,...peaks.flatMap(x=>[x.prev,x.next]).filter(v=>Number.isFinite(v)&&v>0));
 const bars='<div class="bars" style="gap:10px">'+peaks.map(v=>'<div class="bar-wrap"><div style="display:flex;align-items:end;gap:2px;height:95px;background:#edf4f5;border-radius:4px 4px 0 0;padding:2px"><div title="2025: '+fmt(v.prev)+'" style="width:50%;height:'+(v.prev>0?Math.max(2,100*v.prev/max):0)+'%;background:#5a79b4;border-radius:3px 3px 0 0"></div><div title="2026: '+fmt(v.next)+'" style="width:50%;height:'+(v.next>0?Math.max(2,100*v.next/max):0)+'%;background:#148a79;border-radius:3px 3px 0 0"></div></div><div class="bar-label">'+monthNames[v.i]+'</div></div>').join("")+'</div>';
 const note=q.change!==null?'Change across the same twelve months: '+percent(q.change)+'.':'The 2025 baseline is not positive, so a percentage growth rate cannot be interpreted.';
 return section("01C / YOY","January–December comparison · 2025 vs 2026",
 '<div class="kpis">'+kpi("2025 · ene–dic",fmt(q.x),"Views gained · vidIQ")+kpi("2026 · ene–dic",fmt(q.y),"Views gained · vidIQ")+kpi("YoY",q.change!==null?percent(q.change):"—","Matched calendar periods")+kpi("Δ "+(q.delta>=0?"+":"−"),fmt(Math.abs(q.delta)),"Absolute change")+'</div>'+
 '<div class="analysis">'+esc(note)+'</div><p class="notice">2025 uses recomputed month-end snapshots; 2026 uses the dashboard’s vidIQ month-end history. These are public counter changes, not views of videos published that year.</p>'+
 '<div style="font-size:10px;color:#516271">2025 <span style="display:inline-block;width:9px;height:9px;background:#5a79b4"></span>　2026 <span style="display:inline-block;width:9px;height:9px;background:#148a79"></span></div>'+bars+
 '<p class="notice"><a href="/youtube-comparison.html?scope=creator&creator='+encodeURIComponent(c.id)+'">View full monthly comparison and rankings</a></p>');
}
function yoyMarketSection(){
 const d=YOUTUBE_YOY,valid=(d?.channels||[]).filter(c=>c.comparability==="complete"),total=d?.aggregate;
 const ordered=valid.filter(c=>Number.isFinite(c.viewsYoY)).sort((a,b)=>b.viewsYoY-a.viewsYoY);
 const top=ordered.slice(0,7).map(c=>'<tr><td>'+esc(c.name)+'</td><td class="num">'+fmt(c.views2025)+'</td><td class="num">'+fmt(c.views2026)+'</td><td class="num">'+percent(c.viewsYoY)+'</td></tr>').join("");
 return section("01C / YOY","January–December · 2025 vs 2026",
 '<div class="kpis">'+kpi("Comparable channels",fmt(valid.length)+"/"+fmt(d.rosterCount),"Same cohort across both years")+kpi("2025 · ene–dic",fmt(total.views2025),"Cohort views")+kpi("2026 · ene–dic",fmt(total.views2026),"Cohort views")+kpi("YoY",percent(total.viewsYoY),"Same-cohort aggregate")+'</div>'+
 '<div class="analysis">Matched-month comparison for channels with ten valid months in both years. The six creators without complete series are excluded, not extrapolated.</div>'+
 '<h4>Leading verified year-over-year growth</h4><table><thead><tr><th>Channel</th><th class="num">2025</th><th class="num">2026</th><th class="num">YoY</th></tr></thead><tbody>'+top+'</tbody></table>'+
 '<p class="notice">Negative counter revisions must not be equated to lost audience demand. Percentage rankings require a positive 2025 baseline. <a href="/youtube-comparison.html">Explore all '+d.rosterCount+' channels and interactive charts</a></p>');
}


const historyIndex=new Map((YOUTUBE_MULTIYEAR?.channels||[]).map(c=>[c.id,c]));
const historicStatus=y=>y?.quality==="complete"&&int(y.views)?"complete":y?.quality||"pending_credits";
const historicValue=y=>historicStatus(y)==="complete"?fmt(y.views):"—";
function creatorHistoric(c){
 const history=historyIndex.get(c.id);
 if(!history)return '<div class="empty">No multiyear historical data retrieved.</div>';
 const rows=(history.years||[]).map(y=>row(String(y.year),historicValue(y),historicStatus(y)==="complete"?
  'vidIQ · full year':
  historicStatus(y)==="partial"?'Partial coverage; not comparable':
  historicStatus(y)==="unavailable"?'No historical observations':
  historicStatus(y)==="failed"?'Query rejected (insufficient credits)':
  'Pending (vidIQ credits exhausted)'));
 const y24=history.years.find(x=>x.year===2024),y25=history.years.find(x=>x.year===2025);
 const change=historicStatus(y24)==="complete"&&historicStatus(y25)==="complete"&&y24.views>0?
   (y25.views/y24.views-1)*100:null;
 const years=history.years||[];
 const highest=Math.max(1,...years.filter(y=>historicStatus(y)==="complete"&&y.views>0).map(y=>y.views));
 const annualChart='<div class="bars" aria-label="Annual historical view counts">'+years.map(y=>'<div class="bar-wrap" title="'+esc(String(y.year)+": "+(historicStatus(y)==="complete"?fmt(y.views):"No comparable data"))+'"><div class="bar-base"><div class="bar-fill" style="height:'+(historicStatus(y)==="complete"&&y.views>0?Math.max(2,Math.round(y.views/highest*100)):0)+'%"></div></div><div class="bar-label">'+esc(y.year)+'</div></div>').join("")+'</div>';
 const sectionIntro=change!==null?
  '2025 vs 2024: '+percent(change)+'. Observed public counter change; does not imply causality.':
  'Insufficient consecutive complete years for a reliable year-over-year comparison.';
 return '<div class="analysis">'+esc(sectionIntro)+'</div>'+annualChart+
 table(["Year","Views gained","Coverage"],rows)+
 '<p class="notice">2026 is partial and is not compared with complete years. Revisions and deletions can produce negative deltas. Incomplete years are not treated as zero.</p>';
}
function marketHistoric(){
 const all=(YOUTUBE_MULTIYEAR?.channels||[]).map(c=>({c,y24:c.years?.find(y=>y.year===2024),y25:c.years?.find(y=>y.year===2025)}));
 const ready=all.filter(x=>historicStatus(x.y24)==="complete"&&historicStatus(x.y25)==="complete"&&x.y24.views>0).sort((a,b)=>b.y25.views-a.y25.views);
 const rowItems=ready.slice(0,18).map(x=>'<tr><td>'+esc(x.c.name)+'</td><td class="num">'+fmt(x.y24.views)+'</td><td class="num">'+fmt(x.y25.views)+'</td><td class="num">'+percent((x.y25.views/x.y24.views-1)*100)+'</td></tr>');
 const headers='<table><thead><tr><th>Channel</th><th class="num">2024</th><th class="num">2025</th><th class="num">YoY</th></tr></thead><tbody>'+rowItems.join("")+'</tbody></table>';
 const missing=all.length-ready.length;
 return '<div class="analysis">'+esc(ready.length+' channels have complete, comparable 2024 and 2025 data out of '+all.length+' monitored. '+missing+' are missing at least one valid annual observation.')+'</div>'+
 (ready.length?headers:'<div class="empty">No verified historical year pairs available yet.</div>')+
 '<p class="notice">All '+all.length+' channels have been queried for 2022–2025. Rankings require two complete years and exclude partial or unavailable periods. Missing data are NEVER treated as zero.</p>';
}

function buildCreator(c,p,tiktok){
 const trendYT=ytTrend(c,p);
 const ig=igTrend(c,p);
 const validMonth=int(c.monthOverMonth)&&c.months?.length>1;
 const periodMetric=p==="7"?c.v7:p==="30"?c.v30:c.ytd;
 const periodName=p==="ytd"?"2026 views through data cutoff":"Views gained according to vidIQ · "+labelPeriod(p);
 const periodValue=int(periodMetric)?fmt(periodMetric):"Not available";
 const metricNote=p==="ytd"?"vidIQ historical data · "+(meta.through||"date unavailable"):p==="7"||p==="30"?"vidIQ snapshot · "+(c.growthAsOf||meta.growthAsOf||"date unavailable"):"";
 const recentSubs=p==="7"?c.subs7:p==="30"?c.subs30:c.subsYtd;
 const observed=validMonth?(c.monthOverMonth>=10?"meaningful acceleration":c.monthOverMonth<=-10?"meaningful deceleration":"relatively stable momentum"):"inconclusive monthly movement";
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
 lastSummary=c.name+" | "+labelPeriod(p)+": "+(int(periodMetric)?fmt(periodMetric)+" recorded views (vidIQ)":"views unavailable")+". "+(validMonth?"Month-over-month change: "+percent(c.monthOverMonth)+". ":"")+insight.join(" ");
 const ytKpis='<div class="kpis">'+
   kpi(periodName,periodValue,metricNote)+
   kpi("Current subscribers · vidIQ",fmt(c.subs),"Lifetime counter")+
   kpi("Subscriber change · "+labelPeriod(p),signed(recentSubs),"vidIQ; not necessarily an exact net subscriber gain")+
   kpi("Latest monthly change",trendName,"Complete calendar months; not a forecast")+
 '</div>';
 const monthly=section("01 / AUDIENCE","YouTube performance",ytKpis+'<div class="grid2">'+callout("Trend assessment",validMonth?"The latest monthly comparison shows "+percent(c.monthOverMonth)+". Assess the persistence of this change and posting volume before assigning causes.":"Available data do not support a reliable monthly comparison.")+callout("Lifetime volume",fmt(c.views)+" views and "+fmt(c.videos)+" published videos on record. These are lifetime counts, NOT activity within the selected period.")+'</div><div style="margin-top:19px"><h4>Monthly view series · vidIQ</h4>'+monthlyBars(c)+'</div>');
 let formatHtml='<div class="empty">No verified recent breakdown by content format is available for this channel.</div>';
 if(fmtFresh){
 const typeRows=[["Shorts",fmtFresh.short],["Long-form",fmtFresh.long],["Live streams",fmtFresh.live]].filter(x=>x[1]).map(([name,x])=>row(name,fmt(x.uploads)+" published",fmt(x.views)+" lifetime views"+(x.partial?" · partial sample":"")));
 formatHtml=table(["Format","Uploads","Recent upload performance"],typeRows)+
 '<p class="notice">Videos published between '+esc(fmtFresh.windowStart||"date unavailable")+' and '+esc(fmtFresh.capturedAt||"date unavailable")+'. These are lifetime view counts at the snapshot date, not views gained in the past 30 days.</p>';
 }
 const longHistory=section("01B / HISTORY","Historical performance · 2022–2025",creatorHistoric(c));
 const sources=section("02 / CONTENT","Content format and publishing mix",formatHtml);
 let igCards=ig.rec?'<div class="kpis">'+kpi("Instagram followers",fmt(ig.rec.followers),"Snapshot "+(INSTAGRAM_TRENDS?.capturedAt||"date unavailable"))+kpi("Instagram change · "+labelPeriod(p),p==="ytd"?"Not available":signed(ig.delta),"Only where a valid baseline snapshot exists")+'</div>':'<div class="empty">No Instagram profile is linked through the verified identity mapping. Accounts are never automatically matched by a similar name.</div>';
 if(c.name==="Reydama" && INSTAGRAM_REYDAMA_MANUAL?.status==="provisional_manual"){
   const manual=INSTAGRAM_REYDAMA_MANUAL,m=manual.counts||{};
   const top1Share=int(m.top1ShareApprox)?(m.top1ShareApprox*100).toFixed(1):null;
   const top3Share=int(m.top3ShareApprox)?(m.top3ShareApprox*100).toFixed(1):null;
   igCards+='<div class="analysis"><strong>Manual estimate · Instagram @reydamaoficial · NOT official API data</strong><br>The user identifies these Reels as 2026 uploads. Cumulative view counts were observed in 16 screenshots on 11 Nov 2026. These are NOT views gained during 2026 or in the past 30 days.</div>'+
   '<div class="kpis">'+
   kpi("Reels observed",fmt(m.videos),"16 screenshots · individual Reel IDs not independently verified")+
   kpi("Lifetime views · sample",int(m.totalViewsApprox)?"≈ "+fmt(m.totalViewsApprox):"Not available","Approximate total, not unique audience")+
   kpi("Median views per Reel",fmt(m.medianViews),"Lifetime views per published Reel")+
   kpi("Reels with 10,000+ views",fmt(m.atLeast10000),"Not newly gained views")+
   '</div><div class="grid2">'+
   callout("Observed breakout potential","The five most-viewed Reels recorded approximately "+(m.top5ViewsApprox||[]).map(x=>fmt(x)).join(" · ")+" views. The leading Reel accounts for "+(top1Share||"an unavailable share")+"% and the top three account for "+(top3Share||"an unavailable share")+"% of total sampled views.")+
   callout("Consistency assessment","The median is "+fmt(m.medianViews)+" views, compared with an average of approximately "+fmt(Math.round(m.meanViewsApprox||0))+". The strongest Reels substantially raise the average; the median better reflects typical performance. Without individual publication dates, no change over time can be inferred.")+'</div>'+
   '<p class="notice">Source: manual transcription of 124 user-provided visible counters, with rounded K values. Individual publication dates have not been verified. These figures do not replace Meta Graph API metrics and must not be added to TikTok or YouTube totals.</p>';
   insight.push("The user-provided manual sample of 124 Instagram Reels from 2026 has a median of "+fmt(m.medianViews)+" views and "+fmt(m.atLeast10000)+" posts exceeding 10,000 views. These are cumulative observations, not a growth curve.");
 }
 let tikTokHtml='<div class="empty">TikTok metrics are not attributed without account authorization and an independently verified account match. A creator directory is not equivalent to analytics coverage.</div>';
 if(c.name==="El Divis"){
   if(tiktok?.connected){const deltaTT=p==="7"?tiktok.profileGrowth?.["7"]:p==="30"?tiktok.profileGrowth?.["30"]:null;
     tikTokHtml='<div class="kpis">'+kpi("TikTok followers",fmt(tiktok.profile?.followers),"Official API · @el_divis")+
     kpi("Videos retrieved",fmt(tiktok.videoCount),tiktok.hasMore?"Partial coverage":"Pagination complete")+
     kpi("Median views",fmt(tiktok.medianViews),"Lifetime views per video")+
     kpi("Follower change · "+labelPeriod(p),p==="ytd"?"Not available":signed(deltaTT),"Only with comparable snapshots")+'</div>'+
     '<p class="notice">Source: TikTok Display API, Sandbox, snapshot '+esc(tiktok.date||"date unavailable")+'. This information is fetched using an authorized session and is included only in PDFs you choose to save.</p>';
   } else tikTokHtml='<div class="empty">To include @el_divis TikTok metrics, log in via the TikTok section of the dashboard and regenerate the report.</div>';
 }
 if(c.name==="Reydama" && TIKTOK_REYDAMA_MANUAL?.status==="provisional_manual"){
   const manual=TIKTOK_REYDAMA_MANUAL,m=manual.counts||{},n=m.videos||0;
   const totalShare=int(m.top1ShareApprox)?Math.round(m.top1ShareApprox*1000)/10:null;
   const top3Share=int(m.top3ShareApprox)?Math.round(m.top3ShareApprox*1000)/10:null;
   tikTokHtml='<div class="analysis"><strong>Manual estimate · TikTok @reydamayt · NOT official API data</strong><br>Cumulative view counts were transcribed from seven user-provided screenshots on 11 Nov 2026; they are not views gained during 2025, 2026 or the last 30 days.</div>'+
   '<div class="kpis">'+
     kpi("Videos observed",fmt(n),"Seven screenshots; not a certified complete inventory")+
     kpi("Lifetime views · sample",int(m.totalViewsApprox)?"≈ "+fmt(m.totalViewsApprox):"Not available","Approximate sum of counters; NOT views gained within the period")+
     kpi("Median views",fmt(m.medianViews),"Less skewed than the average by viral outliers")+
     kpi("Videos with at least 10,000 views",fmt(m.above10000),"Based on visible counters")+'</div>'+
   '<div class="grid2">'+
      callout("Concentrated distribution","Excluding the pinned 2020 video, the most-viewed eligible post has approximately "+fmt(m.top5ViewsApprox?.[0])+" views and represents "+(totalShare===null?"an unavailable share":totalShare+" %")+" of the approximate total. The top three contribute "+(top3Share===null?"an unavailable share":top3Share+" %")+". Typical performance is substantially lower than these breakout posts.")+
      callout("2025–2026 scope","A pinned video from 2020, with approximately 1.4 million views, has been explicitly excluded. According to the user, the remaining 119 posts are from 2025–2026. Without individual publication dates, year-by-year results or chronological growth cannot be established.")+'</div>'+
   '<p class="notice">Source: user-provided screenshots and manual transcription of 120 video tiles. After excluding the 2020 post, 119 remain. K/M counts are rounded. This estimate is independent of the official TikTok API and is not included in automated competitive rankings.</p>';
   insight.push("After excluding the pinned 2020 post, the 119 user-identified posts from 2025–2026 have approximately "+fmt(m.totalViewsApprox)+" lifetime views; the median is "+fmt(m.medianViews)+" and the top eligible video reaches approximately "+fmt(m.top5ViewsApprox?.[0])+". This describes an uneven distribution, not year-over-year growth.");
 }
 const channels=section("03 / CROSS-PLATFORM","Coverage and verifiable signals",'<h4>Instagram</h4>'+igCards+'<h4 style="margin-top:18px">TikTok</h4>'+tikTokHtml+'<h4 style="margin-top:18px">Twitch</h4><div class="empty">Twitch identities are not yet normalized to creator profiles in this report. Rather than misattribute streams or viewers, those metrics are omitted.</div>');
 const next=[];
 if(validMonth&&c.monthOverMonth>=10)next.push("Investigate content and formats associated with the surge, and identify repeatable elements before increasing investment.");
 else if(validMonth&&c.monthOverMonth<=-10)next.push("Review publishing cadence and format mix before treating a decline as a structural loss of audience.");
 else next.push("Continue monitoring subsequent snapshots to distinguish an enduring trend from short-term volatility.");
 if(!int(ig.delta))next.push("Expand the Instagram history before presenting follower growth for that platform.");
 if(!int(trendYT))next.push("Validate vidIQ changes against a sufficiently long daily YouTube series.");
 next.push("Design a controlled content experiment with a clear objective, publication date and evaluations after 7 and 30 days.");
 const conclusion=section("04 / EXECUTIVE ASSESSMENT","Conclusions and recommendations",'<div class="analysis">'+esc(insight.join(" "))+'</div><h4>Recommended next steps</h4>'+textBullet(next));
 const caveats=[
 "YouTube: vidIQ historical series, latest date "+(meta.through||"unavailable")+". vidIQ 7/30-day change captured on "+(c.growthAsOf||meta.growthAsOf||"date unavailable")+".",
 "Current YouTube API counters and vidIQ historical figures may have different cutoff dates. They are not added together or presented as a single comparable series.",
 "Instagram: "+(ig.rec?"Meta snapshot "+(INSTAGRAM_TRENDS?.capturedAt||"unavailable")+", handle "+ig.handle:"no verified Meta snapshot")+(c.name==="Reydama"&&INSTAGRAM_REYDAMA_MANUAL?.status==="provisional_manual"?"; a separate manual sample of 124 Reels from 2026 (per the user) with lifetime views observed on 11 Nov 2026; individual dates and Reel IDs have not been verified":"")+". Valid 7/30-day trends require observed baseline snapshots.",
 "Recent upload sample: "+(fmtFresh?.capturedAt||"unavailable")+", with capped coverage by format; lifetime views, not views gained.",
 "TikTok: "+(c.name==="Reydama"&&TIKTOK_REYDAMA_MANUAL?.status==="provisional_manual"?"manual estimate from seven screenshots covering 119 user-identified videos from 2025–2026, excluding a pinned 2020 post (1.4M); dates not verified individually; no official API":c.name==="El Divis"&&tiktok?.connected?"authorized API for @el_divis; tracking started on "+(tiktok.date||"date unavailable"):"not included because reliable coverage is unavailable")+"."
 ];
 return reportHeader(c.name,"Creator Performance & Partnership Assessment",p)+
 '<p class="lead">'+esc(int(periodMetric)?c.name+" recorded "+fmt(periodMetric)+" views over "+labelPeriod(p)+" according to vidIQ, with "+fmt(c.subs)+" lifetime subscribers.":"A creator profile is available, but a verified view-count metric for the selected period is not.")+'</p>'+
 monthly+longHistory+yoyCreatorSection(c)+sources+channels+conclusion+'<p class="notice"><a href="/creator-compare.html?a='+encodeURIComponent(c.id)+'&b='+encodeURIComponent(creators.find(other=>other.id!==c.id&&other.name==="Reydama")?.id||creators.find(other=>other.id!==c.id)?.id||c.id)+'">Compare this creator with another ↗</a></p>'+analystNote()+methodology(caveats)+footer();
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
 lastSummary="Market Intelligence | "+labelPeriod(p)+": "+counts.tracked+" monitored channels, "+counts.valid+" with period view counts available in vidIQ. Leader: "+(leader?leader.name+" ("+fmt(leader[prop])+" views)":"no verifiable data")+". YouTube daily series with a 7-day baseline: "+has7+"/"+creators.length+"; 30-day baseline: "+has30+"/"+creators.length+".";
 const tableRows=top.map((c,i)=>'<tr><td>'+String(i+1)+'</td><td>'+esc(c.name)+'</td><td class="num">'+fmt(c[prop])+'</td><td class="num">'+fmt(c.subs)+'</td><td class="num">'+(int(c.monthOverMonth)?percent(c.monthOverMonth):"—")+'</td></tr>');
 const board='<table><thead><tr><th>#</th><th>Canal</th><th class="num">Views in period</th><th class="num">Lifetime subscribers</th><th class="num">Latest month vs previous month</th></tr></thead><tbody>'+tableRows.join("")+'</tbody></table>';
 const kpis='<div class="kpis">'+kpi("Channels tracked",fmt(counts.tracked),"Source: vidIQ creator universe")+
 kpi("Channels with period views",fmt(counts.valid),"Periods without data are excluded")+
 kpi("Aggregate period views",fmt(total),"Only channels with available metrics; not unique reach")+
 kpi("Period leader",leader?.name||"Not available","Ranked by vidIQ views")+'</div>';
 const growthRows=fast.map(c=>'<tr><td>'+esc(c.name)+'</td><td class="num">'+percent(c.monthOverMonth)+'</td><td>'+esc("Change between complete months; does not establish causality")+'</td></tr>');
 const trendTable=table(["Channel","Latest monthly change","Interpretation"],growthRows);
 const insight=[
   "This ranking uses views recorded by vidIQ over "+labelPeriod(p)+", not lifetime subscribers or lifetime views on recently published videos.",
   "Our daily YouTube tracking allows a 7-day delta for "+has7+" of "+creators.length+" channels and a 30-day delta for "+has30+". These changes will be reported as soon as valid historical baselines are available.",
   "Cross-platform comparison is descriptive only: a YouTube view, an Instagram Reel and a TikTok video are different engagement units and may be measured on different dates."
 ];
 const action=[
 "Prioritize creators with verified monthly momentum, taking audience size, content format and upload frequency into account before allocating budget.",
 "Select 3–5 recent outlier posts and examine whether their topic, hook or format can be replicated.",
 "Wait for valid 7/30-day baselines before publishing proprietary growth rankings; never extrapolate from one snapshot.",
 "Before measuring campaign outcomes, document deliverables, source URLs and publication dates."
 ];
 const instagramProfiles=Object.entries(INSTAGRAM_TRENDS?.profiles||{}).filter(([handle,rec])=>int(rec?.followers)).sort((a,b)=>b[1].followers-a[1].followers);
 const instagramTable=instagramProfiles.length?'<h4 style="margin:18px 0 5px">Instagram · observed audiences (Meta)</h4>'+
 table(["Account","Public followers","Cutoff date"],instagramProfiles.slice(0,8).map(([handle,rec])=>row("@"+handle,fmt(rec.followers),"Meta Graph API · "+(INSTAGRAM_TRENDS.capturedAt||"date unavailable")))):
 '<div class="empty">No verified Instagram snapshots are available.</div>';
 const twitchCount=Array.isArray(TWITCH_OFFICIAL?.streams)?TWITCH_OFFICIAL.streams.length:null;
 const twitchClips=Array.isArray(TWITCH_OFFICIAL?.clips)?TWITCH_OFFICIAL.clips.length:null;
 const twitchBlock=twitchCount===null?'<div class="empty">No Twitch snapshot is available; audience size is not inferred.</div>':
 '<div class="grid2">'+callout("Spanish-language chess live streams",fmt(twitchCount)+" streams found in the point-in-time snapshot on "+(TWITCH_OFFICIAL?.capturedAt||"date unavailable")+". This is not average viewership.")+
 callout("Clips retrieved",fmt(twitchClips)+" clips in the sampled last-30-day window. This is not a comprehensive inventory of Twitch clips.")+'</div>';
 const coverage='<div class="grid2">'+callout("YouTube","View rankings, monthly history, formats and growth estimates come from vidIQ; YouTube's independently captured daily series is reported separately.")+callout("Cross-platform integrity","Instagram, Twitch and TikTok metrics are never added to YouTube views. Each source retains its own metrics and reporting window rather than implying a unified reach measure.")+'</div>'+
 '<div style="margin-top:18px">'+instagramTable+'<h4 style="margin:20px 0 10px">Twitch · Helix snapshots</h4>'+twitchBlock+
 '<h4 style="margin:20px 0 10px">TikTok</h4><div class="empty">Official TikTok API coverage is limited to the authorized @el_divis Sandbox account, so there is no comparable third-party ranking.</div></div>';
 return reportHeader("Creator landscape","Market Landscape · Chess Creators in Spanish",p)+
 '<p class="lead">'+esc(leader?"Over "+labelPeriod(p)+", "+leader.name+" leads the sample by recorded YouTube views, among "+counts.valid+" channels with available data.":"Coverage for the selected period does not yet support the identification of a verifiable leader.")+'</p>'+
 section("01 / LANDSCAPE","Market landscape",kpis+coverage)+
 section("01B / HISTORY","Historical comparison · 2024–2025",marketHistoric())+
 yoyMarketSection()+
 section("02 / LEADERBOARD","Top creators by views",board+'<p class="notice">This ranking includes only channels with available metrics; their audiences may overlap.</p>')+
 section("03 / MOMENTUM","Momentum signals",trendTable+'<div class="analysis">'+esc(insight.join(" "))+'</div>')+
 section("04 / RECOMMENDATIONS","Partnership opportunities",textBullet(action))+
 analystNote()+methodology(["Creator universe: "+creators.length+" channels; vidIQ historical data cutoff "+(meta.through||"date unavailable")+".",
 "The monthly-change column compares fully recorded months and does not necessarily match the chosen reporting horizon.",
 "Instagram: "+(INSTAGRAM_TRENDS?.availableDays??0)+" daily snapshots accumulated through "+(INSTAGRAM_TRENDS?.capturedAt||"date unavailable")+".",
 "YouTube API: "+(YOUTUBE_TRENDS?.availableDays??0)+" daily snapshots through "+(YOUTUBE_TRENDS?.capturedAt||"date unavailable")+".",
 "Authorized TikTok data are excluded from market rankings because third-party coverage is unavailable. Twitch statistics are not combined with YouTube views."])+footer();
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
 $("generate").disabled=true;$("status").textContent="Preparing report from available sources…";
 try{
  if(mode==="creator"&&!c)throw Error("Select a creator.");
  const tiktok=mode==="creator"?await fetchPrivateTikTok(c):null;
  const html=mode==="creator"?buildCreator(c,p,tiktok):buildMarket(p);
  $("report").innerHTML=html;
  $("status").textContent="Report generated. Review the findings, then use Save as PDF / Print.";
 }catch(err){$("report").textContent="Report generation failed: "+err.message;$("status").textContent="Unable to generate the report.";}
 finally{$("generate").disabled=false;}
}
function init(){
 const selector=$("creator");
 const params=new URLSearchParams(window.location.search);
 if(["creator","market"].includes(params.get("mode")))$("mode").value=params.get("mode");
 if(["7","30","ytd"].includes(params.get("period")))$("period").value=params.get("period");
 for(const c of [...creators].sort((a,b)=>a.name.localeCompare(b.name,"en"))){
  const option=document.createElement("option");option.value=c.id;option.textContent=c.name;selector.append(option);
 }
 if(params.get("creator")&&creators.some(c=>c.id===params.get("creator")))selector.value=params.get("creator");
 $("creatorWrap").classList.toggle("hidden",$("mode").value!=="creator");
 $("mode").addEventListener("change",()=>{$("creatorWrap").classList.toggle("hidden",$("mode").value!=="creator");});
 $("generate").addEventListener("click",generate);
 $("print").addEventListener("click",()=>{if(!$("report").querySelector(".report-head"))return;$("status").textContent="In the print dialog, choose Save as PDF. The file will be saved to your device.";window.print();});
 $("copy").addEventListener("click",async()=>{if(!lastSummary)return;try{await navigator.clipboard.writeText(lastSummary);$("status").textContent="Executive summary copied.";}catch{$("status").textContent="Unable to copy automatically; select the report text manually.";}});
 generate();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();