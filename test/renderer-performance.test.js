const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { mainSource } = require('./main-source');
const htmlSource = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const growthSource = fs.readFileSync(path.join(ROOT, 'sim-growth.js'), 'utf8');
const simulationSource = fs.readFileSync(path.join(ROOT, 'simulation.js'), 'utf8');
const economySource = fs.readFileSync(path.join(ROOT, 'sim-economy.js'), 'utf8');
const infrastructureSource = fs.readFileSync(path.join(ROOT, 'sim-infrastructure.js'), 'utf8');
const calibrator = require('../visual-route-calibrator.js');

function loadViewportCullingContext() {
  const start = mainSource.indexOf('function getCameraWorldViewRect');
  const end = mainSource.indexOf('\n}\n', mainSource.indexOf('function updateSpriteViewportCulling', start)) + 3;
  assert.ok(start >= 0 && end > start, 'viewport culling functions must remain extractable');
  const context = vm.createContext({
    MAP_WIDTH: 16,
    MAP_HEIGHT: 16,
    TILE_WIDTH: 10,
    TILE_HEIGHT: 5,
    TILE_IMAGE_HEIGHT: 10,
    MAX_TERRAIN_HEIGHT: 0,
    HEIGHT_STEP_PIXELS: 0,
    Math,
    Number,
    Set,
    performance,
    worldToLogicalPoint: (_scene, x, y) => ({ x: x / 10, y: y / 10 }),
  });
  vm.runInContext(mainSource.slice(start, end), context, { filename: 'main-culling.js' });
  // getTileSprite/ensureTileSprite (main.js) - updateTerrainViewportCulling calls these now
  // instead of indexing scene.tileSprites directly. Every test here pre-populates every tile, so
  // ensureTileSprite never needs to fall through to actually creating one (createTerrainTileSprite,
  // Phaser-dependent) - a real Map lookup is enough.
  vm.runInContext(`
    function getTileSprite(scene, row, col) { return scene.tileSprites?.get(row * MAP_WIDTH + col); }
    function ensureTileSprite(scene, row, col) { return scene.tileSprites.get(row * MAP_WIDTH + col); }
  `, context, { filename: 'tile-sprite-stubs.js' });
  return context;
}

// scene.tileSprites is a Map keyed by row*size+col now, not a dense [row][col] array.
// updateTerrainViewportCulling checks `scene.tileSprites instanceof Map` - built via the
// context's own Map (vm.runInContext('new Map()', ...), since context.Map isn't reachable as a
// plain property from outside) so that check sees a real Map, not a cross-realm mismatch.
function buildTileSpriteMap(context, size, factory) {
  const map = vm.runInContext('new Map()', context);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      map.set(row * size + col, factory(row, col));
    }
  }
  return map;
}

// A freshly created tile sprite starts off the Scene Display List (createTerrainTileSprite
// builds it with add: false) - updateTerrainViewportCulling no longer has an init pass to strip
// a pre-built dense grid out of it (that grid is never dense-and-pre-attached any more), so this
// fixture must start in that same "not yet attached" state rather than relying on that removed
// pass to correct it.
function createTerrainTile(x, y) {
  return {
    x,
    y,
    visible: true,
    displayList: null,
    setVisible(value) { this.visible = value; },
    removeFromDisplayList() { this.displayList = null; },
    addToDisplayList() { this.displayList = {}; },
  };
}

test('terrain viewport keeps only camera-local tiles on the Phaser display list', () => {
  const context = loadViewportCullingContext();
  const scene = {
    cameras: {
      main: { width: 40, height: 40, zoom: 1, originX: 0, originY: 0, scrollX: 0, scrollY: 0 },
    },
    tileSprites: buildTileSpriteMap(context, 16, (row, col) => createTerrainTile(col * 10, row * 10)),
    buildingSprites: new Map(),
    treeSprites: new Map(),
    zoneOverlays: new Map(),
    powerLineSprites: new Map(),
    bridgeSprites: new Map(),
    districtSignSprites: new Map(),
    children: { queueDepthSort() {} },
  };
  context.scene = scene;
  vm.runInContext('updateTerrainViewportCulling(scene, true)', context);

  const firstActive = [...scene.tileSprites.values()].filter((tile) => tile.displayList).length;
  assert.equal(firstActive, scene.activeTerrainSpriteIds.size);
  assert.ok(firstActive > 0 && firstActive < 256);
  assert.ok(scene.viewportCullStats.terrainCandidates < 256);

  const firstPasses = scene.viewportCullStats.passes;
  vm.runInContext('updateTerrainViewportCulling(scene)', context);
  assert.equal(scene.viewportCullStats.passes, firstPasses, 'stationary camera must reuse the cull result');

  scene.cameras.main.scrollX = 40;
  vm.runInContext('updateTerrainViewportCulling(scene)', context);
  assert.ok(scene.viewportCullStats.terrainEntered > 0);
  assert.ok(scene.viewportCullStats.terrainExited > 0);
  assert.equal(
    [...scene.tileSprites.values()].filter((tile) => tile.displayList).length,
    scene.activeTerrainSpriteIds.size,
  );
});

test('a zoom step moves its tiles onto and off the display list in one pass, with Phaser\'s bookkeeping', () => {
  const context = loadViewportCullingContext();
  context.Phaser = {
    GameObjects: { Events: { ADDED_TO_SCENE: 'addedtoscene', REMOVED_FROM_SCENE: 'removedfromscene' } },
    Scenes: { Events: { ADDED_TO_SCENE: 'addedtoscene', REMOVED_FROM_SCENE: 'removedfromscene' } },
  };
  const sceneEvents = [];
  const others = [{ name: 'building' }, { name: 'car' }];
  const children = {
    list: [...others],
    sorts: 0,
    __depthMoved: new Set(),
    queueDepthSort() { this.sorts++; },
    events: { emit: (name, tile) => sceneEvents.push([name, tile]) },
  };
  const makeTile = (x, y) => ({
    ...createTerrainTile(x, y),
    displayList: null,
    visible: false,
    seen: [],
    emit(name) { this.seen.push(name); },
    addToDisplayList() { throw new Error('one at a time'); },
    removeFromDisplayList() { throw new Error('one at a time'); },
  });
  const scene = {
    cameras: { main: { width: 40, height: 40, zoom: 1, originX: 0, originY: 0, scrollX: 0, scrollY: 0 } },
    tileSprites: buildTileSpriteMap(context, 16, (row, col) => makeTile(col * 10, row * 10)),
    activeTerrainSpriteIds: new Set(),
    buildingSprites: new Map(),
    treeSprites: new Map(),
    zoneOverlays: new Map(),
    powerLineSprites: new Map(),
    bridgeSprites: new Map(),
    districtSignSprites: new Map(),
    children,
  };
  context.scene = scene;
  vm.runInContext('updateTerrainViewportCulling(scene, true)', context);
  const onList = () => [...scene.tileSprites.values()].filter((tile) => tile.displayList === children);
  const active = onList();
  assert.ok(active.length > 0 && active.length < 256);
  assert.deepEqual(children.list, [...others, ...active.sort((a, b) => children.list.indexOf(a) - children.list.indexOf(b))]);
  assert.ok(active.every((tile) => tile.visible && tile.seen.join() === 'addedtoscene' && children.__depthMoved.has(tile)));
  assert.equal(sceneEvents.length, active.length);
  assert.ok(children.sorts > 0);

  // pan away: the ones left behind come off, the rest of the list keeps its order
  scene.cameras.main.scrollX = 60;
  vm.runInContext('updateTerrainViewportCulling(scene)', context);
  const gone = active.filter((tile) => !tile.displayList);
  assert.ok(gone.length > 0);
  assert.ok(gone.every((tile) => !tile.visible && tile.seen.join() === 'addedtoscene,removedfromscene'));
  assert.deepEqual(children.list.slice(0, 2), others);
  assert.equal(children.list.length, 2 + onList().length);
  assert.equal(new Set(children.list).size, children.list.length, 'no tile twice');
  assert.equal(onList().length, scene.activeTerrainSpriteIds.size);
});

test('terrain culling keeps distant tracker tiles active but filters them from the main camera', () => {
  const context = loadViewportCullingContext();
  const trackerCamera = {
    id: 2, width: 40, height: 40, zoom: 1, originX: 0, originY: 0, scrollX: 100, scrollY: 100,
  };
  context.getVehicleTrackerCullCameras = () => [trackerCamera];
  const scene = {
    cameras: {
      main: { id: 1, width: 40, height: 40, zoom: 1, originX: 0, originY: 0, scrollX: 0, scrollY: 0 },
    },
    tileSprites: buildTileSpriteMap(context, 16, (row, col) => ({ ...createTerrainTile(col * 10, row * 10), cameraFilter: 0 })),
    buildingSprites: new Map(),
    treeSprites: new Map(),
    busStopSprites: new Map(),
    zoneOverlays: new Map(),
    powerLineSprites: new Map(),
    bridgeSprites: new Map(),
    districtSignSprites: new Map(),
    children: { queueDepthSort() {} },
  };
  context.scene = scene;
  vm.runInContext('updateTerrainViewportCulling(scene, true)', context);

  const mainTile = scene.tileSprites.get(1 * 16 + 1);
  const trackerTile = scene.tileSprites.get(12 * 16 + 12);
  assert.ok(mainTile.displayList, 'main-camera terrain remains attached');
  assert.equal(mainTile.cameraFilter & scene.cameras.main.id, 0);
  assert.ok(trackerTile.displayList, 'distant tracker terrain joins the shared Display List');
  assert.equal(
    trackerTile.cameraFilter & scene.cameras.main.id,
    scene.cameras.main.id,
    'tracker-only terrain is ignored by the main camera',
  );
});

test('terrain grid is created detached to avoid a quadratic first cull pass', () => {
  assert.match(mainSource, /this\.activeTerrainSpriteIds\s*=\s*new Set\(\)/);
  // createTerrainTileSprite(scene, row, col) does the actual creation now (main.js), called both
  // by create()'s eager loop (this === scene there) and by ensureTileSprite (lazy-world case).
  assert.match(mainSource, /scene\.make\.image\(\{[\s\S]*?add:\s*false[\s\S]*?\}\)/);
  assert.doesNotMatch(
    mainSource.slice(
      mainSource.indexOf('// Draw the map:'),
      mainSource.indexOf('// Pre-generate zone overlay textures'),
    ),
    /this\.add\.image\(/,
  );
});

test('signals and debris outside every camera are culled, while tracker-only props stay visible', () => {
  const context = loadViewportCullingContext();
  const prop = (x) => ({ x, y: 10, cameraFilter: 0, setVisible(value) { this.visible = value; } });
  const nearSignal = prop(10);
  const farSignal = prop(500);
  const trackerDebris = prop(110);
  const farDebris = prop(600);
  const scene = {
    cameras: { main: { id: 1 } },
    trafficSignalSprites: new Map([['near', nearSignal], ['far', farSignal]]),
    debrisSprites: new Map([['tracker', trackerDebris], ['far', farDebris]]),
  };
  context.scene = scene;
  vm.runInContext(`updateSpriteViewportCulling(scene, [
    { minX: 0, maxX: 50, minY: 0, maxY: 50 },
    { minX: 100, maxX: 150, minY: 0, maxY: 50 },
  ])`, context);
  assert.equal(nearSignal.visible, true);
  assert.equal(farSignal.visible, false);
  assert.equal(trackerDebris.visible, true);
  assert.equal(trackerDebris.cameraFilter & 1, 1);
  assert.equal(farDebris.visible, false);
  vm.runInContext('updateSpriteViewportCulling(scene, { minX: 450, maxX: 650, minY: 0, maxY: 50 })', context);
  assert.equal(farSignal.visible, true, 'panning brings the signal back');
  assert.equal(farDebris.visible, true, 'panning brings the debris back');
  assert.equal(farSignal.cameraFilter & 1, 0);
});

test('railings and roadside furniture only show once zoomed in past SMALL_STREET_PROP_MIN_ZOOM', () => {
  const context = loadViewportCullingContext();
  const prop = (x) => ({ x, y: 10, cameraFilter: 0, visible: true, setVisible(value) { this.visible = value; } });
  const railing = prop(10);
  const bin = prop(20);
  const signal = prop(30);
  const scene = {
    cameras: { main: { id: 1, zoom: 0.5 } },
    pedestrianRailingSprites: new Map([['r', railing]]),
    streetFurnitureSprites: new Map([['b', bin]]),
    trafficSignalSprites: new Map([['s', signal]]),
  };
  context.scene = scene;
  const cull = () => vm.runInContext('updateSpriteViewportCulling(scene, { minX: 0, maxX: 50, minY: 0, maxY: 50 })', context);
  cull();
  assert.equal(railing.visible, false, 'a few pixels tall at the view a city opens at: hidden');
  assert.equal(bin.visible, false);
  assert.equal(signal.visible, true, 'signals are unaffected');
  scene.cameras.main.zoom = 1.6;
  cull();
  assert.equal(railing.visible, true, 'zoomed in: back on screen');
  assert.equal(bin.visible, true);
});

test('lamp posts and signal poles hide when zoomed far out in daylight, and stay after dark', () => {
  const context = loadViewportCullingContext();
  const prop = (x) => ({ x, y: 10, cameraFilter: 0, visible: true, setVisible(value) { this.visible = value; } });
  const lamp = prop(10);
  const signal = prop(20);
  const building = prop(30);
  const scene = {
    cameras: { main: { id: 1, zoom: 0.4 } },
    streetLampSprites: new Map([['l', lamp]]),
    trafficSignalSprites: new Map([['s', signal]]),
    buildingSprites: new Map([['b', building]]),
  };
  context.scene = scene;
  const cull = () => vm.runInContext('updateSpriteViewportCulling(scene, { minX: 0, maxX: 50, minY: 0, maxY: 50 })', context);
  cull();
  assert.equal(lamp.visible, false, 'a few pixels tall at zoom 0.4 in daylight');
  assert.equal(signal.visible, false);
  assert.equal(building.visible, true, 'buildings are unaffected');
  scene.streetLampsLit = true;
  cull();
  assert.equal(lamp.visible, true, 'after dark the lit lamps draw the streets');
  assert.equal(signal.visible, true, 'and the signal halos with them');
  scene.streetLampsLit = false;
  scene.cameras.main.zoom = 0.8;
  cull();
  assert.equal(lamp.visible, true, 'zoomed in past ROAD_POLE_MIN_ZOOM');
  assert.equal(signal.visible, true);
  const lamps = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'street-lamps.js'), 'utf8');
  assert.match(lamps, /if \(lit !== !!scene\.streetLampsLit\) scene\.terrainViewportCacheKey = null;/, 'dusk and dawn re-cull');
});

test('Phaser follows display rAF without divisor-based hard frame limiting', () => {
  assert.match(mainSource, /fps:\s*\{\s*target:\s*60,\s*limit:\s*0,/);
  assert.doesNotMatch(mainSource, /fps:\s*\{\s*target:\s*60,\s*limit:\s*(?:60|75),/);
});

test('depth-sorted trees share the standard WebGL pipeline with buildings', () => {
  assert.doesNotMatch(mainSource, /class TreeAlphaPipeline/);
  assert.doesNotMatch(mainSource, /setPipeline\(['"]TreeAlphaPipeline['"]\)/);
  assert.doesNotMatch(mainSource, /pipelines\.add\(['"]TreeAlphaPipeline['"]/);
  assert.match(mainSource, /Keeping trees on[\s\S]*?default MultiPipeline[\s\S]*?same[\s\S]*?WebGL batch/);
});

test('map controls expose music and independently wired top-right zoom buttons', () => {
  assert.match(htmlSource, /data-speed="2"[\s\S]*?<\/div>\s*<button id="btn-map-music"/, 'music sits right after the 8x speed button');
  assert.match(htmlSource, /id="btn-map-zoom-out"[\s\S]*?id="map-zoom-label"[\s\S]*?id="btn-map-zoom-in"/);
  assert.match(mainSource, /btn\.id === 'btn-map-music'\) toggleMusic\(\)/);
  assert.match(htmlSource, /id="city-minimap"[\s\S]*?id="btn-rotate-ccw"[\s\S]*?id="btn-rotate-cw"[\s\S]*?<\/aside>/, 'rotate arrows sit on the city minimap');
  assert.match(mainSource, /const zoomControl = document\.querySelector\('\.map-zoom-control'\)/);
  assert.match(mainSource, /zoomControl\.addEventListener\('click',[\s\S]*?btn\.id === 'btn-map-zoom-in'\) changeMapZoom\(activeScene, 1\)/);
  assert.match(mainSource, /zoomOutButton\.disabled = !!camera && currentZoom <= getMapZoomMin\(\)/);
  assert.match(mainSource, /zoomInButton\.disabled = !!camera && currentZoom >= MAP_ZOOM_MAX/);
  assert.match(mainSource, /updateMapNavigationControls\(scene\)/);
});

test('top-right zoom buttons dispatch both zoom directions from their own container', () => {
  const start = mainSource.indexOf('function setupRotateCluster()');
  const end = mainSource.indexOf('\n}\n', start) + 3;
  let zoomClick = null;
  let pointerDown = null;
  const directions = [];
  const zoomControl = {
    addEventListener(type, listener) {
      if (type === 'click') zoomClick = listener;
      if (type === 'pointerdown') pointerDown = listener;
    },
  };
  const context = vm.createContext({
    activeScene: { id: 'scene' },
    changeMapZoom: (scene, direction) => directions.push([scene.id, direction]),
    document: {
      getElementById: () => null,
      querySelector: (selector) => selector === '.map-zoom-control' ? zoomControl : null,
    },
    setupMapKeyboardNavigation: () => {},
    updateMapNavigationControls: () => {},
  });
  vm.runInContext(mainSource.slice(start, end), context);
  vm.runInContext('setupRotateCluster()', context);

  assert.equal(typeof zoomClick, 'function');
  let propagationStopped = false;
  pointerDown({ stopPropagation: () => { propagationStopped = true; } });
  assert.equal(propagationStopped, true);
  zoomClick({ target: { closest: () => ({ id: 'btn-map-zoom-out', disabled: false }) } });
  zoomClick({ target: { closest: () => ({ id: 'btn-map-zoom-in', disabled: false }) } });
  zoomClick({ target: { closest: () => ({ id: 'btn-map-zoom-in', disabled: true }) } });
  assert.deepEqual(directions, [['scene', -1], ['scene', 1]]);
});

test('arrow keys pan the camera continuously but leave form controls and dialogs alone', () => {
  assert.match(mainSource, /new Set\(\['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'\]\)/);
  assert.match(mainSource, /input, textarea, select, button, \[contenteditable="true"\]/);
  assert.match(mainSource, /querySelectorAll\('\.sim-dialog'\)/);
  assert.match(mainSource, /updateKeyboardMapPan\(this, delta\);[\s\S]*?updateTerrainViewportCulling\(this\);/);
  assert.match(mainSource, /camera\.scrollX \+= \(horizontal \/ magnitude\) \* worldDistance/);
  assert.match(mainSource, /camera\.scrollY \+= \(vertical \/ magnitude\) \* worldDistance/);
});

test('profiler separates raw frame cadence from update and render durations', () => {
  const scene = {
    children: { list: Array(80).fill({}) },
    cameras: { main: { renderList: Array(20).fill({}) } },
    textures: { list: {}, exists: () => false },
    viewportCullStats: { activeTerrain: 16, terrainCandidates: 25 },
  };
  calibrator.setVisualRouteCalibrationTestModeEnabled(true);
  calibrator.recordVisualRoutePerformanceFrameStart(scene, 100);
  calibrator.recordVisualRoutePerformanceFrameStart(scene, 120);
  calibrator.recordVisualRoutePerformanceFrameStart(scene, 142);
  calibrator.recordVisualRoutePerformanceDuration(scene, 'update', 4);
  calibrator.recordVisualRoutePerformanceDuration(scene, 'render', 8);
  const snapshot = calibrator.getVisualRoutePerformanceSnapshot(scene);
  calibrator.setVisualRouteCalibrationTestModeEnabled(false);

  assert.equal(snapshot.frame.averageMs, 21);
  assert.equal(snapshot.frame.p95Ms, 22);
  assert.equal(snapshot.sections.update.averageMs, 4);
  assert.equal(snapshot.sections.render.averageMs, 8);
  assert.deepEqual(snapshot.objects, {
    displayList: 80,
    rendered: 20,
    activeTerrain: 16,
    terrainCandidates: 25,
    terrainObjects: 0,
    buildingSpriteReferences: 0,
    uniqueBuildingSprites: 0,
    treeTiles: 0,
    zoneOverlays: 0,
  });
});

test('legacy terrain and park keys resolve to canonical textures without duplicate preloads', () => {
  assert.match(mainSource, /hill_plateau:\s*'ground_full'/);
  assert.match(mainSource, /park_small:\s*'park_small_open'/);
  assert.doesNotMatch(mainSource, /load\.image\('hill_plateau'/);
  assert.doesNotMatch(mainSource, /load\.image\('park_small'/);
});

test('growth quality maps are reused within a game month and rebuilt at the boundary', () => {
  const end = growthSource.indexOf('function isBuildingHighScoreVisual');
  assert.ok(end > 0, 'growth cache functions must remain extractable');
  let landValueBuilds = 0;
  const context = vm.createContext({
    Date,
    Map,
    Math,
    Number,
    TICKS_PER_MONTH: 4,
    city: { tick: 0 },
    computeLandValueMap: () => {
      landValueBuilds++;
      return [[landValueBuilds]];
    },
    createResidentialQualityContext: (landValueMap) => ({ landValueMap, economy: 0 }),
    createCommercialQualityContext: (landValueMap) => ({ landValueMap, economy: 0 }),
    getResidentialEconomyScore: () => 0.5,
    getCommercialEconomyScore: () => 0.6,
    performance,
  });
  vm.runInContext(growthSource.slice(0, end), context, { filename: 'growth-cache.js' });
  vm.runInContext(`
    first = getZoneGrowthQualityContexts();
    city.tick = 1;
    second = getZoneGrowthQualityContexts();
    city.tick = 4;
    third = getZoneGrowthQualityContexts();
    stats = getZoneGrowthQualityContextCacheStats();
  `, context);

  assert.equal(landValueBuilds, 2);
  assert.equal(context.first, context.second);
  assert.notEqual(context.second, context.third);
  assert.equal(context.stats.hits, 1);
  assert.equal(context.stats.rebuilds, 2);
});

test('mature-city quality-map rebuild is prepared before the monthly budget tick', () => {
  const end = growthSource.indexOf('function isBuildingHighScoreVisual');
  assert.ok(end > 0, 'growth cache functions must remain extractable');
  const stages = [];
  const context = vm.createContext({
    Date,
    Map,
    Math,
    Number,
    TICKS_PER_MONTH: 4,
    city: { tick: 0 },
    computeLandValueMap: () => ({ source: 'initial' }),
    computeTreeCanopyMap: () => { stages.push('canopy'); return { canopy: true }; },
    computePollutionMap: (canopy) => { stages.push('pollution'); return { canopy }; },
    computeLandValueInfluenceMaps: () => { stages.push('influences'); return { influence: true }; },
    composeLandValueMap: () => { stages.push('compose'); return { source: 'staged' }; },
    createResidentialQualityContext: (landValueMap) => ({ landValueMap, economy: 0 }),
    createCommercialQualityContext: (landValueMap) => ({ landValueMap, economy: 0 }),
    getResidentialEconomyScore: () => 0.5,
    getCommercialEconomyScore: () => 0.6,
    performance,
  });
  vm.runInContext(growthSource.slice(0, end), context, { filename: 'growth-staged-cache.js' });
  vm.runInContext(`
    initial = getZoneGrowthQualityContexts();
    city.tick = 1;
    afterCanopy = getZoneGrowthQualityContexts();
    city.tick = 2;
    afterPollution = getZoneGrowthQualityContexts();
    city.tick = 3;
    afterInfluences = getZoneGrowthQualityContexts();
    city.tick = 4;
    completed = getZoneGrowthQualityContexts();
    stagedStats = getZoneGrowthQualityContextCacheStats();
  `, context);

  assert.equal(context.afterCanopy, context.initial);
  assert.equal(context.afterPollution, context.initial);
  assert.equal(context.afterInfluences, context.initial);
  assert.notEqual(context.completed, context.initial);
  assert.equal(context.completed.landValueMap.source, 'staged');
  assert.deepEqual(stages, ['canopy', 'pollution', 'influences', 'compose']);
  assert.equal(context.stagedStats.rebuilds, 2);
  assert.equal(context.stagedStats.pendingStage, null);
});

test('growth reuses a sparse zoned-tile index until zoning changes', () => {
  const end = growthSource.indexOf('function isBuildingHighScoreVisual');
  assert.ok(end > 0, 'growth cache functions must remain extractable');
  const context = vm.createContext({
    Date,
    MAP_HEIGHT: 3,
    MAP_WIDTH: 4,
    Math,
    Number,
    TICKS_PER_MONTH: 4,
    ZONE_NONE: 0,
    city: { tick: 0 },
    performance,
    zoneMap: [
      [0, 1, 0, 2],
      [0, 0, 0, 0],
      [3, 0, 1, 0],
    ],
  });
  vm.runInContext(growthSource.slice(0, end), context, { filename: 'growth-tile-cache.js' });
  vm.runInContext(`
    first = getZoneGrowthTiles();
    second = getZoneGrowthTiles();
    zoneMap[0][1] = ZONE_NONE;
    invalidateZoneGrowthTileCache();
    third = getZoneGrowthTiles();
    tileStats = getZoneGrowthTileCacheStats();
  `, context);

  assert.equal(context.first, context.second);
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.first.map(({ id }) => id))),
    ['0:1', '0:3', '2:0', '2:2'],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.third.map(({ id }) => id))),
    ['0:3', '2:0', '2:2'],
  );
  assert.equal(context.tileStats.hits, 1);
  assert.equal(context.tileStats.rebuilds, 2);
  context.isWorldGameActive = () => true;
  context.shouldRenderWorldTile = row => row === 0;
  vm.runInContext('detailed = getDetailedZoneGrowthTiles()', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.detailed.map(tile => tile.id))), ['0:3']);
  assert.equal(context.third.length, 3, 'unloaded zones stay authoritative in the aggregate index');
});

test('monthly economy reuses the land-value map already built by growth', () => {
  assert.match(
    economySource,
    /getCachedZoneGrowthLandValueMap\(\)[\s\S]*?computeAverageLandValueFromMap\(cachedLandValueMap\)/,
  );
  assert.match(economySource, /sim\.economy\.\$\{section\}/);
  assert.match(economySource, /function computeAverageLandValueFromMap[\s\S]*?getZoneGrowthTiles\(\)/);
});

test('crime and happiness iterate the sparse zoned-tile index', () => {
  assert.match(simulationSource, /function forEachSimulationZonedTile[\s\S]*?getZoneGrowthTiles\(\)/);
  assert.match(simulationSource, /function updateCrimeRateIndex[\s\S]*?forEachSimulationZonedTile/);
  assert.match(simulationSource, /function computeHappiness[\s\S]*?forEachSimulationZonedTile/);
});

test('traffic reuses sparse road and zone indexes between network edits', () => {
  assert.match(infrastructureSource, /let trafficRoadTilesCache = null/);
  assert.match(infrastructureSource, /function updateTrafficMap[\s\S]*?getTrafficRoadTiles\(\)/);
  assert.match(infrastructureSource, /function updateTrafficMap[\s\S]*?getZoneGrowthTiles\(\)/);
  assert.match(
    infrastructureSource,
    /function markTrafficNetworkDirty[\s\S]*?trafficRoadTilesCache = null[\s\S]*?trafficRouteCache\.clear\(\)/,
  );
  assert.doesNotMatch(
    infrastructureSource.match(/function updateTrafficMap\(\)[\s\S]*?\/\/ Accumulate demand/)?.[0] ?? '',
    /trafficMap\[r\]\[c\] = 0/,
  );
});

test('annual autosave is scheduled after the simulation task yields', () => {
  assert.match(mainSource, /function triggerAutosave\(\)[\s\S]*?scheduleAnnualAutosave\(\)/);
  assert.doesNotMatch(
    mainSource.match(/function triggerAutosave\(\)[\s\S]*?\n\}/)?.[0] ?? '',
    /\bsaveGame\(true\);/,
  );
});

test('residential tree/scenic scores are cached per game month and shared across lookups', () => {
  const start = simulationSource.indexOf('let residentialEnvironmentScoreBucket');
  const end = simulationSource.indexOf('function getLocalHealthPollutionPressure', start);
  assert.ok(start >= 0 && end > start, 'residential environment score cache must remain extractable');

  let calls = 0;
  const context = vm.createContext({
    Map,
    Math,
    Number,
    MAP_WIDTH: 16,
    TICKS_PER_MONTH: 4,
    city: { tick: 0 },
    getTreeInfluenceValue: (row, col) => { calls++; return row + col * 0.01; },
    getScenicValue: (row, col) => row - col * 0.01,
  });
  vm.runInContext(simulationSource.slice(start, end), context, { filename: 'residential-environment-score.js' });

  vm.runInContext(`
    first = getResidentialEnvironmentScore(2, 3);
    second = getResidentialEnvironmentScore(2, 3);
    city.tick = 3;
    third = getResidentialEnvironmentScore(2, 3);
  `, context);
  assert.equal(calls, 1, 'repeated lookups within the same game month must not recompute');
  assert.equal(context.first, context.second);
  assert.equal(context.first, context.third);
  assert.ok(Math.abs(context.first.tree - 2.03) < 1e-9);
  assert.ok(Math.abs(context.first.scenic - 1.97) < 1e-9);

  vm.runInContext('city.tick = 4; fourth = getResidentialEnvironmentScore(2, 3);', context);
  assert.equal(calls, 2, 'crossing a month boundary must rebuild the cache');
  assert.notEqual(context.fourth, context.first);
  assert.ok(Math.abs(context.fourth.tree - context.first.tree) < 1e-9);

  vm.runInContext(
    'invalidateResidentialEnvironmentScoreCache(); fifth = getResidentialEnvironmentScore(2, 3);',
    context,
  );
  assert.equal(calls, 3, 'explicit invalidation must force a recompute even mid-month');
});

test('happiness and health pressure read tree/scenic scores through the cache, not raw per-tile scans', () => {
  assert.doesNotMatch(simulationSource, /treeScore \+= getTreeInfluenceValue/);
  assert.doesNotMatch(simulationSource, /scenicScore \+= getScenicValue/);
  assert.match(simulationSource, /const env = getResidentialEnvironmentScore\(r, c\);/);
  assert.match(simulationSource, /pressure -= getResidentialEnvironmentScore\(row, col\)\.tree \* 0\.10;/);
});

test('the map opens at 1×, half the old view, and counts from 0.4× to 6×', () => {
  const constants = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'constants.js'), 'utf8');
  const main = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'main.js'), 'utf8');
  const pick = (name) => main.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`))[0];
  const context = vm.createContext({ isWorldGameActive: () => context.world });
  vm.runInContext(constants.match(/const MAP_ZOOM_BASE[\s\S]*?const MAP_ZOOM_MAX = \d;/)[0], context);
  vm.runInContext(['clampMapZoom', 'getMapZoomMin', 'formatMapZoomLabel'].map(pick).join('\n'), context);
  const label = (zoom) => vm.runInContext(`formatMapZoomLabel(${zoom})`, context);
  assert.deepEqual([label(0.5), label(0.05), label(9), label(1), label(NaN)], ['1×', '0.4×', '6×', '2×', '1×']);
  context.world = true;
  assert.equal(label(0.05), '0.8×', 'the all-Hong Kong world keeps its old farthest view');
});
