const test = require('node:test');
const assert = require('node:assert/strict');
const { getAirfieldLightPoints, isAirportGlassPixel } = require('../airport-lights.js');

// a 6-tile runway along the columns at row 2, a taxiway along row 0 joined by one link
function field() {
  const tiles = {};
  for (let c = 0; c < 6; c++) { tiles[`2:${c}`] = 'R'; tiles[`0:${c}`] = 'T'; }
  tiles['1:2'] = 'T';
  return { kindAt: (r, c) => tiles[`${r}:${c}`] || null, keys: Object.keys(tiles) };
}

test('runway lights: white edges on both sides, green and red bars and approach strobes at each end', () => {
  const { kindAt, keys } = field();
  const points = getAirfieldLightPoints(kindAt, keys);
  const edges = points.filter((p) => p.role === 'runwayEdge');
  assert.equal(edges.length, 6 * 4);
  const green = points.filter((p) => p.role === 'threshold');
  assert.equal(green.length, 10);
  assert.ok(green.some((p) => p.col < 0) && green.some((p) => p.col > 5));
  const strobes = points.filter((p) => p.kind === 'strobe');
  assert.equal(strobes.length, 8);
  assert.ok(strobes.every((p) => p.row === 2 && (p.col < -0.5 || p.col > 5.5)), 'the strobes out beyond the ends, on the centre line');
});

test('taxiway lights: blue edges only where the paving stops, a green stud on each tile', () => {
  const { kindAt, keys } = field();
  const points = getAirfieldLightPoints(kindAt, keys);
  const blue = points.filter((p) => p.role === 'taxiEdge');
  assert.ok(blue.length > 0);
  // none on the link's side toward the runway or between taxiway tiles
  assert.ok(!blue.some((p) => p.row > 1.4 && p.row < 1.6 && p.col > 1.6 && p.col < 2.4));
  // each blue light is on a side whose neighbour is not paved
  blue.forEach((p) => {
    const r0 = Math.round(p.row); const c0 = Math.round(p.col);
    const sr = Math.abs(p.row - r0) > 0.4 ? Math.sign(p.row - r0) : 0; const sc = Math.abs(p.col - c0) > 0.4 ? Math.sign(p.col - c0) : 0;
    assert.ok(!['R', 'T', 'A'].includes(kindAt(r0 + sr, c0 + sc)), `blue at ${p.row},${p.col}`);
  });
  assert.equal(points.filter((p) => p.role === 'taxiCentre').length, 7);
});

test('glass is picked out by colour, not the roof, the apron or the grass', () => {
  assert.ok(isAirportGlassPixel(70, 110, 130));      // teal glass
  assert.ok(!isAirportGlassPixel(180, 182, 186));    // silver roof
  assert.ok(!isAirportGlassPixel(132, 122, 114));    // apron concrete
  assert.ok(!isAirportGlassPixel(70, 120, 50));      // grass
});
