// 地貌 (Norton 2026-12-08: 地貌有冇得執下等紋理自然啲): soft patches of drier and greener grass over the
// ground, and hills lit by the way they slope instead of darkened by height.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { getTerrainVariationTint, terrainVariationNoise, terrainHillshade, terrainVizSteps } = require('../terrain-variation.js');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const grass = { height: 0, edge: 50 };

test('the patches are smooth noise, the same each time for a map', () => {
  const a = terrainVariationNoise(12.3, 40.1, 14, 7);
  assert.equal(a, terrainVariationNoise(12.3, 40.1, 14, 7));
  assert.ok(a >= 0 && a <= 1);
  // a tile on is hardly different at the large scale
  assert.ok(Math.abs(terrainVariationNoise(12, 40, 14, 7) - terrainVariationNoise(13, 40, 14, 7)) < 0.2);
  assert.deepEqual(getTerrainVariationTint(5, 9, grass, 3), getTerrainVariationTint(5, 9, grass, 3));
});

test('grass varies, on the whole about its own colour; the sea, beaches and paving are left alone', () => {
  const sum = [0, 0, 0];
  const lo = [1, 1, 1];
  const hi = [0, 0, 0];
  let n = 0;
  for (let r = 0; r < 100; r++) {
    for (let c = 0; c < 100; c++) {
      const t = getTerrainVariationTint(c, r, grass, 11);
      t.forEach((v, i) => { sum[i] += v; lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
      n++;
    }
  }
  const mean = sum.map((v) => v / n);
  assert.ok(mean.every((v) => v > 0.84 && v <= 1), `not much darker: ${mean}`);
  assert.ok(Math.max(...mean) - Math.min(...mean) < 0.07, `no strong cast over the lot: ${mean}`);
  assert.ok(hi[0] - lo[0] > 0.1, 'but patches you can see');
  for (const kind of ['water', 'sand', 'paved']) {
    assert.deepEqual(getTerrainVariationTint(5, 5, { ...grass, [kind]: true }, 11), [1, 1, 1], kind);
  }
  // at the map's edge, the picture as it is (the ring beyond carries on)
  assert.deepEqual(getTerrainVariationTint(5, 5, { ...grass, edge: 0 }, 11), [1, 1, 1]);
});

test('hills: flat ground and a slope to the light as they are, a slope turned away darker - more so the steeper', () => {
  const flat = terrainHillshade(() => 0);
  assert.deepEqual(flat, [1, 1, 1]);
  const towardLight = terrainHillshade((dr, dc) => dc);   // rises toward the view's right: faces the upper left
  const away = terrainHillshade((dr, dc) => -dc);
  const steepAway = terrainHillshade((dr, dc) => -3 * dc);
  assert.ok(towardLight.every((v) => v > 0.97));
  assert.ok(away[1] < 0.9 && away[1] > 0.78, `a gentle slope only a little darker: ${away}`);
  assert.ok(steepAway[1] < away[1] && steepAway[1] >= 0.6, `${steepAway}`);
  assert.ok(steepAway[2] < steepAway[0], 'earthier (warmer) where steep');
});

test('the light stays with the screen as the map turns', () => {
  // the same slope on screen, whichever way the map is turned
  const onScreen = (rotation) => {
    const { col } = terrainVizSteps(rotation);
    // height rises one level per step along the view's columns
    return terrainHillshade((dr, dc) => dr * col[0] + dc * col[1], rotation);
  };
  const first = onScreen(0);
  for (const rotation of [1, 2, 3]) assert.deepEqual(onScreen(rotation), first, `rotation ${rotation}`);
});

test('the game lays it over the ground and shades the hills with it', () => {
  const html = source('index.html');
  assert.ok(html.includes('<script src="terrain-variation.js"></script>'));
  const main = source('main.js');
  assert.match(main, /updateTerrainVariation\(this, time\)/);
  assert.match(main, /function refreshTileArea\(scene, row, col\) \{\n\s*if \(typeof markTerrainVariationDirty === 'function'\) markTerrainVariationDirty\(scene\);/);
  assert.match(main, /function applyTileVisualStyle[\s\S]{0,600}tile\.setTint\(getTerrainHillshadeTint\(row, col\)\)/);
  const own = source('terrain-variation.js');
  assert.match(own, /getWorldDepth\('terrain', TERRAIN_VARIATION_DEPTH_LOCAL\)/, 'below the roads and everything standing');
  assert.match(own, /setMask\(scene\.worldMask\)/);
  assert.match(own, /addCanvas\(key, paintTerrainVariationCanvas\(cache, rot\)\)/, 'painted, then added (mipmaps)');
});

test('a rebuild works out again only the tiles whose ground changed', () => {
  const { updateTerrainVariationTints } = require('../terrain-variation.js');
  const G = 0; const WATER = 1; const BEACH = 2; const DIRT = 3;
  Object.assign(globalThis, { WATER, BEACH, DIRT });
  const heights = Array.from({ length: 20 }, () => new Array(20).fill(0));
  globalThis.mapData = Array.from({ length: 20 }, () => new Array(20).fill(G));
  globalThis.getTileHeight = (r, c) => heights[r][c];
  try {
    const cache = { w: 20, h: 20, seed: 4, keys: new Int32Array(400), rgb: new Uint8ClampedArray(1200) };
    assert.equal(updateTerrainVariationTints(cache), 400, 'the first time, every tile');
    assert.equal(updateTerrainVariationTints(cache), 0, 'nothing changed, nothing redone');
    heights[10][10] = 3;
    assert.equal(updateTerrainVariationTints(cache), 1, 'a hill raised: that tile');
    mapData[5][5] = WATER;
    // the pond, and the grass up to two tiles from it along the row and column (now by the water)
    assert.equal(updateTerrainVariationTints(cache), 9);
    assert.deepEqual([...cache.rgb.slice((5 * 20 + 5) * 3, (5 * 20 + 5) * 3 + 3)], [255, 255, 255], 'the water untinted');
  } finally {
    for (const name of ['WATER', 'BEACH', 'DIRT', 'mapData', 'getTileHeight']) delete globalThis[name];
  }
});
