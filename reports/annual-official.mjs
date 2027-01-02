import {periodStats,periodRange,yoy,monthRange} from '../official-youtube/model.mjs';
import {escape,annualLabels} from './annual-view.mjs';
import {median} from './annual.mjs';

export const markets={EN:['Inglés','English'],ES:['Español','Spanish'],IN:['India','India'],PT:['Portugués','Portuguese'],FR:['Francés','French'],DE:['Alemán','German'],IT:['Italiano','Italian'],PL:['Polaco','Polish'],TR:['Turco','Turkish'],RU:['Ruso','Russian'],AR:['Árabe','Arabic'],ID:['Indonesio','Indonesian'],KO:['Coreano','Korean']};

export function review(channel) {
  const [before,after] = ['2025','2026'].map(year=>periodStats(channel,periodRange(year)));
  const months = Array.from({length:12},(_,i)=>{
    const a=periodStats(channel,monthRange(2025,i+1));
    const b=periodStats(channel,monthRange(2026,i+1));
    return {month:i+1,delta:[a.views,b.views].every(Number.isFinite)?b.views-a.views:null};
  }).filter(m=>m.delta!==null);
  const close = [2025,2026].map(year=>periodStats(channel,{start:year+'-10-31',end:year+'-12-31'}));
  const rate = row=>row.views>0 && Number.isFinite(row.subscribers)?1000*row.subscribers/row.views:null;
  return {channel,before,after,months,close,rateBefore:rate(before),rateAfter:rate(after),
    growth:yoy(after.views,before.views),subsGrowth:yoy(after.subscribers,before.subscribers)};
}

const experiments = {
  EN:['El primer truco que aprendí','The first trap I learned','UuVRRVU-5EU'],
  ES:['Detén la partida antes de la sorpresa','Pause before the surprise','ry6zQe9GejE'],
  IN:['La reacción y la jugada que la provocó','The reaction and the move behind it','r0shk28uyyY'],
  ID:['Encuentra el recurso de ahogado','Find the stalemate trick','8fPRZG5AEUI'],
  FR:['Una posición, dos niveles de juego','One position, two skill levels','DJKeUnK9_A0']
};
const adaptation = {EN:'IN',ES:'EN',IN:'ID',PT:'ES',FR:'EN',DE:'FR',IT:'ES',PL:'IN',TR:'ID',AR:'ES',KO:'EN',ID:'IN',RU:'FR'};

export function officialView(data,outliers,selected,en=false) {
  const {t,number:n,pct,month}=annualLabels(en);
  const title=code=>markets[code]?.[Number(en)]||code;
  const rate=x=>Number.isFinite(x)?x.toLocaleString(en?'en-US':'es-ES',{maximumFractionDigits:2}):'—';
  const all=data.channels.map(review);
  const main=all.filter(r=>r.channel.role==='main' && Number.isFinite(r.growth));
  const networkMedian=median(main.map(r=>r.growth));
  const total=(rows,key)=>rows.reduce((s,r)=>s+r[key].views,0);
  const card=(heading,body)=>'<article class="annual-card"><h3>'+escape(heading)+'</h3>'+body+'</article>';
  const p=text=>'<p>'+escape(text)+'</p>';
  const focus=all.filter(r=>selected.includes(r.channel.market));
  const sections=[];
  if(selected.length===main.length && main.length){
    const rising=main.filter(r=>r.growth>0).length;
    const growth=yoy(total(main,'after'),total(main,'before'));
    const external=main.filter(r=>r.channel.market!=='EN');
    sections.push(card(t('¿Está creciendo la red?','Is the network growing?'),
      p(t(rising+' de '+main.length+' principales crecieron. El cambio mediano fue '+pct(networkMedian)+' y el agregado de vistas fue '+pct(growth)+'. Sin el canal global, el agregado fue '+pct(yoy(total(external,'after'),total(external,'before')))+'.',
        rising+' of '+main.length+' main channels grew. Median growth was '+pct(networkMedian)+' and total views changed by '+pct(growth)+'. Excluding the global channel, total views changed by '+pct(yoy(total(external,'after'),total(external,'before')))+'.'))));
  }
  for(const r of focus.filter(r=>r.channel.role==='main')){
    const {channel:c,before:a,after:b,months,close,growth}=r;
    const code=c.market;
    const companions=focus.filter(x=>x.channel.market===code && x.channel.role!=='main');
    let body=p(t('Vistas ','Views ')+n(a.views)+' → '+n(b.views)+' ('+pct(growth)+') · '+t('Saldo de suscriptores ','Net subscribers ')+n(a.subscribers)+' → '+n(b.subscribers)+' ('+pct(r.subsGrowth)+').');
    if(!Number.isFinite(growth)){
      sections.push(card(title(code),body+p(t('Falta un cierre comparable.','Missing comparable boundary.'))));
      continue;
    }
    const rising=months.filter(m=>m.delta>0).length;
    body+=p(t('Crecieron '+rising+' de '+months.length+' meses comparables. Mediana de los '+main.length+' principales de Chess.com '+pct(networkMedian)+'. Saldo de suscriptores por mil vistas ',
      rising+' of '+months.length+' comparable months grew. Median across '+main.length+' Chess.com main channels '+pct(networkMedian)+'. Net subscribers per thousand views ')+rate(r.rateBefore)+' → '+rate(r.rateAfter)+'.');
    if(close.every(x=>Number.isFinite(x.views)&&Number.isFinite(x.subscribers)) && [a.subscribers,b.subscribers].every(Number.isFinite)){
      body+=p(t('Hasta octubre el saldo de suscriptores pasó de ','Through October, net subscribers went from ')+n(a.subscribers-close[0].subscribers)+t(' a ',' to ')+n(b.subscribers-close[1].subscribers)+
        t('. En noviembre y diciembre pasó de ','. In November and December they went from ')+n(close[0].subscribers)+t(' a ',' to ')+n(close[1].subscribers)+'.');
    }
    const weakest=[...months].sort((x,y)=>x.delta-y.delta)[0];
    if(close.every(x=>Number.isFinite(x.views)) && growth>0 && b.views-close[1].views < a.views-close[0].views){
      body+=p(t('El crecimiento anual se explica por el último bimestre. Antes de ampliar el presupuesto, comprueba si el repunte continúa fuera de los grandes torneos.',
        'The final two months reversed a decline through October. Check whether the lift persists outside major events before increasing spend.'));
    }
    const opportunity=r.rateAfter!==null && r.rateBefore!==null && r.rateAfter<r.rateBefore;
    if(weakest && weakest.delta<0) body+=p(t('Mayor caída en ','Largest drop in ')+month(weakest.month)+' ('+n(weakest.delta)+t(' vistas). Compara el calendario, las horas emitidas y el tráfico del catálogo de ese mes antes de cambiar la frecuencia.',
      ' views). Check event timing, live hours and back-catalogue traffic that month before changing cadence.'));
    const f=c.formatSnapshot?.metrics?.['1y'];
    if(f?.short?.uploads && f?.long?.uploads){
      body+=p(t('Muestra móvil de un año · ','Rolling one-year sample · ')+n(f.short.uploads)+' Shorts · '+n(f.long.uploads)+t(' largos. Vistas medias por pieza ',' long videos. Average views per post ')+n(f.short.views/f.short.uploads)+t(' y ',' and ')+n(f.long.views/f.long.uploads)+t(', respectivamente.',', respectively.'));
    }
    const own=outliers.videos.filter(v=>v.channelId===c.id && v.publishedAt?.startsWith('2026') && v.outlierScore>0).sort((a,b)=>b.outlierScore-a.outlierScore)[0];
    const link=v=>'<a href="https://www.youtube.com/watch?v='+encodeURIComponent(v.id)+'">'+escape(v.title)+'</a> · '+n(v.viewCount)+t(' vistas',' views')+' · '+n(v.outlierScore)+'×';
    if(own)body+='<p>'+t('Ejemplo local · ','Local example · ')+link(own)+'</p>';
    const source=adaptation[code];
    const idea=experiments[source];
    const example=idea && outliers.videos.find(v=>v.id===idea[2]);
    if(example){
      body+='<h4>'+t('Prueba editorial · ','Editorial test · ')+escape(idea[Number(en)])+'</h4><p>'+escape(title(source))+' · '+link(example)+'</p>';
      body+=p(t('Graba tres versiones con un jugador local y compáralas con las tres publicaciones anteriores del mismo formato a los siete días. ',
        'Record three versions with a local player and compare them with the last three posts in the same format at seven days. ')+
        (opportunity?t('Prioriza la mediana de suscriptores ganados por pieza en Studio. Si solo suben las vistas, revisa el paso al siguiente vídeo.',
        'Prioritise median subscribers gained per post in Studio. If only views rise, review the path to the next video.'):
        t('Prioriza la mediana de vistas por pieza. Amplía la serie si también se mantiene la captación por mil vistas.',
        'Prioritise median views per post. Expand the series if subscribers per thousand views also hold up.')));
    }
    for(const s of companions){
      body+=p(s.channel.name+' · '+(s.growth===null?t('Faltan cierres comparables.','Missing comparable boundaries.'):
        n(s.before.views)+' → '+n(s.after.views)+t(' vistas ',' views ')+pct(s.growth)+'.'));
      if(s.channel.role==='events' && s.growth!==null)body+=p(t('Alterna tres rondas con un avance en el canal principal y tres con la promoción habitual. Compara los espectadores simultáneos de los primeros 15 minutos en Eventos.',
        'Alternate three rounds with a main-channel teaser and three with standard promotion. Compare concurrent viewers in the first 15 minutes on Events.'));
    }
    sections.push(card(title(code)+' · '+c.name,body));
  }
  return sections.join('')+p(t('Fuente · vidIQ, ','Source · vidIQ, ')+data.retrievedAt+t('. Cierres anuales de 2025 y 2026. Suscriptores redondeados. Los destacados son una selección y sus múltiplos corresponden al indicador de vidIQ. Las pruebas editoriales son propuestas.',
    '. Calendar years 2025 and 2026. Rounded subscriber counts. Featured videos are a sample with vidIQ outlier scores. Editorial tests are proposals.'));
}
