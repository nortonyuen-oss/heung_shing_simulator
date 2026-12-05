const assert = require('node:assert/strict');
const { test } = require('node:test');

// Station names, tram stop codes, light rail route numbers and the signs' colours
// (transit-station-names.js, light-rail.js, station-signs.js; docs/station-signs.md).
const names = require('../transit-station-names.js');
// the transit modules read the old-name check as a game global
global.isTransitStationAutoNamed = names.isTransitStationAutoNamed;
global.rotateDirection = (d, steps) => { const o = ['n', 'e', 's', 'w']; return o[(o.indexOf(d) + ((steps % 4) + 4)) % 4]; };
Object.assign(global, require('../metro-surface.js'), require('../tram.js'));
Object.assign(global, require('../tram-lines.js'));
const lr = require('../light-rail.js');
// metro.js is a page script only (as test/metro.test.js loads it)
const { normalizeMetroState } = new Function(`${require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'metro.js'), 'utf8')}
  return { normalizeMetroState };`)();
const { normalizeTramState } = require('../tram.js');
const { normalizeFerryState } = require('../ferry.js');
const signs = require('../station-signs.js');

const {
  isTransitStationDefaultName, computeTransitStationAutoNames, computeTramStopCodes, transitStationBaseName,
} = names;

test('a station given its old numbered name (any language) is named after its place; the player\'s is kept', () => {
  assert.equal(isTransitStationDefaultName('metro', '地鐵站 12'), true);
  assert.equal(isTransitStationDefaultName('metro', 'Metro Station 3'), true);
  assert.equal(isTransitStationDefaultName('metro', '地下鉄駅 4'), true);
  assert.equal(isTransitStationDefaultName('tram', '電車站'), true);
  assert.equal(isTransitStationDefaultName('tram', 'Tram Stop 2'), true);
  assert.equal(isTransitStationDefaultName('lightRail', 'Light Rail Stop 7'), true);
  assert.equal(isTransitStationDefaultName('ferry', '渡輪碼頭 1'), true);
  assert.equal(isTransitStationDefaultName('ferry', ''), true);
  assert.equal(isTransitStationDefaultName('metro', '太子'), false);
  assert.equal(isTransitStationDefaultName('metro', '地鐵站 12 號'), false);
  assert.equal(isTransitStationDefaultName('ferry', '地鐵站 1'), false, 'another kind\'s name is a name of the player\'s');

  const metro = normalizeMetroState({ stations: [
    { id: 'station-1', row: 1, col: 1, name: '地鐵站 1' },
    { id: 'station-2', row: 2, col: 2, name: '我嘅站' },
    { id: 'station-3', row: 3, col: 3, name: '旺角', autoName: true },
  ] });
  assert.deepEqual(metro.stations.map((s) => s.autoName === true), [true, false, true]);
  const tram = normalizeTramState({ stops: [{ id: 't1', row: 1, col: 1, name: '電車站 2' }, { id: 't2', row: 1, col: 5, name: '北角道', autoName: false }] });
  assert.deepEqual(tram.stops.map((s) => s.autoName === true), [true, false]);
  const ferry = normalizeFerryState({ piers: [{ id: 'pier-1', row: 1, col: 1, land: 'n', name: 'Ferry Pier 1' }] });
  assert.equal(ferry.piers[0].autoName, true);
  const light = lr.normalizeLightRailState({ stations: [{ id: 'lst-1', row: 1, col: 1, name: '輕鐵站 1' }, { id: 'lst-2', row: 9, col: 1, name: '屯門碼頭' }] });
  assert.deepEqual(light.stations.map((s) => s.autoName === true), [true, false]);
});

const placeOf = (map) => (row, col) => {
  for (const [name, test] of map) if (test(row, col)) return name;
  return null;
};

test('a station takes its place\'s name; two or three in one place take 北/南 or 西/東 (and 中) by how they lie', () => {
  const taiHing = { zhRoot: '大興', en: 'Tai Hing' };
  const place = () => taiHing;
  const one = computeTransitStationAutoNames('lightRail', [{ id: 'a', row: 10, col: 10 }], place);
  assert.deepEqual(one.get('a'), { zh: '大興', en: 'Tai Hing' });

  const ns = computeTransitStationAutoNames('lightRail', [{ id: 'a', row: 30, col: 10 }, { id: 'b', row: 10, col: 12 }], place);
  assert.deepEqual(ns.get('b'), { zh: '大興（北）', en: 'Tai Hing (North)' }, 'the smaller row is the north');
  assert.deepEqual(ns.get('a'), { zh: '大興（南）', en: 'Tai Hing (South)' });

  const ew = computeTransitStationAutoNames('metro', [{ id: 'a', row: 10, col: 40 }, { id: 'b', row: 11, col: 10 }, { id: 'c', row: 12, col: 25 }], place);
  assert.equal(ew.get('b').zh, '大興（西）');
  assert.equal(ew.get('c').zh, '大興（中）');
  assert.equal(ew.get('a').zh, '大興（東）');

  const four = computeTransitStationAutoNames('metro', [
    { id: 'a', row: 0, col: 0 }, { id: 'b', row: 0, col: 40 }, { id: 'c', row: 40, col: 0 }, { id: 'd', row: 40, col: 40 }, { id: 'e', row: 20, col: 20 },
  ], place);
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map((id) => four.get(id).zh), ['大興（西北）', '大興（東北）', '大興（西南）', '大興（東南）', '大興（中）']);
  assert.equal(new Set([...four.values()].map((n) => n.zh)).size, 5, 'never the same name twice');

  // different places keep their own names; a station with no place is left alone
  const mixed = computeTransitStationAutoNames('tram', [{ id: 'a', row: 1, col: 1 }, { id: 'b', row: 1, col: 90 }, { id: 'c', row: 1, col: 200 }],
    placeOf([['x', (r, c) => c < 50], ['y', (r, c) => c < 100]].map(([key, fn]) => [{ x: { zhRoot: '北角', en: 'North Point' }, y: { zhRoot: '鰂魚涌', en: 'Quarry Bay' } }[key], fn])));
  assert.equal(mixed.get('a').zh, '北角');
  assert.equal(mixed.get('b').zh, '鰂魚涌');
  assert.equal(mixed.has('c'), false);
});

test('a pier is its place\'s 碼頭 / Pier, never twice over', () => {
  assert.deepEqual(transitStationBaseName('ferry', { zhRoot: '中環', en: 'Central' }), { zh: '中環碼頭', en: 'Central Pier' });
  assert.deepEqual(transitStationBaseName('ferry', { zhRoot: '屯門碼頭', en: 'Tuen Mun Pier' }), { zh: '屯門碼頭', en: 'Tuen Mun Pier' });
  assert.deepEqual(transitStationBaseName('metro', { zhRoot: '中環', en: 'Central' }), { zh: '中環', en: 'Central' });
  const piers = computeTransitStationAutoNames('ferry', [{ id: 'p1', row: 5, col: 5 }, { id: 'p2', row: 5, col: 30 }], () => ({ zhRoot: '筲箕灣', en: 'Shau Kei Wan' }));
  assert.equal(piers.get('p1').zh, '筲箕灣碼頭（西）');
  assert.equal(piers.get('p2').en, 'Shau Kei Wan Pier (East)');
});

test('tram stop codes: eastbound odd from the west end, westbound even from the east end; N/S on a north-south street', () => {
  const codes = computeTramStopCodes([
    { id: 'mid', row: 5, col: 50, axis: 'ew' }, { id: 'west', row: 5, col: 10, axis: 'ew' }, { id: 'east', row: 6, col: 90, axis: 'ew' },
    { id: 'north', row: 20, col: 120, axis: 'ns' }, { id: 'south', row: 80, col: 120, axis: 'ns' },
  ]);
  assert.deepEqual(codes.get('west'), { forward: { code: '01E', dir: 'e' }, back: { code: '06W', dir: 'w' } });
  assert.deepEqual(codes.get('mid'), { forward: { code: '03E', dir: 'e' }, back: { code: '04W', dir: 'w' } });
  assert.deepEqual(codes.get('east'), { forward: { code: '05E', dir: 'e' }, back: { code: '02W', dir: 'w' } });
  assert.deepEqual(codes.get('north'), { forward: { code: '01S', dir: 's' }, back: { code: '04N', dir: 'n' } });
  assert.deepEqual(codes.get('south'), { forward: { code: '03S', dir: 's' }, back: { code: '02N', dir: 'n' } });
  const many = computeTramStopCodes(Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, row: 0, col: i, axis: 'ew' })));
  assert.equal(many.get('s59').forward.code, '119E', 'past 99 the code grows a digit');
});

test('light rail route numbers: 5xx short, 6xx middling, 7xx long; the lowest free; never two the same', () => {
  assert.equal(lr.pickLightRailRouteNumber(20, new Set()), '505');
  assert.equal(lr.pickLightRailRouteNumber(20, new Set(['505', '506'])), '507');
  assert.equal(lr.pickLightRailRouteNumber(90, new Set()), '610');
  assert.equal(lr.pickLightRailRouteNumber(200, new Set()), '705');
  const fullFives = new Set(Array.from({ length: 100 }, (_, i) => String(500 + i)));
  assert.equal(lr.pickLightRailRouteNumber(20, fullFives), '610', 'a full series lends the next');

  const state = lr.normalizeLightRailState({
    stations: [{ id: 'a', row: 0, col: 0 }, { id: 'b', row: 0, col: 40 }, { id: 'c', row: 0, col: 100 }, { id: 'd', row: 0, col: 220 }],
    lines: [
      { id: 'l1', name: '505綫', stationIds: ['a', 'b'] },
      { id: 'l2', name: '610綫', stationIds: ['a', 'c'] },
      { id: 'l3', name: '610綫', stationIds: ['b', 'd'] },          // an old save's twin number
      { id: 'l4', name: '屯門快綫', stationIds: ['a', 'd'] },        // the player's name, no number
      { id: 'l5', name: 'X', routeNumber: '751', stationIds: ['c', 'd'] },
    ],
  });
  assert.deepEqual(state.lines.map((l) => [l.routeNumber, l.name]), [
    ['505', '505綫'], ['610', '610綫'], ['705', '705綫'], ['706', '屯門快綫'], ['751', 'X'],
  ]);
  // kept as saved
  const again = lr.normalizeLightRailState(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(again.lines.map((l) => l.routeNumber), ['505', '610', '705', '706', '751']);
});

test('地鐵站 mosaic: a real station\'s own colour (by either name, a （北） aside), else a fixed one of the palette', () => {
  assert.equal(signs.getMetroStationMosaicColor('尖沙咀', 'station-1'), '#cfab03');
  assert.equal(signs.getMetroStationMosaicColor('太子（北）', 'station-1'), signs.METRO_STATION_MOSAIC_COLORS.太子[0]);
  assert.equal(signs.getMetroStationMosaicColor('Diamond Hill', 'station-1'), '#2b2b2b');
  const made = signs.getMetroStationMosaicColor('翠峰', 'station-7');
  assert.ok(signs.METRO_MOSAIC_PALETTE.includes(made));
  assert.equal(signs.getMetroStationMosaicColor('翠峰', 'station-7'), made, 'the same station keeps its colour');
  // lettering as the reference: black on 尖沙咀, 長沙灣, 油麻地; white on the rest
  for (const [station, text] of [['尖沙咀', '#111111'], ['長沙灣', '#111111'], ['油麻地', '#111111'], ['中環', '#ffffff'], ['金鐘', '#ffffff'], ['鑽石山', '#ffffff'], ['佐敦', '#ffffff'], ['大窩口', '#ffffff'], ['柴灣', '#ffffff']]) {
    assert.equal(signs.getMosaicTextColor(signs.METRO_STATION_MOSAIC_COLORS[station][0]), text, station);
  }
});

test('the signs show Chinese over English while a station is its place\'s, and the tram stop both ways', () => {
  global.getTransitStationAutoName = (kind, station) => (station.autoName ? { zh: '西營盤', en: 'Sai Ying Pun' } : null);
  const tram = signs.renderStationSign({ kind: 'tram', station: { id: 't', name: 'Sai Ying Pun', autoName: true }, codes: { forward: { code: '13E', dir: 'e' }, back: { code: '86W', dir: 'w' } } });
  assert.match(tram, /<strong>西營盤<\/strong><small>Sai Ying Pun<\/small>/);
  assert.match(tram, /<b>13E<\/b><small>東行<br>Eastbound<\/small>/);
  assert.match(tram, /<b>86W<\/b><small>西行<br>Westbound<\/small>/);
  const lrt = signs.renderStationSign({ kind: 'lightRail', station: { id: 'l', name: '我嘅站' }, routes: ['505', '507', '610', '614'] });
  assert.match(lrt, /<strong>我嘅站<\/strong><\/span>/, 'a name of the player\'s alone');
  assert.match(lrt, /<b>505<\/b><b>507<\/b><b>610<\/b><b>\+1<\/b>/);
  assert.doesNotMatch(lrt, /style="[^"]*color/, 'no line colours on the light rail sign');
  const pier = signs.renderStationSign({ kind: 'ferry', station: { id: 'p', name: '<b>', autoName: false }, sailings: ['尖沙咀碼頭'] });
  assert.match(pier, /&lt;b&gt;/, 'escaped');
  assert.match(pier, /往 尖沙咀碼頭/);
  delete global.getTransitStationAutoName;
});
