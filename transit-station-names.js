// ── Station names and codes: 地鐵站, 電車站, 輕鐵站, 碼頭 ─────────────────────────────
//
// Norton 2026-12-05 (docs/station-signs.md): a station is named after where it stands, as a bus stop
// is (transport-expansion.js getTransportStopAutoName) - the real locality on a real map, the district
// elsewhere, "碼頭" added for a pier - until the player renames it. Two or three stations of one kind
// in one place take （北）/（南） or （西）/（東）, as the real 大興（北）/大興（南）; more take their
// compass point from the group's middle.
//
// The name is kept in `station.name` (in the language of the moment, so every list, toast and tracker
// shows it), with `autoName: true` while it is the place's. syncTransitStationNames() renames them when
// a station comes or goes, the language changes, a district sign moves or another map loads.
//
// Also here: a tram stop's codes (13E / 14W, as the real tram stops). A light rail line's route number
// is light-rail.js's (LIGHT_RAIL_ROUTE_SERIES).

const TRANSIT_STATION_KINDS = Object.freeze(['metro', 'tram', 'lightRail', 'ferry']);

// The names a station was given before it was named after its place (any language): those of an old
// save are the place's from now on.
const TRANSIT_STATION_DEFAULT_NAMES = Object.freeze({
  metro: ['地鐵站 {n}', 'Metro Station {n}', '地下鉄駅 {n}'],
  tram: ['電車站 {n}', 'Tram Stop {n}', '電停 {n}', '電車站'],
  lightRail: ['輕鐵站 {n}', 'Light Rail Stop {n}', 'ライトレール駅 {n}', '輕鐵站'],
  ferry: ['渡輪碼頭 {n}', 'Ferry Pier {n}', 'フェリー埠頭 {n}'],
});

const TRANSIT_STATION_DEFAULT_PATTERNS = Object.freeze(Object.fromEntries(Object.entries(TRANSIT_STATION_DEFAULT_NAMES)
  .map(([kind, names]) => [kind, names.map((name) => new RegExp(`^${name.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{n}', '\\d+')}$`))])));

function isTransitStationDefaultName(kind, name) {
  const text = String(name || '').trim();
  if (!text) return true;
  return (TRANSIT_STATION_DEFAULT_PATTERNS[kind] || []).some((pattern) => pattern.test(text));
}

// A loaded station: named after its place when it has no name of the player's.
function isTransitStationAutoNamed(kind, raw) {
  if (raw?.autoName === true) return true;
  if (raw?.autoName === false) return false;
  return isTransitStationDefaultName(kind, raw?.name);
}

const TRANSIT_NAME_SUFFIX = Object.freeze({
  n: ['北', 'North'], s: ['南', 'South'], e: ['東', 'East'], w: ['西', 'West'], c: ['中', 'Central'],
  ne: ['東北', 'Northeast'], nw: ['西北', 'Northwest'], se: ['東南', 'Southeast'], sw: ['西南', 'Southwest'],
});

// The name of the place itself for a kind: a pier's ends in 碼頭 / Pier.
function transitStationBaseName(kind, place) {
  const zh = String(place?.zhRoot || place?.zh || '').trim();
  const en = String(place?.en || '').trim() || zh;
  if (!zh) return null;
  if (kind !== 'ferry') return { zh, en };
  return { zh: /碼頭$/.test(zh) ? zh : `${zh}碼頭`, en: /\bpier$/i.test(en) ? en : `${en} Pier` };
}

// Pure: { id -> { zh, en } } for the auto-named `stations` of one kind. `placeAt(row, col)` gives the
// place ({ zhRoot, en }) or null; a station with no place is left out (it keeps its name).
function computeTransitStationAutoNames(kind, stations, placeAt) {
  const groups = new Map();
  (stations || []).forEach((station) => {
    const base = transitStationBaseName(kind, placeAt(station.row, station.col));
    if (!base) return;
    if (!groups.has(base.zh)) groups.set(base.zh, { base, members: [] });
    groups.get(base.zh).members.push(station);
  });
  const names = new Map();
  const named = (station, base, key) => {
    if (!key) { names.set(station.id, { zh: base.zh, en: base.en }); return; }
    const [zh, en] = TRANSIT_NAME_SUFFIX[key] || [key, key];
    names.set(station.id, { zh: `${base.zh}（${zh}）`, en: `${base.en} (${en})` });
  };
  groups.forEach(({ base, members }) => {
    if (members.length === 1) { named(members[0], base, null); return; }
    const rows = members.map((s) => s.row); const cols = members.map((s) => s.col);
    const rowSpread = Math.max(...rows) - Math.min(...rows);
    const colSpread = Math.max(...cols) - Math.min(...cols);
    const byId = (a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true });
    if (members.length <= 3) {
      // along the way they are spread: north to south, or west to east
      const ns = rowSpread >= colSpread;
      const sorted = members.slice().sort((a, b) => (ns ? a.row - b.row || a.col - b.col : a.col - b.col || a.row - b.row) || byId(a, b));
      const keys = ns ? (sorted.length === 2 ? ['n', 's'] : ['n', 'c', 's']) : (sorted.length === 2 ? ['w', 'e'] : ['w', 'c', 'e']);
      sorted.forEach((station, i) => named(station, base, keys[i]));
      return;
    }
    // four or more: each its compass point from the group's middle; the same point twice numbered
    const midRow = rows.reduce((a, b) => a + b, 0) / rows.length;
    const midCol = cols.reduce((a, b) => a + b, 0) / cols.length;
    const reach = Math.max(1, rowSpread, colSpread) / 6;
    const pointOf = (s) => {
      const dr = s.row - midRow; const dc = s.col - midCol;
      const ns = dr < -reach ? 'n' : dr > reach ? 's' : '';
      const ew = dc < -reach ? 'w' : dc > reach ? 'e' : '';
      return `${ns}${ew}` || 'c';
    };
    const byPoint = new Map();
    members.slice().sort(byId).forEach((station) => {
      const point = pointOf(station);
      if (!byPoint.has(point)) byPoint.set(point, []);
      byPoint.get(point).push(station);
    });
    byPoint.forEach((list, point) => list.forEach((station, i) => {
      if (list.length === 1) { named(station, base, point); return; }
      const [zh, en] = TRANSIT_NAME_SUFFIX[point];
      names.set(station.id, { zh: `${base.zh}（${zh}${i + 1}）`, en: `${base.en} (${en} ${i + 1})` });
    }));
  });
  return names;
}

function getTransitStations(kind) {
  if (kind === 'metro') return typeof getMetroState === 'function' ? getMetroState().stations || [] : [];
  if (kind === 'tram') return typeof getTramState === 'function' ? getTramState().stops || [] : [];
  if (kind === 'lightRail') return typeof getLightRailState === 'function' ? getLightRailState().stations || [] : [];
  if (kind === 'ferry') return typeof getFerryState === 'function' ? getFerryState().piers || [] : [];
  return [];
}

// A pier's place is read at its middle (it is FERRY.pierRows x pierCols from its corner).
function getTransitStationAnchor(kind, station) {
  if (kind === 'ferry' && typeof FERRY !== 'undefined') {
    if (typeof getFerryPierLot === 'function') {
      const lot = getFerryPierLot(station);
      return { row: lot.row + Math.floor(lot.rows / 2), col: lot.col + Math.floor(lot.cols / 2) };
    }
    return { row: station.row + Math.floor((FERRY.pierRows || 1) / 2), col: station.col + Math.floor((FERRY.pierCols || 1) / 2) };
  }
  return { row: station.row, col: station.col };
}

let transitStationNameKey = '';
const transitStationAutoNames = new Map(); // `${kind}:${id}` -> { zh, en }

function transitStationNameLanguage() {
  return typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zh';
}

function transitStationPlaceKey() {
  let reference = '';
  if (typeof getBaseCityDistricts === 'function') {
    getBaseCityDistricts();
    reference = typeof baseCityDistrictsCacheSeedKey !== 'undefined' ? String(baseCityDistrictsCacheSeedKey) : '';
  }
  const signs = typeof getDistrictSigns === 'function'
    ? getDistrictSigns().map((s) => `${s.id}|${s.name}|${s.englishName || ''}|${s.row}|${s.col}|${s.radius || ''}`).join(',') : '';
  return `${reference}#${signs}`;
}

// Renames every auto-named station after its place (cheap when nothing changed). `force` after a
// station comes or goes.
function syncTransitStationNames(force = false) {
  if (typeof getDistrictNameForTile !== 'function') return false;
  const language = transitStationNameLanguage();
  const lists = TRANSIT_STATION_KINDS.map((kind) => [kind, getTransitStations(kind)]);
  const key = `${language}#${transitStationPlaceKey()}#${lists.map(([kind, list]) => `${kind}:${list.map((s) => `${s.id}@${s.row},${s.col}${s.autoName ? '' : '!'}`).join(';')}`).join('/')}`;
  if (!force && key === transitStationNameKey) return false;
  transitStationNameKey = key;
  transitStationAutoNames.clear();
  const placeAt = (row, col) => {
    try { return getDistrictNameForTile(row, col); } catch (error) { return null; }
  };
  lists.forEach(([kind, list]) => {
    const autos = list.filter((s) => s.autoName === true);
    const anchored = autos.map((s) => ({ ...getTransitStationAnchor(kind, s), id: s.id }));
    const names = computeTransitStationAutoNames(kind, anchored, placeAt);
    autos.forEach((station) => {
      const name = names.get(station.id);
      if (!name) return;
      transitStationAutoNames.set(`${kind}:${station.id}`, name);
      station.name = language === 'en' ? name.en : name.zh;
    });
  });
  return true;
}

// The station's name in Chinese and English while it is its place's (for a sign), or null.
function getTransitStationAutoName(kind, station) {
  if (!station?.autoName) return null;
  syncTransitStationNames();
  return transitStationAutoNames.get(`${kind}:${station.id}`) || null;
}

// The player's name for a station; an empty one gives it back its place's.
function renameTransitStation(kind, station, input) {
  if (!station) return false;
  const name = String(input ?? '').trim().slice(0, 40);
  if (!name) {
    station.autoName = true;
    syncTransitStationNames(true);
  } else {
    station.name = name;
    station.autoName = false;
    syncTransitStationNames(true);
  }
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// ── 電車站 codes ───────────────────────────────────────────────────────────────
// As the real tram stops (01E at the west end eastbound, odd; westbound even from the east end): a stop
// serves both ways, so it has both codes. A stop on a north-south street: southbound odd from the north
// end (S), northbound even from the south end (N). Pure: { id -> { forward, back } }, each
// { code, dir } with dir one of 'e' 'w' 's' 'n'.
function computeTramStopCodes(stops) {
  const codes = new Map();
  const pad = (n) => String(n).padStart(2, '0');
  const byId = (a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true });
  const ew = (stops || []).filter((s) => s.axis === 'ew');
  const ns = (stops || []).filter((s) => s.axis !== 'ew');
  const number = (list, along, other, odd, even, oddDir, evenDir) => {
    const up = list.slice().sort((a, b) => a[along] - b[along] || a[other] - b[other] || byId(a, b));
    up.forEach((stop, i) => codes.set(stop.id, { forward: { code: `${pad(2 * i + 1)}${odd}`, dir: oddDir } }));
    up.slice().reverse().forEach((stop, i) => { codes.get(stop.id).back = { code: `${pad(2 * i + 2)}${even}`, dir: evenDir }; });
  };
  number(ew, 'col', 'row', 'E', 'W', 'e', 'w');
  number(ns, 'row', 'col', 'S', 'N', 's', 'n');
  return codes;
}

// Names in the new language (and the panels show them).
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('languagechange', () => {
    if (syncTransitStationNames(true) && typeof refreshTransportUi === 'function') refreshTransportUi();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    TRANSIT_STATION_KINDS, TRANSIT_STATION_DEFAULT_NAMES, isTransitStationDefaultName, isTransitStationAutoNamed,
    transitStationBaseName, computeTransitStationAutoNames, computeTramStopCodes,
  };
}
