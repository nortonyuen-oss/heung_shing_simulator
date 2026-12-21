'use strict';

// 機場區 (Norton, 2026-12-21: 「2跑3跑太複雜，我想簡單啲，個set自己排位，user劃足夠地方擴建就OK。或者機場可以
// 好似公屋咁，係畫區域既？」; before that, 2026-12-20: 「整個 12x12 嘅機場預設模型，然後整 3 個 level 嘅擴充，
// 好似公共屋村嘅做法」, then 「參考香港機場再佈局」). The housing estates' way (housing-estates.js) for the airport:
// - the player drags out the airport's land, a rectangle, as a 公屋區 is zoned; the runways run along its long side;
// - its depth (the short side) says how many runways it gets: 12 tiles one, 20 two (北跑道), 32 three (三跑), each
//   level starting by itself once the one before is built and the treasury can pay for it (no council votes);
// - its length past 12 makes every runway, taxiway and apron longer, and each 4 tiles more add a small terminal
//   to each level (more gates, more flights a day);
// - the whole airport is planned (runways, taxiways, aprons, terminals and the parts round them) and built a
//   phase a month (分期); dragging again from the airport's land makes it deeper or longer.
// Laid out after 赤鱲角: the runways run parallel along the site, the terminals stand BETWEEN them with an
// apron on each runway's side (T1's north concourses face the second runway, T2 sits between the centre and the
// third, the way 三跑 was built north of the old airport), the landside (car park, fire station, fuel) at the
// far end of the first 12 tiles. The plan is drawn in its own frame: `p` across the runways (the first level's
// rows 0..11, the later levels' negative), `q` along them (0 at the site's start). A site on the 'col' axis (runways
// along the map's columns) has p on the map's rows, the first level on its +row side; one on the 'row' axis has the
// plan turned a quarter round (p on -col, q on +row) and every part's art turned with it. A terminal with `turn` 2
// faces -p (its art turned a half turn round).
// The tiles go into the modular airfield (airfield.js) and the parts are the parts pack's buildings
// (constants.js AIRPORT_PART_TYPES), so the aircraft (airfield-traffic.js) and the economy see one airfield.

const AIRPORT_ESTATE_COLS = 12;          // the plan's own length, and the first level's depth: the smallest site
const AIRPORT_ESTATE_CHUNK = 4;          // each this many tiles of length more: a small terminal more on each level
const AIRPORT_ESTATE_MAX_LENGTH = 36;
const AIRPORT_ESTATE_MAX_DAILY = 24;     // the most flights a day a route may have, however long the airport
const AIRPORT_ESTATE_LINK_ROW = '..T...T...T.';
const AIRPORT_ESTATE_FULL = (kind) => kind.repeat(AIRPORT_ESTATE_COLS);
// (the taxiway's links to its runway: every fourth tile, from the third)
const airportEstateLinkKind = (q) => (q % AIRPORT_ESTATE_CHUNK === 2 ? 'T' : '.');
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
// the depth a site needs for each level: 12, 20, 32
const AIRPORT_ESTATE_LEVEL_DEPTHS = Object.freeze(AIRPORT_ESTATE_LEVELS.map((def) => def.bottom - def.top));
const AIRPORT_ESTATE_MAX_DEPTH = AIRPORT_ESTATE_LEVEL_DEPTHS[AIRPORT_ESTATE_LEVEL_DEPTHS.length - 1];

// ── the plan (pure) ──────────────────────────────────────────────────────────────────────────────────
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

// A level's slots on a site `length` long: the plan's own, then one for each stretch more (its runway, taxiway and
// apron carried on, and a small terminal on a whole stretch). The plan's own come first, so a site made longer
// later only adds slots after those already built.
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

// How many levels a site `depth` deep holds (0 if not even the first).
function getAirportEstateLevelCount(depth) {
  return AIRPORT_ESTATE_LEVEL_DEPTHS.filter((need) => Number(depth) >= need).length;
}

// What a level costs on a site `length` long: its own works and each tile of length more.
function getAirportEstateLevelCost(level, length = AIRPORT_ESTATE_COLS) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  if (!def) return 0;
  const extra = clampAirportEstateLength(length) - AIRPORT_ESTATE_COLS;
  return def.cost + Math.round(def.chunkCost * extra / AIRPORT_ESTATE_CHUNK / 1000) * 1000;
}

// The terminals' gates (the parts pack's: airfield-traffic.js AIRFIELD_PART_TERMINALS)
const AIRPORT_ESTATE_TERMINAL_GATES = Object.freeze({ airport_terminal_medium: 3, airport_terminal_small: 2 });

// What an airport `levels` deep and `length` long comes to: runways, terminals, gates, the routes' daily cap.
function summarizeAirportEstatePlan(levels, length = AIRPORT_ESTATE_COLS) {
  let runways = 0; let gates = 0; let terminals = 0; let extra = 0;
  for (let level = 1; level <= levels; level++) {
    runways += 1;
    getAirportEstateLevelSlots(level, length).forEach((slot) => getAirportEstateSlotItems(slot).buildings.forEach((b) => {
      if (!AIRPORT_ESTATE_TERMINAL_GATES[b.type]) return;
      gates += AIRPORT_ESTATE_TERMINAL_GATES[b.type];
      terminals += 1;
      if (slot.chunk) extra += 1;
    }));
  }
  const daily = levels > 0 ? Math.min(AIRPORT_ESTATE_MAX_DAILY, AIRPORT_ESTATE_LEVELS[levels - 1].daily + extra) : 0;
  return { runways, gates, terminals, daily, length: clampAirportEstateLength(length), depth: levels > 0 ? AIRPORT_ESTATE_LEVEL_DEPTHS[levels - 1] : 0 };
}

// A site's frame: its depth (across the runways) and length (along them).
function getAirportEstateFrame(site) {
  const axis = site?.axis === 'row' ? 'row' : 'col';
  return axis === 'row' ? { axis, depth: site.cols, length: site.rows } : { axis, depth: site.rows, length: site.cols };
}

// The map tile of the plan's (p, q) on `site`.
function airportEstatePlanTile(site, p, q) {
  const { axis, depth } = getAirportEstateFrame(site);
  return axis === 'row'
    ? { row: site.row + q, col: site.col + AIRPORT_ESTATE_COLS - 1 - p }
    : { row: site.row + depth - AIRPORT_ESTATE_COLS + p, col: site.col + q };
}

// The map corner (the lowest row and column) of a size x size lot whose plan corner is (p, q).
function airportEstatePlanLot(site, p, q, size) {
  const { axis, depth } = getAirportEstateFrame(site);
  return axis === 'row'
    ? { row: site.row + q, col: site.col + AIRPORT_ESTATE_COLS - p - size }
    : { row: site.row + depth - AIRPORT_ESTATE_COLS + p, col: site.col + q };
}

// A part's art on `site`: its own turn, and a quarter more on the 'row' axis (the plan's +p is the map's -col there,
// the way a terminal's apron faces with its art turned once: airfield-traffic.js getAirfieldPartTerminalGates).
function airportEstateArtTurn(site, turn = 0) {
  return ((Number(turn) || 0) + (getAirportEstateFrame(site).axis === 'row' ? 1 : 0)) % 4;
}

// Everything the plan puts on `site` up to `levels`: { tiles: [{row, col, kind, level}], lots: [{row, col, size, type, turn, level}] }.
function getAirportEstatePlanOnMap(site, levels = getAirportEstateLevelCount(getAirportEstateFrame(site).depth)) {
  const { length } = getAirportEstateFrame(site);
  const tiles = []; const lots = [];
  for (let level = 1; level <= levels; level++) {
    getAirportEstateLevelSlots(level, length).forEach((slot) => {
      const items = getAirportEstateSlotItems(slot);
      items.tiles.forEach((t) => tiles.push({ ...airportEstatePlanTile(site, t.row, t.col), kind: t.kind, level }));
      items.buildings.forEach((b) => lots.push({ ...airportEstatePlanLot(site, b.row, b.col, b.size), size: b.size, type: b.type, turn: airportEstateArtTurn(site, b.turn), level }));
    });
  }
  return { tiles, lots };
}

// The tiles a level's works need (its paving and its buildings' lots), on the map.
function getAirportEstateLevelLand(site, level) {
  const { tiles, lots } = getAirportEstatePlanOnMap(site, level);
  const out = new Map();
  tiles.filter((t) => t.level === level).forEach((t) => out.set(`${t.row}:${t.col}`, { row: t.row, col: t.col }));
  lots.filter((b) => b.level === level).forEach((b) => {
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) out.set(`${b.row + r}:${b.col + c}`, { row: b.row + r, col: b.col + c });
  });
  return [...out.values()];
}

function getAirportEstateSiteTiles(site) {
  const out = [];
  for (let r = site.row; r < site.row + site.rows; r++) for (let c = site.col; c < site.col + site.cols; c++) out.push({ row: r, col: c });
  return out;
}

function isInsideAirportEstateSite(site, row, col) {
  return !!site && row >= site.row && row < site.row + site.rows && col >= site.col && col < site.col + site.cols;
}

// The site a drag from `start` to `end` makes, or the airport `existing` grown by it. Pure. Returns
// { site, levels, summary, cost, newTiles, grown, nextDepth, reason } - reason a key of what is wrong ('small',
// 'apart', 'same') with its numbers, or ''. A new site: runways along the longer side (along the columns when
// square), as deep as its levels need (12, 20 or 32: deeper is cut back) and up to 36 long. An airport grown:
// deeper toward its later levels' side, longer toward its runways' far end, never moved (what is built stays put).
function computeAirportEstateSite(start, end, existing = null) {
  const r0 = Math.min(start.row, end.row); const r1 = Math.max(start.row, end.row);
  const c0 = Math.min(start.col, end.col); const c1 = Math.max(start.col, end.col);
  // anchor: the corner that stays (the first level's outer edge and the runways' start)
  const fit = (axis, depth, length, anchor) => {
    const d = AIRPORT_ESTATE_LEVEL_DEPTHS[Math.max(1, getAirportEstateLevelCount(depth)) - 1];
    const l = Math.min(AIRPORT_ESTATE_MAX_LENGTH, length);
    return axis === 'row'
      ? { row: anchor.row, col: anchor.col, rows: l, cols: d, axis }
      : { row: anchor.bottom - d + 1, col: anchor.col, rows: d, cols: l, axis };
  };
  if (!existing) {
    const rows = r1 - r0 + 1; const cols = c1 - c0 + 1;
    const axis = cols >= rows ? 'col' : 'row';
    const depth = Math.min(rows, cols); const length = Math.max(rows, cols);
    if (depth < AIRPORT_ESTATE_COLS || length < AIRPORT_ESTATE_COLS) return { site: null, reason: 'small', rows, cols };
    // (the first level's outer edge: the +row side on the 'col' axis, the -col side on the 'row' axis)
    return finishAirportEstateSite(fit(axis, depth, length, { row: r0, col: c0, bottom: r1 }), null);
  }
  const old = existing;
  const overlaps = r1 >= old.row && r0 < old.row + old.rows && c1 >= old.col && c0 < old.col + old.cols;
  if (!overlaps) return { site: null, reason: 'apart' };
  const frame = getAirportEstateFrame(old);
  const depth = frame.axis === 'row' ? Math.max(old.cols, c1 - old.col + 1) : Math.max(old.rows, old.row + old.rows - r0);
  const length = frame.axis === 'row' ? Math.max(old.rows, r1 - old.row + 1) : Math.max(old.cols, c1 - old.col + 1);
  const site = fit(frame.axis, depth, length, { row: old.row, col: old.col, bottom: old.row + old.rows - 1 });
  const grown = getAirportEstateFrame(site);
  if (grown.depth <= frame.depth && grown.length <= frame.length) {
    return { site: null, reason: 'same', need: AIRPORT_ESTATE_LEVEL_DEPTHS[getAirportEstateLevelCount(frame.depth)] || 0 };
  }
  return finishAirportEstateSite(site, old);
}

function finishAirportEstateSite(site, old) {
  const frame = getAirportEstateFrame(site);
  const levels = getAirportEstateLevelCount(frame.depth);
  const summary = summarizeAirportEstatePlan(levels, frame.length);
  const newTiles = getAirportEstateSiteTiles(site).filter((t) => !isInsideAirportEstateSite(old, t.row, t.col));
  // a new airport pays for its first level; one grown, for the length its levels already started gain (a level
  // not yet started is paid for at its full length when it starts)
  let cost = getAirportEstateLevelCost(1, frame.length);
  if (old) {
    const started = Math.max(1, Math.round(Number(old.level) || 1));
    const was = getAirportEstateFrame(old).length;
    cost = 0;
    for (let level = 1; level <= started; level++) cost += getAirportEstateLevelCost(level, frame.length) - getAirportEstateLevelCost(level, was);
  }
  return { site, levels, summary, cost, newTiles, grown: !!old, reason: '', nextDepth: AIRPORT_ESTATE_LEVEL_DEPTHS[levels] || 0 };
}

// ── the estate in the city ───────────────────────────────────────────────────────────────────────────
// city.airportEstate: { row, col, rows, cols, axis, level (the levels started), built: [slots built a level],
// lastBuildMonth, blocked, overrun? }. A city saved before the 機場區 has { row, col, level, slot }: its site 12
// wide, its first level's top at `row` and each later level widening it to the -row side.
function normalizeAirportEstate(raw) {
  if (!raw || typeof raw !== 'object') return null;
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
    // (a site cut back keeps its first level where it was: on the 'col' axis that is the site's +row edge)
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
  const out = {
    ...site,
    level,
    built,
    lastBuildMonth: Number.isFinite(Number(raw.lastBuildMonth)) ? Number(raw.lastBuildMonth) : -1,
    blocked: Math.max(0, Number(raw.blocked) || 0),
  };
  const overrun = Math.round(Number(raw.overrun) || 0);
  if (overrun > 0) out.overrun = overrun;
  return out;
}

const AIRPORT_ESTATE_RUNWAY_NAMES = Object.freeze({ south: '南跑道', north: '北跑道', third: '三跑' });

function getAirportEstateRunwayName(level) {
  const id = AIRPORT_ESTATE_LEVELS[level - 1]?.runway;
  return id ? airportEstateUiT(`airportEstate.runway.${id}`, AIRPORT_ESTATE_RUNWAY_NAMES[id]) : '';
}

// The level the next slot belongs to (the lowest started level still building: a level made longer after it was
// finished builds its new stretch before the next level starts), or 0 when every started level is built.
function getAirportEstateBuildingLevel(estate = getAirportEstate()) {
  if (!estate) return 0;
  const { length } = getAirportEstateFrame(estate);
  for (let level = 1; level <= estate.level; level++) {
    if ((estate.built[level - 1] || 0) < getAirportEstateLevelSlots(level, length).length) return level;
  }
  return 0;
}

// The highest level whose own works (its runway and the plan's first 12 tiles) are built.
function getAirportEstateLevelReached() {
  const estate = getAirportEstate();
  if (!estate) return 0;
  let reached = 0;
  for (let level = 1; level <= estate.level; level++) {
    if ((estate.built[level - 1] || 0) >= AIRPORT_ESTATE_LEVELS[level - 1].slots.length) reached = level; else break;
  }
  return reached;
}

// The daily flights each route may have from the estate as far as it is built: the first level's from the day
// the site is marked, then each level's as its own works are done, and one more for every terminal a longer
// site added (0 without an airport).
function getAirportEstateDailyCap() {
  const estate = getAirportEstate();
  if (!estate) return 0;
  const { length } = getAirportEstateFrame(estate);
  let extra = 0;
  for (let level = 1; level <= estate.level; level++) {
    getAirportEstateLevelSlots(level, length).slice(0, estate.built[level - 1] || 0)
      .forEach((slot) => { if (slot.chunk && slot.buildings.length) extra += 1; });
  }
  return Math.min(AIRPORT_ESTATE_MAX_DAILY, AIRPORT_ESTATE_LEVELS[Math.max(1, getAirportEstateLevelReached()) - 1].daily + extra);
}

// 三跑 goes over budget (Norton 2026-12-20): three times in ten with 廉政公署, seven in ten without; the
// overrun is 30% to 60% of the level's cost. Pure: { overrun, amount }.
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

// Whether every level the site has room for is started and built.
function isAirportEstateComplete(estate = getAirportEstate()) {
  if (!estate) return false;
  return !getAirportEstateBuildingLevel(estate) && estate.level >= getAirportEstateLevelCount(getAirportEstateFrame(estate).depth);
}

function airportEstateTileFree(row, col) {
  if (!isInsideMap(row, col)) return false;
  if (typeof getAirfieldKind === 'function' && getAirfieldKind(row, col)) return true;   // its own paving
  return typeof airfieldTileIsFree === 'function' ? airfieldTileIsFree(row, col) : true;
}

// The tiles of the land a level needs that something else stands on (a building, a road, the sea).
function getAirportEstateBlockedTiles(site, level) {
  return getAirportEstateLevelLand(site, level)
    .filter((tile) => !airportEstateTileFree(tile.row, tile.col) && !isAirportEstateOwnBuildingTile(tile.row, tile.col));
}

function isAirportEstateOwnBuildingTile(row, col) {
  const estate = getAirportEstate();
  if (!estate || typeof activeScene === 'undefined') return false;
  const sprite = activeScene?.buildingSprites?.get?.(getTileId(row, col));
  const type = sprite ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)]?.type : null;
  return !!(type && typeof AIRPORT_PART_TYPES !== 'undefined' && AIRPORT_PART_TYPES[type]);
}

// What a drag from `start` to `end` would do with the 機場區 tool, in the city as it stands: computeAirportEstateSite's
// answer, `blocked` (the new land's tiles something stands on) and `reason`, the words of what stops it ('' if
// nothing does; the treasury is asked at the commit).
function getAirportEstateDrag(start, end) {
  if (!(typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked())) {
    return { site: null, blocked: [], reason: airportEstateUiT('airportEstate.locked', '機場區要立法會通過【我愛玫瑰園計劃】先做得。') };
  }
  const result = computeAirportEstateSite(start, end, getAirportEstate());
  if (!result.site) {
    const reason = result.reason === 'small'
      ? airportEstateUiT('airportEstate.small', '機場區最少要 12×12 格（而家 {rows}×{cols}），長嗰邊係跑道。', { rows: result.rows, cols: result.cols })
      : result.reason === 'apart'
        ? airportEstateUiT('airportEstate.exists', '香城已經有機場：由機場區拖出去就可以擴大佢。')
        : airportEstateUiT('airportEstate.same', '機場區只可以向跑道尾拖長，或者向擴建嗰邊拖深（深 {need} 格先有下一條跑道）。', { need: result.need || AIRPORT_ESTATE_MAX_DEPTH });
    return { ...result, blocked: [], reason };
  }
  const blocked = result.newTiles.filter((tile) => !airportEstateTileFree(tile.row, tile.col) && !isAirportEstateOwnBuildingTile(tile.row, tile.col));
  const reason = blocked.length
    ? airportEstateUiT('airportEstate.blocked', '機場區入面有 {count} 格唔係空地：唔可以有路、建築、海或者斜坡。', { count: blocked.length })
    : '';
  return { ...result, blocked, reason };
}

// The drag's summary, for its label and the phone's status line.
function describeAirportEstateDrag(drag) {
  if (!drag?.site) return drag?.reason || '';
  const vars = { ...drag.summary, cost: Number(drag.cost || 0).toLocaleString() };
  const text = drag.grown
    ? airportEstateUiT('airportEstate.dragGrow', '擴大機場：{runways} 條跑道（長 {length} 格），{terminals} 座客運大樓，每條航線每日最多 {daily} 班，${cost}', vars)
    : airportEstateUiT('airportEstate.dragNew', '機場區：{runways} 條跑道（長 {length} 格），{terminals} 座客運大樓，每條航線每日最多 {daily} 班，第一期 ${cost}', vars);
  if (drag.reason) return `${text}\n${drag.reason}`;
  if (drag.nextDepth) {
    return `${text}\n${airportEstateUiT('airportEstate.nextDepthHint', '劃深 {depth} 格就有{runway}', { depth: drag.nextDepth, runway: getAirportEstateRunwayName(drag.levels + 1) })}`;
  }
  return text;
}

// The 機場區 drag let go: a new airport marked and its first phase started, or the airport grown. A click
// without a drag only says how the tool works.
function commitAirportEstateDrag(scene, start, end) {
  if (!scene || !start || !end) return false;
  if (start.row === end.row && start.col === end.col) {
    if (typeof showToast === 'function') showToast(airportEstateUiT('airportEstate.dragHint', '拖出機場區：最少 12×12 格，長嗰邊係跑道；深 20 格有兩條跑道，32 格有三條。'), 'info');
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
  const estate = getAirportEstate();
  if (estate) {
    Object.assign(estate, { row: drag.site.row, col: drag.site.col, rows: drag.site.rows, cols: drag.site.cols });
    drag.newTiles.forEach((tile) => prepareAirportEstateTile(scene, tile.row, tile.col));
    if (typeof showToast === 'function') {
      showToast(airportEstateUiT('airportEstate.grown', '機場區擴大咗：新嘅跑道同客運大樓會逐個月落成。'), 'success');
    }
    return true;
  }
  city.airportEstate = { ...drag.site, level: 1, built: [0, 0, 0], lastBuildMonth: -1, blocked: 0 };
  getAirportEstateSiteTiles(drag.site).forEach((tile) => prepareAirportEstateTile(scene, tile.row, tile.col));
  // the first phase starts at once (the runway); the rest a month at a time
  buildNextAirportEstateSlot(scene);
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.started', '機場動工：跑道、滑行道、停機坪同客運大樓會逐期落成。'), 'success');
  }
  return true;
}

function airportEstateMonth() {
  return typeof getCityMonthIndex === 'function' ? getCityMonthIndex() : Math.floor((Number(city.tick) || 0) / 30);
}

function prepareAirportEstateTile(scene, row, col) {
  if (typeof removeTree === 'function') removeTree(scene, row, col);
  if (zoneMap?.[row]?.[col] && zoneMap[row][col] !== ZONE_NONE && typeof removeZoneOverlay === 'function') removeZoneOverlay(scene, row, col);
}

// One phase: its tiles laid and its buildings raised, free (the level was paid for). A tile something has
// since taken is left out.
function buildNextAirportEstateSlot(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  const estate = getAirportEstate();
  if (!estate || !scene) return false;
  const level = getAirportEstateBuildingLevel(estate);
  if (!level) return false;
  const slot = getAirportEstateLevelSlots(level, getAirportEstateFrame(estate).length)[estate.built[level - 1] || 0];
  if (!slot) return false;
  const { tiles, buildings } = getAirportEstateSlotItems(slot);
  let laid = 0;
  tiles.forEach((tile) => {
    const { row, col } = airportEstatePlanTile(estate, tile.row, tile.col);
    if (!airportEstateTileFree(row, col)) return;
    prepareAirportEstateTile(scene, row, col);
    getAirfieldState().tiles[`${row}:${col}`] = tile.kind;
    laid += 1;
  });
  if (laid && typeof onAirfieldChanged === 'function') onAirfieldChanged(scene);
  buildings.forEach((b) => {
    const { row, col } = airportEstatePlanLot(estate, b.row, b.col, b.size);
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) prepareAirportEstateTile(scene, row + r, col + c);
    placeInfraBuilding(scene, row, col, b.type, null, { estate: true, artTurn: airportEstateArtTurn(estate, b.turn) });
  });
  estate.built[level - 1] = (estate.built[level - 1] || 0) + 1;
  estate.lastBuildMonth = airportEstateMonth();
  return true;
}

// Monthly: the next phase, or - every level started built and the site deep enough for one more - the next
// level, once its land is clear and the treasury can pay for it.
function growAirportEstate(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  const estate = getAirportEstate();
  if (!estate || !scene) return false;
  const month = airportEstateMonth();
  if (month <= estate.lastBuildMonth) return false;
  if (getAirportEstateBuildingLevel(estate)) return buildNextAirportEstateSlot(scene);
  const next = estate.level + 1;
  const frame = getAirportEstateFrame(estate);
  if (next > getAirportEstateLevelCount(frame.depth)) return false;
  const blocked = getAirportEstateBlockedTiles(estate, next);
  estate.blocked = blocked.length;
  if (blocked.length) {
    if (estate.blockedNoticeMonth !== month && typeof showToast === 'function') {
      estate.blockedNoticeMonth = month;
      showToast(airportEstateUiT('airportEstate.expansionBlocked', '機場區有 {count} 格被佔用：清走機場區入面嘅建築同路，{runway}先可以動工。', { count: blocked.length, runway: getAirportEstateRunwayName(next) }), 'warning');
    }
    return false;
  }
  const cost = getAirportEstateLevelCost(next, frame.length);
  if (!spendBudget(cost)) {
    if (estate.fundsNoticeMonth !== month && typeof showToast === 'function') {
      estate.fundsNoticeMonth = month;
      showToast(airportEstateUiT('airportEstate.waitingFunds', '{runway}工程要 ${cost}：庫房夠錢就會動工。', { runway: getAirportEstateRunwayName(next), cost: cost.toLocaleString() }), 'info');
    }
    return false;
  }
  estate.level = next;
  estate.built[next - 1] = 0;
  estate.blocked = 0;
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT(`airportEstate.level${next}`, next === 2 ? '北跑道動工：第二條跑道同新客運大樓會逐期落成。' : '三跑系統動工：第三條跑道同大型控制塔會逐期落成。'), 'success');
  }
  if (next === 3) {
    const icac = typeof isPolicyActive === 'function' && isPolicyActive('icac');
    const roll = rollAirportThirdRunwayOverrun(Math.random, icac, cost);
    if (roll.overrun) applyAirportThirdRunwayOverrun(estate, roll.amount);
  }
  return buildNextAirportEstateSlot(scene);
}

// 舊機場過渡 (Norton 2026-12-20: 「release 之後現有機場無縫轉至第一版機場」): a saved city's old airport (the
// one-building 機場, with any 客運大樓 B or second runway beside it) becomes the planned airport's first level,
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
  // the old buildings go (no refund: the new airport is free), then the first level is laid in full
  const oldRecords = lots.map((lot) => buildingData[`${lot.row}:${lot.col}`]).filter(Boolean);
  lots.forEach((lot) => { if (typeof removeBuilding === 'function') removeBuilding(scene, lot.row, lot.col); delete buildingData[`${lot.row}:${lot.col}`]; });
  if (typeof invalidateBuildingCountCache === 'function') invalidateBuildingCountCache();
  releaseLegacyAirportTextures(scene, oldRecords);
  city.airportEstate = {
    row: site.row, col: site.col, rows: AIRPORT_ESTATE_COLS, cols: AIRPORT_ESTATE_COLS, axis: 'col',
    level: 1, built: [0, 0, 0], lastBuildMonth: -1, blocked: 0,
  };
  while (getAirportEstateBuildingLevel()) buildNextAirportEstateSlot(scene);
  getAirportEstate().lastBuildMonth = airportEstateMonth();
  if (routes) { city.airportRoutes = routes; city.airportRoutesSeeded = true; }
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.legacyConverted', '舊機場已經升級做機場區第一期：南跑道同一號客運大樓，航線照舊。用機場區工具將佢拖深就可以加建北跑道。'), 'success');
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

// Whether (row, col) is on the airport's land (its inspect panel opens there; its paving is kept up as the airport's).
function isAirportEstateTile(row, col) {
  return isInsideAirportEstateSite(getAirportEstate(), row, col);
}

function buildAirportEstateInspectHtml() {
  const estate = getAirportEstate();
  if (!estate) return '';
  const frame = getAirportEstateFrame(estate);
  const levels = getAirportEstateLevelCount(frame.depth);
  const sum = summarizeAirportEstatePlan(levels, frame.length);
  const building = getAirportEstateBuildingLevel(estate);
  const lines = [
    airportEstateUiT('airportEstate.inspect.site', '機場區：{rows}×{cols} 格，跑道長 {length} 格', { rows: estate.rows, cols: estate.cols, length: frame.length }),
    airportEstateUiT('airportEstate.inspect.plan', '{runways} 條跑道，{terminals} 座客運大樓，{gates} 個閘口', sum),
    airportEstateUiT('airportEstate.inspect.runways', '跑道：{names}', {
      names: AIRPORT_ESTATE_LEVELS.slice(0, estate.level).map((_, i) => getAirportEstateRunwayName(i + 1)).join('、'),
    }),
    airportEstateUiT('airportEstate.inspect.daily', '每條航線每日最多 {count} 班', { count: getAirportEstateDailyCap() }),
  ];
  if (building) {
    lines.push(airportEstateUiT('airportEstate.inspect.progress', '{runway}工程進度：{done}／{total} 期', {
      runway: getAirportEstateRunwayName(building), done: estate.built[building - 1] || 0, total: getAirportEstateLevelSlots(building, frame.length).length,
    }));
  } else if (estate.level < levels) {
    const cost = getAirportEstateLevelCost(estate.level + 1, frame.length);
    lines.push(estate.blocked
      ? airportEstateUiT('airportEstate.inspect.blocked', '機場區有 {count} 格被佔用，清走先可以動工', { count: estate.blocked })
      : airportEstateUiT('airportEstate.inspect.nextCost', '{runway}下個月動工（庫房夠錢就開），工程費 ${cost}', { runway: getAirportEstateRunwayName(estate.level + 1), cost: cost.toLocaleString() }));
  } else {
    lines.push(airportEstateUiT('airportEstate.inspect.done', '全部落成'));
    const next = AIRPORT_ESTATE_LEVEL_DEPTHS[levels];
    if (next) lines.push(airportEstateUiT('airportEstate.inspect.deeper', '用機場區工具將機場區拖深到 {depth} 格，就可以加建{runway}', { depth: next, runway: getAirportEstateRunwayName(levels + 1) }));
  }
  if (frame.length < AIRPORT_ESTATE_MAX_LENGTH) {
    lines.push(airportEstateUiT('airportEstate.inspect.longer', '向跑道尾拖長機場區：每長 4 格，每條跑道多一座客運大樓'));
  }
  if (estate.overrun) {
    lines.push(airportEstateUiT('airportEstate.inspect.overrun', '三跑超支：${amount}（政府庫房支付）', { amount: estate.overrun.toLocaleString() }));
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  return `<div class="inspect-section airport-estate-section">${lines.map((line) => `<div>${esc(line)}</div>`).join('')}</div>`;
}

// ── the previews ─────────────────────────────────────────────────────────────────────────────────────
const AIRPORT_ESTATE_PREVIEW_COLORS = Object.freeze({ R: 0x30363d, T: 0xe0b84c, A: 0xc3c9d0, site: 0x5fc9b8, lot: 0xffffff, blocked: 0xe04b49 });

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

// The airport a drag would make, drawn into `g`: the site, its runways, taxiways and aprons, its buildings' lots,
// and in red the tiles something stands on.
function drawAirportEstatePlan(scene, g, drag) {
  if (!drag?.site) return;
  const ok = !drag.reason;
  const plan = getAirportEstatePlanOnMap(drag.site, drag.levels);
  if (ok) drag.newTiles.forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS.site, 0.12));
  plan.tiles.forEach((t) => airportEstateDiamond(scene, g, t.row, t.col, AIRPORT_ESTATE_PREVIEW_COLORS[t.kind], t.kind === 'R' ? 0.55 : 0.4));
  plan.lots.forEach((b) => airportEstateOutline(scene, g, { row: b.row, col: b.col, rows: b.size, cols: b.size }, AIRPORT_ESTATE_PREVIEW_COLORS.lot, 1.5, 0.75));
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
  drawFootprintGuide(scene, row, col, 1, 1, unlocked && (!estate || isInsideAirportEstateSite(estate, row, col)));
  const g = scene.buildingGuideGraphic;
  if (!g || !estate) return;
  airportEstateOutline(scene, g, estate, AIRPORT_ESTATE_PREVIEW_COLORS.site, 3);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, AIRPORT_ESTATE_LEVEL_DEPTHS, AIRPORT_ESTATE_MAX_LENGTH, AIRPORT_ESTATE_MAX_DAILY,
    getAirportEstateSlotItems, getAirportEstateLevelSlots, getAirportEstateChunks, getAirportEstateLevelCount, getAirportEstateLevelCost,
    summarizeAirportEstatePlan, getAirportEstateFrame, airportEstatePlanTile, airportEstatePlanLot, airportEstateArtTurn,
    getAirportEstatePlanOnMap, getAirportEstateLevelLand, computeAirportEstateSite, normalizeAirportEstate, rollAirportThirdRunwayOverrun,
    AIRPORT_ESTATE_RUNWAY_NAMES, pickLegacyAirportEstateSite,
  };
}
