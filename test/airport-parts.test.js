const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {
  AIRFIELD_PART_TERMINALS, getAirfieldPartTerminalGates, getAirfieldTowerBonus, analyseAirfield,
} = require('../airfield-traffic.js');
const { whyNotAirfieldPartTerminal } = require('../airport-routes.js');

const ROOT = path.join(__dirname, '..');

function loadConstants() {
  const context = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), context);
  return context;
}

test('every airport part has its four pictures, and the pack turns the other way round from the airport', () => {
  const c = loadConstants();
  const types = vm.runInContext('Object.keys(AIRPORT_PART_TYPES)', c);
  assert.equal(types.length, 9);
  for (const type of types) {
    for (let rotation = 0; rotation < 4; rotation++) {
      const model = vm.runInContext(`SPECIAL_BUILDING_ROTATION_MODELS[${JSON.stringify(type)}][${rotation}]`, c);
      assert.ok(fs.existsSync(path.join(ROOT, model.path)), model.path);
      assert.equal(model.footprintCols, model.footprintRows, 'square lots only (building sprites do not turn)');
    }
    assert.ok(vm.runInContext(`SPECIAL_BUILDING_COSTS[${JSON.stringify(type)}] > 0`, c));
    assert.equal(vm.runInContext(`SPECIAL_BUILDING_UNLOCKS[${JSON.stringify(type)}].requiresResolution`, c), 'roseGardenAirportProject');
  }
  assert.deepEqual([0, 1, 2, 3].map((r) => vm.runInContext(`getAirportPartPicture(${r})`, c)), [0, 3, 2, 1]);
});

test('the pack terminals give a stand per jet bridge, out on their own apron (+row side), nosing in toward -row', () => {
  for (const picture of AIRFIELD_PART_TERMINALS.airport_terminal_small.pictures) assert.equal(picture.tips.length, 2);
  for (const picture of AIRFIELD_PART_TERMINALS.airport_terminal_medium.pictures) assert.equal(picture.tips.length, 3);
  const gates = getAirfieldPartTerminalGates([
    { id: '10:20', type: 'airport_terminal_medium', row: 10, col: 20 },
    { id: '0:0', type: 'airport_tower_small', row: 0, col: 0 },
  ], 0);
  assert.equal(gates.length, 3);
  gates.forEach((gate, index) => {
    assert.equal(gate.key, `mod:10:20:${index}`);
    assert.deepEqual(gate.heading, { dRow: -1, dCol: 0 });
    assert.ok(gate.stand.row > 10 + 3 && gate.stand.row < 10 + 6, 'on the apron half of the lot');
    assert.ok(gate.stand.col > 20 && gate.stand.col < 26);
  });
  // each view's stands follow that picture's own bridges (generated art: they sit up to ~1.2 tiles apart), but the lot is the same: the planes nose in toward -row
  // in every view, on the apron half, numbered along the lot the same way
  for (let rotation = 0; rotation < 4; rotation++) {
    const turned = getAirfieldPartTerminalGates([{ id: '10:20', type: 'airport_terminal_medium', row: 10, col: 20 }], rotation);
    assert.equal(turned.length, 3);
    turned.forEach((gate, index) => {
      assert.deepEqual(gate.heading, { dRow: -1, dCol: 0 }, `rotation ${rotation}`);
      assert.ok(Math.abs(gate.stand.row - gates[index].stand.row) < 1.5 && Math.abs(gate.stand.col - gates[index].stand.col) < 1.5);
    });
    assert.deepEqual(turned.map((g) => g.facing), Array(3).fill(['ne', 'se', 'sw', 'nw'][rotation]));
  }
  // with an apron row along the lot's +row edge, every stand is reachable from a runway beyond it
  const cells = {};
  for (let c = 18; c < 28; c++) { cells[`16:${c}`] = 'A'; cells[`17:${c}`] = 'T'; cells[`19:${c}`] = 'R'; }
  cells['18:21'] = 'T';
  const analysis = analyseAirfield((r, c) => cells[`${r}:${c}`] || null, gates, Object.keys(cells));
  assert.equal(analysis.gates.length, 3);
});

test('a pack terminal needs paving along its apron edge; the best control tower lifts the daily flights', () => {
  global.isAirfieldUnlocked = () => true;
  global.AIRFIELD_PART_TERMINALS = AIRFIELD_PART_TERMINALS;
  try {
    const at = (cells) => (r, c) => cells[`${r}:${c}`] || null;
    assert.equal(whyNotAirfieldPartTerminal(0, 0, 'airport_terminal_small', at({ '4:2': 'A' })), '');
    assert.equal(whyNotAirfieldPartTerminal(0, 0, 'airport_terminal_small', at({ '4:3': 'T' })), '');
    assert.notEqual(whyNotAirfieldPartTerminal(0, 0, 'airport_terminal_small', at({ '-1:2': 'A', '2:4': 'A' })), '');
    assert.equal(whyNotAirfieldPartTerminal(0, 0, 'airport_radar', at({})), '', 'not a terminal: no rule here');
  } finally { delete global.isAirfieldUnlocked; delete global.AIRFIELD_PART_TERMINALS; }
  assert.equal(getAirfieldTowerBonus(() => 0), 0);
  assert.equal(getAirfieldTowerBonus((t) => (t === 'airport_tower_small' ? 2 : 0)), 2);
  assert.equal(getAirfieldTowerBonus(() => 1), 3);
});
