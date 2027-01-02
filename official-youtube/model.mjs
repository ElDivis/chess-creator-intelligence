// Public channel-counter calculations. No interpolation or estimated revenue.
export const METRICS = ['subscribers','views','videos'];
export const isNumber = x => typeof x === 'number' && Number.isFinite(x);
export function shiftDay(day, n) {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
export function monthEnd(year, month) {
  return new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
}
export function monthRange(year, month) {
  return {start:monthEnd(year,month-1),end:monthEnd(year,month)};
}
export function periodRange(period, date) {
  if(period==='2025'||period==='2026') return {start:(Number(period)-1)+'-12-31',end:period+'-12-31'};
  if(period==='7d'||period==='30d') return {start:shiftDay(date,-parseInt(period)),end:date};
  if(/^\d{4}-\d{2}$/.test(period)){
    const [y,m]=period.split('-').map(Number);
    return monthRange(y,m);
  }
  return null;
}
export function periodStats(channel, range) {
  if(!range)return {...channel.current,coverage:'snapshot'};
  const a=channel.daily.find(row=>row[0]===range.start);
  const b=channel.daily.find(row=>row[0]===range.end);
  const out={...range,coverage:a&&b?'boundaries':'missing',subscribers:null,views:null,videos:null};
  if(a&&b)METRICS.forEach((key,i)=>{out[key]=isNumber(a[i+1])&&isNumber(b[i+1])?b[i+1]-a[i+1]:null});
  return out;
}
export function sumKnown(rows, key) {
  let total=0,count=0;
  for(const r of rows)if(isNumber(r[key])){total+=r[key];count++}
  return {value:count?total:null,known:count,total:rows.length};
}
export function yoy(now, before) {
  return isNumber(now)&&isNumber(before)&&before>0?100*(now-before)/before:null;
}
export function sortRows(rows,key) {
  return [...rows].sort((a,b)=>{
    const x=a.stats[key],y=b.stats[key];
    return isNumber(x)&&isNumber(y)?y-x||a.channel.name.localeCompare(b.channel.name):isNumber(x)?-1:isNumber(y)?1:a.channel.name.localeCompare(b.channel.name);
  });
}
export function validateData(data, outliers){
  if(data.schemaVersion!==1||outliers.schemaVersion!==1)throw Error('Unsupported schema');
  const ids=new Set();
  for(const c of data.channels){
    if(ids.has(c.id)||!/^UC[\w-]{22}$/.test(c.id))throw Error('Duplicate or invalid channel ID: '+c.id);
    ids.add(c.id);
    let last='';
    for(const row of c.daily){
      if(row.length!==4||!(/^\d{4}-\d{2}-\d{2}$/.test(row[0]))||row[0]<=last||
        row.slice(1).some(x=>x!==null&&(!Number.isSafeInteger(x)||x<0)))throw Error('Invalid daily series: '+c.id);
      last=row[0];
    }
    if(c.current.asOf!==last)throw Error('Snapshot date mismatch: '+c.id);
  }
  const vids=new Set();
  for(const v of outliers.videos){
    if(!ids.has(v.channelId)||vids.has(v.id)||!(/^[\w-]{11}$/.test(v.id)))throw Error('Invalid outlier reference: '+v.id);
    vids.add(v.id);
  }
  return {channels:ids.size,videos:vids.size,observations:data.channels.reduce((s,c)=>s+c.daily.length,0)};
}
