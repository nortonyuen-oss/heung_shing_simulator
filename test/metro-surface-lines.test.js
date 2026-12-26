const assert = require('node:assert/strict');
const { test } = require('node:test');
const { railDragPath, addRailPathBits } = require('../metro-surface');
const {
  METRO_SURFACE, surfaceStationTiles, whyNotSurfaceStationAt, findSurfacePath, surfaceLineGeometry,
  surfaceTrainCars, surfaceCarView, listSurfaceTrackExits, surfaceOffMapStopTile, findSurfacePathOffMap, clipSurfaceVertsToMap,
  surfaceOffMapBits,
} = require('../metro-surface-lines');

const lay = (bits, a, b) => addRailPathBits(bits, railDragPath(a, b));
// east along row 5, a 45-degree corner, south down column 20
const bits = lay(lay({}, { row: 5, col: 0 }, { row: 5, col: 20 }), { row: 5, col: 20 }, { row: 15, col: 20 });
const A = { row: 5, col: 4, axis: 'we' }, B = { row: 5, col: 14, axis: 'we' }, C = { row: 12, col: 20, axis: 'ns' };

test('a surface station stands on five straight tiles of one line', () => {
  assert.deepEqual(surfaceStationTiles(A), [[5, 2], [5, 3], [5, 4], [5, 5], [5, 6]]);
  assert.deepEqual(whyNotSurfaceStationAt(5, 4, bits), { axis: 'we' });
  assert.equal(whyNotSurfaceStationAt(5, 19, bits).code, 'notStraight', 'the corner is two tiles on');
  assert.equal(whyNotSurfaceStationAt(9, 9, bits).code, 'notStraight', 'no track');
  assert.equal(whyNotSurfaceStationAt(5, 4, bits, (r, c) => r === 5 && c === 6).code, 'notStraight', 'another station');
});

test('the way between two stations follows the track, round the corner', () => {
  const p = findSurfacePath(bits, B, C);
  assert.deepEqual([p[0].row, p[0].col, p[0].exit], [5, 14, 'e']);
  const corner = p.find((s) => s.row === 5 && s.col === 20);
  assert.deepEqual([corner.entry, corner.exit], ['w', 's']);
  assert.deepEqual([p.at(-1).row, p.at(-1).col], [12, 20]);
  assert.equal(findSurfacePath(bits, A, { row: 30, col: 30, axis: 'ns' }), null);
});

test('a line runs on past its end stations; trains keep left and the cab leads', () => {
  const g = surfaceLineGeometry([A, B, C], bits);
  assert.equal(g.stationAt[0], METRO_SURFACE.endRunTiles);
  assert.equal(g.stationAt[1] - g.stationAt[0], 10);
  // at the middle station going east: on the north track (left of east, the row a little less)
  const cars = surfaceTrainCars(g, g.stationAt[1], 1);
  assert.ok(cars.every((c) => Math.abs(c.pos[1] - (5.5 - METRO_SURFACE.trackOffsetTiles)) < 1e-9));
  assert.ok(cars[0].pos[0] > cars.at(-1).pos[0], 'the lead car is ahead, east');
  assert.deepEqual(cars.map((c) => c.role), ['lead', ...Array(METRO_SURFACE.cars - 2).fill('mid'), 'trail']);
  assert.equal(surfaceCarView(cars[0].heading[0], cars[0].heading[1], 'lead'), 'fall_cabNear', 'east is down-right: its cab near');
  // going back west: on the south track
  const back = surfaceTrainCars(g, g.stationAt[1], -1);
  assert.ok(back.every((c) => Math.abs(c.pos[1] - (5.5 + METRO_SURFACE.trackOffsetTiles)) < 1e-9));
  assert.equal(surfaceCarView(back[0].heading[0], back[0].heading[1], 'lead'), 'fall_cabFar', 'west is up-left: the cab far');
});

test('a car on a diagonal shows the side or end-on view; the map turned turns it', () => {
  assert.equal(surfaceCarView(1, -1, 'mid'), 'horiz_mid');
  assert.equal(surfaceCarView(1, 1, 'mid'), 'vert_mid');
  assert.equal(surfaceCarView(1, 0, 'mid', 1), 'rise_mid', 'east, the map turned once, runs down-left on screen');
});

test('at a terminus a train comes straight in on the left-hand track and crosses over only going out', () => {
  // 入站唔轉軌 (Norton, 2026-12-25)
  const { surfaceTrackSide, surfaceTerminusPicks } = require('../metro-surface-lines');
  const g = surfaceLineGeometry([A, B], lay({}, { row: 5, col: 0 }, { row: 5, col: 20 }));
  const picks = surfaceTerminusPicks(g);
  assert.deepEqual(picks, { first: -1, last: 1 });
  const end = g.stationAt.at(-1), half = METRO_SURFACE.platformTiles / 2, cross = METRO_SURFACE.crossoverTiles;
  // coming in to the far terminus, east: on the left-hand track all the way, no crossing
  [end - half - cross - 1, end - half - cross / 2, end - half - 0.1, end].forEach((x) => {
    assert.equal(surfaceTrackSide(g, x, 1, picks), 1, `coming in at ${x}`);
  });
  // going out, west: from the platform it came in by, over the crossover, then left of the way back
  assert.equal(surfaceTrackSide(g, end, -1, picks), 1, 'at the platform: the track it came in by');
  const mid = surfaceTrackSide(g, end - half - cross / 2, -1, picks);
  assert.ok(mid > -1 && mid < 1, 'on the crossover: between the two');
  assert.equal(surfaceTrackSide(g, end - half - cross - 0.01, -1, picks), -1, 'past the crossover: keeping left');
  // the first terminus the same way round
  assert.equal(surfaceTrackSide(g, g.stationAt[0] + half + cross / 2, -1, picks), -1, 'coming in west: no crossing');
  assert.equal(surfaceTrackSide(g, g.stationAt[0], 1, picks), -1, 'leaving east: from the platform it came in by');
  assert.equal(surfaceTrackSide(g, (g.stationAt[0] + end) / 2, 1, picks), 1, 'between: left of the way');
  // the cars at the platform all on the track they came in by (east: the north track)
  const cars = surfaceTrainCars(g, end, -1, picks);
  assert.ok(cars.every((c) => Math.abs(c.pos[1] - (5.5 - METRO_SURFACE.trackOffsetTiles)) < 1e-9));
  assert.equal(surfaceTerminusPicks({ ...g, circular: true }), null, 'a 環狀綫 has no terminus');
});

test('coming in to a terminus a train waits outside the crossover while the one at the platform goes out over it', () => {
  const { surfaceTrackSide, surfaceTerminusPicks, surfaceAheadSpan, surfaceSegmentKeys, surfaceKeysClash, resolveSurfaceBlocking } = require('../metro-surface-lines');
  const straight = lay({}, { row: 5, col: 0 }, { row: 5, col: 40 });
  const g = surfaceLineGeometry([{ row: 5, col: 4, axis: 'we' }, { row: 5, col: 34, axis: 'we' }], straight);
  const picks = surfaceTerminusPicks(g);
  const half = (METRO_SURFACE.cars * (METRO_SURFACE.carTiles + METRO_SURFACE.carGapTiles)) / 2;
  const end = g.stationAt.at(-1);
  const outer = end - METRO_SURFACE.platformTiles / 2 - METRO_SURFACE.crossoverTiles;
  const train = (id, x, dir) => {
    const side = (d) => surfaceTrackSide(g, d, dir, picks);
    const [from, to] = surfaceAheadSpan(g, x, dir, half);
    return { id, occupied: surfaceSegmentKeys(g, x - half, x + half, dir, straight, side), ahead: surfaceSegmentKeys(g, from, to, dir, straight, side) };
  };
  // well short of the crossover: the tile and a half ahead
  assert.deepEqual(surfaceAheadSpan(g, outer - 3 - half, 1, half), [outer - 3, outer - 1.5]);
  // its tile and a half reaching the crossover: the way on to its stop at the platform
  assert.deepEqual(surfaceAheadSpan(g, outer - 1 - half, 1, half), [outer - 1, end + half]);
  // standing at the platform: the tile and a half past it, as before
  assert.deepEqual(surfaceAheadSpan(g, end, 1, half), [end + half, end + half + 1.5]);
  // the train at the platform about to go out; one coming in, its nose a tile short of the crossover:
  // that one waits, either way round, and the one going out goes
  const out = train('OUT', end, -1), coming = train('IN', outer - 1 - half, 1);
  assert.deepEqual([...resolveSurfaceBlocking([out, coming])], ['IN']);
  assert.deepEqual([...resolveSurfaceBlocking([coming, out])], ['IN']);
  // gone out past it on the other track: the one coming in goes on in
  const gone = train('OUT', outer - 2 * half - 2, -1);
  assert.equal(resolveSurfaceBlocking([gone, coming]).size, 0);
  // going out, it keeps clear the way until its tail is past the crossover and a tile and a half on
  assert.deepEqual(surfaceAheadSpan(g, end, -1, half), [end - half, outer - 2 * half - 1.5]);
  // so behind a train stopped there it waits at the platform, not on the crossover; once that
  // train is on its way, it goes
  const near = train('LEAD', outer - 3 * half - 1, -1), far = train('LEAD', outer - 3 * half - 4, -1);
  assert.deepEqual([...resolveSurfaceBlocking([near, out])], ['OUT']);
  assert.equal(resolveSurfaceBlocking([far, out]).size, 0);
  // 塞死: one come in with its nose on the crossover while the platform is taken (a line cut short,
  // a fast clock): each waits on the other for ever, so the one at the platform goes out over the
  // other's nose - whichever is first - rather than that one in through the whole train standing there
  const stuck = train('IN', outer + 0.5 - half, 1);
  assert.ok(surfaceKeysClash(out.ahead, stuck.occupied) && surfaceKeysClash(stuck.ahead, out.occupied), 'each in the other\'s way');
  assert.deepEqual([...resolveSurfaceBlocking([out, stuck])], ['IN']);
  assert.deepEqual([...resolveSurfaceBlocking([stuck, out])], ['IN']);
});

test('trains waiting on one another round a ring: the ring found, and only a ring', () => {
  const { surfaceWaitRing } = require('../metro-surface-lines');
  const sets = (...lists) => lists.map((l) => new Set(l));
  assert.equal(surfaceWaitRing(sets([1], [2], [])), null, 'a queue: the last one moves');
  assert.deepEqual(surfaceWaitRing(sets([1], [0], [])), [0, 1]);
  assert.deepEqual(surfaceWaitRing(sets([], [2], [3], [1], [1])), [1, 2, 3], 'the one waiting on the ring is not of it');
});

test('每條綫幾多列車: a line on the track runs as many trains as its slower terminus turns round in a round trip', () => {
  const { surfaceLineMaxTrains, surfaceTerminusTurnMinutes, surfaceStationTurnMinutes, surfaceHalfTrainTiles } = require('../metro-surface-lines');
  const S = METRO_SURFACE, half = surfaceHalfTrainTiles();
  const straight = lay({}, { row: 5, col: 0 }, { row: 5, col: 120 });
  const line = (cols, island = false) => surfaceLineGeometry(cols.map((col) => ({ row: 5, col, axis: 'we', island })), straight);
  // a round trip: each hop there and back, and a stop at each station on the way
  const cycle = (g) => 2 * (g.stationAt.length - 1) * S.dwellMinutes + (2 * (g.stationAt.at(-1) - g.stationAt[0])) / S.speedTilesPerMinute;
  // a terminus turns a train in from outside its crossover, stands it, and sees it out past it
  const ground = line([10, 34]), island = line([10, 34], true);
  assert.equal(surfaceTerminusTurnMinutes(ground, 0), (2 * (S.platformTiles / 2 + S.crossoverTiles) + 2 * half + S.aheadTiles) / S.speedTilesPerMinute + S.dwellMinutes);
  assert.ok(surfaceTerminusTurnMinutes(island, 0) > surfaceTerminusTurnMinutes(ground, 0), 'an island station spreads its tracks first');
  // 24 tiles apart: three trains at side platforms, two at island ones
  assert.equal(surfaceLineMaxTrains(ground, cycle(ground), 10), 3);
  assert.equal(surfaceLineMaxTrains(island, cycle(island), 10), 2);
  assert.ok(Math.abs(cycle(ground) / surfaceTerminusTurnMinutes(ground, 0) - 3) < 0.01, 'just three turns in a trip');
  // longer, more; never past the cap
  const long = line([10, 50, 90]);
  assert.ok(surfaceLineMaxTrains(long, cycle(long), 10) > 3);
  assert.equal(surfaceLineMaxTrains(long, cycle(long), 4), 4);
  // no room for a train to stand clear of both crossovers: one - two would meet on one going out
  const close = line([10, 26], true);
  assert.ok(close.stationAt[1] - close.stationAt[0] - 2 * (S.platformTiles / 2 + S.islandSpreadTiles + S.crossoverTiles) < 2 * half + S.aheadTiles);
  assert.equal(surfaceLineMaxTrains(close, cycle(close), 10), 1);
  const squeezed = line([10, 18, 26], true);
  assert.equal(surfaceLineMaxTrains(squeezed, cycle(squeezed), 10), 1, 'a third station close between');
  assert.equal(surfaceLineMaxTrains(line([10, 14]), 5, 10), 1, 'at least one');
  // a 環狀綫 has no terminus: as many as a station sees off one after another
  const ring = { circular: true, stationAt: [0, 14, 28], length: 42 };
  const ringCycle = 3 * S.dwellMinutes + ring.length / S.speedTilesPerMinute;
  assert.equal(surfaceLineMaxTrains(ring, ringCycle, 10), Math.floor(ringCycle / surfaceStationTurnMinutes() + 0.1));
});

test('避車: trains on one track keep a tile and a half apart; the other way, on the other track, pass', () => {
  const { surfaceSegmentKeys, resolveSurfaceBlocking } = require('../metro-surface-lines');
  const straight = lay({}, { row: 5, col: 0 }, { row: 5, col: 40 });
  const S1 = { row: 5, col: 4, axis: 'we' }, S2 = { row: 5, col: 34, axis: 'we' };
  const g = surfaceLineGeometry([S1, S2], straight);
  const half = 2.35;
  const keys = (x, dir, from, to) => surfaceSegmentKeys(g, x + dir * from, x + dir * to, dir, straight);
  const train = (id, x, dir) => ({ id, occupied: keys(x, dir, -half, half), ahead: keys(x, dir, half, half + 1.5) });
  // A at 15 going east; B behind it at 10.5, its nose a tile from A's tail: B waits, A goes
  assert.deepEqual([...resolveSurfaceBlocking([train('A', 15, 1), train('B', 10.5, 1)])], ['B']);
  // far apart: neither waits
  assert.equal(resolveSurfaceBlocking([train('A', 20, 1), train('B', 10, 1)]).size, 0);
  // the other way, side by side: on the other track
  assert.equal(resolveSurfaceBlocking([train('A', 15, 1), train('B', 15.5, -1)]).size, 0);
  // two trains making for the same free tile: the first in order goes, the second waits
  const a = { id: 'A', occupied: new Set(['1:1|1']), ahead: new Set(['1:2|*']) };
  const b = { id: 'B', occupied: new Set(['3:3|1']), ahead: new Set(['1:2|1']) };
  assert.deepEqual([...resolveSurfaceBlocking([a, b])], ['B']);
});

test('避車: two trains started on top of each other do not wait on each other for ever', () => {
  const { resolveSurfaceBlocking } = require('../metro-surface-lines');
  const a = { id: 'A', occupied: new Set(['5:5|1', '5:6|1']), ahead: new Set(['5:6|1', '5:7|1']) };
  const b = { id: 'B', occupied: new Set(['5:5|1', '5:6|1']), ahead: new Set(['5:6|1', '5:7|1']) };
  assert.deepEqual([...resolveSurfaceBlocking([a, b])], ['B'], 'the first goes');
});

// §15 出區口 (docs/region-transit-design.md): the track off the map's edge
test('the track off the map edge: its exits, the way out along it, the line cut at the edge', () => {
  // west along row 5 from column 0 (an exit), a dead end at row 15 column 20 (not one: inside the map)
  const exits = listSurfaceTrackExits(bits, 32, 32);
  assert.deepEqual(exits, [{ row: 5, col: 0, side: 'w' }]);
  assert.deepEqual(listSurfaceTrackExits(lay({}, { row: 31, col: 3 }, { row: 20, col: 3 }), 32, 32), [{ row: 31, col: 3, side: 's' }]);
  assert.deepEqual(listSurfaceTrackExits(lay({}, { row: 0, col: 3 }, { row: 0, col: 9 }), 32, 32), [], 'along the edge is not off it');
  const exit = exits[0];
  assert.deepEqual(surfaceOffMapStopTile(exit, 12), { row: 5, col: -12, axis: 'we' });
  assert.equal(Object.keys(surfaceOffMapBits(bits, exit, 12)).length, Object.keys(bits).length + 12, 'the track as laid is kept, the leg imagined on');
  const path = findSurfacePathOffMap(bits, A, exit, 12);
  assert.deepEqual([path[0].row, path[0].col, path[0].exit], [5, 4, 'w']);
  assert.deepEqual([path.at(-1).row, path.at(-1).col], [5, -12]);
  assert.equal(findSurfacePathOffMap(bits, { row: 12, col: 20, axis: 'ns' }, { row: 15, col: 0, side: 'w' }, 12), null, 'no track out that way');
  // a line A -> B -> out west: cut where it leaves the map
  const g = surfaceLineGeometry([B, A, { ...surfaceOffMapStopTile(exit, 12) }], surfaceOffMapBits(bits, exit, 12));
  const cut = clipSurfaceVertsToMap(g.verts, 32, 32);
  assert.ok(cut.length >= 2 && cut.length < g.verts.length);
  assert.deepEqual([cut.at(-1).x, cut.at(-1).y, cut.at(-1).edge], [0, 5.5, true]);
});

// Norton 2026-12-13 (今日iPad玩好卡): the exit icons ask this of every line and exit a few times a second
test('the way out reads the track as laid through, not a copy of it, and finds the same way', () => {
  const exit = listSurfaceTrackExits(bits, 32, 32)[0];
  const before = JSON.stringify(bits);
  const throughCopy = findSurfacePath(surfaceOffMapBits(bits, exit, 12), B, surfaceOffMapStopTile(exit, 12));
  assert.deepEqual(findSurfacePathOffMap(bits, B, exit, 12), throughCopy);
  assert.equal(JSON.stringify(bits), before, 'the track as laid is left alone');
  // a long way (a big network): the search reads along its queue
  const long = lay({}, { row: 5, col: 0 }, { row: 5, col: 900 });
  const path = findSurfacePathOffMap(long, { row: 5, col: 880, axis: 'we' }, { row: 5, col: 0, side: 'w' }, 3);
  assert.equal(path.length, 880 + 3 + 1);
  assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname, '../metro-surface-lines.js'), 'utf8'),
    /for \(let head = 0; head < queue\.length; head\+\+\)/);
});
