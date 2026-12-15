// 輕鐵 phase 2 (docs/light-rail-design.md §3-§4): stations, lines and cars on the light rail's track
// (light-rail.js). A line is drawn station after station, as the tram's; its round trip is found on the
// light rail's whole network - street track, its own track, viaducts and ramps - by the tram's route
// finder (tram-lines.js buildTramLineRoute) on the light rail's geometry (buildLightRailGeometry), each
// point given its height and whether it runs in the road's traffic. A car runs at the traffic's pace
// on the road (queueing with it, as a tram), faster on its own track; two cars may run coupled back to
// back. Stations are Norton's 豐年路 render (light-rail-station-art.js).

const LIGHT_RAIL_SERVICE = Object.freeze({
  stationCost: 2000,
  carPrice: 400,               // an LRV (a second coupled to it: the same again)
  carCapacity: 200,
  carMonthlyUpkeep: 3,
  maxStationsPerLine: 20,
  maxLines: 8,
  maxSetsPerLine: 12,
  // on its own track and the viaducts half as fast again as on the road (stepTram's own pace there)
  reservedSpeed: 1.5,
  // end to end behind the set ahead: on the road as a tram keeps; on its own track further
  streetGapTiles: 0.25,
  reservedGapTiles: 0.6,
  dwellTiles: 2.6,
  // riders and money (docs/light-rail-design.md §5; tuned in 太子 with the city running, 2026-11-15:
  // the station by the busy road there reaches some 1,800 riders a day at a bus stop's share - the same
  // people the buses count - so it takes a third of that; a dense two-station line then pays back in
  // about 22 months, a typical four-station one in about two years)
  fare: 0.02,                  // flat, as the 輕鐵's single fare: a 4-tile bus ride's
  catchmentRadius: 6,          // a tram stop's is 4, a bus stop's 5: its stations are further apart
  boardingShare: 0.35,         // times a bus stop's daily share
  stationMonthlyUpkeep: 4,
  tileRunningCost: 0.0002,
});

const LRT_SET = Object.freeze({
  // a car's length as drawn (light-rail-art.js), and the coupling between a pair's two cars
  carTiles: typeof LIGHT_RAIL_CAR_TILES === 'number' ? LIGHT_RAIL_CAR_TILES : 0.86,
  couplerTiles: 0.03,
});

// 輕鐵車款 (Norton 2026-12-06: 我想好似巴士咁俾多幾款輕鐵玩家選擇): each design's pictures are light-rail-art.js's
// (scripts/prepare-light-rail-assets.py, from his sheets - every one drawn the same size), its figures
// here. The real cars are alike in size and run at the same speed on the same track, so they differ in
// what they carry and cost: the older ones cheaper to buy, the newer cheaper to run. A pair's two cars are
// one design. The first is every car's that has none (bought before there were designs) - the old
// LIGHT_RAIL_SERVICE car's figures.
const LIGHT_RAIL_DESIGNS = Object.freeze([
  Object.freeze({ id: 'comeng1988', year: 1988, capacity: 200, price: 400, upkeep: 3 }),
  Object.freeze({ id: 'kawasaki1992', year: 1992, capacity: 205, price: 430, upkeep: 3 }),
  Object.freeze({ id: 'comengKcr', year: 1997, capacity: 200, price: 400, upkeep: 3 }),
  Object.freeze({ id: 'goninanKcr', year: 1997, capacity: 210, price: 460, upkeep: 2.8 }),
  Object.freeze({ id: 'kawasakiKcr', year: 2002, capacity: 205, price: 430, upkeep: 3 }),
  Object.freeze({ id: 'phase4Mtr', year: 2009, capacity: 220, price: 520, upkeep: 2.5 }),
  Object.freeze({ id: 'comengRefurb', year: 2011, capacity: 200, price: 450, upkeep: 2.5 }),
]);

// The design last bought: a new line's first car is one too.
let lightRailLastDesignId = LIGHT_RAIL_DESIGNS[0].id;

function getLightRailDesign(id) {
  return LIGHT_RAIL_DESIGNS.find((d) => d.id === id) || LIGHT_RAIL_DESIGNS[0];
}

function lightRailDesignOf(v) {
  return getLightRailDesign(v && v.design);
}

// A set's room: its design's a car, times its cars.
function lightRailSetCapacity(v) {
  return lightRailDesignOf(v).capacity * (v && v.cars === 2 ? 2 : 1);
}

const LIGHT_RAIL_LINE_COLORS = Object.freeze(['#e8711a', '#c0392b', '#2471a3', '#7d3c98', '#17a589', '#d4ac0d', '#2e8b57', '#a04000']);
// A line's route number (light-rail.js LIGHT_RAIL_ROUTE_SERIES): the lowest free in the series its length
// gives (5xx short, 6xx middling, 7xx long), and its name "505綫" until the player renames it. Again at
// each station while it is first drawn (lightRailLineDraft.numbering); after that it is kept.
function numberLightRailLine(line, state) {
  const taken = new Set(state.lines.filter((l) => l !== line).map((l) => l.routeNumber).filter(Boolean));
  const stationsById = new Map(state.stations.map((st) => [st.id, st]));
  const number = pickLightRailRouteNumber(lightRailTerminusTiles(line, stationsById), taken);
  if (number === line.routeNumber) return;
  if (!line.name || line.name === `${line.routeNumber}綫`) line.name = `${number}綫`;
  line.routeNumber = number;
}

let lightRailLineDraft = null;
let lightRailNetworkRevision = 0;

function lrtState() {
  return getLightRailState();
}

function lrtSay(key, fallback, vars = {}, kind = 'info') {
  if (typeof showToast === 'function') showToast(lightRailT(key, fallback, vars), kind);
  return kind !== 'warning';
}

// Not open yet (no company, or the council has not passed 輕便鐵路撥款): a word why, and true.
function lrtCompanyClosed() {
  if (typeof isTransportExpansionActive === 'function' && !isTransportExpansionActive()) {
    return !lrtSay('lightRail.track.company', '要先開辦運輸公司，輕鐵由公司出錢起。', {}, 'warning');
  }
  if (!isLightRailUnlocked()) return !lrtSay(...LIGHT_RAIL_TRACK_REFUSALS.locked, {}, 'warning');
  return false;
}

// (the council's grant first, then the company's cash: light-rail.js)
function lrtSpend(amount) {
  return spendLightRailFunds(amount);
}

// ── Stations ────────────────────────────────────────────────────────────────────────────────────────

function getLightRailStationById(id, state = lrtState()) {
  return state.stations.find((st) => st.id === id) || null;
}

// The station whose platforms cover a tile (light-rail.js lightRailStationTiles).
function getLightRailStationAt(row, col, state = lrtState()) {
  return state.stations.find((st) => lightRailStationTiles(st).some(([r, c]) => r === row && c === col)) || null;
}

function isLightRailStationTile(row, col) {
  if (typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.lightRail) return false;
  return Boolean(getLightRailStationAt(row, col));
}

function getLightRailLineStations(line, state = lrtState()) {
  return line.stationIds.map((id) => getLightRailStationById(id, state)).filter(Boolean);
}

function getLightRailLineSets(line, state = lrtState()) {
  return state.cars.filter((v) => v.lineId === line.id);
}

const LIGHT_RAIL_STATION_REFUSALS = Object.freeze({
  noTrack: ['lightRail.station.noTrack', '輕鐵站要起喺輕鐵路軌上面。'],
  notStraight: ['lightRail.station.notStraight', '輕鐵站要起喺一段直路軌上：空地要三格直雙軌（月台兩格長）；馬路上要直路，唔可以喺路口、彎位或者窄路入雙線嗰度。'],
  notGround: ['lightRail.station.notGround', '輕鐵站唔可以起喺平交路、高架或者上落橋上面，亦唔可以喺天橋或者地鐵高架下面。'],
  notFlat: ['lightRail.station.notFlat', '輕鐵站要起喺平地上（唔可以喺山坡）。'],
  taken: ['lightRail.station.taken', '附近已經有輕鐵站。'],
});

function placeLightRailStation(scene, row, col) {
  if (lrtCompanyClosed()) return false;
  const state = lrtState();
  const res = whyNotLightRailStationAt(row, col, state, lightRailMapEnv());
  // (a street station's track straight on through it, as a tram stop's: not part of a shift between a
  // narrow road and a reservation)
  if (!res.code && res.site.street && !tramStopLinkIsPlain(getLightRailGeometry(), lrtStationStop(res.site))) res.code = 'notStraight';
  if (res.code) return lrtSay(...LIGHT_RAIL_STATION_REFUSALS[res.code], {}, 'warning');
  if (!lrtSpend(LIGHT_RAIL_SERVICE.stationCost)) {
    return lrtSay('lightRail.station.funds', '公司資金唔夠起輕鐵站（要 ${cost}）。', { cost: LIGHT_RAIL_SERVICE.stationCost.toLocaleString() }, 'warning');
  }
  const n = state.stations.length + 1;
  const station = { id: `lst-${state.nextId++}`, ...res.site, name: lightRailT('lightRail.station.name', '輕鐵站 {n}', { n }), autoName: true, waitingByLine: {} };
  state.stations.push(station);
  // (named after its place: transit-station-names.js)
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  lightRailNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return lrtSay('lightRail.station.built', '起咗「{name}」。用「輕鐵路線」工具一個個站撳，開一條輕鐵綫。', { name: station.name }, 'success');
}

// A station taken away: off every line; a line left with fewer than two closes, its cars sold.
function removeLightRailStation(scene, station) {
  const state = lrtState();
  state.stations = state.stations.filter((st) => st !== station);
  state.lines.forEach((line) => { line.stationIds = line.stationIds.filter((id) => id !== station.id); });
  // (a line off the map keeps going with one station on it)
  state.lines.filter((l) => l.stationIds.length < (l.offMap ? 1 : 2)).forEach((l) => removeLightRailLine(l.id));
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  lightRailNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
}

function demolishLightRailStationAt(scene, row, col) {
  const station = getLightRailStationAt(row, col);
  if (!station) return false;
  removeLightRailStation(scene, station);
  return true;
}

// ── Lines and cars ──────────────────────────────────────────────────────────────────────────────────

function lrtJoiningPhase(phases) {
  return typeof ferryJoiningPhase === 'function' ? ferryJoiningPhase(phases) : (phases.length ? (phases.at(-1) + 0.5) % 1 : 0);
}

// A car of `designId` (the design last bought, if none) onto the line. { ok, car, design } or { ok: false,
// code: 'locked' | 'line' | 'full' | 'funds', design }.
function buyLightRailCar(lineId, designId = lightRailLastDesignId) {
  const design = getLightRailDesign(designId);
  if (!isLightRailUnlocked()) return { ok: false, code: 'locked', design };
  const state = lrtState();
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, code: 'line', design };
  const fleet = getLightRailLineSets(line, state);
  if (fleet.length >= LIGHT_RAIL_SERVICE.maxSetsPerLine) return { ok: false, code: 'full', design };
  if (!lrtSpend(design.price)) return { ok: false, code: 'funds', design };
  const plan = getLightRailLineRoute(line, state);
  const L = plan ? plan.route.length : 1;
  const phase = lrtJoiningPhase(fleet.map((v) => (Number(v.dist) || 0) / L).sort((a, b) => a - b));
  const car = {
    id: `lrv-${state.nextId++}`, lineId, design: design.id, dist: phase * L, dwellLeft: 0, aboard: 0, cars: 1,
    callIndex: plan ? tramNextCallIndex(plan.route, phase * L) : 0,
    purchasePrice: design.price, ageMonths: 0, tilesThisMonth: 0,
  };
  state.cars.push(car);
  lightRailLastDesignId = design.id;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return { ok: true, car, design };
}

// One more of the line's cars coupled into a pair (bought); all pairs - all single again (the second
// cars sold back at the resale share).
function coupleLightRailCars(lineId) {
  if (!isLightRailUnlocked()) return { ok: false, code: 'locked' };
  const state = lrtState();
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false };
  const fleet = getLightRailLineSets(line, state);
  const single = fleet.find((v) => v.cars !== 2);
  if (single) {
    // (its second car the same design)
    const price = lightRailDesignOf(single).price;
    if (!lrtSpend(price)) return { ok: false, code: 'funds', price };
    single.cars = 2;
    single.purchasePrice += price;
  } else {
    const factor = typeof TRANSPORT_VEHICLE_RESALE_FACTOR === 'number' ? TRANSPORT_VEHICLE_RESALE_FACTOR : 0.5;
    const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
    fleet.forEach((v) => {
      const price = lightRailDesignOf(v).price;
      v.cars = 1;
      v.purchasePrice = Math.max(0, v.purchasePrice - price);
      if (transport) transport.company.cash = Math.round(transport.company.cash + price * factor);
    });
  }
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return { ok: true };
}

function sellLightRailCarNow(state, v) {
  const value = Math.round(v.purchasePrice * (typeof TRANSPORT_VEHICLE_RESALE_FACTOR === 'number' ? TRANSPORT_VEHICLE_RESALE_FACTOR : 0.5));
  state.cars = state.cars.filter((x) => x !== v);
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (transport) transport.company.cash = Math.round(transport.company.cash + value);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return value;
}

function sellOneLightRailCar(lineId) {
  const state = lrtState();
  const line = state.lines.find((l) => l.id === lineId);
  const v = line && getLightRailLineSets(line, state).at(-1);
  return v ? sellLightRailCarNow(state, v) : 0;
}

function removeLightRailLine(lineId) {
  const state = lrtState();
  let value = 0;
  state.cars.filter((v) => v.lineId === lineId).forEach((v) => { value += sellLightRailCarNow(state, v); });
  state.lines = state.lines.filter((l) => l.id !== lineId);
  lightRailNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return value;
}

function setLightRailLineSuspended(lineId, suspended) {
  const line = lrtState().lines.find((l) => l.id === lineId);
  if (!line) return;
  line.status = suspended ? 'suspended' : 'active';
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
}

// 環狀綫 (Norton 2026-12-15): three stations or more, never off the map (as the tram's 循環綫).
function isLightRailLineCircular(line, stationCount = line?.stationIds?.length || 0) {
  const min = typeof STREET_RAIL_CIRCULAR_MIN_STOPS === 'number' ? STREET_RAIL_CIRCULAR_MIN_STOPS : 3;
  return line?.circular === true && !line.offMap && stationCount >= min;
}

// 環狀綫 on or off (the line's card): on, the sets go on from the last station round to the first -
// where the track goes round that way. { ok } or { ok: false, code: 'offMap' | 'stops' | 'noWay' }.
function setLightRailLineCircular(lineId, circular) {
  const state = lrtState();
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, code: 'line' };
  if (circular) {
    if (line.offMap) return { ok: false, code: 'offMap' };
    const stations = getLightRailLineStations(line, state);
    if (!isLightRailLineCircular({ circular: true }, stations.length)) return { ok: false, code: 'stops' };
    const route = buildTramLineRoute(getLightRailGeometry(), stations.map(lrtStationStop), { turnBack: 'reverse', circular: true });
    if (route.code) return { ok: false, code: 'noWay' };
    line.circular = true;
  } else {
    delete line.circular;
  }
  lightRailNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return { ok: true };
}

// The line tool: a station, then the next (joined along the track), ...; the last again to finish.
function handleLightRailLineClick(scene, row, col) {
  if (lrtCompanyClosed()) return false;
  const station = getLightRailStationAt(row, col);
  const state = lrtState();
  const draftLine = lightRailLineDraft?.lineId ? state.lines.find((l) => l.id === lightRailLineDraft.lineId) : null;
  const pending = lightRailLineDraft?.firstStationId && !draftLine ? getLightRailStationById(lightRailLineDraft.firstStationId, state) : null;
  if (!station) {
    // 區外 (street-rail-off-map.js): while a line is drawn, a click by an edge tile its track leaves
    // the map by carries it on off the map there
    const exit = (draftLine || pending) && typeof getStreetRailExitNear === 'function' ? getStreetRailExitNear('lightRail', row, col) : null;
    if (exit) return addStreetRailOffMapEnd('lightRail', exit, draftLine, pending);
    return lrtSay('lightRail.line.pickStation', '撳一個輕鐵站。', {}, 'warning');
  }
  if (!draftLine && !pending) {
    // (a line off the map ends past its last station: only its first is free)
    const ending = lightRailLineDraft?.forceNew ? null
      : state.lines.find((l) => l.stationIds[0] === station.id || (!l.offMap && l.stationIds.at(-1) === station.id));
    if (ending?.offMap) {
      // carried on from its first station, the stations added at the front
      lightRailLineDraft = { lineId: ending.id, prepend: true };
      return lrtSay('lightRail.line.extend', '延長「{line}」：撳下一個站；再撳「{name}」完成。', { line: ending.name, name: station.name });
    }
    if (ending) {
      if (ending.stationIds[0] === station.id) ending.stationIds.reverse();
      lightRailLineDraft = { lineId: ending.id };
      lightRailNetworkRevision += 1;
      return lrtSay('lightRail.line.extend', '延長「{line}」：撳下一個站；再撳「{name}」完成。', { line: ending.name, name: station.name });
    }
    if (state.lines.length >= LIGHT_RAIL_SERVICE.maxLines) { lightRailLineDraft = null; return lrtSay('lightRail.line.max', '輕鐵綫數目已經到上限。', {}, 'warning'); }
    lightRailLineDraft = { firstStationId: station.id };
    return lrtSay('lightRail.line.pickSecond', '由「{name}」開出：撳下一個輕鐵站。', { name: station.name });
  }
  const prepend = Boolean(draftLine && lightRailLineDraft?.prepend);
  const last = draftLine ? getLightRailStationById(prepend ? draftLine.stationIds[0] : draftLine.stationIds.at(-1), state) : pending;
  if (last.id === station.id) {
    lightRailLineDraft = null;
    if (draftLine) announceLightRailLineOpened(draftLine);
    return lrtSay('lightRail.line.done', '完成。');
  }
  if (draftLine?.stationIds.includes(station.id)) {
    return lrtSay('lightRail.line.again', '「{line}」已經經過「{name}」。', { line: draftLine.name, name: station.name }, 'warning');
  }
  if (draftLine && draftLine.stationIds.length >= LIGHT_RAIL_SERVICE.maxStationsPerLine) {
    lightRailLineDraft = null;
    return lrtSay('lightRail.line.full', '一條輕鐵綫最多 {n} 個站。', { n: LIGHT_RAIL_SERVICE.maxStationsPerLine }, 'warning');
  }
  // joined along the track, the whole line so far with it (and on out to its far end)
  const sofar = draftLine ? getLightRailLineStations(draftLine, state) : [last];
  const stations = prepend ? [station, ...sofar] : [...sofar, station];
  // (a 環狀綫 carried on goes round from its new last station to its first)
  const route = draftLine?.offMap ? buildLightRailOffMapRoute(stations, draftLine.offMap, draftLine)
    : buildTramLineRoute(getLightRailGeometry(), stations.map(lrtStationStop), { circular: isLightRailLineCircular(draftLine, stations.length) });
  if (route.code) {
    // (a 環狀綫 the new station reaches, but whose way from it round to the first is not there)
    if (isLightRailLineCircular(draftLine, stations.length) && !buildTramLineRoute(getLightRailGeometry(), stations.map(lrtStationStop)).code) {
      return lrtSay('transit.circular.error.noWay', '路軌冇由「{last}」兜返「{first}」（要由出站嗰邊返入頭站）：先鋪路軌。',
        { last: station.name, first: stations[0].name, kind: lightRailT('transit.circular.kind.lightRail', '環狀綫') }, 'warning');
    }
    return lrtSay('lightRail.line.noTrack', '「{from}」同「{to}」之間冇輕鐵路軌連住（或者要掉頭先去到）：先鋪路軌。', { from: last.name, to: station.name }, 'warning');
  }
  if (draftLine) {
    if (prepend) draftLine.stationIds.unshift(station.id);
    else draftLine.stationIds.push(station.id);
    if (lightRailLineDraft?.numbering) numberLightRailLine(draftLine, state);
    lightRailNetworkRevision += 1;
    if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
    return lrtSay('lightRail.line.extended', '「{line}」延長到「{name}」。撳下一個站，或者再撳「{name}」完成。', { line: draftLine.name, name: station.name }, 'success');
  }
  const line = createLightRailLine([pending.id, station.id]);
  lightRailLineDraft = { lineId: line.id, numbering: true };
  lightRailNetworkRevision += 1;
  const result = buyLightRailCar(line.id);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return result.ok
    ? lrtSay('lightRail.line.opened', '「{line}」開咗，買咗一架輕鐵。撳下一個站延長，或者再撳「{name}」完成。', { line: line.name, name: station.name }, 'success')
    : lrtSay('lightRail.line.openedNoCar', '「{line}」開咗，但公司資金唔夠買輕鐵（${price}）：喺運輸公司路線表加車。', { line: line.name, price: result.design.price.toLocaleString() }, 'warning');
}

// A new line through these stations, numbered (its cars bought by the caller).
function createLightRailLine(stationIds) {
  const state = lrtState();
  const index = state.lines.length;
  const line = {
    id: `lline-${state.nextId++}`,
    name: '',
    color: LIGHT_RAIL_LINE_COLORS[index % LIGHT_RAIL_LINE_COLORS.length],
    stationIds: [...stationIds], status: 'active', monthToDatePassengers: 0, monthToDateRevenue: 0, history: [],
  };
  numberLightRailLine(line, state);
  state.lines.push(line);
  line.newsPending = true;
  return line;
}

function cancelLightRailLineDraft() {
  const draftLine = lightRailLineDraft?.lineId ? lrtState().lines.find((l) => l.id === lightRailLineDraft.lineId) : null;
  lightRailLineDraft = null;
  if (draftLine) announceLightRailLineOpened(draftLine);
}

// A new line in 香城討論區, once: when it is drawn to its end (or at the month's turn).
function announceLightRailLineOpened(line, state = lrtState()) {
  if (!line?.newsPending || typeof city === 'undefined') return false;
  if (lightRailLineDraft?.lineId === line.id) return false;
  delete line.newsPending;
  if (typeof addForumPost !== 'function') return false;
  const stations = getLightRailLineStations(line, state);
  if (stations.length < (line.offMap ? 1 : 2)) return false;
  // (a line off the map runs to its district)
  const to = line.offMap && typeof getStreetRailOffMapName === 'function' ? getStreetRailOffMapName(line.offMap) : stations.at(-1).name;
  const cityName = String(city.name || '').trim() || '香城';
  const headline = `【輕鐵通車】${line.name}今日投入服務　街坊：唔使再等小巴`;
  if (typeof addCityNews === 'function') addCityNews(headline);
  addForumPost({
    headline,
    body: [
      `${cityName}輕鐵「${line.name}」今日通車，由「${stations[0].name}」開往「${to}」，沿途 ${stations.length} 個站。`,
      '路面同汽車一齊行、出到專用路軌就加速，上橋落橋一程過；過馬路嗰陣交通燈會轉紅讓輕鐵先過。有街坊話繁忙時間兩卡車都迫爆，運輸公司話會睇乘客量再加班次。',
    ],
    source: 'local',
    social: { likes: 2800, laughs: 260, angry: 40, commentCount: 540, shares: 720 },
  }, { id: `lightRailLineOpen-${line.id}`, category: '城中熱話', author: '運輸公司' });
  return true;
}

// ── Riders and money ────────────────────────────────────────────────────────────────────────────────

function lightRailStationCatchmentPoint(st) {
  return { id: `lrt-${st.id}`, row: st.row, col: st.col, radius: LIGHT_RAIL_SERVICE.catchmentRadius };
}

// Hour by hour each station's riders join its queues, split over the lines calling there (the tram's
// way, tram-lines.js accrueTramStopsForHour).
function accrueLightRailStationsForHour(state, envHour) {
  if (typeof getTransportStopRidersForHour !== 'function') return;
  const dayStart = typeof GAME_DAY_START_MINUTES === 'number' ? GAME_DAY_START_MINUTES : 360;
  const hour = ((envHour + Math.floor(dayStart / 60)) % 24 + 24) % 24;
  const resetHour = typeof TRANSPORT_STOP_POOL_RESET_HOUR === 'number' ? TRANSPORT_STOP_POOL_RESET_HOUR : 4;
  const share = (typeof TRANSPORT_STOP_DAILY_BOARDING_SHARE === 'number' ? TRANSPORT_STOP_DAILY_BOARDING_SHARE : 0.75) * LIGHT_RAIL_SERVICE.boardingShare;
  const active = state.lines.filter((l) => l.status === 'active' && getLightRailLineSets(l, state).length);
  state.stations.forEach((st) => {
    if (hour === resetHour || !st.waitingByLine) st.waitingByLine = {};
    const lines = active.filter((l) => l.stationIds.includes(st.id));
    if (!lines.length) { st.waitingByLine = {}; return; }
    const riders = getTransportStopRidersForHour(lightRailStationCatchmentPoint(st), hour, share);
    lines.forEach((l) => { st.waitingByLine[l.id] = Math.min(9999, (st.waitingByLine[l.id] || 0) + riders / lines.length); });
  });
  // 區外站: riders in from that district and out to it (street-rail-off-map.js)
  if (typeof accrueStreetRailOffMapEnds === 'function') {
    accrueStreetRailOffMapEnds('lightRail', active, hour, resetHour, share, (line) => getLightRailLineStations(line, state).map(lightRailStationCatchmentPoint));
  }
}

// A set calls at a station: riders off (spread over the stations ahead), the queue for the way it
// leaves on up to its room (a pair takes twice a car's), each paying the flat fare. Pure.
function lightRailCall({ aboard, waiting, arrivingAhead, share, capacity }) {
  const riding = Math.max(0, Math.floor(aboard || 0));
  const alighting = arrivingAhead <= 1 ? riding : Math.round(riding / arrivingAhead);
  const room = capacity - (riding - alighting);
  const boarding = Math.max(0, Math.min(room, Math.floor(Math.max(0, waiting || 0) * Math.max(0, Math.min(1, share)))));
  return { alighting, boarding, revenue: boarding * LIGHT_RAIL_SERVICE.fare };
}

// `stations`: those the line's way calls at (getLightRailLineRoute's: a line off the map's far end the
// last).
function lightRailCallAt(state, line, v, route, call, stations = getLightRailLineStations(line, state)) {
  const n = stations.length;
  const st = stations[call.stop];
  if (!st) return;
  // (tram-lines.js: the way it came and the way it leaves - a 環狀綫's one way round)
  const { arrivingAhead, share } = streetRailCallShares(route, call, n);
  const waiting = st.waitingByLine?.[line.id] || 0;
  const r = lightRailCall({ aboard: v.aboard, waiting, arrivingAhead, share, capacity: lightRailSetCapacity(v) });
  v.aboard = v.aboard - r.alighting + r.boarding;
  if (st.waitingByLine) st.waitingByLine[line.id] = Math.max(0, waiting - r.boarding);
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (r.revenue > 0 && transport) {
    transport.company.cashFraction = (Number(transport.company.cashFraction) || 0) + r.revenue;
    const whole = Math.floor(transport.company.cashFraction);
    if (whole > 0) { transport.company.cash += whole; transport.company.cashFraction -= whole; }
    line.monthToDateRevenue += r.revenue;
    v.monthToDateRevenue = (v.monthToDateRevenue || 0) + r.revenue;
  }
  line.monthToDatePassengers += r.boarding;
  if (st.offMap) line.monthToDateOffMapPassengers = (line.monthToDateOffMapPassengers || 0) + r.alighting + r.boarding;
}

// From the transport company's clock (transport-expansion.js advanceTransportClock): the queues.
function advanceLightRailClock(fromMinutes, toMinutes) {
  if (typeof mapData === 'undefined' || !(toMinutes > fromMinutes)) return;
  if (typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.lightRail) return;
  const state = lrtState();
  if (!state.lines.length) return;
  for (let h = Math.floor(fromMinutes / 60) + 1; h * 60 <= toMinutes; h++) accrueLightRailStationsForHour(state, h);
}

// The month for the company's books (settleTransportMonth): the fares (credited at each call), the
// riders, and the costs - each car's upkeep and running, the stations' and the track's upkeep.
function settleLightRailMonth(ended = null) {
  const out = { revenue: 0, passengers: 0, cost: 0 };
  if (typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.lightRail) return out;
  const state = lrtState();
  state.lines.forEach((line) => announceLightRailLineOpened(line, state));
  state.lines.forEach((line) => {
    const fleet = getLightRailLineSets(line, state);
    const cost = fleet.reduce((sum, v) => sum + lightRailDesignOf(v).upkeep * v.cars + v.tilesThisMonth * LIGHT_RAIL_SERVICE.tileRunningCost * v.cars, 0);
    out.revenue += line.monthToDateRevenue;
    out.passengers += line.monthToDatePassengers;
    out.cost += cost;
    line.history.push({
      year: ended ? ended.year : (typeof city !== 'undefined' ? city.year : 0),
      month: ended ? ended.month : (typeof city !== 'undefined' ? city.month : 0),
      passengers: line.monthToDatePassengers,
      revenue: Math.round(line.monthToDateRevenue * 100) / 100,
      cost: Math.round(cost * 100) / 100, net: Math.round((line.monthToDateRevenue - cost) * 100) / 100,
      ...(line.offMap ? { offMapPassengers: Math.round(line.monthToDateOffMapPassengers || 0) } : {}),
    });
    if (line.history.length > 24) line.history.splice(0, line.history.length - 24);
    line.monthToDateRevenue = 0;
    line.monthToDatePassengers = 0;
    if (line.offMap) line.monthToDateOffMapPassengers = 0;
  });
  state.cars.forEach((v) => {
    v.lastMonthRevenue = v.monthToDateRevenue || 0;
    v.monthToDateRevenue = 0;
    v.tilesThisMonth = 0;
    v.ageMonths += 1;
  });
  out.cost += state.stations.length * LIGHT_RAIL_SERVICE.stationMonthlyUpkeep;
  out.cost += typeof getLightRailTrackMonthlyUpkeep === 'function' ? getLightRailTrackMonthlyUpkeep() : 0;
  return out;
}

// ── Routes ──────────────────────────────────────────────────────────────────────────────────────────

function lrtStationStop(st) {
  return { row: st.row, col: st.col, axis: st.axis, band: Boolean(st.band) };
}

const lrtGeometryCache = { key: null, geo: null };

// (kept while the track - the very object, a load replaces it - and the roads stay as they are)
function lrtNetworkStamp() {
  const tracks = lrtState().tracks;
  if (!lightRailStateIds.has(tracks)) lightRailStateIds.set(tracks, lightRailStateNextId++);
  return `${lightRailStateIds.get(tracks)}|${lightRailTrackRevision}|${typeof roadTileCount !== 'undefined' ? roadTileCount : 0}`;
}

function getLightRailGeometry() {
  const key = lrtNetworkStamp();
  if (lrtGeometryCache.key === key) return lrtGeometryCache.geo;
  const geo = buildLightRailGeometry(lrtState(), lightRailMapEnv());
  lrtGeometryCache.key = key;
  lrtGeometryCache.geo = geo;
  return geo;
}

const lrtRouteCache = new Map();

// A line's round trip, each point given whether it runs in the road's traffic: { route, key, stops (the
// stations it calls at, in the route's order: its stations, then its far end off the map), offMap (it
// runs off the map) } or null. A line off the map whose way out is cut runs within the map.
function getLightRailLineRoute(line, state = lrtState()) {
  const stations = getLightRailLineStations(line, state);
  if (stations.length < (line.offMap ? 1 : 2)) return null;
  const offMapKey = typeof streetRailOffMapKey === 'function' ? streetRailOffMapKey(line.offMap) : '';
  const circular = isLightRailLineCircular(line, stations.length);
  const key = `${lightRailNetworkRevision}|${lrtNetworkStamp()}|${line.id}|${line.stationIds.join(',')}|${offMapKey}${circular ? '|circular' : ''}`;
  if (!lrtRouteCache.has(key)) {
    if (lrtRouteCache.size > 64) lrtRouteCache.clear();
    let plan = null;
    if (line.offMap && typeof buildLightRailOffMapRoute === 'function') {
      const route = buildLightRailOffMapRoute(stations, line.offMap, line);
      if (!route.code) plan = { route, key, stops: [...stations, lightRailOffMapStop(line)], offMap: true };
    }
    if (!plan && stations.length >= 2) {
      const route = buildTramLineRoute(getLightRailGeometry(), stations.map(lrtStationStop), { turnBack: 'reverse', circular });
      if (!route.code) {
        const env = lightRailMapEnv();
        route.traffic = route.pts.map(([x, y]) => lightRailInTrafficAt(x, y, state, env));
        plan = { route, key, stops: stations, offMap: false };
      }
    }
    lrtRouteCache.set(key, plan);
  }
  return lrtRouteCache.get(key);
}

// ── 出區 (street-rail-off-map.js): the track imagined on past the edge, its far end a station ───────

const lrtOffMapGeometryCache = new Map();
const lrtOffMapRouteCache = new Map();

// The map as the route finder asks it, each tile out there answered as its edge tile.
function lightRailOffMapEnv(clamp) {
  const env = lightRailMapEnv();
  return { ...env, isRoad: streetRailClamped(clamp, env.isRoad), bandAt: streetRailClamped(clamp, env.bandAt) };
}

function lightRailOffMapGeometry(offMap, legTiles) {
  const key = `${lrtNetworkStamp()}|${streetRailOffMapKey(offMap)}|${legTiles}`;
  let geo = lrtOffMapGeometryCache.get(key);
  if (!geo) {
    if (lrtOffMapGeometryCache.size > STREET_RAIL_OFF_MAP.maxCacheEntries) lrtOffMapGeometryCache.clear();
    const state = lrtState();
    const ext = streetRailOffMapTracks(state.tracks, offMap, legTiles, state.trackElev);
    geo = buildLightRailGeometry({ ...state, tracks: ext.bits, trackElev: ext.trackElev }, lightRailOffMapEnv(ext.clamp));
    lrtOffMapGeometryCache.set(key, geo);
  }
  return geo;
}

// A street reservation tile's other half (two exits side by side, one track), or null.
function lightRailReservationPartner(row, col) {
  const state = lrtState();
  if ((state.trackElev || {})[railKey(row, col)]) return null;
  const side = tramReservationSideOf(lightRailBandAt(row, col));
  if (!side) return null;
  const [dr, dc] = RAIL_DIRS[side];
  return { row: row + dr, col: col + dc };
}

// The far end as a station: out on the track imagined past the edge - a street station's place as
// the edge tile's road has it (a reservation's: the band's pair), else on its own track. Its queue is
// the line's off-map end's.
function lightRailOffMapStop(line, offMap = line.offMap) {
  const far = streetRailFarTile(offMap, getStreetRailOffMapLegTiles(offMap));
  const state = lrtState();
  const env = lightRailMapEnv();
  const key = railKey(offMap.row, offMap.col);
  const street = env.isRoad(offMap.row, offMap.col) && !(state.trackElev || {})[key];
  const crossing = street && lightRailTileKind(offMap.row, offMap.col, state.tracks[key] || 0, null, env) === 'crossing';
  const band = street && !crossing ? env.bandAt(offMap.row, offMap.col) : null;
  const side = tramReservationSideOf(band);
  const along = Boolean(side) && (far.axis === 'ns') === (band.orientation === 'v');
  return {
    id: `offmap-${line?.id || ''}`, offMap: true, name: getStreetRailOffMapName(offMap),
    row: along && side === 'n' ? far.row - 1 : far.row, col: along && side === 'w' ? far.col - 1 : far.col,
    axis: far.axis, band: along, ...(street ? { street: true } : {}), edgeRow: offMap.row, edgeCol: offMap.col,
    get waitingByLine() { return line?.offMap?.waitingByLine || offMap.waitingByLine || {}; },
  };
}

// A line's round trip from `stations` out to its far end and back, or { code }.
function buildLightRailOffMapRoute(stations, offMap, line = null) {
  const key = `${lightRailNetworkRevision}|${lrtNetworkStamp()}|${stations.map((s) => s.id).join(',')}|${streetRailOffMapKey(offMap)}`;
  if (lrtOffMapRouteCache.has(key)) return lrtOffMapRouteCache.get(key);
  if (lrtOffMapRouteCache.size > 256) lrtOffMapRouteCache.clear();
  const geo = lightRailOffMapGeometry(offMap, getStreetRailOffMapLegTiles(offMap));
  const route = buildTramLineRoute(geo, [...stations, lightRailOffMapStop(line, offMap)].map(lrtStationStop), { turnBack: 'reverse' });
  if (!route.code) {
    const state = lrtState(), env = lightRailMapEnv();
    route.traffic = route.pts.map(([x, y]) => lightRailInTrafficAt(x, y, state, env));
    markStreetRailRouteOffMap(route, MAP_WIDTH, MAP_HEIGHT);
  }
  lrtOffMapRouteCache.set(key, route);
  return route;
}

// What a tile of the leg out there costs: the track as at the exit (on the road, on the ground, a
// viaduct).
function lightRailOffMapCostPerTile(offMap) {
  const state = lrtState();
  const key = railKey(offMap.row, offMap.col);
  const kind = lightRailTileKind(offMap.row, offMap.col, state.tracks[key] || 0, (state.trackElev || {})[key] || null, lightRailMapEnv());
  return LIGHT_RAIL_KIND_COST[kind] || LIGHT_RAIL.groundCostPerTile;
}

// A round trip as long as it takes, in the sky's minutes at the speed the game runs now: the stretches
// in the road's traffic at the tram's pace, its own track and viaducts half as fast again, and its calls.
function lightRailRoundTripMinutes(route) {
  let traffic = 0, reserved = 0;
  for (let i = 1; i < route.pts.length; i++) {
    const d = route.cum[i] - route.cum[i - 1];
    if (route.traffic[i] && route.traffic[i - 1]) traffic += d; else reserved += d;
  }
  const visual = typeof getVehicleVisualSpeedMultiplier === 'function' ? Math.max(1, getVehicleVisualSpeedMultiplier()) : 1;
  const sky = typeof getDayNightSpeedMultiplier === 'function' ? Math.max(1, getDayNightSpeedMultiplier()) : 1;
  const tilesPerSecond = (typeof TRAFFIC_VISUAL_CONFIG !== 'undefined' ? TRAFFIC_VISUAL_CONFIG.baseSpeedTilesPerSecond : 0.9) * visual;
  const pace = TRAM_SERVICE.speedFactor;
  const seconds = (traffic / pace + reserved / (pace * LIGHT_RAIL_SERVICE.reservedSpeed) + route.calls.length * TRAM_SERVICE.dwellTiles) / tilesPerSecond;
  const skyMinutesPerSecond = 1440 / ((typeof GAME_DAY_NIGHT_CYCLE_REAL_MS === 'number' ? GAME_DAY_NIGHT_CYCLE_REAL_MS : 480000) / 1000) * sky;
  return seconds * skyMinutesPerSecond;
}

// ── The fleet ───────────────────────────────────────────────────────────────────────────────────────

const lrtRouteKeys = new WeakMap();

// A set's length's half (a pair's two cars and the coupling between): `dist` is its middle, so it stops
// with the platforms' middle under its own.
function lrtSetHalf(v) {
  return v && v.cars === 2 ? LRT_SET.carTiles + LRT_SET.couplerTiles / 2 : LRT_SET.carTiles / 2;
}

// Where a set's car k (0 the leading one) is, from the set's middle, along its way (tiles).
function lrtCarOffset(v, k) {
  if (v.cars !== 2) return 0;
  const s = (LRT_SET.carTiles + LRT_SET.couplerTiles) / 2;
  return k === 0 ? s : -s;
}

// Where a set's car k is, and its way: along the route from the set's middle - but where the route folds
// back at a terminus without a loop (the set reverses there: buildTramLineRoute 'reverse'), a car that
// would be past the fold stays on the track the set came in on, beyond the stop, as a real set does
// (Norton, 2026-11-28: 輕鐵係兩卡一卡一邊站…唔要咁 - the leading car was put round the fold, on the
// other track). Pure.
function lrtCarPointAt(route, v, k) {
  const d = Number(v.dist) || 0;
  const offset = lrtCarOffset(v, k);
  const L = route.length;
  if (offset && Array.isArray(route.folds) && route.folds.length && L > 0) {
    // (no modulo when it is already on the trip: ((d % L) + L) % L came out a hair past a fold the set
    // stood exactly at, and put its leading car round it)
    const middle = d >= 0 && d < L ? d : ((d % L) + L) % L;
    const x = middle + offset;
    const eps = 1e-9;
    const leaving = lrtSetLeavingAt(route, middle, offset);
    if (leaving) return leaving;
    for (const fold of route.folds) {
      const at = route.pts[fold.index];
      const [hx, hy] = fold.heading;
      for (const F of [fold.at, fold.at + L, fold.at - L]) {
        const coming = middle <= F + eps;
        const beyond = coming && x > F ? x - F : (!coming && x < F ? F - x : 0);
        if (!(beyond > 0) || Math.abs(middle - F) > Math.abs(offset) + eps) continue;
        return {
          pos: [at[0] + hx * beyond, at[1] + hy * beyond],
          heading: coming ? [hx, hy] : [-hx, -hy],
          traffic: Boolean(route.traffic?.[fold.index]),
          index: fold.index,
          turned: !coming,
        };
      }
    }
  }
  const out = tramRoutePointAt(route, d + offset);
  out.turned = lrtJustTurned(route, d + offset);
  return out;
}

// A two-car set leaving the stop it reversed at, across to the other track: as one - both cars along the
// track, moved across together by how far the set's middle is on its way (Norton 2026-12-11: 掉頭兩卡
// 分開軌 - each car followed the route's short crossover alone, the leading one across while the other
// still stood on the track it came in on). Over the crossover and the set's length; both cars on the
// track they came in on at the stop, both on the other once the rear one is past the crossover. Their
// doors: the way they came in until halfway across. Pure; null when the set is not leaving a fold.
function lrtSetLeavingAt(route, middle, offset) {
  if (!Array.isArray(route.crossovers) || !route.crossovers.length) return null;
  const L = route.length;
  const C = (typeof TRAM_SERVICE !== 'undefined' && TRAM_SERVICE.crossoverTiles) || 0.8;
  const span = C + 2 * Math.abs(offset);
  // how far a point of the route is stepped toward the track it came in on (0..1), as the route eased it
  const across = (c, x) => {
    const { cum } = route;
    const dd = ((x % L) + L) % L;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= dd) lo = m; else hi = m; }
    const f = (dd - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
    const w = (i) => { const hit = (c.weights || []).find(([j]) => j === i); return hit ? hit[1] : 0; };
    return w(lo) + (w(hi) - w(lo)) * Math.min(1, Math.max(0, f));
  };
  for (const c of route.crossovers) {
    const fold = (route.folds || []).find((f) => Math.abs(f.at - c.at) < 1e-6 || Math.abs(Math.abs(f.at - c.at) - L) < 1e-6);
    if (!fold) continue;
    for (const F of [c.at, c.at + L, c.at - L]) {
      const along = middle - F;
      // (standing at the stop it is as it came in: lrtCarPointAt's fold)
      if (!(along > 1e-9) || along > span) continue;
      const out = [-fold.heading[0], -fold.heading[1]];   // the way out: back the way it came in
      const t = Math.min(1, along / span);
      const share = 1 - t * t * (3 - 2 * t);               // the set's step still to take, the same for both cars
      // the set's middle on the track it leaves on: the route's point there with the route's own step
      // taken off, measured along the way out from the stop (the route's crossover is a curve, longer
      // than the straight way; the set is one rigid piece, its cars its length apart)
      const stop = route.pts[fold.index];
      const base = [stop[0] - c.off[0], stop[1] - c.off[1]];
      const p = tramRoutePointAt(route, F + along);
      const own = across(c, F + along);
      const mid = [p.pos[0] - c.off[0] * own - base[0], p.pos[1] - c.off[1] * own - base[1]];
      const at = mid[0] * out[0] + mid[1] * out[1] + offset;
      return {
        pos: [base[0] + out[0] * at + c.off[0] * share, base[1] + out[1] * at + c.off[1] * share],
        heading: out,
        traffic: p.traffic,
        index: p.index,
        turned: share > 0.5,
      };
    }
  }
  return null;
}

// A car `x` along the route that has reversed at a fold and is still on the track it came in on - less
// than half its way across to the other (buildTramLineRoute eases it over TRAM_SERVICE.crossoverTiles).
// Its doors are then on the side it came in with, that track's kerb (Norton, 2026-12-06: 記得車掉頭門要向
// 路邊): lrtCarPointAt's `turned`. Pure.
function lrtJustTurned(route, x) {
  if (!Array.isArray(route.folds) || !route.folds.length || !(route.length > 0)) return false;
  const L = route.length;
  const half = (typeof TRAM_SERVICE !== 'undefined' && TRAM_SERVICE.crossoverTiles ? TRAM_SERVICE.crossoverTiles : 0.8) / 2;
  const p = ((x % L) + L) % L;
  for (let i = 0; i < route.folds.length; i++) {
    const past = (((p - route.folds[i].at) % L) + L) % L;
    if (past > 1e-9 && past < half) return true;
  }
  return false;
}

// The level crossings' lights (light-rail.js): red from when a set's nose is CROSSING_RED tiles off until
// its tail is CROSSING_CLEAR past; amber for the CROSSING_AMBER before that. Pure but for the lights.
const LRT_CROSSING = Object.freeze({ red: 2.2, amber: 3.4, clear: 0.4, step: 0.2, carWait: 0.9, onIt: 0.6, departing: 0.8 });

// For each set: the crossing tiles about it - how far ahead of its nose each is (negative: under it,
// or behind). [{ v, key, ahead }]
function lrtCrossingsAbout(placed, plans, crossings) {
  const out = [];
  if (!crossings.size) return out;
  // (a point a step, into one array; a tile's key only as the search enters it: some thirty steps a set
  // a frame made as many objects and strings - garbage on a phone at 8x, Norton 2026-11-29)
  const at = [0, 0];
  placed.forEach((t) => {
    const plan = plans.get(t.line.id);
    const half = lrtSetHalf(t.v);
    const seen = new Map();
    let lastRow = NaN, lastCol = NaN;
    for (let s = -half - LRT_CROSSING.clear; s <= half + LRT_CROSSING.amber; s += LRT_CROSSING.step) {
      tramRoutePositionAt(plan.route, (Number(t.v.dist) || 0) + s, at);
      const row = Math.floor(at[1]), col = Math.floor(at[0]);
      if (row === lastRow && col === lastCol) continue;
      lastRow = row; lastCol = col;
      const key = `${row}:${col}`;
      if (!crossings.has(key) || seen.has(key)) continue;
      seen.set(key, s - half);
    }
    seen.forEach((ahead, key) => out.push({ v: t.v, key, ahead }));
  });
  return out;
}

function updateLightRailCrossings(about) {
  const lights = new Map();
  about.forEach(({ v, key, ahead }) => {
    let light = ahead <= LRT_CROSSING.red ? 'red' : 'amber';
    // a set waiting at a station by the crossing holds nothing until it is about to go (amber then),
    // unless it stands on it
    if (v.dwellLeft > 0 && ahead > LRT_CROSSING.onIt) {
      if (v.dwellLeft > LRT_CROSSING.departing) return;
      light = 'amber';
    }
    if (lights.get(key) !== 'red') lights.set(key, light);
  });
  if (typeof setLightRailCrossingLights === 'function') setLightRailCrossingLights(lights);
}

// The crossing a road vehicle is on, past its stop line, or null (Norton, 2026-11-28: 有陣時路口比較
// 複雜，啲車會卡住). One waiting at the red had its middle a hair into the crossing's tile, and was
// counted as on it: the set waited for it, the light stayed red for the set, the car waited for the
// light - every set and the roads round its crossings stood still for good. Now: on it when its nose
// (going in) or its tail (leaving) is over the track - one at the stop line never is.
const LRT_TRACK_ZONE = 0.3;   // tiles from a crossing's middle a road vehicle is on its track
function lrtVehicleOnCrossing(o, crossings) {
  if (!o?.current || !o?.next || o.current.layer === 'deck' || o.next.layer === 'deck') return null;
  const p = Number.isFinite(o.renderedProgress) ? o.renderedProgress : Number(o.progress) || 0;
  const length = Number(o.model?.lengthTiles) || 0.4;
  const current = `${o.current.row}:${o.current.col}`;
  const next = `${o.next.row}:${o.next.col}`;
  // (by its ends, within LRT_TRACK_ZONE of the crossing's middle where the track runs: a bus waits
  // at its stop line by the backend's reckoning and drawn by its own, a little apart)
  if (crossings.has(current) && p - length / 2 < LRT_TRACK_ZONE) return current;
  if (crossings.has(next) && p + length / 2 > 1 - LRT_TRACK_ZONE) return next;
  return null;
}

function advanceLightRailFleet(scene, delta, amount = null) {
  const state = lrtState();
  if (!state.cars.length) { if (typeof setLightRailCrossingLights === 'function') setLightRailCrossingLights(new Map()); return; }
  if (amount === null) {
    if (typeof computeTrafficProgressAmount !== 'function') return;
    const paused = typeof isGamePaused === 'function' ? isGamePaused() : (typeof simPaused !== 'undefined' && simPaused);
    amount = computeTrafficProgressAmount(delta, paused, typeof getVehicleVisualSpeedMultiplier === 'function' ? getVehicleVisualSpeedMultiplier() : 1);
  }
  const sky = typeof getTyphoonShelterFleetClock === 'function' ? getTyphoonShelterFleetClock() : 0;
  if (!isTramRunning(sky) && typeof setLightRailCrossingLights === 'function') setLightRailCrossingLights(new Map());
  if (!(amount > 0) || !isTramRunning(sky)) return;
  const placed = [];
  const plans = new Map();
  state.lines.forEach((line) => {
    if (line.status !== 'active') return;
    const plan = getLightRailLineRoute(line, state);
    if (!plan) return;
    plans.set(line.id, plan);
    getLightRailLineSets(line, state).forEach((v) => {
      if (lrtRouteKeys.get(v) !== plan.key) {
        v.dist = ((Number(v.dist) || 0) % plan.route.length + plan.route.length) % plan.route.length;
        v.callIndex = tramNextCallIndex(plan.route, v.dist);
        lrtRouteKeys.set(v, plan.key);
      }
      const at = tramRoutePointAt(plan.route, v.dist);
      placed.push({ v, line, ...at, heading: tramAxisHeading(at.pos, at.heading, state.tracks) });
    });
  });
  const traffic = scene ? [...(scene.trafficVisualState?.vehicles || []), ...(scene.transportVisualState?.vehicles || [])]
    .map(trafficVehicleMapPoint).filter(Boolean) : [];
  // the level crossings: their lights from where the sets are; and a set waits short of one with a
  // vehicle still on it (it had a green when it went in)
  const crossings = new Set(typeof getLightRailCrossings === 'function' ? getLightRailCrossings().map((x) => `${x.row}:${x.col}`) : []);
  const about = lrtCrossingsAbout(placed, plans, crossings);
  updateLightRailCrossings(about);
  const occupied = new Set();
  if (crossings.size && scene) {
    [...(scene.trafficVisualState?.vehicles || []), ...(scene.transportVisualState?.vehicles || [])].forEach((o) => {
      const k = lrtVehicleOnCrossing(o, crossings);
      if (k) occupied.add(k);
    });
  }
  placed.forEach((t) => {
    const plan = plans.get(t.line.id);
    const gap = t.traffic ? LIGHT_RAIL_SERVICE.streetGapTiles : LIGHT_RAIL_SERVICE.reservedGapTiles;
    const moved = stepTram(t.v, plan.route, amount * (t.traffic ? 1 : LIGHT_RAIL_SERVICE.reservedSpeed), {
      blocked: () => {
        if (occupied.size && about.some((a) => a.v === t.v && occupied.has(a.key) && a.ahead > 0 && a.ahead < LRT_CROSSING.carWait)) return true;
        // the set ahead on the same track (its middle, past both halves and its second car, and a gap)
        if (placed.some((o) => o !== t && tramBlockedBy(t.pos, t.heading, o.pos, o.heading,
          lrtSetHalf(t.v) + lrtSetHalf(o.v) + gap, 0.15, String(o.v.id) < String(t.v.id)))) return true;
        // on the road: the traffic ahead, as a tram waits for it
        if (t.traffic && traffic.some((o) => tramBlockedBy(t.pos, t.heading, o.pos, o.heading, TRAM_SERVICE.trafficSpacingTiles + lrtSetHalf(t.v) - 0.3))) return true;
        return false;
      },
      limit: () => {
        if (!t.traffic || !scene || typeof getTrafficSignalHoldProgress !== 'function') return null;
        const leg = tramAsTrafficLeg(t.pos, t.heading);
        const hold = getTrafficSignalHoldProgress(scene, leg.current, leg.next, leg.progress, TRAM_SERVICE.headwayFactor);
        return hold === null ? null : hold - leg.progress;
      },
      onCall: (call) => lightRailCallAt(state, t.line, t.v, plan.route, call, plan.stops),
    });
    t.v.tilesThisMonth += moved;
  });
}

// ── Drawing ─────────────────────────────────────────────────────────────────────────────────────────

const LRT_PX_PER_METRE = () => 10 * (TILE_WIDTH / 512);

// A map point at a height on screen: the flat ground under it (a hill's face is raised by its own
// height, which the height includes), up by the height.
function lightRailScreenAt(scene, x, y, z) {
  // (a car out past the map's edge: from its edge tile, on straight)
  const ri = typeof MAP_HEIGHT === 'number' ? Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(y))) : Math.floor(y);
  const ci = typeof MAP_WIDTH === 'number' ? Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(x))) : Math.floor(x);
  const flat = metroFlatTileCentre(scene, ri, ci);
  const p0 = isoToScreen(ci + 0.5, ri + 0.5), p1 = isoToScreen(x, y);
  return { x: flat.x + p1.x - p0.x, y: flat.y + p1.y - p0.y - z * LRT_PX_PER_METRE() };
}

// Which picture a car shows, its way on screen given (sdx, sdy): the diagonal views (rise / fall) on
// the X and Y track, side on (horiz) and end on (vert) on the 45-degree diagonals.
function lightRailViewOf(sdx, sdy) {
  const r = Math.abs(sdy) / Math.max(1e-6, Math.abs(sdx));
  if (r < 0.25) return 'horiz';
  if (r > 2) return 'vert';
  return sdx * sdy > 0 ? 'fall' : 'rise';
}

// A design's pictures (light-rail-art.js), the default design's for one it does not have.
function lightRailDesignArt(designId) {
  if (typeof LIGHT_RAIL_ART === 'undefined') return null;
  const fallback = typeof LIGHT_RAIL_DEFAULT_DESIGN === 'string' ? LIGHT_RAIL_DEFAULT_DESIGN : LIGHT_RAIL_DESIGNS[0].id;
  return LIGHT_RAIL_ART[designId] || LIGHT_RAIL_ART[fallback] || null;
}

// A car's art and its lamps: `trailer` a pair's second car (coupled back to back, facing the other
// way); `pair` it is one of two; `design` its design. lamps: [{ at: [x, y] art px, red }].
// `mirrored`: drawn left for right (Norton 2026-12-06: 輕鐵只有一邊有門 - the doors are on a car's left, so
// a pair's second car, facing the other way, is mirrored to have them on the same side as the first; and
// a set just reversed at a terminus keeps them to the kerb it came in by). A mirrored car's picture is
// the one for its way mirrored across the screen (rise and fall swapped, its tilt the other end), drawn
// with its x scale negative - so `mirrored` comes back true, its anchor and lamps as the art has them.
function lightRailCarPicture(view, sdx, sdy, trailer, pair, tilt, design = null, mirrored = false) {
  if (mirrored) {
    const other = view === 'rise' ? 'fall' : view === 'fall' ? 'rise' : view;
    const otherTilt = tilt === 'r' ? 'l' : tilt === 'l' ? 'r' : tilt;
    return { ...lightRailCarPicture(other, -sdx, sdy, trailer, pair, otherTilt, design, false), mirrored: true };
  }
  const arts = lightRailDesignArt(design);
  if (!arts) return { art: null, lamps: [], mirrored: false };
  const lamp = (art, which, red) => (art[which] || []).map((at) => ({ at, red }));
  if (view === 'horiz') {
    // its cab to the right when it runs right (a trailer's the other way)
    const cabRight = (sdx > 0) !== trailer;
    const art = arts[cabRight ? 'horiz_right' : 'horiz_left'];
    // a single car shows both ends; a pair only its outer cab, the trailer's red
    const lamps = !pair ? [...lamp(art, 'heads', false), ...lamp(art, 'tails', true)] : lamp(art, 'heads', trailer);
    return { art, lamps, mirrored: false };
  }
  // its front seen when it runs toward the viewer (down the screen)
  const frontSeen = view === 'vert' ? sdy > 0 : (sdx > 0) === (view === 'fall');
  const facing = trailer ? !frontSeen : frontSeen;
  const base = `${view}_${facing ? 'front' : 'rear'}`;
  const art = arts[tilt && arts[`${base}_${tilt}`] ? `${base}_${tilt}` : base];
  let lamps;
  if (!pair) lamps = facing ? lamp(art, 'heads', false) : lamp(art, 'tails', true);
  else lamps = facing ? lamp(art, 'heads', trailer) : [];
  return { art, lamps, mirrored: false };
}

// A car's slices (tram-lines.js tramSlicedPieces): sorted along its picture's axis where it lies; up on
// a viaduct a little over the deck its tile is drawn with; at the ground under a viaduct, under it.
function lightRailSlicedPieces(scene, pos, view, sprite, z, heading = null, joint = null) {
  const up = z > 0.5;
  const y0 = tramSortY(pos[0], pos[1]) + TILE_HEIGHT / 2 + (up ? 0.3 : 0);
  const deck = !up && typeof metroDeckDepthOver === 'function' ? metroDeckDepthOver(scene, sprite.x, sprite.y) : null;
  // Up on a ramp or a deck the car rides on top of its viaduct: the tile ahead of it, nearer the
  // viewer and drawn lifted over the tile the car is still on, cut through the car's middle where a
  // ramp meets the deck (Norton 2026-11-17: 輕鐵上橋的貼圖穿模). No viaduct tile under the car's
  // length is drawn over it.
  let floor = -Infinity;
  if (up && heading && scene.lightRailTrackSprites) {
    const reach = LRT_SET.carTiles / 2 + 0.6;
    for (let t = -reach; t <= reach + 1e-9; t += 0.25) {
      const s = scene.lightRailTrackSprites.get(`${Math.floor(pos[1] + heading[1] * t)}:${Math.floor(pos[0] + heading[0] * t)}`);
      if (s && s.__layerName === 'objectLayer') floor = Math.max(floor, s.depth + 0.02);
    }
  }
  const cap = (d) => Math.max(floor, deck != null && d > deck - 0.2 ? deck - 0.2 : d);
  const width = sprite.frame.realWidth;
  if (view === 'vert' || view === 'horiz') return [{ x0: 0, x1: width, depth: cap(getWorldDepth('object', y0)) }];
  const slope = (view === 'fall' ? 1 : -1) * TILE_HEIGHT / TILE_WIDTH;
  // (a mirrored car's x scale is negative: its picture's columns run right to left on screen)
  const left = sprite.x - sprite.displayOriginX * sprite.scaleX;
  const step = TRAM_SLICE_PX / Math.abs(sprite.scaleX);
  const out = [];
  // A pair's cars meet at `joint.x`: there their end faces touch, the far car's sticking out over the near
  // one's, and a slice is sorted by its middle - a wide last slice of the far car came out in front of a
  // narrow first one of the near car (Norton 2026-12-11, the cars coming back: the far car's end drawn
  // over the near one). The far car's slices go no nearer than the joint, the near car's no further.
  const atJoint = joint ? y0 + slope * (joint.x - sprite.x) : null;
  for (let x0 = 0; x0 < width - 0.5; x0 += step) {
    const x1 = Math.min(width, x0 + step);
    const cx = left + ((x0 + x1) / 2) * sprite.scaleX;
    let y = y0 + slope * (cx - sprite.x);
    if (atJoint != null) y = joint.near ? Math.max(y, atJoint + 0.1) : Math.min(y, atJoint - 0.1);
    out.push({ x0, x1, depth: cap(getWorldDepth('object', y)) });
  }
  return out;
}

function syncLightRailCarLamps(scene, sprite, lamps, strength) {
  const lit = strength > 0.01 && typeof ensureTrafficLightTextures === 'function' && ensureTrafficLightTextures(scene);
  const pool = sprite.__tramLamps || (sprite.__tramLamps = []);
  if (!lit || !sprite.visible) { pool.forEach((l) => l.setVisible(false)); return; }
  lamps.forEach(({ at: [lx, ly], red }, i) => {
    const key = red ? TRAFFIC_LIGHT_CONFIG.taillightTextureKey : TRAFFIC_LIGHT_CONFIG.headlightTextureKey;
    let lamp = pool[i];
    if (!lamp) {
      lamp = scene.add.image(0, 0, key);
      if (typeof addToRenderLayer === 'function') addToRenderLayer(scene, lamp, 'objectLayer');
      if (scene.worldMask) lamp.setMask(scene.worldMask);
      lamp.setBlendMode?.(typeof Phaser !== 'undefined' ? Phaser.BlendModes.ADD : 'ADD');
      pool[i] = lamp;
    } else if (lamp.texture.key !== key) lamp.setTexture(key);
    lamp.setPosition(sprite.x + (lx - sprite.displayOriginX) * sprite.scaleX, sprite.y + (ly - sprite.displayOriginY) * sprite.scaleY);
    const scale = (red ? TRAM_LAMP_SCALE.tail : TRAM_LAMP_SCALE.head) * 0.8 * (TILE_WIDTH / 100);
    lamp.setScale(scale).setDepth(tramPieceDepthAt(sprite, lamp.x) + 0.02).setAlpha(Math.min(1, strength)).setVisible(true);
  });
  pool.slice(lamps.length).forEach((l) => l.setVisible(false));
}

function lightRailStationTextures() {
  if (typeof LIGHT_RAIL_STATION_ART === 'undefined') return [];
  return ['rise', 'fall'].flatMap((v) => ['base', 'front', 'base_lit', 'front_lit'].map((n) => LIGHT_RAIL_STATION_ART[v][n]).filter(Boolean));
}

// The pictures the city needs: the stations', and the cars' of each design it runs - only those (seven
// designs of sixteen pictures each would be a phone's memory for nothing). Checked once a design.
function lightRailArtLoaded(scene) {
  if (typeof LIGHT_RAIL_ART === 'undefined') return false;
  if (!scene.__lightRailStationArtReady) {
    if (!lightRailStationTextures().every((a) => scene.textures.exists(a.key))) return false;
    scene.__lightRailStationArtReady = true;
  }
  const ready = scene.__lightRailDesignsReady || (scene.__lightRailDesignsReady = new Set());
  const cars = lrtState().cars;
  for (let i = 0; i < cars.length; i++) {
    const id = lightRailDesignOf(cars[i]).id;
    if (ready.has(id)) continue;
    const art = lightRailDesignArt(id);
    if (!art || !Object.values(art).every((a) => scene.textures.exists(a.key))) return false;
    ready.add(id);
  }
  return true;
}

function lightRailArtWanted() {
  const designs = new Set(lrtState().cars.map((v) => lightRailDesignOf(v).id));
  return [...[...designs].flatMap((id) => Object.values(lightRailDesignArt(id) || {})), ...lightRailStationTextures()];
}

function loadLightRailArt(scene) {
  if (typeof LIGHT_RAIL_ART === 'undefined' || scene.__lightRailArtLoading) return;
  const all = lightRailArtWanted().filter((a) => a && !scene.textures.exists(a.key));
  if (!all.length) return;
  scene.__lightRailArtLoading = true;
  all.forEach((a) => scene.load.image(a.key, typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(a.path) : a.path));
  scene.load.once('complete', () => { scene.__lightRailArtLoading = false; scene.__lightRailStationSignature = null; });
  scene.load.start();
}

function updateLightRailCars(scene) {
  const state = lrtState();
  if (!scene.lightRailCarSprites) scene.lightRailCarSprites = new Map();
  scene.lightRailTrafficLeaders = [];
  if (!state.lines.length && !scene.lightRailCarSprites.size) return;
  const sky = typeof getTyphoonShelterFleetClock === 'function' ? getTyphoonShelterFleetClock() : 0;
  const env = lightRailMapEnv();
  const strength = typeof getRuntimeTrafficLightStrength === 'function' ? getRuntimeTrafficLightStrength(scene) : 0;
  const seen = new Set();
  // (a line off the map: a car out past the edge at its edge tile's height)
  const heightAt = (x, y, off) => {
    const [hx, hy] = off && typeof clampStreetRailPoint === 'function' ? clampStreetRailPoint(x, y) : [x, y];
    return lightRailHeightAt(hx, hy, state, env);
  };
  const draw = (v, line, plan, k) => {
    const trailer = k === 1;
    const at = lrtCarPointAt(plan.route, v, k);
    const [x, y] = at.pos;
    const heading = tramAxisHeading(at.pos, at.heading, state.tracks);
    const z = heightAt(x, y, plan.offMap);
    const p0 = isoToScreen(x, y), p1 = isoToScreen(x + heading[0], y + heading[1]);
    const sdx = p1.x - p0.x, sdy = p1.y - p0.y;
    const view = lightRailViewOf(sdx, sdy);
    // on a ramp: tilted, the end to the right raised or lowered
    let tilt = null;
    if (view === 'rise' || view === 'fall') {
      const zf = heightAt(x + heading[0] * 0.4, y + heading[1] * 0.4, plan.offMap);
      const zb = heightAt(x - heading[0] * 0.4, y - heading[1] * 0.4, plan.offMap);
      const rise = sdx > 0 ? zf - zb : zb - zf;
      if (rise > 0.5) tilt = 'r'; else if (rise < -0.5) tilt = 'l';
    }
    // doors to the kerb: a pair's second car mirrored, and either car mirrored again while the set, just
    // reversed, is still on the track it came in on (lightRailCarPicture)
    const mirrored = trailer !== Boolean(at.turned);
    const { art, lamps } = lightRailCarPicture(view, sdx, sdy, trailer, v.cars === 2, tilt, lightRailDesignOf(v).id, mirrored);
    if (!art || !scene.textures.exists(art.key)) return;
    const id = `${v.id}#${k}`;
    seen.add(id);
    let sprite = scene.lightRailCarSprites.get(id);
    if (!sprite) { sprite = newTramSprite(scene, art.key); scene.lightRailCarSprites.set(id, sprite); }
    if (sprite.texture.key !== art.key) sprite.setTexture(art.key);
    const p = lightRailScreenAt(scene, x, y, z);
    const scale = art.scale * TILE_WIDTH / 100;
    // (mirrored about its anchor: a negative x scale, never flipX - Phaser 3.60 places a cropped slice of a
    // flipX picture elsewhere than the whole picture's)
    sprite.setOrigin(art.anchor[0] / art.size[0], art.anchor[1] / art.size[1]).setScale(mirrored ? -scale : scale, scale);
    sprite.setPosition(p.x, p.y).setVisible(true);
    sprite.__nightGround = false;
    if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
    // a pair: where its two cars meet (on screen), the far car's end face tucked behind the near car
    let joint = null;
    if (v.cars === 2) {
      const o = lrtCarPointAt(plan.route, v, 1 - k).pos;
      const po = lightRailScreenAt(scene, o[0], o[1], heightAt(o[0], o[1], plan.offMap));
      joint = { x: (p.x + po.x) / 2, near: p.y > po.y };
    }
    applyTramPieces(scene, sprite, lightRailSlicedPieces(scene, at.pos, view, sprite, z, heading, joint));
    syncLightRailCarLamps(scene, sprite, lamps, strength);
    // (a line off the map: faded out at the edge, and back in - street-rail-off-map.js)
    if (typeof fadeStreetRailSprite === 'function') fadeStreetRailSprite(sprite, plan.offMap ? getStreetRailEdgeFade(at.pos) : 1);
    // on a narrow road: a set the traffic queues behind (as a tram, tram-lines.js updateTramVehicles) -
    // by its middle, kept clear of by its half
    if (k === v.cars - 1 && at.traffic) {
      const mid = v.cars === 2 ? tramRoutePointAt(plan.route, Number(v.dist) || 0) : at;
      const leg = tramAsTrafficLeg(mid.pos, tramAxisHeading(mid.pos, mid.heading, state.tracks));
      const headwayFactor = TRAM_SERVICE.headwayFactor + (lrtSetHalf(v) - 0.3) / ((typeof TRAFFIC_VISUAL_CONFIG !== 'undefined' && TRAFFIC_VISUAL_CONFIG.minimumHeadwayTiles) || 0.65);
      scene.lightRailTrafficLeaders.push({ ...leg, renderedProgress: leg.progress, model: { headwayFactor, category: 'tram' }, tram: true });
    }
  };
  if (isTramRunning(sky)) {
    state.lines.forEach((line) => {
      if (line.status !== 'active') return;
      const plan = getLightRailLineRoute(line, state);
      if (!plan) return;
      getLightRailLineSets(line, state).forEach((v) => { for (let k = 0; k < v.cars; k++) draw(v, line, plan, k); });
    });
  }
  scene.lightRailCarSprites.forEach((sprite, id) => {
    if (seen.has(id)) return;
    destroyTramSprite(sprite);
    scene.lightRailCarSprites.delete(id);
  });
}

// The stations (scripts/prepare-light-rail-station-assets.py, Norton's 豐年路 render): its far platform
// and the passengers' crossing (base) behind every car on its tracks, its near platform (front) in front
// of them all - each layer sorted past the cars it may overlap - and their tube lights at night.
function syncLightRailStations(scene) {
  if (!scene.lightRailStationSprites) scene.lightRailStationSprites = new Map();
  if (typeof LIGHT_RAIL_STATION_ART === 'undefined') return;
  const state = lrtState();
  const turn = typeof mapRotation === 'number' ? mapRotation : 0;
  // (a street station's shelters are the tram stop's: loaded the first time one is needed)
  const stopArtMissing = state.stations.some((s) => s.street) && typeof tramArtLoaded === 'function' && !tramArtLoaded(scene);
  if (stopArtMissing && typeof loadTramArt === 'function') loadTramArt(scene);
  const signature = `${state.stations.map((s) => `${s.id}@${s.row},${s.col},${s.axis}${s.street ? 's' : ''}${s.band ? 'b' : ''}`).join('|')}#${turn}#${scene.offsetX},${scene.offsetY}#${stopArtMissing}`;
  const strength = Math.max(0, Math.min(1, Number(scene.buildingLightStrength) || 0));
  if (scene.__lightRailStationSignature !== signature) {
    scene.__lightRailStationSignature = signature;
    const wanted = new Set();
    const env = lightRailMapEnv();
    state.stations.forEach((st) => {
      if (st.street) { if (!stopArtMissing) syncLightRailStreetStation(scene, st, wanted); return; }
      const along = st.axis === 'ns' ? [0, 1] : [1, 0];
      const across = st.axis === 'ns' ? [1, 0] : [0, 1];
      const cx = st.col + 0.5, cy = st.row + 0.5;
      const a0 = isoToScreen(cx, cy), a1 = isoToScreen(cx + along[0], cy + along[1]);
      const view = (a1.x - a0.x) * (a1.y - a0.y) > 0 ? 'fall' : 'rise';
      const art = LIGHT_RAIL_STATION_ART[view];
      // (the depths of the cars it may overlap: on both tracks, a car's length past each end)
      const reach = LIGHT_RAIL_STATION_ART.platformTiles / 2 + LRT_SET.carTiles;
      const depths = [];
      [-0.1125, 0.1125].forEach((t) => [-reach, 0, reach].forEach((k) => depths.push(tramDepthAt(cx + across[0] * t + along[0] * k, cy + across[1] * t + along[1] * k))));
      const p = lightRailScreenAt(scene, cx, cy, lightRailHeightAt(cx, cy, state, env));
      [['base', Math.min(...depths) - 0.6], ['front', Math.max(...depths) + 0.6]].forEach(([layer, depth]) => {
        [layer, `${layer}_lit`].forEach((name) => {
          const tex = art[name];
          if (!tex || !scene.textures.exists(tex.key)) return;
          const id = `${st.id}|${name}`;
          wanted.add(id);
          let sprite = scene.lightRailStationSprites.get(id);
          if (!sprite) {
            sprite = newTramSprite(scene, tex.key);
            if (name.endsWith('_lit')) sprite.setBlendMode?.(typeof Phaser !== 'undefined' ? Phaser.BlendModes.ADD : 'ADD');
            scene.lightRailStationSprites.set(id, sprite);
          } else if (sprite.texture.key !== tex.key) sprite.setTexture(tex.key);
          sprite.setOrigin(art.anchor[0] / art.size[0], art.anchor[1] / art.size[1]).setScale(art.scale * TILE_WIDTH / 100)
            .setPosition(p.x, p.y).setDepth(depth + (name.endsWith('_lit') ? 0.01 : 0));
          sprite.__lrtLit = name.endsWith('_lit');
          sprite.__nightGround = !sprite.__lrtLit;
          if (!sprite.__lrtLit && typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
        });
      });
    });
    scene.lightRailStationSprites.forEach((sprite, id) => {
      if (wanted.has(id)) return;
      sprite.__tramLit?.destroy();
      sprite.destroy();
      scene.lightRailStationSprites.delete(id);
    });
  }
  // (the tube lights come on with the buildings' windows)
  scene.lightRailStationSprites.forEach((sprite) => {
    if (sprite.__lrtStopArt) {
      if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
      if (typeof syncTramStopLight === 'function') syncTramStopLight(scene, sprite, sprite.__lrtStopArt, Number(scene.buildingLightStrength) || 0);
    } else if (sprite.__lrtLit) sprite.setAlpha(strength).setVisible(strength > 0.01);
    else if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
  });
}

// A street station (light-rail.js whyNotLightRailStreetStationAt): the tram stop's two shelters either
// side of its track's middle - on the reservation, or on the pavements - each boarding toward the track,
// as tram-lines.js syncTramStops draws them.
function syncLightRailStreetStation(scene, st, wanted) {
  const off = st.band ? TRAM_STOP_OFFSET.reservation : TRAM_STOP_OFFSET.kerb;
  const along = st.axis === 'ns' ? [0, 1] : [1, 0];
  const across = st.axis === 'ns' ? [1, 0] : [0, 1];
  const cx = st.col + (st.band && st.axis === 'ns' ? 1 : 0.5), cy = st.row + (st.band && st.axis === 'ew' ? 1 : 0.5);
  const a0 = isoToScreen(cx, cy), a1 = isoToScreen(cx + along[0], cy + along[1]);
  const fall = (a1.x - a0.x) * (a1.y - a0.y) > 0;
  [-1, 1].forEach((sg) => {
    const x = cx + across[0] * off * sg, y = cy + across[1] * off * sg;
    const f0 = isoToScreen(x, y), f1 = isoToScreen(x - across[0] * sg, y - across[1] * sg);
    const front = f1.y > f0.y;
    const art = TRAM_ART[front ? 'stop_front' : 'stop_back'];
    const id = `${st.id}|stop${sg}`;
    wanted.add(id);
    let sprite = scene.lightRailStationSprites.get(id);
    if (!sprite) { sprite = newTramSprite(scene, art.key); scene.lightRailStationSprites.set(id, sprite); }
    if (sprite.texture.key !== art.key) sprite.setTexture(art.key);
    // (placed as the cars are, on the ground's height: tramScreenAt left it a tile off on raised land)
    const p = lightRailScreenAt(scene, x, y, lightRailHeightAt(x, y, lrtState(), lightRailMapEnv()));
    sprite.setFlipX(!fall).setOrigin(fall ? art.anchor[0] / art.size[0] : 1 - art.anchor[0] / art.size[0], art.anchor[1] / art.size[1]);
    // (the far shelter sorts at its end farthest back, the near one at its end nearest the viewer: a
    // car anywhere along the station is in front of the one and behind the other)
    const ends = [-0.5, 0.5].map((k) => tramDepthAt(x + along[0] * k, y + along[1] * k));
    sprite.setScale(art.scale * TILE_WIDTH / 100).setPosition(p.x, p.y).setDepth(front ? Math.min(...ends) : Math.max(...ends));
    sprite.__nightGround = true;
    sprite.__lrtStopArt = art;
  });
}

function updateLightRailService(scene, delta = 16) {
  if (!scene?.add || typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.lightRail) return;
  const state = lrtState();
  if (!state.stations.length && !state.lines.length && !scene.lightRailStationSprites?.size && !scene.lightRailCarSprites?.size) {
    scene.lightRailTrafficLeaders = [];
    return;
  }
  advanceLightRailFleet(scene, delta);
  if (!lightRailArtLoaded(scene)) { loadLightRailArt(scene); return; }
  syncLightRailStations(scene);
  updateLightRailCars(scene);
}

// The light rail's part in carrying a line off the map (street-rail-off-map.js).
if (typeof registerStreetRailMode === 'function') {
  registerStreetRailMode('lightRail', {
    state: () => lrtState(),
    available: () => typeof getTransportExpansionState === 'function' && Boolean(getTransportExpansionState()?.lightRail)
      && Object.keys(lrtState().tracks).length > 0,
    closed: () => lrtCompanyClosed(),
    ids: (line) => line.stationIds,
    stop: (id, state) => getLightRailStationById(id, state),
    getDraft: () => lightRailLineDraft,
    setDraft: (draft) => { lightRailLineDraft = draft; },
    reaches: (stations, offMap) => { const route = buildLightRailOffMapRoute(stations, offMap); return route.code ? null : route; },
    spend: (amount) => lrtSpend(amount),
    costPerTile: (offMap) => lightRailOffMapCostPerTile(offMap),
    maxLines: LIGHT_RAIL_SERVICE.maxLines,
    createLine: (first) => createLightRailLine([first.id]),
    buyFirst: (line) => buyLightRailCar(line.id).ok,
    changed: () => { lightRailNetworkRevision += 1; },
    announce: (line) => announceLightRailLineOpened(line),
    renumber: (line) => numberLightRailLine(line, lrtState()),
    exits: () => listStreetRailExits(lrtState().tracks, MAP_WIDTH, MAP_HEIGHT, lightRailReservationPartner),
    stamp: () => `${lightRailNetworkRevision}|${lrtNetworkStamp()}`,
    route: (line, state) => getLightRailLineRoute(line, state),
    cycleMinutes: (route) => lightRailRoundTripMinutes(route),
    capacity: (line, state) => getLightRailLineSets(line, state).reduce((sum, v) => sum + lightRailSetCapacity(v), 0),
    words: {
      max: ['lightRail.line.max', '輕鐵綫數目已經到上限。'],
      noTrack: ['lightRail.line.offMapNoTrack', '「{name}」同出區口之間冇輕鐵路軌連住（或者要掉頭先去到）：先鋪路軌。'],
      noLine: ['lightRail.exit.noLine', '未有輕鐵綫駁到呢個出區口：起輕鐵站，用輕鐵路軌駁到呢格，開好條綫再撳呢個 icon。'],
      titleNone: ['lightRail.exit.titleNone', '出區口：{place}。用輕鐵路軌將輕鐵站駁到呢度，再撳呢個 icon。'],
    },
  });
}

function getLightRailOffMapSummary() {
  return typeof getStreetRailOffMapSummary === 'function' ? getStreetRailOffMapSummary('lightRail') : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LIGHT_RAIL_SERVICE, LRT_SET, LRT_CROSSING, LIGHT_RAIL_DESIGNS, getLightRailDesign, lightRailDesignOf, lightRailSetCapacity, lightRailViewOf, lightRailCarPicture, lrtSetHalf, lrtCarOffset, lrtCarPointAt, lrtJustTurned, lrtCrossingsAbout, lrtVehicleOnCrossing, lightRailCall };
}
