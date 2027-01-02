export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const safeLink = (url, label) => /^https:\/\//i.test(String(url)) && label
  ? '<a href="' + escape(url) + '" rel="noopener noreferrer" target="_blank">' + escape(label) + ' ↗</a>'
  : escape(label);
const article = (title, body, className = '') => '<article class="annual-card ' + className + '"><h3>' + escape(title) + '</h3>' + body + '</article>';
const paragraph = text => '<p>' + escape(text) + '</p>';
const details = (summary, text) => '<details><summary>' + escape(summary) + '</summary>' + text.map(paragraph).join('') + '</details>';
const list = rows => '<ul>' + rows.map(row => '<li>' + escape(row) + '</li>').join('') + '</ul>';
const table = (heads, rows) => '<div class="overflow"><table><thead><tr>' + heads.map(h => '<th scope="col">' + escape(h) + '</th>').join('') +
  '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(value => '<td>' + escape(value) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';

export function annualLabels(en) {
  const t = (es, english) => en ? english : es;
  const locale = en ? 'en-GB' : 'es-ES';
  const formatter = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  const number = value => Number.isFinite(value) ? formatter.format(value) : '—';
  const pct = value => Number.isFinite(value) ? (value > 0 ? '+' : '') + number(value) + '%' : '—';
  const month = value => new Intl.DateTimeFormat(locale, {month: 'short', timeZone: 'UTC'})
    .format(new Date(Date.UTC(2026, Number(value) - 1, 1)));
  const months = values => {
    if (!values.length) return t('Meses sin solapamiento', 'No overlapping months');
    if (values.every((value, i) => i === 0 || Number(value) === Number(values[i - 1]) + 1)) {
      return values.length === 1 ? month(values[0]) : month(values[0]) + '–' + month(values.at(-1));
    }
    return values.map(month).join(', ');
  };
  return {t, number, pct, month, months};
}

function publicIdeas(report, en) {
  const {t, number: n} = annualLabels(en);
  const prompts = {
    faustino: t('Faustino Oro', 'Faustino Oro'),
    magnus: t('Magnus Carlsen', 'Magnus Carlsen'),
    sacrifice: t('un sacrificio', 'a sacrifice'),
    traps: t('trampas y aperturas', 'traps and openings'),
    errors: t('errores frecuentes', 'common mistakes'),
    mate: t('redes de mate', 'mating nets'),
    endgame: t('finales', 'endgames')
  };
  return report.ideas.map(idea => {
    const topic = prompts[idea.cue];
    const short = idea.format === 'Short';
    const format = short ? 'Short' : t('Vídeo largo','Long-form video');
    const examples = idea.posts.map(post => '<li><b>' + escape(post.name) + ' · ' + n(post.breakout) +
      '×</b> · ' + escape(post.date) + (Number.isFinite(post.views) ? ' · ' + n(post.views) + t(' vistas',' views') : '') +
      '<br>' + safeLink(post.url, post.title) + '</li>').join('');
    const test = short
      ? t('Abre con la posición y pregunta «¿Qué jugarías aquí?». Da tres segundos para elegir, muestra el castigo y enlaza el análisis largo de esa misma posición.',
          'Open with the position and ask “What would you play?” Give viewers three seconds, reveal the punishment and link to a full analysis of the position.')
      : t('Elige una partida sobre ' + topic + '. Abre justo antes del giro, enfrenta la jugada natural con la de la partida y explica por qué falla una de ellas. En el siguiente directo, deja que el chat elija primero.',
          'Pick a game featuring ' + topic + '. Open just before the turning point, compare the natural move with the one played and explain why one fails. Let chat vote first on your next stream.');
    return article(format + ' · ' + topic, '<ul>' + examples + '</ul>' + paragraph(test));
  }).join('') + paragraph(t('Selección de destacados de vidIQ' + (report.examplesAsOf ? ' · ' + report.examplesAsOf : '') +
    '. Cada múltiplo compara vistas con la referencia habitual del canal. El tema aparece en títulos de al menos dos canales. Falta medir cuántos suscriptores aportó cada pieza.',
    'Selected vidIQ breakouts' + (report.examplesAsOf ? ' · ' + report.examplesAsOf : '') +
    '. Multiples compare views with the channel’s usual baseline. Each topic appears in titles from at least two channels. Subscriber gains per post are unknown.'));
}

export function publicView(report, {en = false, creator = false, markets = []} = {}) {
  const {t, number: n, pct, month, months} = annualLabels(en);
  const c = report.creator;
  const comparable = creator ? c : report.cohort.length;
  const scope = months(report.months);
  const sections = [];
  if (report.ideas.length) {
    sections.push('<h3>' + t('Qué está funcionando en otros canales del mercado', 'What is working for other channels in this market') + '</h3>' + publicIdeas(report, en));
  }
  if (comparable) {
    const row = creator ? c : report;
    const peers = report.benchmark;
    const trend = creator
      ? t('El canal ganó ' + n(row.after) + ' vistas frente a ' + n(row.before) + ' en los mismos meses de 2025 (' + pct(row.growth) + ').',
        'The channel gained ' + n(row.after) + ' views versus ' + n(row.before) + ' in the same months of 2025 (' + pct(row.growth) + ').')
      : t('Los ' + n(report.cohort.length) + ' canales comparables ganaron ' + n(row.after) + ' vistas frente a ' + n(row.before) + ' (' + pct(row.growth) + ').',
        'The ' + n(report.cohort.length) + ' comparable channels gained ' + n(row.after) + ' views versus ' + n(row.before) + ' (' + pct(row.growth) + ').');
    const context = creator
      ? (peers ? t('Referencia de ' + peers.n + ' canales ' + (peers.sameCategory ? 'de su categoría' : 'del mercado') +
        ' con cobertura equivalente. Su crecimiento mediano fue ' + pct(peers.median) + '.',
        'The median growth across ' + peers.n + ' comparable ' + (peers.sameCategory ? 'channels in the same category' : 'channels in the market') +
        ' was ' + pct(peers.median) + '.') : t('La muestra de referencia es demasiado pequeña.', 'The benchmark sample is too small.'))
      : t('Crecimiento mediano por canal: ' + pct(report.median) + '. Cobertura: ' + report.cohort.length + '/' + report.roster + ' canales independientes.',
        'Median growth per channel: ' + pct(report.median) + '. Coverage: ' + report.cohort.length + '/' + report.roster + ' independent channels.');
    const revised = creator ? Number(c.revised) : report.cohort.filter(row => row.revised).length;
    const subscribers = creator && c.subscribers.every(Number.isFinite)
      ? paragraph(t('Cambio neto de suscriptores: ' + n(c.subscribers[1]) + ' en 2026 y ' + n(c.subscribers[0]) + ' en 2025. Los contadores públicos pueden estar redondeados.',
        'Net subscriber change: ' + n(c.subscribers[1]) + ' in 2026 versus ' + n(c.subscribers[0]) + ' in 2025. Public counters may be rounded.')) : '';
    const caveat = revised ? paragraph(t('Hubo revisiones dentro del mes en ' + revised + ' canales. El informe conserva los saldos mensuales positivos.',
      'Within-month revisions affected ' + revised + ' channels. The report retains non-negative month-end changes.')) : '';
    sections.push(article(t('Qué cambió', 'What changed'), paragraph(trend) + paragraph(context) + subscribers + caveat, 'annual-lead'));

    const deltas = creator ? c.differences : report.monthly;
    const gains = deltas.filter(r => r.delta > 0).sort((a, b) => b.delta - a.delta);
    const declines = deltas.filter(r => r.delta < 0).sort((a, b) => a.delta - b.delta);
    const best = gains[0], worst = declines[0];
    const priority = [];
    if (creator && c.subscribers.every(Number.isFinite) && c.before > 0 && c.after > 0) {
      const rates = [c.subscribers[0] * 1000 / c.before, c.subscribers[1] * 1000 / c.after];
      const rate = value => value.toLocaleString(en ? 'en-US' : 'es-ES', {maximumFractionDigits: 2});
      priority.push(t('Por cada mil vistas, el saldo neto del canal pasó de ' + rate(rates[0]) + ' a ' + rate(rates[1]) +
        ' suscriptores. Para localizar el cambio, separa largos, directos y Shorts en YouTube Studio.',
        'Net channel subscribers per thousand views went from ' + rate(rates[0]) + ' to ' + rate(rates[1]) +
        '. Check long videos, live streams and Shorts separately in YouTube Studio.'));
      if (report.ideas.length) priority.push(t('Prueba tres piezas de cada formato propuesto. A los siete días, compara la mediana de suscriptores ganados por pieza con las tres anteriores del mismo formato. Revisa también suscriptores por mil vistas. Si solo suben las vistas, la prueba favorece el alcance.',
        'Test three posts per suggested format. After seven days, compare median subscribers gained per post against the previous three in the same format at the same age. Check subscribers per thousand views too. If only views rise, the test favours reach.'));
    }
    if (best) priority.push(t('Investiga qué se publicó y qué seguía atrayendo audiencia en ' + month(best.month) +
      '. Fue el mayor avance interanual (' + n(best.delta) + ' vistas adicionales).', 'Review what was published and which older videos were still drawing viewers in ' +
      month(best.month) + '. It had the largest year-on-year gain (' + n(best.delta) + ' extra views).'));
    if (worst) priority.push(t('Revisa ' + month(worst.month) + ' como contrapeso: ' + n(Math.abs(worst.delta)) +
      ' vistas menos. Comprueba calendario, frecuencia y tráfico del catálogo antes de cambiar el formato.',
      'Review ' + month(worst.month) + ' as a counterpoint: ' + n(Math.abs(worst.delta)) +
      ' fewer views. Check the calendar, publishing cadence and traffic to older videos before changing format.'));
    if (creator && !report.ideas.length && c.uploads.every(Number.isFinite)) {
      priority.push(t('El contador de vídeos aumentó en ' + n(c.uploads[1]) + ' en 2026 y en ' + n(c.uploads[0]) +
        ' en 2025. Para comprobar si publicar más ayudó, mide una próxima serie frente a piezas del mismo formato y a los mismos siete días de vida.',
        'The video counter increased by ' + n(c.uploads[1]) + ' in 2026 and ' + n(c.uploads[0]) +
        ' in 2025. To test whether higher output helped, compare a new series with same-format posts at the same seven-day age.'));
    }
    if (!creator && report.topTwoShare !== null && report.topTwoShare >= 0.5) {
      priority.push(t('Dos canales explican el ' + n(report.topTwoShare * 100) +
        '% de todos los aumentos de la cohorte. Antes de recomendar su estrategia a todo el mercado, contrástala con creadores de otros tamaños.',
        'Two channels account for ' + n(report.topTwoShare * 100) +
        '% of all positive gains in the cohort. Check their strategy against creators of other sizes before recommending it across the market.'));
    }
    if (!priority.length) priority.push(t('Revisa una muestra de publicaciones con vistas medidas a la misma edad para decidir qué probar.',
      'Review a sample of posts measured at the same age before deciding what to test.'));
    sections.push(article(t('Qué haría ahora', 'What I would do next'), list(priority)));
    if (creator && report.peerExamples.length) {
      sections.push(article(t('Canales públicos de referencia', 'Public peer channels'),
        paragraph(t('Canales con un volumen de vistas similar en 2025, dentro del grupo de referencia.',
          'Channels with the closest 2025 view totals within the benchmark group.')) +
        table([t('Canal', 'Channel'), '2025', '2026', t('Cambio', 'Change')], report.peerExamples.map(peer =>
          [peer.name, n(peer.before), n(peer.after), pct(peer.growth)]))));
    }
    if (markets.length) {
      sections.push(article(t('Contexto de otros mercados', 'Other markets for context'),
        paragraph(t('Mismos meses. Cada mercado aporta su propio grupo de canales monitorizados.',
          'Same months. Each market contributes its own group of tracked channels.')) +
        table([t('Mercado', 'Market'), t('Canales', 'Channels'), t('Cambio total', 'Total change'), t('Mediana por canal', 'Median channel change')],
          markets.map(row => [row.name, row.count, pct(row.growth), pct(row.median)]))));
    }
    sections.push(article(t('Evidencia mensual', 'Monthly evidence'), table(
      [t('Mes', 'Month'), '2025', '2026', t('Diferencia', 'Difference')],
      deltas.map(r => [month(r.month), n(r.before), n(r.after), n(r.delta)]))));
  } else {
    sections.push(article(t('Cobertura insuficiente para comparar', 'Insufficient comparable coverage'),
      paragraph(creator && report.months.length ? t('Este canal no tiene cierres válidos para los dos años en la ventana común de ' + scope + '.',
        'This channel has no valid closes for both years in the common ' + scope + ' window.') :
        t('Aún no se ha incorporado una serie mensual pública compatible de 2025 y 2026 para este mercado.',
          'A compatible public monthly series for 2025 and 2026 has not yet been added for this market.'))));
  }
  if (report.examples.length) {
    sections.push(article(t('Piezas que merece la pena revisar', 'Videos worth reviewing'),
      paragraph(t('Ejemplos seleccionados por vidIQ. El múltiplo se mide contra la referencia habitual de cada canal. La muestra sirve para plantear pruebas de contenido.',
        'Examples selected by vidIQ. Each multiple is relative to that channel’s usual performance. Use the sample to design content tests.')) +
      '<ul>' + report.examples.map(row => '<li>' + safeLink(row.url, row.title) + ' · ' +
        escape([row.date, row.format, n(row.breakout) + '×'].join(' · ')) + '</li>').join('') + '</ul>'));
  }
  return sections.join('') + details(t('Fuentes y método', 'Sources and method'), [
    t(report.source + ', variación mensual de contadores públicos de YouTube. Se incluyen cierres completos y deltas de vistas no negativos en los mismos meses.',
      report.source + ', monthly changes in public YouTube counters. Both years require complete closes and non-negative view changes in the same months.'),
    t('La referencia de mercado excluye cuentas corporativas. Las vistas de canal incluyen catálogo anterior. El inventario público de vídeos destacados es selectivo.',
      'The market benchmark excludes corporate accounts. Channel views include the back catalogue. Public breakout examples are selectively sampled.')
  ]);
}

export function sideqikView(report, {en = false, creator = false, formats = value => value} = {}) {
  const {t, number: n, pct, months} = annualLabels(en);
  const name = row => row.platform + ' · ' + formats(row.format);
  const observed = report.in2026.length ? months(report.in2026) : t('sin vídeos medidos', 'no measured videos');
  const lead = paragraph(t('2026 observado: ' + observed + ' · ' + n(report.measured) +
    ' vídeos medidos · ' + n(report.creators) + ' creadores en la selección.',
    'Observed in 2026: ' + observed + ' · ' + n(report.measured) + ' measured videos · ' + n(report.creators) + ' creators in scope.'));
  const absent = report.edition2026.includes('12') ? '' : paragraph(t('Diciembre de 2026 pendiente en esta edición.', 'December 2026 is pending in this edition.'));
  const period = report.months.length ? paragraph(t('Meses disponibles en ambos años: ' + months(report.months) + '.', 'Months available in both years: ' + months(report.months) + '.')) :
    paragraph(t('Aún no hay meses disponibles en los dos años.', 'No months are available in both years yet.'));
  let result = article(t('Cobertura de Sideqik', 'Sideqik coverage'), lead + period + absent, 'annual-lead');
  if (creator && report.peerThemes.length) {
    result += article(t('Qué destaca en otros canales del mercado', 'What stands out among market peers'),
      list(report.peerThemes.slice(0, 3).map(row => name(row) + ' · ' + row.topic + ' · ' + n(row.lift) + '× ' +
        t('la referencia habitual, mediana de ' + row.n + ' creadores con ejemplos en dos o más meses.',
          'typical performance, median across ' + row.n + ' creators with examples in two or more months.'))));
  }
  const strongest = report.themes.find(r => r.lift >= 1.2);
  const weakest = [...report.themes].reverse().find(r => r.lift <= 0.8);
  const actions = [];
  if (strongest) actions.push(t('Repite ' + strongest.topic + ' en ' + name(strongest) + '. Prueba tres piezas y compáralas con tres del mismo formato, cuenta y edad.',
    'Repeat ' + strongest.topic + ' in ' + name(strongest) + '. Test three posts against three of the same format, account and age.'));
  if (weakest) actions.push(t('Replantea ' + weakest.topic + ' en ' + name(weakest) + '. Cambia una variable, por ejemplo el gancho, y mide la mediana de vistas tras siete días.',
    'Rework ' + weakest.topic + ' in ' + name(weakest) + '. Change one variable, such as the hook, and compare median views after seven days.'));
  const volume = report.comparable.find(r => r.growth !== null && r.growth < -10 && r.after > r.before * 1.2);
  if (volume) actions.push(t('En ' + name(volume) + ' subió el volumen y bajó la mediana. Prueba mantener la frecuencia en una serie y reducirla en otra comparable, midiendo vistas por pieza y alcance total.',
    'In ' + name(volume) + ', output rose while the median fell. Keep cadence in one series and reduce it in a comparable series, measuring views per post and total reach.'));
  if (!actions.length && report.peerThemes.length && report.measured) {
    const peer = report.peerThemes[0];
    actions.push(t('Prueba ' + peer.topic + ' en ' + name(peer) + ' con tres publicaciones. Compara su mediana de vistas a siete días con las tres anteriores de la misma cuenta y formato a esa edad.',
      'Test ' + peer.topic + ' on ' + name(peer) + ' with three posts. Compare median seven-day views against the three preceding posts on the same account and format at that age.'));
  }
  if (!actions.length) actions.push(t('Antes de cambiar la estrategia, reúne ejemplos del mismo formato medidos a la misma edad. La muestra disponible todavía no sostiene una recomendación de tema.',
    'Before changing strategy, collect examples in the same format measured at the same age. The current sample does not yet support a topic recommendation.'));
  result += article(t('Qué probar primero', 'What to test first'), list(actions));
  const signals = report.themes.filter(row => row.lift >= 1.2 || row.lift <= 0.8);
  if (signals.length) {
    const top = [...signals.filter(r => r.lift >= 1.2).slice(0, 3), ...signals.filter(r => r.lift <= 0.8).slice(-3).reverse()];
    result += article(t('Qué funcionó y qué rindió por debajo', 'What worked and what underperformed'),
      paragraph(t('Múltiplo frente a la mediana de la misma cuenta, plataforma, formato y mes. 1× equivale a su rendimiento habitual.',
        'Multiple of the median for the same account, platform, format and month. 1× is typical performance.')) +
      '<ul>' + top.map(r => '<li><strong>' + escape(r.topic + ' · ' + name(r) + ' · ' + n(r.lift) + '×') + '</strong> — ' +
        escape(t(r.n + ' vídeos, ' + r.creators + ' creadores, ' + r.months + ' meses', r.n + ' videos, ' + r.creators + ' creators, ' + r.months + ' months')) +
        (r.example.title ? '<br>' + safeLink(r.example.href, r.example.title) : '') + '</li>').join('') + '</ul>');
  }
  if (report.comparable.length) {
    result += article(t('Comparación por formato · 2025–2026', 'Format comparison · 2025–2026'),
      table([t('Plataforma y formato', 'Platform and format'), t('Cuentas', 'Accounts'), t('Piezas 25/26', 'Posts 25/26'),
        t('Mediana 25/26', 'Median 25/26'), t('Cambio', 'Change'), ...(creator ? [t('Referencia del mercado', 'Market benchmark')] : [])],
      report.comparable.map(r => [name(r), r.accounts, n(r.before) + ' / ' + n(r.after), n(r.beforeMedian) + ' / ' + n(r.afterMedian),
        pct(r.growth), ...(creator ? [r.peerMedian === null ? '—' : n(r.peerMedian) + ' (n=' + r.peerCount + ')'] : [])])));
  } else {
    result += article(t('Comparación por formato', 'Format comparison'), paragraph(t(
      'Se necesitan al menos cinco vídeos medidos por año de la misma cuenta, plataforma y formato dentro de los meses comunes. Un resultado de mercado requiere tres creadores.',
      'A format needs at least five measured videos per year for the same account, platform and format within the shared months. A market result requires three creators.')));
  }
  return result + details(t('Fuentes y método', 'Sources and method'), [
    t('Sideqik, publicaciones identificadas como ajedrez con vistas disponibles. Se excluyen directos y formatos sin una métrica de vistas comparable. Las plataformas se analizan por separado.',
      'Sideqik, posts identified as chess with measured views. Streams and formats without comparable view metrics are excluded. Platforms are analysed separately.'),
    t('Para un tema se requieren cinco piezas en dos meses. En un mercado se requieren además tres creadores y cada creador pesa igual en la mediana. Las referencias individuales agregan al menos cinco creadores.',
      'A topic requires five posts across two months. Market signals also require three creators and weight them equally. Individual benchmarks aggregate at least five creators.'),
    t('Los cortes y la edad de las publicaciones pueden variar. El tema es una asociación observada. Los informes descargados contienen datos de Sideqik y se comparten solo con destinatarios autorizados.',
      'Snapshot timing and post age may vary. Topic effects are observational associations. Downloaded reports contain Sideqik data and are for authorised recipients only.')
  ]);
}
