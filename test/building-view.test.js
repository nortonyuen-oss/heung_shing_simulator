const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'building-view.js'), 'utf8');

function fakeImage(key) {
  const image = {
    x: 0, y: 0, alpha: 1, visible: true, active: true, depth: 0, texture: { key }, destroyed: false,
    setOrigin() { return image; },
    setAlpha(a) { image.alpha = a; return image; },
    setMask() { return image; },
    setPosition(x, y) { image.x = x; image.y = y; return image; },
    setDepth(d) { image.depth = d; return image; },
    setVisible(v) { image.visible = v; return image; },
    setTexture(k) { image.texture = { key: k }; return image; },
    destroy() { image.destroyed = true; image.active = false; },
  };
  return image;
}

// A 4x4 map: a 2x1 shop (commercial zone) at 0:0, a school with no zone at 2:2, a bus depot at 3:0,
// a park at 3:3.
function createWorld() {
  const store = new Map();
  const zoneMap = [[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [1, 0, 0, 0]];
  const context = vm.createContext({
    Math, JSON, Number, String, Boolean, Set, Map, Object, Infinity,
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    ZONE_NONE: 0, ZONE_RES: 1, ZONE_COM: 2, ZONE_IND: 3, DENSITY_LOW: 1,
    TILE_WIDTH: 160, TILE_HEIGHT: 80, TILE_IMAGE_HEIGHT: 160, MAX_TERRAIN_HEIGHT: 10, HEIGHT_STEP_PIXELS: 8,
    mapRotation: 0,
    zoneMap,
    zoneDensityMap: [[2, 2, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]],
    buildingData: { '0:0': { type: 'commercial' }, '2:2': { type: 'primary_school' }, '3:0': { type: 'bus_depot' },
      '3:3': { type: 'park_small' } },
    getTileId: (r, c) => `${r}:${c}`,
    getZoneOverlayCode: (zone) => ({ 1: 'res', 2: 'com', 3: 'ind' })[zone],
    isoToScreen: (c, r) => ({ x: (c - r) * 80, y: (c + r) * 40 }),
    getElevationVisualOffset: () => 0,
    getTerrainTileDepth: (r, c, key, y) => y,
    getTileKey: () => 'grass',
    culls: 0,
  });
  context.updateTerrainViewportCulling = () => { context.culls++; };
  vm.runInContext(source, context, { filename: 'building-view.js' });
  const shop = Object.assign(fakeImage('shop'), { mapRow: 0, mapCol: 0 });
  const school = Object.assign(fakeImage('school'), { mapRow: 2, mapCol: 2 });
  const depot = Object.assign(fakeImage('depot'), { mapRow: 3, mapCol: 0 });
  const park = Object.assign(fakeImage('park'), { mapRow: 3, mapCol: 3 });
  const added = [];
  const scene = {
    offsetX: 0, offsetY: 0,
    buildingSprites: new Map([['0:0', shop], ['0:1', shop], ['2:2', school], ['3:0', depot], ['3:3', park]]),
    textures: { made: new Set(), exists(k) { return this.made.has(k); } },
    make: { graphics: () => ({ fillStyle() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fillPath() {},
      generateTexture: (k) => scene.textures.made.add(k), destroy() {} }) },
    add: { image: (x, y, key) => { const image = fakeImage(key); added.push(image); return image; } },
  };
  context.activeScene = scene;
  return { context, scene, shop, school, depot, park, added };
}

test('modes: a stored value is read back, anything else is drawn as usual', () => {
  const { context } = createWorld();
  assert.equal(context.getBuildingViewMode(), 'shown');
  assert.equal(context.normalizeBuildingViewMode('hidden'), 'hidden');
  assert.equal(context.normalizeBuildingViewMode('xray'), 'shown');
  context.setBuildingViewMode('faded');
  assert.equal(context.localStorage.getItem('citybuilder.buildingView.v1'), '"faded"');
  assert.deepEqual({ ...context.getBuildingViewLook('faded', 'commercial') }, { alpha: 0.3, hidden: false });
  // parks see-through both ways, depots as drawn
  assert.deepEqual({ ...context.getBuildingViewLook('faded', 'park_small') }, { alpha: 0.3, hidden: false });
  assert.deepEqual({ ...context.getBuildingViewLook('hidden', 'park_small') }, { alpha: 0.3, hidden: false });
  assert.deepEqual({ ...context.getBuildingViewLook('faded', 'bus_depot') }, { alpha: 1, hidden: false });
  assert.deepEqual({ ...context.getBuildingViewLook('hidden', 'bus_depot') }, { alpha: 1, hidden: false });
  assert.deepEqual({ ...context.getBuildingViewLook('hidden', 'hospital') }, { alpha: 1, hidden: true });
});

test('see-through, hidden to zone colours, and back: depots stay, parks see-through, the lots wear their zone', () => {
  const { context, scene, shop, school, depot, park } = createWorld();
  context.setBuildingViewMode('faded');
  assert.equal(shop.alpha, 0.3);
  assert.equal(school.alpha, 0.3);
  assert.equal(park.alpha, 0.3);
  assert.equal(depot.alpha, 1);
  assert.equal(scene.buildingViewTiles.size, 0);

  context.setBuildingViewMode('hidden');
  assert.equal(shop.alpha, 1);
  assert.equal(shop.visible, false);
  assert.equal(shop.__viewHidden, true);
  assert.equal(school.visible, false);
  assert.equal(depot.visible, true);
  assert.equal(depot.alpha, 1);
  assert.equal(park.visible, true);
  assert.equal(park.alpha, 0.3);
  // the shop's two tiles in its zone's colour, the school's grey
  assert.deepEqual([...scene.buildingViewTiles.keys()].sort(), ['0:0', '0:1', '2:2']);
  assert.equal(scene.buildingViewTiles.get('0:0').texture.key, 'zone_overlay_com_2');
  assert.equal(scene.buildingViewTiles.get('2:2').texture.key, 'building_view_civic');
  assert.ok(scene.textures.exists('building_view_civic'));
  assert.equal(scene.buildingViewTiles.get('0:1').x, 80);
  const cullsAfterHide = context.culls;
  assert.ok(cullsAfterHide >= 1);

  // nothing changed: the next frames do no work
  context.updateBuildingView(scene, 10_000);
  assert.equal(context.culls, cullsAfterHide);

  // the school pulled down: its grey diamond goes with it
  scene.buildingSprites.delete('2:2');
  context.updateBuildingView(scene, 10_100);
  assert.deepEqual([...scene.buildingViewTiles.keys()].sort(), ['0:0', '0:1']);

  // a building put up while hidden is hidden at once; its lot's colour comes at the next look,
  // a quarter of a second after the last
  const tower = Object.assign(fakeImage('tower'), { mapRow: 1, mapCol: 1 });
  context.buildingData['1:1'] = { type: 'residential' };
  context.zoneMap[1][1] = 1;
  scene.buildingSprites.set('1:1', tower);
  context.applyBuildingViewOnPlace(scene, tower);
  assert.equal(tower.visible, false);
  context.updateBuildingView(scene, 10_200);
  assert.equal(scene.buildingViewTiles.has('1:1'), false);
  context.updateBuildingView(scene, 10_400);
  assert.equal(scene.buildingViewTiles.get('1:1').texture.key, 'zone_overlay_res_1');

  // the map turned: the diamonds move with it
  context.mapRotation = 1;
  context.updateBuildingView(scene, 30_000);
  const tiles = [...scene.buildingViewTiles.values()];
  context.setBuildingViewMode('shown');
  assert.equal(shop.__viewHidden, false);
  assert.equal(shop.alpha, 1);
  assert.equal(park.alpha, 1);
  assert.equal(scene.buildingViewTiles.size, 0);
  assert.ok(tiles.every((tile) => tile.destroyed));
});

test('a cleared city takes its lot colours with it', () => {
  const { context, scene } = createWorld();
  context.setBuildingViewMode('hidden');
  const tiles = [...scene.buildingViewTiles.values()];
  context.clearBuildingViewTiles(scene);
  assert.equal(scene.buildingViewTiles.size, 0);
  assert.equal(scene.__buildingView, null);
  assert.ok(tiles.every((tile) => tile.destroyed));
});
