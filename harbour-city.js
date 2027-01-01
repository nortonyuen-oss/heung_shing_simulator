// 海港城 (Norton 2027-01-01: 三座分開起): 港威大廈, 海洋中心 and 海運大廈 at true size, three buildings the player lays out.
// The real ones make an L: going south along the shore 港威大廈, a road, 海洋中心, and from its seaward side 海運大廈
// straight out to sea.
//
// Each is drawn as the 信德中心 is (shun-tak.js: shunTakLot, shunTakFacing, shunTakPart): one 3D model
// (building-models-draft/harbourcity) seen from the map's four views and cut into pieces by where each point stands.
//
// A lot is measured in tiles on the model's own axes: i along it from the right-hand end of someone looking out of its
// front, j from its front back. Pieces are [i0, j0, i1, j1]. The front of 港威大廈 and of 海洋中心 is the sea side. The
// pier's is its north quay, so that i runs out to sea: its first row of tiles stands on the shore, the other nineteen in
// the water, and the round car ramp on two by two tiles of sea of its own off the north quay.

const HARBOUR_CITY = Object.freeze({
  gateway_towers: Object.freeze({
    size: Object.freeze([12, 4]),
    pieces: Object.freeze([[0, 0, 4, 4], [4, 0, 8, 4], [8, 0, 12, 4]].map(Object.freeze)),
  }),
  ocean_centre: Object.freeze({
    size: Object.freeze([6, 5]),
    pieces: Object.freeze([Object.freeze([0, 0, 6, 5])]),
  }),
  ocean_terminal: Object.freeze({
    size: Object.freeze([20, 6]),       // the box round the pier (j 2 to 6) and the ramp; the rest of it is not its
    pieces: Object.freeze([...[0, 4, 8, 12, 16].map((i) => [i, 2, i + 4, 6]), [1, 0, 3, 2]].map(Object.freeze)),
    shore: 1,                           // rows of it on land
    roadReach: 3,
  }),
});
const HARBOUR_CITY_TOOLS = Object.freeze({ 'gateway-towers': 'gateway_towers', 'ocean-centre': 'ocean_centre', 'ocean-terminal': 'ocean_terminal' });

function isHarbourCityType(type) { return Object.hasOwn(HARBOUR_CITY, type); }

function getHarbourCityFootprint(type, facing) {
  const [long, deep] = HARBOUR_CITY[type].size;
  return facing === 'n' || facing === 's' ? { footprintCols: long, footprintRows: deep } : { footprintCols: deep, footprintRows: long };
}

// The map tile of (i, j) on a lot whose top corner is (row, col).
function getHarbourCityTile(type, row, col, facing, i, j) {
  const [long, deep] = HARBOUR_CITY[type].size;
  const [fr, fc] = SHUN_TAK_DIRS[facing];
  const [hr, hc] = SHUN_TAK_DIRS[SHUN_TAK_RIGHT_HAND[facing]];
  return fr
    ? [row + (fr < 0 ? j : deep - 1 - j), col + (hc > 0 ? long - 1 - i : i)]
    : [row + (hr > 0 ? long - 1 - i : i), col + (fc < 0 ? j : deep - 1 - j)];
}

// The pieces of a lot, part 1 on: [row, col, cols, rows].
function getHarbourCityPieces(type, row, col, facing) {
  return HARBOUR_CITY[type].pieces.map(([i0, j0, i1, j1]) => {
    const a = getHarbourCityTile(type, row, col, facing, i0, j0);
    const b = getHarbourCityTile(type, row, col, facing, i1 - 1, j1 - 1);
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[1] - b[1]) + 1, Math.abs(a[0] - b[0]) + 1];
  });
}

function getHarbourCityPieceTiles(type, row, col, facing) {
  return getHarbourCityPieces(type, row, col, facing).flatMap(([r, c, cols, rows]) => (
    Array.from({ length: rows * cols }, (_, k) => [r + Math.floor(k / cols), c + (k % cols)])));
}

// ── 港威大廈 and 海洋中心: on land, the front to the sea when that is near ────────────────────────────────────

function getHarbourCitySeaShare(type, row, col, facing) {
  const [long] = HARBOUR_CITY[type].size;
  let sea = 0;
  for (let out = 1; out <= SHUN_TAK_SEA_REACH; out++) {
    for (let i = 0; i < long; i++) {
      const [r, c] = getHarbourCityTile(type, row, col, facing, i, -out);
      if (isInsideMap(r, c) && mapData[r][c] === WATER) sea += 1;
    }
  }
  return sea / (long * SHUN_TAK_SEA_REACH);
}

function getHarbourCityLandPlan(type, row, col) {
  const dirs = Object.keys(SHUN_TAK_DIRS);
  let facing = dirs.find((dir) => getShunTakView(dir) === 'a') || 'n';
  let best = SHUN_TAK_SEA_SHARE;
  const clear = (dir) => {
    const lot = getHarbourCityFootprint(type, dir);
    return canPlaceBuildingFootprint(row, col, lot.footprintCols, lot.footprintRows);
  };
  dirs.forEach((dir) => {
    const share = getHarbourCitySeaShare(type, row, col, dir);
    if (share <= best || !clear(dir)) return;
    best = share;
    facing = dir;
  });
  const ok = clear(facing);
  return { ok, code: ok ? '' : 'blocked', row, col, facing, ...getHarbourCityFootprint(type, facing) };
}

// ── 海運大廈: from the shore straight out to sea ──────────────────────────────────────────────────────────

/**
 * Whether the pier may stand on the box whose top corner is (row, col), its north quay looking `facing`. Pure; ctx as
 * whyNotFerryPierAt's. Null, or a code: 'outside', 'notShore', 'notSea', 'occupied', 'noRoad'.
 */
function whyNotOceanTerminalAt(row, col, facing, ctx) {
  const type = 'ocean_terminal';
  const { shore, roadReach } = HARBOUR_CITY[type];
  const at = (i, j) => getHarbourCityTile(type, row, col, facing, i, j);
  const tiles = HARBOUR_CITY[type].pieces.flatMap(([i0, j0, i1, j1]) => {
    const out = [];
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) out.push([i, j]);
    return out;
  });
  const land = tiles.filter(([i]) => i < shore).map(([i, j]) => at(i, j));
  const sea = tiles.filter(([i]) => i >= shore).map(([i, j]) => at(i, j));
  if (![...land, ...sea].every(([r, c]) => ctx.isInside(r, c))) return 'outside';
  if (!land.every(([r, c]) => ctx.isShore(r, c))) return 'notShore';
  if (!sea.every(([r, c]) => ctx.isWater(r, c) && !ctx.isBridge(r, c))) return 'notSea';
  if ([...land, ...sea].some(([r, c]) => ctx.isBlocked(r, c)) || !land.every(([r, c]) => ctx.isFree(r, c))) return 'occupied';
  const road = land.some(([tr, tc]) => {
    for (let r = tr - roadReach; r <= tr + roadReach; r++) for (let c = tc - roadReach; c <= tc + roadReach; c++) if (ctx.isInside(r, c) && ctx.isRoad(r, c)) return true;
    return false;
  });
  return road ? null : 'noRoad';
}

/**
 * The lot a press at (row, col) means: the pier that runs out from the nearest shore along the line of the press, the
 * press in the middle of its width. { ok, code, row, col, facing, footprintCols, footprintRows }.
 */
function getOceanTerminalPlan(row, col) {
  const type = 'ocean_terminal';
  const ctx = { ...getFerryPierContext(), isFree: (r, c) => canPlaceBuildingFootprint(r, c, 1, 1) };
  const [long] = HARBOUR_CITY[type].size;
  const order = ['outside', 'notShore', 'notSea', 'occupied', 'noRoad'];      // how near a refusal comes to being a place
  let best = null;
  Object.keys(SHUN_TAK_DIRS).forEach((facing) => {
    for (let i = 0; i < long; i++) {       // where on the pier the press would be
      for (const j of [3, 4, 2, 5]) {
        const [pr, pc] = getHarbourCityTile(type, 0, 0, facing, i, j);
        const code = whyNotOceanTerminalAt(row - pr, col - pc, facing, ctx) || '';
        const score = (code ? order.indexOf(code) : 10) * 100 - Math.abs(j - 3) - i * 0.1;
        if (!best || score > best.score) best = { row: row - pr, col: col - pc, facing, code, score };
      }
    }
  });
  const { score, code, ...site } = best;
  return { ok: !code, code, ...site, ...getHarbourCityFootprint(type, site.facing) };
}

const OCEAN_TERMINAL_REFUSALS = Object.freeze({
  outside: ['oceanTerminal.place.sea', '海運大廈要由岸邊直伸出海：4 格闊、19 格長嘅開闊海面，北面再留 2 × 2 格俾圓形車道。'],
  notSea: ['oceanTerminal.place.sea', '海運大廈要由岸邊直伸出海：4 格闊、19 格長嘅開闊海面，北面再留 2 × 2 格俾圓形車道。'],
  notShore: ['oceanTerminal.place.shore', '海運大廈要有一排 4 格企喺岸邊平地，其餘向海伸出去。'],
  occupied: ['ferry.pier.occupied', '呢度已經有嘢（避風塘、橋、碼頭或者建築物）。'],
  noRoad: ['oceanTerminal.place.road', '海運大廈岸邊 3 格內要有馬路。'],
});

// ── Both ──────────────────────────────────────────────────────────────────────────────────────────────

// Where a press at (row, col) would put a building of `type`.
function getHarbourCityPlan(type, row, col) {
  if (!Number.isInteger(row) || !Number.isInteger(col)) return { ok: false, code: 'blocked', facing: 'n', ...getHarbourCityFootprint(type, 'n') };
  return type === 'ocean_terminal' ? getOceanTerminalPlan(row, col) : getHarbourCityLandPlan(type, row, col);
}

// The tool's word on a press (tools.js): { ok, reason, row, col, facing, footprintCols, footprintRows, tiles }.
function getHarbourCityQuote(type, row, col) {
  const plan = getHarbourCityPlan(type, row, col);
  const reason = plan.ok ? '' : type === 'ocean_terminal' ? ferryT(...OCEAN_TERMINAL_REFUSALS[plan.code]) : t('mobile.blocked');
  return { ...plan, reason, tiles: getHarbourCityPieceTiles(type, plan.row, plan.col, plan.facing) };
}

function placeHarbourCity(scene, type, { row, col, facing }) {
  placeShunTakPieces(scene, type, getHarbourCityPieces(type, row, col, facing), { lot: getTileId(row, col), facing });
  if (type === 'ocean_terminal') markFerryNetworkChanged();      // the ferries find their way round it
  return true;
}

// One piece bulldozed: the others go too (building-placement.js removeBuilding).
function removeHarbourCity(scene, record, options) {
  removeShunTakPieces(scene, record.shunTakLot, options, record.type);
  if (record.type === 'ocean_terminal' && typeof markFerryNetworkChanged === 'function') markFerryNetworkChanged();
}

// The water under 海運大廈, which no boat may cross (ferry.js getFerryShelterTiles).
function addOceanTerminalTiles(out) {
  if (typeof getBuildingCount === 'function' && !getBuildingCount('ocean_terminal')) return;
  Object.entries(buildingData).forEach(([id, record]) => {
    if (record?.type !== 'ocean_terminal') return;
    const [row, col] = id.split(':').map(Number);
    for (let r = row; r < row + record.footprintRows; r++) for (let c = col; c < col + record.footprintCols; c++) out.add(`${r}:${c}`);
  });
}

function drawHarbourCityGuide(scene, type, tile) {
  const plan = getHarbourCityPlan(type, tile.row, tile.col);
  getHarbourCityPieces(type, plan.row, plan.col, plan.facing).forEach(([r, c, cols, rows]) => drawFootprintGuide(scene, r, c, cols, rows, plan.ok));
}

if (typeof module !== 'undefined') {
  module.exports = { HARBOUR_CITY, HARBOUR_CITY_TOOLS, getHarbourCityPieces, whyNotOceanTerminalAt };
}
