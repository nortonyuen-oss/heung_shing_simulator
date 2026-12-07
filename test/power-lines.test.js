// 電線 (Norton 2026-12-08): 短於5格用鄉郊電線桿，長於5格用高壓電塔。馬路和其他交通工具可從電線桿下過，
// 且起樓在同一地格會拆掉電線桿.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { planPowerLineLayout, POWER_LINE_PYLON_MIN_TILES } = require('../power-lines.js');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const row = (r, c0, c1) => Array.from({ length: c1 - c0 + 1 }, (_, i) => `${r}:${c0 + i}`);
const col = (c, r0, r1) => Array.from({ length: r1 - r0 + 1 }, (_, i) => `${r0 + i}:${c}`);
const ids = (layout) => layout.supports.map((s) => s.id).sort();
const spans = (layout) => layout.spans.map(({ a, b }) => [a, b].sort().join('-')).sort();

test('a line shorter than five tiles stands on a pole a tile, wired one to the next', () => {
  const layout = planPowerLineLayout(row(10, 3, 6));
  assert.equal(POWER_LINE_PYLON_MIN_TILES, 5);
  assert.deepEqual(ids(layout), ['10:3', '10:4', '10:5', '10:6']);
  assert.ok(layout.supports.every((s) => s.kind === 'pole' && s.axis === 'ew'));
  assert.deepEqual(spans(layout), ['10:3-10:4', '10:4-10:5', '10:5-10:6']);
});

test('five tiles or more: pylons at the ends and every four tiles, long spans between', () => {
  const five = planPowerLineLayout(col(7, 2, 6));
  assert.deepEqual(ids(five), ['2:7', '6:7']);
  assert.ok(five.supports.every((s) => s.kind === 'pylon' && s.axis === 'ns'));
  assert.deepEqual(spans(five), ['2:7-6:7']);
  // ten tiles: 0, 4 and the end (8 would leave a one-tile span to 9)
  const ten = planPowerLineLayout(row(5, 0, 9));
  assert.deepEqual(ids(ten), ['5:0', '5:4', '5:9']);
  assert.deepEqual(spans(ten), ['5:0-5:4', '5:4-5:9']);
});

test('a corner takes a pylon, and each line keeps its own kind', () => {
  const ell = [...row(4, 0, 5), ...col(5, 5, 9)];
  const layout = planPowerLineLayout([...ell, ...row(20, 0, 2)]);
  const kinds = Object.fromEntries(layout.supports.map((s) => [s.id, s.kind]));
  assert.equal(kinds['4:5'], 'pylon', 'the corner');
  assert.equal(kinds['4:0'], 'pylon');
  assert.equal(kinds['9:5'], 'pylon');
  assert.deepEqual(['20:0', '20:1', '20:2'].map((id) => kinds[id]), ['pole', 'pole', 'pole']);
  assert.ok(!spans(layout).some((s) => s.includes('20:') && s.includes('4:')), 'no wire between two lines');
});

test('no support stands on a road or track: the wires cross over it to the next one', () => {
  const road = (r, c) => c === 5;
  const poles = planPowerLineLayout(row(3, 4, 6), road);
  assert.deepEqual(ids(poles), ['3:4', '3:6']);
  assert.deepEqual(spans(poles), ['3:4-3:6']);
  // a pylon due on the road steps a tile aside
  const pylons = planPowerLineLayout(row(3, 1, 12), (r, c) => c === 5);
  assert.deepEqual(ids(pylons), ['3:1', '3:12', '3:4', '3:9']);
  // a line wholly on the road has nothing to stand on
  assert.deepEqual(planPowerLineLayout(row(3, 1, 3), () => true).supports, []);
});

test('the game draws the line whole, a building takes its tile out, the bulldozer too', () => {
  const html = source('index.html');
  assert.ok(html.indexOf('src="power-lines.js"') > html.indexOf('src="tools.js"'));
  assert.match(source('building-placement.js'), /scene\.buildingSprites\.set\(getTileId\(tileRow, tileCol\), building\);\n[^\n]*\n\s*if \(typeof removePowerLineAt === 'function'\) removePowerLineAt\(scene, tileRow, tileCol\);/);
  assert.match(source('main.js'), /spendBudget\(COST_BULLDOZE\);[\s\S]{0,200}removePowerLineAt\(scene, row, col\)/);
  assert.match(source('main.js'), /updatePowerLineVisuals\(this\)/);
  assert.match(source('tools.js'), /function drawPowerLineSprite\(scene, row, col\) \{\n\s*if \(typeof markPowerLineVisualsDirty === 'function'\) markPowerLineVisualsDirty\(scene\);/);
  assert.match(source('tools.js'), /!scene\?\.buildingSprites\?\.has\(getTileId\(row, col\)\)/, 'no line tile laid over a building');
  assert.match(source('day-night-lighting.js'), /scene\.powerLineSprites\?\.forEach\(apply\)/);
  assert.doesNotMatch(source('tools.js'), /lineStyle\(2, 0xffdd00/, 'the yellow cross is gone');
});
