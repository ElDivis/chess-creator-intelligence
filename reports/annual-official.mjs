import {median, publicAnnual} from './annual.mjs';
import {annualLabels, escape} from './annual-view.mjs';

export function officialChannels(markets) {
  return markets.official.channels.map(entry => {
    const market = markets[entry.code.toLowerCase()] || {channels:[]};
    const source = market.channels.find(row => row.id === entry.id);
    return {...source, ...entry, market};
  });
}

export function roleNames(en) {
  return en ? {main:'Main',events:'Events',clips:'Clips',community:'Community',plus:'Plus',chess24:'chess24'}
    : {main:'Principal',events:'Eventos',clips:'Clips',community:'Comunidad',plus:'Plus',chess24:'chess24'};
}

export function regions(en) {
  const codes = ['EN','ES','IN','PT','FR','DE','IT','PL','TR','RU','AR','ID','KR','NO'];
  const names = en ? ['English','Spanish','India','Portuguese','French','German','Italian','Polish','Turkish','Russian','Arabic','Indonesian','Korean','Norwegian']
    : ['Inglés','Español','India','Portugués','Francés','Alemán','Italiano','Polaco','Turco','Ruso','Árabe','Indonesio','Coreano','Noruego'];
  return Object.fromEntries(codes.map((code,i)=>[code,names[i]]));
}

function channelLink(channel) {
  const path = channel.handle.startsWith('@') ? '@' + encodeURIComponent(channel.handle.slice(1)) : 'channel/' + encodeURIComponent(channel.id);
  return '<a href="https://www.youtube.com/' + path + '">' + escape(channel.name) + '</a>';
}

function examples(channel, en) {
  const {t,number} = annualLabels(en);
  const items = [];
  if (channel.partial) return '<p>' + t('Captura de vídeos parcial. Pendiente de revisión.', 'Partial video sample. Review pending.') + '</p>';
  for (const [kind,label] of [['long',t('Largos','Long-form')],['brief',t('Breves ≤180 s','Brief ≤180s')],['live',t('Directos','Live')]]) {
    const posts = (channel.posts || []).filter(post => {
      const age = (Date.parse(channel.snapshot) - Date.parse(post.publishedAt)) / 86400000;
      return post.kind === kind && age >= 7 && age <= 30 && Number.isFinite(post.views)
        && /^[\w-]{11}$/.test(post.id);
    }).sort((a,b) => b.views - a.views);
    const base = median(posts.map(post => post.views));
    if (posts.length < 5 || !base) continue;
    const best = posts[0];
    items.push('<li><b>' + label + ' · ' + number(best.views/base) + '×</b> · ' +
      '<a href="https://www.youtube.com/watch?v=' + best.id + '">' + escape(best.title) + '</a><br>' +
      number(best.views) + t(' vistas frente a una mediana de ', ' views vs a median of ') + number(base) +
      ' · n=' + posts.length + ' · ' + escape(best.publishedAt) + '</li>');
  }
  if (!items.length) return '<p>' + t('Faltan muestras recientes de al menos cinco vídeos por formato.', 'Waiting for five recent videos per format.') + '</p>';
  return '<h3>' + t('Qué revisar con el equipo editorial', 'Editorial review') + '</h3><ul>' + items.join('') +
    '</ul><p>' + t('YouTube · Corte del ', 'YouTube · Snapshot ') + escape(channel.snapshot) +
    t('. Vistas acumuladas de piezas de 7 a 30 días. La antigüedad varía. La duración solo aproxima el formato.', '. Lifetime views of posts aged 7–30 days. Exposure varies. Duration is a proxy for format.') + '</p>';
}

export function officialView(channels, en=false) {
  const {t,number:n,pct,month,months} = annualLabels(en);
  const sections = [];
  const summary = [];
  const directory = [];
  let covered = 0;
  const labels = roleNames(en), names = regions(en);
  for (const channel of channels) {
    const report = publicAnnual(channel.market,channel.id);
    const c = report.creator;
    const label = names[channel.code] + ' · ' + labels[channel.role];
    const title = '<h2>' + channelLink(channel) + '</h2><p>' + escape(label) + '</p>';
    const current = channel.counters;
    const previous = channel.prior;
    const delta = current && previous ? current.views - previous.views : null;
    const recent = delta === null ? '—' : delta < 0 ? t('Revisión','Revision') : n(delta);
    directory.push('<tr><td>' + names[channel.code] + '</td><td>' + channelLink(channel) + '</td><td>' + labels[channel.role] +
      '</td><td>' + (c ? pct(c.growth) : '—') + '</td><td>' + recent + '</td><td>' + escape(channel.asOf || '—') + '</td></tr>');
    if (!c && !channel.snapshot) continue;
    if (!c) {
      sections.push('<article class="annual-card">' + title + examples(channel,en) + '</article>');
      continue;
    }
    covered++;
    const rows = [...c.differences].sort((a,b)=>a.delta-b.delta);
    const [worst] = rows;
    const best = rows.at(-1);
    const start = c.differences.filter(row=>Number(row.month)<=3);
    const first = start.reduce((total,row)=>total+row.delta,0);
    const gap = report.cohort.length >= 5 && report.median !== null && c.growth !== null
      ? t('Mediana local de ','Local median across ') + report.cohort.length + t(' canales independientes ',' independent channels ') + pct(report.median) + '.' : '';
    const [a,b] = c.subscribers;
    const rate = value => value.toLocaleString(en?'en-US':'es-ES',{maximumFractionDigits:2});
    const rates = [a,b].every(Number.isFinite) && c.before>0 && c.after>0
      ? t('Saldo neto de suscriptores por mil vistas ', 'Net subscribers per thousand views ') + rate(a*1000/c.before) + ' → ' + rate(b*1000/c.after) + '.' : '';
    const losing = c.growth < 0;
    const decision = losing
      ? t('Revisar el catálogo y el calendario', 'Audit the catalogue and calendar')
      : b < a && [a,b].every(Number.isFinite) ? t('Recuperar suscriptores por pieza', 'Recover subscriber gains per post')
      : t('Comprobar si el crecimiento se repite', 'Check repeatability');
    summary.push('<li><b>' + escape(c.name) + ' · ' + decision + '.</b> ' + pct(c.growth) +
      t(' en vistas. ', ' in views. ') + gap + '</li>');
    const finding = start.length === 3 && rows.length>3 ? t('De enero a marzo la diferencia fue de ', 'January–March accounted for ') + n(first) +
      t(' vistas. En el resto del periodo fue de ', ' views of change. The remaining months contributed ') + n(c.delta-first) + '.' : '';
    const test = losing
      ? t('Empieza por ', 'Start with ') + month(worst.month) + t('. Empareja retransmisiones del mismo torneo y ronda en ambos años. Compara horas vistas por hora emitida y revisa cuánto tráfico procedía de vídeos anteriores. Si el directo mantiene su rendimiento, prueba un resumen de diez minutos al terminar la ronda.',
        '. Match streams by event and round across years. Compare watch hours per hour streamed and check older videos’ traffic. If live performance holds up, test a ten-minute recap after the round.')
      : t('Revisa los tres vídeos que más suscriptores aportaron en ', 'Review the three videos that gained the most subscribers in ') + month(best.month) +
        t('. Prueba durante tres rondas un breve con una decisión crítica y un análisis largo enlazado. Compara suscriptores ganados a siete días con las tres piezas anteriores de cada formato a la misma edad.',
          '. For three rounds, link a short critical decision clip to a longer analysis. Compare seven-day subscriber gains with the preceding three posts of each format at the same age.');
    sections.push('<article class="annual-card">' + title + '<p>' + months(report.months) + ' · 2025 → 2026 · ' + escape(report.source) +
      '</p><p><b>' + n(c.before) + ' → ' + n(c.after) + t(' vistas',' views') + '</b> · ' + n(a) + ' → ' + n(b) +
      t(' suscriptores netos. ', ' net subscribers. ') + rates + '</p><p>' + finding + ' ' + c.rising + '/' + rows.length +
      t(' meses crecieron. Mayor retroceso o menor avance en ', ' months grew. Lowest change in ') + month(worst.month) + ' (' + n(worst.delta) + ').</p>' +
      (c.revised ? '<p>' + t('Hay revisiones en los contadores. Contrastar con Studio antes de cambiar presupuesto.', 'Counter revisions present. Verify in Studio before reallocating budget.') + '</p>' : '') +
      '<h3>' + decision + '</h3><p>' + test + '</p>' + examples(channel,en) + '</article>');
  }
  const pairs = channels.filter(channel => channel.role === 'main' &&
    channels.some(other => other.code === channel.code && other.role === 'events'));
  if (pairs.length) {
    const teams = pairs.map(channel => names[channel.code]).join(', ');
    sections.unshift('<article class="annual-card"><h3>' + t('Prueba entre el canal principal y Eventos', 'Main and Events channel test') +
      '</h3><p>' + teams + '</p><p>' + t('En las próximas seis rondas de un torneo, alternad tres rondas con un avance en el canal principal y tres con la promoción habitual. Usad una posición para plantear una decisión y enlazad el directo de Eventos. Comparad la mediana de espectadores simultáneos de los primeros 15 minutos. Anotad emparejamientos y horarios para interpretar la diferencia.',
      'Across six successive rounds, alternate three main-channel previews with three rounds of normal promotion. Ask viewers to make a decision in one position and link the Events stream. Compare median concurrent viewers in the first 15 minutes. Record matchups and start times to interpret the difference.') + '</p></article>');
  }
  const coverage = '<p>' + channels.length + t(' canales en la selección · ', ' channels selected · ') + covered +
    t(' con comparación interanual. Los guiones indican datos pendientes.', ' with annual comparisons. Dashes mark missing data.') + '</p>';
  const table = '<article class="annual-card"><h3>' + t('Cobertura por equipo','Team coverage') + '</h3><div class="overflow"><table><thead><tr>' +
    (en ? ['Market','Channel','Role','YoY views','Views · 28d','Counter date'] : ['Mercado','Canal','Función','Vistas interanuales','Vistas · 28 d','Corte del contador'])
      .map(h=>'<th>'+h+'</th>').join('') + '</tr></thead><tbody>' + directory.join('') + '</tbody></table></div></article>';
  if (!covered) return coverage + table + sections.join('');
  return coverage + '<article class="annual-card annual-lead"><h3>' + t('Prioridades por equipo', 'Team priorities') +
    '</h3><ul>' + summary.join('') + '</ul><p>' + t('Cobertura parcial de canales oficiales. Las vistas incluyen el catálogo. Las cifras de suscriptores son aproximadas.', 'Partial coverage of official channels. Views include the back catalogue. Subscriber counts are approximate.') + '</p></article>' + sections.join('') + table;
}
