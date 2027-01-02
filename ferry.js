// 渡海小輪 (docs/star-ferry-design.md): ferry piers on the shore, routes between them and Star
// Ferries sailing the water path. Phase 1: piers, routes and sailing; no passengers or fares yet.
//
// The state lives in the transport company's (transport-expansion.js `ferry`), one company for the
// buses and the ferries (Norton, 2026-10-09). Piers are drawn with the typhoon shelter's object
// sprites (real size, the view that faces the shore, turned with the map); the ferries with its
// boat sprites. A ferry's position is worked out from the clock, as the shelter boats' are: nothing
// moving is stored, so a reload or a fast-forward never drifts.

const FERRY = Object.freeze({
  pierCols: 2,
  pierRows: 2,
  pierCost: 2500,
  pierLengthM: 28,            // drawn across the 2 x 2 lot's middle, straddling the shoreline
  roadReach: 3,               // a road within this many tiles of the pier's land side
  bridgeClearance: 2,         // no bridge within this many tiles of a pier's lot, either way round
  speedTilesPerMinute: 1,     // sky minutes (getTyphoonShelterFleetClock)
  dwellMinutes: 5,            // alongside each pier
  turnCost: 4,                // tiles: the water path keeps to long straight runs
  lengthTiles: 1.84,          // 36.8 m, true to scale as the fishing boats are (Norton, 2026-12-28; 30 m until then)
  beamTiles: 0.46,            // 9.2 m over her belting
  berthGapTiles: 0.25,        // ~5 m off the pier's 28 m face: its tyre fenders stand out past it
  outTiles: 1,                // beyond its outer end it turns onto the route
  maxRoutes: 24,
  capacity: 400,              // passengers a ferry carries
  // flat fare per passenger (the Star Ferry's), in company dollars: what a bus rider pays for about
  // 20 tiles at the default fare (35 x 20 x TRANSPORT_FARE_ECONOMY_SCALE)
  fare: 0.1,
  // homes within this many tiles of the pier's shore side ride - a 10-tile circle - and only on its
  // own shore: reached over land from the pier, never across the water (Norton, 2026-10-10)
  catchmentRadius: 5,
  boardingShare: 3,           // times a bus stop's daily share: a crossing saves the long way round by road
  minZoom: 0.3,               // below this the ferries are a few pixels long: not drawn
  // the company's side (docs/star-ferry-design.md §3): a ferry costs three double-deckers; the
  // upkeep is a month's, the running cost per tile sailed; a pier has its own upkeep
  vesselPrice: 900,
  vesselMonthlyUpkeep: 30,
  tileRunningCost: 0.002,
  pierMonthlyUpkeep: 25,
  maxVesselsPerRoute: 6,
  objectId: 'starFerry',
  pierObjectId: 'ferryPier',
});

// 噴射水翼船 (vehicle-models-draft/boats/jetfoil.py): what sails the 港澳航線. A route is a jetfoil's by where
// it goes - 澳門 or, from the 港澳碼頭, the Greater Bay Area's other ports (region-connections.js) - so a save
// holds nothing new. She leaves the pier on her hull at a ferry's
// speed, rises on her foils `harbourTiles` out and flies from there; coming in she settles again.
const FERRY_JETFOIL_DESTINATION = 'macau';
const FERRY_JETFOIL_DESTINATIONS = Object.freeze(['macau', 'shekou', 'zhuhai', 'zhongshan', 'nansha', 'shunde']);
const FERRY_JETFOIL = Object.freeze({
  id: 'jetfoil',
  objectId: 'jetfoil1',             // afloat
  foilObjectId: 'jetfoil1fly',      // up on her foils
  icon: '🚤',
  speedTilesPerMinute: 2.5,         // on her foils: 43 knots, held back from the true four times a Star Ferry's
  harbourTiles: 5,                  // afloat, at FERRY.speedTilesPerMinute
  capacity: 260,
  fare: 0.2,                        // twice a ferry's, before the longer crossing's share (getFerryRouteFareFactor)
  vesselPrice: 2400,
  vesselMonthlyUpkeep: 80,
  tileRunningCost: 0.01,            // two gas turbines
});
const FERRY_STAR = Object.freeze({
  id: 'star', objectId: FERRY.objectId, icon: '⛴', speedTilesPerMinute: FERRY.speedTilesPerMinute, capacity: FERRY.capacity, fare: FERRY.fare,
  vesselPrice: FERRY.vesselPrice, vesselMonthlyUpkeep: FERRY.vesselMonthlyUpkeep, tileRunningCost: FERRY.tileRunningCost,
});

// The kind of vessel a route is sailed with.
function getFerryRouteClass(route) {
  return FERRY_JETFOIL_DESTINATIONS.includes(route?.offMap?.destination) ? FERRY_JETFOIL : FERRY_STAR;
}

const FERRY_DIRS = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });
const FERRY_OPPOSITE = Object.freeze({ n: 's', s: 'n', e: 'w', w: 'e' });
// The two ways along a pier's face, by its shore side.
const FERRY_ALONG = Object.freeze({ n: ['w', 'e'], s: ['w', 'e'], e: ['n', 's'], w: ['n', 's'] });
// A Star Ferry never turns round - it is double-ended and simply sails the other way. So one view
// per axis whichever way along it it goes: drawn by the axis, not the heading (n and s alike, e and w).
const FERRY_DRAW_HEADING = Object.freeze({ n: 'n', s: 'n', e: 'e', w: 'e' });

const FERRY_ROUTE_COLORS = Object.freeze(['#1f8a5b', '#c2412d', '#2f6db3', '#c79a1c', '#7a4fb3', '#178a96']);

function ferryT(key, fallback, vars = {}) {
  if (typeof t !== 'function') return fallback.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const out = t(key, vars);
  return out && out !== key ? out : fallback.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// ── State ─────────────────────────────────────────────────────────────────────

function normalizeFerryState(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const piers = (Array.isArray(src.piers) ? src.piers : []).map((p) => {
    const row = Math.floor(Number(p?.row)); const col = Math.floor(Number(p?.col));
    if (!p?.id || !Number.isFinite(row) || !Number.isFinite(col) || !FERRY_DIRS[p.land]) return null;
    return { id: String(p.id).slice(0, 40), ...(p.kind === 'macau' ? { kind: 'macau' } : {}), row, col, land: p.land, name: String(p.name || '').slice(0, 40),
      // named after its place until the player renames it (transit-station-names.js)
      ...((typeof isTransitStationAutoNamed === 'function' ? isTransitStationAutoNamed('ferry', p) : p?.autoName === true) ? { autoName: true } : {}),
      // its queue: fractional, so a quiet pier's few riders an hour still add up
      waiting: Math.max(0, Math.min(9999, Number(p.waiting) || 0)),
      // riders held back by a storm signal (as for bus stops, transport-expansion.js)
      stormBacklog: Math.max(0, Math.min(9999, Number(p.stormBacklog) || 0)) };
  }).filter(Boolean);
  const pierIds = new Set(piers.map((p) => p.id));
  const legacyFleet = new Map();   // a save from before the fleet: route id -> [ferries' passengers aboard]
  const routes = (Array.isArray(src.routes) ? src.routes : []).map((r, i) => {
    const ids = (Array.isArray(r?.pierIds) ? r.pierIds : []).map(String).filter((id) => pierIds.has(id));
    // 區外航線 (docs/region-transit-design.md): one pier, and the far end off the map
    const offMap = normalizeFerryOffMap(r?.offMap);
    if (!r?.id || ids.length < (offMap ? 1 : 2)) return null;
    const id = String(r.id).slice(0, 40);
    if (!Array.isArray(src.vessels)) {
      const n = Math.max(0, Math.min(FERRY.maxVesselsPerRoute, Math.floor(Number(r.vessels ?? 1))));
      legacyFleet.set(id, Array.from({ length: n }, (_, k) => Number(r.aboard?.[k]) || 0));
    }
    return {
      id,
      pierIds: ids.slice(0, offMap ? 1 : 2),
      ...(offMap ? { offMap } : {}),
      color: typeof r.color === 'string' && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : FERRY_ROUTE_COLORS[i % FERRY_ROUTE_COLORS.length],
      status: r.status === 'suspended' ? 'suspended' : 'active',
      // the month's takings so far (settleFerryMonth), and the months before
      monthToDatePassengers: Math.max(0, Math.floor(Number(r.monthToDatePassengers) || 0)),
      monthToDateRevenue: Math.max(0, Number(r.monthToDateRevenue) || 0),
      history: (Array.isArray(r.history) ? r.history : []).slice(-24).map((h) => ({
        year: Math.floor(Number(h?.year) || 0), month: Math.floor(Number(h?.month) || 0),
        passengers: Math.max(0, Math.floor(Number(h?.passengers) || 0)),
        revenue: Number(h?.revenue) || 0, cost: Number(h?.cost) || 0, net: Number(h?.net) || 0,
      })),
    };
  }).filter(Boolean);
  const routeIds = new Set(routes.map((r) => r.id));
  let nextVesselId = Math.max(1, Math.floor(Number(src.nextVesselId) || 1));
  let vessels;
  if (Array.isArray(src.vessels)) {
    vessels = src.vessels.map((v) => normalizeFerryVessel(v, routeIds)).filter(Boolean);
  } else {
    // spaced evenly round the timetable, as they sailed before
    vessels = [];
    legacyFleet.forEach((aboard, routeId) => aboard.forEach((n, k) => vessels.push(normalizeFerryVessel({
      id: `ferry-${nextVesselId++}`, routeId, phase: k / aboard.length, aboard: n, purchasePrice: FERRY.vesselPrice,
    }, routeIds))));
  }
  const used = vessels.map((v) => Number(String(v.id).replace(/^ferry-/, '')) || 0);
  nextVesselId = Math.max(nextVesselId, ...used.map((n) => n + 1));
  const surge = Number(src.stormSurgeHour);
  return {
    piers, routes, vessels, nextId: Math.max(1, Math.floor(Number(src.nextId) || 1)), nextVesselId,
    // the hour a storm's held-back riders last reached the piers (accrueFerryPiersForHour)
    stormSurgeHour: src.stormSurgeHour !== null && Number.isInteger(surge) && surge >= 0 && surge < 24 ? surge : null,
  };
}

// A route's far end off the map: the district it sails to, the map edge it leaves by and the edge
// tile picked there, and the riders waiting at the far end (as a pier's queue).
function normalizeFerryOffMap(raw) {
  if (!raw || typeof raw !== 'object' || !FERRY_DIRS[raw.side]) return null;
  const destination = String(raw.destination || '').slice(0, 40);
  const row = Math.floor(Number(raw.row)); const col = Math.floor(Number(raw.col));
  if (!destination || !Number.isFinite(row) || !Number.isFinite(col)) return null;
  return {
    side: raw.side, destination, row, col,
    waiting: Math.max(0, Math.min(9999, Number(raw.waiting) || 0)),
    stormBacklog: Math.max(0, Math.min(9999, Number(raw.stormBacklog) || 0)),
  };
}

// One ferry of the company's (a Star Ferry): its place in its route's timetable (`phase`, the share
// of a round trip it runs ahead of the clock), its worth and wear, and what it is doing.
function normalizeFerryVessel(v, routeIds) {
  if (!v?.id || !routeIds.has(String(v.routeId))) return null;
  const num = (x, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
  const status = ['active', 'servicing', 'broken_down', 'laid_up'].includes(v.status) ? v.status : 'active';
  return {
    id: String(v.id).slice(0, 40),
    routeId: String(v.routeId),
    phase: ((num(v.phase) % 1) + 1) % 1,
    purchasePrice: Math.max(0, num(v.purchasePrice, FERRY.vesselPrice)),
    condition: Math.max(0, Math.min(1, num(v.condition, 1))),
    minutesSinceService: Math.max(0, num(v.minutesSinceService)),
    status,
    // off the timetable since this sky minute (in the yard, or broken down where it lay), and for how
    // much longer: on its return it carries on from where it stopped
    downStartedAt: status === 'active' ? null : num(v.downStartedAt),
    downMinutesRemaining: status === 'active' ? 0 : Math.max(0, num(v.downMinutesRemaining)),
    // laid up (停航) alongside this pier of its route (0 or 1) - where it last berthed
    laidUpPier: status === 'laid_up' ? (num(v.laidUpPier) === 1 ? 1 : 0) : null,
    sellAtNextPier: !!v.sellAtNextPier,
    aboard: Math.max(0, Math.min(FERRY.capacity, Math.floor(num(v.aboard)))),
    ageMonths: Math.max(0, Math.floor(num(v.ageMonths))),
    tilesThisMonth: Math.max(0, num(v.tilesThisMonth)),
    monthToDateRevenue: Math.max(0, num(v.monthToDateRevenue)),
    lastMonthRevenue: Math.max(0, num(v.lastMonthRevenue)),
  };
}

function getFerryState() {
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (!transport) return normalizeFerryState(null);
  if (!transport.ferry) transport.ferry = normalizeFerryState(null);
  return transport.ferry;
}

// ── Piers ─────────────────────────────────────────────────────────────────────

// The lot a pier stands on: a ferry pier's 2 x 2, or the 港澳碼頭's (macau-terminal.js).
function getFerryPierLot(pier) {
  if (pier?.kind !== 'macau' || typeof getMacauTerminalFootprint !== 'function') return { row: pier.row, col: pier.col, rows: FERRY.pierRows, cols: FERRY.pierCols };
  const { footprintCols, footprintRows } = getMacauTerminalFootprint(FERRY_OPPOSITE[pier.land]);
  return { row: pier.row, col: pier.col, rows: footprintRows, cols: footprintCols };
}

// The pier's tiles on its shore, where its passengers come from.
function getFerryPierShoreTiles(pier) {
  if (pier?.kind === 'macau' && typeof getMacauTerminalShoreTiles === 'function') return getMacauTerminalShoreTiles(pier.row, pier.col, FERRY_OPPOSITE[pier.land]);
  return ferryPierHalfTiles(pier.row, pier.col, pier.land);
}

function ferryPierTiles(row, col) {
  const out = [];
  for (let r = row; r < row + FERRY.pierRows; r++) for (let c = col; c < col + FERRY.pierCols; c++) out.push([r, c]);
  return out;
}

// The two tiles just outside the lot on side `dir`.
function ferryPierSideTiles(row, col, dir) {
  if (dir === 'n') return [[row - 1, col], [row - 1, col + 1]];
  if (dir === 's') return [[row + FERRY.pierRows, col], [row + FERRY.pierRows, col + 1]];
  if (dir === 'w') return [[row, col - 1], [row + 1, col - 1]];
  return [[row, col + FERRY.pierCols], [row + 1, col + FERRY.pierCols]];
}

// The half of the lot on side `dir` (the two tiles of the lot nearest it).
function ferryPierHalfTiles(row, col, dir) {
  if (dir === 'n') return [[row, col], [row, col + 1]];
  if (dir === 's') return [[row + 1, col], [row + 1, col + 1]];
  if (dir === 'w') return [[row, col], [row + 1, col]];
  return [[row, col + 1], [row + 1, col + 1]];
}

/**
 * Whether a pier may stand with its top corner at (row, col). Pure. It straddles the shoreline:
 * the lot's half on one side is the shore (sand or flat ground at the water's edge), the other half
 * water, with open water beyond for the ferry and a road near the shore.
 * ctx: { isInside(r, c), isWater(r, c), isShore(r, c) (flat free land), isRoad(r, c), isBlocked(r, c) }
 * Returns { land } (the shore side, n/e/s/w) or { code }: 'outside', 'occupied', 'notShore' (no half
 * on the shore with the other on the water), 'nearBridge' (a bridge within FERRY.bridgeClearance
 * tiles, when ctx.isBridge is given), 'noSea' (no open water three tiles out) or 'noRoad'.
 */
function whyNotFerryPierAt(row, col, ctx) {
  for (const [r, c] of ferryPierTiles(row, col)) {
    if (!ctx.isInside(r, c)) return { code: 'outside' };
    if (ctx.isBlocked(r, c)) return { code: 'occupied' };
  }
  // a span close by would hide the ferries at the berths (bridges draw below every object)
  if (ctx.isBridge) {
    const k = FERRY.bridgeClearance;
    for (let r = row - k; r < row + FERRY.pierRows + k; r++) {
      for (let c = col - k; c < col + FERRY.pierCols + k; c++) if (ctx.isInside(r, c) && ctx.isBridge(r, c)) return { code: 'nearBridge' };
    }
  }
  const shores = ['n', 'e', 's', 'w'].filter((dir) => ferryPierHalfTiles(row, col, dir).every(([r, c]) => ctx.isShore(r, c))
    && ferryPierHalfTiles(row, col, FERRY_OPPOSITE[dir]).every(([r, c]) => ctx.isWater(r, c)));
  if (!shores.length) return { code: 'notShore' };
  let failure = 'noSea';
  for (const land of shores) {
    // the berths and the way out: open water three tiles out from the lot's sea face (no bridge
    // over it - a span in front of the berth would hide the ferry lying there)
    const [dr, dc] = FERRY_DIRS[FERRY_OPPOSITE[land]];
    const sea = [1, 2, 3].flatMap((k) => ferryPierSideTiles(row, col, FERRY_OPPOSITE[land]).map(([r, c]) => [r + dr * (k - 1), c + dc * (k - 1)]));
    if (!sea.every(([r, c]) => ctx.isInside(r, c) && ctx.isWater(r, c) && !ctx.isBlocked(r, c))) continue;
    failure = 'noRoad';
    const near = ferryPierHalfTiles(row, col, land).some(([lr, lc]) => {
      for (let r = lr - FERRY.roadReach; r <= lr + FERRY.roadReach; r++) {
        for (let c = lc - FERRY.roadReach; c <= lc + FERRY.roadReach; c++) if (ctx.isInside(r, c) && ctx.isRoad(r, c)) return true;
      }
      return false;
    });
    if (near) return { land };
  }
  return { code: failure };
}

// The berths: a ferry lies side-on along one of the pier's flanks - the two faces running out from
// the shore - square to the coastline, its gangway to the pier. Star Ferry piers have berthed them
// alongside since 1907 (Gwulo: "go alongside and berth parallel to the quay wall"). [{ side,
// berth: { r, c, dir }, point, tile }] for the flank on each side: `berth` its centre (its inner
// end at the shoreline), `point` straight out to sea past its outer end, where it turns onto the
// route, `tile` the water tile there.
function ferryBerthEnds(pier, berthOffset = null) {
  // (the 港澳碼頭's, in its channel: each leaves by its own way, `leave`)
  if (pier?.kind === 'macau' && typeof getMacauTerminalBerths === 'function') return getMacauTerminalBerths(pier);
  const sea = FERRY_OPPOSITE[pier.land];
  const [sr, sc] = FERRY_DIRS[sea];
  return FERRY_ALONG[pier.land].map((flank) => {
    // the 渡輪泊位校正 tool's nudge for this berth, in metres: further off the pier, further out
    const nudge = berthOffset ? berthOffset(pier, flank) : null;
    const out = FERRY.lengthTiles / 2 + FERRY.berthGapTiles + (Number(nudge?.outM) || 0) / 20;
    const side = FERRY.pierLengthM / 2 / 20 + FERRY.beamTiles / 2 + FERRY.berthGapTiles + (Number(nudge?.gapM) || 0) / 20;
    const [fr, fc] = FERRY_DIRS[flank];
    const berth = { r: pier.row + 0.5 + sr * out + fr * side, c: pier.col + 0.5 + sc * out + fc * side, dir: sea };
    const reach = FERRY.lengthTiles / 2 + FERRY.outTiles;
    const point = { r: berth.r + sr * reach, c: berth.c + sc * reach };
    return { side: flank, berth, point, tile: [Math.round(point.r), Math.round(point.c)] };
  });
}

// The first berth (the tests' and the inspector's reference).
function ferryBerthPoint(pier) {
  return ferryBerthEnds(pier)[0].berth;
}

// ── Water paths ───────────────────────────────────────────────────────────────

/**
 * The cheapest water path from one pier to another: 4-connected, each turn costing FERRY.turnCost
 * tiles so it sails in long straight runs. Pure. passable(r, c) for open water; height/width the
 * map's. Returns [[r, c], ...] from one of A's berth ends to one of B's, or null.
 */
function findFerryPath(from, to, passable, height, width, berthOffset = null) {
  // (from.startTiles: a cruise ship's run-in off its terminal, cruise-terminal.js, leaving by from.leaveDir)
  const starts = (Array.isArray(from?.startTiles) ? from.startTiles.map((tile) => ({ tile })) : ferryBerthEnds(from, berthOffset))
    .filter(({ tile: [r, c] }) => passable(r, c));
  // (to.goalTiles: the water at the map edge a route off the map leaves by)
  const goalTiles = Array.isArray(to?.goalTiles) ? to.goalTiles : ferryBerthEnds(to, berthOffset).map(({ tile }) => tile);
  const goals = new Set(goalTiles.filter(([r, c]) => passable(r, c)).map(([r, c]) => r * width + c));
  if (!starts.length || !goals.size) return null;
  const dirs = ['n', 'e', 's', 'w'];
  const N = height * width * 4;
  const dist = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const heap = [];
  const push = (d, s) => {
    heap.push([d, s]); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = () => {
    const top = heap[0]; const last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1; const r = l + 1; let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
    }
    return top;
  };
  // straight out to sea from the berth it leaves
  starts.forEach(({ tile: [r, c], leave }) => { const s = (r * width + c) * 4 + dirs.indexOf(leave || from?.leaveDir || FERRY_OPPOSITE[from.land]); dist[s] = 0; push(0, s); });
  let found = -1;
  while (heap.length) {
    const [d, s] = pop();
    if (d > dist[s]) continue;
    const cell = s >> 2; const di = s & 3;
    if (goals.has(cell)) { found = s; break; }
    const r = Math.floor(cell / width); const c = cell % width;
    for (let ni = 0; ni < 4; ni++) {
      const [dr, dc] = FERRY_DIRS[dirs[ni]];
      const nr = r + dr; const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= height || nc >= width || !passable(nr, nc)) continue;
      const ns = (nr * width + nc) * 4 + ni;
      const nd = d + 1 + (ni === di ? 0 : FERRY.turnCost);
      if (nd < dist[ns]) { dist[ns] = nd; prev[ns] = s; push(nd, ns); }
    }
  }
  if (found < 0) return null;
  const path = [];
  for (let s = found; s >= 0; s = prev[s]) {
    const cell = s >> 2;
    const last = path[path.length - 1];
    const r = Math.floor(cell / width); const c = cell % width;
    if (!last || last[0] !== r || last[1] !== c) path.push([r, c]);
  }
  return path.reverse();
}

// A leg as a polyline: alongside A's flank, straight out to sea, the path, straight in alongside
// B's. { points, lengths, total, from, to } - from/to the berths used, each heading the way the
// ferry leaves A (out to sea) and lies at B (in from it): square to the shore either way.
function ferryLeg(from, to, path, berthOffset = null) {
  const same = (t, p) => p && t[0] === p[0] && t[1] === p[1];
  const endsA = ferryBerthEnds(from, berthOffset);
  const endsB = ferryBerthEnds(to, berthOffset);
  const endA = endsA.find((e) => same(e.tile, path[0])) || endsA[0];
  const endB = endsB.find((e) => same(e.tile, path[path.length - 1])) || endsB[0];
  const a = endA.berth;
  const b = endB.berth;
  const points = [[a.r, a.c], [endA.point.r, endA.point.c], ...path.slice(1, -1).map(([r, c]) => [r, c]),
    [endB.point.r, endB.point.c], [b.r, b.c]];
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return { points, lengths, total: lengths[lengths.length - 1], from: { ...a, dir: endA.leave || FERRY_OPPOSITE[from.land] }, to: { ...b, dir: endB.leave ? FERRY_OPPOSITE[endB.leave] : to.land } };
}

function ferryHeading(dr, dc, fallback) {
  if (Math.abs(dr) < 1e-9 && Math.abs(dc) < 1e-9) return fallback;
  return Math.abs(dr) >= Math.abs(dc) ? (dr > 0 ? 's' : 'n') : (dc > 0 ? 'e' : 'w');
}

// The point `d` tiles along a leg, heading the way it goes.
function ferryPointAlong(leg, d) {
  const { points, lengths } = leg;
  const x = Math.max(0, Math.min(leg.total, d));
  let i = 1;
  while (i < lengths.length - 1 && lengths[i] < x) i++;
  const seg = lengths[i] - lengths[i - 1] || 1;
  const k = (x - lengths[i - 1]) / seg;
  const [r0, c0] = points[i - 1]; const [r1, c1] = points[i];
  return { r: r0 + (r1 - r0) * k, c: c0 + (c1 - c0) * k, dir: ferryHeading(r1 - r0, c1 - c0, leg.from.dir) };
}

// Minutes to sail a leg, and how far along it a vessel is that many minutes after setting out. A
// jetfoil's leg (`flying`) has its first or last harbourTiles (`harbour`: 'start' | 'end') at a ferry's speed - more where
// her berth lies deeper in (`channel`: the run from it to the open sea), so that she never flies between the piers.
function ferryLegHarbour(leg) {
  return leg.flying ? Math.min(Math.max(FERRY_JETFOIL.harbourTiles, (leg.channel || 0) + 1), leg.total) : 0;
}

function ferryLegMinutes(leg) {
  if (!leg.flying) return leg.total / FERRY.speedTilesPerMinute;
  const slow = ferryLegHarbour(leg);
  return slow / FERRY.speedTilesPerMinute + (leg.total - slow) / FERRY_JETFOIL.speedTilesPerMinute;
}

function ferryLegDistance(leg, minutes) {
  if (!leg.flying) return minutes * FERRY.speedTilesPerMinute;
  const slow = ferryLegHarbour(leg);
  if (leg.harbour === 'start') {
    const out = slow / FERRY.speedTilesPerMinute;
    return minutes <= out ? minutes * FERRY.speedTilesPerMinute : slow + (minutes - out) * FERRY_JETFOIL.speedTilesPerMinute;
  }
  const flown = (leg.total - slow) / FERRY_JETFOIL.speedTilesPerMinute;
  return minutes <= flown ? minutes * FERRY_JETFOIL.speedTilesPerMinute : leg.total - slow + (minutes - flown) * FERRY.speedTilesPerMinute;
}

// The point on a leg `minutes` after setting out. A jetfoil's also says whether she is up on her
// foils, and whether she is backing onto her berth: the last run in, so that she lies bow to the sea.
function ferrySailingPoint(leg, minutes) {
  const d = ferryLegDistance(leg, minutes);
  const point = { ...ferryPointAlong(leg, d), state: 'sailing', pier: null };
  if (!leg.flying) return point;
  const slow = ferryLegHarbour(leg);
  const foil = leg.harbour === 'start' ? d > slow : d < leg.total - slow;
  const astern = leg.harbour === 'end' && d >= leg.lengths[leg.lengths.length - 2];
  return { ...point, ...(foil ? { foil: true } : {}), ...(astern ? { astern: true } : {}) };
}

/**
 * Where ferry `index` of `count` on a route is at clock minute `t`. Pure: legs { out, back } are
 * ferryLeg()s. The ferries share one timetable, evenly apart: alongside A, across, alongside B,
 * back. Returns { r, c, dir, state: 'alongside'|'sailing', pier: 0|1|null }.
 */
// A round trip in clock minutes: alongside A, across, alongside B, back.
function ferryCycleMinutes(legs) {
  // (a route off the map spends its leg out there and back at the far end, out of sight)
  if (!legs.out.flying) return 2 * FERRY.dwellMinutes + (legs.out.total + legs.back.total) / FERRY.speedTilesPerMinute + (legs.offMapMinutes || 0);
  return 2 * FERRY.dwellMinutes + ferryLegMinutes(legs.out) + ferryLegMinutes(legs.back) + (legs.offMapMinutes || 0);
}

// Where a ferry `phase` of a round trip ahead of the clock is at clock minute t.
function ferryVesselPointAt(legs, t, phase = 0) {
  const dwell = FERRY.dwellMinutes;
  const outT = ferryLegMinutes(legs.out);
  const cycle = ferryCycleMinutes(legs);
  let p = ((t + cycle * phase) % cycle + cycle) % cycle;
  if (p < dwell) return { ...legs.out.from, state: 'alongside', pier: 0 };
  p -= dwell;
  if (p < outT) return ferrySailingPoint(legs.out, p);
  p -= outT;
  const offMap = legs.offMapMinutes || 0;
  if (p < dwell + offMap) return { ...legs.out.to, state: offMap ? 'offMap' : 'alongside', pier: 1 };
  p -= dwell + offMap;
  return ferrySailingPoint(legs.back, p);
}

// The `index`-th of `count` ferries spaced evenly round the timetable.
function ferryVesselPoint(legs, t, index = 0, count = 1) {
  return ferryVesselPointAt(legs, t, index / Math.max(1, count));
}

/**
 * The berthings in clock minutes (t0, t1] of ferries at the given phases, in order. Pure.
 * [{ t, vessel (index into phases), pier: 0|1 }] - a ferry berths at A at the start of each round
 * trip and at B when the outward leg ends.
 */
function ferryArrivalsAt(legs, t0, t1, phases) {
  const dwell = FERRY.dwellMinutes;
  const outT = ferryLegMinutes(legs.out);
  const cycle = ferryCycleMinutes(legs);
  const out = [];
  if (!(t1 > t0) || !(cycle > 0)) return out;
  phases.forEach((phaseShare, v) => {
    const offset = cycle * phaseShare;
    // (off the map it reaches the far end half way through its time out there)
    for (const [pier, phase] of [[0, 0], [1, dwell + outT + (legs.offMapMinutes || 0) / 2]]) {
      // t + offset = k * cycle + phase
      for (let k = Math.floor((t0 + offset - phase) / cycle) + 1; ; k++) {
        const t = k * cycle + phase - offset;
        if (t > t1) break;
        if (t > t0) out.push({ t, vessel: v, pier });
      }
    }
  });
  return out.sort((a, b) => a.t - b.t || a.vessel - b.vessel);
}

// The same for `count` ferries spaced evenly.
function ferryArrivals(legs, t0, t1, count = 1) {
  const n = Math.max(1, count);
  return ferryArrivalsAt(legs, t0, t1, Array.from({ length: n }, (_, v) => v / n));
}

// Where a new ferry joins a timetable: in the middle of the widest gap between those already on it,
// so none of them has to move.
function ferryJoiningPhase(phases) {
  if (!phases.length) return 0;
  const sorted = [...phases].sort((a, b) => a - b);
  let best = { gap: -1, at: 0 };
  sorted.forEach((p, i) => {
    const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 1;
    if (next - p > best.gap) best = { gap: next - p, at: (p + (next - p) / 2) % 1 };
  });
  return best.at;
}

/**
 * A ferry berths: everyone aboard (from the other pier) goes ashore and pays the flat fare, then
 * the pier's queue boards up to the capacity. Pure. Returns { alighting, boarding, revenue }.
 */
function ferryBerthing(aboard, waiting, vesselClass = FERRY_STAR) {
  const alighting = Math.max(0, Math.floor(aboard || 0));
  const boarding = Math.min(Math.max(0, Math.floor(waiting || 0)), vesselClass.capacity);
  return { alighting, boarding, revenue: alighting * vesselClass.fare };
}

// ── In the game ───────────────────────────────────────────────────────────────

// 渡輪泊位校正 (ferry-berth-calibrator.js): a nudge per berth as drawn - by which way the pier's
// shore side faces on screen (that picks its art) and which side of it the berth lies on screen,
// `${shoreFacing}|left|right` -> { gapM, outM }. Shipped in data/ferry-berths.json.
const FERRY_BERTHS_URL = 'data/ferry-berths.json';
let ferryBerthCalibration = {};
let ferryBerthRevision = 0;

function setFerryBerthCalibration(berths) {
  ferryBerthCalibration = {};
  Object.entries(berths && typeof berths === 'object' ? berths : {}).forEach(([key, v]) => {
    const gapM = Number(v?.gapM) || 0; const outM = Number(v?.outM) || 0;
    if (gapM || outM) ferryBerthCalibration[key] = { gapM, outM };
  });
  ferryBerthRevision += 1;
}

function getFerryBerthCalibration() { return { ...ferryBerthCalibration }; }

function loadFerryBerths() {
  if (typeof fetch !== 'function') return Promise.resolve();
  return fetch(`${FERRY_BERTHS_URL}?v=${Date.now()}`, { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => { if (data) setFerryBerthCalibration(data.berths); })
    .catch(() => {});
}

function getFerryBerthKey(pier, flank, rotation) {
  const shore = getTyphoonShelterScreenFacing(pier.land, rotation);
  const side = getTyphoonShelterScreenFacing(flank, rotation);
  return `${shore}|${side === 'sw' || side === 'nw' ? 'left' : 'right'}`;
}

// The nudge for a berth at the map's present turn.
function getFerryBerthOffset(pier, flank) {
  if (typeof getTyphoonShelterScreenFacing !== 'function') return null;
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  return ferryBerthCalibration[getFerryBerthKey(pier, flank, rotation)] || null;
}

function isFerryRuntime() {
  return typeof mapData !== 'undefined' && typeof isInsideMap === 'function';
}

// Whether a bridge tile at (row, col) would stand within FERRY.bridgeClearance of a pier's lot.
function isNearFerryPier(row, col) {
  const k = FERRY.bridgeClearance;
  return getFerryState().piers.some((p) => {
    const lot = getFerryPierLot(p);
    return row >= lot.row - k && row < lot.row + lot.rows + k && col >= lot.col - k && col < lot.col + lot.cols + k;
  });
}

function getFerryPierAt(row, col) {
  return getFerryState().piers.find((p) => {
    const lot = getFerryPierLot(p);
    return row >= lot.row && row < lot.row + lot.rows && col >= lot.col && col < lot.col + lot.cols;
  }) || null;
}

// Tiles no pier may take and no ferry may cross: typhoon shelter water and its breakwaters, and a
// 海鮮舫 or the 海運大廈 (harbour-city.js) out at sea.
function getFerryShelterTiles() {
  const out = new Set();
  if (typeof getTyphoonShelterAnalyses !== 'function') return out;
  getTyphoonShelterAnalyses().forEach((a) => {
    a?.basin?.forEach((k) => out.add(k));
    a?.ring?.forEach((k) => out.add(k));
  });
  (typeof city !== 'undefined' && city.typhoonShelters?.moorings || []).forEach((m) => {
    for (let r = m.row; r < m.row + m.rows; r++) for (let c = m.col; c < m.col + m.cols; c++) out.add(`${r}:${c}`);
  });
  if (typeof addOceanTerminalTiles === 'function') addOceanTerminalTiles(out);
  return out;
}

function getFerryPierContext() {
  const shelter = getFerryShelterTiles();
  const id = (r, c) => (typeof getTileId === 'function' ? getTileId(r, c) : `${r}:${c}`);
  return {
    isInside: (r, c) => isInsideMap(r, c),
    isWater: (r, c) => mapData[r][c] === WATER && !(typeof isBridgeTile === 'function' && isBridgeTile(r, c)),
    // the shore half: sand or flat ground at sea level, nothing built on it
    isShore: (r, c) => [BEACH, GROUND, DIRT].includes(mapData[r][c]) && (typeof getTileHeight !== 'function' || getTileHeight(r, c) === 0)
      && !(typeof isTyphoonShelterPavedTile === 'function' && isTyphoonShelterPavedTile(r, c)),
    isRoad: (r, c) => mapData[r][c] === ROAD,
    // (and a railway viaduct over the sea: metro-surface.js)
    isBridge: (r, c) => (typeof isBridgeTile === 'function' && isBridgeTile(r, c))
      || (mapData[r][c] === WATER && typeof isRailViaductTile === 'function' && isRailViaductTile(r, c)),
    isBlocked: (r, c) => shelter.has(`${r}:${c}`) || !!getFerryPierAt(r, c)
      || !!buildingData[id(r, c)] || !!activeScene?.buildingSprites?.has(id(r, c)),
  };
}

const FERRY_REFUSALS = Object.freeze({
  outside: ['ferry.pier.outside', '超出地圖範圍。'],
  occupied: ['ferry.pier.occupied', '呢度已經有嘢（避風塘、橋、碼頭或者建築物）。'],
  notShore: ['ferry.pier.notShore', '碼頭要起喺岸邊：2 × 2 格一半係沙灘或者平地，一半係水。'],
  nearBridge: ['ferry.pier.nearBridge', '碼頭 2 格範圍內唔可以有橋。'],
  noSea: ['ferry.pier.noSea', '碼頭對出三格要係開闊水面（唔可以有橋），畀渡輪泊埋同駛出。'],
  noRoad: ['ferry.pier.noRoad', '碼頭岸邊 3 格內要有馬路。'],
});

// Why a pier may not stand at (row, col), as a sentence; null when it may.
function whyNotFerryPier(row, col) {
  const res = whyNotFerryPierAt(row, col, getFerryPierContext());
  if (!res.code) return null;
  return ferryT(...FERRY_REFUSALS[res.code]);
}

function placeFerryPier(scene, row, col) {
  const res = whyNotFerryPierAt(row, col, getFerryPierContext());
  const warn = (msg) => { if (typeof showToast === 'function') showToast(msg, 'warning'); return false; };
  if (res.code) return warn(ferryT(...FERRY_REFUSALS[res.code]));
  const spend = typeof spendTransportConstruction === 'function' ? spendTransportConstruction : spendBudget;
  if (!spend(FERRY.pierCost)) return warn(ferryT('ferry.pier.funds', '公司資金唔夠起碼頭（要 ${cost}）。', { cost: FERRY.pierCost.toLocaleString() }));
  // the trees on its shore half go, as under any building
  ferryPierHalfTiles(row, col, res.land).forEach(([r, c]) => { if (typeof removeTree === 'function') removeTree(scene, r, c); });
  const state = getFerryState();
  const n = state.nextId++;
  state.piers.push({ id: `pier-${n}`, row, col, land: res.land, name: ferryT('ferry.pier.name', '渡輪碼頭 {n}', { n }), autoName: true, waiting: 0 });
  // (named after its place: transit-station-names.js)
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  ferryNetworkRevision += 1;
  syncFerryPiers(scene);
  if (typeof showToast === 'function') showToast(ferryT('ferry.pier.built', '起好渡輪碼頭。用「渡輪航線」連接兩個碼頭。'), 'success');
  return true;
}

// The bulldozer on a pier: pulled down with every route that calls at it (asked first).
function demolishFerryPierAt(scene, row, col, { confirmed = false } = {}) {
  const pier = getFerryPierAt(row, col);
  if (!pier) return false;
  const state = getFerryState();
  const routes = state.routes.filter((r) => r.pierIds.includes(pier.id));
  const question = routes.length
    ? ferryT('ferry.pier.confirmDemolishRoutes', '拆走「{name}」？用佢嘅 {n} 條航線會一齊取消。', { name: pier.name, n: routes.length })
    : ferryT('ferry.pier.confirmDemolish', '拆走「{name}」？', { name: pier.name });
  if (!confirmed && typeof confirm === 'function' && !confirm(question)) return true;
  // its routes close: their ferries are sold where they lie
  routes.forEach((r) => removeFerryRoute(r.id));
  state.piers = state.piers.filter((p) => p !== pier);
  if (pier.kind === 'macau' && typeof demolishMacauTerminalBuilding === 'function') demolishMacauTerminalBuilding(scene, pier);
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  if (ferryRouteDraft === pier.id) ferryRouteDraft = null;
  ferryNetworkRevision += 1;
  syncFerryPiers(scene);
  return true;
}

// 渡輪航線: click one pier, then another.
let ferryRouteDraft = null;

// Open a route off the map from the pier picked, with its first vessel, and say so: to `wanted` (its box
// over the sea was clicked, ferry-sea-exits.js), else to the nearest district that way.
function startFerryOffMapRoute(draftPier, exit, wanted = null) {
  const say = (key, fallback, vars, kind = 'info') => { if (typeof showToast === 'function') showToast(ferryT(key, fallback, vars), kind); };
  const state = getFerryState();
  ferryRouteDraft = null;
  let opened = openFerryOffMapRoute(draftPier, exit, wanted);
  // its nearest district has a route already: the same water leads to 澳門
  if (!wanted && opened.code === 'exists' && typeof getRegionSeaDestinations === 'function') opened = openFerryOffMapRoute(draftPier, exit, FERRY_JETFOIL_DESTINATION);
  const place = typeof getRegionDestinationName === 'function' ? getRegionDestinationName(opened.destination || 'generic') : '';
  if (!opened.ok) {
    if (opened.code === 'exists') say('ferry.route.offMapExists', '「{a}」已經有航線去{place}。', { a: draftPier.name, place }, 'warning');
    else if (opened.code === 'max') say('ferry.route.max', '航線數目已經到上限。', {}, 'warning');
    else say('ferry.route.noWaterOut', '「{a}」冇水路出到嗰邊地圖邊。', { a: draftPier.name }, 'warning');
    return false;
  }
  const bought = buyFerry(opened.route.id).ok;
  if (bought && getFerryRouteClass(opened.route) === FERRY_JETFOIL) {
    say('ferry.route.macauOpened', '「{a}」⇄「{b}」水翼船航線開咗，買咗一艘噴射水翼船（${price}）行走。',
      { a: draftPier.name, b: getFerryRouteEndName(opened.route, 1, state), price: FERRY_JETFOIL.vesselPrice.toLocaleString() }, 'success');
    return true;
  }
  say(bought ? 'ferry.route.offMapOpened' : 'ferry.route.openedNoFerry',
    bought ? '「{a}」⇄「{b}」區外航線開咗，買咗一艘天星小輪（${price}）行走；目的地可以喺航線列表改。' : '「{a}」⇄「{b}」航線開咗，但公司資金唔夠買船（${price}），喺運輸公司航線列表加船。',
    { a: draftPier.name, b: getFerryRouteEndName(opened.route, 1, state), price: getFerryRouteClass(opened.route).vesselPrice.toLocaleString() }, bought ? 'success' : 'warning');
  return true;
}

function handleFerryRouteClick(scene, row, col) {
  const say = (key, fallback, vars, kind = 'info') => { if (typeof showToast === 'function') showToast(ferryT(key, fallback, vars), kind); };
  const pier = getFerryPierAt(row, col);
  const state = getFerryState();
  // 區外航線: a pier picked, then the sea at the map edge
  const draftPier = ferryRouteDraft && state.piers.find((p) => p.id === ferryRouteDraft);
  const exit = !pier && draftPier ? getFerrySeaExitNear(row, col) : null;
  if (exit) return startFerryOffMapRoute(draftPier, exit);
  if (!pier) { say('ferry.route.pickPier', '撳一個渡輪碼頭。', {}, 'warning'); return false; }
  if (!ferryRouteDraft || !state.piers.some((p) => p.id === ferryRouteDraft)) {
    ferryRouteDraft = pier.id;
    say('ferry.route.pickSecond', '由「{name}」開出：再撳另一個碼頭，或者地圖邊嘅海面（開去區外）。', { name: pier.name });
    return true;
  }
  if (ferryRouteDraft === pier.id) { ferryRouteDraft = null; say('ferry.route.cancelled', '取消咗。'); return true; }
  const from = state.piers.find((p) => p.id === ferryRouteDraft);
  ferryRouteDraft = null;
  if (state.routes.some((r) => r.pierIds.includes(from.id) && r.pierIds.includes(pier.id))) {
    say('ferry.route.exists', '呢兩個碼頭之間已經有航線。', {}, 'warning'); return false;
  }
  if (state.routes.length >= FERRY.maxRoutes) { say('ferry.route.max', '航線數目已經到上限。', {}, 'warning'); return false; }
  const route = { id: `ferry-${state.nextId++}`, pierIds: [from.id, pier.id], color: FERRY_ROUTE_COLORS[state.routes.length % FERRY_ROUTE_COLORS.length],
    status: 'active', monthToDatePassengers: 0, monthToDateRevenue: 0, history: [] };
  if (!getFerryRouteLegs(route)) { say('ferry.route.noWater', '「{a}」同「{b}」之間冇水路連接。', { a: from.name, b: pier.name }, 'warning'); return false; }
  state.routes.push(route);
  ferryNetworkRevision += 1;
  // and its first ferry, bought at the pier
  if (buyFerry(route.id).ok) {
    say('ferry.route.opened', '「{a}」⇄「{b}」航線開咗，買咗一艘天星小輪（${price}）行走。', { a: from.name, b: pier.name, price: FERRY.vesselPrice.toLocaleString() }, 'success');
  } else {
    say('ferry.route.openedNoFerry', '「{a}」⇄「{b}」航線開咗，但公司資金唔夠買船（${price}），喺運輸公司航線列表加船。', { a: from.name, b: pier.name, price: FERRY.vesselPrice.toLocaleString() }, 'warning');
  }
  return true;
}

// A route's two legs, worked out once per network change (ferryNetworkRevision).
let ferryNetworkRevision = 0;
function markFerryNetworkChanged() { ferryNetworkRevision += 1; }
const ferryLegCache = new Map();

function getFerryRouteLegs(route) {
  if (route?.offMap) return getFerryOffMapRouteLegs(route);
  const state = getFerryState();
  const [a, b] = route.pierIds.map((id) => state.piers.find((p) => p.id === id));
  if (!a || !b) return null;
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  const key = `${ferryNetworkRevision}|${ferryBerthRevision}|${rotation}|${a.id}@${a.row},${a.col},${a.land}|${b.id}@${b.row},${b.col},${b.land}`;
  if (ferryLegCache.has(key)) return ferryLegCache.get(key);
  const shelter = getFerryShelterTiles();
  const H = mapData.length; const W = mapData[0].length;
  const passable = (r, c) => {
    const water = mapData[r][c] === WATER || (typeof isBridgeTile === 'function' && isBridgeTile(r, c));
    return water && !shelter.has(`${r}:${c}`) && !getFerryPierAt(r, c);
  };
  const path = findFerryPath(a, b, passable, H, W, getFerryBerthOffset);
  const legs = path ? { out: ferryLeg(a, b, path, getFerryBerthOffset), back: ferryLeg(b, a, [...path].reverse(), getFerryBerthOffset) } : null;
  if (ferryLegCache.size > 64) ferryLegCache.clear();
  ferryLegCache.set(key, legs);
  return legs;
}

// ── 區外航線 (docs/region-transit-design.md) ─────────────────────────────────
// A route from a pier to a district off the map: out over the water to the map edge it leaves by,
// on out of sight for the leg off the map (4 tiles a km, 12-60) and back, then in again.

const FERRY_OFF_MAP_REACH = 6;       // edge tiles either side of the one picked that it may leave by
const FERRY_OFF_MAP_FADE_TILES = 2;

function ferryEdgeTiles(side, height, width) {
  const last = side === 'n' || side === 's' ? width : height;
  return Array.from({ length: last }, (_, i) => ({ n: [0, i], s: [height - 1, i], w: [i, 0], e: [i, width - 1] })[side]);
}

// The water tile on the map edge a click (within `reach`) means, and that edge's side; null when none.
function getFerrySeaExitNear(row, col, reach = 3) {
  if (!isFerryRuntime()) return null;
  const H = mapData.length; const W = mapData[0].length;
  const shelter = getFerryShelterTiles();
  let best = null;
  ['n', 'e', 's', 'w'].forEach((side) => {
    ferryEdgeTiles(side, H, W).forEach(([r, c]) => {
      if (Math.max(Math.abs(r - row), Math.abs(c - col)) > reach) return;
      const distance = Math.hypot(r - row, c - col);
      if (best && distance >= best.distance) return;
      if (mapData[r][c] !== WATER || shelter.has(`${r}:${c}`)) return;
      best = { side, row: r, col: c, distance };
    });
  });
  return best;
}

// Where a ferry can sail to off one side of the map: the districts that way, and 澳門 - over the sea
// from any side, and by water only (region-connections.js). From the 港澳碼頭 (`pier`), the other ports of the
// Greater Bay Area too.
function getFerryDestinations(side, pier = null) {
  const districts = typeof getRegionDestinations === 'function' ? getRegionDestinations()[side] || [] : [];
  const overSea = typeof getRegionSeaDestinations === 'function' ? getRegionSeaDestinations(pier?.kind === 'macau') : [];
  return [...districts, ...overSea];
}

// The leg off the map one way, in tiles, by the district's distance.
function getFerryOffMapLegTiles(offMap) {
  const overSea = typeof getRegionSeaLegTiles === 'function' ? getRegionSeaDestinations(true).find((entry) => entry.id === offMap.destination) : null;
  if (overSea) return getRegionSeaLegTiles(overSea.km);
  const destination = getFerryDestinations(offMap.side).find((entry) => entry.id === offMap.destination)
    || (typeof getRegionDestination === 'function' ? getRegionDestination(offMap.side, offMap.destination) : null);
  return typeof getRegionTransitLegTiles === 'function' ? getRegionTransitLegTiles(destination?.km ?? 0) : 12;
}

// A longer crossing costs more: the flat fare, plus a twentieth of it a tile off the map.
function getFerryRouteFareFactor(route) {
  return route?.offMap ? 1 + getFerryOffMapLegTiles(route.offMap) / 20 : 1;
}

function getFerryOffMapRouteLegs(route) {
  const state = getFerryState();
  const a = state.piers.find((p) => p.id === route.pierIds[0]);
  if (!a) return null;
  const { side, row, col, destination } = route.offMap;
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  const key = `${ferryNetworkRevision}|${ferryBerthRevision}|${rotation}|${a.id}@${a.row},${a.col},${a.land}|off:${side}@${row},${col}>${destination}`;
  if (ferryLegCache.has(key)) return ferryLegCache.get(key);
  const shelter = getFerryShelterTiles();
  const H = mapData.length; const W = mapData[0].length;
  const passable = (r, c) => {
    const water = mapData[r][c] === WATER || (typeof isBridgeTile === 'function' && isBridgeTile(r, c));
    return water && !shelter.has(`${r}:${c}`) && !getFerryPierAt(r, c);
  };
  const goalTiles = ferryEdgeTiles(side, H, W).filter(([r, c]) => Math.abs(r - row) + Math.abs(c - col) <= FERRY_OFF_MAP_REACH);
  // at the 港澳碼頭 each port has its own berth, so that two lines' jetfoils never lie in one another
  let end = a.kind === 'macau' ? ferryBerthEnds(a)[FERRY_JETFOIL_DESTINATIONS.indexOf(destination)] || null : null;
  let path = end ? findFerryPath({ startTiles: [end.tile] }, { goalTiles }, passable, H, W) : null;
  if (!path) { end = null; path = findFerryPath(a, { goalTiles }, passable, H, W, getFerryBerthOffset); }
  const legs = path ? ferryOffMapLegs(a, path, side, getFerryOffMapLegTiles(route.offMap), getFerryBerthOffset, getFerryRouteClass(route), end) : null;
  if (ferryLegCache.size > 64) ferryLegCache.clear();
  ferryLegCache.set(key, legs);
  return legs;
}

// Out from pier A along `path` to the edge and a tile and a half past it (out of sight there), and
// the same back. Pure. legs.offMapMinutes is the leg off the map, out and back. `berthEnd`: the berth it
// lies at, when that is settled already.
function ferryOffMapLegs(a, path, side, legTiles, berthOffset = null, vesselClass = FERRY_STAR, berthEnd = null) {
  const same = (t, p) => p && t[0] === p[0] && t[1] === p[1];
  const ends = ferryBerthEnds(a, berthOffset);
  const end = berthEnd || ends.find((e) => same(e.tile, path[0])) || ends[0];
  const [dr, dc] = FERRY_DIRS[side];
  const [lr, lc] = path[path.length - 1];
  const beyond = [lr + dr * 1.5, lc + dc * 1.5];
  const points = [[end.berth.r, end.berth.c], [end.point.r, end.point.c], ...path.slice(1).map(([r, c]) => [r, c]), beyond];
  const measure = (pts) => {
    const lengths = [0];
    for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return lengths;
  };
  const outLengths = measure(points);
  const backPoints = [...points].reverse();
  const backLengths = measure(backPoints);
  const far = { r: beyond[0], c: beyond[1] };
  const berth = { r: end.berth.r, c: end.berth.c };
  const flies = (harbour) => (vesselClass === FERRY_JETFOIL ? { flying: true, harbour, channel: outLengths[1] } : {});
  return {
    out: { points, lengths: outLengths, total: outLengths[outLengths.length - 1], from: { ...berth, dir: end.leave || FERRY_OPPOSITE[a.land] }, to: { ...far, dir: side }, ...flies('start') },
    back: { points: backPoints, lengths: backLengths, total: backLengths[backLengths.length - 1], from: { ...far, dir: FERRY_OPPOSITE[side] }, to: { ...berth, dir: end.leave ? FERRY_OPPOSITE[end.leave] : a.land }, ...flies('end') },
    offMapMinutes: (2 * Math.max(0, Number(legTiles) || 0)) / vesselClass.speedTilesPerMinute,
    offMapSide: side,
  };
}

// How much of a ferry shows near the map edge it leaves by: fading over the last two tiles (1 = all).
function getFerryOffMapAlpha(point, side, height, width) {
  const distance = { n: point.r + 0.5, s: height - 0.5 - point.r, w: point.c + 0.5, e: width - 0.5 - point.c }[side];
  return Math.max(0, Math.min(1, distance / FERRY_OFF_MAP_FADE_TILES));
}

// The 港澳碼頭's lines draw on the same homes: each port more brings a quarter more riders, shared out among them.
function countFerryPierPorts(pier) {
  return pier?.kind === 'macau' ? getFerryState().routes.filter((r) => r.offMap && r.status === 'active' && r.pierIds[0] === pier.id).length : 1;
}
function ferryPierDraw(pier) { return 1 + 0.25 * Math.max(0, countFerryPierPorts(pier) - 1); }

// Riders at the far end, in a bus stop's units (getTransportStopCatchmentUnits): in the morning
// outsiders coming in to the jobs and sights by the pier; in the evening the pier's residents coming
// home. A stand-in stop with its units fixed.
function ferryOffMapRiderPoint(route) {
  const state = getFerryState();
  const a = state.piers.find((p) => p.id === route.pierIds[0]);
  const units = a && typeof getTransportStopCatchmentUnits === 'function'
    ? getTransportStopCatchmentUnits(ferryPierCatchmentPoint(a)) : { originUnits: 0, destinationUnits: 0 };
  const shares = typeof getRegionTransitRiderShares === 'function' ? getRegionTransitRiderShares(route.offMap.destination) : { in: 0.15 };
  const riderShare = (typeof TRANSPORT_RIDER_SHARE === 'number' ? TRANSPORT_RIDER_SHARE : 0.18);
  const part = a ? ferryPierDraw(a) / Math.max(1, countFerryPierPorts(a)) : 1;
  return {
    id: `ferry-offmap-${route.id}`, row: route.offMap.row, col: route.offMap.col,
    fixedUnits: {
      originUnits: (units.destinationUnits || 0) * riderShare * Math.max(0, shares.in) * part,
      destinationUnits: 0,
      returnUnits: (units.originUnits || 0) * part,
      residents: 0,
    },
  };
}

// A route from `from` to the district that way off the map, through the edge water at (row, col):
// one per pier and district. { ok, route } or { ok: false, code: 'exists'|'max'|'noWater' }.
function openFerryOffMapRoute(from, exit, wanted = null) {
  const state = getFerryState();
  const destination = wanted || (typeof getRegionDestinations === 'function' ? getRegionDestinations()[exit.side]?.[0]?.id : 'generic');
  if (state.routes.some((r) => r.offMap && r.pierIds[0] === from.id && r.offMap.side === exit.side && r.offMap.destination === destination)) return { ok: false, code: 'exists', destination };
  if (state.routes.length >= FERRY.maxRoutes) return { ok: false, code: 'max' };
  const route = { id: `ferry-${state.nextId++}`, pierIds: [from.id], color: FERRY_ROUTE_COLORS[state.routes.length % FERRY_ROUTE_COLORS.length],
    offMap: normalizeFerryOffMap({ side: exit.side, destination: destination || 'generic', row: exit.row, col: exit.col }),
    status: 'active', monthToDatePassengers: 0, monthToDateRevenue: 0, history: [] };
  if (!getFerryRouteLegs(route)) return { ok: false, code: 'noWater', destination };
  state.routes.push(route);
  ferryNetworkRevision += 1;
  return { ok: true, route };
}

// A route's end by name: its pier's, or "往中環（區外）" for the far end off the map.
function getFerryRouteEndName(route, index, state = getFerryState()) {
  if (index === 1 && route?.offMap) {
    const place = typeof getRegionDestinationName === 'function' ? getRegionDestinationName(route.offMap.destination) : route.offMap.destination;
    return ferryT('transport.offMap.stopName', '往{place}（區外）', { place });
  }
  return state.piers.find((p) => p.id === route?.pierIds?.[index])?.name || '';
}

// Another line from the same pier goes there already.
function isFerryPortTaken(route, destination) {
  return getFerryState().routes.some((r) => r !== route && r.offMap?.destination === destination && r.offMap.side === route.offMap.side && r.pierIds[0] === route.pierIds[0]);
}

// The district a route off the map sails to (the routes window's list).
function setFerryRouteOffMapDestination(routeId, destination) {
  const route = getFerryState().routes.find((r) => r.id === routeId);
  if (!route?.offMap || !destination) return false;
  if (isFerryPortTaken(route, destination)) return false;
  const before = getFerryRouteClass(route);
  route.offMap.destination = String(destination).slice(0, 40);
  ferryNetworkRevision += 1;
  if (getFerryRouteClass(route) !== before) exchangeFerryFleet(route);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// A route given another kind of vessel (to or from a jetfoil's port): its fleet sold where it is, and one of the
// new kind bought. { sold, value, bought }, kept for the window's word on it (ferry-ui.js).
let lastFerryExchange = null;
function exchangeFerryFleet(route) {
  const state = getFerryState();
  const fleet = getFerryRouteVessels(route, state);
  const value = fleet.reduce((sum, v) => sum + sellFerryNow(state, v), 0);
  const bought = fleet.length > 0 && buyFerry(route.id).ok;
  lastFerryExchange = { routeId: route.id, sold: fleet.length, value, bought };
  return lastFerryExchange;
}
function getLastFerryExchange() { return lastFerryExchange; }

// The ferry routes off the map, for the region flows (region-connections.js): last month's riders
// (all of them crossed the leg off the map) by destination, and what the ferries can carry a month.
function getFerryOffMapSummary() {
  const summary = { mode: 'ferry', lines: 0, riders: 0, capacity: 0, byDestination: {} };
  if (!isFerryRuntime() || typeof getTransportExpansionState !== 'function') return summary;
  const state = getFerryState();
  state.routes.forEach((route) => {
    if (!route.offMap || route.status !== 'active') return;
    const legs = getFerryRouteLegs(route);
    if (!legs) return;
    const riders = Math.max(0, Number(route.history?.at(-1)?.passengers) || 0);
    const fleet = state.vessels.filter((v) => v.routeId === route.id).length;
    // round trips in the sixteen sailing hours of a month's sky-day, a load each way
    summary.lines += 1;
    summary.riders += riders;
    summary.capacity += Math.round(fleet * getFerryRouteClass(route).capacity * 2 * ((16 * 60) / ferryCycleMinutes(legs)));
    summary.byDestination[route.offMap.destination] = (summary.byDestination[route.offMap.destination] || 0) + riders;
  });
  return summary;
}

// The land a pier serves: within FERRY.catchmentRadius of the middle of its shore half (a diamond,
// as a bus stop's), reached over land from that half - never across the water: the far shore, a
// headland over a bay, the other end of a bridge are none of its (Norton, 2026-10-10). Pure with
// `isLand`; a Set of 'row:col'.
function ferryPierCatchmentLand(pier, isLand, radius = FERRY.catchmentRadius) {
  const half = getFerryPierShoreTiles(pier);
  const centre = [(half[0][0] + half[1][0]) / 2, (half[0][1] + half[1][1]) / 2];
  const inReach = (r, c) => Math.abs(r - centre[0]) + Math.abs(c - centre[1]) <= radius;
  const land = new Set();
  const queue = half.filter(([r, c]) => isLand(r, c));
  queue.forEach(([r, c]) => land.add(`${r}:${c}`));
  for (let i = 0; i < queue.length; i++) {
    const [r, c] = queue[i];
    Object.values(FERRY_DIRS).forEach(([dr, dc]) => {
      const [nr, nc] = [r + dr, c + dc];
      const key = `${nr}:${nc}`;
      if (land.has(key) || !inReach(nr, nc) || !isLand(nr, nc)) return;
      land.add(key);
      queue.push([nr, nc]);
    });
  }
  return land;
}

// Where a pier's riders come from: the middle of its shore half, its own shore only (worked out
// afresh each time - some sixty tiles - so a change to the coast counts at once; its key, for the
// stops' memo, is the land itself).
function ferryPierCatchmentPoint(pier) {
  const half = getFerryPierShoreTiles(pier);
  const radius = pier.kind === 'macau' && typeof MACAU_TERMINAL !== 'undefined' ? MACAU_TERMINAL.catchmentRadius : FERRY.catchmentRadius;
  const isLand = (r, c) => isInsideMap(r, c) && mapData[r][c] !== WATER;
  const tiles = ferryPierCatchmentLand(pier, isLand, radius);
  return {
    id: `ferry-${pier.id}`, row: (half[0][0] + half[1][0]) / 2, col: (half[0][1] + half[1][1]) / 2, radius,
    // (a building of more than one tile is indexed at its centre - 180.5, 124.5: any tile round it)
    accepts: (r, c) => [Math.floor(r), Math.ceil(r)].some((rr) => [Math.floor(c), Math.ceil(c)].some((cc) => tiles.has(`${rr}:${cc}`))),
    acceptsKey: [...tiles].sort().join(','),
  };
}

// 停航 (Norton 2026-10-31): the Star Ferry does not sail through the night - midnight to 08:00 -
// nor under signal 8 or above. A ferry under way when the service stops finishes its crossing and
// ties up at the pier it reaches, the last it called at; it sails again when its timetable next
// brings it to that pier, so the ferries keep their spacing and none jumps across the water.
const FERRY_NIGHT_REST = Object.freeze({ fromMinute: 0, toMinute: 8 * 60 });

function isFerryNightRest(skyMinutes) {
  const m = ((Math.floor(skyMinutes) % 1440) + 1440) % 1440;
  return m >= FERRY_NIGHT_REST.fromMinute && m < FERRY_NIGHT_REST.toMinute;
}

/** Why the ferries are not sailing at this sky minute: 'storm', 'night' or null. */
function getFerrySuspension(skyMinutes) {
  if (typeof isTransportSevereWeather === 'function' && isTransportSevereWeather()) return 'storm';
  return isFerryNightRest(skyMinutes) ? 'night' : null;
}

// The last berthing on each ferry, for its "+$" over the map (updateFerries): not saved.
const ferryBerthingLog = new Map();

// From the transport company's clock (advanceTransportClock, environment minutes): each hour the
// piers' queues grow as the bus stops' do - the commuter curve, cleared at 04:00 - and every ferry
// that berthed in the span lands its passengers, takes its fares and boards the queue.
function advanceFerryClock(fromMinutes, toMinutes) {
  if (!isFerryRuntime() || !(toMinutes > fromMinutes)) return;
  const state = getFerryState();
  if (!state.routes.length) return;
  // hour by hour, the queues grown before the berthings in that hour (a long span - a fast-forward -
  // would otherwise see only the queue left after the 04:00 clearing)
  for (let t = fromMinutes; t < toMinutes;) {
    const next = Math.min(toMinutes, (Math.floor(t / 60) + 1) * 60);
    if (next % 60 === 0 && next > t) accrueFerryPiersForHour(state, next / 60);
    berthFerries(state, t, next);
    advanceFerryVessels(state, t, next);
    t = next;
  }
}

function ferrySkyMinutes(envMinutes) {
  return envMinutes + (typeof GAME_DAY_START_MINUTES === 'number' ? GAME_DAY_START_MINUTES : 360);
}

// The bus fleet's servicing rules (transport-expansion.js), for ferries: wear while they sail, a
// three-hour service every four sky-days in the yard at their first pier (hidden: taken off the
// timetable at a berthing there - berthFerries), and a worn ferry now and then breaking down where
// it lies, for two hours. Back on the timetable, a ferry carries on from where it stopped: its phase
// is put back by the time it was away. Environment minutes (from, to].
function advanceFerryVessels(state, fromMinutes, toMinutes) {
  const minutes = toMinutes - fromMinutes;
  if (!(minutes > 0) || !state.vessels.length) return;
  const decay = typeof TRANSPORT_CONDITION_DECAY_PER_MINUTE === 'number' ? TRANSPORT_CONDITION_DECAY_PER_MINUTE : 1 / (4 * 1440 * 3);
  const threshold = typeof TRANSPORT_BREAKDOWN_CONDITION_THRESHOLD === 'number' ? TRANSPORT_BREAKDOWN_CONDITION_THRESHOLD : 0.35;
  const chancePerHour = typeof TRANSPORT_BREAKDOWN_CHANCE_PER_HOUR === 'number' ? TRANSPORT_BREAKDOWN_CHANCE_PER_HOUR : 0.00127;
  const breakdownMinutes = typeof TRANSPORT_BREAKDOWN_DURATION_MINUTES === 'number' ? TRANSPORT_BREAKDOWN_DURATION_MINUTES : 120;
  const routes = new Map(state.routes.map((r) => [r.id, r]));
  const hourEnded = Math.floor(toMinutes / 60) > Math.floor(fromMinutes / 60);
  state.vessels.forEach((v) => {
    const route = routes.get(v.routeId);
    const legs = route && getFerryRouteLegs(route);
    if (!route || !legs) return;
    if (v.status === 'laid_up') return; // berthFerries puts it back on the timetable
    if (v.status !== 'active') {
      v.downMinutesRemaining -= minutes;
      if (v.downMinutesRemaining > 0) return;
      const away = ferrySkyMinutes(toMinutes) - v.downStartedAt;
      const wasServicing = v.status === 'servicing';
      if (wasServicing) { v.condition = 1; v.minutesSinceService = 0; }
      v.status = 'active';
      v.phase = (((v.phase - away / ferryCycleMinutes(legs)) % 1) + 1) % 1;
      v.downStartedAt = null;
      v.downMinutesRemaining = 0;
      // out of the yard (at its first pier) while the service is stopped: it ties up there
      if (wasServicing && getFerrySuspension(ferrySkyMinutes(toMinutes))) {
        v.status = 'laid_up';
        v.downStartedAt = ferrySkyMinutes(toMinutes);
        v.laidUpPier = 0;
      }
      return;
    }
    if (route.status !== 'active') return;
    v.minutesSinceService += minutes;
    v.condition = Math.max(0, v.condition - decay * minutes);
    // the share of a round trip it is under way, at the speed it sails
    const cycle = ferryCycleMinutes(legs);
    v.tilesThisMonth += legs.out.flying
      ? minutes * (legs.out.total + legs.back.total + legs.offMapMinutes * FERRY_JETFOIL.speedTilesPerMinute) / cycle
      : minutes * FERRY.speedTilesPerMinute * (cycle - 2 * FERRY.dwellMinutes) / cycle;
    if (hourEnded && v.condition < threshold && ferryHash(v.id, Math.floor(toMinutes / 60)) < chancePerHour) {
      v.status = 'broken_down';
      v.downStartedAt = ferrySkyMinutes(toMinutes);
      v.downMinutesRemaining = breakdownMinutes;
    }
  });
}

// A fixed draw in [0, 1) for a ferry and an hour, so a fast-forward or a reload rolls the same.
function ferryHash(id, n) {
  let h = 2166136261;
  const str = `${id}|${n}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000000) / 1000000;
}

function accrueFerryPiersForHour(state, envHour) {
  if (typeof getTransportStopRidersForHour !== 'function') return;
  const severe = typeof isTransportSevereWeather === 'function' && isTransportSevereWeather();
  const keep = typeof TRANSPORT_STORM_BACKLOG_KEEP === 'number' ? TRANSPORT_STORM_BACKLOG_KEEP : 0.7;
  const dayStart = typeof GAME_DAY_START_MINUTES === 'number' ? GAME_DAY_START_MINUTES : 360;
  const hour = ((envHour + Math.floor(dayStart / 60)) % 24 + 24) % 24;
  const served = new Set(state.routes.flatMap((r) => r.pierIds));
  const resetHour = typeof TRANSPORT_STOP_POOL_RESET_HOUR === 'number' ? TRANSPORT_STOP_POOL_RESET_HOUR : 4;
  const share = (typeof TRANSPORT_STOP_DAILY_BOARDING_SHARE === 'number' ? TRANSPORT_STOP_DAILY_BOARDING_SHARE : 0.75) * FERRY.boardingShare;
  // (the far end of a route off the map has a queue too: riders coming in, residents coming home)
  const farEnds = state.routes.filter((r) => r.offMap);
  if (severe) {
    // the ferries are tied up; the crossings people meant to make wait for the signal to drop
    state.piers.forEach((pier) => {
      if (!served.has(pier.id)) return;
      pier.stormBacklog = Math.min(9999, (Number(pier.stormBacklog) || 0) + getTransportStopRidersForHour(ferryPierCatchmentPoint(pier), hour, share * ferryPierDraw(pier)));
    });
    farEnds.forEach((r) => {
      r.offMap.stormBacklog = Math.min(9999, (Number(r.offMap.stormBacklog) || 0) + getTransportStopRidersForHour(ferryOffMapRiderPoint(r), hour, share));
    });
    return;
  }
  const releasing = state.piers.some((pier) => (Number(pier.stormBacklog) || 0) > 0)
    || farEnds.some((r) => (Number(r.offMap.stormBacklog) || 0) > 0);
  const reset = hour === resetHour && !releasing
    && (typeof shouldClearTransportPoolAfterStorm !== 'function' || shouldClearTransportPoolAfterStorm(state, hour));
  state.piers.forEach((pier) => {
    const backlog = Number(pier.stormBacklog) || 0;
    pier.stormBacklog = 0;
    if (!served.has(pier.id)) { pier.waiting = 0; return; }
    const current = reset ? 0 : (Number(pier.waiting) || 0);
    pier.waiting = Math.min(9999, current + getTransportStopRidersForHour(ferryPierCatchmentPoint(pier), hour, share * ferryPierDraw(pier)) + backlog * keep);
  });
  farEnds.forEach((r) => {
    const end = r.offMap;
    const backlog = Number(end.stormBacklog) || 0;
    end.stormBacklog = 0;
    const current = reset ? 0 : (Number(end.waiting) || 0);
    end.waiting = Math.min(9999, current + getTransportStopRidersForHour(ferryOffMapRiderPoint(r), hour, share) + backlog * keep);
  });
  if (releasing) state.stormSurgeHour = hour;
}

// Every ferry that berthed in environment minutes (from, to]: lands its passengers, takes the
// fares, boards the queue. At its route's first pier a ferry due its service goes into the yard
// instead of boarding, and one being sold is sold at whichever pier it reaches first.
function berthFerries(state, fromMinutes, toMinutes) {
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  const serviceDue = typeof TRANSPORT_SERVICE_INTERVAL_MINUTES === 'number' ? TRANSPORT_SERVICE_INTERVAL_MINUTES : 4 * 1440;
  const serviceMinutes = typeof TRANSPORT_SERVICE_DURATION_MINUTES === 'number' ? TRANSPORT_SERVICE_DURATION_MINUTES : 180;
  state.routes.forEach((route) => {
    if (route.status !== 'active') return;
    const fleet = state.vessels.filter((v) => v.routeId === route.id && (v.status === 'active' || v.status === 'laid_up'));
    if (!fleet.length) return;
    const legs = getFerryRouteLegs(route);
    if (!legs) return;
    const piers = route.pierIds.map((id) => state.piers.find((p) => p.id === id));
    if (route.offMap) piers.push(route.offMap); // the far end's queue, off the map
    if (piers.some((p) => !p)) return;
    const fareFactor = getFerryRouteFareFactor(route);
    route.monthToDatePassengers = Number(route.monthToDatePassengers) || 0;
    route.monthToDateRevenue = Number(route.monthToDateRevenue) || 0;
    piers.forEach((p) => { p.waiting = Number(p.waiting) || 0; });
    ferryArrivalsAt(legs, ferrySkyMinutes(fromMinutes), ferrySkyMinutes(toMinutes), fleet.map((v) => v.phase)).forEach(({ t, vessel, pier }) => {
      const v = fleet[vessel];
      const suspended = getFerrySuspension(t);
      if (v.status === 'laid_up') {
        // back on the timetable the next time it is due alongside the pier it is tied up at
        if (suspended || pier !== v.laidUpPier || !state.vessels.includes(v)) return;
        v.status = 'active';
        v.downStartedAt = null;
        v.laidUpPier = null;
      }
      if (v.status !== 'active' || !state.vessels.includes(v)) return; // gone into the yard or sold earlier in the span
      const at = piers[pier];
      const leaving = v.sellAtNextPier || (pier === 0 && v.minutesSinceService >= serviceDue);
      const b = ferryBerthing(v.aboard, suspended || leaving ? 0 : at.waiting, getFerryRouteClass(route));
      b.revenue *= fareFactor;
      v.aboard = b.boarding;
      at.waiting -= b.boarding;
      if (b.alighting > 0 && transport) {
        transport.company.cashFraction = (Number(transport.company.cashFraction) || 0) + b.revenue;
        const whole = Math.floor(transport.company.cashFraction);
        if (whole > 0) { transport.company.cash += whole; transport.company.cashFraction -= whole; }
        route.monthToDatePassengers += b.alighting;
        route.monthToDateRevenue += b.revenue;
        v.monthToDateRevenue += b.revenue;
      }
      const prev = ferryBerthingLog.get(v.id);
      ferryBerthingLog.set(v.id, { serial: (prev?.serial || 0) + 1, revenue: b.revenue });
      if (v.sellAtNextPier) {
        sellFerryNow(state, v);
      } else if (leaving) {
        v.status = 'servicing';
        v.downStartedAt = t;
        v.downMinutesRemaining = serviceMinutes;
      } else if (suspended) {
        // its passengers ashore, it ties up here until the service runs again
        v.status = 'laid_up';
        v.downStartedAt = t;
        v.laidUpPier = pier;
      }
    });
  });
}

// ── The company's ferries ────────────────────────────────────────────────────

function getFerryRouteVessels(route, state = getFerryState()) {
  return state.vessels.filter((v) => v.routeId === route.id);
}

function ferryResaleValue(v) {
  const factor = typeof TRANSPORT_VEHICLE_RESALE_FACTOR === 'number' ? TRANSPORT_VEHICLE_RESALE_FACTOR : 0.5;
  return Math.round(v.purchasePrice * v.condition * factor);
}

function ferryCompanyCash() {
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  return transport ? Number(transport.company.cash) || 0 : 0;
}

function creditFerryCompany(amount) {
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (transport) transport.company.cash = Math.round(transport.company.cash + amount);
}

// Buy a ferry onto a route (bought at its piers - the pier is the yard): it joins the timetable in
// its widest gap. { ok, vessel } or { ok: false, code: 'route'|'full'|'funds' }.
function buyFerry(routeId) {
  const state = getFerryState();
  const route = state.routes.find((r) => r.id === routeId);
  if (!route) return { ok: false, code: 'route' };
  const fleet = getFerryRouteVessels(route, state);
  const { vesselPrice } = getFerryRouteClass(route);
  if (fleet.length >= FERRY.maxVesselsPerRoute) return { ok: false, code: 'full' };
  const spend = typeof spendTransportConstruction === 'function' ? spendTransportConstruction : null;
  if (spend ? !spend(vesselPrice) : ferryCompanyCash() < vesselPrice) return { ok: false, code: 'funds' };
  if (!spend) creditFerryCompany(-vesselPrice);
  const vessel = normalizeFerryVessel({
    id: `ferry-${state.nextVesselId++}`, routeId, phase: ferryJoiningPhase(fleet.map((v) => v.phase)), purchasePrice: vesselPrice,
  }, new Set([routeId]));
  state.vessels.push(vessel);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return { ok: true, vessel };
}

// Sell a ferry. As a bus goes back to its depot first, a ferry under way is sold when it next
// berths (its passengers landed); one alongside, in the yard or on a suspended route at once.
// { ok, sold: true|false (pending), value }.
function sellFerry(vesselId) {
  const state = getFerryState();
  const v = state.vessels.find((x) => x.id === vesselId);
  if (!v) return { ok: false };
  const route = state.routes.find((r) => r.id === v.routeId);
  const legs = route && getFerryRouteLegs(route);
  const t = typeof getTyphoonShelterFleetClock === 'function' ? getTyphoonShelterFleetClock() : 0;
  const alongside = v.status !== 'active' || !route || route.status !== 'active' || !legs
    || ferryVesselPointAt(legs, t, v.phase).state === 'alongside';
  if (!alongside) {
    v.sellAtNextPier = true;
    return { ok: true, sold: false, value: ferryResaleValue(v) };
  }
  return { ok: true, sold: true, value: sellFerryNow(state, v) };
}

function sellFerryNow(state, v) {
  const value = ferryResaleValue(v);
  state.vessels = state.vessels.filter((x) => x !== v);
  creditFerryCompany(value);
  ferryBerthingLog.delete(v.id);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return value;
}

// Close a route: its ferries are sold where they are (no route left for them to finish).
function removeFerryRoute(routeId) {
  const state = getFerryState();
  const route = state.routes.find((r) => r.id === routeId);
  if (!route) return 0;
  const value = getFerryRouteVessels(route, state).reduce((sum, v) => sum + sellFerryNow(state, v), 0);
  state.routes = state.routes.filter((r) => r !== route);
  ferryNetworkRevision += 1;
  return value;
}

function setFerryRouteSuspended(routeId, suspended) {
  const route = getFerryState().routes.find((r) => r.id === routeId);
  if (!route) return false;
  route.status = suspended ? 'suspended' : 'active';
  return true;
}

// The month for the company's books (settleTransportMonth): the fares (credited as they berthed),
// the passengers, and the costs - each ferry's upkeep and its tiles sailed, each pier's upkeep.
// Each route's month goes into its history; the counts start again.
function settleFerryMonth(ended = null) {
  const state = getFerryState();
  const out = { revenue: 0, passengers: 0, cost: 0, vesselCost: 0, pierCost: 0 };
  state.routes.forEach((route) => {
    const fleet = getFerryRouteVessels(route, state);
    const { vesselMonthlyUpkeep, tileRunningCost } = getFerryRouteClass(route);
    const cost = fleet.reduce((sum, v) => sum + vesselMonthlyUpkeep + v.tilesThisMonth * tileRunningCost, 0);
    out.revenue += route.monthToDateRevenue;
    out.passengers += route.monthToDatePassengers;
    out.vesselCost += cost;
    if (!Array.isArray(route.history)) route.history = [];
    route.history.push({
      year: ended ? ended.year : (typeof city !== 'undefined' ? city.year : 0),
      month: ended ? ended.month : (typeof city !== 'undefined' ? city.month : 0),
      passengers: route.monthToDatePassengers, revenue: Math.round(route.monthToDateRevenue * 100) / 100,
      cost: Math.round(cost * 100) / 100, net: Math.round((route.monthToDateRevenue - cost) * 100) / 100,
    });
    if (route.history.length > 24) route.history.splice(0, route.history.length - 24);
    route.monthToDateRevenue = 0;
    route.monthToDatePassengers = 0;
  });
  state.vessels.forEach((v) => {
    v.lastMonthRevenue = v.monthToDateRevenue;
    v.monthToDateRevenue = 0;
    v.tilesThisMonth = 0;
    v.ageMonths += 1;
  });
  out.pierCost = state.piers.length * FERRY.pierMonthlyUpkeep;
  out.cost = out.vesselCost + out.pierCost;
  return out;
}

// The piers as map sprites (the typhoon shelter's object sprites, tag 'ferry'): on load, a turn of
// the map comes through refreshAllTyphoonShelterSprites; here after a pier is built or pulled down.
function syncFerryPiers(scene) {
  if (!scene || typeof addTyphoonShelterObject !== 'function') return;
  if (!scene.typhoonShelterObjects) scene.typhoonShelterObjects = new Map();
  // (the 港澳碼頭 is drawn as a building: macau-terminal.js)
  const wanted = new Map(getFerryState().piers.filter((p) => p.kind !== 'macau').map((p) => [`ferry|${p.id}`, p]));
  [...scene.typhoonShelterObjects.values()].forEach((rec) => {
    if (rec.tag === 'ferry' && !wanted.has(rec.id)) removeTyphoonShelterObject(scene, rec.id);
  });
  wanted.forEach((p, id) => {
    const rec = scene.typhoonShelterObjects.get(id);
    if (rec && rec.row === p.row && rec.col === p.col && rec.facing === p.land) return;
    if (rec) removeTyphoonShelterObject(scene, id);
    addTyphoonShelterObject(scene, {
      id, objectId: FERRY.pierObjectId, row: p.row, col: p.col, facing: p.land, tag: 'ferry',
      footprintOverride: { cols: FERRY.pierCols, rows: FERRY.pierRows },
    }).catch((error) => console.warn('[ferry] pier sprite', error?.message));
  });
}

// Every frame: each route's ferries where the clock puts them.
function updateFerries(scene) {
  // the ways out to sea, while a route is being drawn (ferry-sea-exits.js)
  if (typeof updateFerrySeaExits === 'function') updateFerrySeaExits(scene);
  if (!scene || !isFerryRuntime() || typeof drawTyphoonShelterBoat !== 'function') return;
  if (!scene.ferrySprites) scene.ferrySprites = new Map();
  const live = new Set();
  const zoom = scene.cameras?.main?.zoom ?? 1;
  const routes = getFerryState().routes;
  if (zoom >= FERRY.minZoom && routes.length) {
    const t = typeof getTyphoonShelterFleetClock === 'function' ? getTyphoonShelterFleetClock() : 0;
    const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
    const facings = typeof getTyphoonShelterFacingOverrides === 'function' ? getTyphoonShelterFacingOverrides() : {};
    const state = getFerryState();
    routes.forEach((route) => {
      if (route.status !== 'active') return;
      const legs = getFerryRouteLegs(route);
      if (!legs) return;
      getFerryRouteVessels(route, state).forEach((vessel) => {
        // in the yard for its service: out of sight; broken down: where it stopped
        if (vessel.status === 'servicing') return;
        const id = `ferry|${vessel.id}`;
        live.add(id);
        const point = ferryVesselPointAt(legs, vessel.status === 'broken_down' || vessel.status === 'laid_up' ? vessel.downStartedAt : t, vessel.phase);
        // off the map on a 區外航線: out of sight (its sprite kept for its return)
        if (point.state === 'offMap') {
          scene.ferrySprites.get(id)?.sprite?.setVisible(false);
          return;
        }
        const jetfoil = getFerryRouteClass(route) === FERRY_JETFOIL;
        // up on her foils under way; broken down, she lies on her hull
        const foil = jetfoil && !!point.foil && vessel.status === 'active';
        // (a jetfoil has a bow and a stern: drawn the way she heads, backing onto her berth)
        const drawn = { ...point, dir: jetfoil ? (point.astern ? FERRY_OPPOSITE[point.dir] : point.dir) : FERRY_DRAW_HEADING[point.dir] || point.dir };
        if (jetfoil) loadJetfoilTextures(scene);
        drawTyphoonShelterBoat(scene, id, jetfoil ? (foil ? FERRY_JETFOIL.foilObjectId : FERRY_JETFOIL.objectId) : FERRY.objectId, drawn, rotation, facings, scene.ferrySprites);
        const rec = scene.ferrySprites.get(id);
        if (rec) rec.ferryVesselId = vessel.id;
        // her spray and long white wake (water-effects.js)
        const foilWake = rec && jetfoil ? scene.vesselWakes?.get(rec) : null;
        if (foilWake) foilWake.foil = foil;
        if (rec?.sprite && route.offMap) {
          const alpha = getFerryOffMapAlpha(point, route.offMap.side, mapData.length, mapData[0].length);
          rec.sprite.setVisible(alpha > 0.02);
          rec.sprite.setAlpha(alpha);
          // and its wake with it (water-effects.js)
          const wake = scene.vesselWakes?.get(rec);
          if (wake) wake.alphaScale = alpha;
        }
        // by its pier while near it (no bridge stands within two tiles of a pier), else under any span
        if (!orderFerryByPier(scene, rec?.sprite, point, route, rotation)) tuckFerryUnderBridge(scene, rec?.sprite, point);
        // its takings rising over it as it berths, like a bus's - in Transport Mode only
        const log = ferryBerthingLog.get(vessel.id);
        if (rec && log && rec.lastBerthing !== log.serial) {
          const first = rec.lastBerthing === undefined;
          rec.lastBerthing = log.serial;
          const transportMode = typeof isTransportModeActive !== 'undefined' && isTransportModeActive;
          if (!first && transportMode && log.revenue >= 0.5 && rec.sprite?.visible && typeof spawnTransportFareFloatText === 'function') {
            // over everything: it rises over the pier, which sorts above the ferry
            const overlay = typeof getPreviewOverlayDepth === 'function' ? getPreviewOverlayDepth(3) : rec.sprite.depth + 1e6;
            // and unmasked: the world mask hid it over the pier (it rises inside the map anyway)
            spawnTransportFareFloatText(scene, rec.sprite.x, rec.sprite.y - 40, log.revenue, overlay)?.clearMask?.();
          }
        }
      });
    });
  }
  // the calibrator's ferry, lying at the berth being set
  const preview = typeof getFerryBerthCalibrationPreview === 'function' ? getFerryBerthCalibrationPreview() : null;
  if (preview) {
    const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
    const facings = typeof getTyphoonShelterFacingOverrides === 'function' ? getTyphoonShelterFacingOverrides() : {};
    const id = 'ferry|calibration';
    live.add(id);
    drawTyphoonShelterBoat(scene, id, FERRY.objectId, { ...preview.point, dir: FERRY_DRAW_HEADING[preview.point.dir] || preview.point.dir },
      rotation, facings, scene.ferrySprites);
    const rec = scene.ferrySprites.get(id);
    if (rec?.sprite) { rec.sprite.setVisible(true); orderFerryByPier(scene, rec.sprite, preview.point, { pierIds: [preview.pier.id] }, rotation); }
  }
  scene.ferrySprites.forEach((rec, id) => {
    if (!live.has(id)) { rec.sprite?.destroy(); scene.ferrySprites.delete(id); }
  });
  // the routes over the water, in Transport Mode (ferry-ui.js)
  if (typeof updateFerryRouteOverlay === 'function') updateFerryRouteOverlay(scene);
}

// Both her pictures at once, so that she never waits for one as she rises or settles.
function loadJetfoilTextures(scene) {
  if (scene.jetfoilTexturesAsked || typeof loadTyphoonShelterTextures !== 'function' || typeof getTyphoonShelterObjectTexturePaths !== 'function') return;
  scene.jetfoilTexturesAsked = true;
  // and her size (the ferry piers' own art brings it, but a city may have only the 港澳碼頭)
  if (typeof loadTyphoonShelterPlacement === 'function') loadTyphoonShelterPlacement();
  const paths = [FERRY_JETFOIL.objectId, FERRY_JETFOIL.foilObjectId].flatMap((objectId) => {
    if (typeof typhoonShelterBoatTexturesRequested !== 'undefined') typhoonShelterBoatTexturesRequested.add(objectId);
    return getTyphoonShelterObjectTexturePaths(objectId);
  });
  // by night too: else the day picture would flash as she first rises after dark
  const night = typeof typhoonShelterNightArt === 'undefined' ? [] : paths.flatMap((path) => {
    typhoonShelterNightRequested.add(path);
    return typhoonShelterNightArt.get(path) || [];
  });
  loadTyphoonShelterTextures(scene, [...paths, ...night]);
}

// Bridges sort in the road band, below every object, so a ferry would be drawn over any span in
// front of it - one it is passing under, or one between it and the camera. Any bridge tile level
// with or in front of the ferry whose sprite overlaps it puts the ferry just below that span.
function tuckFerryUnderBridge(scene, sprite, point) {
  if (!sprite || typeof isBridgeTile !== 'function' || !scene.bridgeSprites?.size) return;
  const box = sprite.getBounds();
  const reach = 4;
  let depth = Infinity;
  for (let r = Math.floor(point.r) - reach; r <= Math.ceil(point.r) + reach; r++) {
    for (let c = Math.floor(point.c) - reach; c <= Math.ceil(point.c) + reach; c++) {
      if (r + c < point.r + point.c - 1.5 || !isInsideMap(r, c) || !isBridgeTile(r, c)) continue;
      const entry = scene.bridgeSprites.get(getTileId(r, c));
      const parts = entry?.getBounds ? [entry] : [entry?.body, entry?.top].filter(Boolean);
      parts.forEach((part) => {
        const b = part.getBounds();
        if (b.right < box.left || b.left > box.right || b.bottom < box.top || b.top > box.bottom) return;
        if (Number.isFinite(part.depth)) depth = Math.min(depth, part.depth);
      });
    }
  }
  if (!Number.isFinite(depth)) return false;
  sprite.setDepth(depth - 0.01);
  return true;
}

// Beside its pier the ferry is drawn in front of it or behind it by where it lies on the ground, not
// by screen height: the pier sorts by its 2 x 2 lot's front corner, which puts it over a ferry lying
// along the flank nearer the camera at some turns of the map. Separated along the coast (alongside a
// flank) or out to sea (past the pier's face): in front when that side faces the camera.
function orderFerryByPier(scene, sprite, point, route, rotation) {
  if (!sprite || typeof getTyphoonShelterScreenFacing !== 'function') return false;
  const state = getFerryState();
  for (const id of route.pierIds) {
    const pier = state.piers.find((p) => p.id === id);
    if (pier?.kind === 'macau' && typeof orderBoatByMacauTerminal === 'function') {
      if (orderBoatByMacauTerminal(scene, sprite, point, pier)) return true;
      continue;
    }
    const rec = pier && scene.typhoonShelterObjects?.get(`ferry|${pier.id}`);
    if (!rec?.sprite) continue;
    const dr = point.r - (pier.row + 0.5);
    const dc = point.c - (pier.col + 0.5);
    if (Math.abs(dr) > 3 || Math.abs(dc) > 3) continue;
    // at a berth, or on the straight run between it and open water: by that berth's flank (as
    // calibrated - a berth nudged in against the pier is still on its side)
    const berthEnd = ferryBerthEnds(pier, getFerryBerthOffset).find((end) => {
      const ax = end.berth.r; const ay = end.berth.c; const bx = end.point.r; const by = end.point.c;
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const k = Math.max(0, Math.min(1, ((point.r - ax) * (bx - ax) + (point.c - ay) * (by - ay)) / len2));
      return Math.hypot(point.r - (ax + (bx - ax) * k), point.c - (ay + (by - ay) * k)) < 0.3;
    });
    if (berthEnd) {
      const facing = getTyphoonShelterScreenFacing(berthEnd.side, rotation);
      const inFront = facing === 'se' || facing === 'sw';
      sprite.setDepth(inFront ? Math.max(sprite.depth, rec.sprite.depth + 0.01) : Math.min(sprite.depth, rec.sprite.depth - 0.01));
      return true;
    }
    const sea = FERRY_OPPOSITE[pier.land];
    const [sr, sc] = FERRY_DIRS[sea];
    const [ar, ac] = FERRY_DIRS[FERRY_ALONG[pier.land][1]];
    const seaward = dr * sr + dc * sc;
    const along = dr * ar + dc * ac;
    const pierHalf = FERRY.pierLengthM / 2 / 20;
    // the ferry's half-extents along the coast and out to sea, by which way its hull lies
    const lengthwise = FERRY_DIRS[point.dir] && (FERRY_DIRS[point.dir][0] * sr + FERRY_DIRS[point.dir][1] * sc) !== 0;
    const halfAlong = lengthwise ? FERRY.beamTiles / 2 : FERRY.lengthTiles / 2;
    const halfSea = lengthwise ? FERRY.lengthTiles / 2 : FERRY.beamTiles / 2;
    let side = null;
    if (Math.abs(along) - halfAlong >= pierHalf - 0.05) side = FERRY_ALONG[pier.land][along > 0 ? 1 : 0];
    else if (seaward - halfSea >= pierHalf - 0.05) side = sea;
    if (!side) return true;   // overlapping it (turning in): its own depth
    const facing = getTyphoonShelterScreenFacing(side, rotation);
    const inFront = facing === 'se' || facing === 'sw';
    const pierDepth = rec.sprite.depth;
    sprite.setDepth(inFront ? Math.max(sprite.depth, pierDepth + 0.01) : Math.min(sprite.depth, pierDepth - 0.01));
    return true;
  }
  return false;
}

function clearFerrySprites(scene) {
  scene?.ferrySprites?.forEach((rec) => rec.sprite?.destroy());
  scene?.ferrySprites?.clear();
}

const ferryApi = {
  FERRY,
  FERRY_JETFOIL,
  FERRY_JETFOIL_DESTINATIONS,
  FERRY_STAR,
  getFerryRouteClass,
  getFerryDestinations,
  exchangeFerryFleet,
  ferryLegMinutes,
  FERRY_DRAW_HEADING,
  setFerryBerthCalibration,
  getFerryBerthCalibration,
  getFerryBerthKey,
  normalizeFerryState,
  getFerryState,
  ferryPierTiles,
  ferryPierSideTiles,
  ferryPierHalfTiles,
  getFerryPierLot,
  getFerryPierShoreTiles,
  whyNotFerryPierAt,
  ferryBerthPoint,
  ferryBerthEnds,
  findFerryPath,
  ferryLeg,
  ferryPointAlong,
  ferryVesselPoint,
  ferryVesselPointAt,
  ferryCycleMinutes,
  ferryArrivals,
  ferryArrivalsAt,
  ferryJoiningPhase,
  ferryPierCatchmentLand,
  normalizeFerryVessel,
  getFerryRouteVessels,
  buyFerry,
  sellFerry,
  removeFerryRoute,
  setFerryRouteSuspended,
  ferryResaleValue,
  advanceFerryVessels,
  berthFerries,
  isFerryNightRest,
  getFerrySuspension,
  FERRY_NIGHT_REST,
  ferryBerthing,
  normalizeFerryOffMap,
  ferryOffMapLegs,
  getFerryOffMapAlpha,
  getFerryRouteFareFactor,
  getFerryOffMapSummary,
  getFerryRouteEndName,
  getFerryPierAt,
  isNearFerryPier,
  whyNotFerryPier,
  placeFerryPier,
  demolishFerryPierAt,
  handleFerryRouteClick,
  startFerryOffMapRoute,
  ferryEdgeTiles,
  getFerryRouteLegs,
  syncFerryPiers,
  updateFerries,
  advanceFerryClock,
  settleFerryMonth,
  clearFerrySprites,
};

if (typeof window !== 'undefined' && typeof fetch === 'function') loadFerryBerths();

if (typeof module !== 'undefined' && module.exports) module.exports = ferryApi;
