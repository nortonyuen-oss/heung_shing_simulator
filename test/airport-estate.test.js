const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const { AIRFIELD_PART_TERMINALS, getAirfieldPartTerminalGates, analyseAirfield, planAirfieldVisit, airfieldRoutesConflict, getAirfieldMaxDaily, getAirfieldTowerBonus } = require('../airfield-traffic.js');

function loadEstate() {
  const context = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), context);
  vm.runInContext(`${fs.readFileSync(path.join(ROOT, 'airport-estate.js'), 'utf8')}
    globalThis.__estate = { AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, getAirportEstateSlotItems, getAirportEstateLevelLand, getAirportEstateLevelRows, summarizeAirportEstateLevel, normalizeAirportEstate, rollAirportThirdRunwayOverrun, AIRPORT_ESTATE_RUNWAY_NAMES, pickLegacyAirportEstateSite };`, context);
  return context.__estate;
}

// the airport as built to `level`: its tiles and buildings, relative to the site
function layout(estate, level) {
  const tiles = {}; const buildings = [];
  estate.AIRPORT_ESTATE_LEVELS.slice(0, level).forEach((def) => def.slots.forEach((slot) => {
    const items = estate.getAirportEstateSlotItems(slot);
    items.tiles.forEach((t) => { tiles[`${t.row}:${t.col}`] = t.kind; });
    buildings.push(...items.buildings);
  }));
  return { tiles, buildings };
}

test('each level of the planned airport fits its site, nothing overlapping', () => {
  const estate = loadEstate();
  assert.equal(JSON.stringify([1, 2, 3].map((level) => estate.getAirportEstateLevelRows(level))), '[12,20,32]');
  for (let level = 1; level <= 3; level++) {
    const { tiles, buildings } = layout(estate, level);
    const { top, bottom } = estate.AIRPORT_ESTATE_LEVELS[level - 1];
    const inside = (row) => row >= top && row < bottom;
    const taken = new Map(Object.keys(tiles).map((k) => [k, 'tile']));
    buildings.forEach((b) => {
      for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) {
        const key = `${b.row + r}:${b.col + c}`;
        assert.ok(inside(b.row + r) && b.col + c >= 0 && b.col + c < estate.AIRPORT_ESTATE_COLS, `${b.type} inside the level ${level} site`);
        assert.ok(!taken.has(key), `${b.type} at ${key} overlaps ${taken.get(key)} (level ${level})`);
        taken.set(key, b.type);
      }
    });
    Object.keys(tiles).forEach((k) => assert.ok(inside(Number(k.split(':')[0]))));
  }
});

test('every terminal of every level gets its planes: its stands reach a runway', () => {
  const estate = loadEstate();
  const expected = [{ runways: 1, gates: 3 }, { runways: 2, gates: 9 }, { runways: 3, gates: 14 }];
  for (let level = 1; level <= 3; level++) {
    const { tiles, buildings } = layout(estate, level);
    const entries = buildings.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).map((b) => ({ id: `${b.row}:${b.col}`, type: b.type, row: b.row, col: b.col, record: { artTurn: b.turn } }));
    for (let rotation = 0; rotation < 4; rotation++) {
      const gates = getAirfieldPartTerminalGates(entries, rotation);
      const analysis = analyseAirfield((r, c) => tiles[`${r}:${c}`] || null, gates, Object.keys(tiles));
      assert.equal(analysis.runways.length, expected[level - 1].runways, `level ${level}`);
      assert.equal(analysis.gates.length, expected[level - 1].gates, `level ${level}, rotation ${rotation}`);
    }
    const sum = estate.summarizeAirportEstateLevel(level);
    assert.equal(sum.runways, expected[level - 1].runways);
    assert.equal(sum.gates, expected[level - 1].gates);
  }
  // what the routes may fly: 2 + 2 a runway + a flight for two gates, and the tower's lift
  const count = (level) => (type) => layout(estate, level).buildings.filter((b) => b.type === type).length;
  assert.deepEqual([1, 2, 3].map((level) => getAirfieldMaxDaily(expected[level - 1].runways, expected[level - 1].gates) + getAirfieldTowerBonus(count(level))),
    [7, 12, getAirfieldMaxDaily(3, 14) + 3]);
});

test('a level widens the site: its land is the new rows and any spot it builds on the old', () => {
  const estate = loadEstate();
  assert.equal(estate.getAirportEstateLevelLand(1).length, 144);
  const second = estate.getAirportEstateLevelLand(2);
  assert.equal(second.length, 8 * 12);
  assert.ok(second.every((t) => t.row >= -8 && t.row < 0), 'the second level widens the site to the north');
  const third = estate.getAirportEstateLevelLand(3);
  assert.equal(third.length, 12 * 12);
  assert.ok(third.every((t) => t.row >= -20 && t.row < -8));
  assert.equal(estate.normalizeAirportEstate({ row: 3, col: 4, level: 9, slot: 99 }).level, 3);
  assert.equal(estate.normalizeAirportEstate(null), null);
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

test('the second and third runway are council projects that need the level before', () => {
  const src = fs.readFileSync(path.join(ROOT, 'council-definitions.js'), 'utf8');
  assert.match(src, /id: 'airportSecondRunwayProject'[\s\S]*?requiresAirportLevel: 1/);
  assert.match(src, /id: 'airportThirdRunwayProject'[\s\S]*?requiresAirportLevel: 2/);
  assert.match(fs.readFileSync(path.join(ROOT, 'council-voting.js'), 'utf8'), /needsAirportLevel/);
});

test('the runways are named, each level lifts the per-route cap, and the overrun survives a save', () => {
  const estate = loadEstate();
  assert.deepEqual([...estate.AIRPORT_ESTATE_LEVELS.map((l) => estate.AIRPORT_ESTATE_RUNWAY_NAMES[l.runway])], ['南跑道', '北跑道', '三跑']);
  assert.deepEqual([...estate.AIRPORT_ESTATE_LEVELS.map((l) => l.daily)], [10, 14, 18]);
  assert.equal(estate.normalizeAirportEstate({ row: 1, col: 2, level: 3, overrun: 48000 }).overrun, 48000);
  assert.equal('overrun' in estate.normalizeAirportEstate({ row: 1, col: 2 }), false);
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

test('二跑 and 三跑 wait on flights, passengers, population and commerce', () => {
  const src = fs.readFileSync(path.join(ROOT, 'council-definitions.js'), 'utf8');
  assert.match(src, /id: 'airportSecondRunwayProject'[\s\S]*?requiresAirportDailyFlights: 40,[\s\S]*?requiresAirportDailyPassengers: 3000,[\s\S]*?unlockPopulation: 150000,[\s\S]*?requiresCommercialCount: 200/);
  assert.match(src, /id: 'airportThirdRunwayProject'[\s\S]*?requiresAirportDailyFlights: 80,[\s\S]*?requiresAirportDailyPassengers: 6000,[\s\S]*?unlockPopulation: 250000,[\s\S]*?requiresCommercialCount: 400/);
  const voting = fs.readFileSync(path.join(ROOT, 'council-voting.js'), 'utf8');
  ['airportFlights', 'airportPassengers', 'commercial'].forEach((reason) => assert.match(voting, new RegExp(`reason: '${reason}'`)));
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
