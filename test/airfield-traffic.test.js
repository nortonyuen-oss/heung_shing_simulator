const test = require('node:test');
const assert = require('node:assert/strict');
const { findAirfieldRunways, analyseAirfield, planAirfieldVisit, pickAirfieldGateKey, getAirfieldGateCap, getAirfieldMaxDaily } = require('../airfield-traffic.js');

function layout() {
  const cells = {};
  for (let c = 0; c < 8; c++) cells[`5:${c}`] = 'R';        // runway along the columns
  cells['6:3'] = 'T'; cells['7:3'] = 'T'; cells['8:3'] = 'A'; // taxiway down to an apron tile
  cells['8:4'] = 'A'; cells['8:5'] = 'A';
  // a terminal whose gate side faces west, at (7..12, 6..11): stands at col 7.5, noses in along +col
  const gates = [
    { key: 'mod:7:6:0', terminalId: '7:6', stand: { row: 8.1, col: 7.5 }, heading: { dRow: 0, dCol: 1 } },
    { key: 'mod:7:6:1', terminalId: '7:6', stand: { row: 10.1, col: 7.5 }, heading: { dRow: 0, dCol: 1 } },
  ];
  const kindAt = (r, c) => cells[`${r}:${c}`] || null;
  return { kindAt, gates, keys: Object.keys(cells) };
}

test('a runway needs a straight run of six', () => {
  const { kindAt, keys } = layout();
  const runways = findAirfieldRunways(kindAt, keys);
  assert.equal(runways.length, 1);
  assert.equal(runways[0].tiles.length, 8);
  assert.equal(findAirfieldRunways((r, c) => (r === 0 && c < 5 ? 'R' : null), ['0:0', '0:1', '0:2', '0:3', '0:4']).length, 0);
});

test('a gate needs paving behind its stand (along the heading) that reaches the runway', () => {
  const { kindAt, gates, keys } = layout();
  const a = analyseAirfield(kindAt, gates, keys);
  // stand 1 (row 8) has apron at 8:5 behind it; stand 2 (row 10) has nothing
  assert.deepEqual(a.gates.map((g) => g.key), ['mod:7:6:0']);
  assert.deepEqual(a.gates[0].entry, { row: 8, col: 5 });
});

test('a visit lands, taxis in along the heading to the stand, and leaves from the runway end nearest the exit', () => {
  const { kindAt, gates, keys } = layout();
  const a = analyseAirfield(kindAt, gates, keys);
  const plan = planAirfieldVisit(a, 'mod:7:6:0', () => 0.1);
  assert.ok(plan);
  const byKey = Object.fromEntries(plan.ground.filter((p) => p.key).map((p) => [p.key, p]));
  assert.deepEqual(Object.keys(byKey).sort(), ['gate', 'landEnd', 'landStart', 'liftoff', 'takeoffStart']);
  // the exit is at column 3 of 0..7 (the near half): land from the far end (col 7), take off from col 0
  assert.equal(byKey.landEnd.col, 3);
  assert.ok(byKey.landStart.col > 7);
  assert.equal(byKey.takeoffStart.col, 0);
  assert.ok(byKey.liftoff.col > 7);
  // the stand is exactly the calibrated point; the plane comes in along the row, from the entry tile's column
  assert.deepEqual([byKey.gate.row, byKey.gate.col], [8.1, 7.5]);
  const i = plan.ground.findIndex((p) => p.key === 'gate');
  assert.deepEqual([plan.ground[i - 1].row, plan.ground[i - 1].col], [8.1, 5]);   // lined up on the stand's row
  assert.equal(plan.departure[0].col, byKey.liftoff.col);
  assert.equal(plan.terminalId, '7:6');
  assert.ok(plan.tiles.includes('7:3') && plan.tiles.includes('5:0'));
});

test('no runway or no reachable gate means no visit', () => {
  const { kindAt, gates, keys } = layout();
  const a = analyseAirfield(kindAt, gates, keys);
  assert.equal(planAirfieldVisit(a, 'mod:9:9:9'), null);
  const cut = analyseAirfield((r, c) => (r === 7 && c === 3 ? null : kindAt(r, c)), gates, keys);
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

test('the deepest free gate is taken first', () => {
  const entry = { analysis: { gates: [
    { key: 'a', stand: { row: 1, col: 5 }, heading: { dRow: 0, dCol: 1 } },
    { key: 'b', stand: { row: 2, col: 7 }, heading: { dRow: 0, dCol: 1 } },
    { key: 'c', stand: { row: 3, col: 6 }, heading: { dRow: 0, dCol: 1 } },
  ] } };
  assert.equal(pickAirfieldGateKey(entry, ['a', 'b', 'c']), 'b');
  assert.equal(pickAirfieldGateKey(entry, ['a', 'c']), 'c');
});
