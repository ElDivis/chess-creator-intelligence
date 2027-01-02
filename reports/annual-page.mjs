import {officialChannels, officialView} from './annual-official.mjs';
import {publicAnnual} from './annual.mjs';
import {annualLabels, publicView} from './annual-view.mjs';

const $ = id => document.getElementById(id);
const language = $('annual-language'), market = $('annual-market'), creator = $('annual-creator'), search = $('annual-search');
const query = new URLSearchParams(location.search);
const option = (text, value) => new Option(text, value);
const normalize = text => String(text ?? '').toLowerCase().normalize('NFD').replace(/\p{M}|[^\p{L}\p{N}]/gu, '');
const labels = () => annualLabels(language.value === 'en');
const allMarkets = await fetch('/reports/annual-data.json').then(response => {
  if (!response.ok) throw Error('Annual data unavailable');
  return response.json();
}).catch(() => null);

language.value = query.get('lang') === 'en' || (query.get('lang') === null && query.get('market') === 'en') ? 'en' : 'es';
function chrome() {
  const {t} = labels();
  document.documentElement.lang = language.value;
  $('annual-heading').textContent = t('Informe 2025–2026', '2025–2026 review');
  $('annual-intro').textContent = t('Qué cambió en tu canal o mercado y qué merece la pena probar ahora.',
    'What changed for your channel or market and what is worth testing next.');
  $('label-language').textContent = t('Idioma del informe', 'Report language');
  $('label-market').textContent = t('Mercado', 'Market');
  $('label-creator').textContent = t('Buscar creador', 'Find a creator');
  $('label-scope').textContent = t('Informe', 'Report');
  $('annual-print').textContent = t('Imprimir / PDF', 'Print / PDF');
}
function options(value = '') {
  const {t} = labels();
  const key = normalize(search.value);
  const channelOptions = allMarkets[market.value].channels.filter(c => !key || normalize(c.name + (c.handle || '')).includes(key));
  creator.replaceChildren(option(t('Panorama del mercado', 'Market overview'), ''), ...channelOptions
    .sort((a, b) => a.name.localeCompare(b.name)).map(c => option(c.name, c.id)));
  creator.value = channelOptions.some(c => c.id === value) ? value : '';
  if (key && channelOptions.length === 1) creator.value = channelOptions[0].id;
  $('annual-status').textContent = key && !channelOptions.length ? t('No se encontró un creador.', 'No matching creator.') : '';
}
function render() {
  const {t, months} = labels();
  if (market.value === 'official') {
    const channels = allMarkets.official.channels.filter(c => !creator.value || c.id === creator.value);
    $('annual-title').textContent = 'Chess.com · YouTube';
    $('annual-cut').textContent = t('Canales oficiales', 'Official channels');
    $('annual-result').innerHTML = officialView(channels, language.value === 'en');
    $('annual-back').href = '/';
    history.replaceState(null, '', '?' + new URLSearchParams({market:'official',lang:language.value,creator:creator.value}));
    return;
  }
  const data = allMarkets[market.value];
  const result = publicAnnual(data, creator.value);
  $('annual-title').textContent = result.selected ? result.selected.name : data.name;
  $('annual-cut').textContent = result.months.length ? months(result.months) + ' · 2025 / 2026 · ' + result.source : result.source;
  const markets = Object.entries(allMarkets).filter(([id]) => id !== market.value && id !== 'official')
    .map(([, other]) => ({name: other.name, result: publicAnnual(other)}))
    .filter(({result: other}) => other.cohort.length >= 5 && other.months.join(',') === result.months.join(','))
    .map(({name, result: other}) => ({name, count: other.cohort.length, growth: other.growth, median: other.median}));
  $('annual-result').innerHTML = publicView(result, {en: language.value === 'en', creator: !!creator.value, markets});
  $('annual-back').href = market.value === 'es' ? '/' : '/markets/' + market.value + '/';
  const params = new URLSearchParams({market: market.value, lang: language.value});
  if (creator.value) params.set('creator', creator.value);
  history.replaceState(null, '', '?' + params);
}
chrome();
if (!allMarkets || !Object.keys(allMarkets).length) {
  $('annual-status').textContent = labels().t('Los datos del informe no están disponibles.', 'Report data is unavailable.');
  $('annual-controls').hidden = true;
} else {
  allMarkets.official = {name:'Chess.com · YouTube', channels:officialChannels(allMarkets)};
  market.replaceChildren(...Object.entries(allMarkets).map(([id, entry]) => option(entry.name, id)));
  if (Object.hasOwn(allMarkets,query.get('market'))) market.value = query.get('market');
  options(query.get('creator'));
  render();
  market.addEventListener('change', () => { search.value = ''; options(); render(); });
  search.addEventListener('input', () => { options(creator.value); render(); });
  creator.addEventListener('change', render);
  language.addEventListener('change', () => { chrome(); options(creator.value); render(); });
  $('annual-controls').addEventListener('submit', event => event.preventDefault());
  $('annual-print').disabled = false;
  $('annual-print').addEventListener('click', () => window.print());
}
