const assert = require('node:assert/strict');
const test = require('node:test');
const shelter = require('../typhoon-shelter.js');
const works = require('../typhoon-shelter-works.js');
const fleet = require('../typhoon-shelter-fleet.js');
const { planSeaPassage } = require('../sea-passage.js');

// An inner sea opening south through a narrow mouth: '.' the shelter's water, '=' water under a high bridge, 'T' its towers,
// ':' the shelter's water under the bridge.
const parse = (rows) => {
  const grid = rows.map((row) => [...row]);
  const basin = new Set();
  const at = (r, c) => grid[r]?.[c];
  grid.forEach((row, r) => row.forEach((ch, c) => { if (ch === '.' || ch === ':' || ch === 'I') basin.add(`${r}:${c}`); }));
  const map = {
    width: grid[0].length, height: grid.length,
    kind: (r, c) => (at(r, c) === undefined ? null : at(r, c) === '#' ? 'land' : at(r, c) === 'L' ? 'bridge' : 'water'),
    span: (r, c) => (['=', ':', 'T', 'I'].includes(at(r, c)) ? { axis: 'row', tower: 'TI'.includes(at(r, c)) } : null),
  };
  const plan = { id: 'ts1', seed: 7, basin: shelter.encodeTyphoonShelterBasin(basin), entrances: [], reservePct: 20 };
  plan.entrances = shelter.suggestTyphoonShelterEntrances(plan, map);
  return { map, plan, basin, analysis: shelter.analyzeTyphoonShelter(plan, map) };
};
const MOUTH = (bridge) => [
  '####################', '####............####', '####............####', '####............####', '####............####',
  '####............####', '####............####', '####............####', '#~~~~~~~~~~~~~~~~~~#', '#~~~~~~~~~~~~~~~~~~#', '#~~~~~~~~~~~~~~~~~~#',
  bridge, '######~~~~~~~~######', '~~~~~~~~~~~~~~~~~~~~', '~~~~~~~~~~~~~~~~~~~~', '~~~~~~~~~~~~~~~~~~~~',
];

test('an inner sea behind a high bridge has a way out to sea; behind a low one it has none', () => {
  const high = parse(MOUTH('######=T====T=######'));
  assert.deepEqual(high.analysis.problems, []);
  const low = parse(MOUTH('######LLLLLLLL######'));
  assert.ok(low.analysis.problems.some((p) => ['entranceNoSea', 'noEntrance'].includes(p.code)));
});

test('the boats sail out under the bridge, between its towers, and well past it', () => {
  const { map, analysis } = parse(MOUTH('######=T====T=######'));
  const items = works.layoutTyphoonShelterWorks({ seed: 7 }, analysis, { roadDistance: () => 1, isLand: (r, c) => map.kind(r, c) === 'land' });
  const isSea = (r, c) => map.kind(r, c) === 'water' && !analysis.basin.has(`${r}:${c}`) && !analysis.breakwater.has(`${r}:${c}`);
  const passage = (start, isOpen) => planSeaPassage({ start, isSea: isOpen, span: map.span, width: map.width, height: map.height });
  const routes = fleet.planTyphoonShelterRoutes(analysis, items, isSea, { width: map.width, height: map.height, offshoreTiles: 3, passage });
  assert.ok(routes.seaRuns.length);
  routes.seaRuns.forEach((run) => {
    const under = run.filter(([r, c]) => map.span(r, c));
    assert.equal(under.length, 1);
    assert.equal(map.span(...under[0]).tower, false);
    assert.ok(run[run.length - 1][0] > 11, 'out past it');
  });
});

test('a shelter with a bridge over its own water: nothing lies or is built under it, and the lanes only cross', () => {
  const { map, analysis } = parse([
    '####################', '#..................#', '#..................#', '#..................#', '#..................#',
    '#::I::::::::::::I::#', '#..................#', '#..................#', '#..................#', '~~~~~~~~~~~~~~~~~~~~', '~~~~~~~~~~~~~~~~~~~~', '~~~~~~~~~~~~~~~~~~~~',
  ]);
  assert.deepEqual(analysis.problems, []);
  const items = works.layoutTyphoonShelterWorks({ seed: 7 }, analysis, { roadDistance: () => 1, isLand: (r, c) => map.kind(r, c) === 'land' });
  items.filter((i) => !['breakwater', 'head', 'breakwaterRoot'].includes(i.kind)).forEach((i) => assert.equal(map.span(i.row, i.col), null, i.key));
  const { slots, lanes } = works.planTyphoonShelterMooring(analysis, items);
  slots.forEach((s) => s.tiles.forEach((k) => assert.equal(map.span(...k.split(':').map(Number)), null, k)));
  lanes.forEach((k) => assert.ok(!map.span(...k.split(':').map(Number))?.tower, k));
  const north = slots.filter((s) => s.centre[0] < 5);
  const south = slots.filter((s) => s.centre[0] > 5);
  assert.ok(north.length && south.length, 'berths either side of it');
  const isSea = (r, c) => map.kind(r, c) === 'water' && !analysis.basin.has(`${r}:${c}`) && !analysis.breakwater.has(`${r}:${c}`);
  const routes = fleet.planTyphoonShelterRoutes(analysis, items, isSea, { width: map.width, height: map.height, offshoreTiles: 3 });
  slots.forEach((s) => {
    const route = fleet.typhoonShelterRouteFor(routes, s);
    assert.ok(route, s.key);
    for (let i = 2; i < route.length; i++) if (route[i][0] === 5) assert.notEqual(route[i - 1][0], 5, 'never along under the deck');
  });
});

test('a mast too tall for the bridge does not berth behind it', () => {
  const slots = Array.from({ length: 12 }, (_, i) => ({ key: `s${i}`, size: 2, tiles: [`s${i}`], airM: fleet.TYPHOON_SHELTER_FLEET.bridgeAirM }));
  const open = slots.map(({ airM, ...s }) => s);
  let tall = 0; let ketch = 0;
  for (let seed = 0; seed < 20; seed++) {
    const behind = fleet.reconcileTyphoonShelterFleet({ nextId: 1, boats: [{ id: 1, model: 'sailboat2', slot: 's0' }] }, slots, 10, { seed, leisureShare: 1 });
    assert.ok(!behind.boats.some((b) => b.model === 'sailboat2'));
    ketch += behind.boats.filter((b) => b.model === 'sailboat1').length;
    tall += fleet.reconcileTyphoonShelterFleet({ nextId: 1, boats: [] }, open, 10, { seed, leisureShare: 1 }).boats.filter((b) => b.model === 'sailboat2').length;
  }
  assert.ok(tall > 0 && ketch > 0, 'the ketch goes under');
});
