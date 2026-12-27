const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

// 循環線 / 環狀綫 (Norton 2026-12-15: 巴士同其他交通工具可否加個 option 設定為循環線 - 由最後一個車站 find path 返第一個
// 車站; 地鐵輕鐵也可以係「環狀線」): a route or line run one way round, never back the way it came.
const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

// ── 巴士 ───────────────────────────────────────────────────────────────────────────────────────────

// A ring road (rows 5-9, cols 2-9) with the depot on its top-left corner and three stops round it:
// top (5,5), right (7,9), bottom (9,4) - clockwise, each the shorter way to the next.
function createRingTransportVm() {
  const mapSize = 12;
  const roadCells = new Set(['5:1']);
  for (let c = 2; c <= 9; c++) { roadCells.add(`5:${c}`); roadCells.add(`9:${c}`); }
  for (let r = 5; r <= 9; r++) { roadCells.add(`${r}:2`); roadCells.add(`${r}:9`); }
  const context = vm.createContext({
    console,
    COST_BUS_STOP: 20,
    city: { population: 3000, budget: 5000, year: 1900, month: 1, day: 1, tick: 0, commercialCount: 1, weather: { typhoonStage: 'none' } },
    buildingData: {
      '2:1': { type: 'bus_depot', footprintRows: 3, footprintCols: 3, busDepotRawSide: 's' },
      '4:5': { type: 'residential', population: 3000, footprintRows: 1, footprintCols: 1 },
      '10:4': { type: 'commercial', level: 3, footprintRows: 1, footprintCols: 1 },
    },
    trafficMap: Array.from({ length: mapSize }, () => Array(mapSize).fill(0)),
    getBusStopEligibleSides: () => ['w', 'e'],
    getBuildingJobCapacity: (record) => (record.type === 'commercial' ? 1000 : 0),
    getTrafficRoadNeighbours: (row, col) => [[-1, 0], [0, 1], [1, 0], [0, -1]]
      .map(([dr, dc]) => ({ row: row + dr, col: col + dc }))
      .filter((tile) => roadCells.has(`${tile.row}:${tile.col}`)),
    isInsideMap: (row, col) => row >= 0 && row < mapSize && col >= 0 && col < mapSize,
    isRoadTile: (row, col) => roadCells.has(`${row}:${col}`),
    t: (key) => key,
  });
  vm.runInContext("busStopMap = new Map([['5:5', ['w', 'e']], ['7:9', ['w', 'e']], ['9:4', ['w', 'e']]]);", context);
  const busStopMap = context.busStopMap;
  context.getBusStopSides = (row, col) => busStopMap.get(`${row}:${col}`) ?? null;
  context.setBusStopSides = (row, col, sides) => {
    if (sides.length) busStopMap.set(`${row}:${col}`, Array.from(sides)); else busStopMap.delete(`${row}:${col}`);
  };
  vm.runInContext(read('traffic-demand.js'), context, { filename: 'traffic-demand.js' });
  vm.runInContext(read('transport-expansion.js'), context, { filename: 'transport-expansion.js' });
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    var ringStops = ['5:5', '7:9', '9:4'].map((key) => listTransportStopSites().find((stop) => \`\${stop.row}:\${stop.col}\` === key).id);
  `, context);
  return context;
}

test('a 循環線 bus goes round from its last stop to its first, each road tile once a lap', () => {
  const context = createRingTransportVm();
  const lapJson = vm.runInContext(`
    const loop = createTransportRoute({ name: 'Loop', stopIds: ringStops, fare: 35, circular: true });
    const plain = createTransportRoute({ name: 'There and back', stopIds: ringStops, fare: 35 });
    const depotId = getConnectedCommissionedTransportDepots()[0].id;
    [loop, plain].forEach((route) => assignTransportVehicleToRoute(buyTransportVehicle(depotId, 'standard_double_decker').id, route.id));
    updateTransportSimulation();
    const keyOf = (tile) => \`\${tile.row}:\${tile.col}\`;
    const lap = getTransportRouteRuntime(loop.id);
    const back = getTransportRouteRuntime(plain.id);
    JSON.stringify({
      circular: loop.circular, plainCircular: plain.circular ?? false,
      status: lap.status, lap: lap.roundTripPath.map(keyOf), back: back.roundTripPath.map(keyOf),
      cycle: getTransportRouteCycleStops(loop).map((stop) => \`\${stop.row}:\${stop.col}\`),
      plainCycle: getTransportRouteCycleStops(plain).map((stop) => \`\${stop.row}:\${stop.col}\`),
      indices: getTransportRouteCycleStopPathIndices(loop, lap),
      saved: normalizeTransportRoute(JSON.parse(JSON.stringify(loop)), 0).circular,
    })
  `, context);
  const result = JSON.parse(lapJson);
  assert.equal(result.circular, true);
  assert.equal(result.plainCircular, false);
  assert.equal(result.status, 'active');
  // the whole ring (8 + 8 + 3 + 3 tiles), every tile once, each step to the next tile and round to the first
  assert.equal(result.lap.length, 22);
  assert.equal(new Set(result.lap).size, 22, 'it never goes back over a road');
  const adjacent = (a, b) => {
    const [ar, ac] = a.split(':').map(Number); const [br, bc] = b.split(':').map(Number);
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
  };
  result.lap.forEach((tile, i) => assert.ok(adjacent(tile, result.lap[(i + 1) % result.lap.length]), `${tile} → next`));
  assert.deepEqual(result.cycle, ['5:5', '7:9', '9:4'], 'each stop once a lap');
  assert.deepEqual(result.plainCycle, ['5:5', '7:9', '9:4', '7:9'], 'there and back calls at the middle stop twice');
  assert.ok(result.indices[0] < result.indices[1] && result.indices[1] < result.indices[2]);
  assert.ok(new Set(result.back).size < result.back.length, 'there and back goes back over its way');
  assert.equal(result.saved, true, 'kept in a save');
});

test('a 循環線 needs three stops, no 區外站 and a way back round to its first stop', () => {
  const context = createRingTransportVm();
  const codes = vm.runInContext(`
    const code = (draft) => { try { validateTransportRouteDraft(draft); return 'ok'; } catch (error) { return error.code; } };
    ({
      two: code({ stopIds: ringStops.slice(0, 2), circular: true }),
      three: code({ stopIds: ringStops, circular: true }),
      twoPlain: code({ stopIds: ringStops.slice(0, 2) }),
    })
  `, context);
  assert.deepEqual(JSON.parse(JSON.stringify(codes)), { two: 'circularStops', three: 'ok', twoPlain: 'ok' });
  // a route ticked 循環線 that is left with two stops runs there and back
  const route = vm.runInContext(`
    const r = normalizeTransportRoute({ id: 'r', stopIds: ringStops.slice(0, 2), circular: true }, 0);
    JSON.stringify({ circular: isTransportRouteCircular(r), cycle: getTransportRouteCycleStops(r).length, planned: getTransportRoutePlannedStopIds(r).length })
  `, context);
  assert.deepEqual(JSON.parse(route), { circular: false, cycle: 2, planned: 2 });
});

test('a 循環線 bus calls at its stops in order, round and round', () => {
  const context = createRingTransportVm();
  const orders = vm.runInContext(`
    const loop = createTransportRoute({ name: 'Loop', stopIds: ringStops, fare: 35, circular: true });
    const depotId = getConnectedCommissionedTransportDepots()[0].id;
    const bought = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(bought.id, loop.id);
    updateTransportSimulation();
    const bus = getTransportExpansionState().vehicles.find((v) => v.id === bought.id);
    bus.status = 'active';
    const seen = [];
    for (let i = 0; i < 400; i++) {
      advanceTransportVehiclesByDisplayMinutes(1);
      if (seen.at(-1) !== bus.orderIndex) seen.push(bus.orderIndex);
    }
    JSON.stringify(seen)
  `, context);
  const seen = JSON.parse(orders);
  assert.ok(seen.length >= 6, orders);
  seen.slice(1).forEach((order, i) => assert.equal(order, (seen[i] + 1) % 3, orders));
});

test('the route editor has the 循環線 tick box and the card shows the way round', () => {
  const ui = read('transport-ui.js');
  assert.match(ui, /data-transport-field="circular"/);
  assert.match(ui, /circular: editor\.circular === true/);
  assert.match(ui, /circular: route\?\.circular === true/);
});

// ── 電車 / 輕鐵 ──────────────────────────────────────────────────────────────────────────────────

const tram = require('../tram.js');
Object.assign(global, tram);
const tramLines = require('../tram-lines.js');

const span = (r0, c0, r1, c1) => {
  const s = new Set();
  for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) s.add(`${r}:${c}`);
  return s;
};
const layTram = (tracks, tiles, a, b) => {
  const plan = tram.planTramTrack(a, b, tracks, (row, col) => tiles.has(`${row}:${col}`));
  plan.removes.forEach(({ row, col, bit }) => { const k = `${row}:${col}`; tracks[k] &= ~bit; if (!tracks[k]) delete tracks[k]; });
  plan.adds.forEach(({ row, col, bit }) => { const k = `${row}:${col}`; tracks[k] = (tracks[k] || 0) | bit; });
  return tracks;
};
const tramStop = (row, col, axis = 'ns') => ({ row, col, axis, band: false });

// track round a block (rows 2-12, cols 2-12); three stops on three of its sides
function ringTramGeometry(closed = true) {
  const tiles = new Set([...span(2, 2, 2, 12), ...span(12, 2, 12, 12), ...span(2, 2, 12, 2), ...span(2, 12, 12, 12)]);
  const tracks = {};
  layTram(tracks, tiles, { row: 12, col: 2 }, { row: 2, col: 2 });
  layTram(tracks, tiles, { row: 2, col: 2 }, { row: 2, col: 12 });
  layTram(tracks, tiles, { row: 2, col: 12 }, { row: 12, col: 12 });
  if (closed) layTram(tracks, tiles, { row: 12, col: 12 }, { row: 12, col: 2 });
  return tram.buildTramTrackGeometry(tracks);
}
const RING_STOPS = [tramStop(7, 2), tramStop(2, 7, 'we'), tramStop(7, 12)];

test('a 循環綫 tram goes on from its last stop round to its first, on its left-hand track, never turning back', () => {
  const geo = ringTramGeometry();
  const route = tramLines.buildTramLineRoute(geo, RING_STOPS, { turnBack: 'uturn', circular: true });
  assert.equal(route.code, undefined);
  assert.equal(route.circular, true);
  assert.deepEqual(route.calls.map((c) => [c.stop, c.leaving]), [[0, 1], [1, 1], [2, 1]]);
  assert.deepEqual(route.folds, []);
  assert.deepEqual(route.crossovers, []);
  // closed on its first stop, and the way never doubles back
  assert.ok(Math.hypot(route.pts[0][0] - route.pts.at(-1)[0], route.pts[0][1] - route.pts.at(-1)[1]) < 1e-6);
  let previous = null;
  for (let d = 0; d < route.length; d += 0.25) {
    const { heading } = tramLines.tramRoutePointAt(route, d);
    if (previous) assert.ok(previous[0] * heading[0] + previous[1] * heading[1] > 0.5, `turned back at ${d}`);
    previous = heading;
  }
  // one lap: shorter than out and back round both ends
  const plain = tramLines.buildTramLineRoute(geo, RING_STOPS, { turnBack: 'uturn' });
  assert.equal(plain.code, undefined);
  assert.ok(route.length < plain.length);
  // a tram on it calls at each stop in turn and comes round to the first again
  const v = { dist: 0, dwellLeft: 0, callIndex: 1 };
  const calls = [];
  for (let i = 0; i < 2000 && calls.length < 4; i++) tramLines.stepTram(v, route, 0.1, { onCall: (call) => calls.push(call.stop) });
  assert.deepEqual(calls, [1, 2, 0, 1]);
});

test('track that does not go round: no 循環綫', () => {
  const route = tramLines.buildTramLineRoute(ringTramGeometry(false), RING_STOPS, { circular: true });
  assert.equal(route.code, 'noWay');
  assert.equal(route.at, 3, 'it is the way back to the first that is missing');
});

test('riders on a 循環綫: the whole queue goes the one way, and gets off over the next half of the loop', () => {
  const route = tramLines.buildTramLineRoute(ringTramGeometry(), RING_STOPS, { circular: true });
  assert.deepEqual(tramLines.streetRailCallShares(route, route.calls[1], 4), { arrivingAhead: 2, share: 1 });
  const plain = tramLines.buildTramLineRoute(ringTramGeometry(), RING_STOPS, { turnBack: 'uturn' });
  const out = tramLines.streetRailCallShares(plain, plain.calls[1], 3);
  assert.deepEqual(out, { arrivingAhead: 2, share: 0.5 });
  assert.equal(tramLines.isTramLineCircular({ circular: true, stopIds: ['a', 'b', 'c'] }), true);
  assert.equal(tramLines.isTramLineCircular({ circular: true, stopIds: ['a', 'b'] }), false, 'three stops at least');
  assert.equal(tramLines.isTramLineCircular({ circular: true, stopIds: ['a', 'b', 'c'], offMap: { side: 'n' } }), false, 'not off the map');
});

test('a tram or light rail line keeps 循環綫 in a save; the cards have the tick box; no 區外 for a loop', () => {
  const saved = tram.normalizeTramState({
    stops: [{ id: 'a', row: 7, col: 2 }, { id: 'b', row: 2, col: 7 }, { id: 'c', row: 7, col: 12 }],
    lines: [{ id: 'l', stopIds: ['a', 'b', 'c'], circular: true }, { id: 'm', stopIds: ['a', 'b'] }],
  });
  assert.equal(saved.lines[0].circular, true);
  assert.equal(saved.lines[1].circular, undefined);
  for (const file of ['tram-ui.js', 'light-rail-ui.js', 'metro-ui.js']) assert.match(read(file), /renderTransitCircularToggle\('/, file);
  assert.match(read('transport-ui.js'), /data-transport-circular=/);
  assert.match(read('street-rail-off-map.js'), /draftLine\?\.circular/);
  assert.match(read('street-rail-off-map.js'), /!l\.offMap && !l\.circular/);
  assert.match(read('light-rail.js'), /l\.circular === true && !offMap/);
  assert.match(read('light-rail-lines.js'), /circular \}\);\n/);
});

// ── 地鐵 ───────────────────────────────────────────────────────────────────────────────────────────

function loadMetro() {
  return new Function(`
    ${read('metro.js')}
    return { METRO, metroLineSchedule, metroTrainPointAt, normalizeMetroState, isMetroLineCircular, isMetroLoopTunnelDug };
  `)();
}

test('an underground 環狀綫 runs on from its last station to its first through one more tunnel', () => {
  const { METRO, metroLineSchedule, metroTrainPointAt, isMetroLineCircular } = loadMetro();
  const points = [{ row: 0, col: 0 }, { row: 0, col: 40 }, { row: 30, col: 40 }];
  const s = metroLineSchedule(points, { circular: true });
  assert.deepEqual(s.legs.map((l) => [l.fromIndex, l.toIndex]), [[0, 1], [1, 2], [2, 0]]);
  assert.equal(s.cycle, 3 * METRO.dwellMinutes + (40 + 30 + 50) / METRO.speedTilesPerMinute);
  assert.equal(s.circular, true);
  // half way along the last hop: between the last station and the first
  const last = s.legs[2];
  const p = metroTrainPointAt(s, last.start + METRO.dwellMinutes + 25 / METRO.speedTilesPerMinute);
  assert.equal(p.state, 'running');
  assert.ok(Math.abs(p.r - 15) < 1e-9 && Math.abs(p.c - 20) < 1e-9, JSON.stringify(p));
  assert.equal(isMetroLineCircular({ circular: true, stationIds: ['a', 'b', 'c'] }), true);
  assert.equal(isMetroLineCircular({ circular: true, stationIds: ['a', 'b'] }), false);
  assert.equal(isMetroLineCircular({ circular: true, stationIds: ['a', 'b', 'c'], offMap: {} }), false);
});

test('a metro line keeps 環狀綫 and its closing tunnel in a save, not for a line off the map', () => {
  const { normalizeMetroState, isMetroLoopTunnelDug } = loadMetro();
  const stations = [{ id: 'a', row: 0, col: 0 }, { id: 'b', row: 0, col: 9 }, { id: 'c', row: 9, col: 9 }];
  const state = normalizeMetroState({
    stations,
    lines: [
      { id: 'loop', stationIds: ['a', 'b', 'c'], circular: true, loopTunnel: 'c>a' },
      { id: 'out', stationIds: ['a', 'b'], circular: true, offMap: { side: 'n', destination: 'x', row: 0, col: 9 } },
    ],
  });
  assert.equal(state.lines[0].circular, true);
  assert.equal(state.lines[0].loopTunnel, 'c>a');
  assert.equal(state.lines[1].circular, undefined);
  assert.equal(isMetroLoopTunnelDug(state.lines[0], stations[2], stations[0]), true);
  assert.equal(isMetroLoopTunnelDug(state.lines[0], stations[0], stations[2]), true, 'either way round');
  assert.equal(isMetroLoopTunnelDug(state.lines[0], stations[1], stations[0]), false);
});

test('an underground line made a 環狀綫 pays for its closing tunnel once; a line off the map or of two stations cannot be one', () => {
  const api = new Function(`
    var tx = { company: { cash: 100000 } };
    var spent = [];
    function getTransportExpansionState() { return tx; }
    function spendTransportConstruction(amount) { if (tx.company.cash < amount) return false; tx.company.cash -= amount; spent.push(amount); return true; }
    function metroIsSeaStub() { return false; }
    ${read('metro.js')}
    tx.metro = normalizeMetroState({
      unlocked: true,
      stations: [{ id: 'a', row: 0, col: 0 }, { id: 'b', row: 0, col: 30 }, { id: 'c', row: 40, col: 30 }, { id: 'd', row: 40, col: 0 }],
      lines: [{ id: 'l', stationIds: ['a', 'b', 'c'] }, { id: 'two', stationIds: ['a', 'b'] },
        { id: 'out', stationIds: ['a', 'd'], offMap: { side: 'w', destination: 'x', row: 40, col: 0 } }],
    });
    return { tx, spent, setMetroLineCircular, getMetroLineSchedule, metroTunnelBetween, metroIsSea: () => false };
  `)();
  const cost = api.metroTunnelBetween({ row: 40, col: 30 }, { row: 0, col: 0 }, () => false).cost;
  const on = api.setMetroLineCircular('l', true);
  assert.deepEqual(on, { ok: true, cost });
  assert.equal(api.tx.metro.lines[0].loopTunnel, 'c>a');
  assert.deepEqual(api.getMetroLineSchedule(api.tx.metro.lines[0]).legs.map((l) => [l.fromIndex, l.toIndex]), [[0, 1], [1, 2], [2, 0]]);
  assert.deepEqual(api.setMetroLineCircular('l', false), { ok: true, cost: 0 });
  assert.equal(api.getMetroLineSchedule(api.tx.metro.lines[0]).circular, false, 'out and back again');
  assert.deepEqual(api.setMetroLineCircular('l', true), { ok: true, cost: 0 }, 'the tunnel is still there');
  assert.deepEqual(api.spent, [cost]);
  assert.equal(api.setMetroLineCircular('two', true).code, 'stops');
  assert.equal(api.setMetroLineCircular('out', true).code, 'offMap');
  api.tx.company.cash = 0;
  api.tx.metro.lines[0].loopTunnel = undefined;
  delete api.tx.metro.lines[0].circular;
  assert.deepEqual(api.setMetroLineCircular('l', true), { ok: false, code: 'funds', cost });
  assert.equal(api.tx.metro.lines[0].circular, undefined);
});

const { railDragPath, addRailPathBits } = require('../metro-surface');
const surface = require('../metro-surface-lines');
const layRail = (bits, a, b) => addRailPathBits(bits, railDragPath(a, b));
function ringRail(closed = true) {
  let bits = layRail({}, { row: 5, col: 5 }, { row: 5, col: 25 });
  bits = layRail(bits, { row: 5, col: 25 }, { row: 25, col: 25 });
  bits = layRail(bits, { row: 25, col: 25 }, { row: 25, col: 5 });
  return closed ? layRail(bits, { row: 25, col: 5 }, { row: 5, col: 5 }) : bits;
}
const RING_STATIONS = [{ row: 5, col: 15, axis: 'we' }, { row: 15, col: 25, axis: 'ns' }, { row: 25, col: 15, axis: 'we' }];

test('a surface 環狀綫 runs round its track and closes on its first station; its trains run on over the join', () => {
  const g = surface.surfaceLineGeometry(RING_STATIONS, ringRail(), null, { circular: true });
  assert.equal(g.circular, true);
  assert.equal(g.stationAt.length, 3);
  assert.equal(g.stationAt[0], 0, 'no run on past an end: it has none');
  assert.deepEqual([g.verts[0].x, g.verts[0].y], [g.verts.at(-1).x, g.verts.at(-1).y]);
  const open = surface.surfaceLineGeometry(RING_STATIONS, ringRail());
  assert.ok(g.length > open.length, 'the whole loop, not out to the last station');
  // a train just past the join: its cars either side of it, a car's spacing apart, on the left of the way east
  const cars = surface.surfaceTrainCars(g, 0.5, 1);
  for (let i = 1; i < cars.length; i++) {
    const d = Math.hypot(cars[i].pos[0] - cars[i - 1].pos[0], cars[i].pos[1] - cars[i - 1].pos[1]);
    assert.ok(Math.abs(d - (surface.METRO_SURFACE.carTiles + surface.METRO_SURFACE.carGapTiles)) < 1e-6, `car ${i} ${d}`);
  }
  assert.ok(cars.every((c) => c.pos[1] < 5.5), 'on the north track');
  // the track it takes up over the join: tiles either side of the first station's
  const keys = [...surface.surfaceSegmentKeys(g, g.length - 1, g.length + 1, 1, ringRail())];
  assert.ok(keys.some((k) => k.startsWith('5:14|')) && keys.some((k) => k.startsWith('5:16|')), keys.join(' '));
  assert.equal(surface.surfaceWrap(g, g.length + 2), 2);
});

test('track that does not go round, or comes back in the way it went out: no 環狀綫', () => {
  assert.equal(surface.surfaceLineGeometry(RING_STATIONS, ringRail(false), null, { circular: true }), null);
  // a line out along a single track and back: the last station can reach the first only from the side
  // the train left by
  const line = layRail({}, { row: 5, col: 0 }, { row: 5, col: 30 });
  const stations = [{ row: 5, col: 5, axis: 'we' }, { row: 5, col: 15, axis: 'we' }, { row: 5, col: 25, axis: 'we' }];
  assert.ok(surface.surfaceLineGeometry(stations, line));
  assert.equal(surface.surfaceLineGeometry(stations, line, null, { circular: true }), null);
});

test('metro wiring: the timetable, the riders, the overlay, the 區外 and the line card know a 環狀綫', () => {
  const metro = read('metro.js');
  assert.match(metro, /opts\.circular \? \(|if \(opts\.circular\) order\.push\(\[n - 1, 0\]\)/);
  assert.match(metro, /schedule\.circular \? Math\.max\(1, n \/ 2\)/);
  assert.match(metro, /isMetroLineCircular\(line, stations\.length\) \? \[\.\.\.stations, stations\[0\]\]/);
  assert.match(metro, /draftLine\?\.circular\) return say\('metro\.line\.offMapCircular'/);
  assert.match(metro, /!l\.offMap && !l\.circular/);
  assert.match(read('metro-surface-lines.js'), /picks = surfaceTerminusPicks\(geom\)/);
  assert.equal(require('../metro-surface-lines').surfaceTerminusPicks({ circular: true }), null);
  assert.match(read('metro-exit-signs.js'), /l\.circular \? 'c' : ''/);
});
