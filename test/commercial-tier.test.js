const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (fileName) => fs.readFileSync(path.join(ROOT, fileName), 'utf8');

function makeGrowthContext(overrides = {}) {
  const context = vm.createContext({
    city: {
      unemploymentRate: 0.05,
      demandC: 0.6,
      creditRating: 'A',
      monthlyIncome: 12000,
      monthlyExpenses: 8000,
      pollution: 10,
    },
    buildingData: {},
    commercialBuildingModels: [],
    houseModelSets: {},
    serviceMap: new Map([['0:0', { park: 2 }]]),
    getTileId: (r, c) => `${r}:${c}`,
    clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
    isInsideMap: (row, col) => row === 0 && col === 0,
    getScenicValue: () => 0.4,
    getLocalHealthPollutionPressure: () => 0.1,
    getTreeInfluenceValue: () => 0.8,
    ...overrides,
  });
  vm.runInContext(source('constants.js'), context, { filename: 'constants.js' });
  vm.runInContext(source('sim-growth.js'), context, { filename: 'sim-growth.js' });
  return context;
}

test('every renamed commercial model is catalogued with its grade', () => {
  const context = vm.createContext({});
  vm.runInContext(source('model-catalog.js'), context, { filename: 'model-catalog.js' });
  const result = vm.runInContext(`(() => {
    const files = COMMERCIAL_BUILDING_MODEL_SETS.flatMap((config) => config.fallbackSourceFiles);
    return {
      files,
      tiers: files.reduce((counts, fileName) => {
        const tier = getCommercialTierFromFileName(fileName);
        counts[tier] = (counts[tier] || 0) + 1;
        return counts;
      }, {}),
    };
  })()`, context);

  // 27: the 中銀 garden cut (commercial/9x9, for saved cities) is the first 5x5 art with its garden ring cut off;
  // +23 Grade A offices (scripts/source-art/gradeAOffices): 19 H and 4 UH;
  // +15 彌敦道 buildings (scripts/source-art/nathanRoad): 3 L, 6 M and 6 H;
  // +1 香城銀行 (building-models-draft/hsbc), UH
  assert.equal(result.files.length, 66);
  assert.deepEqual({ ...result.tiers }, { L: 10, M: 15, H: 33, UH: 8 });
  result.files.forEach((fileName) => {
    const set = Object.values(vm.runInContext('COMMERCIAL_BUILDING_MODEL_SETS', context))
      .find((config) => config.fallbackSourceFiles.includes(fileName));
    assert.ok(fs.existsSync(path.join(ROOT, set.folder, fileName)), fileName);
  });

  const twoByTwo = vm.runInContext(
    `COMMERCIAL_BUILDING_MODEL_SETS.find((config) => config.footprintCols === 2).fallbackSourceFiles`,
    context,
  );
  const threeByThree = vm.runInContext(
    `COMMERCIAL_BUILDING_MODEL_SETS.find((config) => config.footprintCols === 3).fallbackSourceFiles`,
    context,
  );
  assert.ok(!twoByTwo.includes('commercialBuilding2-08-M.png'));
  assert.ok(threeByThree.includes('commercialBuilding3-12-M.png'));
  assert.ok(threeByThree.includes('commercialBuilding3-13-H.png'));
  // the grand hotel is a landmark now (landmark-lots.js): kept for those already standing, none grow
  assert.deepEqual([...vm.runInContext('COMMERCIAL_BUILDING_MODEL_SETS.find((config) => config.footprintCols === 3).legacyFiles', context)], ['commercialBuilding3-05-UH.png', 'commercialBuilding3-13-H.png']);
});

test('commercial quality combines land, scenery, environment, economy and catalysts', () => {
  const context = makeGrowthContext();
  const factors = vm.runInContext(`getCommercialSiteFactors(0, 0, 1, {
    landValueMap: [[0.8]],
    pollutionSources: [],
    economy: 0.6,
    stockExchanges: [{ row: 0, col: 0 }],
    airports: [{ row: 0, col: 0 }],
    tileFactors: new Map(),
  })`, context);

  assert.equal(factors.landValue, 0.8);
  // the natural view 0.4, plus a large park (0.18) and the canopy 0.8 x 0.15 (CITY_VIEW_*)
  assert.ok(Math.abs(factors.scenic - 0.70) < 1e-9);
  assert.equal(factors.pollution, 0.1);
  assert.ok(Math.abs(factors.environment - 0.9) < 1e-9);
  assert.equal(factors.stockExchange, 1);
  assert.equal(factors.airport, 1);
  assert.ok(Math.abs(factors.quality - 0.81) < 1e-9);
});

// Norton 2026-12-21: 城市景觀一直好差好難升上UH - an inland centre's view was the land alone; then
// 維多利亞公園疊加既景觀可以再上升多啲, and the big landmarks (海洋公園, 濕地公園, 馬場) higher.
test('a commercial lot\'s view counts the parks, trees and landmarks the city builds in sight', () => {
  const view = (overrides, landmarks = [], flagshipParks = []) => {
    const context = makeGrowthContext(overrides);
    return vm.runInContext(`getCommercialSiteFactors(0, 0, 1, {
      landValueMap: [[0.8]], pollutionSources: [], economy: 0.6, stockExchanges: [], airports: [],
      viewLandmarks: ${JSON.stringify(landmarks)}, viewFlagshipParks: ${JSON.stringify(flagshipParks)},
      tileFactors: new Map(),
    }).scenic`, context);
  };
  const inland = { getScenicValue: () => 0, getTreeInfluenceValue: () => 0, serviceMap: new Map() };
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);
  const parkAt = (level) => ({ ...inland, serviceMap: new Map([['0:0', { park: level }]]) });
  close(view(inland), 0);
  close(view(parkAt(1)), 0.10);
  close(view(parkAt(2)), 0.18);
  close(view(parkAt(3)), 0.30);
  close(view({ ...inland, getTreeInfluenceValue: () => 1 }), 0.15);
  // 維多利亞公園: every part within 16 tiles adds 0.08 after the first; six parts at most
  const part = (row) => ({ row, col: 0 });
  close(view(parkAt(3), [], [part(2)]), 0.30);
  close(view(parkAt(3), [], [part(2), part(6), part(10)]), 0.46);
  close(view(parkAt(3), [], [part(2), part(6), part(10), part(14), part(2), part(6), part(10)]), 0.70);
  close(view(parkAt(3), [], [part(2), part(17)]), 0.30);
  // landmarks by their size, fading over their radius; the strongest in full, then a half, a quarter
  close(view(inland, [{ row: 0, col: 0, type: 'ocean_park' }]), 0.40);
  close(view(inland, [{ row: 0, col: 0, type: 'heritage_temple' }]), 0.18);
  close(view(inland, [{ row: 19, col: 0, type: 'ocean_park' }]), 0);
  close(view(inland, [{ row: 0, col: 9.5, type: 'ocean_park' }]), 0.20);
  close(view(inland, [
    { row: 0, col: 0, type: 'heritage_temple' }, { row: 0, col: 0, type: 'wetland_park' },
    { row: 0, col: 0, type: 'racecourse' }, { row: 0, col: 0, type: 'ocean_park' },
  ]), 0.40 + 0.36 * 0.5 + 0.36 * 0.25);
  close(view(inland, [{ row: 0, col: 0, type: 'airport' }]), 0);
  // all of it together stops at 0.80 over the natural view
  close(view({ ...parkAt(3), getTreeInfluenceValue: () => 1 }, [{ row: 0, col: 0, type: 'ocean_park' }],
    [part(1), part(2), part(3)]), 0.80);
  // the tile Norton showed: 24% by the land alone, a large park nearby - past UH's 0.35 now
  const shown = view({ getScenicValue: () => 0.24, getTreeInfluenceValue: () => 0, serviceMap: new Map([['0:0', { park: 2 }]]) });
  close(shown, 0.42);
  const minimums = vm.runInContext('COMMERCIAL_UH_MINIMUMS', makeGrowthContext());
  assert.ok(shown >= minimums.scenic);
});

test('UH towers need quality 0.75 (Norton 2026-12-21: 將UH調到75%), and the help says so', () => {
  const minimums = vm.runInContext('COMMERCIAL_UH_MINIMUMS', makeGrowthContext());
  assert.equal(minimums.quality, 0.75);
  assert.match(source('i18n.js'), /Grade UH: Commercial \(Group A\) only; quality ≥0\.75,/);
  assert.match(source('i18n.js'), /UH 級：只限商業（甲類）；質素 ≥0\.75、/);
  assert.match(source('zh-tw-text.js'), /UH 級：只限商業（甲類）；品質 ≥0\.75、/);
});

test('the built view feeds only the commercial checklist: land value and happiness keep the natural view', () => {
  const overlay = source('overlay-controls.js');
  const simulation = source('simulation.js');
  assert.doesNotMatch(overlay, /getBuiltCityViewValue/);
  assert.doesNotMatch(simulation, /getBuiltCityViewValue/);
  const growth = source('sim-growth.js');
  const residential = growth.slice(growth.indexOf('function getResidentialTileFactors('), growth.indexOf('function getResidentialSiteFactors('));
  assert.doesNotMatch(residential, /getBuiltCityViewValue/);
  assert.match(growth, /viewLandmarks: getCityViewLandmarkLocations\(\)/);
  assert.match(growth, /viewFlagshipParks: getCityViewFlagshipParkLocations\(\)/);
});

test('stock exchange and airport provide presence plus proximity bonuses', () => {
  const context = makeGrowthContext();
  const factors = vm.runInContext(`({
    absent: getCommercialCatalystFactor(0, 0, [], 20),
    nearby: getCommercialCatalystFactor(0, 0, [{ row: 0, col: 0 }], 20),
    distant: getCommercialCatalystFactor(0, 0, [{ row: 40, col: 40 }], 20),
  })`, context);

  assert.equal(factors.absent, 0);
  assert.equal(factors.nearby, 1);
  assert.equal(factors.distant, 0.6);
});

// Norton 2026-12-22: 有UH地都唔起UH樓 - the panel said UH ✓ while growth had more gates it never
// showed. Now each site has one land grade, and the help and the panel give that grade's odds.
test('the help and the tile panel give the commercial land grade and its odds', () => {
  const i18n = source('i18n.js');
  const growth = makeGrowthContext();
  const h = vm.runInContext('COMMERCIAL_H_MINIMUMS', growth);
  const m = vm.runInContext('COMMERCIAL_M_MINIMUMS', growth);
  // the help's H line matches the code's H checklist (it said 0.56 while the code read 0.60)
  assert.match(i18n, new RegExp(`Grade H: Commercial \\(Group A or B\\); quality ≥${h.quality.toFixed(2)}, land ≥${h.landValue.toFixed(2)}, environment ≥${h.environment.toFixed(2)}, economy ≥${h.economy.toFixed(2)} → M 30%, H 70%`));
  assert.match(i18n, new RegExp(`H 級：商業（甲類）或（乙類）；質素 ≥${h.quality.toFixed(2)}、地價 ≥${h.landValue.toFixed(2)}、環境 ≥${h.environment.toFixed(2)}、經濟 ≥${h.economy.toFixed(2)} → M 30%、H 70%`));
  assert.match(i18n, new RegExp(`M 級：質素 ≥${m.quality.toFixed(2)}、地價 ≥${m.landValue.toFixed(2)} → L 50%、M 50%`));
  assert.match(i18n, /UH 級：只限商業（甲類）；[^\n]*→ H 40%、UH 60%/);
  assert.match(i18n, /UHランク：商業（甲類）のみ。[^\n]*→ H 40%・UH 60%/);
  assert.match(source('zh-tw-text.js'), /H 級：商業（甲類）或（乙類）；品質 ≥0\.60、/);
  // the old 60%-and-spacing round is gone from the help, the panel and the code
  assert.doesNotMatch(i18n, /≥0\.56|6 格內只起一幢|uhNeedsBigLot|uhNearbyTower|uhChance/);
  assert.doesNotMatch(source('zh-tw-text.js'), /≥0\.56|6 格內只蓋一棟|六成機會起 UH/);
  const panel = source('inspect-panel.js');
  assert.doesNotMatch(panel, /hasNearbyCommercialUhTower|COMMERCIAL_UH_MIN_LOT/);
  ['inspect.landGrade', 'inspect.landGradeOdds', 'inspect.landGradeOddsEmpty', 'inspect.landGradeCapLow',
    'inspect.landGradeCapMedium', 'inspect.landGradeSmallLot', 'inspect.landGradeGapPark'].forEach((key) => {
    assert.equal(i18n.split(`'${key}':`).length - 1, 3, key);
    assert.match(panel, new RegExp(`'${key.replace('.', '\\.')}'`));
  });
  assert.match(panel, /getCommercialLandTier\(factors, density\)/);
  assert.match(panel, /getCommercialTierWeights\(factors, density, getSelectableCommercialModels\(footprintCols, footprintRows\)\)/);
  assert.match(panel, /COMMERCIAL_LAND_TIER_ODDS\[grade\]/);
});

test('UH requires high density, a stock exchange and an airport', () => {
  const context = makeGrowthContext();
  const weights = vm.runInContext(`(() => {
    const models = ['L', 'M', 'H', 'UH'].map((commercialTier) => ({ commercialTier }));
    const base = {
      quality: 0.9,
      landValue: 0.9,
      scenic: 0.8,
      pollution: 0.05,
      environment: 0.9,
      economy: 0.9,
      stockExchange: 1,
      airport: 1,
    };
    return {
      low: getCommercialTierWeights(base, DENSITY_LOW, models),
      medium: getCommercialTierWeights(base, DENSITY_MED, models),
      high: getCommercialTierWeights(base, DENSITY_HIGH, models),
      noExchange: getCommercialTierWeights({ ...base, stockExchange: 0 }, DENSITY_HIGH, models),
      noAirport: getCommercialTierWeights({ ...base, airport: 0 }, DENSITY_HIGH, models),
    };
  })()`, context);

  assert.equal(weights.low.UH, 0);
  assert.equal(weights.medium.UH, 0);
  assert.ok(weights.high.UH > 0);
  assert.equal(weights.noExchange.UH, 0);
  assert.equal(weights.noAirport.UH, 0);
  // 商業(丙類) (low density) land stops at M; 乙類 and 甲類 take H
  assert.equal(weights.low.H, 0);
  [weights.medium, weights.high].forEach((entry) => assert.ok(entry.H > 0));
});

test('an UH-only footprint is unavailable before all UH conditions pass', () => {
  const context = makeGrowthContext();
  const result = vm.runInContext(`(() => {
    const models = [{ commercialTier: 'UH' }];
    const factors = {
      quality: 0.9,
      landValue: 0.9,
      scenic: 0.8,
      pollution: 0.05,
      environment: 0.9,
      economy: 0.9,
      stockExchange: 1,
      airport: 1,
    };
    return {
      low: getCommercialTierWeights(factors, DENSITY_LOW, models),
      high: getCommercialTierWeights(factors, DENSITY_HIGH, models),
    };
  })()`, context);

  assert.equal(Object.values(result.low).reduce((sum, value) => sum + value, 0), 0);
  assert.ok(result.high.UH > 0);
});

test('legacy commercial filenames migrate to the renamed grade assets', () => {
  const context = vm.createContext({
    AbortController,
    Array,
    console,
    fetch: async () => { throw new Error('Unexpected fetch'); },
    JSON,
    MAP_HEIGHT: 1,
    MAP_WIDTH: 1,
    Math,
    Number,
    Object,
    Promise,
    ROAD_TILE_SET_DEFAULT_ID: 'default',
    Set,
    String,
    TREE_SYSTEM_VERSION: 1,
    clearTimeout,
    setTimeout,
  });
  vm.runInContext(source('save.js'), context, { filename: 'save.js' });
  context.commercialBuildingModels = [{
    key: 'commercial_building_3x3_7',
    assetId: 'zone:commercial/3x3/commercialBuilding3-05-UH.png',
    sourceFileName: 'commercialBuilding3-05-UH.png',
    commercialTier: 'UH',
  }];
  context.record = {
    type: 'commercial',
    spriteKey: 'commercial_building_3x3_7',
    assetId: 'zone:commercial/3x3/commercialBuilding3-05-highScore.png',
    sourceFileName: 'commercialBuilding3-05-highScore.png',
  };

  assert.equal(vm.runInContext('getSaveModelForRecord(record).sourceFileName', context), 'commercialBuilding3-05-UH.png');
  assert.equal(context.record.commercialTier, 'UH');
});

test('deleted or resized commercial assets fall back to same-footprint models', () => {
  const context = vm.createContext({
    AbortController,
    Array,
    console,
    JSON,
    Math,
    Number,
    Object,
    Promise,
    Set,
    String,
    clearTimeout,
    setTimeout,
  });
  vm.runInContext(source('save.js'), context, { filename: 'save.js' });
  context.commercialBuildingModels = [
    {
      key: 'commercial_building_1x1_2',
      assetId: 'zone:commercial/1x1/commercialBuilding1-04-M.png',
      sourceFileName: 'commercialBuilding1-04-M.png',
      commercialTier: 'M',
    },
    {
      key: 'commercial_building_4x4_0',
      assetId: 'zone:commercial/4x4/commercialBuilding4-01-H.png',
      sourceFileName: 'commercialBuilding4-01-H.png',
      commercialTier: 'H',
    },
    {
      key: 'commercial_building_4x4_1',
      assetId: 'zone:commercial/4x4/commercialBuilding4-02-H.png',
      sourceFileName: 'commercialBuilding4-02-H.png',
      commercialTier: 'H',
    },
    {
      key: 'commercial_building_2x2_0',
      assetId: 'zone:commercial/2x2/commercialBuilding2-02-H.png',
      sourceFileName: 'commercialBuilding2-02-H.png',
      commercialTier: 'H',
      footprintCols: 2,
      footprintRows: 2,
    },
    {
      key: 'commercial_building_2x2_1',
      assetId: 'zone:commercial/2x2/commercialBuilding2-03-M.png',
      sourceFileName: 'commercialBuilding2-03-M.png',
      commercialTier: 'M',
      footprintCols: 2,
      footprintRows: 2,
    },
  ];

  for (const [deletedFile, fallbackFile] of [
    ['commercialBuilding1-02-M.png', 'commercialBuilding1-04-M.png'],
    ['commercialBuilding4-03-L.png', 'commercialBuilding4-01-H.png'],
    ['commercialBuilding4-04-L.png', 'commercialBuilding4-02-H.png'],
    ['commercialBuilding2-07-H.png', 'commercialBuilding2-02-H.png'],
    ['commercialBuilding2-08-M.png', 'commercialBuilding2-03-M.png'],
  ]) {
    context.record = {
      type: 'commercial',
      assetId: `zone:commercial/removed/${deletedFile}`,
      sourceFileName: deletedFile,
      footprintCols: deletedFile.startsWith('commercialBuilding2-') ? 2 : undefined,
      footprintRows: deletedFile.startsWith('commercialBuilding2-') ? 2 : undefined,
    };
    assert.equal(vm.runInContext('getSaveModelForRecord(record).sourceFileName', context), fallbackFile);
    if (deletedFile.startsWith('commercialBuilding2-')) {
      assert.equal(context.record.footprintCols, 2);
      assert.equal(context.record.footprintRows, 2);
    }
  }
});

test('the inspector names 維多利亞公園 in reach rather than "no park nearby"', () => {
  const panel = source('inspect-panel.js');
  assert.match(panel, /svc\?\.park >= 3 \? t\('inspect\.flagshipParkNearby'\)/);
  const i18n = source('i18n.js');
  assert.equal((i18n.match(/'inspect\.flagshipParkNearby':/g) || []).length, 3);
});
