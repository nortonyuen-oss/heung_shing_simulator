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
    globalThis.__estate = { AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, AIRPORT_ESTATE_LEVEL_DEPTHS, AIRPORT_ESTATE_MAX_DAILY, getAirportEstateSlotItems,
      getAirportEstateLevelSlots, getAirportEstateLevelLand, getAirportEstateLevelCount, getAirportEstateLevelCost, summarizeAirportEstatePlan,
      getAirportEstateFrame, airportEstatePlanTile, getAirportEstatePlanOnMap, computeAirportEstateSite, normalizeAirportEstate,
      rollAirportThirdRunwayOverrun, AIRPORT_ESTATE_RUNWAY_NAMES, pickLegacyAirportEstateSite,
      commitAirportEstateDrag, growAirportEstate, getAirportEstate, getAirportEstateDailyCap, getAirportEstateBuildingLevel };`, context);
  return context.__estate;
}

// the airport as built to `level` on the plan's own 12 tiles: its tiles and buildings, in the plan's frame
function layout(estate, level, length = 12) {
  const tiles = {}; const buildings = [];
  for (let l = 1; l <= level; l++) estate.getAirportEstateLevelSlots(l, length).forEach((slot) => {
    const items = estate.getAirportEstateSlotItems(slot);
    items.tiles.forEach((t) => { tiles[`${t.row}:${t.col}`] = t.kind; });
    buildings.push(...items.buildings);
  });
  return { tiles, buildings };
}

// a site of `levels` levels, `length` long, on either axis
function siteOf(estate, axis, levels, length, row = 50, col = 40) {
  const depth = estate.AIRPORT_ESTATE_LEVEL_DEPTHS[levels - 1];
  return axis === 'row' ? { row, col, rows: length, cols: depth, axis } : { row, col, rows: depth, cols: length, axis };
}

const SHAPES = [];
['col', 'row'].forEach((axis) => [12, 16, 22, 36].forEach((length) => [1, 2, 3].forEach((levels) => SHAPES.push({ axis, length, levels }))));

test('every airport zone fits its site, nothing overlapping, on either axis and any length', () => {
  const estate = loadEstate();
  assert.equal(JSON.stringify([...estate.AIRPORT_ESTATE_LEVEL_DEPTHS]), '[12,20,32]');
  SHAPES.forEach(({ axis, length, levels }) => {
    const site = siteOf(estate, axis, levels, length);
    const plan = estate.getAirportEstatePlanOnMap(site, levels);
    const inside = (r, c) => r >= site.row && r < site.row + site.rows && c >= site.col && c < site.col + site.cols;
    const taken = new Map();
    plan.tiles.forEach((t) => {
      assert.ok(inside(t.row, t.col), `${axis} ${length} ${levels}: tile ${t.row}:${t.col} inside`);
      assert.ok(!taken.has(`${t.row}:${t.col}`), `${axis} ${length} ${levels}: one kind a tile`);
      taken.set(`${t.row}:${t.col}`, t.kind);
    });
    plan.lots.forEach((b) => {
      for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) {
        const key = `${b.row + r}:${b.col + c}`;
        assert.ok(inside(b.row + r, b.col + c), `${b.type} inside (${axis} ${length} ${levels})`);
        assert.ok(!taken.has(key), `${b.type} at ${key} overlaps ${taken.get(key)} (${axis} ${length} ${levels})`);
        taken.set(key, b.type);
      }
    });
    // the runways run the site's whole length
    const runwayTiles = plan.tiles.filter((t) => t.kind === 'R').length;
    assert.equal(runwayTiles, levels * length, `${axis} ${length} ${levels}: runways the site's length`);
  });
});

test('every terminal of every airport zone gets its planes, in every view: its stands reach a runway', () => {
  const estate = loadEstate();
  SHAPES.forEach(({ axis, length, levels }) => {
    const plan = estate.getAirportEstatePlanOnMap(siteOf(estate, axis, levels, length), levels);
    const tiles = {}; plan.tiles.forEach((t) => { tiles[`${t.row}:${t.col}`] = t.kind; });
    const entries = plan.lots.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).map((b) => ({ id: `${b.row}:${b.col}`, type: b.type, row: b.row, col: b.col, record: { artTurn: b.turn } }));
    const sum = estate.summarizeAirportEstatePlan(levels, length);
    assert.equal(sum.runways, levels);
    for (let rotation = 0; rotation < 4; rotation++) {
      const analysis = analyseAirfield((r, c) => tiles[`${r}:${c}`] || null, getAirfieldPartTerminalGates(entries, rotation), Object.keys(tiles));
      assert.equal(analysis.runways.length, levels, `${axis} ${length} ${levels}, rotation ${rotation}`);
      assert.equal(analysis.gates.length, sum.gates, `${axis} ${length} ${levels}, rotation ${rotation}`);
    }
  });
  // the plan's own 12 tiles: 3, 9 and 14 gates, as before the 機場區; what the routes may fly from the field itself
  assert.deepEqual([1, 2, 3].map((levels) => estate.summarizeAirportEstatePlan(levels).gates), [3, 9, 14]);
  const count = (level) => (type) => layout(estate, level).buildings.filter((b) => b.type === type).length;
  assert.deepEqual([1, 2].map((level) => getAirfieldMaxDaily(level, [3, 9][level - 1]) + getAirfieldTowerBonus(count(level))), [7, 12]);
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

// 機場區 (Norton 2026-12-21): dragged out as a zone; runways along the long side; the depth decides the runways
test('a drag makes the airport zone: runways along its long side, as deep as its levels need, at most 36 long', () => {
  const estate = loadEstate();
  const drag = (r0, c0, r1, c1, old = null) => estate.computeAirportEstateSite({ row: r0, col: c0 }, { row: r1, col: c1 }, old);
  const pick = (d) => d.site && [d.site.row, d.site.col, d.site.rows, d.site.cols, d.site.axis, d.levels];
  assert.deepEqual(pick(drag(0, 0, 11, 11)), [0, 0, 12, 12, 'col', 1], 'square: runways along the columns');
  assert.deepEqual(pick(drag(0, 0, 19, 29)), [0, 0, 20, 30, 'col', 2]);
  assert.deepEqual(pick(drag(0, 0, 29, 19)), [0, 0, 30, 20, 'row', 2], 'taller than wide: runways along the rows');
  // deeper than a level needs is cut back, keeping the first level's edge (+row on 'col', -col on 'row')
  assert.deepEqual(pick(drag(0, 0, 24, 40)), [5, 0, 20, 36, 'col', 2], 'and no longer than 36');
  assert.deepEqual(pick(drag(0, 0, 40, 24)), [0, 0, 36, 20, 'row', 2]);
  assert.deepEqual(pick(drag(0, 0, 60, 60)), [29, 0, 32, 36, 'col', 3]);
  assert.equal(drag(0, 0, 10, 30).reason, 'small');
  // the first level's cost, and each 4 tiles of length more
  assert.equal(drag(0, 0, 11, 11).cost, 150000);
  assert.equal(drag(0, 0, 11, 19).cost, 190000);
  assert.equal(drag(0, 0, 19, 29).nextDepth, 32, 'the hint: how deep for the next runway');
});

test('an airport zone grows deeper toward its later levels and longer toward its runways\' end, never moving what is built', () => {
  const estate = loadEstate();
  const grow = (old, r0, c0, r1, c1) => estate.computeAirportEstateSite({ row: r0, col: c0 }, { row: r1, col: c1 }, old);
  ['col', 'row'].forEach((axis) => {
    const old = { ...siteOf(estate, axis, 1, 12, 50, 40), level: 1 };
    const deeper = axis === 'col' ? grow(old, 55, 45, 38, 45) : grow(old, 55, 45, 55, 63);
    assert.equal(deeper.levels, 2, `${axis}: 20 deep`);
    assert.equal(estate.getAirportEstateFrame(deeper.site).length, 12);
    assert.equal(deeper.cost, 0, `${axis}: a level not started is paid for when it starts`);
    const longer = axis === 'col' ? grow(old, 55, 45, 55, 59) : grow(old, 55, 45, 69, 45);
    assert.equal(estate.getAirportEstateFrame(longer.site).length, 20, `${axis}: 20 long`);
    assert.equal(longer.cost, 40000, `${axis}: the started level's length`);
    assert.equal(longer.newTiles.length, 8 * 12);
    // the plan's tiles stay on the map where they were
    [deeper.site, longer.site].forEach((site) => {
      [[0, 0], [9, 11], [6, 5]].forEach(([p, q]) => assert.deepEqual(estate.airportEstatePlanTile(site, p, q), estate.airportEstatePlanTile(old, p, q), `${axis} ${p}:${q}`));
    });
    assert.equal(grow(old, 0, 0, 5, 5).reason, 'apart');
    assert.equal(grow(old, 52, 42, 55, 45).reason, 'same');
    // dragged the wrong way only: the anchored sides do not move
    assert.equal(axis === 'col' ? grow(old, 55, 45, 70, 45).reason : grow(old, 55, 45, 55, 30).reason, 'same');
  });
});

test('a saved airport keeps its site: the old 12-wide plan, or the zone as dragged', () => {
  const estate = loadEstate();
  const legacy = estate.normalizeAirportEstate({ row: 3, col: 4, level: 2, slot: 2 });
  assert.deepEqual([legacy.row, legacy.col, legacy.rows, legacy.cols, legacy.axis, legacy.level, [...legacy.built]], [-5, 4, 20, 12, 'col', 2, [8, 2, 0]]);
  // the old plan's tiles are where the old code put them (its first level's top at the saved row)
  assert.deepEqual({ ...estate.airportEstatePlanTile(legacy, 0, 0) }, { row: 3, col: 4 });
  assert.equal(estate.normalizeAirportEstate({ row: 3, col: 4, level: 9, slot: 99 }).level, 3);
  assert.equal(estate.normalizeAirportEstate(null), null);
  const zone = estate.normalizeAirportEstate({ row: 10, col: 20, rows: 24, cols: 30, axis: 'col', level: 3, built: [99, 2, 0] });
  assert.deepEqual([zone.row, zone.rows, zone.cols, zone.level, [...zone.built]], [14, 20, 30, 2, [estate.getAirportEstateLevelSlots(1, 30).length, 2, 0]],
    "cut to its levels' depth, the first level where it was");
  assert.equal(estate.normalizeAirportEstate({ row: 1, col: 2, rows: 32, cols: 12, level: 3, overrun: 48000 }).overrun, 48000);
  assert.equal('overrun' in estate.normalizeAirportEstate({ row: 1, col: 2 }), false);
});

function worksContext(budget) {
  const placed = [];
  const field = { tiles: {} };
  const ctx = {
    city: { budget, airportEstate: null },
    isAirfieldUnlocked: () => true, isInsideMap: () => true, airfieldTileIsFree: () => true,
    getAirfieldKind: (r, c) => field.tiles[`${r}:${c}`] || null, getAirfieldState: () => field, onAirfieldChanged() {},
    placeInfraBuilding: (scene, row, col, type, model, options) => { placed.push({ row, col, type, artTurn: options.artTurn }); return true; },
    spendBudget(amount) { if (ctx.city.budget < amount) return false; ctx.city.budget -= amount; return true; },
    getCityMonthIndex: () => ctx.month, month: 0, t: (key) => key, getTileId: (r, c) => `${r}:${c}`, zoneMap: [], ZONE_NONE: 0,
  };
  return { ctx, placed, field };
}

// the month-by-month works: no council, the treasury pays each level as it starts
test('the airport zone builds itself a phase a month, starts its next level by itself, and builds a longer stretch', () => {
  const { ctx, placed, field } = worksContext(1000000);
  const estate = loadEstate(ctx);
  const scene = {};
  assert.equal(estate.commitAirportEstateDrag(scene, { row: 0, col: 0 }, { row: 19, col: 23 }), true);
  assert.equal(ctx.city.budget, 1000000 - 210000, 'the first level, 24 long');
  const month = () => { ctx.month += 1; return estate.growAirportEstate(scene); };
  while (estate.getAirportEstateBuildingLevel()) month();
  assert.equal(estate.getAirportEstate().level, 1);
  assert.equal(month(), true, 'the next month the North Runway starts by itself');
  assert.equal(ctx.city.budget, 1000000 - 210000 - 135000);
  while (estate.getAirportEstateBuildingLevel()) month();
  assert.equal(month(), false, '20 deep: no third runway');
  assert.equal(estate.getAirportEstateDailyCap(), 14 + 6, 'a terminal more on each level for each 4 tiles more');
  const before = placed.map((b) => `${b.type}@${b.row}:${b.col}`);
  // longer: 8 tiles more on both levels started
  assert.equal(estate.commitAirportEstateDrag(scene, { row: 10, col: 10 }, { row: 10, col: 31 }), true);
  assert.equal(ctx.city.budget, 1000000 - 210000 - 135000 - 40000 - 30000);
  while (estate.getAirportEstateBuildingLevel()) month();
  assert.equal(estate.getAirportEstateDailyCap(), 24, '14 and a flight for each of 10 terminals more, at most 24');
  assert.deepEqual(placed.slice(0, before.length).map((b) => `${b.type}@${b.row}:${b.col}`), before, 'what was built stays');
  assert.equal(placed.filter((b) => b.type === 'airport_terminal_small').length, 5 + 3 + 5);
  // runways the zone's length: two of 32
  assert.equal(Object.values(field.tiles).filter((k) => k === 'R').length, 64);
});

test('a next level waits for the treasury, and a taller-than-wide zone turns every part a quarter', () => {
  const { ctx } = worksContext(190000);
  const estate = loadEstate(ctx);
  assert.equal(estate.commitAirportEstateDrag({}, { row: 0, col: 0 }, { row: 19, col: 19 }), true);
  while (estate.getAirportEstateBuildingLevel()) { ctx.month += 1; estate.growAirportEstate({}); }
  ctx.month += 1;
  assert.equal(estate.growAirportEstate({}), false, 'no money: the North Runway waits');
  assert.equal(estate.getAirportEstate().level, 1);
  ctx.city.budget = 120000;
  ctx.month += 1;
  assert.equal(estate.growAirportEstate({}), true);
  assert.equal(estate.getAirportEstate().level, 2);
  assert.equal(ctx.city.budget, 0);
  // 16 tall and 12 wide: one runway down the rows, the parts' art turned once
  const tall = worksContext(1e7);
  const turned = loadEstate(tall.ctx);
  turned.commitAirportEstateDrag({}, { row: 0, col: 0 }, { row: 15, col: 11 });
  while (turned.getAirportEstateBuildingLevel()) { tall.ctx.month += 1; turned.growAirportEstate({}); }
  const runwayCols = [...new Set(Object.entries(tall.field.tiles).filter(([, k]) => k === 'R').map(([key]) => Number(key.split(':')[1])))];
  assert.deepEqual(runwayCols, [2], 'one runway, down the rows');
  assert.ok(tall.placed.length && tall.placed.every((b) => b.artTurn === 1), 'every part turned once');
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

test("no council votes for the second and third runways: the zone's depth decides", () => {
  const src = fs.readFileSync(path.join(ROOT, 'council-definitions.js'), 'utf8');
  assert.doesNotMatch(src, /airportSecondRunwayProject|airportThirdRunwayProject/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'council-voting.js'), 'utf8'), /needsAirportLevel/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'airport-estate.js'), 'utf8'), /isCouncilResolutionApproved/);
  const estate = loadEstate();
  assert.deepEqual([11, 12, 19, 20, 31, 32, 40].map((d) => estate.getAirportEstateLevelCount(d)), [0, 1, 1, 2, 2, 3, 3]);
});

test('the runways are named, and each level and each 4 tiles of length lift the per-route cap', () => {
  const estate = loadEstate();
  assert.deepEqual([...estate.AIRPORT_ESTATE_LEVELS.map((l) => estate.AIRPORT_ESTATE_RUNWAY_NAMES[l.runway])], ['南跑道', '北跑道', '三跑']);
  assert.deepEqual([...estate.AIRPORT_ESTATE_LEVELS.map((l) => l.daily)], [10, 14, 18]);
  // a longer zone: a flight more a day for each terminal it adds, never past 24
  assert.deepEqual([12, 16, 20, 36].map((length) => estate.summarizeAirportEstatePlan(1, length).daily), [10, 11, 12, 16]);
  assert.equal(estate.summarizeAirportEstatePlan(3, 36).daily, estate.AIRPORT_ESTATE_MAX_DAILY);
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
