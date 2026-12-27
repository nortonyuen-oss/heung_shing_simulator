// 地鐵第三期 (docs/metro-phase3-design.md §3, §5): surface stations, lines on the track, and the
// trains drawn running on it. A surface station is a platform on five straight track tiles (a
// four-car train, 90 m); a surface line runs station to station along the track laid
// (metro-surface.js), found tile by tile through the TrackBits; its trains are worked out from the
// clock like the underground ones (metro.js) and drawn car by car, on the left-hand track (the
// MTR's), each car's picture by its way on the map (metro-train-art.js).

const METRO_SURFACE = Object.freeze({
  stationCost: 8000,            // no digging: an underground station is 15,000
  platformTiles: 5,
  // trains on the surface run slower than in the tunnels, so they can be watched (Norton,
  // 2026-11-05: 30% slower than the first 2)
  speedTilesPerMinute: 1.4,
  dwellMinutes: 2,
  // (Norton, 2026-11-07: the cars drawn 1.3 times their size, to sit with the buildings; their
  // length on the track with them)
  carDrawScale: 1.3,
  carTiles: 1.3 * 22.5 / 20,    // an MTR car, 22.5 m, drawn 1.3 times
  carGapTiles: 0.06,
  cars: 3,                      // (Norton, 2026-11-07: three of the larger-drawn cars, some 88 m, to fit the platforms)
  trackOffsetTiles: 2.25 / 20,  // each track crosses a tile edge this far from its middle
  endRunTiles: 2.5,             // the line's geometry runs on past the end stations to their platforms' ends
  // 剪式渡綫: a terminus has a scissors crossover just outside its platforms, as the MTR's do. 入站
  // 唔轉軌 (Norton, 2026-12-25): a train comes straight in on the left-hand track, stands at that
  // platform and crosses over only going out, back to the left-hand track the other way
  crossoverTiles: 2,
  aheadTiles: 1.5,              // a train keeps this much track clear ahead of its nose (surfaceAheadSpan)
  zPxPerMetre: 10,             // as the platforms' and viaduct's art, on a 512-px tile
  // 島式月台 (Norton, 2026-11-05): an elevated station's tracks run either side of an island, 7 m
  // off the line, spreading out over a tile at each end
  islandTrackTiles: 7.03 / 20,   // as Norton's elevated station has them (metro-station-art.js)
  islandSpreadTiles: 1,
  // 地底站 (phase 4): side platforms in the tunnel, an entrance on the ground over the middle tile
  undergroundStationCost: 15000,
});

// ── Pure: stations and the way along the track ──────────────────────────────────

// The five tiles of a surface station: along its axis, centred on its tile.
function surfaceStationTiles(station) {
  const half = Math.floor(METRO_SURFACE.platformTiles / 2);
  const out = [];
  for (let k = -half; k <= half; k++) {
    out.push(station.axis === 'ns' ? [station.row + k, station.col] : [station.row, station.col + k]);
  }
  return out;
}

// A 地面站's tiles beside its track, a row each side (Norton, 2026-11-06: its concourse, footbridge
// and far platform stand there - metro-ground-station-art.js): its own, none to build on.
// (a 高架站 too, Norton 2026-11-07: its concourse, stairs and lift stand on the ground beside the
// deck, on the side toward the viewer - so either side as the map turns)
function metroGroundStationSideTiles(station) {
  if (!station?.surface || station.underground) return [];
  const side = station.axis === 'ns' ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
  return surfaceStationTiles(station).flatMap(([r, c]) => side.map(([dr, dc]) => [r + dr, c + dc]));
}

/**
 * Whether a platform may go here: five straight track tiles along one axis, centred on (row, col),
 * none of them another station's. Pure with `bits` (TrackBits by "row:col") and `isStationTile`.
 * Returns { axis } or { code: 'notStraight' }.
 */
function whyNotSurfaceStationAt(row, col, bits, isStationTile = () => false) {
  const mask = bits[`${row}:${col}`];
  const axis = mask === 1 ? 'ns' : mask === 2 ? 'we' : null;
  if (!axis) return { code: 'notStraight' };
  const ok = surfaceStationTiles({ row, col, axis }).every(([r, c]) => bits[`${r}:${c}`] === mask && !isStationTile(r, c));
  return ok ? { axis } : { code: 'notStraight' };
}

// The middle of a tile's side, in (col, row): where the track crosses it.
function railEdgeMiddle(row, col, side) {
  return { n: [col + 0.5, row], s: [col + 0.5, row + 1], w: [col, row + 0.5], e: [col + 1, row + 0.5] }[side];
}

/**
 * The way along the track from one station's middle tile to another's: [{ row, col, entry, exit }]
 * tile by tile (the first tile has no entry, the last no exit), or null. Pure: a breadth-first
 * search through the TrackBits, a tile entered by one side left by the other side of any bit
 * that has it.
 */
function findSurfacePath(bits, from, to, startExit = null) {
  const DIRS = { n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] };
  const OPP = { n: 's', e: 'w', s: 'n', w: 'e' };
  const SIDES = { 1: ['s', 'n'], 2: ['w', 'e'], 4: ['w', 'n'], 8: ['s', 'e'], 16: ['w', 's'], 32: ['n', 'e'] };
  const exitsFrom = (mask, entry) => [1, 2, 4, 8, 16, 32].filter((b) => (mask & b) && SIDES[b].includes(entry))
    .map((b) => SIDES[b].find((s) => s !== entry));
  // (out by one side only: a 環狀綫's train going on through a station, the way it came in)
  const startExits = startExit ? [startExit] : from.axis === 'ns' ? ['n', 's'] : ['w', 'e'];
  const seen = new Map();
  const queue = [];
  startExits.forEach((exit) => {
    const [dr, dc] = DIRS[exit];
    const r = from.row + dr, c = from.col + dc, entry = OPP[exit];
    const mask = bits[`${r}:${c}`] || 0;
    if (!exitsFrom(mask, entry).length && !(r === to.row && c === to.col && mask)) return;
    const key = `${r}:${c}:${entry}`;
    seen.set(key, { prev: null, firstExit: exit, row: r, col: c, entry });
    queue.push(key);
  });
  // (read along the queue, not shifted off it: a long network's queue made each shift a copy)
  for (let head = 0; head < queue.length; head++) {
    const key = queue[head];
    const node = seen.get(key);
    if (node.row === to.row && node.col === to.col) {
      // back to the start
      const steps = [];
      for (let k = key; k; k = seen.get(k).prev) steps.unshift(seen.get(k));
      const out = [{ row: from.row, col: from.col, entry: null, exit: steps[0].firstExit }];
      steps.forEach((s, i) => out.push({ row: s.row, col: s.col, entry: s.entry, exit: i < steps.length - 1 ? steps[i + 1].fromExit : null }));
      return out;
    }
    const mask = bits[`${node.row}:${node.col}`] || 0;
    for (const exit of exitsFrom(mask, node.entry)) {
      const [dr, dc] = DIRS[exit];
      const r = node.row + dr, c = node.col + dc, entry = OPP[exit];
      const next = `${r}:${c}:${entry}`;
      if (seen.has(next) || !(bits[`${r}:${c}`] || 0)) continue;
      if (!exitsFrom(bits[`${r}:${c}`], entry).length) continue;
      seen.set(next, { prev: key, row: r, col: c, entry, fromExit: exit });
      queue.push(next);
    }
  }
  return null;
}

/**
 * A surface line's centre line through its stations: vertices in (col, row) with how a track sits
 * beside each (`across`: the unit direction a track is offset along there - the tile edge it
 * crosses, or square to the platform at a station), their distances along, and each station's
 * distance. It runs on past the end stations to their platforms' ends. Pure; null where two
 * stations have no track between them.
 */
function surfaceLineGeometry(stations, bits, elevAt = null, { circular = false } = {}) {
  // (elevAt(row, col, side): the track's height in metres where it crosses that side of the tile -
  // on a viaduct or a ramp; 0 on the ground)
  // each vertex after the first keeps the tile the line crossed to reach it (`seg`: its key and the
  // sides it came in and went out by) - which track a train is on, for keeping trains apart
  const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
  const verts = [];
  const push = (pt, across, z = 0, seg = null) => {
    const last = verts.at(-1);
    if (last && Math.abs(last.x - pt[0]) < 1e-9 && Math.abs(last.y - pt[1]) < 1e-9) return;
    if (seg) seg = { key: seg.key, entry: seg.entry || OPP[seg.exit], exit: seg.exit || OPP[seg.entry] };
    verts.push({ x: pt[0], y: pt[1], across, z, seg });
  };
  const centreAcross = (st) => (st.axis === 'ns' ? [1, 0] : [0, 1]);
  const edgeAcross = (side) => (side === 'n' || side === 's' ? [1, 0] : [0, 1]);
  const stationIdx = [];
  const n = stations.length;
  // the ways between the stations: a 環狀綫's on from its last round to its first, each going on
  // through a station the way it came in (out of the first by either side, in again by the other)
  let paths = null;
  if (circular) {
    const OUT = stations[0].axis === 'ns' ? ['n', 's'] : ['w', 'e'];
    for (const first of OUT) {
      const tried = [];
      let exit = first;
      for (let i = 0; i < n; i++) {
        const path = findSurfacePath(bits, stations[i], stations[(i + 1) % n], exit);
        if (!path) break;
        tried.push(path);
        exit = OPP[path.at(-1).entry];
      }
      if (tried.length === n && exit === first && (!paths || tried.flat().length < paths.flat().length)) paths = tried;
    }
  } else {
    paths = [];
    for (let i = 0; i < n - 1; i++) {
      const path = findSurfacePath(bits, stations[i], stations[i + 1]);
      if (!path) break;
      paths.push(path);
    }
    if (paths.length < n - 1) paths = null;
  }
  if (!paths) return null;
  paths.forEach((path, i) => {
    const next = stations[(i + 1) % n];
    stationIdx.push(verts.length === 0 ? 0 : verts.length - 1);
    const centreZ = (st) => (elevAt ? elevAt(st.row, st.col, null) : 0);
    if (!verts.length) push([stations[i].col + 0.5, stations[i].row + 0.5], centreAcross(stations[i]), centreZ(stations[i]));
    path.forEach((step, k) => {
      const seg = { key: `${step.row}:${step.col}`, entry: step.entry, exit: step.exit };
      if (step.exit) push(railEdgeMiddle(step.row, step.col, step.exit), edgeAcross(step.exit), elevAt ? elevAt(step.row, step.col, step.exit) : 0, seg);
      if (k === path.length - 1) push([step.col + 0.5, step.row + 0.5], centreAcross(next), centreZ(next), seg);
    });
  });
  if (circular) {
    if (verts.length < 3) return null;
    const cum = [0];
    for (let i = 1; i < verts.length; i++) cum.push(cum[i - 1] + Math.hypot(verts[i].x - verts[i - 1].x, verts[i].y - verts[i - 1].y));
    // (the first vertex keeps the last's tile: the first station's, where the loop closes)
    verts[0].seg = verts.at(-1).seg;
    return { verts, cum, stationAt: stationIdx.map((i) => cum[i]), length: cum.at(-1), island: stations.map((st) => Boolean(st.island)), circular: true };
  }
  stationIdx.push(verts.length - 1);
  // run on past each end station along its platform
  const extend = (atStart) => {
    const a = atStart ? verts[0] : verts.at(-1);
    const b = atStart ? verts[1] : verts.at(-2);
    const dx = a.x - b.x, dy = a.y - b.y, len = Math.hypot(dx, dy) || 1;
    const v = { x: a.x + (dx / len) * METRO_SURFACE.endRunTiles, y: a.y + (dy / len) * METRO_SURFACE.endRunTiles, across: a.across, z: a.z };
    // the run on along the end station's platform: a straight, out the way it points
    const st = atStart ? stations[0] : stations.at(-1);
    const out = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
    const seg = { key: `${st.row}:${st.col}`, entry: atStart ? out : OPP[out], exit: atStart ? OPP[out] : out };
    if (atStart) { verts[0].seg = seg; verts.unshift(v); for (let i = 0; i < stationIdx.length; i++) stationIdx[i] += 1; } else { v.seg = seg; verts.push(v); }
  };
  if (verts.length < 2) return null;
  extend(true); extend(false);
  const cum = [0];
  for (let i = 1; i < verts.length; i++) cum.push(cum[i - 1] + Math.hypot(verts[i].x - verts[i - 1].x, verts[i].y - verts[i - 1].y));
  return { verts, cum, stationAt: stationIdx.map((i) => cum[i]), length: cum.at(-1), island: stations.map((st) => Boolean(st.island)) };
}

/**
 * The track a train runs on, going forward (dir 1, the way the line's stations go) or back: the
 * centre line moved to the left of the way it goes, each vertex along its `across` (so the track
 * crosses each tile edge where the track tiles have it). Pure. [[col, row]].
 */
function surfaceTrackLine(geom, dir) {
  const v = geom.verts;
  return v.map((p, i) => {
    const a = v[Math.max(0, i - 1)], b = v[Math.min(v.length - 1, i + 1)];
    const tx = (b.x - a.x) * dir, ty = (b.y - a.y) * dir;
    // left of (tx, ty) on the map (col right, row down) is (ty, -tx)
    const side = Math.sign(ty * p.across[0] - tx * p.across[1]) || 1;
    return [p.x + p.across[0] * side * METRO_SURFACE.trackOffsetTiles, p.y + p.across[1] * side * METRO_SURFACE.trackOffsetTiles];
  });
}

// A distance along a line as it is used there: a 環狀綫's taken round its loop. Pure.
function surfaceWrap(geom, x) {
  if (!geom?.circular || !(geom.length > 0)) return x;
  return ((x % geom.length) + geom.length) % geom.length;
}

// A point a distance along a polyline (with its cumulative lengths), clamped to its ends. Pure.
function surfacePointAt(line, cum, x) {
  const d = Math.max(0, Math.min(cum.at(-1), x));
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const k = (d - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
  return [line[lo][0] + (line[hi][0] - line[lo][0]) * k, line[lo][1] + (line[hi][1] - line[lo][1]) * k];
}

/**
 * How far apart the tracks are at distance x along the line, as a multiple of their usual spacing:
 * 1, but wider at an island station (`geom.island[i]`) - along its platform, and spreading over a
 * tile at each end. Pure.
 */
function surfaceSpreadAt(geom, x) {
  const wide = METRO_SURFACE.islandTrackTiles / METRO_SURFACE.trackOffsetTiles;
  const half = METRO_SURFACE.platformTiles / 2;
  let k = 1;
  (geom.island || []).forEach((isIsland, i) => {
    if (!isIsland) return;
    // (round a 環狀綫's loop, the nearer way)
    const d = geom.circular ? Math.min(Math.abs(surfaceWrap(geom, x) - geom.stationAt[i]), geom.length - Math.abs(surfaceWrap(geom, x) - geom.stationAt[i]))
      : Math.abs(x - geom.stationAt[i]);
    const t = d <= half ? 1 : Math.max(0, 1 - (d - half) / METRO_SURFACE.islandSpreadTiles);
    k = Math.max(k, 1 + (wide - 1) * t);
  });
  return k;
}

/**
 * The platforms a line's trains stand at at its termini (surfaceTrackSide's `picks`): the track
 * each comes in by, the left-hand one coming in - so a train goes straight in and crosses over
 * only going out (入站唔轉軌, Norton 2026-12-25). A 環狀綫 has no terminus: null. Pure.
 */
function surfaceTerminusPicks(geom) {
  return geom?.circular ? null : { first: -1, last: 1 };
}

// How far a terminus's crossover reaches from the station's middle: past the platform's end (and an
// island's spread tile) to the crossover's far side. `index`: the station's place on the line. Pure.
function surfaceTerminusReach(geom, index) {
  const S = METRO_SURFACE;
  return S.platformTiles / 2 + ((geom?.island || [])[index] ? S.islandSpreadTiles : 0) + S.crossoverTiles;
}

/**
 * The stretch of line ahead of a train it keeps clear ([from, to] along the line): from its nose
 * on `look` tiles. At a terminus the way in is the way out (surfaceTerminusPicks), over the
 * crossover, so no train may stop on it: coming in, from before the crossover a train keeps the
 * whole way on to its stop clear, and waits outside the crossover while the train at the platform
 * goes out over it; going out, it keeps clear the way until its tail is past the crossover, and
 * waits at the platform until it is. `halfTrain`: half a train's length. Pure.
 */
function surfaceAheadSpan(geom, x, dir, halfTrain, look = METRO_SURFACE.aheadTiles) {
  const nose = x + dir * halfTrain;
  let far = nose + dir * look;
  const n = geom?.stationAt?.length || 0;
  if (geom && !geom.circular && n > 1) {
    // each terminus's crossover's far side from the platform, and where a train's nose stops there
    const outerFirst = geom.stationAt[0] + surfaceTerminusReach(geom, 0);
    const outerLast = geom.stationAt[n - 1] - surfaceTerminusReach(geom, n - 1);
    if (dir < 0) {
      const stop = geom.stationAt[0] - halfTrain;
      if (far <= outerFirst && nose > stop) far = Math.min(far, stop);
      // (out of the last terminus: until its tail, x + halfTrain, is past the crossover - and the
      // tile and a half on, so that, following a train that stops, it stops clear of it)
      if (x + halfTrain > outerLast) far = Math.min(far, outerLast - 2 * halfTrain - look);
    } else {
      const stop = geom.stationAt[n - 1] + halfTrain;
      if (far >= outerLast && nose < stop) far = Math.max(far, stop);
      if (x - halfTrain < outerFirst) far = Math.max(far, outerFirst + 2 * halfTrain + look);
    }
  }
  return [nose, far];
}

// Half a train's length along the track, in tiles.
function surfaceHalfTrainTiles() {
  return (METRO_SURFACE.cars * (METRO_SURFACE.carTiles + METRO_SURFACE.carGapTiles)) / 2;
}

/**
 * How often a terminus can turn a train round, in minutes: one at a time, as surfaceAheadSpan has
 * it - in from outside the crossover (its nose `aheadTiles` short of it) to the platform's end,
 * standing there, and out until its tail is past the crossover. `index`: the station's place on
 * the line (0 or the last). Pure.
 */
function surfaceTerminusTurnMinutes(geom, index) {
  const S = METRO_SURFACE;
  return (2 * surfaceTerminusReach(geom, index) + 2 * surfaceHalfTrainTiles() + S.aheadTiles) / S.speedTilesPerMinute + S.dwellMinutes;
}

// How often a station can see a train out and the next one in after it (a 環狀綫's, whose trains
// all go one way): the next stops `aheadTiles` behind the first's tail and waits out its dwell. Pure.
function surfaceStationTurnMinutes() {
  const S = METRO_SURFACE;
  return (2 * surfaceHalfTrainTiles() + S.aheadTiles) / S.speedTilesPerMinute + S.dwellMinutes;
}

/**
 * 每條綫幾多列車 (Norton 2026-12-25: 買車時按條綫嘅長度限制列車數目): how many trains a line on the
 * track runs - as many as its slower terminus turns round in a round trip (`cycle`, minutes), so
 * a longer line runs more. More would only queue at the termini, and on a short line jam it for
 * good: each terminus holds one train at its platform and one waiting outside, and that fills a
 * short line. One only where a train has no room to stand clear of both termini's crossovers (two
 * stations close together, or a third close between): two would meet on a crossover going out. A
 * 環狀綫 has no terminus: as many as its stations see off one after another in a trip round. At
 * least one, at most `cap`. Pure.
 */
function surfaceLineMaxTrains(geom, cycle, cap = Infinity) {
  const n = geom?.stationAt?.length || 0;
  if (!(n >= 2) || !(cycle > 0)) return cap;
  if (!geom.circular) {
    const room = (geom.stationAt[n - 1] - surfaceTerminusReach(geom, n - 1)) - (geom.stationAt[0] + surfaceTerminusReach(geom, 0));
    if (room < 2 * surfaceHalfTrainTiles() + METRO_SURFACE.aheadTiles) return Math.min(1, cap);
  }
  const turn = geom.circular ? surfaceStationTurnMinutes()
    : Math.max(surfaceTerminusTurnMinutes(geom, 0), surfaceTerminusTurnMinutes(geom, n - 1));
  // (a tenth of a train over: the turn as worked out here runs a little long - tile by tile, the
  // next train gets in a little sooner - and a line that turns nine tenths of one more runs it)
  return Math.max(1, Math.min(cap, Math.floor(cycle / turn + 0.1)));
}

/**
 * Which track a point of a train is on at distance x along the line, going dir: +1 the track left
 * of the way the line's stations go, -1 the other; in between while it crosses. Away from the ends
 * it keeps left (dir). At a terminus it stands on the platform `picks` gives it (picks.first,
 * picks.last: +1 or -1; surfaceTerminusPicks), crossing over on the two tiles outside the platform. Pure.
 */
function surfaceTrackSide(geom, x, dir, picks = null) {
  if (!picks) return dir;
  const half = METRO_SURFACE.platformTiles / 2;
  const cross = METRO_SURFACE.crossoverTiles;
  const ease = (k) => k * k * (3 - 2 * k);
  const blend = (a, b, k) => a + (b - a) * ease(Math.max(0, Math.min(1, k)));
  // (past an island terminus's spread)
  const spread = (i) => ((geom.island || [])[i] ? METRO_SURFACE.islandSpreadTiles : 0);
  const lo = geom.stationAt[0] + half + spread(0);
  const hi = geom.stationAt.at(-1) - half - spread(geom.stationAt.length - 1);
  if (x <= lo + cross) return blend(picks.first, dir, (x - lo) / cross);
  if (x >= hi - cross) return blend(dir, picks.last, (x - (hi - cross)) / cross);
  return dir;
}

/**
 * The cars of a train whose middle is at distance x along the line, going dir: each car's middle
 * (col, row), its way (dcol, drow) and its place ('lead', 'mid', 'trail'). Each car finds its own
 * track (surfaceTrackSide), so a train snakes through a crossover car by car. Pure.
 */
function surfaceTrainCars(geom, x, dir, picks = null) {
  const left = surfaceTrackLine(geom, 1), right = surfaceTrackLine(geom, -1);
  const at = (d) => {
    const side = surfaceTrackSide(geom, d, dir, picks);
    // (a 環狀綫's train runs on round its loop: a car past the end is at its start again)
    const w = surfaceWrap(geom, d);
    const p = surfacePointAt(left, geom.cum, w), q = surfacePointAt(right, geom.cum, w);
    // the middle of the line, and the track that side of it - spread wider at an island
    const cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2;
    const k = side * surfaceSpreadAt(geom, w);
    return [cx + ((p[0] - q[0]) / 2) * k, cy + ((p[1] - q[1]) / 2) * k];
  };
  // the height there: along the line between its vertices (a viaduct's deck, a ramp's slope)
  const zs = geom.verts.map((v) => v.z || 0);
  const zAt = (d) => surfacePointAt(zs.map((z) => [z, 0]), geom.cum, surfaceWrap(geom, d))[0];
  const spacing = METRO_SURFACE.carTiles + METRO_SURFACE.carGapTiles;
  const n = METRO_SURFACE.cars;
  const out = [];
  for (let i = 0; i < n; i++) {
    const xi = x + dir * ((n - 1) / 2 - i) * spacing;
    const a = at(xi + dir * METRO_SURFACE.carTiles / 2);
    const b = at(xi - dir * METRO_SURFACE.carTiles / 2);
    // (climb: metres from its back end up to its front, on a ramp or a hillside)
    const climb = zAt(xi + dir * METRO_SURFACE.carTiles / 2) - zAt(xi - dir * METRO_SURFACE.carTiles / 2);
    out.push({ pos: at(xi), z: zAt(xi), climb, heading: [a[0] - b[0], a[1] - b[1]], role: i === 0 ? 'lead' : i === n - 1 ? 'trail' : 'mid' });
  }
  return out;
}

// ── Keeping trains apart (Norton: 要避開; docs/metro-phase4-design.md §6) ────────────────────────

/**
 * The tracks a train takes up between distances d0 and d1 along the line, going dir: a key for
 * each tile and which of its two tracks (by the bit it runs on and whether it runs that bit's way -
 * left-hand running puts each way on its own track); a tile of points or a crossing, or where it
 * crosses over between the tracks, the whole tile. Pure: `bits` the TrackBits, `side(d)` the track
 * side there (surfaceTrackSide). Set of keys.
 */
function surfaceSegmentKeys(geom, d0, d1, dir, bits, side = () => dir) {
  // (a stretch of a 環狀綫 over where its loop closes: the two pieces, either side of it)
  if (geom?.circular && geom.length > 0) {
    const a = Math.min(d0, d1), b = Math.max(d0, d1);
    const lo = surfaceWrap(geom, a), hi = lo + (b - a);
    if (hi > geom.length) {
      const out = surfaceSegmentKeysWithin(geom, lo, geom.length, dir, bits, side);
      surfaceSegmentKeysWithin(geom, 0, hi - geom.length, dir, bits, side).forEach((k) => out.add(k));
      return out;
    }
    return surfaceSegmentKeysWithin(geom, lo, hi, dir, bits, side);
  }
  return surfaceSegmentKeysWithin(geom, d0, d1, dir, bits, side);
}

function surfaceSegmentKeysWithin(geom, d0, d1, dir, bits, side) {
  const lo = Math.min(d0, d1), hi = Math.max(d0, d1);
  const SIDES = { 1: ['s', 'n'], 2: ['w', 'e'], 4: ['w', 'n'], 8: ['s', 'e'], 16: ['w', 's'], 32: ['n', 'e'] };
  const out = new Set();
  for (let i = 1; i < geom.verts.length; i++) {
    const seg = geom.verts[i].seg;
    if (!seg || geom.cum[i] < lo || geom.cum[i - 1] > hi) continue;
    const mask = bits[seg.key] || 0;
    const single = [1, 2, 4, 8, 16, 32].includes(mask);
    const mid = (Math.max(lo, geom.cum[i - 1]) + Math.min(hi, geom.cum[i])) / 2;
    const s = side(mid);
    if (!single || Math.abs(s) < 0.999) { out.add(`${seg.key}|*`); continue; }
    // the way it runs over this tile and the track that way puts it on
    const [a, b] = dir > 0 ? [seg.entry, seg.exit] : [seg.exit, seg.entry];
    const canonical = SIDES[mask][0] === a && SIDES[mask][1] === b;
    out.add(`${seg.key}|${(canonical ? 1 : -1) * Math.sign(s * dir)}`);
  }
  return out;
}

function surfaceKeysClash(a, b) {
  for (const k of a) {
    if (b.has(k)) return true;
    const tile = k.slice(0, k.indexOf('|'));
    if (k.endsWith('|*') ? [...b].some((x) => x.startsWith(`${tile}|`)) : b.has(`${tile}|*`)) return true;
  }
  return false;
}

// How many of the keys in a clash with those in b (surfaceKeysClash, one by one). Pure.
function surfaceKeysClashCount(a, b) {
  let n = 0;
  for (const k of a) if (surfaceKeysClash([k], b)) n++;
  return n;
}

/**
 * Trains waiting on one another round a ring, none of which can ever move: `holders[i]`, the
 * trains train i waits on. The first such ring - every train that waits on another of it and is
 * waited on in turn (a strongly connected set), in order - or null. Pure.
 */
function surfaceWaitRing(holders) {
  const reach = (from) => {
    const seen = new Set();
    const queue = [from];
    while (queue.length) {
      for (const j of holders[queue.pop()]) if (!seen.has(j)) { seen.add(j); queue.push(j); }
    }
    return seen;
  };
  for (let i = 0; i < holders.length; i++) {
    if (!holders[i].size) continue;
    const from = reach(i);
    if (!from.has(i)) continue;
    return [...from].filter((j) => j === i || reach(j).has(i)).sort((a, b) => a - b);
  }
  return null;
}

/**
 * Which trains wait: in order of priority, a train whose track ahead clashes with any other train's
 * track taken up, or the track ahead of one before it that goes on, waits; one that goes on keeps
 * its track ahead. Two trains already on the same track (two lines' first trains starting together)
 * would wait on each other for ever: of those the first goes and the other waits for it to draw
 * away. So would trains each waiting on the next round a ring (塞死): one at a terminus's platform
 * and one whose nose is on its crossover, after a line is cut short or a fast clock jumps a train
 * on - none of them can ever move, so the one of them with least of the others' track in its way
 * goes on through it (the one at the platform out over the other's nose, not that one in through
 * the whole train standing there). surfaceLineMaxTrains keeps a line from it as it runs; this is
 * for the odd moment it comes. Pure: trains [{ id, occupied:
 * Set, ahead: Set }] in priority order. Set of ids.
 */
function resolveSurfaceBlocking(trains) {
  // which trains' track taken up each one's track ahead runs into
  const holders = trains.map((t, i) => {
    const on = new Set();
    trains.forEach((o, j) => {
      if (o !== t && surfaceKeysClash(t.ahead, o.occupied) && !(j > i && surfaceKeysClash(t.occupied, o.occupied))) on.add(j);
    });
    return on;
  });
  // (a ring of them: of those in it, the one with least of the others' track in its way goes on
  // through it - the first, if more than one)
  for (let guard = 0; guard < trains.length; guard++) {
    const ring = surfaceWaitRing(holders);
    if (!ring) break;
    const inRing = new Set(ring);
    const cost = (i) => [...holders[i]].reduce((n, j) => n + (inRing.has(j) ? surfaceKeysClashCount(trains[i].ahead, trains[j].occupied) : 0), 0);
    const go = ring.reduce((best, i) => (cost(i) < cost(best) ? i : best), ring[0]);
    [...holders[go]].forEach((j) => { if (inRing.has(j)) holders[go].delete(j); });
  }
  const waiting = new Set();
  const reserved = [];
  trains.forEach((t, i) => {
    const blocked = holders[i].size > 0 || reserved.some((r) => surfaceKeysClash(t.ahead, r));
    if (blocked) waiting.add(t.id);
    else reserved.push(t.ahead);
  });
  return waiting;
}

/**
 * A car's picture (metro-train-art.js) by its way on the map, the map turned `turn` quarter
 * turns, and its place in the train: the cab cars show their cab at the train's ends. Pure.
 */
function surfaceCarView(dcol, drow, role, turn = 0) {
  // the way on screen: turn the map-frame heading with the map
  let c = dcol, r = drow;
  for (let k = 0; k < ((turn % 4) + 4) % 4; k++) { const nc = -r, nr = c; c = nc; r = nr; }
  const k = ((Math.round(Math.atan2(r, c) * 180 / Math.PI / 45) % 8) + 8) % 8;
  const axis = ['fall', 'vert', 'rise', 'horiz', 'fall', 'vert', 'rise', 'horiz'][k];
  if (role === 'mid') return axis + '_mid';
  if (axis === 'horiz') {
    const frontRight = k === 7;
    return (role === 'lead' ? frontRight : !frontRight) ? 'horiz_cabR' : 'horiz_cabL';
  }
  const frontNear = k <= 2;
  return axis + ((role === 'lead' ? frontNear : !frontNear) ? '_cabNear' : '_cabFar');
}

// ── 出區口: track off the map edge (docs/region-transit-design.md §15) ──────────────────────────
// Norton 2026-12-12: 高架、地底、平面路軌都可以開出區外 - where the track runs off the map's edge, an
// icon the player clicks (metro-exit-signs.js) carries the line on out there. The far end stands as a
// stop past the edge, straight on from the edge tile for the leg off the map, on track that is only
// imagined (`surfaceOffMapBits`), so the way there, the timetable and the trains come as on the map.

const SURFACE_EXIT_DIRS = Object.freeze({ n: [-1, 0], s: [1, 0], w: [0, -1], e: [0, 1] });

// The edge tiles whose track runs on off the map: [{ row, col, side }]. Pure: `bits` the TrackBits.
function listSurfaceTrackExits(bits, width, height) {
  const SIDES = { 1: ['s', 'n'], 2: ['w', 'e'], 4: ['w', 'n'], 8: ['s', 'e'], 16: ['w', 's'], 32: ['n', 'e'] };
  const out = [];
  Object.entries(bits || {}).forEach(([key, mask]) => {
    const [row, col] = key.split(':').map(Number);
    if (!(mask > 0) || !Number.isFinite(row) || !Number.isFinite(col)) return;
    const sides = new Set([1, 2, 4, 8, 16, 32].filter((b) => mask & b).flatMap((b) => SIDES[b]));
    if (row === 0 && sides.has('n')) out.push({ row, col, side: 'n' });
    if (row === height - 1 && sides.has('s')) out.push({ row, col, side: 's' });
    if (col === 0 && sides.has('w')) out.push({ row, col, side: 'w' });
    if (col === width - 1 && sides.has('e')) out.push({ row, col, side: 'e' });
  });
  return out.sort((a, b) => a.row - b.row || a.col - b.col || a.side.localeCompare(b.side));
}

// The far end's tile: straight on from the edge tile, `legTiles` past it. Pure.
function surfaceOffMapStopTile(exit, legTiles) {
  const [dr, dc] = SURFACE_EXIT_DIRS[exit.side];
  return { row: exit.row + dr * legTiles, col: exit.col + dc * legTiles, axis: dr ? 'ns' : 'we' };
}

// The track as laid, and straight track imagined on from the edge tile to the far end. Pure (a copy).
function surfaceOffMapBits(bits, exit, legTiles) {
  const [dr, dc] = SURFACE_EXIT_DIRS[exit.side];
  const out = { ...(bits || {}) };
  for (let k = 1; k <= legTiles; k++) out[`${exit.row + dr * k}:${exit.col + dc * k}`] = dr ? 1 : 2;
  return out;
}

// The way along the track from a station out through the exit to the far end, or null. Pure. (The
// leg is read through to the track as laid, not copied onto it: the exit icons ask this of every line
// and exit a few times a second, and a big network's copy cost more than the search.)
function findSurfacePathOffMap(bits, from, exit, legTiles) {
  const [dr, dc] = SURFACE_EXIT_DIRS[exit.side];
  const leg = Object.create(bits || null);
  for (let k = 1; k <= legTiles; k++) leg[`${exit.row + dr * k}:${exit.col + dc * k}`] = dr ? 1 : 2;
  return findSurfacePath(leg, from, surfaceOffMapStopTile(exit, legTiles));
}

// A line's centre line cut where it leaves the map (and the point it leaves by): for the line maps. Pure.
function clipSurfaceVertsToMap(verts, width, height) {
  const inside = (v) => v.x >= 0 && v.y >= 0 && v.x <= width && v.y <= height;
  const out = [];
  for (let i = 0; i < verts.length; i++) {
    const v = verts[i];
    if (inside(v)) { out.push({ x: v.x, y: v.y }); continue; }
    const prev = verts[i - 1];
    if (prev && inside(prev)) {
      // where the segment crosses the edge
      let k = 1;
      [[v.x - prev.x, 0 - prev.x], [v.x - prev.x, width - prev.x], [v.y - prev.y, 0 - prev.y], [v.y - prev.y, height - prev.y]]
        .forEach(([d, to]) => { if (Math.abs(d) > 1e-9) { const t = to / d; if (t >= 0 && t <= 1) k = Math.min(k, t); } });
      out.push({ x: prev.x + (v.x - prev.x) * k, y: prev.y + (v.y - prev.y) * k, edge: true });
    }
    if (out.length) break;
  }
  return out;
}

// How much of a car shows as it nears the edge it leaves by (1 = all, 0 = off the map). Pure.
function surfaceEdgeFade(pos, width, height, fadeTiles = 1.5) {
  const distance = Math.min(pos[0], width - pos[0], pos[1], height - pos[1]);
  return Math.max(0, Math.min(1, distance / fadeTiles));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    METRO_SURFACE, surfaceStationTiles, whyNotSurfaceStationAt, findSurfacePath, surfaceLineGeometry,
    surfaceTrackLine, surfacePointAt, surfaceTrackSide, surfaceTerminusPicks, surfaceAheadSpan, surfaceTrainCars, surfaceCarView, surfaceCrossoverTiles,
    surfaceHalfTrainTiles, surfaceTerminusReach, surfaceTerminusTurnMinutes, surfaceStationTurnMinutes, surfaceLineMaxTrains,
    surfaceSegmentKeys, surfaceKeysClash, surfaceKeysClashCount, surfaceWaitRing, resolveSurfaceBlocking, surfaceWrap,
    listSurfaceTrackExits, surfaceOffMapStopTile, surfaceOffMapBits, findSurfacePathOffMap, clipSurfaceVertsToMap, surfaceEdgeFade,
  };
}

/**
 * The two tiles of a terminus's scissors crossover: on along the line from the platform's end it
 * leaves by, while they are straight track along the station. Pure. [[row, col] x 2] or null.
 */
function surfaceCrossoverTiles(station, nextStation, bits) {
  const path = findSurfacePath(bits, station, nextStation);
  if (!path) return null;
  const exit = path[0].exit;
  const step = { n: [-1, 0], s: [1, 0], w: [0, -1], e: [0, 1] }[exit];
  // (past an island's spread tile)
  const half = Math.floor(METRO_SURFACE.platformTiles / 2) + (station.island ? METRO_SURFACE.islandSpreadTiles : 0);
  const mask = station.axis === 'ns' ? 1 : 2;
  const tiles = [half + 1, half + 2].map((k) => [station.row + step[0] * k, station.col + step[1] * k]);
  return tiles.every(([r, c]) => bits[`${r}:${c}`] === mask) ? tiles : null;
}

// ── In the game ───────────────────────────────────────────────────────────────

function isMetroSurfaceStationTile(row, col) {
  if (typeof getTransportExpansionState !== 'function') return false;
  return (getTransportExpansionState()?.metro?.stations || []).some((s) => s.surface && surfaceStationTiles(s).some(([r, c]) => r === row && c === col));
}

function whyNotMetroSurfaceStation(row, col) {
  if (typeof isMetroUnlocked === 'function' && !isMetroUnlocked()) return metroT('metro.station.locked', '城市人口要有 30,000 先可以起地鐵。');
  const elev = getMetroState().trackElev || {};
  const res = whyNotSurfaceStationAt(row, col, getMetroState().tracks, (r, c) => isMetroSurfaceStationTile(r, c));
  if (res.code) return metroT('metro.surfaceStation.notStraight', '地面站要起喺五格直路軌上（撳中間嗰格）。');
  // all five on the ground, all on a viaduct's deck (a 高架站) or all in a tunnel (a 地底站, phase
  // 4) - not on a ramp or in a portal
  const levels = new Set(surfaceStationTiles({ row, col, axis: res.axis }).map(([r, c]) => elev[`${r}:${c}`] || 'g'));
  if (levels.size !== 1 || !(levels.has('g') || levels.has('d') || levels.has('u'))) {
    return metroT('metro.surfaceStation.level', '月台五格要全部喺地面、全部喺高架橋面，或者全部喺隧道入面（唔可以喺斜坡或者隧道口）。');
  }
  // (nor under a 天橋 / 懸索橋, nor the 輕鐵's viaduct: the canopies and the concourse would stand
  // through its deck - road-flyovers.js, light-rail.js)
  if (!levels.has('u') && typeof isBridgeTile === 'function'
    && [...surfaceStationTiles({ row, col, axis: res.axis }), ...metroGroundStationSideTiles({ surface: true, row, col, axis: res.axis })]
      .some(([r, c]) => isInsideMap(r, c) && (isBridgeTile(r, c)
        || (typeof lightRailGroundUse === 'function' && lightRailGroundUse(r, c) === 'deck')))) {
    return metroT('metro.surfaceStation.bridge', '車站唔可以起喺天橋或者輕鐵高架下面。');
  }
  // (not up a hillside: a platform lies level)
  if (levels.has('g') && typeof metroOpenEdges === 'function'
    && surfaceStationTiles({ row, col, axis: res.axis }).some(([r, c]) => metroOpenEdges(r, c).length)) {
    return metroT('metro.surfaceStation.slope', '月台要起喺平地或者山頂（唔可以喺山坡上）。');
  }
  // a 地面站 takes a row of tiles each side of its track (its concourse, its far platform): open, level
  // ground there, as high as the track
  if (levels.has('g') && typeof METRO_GROUND_STATION_ART !== 'undefined') {
    const h = getTileHeight(row, col);
    const bad = metroGroundStationSideTiles({ surface: true, row, col, axis: res.axis }).some(([r, c]) => !isInsideMap(r, c)
      || !canLayMetroTrackAt(r, c) || isMetroTrackTile(r, c) || getTileHeight(r, c) !== h
      || (typeof metroOpenEdges === 'function' && metroOpenEdges(r, c).length));
    if (bad) return metroT('metro.surfaceStation.sides', '地面站兩邊各要一行空地（同路軌一樣高、冇路、建築、路軌或者水），起車站大堂同月台。');
  }
  // a 地底站's entrance stands on the ground over its middle tile: open ground there
  if (levels.has('u') && typeof canLayMetroTrackAt === 'function' && !canLayMetroTrackAt(row, col)) {
    return metroT('metro.surfaceStation.entrance', '地底站嘅出入口喺中間嗰格地面：嗰格要係平地空地（冇路、建築或者水）。');
  }
  // a 高架站 is an island platform: a tile more of straight deck each end, where its tracks spread
  if (levels.has('d')) {
    const bits = getMetroState().tracks;
    const mask = res.axis === 'ns' ? 1 : 2;
    const half = Math.floor(METRO_SURFACE.platformTiles / 2) + METRO_SURFACE.islandSpreadTiles;
    const ends = [-half, half].map((k) => (res.axis === 'ns' ? [row + k, col] : [row, col + k]));
    if (!ends.every(([r, c]) => bits[`${r}:${c}`] === mask && elev[`${r}:${c}`] === 'd' && !isMetroSurfaceStationTile(r, c))) {
      return metroT('metro.surfaceStation.islandRoom', '高架站係島式月台：兩頭仲要各多一格直嘅高架橋面（路軌喺嗰度分開）。');
    }
    // (its concourse stands on the ground under it: the flat)
    const all = [];
    for (let k = -half; k <= half; k++) all.push(res.axis === 'ns' ? [row + k, col] : [row, col + k]);
    if (typeof getTileHeight === 'function' && all.some(([r, c]) => getTileHeight(r, c) !== 0)) {
      return metroT('metro.surfaceStation.islandFlat', '高架站下面有大堂：七格都要喺平地上面（唔可以喺山上）。');
    }
    // (and the ground is the station's: no road under its platform - the concourse stands there -
    // and a row of open flat ground each side, for the concourse, stairs and lift)
    const sides = metroGroundStationSideTiles({ surface: true, island: true, row, col, axis: res.axis });
    const under = surfaceStationTiles({ row, col, axis: res.axis });
    // (nor the sea, nor the 輕鐵's track: a viaduct may cross either - metro-surface.js)
    if (under.some(([r, c]) => mapData[r][c] === ROAD || mapData[r][c] === WATER || (typeof isBridgeTile === 'function' && isBridgeTile(r, c))
      || (typeof isLightRailTrackTile === 'function' && isLightRailTrackTile(r, c)))
      || sides.some(([r, c]) => !isInsideMap(r, c) || !canLayMetroTrackAt(r, c) || isMetroTrackTile(r, c)
        || getTileHeight(r, c) !== 0)) {
      return metroT('metro.surfaceStation.islandSides', '高架站嘅大堂、樓梯同升降機喺地面：月台下面唔可以有路、水或者輕鐵路軌，兩邊各要一行平地空地（冇路、建築、路軌或者水）。');
    }
  }
  return null;
}

// The 地面站 tool: a platform on the five straight tiles centred where it is clicked.
function placeMetroSurfaceStation(scene, row, col) {
  const warn = (msg) => { if (typeof showToast === 'function') showToast(msg, 'warning'); return false; };
  const why = whyNotMetroSurfaceStation(row, col);
  if (why) return warn(why);
  const { axis } = whyNotSurfaceStationAt(row, col, getMetroState().tracks);
  const level = (getMetroState().trackElev || {})[`${row}:${col}`];
  const cost = level === 'u' ? METRO_SURFACE.undergroundStationCost : METRO_SURFACE.stationCost;
  if (!spendMetroFunds(cost)) {
    return warn(metroT('metro.station.funds', '公司資金唔夠起地鐵站（要 ${cost}）。', { cost: cost.toLocaleString() }));
  }
  const state = getMetroState();
  const n = state.nextId++;
  const elevated = level === 'd';
  if (level === 'u') {
    // the entrance takes the ground over the middle tile
    if (typeof removeTree === 'function') removeTree(scene, row, col);
    if (typeof removeDebris === 'function') removeDebris(scene, row, col);
    if (typeof removeZoneOverlay === 'function') removeZoneOverlay(scene, row, col);
    if (typeof zoneMap !== 'undefined' && zoneMap[row]) zoneMap[row][col] = typeof ZONE_NONE !== 'undefined' ? ZONE_NONE : 0;
  } else {
    // a 地面站's or 高架站's ground (its tiles and a row each side): cleared of trees and zones
    [...surfaceStationTiles({ row, col, axis }), ...metroGroundStationSideTiles({ surface: true, row, col, axis })].forEach(([r, c]) => {
      if (!isInsideMap(r, c)) return;
      if (typeof removeTree === 'function') removeTree(scene, r, c);
      if (typeof removeDebris === 'function') removeDebris(scene, r, c);
      if (typeof removeZoneOverlay === 'function') removeZoneOverlay(scene, r, c);
      if (typeof zoneMap !== 'undefined' && zoneMap[r]) zoneMap[r][c] = typeof ZONE_NONE !== 'undefined' ? ZONE_NONE : 0;
    });
  }
  state.stations.push({
    id: `station-${n}`, row, col, facing: 's', surface: true, axis,
    ...(elevated ? { elevated: true, island: true } : {}), ...(level === 'u' ? { underground: true } : {}),
    name: metroT('metro.station.name', '地鐵站 {n}', { n }), autoName: true,
    waitingByLine: {}, transferByLine: {}, servedMonths: 0, lastPropertyIncome: 0,
  });
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  if (typeof metroNetworkRevision !== 'undefined') metroNetworkRevision += 1;
  syncMetroStations(scene);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (typeof showToast === 'function') {
    showToast(level === 'u'
      ? metroT('metro.surfaceStation.builtUnder', '起好地底站：出入口喺地面中間嗰格。用「地鐵綫」工具由一個站撳去另一個，列車會沿路軌行。')
      : metroT('metro.surfaceStation.built', '起好地面站。用「地鐵綫」工具由一個地面站撳去另一個，列車會沿路軌行。'), 'success');
  }
  return true;
}

// A surface line's geometry, worked out again when its stations or the track change.
const surfaceLineGeometryCache = new Map();
function getSurfaceLineGeometry(line, state = getMetroState()) {
  const stations = getMetroLineStations(line, state);
  // (a line off the map: on through its exit to the far end, at the exit's height - metroOffMapStop)
  const offMap = line.offMap && stations.length ? line.offMap : null;
  const legTiles = offMap && typeof getMetroOffMapLegTiles === 'function' ? getMetroOffMapLegTiles(offMap) : 12;
  // (a 環狀綫: on round from its last station to its first, if the track goes round that way)
  const circular = !offMap && typeof isMetroLineCircular === 'function' && isMetroLineCircular(line, stations.length);
  const key = `${line.id}|${stations.map((s) => `${s.row},${s.col},${s.axis}`).join(';')}|${metroTrackRevisionKey()}`
    + (offMap ? `|${offMap.side},${offMap.row},${offMap.col},${legTiles}` : '') + (circular ? '|circular' : '');
  if (surfaceLineGeometryCache.has(key)) return surfaceLineGeometryCache.get(key);
  const elev = state.trackElev || {};
  // (heights from the flat: ground track on a hilltop at its height, up a hillside)
  const ground = (r, c, side) => (typeof metroGroundMetresAt === 'function' ? metroGroundMetresAt(`${r}:${c}`, side) : 0);
  const onMap = (r, c) => r >= 0 && c >= 0 && r < MAP_HEIGHT && c < MAP_WIDTH;
  const elevAt = (r, c, side) => {
    if (typeof railSideHeight !== 'function') return 0;
    if (offMap && !onMap(r, c)) return railSideHeight(elev[`${offMap.row}:${offMap.col}`], offMap.side, ground(offMap.row, offMap.col, offMap.side));
    return railSideHeight(elev[`${r}:${c}`], side, ground(r, c, side));
  };
  const bits = offMap ? surfaceOffMapBits(state.tracks, offMap, legTiles) : state.tracks;
  const stops = offMap ? [...stations, { ...surfaceOffMapStopTile(offMap, legTiles), surface: true, offMap: true }] : stations;
  const geom = stops.length >= 2 && stations.every((s) => s.surface) ? surfaceLineGeometry(stops, bits, elevAt, { circular }) : null;
  // (the track it runs on, the far end's imagined, for keeping trains apart)
  if (geom) geom.bits = bits;
  if (surfaceLineGeometryCache.size > 64) surfaceLineGeometryCache.clear();
  surfaceLineGeometryCache.set(key, geom);
  return geom;
}

// The tiles the surface lines run over (their track may not be taken up while they do), out to the
// map's edge for a line off the map.
function getMetroSurfaceLineTiles(state = getMetroState()) {
  const tiles = new Set();
  state.lines.filter((l) => l.surface).forEach((line) => {
    const stations = getMetroLineStations(line, state);
    const add = (path) => (path || []).forEach((s) => { if (s.row >= 0 && s.col >= 0 && s.row < MAP_HEIGHT && s.col < MAP_WIDTH) tiles.add(`${s.row}:${s.col}`); });
    // (a 環狀綫: its way round as it runs, from its last station on to its first too)
    const loop = typeof isMetroLineCircular === 'function' && isMetroLineCircular(line, stations.length)
      ? getSurfaceLineGeometry(line, state) : null;
    if (loop?.circular) {
      loop.verts.forEach((v) => { if (v.seg) tiles.add(v.seg.key); });
      return;
    }
    for (let i = 0; i < stations.length - 1; i++) add(findSurfacePath(state.tracks, stations[i], stations[i + 1]));
    if (line.offMap && stations.length) add(findSurfacePathOffMap(state.tracks, stations.at(-1), line.offMap, 1));
  });
  return tiles;
}

// The edge tiles the track runs off the map by (出區口), with the track's state.
function getMetroTrackExits(state = getMetroState()) {
  return typeof MAP_WIDTH === 'number' ? listSurfaceTrackExits(state.tracks, MAP_WIDTH, MAP_HEIGHT) : [];
}

// The 出區口 a click near the map edge means (within `reach` tiles), or null.
function getMetroTrackExitNear(row, col, reach = 3, state = getMetroState()) {
  let best = null;
  getMetroTrackExits(state).forEach((exit) => {
    if (Math.max(Math.abs(exit.row - row), Math.abs(exit.col - col)) > reach) return;
    const distance = Math.hypot(exit.row - row, exit.col - col);
    if (!best || distance < best.distance) best = { ...exit, distance };
  });
  return best;
}

// What a tile of the leg off the map costs, by the track at the exit: on a viaduct, in a tunnel
// (under the ground or through a hill), or on the ground.
function getMetroOffMapTrackCostPerTile(exit, state = getMetroState()) {
  const code = (state.trackElev || {})[`${exit.row}:${exit.col}`];
  if (typeof railIsUp === 'function' && railIsUp(code)) return METRO_RAIL.deckCostPerTile;
  if (typeof railIsDown === 'function' && railIsDown(code)) return METRO_RAIL.tunnelCostPerTile;
  if (typeof railIsHill === 'function' && railIsHill(code)) return METRO_RAIL.hillTunnelCostPerTile;
  return METRO_RAIL.costPerTile;
}

// ── Pictures: platforms and trains ─────────────────────────────────────────────

const METRO_PLATFORM_TEXTURES = (() => {
  const out = [];
  [['x', ['mid', 'end_n', 'end_s']], ['y', ['mid', 'end_w', 'end_e']]].forEach(([axis, kinds]) => kinds.forEach((kind) => {
    ['platform', 'canopy_far', 'canopy_near'].forEach((layer) => {
      out.push({ key: `metro_${layer}_${axis}_${kind}`, path: `Models/metroPlatform/metro_${layer}_${axis}_${kind}.png` });
    });
  }));
  // and the termini's scissors crossovers, drawn over the track
  ['x', 'y'].forEach((axis) => [0, 1].forEach((k) => out.push({ key: `metro_track_crossover_${axis}_${k}`, path: `Models/metroTrack/metro_track_crossover_${axis}_${k}.png` })));
  // and the 地面站, Norton's render in strips (scripts/prepare-metro-ground-station-assets.py)
  if (typeof METRO_GROUND_STATION_ART !== 'undefined') {
    Object.values(METRO_GROUND_STATION_ART).forEach((pieces) => pieces.forEach((p) => {
      ['base', 'front', 'base_lit', 'front_lit'].forEach((k) => { if (p[k]) out.push({ key: p[k].key, path: p[k].path }); });
    }));
  }
  // and the 高架站, Norton's render in strips (scripts/prepare-metro-elevated-station-assets.py)
  if (typeof METRO_ELEVATED_STATION_ART !== 'undefined') {
    Object.values(METRO_ELEVATED_STATION_ART).forEach((pieces) => pieces.forEach((p) => {
      out.push({ key: p.base.key, path: p.base.path }, { key: p.island.key, path: p.island.path });
      // (and their lights, for the night)
      ['base_lit', 'island_lit'].forEach((k) => { if (p[k]) out.push({ key: p[k].key, path: p[k].path }); });
    }));
  }
  return out;
})();
const METRO_PLATFORM_ART = Object.freeze({ width: 512, height: 512, centre: [256, 384] });

// The trains' pictures, the first time a surface line runs (the stations' are loaded as each wants
// one, ensureRailTexture; the cars' lights at dusk, syncMetroCarLight).
function loadMetroSurfaceTextures(scene) {
  const wanted = (typeof METRO_TRAIN_ART !== 'undefined' ? Object.values(METRO_TRAIN_ART).map((a) => ({ key: a.key, path: a.path })) : [])
    .filter((t) => !scene.textures.exists(t.key));
  if (!wanted.length) return Promise.resolve(true);
  if (scene.__metroSurfaceLoading) return scene.__metroSurfaceLoading;
  scene.__metroSurfaceLoading = new Promise((resolve) => {
    const start = () => {
      wanted.forEach((t) => scene.load.image(t.key, typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(t.path) : t.path));
      scene.load.once('complete', () => { scene.__metroSurfaceLoading = null; resolve(true); });
      scene.load.start();
    };
    if (scene.load.isLoading()) scene.load.once('complete', start); else start();
  });
  return scene.__metroSurfaceLoading;
}

// A platform tile's pictures as the map is turned: the axis as drawn, and which end, if an end.
function metroPlatformPieceKey(station, k) {
  const turn = typeof mapRotation === 'number' ? mapRotation : 0;
  const visualAxis = ['n', 's'].includes(rotateDirection(station.axis === 'ns' ? 'n' : 'w', turn)) ? 'x' : 'y';
  const half = Math.floor(METRO_SURFACE.platformTiles / 2);
  if (Math.abs(k) !== half) return { axis: visualAxis, kind: 'mid' };
  // the end's side in the map's frame, then as drawn
  const mapSide = station.axis === 'ns' ? (k < 0 ? 'n' : 's') : (k < 0 ? 'w' : 'e');
  return { axis: visualAxis, kind: `end_${rotateDirection(mapSide, turn)}` };
}

// The platforms as sprites (syncMetroStations calls this): three to a tile - the platforms on the
// ground, the far canopy before the trains, the near one after them.
function syncMetroPlatforms(scene) {
  if (!scene?.add || typeof getTransportExpansionState !== 'function') return;
  if (!scene.metroPlatformSprites) scene.metroPlatformSprites = new Map();
  const stations = (getTransportExpansionState()?.metro?.stations || []).filter((s) => s.surface);
  // (each picture is loaded as a station first wants it: ensureRailTexture; the lights at night)
  const redraw = () => syncMetroPlatforms(scene);
  const lit = metroStationLightsWanted(scene);
  const wanted = new Set();
  const half = Math.floor(METRO_SURFACE.platformTiles / 2);
  stations.forEach((station) => {
    // a 高架站: Norton's render in five strips, a tile's each - the deck (with all under it) sorted as
    // a viaduct's, the island (the platform, the roof) after it; the far track's trains go between
    // them, the near track's after (updateMetroSurfaceTrains, metroIslandStripDepth)
    if (station.island) {
      metroElevatedStationStrips(station).forEach(({ row, col, piece }, k) => {
        const face = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
        const isoY = metroSortY(col + 0.5, row + 0.5);
        [['base', getBuildingSortDepth(metroTileTopY(row, col), 1, 1, 0)], ['island', metroIslandStripDepth(isoY)]].forEach(([layer, depth]) => {
          const id = `${station.id}|${k}|${layer}`;
          const texture = piece[layer].key;
          if (!ensureRailTexture(scene, texture, 'metroPlatforms', redraw)) return;
          wanted.add(id);
          let sprite = scene.metroPlatformSprites.get(id);
          if (!sprite) {
            sprite = scene.add.image(0, 0, texture);
            const layerName = 'objectLayer';
            addToRenderLayer(scene, sprite, layerName);
            markMetroNight(sprite, layerName);
            if (scene.worldMask) sprite.setMask(scene.worldMask);
            scene.metroPlatformSprites.set(id, sprite);
          } else if (sprite.texture.key !== texture) sprite.setTexture(texture);
          // (its anchor in the texture as loaded: the source's, or the staged copy's - trimmed, resized,
          // padded - through the manifest, as the trains' and the buildings')
          const src = scene.textures.get(texture).getSourceImage();
          const anchor = typeof getPropTextureAnchor === 'function'
            ? getPropTextureAnchor(piece[layer].path, piece.anchor[0], piece.anchor[1], src)
            : { originX: piece.anchor[0] / piece.size[0], originY: piece.anchor[1] / piece.size[1], scaleMultiplier: 1 };
          sprite.setOrigin(anchor.originX, anchor.originY);
          sprite.setScale((TILE_WIDTH / 512) / (piece.scale || 1) * anchor.scaleMultiplier);
          sprite.setPosition(face.center.x, face.center.y);
          sprite.setDepth(depth);
          if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
          if (piece[`${layer}_lit`] && (lit || scene.metroPlatformSprites.has(`${id}|lit`))) {
            wanted.add(`${id}|lit`);
            syncMetroStationLight(scene, `${id}|lit`, sprite, piece[`${layer}_lit`].key);
          }
        });
      });
      return;
    }
    // a 地面站: Norton's render in five strips - the base (the far side, the track bed) before the
    // trains, the front (the near platform, the footbridge's span, the concourse) after them
    if (!station.underground && typeof METRO_GROUND_STATION_ART !== 'undefined') {
      metroStationArtStrips(station, METRO_GROUND_STATION_ART).forEach(({ row, col, isoY, piece }, k) => {
        [['base', getWorldDepth('object', isoY - TILE_HEIGHT * 0.6)], ['front', getWorldDepth('object', isoY + TILE_HEIGHT * 1.1)]].forEach(([layer, depth]) => {
          const id = `${station.id}|g${k}|${layer}`;
          const texture = piece[layer].key;
          if (!ensureRailTexture(scene, texture, 'metroPlatforms', redraw)) return;
          wanted.add(id);
          let sprite = scene.metroPlatformSprites.get(id);
          if (!sprite) {
            sprite = scene.add.image(0, 0, texture);
            addToRenderLayer(scene, sprite, 'objectLayer');
            markMetroNight(sprite, 'objectLayer');
            if (scene.worldMask) sprite.setMask(scene.worldMask);
            scene.metroPlatformSprites.set(id, sprite);
          } else if (sprite.texture.key !== texture) sprite.setTexture(texture);
          const src = scene.textures.get(texture).getSourceImage();
          const anchor = typeof getPropTextureAnchor === 'function'
            ? getPropTextureAnchor(piece[layer].path, piece.anchor[0], piece.anchor[1], src)
            : { originX: piece.anchor[0] / piece.size[0], originY: piece.anchor[1] / piece.size[1], scaleMultiplier: 1 };
          sprite.setOrigin(anchor.originX, anchor.originY);
          sprite.setScale((TILE_WIDTH / 512) / (piece.scale || 1) * anchor.scaleMultiplier);
          const face = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
          sprite.setPosition(face.center.x, face.center.y);
          sprite.setDepth(depth);
          if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
          if (piece[`${layer}_lit`] && (lit || scene.metroPlatformSprites.has(`${id}|lit`))) {
            wanted.add(`${id}|lit`);
            syncMetroStationLight(scene, `${id}|lit`, sprite, piece[`${layer}_lit`].key);
          }
        });
      });
      return;
    }
    const under = Boolean(station.underground);
    const underView = typeof isMetroUndergroundView === 'function' && isMetroUndergroundView();
    if (under && !underView) return;     // (its entrance: syncMetroStations)
    surfaceStationTiles(station).forEach(([row, col], i) => {
      const { axis, kind } = metroPlatformPieceKey(station, i - half);
      const face = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
      // sorted among the buildings in their frame (isoToScreen, without the scene's offset); a 高架站's
      // up on the deck, after it (and before the trains on it, but the near canopy after them)
      const isoY = metroSortY(col + 0.5, row + 0.5);
      const up = station.elevated;
      // (a 地底站's down in the tunnel, over the dimmed world, no canopies)
      const lift = up ? metroDeckLiftPx() : under ? -metroTunnelDropPx() : 0;
      const layers = under
        ? [['platform', getWorldDepth('effect', METRO_UNDER_DEPTH + 1.5 + isoY * 0.001)]]
        : [['platform', up ? getWorldDepth('object', isoY + TILE_HEIGHT * 1.05) : getWorldDepth('road', face.center.y + 2)],
          ['canopy_far', getWorldDepth('object', isoY + (up ? TILE_HEIGHT * 1.08 : -TILE_HEIGHT * 0.4))],
          ['canopy_near', getWorldDepth('object', isoY + (up ? TILE_HEIGHT * 1.6 : TILE_HEIGHT * 0.4))]];
      layers.forEach(([layer, depth]) => {
        const id = `${station.id}|${i}|${layer}`;
        wanted.add(id);
        const texture = `metro_${layer}_${axis}_${kind}`;
        if (!ensureRailTexture(scene, texture, 'metroPlatforms', redraw)) return;
        let sprite = scene.metroPlatformSprites.get(id);
        if (!sprite) {
          sprite = scene.add.image(0, 0, texture);
          const layerName = layer === 'platform' && !up ? 'roadLayer' : 'objectLayer';
          addToRenderLayer(scene, sprite, layerName);
          markMetroNight(sprite, layerName);
          if (scene.worldMask) sprite.setMask(scene.worldMask);
          scene.metroPlatformSprites.set(id, sprite);
        } else if (sprite.texture.key !== texture) {
          sprite.setTexture(texture);
        }
        sprite.setOrigin(METRO_PLATFORM_ART.centre[0] / METRO_PLATFORM_ART.width, METRO_PLATFORM_ART.centre[1] / METRO_PLATFORM_ART.height);
        sprite.setScale(TILE_WIDTH / METRO_PLATFORM_ART.width);
        sprite.setPosition(face.center.x, face.center.y - lift);
        sprite.setDepth(depth);
        if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
      });
    });
  });
  // each surface line's termini: a scissors crossover on the two tiles outside the platform
  const state = getMetroState();
  state.lines.filter((l) => l.surface).forEach((line) => {
    const st = getMetroLineStations(line, state);
    // (a 環狀綫 has no terminus: it goes on round)
    if (st.length < 2 || (typeof isMetroLineCircular === 'function' && isMetroLineCircular(line, st.length))) return;
    // (a line off the map turns round out there: its last station on the map is no terminus)
    (line.offMap ? [[st[0], st[1]]] : [[st[0], st[1]], [st.at(-1), st.at(-2)]]).forEach(([terminus, next]) => {
      const tiles = surfaceCrossoverTiles(terminus, next, state.tracks);
      if (!tiles) return;
      const turn = typeof mapRotation === 'number' ? mapRotation : 0;
      const visualAxis = ['n', 's'].includes(rotateDirection(terminus.axis === 'ns' ? 'n' : 'w', turn)) ? 'x' : 'y';
      // piece 0 is the one nearer the top of the axis as drawn (the art's first tile)
      const along = (r, c) => { const [vr, vc] = metroVizOf(r, c); return visualAxis === 'x' ? vr : vc; };
      const ordered = tiles.slice().sort((a, b) => along(a[0], a[1]) - along(b[0], b[1]));
      ordered.forEach(([row, col], k) => {
        const id = `xo|${line.id}|${terminus.id}|${k}`;
        wanted.add(id);
        const texture = `metro_track_crossover_${visualAxis}_${k}`;
        if (!ensureRailTexture(scene, texture, 'metroPlatforms', redraw)) return;
        const level = (state.trackElev || {})[`${row}:${col}`];
        const up = level === 'd';
        // (in a tunnel: only in the 地底 view, down at its depth)
        const down = level === 'u';
        if (down && !(typeof isMetroUndergroundView === 'function' && isMetroUndergroundView())) { wanted.delete(id); return; }
        let sprite = scene.metroPlatformSprites.get(id);
        if (sprite && Boolean(sprite.__up) !== up) { sprite.destroy(); scene.metroPlatformSprites.delete(id); sprite = null; }
        if (!sprite) {
          sprite = scene.add.image(0, 0, texture);
          const layerName = up ? 'objectLayer' : 'roadLayer';
          addToRenderLayer(scene, sprite, layerName);
          markMetroNight(sprite, layerName);
          if (scene.worldMask) sprite.setMask(scene.worldMask);
          sprite.__up = up;
          scene.metroPlatformSprites.set(id, sprite);
        } else if (sprite.texture.key !== texture) sprite.setTexture(texture);
        const face = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
        sprite.setOrigin(0.5, 0.5);
        sprite.setScale(TILE_WIDTH / 512);
        sprite.setPosition(face.center.x, face.center.y - (up ? metroDeckLiftPx() : down ? -metroTunnelDropPx() : 0));
        // (up: rails lying on the deck - a hair after their own deck tile, as its track, and so under
        // any car reaching onto it; sorted a tile on, it drew over the nose of a car still behind)
        sprite.__tile = `${row}:${col}`;
        const deckSprite = up ? scene.metroTrackSprites?.get(sprite.__tile) : null;
        sprite.setDepth(up ? (deckSprite ? deckSprite.depth : getBuildingSortDepth(metroTileTopY(row, col), 1, 1, 0)) + 0.002
          : down ? getWorldDepth('effect', METRO_UNDER_DEPTH + 1.2 + isoToScreen(col + 0.5, row + 0.5).y * 0.001)
            : getWorldDepth('road', face.center.y + 1.5));
        if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
      });
    });
  });
  scene.metroPlatformSprites.forEach((sprite, id) => { if (!wanted.has(id)) { sprite.destroy(); scene.metroPlatformSprites.delete(id); } });
}

/**
 * The island stations' tiles and their pictures as the map is turned: the five platform tiles
 * (the ends' platforms stopping short) and the spread tile at each end. Map key -> texture.
 */
function getMetroIslandTileTextures(turn = typeof mapRotation === 'number' ? mapRotation : 0) {
  const out = new Map();
  if (typeof getTransportExpansionState !== 'function') return out;
  const half = Math.floor(METRO_SURFACE.platformTiles / 2);
  const spread = METRO_SURFACE.islandSpreadTiles;
  (getTransportExpansionState()?.metro?.stations || []).filter((s) => s.island).forEach((st) => {
    const ns = st.axis === 'ns';
    const visAxis = ['n', 's'].includes(rotateDirection(ns ? 'n' : 'w', turn)) ? 'x' : 'y';
    for (let k = -half - spread; k <= half + spread; k++) {
      const [r, c] = ns ? [st.row + k, st.col] : [st.row, st.col + k];
      // the station's own five: drawn with it (syncMetroPlatforms), no deck here
      if (Math.abs(k) <= half) { out.set(`${r}:${c}`, ''); continue; }
      // the side of the tile the station lies on (in the map's frame), as drawn
      const lowSide = ns ? 'n' : 'w', highSide = ns ? 's' : 'e';
      const kind = `spread_${rotateDirection(k < 0 ? highSide : lowSide, turn)}`;
      out.set(`${r}:${c}`, `metro_island_${visAxis}_${kind}`);
    }
  });
  return out;
}

// A 高架站 strip's lights (metro-station-art.js `*_lit`): the station as lit, over the layer, by the
// buildings' light strength (updateMetroStationLights keeps it with the night as it changes).
function syncMetroStationLight(scene, id, host, key) {
  if (!ensureRailTexture(scene, key, 'metroPlatforms', () => syncMetroPlatforms(scene))) return;
  let lit = scene.metroPlatformSprites.get(id);
  if (!lit) {
    lit = scene.add.image(0, 0, key);
    addToRenderLayer(scene, lit, 'objectLayer');
    if (scene.worldMask) lit.setMask(scene.worldMask);
    // (the station as lit, over it as it darkens: not added, its own day colour)
    lit.__stationLight = true;
    lit.__nightNone = true;
    scene.metroPlatformSprites.set(id, lit);
  } else if (lit.texture.key !== key) lit.setTexture(key);
  lit.setOrigin(host.originX, host.originY).setScale(host.scaleX, host.scaleY).setPosition(host.x, host.y);
  lit.setDepth(host.depth + 0.001);
  updateMetroStationLight(scene, lit);
}

const METRO_STATION_LIT_ALPHA = 1;
function updateMetroStationLight(scene, lit) {
  const strength = Math.max(0, Math.min(1, Number(scene.buildingLightStrength) || 0));
  lit.setAlpha(strength * METRO_STATION_LIT_ALPHA);
  lit.setVisible(strength > 0.01);
}

// The stations' light pictures are loaded once their lights come on, not in the day.
function metroStationLightsWanted(scene) {
  return (Number(scene?.buildingLightStrength) || 0) > 0.01;
}

// Each frame (updateMetroSurfaceTrains): the stations' lights with the night.
function updateMetroStationLights(scene) {
  const strength = Number(scene.buildingLightStrength) || 0;
  if (scene.__metroStationLightStrength === strength) return;
  scene.__metroStationLightStrength = strength;
  // (dusk: the lights' pictures asked for, the stations drawn with them)
  const lit = metroStationLightsWanted(scene);
  if (lit !== Boolean(scene.__metroStationLitDrawn)) {
    scene.__metroStationLitDrawn = lit;
    if (lit) syncMetroPlatforms(scene);
  }
  scene.metroPlatformSprites?.forEach((s) => { if (s.__stationLight) updateMetroStationLight(scene, s); });
  // and the 地底站 entrances' (metro.js)
  scene.metroStationSprites?.forEach((s) => { if (s.__lit && typeof updateMetroEntranceLight === 'function') updateMetroEntranceLight(scene, s.__lit); });
}

// A station drawn from a render in strips (metro-station-art.js, metro-ground-station-art.js): its five
// tiles left to right as drawn, each with its strip of the picture - the line up-right is the picture
// as drawn ('x'), down-right its mirror ('y').
function metroStationArtStrips(station, artSet) {
  const tiles = surfaceStationTiles(station).map(([row, col]) => ({ row, col, at: isoToScreen(col + 0.5, row + 0.5) }));
  tiles.sort((a, b) => a.at.x - b.at.x);
  const art = artSet[tiles[0].at.y > tiles.at(-1).at.y ? 'x' : 'y'];
  return tiles.map((t, k) => ({ row: t.row, col: t.col, isoX: t.at.x, isoY: t.at.y + metroFrameShift(), piece: art[k] }));
}

// A 高架站's five tiles and the strip of its picture each takes (metro-station-art.js): left to right
// as drawn; the long way up-right is the picture as drawn ('x'), down-right its mirror ('y').
function metroElevatedStationStrips(station) {
  if (typeof METRO_ELEVATED_STATION_ART === 'undefined') return [];
  const tiles = surfaceStationTiles(station).map(([row, col]) => ({ row, col, at: isoToScreen(col + 0.5, row + 0.5) }));
  tiles.sort((a, b) => a.at.x - b.at.x);
  const art = METRO_ELEVATED_STATION_ART[tiles[0].at.y > tiles.at(-1).at.y ? 'x' : 'y'];
  return tiles.map((t, k) => ({ row: t.row, col: t.col, isoX: t.at.x, isoY: t.at.y + metroFrameShift(), piece: art[k] }));
}

// The 高架站 as the trains need them each frame: the tiles where a car is among a station's strips
// (its five and the spread tile each end), and the strips' screen x and island depth.
function metroIslandStripZones(scene, state) {
  const half = Math.floor(METRO_SURFACE.platformTiles / 2) + METRO_SURFACE.islandSpreadTiles;
  return state.stations.filter((st) => st.island).map((st) => {
    const strips = metroElevatedStationStrips(st);
    if (!strips.length) return null;
    const quarter = TILE_WIDTH / 4;
    return {
      st,
      ns: st.axis === 'ns',
      half,
      // (the five tiles' strips only: past them - the spread tiles, the viaduct on - a car is sorted
      // as on any viaduct, not against the island, or the decks in front of the station hide it)
      strips: strips.map((t) => {
        const cx = getTileFaceGeometry(t.row, t.col, scene.offsetX, scene.offsetY).center.x;
        return { x0: cx - quarter, x1: cx + quarter, isoY: t.isoY };
      }),
    };
  }).filter(Boolean);
}

// A car at a 高架站: its pieces, one for each strip it is drawn across - the crop (the texture's x)
// and the depth, just before the strip's island (the far track) or just after (the near); null
// when it is at none.
function metroIslandCarPieces(islands, car, sprite) {
  if (!islands.length || !(car.z > 0.05)) return null;
  const [col, row] = car.pos;
  const zone = islands.find(({ st, ns, half }) => (ns
    ? Math.abs(col - (st.col + 0.5)) <= 0.6 && row >= st.row - half && row <= st.row + half + 1
    : Math.abs(row - (st.row + 0.5)) <= 0.6 && col >= st.col - half && col <= st.col + half + 1));
  if (!zone) return null;
  const axisPoint = zone.ns ? isoToScreen(zone.st.col + 0.5, row) : isoToScreen(col, zone.st.row + 0.5);
  const far = isoToScreen(col, row).y < axisPoint.y;
  const left = sprite.x - sprite.displayOriginX * sprite.scaleX;
  const width = sprite.frame.realWidth;
  const carY = metroSortY(col, row);
  const out = [];
  const first = zone.strips[0], last = zone.strips[zone.strips.length - 1];
  [{ x0: -Infinity, x1: first.x0, outside: true }, ...zone.strips, { x0: last.x1, x1: Infinity, outside: true }].forEach((strip) => {
    const x0 = Math.max(0, (strip.x0 - left) / sprite.scaleX);
    const x1 = Math.min(width, (strip.x1 - left) / sprite.scaleX);
    if (x1 - x0 < 0.5) return;
    if (strip.outside) {
      out.push({ x0, x1, depth: sprite.depth });
      return;
    }
    // (cars sharing a strip: the nearer after, as anywhere - kept within the band that side of the
    // island, 0.3 to 0.7 off it)
    const order = Math.max(-1, Math.min(1, (carY - strip.isoY) / TILE_HEIGHT)) * 0.2;
    out.push({ x0, x1, depth: getWorldDepth('object', strip.isoY + TILE_HEIGHT * 1.1 + (far ? -0.5 : 0.5) + order) });
  });
  return out.length ? out : null;
}

// A car in upright slices, each sorted by where the car's middle line is at that slice (painter's
// order for a long thing: one middle for the whole car puts a car on the far track in front of the
// near track's when its middle is further along the line). Null where the car runs up the screen.
const METRO_CAR_SLICE_PX = 12;     // world px a slice
function metroSlicedCarPieces(car, sprite, bias) {
  const [col, row] = car.pos;
  const p0 = isoToScreen(col, row);
  const p1 = isoToScreen(col + car.heading[0], row + car.heading[1]);
  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  if (Math.abs(dx) < 0.2 * Math.abs(dy) || Math.abs(dx) < 1e-6) return null;
  const slope = dy / dx;
  const left = sprite.x - sprite.displayOriginX * sprite.scaleX;
  const width = sprite.frame.realWidth;
  const step = METRO_CAR_SLICE_PX / sprite.scaleX;
  const out = [];
  for (let x0 = 0; x0 < width - 0.5; x0 += step) {
    const x1 = Math.min(width, x0 + step);
    const cx = left + ((x0 + x1) / 2) * sprite.scaleX;
    // (two cars of a train lie on one line: where their ends overlap their slices sort level - the
    // nearer car's middle, a hair after, wins, as its end is the one in front (Norton: 底面相反))
    const y0 = p0.y + metroFrameShift();
    out.push({ x0, x1, depth: getWorldDepth('object', y0 + slope * (cx - sprite.x) + bias) + y0 * 1e-4 });
  }
  return out;
}

// Where two cars of a train overlap on screen, the nearer one in front (Norton, 2026-11-07: 鐵路還是有些
//位置會穿): a car's slices sort each by its own frame - the line anywhere, a 高架站's strips round the
// island - and where those frames meet at a joint (a station's end) the farther car could come out
// on top. Each of the farther car's slices over a nearer car's is set just under it - the nearer
// car's are already right against the station and the world. Cars are sorted in place.
function metroOrderCarJoints(sprites) {
  const pieces = (s) => (s.visible ? [s, ...(s.__pieces || []).filter((p) => p.visible)] : []);
  const span = (p) => {
    const left = p.x - p.displayOriginX * p.scaleX;
    const c = p.isCropped && p._crop ? p._crop : { x: 0, width: p.frame.realWidth };
    return [left + c.x * p.scaleX, left + (c.x + c.width) * p.scaleX];
  };
  for (let k = 0; k + 1 < sprites.length; k++) {
    const a = sprites[k], b = sprites[k + 1];
    if (!a.visible || !b.visible) continue;
    // (nearer: its wheels lower on the screen)
    const [near, far] = a.y >= b.y ? [a, b] : [b, a];
    const nearSpans = pieces(near).map((p) => [...span(p), p.depth]);
    pieces(far).forEach((p) => {
      const [x0, x1] = span(p);
      let cap = Infinity;
      nearSpans.forEach(([n0, n1, d]) => { if (Math.min(x1, n1) - Math.max(x0, n0) > 0.5) cap = Math.min(cap, d); });
      if (cap !== Infinity && p.depth >= cap) {
        p.setDepth(cap - 0.002);
        // (its light keeps over it - syncMetroCarLight sets it from the depth after this)
      }
    });
  }
}

// A car on a slope: its diagonal view sheared to the grade (metro-train-art.js: _up / _dn, its right
// end up or down as drawn; 1 a ramp's grade, 2 a hillside's), else the view as it is.
function metroSlopedCarView(car, view) {
  const axis = view.split('_')[0];
  if ((axis !== 'fall' && axis !== 'rise') || !car.climb) return view;
  const grade = Math.abs(car.climb) / (METRO_SURFACE.carTiles * 20);
  if (grade < 0.04) return view;
  const [col, row] = car.pos;
  const frontRight = isoToScreen(col + car.heading[0], row + car.heading[1]).x > isoToScreen(col, row).x;
  const rightUp = (car.climb > 0) === frontRight;
  return `${view}_${rightUp ? 'up' : 'dn'}${grade < 0.27 ? 1 : 2}`;
}

// A car turned a little off its diagonal (through a crossover, where an island's tracks spread): its
// view turned 8° (metro-train-art.js: _ys steeper and shorter on screen, _yf flatter and longer),
// from 4° off. Pure but for the art's names.
const METRO_CAR_YAW_FROM_DEG = 4;
function metroYawedCarView(car, view, turn = 0) {
  const axis = view.split('_')[0];
  if (axis !== 'fall' && axis !== 'rise') return view;
  let c = car.heading[0], r = car.heading[1];
  for (let k = 0; k < ((turn % 4) + 4) % 4; k++) { const nc = -r, nr = c; c = nc; r = nr; }
  const ang = Math.atan2(r, c) * 180 / Math.PI;
  const rel = ang - Math.round(ang / 45) * 45;
  if (Math.abs(rel) < METRO_CAR_YAW_FROM_DEG) return view;
  // (on the 2:1 grid a fall line turned toward +row goes steeper; a rise line, flatter)
  const steep = axis === 'fall' ? rel > 0 : rel < 0;
  return `${view}_${steep ? 'ys' : 'yf'}`;
}

// The portals, once a frame: each its four tiles (the portal first, then the trough up to the
// ground) and its headwall - the portal tile's edge towards the trough, in the map's frame: along
// rows (ns) at row `at`, or along columns at column `at` - the tunnel on the `inward` side.
function metroPortalPlanes(state) {
  const out = [];
  const P = typeof METRO_RAIL !== 'undefined' ? METRO_RAIL.portalTiles : 4;
  Object.entries(state.trackElev || {}).forEach(([key, code]) => {
    if (code[0] !== 'p' || code[1] !== String(P)) return;
    const [row, col] = key.split(':').map(Number);
    const down = code[2];
    const ns = down === 'n' || down === 's';
    const inward = down === 'n' || down === 'w' ? -1 : 1;
    // (the trough runs back the other way)
    const tiles = Array.from({ length: P }, (_, k) => (ns ? [row - inward * k, col] : [row, col - inward * k]));
    // (the headwall at the portal tile's far edge, the way the trough goes down)
    out.push({ ns, inward, row, col, tiles, at: ns ? (inward < 0 ? row : row + 1) : (inward < 0 ? col : col + 1) });
  });
  return out;
}

// A car below the ground, out of the 地底 view: 'hidden' in the tunnel; on a portal, its pieces -
// a tile's strip each (texture x0 to x1; the end strips take all beyond), sorted just before that
// tile's front, and only what is out of the tunnel; or null (none of these).
function metroPortalCarPieces(scene, portals, state, car, sprite) {
  const [col, row] = car.pos;
  const half = METRO_SURFACE.carTiles / 2 + 0.6;
  const portal = portals.find((p) => (p.ns
    ? Math.abs(col - (p.col + 0.5)) < 0.6 && row > Math.min(p.at, p.at - p.inward * 4) - half && row < Math.max(p.at, p.at - p.inward * 4) + half
    : Math.abs(row - (p.row + 0.5)) < 0.6 && col > Math.min(p.at, p.at - p.inward * 4) - half && col < Math.max(p.at, p.at - p.inward * 4) + half));
  if (!portal) {
    const code = (state.trackElev || {})[`${Math.floor(row)}:${Math.floor(col)}`];
    return code === 'u' ? 'hidden' : null;
  }
  const left = sprite.x - sprite.displayOriginX * sprite.scaleX;
  const width = sprite.frame.realWidth;
  const tex = (x) => Math.max(0, Math.min(width, (x - left) / sprite.scaleX));
  // the headwall's line across the car (upright on its side), and which side of it is the tunnel
  const cut = portal.ns ? metroSurfaceScreenAt(scene, col, portal.at) : metroSurfaceScreenAt(scene, portal.at, row);
  const inside = portal.ns ? metroSurfaceScreenAt(scene, col, portal.at + portal.inward) : metroSurfaceScreenAt(scene, portal.at + portal.inward, row);
  const [o0, o1] = inside.x < cut.x ? [tex(cut.x), width] : [0, tex(cut.x)];
  // the trough's tiles, left to right as drawn (the portal's own is all tunnel)
  const strips = portal.tiles.map(([r, c]) => ({
    cx: getTileFaceGeometry(r, c, scene.offsetX, scene.offsetY).center.x, isoY: metroSortY(c + 0.5, r + 0.5),
  })).sort((a, b) => a.cx - b.cx);
  const quarter = TILE_WIDTH / 4;
  const carY = metroSortY(col, row);
  const out = [];
  strips.forEach((strip, k) => {
    const x0 = Math.max(o0, k === 0 ? 0 : tex(strip.cx - quarter));
    const x1 = Math.min(o1, k === strips.length - 1 ? width : tex(strip.cx + quarter));
    if (x1 - x0 < 0.5) return;
    const order = Math.max(-1, Math.min(1, (carY - strip.isoY) / TILE_HEIGHT)) * 0.2;
    out.push({ x0, x1, depth: getWorldDepth('object', strip.isoY + TILE_HEIGHT * 0.6 - 0.5 + order) });
  });
  return out.length ? out : 'hidden';
}

// The hill tunnels' mouths, once a frame (OpenTTD's tunnels): each its portal at the mouth tile's edge
// into the hill - along rows (ns) at row `at` or along columns at column `at`, the hill on the
// `inward` side; `back` if seen from behind (out n or w as drawn: the hill in front of its cutting).
function metroHillPlanes(state) {
  const out = [];
  const turn = typeof mapRotation === 'number' ? mapRotation : 0;
  Object.entries(state.trackElev || {}).forEach(([key, code]) => {
    if (code[0] !== 'T') return;
    const [row, col] = key.split(':').map(Number);
    const into = { n: 's', s: 'n', e: 'w', w: 'e' }[code[2]];
    const ns = into === 'n' || into === 's';
    const drawn = typeof rotateDirection === 'function' ? rotateDirection(code[2], turn) : code[2];
    out.push({
      ns, row, col, into, level: Number(code[1]),
      at: into === 'n' ? row : into === 's' ? row + 1 : into === 'w' ? col : col + 1,
      inward: into === 'n' || into === 'w' ? -1 : 1,
      back: drawn === 'n' || drawn === 'w',
    });
  });
  return out;
}

// A mouth seen from behind: on screen, the ground in front of its cutting - the near bank down the
// mouth tile (its hillside, up to the slot's edge) and the hilltop past the portal - as a polygon
// (prepare-metro-viaduct-assets.py hill_back_mouth: the slot 5.3 m either side of the line).
const METRO_HILL_SLOT_HALF_TILES = 5.3 / 20;
function metroHillBackOccluder(scene, plane) {
  const lvl = METRO_RAIL.hillLevelMetres;
  const zPx = METRO_SURFACE.zPxPerMetre * (TILE_WIDTH / 512);
  // (u along from the mouth's outer edge, a tile to the portal; v across from the line, tiles)
  const map = (u, v) => {
    const { row, col, into } = plane;
    if (into === 's') return [col + 0.5 + v, row + u];
    if (into === 'n') return [col + 0.5 + v, row + 1 - u];
    if (into === 'e') return [col + u, row + 0.5 + v];
    return [col + 1 - u, row + 0.5 + v];
  };
  const P = (u, v) => {
    const [c, r] = map(u, v);
    const at = metroSurfaceScreenAt(scene, c, r);
    return { x: at.x, y: at.y - (plane.level * lvl + lvl * Math.min(1, u)) * zPx };
  };
  // the near side, as drawn
  const near = isoToScreen(...map(0.5, 0.4)).y > isoToScreen(...map(0.5, -0.4)).y ? 1 : -1;
  const o = METRO_HILL_SLOT_HALF_TILES * near;
  return [P(0, o), P(1, o), P(1, -0.5 * near), P(2.5, -0.5 * near), P(2.5, 0.5 * near), P(1, 0.5 * near), P(0, 0.5 * near)];
}

// The top of a polygon at screen x (the least y of its edges there), or null.
function metroPolygonTopAt(poly, x) {
  let top = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((x < a.x && x < b.x) || (x > a.x && x > b.x) || a.x === b.x) continue;
    const y = a.y + (b.y - a.y) * ((x - a.x) / (b.x - a.x));
    if (top == null || y < top) top = y;
  }
  return top;
}

const METRO_HILL_STRIP_PX = 24;   // texture px a strip of a car going in under a hill in front

// A car at a hill: 'hidden' inside it, the part of its picture (texture x0 to x1) still out as it
// crosses a hillside's portal - from behind, in strips, each cut (y1) where the hill in front of the
// cutting hides the rest - or null (nowhere near one). (In the 地底 view: truthy when in or at.)
function metroHillCarCut(scene, planes, state, car, sprite) {
  const [col, row] = car.pos;
  const half = METRO_SURFACE.carTiles / 2 + 0.05;
  // (from behind, the near bank hides a car all down the mouth tile)
  const plane = planes.find((p) => {
    const d = p.ns ? row - p.at : col - p.at;
    const reach = p.back && d * p.inward < 0 ? half + 1 : half;
    return p.ns ? Math.abs(col - (p.col + 0.5)) < 0.6 && Math.abs(d) < reach : Math.abs(row - (p.row + 0.5)) < 0.6 && Math.abs(d) < reach;
  });
  if (!plane) return ((state.trackElev || {})[`${Math.floor(row)}:${Math.floor(col)}`] || '')[0] === 't' ? 'hidden' : null;
  const cut = plane.ns ? metroSurfaceScreenAt(scene, col, plane.at) : metroSurfaceScreenAt(scene, plane.at, row);
  const inside = plane.ns ? metroSurfaceScreenAt(scene, col, plane.at + plane.inward) : metroSurfaceScreenAt(scene, plane.at + plane.inward, row);
  const left = sprite.x - sprite.displayOriginX * sprite.scaleX;
  const width = sprite.frame.realWidth;
  const tx = Math.max(0, Math.min(width, (cut.x - left) / sprite.scaleX));
  const r = inside.x < cut.x ? { x0: tx, x1: width } : { x0: 0, x1: tx };
  if (r.x1 - r.x0 < 0.5) return 'hidden';
  if (!plane.back) return r;
  const poly = metroHillBackOccluder(scene, plane);
  const topY = sprite.y - sprite.displayOriginY * sprite.scaleY;
  const height = sprite.frame.realHeight;
  const out = [];
  for (let x0 = r.x0; x0 < r.x1 - 0.5; x0 += METRO_HILL_STRIP_PX) {
    const x1 = Math.min(r.x1, x0 + METRO_HILL_STRIP_PX);
    // (the strip's higher end of the ground in front: none of it shows below)
    const ys = [x0, x1].map((tx) => metroPolygonTopAt(poly, left + tx * sprite.scaleX)).filter((y) => y != null);
    const y1 = ys.length ? Math.max(0, Math.min(height, (Math.min(...ys) - topY) / sprite.scaleY)) : height;
    const last = out[out.length - 1];
    if (last && last.y1 === y1 && last.x1 === x0) last.x1 = x1;
    else out.push({ x0, x1, y1 });
  }
  const shown = out.filter((p) => p.y1 > 0.5);
  return shown.length ? shown : 'hidden';
}

// A 高架站 strip's island layer, sorted in the buildings' frame (isoToScreen y, no scene offset).
function metroIslandStripDepth(isoY) {
  return getWorldDepth('object', isoY + TILE_HEIGHT * 1.1);
}

// How far down a tunnel is drawn, in screen px at zoom 1.
function metroTunnelDropPx() {
  return (typeof METRO_RAIL !== 'undefined' ? METRO_RAIL.tunnelMetres : 10) * METRO_SURFACE.zPxPerMetre * (TILE_WIDTH / 512);
}

// How far up a viaduct's deck is drawn, in screen px at zoom 1.
function metroDeckLiftPx() {
  return (typeof METRO_RAIL !== 'undefined' ? METRO_RAIL.deckMetres : 8) * METRO_SURFACE.zPxPerMetre * (TILE_WIDTH / 512);
}

// A tile's place as drawn (isoToScreen's turned grid): [row, col].
function metroVizOf(row, col) {
  if (mapRotation === 1) return [col, MAP_HEIGHT - 1 - row];
  if (mapRotation === 2) return [MAP_HEIGHT - 1 - row, MAP_WIDTH - 1 - col];
  if (mapRotation === 3) return [MAP_WIDTH - 1 - col, row];
  return [row, col];
}

// A point in (col, row) on screen: the tile's face, then across it (isometric is linear).
function metroSurfaceScreenAt(scene, col, row) {
  const ri = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(row)));
  const ci = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(col)));
  // (on the flat: a hill's tile's face is raised, and a car's height is from the flat - metres up)
  const f = typeof metroFlatTileCentre === 'function' ? metroFlatTileCentre(scene, ri, ci) : getTileFaceGeometry(ri, ci, scene.offsetX, scene.offsetY).center;
  const p0 = isoToScreen(ci + 0.5, ri + 0.5), p1 = isoToScreen(col, row);
  return { x: f.x + (p1.x - p0.x), y: f.y + (p1.y - p0.y) };
}

// The surface trains, each frame (main.js update): where the clock has each, car by car.
function updateMetroSurfaceTrains(scene) {
  if (!scene?.add || typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.metro) return;
  if (typeof refreshMetroUndergroundView === 'function') refreshMetroUndergroundView(scene);
  if (!scene.metroTrainSprites) scene.metroTrainSprites = new Map();
  if (scene.metroPlatformSprites || scene.metroStationSprites) updateMetroStationLights(scene);
  const state = getMetroState();
  const surfaceLines = state.lines.filter((l) => l.surface && l.status === 'active');
  // the termini's crossovers follow the lines: drawn again when a line or the track changes
  const signature = `${state.lines.filter((l) => l.surface).map((l) => `${l.id}:${l.stationIds.join(',')}`).join('|')}#${metroTrackRevisionKey()}#${mapRotation}`;
  if (scene.__metroSurfaceSignature !== signature) {
    scene.__metroSurfaceSignature = signature;
    syncMetroPlatforms(scene);
    if (typeof liftMetroDecksOverFarBuildings === 'function') liftMetroDecksOverFarBuildings(scene);
  }
  // (the decks over the buildings behind them, again as the buildings change: once a second)
  const nowMs = Date.now();
  if (typeof liftMetroDecksOverFarBuildings === 'function' && !(nowMs - (scene.__metroDeckLiftAt || 0) < 1000)) {
    scene.__metroDeckLiftAt = nowMs;
    // (a road laid or taken up under a deck: its piers again - none where a road crosses)
    if (typeof roadTileCount !== 'undefined' && scene.__metroRoadCount !== roadTileCount) {
      const first = scene.__metroRoadCount === undefined;
      scene.__metroRoadCount = roadTileCount;
      if (!first && typeof syncMetroTracks === 'function') syncMetroTracks(scene);
    }
    liftMetroDecksOverFarBuildings(scene, false);
  }
  const seen = new Set();
  if (surfaceLines.length && typeof METRO_TRAIN_ART !== 'undefined'
    && Object.values(METRO_TRAIN_ART).some((a) => !scene.textures.exists(a.key))) {
    loadMetroSurfaceTextures(scene);
  } else if (surfaceLines.length) {
    const sky = typeof getTyphoonShelterFleetClock === 'function' ? getTyphoonShelterFleetClock() : 0;
    const running = isMetroRunning(sky);
    const turn = typeof mapRotation === 'number' ? mapRotation : 0;
    // the sky minutes since the last frame: how long a waiting train has waited
    const last = scene.__metroSurfaceLastSky;
    scene.__metroSurfaceLastSky = sky;
    const dt = last == null ? 0 : Math.max(0, Math.min(5, sky - last));
    const half = surfaceHalfTrainTiles();
    const placeOf = (line, schedule, geom, v, index) => {
      const p = metroTrainPointAt(schedule, sky, v.phase);
      if (!p?.leg) return null;
      const from = geom.stationAt[p.leg.fromIndex];
      // (a 環狀綫's last hop runs on round to its first station, at the end of its loop)
      const to = geom.circular && p.leg.toIndex === 0 && p.leg.fromIndex > 0 ? geom.length : geom.stationAt[p.leg.toIndex];
      const dir = Math.sign(to - from) || 1;
      // at a terminus, the platform it came in by (a 環狀綫 has none: it keeps left)
      const picks = surfaceTerminusPicks(geom);
      return { x: surfaceWrap(geom, from + (to - from) * (p.k || 0)), dir, picks };
    };
    const trains = [];
    if (running) {
      surfaceLines.forEach((line) => {
        const schedule = getMetroLineSchedule(line, state);
        const geom = getSurfaceLineGeometry(line, state);
        if (!schedule || !geom) return;
        getMetroLineTrains(line, state).forEach((v, index) => {
          const at = placeOf(line, schedule, geom, v, index);
          if (at) trains.push({ id: v.id, v, line, schedule, geom, index, ...at });
        });
      });
    }
    // keeping trains apart: each train's track taken up and the aheadTiles ahead of it (coming in to
    // a terminus, the way on to its stop: surfaceAheadSpan)
    trains.forEach((t) => {
      const side = (d) => surfaceTrackSide(t.geom, d, t.dir, t.picks);
      // (a line off the map runs on track imagined out there: its geometry carries it)
      const bits = t.geom.bits || state.tracks;
      t.occupied = surfaceSegmentKeys(t.geom, t.x - half, t.x + half, t.dir, bits, side);
      const [from, to] = surfaceAheadSpan(t.geom, t.x, t.dir, half);
      t.ahead = surfaceSegmentKeys(t.geom, from, to, t.dir, bits, side);
    });
    trains.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
    const waiting = resolveSurfaceBlocking(trains);
    trains.forEach((t) => {
      if (!waiting.has(t.id) || !(dt > 0)) return;
      // held where it is: set back in its timetable by the time it waited (its calls and fares follow)
      t.v.phase = (((t.v.phase - dt / t.schedule.cycle) % 1) + 1) % 1;
      Object.assign(t, placeOf(t.line, t.schedule, t.geom, t.v, t.index) || {});
    });
    const islands = metroIslandStripZones(scene, state);
    const portals = metroPortalPlanes(state);
    const hillPlanes = metroHillPlanes(state);
    const underView = typeof isMetroUndergroundView === 'function' && isMetroUndergroundView();
    trains.forEach(({ v, line, geom, x, dir, picks }) => {
      let sprites = scene.metroTrainSprites.get(v.id);
      if (!sprites) {
        sprites = Array.from({ length: METRO_SURFACE.cars }, () => {
          const s = scene.add.image(0, 0, METRO_TRAIN_ART.fall_mid.key);
          addToRenderLayer(scene, s, 'objectLayer');
          if (scene.worldMask) s.setMask(scene.worldMask);
          if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, s);
          return s;
        });
        scene.metroTrainSprites.set(v.id, sprites);
      }
      seen.add(v.id);
      surfaceTrainCars(geom, x, dir, picks).forEach((car, i) => {
        // (the train's design: metroTrainDesignArtFor's pictures, else the M-Train's)
        const view = surfaceCarView(car.heading[0], car.heading[1], car.role, turn);
        // (on a slope its sheared view; else, turned a little off the line, its turned one)
        const sloped = metroSlopedCarView(car, view);
        const shown = sloped !== view ? sloped : metroYawedCarView(car, view, turn);
        const art = metroTrainCarArt(scene, v.design, shown, view);
        const sprite = sprites[i];
        sprite.__art = art;
        sprite.__role = car.role;
        if (sprite.texture.key !== art.key) sprite.setTexture(art.key);
        const anchor = metroCarTextureAnchor(art, scene.textures.get(art.key).getSourceImage());
        sprite.setOrigin(anchor.originX, anchor.originY);
        sprite.__artScale = anchor.scaleMultiplier || 1;
        sprite.setScale((TILE_WIDTH / 512) * anchor.scaleMultiplier * METRO_SURFACE.carDrawScale);
        const at = metroSurfaceScreenAt(scene, car.pos[0], car.pos[1]);
        // up on a viaduct or a ramp: drawn that much higher, and after the deck it runs on (and the
        // next tile's, which its front reaches)
        const lift = (car.z || 0) * METRO_SURFACE.zPxPerMetre * (TILE_WIDTH / 512);
        sprite.setPosition(at.x, at.y - lift);
        // sorted among the buildings and the viaduct in their frame (isoToScreen, no scene offset)
        const isoY = metroSortY(car.pos[0], car.pos[1]);
        sprite.setDepth(getWorldDepth('object', isoY + (car.z > 0.05 ? TILE_HEIGHT * 1.1 : 0)));
        // (a line off the map: fading out as it reaches the edge, out of sight past it)
        const fade = line.offMap ? surfaceEdgeFade(car.pos, MAP_WIDTH, MAP_HEIGHT) : 1;
        sprite.__fade = fade;
        if (fade <= 0.02) {
          sprite.setVisible(false);
          (sprite.__pieces || []).forEach((p) => p.setVisible(false));
          return;
        }
        sprite.setAlpha(fade);
        sprite.setVisible(true);
        // below the ground: in the 地底 view over the dimmed world; else out of sight in the tunnel,
        // cut at the portal's headwall going in or coming out
        // below the ground: in the 地底 view over the dimmed world; else on a portal in pieces, a tile's
        // strip each, sorted before that tile's front (the trough's near side) and cut at the
        // headwall going in or out, and out of sight in the tunnel. Up at a 高架站: in pieces, a strip
        // of the station's each, before (far track) or after (near) the strip's island. (A car is
        // longer than a tile, and these are sorted tile by tile.)
        let pieces;
        if (car.z < -0.05 && underView) {
          pieces = null;
          sprite.setDepth(getWorldDepth('effect', METRO_UNDER_DEPTH + 2 + isoY * 0.001));
        } else if (car.z < -0.05) {
          pieces = metroPortalCarPieces(scene, portals, state, car, sprite);
          if (pieces === 'hidden') {
            sprite.setVisible(false);
            (sprite.__pieces || []).forEach((p) => p.setVisible(false));
            return;
          }
        } else {
          // (through a hill: as in a tunnel - cut at the hillside's portal, out of sight inside, and
          // in the 地底 view over the dimmed world)
          const hill = metroHillCarCut(scene, hillPlanes, state, car, sprite);
          if (hill && underView) {
            pieces = null;
            sprite.setDepth(getWorldDepth('effect', METRO_UNDER_DEPTH + 2 + isoY * 0.001));
          } else if (hill === 'hidden') {
            sprite.setVisible(false);
            (sprite.__pieces || []).forEach((p) => p.setVisible(false));
            return;
          } else {
            pieces = hill ? [].concat(hill).map((piece) => ({ ...piece, depth: sprite.depth })) : metroIslandCarPieces(islands, car, sprite);
            // (anywhere else, in upright slices each sorted where it is - a car on the near track in
            // front of one beside it on the far, wherever along the line their middles are)
            if (!pieces) pieces = metroSlicedCarPieces(car, sprite, car.z > 0.05 ? TILE_HEIGHT * 1.1 : 0);
          }
        }
        // on the ground under a 天橋 / 懸索橋's deck or the 輕鐵's viaduct: under it (road-flyovers.js,
        // metro-surface.js metroDeckDepthOver)
        const roadDeck = Math.abs(car.z || 0) <= 0.05 && typeof metroDeckDepthOver === 'function'
          ? metroDeckDepthOver(scene, sprite.x, sprite.y) : null;
        if (roadDeck != null) {
          if (sprite.depth > roadDeck - 0.2) sprite.setDepth(roadDeck - 0.2);
          if (pieces) pieces = pieces.map((piece) => (piece.depth > roadDeck - 0.2 ? { ...piece, depth: roadDeck - 0.2 } : piece));
        }
        const extra = sprite.__pieces || (sprite.__pieces = []);
        if (!pieces) {
          if (sprite.isCropped) sprite.setCrop();
          extra.forEach((p) => p.setVisible(false));
          return;
        }
        while (extra.length < pieces.length - 1) {
          const p = scene.add.image(0, 0, art.key);
          addToRenderLayer(scene, p, 'objectLayer');
          if (scene.worldMask) p.setMask(scene.worldMask);
          if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, p);
          extra.push(p);
        }
        pieces.forEach((piece, k) => {
          const p = k === 0 ? sprite : extra[k - 1];
          if (k > 0) {
            if (p.texture.key !== art.key) p.setTexture(art.key);
            p.setOrigin(sprite.originX, sprite.originY).setScale(sprite.scaleX).setPosition(sprite.x, sprite.y);
            p.setAlpha(fade);
            p.__fade = fade;
            p.setVisible(true);
          }
          p.setCrop(piece.x0, 0, piece.x1 - piece.x0, piece.y1 ?? p.frame.realHeight);
          p.setDepth(piece.depth);
        });
        extra.slice(pieces.length - 1).forEach((p) => p.setVisible(false));
      });
      metroOrderCarJoints(sprites);
    });
  }
  scene.metroTrainSprites.forEach((sprites, id) => {
    if (seen.has(id)) return;
    sprites.forEach((s) => { (s.__pieces || []).forEach((p) => { p.__lit?.destroy(); p.destroy(); }); s.__lit?.destroy(); (s.__lamps || []).forEach((l) => l.destroy()); s.destroy(); });
    scene.metroTrainSprites.delete(id);
  });
  // the saloons lit at night: each car, and each slice it is drawn in, its light over it
  const strength = typeof getRuntimeTrafficLightStrength === 'function' ? getRuntimeTrafficLightStrength(scene) : 0;
  scene.metroTrainSprites.forEach((sprites) => sprites.forEach((s) => {
    syncMetroCarLight(scene, s, strength);
    (s.__pieces || []).forEach((p) => syncMetroCarLight(scene, p, strength));
    syncMetroCarLamps(scene, s, strength);
  }));
}

// 地鐵車款 (Norton 2026-12-25): a design's pictures by view name - the M-Train's and the 黃頭's
// (k_<view>) in metro-train-art.js, loaded with the first surface line; the 機場快綫's
// (metro-train-art-ael.js, rendered in Blender) and the rest (metro-train-art-hybrid.js, from Norton's
// sheets) in their own files.
const metroTrainDesignArtMaps = new Map();
function metroTrainDesignArtFor(designId) {
  if (metroTrainDesignArtMaps.has(designId)) return metroTrainDesignArtMaps.get(designId);
  let map = null;
  if (typeof METRO_TRAIN_ART !== 'undefined' && (designId === 'm' || designId === 'k')) {
    map = {};
    Object.entries(METRO_TRAIN_ART).forEach(([name, art]) => {
      const k = name.startsWith('k_');
      if (k === (designId === 'k')) map[k ? name.slice(2) : name] = art;
    });
  } else if (designId === 'ael') {
    map = typeof METRO_AEL_TRAIN_ART !== 'undefined' ? METRO_AEL_TRAIN_ART : null;
  } else if (typeof METRO_HYBRID_TRAIN_ART !== 'undefined') {
    map = METRO_HYBRID_TRAIN_ART[designId] || null;
  }
  metroTrainDesignArtMaps.set(designId, map);
  return map;
}

// A car's picture for its train's design. The M-Train's and the 黃頭's are in when any surface line
// runs; another design's are loaded only once a train of it runs - its twelve straight views together
// (a train coming round shows them all), the sloped and turned ones as they are wanted. A picture not
// in yet: its straight view, or until that is in the M-Train's.
function metroTrainCarArt(scene, designId, shown, view) {
  const id = designId || 'm';
  const map = metroTrainDesignArtFor(id);
  if (map && (id === 'm' || id === 'k')) {
    const art = map[shown] || map[view];
    if (art) return art;
  } else if (map && typeof ensureRailTexture === 'function') {
    const asked = scene.__metroDesignsAsked || (scene.__metroDesignsAsked = new Set());
    if (!asked.has(id)) {
      asked.add(id);
      Object.entries(map).forEach(([name, art]) => {
        if (!/_(?:up|dn)\d$|_y[sf]$/.test(name)) ensureRailTexture(scene, art.key);
      });
    }
    for (const name of shown === view ? [view] : [shown, view]) {
      const art = map[name];
      if (art && ensureRailTexture(scene, art.key)) return art;
    }
  }
  return METRO_TRAIN_ART[shown] || METRO_TRAIN_ART[view];
}

// The cab's lamps at night, as the buses' (traffic-visuals.js): the leading car's headlamps, the
// trailing car's tail lamps, each a glow over the lamp the picture shows (metro-train-art.js `lamps`) -
// where that part of the car is drawn (not in a tunnel or behind a hillside), after it.
const METRO_LAMP_SCALE = 0.55;
function syncMetroCarLamps(scene, car, strength) {
  const art = car.__art;
  const lit = strength > 0.01 && car.__role !== 'mid' && art?.lamps?.length
    && typeof ensureTrafficLightTextures === 'function' && ensureTrafficLightTextures(scene);
  const lamps = car.__lamps || [];
  if (!lit) { lamps.forEach((l) => l.setVisible(false)); return; }
  const head = car.__role === 'lead';
  const key = head ? TRAFFIC_LIGHT_CONFIG.headlightTextureKey : TRAFFIC_LIGHT_CONFIG.taillightTextureKey;
  const parts = [car, ...(car.__pieces || [])].filter((p) => p.visible);
  // (the lamps are pixels of the source picture; the texture drawn may be the release's resized,
  // trimmed copy - taken into its pixels about the anchor, as getPropTextureAnchor places it)
  const k = car.__artScale || 1;
  art.lamps.forEach(([ax, ay], i) => {
    const lx = car.displayOriginX + (ax - art.anchor[0]) / k;
    const ly = car.displayOriginY + (ay - art.anchor[1]) / k;
    let lamp = lamps[i];
    if (!lamp) {
      lamp = scene.add.image(0, 0, key);
      addToRenderLayer(scene, lamp, 'objectLayer');
      if (scene.worldMask) lamp.setMask(scene.worldMask);
      lamp.setBlendMode?.(typeof Phaser !== 'undefined' ? Phaser.BlendModes.ADD : 'ADD');
      lamps[i] = lamp;
    } else if (lamp.texture.key !== key) lamp.setTexture(key);
    // (the part of the car drawn over the lamp's pixel: its order; none, and the lamp is hidden)
    const over = parts.find((p) => !p.isCropped || !p._crop
      || (lx >= p._crop.x && lx < p._crop.x + p._crop.width && ly >= p._crop.y && ly < p._crop.y + p._crop.height));
    if (!over) { lamp.setVisible(false); return; }
    lamp.setPosition(car.x + (lx - car.displayOriginX) * car.scaleX, car.y + (ly - car.displayOriginY) * car.scaleY);
    lamp.setScale(METRO_LAMP_SCALE * (TILE_WIDTH / 100) * METRO_SURFACE.carDrawScale);
    lamp.setDepth(over.depth + 0.02);
    lamp.setAlpha((head ? strength * 0.92 : strength) * (car.__fade ?? 1));
    lamp.setVisible(true);
  });
  lamps.slice(art.lamps.length).forEach((l) => l.setVisible(false));
  car.__lamps = lamps;
}

// How a car picture's source pixels land in its loaded texture (the release's staged copy, or the
// picture itself): by texture key, through metro-train-art.js's paths.
// A car picture's anchor in its loaded texture (getPropTextureAnchor), kept by picture and size: every
// car asked for it every frame.
const metroCarTextureAnchors = new Map();
function metroCarTextureAnchor(art, src) {
  const held = metroCarTextureAnchors.get(art.key);
  if (held && held.width === src.width && held.height === src.height) return held.anchor;
  const anchor = typeof getPropTextureAnchor === 'function'
    ? getPropTextureAnchor(art.path, art.anchor[0], art.anchor[1], src)
    : { originX: art.anchor[0] / src.width, originY: art.anchor[1] / src.height, scaleMultiplier: 1 };
  metroCarTextureAnchors.set(art.key, { width: src.width, height: src.height, anchor });
  return anchor;
}

let metroCarTexturePaths = null;
// (kept by texture and its size: asked twice a car every frame, and the manifest's path read each time
// was a good part of a busy network's frame)
const metroCarTextureMappings = new Map();
function metroCarTextureMapping(scene, key) {
  if (!metroCarTexturePaths) {
    metroCarTexturePaths = {};
    [typeof METRO_TRAIN_ART !== 'undefined' ? METRO_TRAIN_ART : {},
      typeof METRO_AEL_TRAIN_ART !== 'undefined' ? METRO_AEL_TRAIN_ART : {},
      ...(typeof METRO_HYBRID_TRAIN_ART !== 'undefined' ? Object.values(METRO_HYBRID_TRAIN_ART) : [])].flatMap(Object.values).forEach((art) => {
      if (art?.key && art.path) metroCarTexturePaths[art.key] = art.path;
      if (art?.lit?.key && art.lit.path) metroCarTexturePaths[art.lit.key] = art.lit.path;
    });
  }
  const path = metroCarTexturePaths[key];
  const src = scene.textures.get(key)?.getSourceImage?.();
  if (!path || !src || typeof getModelTexturePixelMapping !== 'function') return { resize: 1, offsetX: 0, offsetY: 0 };
  const held = metroCarTextureMappings.get(key);
  if (held && held.width === src.width && held.height === src.height) return held.mapping;
  const mapping = getModelTexturePixelMapping(path, src);
  metroCarTextureMappings.set(key, { width: src.width, height: src.height, mapping });
  return mapping;
}

// A car's (or a slice of one's) light (metro-train-art.js `lit`: its windows): the same picture,
// place, crop and order, a hair after it, added (as the buses' deck tubes), by the lamps' strength.
function syncMetroCarLight(scene, host, strength) {
  const key = `${host.texture?.key}_lit`;
  const on = host.visible && strength > 0.01 && ensureRailTexture(scene, key);
  let lit = host.__lit;
  if (!on) {
    if (lit) lit.setVisible(false);
    return;
  }
  if (!lit) {
    lit = scene.add.image(0, 0, key);
    addToRenderLayer(scene, lit, 'objectLayer');
    if (scene.worldMask) lit.setMask(scene.worldMask);
    lit.setBlendMode?.(typeof Phaser !== 'undefined' ? Phaser.BlendModes.ADD : 'ADD');
    host.__lit = lit;
  } else if (lit.texture.key !== key) lit.setTexture(key);
  // (the release stages each picture on its own - the light trimmed tighter than its car - so a
  // pixel of the car's texture is taken into the light's: l = h * a + b, both through the source)
  const hm = metroCarTextureMapping(scene, host.texture.key);
  const lm = metroCarTextureMapping(scene, key);
  const a = lm.resize / hm.resize;
  const bx = lm.offsetX - hm.offsetX * a;
  const by = lm.offsetY - hm.offsetY * a;
  lit.setOrigin((host.displayOriginX * a + bx) / lit.width, (host.displayOriginY * a + by) / lit.height)
    .setScale(host.scaleX / a, host.scaleY / a).setPosition(host.x, host.y);
  if (host.isCropped && host._crop) {
    const c = host._crop;
    lit.setCrop(c.x * a + bx, c.y * a + by, c.width * a, c.height * a);
  } else if (lit.isCropped) lit.setCrop();
  lit.setDepth(host.depth + 0.001);
  lit.setAlpha(Math.min(1, strength) * 0.9 * (host.__fade ?? 1));
  lit.setVisible(true);
}

function clearMetroSurfaceSprites(scene) {
  scene?.metroPlatformSprites?.forEach((s) => s.destroy());
  scene?.metroTrainSprites?.forEach((sprites) => sprites.forEach((s) => { (s.__pieces || []).forEach((p) => { p.__lit?.destroy(); p.destroy(); }); s.__lit?.destroy(); (s.__lamps || []).forEach((l) => l.destroy()); s.destroy(); }));
  if (scene) { scene.metroPlatformSprites = new Map(); scene.metroTrainSprites = new Map(); }
}
