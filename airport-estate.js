'use strict';

// 機場區. Norton, 2026-12-25: 「一旦起咗個機場，就好難擴建。我唔想玩家自己起跑道、航空塔等，我想玩家劃出加建地嘅
// 位置，機場會自己擴建。擴建嘅時候好似公屋模式咁，先由玩家講會擴建幾多條跑道、幾多座客運大樓」; then: buildings and
// roads in the way are resumed by the government (收地, compensation paid), the sea is reclaimed (填海), large and
// small terminals both, as the land the player drags allows, and new runways on either long side.
// Before that (2026-12-21): 「個set自己排位，user劃足夠地方擴建就OK。或者機場可以好似公屋咁，係畫區域既？」
//
// The way it works:
// - the player first says what the airport is to have (the 機場規劃 dialog): how many runways (1 to 3) and how
//   many terminals;
// - then drags the land: for a new airport its site (runways along the long side), for one built the 加建地 beside
//   it - along a long side for a runway more, past an end to make the runways longer;
// - the airport lays itself out (赤鱲角's way: parallel runways, the terminals between them, an apron on each
//   runway's side) and fits the land to what was asked: a drag short of it is made up to what is needed, a
//   bigger one gets large terminals (3 gates) where small ones (2 gates) would do, and the runways grow longer
//   by themselves when the terminals need the frontage;
// - what stands on the land is resumed and the sea filled in, paid at the drag with the first works; the works
//   then go a phase a month (分期), each later runway starting by itself once the treasury can pay for it.
//
// The plan is drawn in its own frame: `p` across the runways, `q` along them. The first runway's group (the
// 南跑道, T1 and its parts: the old 12 x 12 first level) is rows 0..11 at q 0..11; runways added on its T1 side
// (the old 北跑道 and 三跑 side) go to -p, those beyond its runway to +p. On the map a 'col' airport (runways
// along the map's columns) has p on the rows, q on the columns; a 'row' one is the plan turned a quarter
// (p on -col, q on +row) and every part's art turned with it. A terminal with `turn` 2 faces -p.
// The tiles go into the modular airfield (airfield.js) and the parts are the parts pack's buildings
// (constants.js AIRPORT_PART_TYPES), so the aircraft (airfield-traffic.js) and the economy see one airfield.

const AIRPORT_ESTATE_COLS = 12;          // the plan's own length, and the first group's depth: the smallest site
const AIRPORT_ESTATE_CHUNK = 4;          // the old zone's terminal spacing along a longer site
const AIRPORT_ESTATE_MAX_LENGTH = 36;
const AIRPORT_ESTATE_MAX_RUNWAYS = 3;
const AIRPORT_ESTATE_MAX_DAILY = 24;     // the most flights a day a route may have, however big the airport
const AIRPORT_ESTATE_LINK_ROW = '..T...T...T.';
const AIRPORT_ESTATE_FULL = (kind) => kind.repeat(AIRPORT_ESTATE_COLS);
// (the taxiway's links to its runway: every fourth tile, from the third - on either side of q 0)
const airportEstateLinkKind = (q) => ((((q % AIRPORT_ESTATE_CHUNK) + AIRPORT_ESTATE_CHUNK) % AIRPORT_ESTATE_CHUNK) === 2 ? 'T' : '.');

// The old zone's three levels (2026-12-21): the first is still every airport's first group, as laid out here
// (q 0..11); the other two and the chunks are how a city saved before 2026-12-25 goes on building.
const AIRPORT_ESTATE_LEVELS = Object.freeze([
  // 第一期: the south runway, T1 (the wave roof) with its apron on the runway side, the landside to the east
  Object.freeze({
    top: 0,
    bottom: 12,
    cost: 150000,
    chunkCost: 20000,           // each 4 tiles of length more
    daily: 10,                  // each route's daily flights: the old airport's 10 (Norton 2026-12-20)
    runway: 'south',            // 南跑道
    // the paving that runs the site's whole length ('link': the taxiway's links), and the terminal each 4 more tiles add
    lines: Object.freeze([[9, 'R'], [7, 'T'], [8, 'link'], [6, 'A']]),
    chunkTerminal: Object.freeze(['airport_terminal_small', 2, 0, 0]),
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[9, AIRPORT_ESTATE_FULL('R')]]) }),
      Object.freeze({ tiles: Object.freeze([[7, AIRPORT_ESTATE_FULL('T')], [8, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[6, AIRPORT_ESTATE_FULL('A')]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_medium', 0, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_car_park', 0, 9]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_tower_small', 3, 9], ['airport_radar', 3, 11]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_fire_station', 0, 6], ['airport_fuel_farm', 2, 6]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', 4, 6], ['airport_light_mast', 5, 8], ['airport_light_mast', 5, 11]]) }),
    ]),
  }),
  // 二跑: the second runway to the north and T1's north concourses facing it across their own apron
  Object.freeze({
    top: -8,
    bottom: 12,
    cost: 90000,
    chunkCost: 15000,
    daily: 14,
    runway: 'north',            // 北跑道
    lines: Object.freeze([[-8, 'R'], [-6, 'T'], [-7, 'link'], [-5, 'A']]),
    chunkTerminal: Object.freeze(['airport_terminal_small', -4, 0, 2]),
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[-8, AIRPORT_ESTATE_FULL('R')]]) }),
      Object.freeze({ tiles: Object.freeze([[-6, AIRPORT_ESTATE_FULL('T')], [-7, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[-5, AIRPORT_ESTATE_FULL('A')]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -4, 0, 2]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -4, 4, 2]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -4, 8, 2]]) }),
    ]),
  }),
  // 三跑: the third runway north again; T2 between the centre runway and it (its wave roof facing the centre
  // runway, a concourse facing the third), the large tower in the middle of the field
  Object.freeze({
    top: -20,
    bottom: 12,
    cost: 120000,
    chunkCost: 20000,
    daily: 18,
    runway: 'third',            // 三跑
    lines: Object.freeze([[-20, 'R'], [-18, 'T'], [-19, 'link'], [-10, 'T'], [-9, 'link'], [-11, 'A'], [-17, 'A']]),
    chunkTerminal: Object.freeze(['airport_terminal_small', -16, 0, 2]),
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[-20, AIRPORT_ESTATE_FULL('R')]]) }),
      Object.freeze({ tiles: Object.freeze([[-18, AIRPORT_ESTATE_FULL('T')], [-19, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[-10, AIRPORT_ESTATE_FULL('T')], [-9, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[-11, AIRPORT_ESTATE_FULL('A')], [-17, '......AAAAAA']]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_medium', -17, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -16, 6, 2]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_tower_large', -16, 10], ['airport_radar', -14, 10]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_fire_station', -13, 10], ['airport_light_mast', -14, 11]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', -12, 6], ['airport_light_mast', -12, 8]]) }),
    ]),
  }),
]);
// the depth an old zone needed for each level: 12, 20, 32
const AIRPORT_ESTATE_LEVEL_DEPTHS = Object.freeze(AIRPORT_ESTATE_LEVELS.map((def) => def.bottom - def.top));

// What the works cost. A first runway as the old first level (its group 12 long, T1 and its parts); a later one
// with its taxiways and aprons, 12 long; the paving a tile of length more on each runway; each terminal.
const AIRPORT_ESTATE_COSTS = Object.freeze({
  base: 150000,
  runway: Object.freeze({ 2: 60000, 3: 80000 }),
  perTile: 2500,
  terminal: Object.freeze({ airport_terminal_small: 10000, airport_terminal_medium: 25000 }),
  // 填海: a tile of sea filled in; 收地: a tile of a building's lot (times its level, at most 4), a tile of road,
  // of power line
  reclaim: 500,
  resumeBuildingTile: 300,
  resumeRoad: 30,
  resumePowerLine: 5,
});
// The terminals' gates (the parts pack's: airfield-traffic.js AIRFIELD_PART_TERMINALS)
const AIRPORT_ESTATE_TERMINAL_GATES = Object.freeze({ airport_terminal_medium: 3, airport_terminal_small: 2 });
const AIRPORT_ESTATE_UNIT_WIDTH = Object.freeze({ small: 4, medium: 6, support: 2 });
// Each route's daily flights: by the runways in use (the old levels' 10, 14, 18), and one more for every two
// gates past what that many runways came with in the old zone (3, 9, 14), never past 24 nor under 10.
const AIRPORT_ESTATE_DAILY_BY_RUNWAYS = Object.freeze({ 1: 10, 2: 14, 3: 18 });
const AIRPORT_ESTATE_GATES_BY_RUNWAYS = Object.freeze({ 1: 3, 2: 9, 3: 14 });

function getAirportEstateDailyFor(runways, gates) {
  const n = Math.max(1, Math.min(AIRPORT_ESTATE_MAX_RUNWAYS, Math.round(Number(runways) || 1)));
  const daily = AIRPORT_ESTATE_DAILY_BY_RUNWAYS[n] + Math.floor(((Number(gates) || 0) - AIRPORT_ESTATE_GATES_BY_RUNWAYS[n]) / 2);
  return Math.max(AIRPORT_ESTATE_DAILY_BY_RUNWAYS[1], Math.min(AIRPORT_ESTATE_MAX_DAILY, daily));
}

// ── the old zone's plan (pure: old saves) ───────────────────────────────────────────────────────────────
function airportEstatePartSize(type) {
  const part = typeof AIRPORT_PART_TYPES !== 'undefined' ? AIRPORT_PART_TYPES[type] : null;
  return part ? part.size : 1;
}

// Every tile a slot lays ({row, col, kind}) and every building it raises ({type, row, col, turn, size}), in the
// plan's frame (row = p, col = q). A tile line is [p, kinds, from]: its kinds from q = from on.
function getAirportEstateSlotItems(slot) {
  const tiles = [];
  (slot.tiles || []).forEach(([row, line, from = 0]) => [...line].forEach((kind, i) => { if (kind !== '.') tiles.push({ row, col: from + i, kind }); }));
  const buildings = (slot.buildings || []).map(([type, row, col, turn = 0]) => ({ type, row, col, turn, size: airportEstatePartSize(type) }));
  return { tiles, buildings };
}

function clampAirportEstateLength(length) {
  return Math.max(AIRPORT_ESTATE_COLS, Math.min(AIRPORT_ESTATE_MAX_LENGTH, Math.round(Number(length) || AIRPORT_ESTATE_COLS)));
}

// The stretches a site `length` long adds past the plan's own 12 tiles: { q, width } each, 4 wide (the last
// maybe narrower: its paving only, no terminal).
function getAirportEstateChunks(length) {
  const out = [];
  const total = clampAirportEstateLength(length);
  for (let q = AIRPORT_ESTATE_COLS; q < total; q += AIRPORT_ESTATE_CHUNK) out.push({ q, width: Math.min(AIRPORT_ESTATE_CHUNK, total - q) });
  return out;
}

// An old level's slots on a site `length` long: the plan's own, then one for each stretch more.
const airportEstateSlotCache = new Map();
function getAirportEstateLevelSlots(level, length = AIRPORT_ESTATE_COLS) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  if (!def) return [];
  const key = `${level}:${clampAirportEstateLength(length)}`;
  if (!airportEstateSlotCache.has(key)) {
    const extra = getAirportEstateChunks(length).map(({ q, width }) => {
      const tiles = def.lines.map(([row, kind]) => [row, [...Array(width).keys()].map((i) => (kind === 'link' ? airportEstateLinkKind(q + i) : kind)).join(''), q]);
      const [type, row, dq, turn] = def.chunkTerminal;
      const buildings = width === AIRPORT_ESTATE_CHUNK ? [[type, row, q + dq, turn]] : [];
      return Object.freeze({ tiles, buildings, chunk: true });
    });
    airportEstateSlotCache.set(key, Object.freeze([...def.slots, ...extra]));
  }
  return airportEstateSlotCache.get(key);
}

// How many old levels a site `depth` deep held (0 if not even the first).
function getAirportEstateLevelCount(depth) {
  return AIRPORT_ESTATE_LEVEL_DEPTHS.filter((need) => Number(depth) >= need).length;
}

// What an old level cost on a site `length` long: its own works and each tile of length more.
function getAirportEstateLevelCost(level, length = AIRPORT_ESTATE_COLS) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  if (!def) return 0;
  const extra = clampAirportEstateLength(length) - AIRPORT_ESTATE_COLS;
  return def.cost + Math.round(def.chunkCost * extra / AIRPORT_ESTATE_CHUNK / 1000) * 1000;
}

// An old site's frame: its depth (across the runways) and length (along them).
function getAirportEstateFrame(site) {
  const axis = site?.axis === 'row' ? 'row' : 'col';
  return axis === 'row' ? { axis, depth: site.cols, length: site.rows } : { axis, depth: site.rows, length: site.cols };
}

// ── the frame on the map (pure) ──────────────────────────────────────────────────────────────────────────
// frame: { axis, origin: { row, col } } - origin the map tile of the plan's (0, 0).
function airportEstateFrameTile(frame, p, q) {
  return frame.axis === 'row' ? { row: frame.origin.row + q, col: frame.origin.col - p } : { row: frame.origin.row + p, col: frame.origin.col + q };
}

// The map corner (the lowest row and column) of a size x size lot whose plan corner is (p, q).
function airportEstateFrameLot(frame, p, q, size) {
  return frame.axis === 'row' ? { row: frame.origin.row + q, col: frame.origin.col - p - size + 1 } : { row: frame.origin.row + p, col: frame.origin.col + q };
}

function airportEstateMapToPlan(frame, row, col) {
  return frame.axis === 'row' ? { p: frame.origin.col - col, q: row - frame.origin.row } : { p: row - frame.origin.row, q: col - frame.origin.col };
}

// The map rectangle of the plan's bounds { pMin, pMax, qMin, qMax }.
function airportEstateBoundsRect(frame, b) {
  if (frame.axis === 'row') {
    return { row: frame.origin.row + b.qMin, col: frame.origin.col - b.pMax, rows: b.qMax - b.qMin + 1, cols: b.pMax - b.pMin + 1, axis: 'row' };
  }
  return { row: frame.origin.row + b.pMin, col: frame.origin.col + b.qMin, rows: b.pMax - b.pMin + 1, cols: b.qMax - b.qMin + 1, axis: 'col' };
}

// A part's art: its own turn, and a quarter more on the 'row' axis (the plan's +p is the map's -col there, the
// way a terminal's apron faces with its art turned once: airfield-traffic.js getAirfieldPartTerminalGates).
function airportEstateFrameArtTurn(frame, turn = 0) {
  return ((Number(turn) || 0) + (frame?.axis === 'row' ? 1 : 0)) % 4;
}

// The frame of an airport's state (kept at its top: { axis, origin }) or of a plan ({ frame }).
function airportEstateFrameOf(state) {
  return state?.frame || { axis: state?.axis === 'row' ? 'row' : 'col', origin: state?.origin || { row: 0, col: 0 } };
}

// An old site's frame (its first level's outer edge: the +row side on the 'col' axis, the -col side on 'row').
function airportEstateFrameOfOldSite(site) {
  const { axis, depth } = getAirportEstateFrame(site);
  return axis === 'row'
    ? { axis, origin: { row: site.row, col: site.col + AIRPORT_ESTATE_COLS - 1 } }
    : { axis, origin: { row: site.row + depth - AIRPORT_ESTATE_COLS, col: site.col } };
}

// (the old functions' names, on an old site: the tests and the old saves)
function airportEstatePlanTile(site, p, q) { return airportEstateFrameTile(airportEstateFrameOfOldSite(site), p, q); }
function airportEstatePlanLot(site, p, q, size) { return airportEstateFrameLot(airportEstateFrameOfOldSite(site), p, q, size); }

// ── the runway groups (pure) ────────────────────────────────────────────────────────────────────────────
// An airport is its runways, each with the rows round it: a group. { kind, side, anchor, deep, order }:
// - 'base': the first runway (rows 0..11: T1's band 0..5, apron 6, taxiway 7, links 8, runway 9);
// - 'landside': a runway on T1's side (-p), off T1's back (anchor: the row past it, 0): its terminals' band
//   (4 deep, or 6 when `deep`), facing the apron, then the taxiway, links and runway (the old 北跑道);
// - 'between': a runway beyond another (anchor: that runway's row, side -1 or +1): links, taxiway and apron
//   on the inner runway's outer side, a 6-deep band whose large terminals face it and small ones face out to
//   their own apron, then the outer taxiway, links and the runway (the old 三跑).
// `order`: the runway's number, in the order they were planned (its name: 南跑道, 北跑道, 三跑).
const AIRPORT_ESTATE_BASE_LINES = Object.freeze([[9, 'R'], [7, 'T'], [8, 'link'], [6, 'A']]);

function getAirportEstateGroupShape(group) {
  if (group.kind === 'base') {
    return { kind: 'base', runway: 9, lines: AIRPORT_ESTATE_BASE_LINES, span: [0, 11],
      band: { from: 0, to: 5, small: { p: 2, turn: 0 }, medium: { p: 0, turn: 0 } } };
  }
  if (group.kind === 'landside') {
    const e = Math.round(Number(group.anchor) || 0);
    const d = group.deep ? 6 : 4;
    return {
      kind: 'landside',
      runway: e - d - 4,
      lines: [[e - d - 4, 'R'], [e - d - 2, 'T'], [e - d - 3, 'link'], [e - d - 1, 'A']],
      span: [e - d - 4, e - 1],
      band: { from: e - d, to: e - 1, edge: e, depth: d, small: { p: e - d, turn: 2 }, medium: group.deep ? { p: e - d, turn: 2 } : null },
    };
  }
  const r = Math.round(Number(group.anchor) || 0);
  const s = group.side < 0 ? -1 : 1;
  const at = (k) => r + k * s;
  const lo = (a, b) => Math.min(at(a), at(b));
  return {
    kind: 'between',
    side: s,
    at,
    runway: at(12),
    lines: [[at(12), 'R'], [at(10), 'T'], [at(11), 'link'], [at(2), 'T'], [at(1), 'link'], [at(3), 'A']],
    span: [lo(1, 12), Math.max(at(1), at(12))],
    band: { from: lo(4, 9), to: Math.max(at(4), at(9)), small: { p: lo(5, 8), turn: s < 0 ? 2 : 0 }, medium: { p: lo(4, 9), turn: s < 0 ? 0 : 2 } },
  };
}

// The paving of a group's lines over q in [qa, qb): tile lines [p, kinds, qa], only those of `kinds`.
function airportEstateGroupLines(shape, qa, qb, kinds = ['R', 'T', 'link', 'A']) {
  if (!(qb > qa)) return [];
  return shape.lines.filter(([, kind]) => kinds.includes(kind))
    .map(([p, kind]) => [p, Array.from({ length: qb - qa }, (_, i) => (kind === 'link' ? airportEstateLinkKind(qa + i) : kind)).join(''), qa]);
}

// What a unit of a group's band puts down: { tiles, buildings } as slot lines. A unit is { kind: 'small' |
// 'medium' | 'support', q }; a support unit (2 wide) is a fire station, a radar and the large tower for the third
// runway (light masts otherwise); a small terminal in a 'between' band lays its own apron and two light masts.
function getAirportEstateUnitItems(shape, unit, third = false) {
  const tiles = []; const buildings = [];
  const q = unit.q;
  const { band } = shape;
  if (unit.kind === 'medium' && band.medium) buildings.push(['airport_terminal_medium', band.medium.p, q, band.medium.turn]);
  if (unit.kind === 'small') {
    buildings.push(['airport_terminal_small', band.small.p, q, band.small.turn]);
    if (shape.kind === 'between') {
      tiles.push([shape.at(9), 'AAAA', q]);
      buildings.push(['airport_light_mast', shape.at(4), q], ['airport_light_mast', shape.at(4), q + 2]);
    }
  }
  if (unit.kind === 'support') {
    if (shape.kind === 'between') {
      const { at } = shape;
      buildings.push(['airport_fire_station', Math.min(at(4), at(5)), q], ['airport_radar', at(6), q], ['airport_light_mast', at(6), q + 1]);
      if (third) buildings.push(['airport_tower_large', Math.min(at(7), at(8)), q]);
      else buildings.push(['airport_light_mast', at(7), q], ['airport_light_mast', at(8), q + 1]);
      tiles.push([at(9), 'AA', q]);
    } else if (shape.kind === 'landside') {
      const e = band.edge;
      buildings.push(['airport_fire_station', e - 2, q], [third ? 'airport_tower_large' : 'airport_radar', e - 4, q]);
      if (band.depth === 6) buildings.push(['airport_radar', e - 6, q], ['airport_light_mast', e - 6, q + 1]);
    }
  }
  return { tiles, buildings };
}

// The plan cells ('p:q') a slot takes: its tiles and its buildings' lots.
function forEachAirportEstateSlotCell(slot, fn) {
  const items = getAirportEstateSlotItems(slot);
  items.tiles.forEach((t) => fn(t.row, t.col, t.kind));
  items.buildings.forEach((b) => { for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) fn(b.row + r, b.col + c, b.type); });
}

// The free runs of a group's band over q in [qa, qb] ({ q, width }): every row of the band clear.
function getAirportEstateBandRuns(shape, taken, qa, qb) {
  const runs = [];
  let start = null;
  for (let q = qa; q <= qb + 1; q++) {
    let free = q <= qb;
    for (let p = shape.band.from; free && p <= shape.band.to; p++) if (taken.has(`${p}:${q}`)) free = false;
    if (free && start === null) start = q;
    if (!free && start !== null) { runs.push({ q: start, width: q - start }); start = null; }
  }
  return runs;
}

// `count` terminals in a run `width` wide: as many large ones (6 wide) as leave room for the rest as small ones
// (4 wide) - the bigger the land, the bigger the terminals.
function packAirportEstateRun(run, count, mediumOk) {
  const units = [];
  const mediums = mediumOk ? Math.max(0, Math.min(count, Math.floor((run.width - 4 * count) / 2))) : 0;
  let q = run.q;
  for (let i = 0; i < count; i++) {
    const kind = i < mediums ? 'medium' : 'small';
    units.push({ kind, q });
    q += AIRPORT_ESTATE_UNIT_WIDTH[kind];
  }
  return units;
}

// ── the plan of an airport, as it stands (pure) ──────────────────────────────────────────────────────────
// An airport's state: { frame, bounds, groups, stages }. Its plan: every cell taken, its runways, terminals, gates.
function summarizeAirportEstateState(state) {
  const taken = new Set();
  let terminals = 0; let gates = 0; let mediums = 0;
  (state?.stages || []).forEach((stage) => (stage.slots || []).forEach((slot) => {
    forEachAirportEstateSlotCell(slot, (p, q) => taken.add(`${p}:${q}`));
    (slot.buildings || []).forEach(([type]) => {
      if (!AIRPORT_ESTATE_TERMINAL_GATES[type]) return;
      terminals += 1;
      gates += AIRPORT_ESTATE_TERMINAL_GATES[type];
      if (type === 'airport_terminal_medium') mediums += 1;
    });
  }));
  const runways = (state?.groups || []).length;
  return { taken, runways, terminals, gates, mediums, daily: runways ? getAirportEstateDailyFor(runways, gates) : 0 };
}

// ── planning a new airport or more of one (pure) ─────────────────────────────────────────────────────────
// current: an airport's state ({ frame, bounds, groups, stages }) or null; request: { runways, terminals } (what
// the airport is to have in all); rect: the drag on the map { r0, c0, r1, c1 }. Returns { ok, reason, ... }:
// reason 'small' (a new site under 12 x 12), 'apart' (not beside the airport), 'side' (a runway asked for and no
// long side dragged), 'terminals' (more than the land and 36 tiles of runway can hold: `max`), 'nothing'; else
// { frame, bounds, groups (all), newGroups, stages (the new works), summary, firstCost, totalCost, length }.
function planAirportEstate(current, request, rect) {
  const r0 = Math.min(rect.r0, rect.r1); const r1 = Math.max(rect.r0, rect.r1);
  const c0 = Math.min(rect.c0, rect.c1); const c1 = Math.max(rect.c0, rect.c1);
  let frame; let bounds; let groups; let have; let fresh = false;
  let rows = { n: 0, s: 0 }; let ext = { start: 0, end: 0 };
  if (!current) {
    const height = r1 - r0 + 1; const width = c1 - c0 + 1;
    if (Math.min(height, width) < AIRPORT_ESTATE_COLS) return { ok: false, reason: 'small', rows: height, cols: width };
    // the runways along the side that leaves the land deep enough for them all (12, 20, 32 across), else along
    // the long side
    const n = Math.max(1, Math.min(AIRPORT_ESTATE_MAX_RUNWAYS, Math.round(Number(request?.runways) || 1)));
    const needDepth = AIRPORT_ESTATE_LEVEL_DEPTHS[n - 1];
    const short = (depth) => Math.max(0, needDepth - depth);
    const axis = short(height) !== short(width) ? (short(height) < short(width) ? 'col' : 'row') : (width >= height ? 'col' : 'row');
    const depthRows = axis === 'col' ? height : width; const lengthCols = axis === 'col' ? width : height;
    frame = axis === 'row' ? { axis, origin: { row: r0, col: c0 + AIRPORT_ESTATE_COLS - 1 } } : { axis, origin: { row: r1 - AIRPORT_ESTATE_COLS + 1, col: c0 } };
    fresh = true;
    groups = [];
    bounds = { pMin: 0, pMax: AIRPORT_ESTATE_COLS - 1, qMin: 0, qMax: AIRPORT_ESTATE_COLS - 1 };
    have = { runways: 0, terminals: 0, taken: new Set() };
    rows.n = depthRows - AIRPORT_ESTATE_COLS;
    ext.end = lengthCols - AIRPORT_ESTATE_COLS;
  } else {
    frame = airportEstateFrameOf(current);
    bounds = { ...current.bounds };
    groups = current.groups.map((g) => ({ ...g }));
    have = summarizeAirportEstateState(current);
    const a = airportEstateMapToPlan(frame, r0, c0); const b = airportEstateMapToPlan(frame, r1, c1);
    const d = { pMin: Math.min(a.p, b.p), pMax: Math.max(a.p, b.p), qMin: Math.min(a.q, b.q), qMax: Math.max(a.q, b.q) };
    // (beside the airport, or on it)
    if (d.pMax < bounds.pMin - 1 || d.pMin > bounds.pMax + 1 || d.qMax < bounds.qMin - 1 || d.qMin > bounds.qMax + 1) return { ok: false, reason: 'apart' };
    rows = { n: Math.max(0, bounds.pMin - d.pMin), s: Math.max(0, d.pMax - bounds.pMax) };
    ext = { start: Math.max(0, bounds.qMin - d.qMin), end: Math.max(0, d.qMax - bounds.qMax) };
  }
  const wantRunways = Math.max(Math.max(1, have.runways), Math.min(AIRPORT_ESTATE_MAX_RUNWAYS, Math.round(Number(request?.runways) || 1)));
  const wantTerminals = Math.max(Math.max(1, have.terminals), Math.round(Number(request?.terminals) || 1));
  const oldLength = bounds.qMax - bounds.qMin + 1;
  // (no longer than 36: the end dragged further gives way first)
  const over = oldLength + ext.start + ext.end - AIRPORT_ESTATE_MAX_LENGTH;
  if (over > 0) {
    const cutEnd = Math.min(ext.end, over);
    ext.end -= cutEnd;
    ext.start = Math.max(0, ext.start - (over - cutEnd));
  }
  // the new runways, each to a side dragged: the one with most land to spare past what it needs (T1's side if
  // even); a new airport's go to T1's side
  const newGroups = [];
  const sideGroups = (side) => [...groups, ...newGroups].filter((g) => g.side === side);
  const need = (side) => (side < 0 ? (sideGroups(-1).length ? 12 : 8) : (sideGroups(1).length ? 12 : 10));
  const used = { n: 0, s: 0 };
  const allGroups = () => [...groups, ...newGroups];
  if (fresh) newGroups.push({ kind: 'base', side: 0, anchor: 0, deep: false, order: 1 });
  for (let order = allGroups().length + 1; order <= wantRunways; order++) {
    const offers = [];
    if (fresh || rows.n > 0) offers.push({ side: -1, key: 'n', spare: rows.n - used.n - need(-1) });
    if (!fresh && rows.s > 0) offers.push({ side: 1, key: 's', spare: rows.s - used.s - need(1) });
    if (!offers.length) return { ok: false, reason: 'side' };
    const pick = offers.reduce((best, o) => (o.spare > best.spare ? o : best), offers[0]);
    const outer = sideGroups(pick.side).slice(-1)[0];
    const group = outer || pick.side > 0
      ? { kind: 'between', side: pick.side, anchor: outer ? getAirportEstateGroupShape(outer).runway : getAirportEstateGroupShape({ kind: 'base' }).runway, deep: false, order }
      : { kind: 'landside', side: -1, anchor: 0, deep: false, order };
    used[pick.key] += need(pick.side);
    newGroups.push(group);
  }
  // a landside runway on land two rows deeper than the runways need: its band 6 deep, for large terminals
  const landside = newGroups.find((g) => g.kind === 'landside');
  if (landside && rows.n >= used.n + 2) {
    landside.deep = true;
    // (the runways beyond it move out with it)
    newGroups.filter((g) => g.side < 0 && g.kind === 'between').forEach((g) => { g.anchor -= 2; });
  }
  const third = (g) => g.order === 3;
  const supported = (g) => g.kind === 'between' || (g.kind === 'landside' && third(g));
  const nothingAsked = !newGroups.length && wantTerminals <= have.terminals && !ext.start && !ext.end;
  if (nothingAsked) return { ok: false, reason: 'nothing' };

  // the terminals: in the new runways' bands first, then where the runways grow longer, then any free frontage
  // of the bands as they are; the runways made longer by themselves (at the end dragged, else the far end)
  // until they hold them all
  const k = wantTerminals - have.terminals - (fresh ? 1 : 0);
  const towardStart = ext.start > 0 && !ext.end;
  let layout = null;
  for (let guard = 0; guard < 40; guard++) {
    layout = layOutAirportEstateBands({ fresh, groups, newGroups, bounds, ext, taken: have.taken, supported, k });
    if (layout.capacity >= k) break;
    const length = oldLength + ext.start + ext.end;
    if (length >= AIRPORT_ESTATE_MAX_LENGTH) break;
    const step = Math.min(AIRPORT_ESTATE_CHUNK, AIRPORT_ESTATE_MAX_LENGTH - length);
    if (towardStart) ext.start += step; else ext.end += step;
  }
  if (layout.capacity < k) return { ok: false, reason: 'terminals', max: have.terminals + (fresh ? 1 : 0) + layout.capacity };

  const nb = {
    pMin: Math.min(bounds.pMin, ...newGroups.map((g) => getAirportEstateGroupShape(g).span[0])),
    pMax: Math.max(bounds.pMax, ...newGroups.map((g) => getAirportEstateGroupShape(g).span[1])),
    qMin: bounds.qMin - ext.start,
    qMax: bounds.qMax + ext.end,
  };
  const length = nb.qMax - nb.qMin + 1;
  const stages = [];
  const unitSlots = (group, units) => {
    const shape = getAirportEstateGroupShape(group);
    return units.map((unit) => ({ ...getAirportEstateUnitItems(shape, unit, third(group)) }));
  };
  const unitCost = (units) => units.reduce((sum, u) => sum + (u.kind === 'small' ? AIRPORT_ESTATE_COSTS.terminal.airport_terminal_small
    : u.kind === 'medium' ? AIRPORT_ESTATE_COSTS.terminal.airport_terminal_medium : 0), 0);
  // the runways there are made longer, and terminals added to their bands
  if (!fresh) {
    const slots = []; let cost = 0;
    groups.forEach((group, i) => {
      const shape = getAirportEstateGroupShape(group);
      const lines = [...airportEstateGroupLines(shape, nb.qMin, bounds.qMin), ...airportEstateGroupLines(shape, bounds.qMax + 1, nb.qMax + 1)];
      if (lines.length) slots.push({ tiles: lines });
      const units = layout.units.get(`old:${i}`) || [];
      slots.push(...unitSlots(group, units));
      cost += AIRPORT_ESTATE_COSTS.perTile * (ext.start + ext.end) + unitCost(units);
    });
    if (slots.length) stages.push({ kind: 'extend', order: 0, slots, cost });
  }
  newGroups.forEach((group, i) => {
    const shape = getAirportEstateGroupShape(group);
    const units = layout.units.get(`new:${i}`) || [];
    let slots; let cost;
    if (group.kind === 'base') {
      const core = AIRPORT_ESTATE_LEVELS[0].slots.map((slot, s) => normalizeAirportEstateSlot({ ...slot, runway: s === 0 }));
      const lines = airportEstateGroupLines(shape, AIRPORT_ESTATE_COLS, nb.qMax + 1);
      slots = [...core, ...(lines.length ? [{ tiles: lines }] : []), ...unitSlots(group, units)];
      cost = AIRPORT_ESTATE_COSTS.base + AIRPORT_ESTATE_COSTS.perTile * (length - AIRPORT_ESTATE_COLS) + unitCost(units);
    } else {
      slots = [
        { tiles: airportEstateGroupLines(shape, nb.qMin, nb.qMax + 1, ['R']), runway: true },
        { tiles: airportEstateGroupLines(shape, nb.qMin, nb.qMax + 1, ['T', 'link']) },
        { tiles: airportEstateGroupLines(shape, nb.qMin, nb.qMax + 1, ['A']) },
        ...unitSlots(group, [...(layout.support.get(i) ? [layout.support.get(i)] : []), ...units]),
      ];
      cost = (AIRPORT_ESTATE_COSTS.runway[group.order] || AIRPORT_ESTATE_COSTS.runway[2])
        + AIRPORT_ESTATE_COSTS.perTile * Math.max(0, length - AIRPORT_ESTATE_COLS) + unitCost(units);
    }
    stages.push({ kind: group.kind === 'base' ? 'base' : 'runway', order: group.order, slots, cost });
  });
  // (each slot as a save keeps it)
  stages.forEach((stage) => { stage.slots = stage.slots.map(normalizeAirportEstateSlot); });
  // a new airport on less land than its runways need takes the rest past the drag's far side, its near
  // side where it was dragged (the 'row' axis's runways beyond T1 are past it already)
  if (fresh && frame.axis === 'col' && frame.origin.row + nb.pMin < r0) {
    frame = { axis: 'col', origin: { row: r0 - nb.pMin, col: frame.origin.col } };
  }
  const all = { frame, bounds: nb, groups: [...groups, ...newGroups], stages: [...(current?.stages || []), ...stages] };
  const sum = summarizeAirportEstateState(all);
  const added = { runways: newGroups.length, terminals: sum.terminals - have.terminals, mediums: sum.mediums - (have.mediums || 0) };
  return {
    ok: true,
    reason: '',
    fresh,
    frame,
    bounds: nb,
    groups: all.groups,
    newGroups,
    stages,
    length,
    extended: { start: ext.start, end: ext.end },
    summary: { runways: sum.runways, terminals: sum.terminals, gates: sum.gates, daily: sum.daily, length, depth: nb.pMax - nb.pMin + 1,
      addRunways: added.runways, addTerminals: added.terminals, addMediums: added.mediums, addSmalls: added.terminals - added.mediums },
    firstCost: stages[0]?.cost || 0,
    totalCost: stages.reduce((s, st) => s + st.cost, 0),
  };
}

// The bands' free frontage and the terminals in them: { capacity (small terminals' worth), units: Map key ->
// units ('new:i' a new runway's, 'old:i' one there), support: Map new index -> its support unit }.
function layOutAirportEstateBands({ fresh, groups, newGroups, bounds, ext, taken, supported, k }) {
  const qMin = bounds.qMin - ext.start; const qMax = bounds.qMax + ext.end;
  const support = new Map();
  const bands = [];
  newGroups.forEach((group, i) => {
    const shape = getAirportEstateGroupShape(group);
    const own = new Set();
    if (group.kind === 'base') {
      // T1's band past its own 12 tiles
      for (let q = qMin; q < AIRPORT_ESTATE_COLS; q++) for (let p = shape.band.from; p <= shape.band.to; p++) own.add(`${p}:${q}`);
    } else if (supported(group)) {
      // its fire station and tower at the far end
      const unit = { kind: 'support', q: qMax - 1 };
      support.set(i, unit);
      for (let q = qMax - 1; q <= qMax; q++) for (let p = shape.band.from; p <= shape.band.to; p++) own.add(`${p}:${q}`);
    }
    bands.push({ key: `new:${i}`, tier: 0, shape, runs: getAirportEstateBandRuns(shape, own, qMin, qMax) });
  });
  if (!fresh) {
    groups.forEach((group, i) => {
      const shape = getAirportEstateGroupShape(group);
      const grown = [];
      if (ext.start) grown.push(...getAirportEstateBandRuns(shape, taken, qMin, bounds.qMin - 1));
      if (ext.end) grown.push(...getAirportEstateBandRuns(shape, taken, bounds.qMax + 1, qMax));
      bands.push({ key: `old:${i}`, tier: 1, shape, runs: grown });
      bands.push({ key: `old:${i}`, tier: 2, shape, runs: getAirportEstateBandRuns(shape, taken, bounds.qMin, bounds.qMax) });
    });
  }
  const cap = (band) => band.runs.reduce((sum, run) => sum + Math.floor(run.width / AIRPORT_ESTATE_UNIT_WIDTH.small), 0);
  const capacity = bands.reduce((sum, band) => sum + cap(band), 0);
  // shared out a tier at a time, a terminal to each band in turn
  const counts = bands.map(() => 0);
  let left = Math.max(0, Math.min(k, capacity));
  [0, 1, 2].forEach((tier) => {
    let placed = true;
    while (left > 0 && placed) {
      placed = false;
      bands.forEach((band, b) => {
        if (left > 0 && band.tier === tier && counts[b] < cap(band)) { counts[b] += 1; left -= 1; placed = true; }
      });
    }
  });
  const units = new Map();
  bands.forEach((band, b) => {
    let count = counts[b];
    const out = units.get(band.key) || [];
    band.runs.forEach((run) => {
      const here = Math.min(count, Math.floor(run.width / AIRPORT_ESTATE_UNIT_WIDTH.small));
      if (!here) return;
      out.push(...packAirportEstateRun(run, here, !!band.shape.band.medium));
      count -= here;
    });
    units.set(band.key, out);
  });
  return { capacity, units, support };
}

// ── the estate in the city ───────────────────────────────────────────────────────────────────────────
// city.airportEstate: { v: 2, axis, origin, bounds, groups, stages: [{ kind, order, slots, cost, paid, started,
// built }], row, col, rows, cols (its land on the map), lastBuildMonth, blocked, overrun?, revision }.
// A city saved before 2026-12-25 has the old zone ({ row, col, rows, cols, axis, level, built }) or, before the
// zone, { row, col, level, slot }: its levels become groups and stages, every slot where it was.

// The old zone as it was read (its site cut to its levels' depth, the levels started and the slots built).
function normalizeAirportEstateV1(raw) {
  const row = Math.round(Number(raw.row)); const col = Math.round(Number(raw.col));
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  let level = Math.max(1, Math.min(AIRPORT_ESTATE_LEVELS.length, Math.round(Number(raw.level) || 1)));
  const legacy = !Number.isFinite(Number(raw.rows)) || !Number.isFinite(Number(raw.cols));
  let site;
  if (legacy) {
    const top = AIRPORT_ESTATE_LEVELS[level - 1].top;
    site = { row: row + top, col, rows: AIRPORT_ESTATE_COLS - top, cols: AIRPORT_ESTATE_COLS, axis: 'col' };
  } else {
    const axis = raw.axis === 'row' ? 'row' : 'col';
    const rows = Math.round(Number(raw.rows)); const cols = Math.round(Number(raw.cols));
    const frame = getAirportEstateFrame({ axis, rows, cols });
    const depth = AIRPORT_ESTATE_LEVEL_DEPTHS[Math.max(1, getAirportEstateLevelCount(frame.depth)) - 1];
    const length = clampAirportEstateLength(frame.length);
    const bottom = row + rows - 1;
    site = axis === 'row' ? { row, col, rows: length, cols: depth, axis } : { row: bottom - depth + 1, col, rows: depth, cols: length, axis };
  }
  const frame = getAirportEstateFrame(site);
  level = Math.min(level, Math.max(1, getAirportEstateLevelCount(frame.depth)));
  const built = AIRPORT_ESTATE_LEVELS.map((_, i) => {
    if (i + 1 > level) return 0;
    const total = getAirportEstateLevelSlots(i + 1, frame.length).length;
    if (legacy) return i + 1 < level ? AIRPORT_ESTATE_LEVELS[i].slots.length : Math.max(0, Math.min(total, Math.round(Number(raw.slot) || 0)));
    return Math.max(0, Math.min(total, Math.round(Number(raw.built?.[i]) || 0)));
  });
  return { site, level, built };
}

function convertAirportEstateV1(v1, raw) {
  const { site, level, built } = v1;
  const { depth, length } = getAirportEstateFrame(site);
  const levels = Math.max(1, getAirportEstateLevelCount(depth));
  const kinds = [
    { kind: 'base', side: 0, anchor: 0, deep: false },
    { kind: 'landside', side: -1, anchor: 0, deep: false },
    { kind: 'between', side: -1, anchor: -8, deep: false },
  ];
  const groups = kinds.slice(0, levels).map((g, i) => ({ ...g, order: i + 1 }));
  const stages = groups.map((g, i) => ({
    kind: i ? 'runway' : 'base',
    order: i + 1,
    slots: getAirportEstateLevelSlots(i + 1, length).map((slot, s) => normalizeAirportEstateSlot({ ...slot, runway: s === 0 })),
    cost: getAirportEstateLevelCost(i + 1, length),
    paid: i + 1 <= level,
    started: i + 1 <= level,
    built: built[i] || 0,
  }));
  return finishAirportEstateState({
    v: 2,
    ...airportEstateFrameOfOldSite(site),
    bounds: { pMin: AIRPORT_ESTATE_COLS - depth, pMax: AIRPORT_ESTATE_COLS - 1, qMin: 0, qMax: length - 1 },
    groups,
    stages,
    lastBuildMonth: Number.isFinite(Number(raw.lastBuildMonth)) ? Number(raw.lastBuildMonth) : -1,
    blocked: Math.max(0, Number(raw.blocked) || 0),
    overrun: raw.overrun,
  });
}

const AIRPORT_ESTATE_GROUP_KINDS = Object.freeze(['base', 'landside', 'between']);
const AIRPORT_ESTATE_STAGE_KINDS = Object.freeze(['base', 'runway', 'extend']);

function normalizeAirportEstateSlot(slot) {
  if (!slot || typeof slot !== 'object') return null;
  const tiles = Array.isArray(slot.tiles) ? slot.tiles.filter((line) => Array.isArray(line) && typeof line[1] === 'string')
    .map(([p, line, from = 0]) => [Math.round(Number(p) || 0), line.replace(/[^RTA.]/g, '.'), Math.round(Number(from) || 0)]) : [];
  const buildings = Array.isArray(slot.buildings) ? slot.buildings.filter((b) => Array.isArray(b) && typeof b[0] === 'string')
    .map(([type, p, q, turn = 0]) => [type, Math.round(Number(p) || 0), Math.round(Number(q) || 0), ((Math.round(Number(turn) || 0) % 4) + 4) % 4]) : [];
  return { ...(tiles.length ? { tiles } : {}), ...(buildings.length ? { buildings } : {}), ...(slot.runway ? { runway: true } : {}) };
}

// The map rectangle and the numbers round it, kept with the state (the rest of the game reads row/col/rows/cols).
function finishAirportEstateState(state) {
  const out = { ...state };
  const rect = airportEstateBoundsRect(out, out.bounds);
  Object.assign(out, { row: rect.row, col: rect.col, rows: rect.rows, cols: rect.cols, axis: out.axis });
  const overrun = Math.round(Number(out.overrun) || 0);
  if (overrun > 0) out.overrun = overrun; else delete out.overrun;
  out.revision = Math.max(0, Math.round(Number(out.revision) || 0));
  return out;
}

function normalizeAirportEstate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.v !== 2) {
    const v1 = normalizeAirportEstateV1(raw);
    return v1 ? convertAirportEstateV1(v1, raw) : null;
  }
  const axis = raw.axis === 'row' ? 'row' : 'col';
  const origin = { row: Math.round(Number(raw.origin?.row)), col: Math.round(Number(raw.origin?.col)) };
  if (!Number.isFinite(origin.row) || !Number.isFinite(origin.col)) return null;
  const groups = (Array.isArray(raw.groups) ? raw.groups : [])
    .filter((g) => g && AIRPORT_ESTATE_GROUP_KINDS.includes(g.kind)).slice(0, AIRPORT_ESTATE_MAX_RUNWAYS)
    .map((g, i) => ({ kind: g.kind, side: g.kind === 'base' ? 0 : (Number(g.side) > 0 ? 1 : -1), anchor: Math.round(Number(g.anchor) || 0), deep: !!g.deep, order: i + 1 }));
  if (!groups.length || groups[0].kind !== 'base') return null;
  const stages = (Array.isArray(raw.stages) ? raw.stages : []).filter((s) => s && AIRPORT_ESTATE_STAGE_KINDS.includes(s.kind)).map((s) => {
    const slots = (Array.isArray(s.slots) ? s.slots : []).map(normalizeAirportEstateSlot).filter(Boolean);
    return {
      kind: s.kind,
      order: Math.max(0, Math.round(Number(s.order) || 0)),
      slots,
      cost: Math.max(0, Math.round(Number(s.cost) || 0)),
      paid: !!s.paid,
      started: !!s.started,
      built: Math.max(0, Math.min(slots.length, Math.round(Number(s.built) || 0))),
    };
  });
  const b = raw.bounds || {};
  const bounds = { pMin: Math.round(Number(b.pMin)), pMax: Math.round(Number(b.pMax)), qMin: Math.round(Number(b.qMin)), qMax: Math.round(Number(b.qMax)) };
  if (![bounds.pMin, bounds.pMax, bounds.qMin, bounds.qMax].every(Number.isFinite) || bounds.pMax < bounds.pMin || bounds.qMax < bounds.qMin) return null;
  return finishAirportEstateState({
    v: 2, axis, origin, bounds, groups, stages,
    lastBuildMonth: Number.isFinite(Number(raw.lastBuildMonth)) ? Number(raw.lastBuildMonth) : -1,
    blocked: Math.max(0, Number(raw.blocked) || 0),
    overrun: raw.overrun,
    revision: raw.revision,
  });
}

const AIRPORT_ESTATE_RUNWAY_NAMES = Object.freeze({ south: '南跑道', north: '北跑道', third: '三跑' });
const AIRPORT_ESTATE_RUNWAY_IDS = Object.freeze(['south', 'north', 'third']);

// A runway's name by its number (the order the runways were planned in)
function getAirportEstateRunwayName(order) {
  const id = AIRPORT_ESTATE_RUNWAY_IDS[order - 1];
  return id ? airportEstateUiT(`airportEstate.runway.${id}`, AIRPORT_ESTATE_RUNWAY_NAMES[id]) : '';
}

// The stage the works are on: the first started one not yet built, else the first paid one waiting its turn,
// else the first still to be paid for; -1 when all is built.
function getAirportEstateStageIndex(estate = getAirportEstate()) {
  if (!estate) return -1;
  const open = estate.stages.map((stage, i) => ({ stage, i })).filter(({ stage }) => stage.built < stage.slots.length || !stage.started);
  const pick = open.find(({ stage }) => stage.started) || open.find(({ stage }) => stage.paid) || open[0];
  return pick ? pick.i : -1;
}

// The counts of what is built: runways (their own runway's slot laid) and terminals' gates.
function getAirportEstateBuiltCounts(estate = getAirportEstate()) {
  let runways = 0; let gates = 0; let terminals = 0;
  (estate?.stages || []).forEach((stage) => stage.slots.slice(0, stage.started ? stage.built : 0).forEach((slot) => {
    if (slot.runway) runways += 1;
    (slot.buildings || []).forEach(([type]) => { if (AIRPORT_ESTATE_TERMINAL_GATES[type]) { gates += AIRPORT_ESTATE_TERMINAL_GATES[type]; terminals += 1; } });
  }));
  return { runways, gates, terminals };
}

// The daily flights each route may have from the airport as far as it is built (10 from the day its site is
// marked; 0 without an airport).
function getAirportEstateDailyCap() {
  const estate = getAirportEstate();
  if (!estate) return 0;
  const built = getAirportEstateBuiltCounts(estate);
  return getAirportEstateDailyFor(Math.max(1, built.runways), built.gates);
}

// 三跑 goes over budget (Norton 2026-12-20): three times in ten with 廉政公署, seven in ten without; the
// overrun is 30% to 60% of the works' cost. Pure: { overrun, amount }.
function rollAirportThirdRunwayOverrun(rand = Math.random, icac = false, cost = AIRPORT_ESTATE_LEVELS[2].cost) {
  if (!(rand() < (icac ? 0.3 : 0.7))) return { overrun: false, amount: 0 };
  return { overrun: true, amount: Math.round(cost * (0.3 + 0.3 * rand()) / 1000) * 1000 };
}

// The overrun lands: off the treasury, a forum thread and the news, and the city laughed at.
function applyAirportThirdRunwayOverrun(estate, amount) {
  if (typeof city === 'undefined' || !(amount > 0)) return;
  city.budget = (Number(city.budget) || 0) - amount;
  estate.overrun = amount;
  city.cityRidicule = Math.max(0, Math.min(100, (Number(city.cityRidicule) || 0) + 8));
  const money = `$${amount.toLocaleString()}`;
  const headline = `【三跑超支】三跑系統工程超支${money}　庫房埋單　網民：又係咁？`;
  if (typeof addCityNews === 'function') addCityNews(headline);
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.overrun', '三跑工程超支 ${amount}，由政府庫房支付。', { amount: amount.toLocaleString() }), 'warning');
  }
  if (typeof addForumPost !== 'function') return;
  const year = Math.floor(Number(city.year) || 0);
  const month = Math.floor(Number(city.month) || 1);
  addForumPost({
    headline,
    body: [
      `機場管理局今日承認，三跑系統工程因填海地基、物料價格同工期延誤，預算再超支${money}，差額由政府庫房承擔。`,
      '當局強調工程「整體進度理想」，又話超支屬「國際大型基建常見現象」。',
      '有立法會議員質疑當初預算過份樂觀，要求公開所有合約同顧問報告。',
    ],
    source: 'local',
    social: {
      likes: 1200,
      laughs: 6800,
      angry: 9400,
      commentCount: 5200,
      shares: 3100,
      comments: [
        { author: '香城納稅人', text: '每次大基建都超支，預算係咪擲骰仔擲出嚟？🎲' },
        { author: '機場常客', text: '跑道起好就算，不過下次可唔可以預算準少少……' },
        { author: '熱血時評', text: '超支有人負責未？定係又一句「汲取經驗」就算？😡' },
        { author: '飛機迷', text: '起完三跑記得叫埋我睇首航！✈️' },
      ],
    },
  }, {
    id: `airport-third-runway-overrun-${year}-${month}`,
    category: '城中熱話',
    author: '香城討論區',
    outcome: 'overrun',
    year,
    month,
  });
}

function getAirportEstate() {
  if (typeof city === 'undefined') return null;
  if (city.airportEstate && !city.airportEstate.__normalized) {
    const estate = normalizeAirportEstate(city.airportEstate);
    city.airportEstate = estate ? Object.defineProperty(estate, '__normalized', { value: true, enumerable: false }) : null;
  }
  return city.airportEstate || null;
}

function airportEstateUiT(key, fallback, vars = {}) {
  const fill = (text) => String(text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  if (typeof t !== 'function') return fill(fallback);
  const out = t(key, vars);
  return out && out !== key ? out : fill(fallback);
}

// Whether every stage is started and built.
function isAirportEstateComplete(estate = getAirportEstate()) {
  return !!estate && getAirportEstateStageIndex(estate) < 0;
}

function airportEstateTileFree(row, col) {
  if (!isInsideMap(row, col)) return false;
  if (typeof getAirfieldKind === 'function' && getAirfieldKind(row, col)) return true;   // its own paving
  return typeof airfieldTileIsFree === 'function' ? airfieldTileIsFree(row, col) : true;
}

function isAirportEstateOwnBuildingTile(row, col) {
  if (typeof activeScene === 'undefined' || !activeScene?.buildingSprites) return false;
  const sprite = activeScene.buildingSprites.get?.(getTileId(row, col));
  const type = sprite && typeof buildingData !== 'undefined' ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)]?.type : null;
  return !!(type && typeof AIRPORT_PART_TYPES !== 'undefined' && AIRPORT_PART_TYPES[type]);
}

// ── the land: 收地 and 填海 ───────────────────────────────────────────────────────────────────────────
// What taking a tile for the airport means: 'free' (open land, or the airport's own), 'sea' (filled in, 填海),
// 'resume' (a building, a road, a power line or a sign on it: resumed, compensation paid) or 'blocked' (what the
// airport cannot take: a railway, a pier, a tunnel, a bridge, the promenade, a typhoon shelter, a harbour; a
// slope; off the map) with its `why`. `ctx`: the city's lookups (airportEstateLandContext), so tests can stand in.
function classifyAirportEstateLandTile(row, col, ctx) {
  if (!ctx.inside(row, col)) return { use: 'blocked', why: 'edge' };
  if (ctx.ownPaving(row, col) || ctx.ownBuilding(row, col)) return { use: 'free' };
  if (ctx.works(row, col)) return { use: 'blocked', why: 'works' };
  const building = ctx.building(row, col);
  if (building && building.keep) return { use: 'blocked', why: 'works' };
  const terrain = ctx.terrain(row, col);
  if (terrain === 'sea') return building ? { use: 'blocked', why: 'works' } : { use: 'sea' };
  if (ctx.slope(row, col)) return { use: 'blocked', why: 'slope' };
  const road = terrain === 'road';
  const powerLine = ctx.powerLine(row, col);
  if (building || road || powerLine || ctx.sign(row, col)) return { use: 'resume', building, road, powerLine };
  return { use: 'free' };
}

// What taking `tiles` costs and what stops it: { blocked: [{row, col, why}], sea, resume, buildings (Map),
// roads, compensation, reclaim }.
function analyseAirportEstateLand(tiles, ctx = airportEstateLandContext()) {
  const out = { blocked: [], sea: [], resume: [], buildings: new Map(), roads: 0, powerLines: 0, compensation: 0, reclaim: 0 };
  const seen = new Set();
  tiles.forEach(({ row, col }) => {
    const key = `${row}:${col}`;
    if (seen.has(key)) return;
    seen.add(key);
    const use = classifyAirportEstateLandTile(row, col, ctx);
    if (use.use === 'blocked') out.blocked.push({ row, col, why: use.why });
    else if (use.use === 'sea') out.sea.push({ row, col });
    else if (use.use === 'resume') {
      out.resume.push({ row, col });
      if (use.building) out.buildings.set(use.building.id, use.building);
      if (use.road) out.roads += 1;
      if (use.powerLine) out.powerLines += 1;
    }
  });
  const c = AIRPORT_ESTATE_COSTS;
  out.compensation = [...out.buildings.values()].reduce((sum, b) => sum + c.resumeBuildingTile * b.area * Math.max(1, Math.min(4, b.level || 1)), 0)
    + c.resumeRoad * out.roads + c.resumePowerLine * out.powerLines;
  out.reclaim = c.reclaim * out.sea.length;
  return out;
}

// The city's lookups for classifyAirportEstateLandTile.
function airportEstateLandContext() {
  const has = (name) => typeof globalThis[name] === 'function';
  const fn = (name) => globalThis[name];
  const shelter = typeof getFerryShelterTiles === 'function' ? getFerryShelterTiles() : new Set();
  const keepTypes = new Set(['airport', 'airport_terminal', 'airport_runway', 'cruise_terminal', 'container_port_module']);
  const typeKept = (type) => keepTypes.has(type)
    || (typeof HARBOR_BUILDING_TYPE !== 'undefined' && type === HARBOR_BUILDING_TYPE)
    || (typeof isTyphoonShelterBuildingType === 'function' && isTyphoonShelterBuildingType(type));
  return {
    inside: (row, col) => (typeof isInsideMap === 'function' ? isInsideMap(row, col) : true),
    ownPaving: (row, col) => typeof getAirfieldKind === 'function' && !!getAirfieldKind(row, col),
    ownBuilding: (row, col) => isAirportEstateOwnBuildingTile(row, col),
    works: (row, col) => shelter.has(`${row}:${col}`)
      || (typeof isBridgeTile === 'function' && isBridgeTile(row, col))
      || (has('isMetroTrackTile') && fn('isMetroTrackTile')(row, col))
      || (has('isMetroStationTile') && fn('isMetroStationTile')(row, col))
      || (has('isTramTrackTile') && fn('isTramTrackTile')(row, col))
      || (has('getTramStopAt') && !!fn('getTramStopAt')(row, col))
      || (has('lightRailGroundUse') && !!fn('lightRailGroundUse')(row, col))
      || (has('getLightRailStationAt') && !!fn('getLightRailStationAt')(row, col))
      || (has('getFerryPierAt') && !!fn('getFerryPierAt')(row, col))
      || (has('isPromenadeTile') && fn('isPromenadeTile')(row, col))
      || (has('isUnderseaTunnelTile') && fn('isUnderseaTunnelTile')(row, col))
      || (has('isTyphoonShelterQuayTile') && fn('isTyphoonShelterQuayTile')(row, col))
      || (has('isTyphoonShelterPavedTile') && fn('isTyphoonShelterPavedTile')(row, col)),
    building: (row, col) => {
      const scene = typeof activeScene !== 'undefined' ? activeScene : null;
      const sprite = scene?.buildingSprites?.get?.(getTileId(row, col));
      const id = sprite ? getTileId(sprite.mapRow, sprite.mapCol) : getTileId(row, col);
      const record = typeof buildingData !== 'undefined' ? buildingData?.[id] : null;
      if (!sprite && !record) return null;
      const area = Math.max(1, (Number(record?.footprintRows ?? sprite?.footprintRows) || 1) * (Number(record?.footprintCols ?? sprite?.footprintCols) || 1));
      return { id, type: record?.type || '', area, level: Number(record?.level) || 1, keep: typeKept(record?.type) };
    },
    terrain: (row, col) => {
      const kind = typeof mapData !== 'undefined' ? mapData?.[row]?.[col] : undefined;
      if (typeof WATER !== 'undefined' && kind === WATER) return 'sea';
      if (typeof ROAD !== 'undefined' && kind === ROAD) return 'road';
      return 'land';
    },
    slope: (row, col) => typeof isSlopeTile === 'function' && isSlopeTile(row, col),
    powerLine: (row, col) => typeof powerLineSet !== 'undefined' && powerLineSet.has(getTileId(row, col)),
    sign: (row, col) => typeof hasDistrictSignAt === 'function' && hasDistrictSignAt(row, col),
  };
}

// A tile resumed: whatever stands on it taken away, a road taken up (as the bulldozer does: main.js).
function resumeAirportEstateTile(scene, row, col) {
  if (typeof removeDistrictSignAt === 'function') removeDistrictSignAt(scene, row, col);
  if (typeof removePowerLineAt === 'function') removePowerLineAt(scene, row, col);
  if (typeof removeBuilding === 'function') removeBuilding(scene, row, col, { refreshInfrastructure: false });
  if (typeof removeTree === 'function') removeTree(scene, row, col);
  if (typeof removeDebris === 'function') removeDebris(scene, row, col);
  if (typeof removeBusStopsAt === 'function') removeBusStopsAt(scene, row, col);
  if (typeof mapData !== 'undefined' && typeof ROAD !== 'undefined' && mapData[row]?.[col] === ROAD) {
    if (typeof roadTileCount !== 'undefined') roadTileCount = Math.max(0, roadTileCount - 1);
    const height = typeof getTileHeight === 'function' ? getTileHeight(row, col) : 0;
    mapData[row][col] = height > 0 ? HILL : GROUND;
    if (typeof reconcileSurfaceTerrainFromHeight === 'function') reconcileSurfaceTerrainFromHeight(row, col, 2);
    if (typeof refreshTileArea === 'function') refreshTileArea(scene, row, col);
    if (typeof markTrafficNetworkDirty === 'function') markTrafficNetworkDirty([{ row, col }]);
  }
}

// The land taken: resumed and filled in, the news told. `land`: analyseAirportEstateLand's answer.
function takeAirportEstateLand(scene, land, { quiet = false } = {}) {
  land.resume.forEach(({ row, col }) => resumeAirportEstateTile(scene, row, col));
  land.sea.forEach(({ row, col }) => { if (typeof setTileType === 'function') setTileType(scene, row, col, GROUND); });
  if (land.sea.length && typeof ferryNetworkRevision !== 'undefined') ferryNetworkRevision += 1;
  if (land.resume.length || land.sea.length) {
    if (typeof invalidateBuildingCountCache === 'function') invalidateBuildingCountCache();
    if (typeof markPowerGridDirty === 'function') markPowerGridDirty();
    if (typeof refreshInfrastructureEffects === 'function') refreshInfrastructureEffects(scene);
    if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  }
  if (!quiet) tellAirportEstateLandNews(land);
}

function tellAirportEstateLandNews(land) {
  if (typeof city === 'undefined') return;
  const year = Math.floor(Number(city.year) || 0);
  const month = Math.floor(Number(city.month) || 1);
  if (land.sea.length && typeof addCityNews === 'function') {
    addCityNews(`【填海】機場擴建填海 ${land.sea.length} 格，工程費 $${land.reclaim.toLocaleString()}`);
  }
  if (!land.buildings.size && !land.roads) return;
  const money = `$${land.compensation.toLocaleString()}`;
  const headline = land.buildings.size
    ? `【收地】機場擴建收回 ${land.buildings.size} 幢樓宇　政府賠償${money}`
    : `【收地】機場擴建封路改道　${land.roads} 格道路收回`;
  if (typeof addCityNews === 'function') addCityNews(headline);
  if (typeof addForumPost !== 'function' || !land.buildings.size) return;
  addForumPost({
    headline,
    body: [
      `政府今日刊憲，為機場擴建收回 ${land.buildings.size} 幢樓宇同附近土地，賠償合共${money}。`,
      '受影響居民同商戶要喺限期前遷出，當局話會按現行機制安置同補償。',
      '有關注組批評收地程序太急，要求政府交代擴建規模同環境影響。',
    ],
    source: 'local',
    social: {
      likes: 800,
      laughs: 1500,
      angry: 6200,
      commentCount: 2400,
      shares: 1300,
      comments: [
        { author: '老街坊', text: '住咗三十幾年，話收就收……賠償夠唔夠搬屋都唔知 😢' },
        { author: '飛機迷', text: '機場擴建係好事，多啲航線先有得揀！✈️' },
        { author: '地產佬', text: '附近樓價又要郁喇，噪音都會多咗' },
        { author: '香城納稅人', text: `${money}賠償，希望唔好又超支` },
      ],
    },
  }, {
    id: `airport-land-resumption-${year}-${month}-${land.buildings.size}`,
    category: '城中熱話',
    author: '香城討論區',
    outcome: 'resumption',
    year,
    month,
  });
}

// ── the 機場規劃 request ─────────────────────────────────────────────────────────────────────────────
// What the airport is to have once the drag is done: { runways, terminals } in all, set in the dialog.
let airportEstateRequest = null;

// What the dialog starts from: a new airport one runway and T1; one built a runway more and three terminals
// (two once it has three runways).
function getDefaultAirportEstateRequest(estate = getAirportEstate()) {
  if (!estate) return { runways: 1, terminals: 1 };
  const sum = summarizeAirportEstateState(estate);
  return sum.runways < AIRPORT_ESTATE_MAX_RUNWAYS
    ? { runways: sum.runways + 1, terminals: sum.terminals + 3 }
    : { runways: sum.runways, terminals: sum.terminals + 2 };
}

function getAirportEstateRequest() {
  const estate = getAirportEstate();
  const have = estate ? summarizeAirportEstateState(estate) : { runways: 0, terminals: 0 };
  const request = airportEstateRequest || getDefaultAirportEstateRequest(estate);
  return {
    runways: Math.max(Math.max(1, have.runways), Math.min(AIRPORT_ESTATE_MAX_RUNWAYS, Math.round(Number(request.runways) || 1))),
    terminals: Math.max(Math.max(1, have.terminals), Math.round(Number(request.terminals) || 1)),
  };
}

function setAirportEstateRequest(request) {
  airportEstateRequest = request ? { runways: request.runways, terminals: request.terminals } : null;
}

// What a request comes to on the least land (for the dialog): the plan of a drag along T1's side (or the other
// when T1's side is full), or of a new airport's smallest site. `max` terminals: on runways 36 long.
function previewAirportEstateRequest(request, estate = getAirportEstate()) {
  const rectFor = (current, extraRows, longer = 0) => {
    if (!current) {
      const groupsDepth = [0, 8, 20][Math.max(0, Math.min(2, (request.runways || 1) - 1))];
      return { r0: 0, c0: 0, r1: AIRPORT_ESTATE_COLS + groupsDepth - 1, c1: AIRPORT_ESTATE_COLS + longer - 1 };
    }
    const b = current.bounds;
    const north = current.groups.filter((g) => g.side < 0).length < 2;
    const p = extraRows ? (north ? b.pMin - 1 : b.pMax + 1) : b.pMin;
    const a = airportEstateFrameTile(airportEstateFrameOf(current), p, b.qMin);
    const z = airportEstateFrameTile(airportEstateFrameOf(current), p, b.qMax + longer);
    return { r0: a.row, c0: a.col, r1: z.row, c1: z.col };
  };
  const have = estate ? summarizeAirportEstateState(estate) : { runways: 0, terminals: 0 };
  const extra = Math.max(0, (request.runways || 1) - have.runways);
  const plan = planAirportEstate(estate, request, rectFor(estate, extra));
  const length = estate ? estate.bounds.qMax - estate.bounds.qMin + 1 : AIRPORT_ESTATE_COLS;
  const most = planAirportEstate(estate, { ...request, terminals: 999 }, rectFor(estate, extra, AIRPORT_ESTATE_MAX_LENGTH - length));
  return { plan, max: most.reason === 'terminals' ? most.max : (most.summary?.terminals || request.terminals) };
}

// ── the drag ────────────────────────────────────────────────────────────────────────────────────────────
// What a drag from `start` to `end` would do with the 機場區 tool, in the city as it stands: the plan, the land
// it takes and what that costs ({ site, plan, summary, cost, newTiles, land, blocked, grown, reason } - reason the
// words of what stops it, '' if nothing does; the treasury is asked at the commit).
function getAirportEstateDrag(start, end) {
  if (!(typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked())) {
    return { site: null, blocked: [], reason: airportEstateUiT('airportEstate.locked', '機場區要立法會通過【我愛玫瑰園計劃】先做得。') };
  }
  const estate = getAirportEstate();
  const request = getAirportEstateRequest();
  const plan = planAirportEstate(estate, request, { r0: start.row, c0: start.col, r1: end.row, c1: end.col });
  if (!plan.ok) return { site: null, plan, blocked: [], reason: describeAirportEstatePlanReason(plan) };
  const site = airportEstateBoundsRect(plan.frame, plan.bounds);
  const inOld = (row, col) => !!estate && row >= estate.row && row < estate.row + estate.rows && col >= estate.col && col < estate.col + estate.cols;
  const newTiles = [];
  for (let r = site.row; r < site.row + site.rows; r++) for (let c = site.col; c < site.col + site.cols; c++) if (!inOld(r, c)) newTiles.push({ row: r, col: c });
  // and the cells the new works take on the land there already (terminals in a band's free frontage)
  const items = getAirportEstateStageItemsOnMap(plan.frame, plan.stages);
  const cells = [...newTiles];
  items.tiles.forEach((t) => { if (inOld(t.row, t.col)) cells.push({ row: t.row, col: t.col }); });
  items.lots.forEach((b) => { for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) if (inOld(b.row + r, b.col + c)) cells.push({ row: b.row + r, col: b.col + c }); });
  const land = analyseAirportEstateLand(cells);
  const cost = plan.firstCost + land.compensation + land.reclaim;
  const reason = land.blocked.length ? describeAirportEstateBlocked(land.blocked) : '';
  return { site, plan, summary: plan.summary, cost, newTiles, land, blocked: land.blocked, items, grown: !!estate, reason };
}

function describeAirportEstatePlanReason(plan) {
  if (plan.reason === 'small') {
    return airportEstateUiT('airportEstate.small', '機場區最少要 12×12 格（而家 {rows}×{cols}），長嗰邊係跑道。', { rows: plan.rows, cols: plan.cols });
  }
  if (plan.reason === 'apart') return airportEstateUiT('airportEstate.apart', '加建地要貼住機場：由機場邊拖出去。');
  if (plan.reason === 'side') return airportEstateUiT('airportEstate.side', '加跑道要喺機場兩條長邊其中一邊劃加建地。');
  if (plan.reason === 'terminals') {
    return airportEstateUiT('airportEstate.terminalsMax', '跑道最長 36 格，最多起到 {max} 座客運大樓：喺規劃窗減少客運大樓，或者加跑道。', { max: plan.max });
  }
  return airportEstateUiT('airportEstate.nothing', '規劃同而家一樣：加跑道或者客運大樓先有嘢起。');
}

function describeAirportEstateBlocked(blocked) {
  const why = (w) => blocked.filter((b) => b.why === w).length;
  if (why('edge')) return airportEstateUiT('airportEstate.edge', '加建地出咗地圖：揀另一邊，或者少啲跑道。');
  if (why('slope')) return airportEstateUiT('airportEstate.slope', '加建地有 {count} 格斜坡：機場要平地，先將佢整平。', { count: why('slope') });
  return airportEstateUiT('airportEstate.works', '加建地有 {count} 格係鐵路、碼頭、隧道、橋或者避風塘：政府唔會收，揀另一個位。', { count: blocked.length });
}

// The drag's summary, for its label and the phone's status line.
function describeAirportEstateDrag(drag) {
  if (!drag?.site) return drag?.reason || '';
  const s = drag.summary;
  const vars = {
    runways: s.runways, terminals: s.terminals, gates: s.gates, daily: s.daily, length: s.length,
    addRunways: s.addRunways, addTerminals: s.addTerminals, cost: Number(drag.cost || 0).toLocaleString(),
  };
  const lines = [drag.grown
    ? airportEstateUiT('airportEstate.dragGrow', '機場擴建：加 {addRunways} 條跑道、{addTerminals} 座客運大樓 → {runways} 條跑道、{terminals} 座客運大樓（{gates} 個閘口），每條航線每日最多 {daily} 班；${cost}', vars)
    : airportEstateUiT('airportEstate.dragNew', '新機場：{runways} 條跑道（長 {length} 格）、{terminals} 座客運大樓（{gates} 個閘口），每條航線每日最多 {daily} 班；第一期 ${cost}', vars)];
  const land = drag.land;
  if (land?.compensation) lines.push(airportEstateUiT('airportEstate.dragResume', '收地：{buildings} 幢樓、{roads} 格路，賠償 ${amount}', { buildings: land.buildings.size, roads: land.roads, amount: land.compensation.toLocaleString() }));
  if (land?.reclaim) lines.push(airportEstateUiT('airportEstate.dragReclaim', '填海：{count} 格，${amount}', { count: land.sea.length, amount: land.reclaim.toLocaleString() }));
  if (drag.plan?.summary?.addMediums) lines.push(airportEstateUiT('airportEstate.dragMediums', '地夠大：{count} 座起大型客運大樓（3 個閘口）', { count: drag.plan.summary.addMediums }));
  if (drag.reason) lines.push(drag.reason);
  return lines.join('\n');
}

// The 機場區 drag let go: the land taken and the first works started. A click (no drag) opens the 機場規劃.
function commitAirportEstateDrag(scene, start, end) {
  if (!scene || !start || !end) return false;
  if (start.row === end.row && start.col === end.col) {
    if (typeof openAirportEstatePlanDialog === 'function' && typeof document !== 'undefined') openAirportEstatePlanDialog();
    else if (typeof showToast === 'function') showToast(airportEstateUiT('airportEstate.dragHint', '先揀跑道同客運大樓數目，再拖出機場區或者加建地。'), 'info');
    return false;
  }
  const drag = getAirportEstateDrag(start, end);
  if (!drag.site || drag.reason) {
    if (typeof showToast === 'function') showToast(drag.reason, 'warning');
    return false;
  }
  if (drag.cost > 0 && !spendBudget(drag.cost)) {
    if (typeof showToast === 'function') showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }
  takeAirportEstateLand(scene, drag.land);
  drag.newTiles.forEach((tile) => prepareAirportEstateTile(scene, tile.row, tile.col));
  const plan = drag.plan;
  const old = getAirportEstate();
  const stages = plan.stages.map((stage, i) => ({ ...stage, paid: i === 0, started: false, built: 0 }));
  const next = finishAirportEstateState({
    v: 2,
    axis: plan.frame.axis,
    origin: { ...plan.frame.origin },
    bounds: plan.bounds,
    groups: plan.groups,
    stages: [...(old?.stages || []), ...stages],
    lastBuildMonth: old ? old.lastBuildMonth : -1,
    blocked: 0,
    overrun: old?.overrun,
    revision: (old?.revision || 0) + 1,
  });
  city.airportEstate = Object.defineProperty(next, '__normalized', { value: true, enumerable: false });
  setAirportEstateRequest(null);
  // the first works start at once; the rest a month at a time
  startAirportEstateStage(scene, next, next.stages.length - stages.length, { paidAlready: true });
  if (typeof showToast === 'function') {
    showToast(old
      ? airportEstateUiT('airportEstate.grown', '機場擴建動工：新嘅跑道同客運大樓會逐個月落成。')
      : airportEstateUiT('airportEstate.started', '機場動工：跑道、滑行道、停機坪同客運大樓會逐期落成。'), 'success');
  }
  return true;
}

function airportEstateMonth() {
  return typeof getCityMonthIndex === 'function' ? getCityMonthIndex() : Math.floor((Number(city.tick) || 0) / 30);
}

function prepareAirportEstateTile(scene, row, col) {
  if (typeof removeTree === 'function') removeTree(scene, row, col);
  if (typeof zoneMap !== 'undefined' && zoneMap?.[row]?.[col] && zoneMap[row][col] !== ZONE_NONE && typeof removeZoneOverlay === 'function') removeZoneOverlay(scene, row, col);
}

// Every tile and lot `stages` put on the map: { tiles: [{row, col, kind}], lots: [{row, col, size, type, turn}] }.
function getAirportEstateStageItemsOnMap(frame, stages) {
  const tiles = []; const lots = [];
  (stages || []).forEach((stage) => (stage.slots || []).forEach((slot) => {
    const items = getAirportEstateSlotItems(slot);
    items.tiles.forEach((t) => tiles.push({ ...airportEstateFrameTile(frame, t.row, t.col), kind: t.kind }));
    items.buildings.forEach((b) => lots.push({ ...airportEstateFrameLot(frame, b.row, b.col, b.size), size: b.size, type: b.type, turn: airportEstateFrameArtTurn(frame, b.turn) }));
  }));
  return { tiles, lots };
}

// The map tiles a stage's works take.
function getAirportEstateStageLand(estate, stage) {
  const { tiles, lots } = getAirportEstateStageItemsOnMap(estate, [stage]);
  const out = new Map();
  tiles.forEach((t) => out.set(`${t.row}:${t.col}`, { row: t.row, col: t.col }));
  lots.forEach((b) => { for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) out.set(`${b.row + r}:${b.col + c}`, { row: b.row + r, col: b.col + c }); });
  return [...out.values()];
}

// A stage's works begin: what has come onto their land since resumed (the reclaimed sea is land by now), the
// works paid unless they were with the drag, the 三跑 overrun rolled; then the first phase. Waits (false) on land
// the airport cannot take or a treasury that cannot pay.
function startAirportEstateStage(scene, estate, index, { paidAlready = false } = {}) {
  const stage = estate.stages[index];
  if (!stage || stage.started) return false;
  const month = airportEstateMonth();
  const land = analyseAirportEstateLand(getAirportEstateStageLand(estate, stage));
  estate.blocked = land.blocked.length;
  if (land.blocked.length) {
    if (estate.blockedNoticeMonth !== month && typeof showToast === 'function') {
      estate.blockedNoticeMonth = month;
      showToast(airportEstateUiT('airportEstate.expansionBlocked', '機場區有 {count} 格係鐵路、碼頭或者橋：清走先可以開始{works}工程。',
        { count: land.blocked.length, works: describeAirportEstateStageName(stage) }), 'warning');
    }
    return false;
  }
  const cost = (stage.paid || paidAlready ? 0 : stage.cost) + land.compensation + land.reclaim;
  if (cost > 0 && !spendBudget(cost)) {
    if (estate.fundsNoticeMonth !== month && typeof showToast === 'function') {
      estate.fundsNoticeMonth = month;
      showToast(airportEstateUiT('airportEstate.waitingFunds', '{works}工程要 ${cost}：庫房夠錢就會動工。', { works: describeAirportEstateStageName(stage), cost: cost.toLocaleString() }), 'info');
    }
    return false;
  }
  if (land.resume.length || land.sea.length) takeAirportEstateLand(scene, land, { quiet: !land.buildings.size && !land.sea.length });
  stage.paid = true;
  stage.started = true;
  estate.blocked = 0;
  if (!paidAlready && typeof showToast === 'function') {
    if (stage.kind === 'runway') {
      showToast(airportEstateUiT(`airportEstate.level${Math.min(3, Math.max(2, stage.order))}`, stage.order >= 3 ? '三跑系統動工：第三條跑道同大型控制塔會逐期落成。' : '北跑道動工：第二條跑道同新客運大樓會逐期落成。'), 'success');
    } else showToast(airportEstateUiT('airportEstate.extendStarted', '機場擴建動工：跑道加長同新客運大樓會逐期落成。'), 'success');
  }
  if (stage.kind === 'runway' && stage.order === 3) {
    const icac = typeof isPolicyActive === 'function' && isPolicyActive('icac');
    const roll = rollAirportThirdRunwayOverrun(Math.random, icac, stage.cost);
    if (roll.overrun) applyAirportThirdRunwayOverrun(estate, roll.amount);
  }
  return buildNextAirportEstateSlot(scene);
}

function describeAirportEstateStageName(stage) {
  if (stage.kind === 'extend') return airportEstateUiT('airportEstate.works.extend', '機場擴建');
  return getAirportEstateRunwayName(stage.order);
}

// One phase of the works going on: its tiles laid and its buildings raised, free (the works were paid for).
// A tile something has since taken is left out.
function buildNextAirportEstateSlot(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  const estate = getAirportEstate();
  if (!estate || !scene) return false;
  const index = getAirportEstateStageIndex(estate);
  const stage = estate.stages[index];
  if (!stage || !stage.started || stage.built >= stage.slots.length) return false;
  const { tiles, buildings } = getAirportEstateSlotItems(stage.slots[stage.built]);
  let laid = 0;
  tiles.forEach((tile) => {
    const { row, col } = airportEstateFrameTile(estate, tile.row, tile.col);
    if (!airportEstateTileFree(row, col)) return;
    prepareAirportEstateTile(scene, row, col);
    getAirfieldState().tiles[`${row}:${col}`] = tile.kind;
    laid += 1;
  });
  if (laid && typeof onAirfieldChanged === 'function') onAirfieldChanged(scene);
  buildings.forEach((b) => {
    const { row, col } = airportEstateFrameLot(estate, b.row, b.col, b.size);
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) prepareAirportEstateTile(scene, row + r, col + c);
    placeInfraBuilding(scene, row, col, b.type, null, { estate: true, artTurn: airportEstateFrameArtTurn(estate, b.turn) });
  });
  stage.built += 1;
  estate.lastBuildMonth = airportEstateMonth();
  return true;
}

// Monthly: the next phase, or the next works once their land is clear and the treasury can pay for them.
function growAirportEstate(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  const estate = getAirportEstate();
  if (!estate || !scene) return false;
  const month = airportEstateMonth();
  if (month <= estate.lastBuildMonth) return false;
  const index = getAirportEstateStageIndex(estate);
  if (index < 0) return false;
  if (!estate.stages[index].started) return startAirportEstateStage(scene, estate, index);
  return buildNextAirportEstateSlot(scene);
}

// 舊機場過渡 (Norton 2026-12-20: 「release 之後現有機場無縫轉至第一版機場」): a saved city's old airport (the
// one-building 機場, with any 客運大樓 B or second runway beside it) becomes the planned airport's first runway,
// built in full and free, its routes kept. It goes where a 12 x 12 site covers the old lot and nothing else
// stands; if none does, the old airport stays as it was. Pure: the 12 x 12 corner to use, or null.
// `lots`: the old airport's buildings' lots { row, col, rows, cols }; `tileOk(row, col)`: the tile is clear
// land if the old buildings went (they themselves are on `lots`).
function pickLegacyAirportEstateSite(lots, tileOk, size = AIRPORT_ESTATE_COLS) {
  const airport = lots[0];
  if (!airport) return null;
  const onLot = (r, c) => lots.some((l) => r >= l.row && r < l.row + l.rows && c >= l.col && c < l.col + l.cols);
  const fits = (row, col) => {
    for (let r = row; r < row + size; r++) for (let c = col; c < col + size; c++) {
      if (!onLot(r, c) && !tileOk(r, c)) return false;
    }
    return true;
  };
  // the old airport's own corner first, then the nearest that still covers its lot
  const tries = [];
  for (let dr = 0; dr <= Math.max(0, size - airport.rows); dr++) {
    for (let dc = 0; dc <= Math.max(0, size - airport.cols); dc++) tries.push([airport.row - dr, airport.col - dc, dr + dc]);
  }
  tries.sort((a, b) => a[2] - b[2]);
  const hit = tries.find(([row, col]) => fits(row, col));
  return hit ? { row: hit[0], col: hit[1] } : null;
}

const LEGACY_AIRPORT_TYPES = Object.freeze(['airport', 'airport_terminal', 'airport_runway']);

// The old airport's pictures once it has gone, unless a building still standing draws from them: the
// browser holds only what the city shows (a phone's memory - memory-budget.js) and fetches them again for
// a later city that has an old airport. The desktop app loads its fixed art once and keeps it.
function releaseLegacyAirportTextures(scene, records) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform !== 'web' || !scene?.textures || !Array.isArray(records)) return [];
  const keyOf = (record) => {
    if (!record) return '';
    const sprite = record.spriteKey || (typeof deriveFallbackSpriteKey === 'function' ? deriveFallbackSpriteKey(record) : '');
    return typeof getSpriteBuildingTextureKey === 'function' ? getSpriteBuildingTextureKey(sprite) : sprite;
  };
  const inUse = new Set(Object.values(typeof buildingData !== 'undefined' && buildingData ? buildingData : {}).map(keyOf));
  const released = [];
  new Set(records.map(keyOf)).forEach((key) => {
    if (!key || inUse.has(key) || !scene.textures.exists(key)) return;
    scene.textures.remove(key);
    released.push(key);
  });
  return released;
}

function convertLegacyAirportToEstate(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  if (!scene || typeof buildingData === 'undefined' || !buildingData || getAirportEstate()) return false;
  const lots = [];
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!LEGACY_AIRPORT_TYPES.includes(record?.type)) return;
    const [row, col] = id.split(':').map(Number);
    const lot = { row, col, rows: Number(record.footprintRows) || 1, cols: Number(record.footprintCols) || 1, type: record.type };
    if (record.type === 'airport') lots.unshift(lot); else lots.push(lot);
  });
  if (!lots.length || lots[0].type !== 'airport') return false;
  const tileOk = (row, col) => isInsideMap(row, col) && airportEstateTileFree(row, col);
  const site = pickLegacyAirportEstateSite(lots, tileOk);
  if (!site) return false;
  // the routes as they were (with no airport between the old going and the new laid, they would be cut to nothing)
  const routes = city.airportRoutes ? JSON.parse(JSON.stringify(city.airportRoutes)) : null;
  // the old buildings go (no refund: the new airport is free), then the first runway is laid in full
  const oldRecords = lots.map((lot) => buildingData[`${lot.row}:${lot.col}`]).filter(Boolean);
  lots.forEach((lot) => { if (typeof removeBuilding === 'function') removeBuilding(scene, lot.row, lot.col); delete buildingData[`${lot.row}:${lot.col}`]; });
  if (typeof invalidateBuildingCountCache === 'function') invalidateBuildingCountCache();
  releaseLegacyAirportTextures(scene, oldRecords);
  city.airportEstate = {
    row: site.row, col: site.col, rows: AIRPORT_ESTATE_COLS, cols: AIRPORT_ESTATE_COLS, axis: 'col',
    level: 1, built: [0, 0, 0], lastBuildMonth: -1, blocked: 0,
  };
  while (buildNextAirportEstateSlot(scene)) { /* the first runway, whole */ }
  getAirportEstate().lastBuildMonth = airportEstateMonth();
  if (routes) { city.airportRoutes = routes; city.airportRoutesSeeded = true; }
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.legacyConverted', '舊機場已經升級做機場區第一期：南跑道同一號客運大樓，航線照舊。用機場區工具揀加跑道，再喺機場邊劃加建地就可以擴建。'), 'success');
  }
  return true;
}

// The planned airport stands in for the old one wherever the city asks whether it has an airport (its
// effects, the medals, the chapters, the council's motions): 1 once its site is marked, else 0.
function getAirportEstateAirportCount() {
  return getAirportEstate() ? 1 : 0;
}

// The planned airport's middle (the shops and offices near an airport do better): [] without one.
function getAirportEstateCatalystLocations() {
  const estate = getAirportEstate();
  if (!estate) return [];
  return [{ row: estate.row + (estate.rows - 1) / 2, col: estate.col + (estate.cols - 1) / 2 }];
}

function isInsideAirportEstateSite(site, row, col) {
  return !!site && row >= site.row && row < site.row + site.rows && col >= site.col && col < site.col + site.cols;
}

// Whether (row, col) is on the airport's land (its inspect panel opens there; its paving is kept up as the airport's).
function isAirportEstateTile(row, col) {
  return isInsideAirportEstateSite(getAirportEstate(), row, col);
}

function buildAirportEstateInspectHtml() {
  const estate = getAirportEstate();
  if (!estate) return '';
  const sum = summarizeAirportEstateState(estate);
  const length = estate.bounds.qMax - estate.bounds.qMin + 1;
  const built = getAirportEstateBuiltCounts(estate);
  const lines = [
    airportEstateUiT('airportEstate.inspect.site', '機場區：{rows}×{cols} 格，跑道長 {length} 格', { rows: estate.rows, cols: estate.cols, length }),
    airportEstateUiT('airportEstate.inspect.plan', '{runways} 條跑道，{terminals} 座客運大樓，{gates} 個閘口', sum),
    airportEstateUiT('airportEstate.inspect.runways', '跑道：{names}', {
      names: estate.groups.slice(0, Math.max(1, built.runways)).map((g) => getAirportEstateRunwayName(g.order)).join('、'),
    }),
    airportEstateUiT('airportEstate.inspect.daily', '每條航線每日最多 {count} 班', { count: getAirportEstateDailyCap() }),
  ];
  const index = getAirportEstateStageIndex(estate);
  const stage = estate.stages[index];
  if (stage?.started) {
    lines.push(airportEstateUiT('airportEstate.inspect.progress', '{works}工程進度：{done}／{total} 期', {
      works: describeAirportEstateStageName(stage), done: stage.built, total: stage.slots.length,
    }));
  } else if (stage) {
    lines.push(estate.blocked
      ? airportEstateUiT('airportEstate.inspect.blocked', '機場區有 {count} 格被佔用，清走先可以動工', { count: estate.blocked })
      : airportEstateUiT('airportEstate.inspect.nextCost', '{works}下個月動工（庫房夠錢就開），工程費 ${cost}', { works: describeAirportEstateStageName(stage), cost: (stage.paid ? 0 : stage.cost).toLocaleString() }));
  } else {
    lines.push(airportEstateUiT('airportEstate.inspect.done', '全部落成'));
  }
  if (estate.overrun) {
    lines.push(airportEstateUiT('airportEstate.inspect.overrun', '三跑超支：${amount}（政府庫房支付）', { amount: estate.overrun.toLocaleString() }));
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const button = `<button class="insp-action-btn" type="button" onclick="openAirportEstatePlanDialog({ takeTool: true })">${esc(airportEstateUiT('airportEstate.inspect.expand', '擴建機場'))}</button>`;
  return `<div class="inspect-section airport-estate-section">${lines.map((line) => `<div>${esc(line)}</div>`).join('')}${button}</div>`;
}

// ── 機場規劃: what the airport is to have, said before the land is dragged ──────────────────────────────
function openAirportEstatePlanDialog({ takeTool = false } = {}) {
  if (typeof document === 'undefined') return false;
  if (!(typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked())) {
    if (typeof showToast === 'function') showToast(airportEstateUiT('airportEstate.locked', '機場區要立法會通過【我愛玫瑰園計劃】先做得。'), 'warning');
    return false;
  }
  if (takeTool) takeUpAirportEstateTool();
  let dialog = document.getElementById('airport-plan-dialog');
  if (!dialog) {
    dialog = document.createElement('div');
    dialog.id = 'airport-plan-dialog';
    dialog.className = 'sim-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.innerHTML = `
      <div class="dialog-overlay" data-airport-plan-close></div>
      <div class="dialog-box airport-plan-box">
        <div class="dialog-title-bar"><span data-airport-plan-title></span><button class="dialog-close-btn" type="button" data-airport-plan-close>✕</button></div>
        <div class="dialog-body">
          <div class="airport-plan-row"><span data-airport-plan-label="runways"></span><span class="airport-plan-choices" data-airport-plan-runways></span></div>
          <div class="airport-plan-row"><span data-airport-plan-label="terminals"></span><span class="airport-plan-stepper"><button type="button" data-airport-plan-step="-1">−</button><b data-airport-plan-terminals></b><button type="button" data-airport-plan-step="1">＋</button></span></div>
          <div class="airport-plan-summary" data-airport-plan-summary></div>
          <ul class="airport-plan-notes" data-airport-plan-notes></ul>
        </div>
        <div class="dialog-footer"><button class="dialog-cancel-btn" type="button" data-airport-plan-close></button><button class="dialog-ok-btn" type="button" data-airport-plan-ok></button></div>
      </div>`;
    document.body.appendChild(dialog);
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-airport-plan-close]')) { dialog.style.display = 'none'; return; }
      if (event.target.closest('[data-airport-plan-ok]')) {
        dialog.style.display = 'none';
        takeUpAirportEstateTool();
        if (typeof showToast === 'function') showToast(airportEstateUiT(getAirportEstate() ? 'airportEstate.dragHintGrow' : 'airportEstate.dragHintNew',
          getAirportEstate() ? '喺機場長邊拖出加建地加跑道，或者向跑道尾拖長加客運大樓。' : '拖出機場區：最少 12×12 格，長嗰邊係跑道。'), 'info');
        return;
      }
      const runway = event.target.closest('[data-airport-plan-runway]');
      if (runway && !runway.disabled) {
        const request = getAirportEstateRequest();
        const runways = Number(runway.dataset.airportPlanRunway);
        const have = getAirportEstate() ? summarizeAirportEstateState(getAirportEstate()) : { runways: 0, terminals: 0 };
        // (a runway more comes with three terminals, as the old 北跑道 did)
        const terminals = Math.max(request.terminals + 3 * (runways - request.runways), Math.max(1, have.terminals));
        setAirportEstateRequest({ runways, terminals });
        renderAirportEstatePlanDialog(dialog);
        return;
      }
      const step = event.target.closest('[data-airport-plan-step]');
      if (step && !step.disabled) {
        const request = getAirportEstateRequest();
        setAirportEstateRequest({ ...request, terminals: request.terminals + Number(step.dataset.airportPlanStep) });
        renderAirportEstatePlanDialog(dialog);
      }
    });
  }
  renderAirportEstatePlanDialog(dialog);
  dialog.style.display = 'flex';
  return true;
}

function renderAirportEstatePlanDialog(dialog) {
  const estate = getAirportEstate();
  const have = estate ? summarizeAirportEstateState(estate) : { runways: 0, terminals: 0 };
  const request = getAirportEstateRequest();
  const { plan, max } = previewAirportEstateRequest(request, estate);
  // (a request past what fits is brought back to it)
  if (request.terminals > max && max >= Math.max(1, have.terminals)) {
    setAirportEstateRequest({ ...request, terminals: max });
    renderAirportEstatePlanDialog(dialog);
    return;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  dialog.querySelector('[data-airport-plan-title]').textContent = estate
    ? airportEstateUiT('airportEstate.plan.titleGrow', '機場擴建') : airportEstateUiT('airportEstate.plan.titleNew', '規劃新機場');
  dialog.querySelector('[data-airport-plan-label="runways"]').textContent = airportEstateUiT('airportEstate.plan.runways', '跑道');
  dialog.querySelector('[data-airport-plan-label="terminals"]').textContent = airportEstateUiT('airportEstate.plan.terminals', '客運大樓');
  dialog.querySelector('[data-airport-plan-runways]').innerHTML = [1, 2, 3].map((n) => {
    const disabled = n < Math.max(1, have.runways);
    const label = n <= have.runways ? airportEstateUiT('airportEstate.plan.runwayHave', '{count} 條（已有）', { count: n }) : airportEstateUiT('airportEstate.plan.runwayCount', '{count} 條', { count: n });
    return `<button type="button" class="airport-plan-choice${n === request.runways ? ' is-active' : ''}" data-airport-plan-runway="${n}"${disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  }).join('');
  dialog.querySelector('[data-airport-plan-terminals]').textContent = have.terminals
    ? airportEstateUiT('airportEstate.plan.terminalCountHave', '{count} 座（已有 {have}）', { count: request.terminals, have: have.terminals })
    : airportEstateUiT('airportEstate.plan.terminalCount', '{count} 座', { count: request.terminals });
  dialog.querySelector('[data-airport-plan-step="-1"]').disabled = request.terminals <= Math.max(1, have.terminals);
  dialog.querySelector('[data-airport-plan-step="1"]').disabled = request.terminals >= max;
  const summary = dialog.querySelector('[data-airport-plan-summary]');
  if (plan.ok) {
    const s = plan.summary;
    const vars = { ...s, cost: plan.firstCost.toLocaleString(), total: plan.totalCost.toLocaleString(), depth: s.depth, length: s.length };
    summary.innerHTML = [
      airportEstateUiT('airportEstate.plan.result', '{runways} 條跑道、{terminals} 座客運大樓（最少 {gates} 個閘口），每條航線每日最多 {daily} 班', vars),
      estate
        ? airportEstateUiT('airportEstate.plan.landGrow', '加建地：貼住機場長邊或者跑道尾劃；機場會變成 {depth}×{length} 格', vars)
        : airportEstateUiT('airportEstate.plan.landNew', '要劃最少 {depth}×{length} 格嘅地', vars),
      airportEstateUiT('airportEstate.plan.cost', '工程費 ${total}（第一期 ${cost}；未計收地同填海）', vars),
    ].map((line) => `<div>${esc(line)}</div>`).join('');
  } else summary.innerHTML = `<div>${esc(describeAirportEstatePlanReason(plan))}</div>`;
  dialog.querySelector('[data-airport-plan-notes]').innerHTML = [
    airportEstateUiT('airportEstate.plan.noteSide', '新跑道加喺機場兩條長邊任何一邊：喺嗰邊拖出加建地'),
    airportEstateUiT('airportEstate.plan.noteSize', '地拉得大啲，客運大樓會起大型（3 個閘口）；地細就起細型（2 個閘口）；位唔夠會自動加長跑道'),
    airportEstateUiT('airportEstate.plan.noteLand', '加建地有樓或者路會收地（政府賠償），有海就填海'),
  ].map((line) => `<li>${esc(line)}</li>`).join('');
  dialog.querySelector('[data-airport-plan-ok]').textContent = airportEstateUiT('airportEstate.plan.ok', '劃地');
  dialog.querySelector('[data-airport-plan-ok]').disabled = !plan.ok && plan.reason !== 'side' && plan.reason !== 'apart';
  dialog.querySelector('.dialog-cancel-btn').textContent = airportEstateUiT('airportEstate.plan.cancel', '取消');
}

// The 機場區 tool taken up (the inspect panel's 擴建機場, the dialog's 劃地), on the desktop menu or the phone.
function takeUpAirportEstateTool() {
  if (typeof selectedTool !== 'undefined' && selectedTool === 'airfield-estate') return;
  if (typeof mobileSelectTool === 'function' && typeof isTouchUiProfile === 'function' && isTouchUiProfile()) { mobileSelectTool('airfield-estate', { quiet: true }); return; }
  const button = typeof document !== 'undefined' ? document.querySelector('#tool-menu [data-tool="airfield-estate"]') : null;
  if (button) { airportEstateDialogQuiet = true; try { button.click(); } finally { airportEstateDialogQuiet = false; } }
}
let airportEstateDialogQuiet = false;

// ── the previews ─────────────────────────────────────────────────────────────────────────────────────
const AIRPORT_ESTATE_PREVIEW_COLORS = Object.freeze({ R: 0x30363d, T: 0xe0b84c, A: 0xc3c9d0, site: 0x5fc9b8, lot: 0xffffff, blocked: 0xe04b49, sea: 0x4aa3df, resume: 0xf0a030 });

function airportEstateDiamond(scene, g, row, col, color, alpha) {
  if (typeof getTileFaceGeometry !== 'function' || !isInsideMap(row, col)) return;
  const geom = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
  g.fillStyle(color, alpha);
  g.beginPath();
  [geom.top, geom.right, geom.bottom, geom.left].forEach((pt, i) => (i ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y)));
  g.closePath();
  g.fillPath();
}

// The outline of a rectangle of tiles, as the zones' (placement-previews.js drawZoneSelectionPreview).
function airportEstateOutline(scene, g, rect, color, width = 2, alpha = 0.95) {
  if (typeof getTileFaceVertices !== 'function') return;
  const r1 = rect.row + rect.rows - 1; const c1 = rect.col + rect.cols - 1;
  const vertices = [[rect.row, rect.col], [rect.row, c1], [r1, rect.col], [r1, c1]]
    .flatMap(([r, c]) => getTileFaceVertices(r, c, scene.offsetX, scene.offsetY, TILE_WIDTH / 2, TILE_HEIGHT / 2));
  let north = vertices[0]; let east = vertices[0]; let south = vertices[0]; let west = vertices[0];
  vertices.forEach((pt) => {
    if (pt.y < north.y) north = pt;
    if (pt.x > east.x) east = pt;
    if (pt.y > south.y) south = pt;
    if (pt.x < west.x) west = pt;
  });
  g.lineStyle(width, color, alpha);
  g.beginPath(); g.moveTo(north.x, north.y); g.lineTo(east.x, east.y); g.lineTo(south.x, south.y); g.lineTo(west.x, west.y);
  g.closePath(); g.strokePath();
}

// The works a drag would start, drawn into `g`: the new land (blue where it is filled in, orange where it is
// resumed), the new runways, taxiways and aprons, the buildings' lots, and in red what the airport cannot take.
function drawAirportEstatePlan(scene, g, drag) {
  if (!drag?.site) return;
  const ok = !drag.reason;
  if (ok) drag.newTiles.forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS.site, 0.12));
  (drag.land?.sea || []).forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS.sea, 0.3));
  (drag.land?.resume || []).forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS.resume, 0.4));
  const items = drag.items || { tiles: [], lots: [] };
  items.tiles.forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS[t.kind], t.kind === 'R' ? 0.55 : 0.4));
  items.lots.forEach((b) => airportEstateOutline(scene, g, { row: b.row, col: b.col, rows: b.size, cols: b.size }, AIRPORT_ESTATE_PREVIEW_COLORS.lot, 1.5, 0.75));
  (drag.blocked || []).forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS.blocked, 0.45));
  airportEstateOutline(scene, g, drag.site, ok ? AIRPORT_ESTATE_PREVIEW_COLORS.site : AIRPORT_ESTATE_PREVIEW_COLORS.blocked, 3);
}

// The drag being made (main.js pointermove): the plan, and its summary or what stops it by the pointer.
function drawAirportEstateDragPreview(scene, start, end) {
  const g = scene.zonePreviewGraphic;
  if (!g) return;
  g.clear();
  if (scene.buildingGuideGraphic) scene.buildingGuideGraphic.clear();
  const drag = getAirportEstateDrag(start, end);
  if (drag.site) drawAirportEstatePlan(scene, g, drag);
  else {
    const rect = { row: Math.min(start.row, end.row), col: Math.min(start.col, end.col), rows: Math.abs(end.row - start.row) + 1, cols: Math.abs(end.col - start.col) + 1 };
    airportEstateOutline(scene, g, rect, AIRPORT_ESTATE_PREVIEW_COLORS.blocked, 2);
  }
  if (typeof showUnderseaTunnelPreviewLabel === 'function') showUnderseaTunnelPreviewLabel(scene, end.row, end.col, describeAirportEstateDrag(drag), !!drag.site && !drag.reason);
}

// Before a drag (the tool held over the map): the tile it would start from, and the airport there is outlined.
function drawAirportEstatePlacementPreview(scene, row, col) {
  if (typeof drawFootprintGuide !== 'function') return;
  const estate = getAirportEstate();
  const unlocked = typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked();
  drawFootprintGuide(scene, row, col, 1, 1, unlocked);
  const g = scene.buildingGuideGraphic;
  if (!g || !estate) return;
  airportEstateOutline(scene, g, estate, AIRPORT_ESTATE_PREVIEW_COLORS.site, 3);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, AIRPORT_ESTATE_LEVEL_DEPTHS, AIRPORT_ESTATE_MAX_LENGTH, AIRPORT_ESTATE_MAX_DAILY, AIRPORT_ESTATE_COSTS,
    getAirportEstateSlotItems, getAirportEstateLevelSlots, getAirportEstateChunks, getAirportEstateLevelCount, getAirportEstateLevelCost,
    getAirportEstateFrame, airportEstatePlanTile, airportEstatePlanLot, airportEstateFrameTile, airportEstateFrameLot, airportEstateBoundsRect,
    getAirportEstateGroupShape, planAirportEstate, summarizeAirportEstateState, getAirportEstateDailyFor, normalizeAirportEstate,
    classifyAirportEstateLandTile, analyseAirportEstateLand, rollAirportThirdRunwayOverrun, AIRPORT_ESTATE_RUNWAY_NAMES, pickLegacyAirportEstateSite,
  };
}
