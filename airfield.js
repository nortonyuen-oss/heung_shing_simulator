// 模組機場 (modular airfield, SimCity 2000 style): the airport is laid tile by tile - 跑道 (runway),
// 滑行道 (taxiway) and 停機坪 (apron) - and each tile joins its neighbours by itself: a runway runs
// straight, turns, branches (T) or crosses; a taxiway meets runway and apron; the apron is one slab.
// Phase 1: the layout, its art and the tools. (Terminals, gates and the aircraft on the layout come next.)
//
// ART is drawn in code, per tile, from the tile's own ground plane: the same logical picture projected for
// each of the four map rotations, so the four views are exact turns of one another and the markings of
// neighbouring tiles always meet (every line sits at a fixed fraction of the tile).
//
// State: city.airfield.tiles = { 'row:col': 'R' | 'T' | 'A' | 'B' }.  B = 航站樓 (terminal) tile: neighbouring B tiles
// merge into one building; an apron tile beside a B tile gets a jet bridge and the stand's centreline (a gate).

const AIRFIELD = Object.freeze({
  cost: Object.freeze({ R: 650, T: 280, A: 380, B: 900 }),     // $ a tile
  upkeep: Object.freeze({ R: 3, T: 1.2, A: 2, B: 6 }),        // $ a month, a tile
  resolution: 'roseGardenAirportProject',               // the council's airport project unlocks it (and sandbox)
  kinds: Object.freeze({ R: 'runway', T: 'taxiway', A: 'apron', B: 'terminal' }),
  toolKinds: Object.freeze({ 'airfield-runway': 'R', 'airfield-taxiway': 'T', 'airfield-apron': 'A', 'airfield-terminal': 'B' }),
});

// side -> [dRow, dCol] in the map's own (logical) rows and columns
const AIRFIELD_SIDES = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });
const AIRFIELD_SIDE_ORDER = Object.freeze(['n', 'e', 's', 'w']);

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
    if (kind === 'B') return k === 'B' ? 'b' : '0';
    if (kind === 'A' && k === 'B') return 'b'; // a terminal beside an apron makes a gate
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
    let c = 134 + g; let rgb = [c, c - 2, c - 8];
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
    // gate: a jet bridge from the terminal wall, then the stand centreline and a nose-wheel stop bar
    for (const s of AIRFIELD_SIDE_ORDER) {
      if (neigh[s] !== 'B') continue;
      const lat = (s === 'n' || s === 's') ? v : u;
      const dEdge = side[s];
      const off = Math.abs(lat - 0.5);
      if (dEdge < 0.3 && off < 0.065) return off > 0.05 || dEdge > 0.28 ? [70, 72, 78, 255] : [186 + g, 190 + g, 194 + g, 255];
      if (dEdge >= 0.3 && off < 0.011) return yellow;
      if (Math.abs(dEdge - 0.72) < 0.018 && off < 0.12) return yellow;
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
    if (inStrip) return [82 + g, 82 + g, 86 + g, 255];
    return [128 + g, 126 + g, 118 + g, 255];
  }

  // runway: asphalt over the whole tile
  const shape = getAirfieldRunwayShape(neigh);
  const rw = (s) => neigh[s] === 'R';
  const ns = rw('n') || rw('s'); const ew = rw('e') || rw('w');
  let rgb = [72 + g, 72 + g, 77 + g];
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

const AIRFIELD_ART = Object.freeze({ scale: 2, terminalHeight: 64 }); // the terminal's storey, in texture px

// Where a ground point (u, v in 0..1 of the tile's logical rows/cols) falls on a tile picture of w x h seen
// from `rotation`; `z` lifts it (texture px). The forward projection of airfieldGroundAt.
function airfieldProject(u, v, w, h, rotation, z = 0) {
  const up = u - 0.5; const vp = v - 0.5;
  let vc; let vr;
  if (rotation === 1) { vc = -up; vr = vp; }
  else if (rotation === 2) { vr = -up; vc = -vp; }
  else if (rotation === 3) { vc = up; vr = -vp; }
  else { vr = up; vc = vp; }
  return { x: (w / 2) * (1 + vc - vr), y: ((vc + vr + 1) * h) / 2 - z, depth: vc + vr };
}

// A terminal tile: concrete apron slab, glass walls on the sides no other terminal tile meets, a flat roof.
function drawAirfieldTerminalCanvas(neigh, rotation) {
  const w = (typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) * AIRFIELD_ART.scale;
  const h = (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) * AIRFIELD_ART.scale;
  const Z = AIRFIELD_ART.terminalHeight;
  const extra = Z + 4;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h + extra;
  const ctx = canvas.getContext('2d');
  const P = (u, v, z = 0) => { const p = airfieldProject(u, v, w, h, rotation, z); return [p.x, p.y + extra]; };
  const poly = (pts, fill, stroke) => {
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };
  poly([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], '#8d8c85');
  // walls: side -> its two ground corners (u, v) and outward normal (du, dv)
  const walls = [
    ['n', [0, 0], [0, 1], [-1, 0]], ['s', [1, 0], [1, 1], [1, 0]],
    ['w', [0, 0], [1, 0], [0, -1]], ['e', [0, 1], [1, 1], [0, 1]],
  ];
  const drawn = [];
  walls.forEach(([sideName, a, b, n]) => {
    if (neigh[sideName] === 'B') return;
    const toward = airfieldProject(0.5 + n[0], 0.5 + n[1], w, h, rotation).depth; // > 0: faces the viewer
    if (toward <= 0) return;
    drawn.push([sideName, a, b, n]);
  });
  drawn.forEach(([sideName, a, b, n]) => {
    const A0 = P(a[0], a[1]); const B0 = P(b[0], b[1]); const A1 = P(a[0], a[1], Z); const B1 = P(b[0], b[1], Z);
    const nx = airfieldProject(0.5 + n[0], 0.5 + n[1], w, h, rotation).x - w / 2; // sunlit when it faces screen-right
    const glass = nx > 0 ? ['#4f7f96', '#2f5568'] : ['#3d6478', '#223f4f'];
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    poly([A0, B0, B1, A1], glass[0]);
    // lower half of the glass is a shade darker (the ground storey), a floor slab band between
    poly([A0, B0, lerp(B0, B1, 0.46), lerp(A0, A1, 0.46)], glass[1]);
    poly([lerp(A0, A1, 0.46), lerp(B0, B1, 0.46), lerp(B0, B1, 0.54), lerp(A0, A1, 0.54)], '#c9cdd0');
    // mullions
    ctx.strokeStyle = 'rgba(210,218,222,0.75)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const t = i / 5; const lo = lerp(A0, B0, t); const hi = lerp(A1, B1, t);
      ctx.beginPath(); ctx.moveTo(lo[0], lo[1]); ctx.lineTo(hi[0], hi[1]); ctx.stroke();
    }
    // roof fascia
    poly([lerp(A0, A1, 0.9), lerp(B0, B1, 0.9), B1, A1], '#dfe2e3');
  });
  // roof, with a darker coping on the sides that meet nothing
  poly([P(0, 0, Z), P(1, 0, Z), P(1, 1, Z), P(0, 1, Z)], '#d4d6d4');
  const inset = (a, b, c, d) => poly([P(a, b, Z), P(c, b, Z), P(c, d, Z), P(a, d, Z)], '#c3c7c8');
  inset(0.18, 0.18, 0.82, 0.82);
  // a skylight strip along the run of terminal (toward its terminal neighbours, else along the long side)
  const along = (neigh.e === 'B' || neigh.w === 'B') || !(neigh.n === 'B' || neigh.s === 'B');
  if (along) poly([P(0.4, 0, Z), P(0.6, 0, Z), P(0.6, 1, Z), P(0.4, 1, Z)], '#8fb3c4');
  else poly([P(0, 0.4, Z), P(1, 0.4, Z), P(1, 0.6, Z), P(0, 0.6, Z)], '#8fb3c4');
  return { canvas, extra, w, h };
}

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
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, kind === 'B' ? drawAirfieldTerminalCanvas(neigh, rotation).canvas : drawAirfieldTileCanvas(kind, neigh, rotation));
  }
  return key;
}

// ── placing ─────────────────────────────────────────────────────────────────────────────────────────
function airfieldTileIsFree(row, col) {
  if (![GROUND, DIRT, BEACH].includes(mapData[row][col])) return false;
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
      sprite.setScale((typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) / ((typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) * AIRFIELD_ART.scale));
      if (scene.worldMask) sprite.setMask(scene.worldMask);
      store.set(key, sprite);
    } else if (sprite.texture.key !== textureKey) sprite.setTexture(textureKey);
    // a terminal tile's picture stands taller than the diamond; its ground centre is the origin
    const hh = (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) * AIRFIELD_ART.scale;
    const lift = AIRFIELD_ART.terminalHeight + 4;
    sprite.setOrigin(0.5, kind === 'B' ? (lift + hh / 2) / (hh + lift) : 0.5);
    const face = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
    sprite.setPosition(face.center.x, face.center.y);
    sprite.setDepth(kind === 'B' ? getWorldDepth('object', face.center.y + 0.4) : getWorldDepth('road', face.center.y + 0.6));
    sprite.mapRow = row; sprite.mapCol = col;
    if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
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
  // its tool rows appear with the council's approval
  if (typeof document !== 'undefined') {
    const open = isAirfieldUnlocked();
    document.querySelectorAll('[data-tool^="airfield-"]').forEach((el) => { if (el.hidden === open) el.hidden = !open; });
  }
}

function getAirfieldMonthlyUpkeep() {
  const tiles = getAirfieldState().tiles;
  return Object.values(tiles).reduce((sum, kind) => sum + (AIRFIELD.upkeep[kind] || 0), 0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRFIELD, normalizeAirfieldState, getAirfieldNeighbours, getAirfieldRunwayShape, airfieldTextureKey,
    airfieldGroundAt, airfieldColourAt, airfieldHash, airfieldProject,
  };
}
