// 港澳碼頭 (Norton 2027-01-01: 試埋將港澳碼頭配水翼船既設計。直接點去澳門): the Macau Ferry Terminal, and the jetfoils that
// sail from it. One press builds the terminal and opens the 澳門 line with a jetfoil on it; the boats lie in the
// channel between its two piers. From its window jetfoils can be sent to the other ports of the Greater Bay Area too
// (Norton 2027-01-02: 港澳碼頭加埋其他大灣區航線可以選擇; region-connections.js REGION_SEA_DESTINATIONS).
//
// It is two things at once. To the city it is a building: six 4x4 pieces of a 12x8 lot of sea, drawn as the 信德中心's
// are (shun-tak.js: shunTakLot, shunTakFacing, shunTakPart), part 1 to 3 the outer pier and 4 to 6 the terminal's. To the
// transport company it is a ferry pier (ferry.js) of kind 'macau' at the lot's corner, whose `land` is the shore side.
//
// Its lot starts two tiles out from the shore: its glazed way in crosses those two, over a road or the water, and comes
// down on the third. Built right off a 信德中心's sea side it meets the podium, as the real one does.
//
// Places on the lot are measured in tiles as (along, out): along from the right-hand end of someone looking out to sea,
// out from the lot's landward edge. Metres on the model (building-models-draft/shuntak/ferry.py): along = (X + 24.7) / 20,
// out = (-52.5 - Y) / 20.

const MACAU_TERMINAL = Object.freeze({
  kind: 'macau',
  type: 'macau_terminal',
  long: 12,
  deep: 8,
  way: Object.freeze([3, 4, 5]),      // the tiles along the lot its glazed way crosses over
  wayReach: 2,                        // how far in front of the lot it reaches
  roadReach: 3,
  catchmentRadius: 10,                // a terminal draws from further than a ferry pier
  snap: 6,                            // tiles from a 信德中心's own place for it at which it takes that
  // where a jetfoil lies, at one of the gangways in the channel, one for each of FERRY_JETFOIL_DESTINATIONS (ferry.js) in turn;
  // the end of the channel she leaves by ('right': the right-hand one), and how far out she is by then, to clear the others
  berths: Object.freeze([
    Object.freeze({ along: 1.385, out: 2.95, end: 'right' }),
    Object.freeze({ along: 10.685, out: 2.95, end: 'left' }),
    Object.freeze({ along: 9.085, out: 4.85, end: 'left' }),
    Object.freeze({ along: 2.885, out: 4.85, end: 'right' }),
    Object.freeze({ along: 6.435, out: 2.95, end: 'right', lane: 4.1 }),
    Object.freeze({ along: 6.91, out: 4.85, end: 'right', lane: 3.4 }),
  ]),
  // the two piers, for which of them a boat is in front of: [out from, out to] of the pieces' rows
  piers: Object.freeze({ inner: Object.freeze([0, 2.66]), outer: Object.freeze([5.14, 7.12]) }),
});

function isMacauTerminalPier(pier) {
  return pier?.kind === MACAU_TERMINAL.kind;
}

// The lot of a terminal whose sea side looks `facing`.
function getMacauTerminalFootprint(facing) {
  return facing === 'n' || facing === 's'
    ? { footprintCols: MACAU_TERMINAL.long, footprintRows: MACAU_TERMINAL.deep }
    : { footprintCols: MACAU_TERMINAL.deep, footprintRows: MACAU_TERMINAL.long };
}

function macauTerminalFacing(pier) { return FERRY_OPPOSITE[pier.land]; }

// (along, out) on a lot as a map point { r, c } (a tile's middle is whole numbers).
function getMacauTerminalPoint(row, col, facing, along, out) {
  const { footprintCols: cols, footprintRows: rows } = getMacauTerminalFootprint(facing);
  const point = { r: 0, c: 0 };
  const place = (dir, value) => {
    const [dr, dc] = FERRY_DIRS[dir];
    if (dr) point.r = dr > 0 ? row - 0.5 + value : row + rows - 0.5 - value;
    else point.c = dc > 0 ? col - 0.5 + value : col + cols - 0.5 - value;
  };
  place(facing, out);
  place(FERRY_OPPOSITE[SHUN_TAK_RIGHT_HAND[facing]], along);
  return point;
}

// The map tile `i` along and `j` out.
function getMacauTerminalTile(row, col, facing, i, j) {
  const { r, c } = getMacauTerminalPoint(row, col, facing, i + 0.5, j + 0.5);
  return [Math.round(r), Math.round(c)];
}

// The six pieces' anchor tiles, parts 1 to 6.
function getMacauTerminalPieces(row, col, facing) {
  return Array.from({ length: 6 }, (_, k) => {
    const i = (k % 3) * 4;
    const j = k < 3 ? 4 : 0;
    const a = getMacauTerminalTile(row, col, facing, i, j);
    const b = getMacauTerminalTile(row, col, facing, i + 3, j + 3);
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  });
}

// The berths, as ferryBerthEnds has a pier's: each leaves by its own end of the channel.
function getMacauTerminalBerths(pier) {
  const facing = macauTerminalFacing(pier);
  const right = SHUN_TAK_RIGHT_HAND[facing];
  return MACAU_TERMINAL.berths.map((b, k) => {
    const leave = b.end === 'right' ? right : FERRY_OPPOSITE[right];
    const berth = { ...getMacauTerminalPoint(pier.row, pier.col, facing, b.along, b.out), dir: leave };
    const point = getMacauTerminalPoint(pier.row, pier.col, facing, b.end === 'right' ? -1.5 : MACAU_TERMINAL.long + 1.5, b.lane ?? b.out);
    return { side: `berth${k + 1}`, leave, berth, point, tile: [Math.round(point.r), Math.round(point.c)] };
  });
}

// The tiles under the glazed way, and the shore it comes down on.
function getMacauTerminalWayTiles(row, col, facing) {
  return MACAU_TERMINAL.way.flatMap((i) => Array.from({ length: MACAU_TERMINAL.wayReach }, (_, k) => getMacauTerminalTile(row, col, facing, i, -1 - k)));
}

function getMacauTerminalShoreTiles(row, col, facing) {
  return MACAU_TERMINAL.way.map((i) => getMacauTerminalTile(row, col, facing, i, -1 - MACAU_TERMINAL.wayReach));
}

/**
 * Whether a terminal may stand with its lot's top corner at (row, col) looking `facing`. Pure; ctx as
 * whyNotFerryPierAt's, with isLand(r, c). Null, or a code: 'outside', 'notSea', 'occupied', 'notShore', 'noRoad'.
 */
function whyNotMacauTerminalAt(row, col, facing, ctx) {
  const { footprintCols: cols, footprintRows: rows } = getMacauTerminalFootprint(facing);
  if (!ctx.isInside(row, col) || !ctx.isInside(row + rows - 1, col + cols - 1)) return 'outside';
  const shore = getMacauTerminalShoreTiles(row, col, facing);
  if (!shore.every(([r, c]) => ctx.isInside(r, c) && ctx.isLand(r, c))) return 'notShore';
  for (let r = row; r < row + rows; r++) {
    for (let c = col; c < col + cols; c++) {
      if (!ctx.isWater(r, c) || ctx.isBridge(r, c)) return 'notSea';
      if (ctx.isBlocked(r, c)) return 'occupied';
    }
  }
  if (getMacauTerminalWayTiles(row, col, facing).some(([r, c]) => ctx.isBlocked(r, c) || ctx.isBridge(r, c))) return 'occupied';
  // both ends of the channel open, for the boats to come and go
  const ends = [-1, -2, MACAU_TERMINAL.long, MACAU_TERMINAL.long + 1].flatMap((i) => [2, 3, 4].map((j) => getMacauTerminalTile(row, col, facing, i, j)));
  if (!ends.every(([r, c]) => ctx.isInside(r, c) && ctx.isWater(r, c) && !ctx.isBlocked(r, c))) return 'notSea';
  // its way in comes down in a 信德中心: the streets are through there
  if (shore.every(([r, c]) => ctx.isPodium?.(r, c))) return null;
  const k = MACAU_TERMINAL.roadReach;
  const road = [...shore, ...getMacauTerminalWayTiles(row, col, facing)].some(([tr, tc]) => {
    for (let r = tr - k; r <= tr + k; r++) for (let c = tc - k; c <= tc + k; c++) if (ctx.isInside(r, c) && ctx.isRoad(r, c)) return true;
    return false;
  });
  return road ? null : 'noRoad';
}

function getMacauTerminalContext() {
  return {
    ...getFerryPierContext(),
    isLand: (r, c) => mapData[r][c] !== WATER,
    isPodium: (r, c) => {
      const piece = activeScene?.buildingSprites?.get(getTileId(r, c));
      return !!piece && buildingData[getTileId(piece.mapRow, piece.mapCol)]?.type === 'shun_tak_centre';
    },
  };
}

// A 信德中心's own place for the terminal: right off its sea side, end to end.
function getShunTakTerminalPlaces() {
  const out = new Map();
  Object.values(buildingData).forEach((record) => {
    if (record?.type !== 'shun_tak_centre' || out.has(record.shunTakLot)) return;
    const [row, col] = record.shunTakLot.split(':').map(Number);
    const facing = record.shunTakFacing;
    const lot = getShunTakFootprint(facing);
    const own = getMacauTerminalFootprint(facing);
    const gap = MACAU_TERMINAL.wayReach;
    out.set(record.shunTakLot, {
      facing,
      row: facing === 'n' ? row - gap - own.footprintRows : facing === 's' ? row + lot.footprintRows + gap : row,
      col: facing === 'w' ? col - gap - own.footprintCols : facing === 'e' ? col + lot.footprintCols + gap : col,
    });
  });
  return [...out.values()];
}

/**
 * The lot a press at (row, col) means: it fits itself round the tile, its back to the nearest shore - or takes its place
 * off the 信德中心 when that is near. { ok, code, row, col, facing, footprintCols, footprintRows }.
 */
function getMacauTerminalPlan(row, col) {
  const ctx = getMacauTerminalContext();
  const lot = (site) => ({ ...site, ...getMacauTerminalFootprint(site.facing) });
  const gap = (site) => {
    const { footprintCols: cols, footprintRows: rows } = getMacauTerminalFootprint(site.facing);
    return Math.max(site.row - row, row - (site.row + rows - 1), site.col - col, col - (site.col + cols - 1), 0);
  };
  const own = getShunTakTerminalPlaces().filter((site) => gap(site) <= MACAU_TERMINAL.snap)
    .find((site) => !whyNotMacauTerminalAt(site.row, site.col, site.facing, ctx));
  if (own) return { ok: true, code: '', ...lot(own) };
  let best = null;
  const order = ['outside', 'notSea', 'notShore', 'occupied', 'noRoad'];      // how near a refusal comes to being a place
  Object.keys(FERRY_DIRS).forEach((facing) => {
    const { footprintCols: cols, footprintRows: rows } = getMacauTerminalFootprint(facing);
    const across = facing === 'n' || facing === 's';
    for (let shift = -6; shift <= 6; shift++) {
      const site = { facing, row: row - Math.floor(rows / 2) + (across ? shift : 0), col: col - Math.floor(cols / 2) + (across ? 0 : shift) };
      const code = whyNotMacauTerminalAt(site.row, site.col, facing, ctx) || '';
      const score = (code ? order.indexOf(code) : 10) * 100 - Math.abs(shift);
      if (!best || score > best.score) best = { ...site, code, score };
    }
  });
  const { score, code, ...site } = best;
  return { ok: !code, code, ...lot(site) };
}

const MACAU_TERMINAL_REFUSALS = Object.freeze({
  outside: ['macauTerminal.place.sea', '港澳碼頭要 12 × 8 格開闊海面，兩邊都要通，畀水翼船出入。'],
  notSea: ['macauTerminal.place.sea', '港澳碼頭要 12 × 8 格開闊海面，兩邊都要通，畀水翼船出入。'],
  notShore: ['macauTerminal.place.shore', '港澳碼頭要近岸：佢條行人橋伸返上岸。'],
  occupied: ['ferry.pier.occupied', '呢度已經有嘢（避風塘、橋、碼頭或者建築物）。'],
  noRoad: ['macauTerminal.place.road', '行人橋落腳嗰邊 3 格內要有馬路。'],
  noWay: ['macauTerminal.place.way', '呢度冇水路出到地圖邊，水翼船開唔出去。'],
});

// Where a jetfoil from here leaves the map: the nearest water on its edge, or null.
function getMacauTerminalExit(pier) {
  const H = mapData.length; const W = mapData[0].length;
  const shelter = getFerryShelterTiles();
  const own = getFerryPierLot(pier);
  const passable = (r, c) => (mapData[r][c] === WATER || (typeof isBridgeTile === 'function' && isBridgeTile(r, c)))
    && !shelter.has(`${r}:${c}`) && !getFerryPierAt(r, c)
    && !(r >= own.row && r < own.row + own.rows && c >= own.col && c < own.col + own.cols);
  const starts = getMacauTerminalBerths(pier).map(({ tile }) => tile);
  const spots = findFerrySeaExits(starts, passable, H, W).filter(({ spot: [r, c] }) => mapData[r][c] === WATER);
  if (!spots.length) return null;
  const far = ({ spot: [r, c] }) => Math.min(...starts.map(([sr, sc]) => Math.abs(sr - r) + Math.abs(sc - c)));
  const { side, spot } = spots.reduce((a, b) => (far(b) < far(a) ? b : a));
  return { side, row: spot[0], col: spot[1] };
}

// The tool's word on a press at (row, col): { ok, reason, row, col, footprintCols, footprintRows } (tools.js).
function getMacauTerminalQuote(row, col) {
  const plan = getMacauTerminalPlan(row, col);
  return { ...plan, reason: plan.ok ? '' : ferryT(...MACAU_TERMINAL_REFUSALS[plan.code]) };
}

// Build it at the plan's lot, paid for already, and open its line. False when no boat could get out to sea.
function placeMacauTerminal(scene, { row, col, facing }) {
  const state = getFerryState();
  const pier = {
    id: `pier-${state.nextId++}`, kind: MACAU_TERMINAL.kind, row, col, land: FERRY_OPPOSITE[facing],
    name: ferryT('building.macauTerminal', '港澳碼頭'), waiting: 0, stormBacklog: 0,
  };
  state.piers.push(pier);
  placeShunTakPieces(scene, MACAU_TERMINAL.type, getMacauTerminalPieces(row, col, facing), { lot: getTileId(row, col), facing });
  markFerryNetworkChanged();
  openMacauSailing(pier.id);
  return true;
}

// The line from a terminal to a port - 澳門 as it is built, any of them from its window - with a jetfoil on it, in one press.
function openMacauSailing(pierId, destination = FERRY_JETFOIL_DESTINATION) {
  const pier = getFerryState().piers.find((p) => p.id === pierId);
  const exit = pier && getMacauTerminalExit(pier);
  if (!exit) {
    if (pier && typeof showToast === 'function') showToast(ferryT(...MACAU_TERMINAL_REFUSALS.noWay), 'warning');
    return false;
  }
  return startFerryOffMapRoute(pier, exit, destination);
}

function getMacauSailingRoute(pierId, destination = FERRY_JETFOIL_DESTINATION) {
  return getFerryState().routes.find((r) => r.offMap?.destination === destination && r.pierIds[0] === pierId) || null;
}

// The terminal's pieces are gone: its pier goes, and its lines (building-placement.js removeBuilding).
function removeMacauTerminalPier(lotId) {
  const state = getFerryState();
  const pier = state.piers.find((p) => isMacauTerminalPier(p) && getTileId(p.row, p.col) === lotId);
  if (!pier) return;
  state.routes.filter((r) => r.pierIds.includes(pier.id)).forEach((r) => removeFerryRoute(r.id));
  state.piers = state.piers.filter((p) => p !== pier);
  markFerryNetworkChanged();
}

// The bulldozer's side of it: the pier taken off the company's map (ferry.js) pulls the building down too.
function demolishMacauTerminalBuilding(scene, pier) {
  const piece = getMacauTerminalPieces(pier.row, pier.col, macauTerminalFacing(pier)).find(([r, c]) => buildingData[getTileId(r, c)]?.type === MACAU_TERMINAL.type);
  if (piece) removeBuilding(scene, piece[0], piece[1]);
}

// No building may go up under the glazed way (building-placement.js canPlaceBuilding).
let macauTerminalWayMemo = { key: null, tiles: new Set() };
function isMacauTerminalWayTile(row, col) {
  if (typeof getFerryState !== 'function' || typeof getTransportExpansionState !== 'function') return false;
  const key = `${ferryNetworkRevision}|${getFerryState().piers.length}`;
  if (macauTerminalWayMemo.key !== key || macauTerminalWayMemo.piers !== getFerryState().piers) {
    const tiles = new Set();
    getFerryState().piers.filter(isMacauTerminalPier).forEach((p) => {
      getMacauTerminalWayTiles(p.row, p.col, macauTerminalFacing(p)).forEach(([r, c]) => tiles.add(`${r}:${c}`));
    });
    macauTerminalWayMemo = { key, tiles, piers: getFerryState().piers };
  }
  return macauTerminalWayMemo.tiles.size > 0 && macauTerminalWayMemo.tiles.has(`${row}:${col}`);
}

// A boat by the terminal is drawn before or behind each piece by where she lies, not by screen height: in the channel she
// is in front of one pier and behind the other. True when that settles her.
function orderBoatByMacauTerminal(scene, sprite, point, pier) {
  const facing = macauTerminalFacing(pier);
  const zero = getMacauTerminalPoint(pier.row, pier.col, facing, 0, 0);
  const [sr, sc] = FERRY_DIRS[facing];
  const [lr, lc] = FERRY_DIRS[FERRY_OPPOSITE[SHUN_TAK_RIGHT_HAND[facing]]];
  const out = (point.r - zero.r) * sr + (point.c - zero.c) * sc;
  const along = (point.r - zero.r) * lr + (point.c - zero.c) * lc;
  if (along < -2.5 || along > MACAU_TERMINAL.long + 2.5 || out < -2.5 || out > MACAU_TERMINAL.deep + 2.5) return false;
  const [hr] = FERRY_DIRS[point.dir] || [0, 1];
  const endOn = (hr !== 0) === (sr !== 0);
  const halfOut = (endOn ? 1.37 : 0.45) / 2; const halfAlong = (endOn ? 0.45 : 1.37) / 2;
  const origin = isoToScreen(0, 0);
  const near = (dr, dc) => isoToScreen(dc, dr).y > origin.y;       // that way on the map is toward the viewer
  const seaNear = near(sr, sc); const leftNear = near(lr, lc);
  let behind = -Infinity; let before = Infinity;
  getMacauTerminalPieces(pier.row, pier.col, facing).forEach(([r, c], k) => {
    const piece = scene.buildingSprites?.get(getTileId(r, c));
    if (!piece) return;
    const a0 = (k % 3) * 4; const a1 = a0 + 4;
    const [o0, o1] = k < 3 ? MACAU_TERMINAL.piers.outer : MACAU_TERMINAL.piers.inner;
    const level = along + halfAlong > a0 && along - halfAlong < a1;
    let front = null;
    if (level && out - halfOut >= o1 - 0.1) front = seaNear;
    else if (level && out + halfOut <= o0 + 0.1) front = !seaNear;
    else if (!level && along > a1) front = leftNear;
    else if (!level) front = !leftNear;
    if (front === null || (!level && a0 !== (along > 6 ? 8 : 0))) return;
    if (front) behind = Math.max(behind, piece.depth); else before = Math.min(before, piece.depth);
  });
  if (behind > -Infinity && sprite.depth <= behind) sprite.setDepth(behind + 0.01);
  if (before < Infinity && sprite.depth >= before) sprite.setDepth(before - 0.01);
  return true;
}

// The ports to choose from: a row each, with its boats and last month's riders once the line is open, and the press that
// opens it or adds a boat. In the building's window and the pier's (ferry-ui.js).
function renderMacauTerminalPorts(pier) {
  const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const price = { price: FERRY_JETFOIL.vesselPrice.toLocaleString() };
  const rows = getRegionSeaDestinations(true).map(({ id, km }) => {
    const route = getMacauSailingRoute(pier.id, id);
    const fleet = route ? getFerryRouteVessels(route).length : 0;
    const full = fleet >= FERRY.maxVesselsPerRoute;
    const note = route
      ? `🚤 ${fleet} · ${ferryT('macauTerminal.lastMonth', '上月乘客')} ${(route.history?.at(-1)?.passengers || 0).toLocaleString()}`
      : `${Math.round(km)} km`;
    return `<div class="macau-port${route ? ' is-open' : ''}"><span><b>${esc(getRegionDestinationName(id))}</b><small>${esc(note)}</small></span>
      <button class="insp-action-btn" type="button" data-macau-terminal="${esc(pier.id)}" data-destination="${id}"${full ? ' disabled' : ''}>${esc(route
      ? ferryT('macauTerminal.addBoat', '加船（${price}）', price) : ferryT('macauTerminal.go', '開航（${price}）', price))}</button></div>`;
  });
  return `<div class="macau-ports">${rows.join('')}</div>`;
}

function buildMacauTerminalInspectHtml(lotId) {
  const pier = getFerryState().piers.find((p) => isMacauTerminalPier(p) && getTileId(p.row, p.col) === lotId);
  if (!pier) return '';
  return `<div class="insp-section"><div class="insp-section-title">🚤 ${ferryT('macauTerminal.line', '水翼船航線')}</div>
    <div class="insp-row">${ferryT('macauTerminal.waiting', '候船')} · 👤 ${Math.floor(pier.waiting || 0)}</div>${renderMacauTerminalPorts(pier)}</div>`;
}

// That press: the line opened when there is none, else another boat for it.
function pressMacauTerminal(pierId, destination = FERRY_JETFOIL_DESTINATION) {
  const route = getMacauSailingRoute(pierId, destination);
  if (!route) return openMacauSailing(pierId, destination);
  const bought = buyFerry(route.id);
  if (typeof showToast === 'function') {
    if (bought.ok) showToast(ferryT('macauTerminal.boatBought', '買咗一艘水翼船，即刻開去{place}。', { place: getRegionDestinationName(destination) }), 'success');
    else if (bought.code === 'full') showToast(ferryT('macauTerminal.full', '呢條航線最多 {n} 艘船。', { n: FERRY.maxVesselsPerRoute }), 'warning');
    else showToast(ferryT('macauTerminal.funds', '公司資金唔夠買水翼船（${price}）。', { price: FERRY_JETFOIL.vesselPrice.toLocaleString() }), 'warning');
  }
  return bought.ok;
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-macau-terminal]');
    if (!button) return;
    event.stopPropagation();
    pressMacauTerminal(button.dataset.macauTerminal, button.dataset.destination);
    if (typeof refreshInspectPanelLanguage === 'function') refreshInspectPanelLanguage();
    if (typeof refreshFerryUi === 'function') refreshFerryUi();
  });
}

if (typeof module !== 'undefined') {
  module.exports = { MACAU_TERMINAL, getMacauTerminalPoint, getMacauTerminalPieces, getMacauTerminalBerths, whyNotMacauTerminalAt };
}
