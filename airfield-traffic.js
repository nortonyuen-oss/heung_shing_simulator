// 模組機場的航班路線 (aircraft on the player's own airfield): reads the tile layout (airfield.js) and plans
// each visit over it - touch down on a runway, roll to an exit, taxi over taxiway/apron tiles to a gate, and
// the way back out to the runway's far end. Pure: the tests call it with plain functions for the map.
//
//  - a RUNWAY is a straight run of at least `minRunway` runway tiles (either axis; a cross has two);
//  - an EXIT is a taxiway/apron tile beside a runway tile (side on, not at the end of the run);
//  - a GATE is an apron tile with a painted terminal on one side and paving (apron/taxiway) on the opposite
//    side, from which a path of taxiway/apron tiles leads to some exit.
// Points are { row, col } with a tile's centre at the integer.

const AIRFIELD_TRAFFIC = Object.freeze({
  id: 'airfield:modular',
  minRunway: 6,
  approachLength: 16,        // tiles the final approach / the climb-out run beyond the runway
  defaultDailyFlights: 9,    // the timetable of a city with no 機場 panel yet (phase 4 gives it its own)
  standSetback: 0.15,        // the parked nose-in point, toward the terminal from the tile centre
});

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
// gates that search reaches.
function analyseAirfield(kindAt, terminalAt, keys) {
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
  keys.forEach((key) => {
    const [row, col] = key.split(':').map(Number);
    if (kindAt(row, col) !== 'A') return;
    for (const [dr, dc] of AIRFIELD_TRAFFIC_SIDES) {
      if (!terminalAt(row + dr, col + dc)) continue;
      const entry = { row: row - dr, col: col - dc };                  // the tile opposite the terminal
      if (!parent.has(airfieldTrafficKey(entry.row, entry.col))) continue;
      gates.push({ key: `mod:${row}:${col}`, row, col, toward: { dRow: dr, dCol: dc }, entry });
      break;
    }
  });
  gates.sort((a, b) => a.row - b.row || a.col - b.col);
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
  // the stand: nose-in toward the terminal
  const stand = shift(gate, { row: gate.toward.dRow, col: gate.toward.dCol }, AIRFIELD_TRAFFIC.standSetback);
  // exit tile -> ... -> gate entry, and back
  const toGate = [...tiles].reverse();    // from the exit tile in to the gate's entry
  const fromGate = tiles;                 // and from the entry back out to the exit tile
  const ground = [
    { ...touchdown, key: 'landStart' },
    { row: exitRunwayTile.row, col: exitRunwayTile.col, key: 'landEnd' },
    ...toGate.map((p) => ({ row: p.row, col: p.col })),
    { ...stand, key: 'gate' },
    ...fromGate.map((p) => ({ row: p.row, col: p.col })),
    { row: exitRunwayTile.row, col: exitRunwayTile.col },
    { row: at(lineIndex).row, col: at(lineIndex).col, key: 'takeoffStart' },
    { ...liftoff, key: 'liftoff' },
  ];
  const L = AIRFIELD_TRAFFIC.approachLength;
  return {
    gateKey,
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
    tiles: [...tiles.map((p) => airfieldTrafficKey(p.row, p.col)), airfieldTrafficKey(gate.row, gate.col),
      ...runway.tiles.map((p) => airfieldTrafficKey(p.row, p.col))],
  };
}

// How many gates the layout's traffic fills: the flights ordered (the 機場 panel's, else a default) over the
// flights each gate turns round in a day.
function getAirfieldGateCap(gateCount, dailyFlights, flightsPerGate = 3) {
  const flights = dailyFlights > 0 ? dailyFlights : AIRFIELD_TRAFFIC.defaultDailyFlights;
  return Math.max(0, Math.min(gateCount, Math.ceil(flights / Math.max(1, flightsPerGate))));
}

// ── the live layout, for the game ───────────────────────────────────────────────────────────────────
let airfieldTrafficCache = { at: -1e9, signature: '', entry: null };

function getAirfieldTrafficEntry(now = Date.now()) {
  if (typeof getAirfieldState !== 'function') return null;
  if (now - airfieldTrafficCache.at < 400) return airfieldTrafficCache.entry;
  const keys = Object.keys(getAirfieldState().tiles);
  const terminals = typeof getAirfieldTerminalTiles === 'function' ? getAirfieldTerminalTiles() : new Set();
  const signature = `${keys.join(',')}|${[...terminals].join(',')}|${keys.map((k) => getAirfieldState().tiles[k]).join('')}`;
  airfieldTrafficCache.at = now;
  if (signature === airfieldTrafficCache.signature) return airfieldTrafficCache.entry;
  airfieldTrafficCache.signature = signature;
  const kindAt = (row, col) => getAirfieldState().tiles[`${row}:${col}`] || null;
  const analysis = keys.length ? analyseAirfield(kindAt, (row, col) => terminals.has(`${row}:${col}`), keys) : null;
  airfieldTrafficCache.entry = analysis && analysis.runways.length && analysis.gates.length
    ? {
      id: AIRFIELD_TRAFFIC.id,
      type: 'airfield',
      modular: true,
      row: analysis.gates[0].row,
      col: analysis.gates[0].col,
      analysis,
      gateKeys: analysis.gates.map((g) => g.key),
      samples: [analysis.runways[0].tiles[0], analysis.runways[0].tiles[analysis.runways[0].tiles.length - 1],
        ...analysis.gates.map((g) => ({ row: g.row, col: g.col }))],
    }
    : null;
  return airfieldTrafficCache.entry;
}

// Whether the tiles a visit uses are all still laid (the aircraft layer asks while a plane is on them).
function airfieldTilesStillLaid(tileKeys) {
  if (typeof getAirfieldState !== 'function') return false;
  const tiles = getAirfieldState().tiles;
  return tileKeys.every((key) => !!tiles[key]);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRFIELD_TRAFFIC, findAirfieldRunways, analyseAirfield, planAirfieldVisit, getAirfieldGateCap,
  };
}
