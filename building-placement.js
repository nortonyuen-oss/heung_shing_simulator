// Building placement: placing, positioning and removing building sprites of every family,
// the sprite-key lookups that tell those families apart, footprint checks and anchoring, and
// the ground-corner fit that seats a model on its lot. Split out of main.js.

// ── Ground-corner fit (building-ground-fit.js) ──────────────────────────────
// A building model listed in BUILDING_GROUND_CORNERS (or being calibrated in the 建築地盤校正
// tool) is sized and anchored by where its lot meets the ground rather than by its whole visible
// width, so signs and off-centre art no longer push it over the kerb.

function getBuildingModelLogicalPath(key) {
  if (!key) return null;
  const zoneModel = getHouseModelBySpriteKey(key)
    ?? getCommercialBuildingModelBySpriteKey(key)
    ?? getIndustrialBuildingModelBySpriteKey(key);
  const path = zoneModel?.logicalPath ?? getFixedBuildingModelBySpriteKey(key)?.path ?? null;
  return path ? normalizeModelLogicalPath(path) : null;
}

function getBuildingGroundCorners(logicalPath) {
  if (!logicalPath) return null;
  // The calibrator's value wins while it has one; null there means "use the default fit".
  const calibrated = typeof getBuildingGroundCalibrationCorners === 'function'
    ? getBuildingGroundCalibrationCorners(logicalPath)
    : undefined;
  if (calibrated !== undefined) return calibrated;
  return (typeof BUILDING_GROUND_CORNERS !== 'undefined' && BUILDING_GROUND_CORNERS[logicalPath]) || null;
}

function applyBuildingGroundFit(scene, key, options) {
  const footprintCols = options.footprintCols ?? 1;
  const footprintRows = options.footprintRows ?? 1;
  // The fit centres the lot between its side corners, which is the front corner only for a
  // square footprint. An oblong lot's corners say so (`oblong`), and it stands by its front corner.
  if (typeof fitBuildingToGroundCorners !== 'function') return options;
  const logicalPath = getBuildingModelLogicalPath(key);
  const corners = getBuildingGroundCorners(logicalPath);
  if (!corners || (footprintCols !== footprintRows && !corners.oblong)) return options;
  const textureKey = getSpriteBuildingTextureKey(key);
  if (!scene?.textures?.exists?.(textureKey)) return options;
  const source = scene.textures.get(textureKey)?.getSourceImage?.();
  if (!source?.width || !source?.height) return options;
  const mapping = getModelTexturePixelMapping(logicalPath, source);
  const toTexture = ([x, y]) => [x * mapping.resize + mapping.offsetX, y * mapping.resize + mapping.offsetY];
  const fit = fitBuildingToGroundCorners({
    left: toTexture(corners.left),
    front: toTexture(corners.front),
    right: toTexture(corners.right),
  }, getFootprintScreenWidth(footprintCols, footprintRows));
  if (!fit) return options;
  const baseScale = options.scale || 1;
  return {
    ...options,
    originX: (corners.oblong ? toTexture(corners.front)[0] : fit.originX) / source.width,
    originY: fit.originY / source.height,
    scale: fit.scale,
    scaleX: fit.scale * ((options.scaleX ?? baseScale) / baseScale),
    scaleY: fit.scale * ((options.scaleY ?? baseScale) / baseScale),
    groundFit: true,
  };
}

// Re-applies size and anchor to every standing building of one model (or all of them), after its
// ground corners changed in the calibrator.
function refitBuildingSprites(scene, logicalPath = null) {
  if (!scene?.buildingSprites) return 0;
  let count = 0;
  new Set(scene.buildingSprites.values()).forEach((building) => {
    if (!building?.active || !building.logicalSpriteKey) return;
    if (logicalPath && building.modelLogicalPath !== logicalPath) return;
    const key = building.logicalSpriteKey;
    const options = applyBuildingGroundFit(scene, key, normalizeSpriteBuildingOptions(key, {
      footprintCols: building.footprintCols,
      footprintRows: building.footprintRows,
    }));
    building.setOrigin(options.originX ?? 0.5, options.originY ?? 1);
    building.setScale(options.scaleX ?? options.scale ?? 1, options.scaleY ?? options.scale ?? 1);
    building.spriteOffsetX = options.offsetX ?? 0;
    building.spriteOffsetY = options.offsetY ?? 0;
    positionBuilding(scene, building);
    ensureWorldMaskContainsBuilding(scene, building);
    // Window glows were laid out on the old origin; the lighting tick rebuilds them.
    if (typeof releaseBuildingLightGlow === 'function') releaseBuildingLightGlow(scene, building);
    count++;
  });
  return count;
}

function placeHouse(scene, row, col) {
  placeHouseModel(scene, row, col, selectedHouseSet);
}

function placeHouseModel(scene, row, col, tool, requestedModelKey = null) {
  const model = requestedModelKey
    ? (houseModelSets?.[tool] ?? []).find((candidate) => candidate.key === requestedModelKey)
    : getSelectedHouseModel(tool);
  if (!model || !canPlaceBuildingFootprint(row, col, model.footprintCols, model.footprintRows)) return;

  // Manual placement may select a model outside the small startup pool. Load
  // the exact texture first and re-check the footprint before committing any
  // map mutation, so a failed request can never create an invisible building.
  if (!scene.textures.exists(model.key)) {
    requestZoneModelTexture(scene, model, (loaded) => {
      if (loaded) placeHouseModel(scene, row, col, tool, model.key);
    });
    return;
  }
  markZoneModelTextureUsed(model.key);

  const opts = model.metadata ?? { footprintCols: model.footprintCols, footprintRows: model.footprintRows };
  placeSpriteBuilding(scene, row, col, model.key, opts);

  // Register anchor tile in buildingData so save/load and sim can track it
  const id = getTileId(row, col);
  buildingData[id] = {
    type: 'residential',
    level: 1,
    population: POP_PER_LEVEL[1],
    age: 0,
    spriteKey:    model.key,
    assetId: model.assetId,
    sourceFileName: model.sourceFileName,
    footprintCols: model.footprintCols,
    footprintRows: model.footprintRows,
    originX: opts.originX,
    originY: opts.originY,
    scale:   opts.scale,
    scaleX:  opts.scaleX,
    scaleY:  opts.scaleY,
    offsetX: opts.offsetX,
    offsetY: opts.offsetY,
    anchorMode: opts.anchorMode,
  };
}

// ── Browser stand-in for art that is still downloading ───────────────────────
// The browser build fetches building art on demand. Until it arrives the lot
// shows a translucent grey hoarding sized to the footprint, so a slow download
// reads as "under construction" instead of a hole in the street.
const PENDING_BUILDING_TEXTURE_PREFIX = 'web-pending-building-';
const PENDING_BUILDING_WALL_HEIGHT = 16;

// Screen-space edge lengths (in tiles) either side of the lot's lowest corner.
function getPendingBuildingEdges(footprintCols = 1, footprintRows = 1) {
  const turned = (typeof mapRotation === 'undefined' ? 0 : mapRotation) % 2 === 1;
  return turned
    ? { left: footprintRows, right: footprintCols }
    : { left: footprintCols, right: footprintRows };
}

function getPendingBuildingTextureKey(scene, footprintCols = 1, footprintRows = 1) {
  const { left, right } = getPendingBuildingEdges(footprintCols, footprintRows);
  const key = `${PENDING_BUILDING_TEXTURE_PREFIX}${left}x${right}`;
  if (scene.textures.exists(key)) return key;
  const hw = TILE_WIDTH / 2;
  const hh = TILE_HEIGHT / 2;
  const wall = PENDING_BUILDING_WALL_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = (left + right) * hw;
  canvas.height = (left + right) * hh + wall;
  const ctx = canvas.getContext('2d');
  // Ground corners of the lot; `bottom` is the sprite's origin.
  const bottom = { x: left * hw, y: canvas.height };
  const leftCorner = { x: 0, y: canvas.height - left * hh };
  const rightCorner = { x: canvas.width, y: canvas.height - right * hh };
  const top = { x: right * hw, y: wall };
  const up = (point) => ({ x: point.x, y: point.y - wall });
  const quad = (points, fill, stroke) => {
    ctx.beginPath();
    points.forEach((point, index) => (index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };
  quad([top, rightCorner, bottom, leftCorner], 'rgba(150,156,164,0.28)');
  quad([leftCorner, top, up(top), up(leftCorner)], 'rgba(176,182,190,0.26)');
  quad([top, rightCorner, up(rightCorner), up(top)], 'rgba(150,156,164,0.26)');
  quad([leftCorner, bottom, up(bottom), up(leftCorner)], 'rgba(168,174,182,0.5)', 'rgba(225,229,234,0.55)');
  quad([bottom, rightCorner, up(rightCorner), up(bottom)], 'rgba(128,134,142,0.5)', 'rgba(225,229,234,0.55)');
  quad([up(top), up(rightCorner), up(bottom), up(leftCorner)], null, 'rgba(235,238,242,0.6)');
  // Drawn first, then registered: createCanvas()+refresh() leaves the mip
  // chain empty and the sprite vanishes when zoomed out.
  scene.textures.addCanvas(key, canvas);
  return key;
}

// Swap a standing building to another fixed model's art (a depot or port
// turning to face the road/water). In the browser that art may not have been
// downloaded yet: keep what is showing and swap when it arrives.
function setFixedBuildingSpriteTexture(scene, sprite, key, onReady = null) {
  const model = getFixedBuildingModelBySpriteKey(key);
  const textureKey = resolveCanonicalTextureKey(model ? getFixedBuildingTextureKey(model) : key);
  if (scene.textures.exists(textureKey) || globalThis.HEUNG_SHING_CONFIG?.platform !== 'web') {
    sprite.__artPending = false;
    sprite.__wantedTextureKey = null;
    sprite.setTexture(textureKey);
    return true;
  }
  if (sprite.__wantedTextureKey === textureKey) return false;
  sprite.__wantedTextureKey = textureKey;
  if (!model) return false;
  requestZoneModelTexture(scene, { key: textureKey, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
    if (!loaded || !sprite.active || sprite.__wantedTextureKey !== textureKey) return;
    sprite.__artPending = false;
    sprite.__wantedTextureKey = null;
    sprite.__dayTextureKey = null;
    sprite.setTexture(textureKey);
    sprite.renderTextureKey = textureKey;
    if (onReady) onReady();
    else positionBuilding(scene, sprite);
    markBuildingNightArtDirty(scene);
  }, { persistent: true, sprite });
  return false;
}

function placeSpriteBuilding(scene, row, col, key, options = {}) {
  options = applyBuildingGroundFit(scene, key, normalizeSpriteBuildingOptions(key, options));
  // Roadside furniture follows how built-up each street is (street-furniture.js).
  if (typeof scheduleStreetFurnitureRefresh === 'function') scheduleStreetFurnitureRefresh(scene, { delayMs: STREET_FURNITURE_GROWTH_REFRESH_MS, recomputeTraffic: false });
  const textureKey = getSpriteBuildingTextureKey(key);
  const footprintCols = options.footprintCols ?? 1;
  const footprintRows = options.footprintRows ?? 1;
  scheduleRoadParkingRefresh(scene, row, col, footprintCols, footprintRows);
  removeTreesInFootprint(scene, row, col, footprintCols, footprintRows);
  removeDebrisInFootprint(scene, row, col, footprintCols, footprintRows);
  const anchor = getBuildingAnchor(row, col, footprintCols, footprintRows, options.anchorMode);
  const elevOffset = getBuildingElevationOffset(row, col, footprintCols, footprintRows);
  const deferred = !scene.textures.exists(textureKey) && (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' || !!getFixedBuildingModelBySpriteKey(key)?.onDemand);
  const building = scene.add.image(
    anchor.x + scene.offsetX + (options.offsetX ?? 0),
    anchor.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET + elevOffset + (options.offsetY ?? 0),
    deferred ? getPendingBuildingTextureKey(scene, footprintCols, footprintRows) : textureKey,
  );
  if (deferred) {
    building.__artPending = true;
    building.__wantedTextureKey = textureKey;
    const model = getAllZoneModels().find(candidate => candidate.key === key) ?? getFixedBuildingModelBySpriteKey(key)
      ?? getFixedBuildingModelBySpriteKey(textureKey);
    if (model) requestZoneModelTexture(scene, { ...model, key: textureKey,
      path: model.logicalPath ? resolveModelAssetPath(model.logicalPath) : getFixedBuildingModelLoadPath(model) }, loaded => {
      if (!loaded || !building.active || building.__wantedTextureKey !== textureKey) return;
      building.__artPending = false;
      building.__wantedTextureKey = null;
      building.__dayTextureKey = null;
      building.setTexture(textureKey);
      building.renderTextureKey = textureKey;
      const next = applyBuildingGroundFit(scene, key, normalizeSpriteBuildingOptions(key, options));
      building.setOrigin(next.originX ?? 0.5, next.originY ?? 1);
      building.setScale(next.scaleX ?? next.scale ?? 1, next.scaleY ?? next.scale ?? 1);
      building.spriteOffsetX = next.offsetX ?? 0;
      building.spriteOffsetY = next.offsetY ?? 0;
      positionBuilding(scene, building);
      markBuildingNightArtDirty(scene);
      // in an odd map turn a 3x4 office wears its mirror (zone-mirror-art.js)
      if (typeof syncZoneMirrorArt === 'function') syncZoneMirrorArt(scene, building);
    }, { persistent: true, sprite: building });
  }
  addToRenderLayer(scene, building, 'objectLayer');
  building.setOrigin(options.originX ?? 0.5, options.originY ?? 1);
  if (options.scaleX || options.scaleY) {
    building.setScale(options.scaleX ?? options.scale ?? 1, options.scaleY ?? options.scale ?? 1);
  } else if (options.scale) {
    building.setScale(options.scale);
  }
  building.setDepth(getBuildingSpriteDepth(textureKey, anchor.y, footprintCols, footprintRows, elevOffset));
  sortRenderLayer(scene, 'objectLayer');
  building.setMask(scene.worldMask);
  ensureWorldMaskContainsBuilding(scene, building);
  building.mapRow = row;
  building.mapCol = col;
  building.logicalSpriteKey = key;
  building.modelLogicalPath = getBuildingModelLogicalPath(key);
  // Stable per-model identity for anything that must survive the model list
  // changing - `key` is a discovery-order index and shifts when files are
  // added or removed (see BUILDING_LIGHT_HERO_PROFILES). It must come from the
  // model being placed: placeHouseModel writes buildingData AFTER this call, so
  // reading the record here returns nothing on a fresh lot and the PREVIOUS
  // model's file when a lot redevelops.
  building.modelSourceFileName = options.sourceFileName
    ?? buildingData[getTileId(row, col)]?.sourceFileName
    ?? null;
  // Built after dark: wear the night art on the next lighting tick.
  markBuildingNightArtDirty(scene);
  building.renderTextureKey = textureKey;
  building.footprintCols = footprintCols;
  building.footprintRows = footprintRows;
  building.spriteOffsetX = options.offsetX ?? 0;
  building.spriteOffsetY = options.offsetY ?? 0;
  building.anchorMode = options.anchorMode;
  if (deferred) positionBuilding(scene, building);
  building.setInteractive({ useHandCursor: true });
  building.on('pointerdown', (pointer) => {
    if (typeof handleBuildingLightCalibrationPick === 'function'
      && handleBuildingLightCalibrationPick(scene, building)) {
      pointer.event?.stopPropagation();
      return;
    }
    if (typeof isVisualRouteCalibrationInputCaptured === 'function'
      && isVisualRouteCalibrationInputCaptured(scene)) return;
    // §10: in Transport Mode, clicking a depot opens its Depot window with
    // any tool active - except the bus-depot tool itself, whose click still
    // means "rotate this depot". Not from a finger: a phone's bus tools take
    // their taps through the touch controller, and its 車隊 row opens depots.
    if (
      typeof isTransportModeActive !== 'undefined' && isTransportModeActive
      && !(typeof isTouchUiProfile === 'function' && isTouchUiProfile())
      && selectedTool !== 'bus-depot'
      && buildingData[getTileId(building.mapRow, building.mapCol)]?.type === 'bus_depot'
      && typeof openTransportDepotWindowFor === 'function'
    ) {
      pointer.event?.stopPropagation();
      openTransportDepotWindowFor(getTileId(building.mapRow, building.mapCol));
      return;
    }
    if (selectedTool !== 'inspect') return;
    const record = buildingData[getTileId(building.mapRow, building.mapCol)];
    if (record?.type === 'legislative_council' && typeof openLegislativeWindow === 'function') {
      pointer.event?.stopPropagation();
      openLegislativeWindow();
    } else if (record?.type === 'stock_exchange' && typeof openStockExchangeWindow === 'function') {
      pointer.event?.stopPropagation();
      openStockExchangeWindow();
    }
  });

  getFootprintTiles(row, col, footprintCols, footprintRows).forEach(([tileRow, tileCol]) => {
    if (typeof destroyZoneOverlaySprite === 'function') {
      destroyZoneOverlaySprite(scene, tileRow, tileCol);
    }
    scene.buildingSprites.set(getTileId(tileRow, tileCol), building);
    // 起樓在同一地格會拆掉電線桿 (Norton 2026-12-08): the building carries the power on (power-lines.js)
    if (typeof removePowerLineAt === 'function') removePowerLineAt(scene, tileRow, tileCol);
  });
  // 起左樓就唔要電線 (Norton 2026-12-13): the line beside it too, where the buildings carry the power on
  if (typeof queuePowerLineTidyAround === 'function') queuePowerLineTidyAround(scene, row, col, footprintCols, footprintRows);
  if (typeof markNightRemoteDarknessDirty === 'function') markNightRemoteDarknessDirty(scene);
  // in an odd map turn a 3x4 office wears its mirror (zone-mirror-art.js)
  if (typeof syncZoneMirrorArt === 'function') syncZoneMirrorArt(scene, building);
  // 建築顯示: see-through or hidden from the start, when the setting says so (building-view.js)
  if (typeof applyBuildingViewOnPlace === 'function') applyBuildingViewOnPlace(scene, building);
  // a container port's module: its ground, its crane (port-estate-city.js)
  const portRecord = buildingData[getTileId(row, col)];
  if (portRecord?.portEstate && typeof syncPortEstateSprite === 'function') syncPortEstateSprite(scene, building, portRecord);
  invalidateBuildingCountCache();
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
}

// An oblong lot lying the other way from its model's (海洋中心, harbour-city.js; 立法局大樓, legislative-council.js) keeps the way it lies.
function getTurnedLot({ footprintCols, footprintRows }, lot) {
  return lot.footprintCols !== lot.footprintRows && footprintCols === lot.footprintRows && footprintRows === lot.footprintCols ? { footprintCols, footprintRows } : {};
}

function normalizeSpriteBuildingOptions(key, options = {}) {
  const houseModel = getHouseModelBySpriteKey(key);
  if (houseModel?.metadata) {
    return {
      ...options,
      footprintCols: houseModel.footprintCols ?? houseModel.metadata.footprintCols ?? options.footprintCols ?? 1,
      footprintRows: houseModel.footprintRows ?? houseModel.metadata.footprintRows ?? options.footprintRows ?? 1,
      ...houseModel.metadata,
    };
  }

  const commercialModel = getCommercialBuildingModelBySpriteKey(key);
  if (commercialModel?.metadata) {
    return {
      ...options,
      footprintCols: commercialModel.footprintCols ?? commercialModel.metadata.footprintCols ?? options.footprintCols ?? 1,
      footprintRows: commercialModel.footprintRows ?? commercialModel.metadata.footprintRows ?? options.footprintRows ?? 1,
      ...commercialModel.metadata,
    };
  }

  const industrialModel = getIndustrialBuildingModelBySpriteKey(key);
  if (industrialModel?.metadata) {
    return {
      ...options,
      footprintCols: industrialModel.footprintCols ?? industrialModel.metadata.footprintCols ?? options.footprintCols ?? 1,
      footprintRows: industrialModel.footprintRows ?? industrialModel.metadata.footprintRows ?? options.footprintRows ?? 1,
      ...industrialModel.metadata,
    };
  }

  if (isPowerPlantSpriteKey(key)) {
    const { type: buildingType, model } = getPowerPlantModelBySpriteKey(key);
    const metadata = model.legacy ? powerPlantLegacyModelMetadata[key] : powerPlantModelMetadata[buildingType];
    return {
      ...options,
      footprintCols: model?.footprintCols ?? metadata?.footprintCols ?? 2,
      footprintRows: model?.footprintRows ?? metadata?.footprintRows ?? 2,
      ...metadata,
    };
  }

  if (isServiceBuildingSpriteKey(key)) {
    const buildingType = getServiceBuildingTypeBySpriteKey(key);
    const model = getServiceBuildingModelBySpriteKey(key) ?? SERVICE_BUILDING_MODELS[buildingType];
    const metadata = serviceBuildingModelMetadata[key];
    const lot = {
      footprintCols: model?.footprintCols ?? metadata?.footprintCols ?? 2,
      footprintRows: model?.footprintRows ?? metadata?.footprintRows ?? 2,
    };
    return { ...options, ...lot, ...metadata, ...getTurnedLot(options, lot) };
  }

  if (isSpecialBuildingSpriteKey(key)) {
    const buildingType = getSpecialBuildingTypeBySpriteKey(key);
    const model = getSpecialBuildingModelBySpriteKey(key) ?? SPECIAL_BUILDING_MODELS[buildingType];
    const metadata = specialBuildingModelMetadata[key];
    const lot = {
      footprintCols: model?.footprintCols ?? metadata?.footprintCols ?? 1,
      footprintRows: model?.footprintRows ?? metadata?.footprintRows ?? 1,
    };
    return { ...options, ...lot, ...metadata, ...getTurnedLot(options, lot) };
  }

  if (HARBOR_MODELS[key]) {
    // a port built before the 6x6 lot keeps its 4x4 (the record says which)
    const legacy = options.footprintCols === LEGACY_HARBOR_FOOTPRINT && HARBOR_FOOTPRINT_COLS !== LEGACY_HARBOR_FOOTPRINT;
    return {
      ...options,
      footprintCols: legacy ? LEGACY_HARBOR_FOOTPRINT : HARBOR_FOOTPRINT_COLS,
      footprintRows: legacy ? LEGACY_HARBOR_FOOTPRINT : HARBOR_FOOTPRINT_ROWS,
      ...((legacy ? harborLegacyModelMetadata[key] : harborModelMetadata[key]) ?? {}),
    };
  }

  if (BUS_DEPOT_MODELS[key]) {
    return {
      ...options,
      footprintCols: BUS_DEPOT_FOOTPRINT_COLS,
      footprintRows: BUS_DEPOT_FOOTPRINT_ROWS,
      ...(busDepotModelMetadata[key] ?? {}),
    };
  }

  if (!isParkSpriteKey(key)) return options;

  const metadata = parkModelMetadata[key];
  if (metadata) return { ...options, ...metadata };

  const parkOption = getParkOptionBySpriteKey(key);
  return {
    ...options,
    footprintCols: parkOption?.footprintCols ?? (key === 'park_large' ? 3 : 1),
    footprintRows: parkOption?.footprintRows ?? (key === 'park_large' ? 3 : 1),
  };
}

function getHouseModelBySpriteKey(key) {
  return Object.values(houseModelSets).flat().find((model) => model.key === key) ?? null;
}

function getCommercialBuildingModelBySpriteKey(key) {
  return commercialBuildingModels.find((model) => model.key === key) ?? null;
}

function getIndustrialBuildingModelBySpriteKey(key) {
  return industrialBuildingModels.find((model) => model.key === key) ?? null;
}

function isParkSpriteKey(key) {
  return key === 'park_small'
    || key === 'park_large'
    || (typeof PARK_MODELS !== 'undefined' && !!PARK_MODELS[key])
    || PARK_OPTIONS.some((opt) => opt.spriteKey === key);
}

function isSportsGroundSpriteKey(key) {
  return SPORT_GROUND_OPTIONS.some((opt) => opt.spriteKey === key);
}

function isSportsGroundType(type) {
  return type === 'sports_ground_small' || type === 'sports_ground_large';
}

function isPowerPlantType(type) {
  return !!POWER_PLANT_MODELS[type];
}

function isPowerPlantSpriteKey(key) {
  return !!getPowerPlantModelBySpriteKey(key);
}

function getPowerPlantTypeBySpriteKey(key) {
  return getPowerPlantModelBySpriteKey(key)?.type;
}

function isSpecialBuildingSpriteKey(key) {
  return Object.keys(SPECIAL_BUILDING_MODELS)
    .flatMap(getAllSpecialBuildingModels)
    .some((model) => model.spriteKey === key);
}

function getSpecialBuildingTypeBySpriteKey(key) {
  return Object.keys(SPECIAL_BUILDING_MODELS)
    .find((type) => getAllSpecialBuildingModels(type).some((model) => model.spriteKey === key));
}

function getSpecialBuildingModelBySpriteKey(key) {
  return Object.keys(SPECIAL_BUILDING_MODELS)
    .flatMap(getAllSpecialBuildingModels)
    .find((model) => model.spriteKey === key) ?? null;
}

// Every fixed (non-zone) model keyed by its hand-authored sprite key, with the
// art path the night bake names its textures after.
function getFixedBuildingModelBySpriteKey(key) {
  if (!key) return null;
  return getPowerPlantModelBySpriteKey(key)?.model
    ?? getServiceBuildingModelBySpriteKey(key)
    ?? getSpecialBuildingModelBySpriteKey(key)
    ?? HARBOR_MODELS[key]
    ?? (typeof BUS_DEPOT_MODELS !== 'undefined' ? BUS_DEPOT_MODELS[key] : null)
    ?? (typeof PARK_MODELS !== 'undefined' ? PARK_MODELS[key] : null)
    ?? null;
}

function getSpriteBuildingTextureKey(key) {
  const powerModel = getPowerPlantModelBySpriteKey(key)?.model;
  if (powerModel) return getFixedBuildingTextureKey(powerModel);

  const serviceModel = getServiceBuildingModelBySpriteKey(key);
  if (serviceModel) return getFixedBuildingTextureKey(serviceModel);

  const specialModel = getSpecialBuildingModelBySpriteKey(key);
  if (specialModel) return getFixedBuildingTextureKey(specialModel);

  const harborModel = HARBOR_MODELS[key];
  return resolveCanonicalTextureKey(
    harborModel ? getFixedBuildingTextureKey(harborModel) : key,
  );
}

function isServiceBuildingSpriteKey(key) {
  return Object.keys(SERVICE_BUILDING_MODELS)
    .flatMap(getServiceBuildingModelsWithLegacy)
    .some((model) => model.spriteKey === key);
}

function getServiceBuildingTypeBySpriteKey(key) {
  return Object.keys(SERVICE_BUILDING_MODELS)
    .find((type) => getServiceBuildingModelsWithLegacy(type).some((model) => model.spriteKey === key));
}

function getServiceBuildingModelBySpriteKey(key) {
  return Object.keys(SERVICE_BUILDING_MODELS)
    .flatMap(getServiceBuildingModelsWithLegacy)
    .find((model) => model.spriteKey === key) ?? null;
}

function removeBuilding(scene, row, col, options = {}) {
  const tileId = getTileId(row, col);
  const building = scene.buildingSprites.get(tileId);
  if (!building) return false;
  if (typeof markNightRemoteDarknessDirty === 'function') markNightRemoteDarknessDirty(scene);
  if (typeof scheduleStreetFurnitureRefresh === 'function') scheduleStreetFurnitureRefresh(scene, { delayMs: STREET_FURNITURE_GROWTH_REFRESH_MS, recomputeTraffic: false });

  // Clean up simulation data keyed to anchor tile
  const anchorId = getTileId(building.mapRow, building.mapCol);
  const record   = buildingData[anchorId];
  scheduleRoadParkingRefresh(scene, building.mapRow, building.mapCol, building.footprintCols ?? 1, building.footprintRows ?? 1);
  const removedHarborSide = record?.type === HARBOR_BUILDING_TYPE && !record.portEstate
    ? getHarborRecordWaterSide(building.mapRow, building.mapCol, record)
    : '';
  if (record) {
    if (record.type === 'power_plant_coal' || record.type === 'power_plant_solar' || record.type === 'power_plant_nuclear') {
      powerSources.delete(anchorId);
    }
    delete buildingData[anchorId];
    // a 海事處 building gone: the promenade comes back on its tiles, its market or bay goes
    if (typeof isTyphoonShelterBuildingType === 'function' && isTyphoonShelterBuildingType(record.type)
      && typeof onTyphoonShelterBuildingsChanged === 'function') {
      setTimeout(() => onTyphoonShelterBuildingsChanged(scene), 0);
    }
    markPowerGridDirty();
    if (SERVICE_BUILDING_TYPES.has(record.type)) markServiceCoverageDirty();
    invalidateBuildingCountCache();
    if (record.type === 'bus_depot' && typeof markTransportNetworkDirty === 'function') {
      markTransportNetworkDirty();
    } else if (typeof markTransportDemandDirty === 'function') {
      markTransportDemandDirty();
    }
  }
  if (removedHarborSide) rebuildHarborFrontageTileCache();

  if (typeof releaseBuildingLightGlow === 'function') releaseBuildingLightGlow(scene, building);
  if (typeof removeBuildingSigns === 'function') removeBuildingSigns(scene, building);
  building.destroy();
  getFootprintTiles(
    building.mapRow,
    building.mapCol,
    building.footprintCols ?? 1,
    building.footprintRows ?? 1,
  ).forEach(([tileRow, tileCol]) => {
    scene.buildingSprites.delete(getTileId(tileRow, tileCol));
  });

  if (options.refreshInfrastructure !== false && typeof refreshInfrastructureEffects === 'function') {
    refreshInfrastructureEffects(scene);
  }
  if (removedHarborSide) {
    refreshHarborCoastTiles(scene, building.mapRow, building.mapCol, removedHarborSide);
  }
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  // 沙田馬場 is two halves: the other goes with it (racecourse.js)
  if (record?.type === 'racecourse' && record.racecoursePartner && typeof removeRacecoursePartner === 'function') {
    removeRacecoursePartner(scene, record.racecoursePartner, options);
  }
  // 信德中心 is three pieces: the other two go with it (shun-tak.js)
  if (record?.type === 'shun_tak_centre' && record.shunTakLot && typeof removeShunTakPieces === 'function') {
    removeShunTakPieces(scene, record.shunTakLot, options);
  }
  // 聖約翰座堂, 美利樓, 海濱大酒店: the rest of the lot (landmark-lots.js)
  if (record?.landmarkLot && typeof removeLandmarkLotPieces === 'function') {
    removeLandmarkLotPieces(scene, record.type, record.landmarkLot, options);
  }
  // 模組化貨櫃碼頭: with its gate, the port (port-estate-city.js)
  if (record?.portEstate && typeof onPortEstateModuleRemoved === 'function') onPortEstateModuleRemoved(scene, record, options);
  // 港澳碼頭: its other pieces, its pier and its lines (macau-terminal.js)
  if (record?.type === 'macau_terminal' && record.shunTakLot && typeof removeMacauTerminalPier === 'function') {
    removeShunTakPieces(scene, record.shunTakLot, options, 'macau_terminal');
    removeMacauTerminalPier(record.shunTakLot);
  }
  // 海港城's: all the pieces of the one building (harbour-city.js)
  if (record?.shunTakLot && typeof isHarbourCityType === 'function' && isHarbourCityType(record.type)) removeHarbourCity(scene, record, options);
  return true;
}

// N/E/S/W exposed edges, rotated into the camera's directions. Shared level
// edges carry continuous brick paving; only the perimeter gets stone coping.
function getEventGroundEdgeMask(records, row, col, heightOf, rotation = 0) {
  const height = heightOf(row, col);
  return [[-1,0],[0,1],[1,0],[0,-1]].reduce((mask,[dr,dc],dir) => {
    const neighbor = records[`${row+dr}:${col+dc}`];
    return neighbor?.type === 'event_ground' && heightOf(row+dr,col+dc) === height
      ? mask : mask | (1 << ((dir + rotation + 4) % 4));
  }, 0);
}

function syncEventGroundPavingSprite(scene, sprite) {
  const mask = getEventGroundEdgeMask(buildingData, sprite.mapRow, sprite.mapCol,
    (r,c) => heightMap[r]?.[c] ?? 0, typeof mapRotation === 'undefined' ? 0 : mapRotation);
  const key = mask === 15 ? 'event_ground' : `event_ground_edges${mask}`;
  const texture = resolveCanonicalTextureKey(key);
  if (sprite.renderTextureKey === texture) {
    if (!sprite.__artPending) sprite.__wantedTextureKey = null; // drop a swap that is no longer wanted
    return;
  }
  if (scene.textures.exists(texture)) {
    if (sprite.__artPending) return; // its own art is still arriving; re-synced when it lands
    sprite.setTexture(texture);
    sprite.renderTextureKey = texture;
    sprite.__dayTextureKey = null;
  } else if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && !sprite.__artPending) {
    // Edge variants are fetched on demand in the browser; this re-runs once it arrives.
    setFixedBuildingSpriteTexture(scene, sprite, key);
  }
}

function refreshEventGroundPaving(scene) {
  if (!scene?.buildingSprites) return;
  for (const sprite of new Set(scene.buildingSprites.values())) {
    if (sprite.logicalSpriteKey === 'event_ground') positionBuilding(scene, sprite);
  }
}

function positionBuilding(scene, building) {
  if (building.logicalSpriteKey === 'event_ground') syncEventGroundPavingSprite(scene, building);
  const footprintCols = building.footprintCols ?? 1;
  const footprintRows = building.footprintRows ?? 1;
  const anchor = getBuildingAnchor(
    building.mapRow,
    building.mapCol,
    footprintCols,
    footprintRows,
    building.anchorMode,
  );
  const elevOffset = getBuildingElevationOffset(building.mapRow, building.mapCol, footprintCols, footprintRows);
  if (building.__artPending) {
    // The stand-in is drawn to the lot itself, so it ignores the real art's
    // origin, scale and offsets until that art arrives.
    const pendingKey = getPendingBuildingTextureKey(scene, footprintCols, footprintRows);
    if (building.texture?.key !== pendingKey) building.setTexture(pendingKey);
    const { left, right } = getPendingBuildingEdges(footprintCols, footprintRows);
    building.setOrigin(left / (left + right), 1);
    building.setScale(1);
    building.setPosition(
      anchor.x + scene.offsetX,
      anchor.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET + elevOffset,
    );
    building.setDepth(getBuildingSortDepth(anchor.y, footprintCols, footprintRows, elevOffset));
    return;
  }
  building.setPosition(
    anchor.x + scene.offsetX + (building.spriteOffsetX ?? 0),
    anchor.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET + elevOffset + (building.spriteOffsetY ?? 0),
  );
  // (a container port's layers: port-estate-city.js)
  building.setDepth(building.portLayer ? getPortEstatePartDepth(building, anchor.y, footprintCols, footprintRows, elevOffset)
    : getBuildingSpriteDepth(building.texture?.key, anchor.y, footprintCols, footprintRows, elevOffset));
}

function canPlaceBuilding(row, col) {
  return [GROUND, DIRT, HILL].includes(mapData[row][col]) && !isSlopeTile(row, col)
    // nor under a 天橋 (road-flyovers.js: its deck keeps the ground under it)
    && !(typeof isBridgeTile === 'function' && isBridgeTile(row, col))
    // nor on a 海濱步道 (promenade.js): the bulldozer takes it up first
    && !(typeof isPromenadeTile === 'function' && isPromenadeTile(row, col))
    // nor on a 海底隧道 portal (undersea-tunnel.js)
    && !(typeof isUnderseaTunnelTile === 'function' && isUnderseaTunnelTile(row, col))
    // nor on a 地鐵站 entrance (metro.js)
    && !(typeof isMetroStationTile === 'function' && isMetroStationTile(row, col))
    // nor on 地鐵路軌 or under a viaduct (metro-surface.js) - over a tunnel is fine
    && !(typeof metroTrackGroundUse === 'function' && (metroTrackGroundUse(row, col) || 'none') !== 'none')
    // nor on 輕鐵路軌 or under its viaduct (light-rail.js)
    && !(typeof lightRailGroundUse === 'function' && lightRailGroundUse(row, col))
    // nor under the 港澳碼頭's glazed way (macau-terminal.js)
    && !(typeof isMacauTerminalWayTile === 'function' && isMacauTerminalWayTile(row, col));
}

function canPlaceBuildingFootprint(row, col, footprintCols = 1, footprintRows = 1) {
  return getFootprintTiles(row, col, footprintCols, footprintRows).every(([tileRow, tileCol]) => (
    isInsideMap(tileRow, tileCol)
    && canPlaceBuilding(tileRow, tileCol)
    && mapData[tileRow][tileCol] !== ROAD
    && !isBridgeTile(tileRow, tileCol)
    && !activeScene?.buildingSprites?.has(getTileId(tileRow, tileCol))
    && !buildingData[getTileId(tileRow, tileCol)]
    && !(typeof hasDistrictSignAt === 'function' && hasDistrictSignAt(tileRow, tileCol))
  ));
}

function removeBuildingsInFootprint(scene, row, col, footprintCols = 1, footprintRows = 1) {
  const buildings = new Set();
  getFootprintTiles(row, col, footprintCols, footprintRows).forEach(([tileRow, tileCol]) => {
    const building = scene.buildingSprites.get(getTileId(tileRow, tileCol));
    if (building) buildings.add(building);
  });

  buildings.forEach((building) => {
    removeBuilding(scene, building.mapRow, building.mapCol);
  });
}

function getBuildingAnchor(row, col, footprintCols = 1, footprintRows = 1, anchorMode = 'bottom') {
  // The building sprite's origin is (0.5, 1): its base sits at the visually
  // lowest tile of the footprint (maximum screen-Y vertex of the isometric
  // diamond).  Which logical corner that is depends on the current view rotation:
  //
  //  Rotation 0 → bottom-right logical corner (row+rows-1, col+cols-1)
  //  Rotation 1 → top-right  logical corner   (row,        col+cols-1)
  //  Rotation 2 → top-left   logical corner   (row,        col       )
  //  Rotation 3 → bottom-left logical corner  (row+rows-1, col       )
  //
  // Proof: screen-Y = (vizCol + vizRow) × HH.  Maximising vizCol+vizRow for
  // each rotation formula gives the table above.
  let anchorRow, anchorCol;
  switch (mapRotation) {
    case 1:  anchorRow = row;                     anchorCol = col + footprintCols - 1; break;
    case 2:  anchorRow = row;                     anchorCol = col;                     break;
    case 3:  anchorRow = row + footprintRows - 1; anchorCol = col;                     break;
    default: anchorRow = row + footprintRows - 1; anchorCol = col + footprintCols - 1; break;
  }
  return isoToScreen(anchorCol, anchorRow);
}

// A building that is only ground - the loading bay's open lot - sorts with the roads, under every
// vehicle and prop standing on it, instead of over those on its back half.
const FLAT_GROUND_BUILDING_TEXTURE = /^(fish_loading_bay_2x2(_m)?|event_ground(?:_edges\d+)?)(__night.*)?$/;
function getBuildingSpriteDepth(textureKey, anchorY, footprintCols = 1, footprintRows = 1, elevOffset = 0) {
  if (FLAT_GROUND_BUILDING_TEXTURE.test(String(textureKey || ''))) return getWorldDepth('road', anchorY + TILE_HEIGHT + elevOffset);
  return getBuildingSortDepth(anchorY, footprintCols, footprintRows, elevOffset);
}

function getBuildingSortDepth(anchorY, footprintCols = 1, footprintRows = 1, elevOffset = 0) {
  const footprintDepthBias = Math.max(0, (footprintCols + footprintRows - 2) * (TILE_HEIGHT / 4));
  return getWorldDepth('object', anchorY + TILE_HEIGHT + elevOffset - footprintDepthBias);
}

function getFootprintScreenWidth(footprintCols = 1, footprintRows = 1) {
  return (footprintCols + footprintRows) * (TILE_WIDTH / 2);
}
