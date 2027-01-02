// 模組化貨櫃碼頭 in the city (docs/container-port-plan.md): port-estate.js's plan dragged out on the coast with the 貨櫃碼頭
// tool, built a phase at a time as its cargo grows, lengthened by another drag along the quay, and drawn.
//
// city.portEstates: [{ id, row, col, rows, cols, sea, mouth, crane, built, lastBuildMonth, joins?, near?, minTeu? }] - a stretch of
// coast each, its plan worked out from it again whenever it is needed. `sea`: the side the water is on. `mouth`: where
// along the quay the gate's lanes meet the road outside. An extension has no gate of its own (`joins`: the port it
// lengthens, `near`: the end of it that port is at) and shares that port's gate, crane colour and name.
//
// Each module is a building: buildingData's record under its north-west tile, with `portEstate` (the stretch's id) and
// `portModule` (its kind). The gate's is the port itself - type container_port, so a port of any size is one port to the
// medals, the chapters, the cargo and the ships - the others are container_port_module.
//
// A module is drawn in layers, so that lorries go over its ground and behind its stacks, and a ship at the berth between a
// crane's frame and its boom: the building's own sprite (`u`, what stands there; a lane's `g`) and with it others that live
// and go with it (sprite.portParts): `g` the ground, `f` the crane's frame, `b` the boom. They are in scene.buildingSprites
// too, under "row:col:part", so the culling, the sizes of picture, the night and the map's turn reach them as any building's.

const PORT_ESTATE_SEA_REACH = 3;            // tiles off the quay that must be sea, for ships
const PORT_ESTATE_SEA_SHARE = 0.9;          // of them
const PORT_ESTATE_SNAP = 2;                 // a drag this near an existing port's end and quay line joins it
const PORT_ESTATE_EXTENSION_MIN = 4;        // tiles of quay
const PORT_ESTATE_SHIP_TILES = 16.7;
const PORT_ESTATE_MIN_COST = 8500;          // the smallest port's (8×6, on dry land)
const PORT_ESTATE_COLORS = Object.freeze({
  quay: 0x5fb4d9, yard: 0xe0913a, back: 0xd9d3c4, lane: 0x8d9299, gate: 0xf2d13c, later: 0x9fb0bd,
  sea: 0x3a86d8, blocked: 0xd8462f, site: 0x45e6c3, mouth: 0xffffff, berth: 0xffffff,
});
let portEstateRevision = 1;
let portEstateSceneStamp = '';
let portEstateGateCache = { revision: 0, list: null, tiles: new Map() };

function portEstateUiT(key, fallback, vars = {}) {
  const fill = (text) => String(text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const out = typeof t === 'function' ? t(`portEstate.${key}`, vars) : '';
  return out && out !== `portEstate.${key}` ? out : fill(fallback);
}

// ── state ──
function normalizePortEstates(raw) {
  if (!Array.isArray(raw)) return [];
  const out = raw.map((e) => {
    if (!e || !['n', 'e', 's', 'w'].includes(e.sea) || typeof e.id !== 'string') return null;
    const int = (v) => Math.round(Number(v));
    const estate = { id: e.id, row: int(e.row), col: int(e.col), rows: int(e.rows), cols: int(e.cols), sea: e.sea,
      mouth: Number.isInteger(e.mouth) ? e.mouth : null, crane: PORT_ESTATE_CRANES.includes(e.crane) ? e.crane : PORT_ESTATE_CRANES[0],
      built: Math.max(1, int(e.built) || 1), lastBuildMonth: Number.isFinite(Number(e.lastBuildMonth)) ? int(e.lastBuildMonth) : -1 };
    if (![estate.row, estate.col, estate.rows, estate.cols].every(Number.isFinite)) return null;
    if (typeof e.joins === 'string') { estate.joins = e.joins; estate.near = e.near === 'high' ? 'high' : 'low'; }
    if (Number(e.minTeu) > 0) estate.minTeu = int(e.minTeu);
    return getPortEstatePlan(estate) ? estate : null;
  }).filter(Boolean);
  return out.filter((e) => !e.joins || out.some((other) => other.id === e.joins && !other.joins));
}

function getPortEstates() {
  if (typeof city === 'undefined') return [];
  if (!Array.isArray(city.portEstates)) city.portEstates = [];
  if (!city.portEstates.__normalized) {
    city.portEstates = Object.defineProperty(normalizePortEstates(city.portEstates), '__normalized', { value: true, enumerable: false });
    portEstateRevision += 1;
  }
  return city.portEstates;
}

function getPortEstateById(id) {
  return getPortEstates().find((e) => e.id === id) || null;
}

// The port a stretch of coast belongs to, and all its stretches, the gate's first.
function getPortEstateRoot(estate) {
  return estate?.joins ? getPortEstateById(estate.joins) || estate : estate;
}

function getPortEstateGroup(root) {
  return [root, ...getPortEstates().filter((e) => e.joins === root.id)];
}

const portEstatePlans = new Map();
function getPortEstatePlan(estate) {
  const frame = getPortEstateFrame(estate, estate.sea);
  const key = `${frame.length}x${frame.depth}:${estate.joins ? `join-${estate.near}` : estate.mouth}`;
  if (!portEstatePlans.has(key)) {
    portEstatePlans.set(key, layOutPortEstate(frame.length, frame.depth, estate.joins ? { gate: false, near: estate.near }
      : { isRoadAt: estate.mouth === null ? null : (p) => p === estate.mouth }));
  }
  return portEstatePlans.get(key);
}

// The modules standing: built, and not bulldozed since.
function getPortEstateStanding(estate) {
  const frame = getPortEstateFrame(estate, estate.sea);
  return getPortEstatePlan(estate).modules.filter((m) => {
    if (m.phase >= estate.built) return false;
    const lot = getPortEstateLot(frame, m);
    return buildingData[getTileId(lot.row, lot.col)]?.portEstate === estate.id;
  });
}

// What the whole port is now: { cranes, yards, teu, length, phases, built, next: { estate, phase, cost } or null }.
function summarizePortEstateCity(root) {
  const group = getPortEstateGroup(root);
  const sum = summarizePortEstate(group.flatMap(getPortEstateStanding));
  const grown = group.find((e) => e.built < getPortEstatePlan(e).phases);
  return {
    cranes: sum.cranes, yards: sum.yards, teu: Math.max(sum.teu, root.minTeu || 0),
    length: group.reduce((n, e) => n + getPortEstateFrame(e, e.sea).length, 0),
    phases: group.reduce((n, e) => n + getPortEstatePlan(e).phases, 0),
    built: group.reduce((n, e) => n + e.built, 0),
    next: grown ? { estate: grown, phase: grown.built, cost: getPortEstatePhaseCost(grown, grown.built) } : null,
  };
}

function getPortEstatePhaseCost(estate, phase) {
  return summarizePortEstate(getPortEstatePlan(estate).modules.filter((m) => m.phase === phase)).cost;
}

// The tile of a stretch's own (p, q) on the map, the port's whole quay counted from its lowest end: { from, length, frame }.
function getPortEstateQuay(root) {
  const frame = getPortEstateFrame(root, root.sea);
  let from = 0;
  let to = frame.length;
  getPortEstateGroup(root).slice(1).forEach((e) => {
    const f = getPortEstateFrame(e, e.sea);
    const { p } = toPortEstateFrame(frame, f.row, f.col);
    from = Math.min(from, p);
    to = Math.max(to, p + f.length);
  });
  return { from, length: to - from, frame };
}

function toPortEstateFrame(frame, row, col) {
  const { along, inland } = PORT_ESTATE_AXES[frame.sea];
  const [dr, dc] = [row - frame.row, col - frame.col];
  return { p: dr * along[0] + dc * along[1], q: dr * inland[0] + dc * inland[1] };
}

// Where a port's ships lie: [{ id, p, row, col, rows, cols }] - the part of its quay each has, as a lot of its own for
// vessel-visuals.js - and which of its cranes reach her.
function getPortEstateBerthLots(root) {
  const quay = getPortEstateQuay(root);
  const big = quay.length >= PORT_ESTATE_BIG_BERTH;
  return getPortEstateBerths(quay.length).map((middle, i) => {
    const w = big ? PORT_ESTATE_BIG_BERTH : quay.length;
    const p = quay.from + Math.round(middle - w / 2);
    return { id: `${root.id}#${i + 1}`, p: p + w / 2, ...getPortEstateLot(quay.frame, { p, q: 0, w, h: PORT_ESTATE_ROWS }) };
  });
}

// The same for vessel-visuals.js, as its ports: a berth's ships come while its cranes stand.
let portEstateBerthCache = { revision: 0, list: null, entries: [] };
function getPortEstateBerthEntries() {
  const list = getPortEstates();
  if (portEstateBerthCache.revision === portEstateRevision && portEstateBerthCache.list === list) return portEstateBerthCache.entries;
  const entries = list.filter((e) => !e.joins).flatMap((root) => {
    const cranes = getPortEstateGroup(root).flatMap((e) => getPortEstateStanding(e).filter((m) => m.kind === 'quay')
      .map((m) => { const lot = getPortEstateLot(getPortEstateFrame(e, e.sea), m); return { lot, p: getPortEstateLotMiddle(root, lot) }; }));
    return getPortEstateBerthLots(root).map((berth) => {
      const near = cranes.filter((c) => Math.abs(c.p - berth.p) <= PORT_ESTATE_SHIP_TILES / 2).sort((a, b) => Math.abs(a.p - berth.p) - Math.abs(b.p - berth.p))[0];
      return near && { id: berth.id, row: berth.row, col: berth.col, anchorId: getTileId(near.lot.row, near.lot.col),
        record: { type: HARBOR_BUILDING_TYPE, footprintRows: berth.rows, footprintCols: berth.cols, harborWaterSide: root.sea } };
    }).filter(Boolean);
  });
  portEstateBerthCache = { revision: portEstateRevision, list, entries };
  return entries;
}

// Along the port's quay, where the middle of a lot is.
function getPortEstateLotMiddle(root, lot) {
  const frame = getPortEstateFrame(root, root.sea);
  return toPortEstateFrame(frame, lot.row + (lot.rows - 1) / 2, lot.col + (lot.cols - 1) / 2).p + 0.5;
}

// What the cargo (port-freight.js) needs of a port: what it can handle, and the one road its lorries use.
function getPortEstateFreight(id) {
  const root = getPortEstateById(id);
  if (!root) return null;
  const gate = getPortEstateGateTiles(getPortEstateFrame(root, root.sea), getPortEstatePlan(root));
  return { estate: root.id, berthTeu: summarizePortEstateCity(root).teu, gates: gate ? [[gate.road.row, gate.road.col]] : [] };
}

function getPortEstateGateId(id) {
  const root = getPortEstateRoot(getPortEstateById(id));
  if (!root) return null;
  const gate = getPortEstatePlan(root).modules.find((m) => m.kind === 'gate');
  const lot = gate && getPortEstateLot(getPortEstateFrame(root, root.sea), gate);
  return lot ? getTileId(lot.row, lot.col) : null;
}

// ── the gate and the road outside it ──
// The port tiles a road runs into: "row:col" of the gate's mouth -> the road tile outside it. To the road there, the mouth is
// a road that joins it (tile-keys.js), so it forks: a straight becomes a T, a corner a T, a T a crossroads.
function getPortEstateGates() {
  const list = getPortEstates();
  if (portEstateGateCache.revision !== portEstateRevision || portEstateGateCache.list !== list) {
    const tiles = new Map();
    list.forEach((estate) => {
      if (estate.joins) return;
      const gate = getPortEstateGateTiles(getPortEstateFrame(estate, estate.sea), getPortEstatePlan(estate));
      if (gate) tiles.set(`${gate.inside.row}:${gate.inside.col}`, { ...gate, estate });
    });
    portEstateGateCache = { revision: portEstateRevision, list, tiles };
  }
  return portEstateGateCache.tiles;
}

function isPortEstateGateTile(row, col) {
  if (typeof city === 'undefined' || !city.portEstates?.length) return false;
  return getPortEstateGates().has(`${row}:${col}`);
}

function refreshPortEstateGateRoad(scene, estate) {
  const gate = getPortEstateGateTiles(getPortEstateFrame(estate, estate.sea), getPortEstatePlan(estate));
  if (!gate || !isInsideMap(gate.road.row, gate.road.col)) return;
  if (typeof refreshTileArea === 'function') refreshTileArea(scene, gate.road.row, gate.road.col);
  if (typeof markTrafficNetworkDirty === 'function') markTrafficNetworkDirty([gate.road]);
}

// ── the shore ──
// The built quays' front tiles: 'row:col' → the sea's side. Their wall meets the water square, with no bank before it (tile-keys.js).
let portEstateQuayCache = null;
function getPortEstateQuayFront() {
  const list = getPortEstates();
  if (!portEstateQuayCache || portEstateQuayCache.revision !== portEstateRevision || portEstateQuayCache.list !== list) {
    const tiles = new Map();
    list.forEach((estate) => {
      const frame = getPortEstateFrame(estate, estate.sea);
      getPortEstatePlan(estate).modules.filter((m) => m.kind.startsWith('quay')).forEach((m) => {
        const lot = getPortEstateLot(frame, m);
        if (!buildingData[getTileId(lot.row, lot.col)]?.portEstate) return;
        for (let p = m.p; p < m.p + m.w; p += 1) { const tile = getPortEstateTile(frame, p, 0); tiles.set(`${tile.row}:${tile.col}`, estate.sea); }
      });
    });
    portEstateQuayCache = { revision: portEstateRevision, list, tiles };
  }
  return portEstateQuayCache.tiles;
}

// Whether a quay's wall stands on the `direction` side (n/e/s/w) of a tile of sea.
function isPortEstateQuayBeside(row, col, direction) {
  if (typeof city === 'undefined' || !city.portEstates?.length) return false;
  const [dr, dc, sea] = { n: [-1, 0, 's'], s: [1, 0, 'n'], e: [0, 1, 'w'], w: [0, -1, 'e'] }[direction];
  return getPortEstateQuayFront().get(`${row + dr}:${col + dc}`) === sea;
}

function refreshPortEstateShore(scene, estate) {
  const frame = getPortEstateFrame(estate, estate.sea);
  for (let p = 0; p < frame.length; p += 1) {
    const { row, col } = getPortEstateTile(frame, p, -1);
    if (isInsideMap(row, col) && typeof refreshTileArea === 'function') refreshTileArea(scene, row, col);
  }
}

// ── the drag ──
const isPortEstateRoad = (row, col) => isInsideMap(row, col) && mapData[row][col] === ROAD && !isBridgeTile(row, col);

function isPortEstateSea(row, col) {
  return isInsideMap(row, col) && (mapData[row][col] === WATER || mapData[row][col] === BEACH);
}

function getPortEstateSeaShare(rect, sea) {
  const frame = getPortEstateFrame(rect, sea);
  let n = 0;
  for (let p = 0; p < frame.length; p += 1) for (let out = 1; out <= PORT_ESTATE_SEA_REACH; out += 1) {
    const tile = getPortEstateTile(frame, p, -out);
    if (isPortEstateSea(tile.row, tile.col)) n += 1;
  }
  return n / (frame.length * PORT_ESTATE_SEA_REACH);
}

// A drag along the end of a port lengthens it: the rectangle moved up to its end and to its quay's line, or null.
function snapPortEstateExtension(rect, estates = getPortEstates()) {
  const overlap = (a, b) => a.row < b.row + b.rows && b.row < a.row + a.rows && a.col < b.col + b.cols && b.col < a.col + a.cols;
  for (const estate of estates) {
    const frame = getPortEstateFrame(estate, estate.sea);
    const a = toPortEstateFrame(frame, rect.row, rect.col);
    const b = toPortEstateFrame(frame, rect.row + rect.rows - 1, rect.col + rect.cols - 1);
    let [p0, p1] = [Math.min(a.p, b.p), Math.max(a.p, b.p)];
    const [q0, q1] = [Math.min(a.q, b.q), Math.max(a.q, b.q)];
    if (Math.abs(q0) > PORT_ESTATE_SNAP || q1 - q0 < 1) continue;
    const high = p1 >= frame.length && p0 <= frame.length + PORT_ESTATE_SNAP - 1;
    const low = p0 < 0 && p1 >= -PORT_ESTATE_SNAP;
    if (high === low) continue;                            // nowhere near, or right across it
    if (high) p0 = frame.length; else p1 = -1;
    const from = getPortEstateTile(frame, p0, 0);
    const to = getPortEstateTile(frame, p1, q1);
    const lot = { row: Math.min(from.row, to.row), col: Math.min(from.col, to.col), rows: Math.abs(from.row - to.row) + 1, cols: Math.abs(from.col - to.col) + 1 };
    if (estates.some((other) => overlap(other, lot))) continue;
    return { ...lot, sea: estate.sea, joins: getPortEstateRoot(estate).id, near: high ? 'low' : 'high' };
  }
  return null;
}

// What stops the port taking a tile: '' (open land, sea to fill, beach), or why. It takes no building and no road: the
// player clears those (Norton 2027-01-02).
function whyNotPortEstateTile(row, col, ctx) {
  if (!ctx.inside(row, col)) return 'edge';
  if (ctx.reserved(row, col)) return 'port';
  const use = classifyAirportEstateLandTile(row, col, ctx);
  if (use.use === 'blocked') return use.why;
  if (use.use !== 'sea' && ctx.high(row, col)) return 'slope';
  return use.use !== 'resume' ? '' : use.road ? 'road' : 'building';
}

function portEstateLandContext() {
  return {
    ...airportEstateLandContext(),
    ownPaving: () => false,
    ownBuilding: () => false,
    reserved: (row, col) => isPortEstateSiteTile(row, col),
    high: (row, col) => getTileHeight(row, col) > 0,
  };
}

// On a port's land, built or still to be.
function isPortEstateSiteTile(row, col) {
  if (typeof city === 'undefined' || !city.portEstates?.length) return false;
  return getPortEstates().some((e) => row >= e.row && row < e.row + e.rows && col >= e.col && col < e.col + e.cols);
}

// What a drag from `start` to `end` would make: { rect, sea, plan, frame, cost, first, sum, all, sea tiles, blocked, reason, … }.
function getPortEstateDrag(start, end, ctx = portEstateLandContext()) {
  const dragged = { row: Math.min(start.row, end.row), col: Math.min(start.col, end.col),
    rows: Math.abs(end.row - start.row) + 1, cols: Math.abs(end.col - start.col) + 1 };
  const none = (reason) => ({ rect: dragged, plan: null, blocked: [], fill: [], reason });
  const join = snapPortEstateExtension(dragged);
  const rect = join ? { row: join.row, col: join.col, rows: join.rows, cols: join.cols } : dragged;
  let sea = join?.sea || '';
  if (!sea) {
    const sides = ['s', 'e', 'n', 'w'].map((side) => ({ side, share: getPortEstateSeaShare(rect, side), length: getPortEstateFrame(rect, side).length }))
      .filter((s) => s.share >= PORT_ESTATE_SEA_SHARE).sort((a, b) => b.length - a.length || b.share - a.share);
    const roomy = sides.find((s) => { const f = getPortEstateFrame(rect, s.side); return f.length >= PORT_ESTATE_MIN_LENGTH && f.depth >= PORT_ESTATE_MIN_DEPTH; });
    sea = (roomy || sides[0])?.side || '';
  }
  const small = (rows, cols) => none(portEstateUiT('small', '貨櫃碼頭最少要 {length}×{depth} 格：沿岸 {length} 格、深 {depth} 格（而家 {rows}×{cols}）。',
    { length: join ? PORT_ESTATE_EXTENSION_MIN : PORT_ESTATE_MIN_LENGTH, depth: PORT_ESTATE_MIN_DEPTH, rows, cols }));
  if (!sea) {
    return Math.max(rect.rows, rect.cols) < PORT_ESTATE_MIN_LENGTH || Math.min(rect.rows, rect.cols) < PORT_ESTATE_MIN_DEPTH ? small(rect.rows, rect.cols)
      : none(portEstateUiT('noSea', '有一邊要向住大海：由岸邊拖入去，岸線前面 {count} 格要係海。', { count: PORT_ESTATE_SEA_REACH }));
  }
  const frame = getPortEstateFrame(rect, sea);
  if (frame.length < (join ? PORT_ESTATE_EXTENSION_MIN : PORT_ESTATE_MIN_LENGTH) || frame.depth < PORT_ESTATE_MIN_DEPTH) return small(rect.rows, rect.cols);
  if (frame.length > PORT_ESTATE_MAX_LENGTH || frame.depth > PORT_ESTATE_MAX_DEPTH) {
    return none(portEstateUiT('large', '一次最多劃 {length}×{depth} 格，之後可以喺旁邊加建。', { length: PORT_ESTATE_MAX_LENGTH, depth: PORT_ESTATE_MAX_DEPTH }));
  }
  if (join && getPortEstateSeaShare(rect, sea) < PORT_ESTATE_SEA_SHARE) {
    return none(portEstateUiT('noSea', '有一邊要向住大海：由岸邊拖入去，岸線前面 {count} 格要係海。', { count: PORT_ESTATE_SEA_REACH }));
  }
  const blocked = [];
  const fill = [];
  for (let r = rect.row; r < rect.row + rect.rows; r += 1) for (let c = rect.col; c < rect.col + rect.cols; c += 1) {
    const why = whyNotPortEstateTile(r, c, ctx);
    if (why) blocked.push({ row: r, col: c, why });
    else if (ctx.terrain(r, c) === 'sea') fill.push({ row: r, col: c });
  }
  const isRoadAt = (p) => { const tile = getPortEstateTile(frame, p, frame.depth); return isPortEstateRoad(tile.row, tile.col); };
  const plan = layOutPortEstate(frame.length, frame.depth, join ? { gate: false, near: join.near } : { isRoadAt });
  const first = summarizePortEstate(plan.modules.filter((m) => m.phase === 0));
  const reclaim = fill.length * PORT_ESTATE_TUNING.reclaimCost;
  return { rect, sea, frame, plan, join, blocked, fill, reclaim, first, all: summarizePortEstate(plan.modules), cost: first.cost + reclaim,
    berths: getPortEstateBerths(frame.length).length, reason: blocked.length ? describePortEstateBlocked(blocked) : '' };
}

function describePortEstateBlocked(blocked) {
  const count = (why) => blocked.filter((b) => b.why === why).length;
  if (count('edge')) return portEstateUiT('edge', '出咗地圖邊：揀另一個位。');
  if (count('port')) return portEstateUiT('overlap', '同現有碼頭重疊咗：由碼頭邊拖出去就係加建。');
  const taken = count('building') + count('road');
  if (taken) return portEstateUiT('taken', '有 {count} 格有樓、馬路或者電纜：碼頭唔收地，要自己清走先。', { count: taken });
  if (count('slope')) return portEstateUiT('slope', '有 {count} 格高過海面：碼頭要平地，先將佢整平。', { count: count('slope') });
  return portEstateUiT('works', '有 {count} 格係鐵路、碼頭、隧道、橋或者避風塘：揀另一個位。', { count: blocked.length });
}

function describePortEstateDrag(drag) {
  if (!drag?.plan) return drag?.reason || '';
  const n = (v) => Math.round(v).toLocaleString();
  const vars = { length: drag.frame.length, depth: drag.frame.depth, cranes: drag.all.cranes, teu: n(drag.all.teu), berths: drag.berths, phases: drag.plan.phases,
    cost: n(drag.cost), first: n(drag.first.teu) };
  const lines = [drag.join
    ? portEstateUiT('dragJoin', '加建碼頭：{length}×{depth} 格，岸線同原本碼頭相連，共用閘口。全部起好多 {cranes} 部岸吊、每月多 {teu} TEU', vars)
    : portEstateUiT('dragNew', '貨櫃碼頭：{length}×{depth} 格，{berths} 個泊位。全部起好有 {cranes} 部岸吊、每月 {teu} TEU', vars)];
  lines.push(drag.plan.phases > 1 ? portEstateUiT('dragPhase', '分 {phases} 期，第一期 ${cost}；貨量夠先起下一期', vars) : portEstateUiT('dragCost', '造價 ${cost}', vars));
  if (drag.fill.length) lines.push(portEstateUiT('dragFill', '填海 {count} 格，${amount}（已計入）', { count: drag.fill.length, amount: n(drag.reclaim) }));
  if (drag.reason) lines.push(drag.reason);
  else if (!drag.join && !drag.plan.gate.road) lines.push(portEstateUiT('noRoad', '閘口要貼住馬路：後面未有路，貨櫃車出唔到街。'));
  return lines.join('\n');
}

function getNextPortEstateCrane() {
  const roots = getPortEstates().filter((e) => !e.joins);
  const last = roots.at(-1);
  return last ? PORT_ESTATE_CRANES[(PORT_ESTATE_CRANES.indexOf(last.crane) + 1) % PORT_ESTATE_CRANES.length] : PORT_ESTATE_CRANES[0];
}

// The drag let go: the sea filled, the beach before the quay dredged, and the first phase built.
function commitPortEstateDrag(scene, start, end) {
  if (!scene || !start || !end) return false;
  const warn = (text) => { if (typeof showToast === 'function') showToast(text, 'warning'); return false; };
  if (!isSpecialBuildingUnlocked(HARBOR_BUILDING_TYPE)) return warn(describeSpecialBuildingLockReason(getInfraPlacementLock(HARBOR_BUILDING_TYPE)));
  if (start.row === end.row && start.col === end.col) {
    if (typeof showToast === 'function') showToast(portEstateUiT('hint', '沿住岸邊拖一個長方形：最少 8×6 格，一邊向海，後面貼住馬路。喺現有碼頭旁邊拖就係加建。'), 'info');
    return false;
  }
  const drag = getPortEstateDrag(start, end);
  if (!drag.plan || drag.reason) return warn(drag.reason);
  if (!spendBudget(drag.cost)) return warn(t('toast.notEnoughFunds'));
  const estate = createPortEstate(scene, drag);
  if (typeof showToast === 'function') {
    showToast(drag.join ? portEstateUiT('joined', '碼頭加建第一期落成，岸線已經連埋。')
      : estate && !drag.plan.gate.road ? portEstateUiT('openedNoRoad', '貨櫃碼頭第一期落成。閘口後面未有馬路，駁返條路貨櫃車先出到街。')
        : portEstateUiT('opened', '貨櫃碼頭第一期落成。貨量用到七成就會自動起下一期。'), 'success');
  }
  return true;
}

// `drag`: a plan whose land is clear (getPortEstateDrag). Free to the city here: the tool has taken the money.
function createPortEstate(scene, drag, { minTeu = 0, quiet = false } = {}) {
  const { rect, sea, frame, plan, join, fill } = drag;
  for (let r = rect.row; r < rect.row + rect.rows; r += 1) for (let c = rect.col; c < rect.col + rect.cols; c += 1) {
    if (mapData[r][c] === WATER || mapData[r][c] === BEACH) setTileType(scene, r, c, GROUND);
    prepareAirportEstateTile(scene, r, c);
  }
  for (let p = 0; p < frame.length; p += 1) for (let out = 1; out <= PORT_ESTATE_SEA_REACH; out += 1) {
    const { row, col } = getPortEstateTile(frame, p, -out);
    if (isInsideMap(row, col) && mapData[row][col] === BEACH) setTileType(scene, row, col, WATER);
  }
  if (fill.length) {
    if (typeof ferryNetworkRevision !== 'undefined') ferryNetworkRevision += 1;
    if (!quiet && typeof addCityNews === 'function') addCityNews(`【填海】貨櫃碼頭填海 ${fill.length} 格，工程費 $${drag.reclaim.toLocaleString()}`);
  }
  const estates = getPortEstates();
  const root = join ? getPortEstateById(join.joins) : null;
  let serial = 1;
  while (estates.some((e) => e.id === `port${serial}`)) serial += 1;
  const estate = { id: `port${serial}`, ...rect, sea, mouth: plan.gate ? plan.gate.mouth : null, crane: root ? root.crane : getNextPortEstateCrane(),
    built: 1, lastBuildMonth: airportEstateMonth() };
  if (join) { estate.joins = join.joins; estate.near = join.near; }
  if (minTeu) estate.minTeu = minTeu;
  estates.push(estate);
  portEstateRevision += 1;
  buildPortEstatePhase(scene, estate, 0);
  if (!join) refreshPortEstateGateRoad(scene, estate);
  if (typeof forgetVesselPortRoutes === 'function') forgetVesselPortRoutes(scene);
  return estate;
}

// ── the phases ──
function buildPortEstatePhase(scene, estate, phase) {
  const frame = getPortEstateFrame(estate, estate.sea);
  getPortEstatePlan(estate).modules.filter((m) => m.phase === phase).forEach((m) => placePortEstateModule(scene, estate, frame, m));
  portEstateRevision += 1;
  refreshPortEstateShore(scene, estate);
  if (typeof invalidatePortFreightState === 'function') invalidatePortFreightState();
  if (typeof refreshInfrastructureEffects === 'function') refreshInfrastructureEffects(scene);
}

function placePortEstateModule(scene, estate, frame, module) {
  const lot = getPortEstateLot(frame, module);
  const id = getTileId(lot.row, lot.col);
  const key = getPortEstateMainKey(module.kind, estate);
  const model = getSpecialBuildingModelBySpriteKey(key);
  const opts = { ...(specialBuildingModelMetadata[key] ?? model), footprintCols: lot.cols, footprintRows: lot.rows };
  for (let r = lot.row; r < lot.row + lot.rows; r += 1) for (let c = lot.col; c < lot.col + lot.cols; c += 1) prepareAirportEstateTile(scene, r, c);
  // (the record first: the sprite's other layers go by it)
  buildingData[id] = {
    type: module.kind === 'gate' ? HARBOR_BUILDING_TYPE : PORT_ESTATE_MODULE_TYPE,
    level: 1, population: 0, age: 0,
    spriteKey: key, assetId: model.path,
    footprintCols: lot.cols, footprintRows: lot.rows,
    portEstate: estate.id, portModule: module.kind,
    ...(module.kind === 'gate' ? {} : { landmarkWing: true }),      // the gate counts for the whole port
    originX: opts.originX, originY: opts.originY, scale: opts.scale, scaleX: opts.scaleX, scaleY: opts.scaleY,
    offsetX: opts.offsetX, offsetY: opts.offsetY, anchorMode: opts.anchorMode,
  };
  placeSpriteBuilding(scene, lot.row, lot.col, key, opts);
}

// What of the next phase's land something has taken since.
function getPortEstatePhaseBlocked(estate, phase, ctx = { ...portEstateLandContext(), reserved: () => false }) {
  const frame = getPortEstateFrame(estate, estate.sea);
  const blocked = [];
  getPortEstatePlan(estate).modules.filter((m) => m.phase === phase).forEach((m) => {
    const lot = getPortEstateLot(frame, m);
    for (let r = lot.row; r < lot.row + lot.rows; r += 1) for (let c = lot.col; c < lot.col + lot.cols; c += 1) {
      const why = whyNotPortEstateTile(r, c, ctx);
      if (why) blocked.push({ row: r, col: c, why });
    }
  });
  return blocked;
}

// Monthly: a port using growAt of what it can handle builds its next phase, paid for now; one a month at most.
function growPortEstates(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  if (!scene || !getPortEstates().length) return 0;
  const month = airportEstateMonth();
  const freight = typeof getPortFreightState === 'function' ? getPortFreightState().ports : [];
  let built = 0;
  getPortEstates().filter((e) => !e.joins).forEach((root) => {
    const sum = summarizePortEstateCity(root);
    const group = getPortEstateGroup(root);
    if (!sum.next || group.some((e) => e.lastBuildMonth >= month)) return;
    const port = freight.find((entry) => entry.estate === root.id);
    if (!port || !(port.source >= port.capacity * PORT_ESTATE_TUNING.growAt) || !port.capacity) return;
    const { estate, phase, cost } = sum.next;
    const told = (key) => { if (root[key] === month) return true; root[key] = month; return false; };
    const blocked = getPortEstatePhaseBlocked(estate, phase);
    if (blocked.length) {
      if (!told('blockedNotice') && typeof showToast === 'function') {
        showToast(portEstateUiT('phaseBlocked', '貨櫃碼頭想擴建，但預留地有 {count} 格起咗嘢：清走先可以動工。', { count: blocked.length }), 'warning');
      }
      return;
    }
    if (!spendBudget(cost)) {
      if (!told('fundsNotice') && typeof showToast === 'function') {
        showToast(portEstateUiT('phaseFunds', '貨櫃碼頭下一期要 ${cost}：庫房夠錢就會動工。', { cost: cost.toLocaleString() }), 'info');
      }
      return;
    }
    estate.built = phase + 1;
    estate.lastBuildMonth = month;
    buildPortEstatePhase(scene, estate, phase);
    built += 1;
    const now = summarizePortEstateCity(root);
    if (typeof addCityNews === 'function') {
      addCityNews(`【貨櫃碼頭】新一期落成　${now.cranes} 部岸吊　每月可處理 ${Math.round(now.teu).toLocaleString()} TEU`);
    }
  });
  return built;
}
if (typeof onGameClockEvent === 'function') onGameClockEvent('gameclock:month', () => growPortEstates());

// A module bulldozed (building-placement.js removeBuilding): the gate takes the whole port with it, any other goes alone.
function onPortEstateModuleRemoved(scene, record, options = {}) {
  const estate = getPortEstateById(record.portEstate);
  portEstateRevision += 1;
  if (typeof invalidatePortFreightState === 'function') invalidatePortFreightState();
  if (!estate) return;
  const standing = (e) => Object.keys(buildingData).filter((id) => buildingData[id]?.portEstate === e.id);
  const drop = (e) => { const list = getPortEstates(); const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); portEstateRevision += 1; };
  if (record.portModule !== 'gate') {
    refreshPortEstateShore(scene, estate);
    if (!standing(estate).length) drop(estate);
    return;
  }
  const group = getPortEstateGroup(estate);
  group.forEach(drop);
  group.forEach((e) => standing(e).forEach((id) => {
    const [row, col] = id.split(':').map(Number);
    removeBuilding(scene, row, col, { ...options, refreshInfrastructure: false });
  }));
  group.forEach((e) => refreshPortEstateShore(scene, e));
  refreshPortEstateGateRoad(scene, estate);
}

// ── the old ports ──
// A saved port of one picture becomes an 8×9 port in modules on the same quay, free, if there is room for one with its gate on a
// road; it handles no less than it did. Where there is none it stays as it was.
function convertLegacyPorts(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  let changed = 0;
  Object.entries(buildingData).forEach(([id, record]) => {
    if (record?.type !== HARBOR_BUILDING_TYPE || record.portEstate) return;
    const [row, col] = id.split(':').map(Number);
    const sea = getHarborRecordWaterSide(row, col, record);
    if (!sea) return;
    const old = { row, col, rows: record.footprintRows ?? HARBOR_FOOTPRINT_ROWS, cols: record.footprintCols ?? HARBOR_FOOTPRINT_COLS };
    const own = (r, c) => r >= old.row && r < old.row + old.rows && c >= old.col && c < old.col + old.cols;
    const ctx = portEstateLandContext();
    const land = { ...ctx, building: (r, c) => (own(r, c) ? null : ctx.building(r, c)) };
    const frame = getPortEstateFrame(old, sea);
    const slides = frame.length >= 8 ? [0] : Array.from({ length: 9 - frame.length }, (_, i) => -i);
    for (const p of slides.sort((a, b) => Math.abs(a + (8 - frame.length) / 2) - Math.abs(b + (8 - frame.length) / 2))) {
      const rect = getPortEstateLot(frame, { p, q: 0, w: 8, h: 9 });
      const last = { row: rect.row + rect.rows - 1, col: rect.col + rect.cols - 1 };
      const drag = getPortEstateDrag(rect, last, land);
      if (!drag.plan || drag.reason || drag.join || drag.sea !== sea || !drag.plan.gate.road) continue;
      removeBuilding(scene, row, col, { refreshInfrastructure: false });
      createPortEstate(scene, drag, { minTeu: PORT_FREIGHT_TUNING.berthTeu, quiet: true });
      changed += 1;
      return;
    }
  });
  if (changed && typeof addCityNews === 'function') addCityNews(`【貨櫃碼頭】舊碼頭已經換成新式模組碼頭　免費換　之後可以沿岸加長`);
  return changed;
}

// ── drawing ──
function getPortEstateMainKey(kind, estate) {
  const view = getShunTakView(estate.sea);
  return getPortEstateArtKey(kind, PORT_ESTATE_MODULE_ART[kind].includes('u') ? 'u' : 'g', view);
}

// A module's other layers: { part: picture }.
function getPortEstatePartKeys(record, estate, view, down) {
  const kind = record.portModule;
  const parts = {};
  if (PORT_ESTATE_MODULE_ART[kind].includes('u')) parts.g = getPortEstateArtKey(kind, 'g', view);
  if (kind === 'quay') {
    const crane = `crane${estate.crane}${down ? 'down' : 'up'}`;
    parts.f = getPortEstateArtKey(crane, 'u', view);
    if (down && (view === 'a' || view === 'b')) parts.b = getPortEstateArtKey(crane, 'b', view);
  }
  return parts;
}

// The layers' places in the drawing order, from the module's own: the ground over the night's shade of the streets and under all
// that stands (main.js WORLD_LAYER_DEPTHS); a crane's frame before the lamps and boxes behind the quay as seen from the sea,
// behind them from the land; its boom over the ship at the berth.
function getPortEstatePartDepth(sprite, anchorY, footprintCols, footprintRows, elevOffset) {
  const own = getBuildingSortDepth(anchorY, footprintCols, footprintRows, elevOffset);
  if (sprite.portLayer === 'g') return getWorldDepth('object') - 0.45 + anchorY * 1e-6;
  const estate = getPortEstateById(sprite.portEstate);
  if (!estate) return own;
  const view = getShunTakView(estate.sea);
  const fromSea = view === 'a' || view === 'b';
  if (sprite.portLayer === 'f') return own + (fromSea ? 0.3 : -0.3);
  if (sprite.portLayer !== 'b') return own;
  const quay = getPortEstateQuay(getPortEstateRoot(estate));
  const middle = quay.from + quay.length / 2;
  const reach = Math.max(quay.length, PORT_ESTATE_SHIP_TILES) / 2 + 5;      // (she may lie a little along from the middle)
  const depthAt = (p) => { const tile = getPortEstateTile(quay.frame, p, -4); return isoToScreen(tile.col, tile.row).y; };
  return getWorldDepth('object', Math.max(depthAt(middle - reach), depthAt(middle + reach)) + TILE_HEIGHT + elevOffset) + anchorY * 1e-4;
}

// A picture once it is here (fetched when first shown).
function withPortEstateArt(scene, key, sprite, ready) {
  if (scene.textures.exists(key)) { ready(); return; }
  const model = getSpecialBuildingModelBySpriteKey(key);
  if (!model || typeof requestZoneModelTexture !== 'function') return;
  requestZoneModelTexture(scene, { key, path: getFixedBuildingModelLoadPath(model) }, (loaded) => { if (loaded) ready(); }, { persistent: true, sprite });
}

function dressPortEstateSprite(scene, sprite, key) {
  const fit = applyBuildingGroundFit(scene, key, { ...(specialBuildingModelMetadata[key] ?? getSpecialBuildingModelBySpriteKey(key)),
    footprintCols: sprite.footprintCols, footprintRows: sprite.footprintRows });
  sprite.__artPending = false;
  sprite.__wantedTextureKey = null;
  sprite.__dayTextureKey = null;
  sprite.skipNightTint = false;
  sprite.setTexture(key);
  sprite.logicalSpriteKey = key;
  sprite.renderTextureKey = key;
  sprite.modelLogicalPath = getBuildingModelLogicalPath(key);
  if (sprite.layerRecord) sprite.layerRecord.spriteKey = key;
  sprite.setOrigin(fit.originX ?? 0.5, fit.originY ?? 1);
  sprite.setScale(fit.scaleX ?? fit.scale ?? 1, fit.scaleY ?? fit.scale ?? 1);
  sprite.spriteOffsetX = fit.offsetX ?? 0;
  sprite.spriteOffsetY = fit.offsetY ?? 0;
  positionBuilding(scene, sprite);
  ensureWorldMaskContainsBuilding(scene, sprite);
  markBuildingNightArtDirty(scene);
  return fit;
}

// Gives a module's sprite the pictures it should have now: its own by the map's turn, its other layers by that and by whether
// a ship lies at the berth. Called as it is placed (building-placement.js) and whenever those change; does nothing twice.
function syncPortEstateSprite(scene, sprite, record) {
  const estate = record && getPortEstateById(record.portEstate);
  if (!estate || !sprite?.active) return;
  const view = getShunTakView(estate.sea);
  const main = getPortEstateMainKey(record.portModule, estate);
  const id = getTileId(sprite.mapRow, sprite.mapCol);
  sprite.portEstate = estate.id;
  sprite.portLayer = main.includes('_g_') ? 'g' : 'u';
  if (!sprite.portParts) {
    sprite.portParts = {};
    sprite.once('destroy', () => Object.entries(sprite.portParts).forEach(([part, other]) => {
      if (scene.buildingSprites?.get && Map.prototype.get.call(scene.buildingSprites, `${id}:${part}`) === other) scene.buildingSprites.delete(`${id}:${part}`);
      other?.destroy?.();
    }));
  }
  sprite.portWanted = sprite.portWanted || {};
  if (sprite.logicalSpriteKey !== main && sprite.portWanted.main !== main) {
    sprite.portWanted.main = main;
    withPortEstateArt(scene, main, sprite, () => {
      if (!sprite.active || sprite.portWanted.main !== main) return;
      sprite.portWanted.main = null;
      const fit = dressPortEstateSprite(scene, sprite, main);
      Object.assign(record, { spriteKey: main, assetId: getSpecialBuildingModelBySpriteKey(main).path, originX: fit.originX, originY: fit.originY,
        scale: fit.scale, scaleX: fit.scaleX, scaleY: fit.scaleY, offsetX: fit.offsetX, offsetY: fit.offsetY });
    });
  } else if (sprite.logicalSpriteKey === main) sprite.portWanted.main = null;
  const wanted = getPortEstatePartKeys(record, estate, view, isPortEstateCraneDown(scene, estate, sprite));
  ['g', 'f', 'b'].forEach((part) => {
    const key = wanted[part] || null;
    const other = sprite.portParts[part];
    if (!key) {
      sprite.portWanted[part] = null;
      if (other) { Map.prototype.delete.call(scene.buildingSprites, `${id}:${part}`); other.destroy(); delete sprite.portParts[part]; }
      return;
    }
    if (sprite.portWanted[part] === key || (other && other.logicalSpriteKey === key)) return;
    sprite.portWanted[part] = key;
    withPortEstateArt(scene, key, sprite, () => {
      if (!sprite.active || sprite.portWanted[part] !== key) return;
      sprite.portWanted[part] = null;
      let layer = sprite.portParts[part];
      if (!layer) {
        layer = scene.add.image(sprite.x, sprite.y, key);
        addToRenderLayer(scene, layer, 'objectLayer');
        if (scene.worldMask) layer.setMask(scene.worldMask);
        Object.assign(layer, { mapRow: sprite.mapRow, mapCol: sprite.mapCol, footprintCols: sprite.footprintCols, footprintRows: sprite.footprintRows,
          anchorMode: sprite.anchorMode, portEstate: estate.id, portLayer: part, portPart: part,
          layerRecord: { type: HARBOR_BUILDING_TYPE, portEstate: estate.id, spriteKey: key } });
        sprite.portParts[part] = layer;
        Map.prototype.set.call(scene.buildingSprites, `${id}:${part}`, layer);
      }
      dressPortEstateSprite(scene, layer, key);
      if (typeof applyBuildingViewOnPlace === 'function') applyBuildingViewOnPlace(scene, layer);
      if (typeof sortRenderLayer === 'function') sortRenderLayer(scene, 'objectLayer');
    });
  });
  positionBuilding(scene, sprite);
}

// Whether the crane at a quay module has its boom down: a ship lies alongside it (vessel-visuals.js).
function isPortEstateCraneDown(scene, estate, sprite) {
  const ships = typeof getBerthedVessels === 'function' ? getBerthedVessels(scene) : [];
  if (!ships.length) return false;
  const root = getPortEstateRoot(estate);
  const at = getPortEstateLotMiddle(root, { row: sprite.mapRow, col: sprite.mapCol, rows: sprite.footprintRows, cols: sprite.footprintCols });
  return ships.some((ship) => String(ship.portId).startsWith(`${root.id}#`)
    && Math.abs(getPortEstateLotMiddle(root, { ...ship.berth, rows: 1, cols: 1 }) - at) <= PORT_ESTATE_SHIP_TILES / 2);
}

// Each frame: nothing, until the map turns, a ship comes or goes, or the port changes.
function updatePortEstates(scene) {
  if (!scene?.buildingSprites || typeof city === 'undefined') return;
  const estates = city.portEstates?.length ? getPortEstates() : null;
  const ships = estates && typeof getBerthedVessels === 'function' ? getBerthedVessels(scene).map((s) => s.portId).join() : '';
  const stamp = estates ? `${mapRotation}|${portEstateRevision}|${scene.buildingSprites.size}|${ships}` : '';
  if (stamp === portEstateSceneStamp) return;
  estates?.forEach((estate) => getPortEstateStanding(estate).forEach((m) => {
    const lot = getPortEstateLot(getPortEstateFrame(estate, estate.sea), m);
    const id = getTileId(lot.row, lot.col);
    const sprite = Map.prototype.get.call(scene.buildingSprites, id);
    if (sprite) syncPortEstateSprite(scene, sprite, buildingData[id]);
  }));
  // (the layers just added are in the count)
  portEstateSceneStamp = estates ? `${mapRotation}|${portEstateRevision}|${scene.buildingSprites.size}|${ships}` : '';
}

// ── the tool's preview ──
function drawPortEstatePlan(scene, g, drag) {
  if (!drag?.plan) return;
  const C = PORT_ESTATE_COLORS;
  const ok = !drag.reason;
  drag.plan.modules.forEach((m) => {
    const lot = getPortEstateLot(drag.frame, m);
    const kind = m.kind === 'gate' ? 'gate' : m.kind.startsWith('quay') ? 'quay' : m.kind === 'lane' ? 'lane' : isPortEstateYard(m.kind) ? 'yard' : 'back';
    for (let r = lot.row; r < lot.row + lot.rows; r += 1) for (let c = lot.col; c < lot.col + lot.cols; c += 1) {
      airportEstateDiamond(scene, g, r, c, C[kind], m.phase === 0 ? 0.5 : 0.22);
    }
    if (m.w * m.h > 1) airportEstateOutline(scene, g, lot, m.phase === 0 ? 0xffffff : C.later, 1.5, m.phase === 0 ? 0.8 : 0.5);
  });
  drag.fill.forEach((tile) => airportEstateDiamond(scene, g, tile.row, tile.col, C.sea, 0.3));
  drag.blocked.forEach((tile) => airportEstateDiamond(scene, g, tile.row, tile.col, C.blocked, 0.55));
  if (drag.plan.gate) {
    const gate = getPortEstateGateTiles(drag.frame, drag.plan);
    airportEstateDiamond(scene, g, gate.inside.row, gate.inside.col, C.mouth, 0.55);
    if (isInsideMap(gate.road.row, gate.road.col)) airportEstateDiamond(scene, g, gate.road.row, gate.road.col, drag.plan.gate.road ? C.gate : C.blocked, 0.5);
  }
  airportEstateOutline(scene, g, drag.rect, ok ? C.site : C.blocked, 3);
}

function drawPortEstateDragPreview(scene, start, end) {
  const g = scene.zonePreviewGraphic;
  if (!g) return;
  g.clear();
  if (scene.buildingGuideGraphic) scene.buildingGuideGraphic.clear();
  const drag = getPortEstateDrag(start, end);
  if (drag.plan) drawPortEstatePlan(scene, g, drag);
  else airportEstateOutline(scene, g, drag.rect, PORT_ESTATE_COLORS.blocked, 2);
  if (typeof showUnderseaTunnelPreviewLabel === 'function') {
    showUnderseaTunnelPreviewLabel(scene, end.row, end.col, describePortEstateDrag(drag), !!drag.plan && !drag.reason);
  }
}

// Before the drag: the tile it would start from, and the ports there are, their land to come outlined.
function drawPortEstatePlacementPreview(scene, row, col) {
  if (typeof drawFootprintGuide !== 'function') return;
  drawFootprintGuide(scene, row, col, 1, 1, isSpecialBuildingUnlocked(HARBOR_BUILDING_TYPE));
  const g = scene.buildingGuideGraphic;
  if (g) getPortEstates().forEach((e) => airportEstateOutline(scene, g, e, PORT_ESTATE_COLORS.site, 2.5));
}

// The inspect panel's lines on the port a module is part of (inspect-panel.js, after the cargo's).
function buildPortEstateInspectHtml(record) {
  const estate = getPortEstateById(record?.portEstate);
  if (!estate) return '';
  const root = getPortEstateRoot(estate);
  const sum = summarizePortEstateCity(root);
  const n = (v) => Math.round(v).toLocaleString();
  const quay = getPortEstateQuay(root);
  const lines = [portEstateUiT('inspectSize', '岸線 {length} 格，{berths} 個泊位，{cranes} 部岸吊', { length: quay.length, berths: getPortEstateBerths(quay.length).length, cranes: sum.cranes }),
    portEstateUiT('inspectPhases', '已落成 {built}／{phases} 期', { built: sum.built, phases: sum.phases })];
  if (sum.next) {
    const blocked = getPortEstatePhaseBlocked(sum.next.estate, sum.next.phase).length;
    lines.push(blocked ? portEstateUiT('phaseBlocked', '貨櫃碼頭想擴建，但預留地有 {count} 格起咗嘢：清走先可以動工。', { count: blocked })
      : portEstateUiT('inspectNext', '貨量用到七成就起下一期，造價 ${cost}', { cost: n(sum.next.cost) }));
  }
  lines.push(portEstateUiT('inspectExtend', '想加長：用貨櫃碼頭工具，貼住碼頭邊沿岸拖出去'));
  return `<div class="insp-section">${lines.map((line) => `<div class="insp-row insp-muted">${line}</div>`).join('')}</div>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { normalizePortEstates, snapPortEstateExtension, whyNotPortEstateTile, getPortEstateDrag, getPortEstatePartKeys };
}
