'use strict';

// 起地標時轉方向 (landmark-facing.js) and the half-transparent building (placement-ghost.js), Norton 2027-01-02.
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
  return s.slice(at, s.indexOf('\n}', at) + 2);
}
const SIZE = 64;
function setup({ rotation = 0, roads = [], blocked = [] } = {}) {
  const c = vm.createContext({
    console, MAP_WIDTH: SIZE, MAP_HEIGHT: SIZE, ORIGIN_X: 0, TILE_WIDTH: 100, TILE_HEIGHT: 50, mapRotation: rotation, ROAD: 2, WATER: 5,
    mapData: Array.from({ length: SIZE }, () => Array(SIZE).fill(1)), buildingData: {}, selectedTool: '', toasts: [], removed: [], put: [],
  });
  roads.forEach(([r, k]) => { c.mapData[r][k] = 2; });
  c.blocked = new Set(blocked);
  vm.runInContext(`
    const isInsideMap = (r, k) => r >= 0 && k >= 0 && r < ${SIZE} && k < ${SIZE}, getTileId = (r, k) => r + ':' + k;
    const t = (key) => key, showToast = (text) => toasts.push(text);
    const TOUCH_BUILDING_TYPES = { 'grand-temple': 'grand_temple', university: 'university', 'legislative-council': 'legislative_council', 'shun-tak-centre': 'shun_tak_centre', 'murray-house': 'murray_house', harbor: 'container_port' };
    const scene = { buildingSprites: new Map(), textures: { exists: () => true }, input: { activePointer: { downTime: 1 } } };
    const getFootprintTiles = (r, k, cols, rows) => Array.from({ length: cols * rows }, (_, i) => [r + Math.floor(i / cols), k + i % cols]);
    const canPlaceBuildingFootprint = (r, k, cols, rows) => getFootprintTiles(r, k, cols, rows).every(([a, b]) => isInsideMap(a, b) && mapData[a][b] === 1 && !blocked.has(getTileId(a, b)) && !scene.buildingSprites.has(getTileId(a, b)));
    const getSpecialBuildingModelBySpriteKey = (key) => ({ spriteKey: key, path: key + '.png', ...(key.startsWith('murray_house') ? { footprintCols: 2, footprintRows: 2 } : {}) }), specialBuildingModelMetadata = {};
    const removeBuilding = (s, r, k) => {
      const main = scene.buildingSprites.get(getTileId(r, k)), record = buildingData[getTileId(main.mapRow, main.mapCol)];
      const lot = record.landmarkLot || record.shunTakLot;
      Object.keys(buildingData).filter((id) => id === getTileId(r, k) || (lot && (buildingData[id].landmarkLot || buildingData[id].shunTakLot) === lot)).forEach((id) => { removed.push(id); delete buildingData[id]; });
      [...scene.buildingSprites].forEach(([id, sprite]) => { if (!buildingData[getTileId(sprite.mapRow, sprite.mapCol)]) scene.buildingSprites.delete(id); });
    };
    const placeSpriteBuilding = (s, r, k, key, opts) => {
      const sprite = { mapRow: r, mapCol: k, active: true };
      getFootprintTiles(r, k, opts.footprintCols || 4, opts.footprintRows || 4).forEach(([a, b]) => scene.buildingSprites.set(getTileId(a, b), sprite));
      put.push([r, k, key]);
    };
    let footballStadiumStamp = '', legislativeCouncilStamp = '';
    ${fnSource('main.js', 'isoToScreen')}
  `, c);
  ['shun-tak.js', 'landmark-lots.js', 'landmark-facing.js'].forEach((file) => vm.runInContext(source(file), c));
  return c;
}
const run = (c, code) => vm.runInContext(code, c);

test('one in hand has its front to the road along it on a side the viewer sees, else as it was drawn; R takes it round', () => {
  const plain = setup();
  assert.equal(run(plain, "getShunTakView(getLandmarkFacingPlan('grand_temple', 20, 20).facing)"), 'a');
  assert.equal(run(plain, "getShunTakView(getLandmarkFacingPlan('legislative_council', 20, 20).facing)"), 'b');
  const facing = {};
  for (const [name, roads] of Object.entries({
    right: [20, 21, 22, 23].map((r) => [r, 24]), left: [20, 21, 22, 23].map((k) => [24, k]), behind: [20, 21, 22, 23].map((k) => [19, k]), halfRight: [[20, 24], [21, 24]],
  })) facing[name] = run(setup({ roads }), "getLandmarkFacingPlan('grand_temple', 20, 20).facing");
  assert.deepEqual(facing, { right: 'e', left: 's', behind: 's', halfRight: 'e' });
  const c = setup();
  const seen = [0, 1, 2, 3, 4].map(() => run(c, "turnLandmarkInHand('grand_temple', 20, 20)"));
  assert.deepEqual(seen, ['w', 'n', 'e', 's', 'w']);
  assert.equal(run(c, "getLandmarkFacingPlan('grand_temple', 5, 5).facing"), 'w', 'wherever it goes');
  assert.equal(run(c, "getLandmarkFacingPlan('university', 5, 5).facing"), 's', 'and no other');
  // those in pieces too
  run(c, "turnLandmarkInHand('murray_house', 20, 20)");
  assert.equal(run(c, "getLandmarkLotPlan('murray_house', 20, 20).facing"), run(c, "getLandmarkFacingChoice('murray_house')"));
  run(c, "turnLandmarkInHand('shun_tak_centre', 20, 20)");
  assert.equal(run(c, "getShunTakPlan(20, 20).facing"), run(c, "getLandmarkFacingChoice('shun_tak_centre')"));
});

test('each way the front looks is its own picture at each turn of the map, its lot lying with it', () => {
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup({ rotation });
    const keys = ['n', 'e', 's', 'w'].map((facing) => run(c, `getLandmarkViewKey('university', 'university_6x6_alt_c', '${facing}')`));
    assert.deepEqual([...keys].sort(), ['university_6x6_alt', 'university_6x6_alt_b', 'university_6x6_alt_c', 'university_6x6_alt_d']);
    assert.deepEqual({ ...run(c, "getTurnableLandmarkFootprint('football_stadium', 'n')") }, { footprintCols: 10, footprintRows: 13 });
    assert.deepEqual({ ...run(c, "getTurnableLandmarkFootprint('legislative_council', 'e')") }, { footprintCols: 3, footprintRows: 4 });
  }
});

test('a standing one is turned where it stands: a square one at once, an oblong one where the ground is clear, its name and age kept', () => {
  const c = setup();
  run(c, `placeSpriteBuilding(scene, 10, 10, 'grand_temple_4x4', { footprintCols: 4, footprintRows: 4 });
    buildingData['10:10'] = { type: 'grand_temple', spriteKey: 'grand_temple_4x4', footprintCols: 4, footprintRows: 4, name: '寶寺', age: 7 };
    found = findTurnableLandmark(scene, 12, 13);`);
  assert.equal(c.found.facing, 's', 'as it was drawn');
  assert.equal(run(c, 'turnStandingLandmark(scene, found)'), true);
  assert.equal(c.buildingData['10:10'].facing, 'w');
  assert.equal(c.removed.length, 0);

  // 立法局大樓, four by three: east takes three by four
  run(c, `placeSpriteBuilding(scene, 30, 30, 'legislative_council_4x3_b', { footprintCols: 3, footprintRows: 4 });
    buildingData['30:30'] = { type: 'legislative_council', spriteKey: 'legislative_council_4x3_b', footprintCols: 3, footprintRows: 4, name: '舊高院', age: 9 };`);
  assert.equal(run(c, 'turnStandingLandmark(scene, findTurnableLandmark(scene, 31, 31))'), true);
  const council = c.buildingData['30:30'];
  assert.deepEqual([council.facing, council.footprintCols, council.footprintRows, council.spriteKey, council.name, council.age], ['s', 4, 3, 'legislative_council_4x3_a', '舊高院', 9]);
  // hemmed in, it goes half round
  c.blocked.add('33:31');
  assert.equal(run(c, 'turnStandingLandmark(scene, findTurnableLandmark(scene, 31, 31))'), true);
  assert.equal(c.buildingData['30:30'].facing, 'n');
  assert.equal(c.buildingData['30:30'].footprintCols, 4);

  // 美利樓, in two pieces
  run(c, "placeLandmarkLot(scene, 'murray_house', 40, 40, 's'); Object.values(buildingData).filter((r) => r.type === 'murray_house' && !r.landmarkWing)[0].name = '美利';");
  assert.equal(run(c, 'turnStandingLandmark(scene, findTurnableLandmark(scene, 40, 42))'), true);
  const pieces = Object.values(c.buildingData).filter((r) => r.type === 'murray_house');
  assert.equal(pieces.length, 2);
  assert.deepEqual(pieces.map((r) => [r.landmarkFacing, r.landmarkLot]), [['w', '40:40'], ['w', '40:40']]);
  assert.deepEqual(pieces.map((r) => r.name), pieces.map((r) => (r.landmarkWing ? undefined : '美利')));
});

test('its tool turns a standing one once a press, and not by the press that put it up', () => {
  const c = setup();
  run(c, "selectedTool = 'grand-temple'");
  assert.equal(run(c, 'turnPressedLandmark(scene, 10, 10)'), false, 'nothing there: it is built');
  run(c, `placeSpriteBuilding(scene, 10, 10, 'grand_temple_4x4', { footprintCols: 4, footprintRows: 4 });
    buildingData['10:10'] = { type: 'grand_temple', spriteKey: 'grand_temple_4x4', footprintCols: 4, footprintRows: 4, facing: 's' };`);
  const press = (time, row, col) => { c.time = time; run(c, 'scene.input.activePointer.downTime = time'); return run(c, `turnPressedLandmark(scene, ${row}, ${col})`); };
  assert.equal(press(1, 10, 11), true); assert.equal(c.buildingData['10:10'].facing, 's', 'the pointer dragged on over it');
  assert.equal(press(2, 11, 11), true); assert.equal(press(2, 12, 12), true); assert.equal(c.buildingData['10:10'].facing, 'w');
  assert.equal(press(3, 11, 11), true); assert.equal(c.buildingData['10:10'].facing, 'n');
  run(c, "selectedTool = 'university'");
  assert.equal(press(4, 11, 11), false, 'another tool is for building');
});

test('old lots and the buildings turned by the shore are not turned; the pictures and nights of every side are there', () => {
  const c = setup();
  assert.equal(run(c, "isTurnableLandmark('macau_terminal') || isTurnableLandmark('ocean_terminal') || isTurnableLandmark('container_port') || isTurnableLandmark('space_museum')"), false);
  run(c, `placeSpriteBuilding(scene, 10, 10, 'grand_temple_3x3', { footprintCols: 3, footprintRows: 3 });
    buildingData['10:10'] = { type: 'grand_temple', spriteKey: 'grand_temple_3x3', footprintCols: 3, footprintRows: 3 };`);
  assert.equal(run(c, 'findTurnableLandmark(scene, 11, 11)'), null);

  const k = vm.createContext({});
  vm.runInContext(source('constants.js'), k);
  const nights = ['grandTemple', 'civicLandmarks', 'footballStadium', 'legislativeCouncil'].flatMap((dir) => fs.readdirSync(path.join(ROOT, 'scripts/source-art', dir, 'night')));
  for (const [type, expected] of Object.entries({ grand_temple: 4, exhibition_center: 4, hospital: 4, university: 8, legislative_council: 4, football_stadium: 8 })) {
    const get = ['hospital', 'university', 'legislative_council'].includes(type) ? 'getServiceBuildingModelsWithLegacy' : 'getAllSpecialBuildingModels';
    const models = [...vm.runInContext(`${get}('${type}')`, k)].filter((m) => !m.legacy && !/_(3x3|4x4|2x2)(_alt)?$/.test(m.spriteKey.replace('grand_temple_4x4', 'temple')));
    assert.equal(models.length, expected, `${type}: ${models.map((m) => m.spriteKey)}`);
    for (const m of models) {
      assert.ok(fs.existsSync(path.join(ROOT, m.path)), m.path);
      assert.ok(nights.includes(path.basename(m.path)), `${m.path}: its night`);
      k.path = m.path;
      assert.ok(vm.runInContext('BUILDING_GROUND_CORNERS[path]', k), `${m.path}: its ground`);
    }
    assert.ok(models.filter((m) => m.onDemand).length >= expected * 3 / 4, `${type}: its other sides fetched when first shown`);
  }
  const html = source('index.html');
  assert.ok(html.indexOf('src="landmark-facing.js"') > html.indexOf('src="landmark-lots.js"'));
  assert.ok(html.indexOf('src="placement-ghost.js"') > html.indexOf('src="landmark-facing.js"'));
});
