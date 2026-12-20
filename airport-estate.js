'use strict';

// 機場規劃區 (Norton, 2026-12-20: 「整個 12x12 嘅機場預設模型，然後整 3 個 level 嘅擴充，好似公共屋村嘅做法」;
// 地盤越擴越大，立法會通過二跑、三跑先擴). The housing estates' way (housing-estates.js) for the airport:
// - the player marks the site once (a 12 x 12 lot), paid in one sum;
// - the whole airport is planned: runway, taxiways, apron, terminals and the parts round them;
// - it is built a phase at a time (分期), one slot a month;
// - each level after the first is a council resolution (二跑 / 三跑) and widens the site 8 or 10 rows to the
//   +row side (the way the runways stack: each new runway beyond the last, its own terminals and apron between).
// The plan is fixed in the map's own frame: row 0 the terminals' landside, the runways toward +row.
// The tiles go into the modular airfield (airfield.js) and the parts are the parts pack's buildings
// (constants.js AIRPORT_PART_TYPES), so the aircraft (airfield-traffic.js) and the economy see one airfield.

const AIRPORT_ESTATE_COLS = 12;
const AIRPORT_ESTATE_LINK_ROW = '..T...T...T.';
const AIRPORT_ESTATE_LEVELS = Object.freeze([
  Object.freeze({
    rows: 12,
    cost: 150000,
    resolution: null,
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[9, 'RRRRRRRRRRRR']]) }),
      Object.freeze({ tiles: Object.freeze([[7, 'TTTTTTTTTTTT'], [8, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[6, 'AAAAAAAAAAAA']]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_medium', 0, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_tower_small', 0, 10], ['airport_radar', 0, 11]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_fire_station', 0, 6], ['airport_fuel_farm', 0, 8]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', 3, 11], ['airport_light_mast', 5, 10]]) }),
    ]),
  }),
  // 二跑: a second runway beyond the first, three small terminals (one in the first level's spare corner)
  Object.freeze({
    rows: 20,
    cost: 90000,
    resolution: 'airportSecondRunwayProject',
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[19, 'RRRRRRRRRRRR']]) }),
      Object.freeze({ tiles: Object.freeze([[17, 'TTTTTTTTTTTT'], [18, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[16, 'AAAAAAAAAAAA']]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', 12, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', 12, 4]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_small', 2, 6]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_car_park', 12, 8], ['airport_radar', 12, 11]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', 10, 3], ['airport_light_mast', 10, 8], ['airport_light_mast', 15, 10]]) }),
    ]),
  }),
  // 三跑: a third runway, a second wave-roof terminal and the large tower
  Object.freeze({
    rows: 30,
    cost: 120000,
    resolution: 'airportThirdRunwayProject',
    slots: Object.freeze([
      Object.freeze({ tiles: Object.freeze([[29, 'RRRRRRRRRRRR']]) }),
      Object.freeze({ tiles: Object.freeze([[27, 'TTTTTTTTTTTT'], [28, AIRPORT_ESTATE_LINK_ROW]]) }),
      Object.freeze({ tiles: Object.freeze([[26, 'AAAAAAAAAAAA']]) }),
      Object.freeze({ buildings: Object.freeze([['airport_terminal_medium', 20, 0]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_tower_large', 20, 10], ['airport_radar', 22, 10]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_car_park', 20, 6]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_fire_station', 23, 6], ['airport_fuel_farm', 23, 8]]) }),
      Object.freeze({ buildings: Object.freeze([['airport_light_mast', 25, 8], ['airport_light_mast', 25, 11]]) }),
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
  const buildings = (slot.buildings || []).map(([type, row, col]) => ({ type, row, col, size: airportEstatePartSize(type) }));
  return { tiles, buildings };
}

// The tiles a level adds to the site (the rows it widens it by), relative to the site.
function getAirportEstateLevelLand(level) {
  const def = AIRPORT_ESTATE_LEVELS[level - 1];
  if (!def) return [];
  const from = level > 1 ? AIRPORT_ESTATE_LEVELS[level - 2].rows : 0;
  const out = [];
  for (let row = from; row < def.rows; row++) for (let col = 0; col < AIRPORT_ESTATE_COLS; col++) out.push({ row, col });
  // and any building of the level that stands on the older land (二跑's terminal in the first level's corner)
  def.slots.forEach((slot) => getAirportEstateSlotItems(slot).buildings.forEach((b) => {
    if (b.row >= from) return;
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) out.push({ row: b.row + r, col: b.col + c });
  }));
  return out;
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
  return { runways, gates, terminals, rows: AIRPORT_ESTATE_LEVELS[level - 1]?.rows ?? 0, cols: AIRPORT_ESTATE_COLS };
}

// ── the estate in the city ───────────────────────────────────────────────────────────────────────────
function normalizeAirportEstate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const row = Math.round(Number(raw.row)); const col = Math.round(Number(raw.col));
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  const level = Math.max(1, Math.min(AIRPORT_ESTATE_LEVELS.length, Math.round(Number(raw.level) || 1)));
  const slot = Math.max(0, Math.min(AIRPORT_ESTATE_LEVELS[level - 1].slots.length, Math.round(Number(raw.slot) || 0)));
  return { row, col, level, slot, lastBuildMonth: Number.isFinite(Number(raw.lastBuildMonth)) ? Number(raw.lastBuildMonth) : -1, blocked: Math.max(0, Number(raw.blocked) || 0) };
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
    placeInfraBuilding(scene, row, col, b.type, null, { estate: true });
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
      showToast(airportEstateUiT('airportEstate.expansionBlocked', '機場擴建地盤有 {count} 格被佔用：清走機場 +行方向嗰邊嘅建築同路先可以擴建。', { count: blocked.length }), 'warning');
    }
    return false;
  }
  if (!spendBudget(AIRPORT_ESTATE_LEVELS[next - 1].cost)) return false;
  estate.level = next;
  estate.slot = 0;
  estate.blocked = 0;
  if (typeof showToast === 'function') {
    showToast(airportEstateUiT(`airportEstate.level${next}`, next === 2 ? '二跑系統動工：第二條跑道同新客運大樓會逐期落成。' : '三跑系統動工：第三條跑道同大型控制塔會逐期落成。'), 'success');
  }
  return buildNextAirportEstateSlot(scene);
}

// Whether (row, col) is on the airport's land as far as it is built (its inspect panel opens there).
function isAirportEstateTile(row, col) {
  const estate = getAirportEstate();
  if (!estate) return false;
  const rows = AIRPORT_ESTATE_LEVELS[estate.level - 1].rows;
  return row >= estate.row && row < estate.row + rows && col >= estate.col && col < estate.col + AIRPORT_ESTATE_COLS;
}

function buildAirportEstateInspectHtml() {
  const estate = getAirportEstate();
  if (!estate) return '';
  const def = AIRPORT_ESTATE_LEVELS[estate.level - 1];
  const done = isAirportEstateComplete(estate);
  const sum = summarizeAirportEstateLevel(estate.level);
  const lines = [
    airportEstateUiT('airportEstate.inspect.level', '機場規劃：第 {level} 期（{rows}×{cols}）', { level: estate.level, rows: def.rows, cols: AIRPORT_ESTATE_COLS }),
    airportEstateUiT('airportEstate.inspect.plan', '{runways} 條跑道，{terminals} 座客運大樓，{gates} 個閘口', sum),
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
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  return `<div class="inspect-section airport-estate-section">${lines.map((line) => `<div>${esc(line)}</div>`).join('')}</div>`;
}

// The placement preview: the first level green (red where it may not go), the land the two expansions will
// need outlined beyond it.
function drawAirportEstatePlacementPreview(scene, row, col) {
  if (typeof drawFootprintGuide !== 'function') return;
  const ok = !whyNotAirportEstate(row, col);
  drawFootprintGuide(scene, row, col, AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS[0].rows, ok);
  const g = scene.buildingGuideGraphic;
  if (!g || typeof getTileFaceVertices !== 'function') return;
  const last = AIRPORT_ESTATE_LEVELS[AIRPORT_ESTATE_LEVELS.length - 1].rows;
  g.lineStyle(2, 0xffd166, 0.75);
  [AIRPORT_ESTATE_LEVELS[1].rows, last].forEach((rows) => {
    const vertices = [[row, col], [row, col + AIRPORT_ESTATE_COLS - 1], [row + rows - 1, col], [row + rows - 1, col + AIRPORT_ESTATE_COLS - 1]]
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
    AIRPORT_ESTATE_COLS, AIRPORT_ESTATE_LEVELS, getAirportEstateSlotItems, getAirportEstateLevelLand,
    summarizeAirportEstateLevel, normalizeAirportEstate,
  };
}
