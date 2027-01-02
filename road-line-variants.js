// Which of the road's pictures (road-pieces.js) a tile wears: its shape is getTileKey's; this says which variant of it -
// a bus stop's box, the stop line and arrow before a junction, parking bays, which half of a wide road, ...
//
// PURE PER-TILE, NOT A WHOLE-MAP CACHE
// Road tiles are the densest thing on the map, and one tile's answer can depend on tiles far along the road (a run's
// crossings) or CARRIAGEWAY_MAX_BAND_WIDTH across it: a cache would have to be let go over an area easy to get wrong. So
// this is a plain function of (row, col), worked out afresh whenever a tile's picture is (main.js refreshTileSprite), and
// what must be refreshed with it is refreshRoadLineRunsLeaving's business.
//
// THE RULES (Norton 2027-01-02, "OK 全部按建議"; the markings' own in docs/road-tiles.md)
//   junctions    the sides where the junction goes on into the next tile are one yellow box ('open_<sides>'); a T whose
//                side street only leads to a dead end or a port's gate gives way, and has no lights ('giveWay')
//   corners      a stop line at an end that meets a junction with lights
//   straights    1. a bus stop's box, over everything else
//                2. one way of a wide road: the arrows before a junction, lights for people to cross every
//                   ROAD_LINE_CROSSING_SPACING tiles of a long stretch, else the lane line
//                3. a two-way road: the stop line and arrow before lights (either end, or both on a tile between two), or
//                   the give-way triangle at the end of a side street
//                4. a zebra crossing beside a tram stop, and every 4th tile of a run, 3 clear either side
//                5. parking bays along quiet homes
//                6. the centre line: two tiles that take turns, one in six mended
// Directions are worked out on the map and turned to the screen's (rotation) at the end.

const ROAD_LINE_MIDBLOCK_CLEARANCE = 3; // tiles required plain on each side for a zebra crossing
const ROAD_LINE_ZEBRA_SPACING = ROAD_LINE_MIDBLOCK_CLEARANCE + 1;
const ROAD_LINE_CROSSING_SPACING = 8;   // lights for people on a wide road: 160 m apart
const ROAD_LINE_MAX_RUN_SCAN = 512;     // safety bound; far larger than any map side
const ROAD_LINE_MAX_JUNCTION = 64;      // tiles of one junction block looked at
const ROAD_LINE_SIDE_STREET_SCAN = 40;  // how far a side street is followed to its end

const ROAD_LINE_DELTA = Object.freeze({
  n: Object.freeze({ row: -1, col: 0 }), e: Object.freeze({ row: 0, col: 1 }),
  s: Object.freeze({ row: 1, col: 0 }), w: Object.freeze({ row: 0, col: -1 }),
});
const ROAD_LINE_COMPASS = Object.freeze(['n', 'e', 's', 'w']);
const ROAD_LINE_BAND_TO = Object.freeze({ north: 'n', east: 'e', south: 's', west: 'w' });
const ROAD_LINE_ARMS = Object.freeze({
  road_cross: 'nesw', road_t_n: 'new', road_t_e: 'nes', road_t_s: 'esw', road_t_w: 'nsw',
  road_straight_v: 'ns', road_straight_h: 'ew',
  road_corner_ne: 'ne', road_corner_se: 'es', road_corner_sw: 'sw', road_corner_nw: 'nw',
  // (named by the way a slope goes down)
  road_hill_n: 'ns', road_hill_s: 'ns', road_hill_e: 'ew', road_hill_w: 'ew',
});
const roadLineOpposite = (to) => ROAD_LINE_COMPASS[(ROAD_LINE_COMPASS.indexOf(to) + 2) % 4];
const roadLineRightOf = (to) => ROAD_LINE_COMPASS[(ROAD_LINE_COMPASS.indexOf(to) + 1) % 4];
const roadLineLeftOf = (to) => ROAD_LINE_COMPASS[(ROAD_LINE_COMPASS.indexOf(to) + 3) % 4];
const roadLineTurned = (to, rotation) => ROAD_LINE_COMPASS[(ROAD_LINE_COMPASS.indexOf(to) + (((rotation || 0) % 4) + 4)) % 4];
// several sides turned together, in the order the pictures are named by
const roadLineSides = (sides, rotation) => { const on = [...sides].map((side) => roadLineTurned(side, rotation)); return ROAD_LINE_COMPASS.filter((side) => on.includes(side)).join(''); };

function isRoadLineRealJunctionKey(key) {
  return key === 'road_cross' || (typeof key === 'string' && key.startsWith('road_t_'));
}

// `corners` is an array of already rotation-resolved visual corners ('ur'|'ul'|'lr'|'ll') where this tile has a bus stop -
// see getBusStopVisualCorner, main.js. A vertical road's two possible stop corners are ur/ll (NE/SW); a horizontal road's
// are ul/lr (NW/SE) - same pairing BUS_STOP_ROAD_ORIENTATIONS uses, just already rotated by the caller.
function resolveRoadLineBusStopVariant(logicalKey, corners) {
  if (!Array.isArray(corners) || corners.length === 0) return null;
  const pairs = { road_straight_v: [['ur', 'busStopNE'], ['ll', 'busStopSW'], 'busStopBoth2'], road_straight_h: [['ul', 'busStopNW'], ['lr', 'busStopSE'], 'busStopBoth1'] }[logicalKey];
  if (!pairs) return null;
  const on = pairs.slice(0, 2).filter(([corner]) => corners.includes(corner));
  return on.length === 2 ? pairs[2] : on[0]?.[1] ?? null;
}
// the way the traffic heads (on screen) that a corner's stop serves
const ROAD_LINE_STOP_HEADING = Object.freeze({ ur: 'n', ll: 's', ul: 'w', lr: 'e' });

// Which indices of a `length`-tile plain straight run get a crossing: ROAD_LINE_MIDBLOCK_CLEARANCE tiles clear at each end,
// `spacing` apart, the slack split evenly between the two ends of the run.
function isRoadLineCrossingIndex(index, length, spacing = ROAD_LINE_ZEBRA_SPACING) {
  const span = length - 1 - 2 * ROAD_LINE_MIDBLOCK_CLEARANCE;
  if (span < 0) return false;
  const count = Math.floor(span / spacing) + 1;
  const offset = index - ROAD_LINE_MIDBLOCK_CLEARANCE - Math.floor((span - (count - 1) * spacing) / 2);
  return offset >= 0 && offset % spacing === 0 && offset / spacing < count;
}

// Counts consecutive plain tiles from (row, col) stepping by (deltaRow, deltaCol), not counting (row, col) itself.
function countRoadLinePlainRun(isPlainAt, row, col, deltaRow, deltaCol) {
  let count = 0;
  while (count < ROAD_LINE_MAX_RUN_SCAN && isPlainAt(row + deltaRow * (count + 1), col + deltaCol * (count + 1))) count++;
  return count;
}

// The sides roads leave a junction by, taking touching junction tiles as one (two wide roads crossing are a block of them).
function getRoadLineJunctionArms(row, col, keyAt) {
  const seen = new Set([`${row}:${col}`]), stack = [[row, col]], arms = new Set();
  while (stack.length && seen.size <= ROAD_LINE_MAX_JUNCTION) {
    const [r, c] = stack.pop();
    for (const arm of ROAD_LINE_ARMS[keyAt(r, c)] || '') {
      const nr = r + ROAD_LINE_DELTA[arm].row, nc = c + ROAD_LINE_DELTA[arm].col;
      if (!isRoadLineRealJunctionKey(keyAt(nr, nc))) { arms.add(arm); continue; }
      if (seen.has(`${nr}:${nc}`)) continue;
      seen.add(`${nr}:${nc}`);
      stack.push([nr, nc]);
    }
  }
  return arms;
}

// What traffic heading `to` may do at a junction with these arms: 'a'head, 'l'eft, 'r'ight, in that order.
function getRoadLineMoves(arms, to) {
  return (arms.has(to) ? 'a' : '') + (arms.has(roadLineLeftOf(to)) ? 'l' : '') + (arms.has(roadLineRightOf(to)) ? 'r' : '');
}

// A T that gives way (讓路): one tile, its side street leading nowhere but to a dead end or a gate off the road.
//   keyAt(r, c): the map's own road key there, or null off the road. bandAt: getRoadCarriagewayBand.
function isRoadGiveWayTee(row, col, keyAt, bandAt = () => null) {
  const key = keyAt(row, col);
  if (typeof key !== 'string' || !key.startsWith('road_t_')) return false;
  for (const arm of ROAD_LINE_ARMS[key]) if (isRoadLineRealJunctionKey(keyAt(row + ROAD_LINE_DELTA[arm].row, col + ROAD_LINE_DELTA[arm].col))) return false;
  let to = key.slice(7), r = row, c = col;
  for (let k = 0; k < ROAD_LINE_SIDE_STREET_SCAN; k++) {
    r += ROAD_LINE_DELTA[to].row; c += ROAD_LINE_DELTA[to].col;
    const next = keyAt(r, c);
    if (!next?.startsWith('road_')) return k === 0;   // a gate off the road (a port's: port-estate-city.js); further on, the edge of the map
    if (next.startsWith('road_end_')) return true;
    const from = roadLineOpposite(to), arms = ROAD_LINE_ARMS[next];
    if (!arms || isRoadLineRealJunctionKey(next) || !arms.includes(from) || bandAt(r, c)) return false;
    to = [...arms].find((arm) => arm !== from);
  }
  return false;
}

// The same of the map as it is.
function isRoadGiveWayTile(row, col, keyAt = getBaseTileKey) {
  return isRoadGiveWayTee(row, col, keyAt, typeof getRoadCarriagewayBand === 'function' ? getRoadCarriagewayBand : undefined);
}

const roadLineHash = (row, col) => { let h = Math.imul(row, 374761393) ^ Math.imul(col, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The single decision point.
//   - `roadKeyAt(row, col)` is the CURRENTLY RENDERED key (main.js getTileKey), which way the tile lies on screen;
//   - `baseRoadKeyAt(row, col)` the UNROTATED map-frame key (getBaseTileKey), which all the geometry is read from;
//   - `rotation` is mapRotation;
//   - `busStopVisualCornersAt(row, col)`: the tile's bus stop sides as rotation-resolved corners, or null;
//   - `carriagewayBandAt(row, col)`: getRoadCarriagewayBand (map frame), null on an ordinary road;
//   - `giveWayAt(row, col)`: a T without lights; `trackAt`: tram or light rail track on the tile;
//   - `parkingSidesAt(row, col)`: the kerbs (map frame, 'n'...) with homes quiet enough for parking bays.
function getRoadLineVariantAt(row, col, {
  roadKeyAt,
  baseRoadKeyAt = roadKeyAt,
  rotation = 0,
  busStopVisualCornersAt = () => null,
  carriagewayBandAt = () => null,
  tramStopZebraAt = () => false,
  giveWayAt = (r, c) => isRoadGiveWayTee(r, c, baseRoadKeyAt, carriagewayBandAt),
  trackAt = () => false,
  parkingSidesAt = () => null,
}) {
  const logicalKey = roadKeyAt(row, col);
  const baseKey = baseRoadKeyAt(row, col);
  const arms = ROAD_LINE_ARMS[baseKey];
  if (!arms || typeof logicalKey !== 'string' || logicalKey.startsWith('road_hill')) return null;
  const toward = (r, c, to) => [r + ROAD_LINE_DELTA[to].row, c + ROAD_LINE_DELTA[to].col];
  const junctionToward = (r, c, to) => isRoadLineRealJunctionKey(baseRoadKeyAt(...toward(r, c, to)));
  const lightsToward = (r, c, to) => junctionToward(r, c, to) && !giveWayAt(...toward(r, c, to));
  const turned = (to) => roadLineTurned(to, rotation);

  if (isRoadLineRealJunctionKey(baseKey)) {
    if (giveWayAt(row, col)) return 'giveWay';
    const open = [...arms].filter((arm) => junctionToward(row, col, arm));
    return open.length ? `open_${roadLineSides(open, rotation)}` : null;
  }
  if (baseKey.startsWith('road_corner_')) {
    const stops = [...arms].filter((arm) => lightsToward(row, col, arm));
    return stops.length ? `stop_${roadLineSides(stops, rotation)}` : null;
  }

  const moves = (to) => getRoadLineMoves(getRoadLineJunctionArms(...toward(row, col, to), baseRoadKeyAt), to);
  const corners = busStopVisualCornersAt(row, col);
  const hasStop = (r, c) => { const at = busStopVisualCornersAt(r, c); return Array.isArray(at) && at.length > 0; };
  const along = baseKey === 'road_straight_v' ? 's' : 'e';
  const { row: dr, col: dc } = ROAD_LINE_DELTA[along];
  const crossingHere = (isPlainAt, spacing) => {
    if (!isPlainAt(row, col)) return false;
    const before = countRoadLinePlainRun(isPlainAt, row, col, -dr, -dc);
    return isRoadLineCrossingIndex(before, before + 1 + countRoadLinePlainRun(isPlainAt, row, col, dr, dc), spacing);
  };

  const band = carriagewayBandAt(row, col);
  if (band) {
    const to = ROAD_LINE_BAND_TO[band.direction];
    if (!to) return 'shared';
    const outer = band.index === 0 || band.index === band.width - 1, side = outer ? 'o' : 'i';
    if (outer && Array.isArray(corners) && corners.some((corner) => ROAD_LINE_STOP_HEADING[corner] === turned(to))) return `dualBus_${turned(to)}`;
    if (lightsToward(row, col, to)) {
      let may = moves(to);
      // two tiles or more each way: the one by the kerb turns left, the one by the middle right
      if (band.width >= 4 && may.includes('a')) may = may.replace(outer ? 'r' : 'l', '');
      return `dualStop_${turned(to)}_${side}_${may || 'a'}`;
    }
    // (right across the road: every tile of it must have the same stretch to itself, and no track)
    const across = band.orientation === 'v' ? [0, 1] : [1, 0];
    const isPlainAt = (r, c) => {
      for (let k = 0; k < band.width; k++) {
        const br = r + across[0] * (k - band.index), bc = c + across[1] * (k - band.index), there = carriagewayBandAt(br, bc);
        if (!there || there.width !== band.width || there.index !== k || there.orientation !== band.orientation) return false;
        if (baseRoadKeyAt(br, bc) !== baseKey || hasStop(br, bc) || trackAt(br, bc)) return false;
        if (junctionToward(br, bc, along) || junctionToward(br, bc, roadLineOpposite(along))) return false;
      }
      return true;
    };
    if (crossingHere(isPlainAt, ROAD_LINE_CROSSING_SPACING)) return `dualCross_${turned(to)}_${side}`;
    return `dual_${turned(to)}_${side}`;
  }

  const busStop = resolveRoadLineBusStopVariant(logicalKey, corners);
  if (busStop) return busStop;

  // (the picture's own order, n or e first, as they lie on screen)
  const ends = [along, roadLineOpposite(along)].sort((a, b) => ROAD_LINE_COMPASS.indexOf(turned(a)) - ROAD_LINE_COMPASS.indexOf(turned(b)));
  const lights = ends.filter((to) => lightsToward(row, col, to));
  if (lights.length === 2) return `stopBoth_${moves(lights[0])}_${moves(lights[1])}`;
  if (lights.length === 1) return `stop_${turned(lights[0])}_${moves(lights[0])}`;
  const yields = ends.find((to) => junctionToward(row, col, to) && baseRoadKeyAt(...toward(row, col, to)) === `road_t_${roadLineOpposite(to)}`);
  if (yields) return `giveWay_${turned(yields)}`;

  // "Plain" = same straight orientation, single lane, no bus stop, not beside a junction.
  const isPlainAt = (r, c) => baseRoadKeyAt(r, c) === baseKey && !carriagewayBandAt(r, c)
    && !ends.some((to) => junctionToward(r, c, to)) && !hasStop(r, c);
  const zebra = logicalKey === 'road_straight_v' ? 'zebraCrossingNS' : 'zebraCrossing';
  // the crossing beside a tram stop on a narrow road (tram-lines.js isTramStopZebraTile)
  if (tramStopZebraAt(row, col) || crossingHere(isPlainAt)) return zebra;

  if (isPlainAt(row, col) && !trackAt(row, col)) {
    const parking = parkingSidesAt(row, col);
    if (parking?.length) return `park_${roadLineSides(parking, rotation)}`;
  }
  const phase = (along === 's' ? row : col) & 1 ? 'b' : 'a';
  if (roadLineHash(row, col) < 1 / 6) return `${phase}2`;
  return phase === 'b' ? 'b' : null;
}

// The kerbs of an ordinary straight road with parking bays: homes of low or middling density along it, on one side at a
// time (the side changes from street to street), two tiles in every three.
//   homesAt(r, c): the density of the homes zoned there (1...), or 0
function getRoadParkingSides(row, col, baseKey, homesAt) {
  const v = baseKey === 'road_straight_v', line = v ? col : row, place = v ? row : col;
  if ((((place + line) % 3) + 3) % 3 === 0) return null;
  const quiet = (side) => { const d = homesAt(row + ROAD_LINE_DELTA[side].row, col + ROAD_LINE_DELTA[side].col); return d >= 1 && d <= 2; };
  const sides = v ? ['w', 'e'] : ['n', 's'];
  if (line & 1) sides.reverse();
  const side = sides.find(quiet);
  return side ? [side] : null;
}

const roadLineVariantsTestApi = {
  ROAD_LINE_MIDBLOCK_CLEARANCE,
  ROAD_LINE_CROSSING_SPACING,
  ROAD_LINE_ARMS,
  isRoadLineRealJunctionKey,
  resolveRoadLineBusStopVariant,
  isRoadLineCrossingIndex,
  countRoadLinePlainRun,
  getRoadLineJunctionArms,
  getRoadLineMoves,
  isRoadGiveWayTee,
  getRoadLineVariantAt,
  getRoadParkingSides,
};

if (typeof module !== 'undefined' && module.exports) module.exports = roadLineVariantsTestApi;
