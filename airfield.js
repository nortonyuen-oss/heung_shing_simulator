// 模組機場 (modular airfield, SimCity 2000 style): the airport is laid tile by tile - 跑道 (runway),
// 滑行道 (taxiway) and 停機坪 (apron) - and each tile joins its neighbours by itself: a runway runs
// straight, turns, branches (T) or crosses; a taxiway meets runway and apron; the apron is one slab.
// Phase 1: the layout, its art and the tools. (Terminals, gates and the aircraft on the layout come next.)
//
// ART is drawn in code, per tile, from the tile's own ground plane: the same logical picture projected for
// each of the four map rotations, so the four views are exact turns of one another and the markings of
// neighbouring tiles always meet (every line sits at a fixed fraction of the tile).
//
// State: city.airfield.tiles = { 'row:col': 'R' | 'T' | 'A' }.

const AIRFIELD = Object.freeze({
  cost: Object.freeze({ R: 650, T: 280, A: 380 }),     // $ a tile
  upkeep: Object.freeze({ R: 3, T: 1.2, A: 2 }),        // $ a month, a tile
  resolution: 'roseGardenAirportProject',               // the council's airport project unlocks it (and sandbox)
  kinds: Object.freeze({ R: 'runway', T: 'taxiway', A: 'apron' }),
  toolKinds: Object.freeze({ 'airfield-runway': 'R', 'airfield-taxiway': 'T', 'airfield-apron': 'A' }),
});

// Two surfaces only, so the ground reads as one: asphalt (runway, taxiway strip) and concrete (apron, taxiway
// shoulder). The concrete matches the painted terminal's own apron as it shows in the game.
const AIRFIELD_ASPHALT = Object.freeze([72, 72, 77]);
// Measured from the terminal art as (132, 122, 114), then matched by eye in the game: tiles sit under the ground pass (like the
// roads), which darkens them a little, while the painted buildings above it are not darkened.
const AIRFIELD_CONCRETE = Object.freeze([136, 124, 108]);

// side -> [dRow, dCol] in the map's own (logical) rows and columns
const AIRFIELD_SIDES = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });
const AIRFIELD_SIDE_ORDER = Object.freeze(['n', 'e', 's', 'w']);

// A ready-made 12x12 field ('.' empty, R runway, T taxiway, A apron; the 機場客運大樓 6x6 goes at `terminal`):
// a 12-tile runway along the north edge, three exits to a parallel taxiway, two links down to a ring of apron
// round the terminal - so whichever way the map is turned, its gates have paving behind them.
const AIRFIELD_PRESETS = Object.freeze({
  standard12: Object.freeze({
    size: 12,
    terminal: Object.freeze({ row: 5, col: 3 }),
    rows: Object.freeze([
      'RRRRRRRRRRRR',
      '..T..T...T..',
      'TTTTTTTTTTTT',
      '..T......T..',
      '..AAAAAAAA..',
      '..A......A..',
      '..A......A..',
      '..A......A..',
      '..A......A..',
      '..A......A..',
      '..A......A..',
      '..AAAAAAAA..',
    ]),
  }),
});

// The tiles of a preset as [{ row, col, kind }] offsets from its top-left corner.
function getAirfieldPresetTiles(name) {
  const preset = AIRFIELD_PRESETS[name];
  if (!preset) return [];
  const out = [];
  preset.rows.forEach((line, row) => [...line].forEach((ch, col) => { if (ch !== '.') out.push({ row, col, kind: ch }); }));
  return out;
}

function normalizeAirfieldState(raw) {
  const tiles = {};
  Object.entries(raw?.tiles || {}).forEach(([key, kind]) => {
    if (/^\d+:\d+$/.test(key) && Object.prototype.hasOwnProperty.call(AIRFIELD.kinds, kind)) tiles[key] = kind;
  });
  return { version: 1, tiles };
}

function getAirfieldState() {
  if (typeof city === 'undefined') return { version: 1, tiles: {} };
  if (!city.airfield || typeof city.airfield !== 'object' || !city.airfield.tiles) city.airfield = normalizeAirfieldState(city.airfield);
  return city.airfield;
}

function getAirfieldKind(row, col) {
  return getAirfieldState().tiles[`${row}:${col}`] || null;
}

function getAirfieldTileKeys() {
  return Object.keys(getAirfieldState().tiles);
}

function isAirfieldUnlocked() {
  if (typeof city === 'undefined') return false;
  if (city.sandbox) return true;
  return typeof isCouncilResolutionApproved === 'function' && isCouncilResolutionApproved(AIRFIELD.resolution);
}

// What each side of a tile meets, for the tile's art: the neighbour's kind, or '' for nothing.
// `at(row, col)` gives the kind there (the state's, or a test's).
function getAirfieldNeighbours(row, col, at = getAirfieldKind) {
  const out = {};
  AIRFIELD_SIDE_ORDER.forEach((side) => {
    const [dr, dc] = AIRFIELD_SIDES[side];
    out[side] = at(row + dr, col + dc) || '';
  });
  return out;
}

// The shape a tile takes from its neighbours, as a short word: what the art and the tests read.
// Runway: 'isolated' | 'end' | 'straight' | 'corner' | 'tee' | 'cross'  (only runway neighbours count).
function getAirfieldRunwayShape(neigh) {
  const arms = AIRFIELD_SIDE_ORDER.filter((s) => neigh[s] === 'R');
  if (arms.length === 0) return 'isolated';
  if (arms.length === 1) return 'end';
  if (arms.length === 2) return (arms.includes('n') && arms.includes('s')) || (arms.includes('e') && arms.includes('w')) ? 'straight' : 'corner';
  return arms.length === 3 ? 'tee' : 'cross';
}

// A texture's cache key: kind, the sides' classes (runway sides tell runway from other paving), the view.
function airfieldTextureKey(kind, neigh, rotation) {
  const cls = (s) => {
    const k = neigh[s];
    if (!k) return '0';
    if (kind === 'R') return k === 'R' ? 'r' : 'p';
    if (kind === 'A' && k === 'T') return 't'; // a taxiway meeting an apron draws a stand lead-in
    return k === kind || k === 'R' || k === 'T' || k === 'A' ? 'p' : '0';
  };
  return `airfield_${kind}_${AIRFIELD_SIDE_ORDER.map(cls).join('')}_v${((rotation % 4) + 4) % 4}`;
}

// ── the tile's picture ──────────────────────────────────────────────────────────────────────────────
// The tile's local ground coordinates (u = along rows, v = along columns, 0..1) for the pixel (x, y) of
// a tile picture seen from `rotation`; the inverse of the game's projection for that view.
function airfieldGroundAt(x, y, w, h, rotation) {
  const s = (x + 0.5 - w / 2) / (w / 2);
  const d = (y + 0.5) / (h / 2);
  const inside = Math.abs(s) + Math.abs(d - 1) <= 1;
  const vc = (s + d) / 2 - 0.5;
  const vr = (d - s) / 2 - 0.5;
  let u;
  let v;
  if (rotation === 1) { u = -vc; v = vr; }
  else if (rotation === 2) { u = -vr; v = -vc; }
  else if (rotation === 3) { u = vc; v = -vr; }
  else { u = vr; v = vc; }
  return { u: u + 0.5, v: v + 0.5, inside };
}

function airfieldHash(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return (((n ^ (n >>> 16)) >>> 0) % 1000) / 1000;
}

// The colour of one ground point of a tile - [r, g, b, a] - by kind and what the sides meet.
// `grain` in 0..1 is the pixel's noise. Pure: the tests call it.
function airfieldColourAt(kind, neigh, u, v, grain) {
  const g = (grain - 0.5) * 8;
  const side = { n: u, s: 1 - u, w: v, e: 1 - v };          // distance to each side
  const along = { ns: u, ew: v };                            // position along each axis
  const lateral = { ns: v, ew: u };                          // across each axis
  const paved = (s) => !!neigh[s];

  if (kind === 'A') {
    let rgb = AIRFIELD_CONCRETE.map((x) => x + g); // the same concrete as the painted terminal's own apron
    // slabs: a seam at every half tile
    if (Math.abs(u - 0.5) < 0.012 || Math.abs(v - 0.5) < 0.012) rgb = rgb.map((x) => x - 14);
    // the rim toward ground with no paving: kerb, darker, with a painted edge
    const open = AIRFIELD_SIDE_ORDER.filter((s) => !paved(s));
    const edge = Math.min(...open.map((s) => side[s]), 1);
    if (open.length && edge < 0.07) rgb = edge < 0.03 ? [88 + g, 86 + g, 80 + g] : [205 + g, 178 + g, 60 + g];
    // slab joints on the tile border where paving meets
    else if (Math.min(u, 1 - u, v, 1 - v) < 0.008) rgb = rgb.map((x) => x - 10);
    // stand lead-in: the taxiway's yellow centreline runs on to a stop bar at the tile centre
    const yellow = [226, 190, 50, 255];
    for (const s of AIRFIELD_SIDE_ORDER) {
      if (neigh[s] !== 'T') continue;
      const lat = (s === 'n' || s === 's') ? v : u;
      const dEdge = side[s];                                    // distance from the taxiway side
      if (dEdge <= 0.5 && Math.abs(lat - 0.5) < 0.012) return yellow;                // lead-in line
      if (Math.abs(dEdge - 0.5) < 0.02 && Math.abs(lat - 0.5) < 0.17) return yellow;  // stop bar
    }
    return [rgb[0], rgb[1], rgb[2], 255];
  }

  if (kind === 'T') {
    // the strip is 0.46 of the tile wide (a 0.62 concrete shoulder under it), along the arms that meet paving
    const arms = AIRFIELD_SIDE_ORDER.filter(paved);
    const half = 0.23; const shoulder = 0.31;
    let inStrip = false; let inShoulder = false; let onLine = false;
    const test = (axis, from, to) => {
      const t = axis === 'ns' ? u : v; const lat = axis === 'ns' ? Math.abs(v - 0.5) : Math.abs(u - 0.5);
      if (t < from || t > to) return;
      if (lat < shoulder) inShoulder = true;
      if (lat < half) inStrip = true;
      if (lat < 0.016) onLine = true;
    };
    test('ns', 0.5 - shoulder, 0.5 + shoulder); test('ew', 0.5 - shoulder, 0.5 + shoulder); // the middle
    if (arms.includes('n')) test('ns', 0, 0.5); if (arms.includes('s')) test('ns', 0.5, 1);
    if (arms.includes('w')) test('ew', 0, 0.5); if (arms.includes('e')) test('ew', 0.5, 1);
    if (!inShoulder) return [0, 0, 0, 0];
    if (onLine) return [226, 190, 50, 255];
    if (inStrip) return [AIRFIELD_ASPHALT[0] + g, AIRFIELD_ASPHALT[1] + g, AIRFIELD_ASPHALT[2] + g, 255];
    return [AIRFIELD_CONCRETE[0] + g, AIRFIELD_CONCRETE[1] + g, AIRFIELD_CONCRETE[2] + g, 255];
  }

  // runway: asphalt over the whole tile
  const shape = getAirfieldRunwayShape(neigh);
  const rw = (s) => neigh[s] === 'R';
  const ns = rw('n') || rw('s'); const ew = rw('e') || rw('w');
  let rgb = AIRFIELD_ASPHALT.map((x) => x + g);
  const white = [226 + g, 226 + g, 220 + g];
  const lineW = 0.022;
  // edge lines on the sides that meet no runway and no other paving (a taxiway opening has none)
  AIRFIELD_SIDE_ORDER.forEach((s) => {
    if (!neigh[s] && Math.abs(side[s] - 0.07) < lineW) rgb = white;
  });
  // a runway end: threshold bars, across the lanes, on the open end
  const axisOf = shape === 'isolated' ? ['ns'] : [];
  const endSides = AIRFIELD_SIDE_ORDER.filter((s) => !rw(s) && (ns && (s === 'n' || s === 's') || ew && (s === 'e' || s === 'w') || shape === 'isolated' && (s === 'n' || s === 's')));
  endSides.forEach((s) => {
    if (neigh[s]) return;                                    // an end that meets a taxiway/apron is no end
    const into = side[s];
    const lat = s === 'n' || s === 's' ? v : u;
    if (into > 0.12 && into < 0.30) {
      const bar = Math.floor(lat * 10); if (bar % 2 === 1 && lat > 0.12 && lat < 0.88) rgb = white;
    }
  });
  // the centre line: dashes along each arm, from the centre outward
  const dash = (t) => (t * 4) % 1 < 0.5;
  const arm = (s) => {
    if (!rw(s)) return false;
    const [t, lat] = s === 'n' ? [0.5 - u, v] : s === 's' ? [u - 0.5, v] : s === 'w' ? [0.5 - v, u] : [v - 0.5, u];
    return t > 0 && Math.abs(lat - 0.5) < 0.014 && dash(t);
  };
  if (AIRFIELD_SIDE_ORDER.some(arm)) rgb = white;
  // a lone tile or an end with a single arm still shows its centre dash
  if (shape === 'isolated' && Math.abs(v - 0.5) < 0.014 && dash(u)) rgb = white;
  // the touchdown bars: pairs beside the centre line, on a straight run, every other tile row/column
  if (shape === 'straight') {
    const t = ns ? u : v; const lat = ns ? v : u;
    if (t > 0.42 && t < 0.58 && ((lat > 0.22 && lat < 0.34) || (lat > 0.66 && lat < 0.78))) rgb = white;
  }
  return [Math.max(0, rgb[0]), Math.max(0, rgb[1]), Math.max(0, rgb[2]), 255];
}

const AIRFIELD_ART = Object.freeze({ scale: 2 });

function drawAirfieldTileCanvas(kind, neigh, rotation) {
  const w = (typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) * AIRFIELD_ART.scale;
  const h = (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) * AIRFIELD_ART.scale;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = airfieldGroundAt(x, y, w, h, rotation);
      if (!p.inside) continue;
      const [r, g, b, a] = airfieldColourAt(kind, neigh, p.u, p.v, airfieldHash(x, y));
      const i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function ensureAirfieldTexture(scene, kind, neigh, rotation) {
  const key = airfieldTextureKey(kind, neigh, rotation);
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, drawAirfieldTileCanvas(kind, neigh, rotation));
  return key;
}

// ── placing ─────────────────────────────────────────────────────────────────────────────────────────
function airfieldTileIsFree(row, col) {
  // level land: the plain, dirt, the beach, or a hill's level top (the old airport stood on one; slopes no)
  if (![GROUND, DIRT, BEACH, HILL].includes(mapData[row][col])) return false;
  if (typeof isSlopeTile === 'function' && isSlopeTile(row, col)) return false;
  if (typeof isBridgeTile === 'function' && isBridgeTile(row, col)) return false;
  const id = getTileId(row, col);
  if (buildingData?.[id] || activeScene?.buildingSprites?.has(id)) return false;
  if (typeof hasDistrictSignAt === 'function' && hasDistrictSignAt(row, col)) return false;
  if (typeof isPromenadeTile === 'function' && isPromenadeTile(row, col)) return false;
  return true;
}

// Why a tile of `kind` may not go on (row, col): a code, or null. Painting another kind over a tile of
// the airfield is allowed (it is replaced); the same kind is 'built'.
function whyNotAirfieldAt(row, col, kind) {
  if (!isInsideMap(row, col)) return 'outside';
  if (!isAirfieldUnlocked()) return 'locked';
  if (getAirfieldKind(row, col) === kind) return 'built';
  if (mapData[row][col] === WATER) return 'water';
  if (!getAirfieldKind(row, col) && !airfieldTileIsFree(row, col)) return 'occupied';
  return null;
}

let airfieldToastAt = 0;
function airfieldToast(code) {
  const now = Date.now();
  if (now - airfieldToastAt < 1500) return;
  airfieldToastAt = now;
  const say = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  const text = {
    locked: say('airfield.toast.locked', '機場工程要議會通過玫瑰園機場計劃先起得。'),
    occupied: say('airfield.toast.occupied', '呢格有路、建築或者橋，起唔到機場設施。'),
    water: say('airfield.toast.water', '機場設施要起喺陸地。'),
  }[code];
  if (text && typeof showToast === 'function') showToast(text, 'warning');
}

function placeAirfield(scene, row, col, kind, { quiet = false } = {}) {
  const why = whyNotAirfieldAt(row, col, kind);
  if (why) {
    if (!quiet && why !== 'built' && why !== 'outside') airfieldToast(why);
    return false;
  }
  if (!spendBudget(AIRFIELD.cost[kind])) {
    if (!quiet && typeof showToast === 'function') showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }
  getAirfieldState().tiles[`${row}:${col}`] = kind;
  onAirfieldChanged(scene);
  return true;
}

function demolishAirfieldAt(scene, row, col) {
  const state = getAirfieldState();
  const key = `${row}:${col}`;
  if (!state.tiles[key]) return false;
  delete state.tiles[key];
  onAirfieldChanged(scene);
  return true;
}

// ── sprites ─────────────────────────────────────────────────────────────────────────────────────────
function syncAirfieldSprites(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  if (!scene || !scene.add || typeof getTileFaceGeometry !== 'function') return;
  const store = scene.airfieldSprites || (scene.airfieldSprites = new Map());
  const state = getAirfieldState();
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  store.forEach((sprite, key) => {
    if (!state.tiles[key]) { sprite.destroy(); store.delete(key); }
  });
  Object.entries(state.tiles).forEach(([key, kind]) => {
    const [row, col] = key.split(':').map(Number);
    if (!isInsideMap(row, col)) return;
    const textureKey = ensureAirfieldTexture(scene, kind, getAirfieldNeighbours(row, col), rotation);
    let sprite = store.get(key);
    if (!sprite) {
      sprite = scene.add.image(0, 0, textureKey);
      sprite.setOrigin(0.5, 0.5);
      sprite.setScale((typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) / ((typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) * AIRFIELD_ART.scale));
      if (scene.worldMask) sprite.setMask(scene.worldMask);
      store.set(key, sprite);
    } else if (sprite.texture.key !== textureKey) sprite.setTexture(textureKey);
    const face = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
    sprite.setPosition(face.center.x, face.center.y);
    sprite.setDepth(getWorldDepth('road', face.center.y + 0.6));
    sprite.mapRow = row; sprite.mapCol = col;
    // drawn in the road layer, under the ground pass like the roads: it darkens them already, so no second tint
    sprite.__nightNone = true;
    sprite.clearTint?.();
  });
  scene.terrainViewportCacheKey = null;
}

function refreshAirfieldSprites(scene) {
  if (scene?.airfieldSprites?.size || getAirfieldTileKeys().length) syncAirfieldSprites(scene);
}

function onAirfieldChanged(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  syncAirfieldSprites(scene);
  if (typeof updateHUD === 'function') updateHUD();
}

// A road, building, bridge or the sea put on a tile since: the tile goes. Twice a second.
function pruneAirfield(scene) {
  const state = getAirfieldState();
  const gone = Object.keys(state.tiles).filter((k) => {
    const [r, c] = k.split(':').map(Number);
    if (!isInsideMap(r, c) || mapData[r][c] === WATER || mapData[r][c] === ROAD) return true;
    const id = getTileId(r, c);
    return !!(buildingData?.[id] || scene?.buildingSprites?.has(id) || (typeof isBridgeTile === 'function' && isBridgeTile(r, c)));
  });
  if (!gone.length) return false;
  gone.forEach((k) => delete state.tiles[k]);
  onAirfieldChanged(scene);
  return true;
}

function updateAirfield(scene, time) {
  if (!scene || time < (scene.airfieldNextCheckAt || 0)) return;
  scene.airfieldNextCheckAt = time + 500;
  if (getAirfieldTileKeys().length) pruneAirfield(scene);
  // its tool rows: the 機場區 with the council's approval, the airfield's own tiles in the sandbox only (tool-menu.js)
  if (typeof document !== 'undefined') {
    document.querySelectorAll('[data-tool^="airfield-"]').forEach((el) => {
      const hidden = typeof isAirportToolHiddenNow === 'function' ? isAirportToolHiddenNow(el.dataset.tool) : !isAirfieldUnlocked();
      if (el.hidden !== hidden) el.hidden = hidden;
    });
  }
}

function getAirfieldMonthlyUpkeep() {
  const tiles = getAirfieldState().tiles;
  // the planned airport's own paving is kept up as part of the airport (city-state.js getBuildingEffectCount)
  const estate = typeof isAirportEstateTile === 'function';
  return Object.entries(tiles).reduce((sum, [key, kind]) => {
    if (estate) { const [r, c] = key.split(':').map(Number); if (isAirportEstateTile(r, c)) return sum; }
    return sum + (AIRFIELD.upkeep[kind] || 0);
  }, 0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRFIELD, AIRFIELD_PRESETS, getAirfieldPresetTiles, normalizeAirfieldState, getAirfieldNeighbours, getAirfieldRunwayShape, airfieldTextureKey,
    airfieldGroundAt, airfieldColourAt, airfieldHash,
  };
}
