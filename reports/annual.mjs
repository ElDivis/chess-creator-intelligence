const sum = values => values.reduce((total, value) => total + value, 0);
const valid = value => Number.isFinite(value) && value >= 0;
const change = (a, b) => a > 0 ? (b / a - 1) * 100 : null;
const group = (rows, key) => {
  const groups = new Map();
  for (const row of rows) {
    const id = key(row);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  return groups;
};
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (!sorted.length) return null;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function pairedMonths(keys, first = 2025, last = 2026) {
  const available = new Set(keys);
  return Array.from({length: 12}, (_, i) => String(i + 1).padStart(2, '0'))
    .filter(month => available.has(first + '-' + month) && available.has(last + '-' + month));
}

// Title cues generate hypotheses. The selected breakout feed has no denominator.
const cues = [
  ['faustino', /\bfaustino\b/],
  ['magnus', /\b(magnus|carlsen)\b/],
  ['sacrifice', /sacrific/],
  ['traps', /trampa|truco|apertura/],
  ['errors', /error|errores|equivoc/],
  ['mate', /\bmate\b/],
  ['endgame', /\bfinal(es)?\b/]
];

function marketIdeas(market, creatorId, independent) {
  const people = new Map(independent.map(row => [row.id, row]));
  const category = people.get(creatorId)?.category;
  const samples = new Map();
  for (const post of market.examples || []) {
    const peer = people.get(post.creatorId);
    if (!peer || peer.id === creatorId || !(post.breakout >= 2) || !post.url) continue;
    const title = String(post.title).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    for (const [cue, pattern] of cues) {
      if (!pattern.test(title)) continue;
      const key = cue + ':' + post.format;
      if (!samples.has(key)) samples.set(key, {cue, format: post.format, channels: new Map()});
      const {channels} = samples.get(key);
      const current = channels.get(peer.id);
      if (!current || current.breakout < post.breakout) {
        channels.set(peer.id, {...post, name: peer.name, same: !!category && peer.category === category});
      }
    }
  }
  const options = [];
  for (const {cue, format, channels} of samples.values()) {
    if (channels.size < 2) continue;
    const posts = [...channels.values()].sort((a,b) => Number(b.same) - Number(a.same) || b.breakout - a.breakout);
    options.push({cue, format, posts: posts.slice(0, 2), matches: posts.filter(p => p.same).length});
  }
  options.sort((a,b) => b.matches - a.matches || b.posts[1].breakout - a.posts[1].breakout);
  const used = new Set();
  return options.filter(item => {
    if (used.has(item.format)) return false;
    used.add(item.format);
    return true;
  });
}

export function publicAnnual(market, creatorId = '') {
  const channels = market.channels || [];
  const months = market.months || [];
  const independent = channels.filter(channel => !channel.reference);
  const covered = row => ['complete', 'revised_counters'].includes(row?.coverage) && valid(row.views);
  const available = channel => {
    const lookup = (year, month) => (channel['months' + year] || []).find(row => row.month === Number(month));
    const entries = months.map(month => [lookup(2025, month), lookup(2026, month)]);
    if (!entries.length || !entries.flat().every(covered)) return null;
    const before = sum(entries.map(([row]) => row.views));
    const after = sum(entries.map(([, row]) => row.views));
    const differences = entries.map(([a, b], i) => ({month: months[i], before: a.views, after: b.views, delta: b.views - a.views}));
    const counter = (index, field) => {
      const values = entries.map(pair => pair[index][field]);
      const accepts = field === 'subs' ? Number.isFinite : valid;
      return values.every(accepts) ? sum(values) : null;
    };
    return {id: channel.id, name: channel.name, category: channel.category,
      before, after, delta: after - before, growth: change(before, after), differences,
      revised: entries.some(pair => pair.some(row => row.coverage === 'revised_counters')),
      rising: differences.filter(row => row.delta > 0).length,
      uploads: [counter(0, 'uploads'), counter(1, 'uploads')],
      subscribers: [counter(0, 'subs'), counter(1, 'subs')]};
  };
  const cohort = independent.map(available).filter(Boolean);
  const selected = channels.find(channel => channel.id === creatorId);
  const creator = selected ? available(selected) : null;
  const peers = cohort.filter(row => row.id !== creatorId && row.growth !== null);
  const category = peers.filter(row => row.category === creator?.category);
  const benchmark = category.length >= 5 ? category : peers;
  const peerExamples = creator ? [...benchmark].filter(row => row.before > 0 && creator.before > 0)
    .sort((a, b) => Math.abs(Math.log(a.before / creator.before)) - Math.abs(Math.log(b.before / creator.before)))
    .slice(0, 3) : [];
  const before = sum(cohort.map(row => row.before)), after = sum(cohort.map(row => row.after));
  const monthly = months.map(month => {
    const deltas = cohort.map(row => row.differences.find(item => item.month === month));
    return {month, before: sum(deltas.map(row => row.before)), after: sum(deltas.map(row => row.after)), delta: sum(deltas.map(row => row.delta))};
  });
  const biggest = [...cohort].sort((a, b) => b.delta - a.delta);
  const gain = sum(cohort.map(row => Math.max(0, row.delta)));
  return {months, ideas: marketIdeas(market, creatorId, independent), examplesAsOf: market.examplesAsOf, source: market.source || 'vidIQ', roster: independent.length, cohort, creator, selected, before, after, monthly, peerExamples,
    growth: change(before, after), median: median(peers.map(row => row.growth)),
    benchmark: benchmark.length >= 5 ? {n: benchmark.length, sameCategory: benchmark === category,
      median: median(benchmark.map(row => row.growth))} : null,
    topTwoShare: cohort.length >= 5 && gain > 0 ? sum(biggest.slice(0, 2).map(row => Math.max(0, row.delta))) / gain : null,
    examples: (market.examples || []).filter(row => creatorId ? row.creatorId === creatorId : independent.some(channel => channel.id === row.creatorId))
      .sort((a, b) => b.breakout - a.breakout).slice(0, 3)};
}

export function sideqikCreators(db, market) {
  const entries = new Map();
  for (const key of Object.keys(db.months).filter(key => /^202[56]-/.test(key)).sort()) {
    for (const row of db.months[key].rows) {
      if (market !== 'ALL' && row.market !== market) continue;
      const existing = entries.get(row.n);
      entries.set(row.n, {
        name: row.n, label: row.alias?.name || row.channel || row.n,
        search: [existing?.search, row.n, row.alias?.name, row.channel, ...new Set(row.ps.map(p => p[1]))].filter(Boolean).join(' ')
      });
    }
  }
  return [...entries.values()].sort((a, b) => a.label.localeCompare(b.label));
}

export function sideqikAnnual(db, {market = 'ALL', creatorId = '', network = ''} = {}) {
  const keys = Object.keys(db.months);
  const months = pairedMonths(keys);
  const edition2026 = keys.filter(key => /^2026-/.test(key)).map(key => key.slice(5)).sort();
  const observations = new Map();
  for (const key of [...keys].sort()) {
    const year = key.slice(0, 4), month = key.slice(5);
    if (year === '2025' ? !months.includes(month) : year !== '2026') continue;
    for (const row of db.months[key].rows) {
      if (market !== 'ALL' && row.market !== market) continue;
      for (const p of row.ps) {
        const [topic, account, platform, date, href, format, views] = p;
        if (topic < 0 || !Number.isInteger(topic) || !valid(views) || !account ||
            !platform || /^(Directo|unknown|text|Imagen|Historia)/i.test(format || 'unknown') ||
            (network && platform !== network) || !Number.isFinite(date) ||
            new Date(date * 1000).toISOString().slice(0, 7) !== key) continue;
        const id = JSON.stringify([row.n, platform, account.toLowerCase(), href || [date, p[12] || '', format]]);
        const post = {creator: row.n, account: account.toLowerCase(), platform, year, month,
          format, views, title: p[12] || '', topic: db.topics[topic], href};
        if (!observations.has(id) || views > observations.get(id).views) observations.set(id, post);
      }
    }
  }
  const posts = [...observations.values()];
  const own = posts.filter(p => !creatorId || p.creator === creatorId);
  const contentKey = p => JSON.stringify([p.platform, p.format]);
  const accountKey = p => JSON.stringify([p.creator, p.account, p.platform, p.format]);
  const marketCells = group(posts, contentKey);
  const comparable = [];
  for (const [key, items] of group(own, contentKey)) {
    const scope = group(items.filter(p => months.includes(p.month)), accountKey);
    const repeated = [...scope.values()].map(rows => [rows.filter(p => p.year === '2025'), rows.filter(p => p.year === '2026')])
      .filter(pair => pair.every(period => period.length >= 5));
    const creators = new Set(repeated.map(pair => pair[1][0].creator)).size;
    if (!repeated.length || !creatorId && creators < 3) continue;
    const [before, after] = [0, 1].map(index => repeated.flatMap(pair => pair[index]));
    const beforeMedian = median(before.map(p => p.views)), afterMedian = median(after.map(p => p.views));
    const peerAccounts = [...group(marketCells.get(key).filter(p => p.year === '2026' && months.includes(p.month) && p.creator !== creatorId), accountKey).values()]
      .filter(rows => rows.length >= 5)
      .map(rows => ({creator: rows[0].creator, med: median(rows.map(p => p.views))}));
    const peers = [...group(peerAccounts, row => row.creator).values()].map(rows => median(rows.map(row => row.med)));
    comparable.push({platform: after[0].platform, format: after[0].format, accounts: repeated.length,
      creators, before: before.length, after: after.length,
      beforeMedian, afterMedian, growth: change(beforeMedian, afterMedian), peerCount: peers.length,
      peerMedian: creatorId && peers.length >= 5 ? median(peers) : null});
  }
  const normalized = [];
  for (const rows of group(posts.filter(p => p.year === '2026'), p => JSON.stringify([accountKey(p), p.month])).values()) {
    if (rows.length < 5) continue;
    const baseline = median(rows.map(p => p.views));
    if (baseline <= 0) continue;
    normalized.push(...rows.filter(p => p.topic).map(p => ({...p, lift: p.views / baseline})));
  }
  const themes = [], peerThemes = [];
  for (const rows of group(normalized, p => JSON.stringify([contentKey(p), p.topic])).values()) {
    if (creatorId && market !== 'ALL' && market !== 'OT') {
      const peers = group(rows.filter(p => p.creator !== creatorId), p => p.creator);
      const medians = [...peers.values()].filter(items => new Set(items.map(p => p.month)).size >= 2)
        .map(items => median(items.map(p => p.lift)));
      const lift = median(medians);
      if (medians.length >= 5 && lift >= 1.2) {
        const {platform, format, topic} = rows[0];
        peerThemes.push({platform, format, topic, lift, n: medians.length});
      }
    }
    const selected = creatorId ? rows.filter(p => p.creator === creatorId) : rows;
    const creators = group(selected, p => p.creator);
    const distinctMonths = new Set(selected.map(p => p.month)).size;
    if (selected.length < 5 || distinctMonths < 2 || (!creatorId && creators.size < 3)) continue;
    const lift = median([...creators.values()].map(p => median(p.map(x => x.lift))));
    const [example] = [...selected].sort((a, b) => Math.abs(a.lift - lift) - Math.abs(b.lift - lift));
    themes.push({platform: example.platform, format: example.format, topic: example.topic,
      n: selected.length, creators: creators.size, months: distinctMonths, lift, example});
  }
  const selectedPosts = own.filter(p => p.year === '2026');
  const in2026 = [...new Set(selectedPosts.map(p => p.month))].sort();
  return {months, in2026, edition2026, peerThemes: peerThemes.sort((a,b) => b.lift - a.lift), comparable: comparable.sort((a, b) => b.after - a.after),
    themes: themes.sort((a, b) => b.lift - a.lift), measured: selectedPosts.length,
    creators: new Set(selectedPosts.map(p => p.creator)).size};
}
