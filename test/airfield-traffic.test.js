const test = require('node:test');
const assert = require('node:assert/strict');
const { findAirfieldRunways, analyseAirfield, planAirfieldVisit, getAirfieldGateCap, getAirfieldMaxDaily } = require('../airfield-traffic.js');

function layout() {
  const cells = {};
  for (let c = 0; c < 8; c++) cells[`5:${c}`] = 'R';        // runway along the columns
  cells['6:3'] = 'T'; cells['7:3'] = 'T'; cells['8:3'] = 'A'; // taxiway down to an apron tile
  cells['8:4'] = 'A';
  const terminal = new Set(['9:3', '9:4']);                  // the terminal south of the apron
  const kindAt = (r, c) => cells[`${r}:${c}`] || null;
  return { kindAt, terminalAt: (r, c) => terminal.has(`${r}:${c}`), keys: Object.keys(cells) };
}

test('a runway needs a straight run of six', () => {
  const { kindAt, keys } = layout();
  const runways = findAirfieldRunways(kindAt, keys);
  assert.equal(runways.length, 1);
  assert.equal(runways[0].tiles.length, 8);
  assert.equal(findAirfieldRunways((r, c) => (r === 0 && c < 5 ? 'R' : null), ['0:0', '0:1', '0:2', '0:3', '0:4']).length, 0);
});

test('gates need a terminal on one side, paving opposite, and a way to the runway', () => {
  const { kindAt, terminalAt, keys } = layout();
  const a = analyseAirfield(kindAt, terminalAt, keys);
  // (8:3) has paving (7:3) opposite the terminal; (8:4) has none opposite (7:4 empty)
  assert.deepEqual(a.gates.map((g) => g.key), ['mod:8:3']);
  assert.equal(a.gates[0].entry.row, 7);
});

test('a visit lands, taxis to the gate nose-in, and leaves from the runway end nearest the exit', () => {
  const { kindAt, terminalAt, keys } = layout();
  const a = analyseAirfield(kindAt, terminalAt, keys);
  const plan = planAirfieldVisit(a, 'mod:8:3', () => 0.1);
  assert.ok(plan);
  const byKey = Object.fromEntries(plan.ground.filter((p) => p.key).map((p) => [p.key, p]));
  assert.deepEqual(Object.keys(byKey).sort(), ['gate', 'landEnd', 'landStart', 'liftoff', 'takeoffStart']);
  // the exit is at column 3 of 0..7 (the near half): land from the far end (col 7), take off from col 0
  assert.equal(byKey.landEnd.col, 3);
  assert.ok(byKey.landStart.col > 7);
  assert.equal(byKey.takeoffStart.col, 0);
  assert.ok(byKey.liftoff.col > 7);
  // the stand is on the apron tile, a touch toward the terminal (south)
  assert.equal(byKey.gate.col, 3);
  assert.ok(byKey.gate.row > 8 && byKey.gate.row < 8.5);
  // approach ends at touchdown, departure starts at liftoff
  assert.equal(plan.departure[0].col, byKey.liftoff.col);
  assert.ok(plan.tiles.includes('7:3') && plan.tiles.includes('5:0'));
});

test('no runway or no reachable gate means no visit', () => {
  const { kindAt, terminalAt, keys } = layout();
  const a = analyseAirfield(kindAt, terminalAt, keys);
  assert.equal(planAirfieldVisit(a, 'mod:1:1'), null);
  const cut = analyseAirfield((r, c) => (r === 7 && c === 3 ? null : kindAt(r, c)), terminalAt, keys);
  assert.equal(cut.gates.length, 0);
});

test('gate cap follows the flights ordered and the gates laid', () => {
  assert.equal(getAirfieldGateCap(4, 0), 0);     // no flights ordered, no aircraft
  assert.equal(getAirfieldGateCap(2, 30), 2);    // never more than the gates
  assert.equal(getAirfieldGateCap(6, 4), 2);
  assert.equal(getAirfieldGateCap(0, 30), 0);
});

test('route cap grows with runways and gates; nothing without both', () => {
  assert.equal(getAirfieldMaxDaily(0, 6), 0);
  assert.equal(getAirfieldMaxDaily(1, 0), 0);
  assert.equal(getAirfieldMaxDaily(1, 6), 7);    // 2 + 2 + 3
  assert.equal(getAirfieldMaxDaily(2, 8), 10);   // 2 + 4 + 4
  assert.equal(getAirfieldMaxDaily(9, 99), 18);  // capped
});
