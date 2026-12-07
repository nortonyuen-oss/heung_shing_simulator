// 地貌 (Norton 2026-12-08: 地貌有冇得執下等紋理自然啲): every grass tile is the one picture, so a field
// read as a flat even green. Laid over the ground - above every ground and hill tile, below the roads
// and everything standing (depth: the top of the terrain band) - is one picture of the whole map at a
// pixel a tile, multiplied in: soft patches of drier, yellower grass and deeper, greener grass, drier
// up the hills and greener by the water, scaled up by the GPU so it grades smoothly with no seams at
// the tiles. The sea, beaches and paving take none; it fades out toward the map's edge, where the
// ring of land beyond (map-edge-skirt.js) carries on. Rebuilt when the ground or the view changes.
const TERRAIN_VARIATION_DEPTH_LOCAL = 99990;   // (the terrain band ends at 100000: getWorldDepth)
const TERRAIN_VARIATION_EDGE_FADE = 6;         // tiles

// value noise on the tile grid, smooth, the same for a map wherever it is drawn from
function terrainVariationHash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function terrainVariationNoise(x, y, scale, seed) {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = terrainVariationHash(x0, y0, seed);
  const b = terrainVariationHash(x0 + 1, y0, seed);
  const c = terrainVariationHash(x0, y0 + 1, seed);
  const d = terrainVariationHash(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
}

// The tint for a tile (multiplied in, so each channel 0..1): pure, for tests.
// tile: { water, sand, paved, height, nearWater, edge (tiles from the map's edge) }
function getTerrainVariationTint(col, row, tile, seed = 1) {
  if (tile.water || tile.sand || tile.paved) return [1, 1, 1];
  // patches: large, middling, small
  const patch = 0.55 * terrainVariationNoise(col, row, 14, seed)
    + 0.3 * terrainVariationNoise(col, row, 6, seed + 11)
    + 0.15 * terrainVariationNoise(col, row, 2.5, seed + 23);
  // dry (yellow-olive) against lush (green): its own noise, drier up the hills, lusher by water
  let dry = 0.7 * terrainVariationNoise(col, row, 18, seed + 37) + 0.3 * terrainVariationNoise(col, row, 7, seed + 41);
  dry += Math.min(0.12, (tile.height || 0) * 0.03) - (tile.nearWater ? 0.15 : 0);
  dry = Math.max(0, Math.min(1, dry));
  // (on the whole about the picture's own colour: the patches move it greener or yellower, not all of it)
  const light = 0.9 + 0.1 * patch;                        // 0.9 .. 1
  const lush = [0.86, 1, 0.97];
  const parched = [1, 0.96, 0.9];
  // and here and there bare earth showing through, where it is driest
  const earth = [0.97, 0.87, 0.74];
  const bare = Math.max(0, terrainVariationNoise(col, row, 4, seed + 53) - 0.62) / 0.38 * Math.max(0, dry - 0.45) * 1.6;
  const mix = (i) => {
    const grass = lush[i] + (parched[i] - lush[i]) * dry;
    return grass + (earth[i] - grass) * Math.min(1, bare);
  };
  let tint = [0, 1, 2].map((i) => light * mix(i));
  // toward the map's edge, back to the picture as it is (the ring beyond is graded on its own)
  const fade = Math.max(0, Math.min(1, (tile.edge ?? TERRAIN_VARIATION_EDGE_FADE) / TERRAIN_VARIATION_EDGE_FADE));
  tint = tint.map((v) => 1 + (v - 1) * fade);
  return tint;
}

// ── hillshade: a hill tile's tint by the way its slope faces the light (from the screen's upper left,
// so it stays with the view as the map turns) ──────────────────────────────────────────────────────
const TERRAIN_LIGHT_VIZ = (() => { const v = [-0.45, -0.2, 0.87]; const n = Math.hypot(...v); return v.map((x) => x / n); })();
// the map step for one step along the view's columns and rows (isoToScreen's vizCol, vizRow)
function terrainVizSteps(rotation) {
  return [
    { col: [0, 1], row: [1, 0] },
    { col: [-1, 0], row: [0, 1] },
    { col: [0, -1], row: [-1, 0] },
    { col: [1, 0], row: [0, -1] },
  ][((rotation % 4) + 4) % 4];
}
// pure: heights around (dr, dc) -> [r, g, b], each 0..1. heightAt(dr, dc) in terrain levels.
function terrainHillshade(heightAt, rotation = 0, relief = 0.5) {
  const steps = terrainVizSteps(rotation);
  const along = (step) => (heightAt(step[0], step[1]) - heightAt(-step[0], -step[1])) / 2;
  const gx = along(steps.col) * relief;
  const gy = along(steps.row) * relief;
  const n = [-gx, -gy, 1];
  const len = Math.hypot(...n);
  const lit = (n[0] * TERRAIN_LIGHT_VIZ[0] + n[1] * TERRAIN_LIGHT_VIZ[1] + n[2] * TERRAIN_LIGHT_VIZ[2]) / len / TERRAIN_LIGHT_VIZ[2];
  // (some light from the sky all round: a gentle slope turned away is only a little darker)
  const shade = Math.max(0.66, Math.min(1, 0.55 + 0.45 * lit));
  // a steep slope turned from the light: bare earth and rock showing
  const steep = Math.min(1, Math.hypot(gx, gy) / 1.2) * Math.max(0, 1 - lit) * 2.2;
  const earth = [1, 0.93, 0.8];
  return [0, 1, 2].map((i) => shade * (1 + (earth[i] - 1) * Math.min(1, steep)));
}
function getTerrainHillshadeTint(row, col) {
  const at = (dr, dc) => {
    const r = row + dr;
    const c = col + dc;
    return isInsideMap(r, c) ? getTileHeight(r, c) : getTileHeight(row, col);
  };
  const [r, g, b] = terrainHillshade(at, typeof mapRotation !== 'undefined' ? mapRotation : 0);
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}

function markTerrainVariationDirty(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  if (scene) scene.__terrainVariationDirty = true;
}

function terrainVariationSeed() {
  const text = String(typeof currentSeed !== 'undefined' ? currentSeed : 'heung-shing');
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h) % 100000;
}

// Each map tile's colour, kept between rebuilds: worked out again only for a tile whose ground changed
// (its kind, its height, water beside it) - a road laid or a hill raised redoes a handful, not the map.
function updateTerrainVariationTints(cache) {
  const W = cache.w;
  const H = cache.h;
  const isWater = (r, c) => r >= 0 && c >= 0 && r < H && c < W && mapData[r]?.[c] === WATER;
  let changed = 0;
  for (let row = 0; row < H; row++) {
    for (let col = 0; col < W; col++) {
      const type = mapData[row]?.[col];
      const kind = type === WATER ? 1 : type === BEACH ? 2 : type === DIRT ? 3 : 0;
      const height = kind ? 0 : (typeof getTileHeight === 'function' ? getTileHeight(row, col) : 0);
      const nearWater = kind ? false : isWater(row - 2, col) || isWater(row + 2, col) || isWater(row, col - 2) || isWater(row, col + 2)
        || isWater(row - 1, col) || isWater(row + 1, col) || isWater(row, col - 1) || isWater(row, col + 1);
      const key = kind * 100000 + (height + 1000) * 2 + (nearWater ? 1 : 0) + 1;   // (never 0: 0 is 'not yet')
      const k = row * W + col;
      if (cache.keys[k] === key) continue;
      cache.keys[k] = key;
      changed++;
      const tint = getTerrainVariationTint(col, row, {
        water: kind === 1,
        sand: kind === 2,
        paved: kind === 3,
        height,
        nearWater,
        edge: Math.min(row, col, H - 1 - row, W - 1 - col),
      }, cache.seed);
      cache.rgb[k * 3] = Math.round(tint[0] * 255);
      cache.rgb[k * 3 + 1] = Math.round(tint[1] * 255);
      cache.rgb[k * 3 + 2] = Math.round(tint[2] * 255);
    }
  }
  return changed;
}

function paintTerrainVariationCanvas(cache, rot) {
  const W = cache.w;
  const H = cache.h;
  // the picture is in view order (isoToScreen's vizCol, vizRow), its tiles read from the map
  const vw = rot % 2 ? H : W;
  const vh = rot % 2 ? W : H;
  const canvas = document.createElement('canvas');
  canvas.width = vw;
  canvas.height = vh;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(vw, vh);
  for (let vr = 0; vr < vh; vr++) {
    for (let vc = 0; vc < vw; vc++) {
      const col = rot === 1 ? vr : rot === 2 ? W - 1 - vc : rot === 3 ? W - 1 - vr : vc;
      const row = rot === 1 ? H - 1 - vc : rot === 2 ? H - 1 - vr : rot === 3 ? vc : vr;
      const k = (row * W + col) * 3;
      const i = (vr * vw + vc) * 4;
      image.data[i] = cache.rgb[k];
      image.data[i + 1] = cache.rgb[k + 1];
      image.data[i + 2] = cache.rgb[k + 2];
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function refreshTerrainVariation(scene) {
  if (!scene?.add || typeof document === 'undefined') return;
  // (香港全境 streams its ground in chunks; a picture of the whole territory is not made)
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) return;
  const key = 'terrain_variation';
  const seed = terrainVariationSeed();
  let cache = scene.__terrainVariationCache;
  if (!cache || cache.w !== MAP_WIDTH || cache.h !== MAP_HEIGHT || cache.seed !== seed) {
    cache = scene.__terrainVariationCache = {
      w: MAP_WIDTH,
      h: MAP_HEIGHT,
      seed,
      keys: new Int32Array(MAP_WIDTH * MAP_HEIGHT),
      rgb: new Uint8ClampedArray(MAP_WIDTH * MAP_HEIGHT * 3),
    };
  }
  const changed = updateTerrainVariationTints(cache);
  const rot = typeof mapRotation !== 'undefined' ? mapRotation : 0;
  const position = [ORIGIN_X + scene.offsetX, scene.offsetY - TILE_IMAGE_HEIGHT];
  // nothing on the ground changed and the map not turned: the picture stays, only put back in place
  if (!changed && cache.rot === rot && scene.terrainVariationContainer?.active && scene.textures.exists(key)) {
    scene.terrainVariationContainer.setPosition(...position);
    return;
  }
  cache.rot = rot;
  if (scene.terrainVariationContainer) {
    scene.terrainVariationContainer.destroy();
    scene.terrainVariationContainer = null;
  }
  if (scene.textures.exists(key)) scene.textures.remove(key);
  // (painted first, then added: a canvas refreshed after it was added keeps empty mipmaps)
  scene.textures.addCanvas(key, paintTerrainVariationCanvas(cache, rot));
  // (smooth between the tiles' pixels, whatever the game's own filtering)
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
  // texture pixel (vc, vr) -> the map point (vizCol vc, vizRow vr): turned 45 degrees and scaled to a
  // tile's half-diagonal, then squashed to half height in the container
  const image = scene.add.image(0, 0, key).setOrigin(0, 0);
  image.setScale(TILE_WIDTH / 2 * Math.SQRT2);
  image.setRotation(Math.PI / 4);
  image.setBlendMode(Phaser.BlendModes.MULTIPLY);
  const container = scene.add.container(position[0], position[1], [image]);
  container.setScale(1, TILE_HEIGHT / TILE_WIDTH);
  container.setDepth(getWorldDepth('terrain', TERRAIN_VARIATION_DEPTH_LOCAL));
  if (scene.worldMask) container.setMask(scene.worldMask);
  scene.terrainVariationContainer = container;
}

// once a frame: rebuilt when the ground changed (refreshTileArea, refreshAllTiles), at most 4 times a second
function updateTerrainVariation(scene, time = 0) {
  if (!scene) return;
  // (switched off: as the ground was - for comparing)
  if (globalThis.__terrainVariationOff) {
    scene.terrainVariationContainer?.destroy();
    scene.terrainVariationContainer = null;
    scene.__terrainVariationSig = null;
    scene.__terrainVariationCache = null;
    return;
  }
  const sig = `${MAP_WIDTH}x${MAP_HEIGHT}|${typeof mapRotation !== 'undefined' ? mapRotation : 0}|${scene.offsetX}|${scene.offsetY}`;
  if (sig !== scene.__terrainVariationSig) { scene.__terrainVariationSig = sig; scene.__terrainVariationDirty = true; }
  if (!scene.__terrainVariationDirty || time < (scene.__terrainVariationNext || 0)) return;
  scene.__terrainVariationDirty = false;
  scene.__terrainVariationNext = time + 250;
  refreshTerrainVariation(scene);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { getTerrainVariationTint, terrainVariationNoise, terrainHillshade, terrainVizSteps, updateTerrainVariationTints };
}
