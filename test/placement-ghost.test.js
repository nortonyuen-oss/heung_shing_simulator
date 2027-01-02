'use strict';

// 擺放前嘅半透明樓 (placement-ghost.js), Norton 2027-01-02.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../placement-ghost.js'), 'utf8');

// a stand-in scene: the ghosts are plain images that remember what was asked of them
function setup(tool = 'fire-station') {
  const image = () => {
    const g = { visible: false, texture: { key: '__DEFAULT' } };
    const set = (name) => (...value) => { g[name] = value.length > 1 ? value : value[0]; return g; };
    Object.assign(g, { setVisible: (v) => { g.visible = v; return g; }, setTexture: (key) => { g.texture = { key }; return g; },
      setPosition: set('at'), setOrigin: set('origin'), setScale: set('scale'), setAlpha: set('alpha'), setTint: set('tint'), setDepth: set('depth') });
    return g;
  };
  const textures = new Set(['fire_station_2x2', 'temple_a']);
  const scene = { offsetX: 0, offsetY: 0, add: { image }, buildingSprites: new Map(), buildingGuideGraphic: { commandBuffer: [1] },
    textures: { exists: (key) => textures.has(key), remove: (key) => textures.delete(key) } };
  const c = vm.createContext({ scene, textures, selectedTool: tool, mapRotation: 0, picks: 0, requests: [], quote: { ok: true, footprintCols: 2, footprintRows: 2 }, standing: null });
  vm.runInContext(`
    const HARBOR_BUILDING_TYPE = 'harbor', BUILDING_SURFACE_Y_OFFSET = 0, BUS_DEPOT_FOOTPRINT_COLS = 3, BUS_DEPOT_FOOTPRINT_ROWS = 3, SPECIAL_BUILDING_ROTATION_MODELS = {};
    const TOUCH_BUILDING_TYPES = { 'fire-station': 'fire_station', 'grand-temple': 'grand_temple', harbor: 'harbor' };
    const selectInfraPlacementModel = (type) => ({ spriteKey: type === 'fire_station' ? 'fire_station_2x2' : 'temple', pick: picks += 1 });
    const isLandmarkLotType = () => false, isHarbourCityType = () => false, isLandmarkFacingType = (type) => type === 'grand_temple', isTurnableLandmark = isLandmarkFacingType;
    const getLandmarkViewKey = (type, base, facing) => base + '_' + { s: 'a', e: 'b', n: 'c', w: 'd' }[facing];
    const getInfraPlacementQuote = () => quote, getStandingLandmarkTurnPlan = () => standing;
    const getSpriteBuildingTextureKey = (key) => key, getShunTakRecordArt = () => ({}), busDepotModelMetadata = {}, parkModelMetadata = {}, powerPlantModelMetadata = {};
    const getPowerPlantModelBySpriteKey = () => null, getFixedBuildingModelBySpriteKey = (key) => ({ spriteKey: key }), getFixedBuildingModelLoadPath = (m) => m.spriteKey + '.png';
    const normalizeSpriteBuildingOptions = (key, o) => o, applyBuildingGroundFit = (s, key, o) => ({ ...o, scale: 0.5 }), getBuildingAnchor = (r, k) => ({ x: k, y: r }), getBuildingElevationOffset = () => 0;
    const getPreviewOverlayDepth = () => 200000, addToRenderLayer = () => {};
    const requestZoneModelTexture = (s, model, done) => requests.push({ key: model.key, done });
    const canPlaceBuildingFootprint = () => false, getSelectedParkOption = () => ({ spriteKey: 'fire_station_2x2', footprintCols: 1, footprintRows: 1 });
    ${source.replace(/if \(typeof module[\s\S]*$/, '')}`, c);
  return { c, scene, run: (code) => vm.runInContext(code, c), shown: () => (scene.placementGhosts || []).filter((g) => g.visible) };
}

test('the building in hand stands half transparent where it would go, and a press puts up that very model', () => {
  const { run, shown } = setup();
  run('syncPlacementGhost(scene, { row: 5, col: 6 })');
  const [ghost] = shown();
  assert.equal(ghost.texture.key, 'fire_station_2x2');
  assert.ok(ghost.alpha > 0.4 && ghost.alpha < 0.8, `half transparent: ${ghost.alpha}`);
  run('syncPlacementGhost(scene, { row: 5, col: 7 })');
  assert.equal(run('picks'), 1, 'one draw while it is in hand');
  assert.equal(run("takePlacementGhostModel('fire_station').pick"), 1, 'that one is built');
  assert.equal(run("takePlacementGhostModel('fire_station')"), null);
  run('syncPlacementGhost(scene, { row: 5, col: 7 })');
  assert.equal(run('picks'), 2, 'the next is drawn anew');
});

test('red where it may not go; gone off the map, without its guide and for the harbour', () => {
  const { c, scene, run, shown } = setup();
  c.quote.ok = false;
  run('syncPlacementGhost(scene, { row: 5, col: 6 })');
  assert.equal(shown()[0].tint, 0xff7a70);
  run('syncPlacementGhost(scene, null)');
  assert.equal(shown().length, 0);
  run('syncPlacementGhost(scene, { row: 5, col: 6 })');
  scene.buildingGuideGraphic.commandBuffer = [];
  run('updatePlacementGhost(scene)');
  assert.equal(shown().length, 0);
  scene.buildingGuideGraphic.commandBuffer = [1];
  c.selectedTool = 'harbor';
  run('syncPlacementGhost(scene, { row: 5, col: 6 })');
  assert.equal(shown().length, 0);
});

test('a picture not in yet is fetched alone, shown when it comes, and let go with the tool unless something wears it', () => {
  const { c, scene, run, shown } = setup('grand-temple');
  c.quote.facing = 'e';
  run('syncPlacementGhost(scene, { row: 5, col: 6 })');
  assert.equal(shown().length, 0);
  assert.deepEqual([...c.requests].map((r) => r.key), ['temple_b']);
  c.textures.add('temple_b');
  c.requests[0].done(true);
  assert.equal(shown()[0].texture.key, 'temple_b');
  // put down: the texture goes
  c.selectedTool = 'inspect';
  scene.buildingGuideGraphic.commandBuffer = [];
  run('updatePlacementGhost(scene); updatePlacementGhost(scene)');
  assert.equal(c.textures.has('temple_b'), false);
  // built: it stays
  c.selectedTool = 'grand-temple';
  scene.buildingGuideGraphic.commandBuffer = [1];
  run('syncPlacementGhost(scene, { row: 5, col: 6 })');
  c.textures.add('temple_b');
  scene.buildingSprites.set('5:6', { texture: { key: 'temple_b' } });
  c.selectedTool = 'inspect';
  scene.buildingGuideGraphic.commandBuffer = [];
  run('updatePlacementGhost(scene); updatePlacementGhost(scene)');
  assert.equal(c.textures.has('temple_b'), true);
});

test('over a standing landmark it shows the turned one on its own lot', () => {
  const { c, run, scene } = setup('grand-temple');
  c.textures.add('temple_c');
  c.standing = { ok: true, footprintCols: 4, footprintRows: 4, front: { facing: 'n' }, turns: { row: 2, col: 3, record: { spriteKey: 'temple' } } };
  run('syncPlacementGhost(scene, { row: 4, col: 5 })');
  const { pieces } = scene.placementGhostShown;
  assert.deepEqual(Array.from(pieces, (p) => [p.key, p.row, p.col, p.cols, p.rows]), [['temple_c', 2, 3, 4, 4]]);
});
