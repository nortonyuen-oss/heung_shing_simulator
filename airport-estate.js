'use strict';

// 機場規劃區 (Norton, 2026-12-20: 「整個 12x12 嘅機場預設模型，然後整 3 個 level 嘅擴充，好似公共屋村嘅做法」;
// 地盤越擴越大，立法會通過二跑、三跑先擴; then 「參考香港機場再佈局」). The housing estates' way
// (housing-estates.js) for the airport:
// - the player marks the site once (a 12 x 12 lot), paid in one sum;
// - the whole airport is planned: runways, taxiways, aprons, terminals and the parts round them;
// - it is built a phase at a time (分期), one slot a month;
// - each level after the first is a council resolution (二跑 / 三跑) and widens the site to the -row side.
// Laid out after 赤鱲角: the runways run parallel along the site, the terminals stand BETWEEN them with an
// apron on each runway's side (T1's north concourses face the second runway, T2 sits between the centre and the
// third, the way 三跑 was built north of the old airport), the landside (car park, fire station, fuel) at the east
// (+col) end. The plan is fixed in the map's own frame; rows count from the first level's top, so the
// expansions' rows are negative. A terminal with `turn` 2 faces -row (its art turned a half turn round).
// The tiles go into the modular airfield (airfield.js) and the parts are the parts pack's buildings
// (constants.js AIRPORT_PART_TYPES), so the aircraft (airfield-traffic.js) and the economy see one airfield.

const AIRPORT_ESTATE_COLS = 12;
const AIRPORT_ESTATE_LINK_ROW = '..T...T...T.';
const AIRPORT_ESTATE_FULL = (kind) => kind.repeat(AIRPORT_ESTATE_COLS);
const AIRPORT_ESTATE_LEVELS = Object.freeze([
  // 第一期: the south runway, T1 (the wave roof) with its apron on the runway side, the landside to the east
  Object.freeze({
    top: 0,
    bottom: 12,
    cost: 150000,
    daily: 10,                  // each route's daily flights: the old airport's 10 (Norton 2026-12-20)
    runway: 'south',            // 南跑道
    resolution: null,
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[9, AIRPORT_ESTATE_FULL('R')]]) }),
      Object.freeze({ tiles: Object.freeze([[7, AIRPORT_ESTATE_FULL('T')], [8, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[6, AIRPORT_ESTATE_FULL('A')]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_medium', 0, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_car_park', 0, 9]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_tower_small', 3, 9], ['airport_radar', 3, 11]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_fire_station', 0, 6], ['airport_fuel_farm', 2, 6]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', 4, 6], ['airport_light_mast', 5, 8], ['airport_light_mast', 5, 11]]) }),
    ]),
  }),
  // 二跑: the second runway to the north and T1's north concourses facing it across their own apron
  Object.freeze({
    top: -8,
    bottom: 12,
    cost: 90000,
    daily: 14,
    runway: 'north',            // 北跑道
    resolution: 'airportSecondRunwayProject',
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[-8, AIRPORT_ESTATE_FULL('R')]]) }),
      Object.freeze({ tiles: Object.freeze([[-6, AIRPORT_ESTATE_FULL('T')], [-7, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[-5, AIRPORT_ESTATE_FULL('A')]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -4, 0, 2]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -4, 4, 2]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -4, 8, 2]]) }),
    ]),
  }),
  // 三跑: the third runway north again; T2 between the centre runway and it (its wave roof facing the centre
  // runway, a concourse facing the third), the large tower in the middle of the field
  Object.freeze({
    top: -20,
    bottom: 12,
    cost: 120000,
    daily: 18,
    runway: 'third',            // 三跑
    resolution: 'airportThirdRunwayProject',
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[-20, AIRPORT_ESTATE_FULL('R')]]) }),
      Object.freeze({ tiles: Object.freeze([[-18, AIRPORT_ESTATE_FULL('T')], [-19, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[-10, AIRPORT_ESTATE_FULL('T')], [-9, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[-11, AIRPORT_ESTATE_FULL('A')], [-17, '......AAAAAA']]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_medium', -17, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', -16, 6, 2]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_tower_large', -16, 10], ['airport_radar', -14, 10]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_fire_station', -13, 10], ['airport_light_mast', -14, 11]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', -12, 6], ['airport_light_mast', -12, 8]]) }),
    ]),
  }),
]);

// ── the plan (pure) ──────────────────────────────────────────────────────────────────────────────────
function airportEstatePartSize(type) {
  const part = typeof AIRPORT_PART_TYPES !== 'undefined' ? AIRPORT_PART_TYPES[type] : null;
  return part ? part.size : 1;
}

// Every tile a slot lays ({row, col, kind}) and every building it raises ({type, row, col, size}), relative to the site.
function getAirportEstateSlotItems(slot) {
  const tiles = [];
  (slot.tiles || []).forEach(([row, line]) => [...line].forEach((kind, col) => { if (kind !== '.') tiles.push({ row, col, kind }); }));
  const buildings = (slot.buildings || []).map(([type, row, col, turn = 0]) => ({ type, row, col, turn, size: airportEstatePartSize(type) }));
  return { tiles, buildings };
}

// The tiles a level adds to the site (the rows it widens it by), relative to the site.
function getAirportEstateLevelLand(level) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  if (!def) return [];
  const prev = level > 1 ? AIRPORT_ESTATE_LEVELS[level - 2] : null;
  const isOld = (row) => !!prev && row >= prev.top && row < prev.bottom;
  const out = [];
  for (let row = def.top; row < def.bottom; row++) {
    if (isOld(row)) continue;
    for (let col = 0; col < AIRPORT_ESTATE_COLS; col++) out.push({ row, col });
  }
  // and any building of the level that stands on the older land
  def.slots.forEach((slot) => getAirportEstateSlotItems(slot).buildings.forEach((b) => {
    for (let r = 0; r < b.size; r++) {
      if (!isOld(b.row + r)) continue;
      for (let c = 0; c < b.size; c++) out.push({ row: b.row + r, col: b.col + c });
    }
  }));
  return out;
}

function getAirportEstateLevelRows(level) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  return def ? def.bottom - def.top : 0;
}

// What a level comes to: runways, gates, terminals.
function summarizeAirportEstateLevel(level) {
  let runways = 0; let gates = 0; let terminals = 0;
  AIRPORT_ESTATE_LEVELS.slice(0, level).forEach((def) => def.slots.forEach((slot) => {
    const items = getAirportEstateSlotItems(slot);
    if (items.tiles.some((t) => t.kind === 'R')) runways += 1;
    items.buildings.forEach((b) => {
      if (b.type === 'airport_terminal_medium') { gates += 3; terminals += 1; }
      if (b.type === 'airport_terminal_small') { gates += 2; terminals += 1; }
    });
  }));
  return { runways, gates, terminals, rows: getAirportEstateLevelRows(level), cols: AIRPORT_ESTATE_COLS };
}

// ── the estate in the city ───────────────────────────────────────────────────────────────────────────
function normalizeAirportEstate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const row = Math.round(Number(raw.row)); const col = Math.round(Number(raw.col));
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  const level = Math.max(1, Math.min(AIRPORT_ESTATE_LEVELS.length, Math.round(Number(raw.level) || 1)));
  const slot = Math.max(0, Math.min(AIRPORT_ESTATE_LEVELS[level - 1].slots.length, Math.round(Number(raw.slot) || 0)));
  const out = { row, col, level, slot, lastBuildMonth: Number.isFinite(Number(raw.lastBuildMonth)) ? Number(raw.lastBuildMonth) : -1, blocked: Math.max(0, Number(raw.blocked) || 0) };
  const overrun = Math.round(Number(raw.overrun) || 0);
  if (overrun > 0) out.overrun = overrun;
  return out;
}

const AIRPORT_ESTATE_RUNWAY_NAMES = Object.freeze({ south: '南跑道', north: '北跑道', third: '三跑' });

function getAirportEstateRunwayName(level) {
  const id = AIRPORT_ESTATE_LEVELS[level - 1]?.runway;
  return id ? airportEstateUiT(`airportEstate.runway.${id}`, AIRPORT_ESTATE_RUNWAY_NAMES[id]) : '';
}

// The daily flights each route may have from the estate as far as it is built (the first level's from the
// day the site is marked; 0 without one).
function getAirportEstateDailyCap() {
  if (!getAirportEstate()) return 0;
  return AIRPORT_ESTATE_LEVELS[Math.max(1, getAirportEstateLevelReached()) - 1].daily;
}

// 三跑 goes over budget (Norton 2026-12-20): three times in ten with 廉政公署, seven in ten without; the
// overrun is 30% to 60% of the level's cost. Pure: { overrun, amount }.
function rollAirportThirdRunwayOverrun(rand = Math.random, icac = false, cost = AIRPORT_ESTATE_LEVELS[2].cost) {
  if (!(rand() < (icac ? 0.3 : 0.7))) return { overrun: false, amount: 0 };
  return { overrun: true, amount: Math.round(cost * (0.3 + 0.3 * rand()) / 1000) * 1000 };
}

// The overrun lands: off the treasury, a forum thread and the news, and the city laughed at.
function applyAirportThirdRunwayOverrun(estate, amount) {
  if (typeof city === 'undefined' || !(amount > 0)) return;
  city.budget = (Number(city.budget) || 0) - amount;
  estate.overrun = amount;
  city.cityRidicule = Math.max(0, Math.min(100, (Number(city.cityRidicule) || 0) + 8));
  const money = `$${amount.toLocaleString()}`;
  const headline = `【三跑超支】三跑系統工程超支${money}　庫房埋單　網民：又係咁？`;
  if (typeof addCityNews === 'function') addCityNews(headline);
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.overrun', '三跑工程超支 ${amount}，由政府庫房支付。', { amount: amount.toLocaleString() }), 'warning');
  }
  if (typeof addForumPost !== 'function') return;
  const year = Math.floor(Number(city.year) || 0);
  const month = Math.floor(Number(city.month) || 1);
  addForumPost({
    headline,
    body: [
      `機場管理局今日承認，三跑系統工程因填海地基、物料價格同工期延誤，預算再超支${money}，差額由政府庫房承擔。`,
      '當局強調工程「整體進度理想」，又話超支屬「國際大型基建常見現象」。',
      '有立法會議員質疑當初預算過份樂觀，要求公開所有合約同顧問報告。',
    ],
    source: 'local',
    social: {
      likes: 1200,
      laughs: 6800,
      angry: 9400,
      commentCount: 5200,
      shares: 3100,
      comments: [
        { author: '香城納稅人', text: '每次大基建都超支，預算係咪擲骰仔擲出嚟？🎲' },
        { author: '機場常客', text: '跑道起好就算，不過下次可唔可以預算準少少……' },
        { author: '熱血時評', text: '超支有人負責未？定係又一句「汲取經驗」就算？😡' },
        { author: '飛機迷', text: '起完三跑記得叫埋我睇首航！✈️' },
      ],
    },
  }, {
    id: `airport-third-runway-overrun-${year}-${month}`,
    category: '城中熱話',
    author: '香城討論區',
    outcome: 'overrun',
    year,
    month,
  });
}

function getAirportEstate() {
  if (typeof city === 'undefined') return null;
  if (city.airportEstate && !city.airportEstate.__normalized) {
    const estate = normalizeAirportEstate(city.airportEstate);
    city.airportEstate = estate ? Object.defineProperty(estate, '__normalized', { value: true, enumerable: false }) : null;
  }
  return city.airportEstate || null;
}

function airportEstateUiT(key, fallback, vars = {}) {
  const fill = (text) => String(text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  if (typeof t !== 'function') return fill(fallback);
  const out = t(key, vars);
  return out && out !== key ? out : fill(fallback);
}

function isAirportEstateLevelApproved(level) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  if (!def) return false;
  if (!def.resolution || city.sandbox) return true;
  return typeof isCouncilResolutionApproved === 'function' && isCouncilResolutionApproved(def.resolution);
}

function isAirportEstateComplete(estate = getAirportEstate(), level = estate?.level) {
  if (!estate) return false;
  if (estate.level > level) return true;
  return estate.level === level && estate.slot >= AIRPORT_ESTATE_LEVELS[level - 1].slots.length;
}

// The level the council resolution of `level` needs the airport at (二跑 needs the first level built, and so on).
function getAirportEstateLevelReached() {
  const estate = getAirportEstate();
  if (!estate) return 0;
  return isAirportEstateComplete(estate) ? estate.level : estate.level - 1;
}

function airportEstateTileFree(row, col) {
  if (!isInsideMap(row, col)) return false;
  if (typeof getAirfieldKind === 'function' && getAirfieldKind(row, col)) return true;   // its own paving
  return typeof airfieldTileIsFree === 'function' ? airfieldTileIsFree(row, col) : true;
}

// The tiles of the land a level needs that something else stands on (a building, a road, the sea).
function getAirportEstateBlockedTiles(row, col, level) {
  return getAirportEstateLevelLand(level)
    .map((tile) => ({ row: row + tile.row, col: col + tile.col }))
    .filter((tile) => !airportEstateTileFree(tile.row, tile.col) && !isAirportEstateOwnBuildingTile(tile.row, tile.col));
}

function isAirportEstateOwnBuildingTile(row, col) {
  const estate = getAirportEstate();
  if (!estate || typeof activeScene === 'undefined') return false;
  const sprite = activeScene?.buildingSprites?.get?.(getTileId(row, col));
  const type = sprite ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)]?.type : null;
  return !!(type && typeof AIRPORT_PART_TYPES !== 'undefined' && AIRPORT_PART_TYPES[type]);
}

// Why the airport cannot be planned at (row, col), or ''.
function whyNotAirportEstate(row, col) {
  if (!(typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked())) {
    return airportEstateUiT('airportEstate.locked', '機場規劃要立法會通過【我愛玫瑰園計劃】先做得。');
  }
  if (getAirportEstate()) return airportEstateUiT('airportEstate.exists', '香城已經有一個機場規劃區：撳機場睇擴建進度。');
  if (getAirportEstateBlockedTiles(row, col, 1).length) {
    return airportEstateUiT('airportEstate.blocked', '呢度唔夠位：機場要 12×12 格平地，唔可以有路、建築或者海。');
  }
  return '';
}

function placeAirportEstate(scene, row, col) {
  const why = whyNotAirportEstate(row, col);
  if (why) { if (typeof showToast === 'function') showToast(why, 'warning'); return false; }
  if (!spendBudget(AIRPORT_ESTATE_LEVELS[0].cost)) {
    if (typeof showToast === 'function') showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }
  city.airportEstate = { row, col, level: 1, slot: 0, lastBuildMonth: -1, blocked: 0 };
  // the first phase starts at once (the runway); the rest a month at a time
  buildNextAirportEstateSlot(scene);
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.started', '機場動工：跑道、滑行道、停機坪同客運大樓會逐期落成。'), 'success');
  }
  return true;
}

function airportEstateMonth() {
  return typeof getCityMonthIndex === 'function' ? getCityMonthIndex() : Math.floor((Number(city.tick) || 0) / 30);
}

function prepareAirportEstateTile(scene, row, col) {
  if (typeof removeTree === 'function') removeTree(scene, row, col);
  if (zoneMap?.[row]?.[col] && zoneMap[row][col] !== ZONE_NONE && typeof removeZoneOverlay === 'function') removeZoneOverlay(scene, row, col);
}

// One phase: its tiles laid and its buildings raised, free (the level was paid for). A tile something has
// since taken is left out.
function buildNextAirportEstateSlot(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  const estate = getAirportEstate();
  if (!estate || !scene) return false;
  const def = AIRPORT_ESTATE_LEVELS[estate.level - 1];
  const slot = def.slots[estate.slot];
  if (!slot) return false;
  const { tiles, buildings } = getAirportEstateSlotItems(slot);
  let laid = 0;
  tiles.forEach((tile) => {
    const row = estate.row + tile.row; const col = estate.col + tile.col;
    if (!airportEstateTileFree(row, col)) return;
    prepareAirportEstateTile(scene, row, col);
    getAirfieldState().tiles[`${row}:${col}`] = tile.kind;
    laid += 1;
  });
  if (laid && typeof onAirfieldChanged === 'function') onAirfieldChanged(scene);
  buildings.forEach((b) => {
    const row = estate.row + b.row; const col = estate.col + b.col;
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) prepareAirportEstateTile(scene, row + r, col + c);
    placeInfraBuilding(scene, row, col, b.type, null, { estate: true, artTurn: b.turn });
  });
  estate.slot += 1;
  estate.lastBuildMonth = airportEstateMonth();
  return true;
}

// Monthly: the next phase, or - a level built and the next approved - the next level, once its land is clear
// and its cost paid.
function growAirportEstate(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  const estate = getAirportEstate();
  if (!estate || !scene) return false;
  const month = airportEstateMonth();
  if (month <= estate.lastBuildMonth) return false;
  if (!isAirportEstateComplete(estate)) return buildNextAirportEstateSlot(scene);
  const next = estate.level + 1;
  if (!AIRPORT_ESTATE_LEVELS[next - 1] || !isAirportEstateLevelApproved(next)) return false;
  const blocked = getAirportEstateBlockedTiles(estate.row, estate.col, next);
  estate.blocked = blocked.length;
  if (blocked.length) {
    if (estate.blockedNoticeMonth !== month && typeof showToast === 'function') {
      estate.blockedNoticeMonth = month;
      showToast(airportEstateUiT('airportEstate.expansionBlocked', '機場擴建地盤有 {count} 格被佔用：清走擴建地盤（擺放時嘅黃框）入面嘅建築同路先可以擴建。', { count: blocked.length }), 'warning');
    }
    return false;
  }
  if (!spendBudget(AIRPORT_ESTATE_LEVELS[next - 1].cost)) return false;
  estate.level = next;
  estate.slot = 0;
  estate.blocked = 0;
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT(`airportEstate.level${next}`, next === 2 ? '北跑道動工：第二條跑道同新客運大樓會逐期落成。' : '三跑系統動工：第三條跑道同大型控制塔會逐期落成。'), 'success');
  }
  if (next === 3) {
    const icac = typeof isPolicyActive === 'function' && isPolicyActive('icac');
    const roll = rollAirportThirdRunwayOverrun(Math.random, icac);
    if (roll.overrun) applyAirportThirdRunwayOverrun(estate, roll.amount);
  }
  return buildNextAirportEstateSlot(scene);
}

// 舊機場過渡 (Norton 2026-12-20: 「release 之後現有機場無縫轉至第一版機場」): a saved city's old airport (the
// one-building 機場, with any 客運大樓 B or second runway beside it) becomes the planned airport's first level,
// built in full and free, its routes kept. It goes where a 12 x 12 site covers the old lot and nothing else
// stands; if none does, the old airport stays as it was. Pure: the 12 x 12 corner to use, or null.
// `lots`: the old airport's buildings' lots { row, col, rows, cols }; `tileOk(row, col)`: the tile is clear
// land if the old buildings went (they themselves are on `lots`).
function pickLegacyAirportEstateSite(lots, tileOk, size = AIRPORT_ESTATE_COLS) {
  const airport = lots[0];
  if (!airport) return null;
  const onLot = (r, c) => lots.some((l) => r >= l.row && r < l.row + l.rows && c >= l.col && c < l.col + l.cols);
  const fits = (row, col) => {
    for (let r = row; r < row + size; r++) for (let c = col; c < col + size; c++) {
      if (!onLot(r, c) && !tileOk(r, c)) return false;
    }
    return true;
  };
  // the old airport's own corner first, then the nearest that still covers its lot
  const tries = [];
  for (let dr = 0; dr <= Math.max(0, size - airport.rows); dr++) {
    for (let dc = 0; dc <= Math.max(0, size - airport.cols); dc++) tries.push([airport.row - dr, airport.col - dc, dr + dc]);
  }
  tries.sort((a, b) => a[2] - b[2]);
  const hit = tries.find(([row, col]) => fits(row, col));
  return hit ? { row: hit[0], col: hit[1] } : null;
}

const LEGACY_AIRPORT_TYPES = Object.freeze(['airport', 'airport_terminal', 'airport_runway']);

// The old airport's pictures once it has gone, unless a building still standing draws from them: the
// browser holds only what the city shows (a phone's memory - memory-budget.js) and fetches them again for
// a later city that has an old airport. The desktop app loads its fixed art once and keeps it.
function releaseLegacyAirportTextures(scene, records) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform !== 'web' || !scene?.textures || !Array.isArray(records)) return [];
  const keyOf = (record) => {
    if (!record) return '';
    const sprite = record.spriteKey || (typeof deriveFallbackSpriteKey === 'function' ? deriveFallbackSpriteKey(record) : '');
    return typeof getSpriteBuildingTextureKey === 'function' ? getSpriteBuildingTextureKey(sprite) : sprite;
  };
  const inUse = new Set(Object.values(typeof buildingData !== 'undefined' && buildingData ? buildingData : {}).map(keyOf));
  const released = [];
  new Set(records.map(keyOf)).forEach((key) => {
    if (!key || inUse.has(key) || !scene.textures.exists(key)) return;
    scene.textures.remove(key);
    released.push(key);
  });
  return released;
}

function convertLegacyAirportToEstate(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  if (!scene || typeof buildingData === 'undefined' || !buildingData || getAirportEstate()) return false;
  const lots = [];
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!LEGACY_AIRPORT_TYPES.includes(record?.type)) return;
    const [row, col] = id.split(':').map(Number);
    const lot = { row, col, rows: Number(record.footprintRows) || 1, cols: Number(record.footprintCols) || 1, type: record.type };
    if (record.type === 'airport') lots.unshift(lot); else lots.push(lot);
  });
  if (!lots.length || lots[0].type !== 'airport') return false;
  const tileOk = (row, col) => isInsideMap(row, col) && airportEstateTileFree(row, col);
  const site = pickLegacyAirportEstateSite(lots, tileOk);
  if (!site) return false;
  // the routes as they were (with no airport between the old going and the new laid, they would be cut to nothing)
  const routes = city.airportRoutes ? JSON.parse(JSON.stringify(city.airportRoutes)) : null;
  // the old buildings go (no refund: the new airport is free), then the first level is laid in full
  const oldRecords = lots.map((lot) => buildingData[`${lot.row}:${lot.col}`]).filter(Boolean);
  lots.forEach((lot) => { if (typeof removeBuilding === 'function') removeBuilding(scene, lot.row, lot.col); delete buildingData[`${lot.row}:${lot.col}`]; });
  if (typeof invalidateBuildingCountCache === 'function') invalidateBuildingCountCache();
  releaseLegacyAirportTextures(scene, oldRecords);
  city.airportEstate = { row: site.row, col: site.col, level: 1, slot: 0, lastBuildMonth: -1, blocked: 0 };
  const def = AIRPORT_ESTATE_LEVELS[0];
  while (getAirportEstate().slot < def.slots.length) buildNextAirportEstateSlot(scene);
  getAirportEstate().lastBuildMonth = airportEstateMonth();
  if (routes) { city.airportRoutes = routes; city.airportRoutesSeeded = true; }
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT('airportEstate.legacyConverted', '舊機場已經升級做機場規劃區第一期：南跑道同一號客運大樓，航線照舊。立法會通過北跑道就可以再擴建。'), 'success');
  }
  return true;
}

// The planned airport stands in for the old one wherever the city asks whether it has an airport (its
// effects, the medals, the chapters, the council's motions): 1 once its site is marked, else 0.
function getAirportEstateAirportCount() {
  return getAirportEstate() ? 1 : 0;
}

// The planned airport's middle (the shops and offices near an airport do better): [] without one.
function getAirportEstateCatalystLocations() {
  const estate = getAirportEstate();
  if (!estate) return [];
  const def = AIRPORT_ESTATE_LEVELS[estate.level - 1];
  return [{ row: estate.row + (def.top + def.bottom - 1) / 2, col: estate.col + (AIRPORT_ESTATE_COLS - 1) / 2 }];
}

// Whether (row, col) is on the airport's land as far as it is built (its inspect panel opens there).
function isAirportEstateTile(row, col) {
  const estate = getAirportEstate();
  if (!estate) return false;
  const def = AIRPORT_ESTATE_LEVELS[estate.level - 1];
  return row >= estate.row + def.top && row < estate.row + def.bottom && col >= estate.col && col < estate.col + AIRPORT_ESTATE_COLS;
}

function buildAirportEstateInspectHtml() {
  const estate = getAirportEstate();
  if (!estate) return '';
  const def = AIRPORT_ESTATE_LEVELS[estate.level - 1];
  const done = isAirportEstateComplete(estate);
  const sum = summarizeAirportEstateLevel(estate.level);
  const lines = [
    airportEstateUiT('airportEstate.inspect.level', '機場規劃：第 {level} 期（{rows}×{cols}）', { level: estate.level, rows: getAirportEstateLevelRows(estate.level), cols: AIRPORT_ESTATE_COLS }),
    airportEstateUiT('airportEstate.inspect.plan', '{runways} 條跑道，{terminals} 座客運大樓，{gates} 個閘口', sum),
    airportEstateUiT('airportEstate.inspect.runways', '跑道：{names}', {
      names: AIRPORT_ESTATE_LEVELS.slice(0, estate.level).map((_, i) => getAirportEstateRunwayName(i + 1)).join('、'),
    }),
    airportEstateUiT('airportEstate.inspect.daily', '每條航線每日最多 {count} 班', { count: getAirportEstateDailyCap() }),
    done
      ? airportEstateUiT('airportEstate.inspect.done', '本期已經落成')
      : airportEstateUiT('airportEstate.inspect.progress', '工程進度：{done}／{total} 期工程', { done: estate.slot, total: def.slots.length }),
  ];
  const next = AIRPORT_ESTATE_LEVELS[estate.level];
  if (next && done) {
    const title = typeof t === 'function' ? t(`resolution.${next.resolution}.title`) : next.resolution;
    lines.push(isAirportEstateLevelApproved(estate.level + 1)
      ? (estate.blocked
        ? airportEstateUiT('airportEstate.inspect.blocked', '擴建地盤有 {count} 格被佔用，清走先可以動工', { count: estate.blocked })
        : airportEstateUiT('airportEstate.inspect.nextCost', '下一期下個月動工，工程費 ${cost}', { cost: next.cost.toLocaleString() }))
      : airportEstateUiT('airportEstate.inspect.needsVote', '下一期：要立法會通過{title}', { title }));
    if (!isAirportEstateLevelApproved(estate.level + 1)) lines.push(...getAirportEstateConditionLines(next.resolution));
  }
  if (estate.overrun) {
    lines.push(airportEstateUiT('airportEstate.inspect.overrun', '三跑超支：${amount}（政府庫房支付）', { amount: estate.overrun.toLocaleString() }));
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  return `<div class="inspect-section airport-estate-section">${lines.map((line) => `<div>${esc(line)}</div>`).join('')}</div>`;
}

// The four marks the resolution waits on, each with where the city stands (✓ met, ✗ not yet).
function getAirportEstateConditionLines(resolutionId) {
  const def = typeof getCouncilResolutionDefinition === 'function' ? getCouncilResolutionDefinition(resolutionId) : null;
  if (!def || typeof city === 'undefined') return [];
  const growth = typeof getAirportGrowthNow === 'function' ? getAirportGrowthNow() : { dailyFlights: 0, dailyPassengers: 0 };
  const rows = [
    ['flights', def.requiresAirportDailyFlights, growth.dailyFlights, '每日航班 {current}／{count}'],
    ['passengers', def.requiresAirportDailyPassengers, growth.dailyPassengers, '每日旅客 {current}／{count}'],
    ['population', def.unlockPopulation, Number(city.population) || 0, '人口 {current}／{count}'],
    ['commercial', def.requiresCommercialCount, Number(city.commercialCount) || 0, '商業樓宇 {current}／{count}'],
  ];
  return rows.filter(([, need]) => need > 0).map(([id, need, now, fallback]) => `${now >= need ? '✓' : '✗'} `
    + airportEstateUiT(`airportEstate.condition.${id}`, fallback, { current: Math.floor(now).toLocaleString(), count: need.toLocaleString() }));
}

// The placement preview: the first level green (red where it may not go), the land the two expansions will
// need outlined beyond it.
function drawAirportEstatePlacementPreview(scene, row, col) {
  if (typeof drawFootprintGuide !== 'function') return;
  const ok = !whyNotAirportEstate(row, col);
  drawFootprintGuide(scene, row, col, AIRPORT_ESTATE_COLS, getAirportEstateLevelRows(1), ok);
  const g = scene.buildingGuideGraphic;
  if (!g || typeof getTileFaceVertices !== 'function') return;
  g.lineStyle(2, 0xffd166, 0.75);
  AIRPORT_ESTATE_LEVELS.slice(1).forEach(({ top, bottom }) => {
    const r0 = row + top; const r1 = row + bottom - 1;
    const vertices = [[r0, col], [r0, col + AIRPORT_ESTATE_COLS - 1], [r1, col], [r1, col + AIRPORT_ESTATE_COLS - 1]]
      .flatMap(([r, c]) => getTileFaceVertices(r, c, scene.offsetX, scene.offsetY, TILE_WIDTH / 2, TILE_HEIGHT / 2));
    let north = vertices[0]; let east = vertices[0]; let south = vertices[0]; let west = vertices[0];
    vertices.forEach((pt) => {
      if (pt.y < north.y) north = pt;
      if (pt.x > east.x) east = pt;
      if (pt.y > south.y) south = pt;
      if (pt.x < west.x) west = pt;
    });
    g.beginPath(); g.moveTo(north.x, north.y); g.lineTo(east.x, east.y); g.lineTo(south.x, south.y); g.lineTo(west.x, west.y);
    g.closePath(); g.strokePath();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, getAirportEstateSlotItems, getAirportEstateLevelLand, getAirportEstateLevelRows,
    summarizeAirportEstateLevel, normalizeAirportEstate, rollAirportThirdRunwayOverrun, AIRPORT_ESTATE_RUNWAY_NAMES, pickLegacyAirportEstateSite,
  };
}
