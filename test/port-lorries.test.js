const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const L = require('../port-lorries.js');
const { layOutPortEstate } = require('../port-estate.js');

// The lanes painted in a module's picture, in its own metres (building-models-draft/port/port.py).
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

test('the picture follows the tractor and the trailer', () => {
  const deg = Math.PI / 180;
  for (let way = 0; way < 8; way += 1) assert.equal(L.getPortLorryPose(way * 45 * deg, way * 45 * deg), way, 'straight');
  // turning left from the lower right to the upper right: the tractor goes first, the trailer after
  assert.equal(L.getPortLorryPose(45 * deg, 0), 8 + 1);
  assert.equal(L.getPortLorryPose(90 * deg, 45 * deg), 8 + 2);
  assert.equal(L.getPortLorryPose(-45 * deg, 0), 16 + 7, 'bent right');
  assert.equal(L.getPortLorryPose(8 * deg, 0), 0, 'a little way off is straight');
  assert.equal(L.getPortLorryPose(359 * deg, -1 * deg), 0, 'round the circle');
});

test('the trailer is drawn after the kingpin and cuts the corner', () => {
  const hitch = L.PORT_LORRY.hitchTiles;
  let wheels = L.towPortLorryTrailer({ c: 0, u: 0 }, null, 0);
  assert.deepEqual([wheels.c, wheels.u], [-hitch, 0], 'straight behind to begin with');
  const poses = [];
  let pin = { c: 0, u: 0 };
  const go = (heading, tiles) => {
    for (let k = 0; k < tiles * 50; k += 1) {
      pin = { c: pin.c + Math.cos(heading) / 50, u: pin.u + Math.sin(heading) / 50 };
      wheels = L.towPortLorryTrailer(pin, wheels, heading);
      assert.ok(Math.abs(Math.hypot(pin.c - wheels.c, pin.u - wheels.u) - hitch) < 1e-6);
      const pose = L.getPortLorryPose(heading, Math.atan2(pin.u - wheels.u, pin.c - wheels.c));
      if (poses.at(-1) !== pose) poses.push(pose);
    }
  };
  go(0, 1);
  for (let k = 1; k <= 27; k += 1) go(Math.PI / 2 * k / 28, 0.02);       // round a bend seven metres across
  go(Math.PI / 2, 2);
  assert.deepEqual(poses, [0, 9, 10, 2], 'straight, bent, bent further round, straight again');
  assert.ok(Math.abs(wheels.c - pin.c) < 0.02, 'straight behind again');
});

test('a turn through the port goes by its own roads and keeps left', () => {
  for (const [length, depth] of [[8, 6], [12, 9], [17, 10], [26, 14]]) {
    const plan = layOutPortEstate(length, depth);
    const gate = plan.modules.find((m) => m.kind === 'gate');
    const back = gate.q * 20;
    for (const quay of plan.modules.filter((m) => m.kind === 'quay')) {
      for (let seed = 1; seed < 8; seed += 1) {
        const { path: way, stops } = L.layPortLorryTurn({ gateP: gate.p, quayP: quay.p, backY: back, random: rng(seed * 991) });
        const name = `${length}x${depth} to the crane at ${quay.p}`;
        assert.ok(way.every((p, i) => !i || p.s > way[i - 1].s), name);
        assert.deepEqual(stops.map((s) => s.kind), ['booth', 'crane'], name);
        assert.ok(stops[1].s > stops[0].s && stops[1].s < way.at(-1).s, name);
        const at = L.getPortLorryPathPoint(way, stops[1].s);
        assert.ok(at.x > quay.p * 20 + 25 && at.x < quay.p * 20 + 55 && at.y > 43 && at.y < 59, `${name}: under its crane, on the road behind`);
        way.forEach((p) => {
          assert.ok(p.x > 0 && p.x < length * 20 && p.y > 43 && p.y < depth * 20, `${name}: ${p.x}, ${p.y} is in the port`);
          if (p.y >= back + 6 && p.y < back + 38) assert.ok(p.x > gate.p * 20 + 26 && p.x < gate.p * 20 + 70, `${name}: through the gate's lanes`);
          // among the stacks only on the roads at the modules' ends
          if (p.y > 64 && p.y < back - 6) assert.ok(Math.min(p.x % 80, 80 - (p.x % 80)) < 8.5 || length % 4, `${name}: ${p.x} between the stacks`);
        });
        // in by the lane that is on the driver's left, out by the other
        const half = gate.p * 20 + 50;
        assert.ok(way[0].x > half && way.at(-1).x < half, name);
      }
    }
  }
});

test('on the roads it goes to the gate, or out with the cargo', () => {
  const sandbox = vm.createContext({ console, MAP_WIDTH: 256 });
  vm.runInContext(`${fs.readFileSync(path.join(ROOT, 'port-freight.js'), 'utf8')}\n${fs.readFileSync(path.join(ROOT, 'port-lorries.js'), 'utf8')}\n;Object.assign(globalThis, { computePortFreightState, choosePortLorryNext });`, sandbox);
  // a road along row 10 from the gate at 5, a side road down column 12 to a works, and a dead end at 20
  const road = (r, c) => (r === 10 && c >= 5 && c <= 20) || (c === 12 && r >= 10 && r <= 16);
  const state = sandbox.computePortFreightState({ ports: [{ id: 'p', row: 4, col: 2, rows: 6, cols: 8, gates: [[10, 5]], berthTeu: 4000 }],
    industries: [{ row: 17, col: 12, rows: 2, cols: 2, jobs: 2000 }], isRoad: road });
  const neighbours = (t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([r, c]) => ({ row: t.row + r, col: t.col + c })).filter((n) => road(n.row, n.col));
  const drive = (lorry) => {
    const seen = [];
    for (let k = 0; k < 60; k += 1) {
      const next = sandbox.choosePortLorryNext(state.routes, state.tiles, lorry, neighbours(lorry.current), () => 0.5);
      if (!next) break;
      lorry.previous = lorry.current; lorry.current = next; seen.push(`${next.row}:${next.col}`);
      if (next.row === 10 && next.col === 5) break;
    }
    return seen;
  };
  const out = drive({ bound: 'out', previous: { row: 9, col: 5 }, current: { row: 10, col: 5 } });
  assert.equal(out.at(-1), '16:12', 'the works');
  assert.ok(!out.includes('10:13'), 'not past the turning');
  assert.equal(drive({ bound: 'in', previous: { row: 10, col: 19 }, current: { row: 10, col: 18 } }).at(-1), '10:5', 'home to the gate');
});

test('every pose has its place in the sheet, and the sheet its three sizes', async () => {
  const { PORT_LORRY_POSES } = require('../port-lorry-poses.js');
  assert.deepEqual(Object.keys(PORT_LORRY_POSES), [...L.PORT_LORRY_LIVERIES]);
  const sharp = require('sharp');
  for (const [name, width] of [['near', 2048], ['mid', 1024], ['far', 512]]) {
    const meta = await sharp(path.join(ROOT, `${L.PORT_LORRY.sheetPath}${name}.png`)).metadata();
    assert.deepEqual([meta.width, meta.height], [width, width / 2], name);
  }
  const { data, info } = await sharp(path.join(ROOT, `${L.PORT_LORRY.sheetPath}near.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { cell, columns } = L.PORT_LORRY;
  Object.values(PORT_LORRY_POSES).forEach((poses, i) => {
    assert.equal(poses.length, 24);
    poses.forEach((row, pose) => {
      assert.equal(row.length, 14);
      const n = i * 24 + pose;
      const [x0, y0] = [n % columns * cell, Math.floor(n / columns) * cell];
      let solid = 0;
      for (let y = 0; y < cell; y += 2) for (let x = 0; x < cell; x += 2) solid += data[((y0 + y) * info.width + x0 + x) * 4 + 3] > 200 ? 1 : 0;
      assert.ok(solid > 150, `${i} ${pose} is there`);
      assert.ok(row[0] > 0 && row[0] < cell && row[1] > 0 && row[1] < cell, 'its kingpin in its cell');
      const lit = [4, 7, 10, 13].filter((k) => row[k]).length;
      assert.ok(lit >= 1 && lit <= 4, 'some of its lamps to be seen');
    });
  });
});

test('the lorries are in the traffic: its queues, its number and its clearing', () => {
  const traffic = fs.readFileSync(path.join(ROOT, 'traffic-visuals.js'), 'utf8');
  assert.match(traffic, /\.\.\.tramLeaders, \.\.\.lorries\]/);
  assert.match(traffic, /managedCount - lorryCount/);
  assert.match(traffic, /clearPortLorries\(state\)/);
  for (const file of ['transport-visuals.js', 'transport-expansion.js', 'tram-lines.js', 'light-rail-lines.js', 'vehicle-tracker.js']) {
    assert.match(fs.readFileSync(path.join(ROOT, file), 'utf8'), /lorries\?\.list/, `${file} sees them`);
  }
});
