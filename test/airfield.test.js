const test = require('node:test');
const assert = require('node:assert/strict');
const { AIRFIELD, AIRFIELD_PRESETS, getAirfieldPresetTiles, normalizeAirfieldState, getAirfieldNeighbours, getAirfieldRunwayShape, airfieldTextureKey, airfieldColourAt } = require('../airfield.js');

const grid = (cells) => (r, c) => cells[`${r}:${c}`] || '';

test('runway shapes auto-join: end, straight, corner, tee, cross', () => {
  const shape = (cells, r, c) => getAirfieldRunwayShape(getAirfieldNeighbours(r, c, grid(cells)));
  assert.equal(shape({ '5:5': 'R' }, 5, 5), 'isolated');
  assert.equal(shape({ '5:5': 'R', '5:6': 'R' }, 5, 5), 'end');
  assert.equal(shape({ '5:4': 'R', '5:5': 'R', '5:6': 'R' }, 5, 5), 'straight');
  assert.equal(shape({ '4:5': 'R', '5:5': 'R', '5:6': 'R' }, 5, 5), 'corner');
  assert.equal(shape({ '4:5': 'R', '5:4': 'R', '5:5': 'R', '5:6': 'R' }, 5, 5), 'tee');
  assert.equal(shape({ '4:5': 'R', '6:5': 'R', '5:4': 'R', '5:5': 'R', '5:6': 'R' }, 5, 5), 'cross');
});

test('normalizeAirfieldState drops bad keys and kinds', () => {
  const s = normalizeAirfieldState({ tiles: { '1:2': 'R', 'x': 'R', '3:4': 'Z', '5:6': 'A' } });
  assert.deepEqual(s.tiles, { '1:2': 'R', '5:6': 'A' });
  assert.deepEqual(normalizeAirfieldState(null).tiles, {});
});

test('texture keys differ by joins and view, and are stable', () => {
  const a = airfieldTextureKey('R', { n: 'R', s: 'R', e: '', w: '' }, 0);
  const b = airfieldTextureKey('R', { n: 'R', s: '', e: 'R', w: '' }, 0);
  assert.notEqual(a, b);
  assert.notEqual(a, airfieldTextureKey('R', { n: 'R', s: 'R', e: '', w: '' }, 1));
  assert.equal(a, airfieldTextureKey('R', { n: 'R', s: 'R', e: '', w: '' }, 4));
});

test('colour function returns RGBA for every kind', () => {
  ['R', 'T', 'A'].forEach((kind) => {
    const px = airfieldColourAt(kind, { n: 'R', s: 'R', e: '', w: '' }, 0.5, 0.5, 1);
    assert.equal(px.length, 4);
  });
  assert.ok(AIRFIELD.toolKinds['airfield-runway']);
});

test('apron beside a taxiway draws a stand lead-in and stop bar', () => {
  const neigh = { n: 'T', s: '', e: 'A', w: 'A' };
  const line = airfieldColourAt('A', neigh, 0.2, 0.5, 0.5);   // on the centreline near the taxiway
  const bar = airfieldColourAt('A', neigh, 0.5, 0.6, 0.5);    // on the stop bar
  const plain = airfieldColourAt('A', neigh, 0.2, 0.9, 0.5);
  assert.deepEqual(line, [226, 190, 50, 255]);
  assert.deepEqual(bar, [226, 190, 50, 255]);
  assert.notDeepEqual(plain, line);
  assert.notEqual(airfieldTextureKey('A', neigh, 0), airfieldTextureKey('A', { n: 'A', s: '', e: 'A', w: 'A' }, 0));
});

test('painted terminal beside the modular airfield: an apron tile must touch the lot', () => {
  const { airportTerminalTouchesApron } = require('../airport-routes.js');
  const cells = { '12:9': 'A', '20:20': 'R' };
  const at = (r, c) => cells[`${r}:${c}`] || null;
  assert.equal(airportTerminalTouchesApron(10, 10, 6, at), true);    // 12:9 is against the west side of the lot
  assert.equal(airportTerminalTouchesApron(10, 3, 6, at), true);     // and against the east side of this one
  assert.equal(airportTerminalTouchesApron(10, 4, 6, at), false);    // it is inside this lot
  assert.equal(airportTerminalTouchesApron(20, 21, 6, at), false);   // runway is not an apron
});

test('the standard 12x12 preset: sizes, costs, one runway, links, a ring round the terminal lot', () => {
  const p = AIRFIELD_PRESETS.standard12;
  assert.equal(p.rows.length, 12);
  assert.ok(p.rows.every((r) => r.length === 12));
  const tiles = getAirfieldPresetTiles('standard12');
  const at = (r, c) => tiles.find((t) => t.row === r && t.col === c)?.kind || null;
  assert.equal(tiles.filter((t) => t.kind === 'R').length, 12);
  // the 6x6 terminal lot is empty and ringed by apron on all four sides
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) assert.equal(at(p.terminal.row + i, p.terminal.col + j), null);
    assert.equal(at(p.terminal.row - 1, p.terminal.col + i), 'A');
    assert.equal(at(p.terminal.row + 6, p.terminal.col + i), 'A');
    assert.equal(at(p.terminal.row + i, p.terminal.col - 1), 'A');
    assert.equal(at(p.terminal.row + i, p.terminal.col + 6), 'A');
  }
  const cost = tiles.reduce((sum, t) => sum + AIRFIELD.cost[t.kind], 0);
  assert.equal(cost, 12 * 650 + 17 * 280 + 28 * 380);
});
