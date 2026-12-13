// 電線 (Norton 2026-12-08: 電線好醜 / 短於5格用鄉郊電線桿，長於5格用高壓電塔。馬路和其他交通工具可從
// 電線桿下過，且起樓在同一地格會拆掉電線桿). The tiles in powerLineSet carry the power, as before
// (sim-infrastructure.js); here is only how they look and what clears them:
//   - a line of fewer than POWER_LINE_PYLON_MIN_TILES tiles stands on rural concrete poles, one a tile;
//     a longer one on steel lattice pylons, at its ends, corners and junctions and every
//     POWER_LINE_PYLON_SPACING tiles between;
//   - no support stands on a road, a bridge, railway track or a building: the wires cross over it to
//     the next support, so roads and trains run under the line;
//   - a building put up on a line tile takes that tile out of the line (placeSpriteBuilding), and the
//     bulldozer takes a line tile down (main.js) - the building carries the power on itself;
//   - and once buildings stand beside it, the line in the town that carries no more than the buildings
//     and roads do comes down too (planPowerLineTidy; Norton 2026-12-13: 起左樓就唔要電線啦);
//   - where a line touches a power plant it runs into it (Norton 2026-12-08: 拉入電廠): one short span
//     from the support beside the plant to a steel gantry on the plant's edge;
//   - the pylons carry aircraft warning lights and the wires over the sea, roads and railways marker
//     balls, as ICAO Annex 14 has them (Norton 2026-12-08: 照ICAO) - see POWER_PYLON_LIGHTS below.
// Supports are two shared canvas textures (a pole and a pylon, drawn once, mirrored for the other
// diagonal); wires are short pieces of one dark texture, each sorted by the tile under it, sagging
// between supports. Rebuilt whole when the line, the ground under it or the view changes.
const POWER_LINE_PYLON_MIN_TILES = 5;
// 跨10格以下的海域 (Norton 2026-12-08): a line may cross water no wider than this, land on both sides
const POWER_LINE_MAX_WATER_TILES = 10;
const POWER_LINE_PYLON_SPACING = 4;
const POWER_LINE_VERTICAL_PX_PER_M = 3.6;   // (a 12 m pole ~43 px, a 48 m pylon ~173 px at zoom 1)
const POWER_LINE_TILE_METRES = 20;

// ── layout (pure) ────────────────────────────────────────────────────────────────────────────────
// tileIds: 'row:col' of every line tile; isBlocked(row, col): no support may stand there;
// options.isShore(row, col): a tile at the water's edge, where a pylon line stands a crossing tower. Returns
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
  const shore = (id) => { const [r, c] = parse(id); return Boolean(options.isShore?.(r, c)) && !blocked(id); };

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
        // a tower each side of a water crossing, the others every few tiles but not beside one
        const shores = run.map((id, i) => (shore(id) ? i : -1)).filter((i) => i >= 0);
        const wanted = [0, last, ...shores];
        for (let i = spacing; last - i >= 2; i += spacing) {
          if (!shores.some((j) => Math.abs(j - i) <= 1)) wanted.push(i);
        }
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
    return { id, row, col, kind, axis: ew > ns ? 'ew' : ns > ew ? 'ns' : (ew ? 'ew' : 'ns'), cross: ew > 0 && ns > 0, component: componentOf.get(id) };
  });

  // spans: from each support along the line, over tiles without one, to the next supports. A span
  // crosses no more than maxGap such tiles (a strait's width) and one fork in the line: line laid over
  // a whole road grid, where nothing can stand, once wired every support beside it to every other.
  const maxGap = options.maxGap ?? POWER_LINE_MAX_WATER_TILES + 2;
  const spans = [];
  const paired = new Set();
  for (const s of supports) {
    for (const first of neighbours(s.id)) {
      const seen = new Set([s.id, first]);
      const queue = [[first, 1, 0]];
      for (let i = 0; i < queue.length; i++) {
        const [cur, steps, forks] = queue[i];
        if (supportAt.has(cur)) {
          const pair = s.id < cur ? `${s.id}|${cur}` : `${cur}|${s.id}`;
          if (!paired.has(pair)) { paired.add(pair); spans.push({ a: s.id, b: cur, kind: s.kind }); }
          continue;
        }
        const next = neighbours(cur);
        const fork = next.length > 2 ? 1 : 0;
        if (steps >= maxGap || forks + fork > 1) continue;
        for (const n of next) if (!seen.has(n)) { seen.add(n); queue.push([n, steps + 1, forks + fork]); }
      }
    }
  }
  return { supports, spans };
}

// Over water (pure): isWater(row, col) is true, false, or null off the map; hasLine(row, col) for the
// tiles already in a line. A water tile takes a line where the water there is no more than `max` tiles
// across, along its row or its column, with land at both ends (not open sea, not off the map), and where
// the line's stretch over the water, with this tile, is no longer than that either.
function canPowerLineCrossWaterAt(row, col, isWater, hasLine, max = POWER_LINE_MAX_WATER_TILES) {
  if (!isWater(row, col)) return true;
  const across = (dr, dc) => {
    let width = 1;
    for (const s of [-1, 1]) {
      let r = row + s * dr;
      let c = col + s * dc;
      while (isWater(r, c) === true) {
        if (++width > max) return false;
        r += s * dr;
        c += s * dc;
      }
      if (isWater(r, c) == null) return false;   // (the map's edge: open sea)
    }
    return true;
  };
  if (!across(0, 1) && !across(1, 0)) return false;
  // the stretch of line over water this tile joins
  const seen = new Set([`${row}:${col}`]);
  const queue = [[row, col]];
  for (let i = 0; i < queue.length; i++) {
    if (queue.length > max) return false;
    const [r, c] = queue[i];
    for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      const id = `${nr}:${nc}`;
      if (seen.has(id) || isWater(nr, nc) !== true || !hasLine(nr, nc)) continue;
      seen.add(id);
      queue.push([nr, nc]);
    }
  }
  return queue.length <= max;
}

// Into the power plants (pure): plantAt(row, col) names the plant on a tile (null for none). One feeder
// for each line and plant it touches, from the line's support beside the plant - its end if it ends
// there, and running straight on if it can. [{ support, plant, row, col (the plant's tile), axis }]
function planPowerLineFeeders(layout, tileIds, plantAt) {
  const tiles = new Set(tileIds);
  const steps = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const best = new Map();
  for (const s of layout.supports) {
    const lineNeighbours = steps.filter(([dr, dc]) => tiles.has(`${s.row + dr}:${s.col + dc}`)).length;
    for (const [dr, dc] of steps) {
      const plant = plantAt(s.row + dr, s.col + dc);
      if (plant == null) continue;
      const axis = dr ? 'ns' : 'ew';
      const rank = lineNeighbours * 2 + (axis === s.axis ? 0 : 1);
      const key = `${s.component}|${plant}`;
      const held = best.get(key);
      if (!held || rank < held.rank) best.set(key, { support: s.id, plant, row: s.row + dr, col: s.col + dc, axis, rank });
    }
  }
  return [...best.values()].map(({ rank, ...feeder }) => feeder);
}

// 起左樓就唔要電線 (Norton 2026-12-13, a player's city laid all over with line): once buildings stand
// beside a line, the buildings and the roads carry the power on (sim-infrastructure.js), and the line
// there comes down. Pure: lines (a Set of 'row:col'), seeds (the line tiles to look at first; a tile
// taken down puts its line neighbours in turn), env { inside, building, road, zoned, emptyZone } (row,
// col). Returns the tiles to take down. A line tile comes down only where
//   - it is in the town: it touches a building, or lies over a road (a road conducts anyway) or on
//     zoned land (a zone takes its power from the tiles beside it);
//   - every line tile next to it is in the town too: the line running out across open land keeps its
//     end at the town and at the plant;
//   - everything it joins stays joined without it, near by (POWER_LINE_TIDY.radius tiles), and each
//     empty zone tile beside it keeps another conductor next to it on that same grid.
const POWER_LINE_TIDY = Object.freeze({ radius: 6, maxVisits: 400 });
function planPowerLineTidy(lines, seeds, env, options = {}) {
  const radius = options.radius ?? POWER_LINE_TIDY.radius;
  const maxVisits = options.maxVisits ?? POWER_LINE_TIDY.maxVisits;
  const key = (r, c) => `${r}:${c}`;
  const parse = (id) => id.split(':').map(Number);
  const steps = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const around = (r, c) => steps.map(([dr, dc]) => [r + dr, c + dc]).filter(([nr, nc]) => env.inside(nr, nc));
  const removed = new Set();
  const isLine = (r, c) => { const id = key(r, c); return lines.has(id) && !removed.has(id); };
  const touchesBuilding = (r, c) => around(r, c).some(([nr, nc]) => env.building(nr, nc));
  const conducts = (r, c) => isLine(r, c) || env.road(r, c) || env.building(r, c);
  const inTown = (r, c) => env.road(r, c) || Boolean(env.zoned?.(r, c)) || touchesBuilding(r, c);

  // everything around (row, col) stays joined without it
  const joinedWithout = (row, col) => {
    const ends = around(row, col).filter(([r, c]) => conducts(r, c));
    if (!ends.length) return false;
    const zones = around(row, col).filter(([r, c]) => env.emptyZone(r, c) && !conducts(r, c));
    const near = (r, c) => Math.abs(r - row) <= radius && Math.abs(c - col) <= radius;
    const reached = new Set([key(...ends[0])]);
    const queue = [ends[0]];
    for (let i = 0; i < queue.length && reached.size < maxVisits; i++) {
      for (const [nr, nc] of around(...queue[i])) {
        const id = key(nr, nc);
        if ((nr === row && nc === col) || reached.has(id) || !near(nr, nc) || !conducts(nr, nc)) continue;
        reached.add(id);
        queue.push([nr, nc]);
      }
    }
    if (!ends.every(([r, c]) => reached.has(key(r, c)))) return false;
    return zones.every(([zr, zc]) => around(zr, zc).some(([r, c]) => !(r === row && c === col) && reached.has(key(r, c))));
  };

  const queue = [];
  const queued = new Set();
  const push = (id) => { if (!queued.has(id) && lines.has(id) && !removed.has(id)) { queued.add(id); queue.push(id); } };
  for (const id of seeds) push(id);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    queued.delete(id);
    if (removed.has(id)) continue;
    const [row, col] = parse(id);
    const onRoad = env.road(row, col);
    if (!inTown(row, col)) continue;
    const lineNeighbours = around(row, col).filter(([r, c]) => isLine(r, c));
    if (!lineNeighbours.every(([r, c]) => inTown(r, c))) continue;
    // (over a road the road still conducts: nothing comes apart)
    if (!onRoad && !joinedWithout(row, col)) continue;
    removed.add(id);
    lineNeighbours.forEach(([r, c]) => push(key(r, c)));
  }
  return [...removed];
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
// The plant's gantries, where a line ends: a pole line's small steel H-frame; a pylon line's switchyard
// gantry, a lattice beam between two lattice posts, a bay for each of the six conductors (the pylon's
// narrowest arm to the inside bay, its widest to the outside, so the wires do not cross) and the earth
// wire on a spike over the middle. The same keys as the supports' attach points.
const POWER_GANTRY_SHAPE = Object.freeze({
  height: 7.4,
  half: 1.9,
  beam: 7,
  attach: Object.freeze([{ key: 'l', a: -1.2, z: 6.5 }, { key: 'c', a: 0, z: 6.5 }, { key: 'r', a: 1.2, z: 6.5 }]),
});
const POWER_GANTRY_HV_SHAPE = Object.freeze({
  height: 16,
  half: 9.6,
  beam: 15,
  attach: Object.freeze([
    ...[0, 1, 2].flatMap((k) => [-1, 1].map((s) => ({ key: `${k}${s > 0 ? 'r' : 'l'}`, a: s * [6, 8.6, 3.2][k], z: 13 }))),
    { key: 'e', a: 0, z: 17.2 },
  ]),
});
function getPowerGantryShape(kind) { return kind === 'pylon' ? POWER_GANTRY_HV_SHAPE : POWER_GANTRY_SHAPE; }

// ── aircraft warning (ICAO Annex 14, Chapter 6, which Hong Kong applies: AIP AD 1.1) ────────────────
// A pylon (48 m) is over 45 m, so: at its top a medium-intensity Type B light - red, flashing 20-60 a
// minute, 2 000 cd, for the night (Hong Kong's own obstacle lights on the hills by the airport flash
// once a second: AIP VHHH AD 2.10 3.1) - and a level of intermediate lights between the top and the
// ground (one level for each 45 m or part of it): low-intensity Type B, red, steady, 32 cd, on two
// corners so one is seen from any side. The flashing lights flash together. They come on at dusk and go
// off at dawn with the building lights. A pole line (12 m) carries none.
const POWER_PYLON_LIGHTS = Object.freeze({
  top: Object.freeze({ z: 48.2, flashPerMinute: 60 }),
  intermediate: Object.freeze({ z: 24 }),
});
// Marker balls on the highest wire (the earth wire) where a pylon span crosses the sea, a road or a
// railway: each ball one colour, red and white alternately, at least 60 cm across - here 1.3 m, the
// largest size the Annex names, to be seen at the game's scale - and no more than 30 m apart or from a
// tower.
const POWER_LINE_MARKER_BALL = Object.freeze({ diameterM: 1.3, maxSpacingM: 30 });
// pure: where along a span (0..1) its balls hang, evenly, none further apart than the rule allows
function powerLineMarkerBallTimes(spanMetres, maxSpacing = POWER_LINE_MARKER_BALL.maxSpacingM) {
  const count = Math.max(1, Math.ceil(spanMetres / maxSpacing) - 1);
  return Array.from({ length: count }, (_, i) => (i + 1) / (count + 1));
}
// the flashing light's brightness through its second (0..1): a quick rise, held, a short fade
function powerPylonLightFlash(timeMs, perMinute = POWER_PYLON_LIGHTS.top.flashPerMinute) {
  const period = 60000 / perMinute;
  const phase = ((timeMs % period) + period) % period / period;
  if (phase < 0.06) return phase / 0.06;
  if (phase < 0.34) return 1;
  if (phase < 0.5) return 1 - (phase - 0.34) / 0.16;
  return 0;
}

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

function paintPowerGantryTexture(hv = false) {
  const S = hv ? POWER_GANTRY_HV_SHAPE : POWER_GANTRY_SHAPE;
  const { width, height, x, y } = getPowerGantryTextureFrame(hv);
  const { canvas, ctx, point, line, k } = powerLinePainter(width, height, x, y);
  const steel = '#6f747b';
  const steelFar = 'rgba(112,118,124,0.7)';
  // a faint footing under each post
  ctx.fillStyle = 'rgba(60,62,58,0.22)';
  for (const s of [-1, 1]) {
    const p = point(s * S.half, 0, 0);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (hv ? 2.4 : 1.4) * k, (hv ? 1.2 : 0.7) * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hv) {
    // lattice posts: four legs, braced zigzag on the two faces toward the viewer
    const w = 0.7;
    const levels = [];
    for (let z = 0; z < S.height; z += 2) levels.push(z);
    levels.push(S.height);
    for (const s of [-1, 1]) {
      const a = s * S.half;
      const leg = (da, db, z) => point(a + da, db, z);
      for (let i = 0; i < levels.length - 1; i++) {
        const z0 = levels[i];
        const z1 = levels[i + 1];
        for (const [da, db, colour, lw] of [[-w, -w, steelFar, 0.8], [w, -w, steelFar, 0.8], [w, w, steel, 1.1], [-w, w, steel, 1.1]]) line(leg(da, db, z0), leg(da, db, z1), colour, lw);
        line(leg(-w, w, z0), leg(w, w, z1), steel, 0.6);
        line(leg(w, w, z0), leg(w, -w, z1), steel, 0.6);
      }
    }
    // the beam: two chords and a zigzag between
    const lo = S.beam - 1.3;
    line(point(-S.half, 0, S.beam), point(S.half, 0, S.beam), steel, 0.95);
    line(point(-S.half, 0, lo), point(S.half, 0, lo), steel, 0.95);
    for (let a = -S.half, i = 0; a < S.half - 0.1; a += 1.6, i++) {
      line(point(a, 0, i % 2 ? S.beam : lo), point(Math.min(S.half, a + 1.6), 0, i % 2 ? lo : S.beam), steel, 0.55);
    }
    // insulator strings from the beam's lower chord, and the earth spike
    for (const { key, a, z } of S.attach) {
      if (key === 'e') continue;
      line(point(a, 0, lo), point(a, 0, z), 'rgba(62,70,74,0.95)', 1.3);
    }
    line(point(0, 0, S.beam), point(0, 0, S.attach.find((p) => p.key === 'e').z), steel, 0.8);
  } else {
    // two steel posts and a beam, three pin insulators hanging under it
    for (const s of [-1, 1]) line(point(s * S.half, 0, 0), point(s * S.half, 0, S.height), '#666a70', 1.2);
    line(point(-S.half, 0, S.beam), point(S.half, 0, S.beam), '#5d6166', 1.1);
    for (const { a, z } of S.attach) line(point(a, 0, S.beam), point(a, 0, z), '#e4e0d4', 1.3);
  }
  return canvas;
}

// a gantry texture's size and where its foot (the middle, on the ground) sits, before the 2x
function getPowerGantryTextureFrame(hv) {
  const S = hv ? POWER_GANTRY_HV_SHAPE : POWER_GANTRY_SHAPE;
  const width = Math.ceil((S.half + 1.6) * 2 * 2.5 + 8);
  // (room above and below the foot for the beam's ends, which rise and fall along the diagonal)
  const height = Math.ceil(Math.max(S.height, ...S.attach.map((p) => p.z)) * POWER_LINE_VERTICAL_PX_PER_M + 2 * (S.half + 1.6) * 1.25 + 14);
  return { width, height, x: width / 2, y: height - (S.half + 1.6) * 1.25 - 6 };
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
  add('power_gantry', () => paintPowerGantryTexture(false));
  add('power_gantry_hv', () => paintPowerGantryTexture(true));
  // the lamps: a hot core, and the red bloom round the flashing one (both drawn added to the scene)
  const radial = (size, stops) => () => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(([at, colour]) => g.addColorStop(at, colour));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return canvas;
  };
  add('power_obstacle_lamp', radial(16, [[0, 'rgba(255,236,228,1)'], [0.22, 'rgba(255,92,70,1)'], [0.5, 'rgba(230,30,20,0.55)'], [1, 'rgba(200,0,0,0)']]));
  add('power_obstacle_glow', radial(64, [[0, 'rgba(255,70,50,0.8)'], [0.3, 'rgba(240,35,25,0.34)'], [0.65, 'rgba(220,20,15,0.1)'], [1, 'rgba(200,0,0,0)']]));
  // marker balls, shaded spheres lit from the upper left
  const ball = (base, light, dark) => () => {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(6, 5.5, 0.5, 8, 8, 7.2);
    g.addColorStop(0, light);
    g.addColorStop(0.45, base);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(8, 8, 7, 0, Math.PI * 2);
    ctx.fill();
    return canvas;
  };
  add('power_marker_red', ball('#c23b2c', '#ec8a7c', '#76231a'));
  add('power_marker_white', ball('#e6e3da', '#ffffff', '#9c988f'));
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
  const shape = getPowerSupportShape(support.kind);
  return powerAttachPointsAcross(way, support.row, support.col, ground, way === support.axis ? shape.attach : shape.crossAttach);
}
// attach points [{ key, a (across the way, m), z (m) }] of a structure standing at ground, on screen
function powerAttachPointsAcross(way, row, col, ground, attach) {
  const step = powerLineAxisStep(way, row, col);
  const across = { x: step.x / POWER_LINE_TILE_METRES, y: -step.y / POWER_LINE_TILE_METRES };
  const points = {};
  for (const { key, a, z } of attach) {
    points[key] = { x: ground.x + a * across.x, y: ground.y + a * across.y - z * POWER_LINE_VERTICAL_PX_PER_M };
  }
  return points;
}
function powerSupportFlip(support) {
  const step = powerLineAxisStep(support.axis, support.row, support.col);
  return step.x * step.y < 0;
}

// The power plant on a tile: its record's id, or null.
function powerPlantAtTile(scene, row, col) {
  const building = scene?.buildingSprites?.get(getTileId(row, col));
  if (!building || building.mapRow == null) return null;
  const id = getTileId(building.mapRow, building.mapCol);
  const type = typeof buildingData !== 'undefined' ? buildingData[id]?.type : null;
  return type && typeof isPowerPlantType === 'function' && isPowerPlantType(type) ? id : null;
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
    // (a plant put up or taken down beside the line: its feeder)
    for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      if (powerPlantAtTile(scene, r + dr, c + dc)) hash = (hash * 31 + 17 * (dr + 2) + dc + 5) | 0;
    }
  }
  return sig + hash;
}

function updatePowerLineVisuals(scene) {
  if (!scene?.powerLineSprites) return;
  updatePowerLineLights(scene, scene.time?.now ?? Date.now());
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
  if (!scene.powerLineLightSprites) scene.powerLineLightSprites = new Map();
  scene.powerLineLightSprites.forEach((sprite) => sprite.destroy());
  scene.powerLineLightSprites.clear();
  scene.__powerLineLightLevel = null;
  if (!powerLineSet.size || !ensurePowerLineTextures(scene)) return;
  const rendered = (r, c) => typeof shouldRenderWorldTile !== 'function' || shouldRenderWorldTile(r, c);
  const onWater = (r, c) => isInsideMap(r, c) && mapData[r][c] === WATER && powerLineSet.has(getTileId(r, c));
  const layout = planPowerLineLayout(powerLineSet, (r, c) => isPowerSupportBlocked(scene, r, c), {
    isShore: (r, c) => onWater(r - 1, c) || onWater(r + 1, c) || onWater(r, c - 1) || onWater(r, c + 1),
  });
  const { supports, spans } = layout;
  const feeders = planPowerLineFeeders(layout, powerLineSet, (r, c) => powerPlantAtTile(scene, r, c));
  // (a support turning into the plant takes the second crossarm, for that way)
  const supportById = new Map(supports.map((s) => [s.id, s]));
  for (const feeder of feeders) {
    const support = supportById.get(feeder.support);
    if (support && feeder.axis !== support.axis) support.cross = true;
  }
  // a support beside a plant behind it stands in front of the plant's picture (its gantry between)
  const supportDepthFloor = new Map();
  for (const feeder of feeders) {
    const support = supportById.get(feeder.support);
    const building = scene.buildingSprites.get(getTileId(feeder.row, feeder.col));
    if (!support || !building) continue;
    const plantBehind = isoToScreen(feeder.col, feeder.row).y < isoToScreen(support.col, support.row).y;
    feeder.plantBehind = plantBehind;
    feeder.buildingDepth = building.depth;
    if (plantBehind) supportDepthFloor.set(support.id, Math.max(supportDepthFloor.get(support.id) ?? -Infinity, building.depth + 1));
  }
  // (the middle of the tile's four corners: on a slope, the slope's middle - up and down hills)
  const ground = (r, c) => {
    const g = getTileFaceGeometry(r, c, scene.offsetX, scene.offsetY);
    return { x: (g.top.x + g.right.x + g.bottom.x + g.left.x) / 4, y: (g.top.y + g.right.y + g.bottom.y + g.left.y) / 4 };
  };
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
    image.setDepth(Math.max(depthAt(support.row, support.col), supportDepthFloor.get(support.id) ?? -Infinity));
    image.setMask(scene.worldMask);
    night(image);
    scene.powerLineSprites.set(support.id, image);
    if (support.kind === 'pylon') addPowerPylonLights(scene, support, at, image.depth);
  }
  // a wire, in short pieces: p0 to p1 sagging, each piece's depth from depthOf(t at its middle)
  const wire = (id, p0, p1, sag, pieces, hv, alpha, depthOf, visibleAt) => {
    const at = (t) => ({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t + 4 * sag * t * (1 - t) });
    for (let i = 0; i < pieces; i++) {
      const t0 = i / pieces;
      const t1 = (i + 1) / pieces;
      const tm = (t0 + t1) / 2;
      if (visibleAt && !visibleAt(tm)) continue;
      const q0 = at(t0);
      const q1 = at(t1);
      const piece = scene.add.image(q0.x, q0.y, hv ? 'power_wire_hv' : 'power_wire');
      piece.setOrigin(0, 0.5);
      piece.setDisplaySize(Math.hypot(q1.x - q0.x, q1.y - q0.y) + 0.4, hv ? 0.95 : 0.85);
      piece.setRotation(Math.atan2(q1.y - q0.y, q1.x - q0.x));
      piece.setAlpha(alpha);
      addToRenderLayer(scene, piece, 'objectLayer');
      piece.setDepth(depthOf(tm));
      piece.setMask(scene.worldMask);
      // (at night the wires fade with the ground under them, as real ones do against the dark)
      piece.__nightGround = true;
      night(piece);
      scene.powerLineSprites.set(`${id}#${i}`, piece);
    }
  };
  // into the plants: a gantry just inside the plant's edge, and the conductors run down to it
  for (const feeder of feeders) {
    const A = byId.get(feeder.support);
    if (!A || feeder.buildingDepth == null || !rendered(A.row, A.col)) continue;
    const P = ground(feeder.row, feeder.col);
    const foot = { x: A.at.x + (P.x - A.at.x) * 0.55, y: A.at.y + (P.y - A.at.y) * 0.55 };
    const hv = A.kind === 'pylon';
    const gantryDepth = feeder.plantBehind ? feeder.buildingDepth + 0.5 : depthAt(A.row, A.col, 0.5);
    const frame = getPowerGantryTextureFrame(hv);
    const gantry = scene.add.image(foot.x, foot.y, hv ? 'power_gantry_hv' : 'power_gantry');
    gantry.setOrigin(frame.x / frame.width, frame.y / frame.height);
    gantry.setScale(1 / POWER_LINE_TEXTURE_SCALE);
    gantry.setFlipX(powerSupportFlip({ axis: feeder.axis, row: A.row, col: A.col }));
    addToRenderLayer(scene, gantry, 'objectLayer');
    gantry.setDepth(gantryDepth);
    gantry.setMask(scene.worldMask);
    night(gantry);
    scene.powerLineSprites.set(`${A.id}>plant`, gantry);
    const from = powerSupportAttachPoints(A, A.at, feeder.axis);
    const to = powerAttachPointsAcross(feeder.axis, A.row, A.col, foot, getPowerGantryShape(A.kind).attach);
    const wireDepth = feeder.plantBehind ? feeder.buildingDepth + 0.7 : depthAt(A.row, A.col, 0.5);
    for (const key of Object.keys(from)) {
      if (!to[key]) continue;
      wire(`${A.id}>plant#${key}`, from[key], to[key], 0.8, 3, hv, hv ? (key === 'e' ? 0.7 : 0.92) : 0.82, () => wireDepth);
    }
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
    const tileAt = (t) => [Math.round(A.row + (B.row - A.row) * t), Math.round(A.col + (B.col - A.col) * t)];
    const depthOf = (t) => {
      const [r, c] = tileAt(t);
      // (beside a support: behind it toward the far tile, in front toward the near one)
      const own = (r === A.row && c === A.col) ? A : (r === B.row && c === B.col) ? B : null;
      const other = own === A ? B : A;
      const nudge = own ? (isoToScreen(other.col, other.row).y > isoToScreen(own.col, own.row).y ? 1 : -1) : 0;
      return depthAt(r, c, nudge);
    };
    for (const key of Object.keys(pointsA)) {
      if (!pointsB[key]) continue;
      wire(`${a}>${b}#${key}`, pointsA[key], pointsB[key], sag, pieces, kind === 'pylon',
        kind === 'pylon' ? (key === 'e' ? 0.7 : 0.92) : 0.82, depthOf, (t) => rendered(...tileAt(t)));
    }
    // marker balls on the earth wire, where the span crosses the sea, a road or a railway
    const straight = A.row === B.row || A.col === B.col;
    const crosses = straight && Array.from({ length: Math.max(0, tiles - 1) }, (_, i) => tileAt((i + 1) / tiles))
      .some(([r, c]) => isPowerSupportBlocked(scene, r, c));
    if (kind === 'pylon' && crosses && pointsA.e && pointsB.e) {
      const p0 = pointsA.e;
      const p1 = pointsB.e;
      const scale = POWER_LINE_MARKER_BALL.diameterM * 2.5 / 14;   // (the ball is 14 px across its 16 px texture)
      powerLineMarkerBallTimes(tiles * POWER_LINE_TILE_METRES).forEach((t, i) => {
        if (!rendered(...tileAt(t))) return;
        const ball = scene.add.image(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t + 4 * sag * t * (1 - t),
          i % 2 ? 'power_marker_white' : 'power_marker_red');
        ball.setScale(scale);
        addToRenderLayer(scene, ball, 'objectLayer');
        ball.setDepth(depthOf(t) + 0.05);
        ball.setMask(scene.worldMask);
        ball.__nightGround = true;
        night(ball);
        scene.powerLineSprites.set(`${a}>${b}#ball${i}`, ball);
      });
    }
  }
}

// A pylon's warning lights (POWER_PYLON_LIGHTS): the flashing one on the earth peak with its bloom, and
// the steady intermediate pair on the two outer legs at half height. Kept apart from the line's other
// sprites (scene.powerLineLightSprites): lamps take no night tint. Their brightness is set each frame.
function addPowerPylonLights(scene, support, ground, depth) {
  const V = POWER_LINE_VERTICAL_PX_PER_M;
  const S = POWER_PYLON_SHAPE;
  const lamp = (key, x, y, textureKey, scale, d, role) => {
    const sprite = scene.add.image(x, y, textureKey);
    sprite.setScale(scale);
    sprite.setBlendMode(Phaser.BlendModes.ADD);
    sprite.setAlpha(0);
    addToRenderLayer(scene, sprite, 'objectLayer');
    sprite.setDepth(d);
    sprite.setMask(scene.worldMask);
    sprite.__powerLightRole = role;
    scene.powerLineLightSprites.set(`${support.id}^${key}`, sprite);
  };
  const topY = ground.y - POWER_PYLON_LIGHTS.top.z * V;
  lamp('glow', ground.x, topY, 'power_obstacle_glow', 0.8, depth + 0.2, 'flash-glow');
  lamp('top', ground.x, topY, 'power_obstacle_lamp', 0.5, depth + 0.21, 'flash');
  // the body's half width at that height (paintPowerPylonTexture's taper): the outer legs, left and right
  const z = POWER_PYLON_LIGHTS.intermediate.z;
  const half = S.base + (S.neck - S.base) * Math.min(1, z / S.waist);
  for (const side of [-1, 1]) {
    lamp(`mid${side > 0 ? 'r' : 'l'}`, ground.x + side * half * 5, ground.y - z * V, 'power_obstacle_lamp', 0.2, depth + 0.21, 'steady');
  }
}

// how lit the lamps are: with the building lights, dusk to dawn (0..1)
function powerLineLightLevel(scene) {
  if (typeof isBuildingLightsEnabled === 'function' && !isBuildingLightsEnabled()) return 0;
  if (typeof isAttractLightsSuppressed === 'function' && isAttractLightsSuppressed()) return 0;
  const level = typeof getRuntimeBuildingLightStrength === 'function' ? Number(getRuntimeBuildingLightStrength(scene)) : 0;
  return Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
}

// once a frame: the flashing lights together, the steady ones steady
function updatePowerLineLights(scene, timeMs) {
  const lights = scene?.powerLineLightSprites;
  if (!lights?.size) return;
  const level = powerLineLightLevel(scene);
  if (level <= 0.02) {
    if (scene.__powerLineLightLevel !== 0) lights.forEach((sprite) => sprite.setAlpha(0));
    scene.__powerLineLightLevel = 0;
    return;
  }
  scene.__powerLineLightLevel = level;
  const flash = powerPylonLightFlash(timeMs);
  lights.forEach((sprite) => {
    const role = sprite.__powerLightRole;
    sprite.setAlpha(level * (role === 'steady' ? 0.8 : role === 'flash-glow' ? flash * 0.9 : flash));
  });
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

// 起左樓就唔要電線 (planPowerLineTidy): a building put up (placeSpriteBuilding, a save loading too) asks
// for the line tiles around it to be looked at; they are, before the next power grid update.
const powerLineTidyQueue = new Set();
function queuePowerLineTidyAround(scene, row, col, cols = 1, rows = 1) {
  if (!powerLineSet.size) return;
  let added = false;
  for (let r = row - 1; r <= row + rows; r++) {
    for (let c = col - 1; c <= col + cols; c++) {
      const corner = (r === row - 1 || r === row + rows) && (c === col - 1 || c === col + cols);
      if (corner || !isInsideMap(r, c)) continue;
      const id = getTileId(r, c);
      if (powerLineSet.has(id)) { powerLineTidyQueue.add(id); added = true; }
    }
  }
  if (added && typeof markPowerGridDirty === 'function') markPowerGridDirty();
}

function tidyPowerLines(scene) {
  if (!powerLineTidyQueue.size) return 0;
  const seeds = [...powerLineTidyQueue];
  powerLineTidyQueue.clear();
  if (!scene?.buildingSprites) return 0;
  const removed = planPowerLineTidy(powerLineSet, seeds, {
    inside: (r, c) => isInsideMap(r, c),
    building: (r, c) => scene.buildingSprites.has(getTileId(r, c)),
    // (as the power grid has it: sim-infrastructure.js updatePowerGrid)
    road: (r, c) => mapData[r]?.[c] === ROAD,
    zoned: (r, c) => (zoneMap[r]?.[c] ?? ZONE_NONE) !== ZONE_NONE,
    emptyZone: (r, c) => (zoneMap[r]?.[c] ?? ZONE_NONE) !== ZONE_NONE && !scene.buildingSprites.has(getTileId(r, c)),
  });
  if (!removed.length) return 0;
  removed.forEach((id) => powerLineSet.delete(id));
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  markPowerLineVisualsDirty(scene);
  return removed.length;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    planPowerLineLayout, planPowerLineFeeders, planPowerLineTidy, POWER_LINE_TIDY, canPowerLineCrossWaterAt, POWER_LINE_MAX_WATER_TILES, getPowerSupportShape, getPowerGantryShape, POWER_LINE_PYLON_MIN_TILES,
    POWER_LINE_PYLON_SPACING, POWER_POLE_SHAPE, POWER_PYLON_SHAPE, POWER_PYLON_LIGHTS, POWER_LINE_MARKER_BALL,
    powerLineMarkerBallTimes, powerPylonLightFlash,
  };
}
