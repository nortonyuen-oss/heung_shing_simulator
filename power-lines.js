// 電線 (Norton 2026-12-08: 電線好醜 / 短於5格用鄉郊電線桿，長於5格用高壓電塔。馬路和其他交通工具可從
// 電線桿下過，且起樓在同一地格會拆掉電線桿). The tiles in powerLineSet carry the power, as before
// (sim-infrastructure.js); here is only how they look and what clears them:
//   - a line of fewer than POWER_LINE_PYLON_MIN_TILES tiles stands on rural concrete poles, one a tile;
//     a longer one on steel lattice pylons, at its ends, corners and junctions and every
//     POWER_LINE_PYLON_SPACING tiles between;
//   - no support stands on a road, a bridge, railway track or a building: the wires cross over it to
//     the next support, so roads and trains run under the line;
//   - a building put up on a line tile takes that tile out of the line (placeSpriteBuilding), and the
//     bulldozer takes a line tile down (main.js) - the building carries the power on itself.
// Supports are two shared canvas textures (a pole and a pylon, drawn once, mirrored for the other
// diagonal); wires are short pieces of one dark texture, each sorted by the tile under it, sagging
// between supports. Rebuilt whole when the line, the ground under it or the view changes.
const POWER_LINE_PYLON_MIN_TILES = 5;
const POWER_LINE_PYLON_SPACING = 4;
const POWER_LINE_VERTICAL_PX_PER_M = 3.6;   // (a 12 m pole ~43 px, a 48 m pylon ~173 px at zoom 1)
const POWER_LINE_TILE_METRES = 20;

// ── layout (pure) ────────────────────────────────────────────────────────────────────────────────
// tileIds: 'row:col' of every line tile; isBlocked(row, col): no support may stand there. Returns
// { supports: [{ id, row, col, kind: 'pole'|'pylon', axis: 'ns'|'ew', cross }], spans: [{ a, b, kind }] }
// (a, b: support ids).
function planPowerLineLayout(tileIds, isBlocked = () => false, options = {}) {
  const minPylon = options.pylonMinTiles ?? POWER_LINE_PYLON_MIN_TILES;
  const spacing = options.spacing ?? POWER_LINE_PYLON_SPACING;
  const tiles = new Set(tileIds);
  const key = (r, c) => `${r}:${c}`;
  const parse = (id) => id.split(':').map(Number);
  const neighbours = (id) => {
    const [r, c] = parse(id);
    return [key(r - 1, c), key(r + 1, c), key(r, c - 1), key(r, c + 1)].filter((n) => tiles.has(n));
  };
  const blocked = (id) => { const [r, c] = parse(id); return Boolean(isBlocked(r, c)); };

  // the lines: tiles joined side to side
  const componentOf = new Map();
  const components = [];
  for (const start of tiles) {
    if (componentOf.has(start)) continue;
    const members = [start];
    componentOf.set(start, components.length);
    for (let i = 0; i < members.length; i++) {
      for (const n of neighbours(members[i])) {
        if (componentOf.has(n)) continue;
        componentOf.set(n, components.length);
        members.push(n);
      }
    }
    components.push({ members, kind: members.length >= minPylon ? 'pylon' : 'pole' });
  }

  const supportAt = new Map();
  const addSupport = (id, kind) => { if (!supportAt.has(id) && !blocked(id)) supportAt.set(id, kind); };
  const isCornerOrEnd = (id) => {
    const n = neighbours(id);
    if (n.length !== 2) return true;
    const [a, b] = n.map(parse);
    return a[0] !== b[0] && a[1] !== b[1];
  };
  for (const { members, kind } of components) {
    if (kind === 'pole') {
      members.forEach((id) => addSupport(id, 'pole'));
      continue;
    }
    // pylons: the line cut into straight runs between its ends, corners and junctions
    const keys = members.filter(isCornerOrEnd);
    const walked = new Set();
    const edge = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);
    for (const k of keys) {
      for (const first of neighbours(k)) {
        if (walked.has(edge(k, first))) continue;
        const run = [k];
        let prev = k;
        let cur = first;
        walked.add(edge(k, first));
        while (!isCornerOrEnd(cur)) {
          run.push(cur);
          const next = neighbours(cur).find((n) => n !== prev);
          walked.add(edge(cur, next));
          prev = cur;
          cur = next;
        }
        run.push(cur);
        const last = run.length - 1;
        const wanted = [0, last];
        for (let i = spacing; last - i >= 2; i += spacing) wanted.push(i);
        for (const i of wanted) {
          // (the ends stand where they are; one between may step a tile off a road)
          const choices = i === 0 || i === last ? [i] : [i, i - 1, i + 1];
          const j = choices.find((x) => x >= 0 && x <= last && !blocked(run[x]));
          if (j != null) addSupport(run[j], 'pylon');
        }
      }
    }
    // a lone tile, or a line with no corner (cannot happen on a grid, but stay safe)
    if (!keys.length) members.forEach((id, i) => { if (i % spacing === 0) addSupport(id, 'pylon'); });
  }

  const supports = [...supportAt.entries()].map(([id, kind]) => {
    const [row, col] = parse(id);
    const n = neighbours(id).map(parse);
    const ew = n.filter(([r]) => r === row).length;
    const ns = n.filter(([, c]) => c === col).length;
    // (a corner or a junction takes crossarms both ways, each way's wires on its own)
    return { id, row, col, kind, axis: ew > ns ? 'ew' : ns > ew ? 'ns' : (ew ? 'ew' : 'ns'), cross: ew > 0 && ns > 0 };
  });

  // spans: from each support along the line, over tiles without one, to the next supports
  const spans = [];
  const paired = new Set();
  for (const s of supports) {
    for (const first of neighbours(s.id)) {
      const seen = new Set([s.id, first]);
      const queue = [first];
      for (let i = 0; i < queue.length && i < 256; i++) {
        const cur = queue[i];
        if (supportAt.has(cur)) {
          const pair = s.id < cur ? `${s.id}|${cur}` : `${cur}|${s.id}`;
          if (!paired.has(pair)) { paired.add(pair); spans.push({ a: s.id, b: cur, kind: s.kind }); }
          continue;
        }
        for (const n of neighbours(cur)) if (!seen.has(n)) { seen.add(n); queue.push(n); }
      }
    }
  }
  return { supports, spans };
}

// ── the supports' shapes, in metres: a across the line (the crossarm), b along it, z up ────────────
const POWER_POLE_SHAPE = Object.freeze({
  height: 12,
  arm: { z: 11, half: 1.4 },
  crossArm: { z: 10.1, half: 1.4 },
  // where the conductors hang: the crossarm's two pin insulators and the one on the pole top
  attach: Object.freeze([{ key: 'l', a: -1.2, z: 11.5 }, { key: 'c', a: 0, z: 12.35 }, { key: 'r', a: 1.2, z: 11.5 }]),
  // ... and on a turning pole's lower crossarm, for the other way
  crossAttach: Object.freeze([{ key: 'l', a: -1.2, z: 10.6 }, { key: 'c', a: 0, z: 12.35 }, { key: 'r', a: 1.2, z: 10.6 }]),
});
const POWER_PYLON_ATTACH = Object.freeze([
  ...[0, 1, 2].flatMap((k) => [-1, 1].map((s) => ({ key: `${k}${s > 0 ? 'r' : 'l'}`, a: s * [6.5, 8, 6.2][k], z: [30, 36, 42][k] - 3 }))),
  { key: 'e', a: 0, z: 48.6 },
]);
const POWER_PYLON_SHAPE = Object.freeze({
  height: 48,
  waist: 28,
  base: 4.6,      // half the footprint at the ground
  neck: 1.4,      // half the body above the waist
  arms: Object.freeze([{ z: 30, half: 6.5 }, { z: 36, half: 8 }, { z: 42, half: 6.2 }]),
  insulator: 3,
  attach: POWER_PYLON_ATTACH,
  crossAttach: POWER_PYLON_ATTACH,
});
function getPowerSupportShape(kind) { return kind === 'pylon' ? POWER_PYLON_SHAPE : POWER_POLE_SHAPE; }

// ── textures (drawn once a scene) ──────────────────────────────────────────────────────────────────
// Painted with the crossarm along the screen's "/" diagonal; mirrored for the other. 2x, shown at 0.5.
const POWER_LINE_TEXTURE_SCALE = 2;
function powerLinePainter(width, height, baseX, baseY) {
  const k = POWER_LINE_TEXTURE_SCALE;
  const U = { x: 2.5, y: -1.25 };   // across the line, a metre (TILE_WIDTH 100 = 20 m)
  const V = { x: 2.5, y: 1.25 };    // along it
  const point = (a, b, z) => ({
    x: (baseX + a * U.x + b * V.x) * k,
    y: (baseY + a * U.y + b * V.y - z * POWER_LINE_VERTICAL_PX_PER_M) * k,
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * k);
  canvas.height = Math.ceil(height * k);
  const ctx = canvas.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (p, q, colour, w) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = w * k;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  };
  return { canvas, ctx, point, line, k };
}

function paintPowerPylonTexture(cross = false) {
  const S = POWER_PYLON_SHAPE;
  const width = 50;
  const height = S.height * POWER_LINE_VERTICAL_PX_PER_M + 26;
  const { canvas, ctx, point, line } = powerLinePainter(width, height, width / 2, height - 14);
  const half = (z) => (z <= S.waist ? S.base + (S.neck - S.base) * (z / S.waist)
    : z <= S.arms[2].z + 2 ? S.neck : S.neck * (1 - 0.6 * (z - S.arms[2].z - 2) / (S.height - S.arms[2].z - 2)));
  const levels = [0, 4, 8, 12.5, 17, 21.5, 25, S.waist, 31, 34, 37, 40, 43, 45.5];
  const corners = (z) => { const w = half(z); return [[-w, -w], [w, -w], [w, w], [-w, w]].map(([a, b]) => point(a, b, z)); };
  // (the far faces paler, as the steel behind is seen through the near ones)
  const far = 'rgba(112,118,124,0.68)';
  const near = '#6f747b';
  const legNear = '#5f646b';
  // ground: a faint pad under the legs
  ctx.fillStyle = 'rgba(60,62,58,0.22)';
  ctx.beginPath();
  corners(0).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  // faces: 0-1 (b = -w) and 1-2 (a = +w) face away; 2-3 and 3-0 face the viewer
  const faces = [[0, 1, far], [1, 2, far], [2, 3, near], [3, 0, near]];
  for (const pass of [far, near]) {
    for (let i = 0; i < levels.length - 1; i++) {
      const lo = corners(levels[i]);
      const hi = corners(levels[i + 1]);
      for (const [p, q, colour] of faces) {
        if (colour !== pass) continue;
        line(lo[p], hi[q], colour, 0.65);
        line(lo[q], hi[p], colour, 0.65);
        line(hi[p], hi[q], colour, 0.7);
      }
    }
    // legs
    for (let c = 0; c < 4; c++) {
      const isNear = c === 3 || c === 2 || c === 0;
      if ((pass === near) !== isNear) continue;
      for (let i = 0; i < levels.length - 1; i++) line(corners(levels[i])[c], corners(levels[i + 1])[c], isNear ? legNear : far, isNear ? 1.35 : 0.95);
    }
  }
  // the crossarms, each a pair of top chords and a bottom one to the tip (across the line; a turning
  // pylon has them along it too)
  const arm = (along, z, L, s) => {
    const w = half(z);
    const at = (x, y, h) => (along ? point(y, x, h) : point(x, y, h));
    const tip = at(s * L, 0, z);
    const colour = (along ? s < 0 : s > 0) ? far : near;
    line(at(s * w, -w, z), tip, colour, 0.85);
    line(at(s * w, w, z), tip, colour, 0.95);
    line(at(s * w, 0, z - 2.2), tip, colour, 0.85);
    // the insulator string, glass discs: dark and a little thicker
    line(tip, at(s * L, 0, z - S.insulator), 'rgba(62,70,74,0.95)', 1.4);
  };
  for (const { z, half: L } of S.arms) {
    for (const s of [-1, 1]) {
      arm(false, z, L, s);
      if (cross) arm(true, z, L, s);
    }
  }
  // the earth peak
  const top = point(0, 0, S.height + 0.6);
  corners(S.height - 2).forEach((p) => line(p, top, near, 0.7));
  return canvas;
}

function paintPowerPoleTexture(cross = false) {
  const S = POWER_POLE_SHAPE;
  const width = 22;
  const height = S.height * POWER_LINE_VERTICAL_PX_PER_M + 16;
  const { canvas, ctx, point, line, k } = powerLinePainter(width, height, width / 2, height - 8);
  // a soft footing on the ground
  ctx.fillStyle = 'rgba(55,52,46,0.25)';
  ctx.beginPath();
  ctx.ellipse(point(0, 0, 0).x, point(0, 0, 0).y, 3.2 * k, 1.5 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  // the concrete pole, tapering, its shaded side to the right
  const base = point(0, 0, 0);
  const top = point(0, 0, S.height);
  const quad = (x0, x1, x2, x3, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(base.x + x0 * k, base.y);
    ctx.lineTo(top.x + x1 * k, top.y);
    ctx.lineTo(top.x + x2 * k, top.y);
    ctx.lineTo(base.x + x3 * k, base.y);
    ctx.closePath();
    ctx.fill();
  };
  quad(-2.1, -1.3, 0.2, 0.3, '#b7b2a7');
  quad(0.3, 0.2, 1.3, 2.1, '#8e897f');
  // the crossarm (galvanised steel) and its brace
  const { z, half } = S.arm;
  line(point(-half, 0, z), point(half, 0, z), '#5d6166', 1.15);
  line(point(-half * 0.6, 0, z), point(0, 0, z - 1.3), '#6b6f74', 0.6);
  line(point(half * 0.6, 0, z), point(0, 0, z - 1.3), '#6b6f74', 0.6);
  // a turning pole: a second crossarm, lower, along the line
  if (cross) {
    const { z: cz, half: ch } = S.crossArm;
    line(point(0, -ch, cz), point(0, ch, cz), '#5d6166', 1.15);
  }
  // pin insulators, off-white porcelain
  const insulators = S.attach.map(({ a, z: az }) => point(a, 0, az));
  if (cross) S.crossAttach.filter(({ a }) => a !== 0).forEach(({ a, z: az }) => insulators.push(point(0, a, az)));
  for (const p of insulators) {
    const foot = { x: p.x, y: p.y + 0.5 * POWER_LINE_VERTICAL_PX_PER_M * k };
    line(foot, p, '#e4e0d4', 1.4);
    line(p, { x: p.x, y: p.y + 0.2 * k }, '#a9a598', 1.6);
  }
  return canvas;
}

function ensurePowerLineTextures(scene) {
  const textures = scene?.textures;
  if (!textures || typeof document === 'undefined') return false;
  const add = (key, paint) => {
    if (textures.exists(key)) return;
    // (painted first, then added: a canvas texture refreshed after it was added keeps empty mipmaps)
    textures.addCanvas(key, paint());
  };
  add('power_pole', () => paintPowerPoleTexture(false));
  add('power_pole_x', () => paintPowerPoleTexture(true));
  add('power_pylon', () => paintPowerPylonTexture(false));
  add('power_pylon_x', () => paintPowerPylonTexture(true));
  // the wires: a pole's dark, a pylon's light - bare aluminium conductors look silver against the sky
  // (Norton 2026-12-08: 高架電塔啲電線淺色啲)
  for (const [key, colour] of [['power_wire', '#26292c'], ['power_wire_hv', '#c3c8cd']]) {
    if (textures.exists(key)) continue;
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 4, 4);
    textures.addCanvas(key, canvas);
  }
  return true;
}

// where a texture's base point (the support's foot) sits in it, in texture pixels
function getPowerSupportTextureOrigin(kind) {
  const k = POWER_LINE_TEXTURE_SCALE;
  if (kind === 'pylon') {
    const height = POWER_PYLON_SHAPE.height * POWER_LINE_VERTICAL_PX_PER_M + 26;
    return { x: 25 * k, y: (height - 14) * k, width: 50 * k, height: Math.ceil(height * k) };
  }
  const height = POWER_POLE_SHAPE.height * POWER_LINE_VERTICAL_PX_PER_M + 16;
  return { x: 11 * k, y: (height - 8) * k, width: 22 * k, height: Math.ceil(height * k) };
}

// ── on the map ─────────────────────────────────────────────────────────────────────────────────────
// No support on a road (bridges and tunnels too), the sea, railway track on the ground, the 海濱步道
// or a building.
function isPowerSupportBlocked(scene, row, col) {
  if (!isInsideMap(row, col)) return true;
  const tile = mapData[row][col];
  if (tile === WATER || tile === ROAD) return true;
  if (typeof isRoadTile === 'function' && isRoadTile(row, col)) return true;
  if (scene?.buildingSprites?.has(getTileId(row, col))) return true;
  if (typeof isTramTrackTile === 'function' && isTramTrackTile(row, col)) return true;
  if (typeof lightRailGroundUse === 'function' && lightRailGroundUse(row, col)) return true;
  if (typeof isMetroTrackTile === 'function' && isMetroTrackTile(row, col)
    && (typeof metroTrackGroundUse !== 'function' || metroTrackGroundUse(row, col) !== 'none')) return true;
  if (typeof isPromenadeTile === 'function' && isPromenadeTile(row, col)) return true;
  return false;
}

// One step along the axis, on screen (the map may be turned): its "across" is the crossarm.
function powerLineAxisStep(axis, row, col) {
  const here = isoToScreen(col, row);
  const there = axis === 'ew' ? isoToScreen(col + 1, row) : isoToScreen(col, row + 1);
  return { x: there.x - here.x, y: there.y - here.y };
}

// Where a span's conductors hang on a support, for the way the span runs ('ew' or 'ns'): on the
// crossarm across that way (a turning support's other way is its second crossarm).
function powerSupportAttachPoints(support, ground, axis = support.axis) {
  const way = support.cross ? axis : support.axis;
  const step = powerLineAxisStep(way, support.row, support.col);
  const across = { x: step.x / POWER_LINE_TILE_METRES, y: -step.y / POWER_LINE_TILE_METRES };
  const shape = getPowerSupportShape(support.kind);
  const points = {};
  for (const { key, a, z } of (way === support.axis ? shape.attach : shape.crossAttach)) {
    points[key] = { x: ground.x + a * across.x, y: ground.y + a * across.y - z * POWER_LINE_VERTICAL_PX_PER_M };
  }
  return points;
}
function powerSupportFlip(support) {
  const step = powerLineAxisStep(support.axis, support.row, support.col);
  return step.x * step.y < 0;
}

function markPowerLineVisualsDirty(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  if (scene) scene.__powerLinesDirty = true;
}

// What the supports' places depend on, cheaply: rebuilt when it changes (a road laid, a building up).
function powerLineVisualSignature(scene) {
  let sig = `${powerLineSet.size}|${typeof mapRotation !== 'undefined' ? mapRotation : 0}|`;
  let hash = 0;
  for (const id of powerLineSet) {
    const [r, c] = id.split(':').map(Number);
    hash = (hash * 31 + (isPowerSupportBlocked(scene, r, c) ? 7 : 3) + r * 13 + c) | 0;
  }
  return sig + hash;
}

function updatePowerLineVisuals(scene) {
  if (!scene?.powerLineSprites) return;
  scene.__powerLineFrame = (scene.__powerLineFrame || 0) + 1;
  if (!scene.__powerLinesDirty && scene.__powerLineFrame % 30) return;
  const sig = powerLineVisualSignature(scene);
  if (!scene.__powerLinesDirty && sig === scene.__powerLineSignature) return;
  scene.__powerLinesDirty = false;
  scene.__powerLineSignature = sig;
  refreshPowerLineVisuals(scene);
}

function refreshPowerLineVisuals(scene) {
  if (!scene?.add || !scene.powerLineSprites) return;
  scene.powerLineSprites.forEach((sprite) => sprite.destroy());
  scene.powerLineSprites.clear();
  if (!powerLineSet.size || !ensurePowerLineTextures(scene)) return;
  const rendered = (r, c) => typeof shouldRenderWorldTile !== 'function' || shouldRenderWorldTile(r, c);
  const { supports, spans } = planPowerLineLayout(powerLineSet, (r, c) => isPowerSupportBlocked(scene, r, c));
  const ground = (r, c) => getTileFaceGeometry(r, c, scene.offsetX, scene.offsetY).center;
  // (sorted as a one-tile building on the tile is: a house on the row behind stays behind the pylon)
  const depthAt = (r, c, nudge = 0) => getWorldDepth('object', isoToScreen(c, r).y + TILE_HEIGHT + getElevationVisualOffset(r, c) + nudge);
  const night = (sprite) => {
    if (scene.__nightPropTint && typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
  };
  const byId = new Map();
  for (const support of supports) {
    const at = ground(support.row, support.col);
    byId.set(support.id, { ...support, at });
    if (!rendered(support.row, support.col)) continue;
    const origin = getPowerSupportTextureOrigin(support.kind);
    const image = scene.add.image(at.x, at.y, `${support.kind === 'pylon' ? 'power_pylon' : 'power_pole'}${support.cross ? '_x' : ''}`);
    image.setOrigin(origin.x / origin.width, origin.y / origin.height);
    image.setScale(1 / POWER_LINE_TEXTURE_SCALE);
    image.setFlipX(powerSupportFlip(support));
    addToRenderLayer(scene, image, 'objectLayer');
    image.setDepth(depthAt(support.row, support.col));
    image.setMask(scene.worldMask);
    night(image);
    scene.powerLineSprites.set(support.id, image);
  }
  // the wires: each conductor of a span in short pieces, each sorted by the tile under it
  for (const { a, b, kind } of spans) {
    const A = byId.get(a);
    const B = byId.get(b);
    if (!A || !B) continue;
    const tiles = Math.max(Math.abs(A.row - B.row), Math.abs(A.col - B.col));
    // (the way the span runs; a crooked one, round a corner with no support, by its longer leg)
    const axis = A.row === B.row ? 'ew' : A.col === B.col ? 'ns' : (Math.abs(A.col - B.col) >= Math.abs(A.row - B.row) ? 'ew' : 'ns');
    const pointsA = powerSupportAttachPoints(A, A.at, axis);
    const pointsB = powerSupportAttachPoints(B, B.at, axis);
    const pieces = Math.max(3, Math.round(tiles * 2));
    const sag = tiles * (kind === 'pylon' ? 2.6 : 1.8);
    const width = kind === 'pylon' ? 0.95 : 0.85;
    for (const key of Object.keys(pointsA)) {
      const p0 = pointsA[key];
      const p1 = pointsB[key];
      if (!p1) continue;
      const at = (t) => ({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t + 4 * sag * t * (1 - t) });
      for (let i = 0; i < pieces; i++) {
        const t0 = i / pieces;
        const t1 = (i + 1) / pieces;
        const tm = (t0 + t1) / 2;
        const r = Math.round(A.row + (B.row - A.row) * tm);
        const c = Math.round(A.col + (B.col - A.col) * tm);
        if (!rendered(r, c)) continue;
        const q0 = at(t0);
        const q1 = at(t1);
        const piece = scene.add.image(q0.x, q0.y, kind === 'pylon' ? 'power_wire_hv' : 'power_wire');
        piece.setOrigin(0, 0.5);
        piece.setDisplaySize(Math.hypot(q1.x - q0.x, q1.y - q0.y) + 0.4, width);
        piece.setRotation(Math.atan2(q1.y - q0.y, q1.x - q0.x));
        piece.setAlpha(kind === 'pylon' ? (key === 'e' ? 0.7 : 0.92) : 0.82);
        addToRenderLayer(scene, piece, 'objectLayer');
        // (beside a support: behind it toward the far tile, in front toward the near one)
        const own = (r === A.row && c === A.col) ? A : (r === B.row && c === B.col) ? B : null;
        const other = own === A ? B : A;
        const nudge = own ? (isoToScreen(other.col, other.row).y > isoToScreen(own.col, own.row).y ? 1 : -1) : 0;
        piece.setDepth(depthAt(r, c, nudge));
        piece.setMask(scene.worldMask);
        // (at night the wires fade with the ground under them, as real ones do against the dark)
        piece.__nightGround = true;
        night(piece);
        scene.powerLineSprites.set(`${a}>${b}#${key}#${i}`, piece);
      }
    }
  }
}

// A line tile taken down (a building put up on it, the bulldozer).
function removePowerLineAt(scene, row, col) {
  const id = getTileId(row, col);
  if (!powerLineSet.has(id)) return false;
  powerLineSet.delete(id);
  if (typeof markPowerGridDirty === 'function') markPowerGridDirty();
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  markPowerLineVisualsDirty(scene);
  return true;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    planPowerLineLayout, getPowerSupportShape, POWER_LINE_PYLON_MIN_TILES, POWER_LINE_PYLON_SPACING,
    POWER_POLE_SHAPE, POWER_PYLON_SHAPE,
  };
}
