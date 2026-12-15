// ── 電車、輕鐵出區 ─────────────────────────────────────────────────────────────────────────────────
//
// Norton 2026-12-13 (輕鐵電車都可以出區): a player laid 輕鐵 track to the map's edge and could not carry
// the line on - the 出區口 icon there was the metro's, and the spec had kept the tram and the light rail
// in the district (docs/region-transit-design.md §2, now changed). They run off the map as the metro's
// lines on the track do (§15):
// - an edge tile whose track leaves the map is an exit, with a small icon over it in Transport Mode
//   (metro-exit-signs.js) - a dual carriageway's two halves one exit;
// - a line carried on through it ends at a stop out there (往上水（區外）), as far past the edge as
//   the leg off the map (4 tiles a km, 12 to 60), on track imagined straight on from the edge tile -
//   the road's (a reservation's too), the ground's or a viaduct's, as the edge tile is - so the round
//   trip, the calls, the fares and the cars' places come out of the tram's route finder as they are;
// - its cars fade out at the edge, run the leg out there, turn and fade back in;
// - riders come in from that district and go out to it, as the metro's 區外站 has them;
// - one off-map end a line, at its end; its district picked on the line's card.
// Each system hands this its own state and ways (registerStreetRailMode: tram-lines.js,
// light-rail-lines.js).

const STREET_RAIL_OFF_MAP = Object.freeze({
  extraTiles: 2,       // track imagined past the far stop (its tile's link, a tram's turn)
  fadeTiles: 1,        // a car fades over this much of the map before the edge
  maxCacheEntries: 32,
});
const STREET_RAIL_DIRS = Object.freeze({ n: [-1, 0], s: [1, 0], w: [0, -1], e: [0, 1] });
const STREET_RAIL_MODES = {};

function registerStreetRailMode(mode, adapter) {
  STREET_RAIL_MODES[mode] = adapter;
}

function getStreetRailMode(mode) {
  return STREET_RAIL_MODES[mode] || null;
}

function streetRailT(key, fallback, vars = {}) {
  const fill = (text) => String(text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  if (typeof t !== 'function') return fill(fallback);
  const out = t(key, vars);
  return out && out !== key ? out : fill(fallback);
}

// ── Exits (pure) ─────────────────────────────────────────────────────────────────────────────────────

// The edge tiles a system's track leaves the map by: [{ row, col, side, tiles: [{ row, col }] }] - two
// side by side that `pairOf(row, col)` says are one track (a dual carriageway's reservation: its two
// halves) are one exit, at the first. Pure but for `pairOf`.
function listStreetRailExits(tracks, width, height, pairOf = () => null) {
  if (typeof listSurfaceTrackExits !== 'function') return [];
  const out = [];
  listSurfaceTrackExits(tracks, width, height).forEach((exit) => {
    const joined = out.find((e) => e.side === exit.side && e.tiles.some((tile) => {
      const pair = pairOf(tile.row, tile.col);
      return pair && pair.row === exit.row && pair.col === exit.col;
    }));
    if (joined) joined.tiles.push({ row: exit.row, col: exit.col });
    else out.push({ ...exit, tiles: [{ row: exit.row, col: exit.col }] });
  });
  return out;
}

// A line's off-map end as saved: its exit's side and tile (and a reservation's other half), the
// district it runs to. Its queue is not kept (the stations' are not). Pure.
function normalizeStreetRailOffMap(raw) {
  if (!raw || typeof raw !== 'object' || !STREET_RAIL_DIRS[raw.side]) return null;
  const destination = String(raw.destination || '').slice(0, 40);
  const row = Math.floor(Number(raw.row)), col = Math.floor(Number(raw.col));
  if (!destination || !(row >= 0) || !(col >= 0)) return null;
  const tiles = (Array.isArray(raw.tiles) ? raw.tiles : [])
    .map((tile) => ({ row: Math.floor(Number(tile?.row)), col: Math.floor(Number(tile?.col)) }))
    .filter((tile) => tile.row >= 0 && tile.col >= 0)
    .slice(0, 2);
  return { side: raw.side, destination, row, col, ...(tiles.length > 1 ? { tiles } : {}), waitingByLine: {} };
}

function streetRailOffMapKey(offMap) {
  if (!offMap) return '';
  return `${offMap.side},${offMap.row},${offMap.col},${offMap.destination},${(offMap.tiles || []).map((t) => `${t.row}:${t.col}`).join(';')}`;
}

// The track with the leg imagined on past the edge, straight out from each of the exit's tiles for
// `legTiles` and a little more: { bits, trackElev, clamp } - `clamp` each tile out there to its edge
// tile, for the map's answers about it (the road, the carriageway, the ground). A viaduct goes on as
// a viaduct. Pure.
function streetRailOffMapTracks(tracks, offMap, legTiles, trackElev = null) {
  const [dr, dc] = STREET_RAIL_DIRS[offMap.side];
  const bit = dr ? 1 : 2;
  const bits = { ...(tracks || {}) };
  const elev = trackElev ? { ...trackElev } : null;
  const clamp = new Map();
  const tiles = offMap.tiles?.length ? offMap.tiles : [{ row: offMap.row, col: offMap.col }];
  tiles.forEach(({ row, col }) => {
    const code = trackElev?.[`${row}:${col}`];
    const deck = code && typeof railDeckLevel === 'function' && railDeckLevel(code) != null ? code : null;
    for (let k = 1; k <= legTiles + STREET_RAIL_OFF_MAP.extraTiles; k++) {
      const key = `${row + dr * k}:${col + dc * k}`;
      bits[key] = bit;
      clamp.set(key, [row, col]);
      if (elev && deck) elev[key] = deck;
    }
  });
  return { bits, trackElev: elev, clamp };
}

// `fn(row, col)` asked of the edge tile for a tile out there.
function streetRailClamped(clamp, fn) {
  return (row, col) => {
    const at = clamp.get(`${row}:${col}`);
    return at ? fn(at[0], at[1]) : fn(row, col);
  };
}

// The far stop's tile: straight on from the exit, `legTiles` past it. Pure.
function streetRailFarTile(offMap, legTiles) {
  const [dr, dc] = STREET_RAIL_DIRS[offMap.side];
  return { row: offMap.row + dr * legTiles, col: offMap.col + dc * legTiles, axis: dr ? 'ns' : 'ew' };
}

// A route's points past the map's edge: never in the road's traffic out there. Pure but for `route`.
function markStreetRailRouteOffMap(route, width, height) {
  const off = route.pts.map(([x, y]) => x < 0 || y < 0 || x > width || y > height);
  route.offMapAt = off;
  route.traffic = route.traffic.map((inTraffic, i) => Boolean(inTraffic) && !off[i]);
  return route;
}

// ── The leg and its district ────────────────────────────────────────────────────────────────────────

function getStreetRailOffMapLegTiles(offMap) {
  const destination = typeof getRegionDestination === 'function' ? getRegionDestination(offMap.side, offMap.destination) : null;
  return typeof getRegionTransitLegTiles === 'function' ? getRegionTransitLegTiles(destination?.km ?? 0) : 12;
}

function getStreetRailOffMapPlace(offMap) {
  return typeof getRegionDestinationName === 'function' ? getRegionDestinationName(offMap.destination) : offMap.destination;
}

function getStreetRailOffMapName(offMap) {
  return streetRailT('transport.offMap.stopName', '往{place}（區外）', { place: getStreetRailOffMapPlace(offMap) });
}

function getStreetRailDefaultDestination(side) {
  return typeof getRegionDestinations === 'function' ? getRegionDestinations()[side]?.[0]?.id || 'generic' : 'generic';
}

// The district a line off the map runs to (its card's list).
function setStreetRailLineOffMapDestination(mode, lineId, destination) {
  const m = getStreetRailMode(mode);
  const line = m?.state().lines.find((l) => l.id === lineId);
  if (!line?.offMap || !destination) return false;
  line.offMap.destination = String(destination).slice(0, 40);
  m.changed();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// 區外站's riders for an hour, as the metro's (metro.js accrueMetroStationsForHour): in the morning
// outsiders riding in to the jobs along the line, in the evening its residents coming home.
function getStreetRailOffMapRidersForHour(mode, line, stopPoints, hour, share) {
  if (typeof getTransportStopRidersForHour !== 'function') return 0;
  const end = line.offMap;
  let origin = 0, jobs = 0;
  stopPoints.forEach((point) => {
    const units = typeof getTransportStopCatchmentUnits === 'function' ? getTransportStopCatchmentUnits(point) : null;
    origin += units?.originUnits || 0;
    jobs += units?.destinationUnits || 0;
  });
  const shares = typeof getRegionTransitRiderShares === 'function' ? getRegionTransitRiderShares(end.destination) : { out: 0.25, in: 0.15 };
  const riderShare = typeof TRANSPORT_RIDER_SHARE === 'number' ? TRANSPORT_RIDER_SHARE : 0.18;
  const point = { id: `${mode}-offmap-${line.id}`, row: end.row, col: end.col,
    fixedUnits: { originUnits: jobs * riderShare * Math.max(0, shares.in), destinationUnits: 0, returnUnits: origin * Math.max(0, shares.out), residents: 0 } };
  return getTransportStopRidersForHour(point, hour, share);
}

// Each hour (the systems' clocks): the far ends' queues - emptied overnight with the stations'.
function accrueStreetRailOffMapEnds(mode, lines, hour, resetHour, share, pointsOf) {
  lines.forEach((line) => {
    if (!line.offMap) return;
    const end = line.offMap;
    if (!end.waitingByLine || typeof end.waitingByLine !== 'object') end.waitingByLine = {};
    if (hour === resetHour) Object.keys(end.waitingByLine).forEach((k) => { delete end.waitingByLine[k]; });
    const riders = getStreetRailOffMapRidersForHour(mode, line, pointsOf(line), hour, share);
    end.waitingByLine[line.id] = Math.min(9999, (end.waitingByLine[line.id] || 0) + riders);
  });
}

// The lines off the map, for the region flows (region-connections.js): last month's riders off and
// on at the far end, by destination, and what the cars can carry a month.
function getStreetRailOffMapSummary(mode) {
  const summary = { mode, lines: 0, riders: 0, capacity: 0, byDestination: {} };
  const m = getStreetRailMode(mode);
  if (!m || typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()) return summary;
  const state = m.state();
  state.lines.forEach((line) => {
    if (!line.offMap || line.status !== 'active') return;
    const plan = m.route(line, state);
    if (!plan?.offMap) return;
    const riders = Math.max(0, Number(line.history?.at(-1)?.offMapPassengers) || 0);
    const cycle = Math.max(1, m.cycleMinutes(plan.route));
    summary.lines += 1;
    summary.riders += riders;
    // round trips in the eighteen running hours of a sky-day (06:00 to midnight), a load each way
    summary.capacity += Math.round(m.capacity(line, state) * 2 * ((18 * 60) / cycle));
    summary.byDestination[line.offMap.destination] = (summary.byDestination[line.offMap.destination] || 0) + riders;
  });
  return summary;
}

// ── Drawing ─────────────────────────────────────────────────────────────────────────────────────────

// How much of a car shows as it nears the edge it leaves by (1 = all; 0 off the map).
function getStreetRailEdgeFade(pos) {
  if (typeof surfaceEdgeFade !== 'function' || typeof MAP_WIDTH !== 'number') return 1;
  return surfaceEdgeFade(pos, MAP_WIDTH, MAP_HEIGHT, STREET_RAIL_OFF_MAP.fadeTiles);
}

// A point brought onto the map (its edge's height and ground for a car out past it).
function clampStreetRailPoint(x, y) {
  if (typeof MAP_WIDTH !== 'number') return [x, y];
  return [Math.max(0, Math.min(MAP_WIDTH - 1e-3, x)), Math.max(0, Math.min(MAP_HEIGHT - 1e-3, y))];
}

// A car drawn (with its slices and lamps: tram-lines.js applyTramPieces, its lamps) at `fade`.
function fadeStreetRailSprite(sprite, fade) {
  const pieces = sprite.__tramPieces || [];
  const lamps = sprite.__tramLamps || [];
  if (!(fade > 0.02)) {
    sprite.setVisible(false);
    pieces.forEach((p) => p.setVisible(false));
    lamps.forEach((l) => l.setVisible(false));
    return false;
  }
  const alpha = Math.min(1, fade);
  if (sprite.alpha !== alpha) sprite.setAlpha(alpha);
  pieces.forEach((p) => { if (p.alpha !== alpha) p.setAlpha(alpha); });
  if (alpha < 1) lamps.forEach((l) => { if (l.visible) l.setAlpha(l.alpha * alpha); });
  return true;
}

// ── Carrying a line off the map ─────────────────────────────────────────────────────────────────────
//
// A mode (registerStreetRailMode) gives: state(), ids(line) (its stop ids, in order), stop(id, state),
// getDraft() / setDraft(d), reaches(stops, offMap) (its route finder: from these stops out to the far
// stop), spend(amount), costPerTile(offMap), maxLines, createLine(firstStop) (pushed, no car yet),
// buyFirst(line), changed(), announce(line), renumber(line) (optional), exits(), stamp() (the network
// as it stands), route(line, state), cycleMinutes(route), capacity(line, state), and its words.

function getStreetRailExits(mode) {
  const m = getStreetRailMode(mode);
  if (!m || typeof MAP_WIDTH !== 'number') return [];
  return m.exits();
}

// The exit a click by the map's edge means (within `reach` tiles), or null.
function getStreetRailExitNear(mode, row, col, reach = 3) {
  let best = null;
  getStreetRailExits(mode).forEach((exit) => {
    exit.tiles.forEach((tile) => {
      if (Math.max(Math.abs(tile.row - row), Math.abs(tile.col - col)) > reach) return;
      const distance = Math.hypot(tile.row - row, tile.col - col);
      if (!best || distance < best.distance) best = { ...exit, distance };
    });
  });
  return best;
}

function streetRailOffMapFor(exit) {
  return normalizeStreetRailOffMap({ side: exit.side, row: exit.row, col: exit.col, tiles: exit.tiles,
    destination: getStreetRailDefaultDestination(exit.side) });
}

// What the leg out there costs: a tile of the track as at the exit, for each tile of the leg.
function getStreetRailOffMapCost(mode, offMap) {
  const m = getStreetRailMode(mode);
  return Math.round(getStreetRailOffMapLegTiles(offMap) * (m ? m.costPerTile(offMap) : 0));
}

function streetRailExitMatches(offMap, exit) {
  if (!offMap || offMap.side !== exit.side) return false;
  const tiles = offMap.tiles?.length ? offMap.tiles : [{ row: offMap.row, col: offMap.col }];
  return tiles.some((tile) => exit.tiles.some((e) => e.row === tile.row && e.col === tile.col));
}

// What a click on an exit's icon would do: the line already off the map there ('open'); else the line
// it carries on - the one being drawn or extended ('draft'), else a finished line ('line') - from
// whichever of its ends is nearer along the track (turned round if that is its first), with the leg's
// cost; else a line already off the map elsewhere, its far end moved here ('move'); else nothing
// ('none'). (As the metro's, metro.js getMetroExitPlan.)
function getStreetRailExitPlan(mode, exit) {
  const m = getStreetRailMode(mode);
  const offMap = streetRailOffMapFor(exit);
  // (the far end's name: 往中環（區外）)
  const place = offMap ? getStreetRailOffMapName(offMap) : '';
  if (!m || !offMap) return { kind: 'none', place, cost: 0 };
  const state = m.state();
  const using = state.lines.find((l) => streetRailExitMatches(l.offMap, exit));
  if (using) return { kind: 'open', line: using, place: getStreetRailOffMapName(using.offMap) };
  const cost = getStreetRailOffMapCost(mode, offMap);
  const draft = m.getDraft();
  const draftLine = draft?.lineId ? state.lines.find((l) => l.id === draft.lineId) : null;
  const pending = draft?.firstStationId && !draftLine ? m.stop(draft.firstStationId, state) : null;
  const stopsOf = (line) => m.ids(line).map((id) => m.stop(id, state)).filter(Boolean);
  // a line's end nearer the exit along the track (the whole line running out there from it)
  const nearestEnd = (line) => {
    const stops = stopsOf(line);
    let best = null;
    [[stops, false], [stops.slice().reverse(), true]].forEach(([order, reverse]) => {
      if (!order.length || !m.reaches(order, offMap)) return;
      // (the shorter way from that end out there and back)
      const length = m.reaches([order.at(-1)], offMap)?.length ?? Infinity;
      if (!best || length < best.length) best = { reverse, length };
    });
    return best;
  };
  if (pending && m.reaches([pending], offMap)) return { kind: 'draft', line: null, station: pending, place, cost };
  if (draftLine) {
    const end = nearestEnd(draftLine);
    if (end) return { kind: draftLine.offMap ? 'move' : 'draft', line: draftLine, reverse: end.reverse, place, cost };
  }
  let best = null;
  // (not a 循環綫: it has no end to run on from)
  state.lines.filter((l) => l !== draftLine && !l.offMap && !l.circular).forEach((line) => {
    const end = nearestEnd(line);
    if (end && (!best || end.length < best.length)) best = { kind: 'line', line, reverse: end.reverse, length: end.length, place, cost };
  });
  if (best) return best;
  state.lines.filter((l) => l !== draftLine && l.offMap).forEach((line) => {
    const end = nearestEnd(line);
    if (end && (!best || end.length < best.length)) best = { kind: 'move', line, reverse: end.reverse, length: end.length, place, cost };
  });
  return best || { kind: 'none', place, cost };
}

function streetRailSay(m, key, fallback, vars = {}, kind = 'info') {
  if (typeof showToast === 'function') showToast(streetRailT(key, fallback, vars), kind);
  return kind !== 'warning';
}

// The line being drawn (or a line from the first station picked) carried on off the map through
// `exit`: the drawing ends there.
function addStreetRailOffMapEnd(mode, exit, draftLine, pending) {
  const m = getStreetRailMode(mode);
  if (!m) return false;
  const state = m.state();
  const words = m.words;
  const draft = m.getDraft();
  if (draftLine?.offMap || draft?.prepend) {
    return streetRailSay(m, 'streetRail.offMap.one', '「{line}」已經開出區外：一條綫只可以有一個區外站。', { line: draftLine?.name || '' }, 'warning');
  }
  // (a 循環綫 / 環狀綫 has no last stop to run on from)
  if (draftLine?.circular) {
    const kind = streetRailT(`transit.circular.kind.${mode}`, mode === 'tram' ? '循環綫' : '環狀綫');
    return streetRailSay(m, 'streetRail.offMap.circular', '「{line}」係{kind}，冇尾站開出區外：先喺路線卡剔走「{kind}」。', { line: draftLine.name, kind }, 'warning');
  }
  if (!draftLine && state.lines.length >= m.maxLines) {
    m.setDraft(null);
    return streetRailSay(m, words.max[0], words.max[1], {}, 'warning');
  }
  const offMap = streetRailOffMapFor(exit);
  const stops = draftLine ? m.ids(draftLine).map((id) => m.stop(id, state)).filter(Boolean) : [pending].filter(Boolean);
  if (!stops.length || !offMap) return false;
  if (!m.reaches(stops, offMap)) {
    return streetRailSay(m, words.noTrack[0], words.noTrack[1], { name: stops.at(-1).name }, 'warning');
  }
  const cost = getStreetRailOffMapCost(mode, offMap);
  if (!m.spend(cost)) {
    return streetRailSay(m, 'streetRail.offMap.funds', '公司資金唔夠起區外嗰段路軌（要 ${cost}）。', { cost: cost.toLocaleString() }, 'warning');
  }
  const line = draftLine || m.createLine(pending);
  line.offMap = offMap;
  if (m.renumber && (!draftLine || draft?.numbering)) m.renumber(line);
  m.setDraft(null);
  m.changed();
  if (!draftLine) m.buyFirst(line);
  m.announce(line);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return streetRailSay(m, 'streetRail.offMap.added', '「{line}」沿路軌開出區外：{place}（區外路軌 ${cost}）。目的地可以喺路線表改。',
    { line: line.name, place: getStreetRailOffMapName(offMap), cost: cost.toLocaleString() }, 'success');
}

// A click on an exit's icon: the line it means runs on off the map there (getStreetRailExitPlan).
function connectStreetRailLineAtExit(mode, exit) {
  const m = getStreetRailMode(mode);
  if (!m) return false;
  if (m.closed && m.closed()) return false;
  const plan = getStreetRailExitPlan(mode, exit);
  if (plan.kind === 'open') {
    const place = String(plan.place || '').replace(/\s*[（(][^）)]*[）)]\s*$/, '');
    return streetRailSay(m, 'streetRail.exit.alreadyOpen', '「{line}」已經由呢度開出區外：{place}。目的地可以喺路線表改。', { line: plan.line.name, place });
  }
  if (plan.kind === 'none') return streetRailSay(m, m.words.noLine[0], m.words.noLine[1], {}, 'warning');
  if (plan.kind === 'draft' && !plan.line) return addStreetRailOffMapEnd(mode, exit, null, plan.station);
  const line = plan.line;
  // a line off the map one way, taken off this way instead: asked first (the leg out there is given up)
  const old = plan.kind === 'move' ? line.offMap : null;
  if (old) {
    const confirm = typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm.bind(window) : () => true;
    const offMap = streetRailOffMapFor(exit);
    if (!confirm(streetRailT('metro.exit.confirmMove', '「{line}」而家開去{from}。改由呢度開出區外，去{place}？（區外路軌 ${cost}）',
      { line: line.name, from: getStreetRailOffMapPlace(old), place: getStreetRailOffMapPlace(offMap), cost: Number(plan.cost || 0).toLocaleString() }))) return false;
    delete line.offMap;
  }
  // carried on from its end nearer the exit (the line turned round if that is its first)
  const draftBefore = m.getDraft();
  const ids = m.ids(line);
  if (plan.reverse) { ids.reverse(); m.changed(); }
  m.setDraft({ lineId: line.id, ...(draftBefore?.numbering && draftBefore.lineId === line.id ? { numbering: true } : {}) });
  const done = addStreetRailOffMapEnd(mode, exit, line, null);
  if (!done) {
    // (not carried on: the line as it was)
    if (plan.reverse) ids.reverse();
    if (old) line.offMap = old;
    m.changed();
    m.setDraft(plan.kind === 'draft' ? draftBefore : null);
  }
  return done;
}

// The exits' icons (metro-exit-signs.js): each exit with what a click would do there - looked at
// again only when the track, the lines, the line being drawn, the districts or the language change
// (four times a second, each a route found for every line to every exit, was too much for a phone).
const streetRailExitSiteCache = new Map();
function listStreetRailExitSignSites(mode) {
  const m = getStreetRailMode(mode);
  if (!m || !m.available()) return [];
  const state = m.state();
  const key = [
    m.stamp(), JSON.stringify(m.getDraft() || null),
    state.lines.map((l) => `${l.id}:${m.ids(l).join(',')}:${streetRailOffMapKey(l.offMap)}:${l.name}:${l.color}:${l.circular ? 'c' : ''}`).join('|'),
    typeof city !== 'undefined' ? JSON.stringify(city.regionDestinations || null) : '',
    typeof currentLanguage !== 'undefined' ? currentLanguage : '',
  ].join('#');
  const cached = streetRailExitSiteCache.get(mode);
  if (cached?.key === key) return cached.sites;
  const sites = buildStreetRailExitSignSites(mode, m);
  streetRailExitSiteCache.set(mode, { key, sites });
  return sites;
}

function buildStreetRailExitSignSites(mode, m) {
  return getStreetRailExits(mode).map((exit) => {
    const plan = getStreetRailExitPlan(mode, exit);
    const place = String(plan.place || '').replace(/\s*[（(][^）)]*[）)]\s*$/, '');
    const vars = { line: plan.line?.name || '', place, cost: Number(plan.cost || 0).toLocaleString() };
    const title = {
      open: () => streetRailT('metro.exit.titleOpen', '「{line}」由呢度開出區外：{place}', vars),
      draft: () => streetRailT('metro.exit.titleDraft', '撳一下：畫緊嘅綫開出區外，{place}（區外路軌 ${cost}）', vars),
      line: () => streetRailT('metro.exit.titleLine', '撳一下：「{line}」開出區外，{place}（區外路軌 ${cost}）', vars),
      move: () => streetRailT('metro.exit.titleMove', '撳一下：「{line}」改由呢度開出區外，{place}（區外路軌 ${cost}）', vars),
      none: () => streetRailT(m.words.titleNone[0], m.words.titleNone[1], vars),
    }[plan.kind]();
    return {
      key: `${mode}:${exit.row}:${exit.col}:${exit.side}`, mode, exit, kind: plan.kind, title, label: place,
      color: plan.kind === 'open' ? plan.line.color : '',
    };
  });
}

// ── The line's card ─────────────────────────────────────────────────────────────────────────────────

// The far end's row (its queue) and the district it runs to, picked from those off that side.
function renderStreetRailOffMapPicker(mode, line, escape) {
  if (!line.offMap || typeof getRegionDestinations !== 'function') return '';
  const options = (getRegionDestinations()[line.offMap.side] || []).map((destination) => `
    <option value="${escape(destination.id)}" ${destination.id === line.offMap.destination ? 'selected' : ''}>${escape(getRegionDestinationName(destination.id))}${destination.km > 0 ? ` · ${destination.km} km` : ''}</option>`).join('');
  return `
      <div class="transport-offmap-picker">
        <label>${escape(streetRailT('transport.offMap.destination', '目的地'))} <select data-street-rail-offmap="${escape(mode)}" data-line-id="${escape(line.id)}">${options}</select></label>
        <small>${escape(streetRailT('transport.offMap.leg', '區外一程：每程 {tiles} 格', { tiles: getStreetRailOffMapLegTiles(line.offMap) }))}</small>
      </div>`;
}

// The routes window's change events for the tram and the light rail (a line's district off the map).
function handleStreetRailUiChange(event) {
  const select = event.target?.closest?.('[data-street-rail-offmap]');
  if (!select) return false;
  return setStreetRailLineOffMapDestination(select.dataset.streetRailOffmap, select.dataset.lineId, select.value);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STREET_RAIL_OFF_MAP, listStreetRailExits, normalizeStreetRailOffMap, streetRailOffMapTracks, streetRailClamped,
    streetRailFarTile, markStreetRailRouteOffMap, streetRailOffMapKey,
  };
}
