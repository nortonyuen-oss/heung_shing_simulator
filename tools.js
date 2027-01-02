// Specific building sprite indices for infrastructure
const INFRA_SPRITE_INDEX = {
  power_plant_coal:  60,
  power_plant_solar: 48,
  fire_station:      72,
  police_station:    66,
  legislative_council: 74,
  stock_exchange:      76,
};

const INFRA_COSTS = {
  power_plant_coal:    COST_COAL_PLANT,
  power_plant_solar:   COST_SOLAR_PLANT,
  power_plant_nuclear: COST_NUCLEAR_PLANT,
  fire_station:      COST_FIRE_STATION,
  police_station:    COST_POLICE_STATION,
  primary_school:    COST_PRIMARY_SCHOOL,
  secondary_school:  COST_SECONDARY_SCHOOL,
  library:           COST_LIBRARY,
  community_college: COST_COMMUNITY_COLLEGE,
  university:        COST_UNIVERSITY,
  hospital:          COST_HOSPITAL,
  legislative_council: COST_LEGISLATIVE_COUNCIL,
  stock_exchange:    COST_STOCK_EXCHANGE,
  event_ground:         COST_EVENT_GROUND,
  park_small:           COST_PARK_SMALL,
  park_large:           COST_PARK_LARGE,
  park_flagship:        COST_PARK_FLAGSHIP,
  sports_ground_small:  COST_SPORTS_GROUND_SMALL,
  sports_ground_large:  COST_SPORTS_GROUND_LARGE,
  ...SPECIAL_BUILDING_COSTS,
};

// Maps tool-menu dataset.tool ids (kebab-case) to the buildingType keys used
// by SPECIAL_BUILDING_MODELS / SPECIAL_BUILDING_UNLOCKS / SPECIAL_BUILDING_EFFECTS.
// Covers every population/policy-gated placement tool, not just the ones shown
// under the "Landmarks" menu category — harbor/airport live under "Services"
// (tool-menu.js:getToolCategoryForTool) but share this same unlock/effect wiring.
const LANDMARK_TOOL_BUILDING_TYPES = {
  'public-market':     'public_market',
  'community-centre':  'community_centre',
  'cruise-terminal':   'cruise_terminal',
  'exhibition-center': 'exhibition_center',
  'cultural-center':   'cultural_center',
  'space-museum':      'space_museum',
  'buddha-statue':     'buddha_statue',
  'walled-city-park':  'walled_city_park',
  'wetland-park':      'wetland_park',
  'racecourse':        'racecourse',
  'shun-tak-centre':   'shun_tak_centre',
  'waterfront-hotel':  'waterfront_hotel',
  'macau-terminal':    'macau_terminal',
  'gateway-towers':    'gateway_towers',
  'ocean-centre':      'ocean_centre',
  'ocean-terminal':    'ocean_terminal',
  'heritage-temple':   'heritage_temple',
  'grand-temple':      'grand_temple',
  'heritage-church':   'heritage_church',
  'indoor-coliseum':   'indoor_coliseum',
  'murray-house':      'murray_house',
  'ocean-park':        'ocean_park',
  'football-stadium':  'football_stadium',
  'airport':           'airport',
  'airport-terminal':  'airport_terminal',
  'airport-runway':    'airport_runway',
  // 機場配套 (constants.js AIRPORT_PART_TYPES)
  'airport-tower-small': 'airport_tower_small',
  'airport-tower-large': 'airport_tower_large',
  'airport-radar': 'airport_radar',
  'airport-light-mast': 'airport_light_mast',
  'airport-fire-station': 'airport_fire_station',
  'airport-fuel-farm': 'airport_fuel_farm',
  'airport-car-park': 'airport_car_park',
  'airport-terminal-small': 'airport_terminal_small',
  'airport-terminal-medium': 'airport_terminal_medium',
  'harbor':            HARBOR_BUILDING_TYPE,
  // 海事處 (typhoon-shelter-market.js)
  'fish-market':        'fish_market',
  'seafood-restaurant': 'seafood_restaurant',
  'fish-loading-bay':   'fish_loading_bay',
  'yacht-club':         'yacht_club',
  'gold-coast-hotel':   'gold_coast_hotel',
};

// ── Main dispatch (called from applySelectedTool in main.js) ──────────────────
// Returns true if the tool was handled here

function handleNewTool(scene, tile) {
  const { row, col } = tile;

  if (selectedTool === 'zone-res')      return placeZone(scene, row, col, ZONE_RES, selectedZoneDensity.res, getSelectedHousingType());
  if (selectedTool === 'zone-com')      return placeZone(scene, row, col, ZONE_COM, selectedZoneDensity.com);
  if (selectedTool === 'zone-ind')      return placeZone(scene, row, col, ZONE_IND, selectedZoneDensity.ind, 'private', getSelectedIndustrialType());
  if (selectedTool === 'dezone')        return dezoneAt(scene, row, col);
  if (selectedTool === 'power-line')    return placePowerLine(scene, row, col);
  if (selectedTool === 'power-coal')    return placeInfraBuilding(scene, row, col, 'power_plant_coal');
  if (selectedTool === 'power-solar')   return placeInfraBuilding(scene, row, col, 'power_plant_solar');
  if (selectedTool === 'power-nuclear') return placeInfraBuilding(scene, row, col, 'power_plant_nuclear');
  if (selectedTool === 'fire-station')  return placeInfraBuilding(scene, row, col, 'fire_station');
  if (selectedTool === 'police-station') return placeInfraBuilding(scene, row, col, 'police_station');
  if (selectedTool === 'primary-school') return placeInfraBuilding(scene, row, col, 'primary_school');
  if (selectedTool === 'secondary-school') return placeInfraBuilding(scene, row, col, 'secondary_school');
  if (selectedTool === 'library') return placeInfraBuilding(scene, row, col, 'library');
  if (selectedTool === 'community-college') return placeInfraBuilding(scene, row, col, 'community_college');
  if (selectedTool === 'university') return placeInfraBuilding(scene, row, col, 'university');
  if (selectedTool === 'hospital') return placeInfraBuilding(scene, row, col, 'hospital');
  if (selectedTool === 'legislative-council') return placeInfraBuilding(scene, row, col, 'legislative_council');
  if (selectedTool === 'stock-exchange') return placeInfraBuilding(scene, row, col, 'stock_exchange');
  if (selectedTool === 'park')           return placeSelectedPark(scene, row, col);
  if (selectedTool === 'park-small')     return placePark(scene, row, col, { type: 'park_small', spriteKey: 'park_small_open', footprintCols: 1, footprintRows: 1 });
  if (selectedTool === 'park-large')     return placePark(scene, row, col, { type: 'park_large', spriteKey: 'park_large', footprintCols: 3, footprintRows: 3 });
  if (selectedTool === 'sports-ground')  return placeSelectedSportsGround(scene, row, col);
  if (selectedTool === 'tree')           return plantTreeWithTool(scene, row, col);
  if (selectedTool === 'harbor')         return placeHarborBuilding(scene, row, col);
  // 海鮮舫: moored on the sea, in a typhoon shelter or out of one (typhoon-shelter-fishery.js)
  if (selectedTool === 'floating-restaurant') return placeTyphoonShelterFloatingRestaurant(scene, row, col);
  if (LANDMARK_TOOL_BUILDING_TYPES[selectedTool] && selectedTool !== 'harbor') {
    return placeInfraBuilding(scene, row, col, LANDMARK_TOOL_BUILDING_TYPES[selectedTool]);
  }
  if (selectedTool === 'district-sign') {
    placeDistrictSign(scene, row, col).catch((error) => console.warn('[District sign]', error));
    return true;
  }
  if (selectedTool === 'bus-stop') return placeBusStop(scene, row, col);
  if (selectedTool === 'bus-depot') return placeBusDepotBuilding(scene, row, col);
  // 渡海小輪 (ferry.js)
  if (selectedTool === 'ferry-pier') return placeFerryPier(scene, row, col);
  // 海濱步道, a tile at a time (a drag lays a run of it): promenade.js
  if (selectedTool === 'promenade') return typeof placePromenade === 'function' && placePromenade(scene, row, col);
  // 機場區: dragged out as a zone and committed on pointerup, not per tile (airport-estate.js commitAirportEstateDrag)
  if (selectedTool === 'airfield-estate') return true;
  // 模組機場: a runway, taxiway or apron tile at a time (airfield.js)
  if (typeof AIRFIELD !== 'undefined' && AIRFIELD.toolKinds[selectedTool]) return placeAirfield(scene, row, col, AIRFIELD.toolKinds[selectedTool]);
  if (selectedTool === 'ferry-route') {
    const result = handleFerryRouteClick(scene, row, col);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    return result;
  }
  // 地鐵 (metro.js)
  if (selectedTool === 'metro-station') return placeMetroStation(scene, row, col);
  // 第三期 地面站 (metro-surface-lines.js)
  if (selectedTool === 'metro-surface-station') return placeMetroSurfaceStation(scene, row, col);
  if (selectedTool === 'metro-line') {
    const result = handleMetroLineClick(scene, row, col);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    return result;
  }
  // 輕鐵 (light-rail-lines.js)
  if (selectedTool === 'light-rail-station') return placeLightRailStation(scene, row, col);
  if (selectedTool === 'light-rail-line') {
    const result = handleLightRailLineClick(scene, row, col);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    return result;
  }
  // 電車 (tram-lines.js)
  if (selectedTool === 'tram-stop') return placeTramStop(scene, row, col);
  if (selectedTool === 'tram-line') {
    const result = handleTramLineClick(scene, row, col);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    return result;
  }

  return false;
}

// ── Bus stop (decorative road-shoulder prop) ───────────────────────────────────
// The tree tool: a planted tree may stand beside a road or on an empty zoned lot (see
// canPlantTreeAt, main.js). When a tile refuses, say why - dragging across a block of tiles
// would otherwise raise a toast per tile, so one reason is shown at most every second.
let treeToolLastToastAt = 0;
let treeToolLastReason = null;
function plantTreeWithTool(scene, row, col) {
  if (placeTree(scene, row, col, { planted: true })) return true;
  const reason = getTreePlantingBlockReason(scene, row, col);
  if (!reason || reason === 'tree') return false;
  const now = Date.now();
  if (reason === treeToolLastReason && now - treeToolLastToastAt < 1000) return false;
  treeToolLastToastAt = now;
  treeToolLastReason = reason;
  showToast(t(`toast.treeBlocked.${reason}`), 'warning');
  return false;
}

// Each click on the same straight-road tile cycles its shoulder state, read
// straight off busStopMap (via getBusStopSides) rather than tracked
// separately — nothing to get out of sync between clicks:
//   none -> left only (sides[0]) -> right only (sides[1]) -> both -> none
function placeBusStop(scene, row, col, options = {}) {
  if (!isInsideMap(row, col)) return false;

  const sides = getBusStopEligibleSides(row, col);
  if (!sides) {
    showToast(t('toast.busStopBlocked'), 'warning');
    return false;
  }

  const [left, right] = sides;
  const current = getBusStopSides(row, col) ?? [];
  const hasLeft = current.includes(left);
  const hasRight = current.includes(right);

  let next;
  if (Array.isArray(options.sides)) next = options.sides;
  else if (!hasLeft && !hasRight) next = [left];
  else if (hasLeft && !hasRight) next = [right];
  else if (!hasLeft && hasRight) next = [left, right];
  else next = [];

  const quote = getBusStopPlacementQuote(row, col, next);
  if (!quote.ok) return false;
  const spendBusInfrastructure = typeof spendTransportConstruction === 'function'
    ? spendTransportConstruction
    : spendBudget;
  if (quote.cost > 0 && !spendBusInfrastructure(quote.cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  setBusStopSides(row, col, quote.sides);
  refreshBusStopSpriteAt(scene, row, col);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// ── De-zone ───────────────────────────────────────────────────────────────────

function dezoneAt(scene, row, col) {
  if (!isInsideMap(row, col)) return false;
  if (zoneMap[row][col] === ZONE_NONE) return false;   // nothing to remove
  removeZoneOverlay(scene, row, col);                  // clears zoneMap entry & destroys overlay sprite
  // Leave any building standing — player uses bulldoze to clear buildings.
  return true;
}

// ── Budget ─────────────────────────────────────────────────────────────────────

function spendBudget(amount) {
  if (city.budget < amount) return false;
  city.budget -= amount;
  return true;
}

// ── Zone placement ─────────────────────────────────────────────────────────────

let districtHeightCapNoticeAt = 0;

// The residential tool's housing type, as it may be zoned now (第 1 章: private only, housing-types.js)
function getSelectedHousingType() {
  const picked = typeof selectedHousingType !== 'undefined' ? selectedHousingType : 'private';
  return typeof getAvailableHousingType === 'function' ? getAvailableHousingType(picked) : picked;
}

// 公屋區／居屋區 (housing-types.js) are not zoned by group (Norton 2026-12-22): always 甲類 (high
// density), or the district's height cap where that is lower
function isUnclassedHousingType(housingType) {
  return housingType === 'public' || housingType === 'hos';
}

function getHousingZoneDensity(density, housingType = 'private') {
  const maxDensity = typeof getDistrictMaxZoneDensity === 'function' ? getDistrictMaxZoneDensity() : DENSITY_HIGH;
  return isUnclassedHousingType(housingType) ? maxDensity : Math.min(Math.max(density, DENSITY_LOW), maxDensity);
}

// An estate zoned before the 2026-12-22 change keeps its density: repainting the same housing type
// over it is a no-op, never a rebuild at 甲類.
function isSameZoneAt(row, col, zoneType, density, housingType, industrialType = 'regular') {
  const sameDensity = zoneDensityMap[row][col] === density || (zoneType === ZONE_RES && isUnclassedHousingType(housingType));
  return zoneMap[row][col] === zoneType && sameDensity
    && (zoneType !== ZONE_RES || typeof getHousingZoneType !== 'function' || getHousingZoneType(row, col) === housingType)
    && (zoneType !== ZONE_IND || typeof getIndustrialZoneType !== 'function' || getIndustrialZoneType(row, col) === industrialType);
}

function getZonePlacementQuote(row, col, zoneType, density = DENSITY_LOW, housingType = 'private', industrialType = 'regular') {
  industrialType = typeof normalizeIndustrialType === 'function' ? normalizeIndustrialType(industrialType) : 'regular';
  housingType = zoneType === ZONE_RES && typeof getAvailableHousingType === 'function' ? getAvailableHousingType(housingType)
    : zoneType === ZONE_RES && typeof normalizeHousingType === 'function' ? normalizeHousingType(housingType) : 'private';
  density = getHousingZoneDensity(density, housingType);
  if (!isInsideMap(row, col) || [WATER, BEACH, ROAD].includes(mapData[row][col]) || !canPlaceBuilding(row, col)) return { ok: false, cost: 0, density };
  if (zoneType === ZONE_RES && density !== DENSITY_LOW && lowDensityLockSet.has(getTileId(row, col))) return { ok: false, cost: 0, density, reason: 'lowDensity' };
  const noop = isSameZoneAt(row, col, zoneType, density, housingType, industrialType);
  const base = zoneType === ZONE_RES ? COST_ZONE_RES : zoneType === ZONE_COM ? COST_ZONE_COM : COST_ZONE_IND;
  const fee = base * (DENSITY_COST_MUL[density] ?? 1);
  return { ok: true, noop, density, cost: noop ? 0 : typeof getDistrictZoningCost === 'function' ? getDistrictZoningCost(fee) : Math.round(fee) };
}

function placeZone(scene, row, col, zoneType, density = DENSITY_LOW, housingType = 'private', industrialType = 'regular') {
  if (!isInsideMap(row, col)) return false;
  industrialType = typeof normalizeIndustrialType === 'function' ? normalizeIndustrialType(industrialType) : 'regular';
  housingType = zoneType === ZONE_RES && typeof getAvailableHousingType === 'function' ? getAvailableHousingType(housingType)
    : zoneType === ZONE_RES && typeof normalizeHousingType === 'function' ? normalizeHousingType(housingType) : 'private';
  if (zoneType === ZONE_RES) density = getHousingZoneDensity(density, housingType);

  // 地區特色: a height-capped district (西貢, 南丫島…) zones at its cap instead; one notice per
  // few seconds, not one per painted tile
  const maxDensity = typeof getDistrictMaxZoneDensity === 'function' ? getDistrictMaxZoneDensity() : DENSITY_HIGH;
  if (density > maxDensity) {
    density = maxDensity;
    if (Date.now() - districtHeightCapNoticeAt > 4000) {
      districtHeightCapNoticeAt = Date.now();
      showToast(t('toast.districtHeightCap'), 'info');
    }
  }

  const terrain = mapData[row][col];
  if (terrain === WATER || terrain === BEACH) return false;
  if (terrain === ROAD) {
    removeZoneOverlay(scene, row, col);
    return false;
  }
  if (!canPlaceBuilding(row, col)) return false;

  // Low density is a permanent planning designation: once a tile has ever
  // been zoned low-density residential, it can never be re-zoned medium/high
  // density afterwards, even after dezoning or bulldozing - this keeps a
  // low-density district low-rise for the rest of the game instead of it
  // quietly densifying the moment the player repaints it.
  if (zoneType === ZONE_RES && density !== DENSITY_LOW && lowDensityLockSet.has(getTileId(row, col))) {
    showToast(t('toast.lowDensityLocked'), 'warning');
    return false;
  }

  // No-op if exactly the same zone+density (and housing type) already applied
  if (isSameZoneAt(row, col, zoneType, density, housingType, industrialType)) return true;

  const { cost } = getZonePlacementQuote(row, col, zoneType, density, housingType, industrialType);

  if (!spendBudget(cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  // Remove old overlay for this tile if re-zoning
  // (removeZoneOverlay clears zoneMap, so set zoneType AFTER it)
  removeTree(scene, row, col);
  removeDebris(scene, row, col);
  removeZoneOverlay(scene, row, col);
  zoneMap[row][col] = zoneType;
  zoneDensityMap[row][col] = density;
  if (zoneType === ZONE_RES && typeof setHousingZoneType === 'function') setHousingZoneType(row, col, housingType);
  if (zoneType === ZONE_IND && typeof setIndustrialZoneType === 'function') setIndustrialZoneType(row, col, industrialType);
  if (typeof invalidateZoneGrowthTileCache === 'function') invalidateZoneGrowthTileCache();
  // Roads/plants may already have a clean cached grid before this lot exists.
  // Refresh its connection on the next simulation pulse so the lot can grow.
  if (typeof markPowerGridDirty === 'function') markPowerGridDirty();
  if (zoneType === ZONE_RES && density === DENSITY_LOW) {
    lowDensityLockSet.add(getTileId(row, col));
  }

  // Create overlay sprite
  const zoneCode = typeof getZoneOverlayCode === 'function' ? getZoneOverlayCode(zoneType, row, col)
                 : zoneType === ZONE_RES ? 'res'
                 : zoneType === ZONE_COM ? 'com'
                 : 'ind';
  const textureKey = `zone_overlay_${zoneCode}_${density}`;

  const pos     = isoToScreen(col, row);
  const overlay = scene.add.image(
    pos.x + scene.offsetX,
    pos.y + scene.offsetY + getElevationVisualOffset(row, col),
    textureKey,
  );
  addToRenderLayer(scene, overlay, 'terrainLayer');
  overlay.setOrigin(0.5, 1);
  overlay.setDepth(getTerrainTileDepth(row, col, getTileKey(row, col), pos.y) + 0.05);
  overlay.setAlpha(0.80);
  overlay.setMask(scene.worldMask);
  scene.zoneOverlays.set(getTileId(row, col), overlay);
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();

  return true;
}

function removeZoneOverlay(scene, row, col) {
  const id = getTileId(row, col);
  const wasZoned = zoneMap[row][col] !== ZONE_NONE;
  const existing = scene.zoneOverlays.get(id);
  if (existing) {
    existing.destroy();
    scene.zoneOverlays.delete(id);
  }
  zoneMap[row][col] = ZONE_NONE;
  if (typeof setHousingZoneType === 'function') setHousingZoneType(row, col, 'private');
  if (typeof setIndustrialZoneType === 'function') setIndustrialZoneType(row, col, 'regular');
  if (typeof invalidateZoneGrowthTileCache === 'function') invalidateZoneGrowthTileCache();
  if (wasZoned && typeof markPowerGridDirty === 'function') markPowerGridDirty();
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
}

function destroyZoneOverlaySprite(scene, row, col) {
  const id = getTileId(row, col);
  const existing = scene.zoneOverlays.get(id);
  if (!existing) return;
  existing.destroy();
  scene.zoneOverlays.delete(id);
}

// ── Power line placement ───────────────────────────────────────────────────────

function getPowerLinePlacementQuote(row, col) {
  // (not over a building: it carries the power itself, and one put up later takes the tile out)
  const scene = typeof activeScene !== 'undefined' ? activeScene : null;
  const id = isInsideMap(row, col) ? getTileId(row, col) : null;
  // over water only across a strait or river of 10 tiles or less (canPowerLineCrossWaterAt, power-lines.js)
  const overWaterOk = () => typeof canPowerLineCrossWaterAt === 'function' && canPowerLineCrossWaterAt(row, col,
    (r, c) => (isInsideMap(r, c) ? mapData[r][c] === WATER : null), (r, c) => powerLineSet.has(getTileId(r, c)));
  const ok = id != null && !scene?.buildingSprites?.has(id) && !(typeof isSeaMooringTile === 'function' && isSeaMooringTile(row, col))
    && (mapData[row][col] !== WATER || powerLineSet.has(id) || overWaterOk());
  const noop = ok && powerLineSet.has(id);
  return { ok, noop, cost: ok && !noop ? COST_POWER_LINE : 0 };
}

function placePowerLine(scene, row, col) {
  const quote = getPowerLinePlacementQuote(row, col);
  if (!quote.ok) return false;
  if (quote.noop) return true;

  const id = getTileId(row, col);
  if (!spendBudget(quote.cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  removeTree(scene, row, col);
  removeDebris(scene, row, col);
  powerLineSet.add(id);
  drawPowerLineSprite(scene, row, col);
  if (typeof markPowerGridDirty === 'function') markPowerGridDirty();
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();

  return true;
}

// The line is drawn whole - poles or pylons and the wires between (power-lines.js): a tile added or
// redrawn asks for the next frame's rebuild.
function drawPowerLineSprite(scene, row, col) {
  if (typeof markPowerLineVisualsDirty === 'function') markPowerLineVisualsDirty(scene);
  return null;
}

// ── Infrastructure building placement ─────────────────────────────────────────

// Select once for a touch draft; previews do not roll random art on every tap.
function selectInfraPlacementModel(buildingType) {
  const existingServiceCount = SERVICE_BUILDING_MODELS[buildingType]
    ? Object.values(buildingData).filter((record) => record?.type === buildingType).length
    : 0;
  const serviceModel = SERVICE_BUILDING_MODELS[buildingType]
    ? selectServiceBuildingModel(buildingType, existingServiceCount)
    : null;
  const specialModels = SPECIAL_BUILDING_MODELS[buildingType]
    ? getSpecialBuildingModels(buildingType)
    : [];
  // Community-temple art cycles predictably so a city that builds several
  // temples sees every 2x2 model instead of repeatedly rolling the same one.
  const existingSpecialCount = specialModels.length > 0
    ? Object.values(buildingData).filter((record) => record?.type === buildingType).length
    : 0;
  // (as do the fish markets and seafood restaurants: each new one is the next model)
  const cyclesModels = buildingType === 'heritage_temple' || buildingType === 'fish_market' || buildingType === 'seafood_restaurant';
  const specialModel = specialModels.length > 0
    ? specialModels[cyclesModels
      ? existingSpecialCount % specialModels.length
      : Math.floor(Math.random() * specialModels.length)]
    : null;
  return POWER_PLANT_MODELS[buildingType] ?? serviceModel ?? specialModel;
}

function getInfraPlacementLock(buildingType) {
  // 造景模式: the 立法會 and the 交易所 too, one of each
  if (city.sandbox && (buildingType === 'legislative_council' || buildingType === 'stock_exchange')) {
    return hasBuildingType(buildingType) ? { unlocked: false, reason: 'maxCount', type: buildingType } : { unlocked: true };
  }
  if (buildingType === 'legislative_council') {
    if (hasBuildingType(buildingType)) return { unlocked: false, reason: 'maxCount', type: buildingType };
    if (city.population < 10000) return { unlocked: false, reason: 'population', threshold: 10000, type: buildingType };
  } else if (buildingType === 'stock_exchange') {
    if (hasBuildingType(buildingType)) return { unlocked: false, reason: 'maxCount', type: buildingType };
    if (city.population < 50000) return { unlocked: false, reason: 'population', threshold: 50000, type: buildingType };
    if (!hasBuildingType('legislative_council')) return { unlocked: false, reason: 'building', requires: 'legislative_council', type: buildingType };
    if (!isPolicyActive('stockExchangeAct')) return { unlocked: false, reason: 'policy', requires: 'stockExchangeAct', type: buildingType };
  }
  return SPECIAL_BUILDING_UNLOCKS[buildingType] ? getSpecialBuildingUnlockState(buildingType) : { unlocked: true };
}

function getInfraPlacementQuote(row, col, buildingType, buildingModel, options = {}) {
  // (a 機場區 raises its parts itself, the level paid for: airport-estate.js)
  const lock = options.estate ? { unlocked: true } : getInfraPlacementLock(buildingType);
  if (!lock.unlocked) return { ok: false, reason: describeSpecialBuildingLockReason(lock) };
  if (!buildingModel) return { ok: false, reason: t('mobile.blocked') };
  let { footprintCols, footprintRows } = buildingModel;
  const marine = typeof isTyphoonShelterBuildingType === 'function' && isTyphoonShelterBuildingType(buildingType);
  let reason = '';
  let site = null;      // where it goes, when that is not the tile pressed
  if (buildingType === HARBOR_BUILDING_TYPE) {
    if (!canPlaceHarborFootprint(row, col)) reason = t('toast.harborNeedsCoastline');
  } else if (marine) {
    reason = whyNotTyphoonShelterBuilding(row, col, footprintCols, footprintRows) || '';
  } else if (buildingType === 'cruise_terminal' && typeof whyNotCruiseTerminal === 'function') {
    reason = whyNotCruiseTerminal(row, col) || '';
  } else if (buildingType === 'airport_runway' && typeof whyNotAirportRunway === 'function') {
    // 機場跑道（二號）: one of the two lots along the airport's runway side (airport-routes.js)
    reason = whyNotAirportRunway(row, col) || '';
  } else if (typeof AIRFIELD_PART_TERMINALS !== 'undefined' && AIRFIELD_PART_TERMINALS[buildingType]
      && typeof whyNotAirfieldPartTerminal === 'function') {
    // 機場配套's terminals: their apron's edge on the airfield's paving (airport-routes.js)
    reason = whyNotAirfieldPartTerminal(row, col, buildingType, undefined, options.artTurn) || '';
  } else if (buildingType === 'airport_terminal' && typeof whyNotAirportTerminal === 'function') {
    // 機場客運大樓: beside the airport only, at the end of its terminal line (airport-routes.js)
    reason = whyNotAirportTerminal(row, col) || '';
  } else if (buildingType === 'racecourse' && typeof getRacecourseFootprint === 'function') {
    // its 6x12 lot (racecourse.js), quoted whole so the touch preview shows all of it
    ({ footprintCols, footprintRows } = getRacecourseFootprint());
    reason = whyNotRacecourse(row, col) || '';
  } else if (buildingType === 'football_stadium' && typeof getFootballStadiumFootprint === 'function') {
    // 香城大球場: its 10x13 lot, the long side as drawn at this turn of the map (football-stadium.js)
    ({ footprintCols, footprintRows } = getFootballStadiumFootprint());
    if (!canPlaceBuildingFootprint(row, col, footprintCols, footprintRows)) reason = t('mobile.blocked');
  } else if (buildingType === 'legislative_council' && typeof getLegislativeCouncilFootprint === 'function') {
    // 立法局大樓: its 4x3 lot, the long side as drawn at this turn of the map (legislative-council.js)
    ({ footprintCols, footprintRows } = getLegislativeCouncilFootprint());
    if (!canPlaceBuildingFootprint(row, col, footprintCols, footprintRows)) reason = t('mobile.blocked');
  } else if (buildingType === 'shun_tak_centre' && typeof getShunTakPlan === 'function') {
    // its 12x4 lot, turned to the sea when that is near (shun-tak.js)
    ({ footprintCols, footprintRows } = getShunTakPlan(row, col));
    reason = whyNotShunTak(row, col) || '';
  } else if (typeof isLandmarkLotType === 'function' && isLandmarkLotType(buildingType)) {
    // 聖約翰座堂, 美利樓, 海濱大酒店: their own lots, the front to a road when there is one (landmark-lots.js)
    ({ footprintCols, footprintRows } = getLandmarkLotPlan(buildingType, row, col));
    reason = whyNotLandmarkLot(buildingType, row, col) || '';
  } else if (buildingType === 'macau_terminal' && typeof getMacauTerminalQuote === 'function') {
    // 12x8 of sea off the nearest shore, wherever in it the press was (macau-terminal.js)
    site = getMacauTerminalQuote(row, col);
    ({ footprintCols, footprintRows, reason } = site);
  } else if (typeof isHarbourCityType === 'function' && isHarbourCityType(buildingType)) {
    // 海港城: turned to the sea, and the pier fitted to the shore (harbour-city.js)
    site = getHarbourCityQuote(buildingType, row, col);
    ({ footprintCols, footprintRows, reason } = site);
  } else if (!canPlaceBuildingFootprint(row, col, footprintCols, footprintRows)) reason = t('mobile.blocked');
  if (!reason && buildingType === 'gold_coast_hotel') reason = whyNotGoldCoastHotel(row, col, footprintCols, footprintRows) || '';
  return { ok: !reason, reason, cost: INFRA_COSTS[buildingType], footprintCols, footprintRows, ...(site ? { site } : {}) };
}

function placeInfraBuilding(scene, row, col, buildingType, placementModel = null, options = {}) {
  if (!isInsideMap(row, col)) return false;
  const buildingModel = placementModel || selectInfraPlacementModel(buildingType);
  const quote = getInfraPlacementQuote(row, col, buildingType, buildingModel, options);
  if (!quote.ok) {
    if (quote.reason && !options.estate && typeof showToast === 'function') showToast(quote.reason, 'warning');
    return false;
  }
  const { footprintCols, footprintRows } = quote;
  const marine = typeof isTyphoonShelterBuildingType === 'function' && isTyphoonShelterBuildingType(buildingType);
  const cost = options.estate ? 0 : INFRA_COSTS[buildingType];
  if (!spendBudget(cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }
  // 沙田馬場: two 6x6 halves on its 6x12 lot (racecourse.js)
  if (buildingType === 'racecourse') {
    placeRacecourse(scene, row, col);
    refreshInfrastructureEffects(scene);
    return true;
  }
  // 信德中心: three 4x4 pieces on its 12x4 lot (shun-tak.js)
  if (buildingType === 'shun_tak_centre') {
    placeShunTak(scene, row, col);
    refreshInfrastructureEffects(scene);
    return true;
  }
  // 聖約翰座堂, 美利樓, 海濱大酒店: the pieces of their lots (landmark-lots.js)
  if (typeof isLandmarkLotType === 'function' && isLandmarkLotType(buildingType)) {
    placeLandmarkLot(scene, buildingType, row, col);
    refreshInfrastructureEffects(scene);
    return true;
  }
  // 港澳碼頭: six pieces on the sea, and its line to 澳門 opened with them (macau-terminal.js)
  if (buildingType === 'macau_terminal') {
    placeMacauTerminal(scene, quote.site);
    refreshInfrastructureEffects(scene);
    return true;
  }

  // 海港城's three: one piece, three or six (harbour-city.js)
  if (typeof isHarbourCityType === 'function' && isHarbourCityType(buildingType)) {
    placeHarbourCity(scene, buildingType, quote.site);
    refreshInfrastructureEffects(scene);
    return true;
  }

  const key = buildingModel.spriteKey;
  let opts = POWER_PLANT_MODELS[buildingType]
    ? (powerPlantModelMetadata[buildingType] ?? buildingModel)
    : SERVICE_BUILDING_MODELS[buildingType]
      ? (serviceBuildingModelMetadata[key] ?? buildingModel)
      : SPECIAL_BUILDING_MODELS[buildingType]
        ? (specialBuildingModelMetadata[key] ?? buildingModel)
        : {};
  if (buildingType === 'football_stadium' || buildingType === 'legislative_council') opts = { ...opts, footprintCols, footprintRows };      // (its lot lies either way)
  placeSpriteBuilding(scene, row, col, key, opts);

  const id = getTileId(row, col);
  buildingData[id] = {
    type: buildingType,
    level: 1,
    population: 0,
    age: 0,
    spriteKey:    key,
    assetId: buildingModel.path,
    footprintCols,
    footprintRows,
    originX: opts.originX,
    originY: opts.originY,
    scale: opts.scale,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
    offsetX: opts.offsetX,
    offsetY: opts.offsetY,
    anchorMode: opts.anchorMode,
  };
  // a building turned on its lot (the 機場區's parts: its north-facing terminals, and every part on a 'row' axis
  // site): its art drawn that many quarter turns round
  if (options.artTurn) buildingData[id].artTurn = ((Math.round(Number(options.artTurn)) % 4) + 4) % 4;
  // a part of the planned airport: its running costs and draw are the airport's (city-state.js)
  if (options.estate) buildingData[id].estate = true;

  if (buildingType === 'power_plant_coal' || buildingType === 'power_plant_solar' || buildingType === 'power_plant_nuclear') {
    powerSources.add(id);
  }
  refreshInfrastructureEffects(scene);

  if (marine && typeof onTyphoonShelterBuildingsChanged === 'function') onTyphoonShelterBuildingsChanged(scene);
  // (the hotel's lights: lit art after dark, the day art by day)
  if (buildingType === 'gold_coast_hotel' && typeof refreshTyphoonShelterBuildingSprites === 'function') refreshTyphoonShelterBuildingSprites(scene);
  if (typeof refreshBuildingRotationArtSprites === 'function') refreshBuildingRotationArtSprites(scene);

  if (buildingType === 'legislative_council' && typeof announceCouncilBuiltNewspaper === 'function') {
    announceCouncilBuiltNewspaper();
  } else if (buildingType === 'stock_exchange' && typeof announceStockExchangeBuiltNewspaper === 'function') {
    announceStockExchangeBuiltNewspaper();
  }

  return true;
}

// ── Container port ──────────────────────────────────────────────────────────
// Footprint is fixed (HARBOR_FOOTPRINT_COLS x HARBOR_FOOTPRINT_ROWS) but the
// sprite is picked per-tile from the coastline shape — see getHarborVisualKey
// in main.js, which also keeps it correct across map rotations.

function placeHarborBuilding(scene, row, col) {
  if (!isInsideMap(row, col)) return false;
  if (!isSpecialBuildingUnlocked(HARBOR_BUILDING_TYPE)) return false;
  if (!canPlaceHarborFootprint(row, col)) {
    showToast(t('toast.harborNeedsCoastline'), 'warning');
    return false;
  }

  const coast = analyzeHarborCoast(row, col);
  if (!coast) return false;

  const cost = INFRA_COSTS[HARBOR_BUILDING_TYPE];
  if (!spendBudget(cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  const key = getHarborVisualKey(row, col, HARBOR_FOOTPRINT_COLS, HARBOR_FOOTPRINT_ROWS, coast.side);
  const opts = harborModelMetadata[key] ?? HARBOR_MODELS[key];
  placeSpriteBuilding(scene, row, col, key, opts);

  const id = getTileId(row, col);
  buildingData[id] = {
    type: HARBOR_BUILDING_TYPE,
    level: 1,
    population: 0,
    age: 0,
    spriteKey: key,
    assetId: HARBOR_MODELS[key]?.path,
    footprintCols: HARBOR_FOOTPRINT_COLS,
    footprintRows: HARBOR_FOOTPRINT_ROWS,
    harborWaterSide: coast.side,
    harborCoastMode: coast.coastMode,
    originX: opts.originX,
    originY: opts.originY,
    scale: opts.scale,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
    offsetX: opts.offsetX,
    offsetY: opts.offsetY,
    anchorMode: opts.anchorMode,
  };
  addHarborFrontageToCache(row, col, buildingData[id], coast.side);
  refreshHarborCoastTiles(scene, row, col, coast.side);
  refreshInfrastructureEffects(scene);
  return true;
}

// ── Bus depot (3x3 directional garage; decorative in the base game and a
// fleet-capacity provider when the optional transport expansion is active) ──
// Clicking an empty, buildable 3x3 footprint places a new depot at the LL
// corner. Clicking an already-placed depot (any of its 9 footprint tiles)
// cycles its orientation LL -> LR -> UR -> UL -> LL instead of attempting a
// second placement.
function getBusDepotPlacementQuote(scene, row, col, requestedSide = null) {
  const blocked = { ok: false, reason: t('mobile.blocked'), cost: 0, row, col,
    footprintCols: BUS_DEPOT_FOOTPRINT_COLS, footprintRows: BUS_DEPOT_FOOTPRINT_ROWS, frontage: [] };
  if (!isInsideMap(row, col)) return blocked;
  const existingSprite = scene?.buildingSprites?.get(getTileId(row, col));
  const existingId = existingSprite ? getTileId(existingSprite.mapRow, existingSprite.mapCol) : null;
  const existingRecord = existingId ? buildingData[existingId] : null;
  const rotating = existingRecord?.type === 'bus_depot';
  let rawSide = requestedSide;
  if (!rawSide && rotating) {
    const currentCorner = getBusDepotVisualCorner(existingRecord.busDepotRawSide);
    const nextIndex = (BUS_DEPOT_CORNER_CYCLE_ORDER.indexOf(currentCorner) + 1) % BUS_DEPOT_CORNER_CYCLE_ORDER.length;
    rawSide = getBusDepotRawSideForCorner(BUS_DEPOT_CORNER_CYCLE_ORDER[nextIndex]);
  }
  rawSide ||= getBusDepotRawSideForCorner('ll');
  if (!['n', 'e', 's', 'w'].includes(rawSide)) return blocked;
  if (!rotating && !canPlaceBuildingFootprint(row, col, BUS_DEPOT_FOOTPRINT_COLS, BUS_DEPOT_FOOTPRINT_ROWS)) return blocked;
  const anchorRow = rotating ? existingSprite.mapRow : row;
  const anchorCol = rotating ? existingSprite.mapCol : col;
  const id = getTileId(anchorRow, anchorCol);
  const footprintCols = rotating ? existingRecord.footprintCols || 3 : BUS_DEPOT_FOOTPRINT_COLS;
  const footprintRows = rotating ? existingRecord.footprintRows || 3 : BUS_DEPOT_FOOTPRINT_ROWS;
  const record = { type: 'bus_depot', footprintCols, footprintRows, busDepotRawSide: rawSide };
  const frontage = getTransportDepotFrontageTiles(id, record).map(([r, c]) => ({ row: r, col: c, road: isInsideMap(r, c) && isRoadTile(r, c) }));
  const fleet = rotating ? getTransportExpansionState().vehicles.filter((vehicle) => vehicle.depotId === id)
    .map((vehicle) => [vehicle.id, vehicle.routeId || '']) : [];
  const noop = rotating && existingRecord.busDepotRawSide === rawSide;
  return { ok: !noop, noop, reason: noop ? t('mobile.depotAlreadySet') : '', cost: rotating ? 0 : COST_BUS_DEPOT,
    row: anchorRow, col: anchorCol, id, rawSide, rotating, footprintCols, footprintRows,
    previousSide: rotating ? existingRecord.busDepotRawSide : null, frontage, connected: frontage.some((tile) => tile.road),
    fleet, vehicleCount: fleet.length, routeCount: new Set(fleet.map(([, route]) => route).filter(Boolean)).size };
}

function placeBusDepotBuilding(scene, row, col, options = {}) {
  const quote = getBusDepotPlacementQuote(scene, row, col, options.rawSide);
  if (!quote.ok) return false;
  if (quote.rotating) {
    const existingRecord = buildingData[quote.id];
    existingRecord.busDepotRawSide = quote.rawSide;
    applyBusDepotVisualKey(scene, quote.id, existingRecord, getBusDepotVisualKey(quote.rawSide));
    if (typeof markTransportNetworkDirty === 'function') markTransportNetworkDirty();
    if (
      typeof isTransportExpansionActive === 'function'
      && isTransportExpansionActive()
      && typeof queueCityChangeAutosave === 'function'
    ) queueCityChangeAutosave();
    return true;
  }

  const spendBusInfrastructure = typeof spendTransportConstruction === 'function'
    ? spendTransportConstruction
    : spendBudget;
  if (!spendBusInfrastructure(quote.cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  const rawSide = quote.rawSide;
  const key = getBusDepotVisualKey(rawSide);
  const opts = busDepotModelMetadata[key] ?? BUS_DEPOT_MODELS[key];
  placeSpriteBuilding(scene, row, col, key, opts);

  const id = getTileId(row, col);
  buildingData[id] = {
    type: 'bus_depot',
    level: 1,
    population: 0,
    age: 0,
    spriteKey: key,
    assetId: BUS_DEPOT_MODELS[key]?.path,
    footprintCols: BUS_DEPOT_FOOTPRINT_COLS,
    footprintRows: BUS_DEPOT_FOOTPRINT_ROWS,
    busDepotRawSide: rawSide,
    originX: opts.originX,
    originY: opts.originY,
    scale: opts.scale,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
    offsetX: opts.offsetX,
    offsetY: opts.offsetY,
    anchorMode: opts.anchorMode,
  };
  if (typeof markTransportNetworkDirty === 'function') markTransportNetworkDirty();
  if (
    typeof isTransportExpansionActive === 'function'
    && isTransportExpansionActive()
    && typeof queueCityChangeAutosave === 'function'
  ) queueCityChangeAutosave();
  return true;
}

function placeSelectedPark(scene, row, col) {
  const option = typeof getSelectedParkOption === 'function'
    ? getSelectedParkOption()
    : { type: 'park_small', spriteKey: 'park_small_open', footprintCols: 1, footprintRows: 1 };
  return placePark(scene, row, col, option);
}

function getParkPlacementQuote(row, col, parkOption) {
  const parkType = parkOption.type;
  const requestedKey = parkOption.spriteKey ?? parkType;
  const models = getParkModels(requestedKey);
  const existingCount = models.length > 1
    ? Object.values(buildingData).filter((record) => record?.type === parkType
      && models.some((model) => model.spriteKey === record.spriteKey)).length
    : 0;
  const spriteKey = selectParkModel(requestedKey, existingCount)?.spriteKey ?? requestedKey;
  const footprintCols = parkOption.footprintCols ?? (parkType === 'park_large' ? 3 : 1);
  const footprintRows = parkOption.footprintRows ?? (parkType === 'park_large' ? 3 : 1);
  return { ok: isInsideMap(row, col) && canPlaceBuildingFootprint(row, col, footprintCols, footprintRows),
    cost: parkOption.cost ?? INFRA_COSTS[parkType], spriteKey, footprintCols, footprintRows };
}

// options.free: laid at no charge (a 公屋／居屋 estate's landscaping, paid with its zoning, and 空格綠化:
// housing-estates.js); options.refresh false: the caller refreshes once after a batch
function placePark(scene, row, col, parkOption, options = {}) {
  const quote = getParkPlacementQuote(row, col, parkOption);
  if (!quote.ok) return false;
  const { spriteKey, footprintCols, footprintRows } = quote;
  const parkType = parkOption.type;
  if (!options.free && !spendBudget(quote.cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  const key = spriteKey;
  const opts = getParkSpriteOptions(key, parkOption);
  placeSpriteBuilding(scene, row, col, key, opts);

  const id = getTileId(row, col);
  buildingData[id] = {
    type: parkType,
    parkVariant: parkOption.id,
    level: 1,
    population: 0,
    age: 0,
    spriteKey: key,
    footprintCols,
    footprintRows,
    originX: opts.originX,
    originY: opts.originY,
    scale: opts.scale,
  };
  if (options.refresh !== false) refreshInfrastructureEffects(scene);

  return true;
}

function placeSelectedSportsGround(scene, row, col) {
  const option = typeof getSelectedSportsGroundOption === 'function'
    ? getSelectedSportsGroundOption()
    : SPORT_GROUND_OPTIONS[0];
  return placeSportsGround(scene, row, col, option);
}

function getSportsGroundPlacementQuote(row, col, option) {
  const { type, spriteKey, footprintCols = 2, footprintRows = 2 } = option;
  return { ok: isInsideMap(row, col) && canPlaceBuildingFootprint(row, col, footprintCols, footprintRows),
    cost: INFRA_COSTS[type], spriteKey, footprintCols, footprintRows };
}

// options as placePark's (a 公屋 estate's basketball court is laid with its landscaping: housing-estates.js)
function placeSportsGround(scene, row, col, option, options = {}) {
  const quote = getSportsGroundPlacementQuote(row, col, option);
  if (!quote.ok) return false;
  const { spriteKey, footprintCols, footprintRows } = quote;
  const { type } = option;
  if (!options.free && !spendBudget(quote.cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return false;
  }

  const opts = getParkSpriteOptions(spriteKey, option);
  placeSpriteBuilding(scene, row, col, spriteKey, opts);

  buildingData[getTileId(row, col)] = {
    type,
    level: 1,
    population: 0,
    age: 0,
    spriteKey,
    footprintCols,
    footprintRows,
    originX: opts.originX,
    originY: opts.originY,
    scale: opts.scale,
  };
  if (options.refresh !== false) refreshInfrastructureEffects(scene);
  return true;
}

function refreshInfrastructureEffects(scene) {
  if (typeof refreshEventGroundPaving === 'function') refreshEventGroundPaving(scene);
  invalidateBuildingCountCache();
  if (typeof invalidatePublicMarketState === 'function') invalidatePublicMarketState();
  // A market or its access road can change local wealth preferences immediately.
  if (typeof clearZoneGrowthQualityContextCache === 'function') clearZoneGrowthQualityContextCache();
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  if (typeof markTransportDemandDirty === 'function') markTransportDemandDirty();
  markPowerGridDirty();
  markServiceCoverageDirty();
  if (typeof updateServiceCoverage === 'function') updateServiceCoverage();
  if (typeof updatePowerGrid === 'function') updatePowerGrid(scene);
  if (typeof computeHappiness === 'function') computeHappiness(scene);
  if (typeof updateHUD === 'function') updateHUD();
}

function getParkSpriteOptions(spriteKey, parkOption = {}) {
  const metadata = typeof parkModelMetadata !== 'undefined'
    ? parkModelMetadata[spriteKey]
    : null;
  if (metadata) return metadata;

  if (parkOption.type === 'park_large' || spriteKey === 'park_large') {
    return {
      footprintCols: 3,
      footprintRows: 3,
      originX: 0.5,
      originY: 150 / 165,
    };
  }

  return {
    footprintCols: parkOption.footprintCols ?? 1,
    footprintRows: parkOption.footprintRows ?? 1,
    originX: 0.5,
    originY: 50 / 65,
  };
}

// ── Clear all overlays (called from fullReset) ────────────────────────────────

function clearAllOverlays(scene) {
  if (!scene) return;

  scene.zoneOverlays?.forEach((overlay) => overlay.destroy());
  scene.zoneOverlays?.clear();
  if (typeof clearBuildingViewTiles === 'function') clearBuildingViewTiles(scene);

  scene.powerLineSprites?.forEach((g) => g.destroy());
  scene.powerLineSprites?.clear();
  scene.powerLineLightSprites?.forEach((g) => g.destroy());
  scene.powerLineLightSprites?.clear();

  scene.bridgeSprites?.forEach((entry) => {
    if (typeof destroyBridgeSpriteEntry === 'function') destroyBridgeSpriteEntry(entry);
    else entry?.destroy?.();
  });
  scene.bridgeSprites?.clear();

  if (typeof clearTreeSprites === 'function') clearTreeSprites(scene);
  if (typeof clearDistrictSignSprites === 'function') clearDistrictSignSprites(scene);
}

// ── Reposition overlays on resize ─────────────────────────────────────────────

function repositionOverlays(scene) {
  scene.zoneOverlays.forEach((overlay, id) => {
    const [r, c] = id.split(':').map(Number);
    const pos = isoToScreen(c, r);
    const key = getTileKey(r, c);
    overlay.setPosition(pos.x + scene.offsetX, pos.y + scene.offsetY + getElevationVisualOffset(r, c));
    overlay.setDepth(getTerrainTileDepth(r, c, key, pos.y) + 0.05);
  });
  sortRenderLayer(scene, 'terrainLayer');

  // (the 電線 are laid out again for the turned or resized view: power-lines.js)
  if (typeof refreshPowerLineVisuals === 'function') refreshPowerLineVisuals(scene);
  sortRenderLayer(scene, 'objectLayer');

  if (typeof repositionBridgeSprites === 'function') repositionBridgeSprites(scene);
  if (typeof repositionDistrictSignSprites === 'function') repositionDistrictSignSprites(scene);
  if (typeof repositionRegionConnectionSigns === 'function') repositionRegionConnectionSigns(scene);
  if (typeof repositionUnderseaTunnelSprites === 'function') repositionUnderseaTunnelSprites(scene);
  if (typeof syncMetroStations === 'function') syncMetroStations(scene);
}
