// 海港城 (harbour-city.js): 港威大廈, 海洋中心 and 海運大廈, each in pieces that join at every turn of the map.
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

const MAP = 64;
const DIRS = ['n', 'e', 's', 'w'];
const TYPES = { gateway_towers: 48, ocean_centre: 30, ocean_terminal: 84 };
// a coast to the south of the sea (rows 40 on are land), a road along it
function setup({ rotation = 0, land = (r) => r >= 40, road = (r) => r === 42 } = {}) {
  const c = vm.createContext({
    console, MAP_WIDTH: MAP, MAP_HEIGHT: MAP, TILE_WIDTH: 100, TILE_HEIGHT: 50, ORIGIN_X: 0, mapRotation: rotation,
    WATER: 0, GROUND: 1, BEACH: 3, DIRT: 4, ROAD: 2, activeScene: null, buildingData: {}, t: (k) => k,
    mapData: Array.from({ length: MAP }, (_, r) => Array.from({ length: MAP }, (_, k) => (land(r, k) ? (road(r, k) ? 2 : 1) : 0))),
    isInsideMap: (r, k) => r >= 0 && k >= 0 && r < MAP && k < MAP, getTileId: (r, k) => `${r}:${k}`, removeTree() {},
    isBridgeTile: () => false, getTyphoonShelterAnalyses: () => [], city: {}, getTransportExpansionState: () => c.transport, transport: { company: { cash: 1e6 }, ferry: null },
    getSpecialBuildingModelBySpriteKey: (key) => ({ spriteKey: key, path: `${key}.png` }),
  });
  c.canPlaceBuildingFootprint = (r, k, cols, rows) => {
    for (let i = r; i < r + rows; i++) for (let j = k; j < k + cols; j++) if (!c.isInsideMap(i, j) || c.mapData[i][j] !== 1 || c.scene.buildingSprites.has(`${i}:${j}`)) return false;
    return true;
  };
  c.placed = [];
  c.placeSpriteBuilding = (scene, r, k, key, opts) => {
    c.placed.push({ r, k, key, opts });
    for (let i = 0; i < opts.footprintRows; i++) for (let j = 0; j < opts.footprintCols; j++) { assert.ok(!scene.buildingSprites.has(`${r + i}:${k + j}`)); scene.buildingSprites.set(`${r + i}:${k + j}`, { key }); }
  };
  c.removeBuilding = (scene, r, k) => {
    const record = c.buildingData[`${r}:${k}`];
    delete c.buildingData[`${r}:${k}`];
    c.removeHarbourCity(scene, record, {});
  };
  c.scene = { buildingSprites: new Map() };
  c.activeScene = c.scene;
  vm.runInContext([fnSource('main.js', 'isoToScreen'), source('ferry.js'), source('shun-tak.js'), source('harbour-city.js')].join('\n;\n'), c);
  c.run = (code) => vm.runInContext(code, c);
  return c;
}
const COASTS = {
  n: { land: (r) => r >= 40, road: (r) => r === 42 },
  s: { land: (r) => r < 24, road: (r) => r === 21 },
  w: { land: (r, k) => k >= 40, road: (r, k) => k === 42 },
  e: { land: (r, k) => k < 24, road: (r, k) => k === 21 },
};

test('the pieces tile the lot without overlap, and lie on screen as the cut pictures do', () => {
  // the camera of each view stands over this corner of the lot: the i and j ends nearest the viewer
  const near = { a: [1, 0], b: [0, 0], c: [0, 1], d: [1, 1] };
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup({ rotation });
    for (const [type, tiles] of Object.entries(TYPES)) for (const dir of DIRS) {
      const lot = c.run(`getHarbourCityFootprint('${type}', '${dir}')`);
      const seen = new Set(c.run(`getHarbourCityPieceTiles('${type}', 10, 10, '${dir}')`).map(([r, k]) => `${r}:${k}`));
      assert.equal(seen.size, tiles);
      seen.forEach((id) => { const [r, k] = id.split(':').map(Number); assert.ok(r >= 10 && k >= 10 && r < 10 + lot.footprintRows && k < 10 + lot.footprintCols); });
      // of the lot's four corner tiles, the one lowest on screen is the one the view's camera stands over
      const [long, deep] = c.run(`HARBOUR_CITY.${type}.size`);
      const view = c.run(`getShunTakView('${dir}')`);
      const corner = (i, j) => { const [r, k] = c.run(`getHarbourCityTile('${type}', 10, 10, '${dir}', ${i ? long - 1 : 0}, ${j ? deep - 1 : 0})`); return c.isoToScreen(k, r); };
      const all = [[0, 0], [1, 0], [0, 1], [1, 1]].map((at) => ({ at, y: corner(...at).y })).sort((a, b) => b.y - a.y);
      assert.deepEqual(all[0].at, near[view], `${type} turn ${rotation}, front ${dir}, view ${view}`);
      // and not mirrored: the i end and the j end on the sides the camera has them
      const left = { a: [0, 0], b: [0, 1], c: [1, 1], d: [1, 0] }[view];
      const byX = [[0, 0], [1, 0], [0, 1], [1, 1]].map((at) => ({ at, x: corner(...at).x })).sort((a, b) => a.x - b.x);
      assert.deepEqual(byX[0].at, left, `${type} turn ${rotation}, front ${dir}, view ${view}: left corner`);
    }
  }
});

test('on land 港威大廈 and 海洋中心 turn their sea side to the sea', () => {
  for (const [dir, coast] of Object.entries(COASTS)) for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup({ ...coast, road: () => false, rotation });
    for (const type of ['gateway_towers', 'ocean_centre']) {
      const lot = c.run(`getHarbourCityFootprint('${type}', '${dir}')`);
      const at = { n: [40, 20], s: [24 - lot.footprintRows, 20], w: [20, 40], e: [20, 24 - lot.footprintCols] }[dir];
      const plan = c.run(`getHarbourCityPlan('${type}', ${at})`);
      assert.ok(plan.ok, `${type} ${dir}`);
      assert.equal(plan.facing, dir);
    }
  }
  const c = setup();
  assert.equal(c.run("getHarbourCityPlan('ocean_centre', 20, 20).ok"), false, 'not on the water');
});

test('海運大廈 runs from any shore straight out to sea, one row of it on land', () => {
  const out = { n: [-1, 0], s: [1, 0], w: [0, -1], e: [0, 1] };
  for (const [dir, coast] of Object.entries(COASTS)) for (const d of [1, 8, 15]) {
    const c = setup(coast);
    const press = { n: [40 - d, 30], s: [23 + d, 30], w: [30, 40 - d], e: [30, 23 + d] }[dir];
    const quote = c.run(`getHarbourCityQuote('ocean_terminal', ${press})`);
    assert.ok(quote.ok, `${dir} ${d}: ${quote.code}`);
    const land = quote.tiles.filter(([r, k]) => c.mapData[r][k] !== 0);
    assert.equal(land.length, 4);
    assert.ok(quote.tiles.some(([r, k]) => r === press[0] && k === press[1]), 'under the press');
    const reach = Math.max(...quote.tiles.map(([r, k]) => (r - press[0]) * out[dir][0] + (k - press[1]) * out[dir][1]));
    assert.equal(reach, 19 - d, 'nineteen tiles of it in the sea');
    c.run(`placeHarbourCity(scene, 'ocean_terminal', getHarbourCityPlan('ocean_terminal', ${press}))`);
    assert.equal(Object.keys(c.buildingData).length, 6);
    const blocked = c.run('getFerryShelterTiles()');
    assert.equal(blocked.size, 84, 'no ferry through it');
    assert.equal(c.run(`getHarbourCityPlan('ocean_terminal', ${press}).ok`), false, 'nor another on it');
    // any piece bulldozed takes them all, and the water is free again
    const [r, k] = Object.keys(c.buildingData)[4].split(':').map(Number);
    c.run(`removeBuilding(scene, ${r}, ${k})`);
    assert.equal(Object.keys(c.buildingData).length, 0);
    assert.equal(c.run('getFerryShelterTiles().size'), 0);
  }
});

test('海運大廈 says why not', () => {
  assert.equal(setup({ road: () => false }).run("getHarbourCityPlan('ocean_terminal', 34, 30).code"), 'noRoad');
  assert.equal(setup({ land: () => true }).run("getHarbourCityPlan('ocean_terminal', 34, 30).ok"), false);
  const strait = setup({ land: (r) => r >= 40 || r < 30 }).run("getHarbourCityQuote('ocean_terminal', 36, 30)");
  assert.equal(strait.ok, false);
  assert.match(strait.reason, /海運大廈/);
  const c = setup();
  c.buildingData['30:30'] = { type: 'x' };
  c.buildingData['30:31'] = { type: 'x' };
  assert.equal(c.run("getHarbourCityPlan('ocean_terminal', 34, 30).code"), 'occupied');
});

test('each piece has its own size, and turning the map turns the art', () => {
  const c = setup();
  c.run("placeHarbourCity(scene, 'ocean_terminal', getHarbourCityPlan('ocean_terminal', 34, 30))");
  const sizes = Object.values(c.buildingData).map((b) => [b.shunTakPart, b.footprintCols, b.footprintRows]);
  assert.deepEqual(sizes.map(String), ['1,4,4', '2,4,4', '3,4,4', '4,4,4', '5,4,4', '6,2,2']);
  c.run("placeHarbourCity(scene, 'ocean_centre', { row: 44, col: 10, facing: 'e' })");
  const centre = c.buildingData['44:10'];
  assert.deepEqual([centre.footprintCols, centre.footprintRows], [5, 6], 'on its side');
  const before = centre.spriteKey;
  c.mapRotation = 1;
  c.scene.textures = { exists: () => true };
  c.getBuildingCount = (type) => Object.values(c.buildingData).filter((b) => b.type === type).length;
  c.scene.buildingSprites = new Map();
  c.run('updateShunTak(scene)');
  assert.notEqual(centre.spriteKey, before);
  assert.match(centre.spriteKey, /^ocean_centre_6x5_[abcd]1$/);
  assert.deepEqual([centre.footprintCols, centre.footprintRows], [5, 6]);
});

test('海洋中心 lying the other way keeps its own tiles, not a column of the road beside it', () => {
  const c = vm.createContext({
    getHouseModelBySpriteKey: () => null, getCommercialBuildingModelBySpriteKey: () => null, getIndustrialBuildingModelBySpriteKey: () => null,
    isPowerPlantSpriteKey: () => false, isServiceBuildingSpriteKey: () => false, isSpecialBuildingSpriteKey: () => true,
    getSpecialBuildingTypeBySpriteKey: () => 'ocean_centre', getSpecialBuildingModelBySpriteKey: () => ({ footprintCols: 6, footprintRows: 5 }),
    specialBuildingModelMetadata: { x: { footprintCols: 6, footprintRows: 5, scale: 0.5 } }, SPECIAL_BUILDING_MODELS: {},
  });
  vm.runInContext(fnSource('building-placement.js', 'getTurnedLot') + fnSource('building-placement.js', 'normalizeSpriteBuildingOptions'), c);
  const size = (cols, rows) => { const o = vm.runInContext(`normalizeSpriteBuildingOptions('x', { footprintCols: ${cols}, footprintRows: ${rows} })`, c); return [o.footprintCols, o.footprintRows, o.scale]; };
  assert.deepEqual(size(5, 6), [5, 6, 0.5]);
  assert.deepEqual(size(6, 5), [6, 5, 0.5]);
  assert.deepEqual(size(1, 1), [6, 5, 0.5], 'an old record without its size takes the model\'s');
});

test('their art and their place in the game', async () => {
  const sharp = require('sharp');
  const art = [];
  for (const view of 'abcd') {
    for (let p = 1; p <= 3; p++) art.push([`4x4/gateway4-${view}${p}`, 1024, 2048]);
    art.push([`6x5/oceanCentre6-${view}1`, 1024, 1024]);
    for (let p = 1; p <= 6; p++) art.push([`4x4/oceanTerminal4-${view}${p}`, ...(p < 6 ? [1024, 1024] : [512, 512])]);
  }
  for (const [name, w, h] of art) {
    for (const file of [`Models/specialSites/${name}.png`, `scripts/source-art/harbourCity/night/${name.split('/')[1]}.png`]) {
      const { width, height } = await sharp(path.join(ROOT, file)).metadata();
      assert.deepEqual([width, height], [w, h], file);
    }
    assert.ok(source('constants.js').includes(name.split('/')[1].split('-')[0]));
  }
  const html = source('index.html');
  assert.ok(html.indexOf('src="harbour-city.js"') > html.indexOf('src="shun-tak.js"'));
  const i18n = source('i18n.js');
  for (const [tool, key] of [['gateway-towers', 'gatewayTowers'], ['ocean-centre', 'oceanCentre'], ['ocean-terminal', 'oceanTerminal']]) {
    assert.match(html, new RegExp(`data-tool="${tool}"`));
    [`building.${key}`, `toolRow.${key}`, `toolRow.${key}Desc`].forEach((k) => assert.equal(i18n.split(`'${k}'`).length - 1, 3, k));
  }
  assert.match(source('building-placement.js'), /removeHarbourCity\(scene, record, options\)/);
  assert.match(source('ferry.js'), /addOceanTerminalTiles\(out\)/);
  assert.match(source('scripts/painted-night.js'), /scripts\/source-art\/harbourCity\/night/);
});
