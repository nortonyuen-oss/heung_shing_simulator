// 擺放前嘅半透明樓 (Norton 2027-01-02: 「最好有個半透明樓宇等知道擺好之後係咩樣」)
//
// While a building's tool is in hand its picture stands over the tiles it would take, half transparent: the very model that a press
// would put up, turned as it would be, reddish where it may not go. The pieces of a building in several pictures all show. Only the
// picture seen is fetched, and one fetched for this alone is let go with the tool.

const PLACEMENT_GHOST_ALPHA = 0.64;
const PLACEMENT_GHOST_BLOCKED = Object.freeze({ alpha: 0.5, tint: 0xff7a70 });
const PLACEMENT_GHOST_MARINE = Object.freeze(['fish_market', 'seafood_restaurant', 'yacht_club', 'gold_coast_hotel']);
let placementGhostPick = null;              // { type, model }: the model the next one put up will have, where there is a choice
const placementGhostFetched = new Set();    // the textures fetched for a ghost alone

// The model shown for the tool in hand on the computer, and then built (tools.js placeInfraBuilding). A phone's draft has its own.
function getPlacementGhostModel(type) {
  if (placementGhostPick?.type !== type) placementGhostPick = { type, model: selectInfraPlacementModel(type) };
  return placementGhostPick.model;
}

function takePlacementGhostModel(type) {
  const model = placementGhostPick?.type === type ? placementGhostPick.model : null;
  placementGhostPick = null;
  return model;
}

// The pictures of a building of this type at (row, col): [{ key, row, col, cols, rows }]. `quote`: getInfraPlacementQuote's, or a standing
// one's turn (landmark-facing.js).
function getPlacementGhostPieces(type, row, col, model, quote) {
  const plain = (key, at = [row, col]) => [{ key, row: at[0], col: at[1], cols: quote.footprintCols, rows: quote.footprintRows }];
  const pieces = (list, keyOf) => list.map(([r, c, cols = 4, rows = 4], i) => ({ key: keyOf(i + 1), row: r, col: c, cols, rows }));
  if (type === 'shun_tak_centre') {
    const facing = quote.facing || getShunTakPlan(row, col).facing;
    return pieces(getShunTakPieces(row, col, facing), (part) => getShunTakArtKey(facing, part));
  }
  if (isLandmarkLotType(type)) {
    const facing = quote.facing || getLandmarkLotPlan(type, row, col).facing;
    return pieces(getLandmarkLotPieces(type, row, col, facing).map((p) => [p.row, p.col, p.size, p.size]), (part) => getLandmarkLotArtKey(type, facing, part));
  }
  if (type === 'macau_terminal' || isHarbourCityType(type)) {
    const { site } = quote;
    if (!SHUN_TAK_DIRS[site?.facing] || !Number.isInteger(site.row)) return [];
    return pieces(type === 'macau_terminal' ? getMacauTerminalPieces(site.row, site.col, site.facing) : getHarbourCityPieces(type, site.row, site.col, site.facing),
      (part) => getShunTakArtKey(site.facing, part, type));
  }
  if (type === 'racecourse') {
    const halves = getRacecourseHalves(row, col, quote.footprintCols, quote.footprintRows);
    const art = getRacecourseHalfArt(...halves[0], ...halves[1]);
    return halves.map(([r, c], i) => ({ key: art[i], row: r, col: c, cols: RACECOURSE_HALF_TILES, rows: RACECOURSE_HALF_TILES }));
  }
  if (!model?.spriteKey) return [];
  if (isLandmarkFacingType(type)) return quote.facing ? plain(getLandmarkViewKey(type, model.spriteKey, quote.facing)) : [];
  if (type === 'cruise_terminal') return plain(getCruiseTerminalFacingKey(rotateDirection(getCruiseTerminalCoastSide(row, col), mapRotation)));
  if (PLACEMENT_GHOST_MARINE.includes(type)) {
    const sea = getTyphoonShelterSeaSide(row, col, (r, c) => isInsideMap(r, c) && mapData[r][c] === WATER);
    return plain(getTyphoonShelterFacingKey(model.spriteKey, sea ? getTyphoonShelterScreenFacing(sea, mapRotation) : null, !!SPECIAL_BUILDING_MIRROR_MODELS[model.spriteKey]));
  }
  return plain((SPECIAL_BUILDING_ROTATION_MODELS[type] && getSpecialBuildingRotationModel(type, mapRotation)?.spriteKey) || model.spriteKey);
}

function getPlacementGhostOptions(key) {
  return getShunTakRecordArt(key).opts ?? busDepotModelMetadata[key] ?? parkModelMetadata[key]
    ?? powerPlantModelMetadata[getPowerPlantModelBySpriteKey(key)?.type] ?? getFixedBuildingModelBySpriteKey(key) ?? {};
}

// Shows these pieces; one whose picture is not in yet comes when it is.
function showPlacementGhost(scene, pieces, ok = true) {
  const ghosts = scene.placementGhosts || (scene.placementGhosts = []);
  scene.placementGhostShown = { pieces, ok };
  const nightTint = scene.__nightBakedTint ?? 0xffffff;
  pieces.forEach((piece, i) => {
    const { key, row, col, cols, rows } = piece;
    const textureKey = getSpriteBuildingTextureKey(key);
    if (!ghosts[i]) {
      ghosts[i] = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
      addToRenderLayer(scene, ghosts[i], 'effectLayer');
    }
    const ghost = ghosts[i];
    if (!scene.textures.exists(textureKey)) {
      ghost.setVisible(false);
      fetchPlacementGhostArt(scene, key, textureKey, ghost);
      return;
    }
    const fit = applyBuildingGroundFit(scene, key, normalizeSpriteBuildingOptions(key, { ...getPlacementGhostOptions(key), footprintCols: cols, footprintRows: rows }));
    const anchor = getBuildingAnchor(row, col, cols, rows, fit.anchorMode);
    ghost.setTexture(textureKey)
      .setPosition(anchor.x + scene.offsetX + (fit.offsetX ?? 0),
        anchor.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET + getBuildingElevationOffset(row, col, cols, rows) + (fit.offsetY ?? 0))
      .setOrigin(fit.originX ?? 0.5, fit.originY ?? 1)
      .setScale(fit.scaleX ?? fit.scale ?? 1, fit.scaleY ?? fit.scale ?? 1)
      .setAlpha(ok ? PLACEMENT_GHOST_ALPHA : PLACEMENT_GHOST_BLOCKED.alpha)
      .setTint(ok ? nightTint : PLACEMENT_GHOST_BLOCKED.tint)
      .setDepth(getPreviewOverlayDepth() + 0.1 + anchor.y * 1e-6)      // over the guide, the nearer piece over the farther
      .setVisible(true);
  });
  for (let i = pieces.length; i < ghosts.length; i += 1) ghosts[i].setVisible(false);
}

function fetchPlacementGhostArt(scene, key, textureKey, sprite) {
  const model = getFixedBuildingModelBySpriteKey(key) ?? getFixedBuildingModelBySpriteKey(textureKey);
  if (!model || typeof requestZoneModelTexture !== 'function') return;
  placementGhostFetched.add(textureKey);
  requestZoneModelTexture(scene, { key: textureKey, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
    const shown = scene.placementGhostShown;
    if (loaded && shown?.pieces.some((piece) => piece.key === key)) showPlacementGhost(scene, shown.pieces, shown.ok);
  }, { sprite });
}

function hidePlacementGhost(scene) {
  if (!scene?.placementGhostShown) return;
  scene.placementGhostShown = null;
  scene.placementGhosts.forEach((ghost) => ghost.setVisible(false));
}

// Each time the guide under the pointer is drawn (placement-previews.js): the building in hand there.
function syncPlacementGhost(scene, tile) {
  const type = TOUCH_BUILDING_TYPES[selectedTool];
  if (!tile || !(scene.buildingGuideGraphic?.commandBuffer?.length)) { hidePlacementGhost(scene); return; }
  if (selectedTool === 'bus-depot') {
    const quote = getBusDepotPlacementQuote(scene, tile.row, tile.col);
    showPlacementGhost(scene, getBusDepotGhostPieces(quote, tile), quote.ok);
    return;
  }
  if (selectedTool === 'park' || selectedTool === 'sports-ground') {
    const option = selectedTool === 'park' ? getSelectedParkOption() : getSelectedSportsGroundOption();
    showPlacementGhost(scene, getParkGhostPieces(option, tile.row, tile.col), canPlaceBuildingFootprint(tile.row, tile.col, option.footprintCols, option.footprintRows));
    return;
  }
  if (!type || type === HARBOR_BUILDING_TYPE) { hidePlacementGhost(scene); return; }
  const model = getPlacementGhostModel(type);
  const standing = isTurnableLandmark(type) ? getStandingLandmarkTurnPlan(scene, tile.row, tile.col, type) : null;
  showInfraGhost(scene, type, tile, model, standing ?? getInfraPlacementQuote(tile.row, tile.col, type, model));
}

function showInfraGhost(scene, type, { row, col }, model, quote) {
  const turns = quote.turns;
  const pieces = turns
    ? getPlacementGhostPieces(type, turns.row, turns.col, { spriteKey: turns.record.spriteKey }, { ...quote, facing: quote.front.facing })
    : getPlacementGhostPieces(type, row, col, model, quote);
  showPlacementGhost(scene, pieces, quote.ok);
}

function getBusDepotGhostPieces(quote, { row, col }, side = getBusDepotRawSideForCorner('ll')) {
  return [{ key: getBusDepotVisualKey(quote.rawSide || side), row: quote.row ?? row, col: quote.col ?? col, cols: BUS_DEPOT_FOOTPRINT_COLS, rows: BUS_DEPOT_FOOTPRINT_ROWS }];
}

function getParkGhostPieces(option, row, col) {
  return option?.spriteKey ? [{ key: option.spriteKey, row, col, cols: option.footprintCols ?? 1, rows: option.footprintRows ?? 1 }] : [];
}

// A phone's draft (placement-previews.js drawTouchPlacementPreview).
function syncTouchPlacementGhost(scene, draft) {
  const { start, plan } = draft;
  const type = TOUCH_BUILDING_TYPES[draft.tool];
  if (draft.tool === 'bus-depot') showPlacementGhost(scene, getBusDepotGhostPieces(plan, start, draft.options.depotSide), plan.ok);
  else if (draft.tool === 'park' || draft.tool === 'sports-ground') {
    showPlacementGhost(scene, getParkGhostPieces(getTouchRecreationOptions(draft.tool).find((option) => option.id === draft.options.variant), start.row, start.col), plan.ok);
  } else if (type && type !== HARBOR_BUILDING_TYPE) showInfraGhost(scene, type, start, draft.options.model, plan);
  else hidePlacementGhost(scene);
}

// Each frame: away with it once the guide is wiped; and, its tool put down, the art that nothing else wears.
function updatePlacementGhost(scene) {
  if (scene?.placementGhostShown && !scene.buildingGuideGraphic?.commandBuffer?.length) hidePlacementGhost(scene);
  if (!placementGhostFetched.size || scene?.placementGhostShown) return;
  const type = TOUCH_BUILDING_TYPES[selectedTool];
  if (type || selectedTool === 'bus-depot' || selectedTool === 'park' || selectedTool === 'sports-ground') return;
  placementGhostPick = null;
  const worn = new Set();
  new Set(scene.buildingSprites.values()).forEach((sprite) => {
    [sprite.texture?.key, sprite.renderTextureKey, sprite.__wantedTextureKey, sprite.__dayTextureKey, sprite.logicalSpriteKey].forEach((key) => key && worn.add(key));
  });
  (scene.placementGhosts || []).forEach((ghost) => ghost.setTexture('__DEFAULT'));
  placementGhostFetched.forEach((key) => { if (!worn.has(key) && scene.textures.exists(key)) scene.textures.remove(key); });
  placementGhostFetched.clear();
}

if (typeof module !== 'undefined') module.exports = { PLACEMENT_GHOST_ALPHA };
