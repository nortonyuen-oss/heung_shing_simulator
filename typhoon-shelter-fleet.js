// 避風塘船隊 (Phase 3): the boats of an operational shelter - where each one lies, and its day out
// fishing: away before dawn, home by evening, kept in by bad weather (the storm's times come from
// typhoon-shelter-storm.js).
//
// Everything a boat does is derived from the clock: its departure and return times are seeded per
// boat and per sky-day (one day-night cycle; in this game that is also one calendar month), and
// its position at any moment follows from those and its route. So the save holds only the boats
// (model, berth, a storm-damaged boat's repairUntil) and the storm's times; a save made mid-voyage
// loads mid-voyage, and nothing is re-rolled.
//
// The pure parts (berths, routes, schedule) run under node for tests; the drawing at the bottom
// only runs in the game, called every frame from main.js and once a calendar day from
// typhoon-shelter-planning.js.

if (typeof module !== 'undefined' && module.exports && typeof planTyphoonShelterCruise === 'undefined') require('./typhoon-shelter-tour.js');

const TYPHOON_SHELTER_FLEET = Object.freeze({
  // the fleet's make-up; fishing boats go out, house boats and sampans stay at their berths
  models: Object.freeze([
    // trip: how it fishes (TYPHOON_SHELTER_FLEET.trips): 圍網燈光船, 刺網漁船, 蝦拖 and 拖網漁船 - a
    // shrimp trawler is a trawler too, 休漁期 and all
    Object.freeze({ objectId: 'fishingBoat1', weight: 20, fishing: true, size: 2, trip: 'light' }),
    Object.freeze({ objectId: 'fishingBoat2', weight: 25, fishing: true, size: 2, trip: 'gillnet' }),
    Object.freeze({ objectId: 'fishingBoat3', weight: 12, fishing: true, size: 2, trip: 'trawler' }),
    Object.freeze({ objectId: 'fishingBoat4', weight: 13, fishing: true, size: 2, trip: 'trawler' }),
    // 住家艇: the boat people's homes - a few families still live aboard (TYPHOON_SHELTER_RESIDENTS_PER_HOME,
    // counted in the city's population by simulation.js)
    Object.freeze({ objectId: 'homeBoat1', weight: 6, fishing: false, home: true, size: 2 }),
    Object.freeze({ objectId: 'homeBoat2', weight: 5, fishing: false, home: true, size: 2 }),
    Object.freeze({ objectId: 'homeBoat3', weight: 3, fishing: false, home: true, size: 2 }),
    Object.freeze({ objectId: 'floatingHome', weight: 1, fishing: false, home: true, size: 2 }),
    // 遊艇: pleasure craft, in a shelter given over partly to them (TYPHOON_SHELTER_USES) - out for the
    // day now and then, never fishing; drawn only as that share of the berths asks for them
    Object.freeze({ objectId: 'speedboat1', weight: 2, fishing: false, leisure: true, size: 2, trip: 'leisure' }),
    Object.freeze({ objectId: 'speedboat2', weight: 1, fishing: false, leisure: true, size: 2, trip: 'leisure' }),
    Object.freeze({ objectId: 'speedboat4', weight: 1, fishing: false, leisure: true, size: 2, trip: 'leisure' }),
    Object.freeze({ objectId: 'speedboat5', weight: 1, fishing: false, leisure: true, size: 2, trip: 'leisure' }),
    Object.freeze({ objectId: 'sailboat1', weight: 1, fishing: false, leisure: true, size: 2, trip: 'leisure' }),
    Object.freeze({ objectId: 'sailboat2', weight: 1, fishing: false, leisure: true, size: 2, trip: 'leisure', airM: 31.3 }),
    // 觀光紅帆船: one in the city, never drawn by lot (typhoon-shelter-tour.js)
    Object.freeze({ objectId: 'redJunk', weight: 0, fishing: false, tour: true, size: 2, trip: 'tour' }),
  ]),
  // 舢舨: not berthed like the boats - they tie up alongside the landing stages and run between
  // them and the boats: crews out before the boats sail, help unloading when they come in
  // (TYPHOON_SHELTER_TENDERS)
  // Hong Kong's fishing boats work the night: out in the late afternoon and evening, alongside
  // again at 03:00-05:00 to land the catch for the wholesale market (香港仔魚類批發市場 opens at
  // 04:00, its trucks queue from 03:00). A trip day runs from 06:00 to 06:00 - the sky-day, which
  // is also the calendar month (game-clock.js) - so one night's trip falls in one month. Times are
  // sky minutes from the trip day's midnight: 27 * 60 is 03:00 the next morning.
  dayStart: 6 * 60,
  trips: Object.freeze({
    light: Object.freeze({ departFrom: 17 * 60, departSpan: 2 * 60, restShare: 0.1 }),
    gillnet: Object.freeze({ departFrom: 17 * 60, departSpan: 2 * 60, restShare: 0.25 }),
    // 休漁期: the South China Sea moratorium (from 1 May to mid-August) keeps the trawlers in
    trawler: Object.freeze({ departFrom: 15 * 60, departSpan: 2 * 60, restShare: 0, moratoriumMonths: Object.freeze([5, 6, 7, 8]) }),
    // a yacht's day out: off in the morning, back in the late afternoon, two days in five
    leisure: Object.freeze({ departFrom: 10 * 60, departSpan: 3 * 60, arriveFrom: 16 * 60, arriveSpan: 2 * 60, restShare: 0.6, pleasure: true }),
    // the sightseeing junk: out before the yachts, under sail all day, home by lamplight after the fishing boats have gone
    tour: Object.freeze({ departFrom: 9 * 60, departSpan: 30, arriveFrom: 21 * 60, arriveSpan: 30, restShare: 0, pleasure: true, speedTilesPerMinute: 0.3 }),
  }),
  arriveFrom: 27 * 60,         // alongside at the berth, catch landed
  arriveSpan: 2 * 60,
  speedTilesPerMinute: 0.5,    // ~1.5 tiles a second on screen at 1x
  offshoreTiles: 30,           // how far out a boat is still drawn before it is "at the grounds"
  // ...and further where its way to sea lies under a high bridge within reach: until it is well past it
  bridgeReachTiles: 80,
  pastBridgeTiles: 12,
  bridgeAirM: 22,              // the air under a high bridge: a taller mast (airM) does not berth behind one
  catchTonnesPerTrip: 1.5,
  arrivalsPerDayShare: 5,      // a new shelter fills in about this many calendar days
  standbyTurnBackMin: 120,     // 一號: a boat out turns for home within this many minutes
  resumeStaggerMin: 10,        // after a storm: one boat sails this many minutes after the last
});
const TYPHOON_SHELTER_MINUTES_PER_DAY = 24 * 60;

// What a shelter is for (plan.use): the share of its berths given to pleasure craft. Hong Kong's
// shelters take any vessel - Causeway Bay's is almost all yachts, Aberdeen South's mostly, the
// fishing ports' hardly any (Marine Department).
const TYPHOON_SHELTER_USES = Object.freeze({
  fishing: Object.freeze({ leisure: 0, label: '漁業優先' }),
  mixed: Object.freeze({ leisure: 0.4, label: '漁業同遊艇' }),
  leisure: Object.freeze({ leisure: 0.8, label: '遊艇優先' }),
  marina: Object.freeze({ leisure: 1, label: '遊艇專用' }),   // a marina: no working boats at all
});

// The share of berths for yachts: the shelter's use, and a fifth more with a yacht club on its
// waterfront (`clubs`, from getTyphoonShelterMarketsByShelter) - the club alone leaves a working
// shelter a tenth of its boats; only 遊艇專用 gives it every berth.
const TYPHOON_SHELTER_CLUB_LEISURE = 0.2;
const TYPHOON_SHELTER_CLUB_LEISURE_CAP = 0.9;
function getTyphoonShelterLeisureShare(plan, clubs = 0) {
  const base = (TYPHOON_SHELTER_USES[plan?.use] || TYPHOON_SHELTER_USES.fishing).leisure;
  return Math.min(Math.max(TYPHOON_SHELTER_CLUB_LEISURE_CAP, base), base + (clubs > 0 ? TYPHOON_SHELTER_CLUB_LEISURE : 0));
}

const TYPHOON_SHELTER_TENDERS = Object.freeze({
  models: Object.freeze(['sanpan1', 'sanpan3', 'sanpan5']),
  boatsPerTender: 4,             // one sampan to so many fishing boats
  perStage: 4,                   // two to a side of each landing stage
  speedTilesPerMinute: 0.4,
  crewLead: 35,                  // out to a boat this long before it sails, crew aboard
  crewStay: 8,
  unloadAfter: 3,                // alongside a boat this soon after it is in, to help unload
  unloadStay: 15,
  maxReach: 30,                  // tiles of water route: a boat further from the stage is not served
  // the way through the shelter: along the lanes, else across a free berth (a gap between the
  // boats), a berth with a boat lying in it only as a last resort; never over a walkway or ashore
  laneCost: 1,
  berthCost: 3,
  boatCost: 40,
});

// The fleet keeps sky-clock time counted from a midnight. Environment minute 0 is the sky-day's
// 06:00 start, so the schedule's 04:00 departures would otherwise land at 10:00.
function getTyphoonShelterFleetClock() {
  const env = typeof getEnvironmentMinutes === 'function' ? getEnvironmentMinutes() : 0;
  return env + (typeof GAME_DAY_START_MINUTES === 'number' ? GAME_DAY_START_MINUTES : 6 * 60);
}

const TF_DIRS = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });
const tfKey = (r, c) => `${r}:${c}`;
const tfParse = (k) => k.split(':').map(Number);
const tfCanSail = typeof canSailBetweenTiles === 'function' ? canSailBetweenTiles
  : (typeof require === 'function' ? require('./sea-passage.js').canSailBetweenTiles : () => true);

// Whether a model can lie in a berth: long enough, and no bridge on its way out too low for its mast.
function typhoonShelterModelFits(model, slot) {
  return !!model && !!slot && model.size <= slot.size && !(model.airM > (slot.airM ?? Infinity));
}

function tfHash(...parts) {
  let h = 0x811c9dc5;
  parts.forEach((p) => {
    const s = String(p);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  });
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// berths and routes
// ---------------------------------------------------------------------------

// Tiles boats cannot lie on or pass through: piers, walkways, landing stages, buoys.
const TYPHOON_SHELTER_BOAT_BLOCKERS = Object.freeze(['pier', 'floatingPier', 'pontoon', 'mooringBuoy', 'navBuoyRed', 'navBuoyGreen',
  'landingPlatform', 'gasStation', 'workshop', 'floatingRestaurant']);

function typhoonShelterBlockedTiles(worksItems = []) {
  const tilesOf = typeof typhoonShelterWorkTiles === 'function' ? typhoonShelterWorkTiles : (i) => [tfKey(i.row, i.col)];
  return new Set(worksItems.filter((i) => TYPHOON_SHELTER_BOAT_BLOCKERS.includes(i.kind)).flatMap(tilesOf));
}

// The berths (see planTyphoonShelterMooring).
function computeTyphoonShelterBerths(analysis, worksItems = []) {
  return planTyphoonShelterMooring(analysis, worksItems).slots;
}

/**
 * Routes out: along the lanes from every lane tile to the nearest entrance, and from each entrance
 * a run straight out to sea down the distance-to-the-map-edge gradient, clear of the shelter's own
 * works (its breakwater, its entrance buoys).
 * @param {(r, c) => boolean} isSea open sea a boat may cross (not land, not any shelter's works)
 * `passage(start, isOpen)`: the way from a tile outside an entrance to the map's edge, given where a high bridge stands
 * over the water: a run whose way lies under one follows it, past the bridge, instead (Norton 2026-12-29: 船在橋底過).
 */
function planTyphoonShelterRoutes(analysis, worksItems, isSea, { offshoreTiles = TYPHOON_SHELTER_FLEET.offshoreTiles, width, height, lanes = null, passage = null } = {}) {
  const span = analysis.span || null;
  const laneSet = lanes || planTyphoonShelterMooring(analysis, worksItems).lanes;
  const blocked = typhoonShelterBlockedTiles(worksItems);
  const openSea = (r, c) => isSea(r, c) && !blocked.has(tfKey(r, c));
  const parent = new Map();
  const depth = new Map();
  const exitOf = new Map();
  const queue = [];
  analysis.entrances.filter((e) => e.status === 'ok').forEach((e, i) => {
    e.tiles.forEach((k) => { parent.set(k, null); depth.set(k, 0); exitOf.set(k, i); queue.push(k); });
  });
  for (let qi = 0; qi < queue.length; qi++) {
    const k = queue[qi];
    const [r, c] = tfParse(k);
    Object.values(TF_DIRS).forEach(([dr, dc]) => {
      const n = tfKey(r + dr, c + dc);
      if (parent.has(n) || !laneSet.has(n) || !tfCanSail(span, r, c, r + dr, c + dc)) return;
      parent.set(n, k);
      depth.set(n, depth.get(k) + 1);
      exitOf.set(n, exitOf.get(k));
      queue.push(n);
    });
  }
  // sea run from each entrance: away from the shelter, toward the nearest map edge
  const seaRuns = analysis.entrances.filter((e) => e.status === 'ok').map((e) => {
    const out = TF_DIRS[e.side];
    const mid = tfParse(e.tiles[Math.floor(e.tiles.length / 2)]);
    const run = [];
    let [r, c] = [mid[0] + out[0], mid[1] + out[1]];
    const under = passage && span ? passage([r, c], (rr, cc) => openSea(rr, cc) && !analysis.basin.has(tfKey(rr, cc))) : null;
    if (under) {
      const last = under.reduce((at, [rr, cc], i) => (span(rr, cc) ? i : at), -1);
      if (last >= 0 && last < TYPHOON_SHELTER_FLEET.bridgeReachTiles) {
        return under.slice(0, Math.max(offshoreTiles, last + TYPHOON_SHELTER_FLEET.pastBridgeTiles));
      }
    }
    const seen = new Set();
    const edgeDist = (rr, cc) => Math.min(rr, cc, (height ?? Infinity) - 1 - rr, (width ?? Infinity) - 1 - cc);
    for (let i = 0; i < offshoreTiles && openSea(r, c) && !seen.has(tfKey(r, c)); i++) {
      run.push([r, c]);
      seen.add(tfKey(r, c));
      // keep heading out; bend toward the nearer map edge when the way ahead is blocked
      const options = Object.values(TF_DIRS)
        .map(([dr, dc]) => [r + dr, c + dc, dr, dc])
        .filter(([nr, nc]) => openSea(nr, nc) && tfCanSail(span, r, c, nr, nc) && !seen.has(tfKey(nr, nc)) && !analysis.basin.has(tfKey(nr, nc)));
      if (!options.length) break;
      options.sort((x, y) => (y[2] === out[0] && y[3] === out[1]) - (x[2] === out[0] && x[3] === out[1])
        || edgeDist(x[0], x[1]) - edgeDist(y[0], y[1]));
      [r, c] = options[0];
    }
    return run;
  });
  return { parent, depth, exitOf, seaRuns };
}

// A berth's way out: off the berth onto the lane beside it nearest an entrance, along the lanes,
// out through the entrance and away to sea.
function typhoonShelterRouteFor(routes, slot) {
  const access = (slot.access || slot.tiles).filter((k) => routes.parent.has(k))
    .sort((x, y) => routes.depth.get(x) - routes.depth.get(y) || x.localeCompare(y))[0];
  if (!access) return null;
  const path = [slot.centre];
  for (let k = access; k !== null && k !== undefined; k = routes.parent.get(k)) path.push(tfParse(k));
  const run = routes.seaRuns[routes.exitOf.get(access)] || [];
  return path.concat(run);
}

function typhoonShelterRouteLength(route) {
  let len = 0;
  for (let i = 1; i < route.length; i++) len += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  return len;
}

// Where along a route a boat is after `distance` tiles: { r, c, dir } (dir: logical heading).
function typhoonShelterPointAlong(route, distance) {
  let left = Math.max(0, distance);
  for (let i = 1; i < route.length; i++) {
    const [r0, c0] = route[i - 1];
    const [r1, c1] = route[i];
    const seg = Math.hypot(r1 - r0, c1 - c0);
    if (left <= seg || i === route.length - 1) {
      const t = seg ? Math.min(1, left / seg) : 0;
      const dr = r1 - r0;
      const dc = c1 - c0;
      const dir = Math.abs(dr) >= Math.abs(dc) ? (dr >= 0 ? 's' : 'n') : (dc >= 0 ? 'e' : 'w');
      return { r: r0 + dr * t, c: c0 + dc * t, dir };
    }
    left -= seg;
  }
  const [r, c] = route[route.length - 1] || [0, 0];
  return { r, c, dir: 'e' };
}

// ---------------------------------------------------------------------------
// fleet and schedule
// ---------------------------------------------------------------------------

function createTyphoonShelterFleet() {
  return { nextId: 1, boats: [] };
}

// A model with all its art switched off in calibration is not used (no view left to draw).
function isTyphoonShelterBoatModelAvailable(objectId) {
  if (typeof getTyphoonShelterFacingOverrides !== 'function' || typeof getTyphoonShelterObjectTextures !== 'function') return true;
  return getTyphoonShelterObjectTextures(objectId, getTyphoonShelterFacingOverrides()).length > 0;
}

function pickTyphoonShelterBoatModel(seed, id, size, leisure = false, airM = Infinity) {
  const models = TYPHOON_SHELTER_FLEET.models.filter((m) => !m.tour && m.size <= size && !(m.airM > airM) && !!m.leisure === !!leisure && isTyphoonShelterBoatModelAvailable(m.objectId));
  if (!models.length) return null;
  const total = models.reduce((s, m) => s + m.weight, 0);
  let x = tfHash(seed, 'model', id) * total;
  for (const m of models) { x -= m.weight; if (x < 0) return m; }
  return models[models.length - 1];
}

/**
 * Bring a fleet toward `target` boats on `slots`: boats on berths that are gone move to free ones
 * (or leave), the fleet grows by up to `arrivals` boats, and shrinks (berth-side boats first) when
 * the target drops. `leisureShare` of the target are yachts (TYPHOON_SHELTER_USES): a new boat is a
 * yacht while there are fewer than that, and when the share changes one boat a call makes way for
 * the other kind. `tour`: whether the sightseeing junk lives here - she has a free berth over and
 * above the target. Returns a new fleet.
 */
function reconcileTyphoonShelterFleet(fleet, slots, target, { seed = 0, arrivals = Infinity, leisureShare = 0, tour = false } = {}) {
  const bySlot = new Map(slots.map((s) => [s.key, s]));
  const taken = new Set();
  const boats = [];
  const tourBoat = tour ? (fleet.boats || []).find((b) => isTyphoonShelterTourModel(b.model)) : null;
  if (tourBoat && bySlot.get(tourBoat.slot)?.size >= 2) taken.add(tourBoat.slot);
  (fleet.boats || []).filter((b) => !isTyphoonShelterTourModel(b.model)).forEach((b) => {
    const slot = bySlot.get(b.slot);
    const model = TYPHOON_SHELTER_FLEET.models.find((m) => m.objectId === b.model && isTyphoonShelterBoatModelAvailable(m.objectId));
    if (typhoonShelterModelFits(model, slot) && !taken.has(slot.key)) { taken.add(slot.key); boats.push(b); return; }
    const free = slots.find((s) => !taken.has(s.key) && typhoonShelterModelFits(model, s));
    if (free) { taken.add(free.key); boats.push({ ...b, slot: free.key }); }
  });
  while (boats.length > target) boats.pop();
  // the mix: one boat of the kind there are too many of makes way
  const wantLeisure = Math.round(target * Math.max(0, Math.min(1, leisureShare)));
  const leisureCount = () => boats.filter((b) => isTyphoonShelterLeisureModel(b.model)).length;
  const makeWay = (leisure) => {
    for (let i = boats.length - 1; i >= 0; i--) {
      if (isTyphoonShelterLeisureModel(boats[i].model) !== leisure) continue;
      taken.delete(boats[i].slot);
      boats.splice(i, 1);
      return;
    }
  };
  if (leisureCount() > wantLeisure) makeWay(true);
  else if (leisureCount() < wantLeisure && boats.length >= target && pickTyphoonShelterBoatModel(seed, 0, 2, true)) makeWay(false);
  let nextId = fleet.nextId || 1;
  let added = 0;
  for (const slot of slots) {
    if (boats.length >= target || added >= arrivals) break;
    if (taken.has(slot.key)) continue;
    const model = pickTyphoonShelterBoatModel(seed, nextId, slot.size, leisureCount() < wantLeisure, slot.airM)
      || pickTyphoonShelterBoatModel(seed, nextId, slot.size, false, slot.airM);
    if (!model) continue;
    boats.push({ id: nextId, model: model.objectId, slot: slot.key });
    taken.add(slot.key);
    nextId += 1;
    added += 1;
  }
  if (tour && isTyphoonShelterBoatModelAvailable(TYPHOON_SHELTER_TOUR.objectId)) {
    const slot = tourBoat && bySlot.get(tourBoat.slot)?.size >= 2 ? tourBoat.slot : slots.find((s) => s.size >= 2 && !taken.has(s.key))?.key;
    if (slot) boats.push(tourBoat ? { ...tourBoat, slot } : { id: nextId++, model: TYPHOON_SHELTER_TOUR.objectId, slot });
  }
  return { ...fleet, nextId, boats };
}

/**
 * Today's sailing order for a shelter's fishing boats: Map boatId -> { depart, back } (minutes of
 * the sky-day). Out in the morning the boats nearest the entrance go first, so no boat ever comes up
 * behind a slower start on its lane; home in the evening the boats going furthest in come first, so
 * none waits behind a boat turning into its berth. The window is shared out evenly - with all at one
 * speed, boats on a common lane stay that many minutes apart - with a little play each day.
 */
function typhoonShelterFleetSchedule(plan, routeLengthOf, day, { moratorium = false } = {}) {
  const F = TYPHOON_SHELTER_FLEET;
  const boats = (plan.fleet?.boats || []).filter((b) => isTyphoonShelterSailingModel(b.model));
  const len = (b) => routeLengthOf(b) || 0;
  const slot = (i, count, from, span, salt, b) => from + ((i + 0.5 + (tfHash(plan.seed, salt, b.id, day) - 0.5) * 0.3) / Math.max(1, count)) * span;
  const times = new Map(boats.map((b) => [b.id, {}]));
  // out by kind, each in its own window, nearest the entrance first
  const byTrip = new Map();
  boats.forEach((b) => {
    const trip = getTyphoonShelterBoatTrip(b.model);
    if (!byTrip.has(trip)) byTrip.set(trip, []);
    byTrip.get(trip).push(b);
  });
  byTrip.forEach((list, trip) => {
    const t = F.trips[trip];
    [...list].sort((x, y) => len(x) - len(y) || x.id - y.id).forEach((b, i) => {
      Object.assign(times.get(b.id), {
        depart: slot(i, list.length, t.departFrom, t.departSpan, 'out', b),
        // a night off, or the trawlers' 休漁期
        rest: (moratorium && !!t.moratoriumMonths) || tfHash(plan.seed, 'rest', b.id, day) < t.restShare,
      });
    });
  });
  // the far half stay in under 一號 (typhoon-shelter-storm.js); after a storm they sail one by one,
  // nearest the entrance first
  const out = [...boats].sort((x, y) => len(x) - len(y) || x.id - y.id);
  const median = out.length ? len(out[Math.floor((out.length - 1) / 2)]) : 0;
  out.forEach((b, i) => Object.assign(times.get(b.id), { resumeOffset: i * F.resumeStaggerMin, longRoute: len(b) > median }));
  // home - the fishing boats before dawn, the yachts in the late afternoon - each window's boats
  // going furthest in first, so none waits behind one turning in
  const byArrival = new Map();
  boats.forEach((b) => {
    const t = F.trips[getTyphoonShelterBoatTrip(b.model)];
    const key = `${t.arriveFrom ?? F.arriveFrom}|${t.arriveSpan ?? F.arriveSpan}`;
    if (!byArrival.has(key)) byArrival.set(key, []);
    byArrival.get(key).push(b);
  });
  byArrival.forEach((list, key) => {
    const [from, span] = key.split('|').map(Number);
    [...list].sort((x, y) => len(y) - len(x) || x.id - y.id)
      .forEach((b, i) => { times.get(b.id).arrive = slot(i, list.length, from, span, 'in', b); });
  });
  return times;
}

// The day's schedule, worked out once per shelter, day, fleet and layout (the boats ask every frame).
const typhoonShelterScheduleCache = new Map();

function getTyphoonShelterFleetScheduleCached(plan, geometry, day, moratorium = isTyphoonShelterMoratoriumDay(day)) {
  const boats = plan.fleet?.boats || [];
  const key = `${day}|${moratorium}|${geometry.key}|${boats.map((b) => `${b.id}:${b.slot}:${b.model}`).join(',')}`;
  const hit = typhoonShelterScheduleCache.get(plan.id);
  if (hit && hit.key === key) return hit.times;
  const times = typhoonShelterFleetSchedule(plan, (b) => getTyphoonShelterBoatRoute(geometry, b, day)?.length, day, { moratorium });
  typhoonShelterScheduleCache.set(plan.id, { key, times });
  return times;
}

// The trip day a moment belongs to: from 06:00 to 06:00, the sky-day and calendar month.
function getTyphoonShelterTripDay(t) {
  return Math.floor((t - TYPHOON_SHELTER_FLEET.dayStart) / TYPHOON_SHELTER_MINUTES_PER_DAY);
}

// The junk sails slower than the rest.
function getTyphoonShelterBoatSpeed(objectId) {
  return TYPHOON_SHELTER_FLEET.trips[getTyphoonShelterBoatTrip(objectId)].speedTilesPerMinute || TYPHOON_SHELTER_FLEET.speedTilesPerMinute;
}

function getTyphoonShelterBoatTrip(objectId) {
  return TYPHOON_SHELTER_FLEET.models.find((m) => m.objectId === objectId)?.trip || 'gillnet';
}

// Whether trip day `day` falls in the trawlers' 休漁期: the month that day is (the calendar rolls
// over with the trip day at 06:00, so it is this month, counted back or on from today).
function isTyphoonShelterMoratoriumDay(day) {
  if (typeof city === 'undefined' || !Number.isFinite(Number(city.month))) return false;
  const today = getTyphoonShelterTripDay(getTyphoonShelterFleetClock());
  const month = ((((Number(city.month) - 1 - (today - day)) % 12) + 12) % 12) + 1;
  return TYPHOON_SHELTER_FLEET.trips.trawler.moratoriumMonths.includes(month);
}

// One boat's own times, for a boat outside a schedule: sky minutes from its trip day's midnight.
function typhoonShelterBoatTimes(seed, boatId, day, objectId = 'fishingBoat2') {
  const F = TYPHOON_SHELTER_FLEET;
  const t = F.trips[getTyphoonShelterBoatTrip(objectId)];
  return {
    depart: t.departFrom + tfHash(seed, 'out', boatId, day) * t.departSpan,
    arrive: (t.arriveFrom ?? F.arriveFrom) + tfHash(seed, 'in', boatId, day) * (t.arriveSpan ?? F.arriveSpan),
    resumeOffset: 0,
    longRoute: false,
    rest: false,
  };
}

/**
 * A boat's trip on trip day `day`, in fleet-clock minutes: { departAbs, backAbs, scheduledBackAbs,
 * arriveAbs } - backAbs being when it turns for home (worked back from its arrival so it is
 * alongside on time) - or null when it stays in: a night off, laid up for repairs, or held by the
 * storm. `storm` (typhoon-shelter-storm.js) holds the intervals:
 *   holds     no one sails from `from` until `until` (+ the boat's place in the line); a boat out
 *             when one starts turns for home at once
 *   standbys  一號: the far boats (longRoute) do not sail; a boat out turns for home within
 *             standbyTurnBackMin
 */
function typhoonShelterBoatTrip(boat, day, { seed = 0, storm = null, times = null, routeLength = 0 } = {}) {
  const F = TYPHOON_SHELTER_FLEET;
  const t = times || typhoonShelterBoatTimes(seed, boat.id, day, boat.model);
  if (t.rest) return null;
  const dayStart = day * TYPHOON_SHELTER_MINUTES_PER_DAY;
  const departAbs = dayStart + t.depart;
  const speed = getTyphoonShelterBoatSpeed(boat.model);
  const travel = Math.max(0, routeLength) / speed;
  // turn for home in time to be alongside at its hour (but not before it has reached the grounds)
  const scheduledBackAbs = Math.max(departAbs + travel, dayStart + t.arrive - travel);
  let backAbs = scheduledBackAbs;
  if (Number(boat.repairUntil) > departAbs) return null;
  for (const h of storm?.holds || []) {
    const until = h.until == null ? Infinity : h.until + (t.resumeOffset || 0);
    if (departAbs >= h.from && departAbs < until) return null;
    if (h.from > departAbs && h.from < backAbs) backAbs = h.from;
  }
  for (const w of storm?.standbys || []) {
    const until = w.until == null ? Infinity : w.until;
    if (t.longRoute && departAbs >= w.from && departAbs < until) return null;
    const turn = Math.max(departAbs, w.from) + F.standbyTurnBackMin;
    if (w.from < backAbs && departAbs < until && turn < backAbs) backAbs = turn;
  }
  const reached = Math.min(Math.max(0, routeLength), (backAbs - departAbs) * speed);
  return { departAbs, backAbs, scheduledBackAbs, arriveAbs: backAbs + reached / speed };
}

/**
 * Where a boat is at environment time `env`: { mode, distance } - mode 'moored' | 'out' (leaving)
 * | 'away' (at the fishing grounds, not drawn) | 'in' (coming home); distance in tiles along its
 * route from the berth. `storm` keeps it in or turns it back (typhoonShelterBoatTrip).
 */
function typhoonShelterBoatState(boat, routeLength, env, { seed = 0, storm = null, fishing = true, times = null } = {}) {
  if (!fishing || !(routeLength > 0)) return { mode: 'moored', distance: 0 };
  const day = getTyphoonShelterTripDay(env);
  const trip = typhoonShelterBoatTrip(boat, day, { seed, storm, times, routeLength });
  if (!trip || env < trip.departAbs) return { mode: 'moored', distance: 0 };
  const speed = getTyphoonShelterBoatSpeed(boat.model);
  const { departAbs, backAbs } = trip;
  // turned for home: back the way it went
  if (env >= backAbs) {
    const reached = Math.min(routeLength, (backAbs - departAbs) * speed);
    const homeward = (env - backAbs) * speed;
    if (homeward >= reached) return { mode: 'moored', distance: 0 };
    return { mode: 'in', distance: reached - homeward };
  }
  const outFor = env - departAbs;
  if (outFor * speed < routeLength) return { mode: 'out', distance: outFor * speed };
  return { mode: 'away', distance: routeLength };
}

function isTyphoonShelterFishingModel(objectId) {
  return !!TYPHOON_SHELTER_FLEET.models.find((m) => m.objectId === objectId)?.fishing;
}

function isTyphoonShelterLeisureModel(objectId) {
  return !!TYPHOON_SHELTER_FLEET.models.find((m) => m.objectId === objectId)?.leisure;
}

// Boats that go out: the fishing boats at night, the yachts and the sightseeing junk for the day.
function isTyphoonShelterSailingModel(objectId) {
  return isTyphoonShelterFishingModel(objectId) || isTyphoonShelterLeisureModel(objectId) || isTyphoonShelterTourModel(objectId);
}

// The boats held to the hands and the fish markets (typhoon-shelter-fishery.js): not the yachts, nor the junk.
function isTyphoonShelterWorkingModel(objectId) {
  return !isTyphoonShelterLeisureModel(objectId) && !isTyphoonShelterTourModel(objectId);
}

// A boat's way out: { route, length } or null. The junk's goes on along the shore, planned anew each trip day.
function getTyphoonShelterBoatRoute(geometry, boat, day) {
  const out = geometry.routeBySlot.get(boat.slot) || null;
  if (!isTyphoonShelterTourModel(boat.model)) return out;
  if (geometry.tour?.day !== day || geometry.tour.slot !== boat.slot) {
    geometry.tour = { day, slot: boat.slot, route: typhoonShelterTourRoute(geometry, boat.slot, typeof MAP_WIDTH === 'number' ? { width: MAP_WIDTH, height: MAP_HEIGHT } : geometry.size) };
  }
  // no sea to sail: she stays at her berth (a route of no length)
  return geometry.tour.route || (out && { route: out.route, length: 0 });
}

function normalizeTyphoonShelterFleet(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const models = TYPHOON_SHELTER_FLEET.models.map((m) => m.objectId);
  // 遊艇 3 of saves before 2026-12-29 is the white 飛橋遊艇 now
  const modelNow = (id) => (id === 'speedboat3' ? 'speedboat1' : id);
  const boats = (Array.isArray(raw.boats) ? raw.boats : [])
    .filter((b) => Number.isInteger(b?.id) && models.includes(modelNow(b.model)) && typeof b.slot === 'string')
    .slice(0, 500)
    .map((b) => ({ id: b.id, model: modelNow(b.model), slot: b.slot.slice(0, 16), ...(Number.isFinite(b.repairUntil) ? { repairUntil: b.repairUntil } : {}) }));
  // (a Phase 3 save's one-day `hold` is dropped: the storm's times now live in the storm record)
  return { nextId: Math.max(Number(raw.nextId) || 1, ...boats.map((b) => b.id + 1), 1), boats };
}

// ---------------------------------------------------------------------------
// game side: weather, daily growth, drawing
// ---------------------------------------------------------------------------

// Boats stay in from Signal No. 3 and under the black rainstorm warning.
function isTyphoonShelterFishingWeatherBad(weather = typeof city !== 'undefined' ? city.weather : null) {
  if (!weather) return false;
  return ['signal3', 'signal8', 'signal9', 'signal10'].includes(weather.typhoonStage) || weather.rainWarning === 'black';
}

let typhoonShelterOpeningsStale = false;    // the boats' ways under the bridges changed: the piers are to follow
const typhoonShelterFleetCache = new Map(); // shelter id -> { key, slots, routes, lengths }

function getTyphoonShelterFleetGeometry(plan, analysis) {
  const items = plan.works?.items || [];
  // logical tiles only: rotation does not move berths or routes
  const moorings = typeof city !== 'undefined' && city.typhoonShelters?.moorings;
  const bridges = typeof bridgeMap !== 'undefined' ? bridgeMap.size : 0;   // (one built or pulled down since)
  const key = `${plan.basin}|${JSON.stringify(plan.entrances)}|${items.length}${moorings ? `|${JSON.stringify(moorings)}` : ''}|${bridges}`;
  const cached = typhoonShelterFleetCache.get(plan.id);
  if (cached && cached.key === key) return cached;
  const mooring = planTyphoonShelterMooring(analysis, items);
  const slots = mooring.slots;
  const taken = new Set();
  if (typeof getTyphoonShelterAnalyses === 'function') {
    getTyphoonShelterAnalyses().forEach((a) => { a.basin.forEach((k) => taken.add(k)); a.ring.forEach((k) => taken.add(k)); });
  }
  analysis.entrances.forEach((e) => e.tiles.forEach((k) => taken.delete(k)));
  // the high bridges over the water, if there are any: the boats pass under them
  const span = analysis.span && typeof hasHighBridgeOverWater === 'function' && hasHighBridgeOverWater() ? analysis.span : null;
  const isSea = (r, c) => isInsideMap(r, c) && mapData[r][c] === WATER
    && (!(typeof isBridgeTile === 'function' && isBridgeTile(r, c)) || (!!span?.(r, c) && !span(r, c).tower)) && !taken.has(`${r}:${c}`)
    && !(moorings && isSeaMooringTile(r, c));
  const passage = span && typeof planSeaPassage === 'function'
    ? (start, isOpen) => planSeaPassage({ start, isSea: isOpen, span, width: MAP_WIDTH, height: MAP_HEIGHT }) : null;
  const routes = planTyphoonShelterRoutes(analysis, items, isSea, { width: MAP_WIDTH, height: MAP_HEIGHT, lanes: mooring.lanes, passage });
  const routeBySlot = new Map(slots.map((s) => {
    const route = typhoonShelterRouteFor(routes, s);
    if (route && span && route.some(([r, c]) => span(Math.round(r), Math.round(c)))) s.airM = TYPHOON_SHELTER_FLEET.bridgeAirM;
    return [s.key, route ? { route, length: typhoonShelterRouteLength(route) } : null];
  }));
  // where the boats cross under a bridge: no pier of a 天橋 stands there (road-flyovers.js)
  const openings = new Set();
  const blocked = typhoonShelterBlockedTiles(items);
  if (span) {
    const crossing = (k) => { const at = span(...tfParse(k)); if (at && !at.tower) openings.add(k); };
    mooring.lanes.forEach(crossing);
    routes.seaRuns.forEach((run) => run.forEach(([r, c]) => crossing(tfKey(r, c))));
    analysis.entrances.forEach((e) => e.tiles.forEach(crossing));
    analysis.basin.forEach((k) => { if (span(...tfParse(k))?.tower) blocked.add(k); });
  }
  const geometry = { key, slots, routes, routeBySlot, lanes: mooring.lanes, blocked, basin: analysis.basin, isSea, span, openings };
  typhoonShelterOpeningsStale = true;
  typhoonShelterFleetCache.set(plan.id, geometry);
  return geometry;
}

// Once a calendar day: operational shelters gain boats toward their berths - as many as there are
// hands and fish markets for (typhoon-shelter-fishery.js) - not while a storm keeps the boats in or
// visitors still lie on the free berths (typhoon-shelter-storm.js).
function updateTyphoonShelterFleets(state, analyses, summaries) {
  const frozen = (id) => typeof isTyphoonShelterStormFreeze === 'function' && isTyphoonShelterStormFreeze(state.storm, undefined, id);
  let changed = false;
  const markets = typeof getTyphoonShelterMarketsByShelter === 'function' ? getTyphoonShelterMarketsByShelter() : null;
  const monthIndex = typeof city !== 'undefined' ? (Number(city.year) || 0) * 12 + (Number(city.month) || 0) : 0;
  const tourHome = pickTyphoonShelterTourHome(state.shelters, summaries);
  const shelters = state.shelters.map((plan) => {
    const summary = summaries.get(plan.id);
    const analysis = analyses.get(plan.id);
    if (!analysis || !plan.works?.approved || frozen(plan.id)) return plan;
    const geometry = getTyphoonShelterFleetGeometry(plan, analysis);
    const allSlots = geometry.slots.filter((s) => geometry.routeBySlot.get(s.key));
    // (the two berths the visiting superyacht lies in: visiting-yacht.js)
    const slots = typeof isVisitingYachtBerth === 'function' ? allSlots.filter((s) => !isVisitingYachtBerth(plan.id, s.key)) : allSlots;
    // the reserved berths stay free for boats sheltering from a storm (typhoon-shelter-storm.js):
    // the summary's berth count is an estimate (mooring water / 3), the berths laid out can be fewer
    // (sampans tie up at the landing stages, not on berths: the one-tile berths are left to the
    // visiting sampans in a storm)
    const boatBerths = allSlots.filter((sl) => sl.size >= 2).length;
    const berthTarget = summary?.operational
      ? Math.max(0, Math.min(summary.berths.daily, boatBerths - summary.berths.reserved)) : 0;
    const fleet = plan.fleet || createTyphoonShelterFleet();
    // the yachts' share of the berths (plan.use); the rest held to the hands and the markets (Phase 5)
    // - below today's boats for want of them, one a month
    const leisureSlots = Math.round(berthTarget * getTyphoonShelterLeisureShare(plan, markets?.get(plan.id)?.clubs || 0));
    const workFleet = { ...fleet, boats: (fleet.boats || []).filter((b) => isTyphoonShelterWorkingModel(b.model)) };
    const target = markets && summary?.operational && typeof getTyphoonShelterFleetCaps === 'function'
      ? getTyphoonShelterFleetCaps({ ...plan, fleet: workFleet }, berthTarget - leisureSlots, markets).target + leisureSlots
      : berthTarget;
    const arrivals = Math.max(1, Math.ceil(berthTarget / TYPHOON_SHELTER_FLEET.arrivalsPerDayShare));
    const next = reconcileTyphoonShelterFleet(fleet, slots, target, { seed: plan.seed, arrivals, leisureShare: target > 0 ? leisureSlots / target : 0, tour: plan.id === tourHome });
    if (JSON.stringify(next.boats) === JSON.stringify(fleet.boats) && plan.fleet) return plan;
    changed = true;
    // a boat let go for want of hands or a market: the month's one
    const lostToCaps = next.boats.length < fleet.boats.length && target < berthTarget;
    return lostToCaps ? { ...plan, fleet: next, fishery: { ...(plan.fishery || {}), shrinkMonth: monthIndex } } : { ...plan, fleet: next };
  });
  return changed ? shelters : null;
}

// Counts for the panel: { boats, fishing, out, away, home, moored, repairing, held, moratorium,
// tripsToday, catchToday } - the trips and catch of the latest night: tonight's once the first
// boats are out (15:00), last night's before. `storm`: the city's storm record
// (typhoon-shelter-storm.js).
function summarizeTyphoonShelterFleet(plan, analysis, env = getTyphoonShelterFleetClock(), storm = typeof getTyphoonShelterStorm === 'function' ? getTyphoonShelterStorm() : null) {
  const fleet = plan.fleet;
  const out = { boats: 0, fishing: 0, yachts: 0, tour: null, out: 0, away: 0, home: 0, moored: 0, repairing: 0, held: false, moratorium: false, tripsToday: 0, catchToday: 0 };
  if (!fleet || !analysis) return out;
  const geometry = getTyphoonShelterFleetGeometry(plan, analysis);
  const day = getTyphoonShelterTripDay(env);
  out.held = !!(storm?.holds || []).find((h) => h.until == null);
  out.moratorium = isTyphoonShelterMoratoriumDay(day);
  const schedule = getTyphoonShelterFleetScheduleCached(plan, geometry, day, out.moratorium);
  const firstOut = Math.min(...Object.values(TYPHOON_SHELTER_FLEET.trips).filter((t) => !t.pleasure).map((t) => t.departFrom));
  const catchDay = env < day * TYPHOON_SHELTER_MINUTES_PER_DAY + firstOut ? day - 1 : day;
  const catchSchedule = catchDay === day ? schedule
    : typhoonShelterFleetSchedule(plan, (b) => geometry.routeBySlot.get(b.slot)?.length, catchDay, { moratorium: isTyphoonShelterMoratoriumDay(catchDay) });
  let catchTonnes = 0;
  fleet.boats.forEach((b) => {
    out.boats += 1;
    const fishing = isTyphoonShelterFishingModel(b.model);
    if (fishing) out.fishing += 1;
    if (isTyphoonShelterLeisureModel(b.model)) out.yachts += 1;
    const rl = getTyphoonShelterBoatRoute(geometry, b, day)?.length || 0;
    const st = typhoonShelterBoatState(b, rl, env, { seed: plan.seed, storm, fishing: isTyphoonShelterSailingModel(b.model), times: schedule.get(b.id) });
    if (isTyphoonShelterTourModel(b.model)) out.tour = st.mode;
    if (Number(b.repairUntil) > env) out.repairing += 1;
    // (a boat still inbound from last night, past 06:00, is counted moored: arrivals end by 05:00)
    if (st.mode === 'out') out.out += 1;
    else if (st.mode === 'away') out.away += 1;
    else if (st.mode === 'in') out.home += 1;
    else out.moored += 1;
    if (fishing) {
      const trip = typhoonShelterBoatTrip(b, catchDay, { seed: plan.seed, storm, times: catchSchedule.get(b.id), routeLength: rl });
      if (trip && trip.departAbs < env) {
        out.tripsToday += 1;
        // the catch is for time on the grounds: a boat turned back by the weather lands less
        const atGrounds = trip.departAbs + rl / TYPHOON_SHELTER_FLEET.speedTilesPerMinute;
        const fished = Math.max(0, trip.backAbs - atGrounds) / Math.max(1, trip.scheduledBackAbs - atGrounds);
        catchTonnes += Math.min(1, fished) * TYPHOON_SHELTER_FLEET.catchTonnesPerTrip;
      }
    }
  });
  out.catchToday = Math.round(catchTonnes * 10) / 10;
  return out;
}

/**
 * The night's landings for one shelter: [{ at, tonnes }] sorted by time - each fishing boat that
 * sailed on trip day `day`, when it comes alongside and what it brings (a boat turned back by the
 * weather lands only what it caught). For the 魚檔 (typhoon-shelter-market.js).
 */
function typhoonShelterNightLandings(plan, geometry, day, { storm = null, moratorium = false } = {}) {
  const F = TYPHOON_SHELTER_FLEET;
  const schedule = typhoonShelterFleetSchedule(plan, (b) => geometry.routeBySlot.get(b.slot)?.length, day, { moratorium });
  const out = [];
  (plan.fleet?.boats || []).forEach((b) => {
    if (!isTyphoonShelterFishingModel(b.model)) return;
    const rl = geometry.routeBySlot.get(b.slot)?.length || 0;
    if (!(rl > 0)) return;
    const trip = typhoonShelterBoatTrip(b, day, { seed: plan.seed, storm, times: schedule.get(b.id), routeLength: rl });
    if (!trip) return;
    const atGrounds = trip.departAbs + rl / F.speedTilesPerMinute;
    const fished = Math.min(1, Math.max(0, trip.backAbs - atGrounds) / Math.max(1, trip.scheduledBackAbs - atGrounds));
    out.push({ at: trip.arriveAbs, tonnes: fished * F.catchTonnesPerTrip, boat: b.id });
  });
  return out.sort((a, b) => a.at - b.at);
}

// Where a shelter's sampans tie up: alongside its landing stages, two to a side (8.4 m apart, clear of
// each other bow to stern), by the stage's shore end. [{ r, c, dir, start }] (dir: the way the stage points, the sampans lie along it;
// start: the tile of water beside the stage they set off across).
function getTyphoonShelterTenderSpots(worksItems) {
  const spots = [];
  (worksItems || []).filter((i) => i.kind === 'floatingPier' && i.state === 'done').forEach((stage) => {
    const [sr, sc] = TF_DIRS[stage.facing] || [0, 0];          // toward the shore
    const sides = stage.facing === 'n' || stage.facing === 's' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
    sides.forEach(([pr, pc]) => [0.25, -0.17].forEach((along) => {
      spots.push({
        r: stage.row + sr * along + pr * 0.42, c: stage.col + sc * along + pc * 0.42, dir: stage.facing,
        start: tfKey(stage.row + pr, stage.col + pc),
      });
    }));
  });
  return spots;
}

/**
 * The cheapest way through the shelter's water from tile `startKey`, as a sampan goes: in straight
 * runs along the lanes, across a free berth where it must (a gap between the boats), past a
 * berthed boat only as a last resort, never over a walkway, a buoy or ashore. Dijkstra over the
 * basin's tiles: { dist, prev }.
 *   world: { basin: Set, lanes: Set, blocked: Set, occupied: Set (berth tiles with a boat) }
 */
function typhoonShelterTenderField(startKey, world) {
  const T = TYPHOON_SHELTER_TENDERS;
  const dist = new Map();
  const prev = new Map();
  const ok = (k) => world.basin.has(k) && !world.blocked.has(k);
  if (!ok(startKey)) return { dist, prev };
  const cost = (k) => (world.lanes.has(k) ? T.laneCost : world.occupied.has(k) ? T.boatCost : T.berthCost);
  dist.set(startKey, 0);
  const open = [[0, startKey]];
  while (open.length) {
    // a small binary-free queue: the basin is a few hundred tiles
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[best][0]) best = i;
    const [d, k] = open.splice(best, 1)[0];
    if (d > (dist.get(k) ?? Infinity)) continue;
    const [r, c] = tfParse(k);
    Object.values(TF_DIRS).forEach(([dr, dc]) => {
      const n = tfKey(r + dr, c + dc);
      if (!ok(n)) return;
      const nd = d + cost(n);
      if (nd < (dist.get(n) ?? Infinity)) { dist.set(n, nd); prev.set(n, k); open.push([nd, n]); }
    });
  }
  return { dist, prev };
}

/**
 * A sampan's way from its spot to a boat's berth: { route: [[r, c], ...], length } or null. Out
 * across the water beside the stage, along the field's cheapest path tile by tile (straight runs,
 * square turns) to the lane beside the berth, and alongside the boat.
 */
function typhoonShelterTenderPath(field, home, slot) {
  const target = (slot.access || []).filter((k) => field.dist.has(k))
    .sort((a, b) => field.dist.get(a) - field.dist.get(b))[0];
  if (!target) return null;
  const tiles = [];
  for (let k = target; k != null; k = field.prev.get(k)) tiles.unshift(tfParse(k));
  // alongside: from the lane tile a little way toward the nearest tile of the berth
  const [lr, lc] = tfParse(target);
  const near = (slot.tiles || []).map(tfParse).sort((a, b) => Math.hypot(a[0] - lr, a[1] - lc) - Math.hypot(b[0] - lr, b[1] - lc))[0] || [lr, lc];
  const alongside = [lr + (near[0] - lr) * 0.55, lc + (near[1] - lc) * 0.55];
  const route = [[home.r, home.c], ...tiles, alongside];
  return { route, length: typhoonShelterRouteLength(route) };
}

/**
 * A night's work for the sampans: for each tender, its runs [{ start, route, length, travel, stay }]
 * - out from its spot to a boat along `route` and back the same way. Crews go out before each boat
 * sails; when a boat is in, a sampan comes alongside to help unload. Jobs go to the sampan free
 * soonest; one no sampan can reach in time is let go. Pure: pathFor(spotIndex, boat) gives the way.
 *   boats: [{ id, slot, departAbs, arriveAbs }]
 */
function planTyphoonShelterTenderRuns(spots, boats, pathFor) {
  const T = TYPHOON_SHELTER_TENDERS;
  const tenders = spots.map((home) => ({ home, free: -Infinity, runs: [] }));
  if (!tenders.length) return [];
  const jobs = [];
  boats.forEach((b) => {
    if (Number.isFinite(b.departAbs)) jobs.push({ boat: b, want: b.departAbs - T.crewLead, stay: T.crewStay, by: b.departAbs });
    if (Number.isFinite(b.arriveAbs)) jobs.push({ boat: b, want: b.arriveAbs + T.unloadAfter, stay: T.unloadStay, by: Infinity });
  });
  jobs.sort((x, y) => x.want - y.want);
  jobs.forEach((job) => {
    let best = null;
    tenders.forEach((t, i) => {
      const path = pathFor(i, job.boat);
      if (!path || path.length > T.maxReach) return;
      const travel = path.length / T.speedTilesPerMinute;
      const start = Math.max(job.want - travel, t.free);
      // the crew must be aboard before the boat sails
      if (start + travel > job.by) return;
      if (!best || start < best.start) best = { t, start, travel, path };
    });
    if (!best) return;
    best.t.runs.push({ start: best.start, route: best.path.route, length: best.path.length, travel: best.travel, stay: job.stay });
    best.t.free = best.start + 2 * best.travel + job.stay;
  });
  return tenders.map((t) => t.runs);
}

// Where a sampan is at `env`: { r, c, dir } - at its spot, or out on a run along its route.
function typhoonShelterTenderPoint(home, runs, env) {
  const speed = TYPHOON_SHELTER_TENDERS.speedTilesPerMinute;
  for (const run of runs) {
    const outEnd = run.start + run.travel;
    const backStart = outEnd + run.stay;
    const backEnd = backStart + run.travel;
    if (env < run.start || env >= backEnd) continue;
    if (env < outEnd) return typhoonShelterPointAlong(run.route, (env - run.start) * speed);
    if (env < backStart) return typhoonShelterPointAlong(run.route, run.length);
    return typhoonShelterPointAlong([...run.route].reverse(), (env - backStart) * speed);
  }
  return { r: home.r, c: home.c, dir: home.dir };
}

// A shelter's sampans for trip day `day`: { spots, runs, models }, worked out once per day and layout.
const typhoonShelterTenderCache = new Map();
function getTyphoonShelterTenders(plan, geometry, day, storm) {
  const T = TYPHOON_SHELTER_TENDERS;
  const boats = (plan.fleet?.boats || []).filter((b) => isTyphoonShelterFishingModel(b.model));
  const key = `${day}|${geometry.key}|${boats.map((b) => `${b.id}:${b.slot}:${b.repairUntil || 0}`).join(',')}|${JSON.stringify(storm?.holds || [])}|${JSON.stringify(storm?.standbys || [])}`;
  const hit = typhoonShelterTenderCache.get(plan.id);
  if (hit && hit.key === key) return hit;
  const allSpots = getTyphoonShelterTenderSpots(plan.works?.items);
  const count = Math.min(allSpots.length, Math.ceil(boats.length / T.boatsPerTender));
  const spots = allSpots.slice(0, count);
  const slotByKey = new Map(geometry.slots.map((sl) => [sl.key, sl]));
  const schedule = typhoonShelterFleetSchedule(plan, (b) => geometry.routeBySlot.get(b.slot)?.length, day, { moratorium: isTyphoonShelterMoratoriumDay(day) });
  const trips = boats.map((b) => {
    const slot = slotByKey.get(b.slot);
    const rl = geometry.routeBySlot.get(b.slot)?.length || 0;
    const trip = slot && rl > 0 ? typhoonShelterBoatTrip(b, day, { seed: plan.seed, storm, times: schedule.get(b.id), routeLength: rl }) : null;
    return trip ? { id: b.id, slot, departAbs: trip.departAbs, arriveAbs: trip.arriveAbs } : null;
  }).filter(Boolean);
  // the water as the sampans see it: every berth with a boat of the fleet in it is in the way
  const occupied = new Set((plan.fleet?.boats || []).flatMap((b) => slotByKey.get(b.slot)?.tiles || []));
  const world = { basin: geometry.basin || new Set(), lanes: geometry.lanes || new Set(), blocked: geometry.blocked || new Set(), occupied };
  const fields = spots.map((spot) => typhoonShelterTenderField(spot.start, world));
  const paths = new Map();
  const pathFor = (i, boat) => {
    const k = `${i}|${boat.slot.key}`;
    if (!paths.has(k)) paths.set(k, typhoonShelterTenderPath(fields[i], spots[i], boat.slot));
    return paths.get(k);
  };
  const out = {
    key,
    spots,
    runs: planTyphoonShelterTenderRuns(spots, trips, pathFor),
    models: spots.map((_, i) => T.models[Math.floor(tfHash(plan.seed, 'tender', i) * T.models.length)]),
  };
  typhoonShelterTenderCache.set(plan.id, out);
  return out;
}

// Sampans (舢舨) are only drawn from this zoom in.
const TYPHOON_SHELTER_SMALL_CRAFT_MIN_ZOOM = 0.45;
function isTyphoonShelterSmallCraft(objectId) {
  return typeof objectId === 'string' && objectId.startsWith('sanpan');
}

// Every frame: place each visible boat.
function updateTyphoonShelterBoats(scene) {
  if (!scene || typeof getTyphoonShelterState !== 'function') return;
  const state = getTyphoonShelterState();
  if (!scene.typhoonShelterBoats) scene.typhoonShelterBoats = new Map();
  // the sea lights follow the street lamps (typhoon-shelter-sprites.js), read once a frame
  scene.typhoonShelterSeaLit = typeof isTyphoonShelterSeaLit === 'function' && isTyphoonShelterSeaLit(scene);
  const live = new Set();
  const env = getTyphoonShelterFleetClock();
  const storm = state.storm || null;
  const visitorsOf = new Map();
  (storm?.visitors || []).forEach((v) => { if (!visitorsOf.has(v.shelterId)) visitorsOf.set(v.shelterId, []); visitorsOf.get(v.shelterId).push(v); });
  const shelters = state.shelters.filter((p) => p.fleet?.boats?.length || visitorsOf.has(p.id));
  if (!shelters.length && !scene.typhoonShelterBoats.size) return;
  const analyses = getTyphoonShelterAnalyses();
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  const facings = typeof getTyphoonShelterFacingOverrides === 'function' ? getTyphoonShelterFacingOverrides() : {};
  // zoomed out below 1x the sampans are a few pixels long: not drawn at all, their sprites kept
  // hidden (not destroyed) so zooming back in costs nothing
  const smallCraftHidden = (scene.cameras?.main?.zoom ?? 1) < TYPHOON_SHELTER_SMALL_CRAFT_MIN_ZOOM;
  const hideSmallCraft = (id) => {
    const rec = scene.typhoonShelterBoats.get(id);
    if (!rec) return;
    live.add(id);
    if (rec.sprite?.visible) rec.sprite.setVisible(false);
  };
  shelters.forEach((plan) => {
    const analysis = analyses.get(plan.id);
    if (!analysis) return;
    const geometry = getTyphoonShelterFleetGeometry(plan, analysis);
    const slotByKey = new Map(geometry.slots.map((s) => [s.key, s]));
    const tripDay = getTyphoonShelterTripDay(env);
    const schedule = getTyphoonShelterFleetScheduleCached(plan, geometry, tripDay);
    const mooredAt = (slot, seedId) => {
      // lie along the berth, bow chosen per boat
      const flip = tfHash(plan.seed, 'bow', seedId) < 0.5;
      const dir = slot.axis === 'e' ? (flip ? 'e' : 'w') : (flip ? 's' : 'n');
      return { r: slot.centre[0], c: slot.centre[1], dir };
    };
    const along = (route, mode, distance) => {
      const point = typhoonShelterPointAlong(route, distance);
      if (mode === 'in') point.dir = { n: 's', s: 'n', e: 'w', w: 'e' }[point.dir];
      return point;
    };
    (plan.fleet?.boats || []).forEach((boat) => {
      const slot = slotByKey.get(boat.slot);
      const r = getTyphoonShelterBoatRoute(geometry, boat, tripDay);
      if (!slot || !r) return;
      const st = typhoonShelterBoatState(boat, r.length, env, { seed: plan.seed, storm, fishing: isTyphoonShelterSailingModel(boat.model), times: schedule.get(boat.id) });
      const id = `${plan.id}|${boat.id}`;
      // out at the fishing grounds, off the map - but the junk lies at anchor in sight
      if (st.mode === 'away' && !isTyphoonShelterTourModel(boat.model)) return;
      live.add(id);
      const point = st.mode === 'moored' ? mooredAt(slot, boat.id) : along(r.route, st.mode, st.distance);
      drawTyphoonShelterBoat(scene, id, boat.model, point, rotation, facings);
    });
    // 外來避風船: in from the sea along a berth's route, out again after the storm
    (visitorsOf.get(plan.id) || []).forEach((v) => {
      if (smallCraftHidden && isTyphoonShelterSmallCraft(v.model)) { hideSmallCraft(`${plan.id}|v${v.id}`); return; }
      const slot = slotByKey.get(v.slot);
      const r = geometry.routeBySlot.get(v.slot);
      if (!slot || !r || typeof typhoonShelterVisitorState !== 'function') return;
      const st = typhoonShelterVisitorState(v, r.length, env);
      if (st.mode === 'away' || st.mode === 'gone') return;
      const id = `${plan.id}|v${v.id}`;
      live.add(id);
      const point = st.mode === 'moored' ? mooredAt(slot, `v${v.id}`) : along(r.route, st.mode, st.distance);
      drawTyphoonShelterBoat(scene, id, v.model, point, rotation, facings);
    });
    // 舢舨: alongside the landing stages, out to the boats and back
    const tenders = getTyphoonShelterTenders(plan, geometry, getTyphoonShelterTripDay(env), storm);
    tenders.spots.forEach((home, i) => {
      const id = `${plan.id}|t${i}`;
      if (smallCraftHidden) { hideSmallCraft(id); return; }
      live.add(id);
      drawTyphoonShelterBoat(scene, id, tenders.models[i], typhoonShelterTenderPoint(home, tenders.runs[i] || [], env), rotation, facings);
    });
  });
  syncTyphoonShelterBridgeOpenings(scene, state);
  scene.typhoonShelterBoats.forEach((rec, id) => {
    if (!live.has(id)) { rec.sprite?.destroy(); scene.typhoonShelterBoats.delete(id); }
  });
  // the shelter panel's fleet counts move with the boats: refresh it about once a second
  const now = Date.now();
  if (now - (scene.typhoonShelterPanelRefreshedAt || 0) > 1000 && typeof renderTyphoonShelterPanel === 'function'
    && typeof typhoonShelterDom !== 'undefined' && typhoonShelterDom && !typhoonShelterDom.panel.hidden) {
    scene.typhoonShelterPanelRefreshedAt = now;
    renderTyphoonShelterPanel();
  }
}

// The 天橋 piers stand clear of every built shelter's boats (road-flyovers.js setHighBridgeBoatOpenings).
function syncTyphoonShelterBridgeOpenings(scene, state) {
  if (!typhoonShelterOpeningsStale || typeof setHighBridgeBoatOpenings !== 'function') return;
  typhoonShelterOpeningsStale = false;
  const tiles = new Set();
  state.shelters.forEach((p) => { if (p.works?.approved) typhoonShelterFleetCache.get(p.id)?.openings?.forEach((k) => tiles.add(k)); });
  // and of the visiting superyacht's way
  if (typeof getVisitingYachtBridgeTiles === 'function') getVisitingYachtBridgeTiles().forEach((k) => tiles.add(k));
  setHighBridgeBoatOpenings(scene, tiles);
}

function markTyphoonShelterBridgeOpeningsStale() { typhoonShelterOpeningsStale = true; }

const typhoonShelterBoatTexturesRequested = new Set();

// `store`: the sprite map it lives in - the shelter's boats by default; the ferries keep their own
// (ferry.js), so the fleet's per-frame sweep of boats it no longer has leaves them alone.
function drawTyphoonShelterBoat(scene, id, objectId, point, rotation, facings, store = scene.typhoonShelterBoats) {
  // well off screen (past the buildings' padded view): kept hidden where it is, with no texture
  // pick, swell, tint or sort - every boat in the city went through all that every frame (太子:
  // ~4% of a frame); its wake hears it is out of sight, as for any hidden boat. The shelter's own
  // boats only: the ferries are few, and their calibration preview is shown wherever it is.
  const held = store === scene.typhoonShelterBoats ? store.get(id) : null;
  if (held?.sprite && typeof isTyphoonShelterSpriteInView === 'function') {
    const p = isoToScreen(point.c, point.r);
    const probe = { x: p.x + scene.offsetX, y: p.y + scene.offsetY };
    if (!isTyphoonShelterSpriteInView(scene, probe)) {
      if (held.sprite.visible) held.sprite.setVisible(false);
      if (typeof trackVesselWake === 'function') {
        const axis = point.dir === 'n' || point.dir === 's' ? 'r' : point.dir === 'e' || point.dir === 'w' ? 'c' : null;
        trackVesselWake(scene, held, point.c, point.r, (held.bobLengthM || 8) / METRES_PER_TILE, false, axis);
      }
      return;
    }
  }
  const screenFacing = getTyphoonShelterScreenFacing(point.dir, rotation);
  const choice = pickTyphoonShelterTexture(objectId, screenFacing, { facings });
  if (!choice) {
    // its art was switched off in calibration: gone at once, replaced at the next daily update
    store.get(id)?.sprite?.setVisible(false);
    return;
  }
  let rec0 = store.get(id);
  if (rec0 && rec0.bobSeed === undefined && typeof getTyphoonShelterRecordSeed === 'function') rec0.bobSeed = getTyphoonShelterRecordSeed(id);
  // 漁火 at night: the twinkling night frames (typhoon-shelter-sprites.js)
  const drawn = typeof getTyphoonShelterLitChoice === 'function' ? getTyphoonShelterLitChoice(scene, choice, rec0?.bobSeed || 0) : choice;
  const key = resolveTyphoonShelterTextureKey(scene, drawn);
  if (!scene.textures.exists(key)) {
    // a large one (the superyacht) only as she turns to show it
    const oneView = typeof TYPHOON_SHELTER_ONE_VIEW_AT_A_TIME !== 'undefined' && TYPHOON_SHELTER_ONE_VIEW_AT_A_TIME.has(objectId);
    const asked = oneView ? drawn.texture : objectId;
    if (!typhoonShelterBoatTexturesRequested.has(asked)) {
      typhoonShelterBoatTexturesRequested.add(asked);
      loadTyphoonShelterTextures(scene, oneView ? [drawn.texture] : getTyphoonShelterObjectTextures(objectId, facings).map((t) => t.texture));
    }
    return;
  }
  let rec = store.get(id);
  if (!rec) {
    rec = { sprite: scene.add.image(0, 0, key), key: null };
    // under the world mask, as the shelter's works are (see maskTyphoonShelterSprite)
    if (typeof maskTyphoonShelterSprite === 'function') maskTyphoonShelterSprite(scene, rec.sprite);
    store.set(id, rec);
  }
  const sprite = rec.sprite;
  // the fit is re-read when the texture, its warp or the calibration changes
  const stamp = `${key}|${scene.textures.get(key).typhoonShelterWarp?.version || 0}|${getTyphoonShelterPlacementRevision()}`;
  if (rec.key !== stamp) {
    sprite.setTexture(key);
    rec.key = stamp;
    const texture = typeof getTyphoonShelterTextureSize === 'function'
      ? getTyphoonShelterTextureSize(scene, key) : scene.textures.get(key).getSourceImage();
    const ground = getTyphoonShelterSpriteGround(scene, drawn, key);
    const size = getTyphoonShelterObjectSize(objectId);
    const art = ground && measureTyphoonShelterArt(ground, size, ground.top);
    if (art) {
      const a = ground.front[0] - ground.left[0];
      const b = ground.right[0] - ground.front[0];
      sprite.setOrigin((ground.front[0] + (b - a) / 2) / texture.width, (ground.front[1] - (a + b) / 4) / texture.height);
      sprite.setScale(art.scale);
    }
  }
  const p = isoToScreen(point.c, point.r);
  const x = p.x + scene.offsetX;
  const y = p.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET - TILE_HEIGHT / 2;
  // riding the swell (typhoon-shelter-sprites.js): heave and a little roll
  if (rec.bobSeed === undefined) {
    rec.bobSeed = typeof getTyphoonShelterRecordSeed === 'function' ? getTyphoonShelterRecordSeed(id) : 0;
    rec.bobLengthM = (typeof getTyphoonShelterObjectMetres === 'function' && getTyphoonShelterObjectMetres(objectId)?.alongM) || 8;
  }
  const bob = typeof getTyphoonShelterBob === 'function'
    ? getTyphoonShelterBob(scene.time?.now || 0, point.r, point.c, rec.bobSeed, rec.bobLengthM) : { dy: 0, roll: 0 };
  sprite.setPosition(x, y + bob.dy);
  sprite.setRotation(bob.roll);
  // off screen it is not drawn: a boat's texture between the buildings splits the sprite batch
  sprite.setVisible(typeof isTyphoonShelterSpriteInView !== 'function' || isTyphoonShelterSpriteInView(scene, sprite));
  // 船尾浪花 while it is under way (water-effects.js)
  if (typeof trackVesselWake === 'function') {
    // along the axis its art was picked for (point.dir), whichever way it actually moves on it
    const axis = point.dir === 'n' || point.dir === 's' ? 'r' : point.dir === 'e' || point.dir === 'w' ? 'c' : null;
    trackVesselWake(scene, rec, point.c, point.r, (rec.bobLengthM || 8) / METRES_PER_TILE, sprite.visible, axis);
  }
  // darkened after dark like the other unlit props (re-read as it moves: the remote dim is per tile)
  if (drawn.night) sprite.clearTint();  // the 漁火 art carries its own night
  else if (sprite.visible && typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
  sprite.setDepth(getBuildingSortDepth(p.y, 1, 1, 0));
  // under a railway viaduct over the sea: below its deck, as the traffic under one (metro-surface.js)
  const deck = typeof metroRailDeckDepthOver === 'function' ? metroRailDeckDepthOver(scene, x, y) : null;
  if (deck != null && sprite.depth > deck - 0.2) sprite.setDepth(deck - 0.2);
  // under a high road bridge's deck, and its near towers and piers (road-flyovers.js)
  tuckTyphoonShelterBoatUnderBridge(scene, rec, point);
}

// Worked out again only as it moves, twice a second at most while it lies: few boats are ever near a bridge.
function tuckTyphoonShelterBoatUnderBridge(scene, rec, point) {
  if (!rec.sprite.visible || !scene.bridgeSprites?.size || typeof highBridgeDepthOverHull !== 'function') return;
  const key = `${Math.round(point.r * 8)}|${Math.round(point.c * 8)}|${point.dir}|${typeof mapRotation === 'number' ? mapRotation : 0}|${Math.floor((scene.time?.now || 0) / 500)}`;
  if (rec.bridgeKey !== key) {
    rec.bridgeKey = key;
    rec.bridgeDepth = highBridgeDepthOverHull(scene, point.r, point.c, point.dir, (rec.bobLengthM || 8) / METRES_PER_TILE);
  }
  if (rec.bridgeDepth != null && rec.sprite.depth > rec.bridgeDepth - 0.03) rec.sprite.setDepth(rec.bridgeDepth - 0.03);
}

function clearTyphoonShelterBoats(scene) {
  scene?.typhoonShelterBoats?.forEach((rec) => rec.sprite?.destroy());
  scene?.typhoonShelterBoats?.clear();
  typhoonShelterFleetCache.clear();
  typhoonShelterScheduleCache.clear();
}

const typhoonShelterFleetApi = {
  TYPHOON_SHELTER_FLEET,
  computeTyphoonShelterBerths,
  planTyphoonShelterRoutes,
  typhoonShelterRouteFor,
  typhoonShelterRouteLength,
  typhoonShelterPointAlong,
  typhoonShelterModelFits,
  createTyphoonShelterFleet,
  reconcileTyphoonShelterFleet,
  typhoonShelterBoatTimes,
  typhoonShelterBoatTrip,
  typhoonShelterNightLandings,
  TYPHOON_SHELTER_TENDERS,
  getTyphoonShelterTenderSpots,
  typhoonShelterTenderField,
  typhoonShelterTenderPath,
  planTyphoonShelterTenderRuns,
  typhoonShelterTenderPoint,
  getTyphoonShelterTripDay,
  getTyphoonShelterBoatTrip,
  isTyphoonShelterMoratoriumDay,
  typhoonShelterFleetSchedule,
  typhoonShelterBoatState,
  isTyphoonShelterFishingModel,
  isTyphoonShelterLeisureModel,
  TYPHOON_SHELTER_USES,
  getTyphoonShelterLeisureShare,
  isTyphoonShelterSailingModel,
  isTyphoonShelterWorkingModel,
  getTyphoonShelterBoatSpeed,
  getTyphoonShelterBoatRoute,
  normalizeTyphoonShelterFleet,
  isTyphoonShelterFishingWeatherBad,
  updateTyphoonShelterFleets,
  getTyphoonShelterFleetGeometry,
  summarizeTyphoonShelterFleet,
  updateTyphoonShelterBoats,
  clearTyphoonShelterBoats,
  drawTyphoonShelterBoat,
  syncTyphoonShelterBridgeOpenings,
  markTyphoonShelterBridgeOpeningsStale,
};

if (typeof module !== 'undefined' && module.exports) module.exports = typhoonShelterFleetApi;
if (typeof globalThis !== 'undefined') Object.assign(globalThis, typhoonShelterFleetApi);
