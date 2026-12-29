// 觀光紅帆船「香城號」: the city's one sightseeing junk. She lives in the first working typhoon shelter with room
// for her, in a berth of her own (TYPHOON_SHELTER_FLEET.models `tour`; the shelter's fishing boats and yachts are
// counted without her), and by day takes visitors for a slow sail along the shore: out past the entrance after
// breakfast, at anchor at the far end of her cruise, home by lamplight.
//
// Like the other boats (typhoon-shelter-fleet.js) she is worked out from the clock, so a save holds only her berth.
// Her cruise is planned once a day, before she sails, over the sea as it is that day.

const TYPHOON_SHELTER_TOUR = Object.freeze({
  objectId: 'redJunk',
  minBerths: 4,            // a shelter this size or larger keeps her
  cruiseTiles: 78,         // how far she goes beyond the entrance, at most
  minCruiseTiles: 8,       // less open sea than this and she stays in
  edgeTiles: 4,            // clear of the map's edge
  shoreTiles: Object.freeze([3, 8]),   // the distance off the shore she likes: near enough to look at the city
  turnCost: 5,             // she holds a course: a turn costs as much as this many tiles
});

const tsTourCanSail = typeof canSailBetweenTiles === 'function' ? canSailBetweenTiles
  : (typeof require === 'function' ? require('./sea-passage.js').canSailBetweenTiles : () => true);

/**
 * Her cruise from `start` (the sea tile outside the entrance): the tiles she passes, [[r, c], ...], along the shore
 * with few turns, to the furthest place within `maxTiles`. Empty when there is no sea to sail.
 * @param {(r, c) => boolean} isSea open sea a boat may cross
 * `span` (sea-passage.js): the high bridges she may pass under
 */
function planTyphoonShelterCruise(start, isSea, { width, height, maxTiles = TYPHOON_SHELTER_TOUR.cruiseTiles, span = null } = {}) {
  const T = TYPHOON_SHELTER_TOUR;
  if (!start || !(width > 0) || !(height > 0) || !isSea(start[0], start[1])) return [];
  // only the water within reach is looked at
  const r0 = Math.max(0, start[0] - maxTiles - 1); const r1 = Math.min(height - 1, start[0] + maxTiles + 1);
  const c0 = Math.max(0, start[1] - maxTiles - 1); const c1 = Math.min(width - 1, start[1] + maxTiles + 1);
  const W = c1 - c0 + 1; const H = r1 - r0 + 1; const N = W * H;
  const steps = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const shore = new Int16Array(N).fill(-1);                 // tiles from the nearest thing that is not open sea
  const queue = [];
  for (let i = 0; i < N; i++) if (!isSea(r0 + Math.floor(i / W), c0 + (i % W))) { shore[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]; const r = Math.floor(i / W); const c = i % W;
    for (const [dr, dc] of steps) {
      const nr = r + dr; const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= H || nc >= W || shore[nr * W + nc] >= 0) continue;
      shore[nr * W + nc] = shore[i] + 1; queue.push(nr * W + nc);
    }
  }
  const [near, far] = T.shoreTiles;
  const costOf = (i) => {
    const d = shore[i] < 0 ? Infinity : shore[i];
    const r = r0 + Math.floor(i / W); const c = c0 + (i % W);
    const edge = Math.min(r, c, height - 1 - r, width - 1 - c) < T.edgeTiles ? 6 : 0;
    return edge + (d < 2 ? 5 : d < near ? 3 : d <= far ? 1 : 2);
  };
  // cheapest way to every tile and heading, the costs being small whole numbers: one list per cost
  const best = new Int32Array(N * 4).fill(-1); const from = new Int32Array(N * 4).fill(-1); const len = new Int16Array(N * 4);
  const buckets = [];
  const push = (cost, s) => { (buckets[cost] || (buckets[cost] = [])).push(s); };
  const s0 = (start[0] - r0) * W + (start[1] - c0);
  for (let d = 0; d < 4; d++) { best[s0 * 4 + d] = 0; push(0, s0 * 4 + d); }
  let end = -1; let endScore = -Infinity;
  for (let cost = 0; cost < buckets.length; cost++) {
    const list = buckets[cost];
    if (!list) continue;
    for (let q = 0; q < list.length; q++) {
      const s = list[q];
      if (best[s] !== cost) continue;
      const i = s >> 2; const d = s & 3; const r = Math.floor(i / W); const c = i % W;
      // far away, but not by a poor way: the anchorage is where the most is had for the cost
      if (shore[i] < 0 || shore[i] >= 2) {
        const score = len[s] - 0.25 * (cost - len[s]);
        if (score > endScore) { endScore = score; end = s; }
      }
      if (len[s] >= maxTiles) continue;
      for (let nd = 0; nd < 4; nd++) {
        if (((nd + 2) & 3) === d && i !== s0) continue;      // never straight back
        const nr = r + steps[nd][0]; const nc = c + steps[nd][1];
        if (nr < 0 || nc < 0 || nr >= H || nc >= W) continue;
        const ni = nr * W + nc;
        if (shore[ni] === 0 || !tsTourCanSail(span, r0 + r, c0 + c, r0 + nr, c0 + nc)) continue;
        const n = ni * 4 + nd; const next = cost + costOf(ni) + (nd === d ? 0 : T.turnCost);
        if (best[n] >= 0 && best[n] <= next) continue;
        best[n] = next; from[n] = s; len[n] = len[s] + 1; push(next, n);
      }
    }
  }
  const path = [];
  for (let s = end; s >= 0; s = from[s]) path.unshift([r0 + Math.floor((s >> 2) / W), c0 + ((s >> 2) % W)]);
  return path.length > T.minCruiseTiles ? path : [];
}

/** Her whole way for a day: from her berth along the lanes, out through the entrance and along the shore, or null. */
function typhoonShelterTourRoute(geometry, slotKey, { width, height } = {}) {
  const out = geometry?.routeBySlot?.get(slotKey);
  if (!out || !geometry.isSea) return null;
  const at = out.route.findIndex(([r, c], i) => i > 0 && geometry.isSea(r, c) && !geometry.basin.has(`${r}:${c}`));
  if (at < 0) return null;
  const cruise = planTyphoonShelterCruise(out.route[at], geometry.isSea, { width, height, span: geometry.span });
  if (!cruise.length) return null;
  const route = out.route.slice(0, at).concat(cruise);
  return { route, length: typhoonShelterRouteLength(route) };
}

function isTyphoonShelterTourModel(objectId) {
  return objectId === TYPHOON_SHELTER_TOUR.objectId;
}

/** Which shelter keeps her: the one she is in while it works, else the first working one large enough. */
function pickTyphoonShelterTourHome(shelters, summaries) {
  const works = (p) => !!p.works?.approved && !!summaries.get(p.id)?.operational;
  const has = (p) => (p.fleet?.boats || []).some((b) => isTyphoonShelterTourModel(b.model));
  return (shelters.find((p) => works(p) && has(p))
    || shelters.find((p) => works(p) && (summaries.get(p.id).berths?.daily || 0) >= TYPHOON_SHELTER_TOUR.minBerths))?.id ?? null;
}

const typhoonShelterTourApi = {
  TYPHOON_SHELTER_TOUR, planTyphoonShelterCruise, typhoonShelterTourRoute, isTyphoonShelterTourModel, pickTyphoonShelterTourHome,
};
if (typeof module !== 'undefined' && module.exports) module.exports = typhoonShelterTourApi;
if (typeof globalThis !== 'undefined') Object.assign(globalThis, typhoonShelterTourApi);
