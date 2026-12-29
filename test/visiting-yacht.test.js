const assert = require('node:assert/strict');
const test = require('node:test');
const { planSeaPassage, canSailBetweenTiles } = require('../sea-passage.js');
const yacht = require('../visiting-yacht.js');
const { VISITING_YACHT: Y, findVisitingYachtAnchorages, findVisitingYachtBerth, createVisitingYachtVisit, visitingYachtState, visitingYachtPoint, normalizeVisitingYacht } = yacht;

// land along the north, 12 tiles deep; open sea south of it
const SIZE = { width: 60, height: 60 };
const isSea = (r, c) => r >= 12 && c >= 0 && r < SIZE.height && c < SIZE.width;
const DAY = 1440;

test('her anchorage is out in open water, clear of the shore, the other ships and the map edge', () => {
  const lanes = new Set(Array.from({ length: 60 }, (_, c) => `20:${c}`));
  const places = findVisitingYachtAnchorages(isSea, lanes, SIZE);
  assert.ok(places.length > Y.minAnchorages);
  places.forEach(([r, c]) => {
    assert.ok(r - 11 >= Y.roomTiles && Math.abs(r - 20) > Y.laneTiles, `${r}:${c}`);
    assert.ok(Math.min(r, c, 59 - r, 59 - c) >= Y.edgeTiles);
  });
  const strait = (r, c) => isSea(r, c) && r < 20;
  assert.deepEqual(findVisitingYachtAnchorages(strait, new Set(), SIZE), [], 'a strait eight tiles wide is too small for her');
});

test('a visit: in from the edge, at anchor overnight with no jump, and off again', () => {
  const way = planSeaPassage({ start: [25, 30], isSea, ...SIZE });
  const start = 5 * DAY + 14 * 60;
  const visit = createVisitingYachtVisit(way, { ...SIZE, start, seed: 3 });
  assert.ok([1, 2].includes(Math.floor(visit.leaveAt / DAY) - 5), 'one night or two');
  assert.equal(visitingYachtState(visit, start).distance, 0);
  assert.equal(visitingYachtState(visit, 6 * DAY).mode, 'anchored');
  let last = null; const modes = [];
  for (let env = start; env < visit.leaveAt + 2 * DAY; env += 1) {
    const st = visitingYachtState(visit, env);
    if (modes[modes.length - 1] !== st.mode) modes.push(st.mode);
    if (st.mode === 'gone') break;
    const p = visitingYachtPoint(visit, st);
    if (last) assert.ok(Math.hypot(p.r - last.r, p.c - last.c) <= Y.speedTilesPerMinute + 1e-6, `at ${env}`);
    last = p;
  }
  assert.deepEqual(modes, ['in', 'anchored', 'out', 'gone']);
  // 三號風球 while she is still coming in: she turns where she is
  const turned = { ...visit, leaveAt: start + 20 };
  const a = visitingYachtPoint(turned, visitingYachtState(turned, start + 19.9));
  const b = visitingYachtPoint(turned, visitingYachtState(turned, start + 20.1));
  assert.ok(Math.hypot(a.r - b.r, a.c - b.c) < 0.1);
  assert.equal(visitingYachtState(turned, start + 45).mode, 'gone');
  assert.deepEqual(normalizeVisitingYacht(JSON.parse(JSON.stringify({ visit }))), { visit }, 'saved');
  assert.equal(normalizeVisitingYacht({ visit: { start: 1 } }), null);
});

test('in a shelter she takes two big berths end to end, the emptiest there are', () => {
  const slot = (r, c, axis = 'e') => ({ key: `${r}:${c}`, size: 2, axis, tiles: axis === 'e' ? [`${r}:${c}`, `${r}:${c + 1}`] : [`${r}:${c}`, `${r + 1}:${c}`], access: [`${r + 1}:${c}`] });
  const slots = [slot(4, 2), slot(4, 4), slot(7, 2), slot(7, 4), slot(9, 10, 's')];
  const berth = findVisitingYachtBerth(slots, new Set(['4:2']));
  assert.deepEqual(berth.slots, ['7:2', '7:4']);
  assert.deepEqual(berth.centre, [7, 3.5]);
  assert.equal(findVisitingYachtBerth([slot(4, 2), slot(4, 5)]), null, 'a gap between them');
});

test('under a high bridge a ship goes straight across, between the towers', () => {
  // a 懸索橋 along row 30, its towers at columns 20 and 40
  const span = (r, c) => (r === 30 ? { axis: 'row', tower: c === 20 || c === 40 } : null);
  assert.ok(canSailBetweenTiles(span, 29, 25, 30, 25) && canSailBetweenTiles(span, 30, 25, 31, 25));
  assert.ok(!canSailBetweenTiles(span, 30, 25, 30, 26), 'never along under the deck');
  assert.ok(!canSailBetweenTiles(span, 29, 20, 30, 20), 'nor into a tower');
  // the inner sea is closed but for the bridge
  const bay = (r, c) => isSea(r, c) && (r > 30 || (r < 30 && c > 5 && c < 54) || (r === 30 && c > 15 && c < 45));
  const way = planSeaPassage({ start: [20, 20], isSea: bay, span, ...SIZE });
  const under = way.filter(([r, c]) => span(r, c));
  assert.equal(under.length, 1);
  assert.ok(![20, 40].includes(under[0][1]));
});

test('the tanker: at her true size she anchors only out at sea, with more room than the yacht, and is saved as herself', () => {
  const { VISITING_TANKER: T, visitingShipOf } = yacht;
  const { TYPHOON_SHELTER_REAL_SIZES, TYPHOON_SHELTER_TILE_M } = require('../typhoon-shelter-assets.js');
  const half = TYPHOON_SHELTER_REAL_SIZES[T.objectId].lengthM / TYPHOON_SHELTER_TILE_M / 2;
  assert.ok(half > 4 && half < 4.5, 'eight and a half tiles long');
  assert.ok(T.roomTiles > half + 2 && T.laneTiles > half && T.edgeTiles > half && T.offMapTiles > half && T.wayRoomTiles > half);
  const places = findVisitingYachtAnchorages(isSea, new Set(), { ...SIZE, ship: T });
  assert.ok(places.length >= T.minAnchorages);
  places.forEach(([r]) => assert.ok(r - 11 >= T.roomTiles));
  const way = planSeaPassage({ start: places[0], isSea, ...SIZE, roomTiles: T.wayRoomTiles });
  const visit = createVisitingYachtVisit(way, { ...SIZE, start: 5 * DAY + 14 * 60, seed: 3, place: { ship: 'tanker' } });
  const [r, c] = visit.route[0];
  assert.equal(Math.max(-r, -c, r - 59, c - 59), T.offMapTiles, 'she comes from right off the map');
  assert.deepEqual(normalizeVisitingYacht(JSON.parse(JSON.stringify({ visit }))), { visit });
  assert.equal(visitingShipOf(visit), T);
  assert.equal(visitingShipOf({ ...visit, ship: undefined }), Y);
});

test('a city with no shelter: she is drawn only once her size and night pictures have been read', () => {
  const drawn = []; let loads = 0; const parts = {};
  Object.assign(globalThis, {
    city: { typhoonShelters: { superyacht: { visit: { start: 0, leaveAt: 9 * DAY, route: [[0, 5], [30, 5]] } } } },
    getTyphoonShelterFleetClock: () => DAY, getTyphoonShelterPlacement: () => ({ parts }), loadTyphoonShelterPlacement: () => { loads += 1; },
    drawTyphoonShelterBoat: (_s, _id, objectId) => drawn.push(objectId),
  });
  try {
    yacht.updateVisitingYacht({});
    assert.deepEqual([loads, drawn], [1, []]);
    parts.superYacht1_a = {};
    yacht.updateVisitingYacht({});
    assert.deepEqual([loads, drawn], [1, ['superYacht1']]);
  } finally {
    ['city', 'getTyphoonShelterFleetClock', 'getTyphoonShelterPlacement', 'loadTyphoonShelterPlacement', 'drawTyphoonShelterBoat'].forEach((k) => { delete globalThis[k]; });
  }
});
