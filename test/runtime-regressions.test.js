const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { after, before, test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');

function createSaveVm() {
  const source = fs.readFileSync(path.join(ROOT, 'save.js'), 'utf8');
  const context = vm.createContext({
    AbortController,
    Array,
    console,
    fetch: async () => { throw new Error('Unexpected fetch'); },
    JSON,
    MAP_HEIGHT: 3,
    MAP_WIDTH: 4,
    MAP_ZOOM_BASE: 0.5,
    MAP_ZOOM_MIN: 0.2,
    MAP_ZOOM_MAX: 3,
    Math,
    Number,
    Object,
    Promise,
    ROAD_TILE_SET_DEFAULT_ID: 'default',
    Set,
    String,
    TREE_SYSTEM_VERSION: 1,
    BARE_LAND_VERSION: 1,
    clearTimeout,
    setTimeout,
  });
  vm.runInContext(source, context, { filename: 'save.js' });
  return context;
}

test('compact v15 maps and sparse trees round-trip exactly', () => {
  const context = createSaveVm();
  context.layers = {
    mapData: [[1, 1, 2, 2], [1, 5, 5, 2], [6, 6, 1, 1]],
    heightMap: [[0, 0, 0, 0], [0, 0, 0, 0], [2, 2, 0, 0]],
    zoneMap: [[0, 1, 1, 0], [0, 2, 3, 0], [0, 0, 0, 0]],
    zoneDensityMap: [[1, 1, 2, 1], [1, 2, 3, 1], [1, 1, 1, 1]],
  };
  // encodeCompactTreeMap/encodeCompactRleMap (for bridgeMap/roadUnderlayMap) check `instanceof
  // Map` - built via vm.runInContext so they belong to the context's own realm, avoiding a
  // cross-realm instanceof failure.
  vm.runInContext(`
    layers.treeMap = new Map([['0:1', { species: 'banyan', age: 6, variant: 0.37, count: 2 }], ['2:2', { species: 'palmLeaf', age: 2, variant: 0.91, count: 1 }]]);
    layers.bridgeMap = new Map([['1:1', 'deck:row'], ['1:2', 'deck:row']]);
    layers.roadUnderlayMap = new Map([['1:1', 5], ['1:2', 5]]);
  `, context);
  vm.runInContext(`
    encoded = {
      version: 15,
      mapData: encodeCompactRleMap(layers.mapData, 'mapData'),
      heightMap: encodeCompactRleMap(layers.heightMap, 'heightMap'),
      bridgeMap: encodeCompactRleMap(layers.bridgeMap, 'bridgeMap'),
      roadUnderlayMap: encodeCompactRleMap(layers.roadUnderlayMap, 'roadUnderlayMap'),
      zoneMap: encodeCompactRleMap(layers.zoneMap, 'zoneMap'),
      zoneDensityMap: encodeCompactRleMap(layers.zoneDensityMap, 'zoneDensityMap'),
      treeMap: encodeCompactTreeMap(layers.treeMap),
    };
    decoded = decodeSaveDataForLoad(encoded);
  `, context);
  // mapData/heightMap/zoneMap/zoneDensityMap decode into typed-array rows (createFilledTypedMap);
  // JSON.stringify serializes those as {"0":1,...} objects rather than [1,...] arrays, so compare
  // via plain-array rows instead of round-tripping through JSON.
  const plainRows = (rows) => rows.map((row) => Array.from(row));
  assert.deepEqual(plainRows(context.decoded.mapData), context.layers.mapData);
  assert.deepEqual(plainRows(context.decoded.heightMap), context.layers.heightMap);
  assert.deepEqual(Object.fromEntries(context.decoded.bridgeMap), Object.fromEntries(context.layers.bridgeMap));
  assert.deepEqual(Object.fromEntries(context.decoded.roadUnderlayMap), Object.fromEntries(context.layers.roadUnderlayMap));
  assert.deepEqual(plainRows(context.decoded.zoneMap), context.layers.zoneMap);
  assert.deepEqual(plainRows(context.decoded.zoneDensityMap), context.layers.zoneDensityMap);
  assert.deepEqual(Object.fromEntries(context.decoded.treeMap), Object.fromEntries(context.layers.treeMap));
});

test('compact decoder rejects corrupt runs and leaves v14 saves compatible', () => {
  const context = createSaveVm();
  context.corrupt = { encoding: 'rle-row-major-v1', width: 4, height: 3, runs: [1, 11] };
  assert.throws(
    () => vm.runInContext("decodeCompactRleMap(corrupt, 'mapData')", context),
    /decoded 11 of 12 cells/,
  );
  assert.equal(vm.runInContext('legacy = { version: 14, mapData: [[1]] }; decodeSaveDataForLoad(legacy) === legacy', context), true);
});

test('saved viewpoints preserve logical map position, zoom and rotation', () => {
  const context = createSaveVm();
  Object.assign(context, {
    mapRotation: 3,
    worldToLogicalPoint: (_scene, x, y) => ({ x: x / 50, y: y / 50 }),
    logicalPointToWorld: (_scene, logical) => ({ x: logical.x * 10, y: logical.y * 10 }),
  });
  const camera = {
    width: 100,
    height: 80,
    scrollX: 15,
    scrollY: 20,
    zoom: 2,
    setZoom(value) { this.zoom = value; },
  };
  context.scene = { cameras: { main: camera } };

  vm.runInContext('capturedViewpoint = captureCurrentViewpoint(scene)', context);
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.capturedViewpoint)),
    { centerCol: 1.3, centerRow: 1.2, zoom: 2, rotation: 3, trueCenter: true },   // (the camera's own middle, whatever the zoom)
  );

  vm.runInContext(`
    restoredViewpoint = restoreSavedViewpoint(scene, {
      centerCol: 2.5,
      centerRow: 1.5,
      zoom: 1.5,
      rotation: 1,
    });
  `, context);
  assert.equal(context.restoredViewpoint, true);
  assert.equal(camera.zoom, 1.5);
  assert.ok(Math.abs(camera.scrollX - (25 - 100 / 3)) < 1e-9);
  assert.ok(Math.abs(camera.scrollY - (15 - 80 / 3)) < 1e-9);
  assert.equal(context.mapRotation, 1);

  // (above: a save from before, whose centre was written a zoom's worth off; now the true middle)
  vm.runInContext('restoreSavedViewpoint(scene, { centerCol: 2.5, centerRow: 1.5, zoom: 0.5, rotation: 1, trueCenter: true })', context);
  assert.deepEqual([camera.scrollX, camera.scrollY], [25 - 50, 15 - 40]);
});

test('saved viewpoint normalization clamps corrupt camera values and supports old saves', () => {
  const context = createSaveVm();
  vm.runInContext(`
    missingViewpoint = normalizeSavedViewpoint(undefined);
    clampedViewpoint = normalizeSavedViewpoint({
      centerCol: -100,
      centerRow: 999,
      zoom: 20,
      rotation: -1,
    });
  `, context);
  assert.equal(context.missingViewpoint, null);
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.clampedViewpoint)),
    { centerCol: 0, centerRow: 2, zoom: 3, rotation: 3 },
  );
});

test('save requests serialize an immutable snapshot before entering the queue', async () => {
  const context = createSaveVm();
  Object.assign(context, {
    activeScene: {
      cameras: {
        main: { width: 40, height: 30, scrollX: 0, scrollY: 0, zoom: 1 },
      },
    },
    worldToLogicalPoint: () => ({ x: 1.5, y: 1 }),
    city: { name: 'City A', population: 10, year: 1900, month: 1, budget: 5000 },
    currentSeed: 'seed',
    mapData: Array.from({ length: 3 }, () => Array(4).fill(1)),
    heightMap: Array.from({ length: 3 }, () => Array(4).fill(0)),
    zoneMap: Array.from({ length: 3 }, () => Array(4).fill(0)),
    zoneDensityMap: Array.from({ length: 3 }, () => Array(4).fill(1)),
    buildingData: { '1:1': { type: 'residential', nested: { value: 'A' } } },
    powerSources: new Set(),
    powerLineSet: new Set(),
    lowDensityLockSet: new Set(),
    roadTileCount: 0,
    getDefaultCityName: () => 'Default',
    getCurrentRoadTileSetId: () => 'default',
    showToast: () => {},
    t: (key) => key,
  });
  // encodeCompactDebrisMap/encodeCompactTreeMap/encodeCompactRleMap (for bridgeMap/
  // roadUnderlayMap) check `instanceof Map` - built via vm.runInContext so they belong to the
  // context's own realm, avoiding a cross-realm instanceof failure.
  vm.runInContext('debrisMap = new Map(); treeMap = new Map(); bridgeMap = new Map(); roadUnderlayMap = new Map();', context);
  const bodies = [];
  context.fetch = async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ id: 1 }) };
  };

  const saving = vm.runInContext('saveGame(false)', context);
  context.city.name = 'City B';
  context.buildingData['1:1'].nested.value = 'B';
  assert.equal(await saving, true);
  assert.equal(bodies[0].city_name, 'City A');
  assert.equal(bodies[0].save_data.buildingData['1:1'].nested.value, 'A');
  assert.deepEqual(
    bodies[0].save_data.viewpoint,
    { centerCol: 1.5, centerRow: 1, zoom: 1, rotation: 0, trueCenter: true },
  );
});

test('autosave stringification runs in a worker without losing snapshot immutability', async () => {
  const context = createSaveVm();
  let workerPosts = 0;
  class FakeWorker {
    postMessage(message) {
      workerPosts++;
      const captured = JSON.parse(JSON.stringify(message.payload));
      Promise.resolve().then(() => {
        this.onmessage({
          data: { id: message.id, body: JSON.stringify(captured) },
        });
      });
    }

    terminate() {}
  }
  Object.assign(context, {
    Worker: FakeWorker,
    Blob: class FakeBlob {},
    URL: {
      createObjectURL: () => 'blob:save-serializer',
      revokeObjectURL: () => {},
    },
    activeScene: {
      cameras: {
        main: { width: 40, height: 30, scrollX: 0, scrollY: 0, zoom: 1 },
      },
    },
    worldToLogicalPoint: () => ({ x: 1.5, y: 1 }),
    city: { name: 'Worker City', population: 10, year: 1900, month: 1, budget: 5000 },
    currentSeed: 'seed',
    mapData: Array.from({ length: 3 }, () => Array(4).fill(1)),
    heightMap: Array.from({ length: 3 }, () => Array(4).fill(0)),
    zoneMap: Array.from({ length: 3 }, () => Array(4).fill(0)),
    zoneDensityMap: Array.from({ length: 3 }, () => Array(4).fill(1)),
    buildingData: { '1:1': { type: 'residential', nested: { value: 'A' } } },
    powerSources: new Set(),
    powerLineSet: new Set(),
    lowDensityLockSet: new Set(),
    roadTileCount: 0,
    getDefaultCityName: () => 'Default',
    getCurrentRoadTileSetId: () => 'default',
    showToast: () => {},
    t: (key) => key,
  });
  // encodeCompactDebrisMap/encodeCompactTreeMap/encodeCompactRleMap (for bridgeMap/
  // roadUnderlayMap) check `instanceof Map` - built via vm.runInContext so they belong to the
  // context's own realm, avoiding a cross-realm instanceof failure.
  vm.runInContext('debrisMap = new Map(); treeMap = new Map(); bridgeMap = new Map(); roadUnderlayMap = new Map();', context);
  const bodies = [];
  const metrics = [];
  context.recordVisualRoutePerformanceOperation = (section, duration, details) => {
    metrics.push({ section, duration, details });
  };
  context.fetch = async (url, options) => {
    bodies.push({ url, body: JSON.parse(options.body) });
    return { ok: true, json: async () => ({ id: 1 }) };
  };

  const saving = vm.runInContext('saveGame(true)', context);
  context.city.name = 'Changed City';
  context.buildingData['1:1'].nested.value = 'B';

  assert.equal(await saving, true);
  assert.equal(workerPosts, 1);
  assert.equal(bodies[0].url, '/api/saves/autosave');
  assert.equal(bodies[0].body.city_name, 'Worker City');
  assert.equal(bodies[0].body.save_data.buildingData['1:1'].nested.value, 'A');
  assert.equal(
    metrics.find((entry) => entry.section === 'save.autosave.serialize')?.details.offThread,
    true,
  );
});

test('save session generations preserve a successful slot on failed load and reject stale responses', async () => {
  const installSaveState = (context) => {
    Object.assign(context, {
      activeScene: { scene: {}, tileSprites: [], buildingSprites: new Map(), zoneOverlays: new Map() },
      city: { name: 'Race City', population: 10, year: 1900, month: 1, budget: 5000 },
      currentSeed: 'seed',
      mapData: Array.from({ length: 3 }, () => Array(4).fill(1)),
      heightMap: Array.from({ length: 3 }, () => Array(4).fill(0)),
      zoneMap: Array.from({ length: 3 }, () => Array(4).fill(0)),
      zoneDensityMap: Array.from({ length: 3 }, () => Array(4).fill(1)),
      buildingData: {}, powerSources: new Set(), powerLineSet: new Set(), lowDensityLockSet: new Set(), roadTileCount: 0,
      getDefaultCityName: () => 'Default', getCurrentRoadTileSetId: () => 'default',
      showToast: () => {}, t: (key) => key,
      window: { setTimeout },
      console: { error: () => {}, log: console.log, warn: console.warn },
    });
    // encodeCompactDebrisMap/encodeCompactTreeMap/encodeCompactRleMap (for bridgeMap/
    // roadUnderlayMap) check `instanceof Map` - built via vm.runInContext so they belong to the
    // context's own realm, avoiding a cross-realm instanceof failure.
    vm.runInContext('debrisMap = new Map(); treeMap = new Map(); bridgeMap = new Map(); roadUnderlayMap = new Map();', context);
  };

  const failedLoadContext = createSaveVm();
  installSaveState(failedLoadContext);
  let releaseFirstSave;
  const firstSaveGate = new Promise((resolve) => { releaseFirstSave = resolve; });
  failedLoadContext.fetch = async (_url, options = {}) => {
    if (options.method === 'POST') {
      await firstSaveGate;
      return { ok: true, json: async () => ({ id: 123 }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const firstSave = vm.runInContext('saveGame(false)', failedLoadContext);
  const failedLoad = vm.runInContext('loadSaveById(999, activeScene)', failedLoadContext);
  releaseFirstSave();
  assert.equal(await firstSave, true);
  assert.equal(await failedLoad, false);
  assert.equal(vm.runInContext('currentSaveId', failedLoadContext), 123);

  const newCityContext = createSaveVm();
  installSaveState(newCityContext);
  let releaseStaleSave;
  const staleSaveGate = new Promise((resolve) => { releaseStaleSave = resolve; });
  newCityContext.fetch = async () => {
    await staleSaveGate;
    return { ok: true, json: async () => ({ id: 456 }) };
  };
  const staleSave = vm.runInContext('saveGame(false)', newCityContext);
  vm.runInContext('beginNewCitySaveSession()', newCityContext);
  releaseStaleSave();
  assert.equal(await staleSave, true);
  assert.equal(vm.runInContext('currentSaveId', newCityContext), null);

  const deletedSlotContext = createSaveVm();
  installSaveState(deletedSlotContext);
  vm.runInContext('currentSaveId = 999', deletedSlotContext);
  const methods = [];
  deletedSlotContext.fetch = async (_url, options = {}) => {
    methods.push(options.method);
    if (options.method === 'PUT') return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 201, json: async () => ({ id: 777 }) };
  };
  assert.equal(await vm.runInContext('saveGame(false)', deletedSlotContext), true);
  assert.deepEqual(methods, ['PUT', 'POST']);
  assert.equal(vm.runInContext('currentSaveId', deletedSlotContext), 777);
});

test('annual autosaves yield out of the simulation task and cancel on city changes', () => {
  const context = createSaveVm();
  const pending = new Map();
  const cleared = [];
  let nextTimerId = 1;
  context.setTimeout = (callback) => {
    const id = nextTimerId++;
    pending.set(id, callback);
    return id;
  };
  context.clearTimeout = (id) => {
    cleared.push(id);
    pending.delete(id);
  };
  vm.runInContext(`
    autosaveCalls = [];
    saveGame = (silent) => { autosaveCalls.push(silent); return Promise.resolve(true); };
    firstScheduled = scheduleAnnualAutosave();
    duplicateScheduled = scheduleAnnualAutosave();
  `, context);

  assert.equal(context.firstScheduled, true);
  assert.equal(context.duplicateScheduled, false);
  assert.equal(context.autosaveCalls.length, 0);
  assert.equal(pending.size, 1);
  const [firstId, firstCallback] = [...pending.entries()][0];
  pending.delete(firstId);
  firstCallback();
  assert.deepEqual(JSON.parse(JSON.stringify(context.autosaveCalls)), [true]);

  vm.runInContext('scheduleAnnualAutosave(); beginNewCitySaveSession();', context);
  assert.equal(pending.size, 0);
  assert.equal(cleared.length, 1);
});

test('repeated city normalization preserves live forum and market references', () => {
  const source = fs.readFileSync(path.join(ROOT, 'city-state.js'), 'utf8');
  const start = source.indexOf('const _normalizedCityStateObjects');
  const end = source.indexOf('let _buildingCountCache', start);
  assert.ok(start >= 0 && end > start);
  const context = vm.createContext({
    city: {
      departmentBudgets: {}, activePolicies: {}, council: {}, loans: [], nextLoanId: 1,
      stockMarket: { hsi: 100, prevHsi: 100, regime: 'range', regimeMonthsLeft: 0, stocks: [{ symbol: 'A', price: 10, prevPrice: 10, history: [10], listed: true }] },
      temporaryEffects: [], weather: {}, districtSigns: [], aiNews: { history: [] },
      forumPosts: [{ id: 'post-1', headline: 'Test', image: 'UI/News/rainstorm.png', body: ['Body'], social: { clowns: '3', comments: [] } }],
      year: 1900, month: 1,
    },
    clampDepartmentBudget: (value) => Number.isFinite(Number(value)) ? Number(value) : 100,
    normalizeCouncilState: (value) => ({ ...value, normalized: true }),
    createDefaultStockMarketState: () => ({
      hsi: 100, prevHsi: 100, regime: 'range', regimeMonthsLeft: 0, lastRotationTick: 0,
      stocks: [{ symbol: 'A', name: 'A', sector: 'test', basePrice: 10, price: 10, prevPrice: 10, history: [10], fairValue: 10, idioShock: 0, sharesOutstanding: 1, isHSI: true, listed: true }],
    }),
    HSI_COMPONENT_SYMBOLS: ['A'], MAP_HEIGHT: 256, MAP_WIDTH: 256,
    STOCK_LISTING_COUNT: 1, TYPHOON_NAMES: ['Typhoon'],
  });
  vm.runInContext(source.slice(start, end), context);
  vm.runInContext('normalizeCityFinanceState(); postRef = city.forumPosts[0]; forumRef = city.forumPosts; marketRef = city.stockMarket; normalizeCityFinanceState();', context);
  assert.equal(vm.runInContext('city.forumPosts === forumRef', context), true);
  assert.equal(vm.runInContext('city.forumPosts[0] === postRef', context), true);
  assert.equal(vm.runInContext('city.stockMarket === marketRef', context), true);
  assert.equal(context.city.forumPosts[0].image, 'UI/news/rainstorm.webp');
  assert.equal(context.city.forumPosts[0].social.clowns, '3', 'a reaction count must survive normalization, not just the fields already whitelisted before it was added');
});

test('forum image references are case-correct optimized assets with thumbnails', () => {
  const sources = ['newspaper.js', 'council-news.js', 'city-state.js']
    .map((name) => fs.readFileSync(path.join(ROOT, name), 'utf8')).join('\n');
  // The old spelling may appear in the migration regex, but never as a live
  // quoted asset reference that would break on case-sensitive packages.
  assert.doesNotMatch(sources, /['"`]UI\/News\/[a-zA-Z0-9_.-]+/);
  const assets = [...sources.matchAll(/UI\/news\/([a-zA-Z0-9_.-]+\.webp)/g)].map((match) => match[1]);
  assert.ok(assets.length > 0);
  for (const asset of new Set(assets)) {
    assert.ok(fs.existsSync(path.join(ROOT, 'UI', 'news', asset)), `missing ${asset}`);
    assert.ok(fs.existsSync(path.join(ROOT, 'UI', 'news', 'thumbs', asset)), `missing thumbnail ${asset}`);
  }
});

test('desktop package explicitly includes forum WebP assets', () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(packageJson.build.files.includes('UI/news/**/*.webp'));
});

test('the game starts only after the scripts below main.js are in (a cached reload must not race them)', () => {
  const main = require('./main-source').mainSource;
  const initializeStart = main.indexOf('async function initializeGame()');
  const initializeEnd = main.indexOf('\nfunction loadModelAssetManifest()', initializeStart);
  const initializeBody = main.slice(initializeStart, initializeEnd);
  const waitForParse = initializeBody.indexOf("document.addEventListener('DOMContentLoaded'");
  assert.ok(waitForParse > initializeBody.indexOf('setupMenuBar();'), 'the menu still binds first');
  assert.ok(waitForParse < initializeBody.indexOf('await loadModelAssetManifest();'));
  assert.ok(waitForParse < initializeBody.indexOf('updateTerrainToolUi();'), 'TERRAIN_OPTIONS comes from terrain-presets.js, after main.js');
  assert.ok(waitForParse < initializeBody.indexOf('new Phaser.Game(config);'));
});

test('menu controls bind before asynchronous model discovery and forum opening is failure-tolerant', () => {
  const main = require('./main-source').mainSource;
  const newspaper = fs.readFileSync(path.join(ROOT, 'newspaper.js'), 'utf8');
  const initializeStart = main.indexOf('async function initializeGame()');
  const initializeEnd = main.indexOf('\nfunction loadModelAssetManifest()', initializeStart);
  const initializeBody = main.slice(initializeStart, initializeEnd);
  assert.ok(initializeBody.indexOf('setupMenuBar();') < initializeBody.indexOf('await loadModelAssetManifest();'));

  const openStart = newspaper.indexOf('function openForumHistory()');
  const openEnd = newspaper.indexOf('\nfunction announceCouncilBuiltNewspaper()', openStart);
  const openBody = newspaper.slice(openStart, openEnd);
  assert.ok(openBody.indexOf("showDialog('forum-history-dialog')") < openBody.indexOf('syncResolutionHistoryToForum();'));

  const shown = [];
  const warnings = [];
  const context = vm.createContext({
    console: { warn: (...args) => warnings.push(args) },
    document: { getElementById: () => null },
    hydrateRecentForumAiComments: () => Promise.reject(new Error('AI unavailable')),
    renderForumHistory: () => { throw new Error('bad post'); },
    showDialog: (id) => shown.push(id),
    syncResolutionHistoryToForum: () => { throw new Error('bad history'); },
    syncPlayerForumPosts: () => Promise.reject(new Error('forum sync unavailable')),
    syncPlayerNewsComments: () => Promise.reject(new Error('news comment sync unavailable')),
  });
  vm.runInContext(openBody, context);
  assert.doesNotThrow(() => vm.runInContext('openForumHistory()', context));
  assert.deepEqual(shown, ['forum-history-dialog']);
  return new Promise((resolve) => setImmediate(resolve)).then(() => {
    assert.equal(warnings.length, 5);
  });
});

test('visible application version is sourced from package metadata', () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const translations = fs.readFileSync(path.join(ROOT, 'i18n.js'), 'utf8');
  assert.match(
    html,
    new RegExp(`v${packageJson.version.replace(/\./g, '\\.')} — ${packageJson.releaseTheme}<\\/title>`),
  );
  assert.match(translations, new RegExp(`appReleaseTheme = '${packageJson.releaseTheme}'`));
  assert.doesNotMatch(translations, /(?:Version|版本|バージョン) 2\.0\.0/);
  assert.match(translations, /fetch\('\/api\/app-info'/);
});

test('simulation hot paths do not use shifting BFS queues or production debug scans', () => {
  const infrastructure = fs.readFileSync(path.join(ROOT, 'sim-infrastructure.js'), 'utf8');
  const simulation = fs.readFileSync(path.join(ROOT, 'simulation.js'), 'utf8');
  assert.doesNotMatch(infrastructure, /queue\.shift\s*\(/);
  assert.match(simulation, /const SIM_DEBUG_LOGGING = false;/);
});

test('resetting a city invalidates infrastructure caches before save restoration', () => {
  const source = fs.readFileSync(path.join(ROOT, 'city-state.js'), 'utf8');
  const reset = source.slice(
    source.indexOf('function resetGameState()'),
    source.indexOf('const _normalizedCityStateObjects'),
  );
  assert.match(reset, /powerMap\s*=\s*createFilledTypedMap\(Uint8Array,\s*0\)/);
  assert.match(reset, /serviceMap\s*=\s*new Map\(\)/);
  assert.match(reset, /invalidateBuildingCountCache\(\)/);
  assert.match(reset, /markPowerGridDirty\(\)/);
  assert.match(reset, /markServiceCoverageDirty\(\)/);
});

let gameServer;
let tempDir;

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'heung-shing-tests-'));
  const { startGameServer } = require(path.join(ROOT, 'server.js'));
  gameServer = await startGameServer({ port: 0, dbPath: path.join(tempDir, 'test.sqlite') });
});

after(async () => {
  if (gameServer) await gameServer.close();
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
});

test('routine population growth does not open repetitive toast notifications', () => {
  const growth = fs.readFileSync(path.join(ROOT, 'sim-growth.js'), 'utf8');
  assert.doesNotMatch(growth, /toast\.populationGain/);
  assert.doesNotMatch(growth, /showToast\([^)]*populationGain/);
});

test('save API rejects malformed save_data and accepts a valid object', async () => {
  const invalid = await fetch(`${gameServer.url}/api/saves`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ city_name: 'Broken', save_data: 'not-json' }),
  });
  assert.equal(invalid.status, 400);

  const valid = await fetch(`${gameServer.url}/api/saves`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ city_name: 'Valid', population: 1, year: 1900, month: 1, budget: 100, save_data: { version: 15 } }),
  });
  assert.equal(valid.status, 201);
  const row = await valid.json();
  const loaded = await fetch(`${gameServer.url}/api/saves/${row.id}`);
  assert.equal(loaded.status, 200);
  assert.deepEqual((await loaded.json()).save_data, { version: 15 });
});

test('app metadata and forum WebP assets are served by the desktop HTTP stack', async () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const infoResponse = await fetch(`${gameServer.url}/api/app-info`);
  assert.equal(infoResponse.status, 200);
  assert.deepEqual(await infoResponse.json(), {
    version: packageJson.version,
    releaseTheme: packageJson.releaseTheme,
  });

  const imageResponse = await fetch(`${gameServer.url}/UI/news/rainstorm.webp`);
  assert.equal(imageResponse.status, 200);
  assert.match(imageResponse.headers.get('content-type') || '', /^image\/webp\b/);
  assert.ok((await imageResponse.arrayBuffer()).byteLength > 0);

  const modelResponse = await fetch(`${gameServer.url}/Models/commercial/1x1/commercialBuilding1-04-M.png`);
  assert.equal(modelResponse.status, 200);
  assert.match(modelResponse.headers.get('content-type') || '', /^image\/png\b/);
  assert.equal(modelResponse.headers.get('cache-control'), 'no-cache, must-revalidate');
});

test('desktop API serves versioned HKO astronomy days and simulated February fallback', async () => {
  const metadataResponse = await fetch(`${gameServer.url}/api/astronomy`);
  assert.equal(metadataResponse.status, 200);
  const metadata = await metadataResponse.json();
  assert.equal(metadata.sourceVersion, 'hko-almanac-2026-v1');
  assert.equal(metadata.sourceYear, 2026);

  const winterResponse = await fetch(`${gameServer.url}/api/astronomy/1/1`);
  assert.equal(winterResponse.status, 200);
  const winter = await winterResponse.json();
  assert.equal(winter.sunriseMinutes, 423);
  assert.equal(winter.sunsetMinutes, 1071);

  const februaryResponse = await fetch(`${gameServer.url}/api/astronomy/2/30`);
  assert.equal(februaryResponse.status, 200);
  assert.equal((await februaryResponse.json()).day, 28);

  assert.equal((await fetch(`${gameServer.url}/api/astronomy/13/1`)).status, 400);
});
