import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {median, pairedMonths, publicAnnual, sideqikAnnual, sideqikCreators} from './annual.mjs';
import {publicView, sideqikView} from './annual-view.mjs';

const publicData = JSON.parse(readFileSync(new URL('./annual-data.json', import.meta.url), 'utf8'));

test('DivisTV uses matched public months, named public peers and traceable examples', () => {
  const market = publicData.es;
  const divis = market.channels.find(row => row.name === 'DivisTV');
  const data = publicAnnual(market, divis.id);
  assert.ok(data.creator);
  assert.equal(data.creator.before, data.creator.differences.reduce((sum, month) => sum + month.before, 0));
  assert.equal(data.creator.after, data.creator.differences.reduce((sum, month) => sum + month.after, 0));
  assert.ok(data.cohort.every(row => row.differences.length === data.months.length));
  assert.ok(data.peerExamples.every(row => row.id !== divis.id));
  assert.ok(data.examples.every(row => row.creatorId === divis.id));
  assert.match(publicView(data, {creator:true}), /Qué haría ahora/);
  assert.match(publicView(data, {creator:true,en:true}), /Public peer channels/);
  assert.match(publicView(publicAnnual({channels:[]}), {en:true}), /Insufficient comparable coverage/);
});

function fixture(months = ['2025-01','2026-01','2026-02','2026-11']) {
  return {topics:['Recap','Tutorial'],months:Object.fromEntries(months.map(key => {
    const rows = ['A','B','C','D','E','F'].map((name, j) => {
      const account = name.toLowerCase();
      const ps = Array.from({length:10}, (_, i) => {
        const date = Date.parse(key+'-02T00:00:00Z') / 1000 + i;
        const href = 'https://example.test/' + [name,key,i].join('/');
        const view = (i < 5 ? 100 : 400) * (j+1) * (key.startsWith('2026') ? 2 : 1);
        return [i < 5 ? 0 : 1, account, 'youtube', date, href, 'Vídeo', view, null, null, null, null, null, 'Original <title>'];
      });
      ps.push([...ps[0]], [0, account, 'youtube', ps[0][3], 'https://example.test/live', 'Directo', 1e9],
        [0, account,'youtube', ps[0][3], 'https://example.test/bad', 'Vídeo', null],
        [0, account,'youtube', ps[0][3], 'https://example.test/image', 'Imagen', 1e9]);
      return {n:name, market:'ES', ps};
    });
    rows.push({n:'Separate market',market:'DE',ps:[]});
    return [key,{rows}];
  }))};
}

test('Sideqik analyses measured clips, benchmarks other creators and separates formats', () => {
  const db = fixture();
  const report = sideqikAnnual(db,{creatorId:'A',market:'ES'});
  assert.deepEqual(report.months,['01']);
  assert.deepEqual(report.in2026,['01','02','11']);
  assert.equal(report.measured,30);
  assert.equal(report.comparable.length,1);
  assert.equal(report.comparable[0].before,10);
  assert.equal(report.comparable[0].after,10);
  assert.equal(report.comparable[0].growth,100);
  assert.equal(report.comparable[0].peerCount,5);
  assert.equal(report.comparable[0].peerMedian,2000);
  assert.equal(report.themes[0].topic,'Tutorial');
  assert.equal(report.themes[0].lift,1.6);
  assert.equal(report.themes[1].lift,0.4);
  assert.ok(report.themes.every(row=>row.example.creator==='A'));
  const html = sideqikView(report,{creator:true});
  assert.match(html,/Diciembre de 2026 pendiente/);
  assert.match(html,/Original &lt;title&gt;/);
  assert.doesNotMatch(html,/example\.test\/B\//);
});

test('coverage expands with December and gaps stay missing', () => {
  const db = fixture(['2025-01','2025-12','2026-01','2026-12']);
  assert.deepEqual(pairedMonths(Object.keys(db.months)),['01','12']);
  const full = sideqikAnnual(db,{market:'ES'});
  assert.equal(full.creators,6);
  assert.deepEqual(full.comparable.map(x=>[x.before,x.after,x.accounts]),[[120,120,6]]);
  assert.doesNotMatch(sideqikView(full),/pendiente/);
  assert.equal(sideqikAnnual(db,{market:'DE'}).measured,0);
  assert.equal(sideqikAnnual(db,{market:'DE'}).comparable.length,0);
  assert.equal(sideqikAnnual(db,{network:'instagram'}).comparable.length,0);
  assert.equal(sideqikCreators(db,'ES').length,6);
  assert.equal(median([]),null);
});

test('a late or small sample does not generate an annual recommendation', () => {
  const db = fixture(['2026-01']);
  const result = sideqikAnnual(db,{market:'ES'});
  assert.equal(result.measured,60);
  assert.equal(result.themes.length,0);
  assert.equal(result.comparable.length,0);
  assert.match(sideqikView(result,{en:true}), /No months are available in both years/);
  const tiny = fixture();
  Object.values(tiny.months).forEach(month => {month.rows=month.rows.slice(0,1)});
  assert.equal(sideqikAnnual(tiny,{market:'ES'}).comparable.length,0);
  assert.equal(sideqikAnnual(tiny,{market:'ES'}).themes.length,0);
});

test('market examples require different peer channels in the same format', () => {
  const channels = ['self','other','third'].map(id => ({id, name:id}));
  const post = (creatorId, format='Largo') => ({creatorId, format, title:'Faustino Oro', breakout:3, url:'https://example.test/'+creatorId});
  const examples = [post('self'),post('other'),post('other'),post('third','Short')];
  assert.equal(publicAnnual({channels,examples},'self').ideas.length,0);
  examples.push(post('third'));
  const r = publicAnnual({channels,examples},'self');
  assert.deepEqual(r.ideas[0].posts.map(p=>p.name),['other','third']);
});

test('Sideqik market suggestions exclude the creator and carry only aggregates', () => {
  const db = fixture();
  const result = () => sideqikAnnual(db,{creatorId:'A',market:'ES'});
  assert.equal(result().peerThemes[0].n,5);
  assert.equal(result().peerThemes[0].lift,1.6);
  assert.doesNotMatch(JSON.stringify(result().peerThemes),/example.test/);
  for (const month of Object.values(db.months)) month.rows = month.rows.slice(0,5);
  assert.deepEqual(result().peerThemes,[]);
});

import {officialView, review} from './annual-official.mjs';
test('annual reports use the current official dataset, exact year ends and a single team when filtered',()=>{
  const read = name=>JSON.parse(readFileSync(new URL('../official-youtube/'+name,import.meta.url)));
  const data=read('data.json'), outliers=read('outliers.json');
  const es=data.channels.find(c=>c.market==='ES' && c.role==='main');
  const result=review(es);
  assert.equal(result.after.views,128395491);
  assert.equal(result.after.subscribers,59000);
  assert.equal(result.close[1].subscribers,30000);
  assert.equal(review({...es,daily:es.daily.slice(0,100)}).growth,null);
  const html=officialView(data,outliers,['ES']);
  assert.match(html,/Chesscom Eventos en Español/);
  assert.doesNotMatch(html,/Chesscom India Events|undefined|NaN/);
  assert.match(officialView(data,outliers,[...new Set(data.channels.map(c=>c.market))],true),/Is the network growing/);
});
