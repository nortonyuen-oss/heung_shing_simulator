// 貨櫃車 (docs/container-port-plan.md §7): the container lorries of the ports in modules - in through the gate, down the roads
// between the stacks to a crane and out again, and along the truck routes port-freight.js works out for the cargo.
//
// A lorry is a tractor and a trailer, so it is never one picture turned four ways. Its kingpin rides the lane; the trailer is
// drawn after it and cuts the corner, and the picture is the one of 24 - eight ways round, each straight, bent left and bent
// right (port-lorry-poses.js) - nearest to how the two then stand. All five liveries are in one sheet, so they draw together;
// the sheet comes in the three sizes of the buildings' pictures, one of them held at a time and none without a port.
//
// On the roads it is one of traffic-visuals.js's vehicles: { model, previous, current, next, progress, leg }, queueing and
// stopping at lights with the rest. In the port it has a `yard`: { root, path, s, stops } instead, until the gate. They live in
// scene.trafficVisualState.lorries, out of the ordinary traffic's number, which makes room for them.
const PORT_LORRY = Object.freeze({
  sheetPath: 'Models/traffic/lorry/portLorries-',     // near, mid, far
  cell: 128,                // of the near sheet, and how large it is on the map
  cellOnMap: 64,
  columns: 16,
  hitchTiles: 0.46,         // from the kingpin back to the trailer's wheels
  centreTiles: 0.17,        // and to the lorry's middle
  noseTiles: 0.3,
  tailTiles: 0.58,
  bendAt: Math.PI / 10,     // the picture bends past this much of a corner
  lengthTiles: 0.86,
  roadSpeed: 0.85,
  yardSpeed: 0.42,
  roadCap: 8, roadCapLean: 4,
  yardCap: 6, yardCapLean: 3,
  trucksPerLorry: 2600,     // of a month's, over the road tiles in view and by their number, to a lorry
  yardGapTiles: 0.3,
  yardPatienceMs: 4000,
  stepsMax: 160,            // tiles before it is taken for lost
  fadeMs: 500,
  idleMs: 20000,            // the sheet is let go this long after the last lorry
});
const PORT_LORRY_LIVERIES = Object.freeze(['hsl40', 'box40', 'twin20', 'box20', 'bare']);   // (in the order of the sheet)
const PORT_LORRY_WEIGHTS = Object.freeze({ hsl40: 4, box40: 3, twin20: 2, box20: 2, bare: 2 });
// A white cab and a yellow trailer under both: the crane puts the box on, or takes it off.
const PORT_LORRY_LOADS = Object.freeze({ bare: 'box20', box20: 'bare' });

const getPortLorryPoses = () => (typeof PORT_LORRY_POSES !== 'undefined' ? PORT_LORRY_POSES : null);

const portLorryModels = new Map();
function getPortLorryModel(livery) {
  if (!portLorryModels.has(livery)) {
    // the lamps of pose n under 'pn'
    const lightAnchors = {};
    getPortLorryPoses()?.[livery]?.forEach((row, n) => {
      const lamp = (k) => row.slice(2 + 3 * k, 5 + 3 * k);
      lightAnchors[`p${n}`] = { headL: lamp(0), headR: lamp(1), tailL: lamp(2), tailR: lamp(3) };
    });
    portLorryModels.set(livery, Object.freeze({
      id: `lorry_${livery}`, livery, category: 'truck', speedFactor: PORT_LORRY.roadSpeed, lengthTiles: PORT_LORRY.lengthTiles,
      headwayFactor: 1.6, lightAnchors,
    }));
  }
  return portLorryModels.get(livery);
}

function pickPortLorryLivery(random = Math.random) {
  let pick = random() * PORT_LORRY_LIVERIES.reduce((sum, name) => sum + PORT_LORRY_WEIGHTS[name], 0);
  return PORT_LORRY_LIVERIES.find((name) => (pick -= PORT_LORRY_WEIGHTS[name]) < 0) ?? 'hsl40';
}

// ── the two halves ──
// The ground from above, in tiles: c the way the screen's lower right goes, u its upper right, so an angle there is a true one.
const portLorryPlane = (x, y) => ({ c: (x / 50 + y / 25) / 2, u: (x / 50 - y / 25) / 2 });

// The picture for a tractor heading `heading` with its trailer at `trail` (radians, 0 to the lower right, counted to the upper
// right): a way of the eight for the trailer, and for the tractor the same or the next one either side.
function getPortLorryPose(heading, trail, bendAt = PORT_LORRY.bendAt) {
  const bend = Math.atan2(Math.sin(heading - trail), Math.cos(heading - trail));
  const side = Math.abs(bend) < bendAt ? 0 : Math.sign(bend);
  // (by the two together, so neither is drawn past the way it really stands)
  const way = Math.round((trail + bend / 2) / (Math.PI / 4) - side / 2) + side;
  return (((way % 8) + 8) % 8) + (side === 0 ? 0 : side > 0 ? 8 : 16);
}

// The trailer's wheels drawn along behind the kingpin: where they are after it has moved to `pin`.
function towPortLorryTrailer(pin, wheels, heading, hitch = PORT_LORRY.hitchTiles) {
  const dc = pin.c - (wheels?.c ?? NaN);
  const du = pin.u - (wheels?.u ?? NaN);
  const far = Math.hypot(dc, du);
  if (!(far > 1e-4) || far > hitch * 2.5) return { c: pin.c - Math.cos(heading) * hitch, u: pin.u - Math.sin(heading) * hitch };
  return { c: pin.c - dc / far * hitch, u: pin.u - du / far * hitch };
}

// ── the way through the port ──
// Waypoints joined by arcs: [{ x, y, s }], s the way along it. Metres in the port's own frame (port-estate.js), y from the quay.
function joinPortLorryWaypoints(points, radius = 7) {
  const out = [{ ...points[0] }];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const [la, lc] = [Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(c.x - b.x, c.y - b.y)];
    const r = Math.min(radius, la / 2, lc / 2);
    const from = { x: b.x + (a.x - b.x) / la * r, y: b.y + (a.y - b.y) / la * r };
    const to = { x: b.x + (c.x - b.x) / lc * r, y: b.y + (c.y - b.y) / lc * r };
    for (let k = 0; k <= 6; k += 1) {
      const t = k / 6;
      out.push({ x: (1 - t) ** 2 * from.x + 2 * t * (1 - t) * b.x + t * t * to.x, y: (1 - t) ** 2 * from.y + 2 * t * (1 - t) * b.y + t * t * to.y });
    }
  }
  out.push({ ...points.at(-1) });
  const path = [];
  out.forEach((p) => {
    const last = path.at(-1);
    const step = last ? Math.hypot(p.x - last.x, p.y - last.y) : 0;
    if (!last || step > 0.05) path.push({ x: p.x, y: p.y, s: last ? last.s + step : 0 });
  });
  return path;
}

// Where path `s` metres along it is: { x, y, dx, dy }.
function getPortLorryPathPoint(path, s) {
  let low = 0;
  let high = path.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (path[mid].s <= s) low = mid; else high = mid;
  }
  const [a, b] = [path[low], path[high]];
  const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s)));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x, dy: b.y - a.y };
}

// One turn through the port, keeping to the left: in at the gate (its module's first tile along the quay: gateP), down one of its
// lanes, out to the crane of the quay module at `quayP`, and back to the gate. Lorries use the roads at the modules' ends, the one
// behind the quay and the gap before the buildings, never the lanes among the stacks; the lanes with a lorry standing in them in
// the gate's picture are left out. backY: where the row of the gate begins. Returns { path, stops: [{ s, kind }] }.
const PORT_LORRY_GATE = Object.freeze({ inX: 52.4, outX: 47.6, mouthY: 50, laneX: 29.1, pitch: 5.4, inLanes: [3, 5, 7], outLanes: [2, 0], boothY: 31 });
function layPortLorryTurn({ gateP, quayP, backY, random = Math.random }) {
  const G = PORT_LORRY_GATE;
  const tile = 20;
  const gx = gateP * tile;
  const qx = quayP * tile;
  const wide = 4 * tile;
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const laneIn = gx + G.laneX + G.pitch * pick(G.inLanes);
  const laneOut = gx + G.laneX + G.pitch * pick(G.outLanes);
  const across = (from, to, y) => y + (to > from ? 2 : -2);       // (facing the sea, the left is up the quay)
  const points = [{ x: gx + G.inX, y: backY + G.mouthY }, { x: gx + G.inX, y: backY + G.mouthY - 2 }, { x: laneIn, y: backY + 38 }];
  let spot = qx + wide / 2 + (random() - 0.5) * 20;               // where it stands for the crane
  const close = backY <= 60;                                      // the quay right behind the buildings
  let quayY = 53.2;
  let out;
  if (close && qx <= gx) {
    // along towards the quay's start on the far side of that road, and up at the module's own end
    quayY = 49.3;
    spot = Math.min(spot, laneIn - 14);
    points.push({ x: laneIn, y: quayY }, { x: qx + 4.25, y: quayY });
    out = qx + 4.25;
  } else {
    if (close) points.push({ x: laneIn, y: quayY });
    else {
      const down = qx + 2.1;
      const y = across(laneIn, down, backY);
      points.push({ x: laneIn, y }, { x: down, y }, { x: down, y: quayY });
    }
    out = qx + wide - 2.1;
    points.push({ x: out, y: quayY });
  }
  const y = close ? backY + 2 : across(out, laneOut, backY);
  points.push({ x: out, y }, { x: laneOut, y }, { x: laneOut, y: backY + 38 }, { x: gx + G.outX, y: backY + G.mouthY - 2 }, { x: gx + G.outX, y: backY + G.mouthY });
  const path = joinPortLorryWaypoints(points);
  const booth = path.find((p) => p.y <= backY + G.boothY);
  const along = (p) => Math.abs(p.y - quayY) < 0.3;
  const cut = path.findIndex((p, i) => i && along(p) && along(path[i - 1]) && (p.x - spot) * (path[i - 1].x - spot) <= 0);
  const stops = [{ s: booth.s, kind: 'booth' }];
  if (cut > 0) stops.push({ s: path[cut - 1].s + Math.abs(path[cut - 1].x - spot), kind: 'crane' });
  return { path, stops };
}

// What the lorries of a port go by: { root, frame, gate, gateP, backY, quays, boxes }, or null where it has no gate on a road.
// boxes: the modules that stand in front of or behind them, in metres, [x0, x1, y0, y1].
let portLorrySiteCache = { stamp: '', sites: new Map() };
function getPortLorrySite(root) {
  const stamp = `${portEstateRevision}|${Object.keys(city.portEstates || {}).length}`;
  if (portLorrySiteCache.stamp !== stamp) portLorrySiteCache = { stamp, sites: new Map() };
  if (!portLorrySiteCache.sites.has(root.id)) {
    const frame = getPortEstateFrame(root, root.sea);
    const plan = getPortEstatePlan(root);
    const gate = getPortEstateGateTiles(frame, plan);
    const standing = getPortEstateStanding(root);
    const gateModule = standing.find((m) => m.kind === 'gate');
    const whole = (p) => plan.modules.filter((m) => m.p === p).every((m) => standing.includes(m));
    const columns = [...new Set(plan.modules.map((m) => m.p))].sort((a, b) => a - b);
    const quays = gateModule ? standing.filter((m) => m.kind === 'quay' && columns
      .every((p) => p < Math.min(m.p, gateModule.p) || p > Math.max(m.p, gateModule.p) || whole(p))).map((m) => m.p) : [];
    const boxes = getPortEstateGroup(root).flatMap((estate) => {
      const own = getPortEstateFrame(estate, estate.sea);
      const from = toPortEstateFrame(frame, own.row, own.col).p;
      return getPortEstateStanding(estate).filter((m) => m.w > 1).map((m) => {
        const lot = getPortEstateLot(own, m);
        const [x, y] = [(from + m.p) * 20, m.q * 20];
        return { id: getTileId(lot.row, lot.col), gate: m.kind === 'gate', box: [x, x + m.w * 20, y, m.kind.startsWith('quay') ? y + 42 : y + m.h * 20] };
      });
    });
    portLorrySiteCache.sites.set(root.id, gate && gateModule && quays.length
      ? { root, frame, gate, gateP: gateModule.p, backY: gateModule.q * 20, quays, boxes } : null);
  }
  return portLorrySiteCache.sites.get(root.id);
}

// A place in the port's metres on the map: { row, col }, a tile's middle being a whole number.
function getPortLorryTile(frame, x, y) {
  return getPortEstateTile(frame, x / 20 - 0.5, y / 20 - 0.5);
}

function getPortLorryYardPosition(scene, lorry) {
  const { site, path, s } = lorry.yard;
  const at = getPortLorryPathPoint(path, s);
  const tile = getPortLorryTile(site.frame, at.x, at.y);
  const ahead = getPortLorryTile(site.frame, at.x + at.dx, at.y + at.dy);
  const point = getTrafficSurfacePoint(scene, tile.row, tile.col);
  const [a, b] = [isoToScreen(tile.col, tile.row), isoToScreen(ahead.col, ahead.row)];
  return { ...point, dx: b.x - a.x, dy: b.y - a.y, surfaceLift: 0, metres: at };
}

// Its place among the port's own pictures. Each is one picture sorted by its middle; a lorry beside one is in front of it or behind
// it as their boxes lie on the ground, and under the gate's roof it is behind the gate.
function getPortLorryYardDepth(scene, lorry, position, own) {
  const { site } = lorry.yard;
  const { x, y } = position.metres;
  const down = (dx, dy) => {
    const [a, b] = [getPortLorryTile(site.frame, x, y), getPortLorryTile(site.frame, x + dx, y + dy)];
    return Math.sign(isoToScreen(b.col, b.row).y - isoToScreen(a.col, a.row).y);
  };
  const [sx, sy] = [down(20, 0), down(0, 20)];
  let front = Infinity;
  let behind = -Infinity;
  site.boxes.forEach(({ id, gate, box: [x0, x1, y0, y1] }) => {
    if (x < x0 - 30 || x > x1 + 30 || y < y0 - 30 || y > y1 + 30) return;
    const sides = [];
    if (x <= x0) sides.push(sx); else if (x >= x1) sides.push(-sx);
    if (y <= y0) sides.push(sy); else if (y >= y1) sides.push(-sy);
    if (!sides.length && gate) sides.push(y > y0 + 41 ? -sy : y < y0 + 14 ? sy : 1);
    if (!sides.length || (sides.length === 2 && sides[0] !== sides[1])) return;
    const sprite = Map.prototype.get.call(scene.buildingSprites, id);
    if (!sprite) return;
    const depths = [sprite.depth, sprite.portParts?.f?.depth].filter(Number.isFinite);
    if (sides[0] > 0) front = Math.min(front, ...depths); else behind = Math.max(behind, ...depths);
  });
  if (behind >= front) return front - 0.2;
  return Math.max(behind + 0.2, Math.min(front - 0.2, own));
}

// ── the picture ──
const getPortLorrySheetKey = (tier) => `port_lorries_${tier}`;

function getPortLorrySheet(scene, lorries) {
  const sheets = lorries.sheets;
  const want = typeof getWantedLodTier === 'function' ? getWantedLodTier(scene.cameras?.main, sheets.tier) : 'mid';
  const key = getPortLorrySheetKey(want);
  const ready = (tier) => scene.textures.exists(getPortLorrySheetKey(tier)) && scene.textures.get(getPortLorrySheetKey(tier)).has?.('0');
  if (!ready(want) && !sheets.asked.has(want)) {
    sheets.asked.add(want);
    requestZoneModelTexture(scene, { key, path: `${PORT_LORRY.sheetPath}${want}.png` }, (loaded) => {
      sheets.asked.delete(want);
      if (!loaded) return;
      const texture = scene.textures.get(key);
      const cell = texture.source[0].width / PORT_LORRY.columns;
      for (let n = 0; n < PORT_LORRY_LIVERIES.length * 24; n += 1) {
        if (!texture.has(String(n))) texture.add(String(n), 0, n % PORT_LORRY.columns * cell, Math.floor(n / PORT_LORRY.columns) * cell, cell, cell);
      }
    }, { persistent: true });
  }
  if (ready(want)) sheets.tier = want;
  else if (!sheets.tier || !ready(sheets.tier)) sheets.tier = LOD_TIERS.find(ready) ?? null;
  return sheets.tier;
}

// The sizes no lorry wears any more go, and all of them when the last lorry has been gone a while.
function dropPortLorrySheets(scene, lorries, time) {
  if (lorries.list.length) lorries.lastSeen = time;
  const keep = lorries.list.length || time - (lorries.lastSeen ?? time) < PORT_LORRY.idleMs ? lorries.sheets.tier : null;
  LOD_TIERS.forEach((tier) => {
    const key = getPortLorrySheetKey(tier);
    if (tier === keep || lorries.sheets.asked.has(tier) || !scene.textures.exists(key)) return;
    if (lorries.list.some((lorry) => lorry.sprite.texture?.key === key)) return;
    scene.textures.remove(key);
  });
  if (!keep) lorries.sheets.tier = null;
}

function setPortLorryVisual(scene, lorry, position, { depth = false } = {}) {
  const heading = (() => { const p = portLorryPlane(position.dx, position.dy); return Math.atan2(p.u, p.c); })();
  const pin = portLorryPlane(position.x, position.y + (position.surfaceLift || 0));
  lorry.wheels = towPortLorryTrailer(pin, lorry.wheels, heading);
  lorry.pin = pin;
  lorry.heading = heading;
  const trail = Math.atan2(pin.u - lorry.wheels.u, pin.c - lorry.wheels.c);
  lorry.trail = trail;
  const pose = getPortLorryPose(heading, trail);
  const tier = scene.trafficVisualState.lorries.sheets.tier;
  const livery = lorry.model.livery;
  const worn = `${tier}|${livery}|${pose}`;
  if (tier && lorry.worn !== worn) {
    lorry.worn = worn;
    lorry.sprite.setTexture(getPortLorrySheetKey(tier), String(PORT_LORRY_LIVERIES.indexOf(livery) * 24 + pose));
    lorry.sprite.setScale(PORT_LORRY.cellOnMap / lorry.sprite.frame.width);
    const [x, y] = getPortLorryPoses()[livery][pose];
    lorry.sprite.setOrigin(x / PORT_LORRY.cell, y / PORT_LORRY.cell);
    lorry.textureDirection = `p${pose}`;
  }
  lorry.sprite.setPosition(position.x, position.y);
  // sorted by its middle, which is behind the kingpin
  const middle = { ...position, depthY: position.depthY - (Math.cos(trail) - Math.sin(trail)) * PORT_LORRY.centreTiles * 25 };
  lorry.lastPosition = middle;
  const hidden = !lorry.yard && isTrafficVehicleUnderSea(lorry);
  if (lorry.sprite.visible === hidden) lorry.sprite.setVisible(!hidden);
  if (depth) refreshPortLorryDepth(scene, lorry);
  if (hidden) {
    forEachTrafficVehicleLamp(lorry, (lamp) => { lamp.setVisible(false).setAlpha(0); });
    lorry.lightsVisible = false;
  } else updateTrafficVehicleLights(lorry, position, false, true);
}

function refreshPortLorryDepth(scene, lorry) {
  const own = getTrafficVehicleDepth(lorry, lorry.lastPosition);
  const depth = lorry.yard ? getPortLorryYardDepth(scene, lorry, lorry.lastPosition, own) : own;
  lorry.sprite.setDepth(depth);
  forEachTrafficVehicleLamp(lorry, (lamp, key) => lamp.setDepth?.(depth + (key[0] === 'h' ? 0.12 : 0.14)));
}

// ── on the roads ──
const portLorryTileKey = (row, col) => row * MAP_WIDTH + col;

// The next tile for a lorry on its way to the port or from it: down the cost of port-freight.js's search to the gate, or up it with
// the cargo. null: it has come to the end of its way.
function choosePortLorryNext(routes, flow, lorry, neighbours, random = Math.random) {
  const at = portLorryTileKey(lorry.current.row, lorry.current.col);
  const on = neighbours.filter((n) => n.row !== lorry.previous.row || n.col !== lorry.previous.col);
  const ahead = (n) => n.row - lorry.current.row === lorry.current.row - lorry.previous.row && n.col - lorry.current.col === lorry.current.col - lorry.previous.col;
  const keyOf = (n) => portLorryTileKey(n.row, n.col);
  if (!on.length) return null;
  if (lorry.bound === 'in') {
    const cost = (n) => (routes.cost.get(keyOf(n)) ?? Infinity) - (ahead(n) ? 0.5 : 0);
    const best = on.slice().sort((a, b) => cost(a) - cost(b))[0];
    return Number.isFinite(cost(best)) ? best : null;
  }
  const carried = on.map((n) => (routes.prev.get(keyOf(n)) === at ? flow.get(keyOf(n)) || 0 : 0));
  const total = carried.reduce((a, b) => a + b, 0);
  // (some of it is for the works beside this very tile)
  const here = flow.get(at) || 0;
  if (total > 0) {
    if (here > total && random() * here > total) return null;
    let pick = random() * total;
    return on.find((n, i) => (pick -= carried[i]) < 0) ?? on[carried.indexOf(Math.max(...carried))];
  }
  // on the other carriageway of a wide road: on with it while the cargo's road is beside
  const beside = (n) => Math.max(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([r, c]) => flow.get(portLorryTileKey(n.row + r, n.col + c)) || 0));
  const further = on.filter((n) => beside(n) > 0 && (routes.cost.get(keyOf(n)) ?? 0) > (routes.cost.get(at) ?? 0));
  return further.find(ahead) ?? further[0] ?? null;
}

function makePortLorry(scene, state, fields, livery = pickPortLorryLivery()) {
  const sprite = scene.add.image(0, 0, getPortLorrySheetKey(state.lorries.sheets.tier), '0');
  addToRenderLayer(scene, sprite, 'objectLayer');
  sprite.setMask(scene.worldMask);
  sprite.setAlpha(0);
  const lorry = { id: state.nextVehicleId++, model: getPortLorryModel(livery), sprite, progress: 0, bandLane: 'outer', textureDirection: 'p0', steps: 0, fade: 0, ...fields };
  createTrafficVehicleLights(scene, lorry);
  if (typeof registerVehicleTrackingSprite === 'function') registerVehicleTrackingSprite(lorry, 'traffic');
  state.lorries.list.push(lorry);
  return lorry;
}

function getPortLorryPosition(scene, lorry) {
  return lorry.yard ? getPortLorryYardPosition(scene, lorry) : evaluateTrafficLeg(lorry.leg, lorry.progress);
}

// A leg through the gate: between the road outside it and the port tile its lanes meet at. (the road may be up a slope)
function layPortLorryLeg(scene, lorry) {
  lorry.leg = createTrafficLeg(scene, lorry.previous, lorry.current, lorry.next, lorry.bandLane);
  if (lorry.next.layer !== 'port' && lorry.current.layer !== 'port') return;
  const road = lorry.next.layer === 'port' ? lorry.current : lorry.next;
  const lift = getTrafficRoadSurface(road.row, road.col, getTrafficRuntimeLayers(), road.layer)?.centerLift || 0;
  lorry.leg.surfaceLifts = lorry.next.layer === 'port' ? { start: lift, boundary: lift, end: 0 } : { start: 0, boundary: lift, end: lift };
}

function startPortLorryYard(lorry, site, random = Math.random) {
  const turn = layPortLorryTurn({ gateP: site.gateP, quayP: site.quays[Math.floor(random() * site.quays.length)], backY: site.backY, random });
  lorry.yard = { site, root: site.root.id, path: turn.path, stops: turn.stops, s: 0, wait: 0, held: 0 };
  lorry.previous = lorry.current = lorry.next = null;      // (the roads' traffic has nothing to do with it in there)
  lorry.leg = null;
}

function leavePortLorryYard(scene, lorry) {
  const { site } = lorry.yard;
  const { inside, road } = site.gate;
  lorry.yard = null;
  lorry.previous = { row: 2 * inside.row - road.row, col: 2 * inside.col - road.col };
  lorry.current = { ...inside, layer: 'port' };
  lorry.next = { ...road };
  lorry.progress = 0;
  lorry.bound = 'out';
  lorry.steps = 0;
  layPortLorryLeg(scene, lorry);
}

// At a tile's middle: on along its way, in at the gate, or away. false: it is gone.
function turnPortLorry(scene, state, lorry, random = Math.random) {
  const arrived = lorry.next;
  if (arrived.layer === 'port') {
    const site = getPortEstateSiteAtGate(arrived);
    if (!site) return false;
    startPortLorryYard(lorry, site, random);
    return true;
  }
  const freight = getPortFreightState();
  lorry.previous = lorry.current;
  lorry.current = arrived;
  lorry.steps += 1;
  let next = null;
  const gate = lorry.bound === 'in' ? getPortLorryGateAtRoad(arrived) : null;
  if (gate) {
    if (countPortLorriesInYard(state, gate.site.root.id) < getPortLorryCaps().yard + 1 && !isPortLorryMouthTaken(state, gate.site)) next = { ...gate.site.gate.inside, layer: 'port' };
    else lorry.bound = 'out';                              // (full: round again)
  }
  if (!next) {
    const neighbours = getTrafficRoadNeighbours(arrived.row, arrived.col, arrived.layer);
    next = freight.routes && lorry.steps < PORT_LORRY.stepsMax ? choosePortLorryNext(freight.routes, freight.tiles, lorry, neighbours, random) : null;
    if (!next && !lorry.leaving) {
      // the end of its way: it drives on while it goes from sight
      next = neighbours.find((n) => n.row !== lorry.previous.row || n.col !== lorry.previous.col) ?? null;
      lorry.leaving = true;
    }
    if (!next) return false;
    next = trafficLayeredTile(next.row, next.col, next.layer);
  }
  lorry.next = next;
  layPortLorryLeg(scene, lorry);
  return true;
}

function getPortLorryGates() {
  const out = [];
  getPortEstateGates().forEach((gate) => {
    const site = getPortLorrySite(gate.estate);
    if (site && isPortEstateRoad(gate.road.row, gate.road.col)) out.push({ site, road: gate.road, inside: gate.inside });
  });
  return out;
}
const getPortLorryGateAtRoad = (tile) => getPortLorryGates().find(({ road }) => road.row === tile.row && road.col === tile.col) ?? null;
const getPortEstateSiteAtGate = (tile) => getPortLorryGates().find(({ inside }) => inside.row === tile.row && inside.col === tile.col)?.site ?? null;
const countPortLorriesInYard = (state, rootId) => state.lorries.list.filter((lorry) => lorry.yard?.root === rootId).length;
const isPortLorryMouthTaken = (state, site) => state.lorries.list.some((lorry) => (lorry.yard?.root === site.root.id && lorry.yard.s < 24)
  || (lorry.next?.layer === 'port' && lorry.next.row === site.gate.inside.row && lorry.next.col === site.gate.inside.col));

function getPortLorryCaps() {
  const lean = typeof isTrafficLean === 'function' && isTrafficLean();
  return lean ? { road: PORT_LORRY.roadCapLean, yard: PORT_LORRY.yardCapLean } : { road: PORT_LORRY.roadCap, yard: PORT_LORRY.yardCap };
}

// ── one frame ──
// Another lorry close ahead in the port: some part of it in the way of this one's nose.
function isPortLorryHeldInYard(lorry, others) {
  const [hc, hu] = [Math.cos(lorry.heading), Math.sin(lorry.heading)];
  const reach = PORT_LORRY.noseTiles + PORT_LORRY.yardGapTiles;
  return others.some((other) => {
    if (other === lorry || !other.pin || (!other.yard && other.current?.layer !== 'port' && other.next?.layer !== 'port')) return false;
    const [tc, tu] = [Math.cos(other.trail), Math.sin(other.trail)];
    return [0.28, 0, -0.3, -PORT_LORRY.tailTiles].some((k) => {
      const [dc, du] = [other.pin.c + tc * k - lorry.pin.c, other.pin.u + tu * k - lorry.pin.u];
      const ahead = dc * hc + du * hu;
      return ahead > 0.05 && ahead < reach && Math.abs(dc * hu - du * hc) < 0.17;
    });
  });
}

function advancePortLorryInYard(scene, state, lorry, delta, speedMultiplier) {
  const yard = lorry.yard;
  const amount = computeTrafficProgressAmount(delta, false, speedMultiplier, TRAFFIC_VISUAL_CONFIG, PORT_LORRY.yardSpeed);
  if (yard.wait > 0) {
    yard.wait -= delta * speedMultiplier;
    if (yard.wait <= 0 && yard.stop === 'crane' && PORT_LORRY_LOADS[lorry.model.livery]) lorry.model = getPortLorryModel(PORT_LORRY_LOADS[lorry.model.livery]);
    return true;
  }
  if (isPortLorryHeldInYard(lorry, state.lorries.list) && yard.held < PORT_LORRY.yardPatienceMs) {
    yard.held += delta * speedMultiplier;
    return true;
  }
  if (yard.held) yard.held = Math.max(0, yard.held - delta * speedMultiplier * 0.5);
  const to = yard.s + amount * 20;
  const stop = yard.stops[0];
  if (stop && to >= stop.s) {
    yard.s = Math.max(yard.s, stop.s);
    yard.stops.shift();
    yard.stop = stop.kind;
    yard.wait = stop.kind === 'crane' ? 6000 + Math.random() * 5000 : 1500 + Math.random() * 1500;
    return true;
  }
  yard.s = to;
  if (to < yard.path.at(-1).s) return true;
  leavePortLorryYard(scene, lorry);
  return true;
}

function advancePortLorryOnRoad(scene, state, lorry, delta, speedMultiplier, leaderBuckets) {
  if (trafficVehicleHasBlockingLeader(lorry, leaderBuckets)) return true;
  if (lorry.next.layer === 'port' && isPortLorryHeldInYard(lorry, state.lorries.list)) return true;
  let amount = computeTrafficProgressAmount(delta, false, speedMultiplier, TRAFFIC_VISUAL_CONFIG, lorry.model.speedFactor * getTrafficLegSpeedFactor(lorry.leg));
  if (lorry.current.layer === 'port' || lorry.next.layer === 'port') amount *= 0.6;
  [typeof getTrafficSignalHoldProgress === 'function'
    ? getTrafficSignalHoldProgress(scene, lorry.current, lorry.next, lorry.progress, lorry.model.headwayFactor) : null,
  getTrafficCrossingKeepClearHold(scene, lorry, leaderBuckets)].forEach((hold) => {
    if (hold !== null && lorry.progress + amount > hold) amount = Math.max(0, hold - lorry.progress);
  });
  lorry.progress += amount;
  if (lorry.progress < 1) return true;
  lorry.progress -= 1;
  return turnPortLorry(scene, state, lorry);
}

// Called from updateTrafficVisuals once the ordinary traffic has moved.
function updatePortLorries(scene, state, delta, speedMultiplier, leaderBuckets) {
  const lorries = state.lorries;
  if (!lorries?.list.length) return;
  lorries.list = lorries.list.filter((lorry) => {
    if (speedMultiplier > 0) {
      const keep = lorry.yard ? advancePortLorryInYard(scene, state, lorry, delta, speedMultiplier)
        : advancePortLorryOnRoad(scene, state, lorry, delta, speedMultiplier, leaderBuckets);
      if (!keep) { destroyTrafficVehicle(lorry); return false; }
    }
    const fade = lorry.fade + (lorry.leaving ? -1 : 1) * delta / PORT_LORRY.fadeMs;
    if (lorry.leaving && fade <= 0) { destroyTrafficVehicle(lorry); return false; }
    if (fade !== lorry.fade) { lorry.fade = Math.min(1, fade); lorry.sprite.setAlpha(lorry.fade); }
    const through = lorry.yard || lorry.current?.layer === 'port';
    const passed = lorry.through !== !!through;             // in at the gate or out of it: sorted again at once
    lorry.through = !!through;
    setPortLorryVisual(scene, lorry, getPortLorryPosition(scene, lorry), { depth: passed });
    return true;
  });
}

// ── how many, and where ──
// Called from refreshVisibleTraffic with the roads in view; returns how many of the traffic's places they take.
function refreshPortLorries(scene, state, roads, rect, time, share = 1) {
  state.lorries ??= { list: [], sheets: { tier: null, asked: new Set() }, lastSeen: null };
  const lorries = state.lorries;
  const ports = typeof city !== 'undefined' && city.portEstates?.length && getPortLorryPoses() ? getPortLorryGates() : [];
  if (!ports.length && !lorries.list.length) { dropPortLorrySheets(scene, lorries, time); return 0; }
  const tracked = (lorry) => typeof isVehicleTrackerTarget === 'function' && isVehicleTrackerTarget(scene, 'traffic', lorry.id);
  const sites = new Map(ports.map((port) => [port.site.root.id, port.site]));
  const layered = (tile) => tile?.layer === 'port';
  lorries.list = lorries.list.filter((lorry) => {
    let keep = trafficPointInRect(getPortLorryPosition(scene, lorry), rect) || tracked(lorry);
    if (keep && lorry.yard) {
      const site = sites.get(lorry.yard.root);
      keep = !!site && (site === lorry.yard.site || site.quays.length >= lorry.yard.site.quays.length);
      if (keep) lorry.yard.site = site;
    } else if (keep) {
      const through = layered(lorry.current) ? lorry.current : layered(lorry.next) ? lorry.next : null;
      keep = through ? !!getPortEstateSiteAtGate(through) : runtimeTrafficTilesConnect(lorry.current, lorry.next);
    }
    if (!keep) destroyTrafficVehicle(lorry);
    return keep;
  });
  if (ports.length) {
    const freight = getPortFreightState();
    const caps = getPortLorryCaps();
    const inView = ports.filter(({ site }) => site.boxes.some(({ box }) => {
      const tile = getPortLorryTile(site.frame, (box[0] + box[1]) / 2, (box[2] + box[3]) / 2);
      return trafficPointInRect(getTrafficSurfacePoint(scene, tile.row, tile.col), rect);
    }));
    const routes = freight.routes ? roads.filter((road) => (freight.tiles.get(portLorryTileKey(road.row, road.col)) || 0) > 0) : [];
    const carried = routes.reduce((sum, road) => sum + Math.min(4000, freight.tiles.get(portLorryTileKey(road.row, road.col))), 0);
    if ((inView.length || routes.length) && freight.teu > 0 && getPortLorrySheet(scene, lorries)) {
      // the port works through the night, if slower
      const busy = Math.max(0.5, Math.min(1, share));
      const onRoad = () => lorries.list.filter((lorry) => !lorry.yard).length;
      // (those that have driven out of a yard are on the roads till they are home or gone: all of them together are never more than the two numbers)
      const room = () => lorries.list.length < caps.road + caps.yard;
      if (room() && onRoad() < Math.min(caps.road, Math.ceil(carried / PORT_LORRY.trucksPerLorry / 4 * busy))) spawnPortLorryOnRoad(scene, state, freight, routes);
      inView.forEach(({ site }) => {
        const port = freight.ports.find((entry) => entry.estate === site.root.id);
        if (!port?.teu) return;
        const want = Math.min(caps.yard, Math.ceil((1 + site.quays.length) * busy * Math.min(1, 0.4 + port.teu / Math.max(1, port.capacity))));
        if (room() && countPortLorriesInYard(state, site.root.id) < want) spawnPortLorryInYard(scene, state, site, rect);
      });
    }
  }
  lorries.list.forEach((lorry) => { if (lorry.lastPosition) refreshPortLorryDepth(scene, lorry); });
  dropPortLorrySheets(scene, lorries, time);
  return lorries.list.filter((lorry) => !lorry.yard).length;
}

function spawnPortLorryOnRoad(scene, state, freight, routes, random = Math.random) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const road = routes[Math.floor(random() * routes.length)];
    const neighbours = road.neighbours;
    const bound = random() < 0.5 ? 'in' : 'out';
    const from = neighbours[Math.floor(random() * neighbours.length)];
    if (!from) continue;
    const previous = { row: from.row, col: from.col };
    const draft = { previous, current: road, bound };
    const next = choosePortLorryNext(freight.routes, freight.tiles, draft, neighbours, random);
    if (!next || !neighbours.length || isPortLorrySpotTaken(state, scene, [previous, road, next])) continue;
    const lorry = makePortLorry(scene, state, { previous, current: trafficLayeredTile(road.row, road.col, road.layer), next: trafficLayeredTile(next.row, next.col, next.layer), bound, progress: 0.2 + random() * 0.5 });
    layPortLorryLeg(scene, lorry);
    setPortLorryVisual(scene, lorry, getPortLorryPosition(scene, lorry), { depth: true });
    return lorry;
  }
  return null;
}

function spawnPortLorryInYard(scene, state, site, rect, random = Math.random) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const draft = {};
    startPortLorryYard(draft, site, random);
    const { yard } = draft;
    yard.s = random() * yard.path.at(-1).s * 0.95;
    yard.stops = yard.stops.filter((stop) => stop.s > yard.s);
    const position = getPortLorryYardPosition(scene, draft);
    const pin = portLorryPlane(position.x, position.y);
    if (!trafficPointInRect(position, rect) || state.lorries.list.some((other) => other.pin && Math.hypot(other.pin.c - pin.c, other.pin.u - pin.u) < 1.3)) continue;
    const lorry = makePortLorry(scene, state, draft);
    setPortLorryVisual(scene, lorry, position, { depth: true });
    return lorry;
  }
  return null;
}

// Something on one of these tiles already, or about to be.
function isPortLorrySpotTaken(state, scene, tiles) {
  const on = (tile) => tile && tiles.some((t) => t.row === tile.row && t.col === tile.col);
  const taken = (vehicle) => on(vehicle?.current) || on(vehicle?.next);
  return [state.vehicles, state.lorries.list, state.iceCreamEvent ? [state.iceCreamEvent] : [], scene.transportVisualState?.vehicles || [],
    scene.tramTrafficLeaders || [], scene.lightRailTrafficLeaders || []].some((list) => list.some(taken));
}

function clearPortLorries(state) {
  state?.lorries?.list.forEach(destroyTrafficVehicle);
  if (state?.lorries) state.lorries.list = [];
}

// The map was turned: the legs are laid again, and every trailer straight behind its tractor.
function rebuildPortLorryLegs(scene, state) {
  state?.lorries?.list.forEach((lorry) => {
    lorry.wheels = null;
    if (!lorry.yard) layPortLorryLeg(scene, lorry);
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PORT_LORRY, PORT_LORRY_LIVERIES, PORT_LORRY_GATE, getPortLorryPose, towPortLorryTrailer, portLorryPlane, joinPortLorryWaypoints, getPortLorryPathPoint,
    layPortLorryTurn, choosePortLorryNext,
  };
}
