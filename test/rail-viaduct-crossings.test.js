const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

// 高架 over the sea and over the other railway (Norton 2026-11-29: 地鐵橋應該可以跨海，跨輕鐵/電車
// 路軌；輕鐵橋都一樣，可以跨過地鐵路軌同跨海): the metro's and the light rail's track code on one map,
// as the game loads them.
const ROOT = path.join(__dirname, '..');
const GROUND = 0, ROAD = 1, WATER = 2;
const X = 1, Y = 2;

function makeWorld({ water = [], roads = [], hills = {}, shelter = [], nearPier = [], lightRailStations = [] } = {}) {
  const N = 30;
  const mapData = Array.from({ length: N }, () => Array(N).fill(GROUND));
  const set = (list, v) => list.forEach((k) => { const [r, c] = k.split(':').map(Number); mapData[r][c] = v; });
  set(water, WATER);
  set(roads, ROAD);
  const transport = {
    metro: { tracks: {}, trackElev: {}, stations: [] },
    lightRail: { tracks: {}, trackElev: {}, stations: [], lines: [], cars: [], approved: true, grantBalance: 0 },
  };
  const ctx = {
    console, Math, Object, Array, Number, String, Set, Map, JSON, Boolean,
    mapData, GROUND, ROAD, WATER, BEACH: 9, DIRT: 8,
    buildingData: {},
    activeScene: null,
    isInsideMap: (r, c) => r >= 0 && c >= 0 && r < N && c < N,
    getTileId: (r, c) => `${r}:${c}`,
    getTileHeight: (r, c) => hills[`${r}:${c}`] || 0,
    getTransportExpansionState: () => transport,
    getMetroState: () => transport.metro,
    isMetroUnlocked: () => true,
    isTransportExpansionActive: () => true,
    findTyphoonShelterAt: (r, c) => (shelter.includes(`${r}:${c}`) ? 'shelter-1' : null),
    isNearFerryPier: (r, c) => nearPier.includes(`${r}:${c}`),
    isLightRailStationTile: (r, c) => lightRailStations.includes(`${r}:${c}`),
    rotateDirection: (d) => d,
  };
  vm.createContext(ctx);
  ['metro-surface.js', 'light-rail.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  return { ctx, transport };
}

const rowTiles = (r, c0, c1) => { const out = []; for (let c = c0; c <= c1; c++) out.push(`${r}:${c}`); return out; };
const colTiles = (c, r0, r1) => { const out = []; for (let r = r0; r <= r1; r++) out.push(`${r}:${c}`); return out; };

test('the metro viaduct crosses the sea, as a 天橋 does: not a typhoon shelter, nor by a ferry pier', () => {
  const { ctx } = makeWorld({ water: rowTiles(10, 8, 14) });
  const plan = ctx.planMetroTrack({ row: 10, col: 2 }, { row: 10, col: 20 }, 'deck');
  assert.equal(plan.ok, true, plan.reason);
  assert.equal(plan.elev['10:11'], 'd', 'a deck over the water');
  assert.equal(ctx.canDeckMetroTrackAt(10, 11), true);
  assert.equal(ctx.canLayMetroTrackAt(10, 11), false, 'no ground track on the sea');
  // a typhoon shelter's water, a ferry pier's berths: no
  const shelter = makeWorld({ water: rowTiles(10, 8, 14), shelter: ['10:11'] });
  const sheltered = shelter.ctx.planMetroTrack({ row: 10, col: 2 }, { row: 10, col: 20 }, 'deck');
  assert.equal(sheltered.ok, false);
  assert.equal(sheltered.reason, 'deckGround');
  assert.equal(sheltered.bad, '10:11');
  const pier = makeWorld({ water: rowTiles(10, 8, 14), nearPier: ['10:9'] });
  assert.equal(pier.ctx.planMetroTrack({ row: 10, col: 2 }, { row: 10, col: 20 }, 'deck').ok, false);
});

test('the light rail viaduct crosses the sea too', () => {
  const { ctx, transport } = makeWorld({ water: colTiles(12, 8, 14) });
  const plan = ctx.planLightRailTrack({ row: 2, col: 12 }, { row: 20, col: 12 }, 'deck');
  assert.equal(plan.ok, true, plan.reason);
  assert.equal(plan.elev['11:12'], 'd2', 'two levels up over the water');
  transport.lightRail.tracks = plan.bits;
  transport.lightRail.trackElev = plan.elev;
  assert.equal(ctx.isRailViaductTile(11, 12), true, 'a ferry pier and a typhoon shelter keep clear of it');
  assert.equal(ctx.isRailViaductTile(11, 13), false);
});

test('the metro viaduct spans the light rail ground track - no pier there - but not its viaduct, ramp or station', () => {
  const { ctx, transport } = makeWorld();
  transport.lightRail.tracks = Object.fromEntries(colTiles(10, 0, 20).map((k) => [k, X]));
  const plan = ctx.planMetroTrack({ row: 5, col: 2 }, { row: 5, col: 20 }, 'deck');
  assert.equal(plan.ok, true, plan.reason);
  assert.equal(plan.elev['5:10'], 'd');
  assert.equal(ctx.metroDeckSpansTrack(5, 10), true, 'no pier on the light rail track');
  assert.equal(ctx.metroDeckSpansTrack(5, 9), false);
  // its viaduct and its ramps are as high as the deck; a station has canopies
  transport.lightRail.trackElev = { '5:10': 'd2' };
  assert.equal(ctx.canDeckMetroTrackAt(5, 10), false, 'over a light rail viaduct');
  transport.lightRail.trackElev = { '5:10': '2n' };
  assert.equal(ctx.canDeckMetroTrackAt(5, 10), false, 'over a light rail ramp');
  transport.lightRail.trackElev = {};
  const station = makeWorld({ lightRailStations: ['5:10'] });
  station.transport.lightRail.tracks = { ...transport.lightRail.tracks };
  assert.equal(station.ctx.canDeckMetroTrackAt(5, 10), false, 'over a light rail station');
});

test('a viaduct over the other railway is two levels over its ground at least', () => {
  // light rail track up on a level-2 hilltop: the metro deck three levels over the flat clears it by one
  const { ctx, transport } = makeWorld({ hills: { '5:10': 2 } });
  transport.lightRail.tracks = { '5:10': X };
  assert.equal(ctx.canDeckMetroTrackAt(5, 10, 3), false);
  assert.equal(ctx.canDeckMetroTrackAt(5, 10, 4), true);
  assert.equal(ctx.canDeckMetroTrackAt(5, 10), true, 'the level not known yet: the drag checks it');
  // metro ground track on a level-1 hill: the light rail's deck two levels up clears it by one
  const lr = makeWorld({ hills: { '5:10': 1 } });
  lr.transport.metro.tracks = { '5:10': X };
  assert.equal(lr.ctx.canDeckLightRailAt(5, 10, 2), false);
  assert.equal(lr.ctx.canDeckLightRailAt(5, 10, 3), true);
});

test('the light rail viaduct spans the metro ground track, not its viaduct, ramp, portal or station', () => {
  const { ctx, transport } = makeWorld();
  transport.metro.tracks = Object.fromEntries(rowTiles(10, 0, 20).map((k) => [k, Y]));
  const plan = ctx.planLightRailTrack({ row: 2, col: 8 }, { row: 20, col: 8 }, 'deck');
  assert.equal(plan.ok, true, plan.reason);
  assert.equal(plan.elev['10:8'], 'd2');
  assert.equal(ctx.lightRailDeckSpansTrack(10, 8), true, 'no pier on the metro track');
  for (const code of ['d', '3e', 'p2w', 'T2e']) {
    transport.metro.trackElev = { '10:8': code };
    assert.equal(ctx.canDeckLightRailAt(10, 8), false, code);
  }
  // over a metro tunnel the pier stands as before
  transport.metro.trackElev = { '10:8': 'u' };
  assert.equal(ctx.canDeckLightRailAt(10, 8), true);
});

test('ground track runs on under the other railway viaduct; a ramp or station there does not', () => {
  // the light rail under the metro's deck
  const { ctx, transport } = makeWorld();
  transport.metro.tracks = Object.fromEntries(rowTiles(10, 0, 20).map((k) => [k, Y]));
  transport.metro.trackElev = Object.fromEntries(rowTiles(10, 0, 20).map((k) => [k, 'd']));
  const under = ctx.planLightRailTrack({ row: 2, col: 8 }, { row: 20, col: 8 }, 'ground');
  assert.equal(under.ok, true, under.reason);
  assert.equal(under.bits['10:8'], X);
  assert.equal(under.elev['10:8'], undefined, 'on the ground');
  // a ramp rising into the metro deck: no
  const deckOverDeck = ctx.planLightRailTrack({ row: 8, col: 8 }, { row: 14, col: 8 }, 'deck');
  assert.equal(deckOverDeck.ok, false, 'a viaduct over the other viaduct: no');
  assert.equal(deckOverDeck.reason, 'deckGround');
  assert.equal(deckOverDeck.bad, '10:8');
  transport.lightRail.tracks = { '13:8': X, '12:8': X };
  const up = ctx.planLightRailTrack({ row: 12, col: 8 }, { row: 2, col: 8 }, 'deck');
  assert.equal(up.ok, false);
  assert.equal(up.reason, 'rampGround');
  // the metro under the light rail's deck
  const m = makeWorld();
  m.transport.lightRail.tracks = Object.fromEntries(rowTiles(10, 0, 20).map((k) => [k, Y]));
  m.transport.lightRail.trackElev = Object.fromEntries(rowTiles(10, 0, 20).map((k) => [k, 'd2']));
  const metro = m.ctx.planMetroTrack({ row: 2, col: 8 }, { row: 20, col: 8 }, 'ground');
  assert.equal(metro.ok, true, metro.reason);
  assert.equal(m.ctx.canLayMetroTrackAt(10, 8), false, 'a station or a ramp asks the plain rule: not under it');
  assert.equal(m.ctx.canLayMetroTrackAt(10, 8, { underLightRailDeck: true }), true);
});

test('track along a road under a viaduct keeps its pier; a level crossing under one does not', () => {
  const { ctx, transport } = makeWorld({ roads: rowTiles(5, 0, 20) });
  transport.lightRail.tracks = { '5:10': Y };
  assert.equal(ctx.metroDeckSpansTrack(5, 10), false, 'street track along the road: the pier in its middle');
  ctx.isLightRailCrossingTile = (r, c) => r === 5 && c === 10;
  assert.equal(ctx.metroDeckSpansTrack(5, 10), true, 'the rails across the road: spanned');
});

test('both viaducts cross a road with tram track on it, the deck spanning the road', () => {
  const { ctx } = makeWorld({ roads: colTiles(10, 0, 20) });
  ctx.isTramTrackTile = (r, c) => c === 10;
  const metro = ctx.planMetroTrack({ row: 5, col: 2 }, { row: 5, col: 20 }, 'deck');
  assert.equal(metro.ok, true, metro.reason);
  assert.equal(metro.elev['5:10'], 'd');
  assert.ok(!metro.clearTiles.includes('5:10'), 'the road and its tram track stay');
  const lightRail = ctx.planLightRailTrack({ row: 8, col: 2 }, { row: 8, col: 20 }, 'deck');
  assert.equal(lightRail.ok, true, lightRail.reason);
  assert.equal(lightRail.elev['8:10'], 'd2');
});
