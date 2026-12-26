// 模組機場的航班路線 (aircraft on the player's own airfield): reads the tile layout (airfield.js) and plans
// each visit over it - touch down on a runway, roll to an exit, taxi over taxiway/apron tiles to a gate, and
// the way back out to the runway's far end. Pure: the tests call it with plain functions for the map.
//
//  - a RUNWAY is a straight run of at least `minRunway` runway tiles (either axis; a cross has two);
//  - an EXIT is a taxiway/apron tile beside a runway tile (side on, not at the end of the run);
//  - a GATE is one of a painted terminal's calibrated stands (4 each) whose lead-in paving (apron/taxiway)
//    reaches an exit by a path of taxiway/apron tiles.
// Points are { row, col } with a tile's centre at the integer.

const AIRFIELD_TRAFFIC = Object.freeze({
  id: 'airfield:modular',
  minRunway: 6,
  approachLength: 16,        // tiles the final approach / the climb-out run beyond the runway
  baseDaily: 2,              // daily flights a route may have on a bare field...
  runwayDaily: 2,            // ...and for each runway (up to maxRunways)
  maxRunways: 3,
  gatesPerDaily: 2,          // ...and one more for every this many gates
  maxDaily: 18,
  maxLeadIn: 8,              // tiles back from a stand to look for the paving a plane comes in from (it crosses the painted apron)
});

// The terminals of the airport parts pack (constants.js AIRPORT_PART_TYPES): their stands, measured off each of
// their four pictures (Models/airPort/parts/<folder>/<folder>-rot{n}.png, as staged): `tips` are where each jet
// bridge's cab ends, in picture pixels, and `facing` is the way a plane noses in to them on screen (toward the
// terminal wall, against the bridges). The pictures are not one model turned exactly (generated art), so each
// view's stands follow its own bridges. Picture rotN shows at map rotation (4 - N) % 4. In waveroof rot3 the
// first bridge is hidden behind the roof; its stand is where the row of bridges puts it.
const AIRFIELD_PART_TERMINALS = Object.freeze({
  airport_terminal_small: Object.freeze({
    size: 4,
    width: 512,
    pictures: Object.freeze([
      Object.freeze({ height: 271, facing: 'ne', tips: Object.freeze([[122, 118], [306, 200]]), stand: [0.2, 0.02] }),
      Object.freeze({ height: 256, facing: 'nw', tips: Object.freeze([[397, 93], [240, 183]]), stand: [0.04, 0.45] }),
      Object.freeze({ height: 259, facing: 'sw', tips: Object.freeze([[190, 55], [370, 133]]), stand: [0.45, 0.04] }),
      Object.freeze({ height: 256, facing: 'se', tips: Object.freeze([[272, 62], [115, 150]]), stand: [0.8, -0.07] }),
    ]),
  }),
  airport_terminal_medium: Object.freeze({
    size: 6,
    width: 768,
    pictures: Object.freeze([
      Object.freeze({ height: 389, facing: 'ne', tips: Object.freeze([[186, 167], [302, 218], [420, 272]]), stand: [0.2, 0.02] }),
      Object.freeze({ height: 391, facing: 'nw', tips: Object.freeze([[578, 158], [486, 212], [373, 272]]), stand: [0.04, 0.45] }),
      Object.freeze({ height: 390, facing: 'sw', tips: Object.freeze([[335, 96], [440, 146], [557, 199]]), stand: [0.45, 0.04] }),
      Object.freeze({ height: 389, facing: 'se', tips: Object.freeze([[377, 97], [282, 152], [187, 207]]), stand: [0.8, -0.07] }),
    ]),
  }),
});
// how far the plane's centre stands from the cab: back out along its nose, and to its right (the door is on its left);
// a picture's own `stand` [back, aside] (fitted on screen, 2026-12-20) wins
const AIRFIELD_PART_STAND = Object.freeze({ standBack: 0.7, standAside: 0.25 });
// a screen direction as a step in the view's own rows and columns (the view's col runs down-right, row down-left)
const AIRFIELD_VIEW_STEPS = Object.freeze({ ne: [-1, 0], sw: [1, 0], se: [0, 1], nw: [0, -1] });

function getAirfieldPartPicture(rotation) {
  return (4 - ((((Number(rotation) || 0) % 4) + 4) % 4)) % 4;
}

// A point of a size x size lot in the view's frame (rows/cols from the lot's top corner on screen) -> the lot's own
// frame (rows/cols from its anchor tile's corner), at map rotation r (main.js isoToScreen); `dir` drops the shift.
function airfieldViewToLot(vr, vc, size, rotation, dir = false) {
  const n = dir ? 0 : size;
  if (rotation === 1) return { dRow: n - vc, dCol: vr };
  if (rotation === 2) return { dRow: n - vr, dCol: n - vc };
  if (rotation === 3) return { dRow: vc, dCol: n - vr };
  return { dRow: vr, dCol: vc };
}

// The stands of the parts-pack terminals standing at `entries` ([{ id, type, row, col }]), in the view at
// `rotation`: the same shape as getAirfieldTerminalGates' (a tile's centre at the integer, so the lot's frame is
// shifted half a tile), plus the screen `facing` a parked plane shows.
function getAirfieldPartTerminalGates(entries, rotation = typeof mapRotation === 'number' ? mapRotation : 0, tuning = AIRFIELD_PART_STAND) {
  const turn = (((Number(rotation) || 0) % 4) + 4) % 4;
  const out = [];
  (entries || []).forEach((entry) => {
    const terminal = AIRFIELD_PART_TERMINALS[entry.type];
    if (!terminal) return;
    // a terminal turned on its lot (a half turn: apron to -row; a quarter turn, in an airport laid along the
    // rows: apron to a column side) shows the picture of the view turned with it; its tips are still where
    // they are on screen, so they read back into the map's frame by the map's own turn
    const artTurn = (((Number(entry.record?.artTurn) || 0) % 4) + 4) % 4;
    const artView = (turn + artTurn) % 4;
    const n = terminal.size;
    const picture = terminal.pictures[getAirfieldPartPicture(artView)];
    const half = terminal.width / 2;
    const tileW = terminal.width / (2 * terminal.size);   // a tile's half width in the picture
    const tileH = tileW / 2;
    const top = picture.height - 1 - half;                // the lot's top corner (the bottom corner is the picture's last row)
    const [hr, hc] = AIRFIELD_VIEW_STEPS[picture.facing];
    const [rr, rc] = [hc, -hr];                           // the plane's right, on screen
    const heading = airfieldViewToLot(hr, hc, terminal.size, turn, true);
    const [back, aside] = picture.stand || [tuning.standBack, tuning.standAside];
    // (numbered along the lot's gate side, the same way in every view, so a gate keeps its place when the
    // map turns)
    const along = heading.dRow !== 0 ? 'dCol' : 'dRow';
    picture.tips.map(([x, y]) => {
      const u = (x - half) / tileW;
      const v = (y - top) / tileH;
      const vr = (v - u) / 2 - hr * back + rr * aside;
      const vc = (u + v) / 2 - hc * back + rc * aside;
      return airfieldViewToLot(vr, vc, terminal.size, turn);
    }).sort((a, b) => a[along] - b[along]).forEach((lot, index) => {
      out.push({
        key: `mod:${entry.id}:${index}`,
        terminalId: entry.id,
        stand: { row: entry.row + lot.dRow - 0.5, col: entry.col + lot.dCol - 0.5 },
        heading: { dRow: heading.dRow + 0, dCol: heading.dCol + 0 },
        facing: picture.facing,
        span: { row: entry.row, col: entry.col, size: n },
      });
    });
  });
  return out;
}

// 控制塔: more daily flights on the airfield (the best tower built counts)
const AIRFIELD_TOWER_BONUS = Object.freeze({ airport_tower_small: 2, airport_tower_large: 3 });

function getAirfieldTowerBonus(countOf) {
  return Math.max(0, ...Object.entries(AIRFIELD_TOWER_BONUS).map(([type, bonus]) => (countOf(type) > 0 ? bonus : 0)));
}

const AIRFIELD_TRAFFIC_SIDES = Object.freeze([[-1, 0], [0, 1], [1, 0], [0, -1]]);

function airfieldTrafficKey(row, col) { return `${row}:${col}`; }

// kindAt(row, col) -> 'R'|'T'|'A'|null ; keys: every 'row:col' of the layout
function findAirfieldRunways(kindAt, keys, minRunway = AIRFIELD_TRAFFIC.minRunway) {
  const runways = [];
  keys.forEach((key) => {
    const [row, col] = key.split(':').map(Number);
    if (kindAt(row, col) !== 'R') return;
    [[0, 1], [1, 0]].forEach(([dr, dc]) => {
      if (kindAt(row - dr, col - dc) === 'R') return;              // not the start of a run
      const tiles = [];
      for (let r = row, c = col; kindAt(r, c) === 'R'; r += dr, c += dc) tiles.push({ row: r, col: c });
      if (tiles.length >= minRunway) runways.push({ tiles, dRow: dr, dCol: dc });
    });
  });
  return runways;
}

const isAirfieldTaxiKind = (kind) => kind === 'T' || kind === 'A';

// The whole picture: runways, the exits, a multi-source search from every exit over taxi tiles, and the
// gates that search reaches. `terminalGates` are the painted terminals' gates (aircraft-visuals.js
// getAirfieldTerminalGates): { key, terminalId, stand: {row, col}, heading: {dRow, dCol} } - the plane noses in
// along the heading to the stand, so it comes from the paving behind it: the first taxi/apron tile met going
// back along the heading from the stand.
function analyseAirfield(kindAt, terminalGates, keys) {
  const runways = findAirfieldRunways(kindAt, keys);
  const parent = new Map();      // taxi tile -> the next tile toward its exit (null at the exit's own tile)
  const exitOf = new Map();      // taxi tile at an exit -> { runway, index }
  const queue = [];
  runways.forEach((runway, ri) => {
    runway.tiles.forEach((tile, index) => {
      // an exit leaves the side of the run: not through its two end tiles' ends, only the perpendicular sides
      [[runway.dCol, runway.dRow], [-runway.dCol, -runway.dRow]].forEach(([dr, dc]) => {
        const row = tile.row + dr; const col = tile.col + dc;
        if (!isAirfieldTaxiKind(kindAt(row, col))) return;
        const key = airfieldTrafficKey(row, col);
        if (parent.has(key)) return;
        parent.set(key, null);
        exitOf.set(key, { runway: ri, index });
        queue.push([row, col]);
      });
    });
  });
  for (let head = 0; head < queue.length; head++) {
    const [row, col] = queue[head];
    AIRFIELD_TRAFFIC_SIDES.forEach(([dr, dc]) => {
      const r = row + dr; const c = col + dc;
      const key = airfieldTrafficKey(r, c);
      if (parent.has(key) || !isAirfieldTaxiKind(kindAt(r, c))) return;
      parent.set(key, airfieldTrafficKey(row, col));
      queue.push([r, c]);
    });
  }
  const gates = [];
  (terminalGates || []).forEach((gate) => {
    for (let step = 0.5; step <= AIRFIELD_TRAFFIC.maxLeadIn; step += 0.5) {
      // (a stand drawn just past its terminal's end finds its way in from the apron in front of the terminal)
      const span = gate.span;
      const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
      let row = Math.round(gate.stand.row - gate.heading.dRow * step);
      let col = Math.round(gate.stand.col - gate.heading.dCol * step);
      if (span && gate.heading.dCol === 0) col = clamp(col, span.col, span.col + span.size - 1);
      if (span && gate.heading.dRow === 0) row = clamp(row, span.row, span.row + span.size - 1);
      if (!isAirfieldTaxiKind(kindAt(row, col))) continue;
      if (parent.has(airfieldTrafficKey(row, col))) gates.push({ ...gate, entry: { row, col } });
      return;
    }
  });
  gates.sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return { runways, parent, exitOf, gates };
}

// One visit's point lists, or null. { approach: [spawn, mid, touchdown], ground: [{row, col, key?}...],
// departure: [liftoff, mid, despawn] } - the aircraft layer turns them into tracks.
function planAirfieldVisit(analysis, gateKey, random = Math.random) {
  const gate = analysis.gates.find((candidate) => candidate.key === gateKey);
  if (!gate) return null;
  // tiles from the gate's entry to its exit tile
  const tiles = [];
  for (let key = airfieldTrafficKey(gate.entry.row, gate.entry.col); key; key = analysis.parent.get(key)) {
    const [row, col] = key.split(':').map(Number);
    tiles.push({ row, col });
    if (tiles.length > 4000) return null;
  }
  const exitTile = tiles[tiles.length - 1];
  const exit = analysis.exitOf.get(airfieldTrafficKey(exitTile.row, exitTile.col));
  if (!exit) return null;
  const runway = analysis.runways[exit.runway];
  const last = runway.tiles.length - 1;
  const half = last / 2;
  const unit = { row: runway.dRow, col: runway.dCol };
  const at = (index) => runway.tiles[index];
  // land from the end farthest from the exit, roll toward it; take off from the end nearest the exit
  const landFromStart = exit.index > half;
  const touchIndex = landFromStart ? 0 : last;
  const landDir = landFromStart ? 1 : -1;
  const lineIndex = exit.index <= half ? 0 : last;
  const takeDir = lineIndex === 0 ? 1 : -1;
  const farIndex = lineIndex === 0 ? last : 0;
  const shift = (p, v, k) => ({ row: p.row + v.row * k, col: p.col + v.col * k });
  const landVec = { row: unit.row * landDir, col: unit.col * landDir };
  const takeVec = { row: unit.row * takeDir, col: unit.col * takeDir };
  const side = random() < 0.5 ? 1 : -1;
  const lateral = { row: unit.col * side, col: unit.row * side };
  const touchdown = shift(at(touchIndex), landVec, -0.5);
  const liftoff = shift(at(farIndex), takeVec, 0.5);
  const exitRunwayTile = at(exit.index);
  // the lead-in: from the entry tile's centre across to the stand's line, then straight in along the heading
  const h = gate.heading;
  const entry = { row: gate.entry.row, col: gate.entry.col };
  const dr = gate.stand.row - entry.row; const dc = gate.stand.col - entry.col;
  const across = dr * h.dCol + dc * h.dRow;                       // the component square to the heading
  const lineUp = { row: entry.row + h.dCol * across, col: entry.col + h.dRow * across };
  const stand = { row: gate.stand.row, col: gate.stand.col };
  const toGate = [...tiles].reverse().map((p) => ({ row: p.row, col: p.col }));   // exit tile -> entry tile
  const fromGate = tiles.map((p) => ({ row: p.row, col: p.col }));               // entry tile -> exit tile
  const ground = [
    { ...touchdown, key: 'landStart' },
    { row: exitRunwayTile.row, col: exitRunwayTile.col, key: 'landEnd' },
    ...toGate,
    lineUp,
    { ...stand, key: 'gate' },
    lineUp,
    ...fromGate,
    { row: exitRunwayTile.row, col: exitRunwayTile.col },
    { row: at(lineIndex).row, col: at(lineIndex).col, key: 'takeoffStart' },
    { ...liftoff, key: 'liftoff' },
  ];
  const L = AIRFIELD_TRAFFIC.approachLength;
  return {
    gateKey,
    terminalId: gate.terminalId,
    runwayIndex: exit.runway,
    ground,
    approach: [
      shift(shift(touchdown, landVec, -L), lateral, 5),
      shift(shift(touchdown, landVec, -L / 2), lateral, 1.3),
      touchdown,
    ],
    departure: [
      liftoff,
      shift(shift(liftoff, takeVec, L / 2), lateral, 1.3),
      shift(shift(liftoff, takeVec, L), lateral, 5),
    ],
    tiles: [...tiles.map((p) => airfieldTrafficKey(p.row, p.col)),
      ...runway.tiles.map((p) => airfieldTrafficKey(p.row, p.col))],
    // (for the traffic: the taxi and apron tiles apart from the runway's, and how far a departure backs
    // along the runway from where it turns on to where it lines up)
    taxiTiles: tiles.map((p) => airfieldTrafficKey(p.row, p.col)),
    runwayTiles: runway.tiles.map((p) => airfieldTrafficKey(p.row, p.col)),
    runwayBacktrack: Math.abs(exit.index - lineIndex),
  };
}

// Whether two visits' ways cross: a tile both use (their tiles from planAirfieldVisit - the taxi and apron
// tiles and the runway's). A shared runway, a shared taxiway or apron, a runway one crosses: one at a time.
const airfieldRouteTileSets = new WeakMap();
function airfieldRoutesConflict(tilesA, tilesB) {
  if (!tilesA || !tilesB) return true;
  const setOf = (tiles) => {
    let set = airfieldRouteTileSets.get(tiles);
    if (!set) { set = new Set(tiles); airfieldRouteTileSets.set(tiles, set); }
    return set;
  };
  const [small, big] = tilesA.length <= tilesB.length ? [tilesA, setOf(tilesB)] : [tilesB, setOf(tilesA)];
  return small.some((key) => big.has(key));
}

// Of the free gates, the one deepest along its heading (farthest from the paving it comes in by).
function pickAirfieldGateKey(entry, freeKeys) {
  const depth = (key) => {
    const gate = entry.analysis.gates.find((g) => g.key === key);
    return gate ? gate.stand.row * gate.heading.dRow + gate.stand.col * gate.heading.dCol : 0;
  };
  return freeKeys.reduce((best, key) => (depth(key) > depth(best) ? key : best), freeKeys[0]);
}

// How many gates the layout's traffic fills: the flights ordered (the 機場 panel's, else a default) over the
// flights each gate turns round in a day.
function getAirfieldGateCap(gateCount, dailyFlights, flightsPerGate = 3) {
  return Math.max(0, Math.min(gateCount, Math.ceil(Math.max(0, dailyFlights) / Math.max(1, flightsPerGate))));
}

// The most daily flights one route may have from what is laid: runways (each a run of six or more) and
// gates. Nothing flies without both a runway and a gate.
function getAirfieldMaxDaily(runways, gates, tuning = AIRFIELD_TRAFFIC) {
  if (!(runways > 0) || !(gates > 0)) return 0;
  return Math.min(tuning.maxDaily, tuning.baseDaily + tuning.runwayDaily * Math.min(runways, tuning.maxRunways)
    + Math.floor(gates / tuning.gatesPerDaily));
}

// ── the live layout, for the game ───────────────────────────────────────────────────────────────────
let airfieldTrafficCache = { at: -1e9, signature: '', entry: null };

function getAirfieldTrafficEntry(now = Date.now()) {
  if (typeof getAirfieldState !== 'function') return null;
  if (now - airfieldTrafficCache.at < 400) return airfieldTrafficCache.entry;
  const keys = Object.keys(getAirfieldState().tiles);
  // the painted terminals' gates serve the airfield only when no old 12x12 airport has them (its own planes use them)
  const oldAirport = typeof getAirportLot === 'function' && !!getAirportLot();
  const terminalGates = [
    ...(!oldAirport && typeof getAirfieldTerminalGates === 'function' ? getAirfieldTerminalGates() : []),
    // the parts-pack terminals belong to the airfield alone
    ...(typeof getBuildingFacilityEntries === 'function'
      ? getAirfieldPartTerminalGates(Object.keys(AIRFIELD_PART_TERMINALS).flatMap((type) => getBuildingFacilityEntries(type)))
      : []),
  ];
  const gateSig = terminalGates.map((g) => `${g.key}@${g.stand.row.toFixed(2)},${g.stand.col.toFixed(2)}>${g.heading.dRow},${g.heading.dCol}`).join(';');
  const signature = `${keys.join(',')}|${gateSig}|${keys.map((k) => getAirfieldState().tiles[k]).join('')}`;
  airfieldTrafficCache.at = now;
  if (signature === airfieldTrafficCache.signature) return airfieldTrafficCache.entry;
  airfieldTrafficCache.signature = signature;
  const kindAt = (row, col) => getAirfieldState().tiles[`${row}:${col}`] || null;
  const analysis = keys.length ? analyseAirfield(kindAt, terminalGates, keys) : null;
  airfieldTrafficCache.entry = analysis && analysis.runways.length && analysis.gates.length
    ? {
      id: AIRFIELD_TRAFFIC.id,
      type: 'airfield',
      modular: true,
      row: Math.round(analysis.gates[0].stand.row),
      col: Math.round(analysis.gates[0].stand.col),
      analysis,
      gateKeys: analysis.gates.map((g) => g.key),
      samples: [analysis.runways[0].tiles[0], analysis.runways[0].tiles[analysis.runways[0].tiles.length - 1],
        ...analysis.gates.map((g) => ({ row: Math.round(g.stand.row), col: Math.round(g.stand.col) }))],
    }
    : null;
  return airfieldTrafficCache.entry;
}

// The airfield as an airport for the economy: null without a runway and a gate; else its bounding lot
// (what the noise reaches from), its cap and its counts.
function getAirfieldAirport() {
  const entry = getAirfieldTrafficEntry();
  if (!entry) return null;
  const tiles = Object.keys(getAirfieldState().tiles).map((k) => k.split(':').map(Number));
  const rows = tiles.map(([r]) => r); const cols = tiles.map(([, c]) => c);
  const row = Math.min(...rows); const col = Math.min(...cols);
  const runways = entry.analysis.runways.length; const gates = entry.gateKeys.length;
  return {
    row, col, rows: Math.max(...rows) - row + 1, cols: Math.max(...cols) - col + 1,
    runways, gates,
    maxDaily: Math.min(AIRFIELD_TRAFFIC.maxDaily, getAirfieldMaxDaily(runways, gates)
      + (typeof getBuildingCount === 'function' ? getAirfieldTowerBonus(getBuildingCount) : 0)),
  };
}

// Whether the tiles a visit uses are all still laid (the aircraft layer asks while a plane is on them).
function airfieldTilesStillLaid(tileKeys) {
  if (typeof getAirfieldState !== 'function') return false;
  const tiles = getAirfieldState().tiles;
  return tileKeys.every((key) => !!tiles[key]);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRFIELD_TRAFFIC, AIRFIELD_PART_TERMINALS, getAirfieldPartTerminalGates, getAirfieldPartPicture, airfieldViewToLot, getAirfieldTowerBonus, findAirfieldRunways, analyseAirfield, planAirfieldVisit, airfieldRoutesConflict, pickAirfieldGateKey, getAirfieldGateCap, getAirfieldMaxDaily,
  };
}
