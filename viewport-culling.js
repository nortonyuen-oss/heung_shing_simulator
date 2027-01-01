// Viewport culling: which terrain tiles and sprites are inside the padded camera view,
// so a dense city only keeps on-screen objects active. Split out of main.js.

function getCameraWorldViewRect(camera) {
  const zoom = Math.max(0.0001, Number(camera?.zoom) || 1);
  const width = Math.max(0, Number(camera?.width) || 0) / zoom;
  const height = Math.max(0, Number(camera?.height) || 0) / zoom;
  const originX = Number.isFinite(camera?.originX) ? camera.originX : 0.5;
  const originY = Number.isFinite(camera?.originY) ? camera.originY : 0.5;
  return {
    x: (Number(camera?.scrollX) || 0) + (Number(camera?.width) || 0) * originX - width * originX,
    y: (Number(camera?.scrollY) || 0) + (Number(camera?.height) || 0) * originY - height * originY,
    width,
    height,
  };
}

// The view stays over the map (Norton 2026-12-05: 「限制唔好 view 到去太遠既地圖邊緣…只限菱形實際位置」):
// the camera's centre is kept on the map's diamond as drawn, whichever way it is turned - at an edge
// half the view shows the scenery past it (區域景觀延伸), never more. Run before every culling pass,
// so a drag, the wheel, a pinch, the keys or a jump all meet the same edge. True when it moved.
function clampCameraToMapDiamond(scene, camera = scene?.cameras?.main) {
  if (!camera || typeof ORIGIN_X !== 'number' || typeof MAP_WIDTH !== 'number' || !(MAP_WIDTH > 0) || !(MAP_HEIGHT > 0)) return false;
  const turned = (typeof mapRotation === 'number' ? mapRotation : 0) % 2 === 1;
  const cols = turned ? MAP_HEIGHT : MAP_WIDTH;
  const rows = turned ? MAP_WIDTH : MAP_HEIGHT;
  const centreX = (Number(camera.scrollX) || 0) + (Number(camera.width) || 0) * (Number.isFinite(camera.originX) ? camera.originX : 0.5);
  const centreY = (Number(camera.scrollY) || 0) + (Number(camera.height) || 0) * (Number.isFinite(camera.originY) ? camera.originY : 0.5);
  // the centre on the tiles' top faces, in the turned map's tile space (isoToScreen backwards)
  const left = ORIGIN_X + (scene?.offsetX || 0);
  const top = (scene?.offsetY || 0) - TILE_IMAGE_HEIGHT;
  const a = (centreX - left) / (TILE_WIDTH / 2);
  const b = (centreY - top) / (TILE_HEIGHT / 2);
  const u = (a + b) / 2;
  const v = (b - a) / 2;
  const clampedU = Math.max(0, Math.min(cols, u));
  const clampedV = Math.max(0, Math.min(rows, v));
  if (clampedU === u && clampedV === v) return false;
  camera.scrollX += left + (clampedU - clampedV) * (TILE_WIDTH / 2) - centreX;
  camera.scrollY += top + (clampedU + clampedV) * (TILE_HEIGHT / 2) - centreY;
  return true;
}

function setTerrainSpriteViewportActive(tile, active, scene = null) {
  if (!tile) return;
  if (active) {
    if (!tile.displayList && typeof tile.addToDisplayList === 'function') {
      tile.addToDisplayList();
    }
    tile.setVisible?.(true);
    if (scene && typeof syncVehicleTrackerObjectCameraFilters === 'function') {
      syncVehicleTrackerObjectCameraFilters(scene, tile);
    }
    return;
  }
  tile.setVisible?.(false);
  if (tile.displayList && typeof tile.removeFromDisplayList === 'function') {
    tile.removeFromDisplayList();
  }
}

// Phaser's addToDisplayList scans the whole list twice (exists, then add) and
// removeFromDisplayList scans and splices it, per object: the ~2,000 tiles a zoom
// step brings in or drops, through a ~12,000-object list, held that frame for
// 30-60 ms. Tiles come and go in batches, so they are pushed onto (or filtered out
// of) the list in one pass with the same bookkeeping - the object's displayList,
// both scenes' events, a depth sort (the adaptive sort merges the pushed ones into
// place, render-performance.js).
function setTerrainSpritesViewportActive(scene, tiles, active) {
  const displayList = scene?.children;
  const events = typeof Phaser !== 'undefined' ? Phaser : null;
  if (!tiles.length) return;
  if (!Array.isArray(displayList?.list) || !events?.GameObjects?.Events || !events.Scenes?.Events) {
    tiles.forEach((tile) => setTerrainSpriteViewportActive(tile, active, scene));
    return;
  }
  const objectEvent = active ? events.GameObjects.Events.ADDED_TO_SCENE : events.GameObjects.Events.REMOVED_FROM_SCENE;
  const sceneEvent = active ? events.Scenes.Events.ADDED_TO_SCENE : events.Scenes.Events.REMOVED_FROM_SCENE;
  const changed = [];
  if (active) {
    const moved = displayList.__depthMoved;
    for (const tile of tiles) {
      if (!tile) continue;
      tile.setVisible?.(true);
      if (typeof syncVehicleTrackerObjectCameraFilters === 'function') syncVehicleTrackerObjectCameraFilters(scene, tile);
      if (tile.displayList) continue;
      tile.displayList = displayList;
      displayList.list.push(tile);
      if (moved) moved.add(tile);
      changed.push(tile);
    }
  } else {
    const leaving = new Set();
    for (const tile of tiles) {
      if (!tile) continue;
      tile.setVisible?.(false);
      if (tile.displayList === displayList) leaving.add(tile);
    }
    if (leaving.size) {
      const list = displayList.list;
      let write = 0;
      for (let read = 0; read < list.length; read++) {
        const item = list[read];
        if (leaving.has(item)) changed.push(item);
        else list[write++] = item;
      }
      list.length = write;
      changed.forEach((tile) => { tile.displayList = null; });
    }
  }
  if (!changed.length) return;
  displayList.queueDepthSort();
  for (const tile of changed) {
    tile.emit?.(objectEvent, tile, scene);
    displayList.events?.emit?.(sceneEvent, tile, scene);
  }
}

function getTerrainViewportLogicalRange(scene, bounds) {
  const corners = [
    worldToLogicalPoint(scene, bounds.minX, bounds.minY),
    worldToLogicalPoint(scene, bounds.maxX, bounds.minY),
    worldToLogicalPoint(scene, bounds.minX, bounds.maxY),
    worldToLogicalPoint(scene, bounds.maxX, bounds.maxY),
  ];
  const cols = corners.map((point) => Number(point?.x)).filter(Number.isFinite);
  const rows = corners.map((point) => Number(point?.y)).filter(Number.isFinite);
  if (!cols.length || !rows.length) {
    return { minRow: 0, maxRow: MAP_HEIGHT - 1, minCol: 0, maxCol: MAP_WIDTH - 1 };
  }
  // The corner conversion encloses tile anchors. Keep a small logical margin
  // for tall hill faces and antialiased edges before applying the exact world
  // bounds test below.
  const margin = 3;
  return {
    minRow: Math.max(0, Math.floor(Math.min(...rows)) - margin),
    maxRow: Math.min(MAP_HEIGHT - 1, Math.ceil(Math.max(...rows)) + margin),
    minCol: Math.max(0, Math.floor(Math.min(...cols)) - margin),
    maxCol: Math.min(MAP_WIDTH - 1, Math.ceil(Math.max(...cols)) + margin),
  };
}

function getActiveWorldViewportCameras(scene) {
  const cameras = [scene?.cameras?.main];
  if (typeof getVehicleTrackerCullCameras === 'function') {
    cameras.push(...getVehicleTrackerCullCameras(scene));
  }
  return cameras.filter((camera, index, list) => camera && list.indexOf(camera) === index);
}

function getPaddedWorldViewportBounds(camera, padX, padY) {
  const view = getCameraWorldViewRect(camera);
  return {
    view,
    minX: view.x - padX,
    maxX: view.x + view.width + padX,
    minY: view.y - padY,
    maxY: view.y + view.height + padY,
  };
}

// ── What the main camera draws ────────────────────────────────────────────────
// The padded bounds keep a sprite listed and visible by its anchor point - for the tracker cameras,
// and wide enough that a tall picture anchored off screen still shows. But Phaser 3.60 transforms
// and batches every visible object each frame, on screen or not, making garbage as it goes: at
// 屯門's zoom 0.43 on a phone, 1,614 of the 3,633 objects drawn were wholly off screen (Norton
// 2026-11-29, 8x 閃退). So the main camera skips (cameraFilter) any whose picture - its display box
// from its origin (a turned one, the circle its diagonal sweeps) - lies wholly outside its view and a
// tile more (the camera moves up to a tile between passes, culled again at each tile it crosses).
// An object without a plain box (a container, a strip-culled picture, one not yet given its art)
// keeps the anchor test.
const MAIN_CAMERA_DRAW_MARGIN_TILES = 1.1;
const MAIN_CAMERA_DRAW_REFRESH_MS = 750;
// sprites their own systems show and hide (the 地底 view, a station's lights...): only kept from the
// main camera when off screen, their visibility left alone
// the maps updateSpriteViewportCulling culls
const MAIN_CAMERA_CULLED_MAPS = Object.freeze([
  'buildingSprites', 'treeSprites', 'debrisSprites', 'busStopSprites', 'trafficSignalSprites', 'streetLampSprites',
  'bridgeParapetSprites', 'roadMedianStripSprites', 'roadMedianRailSprites', 'roadMedianTreeSprites',
  'roadMedianPlanterSprites', 'overheadSignFrameSprites', 'overheadSignFaceSprites', 'pedestrianRailingSprites',
  'streetFurnitureSprites', 'promenadePropSprites', 'zoneOverlays', 'buildingViewTiles', 'powerLineSprites', 'powerLineLightSprites', 'bridgeSprites',
  'districtSignSprites', 'typhoonShelterObjects', 'festivalSprites', 'dragonBoatSprites', 'bunHillSprites',
  'streetFoodSprites', 'festivalVisitorSprites',
]);
const MAIN_CAMERA_FILTER_ONLY_MAPS = Object.freeze([
  'lightRailTrackSprites', 'lightRailPierSprites', 'lightRailStationSprites',
  'metroTrackSprites', 'metroPierSprites', 'metroPortalFronts', 'metroPlatformSprites', 'metroUnderSprites',
]);

function getMainCameraDrawBounds(camera) {
  const view = getCameraWorldViewRect(camera);
  const mx = TILE_WIDTH * MAIN_CAMERA_DRAW_MARGIN_TILES;
  const my = TILE_IMAGE_HEIGHT * MAIN_CAMERA_DRAW_MARGIN_TILES;
  return { minX: view.x - mx, maxX: view.x + view.width + mx, minY: view.y - my, maxY: view.y + view.height + my };
}

// false only when the object's picture lies wholly outside `draw` (or, with no plain box, its
// anchor outside `padded`)
function objectMayDrawIn(object, draw, padded) {
  const key = object.texture?.key;
  const w = Math.abs(Number(object.displayWidth)), h = Math.abs(Number(object.displayHeight));
  if (object.type === 'Container' || object.__cullX != null || object.parentContainer
    || !(w > 0) || !(h > 0) || !key || key === '__MISSING' || key === '__DEFAULT'
    || (object.scrollFactorX ?? 1) !== 1 || (object.scrollFactorY ?? 1) !== 1) {
    return !padded || isPointWithinCullBounds(object.__cullX ?? object.x, object.__cullY ?? object.y, padded);
  }
  let left, right, top, bottom;
  if (object.rotation) {
    // (turned - a 懸索橋's cables: no corner is further from the origin than the diagonal)
    const r = Math.hypot(w, h);
    left = object.x - r; right = object.x + r; top = object.y - r; bottom = object.y + r;
  } else {
    // (a flip mirrors the picture about its origin)
    const ox = object.originX ?? 0.5, oy = object.originY ?? 0.5;
    left = object.x - (object.flipX ? 1 - ox : ox) * w;
    top = object.y - (object.flipY ? 1 - oy : oy) * h;
    right = left + w;
    bottom = top + h;
  }
  return right >= draw.minX && left <= draw.maxX && bottom >= draw.minY && top <= draw.maxY;
}

function setMainCameraDraws(object, camera, draws) {
  if (draws) object.cameraFilter &= ~camera.id;
  else object.cameraFilter |= camera.id;
}

// each drawable object a sprite map holds (the shapes cullSpriteMapEntries walks)
function forEachSpriteMapObject(map, fn) {
  if (!map?.size) return;
  const one = (object) => { if (object && typeof object.setVisible === 'function') fn(object); };
  for (const value of map.values()) {
    if (!value) continue;
    if (Array.isArray(value)) { for (const object of value) one(object); }
    else if (typeof value.setVisible === 'function') one(value);
    else if (value.sprite) one(value.sprite);
    else if (value.body || value.top) {
      one(value.body); one(value.side); one(value.top);
      if (Array.isArray(value.extra)) value.extra.forEach(one);
    }
  }
}

// The main camera's filter on everything culled or listed above; `padded` is the anchor-point bounds
// the sprites were culled with.
function refreshMainCameraDrawFilter(scene, padded = null) {
  const camera = scene?.cameras?.main;
  if (!camera || !Number.isFinite(camera.id)) return;
  const draw = getMainCameraDrawBounds(camera);
  const pad = padded || getPaddedWorldViewportBounds(camera, TILE_WIDTH * 6,
    TILE_IMAGE_HEIGHT * 6 + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS + TILE_HEIGHT * 4);
  // (a hidden one is let draw: shown again later, it is drawn until a pass finds it off screen)
  const apply = (object) => setMainCameraDraws(object, camera, !object.visible || objectMayDrawIn(object, draw, pad));
  MAIN_CAMERA_CULLED_MAPS.forEach((name) => forEachSpriteMapObject(scene[name], apply));
  MAIN_CAMERA_FILTER_ONLY_MAPS.forEach((name) => forEachSpriteMapObject(scene[name], apply));
  // and the terrain tiles listed (some only for a tracker camera)
  if (scene.activeTerrainSpriteIds instanceof Set && typeof getTileSprite === 'function') {
    const terrainPad = getPaddedWorldViewportBounds(camera, TILE_WIDTH * 2, TILE_IMAGE_HEIGHT + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS + TILE_HEIGHT);
    for (const id of scene.activeTerrainSpriteIds) {
      const tile = getTileSprite(scene, Math.floor(id / MAP_WIDTH), id % MAP_WIDTH);
      if (tile) setMainCameraDraws(tile, camera, !scene.groundFarView && objectMayDrawIn(tile, draw, terrainPad));
    }
  }
  scene.__mainCameraDrawFilterAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function updateTerrainViewportCulling(scene, force = false) {
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) {
    const cameras = getActiveWorldViewportCameras(scene);
    updateSpriteViewportCulling(scene, cameras.map(camera => getPaddedWorldViewportBounds(camera, TILE_WIDTH * 6, TILE_IMAGE_HEIGHT * 6)));
    return;
  }
  const camera = scene?.cameras?.main;
  if (
    !camera
    // Existence, not emptiness: a lazy-world map (香港全境) starts with zero sprites and relies
    // on this very function (via ensureTileSprite below) to create the first ones.
    || !(scene?.tileSprites instanceof Map)
    || (scene.scene?.isVisible && !scene.scene.isVisible())
  ) {
    return;
  }
  clampCameraToMapDiamond(scene, camera);

  // Phaser's cached camera.worldView can lag behind direct scrollX/scrollY
  // changes until pre-render. Derive views from live camera properties. The
  // active set is a union of small per-camera regions, never one giant box
  // spanning the (possibly distant) main and tracker cameras.
  const viewportCameras = getActiveWorldViewportCameras(scene);
  const views = viewportCameras.map(getCameraWorldViewRect);
  const cacheKey = views.map((view) => [
    Math.floor(view.x / TILE_WIDTH),
    Math.floor(view.y / TILE_IMAGE_HEIGHT),
    Math.ceil((view.x + view.width) / TILE_WIDTH),
    Math.ceil((view.y + view.height) / TILE_IMAGE_HEIGHT),
  ].join(':')).join('|');
  if (!force && scene.terrainViewportCacheKey === cacheKey) {
    // (a still camera: what moved or was given its art since the last pass, now and then)
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (scene.__mainCameraDrawFilterAt ?? -Infinity) > MAIN_CAMERA_DRAW_REFRESH_MS) refreshMainCameraDrawFilter(scene);
    return;
  }
  scene.terrainViewportCacheKey = cacheKey;
  const cullStartedAt = performance.now();

  const padX = TILE_WIDTH * 2;
  const padY = TILE_IMAGE_HEIGHT + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS + TILE_HEIGHT;
  const terrainBounds = viewportCameras.map((entry) => (
    getPaddedWorldViewportBounds(entry, padX, padY)
  ));

  // Every tile sprite - created by create()'s eager loop on a normal map, or by
  // ensureTileSprite below on a lazy-world one - starts already out of the Scene Display List
  // (createTerrainTileSprite builds it with add: false), so there is no longer an initialization
  // pass needed here to strip a freshly-built dense grid out of it.
  if (!(scene.activeTerrainSpriteIds instanceof Set)) {
    scene.activeTerrainSpriteIds = new Set();
  }

  const nextActiveTerrainIds = new Set();
  let terrainCandidates = 0;
  const seenTerrainCandidates = new Set();
  // From far off the main camera's ground is a few large pictures (ground-chunks.js): then only what a
  // vehicle tracker's camera sees of the tiles is listed.
  const groundFar = typeof syncGroundChunks === 'function' && syncGroundChunks(scene, views[0]);
  scene.groundFarView = groundFar;
  for (const bounds of groundFar ? terrainBounds.slice(1) : terrainBounds) {
    const logicalRange = getTerrainViewportLogicalRange(scene, bounds);
    for (let row = logicalRange.minRow; row <= logicalRange.maxRow; row++) {
      for (let col = logicalRange.minCol; col <= logicalRange.maxCol; col++) {
        const id = row * MAP_WIDTH + col;
        if (!seenTerrainCandidates.has(id)) {
          seenTerrainCandidates.add(id);
          terrainCandidates++;
        }
        // Entering the padded viewport is also "being created for the first time" (and, on a
        // 香港全境 city, generating this tile's chunk if it hasn't been yet) - the one line that
        // turns on lazy world streaming, built entirely on the logical-range signal above.
        const tile = ensureTileSprite(scene, row, col);
        if (!tile) continue;
        if (
          tile.x >= bounds.minX
          && tile.x <= bounds.maxX
          && tile.y >= bounds.minY
          && tile.y <= bounds.maxY
        ) {
          nextActiveTerrainIds.add(id);
        }
      }
    }
  }

  const terrainEntering = [];
  const terrainExiting = [];
  const mainTerrainBounds = terrainBounds[0];
  const mainDrawBounds = getMainCameraDrawBounds(camera);
  for (const id of nextActiveTerrainIds) {
    const row = Math.floor(id / MAP_WIDTH);
    const col = id % MAP_WIDTH;
    const tile = getTileSprite(scene, row, col);
    if (!tile || !mainTerrainBounds) continue;
    // (drawn by the main camera only where its picture meets the view: objectMayDrawIn)
    setMainCameraDraws(tile, camera, !groundFar && objectMayDrawIn(tile, mainDrawBounds, mainTerrainBounds));
  }
  for (const id of scene.activeTerrainSpriteIds) {
    if (nextActiveTerrainIds.has(id)) continue;
    const row = Math.floor(id / MAP_WIDTH);
    const col = id % MAP_WIDTH;
    terrainExiting.push(getTileSprite(scene, row, col));
  }
  for (const id of nextActiveTerrainIds) {
    if (scene.activeTerrainSpriteIds.has(id)) continue;
    const row = Math.floor(id / MAP_WIDTH);
    const col = id % MAP_WIDTH;
    terrainEntering.push(getTileSprite(scene, row, col));
  }
  setTerrainSpritesViewportActive(scene, terrainExiting, false);
  setTerrainSpritesViewportActive(scene, terrainEntering, true);
  const terrainEntered = terrainEntering.length;
  const terrainExited = terrainExiting.length;
  scene.activeTerrainSpriteIds = nextActiveTerrainIds;
  if (terrainEntered > 0) scene.children?.queueDepthSort?.();

  // Buildings/trees/overlays get a much more generous pad than terrain tiles:
  // a building's Map entry is keyed by its anchor tile only, but footprints up
  // to 5x5 (see model-catalog.js) and multi-story sprites can still paint well
  // inside the viewport even when their anchor sits just outside it.
  const spritePadX = TILE_WIDTH * 6;
  const spritePadY = TILE_IMAGE_HEIGHT * 6 + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS + TILE_HEIGHT * 4;
  const spriteBounds = viewportCameras.map((entry) => (
    getPaddedWorldViewportBounds(entry, spritePadX, spritePadY)
  ));
  const spriteStats = updateSpriteViewportCulling(scene, spriteBounds);
  scene.viewportCullStats = {
    passes: (scene.viewportCullStats?.passes ?? 0) + 1,
    lastDurationMs: performance.now() - cullStartedAt,
    terrainCandidates,
    activeTerrain: nextActiveTerrainIds.size,
    terrainEntered,
    terrainExited,
    spriteCandidates: spriteStats.candidates,
    visibleSprites: spriteStats.visible,
  };
}

function isPointWithinCullBounds(x, y, bounds) {
  const allBounds = Array.isArray(bounds) ? bounds : [bounds];
  return allBounds.some((entry) => (
    x >= entry.minX && x <= entry.maxX && y >= entry.minY && y <= entry.maxY
  ));
}

function cullSpriteMapEntries(map, bounds, seen = null, mainCamera = null, mainBounds = null) {
  const stats = { candidates: 0, visible: 0 };
  if (!map || !map.size) return stats;
  const apply = (sprite) => {
    if (!sprite || (seen && seen.has(sprite))) return;
    if (seen) seen.add(sprite);
    if (typeof sprite.setVisible !== 'function') return;
    stats.candidates++;
    // (a building the 建築顯示 setting hides stays out, on screen or not: building-view.js)
    if (sprite.__viewHidden) {
      if (sprite.visible) sprite.setVisible(false);
      return;
    }
    // (a strip of a longer picture is culled by its own place: road-medians.js)
    const visible = isPointWithinCullBounds(sprite.__cullX ?? sprite.x, sprite.__cullY ?? sprite.y, bounds);
    sprite.setVisible(visible);
    if (visible) {
      stats.visible++;
      // a building whose night art waited till it was on screen (day-night-lighting.js)
      if (sprite.__nightDeferred && sprite.scene) {
        sprite.__nightDeferred = false;
        sprite.scene.__blNightTexPending = true;
      }
      if (sprite.__nightTintDirty && typeof applyDeferredNightTint === 'function') applyDeferredNightTint(sprite);
      if (mainCamera && mainBounds) {
        if (isPointWithinCullBounds(sprite.x, sprite.y, mainBounds)) {
          sprite.cameraFilter &= ~mainCamera.id;
        } else {
          sprite.cameraFilter |= mainCamera.id;
        }
      }
    }
  };
  for (const value of map.values()) {
    if (!value) continue;
    if (Array.isArray(value)) {
      // treeSprites stores one entry per tile as an array of sub-sprites.
      for (const sprite of value) apply(sprite);
    } else if (typeof value.setVisible === 'function') {
      apply(value);
    } else if (value.sprite && typeof value.sprite.setVisible === 'function') {
      // a typhoon shelter record ({ sprite, drawable }): culled only once it can be drawn
      // (a hidden one - a 魚檔's crate pile while the quay is empty - stays out of sight)
      if (value.hidden) { if (value.sprite.visible) value.sprite.setVisible(false); } else if (value.drawable !== false) apply(value.sprite);
    } else if (value.body || value.top) {
      // Bridge ramp entries are a plain { body, top } pair of images rather
      // than a single game object (see upsertBridgeRampSprite).
      apply(value.body);
      apply(value.side);
      apply(value.top);
      // (a 天橋 / 懸索橋 tile's far cable and tower legs: road-flyovers.js)
      if (Array.isArray(value.extra)) value.extra.forEach(apply);
    }
  }
  return stats;
}

function updateSpriteViewportCulling(scene, bounds) {
  // A multi-tile building is registered under buildingSprites once per
  // footprint tile it occupies, all pointing at the same sprite object -
  // dedupe so a 5x5 landmark isn't visibility-tested 25 times per pass.
  const seen = new Set();
  const totals = { candidates: 0, visible: 0 };
  const collect = (stats) => {
    totals.candidates += stats.candidates;
    totals.visible += stats.visible;
  };
  const mainCamera = scene?.cameras?.main;
  const mainBounds = Array.isArray(bounds) ? bounds[0] : bounds;
  collect(cullSpriteMapEntries(scene.buildingSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.treeSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.debrisSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.busStopSprites, bounds, seen, mainCamera, mainBounds));
  // Lamp posts and signal poles: hidden in daylight when zoomed far out (ROAD_POLE_MIN_ZOOM),
  // kept after dark and while either calibrator is open.
  const polesShown = (Number(mainCamera?.zoom) || 1) >= (typeof ROAD_POLE_MIN_ZOOM === 'number' ? ROAD_POLE_MIN_ZOOM : 0.45)
    || !!scene.streetLampsLit
    || (typeof isStreetLampCalibrationActive === 'function' && isStreetLampCalibrationActive())
    || (typeof isTrafficSignalCalibrationActive === 'function' && isTrafficSignalCalibrationActive());
  [scene.trafficSignalSprites, scene.streetLampSprites].forEach((map) => {
    if (polesShown) {
      collect(cullSpriteMapEntries(map, bounds, seen, mainCamera, mainBounds));
      return;
    }
    map?.forEach((sprite) => {
      if (sprite?.visible && typeof sprite.setVisible === 'function') sprite.setVisible(false);
    });
  });
  collect(cullSpriteMapEntries(scene.bridgeParapetSprites, bounds, seen, mainCamera, mainBounds));
  // 中央分隔帶 (road-medians.js): its kerb and hedge, railings and trees
  collect(cullSpriteMapEntries(scene.roadMedianStripSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.roadMedianRailSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.roadMedianTreeSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.roadMedianPlanterSprites, bounds, seen, mainCamera, mainBounds));
  // 高架路牌 (overhead-signs.js): the steel and the lit faces
  collect(cullSpriteMapEntries(scene.overheadSignFrameSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.overheadSignFaceSprites, bounds, seen, mainCamera, mainBounds));
  // Small street props only draw once zoomed in far enough to read (SMALL_STREET_PROP_MIN_ZOOM).
  const smallPropMinZoom = typeof SMALL_STREET_PROP_MIN_ZOOM === 'number' ? SMALL_STREET_PROP_MIN_ZOOM : 0.8;
  // ...or while their calibrator is open, so they can be picked at any zoom.
  const smallPropsShown = (Number(mainCamera?.zoom) || 1) >= smallPropMinZoom
    || (typeof isPedestrianRailingCalibrationActive === 'function' && isPedestrianRailingCalibrationActive())
    || (typeof isStreetFurnitureCalibrationActive === 'function' && isStreetFurnitureCalibrationActive());
  // (and the 海濱步道's benches and bins, promenade.js)
  [scene.pedestrianRailingSprites, scene.streetFurnitureSprites, scene.promenadePropSprites].forEach((map) => {
    if (smallPropsShown) {
      collect(cullSpriteMapEntries(map, bounds, seen, mainCamera, mainBounds));
      return;
    }
    map?.forEach((sprite) => {
      if (sprite?.visible && typeof sprite.setVisible === 'function') sprite.setVisible(false);
    });
  });
  collect(cullSpriteMapEntries(scene.zoneOverlays, bounds, seen, mainCamera, mainBounds));
  // (the lots' colours where the 建築顯示 setting hides the buildings: building-view.js)
  collect(cullSpriteMapEntries(scene.buildingViewTiles, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.powerLineSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.powerLineLightSprites, bounds, seen, mainCamera, mainBounds));   // (the pylons' warning lamps)
  collect(cullSpriteMapEntries(scene.bridgeSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.districtSignSprites, bounds, seen, mainCamera, mainBounds));
  // 避風塘 works and props: each is a texture of its own between the buildings, so drawing one off
  // screen still splits the sprite batch (and on ANGLE/Metal each split stalls) - cull them like
  // the buildings. The boats move every frame and cull themselves (typhoon-shelter-fleet.js).
  collect(cullSpriteMapEntries(scene.typhoonShelterObjects, bounds, seen, mainCamera, mainBounds));
  // 節慶 decorations (festival-sprites.js), for the same reason
  collect(cullSpriteMapEntries(scene.festivalSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.buildingSignSprites, bounds, seen, mainCamera, mainBounds));   // 霓虹招牌 (building-signs.js)
  collect(cullSpriteMapEntries(scene.dragonBoatSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.bunHillSprites, bounds, seen, mainCamera, mainBounds));
  // 平日小食墟 and the 年宵 visitors (street-food-sprites.js, festival-visitors.js): a few hundred
  // carts, people and tables a lot, drawn every frame wherever they were until now
  collect(cullSpriteMapEntries(scene.streetFoodSprites, bounds, seen, mainCamera, mainBounds));
  collect(cullSpriteMapEntries(scene.festivalVisitorSprites, bounds, seen, mainCamera, mainBounds));
  // what the main camera draws of them, by their pictures (refreshMainCameraDrawFilter)
  refreshMainCameraDrawFilter(scene, mainBounds);
  return totals;
}
