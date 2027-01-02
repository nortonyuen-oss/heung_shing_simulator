const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ferry = require('../ferry.js');

const { FERRY, FERRY_JETFOIL, FERRY_STAR, ferryVesselPointAt, ferryCycleMinutes, ferryArrivalsAt, ferryOffMapLegs } = ferry;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const pier = { row: 1, col: 4, land: 'n' };
const water = (r, c) => r >= 2 && r < 30 && c >= 0 && c < 10;
const route = ferry.findFerryPath(pier, { goalTiles: [[29, 3], [29, 4], [29, 5]] }, water, 30, 10);
const legs = ferryOffMapLegs(pier, route, 's', 60, null, FERRY_JETFOIL);

function world() {
  const context = vm.createContext({ console, MAP_WIDTH: 12, MAP_HEIGHT: 30, WATER: 5, GAME_DAY_START_MINUTES: 360 });
  vm.runInContext(`
    var mapData = Array.from({ length: 30 }, (_, r) => Array(12).fill(r < 6 ? 1 : 5));
    function isInsideMap(r, c) { return r >= 0 && c >= 0 && r < 30 && c < 12; }
    function t(key) { return key; }
    var city = { population: 40000 };
    var transport = { company: { cash: 10000, cashFraction: 0 }, ferry: null };
    function getTransportExpansionState() { return transport; }
    function isTransportExpansionActive() { return true; }
  `, context);
  ['region-connections.js', 'ferry.js'].forEach((file) => vm.runInContext(read(file), context, { filename: file }));
  vm.runInContext(`getFerryState().piers.push({ id: 'pier-1', row: 5, col: 4, land: 'n', name: '上環', waiting: 0, stormBacklog: 0 });`, context);
  return (code) => vm.runInContext(code, context);
}

test('a jetfoil leaves on her hull, flies, and settles again to back onto her berth', () => {
  const at = (t) => ferryVesselPointAt(legs, t, 0);
  assert.equal(at(1).state, 'alongside');
  const slow = FERRY_JETFOIL.harbourTiles / FERRY.speedTilesPerMinute;
  assert.equal(at(FERRY.dwellMinutes + slow - 0.1).foil, undefined, 'afloat near the pier');
  assert.equal(at(FERRY.dwellMinutes + slow + 0.1).foil, true, 'then up on her foils');
  const a = at(FERRY.dwellMinutes + slow + 1); const b = at(FERRY.dwellMinutes + slow + 2);
  assert.ok(Math.abs(Math.hypot(b.r - a.r, b.c - a.c) - FERRY_JETFOIL.speedTilesPerMinute) < 1e-9);
  const cycle = ferryCycleMinutes(legs);
  const home = at(cycle - 0.2);
  assert.equal(home.astern, true);
  assert.equal(home.foil, undefined);
  assert.ok(at(cycle - slow - 1).foil);
});

test('her timetable adds up: each berthing falls where she is there', () => {
  const cycle = ferryCycleMinutes(legs);
  assert.equal(legs.offMapMinutes, (2 * 60) / FERRY_JETFOIL.speedTilesPerMinute);
  const calls = ferryArrivalsAt(legs, 0, cycle + 0.01, [0]);
  assert.deepEqual(calls.map((c) => c.pier), [1, 0]);
  assert.equal(ferryVesselPointAt(legs, calls[0].t, 0).state, 'offMap');
  // she never jumps
  for (let t = 0, last = null; t < cycle; t += 0.05) {
    const p = ferryVesselPointAt(legs, t, 0);
    if (last && p.state !== 'offMap') assert.ok(Math.hypot(p.r - last.r, p.c - last.c) < 0.2, `at ${t}`);
    last = p;
  }
  // a Star Ferry on the same water takes longer
  assert.ok(ferryCycleMinutes(ferryOffMapLegs(pier, route, 's', 60)) > cycle);
});

test('澳門 is offered to ferries from any side, and to no bus or train', () => {
  const ev = world();
  for (const side of ['n', 'e', 's', 'w']) {
    assert.equal(ev(`getFerryDestinations('${side}').at(-1).id`), 'macau');
    assert.ok(!ev(`getRegionDestinations()['${side}'].some((d) => d.id === 'macau')`));
  }
  assert.equal(ev(`getRegionDestinationName('macau', 'zhHant')`), '澳門');
  assert.equal(ev(`getRegionDestinationName('macau', 'en')`), 'Macau');
});

test('the other ports of the Greater Bay Area are the 港澳碼頭\'s alone; the far ones take longer and cost more', () => {
  const ev = world();
  const ports = ev(`getFerryDestinations('s', { kind: 'macau' }).map((d) => d.id)`);
  assert.deepEqual([...ports].slice(-6), [...ferry.FERRY_JETFOIL_DESTINATIONS].sort((a, b) => ports.indexOf(a) - ports.indexOf(b)));
  assert.equal(ev(`getFerryDestinations('s').filter((d) => FERRY_JETFOIL_DESTINATIONS.includes(d.id)).length`), 1);
  for (const id of ferry.FERRY_JETFOIL_DESTINATIONS) {
    assert.equal(ev(`getFerryRouteClass({ offMap: { destination: '${id}' } }).id`), 'jetfoil');
    assert.notEqual(ev(`getRegionDestinationName('${id}', 'en')`), id);
  }
  const factor = (id) => ev(`getFerryRouteFareFactor({ offMap: { side: 's', destination: '${id}' } })`);
  assert.ok(factor('shekou') < factor('zhuhai') && factor('zhuhai') < factor('macau') && factor('macau') < factor('shunde'));
});

test('a route to 澳門 is sailed by a jetfoil: her price, load and fare', () => {
  const ev = world();
  assert.ok(ev(`openFerryOffMapRoute(getFerryState().piers[0], getFerrySeaExitNear(29, 4), 'macau').ok`));
  ev(`var r = getFerryState().routes[0]; buyFerry(r.id);`);
  assert.equal(ev('transport.company.cash'), 10000 - FERRY_JETFOIL.vesselPrice);
  assert.equal(ev('getFerryRouteFareFactor(r)'), 4);
  assert.deepEqual(ferry.ferryBerthing(100, 900, FERRY_JETFOIL), { alighting: 100, boarding: FERRY_JETFOIL.capacity, revenue: 100 * FERRY_JETFOIL.fare });
  // a round trip by day: the riders land, pay, and the queue boards up to her load
  ev(`getFerryState().piers[0].waiting = 900; r.offMap.waiting = 50; getFerryState().vessels[0].phase = 0; berthFerries(getFerryState(), 180, 180 + 2 * ferryCycleMinutes(getFerryRouteLegs(r)));`);
  assert.ok(ev('r.monthToDatePassengers') >= FERRY_JETFOIL.capacity);
  assert.ok(Math.abs(ev('r.monthToDateRevenue') - ev('r.monthToDatePassengers') * FERRY_JETFOIL.fare * 4) < 1e-6);
  // a save keeps it as any route off the map
  assert.equal(ev('normalizeFerryState(JSON.parse(JSON.stringify(getFerryState()))).routes[0].offMap.destination'), 'macau');
});

test('a route turned to 澳門 exchanges its fleet, and back again', () => {
  const ev = world();
  ev(`openFerryOffMapRoute(getFerryState().piers[0], getFerrySeaExitNear(29, 4)); var r = getFerryState().routes[0]; buyFerry(r.id); buyFerry(r.id);`);
  const before = ev('transport.company.cash');
  ev(`setFerryRouteOffMapDestination(r.id, 'macau')`);
  assert.equal(ev('getFerryRouteVessels(r).length'), 1);
  assert.equal(ev('getFerryRouteVessels(r)[0].purchasePrice'), FERRY_JETFOIL.vesselPrice);
  assert.equal(ev('transport.company.cash'), before + FERRY_STAR.vesselPrice - FERRY_JETFOIL.vesselPrice, 'two ferries sold at half price');
  ev(`transport.company.cash = 0; setFerryRouteOffMapDestination(r.id, 'generic')`);
  assert.equal(ev('getFerryRouteVessels(r)[0].purchasePrice'), FERRY_STAR.vesselPrice);
});

test('her pictures: four true sides afloat and four on her foils, by day and by night', () => {
  const { getTyphoonShelterBoatHeadings } = require('../typhoon-shelter-assets.js');
  for (const id of [FERRY_JETFOIL.objectId, FERRY_JETFOIL.foilObjectId]) {
    const headings = getTyphoonShelterBoatHeadings(id);
    for (const [facing, view] of [['se', 'a'], ['nw', 'b'], ['sw', 'c'], ['ne', 'd']]) {
      assert.deepEqual(headings[facing], [{ id: `${id}_${view}`, mirrored: false }]);
      for (const lit of ['', '__lit']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'Models/typhoonShelter', `ts_${id}_${view}${lit}.png`)));
    }
  }
});

test('the spray comes in as she rises and goes as she settles', () => {
  const context = vm.createContext({ Math, Map, Number, Object, TILE_WIDTH: 100, TILE_HEIGHT: 50, localStorage: { getItem: () => null } });
  context.module = { exports: {} };
  vm.runInContext(read('water-effects.js'), context);
  const { easeFoilWake, FOIL_WAKE, getFoilWakeGeometry } = context.module.exports;
  const wake = { foil: true };
  assert.ok(Math.abs(easeFoilWake(wake, FOIL_WAKE.riseMs / 2) - 0.5) < 1e-9);
  assert.equal(easeFoilWake(wake, 5000), 1);
  wake.foil = false;
  assert.equal(easeFoilWake(wake, 5000), 0);
  // the stern lies inside each texture
  for (const kind of ['trail', 'down', 'up']) {
    const g = getFoilWakeGeometry(kind);
    assert.ok(g.originX > 0 && g.originX < g.width && g.originY > 0 && g.originY < g.height, kind);
  }
});

test('出海口: the framed stretches are the edge water a pier can sail to; a box opens its own destination', () => {
  const ev = world();
  ev(read('ferry-ui.js'));
  ev(read('ferry-sea-exits.js'));
  // a wall down column 8, and the south-east corner beyond it cut off from the pier
  ev(`for (let r = 6; r < 30; r++) mapData[r][8] = 1;`);
  ev(`var found = listFerrySeaExits(getFerryState().piers[0]);`);
  assert.equal(ev(`found.tiles.every(([r, c]) => mapData[r][c] === 5 && c < 8)`), true);
  assert.deepEqual([...ev(`found.sites.map((s) => s.side).sort()`)], ['s', 'w']);
  const boxes = ev(`found.sites.find((s) => s.side === 's').boxes`);
  assert.deepEqual([...boxes.map((b) => b.destination)], ['generic', 'macau']);
  assert.notEqual(boxes[0].color, boxes[1].color, 'a ferry and a jetfoil in different colours');
  ev(`ferryRouteDraft = 'pier-1'; var site = found.sites.find((s) => s.side === 's');`);
  assert.equal(ev(`getFerrySeaExitPier().id`), 'pier-1');
  assert.ok(ev(`startFerryOffMapRoute(getFerrySeaExitPier(), { side: site.side, row: site.row, col: site.col }, 'macau')`));
  assert.equal(ev(`getFerryState().routes[0].offMap.destination`), 'macau');
  assert.equal(ev(`getFerryRouteVessels(getFerryState().routes[0]).length`), 1);
  assert.equal(ev(`getFerrySeaExitPier()`), null, 'the draft is done: the boxes go');
  // the next route from this pier: 澳門 shown as taken
  assert.equal(ev(`listFerrySeaExits(getFerryState().piers[0]).sites[0].boxes.find((b) => b.destination === 'macau').open`), true);
});
