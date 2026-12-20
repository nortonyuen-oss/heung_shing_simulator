const test = require('node:test');
const assert = require('node:assert/strict');
const { AIRFIELD, normalizeAirfieldState, getAirfieldNeighbours, getAirfieldRunwayShape, airfieldTextureKey, airfieldColourAt } = require('../airfield.js');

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

test('painted terminal beside the modular airfield: needs a touching apron tile; gates draw beside it', () => {
  const { airportTerminalTouchesApron } = require('../airport-routes.js');
  const cells = { '9:12': 'A', '20:20': 'R' };
  const at = (r, c) => cells[`${r}:${c}`] || null;
  assert.equal(airportTerminalTouchesApron(10, 6, 6, at), false);   // 9:12 is diagonal to the lot's corner
  assert.equal(airportTerminalTouchesApron(10, 7, 6, at), true);    // 9:12 lies on the lot's north edge
  assert.equal(airportTerminalTouchesApron(3, 7, 6, at), true);     // and on its south edge
  assert.equal(airportTerminalTouchesApron(20, 14, 6, at), false);  // runway is not an apron
  const neigh = { n: 'B', s: '', e: 'A', w: 'A' };
  assert.deepEqual(airfieldColourAt('A', neigh, 0.5, 0.5, 0.5), [226, 190, 50, 255]); // stand centreline
  assert.notEqual(airfieldTextureKey('A', neigh, 0), airfieldTextureKey('A', { n: 'A', s: '', e: 'A', w: 'A' }, 0));
});
