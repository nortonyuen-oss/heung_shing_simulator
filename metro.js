// 地鐵 (docs/metro-design.md), phase 1: underground. The transport company builds stations - a
// 1 x 1 entrance by a road - and lines between them, buys trains and takes fares by distance. The
// tunnels run straight from station to station under anything, the sea too, so nothing is drawn on
// the ground but the entrances; in Transport Mode the lines, stations and trains are drawn over the
// map. As with the Star Ferry (ferry.js) the state lives in the transport company's (`metro`), and
// a train's place is worked out from the clock: nothing moving is stored.

const METRO = Object.freeze({
  // a line pays back in about a year (a double-decker takes 17 months): docs/metro-design.md §5
  stationCost: 15000,
  stationMonthlyUpkeep: 100,
  tunnelCostPerLandTile: 300,
  tunnelCostPerSeaTile: 700,
  catchmentRadius: 10,         // 200 m: people walk further to the MTR than to a bus stop (5)
  boardingShare: 4,            // times a bus stop's daily share
  trainPrice: 5000,
  trainCapacity: 1500,
  speedTilesPerMinute: 4,      // a bus does 1.33 on the road
  dwellMinutes: 1,
  trainMonthlyUpkeep: 150,
  tileRunningCost: 0.004,
  // by distance, as the MTR's: on boarding, and for every tile ridden (company dollars)
  // (Norton, 2026-11-07: x8 - at 0.05 / 0.002 a good line downtown never paid its trains; now about
  // three years to pay back, fares and property together)
  fareBase: 0.40,
  farePerTile: 0.016,
  maxStationsPerLine: 12,
  maxLines: 8,
  maxTrainsPerLine: 10,
  unlockPopulation: 30000,
  // the government's capital for the railway when it opens to the company (as it founded the MTR):
  // enough for a first short line
  foundingGrant: 80000,
  // trains run from 06:00 to 01:00 (sky minutes of the day)
  serviceFromMinute: 6 * 60,
  serviceToMinute: 60,
  // a train this often or better is a full service (getMetroLineQuality)
  fullServiceHeadwayMinutes: 10,
  landValueBonusMax: 0.15,     // a bus stop's is 0.08
  trafficReliefMax: 0.4,       // a bus route's is 0.25
  // 鐵路加物業 (docs/metro-phase2-design.md §2): the company's share of the rise in land value round
  // its stations, each month - a building's rise x its level x its tiles x this - rising to the full
  // over a station's first year of trains, and at most so much a station
  propertyRatePerTile: 40,
  propertyRampMonths: 12,
  propertyStationCap: 2000,
  // 轉車站 (§3): a station's riders grow with what the network reaches past its own lines, to half again
  networkBoostMax: 0.5,
  // (Norton 2026-11-04, §4.2) in a big city a station's riders grow slowly past what a station in
  // the phase-1 test city drew in a day - a line there paid back in about a year, in 太子 in a month -
  // and the property income grows with the city, to three times at 360,000 people
  ridershipKneePerDay: 750,
  ridershipExponent: 0.1,
  propertyCityScaleFrom: 40000,
  propertyCityScaleMax: 3,
});

// The MTR's line colours: 荃灣綫, 港島綫, 觀塘綫, 東涌綫, 將軍澳綫, 南港島綫, 屯馬綫, 東鐵綫
const METRO_LINE_COLORS = Object.freeze(['#e2231a', '#0075c2', '#00a040', '#f38b00', '#7d499d', '#b5bd00', '#923011', '#5eb7e8']);
const METRO_DIRS = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });

// 地鐵車款 (Norton 2026-12-25: 可揀車款，參考現在輕鐵的選擇方式): each train its own design, picked from a
// buying list (metro-ui.js) as the 輕鐵's are. The first two are the old M-Train and the 東鐵 黃頭 (the
// line liveries a train had before: METRO's figures, so a city's trains cost and carry as they did);
// the 機場快綫 is rendered in Blender (metro-train-art-ael.js), the rest are from Norton's sheets
// (metro-train-art-hybrid.js). Older ones cheaper to buy, newer ones cheaper to run; the airport and
// Disney trains carry fewer (seats and luggage room).
const METRO_TRAIN_DESIGNS = Object.freeze([
  Object.freeze({ id: 'm', year: 1979, capacity: METRO.trainCapacity, price: METRO.trainPrice, upkeep: METRO.trainMonthlyUpkeep }),
  Object.freeze({ id: 'k', year: 1982, capacity: METRO.trainCapacity, price: METRO.trainPrice, upkeep: METRO.trainMonthlyUpkeep }),
  Object.freeze({ id: 'mtrain', year: 1998, capacity: 1500, price: 5200, upkeep: 145 }),
  Object.freeze({ id: 'tcl', year: 1998, capacity: 1550, price: 6000, upkeep: 140 }),
  Object.freeze({ id: 'ael', year: 1998, capacity: 1100, price: 6500, upkeep: 140 }),
  Object.freeze({ id: 'sp1900', year: 2001, capacity: 1600, price: 6000, upkeep: 135 }),
  Object.freeze({ id: 'ktrain', year: 2002, capacity: 1550, price: 6000, upkeep: 135 }),
  Object.freeze({ id: 'disney', year: 2005, capacity: 1200, price: 5500, upkeep: 140 }),
  Object.freeze({ id: 'ctrain', year: 2011, capacity: 1550, price: 6500, upkeep: 125 }),
  Object.freeze({ id: 'strain', year: 2016, capacity: 1650, price: 7000, upkeep: 120 }),
  Object.freeze({ id: 'rtrain', year: 2021, capacity: 1650, price: 7500, upkeep: 115 }),
  Object.freeze({ id: 'qtrain', year: 2022, capacity: 1600, price: 7500, upkeep: 110 }),
]);

// The design last bought: a new line's first train is one too.
let metroLastDesignId = METRO_TRAIN_DESIGNS[0].id;

function isMetroTrainDesign(id) {
  return METRO_TRAIN_DESIGNS.some((d) => d.id === id);
}

function getMetroTrainDesign(id) {
  return METRO_TRAIN_DESIGNS.find((d) => d.id === id) || METRO_TRAIN_DESIGNS[0];
}

function metroTrainDesignOf(v) {
  return getMetroTrainDesign(v && v.design);
}

function metroT(key, fallback, vars = {}) {
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  if (typeof t !== 'function') return fill(fallback);
  const out = t(key, vars);
  return out && out !== key ? out : fill(fallback);
}

// ── State ─────────────────────────────────────────────────────────────────────

function normalizeMetroState(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const num = (x, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
  const queue = (x) => Math.max(0, Math.min(99999, num(x)));
  const queues = (raw) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {})
    .map(([k, v]) => [String(k).slice(0, 40), queue(v)]).filter(([, v]) => v > 0));
  const stations = (Array.isArray(src.stations) ? src.stations : []).map((s) => {
    const row = Math.floor(num(s?.row, NaN)); const col = Math.floor(num(s?.col, NaN));
    if (!s?.id || !Number.isFinite(row) || !Number.isFinite(col)) return null;
    return {
      id: String(s.id).slice(0, 40), row, col,
      facing: METRO_DIRS[s.facing] ? s.facing : 's',
      // 第三期: a platform on the surface track (metro-surface-lines.js), along `axis`, not an entrance
      ...(s.surface === true ? {
        surface: true, axis: s.axis === 'we' ? 'we' : 'ns',
        ...(s.elevated === true ? { elevated: true, island: true } : {}),
        // phase 4: in a tunnel, its entrance on the ground over the middle tile
        ...(s.underground === true && s.elevated !== true ? { underground: true } : {}),
      } : {}),
      name: String(s.name || '').slice(0, 40),
      // named after its place until the player renames it (transit-station-names.js)
      ...((typeof isTransitStationAutoNamed === 'function' ? isTransitStationAutoNamed('metro', s) : s?.autoName === true) ? { autoName: true } : {}),
      // its queue for each line that calls (fractional, so a quiet station's few riders an hour
      // still add up), and of those the riders come from another line, who have paid to board
      waitingByLine: queues(s.waitingByLine),
      transferByLine: queues(s.transferByLine),
      // (phase 1 kept one queue: it goes to the station's line below)
      legacyWaiting: queue(s.waiting),
      // months with trains calling (for the rise in land value) and last month's property income
      servedMonths: Math.max(0, Math.floor(num(s.servedMonths))),
      lastPropertyIncome: Math.max(0, Math.round(num(s.lastPropertyIncome))),
    };
  }).filter(Boolean);
  const stationIds = new Set(stations.map((s) => s.id));
  const lines = (Array.isArray(src.lines) ? src.lines : []).map((l, i) => {
    const ids = (Array.isArray(l?.stationIds) ? l.stationIds : []).map(String).filter((id) => stationIds.has(id));
    // 區外站 (docs/region-transit-design.md): a line's far end off the map, past its last station (a
    // surface line's through the edge tile its track leaves by - §15)
    const offMap = normalizeMetroOffMap(l?.offMap, queues);
    if (!l?.id || ids.length < (offMap ? 1 : 2)) return null;
    return {
      id: String(l.id).slice(0, 40),
      name: String(l.name || '').slice(0, 40),
      color: typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : METRO_LINE_COLORS[i % METRO_LINE_COLORS.length],
      stationIds: ids.slice(0, METRO.maxStationsPerLine),
      status: l.status === 'suspended' ? 'suspended' : 'active',
      // 第三期: runs on the surface track between surface stations (metro-surface-lines.js)
      ...(l.surface === true ? { surface: true } : {}),
      ...(offMap ? { offMap } : {}),
      // 環狀綫 (Norton 2026-12-15): on from its last station round to its first (isMetroLineCircular);
      // `loopTunnel` the two stations the tunnel closing an underground one was dug between (paid once)
      ...(l.circular === true && !offMap ? { circular: true } : {}),
      ...(typeof l.loopTunnel === 'string' && /^[^>]{1,40}>[^>]{1,40}$/.test(l.loopTunnel) ? { loopTunnel: l.loopTunnel } : {}),
      // its opening news (香城討論區) still to come - only a line drawn since that began; older ones
      // count as told, so a load does not fill the forum
      ...(l.newsPending === true ? { newsPending: true } : {}),
      monthToDatePassengers: Math.max(0, Math.floor(num(l.monthToDatePassengers))),
      monthToDateRevenue: Math.max(0, num(l.monthToDateRevenue)),
      // of the riders boarding, those changing from another line at a 轉車站
      monthToDateTransfers: Math.max(0, num(l.monthToDateTransfers)),
      monthToDateOffMapPassengers: Math.max(0, num(l.monthToDateOffMapPassengers)),
      history: (Array.isArray(l.history) ? l.history : []).slice(-24).map((h) => ({
        year: Math.floor(num(h?.year)), month: Math.floor(num(h?.month)),
        passengers: Math.max(0, Math.floor(num(h?.passengers))),
        transfers: Math.max(0, Math.floor(num(h?.transfers))),
        offMapPassengers: Math.max(0, Math.floor(num(h?.offMapPassengers))),
        revenue: num(h?.revenue), cost: num(h?.cost), net: num(h?.net),
      })),
    };
  }).filter(Boolean);
  const lineIds = new Set(lines.map((l) => l.id));
  stations.forEach((station) => {
    const legacy = station.legacyWaiting;
    delete station.legacyWaiting;
    [station.waitingByLine, station.transferByLine].forEach((map) => Object.keys(map).forEach((k) => { if (!lineIds.has(k)) delete map[k]; }));
    if (legacy > 0 && !Object.keys(station.waitingByLine).length) {
      const line = lines.find((l) => l.stationIds.includes(station.id));
      if (line) station.waitingByLine[line.id] = legacy;
    }
    Object.keys(station.transferByLine).forEach((k) => {
      station.transferByLine[k] = Math.min(station.transferByLine[k], station.waitingByLine[k] || 0);
    });
  });
  // (a train from before the designs (2026-12-25) takes its line's livery: 'm' the M-Train, 'k' the 黃頭,
  // 'ael' the 機場快綫)
  const liveries = new Map((Array.isArray(src.lines) ? src.lines : []).map((l) => [String(l?.id), l?.livery]));
  const trains = (Array.isArray(src.trains) ? src.trains : []).map((v) => {
    if (!v?.id || !lineIds.has(String(v.lineId))) return null;
    const livery = liveries.get(String(v.lineId));
    const design = isMetroTrainDesign(v.design) ? v.design : livery === 'k' || livery === 'ael' ? livery : 'm';
    return {
      id: String(v.id).slice(0, 40),
      lineId: String(v.lineId),
      design,
      phase: ((num(v.phase) % 1) + 1) % 1,
      aboard: Math.max(0, Math.min(getMetroTrainDesign(design).capacity, Math.floor(num(v.aboard)))),
      purchasePrice: Math.max(0, num(v.purchasePrice, getMetroTrainDesign(design).price)),
      ageMonths: Math.max(0, Math.floor(num(v.ageMonths))),
      tilesThisMonth: Math.max(0, num(v.tilesThisMonth)),
      monthToDateRevenue: Math.max(0, num(v.monthToDateRevenue)),
      lastMonthRevenue: Math.max(0, num(v.lastMonthRevenue)),
    };
  }).filter(Boolean);
  const used = trains.map((v) => Number(String(v.id).replace(/^train-/, '')) || 0);
  return {
    stations, lines, trains,
    nextId: Math.max(1, Math.floor(num(src.nextId, 1))),
    nextTrainId: Math.max(1, Math.floor(num(src.nextTrainId, 1)), ...used.map((n) => n + 1)),
    // once open, it stays open (a city that shrinks below the mark keeps its railway)
    unlocked: src.unlocked === true,
    // the government's founding capital, paid once
    foundingGrantPaid: src.foundingGrantPaid === true,
    // 地下鐵路撥款 (council-definitions.js): what is left of the government's grants, for the metro only
    grantBalance: Math.max(0, Math.round(num(src.grantBalance))),
    // 鐵路加物業: last month's property income, all stations
    lastPropertyIncome: Math.max(0, Math.round(num(src.lastPropertyIncome))),
    // 第三期 surface track (metro-surface.js): "row:col" -> the tile's TrackBits (railway-track.js)
    tracks: Object.fromEntries(Object.entries(src.tracks && typeof src.tracks === 'object' && !Array.isArray(src.tracks) ? src.tracks : {})
      .filter(([k, v]) => /^\d+:\d+$/.test(k) && Number.isInteger(v) && v > 0 && v < 64)),
    // and which of it is elevated (step 4) or underground (phase 4): "row:col" -> 'd' (the deck), a
    // deck `d${level}`, a ramp step `${1..5}${up side}`, 'u' (a tunnel), a portal's tile
    // `p${1..4}${down side}`, or a hill tunnel (OpenTTD's): `t${level}` inside, `T${level}${out}` its mouth
    trackElev: Object.fromEntries(Object.entries(src.trackElev && typeof src.trackElev === 'object' && !Array.isArray(src.trackElev) ? src.trackElev : {})
      .filter(([k, v]) => /^\d+:\d+$/.test(k) && typeof v === 'string' && /^(d\d?|[1-5][nesw]|u|p[1-4][nesw]|t\d|T\d[nesw])$/.test(v))),
  };
}

// A line's far end off the map: the district, the map edge it leaves by and the edge tile there,
// and the riders waiting out there (as a station's queues).
function normalizeMetroOffMap(raw, queues = (x) => ({ ...(x || {}) })) {
  if (!raw || typeof raw !== 'object' || !METRO_DIRS[raw.side]) return null;
  const destination = String(raw.destination || '').slice(0, 40);
  const row = Math.floor(Number(raw.row)); const col = Math.floor(Number(raw.col));
  if (!destination || !Number.isFinite(row) || !Number.isFinite(col)) return null;
  return { side: raw.side, destination, row, col, waitingByLine: queues(raw.waitingByLine), transferByLine: queues(raw.transferByLine) };
}

function getMetroState() {
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (!transport) return normalizeMetroState(null);
  if (!transport.metro) transport.metro = normalizeMetroState(null);
  return transport.metro;
}

// 地下鐵路撥款: the treasury's grant, passed by the council (council-effects.js), kept apart from the
// company's cash for the metro only.
function grantMetroFunding(amount) {
  const value = Math.max(0, Math.round(Number(amount) || 0));
  if (!value) return 0;
  getMetroState().grantBalance += value;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
  return value;
}

// What the metro builds and buys is paid from the grant first, the company's cash for the rest.
// False, and nothing spent, when the two together are not enough.
function spendMetroFunds(amount) {
  const cost = Math.max(0, Math.round(Number(amount) || 0));
  const state = getMetroState();
  const fromGrant = Math.min(state.grantBalance, cost);
  const rest = cost - fromGrant;
  if (rest > 0) {
    const spend = typeof spendTransportConstruction === 'function' ? spendTransportConstruction : null;
    if (!spend || !spend(rest)) return false;
  }
  state.grantBalance -= fromGrant;
  // the company's cash does not move while the grant pays, so say where the money came from
  if (fromGrant > 0 && typeof showToast === 'function') {
    showToast(metroT('metro.toast.paidFromGrant', '地鐵撥款支付 ${paid}{rest}，撥款餘額 ${left}。', {
      paid: fromGrant.toLocaleString(),
      rest: rest > 0 ? metroT('metro.toast.paidRest', '，公司現金支付 ${rest}', { rest: rest.toLocaleString() }) : '',
      left: state.grantBalance.toLocaleString(),
    }), 'info');
  }
  return true;
}

// Open to the transport company once the city has 30,000 people; the forum hears of it.
function isMetroUnlocked() {
  if (typeof isTransportExpansionActive === 'function' && !isTransportExpansionActive()) return false;
  const state = getMetroState();
  if (!state.unlocked) {
    if ((Number(typeof city !== 'undefined' ? city.population : 0) || 0) < METRO.unlockPopulation) return false;
    state.unlocked = true;
    announceMetroUnlocked();
  }
  payMetroFoundingGrant(state);
  return true;
}

// The government's founding capital (Norton, 2026-11-07: 政府注資), once, into the company's cash as
// the railway opens to it - and to a city whose railway opened before there was one.
function payMetroFoundingGrant(state = getMetroState()) {
  if (state.foundingGrantPaid) return false;
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (!transport?.company) return false;
  state.foundingGrantPaid = true;
  transport.company.cash = Math.round((Number(transport.company.cash) || 0) + METRO.foundingGrant);
  const text = metroT('metro.toast.foundingGrant', '政府注資 ${amount} 入運輸公司，用嚟興建第一條地鐵綫。', { amount: METRO.foundingGrant.toLocaleString() });
  if (typeof addCityNews === 'function') addCityNews(text);
  if (typeof showToast === 'function') showToast(text, 'success');
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

function announceMetroUnlocked() {
  if (typeof addForumPost !== 'function' || typeof city === 'undefined') return;
  const cityName = String(city.name || '').trim() || '香城';
  const headline = `【鐵路規劃】${cityName}人口突破三萬　運輸公司研究興建地下鐵路`;
  if (typeof addCityNews === 'function') addCityNews(headline);
  addForumPost({
    headline,
    body: [
      `${cityName}人口突破三萬，路面交通越嚟越逼。運輸公司宣佈可以開始興建地下鐵路：喺路邊起地鐵站出入口，再喺站與站之間掘隧道，連海底都可以過。`,
      '有街坊即刻問幾時有得搭：「起好之後返工唔使再喺巴士站企成個鐘。」亦有人擔心掘隧道會唔會好嘈。',
      '運輸公司表示，地鐵車費會按距離計，車站附近嘅樓價預計都會升。',
    ],
    source: 'local',
    social: { likes: 2100, laughs: 90, angry: 160, commentCount: 688, shares: 940 },
  }, { id: `metroUnlock-${city.year}`, category: '城市發展', author: '運輸公司' });
}

function getMetroStationById(id, state = getMetroState()) {
  return state.stations.find((s) => s.id === id) || null;
}

function getMetroStationAt(row, col) {
  if (typeof getTransportExpansionState !== 'function') return null;
  const transport = getTransportExpansionState();
  return transport?.metro?.stations?.find((s) => (s.row === row && s.col === col)
    // a surface station's platform runs five tiles (a 地底站's under the ground: only its entrance here)
    || (s.surface && !s.underground && typeof surfaceStationTiles === 'function' && surfaceStationTiles(s).some(([r, c]) => r === row && c === col))
    // (and a 地面站's tiles beside its track: its concourse, its far platform)
    || (typeof METRO_GROUND_STATION_ART !== 'undefined' && typeof metroGroundStationSideTiles === 'function'
      && metroGroundStationSideTiles(s).some(([r, c]) => r === row && c === col))) || null;
}

// A station's entrance stands here: no road, building or zone goes on it.
function isMetroStationTile(row, col) {
  return Boolean(getMetroStationAt(row, col));
}

function getMetroStationLine(station, state = getMetroState()) {
  return state.lines.find((l) => l.stationIds.includes(station.id)) || null;
}

function getMetroLineStations(line, state = getMetroState()) {
  return line.stationIds.map((id) => getMetroStationById(id, state)).filter(Boolean);
}

// 環狀綫: a line run one way round, from its last station on to its first - three stations or more,
// and never off the map (a line there ends out there).
const METRO_CIRCULAR_MIN_STATIONS = 3;

function isMetroLineCircular(line, stationCount = line?.stationIds?.length || 0) {
  return line?.circular === true && !line.offMap && stationCount >= METRO_CIRCULAR_MIN_STATIONS;
}

// The tunnel that closes an underground 環狀綫 between these two stations, and whether it is dug.
function metroLoopTunnelKey(last, first) {
  return `${last.id}>${first.id}`;
}

function isMetroLoopTunnelDug(line, last, first) {
  return line?.loopTunnel === metroLoopTunnelKey(last, first) || line?.loopTunnel === metroLoopTunnelKey(first, last);
}

// ── 區外站 (docs/region-transit-design.md) ─────────────────────────────────────
// A line's far end off the map stands as a stop past its last station: straight on through the
// edge tile it leaves by, as far again out there as the leg off the map (4 tiles a km, 12-60) - so
// the timetable, the fares by the tile and the trains' places come from the stops as they are.

const METRO_OFF_MAP_FADE_TILES = 2;

function getMetroOffMapLegTiles(offMap) {
  const destination = typeof getRegionDestination === 'function' ? getRegionDestination(offMap.side, offMap.destination) : null;
  return typeof getRegionTransitLegTiles === 'function' ? getRegionTransitLegTiles(destination?.km ?? 0) : 12;
}

function getMetroOffMapName(offMap) {
  const place = typeof getRegionDestinationName === 'function' ? getRegionDestinationName(offMap.destination) : offMap.destination;
  return metroT('transport.offMap.stopName', '往{place}（區外）', { place });
}

// The far end as a stop: past the edge, in line with the last station - a surface line's straight on
// from the edge tile its track leaves by, along the track imagined out there (metro-surface-lines.js).
// Pure but for the names.
function metroOffMapStop(line, last, legTiles) {
  const { offMap } = line;
  const dr = offMap.row - last.row; const dc = offMap.col - last.col;
  const length = Math.hypot(dr, dc);
  const [ur, uc] = line.surface || !(length > 1e-6) ? METRO_DIRS[offMap.side] : [dr / length, dc / length];
  return {
    id: `offmap-${line.id}`, offMap: true, name: getMetroOffMapName(offMap),
    row: offMap.row + ur * legTiles, col: offMap.col + uc * legTiles,
    edgeRow: offMap.row, edgeCol: offMap.col,
    ...(line.surface ? { surface: true, axis: ur ? 'ns' : 'we' } : {}),
    waitingByLine: offMap.waitingByLine, transferByLine: offMap.transferByLine,
  };
}

// The stops a line's trains call at, in order: its stations, then the far end off the map.
function getMetroLineStops(line, state = getMetroState()) {
  const stations = getMetroLineStations(line, state);
  if (!line?.offMap || !stations.length) return stations;
  return [...stations, metroOffMapStop(line, stations[stations.length - 1], getMetroOffMapLegTiles(line.offMap))];
}

// The edge tile a click near the map edge means (within `reach`), and that edge's side; null when none.
function getMetroEdgeExitNear(row, col, reach = 3) {
  if (typeof MAP_WIDTH === 'undefined') return null;
  let best = null;
  const consider = (side, r, c) => {
    if (Math.max(Math.abs(r - row), Math.abs(c - col)) > reach) return;
    const distance = Math.hypot(r - row, c - col);
    if (!best || distance < best.distance) best = { side, row: r, col: c, distance };
  };
  for (let i = 0; i < MAP_WIDTH; i++) { consider('n', 0, i); consider('s', MAP_HEIGHT - 1, i); }
  for (let i = 0; i < MAP_HEIGHT; i++) { consider('w', i, 0); consider('e', i, MAP_WIDTH - 1); }
  return best;
}

// How much of a train dot shows near the edge it leaves by (1 = all; 0 off the map).
function getMetroOffMapAlpha(point, side) {
  const distance = { n: point.r + 0.5, s: MAP_HEIGHT - 0.5 - point.r, w: point.c + 0.5, e: MAP_WIDTH - 0.5 - point.c }[side];
  return Math.max(0, Math.min(1, distance / METRO_OFF_MAP_FADE_TILES));
}

// The lines off the map, for the region flows (region-connections.js): last month's riders off and
// on at the far end, by destination, and what the trains can carry a month.
function getMetroOffMapSummary() {
  const summary = { mode: 'metro', lines: 0, riders: 0, capacity: 0, byDestination: {} };
  if (typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()) return summary;
  const state = getMetroState();
  state.lines.forEach((line) => {
    if (!line.offMap || line.status !== 'active') return;
    const schedule = getMetroLineSchedule(line, state);
    if (!schedule) return;
    const riders = Math.max(0, Number(line.history?.at(-1)?.offMapPassengers) || 0);
    const room = getMetroLineTrains(line, state).reduce((sum, v) => sum + metroTrainDesignOf(v).capacity, 0);
    summary.lines += 1;
    summary.riders += riders;
    // round trips in the nineteen running hours of a month's sky-day, a load each way
    summary.capacity += Math.round(room * 2 * ((19 * 60) / schedule.cycle));
    summary.byDestination[line.offMap.destination] = (summary.byDestination[line.offMap.destination] || 0) + riders;
  });
  return summary;
}

// The district a line off the map runs to (the routes window's list).
function setMetroLineOffMapDestination(lineId, destination) {
  const line = getMetroState().lines.find((l) => l.id === lineId);
  if (!line?.offMap || !destination) return false;
  line.offMap.destination = String(destination).slice(0, 40);
  metroNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

function getMetroLineTrains(line, state = getMetroState()) {
  return state.trains.filter((v) => v.lineId === line.id);
}

// Every line calling at a station: more than one makes it a 轉車站.
function getMetroStationLines(station, state = getMetroState()) {
  return state.lines.filter((l) => l.stationIds.includes(station.id));
}

// Everyone waiting at a station, for every line.
function getMetroStationWaiting(station) {
  return Object.values(station?.waitingByLine || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

/**
 * What a station reaches on the running lines: `byLine` the other stations of each line calling
 * here, `own` the most of those on one line, `network` every station it can get to changing at
 * 轉車站. Pure: `lines` are { id, stationIds, status }.
 */
function metroStationReach(stationId, lines) {
  const running = lines.filter((l) => l.status !== 'suspended' && l.stationIds.length > 1);
  const byLine = new Map();
  running.forEach((l) => { if (l.stationIds.includes(stationId)) byLine.set(l.id, new Set(l.stationIds).size - 1); });
  const seen = new Set([stationId]);
  const queue = [stationId];
  while (queue.length) {
    const here = queue.shift();
    running.forEach((l) => {
      if (!l.stationIds.includes(here)) return;
      l.stationIds.forEach((id) => { if (!seen.has(id)) { seen.add(id); queue.push(id); } });
    });
  }
  return { byLine, own: Math.max(0, ...byLine.values()), network: seen.size - 1 };
}

// How many more ride from a station for what the network reaches past its own line: half as many
// again once it reaches twice as far (docs/metro-phase2-design.md §3.2). Pure.
function metroNetworkBoost(reach) {
  if (!(reach.own > 0)) return 1;
  return 1 + METRO.networkBoostMax * Math.min(1, Math.max(0, reach.network - reach.own) / reach.own);
}

/**
 * Of those getting off line `lineId` at a station, the share changing to its other lines - as the
 * other lines reach stations this one does not - and how they split over those lines. Pure.
 * Returns { share, to: [[lineId, part]] } (the parts add to 1).
 */
function metroTransferSplit(stationId, lineId, lines) {
  const running = lines.filter((l) => l.status !== 'suspended' && l.stationIds.length > 1);
  const self = running.find((l) => l.id === lineId);
  if (!self) return { share: 0, to: [] };
  const mine = new Set(self.stationIds);
  const others = running.filter((l) => l.id !== lineId && l.stationIds.includes(stationId))
    .map((l) => [l.id, l.stationIds.filter((id) => !mine.has(id)).length])
    .filter(([, n]) => n > 0);
  const elsewhere = new Set(running.filter((l) => l.id !== lineId && l.stationIds.includes(stationId))
    .flatMap((l) => l.stationIds).filter((id) => !mine.has(id))).size;
  if (!elsewhere) return { share: 0, to: [] };
  const total = others.reduce((sum, [, n]) => sum + n, 0);
  return { share: elsewhere / (elsewhere + mine.size - 1), to: others.map(([id, n]) => [id, n / total]) };
}

// ── Stations ──────────────────────────────────────────────────────────────────

const METRO_REFUSALS = Object.freeze({
  locked: ['metro.station.locked', '城市人口要有 30,000 先可以起地鐵。'],
  outside: ['metro.station.outside', '超出地圖範圍。'],
  ground: ['metro.station.ground', '地鐵站要起喺平地上（唔可以喺水、路、斜坡或者建築上面）。'],
  noRoad: ['metro.station.noRoad', '地鐵站出入口要貼住馬路。'],
});

/**
 * Whether a station's entrance may stand at (row, col): flat open ground, a road beside it - the
 * side it faces. Pure with `ctx` { isInside, isOpenGround, isRoad }. Returns { facing } or { code }.
 */
function whyNotMetroStationAt(row, col, ctx) {
  if (!ctx.isInside(row, col)) return { code: 'outside' };
  if (!ctx.isOpenGround(row, col)) return { code: 'ground' };
  const facing = ['s', 'e', 'n', 'w'].find((d) => {
    const [dr, dc] = METRO_DIRS[d];
    return ctx.isInside(row + dr, col + dc) && ctx.isRoad(row + dr, col + dc);
  });
  return facing ? { facing } : { code: 'noRoad' };
}

function getMetroStationContext() {
  const id = (r, c) => (typeof getTileId === 'function' ? getTileId(r, c) : `${r}:${c}`);
  return {
    isInside: (r, c) => isInsideMap(r, c),
    isOpenGround: (r, c) => typeof canPlaceBuilding === 'function' && canPlaceBuilding(r, c)
      && mapData[r][c] !== ROAD && !(typeof isBridgeTile === 'function' && isBridgeTile(r, c))
      && !buildingData[id(r, c)] && !activeScene?.buildingSprites?.has(id(r, c))
      && !isMetroStationTile(r, c),
    isRoad: (r, c) => mapData[r][c] === ROAD,
  };
}

function whyNotMetroStation(row, col) {
  if (!isMetroUnlocked()) return metroT(...METRO_REFUSALS.locked);
  const res = whyNotMetroStationAt(row, col, getMetroStationContext());
  return res.code ? metroT(...METRO_REFUSALS[res.code]) : null;
}

function placeMetroStation(scene, row, col) {
  const warn = (msg) => { if (typeof showToast === 'function') showToast(msg, 'warning'); return false; };
  if (!isMetroUnlocked()) return warn(metroT(...METRO_REFUSALS.locked));
  const res = whyNotMetroStationAt(row, col, getMetroStationContext());
  if (res.code) return warn(metroT(...METRO_REFUSALS[res.code]));
  if (!spendMetroFunds(METRO.stationCost)) {
    return warn(metroT('metro.station.funds', '公司資金唔夠起地鐵站（要 ${cost}）。', { cost: METRO.stationCost.toLocaleString() }));
  }
  if (typeof removeTree === 'function') removeTree(scene, row, col);
  if (typeof removeDebris === 'function') removeDebris(scene, row, col);
  if (typeof removeZoneOverlay === 'function') removeZoneOverlay(scene, row, col);
  if (typeof zoneMap !== 'undefined' && zoneMap[row]) zoneMap[row][col] = typeof ZONE_NONE !== 'undefined' ? ZONE_NONE : 0;
  const state = getMetroState();
  const n = state.nextId++;
  state.stations.push({
    id: `station-${n}`, row, col, facing: res.facing, name: metroT('metro.station.name', '地鐵站 {n}', { n }), autoName: true,
    waitingByLine: {}, transferByLine: {}, servedMonths: 0, lastPropertyIncome: 0,
  });
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  metroNetworkRevision += 1;
  syncMetroStations(scene);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (typeof showToast === 'function') showToast(metroT('metro.station.built', '起好地鐵站。用「地鐵綫」工具由一個站撳去另一個站。'), 'success');
  return true;
}

// The bulldozer on a station: refused while a line calls at it.
function demolishMetroStationAt(scene, row, col) {
  const station = getMetroStationAt(row, col);
  if (!station) return false;
  const state = getMetroState();
  if (getMetroStationLine(station, state)) {
    if (typeof showToast === 'function') showToast(metroT('metro.station.onLine', '「{name}」仲有地鐵綫經過：先喺運輸公司路線表移走佢。', { name: station.name }), 'warning');
    return true;
  }
  state.stations = state.stations.filter((s) => s !== station);
  if (metroLineDraft?.stationIds?.includes(station.id)) metroLineDraft = null;
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  metroNetworkRevision += 1;
  syncMetroStations(scene);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// ── Lines ─────────────────────────────────────────────────────────────────────

// The tunnel between two stations: straight, under anything. Its length in tiles and how many of
// the tiles it passes under are sea. Pure with `isSea`.
function metroTunnelBetween(a, b, isSea) {
  const length = Math.hypot(b.row - a.row, b.col - a.col);
  const steps = Math.max(1, Math.ceil(length));
  let sea = 0;
  for (let k = 1; k < steps; k++) {
    const r = Math.round(a.row + (b.row - a.row) * (k / steps));
    const c = Math.round(a.col + (b.col - a.col) * (k / steps));
    if (isSea(r, c)) sea += 1;
  }
  const land = Math.max(0, steps - 1 - sea);
  return { length, sea, land, cost: Math.round(land * METRO.tunnelCostPerLandTile + sea * METRO.tunnelCostPerSeaTile) };
}

function metroIsSea(r, c) {
  return typeof isInsideMap === 'function' && isInsideMap(r, c) && mapData[r][c] === WATER;
}

// 地鐵綫: click station by station. The first two make a line (and buy its first train); each one
// after extends it; clicking the last station again ends the drawing. With nothing being drawn, a
// click on the end of a line carries that line on, anywhere else starts a new one; after 新增地鐵綫
// (`forceNew`) the first click always starts a new one. A line may call at another line's station -
// a 轉車站 (docs/metro-phase2-design.md §3.1) - but at none of its own twice.
let metroLineDraft = null;   // { lineId } of the line being drawn, { firstStationId }, or { forceNew }

function handleMetroLineClick(scene, row, col) {
  const say = (key, fallback, vars = {}, kind = 'info') => { if (typeof showToast === 'function') showToast(metroT(key, fallback, vars), kind); return kind !== 'warning'; };
  const station = getMetroStationAt(row, col);
  const state = getMetroState();
  const draftLine = metroLineDraft?.lineId ? state.lines.find((l) => l.id === metroLineDraft.lineId) : null;
  const pending = metroLineDraft?.firstStationId && !draftLine ? getMetroStationById(metroLineDraft.firstStationId, state) : null;
  if (!station) {
    // 區外站: while a line is being drawn, the map edge carries it on off the map - a line on the
    // track (地面、高架、地底路軌) through an edge tile its track leaves by (出區口)
    const drawing = draftLine || pending;
    if (drawing && (draftLine?.surface || pending?.surface)) {
      const trackExit = typeof getMetroTrackExitNear === 'function' ? getMetroTrackExitNear(row, col, 3, state) : null;
      if (trackExit) return addMetroOffMapEnd(trackExit, draftLine, pending, say);
      if (getMetroEdgeExitNear(row, col)) return say('metro.line.offMapNoExit', '路軌綫要條路軌行到地圖邊先開得出區外：撳路軌出地圖嗰格嘅出區 icon。', {}, 'warning');
    }
    const exit = drawing ? getMetroEdgeExitNear(row, col) : null;
    if (exit) return addMetroOffMapEnd(exit, draftLine, pending, say);
    return say('metro.line.pickStation', '撳一個地鐵站。', {}, 'warning');
  }

  // nothing being drawn: carry on a line that ends here, or start a new line here
  if (!draftLine && !pending) {
    // (a line off the map ends past its last station: only its first is free)
    const ending = metroLineDraft?.forceNew ? null
      : getMetroStationLines(station, state).find((l) => l.stationIds[0] === station.id || (!l.offMap && l.stationIds.at(-1) === station.id));
    if (ending?.offMap) {
      // carry on from its first station, adding stations at the front
      metroLineDraft = { lineId: ending.id, prepend: true };
      return say('metro.line.extend', '延長「{line}」：撳下一個站；再撳「{name}」完成。', { line: ending.name, name: station.name });
    }
    if (ending) {
      // carry on from this end: make it the last station
      if (ending.stationIds[0] === station.id && ending.stationIds.length > 1) ending.stationIds.reverse();
      metroLineDraft = { lineId: ending.id };
      metroNetworkRevision += 1;
      return say('metro.line.extend', '延長「{line}」：撳下一個站；再撳「{name}」完成。', { line: ending.name, name: station.name });
    }
    if (state.lines.length >= METRO.maxLines) { metroLineDraft = null; return say('metro.line.max', '地鐵綫數目已經到上限。', {}, 'warning'); }
    metroLineDraft = { firstStationId: station.id };
    return say('metro.line.pickSecond', '由「{name}」開出：撳下一個站，或者地圖邊（開去區外）。', { name: station.name });
  }

  const prepend = !!(draftLine && metroLineDraft?.prepend);
  const last = draftLine ? getMetroStationById(prepend ? draftLine.stationIds[0] : draftLine.stationIds.at(-1), state) : pending;
  if (last.id === station.id) { metroLineDraft = null; if (draftLine) announceMetroLineOpened(draftLine); return say('metro.line.done', '完成。'); }
  if (draftLine?.stationIds.includes(station.id)) {
    return say('metro.line.again', '「{line}」已經經過「{name}」：一條綫唔可以經同一個站兩次。', { line: draftLine.name, name: station.name }, 'warning');
  }
  if (draftLine && draftLine.stationIds.length >= METRO.maxStationsPerLine) {
    metroLineDraft = null;
    return say('metro.line.full', '一條綫最多 {n} 個站。', { n: METRO.maxStationsPerLine }, 'warning');
  }
  // 第三期: a line is all underground or all on the surface; a surface one runs along the track
  if (Boolean(last.surface) !== Boolean(station.surface)) {
    return say('metro.line.mixed', '地面站同地底站唔可以喺同一條綫（第三期）。', {}, 'warning');
  }
  if (station.surface && typeof findSurfacePath === 'function' && !findSurfacePath(state.tracks, last, station)) {
    return say('metro.line.noTrack', '「{from}」同「{to}」之間冇路軌連住：先起路軌。', { from: last.name, to: station.name }, 'warning');
  }
  // a 環狀綫 carried on closes from the new last station round to its first: along the track, or by
  // a tunnel dug from it (the old closing tunnel's length off what that costs)
  const loop = draftLine && !prepend && isMetroLineCircular(draftLine, draftLine.stationIds.length + 1)
    ? getMetroStationById(draftLine.stationIds[0], state) : null;
  if (loop && station.surface && typeof getSurfaceLineGeometry === 'function'
    && !getSurfaceLineGeometry({ ...draftLine, stationIds: [...draftLine.stationIds, station.id] }, state)?.circular) {
    return say('metro.line.circularNoTrack', '「{from}」返「{to}」冇路軌連住，環狀綫兜唔返轉頭：先起路軌。', { from: station.name, to: loop.name }, 'warning');
  }
  const tunnel = station.surface ? { cost: 0 } : metroTunnelBetween(last, station, metroIsSea);
  if (loop && !station.surface) {
    const was = isMetroLoopTunnelDug(draftLine, last, loop) ? metroTunnelBetween(last, loop, metroIsSea).cost : 0;
    tunnel.cost = Math.max(tunnel.cost, Math.round(tunnel.cost + metroTunnelBetween(station, loop, metroIsSea).cost - was));
  }
  if (!spendMetroFunds(tunnel.cost)) {
    return say('metro.line.funds', '公司資金唔夠掘隧道（要 ${cost}）。', { cost: tunnel.cost.toLocaleString() }, 'warning');
  }
  if (loop && !station.surface) draftLine.loopTunnel = metroLoopTunnelKey(station, loop);
  // another line already calls here: the riders can change (轉車站)
  const interchange = getMetroStationLines(station, state).length > 0;
  if (interchange) say('metro.line.interchange', '「{name}」變成轉車站：乘客可以喺度轉綫。', { name: station.name }, 'success');
  if (draftLine) {
    if (prepend) draftLine.stationIds.unshift(station.id);
    else draftLine.stationIds.push(station.id);
    metroNetworkRevision += 1;
    if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
    if (station.surface) return say('metro.line.extendedSurface', '「{line}」延長到「{name}」（沿路軌）。撳下一個站，或者再撳「{name}」完成。', { line: draftLine.name, name: station.name }, 'success');
    return say('metro.line.extended', '「{line}」延長到「{name}」（隧道 ${cost}）。撳下一個站，或者再撳「{name}」完成。', { line: draftLine.name, name: station.name, cost: tunnel.cost.toLocaleString() }, 'success');
  }
  const index = state.lines.length;
  const line = {
    id: `line-${state.nextId++}`,
    name: metroT(`metro.line.defaultName${index % 8}`, ['荃灣綫', '港島綫', '觀塘綫', '東涌綫', '將軍澳綫', '南港島綫', '屯馬綫', '東鐵綫'][index % 8]),
    color: METRO_LINE_COLORS[state.lines.length % METRO_LINE_COLORS.length],
    stationIds: [pending.id, station.id],
    status: 'active', monthToDatePassengers: 0, monthToDateRevenue: 0, monthToDateTransfers: 0, history: [],
    ...(station.surface ? { surface: true } : {}),
    newsPending: true,
  };
  state.lines.push(line);
  metroLineDraft = { lineId: line.id };
  metroNetworkRevision += 1;
  const bought = buyMetroTrain(line.id).ok;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (bought && station.surface) return say('metro.line.openedSurface', '「{line}」開咗（沿路軌），買咗一列列車。撳下一個站延長，或者再撳「{name}」完成。', { line: line.name, name: station.name }, 'success');
  return bought
    ? say('metro.line.opened', '「{line}」開咗（隧道 ${cost}），買咗一列列車。撳下一個站延長，或者再撳「{name}」完成。', { line: line.name, cost: tunnel.cost.toLocaleString(), name: station.name }, 'success')
    : say('metro.line.openedNoTrain', '「{line}」開咗，但公司資金唔夠買列車（${price}）：喺運輸公司路線表加車。', { line: line.name, price: getMetroTrainDesign(metroLastDesignId).price.toLocaleString() }, 'warning');
}

// The line being drawn carries on off the map, through the edge tile picked, to the nearest
// district that way (picked again on the line's card): the drawing ends there. An underground line
// (地底站, no track) digs to the edge; a line on the track (地面、高架、地底路軌, §15) runs along it to an
// edge tile it leaves the map by (出區口) - so there must be track from its last station out there.
// The tunnel to the edge and the leg out there are paid for as any (the leg on track as the track at
// the exit: on the ground, a viaduct, a tunnel).
function addMetroOffMapEnd(exit, draftLine, pending, say) {
  const state = getMetroState();
  const last = draftLine ? getMetroStationById(draftLine.stationIds.at(-1), state) : pending;
  if (!last) return false;
  const surface = Boolean(last.surface || draftLine?.surface);
  if (draftLine?.offMap || metroLineDraft?.prepend) return say('metro.line.offMapOne', '「{line}」已經開出區外：一條綫只可以有一個區外站。', { line: draftLine?.name || '' }, 'warning');
  // (a 環狀綫 has no last station to run on from)
  if (draftLine?.circular) return say('metro.line.offMapCircular', '「{line}」係環狀綫，冇尾站開出區外：先喺路線卡剔走「環狀綫」。', { line: draftLine.name }, 'warning');
  if (!draftLine && state.lines.length >= METRO.maxLines) { metroLineDraft = null; return say('metro.line.max', '地鐵綫數目已經到上限。', {}, 'warning'); }
  const destination = typeof getRegionDestinations === 'function' ? getRegionDestinations()[exit.side]?.[0]?.id || 'generic' : 'generic';
  const offMap = normalizeMetroOffMap({ side: exit.side, destination, row: exit.row, col: exit.col });
  const legTiles = getMetroOffMapLegTiles(offMap);
  let cost;
  if (surface) {
    if (typeof findSurfacePathOffMap !== 'function' || !findSurfacePathOffMap(state.tracks, last, offMap, 1)) {
      return say('metro.line.offMapNoTrack', '「{name}」同出區口之間冇路軌連住：先起路軌。', { name: last.name }, 'warning');
    }
    cost = Math.round(legTiles * getMetroOffMapTrackCostPerTile(offMap, state));
    if (!spendMetroFunds(cost)) return say('metro.line.offMapFunds', '公司資金唔夠起區外嗰段路軌（要 ${cost}）。', { cost: cost.toLocaleString() }, 'warning');
  } else {
    const tunnel = metroTunnelBetween(last, exit, metroIsSea);
    cost = tunnel.cost + Math.round(legTiles * METRO.tunnelCostPerLandTile);
    if (!spendMetroFunds(cost)) return say('metro.line.funds', '公司資金唔夠掘隧道（要 ${cost}）。', { cost: cost.toLocaleString() }, 'warning');
  }
  const place = getMetroOffMapName(offMap);
  let line = draftLine;
  if (!line) {
    const index = state.lines.length;
    line = {
      id: `line-${state.nextId++}`,
      name: metroT(`metro.line.defaultName${index % 8}`, ['荃灣綫', '港島綫', '觀塘綫', '東涌綫', '將軍澳綫', '南港島綫', '屯馬綫', '東鐵綫'][index % 8]),
      color: METRO_LINE_COLORS[state.lines.length % METRO_LINE_COLORS.length],
      stationIds: [pending.id],
      status: 'active', monthToDatePassengers: 0, monthToDateRevenue: 0, monthToDateTransfers: 0, history: [],
      ...(surface ? { surface: true } : {}),
      newsPending: true,
    };
    state.lines.push(line);
  }
  line.offMap = offMap;
  metroLineDraft = null;
  metroNetworkRevision += 1;
  if (!draftLine) buyMetroTrain(line.id);
  announceMetroLineOpened(line, state);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (surface) return say('metro.line.offMapAddedTrack', '「{line}」沿路軌開出區外：{place}（區外路軌 ${cost}）。目的地可以喺路線表改。', { line: line.name, place, cost: cost.toLocaleString() }, 'success');
  return say('metro.line.offMapAdded', '「{line}」開出區外：{place}（隧道 ${cost}）。目的地可以喺路線表改。', { line: line.name, place, cost: cost.toLocaleString() }, 'success');
}

// ── 出區口 icon (metro-exit-signs.js, §15) ─────────────────────────────────────────
// What a click on the icon at an edge tile the track leaves by would do: the line already off the
// map there ('open'); else the line it would carry on - the one being drawn or extended ('draft'),
// else a finished line on the track ('line') - from whichever of its ends is nearer along the track
// (turned round so it runs off the map last), with the leg's cost; else a line already off the map
// elsewhere, its far end moved here ('move'); else nothing to carry on ('none'). Pure but for the
// state and the names.
// (Norton 2026-12-13, a player's 地鐵: 我要刪除路線後，再重新開線咁逐個站才可點區外，唔可以就咁揀延長 -
// a line already off the map one way could not be taken off another: 延長 then the icon said no line
// reached it. And a line extended from its far end ran back through itself to go out.)
function getMetroExitPlan(exit, state = getMetroState()) {
  const destination = typeof getRegionDestinations === 'function' ? getRegionDestinations()[exit.side]?.[0]?.id || 'generic' : 'generic';
  const offMap = { side: exit.side, row: exit.row, col: exit.col, destination };
  const using = state.lines.find((l) => l.offMap && l.offMap.side === exit.side && l.offMap.row === exit.row && l.offMap.col === exit.col);
  if (using) return { kind: 'open', line: using, place: getMetroOffMapName(using.offMap) };
  const place = getMetroOffMapName(offMap);
  const legTiles = getMetroOffMapLegTiles(offMap);
  const cost = Math.round(legTiles * getMetroOffMapTrackCostPerTile(exit, state));
  const reach = (station) => (station?.surface && typeof findSurfacePathOffMap === 'function' ? findSurfacePathOffMap(state.tracks, station, exit, 1) : null);
  // a line's end nearer the exit along the track: its last station's, or its first's (turned round)
  const nearestEnd = (line) => {
    if (!line.surface) return null;
    const stations = getMetroLineStations(line, state);
    let best = null;
    [[stations.at(-1), false], [stations[0], true]].forEach(([station, reverse]) => {
      const path = reach(station);
      if (path && (!best || path.length < best.steps)) best = { station, reverse, steps: path.length };
    });
    return best;
  };
  const draftLine = metroLineDraft?.lineId ? state.lines.find((l) => l.id === metroLineDraft.lineId) : null;
  const pending = metroLineDraft?.firstStationId && !draftLine ? getMetroStationById(metroLineDraft.firstStationId, state) : null;
  if (pending?.surface && reach(pending)) return { kind: 'draft', line: null, station: pending, place, cost };
  if (draftLine) {
    const end = nearestEnd(draftLine);
    if (end) {
      return draftLine.offMap
        ? { kind: 'move', line: draftLine, station: end.station, reverse: end.reverse, place, cost }
        : { kind: 'draft', line: draftLine, station: end.station, reverse: end.reverse, place, cost };
    }
  }
  let best = null;
  // (not a 環狀綫: it has no end to run on from)
  state.lines.filter((l) => l !== draftLine && !l.offMap && !l.circular).forEach((line) => {
    const end = nearestEnd(line);
    if (end && (!best || end.steps < best.steps)) best = { kind: 'line', line, station: end.station, reverse: end.reverse, steps: end.steps, place, cost };
  });
  if (best) return best;
  state.lines.filter((l) => l !== draftLine && l.offMap).forEach((line) => {
    const end = nearestEnd(line);
    if (end && (!best || end.steps < best.steps)) best = { kind: 'move', line, station: end.station, reverse: end.reverse, steps: end.steps, place, cost };
  });
  return best || { kind: 'none', place, cost };
}

// A click on the 出區口 icon: the line it means runs on off the map there (see getMetroExitPlan).
function connectMetroLineAtExit(exit) {
  const say = (key, fallback, vars = {}, kind = 'info') => { if (typeof showToast === 'function') showToast(metroT(key, fallback, vars), kind); return kind !== 'warning'; };
  const state = getMetroState();
  const plan = getMetroExitPlan(exit, state);
  if (plan.kind === 'open') {
    const place = String(plan.place || '').replace(/\s*[（(][^）)]*[）)]\s*$/, '');
    return say('metro.exit.alreadyOpen', '「{line}」已經由呢度開出區外：{place}。目的地可以喺路線表改。', { line: plan.line.name, place });
  }
  if (plan.kind === 'none') {
    return say('metro.exit.noLine', '未有地鐵綫駁到呢個出區口：起地面、高架或者地底站，用路軌駁到呢格，開好條綫再撳呢個 icon。', {}, 'warning');
  }
  if (plan.kind === 'draft' && !plan.line) return addMetroOffMapEnd(exit, null, plan.station, say);
  const line = plan.line;
  // a line off the map one way, taken off this way instead: asked first (the leg out there is given up)
  const old = plan.kind === 'move' ? line.offMap : null;
  if (old) {
    const confirm = typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm.bind(window) : () => true;
    const district = (end) => (typeof getRegionDestinationName === 'function' ? getRegionDestinationName(end.destination) : end.destination);
    if (!confirm(metroT('metro.exit.confirmMove', '「{line}」而家開去{from}。改由呢度開出區外，去{place}？（區外路軌 ${cost}）',
      { line: line.name, from: district(old), place: district({ destination: typeof getRegionDestinations === 'function' ? getRegionDestinations()[exit.side]?.[0]?.id || 'generic' : 'generic' }),
        cost: Number(plan.cost || 0).toLocaleString() }))) return false;
    delete line.offMap;
  }
  // carried on from its end nearer the exit (the line turned round if that is its first)
  const draftBefore = metroLineDraft;
  if (plan.reverse) { line.stationIds.reverse(); metroNetworkRevision += 1; }
  metroLineDraft = { lineId: line.id };
  const done = addMetroOffMapEnd(exit, line, null, say);
  if (!done) {
    // (not carried on: the line as it was)
    if (plan.reverse) line.stationIds.reverse();
    if (old) line.offMap = old;
    metroNetworkRevision += 1;
    metroLineDraft = plan.kind === 'draft' ? draftBefore : null;
  }
  return done;
}

function cancelMetroLineDraft() {
  const draftLine = metroLineDraft?.lineId ? getMetroState().lines.find((l) => l.id === metroLineDraft.lineId) : null;
  metroLineDraft = null;
  if (draftLine) announceMetroLineOpened(draftLine);
}

// A new line's opening in 香城討論區 (Norton, 2026-11-07: 每開一條地鐵線路 - his news picture of the
// 屯馬綫's young fan, UI/news/metroOpens.webp): once a line, when it is drawn to its end (finished, or
// the drawing left), else at the month's end. Pure but for the forum and the paper.
function announceMetroLineOpened(line, state = getMetroState()) {
  if (!line?.newsPending || typeof city === 'undefined') return false;
  if (metroLineDraft?.lineId === line.id) return false;
  delete line.newsPending;
  if (typeof addForumPost !== 'function') return false;
  const stations = getMetroLineStops(line, state);
  if (stations.length < 2) return false;
  const cityName = String(city.name || '').trim() || '香城';
  const lineName = String(line.name || '').trim() || '新地鐵綫';
  const from = stations[0].name, to = stations.at(-1).name;
  const kinds = new Set(stations.filter((s) => !s.offMap).map((s) => (s.elevated ? '高架' : s.surface && !s.underground ? '地面' : '地底')));
  const kindText = kinds.size > 1 ? `${[...kinds].join('、')}站都有` : `全部係${[...kinds][0]}站`;
  const headline = `【${lineName}通車】「${lineName.replace(/綫$|線$/, '')}開通真的很興奮」　鐵路迷小朋友受訪即場獻唱爆紅`;
  if (typeof addCityNews === 'function') addCityNews(headline);
  addForumPost({
    headline,
    image: 'UI/news/metroOpens.webp',
    body: [
      `${cityName}${lineName}今日正式通車，由「${from}」開往「${to}」，全綫 ${stations.filter((s) => !s.offMap).length} 個站，${kindText}。頭班車未開，月台已經企滿專登嚟搭頭班車嘅市民同鐵路迷。`,
      `電視台記者喺月台訪問一位揹住相機嘅鐵路迷小朋友，佢一開口就興奮到唱起上嚟：「${lineName.replace(/綫$|線$/, '')}開通真的很興奮！」片段喺網上瘋傳，一日內轉載過萬次，成為全城熱話。`,
      '運輸公司表示，新綫車費按距離計，車站附近嘅樓價預計都會升；有街坊話以後返工終於唔使再喺巴士站企成個鐘。',
    ],
    source: 'local',
    social: { likes: 12800, laughs: 3600, angry: 40, commentCount: 2300, shares: 6900 },
  }, { id: `metroLineOpen-${line.id}`, category: '城中熱話', author: '運輸公司' });
  return true;
}

// Close a line: its trains are sold, its stations stay.
function removeMetroLine(lineId) {
  const state = getMetroState();
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return 0;
  const value = getMetroLineTrains(line, state).reduce((sum, v) => sum + sellMetroTrainNow(state, v), 0);
  state.lines = state.lines.filter((l) => l !== line);
  if (metroLineDraft?.lineId === lineId) metroLineDraft = null;
  metroNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return value;
}

function setMetroLineSuspended(lineId, suspended) {
  const line = getMetroState().lines.find((l) => l.id === lineId);
  if (!line) return false;
  line.status = suspended ? 'suspended' : 'active';
  return true;
}

// 環狀綫 on or off (the line's card): on, the trains go on from the last station round to the first -
// along the track for a line on it, else through a tunnel dug between them (paid for once: off and
// on again it is still there). { ok, cost } or { ok: false, code: 'offMap' | 'stops' | 'noWay' |
// 'funds', cost }.
function setMetroLineCircular(lineId, circular) {
  const state = getMetroState();
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, code: 'line' };
  let cost = 0;
  if (circular) {
    if (line.offMap) return { ok: false, code: 'offMap' };
    const stations = getMetroLineStations(line, state);
    if (stations.length < METRO_CIRCULAR_MIN_STATIONS) return { ok: false, code: 'stops' };
    const first = stations[0], last = stations.at(-1);
    if (line.surface) {
      const geom = typeof getSurfaceLineGeometry === 'function' ? getSurfaceLineGeometry({ ...line, circular: true }, state) : null;
      if (!geom?.circular) return { ok: false, code: 'noWay' };
    } else if (!isMetroLoopTunnelDug(line, last, first)) {
      cost = metroTunnelBetween(last, first, metroIsSea).cost;
      if (!spendMetroFunds(cost)) return { ok: false, code: 'funds', cost };
      line.loopTunnel = metroLoopTunnelKey(last, first);
    }
    line.circular = true;
  } else {
    delete line.circular;
  }
  metroNetworkRevision += 1;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return { ok: true, cost };
}

// ── The timetable ─────────────────────────────────────────────────────────────

/**
 * A line's round trip, out to its last station and back: one leg per hop, each starting with the
 * train at its `from` station for the dwell. Pure: `points` are the stations' { row, col } in order.
 * Returns { legs: [{ from, to, fromIndex, toIndex, length, start }], cycle } in clock minutes.
 */
function metroLineSchedule(points, opts = {}) {
  const n = points.length;
  const dwell = opts.dwell ?? METRO.dwellMinutes;
  const speed = opts.speed ?? METRO.speedTilesPerMinute;
  // a surface line's hops are along its track (opts.at: each station's distance along it)
  // (a 環狀綫's hop from its last station on to its first: the rest of the loop, `opts.loopLength`)
  const hop = (a, b) => (opts.at
    ? (opts.circular && b === 0 && a === n - 1 ? opts.loopLength - opts.at[a] + opts.at[0] : Math.abs(opts.at[b] - opts.at[a]))
    : Math.hypot(points[b].row - points[a].row, points[b].col - points[a].col));
  const order = [];
  for (let i = 0; i < n - 1; i++) order.push([i, i + 1]);
  // (a 環狀綫 goes on from its last station round to its first, one way)
  if (opts.circular) order.push([n - 1, 0]);
  else for (let i = n - 1; i > 0; i--) order.push([i, i - 1]);
  let t = 0;
  const legs = order.map(([a, b]) => {
    const length = hop(a, b);
    const leg = { from: points[a], to: points[b], fromIndex: a, toIndex: b, length, start: t };
    t += dwell + length / speed;
    return leg;
  });
  return { legs, cycle: t, dwell, speed, circular: Boolean(opts.circular) };
}

// Where a train `phase` of a round trip ahead of the clock is at clock minute t: { r, c, state:
// 'atStation'|'running', station (index) }. Pure.
function metroTrainPointAt(schedule, t, phase = 0) {
  const { legs, cycle } = schedule;
  if (!(cycle > 0) || !legs.length) return null;
  const p = ((t + cycle * phase) % cycle + cycle) % cycle;
  let leg = legs[legs.length - 1];
  for (const candidate of legs) { if (candidate.start <= p) leg = candidate; else break; }
  const into = p - leg.start;
  const dwell = schedule.dwell ?? METRO.dwellMinutes;
  const speed = schedule.speed ?? METRO.speedTilesPerMinute;
  if (into < dwell) return { r: leg.from.row, c: leg.from.col, state: 'atStation', station: leg.fromIndex, leg, k: 0 };
  const k = Math.min(1, ((into - dwell) * speed) / Math.max(1e-6, leg.length));
  return { r: leg.from.row + (leg.to.row - leg.from.row) * k, c: leg.from.col + (leg.to.col - leg.from.col) * k, state: 'running', station: null, leg, k };
}

// Every call at a station in clock minutes (t0, t1] by trains at the given phases, in order: a
// train calls at a leg's `from` station as the leg starts. Pure. [{ t, train, leg }].
function metroArrivalsAt(schedule, t0, t1, phases) {
  const { legs, cycle } = schedule;
  const out = [];
  if (!(t1 > t0) || !(cycle > 0)) return out;
  phases.forEach((phase, train) => {
    const offset = cycle * phase;
    legs.forEach((leg, index) => {
      for (let k = Math.floor((t0 + offset - leg.start) / cycle) + 1; ; k++) {
        const t = k * cycle + leg.start - offset;
        if (t > t1) break;
        if (t > t0) out.push({ t, train, leg: index });
      }
    });
  });
  return out.sort((a, b) => a.t - b.t || a.train - b.train);
}

/**
 * A train calls at a station: those aboard pay for the tiles just ridden and the share bound here
 * gets off - riders are spread evenly over the stations ahead of them, so at the end of the line
 * everyone does; then the station's queue for the way the train leaves boards, up to its room, and
 * pays the boarding fare - but not those changing from another line (`transferShare` of the queue),
 * whose journey goes on by the tile, as the MTR's does. Pure. `arrivingAhead` counts this station
 * and those after it the way the train came; `share` is the part of the queue going the way it leaves;
 * `capacity` what the train holds (its design's). Returns { alighting, boarding, revenue }.
 */
function metroCall({ aboard, waiting, rodeTiles, arrivingAhead, share, transferShare = 0, capacity = METRO.trainCapacity }) {
  const riding = Math.max(0, Math.floor(aboard || 0));
  const revenueRide = riding * Math.max(0, rodeTiles || 0) * METRO.farePerTile;
  const alighting = arrivingAhead <= 1 ? riding : Math.round(riding / arrivingAhead);
  const room = capacity - (riding - alighting);
  const boarding = Math.max(0, Math.min(room, Math.floor(Math.max(0, waiting || 0) * Math.max(0, Math.min(1, share)))));
  const paying = boarding * (1 - Math.max(0, Math.min(1, transferShare || 0)));
  return { alighting, boarding, revenue: revenueRide + paying * METRO.fareBase };
}

// A line's timetable, worked out once per network change.
let metroNetworkRevision = 0;
const metroScheduleCache = new Map();

function getMetroLineSchedule(line, state = getMetroState()) {
  // (a line off the map runs on to its far end, past the edge)
  const stations = getMetroLineStops(line, state);
  if (stations.length < 2) return null;
  const circular = isMetroLineCircular(line, stations.length);
  const key = `${metroNetworkRevision}|${line.id}|${stations.map((s) => `${s.row},${s.col}`).join(';')}|${line.surface ? (typeof metroTrackRevisionKey === 'function' ? metroTrackRevisionKey() : '') : ''}${circular ? '|circular' : ''}`;
  if (metroScheduleCache.has(key)) return metroScheduleCache.get(key);
  let opts = { circular };
  if (line.surface) {
    // along its track, at the surface speed (metro-surface-lines.js); no track, no trains (nor for
    // a 環狀綫 whose track no longer goes round)
    const geom = typeof getSurfaceLineGeometry === 'function' ? getSurfaceLineGeometry(line, state) : null;
    if (!geom || Boolean(geom.circular) !== circular) return null;
    opts = { at: geom.stationAt, speed: METRO_SURFACE.speedTilesPerMinute, dwell: METRO_SURFACE.dwellMinutes, circular, loopLength: geom.length };
  }
  const schedule = metroLineSchedule(stations.map((s) => ({ row: s.row, col: s.col })), opts);
  if (metroScheduleCache.size > 64) metroScheduleCache.clear();
  metroScheduleCache.set(key, schedule);
  return schedule;
}

function metroSkyMinutes(envMinutes) {
  return envMinutes + (typeof GAME_DAY_START_MINUTES === 'number' ? GAME_DAY_START_MINUTES : 360);
}

// Trains run 06:00 to 01:00.
function isMetroRunning(skyMinutes) {
  const m = ((Math.floor(skyMinutes) % 1440) + 1440) % 1440;
  return m >= METRO.serviceFromMinute || m < METRO.serviceToMinute;
}

// Where a new train joins a line: in the middle of the widest gap (as a ferry does).
function metroJoiningPhase(phases) {
  return typeof ferryJoiningPhase === 'function' ? ferryJoiningPhase(phases) : (phases.length ? (phases.at(-1) + 0.5) % 1 : 0);
}

// ── The company's trains ──────────────────────────────────────────────────────

// 每條綫幾多列車 (Norton 2026-12-25: 買車時按條綫嘅長度限制列車數目): an underground line's trains
// run through each other, so METRO.maxTrainsPerLine; a line on the track runs as many as its
// termini turn round in a round trip (metro-surface-lines.js surfaceLineMaxTrains), so a longer
// line more - more would only queue there, and on a short line jam it for good.
function getMetroLineMaxTrains(line, state = getMetroState()) {
  const cap = METRO.maxTrainsPerLine;
  if (!line?.surface || typeof surfaceLineMaxTrains !== 'function' || typeof getSurfaceLineGeometry !== 'function') return cap;
  const schedule = getMetroLineSchedule(line, state);
  const geom = schedule ? getSurfaceLineGeometry(line, state) : null;
  return geom ? surfaceLineMaxTrains(geom, schedule.cycle, cap) : cap;
}

// A train of `designId` (the design last bought, if none) onto the line. { ok, train, design } or
// { ok: false, code: 'line' | 'full' | 'funds', design } ('full': `max` trains already).
function buyMetroTrain(lineId, designId = metroLastDesignId) {
  const design = getMetroTrainDesign(designId);
  const state = getMetroState();
  const line = state.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, code: 'line', design };
  const fleet = getMetroLineTrains(line, state);
  const max = getMetroLineMaxTrains(line, state);
  if (fleet.length >= max) return { ok: false, code: 'full', design, max };
  if (!spendMetroFunds(design.price)) return { ok: false, code: 'funds', design };
  const train = {
    id: `train-${state.nextTrainId++}`, lineId, design: design.id, phase: metroJoiningPhase(fleet.map((v) => v.phase)),
    aboard: 0, purchasePrice: design.price, ageMonths: 0, tilesThisMonth: 0, monthToDateRevenue: 0, lastMonthRevenue: 0,
  };
  state.trains.push(train);
  metroLastDesignId = design.id;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return { ok: true, train, design };
}

function metroTrainResaleValue(v) {
  const factor = typeof TRANSPORT_VEHICLE_RESALE_FACTOR === 'number' ? TRANSPORT_VEHICLE_RESALE_FACTOR : 0.5;
  return Math.round(v.purchasePrice * factor);
}

function sellMetroTrainNow(state, v) {
  const value = metroTrainResaleValue(v);
  state.trains = state.trains.filter((x) => x !== v);
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (transport) transport.company.cash = Math.round(transport.company.cash + value);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return value;
}

// One train off a line (its newest): sold at once - it is somewhere under the city, and the next
// station is never more than a minute or two away.
function sellOneMetroTrain(lineId) {
  const state = getMetroState();
  const fleet = state.trains.filter((v) => v.lineId === lineId);
  return fleet.length ? sellMetroTrainNow(state, fleet.at(-1)) : 0;
}

// ── Riders and fares ──────────────────────────────────────────────────────────

// Where a station's riders come from: homes and work within 10 tiles of its entrance.
function metroStationCatchmentPoint(station) {
  return { id: `metro-${station.id}`, row: station.row, col: station.col, radius: METRO.catchmentRadius };
}

// A station's riders a day past the knee grow slowly (by the power `ridershipExponent`): what a day
// of its catchment would draw, scaled by this. Pure.
function metroRidershipFactor(dailyRaw) {
  const knee = METRO.ridershipKneePerDay;
  if (!(dailyRaw > knee)) return 1;
  return (knee * (dailyRaw / knee) ** METRO.ridershipExponent) / dailyRaw;
}

// Each station's factor for the day (not saved: worked out again from the catchment).
const metroRidershipFactorCache = new Map();

function getMetroStationRidershipFactor(station, day, share) {
  const cached = metroRidershipFactorCache.get(station.id);
  if (cached && cached.day === day && cached.row === station.row && cached.col === station.col) return cached.factor;
  const point = metroStationCatchmentPoint(station);
  let daily = 0;
  for (let h = 0; h < 24; h++) daily += getTransportStopRidersForHour(point, h, share);
  const factor = metroRidershipFactor(daily);
  if (metroRidershipFactorCache.size > 256) metroRidershipFactorCache.clear();
  metroRidershipFactorCache.set(station.id, { day, row: station.row, col: station.col, factor });
  return factor;
}

// Hour by hour each station's riders join its queues, split over the lines calling there by how
// many stations each reaches - more of them where the network reaches past the station's own lines.
function accrueMetroStationsForHour(state, envHour) {
  if (typeof getTransportStopRidersForHour !== 'function') return;
  const dayStart = typeof GAME_DAY_START_MINUTES === 'number' ? GAME_DAY_START_MINUTES : 360;
  const hour = ((envHour + Math.floor(dayStart / 60)) % 24 + 24) % 24;
  const resetHour = typeof TRANSPORT_STOP_POOL_RESET_HOUR === 'number' ? TRANSPORT_STOP_POOL_RESET_HOUR : 4;
  const share = (typeof TRANSPORT_STOP_DAILY_BOARDING_SHARE === 'number' ? TRANSPORT_STOP_DAILY_BOARDING_SHARE : 0.75) * METRO.boardingShare;
  const active = state.lines.filter((l) => l.status === 'active');
  state.stations.forEach((station) => {
    if (hour === resetHour || !station.waitingByLine) { station.waitingByLine = {}; station.transferByLine = {}; }
    const reach = metroStationReach(station.id, active);
    if (!reach.byLine.size) { station.waitingByLine = {}; station.transferByLine = {}; return; }
    const damping = getMetroStationRidershipFactor(station, Math.floor(envHour / 24), share);
    const riders = getTransportStopRidersForHour(metroStationCatchmentPoint(station), hour, share) * damping * metroNetworkBoost(reach);
    const total = [...reach.byLine.values()].reduce((sum, n) => sum + n, 0);
    reach.byLine.forEach((n, lineId) => {
      station.waitingByLine[lineId] = Math.min(99999, (station.waitingByLine[lineId] || 0) + riders * (n / total));
    });
  });
  // 區外站: in the morning outsiders riding in to the jobs along the line, in the evening its
  // residents coming home - a stand-in stop with its units fixed (as a ferry's far end)
  active.forEach((line) => {
    if (!line.offMap) return;
    const end = line.offMap;
    if (hour === resetHour) { end.waitingByLine = {}; end.transferByLine = {}; }
    let origin = 0; let jobs = 0;
    getMetroLineStations(line, state).forEach((station) => {
      const units = typeof getTransportStopCatchmentUnits === 'function' ? getTransportStopCatchmentUnits(metroStationCatchmentPoint(station)) : null;
      origin += units?.originUnits || 0;
      jobs += units?.destinationUnits || 0;
    });
    const shares = typeof getRegionTransitRiderShares === 'function' ? getRegionTransitRiderShares(end.destination) : { out: 0.25, in: 0.15 };
    const riderShare = typeof TRANSPORT_RIDER_SHARE === 'number' ? TRANSPORT_RIDER_SHARE : 0.18;
    const point = { id: `metro-offmap-${line.id}`, row: end.row, col: end.col,
      fixedUnits: { originUnits: jobs * riderShare * Math.max(0, shares.in), destinationUnits: 0, returnUnits: origin * Math.max(0, shares.out), residents: 0 } };
    end.waitingByLine[line.id] = Math.min(99999, (end.waitingByLine[line.id] || 0) + getTransportStopRidersForHour(point, hour, share));
  });
}

// Every call at a station in environment minutes (from, to]: riders off and paying, some of them
// changing to the station's other lines; then the queue for this line on.
function callMetroTrains(state, fromMinutes, toMinutes) {
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  const active = state.lines.filter((l) => l.status === 'active');
  state.lines.forEach((line) => {
    if (line.status !== 'active') return;
    const fleet = getMetroLineTrains(line, state);
    const schedule = getMetroLineSchedule(line, state);
    if (!fleet.length || !schedule) return;
    const stations = getMetroLineStops(line, state);
    const n = stations.length;
    metroArrivalsAt(schedule, metroSkyMinutes(fromMinutes), metroSkyMinutes(toMinutes), fleet.map((v) => v.phase)).forEach(({ t, train, leg }) => {
      if (!isMetroRunning(t)) return;
      const v = fleet[train];
      if (!state.trains.includes(v)) return;
      const here = schedule.legs[leg];
      const previous = schedule.legs[(leg - 1 + schedule.legs.length) % schedule.legs.length];
      const station = stations[here.fromIndex];
      const i = here.fromIndex;
      // the way it came: this station and those beyond it; the way it leaves: the stations ahead,
      // over which the queue splits (a 環狀綫's all of them, one way round: riders off over the next
      // half of the loop, and the whole queue on)
      const arrivingAhead = schedule.circular ? Math.max(1, n / 2) : previous.toIndex > previous.fromIndex ? n - i : i + 1;
      const leavingAhead = schedule.circular ? n - 1 : here.toIndex > here.fromIndex ? n - 1 - i : i;
      const waiting = station.waitingByLine[line.id] || 0;
      const transfers = Math.min(waiting, station.transferByLine[line.id] || 0);
      const call = metroCall({
        aboard: v.aboard, waiting, rodeTiles: previous.length, arrivingAhead,
        share: leavingAhead / Math.max(1, n - 1), transferShare: waiting > 0 ? transfers / waiting : 0,
        capacity: metroTrainDesignOf(v).capacity,
      });
      v.aboard = v.aboard - call.alighting + call.boarding;
      const left = Math.max(0, waiting - call.boarding);
      station.waitingByLine[line.id] = left;
      station.transferByLine[line.id] = waiting > 0 ? transfers * (left / waiting) : 0;
      // at a 轉車站 some of those getting off go on by another line, already paid up
      const change = metroTransferSplit(station.id, line.id, active);
      if (change.share > 0 && call.alighting > 0) {
        const changing = call.alighting * change.share;
        change.to.forEach(([otherId, part]) => {
          station.waitingByLine[otherId] = Math.min(99999, (station.waitingByLine[otherId] || 0) + changing * part);
          station.transferByLine[otherId] = Math.min(station.waitingByLine[otherId], (station.transferByLine[otherId] || 0) + changing * part);
        });
      }
      if (call.revenue > 0 && transport) {
        transport.company.cashFraction = (Number(transport.company.cashFraction) || 0) + call.revenue;
        const whole = Math.floor(transport.company.cashFraction);
        if (whole > 0) { transport.company.cash += whole; transport.company.cashFraction -= whole; }
        line.monthToDateRevenue += call.revenue;
        v.monthToDateRevenue += call.revenue;
      }
      line.monthToDatePassengers += call.boarding;
      if (waiting > 0) line.monthToDateTransfers += call.boarding * (transfers / waiting);
      // 區外站: riders off and on out there
      if (station.offMap) line.monthToDateOffMapPassengers = (line.monthToDateOffMapPassengers || 0) + call.alighting + call.boarding;
    });
  });
}

// From the transport company's clock (advanceTransportClock, environment minutes): hour by hour
// the stations' queues grow on the commuter curve and every train that called took its riders.
function advanceMetroClock(fromMinutes, toMinutes) {
  if (typeof mapData === 'undefined' || !(toMinutes > fromMinutes)) return;
  const state = getMetroState();
  if (!state.lines.length) return;
  for (let t = fromMinutes; t < toMinutes;) {
    const next = Math.min(toMinutes, (Math.floor(t / 60) + 1) * 60);
    if (next % 60 === 0 && next > t) accrueMetroStationsForHour(state, next / 60);
    callMetroTrains(state, t, next);
    // the tiles run, for the running cost
    const minutes = next - t;
    state.lines.forEach((line) => {
      const schedule = line.status === 'active' ? getMetroLineSchedule(line, state) : null;
      if (!schedule) return;
      const runningShare = (schedule.cycle - schedule.legs.length * (schedule.dwell ?? METRO.dwellMinutes)) / schedule.cycle;
      getMetroLineTrains(line, state).forEach((v) => { v.tilesThisMonth += minutes * METRO.speedTilesPerMinute * runningShare; });
    });
    t = next;
  }
}

// The month for the company's books (settleTransportMonth): the fares (credited as the trains
// called), the riders, and the costs - each train's upkeep and running, each station's upkeep.
function settleMetroMonth(ended = null) {
  // (the month's turn is where a growing city first hears of its railway)
  isMetroUnlocked();
  const state = getMetroState();
  // (a line drawn and left without its opening told: told now)
  state.lines.forEach((line) => announceMetroLineOpened(line, state));
  const out = { revenue: 0, passengers: 0, cost: 0, property: 0 };
  state.lines.forEach((line) => {
    const fleet = getMetroLineTrains(line, state);
    const cost = fleet.reduce((sum, v) => sum + metroTrainDesignOf(v).upkeep + v.tilesThisMonth * METRO.tileRunningCost, 0);
    out.revenue += line.monthToDateRevenue;
    out.passengers += line.monthToDatePassengers;
    out.cost += cost;
    line.history.push({
      year: ended ? ended.year : (typeof city !== 'undefined' ? city.year : 0),
      month: ended ? ended.month : (typeof city !== 'undefined' ? city.month : 0),
      passengers: line.monthToDatePassengers, transfers: Math.round(line.monthToDateTransfers || 0),
      offMapPassengers: Math.round(line.monthToDateOffMapPassengers || 0),
      revenue: Math.round(line.monthToDateRevenue * 100) / 100,
      cost: Math.round(cost * 100) / 100, net: Math.round((line.monthToDateRevenue - cost) * 100) / 100,
    });
    if (line.history.length > 24) line.history.splice(0, line.history.length - 24);
    line.monthToDateRevenue = 0;
    line.monthToDatePassengers = 0;
    line.monthToDateTransfers = 0;
    line.monthToDateOffMapPassengers = 0;
  });
  state.trains.forEach((v) => {
    v.lastMonthRevenue = v.monthToDateRevenue;
    v.monthToDateRevenue = 0;
    v.tilesThisMonth = 0;
    v.ageMonths += 1;
  });
  out.cost += state.stations.length * METRO.stationMonthlyUpkeep;
  // and the surface track's (metro-surface.js)
  if (typeof getMetroTrackMonthlyUpkeep === 'function') out.cost += getMetroTrackMonthlyUpkeep();
  out.property = settleMetroProperty(state);
  return out;
}

// ── 鐵路加物業 (docs/metro-phase2-design.md §2) ────────────────────────────────

/**
 * The month's property income of each station: for every home and shop within reach of a station
 * with trains, its rise in land value - the station's service x the metro's land-value rise,
 * falling away to the catchment's edge, x how far into its first year of trains the station is -
 * times its level and tiles; each building counted once, by the station that raises it most; and
 * the whole (and the cap) by `cityScale`, the land being worth more in a bigger city.
 * Pure: `stations` are { id, row, col, quality, ramp }, `buildings` { row, col, level, tiles } (row
 * and col its middle). Returns Map station id -> income (whole dollars, at most the cap).
 */
function metroPropertyIncome(stations, buildings, cityScale = 1) {
  const radius = METRO.catchmentRadius;
  const raw = new Map();
  const live = stations.filter((s) => s.quality > 0 && s.ramp > 0);
  if (!live.length) return new Map();
  buildings.forEach((b) => {
    let best = 0; let by = null;
    live.forEach((s) => {
      const distance = Math.abs(s.row - b.row) + Math.abs(s.col - b.col);
      if (distance > radius) return;
      const rise = s.quality * s.ramp * METRO.landValueBonusMax * (1 - distance / (radius + 1));
      if (rise > best) { best = rise; by = s.id; }
    });
    if (by) raw.set(by, (raw.get(by) || 0) + best * Math.max(1, b.level || 1) * Math.max(1, b.tiles || 1) * METRO.propertyRatePerTile);
  });
  const scale = Math.max(1, cityScale);
  return new Map([...raw].map(([id, value]) => [id, Math.min(METRO.propertyStationCap * scale, Math.round(value * scale))]));
}

// How much more the land round a station is worth in a bigger city: from 1 at 40,000 people, as the
// square root of the population, to three times. Pure.
function metroPropertyCityScale(population) {
  const p = Math.max(0, Number(population) || 0);
  return Math.min(METRO.propertyCityScaleMax, Math.max(1, Math.sqrt(p / METRO.propertyCityScaleFrom)));
}

// The homes and shops of the city, for metroPropertyIncome.
function getMetroPropertyBuildings() {
  if (typeof buildingData === 'undefined' || !buildingData) return [];
  const out = [];
  for (const [id, record] of Object.entries(buildingData)) {
    if (!record || (record.type !== 'residential' && record.type !== 'commercial')) continue;
    const separator = id.indexOf(':');
    const rows = Math.max(1, Number(record.footprintRows) || 1);
    const cols = Math.max(1, Number(record.footprintCols) || 1);
    out.push({
      row: Number(id.slice(0, separator)) + (rows - 1) / 2,
      col: Number(id.slice(separator + 1)) + (cols - 1) / 2,
      level: Math.max(1, Math.min(3, Number(record.level) || 1)),
      tiles: rows * cols,
    });
  }
  return out;
}

// At the month's turn: each station with trains is a month further on, and the company takes its
// share of the rise in land value round it. Returns the month's property income.
function settleMetroProperty(state) {
  const quality = new Map();
  state.lines.forEach((line) => {
    const q = getMetroLineQuality(line, state);
    if (q > 0) line.stationIds.forEach((id) => quality.set(id, Math.max(quality.get(id) || 0, q)));
  });
  const stations = state.stations.map((station) => {
    if (quality.has(station.id)) station.servedMonths += 1;
    return {
      id: station.id, row: station.row, col: station.col, quality: quality.get(station.id) || 0,
      ramp: Math.min(1, station.servedMonths / METRO.propertyRampMonths),
    };
  });
  const income = metroPropertyIncome(stations, getMetroPropertyBuildings(),
    metroPropertyCityScale(typeof city !== 'undefined' ? city.population : 0));
  let total = 0;
  state.stations.forEach((station) => {
    station.lastPropertyIncome = income.get(station.id) || 0;
    total += station.lastPropertyIncome;
  });
  state.lastPropertyIncome = total;
  return total;
}

// ── The city round the stations ───────────────────────────────────────────────

// How good a line's service is, 0..1: a train every 10 minutes or better is a full service.
function getMetroLineQuality(line, state = getMetroState()) {
  if (line.status !== 'active') return 0;
  const trains = getMetroLineTrains(line, state).length;
  const schedule = getMetroLineSchedule(line, state);
  if (!trains || !schedule) return 0;
  const headway = schedule.cycle / trains;
  return Math.max(0, Math.min(1, METRO.fullServiceHeadwayMinutes / headway));
}

/**
 * The stations' share of the transport company's effects (updateTransportSimulation): land value
 * and traffic relief round each station of a running line, falling away to its catchment's edge,
 * and the homes, shops and works it serves for the company's happiness and demand bonuses. Adds to
 * the maps given; returns { lines, quality } for the company's average.
 */
function applyMetroCityEffects({ landValueBonus, buildingModeShare, residentialBenefits, residentialReached, commercialBenefits, industrialBenefits, keyOf }) {
  const out = { lines: 0, quality: 0 };
  if (typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.metro) return out;
  const state = getMetroState();
  const radius = METRO.catchmentRadius;
  const stations = [];
  state.lines.forEach((line) => {
    const quality = getMetroLineQuality(line, state);
    if (!(quality > 0)) return;
    out.lines += 1;
    out.quality += quality;
    getMetroLineStations(line, state).forEach((station) => stations.push({ station, quality }));
  });
  if (!stations.length) return out;
  const raise = (map, key, value) => map.set(key, Math.max(map.get(key) || 0, value));
  stations.forEach(({ station, quality }) => {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const distance = Math.abs(dr) + Math.abs(dc);
        if (distance > radius || !isInsideMap(station.row + dr, station.col + dc)) continue;
        raise(landValueBonus, keyOf(station.row + dr, station.col + dc), quality * METRO.landValueBonusMax * (1 - distance / (radius + 1)));
      }
    }
  });
  if (typeof buildingData === 'undefined') return out;
  for (const [id, record] of Object.entries(buildingData)) {
    if (!record || !['residential', 'commercial', 'industrial'].includes(record.type)) continue;
    const separator = id.indexOf(':');
    const row = Number(id.slice(0, separator)) + (Math.max(1, Number(record.footprintRows) || 1) - 1) / 2;
    const col = Number(id.slice(separator + 1)) + (Math.max(1, Number(record.footprintCols) || 1) - 1) / 2;
    let best = 0;
    stations.forEach(({ station, quality }) => {
      const distance = Math.abs(station.row - row) + Math.abs(station.col - col);
      if (distance <= radius) best = Math.max(best, quality * (1 - distance / (radius + 1)));
    });
    if (!(best > 0)) continue;
    raise(buildingModeShare, id, best * METRO.trafficReliefMax);
    if (record.type === 'residential') {
      residentialReached.add(id);
      if (record.wealthTier !== 'UH') raise(residentialBenefits, id, best);
    } else if (record.type === 'commercial') {
      raise(commercialBenefits, id, best);
    } else {
      raise(industrialBenefits, id, best);
    }
  }
  return out;
}

// ── On the map ────────────────────────────────────────────────────────────────

// The entrance (Models/subwayStation, each view squared to 2:1 on its paving - scripts/source-art/
// subwayStation), shrunk to 68% on a paved plinth that fills the tile (scripts/prepare-subway-
// station-assets.py). The front view's stairs face down-left on screen, the back view's up-right;
// mirrored, down-right and up-left: the four ways to a road. `anchor` is the middle of the
// plinth's diamond and `pavingWidth` its width, in the picture's pixels.
const METRO_STATION_ART = Object.freeze({
  // (`lit`: its inside and lightbox, over it at night - scripts/prepare-subway-station-night.py)
  front: { path: 'Models/subwayStation/subwayStation.png', key: 'metro_station_front', anchor: [512, 761], pavingWidth: 1000,
    lit: { path: 'Models/subwayStation/subwayStation_lit.png', key: 'metro_station_front_lit' } },
  back: { path: 'Models/subwayStation/subwayStationBack.png', key: 'metro_station_back', anchor: [512, 761], pavingWidth: 1000,
    lit: { path: 'Models/subwayStation/subwayStationBack_lit.png', key: 'metro_station_back_lit' } },
});

function loadMetroStationTextures(scene) {
  const missing = Object.values(METRO_STATION_ART).flatMap((view) => [view, ...(view.lit ? [view.lit] : [])])
    .filter((view) => !scene.textures.exists(view.key));
  if (!scene?.textures || !missing.length) return Promise.resolve(true);
  return new Promise((resolve) => {
    const start = () => {
      missing.forEach((view) => scene.load.image(view.key, typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(view.path) : view.path));
      scene.load.once('complete', () => resolve(true));
      scene.load.start();
    };
    if (scene.load.isLoading()) scene.load.once('complete', start); else start();
  });
}

// The view and its mirroring that face a station's entrance towards its road on screen.
function getMetroStationView(station) {
  const [dr, dc] = METRO_DIRS[station.facing] || METRO_DIRS.s;
  const here = isoToScreen(station.col, station.row);
  const road = isoToScreen(station.col + dc, station.row + dr);
  const back = road.y < here.y;
  return { view: back ? METRO_STATION_ART.back : METRO_STATION_ART.front, mirrored: back ? road.x < here.x : road.x > here.x };
}

function placeMetroStationSprite(scene, station, sprite) {
  const { view, mirrored } = getMetroStationView(station);
  if (!scene.textures.exists(view.key)) return;
  if (sprite.texture.key !== view.key) sprite.setTexture(view.key);
  const source = scene.textures.get(view.key).getSourceImage();
  const anchor = typeof getPropTextureAnchor === 'function'
    ? getPropTextureAnchor(view.path, view.anchor[0], view.anchor[1], source)
    : { originX: view.anchor[0] / source.width, originY: view.anchor[1] / source.height, scaleMultiplier: 1 };
  // (a flip turns the picture about its middle, so the anchor's mirror is the origin then)
  sprite.setFlipX(mirrored);
  sprite.setOrigin(mirrored ? 1 - anchor.originX : anchor.originX, anchor.originY);
  sprite.setScale((TILE_WIDTH / view.pavingWidth) * anchor.scaleMultiplier);
  const face = getTileFaceGeometry(station.row, station.col, scene.offsetX, scene.offsetY);
  sprite.setPosition(face.center.x, face.center.y);
  // sorted as a 1 x 1 building is (building-placement.js), so the towers behind it stay behind it
  const pos = isoToScreen(station.col, station.row);
  sprite.setDepth(getBuildingSortDepth(pos.y, 1, 1, getBuildingElevationOffset(station.row, station.col, 1, 1)));
  // dark at night with the ground, from the moment it is built (day-night-lighting.js)
  if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
  // its inside lit at night, over it (Norton, 2026-11-06: as the 高架站 - the stairwell as by day)
  if (view.lit && scene.textures.exists(view.lit.key)) {
    let lit = sprite.__lit;
    if (!lit) {
      lit = scene.add.image(0, 0, view.lit.key);
      addToRenderLayer(scene, lit, 'objectLayer');
      if (scene.worldMask) lit.setMask(scene.worldMask);
      lit.__nightNone = true;
      sprite.__lit = lit;
    } else if (lit.texture.key !== view.lit.key) lit.setTexture(view.lit.key);
    // (its own anchor: it may be staged - trimmed, padded - differently from the entrance's picture)
    const litSource = scene.textures.get(view.lit.key).getSourceImage();
    const la = typeof getPropTextureAnchor === 'function'
      ? getPropTextureAnchor(view.lit.path, view.anchor[0], view.anchor[1], litSource)
      : { originX: view.anchor[0] / litSource.width, originY: view.anchor[1] / litSource.height, scaleMultiplier: 1 };
    lit.setFlipX(mirrored).setOrigin(mirrored ? 1 - la.originX : la.originX, la.originY)
      .setScale((TILE_WIDTH / view.pavingWidth) * la.scaleMultiplier).setPosition(sprite.x, sprite.y);
    lit.setDepth(sprite.depth + 0.001);
    updateMetroEntranceLight(scene, lit);
  }
}

function updateMetroEntranceLight(scene, lit) {
  const strength = Math.max(0, Math.min(1, Number(scene.buildingLightStrength) || 0));
  lit.setAlpha(strength);
  lit.setVisible(strength > 0.01);
}

// The entrances as sprites, made or moved to match the stations (after a station is built or
// pulled down, a load, or a turn of the map).
function syncMetroStations(scene) {
  if (!scene?.add || typeof getTransportExpansionState !== 'function') return;
  // the surface track with them (metro-surface.js)
  if (typeof syncMetroTracks === 'function') syncMetroTracks(scene);
  if (!scene.metroStationSprites) scene.metroStationSprites = new Map();
  // (a surface station is a platform, drawn by syncMetroPlatforms: metro-surface-lines.js)
  if (typeof syncMetroPlatforms === 'function') syncMetroPlatforms(scene);
  // (and a 地底站's entrance, as these)
  const stations = (getTransportExpansionState()?.metro?.stations || []).filter((s) => (!s.surface || s.underground) && (typeof shouldRenderWorldTile !== 'function' || shouldRenderWorldTile(s.row,s.col)));
  const ids = new Set(stations.map((s) => s.id));
  scene.metroStationSprites.forEach((sprite, id) => { if (!ids.has(id)) { sprite.__lit?.destroy(); sprite.destroy(); scene.metroStationSprites.delete(id); } });
  stations.forEach((station) => {
    let sprite = scene.metroStationSprites.get(station.id);
    if (!sprite) {
      sprite = scene.add.image(0, 0, '__DEFAULT');
      addToRenderLayer(scene, sprite, 'objectLayer');
      sprite.setMask(scene.worldMask);
      scene.metroStationSprites.set(station.id, sprite);
    }
    placeMetroStationSprite(scene, station, sprite);
  });
  // the first time, once the picture has loaded
  if (stations.length && Object.values(METRO_STATION_ART).some((view) => !scene.textures.exists(view.key))) {
    loadMetroStationTextures(scene).then(() => syncMetroStations(scene));
  }
}

function clearMetroSprites(scene) {
  if (typeof clearMetroTrackSprites === 'function') clearMetroTrackSprites(scene);
  if (typeof clearMetroSurfaceSprites === 'function') clearMetroSurfaceSprites(scene);
  scene?.metroStationSprites?.forEach((sprite) => { sprite.__lit?.destroy(); sprite.destroy(); });
  if (scene) scene.metroStationSprites = new Map();
  scene?.metroOverlayGraphic?.clear();
}

// In Transport Mode, each frame: the lines as dashed lines in their colours (underground), the
// stations as rings and the trains as dots where the clock has them.
function updateMetroOverlay(scene) {
  if (!scene?.add) return;
  const g = scene.metroOverlayGraphic || (scene.metroOverlayGraphic = (() => {
    const graphic = scene.add.graphics();
    addToRenderLayer(scene, graphic, 'effectLayer');
    graphic.setDepth(typeof getPreviewOverlayDepth === 'function' ? getPreviewOverlayDepth(0) : 1e6);
    return graphic;
  })());
  g.clear();
  const transportMode = typeof isTransportModeActive !== 'undefined' && isTransportModeActive;
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  if (!transportMode || !transport?.metro?.stations?.length) return;
  const state = getMetroState();
  const at = (r, c) => {
    const ri = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.round(r)));
    const ci = Math.max(0, Math.min(MAP_WIDTH - 1, Math.round(c)));
    const a = getTileFaceGeometry(ri, ci, scene.offsetX, scene.offsetY).center;
    // between tile centres, by the fraction past the rounded tile (isometric is linear)
    const p0 = isoToScreen(ci, ri); const p1 = isoToScreen(c, r);
    return { x: a.x + (p1.x - p0.x), y: a.y + (p1.y - p0.y) };
  };
  const zoom = scene.cameras?.main?.zoom || 1;
  const width = Math.max(2, 4 / zoom);
  const sky = typeof getTyphoonShelterFleetClock === 'function' ? getTyphoonShelterFleetClock() : 0;
  state.lines.forEach((line) => {
    const stations = getMetroLineStations(line, state);
    const color = Number.parseInt(line.color.slice(1), 16);
    // a surface line along its track, solid; its trains are drawn on the map (metro-surface-lines.js)
    if (line.surface) {
      const geom = typeof getSurfaceLineGeometry === 'function' ? getSurfaceLineGeometry(line, state) : null;
      if (!geom) return;
      g.lineStyle(width, color, line.status === 'active' ? 0.85 : 0.4);
      g.beginPath();
      // (a line off the map: to the edge, then dashed a little way on out, as an underground one's)
      const verts = line.offMap && typeof clipSurfaceVertsToMap === 'function' ? clipSurfaceVertsToMap(geom.verts, MAP_WIDTH, MAP_HEIGHT) : geom.verts;
      verts.forEach((v, i) => { const p = at(v.y - 0.5, v.x - 0.5); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
      g.strokePath();
      const edge = line.offMap ? verts.at(-1) : null;
      if (edge?.edge) {
        const [dr, dc] = METRO_DIRS[line.offMap.side];
        const a = at(edge.y - 0.5, edge.x - 0.5);
        const b = at(edge.y - 0.5 + dr * 2.5, edge.x - 0.5 + dc * 2.5);
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const dash = 10 / zoom;
        for (let d = 0; d < length; d += dash * 2) {
          const k0 = d / length; const k1 = Math.min(1, (d + dash) / length);
          g.lineBetween(a.x + (b.x - a.x) * k0, a.y + (b.y - a.y) * k0, a.x + (b.x - a.x) * k1, a.y + (b.y - a.y) * k1);
        }
      }
      return;
    }
    // (and on from the last station to the edge it leaves the map by; a 環狀綫's round to its first)
    const drawn = line.offMap && stations.length ? [...stations, { row: line.offMap.row, col: line.offMap.col }]
      : isMetroLineCircular(line, stations.length) ? [...stations, stations[0]] : stations;
    for (let i = 1; i < drawn.length; i++) {
      const a = at(drawn[i - 1].row, drawn[i - 1].col);
      const b = at(drawn[i].row, drawn[i].col);
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const dash = 14 / zoom;
      g.lineStyle(width, color, line.status === 'active' ? 0.95 : 0.4);
      for (let d = 0; d < length; d += dash * 2) {
        const k0 = d / length; const k1 = Math.min(1, (d + dash) / length);
        g.lineBetween(a.x + (b.x - a.x) * k0, a.y + (b.y - a.y) * k0, a.x + (b.x - a.x) * k1, a.y + (b.y - a.y) * k1);
      }
    }
    const schedule = getMetroLineSchedule(line, state);
    if (schedule && line.status === 'active' && isMetroRunning(sky)) {
      getMetroLineTrains(line, state).forEach((v) => {
        const p = metroTrainPointAt(schedule, sky, v.phase);
        if (!p) return;
        // off the map: out of sight, fading at the edge
        const alpha = line.offMap ? getMetroOffMapAlpha(p, line.offMap.side) : 1;
        if (alpha <= 0.02) return;
        const s = at(p.r, p.c);
        g.fillStyle(0xffffff, alpha); g.fillCircle(s.x, s.y, 6 / zoom);
        g.fillStyle(color, alpha); g.fillCircle(s.x, s.y, 4 / zoom);
      });
    }
  });
  state.stations.forEach((station) => {
    const lines = getMetroStationLines(station, state);
    const s = at(station.row, station.col);
    g.fillStyle(0xffffff, 1); g.fillCircle(s.x, s.y, 7 / zoom);
    if (lines.length > 1) {
      // a 轉車站, as on the MTR's map: white with a black ring
      g.lineStyle(3.5 / zoom, 0x111111, 1);
      g.strokeCircle(s.x, s.y, 8 / zoom);
    } else {
      g.lineStyle(3 / zoom, lines[0] ? Number.parseInt(lines[0].color.slice(1), 16) : 0x777777, 1);
      g.strokeCircle(s.x, s.y, 7 / zoom);
    }
    // 鐵路加物業: a little house by a station that earned from the land round it last month
    if (station.lastPropertyIncome > 0) {
      const u = 1 / zoom;
      const hx = s.x + 11 * u; const hy = s.y - 10 * u;
      g.fillStyle(0x3a2a10, 1);
      g.fillRect(hx - 5 * u, hy - 1 * u, 10 * u, 8 * u);
      g.fillTriangle(hx - 7 * u, hy, hx, hy - 7 * u, hx + 7 * u, hy);
      g.fillStyle(0xf2b134, 1);
      g.fillRect(hx - 4 * u, hy, 8 * u, 6 * u);
      g.fillTriangle(hx - 5.5 * u, hy - 0.5 * u, hx, hy - 5.5 * u, hx + 5.5 * u, hy - 0.5 * u);
    }
  });
}
