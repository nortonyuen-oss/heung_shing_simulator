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

test('terminal tiles: tool kind, cost, and gate markings on a beside apron', () => {
  const { airfieldProject } = require('../airfield.js');
  assert.equal(AIRFIELD.toolKinds['airfield-terminal'], 'B');
  assert.ok(AIRFIELD.cost.B > AIRFIELD.cost.A);
  const neigh = { n: 'B', s: '', e: 'A', w: 'A' };
  assert.deepEqual(airfieldColourAt('A', neigh, 0.5, 0.5, 0.5), [226, 190, 50, 255]); // stand centreline
  assert.notEqual(airfieldTextureKey('A', neigh, 0), airfieldTextureKey('A', { n: 'A', s: '', e: 'A', w: 'A' }, 0));
  // terminal textures ignore non-terminal neighbours, and merge with terminal ones
  assert.equal(airfieldTextureKey('B', { n: 'R', s: 'A', e: '', w: '' }, 0), airfieldTextureKey('B', { n: '', s: '', e: '', w: '' }, 0));
  assert.notEqual(airfieldTextureKey('B', { n: 'B', s: '', e: '', w: '' }, 0), airfieldTextureKey('B', { n: '', s: '', e: '', w: '' }, 0));
  // projection: the tile centre sits mid-width, one half-tile down; height lifts it
  const p = airfieldProject(0.5, 0.5, 200, 100, 0, 0); const q = airfieldProject(0.5, 0.5, 200, 100, 0, 30);
  assert.equal(p.x, 100); assert.equal(p.y, 50); assert.equal(q.y, 20);
});
