'use strict';

// The scenery past the map's edges (Norton 2026-12-05): map-backdrop.js's strips and sky and
// regional-landscape.js's ring (區域景觀延伸) - which tiles make up each edge at each turn of the
// map, land or sea along them, where the harbour skyline goes, how the ring's fog and ground shade
// grade out from the map, and when it all has to be rebuilt. The drawing itself is covered by
// scripts/smoke-map-backdrop.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (fileName) => fs.readFileSync(path.join(ROOT, fileName), 'utf8');

// main.js's isoToScreen as it is (the backdrop inverts its turn)
function isoToScreenSource() {
  const text = source('main.js');
  const start = text.indexOf('function isoToScreen(col, row) {');
  assert.ok(start >= 0, 'isoToScreen in main.js');
  return text.slice(start, text.indexOf('\n}\n', start) + 3);
}

function load({ width = 40, height = 30, land = () => true, heights = () => 0 } = {}) {
  const context = vm.createContext({
    console, Phaser: { WEBGL: 2 },
    MAP_WIDTH: width, MAP_HEIGHT: height, mapRotation: 0, ORIGIN_X: 1000,
    TILE_WIDTH: 100, TILE_HEIGHT: 50, TILE_IMAGE_HEIGHT: 65, GROUND: 0, WATER: 1, ROAD: 2, HILL: 3,
  });
  context.mapData = Array.from({ length: height }, (_, row) => Array.from({ length: width }, (_, col) => {
    const kind = land(row, col);
    return kind === 'road' ? 2 : kind === 'hill' ? 3 : kind ? 0 : 1;
  }));
  context.getTileHeight = (row, col) => heights(row, col);
  context.getTileKey = (row, col) => (context.mapData[row][col] === 3 ? 'hill_plateau' : 'ground_full');
  // a road meets the west edge head-on when the tile inside it is road too (tile-keys.js's rule, in short)
  context.getRoadEdgeExitSide = (row, col) => (col === 0 && context.mapData[row][1] === 2 ? 'w' : null);
  vm.runInContext(isoToScreenSource(), context);
  vm.runInContext(source('map-backdrop.js'), context, { filename: 'map-backdrop.js' });
  vm.runInContext(source('regional-landscape.js'), context, { filename: 'regional-landscape.js' });
  return context;
}

test('a far-edge position names the tile isoToScreen draws there, at every turn', () => {
  const context = load({ width: 7, height: 5 });
  for (let rotation = 0; rotation < 4; rotation++) {
    context.mapRotation = rotation;
    const { cols, rows } = context.getBackdropVisualSize();
    assert.equal(cols * rows, 35);
    for (let row = 0; row < 5; row++) for (let col = 0; col < 7; col++) {
      const screen = context.isoToScreen(col, row);
      const vizCol = Math.round(((screen.x - 1000) / 50 + screen.y / 25) / 2);
      const vizRow = Math.round((screen.y / 25 - (screen.x - 1000) / 50) / 2);
      assert.ok(vizCol >= 0 && vizCol < cols && vizRow >= 0 && vizRow < rows, `turn ${rotation}: (${col}, ${row}) on screen`);
      assert.deepEqual({ ...context.backdropVisualToTile(vizCol, vizRow) }, { row, col }, `turn ${rotation}: (${col}, ${row})`);
    }
  }
});

test('land and sea along the far edges follow the map as it turns', () => {
  // land in the west (col < 10) and the north (row < 5); the rest sea
  const context = load({ land: (row, col) => col < 10 || row < 5 });
  let edges = context.readBackdropEdges();
  assert.equal(edges.right.length, 40, 'turn 0: the far edge along row 0 is all land');
  assert.ok(edges.right.every((v) => v === 1));
  assert.ok(edges.left.every((v) => v === 1), 'turn 0: the far edge along column 0 is all land');
  context.mapRotation = 2; // the south and east edges are now the far ones
  edges = context.readBackdropEdges();
  assert.deepEqual([...edges.right].map((v) => v >= 0.5), Array.from({ length: 40 }, (_, i) => i >= 30), 'turn 2: sea until the western land');
  assert.ok(edges.left.slice(0, 25).every((v) => v === 0), 'turn 2: the eastern edge is sea until the northern land');
  assert.ok(edges.left.slice(-3).every((v) => v === 1));
});

test('land along an edge is smoothed, the skyline needs a long stretch of sea', () => {
  const context = load();
  const edge = [...Array(30).fill(1), ...Array(60).fill(0), ...Array(10).fill(1)];
  assert.equal(context.backdropLandAt(edge, 5), 1);
  assert.equal(context.backdropLandAt(edge, 60), 0);
  const middle = context.backdropLandAt(edge, 30);
  assert.ok(middle > 0 && middle < 1, 'a soft change at the shore');
  assert.deepEqual({ ...context.findBackdropSkylineRun({ right: edge, left: Array(100).fill(1) }) }, { side: 'right', start: 30, end: 90 });
  assert.equal(context.findBackdropSkylineRun({ right: [...Array(70).fill(1), ...Array(30).fill(0)], left: Array(100).fill(1) }), null, '30 tiles of sea is too short');
});

test('the backdrop is rebuilt when its edges, the map or the turn change - not for the inside', () => {
  const context = load({ land: (row, col) => col < 10 });
  const scene = { offsetX: 0, offsetY: 0 };
  const signature = () => context.getBackdropSignature(scene, context.readBackdropEdges());
  const first = signature();
  context.mapData[15][20] = 0; // an island in the middle
  assert.equal(signature(), first, 'the inside does not matter');
  for (let row = 0; row < 3; row++) context.mapData[row][20] = 0; // reclaimed land on the far edge
  assert.notEqual(signature(), first);
  const second = signature();
  context.mapRotation = 1;
  assert.notEqual(signature(), second);
  context.mapRotation = 0;
  scene.offsetX = 5;
  assert.notEqual(signature(), second);
});

test('the backdrop pictures exist at the sizes the layers give', () => {
  const context = load();
  const layers = vm.runInContext('BACKDROP_LAYERS', context);
  for (const layer of layers) {
    const file = path.join(ROOT, layer.path);
    assert.ok(fs.existsSync(file), layer.path);
    const data = fs.readFileSync(file);
    // a WebP's VP8X header carries the canvas size (24-bit width-1, height-1 at bytes 24 and 27)
    assert.equal(data.toString('ascii', 12, 16), 'VP8X', `${layer.path} is an extended WebP (with alpha)`);
    const width = data.readUIntLE(24, 3) + 1;
    const height = data.readUIntLE(27, 3) + 1;
    assert.deepEqual([width, height], [layer.width, layer.height], layer.path);
  }
});

test('the edges carry roads off the map, hills and their shade; a far edge runs on past the corners', () => {
  const context = load({ land: (row, col) => (row === 10 && col < 4 ? 'road' : row === 20 && col === 0 ? 'hill' : true), heights: (row, col) => (row === 20 && col === 0 ? 5 : 0) });
  const edges = context.readBackdropEdges();
  assert.equal(edges.codes.left[10], 'r', 'the road running off the west edge');
  assert.equal(edges.codes.left[20], 'h');
  assert.equal(edges.codes.left.length, 30);
  assert.ok(Math.abs(edges.shades.left[20] - 0.6) < 1e-9, 'a hill five up is drawn 40% darker');
  assert.equal(edges.shades.left[19], 1);
  const padded = [...context.padBackdropEdge([0, 1, 1, 0], 3)];
  assert.deepEqual(padded, [0, 0, 0, 0, 1, 1, 0, 0, 0, 0]);
  // a change of height on an edge rebuilds it
  const scene = { offsetX: 0, offsetY: 0 };
  const before = context.getBackdropSignature(scene, edges);
  context.getTileHeight = (row, col) => (row === 20 && col === 0 ? 2 : 0);
  assert.notEqual(context.getBackdropSignature(scene, context.readBackdropEdges()), before);
});

test('the ring covers every tile round the map once; its fog grows smoothly from nothing at the edge', () => {
  const context = load();
  const ring = vm.runInContext('LANDSCAPE_RING_TILES', context);
  const edges = context.readBackdropEdges();
  const regions = context.getLandscapeRegions(edges, 40, 30, ring);
  const seen = new Map();
  for (const region of regions) {
    for (let u = region.u0; u < region.u1; u++) for (let v = region.v0; v < region.v1; v++) seen.set(`${u},${v}`, (seen.get(`${u},${v}`) || 0) + 1);
  }
  assert.equal(seen.size, (40 + 2 * ring) * (30 + 2 * ring) - 40 * 30, 'every ring tile');
  assert.ok([...seen.values()].every((count) => count === 1), 'none twice');
  assert.ok(![...seen.keys()].some((key) => { const [u, v] = key.split(',').map(Number); return u >= 0 && u < 40 && v >= 0 && v < 30; }), 'none on the map');

  const fog = (u, v) => context.getLandscapeFog(40, 30, u, v, 0.3, 1, ring);
  assert.equal(fog(10, 0), 0, 'nothing at a far edge');
  assert.equal(fog(10, 30), 0, 'nothing at a near edge');
  assert.ok(Math.abs(fog(10, -ring) - 0.3) < 1e-9, 'the far line has the far fog');
  assert.equal(fog(10, 30 + ring), 1, 'the near side melts fully into the haze');
  let last = 0;
  for (let step = 1; step <= ring * 4; step++) {
    const value = fog(10, 30 + step / 4);
    assert.ok(value >= last, 'never thinner further out');
    assert.ok(value - last < 0.06, `no step (${step / 4} tiles out: ${last} to ${value})`);
    last = value;
  }
  assert.ok(context.getLandscapeFog(40, 30, 10, 30 + ring / 2, 0.3, 0.55, ring) > fog(10, 30 + ring / 2), 'rain brings it on sooner');
});

test('the ring\'s ground starts as dark as the map\'s edge beside it and lightens to plain ground', () => {
  const context = load({ land: (row, col) => (col === 0 ? 'hill' : true), heights: (row, col) => (col === 0 ? 5 : 0) });
  const edges = context.readBackdropEdges();
  const plain = vm.runInContext('LANDSCAPE_PLAIN_SHADE', context);
  const shade = (u, v) => context.getLandscapeShade(edges, 40, 30, u, v);
  assert.ok(Math.abs(shade(0, 15) - 0.6) < 1e-9, 'at the west edge: the hills\' 0.6');
  assert.ok(shade(-5, 15) > 0.6 && shade(-5, 15) < plain, 'lighter on the way out');
  assert.equal(shade(-12, 15), plain, 'plain ground ten tiles out');
  assert.equal(shade(20, -3), plain, 'beside plain ground: plain');
});

test('at night the ring takes the map edge\'s own extra darkness beside it and all of it a few tiles out', () => {
  const context = load();
  // the map's field: lit (0) in its west half, fully remote (1) in its east half, 40 x 30 in view order
  const field = new Float32Array(40 * 30).map((_, i) => (i % 40 < 20 ? 0 : 1));
  const scene = { nightRemoteExtraAlpha: 0.5, __nightRemoteField: { field, width: 40, height: 30, originCol: 0, originRow: 0 } };
  const dim = (u, v) => context.getLandscapeRemoteDim(scene, 40, 30, u, v);
  assert.equal(dim(5, 0), 0, 'beside the lit part of the edge: none');
  assert.equal(dim(30, 0), 0.5, 'beside the dark part: all of it');
  assert.ok(dim(5, -2) > 0 && dim(5, -2) < 0.5, 'rising on the way out');
  assert.equal(dim(5, -4), 0.5, 'the countryside four tiles out: all of it');
  assert.equal(context.getLandscapeRemoteDim({ nightRemoteExtraAlpha: 0 }, 40, 30, 5, -10), 0, 'none by day');
});
