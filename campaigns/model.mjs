/* Campaign Learning: pure computations. No network, cookies or persistence.
   Values come exclusively from explicitly imported real campaign CSV rows. */
export const HEADER=["market","creator_id","platform","campaign_id","date","objective",
  "spend_eur","views","clicks","registrations"];
export const OBJECTIVES=new Set(["awareness","traffic","acquisition"]);
export const PLATFORMS=new Set(["youtube","instagram","tiktok"]);

// RFC4180-style quoted fields; embedded commas/newlines and doubled quotes work.
export function parseCsv(source){
  if(typeof source!=="string")throw Error("CSV input must be text");
  const value=source.replace(/^\uFEFF/,"");
  const out=[];let row=[],cell="",quoted=false;
  for(let i=0;i<value.length;i++){
    const c=value[i];
    if(c==='"'){
      if(quoted&&value[i+1]==='"'){cell+='"';i++;}
      else if(!quoted&&cell==="")quoted=true;
      else if(quoted)quoted=false;
      else throw Error("Invalid CSV quoting");
    }else if(c===","&&!quoted){row.push(cell);cell="";}
    else if((c==="\n"||c==="\r")&&!quoted){
      if(c==="\r"&&value[i+1]==="\n")i++;
      row.push(cell);if(row.some(x=>x!==""))out.push(row);
      row=[];cell="";
    }else cell+=c;
  }
  if(quoted)throw Error("Unclosed CSV quotation");
  row.push(cell);if(row.some(x=>x!==""))out.push(row);
  return out;
}
function number(raw,required=false){
  if(raw==null||String(raw).trim()==="")return required?NaN:null;
  const text=String(raw).trim();
  if(!/^\d+(?:\.\d+)?$/.test(text))return NaN;
  const n=Number(text);
  return Number.isFinite(n)&&n>=0?n:NaN;
}
function validDate(v){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  return !Number.isNaN(Date.parse(v+"T00:00:00Z")) &&
    new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
}
export function validateRows(csv,market,creators){
  const raw=parseCsv(csv);
  const accepted=[],errors=[],seen=new Set();
  if(raw.length<1)throw Error("Missing CSV header");
  const cols=raw[0].map(x=>x.trim().toLowerCase());
  const absent=HEADER.filter(h=>!cols.includes(h));
  if(absent.length)throw Error("Missing columns: "+absent.join(", "));
  const allowed=new Set(creators.filter(c=>!c.benchmark).map(c=>c.id));
  for(let index=1;index<raw.length;index++){
    const row=raw[index],src=Object.fromEntries(HEADER.map(h=>[h,row[cols.indexOf(h)]??""]));
    const line=index+1;
    let reason=null;
    const selected=src.market.trim().toLowerCase();
    const creatorId=src.creator_id.trim();
    const platform=src.platform.trim().toLowerCase();
    const objective=src.objective.trim().toLowerCase();
    const date=src.date.trim();
    const cost=number(src.spend_eur,true);
    const views=number(src.views);
    const clicks=number(src.clicks);
    const registrations=number(src.registrations);
    if(selected!==market)reason="market mismatch";
    else if(!allowed.has(creatorId))reason="unrecognized creator ID";
    else if(!PLATFORMS.has(platform))reason="unrecognized platform";
    else if(!OBJECTIVES.has(objective))reason="unrecognized objective";
    else if(!validDate(date))reason="invalid date";
    else if(!Number.isFinite(cost))reason="invalid campaign spend";
    else if([views,clicks,registrations].some(x=>x!==null&&(!Number.isInteger(x)||x<0)))reason="invalid metric";
    const primary=objective==="awareness"?views:objective==="traffic"?clicks:registrations;
    if(!reason&&primary===null)reason="objective metric is missing";
    if(!reason&&primary===0)reason="objective metric must be positive to measure efficiency";
    const id=src.campaign_id.trim();
    // Re-import and accidental repeated IDs must not double count outcome evidence.
    const dedup=id?selected+"|"+id:JSON.stringify([selected,creatorId,platform,date,objective,cost,views,clicks,registrations]);
    if(!reason&&seen.has(dedup))reason="duplicate campaign";
    if(reason){errors.push({line,reason});continue;}
    seen.add(dedup);
    accepted.push({market:selected,creatorId,platform,id,date,objective,
                   spendEur:cost,views,clicks,registrations});
  }
  return {accepted,errors};
}
export function median(sorted){
  if(!sorted.length)return null;
  const m=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;
}
export function quantile(sorted,p){
  if(!sorted.length)return null;
  const ix=(sorted.length-1)*p,lower=Math.floor(ix),upper=Math.ceil(ix);
  return sorted[lower]+(sorted[upper]-sorted[lower])*(ix-lower);
}
export function analyze(rows,creators){
  const names=new Map(creators.map(c=>[c.id,c.name]));
  const groups=new Map();
  for(const r of rows){
    const key=r.creatorId+"|"+r.platform+"|"+r.objective;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(r);
  }
  const results=[];
  for(const [key,entries] of groups){
    const [creatorId,platform,objective]=key.split("|");
    const metric=objective==="awareness"?"views":objective==="traffic"?"clicks":"registrations";
    const multiplier=objective==="awareness"?1000:1;
    const rates=entries.map(x=>x.spendEur*multiplier/x[metric]).sort((a,b)=>a-b);
    const count=entries.length,medianCost=count>=3?median(rates):null;
    const lowerCost=count>=5?quantile(rates,.25):null;
    const upperCost=count>=5?quantile(rates,.75):null;
    results.push({
      creatorId,name:names.get(creatorId)||creatorId,platform,objective,
      campaigns:count,spendTotal:entries.reduce((a,x)=>a+x.spendEur,0),
      unitsTotal:entries.reduce((a,x)=>a+x[metric],0),unit:metric,
      measuredCostPerUnit:medianCost,lowCost:lowerCost,highCost:upperCost,
      confidence:count>=5?"historical_range":count>=3?"descriptive_median":"too_few_campaigns",
      minDate:entries.reduce((a,x)=>x.date<a?x.date:a,entries[0].date),
      maxDate:entries.reduce((a,x)=>x.date>a?x.date:a,entries[0].date),
    });
  }
  results.sort((a,b)=>(b.campaigns-a.campaigns)||a.name.localeCompare(b.name));
  return results;
}
export function scenario(row,budget){
  // Quintile ranges on observed cost-per-unit, not forecast confidence intervals.
  if(!row||row.confidence!=="historical_range"||!Number.isFinite(budget)||budget<=0 ||
     !(row.highCost>0&&row.lowCost>0))return null;
  const unitFactor=row.objective==="awareness"?1000:1;
  return {
    low:budget/row.highCost*unitFactor,
    median:budget/row.measuredCostPerUnit*unitFactor,
    high:budget/row.lowCost*unitFactor,
    basis:row.campaigns,
  };
}
export function csvEncode(rows){
  const safe=x=>{
    let str=x==null?"":String(x);
    // Prevent spreadsheet formula injection on exported text cells.
    if(/^\s*[=+@-]/.test(str))str="'"+str;
    return '"'+str.replace(/"/g,'""')+'"';
  };
  return "\uFEFF"+rows.map(r=>r.map(safe).join(",")).join("\r\n");
}
