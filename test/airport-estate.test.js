const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const { AIRFIELD_PART_TERMINALS, getAirfieldPartTerminalGates, analyseAirfield, planAirfieldVisit, airfieldRoutesConflict, getAirfieldMaxDaily, getAirfieldTowerBonus } = require('../airfield-traffic.js');

function loadEstate(extra = {}) {
  const context = vm.createContext({ console, ...extra });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), context);
  vm.runInContext(`${fs.readFileSync(path.join(ROOT, 'airport-estate.js'), 'utf8')}
    globalThis.__estate = { AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, AIRPORT_ESTATE_LEVEL_DEPTHS, AIRPORT_ESTATE_MAX_DAILY, AIRPORT_ESTATE_COSTS,
      getAirportEstateSlotItems, getAirportEstateLevelSlots, getAirportEstateLevelCount, getAirportEstateFrame, airportEstatePlanTile,
      airportEstateFrameTile, airportEstateBoundsRect, normalizeAirportEstate, planAirportEstate, summarizeAirportEstateState,
      getAirportEstateDailyFor, getAirportEstateStageItemsOnMap, packAirportEstateRun, classifyAirportEstateLandTile, analyseAirportEstateLand,
      rollAirportThirdRunwayOverrun, AIRPORT_ESTATE_RUNWAY_NAMES, pickLegacyAirportEstateSite,
      commitAirportEstateDrag, growAirportEstate, getAirportEstate, getAirportEstateDailyCap, getAirportEstateStageIndex, isAirportEstateComplete,
      getAirportEstateDrag, describeAirportEstateDrag, setAirportEstateRequest, getAirportEstateRequest, getDefaultAirportEstateRequest,
      previewAirportEstateRequest, buildAirportEstateInspectHtml };`, context);
  return context.__estate;
}

// the old zone's level as built to `level` on the plan's own 12 tiles: its tiles and buildings, in the plan's frame
function layout(estate, level, length = 12) {
  const tiles = {}; const buildings = [];
  for (let l = 1; l <= level; l++) estate.getAirportEstateLevelSlots(l, length).forEach((slot) => {
    const items = estate.getAirportEstateSlotItems(slot);
    items.tiles.forEach((t) => { tiles[`${t.row}:${t.col}`] = t.kind; });
    buildings.push(...items.buildings);
  });
  return { tiles, buildings };
}

// a plan taken as the airport's state (what commitAirportEstateDrag keeps)
const applyPlan = (state, plan) => ({ ...(state || {}), axis: plan.frame.axis, origin: plan.frame.origin, bounds: plan.bounds, groups: plan.groups, stages: [...(state?.stages || []), ...plan.stages] });
const rectOf = (estate, plan) => {
  const r = estate.airportEstateBoundsRect(plan.frame, plan.bounds);
  return [r.row, r.col, r.rows, r.cols, r.axis, plan.summary.runways];
};
const drag = (r0, c0, r1, c1) => ({ r0, c0, r1, c1 });
const plain = (value) => JSON.parse(JSON.stringify(value));

// What is wrong with an airport as planned: a tile or lot off its land, two on one cell, a runway or a gate its
// planes cannot use in some view.
function problemsOf(estate, state) {
  const frame = { axis: state.axis, origin: state.origin };
  const items = estate.getAirportEstateStageItemsOnMap(frame, state.stages);
  const rect = estate.airportEstateBoundsRect(frame, state.bounds);
  const inside = (r, c) => r >= rect.row && r < rect.row + rect.rows && c >= rect.col && c < rect.col + rect.cols;
  const taken = new Map(); const tiles = {}; const out = [];
  items.tiles.forEach((t) => {
    const key = `${t.row}:${t.col}`;
    if (!inside(t.row, t.col)) out.push(`tile ${key} off the land`);
    if (taken.has(key)) out.push(`tile ${key}: ${taken.get(key)} and ${t.kind}`);
    taken.set(key, t.kind); tiles[key] = t.kind;
  });
  items.lots.forEach((b) => {
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) {
      const key = `${b.row + r}:${b.col + c}`;
      if (!inside(b.row + r, b.col + c)) out.push(`${b.type} ${key} off the land`);
      if (taken.has(key)) out.push(`${b.type} at ${key} on ${taken.get(key)}`);
      taken.set(key, b.type);
    }
  });
  const entries = items.lots.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).map((b) => ({ id: `${b.row}:${b.col}`, type: b.type, row: b.row, col: b.col, record: { artTurn: b.turn } }));
  const sum = estate.summarizeAirportEstateState(state);
  for (let rotation = 0; rotation < 4; rotation++) {
    const analysis = analyseAirfield((r, c) => tiles[`${r}:${c}`] || null, getAirfieldPartTerminalGates(entries, rotation), Object.keys(tiles));
    if (analysis.runways.length !== sum.runways) out.push(`rotation ${rotation}: ${analysis.runways.length} of ${sum.runways} runways`);
    if (analysis.gates.length !== sum.gates) out.push(`rotation ${rotation}: ${analysis.gates.length} of ${sum.gates} gates`);
  }
  return out;
}

// 機場規劃 (Norton 2026-12-25): the player says how many runways and terminals, then drags the land; the airport
// lays itself out on it
test('every planned airport fits its land, nothing overlapping, and every terminal\'s planes reach a runway in every view', () => {
  const estate = loadEstate();
  ['col', 'row'].forEach((axis) => {
    // new airports, of every size
    [[1, 1, 12, 12], [1, 3, 12, 20], [1, 4, 12, 12], [2, 4, 20, 12], [2, 3, 22, 12], [2, 2, 22, 24], [3, 6, 32, 12], [3, 9, 34, 24], [3, 4, 36, 36], [2, 12, 20, 12]]
      .forEach(([runways, terminals, depth, length]) => {
        const rect = axis === 'col' ? drag(50, 40, 50 + depth - 1, 40 + length - 1) : drag(50, 40, 50 + length - 1, 40 + depth - 1);
        const plan = estate.planAirportEstate(null, { runways, terminals }, rect);
        assert.ok(plan.ok, `${axis} ${runways}/${terminals} on ${depth}x${length}: ${plan.reason}`);
        assert.equal(plan.summary.runways, runways);
        assert.equal(plan.summary.terminals, terminals);
        assert.deepEqual(problemsOf(estate, applyPlan(null, plan)), [], `${axis} ${runways}/${terminals} on ${depth}x${length}`);
      });
    // one grown a piece at a time: a runway to the south, one to the north, then longer at each end
    let plan = estate.planAirportEstate(null, { runways: 1, terminals: 1 }, drag(50, 40, 61, 51));
    let state = applyPlan(null, plan);
    const at = (p, q) => estate.airportEstateFrameTile(plan.frame, p, q);
    const beside = (p0, q0, p1, q1) => { const a = at(p0, q0); const b = at(p1, q1); return drag(a.row, a.col, b.row, b.col); };
    [[{ runways: 2, terminals: 4 }, beside(12, 0, 13, 11)], [{ runways: 3, terminals: 8 }, beside(-1, 0, -12, 11)],
      [{ runways: 3, terminals: 12 }, beside(0, 12, 5, 14)], [{ runways: 3, terminals: 14 }, beside(0, -1, 3, -3)]].forEach(([request, rect]) => {
      const next = estate.planAirportEstate(state, request, rect);
      assert.ok(next.ok, `${axis} ${JSON.stringify(request)}: ${next.reason}`);
      state = applyPlan(state, next);
      assert.equal(estate.summarizeAirportEstateState(state).terminals, request.terminals);
      assert.deepEqual(problemsOf(estate, state), [], `${axis} grown to ${JSON.stringify(request)}`);
    });
  });
  // an old zone, three levels 24 long, and the same grown longer with terminals
  const old = estate.normalizeAirportEstate({ row: 10, col: 20, rows: 32, cols: 24, axis: 'col', level: 3, built: [99, 99, 99] });
  assert.deepEqual(problemsOf(estate, old), []);
  const grown = estate.planAirportEstate(old, { runways: 3, terminals: 20 }, drag(20, 44, 20, 47));
  assert.ok(grown.ok, grown.reason);
  assert.deepEqual(problemsOf(estate, applyPlan(old, grown)), []);
});

test('a new airport: runways along the side that leaves the land deep enough for them, the land snapped to what they need, at most 36 long', () => {
  const estate = loadEstate();
  const plan = (runways, rect, terminals = runways) => estate.planAirportEstate(null, { runways, terminals }, rect);
  assert.deepEqual(rectOf(estate, plan(1, drag(0, 0, 11, 11))), [0, 0, 12, 12, 'col', 1], 'square: runways along the columns');
  assert.deepEqual(rectOf(estate, plan(1, drag(0, 0, 11, 23))), [0, 0, 12, 24, 'col', 1]);
  assert.deepEqual(rectOf(estate, plan(1, drag(0, 0, 29, 19))), [0, 0, 30, 12, 'row', 1], 'taller than wide: down the rows, as deep as one runway needs');
  assert.deepEqual(rectOf(estate, plan(1, drag(0, 0, 11, 49))), [0, 0, 12, 36, 'col', 1], 'no longer than 36');
  // three runways on a site 32 tall and 12 wide: across the rows (the long side would leave no depth for them)
  assert.deepEqual(rectOf(estate, plan(3, drag(0, 0, 31, 11))), [0, 0, 32, 12, 'col', 3]);
  assert.deepEqual(rectOf(estate, plan(3, drag(0, 0, 11, 31))), [0, 0, 12, 32, 'row', 3]);
  // less land than the runways need: the rest past the drag's far side
  assert.deepEqual(rectOf(estate, plan(2, drag(0, 0, 11, 11))), [0, 0, 20, 12, 'col', 2]);
  assert.deepEqual(rectOf(estate, plan(3, drag(0, 0, 11, 11))), [0, 0, 32, 12, 'col', 3]);
  // more: cut to what they need, T1's edge where it was dragged (two rows more for large terminals)
  const deep = plan(2, drag(0, 0, 24, 40), 4);
  assert.deepEqual(rectOf(estate, deep), [3, 0, 22, 36, 'col', 2]);
  assert.equal(deep.newGroups.find((g) => g.kind === 'landside').deep, true);
  assert.equal(plan(1, drag(0, 0, 9, 29)).reason, 'small');
  // the first runway's cost, and each tile of length more; later runways when they start
  assert.equal(plan(1, drag(0, 0, 11, 11)).firstCost, 150000);
  assert.equal(plan(1, drag(0, 0, 11, 23)).firstCost, 150000 + 12 * 2500);
  const two = plan(2, drag(0, 0, 19, 11), 4);
  assert.equal(two.firstCost, 150000);
  assert.equal(two.totalCost, 150000 + 60000 + 3 * 10000, 'the North Runway with three small terminals');
});

test('the bigger the land, the bigger the terminals; short of room, the runways grow longer by themselves, never past 36', () => {
  const estate = loadEstate();
  const kinds = (width, count, ok = true) => estate.packAirportEstateRun({ q: 0, width }, count, ok).map((u) => u.kind[0]).join('');
  assert.equal(kinds(12, 2), 'mm', 'room for large ones');
  assert.equal(kinds(12, 3), 'sss');
  assert.equal(kinds(14, 3), 'mss');
  assert.equal(kinds(18, 3), 'mmm');
  assert.equal(kinds(18, 3, false), 'sss', 'a band only 4 deep holds small ones');
  // the North Runway on land 2 rows deeper than it needs: its band 6 deep, its terminals large
  const shallow = estate.planAirportEstate(null, { runways: 2, terminals: 3 }, drag(0, 0, 19, 11));
  const deep = estate.planAirportEstate(null, { runways: 2, terminals: 3 }, drag(0, 0, 21, 11));
  assert.deepEqual([shallow.summary.addMediums, shallow.summary.gates], [1, 3 + 2 * 2], 'T1 large, the rest small');
  assert.deepEqual([deep.summary.addMediums, deep.summary.gates], [3, 3 + 2 * 3]);
  // six terminals on one runway: 20 tiles more, a small terminal each 4
  const long = estate.planAirportEstate(null, { runways: 1, terminals: 6 }, drag(0, 0, 11, 11));
  assert.deepEqual([long.summary.length, long.summary.terminals], [32, 6]);
  assert.equal(long.firstCost, 150000 + 20 * 2500 + 5 * 10000);
  const most = estate.planAirportEstate(null, { runways: 1, terminals: 8 }, drag(0, 0, 11, 11));
  assert.deepEqual([most.ok, most.reason, most.max], [false, 'terminals', 7], 'at 36 long one runway holds seven');
});

test('more airport: a runway on either long side, land snapped to it, terminals where the runways grow longer; what is there never moves', () => {
  const estate = loadEstate();
  const base = estate.planAirportEstate(null, { runways: 1, terminals: 1 }, drag(50, 40, 61, 51));
  const state = applyPlan(null, base);
  const grow = (request, rect) => estate.planAirportEstate(state, request, rect);
  const kindsOf = (plan) => [...plan.newGroups].map((g) => `${g.kind}${g.side > 0 ? '+' : g.side < 0 ? '-' : ''}${g.deep ? ' deep' : ''}`);
  // the south side: two rows dragged, the 10 the runway needs taken, and 4 tiles longer for its third terminal
  const south = grow({ runways: 2, terminals: 4 }, drag(62, 40, 63, 51));
  assert.deepEqual(kindsOf(south), ['between+']);
  assert.deepEqual(rectOf(estate, south), [50, 40, 22, 16, 'col', 2]);
  assert.deepEqual([...south.stages.map((s) => s.kind)], ['extend', 'runway'], 'the runway there made longer first');
  // the north (T1's back): one row dragged, the 8 it needs
  const north = grow({ runways: 2, terminals: 4 }, drag(49, 40, 49, 51));
  assert.deepEqual(kindsOf(north), ['landside-']);
  assert.deepEqual(rectOf(estate, north), [42, 40, 20, 12, 'col', 2]);
  const deepNorth = grow({ runways: 2, terminals: 3 }, drag(40, 40, 49, 51));
  assert.deepEqual(kindsOf(deepNorth), ['landside- deep']);
  assert.equal(deepNorth.summary.addMediums, 2);
  // both sides at once
  assert.deepEqual(kindsOf(grow({ runways: 3, terminals: 6 }, drag(49, 40, 62, 51))), ['landside-', 'between+']);
  // longer, toward either end: terminals and no runway
  const end = grow({ runways: 1, terminals: 3 }, drag(55, 52, 55, 53));
  const start = grow({ runways: 1, terminals: 3 }, drag(55, 39, 55, 38));
  assert.deepEqual([rectOf(estate, end), rectOf(estate, start)], [[50, 40, 12, 22, 'col', 1], [50, 30, 12, 22, 'col', 1]]);
  assert.deepEqual([...end.stages.map((s) => s.kind)], ['extend']);
  // the plan's tiles stay on the map where they were
  [south, north, start].forEach((plan) => {
    [[0, 0], [9, 11], [6, 5]].forEach(([p, q]) => assert.deepEqual(estate.airportEstateFrameTile(plan.frame, p, q), estate.airportEstateFrameTile(base.frame, p, q)));
    assert.deepEqual(applyPlan(state, plan).stages.slice(0, state.stages.length), state.stages, 'the works planned before kept');
  });
  // what stops it
  assert.equal(grow({ runways: 2, terminals: 2 }, drag(55, 52, 55, 53)).reason, 'side', 'a runway and no long side dragged');
  assert.equal(grow({ runways: 2, terminals: 2 }, drag(0, 0, 5, 5)).reason, 'apart');
  assert.equal(grow({ runways: 1, terminals: 1 }, drag(55, 45, 56, 46)).reason, 'nothing');
  assert.deepEqual([grow({ runways: 1, terminals: 99 }, drag(55, 52, 55, 53)).reason, grow({ runways: 1, terminals: 99 }, drag(55, 52, 55, 53)).max], ['terminals', 7]);
});

test('a saved airport keeps every slot where it was: the old 12-wide plan, or the old zone as dragged', () => {
  const estate = loadEstate();
  const legacy = estate.normalizeAirportEstate({ row: 3, col: 4, level: 2, slot: 2 });
  assert.deepEqual([legacy.v, legacy.row, legacy.col, legacy.rows, legacy.cols, legacy.axis], [2, -5, 4, 20, 12, 'col']);
  assert.deepEqual(plain(legacy.stages.map((s) => [s.kind, s.order, s.built, s.started])), [['base', 1, 8, true], ['runway', 2, 2, true]]);
  // the old plan's tiles are where the old code put them (its first level's top at the saved row)
  assert.deepEqual({ ...estate.airportEstateFrameTile(legacy, 0, 0) }, { row: 3, col: 4 });
  assert.deepEqual({ ...estate.airportEstatePlanTile({ row: -5, col: 4, rows: 20, cols: 12, axis: 'col' }, 0, 0) }, { row: 3, col: 4 });
  assert.equal(estate.normalizeAirportEstate({ row: 3, col: 4, level: 9, slot: 99 }).groups.length, 3);
  assert.equal(estate.normalizeAirportEstate(null), null);
  const zone = estate.normalizeAirportEstate({ row: 10, col: 20, rows: 24, cols: 30, axis: 'col', level: 3, built: [99, 2, 0] });
  assert.deepEqual([zone.row, zone.rows, zone.cols, [...zone.stages.map((s) => s.built)]], [14, 20, 30, [estate.getAirportEstateLevelSlots(1, 30).length, 2]],
    "cut to its levels' depth, the first level where it was");
  assert.equal(estate.normalizeAirportEstate({ row: 1, col: 2, rows: 32, cols: 12, level: 3, overrun: 48000 }).overrun, 48000);
  assert.equal('overrun' in estate.normalizeAirportEstate({ row: 1, col: 2 }), false);
  // the old zone's runways on the map where it laid them, on either axis
  const runwayLines = (state, index) => {
    const tiles = estate.getAirportEstateStageItemsOnMap(state, state.stages).tiles.filter((t) => t.kind === 'R');
    return [...new Set(tiles.map((t) => t[index]))].sort((a, b) => a - b);
  };
  assert.deepEqual(runwayLines(estate.normalizeAirportEstate({ row: 50, col: 40, rows: 32, cols: 24, axis: 'col', level: 3 }), 'row'), [50, 62, 79]);
  assert.deepEqual(runwayLines(estate.normalizeAirportEstate({ row: 50, col: 40, rows: 24, cols: 32, axis: 'row', level: 3 }), 'col'), [42, 59, 71]);
  // saved and read again, the same
  const again = estate.normalizeAirportEstate(JSON.parse(JSON.stringify(zone)));
  assert.deepEqual(JSON.parse(JSON.stringify(again)), JSON.parse(JSON.stringify(zone)));
  assert.equal(estate.normalizeAirportEstate({ v: 2, axis: 'col', origin: { row: 0, col: 0 }, bounds: { pMin: 0, pMax: 11, qMin: 0, qMax: 11 }, groups: [], stages: [] }), null, 'no first runway');
});

function worksContext(budget, extra = {}) {
  const placed = [];
  const field = { tiles: {} };
  const news = []; const forum = []; const toasts = []; const removed = []; const filled = [];
  const ctx = {
    city: { budget, airportEstate: null, year: 1999, month: 3 },
    isAirfieldUnlocked: () => true, isInsideMap: () => true, airfieldTileIsFree: () => true,
    getAirfieldKind: (r, c) => field.tiles[`${r}:${c}`] || null, getAirfieldState: () => field, onAirfieldChanged() {},
    placeInfraBuilding: (scene, row, col, type, model, options) => { placed.push({ row, col, type, artTurn: options.artTurn }); return true; },
    spendBudget(amount) { if (ctx.city.budget < amount) return false; ctx.city.budget -= amount; return true; },
    getCityMonthIndex: () => ctx.month, month: 0, t: (key) => key, getTileId: (r, c) => `${r}:${c}`, zoneMap: [], ZONE_NONE: 0,
    GROUND: 1, ROAD: 2, WATER: 5, HILL: 3,
    showToast: (text, kind) => toasts.push([kind, text]), addCityNews: (text) => news.push(text), addForumPost: (post, meta) => forum.push(meta),
    // (as the game's: the building and its tiles gone)
    removeBuilding: (scene, row, col) => {
      removed.push(`${row}:${col}`);
      const sprites = ctx.activeScene?.buildingSprites;
      const sprite = sprites?.get(`${row}:${col}`);
      if (!sprite) return;
      delete ctx.buildingData[`${sprite.mapRow}:${sprite.mapCol}`];
      [...sprites.entries()].forEach(([key, s]) => { if (s === sprite) sprites.delete(key); });
    },
    setTileType: (scene, row, col, kind) => filled.push(`${row}:${col}=${kind}`),
    ...extra,
  };
  return { ctx, placed, field, news, forum, toasts, removed, filled };
}

// the month-by-month works: no council; the first works paid with the drag, each later one as it starts
test('the airport builds itself a phase a month, grows where its land is dragged, and keeps what is built', () => {
  const { ctx, placed, field } = worksContext(1000000);
  const estate = loadEstate(ctx);
  const scene = {};
  const month = () => { ctx.month += 1; return estate.growAirportEstate(scene); };
  const finish = () => { let guard = 0; while (!estate.isAirportEstateComplete() && guard++ < 100) month(); };
  estate.setAirportEstateRequest({ runways: 1, terminals: 1 });
  assert.equal(estate.commitAirportEstateDrag(scene, { row: 20, col: 0 }, { row: 31, col: 23 }), true);
  assert.equal(ctx.city.budget, 1000000 - 180000, 'the first runway, 24 long');
  assert.equal(estate.getAirportEstate().stages[0].built, 1, 'its runway laid at once');
  finish();
  assert.equal(estate.getAirportEstateDailyCap(), 10);
  assert.equal(month(), false, 'nothing more to build');
  // the North Runway: one row dragged on T1's back
  estate.setAirportEstateRequest({ runways: 2, terminals: 4 });
  assert.equal(estate.commitAirportEstateDrag(scene, { row: 19, col: 0 }, { row: 19, col: 23 }), true);
  assert.equal(ctx.city.budget, 1000000 - 180000 - (60000 + 12 * 2500 + 3 * 10000));
  assert.deepEqual([estate.getAirportEstate().row, estate.getAirportEstate().rows], [12, 20]);
  finish();
  assert.equal(estate.getAirportEstateDailyCap(), 14, 'two runways, nine gates: the old North Runway\'s 14');
  const before = placed.map((b) => `${b.type}@${b.row}:${b.col}`);
  const paving = { ...field.tiles };
  // longer at the runways' end, two terminals more
  estate.setAirportEstateRequest({ runways: 2, terminals: 6 });
  assert.equal(estate.commitAirportEstateDrag(scene, { row: 25, col: 24 }, { row: 25, col: 27 }), true);
  finish();
  assert.deepEqual(placed.slice(0, before.length).map((b) => `${b.type}@${b.row}:${b.col}`), before, 'what was built stays');
  Object.entries(paving).forEach(([key, kind]) => assert.equal(field.tiles[key], kind, `paving at ${key}`));
  assert.equal(placed.filter((b) => /^airport_terminal_/.test(b.type)).length, 6);
  assert.equal(Object.values(field.tiles).filter((k) => k === 'R').length, 2 * 28, 'two runways 28 long');
  assert.equal(estate.getAirportEstateDailyCap(), 14 + 2);
  assert.equal(estate.getAirportEstate().revision, 3);
});

test('later works wait for the treasury; on a taller-than-wide site every part is turned a quarter', () => {
  const { ctx, toasts } = worksContext(150000);
  const estate = loadEstate(ctx);
  const month = () => { ctx.month += 1; return estate.growAirportEstate({}); };
  estate.setAirportEstateRequest({ runways: 1, terminals: 1 });
  assert.equal(estate.commitAirportEstateDrag({}, { row: 50, col: 40 }, { row: 61, col: 51 }), true);
  while (!estate.isAirportEstateComplete()) month();
  assert.equal(ctx.city.budget, 0);
  // no money for the first works of a drag: nothing done
  estate.setAirportEstateRequest({ runways: 2, terminals: 4 });
  assert.equal(estate.commitAirportEstateDrag({}, { row: 62, col: 40 }, { row: 63, col: 51 }), false);
  assert.equal(estate.getAirportEstate().revision, 1);
  // the runway made longer paid with the drag; the South Runway's own works wait for the money
  ctx.city.budget = 10000;
  estate.setAirportEstateRequest({ runways: 2, terminals: 4 });
  assert.equal(estate.commitAirportEstateDrag({}, { row: 62, col: 40 }, { row: 63, col: 51 }), true);
  assert.equal(ctx.city.budget, 0);
  let guard = 0;
  while (estate.getAirportEstate().stages[1].built < estate.getAirportEstate().stages[1].slots.length && guard++ < 40) month();
  assert.equal(month(), false, 'no money: the second runway waits');
  assert.ok(toasts.some(([kind, text]) => kind === 'info' && /庫房夠錢就會動工/.test(text)), 'told it waits for the money');
  const waiting = estate.getAirportEstate().stages[estate.getAirportEstateStageIndex()];
  assert.deepEqual([waiting.kind, waiting.started], ['runway', false]);
  ctx.city.budget = waiting.cost;
  assert.equal(month(), true);
  assert.equal(ctx.city.budget, 0);
  assert.equal(waiting.started, true);
  // 16 tall and 12 wide: one runway down the rows, the parts' art turned once
  const tall = worksContext(1e7);
  const turned = loadEstate(tall.ctx);
  turned.setAirportEstateRequest({ runways: 1, terminals: 1 });
  turned.commitAirportEstateDrag({}, { row: 0, col: 0 }, { row: 15, col: 11 });
  while (!turned.isAirportEstateComplete()) { tall.ctx.month += 1; turned.growAirportEstate({}); }
  const runwayCols = [...new Set(Object.entries(tall.field.tiles).filter(([, k]) => k === 'R').map(([key]) => Number(key.split(':')[1])))];
  assert.deepEqual(runwayCols, [2], 'one runway, down the rows');
  assert.ok(tall.placed.length && tall.placed.every((b) => b.artTurn === 1), 'every part turned once');
});

// 收地 and 填海 (Norton 2026-12-25): the land the airport is given is the airport's
test('the land: what stands on it resumed with compensation, the sea filled in, and what the airport cannot take', () => {
  const estate = loadEstate();
  const lookups = {
    inside: (r) => r >= 0, ownPaving: (r, c) => r === 1 && c === 0, ownBuilding: () => false,
    works: (r, c) => r === 2 && c === 0, slope: (r, c) => r === 3 && c === 0, powerLine: (r, c) => r === 4 && c === 2, sign: () => false,
    terrain: (r, c) => (r === 5 ? 'sea' : r === 4 && c === 1 ? 'road' : 'land'),
    building: (r, c) => (r === 4 && c === 0 ? { id: 'b', area: 4, level: 3 } : r === 5 && c === 3 ? { id: 'pier', area: 1, level: 1 } : r === 6 && c === 0 ? { id: 'harbour', keep: true } : null),
  };
  const use = (r, c) => { const u = estate.classifyAirportEstateLandTile(r, c, lookups); return u.why ? `${u.use}:${u.why}` : u.use; };
  assert.deepEqual([use(-1, 0), use(0, 0), use(1, 0), use(2, 0), use(3, 0), use(4, 0), use(4, 1), use(4, 2), use(5, 0), use(5, 3), use(6, 0)],
    ['blocked:edge', 'free', 'free', 'blocked:works', 'blocked:slope', 'resume', 'resume', 'resume', 'sea', 'blocked:works', 'blocked:works']);
  const land = estate.analyseAirportEstateLand([{ row: 4, col: 0 }, { row: 4, col: 0 }, { row: 4, col: 1 }, { row: 4, col: 2 }, { row: 5, col: 0 }, { row: 5, col: 1 }, { row: 0, col: 0 }], lookups);
  assert.equal(land.compensation, 300 * 4 * 3 + 30 + 5, 'a building of 4 tiles at level 3, a tile of road, of power line');
  assert.equal(land.reclaim, 2 * 500);
  assert.deepEqual([land.resume.length, land.sea.length, land.buildings.size, land.blocked.length], [3, 2, 1, 0]);
});

test('a drag over buildings, road and sea: resumed and filled in when the works begin, the news told, the cost on the drag', () => {
  const mapData = Array.from({ length: 80 }, () => Array(80).fill(1));
  for (let c = 40; c < 52; c++) mapData[63][c] = 5;   // sea along the south
  mapData[55][52] = 2;                                // a road where the runway grows
  const buildingData = { '58:53': { type: 'residential', footprintRows: 2, footprintCols: 2, level: 2 } };
  const sprites = new Map();
  [[58, 53], [58, 54], [59, 53], [59, 54]].forEach(([r, c]) => sprites.set(`${r}:${c}`, { mapRow: 58, mapCol: 53 }));
  const works = worksContext(1e7, { mapData, buildingData, activeScene: { buildingSprites: sprites } });
  const estate = loadEstate(works.ctx);
  estate.setAirportEstateRequest({ runways: 1, terminals: 1 });
  assert.equal(estate.commitAirportEstateDrag({}, { row: 50, col: 40 }, { row: 61, col: 51 }), true);
  // longer by 4 (over the road and the building) with two terminals, and the south runway over the sea
  estate.setAirportEstateRequest({ runways: 2, terminals: 4 });
  const preview = estate.getAirportEstateDrag({ row: 62, col: 40 }, { row: 63, col: 51 });
  assert.equal(preview.reason, '');
  assert.equal(preview.land.buildings.size, 1);
  assert.equal(preview.land.roads, 1);
  assert.equal(preview.land.sea.length, 12);
  assert.equal(preview.land.compensation, 300 * 4 * 2 + 30);
  assert.equal(preview.cost, preview.plan.firstCost + 300 * 4 * 2 + 30 + 12 * 500);
  assert.match(estate.describeAirportEstateDrag(preview), /\n收地：1 幢樓、1 格路，賠償 \$2,430\n填海：12 格，\$6,000/);
  const budget = works.ctx.city.budget;
  assert.equal(estate.commitAirportEstateDrag({}, { row: 62, col: 40 }, { row: 63, col: 51 }), true);
  assert.equal(works.ctx.city.budget, budget - preview.cost);
  assert.ok(works.removed.includes('58:53'), 'the building taken down');
  assert.equal(mapData[55][52], 1, 'the road taken up');
  assert.equal(works.filled.length, 12, 'the sea filled in');
  assert.ok(works.news.some((n) => /^【收地】/.test(n)) && works.news.some((n) => /^【填海】/.test(n)));
  assert.deepEqual(works.forum.map((m) => m.outcome), ['resumption']);
  // what the airport cannot take stops the drag
  const blocked = worksContext(1e7, { isMetroTrackTile: (r) => r === 49 });
  const other = loadEstate(blocked.ctx);
  other.setAirportEstateRequest({ runways: 1, terminals: 1 });
  other.commitAirportEstateDrag({}, { row: 50, col: 40 }, { row: 61, col: 51 });
  other.setAirportEstateRequest({ runways: 2, terminals: 4 });
  const stopped = other.getAirportEstateDrag({ row: 49, col: 40 }, { row: 49, col: 51 });
  assert.match(stopped.reason, /政府唔會收/);
  assert.equal(stopped.blocked.length, 12);
  assert.equal(other.commitAirportEstateDrag({}, { row: 49, col: 40 }, { row: 49, col: 51 }), false);
});

// 赤鱲角's way: the terminals between the runways, an apron on each runway's side
test('the planned airport follows Chek Lap Kok: terminals between parallel runways, the expansions to the north', () => {
  const estate = loadEstate();
  const { tiles, buildings } = layout(estate, 3);
  const runwayRows = [...new Set(Object.entries(tiles).filter(([, k]) => k === 'R').map(([key]) => Number(key.split(':')[0])))].sort((a, b) => a - b);
  assert.deepEqual(runwayRows, [-20, -8, 9]);
  const terminals = buildings.filter((b) => AIRFIELD_PART_TERMINALS[b.type]);
  terminals.forEach((b) => {
    const between = runwayRows.some((r, i) => i < runwayRows.length - 1 && b.row > r && b.row + b.size - 1 < runwayRows[i + 1]);
    assert.ok(between, `${b.type} at ${b.row}:${b.col} between two runways`);
    // its apron's edge is on paving on the side it faces
    const edge = b.turn === 2 ? b.row - 1 : b.row + b.size;
    assert.ok([...Array(b.size).keys()].some((i) => ['A', 'T'].includes(tiles[`${edge}:${b.col + i}`])), `${b.type} at ${b.row}:${b.col} faces its apron`);
  });
  assert.ok(terminals.some((b) => b.turn === 2) && terminals.some((b) => !b.turn), 'concourses face both ways');
  // a terminal turned round: its planes nose in toward +row
  const turned = terminals.find((b) => b.turn === 2);
  for (let rotation = 0; rotation < 4; rotation++) {
    getAirfieldPartTerminalGates([{ id: 't', type: turned.type, row: turned.row, col: turned.col, record: { artTurn: 2 } }], rotation)
      .forEach((g) => {
        assert.equal(g.heading.dRow, 1);
        assert.ok(g.stand.row < turned.row + turned.size / 2, 'the stand on the apron side');
      });
  }
  // a new airport planned with three runways the same way: every terminal between two of them
  const plan = estate.planAirportEstate(null, { runways: 3, terminals: 9 }, drag(0, 0, 33, 23));
  const items = estate.getAirportEstateStageItemsOnMap(plan.frame, plan.stages);
  const rows = [...new Set(items.tiles.filter((t) => t.kind === 'R').map((t) => t.row))].sort((a, b) => a - b);
  assert.equal(rows.length, 3);
  items.lots.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).forEach((b) => {
    assert.ok(rows.some((r, i) => i < 2 && b.row > r && b.row + b.size - 1 < rows[i + 1]) || b.row > rows[2], `${b.type} at ${b.row}:${b.col}`);
  });
});

// each runway takes its own planes (aircraft-visuals.js lets one move on each at once)
test('the planned airport terminals share out its runways: T1 the south, the concourses and T2 the centre and north', () => {
  const estate = loadEstate();
  const { tiles, buildings } = layout(estate, 3);
  const entries = buildings.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).map((b) => ({ id: `${b.row}:${b.col}`, type: b.type, row: b.row, col: b.col, record: { artTurn: b.turn } }));
  for (let rotation = 0; rotation < 4; rotation++) {
    const analysis = analyseAirfield((r, c) => tiles[`${r}:${c}`] || null, getAirfieldPartTerminalGates(entries, rotation), Object.keys(tiles));
    const runwayRow = (gate) => analysis.runways[planAirfieldVisit(analysis, gate.key, () => 0.5).runwayIndex].tiles[0].row;
    const byTerminal = {};
    analysis.gates.forEach((gate) => { byTerminal[gate.terminalId] = runwayRow(gate); });
    assert.deepEqual(byTerminal, { '0:0': 9, '-4:0': -8, '-4:4': -8, '-4:8': -8, '-17:0': -8, '-16:6': -20 }, `rotation ${rotation}`);
  }
});

// 避讓: planes whose ways share a tile take turns; the planned airport's three areas never wait on each other
test('planes on a shared taxiway or runway take turns; the planned airport keeps its three runways apart', () => {
  assert.equal(airfieldRoutesConflict(['1:1', '1:2'], ['1:2', '5:5']), true);
  assert.equal(airfieldRoutesConflict(['1:1'], ['2:2']), false);
  assert.equal(airfieldRoutesConflict(null, ['2:2']), true);
  const estate = loadEstate();
  const { tiles, buildings } = layout(estate, 3);
  const entries = buildings.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).map((b) => ({ id: `${b.row}:${b.col}`, type: b.type, row: b.row, col: b.col, record: { artTurn: b.turn } }));
  const analysis = analyseAirfield((r, c) => tiles[`${r}:${c}`] || null, getAirfieldPartTerminalGates(entries, 0), Object.keys(tiles));
  const route = (terminal) => planAirfieldVisit(analysis, analysis.gates.find((g) => g.terminalId === terminal).key, () => 0.5).tiles;
  assert.equal(airfieldRoutesConflict(route('0:0'), route('-4:0')), false, 'T1 south and its north concourse: two runways, no shared taxiway');
  assert.equal(airfieldRoutesConflict(route('0:0'), route('-16:6')), false);
  assert.equal(airfieldRoutesConflict(route('-4:0'), route('-16:6')), false);
  assert.equal(airfieldRoutesConflict(route('-4:0'), route('-17:0')), true, 'the north concourses and T2 share the centre runway');
});

// two runways fed by one taxiway: their planes take turns on it
test('two runways sharing one taxiway: their visits conflict', () => {
  const t = {};
  for (let c = 0; c < 8; c++) { t[`0:${c}`] = 'R'; t[`4:${c}`] = 'R'; t[`2:${c}`] = 'T'; }
  t['1:1'] = 'T'; t['3:6'] = 'T';
  for (let c = 0; c < 4; c++) t[`2:${c + 10}`] = 'A';
  t['2:8'] = 'T'; t['2:9'] = 'T';
  const gates = [
    { key: 'g0', terminalId: 'x', stand: { row: 2, col: 12 }, heading: { dRow: 0, dCol: 1 } },
  ];
  const analysis = analyseAirfield((r, c) => t[`${r}:${c}`] || null, gates, Object.keys(t));
  assert.equal(analysis.runways.length, 2);
  const visit = planAirfieldVisit(analysis, 'g0', () => 0.5);
  const other = { tiles: ['2:5', '2:6', '3:6', '4:0', '4:1'] };   // a plane from the other runway on the shared taxiway
  assert.equal(airfieldRoutesConflict(visit.tiles, other.tiles), true);
});

// a pack terminal's apron side follows its art's turn (the 機場區's 'row' axis turns every part once)
test('a terminal turned a quarter needs its paving on the side its art faces', () => {
  const { whyNotAirfieldPartTerminal } = require('../airport-routes.js');
  global.isAirfieldUnlocked = () => true;
  global.AIRFIELD_PART_TERMINALS = AIRFIELD_PART_TERMINALS;
  try {
    const at = (cells) => (r, c) => cells[`${r}:${c}`] || null;
    // a 4x4 terminal at 10:10, paving on its +row, -col, -row and +col side: for art turns 0, 1, 2, 3
    const sides = [{ '14:11': 'A' }, { '11:9': 'A' }, { '9:11': 'A' }, { '11:14': 'A' }];
    for (let turn = 0; turn < 4; turn++) {
      sides.forEach((cells, side) => {
        const why = whyNotAirfieldPartTerminal(10, 10, 'airport_terminal_small', at(cells), turn);
        assert.equal(!/停機坪嗰一邊|apron/.test(why), side === turn, `art turn ${turn}, paving on side ${side}: ${why}`);
      });
    }
  } finally { delete global.isAirfieldUnlocked; delete global.AIRFIELD_PART_TERMINALS; }
});

test('no council votes for the second and third runways: the player plans them', () => {
  const src = fs.readFileSync(path.join(ROOT, 'council-definitions.js'), 'utf8');
  assert.doesNotMatch(src, /airportSecondRunwayProject|airportThirdRunwayProject/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'council-voting.js'), 'utf8'), /needsAirportLevel/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'airport-estate.js'), 'utf8'), /isCouncilResolutionApproved/);
  const estate = loadEstate();
  assert.deepEqual([11, 12, 19, 20, 31, 32, 40].map((d) => estate.getAirportEstateLevelCount(d)), [0, 1, 1, 2, 2, 3, 3]);
});

test('each route\'s daily flights: the runways and gates the airport has, the old levels\' numbers kept, never past 24', () => {
  const estate = loadEstate();
  assert.deepEqual([...estate.AIRPORT_ESTATE_LEVELS.map((l) => estate.AIRPORT_ESTATE_RUNWAY_NAMES[l.runway])], ['南跑道', '北跑道', '三跑']);
  assert.deepEqual([[1, 3], [2, 9], [3, 14], [1, 0], [1, 5], [2, 12], [3, 40]].map(([n, g]) => estate.getAirportEstateDailyFor(n, g)), [10, 14, 18, 10, 11, 15, 24]);
  // the old zone, longer: a flight more a day for each terminal it added, never past 24
  const old = (levels, length) => estate.summarizeAirportEstateState(estate.normalizeAirportEstate({ row: 40, col: 10, rows: estate.AIRPORT_ESTATE_LEVEL_DEPTHS[levels - 1], cols: length, axis: 'col', level: levels }));
  assert.deepEqual([12, 16, 20, 36].map((length) => old(1, length).daily), [10, 11, 12, 16]);
  assert.equal(old(3, 36).daily, estate.AIRPORT_ESTATE_MAX_DAILY);
  // what the routes may fly from the old levels on their own 12 tiles, as before the 機場區
  assert.deepEqual([1, 2, 3].map((levels) => old(levels, 12).gates), [3, 9, 14]);
  const count = (level) => (type) => layout(estate, level).buildings.filter((b) => b.type === type).length;
  assert.deepEqual([1, 2].map((level) => getAirfieldMaxDaily(level, [3, 9][level - 1]) + getAirfieldTowerBonus(count(level))), [7, 12]);
});

test('the 機場規劃 dialog starts from a runway more and three terminals, and knows the most the runways can hold', () => {
  const works = worksContext(1e7);
  const estate = loadEstate(works.ctx);
  assert.deepEqual({ ...estate.getAirportEstateRequest() }, { runways: 1, terminals: 1 });
  assert.equal(estate.previewAirportEstateRequest({ runways: 1, terminals: 1 }, null).max, 7);
  estate.commitAirportEstateDrag({}, { row: 50, col: 40 }, { row: 61, col: 51 });
  assert.deepEqual({ ...estate.getAirportEstateRequest() }, { runways: 2, terminals: 4 });
  const preview = estate.previewAirportEstateRequest({ runways: 2, terminals: 4 }, estate.getAirportEstate());
  assert.ok(preview.plan.ok, preview.plan.reason);
  assert.deepEqual([preview.plan.summary.runways, preview.plan.summary.terminals], [2, 4]);
  // never fewer than it has
  estate.setAirportEstateRequest({ runways: 0, terminals: 0 });
  assert.deepEqual({ ...estate.getAirportEstateRequest() }, { runways: 1, terminals: 1 });
  // with three runways: two terminals more
  works.ctx.city.airportEstate = estate.normalizeAirportEstate({ row: 10, col: 10, rows: 32, cols: 12, axis: 'col', level: 3, built: [99, 99, 99] });
  estate.setAirportEstateRequest(null);
  assert.deepEqual({ ...estate.getAirportEstateRequest() }, { runways: 3, terminals: 8 });
  // the inspect panel's 擴建機場 opens it with the tool
  assert.match(estate.buildAirportEstateInspectHtml(), /openAirportEstatePlanDialog\(\{ takeTool: true \}\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'tool-menu.js'), 'utf8'), /selectedTool === 'airfield-estate'[^\n]*openAirportEstatePlanDialog/);
  assert.match(fs.readFileSync(path.join(ROOT, 'mobile-ui.js'), 'utf8'), /tool === 'airfield-estate' && !options\.quiet[^\n]*openAirportEstatePlanDialog/);
});

test('三跑 overruns three in ten with the ICAC and seven in ten without, by 30% to 60%', () => {
  const estate = loadEstate();
  const seq = (...values) => { let i = 0; return () => values[i++]; };
  assert.equal(estate.rollAirportThirdRunwayOverrun(seq(0.5, 0), true).overrun, false);
  assert.equal(estate.rollAirportThirdRunwayOverrun(seq(0.29, 0), true).overrun, true);
  assert.equal(estate.rollAirportThirdRunwayOverrun(seq(0.69, 0), false).overrun, true);
  assert.equal(estate.rollAirportThirdRunwayOverrun(seq(0.71, 0), false).overrun, false);
  assert.equal(estate.rollAirportThirdRunwayOverrun(seq(0.1, 0), false, 120000).amount, 36000);
  assert.equal(estate.rollAirportThirdRunwayOverrun(seq(0.1, 0.9999), false, 120000).amount, 72000);
});

test('a saved old airport becomes the first level where a 12x12 site covers its lot', () => {
  const estate = loadEstate();
  const clear = () => true;
  const site = (lots, ok = clear) => { const s = estate.pickLegacyAirportEstateSite(lots, ok); return s && [s.row, s.col]; };
  // the 12x12 airport: its own corner
  assert.deepEqual(site([{ row: 20, col: 30, rows: 12, cols: 12 }], () => false), [20, 30]);
  // an old 6x6 lot: its own corner when the land round it is clear
  assert.deepEqual(site([{ row: 20, col: 30, rows: 6, cols: 6 }]), [20, 30]);
  // ...else the nearest corner that still covers it
  const blockedBelow = (r) => r < 26;
  assert.deepEqual(site([{ row: 20, col: 30, rows: 6, cols: 6 }], blockedBelow), [14, 30]);
  // its terminal B beside it is part of the old airport
  assert.deepEqual(site([{ row: 20, col: 30, rows: 6, cols: 6 }, { row: 20, col: 36, rows: 6, cols: 6 }], (r, c) => !(r >= 20 && r < 26 && c >= 36 && c < 42)), [20, 30]);
  // nowhere: the old airport stays
  assert.equal(site([{ row: 20, col: 30, rows: 6, cols: 6 }], () => false), null);
});

test('in the browser the old airport lets go of its picture once converted, unless a building still draws from it', () => {
  const run = (platform, standing) => {
    const context = vm.createContext({ console });
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), context);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'airport-estate.js'), 'utf8'), context);
    const held = new Set(['airport_12x12', 'bank_tower_3x3']);
    context.HEUNG_SHING_CONFIG = { platform };
    context.buildingData = standing;
    // (building-placement.js: sprite key to the texture it draws from; the old footprints share the 12x12 art)
    context.getSpriteBuildingTextureKey = (key) => (/^airport_(12x12|8x8_legacy|6x6_legacy)$/.test(key) ? 'airport_12x12' : key);
    const scene = { textures: { exists: (key) => held.has(key), remove: (key) => held.delete(key) } };
    const released = vm.runInContext('releaseLegacyAirportTextures', context)(scene, [{ type: 'airport', spriteKey: 'airport_6x6_legacy' }]);
    return { released: [...released], held: [...held].sort() };
  };
  assert.deepEqual(run('web', { '3:3': { type: 'bank', spriteKey: 'bank_tower_3x3' } }), { released: ['airport_12x12'], held: ['bank_tower_3x3'] });
  // another old airport still standing (no 12x12 site round it) keeps the shared picture
  assert.deepEqual(run('web', { '40:40': { type: 'airport', spriteKey: 'airport_8x8_legacy' } }).released, []);
  // the desktop app keeps its fixed art loaded
  assert.deepEqual(run('electron', {}).released, []);
});
