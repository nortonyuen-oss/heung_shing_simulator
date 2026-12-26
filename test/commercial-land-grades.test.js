// 商業區地級 (Norton 2026-12-22): every commercial lot is L, M, H or UH land, and its land fixes the
// odds of what grows there - L land L 100%; M land L 50% M 50%; H land M 30% H 70%; UH land H 40%
// UH 60%. 丙類 (low density) land stops at M, H land is 乙類 or 甲類, UH land 甲類. No crowded-skyline
// rule, no UH spacing. H and UH land grow no 1x1: a stuck tile there becomes a small park.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (fileName) => fs.readFileSync(path.join(ROOT, fileName), 'utf8');

function makeContext(overrides = {}) {
  const context = vm.createContext({
    city: { unemploymentRate: 0.05, demandC: 0.6, creditRating: 'A', monthlyIncome: 12000, monthlyExpenses: 8000, pollution: 10, tick: 0 },
    buildingData: {},
    commercialBuildingModels: [],
    houseModelSets: {},
    serviceMap: new Map(),
    zoneMap: [],
    zoneDensityMap: [],
    getTileId: (r, c) => `${r}:${c}`,
    clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
    isInsideMap: () => true,
    ...overrides,
  });
  vm.runInContext(source('model-catalog.js'), context, { filename: 'model-catalog.js' });
  vm.runInContext(source('constants.js'), context, { filename: 'constants.js' });
  vm.runInContext(source('sim-growth.js'), context, { filename: 'sim-growth.js' });
  return context;
}

// one land of each grade, by its checklist
const LAND = {
  L: { quality: 0.30, landValue: 0.25, scenic: 0.1, environment: 0.3, economy: 0.4, stockExchange: 0, airport: 0, pollution: 0.4 },
  M: { quality: 0.50, landValue: 0.40, scenic: 0.1, environment: 0.3, economy: 0.4, stockExchange: 0, airport: 0, pollution: 0.4 },
  H: { quality: 0.70, landValue: 0.60, scenic: 0.2, environment: 0.6, economy: 0.7, stockExchange: 0, airport: 0, pollution: 0.2 },
  UH: { quality: 0.90, landValue: 0.90, scenic: 0.6, environment: 0.8, economy: 0.9, stockExchange: 1, airport: 1, pollution: 0.05 },
};

test('a lot is the highest land grade whose checklist it passes; 丙類 stops at M, 乙類 at H', () => {
  const context = makeContext();
  context.LAND = LAND;
  const grades = vm.runInContext(`({
    high: Object.fromEntries(Object.entries(LAND).map(([k, f]) => [k, getCommercialLandTier(f, DENSITY_HIGH)])),
    medium: Object.fromEntries(Object.entries(LAND).map(([k, f]) => [k, getCommercialLandTier(f, DENSITY_MED)])),
    low: Object.fromEntries(Object.entries(LAND).map(([k, f]) => [k, getCommercialLandTier(f, DENSITY_LOW)])),
    minimumsM: COMMERCIAL_M_MINIMUMS,
  })`, context);
  assert.deepEqual({ ...grades.high }, { L: 'L', M: 'M', H: 'H', UH: 'UH' });
  assert.deepEqual({ ...grades.medium }, { L: 'L', M: 'M', H: 'H', UH: 'H' });
  assert.deepEqual({ ...grades.low }, { L: 'L', M: 'M', H: 'M', UH: 'M' });
  assert.deepEqual({ ...grades.minimumsM }, { quality: 0.40, landValue: 0.30 });
});

test("each land's odds, per lot size, over the art each lot size has", () => {
  const context = makeContext();
  context.LAND = LAND;
  // the tiers the real catalogue draws at each lot size (the 5x5 lot grows the 中銀 cut: UH only)
  const art = { 1: ['L', 'M'], 2: ['L', 'M', 'H'], 3: ['M', 'H', 'UH'], 4: ['L', 'H', 'UH'], 5: ['UH'] };
  const catalogue = vm.runInContext(`(() => {
    const bySize = {};
    COMMERCIAL_BUILDING_MODEL_SETS.forEach((set) => set.fallbackSourceFiles.forEach((file) => {
      if ((set.legacyFiles || []).includes(file)) return;
      (bySize[set.footprintCols] ??= new Set()).add(getCommercialTierFromFileName(file));
    }));
    return Object.fromEntries(Object.entries(bySize).map(([size, tiers]) => [size, [...tiers].sort()]));
  })()`, context);
  [1, 2, 3, 4].forEach((size) => assert.deepEqual([...catalogue[size]], [...art[size]].sort(), `${size}x${size} art`));
  context.ART = art;
  const odds = vm.runInContext(`Object.fromEntries(Object.entries(LAND).map(([land, factors]) => [land,
    Object.fromEntries(Object.entries(ART).map(([size, tiers]) => {
      const w = getCommercialTierWeights(factors, DENSITY_HIGH, tiers.map((commercialTier) => ({ commercialTier })));
      return [size, Object.entries(w).filter(([, v]) => v > 0).map(([t, v]) => t + Math.round(v * 100)).join(' ') || '-'];
    }))]))`, context);
  assert.deepEqual({ ...odds.L }, { 1: 'L100', 2: 'L100', 3: '-', 4: 'L100', 5: '-' });
  assert.deepEqual({ ...odds.M }, { 1: 'L50 M50', 2: 'L50 M50', 3: 'M100', 4: 'L100', 5: '-' });
  assert.deepEqual({ ...odds.H }, { 1: 'M100', 2: 'M30 H70', 3: 'M30 H70', 4: 'H100', 5: '-' });
  assert.deepEqual({ ...odds.UH }, { 1: 'M100', 2: 'H100', 3: 'H40 UH60', 4: 'H40 UH60', 5: 'UH100' });
});

test('nothing but the land grade moves the odds: no CBD weighting, no crowded skyline, no UH spacing', () => {
  const context = makeContext();
  context.LAND = LAND;
  const result = vm.runInContext(`(() => {
    const models = ['M', 'H', 'UH'].map((commercialTier) => ({ commercialTier }));
    const quiet = { ...LAND.UH, urbanCore: 0.1, row: 11, col: 11, skylineStats: { total: 2, highRiseCount: 0, highRiseRatio: 0, modelCounts: {} } };
    const crowded = { ...quiet, urbanCore: 1, skylineStats: { total: 7, highRiseCount: 7, highRiseRatio: 1, modelCounts: {} } };
    buildingData = { '12:12': { type: 'commercial', commercialTier: 'UH', footprintCols: 3, footprintRows: 3 } };
    return { quiet: getCommercialTierWeights(quiet, DENSITY_HIGH, models), crowded: getCommercialTierWeights(crowded, DENSITY_HIGH, models) };
  })()`, context);
  assert.deepEqual({ ...result.quiet }, { ...result.crowded });
  assert.equal(result.crowded.UH, 0.6);
  const growth = source('sim-growth.js');
  assert.doesNotMatch(growth, /isLocalSkylineSaturated|hasNearbyCommercialUhTower|applySkylineTierPressure|COMMERCIAL_TIER_PROBABILITIES/);
  assert.doesNotMatch(source('constants.js'), /COMMERCIAL_TIER_PROBABILITIES|COMMERCIAL_UH_SPACING|COMMERCIAL_UH_CHANCE/);
});

// a standing building on land of a grade: what its monthly land check does
function repick(context, record, land, density = 'DENSITY_HIGH', random = 0.5) {
  context.__picks = [];
  context.__record = record;
  context.__land = LAND[land];
  return vm.runInContext(`(() => {
    buildingData = { '0:0': __record };
    zoneDensityMap = [[${density}]];
    Math.random = () => ${random};
    getCommercialSiteFactors = () => __land;
    getSelectableCommercialModels = (cols) => ({ 1: ['L', 'M'], 2: ['L', 'M', 'H'], 3: ['M', 'H', 'UH'] }[cols]).map((commercialTier) => ({ commercialTier }));
    getRandomCommercialBuildingModel = (...args) => { __picks.push(args[6] ?? 'any'); return { key: 'new' }; };
    swapZoneBuildingModel = () => true;
    repickCommercialBuildingForLand({}, 0, 0, {});
    return __picks;
  })()`, context);
}

test('a building whose tier its land no longer takes re-picks; one that fits keeps its look', () => {
  const context = makeContext();
  const shop = (tier, size = 1) => ({ type: 'commercial', commercialTier: tier, footprintCols: size, footprintRows: size, spriteKey: 'old' });
  assert.deepEqual([...repick(context, shop('L'), 'H')], ['any'], 'an L shop on H land');
  assert.deepEqual([...repick(context, shop('H', 2), 'M')], ['any'], 'an H tower on M land');
  assert.deepEqual([...repick(context, shop('H', 2), 'H', 'DENSITY_LOW')], ['any'], 'an H tower on 丙類 land');
  assert.deepEqual([...repick(context, shop('UH', 3), 'H')], ['any'], 'a UH tower whose land fell to H');
  assert.deepEqual([...repick(context, shop('M'), 'M')], [], 'an M shop on M land');
  assert.deepEqual([...repick(context, shop('L'), 'M')], [], 'an L shop on M land');
  assert.deepEqual([...repick(context, shop('M', 2), 'H')], [], 'an M block on H land');
  assert.deepEqual([...repick(context, shop('UH', 3), 'UH')], [], 'a UH tower on UH land');
  // an H tower on UH land turns UH at the land's 60%
  assert.deepEqual([...repick(context, shop('H', 3), 'UH', 'DENSITY_HIGH', 0.5)], ['UH']);
  assert.deepEqual([...repick(context, shop('H', 3), 'UH', 'DENSITY_HIGH', 0.7)], []);
  assert.deepEqual([...repick(context, shop('H', 2), 'UH', 'DENSITY_HIGH', 0.1)], [], 'no UH art at 2x2');
  const growth = source('sim-growth.js');
  assert.match(growth, /zone === ZONE_COM\s*&& runMonthlyVisualCheck\s*&& Math\.random\(\) < COMMERCIAL_LAND_REPICK_CHANCE_PER_MONTH[\s\S]*?repickCommercialBuildingForLand/);
  assert.equal(vm.runInContext('COMMERCIAL_LAND_REPICK_CHANCE_PER_MONTH', context), 0.05);
});

test('H and UH land grow no 1x1 shop: a new lot rolls its tier first, then a size that tier has art for', () => {
  const growth = source('sim-growth.js');
  assert.match(growth, /freshGrowth: true,/);
  assert.match(growth, /if \(optionsOverride\.freshGrowth && \(landGrade === 'H' \|\| landGrade === 'UH'\)\) \{\s*const lot = chooseFreshCommercialLot\(scene, r, c, Math\.max\(2, footprintSize\)[\s\S]*?if \(!lot\) return false;[\s\S]*?freshTier = lot\.tier;/);
  assert.match(growth, /siteFactors,\s*freshTier,\s*\);/);
  // Norton 2026-12-22 (UH 地 H 40% UH 60%): most fresh lots are 2x2s, which have no UH art, so UH
  // land grew almost only H (headless run: ~6 UH to ~36 H over six UH blocks; tier first: 13-18 UH)
  const context = makeContext({ isInsideMap: (r, c) => r >= 0 && c >= 0 && r < 6 && c < 6 });
  context.LAND = LAND;
  const lots = vm.runInContext(`(() => {
    zoneMap = Array.from({ length: 6 }, () => Array(6).fill(ZONE_COM));
    canPlaceBuilding = () => true;
    getTileHeight = () => 0;
    isSelectableZoneModelTexture = () => true;
    const art = (tier, size) => ({ commercialTier: tier, footprintCols: size, footprintRows: size, metadata: { scale: 1 } });
    commercialBuildingModels = [art('M', 2), art('H', 2), art('H', 3), art('UH', 3), art('UH', 4)];
    getCommercialSiteFactors = () => LAND.UH;
    const scene = { buildingSprites: new Map() };
    const lot = (roll, size, landGrade = 'UH') => {
      Math.random = () => roll;
      const result = chooseFreshCommercialLot(scene, 2, 2, size, landGrade, 0.8, DENSITY_HIGH, {});
      return result && [result.tier, result.size];
    };
    const out = {
      uhRoll: lot(0.9, 2),          // past H's 40%: UH, on the 3x3 its art needs
      hRoll: lot(0.1, 2),           // H on the 2x2 growth drew
      uhBig: lot(0.9, 4),           // a 4x4 draw keeps its size for UH
      hLandM: lot(0.1, 2, 'H'),     // H land: M 30%
      hLandH: lot(0.5, 2, 'H'),     // H land: H 70%
    };
    // no room for a 3x3: the UH roll falls back to H at 2x2
    zoneMap = Array.from({ length: 6 }, (_, r) => Array(6).fill(r < 2 ? ZONE_COM : 0));
    out.crowded = (() => { Math.random = () => 0.9; const r = chooseFreshCommercialLot(scene, 0, 0, 2, 'UH', 0.8, DENSITY_HIGH, {}); return r && [r.tier, r.size]; })();
    return JSON.stringify(out);
  })()`, context);
  assert.deepEqual(JSON.parse(lots), {
    uhRoll: ['UH', 3], hRoll: ['H', 2], uhBig: ['UH', 4], hLandM: ['M', 2], hLandH: ['H', 2], crowded: ['H', 2],
  });
  // and 4x4 merges are for UH land; a UH tower is never merged away
  assert.match(growth, /function tryMergeCommercialCluster[\s\S]*?for \(const footprintSize of \[4, 3, 2\]\)/);
  assert.match(growth, /footprintSize >= 4 && getCommercialLandTier\(factors, density\) !== 'UH'\) return null;/);
  assert.match(growth, /rec\.commercialTier === 'UH'\) return null;/);
});

// Random 2x2 lots strand about a quarter of a block (headless run, 7x7 blocks: 120-148 parks over
// 12 H/UH blocks); packed against the road and their neighbours, 88-102 - the rest is what an odd
// width leaves to 2x2 lots.
test('a new H/UH lot goes where it strands the fewest tiles, against the road or the next lot', () => {
  const context = makeContext({ isInsideMap: (r, c) => r >= 0 && c >= 0 && r < 4 && c < 5 });
  const anchor = vm.runInContext(`(() => {
    // a 4x5 commercial block; one 2x2 already stands at the top-left
    zoneMap = Array.from({ length: 4 }, () => Array(5).fill(ZONE_COM));
    const scene = { buildingSprites: new Map(['0:0', '0:1', '1:0', '1:1'].map((id) => [id, {}])) };
    canPlaceBuilding = () => true;
    getTileHeight = () => 0;
    hasCommercialBuildingModelForFootprint = () => true;
    getCommercialSiteFactors = () => ({});
    const pick = (row, col) => { const a = chooseCommercialLotAnchor(scene, row, col, 2, 0.8, DENSITY_HIGH, {}); return a && [a.row, a.col, a.size]; };
    return {
      // tile (1,2): (0,2) sits flush beside the standing lot; (1,2) or (1,3) would strand (0,2)/(0,3)
      beside: pick(1, 2),
      // tile (3,4) in the far corner: the lot fills the corner
      corner: pick(3, 4),
      // a tile no 2x2 can cover waits
      stuck: (() => { scene.buildingSprites.set('2:0', {}); scene.buildingSprites.set('3:1', {}); return pick(3, 0); })(),
    };
  })()`, context);
  assert.deepEqual([...anchor.beside], [0, 2, 2]);
  assert.deepEqual([...anchor.corner], [2, 3, 2]);
  assert.equal(anchor.stuck, null);
});

test('a stuck H/UH tile empty six months becomes a free small park', () => {
  const context = makeContext();
  context.LAND = LAND;
  const result = vm.runInContext(`(() => {
    zoneMap = [[ZONE_COM, ZONE_COM]];
    zoneDensityMap = [[DENSITY_HIGH, DENSITY_HIGH]];
    let land = LAND.H;
    let stuck = true;
    const parks = [];
    const scene = { buildingSprites: new Map() };
    getDetailedZoneGrowthTiles = () => [{ row: 0, col: 0, id: '0:0' }, { row: 0, col: 1, id: '0:1' }];
    canPlaceBuilding = () => true;
    canPlaceZoneBuildingFootprint = () => !stuck;
    getCommercialSiteFactors = () => land;
    PARK_OPTIONS = [{ id: 'garden_plaza' }, { id: 'open_ground' }, { id: 'playground' }];
    placePark = (s, row, col, park, options) => { parks.push([row, col, park.id, options.free]); return true; };
    refreshInfrastructureEffects = () => {};
    const monthsSeen = [];
    for (let month = 1; month <= 5; month++) { fillCommercialZoneGaps(scene, {}); monthsSeen.push(city.commercialGapMonths['0:0']); }
    const beforeSixth = parks.length;
    fillCommercialZoneGaps(scene, {});
    const afterSixth = parks.map((p) => p.join(','));
    // a tile a 2x2 could still cover, or M land, never counts
    city.commercialGapMonths = {};
    stuck = false; fillCommercialZoneGaps(scene, {});
    const coverable = Object.keys(city.commercialGapMonths).length;
    stuck = true; land = LAND.M; fillCommercialZoneGaps(scene, {});
    const mLand = Object.keys(city.commercialGapMonths).length;
    return { monthsSeen, beforeSixth, afterSixth, coverable, mLand, waitMonths: COMMERCIAL_GAP_PARK_MONTHS };
  })()`, context);
  assert.deepEqual([...result.monthsSeen], [1, 2, 3, 4, 5]);
  assert.equal(result.beforeSixth, 0);
  assert.deepEqual([...result.afterSixth], ['0,0,garden_plaza,true', '0,1,open_ground,true']);
  assert.equal(result.coverable, 0);
  assert.equal(result.mLand, 0);
  assert.equal(result.waitMonths, 6);
  assert.match(source('sim-growth.js'), /step\('commercialGaps', \(\) => \{\s*if \(city\.tick % TICKS_PER_MONTH === 0\) fillCommercialZoneGaps/);
  assert.match(source('city-state.js'), /commercialGapMonths: \{\},/);
  assert.match(source('save.js'), /city\.commercialGapMonths = \{\};/);
});

// Norton 2026-12-22: 高中低密度改為港式甲乙丙類 (住宅 and 商業; 工業 keeps 低中高密度), and
// 公屋居屋再不分密度 - always 甲類, the district cap where lower; estates zoned before keep theirs.
test('住宅 and 商業 land read 甲／乙／丙類; 公屋／居屋 zone at 甲類 with no choice', () => {
  const i18n = fs.readFileSync(path.join(ROOT, 'i18n.js'), 'utf8');
  const main = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
  const labelSource = main.slice(main.indexOf('function getDensityLabel('), main.indexOf('function getZoneLabel('));
  const strings = { 'density.low': '低密度', 'density.medium': '中密度', 'density.high': '高密度',
    'density.group.low': '丙類（低密度）', 'density.group.medium': '乙類（中密度）', 'density.group.high': '甲類（高密度）' };
  const labels = JSON.parse(vm.runInNewContext(`${labelSource}; JSON.stringify({
    res: [1, 2, 3].map((d) => getDensityLabel(d, 'res')),
    com: [1, 2, 3].map((d) => getDensityLabel(d, ZONE_COM)),
    ind: [1, 2, 3].map((d) => getDensityLabel(d, 'ind')),
    none: [1, 2, 3].map((d) => getDensityLabel(d)),
  })`, { t: (key) => strings[key], ZONE_RES: 1, ZONE_COM: 2 }));
  assert.deepEqual(labels.res, ['丙類（低密度）', '乙類（中密度）', '甲類（高密度）']);
  assert.deepEqual(labels.com, labels.res);
  assert.deepEqual(labels.ind, ['低密度', '中密度', '高密度']);
  assert.deepEqual(labels.none, labels.ind);
  ['density.group.low', 'density.group.medium', 'density.group.high'].forEach((key) => {
    assert.equal(i18n.split(`'${key}':`).length - 1, 3, key);
  });
  assert.equal((i18n.match(/groupLow: '[^']+', groupMedium: '[^']+', groupHigh: '[^']+'/g) || []).length, 3);
  assert.match(fs.readFileSync(path.join(ROOT, 'tool-menu.js'), 'utf8'), /getDensityLabel\(opt\.density, zoneType\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'mobile-ui.js'), 'utf8'), /grouped \? `group\$\{level\[0\]\.toUpperCase\(\)\}/);

  const tools = fs.readFileSync(path.join(ROOT, 'tools.js'), 'utf8');
  const helpers = tools.slice(tools.indexOf('function isUnclassedHousingType('), tools.indexOf('function getZonePlacementQuote('));
  const run = (cap, code) => JSON.parse(vm.runInNewContext(`${helpers}; JSON.stringify(${code})`, {
    DENSITY_LOW: 1, DENSITY_MED: 2, DENSITY_HIGH: 3, ZONE_RES: 1, ZONE_COM: 2, ZONE_IND: 3,
    getDistrictMaxZoneDensity: () => cap,
    zoneMap: [[1, 1]], zoneDensityMap: [[2, 1]],
    getHousingZoneType: (row, col) => (col === 0 ? 'public' : 'private'),
  }));
  assert.deepEqual(run(3, `['public', 'hos', 'private'].map((type) => [1, 2, 3].map((d) => getHousingZoneDensity(d, type)))`),
    [[3, 3, 3], [3, 3, 3], [1, 2, 3]]);
  assert.deepEqual(run(1, `['public', 'private'].map((type) => [1, 2, 3].map((d) => getHousingZoneDensity(d, type)))`),
    [[1, 1, 1], [1, 1, 1]]);
  // repainting 公屋 over a 公屋 estate zoned at 乙類 changes nothing; private land is matched by density
  assert.equal(run(3, `isSameZoneAt(0, 0, ZONE_RES, 3, 'public')`), true);
  assert.equal(run(3, `isSameZoneAt(0, 1, ZONE_RES, 3, 'private')`), false);
  assert.equal(run(3, `isSameZoneAt(0, 1, ZONE_RES, 1, 'private')`), true);

  const menu = fs.readFileSync(path.join(ROOT, 'tool-menu.js'), 'utf8');
  assert.match(menu, /\(unclassedHousing \? \[\] : ZONE_DENSITY_OPTIONS\)\.forEach/);
  assert.doesNotMatch(menu, /minDensity/);
  assert.match(fs.readFileSync(path.join(ROOT, 'mobile-ui.js'), 'utf8'), /hidden = !isZone \|\| unclassedHousing/);
  assert.match(i18n, /'zone\.housingMinDensityTip': '公屋、居屋唔分類別，一律甲類（高密度）'/);
  assert.match(fs.readFileSync(path.join(ROOT, 'inspect-panel.js'), 'utf8'), /isUnclassedHousingTile\(zone, row, col\) \? ''/);
});
