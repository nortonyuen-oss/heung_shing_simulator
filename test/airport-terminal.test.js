'use strict';

// 機場客運大樓 (airport expansion phase 1): a 6x6 terminal beside the airport. It is square because
// building sprites do not turn with the map; each one lifts every route's daily-flight cap.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const air = require('../airport-routes.js');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const T = air.AIRPORT_TUNING;

test('terminal: each terminal beside the airport lifts every route by the same step', () => {
  assert.equal(air.getAirportMaxDaily(0), T.maxDaily);
  assert.equal(air.getAirportMaxDaily(1), T.maxDaily + T.terminalDailyBonus);
  assert.equal(air.getAirportMaxDaily(2), T.maxDaily + 2 * T.terminalDailyBonus);
  assert.equal(air.getAirportMaxDaily(-3), T.maxDaily, 'never below the airport\'s own cap');
  assert.equal(air.getAirportMaxDaily('x'), T.maxDaily);
});

test('terminal: saved routes are cut to the cap that stands, and kept when a terminal raises it', () => {
  const raw = { routes: { taipei: 99, tokyo: 11, manila: 3 }, curfew: false };
  assert.deepEqual(air.normalizeAirportRoutes(raw).routes, { taipei: T.maxDaily, tokyo: T.maxDaily, manila: 3 });
  const lifted = air.getAirportMaxDaily(1);
  assert.deepEqual(air.normalizeAirportRoutes(raw, lifted).routes, { taipei: lifted, tokyo: 11, manila: 3 });
  assert.ok(11 <= lifted);
});

test('terminal: more daily flights mean more seats, passengers (given demand) and cost', () => {
  const city = { population: 400000, visitors: 80000, appeal: 80 };
  const a = air.computeAirportState({ routes: { london: T.maxDaily } }, city);
  const b = air.computeAirportState({ routes: { london: air.getAirportMaxDaily(2) } }, city);
  assert.ok(b.routes[0].seats > a.routes[0].seats);
  assert.ok(b.cost > a.cost);
});

test('terminal: registered as a 6x6 special building, only after the airport, at most two', () => {
  const c = read('constants.js');
  assert.match(c, /SPECIAL_BUILDING_MODELS\.airport_terminal = \{[^}]*footprintCols: 6,[^}]*footprintRows: 6,/s);
  assert.match(c, /airport_terminal:\s+\{ requiresBuildingType: 'airport', hideUntilApproved: true, maxCount: 2 \}/);
  assert.match(c, /airport_terminal:\s+60000,/);
  assert.match(c, /airport_terminal:\s+\{\s*attractivenessBonus/);
  assert.match(read('tools.js'), /'airport-terminal':\s+'airport_terminal'/);
  assert.match(read('index.html'), /data-tool="airport-terminal" hidden/);
});

test('terminal: the art is a real 6x6 isometric diamond on disk', () => {
  const file = path.join(ROOT, 'Models/airPort/terminal/6x6/airportTerminal6-01.png');
  const buf = fs.readFileSync(file);
  assert.equal(buf.subarray(1, 4).toString(), 'PNG');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  // a 6x6 lot is (6+6) half tiles wide; the painted tile is 131.2px, so 787px, and the roofs rise above the diamond
  assert.ok(Math.abs(width - 12 * 65.6) <= 4, `width ${width}`);
  assert.ok(height >= 6 * 34 * 2 && height <= 6 * 34 * 2 + 40, `height ${height}`);
});

test('terminal: named in all three languages, and its tool row and mobile tool exist', () => {
  const i18n = read('i18n.js');
  ['toolRow.airportTerminal', 'toolRow.airportTerminalDesc', 'building.airportTerminal'].forEach((key) => {
    const hits = i18n.split(`'${key}':`).length - 1;
    assert.equal(hits, 3, `${key} in en, zhHant and ja`);
  });
  assert.match(read('main.js'), /airport_terminal: 'building\.airportTerminal'/);
  assert.match(read('tool-menu.js'), /tool === 'airport-terminal'/);
});

test('terminal: each terminal brings its own gates, and the daily flights call for them in turn', () => {
  assert.equal(T.terminalGates, 4);
  assert.equal(air.getAirportGateCapForFlights(100), T.gates, 'without a terminal: the airport\'s six');
  assert.equal(air.getAirportGateCapForFlights(100, T, 1), T.gates + T.terminalGates);
  assert.equal(air.getAirportGateCapForFlights(100, T, 2), T.gates + 2 * T.terminalGates);
  assert.equal(air.getAirportGateCapForFlights(7, T, 2), Math.ceil(7 / T.flightsPerGate), 'few flights use few gates');
  assert.equal(air.getAirportGateCapForFlights(0, T, 2), 0);
});

test('terminal: only two places, in line with the airport terminal, beyond either end of it', () => {
  const lot = { row: 40, col: 80, rows: 12, cols: 12 };
  assert.deepEqual(air.getAirportTerminalSlots(lot), [{ row: 52, col: 80 }, { row: 34, col: 80 }]);
  assert.equal(air.isAirportTerminalSlot(lot, 52, 80), true);
  assert.equal(air.isAirportTerminalSlot(lot, 34, 80), true);
  assert.equal(air.isAirportTerminalSlot(lot, 52, 83), false, 'off the line');
  assert.equal(air.isAirportTerminalSlot(lot, 53, 80), false);
  assert.deepEqual(air.getAirportTerminalSlots(null), []);
  // both are clear of the airport's own 12x12 and of each other
  const spans = air.getAirportTerminalSlots(lot).map((s) => [s.row, s.row + 5]);
  spans.forEach(([from, to]) => assert.ok(to < 40 || from >= 52));
  // and the placement rule is wired into the quote, the hover preview and every language
  assert.match(read('tools.js'), /buildingType === 'airport_terminal' && typeof whyNotAirportTerminal/);
  assert.match(read('placement-previews.js'), /selectedTool === 'airport-terminal' && typeof whyNotAirportTerminal/);
  const i18n = read('i18n.js');
  ['airport.terminal.needsAirport', 'airport.terminal.slot', 'airport.terminal.blocked'].forEach((key) => {
    assert.equal(i18n.split(`'${key}':`).length - 1, 3, key);
  });
});

test('a terminal has art in every view, so it can be built in any', () => {
  const { isAirportTerminalViewAligned } = require('../airport-routes.js');
  assert.deepEqual([0, 1, 2, 3].map(isAirportTerminalViewAligned), [true, true, true, true]);
});

test('rotation art: a model per view is found by sprite key, and none by default', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const src = fs.readFileSync(require('node:path').join(__dirname, '..', 'constants.js'), 'utf8');
  assert.match(src, /const SPECIAL_BUILDING_ROTATION_MODELS = \{/);
  assert.match(src, /function getSpecialBuildingRotationModel/);
  assert.ok(fs.existsSync(require('node:path').join(__dirname, '..', 'building-rotation-art.js')));
});

test('rotation art: the four airport pictures and the terminal\'s four exist, at the sizes the lots expect', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const size = (file) => { const b = fs.readFileSync(path.join(ROOT, file)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (let i = 0; i < 4; i++) assert.deepEqual(size(`Models/airPort/12x12/airport12-rot${i}.png`), [2048, 1024]);
  [0, 1, 2, 3].forEach((i) => assert.deepEqual(size(`Models/airPort/terminal/6x6/airportTerminal6-rot${i}.png`), [787, 409]));
});

test('night lights: every rotation picture of the airport and the terminal has its own light profile', () => {
  const src = read('building-lighting.js');
  for (let i = 0; i < 4; i++) {
    assert.match(src, new RegExp(`airport_12x12_rot${i}: makeBuildingLightProfile`));
    assert.match(src, new RegExp(`airport_terminal_6x6_rot${i}: makeBuildingLightProfile`));
  }
});

test('second runway: two lots on the runway side, +2 flights a section, art for every rotation', () => {
  const lot = { row: 40, col: 80, rows: 12, cols: 12 };
  assert.deepEqual(air.getAirportRunwaySlots(lot), [{ row: 40, col: 74 }, { row: 46, col: 74 }]);
  assert.equal(air.isAirportRunwaySlot(lot, 46, 74), true);
  assert.equal(air.isAirportRunwaySlot(lot, 47, 74), false);
  assert.equal(air.getAirportMaxDaily(0, 2), 14);
  assert.equal(air.getAirportMaxDaily(2, 2), 18);
  const fs = require('node:fs');
  for (let i = 0; i < 4; i++) assert.ok(fs.existsSync(path.join(ROOT, `Models/airPort/runway/6x6/airportRunway6-rot${i}.png`)));
  assert.match(read('building-lighting.js'), /airport_runway_6x6_rot3: makeBuildingLightProfile/);
});

// Norton 2026-12-20 (a phone, the browser game): 航廈角度冇跟地圖變. The browser fetches building art on
// demand, and a map turn whose picture was not yet in left the terminal in its old view for good, while
// its planes parked at the new view's gates.
test('rotation art in the browser: a turn whose picture is not loaded fetches it, then turns the building', () => {
  const vm = require('node:vm');
  const loaded = new Set(['airport_terminal_6x6_rot0']);
  const requests = [];
  const sprite = { active: true, textureKey: 'airport_terminal_6x6_rot0', setTexture(key) { this.textureKey = key; },
    setOrigin() {}, setScale() {} };
  const context = vm.createContext({
    mapRotation: 3,
    buildingData: { '40:40': { type: 'airport_terminal', spriteKey: 'airport_terminal_6x6_rot0' } },
    SPECIAL_BUILDING_MODELS: { airport_terminal: { spriteKey: 'airport_terminal_6x6', path: 'plain.png' } },
    SPECIAL_BUILDING_ROTATION_MODELS: { airport_terminal: {
      3: { spriteKey: 'airport_terminal_6x6_rot0', path: 'rot0.png' },
      0: { spriteKey: 'airport_terminal_6x6_rot1', path: 'rot1.png' },
      1: { spriteKey: 'airport_terminal_6x6_rot2', path: 'rot2.png' },
      2: { spriteKey: 'airport_terminal_6x6_rot3', path: 'rot3.png' },
    } },
    getSpecialBuildingRotationModel: (type, rotation) => context.SPECIAL_BUILDING_ROTATION_MODELS[type][((rotation % 4) + 4) % 4],
    getFixedBuildingTextureKey: (model) => model.spriteKey,
    getFixedBuildingModelLoadPath: (model) => model.path,
    specialBuildingModelMetadata: {},
    requestZoneModelTexture: (scene, model, callback, options) => { requests.push({ model, callback, options }); return false; },
    positionBuilding: () => {},
    markBuildingNightArtDirty: () => {},
  });
  vm.runInContext(read('building-rotation-art.js'), context);
  const scene = { buildingSprites: new Map([['40:40', sprite]]), textures: { exists: (key) => loaded.has(key) } };

  context.mapRotation = 0;
  context.refreshBuildingRotationArtSprites(scene);
  assert.equal(requests.length, 1, 'the new view\'s picture is fetched');
  assert.equal(requests[0].model.key, 'airport_terminal_6x6_rot1');
  assert.equal(requests[0].model.path, 'rot1.png');
  assert.equal(requests[0].options.persistent, true, 'a standing building keeps asking until it comes');
  assert.equal(sprite.textureKey, 'airport_terminal_6x6_rot0', 'not turned before its picture is in');
  context.refreshBuildingRotationArtSprites(scene);
  assert.equal(requests.length, 1, 'asked for once');

  loaded.add('airport_terminal_6x6_rot1');
  requests[0].callback(true);
  assert.equal(sprite.textureKey, 'airport_terminal_6x6_rot1', 'turned once the picture arrives');
  assert.equal(context.buildingData['40:40'].spriteKey, 'airport_terminal_6x6_rot1');
});

test('rotation art in the browser: a picture that arrives after the map has turned on stays unused', () => {
  const src = read('building-rotation-art.js');
  assert.match(src, /requestZoneModelTexture\(scene, \{ key: textureKey, path: getFixedBuildingModelLoadPath\(model\) \}/);
  assert.match(src, /if \(loaded && sprite\.active\) refreshBuildingRotationArtSprites\(scene\)/,
    'the arrival re-reads the current view rather than forcing the picture it asked for');
});
