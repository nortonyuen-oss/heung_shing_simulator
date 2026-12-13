// 電線 (Norton 2026-12-08): 短於5格用鄉郊電線桿，長於5格用高壓電塔。馬路和其他交通工具可從電線桿下過，
// 且起樓在同一地格會拆掉電線桿.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  planPowerLineLayout, planPowerLineFeeders, getPowerGantryShape, getPowerSupportShape, POWER_LINE_PYLON_MIN_TILES,
  POWER_PYLON_SHAPE, POWER_POLE_SHAPE, POWER_PYLON_LIGHTS, POWER_LINE_MARKER_BALL, powerLineMarkerBallTimes, powerPylonLightFlash,
} = require('../power-lines.js');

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
  assert.match(source('tools.js'), /!scene\?\.buildingSprites\?\.has\(id\)/, 'no line tile laid over a building');
  assert.match(source('day-night-lighting.js'), /scene\.powerLineSprites\?\.forEach\(apply\)/);
  assert.doesNotMatch(source('tools.js'), /lineStyle\(2, 0xffdd00/, 'the yellow cross is gone');
});

test('a line runs into the power plant it touches: one feeder a line and plant, from its end', () => {
  // a plant on 10:0-10:1; a line leaving it eastward
  const plant = (r, c) => (r === 10 && (c === 0 || c === 1) ? '10:0' : null);
  const out = row(10, 2, 4);
  assert.deepEqual(planPowerLineFeeders(planPowerLineLayout(out), out, plant),
    [{ support: '10:2', plant: '10:0', row: 10, col: 1, axis: 'ew' }]);
  // a long line (pylons) the same, from its end pylon
  const long = row(10, 2, 9);
  assert.deepEqual(planPowerLineFeeders(planPowerLineLayout(long), long, plant).map((f) => f.support), ['10:2']);
  // a line running along the plant feeds it once, from its end, turning in
  const along = row(9, 0, 3);
  assert.deepEqual(planPowerLineFeeders(planPowerLineLayout(along), along, plant),
    [{ support: '9:0', plant: '10:0', row: 10, col: 0, axis: 'ns' }]);
  // nothing to feed
  assert.deepEqual(planPowerLineFeeders(planPowerLineLayout(row(3, 0, 2)), row(3, 0, 2), plant), []);
  // the gantry takes every conductor the support carries
  for (const kind of ['pole', 'pylon']) {
    const keys = (list) => list.map((p) => p.key).sort();
    assert.deepEqual(keys(getPowerGantryShape(kind).attach), keys(getPowerSupportShape(kind).attach), kind);
  }
  assert.match(source('power-lines.js'), /isPowerPlantType\(type\)/);
});

// 航空障礙燈 (Norton 2026-12-08: 照ICAO): ICAO Annex 14 Chapter 6, which Hong Kong applies (AIP AD 1.1)
test('a pylon over 45 m: a red light flashing on top for the night, and a steady intermediate level', () => {
  assert.ok(POWER_PYLON_SHAPE.height > 45 && POWER_POLE_SHAPE.height < 45, 'pylons are lit, poles are not');
  const { top, intermediate } = POWER_PYLON_LIGHTS;
  assert.ok(top.z <= POWER_PYLON_SHAPE.height + 0.6 && top.z > POWER_PYLON_SHAPE.height - 1, 'at the top');
  // medium-intensity Type B: 20-60 flashes a minute (Hong Kong's hill lights: once a second)
  assert.ok(top.flashPerMinute >= 20 && top.flashPerMinute <= 60);
  // one intermediate level for each 45 m or part of it, between the top and the ground
  assert.ok(intermediate.z > 0 && intermediate.z < top.z && top.z - intermediate.z <= 45 && intermediate.z <= 45);
  // it flashes: bright for part of each second, dark for the rest, the same for every light
  const samples = Array.from({ length: 100 }, (_, i) => powerPylonLightFlash(i * 10));
  assert.equal(Math.max(...samples), 1);
  assert.equal(Math.min(...samples), 0);
  assert.equal(powerPylonLightFlash(250), powerPylonLightFlash(1250));
  assert.match(source('power-lines.js'), /setBlendMode\(Phaser\.BlendModes\.ADD\)/);
  assert.match(source('viewport-culling.js'), /'powerLineLightSprites'/);
  assert.doesNotMatch(source('day-night-lighting.js'), /powerLineLightSprites/, 'lamps take no night tint');
});

test('marker balls on the earth wire where a pylon span crosses: alternate colours, no more than 30 m apart', () => {
  assert.ok(POWER_LINE_MARKER_BALL.diameterM >= 0.6, 'at least 60 cm across');
  assert.equal(POWER_LINE_MARKER_BALL.maxSpacingM, 30);
  for (const metres of [40, 80, 100, 160, 200]) {
    const times = powerLineMarkerBallTimes(metres);
    const stops = [0, ...times, 1];
    for (let i = 1; i < stops.length; i++) assert.ok((stops[i] - stops[i - 1]) * metres <= 30 + 1e-9, `${metres} m`);
    assert.ok(times.every((t) => t > 0 && t < 1));
  }
  assert.deepEqual(powerLineMarkerBallTimes(80), [1 / 3, 2 / 3]);
  assert.match(source('power-lines.js'), /i % 2 \? 'power_marker_white' : 'power_marker_red'/);
});

// 跨10格以下的海域。而且可以上落斜坡 (Norton 2026-12-08)
test('a line crosses water no more than 10 tiles wide, a tower on each shore', () => {
  const { canPowerLineCrossWaterAt, POWER_LINE_MAX_WATER_TILES } = require('../power-lines.js');
  assert.equal(POWER_LINE_MAX_WATER_TILES, 10);
  const channel = (c0, c1, size = 30) => (r, c) => (r < 0 || c < 0 || r >= size || c >= size ? null : c >= c0 && c <= c1);
  const none = () => false;
  assert.ok(canPowerLineCrossWaterAt(3, 7, channel(5, 14), none), '10 wide');
  assert.ok(!canPowerLineCrossWaterAt(3, 7, channel(5, 15), none), '11 wide');
  assert.ok(!canPowerLineCrossWaterAt(3, 7, channel(5, 29), none), 'out to the edge of the map: open sea');
  assert.ok(canPowerLineCrossWaterAt(3, 2, channel(5, 14), none), 'land');
  // along a narrow river, no more than 10 tiles of line over the water
  const along = (r, c) => c === 6 && r <= 9;
  assert.ok(!canPowerLineCrossWaterAt(10, 6, channel(5, 7), along));
  assert.ok(canPowerLineCrossWaterAt(9, 6, channel(5, 7), (r, c) => c === 6 && r <= 8));
  // the layout: a tower on each shore, none on the water
  const water = new Set(['5:20', '5:21', '5:22', '5:23', '5:24', '5:25']);
  const line = row(5, 14, 31);
  const layout = planPowerLineLayout(line, (r, c) => water.has(`${r}:${c}`),
    { isShore: (r, c) => [[0, 1], [0, -1]].some(([dr, dc]) => water.has(`${r + dr}:${c + dc}`)) });
  const at = ids(layout);
  assert.ok(at.includes('5:19') && at.includes('5:26'), at.join(' '));
  assert.ok(!at.some((id) => water.has(id)));
  assert.ok(spans(layout).includes('5:19-5:26'), 'one span over the water');
  assert.match(source('tools.js'), /canPowerLineCrossWaterAt\(row, col,/);
  // up and down hills: a support stands on the middle of its tile's four corners
  assert.match(source('power-lines.js'), /\(g\.top\.y \+ g\.right\.y \+ g\.bottom\.y \+ g\.left\.y\) \/ 4/);
});

// 起左樓就唔要電線，執執佢吖 (Norton 2026-12-13): a player's city laid all over with line, roads and all
test('line laid over a whole road grid: no wire from every support to every other', () => {
  const N = 24;
  const tiles = [];
  const roads = new Set();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const id = `${r}:${c}`;
    if (r % 6 === 0 || c % 6 === 0) roads.add(id);
    if (roads.has(id) || (r + c) % 3 === 0) tiles.push(id);
  }
  const layout = planPowerLineLayout(tiles, (r, c) => roads.has(`${r}:${c}`));
  const length = ({ a, b }) => { const [r1, c1] = a.split(':').map(Number); const [r2, c2] = b.split(':').map(Number); return Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2)); };
  assert.ok(layout.spans.length < layout.supports.length * 3, `${layout.spans.length} spans for ${layout.supports.length} supports`);
  assert.ok(layout.spans.every((s) => length(s) <= 6), 'no span runs along the roads past a junction');
  // across a single road, and across a strait of 10 tiles, still one span
  assert.deepEqual(spans(planPowerLineLayout(row(3, 4, 6), (r, c) => c === 5)), ['3:4-3:6']);
  const strait = new Set(row(5, 20, 29));
  assert.ok(spans(planPowerLineLayout(row(5, 15, 34), (r, c) => strait.has(`${r}:${c}`),
    { isShore: (r, c) => strait.has(`${r}:${c + 1}`) || strait.has(`${r}:${c - 1}`) })).includes('5:19-5:30'));
});

test('once buildings stand beside a line, the line there comes down; out across open land it stays', () => {
  const { planPowerLineTidy } = require('../power-lines.js');
  // a town: road on row 10, buildings on rows 8-9 cols 10-19, a plant on 2:2; a line laid from the
  // plant across the fields (col 3, rows 3-7) and then along the town's back, row 7, cols 3-19
  const world = ({ buildings = [], roads = [], zones = [] } = {}) => {
    const b = new Set(buildings); const rd = new Set(roads); const z = new Set(zones);
    return { inside: (r, c) => r >= 0 && c >= 0 && r < 30 && c < 30, building: (r, c) => b.has(`${r}:${c}`),
      road: (r, c) => rd.has(`${r}:${c}`), zoned: (r, c) => z.has(`${r}:${c}`), emptyZone: (r, c) => z.has(`${r}:${c}`) && !b.has(`${r}:${c}`) };
  };
  const town = [...row(8, 10, 19), ...row(9, 10, 19), '2:2', '2:3', '1:2', '1:3'];
  const line = new Set([...col(3, 3, 6), ...row(7, 3, 19)]);
  const tidy = (lines, env) => planPowerLineTidy(lines, [...lines], env).sort();
  // the stretch along the buildings comes down (they touch, and carry the power on); the line over the
  // fields, the only way in from the plant, stays whole, its end at the town (7:10)
  const alongTown = row(7, 11, 19).sort();
  assert.deepEqual(tidy(line, world({ buildings: town, roads: row(10, 0, 29) })), alongTown);
  // a road from the plant to the town too: the line over the fields is not needed now, but it is open
  // land, and stays, its first tile at the plant (3:3), its crossing over the road (7:4), its end at the town
  const gone = tidy(line, world({ buildings: town, roads: [...row(10, 0, 29), ...col(4, 2, 9)] }));
  assert.deepEqual(gone, alongTown);
  // line on a road in the town comes down (the road carries the power); over a country road it stays
  const crossing = new Set(row(20, 2, 6));
  assert.deepEqual(tidy(crossing, world({ roads: col(4, 15, 25) })), []);
  const onRoad = new Set(row(10, 10, 19));
  assert.deepEqual(tidy(onRoad, world({ buildings: town, roads: row(10, 0, 29) })), row(10, 10, 19).sort());
  // an empty zone tile with only the line beside it keeps it, and so the zone its power
  const lot = new Set(['12:12', '12:13']);
  assert.deepEqual(tidy(lot, world({ buildings: ['11:12'], zones: ['13:12', '13:13', '12:14'] })), []);
  // a line that joins two parts of the town no road joins stays
  const bridge = new Set(['15:5']);
  assert.deepEqual(tidy(bridge, world({ buildings: ['15:4', '15:6'] })), []);
  // line all over a zoned block (rows 21-25, cols 21-25) inside a ring road, a few houses up: what is
  // left keeps every lot powered (a lot takes power from a conductor beside it), the rest comes down
  const ring = [...row(20, 20, 26), ...row(26, 20, 26), ...col(20, 21, 25), ...col(26, 21, 25)];
  const lots = [];
  for (let r = 21; r <= 25; r++) lots.push(...row(r, 21, 25));
  const houses = ['21:21', '21:22', '25:25'];
  const carpet = new Set([...ring, ...lots.filter((id) => !houses.includes(id))]);
  const env = world({ buildings: houses, roads: ring, zones: lots });
  const down = new Set(tidy(carpet, env));
  const conductor = (r, c) => (carpet.has(`${r}:${c}`) && !down.has(`${r}:${c}`)) || env.road(r, c) || env.building(r, c);
  assert.ok(down.size >= 20, `${down.size} of ${carpet.size} down`);
  assert.ok(ring.every((id) => down.has(id)), 'off the ring road');
  for (const id of lots) {
    const [r, c] = id.split(':').map(Number);
    assert.ok(conductor(r, c) || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => conductor(r + dr, c + dc)), `${id} keeps its power`);
  }
});

test('the game tidies line beside each new building before the grid is worked out', () => {
  assert.match(source('building-placement.js'), /removePowerLineAt\(scene, tileRow, tileCol\);\n\s*\}\);\n[^\n]*\n\s*if \(typeof queuePowerLineTidyAround === 'function'\) queuePowerLineTidyAround\(scene, row, col, footprintCols, footprintRows\);/);
  const grid = source('sim-infrastructure.js');
  const update = grid.slice(grid.indexOf('function updatePowerGrid('));
  assert.ok(update.indexOf('tidyPowerLines(scene)') > 0 && update.indexOf('tidyPowerLines(scene)') < update.indexOf('powerLineSet.has(nid)'));
  // a save loads its line before its buildings, which then ask for the tidy
  const save = source('save.js');
  assert.ok(save.indexOf("(save.powerLineSet  ?? []).forEach") < save.indexOf('rebuildSceneFromSave(scene, save);'));
});
