// Camera-aware container-port vessel activity.
// This is a from-scratch redesign of an earlier combined airport+harbor
// "gateway visuals" prototype that was reverted after it stalled the frame
// (see git stash "gateway-visuals feature + perf fixes ... hang fixes").
// Two lessons carried forward from that attempt, kept intact here:
//   1. Never run planSeaPassage() (a search over the water grid) more
//      than once per port visit - cache the route and only recompute once
//      its cached exit point scrolls back into view.
//   2. Only do ANY vessel work - spawning, routing, texture loading - for a
//      container_port whose building sprite is actually near the camera
//      view. Off-screen ports cost one Map lookup per frame, nothing more.
// What's new in this version: the previous prototype berthed ships at the
// harbor's nearest whole water tile, which let the bow/hull overlap the port's land tiles. Docking position is now a
// fractional-tile point tuned so the hull clears the shore with a small
// visible gap instead of sitting flush against it (see VESSEL_DOCK_OFFSET_TILES).

const VESSEL_VISUAL_CONFIG = Object.freeze({
  zoomMin: 0.35,
  zoomSilent: 0.2,
  viewportPaddingTiles: 3,
  initialCooldownMinMs: 20000,
  initialCooldownMaxMs: 60000,
  cooldownMinMs: 90000,
  cooldownMaxMs: 180000,
  retryCooldownMs: 10000,
  weatherRecoveryMinMs: 10000,
  weatherRecoveryMaxMs: 30000,
  cargoStepMinMs: 5000,
  cargoStepMaxMs: 7000,
  // 「香城海運 HEUNG SHING LINE」, at her true size (Norton 2026-12-29: 原裝size; the ports are to be laid out anew for her
  // later): 334 m by 48.4 m, at 20 m a tile. Her pictures (vehicle-models-draft/boats/game.py)
  // have 1024 px across 284 m, so her hull runs 851.6 px across the picture; a tile's side runs 50 across the screen.
  vesselLengthTiles: 16.7,
  vesselBeamTiles: 2.42,
  vesselScale: (16.7 * 50) / 851.6,
  vesselSpeedTilesPerSecond: 0.52,
  warpSpeedTilesPerSecond: 0.35,                // sideways, on and off the quay
  abeamNormals: Object.freeze([10, 9, 8, 7, 6, 5, 4, 3, 2]), // she stops abeam of her berth this far off the quay: room to swing, where it is to be had
  swingTiles: Object.freeze([9, 7, 5, 3]),      // leaving the way she came, she heads off the quay this far between her two turns
  quayShiftTiles: 5,         // along the quay from its middle, to lie over as little land as may be: still along all of it
  turnCost: 14,              // a turn is worth this many tiles' way about: few of them, and wide
  wayRoomTiles: 4,           // off the shore, where she can
  worldSearchTiles: 72,      // 世界地圖: how far round the port her way is looked for
  routeConflictTiles: 10,    // two ships' ways keep this far apart (half her length and her beam) ...
  berthConflictTiles: 18,    // ... and their berths this far: two do not lie bow to stern at neighbouring quays
  spawnPaddingTiles: 5,      // she comes in from this far outside the view: half of her is ahead of her middle
  offMapTiles: 10,           // or, where the map ends before that, from off the map
  frontOfPortTiles: 13,      // half of her and half of the quay, and a little
  maxDeltaMs: 1000,
  maxLoadAttempts: 2,
});

// Legacy fallback docking geometry, in fractional logical tiles measured outward from the
// harbor's land edge (0 = still on land, 1 = the old "one full tile out"
// spot). Verified per side against every container port in the "九龍" save
// by sampling the ship sprite's actual rendered pixels (not just its
// bounding box) against the underlying map tiles. 's'-side ports (harbor_ll)
// docked cleanly at the tight original spacing; 'e'/'w'-side ports
// (harbor_lr/harbor_ul) had at least one whose coastline curves in close
// enough to a corner of the hull's bounding box that 0.82 left a
// 1px sliver of land visible - this only pushes the berth further outward,
// not sideways, so clearing that corner needed more clearance. 'n'
// (harbor_ur) has no real test case in that save; it keeps the tight
// default rather than inheriting an unverified wider gap.
const VESSEL_DOCK_OFFSET_TILES_BY_SIDE = Object.freeze({
  n: 0.82,
  s: 0.82,
  e: 1.8,
  w: 1.8,
});

// Extra logical tiles of clearance, on top of VESSEL_DOCK_OFFSET_TILES_BY_SIDE,
// applied only when the harbor_ul/harbor_ur artwork is the one on screen (see
// getVesselHarborVisualVariant). harbor_ul/harbor_ur draw their crane and
// warehouse structure closer to the water edge than harbor_ll/harbor_lr do,
// so the same land-clearance gap that's plenty for ll/lr still visually
// tucks the hull behind that structure for ul/ur - roughly one hull beam of
// extra push clears it. Verified against real screenshots (not land-color
// sampling, since this is a screen-space occlusion problem, not a land-clip
// one) across both rotation-swept test ports in the "九龍" save.
const VESSEL_OCCLUSION_CLEARANCE_TILES = 1.0;

function getVesselRouteMetadata() {
  return typeof VESSEL_ROUTE_METADATA === 'undefined' ? null : VESSEL_ROUTE_METADATA;
}

function getVesselRouteMetadataId() {
  return String(getVesselRouteMetadata()?.calibrationId || 'legacy-vessel-berth');
}

const VESSEL_AUDIO_CONFIG = Object.freeze({
  horn: Object.freeze({ key: 'vessel_horn', baseVolume: 0.9 }),
});

const VESSEL_DIRECTIONS = Object.freeze(['ne', 'nw', 'se', 'sw']);
const VESSEL_CARGO_STATES = Object.freeze(['empty', 'half', 'full']);
const VESSEL_CARGO_FILE_LABELS = Object.freeze({
  empty: 'Empty',
  half: 'HalfLoad',
  full: 'FullLoad',
});
const VESSEL_ASSET_REGISTRY = Object.freeze(Object.fromEntries(
  VESSEL_CARGO_STATES.map((cargoState) => [
    cargoState,
    Object.freeze(Object.fromEntries(VESSEL_DIRECTIONS.map((direction) => [
      direction,
      Object.freeze({
        key: `vessel_${cargoState}_${direction}`,
        path: `Models/vessels/cargoShip01-${VESSEL_CARGO_FILE_LABELS[cargoState]}-${direction.toUpperCase()}_fixed.png`,
        // her lights on: loaded one at a time, as she shows that side of a night (chooseVesselTexture)
        nightKey: `vessel_${cargoState}_${direction}__lit`,
        nightPath: `Models/vessels/cargoShip01-${VESSEL_CARGO_FILE_LABELS[cargoState]}-${direction.toUpperCase()}_fixed__lit.png`,
      }),
    ]))),
  ]),
));

const CARGO_SCENARIO_DEFS = Object.freeze([
  Object.freeze({ id: 'exchange', states: Object.freeze(['full', 'half', 'full']) }),
  Object.freeze({ id: 'offload', states: Object.freeze(['full', 'half', 'empty']) }),
  Object.freeze({ id: 'export', states: Object.freeze(['empty', 'half', 'full']) }),
]);

function vesselClamp(value, min, max) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}

function vesselRandomBetween(min, max, random = Math.random) {
  return min + vesselClamp(random(), 0, 1) * (max - min);
}

function getVesselTextureDirection(dx, dy, fallback = 'ne') {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return fallback;
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return fallback;
  if (dx < 0) return dy < 0 ? 'nw' : 'sw';
  return dy < 0 ? 'ne' : 'se';
}

function isVesselSevereWeather(weather) {
  return ['signal8', 'signal9', 'signal10'].includes(weather?.typhoonStage);
}

function getCargoScenarioDefinition(roll = Math.random()) {
  const index = Math.min(
    CARGO_SCENARIO_DEFS.length - 1,
    Math.floor(vesselClamp(roll, 0, 0.999999999) * CARGO_SCENARIO_DEFS.length),
  );
  return CARGO_SCENARIO_DEFS[index];
}

function vesselPointInRect(point, rect) {
  return !!point && !!rect
    && point.x >= rect.x
    && point.x <= rect.x + rect.width
    && point.y >= rect.y
    && point.y <= rect.y + rect.height;
}

function getVesselCameraRect(scene, paddingTiles = 0) {
  const camera = scene?.cameras?.main;
  if (!camera) return null;
  const zoom = Math.max(0.0001, Number(camera.zoom) || 1);
  const width = Math.max(0, Number(camera.width) || 0) / zoom;
  const height = Math.max(0, Number(camera.height) || 0) / zoom;
  const originX = Number.isFinite(camera.originX) ? camera.originX : 0.5;
  const originY = Number.isFinite(camera.originY) ? camera.originY : 0.5;
  const x = (Number(camera.scrollX) || 0) + (Number(camera.width) || 0) * originX - width * originX;
  const y = (Number(camera.scrollY) || 0) + (Number(camera.height) || 0) * originY - height * originY;
  const padX = paddingTiles * (typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100);
  const padY = paddingTiles * (typeof TILE_IMAGE_HEIGHT === 'number' ? TILE_IMAGE_HEIGHT : 100);
  return {
    x: x - padX,
    y: y - padY,
    width: width + padX * 2,
    height: height + padY * 2,
  };
}

function getVesselEventAudioVolume(scene, position, baseVolume = 0.5) {
  if (!position) return 0;
  const rect = getVesselCameraRect(scene, 0);
  const camera = scene?.cameras?.main;
  if (!rect || !camera) return 0;
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const distance = Math.hypot(position.x - centerX, position.y - centerY);
  const audibleRadius = Math.max(rect.width, rect.height) * 0.9;
  const proximity = vesselClamp(1 - distance / Math.max(1, audibleRadius), 0, 1);
  const zoomFade = vesselClamp(
    (camera.zoom - VESSEL_VISUAL_CONFIG.zoomSilent) / Math.max(0.01, VESSEL_VISUAL_CONFIG.zoomMin - VESSEL_VISUAL_CONFIG.zoomSilent),
    0,
    1,
  );
  const ambientMix = typeof getStoredAmbientVolume === 'function'
    ? getStoredAmbientVolume()
    : 1;
  return vesselClamp(baseVolume * proximity * zoomFade * ambientMix, 0, 1);
}

function stopVesselEventSound(event) {
  const sound = event?.sound;
  if (!sound) return;
  sound.off?.('complete');
  sound.stop?.();
  sound.destroy?.();
  event.sound = null;
  event.soundPausedForSimulation = false;
}

function startVesselEventSound(scene, event, audioConfig) {
  if (typeof ensureGameEventAudio === 'function' && !ensureGameEventAudio(scene, audioConfig.key,
    () => startVesselEventSound(scene, event, audioConfig))) return false;
  stopVesselEventSound(event);
  const audioCache = scene?.cache?.audio;
  const audioIsReady = audioCache?.has?.(audioConfig.key)
    ?? audioCache?.exists?.(audioConfig.key)
    ?? true;
  if (!scene?.sound || scene.sound.locked || !audioIsReady) return false;
  const sound = scene.sound.add(audioConfig.key, {
    loop: false,
    volume: getVesselEventAudioVolume(scene, event.lastWorld, audioConfig.baseVolume),
  });
  sound.once?.('complete', () => {
    if (event.sound !== sound) return;
    sound.destroy?.();
    event.sound = null;
    event.soundPausedForSimulation = false;
  });
  sound.play?.();
  event.sound = sound;
  event.soundBaseVolume = audioConfig.baseVolume;
  event.soundPausedForSimulation = false;
  return true;
}

function updateVesselEventSound(scene, event) {
  const sound = event?.sound;
  if (!sound) return;
  sound.setVolume?.(getVesselEventAudioVolume(scene, event.lastWorld, event.soundBaseVolume));
  const paused = typeof simPaused !== 'undefined' && simPaused;
  if (paused && !event.soundPausedForSimulation) {
    sound.pause?.();
    event.soundPausedForSimulation = true;
  } else if (!paused && event.soundPausedForSimulation) {
    sound.resume?.();
    event.soundPausedForSimulation = false;
  }
}

function getVesselVisualState(scene) {
  if (!scene) return null;
  if (!scene.vesselVisualState) {
    scene.vesselVisualState = {
      portStates: new Map(),
      loading: false,
      loadAttempts: new Map(),    // picture -> times asked for
      nextId: 1,
      severeWeatherActive: false,
    };
  }
  return scene.vesselVisualState;
}

// Her pictures (1024 px) are loaded one at a time, as she comes to show each: requestVesselTexture, releaseVesselTextures.
function requestVesselTexture(scene, state, key) {
  const path = VESSEL_TEXTURE_PATHS.get(key);
  const tries = state.loadAttempts.get(key) || 0;
  if (!path || state.loading || tries >= VESSEL_VISUAL_CONFIG.maxLoadAttempts
    || scene.textures.exists(key) || !scene.load || scene.load.isLoading?.()) return;
  state.loading = true;
  state.loadAttempts.set(key, tries + 1);
  const resolved = typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(path) : path;
  scene.load.image(key, tries ? `${resolved}${resolved.includes('?') ? '&' : '?'}vesselLoad=${tries}` : resolved);
  scene.load.once('complete', () => { state.loading = false; });
  scene.load.start();
}

function getVesselPortEntries() {
  const ports = typeof getBuildingFacilityEntries === 'function' ? getBuildingFacilityEntries('container_port') : [];
  // a port in modules has a berth for each length of its quay (port-estate-city.js)
  return typeof getPortEstateBerthEntries === 'function' && ports.some((entry) => entry.record?.portEstate)
    ? [...ports.filter((entry) => !entry.record?.portEstate), ...getPortEstateBerthEntries()] : ports;
}

// Whether the port of a berth still stands: its building, or its quay (an id "port1#2": port-estate-city.js).
function vesselPortStands(portId) {
  if (String(portId).includes('#')) return typeof getPortEstateBerthEntries === 'function' && getPortEstateBerthEntries().some((entry) => entry.id === portId);
  const record = typeof buildingData === 'undefined' ? null : buildingData[portId];
  return record?.type === 'container_port' && !record.portEstate;
}

// The ships at their berths: [{ portId, berth: { row, col } }].
function getBerthedVessels(scene) {
  const out = [];
  scene?.vesselVisualState?.portStates?.forEach((port, portId) => {
    if (port.event?.phase === 'cargo_exchange') out.push({ portId, berth: port.event.route.berth });
  });
  return out;
}

function getVesselFacilitySprite(scene, entry) {
  return scene?.buildingSprites?.get?.(entry.anchorId ?? entry.id) ?? null;
}

function vesselFacilityIsNearView(scene, entry, rect) {
  const sprite = getVesselFacilitySprite(scene, entry);
  return !!sprite && vesselPointInRect({ x: sprite.x, y: sprite.y }, rect);
}

function gatewayLerp(a, b, t) {
  return a + (b - a) * t;
}

function getVesselWaterSurfacePoint(scene, row, col) {
  const iso = isoToScreen(col, row);
  const surfaceOffset = (typeof BUILDING_SURFACE_Y_OFFSET === 'number' ? BUILDING_SURFACE_Y_OFFSET : 82)
    + (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) / 2;
  return {
    x: iso.x + scene.offsetX,
    y: iso.y + scene.offsetY - surfaceOffset,
    depthY: iso.y + (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) / 2,
  };
}

// Direct water-adjacent tiles along the harbor's water-facing side, one tile
// out from the footprint edge (or two tiles out if the direct tiles are
// blocked - e.g. a beach buffer). Whole tiles: the fractional, gap-adjusted
// dock point where the ship is drawn is computed separately by
// getVesselDockPoint().
function getHarborBerthCandidates(map, row, col, side, waterValue, footprintCols = 4, footprintRows = 4) {
  if (!['n', 'e', 's', 'w'].includes(side)) return [];
  const directTiles = [];
  for (let index = 0; index < (side === 'n' || side === 's' ? footprintCols : footprintRows); index++) {
    if (side === 'n') directTiles.push([row - 1, col + index]);
    else if (side === 's') directTiles.push([row + footprintRows, col + index]);
    else if (side === 'w') directTiles.push([row + index, col - 1]);
    else directTiles.push([row + index, col + footprintCols]);
  }
  const directWater = directTiles.every(([tileRow, tileCol]) => map[tileRow]?.[tileCol] === waterValue);
  const offset = directWater ? 1 : 2;
  const tiles = directTiles.map(([tileRow, tileCol]) => {
    if (offset === 1) return [tileRow, tileCol];
    if (side === 'n') return [tileRow - 1, tileCol];
    if (side === 's') return [tileRow + 1, tileCol];
    if (side === 'w') return [tileRow, tileCol - 1];
    return [tileRow, tileCol + 1];
  });
  if (!tiles.every(([tileRow, tileCol]) => map[tileRow]?.[tileCol] === waterValue)) return [];
  const center = side === 'n' || side === 's'
    ? { row: tiles[0][0], col: col + (footprintCols - 1) / 2 }
    : { row: row + (footprintRows - 1) / 2, col: tiles[0][1] };
  return [
    { entry: { row: tiles[0][0], col: tiles[0][1] }, center, offset },
    { entry: { row: tiles.at(-1)[0], col: tiles.at(-1)[1] }, center, offset },
  ];
}

// getHarborVisualKey() in main.js picks which harbor artwork to draw by
// rotating the port's fixed logical water side through the current view
// rotation: n->harbor_ur, e->harbor_lr, s->harbor_ll, w->harbor_ul. The UL/UR
// pieces draw their crane/warehouse structure much closer to the water edge
// than LL/LR do, so a dock gap that's plenty for LL/LR still leaves the ship
// tucked visually behind that structure when UL/UR is the piece on screen.
// This only depends on the *currently displayed* artwork, so it has to be
// re-derived from live mapRotation rather than baked into the fixed side ->
// offset table above (whose whole point is staying rotation-invariant).
function getVesselHarborVisualVariant(side) {
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  const visualSide = typeof rotateDirection === 'function' ? rotateDirection(side, rotation) : side;
  if (visualSide === 'n') return 'ur';
  if (visualSide === 'e') return 'lr';
  if (visualSide === 's') return 'll';
  return 'ul'; // 'w'
}

// Resolve one immutable quay-relative anchor. Calibrated metadata is the
// primary path; the old guessed offset remains only as a safe fallback if the
// metadata script fails to load. Along is oriented clockwise from the quay's
// outward normal, so one visual-variant record works for all logical sides.
function getVesselBerthAnchor(portEntry, side, candidate) {
  const { row, col } = portEntry;
  const cols = Number(portEntry.record?.footprintCols) || HARBOR_FOOTPRINT_COLS;
  const rows = Number(portEntry.record?.footprintRows) || HARBOR_FOOTPRINT_ROWS;
  const variant = getVesselHarborVisualVariant(side);
  const metadata = getVesselRouteMetadata();
  const configured = metadata?.berthAnchorsByVisualVariant?.[variant];
  const depthRule = metadata?.depthRulesByVisualVariant?.[variant];
  const extraWaterBuffer = Math.max(0, (Number(candidate?.offset) || 1) - 1);
  if (Number.isFinite(Number(configured?.alongFromQuayCenterTiles))
    && Number.isFinite(Number(configured?.normalFromQuayTiles))) {
    return {
      visualVariant: variant,
      quayCenterRow: row + (rows - 1) / 2,
      quayCenterCol: col + (cols - 1) / 2,
      alongFromQuayCenterTiles: Number(configured.alongFromQuayCenterTiles),
      normalFromQuayTiles: Number(configured.normalFromQuayTiles) + extraWaterBuffer,
      nearBerthDepthMode: String(depthRule?.nearBerthMode || 'world'),
      portDepthOffset: Number(depthRule?.portDepthOffset) || 0,
      calibrated: true,
    };
  }
  const dockOffsetTiles = VESSEL_DOCK_OFFSET_TILES_BY_SIDE[side] ?? 0.82;
  const occlusionClearance = (variant === 'ul' || variant === 'ur')
    ? VESSEL_OCCLUSION_CLEARANCE_TILES
    : 0;
  return {
    visualVariant: variant,
    quayCenterRow: row + (rows - 1) / 2,
    quayCenterCol: col + (cols - 1) / 2,
    alongFromQuayCenterTiles: 0,
    normalFromQuayTiles: extraWaterBuffer + dockOffsetTiles + occlusionClearance,
    nearBerthDepthMode: 'world',
    portDepthOffset: 0,
    calibrated: false,
  };
}

function getVesselDockPoint(portEntry, side, candidate, anchor = null) {
  const resolved = anchor || getVesselBerthAnchor(portEntry, side, candidate);
  const { row, col } = portEntry;
  const cols = Number(portEntry.record?.footprintCols) || HARBOR_FOOTPRINT_COLS;
  const rows = Number(portEntry.record?.footprintRows) || HARBOR_FOOTPRINT_ROWS;
  const along = resolved.alongFromQuayCenterTiles;
  const normal = resolved.normalFromQuayTiles;
  if (side === 'n') return { row: row - normal, col: resolved.quayCenterCol + along };
  if (side === 's') return { row: row + rows - 1 + normal, col: resolved.quayCenterCol - along };
  if (side === 'w') return { row: resolved.quayCenterRow - along, col: col - normal };
  return { row: resolved.quayCenterRow + along, col: col + cols - 1 + normal }; // 'e'
}

function offsetVesselPointAlongQuay(side, point, deltaTiles) {
  const delta = Number(deltaTiles) || 0;
  if (side === 'n') return { row: point.row, col: point.col + delta };
  if (side === 'e') return { row: point.row + delta, col: point.col };
  if (side === 's') return { row: point.row, col: point.col - delta };
  return { row: point.row - delta, col: point.col }; // 'w'
}

function getVesselQuayNormalDistance(portEntry, side, point) {
  if (!portEntry || !point) return -Infinity;
  const cols = Number(portEntry.record?.footprintCols) || HARBOR_FOOTPRINT_COLS;
  const rows = Number(portEntry.record?.footprintRows) || HARBOR_FOOTPRINT_ROWS;
  if (side === 'n') return portEntry.row - point.row;
  if (side === 'e') return point.col - (portEntry.col + cols - 1);
  if (side === 's') return point.row - (portEntry.row + rows - 1);
  return portEntry.col - point.col; // 'w'
}

function offsetVesselPointOffQuay(side, point, deltaTiles) {
  const delta = Number(deltaTiles) || 0;
  if (side === 'n') return { row: point.row - delta, col: point.col };
  if (side === 'e') return { row: point.row, col: point.col + delta };
  if (side === 's') return { row: point.row + delta, col: point.col };
  return { row: point.row, col: point.col - delta }; // 'w'
}

const VESSEL_HEADING_STEPS = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });
const VESSEL_HEADINGS = Object.freeze(['n', 'e', 's', 'w']);   // in planSeaPassage's order
const oppositeVesselHeading = (heading) => VESSEL_HEADINGS[(VESSEL_HEADINGS.indexOf(heading) + 2) % 4];

// The picture for a heading on the map, as the view is turned now: from two points of it on the screen.
function getVesselHeadingDirection(scene, heading, point) {
  const [dr, dc] = VESSEL_HEADING_STEPS[heading] || VESSEL_HEADING_STEPS.e;
  const before = getVesselWaterSurfacePoint(scene, point.row - dr / 2, point.col - dc / 2);
  const after = getVesselWaterSurfacePoint(scene, point.row + dr / 2, point.col + dc / 2);
  return getVesselTextureDirection(after.x - before.x, after.y - before.y, 'se');
}

// The land (whatever is not open water) under a box of tiles, counted at once: sums over the search's window of the map.
function measureVesselLand(isSea, { top, left, width, height }) {
  const sums = new Int32Array((width + 1) * (height + 1));
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      sums[(r + 1) * (width + 1) + c + 1] = sums[r * (width + 1) + c + 1] + sums[(r + 1) * (width + 1) + c]
        - sums[r * (width + 1) + c] + (isSea(r + top, c + left) ? 0 : 1);
    }
  }
  const clamp = (v, max) => Math.max(0, Math.min(max, v));
  /** Land tiles under a hull with its middle at `point`, along 'r' or 'c', with `margin` tiles round it. (Off the map: none.) */
  return (point, axis, margin = 0) => {
    const half = [VESSEL_VISUAL_CONFIG.vesselLengthTiles / 2 + margin, VESSEL_VISUAL_CONFIG.vesselBeamTiles / 2 + margin];
    const [hr, hc] = axis === 'r' ? half : [half[1], half[0]];
    const r0 = clamp(Math.floor(point.row - top - hr + 0.51), height); const r1 = clamp(Math.ceil(point.row - top + hr - 0.51) + 1, height);
    const c0 = clamp(Math.floor(point.col - left - hc + 0.51), width); const c1 = clamp(Math.ceil(point.col - left + hc - 0.51) + 1, width);
    const at = (r, c) => sums[r * (width + 1) + c];
    return at(r1, c1) - at(r0, c1) - at(r1, c0) + at(r0, c0);
  };
}

function simplifyVesselTrack(points) {
  if (points.length <= 2) return points.slice();
  const result = [points[0]];
  for (let index = 1; index < points.length - 1; index++) {
    const previous = result.at(-1);
    const current = points[index];
    const next = points[index + 1];
    const firstRow = Math.sign(current.row - previous.row);
    const firstCol = Math.sign(current.col - previous.col);
    const secondRow = Math.sign(next.row - current.row);
    const secondCol = Math.sign(next.col - current.col);
    if (firstRow === secondRow && firstCol === secondCol) continue;
    result.push(current);
  }
  result.push(points.at(-1));
  return result;
}

// `points` { row, col }: a leg's heading is the way it runs, unless its end says otherwise (sidewaysHeading: on to the quay and off it).
function buildVesselTrackMetrics(points) {
  const segments = [];
  let total = 0;
  for (let index = 0; index < points.length - 1; index++) {
    const start = points[index];
    const end = points[index + 1];
    const [dr, dc] = [end.row - start.row, end.col - start.col];
    const length = Math.hypot(dr, dc);
    if (length <= 0) continue;
    const along = Math.abs(dr) > Math.abs(dc) ? (dr > 0 ? 's' : 'n') : (dc > 0 ? 'e' : 'w');
    const heading = end.sidewaysHeading || along;
    segments.push({ start, end, startDistance: total, length, heading, sideways: heading !== along });
    total += length;
  }
  return { points, segments, total };
}

function getVesselTrackSegment(track, distance) {
  const target = vesselClamp(distance, 0, track.total);
  return track.segments.find((candidate) => target <= candidate.startDistance + candidate.length) ?? track.segments.at(-1);
}

function evaluateVesselLogicalTrack(track, distance) {
  if (!track?.segments?.length) return track?.points?.[0] ?? null;
  const target = vesselClamp(distance, 0, track.total);
  const segment = getVesselTrackSegment(track, distance);
  const progress = vesselClamp((target - segment.startDistance) / segment.length, 0, 1);
  return {
    row: gatewayLerp(segment.start.row, segment.end.row, progress),
    col: gatewayLerp(segment.start.col, segment.end.col, progress),
    heading: segment.heading,
    sideways: segment.sideways,
  };
}

// The sea as the container ships find it: the map, with a 海鮮舫 moored out there (and `margin` tiles
// round it: they are longer than a tile is wide) no longer water.
function getVesselSeaMap(margin) {
  if (typeof mapData === 'undefined') return null;
  const moorings = (typeof city !== 'undefined' && city.typhoonShelters?.moorings) || [];
  // (and the visiting superyacht or tanker, where she lies at anchor: visiting-yacht.js)
  const anchored = margin && typeof getVisitingYachtAnchorage === 'function' ? getVisitingYachtAnchorage() : null;
  const kept = moorings.map((m) => ({ ...m, margin })).concat(anchored || []);
  if (!kept.length) return mapData;
  const sea = mapData.slice();
  kept.forEach((m) => {
    for (let r = Math.max(0, m.row - m.margin); r < Math.min(sea.length, m.row + m.rows + m.margin); r++) {
      sea[r] = Array.from(sea[r]).fill(null, Math.max(0, m.col - m.margin), m.col + m.cols + m.margin);
    }
  });
  return sea;
}

function findVesselShipRoute(scene, portEntry, rect) {
  const clear = getVesselSeaMap(1);
  const route = findVesselShipRouteOn(clear, scene, portEntry, rect);
  return route || (typeof mapData !== 'undefined' && clear !== mapData ? findVesselShipRouteOn(getVesselSeaMap(0), scene, portEntry, rect) : null);
}

// Something new lies in the sea (typhoon-shelter-fishery.js): the next ships look for their way again.
function forgetVesselPortRoutes(scene) {
  if (typeof getVesselVisualState !== 'function') return;
  getVesselVisualState(scene)?.portStates?.forEach((port) => { port.route = null; });
}

const vesselSeaPassage = typeof planSeaPassage === 'function' ? planSeaPassage
  : (typeof require === 'function' ? require('./sea-passage.js').planSeaPassage : null);

// Whether she would turn right about within less than her half length.
function turnsShortAbout(points) {
  const { segments } = buildVesselTrackMetrics(points);
  return segments.some((leg, i) => i > 0 && i < segments.length - 1 && leg.length < 9
    && segments[i - 1].heading === oppositeVesselHeading(segments[i + 1].heading));
}

// Her way to a port and away again: in along the shore's own line to a place abeam of her berth, then sideways on to the
// quay as the tugs would have her; off it sideways again, and out ahead - so she never swings a hull of 17 tiles at the
// quay itself. A way over land is not to be had; one where her bow or her stern would sweep over it costs more.
function findVesselShipRouteOn(seaMap, scene, portEntry, rect) {
  const side = portEntry.record?.harborWaterSide
    || (typeof getHarborRecordWaterSide === 'function'
      ? getHarborRecordWaterSide(portEntry.row, portEntry.col, portEntry.record)
      : '');
  if (!side || !seaMap) return null;
  const waterValue = typeof WATER === 'number' ? WATER : 5;
  const candidate = getHarborBerthCandidates(
    seaMap,
    portEntry.row,
    portEntry.col,
    side,
    waterValue,
    Number(portEntry.record?.footprintCols) || HARBOR_FOOTPRINT_COLS,
    Number(portEntry.record?.footprintRows) || HARBOR_FOOTPRINT_ROWS,
  )[0];
  if (!candidate) return null;
  const rows = seaMap.length;
  const cols = seaMap[0]?.length ?? 0;
  const near = typeof isWorldGameActive === 'function' && isWorldGameActive() ? VESSEL_VISUAL_CONFIG.worldSearchTiles : Infinity;
  const top = Math.max(0, portEntry.row - near);
  const left = Math.max(0, portEntry.col - near);
  const area = { top, left, height: Math.min(rows, portEntry.row + near) - top, width: Math.min(cols, portEntry.col + near) - left };
  const isSea = (row, col) => seaMap[row]?.[col] === waterValue;
  const landUnder = measureVesselLand(isSea, area);
  const quayAxis = side === 'n' || side === 's' ? 'c' : 'r';

  // alongside, as far along the quay either way as leaves the least land under her
  const berthAnchor = getVesselBerthAnchor(portEntry, side, candidate);
  const middle = getVesselDockPoint(portEntry, side, candidate, berthAnchor);
  let berth = middle;
  let least = landUnder(middle, quayAxis);
  for (let shift = 1; shift <= VESSEL_VISUAL_CONFIG.quayShiftTiles && least > 0; shift++) {
    for (const delta of [shift, -shift]) {
      const point = offsetVesselPointAlongQuay(side, middle, delta);
      const land = landUnder(point, quayAxis);
      if (land < least) { least = land; berth = point; }
    }
  }

  // abeam of it
  const normal = berthAnchor.normalFromQuayTiles;
  let abeam = null;
  let abeamLand = Infinity;
  for (const off of VESSEL_VISUAL_CONFIG.abeamNormals) {
    if (off < normal) continue;
    const point = offsetVesselPointOffQuay(side, berth, off - normal);
    const tile = [Math.round(point.row), Math.round(point.col)];
    let open = true;
    for (let k = candidate.offset; k <= off && open; k++) {
      const between = offsetVesselPointOffQuay(side, berth, k - normal);
      open = isSea(Math.round(between.row), Math.round(between.col));
    }
    const land = landUnder(point, 'r') + landUnder(point, 'c');
    if (open && land < abeamLand) { abeam = { point, tile }; abeamLand = land; }
  }
  if (!abeam) return null;

  const padX = VESSEL_VISUAL_CONFIG.spawnPaddingTiles * (typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100);
  const wideRect = { x: rect.x - padX, y: rect.y - padX / 2, width: rect.width + padX * 2, height: rect.height + padX };
  const isOutside = (row, col, view) => !vesselPointInRect(getVesselWaterSurfacePoint(scene, row, col), view);
  // From abeam of the berth to well outside the view, or off the map's edge: [{ row, col }, ...] where it turns
  const passage = (startHeadings, tile = abeam.tile) => {
    const way = vesselSeaPassage({
      start: [tile[0] - top, tile[1] - left],
      startHeadings: startHeadings.map((heading) => VESSEL_HEADINGS.indexOf(heading)),
      isSea: (r, c) => isSea(r + top, c + left),
      width: area.width,
      height: area.height,
      turnCost: VESSEL_VISUAL_CONFIG.turnCost,
      roomTiles: VESSEL_VISUAL_CONFIG.wayRoomTiles,
      stepCost: (r, c, d) => landUnder({ row: r + top, col: c + left }, d % 2 ? 'c' : 'r', 1),
    });
    if (!way || way.length < 2) return null;
    let points = way.map(([r, c]) => ({ row: r + top, col: c + left }));
    const cut = points.findIndex((p, i) => i > 0 && isOutside(p.row, p.col, wideRect));
    if (cut > 0) points = points.slice(0, cut + 1);
    const last = points.at(-1);
    const edge = last.row === 0 ? 'n' : last.row === rows - 1 ? 's' : last.col === 0 ? 'w' : last.col === cols - 1 ? 'e' : null;
    if (cut <= 0) {
      if (edge) {
        const [dr, dc] = VESSEL_HEADING_STEPS[edge];
        points.push({ row: last.row + dr * VESSEL_VISUAL_CONFIG.offMapTiles, col: last.col + dc * VESSEL_VISUAL_CONFIG.offMapTiles, offMap: true });
      } else if (!isOutside(last.row, last.col, rect)) return null;
    }
    const step = [points[1].row - points[0].row, points[1].col - points[0].col];
    return {
      heading: VESSEL_HEADINGS.find((h) => VESSEL_HEADING_STEPS[h][0] === step[0] && VESSEL_HEADING_STEPS[h][1] === step[1]),
      points: simplifyVesselTrack([tile === abeam.tile ? abeam.point : points[0], ...points.slice(1)]),
    };
  };
  const from = passage(quayAxis === 'c' ? ['e', 'w'] : ['n', 's']);
  if (!from) return null;
  const heading = oppositeVesselHeading(from.heading);
  let away = passage([heading]);
  if (!away || turnsShortAbout(away.points)) {
    // back the way she came: she swings her bow off the quay, stands out a little and then turns
    for (const length of VESSEL_VISUAL_CONFIG.swingTiles) {
      const corner = offsetVesselPointOffQuay(side, { row: abeam.tile[0], col: abeam.tile[1] }, length);
      let open = true;
      for (let k = 1; k <= length && open; k++) {
        const at = offsetVesselPointOffQuay(side, { row: abeam.tile[0], col: abeam.tile[1] }, k);
        open = isSea(at.row, at.col) && landUnder(at, quayAxis === 'c' ? 'r' : 'c') <= abeamLand;
      }
      const back = open ? passage([from.heading], [corner.row, corner.col]) : null;
      if (!back || turnsShortAbout(back.points)) continue;
      const out = offsetVesselPointOffQuay(side, abeam.point, length);
      away = { heading, points: [abeam.point, out, ...back.points.slice(1)] };
      break;
    }
  }
  const inbound = [...from.points.slice().reverse(), { ...berth, sidewaysHeading: heading }];
  // (nowhere to go ahead: out the way she came, stern about)
  const outHeading = away ? heading : from.heading;
  const outbound = [berth, { ...abeam.point, sidewaysHeading: outHeading }, ...(away || from).points.slice(1)];
  return {
    side,
    offset: candidate.offset,
    berth,
    berthAnchor,
    heading,
    minimumQuayNormalTiles: normal,
    landUnderHull: least,
    routeMetadataId: getVesselRouteMetadataId(),
    points: [...inbound, ...outbound.slice(1)],
    inboundTrack: buildVesselTrackMetrics(inbound),
    outboundTrack: buildVesselTrackMetrics(outbound),
  };
}

// Points along a track, two tiles apart.
function sampleVesselTrack(track) {
  const points = [];
  for (let d = 0; d < track.total; d += 2) points.push(evaluateVesselLogicalTrack(track, d));
  points.push(track.points.at(-1));
  return points;
}

function vesselRoutesConflict(first, second) {
  const apart = (a, b) => Math.hypot(a.row - b.row, a.col - b.col);
  if (apart(first.berth, second.berth) < VESSEL_VISUAL_CONFIG.berthConflictTiles) return true;
  const samples = (route) => [...sampleVesselTrack(route.inboundTrack), ...sampleVesselTrack(route.outboundTrack)];
  const others = samples(second);
  return samples(first).some((a) => others.some((b) => apart(a, b) < VESSEL_VISUAL_CONFIG.routeConflictTiles));
}

function getVesselTextureKey(cargoState, direction) {
  return VESSEL_ASSET_REGISTRY[cargoState]?.[direction]?.key
    ?? VESSEL_ASSET_REGISTRY.empty.ne.key;
}

// The middle of her hull at the waterline, on every one of her pictures (game.py: 22 m above it is the picture's middle;
// it is 1024 x 1024, a power of two).
// The sprite's origin is put there, on the source art and on the packaged copy (trimmed, resized and padded:
// scripts/prepare-release-assets.js) alike: so her hull lies on the vessel's logical point, and her wake with it.
const VESSEL_SOURCE_HULL_CENTRE = Object.freeze({ x: 512, y: 580.7 });
const VESSEL_TEXTURE_PATHS = new Map(Object.values(VESSEL_ASSET_REGISTRY)
  .flatMap((byDirection) => Object.values(byDirection)
    .flatMap((asset) => [[asset.key, asset.path], [asset.nightKey, asset.nightPath]])));

function getVesselHullMapping(sprite) {
  const frame = sprite?.frame;
  const path = VESSEL_TEXTURE_PATHS.get(sprite?.texture?.key);
  if (!frame || !path) return null;
  const mapping = typeof getModelTexturePixelMapping === 'function'
    ? getModelTexturePixelMapping(path, frame) : { resize: 1, offsetX: 0, offsetY: 0 };
  return {
    resize: mapping.resize,
    x: VESSEL_SOURCE_HULL_CENTRE.x * mapping.resize + mapping.offsetX,
    y: VESSEL_SOURCE_HULL_CENTRE.y * mapping.resize + mapping.offsetY,
  };
}

function fitVesselSpriteToHull(sprite) {
  const hull = getVesselHullMapping(sprite);
  if (!hull) return;
  sprite.setOrigin(hull.x / sprite.frame.width, hull.y / sprite.frame.height);
  sprite.setScale(VESSEL_VISUAL_CONFIG.vesselScale / hull.resize);
}

// Where the hull's centre is drawn, relative to the sprite's position, in world pixels: nought, once it is fitted.
function getVesselDrawnHullOffset(sprite) {
  const hull = getVesselHullMapping(sprite);
  if (!hull) return { x: 0, y: 0 };
  return {
    x: (hull.x - (sprite.originX ?? 0.5) * sprite.frame.width) * (sprite.scaleX ?? 1),
    y: (hull.y - (sprite.originY ?? 0.5) * sprite.frame.height) * (sprite.scaleY ?? 1),
  };
}

function setVesselSpriteTexture(sprite, key) {
  if (!sprite || sprite.texture?.key === key) return;
  sprite.setTexture(key);
  fitVesselSpriteToHull(sprite);
}

// What she shows now and next, [[cargo state, heading], ...]: a turn ahead of her, the next load at the quay, her way out.
function getVesselLooks(event) {
  const { route, phase, cargoState } = event;
  const now = [cargoState, event.heading];
  if (phase === 'cargo_exchange') return [now, [event.scenario.states[event.cargoStepIndex + 1] || cargoState, route.heading]];
  const track = phase === 'inbound' ? route.inboundTrack : route.outboundTrack;
  const next = track.segments.find((leg) => leg.startDistance > event.distance && leg.heading !== event.heading);
  return next ? [now, [cargoState, next.heading]] : [now];
}

const isVesselNight = (scene) => typeof streetLampsShouldBeLit === 'function' && !!streetLampsShouldBeLit(scene);

function getVesselLookKey(scene, [cargoState, heading], point, night) {
  const asset = VESSEL_ASSET_REGISTRY[cargoState]?.[getVesselHeadingDirection(scene, heading, point)];
  return night ? asset.nightKey : asset.key;
}

// The picture she shows now, lit while the street lamps are; until it has loaded, the other of the pair if that is there,
// or the one she has on. A single night picture, so her lights burn steadily.
function chooseVesselTexture(scene, event) {
  const state = getVesselVisualState(scene);
  const asset = VESSEL_ASSET_REGISTRY[event.cargoState]?.[event.direction] ?? VESSEL_ASSET_REGISTRY.empty.ne;
  const [wanted, other] = isVesselNight(scene) ? [asset.nightKey, asset.key] : [asset.key, asset.nightKey];
  if (scene.textures.exists(wanted)) return wanted;
  requestVesselTexture(scene, state, wanted);
  if (scene.textures.exists(other)) return other;
  return event.sprite?.texture?.key ?? null;
}

// Every frame: fetches what the ships under way are to show next and lets go of all the rest.
function releaseVesselTextures(scene, state) {
  if (!scene.textures?.remove || state.loading) return;
  const kept = new Set();
  const night = isVesselNight(scene);
  state.portStates.forEach((port) => {
    if (port.waitingFor) kept.add(port.waitingFor);
    const { event } = port;
    if (!event) return;
    if (event.sprite?.texture) kept.add(event.sprite.texture.key);
    getVesselLooks(event).forEach((look) => {
      const key = getVesselLookKey(scene, look, event.lastLogical, night);
      kept.add(key);
      requestVesselTexture(scene, state, key);
    });
  });
  VESSEL_TEXTURE_PATHS.forEach((_path, key) => {
    if (kept.has(key)) return;
    state.loadAttempts.delete(key);
    if (scene.textures.exists(key)) scene.textures.remove(key);
  });
}

function setVesselCargoState(event, cargoState) {
  event.cargoState = cargoState;      // shown by the next setVesselVisual
}

// Which side of her the land is on, on the screen: 'behind' it, she is drawn over everything along her length; with land
// 'before' her, everything there is drawn over her; else (null) by her middle, as any other object. A hull 17 tiles long
// has things beside her bow and her stern that lie well before and behind her middle.
function getVesselLandSide(event, point) {
  const key = `${Math.round(point.row)}:${Math.round(point.col)}:${event.heading}:${typeof mapRotation === 'number' ? mapRotation : 0}`;
  if (event.landSideKey === key) return event.landSide;
  event.landSideKey = key;
  event.landSide = null;
  if (typeof mapData === 'undefined' || typeof isoToScreen !== 'function') return null;
  const waterValue = typeof WATER === 'number' ? WATER : 5;
  const [dr, dc] = VESSEL_HEADING_STEPS[event.heading];
  const [sr, sc] = [Math.abs(dc), Math.abs(dr)];                 // across her
  const down = isoToScreen(point.col + sc, point.row + sr).y > isoToScreen(point.col, point.row).y ? 1 : -1;
  const landOn = (side) => {
    for (let along = -8; along <= 8; along += 2) {
      for (let across = 2; across <= 5; across++) {
        const tile = mapData[Math.round(point.row + dr * along + sr * side * across)]?.[Math.round(point.col + dc * along + sc * side * across)];
        if (tile !== undefined && tile !== waterValue) return true;
      }
    }
    return false;
  };
  event.landSide = landOn(down) ? 'before' : landOn(-down) ? 'behind' : null;
  return event.landSide;
}

function getVesselRenderDepth(event, world, logicalPoint) {
  if (typeof getWorldDepth !== 'function') return null;
  let depthY = world?.depthY;
  const landSide = logicalPoint && event?.heading ? getVesselLandSide(event, logicalPoint) : null;
  if (landSide) {
    const half = VESSEL_VISUAL_CONFIG.vesselLengthTiles / 2;
    const [dr, dc] = VESSEL_HEADING_STEPS[event.heading];
    const middle = isoToScreen(logicalPoint.col, logicalPoint.row).y;
    const reach = Math.abs(isoToScreen(logicalPoint.col + dc * half, logicalPoint.row + dr * half).y - middle);
    depthY += landSide === 'behind' ? reach : -reach;
  }
  const worldDepth = getWorldDepth('object', depthY);
  const anchor = event?.route?.berthAnchor;
  if (anchor?.nearBerthDepthMode !== 'front-of-port') return worldDepth;
  // in front of the quay she draws over the port's picture from the moment her bow comes up to it until her stern is
  // clear; never where her way takes her round behind it
  const berth = event.route?.berth;
  if (!berth || !logicalPoint) return worldDepth;
  const dr = logicalPoint.row - berth.row;
  const dc = logicalPoint.col - berth.col;
  const outward = { n: -dr, s: dr, e: dc, w: -dc }[event.route.side] ?? 0;
  if (outward < -0.05 || Math.hypot(dr, dc) > VESSEL_VISUAL_CONFIG.frontOfPortTiles) return worldDepth;
  const portDepth = Number(event.portSprite?.depth);
  if (!Number.isFinite(portDepth)) return worldDepth;
  return Math.max(worldDepth, portDepth + (Number(anchor.portDepthOffset) || 1));
}

/** `logicalPoint` { row, col, heading, sideways }. */
function setVesselVisual(scene, event, logicalPoint) {
  const world = getVesselWaterSurfacePoint(scene, logicalPoint.row, logicalPoint.col);
  event.heading = logicalPoint.heading;
  event.direction = getVesselHeadingDirection(scene, event.heading, logicalPoint);
  const key = chooseVesselTexture(scene, event);
  if (key) setVesselSpriteTexture(event.sprite, key);
  event.sprite.setPosition(world.x, world.y);
  const depth = getVesselRenderDepth(event, world, logicalPoint);
  if (Number.isFinite(depth)) event.sprite.setDepth(depth);
  event.lastWorld = world;
  event.lastLogical = logicalPoint;
  // 船尾浪花 (water-effects.js): none as she goes sideways
  if (typeof trackVesselWake === 'function') {
    trackVesselWake(scene, event, logicalPoint.col, logicalPoint.row, VESSEL_VISUAL_CONFIG.vesselLengthTiles, event.sprite.visible !== false,
      event.heading === 'n' || event.heading === 's' ? 'r' : 'c', getVesselDrawnHullOffset(event.sprite));
  }
}

function getVesselCalibrationLogicalPoint(scene, worldX, worldY) {
  if (typeof screenToIso !== 'function') return null;
  const surfaceOffset = (typeof BUILDING_SURFACE_Y_OFFSET === 'number' ? BUILDING_SURFACE_Y_OFFSET : 82)
    + (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) / 2;
  const logical = screenToIso(
    worldX - (Number(scene?.offsetX) || 0),
    worldY - (Number(scene?.offsetY) || 0) + surfaceOffset,
  );
  const row = Number(logical?.y);
  const col = Number(logical?.x);
  return Number.isFinite(row) && Number.isFinite(col) ? { row, col } : null;
}

function getVesselBerthCalibrationMeasurement(event, logical) {
  const side = event?.route?.side;
  const [portRow, portCol] = String(event?.portId || '').split(':').map(Number);
  if (!logical || !['n', 'e', 's', 'w'].includes(side)
    || !Number.isFinite(portRow) || !Number.isFinite(portCol)) return {};
  const record = typeof buildingData === 'undefined' ? null : buildingData[event.portId];
  const cols = Number(record?.footprintCols) || 4;
  const rows = Number(record?.footprintRows) || 4;
  const quayCenterRow = portRow + (rows - 1) / 2;
  const quayCenterCol = portCol + (cols - 1) / 2;
  const valuesForPoint = (point) => {
    if (!point) return null;
    if (side === 'n') {
      return { along: point.col - quayCenterCol, normal: portRow - point.row };
    }
    if (side === 's') {
      return { along: quayCenterCol - point.col, normal: point.row - (portRow + rows - 1) };
    }
    if (side === 'w') {
      return { along: quayCenterRow - point.row, normal: portCol - point.col };
    }
    return { along: point.row - quayCenterRow, normal: point.col - (portCol + cols - 1) };
  };
  const current = valuesForPoint(logical);
  const original = valuesForPoint(event.route.berth);
  return {
    quayCenterRow,
    quayCenterCol,
    alongFromQuayCenterTiles: current.along,
    normalFromQuayTiles: current.normal,
    alongDeltaTiles: original ? current.along - original.along : null,
    normalDeltaTiles: original ? current.normal - original.normal : null,
  };
}

function syncVesselBerthCalibration(scene, event) {
  if (typeof syncVisualRouteCalibrationTarget !== 'function' || !event?.sprite) return false;
  const docked = event.phase === 'cargo_exchange';
  if (!docked) {
    if (typeof clearVisualRouteCalibrationTarget === 'function') {
      clearVisualRouteCalibrationTarget(scene, event.id);
    }
    return false;
  }
  const paused = typeof simPaused !== 'undefined' && simPaused;
  const berthWorld = getVesselWaterSurfacePoint(scene, event.route.berth.row, event.route.berth.col);
  const visualVariant = getVesselHarborVisualVariant(event.route.side);
  return syncVisualRouteCalibrationTarget(scene, {
    id: event.id,
    kind: 'vessel-berth',
    label: '船舶停泊校正',
    slot: visualVariant,
    slots: ['ll', 'lr', 'ul', 'ur'],
    visualVariant,
    logicalSide: event.route.side,
    rotation: typeof mapRotation === 'number' ? mapRotation : 0,
    sprite: event.sprite,
    referenceSprite: event.portSprite,
    eligible: docked,
    paused,
    baselineWorld: { x: berthWorld.x, y: berthWorld.y },
    originalLogical: event.route.berth,
    worldToLogical: (worldX, worldY) => (
      getVesselCalibrationLogicalPoint(scene, worldX, worldY)
    ),
    measure: (logical) => getVesselBerthCalibrationMeasurement(event, logical),
    onMove: (worldX, worldY, logical) => {
      if (!logical) return;
      const iso = isoToScreen(logical.col, logical.row);
      const tileHeight = typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50;
      const depthY = iso.y + tileHeight / 2;
      if (typeof getWorldDepth === 'function') {
        event.sprite.setDepth(getWorldDepth('object', depthY));
      }
      event.lastWorld = { x: worldX, y: worldY, depthY };
      event.lastLogical = logical;
    },
  });
}

function destroyVesselEvent(scene, event) {
  if (typeof clearVisualRouteCalibrationTarget === 'function') {
    clearVisualRouteCalibrationTarget(scene, event?.id);
  }
  stopVesselEventSound(event);
  event?.sprite?.destroy?.();
}

// 'spawned', 'waiting' (for her first picture: asked again the next frame) or 'busy' (another ship in the way, or no picture)
function spawnVessel(scene, state, portState, portEntry, route, random = Math.random) {
  const busy = Array.from(state.portStates.values())
    .some((other) => other.event && vesselRoutesConflict(route, other.event.route));
  if (busy) return 'busy';
  const scenario = portState.nextScenario || (portState.nextScenario = getCargoScenarioDefinition(random()));
  const initialCargo = scenario.states[0];
  const start = evaluateVesselLogicalTrack(route.inboundTrack, 0);
  const key = getVesselLookKey(scene, [initialCargo, start.heading], start, isVesselNight(scene));
  if (!scene.textures.exists(key)) {
    portState.waitingFor = key;
    if (!state.loading && (state.loadAttempts.get(key) || 0) >= VESSEL_VISUAL_CONFIG.maxLoadAttempts) {
      portState.waitingFor = null;
      return 'busy';
    }
    requestVesselTexture(scene, state, key);
    return 'waiting';
  }
  portState.waitingFor = null;
  portState.nextScenario = null;
  const startWorld = getVesselWaterSurfacePoint(scene, start.row, start.col);
  const sprite = scene.add.image(startWorld.x, startWorld.y, key);
  if (typeof addToRenderLayer === 'function') addToRenderLayer(scene, sprite, 'objectLayer');
  sprite.setOrigin(0.5, 0.5);
  sprite.setScale(VESSEL_VISUAL_CONFIG.vesselScale);
  fitVesselSpriteToHull(sprite);
  if (scene.worldMask) sprite.setMask(scene.worldMask);
  const event = {
    id: `vessel_${state.nextId++}`,
    portId: portEntry.id,
    portSprite: getVesselFacilitySprite(scene, portEntry),
    route,
    scenario,
    sprite,
    cargoState: initialCargo,
    direction: getVesselHeadingDirection(scene, start.heading, start),
    heading: start.heading,
    phase: 'inbound',
    distance: 0,
    cargoStepIndex: 0,
    cargoStepTimerMs: 0,
    lastWorld: null,
    lastLogical: start,
    sound: null,
    soundBaseVolume: 0,
    soundPausedForSimulation: false,
  };
  portState.event = event;
  setVesselVisual(scene, event, start);
  if (typeof registerVehicleTrackingSprite === 'function') {
    registerVehicleTrackingSprite(event, 'vessel');
  }
  return 'spawned';
}

function updateVesselCargoExchange(event, scaledDelta, random = Math.random) {
  if (event.cargoStepTimerMs <= 0) {
    event.cargoStepTimerMs = event.cargoStepIndex === 0
      ? 4000
      : vesselRandomBetween(
        VESSEL_VISUAL_CONFIG.cargoStepMinMs,
        VESSEL_VISUAL_CONFIG.cargoStepMaxMs,
        random,
      );
    setVesselCargoState(event, event.scenario.states[event.cargoStepIndex]);
  }
  event.cargoStepTimerMs -= scaledDelta;
  if (event.cargoStepTimerMs > 0) return false;
  event.cargoStepIndex++;
  event.cargoStepTimerMs = 0;
  return event.cargoStepIndex >= event.scenario.states.length;
}

function updateVesselEvent(scene, state, portState, scaledDelta, random = Math.random) {
  const event = portState.event;
  if (!event) return;
  updateVesselEventSound(scene, event);
  if (!vesselPortStands(event.portId) || !event.portSprite?.active) {
    destroyVesselEvent(scene, event);
    portState.event = null;
    portState.cooldownMs = vesselRandomBetween(
      VESSEL_VISUAL_CONFIG.cooldownMinMs,
      VESSEL_VISUAL_CONFIG.cooldownMaxMs,
      random,
    );
    return;
  }
  if (syncVesselBerthCalibration(scene, event)) return;
  if (event.phase === 'cargo_exchange') {
    setVesselVisual(scene, event, { ...event.route.berth, heading: event.route.heading });
    if (updateVesselCargoExchange(event, scaledDelta, random)) {
      event.phase = 'outbound';
      event.distance = 0;
    }
    return;
  }
  const track = event.phase === 'inbound' ? event.route.inboundTrack : event.route.outboundTrack;
  const { sideways } = getVesselTrackSegment(track, event.distance);
  event.distance += (scaledDelta / 1000) * (sideways ? VESSEL_VISUAL_CONFIG.warpSpeedTilesPerSecond : VESSEL_VISUAL_CONFIG.vesselSpeedTilesPerSecond);
  if (event.distance >= track.total) {
    if (event.phase === 'inbound') {
      event.phase = 'cargo_exchange';
      event.distance = track.total;
      event.cargoStepIndex = 0;
      event.cargoStepTimerMs = 0;
      setVesselVisual(scene, event, { ...event.route.berth, heading: event.route.heading });
      startVesselEventSound(scene, event, VESSEL_AUDIO_CONFIG.horn);
      return;
    }
    destroyVesselEvent(scene, event);
    portState.event = null;
    portState.cooldownMs = vesselRandomBetween(
      VESSEL_VISUAL_CONFIG.cooldownMinMs,
      VESSEL_VISUAL_CONFIG.cooldownMaxMs,
      random,
    );
    return;
  }
  setVesselVisual(scene, event, evaluateVesselLogicalTrack(track, event.distance));
}

// The route to open water for a given berth almost never changes between one
// vessel visit and the next - only the camera view (does the cached exit
// point still lie off-screen?) or the underlying terrain can invalidate it.
// Reusing it skips a full-map planSeaPassage() search on every spawn
// cycle, which is expensive enough on a 256x256 map to stall the frame if it
// ran on every visit instead of once.
function isVesselRouteStillOutsideView(scene, route, rect) {
  const exitPoint = route?.points?.[0];
  if (!exitPoint) return false;
  if (exitPoint.offMap) return true;     // she comes in over the map's edge
  const exitWorld = getVesselWaterSurfacePoint(scene, exitPoint.row, exitPoint.col);
  return !vesselPointInRect(exitWorld, rect);
}

function getVesselPortRoute(scene, portState, entry, rect) {
  if (portState.route
    && portState.route.routeMetadataId === getVesselRouteMetadataId()
    && isVesselRouteStillOutsideView(scene, portState.route, rect)) {
    return portState.route;
  }
  const route = findVesselShipRoute(scene, entry, rect);
  portState.route = route ?? null;
  return route;
}

function updateVesselPorts(scene, state, scaledDelta, eligiblePorts, rect, allPorts, random = Math.random) {
  const eligibleById = new Map(eligiblePorts.map((entry) => [entry.id, entry]));
  allPorts.forEach((entry) => {
    if (!state.portStates.has(entry.id)) {
      state.portStates.set(entry.id, {
        cooldownMs: vesselRandomBetween(
          VESSEL_VISUAL_CONFIG.initialCooldownMinMs,
          VESSEL_VISUAL_CONFIG.initialCooldownMaxMs,
          random,
        ),
        event: null,
        route: null,
      });
    }
  });
  for (const [portId, portState] of state.portStates) {
    if (portState.event) {
      updateVesselEvent(scene, state, portState, scaledDelta, random);
      continue;
    }
    if (!vesselPortStands(portId)) {
      state.portStates.delete(portId);
      continue;
    }
    // The single most important gate in this file: everything past this
    // point - route caching/computation, spawning, texture loading - only
    // ever runs for a port that is actually near the current camera view.
    const entry = eligibleById.get(portId);
    if (!entry) continue;
    const weather = typeof city === 'undefined' ? null : city.weather;
    if (isVesselSevereWeather(weather)) continue;
    portState.cooldownMs = Math.max(0, portState.cooldownMs - scaledDelta);
    if (portState.cooldownMs > 0) continue;
    const route = getVesselPortRoute(scene, portState, entry, rect);
    const spawned = route ? spawnVessel(scene, state, portState, entry, route, random) : 'busy';
    if (spawned === 'busy') {
      portState.route = null;
      portState.cooldownMs = VESSEL_VISUAL_CONFIG.retryCooldownMs;
    }
  }
}

function setupVesselVisuals(scene) {
  return getVesselVisualState(scene);
}

function clearVesselVisuals(scene) {
  const state = scene?.vesselVisualState;
  if (!state) return;
  state.portStates.forEach((portState) => destroyVesselEvent(scene, portState.event));
  state.portStates.clear();
}

function invalidateVesselVisualView(scene, clear = false) {
  const state = getVesselVisualState(scene);
  if (!state) return;
  if (clear) clearVesselVisuals(scene);
}

function applyVesselWeatherRecovery(state, severe, random = Math.random) {
  if (state.severeWeatherActive && !severe) {
    const recovery = vesselRandomBetween(
      VESSEL_VISUAL_CONFIG.weatherRecoveryMinMs,
      VESSEL_VISUAL_CONFIG.weatherRecoveryMaxMs,
      random,
    );
    state.portStates.forEach((portState) => {
      portState.cooldownMs = Math.max(portState.cooldownMs, recovery);
    });
  }
  state.severeWeatherActive = severe;
}

function updateVesselVisuals(time, delta) {
  const scene = this;
  const state = getVesselVisualState(scene);
  const camera = scene?.cameras?.main;
  if (!state || !camera) return;
  if (scene.scene?.isVisible && !scene.scene.isVisible()) {
    clearVesselVisuals(scene);
    return;
  }
  if (typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode) {
    clearVesselVisuals(scene);
    return;
  }
  const paused = typeof simPaused !== 'undefined' && simPaused;
  const speedMultiplier = typeof getVehicleVisualSpeedMultiplier === 'function'
    ? getVehicleVisualSpeedMultiplier()
    : (paused ? 0 : Math.max(0, Number(typeof simSpeedMul === 'undefined' ? 1 : simSpeedMul) || 0));
  const scaledDelta = Math.min(VESSEL_VISUAL_CONFIG.maxDeltaMs, Math.max(0, Number(delta) || 0)) * speedMultiplier;
  const severe = isVesselSevereWeather(typeof city === 'undefined' ? null : city.weather);
  applyVesselWeatherRecovery(state, severe);
  const rect = getVesselCameraRect(scene, VESSEL_VISUAL_CONFIG.viewportPaddingTiles);
  const spawnRect = getVesselCameraRect(scene, 0);
  const canStart = camera.zoom >= VESSEL_VISUAL_CONFIG.zoomMin && !paused;
  const allPorts = getVesselPortEntries();
  const eligiblePorts = canStart && allPorts.length
    ? allPorts.filter((entry) => vesselFacilityIsNearView(scene, entry, rect))
    : [];
  releaseVesselTextures(scene, state);
  // No container_port anywhere in the city yet, or none of them are near the
  // camera: skip everything below, including the allPorts.forEach() port-
  // state bookkeeping in updateVesselPorts (nothing to book-keep).
  if (!allPorts.length) return;
  updateVesselPorts(scene, state, scaledDelta, eligiblePorts, spawnRect, allPorts);
}

const vesselVisualTestApi = {
  VESSEL_VISUAL_CONFIG,
  getVesselDrawnHullOffset,
  fitVesselSpriteToHull,
  chooseVesselTexture,
  releaseVesselTextures,
  VESSEL_AUDIO_CONFIG,
  VESSEL_DIRECTIONS,
  VESSEL_CARGO_STATES,
  VESSEL_ASSET_REGISTRY,
  CARGO_SCENARIO_DEFS,
  getVesselTextureDirection,
  getVesselCameraRect,
  vesselPointInRect,
  isVesselSevereWeather,
  getCargoScenarioDefinition,
  getVesselEventAudioVolume,
  startVesselEventSound,
  updateVesselEventSound,
  stopVesselEventSound,
  getHarborBerthCandidates,
  getVesselDockPoint,
  getVesselBerthAnchor,
  getVesselQuayNormalDistance,
  getVesselRouteMetadataId,
  getVesselRenderDepth,
  getVesselHarborVisualVariant,
  getVesselCalibrationLogicalPoint,
  getVesselBerthCalibrationMeasurement,
  syncVesselBerthCalibration,
  updateVesselEvent,
  findVesselShipRoute,
  isVesselRouteStillOutsideView,
  getVesselPortRoute,
  simplifyVesselTrack,
  buildVesselTrackMetrics,
  evaluateVesselLogicalTrack,
  vesselRoutesConflict,
  measureVesselLand,
  getVesselHeadingDirection,
  getVesselLooks,
  requestVesselTexture,
  setupVesselVisuals,
  updateVesselVisuals,
  clearVesselVisuals,
  invalidateVesselVisualView,
};

if (typeof module !== 'undefined' && module.exports) module.exports = vesselVisualTestApi;

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, {
    setupVesselVisuals,
    updateVesselVisuals,
    clearVesselVisuals,
    invalidateVesselVisualView,
  });
}
