// 電車、輕鐵出區 (street-rail-off-map.js; Norton 2026-12-13: 輕鐵電車都可以出區): an edge tile whose
// track leaves the map is an exit; a line carried on through it ends at a stop out there, on track
// imagined straight on from the edge, and its cars run out, call, turn and come back.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const surfaceLines = require('../metro-surface-lines.js');
const off = require('../street-rail-off-map.js');
// (the sandbox's arrays are another realm's: compared as plain data)
const same = (a, b, message) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, message);

test('exits: track off each edge, a reservation\'s two halves one exit; a saved end kept tidy', () => {
  // a single track off the top at 0:5; two side by side off the bottom at 9:3 and 9:4 (one track:
  // the reservation's halves), a corner off the left at 4:0
  const tracks = { '0:5': 1, '1:5': 1, '9:3': 1, '9:4': 1, '4:0': 4, '5:9': 2 };
  const pairs = { '9:3': { row: 9, col: 4 } };
  global.listSurfaceTrackExits = surfaceLines.listSurfaceTrackExits;
  const exits = off.listStreetRailExits(tracks, 10, 10, (r, c) => pairs[`${r}:${c}`] || null);
  delete global.listSurfaceTrackExits;
  const by = Object.fromEntries(exits.map((e) => [`${e.row}:${e.col}:${e.side}`, e.tiles.length]));
  assert.deepEqual(by, { '0:5:n': 1, '4:0:w': 1, '5:9:e': 1, '9:3:s': 2 });

  const saved = off.normalizeStreetRailOffMap({ side: 's', row: 9, col: 3, destination: 'tsuen-wan', tiles: exits.find((e) => e.side === 's').tiles,
    waitingByLine: { l1: 40 } });
  assert.deepEqual(saved, { side: 's', destination: 'tsuen-wan', row: 9, col: 3, tiles: [{ row: 9, col: 3 }, { row: 9, col: 4 }], waitingByLine: {} });
  assert.equal(off.normalizeStreetRailOffMap({ side: 'x', row: 1, col: 1, destination: 'a' }), null);
  assert.equal(off.normalizeStreetRailOffMap({ side: 'n', row: -1, col: 1, destination: 'a' }), null);
  assert.equal(off.normalizeStreetRailOffMap({ side: 'n', row: 0, col: 1 }), null, 'no district');
});

test('the leg out there: straight on from each of the exit\'s tiles, its tiles asked as the edge tile; a viaduct stays one', () => {
  global.railDeckLevel = (code) => (/^d(\d)$/.test(code) ? Number(code[1]) : null);
  const ext = off.streetRailOffMapTracks({ '0:5': 1, '0:6': 1 }, { side: 'n', row: 0, col: 5, tiles: [{ row: 0, col: 5 }, { row: 0, col: 6 }] }, 12,
    { '0:5': 'd2', '0:6': '3n' });
  delete global.railDeckLevel;
  assert.equal(ext.bits['-12:5'], 1);
  assert.equal(ext.bits['-14:6'], 1, 'and a little past the far stop');
  assert.equal(ext.bits['-15:6'], undefined);
  assert.deepEqual(ext.clamp.get('-7:6'), [0, 6]);
  assert.equal(ext.trackElev['-3:5'], 'd2', 'a viaduct goes on as a viaduct');
  assert.equal(ext.trackElev['-3:6'], undefined, 'a ramp does not');
  assert.deepEqual(off.streetRailFarTile({ side: 'e', row: 4, col: 9 }, 20), { row: 4, col: 29, axis: 'ew' });
  const isRoad = off.streetRailClamped(ext.clamp, (r, c) => r === 0 && c === 5);
  assert.equal(isRoad(-9, 5), true);
  assert.equal(isRoad(-9, 4), false, 'only the leg\'s own tiles are the edge tile\'s');
  const route = off.markStreetRailRouteOffMap({ pts: [[5.5, 2], [5.5, 0.5], [5.5, -0.5]], traffic: [true, true, true] }, 10, 10);
  assert.deepEqual(route.traffic, [true, true, false], 'no traffic out past the edge');
});

// ── The tram, as it runs in the game ─────────────────────────────────────────────────────────────

function tramWorld() {
  const company = { cash: 100000, cashFraction: 0 };
  const transport = { company, tram: null };
  const toasts = [];
  const N = 20;
  const ROAD = 7;
  const mapData = Array.from({ length: N }, () => Array(N).fill(0));
  // two roads up to the top edge: column 5 (rows 0-14) and column 12 (rows 0-8)
  for (let r = 0; r <= 14; r++) mapData[r][5] = ROAD;
  for (let r = 0; r <= 8; r++) mapData[r][12] = ROAD;
  const destinations = { n: [{ id: 'north', km: 5 }, { id: 'far', km: 12 }], s: [{ id: 'generic', km: 0 }], e: [{ id: 'generic', km: 0 }], w: [{ id: 'generic', km: 0 }] };
  const context = vm.createContext({
    Math, JSON, Number, String, Boolean, Set, Map, WeakMap, Object, Array, Infinity, NaN, console, isFinite,
    MAP_WIDTH: N, MAP_HEIGHT: N, ROAD, mapData,
    isInsideMap: (r, c) => r >= 0 && c >= 0 && r < N && c < N,
    getTransportExpansionState: () => transport,
    isTransportExpansionActive: () => true,
    spendTransportConstruction: (n) => { if (company.cash < n) return false; company.cash -= n; return true; },
    getRoadCarriagewayBand: () => null,
    getRegionDestinations: () => destinations,
    getRegionDestination: (side, id) => destinations[side].find((d) => d.id === id) || null,
    getRegionTransitLegTiles: (km) => Math.max(12, Math.min(60, Math.round(km * 4))),
    getRegionDestinationName: (id) => ({ north: '上水', far: '羅湖', generic: '鄰區' })[id] || id,
    getRegionTransitRiderShares: () => ({ out: 0.25, in: 0.15 }),
    // (each stop 10 riders an hour, a far end 50)
    getTransportStopRidersForHour: (point) => (point.fixedUnits ? 50 : 10),
    getTransportStopCatchmentUnits: () => ({ originUnits: 100, destinationUnits: 100 }),
    getTyphoonShelterFleetClock: () => 8 * 60,
    showToast: (text, kind) => toasts.push([text, kind]),
    listSurfaceTrackExits: surfaceLines.listSurfaceTrackExits,
    surfaceEdgeFade: surfaceLines.surfaceEdgeFade,
    TRANSPORT_STOP_POOL_RESET_HOUR: 4,
  });
  for (const file of ['street-rail-off-map.js', 'tram.js', 'tram-lines.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
  }
  transport.tram = context.normalizeTramState(null);
  const state = transport.tram;
  const lay = (a, b) => {
    const plan = context.planTramTrack(a, b, state.tracks, (r, c) => mapData[r]?.[c] === ROAD);
    plan.removes.forEach(({ row, col, bit }) => { const k = `${row}:${col}`; state.tracks[k] &= ~bit; if (!state.tracks[k]) delete state.tracks[k]; });
    plan.adds.forEach(({ row, col, bit }) => { const k = `${row}:${col}`; state.tracks[k] = (state.tracks[k] || 0) | bit; });
  };
  lay({ row: 14, col: 5 }, { row: 0, col: 5 });
  lay({ row: 8, col: 12 }, { row: 0, col: 12 });
  const stopAt = (id, row, col) => { const s = { id, row, col, axis: 'ns', band: false, name: id, waitingByLine: {} }; state.stops.push(s); return s; };
  stopAt('s0', 12, 5); stopAt('s1', 9, 5); stopAt('s2', 5, 5); stopAt('s3', 5, 12);
  return { context, state, company, toasts, lay, mapData, ROAD };
}

test('a tram line carried on off the map: the far stop out there, its trams out, calling, turning and back', () => {
  const { context, state, company, toasts } = tramWorld();
  const exits = context.getStreetRailExits('tram');
  same(exits.map((e) => `${e.row}:${e.col}:${e.side}`).sort(), ['0:12:n', '0:5:n']);
  const exit = exits.find((e) => e.col === 5);

  // nothing reaches it yet
  assert.equal(context.getStreetRailExitPlan('tram', exit).kind, 'none');
  // a line s1 - s2 drawn: while it is drawn, a click on the exit's icon carries it on off the map
  context.handleTramLineClick(null, 9, 5);
  context.handleTramLineClick(null, 5, 5);
  const line = state.lines[0];
  assert.equal(context.getStreetRailExitPlan('tram', exit).kind, 'draft');
  const cash = company.cash;
  assert.equal(context.connectStreetRailLineAtExit('tram', exit), true, JSON.stringify(toasts.at(-1)));
  same({ side: line.offMap.side, row: line.offMap.row, col: line.offMap.col, destination: line.offMap.destination },
    { side: 'n', row: 0, col: 5, destination: 'north' });
  assert.equal(cash - company.cash, 20 * vm.runInContext('TRAM_TRACK_COST', context), 'the leg (5 km: 20 tiles) at the tram track\'s cost');
  assert.match(toasts.at(-1)[0], /開出區外：往上水（區外）/);
  assert.equal(context.getStreetRailExitPlan('tram', exit).kind, 'open');

  // its way: out past the edge to the far stop, 20 tiles out, and back - no traffic out there
  const plan = context.getTramLineRoute(line, state);
  assert.equal(plan.offMap, true);
  same(plan.stops.map((s) => s.name), ['s1', 's2', '往上水（區外）']);
  const far = plan.route.calls.find((c) => c.stop === 2);
  const at = context.tramRoutePointAt(plan.route, far.at);
  assert.ok(Math.abs(at.pos[1] - -19.5) < 0.05, `the far stop 20 tiles out: ${at.pos}`);
  assert.ok(plan.route.offMapAt.some(Boolean));
  assert.equal(plan.route.traffic.filter((v, i) => plan.route.offMapAt[i] && v).length, 0);
  assert.equal(context.getStreetRailEdgeFade([5.4, 0.2]) < 0.3, true, 'faded at the edge');
  assert.equal(context.getStreetRailEdgeFade([5.4, 6]), 1);

  // a day's running: riders off and on out there, counted; the month's books keep them
  const tram = state.trams[0];
  for (let h = 1; h <= 3; h++) context.accrueTramStopsForHour(state, h);
  assert.equal(line.offMap.waitingByLine[line.id], 150, 'riders waiting out there');
  let calledOut = false;
  for (let i = 0; i < 4000 && !calledOut; i++) {
    context.advanceTramFleet(null, 16, 0.2);
    calledOut = (line.monthToDateOffMapPassengers || 0) > 0;
  }
  assert.ok(calledOut, `the tram called out there: ${JSON.stringify({ dist: tram.dist, call: tram.callIndex })}`);
  const out = context.settleTramMonth({ year: 1, month: 1 });
  assert.ok(line.history.at(-1).offMapPassengers > 0);
  assert.equal(line.monthToDateOffMapPassengers, 0);
  assert.ok(out.passengers > 0);
  const summary = context.getTramOffMapSummary();
  assert.equal(summary.lines, 1);
  assert.ok(summary.capacity > 0 && summary.byDestination.north > 0, JSON.stringify(summary));

  // carried on at its other end: the first stop, stops added at the front
  context.handleTramLineClick(null, 9, 5);
  assert.equal(context.getStreetRailMode('tram').getDraft().prepend, true);
  context.handleTramLineClick(null, 12, 5);
  same(line.stopIds, ['s0', 's1', 's2']);
  context.handleTramLineClick(null, 12, 5);   // done
  assert.equal(context.getTramLineRoute(line, state).stops.at(-1).offMap, true);

  // its district picked again: a longer leg
  assert.equal(context.setStreetRailLineOffMapDestination('tram', line.id, 'far'), true);
  const longer = context.getTramLineRoute(line, state);
  assert.ok(longer.route.length > plan.route.length + 40, 'twelve km: a 48-tile leg each way');

  // saved and loaded
  const loaded = context.normalizeTramState(JSON.parse(JSON.stringify(state)));
  assert.equal(loaded.lines[0].offMap.destination, 'far');
  same(loaded.lines[0].offMap.waitingByLine, {});
});

test('a tram line out from a single stop, and one whose way out is cut runs within the map', () => {
  const { context, state } = tramWorld();
  // a stop picked, then the exit's icon: a line of one stop on the map and its far end
  context.handleTramLineClick(null, 5, 12);
  const exit = context.getStreetRailExits('tram').find((e) => e.col === 12);
  assert.equal(context.getStreetRailExitPlan('tram', exit).kind, 'draft');
  assert.equal(context.connectStreetRailLineAtExit('tram', exit), true);
  const single = state.lines[0];
  same(single.stopIds, ['s3']);
  assert.equal(state.trams.filter((v) => v.lineId === single.id).length, 1, 'its first tram bought');
  assert.equal(context.getTramLineRoute(single, state).offMap, true);
  // kept when saved, with its one stop
  assert.equal(context.normalizeTramState(JSON.parse(JSON.stringify(state))).lines.length, 1);

  // a finished line nearest along the track: carried on through the other exit
  context.handleTramLineClick(null, 9, 5);
  context.handleTramLineClick(null, 5, 5);
  context.handleTramLineClick(null, 5, 5);   // done
  const other = state.lines[1];
  const exit5 = context.getStreetRailExits('tram').find((e) => e.col === 5);
  const plan = context.getStreetRailExitPlan('tram', exit5);
  assert.equal(plan.kind, 'line');
  assert.equal(plan.line, other);
  assert.equal(context.connectStreetRailLineAtExit('tram', exit5), true);
  assert.equal(other.offMap.col, 5);

  // the track at the edge taken up: within the map, as a line with no end out there
  delete state.tracks['0:5'];
  context.onTramTracksChanged?.(null);
  state.tracks = { ...state.tracks };
  const cut = context.getTramLineRoute(other, state);
  assert.equal(cut.offMap, false);
  same(cut.stops.map((s) => s.id), ['s1', 's2']);
  assert.equal(context.getTramLineRoute(single, state).offMap, true, 'the other line still goes out');
});

test('延長 then an exit\'s icon: out by the nearer end, and a line off the map one way moved to another', () => {
  const { context, state, lay, mapData, ROAD } = tramWorld();
  // column 5's road and track on to the south edge too
  for (let r = 15; r < 20; r++) mapData[r][5] = ROAD;
  lay({ row: 14, col: 5 }, { row: 19, col: 5 });
  state.tracks = { ...state.tracks };
  const exits = context.getStreetRailExits('tram');
  const north = exits.find((e) => e.col === 5 && e.side === 'n'), south = exits.find((e) => e.side === 's');
  assert.ok(north && south, JSON.stringify(exits));
  // a line drawn s2 (row 5) to s1 (row 9), then 延長 from its last stop: the north exit is nearer its
  // first - turned round, not run back through itself
  context.handleTramLineClick(null, 5, 5); context.handleTramLineClick(null, 9, 5); context.handleTramLineClick(null, 9, 5);
  const line = state.lines[0];
  vm.runInContext(`tramLineDraft = { lineId: '${line.id}' }`, context);
  const plan = context.getStreetRailExitPlan('tram', north);
  same([plan.kind, plan.reverse], ['draft', true]);
  assert.equal(context.connectStreetRailLineAtExit('tram', north), true);
  same(line.stopIds, ['s1', 's2']);
  assert.equal(line.offMap.side, 'n');
  // 延長 on it (from its first stop), then the south exit's icon: its far end moved there
  context.handleTramLineClick(null, 9, 5);
  assert.equal(context.getStreetRailMode('tram').getDraft().prepend, true);
  const move = context.getStreetRailExitPlan('tram', south);
  same([move.kind, move.reverse], ['move', true]);
  assert.equal(context.connectStreetRailLineAtExit('tram', south), true);
  same([line.stopIds, line.offMap.side], [['s2', 's1'], 's']);
  assert.equal(context.getTramLineRoute(line, state).offMap, true);
  assert.equal(context.getStreetRailExitPlan('tram', north).kind, 'move', 'and back again, nothing being drawn');
});

// ── The light rail's way (its route finder on its own geometry) ─────────────────────────────────────

test('light rail: the leg out there on the ground, along a road, and on a viaduct', () => {
  global.rotateDirection = (d, steps) => { const o = ['n', 'e', 's', 'w']; return o[(o.indexOf(d) + ((steps % 4) + 4)) % 4]; };
  Object.assign(global, require('../metro-surface.js'), require('../tram.js'));
  Object.assign(global, require('../tram-lines.js'));
  const lr = require('../light-rail.js');
  const roads = new Set(); for (let r = 0; r <= 10; r++) roads.add(`${r}:4`);
  const env = (clamp = new Map()) => ({
    isRoad: off.streetRailClamped(clamp, (r, c) => roads.has(`${r}:${c}`)),
    bandAt: () => null,
  });
  const run = (state, offMap, stations, check) => {
    const ext = off.streetRailOffMapTracks(state.tracks, offMap, 12, state.trackElev);
    const geo = lr.buildLightRailGeometry({ ...state, tracks: ext.bits, trackElev: ext.trackElev }, env(ext.clamp));
    const far = off.streetRailFarTile(offMap, 12);
    const route = buildTramLineRoute(geo, [...stations, { row: far.row, col: far.col, axis: far.axis, band: false }], { turnBack: 'reverse' });
    assert.ok(!route.code, `route: ${route.code}`);
    check(route);
  };
  // on its own track, north off the map at column 8
  const ground = { tracks: {}, trackElev: {}, stations: [] };
  for (let r = 0; r <= 10; r++) ground.tracks[`${r}:8`] = 1;
  run(ground, { side: 'n', row: 0, col: 8 }, [{ row: 6, col: 8, axis: 'ns', band: false }], (route) => {
    const top = Math.min(...route.pts.map(([, y]) => y));
    assert.ok(top < -11.4 && top > -12.6, `out to the far stop: ${top}`);
    assert.equal(route.folds.length, 2, 'reversing at both ends, out there too');
  });
  // street track along the road, north off the map at column 4
  const street = { tracks: {}, trackElev: {}, stations: [] };
  for (let r = 0; r <= 10; r++) street.tracks[`${r}:4`] = 1;
  run(street, { side: 'n', row: 0, col: 4 }, [{ row: 6, col: 4, axis: 'ns', band: false }], (route) => {
    // keep left in its lane, out there as on the road
    const outThere = route.pts.filter(([, y]) => y < -3 && y > -9);
    assert.ok(outThere.every(([x]) => Math.abs(Math.abs(x - 4.5) - 0.12) < 0.02), 'in the road\'s lanes, out there too');
  });
  // a viaduct east off the map along row 3
  const deck = { tracks: {}, trackElev: {}, stations: [] };
  for (let c = 0; c <= 19; c++) deck.tracks[`3:${c}`] = 2;
  for (let c = 12; c <= 19; c++) deck.trackElev[`3:${c}`] = 'd2';
  run(deck, { side: 'e', row: 3, col: 19 }, [{ row: 3, col: 6, axis: 'ew', band: false }], (route) => {
    assert.ok(Math.max(...route.pts.map(([x]) => x)) > 31, 'twelve tiles past the edge');
  });
});

test('the exits\' icons: the tram\'s and the light rail\'s each their own picture', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<script src="street-rail-off-map\.js"><\/script>\s*<script src="tram\.js">/, 'loaded before the tram and the light rail');
  assert.match(html, /\.metro-exit-sign\[data-mode="tram"\]/);
  assert.match(html, /\.metro-exit-sign\[data-mode="lightRail"\]/);
  const signs = require('../metro-exit-signs.js');
  assert.deepEqual(Object.keys(signs.METRO_EXIT_SIGN_ICONS), ['metro', 'tram', 'lightRail']);
  assert.equal(new Set(Object.values(signs.METRO_EXIT_SIGN_ICONS)).size, 3);
});
