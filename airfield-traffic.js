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

// The terminals of the airport parts pack (constants.js AIRPORT_PART_TYPES): their stands, measured off the
// picture each shows at map rotation 0 (Models/airPort/parts/<folder>/<folder>-rot0.png, the view the pack was
// drawn for). `tips` are where each jet bridge's cab ends, in the lot's own frame (rows and cols from its top
// corner, 0..size); the apron is along the lot's +row side, so a plane noses in toward -row, its door (left side)
// at the cab: it stands `standBack` rows out from the cab and `standAside` cols to its right. The other three
// pictures show the same lot turned, so the same stands serve every view.
const AIRFIELD_PART_TERMINALS = Object.freeze({
  airport_terminal_small: Object.freeze({
    size: 4,
    tips: Object.freeze([Object.freeze({ dRow: 2.67, dCol: 0.58 }), Object.freeze({ dRow: 2.55, dCol: 3.36 })]),
  }),
  airport_terminal_medium: Object.freeze({
    size: 6,
    tips: Object.freeze([
      Object.freeze({ dRow: 4.03, dCol: 0.94 }), Object.freeze({ dRow: 4.02, dCol: 2.79 }), Object.freeze({ dRow: 3.89, dCol: 4.48 }),
    ]),
  }),
});
const AIRFIELD_PART_STAND = Object.freeze({ standBack: 1.0, standAside: 0.3 });
// 控制塔: more daily flights on the airfield (the best tower built counts)
const AIRFIELD_TOWER_BONUS = Object.freeze({ airport_tower_small: 2, airport_tower_large: 3 });

// The stands of the parts-pack terminals standing at `entries` ([{ id, type, row, col }]): the same shape as
// getAirfieldTerminalGates' (a tile's centre at the integer, so the lot's frame is shifted half a tile).
function getAirfieldPartTerminalGates(entries, tuning = AIRFIELD_PART_STAND) {
  const out = [];
  (entries || []).forEach((entry) => {
    const terminal = AIRFIELD_PART_TERMINALS[entry.type];
    if (!terminal) return;
    terminal.tips.forEach((tip, index) => out.push({
      key: `mod:${entry.id}:${index}`,
      terminalId: entry.id,
      stand: { row: entry.row + tip.dRow - 0.5 + tuning.standBack, col: entry.col + tip.dCol - 0.5 + tuning.standAside },
      heading: { dRow: -1, dCol: 0 },
    }));
  });
  return out;
}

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
      const row = Math.round(gate.stand.row - gate.heading.dRow * step);
      const col = Math.round(gate.stand.col - gate.heading.dCol * step);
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
  };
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
    AIRFIELD_TRAFFIC, AIRFIELD_PART_TERMINALS, getAirfieldPartTerminalGates, getAirfieldTowerBonus, findAirfieldRunways, analyseAirfield, planAirfieldVisit, pickAirfieldGateKey, getAirfieldGateCap, getAirfieldMaxDaily,
  };
}
