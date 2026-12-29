// 超級遊艇「雲海 SEA OF CLOUDS」: a 60 m yacht that calls at the city every month or two (Norton 2026-12-29: 佢可以停避風塘，
// 如果遊艇容許). She sails in from the map's edge, lies at anchor in open water - or in a typhoon shelter whose 用途 takes
// yachts, where two berths end to end are to be had - through a night or two with her lights on, and sails again. Scenery
// alone: nobody builds her, and she neither costs nor earns.
//
// She is worked out from the clock like the shelters' boats: a save holds her visit (city.typhoonShelters.superyacht) - when
// she came, her way in and when she leaves. Her way is planned once, as she comes; her pictures (1024 px, one a heading) are
// loaded one at a time as they are wanted and let go when she has gone.
//
// Now and then it is an old tanker instead, 「香城之光 LIGHT OF HEUNG SHING」 (visit.ship 'tanker'): 170.7 m at her true size,
// eight and a half tiles, so only ever at anchor out at sea, with that much more room, and never under a bridge.

const VISITING_YACHT = Object.freeze({
  objectId: 'superYacht1',
  speedTilesPerMinute: 0.35,
  arriveFrom: 12 * 60, arriveUntil: 17 * 60,     // she comes in of an afternoon
  leaveFrom: 9 * 60, leaveSpan: 3 * 60,          // and is off in the forenoon, the next day or the one after
  secondNight: 0.35,
  gapDays: Object.freeze([0.6, 1.4]),            // sky-days (a calendar month each: game-clock.js) from one visit to the next
  roomTiles: 5,                                  // her anchorage: this far off everything
  farTiles: 11,                                  // and no further off the city than need be
  laneTiles: 2,                                  // clear of the ferries', liners', container ships' and shelters' ways
  edgeTiles: 7,
  minAnchorages: 12,                             // a sea with fewer such places is too small for her
  offMapTiles: 3,
  wayRoomTiles: 3,                               // how far off the shore she keeps on her way, where she can
  leisureShare: 0.4,                             // a shelter given over this far to yachts takes her (TYPHOON_SHELTER_USES)
  shelterShare: 0.6,                             // where one can, how often she goes there
});
// The tanker: what differs. She needs half her own length and a berth's room besides, whichever way she lies.
const VISITING_TANKER = Object.freeze({
  ...VISITING_YACHT, objectId: 'oilTanker1', roomTiles: 7, farTiles: 15, laneTiles: 6, edgeTiles: 9, offMapTiles: 6, wayRoomTiles: 6,
  callShare: 0.5,                                // how many of the calls are hers
});
const VISITING_YACHT_DAY = 24 * 60;

const visitingShipOf = (visit) => (visit?.ship === 'tanker' ? VISITING_TANKER : VISITING_YACHT);

const vyKey = (r, c) => `${r}:${c}`;
const vyParse = (k) => k.split(':').map(Number);
const vyPassage = typeof planSeaPassage === 'function' ? { planSeaPassage, measureSeaRoom, canSailBetweenTiles }
  : (typeof require === 'function' ? require('./sea-passage.js') : {});

function vyHash(...parts) {
  let h = 0x811c9dc5;
  for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function vyRouteLength(route) {
  let sum = 0;
  for (let i = 1; i < route.length; i++) sum += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  return sum;
}

// The points of a route where it turns: what a save keeps of it.
function simplifyVisitingYachtRoute(route) {
  return route.filter((p, i) => {
    if (i === 0 || i === route.length - 1) return true;
    const a = route[i - 1]; const b = route[i + 1];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-9;
  });
}

/**
 * Where she could anchor: [[r, c], ...], the open water `roomTiles` off everything, clear of the ships' ways and the map's
 * edge - the places not too far off the shore where there are any. Empty when the sea is too small.
 * @param {(r, c) => boolean} isSea  @param {Set<string>} lanes tiles the other ships pass
 */
function findVisitingYachtAnchorages(isSea, lanes, { width, height, room = null, ship = VISITING_YACHT }) {
  const Y = ship;
  const off = room || vyPassage.measureSeaRoom(isSea, width, height);
  const busy = new Set();
  lanes.forEach((k) => {
    const [r, c] = vyParse(k);
    for (let dr = -Y.laneTiles; dr <= Y.laneTiles; dr++) for (let dc = -Y.laneTiles; dc <= Y.laneTiles; dc++) busy.add(vyKey(r + dr, c + dc));
  });
  const found = [];
  for (let r = Y.edgeTiles; r < height - Y.edgeTiles; r++) {
    for (let c = Y.edgeTiles; c < width - Y.edgeTiles; c++) {
      const d = off[r * width + c];
      if ((d >= 0 && d < Y.roomTiles) || busy.has(vyKey(r, c))) continue;
      found.push([r, c, d < 0 ? Infinity : d]);
    }
  }
  if (found.length < Y.minAnchorages) return [];
  const near = found.filter((p) => p[2] <= Y.farTiles);
  return (near.length ? near : found).map(([r, c]) => [r, c]);
}

/**
 * A berth for her in a shelter: two big-boat berths end to end in one line, with a way out: { slots: [key, key], centre,
 * access, axis }, the one with the fewest boats to move, or null.
 */
function findVisitingYachtBerth(slots, occupied = new Set(), hasRoute = () => true) {
  const big = slots.filter((s) => s.size >= 2 && s.tiles.length === 2 && hasRoute(s));
  const byTile = new Map(big.flatMap((s) => s.tiles.map((t) => [t, s])));
  let best = null;
  big.forEach((s) => {
    const tiles = s.tiles.map(vyParse).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const step = s.axis === 's' || s.axis === 'n' ? [1, 0] : [0, 1];
    const next = byTile.get(vyKey(tiles[1][0] + step[0], tiles[1][1] + step[1]));
    if (!next || next === s || next.axis !== s.axis) return;
    const all = tiles.concat(next.tiles.map(vyParse).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
    if (all[3][0] - all[0][0] !== 3 * step[0] || all[3][1] - all[0][1] !== 3 * step[1]) return;
    const boats = occupied.has(s.key) + occupied.has(next.key);
    if (best && best.boats <= boats) return;
    best = {
      boats, slots: [s.key, next.key], axis: s.axis, tiles: all.map(([r, c]) => vyKey(r, c)),
      centre: [(all[0][0] + all[3][0]) / 2, (all[0][1] + all[3][1]) / 2],
      access: [...new Set([...(s.access || []), ...(next.access || [])])],
    };
  });
  return best;
}

/** Her visit from the anchorage back: `way` runs from it to the map's edge. */
function createVisitingYachtVisit(way, { width, height, start, seed = 0, place = {} }) {
  const Y = visitingShipOf(place);
  const [er, ec] = way[way.length - 1];
  const [dr, dc] = er === 0 ? [-1, 0] : er === height - 1 ? [1, 0] : ec === 0 ? [0, -1] : [0, 1];
  const route = simplifyVisitingYachtRoute(way.concat([[er + dr * Y.offMapTiles, ec + dc * Y.offMapTiles]])).reverse();
  const nights = vyHash(seed, 'nights', start) < Y.secondNight ? 2 : 1;
  const leaveAt = Math.round((Math.floor(start / VISITING_YACHT_DAY) + nights) * VISITING_YACHT_DAY + Y.leaveFrom + vyHash(seed, 'leave', start) * Y.leaveSpan);
  return { start: Math.round(start), leaveAt, route, ...place };
}

/** Where she is at `env`: { mode: 'in' | 'anchored' | 'out' | 'gone', distance } - tiles along her way from the edge. */
function visitingYachtState(visit, env) {
  const speed = VISITING_YACHT.speedTilesPerMinute;
  const length = vyRouteLength(visit.route);
  // (sent away before she was in: she turns where she is)
  const reached = Math.max(0, Math.min(length, (visit.leaveAt - visit.start) * speed));
  if (env >= visit.leaveAt) {
    const distance = reached - (env - visit.leaveAt) * speed;
    return distance > 0 ? { mode: 'out', distance } : { mode: 'gone', distance: 0 };
  }
  const distance = Math.max(0, (env - visit.start) * speed);
  return distance < length ? { mode: 'in', distance } : { mode: 'anchored', distance: length };
}

/** { r, c, dir } at `distance` along her way in; `dir` the way her bow points. */
function visitingYachtPoint(visit, state) {
  let left = state.distance;
  const { route } = visit;
  for (let i = 1; i < route.length; i++) {
    const [r0, c0] = route[i - 1]; const [r1, c1] = route[i];
    const len = Math.hypot(r1 - r0, c1 - c0);
    if (left <= len || i === route.length - 1) {
      const k = len ? Math.min(1, left / len) : 0;
      let dir = Math.abs(r1 - r0) >= Math.abs(c1 - c0) ? (r1 > r0 ? 's' : 'n') : (c1 > c0 ? 'e' : 'w');
      // lying in a berth she lies along it, whichever way she came to it
      if (state.mode === 'anchored' && visit.dir) dir = visit.dir;
      else if (state.mode === 'out') dir = { n: 's', s: 'n', e: 'w', w: 'e' }[dir];
      return { r: r0 + (r1 - r0) * k, c: c0 + (c1 - c0) * k, dir };
    }
    left -= len;
  }
  return { r: route[0][0], c: route[0][1], dir: 's' };
}

function normalizeVisitingYacht(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const point = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  const v = raw.visit;
  const visit = v && Number.isFinite(v.start) && Number.isFinite(v.leaveAt) && Array.isArray(v.route) && v.route.length > 1 && v.route.length <= 200 && v.route.every(point)
    ? {
      start: v.start, leaveAt: v.leaveAt, route: v.route.map(([r, c]) => [r, c]), ...(v.ship === 'tanker' ? { ship: 'tanker' } : {}),
      ...(['n', 'e', 's', 'w'].includes(v.dir) ? { dir: v.dir } : {}),
      ...(typeof v.shelterId === 'string' && Array.isArray(v.slots) && v.slots.length === 2
        ? { shelterId: v.shelterId.slice(0, 16), slots: v.slots.map((s) => String(s).slice(0, 16)) } : {}),
    } : null;
  if (!visit && !Number.isFinite(raw.next)) return null;
  return { ...(Number.isFinite(raw.next) ? { next: raw.next } : {}), ...(visit ? { visit } : {}) };
}

// ---------------------------------------------------------------------------
// the game
// ---------------------------------------------------------------------------

function getVisitingYacht() {
  return (typeof city !== 'undefined' && city.typhoonShelters?.superyacht) || null;
}

// A berth kept for her while she is here (typhoon-shelter-fleet.js, typhoon-shelter-storm.js).
function isVisitingYachtBerth(shelterId, slotKey) {
  const visit = getVisitingYacht()?.visit;
  return !!visit && visit.shelterId === shelterId && visit.slots.includes(slotKey);
}

// The tiles the city's other ships pass: ferries, liners, container ships, and the shelters' boats on their way out.
function getVisitingYachtBusyWater(scene, geometries) {
  const lanes = new Set();
  const along = (points) => {
    for (let i = 1; i < (points?.length || 0); i++) {
      const [a, b] = [points[i - 1], points[i]].map((p) => (Array.isArray(p) ? p : [p.row ?? p.r, p.col ?? p.c]));
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      if (!Number.isFinite(n)) continue;
      for (let k = 0; k <= n; k++) lanes.add(vyKey(Math.round(a[0] + ((b[0] - a[0]) * k) / n), Math.round(a[1] + ((b[1] - a[1]) * k) / n)));
    }
  };
  if (typeof getFerryState === 'function') getFerryState().routes.forEach((r) => along(getFerryRouteLegs(r)?.out?.points));
  if (typeof getCruiseState === 'function') getCruiseState().terminals.forEach((terminal) => along(getCruiseShipLegs(terminal)?.points));
  if (typeof getVesselVisualState === 'function') getVesselVisualState(scene)?.portStates?.forEach((port) => along(port.route?.points));
  geometries.forEach((g) => g.routes.seaRuns.forEach(along));
  return lanes;
}

// A new visit from now, or null: the yacht's, to a berth in a shelter that takes yachts or an anchorage at sea; or the
// tanker's, to an anchorage. Where the one finds no place the other may.
function planVisitingYachtVisit(scene, env) {
  const tanker = vyHash(Math.round(env), 'ship') < VISITING_TANKER.callShare;
  return planVisitingShipVisit(scene, env, tanker ? VISITING_TANKER : VISITING_YACHT) || planVisitingShipVisit(scene, env, tanker ? VISITING_YACHT : VISITING_TANKER);
}

function planVisitingShipVisit(scene, env, ship) {
  const yacht = ship === VISITING_YACHT;
  const state = getTyphoonShelterState();
  const analyses = getTyphoonShelterAnalyses();
  const width = MAP_WIDTH; const height = MAP_HEIGHT;
  const seed = Math.round(env);
  const built = state.shelters.filter((p) => p.works?.approved && analyses.get(p.id));
  const geometryOf = new Map(built.map((p) => [p.id, getTyphoonShelterFleetGeometry(p, analyses.get(p.id))]));
  const taken = typeof getFerryShelterTiles === 'function' ? getFerryShelterTiles() : new Set();
  // (asked of the same tiles many times over: each is looked at once)
  const once = (f) => {
    const known = new Array(width * height);
    return (r, c) => {
      if (r < 0 || c < 0 || r >= height || c >= width) return f(r, c);
      const at = r * width + c;
      return known[at] === undefined ? (known[at] = f(r, c)) : known[at];
    };
  };
  const span = once((r, c) => typhoonShelterSpanAt(r, c));
  const open = once((r, c) => typhoonShelterBaseKind(r, c) === 'water' && !taken.has(vyKey(r, c)) && !(typeof getFerryPierAt === 'function' && getFerryPierAt(r, c)));

  const berths = (yacht ? built : []).filter((p) => p.status === 'operational' && (TYPHOON_SHELTER_USES[p.use] || TYPHOON_SHELTER_USES.fishing).leisure >= VISITING_YACHT.leisureShare)
    .map((plan) => {
      const geometry = geometryOf.get(plan.id);
      const occupied = new Set((plan.fleet?.boats || []).map((b) => b.slot));
      const berth = findVisitingYachtBerth(geometry.slots, occupied, (s) => geometry.routeBySlot.get(s.key));
      const out = berth && typhoonShelterRouteFor(geometry.routes, berth);
      const at = out ? out.findIndex(([r, c], i) => i > 0 && geometry.isSea(r, c) && !geometry.basin.has(vyKey(r, c))) : -1;
      if (at < 0) return null;
      const isSea = (r, c) => geometry.isSea(r, c) && !geometry.basin.has(vyKey(r, c)) && !geometry.blocked.has(vyKey(r, c));
      const sea = vyPassage.planSeaPassage({ start: out[at], isSea, span, width, height, roomTiles: 3 });
      return sea && { plan, berth, way: out.slice(0, at).concat(sea) };
    }).filter(Boolean);
  if (berths.length && vyHash(seed, 'where') < VISITING_YACHT.shelterShare) {
    const { plan, berth, way } = berths[Math.floor(vyHash(seed, 'which') * berths.length)];
    const flip = vyHash(seed, 'bow') < 0.5;
    const dir = berth.axis === 's' || berth.axis === 'n' ? (flip ? 'n' : 's') : (flip ? 'w' : 'e');
    return createVisitingYachtVisit(way, { width, height, start: env, seed, place: { shelterId: plan.id, slots: berth.slots, dir } });
  }

  // at sea: off the bridges, the piers and the quays as off the shore
  const quiet = (r, c) => open(r, c) && !span(r, c) && !(typeof isNearFerryPier === 'function' && isNearFerryPier(r, c));
  const places = findVisitingYachtAnchorages(quiet, getVisitingYachtBusyWater(scene, [...geometryOf.values()]), { width, height, ship });
  // nearest the middle of the city: the quarter of them she has the best view from
  const homes = Object.keys(typeof buildingData !== 'undefined' ? buildingData : {}).map(vyParse);
  const mean = (i) => homes.reduce((s, p) => s + p[i], 0) / homes.length;
  const [mr, mc] = homes.length ? [mean(0), mean(1)] : [height / 2, width / 2];
  places.sort((a, b) => Math.hypot(a[0] - mr, a[1] - mc) - Math.hypot(b[0] - mr, b[1] - mc));
  for (let i = 0; i < 4 && places.length; i++) {
    const place = places[Math.floor(vyHash(seed, 'place', i) * Math.ceil(places.length / 4))];
    const way = vyPassage.planSeaPassage({ start: place, isSea: yacht ? open : (r, c) => open(r, c) && !span(r, c), span, width, height, roomTiles: ship.wayRoomTiles, turnCost: yacht ? 4 : 12 });
    if (way) return createVisitingYachtVisit(way, { width, height, start: env, seed, place: yacht ? {} : { ship: 'tanker' } });
  }
  return null;
}

function setVisitingYacht(superyacht) {
  const { superyacht: _before, ...rest } = getTyphoonShelterState();
  setTyphoonShelterState({ ...rest, superyacht });
  if (typeof markTyphoonShelterBridgeOpeningsStale === 'function') markTyphoonShelterBridgeOpeningsStale();
}

// Where she lies at anchor out at sea, for the container ships to keep clear of (vessel-visuals.js getVesselSeaMap): or null.
function getVisitingYachtAnchorage() {
  const visit = getVisitingYacht()?.visit;
  if (!visit || visit.shelterId) return null;
  const [row, col] = visit.route[visit.route.length - 1].map(Math.round);
  return { row, col, rows: 1, cols: 1, margin: visit.ship === 'tanker' ? 6 : 4 };
}

// Her place is no more: her shelter pulled down or laid out anew, or the sea where she lies filled in.
function isVisitingYachtPlaceGone(visit) {
  if (visit.shelterId) {
    const plan = getTyphoonShelterState().shelters.find((p) => p.id === visit.shelterId);
    const analysis = plan && getTyphoonShelterAnalyses().get(plan.id);
    if (!plan?.works?.approved || !analysis) return true;
    const keys = new Set(getTyphoonShelterFleetGeometry(plan, analysis).slots.map((s) => s.key));
    return !visit.slots.every((k) => keys.has(k));
  }
  const [r, c] = visit.route[visit.route.length - 1];
  return typhoonShelterBaseKind(Math.round(r), Math.round(c)) !== 'water';
}

/** Once a calendar day (simulation.js runDailySystems). */
function runVisitingYachtDaily(scene) {
  if (typeof city === 'undefined' || typeof getTyphoonShelterState !== 'function' || typeof mapData === 'undefined' || !mapData?.length) return;
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) return;
  const env = getTyphoonShelterFleetClock();
  const now = getVisitingYacht();
  const day = VISITING_YACHT_DAY;
  const gap = () => { const [a, b] = VISITING_YACHT.gapDays; return Math.floor(env / day) * day + day * (a + vyHash('gap', Math.round(env)) * (b - a)); };
  const stormy = city.weather && city.weather.typhoonStage && city.weather.typhoonStage !== 'none';
  if (now?.visit) {
    const { visit } = now;
    if (visitingYachtState(visit, env).mode === 'gone' || env < visit.start - day || isVisitingYachtPlaceGone(visit)) setVisitingYacht({ next: gap() });
    // 三號風球: she is off at once
    else if (env < visit.leaveAt && /^signal([389]|10)$/.test(city.weather?.typhoonStage || '')) setVisitingYacht({ ...now, visit: { ...visit, leaveAt: Math.round(env) } });
    return;
  }
  if (!Number.isFinite(now?.next) || now.next > env + 4 * day) { setVisitingYacht({ next: gap() }); return; }
  const tod = ((env % day) + day) % day;
  if (env < now.next || stormy || tod < VISITING_YACHT.arriveFrom || tod > VISITING_YACHT.arriveUntil) return;
  const visit = planVisitingYachtVisit(scene, env);
  if (!visit) { setVisitingYacht({ next: gap() }); return; }
  setVisitingYacht({ visit });
  if (typeof forgetVesselPortRoutes === 'function') forgetVesselPortRoutes(scene);
  if (typeof showToast !== 'function') return;
  const shelter = visit.shelterId && getTyphoonShelterState().shelters.find((p) => p.id === visit.shelterId);
  const say = (key, fallback, vars) => (typeof tsT === 'function' ? tsT(key, fallback, vars) : fallback);
  if (visit.ship === 'tanker') { showToast(say('visitingTanker.sea', '舊式油輪「香城之光」到訪，將會喺海中心拋錨。'), 'info'); return; }
  showToast(shelter
    ? say('visitingYacht.shelter', `超級遊艇「雲海」到訪，將會停泊喺「${shelter.name}」。`, { name: shelter.name })
    : say('visitingYacht.sea', '超級遊艇「雲海」到訪，將會喺海中心拋錨。'), 'info');
}

/** The tiles of her way where she passes under a bridge (typhoon-shelter-fleet.js keeps its piers clear of them). */
function getVisitingYachtBridgeTiles() {
  const visit = getVisitingYacht()?.visit;
  const tiles = [];
  for (let i = 1; i < (visit?.route.length || 0); i++) {
    const [a, b] = [visit.route[i - 1], visit.route[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let k = 0; k <= n; k++) {
      const [r, c] = [Math.round(a[0] + ((b[0] - a[0]) * k) / n), Math.round(a[1] + ((b[1] - a[1]) * k) / n)];
      const at = typhoonShelterSpanAt(r, c);
      if (at && !at.tower) tiles.push(vyKey(r, c));
    }
  }
  return tiles;
}

/** Every frame, after the shelters' boats (main.js). */
function updateVisitingYacht(scene) {
  if (!scene || typeof drawTyphoonShelterBoat !== 'function') return;
  const visit = getVisitingYacht()?.visit;
  const state = visit ? visitingYachtState(visit, getTyphoonShelterFleetClock()) : null;
  // (the 天橋's piers where she passes, put back once she has gone)
  if (typeof syncTyphoonShelterBridgeOpenings === 'function') syncTyphoonShelterBridgeOpenings(scene, getTyphoonShelterState());
  if (!state || state.mode === 'gone') { clearVisitingYacht(scene); return; }
  if (!scene.visitingYachtSprites) scene.visitingYachtSprites = new Map();
  scene.typhoonShelterSeaLit = typeof isTyphoonShelterSeaLit === 'function' && isTyphoonShelterSeaLit(scene);
  // Her size and her night pictures are in the shelters' data, which a city with no shelter has not read yet.
  if (typeof loadTyphoonShelterPlacement === 'function' && !getTyphoonShelterPlacement().parts[`${visitingShipOf(visit).objectId}_a`]) { loadTyphoonShelterPlacement(); return; }
  // (the one gone and the other come between two frames: a save loaded, a clock set)
  const { objectId } = visitingShipOf(visit);
  if (scene.visitingYachtObjectId && scene.visitingYachtObjectId !== objectId) { clearVisitingYacht(scene, true); scene.visitingYachtSprites = new Map(); }
  scene.visitingYachtObjectId = objectId;
  drawTyphoonShelterBoat(scene, 'superyacht', objectId, visitingYachtPoint(visit, state),
    typeof mapRotation === 'number' ? mapRotation : 0, typeof getTyphoonShelterFacingOverrides === 'function' ? getTyphoonShelterFacingOverrides() : {}, scene.visitingYachtSprites);
}

function clearVisitingYacht(scene, atOnce = false) {
  if (scene?.visitingYachtSprites) {
    scene.visitingYachtSprites.forEach((rec) => rec.sprite?.destroy());
    scene.visitingYachtSprites = null;
    // (a picture still on its way when she goes comes in after her)
    scene.visitingYachtReleaseUntil = atOnce ? 1 : (scene.time?.now || 0) + 30000;
  }
  if (!scene?.visitingYachtReleaseUntil) return;
  if ((scene.time?.now || 0) > scene.visitingYachtReleaseUntil) scene.visitingYachtReleaseUntil = 0;
  if (typeof releaseTyphoonShelterObjectTextures === 'function') releaseTyphoonShelterObjectTextures(scene, scene.visitingYachtObjectId || VISITING_YACHT.objectId);
}

const visitingYachtApi = {
  VISITING_YACHT, VISITING_TANKER, visitingShipOf, planVisitingShipVisit, findVisitingYachtAnchorages, findVisitingYachtBerth, createVisitingYachtVisit, visitingYachtState, visitingYachtPoint,
  normalizeVisitingYacht, simplifyVisitingYachtRoute, isVisitingYachtBerth, runVisitingYachtDaily, updateVisitingYacht, clearVisitingYacht,
  getVisitingYachtBridgeTiles, getVisitingYachtAnchorage, planVisitingYachtVisit,
};
if (typeof module !== 'undefined' && module.exports) module.exports = visitingYachtApi;
if (typeof globalThis !== 'undefined') Object.assign(globalThis, visitingYachtApi);
