const assert = require('node:assert/strict');
const test = require('node:test');
const fleet = require('../typhoon-shelter-fleet.js');
const { TYPHOON_SHELTER_TOUR: T, planTyphoonShelterCruise, typhoonShelterTourRoute, pickTyphoonShelterTourHome } = require('../typhoon-shelter-tour.js');

// a straight north shore ten tiles deep, sea south of it, an island in the way
const SIZE = { width: 120, height: 80 };
const inside = (r, c) => r >= 0 && c >= 0 && r < SIZE.height && c < SIZE.width;
const island = (r, c) => r >= 12 && r < 18 && c >= 50 && c < 56;
const isSea = (r, c) => inside(r, c) && r >= 10 && !island(r, c);
const slot = { key: '5:20', size: 2, centre: [5, 20.5], tiles: ['5:20', '5:21'], axis: 'e' };
const geometry = () => {
  const route = [[5, 20.5], [6, 20], [7, 20], [8, 20], [9, 20], [10, 20], [11, 20]];
  const basin = new Set();
  for (let r = 4; r < 10; r++) for (let c = 18; c < 24; c++) basin.add(`${r}:${c}`);
  return { key: 'g', slots: [slot], basin, isSea, size: SIZE, routeBySlot: new Map([[slot.key, { route, length: fleet.typhoonShelterRouteLength(route) }]]) };
};

test('her cruise is one unbroken way over open sea, off the shore, with few turns', () => {
  const path = planTyphoonShelterCruise([10, 20], isSea, SIZE);
  assert.ok(path.length > T.cruiseTiles * 0.8 && path.length <= T.cruiseTiles + 1, `${path.length} tiles`);
  let turns = 0;
  path.forEach(([r, c], i) => {
    assert.ok(isSea(r, c), `${r}:${c}`);
    if (i) assert.equal(Math.abs(r - path[i - 1][0]) + Math.abs(c - path[i - 1][1]), 1, `step ${i}`);
    if (i > 1 && (r - path[i - 1][0] !== path[i - 1][0] - path[i - 2][0] || c - path[i - 1][1] !== path[i - 1][1] - path[i - 2][1])) turns += 1;
  });
  assert.ok(turns <= 5, `${turns} turns`);
  assert.equal(new Set(path.map(String)).size, path.length, 'never over the same water on the way out');
  const [r] = path[path.length - 1];
  assert.ok(r - 10 >= T.shoreTiles[0] - 1 && r < SIZE.height - T.edgeTiles, `anchored ${r - 10} tiles off`);
  assert.deepEqual(planTyphoonShelterCruise([10, 20], isSea, SIZE), path, 'the same every time it is asked');
});

test('no sea, or only a pond: she stays in', () => {
  assert.deepEqual(planTyphoonShelterCruise([5, 5], isSea, SIZE), []);
  const pond = (r, c) => r >= 10 && r < 13 && c >= 20 && c < 23;
  assert.deepEqual(planTyphoonShelterCruise([10, 20], pond, SIZE), []);
  const g = { ...geometry(), isSea: pond };
  assert.equal(typhoonShelterTourRoute(g, slot.key, SIZE), null);
  assert.equal(fleet.getTyphoonShelterBoatRoute(g, { model: T.objectId, slot: slot.key }, 3).length, 0);
});

test('her day: berthed at dawn, sailing by day, at anchor in sight, home by lamplight, never jumping', () => {
  const g = geometry();
  const boat = { id: 9, model: T.objectId, slot: slot.key };
  const plan = { id: 'ts1', seed: 7, fleet: { nextId: 10, boats: [boat] } };
  const day = 4;
  const at = (h) => day * 1440 + h * 60;
  const route = fleet.getTyphoonShelterBoatRoute(g, boat, day);
  assert.equal(fleet.getTyphoonShelterBoatRoute(g, boat, day), route, 'planned once a day');
  const times = fleet.typhoonShelterFleetSchedule(plan, (b) => fleet.getTyphoonShelterBoatRoute(g, b, day)?.length, day).get(9);
  const state = (env) => fleet.typhoonShelterBoatState(boat, route.length, env, { seed: 7, times });
  assert.equal(state(at(8)).mode, 'moored');
  assert.equal(state(at(11)).mode, 'out');
  assert.equal(state(at(20)).mode, 'in');
  assert.equal(state(at(22)).mode, 'moored');
  let last = 0; let anchored = 0; let farthest = 0;
  for (let env = at(8); env <= at(23); env += 5) {
    const st = state(env);
    assert.ok(Math.abs(st.distance - last) <= 0.3 * 5 + 1e-6, `jump at ${env - day * 1440}`);
    last = st.distance; farthest = Math.max(farthest, last);
    if (st.mode === 'away') anchored += 5;
  }
  assert.ok(Math.abs(farthest - route.length) < 1.6 && anchored >= 60, `${anchored} minutes at anchor`);
  // a storm signal: she turns back at once, and does not go out in one
  const storm = { holds: [{ from: at(11), until: null }], standbys: [] };
  const held = (env) => fleet.typhoonShelterBoatState(boat, route.length, env, { seed: 7, times, storm });
  assert.equal(held(at(11.5)).mode, 'in');
  assert.equal(held(at(15)).mode, 'moored');
});

test('one junk in the city: in the first working shelter with room, and she stays there', () => {
  const works = { approved: true };
  const summaries = new Map([['a', { operational: false, berths: { daily: 20 } }], ['b', { operational: true, berths: { daily: 2 } }], ['c', { operational: true, berths: { daily: 9 } }], ['d', { operational: true, berths: { daily: 30 } }]]);
  const shelters = ['a', 'b', 'c', 'd'].map((id) => ({ id, works, fleet: { boats: [] } }));
  assert.equal(pickTyphoonShelterTourHome(shelters, summaries), 'c');
  shelters[3].fleet.boats.push({ id: 1, model: T.objectId, slot: 'x' });
  assert.equal(pickTyphoonShelterTourHome(shelters, summaries), 'd');
  assert.equal(pickTyphoonShelterTourHome([], summaries), null);
});

test('she is over and above the fleet, keeps her berth, and is neither a yacht nor a working boat', () => {
  const slots = [1, 2, 3, 4, 5].map((n) => ({ key: `s${n}`, size: 2 }));
  const first = fleet.reconcileTyphoonShelterFleet(fleet.createTyphoonShelterFleet(), slots, 3, { seed: 1, tour: true });
  const junk = first.boats.filter((b) => b.model === T.objectId);
  assert.equal(first.boats.length, 4);
  assert.equal(junk.length, 1);
  assert.equal(new Set(first.boats.map((b) => b.slot)).size, 4, 'a berth each');
  const next = fleet.reconcileTyphoonShelterFleet(first, slots, 4, { seed: 1, leisureShare: 0.5, tour: true });
  assert.deepEqual(next.boats.filter((b) => b.model === T.objectId), junk);
  assert.equal(next.boats.length, 5);
  assert.deepEqual(fleet.normalizeTyphoonShelterFleet(next).boats, next.boats, 'kept in a save');
  // her berth is gone: she takes another; the shelter is no longer hers: she leaves
  const moved = fleet.reconcileTyphoonShelterFleet(first, slots.filter((s) => s.key !== junk[0].slot), 3, { seed: 1, tour: true }).boats.filter((b) => b.model === T.objectId);
  assert.ok(moved.length === 1 && moved[0].id === junk[0].id && moved[0].slot !== junk[0].slot);
  assert.ok(!fleet.reconcileTyphoonShelterFleet(first, slots, 3, { seed: 1 }).boats.some((b) => b.model === T.objectId));
  assert.ok(!fleet.isTyphoonShelterLeisureModel(T.objectId) && !fleet.isTyphoonShelterFishingModel(T.objectId) && !fleet.isTyphoonShelterWorkingModel(T.objectId));
  for (let id = 0; id < 200; id++) assert.ok(!fleet.reconcileTyphoonShelterFleet({ nextId: id, boats: [] }, slots.slice(0, 1), 1, { seed: id }).boats.some((b) => b.model === T.objectId), 'never by lot');
});

test('planning a cruise on a full-size map is quick', () => {
  const start = process.hrtime.bigint();
  planTyphoonShelterCruise([128, 128], (r, c) => r >= 0 && c >= 0 && r < 256 && c < 256 && (r * 7 + c * 13) % 97 > 1, { width: 256, height: 256 });
  assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 400);
});
