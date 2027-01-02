'use strict';

// 模組化貨櫃碼頭 in the city (port-estate-city.js): dragged out on the coast, built a phase at a time, lengthened, and drawn in layers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
function fnSource(file, name) {
  const s = source(file);
  const at = s.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `${file} ${name}`);
  return s.slice(at, s.indexOf('\n}', at) + 2);
}
const MAP = 64;
const SIDES = ['s', 'e', 'n', 'w'];

// A coast with the sea on `side`: land 20 tiles deep behind it, a road along the coast `back` tiles in.
function setup({ side = 's', rotation = 0, back = 9, budget = 1e6, beach = false } = {}) {
  const c = vm.createContext({ console, mapRotation: rotation, toasts: [], news: [], refreshed: [], sprites: new Map(), city: { year: 1, month: 1, budget } });
  vm.runInContext([
    'const window = globalThis; var BLEND_MODES = {};', source('map-utils.js'), source('constants.js'),
    `var heightMap, mapData, zoneMap = Array.from({ length: ${MAP} }, () => Array(${MAP}).fill(0)), buildingData = {}, bridgeMap = new Map(), powerLineSet = new Set();
     var ORIGIN_X = 0, ferryNetworkRevision = 0, offsetX = 0;`,
    source('port-estate.js'), source('tile-keys.js'), source('shun-tak.js'), source('airport-estate.js'), source('port-freight.js'), source('port-estate-city.js'),
    'const GROUND = 1, ROAD = 2, BEACH = 4, WATER = 5, HILL = 6, TILE_WIDTH = 100, TILE_HEIGHT = 50; var MAP_WIDTH = ' + MAP + ', MAP_HEIGHT = ' + MAP + ';',
    source('main.js').match(/const WORLD_LAYER_DEPTHS = \{[\s\S]*?\n\};/)[0],
    ...['getWorldDepth', 'isRoadLikeTile', 'isoToScreen'].map((f) => fnSource('main.js', f)),
    ...['getBuildingSortDepth', 'getBuildingAnchor'].map((f) => fnSource('building-placement.js', f)),
    fnSource('council-effects.js', 'getCityMonthIndex'),
  ].join('\n;\n'), c);
  Object.assign(c, {
    t: (key) => key, showToast: (text) => c.toasts.push(text), addCityNews: (text) => c.news.push(text),
    isInsideMap: (r, k) => r >= 0 && k >= 0 && r < MAP && k < MAP,
    isBridgeTile: () => false, isBridgeDeckTile: () => false, isSlopeTile: () => false, getTileHeight: (r, k) => c.heightMap[r]?.[k] ?? 0, getRoadSlopeKey: () => null,
    isSpecialBuildingUnlocked: () => true, spendBudget: (cost) => c.city.budget >= cost && (c.city.budget -= cost, true),
    setTileType: (scene, r, k, type) => { c.mapData[r][k] = type; }, refreshTileArea: (scene, r, k) => c.refreshed.push(`${r}:${k}`),
    getHarborRecordWaterSide: (r, k, record) => record.harborWaterSide, getSpecialBuildingModelBySpriteKey: (key) => c.PORT_BY_KEY.get(key), refreshInfrastructureEffects: () => {}, syncPortEstateSprite: () => {},
    placeSpriteBuilding: (scene, r, k, key, opts) => c.sprites.set(`${r}:${k}`, { mapRow: r, mapCol: k, ...opts }),
    removeBuilding: (scene, r, k, options) => {
      const record = c.buildingData[`${r}:${k}`];
      delete c.buildingData[`${r}:${k}`];
      if (record?.portEstate) c.onPortEstateModuleRemoved(scene, record, options);
    },
  });
  vm.runInContext('var specialBuildingModelMetadata = {}; var PORT_BY_KEY = new Map(PORT_ESTATE_MODELS.map((m) => [m.spriteKey, m]));', c);
  c.run = (code) => vm.runInContext(code, c);
  const [GROUND, WATER, ROAD, BEACH] = c.run('[GROUND, WATER, ROAD, BEACH]');
  // `inland`: tiles in from the shore, 0 the first of the land
  const inland = (r, k) => ({ s: 40 - r, n: r - 23, e: 40 - k, w: k - 23 }[side]);
  c.mapData = Array.from({ length: MAP }, (_, r) => Array.from({ length: MAP }, (_, k) => {
    const q = inland(r, k);
    return q < 0 ? WATER : q === 0 && beach ? BEACH : q === back ? ROAD : GROUND;
  }));
  c.heightMap = Array.from({ length: MAP }, () => Array(MAP).fill(0));
  c.at = (p, q) => ({ s: { row: 40 - q, col: p }, n: { row: 23 + q, col: p }, e: { row: p, col: 40 - q }, w: { row: p, col: 23 + q } }[side]);
  c.scene = { buildingSprites: new Map() };
  return c;
}
const kinds = (c, type) => Object.values(c.buildingData).filter((r) => r.type === type);

test('a rectangle on any coast is a port: its first phase paid for and built, the gate the one container_port', () => {
  for (const side of SIDES) {
    const c = setup({ side });
    const before = c.city.budget;
    assert.ok(c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8)), `${side}: ${c.toasts}`);
    assert.equal(c.city.portEstates.length, 1);
    const [estate] = c.city.portEstates;
    assert.equal(estate.sea, side);
    assert.equal(estate.built, 1);
    assert.equal(kinds(c, 'container_port').length, 1);
    assert.ok(kinds(c, 'container_port_module').length > 2);
    assert.ok(kinds(c, 'container_port_module').every((r) => r.landmarkWing), 'a port counts once');
    assert.equal(before - c.city.budget, c.getPortEstatePhaseCost(estate, 0));
    // every module on a lot of its own
    const tiles = new Set();
    for (const [id, r] of Object.entries(c.buildingData)) {
      const [row, col] = id.split(':').map(Number);
      for (let i = 0; i < r.footprintRows; i++) for (let j = 0; j < r.footprintCols; j++) {
        assert.ok(!tiles.has(`${row + i}:${col + j}`));
        tiles.add(`${row + i}:${col + j}`);
      }
    }
  }
});

test('it asks for open land and the sea: no house, road or hill is taken, and what stops it is said', () => {
  const c = setup();
  const why = () => c.getPortEstateDrag(c.at(20, 0), c.at(35, 8)).reason;
  assert.equal(why(), '');
  c.buildingData['36:25'] = { type: 'residential', footprintRows: 1, footprintCols: 1 };
  assert.match(why(), /樓/);
  delete c.buildingData['36:25'];
  c.heightMap[36][25] = 2;
  assert.match(why(), /高過海面/);
  c.heightMap[36][25] = 0;
  assert.match(c.getPortEstateDrag(c.at(20, 0), c.at(35, 10)).reason, /馬路/);
  assert.match(c.getPortEstateDrag(c.at(20, 0), c.at(25, 8)).reason, /最少/);
  assert.match(c.getPortEstateDrag(c.at(20, 2), c.at(35, 8)).reason, /海/);
  assert.equal(c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 10)), false);
  assert.equal(Object.keys(c.buildingData).length, 0);
  c.city.budget = 100;
  assert.equal(c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8)), false, 'paid when it is built');
});

test('the sea it takes is filled at a price, the beach before the quay dredged', () => {
  const c = setup({ beach: true });
  const WATER = c.run('WATER');
  const drag = c.getPortEstateDrag(c.at(20, -3), c.at(35, 8));
  assert.equal(drag.reason, '');
  assert.equal(drag.fill.length, 48);
  assert.equal(drag.cost, drag.first.cost + 48 * 500);
  c.commitPortEstateDrag(c.scene, c.at(20, -3), c.at(35, 8));
  assert.equal(c.mapData[43][25], c.run('GROUND'));
  const d = setup({ beach: true });
  d.commitPortEstateDrag(d.scene, d.at(20, 1), d.at(35, 8));
  assert.equal(d.mapData[40][25], WATER, 'ships come up to the quay');
});

test('the road outside the gate forks for the lorries, and is as it was when the port is gone', () => {
  for (const side of SIDES) {
    const c = setup({ side });
    c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8));
    const { road, inside } = [...c.getPortEstateGates().values()][0];
    assert.equal(c.mapData[road.row][road.col], c.run('ROAD'));
    assert.match(c.getRoadKey(road.row, road.col), /^road_t_/);
    assert.ok(c.refreshed.includes(`${road.row}:${road.col}`), 'drawn again');
    assert.ok(c.buildingData[c.getPortEstateGateId('port1')]);
    // a road on the far side too: a crossroads
    const far = { row: 2 * road.row - inside.row, col: 2 * road.col - inside.col };
    c.mapData[far.row][far.col] = c.run('ROAD');
    assert.equal(c.getRoadKey(road.row, road.col), 'road_cross');
    c.mapData[far.row][far.col] = c.run('GROUND');
    const [row, col] = c.getPortEstateGateId('port1').split(':').map(Number);
    c.removeBuilding(c.scene, row, col, {});
    assert.equal(Object.keys(c.buildingData).length, 0, 'the whole port goes with its gate');
    assert.equal(c.city.portEstates.length, 0);
    assert.match(c.getRoadKey(road.row, road.col), /^road_straight_/);
  }
});

test('the quay meets the sea with no bank before its wall, and the bank is back when it is gone', () => {
  for (const side of SIDES) for (const rotation of [0, 1, 2, 3]) {
    const c = setup({ side, rotation });
    c.isHarborFrontageTile = () => false;
    c.isOnMapEdge = () => false;
    const keys = () => [20, 27, 31, 40].map((p) => { const { row, col } = c.at(p, -1); return c.run(`getWaterPatternKey(${row}, ${col})`); });
    const bare = keys();
    assert.ok(bare.every((key) => key === bare[0] && key !== 'water_full'), 'a bank all along');
    assert.ok(c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8)));
    assert.ok(c.refreshed.includes(Object.values(c.at(20, -1)).join(':')), 'drawn again');
    const quays = c.run('[...getPortEstateQuayFront().keys()]').length;
    assert.ok(quays >= 4, 'the first phase has a quay');
    const along = Array.from({ length: 16 }, (_, i) => { const { row, col } = c.at(20 + i, -1); return c.run(`getWaterPatternKey(${row}, ${col})`); });
    assert.equal(along.filter((key) => key === 'water_full').length, quays, 'no bank before what is built, only there');
    assert.equal(keys()[3], bare[3], 'the shore beyond is as it was');
    const [row, col] = c.getPortEstateGateId('port1').split(':').map(Number);
    c.removeBuilding(c.scene, row, col, {});
    assert.deepEqual(keys(), bare);
  }
});

test('two lanes side by side outside the gate are a junction there', () => {
  const c = setup();
  for (let k = 0; k < MAP; k++) c.mapData[30][k] = c.run('ROAD');
  c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8));
  const { road } = [...c.getPortEstateGates().values()][0];
  assert.equal(c.getRoadCarriagewayBand(road.row, road.col), null);
  assert.ok(c.getRoadCarriagewayBand(road.row, road.col + 5));
});

test('a drag beside a port lengthens it: one quay, one gate, one colour of crane', () => {
  for (const side of SIDES) for (const far of [true, false]) {
    const c = setup({ side });
    c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8));
    // (dragged a tile out of line: it is laid on the port's own quay)
    assert.ok(c.commitPortEstateDrag(c.scene, c.at(far ? 37 : 1, 1), c.at(far ? 53 : 18, 8)), `${side}: ${c.toasts}`);
    const [root, more] = c.city.portEstates;
    assert.equal(more.joins, root.id);
    assert.equal(more.crane, root.crane);
    assert.equal(kinds(c, 'container_port').length, 1);
    const quay = c.getPortEstateQuay(root);
    assert.equal(quay.length, far ? 34 : 35);
    assert.equal(c.getPortEstateBerthLots(root).length, 2);
    // the phase first built is the one beside the old port
    const estate = c.getPortEstateFrame(root, root.sea);
    const near = Object.entries(c.buildingData).filter(([, r]) => r.portEstate === more.id).map(([id, r]) => {
      const [row, col] = id.split(':').map(Number);
      return c.getPortEstateLotMiddle(root, { row, col, rows: r.footprintRows, cols: r.footprintCols });
    });
    assert.ok(near.every((p) => p < 0 || p > estate.length));
    assert.ok(near.some((p) => (p < 0 ? -p : p - estate.length) < 4), 'built out from the old quay');
    // another port elsewhere has the other cranes
    assert.equal(c.getNextPortEstateCrane(), 'navy');
  }
});

test('a phase a month while the cargo needs it, if the treasury can pay', () => {
  const c = setup();
  c.commitPortEstateDrag(c.scene, c.at(10, 0), c.at(45, 8));
  const [estate] = c.city.portEstates;
  const { phases } = c.getPortEstatePlan(estate);
  assert.ok(phases > 2);
  let share = 0.5;
  c.getPortFreightState = () => ({ ports: [{ estate: 'port1', capacity: 1000, source: 1000 * share }] });
  c.growPortEstates(c.scene);
  c.city.month += 1;
  assert.equal(c.growPortEstates(c.scene), 0, 'half empty');
  share = 0.7;
  assert.equal(c.growPortEstates(c.scene), 1);
  assert.equal(c.growPortEstates(c.scene), 0, 'one a month');
  c.city.month += 1;
  c.city.budget = 10;
  assert.equal(c.growPortEstates(c.scene), 0);
  assert.match(c.toasts.at(-1), /庫房/);
  c.city.budget = 1e6;
  const teu = c.summarizePortEstateCity(estate).teu;
  for (let i = 0; i < 20; i++) { c.city.month += 1; c.growPortEstates(c.scene); }
  assert.equal(estate.built, phases);
  assert.ok(c.summarizePortEstateCity(estate).teu > teu);
  assert.equal(c.summarizePortEstateCity(estate).next, null);
});

test('its cargo goes by its one gate, as much as its cranes and stacks can handle', () => {
  const c = setup();
  c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(35, 8));
  const freight = c.getPortEstateFreight('port1');
  const { road } = [...c.getPortEstateGates().values()][0];
  assert.deepEqual([...freight.gates].map((g) => [...g]), [[road.row, road.col]]);
  const state = c.computePortFreightState({ width: MAP, height: MAP, isRoad: (r, k) => c.mapData[r][k] === c.run('ROAD'),
    ports: [{ id: 'x', row: 0, col: 0, rows: 3, cols: 4, active: true, ...freight }], connections: [{ row: 31, col: 0, lanes: 9 }] });
  assert.equal(state.ports[0].estate, 'port1');
  assert.equal(state.ports[0].capacity, c.summarizePortEstateCity(c.city.portEstates[0]).teu);
});

// Norton 2027-01-02: 「呢度應該貨櫃在鷹架前面吧」 - seen from the land the stacks stand before the cranes, from the sea behind them.
test('from the land the containers are drawn over the cranes, from the sea the cranes over the containers; the ship between frame and boom', () => {
  for (const side of SIDES) for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup({ side, rotation });
    c.commitPortEstateDrag(c.scene, c.at(20, 0), c.at(43, 8));
    const [estate] = c.city.portEstates;
    estate.built = c.getPortEstatePlan(estate).phases;
    const frame = c.getPortEstateFrame(estate, side);
    const depth = (m, layer) => {
      const lot = c.getPortEstateLot(frame, m);
      const anchor = c.getBuildingAnchor(lot.row, lot.col, lot.cols, lot.rows);
      return c.getPortEstatePartDepth({ portLayer: layer, portEstate: estate.id }, anchor.y, lot.cols, lot.rows, 0);
    };
    const view = c.getShunTakView(side);
    const fromSea = view === 'a' || view === 'b';
    const modules = c.getPortEstatePlan(estate).modules;
    const quays = modules.filter((m) => m.kind === 'quay');
    const stacks = modules.filter((m) => c.isPortEstateYard(m.kind));
    assert.ok(quays.length > 3 && stacks.length);
    quays.forEach((quay) => stacks.forEach((stack) => {
      if (Math.abs(quay.p - stack.p) >= 4) return;       // (beside it on the screen)
      const [crane, boxes] = [depth(quay, 'f'), depth(stack, 'u')];
      assert.ok(fromSea ? crane > boxes : boxes > crane, `${side} turn ${rotation} view ${view}: crane ${crane} boxes ${boxes}`);
    }));
    // the ground is under everything that stands, and under the lorries
    const standing = Math.min(...modules.map((m) => depth(m, 'u')));
    modules.forEach((m) => assert.ok(depth(m, 'g') < standing && depth(m, 'g') > c.getWorldDepth('object') - 0.5));
    if (!fromSea) return;
    // she lies along the quay: over its frames, under its booms
    const middle = c.getPortEstateTile(frame, frame.length / 2 - 0.5, -1.83);
    const end = c.getPortEstateTile(frame, frame.length / 2 - 0.5 + 8.35, -1.83);
    const reach = Math.abs(c.isoToScreen(end.col, end.row).y - c.isoToScreen(middle.col, middle.row).y);
    const ship = c.getWorldDepth('object', c.isoToScreen(middle.col, middle.row).y + 25 + reach);
    quays.forEach((quay) => assert.ok(depth(quay, 'b') > ship, 'booms over her'));
  }
});

test('the layers a module has, by the way it is seen', () => {
  const c = setup();
  const estate = { crane: 'navy' };
  const parts = (kind, view, down) => ({ ...c.getPortEstatePartKeys({ portModule: kind }, estate, view, down) });
  assert.deepEqual(parts('yard', 'a', false), { g: 'port_yard_g_a' });
  assert.deepEqual(parts('quay', 'a', true), { g: 'port_quay_g_a', f: 'port_cranenavydown_u_a', b: 'port_cranenavydown_b_a' });
  assert.deepEqual(parts('quay', 'c', true), { g: 'port_quay_g_c', f: 'port_cranenavydown_u_c' });
  assert.deepEqual(parts('quay', 'b', false), { g: 'port_quay_g_b', f: 'port_cranenavyup_u_b' });
  assert.deepEqual(parts('lane', 'd', false), {});
  for (const view of 'abcd') for (const down of [true, false]) for (const kind of Object.keys(c.run('PORT_ESTATE_MODULE_ART'))) {
    Object.values(parts(kind, view, down)).forEach((key) => assert.ok(c.PORT_BY_KEY.has(key), key));
  }
});

test('a saved old port becomes one in modules where there is room, no smaller than it was; else it stays', () => {
  for (const side of SIDES) {
    const c = setup({ side });
    const old = { s: [35, 30], n: [23, 30], e: [30, 35], w: [30, 23] }[side];
    c.buildingData[old.join(':')] = { type: 'container_port', harborWaterSide: side, footprintRows: 6, footprintCols: 6 };
    assert.equal(c.convertLegacyPorts(c.scene), 1, side);
    assert.equal(kinds(c, 'container_port').length, 1);
    assert.ok(kinds(c, 'container_port')[0].portEstate);
    assert.equal(c.summarizePortEstateCity(c.city.portEstates[0]).teu, 4000);
    assert.equal(c.city.budget, 1e6, 'free');
    assert.equal(c.convertLegacyPorts(c.scene), 0);
  }
  const c = setup({ back: 6 });                              // a road right behind it: no room
  c.buildingData['35:30'] = { type: 'container_port', harborWaterSide: 's', footprintRows: 6, footprintCols: 6 };
  assert.equal(c.convertLegacyPorts(c.scene), 0);
  assert.ok(!c.buildingData['35:30'].portEstate);
});

test('saved ports are read back whole, and nonsense dropped', () => {
  const c = setup();
  const good = { id: 'port1', row: 32, col: 20, rows: 9, cols: 16, sea: 's', mouth: 6, crane: 'navy', built: 2, lastBuildMonth: 14 };
  const join = { id: 'port2', row: 32, col: 36, rows: 9, cols: 8, sea: 's', mouth: null, crane: 'navy', built: 1, lastBuildMonth: 15, joins: 'port1', near: 'low' };
  c.city.portEstates = JSON.parse(JSON.stringify([good, join, { id: 'x' }, { ...join, id: 'port3', joins: 'port9' }]));
  assert.deepEqual(JSON.parse(JSON.stringify(c.getPortEstates())), [good, join]);
});
