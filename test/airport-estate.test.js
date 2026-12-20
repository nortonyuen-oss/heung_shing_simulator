const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const { AIRFIELD_PART_TERMINALS, getAirfieldPartTerminalGates, analyseAirfield, getAirfieldMaxDaily, getAirfieldTowerBonus } = require('../airfield-traffic.js');

function loadEstate() {
  const context = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), context);
  vm.runInContext(`${fs.readFileSync(path.join(ROOT, 'airport-estate.js'), 'utf8')}
    globalThis.__estate = { AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, getAirportEstateSlotItems, getAirportEstateLevelLand, summarizeAirportEstateLevel, normalizeAirportEstate };`, context);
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
  assert.equal(JSON.stringify(estate.AIRPORT_ESTATE_LEVELS.map((l) => l.rows)), '[12,20,30]');
  for (let level = 1; level <= 3; level++) {
    const { tiles, buildings } = layout(estate, level);
    const rows = estate.AIRPORT_ESTATE_LEVELS[level - 1].rows;
    const taken = new Map(Object.keys(tiles).map((k) => [k, 'tile']));
    buildings.forEach((b) => {
      for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) {
        const key = `${b.row + r}:${b.col + c}`;
        assert.ok(b.row + r < rows && b.col + c < estate.AIRPORT_ESTATE_COLS, `${b.type} inside the level ${level} site`);
        assert.ok(!taken.has(key), `${b.type} at ${key} overlaps ${taken.get(key)} (level ${level})`);
        taken.set(key, b.type);
      }
    });
    Object.keys(tiles).forEach((k) => assert.ok(Number(k.split(':')[0]) < rows));
  }
});

test('every terminal of every level gets its planes: its stands reach a runway', () => {
  const estate = loadEstate();
  const expected = [{ runways: 1, gates: 3 }, { runways: 2, gates: 9 }, { runways: 3, gates: 12 }];
  for (let level = 1; level <= 3; level++) {
    const { tiles, buildings } = layout(estate, level);
    const entries = buildings.filter((b) => AIRFIELD_PART_TERMINALS[b.type]).map((b) => ({ id: `${b.row}:${b.col}`, type: b.type, row: b.row, col: b.col }));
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
    [2 + 2 + 1 + 2, 2 + 4 + 4 + 2, Math.min(18, 2 + 6 + 6) + 3]);
});

test('a level widens the site: its land is the new rows and any spot it builds on the old', () => {
  const estate = loadEstate();
  assert.equal(estate.getAirportEstateLevelLand(1).length, 144);
  const second = estate.getAirportEstateLevelLand(2);
  assert.ok(second.some((t) => t.row === 2 && t.col === 6), 'the corner terminal on the first level land');
  assert.equal(second.filter((t) => t.row >= 12).length, 8 * 12);
  assert.equal(estate.normalizeAirportEstate({ row: 3, col: 4, level: 9, slot: 99 }).level, 3);
  assert.equal(estate.normalizeAirportEstate(null), null);
});

test('the second and third runway are council projects that need the level before', () => {
  const src = fs.readFileSync(path.join(ROOT, 'council-definitions.js'), 'utf8');
  assert.match(src, /id: 'airportSecondRunwayProject'[\s\S]*?requiresAirportLevel: 1/);
  assert.match(src, /id: 'airportThirdRunwayProject'[\s\S]*?requiresAirportLevel: 2/);
  assert.match(fs.readFileSync(path.join(ROOT, 'council-voting.js'), 'utf8'), /needsAirportLevel/);
});
