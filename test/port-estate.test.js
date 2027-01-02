'use strict';

// 模組化貨櫃碼頭 (docs/container-port-plan.md): the plan laid over a stretch of coast.
const test = require('node:test');
const assert = require('node:assert/strict');
const port = require('../port-estate.js');

const kindsOf = (plan) => plan.modules.reduce((n, m) => ({ ...n, [m.kind]: (n[m.kind] || 0) + 1 }), {});

test('every site from 8 by 6 up is covered once, tile for tile', () => {
  for (let length = port.PORT_ESTATE_MIN_LENGTH; length <= 40; length += 1) {
    for (let depth = port.PORT_ESTATE_MIN_DEPTH; depth <= 18; depth += 1) {
      const plan = port.layOutPortEstate(length, depth);
      const seen = new Set();
      plan.modules.forEach((m) => {
        for (let p = m.p; p < m.p + m.w; p += 1) for (let q = m.q; q < m.q + m.h; q += 1) {
          assert.ok(p < length && q < depth, `${length}×${depth}: ${m.kind} over the edge`);
          assert.ok(!seen.has(`${p}:${q}`), `${length}×${depth}: two modules on ${p}:${q}`);
          seen.add(`${p}:${q}`);
        }
      });
      assert.equal(seen.size, length * depth, `${length}×${depth}`);
      assert.equal(plan.modules.filter((m) => m.kind === 'gate').length, 1);
      assert.ok(plan.modules.filter((m) => m.kind.startsWith('quay')).every((m) => m.q === 0), 'the quay is on the sea');
    }
  }
});

test('cranes, stacks, cargo and cost are those of the plan agreed', () => {
  const table = [
    [8, 6, 2, 1, 1500, 8500],
    [8, 9, 2, 2, 3000, 11000],
    [16, 9, 4, 5, 7500, 21500],
    [16, 12, 4, 9, 8000, 25500],
    [36, 15, 9, 30, 18000, 66000],
  ];
  table.forEach(([length, depth, cranes, yards, teu, cost]) => {
    const sum = port.summarizePortEstate(port.layOutPortEstate(length, depth).modules);
    assert.deepEqual([sum.cranes, sum.yards, sum.teu, sum.cost], [cranes, yards, teu, cost], `${length}×${depth}`);
  });
});

test('the first phase is a port that works: a gate, two quays and the stacks behind them', () => {
  [[8, 6], [8, 9], [16, 9], [23, 11], [36, 15]].forEach(([length, depth]) => {
    const plan = port.layOutPortEstate(length, depth);
    const first = plan.modules.filter((m) => m.phase === 0);
    assert.ok(first.some((m) => m.kind === 'gate'), 'gate');
    assert.equal(first.filter((m) => m.kind === 'quay').length, 2, 'two cranes');
    assert.ok(port.summarizePortEstate(first).teu > 0, 'it carries cargo');
    for (let phase = 1; phase < plan.phases; phase += 1) {
      assert.ok(plan.modules.some((m) => m.phase === phase && m.kind === 'quay'), `phase ${phase} adds a crane`);
    }
    assert.equal(Math.max(...plan.modules.map((m) => m.phase)), plan.phases - 1);
  });
});

test('the gate goes where there is a road to fork from, nearest the middle', () => {
  const plan = port.layOutPortEstate(24, 9, { isRoadAt: (p) => p === 2 || p === 22 });
  assert.deepEqual(plan.gate, { p: 0, mouth: 2, road: true });
  const none = port.layOutPortEstate(24, 9, { isRoadAt: () => false });
  assert.equal(none.gate.road, false);
  assert.equal(none.gate.p, 8);
  const all = port.layOutPortEstate(24, 9, { isRoadAt: () => true });
  assert.equal(all.gate.p, 8);
});

test('an extension has no second gate', () => {
  const kinds = kindsOf(port.layOutPortEstate(12, 9, { gate: false }));
  assert.equal(kinds.gate, undefined);
  assert.equal(kinds.quay, 3);
});

test('stacks side by side are of different makes', () => {
  const plan = port.layOutPortEstate(36, 15);
  const yards = plan.modules.filter((m) => m.kind.startsWith('yard'));
  yards.forEach((m) => yards.forEach((o) => {
    const beside = (Math.abs(m.p - o.p) === 4 && m.q === o.q) || (Math.abs(m.q - o.q) === 3 && m.p === o.p);
    if (beside) assert.notEqual(m.kind, o.kind, `${m.p}:${m.q} and ${o.p}:${o.q}`);
  }));
});

test('one big ship to sixteen tiles of quay and one more to every eighteen after, never touching', () => {
  assert.deepEqual([...port.getPortEstateBerths(8)], [4]);
  assert.equal(port.getPortEstateBerths(16).length, 1);
  assert.equal(port.getPortEstateBerths(33).length, 1);
  assert.equal(port.getPortEstateBerths(34).length, 2);
  const berths = port.getPortEstateBerths(60);
  berths.slice(1).forEach((p, i) => assert.ok(p - berths[i] >= 18));
  assert.ok(berths[0] >= 8 && berths.at(-1) <= 52, 'the ships lie within the quay');
});

test('the plan is turned to each side of the coast, never mirrored, its quay on the sea and its gate on the road', () => {
  const rect = { row: 10, col: 20, rows: 9, cols: 9 };
  const sides = { s: (t) => t.row === 18, n: (t) => t.row === 10, e: (t) => t.col === 28, w: (t) => t.col === 20 };
  Object.entries(sides).forEach(([sea, onSea]) => {
    const frame = port.getPortEstateFrame(rect, sea);
    for (let p = 0; p < frame.length; p += 1) assert.ok(onSea(port.getPortEstateTile(frame, p, 0)), `${sea}: quay`);
    const o = port.getPortEstateTile(frame, 0, 0), a = port.getPortEstateTile(frame, 1, 0), b = port.getPortEstateTile(frame, 0, 1);
    // rows run south, columns east: seen from above, inland is a quarter turn to the left of along
    assert.equal((a.col - o.col) * -(b.row - o.row) + (a.row - o.row) * (b.col - o.col), 1, `${sea}: turned, not mirrored`);
    const plan = port.layOutPortEstate(frame.length, frame.depth);
    const tiles = new Set();
    plan.modules.forEach((m) => {
      const lot = port.getPortEstateLot(frame, m);
      for (let r = lot.row; r < lot.row + lot.rows; r += 1) for (let c = lot.col; c < lot.col + lot.cols; c += 1) tiles.add(`${r}:${c}`);
      assert.ok(lot.row >= rect.row && lot.col >= rect.col && lot.row + lot.rows <= rect.row + rect.rows && lot.col + lot.cols <= rect.col + rect.cols);
    });
    assert.equal(tiles.size, 81);
    const { road, inside } = port.getPortEstateGateTiles(frame, plan);
    assert.equal(Math.abs(road.row - inside.row) + Math.abs(road.col - inside.col), 1, 'the road is next to the mouth');
    assert.ok(road.row < 10 || road.row > 18 || road.col < 20 || road.col > 28, 'and outside the port');
  });
});
