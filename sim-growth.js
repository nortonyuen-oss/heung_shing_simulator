let lastCommercialMergeScanTick = null;
let lastZoneDeclineTick = null;
let zoneDeclineCandidateCursor = 0;
let lastZoneDeclineStats = null;
let zoneGrowthTileCache = null;
const zoneGrowthTileCacheStats = {
  hits: 0,
  misses: 0,
  rebuilds: 0,
  lastBuildMs: 0,
};

function invalidateZoneGrowthTileCache() {
  zoneGrowthTileCache = null;
}

function getZoneGrowthTiles() {
  if (zoneGrowthTileCache) {
    zoneGrowthTileCacheStats.hits++;
    return zoneGrowthTileCache;
  }

  zoneGrowthTileCacheStats.misses++;
  const startedAt = globalThis.performance?.now?.() ?? Date.now();
  const tiles = [];
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) {
    for (const [id, zone] of zoneMap.sparseCells) {
      if (zone === ZONE_NONE) continue;
      const [row, col] = id.split(':').map(Number); tiles.push({ row, col, id });
    }
  } else for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      if (zoneMap[row]?.[col] === ZONE_NONE) continue;
      tiles.push({ row, col, id: `${row}:${col}` });
    }
  }
  zoneGrowthTileCache = tiles;
  zoneGrowthTileCacheStats.rebuilds++;
  zoneGrowthTileCacheStats.lastBuildMs = (
    globalThis.performance?.now?.() ?? Date.now()
  ) - startedAt;
  return zoneGrowthTileCache;
}

function getDetailedZoneGrowthTiles() {
  const tiles=getZoneGrowthTiles();
  return typeof isWorldGameActive==='function'&&isWorldGameActive()?tiles.filter(({row,col})=>shouldRenderWorldTile(row,col)):tiles;
}

function getZoneGrowthTileCacheStats() {
  return {
    valid: !!zoneGrowthTileCache,
    tileCount: zoneGrowthTileCache?.length ?? 0,
    ...zoneGrowthTileCacheStats,
  };
}

// Land value, canopy, pollution pressure and skyline indexes are expensive
// full-city snapshots. They only need month-level freshness for model quality
// selection, yet the old path rebuilt them on every simulation tick. Reusing a
// snapshot for the four ticks in one game month removes a large stream of
// short-lived Maps, arrays and factor objects that otherwise drives long GC
// pauses in mature cities.
let zoneGrowthQualityContextCache = null;
let zoneGrowthQualityContextBuild = null;
const zoneGrowthQualityContextCacheStats = {
  hits: 0,
  misses: 0,
  rebuilds: 0,
  lastBuildMs: 0,
};

function getZoneGrowthQualityContextBucket() {
  const ticksPerMonth = Math.max(1, Number(
    typeof TICKS_PER_MONTH === 'undefined' ? 4 : TICKS_PER_MONTH,
  ) || 4);
  const tick = typeof city === 'undefined' ? 0 : Number(city.tick) || 0;
  return Math.floor(Math.max(0, tick) / ticksPerMonth);
}

function getZoneGrowthQualityContextTickPhase() {
  const ticksPerMonth = Math.max(1, Number(
    typeof TICKS_PER_MONTH === 'undefined' ? 4 : TICKS_PER_MONTH,
  ) || 4);
  const tick = typeof city === 'undefined' ? 0 : Number(city.tick) || 0;
  return Math.max(0, tick) % ticksPerMonth;
}

function refreshZoneGrowthQualityEconomy(context) {
  if (!context) return context;
  context.residential.economy = getResidentialEconomyScore();
  context.commercial.economy = getCommercialEconomyScore();
  return context;
}

function createZoneGrowthQualityContext(bucket, landValueMap) {
  return {
    bucket,
    landValueMap,
    residential: createResidentialQualityContext(landValueMap),
    commercial: createCommercialQualityContext(landValueMap),
  };
}

function canStageZoneGrowthQualityContextBuild() {
  return typeof computeTreeCanopyMap === 'function'
    && typeof computePollutionMap === 'function'
    && typeof computeLandValueInfluenceMaps === 'function'
    && typeof composeLandValueMap === 'function';
}

function advanceZoneGrowthQualityContextBuild(bucket) {
  if (!zoneGrowthQualityContextBuild || zoneGrowthQualityContextBuild.bucket !== bucket) {
    zoneGrowthQualityContextBuild = {
      bucket,
      stage: 'canopy',
      durationMs: 0,
      canopy: null,
      pollution: null,
      influenceMaps: null,
    };
  }
  const build = zoneGrowthQualityContextBuild;
  const startedAt = globalThis.performance?.now?.() ?? Date.now();
  if (build.stage === 'canopy') {
    build.canopy = computeTreeCanopyMap();
    build.stage = 'pollution';
  } else if (build.stage === 'pollution') {
    build.pollution = computePollutionMap(build.canopy);
    build.stage = 'influences';
  } else if (build.stage === 'influences') {
    build.influenceMaps = computeLandValueInfluenceMaps();
    build.stage = 'compose';
  } else {
    const landValueMap = composeLandValueMap(
      build.canopy,
      build.pollution,
      build.influenceMaps,
    );
    zoneGrowthQualityContextCache = createZoneGrowthQualityContext(bucket, landValueMap);
    zoneGrowthQualityContextCacheStats.rebuilds++;
    build.stage = 'complete';
  }
  build.durationMs += (globalThis.performance?.now?.() ?? Date.now()) - startedAt;
  if (build.stage === 'complete') {
    zoneGrowthQualityContextCacheStats.lastBuildMs = build.durationMs;
    zoneGrowthQualityContextBuild = null;
  }
  return refreshZoneGrowthQualityEconomy(zoneGrowthQualityContextCache);
}

function getZoneGrowthQualityContexts() {
  const bucket = getZoneGrowthQualityContextBucket();
  if (zoneGrowthQualityContextCache?.bucket === bucket) {
    zoneGrowthQualityContextCacheStats.hits++;
    // Build next month's expensive spatial snapshot during the three quiet
    // intra-month ticks. At the month boundary only the cheap compose stage
    // remains, keeping canopy/pollution/influence scans away from the budget
    // update that runs on the same tick.
    if (
      canStageZoneGrowthQualityContextBuild()
      && getZoneGrowthQualityContextTickPhase() > 0
    ) {
      return advanceZoneGrowthQualityContextBuild(bucket + 1);
    }
    // Economy can move during a month without requiring the spatial maps and
    // skyline index to be rebuilt.
    return refreshZoneGrowthQualityEconomy(zoneGrowthQualityContextCache);
  }

  zoneGrowthQualityContextCacheStats.misses++;
  if (zoneGrowthQualityContextCache && canStageZoneGrowthQualityContextBuild()) {
    return advanceZoneGrowthQualityContextBuild(bucket);
  }

  zoneGrowthQualityContextBuild = null;
  const startedAt = globalThis.performance?.now?.() ?? Date.now();
  const landValueMap = typeof computeLandValueMap === 'function'
    ? computeLandValueMap()
    : null;
  zoneGrowthQualityContextCache = createZoneGrowthQualityContext(bucket, landValueMap);
  zoneGrowthQualityContextCacheStats.rebuilds++;
  zoneGrowthQualityContextCacheStats.lastBuildMs = (
    globalThis.performance?.now?.() ?? Date.now()
  ) - startedAt;
  return zoneGrowthQualityContextCache;
}

function clearZoneGrowthQualityContextCache() {
  zoneGrowthQualityContextCache = null;
  zoneGrowthQualityContextBuild = null;
  invalidateZoneGrowthTileCache();
  lastZoneDeclineTick = null;
  zoneDeclineCandidateCursor = 0;
  lastZoneDeclineStats = null;
}

function getZoneGrowthQualityContextCacheStats() {
  return {
    valid: !!zoneGrowthQualityContextCache,
    bucket: zoneGrowthQualityContextCache?.bucket ?? null,
    pendingBucket: zoneGrowthQualityContextBuild?.bucket ?? null,
    pendingStage: zoneGrowthQualityContextBuild?.stage ?? null,
    zonedTiles: getZoneGrowthTileCacheStats(),
    ...zoneGrowthQualityContextCacheStats,
  };
}

function getCachedZoneGrowthLandValueMap() {
  return zoneGrowthQualityContextCache?.landValueMap ?? null;
}

function getZoneDeclineBudgets(zoneBuildingCount) {
  const count = Math.max(0, Math.floor(Number(zoneBuildingCount) || 0));
  if (count === 0) return { mutations: 0, removals: 0 };
  return {
    mutations: Math.min(
      ZONE_DECLINE_MAX_MUTATIONS_PER_MONTH,
      Math.max(1, Math.ceil(count * ZONE_DECLINE_MUTATION_FRACTION_PER_MONTH)),
    ),
    removals: Math.min(
      ZONE_DECLINE_MAX_REMOVALS_PER_MONTH,
      Math.max(1, Math.ceil(count * ZONE_DECLINE_REMOVAL_FRACTION_PER_MONTH)),
    ),
  };
}

function getZoneDeclineDemand(zone, row = null, col = null, record = null) {
  if (zone === ZONE_RES) return Number(city.demandR) || 0;
  if (zone === ZONE_COM) return Number(city.demandC) || 0;
  if (row !== null && typeof getIndustrialGrowthDemand === 'function') return getIndustrialGrowthDemand(row, col, record);
  return Number(city.demandI) || 0;
}

function collectZoneDeclineCandidates() {
  const candidates = [];
  let zoneBuildingCount = 0;
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!record || !['residential', 'commercial', 'industrial'].includes(record.type)) return;
    zoneBuildingCount++;
    const [row, col] = id.split(':').map(Number);
    if(typeof isWorldGameActive==='function'&&isWorldGameActive()&&!shouldRenderWorldTile(row,col))return;
    const zone = zoneMap[row]?.[col] ?? ZONE_NONE;
    if (zone === ZONE_NONE) return;
    const hasRoad = hasAdjacentRoad(row, col);
    const demand = getZoneDeclineDemand(zone, row, col, record);
    if (hasRoad && demand >= -0.5) return;
    candidates.push({ row, col, record });
  });
  return { candidates, zoneBuildingCount };
}

function applyMonthlyZoneDecline(scene) {
  const tick = Math.max(0, Math.floor(Number(city.tick) || 0));
  if (
    tick <= 0
    || tick % Math.max(1, Number(TICKS_PER_MONTH) || 1) !== 0
    || lastZoneDeclineTick === tick
  ) {
    return lastZoneDeclineStats;
  }
  lastZoneDeclineTick = tick;

  const { candidates, zoneBuildingCount } = collectZoneDeclineCandidates();
  const budget = getZoneDeclineBudgets(zoneBuildingCount);
  const stats = {
    tick,
    candidates: candidates.length,
    zoneBuildingCount,
    mutationBudget: budget.mutations,
    removalBudget: budget.removals,
    mutations: 0,
    downgrades: 0,
    removals: 0,
  };
  lastZoneDeclineStats = stats;
  if (candidates.length === 0 || budget.mutations === 0) return stats;

  // Rotate the starting candidate each month. The old row-major scan always
  // punished the same corner first whenever the cap was reached.
  const start = zoneDeclineCandidateCursor % candidates.length;
  zoneDeclineCandidateCursor = (
    start + Math.max(1, Math.floor(candidates.length * 0.38196601125))
  ) % candidates.length;

  for (let offset = 0; offset < candidates.length; offset++) {
    if (stats.mutations >= budget.mutations) break;
    const candidate = candidates[(start + offset) % candidates.length];
    const current = buildingData[getTileId(candidate.row, candidate.col)];
    if (current !== candidate.record) continue;
    const wouldRemove = (current.level ?? 1) <= 1;
    if (wouldRemove && stats.removals >= budget.removals) continue;
    const chance = SHRINK_CHANCE;
    if (Math.random() >= chance) continue;
    if (!shrinkOrRemoveZoneBuilding(scene, candidate.row, candidate.col)) continue;
    stats.mutations++;
    if (wouldRemove) stats.removals++;
    else stats.downgrades++;
  }
  return stats;
}

function getLastZoneDeclineStats() {
  return lastZoneDeclineStats ? { ...lastZoneDeclineStats } : null;
}

function isBuildingHighScoreVisual(record) {
  if (!record?.spriteKey) return false;
  if (record.type === 'residential' && ['H', 'UH'].includes(record.wealthTier)) return true;
  if (record.type === 'commercial' && ['H', 'UH'].includes(record.commercialTier)) return true;
  const model = (typeof getCommercialBuildingModelBySpriteKey === 'function'
    ? getCommercialBuildingModelBySpriteKey(record.spriteKey)
    : null)
    ?? (typeof getHouseModelBySpriteKey === 'function'
      ? getHouseModelBySpriteKey(record.spriteKey)
      : null);
  if (!model) return false;
  if (record.type === 'residential') return model.wealthTier === 'H' || model.wealthTier === 'UH';
  if (record.type === 'commercial') return model.commercialTier === 'H' || model.commercialTier === 'UH';
  return isHighScoreModel(model);
}

function tryRedecoratePremiumBuilding(
  scene,
  r,
  c,
  zone,
  residentialQualityContext = null,
  commercialQualityContext = null,
) {
  const id = getTileId(r, c);
  const record = buildingData[id];
  if (!record) return;

  const fp  = record.footprintCols ?? 1;
  const fpr = record.footprintRows ?? 1;

  let newModel = null;
  if (zone === ZONE_RES) {
    const setKey = getResidentialHouseSetForFootprint(Math.max(fp, fpr));
    const density = record.density ?? (zoneDensityMap[r]?.[c] ?? DENSITY_LOW);
    const context = residentialQualityContext ?? createResidentialQualityContext();
    const factors = getResidentialSiteFactors(r, c, Math.max(fp, fpr), context);
    newModel = getRandomHouseModel(setKey, factors.quality, true, density, factors);
  }
  if (!newModel || newModel.key === record.spriteKey) return;
  swapZoneBuildingModel(scene, id, record, newModel);
}

// 商業區地級 (Norton 2026-12-22): a standing building whose tier its land no longer takes - an L
// shop on H land, an H tower on M land - re-picks at its lot size by its land's odds. One whose
// tier fits keeps its look, except an H tower on UH land, which turns UH at the land's UH odds.
function repickCommercialBuildingForLand(scene, r, c, commercialQualityContext = null) {
  const id = getTileId(r, c);
  const record = buildingData[id];
  if (record?.type !== 'commercial') return false;
  const fp = record.footprintCols ?? 1;
  const fpr = record.footprintRows ?? 1;
  const density = record.density ?? (zoneDensityMap[r]?.[c] ?? DENSITY_LOW);
  const context = commercialQualityContext ?? createCommercialQualityContext();
  const factors = getCommercialSiteFactors(r, c, Math.max(fp, fpr), context);
  const weights = getCommercialTierWeights(factors, density, getSelectableCommercialModels(fp, fpr));
  const tier = record.commercialTier;
  let newModel = null;
  if (!(weights[tier] > 0)) {
    newModel = getRandomCommercialBuildingModel(fp, fpr, factors.quality, false, density, factors);
  } else if (tier === 'H' && weights.UH > 0 && Math.random() < weights.UH) {
    newModel = getRandomCommercialBuildingModel(fp, fpr, factors.quality, false, density, factors, 'UH');
  }
  if (!newModel || newModel.key === record.spriteKey) return false;
  return swapZoneBuildingModel(scene, id, record, newModel);
}

// Shows another model of the same lot size on a standing zone building, keeping its lot, level
// and population. False when the new model's art is not loaded yet.
function swapZoneBuildingModel(scene, id, record, newModel) {
  if (!scene.textures.exists(newModel.key)) return false;

  const sprite = scene.buildingSprites.get(id);
  if (!sprite) return false;

  const meta = newModel.metadata ?? {};

  // Swap texture and sync ALL visual geometry to the new model's metadata.
  // Without this, Phaser keeps the old scale/origin while displaying the new
  // texture's pixel dimensions, producing an incorrect apparent size.
  sprite.setTexture(newModel.key);
  // (what the sprite shows now: the calibrators, the lights and the mirror art read these)
  sprite.logicalSpriteKey = newModel.key;
  sprite.renderTextureKey = newModel.key;
  if (typeof getBuildingModelLogicalPath === 'function') sprite.modelLogicalPath = getBuildingModelLogicalPath(newModel.key);
  // The night texture is resolved from this filename, and the packaged art in
  // one folder is not all the same pixel size (a 2x2 slim tower stages to
  // 256x512, its neighbours to 512x512). Leaving the old model's name here
  // hands the sprite another building's night art, which is then drawn with
  // this model's scale - half size, or double, with bare lot showing around it.
  sprite.modelSourceFileName = newModel.sourceFileName ?? sprite.modelSourceFileName;
  // Any day/night bookkeeping belongs to the model that just went away: the
  // cached day key would restore the old art at dawn.
  sprite.__dayTextureKey = null;
  sprite.skipNightTint = false;
  if (typeof markBuildingNightArtDirty === 'function') markBuildingNightArtDirty(scene);
  sprite.setOrigin(meta.originX ?? 0.5, meta.originY ?? 1);
  if (meta.scaleX || meta.scaleY) {
    sprite.setScale(meta.scaleX ?? meta.scale ?? 1, meta.scaleY ?? meta.scale ?? 1);
  } else if (meta.scale) {
    sprite.setScale(meta.scale);
  }
  // Adjust position if offsetX/offsetY differs from the original model
  const dOffX = (meta.offsetX ?? 0) - (record.offsetX ?? 0);
  const dOffY = (meta.offsetY ?? 0) - (record.offsetY ?? 0);
  if (dOffX !== 0) sprite.x += dOffX;
  if (dOffY !== 0) sprite.y += dOffY;
  if (typeof ensureWorldMaskContainsBuilding === 'function') {
    ensureWorldMaskContainsBuilding(scene, sprite);
  }

  // Persist updated visual metadata so save/reload renders correctly
  record.spriteKey  = newModel.key;
  record.assetId = newModel.assetId;
  record.sourceFileName = newModel.sourceFileName;
  record.originX    = meta.originX;
  record.originY    = meta.originY;
  record.scale      = meta.scale;
  record.scaleX     = meta.scaleX;
  record.scaleY     = meta.scaleY;
  record.offsetX    = meta.offsetX;
  record.offsetY    = meta.offsetY;
  record.anchorMode = meta.anchorMode ?? record.anchorMode;
  if (newModel.wealthTier) record.wealthTier = newModel.wealthTier;
  if (newModel.commercialTier) record.commercialTier = newModel.commercialTier;
  // in an odd map turn a 3x4 office wears its mirror (zone-mirror-art.js)
  if (typeof syncZoneMirrorArt === 'function') syncZoneMirrorArt(scene, sprite);
  return true;
}

// 都市更新: a building standing on a legacy model (drawn for another lot size, model-catalog.js
// legacyFiles - only saved cities have them) is now and then rebuilt as a current model of the
// SAME lot size, so an old city drifts onto the 20 m standard (docs/world-scale.md) without its
// lots, levels or population changing. About half are renewed in two game years at 3% a month.
const LEGACY_MODEL_RENEWAL_CHANCE_PER_MONTH = 0.03;

function getZoneModelForRecord(record) {
  if (!record?.spriteKey) return null;
  if (record.type === 'residential' && typeof getHouseModelBySpriteKey === 'function') return getHouseModelBySpriteKey(record.spriteKey);
  if (record.type === 'commercial' && typeof getCommercialBuildingModelBySpriteKey === 'function') return getCommercialBuildingModelBySpriteKey(record.spriteKey);
  if (record.type === 'industrial' && typeof getIndustrialBuildingModelBySpriteKey === 'function') return getIndustrialBuildingModelBySpriteKey(record.spriteKey);
  return null;
}

function pickRenewalModel(record, row, col, qualityContexts) {
  const size = Math.max(record.footprintCols ?? 1, record.footprintRows ?? 1);
  const density = record.density ?? (zoneDensityMap[row]?.[col] ?? DENSITY_LOW);
  if (record.type === 'residential') {
    const setKey = getResidentialHouseSetForFootprint(size);
    const factors = qualityContexts?.residential ? getResidentialSiteFactors(row, col, size, qualityContexts.residential) : null;
    const quality = factors?.quality ?? 0.5;
    // the same wealth tier where the lot size has one, so a street keeps its character
    const housingType = typeof getHousingZoneType === 'function' ? getHousingZoneType(row, col) : 'private';
    return getRandomHouseModel(setKey, quality, false, density, factors, record.wealthTier ?? null, housingType)
      ?? getRandomHouseModel(setKey, quality, false, density, factors, null, housingType);
  }
  if (record.type === 'commercial') {
    const factors = qualityContexts?.commercial ? getCommercialSiteFactors(row, col, size, qualityContexts.commercial) : null;
    return getRandomCommercialBuildingModel(record.footprintCols ?? size, record.footprintRows ?? size, factors?.quality ?? 0.5, false, density, factors);
  }
  if (record.type === 'industrial') return getRandomIndustrialBuildingModel(record.footprintCols ?? size, record.footprintRows ?? size);
  return null;
}

// Buildings still on a lot size from before 一格 20m, for the 都市更新 ticker headlines:
// homes/shops/factories (renewed by themselves, slowly) and the schools and hospitals that only
// the player can rebuild (constants.js LEGACY_SERVICE_BUILDING_MODELS).
function countLegacyFootprintBuildings(records = buildingData) {
  const counts = { homes: 0, schools: 0, hospitals: 0 };
  Object.values(records || {}).forEach((record) => {
    if (!record) return;
    const model = getZoneModelForRecord(record);
    if (model?.legacy) counts.homes += model.kept ? 0 : 1;
    else if (typeof getServiceBuildingModelBySpriteKey === 'function' && getServiceBuildingModelBySpriteKey(record.spriteKey)?.legacy) {
      if (record.type === 'hospital') counts.hospitals += 1;
      else if (record.type === 'primary_school' || record.type === 'secondary_school') counts.schools += 1;
    }
  });
  return counts;
}

function renewLegacyModelBuildings(scene, qualityContexts, random = Math.random) {
  if (city.tick % TICKS_PER_MONTH !== 0) return 0;
  let renewed = 0;
  Object.entries(buildingData).forEach(([id, record]) => {
    const [r,c]=id.split(':').map(Number);if(typeof isWorldGameActive==='function'&&isWorldGameActive()&&!shouldRenderWorldTile(r,c))return;
    const standing = getZoneModelForRecord(record);
    if (!standing?.legacy || standing.kept || random() >= LEGACY_MODEL_RENEWAL_CHANCE_PER_MONTH) return;
    const [row, col] = id.split(':').map(Number);
    const model = pickRenewalModel(record, row, col, qualityContexts);
    if (!model || model.legacy || model.key === record.spriteKey) return;
    if (model.footprintCols !== (record.footprintCols ?? 1) || model.footprintRows !== (record.footprintRows ?? 1)) return;
    if (swapZoneBuildingModel(scene, id, record, model)) renewed += 1;
    else if (typeof requestZoneModelTexture === 'function') requestZoneModelTexture(scene, model);
  });
  return renewed;
}

const LARGE_RESIDENTIAL_LOT_SCAN_INTERVAL_TICKS = TICKS_PER_MONTH;

function runZoneGrowthProfiledStep(scene, section, action) {
  const shouldProfile = (
    typeof isVisualRouteCalibrationTestModeEnabled === 'function'
    && isVisualRouteCalibrationTestModeEnabled()
    && typeof recordVisualRoutePerformanceDuration === 'function'
  );
  if (!shouldProfile) return action();
  const startedAt = performance.now();
  try {
    return action();
  } finally {
    recordVisualRoutePerformanceDuration(
      scene,
      `sim.growth.${section}`,
      performance.now() - startedAt,
    );
  }
}

function shouldRunMonthlyZoneVisualCheck(row, col, tick = city.tick) {
  const shardCount = Math.max(1, Number(TICKS_PER_MONTH) || 1);
  const tileShard = ((row * 37 + col * 17) % shardCount + shardCount) % shardCount;
  const tickShard = ((Number(tick) || 0) % shardCount + shardCount) % shardCount;
  return tileShard === tickShard;
}

// Residential lot sizes a growth roll may try, largest first, and the ones big enough to need the
// dedicated block scan below.
const RESIDENTIAL_LOT_SIZES_LARGEST_FIRST = Object.freeze([9, 8, 5, 4, 3, 2]);
const LARGE_RESIDENTIAL_LOT_SIZES = Object.freeze([9, 8, 5]);
// none since 中銀 went back to 5x5 (2026-10-17); ready for a tall-tower tier
const LARGE_COMMERCIAL_LOT_SIZES = Object.freeze([]);

// A 5x5 lot needs 25 contiguous empty tiles, but the per-tile loop below rolls
// every empty high-density tile independently every tick - by the time a
// would-be 5x5 anchor gets its own roll, neighbouring tiles inside that block
// have usually already grown their own (far more likely) smaller building
// first, fragmenting the space. This dedicated pass claims eligible open
// blocks before that per-tile scan runs each cycle, so 5x5 isn't starved out
// by its own neighbours. Throttled and sharded like the commercial merge scan
// (shouldScanCommercialMergeTile) to keep the extra per-tick cost low.
// 屋苑 lots (ESTATE_LOT_DISTRICTS): an 8x8 or 9x9 estate only in the districts that fit it. A tier
// not listed (or no district known) leaves other sizes alone.
function isEstateLotDistrictAllowed(size, districtTier) {
  const allowed = typeof ESTATE_LOT_DISTRICTS !== 'undefined' ? ESTATE_LOT_DISTRICTS[size] : null;
  return !allowed || !districtTier || allowed.includes(districtTier);
}

// Open blocks held for an estate: tile id -> tick the hold ends; anchor id -> tick it was first held.
const estateLotHolds = new Map();
const estateLotHeldAnchors = new Map();

function isEstateLotHeld(id, tick = city.tick) {
  const until = estateLotHolds.get(id);
  if (until === undefined) return false;
  if (tick < until) return true;
  estateLotHolds.delete(id);
  return false;
}

function holdEstateLot(r, c, size, tick = city.tick) {
  const anchor = getTileId(r, c);
  const first = estateLotHeldAnchors.get(anchor);
  const cooldown = (typeof ESTATE_LOT_HOLD_COOLDOWN_MONTHS === 'number' ? ESTATE_LOT_HOLD_COOLDOWN_MONTHS : 12) * TICKS_PER_MONTH;
  if (first !== undefined && tick - first < cooldown) {
    // still inside the first hold of this block: nothing to add; after it, no new hold until cooldown
    return;
  }
  estateLotHeldAnchors.set(anchor, tick);
  const until = tick + (typeof ESTATE_LOT_HOLD_MONTHS === 'number' ? ESTATE_LOT_HOLD_MONTHS : 2) * TICKS_PER_MONTH;
  for (let dr = 0; dr < size; dr++) {
    for (let dc = 0; dc < size; dc++) {
      const id = getTileId(r + dr, c + dc);
      estateLotHolds.set(id, Math.max(until, estateLotHolds.get(id) ?? 0));
    }
  }
}

function clearEstateLotHolds() {
  estateLotHolds.clear();
  estateLotHeldAnchors.clear();
}

// Large lots need a block of contiguous empty tiles, but the per-tile loop rolls every empty tile
// independently every tick - by the time a would-be large anchor gets its own roll, the block has
// usually grown smaller buildings first. This pass runs once a month over EVERY empty
// high-density tile (residential: 9x9 / 8x8 estates, then 5x5; commercial: LARGE_COMMERCIAL_LOT_SIZES) and gives the
// largest lot that fits its roll. An open estate-sized block that misses is held from piecemeal
// growth for ESTATE_LOT_HOLD_MONTHS so the estate gets more rolls.
function scanForLargeResidentialLots(scene, qualityContexts) {
  if (city.tick % LARGE_RESIDENTIAL_LOT_SCAN_INTERVAL_TICKS !== 0) return;
  // the sizes any housing type has art for; each anchor then needs its own type's (housing-types.js)
  const residentialSizes = (city.demandR ?? 0) > 0
    ? LARGE_RESIDENTIAL_LOT_SIZES.filter((size) => ['private', 'public', 'hos'].some((type) => hasResidentialModelForFootprint(size, type))) : [];
  const commercialSizes = (city.demandC ?? 0) > 0
    ? LARGE_COMMERCIAL_LOT_SIZES.filter((size) => hasNonResidentialBuildingModelForFootprint(ZONE_COM, size, 0.5, DENSITY_HIGH, null))
    : [];
  if (!residentialSizes.length && !commercialSizes.length) return;

  for (const { row: r, col: c, id } of (typeof getDetailedZoneGrowthTiles === 'function' ? getDetailedZoneGrowthTiles() : getZoneGrowthTiles())) {
    if (zoneDensityMap[r]?.[c] !== DENSITY_HIGH) continue;
    const zone = zoneMap[r]?.[c];
    const sizes = zone === ZONE_RES ? residentialSizes : zone === ZONE_COM ? commercialSizes : null;
    if (!sizes?.length) continue;
    if (scene.buildingSprites.has(id)) continue;
    // (an estate's land grows by its plan: housing-estates.js)
    if (typeof isHousingEstateTile === 'function' && isHousingEstateTile(r, c)) continue;

    const landScore = getZoneGrowthLandScore(r, c, zone, qualityContexts.landValueMap);
    const housingType = zone === ZONE_RES && typeof getHousingZoneType === 'function' ? getHousingZoneType(r, c) : 'private';
    for (const size of sizes) {
      if (zone === ZONE_RES && !hasResidentialModelForFootprint(size, housingType)) continue;
      if (!hasRoadNearFootprint(r, c, size, size)) continue;
      if (!canPlaceZoneBuildingFootprint(scene, r, c, zone, size, size)) continue;
      if (zone === ZONE_RES && size >= 8 && housingType === 'private') {
        const tier = qualityContexts.residential
          ? getResidentialSiteFactors(r, c, size, qualityContexts.residential).wealthDistrictTier : null;
        if (!isEstateLotDistrictAllowed(size, tier)) continue;
      }
      const base = zone === ZONE_RES
        ? getResidentialLargeSpawnChance(size, DENSITY_HIGH)
        : getNonResidentialLargeSpawnChance(ZONE_COM, size, DENSITY_HIGH);
      const marketGrowthMul = zone === ZONE_COM && typeof getPublicMarketCommercialGrowthMultiplier === 'function'
        ? getPublicMarketCommercialGrowthMultiplier(r, c)
        : zone === ZONE_RES && typeof getPublicMarketResidentialGrowthMultiplier === 'function'
          ? getPublicMarketResidentialGrowthMultiplier(r, c, getResidentialSiteFactors(r, c, size, qualityContexts.residential).wealthDistrictTier) : 1;
      const chance = Math.min(0.95, base * getLargeLotSpawnBoost(landScore, size) * marketGrowthMul);
      if (Math.random() < chance) {
        spawnZoneBuilding(scene, r, c, zone, 1, DENSITY_HIGH, {
          forceFootprint: size,
          landScore,
          residentialQualityContext: qualityContexts.residential,
          commercialQualityContext: qualityContexts.commercial,
        });
      } else if (size >= 8) {
        holdEstateLot(r, c, size);
      }
      break;  // the largest lot that fits had its roll
    }
  }
}

const LOW_DENSITY_ESTATE_UPGRADE_CHANCE = 0.50;
const LOW_DENSITY_ESTATE_SCAN_INTERVAL_TICKS = TICKS_PER_MONTH;
const LOW_DENSITY_ESTATE_SCAN_SHARD_COUNT = 8;

// Closes a gap the low-density planning lock otherwise leaves forever: a 1x1
// village house never gets a second footprint roll once built, so land that
// matures into ultraRich-district quality *after* the house went up could
// previously never become the mansion it now qualifies for. Once every
// building in a full 3x3 block of already-built 1x1 low-density houses sits
// in an ultraRich wealth district, the neighbourhood gets a real (50%) shot
// at redeveloping into the estate in one go. The single-tile check on the
// anchor runs first and is cheap; the full 9-tile check only runs for the
// rare anchor that already cleared it on its own, so this stays affordable
// even sharded across a whole month like the other zone-growth scans.
function scanForLowDensityEstateUpgrades(scene, qualityContexts) {
  if (city.tick % LOW_DENSITY_ESTATE_SCAN_INTERVAL_TICKS !== 0) return;
  if (!hasResidentialModelForFootprint(3)) return;
  const context = qualityContexts.residential;

  // See scanForLargeResidentialLots: shard on the month index (advances by 1
  // every time this scan runs), not the raw tick, or 75% of tiles would never
  // be reachable since city.tick is always a multiple of TICKS_PER_MONTH here.
  const monthIndex = Math.floor(city.tick / LOW_DENSITY_ESTATE_SCAN_INTERVAL_TICKS);
  for (const { row: r, col: c } of (typeof getDetailedZoneGrowthTiles === 'function' ? getDetailedZoneGrowthTiles() : getZoneGrowthTiles())) {
    if (((r * 37 + c * 17 + monthIndex) % LOW_DENSITY_ESTATE_SCAN_SHARD_COUNT) !== 0) continue;
    if (zoneMap[r]?.[c] !== ZONE_RES || zoneDensityMap[r]?.[c] !== DENSITY_LOW) continue;

    const anchorRecord = buildingData[getTileId(r, c)];
    if (!anchorRecord || anchorRecord.type !== 'residential'
      || (anchorRecord.footprintCols ?? 1) !== 1 || (anchorRecord.footprintRows ?? 1) !== 1) continue;

    const anchorFactors = getResidentialSiteFactors(r, c, 1, context);
    if (anchorFactors.wealthDistrictTier !== 'ultraRich') continue;

    const members = [];
    let allEligible = true;
    for (let dr = 0; dr < 3 && allEligible; dr++) {
      for (let dc = 0; dc < 3 && allEligible; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (!isInsideMap(rr, cc) || zoneMap[rr]?.[cc] !== ZONE_RES || zoneDensityMap[rr]?.[cc] !== DENSITY_LOW) {
          allEligible = false;
          break;
        }
        const record = buildingData[getTileId(rr, cc)];
        if (!record || record.type !== 'residential'
          || (record.footprintCols ?? 1) !== 1 || (record.footprintRows ?? 1) !== 1) {
          allEligible = false;
          break;
        }
        const factors = (rr === r && cc === c) ? anchorFactors : getResidentialSiteFactors(rr, cc, 1, context);
        if (factors.wealthDistrictTier !== 'ultraRich') {
          allEligible = false;
          break;
        }
        members.push({ row: rr, col: cc });
      }
    }
    if (!allEligible || Math.random() >= LOW_DENSITY_ESTATE_UPGRADE_CHANCE
      * (anchorFactors.marketUltraRichWeight ?? 1)) continue;

    members.forEach(({ row, col }) => removeBuilding(scene, row, col, { refreshInfrastructure: false }));
    spawnZoneBuilding(scene, r, c, ZONE_RES, 3, DENSITY_LOW, {
      forceFootprint: 3,
      forceWealthTier: 'UH',
      residentialQualityContext: context,
    });
  }
}

// One pulse's zone growth as a list of steps (section, action). growOrShrinkZones runs them
// all at once; simulation.js spreads them over frames, which is why the per-tile loop - the
// longest part in a big city - is cut into ZONE_GROWTH_TILES_PER_STEP chunks.
const ZONE_GROWTH_TILES_PER_STEP = 400;

function buildZoneGrowthSteps(scene) {
  if(typeof isWorldGameActive==='function'&&isWorldGameActive()&&!getDetailedZoneGrowthTiles().length)return [];
  const ctx = {
    landValueMap: null,
    residentialQualityContext: null,
    commercialQualityContext: null,
    commercialMergeBudget: 0,
    qualityContexts: null,
  };
  const steps = [];
  const step = (section, action) => steps.push({ section: `growth.${section}`, action });
  step('decline', () => applyMonthlyZoneDecline(scene));
  step('qualityContext', () => {
    ctx.qualityContexts = getZoneGrowthQualityContexts();
    ctx.landValueMap = ctx.qualityContexts.landValueMap;
    ctx.residentialQualityContext = ctx.qualityContexts.residential;
    ctx.commercialQualityContext = ctx.qualityContexts.commercial;
    const tickGap = lastCommercialMergeScanTick === null ? Infinity : Math.abs(city.tick - lastCommercialMergeScanTick);
    const runCommercialMerge = tickGap <= TICKS_PER_MONTH * 2
      && city.tick > TICKS_PER_MONTH
      && city.tick % TICKS_PER_MONTH === 0;
    lastCommercialMergeScanTick = city.tick;
    ctx.commercialMergeBudget = runCommercialMerge ? 4 : 0;
  });
  step('largeLots', () => scanForLargeResidentialLots(scene, ctx.qualityContexts));
  step('commercialGaps', () => {
    if (city.tick % TICKS_PER_MONTH === 0) fillCommercialZoneGaps(scene, ctx.commercialQualityContext);
  });
  step('estateUpgrades', () => scanForLowDensityEstateUpgrades(scene, ctx.qualityContexts));
  step('legacyRenewal', () => renewLegacyModelBuildings(scene, ctx.qualityContexts));
  // 公屋／居屋屋邨: a block at a time, and 空格綠化 monthly (housing-estates.js)
  if (typeof growHousingEstates === 'function') step('housingEstates', () => growHousingEstates(scene));
  // 機場區: a phase a month, and the next level once the one before is built and the site is deep enough (airport-estate.js)
  if (typeof growAirportEstate === 'function') step('airportEstate', () => growAirportEstate(scene));
  // The tile list is read when the chunk runs (it is cached and may be invalidated by the
  // steps before it); each chunk walks its own slice.
  const tileCount = getDetailedZoneGrowthTiles().length;
  const chunks = Math.max(1, Math.ceil(tileCount / ZONE_GROWTH_TILES_PER_STEP));
  for (let chunk = 0; chunk < chunks; chunk++) {
    step(chunks > 1 ? `tiles.${chunk + 1}/${chunks}` : 'tiles', () => {
      const tiles = getDetailedZoneGrowthTiles();
      const from = chunk * ZONE_GROWTH_TILES_PER_STEP;
      const to = Math.min(tiles.length, from + ZONE_GROWTH_TILES_PER_STEP);
      for (let index = from; index < to; index++) growZoneTile(scene, tiles[index], ctx);
    });
  }
  return steps;
}

function growOrShrinkZones(scene) {
  for (const step of buildZoneGrowthSteps(scene)) {
    runZoneGrowthProfiledStep(scene, step.section.replace(/^growth\./, ''), step.action);
  }
}

// One zoned tile's growth roll for this pulse.
function growZoneTile(scene, { row: r, col: c, id }, ctx) {
  const zone = zoneMap[r]?.[c] ?? ZONE_NONE;
  if (zone === ZONE_NONE) return;
  if(typeof isWorldGameActive==='function'&&isWorldGameActive()&&!shouldRenderWorldTile(r,c))return;

  const hasBldg = scene.buildingSprites.has(id);
  const powered = !!powerMap[r][c];
  const hasRoad = hasAdjacentRoad(r, c);
  const demand  = zone === ZONE_RES ? city.demandR
                : zone === ZONE_COM ? city.demandC
                : typeof getIndustrialGrowthDemand === 'function' ? getIndustrialGrowthDemand(r, c, buildingData[id]) : city.demandI;

  // Power multiplies growth speed. A citywide shortage slows all powered
  // tiles; unpowered tiles remain mostly stagnant.
  const cityPower = city.powerRatio ?? 1;
  const powerMul   = powered
    ? Math.max(0.06, Math.min(1, 0.08 + cityPower * 0.92))
    : 0.03;
  const density    = zoneDensityMap[r][c] ?? DENSITY_LOW;
  const densityMul = DENSITY_GROW_MUL[density] ?? 1.0;
  const landScore = getZoneGrowthLandScore(r, c, zone, ctx.landValueMap);
  const growthLandMul = 0.72 + landScore * 0.85;
  const runMonthlyVisualCheck = shouldRunMonthlyZoneVisualCheck(r, c);
  const districtTier = zone === ZONE_RES && typeof getResidentialWealthDistrictTier === 'function'
    ? getResidentialWealthDistrictTier(r, c, ctx.residentialQualityContext?.wealthDistrictGrid) : 'commoner';
  const marketGrowthMul = zone === ZONE_COM && typeof getPublicMarketCommercialGrowthMultiplier === 'function'
    ? getPublicMarketCommercialGrowthMultiplier(r, c)
    : zone === ZONE_RES && typeof getPublicMarketResidentialGrowthMultiplier === 'function'
      ? getPublicMarketResidentialGrowthMultiplier(r, c, districtTier) : 1;

  // a 公屋／居屋 estate's land grows by its plan, block by block (housing-estates.js)
  const inHousingEstate = typeof isHousingEstateTile === 'function' && isHousingEstateTile(r, c);
  if (!hasBldg) {
    // Grow a new building - unless the block is held for an estate (scanForLargeResidentialLots)
    if (isEstateLotHeld(id) || inHousingEstate) return;
    if (hasRoad && demand > 0 && Math.random() < demand * GROW_CHANCE_BASE * powerMul * densityMul * growthLandMul * marketGrowthMul) {
      spawnZoneBuilding(scene, r, c, zone, 1, density, {
        landScore,
        freshGrowth: true,
        residentialQualityContext: ctx.residentialQualityContext,
        commercialQualityContext: ctx.commercialQualityContext,
      });
    }
  } else {
    const record = buildingData[id];
    if (!record || !['residential', 'commercial', 'industrial'].includes(record.type)) return;

    const footprintArea = (record.footprintCols ?? 1) * (record.footprintRows ?? 1);
    const footprintTier = Math.max(0, Math.sqrt(footprintArea) - 1);
    // Commercial upgrade gate is land-score-driven (not demand-gated) so that
    // buildings level up based on neighbourhood quality even when overall commercial
    // supply exceeds demand. Residential and industrial keep the original demand gate.
    const upgradeDemandGate = zone === ZONE_COM
      ? Math.max(-0.15, 0.10 - landScore * 0.25)
      : Math.max(0.3, 0.5 - landScore * 0.2);
    const upgradePremiumMul = 0.72 + landScore * 1.05 + footprintTier * 0.20;

    if (
      ctx.commercialMergeBudget > 0
      && zone === ZONE_COM
      && record.level >= 3
      && shouldScanCommercialMergeTile(r, c)
      && tryMergeCommercialCluster(scene, r, c, record, landScore, ctx.commercialQualityContext)
    ) {
      ctx.commercialMergeBudget--;
      return;
    }

    if (record.level < 3 && hasRoad && demand > upgradeDemandGate && Math.random() < UPGRADE_CHANCE * powerMul * densityMul * upgradePremiumMul * marketGrowthMul) {
      if (zone === ZONE_RES && !inHousingEstate && tryMergeResidentialCluster(scene, r, c, record, ctx.residentialQualityContext)) return;
      upgradeZoneBuilding(scene, r, c, zone, landScore, ctx.residentialQualityContext, ctx.commercialQualityContext);
    } else if (
      zone === ZONE_COM
      && runMonthlyVisualCheck
      && Math.random() < COMMERCIAL_LAND_REPICK_CHANCE_PER_MONTH
    ) {
      // 商業區地級: a building its land no longer takes re-picks by the land's odds
      repickCommercialBuildingForLand(scene, r, c, ctx.commercialQualityContext);
    } else if (
      record.level >= 3
      && zone === ZONE_RES
      && !inHousingEstate
      && runMonthlyVisualCheck
      && isBuildingHighScoreVisual(record)
      && Math.random() < PREMIUM_VISUAL_REBALANCE_CHANCE_PER_MONTH
    ) {
      // Mature skylines are periodically re-evaluated. This lets old saves
      // shed excess towers gradually when local H/UH density is saturated.
      tryRedecoratePremiumBuilding(
        scene,
        r,
        c,
        zone,
        ctx.residentialQualityContext,
        ctx.commercialQualityContext,
      );
    } else if (
      record.level >= 3
      && zone === ZONE_RES
      && !inHousingEstate
      && runMonthlyVisualCheck
      && isHighScoreModelEligible(landScore)
      && (city.unemploymentRate ?? 1) < 0.12
      && (city.demandC ?? 0) > 0.10
      && !isBuildingHighScoreVisual(record)
      && Math.random() < PREMIUM_VISUAL_UPGRADE_CHANCE_PER_MONTH
    ) {
      // Premium upgrades are checked monthly instead of every simulation
      // tick, preventing H/UH visuals from accumulating across the map.
      tryRedecoratePremiumBuilding(
        scene,
        r,
        c,
        zone,
        ctx.residentialQualityContext,
        ctx.commercialQualityContext,
      );
    } else if (
      zone === ZONE_IND
      && !isScienceParkIndustrialRecord(record)
      && city.scienceParkUnlocked
      && (record.footprintCols ?? 1) >= 2
    ) {
      // Per-tick science-park conversion — probability scales with higher
      // education level and science-development policy.
      const higherEdu = clamp(city.educationHigherIndex ?? 0, 0, 1);
      const policyBonus = (isPolicyActive('scienceDevelopment') ? 0.005 : 0)
        + (isPolicyActive('strongCountryManufacturing') ? 0.003 : 0);
      const tickChance = clamp(0.003 + 0.012 * higherEdu + policyBonus, 0, 0.025);
      if (Math.random() < tickChance) {
        tryConvertSingleIndustrialToSciencePark(scene, r, c, record);
      }
    }
  }
}

function spawnZoneBuilding(scene, r, c, zone, level, density = DENSITY_LOW, optionsOverride = {}) {
  let key;
  let options = {};
  let selectedModel = null;
  const landScore = clamp(optionsOverride.landScore ?? 0.5, 0, 1);
  const preferHighScore = !!(optionsOverride.preferHighScore);

  if (zone === ZONE_RES) {
    const residentialQualityContext = optionsOverride.residentialQualityContext
      ?? createResidentialQualityContext(optionsOverride.landValueMap ?? null);
    const anchorFactors = getResidentialSiteFactors(r, c, 1, residentialQualityContext);
    const { size: footprintSize, forceWealthTier } = chooseResidentialFootprint(
      scene, r, c, density, optionsOverride, anchorFactors,
    );
    if (!footprintSize) return false;
    const isHousingEstate = anchorFactors.housingType === 'public' || anchorFactors.housingType === 'hos';
    const setKey = getResidentialHouseSetForFootprint(footprintSize);
    const siteFactors = getResidentialSiteFactors(r, c, footprintSize, residentialQualityContext);
    // an estate's block takes its estate's design when that art is ready (housing-estates.js)
    const model = getForcedHouseModel(setKey, footprintSize, optionsOverride.forceModelFile)
      ?? getRandomHouseModel(setKey, siteFactors.quality, preferHighScore, density, siteFactors, forceWealthTier);

    if (model) {
      selectedModel = model;
      key     = model.key;
      options = { ...model.metadata };
    } else if (footprintSize > 1 && !isHousingEstate) {
      // Larger models not ready yet — fall back to 1×1.
      const fallback = getRandomHouseModel('house', siteFactors.quality, preferHighScore, density, siteFactors);
      if (fallback) {
        selectedModel = fallback;
        key     = fallback.key;
        options = { ...fallback.metadata };
      } else {
        return false;
      }
    } else {
      // Model loading is asynchronous; retry growth on a later tick.
      return false;
    }
  } else if (zone === ZONE_COM) {
    const commercialQualityContext = optionsOverride.commercialQualityContext
      ?? createCommercialQualityContext(optionsOverride.landValueMap ?? null);
    const anchorFactors = getCommercialSiteFactors(r, c, 1, commercialQualityContext);
    let footprintSize = chooseNonResidentialFootprint(
      scene,
      r,
      c,
      zone,
      density,
      anchorFactors.quality,
      optionsOverride,
      anchorFactors,
    );
    // H and UH land grow no 1x1 lot (no H or UH art is that small): a new lot there rolls its tier
    // by the land's odds first, then takes a lot size that tier has art for (UH: 3x3 or more), packed
    // tight; where no lot fits the tile waits for a neighbour's lot, or becomes a small park
    // (fillCommercialZoneGaps)
    let freshTier = null;
    const landGrade = getCommercialLandTier(anchorFactors, density);
    if (optionsOverride.freshGrowth && (landGrade === 'H' || landGrade === 'UH')) {
      const lot = chooseFreshCommercialLot(scene, r, c, Math.max(2, footprintSize), landGrade, landScore, density, commercialQualityContext);
      if (!lot) return false;
      r = lot.row;
      c = lot.col;
      footprintSize = lot.size;
      freshTier = lot.tier;
    }
    const siteFactors = getCommercialSiteFactors(r, c, footprintSize, commercialQualityContext);
    const model = getRandomCommercialBuildingModel(
      footprintSize,
      footprintSize,
      siteFactors.quality,
      preferHighScore,
      density,
      siteFactors,
      freshTier,
    );
    if (!model) return false;

    key     = model.key;
    options = { ...model.metadata };
  } else {
    const footprintSize = chooseNonResidentialFootprint(scene, r, c, zone, density, landScore, optionsOverride);
    if (!footprintSize) return false;
    const scienceOnly = !!optionsOverride.scienceOnly
      || (typeof getIndustrialZoneType === 'function' && getIndustrialZoneType(r, c) === 'science');
    const model = getRandomIndustrialBuildingModel(footprintSize, footprintSize, scienceOnly);
    if (model) {
      selectedModel = model;
      key = model.key;
      options = { ...model.metadata };
    } else {
      return false;
    }
  }

  const fp  = options.footprintCols ?? 1;
  const fpr = options.footprintRows ?? 1;
  if (!canPlaceBuildingFootprint(r, c, fp, fpr)) return false;

  placeSpriteBuilding(scene, r, c, key, options);

  // 2×2 (or larger) buildings house proportionally more residents;
  // high-density zones multiply population further.
  const basePop  = zone === ZONE_RES ? (POP_PER_LEVEL[level] || 0) : 0;
  const popMul   = DENSITY_POP_MUL[density] ?? 1.0;

  buildingData[getTileId(r, c)] = {
    type: zone === ZONE_RES ? 'residential' : zone === ZONE_COM ? 'commercial' : 'industrial',
    level,
    density,
    population: Math.round(basePop * fp * fpr * popMul),
    age: 0,
    spriteKey:    key,
    footprintCols: fp,
    footprintRows: fpr,
    originX: options.originX,
    originY: options.originY,
    scale:   options.scale,
    scaleX:  options.scaleX,
    scaleY:  options.scaleY,
    offsetX: options.offsetX,
    offsetY: options.offsetY,
    anchorMode: options.anchorMode,
    assetId: options.assetId ?? selectedModel?.assetId,
    sourceFileName: options.sourceFileName ?? selectedModel?.sourceFileName,
    wealthTier: zone === ZONE_RES
      ? (options.wealthTier ?? selectedModel?.wealthTier ?? 'L')
      : undefined,
    massingTier: zone === ZONE_RES
      ? (options.massingTier ?? selectedModel?.massingTier ?? 'MD')
      : undefined,
    commercialTier: zone === ZONE_COM
      ? (options.commercialTier ?? selectedModel?.commercialTier ?? 'L')
      : undefined,
    // 舊樓 (welfare.js): built this month, in good repair
    builtMonthIndex: zone === ZONE_RES && typeof getCityMonthIndex === 'function' ? getCityMonthIndex() : undefined,
    condition: zone === ZONE_RES ? 100 : undefined,
  };
  markPowerGridDirty();
  invalidateBuildingCountCache();
  return true;
}

// A house model by its art's file name (no extension), in the lot size's set, ready to draw - or null
function getForcedHouseModel(setKey, footprintSize, fileBase) {
  if (!fileBase) return null;
  const base = (model) => String(model.sourceFileName || model.fileName || '').split('/').pop().replace(/\.[^.]+$/, '');
  const model = (houseModelSets?.[setKey] ?? []).find((m) => !m.legacy && base(m) === fileBase
    && m.footprintCols === footprintSize && m.footprintRows === footprintSize
    && m.metadata && m.metadata.scale > 0.05 && isSelectableZoneModelTexture(m));
  return model ? rememberSelectedZoneModel(model) : null;
}

function getResidential2x2Chance(density) {
  return RES_2X2_SPAWN_CHANCE[density] ?? RES_2X2_SPAWN_CHANCE[DENSITY_LOW];
}

function getResidentialLargeSpawnChance(footprintSize, density) {
  return RES_LARGE_SPAWN_CHANCE[density]?.[footprintSize]
    ?? RES_LARGE_SPAWN_CHANCE[DENSITY_LOW]?.[footprintSize]
    ?? 0;
}

function getResidentialHouseSetForFootprint(footprintSize) {
  if (footprintSize === 9) return 'house9x9';
  if (footprintSize === 8) return 'house8x8';
  if (footprintSize === 5) return 'house5x5';
  if (footprintSize === 4) return 'house4x4';
  if (footprintSize === 3) return 'house3x3';
  if (footprintSize === 2) return 'house2x2';
  return 'house';
}

// Returns { size, forceWealthTier }. Footprint size and wealth tier are fully
// independent axes: size comes from RES_2X2_SPAWN_CHANCE/RES_LARGE_SPAWN_CHANCE
// by density (capped at 3x3 for low density - see those tables), wealth tier
// comes from the tile's wealth district (sim-wealth-districts.js). No density
// restriction applies to wealth tier here or anywhere downstream - a district
// can produce a UH mansion at any density. forceWealthTier only ever comes
// from an explicit caller override (e.g. scanForLowDensityEstateUpgrades
// pinning a redeveloped estate to UH), not from anything computed here.
function chooseResidentialFootprint(scene, r, c, density, optionsOverride = {}, siteFactors = null) {
  const housingType = siteFactors?.housingType ?? 'private';
  if (housingType === 'public' || housingType === 'hos') {
    return chooseHousingEstateFootprint(scene, r, c, housingType, density, optionsOverride);
  }
  const forcedSize = optionsOverride.forceFootprint ?? (optionsOverride.force2x2 ? 2 : null);
  if (forcedSize) {
    const fits = canPlaceResidentialFootprint(scene, r, c, forcedSize) && hasResidentialModelForFootprint(forcedSize);
    return {
      size: fits ? forcedSize : 1,
      forceWealthTier: fits ? (optionsOverride.forceWealthTier ?? null) : null,
    };
  }

  const candidates = RESIDENTIAL_LOT_SIZES_LARGEST_FIRST;
  for (const footprintSize of candidates) {
    const chance = footprintSize === 2
      ? getResidential2x2Chance(density)
      : getResidentialLargeSpawnChance(footprintSize, density);
    const largeLotBoost = getLargeLotSpawnBoost(siteFactors?.quality ?? 0.5, footprintSize);
    const adjustedChance = Math.min(0.95, chance * largeLotBoost);
    if (adjustedChance <= 0 || Math.random() >= adjustedChance) continue;
    if (!isEstateLotDistrictAllowed(footprintSize, siteFactors?.wealthDistrictTier)) continue;
    if (!hasResidentialModelForFootprint(footprintSize)) continue;
    if (canPlaceResidentialFootprint(scene, r, c, footprintSize)) {
      return { size: footprintSize, forceWealthTier: null };
    }
  }

  return { size: 1, forceWealthTier: null };
}

// 公屋區／居屋區 (housing-types.js): a block of the zone's own art in a lot size that art comes in -
// no 1x1 fallback, an estate is a whole block. A merge's or large-lot scan's forced size when it
// fits; else the larger sizes that fit get twice the usual large-lot odds, and the smallest that
// fits the rest. Size 0: nothing fits here yet.
function chooseHousingEstateFootprint(scene, r, c, housingType, density, optionsOverride = {}) {
  const fits = (size) => hasResidentialModelForFootprint(size, housingType) && canPlaceResidentialFootprint(scene, r, c, size);
  const forcedSize = optionsOverride.forceFootprint ?? (optionsOverride.force2x2 ? 2 : null);
  if (forcedSize && fits(forcedSize)) return { size: forcedSize, forceWealthTier: null };
  const sizes = RESIDENTIAL_LOT_SIZES_LARGEST_FIRST.filter(fits);
  for (const size of sizes.slice(0, -1)) {
    if (Math.random() < Math.min(0.9, 2 * getResidentialLargeSpawnChance(size, density))) return { size, forceWealthTier: null };
  }
  return { size: sizes.at(-1) ?? 0, forceWealthTier: null };
}

// Returns true when a block anchored at (r, c) is fully clear and zoned RES.
function canPlaceResidentialFootprint(scene, r, c, footprintSize) {
  return canPlaceZoneBuildingFootprint(scene, r, c, ZONE_RES, footprintSize, footprintSize);
}

function canPlace2x2Residential(scene, r, c) {
  return canPlaceResidentialFootprint(scene, r, c, 2);
}

// Multi-tile zone buildings need every footprint tile to match the same zone,
// be empty, buildable, and sit on the same height plane.
// ── 商業區卡位小公園 (Norton 2026-12-22: 如果有卡啦位起唔到屋，可以自己起啲小公園; H同UH都可以用呢套原則)
// H and UH land grow no 1x1 lot. A tile of it that no 2x2 lot could ever cover, as the land lies
// now, empty COMMERCIAL_GAP_PARK_MONTHS months, becomes a free small park - as 空格綠化 does for
// 公屋／居屋 land (housing-estates.js). Shops already standing are never cleared for one.
const COMMERCIAL_GAP_PARK_VARIANTS = Object.freeze(['garden_plaza', 'open_ground', 'playground']);

// Empty commercial tiles beside a size x size lot at (row, col) that a 2x2 could cover now and
// could not once the lot stands: on H/UH land each one waits for a park.
function countCommercialTilesStrandedBy(scene, row, col, size) {
  const coversLot = (r, c) => r < row + size && r + 1 >= row && c < col + size && c + 1 >= col;
  let stranded = 0;
  for (let r = row - 1; r <= row + size; r++) {
    for (let c = col - 1; c <= col + size; c++) {
      if (r >= row && r < row + size && c >= col && c < col + size) continue;
      if (!isInsideMap(r, c) || zoneMap[r][c] !== ZONE_COM || scene.buildingSprites.has(getTileId(r, c))) continue;
      let openBefore = false;
      let openAfter = false;
      for (let ar = r - 1; ar <= r && !openAfter; ar++) {
        for (let ac = c - 1; ac <= c && !openAfter; ac++) {
          if (!canPlaceZoneBuildingFootprint(scene, ar, ac, ZONE_COM, 2, 2)) continue;
          openBefore = true;
          if (!coversLot(ar, ac)) openAfter = true;
        }
      }
      if (openBefore && !openAfter) stranded++;
    }
  }
  return stranded;
}

// Sides of a size x size lot at (row, col) that already meet a road, another lot or the map edge
function countCommercialLotContacts(scene, row, col, size) {
  let contacts = 0;
  const blocked = (r, c) => !isInsideMap(r, c) || zoneMap[r][c] !== ZONE_COM || scene.buildingSprites.has(getTileId(r, c));
  for (let k = 0; k < size; k++) {
    if (blocked(row - 1, col + k)) contacts++;
    if (blocked(row + size, col + k)) contacts++;
    if (blocked(row + k, col - 1)) contacts++;
    if (blocked(row + k, col + size)) contacts++;
  }
  return contacts;
}

// The size x size lot over (row, col) that fits, has art, strands the fewest neighbours and sits
// tightest against what stands around it (this tile as its top-left corner on a tie)
function chooseCommercialLotAnchor(scene, row, col, size, landScore, density, context) {
  let best = null;
  for (let dr = 0; dr < size; dr++) {
    for (let dc = 0; dc < size; dc++) {
      const ar = row - dr;
      const ac = col - dc;
      if (!canPlaceZoneBuildingFootprint(scene, ar, ac, ZONE_COM, size, size)) continue;
      if (!hasCommercialBuildingModelForFootprint(size, landScore, density, getCommercialSiteFactors(ar, ac, size, context))) continue;
      const score = countCommercialTilesStrandedBy(scene, ar, ac, size) * 4 * size - countCommercialLotContacts(scene, ar, ac, size);
      if (!best || score < best.score) best = { row: ar, col: ac, size, score };
    }
  }
  return best;
}

// A new lot on H/UH land (Norton 2026-12-22: UH 地 H 40% UH 60%): the tier is rolled by the land's
// odds before the lot size, since most lots would otherwise be the 2x2s that have no UH art. The
// rolled tier takes the size growth drew where it has art there, else its nearest size with art;
// when no such lot fits, the land's other tier is tried.
function chooseFreshCommercialLot(scene, row, col, size, landGrade, landScore, density, context) {
  const odds = COMMERCIAL_LAND_TIER_ODDS[landGrade];
  const rolled = pickResidentialWealthTier(odds);
  const tiers = [rolled, ...COMMERCIAL_TIERS.filter((tier) => tier !== rolled && odds[tier] > 0)].filter(Boolean);
  for (const tier of tiers) {
    const sizes = [2, 3, 4, 5].filter((s) => getSelectableCommercialModels(s, s).some((model) => model.commercialTier === tier));
    if (sizes.length === 0) continue;
    const preferred = sizes.includes(size) ? size : (sizes.find((s) => s > size) ?? sizes[sizes.length - 1]);
    for (const candidate of [preferred, ...sizes.filter((s) => s < preferred).reverse()]) {
      const anchor = chooseCommercialLotAnchor(scene, row, col, candidate, landScore, density, context);
      if (anchor) return { ...anchor, tier };
    }
  }
  return null;
}

function isCommercialGapTile(scene, row, col) {
  for (let r = row - 1; r <= row; r++) {
    for (let c = col - 1; c <= col; c++) {
      if (canPlaceZoneBuildingFootprint(scene, r, c, ZONE_COM, 2, 2)) return false;
    }
  }
  return true;
}

function fillCommercialZoneGaps(scene, commercialQualityContext = null) {
  if (!city.commercialGapMonths || typeof city.commercialGapMonths !== 'object' || Array.isArray(city.commercialGapMonths)) {
    city.commercialGapMonths = {};
  }
  const months = city.commercialGapMonths;
  const seen = new Set();
  let context = commercialQualityContext;
  let filled = 0;
  getDetailedZoneGrowthTiles().forEach(({ row, col, id }) => {
    if (zoneMap[row]?.[col] !== ZONE_COM || scene.buildingSprites.has(id)) return;
    if (typeof canPlaceBuilding === 'function' && !canPlaceBuilding(row, col)) return;
    if (!isCommercialGapTile(scene, row, col)) return;
    context ??= createCommercialQualityContext();
    const density = zoneDensityMap[row]?.[col] ?? DENSITY_LOW;
    if (!['H', 'UH'].includes(getCommercialLandTier(getCommercialSiteFactors(row, col, 1, context), density))) return;
    seen.add(id);
    months[id] = (months[id] || 0) + 1;
    if (months[id] < COMMERCIAL_GAP_PARK_MONTHS) return;
    const variant = COMMERCIAL_GAP_PARK_VARIANTS[(row + col) % COMMERCIAL_GAP_PARK_VARIANTS.length];
    const park = typeof PARK_OPTIONS !== 'undefined' ? PARK_OPTIONS.find((entry) => entry.id === variant) : null;
    if (park && typeof placePark === 'function' && placePark(scene, row, col, park, { free: true, refresh: false })) filled += 1;
  });
  Object.keys(months).forEach((id) => { if (!seen.has(id)) delete months[id]; });
  if (filled && typeof refreshInfrastructureEffects === 'function') refreshInfrastructureEffects(scene);
  return filled;
}

function canPlace2x2ZoneBuilding(scene, r, c, zoneType) {
  return canPlaceZoneBuildingFootprint(scene, r, c, zoneType, 2, 2);
}

function chooseNonResidentialFootprint(
  scene,
  r,
  c,
  zone,
  density,
  landScore = 0.5,
  optionsOverride = {},
  siteFactors = null,
) {
  if (zone === ZONE_IND && (optionsOverride.scienceOnly
    || (typeof getIndustrialZoneType === 'function' && getIndustrialZoneType(r, c) === 'science'))) {
    return chooseScienceParkFootprint(scene, r, c, density, optionsOverride);
  }
  const forcedSize = optionsOverride.forceFootprint ?? null;
  if (forcedSize) {
    const forcedFactors = zone === ZONE_COM && optionsOverride.commercialQualityContext
      ? getCommercialSiteFactors(r, c, forcedSize, optionsOverride.commercialQualityContext)
      : siteFactors;
    return hasNonResidentialBuildingModelForFootprint(zone, forcedSize, landScore, density, forcedFactors)
      && canPlaceZoneBuildingFootprint(scene, r, c, zone, forcedSize, forcedSize)
      ? forcedSize
      : 1;
  }

  const candidates = zone === ZONE_COM ? [5, 4, 3, 2] : [3, 2];
  const commercialDemandBoost = zone === ZONE_COM
    ? getCommercialProsperityBoost() * clamp(0.95 + Math.max(0, city.demandC) * 0.35 + landScore * 0.15, 0.95, 1.45)
    : 1;
  for (const footprintSize of candidates) {
    const candidateFactors = zone === ZONE_COM && optionsOverride.commercialQualityContext
      ? getCommercialSiteFactors(r, c, footprintSize, optionsOverride.commercialQualityContext)
      : siteFactors;
    const chance = getNonResidentialLargeSpawnChance(zone, footprintSize, density);
    const largeLotBoost = getLargeLotSpawnBoost(landScore, footprintSize);
    const adjustedChance = Math.min(0.98, chance * largeLotBoost * commercialDemandBoost);
    if (adjustedChance <= 0 || Math.random() >= adjustedChance) continue;
    if (!hasNonResidentialBuildingModelForFootprint(
      zone,
      footprintSize,
      landScore,
      density,
      candidateFactors,
    )) continue;
    if (canPlaceZoneBuildingFootprint(scene, r, c, zone, footprintSize, footprintSize)) {
      return footprintSize;
    }
  }
  return 1;
}

// Dedicated parks never fall back to a 1x1 factory, including while textures load.
function chooseScienceParkFootprint(scene, r, c, density, optionsOverride = {}) {
  const fits = (size) => (Array.isArray(industrialBuildingModels) ? industrialBuildingModels : []).some((model) => (
    !model.legacy && isScienceParkModel(model) && model.metadata?.scale > 0.05
    && isSelectableZoneModelTexture(model) && model.footprintCols === size && model.footprintRows === size
  )) && canPlaceZoneBuildingFootprint(scene, r, c, ZONE_IND, size, size);
  if (optionsOverride.forceFootprint) return fits(optionsOverride.forceFootprint) ? optionsOverride.forceFootprint : 0;
  const sizes = [5, 3, 2].filter(fits);
  for (const size of sizes.slice(0, -1)) {
    const chance = size === 5 ? (density === DENSITY_HIGH ? 0.25 : 0.12) : 0.55;
    if (Math.random() < chance) return size;
  }
  return sizes.at(-1) ?? 0;
}

function getNonResidentialLargeSpawnChance(zone, footprintSize, density) {
  const table = zone === ZONE_COM ? COM_LARGE_SPAWN_CHANCE : IND_LARGE_SPAWN_CHANCE;
  return table?.[density]?.[footprintSize] ?? 0;
}

function getRandomNonResidentialModel(zone, footprintSize, landScore = 0.5, density = DENSITY_LOW, siteFactors = null) {
  if (zone === ZONE_COM) {
    return getRandomCommercialBuildingModel(footprintSize, footprintSize, landScore, false, density, siteFactors);
  }
  return getRandomIndustrialBuildingModel(footprintSize, footprintSize);
}

function canPlaceZoneBuildingFootprint(scene, r, c, zoneType, footprintCols, footprintRows) {
  if (!isInsideMap(r, c)) return false;
  const baseHeight = getTileHeight(r, c);
  // a lot never spans 私人, 公屋 and 居屋 land (housing-types.js)
  const housingType = zoneType === ZONE_RES && typeof getHousingZoneType === 'function' ? getHousingZoneType(r, c) : null;
  const industrialType = zoneType === ZONE_IND && typeof getIndustrialZoneType === 'function' ? getIndustrialZoneType(r, c) : null;
  // (one of an estate's planned blocks exactly: housing-estates.js)
  const estateSlot = typeof isHousingEstateHomeSlotAt === 'function' && isHousingEstateHomeSlotAt(r, c, footprintCols, footprintRows);
  for (let dr = 0; dr < footprintRows; dr++) {
    for (let dc = 0; dc < footprintCols; dc++) {
      const rr = r + dr, cc = c + dc;
      if (!isInsideMap(rr, cc))                        return false;
      if (zoneMap[rr][cc] !== zoneType)                return false;
      if (housingType !== null && getHousingZoneType(rr, cc) !== housingType) return false;
      if (industrialType !== null && getIndustrialZoneType(rr, cc) !== industrialType) return false;
      // an estate's land takes only its own planned blocks (housing-estates.js)
      if (!estateSlot && typeof isHousingEstateTile === 'function' && isHousingEstateTile(rr, cc)) return false;
      if (scene.buildingSprites.has(getTileId(rr, cc))) return false;
      if (!canPlaceBuilding(rr, cc)) return false;
      if (getTileHeight(rr, cc) !== baseHeight) return false;
    }
  }
  return true;
}

function tryMergeResidentialCluster(scene, r, c, record, residentialQualityContext = null) {
  const density = record.density ?? (zoneDensityMap[r]?.[c] ?? DENSITY_LOW);
  for (const footprintSize of getResidentialMergeFootprintSizes(density)) {
    const anchor = findMergeableResidentialAnchor(scene, r, c, footprintSize);
    if (!anchor) continue;

    const targetLevel = Math.min(3, (record.level ?? 1) + 1);
    const mergeDensity = getDominantResidentialDensity(anchor.row, anchor.col, footprintSize, footprintSize);

    anchor.buildings.forEach(({ row, col }) => removeBuilding(
      scene,
      row,
      col,
      { refreshInfrastructure: false },
    ));
    spawnZoneBuilding(scene, anchor.row, anchor.col, ZONE_RES, targetLevel, mergeDensity, {
      forceFootprint: footprintSize,
      residentialQualityContext,
    });
    return true;
  }

  return false;
}

function getResidentialMergeFootprintSizes(density) {
  if (density >= DENSITY_HIGH) return [4, 3, 2];
  if (density >= DENSITY_MED) return [3, 2];
  return [2];
}

function findMergeableResidentialAnchor(scene, r, c, footprintSize) {
  for (let row = r - footprintSize + 1; row <= r; row++) {
    for (let col = c - footprintSize + 1; col <= c; col++) {
      const buildings = getMergeableResidentialBuildingsAt(scene, row, col, footprintSize);
      if (buildings) return { row, col, buildings };
    }
  }
  return null;
}

function getMergeableResidentialBuildingsAt(scene, r, c, footprintSize) {
  if (!isInsideMap(r, c)) return null;
  const housingType = typeof getHousingZoneType === 'function' ? getHousingZoneType(r, c) : 'private';
  if (!hasResidentialModelForFootprint(footprintSize, housingType)) return null;

  const baseHeight = getTileHeight(r, c);
  const anchors = new Map();

  for (let dr = 0; dr < footprintSize; dr++) {
    for (let dc = 0; dc < footprintSize; dc++) {
      const rr = r + dr, cc = c + dc;
      if (!isInsideMap(rr, cc)) return null;
      if (zoneMap[rr][cc] !== ZONE_RES) return null;
      if (typeof getHousingZoneType === 'function' && getHousingZoneType(rr, cc) !== housingType) return null;
      if (typeof isHousingEstateTile === 'function' && isHousingEstateTile(rr, cc)) return null;
      if (!canPlaceBuilding(rr, cc)) return null;
      if (getTileHeight(rr, cc) !== baseHeight) return null;

      const id = getTileId(rr, cc);
      const sprite = scene.buildingSprites.get(id);
      const rec = sprite ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)] : null;
      if (!sprite || !rec) return null;
      if (rec.type !== 'residential') return null;
      if (!isBuildingInsideFootprint(sprite.mapRow, sprite.mapCol, rec, r, c, footprintSize, footprintSize)) return null;

      anchors.set(getTileId(sprite.mapRow, sprite.mapCol), { row: sprite.mapRow, col: sprite.mapCol });
    }
  }

  return anchors.size >= 2 ? [...anchors.values()] : null;
}

// 4x4 merges only where the 4x4 lot may take a UH tower (Norton 2026-12-22: UH地合併到 4x4).
function tryMergeCommercialCluster(scene, r, c, record, landScore = 0.5, commercialQualityContext = null) {
  for (const footprintSize of [4, 3, 2]) {
    const anchor = findMergeableCommercialAnchor(
      scene,
      r,
      c,
      footprintSize,
      landScore,
      commercialQualityContext,
    );
    if (!anchor) continue;

    const mergeDensity = getDominantResidentialDensity(anchor.row, anchor.col, footprintSize, footprintSize);
    anchor.buildings.forEach(({ row, col }) => removeBuilding(
      scene,
      row,
      col,
      { refreshInfrastructure: false },
    ));
    spawnZoneBuilding(scene, anchor.row, anchor.col, ZONE_COM, 3, mergeDensity, {
      landScore,
      preferHighScore: true,
      forceFootprint: footprintSize,
      commercialQualityContext,
    });
    return true;
  }

  return false;
}

function shouldScanCommercialMergeTile(row, col) {
  const shardCount = 8;
  return ((row * 37 + col * 17 + city.tick) % shardCount) === 0;
}

function findMergeableCommercialAnchor(
  scene,
  r,
  c,
  footprintSize,
  landScore = 0.5,
  commercialQualityContext = null,
) {
  for (let row = r - footprintSize + 1; row <= r; row++) {
    for (let col = c - footprintSize + 1; col <= c; col++) {
      const buildings = getMergeableCommercialBuildingsAt(
        scene,
        row,
        col,
        footprintSize,
        landScore,
        commercialQualityContext,
      );
      if (buildings) return { row, col, buildings };
    }
  }
  return null;
}

function getMergeableCommercialBuildingsAt(
  scene,
  r,
  c,
  footprintSize,
  landScore = 0.5,
  commercialQualityContext = null,
) {
  if (!isInsideMap(r, c)) return null;
  const density = getDominantResidentialDensity(r, c, footprintSize, footprintSize);
  const context = commercialQualityContext ?? createCommercialQualityContext();
  const factors = getCommercialSiteFactors(r, c, footprintSize, context);
  if (footprintSize >= 4 && getCommercialLandTier(factors, density) !== 'UH') return null;
  if (!hasCommercialBuildingModelForFootprint(footprintSize, landScore, density, factors)) return null;

  const baseHeight = getTileHeight(r, c);
  const anchors = new Map();
  const requireOneByOne = footprintSize === 2;

  for (let dr = 0; dr < footprintSize; dr++) {
    for (let dc = 0; dc < footprintSize; dc++) {
      const rr = r + dr, cc = c + dc;
      if (!isInsideMap(rr, cc)) return null;
      if (zoneMap[rr][cc] !== ZONE_COM) return null;
      if (!canPlaceBuilding(rr, cc)) return null;
      if (getTileHeight(rr, cc) !== baseHeight) return null;

      const id = getTileId(rr, cc);
      const sprite = scene.buildingSprites.get(id);
      const rec = sprite ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)] : null;
      if (!sprite || !rec) return null;
      if (rec.type !== 'commercial') return null;
      if (rec.commercialTier === 'UH') return null;  // a UH tower is a landmark: never merged away
      if ((rec.level ?? 1) < 3) return null;
      if (requireOneByOne && ((rec.footprintCols ?? 1) !== 1 || (rec.footprintRows ?? 1) !== 1)) return null;
      if (!isBuildingInsideFootprint(sprite.mapRow, sprite.mapCol, rec, r, c, footprintSize, footprintSize)) return null;

      anchors.set(getTileId(sprite.mapRow, sprite.mapCol), { row: sprite.mapRow, col: sprite.mapCol });
    }
  }

  return anchors.size >= 2 ? [...anchors.values()] : null;
}

function isSelectableZoneModelTexture(model) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && model?.metadata) return true;
  return typeof isZoneModelTextureLoaded !== 'function' || isZoneModelTextureLoaded(model.key);
}

function rememberSelectedZoneModel(model) {
  if (typeof markZoneModelTextureUsed === 'function') markZoneModelTextureUsed(model?.key);
  return model;
}

function hasCommercialBuildingModelForFootprint(
  footprintSize,
  landScore = 0.5,
  density = DENSITY_LOW,
  siteFactors = null,
) {
  const valid = getSelectableCommercialModels(footprintSize, footprintSize);
  if (valid.length === 0) return false;
  const factors = siteFactors ?? createFallbackCommercialFactors(landScore);
  const weights = getCommercialTierWeights(factors, density, valid);
  return Object.values(weights).some((weight) => weight > 0);
}

function hasResidentialModelForFootprint(footprintSize, housingType = 'private') {
  const setKey = getResidentialHouseSetForFootprint(footprintSize);
  return (houseModelSets?.[setKey] ?? []).some((model) => (
    !model.legacy
    && (model.housingType ?? 'private') === housingType
    && model.metadata
    && model.metadata.scale > 0.05
    && isSelectableZoneModelTexture(model)
    && model.footprintCols === footprintSize
    && model.footprintRows === footprintSize
  ));
}

function hasNonResidentialBuildingModelForFootprint(
  zone,
  footprintSize,
  landScore = 0.5,
  density = DENSITY_LOW,
  siteFactors = null,
) {
  if (zone === ZONE_COM) {
    return hasCommercialBuildingModelForFootprint(footprintSize, landScore, density, siteFactors);
  }
  const all = Array.isArray(industrialBuildingModels) ? industrialBuildingModels : [];
  return all.some((m) => (
    m.metadata
    && m.metadata.scale > 0.05
    && isSelectableZoneModelTexture(m)
    && m.footprintCols === footprintSize
    && m.footprintRows === footprintSize
  ));
}

function isBuildingInsideFootprint(row, col, record, targetRow, targetCol, footprintCols, footprintRows) {
  const cols = record.footprintCols ?? 1;
  const rows = record.footprintRows ?? 1;
  return row >= targetRow
    && col >= targetCol
    && row + rows <= targetRow + footprintRows
    && col + cols <= targetCol + footprintCols;
}

function getDominantResidentialDensity(r, c, footprintCols = 2, footprintRows = 2) {
  const counts = new Map();
  for (let dr = 0; dr < footprintRows; dr++) {
    for (let dc = 0; dc < footprintCols; dc++) {
      const density = zoneDensityMap[r + dr]?.[c + dc] ?? DENSITY_LOW;
      counts.set(density, (counts.get(density) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? DENSITY_LOW;
}

function upgradeZoneBuilding(
  scene,
  r,
  c,
  zone,
  landScore = 0.5,
  residentialQualityContext = null,
  commercialQualityContext = null,
) {
  const id      = getTileId(r, c);
  const record  = buildingData[id];
  if (!record || record.level >= 3) return;
  if ((zone === ZONE_IND && isScienceParkIndustrialRecord(record)) || isCommercialUhRecord(record)) {
    record.level++;
    markPowerGridDirty();
    invalidateBuildingCountCache();
    return;
  }
  const density = record.density ?? (zoneDensityMap[r][c] ?? DENSITY_LOW);

  // In an economically healthy city with good land, commercial upgrades favour
  // highScore art. Residential upgrades use the full wealth-quality calculation.
  const preferHighScore = (
    landScore >= 0.65
    && (city.unemploymentRate ?? 1) < 0.12
    && (city.demandC ?? 0) > 0.10
    && (city.happiness ?? 0) >= 0.60
  );

  removeBuilding(scene, r, c, { refreshInfrastructure: false });
  spawnZoneBuilding(scene, r, c, zone, record.level + 1, density, {
    landScore,
    preferHighScore,
    residentialQualityContext,
    commercialQualityContext,
    ...getHousingEstateLotOverride(zone, r, c, record),
  });
}

// 公屋／居屋 estates keep their lot when they level up or down (housing-types.js)
// - and an estate's block keeps its estate's design (同邨同款, housing-estates.js)
function getHousingEstateLotOverride(zone, r, c, record) {
  if (zone !== ZONE_RES || typeof getHousingZoneType !== 'function' || getHousingZoneType(r, c) === 'private') return {};
  const override = { forceFootprint: Math.max(record?.footprintCols ?? 1, record?.footprintRows ?? 1) };
  const hit = typeof getHousingEstateAt === 'function' ? getHousingEstateAt(r, c) : null;
  if (hit && hit.slot.row === r && hit.slot.col === c && typeof housingEstateModelFor === 'function') {
    override.forceModelFile = housingEstateModelFor(hit.estate, hit.slot);
  }
  return override;
}

function shrinkOrRemoveZoneBuilding(scene, r, c) {
  const id     = getTileId(r, c);
  const record = buildingData[id];
  if (!record) return false;

  if (record.level > 1) {
    if ((record.type === 'industrial' && isScienceParkIndustrialRecord(record)) || isCommercialUhRecord(record)) {
      record.level--;
      markPowerGridDirty();
      invalidateBuildingCountCache();
      return true;
    }
    const zone    = zoneMap[r][c];
    const density = record.density ?? (zoneDensityMap[r][c] ?? DENSITY_LOW);
    if (!removeBuilding(scene, r, c, { refreshInfrastructure: false })) return false;
    spawnZoneBuilding(scene, r, c, zone, record.level - 1, density, getHousingEstateLotOverride(zone, r, c, record));
  } else {
    if (!removeBuilding(scene, r, c, { refreshInfrastructure: false })) return false;
  }
  return true;
}

// ── Tree growth and natural spread ───────────────────────────────────────────

let treeSimulationTilesCache = null;

function invalidateTreeSimulationTiles() {
  treeSimulationTilesCache = null;
}

// treeMap is itself a sparse Map now (tileId -> tree), so it's already the list of tiles that
// have a tree - no need for the sprite-count-bounded fast path vs. full-grid-scan fallback this
// used when treeMap was dense.
function getTreeSimulationTiles() {
  if (treeSimulationTilesCache) return treeSimulationTilesCache;
  const tiles = [];
  treeMap.forEach((tree, id) => {
    const separator = id.indexOf(':');
    tiles.push([Number(id.slice(0, separator)), Number(id.slice(separator + 1))]);
  });
  // The former full-map scan was row-major. Preserve that order so the random
  // number sequence (and therefore tree growth/death outcomes) stays identical.
  tiles.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  treeSimulationTilesCache = tiles;
  return treeSimulationTilesCache;
}

function updateTrees(scene) {
  if (!scene) return;

  const newTrees = [];

  for (const [r, c] of getTreeSimulationTiles()) {
    if(typeof isWorldGameActive==='function'&&isWorldGameActive()&&!shouldRenderWorldTile(r,c))continue;
    const id = getTileId(r, c);
    const tree = treeMap.get(id);
    if (!tree) continue;

    // Land repurposed under the tree: gone. A wild tree also gives way to zoning and keeps
    // its canopy off the roads; one the player planted stays on its lot until it develops.
    if (!isTreeTerrainEligible(r, c) || scene.buildingSprites.has(id)
        || mapData[r]?.[c] === ROAD || roadUnderlayMap.get(id) != null || bridgeMap.get(id)
        || (!tree.planted && (zoneMap[r]?.[c] !== ZONE_NONE || isAdjacentToRoad(r, c)))) {
      removeTree(scene, r, c);
      continue;
    }

    if (tree.age < TREE_MATURE_AGE && Math.random() < TREE_GROW_CHANCE_PER_TICK) {
      tree.age++;
      refreshTreeSprite(scene, r, c);
    }

    if (tree.age < TREE_MATURE_AGE) continue;

    // Natural senescence: mature trees have a small chance to die each tick.
    // This balances spread and prevents unlimited map saturation.
    if (Math.random() < TREE_DEATH_CHANCE_PER_TICK) {
      removeTree(scene, r, c);
      continue;
    }

    // Density cap: a tree surrounded by 3+ tree neighbours is in a dense
    // interior — it stops spreading outward so forests reach natural equilibrium.
    const treeNeighbours = getCardinalNeighbors(r, c)
      .filter(([nr, nc]) => treeMap.get(getTileId(nr, nc))).length;
    if (treeNeighbours >= TREE_SPREAD_NEIGHBOR_CAP) continue;

    const spreadChance = mapData[r][c] === HILL ? TREE_SPREAD_CHANCE_HILL : TREE_SPREAD_CHANCE_GROUND;
    if (Math.random() >= spreadChance) continue;

    const candidates = getCardinalNeighbors(r, c)
      .filter(([nr, nc]) => canTreeGrowAt(scene, nr, nc));
    if (candidates.length === 0) continue;

    const [nr, nc] = candidates[Math.floor(Math.random() * candidates.length)];
    newTrees.push({
      row: nr,
      col: nc,
      species: tree.species,
    });
  }

  newTrees.forEach(({ row, col, species }) => {
    if (treeMap.get(getTileId(row, col)) || !canTreeGrowAt(scene, row, col)) return;
    placeTree(scene, row, col, { species, age: 0, spend: false });
  });
}

// ── Debris self-healing sweep ─────────────────────────────────────────────
// Debris has no growth/spread/aging of its own (unlike trees), but it needs
// the same "land got repurposed out from under it" cleanup: a build, a road,
// a rezone, or any other mutation that makes the tile no longer eligible bare
// land should make the debris vanish on its own, without every single mutation
// call site having to remember to call removeDebris. Mirrors
// treeSimulationTilesCache/getTreeSimulationTiles/updateTrees above exactly,
// just against debrisMap/scene.debrisSprites and canDebrisOccupyAt as the
// single source of truth for "is this tile still valid bare land".
let debrisSimulationTilesCache = null;

function invalidateDebrisSimulationTiles() {
  debrisSimulationTilesCache = null;
}

// debrisMap is itself a sparse Map now (tileId -> debris), so it's already the list of tiles
// that have debris - no need for the sprite-count-bounded fast path vs. full-grid-scan fallback
// this used when debrisMap was dense.
function getDebrisSimulationTiles() {
  if (debrisSimulationTilesCache) return debrisSimulationTilesCache;
  const tiles = [];
  debrisMap.forEach((debris, id) => {
    const separator = id.indexOf(':');
    tiles.push([Number(id.slice(0, separator)), Number(id.slice(separator + 1))]);
  });
  tiles.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  debrisSimulationTilesCache = tiles;
  return debrisSimulationTilesCache;
}

function updateDebris(scene) {
  if (!scene) return;
  for (const [r, c] of getDebrisSimulationTiles()) {
    if(typeof isWorldGameActive==='function'&&isWorldGameActive()&&!shouldRenderWorldTile(r,c))continue;
    if (!debrisMap.get(`${r}:${c}`)) continue;
    if (!canDebrisOccupyAt(scene, r, c)) removeDebris(scene, r, c);
  }
}

function isHighScoreModelEligible(landScore) {
  return landScore >= 0.70 && (city.happiness ?? 0.5) >= 0.65;
}

function isHighScoreModel(m) {
  return /highScore/i.test(m.fileName || m.sourceFileName || '');
}

function getResidentialEconomyScore() {
  const employment = 1 - clamp(city.unemploymentRate ?? 0.25, 0, 1);
  const business = clamp(((city.demandC ?? 0) + 1) / 2, 0, 1);
  const credit = { A: 1, B: 0.78, C: 0.52, D: 0.25 }[city.creditRating] ?? 0.52;
  const income = Math.max(0, Number(city.monthlyIncome ?? 0));
  const expenses = Math.max(0, Number(city.monthlyExpenses ?? 0));
  const fiscalRatio = (income - expenses) / Math.max(1000, income + expenses);
  const fiscal = clamp(0.5 + fiscalRatio * 1.5, 0, 1);
  return clamp(employment * 0.40 + business * 0.25 + credit * 0.20 + fiscal * 0.15, 0, 1);
}

function createResidentialQualityContext(landValueMap = null) {
  const resolvedLandValueMap = Array.isArray(landValueMap)
    ? landValueMap
    : (typeof computeLandValueMap === 'function' ? computeLandValueMap() : null);
  return {
    landValueMap: resolvedLandValueMap,
    // Cheap single pass over buildingData - computed once per land-value
    // refresh (same monthly cadence land value itself refreshes on), so
    // districts naturally upgrade/downgrade as the neighbourhood develops.
    wealthDistrictGrid: typeof computeWealthDistrictGridMap === 'function'
      ? computeWealthDistrictGridMap(resolvedLandValueMap)
      : null,
    pollutionSources: typeof getHealthPollutionSources === 'function'
      ? getHealthPollutionSources()
      : null,
    economy: getResidentialEconomyScore(),
    stockExchanges: getCommercialCatalystLocations('stock_exchange'),
    majorTransport: [
      ...getCommercialCatalystLocations('airport'),
      ...getCommercialCatalystLocations('container_port'),
    ],
    skylineRecords: createSkylineRecordIndex('residential'),
    tileFactors: new Map(),
  };
}

function getRoadIntensity(row, col, radius = 3) {
  const terrain = typeof mapData !== 'undefined' ? mapData : [];
  const underlay = typeof roadUnderlayMap !== 'undefined' ? roadUnderlayMap : new Map();
  const bridges = typeof bridgeMap !== 'undefined' ? bridgeMap : new Map();
  const roadTile = typeof ROAD !== 'undefined' ? ROAD : 2;
  let roadTiles = 0;
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      if (Math.abs(dr) + Math.abs(dc) > radius) continue;
      const rr = Math.round(row + dr);
      const cc = Math.round(col + dc);
      const id = `${rr}:${cc}`;
      if (terrain[rr]?.[cc] === roadTile || underlay.get(id) != null || bridges.get(id) != null) {
        roadTiles++;
      }
    }
  }
  return clamp(roadTiles / 12, 0, 1);
}

function getLocalCatalystProximity(row, col, locations, radius) {
  if (!Array.isArray(locations) || locations.length === 0) return 0;
  const closestDistance = locations.reduce((closest, location) => (
    Math.min(closest, Math.abs(row - location.row) + Math.abs(col - location.col))
  ), Infinity);
  return clamp(1 - closestDistance / Math.max(1, radius), 0, 1);
}

function getBuildingRecordTier(record) {
  if (record?.type === 'residential') return record.wealthTier ?? null;
  if (record?.type === 'commercial') return record.commercialTier ?? null;
  return null;
}

function createSkylineRecordIndex(buildingType) {
  if (typeof buildingData === 'undefined' || !buildingData) return [];
  return Object.entries(buildingData).flatMap(([id, record]) => {
    if (record?.type !== buildingType) return [];
    const [buildingRow, buildingCol] = id.split(':').map(Number);
    if (!Number.isFinite(buildingRow) || !Number.isFinite(buildingCol)) return [];
    return [{
      row: buildingRow + ((record.footprintRows ?? 1) - 1) / 2,
      col: buildingCol + ((record.footprintCols ?? 1) - 1) / 2,
      tier: getBuildingRecordTier(record),
      spriteKey: record.spriteKey,
    }];
  });
}

function getNearbySkylineStats(
  row,
  col,
  buildingType,
  radius = SKYLINE_NEIGHBORHOOD_RADIUS,
  indexedRecords = null,
) {
  const stats = { total: 0, highRiseCount: 0, highRiseRatio: 0, modelCounts: {} };
  const records = Array.isArray(indexedRecords)
    ? indexedRecords
    : createSkylineRecordIndex(buildingType);

  records.forEach((record) => {
    if (record.row === row && record.col === col) return;
    if (Math.abs(row - record.row) + Math.abs(col - record.col) > radius) return;

    stats.total++;
    if (record.tier === 'H' || record.tier === 'UH') stats.highRiseCount++;
    if (record.spriteKey) {
      stats.modelCounts[record.spriteKey] = (stats.modelCounts[record.spriteKey] ?? 0) + 1;
    }
  });
  stats.highRiseRatio = stats.highRiseCount / Math.max(4, stats.total);
  return stats;
}

function getUrbanCoreFactor(row, col, landValue, stockExchanges = [], majorTransport = []) {
  const roadIntensity = getRoadIntensity(row, col);
  const stockExchangeProximity = getLocalCatalystProximity(row, col, stockExchanges, 18);
  const transportProximity = getLocalCatalystProximity(row, col, majorTransport, 24);
  return clamp(
    clamp(landValue, 0, 1) * 0.45
    + roadIntensity * 0.25
    + stockExchangeProximity * 0.18
    + transportProximity * 0.12,
    0,
    1,
  );
}

function getResidentialTileFactors(row, col, context) {
  const cacheKey = `${row}:${col}`;
  const cached = context.tileFactors.get(cacheKey);
  if (cached) return cached;

  const landValue = Array.isArray(context.landValueMap)
    ? clamp(context.landValueMap[row]?.[col] ?? 0, 0, 1)
    : getZoneGrowthLandScore(row, col, ZONE_RES, null);
  const scenic = typeof getScenicValue === 'function' ? clamp(getScenicValue(row, col), 0, 1) : 0;
  const pollution = typeof getLocalHealthPollutionPressure === 'function'
    ? clamp(getLocalHealthPollutionPressure(row, col, context.pollutionSources), 0, 1)
    : clamp((city.pollution ?? 0) / 160, 0, 1);
  const canopy = typeof getTreeInfluenceValue === 'function'
    ? clamp(getTreeInfluenceValue(row, col), 0, 1)
    : 0;
  const park = clamp(Math.min(serviceMap.get(getTileId(row, col))?.park ?? 0, 2) / 2, 0, 1);
  const environment = clamp((1 - pollution) * 0.55 + canopy * 0.25 + park * 0.20, 0, 1);
  const health = typeof getLocalHealthScore === 'function'
    ? clamp(getLocalHealthScore(row, col, context.pollutionSources), 0, 1)
    : clamp(city.healthIndex ?? 0.5, 0, 1);
  const factors = { landValue, scenic, pollution, environment, health };
  context.tileFactors.set(cacheKey, factors);
  return factors;
}

function getResidentialSiteFactors(row, col, footprintSize = 1, context = createResidentialQualityContext()) {
  const totals = { landValue: 0, scenic: 0, pollution: 0, environment: 0, health: 0 };
  let count = 0;
  for (let dr = 0; dr < footprintSize; dr++) {
    for (let dc = 0; dc < footprintSize; dc++) {
      const rr = row + dr;
      const cc = col + dc;
      if (!isInsideMap(rr, cc)) continue;
      const tile = getResidentialTileFactors(rr, cc, context);
      Object.keys(totals).forEach((key) => { totals[key] += tile[key]; });
      count++;
    }
  }
  const divisor = Math.max(1, count);
  Object.keys(totals).forEach((key) => { totals[key] /= divisor; });
  const economy = clamp(context.economy, 0, 1);
  const centerRow = row + (footprintSize - 1) / 2;
  const centerCol = col + (footprintSize - 1) / 2;
  const urbanCore = getUrbanCoreFactor(
    centerRow,
    centerCol,
    totals.landValue,
    context.stockExchanges,
    context.majorTransport,
  );
  const skylineStats = getNearbySkylineStats(
    centerRow,
    centerCol,
    'residential',
    SKYLINE_NEIGHBORHOOD_RADIUS,
    context.skylineRecords,
  );
  const wealthDistrictTier = typeof getResidentialWealthDistrictTier === 'function'
    ? getResidentialWealthDistrictTier(row, col, context.wealthDistrictGrid)
    : 'commoner';
  const marketEffect = typeof getPublicMarketResidentialEffect === 'function'
    ? getPublicMarketResidentialEffect(row, col, footprintSize, footprintSize,
      getPublicMarketResidentialTier(row, col, wealthDistrictTier))
    : { qualityBonus: 0, landValueCorrection: 0, ultraRichWeight: 1 };
  totals.landValue = clamp(totals.landValue + marketEffect.landValueCorrection, 0, 1);
  const quality = clamp(
    totals.landValue * 0.30
    + totals.scenic * 0.15
    + totals.environment * 0.20
    + economy * 0.20
    + totals.health * 0.15
    + marketEffect.qualityBonus,
    0,
    1,
  );
  return {
    ...totals, economy, quality, urbanCore, skylineStats, wealthDistrictTier,
    marketQualityBonus: marketEffect.qualityBonus, marketUltraRichWeight: marketEffect.ultraRichWeight,
    row: centerRow, col: centerCol,
    // 公屋區／居屋區 (housing-types.js), from the lot's anchor tile
    housingType: typeof getHousingZoneType === 'function' ? getHousingZoneType(row, col) : 'private',
  };
}

function getCommercialEconomyScore() {
  const demand = clamp(((city.demandC ?? 0) + 1) / 2, 0, 1);
  const employment = 1 - clamp(city.unemploymentRate ?? 0.25, 0, 1);
  const credit = { A: 1, B: 0.78, C: 0.52, D: 0.25 }[city.creditRating] ?? 0.52;
  const income = Math.max(0, Number(city.monthlyIncome ?? 0));
  const expenses = Math.max(0, Number(city.monthlyExpenses ?? 0));
  const fiscalRatio = (income - expenses) / Math.max(1000, income + expenses);
  const fiscal = clamp(0.5 + fiscalRatio * 1.5, 0, 1);
  const higherEducation = clamp(city.educationHigherIndex ?? 0.5, 0, 1);
  return clamp(
    demand * 0.30
    + employment * 0.20
    + credit * 0.20
    + fiscal * 0.20
    + higherEducation * 0.10,
    0,
    1,
  );
}

function getCommercialCatalystLocations(buildingType) {
  // the planned airport draws trade as the old airport did (airport-estate.js)
  if (buildingType === 'airport' && typeof getAirportEstateCatalystLocations === 'function') {
    const estate = getAirportEstateCatalystLocations();
    if (estate.length) return [...getCommercialCatalystLocationsOf(buildingType), ...estate];
  }
  return getCommercialCatalystLocationsOf(buildingType);
}

function getCommercialCatalystLocationsOf(buildingType) {
  if (typeof getBuildingFacilityEntries === 'function') {
    return getBuildingFacilityEntries(buildingType).map((entry) => ({
      row: entry.centerRow,
      col: entry.centerCol,
    }));
  }
  if (typeof buildingData === 'undefined' || !buildingData) return [];
  return Object.entries(buildingData).flatMap(([id, record]) => {
    if (record?.type !== buildingType) return [];
    const [row, col] = id.split(':').map(Number);
    if (!Number.isFinite(row) || !Number.isFinite(col)) return [];
    return [{
      row: row + ((record.footprintRows ?? 1) - 1) / 2,
      col: col + ((record.footprintCols ?? 1) - 1) / 2,
    }];
  });
}

function createCommercialQualityContext(landValueMap = null) {
  return {
    landValueMap: Array.isArray(landValueMap)
      ? landValueMap
      : (typeof computeLandValueMap === 'function' ? computeLandValueMap() : null),
    pollutionSources: typeof getHealthPollutionSources === 'function'
      ? getHealthPollutionSources()
      : null,
    economy: getCommercialEconomyScore(),
    stockExchanges: getCommercialCatalystLocations('stock_exchange'),
    airports: getCommercialCatalystLocations('airport'),
    harbors: getCommercialCatalystLocations('container_port'),
    viewLandmarks: getCityViewLandmarkLocations(),
    viewFlagshipParks: getCityViewFlagshipParkLocations(),
    skylineRecords: createSkylineRecordIndex('commercial'),
    tileFactors: new Map(),
  };
}

// 景觀 the city builds (CITY_VIEW_* in constants.js): the landmarks in sight (each with its type,
// CITY_VIEW_LANDMARKS), and the parts of 維多利亞公園.
function getCityViewLandmarkLocations() {
  if (typeof CITY_VIEW_LANDMARKS === 'undefined') return [];
  return Object.keys(CITY_VIEW_LANDMARKS).flatMap((type) => (
    getCommercialCatalystLocationsOf(type).map((location) => ({ ...location, type }))
  ));
}

function getCityViewFlagshipParkLocations() {
  return getCommercialCatalystLocationsOf('park_flagship');
}

// What the city builds in sight of a tile, on top of its natural view: its park (by kind, and
// 維多利亞公園 by its parts within reach), the tree canopy and the landmarks - capped at
// CITY_VIEW_BUILT_MAX (Norton 2026-12-21).
function getBuiltCityViewValue(row, col, canopy = 0, landmarks = [], flagshipParks = null) {
  if (typeof CITY_VIEW_PARK === 'undefined') return 0;
  const parkLevel = typeof serviceMap !== 'undefined' && serviceMap
    ? Math.min(3, Math.max(0, Math.floor(serviceMap.get(getTileId(row, col))?.park ?? 0)))
    : 0;
  let park = CITY_VIEW_PARK[parkLevel] ?? 0;
  if (Array.isArray(flagshipParks) && flagshipParks.length) {
    const parts = flagshipParks.filter((location) => (
      Math.abs(row - location.row) + Math.abs(col - location.col) <= FLAGSHIP_PARK_RADIUS
    )).length;
    if (parts > 0) {
      park = Math.max(park, CITY_VIEW_PARK[3]
        + (Math.min(parts, CITY_VIEW_FLAGSHIP_PARTS_MAX) - 1) * CITY_VIEW_FLAGSHIP_EXTRA_PART);
    }
  }
  const sights = [];
  (landmarks ?? []).forEach((location) => {
    const spec = CITY_VIEW_LANDMARKS[location.type];
    if (!spec) return;
    const distance = Math.abs(row - location.row) + Math.abs(col - location.col);
    if (distance > spec.radius) return;
    sights.push(spec.view * (1 - distance / (spec.radius + 1)));
  });
  sights.sort((x, y) => y - x);
  const landmark = CITY_VIEW_LANDMARK_STACK.reduce((sum, share, index) => sum + (sights[index] ?? 0) * share, 0);
  return clamp(park + clamp(canopy, 0, 1) * CITY_VIEW_CANOPY + landmark, 0, CITY_VIEW_BUILT_MAX);
}

function getCommercialTileFactors(row, col, context) {
  const cacheKey = `${row}:${col}`;
  const cached = context.tileFactors.get(cacheKey);
  if (cached) return cached;

  const landValue = Array.isArray(context.landValueMap)
    ? clamp(context.landValueMap[row]?.[col] ?? 0, 0, 1)
    : getZoneGrowthLandScore(row, col, ZONE_COM, null);
  const pollution = typeof getLocalHealthPollutionPressure === 'function'
    ? clamp(getLocalHealthPollutionPressure(row, col, context.pollutionSources), 0, 1)
    : clamp((city.pollution ?? 0) / 160, 0, 1);
  const canopy = typeof getTreeInfluenceValue === 'function'
    ? clamp(getTreeInfluenceValue(row, col), 0, 1)
    : 0;
  // the sea and the hills in sight, and what the city builds there (getBuiltCityViewValue)
  const naturalScenic = typeof getScenicValue === 'function' ? clamp(getScenicValue(row, col), 0, 1) : 0;
  const scenic = clamp(naturalScenic + getBuiltCityViewValue(row, col, canopy, context.viewLandmarks, context.viewFlagshipParks), 0, 1);
  const park = clamp(Math.min(serviceMap.get(getTileId(row, col))?.park ?? 0, 2) / 2, 0, 1);
  const environment = clamp((1 - pollution) * 0.60 + canopy * 0.20 + park * 0.20, 0, 1);
  const factors = { landValue, scenic, pollution, environment };
  context.tileFactors.set(cacheKey, factors);
  return factors;
}

function getCommercialCatalystFactor(row, col, locations, radius) {
  if (!Array.isArray(locations) || locations.length === 0) return 0;
  const closestDistance = locations.reduce((closest, location) => (
    Math.min(closest, Math.abs(row - location.row) + Math.abs(col - location.col))
  ), Infinity);
  const proximity = clamp(1 - closestDistance / Math.max(1, radius), 0, 1);
  // Having the infrastructure is a citywide signal; proximity supplies the
  // remaining premium for CBD and airport-business-district locations.
  return 0.60 + proximity * 0.40;
}

function getCommercialSiteFactors(row, col, footprintSize = 1, context = createCommercialQualityContext()) {
  const totals = { landValue: 0, scenic: 0, pollution: 0, environment: 0 };
  let count = 0;
  for (let dr = 0; dr < footprintSize; dr++) {
    for (let dc = 0; dc < footprintSize; dc++) {
      const rr = row + dr;
      const cc = col + dc;
      if (!isInsideMap(rr, cc)) continue;
      const tile = getCommercialTileFactors(rr, cc, context);
      Object.keys(totals).forEach((key) => { totals[key] += tile[key]; });
      count++;
    }
  }
  const divisor = Math.max(1, count);
  Object.keys(totals).forEach((key) => { totals[key] /= divisor; });
  const centerRow = row + (footprintSize - 1) / 2;
  const centerCol = col + (footprintSize - 1) / 2;
  const economy = clamp(context.economy, 0, 1);
  const stockExchange = getCommercialCatalystFactor(
    centerRow,
    centerCol,
    context.stockExchanges,
    COMMERCIAL_CATALYST_RADIUS.stockExchange,
  );
  const airport = getCommercialCatalystFactor(
    centerRow,
    centerCol,
    context.airports,
    COMMERCIAL_CATALYST_RADIUS.airport,
  );
  const urbanCore = getUrbanCoreFactor(
    centerRow,
    centerCol,
    totals.landValue,
    context.stockExchanges,
    [...(context.airports ?? []), ...(context.harbors ?? [])],
  );
  const skylineStats = getNearbySkylineStats(
    centerRow,
    centerCol,
    'commercial',
    SKYLINE_NEIGHBORHOOD_RADIUS,
    context.skylineRecords,
  );
  const quality = clamp(
    totals.landValue * 0.25
    + totals.scenic * 0.10
    + totals.environment * 0.10
    + economy * 0.25
    + stockExchange * 0.15
    + airport * 0.15,
    0,
    1,
  );
  return {
    ...totals,
    economy,
    stockExchange,
    airport,
    quality,
    urbanCore,
    skylineStats,
    row: centerRow,
    col: centerCol,
  };
}

function createFallbackCommercialFactors(landScore = 0.5) {
  const normalizedLand = clamp(landScore, 0, 1);
  return {
    quality: normalizedLand,
    landValue: normalizedLand,
    scenic: 0,
    pollution: 1,
    environment: 0,
    economy: getCommercialEconomyScore(),
    stockExchange: 0,
    airport: 0,
    urbanCore: 0.35,
    skylineStats: { total: 0, highRiseCount: 0, highRiseRatio: 0, modelCounts: {} },
  };
}

function isHighCommercialTierEligible(factors) {
  return meetsResidentialMinimums(factors, COMMERCIAL_H_MINIMUMS);
}

// A UH tower is a landmark: it levels up and down in place, keeping its lot and its art, as a
// science park does (a commercial level change otherwise rebuilds the lot from scratch).
function isCommercialUhRecord(record) {
  return record?.type === 'commercial' && record.commercialTier === 'UH';
}

// The UH checklist itself: 商業(甲類) (high density) and every COMMERCIAL_UH_MINIMUMS line.
function passesCommercialUhChecklist(factors, density) {
  return density === DENSITY_HIGH
    && meetsResidentialMinimums(factors, COMMERCIAL_UH_MINIMUMS);
}

// 商業區地級 (constants.js COMMERCIAL_LAND_TIER_ODDS): the highest grade whose checklist the lot
// passes. H land is 甲類 or 乙類 (medium density and up); 丙類 (low density) stops at M.
function getCommercialLandTier(factors, density) {
  if (!factors) return 'L';
  if (passesCommercialUhChecklist(factors, density)) return 'UH';
  if (density >= DENSITY_MED && isHighCommercialTierEligible(factors)) return 'H';
  if (meetsResidentialMinimums(factors, COMMERCIAL_M_MINIMUMS)) return 'M';
  return 'L';
}

// The odds of each tier on this lot: its land's (COMMERCIAL_LAND_TIER_ODDS), over the tiers that
// have art at this lot size (models). A tier with no art here hands its share to the land's
// other tiers that have; when none of the land's tiers has art at this size, the highest tier
// below them that does takes it all (a standing 1x1 on UH land re-picks as an M shop). All zero:
// nothing of this land grows at this lot size (a 3x3 on L land, a 5x5 below UH land).
function getCommercialTierWeights(factors, density, models = []) {
  const availableTiers = new Set(models.map((model) => model.commercialTier).filter(Boolean));
  const odds = COMMERCIAL_LAND_TIER_ODDS[getCommercialLandTier(factors, density)];
  const weights = { L: 0, M: 0, H: 0, UH: 0 };
  let total = 0;
  COMMERCIAL_TIERS.forEach((tier) => {
    if (odds[tier] > 0 && availableTiers.has(tier)) {
      weights[tier] = odds[tier];
      total += odds[tier];
    }
  });
  if (total > 0) {
    COMMERCIAL_TIERS.forEach((tier) => { weights[tier] /= total; });
    return weights;
  }
  const lowest = COMMERCIAL_TIERS.findIndex((tier) => odds[tier] > 0);
  for (let index = lowest - 1; index >= 0; index--) {
    if (availableTiers.has(COMMERCIAL_TIERS[index])) {
      weights[COMMERCIAL_TIERS[index]] = 1;
      return weights;
    }
  }
  return weights;
}

function meetsResidentialMinimums(factors, minimums) {
  if (!factors) return false;
  return Object.entries(minimums).every(([key, value]) => (
    key === 'maxPollution' ? factors.pollution <= value : factors[key] >= value
  ));
}

// Residential base wealth-tier selection (L/M/H/UH) follows which
// wealth district (see sim-wealth-districts.js) the tile sits in - no
// per-tile minimums checklist, no "UH only at low density" rule, and no
// skyline-saturation throttling. A 富豪區域's whole point is that it stays
// predominantly H/UH, with a local UH penalty beside public markets. See getResidentialWealthDistrictWeights in
// sim-wealth-districts.js for the actual lookup + model-availability fallback.
function pickResidentialWealthTier(weights, randomValue = Math.random()) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  if (entries.length === 0) return null;
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = clamp(Number(randomValue) || 0, 0, 0.999999) * total;
  for (const [tier, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return tier;
  }
  return entries[entries.length - 1][0];
}

// Building massing (LD/MD/HD) is the second, independent axis superimposed
// on top of wealth tier - see RESIDENTIAL_MASSING_PROBABILITIES in
// constants.js and getRandomHouseModel below for how the two combine.
function pickResidentialMassingTier(density, randomValue = Math.random()) {
  const weights = RESIDENTIAL_MASSING_PROBABILITIES[density] ?? RESIDENTIAL_MASSING_PROBABILITIES[DENSITY_LOW];
  return pickResidentialWealthTier(weights, randomValue);
}

function pickWithHighScoreBias(valid, cacheKey, landScore, preferHighScore) {
  if (preferHighScore && isHighScoreModelEligible(landScore)) {
    const highPool = valid.filter(isHighScoreModel);
    if (highPool.length > 0 && Math.random() < 0.75) {
      return pickVariedModel(highPool, `${cacheKey}:highScore`);
    }
  }
  return pickVariedModel(valid, cacheKey);
}

// Returns a random house model from the given set that has valid computed metadata.
// setKey = 'house' (1×1) | 'house2x2' (2×2) | 'house1x4' (1×4)
function getRandomHouseModel(
  setKey = 'house',
  landScore = 0.5,
  preferHighScore = false,
  density = DENSITY_LOW,
  siteFactors = null,
  forcedWealthTier = null,
  housingTypeOverride = null,
) {
  const all = (houseModelSets && houseModelSets[setKey]) ? houseModelSets[setKey] : [];
  // 公屋／居屋 art (housing-types.js) grows only on its own zone, the rest only on private land, so a
  // home's art is always its housing type
  const housingType = housingTypeOverride ?? siteFactors?.housingType ?? 'private';
  // Only use models whose scale was computed successfully (> 0.05 avoids near-invisible sprites)
  const valid = all.filter((m) => (
    !m.legacy  // kept only for buildings already standing (model-catalog.js legacyFiles)
    && m.metadata
    && m.metadata.scale > 0.05
    && m.wealthTier
    && isSelectableZoneModelTexture(m)
    && (m.housingType ?? 'private') === housingType
  ));
  if (valid.length === 0) return null;
  // 公屋區／居屋區 grow from their own art whatever the wealth district
  if (housingType === 'public' || housingType === 'hos') {
    return rememberSelectedZoneModel(pickVariedModel(valid, `house:${setKey}:housing:${housingType}`, siteFactors));
  }
  const factors = siteFactors ?? {
    quality: clamp(landScore, 0, 1),
    landValue: clamp(landScore, 0, 1),
    scenic: 0,
    pollution: 1,
    environment: 0,
    health: clamp(city.healthIndex ?? 0.5, 0, 1),
    economy: getResidentialEconomyScore(),
    wealthDistrictTier: 'commoner',
  };
  const canForceTier = forcedWealthTier && valid.some((model) => model.wealthTier === forcedWealthTier);
  const wealthWeights = getResidentialWealthDistrictWeights(factors.wealthDistrictTier, valid);
  wealthWeights.UH *= clamp(factors.marketUltraRichWeight ?? 1, 0, 1);
  const selectedTier = canForceTier
    ? forcedWealthTier
    : pickResidentialWealthTier(wealthWeights);
  const tierModels = valid.filter((model) => model.wealthTier === selectedTier);

  // Massing (LD/MD/HD) is superimposed on top of wealth tier: rolled
  // independently from zone density (RESIDENTIAL_MASSING_PROBABILITIES), then
  // preferred within the wealth-tier pool above. A massing tagged 0% for this
  // density (e.g. HD at low density) is a hard exclusion, not just unlikely -
  // it must never appear even as a fallback, so it's filtered out of the pool
  // entirely before the preference roll runs; only if that leaves a wealth
  // tier with literally no allowed-massing art at all (e.g. house1x1 only
  // ever ships LD models) does it fall back to the unfiltered tier pool, so
  // growth never stalls over missing art.
  const massingWeights = RESIDENTIAL_MASSING_PROBABILITIES[density] ?? RESIDENTIAL_MASSING_PROBABILITIES[DENSITY_LOW];
  const allowedMassingTiers = new Set(
    Object.entries(massingWeights).filter(([, weight]) => weight > 0).map(([tier]) => tier),
  );
  const massingAllowedModels = tierModels.filter((model) => (
    !model.massingTier || allowedMassingTiers.has(model.massingTier)
  ));
  const massingCandidatePool = massingAllowedModels.length > 0 ? massingAllowedModels : tierModels;
  const selectedMassing = pickResidentialMassingTier(density);
  const massingMatched = massingCandidatePool.filter((model) => model.massingTier === selectedMassing);
  const massingPool = massingMatched.length > 0 ? massingMatched : massingCandidatePool;
  const selected = pickVariedModel(massingPool, `house:${setKey}:wealth:${selectedTier}:massing:${selectedMassing}`, factors);
  return rememberSelectedZoneModel(selected);
}

// The commercial art growth may pick at this lot size (null: any size)
function getSelectableCommercialModels(footprintCols = null, footprintRows = null) {
  const all = Array.isArray(commercialBuildingModels) ? commercialBuildingModels : [];
  return all.filter((m) => {
    if (m.legacy) return false;  // kept only for buildings already standing (model-catalog.js legacyFiles)
    if (!m.metadata || m.metadata.scale <= 0.05) return false;
    if (!isSelectableZoneModelTexture(m)) return false;
    if (footprintCols !== null && m.footprintCols !== footprintCols) return false;
    if (footprintRows !== null && m.footprintRows !== footprintRows) return false;
    return !!m.commercialTier;
  });
}

function getRandomCommercialBuildingModel(
  footprintCols = null,
  footprintRows = null,
  landScore = 0.5,
  preferHighScore = false,
  density = DENSITY_LOW,
  siteFactors = null,
  onlyTier = null,  // pick within this tier, and only if the lot may take it
) {
  const valid = getSelectableCommercialModels(footprintCols, footprintRows);
  if (valid.length === 0) return null;
  const factors = siteFactors ?? createFallbackCommercialFactors(landScore);
  const weights = getCommercialTierWeights(factors, density, valid);
  if (onlyTier && !(weights[onlyTier] > 0)) return null;
  const selectedTier = onlyTier ?? pickResidentialWealthTier(weights);
  if (!selectedTier) return null;
  const tierModels = valid.filter((model) => model.commercialTier === selectedTier);
  const selected = pickVariedModel(
    tierModels,
    `commercial:${footprintCols ?? 'any'}x${footprintRows ?? 'any'}:tier:${selectedTier}`,
    factors,
  );
  return rememberSelectedZoneModel(selected);
}

function getRandomIndustrialBuildingModel(footprintCols = null, footprintRows = null, scienceOnly = false) {
  const all = Array.isArray(industrialBuildingModels) ? industrialBuildingModels : [];
  const valid = all.filter((m) => (
    !m.legacy  // kept only for buildings already standing (model-catalog.js legacyFiles)
    && m.metadata
    && m.metadata.scale > 0.05
    && isSelectableZoneModelTexture(m)
    && (footprintCols === null || m.footprintCols === footprintCols)
    && (footprintRows === null || m.footprintRows === footprintRows)
  ));
  if (valid.length === 0) return null;

  if (scienceOnly) {
    const science = valid.filter(isScienceParkModel);
    return science.length ? rememberSelectedZoneModel(pickVariedModel(science, `industrial:${footprintCols}x${footprintRows}:science-zone`)) : null;
  }

  const allowScienceBias = footprintCols >= 2 && footprintRows >= 2;
  if (!allowScienceBias) {
    const selected = pickVariedModel(valid, `industrial:${footprintCols ?? 'any'}x${footprintRows ?? 'any'}`);
    return rememberSelectedZoneModel(selected);
  }

  const scienceModels = valid.filter(isScienceParkModel);
  const regularModels = valid.filter((m) => !isScienceParkModel(m));
  if (scienceModels.length === 0 || regularModels.length === 0) {
    const selected = pickVariedModel(valid, `industrial:${footprintCols ?? 'any'}x${footprintRows ?? 'any'}`);
    return rememberSelectedZoneModel(selected);
  }

  if (!city.scienceParkUnlocked) {
    const selected = pickVariedModel(regularModels, `industrial:${footprintCols ?? 'any'}x${footprintRows ?? 'any'}:regular-locked`);
    return rememberSelectedZoneModel(selected);
  }

  const higherEdu = clamp(city.educationHigherIndex ?? 0, 0, 1);
  const sciencePolicyBonus = (isPolicyActive('scienceDevelopment') ? 0.20 : 0)
    + (isPolicyActive('strongCountryManufacturing') ? 0.15 : 0);
  const scienceChance = clamp(0.05 + 0.35 * higherEdu + sciencePolicyBonus, 0, 0.85);
  const chosenPool = Math.random() < scienceChance ? scienceModels : regularModels;
  const selected = pickVariedModel(chosenPool, `industrial:${footprintCols ?? 'any'}x${footprintRows ?? 'any'}:${chosenPool === scienceModels ? 'science' : 'regular'}`);
  return rememberSelectedZoneModel(selected);
}

function getZoneGrowthLandScore(row, col, zone, landValueMap = null) {
  if (Array.isArray(landValueMap)) {
    const value = landValueMap[row]?.[col];
    if (Number.isFinite(value)) return clamp(value, 0, 1);
  }

  let score = 0.35;
  const svc = serviceMap.get(getTileId(row, col));
  if (svc?.police) score += 0.22;
  if (svc?.fire) score += 0.22;
  if (zone === ZONE_RES) score += (svc?.park ?? 0) * 0.12;
  if (powerMap[row]?.[col]) score += 0.10;
  if (zone === ZONE_RES) {
    if (typeof getTreeInfluenceValue === 'function') {
      score += clamp(getTreeInfluenceValue(row, col), 0, 1) * TREE_LAND_VALUE_BONUS_MAX;
    }
    if (typeof getScenicValue === 'function') {
      score += clamp(getScenicValue(row, col), 0, 1) * SCENIC_LAND_VALUE_BONUS_MAX;
    }
  }

  const pollutionPenalty = clamp(city.pollution / 220, 0, 0.35);
  const basicEdu = clamp(city.educationBasicIndex ?? 0, 0, 1);
  const higherEdu = clamp(city.educationHigherIndex ?? 0, 0, 1);
  const educationBonus = zone === ZONE_IND ? (0.04 * basicEdu + 0.08 * higherEdu) : (0.10 * basicEdu + 0.20 * higherEdu);
  return clamp(score + educationBonus - pollutionPenalty, 0, 1);
}

function getLargeLotSpawnBoost(landScore, footprintSize) {
  const normalizedScore = clamp(landScore, 0, 1);
  const tierWeight = footprintSize >= 4 ? 1.2 : footprintSize >= 3 ? 0.95 : 0.6;
  return 0.75 + normalizedScore * tierWeight;
}

function getCommercialProsperityBoost() {
  const ratingBoost = {
    A: 1.22,
    B: 1.08,
    C: 0.96,
    D: 0.82,
  }[city.creditRating] ?? 1;
  const netMonthly = Math.max(-20000, Number(city.monthlyIncome ?? 0) - Number(city.monthlyExpenses ?? 0));
  const netBoost = clamp(0.88 + netMonthly / 50000, 0.76, 1.22);
  const budgetBoost = city.isBankrupt ? 0.78 : clamp(0.92 + Math.max(0, Number(city.budget ?? 0)) / 5000000, 0.92, 1.12);
  return ratingBoost * netBoost * budgetBoost;
}

function getSpatialModelWeight(model, siteFactors = null) {
  const nearbyUses = Number(siteFactors?.skylineStats?.modelCounts?.[model?.key]) || 0;
  return Math.pow(SKYLINE_REPEAT_MODEL_PENALTY, nearbyUses);
}

function pickVariedModel(models, bucketKey, siteFactors = null) {
  if (!Array.isArray(models) || models.length === 0) return null;
  if (models.length === 1) return models[0];

  const usage = modelUsageCounts.get(bucketKey) ?? new Map();
  const recent = modelRecentHistory.get(bucketKey) ?? [];

  const weighted = models.map((model) => {
    const usedCount = usage.get(model.key) ?? 0;
    let weight = 1 / (1 + usedCount * MODEL_VARIATION_USAGE_WEIGHT);
    if (recent.includes(model.key)) weight *= MODEL_VARIATION_RECENT_PENALTY;
    weight *= getSpatialModelWeight(model, siteFactors);
    weight *= Number.isFinite(model?.spawnWeight) ? model.spawnWeight : 1;
    return {
      model,
      weight: Math.max(MODEL_VARIATION_MIN_WEIGHT * 0.25, weight),
    };
  });

  const totalWeight = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.random() * totalWeight;
  let chosen = weighted[weighted.length - 1].model;

  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) {
      chosen = entry.model;
      break;
    }
  }

  usage.set(chosen.key, (usage.get(chosen.key) ?? 0) + 1);
  modelUsageCounts.set(bucketKey, usage);

  const nextRecent = [...recent, chosen.key];
  const maxRecentWindow = Math.max(2, Math.min(6, models.length - 1));
  while (nextRecent.length > maxRecentWindow) nextRecent.shift();
  modelRecentHistory.set(bucketKey, nextRecent);

  return chosen;
}

// ── Population & pollution counters ──────────────────────────────────────────
