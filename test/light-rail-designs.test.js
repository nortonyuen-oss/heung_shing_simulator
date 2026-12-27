// Norton, 2026-12-06: 我想好似巴士咁俾多幾款輕鐵玩家選擇 / 輕鐵只有一邊有門，所以兩卡前後屁股對屁股時要
// 鏡像反轉 / 記得車掉頭門要向路邊！ - the light rail's car designs, a pair's mirrored second car, and the
// doors on the kerb's side, a set just reversed at a terminus too.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.rotateDirection = (d, steps) => { const o = ['n', 'e', 's', 'w']; return o[(o.indexOf(d) + ((steps % 4) + 4)) % 4]; };
Object.assign(global, require('../metro-surface.js'), require('../tram.js'));
const tram = require('../tram.js');
const lines = require('../tram-lines.js');
Object.assign(global, lines);
const art = require('../light-rail-art.js');
const lrt = require('../light-rail-lines.js');
const lr = require('../light-rail.js');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const span = (r0, c0, r1, c1) => { const s = new Set(); for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) s.add(`${r}:${c}`); return s; };
// a line up a straight road (col 5, its middle at x 5.5), reversing at both ends
const straightLine = () => {
  const tiles = span(2, 5, 12, 5);
  const plan = tram.planTramTrack({ row: 12, col: 5 }, { row: 2, col: 5 }, {}, (r, c) => tiles.has(`${r}:${c}`));
  const tracks = {};
  plan.adds.forEach(({ row, col, bit }) => { const k = `${row}:${col}`; tracks[k] = (tracks[k] || 0) | bit; });
  const stop = (row, col) => ({ row, col, axis: 'ns', band: false });
  return lines.buildTramLineRoute(tram.buildTramTrackGeometry(tracks), [stop(10, 5), stop(4, 5)], { turnBack: 'reverse' });
};

// Where car k's doors face (map x, y): a car's doors are on its own left; the second car of a pair faces
// back; drawn mirrored (light-rail-lines.js updateLightRailCars: trailer !== turned) they are on its right.
const doorsOf = (route, v, k) => {
  const at = lrt.lrtCarPointAt(route, v, k);
  const trailer = k === 1;
  const [hx, hy] = at.heading;
  const [fx, fy] = trailer ? [-hx, -hy] : [hx, hy];
  const mirrored = trailer !== Boolean(at.turned);
  const left = [fy, -fx];                              // (y down the map: north is -y, its left is west)
  return { at, side: mirrored ? [-left[0], -left[1]] : left };
};

test("a car's doors face the kerb all the way round, a pair's two cars alike, a set just reversed too", () => {
  const route = straightLine();
  assert.equal(route.folds.length, 2);
  let checked = 0;
  for (const cars of [1, 2]) {
    for (let d = 0; d < route.length; d += 0.05) {
      const v = { dist: d, cars };
      for (let k = 0; k < cars; k++) {
        const { at, side } = doorsOf(route, v, k);
        const off = at.pos[0] - 5.5;
        // (crossing over, in the road's middle: either way)
        if (Math.abs(off) < 0.12 || Math.abs(at.heading[1]) < 0.9) continue;
        assert.ok(Math.sign(side[0]) === Math.sign(off), `cars ${cars}, car ${k} at ${d.toFixed(2)} (x ${at.pos[0].toFixed(2)}): doors ${side[0] > 0 ? 'east' : 'west'}`);
        checked += 1;
      }
    }
  }
  // (a pair crosses over as one now, over the crossover and its own length: a few more samples mid-way)
  assert.ok(checked > 500, `checked ${checked}`);
});

test('a set just reversed is "turned" until it is half way across to the other track', () => {
  const route = straightLine();
  const fold = route.folds.find((f) => f.index > 0);
  const half = lines.TRAM_SERVICE.crossoverTiles / 2;
  // standing at the stop: as it came in
  assert.equal(lrt.lrtCarPointAt(route, { dist: fold.at, cars: 1 }, 0).turned, false);
  assert.equal(lrt.lrtCarPointAt(route, { dist: fold.at, cars: 2 }, 0).turned, false);
  assert.equal(lrt.lrtCarPointAt(route, { dist: fold.at, cars: 2 }, 1).turned, false);
  // a single car pulling away: still on the track it came in on, then over the middle
  assert.equal(lrt.lrtCarPointAt(route, { dist: fold.at + 0.1, cars: 1 }, 0).turned, true);
  assert.equal(lrt.lrtCarPointAt(route, { dist: fold.at + half + 0.05, cars: 1 }, 0).turned, false);
  // a pair pulling away: its back car (the leader before) still beyond the stop on that track
  assert.equal(lrt.lrtCarPointAt(route, { dist: fold.at + 0.1, cars: 2 }, 1).turned, true);
  assert.equal(lrt.lrtJustTurned(route, fold.at - 0.1), false);
  // the first stop: the round trip starts there, crossing over as it leaves
  assert.equal(lrt.lrtJustTurned(route, 0.1), true);
  assert.equal(lrt.lrtJustTurned(route, half + 0.1), false);
});

test('a mirrored car is drawn with its own pictures: its doors on the other side, its cab where it points', () => {
  const keys = {};
  for (const m of ['', 'm_']) {
    ['rise', 'fall'].forEach((v) => ['front', 'rear'].forEach((e) => ['', '_r', '_l'].forEach((t) => { keys[`${m}${v}_${e}${t}`] = { key: `${m}${v}_${e}${t}`, heads: [[1, 2]] }; })));
    ['horiz_left', 'horiz_right', 'vert_front', 'vert_rear'].forEach((k) => { keys[m + k] = { key: m + k, heads: [[1, 2]], tails: [[3, 4]] }; });
  }
  const saved = global.LIGHT_RAIL_ART;
  global.LIGHT_RAIL_ART = { one: keys };
  try {
    const pic = (...a) => lrt.lightRailCarPicture(...a);
    // down-left, its cab toward the viewer: rise_front; mirrored, the other version the same way round
    assert.equal(pic('rise', -1, 0.5, false, false, null, 'one').art.key, 'rise_front');
    assert.equal(pic('rise', -1, 0.5, false, false, null, 'one', true).art.key, 'm_rise_front');
    // tilted on a ramp: the same end raised
    assert.equal(pic('rise', -1, 0.5, false, false, 'r', 'one', true).art.key, 'm_rise_front_r');
    // a trailer runs back first: its back toward the viewer when the set comes down the screen
    assert.equal(pic('fall', 1, 0.5, true, true, null, 'one', true).art.key, 'm_fall_rear');
    // side on
    assert.equal(pic('horiz', 1, 0, false, false, null, 'one').art.key, 'horiz_right');
    assert.equal(pic('horiz', 1, 0, false, false, null, 'one', true).art.key, 'm_horiz_right');
    // end on
    assert.equal(pic('vert', 0, 1, false, false, null, 'one', true).art.key, 'm_vert_front');
    // a design the game does not have: the default's pictures
    global.LIGHT_RAIL_ART = { comeng1988: keys };
    assert.equal(pic('rise', -1, 0.5, false, false, null, 'nope').art.key, 'rise_front');
  } finally {
    global.LIGHT_RAIL_ART = saved;
  }
});

test('eight designs, each both ways round, all eight ways and tilted, the same size, the first one the cars bought before', () => {
  const ids = lrt.LIGHT_RAIL_DESIGNS.map((d) => d.id);
  assert.deepEqual(ids, ['comeng1988', 'kawasaki1992', 'comengKcr', 'goninanKcr', 'kawasakiKcr', 'phase4Mtr', 'comengRefurb', 'phase5Mtr']);
  assert.deepEqual(Object.keys(art.LIGHT_RAIL_ART).sort(), [...ids].sort());
  assert.equal(art.LIGHT_RAIL_DEFAULT_DESIGN, 'comeng1988');
  // (the old single car's figures: a saved city's cars carry, cost and run as before)
  const first = lrt.LIGHT_RAIL_DESIGNS[0];
  assert.deepEqual([first.capacity, first.price, first.upkeep], [lrt.LIGHT_RAIL_SERVICE.carCapacity, lrt.LIGHT_RAIL_SERVICE.carPrice, lrt.LIGHT_RAIL_SERVICE.carMonthlyUpkeep]);
  assert.equal(lrt.lightRailDesignOf({}).id, 'comeng1988');
  assert.equal(lrt.lightRailSetCapacity({ design: 'phase4Mtr', cars: 2 }), 440);
  const views = ['rise_front', 'rise_rear', 'fall_front', 'fall_rear'].flatMap((v) => [v, `${v}_r`, `${v}_l`])
    .concat(['horiz_left', 'horiz_right', 'vert_front', 'vert_rear']).flatMap((v) => [v, `m_${v}`]);
  for (const id of ids) {
    const d = art.LIGHT_RAIL_ART[id];
    assert.deepEqual(Object.keys(d).sort(), [...views].sort(), id);
    for (const [view, a] of Object.entries(d)) {
      assert.equal(a.key, `lrv_${id}_${view}`);
      assert.equal(a.path, `Models/lightRail/lrv_${id}_${view}.png`);
      assert.ok(fs.existsSync(path.join(ROOT, a.path)), a.path);
      assert.equal(a.scale, art.LIGHT_RAIL_ART.comeng1988.rise_front.scale, `${id} ${view}: one size`);
      assert.ok(a.anchor[0] > 0 && a.anchor[0] < a.size[0] && a.anchor[1] > 0 && a.anchor[1] < a.size[1]);
    }
    // the lamps where the cab and the back show
    for (const m of ['', 'm_']) {
      assert.equal(d[`${m}rise_front`].heads.length, 2);
      assert.equal(d[`${m}rise_rear`].tails.length, 2);
    }
    // the two versions are two pictures, never one turned over
    const bytes = (view) => fs.readFileSync(path.join(ROOT, d[view].path));
    assert.ok(!bytes('fall_front').equals(bytes('m_fall_front')), `${id}: doors on one side only`);
  }
});

test('a saved car keeps a design the game has, and has none for one it does not', () => {
  const saved = global.LIGHT_RAIL_ART;
  global.LIGHT_RAIL_ART = art.LIGHT_RAIL_ART;
  try {
    const s = lr.normalizeLightRailState({
      stations: [{ id: 'a', row: 1, col: 1 }, { id: 'b', row: 5, col: 1 }],
      lines: [{ id: 'l', stationIds: ['a', 'b'] }],
      cars: [{ id: 'c1', lineId: 'l', design: 'phase4Mtr' }, { id: 'c2', lineId: 'l', design: 'tram' }, { id: 'c3', lineId: 'l' }],
    });
    assert.deepEqual(s.cars.map((v) => v.design), ['phase4Mtr', undefined, undefined]);
  } finally {
    global.LIGHT_RAIL_ART = saved;
  }
});

test('a mirrored car is never a picture turned over: its own, at the one scale', () => {
  const lines = source('light-rail-lines.js');
  assert.match(lines, /const mirrored = trailer !== Boolean\(at\.turned\);/);
  assert.match(lines, /\.setScale\(scale\);/);
  assert.doesNotMatch(lines, /-scale\b|flipX/);
  // (a slice keeps its car's x scale and y scale, not one for both)
  assert.match(source('tram-lines.js'), /setScale\(sprite\.scaleX, sprite\.scaleY\)/);
  // only the designs the city runs are loaded
  assert.match(lines, /function lightRailArtWanted\(\)/);
});

// Norton 2026-12-11: 掉頭兩卡分開軌嗰個都改埋佢 - a pair leaving the stop it reversed at crosses to the
// other track as one: both cars along the track, side by side never, the step shared.
test('a pair reversing at a terminus crosses to the other track together, never one car on each', () => {
  const route = straightLine();
  const fold = route.folds.find((f) => f.index > 0);
  const s = lrt.lrtCarOffset({ cars: 2 }, 0);
  const span = lines.TRAM_SERVICE.crossoverTiles + 2 * s;
  let last = null;
  let lastX = null;
  for (let along = -0.3; along <= span + 0.4; along += 0.02) {
    const v = { dist: fold.at + along, cars: 2 };
    const a = lrt.lrtCarPointAt(route, v, 0);
    const b = lrt.lrtCarPointAt(route, v, 1);
    // the road runs north-south: both cars on one line (the same x), along the track
    assert.ok(Math.abs(a.pos[0] - b.pos[0]) < 0.01, `at ${along.toFixed(2)}: ${a.pos[0].toFixed(3)} / ${b.pos[0].toFixed(3)}`);
    assert.ok(Math.abs(a.heading[1]) > 0.99 && Math.abs(b.heading[1]) > 0.99, `at ${along.toFixed(2)}: along the track`);
    assert.equal(a.turned, b.turned, `at ${along.toFixed(2)}: doors alike`);
    // a car's length apart (and a coupler), always
    const gap = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]);
    assert.ok(Math.abs(gap - 2 * s) < 0.02, `at ${along.toFixed(2)}: ${gap.toFixed(3)} apart`);
    // smoothly across, no jump (the two places the set fills: as it reverses its cars change ends - the
    // one in front is the other one now - but the places stay)
    const places = [a.pos, b.pos].sort((p, q) => p[1] - q[1]);
    if (last) places.forEach((p, i) => assert.ok(Math.hypot(p[0] - last[i][0], p[1] - last[i][1]) < 0.06, `at ${along.toFixed(2)}: a jump`));
    if (lastX != null) assert.ok(Math.abs(places[0][0] - lastX) < 0.03);
    last = places;
    lastX = places[0][0];
  }
  // it ends on the other track, where the route goes on
  const done = lrt.lrtCarPointAt(route, { dist: fold.at + span + 0.3, cars: 2 }, 1);
  const standing = lrt.lrtCarPointAt(route, { dist: fold.at, cars: 2 }, 1);
  assert.ok(Math.abs(done.pos[0] - standing.pos[0]) > 0.2, 'across');
});
