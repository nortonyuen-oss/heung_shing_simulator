// 聖約翰座堂, 美利樓 and The Waterfront 海濱大酒店 at true size (landmark-lots.js): lots that are not square, drawn as
// square pieces that must join at every turn of the map, and count as one building.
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
const TYPES = { heritage_church: [4, 2], murray_house: [4, 2], waterfront_hotel: [4, 5] };
const FILES = { heritage_church: ['stJohnsCathedral2', 2], murray_house: ['murrayHouse2r', 2], waterfront_hotel: ['waterfrontHotel', 5] };

function setup(rotation = 0, road = () => false) {
  const MAP = 64;
  const c = vm.createContext({
    console, MAP_WIDTH: MAP, MAP_HEIGHT: MAP, ORIGIN_X: 0, TILE_WIDTH: 100, TILE_HEIGHT: 50, mapRotation: rotation, WATER: 1, ROAD: 2,
    mapData: Array.from({ length: MAP }, (_, r) => Array.from({ length: MAP }, (_, k) => (road(r, k) ? 2 : 0))),
    isInsideMap: (r, k) => r >= 0 && k >= 0 && r < MAP && k < MAP,
    canPlaceBuildingFootprint: () => true, getTileId: (r, k) => `${r}:${k}`, buildingData: {},
  });
  vm.runInContext([source('shun-tak.js'), source('landmark-lots.js'), fnSource('main.js', 'isoToScreen')].join('\n;\n'), c);
  return c;
}

test('the pieces tile the whole lot once, at every facing', () => {
  for (const [type, [across, deep]] of Object.entries(TYPES)) {
    for (const dir of ['n', 'e', 's', 'w']) {
      const c = setup();
      const lot = c.getLandmarkLotFootprint(type, dir);
      assert.deepEqual([lot.footprintCols, lot.footprintRows], dir === 'n' || dir === 's' ? [across, deep] : [deep, across]);
      const seen = new Map();
      c.getLandmarkLotPieces(type, 10, 20, dir).forEach(({ row, col, size }) => {
        for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) seen.set(`${row + i}:${col + j}`, (seen.get(`${row + i}:${col + j}`) || 0) + 1);
      });
      assert.equal(seen.size, across * deep, `${type} ${dir}`);
      assert.ok([...seen.values()].every((n) => n === 1));
      for (let r = 10; r < 10 + lot.footprintRows; r++) for (let k = 20; k < 20 + lot.footprintCols; k++) assert.ok(seen.has(`${r}:${k}`), `${type} ${dir} ${r}:${k}`);
    }
  }
});

test('on screen the pieces run the way the cut pictures do, at every turn', () => {
  // along the front from part 1 (x grows), and back from the front (y grows), as the renders are cut: gamelook.py VIEWS
  const along = { a: [1, 1], b: [1, -1], c: [-1, -1], d: [-1, 1] };
  const back = { a: [1, -1], b: [-1, -1], c: [-1, 1], d: [1, 1] };
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup(rotation);
    for (const dir of ['n', 'e', 's', 'w']) {
      const view = c.getShunTakView(dir);
      const at = ({ row, col, size }) => c.isoToScreen(col + (size - 1) / 2, row + (size - 1) / 2);
      const way = (p, q) => [Math.sign(Math.round(q.x - p.x)), Math.sign(Math.round(q.y - p.y))];
      for (const type of ['heritage_church', 'murray_house']) {
        const [one, two] = c.getLandmarkLotPieces(type, 10, 10, dir).map(at);
        assert.deepEqual(way(one, two), along[view], `${type} turn ${rotation} ${dir}`);
      }
      const hotel = c.getLandmarkLotPieces('waterfront_hotel', 10, 10, dir).map(at);
      assert.deepEqual(way(hotel[0], hotel[3]), along[view]);
      const front = { x: (hotel[0].x + hotel[3].x) / 2, y: (hotel[0].y + hotel[3].y) / 2 };
      assert.deepEqual(way(front, hotel[4]), back[view], `hotel turn ${rotation} ${dir}`);
      assert.equal(c.getLandmarkLotArtKey('waterfront_hotel', dir, 5), `waterfront_hotel_${view}5`);
    }
  }
});

test('the front turns to a road beside it; with none it faces the viewer', () => {
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup(rotation);
    assert.equal(c.getShunTakView(c.getLandmarkLotPlan('murray_house', 10, 10).facing), 'a');
    for (const [dir, road] of [['n', (r) => r === 9], ['s', (r) => r === 12], ['w', (r, k) => k === 9], ['e', (r, k) => k === 12]]) {
      assert.equal(setup(rotation, road).getLandmarkLotPlan('murray_house', 10, 10).facing, dir, `road ${dir}, turn ${rotation}`);
    }
  }
});

test('placing makes one record a piece, the last of them the building; bulldozing one takes the lot', () => {
  const c = setup();
  c.getShunTakRecordArt = (key) => ({ model: { path: `${key}.png` }, opts: {} });
  const sprites = [];
  c.placeSpriteBuilding = (scene, r, k, key) => sprites.push(`${r}:${k} ${key}`);
  c.placeLandmarkLot(null, 'waterfront_hotel', 20, 20);
  const records = Object.values(c.buildingData);
  assert.equal(records.length, 5);
  assert.equal(sprites.length, 5);
  assert.deepEqual(records.map((r) => !!r.landmarkWing).sort(), [false, true, true, true, true]);
  assert.equal(records.find((r) => !r.landmarkWing).footprintCols, 4);
  c.placeLandmarkLot(null, 'murray_house', 40, 40);
  c.removeBuilding = (scene, row, col) => { delete c.buildingData[`${row}:${col}`]; };
  c.removeLandmarkLotPieces(null, 'waterfront_hotel', '20:20');
  assert.deepEqual(Object.values(c.buildingData).map((r) => r.type), ['murray_house', 'murray_house']);
});

test('a landmark in pieces counts once: its effects, its limit, its power, its visitors, its medal', () => {
  const c = vm.createContext({ buildingData: {
    '1:1': { type: 'heritage_church', landmarkLot: '1:1', landmarkWing: true }, '1:3': { type: 'heritage_church', landmarkLot: '1:1' },
    '9:9': { type: 'heritage_church', spriteKey: 'heritage_church_3x3' },
  } });
  vm.runInContext(`let _buildingCountCache = null; let _estatePartCountCache = null; const POWER_PLANT_STATS = {}; const BUILDING_POWER_DEMAND = { heritage_church: 4 };
    ${fnSource('city-state.js', 'getBuildingCount')}\n${fnSource('city-state.js', 'getBuildingPowerDemand')}`, c);
  assert.equal(c.getBuildingCount('heritage_church'), 2);
  assert.equal(c.getBuildingPowerDemand(c.buildingData['1:1']), 0);
  assert.equal(c.getBuildingPowerDemand(c.buildingData['1:3']), 4);
  assert.match(source('overlay-controls.js'), /if \(rec\.landmarkWing\) return;/);
  assert.match(source('transport-expansion.js'), /if \(!record \|\| record\.landmarkWing\) return 0;/);
  assert.match(source('medals.js'), /record\.landmarkWing\) return;/);
});

test('every picture by day and by night, its lot\'s corners known, and the old churches keep theirs', async () => {
  const sharp = require('sharp');
  const c = vm.createContext({});
  vm.runInContext(source('constants.js') + '\n;this.out = { BUILDING_GROUND_CORNERS, LANDMARK_LOT_MODELS, SPECIAL_BUILDING_MODELS, all: getAllSpecialBuildingModels };', c);
  const { BUILDING_GROUND_CORNERS: corners, LANDMARK_LOT_MODELS: models, SPECIAL_BUILDING_MODELS: main, all } = c.out;
  for (const [type, [file, parts]] of Object.entries(FILES)) {
    assert.equal(models[type].length, 4 * parts);
    assert.equal(main[type], models[type][parts - 1]);
    for (const view of 'abcd') for (let part = 1; part <= parts; part++) {
      const day = `Models/specialSites/lots/${file}-${view}${part}.png`;
      const [a, b] = await Promise.all([day, `scripts/source-art/landmarks/night/${file}-${view}${part}.png`].map((f) => sharp(path.join(ROOT, f)).metadata()));
      assert.deepEqual([a.width, a.height], [b.width, b.height], day);
      const lot = corners[day];
      assert.ok(lot, day);
      assert.ok(Math.abs((lot.right[0] - lot.left[0]) / 2 - (lot.front[1] - lot.left[1]) * 2) < 1.5, `${day}: a 2:1 lot`);
      assert.ok(lot.front[1] <= a.height && lot.right[0] <= a.width);
    }
  }
  for (const [type, key] of [['heritage_church', 'heritage_church_3x3'], ['murray_house', 'murray_house_2x2']]) assert.ok(all(type).some((m) => m.spriteKey === key && m.legacy));
});

test('a loaded city keeps its pieces, and its old churches whole', () => {
  const c = vm.createContext({ isLandmarkLotType: (type) => type in TYPES });
  vm.runInContext([source('constants.js'), fnSource('building-placement.js', 'isSpecialBuildingSpriteKey'),
    fnSource('save.js', 'deriveFallbackSpriteKey'), fnSource('save.js', 'deriveLoadedSpriteKey')].join('\n;\n'), c);
  const key = (record) => c.deriveLoadedSpriteKey(JSON.parse(JSON.stringify(record)));
  assert.equal(key({ type: 'heritage_church', spriteKey: 'st_johns_c1', landmarkLot: '1:1', landmarkPart: 1 }), 'st_johns_c1');
  assert.equal(key({ type: 'heritage_church', spriteKey: 'heritage_church_3x3', footprintCols: 3 }), 'heritage_church_3x3');
  assert.equal(key({ type: 'heritage_church' }), 'heritage_church_3x3');
  assert.equal(key({ type: 'murray_house' }), 'murray_house_2x2');
});

test('the game is wired to them', () => {
  const html = source('index.html');
  assert.ok(html.indexOf('src="landmark-lots.js"') > html.indexOf('src="shun-tak.js"'));
  assert.match(html, /data-tool="waterfront-hotel"/);
  assert.match(source('main.js'), /updateLandmarkLots\(this\)/);
  assert.match(source('tools.js'), /placeLandmarkLot\(scene, buildingType, row, col\);/);
  assert.match(source('building-placement.js'), /removeLandmarkLotPieces\(scene, record\.type, record\.landmarkLot, options\)/);
  assert.match(source('scripts/painted-night.js'), /scripts\/source-art\/landmarks\/night/);
  assert.equal((source('i18n.js').match(/'building\.waterfrontHotel'/g) || []).length, 3);
});
