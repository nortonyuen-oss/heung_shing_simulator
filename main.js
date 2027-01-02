
const TILE_WIDTH = 100;
const TILE_HEIGHT = 50;
const TILE_IMAGE_HEIGHT = 65;
const TILE_PICK_Y_OFFSET = TILE_IMAGE_HEIGHT;
const BUILDING_SURFACE_Y_OFFSET = TILE_IMAGE_HEIGHT - TILE_HEIGHT;
// Where a tile-centred prop (tree, debris) puts its foot, from isoToScreen's y. That y is the
// bottom of the 65 px tile image (tiles have origin 0.5,1), so the diamond's centre is 40 px
// above it; the foot goes a few px lower still so the art's small ground patch sits on the
// centre. (Trees used to be placed at +25 instead, which stood every tree and wreck on the
// tile diagonally in front of its own - you had to bulldoze the tile behind to remove it - and,
// sorted as if half a tile behind, let the house on the next tile draw over a tree in front.)
const TILE_PROP_FOOT_OFFSET_Y = -TILE_IMAGE_HEIGHT + TILE_HEIGHT / 2 + 4;
let MAP_WIDTH = 256;
let MAP_HEIGHT = 256;
// originX shifts the grid horizontally so it is centered on the screen
let ORIGIN_X = MAP_HEIGHT * (TILE_WIDTH / 2);

// Sets the live map size and recomputes everything derived from it at module-parse time
// (just ORIGIN_X today). Must run before any terrain copy or city-state reset for the new
// map - landing-screen.js's copyTerrainToWorld/resetGameState, save.js's applySaveData -
// since those allocate every per-tile layer at whatever MAP_WIDTH/MAP_HEIGHT already are.
function setMapDimensions(width, height) {
  MAP_WIDTH = Number.isFinite(width) && width > 0 ? Math.round(width) : 256;
  MAP_HEIGHT = Number.isFinite(height) && height > 0 ? Math.round(height) : 256;
  ORIGIN_X = MAP_HEIGHT * (TILE_WIDTH / 2);
}
// Terrain tile type constants (GROUND–HILL defined here; zones defined in constants.js)
const GROUND = 1;
const ROAD = 2;
const DIRT = 3;
const BEACH = 4;
const WATER = 5;
const HILL = 6;
const MAX_TERRAIN_HEIGHT = 8;
const HEIGHT_STEP_PIXELS = 13;
const TOOL_TERRAIN = {
  grass: GROUND,
  road: ROAD,
  dirt: DIRT,
  beach: BEACH,
  water: WATER,
  hill: HILL,
  raise: HILL,
  lower: HILL,
  flatten: HILL,
  bulldoze: GROUND,
};

let selectedTool = 'road';
// 地鐵's track tools, dragged and laid on pointerup (metro-surface.js): tool -> what it lays
// (and 電車路軌, tram.js)
const METRO_DRAG_TOOLS = new Map([['metro-track', 'track'], ['tram-track', 'tram'], ['light-rail-track', 'lightRail']]);
let isPainting = false;
let gameReady = false;
let lastEditedTile = null;
let dragStartTile  = null;   // {row,col} set on pointerdown — used for zone rect-fill
let lastPaintTile  = null;   // {row,col} updated each move — used for road Bresenham
let lastKnownTile  = null;   // {row,col} last valid tile from pointermove — zone rect end
let activeScene = null;
let currentSeed = createSeed();

// Rain and lightning, the sun, clouds and night, and lit windows: on for every player (their 畫質 is graphics-quality.js);
// the switches are for the tools and the smoke checks.
let weatherEffectsEnabled = true;
let dynamicLightingEnabled = true;
let buildingLightsEnabled = true;

function isWeatherEffectsEnabled() { return weatherEffectsEnabled; }
function isDynamicLightingEnabled() { return dynamicLightingEnabled; }
function isBuildingLightsEnabled() { return buildingLightsEnabled; }

function setWeatherEffectsEnabled(enabled) {
  weatherEffectsEnabled = !!enabled;
  if (activeScene) applyWeatherEffectsEnabledState(activeScene);
}

function setDynamicLightingEnabled(enabled) {
  dynamicLightingEnabled = !!enabled;
  if (activeScene) updateDynamicLighting(activeScene);
}

function setBuildingLightsEnabled(enabled) {
  buildingLightsEnabled = !!enabled;
  if (!buildingLightsEnabled && activeScene && typeof clearBuildingLights === 'function') clearBuildingLights(activeScene);
}

function applyWeatherEffectsEnabledState(scene) {
  if (!scene) return;
  if (!isWeatherEffectsEnabled()) {
    scene.rainEmitter?.stop();
    scene.currentRainTier = 'none';
    if (scene.lightningTimer) {
      scene.lightningTimer.remove();
      scene.lightningTimer = null;
    }
    scene.lightningFlash?.setAlpha(0);
  } else {
    scene.currentRainTier = null; // force re-application on the next tier check
  }
}

let selectedHouseIndices = {};
let selectedHouseSet = 'house';
let housePressTimer = null;
let didLongPressHouse = false;
let lastInspectTile = null;
let selectedParkId = 'open_ground';

// Terrain tool state
let selectedTerrainType = 'grass';
let terrainPressTimer = null;
let didLongPressTerrain = false;
let isTerrainCreatorMode = false;
let activeTerrainProfileType = 'custom';
let terrainMiniMapRaf = null;
let currentTerrainMetadata = null;

// Zone density state (per zone type; values = DENSITY_LOW|MED|HIGH = 1|2|3)
let selectedZoneDensity = { res: 1, com: 1, ind: 1 };
// 私人／公屋／居屋 for the residential zone tool (housing-types.js)
let selectedHousingType = 'private';
let selectedIndustrialType = 'regular';
let zonePressTimers = {};
let didLongPressZone = {};

// Overlay map state
let activeOverlay = null;   // 'pollution'|'crime'|'fire'|'population'|'landvalue'|null
let overlayCache  = {};     // cached computed pixel maps, invalidated each sim tick

// Overlay window — pan / zoom state
let mapViewZoom   = 1.0;
let mapViewPanX   = 0;
let mapViewPanY   = 0;

// Map rotation: 0=default, 1=90°CW, 2=180°, 3=270°CW
let mapRotation = 0;
const MAP_ZOOM_STEP = 1.1;
const MAP_KEYBOARD_PAN_SPEED = 620;
const heldMapPanKeys = new Set();
let mapKeyboardNavigationReady = false;
const PREVIEW_OVERLAY_DEPTH = 200000;
const WORLD_LAYER_DEPTHS = {
  terrain: 0,
  road: 100000,
  object: 200000,
  effect: 300000,
};
// Logical compatibility keys may outlive the asset that renders them. Resolve
// those aliases before preload/runtime lookup so Phaser decodes and uploads one
// canonical source instead of one source per legacy key.
const GLOBAL_TEXTURE_KEY_ALIASES = Object.freeze({
  hill_plateau: 'ground_full',
  park_small: 'park_small_open',
});

function resolveCanonicalTextureKey(key) {
  return GLOBAL_TEXTURE_KEY_ALIASES[key] ?? key;
}

function createWorldRenderLayers(scene) {
  if (!scene) return;
  scene.renderLayerMode = 'depth-bands';
}

function setGameWorldVisible(visible) {
  const scene = activeScene;
  if (!scene?.scene?.setVisible) return;
  const shouldShow = !!visible;
  scene.scene.setVisible(shouldShow);
  if (!shouldShow) {
    stopDragonBoatAudio(scene);
    if (typeof stopLionDanceAudio === 'function') stopLionDanceAudio(scene);
    if (typeof clearTrafficVisuals === 'function') clearTrafficVisuals(scene);
    if (typeof clearTransportVisuals === 'function') clearTransportVisuals(scene);
    if (typeof clearVesselVisuals === 'function') clearVesselVisuals(scene);
    if (typeof clearAircraftVisuals === 'function') clearAircraftVisuals(scene);
    return;
  }
  updateTerrainViewportCulling(scene, true);
  if (typeof invalidateTrafficVisualView === 'function') {
    invalidateTrafficVisualView(scene, true);
  }
  if (typeof invalidateTransportVisuals === 'function') {
    invalidateTransportVisuals(scene, true);
  }
  if (typeof invalidateVesselVisualView === 'function') {
    invalidateVesselVisualView(scene, true);
  }
  if (typeof invalidateAircraftVisualView === 'function') {
    invalidateAircraftVisualView(scene, true);
  }
}

// A road-key lookup for one whole-map rebuild pass (signals, lamps, railings, furniture):
// getRoadKey runs the carriageway-band scan, and those passes ask about the same tiles many
// times over, so each tile is read once and kept in a flat array for the pass.
function createRoadKeyReader() {
  const cache = isWorldGameActive() ? Object.create(null) : new Array(MAP_WIDTH * MAP_HEIGHT);
  return (row, col) => {
    if (row < 0 || col < 0 || row >= MAP_HEIGHT || col >= MAP_WIDTH) return null;
    const index = row * MAP_WIDTH + col;
    let key = cache[index];
    if (key === undefined) {
      key = isRoadLikeTile(row, col) ? getRoadKey(row, col) : null;
      cache[index] = key;
    }
    return key;
  };
}

function updateGameFrame(time, delta) {
  if (isWorldGameActive()) globalThis.__worldGameHost.update(time, delta);
  if (typeof recordVisualRoutePerformanceFrameStart === 'function') {
    recordVisualRoutePerformanceFrameStart(this);
  }
  // The raw frame delta, not Phaser's smoothed one: TimeStep averages the last
  // ten frames and, while the window is unfocused or still cooling down after
  // a load, clamps each to the 60fps target, so at 40fps the smoothed delta
  // sums to two thirds of real time and the clock crawls until the frame rate
  // recovers. The clock is wall-clock true; updateGameClock caps a single
  // frame at one second for the hidden-tab case.
  const clockDeltaMs = Number.isFinite(this.game?.loop?.rawDelta) ? this.game.loop.rawDelta : delta;
  if (typeof updateGameClock === 'function') updateGameClock(this, clockDeltaMs);
  // A calendar pulse queued by the clock runs a few steps per frame (simulation.js).
  if (typeof pumpCitySimulationPulse === 'function') pumpCitySimulationPulse();
  // At displayed 8x the full day/night cycle is one minute, so the old 500ms
  // ambient interval would visibly stair-step the sky. Ten updates/second keeps
  // colour and mask transitions smooth without redrawing the overlay every frame.
  if (typeof updateDynamicLighting === 'function' && time >= (this.nextDayNightVisualUpdateAt ?? 0)) {
    this.nextDayNightVisualUpdateAt = time + 100;
    updateDynamicLighting(this);
  }
  updateKeyboardMapPan(this, delta);
  if (typeof updatePowerLineVisuals === 'function') updatePowerLineVisuals(this);   // 電線 (power-lines.js)
  if (typeof updateTerrainVariation === 'function') updateTerrainVariation(this, time); // 地貌 (terrain-variation.js)
  if (typeof updateAttractCamera === 'function') updateAttractCamera(this, time);
  if (typeof beginVehicleTrackerFrame === 'function') beginVehicleTrackerFrame(this, time, delta);

  const profileSections = typeof isVisualRouteCalibrationTestModeEnabled === 'function'
    && isVisualRouteCalibrationTestModeEnabled()
    && typeof recordVisualRoutePerformanceDuration === 'function';
  let sectionStartedAt = profileSections ? performance.now() : 0;
  // Signals advance before traffic so a vehicle reads this frame's phase.
  if (typeof updateTrafficSignalVisuals === 'function') updateTrafficSignalVisuals(this, time, delta);
  if (typeof updateStreetLampVisuals === 'function') updateStreetLampVisuals(this, time);
  if (typeof advanceTransportVehicleMovement === 'function') advanceTransportVehicleMovement(this, delta);
  if (typeof updateTransportVisuals === 'function') updateTransportVisuals.call(this, time, delta);
  updateTrafficVisuals.call(this, time, delta);
  if (profileSections) {
    recordVisualRoutePerformanceDuration(this, 'traffic', performance.now() - sectionStartedAt);
    sectionStartedAt = performance.now();
  }
  updateVesselVisuals.call(this, time, delta);
  // 避風塘 boats: their positions follow the environment clock (typhoon-shelter-fleet.js)
  if (typeof updateTyphoonShelterBoats === 'function') updateTyphoonShelterBoats(this);
  // 超級遊艇「雲海」 while she calls at the city (visiting-yacht.js)
  if (typeof updateVisitingYacht === 'function') updateVisitingYacht(this);
  if (typeof updateFerries === 'function') updateFerries(this);
  // 郵輪碼頭: the terminals turned to the sea, and the cruise ships on their timetable (cruise-terminal.js)
  if (typeof updateCruiseShips === 'function') updateCruiseShips(this);
  // 沙田馬場: its two halves' art, by how the map is turned (racecourse.js)
  if (typeof updateRacecourses === 'function') updateRacecourses(this);
  // 信德中心: its three pieces' art, by how the map is turned (shun-tak.js)
  if (typeof updateShunTak === 'function') updateShunTak(this);
  // 香城大球場: its picture, by the map's turn and whether a match is on (football-stadium.js)
  if (typeof updateFootballStadium === 'function') updateFootballStadium(this);
  // 立法局大樓: its picture, by the map's turn (legislative-council.js)
  if (typeof updateLegislativeCouncil === 'function') updateLegislativeCouncil(this);
  // 聖約翰座堂, 美利樓 and the 海濱大酒店: their pieces' art the same way (landmark-lots.js)
  if (typeof updateLandmarkLots === 'function') updateLandmarkLots(this);
  // 大型寺廟, 會展, 醫院 and 大學: theirs, and the button that turns the one in hand (landmark-facing.js)
  if (typeof updateLandmarkFacings === 'function') updateLandmarkFacings(this);
  if (typeof updatePlacementGhost === 'function') updatePlacementGhost(this);
  // 貨櫃碼頭: its modules' layers, by the map's turn and the ships alongside (port-estate-city.js)
  if (typeof updatePortEstates === 'function') updatePortEstates(this);
  // 地鐵 lines, stations and trains drawn over the map in Transport Mode (metro.js)
  if (typeof updateMetroOverlay === 'function') updateMetroOverlay(this);
  // and the trains on the surface track (metro-surface-lines.js)
  if (typeof updateMetroSurfaceTrains === 'function') updateMetroSurfaceTrains(this);
  if (typeof updateTram === 'function') updateTram(this, delta);
  if (typeof updateLightRail === 'function') updateLightRail(this, delta);
  if (typeof updateTyphoonShelterBobbing === 'function') updateTyphoonShelterBobbing(this, time);
  if (typeof updateTyphoonShelterMarkets === 'function') updateTyphoonShelterMarkets(this, time);
  if (typeof updateTyphoonShelterBuildingLighting === 'function') updateTyphoonShelterBuildingLighting(this);
  if (typeof updateTyphoonShelterLights === 'function') updateTyphoonShelterLights(this, time);
  // after every vessel above has been drawn (water-effects.js)
  if (typeof updateVesselWakes === 'function') updateVesselWakes(this, time);
  if (profileSections) {
    recordVisualRoutePerformanceDuration(this, 'vessel', performance.now() - sectionStartedAt);
    sectionStartedAt = performance.now();
  }
  updateAircraftVisuals.call(this, time, delta);
  if (profileSections) {
    recordVisualRoutePerformanceDuration(this, 'aircraft', performance.now() - sectionStartedAt);
  }
  if (typeof syncVehicleTrackerTargetsBeforeRender === 'function') {
    syncVehicleTrackerTargetsBeforeRender(this, time);
  }
  // 建築顯示: the buildings see-through or hidden to their zone colours (building-view.js)
  if (typeof updateBuildingView === 'function') updateBuildingView(this, time);
  updateTerrainViewportCulling(this);
  if (typeof updateGroundChunks === 'function') updateGroundChunks(this);
  // each building's picture at the size this view needs (asset-lod.js)
  if (typeof updateBuildingLod === 'function') updateBuildingLod(this);
  if (typeof updateGraphicsQuality === 'function') updateGraphicsQuality(this, time);
  if (typeof updateBuildingLights === 'function'
    && (typeof isBuildingLightsEnabled !== 'function' || isBuildingLightsEnabled())
    && !(typeof isAttractLightsSuppressed === 'function' && isAttractLightsSuppressed())) {
    updateBuildingLights(this, time);
  }
  // 機場夜景: runway, taxiway and apron lights, the terminals' glass, the towers' beacons (airport-lights.js)
  if (typeof updateAirportLights === 'function'
    && !(typeof isAttractLightsSuppressed === 'function' && isAttractLightsSuppressed())) {
    updateAirportLights(this, time);
  }
  if (typeof updateSeaFlowAnimation === 'function') updateSeaFlowAnimation(this, time);
  // 海濱步道: a tile a road, building or the sea has since taken goes (promenade.js)
  if (typeof updatePromenade === 'function') updatePromenade(this, time);
  // 模組機場: a tile a road or building has since taken goes; its tool rows follow the council (airfield.js)
  if (typeof updateAirfield === 'function') updateAirfield(this, time);
  // 節慶: the festivals on this month, their decorations and notices (festival-sprites.js)
  if (typeof updateBunHillMapEvent === 'function') updateBunHillMapEvent(this, time);
  if (!this.bunHillEventSession) {
    if (typeof updateBunHillLiveEvent === 'function') updateBunHillLiveEvent(this, time);
    if (typeof updateDragonBoat === 'function') updateDragonBoat(this, time);
    updateDragonBoatAudio(this);
    if (typeof updateFestivals === 'function') updateFestivals(this, time);
  }
  // 霓虹招牌: the old walk-ups' signs, lit with the street lamps (building-signs.js)
  if (typeof updateBuildingSigns === 'function') updateBuildingSigns(this, time);
  // 平日小食墟: event_ground venues a festival has not claimed right now (street-food-sprites.js)
  if (typeof updateStreetFoodMarkets === 'function') updateStreetFoodMarkets(this, time);
  // 行花市: people in the 年宵 markets' aisles (festival-visitors.js)
  if (typeof updateFestivalVisitors === 'function') updateFestivalVisitors(this, time);
  // 發現 UFO: it moves, so every frame (festival-ufo.js)
  if (!this.bunHillEventSession && typeof updateUfo === 'function') updateUfo(this, time);
  if (typeof updateLionDance === 'function') updateLionDance(this, time);
  // 中秋: the fire dragon's march, the fire at the 煲蠟 tins (festival-mid-autumn.js)
  if (typeof updateMidAutumn === 'function') updateMidAutumn(this, time);
  // 年初二煙花匯演 (festival-fireworks.js)
  if (typeof updateLnyFireworks === 'function') updateLnyFireworks(this, time);
  // 市長日: the mayor's birthday month, fireworks at eight (festival-fireworks.js)
  if (typeof updateMayorDay === 'function') updateMayorDay(this, time);
  // 盂蘭: fire light, smoke, the green ghost lights (festival-yulan.js)
  if (typeof updateYulan === 'function') updateYulan(this, time);
  if (typeof updateShoreReflections === 'function') updateShoreReflections(this, time);
  if (typeof updateRainRipples === 'function') updateRainRipples(this, time);
  if (typeof finalizeVehicleTrackerCameraCulling === 'function') {
    finalizeVehicleTrackerCameraCulling(this);
  }
  if (typeof updateVisualRoutePerformanceProfiler === 'function') {
    updateVisualRoutePerformanceProfiler(this, time, delta);
  }
}

function addToRenderLayer(scene, child, layerName) {
  if (typeof syncVehicleTrackerObjectCameraFilters === 'function') {
    syncVehicleTrackerObjectCameraFilters(scene, child);
  }
  return child;
}

function sortRenderLayer(scene, layerName) {
  if (!scene) return;
}

function sortWorldRenderLayers(scene) {
  if (!scene) return;
}

function getWorldDepth(layerName, localDepth = 0) {
  return (WORLD_LAYER_DEPTHS[layerName] ?? 0) + (Number(localDepth) || 0);
}

function getPreviewOverlayDepth(offset = 0) {
  return getWorldDepth('effect', PREVIEW_OVERLAY_DEPTH + offset);
}

function resolveTileTextureKey(logicalKey) {
  if (typeof getRoadTileTextureKey === 'function') {
    const textureKey = getRoadTileTextureKey(logicalKey);
    if (activeScene?.textures?.exists && !activeScene.textures.exists(textureKey)) {
      return resolveCanonicalTextureKey(
        getRoadTileTextureKey(logicalKey, ROAD_TILE_SET_LEGACY_ID),
      );
    }
    return resolveCanonicalTextureKey(textureKey);
  }
  return resolveCanonicalTextureKey(logicalKey);
}

// Call after any setTexture on a terrain/road sprite: a road piece is drawn at a tile's size
// (getRoadTextureDisplayScale, road-tile-sets.js); everything else is 1.
function applyTileTextureDisplayScale(sprite) {
  if (!sprite) return;
  const scale = typeof getRoadTextureDisplayScale === 'function'
    ? getRoadTextureDisplayScale(sprite.texture)
    : 1;
  if (sprite.scaleX !== scale || sprite.scaleY !== scale) sprite.setScale(scale);
}

function ensurePreviewOverlayDepth(scene) {
  if (!scene) return;
  scene.zonePreviewGraphic?.setDepth?.(getPreviewOverlayDepth());
  scene.bridgePreviewGraphic?.setDepth?.(getPreviewOverlayDepth());
  scene.buildingGuideGraphic?.setDepth?.(getPreviewOverlayDepth());
  scene.inspectHighlightGraphic?.setDepth?.(getPreviewOverlayDepth(1));
  sortWorldRenderLayers(scene);
}

// Zone density option definitions
const ZONE_DENSITY_OPTIONS = [
  { density: 1, labelKey: 'density.low',    costNote: '×1.0' },
  { density: 2, labelKey: 'density.medium', costNote: '×1.5' },
  { density: 3, labelKey: 'density.high',   costNote: '×2.5' },
];

const PARK_OPTIONS = [
  {
    id: 'open_ground',
    type: 'park_small',
    spriteKey: 'park_small_open',
    titleKey: 'park.openGround',
    badge: '1x1',
    icon: '🌳',
    cost: COST_PARK_SMALL,
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    id: 'playground',
    type: 'park_small',
    spriteKey: 'park_small_playground',
    titleKey: 'park.playground',
    badge: '1x1',
    icon: '🎠',
    cost: COST_PARK_SMALL,
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    id: 'garden_plaza',
    type: 'park_small',
    spriteKey: 'park_small_garden',
    titleKey: 'park.gardenPlaza',
    badge: '1x1',
    icon: '🏵',
    cost: COST_PARK_SMALL,
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    id: 'plaza_square',
    type: 'park_small',
    spriteKey: 'park_small_plaza',
    titleKey: 'park.plazaSquare',
    badge: '1x1',
    icon: '🎪',
    cost: COST_PARK_SMALL,
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    // 冬菇亭 (Norton, 2026-11-28: 做屋村設施): one to a 公屋邨, planned with it (housing-estates.js);
    // estateOnly keeps it out of the park menus
    id: 'food_pavilion',
    type: 'park_small',
    spriteKey: 'park_small_food_pavilion',
    titleKey: 'park.foodPavilion',
    badge: '1x1',
    icon: '🍜',
    cost: COST_PARK_SMALL,
    footprintCols: 1,
    footprintRows: 1,
    estateOnly: true,
  },
  {
    id: 'event_ground',
    type: 'event_ground',
    spriteKey: 'event_ground',
    titleKey: 'park.eventGround',
    badge: '1x1',
    icon: '▧',
    cost: COST_EVENT_GROUND,
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    id: 'palm_court',
    type: 'park_small',
    spriteKey: 'park_small_palm',
    titleKey: 'park.palmCourt',
    badge: '2x2',
    icon: '🌴',
    cost: COST_PARK_SMALL * 2,
    footprintCols: 2,
    footprintRows: 2,
  },
  {
    id: 'large_park',
    type: 'park_large',
    spriteKey: 'park_large',
    titleKey: 'park.largePark',
    badge: '3x3',
    icon: '🌲',
    cost: COST_PARK_LARGE,
    footprintCols: 3,
    footprintRows: 3,
  },
  {
    id: 'premium_plaza',
    type: 'park_large',
    spriteKey: 'park_large_highscore',
    titleKey: 'park.premiumPlaza',
    badge: '2x2',
    icon: '✨',
    cost: COST_PARK_LARGE,
    footprintCols: 2,
    footprintRows: 2,
  },
  {
    id: 'swimming_pool',
    type: 'park_large',
    spriteKey: 'park_large_pool',
    titleKey: 'park.swimmingPool',
    badge: '3x3',
    icon: '🏊',
    cost: COST_PARK_LARGE,
    footprintCols: 3,
    footprintRows: 3,
  },
  {
    id: 'victoria_park',
    type: 'park_flagship',
    spriteKey: 'park_flagship_victoria',
    titleKey: 'park.victoriaPark',
    badge: '4x4',
    icon: '🎡',
    cost: COST_PARK_FLAGSHIP,
    footprintCols: 4,
    footprintRows: 4,
  },
];

const SPORT_GROUND_OPTIONS = [
  {
    id: 'sports_ground_small',
    type: 'sports_ground_small',
    spriteKey: 'sports_ground_2x2',
    titleKey: 'sportsGround.small',
    badge: '2x2',
    icon: '⚽',
    cost: COST_SPORTS_GROUND_SMALL,
    footprintCols: 2,
    footprintRows: 2,
  },
  {
    id: 'sports_ground_large',
    type: 'sports_ground_large',
    spriteKey: 'sports_ground_3x3',
    titleKey: 'sportsGround.large',
    badge: '3x3',
    icon: '🏟',
    cost: COST_SPORTS_GROUND_LARGE,
    footprintCols: 3,
    footprintRows: 3,
  },
];

function getTerrainLabel(option) {
  return t(option.titleKey);
}

// 住宅 and 商業 land read as 港式 甲／乙／丙類 (Norton 2026-12-22); 工業 keeps 低／中／高密度.
function getDensityLabel(density, zoneType = null) {
  const level = { 1: 'low', 2: 'medium', 3: 'high' }[density];
  if (!level) return '';
  const grouped = zoneType === 'res' || zoneType === 'com' || zoneType === ZONE_RES || zoneType === ZONE_COM;
  return t(grouped ? `density.group.${level}` : `density.${level}`);
}

function getZoneLabel(type) {
  return t({ res: 'zone.residential', com: 'zone.commercial', ind: 'zone.industrial' }[type]);
}

function getParkLabel(option) {
  return t(option.titleKey);
}

function getTerrainName(tileType) {
  return t({
    [GROUND]: 'terrain.ground',
    [ROAD]: 'terrain.road',
    [DIRT]: 'terrain.dirt',
    [BEACH]: 'terrain.beach',
    [WATER]: 'terrain.water',
    [HILL]: 'terrain.hill',
  }[tileType] ?? 'terrain.unknown');
}

// the residential sub-label of a record: 公屋／居屋 by its art (housing-types.js), else its wealth tier
function getResidentialSubLabelKey(record) {
  const housingType = typeof getBuildingHousingType === 'function' ? getBuildingHousingType(record) : null;
  return housingType === 'public' || housingType === 'hos' ? housingType : (record?.wealthTier ?? 'L');
}

function getZoneName(zone, row = null, col = null) {
  if (zone === ZONE_IND && row !== null && typeof getIndustrialZoneType === 'function' && getIndustrialZoneType(row, col) === 'science') {
    return t('zone.industry.science');
  }
  if (zone === ZONE_RES && row !== null && typeof getHousingZoneType === 'function') {
    const housingType = getHousingZoneType(row, col);
    if (housingType !== 'private') return t(`zone.housing.${housingType}`);
  }
  if (zone === ZONE_RES) return t('zone.residential');
  if (zone === ZONE_COM) return t('zone.commercial');
  if (zone === ZONE_IND) return t('zone.industrial');
  return t('inspect.noZone');
}

function getBuildingTypeLabel(type) {
  const key = {
    residential: 'building.residential',
    commercial: 'building.commercial',
    industrial: 'building.industrial',
    power_plant_coal:    'building.coalPlant',
    power_plant_solar:   'building.solarPlant',
    power_plant_nuclear: 'building.nuclearPlant',
    fire_station: 'building.fireStation',
    police_station: 'building.policeStation',
    primary_school: 'building.primarySchool',
    secondary_school: 'building.secondarySchool',
    library: 'building.library',
    community_college: 'building.communityCollege',
    university: 'building.university',
    hospital: 'building.hospital',
    legislative_council: 'building.legislativeCouncil',
    stock_exchange: 'building.stockExchange',
    public_market: 'building.publicMarket',
    community_centre: 'building.communityCentre',
    cruise_terminal: 'building.cruiseTerminal',
    container_port: 'building.containerPort',
    container_port_module: 'building.containerPort',
    walled_city_park: 'building.walledCityPark',
    wetland_park: 'building.wetlandPark',
    racecourse: 'building.racecourse',
    shun_tak_centre: 'building.shunTakCentre',
    waterfront_hotel: 'building.waterfrontHotel',
    macau_terminal: 'building.macauTerminal',
    gateway_towers: 'building.gatewayTowers',
    ocean_centre: 'building.oceanCentre',
    ocean_terminal: 'building.oceanTerminal',
    park_small: 'building.smallPark',
    park_large: 'building.largePark',
    airport: 'building.airport',
    airport_terminal: 'building.airportTerminal',
    airport_runway: 'building.airportRunway',
    airport_tower_small: 'building.airportTowerSmall',
    airport_tower_large: 'building.airportTowerLarge',
    airport_radar: 'building.airportRadar',
    airport_light_mast: 'building.airportLightMast',
    airport_fire_station: 'building.airportFireStation',
    airport_fuel_farm: 'building.airportFuelFarm',
    airport_car_park: 'building.airportCarPark',
    airport_terminal_small: 'building.airportTerminalSmall',
    airport_terminal_medium: 'building.airportTerminalMedium',
    heritage_temple: 'building.heritageTemple',
    fish_market: 'building.fishMarket',
    seafood_restaurant: 'building.seafoodRestaurant',
    fish_loading_bay: 'building.fishLoadingBay',
    yacht_club: 'building.yachtClub',
    gold_coast_hotel: 'building.goldCoastHotel',
    grand_temple: 'building.grandTemple',
    heritage_church: 'building.heritageChurch',
    indoor_coliseum: 'building.indoorColiseum',
  }[type];
  if (key) return t(key);
  // the landmarks with no name of their own (大佛, 文化中心...) go by their tool's
  const toolKey = `toolRow.${String(type).replace(/_([a-z])/g, (_, ch) => ch.toUpperCase())}`;
  const toolName = t(toolKey);
  return toolName && toolName !== toolKey ? toolName : type;
}

// Residential is keyed by wealthTier (L/M/H/UH) - see sim-wealth-districts.js
// - not by population-growth level like commercial/industrial still are.
function getBuildingSubLabel(type, levelOrWealthTier) {
  const keys = {
    residential: {
      L: 'building.lowRentResidence', M: 'building.privateResidence', H: 'building.wealthyResidence', UH: 'building.mansion',
      // 公屋／居屋 art (housing-types.js), whatever its wealth tier
      public: 'building.publicEstate', hos: 'building.hosCourt',
    },
    commercial: { 1: 'building.shop', 2: 'building.commercialBlock', 3: 'building.officeTower' },
    industrial: { 1: 'building.factory', 2: 'building.industrialComplex', 3: 'building.heavyIndustry' },
  };
  return keys[type]?.[levelOrWealthTier] ? t(keys[type][levelOrWealthTier]) : null;
}

// Map data: 1=ground, 2=road, 3=dirt, 4=beach, 5=water, 6=hill
let mapData = createFilledTypedMap(Uint8Array, GROUND);

const config = {
  type: getGameRendererPreference() === 'canvas' ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#87ceeb',
  render: {
    antialias: true,
    antialiasGL: true,
    pixelArt: false,
    roundPixels: false,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
  },
  loader: globalThis.HEUNG_SHING_CONFIG?.platform === 'web'
    ? { maxParallelDownloads: 6, xhrSettings: { timeout: 60000 } } : {},
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: '100%',
    height: '100%',
  },
  // Phaser's hard limiter compares an rAF gap with a fixed interval. On both
  // 60 Hz and variable-refresh displays that quantizes otherwise healthy frame
  // pacing to an integer divisor (the profiler observed 30-40 fps with light
  // update/render work). Let rAF follow the display; `target` still supplies
  // delta smoothing and panic thresholds without rejecting display frames.
  fps: {
    target: 60,
    limit: 0,
  },
  scene: { preload, create, update: updateGameFrame },
};

initializeGame();

async function initializeGame() {
  // The menu is plain DOM UI and must stay usable while model discovery and
  // Phaser's heavier startup work are still in flight. In particular, players
  // need to be able to leave fullscreen even if asset loading stalls.
  setupMenuBar();
  // main.js runs partway down the page: the scripts after it (tool-menu.js, terrain-presets.js,
  // world/world-game-host.js…) must all be in before the steps below use them. The awaits here
  // usually outlast the parse, but on a reload with every file cached they can settle first -
  // then updateTerrainToolUi() threw on TERRAIN_OPTIONS and the game never started.
  if (document.readyState === 'loading') {
    await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  await globalThis.HeungShingStorage?.initialize();
  await loadModelAssetManifest();
  houseModelSets = await discoverHouseModelSets();
  commercialBuildingModels = await discoverCommercialBuildingModels();
  industrialBuildingModels = await discoverIndustrialBuildingModels();
  setupToolMenu();
  setupRoadTileSetWindow();
  applyStoredMusicVolume();
  updateHouseToolUi();
  updateTerrainToolUi();
  updateZoneDensityBadges();
  updateParkToolUi();
  new Phaser.Game(config);
}

function preload() {
  const roadPath = 'kenney_isometric-roads/png/';
  const allHouseModels = Object.values(houseModelSets).flat().filter((model) => !model.legacy);
  const initialHouseModels = dedupeZoneModelsByKey([
    ...selectInitialZoneModelsForPreload(allHouseModels),
    ...(globalThis.HEUNG_SHING_CONFIG?.platform === 'web' ? [] : selectForcedWealthTierModels(allHouseModels, ['H', 'UH'])),
    // 公屋區／居屋區 grow only from these, so they must be selectable from the start
    ...allHouseModels.filter((model) => model.housingType === 'public' || model.housingType === 'hos'),
  ]);
  const initialCommercialModels = selectInitialZoneModelsForPreload(commercialBuildingModels);
  const initialIndustrialModels = dedupeZoneModelsByKey([
    ...selectInitialZoneModelsForPreload(industrialBuildingModels),
    ...selectInitialZoneModelsForPreload(industrialBuildingModels.filter(isScienceParkModel)),
  ]);
  [...initialHouseModels, ...initialCommercialModels, ...initialIndustrialModels]
    .forEach((model) => initialZoneTextureKeys.add(model.key));

  setupPreloadProgressUi(this);

  (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' ? [] : MUSIC_TRACKS).forEach((track) => {
    this.load.audio(track.key, track.file);
  });
  // (the browser version streams the street and the storm: audio.js isStreamedGameAudio)
  AMBIENT_TRACKS.filter((track) => !isStreamedGameAudio(track.key)).forEach((track) => {
    this.load.audio(track.key, track.file);
  });
  (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' ? [] : SFX_TRACKS).forEach((track) => {
    this.load.audio(track.key, track.file);
  });
  // The legacy Models/PNG tileset is no longer shipped. Old saves are migrated
  // to the current model catalog during load, so requesting its 78 missing PNGs
  // here only delayed startup with 78 guaranteed 404 responses.
  initialHouseModels.forEach((model) => {
    this.load.image(model.key, model.path);
  });
  initialCommercialModels.forEach((model) => {
    this.load.image(model.key, model.path);
  });
  initialIndustrialModels.forEach((model) => {
    this.load.image(model.key, model.path);
  });
  // Parks: art paths live in PARK_MODELS (constants.js) so the night bake and
  // the light calibrator see the same table.
  Object.values(PARK_MODELS).forEach((model) => {
    if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
    this.load.image(model.spriteKey, getFixedBuildingModelLoadPath(model));
  });
  // Sports grounds are service models and are queued with the fixed models below.
  const fixedBuildingModels = [
    ...getPowerPlantModelEntries().map(([, model]) => model),
    ...Object.keys(SERVICE_BUILDING_MODELS).flatMap(getServiceBuildingModelsWithLegacy),
    ...Object.keys(SPECIAL_BUILDING_MODELS).flatMap(getAllSpecialBuildingModels),
    ...Object.values(HARBOR_MODELS),
    ...Object.values(BUS_DEPOT_MODELS),
  ];
  const queuedFixedTextureKeys = new Set();
  fixedBuildingModels.forEach((model) => {
    if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
    if (model.onDemand) return;
    const textureKey = getFixedBuildingTextureKey(model);
    if (!textureKey || queuedFixedTextureKeys.has(textureKey)) return;
    queuedFixedTextureKeys.add(textureKey);
    this.load.image(textureKey, getFixedBuildingModelLoadPath(model));
  });

  this.load.image('ground_full', `${roadPath}grassWhole.png`);
  this.load.image('dirt_full', `${roadPath}dirtDouble.png`);
  if (typeof getRoadTileSets === 'function') {
    getRoadTileSets().forEach((set) => {
      getRoadPiecePreloads(set.id).forEach(({ key, path }) => this.load.image(key, path));
    });
  }
  if (typeof getRailwayTrackAssets === 'function') {
    getRailwayTrackAssets().forEach(({ textureKey, path }) => {
      this.load.image(textureKey, resolveModelAssetPath(path));
    });
  }

  this.load.image('water_full', `${roadPath}water.png`);
  this.load.image('water_edge_n', `${roadPath}waterE.png`);
  this.load.image('water_edge_e', `${roadPath}waterS.png`);
  this.load.image('water_edge_s', `${roadPath}waterW.png`);
  this.load.image('water_edge_w', `${roadPath}waterN.png`);
  this.load.image('water_corner_ne', `${roadPath}waterES.png`);
  this.load.image('water_corner_se', `${roadPath}waterSW.png`);
  this.load.image('water_corner_sw', `${roadPath}waterNW.png`);
  this.load.image('water_corner_nw', `${roadPath}waterNE.png`);
  this.load.image('water_corner_land_ne', `${roadPath}waterCornerNE.png`);
  this.load.image('water_corner_land_se', `${roadPath}waterCornerES.png`);
  this.load.image('water_corner_land_sw', `${roadPath}waterCornerSW.png`);
  this.load.image('water_corner_land_nw', `${roadPath}waterCornerNW.png`);

  this.load.image('beach_full', `${roadPath}beach.png`);
  this.load.image('beach_edge_n', `${roadPath}beachW.png`);
  this.load.image('beach_edge_e', `${roadPath}beachN.png`);
  this.load.image('beach_edge_s', `${roadPath}beachE.png`);
  this.load.image('beach_edge_w', `${roadPath}beachS.png`);
  this.load.image('beach_corner_ne', `${roadPath}beachES.png`);
  this.load.image('beach_corner_se', `${roadPath}beachSW.png`);
  this.load.image('beach_corner_sw', `${roadPath}beachNW.png`);
  this.load.image('beach_corner_nw', `${roadPath}beachNE.png`);
  this.load.image('beach_corner_water_ne', `${roadPath}beachCornerNE.png`);
  this.load.image('beach_corner_water_se', `${roadPath}beachCornerES.png`);
  this.load.image('beach_corner_water_sw', `${roadPath}beachCornerSW.png`);
  this.load.image('beach_corner_water_nw', `${roadPath}beachCornerNW.png`);

  this.load.image('hill_edge_n', `${roadPath}hillE.png`);
  this.load.image('hill_edge_e', `${roadPath}hillS.png`);
  this.load.image('hill_edge_s', `${roadPath}hillW.png`);
  this.load.image('hill_edge_w', `${roadPath}hillN.png`);
  this.load.image('hill_corner_ne', `${roadPath}hillES.png`);
  this.load.image('hill_corner_se', `${roadPath}hillSW.png`);
  this.load.image('hill_corner_sw', `${roadPath}hillNW.png`);
  this.load.image('hill_corner_nw', `${roadPath}hillNE.png`);

  for (let i = 1; i <= 15; i++) {
    const key = `tree${String(i).padStart(2, '0')}`;
    this.load.image(key, resolveModelAssetPath(`Models/trees/${key}.png`));
  }

  // Bare-land debris (derelict vehicles/containers scattered on dirt tiles,
  // see BARE_LAND_DEBRIS_KINDS in model-catalog.js)
  this.load.image('bareland_car',              resolveModelAssetPath('Models/bareLand/car.PNG'));
  this.load.image('bareland_car_wreck',        resolveModelAssetPath('Models/bareLand/car2.PNG'));
  this.load.image('bareland_van',              resolveModelAssetPath('Models/bareLand/miniVan.PNG'));
  this.load.image('bareland_truck',            resolveModelAssetPath('Models/bareLand/truck.PNG'));
  this.load.image('bareland_container_single', resolveModelAssetPath('Models/bareLand/container1.PNG'));
  this.load.image('bareland_container_double', resolveModelAssetPath('Models/bareLand/container2.PNG'));
  this.load.image('bareland_container_quad',   resolveModelAssetPath('Models/bareLand/container3.PNG'));
  this.load.image('bareland_container_fenced', resolveModelAssetPath('Models/bareLand/container4.PNG'));

  // Bus stop shoulder props (decorative road prop, see BUS_STOP_* constants)
  this.load.image('bus_stop_ur', resolveModelAssetPath('Models/busStop/busStop_UR.png'));
  this.load.image('bus_stop_ul', resolveModelAssetPath('Models/busStop/busStop_UL.png'));
  this.load.image('bus_stop_ll', resolveModelAssetPath('Models/busStop/busStop_LL.png'));
  this.load.image('bus_stop_lr', resolveModelAssetPath('Models/busStop/busStop_LR.png'));

  // Junction traffic signal poles: one baked texture per facing and lamp state (traffic-signals.js)
  if (typeof TRAFFIC_SIGNAL_TEXTURE_FILES !== 'undefined') {
    Object.entries(TRAFFIC_SIGNAL_TEXTURE_FILES).forEach(([key, file]) => {
      this.load.image(key, resolvePropAssetPath(file, TRAFFIC_SIGNAL_SOURCE_CANVAS));
    });
  }
  // Street lamp posts: day and baked night texture per arm direction (street-lamps.js)
  if (typeof STREET_LAMP_TEXTURE_FILES !== 'undefined') {
    Object.entries(STREET_LAMP_TEXTURE_FILES).forEach(([key, file]) => {
      this.load.image(key, resolvePropAssetPath(file, STREET_LAMP_SOURCE_CANVAS));
    });
  }
  // Bridge parapets: one segment per screen axis plus the ramp shears (bridge-parapets.js)
  if (typeof BRIDGE_PARAPET_TEXTURE_FILES !== 'undefined') {
    Object.entries(BRIDGE_PARAPET_TEXTURE_FILES).forEach(([key, file]) => {
      this.load.image(key, resolvePropAssetPath(file, BRIDGE_PARAPET_SOURCE_CANVAS));
    });
  }
  // Pedestrian railings: one run per screen axis (pedestrian-railings.js)
  if (typeof PEDESTRIAN_RAILING_TEXTURE_FILES !== 'undefined') {
    Object.entries(PEDESTRIAN_RAILING_TEXTURE_FILES).forEach(([key, file]) => {
      this.load.image(key, resolvePropAssetPath(file, PEDESTRIAN_RAILING_SOURCE_CANVAS));
    });
  }
  // Roadside furniture: bins, cabinets, posting boxes, parking meters (street-furniture.js)
  if (typeof STREET_FURNITURE_TEXTURE_FILES !== 'undefined') {
    Object.entries(STREET_FURNITURE_TEXTURE_FILES).forEach(([key, file]) => {
      this.load.image(key, resolvePropAssetPath(file, STREET_FURNITURE_SOURCE_CANVAS));
    });
  }
}

function create() {
  installFrameErrorGuard(this.game);
  installVertexUploadShim(this.game?.renderer);
  installAdaptiveDepthSort(this.sys?.displayList);
  if (typeof installCanvasResolution === 'function') installCanvasResolution(this.game);
  packStreetPropTextures(this);
  if (typeof watchGraphicsCrash === 'function') watchGraphicsCrash();
  activeScene = this;
  if (typeof setupVisualRoutePerformanceHooks === 'function') {
    setupVisualRoutePerformanceHooks(this);
  }
  prepareHouseModelMetadata(this);
  prepareCommercialBuildingModelMetadata(this);
  prepareIndustrialBuildingModelMetadata(this);
  startZoneTexturePoolRotation(this);
  prepareParkModelMetadata(this);
  preparePowerPlantModelMetadata(this);
  prepareServiceBuildingModelMetadata(this);
  prepareSpecialBuildingModelMetadata(this);
  prepareHarborModelMetadata(this);
  prepareBusDepotModelMetadata(this);

  if (!isWorldGameActive()) this.cameras.main.setZoom(MAP_ZOOM_BASE);
  updateMapMetrics(this);

  // Panning state
  this.isPanning = false;
  this.panPrevX = 0;
  this.panPrevY = 0;
  // A sparse Map keyed by row*MAP_WIDTH+col (the same numeric id scheme viewport-culling.js and
  // others already use), not a dense [row][col] array - see createTerrainTileSprite/
  // getTileSprite/ensureTileSprite below. A normal map still creates every entry up front right
  // after this (zero behavior change); a lazy-world map (香港全境) creates them on demand as
  // tiles actually stream into view.
  this.tileSprites = new Map();
  this.activeTerrainSpriteIds = new Set();
  this.buildingSprites = new Map();
  this.zoneOverlays    = new Map();
  this.powerLineSprites = new Map();
  this.bridgeSprites = new Map();
  this.treeSprites = new Map();
  this.debrisSprites = new Map();
  this.busStopSprites = new Map();
  this.trafficSignalSprites = new Map();
  this.streetLampSprites = new Map();
  this.bridgeParapetSprites = new Map();
  this.pedestrianRailingSprites = new Map();
  this.streetFurnitureSprites = new Map();
  this.districtSignSprites = new Map();
  createWorldRenderLayers(this);

  const maskGraphics = this.make.graphics({ x: 0, y: 0, add: false });
  this.maskGraphics = maskGraphics;
  drawWorldMask(this);
  const worldMask = maskGraphics.createGeometryMask();
  this.worldMask = worldMask;
  setupTrafficVisuals(this);
  if (typeof setupTransportVisuals === 'function') setupTransportVisuals(this);
  setupVesselVisuals(this);
  setupAircraftVisuals(this);

  // Disable browser context menu to allow right-click panning
  this.input.mouse.disableContextMenu();

  // Draw the map: select ground or the appropriate road variant and position it in screen
  // space. create() only ever runs once, at MAP_WIDTH/MAP_HEIGHT's startup default (256x256) -
  // whichever real map the player picks loads later, at whatever its own size turns out to be,
  // so the eager-vs-lazy decision and the actual sprite population both belong in
  // resetTileSpritesForNewMap (called again by copyTerrainToWorld/initializeChunkedTerritoryWorld
  // for every subsequent city load), not hardcoded here to this one startup moment.
  resetTileSpritesForNewMap(this);

  if (typeof getSeaWaterLevel === 'function' && getSeaWaterLevel() === 'full') installSeaWater(this);
  if (typeof generateRippleRingTexture === 'function') generateRippleRingTexture(this);

  // Pre-generate zone overlay textures (RES/COM/IND coloured diamonds)
  preGenerateZoneTextures(this);
  preGenerateParkTextures(this);

  // Initialise simulation state
  resetGameState();
  generateInitialTrees(this);
  rebuildTreeSprites(this);
  generateInitialDebris(this);
  rebuildDebrisSprites(this);
  rebuildBusStopSprites(this);

  this.weatherOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x0a1428, 1);
  this.weatherOverlay.setOrigin(0, 0);
  this.weatherOverlay.setScrollFactor(0);
  this.weatherOverlay.setDepth(999999);
  this.weatherOverlay.setAlpha(0);

  setupWeatherEffects(this);
  setupDynamicLighting(this);
  if (typeof setupBuildingLights === 'function') setupBuildingLights(this);

  this.scale.on('resize', () => {
    updateMapMetrics(this);
    drawWorldMask(this);
    positionAllTiles(this);
    invalidateTrafficVisualView(this, true);
    if (typeof invalidateTransportVisuals === 'function') invalidateTransportVisuals(this, true);
    invalidateVesselVisualView(this, true);
    ensurePreviewOverlayDepth(this);
    syncWeatherFxToCamera(this);
    if (typeof updateDynamicLighting === 'function') updateDynamicLighting(this);
    if (typeof markVehicleTrackerLayoutDirty === 'function') markVehicleTrackerLayoutDirty();
    if (typeof mobileBuildSession !== 'undefined' && isTouchUiProfile() && mobileBuildSession) drawTouchPlacementPreview(this, mobileBuildSession.getState());
  });

  // Group for future buildings
  this.buildings = this.add.group();

  // Zone drag-select preview graphic (drawn over the world during zone rect drag)
  this.zonePreviewGraphic = this.add.graphics();
  addToRenderLayer(this, this.zonePreviewGraphic, 'effectLayer');
  this.zonePreviewGraphic.setDepth(getPreviewOverlayDepth());

  // Road/bridge drag preview graphic.
  this.bridgePreviewGraphic = this.add.graphics();
  addToRenderLayer(this, this.bridgePreviewGraphic, 'effectLayer');
  this.bridgePreviewGraphic.setDepth(getPreviewOverlayDepth());

  // Building placement footprint guide (hover preview before committing).
  this.buildingGuideGraphic = this.add.graphics();
  addToRenderLayer(this, this.buildingGuideGraphic, 'effectLayer');
  this.buildingGuideGraphic.setDepth(getPreviewOverlayDepth());

  // Inspect-tool hover highlight (red diamond under the cursor)
  this.inspectHighlightGraphic = this.add.graphics();
  addToRenderLayer(this, this.inspectHighlightGraphic, 'effectLayer');
  this.inspectHighlightGraphic.setDepth(getPreviewOverlayDepth(1));

  // Bus-stop tool hover highlight (green/red diamond under the cursor)
  this.busStopHighlightGraphic = this.add.graphics();
  addToRenderLayer(this, this.busStopHighlightGraphic, 'effectLayer');
  this.busStopHighlightGraphic.setDepth(getPreviewOverlayDepth(1));

  // Paint roads on left click; start panning on right click.
  // While a calibrator owns the mouse (isVisualRouteCalibrationInputCaptured) the tools stand
  // down, but right-drag still pans the camera so the calibrator can be moved around the city.
  this.input.on('pointerdown', (pointer) => {
    if (isTouchUiProfile() && pointer.button === 0) return;
    if (typeof isVisualRouteCalibrationInputCaptured === 'function'
      && isVisualRouteCalibrationInputCaptured(this) && pointer.button !== 2) return;
    if (pointer.button === 0) {
      if (typeof isTransportRoutePicking === 'function' && isTransportRoutePicking()) {
        const routeStopTile = pointerToTile(this, pointer);
        if (routeStopTile && typeof handleTransportRouteMapClick === 'function') {
          handleTransportRouteMapClick(routeStopTile.row, routeStopTile.col);
        }
        return;
      }
      isPainting = true;
      const startTile = pointerToTile(this, pointer);
      dragStartTile = startTile ? { row: startTile.row, col: startTile.col } : null;
      lastPaintTile = startTile ? { row: startTile.row, col: startTile.col } : null;
      lastKnownTile = startTile ? { row: startTile.row, col: startTile.col } : null;
      // Roads are committed on pointerup so a drag can become a SimCity-style bridge span;
      // so is a 海底隧道, dragged from shore to shore.
      // (and 地鐵路軌, metro-surface.js; and the 機場區 and the container port, dragged out as zones: airport-estate.js, port-estate-city.js)
      if (selectedTool !== 'road' && selectedTool !== 'undersea-tunnel' && selectedTool !== 'airfield-estate' && selectedTool !== 'harbor'
        && !METRO_DRAG_TOOLS.has(selectedTool)) applySelectedTool(this, pointer);
    } else if (pointer.button === 2) {
      this.isPanning = true;
      this.panPrevX = pointer.x;
      this.panPrevY = pointer.y;
      this.rightDownAt = { x: pointer.x, y: pointer.y };
    }
  });

  this.input.on('pointerup', (pointer) => {
    if (isTouchUiProfile() && pointer.button === 0) {
      if (pointer.event?.target?.tagName === 'CANVAS' && typeof handleMobileMapTap === 'function') handleMobileMapTap({ x: pointer.x, y: pointer.y });
      return;
    }
    if (typeof isVisualRouteCalibrationInputCaptured === 'function'
      && isVisualRouteCalibrationInputCaptured(this) && pointer.button !== 2) return;
    if (pointer.button === 0 && selectedTool === 'inspect') {
      applySelectedTool(this, pointer);
    }

    // isPanning is a scene property — must be cleared here.
    // All other cleanup (zone fill, isPainting, dragStartTile…) is handled by
    // the window 'pointerup' listener, which fires synchronously before Phaser's
    // deferred event queue processes this callback.
    if (pointer.button === 2) {
      this.isPanning = false;
      // 海鮮舫: a right-click (not a pan) turns it 90 degrees (typhoon-shelter-fishery.js)
      const still = this.rightDownAt && Math.hypot(pointer.x - this.rightDownAt.x, pointer.y - this.rightDownAt.y) < 5;
      if (still && selectedTool === 'floating-restaurant' && typeof turnTyphoonShelterFloatingRestaurant === 'function') {
        const tile = pointerToTile(this, pointer);
        if (tile) {
          turnTyphoonShelterFloatingRestaurant(tile.row, tile.col);
          if (typeof updateBuildingPlacementGuide === 'function') updateBuildingPlacementGuide(this, pointer);
        }
      }
      // 海濱步道: a right-click on a tile of it makes (or unmakes) a public pier there (promenade.js)
      if (still && selectedTool === 'promenade' && typeof togglePromenadePierAt === 'function') {
        const tile = pointerToTile(this, pointer);
        if (tile) togglePromenadePierAt(this, tile.row, tile.col);
      }
      this.rightDownAt = null;
    }
  });

  // Adjust camera scroll during panning
  this.input.on('pointermove', (pointer) => {
    if (isTouchUiProfile() && !this.isPanning) return;
    if (typeof isVisualRouteCalibrationInputCaptured === 'function'
      && isVisualRouteCalibrationInputCaptured(this) && !this.isPanning) return;
    if (isPainting && pointer.isDown) {
      if (selectedTool === 'road' && dragStartTile) {
        const cur = pointerToTile(this, pointer);
        if (cur) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawRoadDragPreview(this, dragStartTile, cur);
        }
      } else if (selectedTool === 'undersea-tunnel' && dragStartTile) {
        const cur = pointerToTile(this, pointer);
        if (cur) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawUnderseaTunnelDragPreview(this, dragStartTile, cur);
        }
      } else if (selectedTool === 'light-rail-track' && dragStartTile && typeof drawLightRailTrackDragPreview === 'function') {
        const cur = pointerToTile(this, pointer);
        if (cur) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawLightRailTrackDragPreview(this, dragStartTile, cur);
        }
      } else if (selectedTool === 'tram-track' && dragStartTile && typeof drawTramTrackDragPreview === 'function') {
        const cur = pointerToTile(this, pointer);
        if (cur) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawTramTrackDragPreview(this, dragStartTile, cur);
        }
      } else if (METRO_DRAG_TOOLS.has(selectedTool) && dragStartTile && typeof drawMetroTrackDragPreview === 'function') {
        const cur = pointerToTile(this, pointer);
        if (cur) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawMetroTrackDragPreview(this, dragStartTile, cur);
        }
      } else if (selectedTool === 'airfield-estate' && dragStartTile) {
        // 機場區: the airport the rectangle would make (or the airport grown); committed on pointerup (airport-estate.js)
        const cur = pointerToTile(this, pointer);
        if (cur && (!lastKnownTile || cur.row !== lastKnownTile.row || cur.col !== lastKnownTile.col)) {
          lastKnownTile = { row: cur.row, col: cur.col };
          if (typeof drawAirportEstateDragPreview === 'function') drawAirportEstateDragPreview(this, dragStartTile, cur);
        }
      } else if (selectedTool === 'harbor' && dragStartTile) {
        // 貨櫃碼頭: the port the rectangle would make, or the port lengthened (port-estate-city.js)
        const cur = pointerToTile(this, pointer);
        if (cur && (!lastKnownTile || cur.row !== lastKnownTile.row || cur.col !== lastKnownTile.col)) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawPortEstateDragPreview(this, dragStartTile, cur);
        }
      } else if (selectedTool === 'typhoon-shelter') {
        // 避風塘 水域: preview the rectangle and the plan it would make; committed on pointerup.
        // In the other modes a drag does nothing (no per-tile repeat of the entrance click).
        const cur = pointerToTile(this, pointer);
        if (typeof isTyphoonShelterBasinDrag === 'function' && isTyphoonShelterBasinDrag()
          && cur && dragStartTile && (!lastKnownTile || cur.row !== lastKnownTile.row || cur.col !== lastKnownTile.col)) {
          lastKnownTile = { row: cur.row, col: cur.col };
          drawTyphoonShelterDragPreview(this, dragStartTile, cur, !!pointer.event?.shiftKey);
        }
      } else if (isZoneTool()) {
        // Zone tools: update the tracked end-tile and redraw the ISO rectangle preview.
        // Actual zone fill happens in the window 'pointerup' listener.
        const cur = pointerToTile(this, pointer);
        if (cur) {
          lastKnownTile = { row: cur.row, col: cur.col };
          if (dragStartTile) drawZoneSelectionPreview(this, dragStartTile, cur);
        }
      } else {
        // Per-tile drag-paint for all other tools (bulldoze, dezone, terrain, power-line…)
        applySelectedTool(this, pointer);
      }
      return;
    }

    // Clear zone preview when not dragging
    if (this.zonePreviewGraphic) this.zonePreviewGraphic.clear();

    if (this.isPanning) {
      const camera = this.cameras.main;
      const dx = pointer.x - this.panPrevX;
      const dy = pointer.y - this.panPrevY;
      camera.scrollX -= dx / camera.zoom;
      camera.scrollY -= dy / camera.zoom;
      this.panPrevX = pointer.x;
      this.panPrevY = pointer.y;
      updateTerrainViewportCulling(this);
    }

    updateBuildingPlacementGuide(this, pointer);

    // Inspect highlight — red diamond on hovered tile (only in ? mode)
    if (selectedTool === 'inspect') {
      const cur = pointerToTile(this, pointer);
      lastInspectTile = cur ? { row: cur.row, col: cur.col } : null;
      if (cur) drawInspectHighlight(this, cur.row, cur.col);
      else if (this.inspectHighlightGraphic) this.inspectHighlightGraphic.clear();
    } else {
      lastInspectTile = null;
      if (this.inspectHighlightGraphic) this.inspectHighlightGraphic.clear();
    }

    // Bus-stop highlight — green (placeable) / red (blocked) diamond on the
    // hovered tile, same pattern as the inspect highlight above.
    if (selectedTool === 'bus-stop') {
      const cur = pointerToTile(this, pointer);
      if (cur) {
        drawBusStopHighlight(this, cur.row, cur.col);
        // in transport mode, the walking range a stop here would serve
        if (typeof isTransportModeActive !== 'undefined' && isTransportModeActive) {
          drawTransportCatchmentPreview(this, cur.row, cur.col);
        }
      } else if (this.busStopHighlightGraphic) this.busStopHighlightGraphic.clear();
      if (typeof updateTransportToolHintHover === 'function') updateTransportToolHintHover(cur?.row, cur?.col);
    } else if (this.busStopHighlightGraphic) {
      this.busStopHighlightGraphic.clear();
    }

    hideTileDebug();
  });

  // Hide tooltip when mouse leaves canvas
  this.input.on('pointerout', () => {
    const el = document.getElementById('tile-debug');
    if (el) el.style.display = 'none';
    if (this.inspectHighlightGraphic) this.inspectHighlightGraphic.clear();
  });

  // Mouse wheel zoom anchored at pointer position
  this.input.on('wheel', (pointer, gameObjects, deltaX, deltaY, deltaZ, event) => {
    if (deltaY === 0) return;
    changeMapZoom(this, deltaY < 0 ? 1 : -1, pointer.x, pointer.y);
  });

  // Touch UI profile: one controller owns every finger on the canvas (pan, pinch, tap).
  // It stands down entirely in the desktop profile.
  if (typeof installMapTouchInput === 'function') installMapTouchInput(this);

  // Spacebar pause shortcut
  this.input.keyboard.on('keydown-SPACE', () => toggleSimPause());

  startAmbientSoundscape(this);

  // Sim timer starts once player dismisses the landing screen. The world stays hidden behind
  // the landing artwork until attract mode (started from setupLandingScreen) has loaded the
  // showcase city; if that is off or fails, nothing is rendered behind the menu.
  this.scene.setVisible(false);
  gameReady = true;
  if (typeof recordVisualRoutePerformanceMilestone === 'function') {
    recordVisualRoutePerformanceMilestone('gameReady');
  }
  setPreloadProgressPercent(100);
  initBudgetPanel();
  updateHUD();
  setupLandingScreen();
  globalThis.HeungShingWorldEntry.resumeLaunch().catch(error => showToast(error.message, 'danger'));
}

function setupPreloadProgressUi(scene) {
  populateLoadingHintTicker();
  setPreloadProgressPercent(0);
  playTitleLoadingAudio();

  // The landing bar reports the boot preload only. The same loader later runs one-file
  // passes on demand (zone textures, building night bakes, vehicle bundles...) and every
  // pass emits progress 0 then 100, so a listener left attached made the title screen's
  // "loading assets" bar flash 0% / 100% for each building the attract city dressed at dusk.
  const onProgress = (value) => {
    setPreloadProgressPercent(Math.max(0, Math.min(100, Math.round(value * 100))));
  };
  scene.load.on('progress', onProgress);

  scene.load.once('complete', () => {
    scene.load.off('progress', onProgress);
    setPreloadProgressPercent(100);
    if (!isTitleLoadingAudioPlaying()) {
      playTitleLoadingAudio();
    }
  });
}

function setPreloadProgressPercent(percent) {
  const fill = document.getElementById('landing-preload-fill');
  const percentLabel = document.getElementById('landing-preload-percent');
  if (fill) fill.style.width = `${percent}%`;
  if (percentLabel) percentLabel.textContent = `${percent}%`;
}

function setRoadTileSet(id, options = {}) {
  const { refresh = true, notify = false } = options;
  if (typeof setCurrentRoadTileSetId !== 'function') return id;

  const previousId = typeof getCurrentRoadTileSetId === 'function'
    ? getCurrentRoadTileSetId()
    : ROAD_TILE_SET_DEFAULT_ID;
  const nextId = setCurrentRoadTileSetId(id);

  if (refresh && activeScene?.tileSprites?.size) {
    refreshAllTiles(activeScene);
    sortWorldRenderLayers(activeScene);
  }

  updateRoadTileSetControls();

  if (notify && previousId !== nextId && typeof showToast === 'function') {
    const set = getRoadTileSet(nextId);
    showToast(t('toast.roadTileSetChanged', { set: t(set.labelKey) }), 'info');
  }

  return nextId;
}

function populateRoadTileSetSelect(select) {
  if (!select || typeof getRoadTileSets !== 'function') return;
  const selectedId = select.value || getCurrentRoadTileSetId();
  select.innerHTML = '';
  getRoadTileSets().forEach((set) => {
    const option = document.createElement('option');
    option.value = set.id;
    option.textContent = t(set.labelKey);
    select.appendChild(option);
  });
  select.value = normalizeRoadTileSetId(selectedId);
}

function populateRoadTileSetOptions() {
  const container = document.getElementById('road-tile-set-options');
  if (!container || typeof getRoadTileSets !== 'function') return;

  container.innerHTML = '';
  getRoadTileSets().forEach((set) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'road-tile-set-option';
    button.dataset.roadTileSetId = set.id;

    const text = document.createElement('span');
    const name = document.createElement('span');
    name.className = 'road-tile-set-option-name';
    name.textContent = t(set.labelKey);
    text.appendChild(name);

    const desc = document.createElement('span');
    desc.className = 'road-tile-set-option-desc';
    desc.textContent = t(set.descriptionKey);
    text.appendChild(desc);

    const preview = document.createElement('span');
    preview.className = 'road-tile-set-preview';
    getRoadTilePreviewAssets(set.id).forEach((src) => {
      const img = document.createElement('img');
      img.src = src;
      img.alt = '';
      preview.appendChild(img);
    });

    button.appendChild(text);
    button.appendChild(preview);
    button.addEventListener('click', () => {
      setRoadTileSet(set.id, { refresh: true, notify: true });
    });
    container.appendChild(button);
  });

  updateRoadTileSetControls();
}

function updateRoadTileSetControls() {
  if (typeof getCurrentRoadTileSetId !== 'function') return;
  const activeId = getCurrentRoadTileSetId();
  document.querySelectorAll('[data-road-tile-set-id]').forEach((button) => {
    const active = button.dataset.roadTileSetId === activeId;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

}

function setupRoadTileSetWindow() {
  const win = document.getElementById('road-tile-set-window');
  const titlebar = document.getElementById('road-tile-set-window-titlebar');
  const closeBtn = document.getElementById('road-tile-set-window-close');
  const minBtn = document.getElementById('road-tile-set-window-min-btn');
  if (!win || !titlebar || !closeBtn) return;

  win.addEventListener('pointerdown', (e) => e.stopPropagation());
  win.addEventListener('click', (e) => e.stopPropagation());

  closeBtn.addEventListener('click', closeRoadTileSetWindow);
  minBtn?.addEventListener('click', () => {
    win.classList.toggle('is-collapsed');
    minBtn.textContent = win.classList.contains('is-collapsed') ? '+' : '−';
  });

  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  titlebar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#road-tile-set-window-close') || e.target.closest('#road-tile-set-window-min-btn')) return;
    dragging = true;
    const rect = win.getBoundingClientRect();
    win.style.left = `${rect.left}px`;
    win.style.top = `${rect.top}px`;
    win.style.right = 'auto';
    win.style.bottom = 'auto';
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    titlebar.setPointerCapture(e.pointerId);
  });

  titlebar.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const width = win.offsetWidth;
    const height = win.offsetHeight;
    const maxX = Math.max(0, window.innerWidth - width);
    const maxY = Math.max(0, window.innerHeight - height);
    const nextLeft = Math.max(0, Math.min(maxX, e.clientX - offsetX));
    const nextTop = Math.max(0, Math.min(maxY, e.clientY - offsetY));
    win.style.left = `${nextLeft}px`;
    win.style.top = `${nextTop}px`;
  });

  titlebar.addEventListener('pointerup', () => {
    dragging = false;
  });

  document.addEventListener('languagechange', () => {
    populateRoadTileSetOptions();
    populateRoadTileSetSelect(document.getElementById('newgame-road-tile-set'));
  });

  populateRoadTileSetOptions();
}

function openRoadTileSetWindow() {
  populateRoadTileSetOptions();
  document.getElementById('road-tile-set-window')?.classList.add('is-open');
  if (typeof mobileHostNative === 'function') mobileHostNative('roads');
}

function closeRoadTileSetWindow() {
  document.getElementById('road-tile-set-window')?.classList.remove('is-open');
  if (typeof mobileNativeClosed === 'function') mobileNativeClosed('roads');
}

function getLoadingHintMessages(maxTips = 40) {
  const hints = [];
  for (let index = 1; index <= maxTips; index++) {
    const key = `tip.${index}`;
    const text = t(key);
    if (text === key) break;
    hints.push(text);
  }

  if (hints.length === 0) {
    hints.push(t('landing.tagline'));
  }

  return hints;
}

function populateLoadingHintTicker() {
  const hintInner = document.getElementById('landing-hint-inner');
  const hintTrack = document.getElementById('landing-hint-track');
  if (!hintInner) return;

  const line = getLoadingHintMessages().join('   |   ');
  hintInner.textContent = `${line}   |   ${line}`;

  if (hintTrack) {
    const chars = line.length;
    const seconds = Math.max(90, Math.min(260, Math.round(chars * 0.14)));
    hintTrack.style.animationDuration = `${seconds}s`;
  }
}


function openHouseSizeMenu(triggerButton = document.querySelector('[data-tool="house"]')) {
  const sizeMenu = document.getElementById('house-size-menu');
  if (!sizeMenu) return;

  sizeMenu.innerHTML = '';
  Object.entries(HOUSE_MODEL_SETS).forEach(([setKey, config]) => {
    const model = getSelectedHouseModel(setKey);
    if (!model) return;

    const button = document.createElement('button');
    button.className = 'house-size-button';
    button.type = 'button';
    button.dataset.houseSet = setKey;
    button.classList.toggle('is-active', setKey === selectedHouseSet);
    button.title = t('tool.houseSetTitle', { label: config.label });
    button.setAttribute('aria-label', t('tool.houseSetTitle', { label: config.label }));

    const image = document.createElement('img');
    image.src = model.path;
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.textContent = config.label;

    button.append(image, label);
    sizeMenu.append(button);
  });

  const selectedModels = getPlaceableHouseModels(selectedHouseSet);
  if (selectedModels.length > 1) {
    const modelRow = document.createElement('div');
    modelRow.className = 'house-model-row';

    selectedModels.forEach((model, index) => {
      const button = document.createElement('button');
      button.className = 'house-model-button';
      button.type = 'button';
      button.dataset.houseModelSet = selectedHouseSet;
      button.dataset.houseModelIndex = String(index);
      button.classList.toggle('is-active', index === getSelectedHouseIndex(selectedHouseSet));
      button.title = t('tool.houseModelTitle', { label: HOUSE_MODEL_SETS[selectedHouseSet]?.label ?? '', model: model.title });
      button.setAttribute('aria-label', button.title);

      const image = document.createElement('img');
      image.src = model.path;
      image.alt = '';
      image.setAttribute('aria-hidden', 'true');

      const badge = document.createElement('span');
      badge.textContent = String(index + 1);

      button.append(image, badge);
      modelRow.append(button);
    });

    sizeMenu.append(modelRow);
  }

  const buttonBounds = triggerButton?.getBoundingClientRect();
  if (buttonBounds) {
    sizeMenu.style.left = `${Math.round(buttonBounds.right + 8)}px`;
    sizeMenu.style.top = `${buttonBounds.top}px`;
  }

  sizeMenu.classList.add('is-open');
}

function closeHouseSizeMenu() {
  document.getElementById('house-size-menu')?.classList.remove('is-open');
}

function toggleHouseSizeMenu(triggerButton) {
  const sizeMenu = document.getElementById('house-size-menu');
  if (sizeMenu?.classList.contains('is-open')) closeHouseSizeMenu();
  else openHouseSizeMenu(triggerButton);
}

function closeToolPopups() {
  closeHouseSizeMenu();
  closeTerrainPicker();
  closeZoneDensityMenu();
  closeParkPicker();
  closeToolCategoryFlyouts();
}

// The models the house tool offers: a set's legacy models (model-catalog.js legacyFiles) only
// stand in saved cities.
function getPlaceableHouseModels(tool) {
  return (houseModelSets[tool] ?? []).filter((model) => !model.legacy);
}

function cycleHouseModel() {
  const models = getPlaceableHouseModels(selectedHouseSet);
  if (models.length < 2) return;
  selectedHouseIndices[selectedHouseSet] = (getSelectedHouseIndex(selectedHouseSet) + 1) % models.length;
}

function getSelectedHouseIndex(tool) {
  return selectedHouseIndices[tool] ?? 0;
}

function setSelectedHouseIndex(tool, index) {
  const models = getPlaceableHouseModels(tool);
  if (models.length === 0) {
    selectedHouseIndices[tool] = 0;
    return;
  }
  const clampedIndex = Math.max(0, Math.min(index, models.length - 1));
  selectedHouseIndices[tool] = clampedIndex;
}

function getSelectedHouseModel(tool) {
  const models = getPlaceableHouseModels(tool);
  return models[getSelectedHouseIndex(tool)];
}

function updateHouseToolUi() {
  const button = document.querySelector('[data-tool="house"]');
  const image = button?.querySelector('img');
  const label = button?.querySelector('.tool-badge');
  const model = getSelectedHouseModel(selectedHouseSet);
  if (!button || !image || !model) return;

  image.src = model.path;
  if (label) {
    label.textContent = HOUSE_MODEL_SETS[selectedHouseSet]?.label ?? '';
  }
  button.title = t('tool.houseAddTitle', { label: HOUSE_MODEL_SETS[selectedHouseSet]?.label ?? '', model: model.title });
  button.setAttribute('aria-label', button.title);
}

// ── Rotate cluster (bottom-right) ────────────────────────────────────────────

function clampMapZoom(zoom) {
  return Math.max(getMapZoomMin(), Math.min(MAP_ZOOM_MAX, Number(zoom) || MAP_ZOOM_BASE));
}

function getMapZoomMin() {
  return typeof isWorldGameActive === 'function' && isWorldGameActive() ? MAP_ZOOM_MIN_WORLD : MAP_ZOOM_MIN;
}

// (as the player counts it: the view a city opens at is 1×)
function formatMapZoomLabel(zoom) {
  const rounded = Math.round(clampMapZoom(zoom) / MAP_ZOOM_BASE * 100) / 100;
  return `${rounded.toFixed(2).replace(/\.0+$|(?<=\.[0-9])0$/, '')}×`;
}

function updateMapNavigationControls(scene = activeScene) {
  const camera = scene?.cameras?.main;
  const currentZoom = clampMapZoom(camera?.zoom ?? MAP_ZOOM_BASE);
  const zoomLabel = document.getElementById('map-zoom-label');
  if (zoomLabel) zoomLabel.textContent = formatMapZoomLabel(currentZoom);
  const zoomOutButton = document.getElementById('btn-map-zoom-out');
  const zoomInButton = document.getElementById('btn-map-zoom-in');
  if (zoomOutButton) zoomOutButton.disabled = !!camera && currentZoom <= getMapZoomMin() + 0.0001;
  if (zoomInButton) zoomInButton.disabled = !!camera && currentZoom >= MAP_ZOOM_MAX - 0.0001;

  const musicButton = document.getElementById('btn-map-music');
  const musicLabel = document.getElementById('map-music-label');
  const musicPlaying = isMusicPlaying || isTitleLoadingAudioPlaying();
  const labelKey = musicPlaying ? 'tool.musicOnShort' : 'tool.musicOffShort';
  const actionKey = musicPlaying ? 'tool.musicMute' : 'tool.musicUnmute';
  musicButton?.classList.toggle('is-muted', !musicPlaying);
  musicButton?.setAttribute('aria-pressed', String(!musicPlaying));
  musicButton?.setAttribute('aria-label', t(actionKey));
  musicButton?.setAttribute('title', t(actionKey));
  if (musicLabel) musicLabel.textContent = t(labelKey);
}

function setMapZoom(scene, requestedZoom, anchorScreenX, anchorScreenY) {
  const camera = scene?.cameras?.main;
  if (!camera) return null;
  const previousZoom = Math.max(0.0001, Number(camera.zoom) || 1);
  const nextZoom = clampMapZoom(requestedZoom);
  const anchorX = Number.isFinite(anchorScreenX) ? anchorScreenX : camera.width / 2;
  const anchorY = Number.isFinite(anchorScreenY) ? anchorScreenY : camera.height / 2;
  const worldX = camera.scrollX + anchorX / previousZoom;
  const worldY = camera.scrollY + anchorY / previousZoom;
  camera.setZoom(nextZoom);
  camera.scrollX = worldX - anchorX / nextZoom;
  camera.scrollY = worldY - anchorY / nextZoom;
  onMapViewChanged(scene);
  return nextZoom;
}

// Everything that has to follow a change of map zoom or position beyond the camera itself.
// Shared by wheel / +/- zoom (setMapZoom) and the touch pinch (map-input-controller.js).
function onMapViewChanged(scene) {
  updateTerrainViewportCulling(scene, true);
  if (typeof invalidateTrafficVisualView === 'function') invalidateTrafficVisualView(scene);
  if (typeof invalidateTransportVisuals === 'function') invalidateTransportVisuals(scene);
  if (typeof invalidateVesselVisualView === 'function') invalidateVesselVisualView(scene);
  if (typeof invalidateAircraftVisualView === 'function') invalidateAircraftVisualView(scene);
  updateAmbientSoundscape(scene);
  syncWeatherFxToCamera(scene);
  if (typeof updateDynamicLighting === 'function') updateDynamicLighting(scene); // cloud layer's zoom gate reacts immediately
  updateMapNavigationControls(scene);
  if (typeof isTouchUiProfile === 'function' && isTouchUiProfile() && typeof mobileBuildSession !== 'undefined' && mobileBuildSession) {
    drawTouchPlacementPreview(scene, mobileBuildSession.getState());
  }
}

function changeMapZoom(scene, direction, anchorScreenX, anchorScreenY) {
  const currentZoom = Number(scene?.cameras?.main?.zoom) || 1;
  const factor = direction > 0 ? MAP_ZOOM_STEP : (1 / MAP_ZOOM_STEP);
  return setMapZoom(scene, currentZoom * factor, anchorScreenX, anchorScreenY);
}

function isMapKeyboardNavigationBlocked(target = document.activeElement) {
  if (!activeScene || !gameReady) return true;
  const landing = document.getElementById('landing-screen');
  if (landing && getComputedStyle(landing).display !== 'none') return true;
  if (target?.closest?.('input, textarea, select, button, [contenteditable="true"]')) return true;
  return [...document.querySelectorAll('.sim-dialog')]
    .some((dialog) => getComputedStyle(dialog).display !== 'none');
}

function setupMapKeyboardNavigation() {
  if (mapKeyboardNavigationReady) return;
  mapKeyboardNavigationReady = true;
  const arrowKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  document.addEventListener('keydown', (event) => {
    // R: a quarter turn of the landmark in hand (landmark-facing.js)
    if ((event.key === 'r' || event.key === 'R') && !event.altKey && !event.ctrlKey && !event.metaKey && !event.repeat
      && typeof turnLandmarkInHandAtPointer === 'function' && !isMapKeyboardNavigationBlocked(event.target) && turnLandmarkInHandAtPointer(activeScene)) {
      event.preventDefault();
      return;
    }
    if (!arrowKeys.has(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (isMapKeyboardNavigationBlocked(event.target)) return;
    event.preventDefault();
    heldMapPanKeys.add(event.key);
  });
  document.addEventListener('keyup', (event) => {
    if (arrowKeys.has(event.key)) heldMapPanKeys.delete(event.key);
  });
  window.addEventListener('blur', () => heldMapPanKeys.clear());
}

function updateKeyboardMapPan(scene, deltaMs) {
  if (!heldMapPanKeys.size) return false;
  if (isMapKeyboardNavigationBlocked()) {
    heldMapPanKeys.clear();
    return false;
  }
  const camera = scene?.cameras?.main;
  if (!camera) return false;
  const horizontal = Number(heldMapPanKeys.has('ArrowRight')) - Number(heldMapPanKeys.has('ArrowLeft'));
  const vertical = Number(heldMapPanKeys.has('ArrowDown')) - Number(heldMapPanKeys.has('ArrowUp'));
  if (!horizontal && !vertical) return false;
  const magnitude = Math.hypot(horizontal, vertical) || 1;
  const seconds = Math.min(50, Math.max(0, Number(deltaMs) || 0)) / 1000;
  const worldDistance = MAP_KEYBOARD_PAN_SPEED * seconds / Math.max(0.0001, camera.zoom);
  camera.scrollX += (horizontal / magnitude) * worldDistance;
  camera.scrollY += (vertical / magnitude) * worldDistance;
  return true;
}

function setupRotateCluster() {
  const zoomControl = document.querySelector('.map-zoom-control');

  // The rotate arrows live on the city minimap's corners and the music button beside the
  // speed buttons; each is wired on its own.
  const viewButtons = ['btn-rotate-cw', 'btn-rotate-ccw', 'btn-map-music']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  viewButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', () => {
      if (btn.id === 'btn-map-music') toggleMusic();
      if (!activeScene) return;
      if (btn.id === 'btn-rotate-cw')  rotateMap(activeScene, 1);
      if (btn.id === 'btn-rotate-ccw') rotateMap(activeScene, -1);
    });
  });

  // The zoom control sits at the top right with its own listener.
  if (zoomControl) {
    zoomControl.addEventListener('pointerdown', (e) => e.stopPropagation());
    zoomControl.addEventListener('click', (e) => {
      const btn = e.target.closest('.map-zoom-btn');
      if (!btn || btn.disabled || !activeScene) return;
      if (btn.id === 'btn-map-zoom-in') changeMapZoom(activeScene, 1);
      if (btn.id === 'btn-map-zoom-out') changeMapZoom(activeScene, -1);
    });
  }
  setupMapKeyboardNavigation();
  updateMapNavigationControls();
}

function updateMapMetrics(scene) {
  if (isWorldGameActive()) { scene.offsetX = 0; scene.offsetY = 0; scene.mapWidthPx = (MAP_WIDTH + MAP_HEIGHT) * 50; scene.mapHeightPx = (MAP_WIDTH + MAP_HEIGHT) * 25; return; }
  const mapWidthPx = (MAP_WIDTH + MAP_HEIGHT) * (TILE_WIDTH / 2);
  const mapHeightPx = (MAP_WIDTH + MAP_HEIGHT) * (TILE_HEIGHT / 2);

  scene.mapWidthPx = mapWidthPx;
  scene.mapHeightPx = mapHeightPx;
  scene.offsetX = (scene.cameras.main.width - mapWidthPx) / 2;
  scene.offsetY = (scene.cameras.main.height - mapHeightPx) / 2;
}

const WORLD_MASK_BASE_EDGE_BLEED = 220;
const WORLD_MASK_BUILDING_PADDING = 96;

function getBuildingWorldMaskBleed(building) {
  if (!building) return WORLD_MASK_BASE_EDGE_BLEED;

  const scaleX = Math.abs(Number(building.scaleX) || 1);
  const scaleY = Math.abs(Number(building.scaleY) || 1);
  const displayWidth = Math.abs(Number(building.displayWidth))
    || Math.abs(Number(building.width) || 0) * scaleX;
  const displayHeight = Math.abs(Number(building.displayHeight))
    || Math.abs(Number(building.height) || 0) * scaleY;
  const originX = Math.max(0, Math.min(1, Number.isFinite(Number(building.originX))
    ? Number(building.originX)
    : 0.5));
  const originY = Math.max(0, Math.min(1, Number.isFinite(Number(building.originY))
    ? Number(building.originY)
    : 1));

  // A sprite can overhang any side of the isometric diamond.  Use its largest
  // anchored extent, then leave room for elevated terrain and antialiased
  // pixels so tall/narrow models never meet the clipping edge exactly.
  const horizontalExtent = displayWidth * Math.max(originX, 1 - originX);
  const verticalExtent = displayHeight * Math.max(originY, 1 - originY);
  return Math.ceil(Math.max(horizontalExtent, verticalExtent) + WORLD_MASK_BUILDING_PADDING);
}

function ensureWorldMaskContainsBuilding(scene, building) {
  const requiredBleed = Math.max(
    WORLD_MASK_BASE_EDGE_BLEED,
    getBuildingWorldMaskBleed(building),
  );
  const currentBleed = scene.worldMaskRequiredBleed ?? WORLD_MASK_BASE_EDGE_BLEED;
  if (requiredBleed <= currentBleed) return;

  scene.worldMaskRequiredBleed = requiredBleed;
  if (scene.maskGraphics) drawWorldMask(scene);
}

function drawWorldMask(scene) {
  // The map forms an isometric diamond.  After any rotation the same 4 logical
  // corners are still the visual extremes; we just need to find which is which.
  const corners = [
    isoToScreen(0,             0),
    isoToScreen(MAP_WIDTH - 1, 0),
    isoToScreen(MAP_WIDTH - 1, MAP_HEIGHT - 1),
    isoToScreen(0,             MAP_HEIGHT - 1),
  ];
  const topPt    = corners.reduce((a, b) => a.y < b.y ? a : b);
  const bottomPt = corners.reduce((a, b) => a.y > b.y ? a : b);
  const rightPt  = corners.reduce((a, b) => a.x > b.x ? a : b);
  const leftPt   = corners.reduce((a, b) => a.x < b.x ? a : b);

  const ox = scene.offsetX;
  const oy = scene.offsetY;
  const graphics = scene.maskGraphics;

  const top = {
    x: topPt.x + ox,
    y: topPt.y + oy - TILE_IMAGE_HEIGHT,
  };
  const right = {
    x: rightPt.x + ox + TILE_WIDTH / 2,
    y: rightPt.y + oy - TILE_IMAGE_HEIGHT + TILE_HEIGHT / 2,
  };
  const bottom = {
    x: bottomPt.x + ox,
    y: bottomPt.y + oy,
  };
  const left = {
    x: leftPt.x + ox - TILE_WIDTH / 2,
    y: leftPt.y + oy - TILE_IMAGE_HEIGHT + TILE_HEIGHT / 2,
  };

  const center = {
    x: (top.x + right.x + bottom.x + left.x) / 4,
    y: (top.y + right.y + bottom.y + left.y) / 4,
  };

  const edgeBleed = Math.max(
    WORLD_MASK_BASE_EDGE_BLEED,
    scene.worldMaskRequiredBleed ?? 0,
  );
  const BOTTOM_BLEED = 24;
  const expandFromCenter = (point, extra = 0) => {
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const bleed = edgeBleed + extra;
    return {
      x: point.x + (dx / length) * bleed,
      y: point.y + (dy / length) * bleed,
    };
  };

  const topMask = expandFromCenter(top, 20);
  const rightMask = expandFromCenter(right, 8);
  const bottomMask = expandFromCenter(bottom, BOTTOM_BLEED);
  const leftMask = expandFromCenter(left, 8);

  graphics.clear();
  graphics.fillStyle(0xffffff, 1);
  graphics.beginPath();
  graphics.moveTo(topMask.x, topMask.y);
  graphics.lineTo(rightMask.x, rightMask.y);
  graphics.lineTo(bottomMask.x, bottomMask.y);
  graphics.lineTo(leftMask.x, leftMask.y);
  graphics.closePath();
  graphics.fillPath();
}

function positionAllTiles(scene) {
  // Iterates whatever tiles actually have a sprite (every tile, on a normal map; only the
  // streamed-in ones on a lazy-world map) rather than sweeping MAP_HEIGHT x MAP_WIDTH - same
  // result on a normal map, since create() populated every entry up front.
  scene.tileSprites.forEach((sprite, id) => {
    const row = Math.floor(id / MAP_WIDTH);
    const col = id % MAP_WIDTH;
    const pos = isoToScreen(col, row);
    const key = getTileKey(row, col);
    sprite.setPosition(pos.x + scene.offsetX, pos.y + scene.offsetY + getTerrainTileVisualOffset(row, col, key));
    // Depth must be refreshed after rotation because pos.y changes completely
    sprite.setDepth(getTerrainTileDepth(row, col, key, pos.y));
  });

  scene.buildingSprites.forEach((building) => {
    positionBuilding(scene, building);
  });

  scene.treeSprites?.forEach((sprites) => {
    sprites.forEach((sprite) => positionTree(scene, sprite));
  });
  // Debris (bare-land rubble) used to be skipped here, so every rotation left the old pile
  // of sprites floating at their previous screen spots - over the sea, once the map turned.
  scene.debrisSprites?.forEach((sprite) => positionDebrisSprite(scene, sprite));

  scene.busStopSprites?.forEach((sprite) => positionBusStopSprite(scene, sprite));
  // Signal poles and street lamps hang off the same map offsets (window resize) and facings (rotation).
  if (typeof refreshAllTrafficSignalSprites === 'function') refreshAllTrafficSignalSprites(scene);
  if (typeof refreshAllStreetLampSprites === 'function') refreshAllStreetLampSprites(scene);
  if (typeof refreshAllBridgeParapetSprites === 'function') refreshAllBridgeParapetSprites(scene);
  if (typeof refreshAllPedestrianRailingSprites === 'function') refreshAllPedestrianRailingSprites(scene);
  if (typeof refreshAllStreetFurnitureSprites === 'function') refreshAllStreetFurnitureSprites(scene);
  if (typeof refreshAllOverheadSignSprites === 'function') refreshAllOverheadSignSprites(scene);
  if (typeof refreshPromenadeProps === 'function') refreshPromenadeProps(scene);
  if (typeof refreshAirfieldSprites === 'function') refreshAirfieldSprites(scene);
  if (typeof refreshFestivalSprites === 'function') refreshFestivalSprites(scene);
  if (typeof refreshBuildingSigns === 'function') refreshBuildingSigns(scene);
  // 避風塘 objects re-pick their texture for the new rotation as well as moving.
  if (typeof refreshAllTyphoonShelterSprites === 'function') refreshAllTyphoonShelterSprites(scene);
  if (typeof redrawTyphoonShelterPlanning === 'function') redrawTyphoonShelterPlanning(scene);

  if (typeof repositionDistrictSignSprites === 'function') repositionDistrictSignSprites(scene);
  if (typeof repositionRegionConnectionSigns === 'function') repositionRegionConnectionSigns(scene);
  if (typeof repositionUnderseaTunnelSprites === 'function') repositionUnderseaTunnelSprites(scene);
  if (typeof syncMetroStations === 'function') syncMetroStations(scene);

  repositionBridgeSprites(scene);
  repositionOverlays(scene);
  updateTerrainViewportCulling(scene, true);
  sortWorldRenderLayers(scene);
}


// `options.acrossLightRail`: the caller checks light rail track for the whole drag itself
// (whyNotRoadAcrossLightRail over its tiles), so ground track is let through here.
function canPlaceRoad(scene, row, col, options = {}) {
  if (!isInsideMap(row, col)) return false;
  if (typeof isWorldGameActive === 'function' && isWorldGameActive() && (!shouldRenderWorldTile(row,col) || !globalThis.__worldGameHost.hasTerrainTile(row,col))) return false;
  if (scene?.buildingSprites?.has(getTileId(row, col))) return false;
  if (buildingData[getTileId(row, col)]) return false;
  if (typeof isUnderseaTunnelTile === 'function' && isUnderseaTunnelTile(row, col)) return false;
  // nor on a 地鐵站 entrance (metro.js)
  if (typeof isMetroStationTile === 'function' && isMetroStationTile(row, col)) return false;
  // nor across 地鐵路軌 (metro-surface.js): the MTR has no level crossings (over a tunnel and
  // under a viaduct are fine)
  if (typeof metroTrackGroundUse === 'function' && metroTrackGroundUse(row, col) === 'ground') return false;
  // across 輕鐵路軌 (light-rail.js) only as a level crossing: straight over straight track, as the
  // track laid across a road makes one (Norton 2026-11-27: 起路橫跨輕鐵 was refused)
  if (typeof lightRailGroundUse === 'function' && lightRailGroundUse(row, col) === 'ground' && !options.acrossLightRail
    && (typeof whyNotRoadAcrossLightRail !== 'function' || whyNotRoadAcrossLightRail([{ row, col }]))) return false;
  if (!isSupportedRoadSlopeTile(row, col)) return false;
  return true;
}

function isSlopeTile(row, col) {
  return getTileHeight(row, col) > 0 && getHillOpenEdges(row, col).length > 0;
}

function isSupportedRoadSlopeTile(row, col) {
  return !isSlopeTile(row, col) || !!getSupportedRoadSlopeKey(row, col);
}

function getSupportedRoadSlopeKey(row, col) {
  if (!isSlopeTile(row, col)) return null;

  const openEdges = getHillOpenEdges(row, col);
  if (openEdges.length === 1) {
    return `road_hill_${openEdges[0]}`;
  }
  if (openEdges.length === 2 && areOppositeDirs(openEdges[0], openEdges[1])) {
    const axisDir = openEdges.includes('n') ? 'n' : 'e';
    return `road_hill2_${axisDir}`;
  }

  return null;
}

// ── Tool helpers ──────────────────────────────────────────────────────────────

function isZoneTool() {
  return selectedTool === 'zone-res' || selectedTool === 'zone-com' || selectedTool === 'zone-ind';
}

function isNewToolHandledByToolsModule(tool) {
  return tool === 'zone-res'
    || tool === 'zone-com'
    || tool === 'zone-ind'
    || tool === 'dezone'
    || tool === 'power-line'
    || tool === 'power-coal'
    || tool === 'power-solar'
    || tool === 'power-nuclear'
    || tool === 'fire-station'
    || tool === 'police-station'
    || tool === 'primary-school'
    || tool === 'secondary-school'
    || tool === 'library'
    || tool === 'community-college'
    || tool === 'university'
    || tool === 'hospital'
    || tool === 'legislative-council'
    || tool === 'stock-exchange'
    || tool === 'park'
    || tool === 'park-small'
    || tool === 'park-large'
    || tool === 'sports-ground'
    || tool === 'tree'
    || tool === 'district-sign'
    || tool === 'bus-stop'
    || tool === 'ferry-pier'
    || tool === 'ferry-route'
    || tool === 'promenade'
    || tool === 'airfield-estate'
    || (typeof AIRFIELD !== 'undefined' && AIRFIELD.toolKinds[tool])
    || tool === 'undersea-tunnel'
    || tool === 'metro-station'
    || tool === 'metro-line'
    || tool === 'metro-track'
    || (typeof METRO_DRAG_TOOLS !== 'undefined' && METRO_DRAG_TOOLS.has(tool))
    || tool === 'metro-surface-station'
    || tool === 'tram-stop'
    || tool === 'tram-line'
    || tool === 'light-rail-station'
    || tool === 'light-rail-line';
}

// (row, col: the tile pointed at, for the lot that turns with what is round it)
function getSelectedPlacementFootprint(row, col) {
  if (selectedTool === 'district-sign') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'tree') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'promenade') return { footprintCols: 1, footprintRows: 1 };
  if (typeof AIRFIELD !== 'undefined' && AIRFIELD.toolKinds[selectedTool]) return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'airfield-estate' || selectedTool === 'harbor') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'undersea-tunnel') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'house') {
    const config = HOUSE_MODEL_SETS[selectedHouseSet] ?? HOUSE_MODEL_SETS.house;
    return {
      footprintCols: config.footprintCols ?? 1,
      footprintRows: config.footprintRows ?? 1,
    };
  }

  if (selectedTool === 'park') {
    const option = getSelectedParkOption();
    return {
      footprintCols: option.footprintCols ?? 1,
      footprintRows: option.footprintRows ?? 1,
    };
  }

  if (selectedTool === 'sports-ground') {
    const option = typeof getSelectedSportsGroundOption === 'function'
      ? getSelectedSportsGroundOption()
      : SPORT_GROUND_OPTIONS[0];
    return {
      footprintCols: option.footprintCols ?? 2,
      footprintRows: option.footprintRows ?? 2,
    };
  }

  if (selectedTool === 'park-small') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'park-large') return { footprintCols: 3, footprintRows: 3 };
  if (selectedTool === 'bus-depot') return { footprintCols: BUS_DEPOT_FOOTPRINT_COLS, footprintRows: BUS_DEPOT_FOOTPRINT_ROWS };
  if (selectedTool === 'ferry-pier' && typeof FERRY !== 'undefined') return { footprintCols: FERRY.pierCols, footprintRows: FERRY.pierRows };
  if (selectedTool === 'metro-station') return { footprintCols: 1, footprintRows: 1 };
  if (typeof METRO_DRAG_TOOLS !== 'undefined' && METRO_DRAG_TOOLS.has(selectedTool)) return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'metro-surface-station') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'tram-stop' || selectedTool === 'tram-line') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'light-rail-station' || selectedTool === 'light-rail-line') return { footprintCols: 1, footprintRows: 1 };
  if (selectedTool === 'floating-restaurant' && typeof TYPHOON_SHELTER_FLOATING_RESTAURANT !== 'undefined') {
    // (turned by a right-click: typhoonShelterFloatingRestaurantTurn)
    const F = TYPHOON_SHELTER_FLOATING_RESTAURANT;
    const turned = typeof typhoonShelterFloatingRestaurantTurn !== 'undefined' && typhoonShelterFloatingRestaurantTurn === 'rows';
    return turned ? { footprintCols: F.rows, footprintRows: F.cols } : { footprintCols: F.cols, footprintRows: F.rows };
  }

  const infraTypeByTool = {
    'power-coal':    'power_plant_coal',
    'power-solar':   'power_plant_solar',
    'power-nuclear': 'power_plant_nuclear',
    'fire-station': 'fire_station',
    'police-station': 'police_station',
    'primary-school': 'primary_school',
    'secondary-school': 'secondary_school',
    'library': 'library',
    'community-college': 'community_college',
    'university': 'university',
    'hospital': 'hospital',
    'legislative-council': 'legislative_council',
    'stock-exchange': 'stock_exchange',
  };
  const infraType = infraTypeByTool[selectedTool];
  // 醫院, 大學 and 立法局大樓: their lots the way their fronts look (landmark-facing.js)
  if (infraType && typeof isLandmarkFacingType === 'function' && isLandmarkFacingType(infraType)) return getLandmarkFacingPlan(infraType, row, col);
  if (infraType) {
    const model = POWER_PLANT_MODELS[infraType] ?? SERVICE_BUILDING_MODELS[infraType];
    return {
      footprintCols: model?.footprintCols ?? 1,
      footprintRows: model?.footprintRows ?? 1,
    };
  }

  const landmarkType = typeof LANDMARK_TOOL_BUILDING_TYPES !== 'undefined'
    ? LANDMARK_TOOL_BUILDING_TYPES[selectedTool]
    : null;
  if (landmarkType === HARBOR_BUILDING_TYPE) {
    return { footprintCols: HARBOR_FOOTPRINT_COLS, footprintRows: HARBOR_FOOTPRINT_ROWS };
  }
  // 沙田馬場: its 6x12 lot, the long side as drawn at this turn of the map (racecourse.js)
  if (landmarkType === 'racecourse' && typeof getRacecourseFootprint === 'function') return getRacecourseFootprint();
  // 大型寺廟, 會展 and 大球場: theirs (landmark-facing.js)
  if (landmarkType && typeof isLandmarkFacingType === 'function' && isLandmarkFacingType(landmarkType)) return getLandmarkFacingPlan(landmarkType, row, col);
  // 信德中心: its 12x4 lot, the sea side to the sea when that is near (shun-tak.js)
  if (landmarkType === 'shun_tak_centre' && typeof getShunTakPlan === 'function') return getShunTakPlan(row, col);
  // the landmarks on lots that are not square, their front to a road when there is one (landmark-lots.js)
  if (landmarkType && typeof isLandmarkLotType === 'function' && isLandmarkLotType(landmarkType)) return getLandmarkLotPlan(landmarkType, row, col);
  // 港澳碼頭: 12x8 of sea off the nearest shore (macau-terminal.js)
  if (landmarkType === 'macau_terminal' && typeof getMacauTerminalPlan === 'function' && Number.isInteger(row)) return getMacauTerminalPlan(row, col);
  if (landmarkType === 'macau_terminal') return { footprintCols: 12, footprintRows: 8 };
  // 海港城's three: turned to the sea, and the pier fitted to the shore (harbour-city.js)
  if (typeof isHarbourCityType === 'function' && isHarbourCityType(landmarkType)) return getHarbourCityPlan(landmarkType, row, col);
  if (landmarkType) {
    const model = SPECIAL_BUILDING_MODELS[landmarkType];
    return {
      footprintCols: model?.footprintCols ?? 1,
      footprintRows: model?.footprintRows ?? 1,
    };
  }

  return null;
}

function shouldShowBuildingPlacementGuide(pointer) {
  if (isPainting || selectedTool === 'inspect') return false;
  if (pointer.event?.target?.closest('#tool-menu, #hud, #budget-panel, #budget-window, #road-tile-set-window, #transport-window, .vehicle-tracker-window, #toast-container, #speed-controls, #top-bar, .sim-dialog, #jukebox-window, #city-minimap, #overlay-window, #inspect-panel, #terrain-minimap-panel')) {
    return false;
  }
  return Boolean(getSelectedPlacementFootprint());
}

// Apply the active tool to a specific logical tile (no pointer math, no dedup).
function applyToolAt(scene, row, col, pointer = null) {
  if (!isInsideMap(row, col)) return { ok: false, changed: false, cost: 0, reason: 'outside' };
  if (typeof isWorldGameActive === 'function' && isWorldGameActive() && selectedTool !== 'inspect' && (!shouldRenderWorldTile(row,col) || !globalThis.__worldGameHost.hasTerrainTile(row,col))) return { ok:false,changed:false,cost:0,reason:'loading' };
  const budget = city.budget;
  const before = [mapData[row][col], zoneMap[row]?.[col], zoneDensityMap[row]?.[col], heightMap[row]?.[col], buildingData[getTileId(row, col)], scene.buildingSprites?.get(getTileId(row, col))];
  const result = applyToolAtLegacy(scene, row, col, pointer);
  const after = [mapData[row][col], zoneMap[row]?.[col], zoneDensityMap[row]?.[col], heightMap[row]?.[col], buildingData[getTileId(row, col)], scene.buildingSprites?.get(getTileId(row, col))];
  const changed = budget !== city.budget || before.some((value, index) => value !== after[index]);
  return { ok: result === true || changed || selectedTool === 'inspect', changed, cost: budget - city.budget };
}

function applyToolAtLegacy(scene, row, col, pointer = null) {
  if (!isInsideMap(row, col)) return;

  // Querying a district sign edits its bilingual label directly.
  if (selectedTool === 'inspect') {
    // Transport Mode: an inspect click on a bus-stop tile opens the stop's
    // own info window (waiting passengers, serving routes) - the mayor's
    // #inspect-panel is CSS-hidden in this mode anyway.
    // a ferry, a tram or a metro train under the pointer: its live tracking window (transit-trackers.js)
    if (typeof handleTransitVehicleMapInspect === 'function' && handleTransitVehicleMapInspect(pointer)) return;
    if (typeof isTransportModeActive !== 'undefined' && isTransportModeActive) {
      // a ferry or a pier (ferry-ui.js)
      if (typeof handleFerryMapInspect === 'function' && handleFerryMapInspect(row, col, pointer)) return;
      const transportStop = typeof getTransportStopAt === 'function'
        ? getTransportStopAt(row, col, { presentOnly: true })
        : null;
      if (transportStop && typeof openTransportStopInspector === 'function') {
        openTransportStopInspector(transportStop.id, pointer);
      }
      return;
    }
    const districtSign = typeof getDistrictSigns === 'function'
      && (typeof areDistrictSignsVisible !== 'function' || areDistrictSignsVisible())
      ? getDistrictSigns().find((sign) => sign.row === row && sign.col === col)
      : null;
    if (districtSign && typeof editDistrictSign === 'function') {
      editDistrictSign(scene, districtSign).catch((error) => console.warn('[District sign edit]', error));
      return;
    }
    if (typeof inspectTyphoonShelterAt === 'function' && inspectTyphoonShelterAt(scene, row, col)) return;
    showInspectPanel(scene, row, col, pointer);
    return;
  }

  // 避風塘: basin drags are handled on pointermove/pointerup; clicks pick entrances or inspect.
  if (selectedTool === 'typhoon-shelter') {
    if (typeof handleTyphoonShelterToolClick === 'function') handleTyphoonShelterToolClick(scene, row, col);
    return;
  }

  if (isTerrainCreatorMode && selectedTool !== 'terrain') {
    showToast(t('toast.terrainCreatorOnlyTerrainTools'), 'warning');
    return;
  }

  // New tools (zones, power, services, dezone) handled in tools.js
  if (handleNewTool(scene, { row, col })) return true;
  if (isNewToolHandledByToolsModule(selectedTool)) return false;

  if (selectedTool === 'house')    { placeHouse(scene, row, col);    return; }

  if (selectedTool === 'bulldoze') {
    // a 海鮮舫 is towed away, not knocked down tile by tile (typhoon-shelter-fishery.js)
    if (typeof demolishTyphoonShelterFloatingRestaurantAt === 'function' && demolishTyphoonShelterFloatingRestaurantAt(scene, row, col)) return;
    // and a ferry pier pulled down with its routes (ferry.js)
    if (typeof demolishFerryPierAt === 'function' && demolishFerryPierAt(scene, row, col)) return;
    // and a tile of 海濱步道 taken up (promenade.js)
    if (typeof demolishPromenadeAt === 'function' && demolishPromenadeAt(scene, row, col)) return;
    // and a tile of the modular airfield (airfield.js)
    if (typeof demolishAirfieldAt === 'function' && demolishAirfieldAt(scene, row, col)) return;
    // and a 海底隧道 filled in whole (undersea-tunnel.js)
    if (typeof demolishUnderseaTunnelAt === 'function' && demolishUnderseaTunnelAt(scene, row, col)) return;
    // a 天橋 / 懸索橋 tile comes down before the track under it (road-flyovers.js)
    const highBridgeHere = typeof isHighBridgeTile === 'function' && isHighBridgeTile(row, col);
    // and a 地鐵站 (metro.js), refused while a line calls at it
    if (!highBridgeHere && typeof demolishMetroStationAt === 'function' && demolishMetroStationAt(scene, row, col)) return;
    // and 地鐵路軌 taken up (metro-surface.js)
    if (!highBridgeHere && typeof demolishMetroTrackAt === 'function' && demolishMetroTrackAt(scene, row, col)) return;
    // and 電車路軌 taken up, the road left (tram.js)
    // (a tram stop first, then its track: tram-lines.js, tram.js)
    if (!highBridgeHere && typeof demolishTramStopAt === 'function' && demolishTramStopAt(scene, row, col)) return;
    if (!highBridgeHere && typeof demolishTramTrackAt === 'function' && demolishTramTrackAt(scene, row, col)) return;
    // and 輕鐵: a station first, then its track, a road under it left (light-rail-lines.js, light-rail.js)
    if (!highBridgeHere && typeof demolishLightRailStationAt === 'function' && demolishLightRailStationAt(scene, row, col)) return;
    if (!highBridgeHere && typeof demolishLightRailTrackAt === 'function' && demolishLightRailTrackAt(scene, row, col)) return;
    spendBudget(COST_BULLDOZE);
    if (typeof removeDistrictSignAt === 'function') removeDistrictSignAt(scene, row, col);
    if (typeof removePowerLineAt === 'function') removePowerLineAt(scene, row, col);   // 電線 (power-lines.js)
    removeBuilding(scene, row, col);
    removeTree(scene, row, col);
    const clearedDebris = removeDebris(scene, row, col);
    removeBusStopsAt(scene, row, col);
    removeZoneOverlay(scene, row, col);
    if (!heightMap[row]) heightMap[row] = [];
    const bulldozeHeight = getTileHeight(row, col);
    if (isBridgeTile(row, col)) {
      const id = getTileId(row, col);
      const underlay = roadUnderlayMap.get(id) ?? WATER;
      if (underlay !== ROAD) roadTileCount = Math.max(0, roadTileCount - 1);
      mapData[row][col] = underlay;
      bridgeMap.delete(id);
      roadUnderlayMap.delete(id);
      // (a low bridge stands at sea level; a high one's ground keeps its height)
      if (!highBridgeHere) heightMap[row][col] = 0;
      refreshBridgeSprite(scene, row, col);
      if (highBridgeHere && typeof onHighBridgeChanged === 'function') onHighBridgeChanged(scene, [{ row, col }]);
    } else if (clearedDebris && mapData[row][col] === DIRT) {
      // Hauling away a dumped car/container is tidying up, not redeveloping
      // the lot - unlike a real demolition, leave the bare-land dirt patch
      // itself in place so clearing an eyesore doesn't also force the tile
      // back to grass for a player who's fine with the scrubland look.
      if (typeof showToast === 'function') showToast(t('toast.debrisCleared'), 'info');
    } else if (mapData[row][col] !== WATER) {
      // (the sea stays sea: clearing what is on it reclaims no land)
      if (mapData[row][col] === ROAD) roadTileCount = Math.max(0, roadTileCount - 1);
      mapData[row][col] = bulldozeHeight > 0 ? HILL : GROUND;
    }
    reconcileSurfaceTerrainFromHeight(row, col, 2);
    refreshTileArea(scene, row, col);
    invalidateOrphanedNeighborDebris(scene, row, col);
    if (typeof markTrafficNetworkDirty === 'function') markTrafficNetworkDirty([{ row, col }]);
    return;
  }

  if (selectedTool === 'road' && mapData[row][col] !== ROAD) {
    // (over 輕鐵 track only as a level crossing: say why not, light-rail.js)
    const lightRailWhy = typeof lightRailGroundUse === 'function' && lightRailGroundUse(row, col) === 'ground'
      && typeof whyNotRoadAcrossLightRail === 'function' ? whyNotRoadAcrossLightRail([{ row, col }]) : null;
    if (lightRailWhy) { showToast(lightRailWhy, 'warning'); return; }
    if (!canPlaceRoad(scene, row, col)) return;
    if (!spendBudget(COST_ROAD)) { showToast(t('toast.notEnoughFunds'), 'warning'); return; }
  }

  const terrainKey = selectedTool === 'terrain' ? selectedTerrainType : selectedTool;

  if (terrainKey === 'raise') {
    applyRaiseTerrain(scene, row, col, TERRAIN_RAISE_BLOCK_RADIUS);
    return;
  }

  if (terrainKey === 'lower') {
    applyLowerTerrain(scene, row, col, TERRAIN_RAISE_BLOCK_RADIUS);
    return;
  }

  if (terrainKey === 'flatten') {
    applyFlattenTerrain(scene, row, col, TERRAIN_RAISE_BLOCK_RADIUS);
    return;
  }

  // Only the terrain tools paint the ground. Any other tool that gets this far placed nothing - a
  // building that did not fit, refused with a toast - and must leave the tile as it was (it used
  // to fall back to GROUND, turning the sea under a refused 海鮮舫 or yacht club into land).
  const terrainType = TOOL_TERRAIN[terrainKey];
  if (terrainType === undefined) return;
  setTileType(scene, row, col, terrainType);
}

function applySelectedTool(scene, pointer) {
  if (pointer.event?.target?.closest('#tool-menu, #hud, #budget-panel, #budget-window, #road-tile-set-window, #transport-window, .vehicle-tracker-window, #toast-container, #speed-controls, #top-bar, .sim-dialog, #jukebox-window, #city-minimap, #overlay-window, #inspect-panel, #terrain-minimap-panel')) return;

  let tile = selectedTool === 'inspect'
    ? (resolveInspectTile(scene, pointer) ?? lastInspectTile)
    : pointerToTile(scene, pointer);

  if (!tile) {
    // Inspect tool: clamp to map bounds so the proximity scan in showInspectPanel
    // can still find nearby buildings when cursor is over a tall sprite body.
    if (selectedTool === 'inspect') {
      const wp = pointer.positionToCamera(scene.cameras.main);
      tile = clampScreenPointToTile(scene, wp.x, wp.y);
    } else {
      return;
    }
  }

  // Inspect doesn't modify terrain — skip dedup so the panel always refreshes.
  if (selectedTool !== 'inspect') {
    const tileId = getTileId(tile.row, tile.col);
    if (tileId === lastEditedTile) return;
    lastEditedTile = tileId;
  }

  applyToolAt(scene, tile.row, tile.col, pointer);
}

function resolveInspectTile(scene, pointer) {
  const building = findBuildingAtPointer(scene, pointer);
  if (building) {
    return { row: building.mapRow, col: building.mapCol };
  }

  const tile = pointerToTile(scene, pointer);
  if (tile) return tile;

  const wp = pointer.positionToCamera(scene.cameras.main);
  return clampScreenPointToTile(scene, wp.x, wp.y);
}

function findBuildingAtPointer(scene, pointer) {
  const worldPoint = pointer.positionToCamera(scene.cameras.main);
  let best = null;

  new Set(scene.buildingSprites.values()).forEach((building) => {
    // (not by the picture of one the 建築顯示 setting hides or shows through: the tile under the
    // pointer is what the player is looking at - building-view.js)
    if (!building.visible || (building.__viewAlpha ?? 1) < 1) return;
    if (!building.getBounds().contains(worldPoint.x, worldPoint.y)) return;
    if (!isBuildingPixelOpaque(scene, building, worldPoint.x, worldPoint.y)) return;
    if (!best || building.depth > best.depth) best = building;
  });

  return best;
}

function isBuildingPixelOpaque(scene, building, worldX, worldY) {
  const frame = building.frame;
  if (!frame) return true;

  const displayWidth = building.displayWidth || frame.width || 1;
  const displayHeight = building.displayHeight || frame.height || 1;
  const left = building.x - (building.originX ?? 0.5) * displayWidth;
  const top = building.y - (building.originY ?? 0.5) * displayHeight;
  const textureX = Math.floor(((worldX - left) / displayWidth) * frame.width);
  const textureY = Math.floor(((worldY - top) / displayHeight) * frame.height);

  if (textureX < 0 || textureY < 0 || textureX >= frame.width || textureY >= frame.height) {
    return false;
  }

  if (typeof scene.textures?.getPixelAlpha === 'function') {
    // (by its day art when it wears its night art: the same shape, and the night art may be held
    // smaller than it is drawn - day-night-lighting.js shrinkBuildingNightTextureForDevice)
    const dayKey = building.__dayTextureKey && scene.textures.exists(building.__dayTextureKey) ? building.__dayTextureKey : null;
    const alpha = scene.textures.getPixelAlpha(
      // (a picture that comes in sizes is asked about in its whole canvas's pixels: asset-lod.js)
      textureX + (dayKey || building.texture.hsLodTier ? 0 : (frame.x ?? 0)),
      textureY + (dayKey || building.texture.hsLodTier ? 0 : (frame.y ?? 0)),
      dayKey || building.texture.key,
    );
    return alpha > 8;
  }

  return true;
}

// Bresenham line between two grid cells — returns [{row,col}] inclusive.
function getLineTiles(r1, c1, r2, c2) {
  const tiles = [];
  let dr = Math.abs(r2 - r1), dc = Math.abs(c2 - c1);
  const sr = r1 < r2 ? 1 : -1, sc = c1 < c2 ? 1 : -1;
  let err = dr - dc, r = r1, c = c1;
  for (;;) {
    tiles.push({ row: r, col: c });
    if (r === r2 && c === c2) break;
    const e2 = 2 * err;
    if (e2 > -dc) { err -= dc; r += sr; }
    if (e2 <  dr) { err += dr; c += sc; }
  }
  return tiles;
}

function getStraightDragPath(start, end) {
  if (!start || !end) return [];
  const rowDelta = Math.abs(end.row - start.row);
  const colDelta = Math.abs(end.col - start.col);
  const path = [];

  if (colDelta >= rowDelta) {
    const step = end.col >= start.col ? 1 : -1;
    for (let col = start.col; ; col += step) {
      path.push({ row: start.row, col });
      if (col === end.col) break;
    }
    return { axis: 'row', path };
  }

  const step = end.row >= start.row ? 1 : -1;
  for (let row = start.row; ; row += step) {
    path.push({ row, col: start.col });
    if (row === end.row) break;
  }
  return { axis: 'col', path };
}

function isRoadLikeTile(row, col) {
  return isInsideMap(row, col) && (mapData[row][col] === ROAD || isBridgeDeckTile(row, col));
}

// 雙線來回 (Norton, 2026-11-28: 幫我預設起埋雙線來回道路既option): a second line of road beside the
// drag, so the two widen into one road each way (tile-keys.js) with its 中央分隔帶 (road-medians.js).
// The side with more room for it - a road there already counts as room (widening a street) - the
// south / east one if both are as good. Pure but for `canTake(row, col)`.
function chooseDualRoadOffset(pathInfo, canTake) {
  const across = pathInfo.axis === 'row' ? [1, 0] : [0, 1];
  const score = (sign) => (pathInfo.path || []).reduce((n, { row, col }) => n + (canTake(row + across[0] * sign, col + across[1] * sign) ? 1 : 0), 0);
  const plus = score(1), minus = score(-1);
  const sign = minus > plus ? -1 : 1;
  return { dr: across[0] * sign, dc: across[1] * sign, room: Math.max(plus, minus), length: (pathInfo.path || []).length };
}

function getDualRoadPaths(scene, start, end) {
  const pathInfo = getStraightDragPath(start, end);
  const canTake = (row, col) => isInsideMap(row, col)
    && (mapData[row][col] === ROAD || (mapData[row][col] !== WATER && canPlaceRoad(scene, row, col, { acrossLightRail: true })));
  const offset = chooseDualRoadOffset(pathInfo, canTake);
  const second = { axis: pathInfo.axis, path: pathInfo.path.map(({ row, col }) => ({ row: row + offset.dr, col: col + offset.dc })).filter(({ row, col }) => isInsideMap(row, col)) };
  return { first: pathInfo, second, offset };
}

// A 雙線來回 drag's plan - the computer's commit and preview and the phone's (tool-actions.js) alike
// (Norton, 2026-11-28: 唔應該有最短限制 / preview footprint要雙線 / 要處理埋斜坡): both lines on the
// ground, slopes as a road takes them, any length (one tile lays two). `tiles` both lines, `newTiles`
// those a road goes on, `ok` false with a `reason` over water or past light rail track.
function planDualRoad(scene, start, end) {
  const { first, second } = getDualRoadPaths(scene, start, end);
  const lines = [first, second];
  const out = { first, second, tiles: [...first.path, ...second.path].filter(({ row, col }) => isInsideMap(row, col)), newTiles: [], cost: 0, ok: false, reason: '' };
  if (lines.some((info) => analyzeBridgePath(scene, info).crossesWater)) {
    out.reason = typeof highBridgeT === 'function'
      ? highBridgeT('road.dual.water', '雙線來回路要起喺地面：過海揀「天橋」或者「懸索橋」。')
      : '雙線來回路要起喺地面：過海揀「天橋」或者「懸索橋」。';
    return out;
  }
  const seen = new Set();
  for (const info of lines) {
    const fresh = dedupePath(info.path).filter(({ row, col }) => isInsideMap(row, col)
      && mapData[row][col] !== ROAD && mapData[row][col] !== WATER && canPlaceRoad(scene, row, col, { acrossLightRail: true }));
    const why = fresh.length && typeof whyNotRoadAcrossLightRail === 'function' ? whyNotRoadAcrossLightRail(fresh) : null;
    if (why) { out.reason = why; return out; }
    fresh.forEach((tile) => {
      const key = `${tile.row}:${tile.col}`;
      if (!seen.has(key)) { seen.add(key); out.newTiles.push(tile); }
    });
  }
  out.cost = out.newTiles.length * COST_ROAD;
  out.ok = out.newTiles.length > 0;
  return out;
}

function commitRoadDrag(scene, start, end, bridgeStyle = typeof getRoadBridgeStyle === 'function' ? getRoadBridgeStyle() : 'ground') {
  const pathInfo = getStraightDragPath(start, end);
  if (bridgeStyle === 'dual') {
    // on the ground only: over water a 天橋 or 懸索橋 carries it
    const dual = planDualRoad(scene, start, end);
    if (!dual.ok && dual.reason) {
      showToast(dual.reason, 'warning');
      return;
    }
    buildRoadPath(scene, dual.first.path);
    buildRoadPath(scene, dual.second.path);
    return;
  }
  // 天橋 / 懸索橋 picked: the drag is a high bridge, ramps and all (road-flyovers.js)
  if (bridgeStyle && bridgeStyle !== 'ground' && typeof planHighBridge === 'function') {
    const plan = planHighBridge(scene, pathInfo, bridgeStyle);
    if (!plan.ok) {
      showToast(highBridgeRefusal(plan.reason), 'warning');
      return;
    }
    buildHighBridge(scene, plan);
    return;
  }
  const bridge = analyzeBridgePath(scene, pathInfo);
  if (bridge.crossesWater) {
    // A planned 避風塘's water and breakwater line are kept clear (boats cannot pass under bridges).
    if (typeof findTyphoonShelterAt === 'function'
      && pathInfo.path.some(({ row, col }) => findTyphoonShelterAt(row, col))) {
      showToast(t('toast.bridgeOverTyphoonShelter'), 'warning');
      return;
    }
    if (typeof isSeaMooringTile === 'function' && pathInfo.path.some(({ row, col }) => isSeaMooringTile(row, col))) {
      showToast(t('toast.bridgeOverFloatingRestaurant'), 'warning');
      return;
    }
    if (!bridge.valid) {
      showToast(getBridgeErrorMessage(bridge.reason), 'warning');
      return;
    }
    buildBridgePath(scene, bridge);
    return;
  }

  buildRoadPath(scene, pathInfo.path);
}

function buildRoadPath(scene, path) {
  const uniqueTiles = dedupePath(path).filter(({ row, col }) => (
    mapData[row][col] !== ROAD && mapData[row][col] !== WATER
    && canPlaceRoad(scene, row, col, { acrossLightRail: true })
  ));
  // 地鐵 track has no level crossings: say how to get over it (the road is laid up to it)
  if (typeof metroTrackGroundUse === 'function' && path.some(({ row, col }) => metroTrackGroundUse(row, col) === 'ground')) {
    showToast(typeof highBridgeT === 'function'
      ? highBridgeT('highBridge.metroHint', '地鐵路軌冇平交路：喺馬路工具揀「天橋」跨過去。')
      : '地鐵路軌冇平交路：喺馬路工具揀「天橋」跨過去。', 'info');
  }
  if (uniqueTiles.length === 0) return;
  // over 輕鐵 track only as level crossings, the whole drag at once (light-rail.js)
  const lightRailWhy = typeof whyNotRoadAcrossLightRail === 'function' ? whyNotRoadAcrossLightRail(uniqueTiles) : null;
  if (lightRailWhy) {
    showToast(lightRailWhy, 'warning');
    return;
  }

  const cost = uniqueTiles.length * COST_ROAD;
  if (!spendBudget(cost)) {
    showToast(t('toast.notEnoughFunds'), 'warning');
    return;
  }

  carriagewayWideRefreshSuppressed = true;
  try {
    uniqueTiles.forEach(({ row, col }) => {
      setTileType(scene, row, col, ROAD);
    });
  } finally {
    carriagewayWideRefreshSuppressed = false;
  }
  const rows = uniqueTiles.map((tile) => tile.row);
  const cols = uniqueTiles.map((tile) => tile.col);
  refreshCarriagewayBandRegion(scene, Math.min(...rows), Math.max(...rows), Math.min(...cols), Math.max(...cols));

  if (typeof updateHUD === 'function') updateHUD();
}

function refreshTilesAlongPath(scene, path) {
  const touched = new Set();
  path.forEach(({ row, col }) => {
    [
      [row, col],
      [row - 1, col],
      [row, col + 1],
      [row + 1, col],
      [row, col - 1],
    ].forEach(([r, c]) => {
      if (!isInsideMap(r, c)) return;
      const key = getTileId(r, c);
      if (touched.has(key)) return;
      touched.add(key);
      refreshTileArea(scene, r, c);
    });
  });
}

function dedupePath(path) {
  const seen = new Set();
  return path.filter(({ row, col }) => {
    const key = getTileId(row, col);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getDirectionBetweenTiles(from, to) {
  if (!from || !to) return 'n';
  if (to.row < from.row) return 'n';
  if (to.col > from.col) return 'e';
  if (to.row > from.row) return 's';
  if (to.col < from.col) return 'w';
  return 'n';
}

function getOppositeDirection(direction) {
  return { n: 's', e: 'w', s: 'n', w: 'e' }[direction] ?? direction;
}

// Fill the axis-aligned rectangle from startTile to endTile with the active zone tool.
function fillZoneRect(scene, startTile, endTile) {
  const r1 = Math.min(startTile.row, endTile.row);
  const r2 = Math.max(startTile.row, endTile.row);
  const c1 = Math.min(startTile.col, endTile.col);
  const c2 = Math.max(startTile.col, endTile.col);
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      applyToolAt(scene, r, c);
    }
  }
  // 公屋／居屋: the rectangle just zoned is one estate, planned whole (housing-estates.js)
  if (selectedTool === 'zone-res' && typeof createHousingEstateFromZoning === 'function' && typeof getSelectedHousingType === 'function') {
    const housingType = getSelectedHousingType();
    if (housingType !== 'private') createHousingEstateFromZoning(scene, r1, c1, r2, c2, housingType);
  }
}

function getTileFaceVertices(row, col, ox, oy, hw, hh) {
  const key = getTileKey(row, col);
  const pos = isoToScreen(col, row);
  const tileY = pos.y + oy + getTerrainTileVisualOffset(row, col, key);
  const baseY = tileY - TILE_IMAGE_HEIGHT;
  return [
    { x: pos.x + ox,      y: baseY },
    { x: pos.x + ox + hw, y: baseY + hh },
    { x: pos.x + ox,      y: baseY + TILE_HEIGHT },
    { x: pos.x + ox - hw, y: baseY + hh },
  ];
}

function getTileFaceGeometry(row, col, ox, oy) {
  const hw = TILE_WIDTH / 2;
  const hh = TILE_HEIGHT / 2;
  const vertices = getTileFaceVertices(row, col, ox, oy, hw, hh);
  return {
    top: vertices[0],
    right: vertices[1],
    bottom: vertices[2],
    left: vertices[3],
    center: {
      x: vertices[0].x,
      y: vertices[0].y + hh,
    },
  };
}

function pointerToTile(scene, pointer) {
  const worldPoint = pointer.positionToCamera(scene.cameras.main);
  return screenPointToTile(scene, worldPoint.x, worldPoint.y);
}

function screenPointToTile(scene, worldX, worldY) {
  const localX = worldX - scene.offsetX;
  const localY = worldY - scene.offsetY + TILE_PICK_Y_OFFSET;
  const approx = screenToIso(localX, localY);
  const baseCol = Math.floor(approx.x);
  const baseRow = Math.floor(approx.y);

  let best = null;
  let bestDist = Infinity;
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const row = baseRow + dr;
      const col = baseCol + dc;
      if (!isInsideMap(row, col)) continue;

      const verts = getTileFaceVertices(row, col, scene.offsetX, scene.offsetY, TILE_WIDTH / 2, TILE_HEIGHT / 2);
      if (!pointInConvexPolygon(worldX, worldY, verts)) continue;

      const center = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY).center;
      const cx = center.x;
      const cy = center.y;
      const dist = Math.abs(worldX - cx) + Math.abs(worldY - cy);
      if (dist < bestDist) {
        bestDist = dist;
        best = { row, col };
      }
    }
  }

  if (best) return best;

  const col = baseCol;
  const row = baseRow;

  if (!isInsideMap(row, col)) return null;
  return { row, col };
}

function clampScreenPointToTile(scene, worldX, worldY) {
  const localX = worldX - scene.offsetX;
  const localY = worldY - scene.offsetY + TILE_PICK_Y_OFFSET;
  const iso = screenToIso(localX, localY);
  return {
    row: Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(iso.y))),
    col: Math.max(0, Math.min(MAP_WIDTH  - 1, Math.floor(iso.x))),
  };
}

function pointInConvexPolygon(x, y, vertices) {
  let hasPositive = false;
  let hasNegative = false;

  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (cross > 0) hasPositive = true;
    if (cross < 0) hasNegative = true;
    if (hasPositive && hasNegative) return false;
  }

  return true;
}

function getCameraCenterWorld(scene) {
  const camera = scene.cameras.main;
  return {
    // (Phaser zooms about the camera's middle: the same point whatever the zoom)
    x: camera.scrollX + camera.width / 2,
    y: camera.scrollY + camera.height / 2,
  };
}

function worldToLogicalPoint(scene, worldX, worldY) {
  return screenToIso(
    worldX - scene.offsetX,
    worldY - scene.offsetY + TILE_PICK_Y_OFFSET,
  );
}

function logicalPointToWorld(scene, logical) {
  const pos = isoToScreen(logical.x, logical.y);
  return {
    x: pos.x + scene.offsetX,
    y: pos.y + scene.offsetY - TILE_PICK_Y_OFFSET,
  };
}

function setTileType(scene, row, col, tileType) {
  const oldType = mapData[row][col];
  // the sea under a 海鮮舫 stays sea: tow her away first
  if (tileType !== WATER && typeof isSeaMooringTile === 'function' && isSeaMooringTile(row, col)) {
    showToast(t('toast.terrainEditBlockedByInfrastructure'), 'warning');
    return;
  }

  if (!heightMap[row]) heightMap[row] = [];
  const currentHeight = getTileHeight(row, col);

  // SimCity-style stepped terrain editing:
  // clicking hill raises by one level, clicking ground lowers by one level.
  if (tileType === HILL && currentHeight > 0 && oldType !== ROAD) {
    heightMap[row][col] = Math.min(MAX_TERRAIN_HEIGHT, currentHeight + 1);
    mapData[row][col] = HILL;
    enforceLocalSlopeConstraints(row, col, 3, 2, 1);
    reconcileSurfaceTerrainFromHeight(row, col);
    refreshTileArea(scene, row, col);
    refreshTreeSprite(scene, row, col);
    if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
    return;
  }

  if (tileType === GROUND && currentHeight > 0 && oldType !== ROAD) {
    const lowered = Math.max(0, currentHeight - 1);
    heightMap[row][col] = lowered;
    mapData[row][col] = lowered > 0 ? HILL : GROUND;
    enforceLocalSlopeConstraints(row, col, 3, 2, 1);
    reconcileSurfaceTerrainFromHeight(row, col);
    refreshTileArea(scene, row, col);
    refreshTreeSprite(scene, row, col);
    if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
    return;
  }

  if (oldType === tileType) return;

  if (isBridgeTile(row, col) && tileType !== ROAD) {
    const clearedId = getTileId(row, col);
    bridgeMap.delete(clearedId);
    roadUnderlayMap.delete(clearedId);
  }

  if (tileType === ROAD) {
    const tileId = getTileId(row, col);
    if (scene.buildingSprites.has(tileId) || buildingData[tileId]) return;
    removeBuilding(scene, row, col);
    removeTree(scene, row, col);
    removeDebris(scene, row, col);
    removeZoneOverlay(scene, row, col);
  }

  if (oldType === ROAD) roadTileCount = Math.max(0, roadTileCount - 1);
  if (tileType === ROAD) roadTileCount++;
  // a road laid under a 天橋's deck (立交, road-flyovers.js): the tile was counted with the deck, and
  // its ground is a road now - left so when the deck comes down
  if (tileType === ROAD && typeof isHighBridgeTile === 'function' && isHighBridgeTile(row, col)) {
    roadTileCount = Math.max(0, roadTileCount - 1);
    roadUnderlayMap.set(getTileId(row, col), ROAD);
  }

  mapData[row][col] = tileType;
  if (tileType !== GROUND && tileType !== HILL) {
    removeTree(scene, row, col);
  }
  if (tileType !== DIRT) {
    removeDebris(scene, row, col);
  }
  invalidateOrphanedNeighborDebris(scene, row, col);

  if (tileType === HILL) {
    const neighbors = [
      getTileHeight(row - 1, col),
      getTileHeight(row + 1, col),
      getTileHeight(row, col - 1),
      getTileHeight(row, col + 1),
    ];
    const neighborMax = Math.max(0, ...neighbors);
    heightMap[row][col] = Math.max(1, Math.min(MAX_TERRAIN_HEIGHT, neighborMax || 1));
  } else if (tileType === ROAD) {
    // Keep existing elevation so mountain roads do not snap to sea level.
    heightMap[row][col] = currentHeight;
  } else if (tileType === WATER || tileType === BEACH) {
    heightMap[row][col] = 0;
  } else if (currentHeight > 0 && tileType !== HILL) {
    heightMap[row][col] = 0;
  }

  enforceLocalSlopeConstraints(row, col, 3, 2, 1);
  reconcileSurfaceTerrainFromHeight(row, col);

  refreshTileArea(scene, row, col);
  refreshTreeSprite(scene, row, col);

  markPowerGridDirty();
  if (typeof markTrafficNetworkDirty === 'function') markTrafficNetworkDirty([{ row, col }]);
  if (tileType === ROAD && typeof refreshInfrastructureEffects === 'function') {
    refreshInfrastructureEffects(scene);
  }
}

// Set true by a batch placement (e.g. buildRoadPath) around its own setTileType loop, so
// each individual tile only pays for the cheap 3×3 refresh below; the batch then does ONE
// refreshCarriagewayBandRegion call over its whole footprint once every tile is down. See
// that function's comment for why the wide per-tile refresh was too slow to do N times.
let carriagewayWideRefreshSuppressed = false;

// Bus stop sides already converted to rotation-resolved corners (ur/ul/lr/ll — see
// getBusStopVisualCorner) for getRoadLineVariantAt, or null when this tile has no stop.
function getRoadLineBusStopCornersAt(row, col) {
  if (typeof getBusStopSides !== 'function' || typeof getBusStopVisualCorner !== 'function') return null;
  const sides = getBusStopSides(row, col);
  return sides ? sides.map(getBusStopVisualCorner) : null;
}

// Tram or light rail track on a road tile, and the kerbs with parking bays (road-line-variants.js).
function isRoadTrackAt(row, col) {
  const id = `${row}:${col}`;
  return !!(typeof getTramState === 'function' && getTramState()?.tracks?.[id])
    || !!(typeof getTransportExpansionState === 'function' && getTransportExpansionState()?.lightRail?.tracks?.[id]);
}

function getRoadParkingSidesAt(row, col) {
  const buildings = activeScene?.buildingSprites;
  if (!buildings?.size) return null;
  return getRoadParkingSides(row, col, getBaseTileKey(row, col),
    (r, c) => (zoneMap[r]?.[c] === ZONE_RES && buildings.has(getTileId(r, c)) ? zoneDensityMap[r][c] : 0));
}

// Gives a road tile's sprite the picture its place calls for (road-line-variants.js), or the plain one of its shape.
// `key` is the tile's current (rotated) getTileKey result.
function applyRoadLineVariantForTile(scene, sprite, row, col, key, baseTextureKey) {
  if (!key?.startsWith('road_')) { sprite.__roadVariant = null; sprite.__roadWantedKey = undefined; return; }
  const variantId = getRoadLineVariantAt(row, col, {
    roadKeyAt: getTileKey,
    baseRoadKeyAt: getBaseTileKey,
    rotation: mapRotation,
    busStopVisualCornersAt: getRoadLineBusStopCornersAt,
    carriagewayBandAt: typeof getRoadCarriagewayBand === 'function' ? getRoadCarriagewayBand : undefined,
    tramStopZebraAt: typeof isTramStopZebraTile === 'function' ? isTramStopZebraTile : undefined,
    trackAt: isRoadTrackAt,
    parkingSidesAt: getRoadParkingSidesAt,
  });
  applyRoadLineTexture(scene, sprite, key, variantId, getCurrentRoadTileSetId(), baseTextureKey);
}

// What a road tile wears worked out again, and its picture changed if that is another. True when it is.
function refreshRoadVariant(scene, id) {
  const row = Math.floor(id / MAP_WIDTH), col = id % MAP_WIDTH, sprite = scene.tileSprites.get(id);
  if (!sprite || !isInsideMap(row, col)) return false;
  const before = sprite.__roadWantedKey, key = getTileKey(row, col);
  applyRoadLineVariantForTile(scene, sprite, row, col, key, resolveTileTextureKey(key));
  if (sprite.__roadWantedKey === before) return false;
  applyTileTextureDisplayScale(sprite);
  if (typeof markGroundChunkTile === 'function') markGroundChunkTile(scene, sprite);
  return true;
}

// Track laid on the roads or taken up: no parking bays and no lights for people to cross on it (every road, in one go).
function scheduleRoadVariantRefresh(scene) {
  if (!scene || scene.__roadVariantTimer) return;
  scene.__roadVariantTimer = setTimeout(() => {
    scene.__roadVariantTimer = null;
    if (!scene.sys || !scene.tileSprites) return;
    let changed = false;
    scene.tileSprites.forEach((sprite, id) => { if (sprite.__roadWantedKey !== undefined && refreshRoadVariant(scene, id)) changed = true; });
    if (!changed) return;
    scheduleTrafficSignalRefresh(scene);
    schedulePedestrianRailingRefresh(scene);
  }, 50);
}

// Homes built or gone beside a road: its parking bays follow, all the changes of a while in one go.
const ROAD_PARKING_REFRESH_MS = 1200;
function scheduleRoadParkingRefresh(scene, row, col, cols = 1, rows = 1) {
  if (!scene || zoneMap[row]?.[col] !== ZONE_RES || zoneDensityMap[row][col] > DENSITY_MED) return;
  const dirty = (scene.__roadParkingDirty ??= new Set());
  const note = (r, c) => { if (isInsideMap(r, c) && getBaseTileType(r, c) === ROAD) dirty.add(r * MAP_WIDTH + c); };
  for (let c = col; c < col + cols; c++) { note(row - 1, c); note(row + rows, c); }
  for (let r = row; r < row + rows; r++) { note(r, col - 1); note(r, col + cols); }
  if (!dirty.size || scene.__roadParkingTimer) return;
  scene.__roadParkingTimer = setTimeout(() => {
    scene.__roadParkingTimer = null;
    const ids = [...dirty];
    dirty.clear();
    if (!scene.sys || !scene.tileSprites) return;
    // (and the meters beside them)
    if (ids.filter((id) => refreshRoadVariant(scene, id)).length) scheduleStreetFurnitureRefresh(scene, { recomputeTraffic: false });
  }, ROAD_PARKING_REFRESH_MS);
}

// MAP_WIDTH/MAP_HEIGHT can change on any city load (setMapDimensions), but the scene derived
// three things from them once in create(): the offsets that centre the map at scroll 0, the
// diamond world mask every world sprite is clipped to, and the terrain sprites. Left at the
// startup 256x256 values, a 香港全境 city was drawn ~100,000 px from the camera and clipped away
// by the old map's mask - a blank main map no matter where the minimap sent the camera.
function applyMapSizeToScene(scene) {
  if (!scene?.cameras?.main) return;
  updateMapMetrics(scene);
  if (scene.maskGraphics) drawWorldMask(scene);
  resetTileSpritesForNewMap(scene);
}

// Called on every map load - create()'s own startup scene (at MAP_WIDTH/MAP_HEIGHT's 256x256
// default, before any real city is picked), and again by copyTerrainToWorld/
// initializeChunkedTerritoryWorld (landing-screen.js) once setMapDimensions has committed to
// whatever map the player actually chose. Any sprites already on the scene were built for
// whatever map (and whatever size) was previously loaded and must not be silently reused -
// reusing create()'s one-time startup grid for a since-loaded, differently-sized city is exactly
// what left 65,536 stale sprites (and the territory-sized mapData they no longer matched)
// sitting around before this existed, measured at a 16.8s startNewGame instead of the ~0.5s one
// chunk actually costs.
function resetTileSpritesForNewMap(scene) {
  if (!scene) return;
  if (typeof dropGroundChunks === 'function') dropGroundChunks(scene);
  scene.tileSprites?.forEach((sprite) => sprite.destroy());
  scene.tileSprites = new Map();
  if (typeof gameReady !== 'undefined' && !gameReady && globalThis.HeungShingWorldEntry?.hasPendingLaunch?.()) return;
  scene.activeTerrainSpriteIds = new Set();
  scene.terrainViewportCacheKey = null;
  // A normal map still owns every terrain Image up front (the comment on createTerrainTileSprite
  // below explains why they're created detached). A lazy-world map (香港全境) leaves this empty -
  // ensureTileSprite creates each tile's Image (and, the first time its chunk is touched,
  // generates that chunk's terrain) only once a tile actually streams into view
  // (viewport-culling.js) or is directly edited (refreshTileSprite).
  if (!isLazyWorldMap()) {
    for (let row = 0; row < MAP_HEIGHT; row++) {
      for (let col = 0; col < MAP_WIDTH; col++) {
        createTerrainTileSprite(scene, row, col);
      }
    }
  }
}

// The map owns up to MAP_WIDTH*MAP_HEIGHT terrain Images, but only a few hundred can appear in
// one camera view. Creating them detached avoids an O(n²) first-frame pass through Phaser's
// Display List; viewport culling adds only the camera-local subset when gameplay becomes
// visible. Does not check for an existing sprite at (row, col) - callers (resetTileSpritesForNewMap's
// eager loop, ensureTileSprite below) are responsible for not calling this twice for the same tile.
function createTerrainTileSprite(scene, row, col) {
  const key = getTileKey(row, col);
  const pos = isoToScreen(col, row);
  const x = pos.x + scene.offsetX;
  const y = pos.y + scene.offsetY + getTerrainTileVisualOffset(row, col, key);
  const tile = scene.make.image({ x, y, key: resolveTileTextureKey(key), add: false });
  // (its terrain picture, kept: the sea's shimmer asks it of every water tile in view on each step)
  tile.__terrainTextureKey = resolveTileTextureKey(key);
  tile.vehicleTrackerTerrain = true;
  addToRenderLayer(scene, tile, 'terrainLayer');
  tile.setVisible(false);
  tile.setOrigin(0.5, 1);
  tile.setDepth(getTerrainTileDepth(row, col, key, pos.y));
  tile.setMask(scene.worldMask);
  applyTileVisualStyle(tile, row, col, key);
  applyTileTextureDisplayScale(tile);
  scene.tileSprites.set(row * MAP_WIDTH + col, tile);
  return tile;
}

// Read-only - never force-creates a sprite (and, transitively, never force-generates a 香港全境
// chunk) for a tile nothing has actually streamed in yet. Use this for anything that merely
// wants to know what's currently on screen (e.g. a passing vehicle in vehicle-tracker.js).
function getTileSprite(scene, row, col) {
  return scene.tileSprites?.get(row * MAP_WIDTH + col);
}

// On a streamed map (香港全境) a tile's sprite is made only as the camera comes to it. What is laid on
// road tiles' sprites (tram and light rail street track) notes the tiles it found none for; any of
// them since made means it is drawn again. [[row, col]] -> bool.
function anyTileSpriteAppeared(scene, tiles) {
  if (!tiles?.length) return false;
  for (const [row, col] of tiles) if (getTileSprite(scene, row, col)) return true;
  return false;
}

// The create-on-demand half of lazy world streaming: used by viewport-culling.js (a tile
// entering the camera's view) and by refreshTileSprite below (any tool action editing a tile,
// even one off-screen) - both inherit "generate this tile's chunk if needed, then create its
// sprite" for free. Idempotent: a tile that already has a sprite is returned unchanged.
function ensureTileSprite(scene, row, col) {
  if (isWorldGameActive()) {
    // Immutable world terrain never contains roads: most viewport candidates can
    // be rejected without decoding a terrain sample or allocating a grid row.
    if (mapData.sparseCells.get(getTileId(row, col)) !== ROAD || !shouldRenderWorldTile(row, col)) return null;
    const existing = scene.tileSprites.get(row * MAP_WIDTH + col); if (existing) return existing;
    const sprite = createTerrainTileSprite(scene, row, col), key = getTileKey(row, col);
    applyRoadLineVariantForTile(scene, sprite, row, col, key, resolveTileTextureKey(key));
    applyTileTextureDisplayScale(sprite);
    return sprite;
  }
  const id = row * MAP_WIDTH + col;
  const existing = scene.tileSprites.get(id);
  if (existing) return existing;
  if (typeof ensureTerritoryChunkGenerated === 'function') ensureTerritoryChunkGenerated(scene, row, col);
  const sprite = createTerrainTileSprite(scene, row, col), key = getTileKey(row, col);
  if (key.startsWith('road_')) applyRoadLineVariantForTile(scene, sprite, row, col, key, resolveTileTextureKey(key));
  applyTileTextureDisplayScale(sprite);
  return sprite;
}

function refreshTileSprite(scene, tileRow, tileCol) {
  if (isWorldGameActive() && mapData[tileRow]?.[tileCol] !== ROAD) { globalThis.__worldGameHost.invalidate(tileRow, tileCol); refreshBridgeSprite(scene, tileRow, tileCol); return; }
  const key = getTileKey(tileRow, tileCol);
  const baseTextureKey = resolveTileTextureKey(key);
  const pos = isoToScreen(tileCol, tileRow);
  const sprite = ensureTileSprite(scene, tileRow, tileCol);
  if (!sprite) {
    if (isWorldGameActive()) globalThis.__worldGameHost.invalidate(tileRow, tileCol);
    return;
  }
  sprite.setTexture(baseTextureKey);
  sprite.__terrainTextureKey = baseTextureKey;
  sprite.setPosition(pos.x + scene.offsetX, pos.y + scene.offsetY + getTerrainTileVisualOffset(tileRow, tileCol, key));
  sprite.setDepth(getTerrainTileDepth(tileRow, tileCol, key, pos.y));
  applyTileVisualStyle(sprite, tileRow, tileCol, key);
  applyRoadLineVariantForTile(scene, sprite, tileRow, tileCol, key, baseTextureKey);
  applyTileTextureDisplayScale(sprite);
  if (typeof markGroundChunkTile === 'function') markGroundChunkTile(scene, sprite);
  refreshBridgeSprite(scene, tileRow, tileCol);
  invalidateBusStopIfOrphaned(scene, tileRow, tileCol);
  if (typeof markNightRemoteDarknessDirty === 'function') markNightRemoteDarknessDirty(scene);
}

function refreshTileList(scene, tileList) {
  const refreshedTiles = new Set();
  tileList.forEach(([tileRow, tileCol]) => {
    if (!isInsideMap(tileRow, tileCol)) return;
    const dedupeKey = tileRow * MAP_WIDTH + tileCol;
    if (refreshedTiles.has(dedupeKey)) return;
    refreshedTiles.add(dedupeKey);
    refreshTileSprite(scene, tileRow, tileCol);
  });
}

function refreshTileArea(scene, row, col) {
  if (typeof markTerrainVariationDirty === 'function') markTerrainVariationDirty(scene);   // 地貌 (terrain-variation.js)
  const tilesToRefresh = [
    [row, col],
    [row - 1, col],
    [row, col + 1],
    [row + 1, col],
    [row, col - 1],
    [row - 1, col + 1],
    [row + 1, col + 1],
    [row + 1, col - 1],
    [row - 1, col - 1],
  ];

  // A carriageway band's lane count/direction can depend on neighbours far beyond this
  // usual 3×3 (see getRoadCarriagewayBand, CARRIAGEWAY_MAX_BAND_WIDTH), so placing or
  // removing a road tile that touches (or used to touch) a band must re-key the whole
  // square region around it — not just its own row and column (see
  // refreshCarriagewayBandRegion's comment for why a cross-shaped refresh isn't enough).
  // Skipped when a batch placement is running its own loop (carriagewayWideRefreshSuppressed)
  // — that batch instead does this once over its whole footprint when the loop finishes,
  // which is far cheaper than paying the full square's cost on every single tile placed.
  const touchesRoad = !carriagewayWideRefreshSuppressed && (
    isRoadLikeTile(row - 1, col) || isRoadLikeTile(row + 1, col)
    || isRoadLikeTile(row, col - 1) || isRoadLikeTile(row, col + 1)
  );
  if (touchesRoad) {
    for (let dr = -CARRIAGEWAY_MAX_BAND_WIDTH; dr <= CARRIAGEWAY_MAX_BAND_WIDTH; dr++) {
      for (let dc = -CARRIAGEWAY_MAX_BAND_WIDTH; dc <= CARRIAGEWAY_MAX_BAND_WIDTH; dc++) {
        tilesToRefresh.push([row + dr, col + dc]);
      }
    }
  }

  refreshTileList(scene, tilesToRefresh);
  if (touchesRoad) {
    const w = CARRIAGEWAY_MAX_BAND_WIDTH;
    refreshRoadLineRunsLeaving(scene, row - w, row + w, col - w, col + w);
  }

  if (typeof scheduleTrafficSignalRefresh === 'function') scheduleTrafficSignalRefresh(scene);
  if (typeof scheduleStreetLampRefresh === 'function') scheduleStreetLampRefresh(scene);
  if (typeof scheduleBridgeParapetRefresh === 'function') scheduleBridgeParapetRefresh(scene);
  if (typeof schedulePedestrianRailingRefresh === 'function') schedulePedestrianRailingRefresh(scene);
  if (typeof scheduleStreetFurnitureRefresh === 'function') scheduleStreetFurnitureRefresh(scene);
  if (typeof scheduleOverheadSignRefresh === 'function') scheduleOverheadSignRefresh(scene);
  scheduleTerrainMiniMapUpdate();
  scheduleMapEdgeSkirtRedraw(scene);
  if (typeof syncRegionConnectionSigns === 'function') syncRegionConnectionSigns(scene);
}

// What a road tile wears can hang on tiles far along the road (road-line-variants.js): a run's crossings are laid out
// over the whole of it, and a junction has lights or none by where its side street ends. So after a rectangular refresh
// every road leaving the rectangle is followed, round its corners, to the junction at its end, that junction and the
// tiles about it too.
function refreshRoadLineRunsLeaving(scene, rowMin, rowMax, colMin, colMax) {
  const rMin = Math.max(0, rowMin), rMax = Math.min(MAP_HEIGHT - 1, rowMax);
  const cMin = Math.max(0, colMin), cMax = Math.min(MAP_WIDTH - 1, colMax);
  const tiles = [];
  const follow = (row, col, to) => {
    let arms = ROAD_LINE_ARMS[getBaseTileKey(row, col)];
    if (!arms?.includes(to)) return;
    for (let r = row, c = col, k = 0; k < ROAD_LINE_MAX_RUN_SCAN; k++) {
      r += ROAD_LINE_DELTA[to].row; c += ROAD_LINE_DELTA[to].col;
      const key = getBaseTileKey(r, c);
      arms = ROAD_LINE_ARMS[key];
      if (!arms) return;
      tiles.push([r, c]);
      if (isRoadLineRealJunctionKey(key)) { [...arms].forEach((arm) => tiles.push([r + ROAD_LINE_DELTA[arm].row, c + ROAD_LINE_DELTA[arm].col])); return; }
      const from = roadLineOpposite(to);
      if (!arms.includes(from)) return;
      to = [...arms].find((arm) => arm !== from);
    }
  };
  for (let r = rMin; r <= rMax; r++) { follow(r, cMin, 'w'); follow(r, cMax, 'e'); }
  for (let c = cMin; c <= cMax; c++) { follow(rMin, c, 'n'); follow(rMax, c, 's'); }
  refreshTileList(scene, tiles);
}

// Same idea for a single tile whose plainness changed without a region refresh (a bus stop
// added/removed): re-key its whole straight run.
function refreshRoadLineRunThrough(scene, row, col) {
  const key = getBaseTileKey(row, col);
  if (key !== 'road_straight_v' && key !== 'road_straight_h') return;
  refreshRoadLineRunsLeaving(scene, row, row, col, col);
}

// Re-keys every tile in [rowMin-W, rowMax+W] × [colMin-W, colMax+W] against FINAL map
// state (W = CARRIAGEWAY_MAX_BAND_WIDTH). A batch road placement (e.g. dragging a second
// lane in tile-by-tile beside an already-finished first lane) calls this ONCE after its
// whole path is down, instead of paying refreshTileArea's per-tile wide refresh N times:
// confirmed by driving the app that doing it per-tile is correct but costs ~40ms/tile (a
// 30-tile drag blocked for over a second) — a "+"-shaped per-tile refresh isn't a cheaper
// substitute either, because each new tile's row-refresh only re-keys the row it lands on
// using whatever (incomplete) state exists at that instant, and no later placement's
// refresh ever revisits that specific earlier row again once its own moment has passed.
// One full-region pass after the whole batch settles re-keys everything against the truly
// final state exactly once.
function refreshCarriagewayBandRegion(scene, rowMin, rowMax, colMin, colMax) {
  const w = CARRIAGEWAY_MAX_BAND_WIDTH;
  const tilesToRefresh = [];
  for (let r = rowMin - w; r <= rowMax + w; r++) {
    for (let c = colMin - w; c <= colMax + w; c++) {
      tilesToRefresh.push([r, c]);
    }
  }
  refreshTileList(scene, tilesToRefresh);
  refreshRoadLineRunsLeaving(scene, rowMin - w, rowMax + w, colMin - w, colMax + w);

  if (typeof scheduleTrafficSignalRefresh === 'function') scheduleTrafficSignalRefresh(scene);
  if (typeof scheduleStreetLampRefresh === 'function') scheduleStreetLampRefresh(scene);
  if (typeof scheduleBridgeParapetRefresh === 'function') scheduleBridgeParapetRefresh(scene);
  if (typeof schedulePedestrianRailingRefresh === 'function') schedulePedestrianRailingRefresh(scene);
  if (typeof scheduleStreetFurnitureRefresh === 'function') scheduleStreetFurnitureRefresh(scene);
  if (typeof scheduleOverheadSignRefresh === 'function') scheduleOverheadSignRefresh(scene);
  scheduleTerrainMiniMapUpdate();
  scheduleMapEdgeSkirtRedraw(scene);
  if (typeof syncRegionConnectionSigns === 'function') syncRegionConnectionSigns(scene);
}

// 香港全境 (lazy-world maps): the road-decoration rebuilders below (bridge parapets, traffic
// signals, street lamps, pedestrian railings, street furniture) each do a full mapWidth x
// mapHeight sweep looking for road/bridge tiles - fine at a normal map's 65,536 tiles, a
// 7.65M-tile freeze at full-territory scale (measured: ~46s). Every chunk generated so far sits
// inside territoryGeneratedBounds (terrain-presets.js/city-state.js), so sweeping just that box
// finds every real road/bridge tile while skipping the untouched rest of the territory. Normal
// maps, and a lazy-world map before its first chunk exists, sweep the whole map unchanged.
function getActiveSweepBounds() {
  if (isWorldGameActive()) return globalThis.__worldGameHost.activeBounds();
  if (typeof isLazyWorldMap === 'function' && isLazyWorldMap()) {
    if (typeof territoryGeneratedBounds !== 'undefined' && territoryGeneratedBounds) {
      const { rowStart, colStart, rowEnd, colEnd } = territoryGeneratedBounds;
      return { rowStart, colStart, rowCount: rowEnd - rowStart, colCount: colEnd - colStart };
    }
    // No chunk generated yet (e.g. refreshAllTiles runs once, inside rebuildFreshMapSession,
    // before the starting chunk's own generateTerritoryStartingChunk call) - every tile is still
    // the ungenerated sentinel, so there is nothing for a road/bridge decoration to find yet.
    return { rowStart: 0, colStart: 0, rowCount: 0, colCount: 0 };
  }
  return { rowStart: 0, colStart: 0, rowCount: MAP_HEIGHT, colCount: MAP_WIDTH };
}

function refreshAllTiles(scene) {
  if (typeof markTerrainVariationDirty === 'function') markTerrainVariationDirty(scene);   // 地貌 (terrain-variation.js)
  // Iterates whatever tiles actually have a sprite - same scope note as positionAllTiles above.
  scene.tileSprites.forEach((sprite, id) => {
    const row = Math.floor(id / MAP_WIDTH);
    const col = id % MAP_WIDTH;
    const key = getTileKey(row, col);
    const baseTextureKey = resolveTileTextureKey(key);
    const pos = isoToScreen(col, row);
    sprite.setTexture(baseTextureKey);
    sprite.__terrainTextureKey = baseTextureKey;
    sprite.setPosition(pos.x + scene.offsetX, pos.y + scene.offsetY + getTerrainTileVisualOffset(row, col, key));
    sprite.setDepth(getTerrainTileDepth(row, col, key, pos.y));
    applyTileVisualStyle(sprite, row, col, key);
    applyRoadLineVariantForTile(scene, sprite, row, col, key, baseTextureKey);
    applyTileTextureDisplayScale(sprite);
  });
  // The far view's large ground pictures (ground-chunks.js) all go at once: looked over one a frame, they leave the
  // buildings of a turned map standing on roads still drawn where they were.
  if (typeof dropGroundChunks === 'function') dropGroundChunks(scene);
  scene.terrainViewportCacheKey = null;
  refreshAllBridgeSprites(scene);
  if (typeof rebuildTrafficSignalSprites === 'function') rebuildTrafficSignalSprites(scene);
  if (typeof rebuildStreetLampSprites === 'function') rebuildStreetLampSprites(scene);
  if (typeof rebuildBridgeParapetSprites === 'function') rebuildBridgeParapetSprites(scene);
  if (typeof rebuildPedestrianRailingSprites === 'function') rebuildPedestrianRailingSprites(scene);
  if (typeof rebuildStreetFurnitureSprites === 'function') rebuildStreetFurnitureSprites(scene);
  if (typeof rebuildOverheadSignSprites === 'function') rebuildOverheadSignSprites(scene);
  scheduleTerrainMiniMapUpdate();
  scheduleMapEdgeSkirtRedraw(scene);
  if (typeof syncRegionConnectionSigns === 'function') syncRegionConnectionSigns(scene);
}

async function generateNewTerrain() {
  if (isTerrainCreatorMode) {
    currentSeed = createSeed();
    mapData = generateTerrainMapByProfile(activeTerrainProfileType, currentSeed);
    resetBridgeLayers();
    mapRotation = 0;
    lastEditedTile = null;

    if (activeScene) {
      fullReset(activeScene);
      refreshAllTiles(activeScene);
      stopSimTimer();
    }
    return;
  }

  // window.prompt() is not implemented by Electron/Chromium (unlike
  // alert/confirm) - it returns null immediately with no dialog shown at
  // all, silently no-opping this whole feature. showTextPromptDialog is the
  // app's own in-page modal (already used for "Save As"), which actually works.
  const seedInput = await showTextPromptDialog(t('prompt.terrainSeed'), currentSeed);
  if (seedInput === null) return;
  currentSeed = seedInput.trim() || createSeed();

  mapData = isTerrainCreatorMode
    ? generateTerrainMapByProfile(activeTerrainProfileType, currentSeed)
    : generateTerrainMap(currentSeed);
  resetBridgeLayers();
  mapRotation = 0;           // reset view to default orientation
  lastEditedTile = null;

  if (activeScene) {
    fullReset(activeScene);
    refreshAllTiles(activeScene);
    if (isTerrainCreatorMode) stopSimTimer();
  }
}

function clearBuildings(scene) {
  if (!scene?.buildingSprites) return;
  if (typeof clearBuildingLights === 'function') clearBuildingLights(scene);
  if (typeof clearAirportLights === 'function') clearAirportLights(scene);
  new Set(scene.buildingSprites.values()).forEach((building) => {
    building.destroy();
  });
  scene.buildingSprites.clear();
  // (and the lots' colours the 建築顯示 setting laid where they stood: building-view.js)
  if (typeof clearBuildingViewTiles === 'function') clearBuildingViewTiles(scene);
  if (typeof markNightRemoteDarknessDirty === 'function') markNightRemoteDarknessDirty(scene);
  // The night-art and tint passes skip their walk while nothing has changed;
  // the sprites placed after this are new, so make the next tick look again.
  scene.__blNightTexState = null;
  scene.__nightTintStep = null;
}

function isAdjacentToRoad(row, col) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr, nc = col + dc;
      if (!isInsideMap(nr, nc)) continue;
      if (mapData[nr]?.[nc] === ROAD) return true;
      const nid = getTileId(nr, nc);
      if (roadUnderlayMap.get(nid) != null) return true;
      if (bridgeMap.get(nid)) return true;
    }
  }
  return false;
}

function fract(value) {
  return value - Math.floor(value);
}

function getScenicValue(row, col) {
  if (!isInsideMap(row, col)) return 0;

  let waterView = 0;
  for (let dr = -SCENIC_VIEW_RADIUS; dr <= SCENIC_VIEW_RADIUS; dr++) {
    for (let dc = -SCENIC_VIEW_RADIUS; dc <= SCENIC_VIEW_RADIUS; dc++) {
      const r = row + dr;
      const c = col + dc;
      if (!isInsideMap(r, c)) continue;
      const terrain = mapData[r]?.[c];
      if (terrain !== WATER && terrain !== BEACH) continue;
      const dist = Math.abs(dr) + Math.abs(dc);
      if (dist > SCENIC_VIEW_RADIUS) continue;
      waterView = Math.max(waterView, 1 - dist / Math.max(1, SCENIC_VIEW_RADIUS + 1));
    }
  }

  const height = getTileHeight(row, col);
  let slopeView = height > 0 ? Math.min(1, 0.35 + height * 0.12) : 0;
  const neighbourHeights = getCardinalNeighbors(row, col)
    .filter(([r, c]) => isInsideMap(r, c))
    .map(([r, c]) => getTileHeight(r, c));
  const heightDelta = neighbourHeights.reduce((max, h) => Math.max(max, Math.abs(height - h)), 0);
  if (heightDelta > 0) slopeView = Math.max(slopeView, Math.min(1, 0.45 + heightDelta * 0.16));

  return clamp(waterView * 0.58 + slopeView * 0.50, 0, 1);
}

function createSeed() {
  return Math.random().toString(36).slice(2, 10);
}

// ── Terrain elevation helpers ─────────────────────────────────────────────────

function getTileHeight(row, col) {
  return heightMap[row]?.[col] ?? 0;
}

function getElevationVisualOffset(row, col) {
  return -getTileHeight(row, col) * HEIGHT_STEP_PIXELS;
}

function getHillSlopeBaseHeight(row, col) {
  // A slope tile visually connects to the lower side — its base sits at the
  // maximum height of the cardinal neighbours that are LOWER than this tile.
  // Neighbours outside the map do not count: the ground there is level with the edge tile.
  const thisH = getTileHeight(row, col);
  const neighbourHeights = [
    [row - 1, col],
    [row + 1, col],
    [row,     col - 1],
    [row,     col + 1],
  ].filter(([r, c]) => isInsideMap(r, c)).map(([r, c]) => getTileHeight(r, c)).filter((h) => h < thisH);
  return neighbourHeights.length > 0 ? Math.max(...neighbourHeights) : 0;
}

function getTerrainTileVisualOffset(row, col, key = getTileKey(row, col)) {
  // (a point off the map - a plane on its approach from beyond the edge: the ground there is level)
  if (typeof key !== 'string') return isInsideMap(row, col) ? getElevationVisualOffset(row, col) : 0;
  if (key.startsWith('hill_')) {
    if (key === 'hill_plateau') return getElevationVisualOffset(row, col) - 2;
    return -getHillSlopeBaseHeight(row, col) * HEIGHT_STEP_PIXELS;
  }
  if (key.startsWith('road_hill')) {
    return -getHillSlopeBaseHeight(row, col) * HEIGHT_STEP_PIXELS;
  }
  return getElevationVisualOffset(row, col);
}

function reconcileSurfaceTerrainFromHeight(centerRow, centerCol, radius = 2) {
  for (let row = centerRow - radius; row <= centerRow + radius; row++) {
    for (let col = centerCol - radius; col <= centerCol + radius; col++) {
      if (!isInsideMap(row, col)) continue;
      const terrain = mapData[row][col];
      if (terrain === WATER || terrain === BEACH || terrain === ROAD || terrain === DIRT) continue;
      mapData[row][col] = getTileHeight(row, col) > 0 ? HILL : GROUND;
    }
  }
}

function getTerrainTileDepth(row, col, key = getTileKey(row, col), baseY = isoToScreen(col, row).y) {
  return getWorldDepth('terrain', baseY + getTerrainTileVisualOffset(row, col, key));
}

function getRoadTileDepth(row, col, key = getTileKey(row, col), baseY = isoToScreen(col, row).y) {
  return getWorldDepth('road', baseY + getTerrainTileVisualOffset(row, col, key));
}

function getObjectTileDepth(row, col, localDepth = isoToScreen(col, row).y) {
  return getWorldDepth('object', localDepth);
}

function applyTileVisualStyle(tile, row, col, key) {
  tile.clearTint?.();
  if (typeof markSeaWaterTile === 'function') markSeaWaterTile(tile, row, col);
  const h = getTileHeight(row, col);
  if (h === 0 || !key.startsWith('hill_')) return;
  // Hills lit by the slope, not darkened by height (地貌, terrain-variation.js): a slope facing the
  // light as the ground, one turned away darker and earthier. (They used to darken 8% a level, so
  // high ground read as dark blocks.)
  if (typeof getTerrainHillshadeTint === 'function') {
    tile.setTint(getTerrainHillshadeTint(row, col));
    return;
  }
  const shade = Math.max(0, 1 - h * 0.08);
  const v = Math.round(shade * 255);
  tile.setTint(Phaser.Display.Color.GetColor(v, v, v));
}

function getBuildingElevationOffset(row, col, footprintCols = 1, footprintRows = 1) {
  const tiles = getFootprintTiles(row, col, footprintCols, footprintRows);
  const maxH  = Math.max(0, ...tiles.map(([r, c]) => getTileHeight(r, c)));
  return -maxH * HEIGHT_STEP_PIXELS;
}

// The opening map (generateTerrainMap is in terrain-generation.js).
mapData = generateTerrainMap(currentSeed);

function isInsideMap(row, col) {
  return col >= 0 && col < MAP_WIDTH && row >= 0 && row < MAP_HEIGHT;
}

// Convert isometric grid coordinates (col, row) to screen coordinates.
// Applies the current mapRotation so that the map can be viewed from
// 4 different angles (0 / 90° CW / 180° / 270° CW).
function isoToScreen(col, row) {
  let vizCol = col, vizRow = row;
  if (mapRotation === 1) {
    vizCol = MAP_HEIGHT - 1 - row;
    vizRow = col;
  } else if (mapRotation === 2) {
    vizCol = MAP_WIDTH  - 1 - col;
    vizRow = MAP_HEIGHT - 1 - row;
  } else if (mapRotation === 3) {
    vizCol = row;
    vizRow = MAP_WIDTH - 1 - col;
  }
  return {
    x: (vizCol - vizRow) * (TILE_WIDTH / 2) + ORIGIN_X,
    y: (vizCol + vizRow) * (TILE_HEIGHT / 2),
  };
}

// Convert screen coordinates back into isometric grid coordinates,
// inverting the rotation applied by isoToScreen.
function screenToIso(x, y) {
  const vizCol = ((x - ORIGIN_X) / (TILE_WIDTH / 2) + y / (TILE_HEIGHT / 2)) / 2;
  const vizRow = (y / (TILE_HEIGHT / 2) - (x - ORIGIN_X) / (TILE_WIDTH / 2)) / 2;
  if (mapRotation === 0) return { x: vizCol, y: vizRow };
  if (mapRotation === 1) return { x: vizRow,              y: MAP_HEIGHT - 1 - vizCol };
  if (mapRotation === 2) return { x: MAP_WIDTH - 1 - vizCol, y: MAP_HEIGHT - 1 - vizRow };
  /* rotation 3 */       return { x: MAP_WIDTH - 1 - vizRow, y: vizCol };
}

// ── Bus depot (3x3 directional garage) ─────────────────────────────────────
// Same raw-side/rotateDirection convention as the harbor and bus stops, but
// the raw side is player-chosen (see placeBusDepotBuilding, tools.js) rather
// than derived from geography.
function getBusDepotVisualCorner(rawSide) {
  const visual = rotateDirection(rawSide, mapRotation);
  return BUS_DEPOT_RAW_SIDE_TO_VISUAL_CORNER[visual] ?? 'll';
}

function getBusDepotVisualKey(rawSide) {
  return `bus_depot_${getBusDepotVisualCorner(rawSide)}`;
}

// Inverse of getBusDepotVisualCorner: which raw side currently displays as
// `corner`, given the current map rotation.
function getBusDepotRawSideForCorner(corner) {
  const compassAtCurrentRotation = BUS_DEPOT_VISUAL_CORNER_TO_RAW_SIDE[corner] ?? 's';
  return rotateDirection(compassAtCurrentRotation, -mapRotation);
}

// Shared by both refresh triggers: the map being rotated (raw side unchanged,
// displayed corner re-resolved) and the player clicking to cycle orientation
// (raw side changed directly). Mirrors refreshHarborSprites' sprite-update
// block above.
function applyBusDepotVisualKey(scene, id, record, newKey) {
  if (newKey === record.spriteKey) return false;
  record.spriteKey = newKey;
  record.assetId = BUS_DEPOT_MODELS[newKey]?.path;
  const sprite = scene?.buildingSprites?.get(id);
  if (!sprite) return true;
  const opts = busDepotModelMetadata[newKey];
  // In the browser the new orientation's art may still be downloading; the
  // sprite keeps its current art and geometry until it arrives.
  const applyVisual = () => {
    sprite.__dayTextureKey = null;
    sprite.skipNightTint = false;
    markBuildingNightArtDirty(scene);
    if (!opts) return;
    sprite.setOrigin(opts.originX ?? 0.5, opts.originY ?? 1);
    if (opts.scaleX || opts.scaleY) sprite.setScale(opts.scaleX ?? opts.scale ?? 1, opts.scaleY ?? opts.scale ?? 1);
    else if (opts.scale) sprite.setScale(opts.scale);
    sprite.spriteOffsetX = opts.offsetX ?? 0;
    sprite.spriteOffsetY = opts.offsetY ?? 0;
    sprite.anchorMode = opts.anchorMode;
    positionBuilding(scene, sprite);
  };
  if (opts) {
    Object.assign(record, {
      originX: opts.originX,
      originY: opts.originY,
      scale: opts.scale,
      scaleX: opts.scaleX,
      scaleY: opts.scaleY,
      offsetX: opts.offsetX,
      offsetY: opts.offsetY,
      anchorMode: opts.anchorMode,
    });
  }
  if (setFixedBuildingSpriteTexture(scene, sprite, newKey, applyVisual)) applyVisual();
  return true;
}

function refreshBusDepotSprites(scene) {
  Object.entries(buildingData).forEach(([id, record]) => {
    if (record.type !== 'bus_depot' || !record.busDepotRawSide) return;
    applyBusDepotVisualKey(scene, id, record, getBusDepotVisualKey(record.busDepotRawSide));
  });
}

function preGenerateParkTextures(scene) {
  // The browser build fetches park art on demand. A drawn fallback under the
  // real texture key would count as "already loaded" and the real art would
  // never be requested - the lot shows the shared stand-in until it arrives.
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
  const configs = [
    { key: 'park_small', width: TILE_WIDTH, height: TILE_IMAGE_HEIGHT, faceHeight: TILE_HEIGHT, trees: [[50, 24, 11], [36, 30, 8], [64, 32, 8]] },
    { key: 'park_large', width: TILE_WIDTH * 3, height: TILE_HEIGHT * 3 + BUILDING_SURFACE_Y_OFFSET, faceHeight: TILE_HEIGHT * 3, trees: [[118, 45, 16], [154, 48, 15], [190, 58, 14], [78, 70, 12], [230, 78, 13], [115, 93, 14], [158, 102, 16], [202, 108, 13], [145, 130, 11], [188, 134, 12]] },
  ];

  configs.forEach(({ key, width, height, faceHeight, trees }) => {
    const textureKey = resolveCanonicalTextureKey(key);
    if (scene.textures.exists(textureKey)) return;

    const g = scene.make.graphics({ add: false });
    g.fillStyle(0x56b85b, 1);
    g.lineStyle(2, 0x2f7f37, 1);
    g.beginPath();
    g.moveTo(width / 2, 0);
    g.lineTo(width, faceHeight / 2);
    g.lineTo(width / 2, faceHeight);
    g.lineTo(0, faceHeight / 2);
    g.closePath();
    g.fillPath();
    g.strokePath();

    g.lineStyle(1, 0x79d26f, 0.55);
    for (let i = 1; i < 4; i++) {
      const t = i / 4;
      g.lineBetween(width * t, faceHeight * t / 2, width / 2 + width * t / 2, faceHeight / 2 + faceHeight * t / 2);
      g.lineBetween(width * (1 - t), faceHeight * t / 2, width / 2 - width * t / 2, faceHeight / 2 + faceHeight * t / 2);
    }

    trees.forEach(([x, y, size]) => {
      g.fillStyle(0x8b5a2b, 1);
      g.fillRect(x - 2, y + size * 0.45, 4, size * 0.9);
      g.fillStyle(0x1d7a3a, 1);
      g.fillCircle(x, y, size);
      g.fillStyle(0x38a84d, 1);
      g.fillCircle(x - size * 0.35, y - size * 0.2, size * 0.55);
      g.fillCircle(x + size * 0.35, y - size * 0.15, size * 0.55);
    });

    g.generateTexture(textureKey, width, height);
    g.destroy();
  });
}

// ── Zone overlay textures ─────────────────────────────────────────────────────

function preGenerateZoneTextures(scene) {
  const configs = [
    { key: 'zone_overlay_res_1', color: 0x9de07a },
    { key: 'zone_overlay_res_2', color: 0x3da832 },
    { key: 'zone_overlay_res_3', color: 0x1a7020 },
    // 公屋區 teal, 居屋區 violet (housing-types.js); R1 only where a district caps the height
    { key: 'zone_overlay_pub_1', color: 0x7fd8cc },
    { key: 'zone_overlay_pub_2', color: 0x2aa898 },
    { key: 'zone_overlay_pub_3', color: 0x116e64 },
    { key: 'zone_overlay_hos_1', color: 0xc9a6e8 },
    { key: 'zone_overlay_hos_2', color: 0x9566c4 },
    { key: 'zone_overlay_hos_3', color: 0x5e3590 },
    { key: 'zone_overlay_com_1', color: 0x99c0ff },
    { key: 'zone_overlay_com_2', color: 0x3366dd },
    { key: 'zone_overlay_com_3', color: 0x0d2d8a },
    { key: 'zone_overlay_ind_1', color: 0xffe580 },
    { key: 'zone_overlay_ind_2', color: 0xd4a000 },
    { key: 'zone_overlay_ind_3', color: 0x8a5e00 },
    { key: 'zone_overlay_sci_1', color: 0x8cdeed },
    { key: 'zone_overlay_sci_2', color: 0x249ec9 },
    { key: 'zone_overlay_sci_3', color: 0x125c91 },
  ];

  configs.forEach(({ key, color }) => {
    // Always regenerate — removing old texture first so vertex changes take effect.
    if (scene.textures.exists(key)) scene.textures.remove(key);

    const g = scene.make.graphics({ add: false });
    g.fillStyle(color, 0.60);
    g.beginPath();
    // The overlay uses setOrigin(0.5, 1), so texture origin is at (50, TILE_IMAGE_HEIGHT).
    // The ground tile's top-face diamond spans y = 0..TILE_HEIGHT in texture space:
    //   top    vertex → (TILE_WIDTH/2 ,  0)             = (50, 0)
    //   right  vertex → (TILE_WIDTH   ,  TILE_HEIGHT/2) = (100, 25)
    //   bottom vertex → (TILE_WIDTH/2 ,  TILE_HEIGHT)   = (50, 50)
    //   left   vertex → (0            ,  TILE_HEIGHT/2) = (0, 25)
    g.moveTo(TILE_WIDTH / 2, 0);                // top
    g.lineTo(TILE_WIDTH,     TILE_HEIGHT / 2);  // right
    g.lineTo(TILE_WIDTH / 2, TILE_HEIGHT);      // bottom
    g.lineTo(0,              TILE_HEIGHT / 2);  // left
    g.closePath();
    g.fillPath();
    g.generateTexture(key, TILE_WIDTH, TILE_IMAGE_HEIGHT);
    g.destroy();
  });
}

// ── Autosave ──────────────────────────────────────────────────────────────────

// Called by simulation.js every time the in-game year increments (1 Jan).
// Uses the same save slot so it silently overwrites without prompting.
function triggerAutosave() {
  if (isTerrainCreatorMode) return;
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return;
  if (!activeScene || !gameReady) return;
  if (typeof scheduleAnnualAutosave === 'function') {
    scheduleAnnualAutosave();
  } else {
    setTimeout(() => saveGame(true), 50);
  }
}

// ── Map rotation ──────────────────────────────────────────────────────────────

function rotateMap(scene, steps = 1) {
  const camera = scene.cameras.main;
  const centerBefore = getCameraCenterWorld(scene);
  const logicalCenter = worldToLogicalPoint(scene, centerBefore.x, centerBefore.y);

  clearTrafficVisuals(scene);
  if (typeof clearTransportVisuals === 'function') clearTransportVisuals(scene);
  clearVesselVisuals(scene);
  clearAircraftVisuals(scene);
  mapRotation = ((mapRotation + steps) % 4 + 4) % 4;

  if (isWorldGameActive()) globalThis.__worldGameHost.rotate(mapRotation);
  // Refresh tile textures (direction-aware keys change)
  refreshAllTiles(scene);
  refreshHarborSprites(scene);
  refreshBusDepotSprites(scene);
  // 海事處 markets and restaurants keep their front to the sea (typhoon-shelter-market.js)
  if (typeof refreshTyphoonShelterBuildingSprites === 'function') refreshTyphoonShelterBuildingSprites(scene);
  if (typeof refreshBuildingRotationArtSprites === 'function') refreshBuildingRotationArtSprites(scene);
  // the 3x4 offices: their mirror in the odd turns (zone-mirror-art.js)
  if (typeof refreshZoneMirrorArtSprites === 'function') refreshZoneMirrorArtSprites(scene);
  // 渡輪泊位校正: which berth is left and right changes with the view (ferry-berth-calibrator.js)
  if (typeof refreshFerryBerthCalibrator === 'function') refreshFerryBerthCalibrator();
  // and the crate piles in their loading bays are laid out for the new view
  if (typeof syncTyphoonShelterFacilitySprites === 'function' && typeof getTyphoonShelterState === 'function'
    && (getTyphoonShelterState().shelters.length || getTyphoonShelterState().moorings?.length)) syncTyphoonShelterFacilitySprites(scene);

  // Reposition every sprite that uses isoToScreen
  positionAllTiles(scene);
  if (typeof markVehicleTrackerSpatialIndexDirty === 'function') {
    markVehicleTrackerSpatialIndexDirty(scene);
  }

  // Rebuild world mask (corners stay the same logical coords but the rotated
  // isoToScreen will place them differently — drawWorldMask reads the same
  // 4 corner tile coords, so it just needs a redraw)
  drawWorldMask(scene);
  ensurePreviewOverlayDepth(scene);

  // Keep the same logical map area under the center of the screen after the
  // coordinate system rotates.
  const centerAfter = logicalPointToWorld(scene, logicalCenter);
  camera.centerOn(centerAfter.x, centerAfter.y);

  // Show a brief indicator of the new view direction
  const COMPASS = ['↑ North', '← West', '↓ South', '→ East'];
  showToast(t('toast.view', { direction: COMPASS[mapRotation] }), 'info');

  if (activeOverlay) updateMiniMap();
  scheduleTerrainMiniMapUpdate();
  scheduleMapEdgeSkirtRedraw(scene);
  if (typeof syncRegionConnectionSigns === 'function') syncRegionConnectionSigns(scene);
}

// ── Full reset (new terrain generation) ──────────────────────────────────────

function fullReset(scene) {
  if (typeof closeAllVehicleTrackingWindows === 'function') closeAllVehicleTrackingWindows();
  clearTrafficVisuals(scene);
  if (typeof clearTransportVisuals === 'function') clearTransportVisuals(scene);
  clearVesselVisuals(scene);
  clearAircraftVisuals(scene);
  clearAllOverlays(scene);
  clearBuildings(scene);
  resetGameState();
  if (!isTerrainCreatorMode) {
    generateInitialTrees(scene);
    rebuildTreeSprites(scene);
    generateInitialDebris(scene);
    rebuildDebrisSprites(scene);
  }
  rebuildBusStopSprites(scene);
  stopSimTimer();
  startSimTimer();
  updateHUD();
}

// ── Simulation timer ──────────────────────────────────────────────────────────
// Driven by GameClock (game-clock.js) from the Phaser update loop — a single
// accumulator scaled by speed, not one setInterval per speed. simPaused/
// simSpeedMul remain the canonical speed globals (read directly by topbar.js,
// traffic/vessel/aircraft-visuals.js, visual-route-calibrator.js); GameClock
// reads/writes them via getGameSpeed()/setGameSpeed() in game-clock.js.

let simPaused   = false;
let simSpeedMul = GAME_SPEEDS.SLOW; // default speed - topbar now labels this tier "1x"

function startSimTimer() {
  if (isTerrainCreatorMode) {
    stopSimTimer();
    simPaused = true;
    return;
  }
  startGameClock();
}

function stopSimTimer() {
  stopGameClock();
}

function toggleSimPause() {
  if (isTerrainCreatorMode) {
    simPaused = true;
    stopSimTimer();
    if (typeof updateSpeedButtons === 'function') updateSpeedButtons();
    return;
  }
  setGameSpeed(simPaused ? (simSpeedMul || GAME_SPEEDS.NORMAL) : GAME_SPEEDS.PAUSED);
  if (typeof updateSpeedButtons === 'function') updateSpeedButtons();
}

function setSimSpeed(speed) {
  if (isTerrainCreatorMode) {
    simPaused = true;
    stopSimTimer();
    if (typeof updateSpeedButtons === 'function') updateSpeedButtons();
    return;
  }
  setGameSpeed(speed);
  if (typeof updateSpeedButtons === 'function') updateSpeedButtons();
}

// ── Landing screen ────────────────────────────────────────────────────────────

// Query the save server as soon as the landing screen appears, then update the
// status line so the player knows whether their cities are available.
async function prefetchSaveStatus() {
  const el = document.getElementById('landing-load-status');
  if (!el) return;

  // Starting state — animated dots already in HTML
  // (class="loading-dots" set in the markup)
  const maxRetries = 3;
  let attempt = 0;

  while (attempt <= maxRetries) {
    try {
      const saves = await listSaves();   // defined in save.js
      el.classList.remove('loading-dots', 'status-error');

      if (saves.length === 0) {
        el.classList.add('status-ok');
        el.textContent = t('landing.noSaves');
      } else {
        el.classList.add('status-ok');
        const n = saves.length;
        el.textContent = t('landing.saveStatus', {
          count: n,
          label: t(n === 1 ? 'landing.citySingular' : 'landing.cityPlural'),
        });
      }
      return;
    } catch {
      if (attempt < maxRetries) {
        el.classList.remove('status-error', 'status-ok');
        el.classList.add('loading-dots');
        el.textContent = t('landing.retryingSaveServer');
        // Backend can come up a bit later than static assets; retry briefly.
        await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
        attempt += 1;
        continue;
      }

      el.classList.remove('loading-dots', 'status-error');
      el.classList.add('status-ok');
      el.textContent = t('landing.serverOfflineNewGame');
      return;
    }
  }
}


// ── Draws a glass-like isometric building using Phaser graphics ───────────────
function drawBuilding(scene, x, y) {
  const graphics = scene.add.graphics();
  const alpha = 0.6;
  const colorTop = 0x99c7e4;
  const colorLeft = 0x77b5d9;
  const colorRight = 0x5fa3cf;
  // Top face
  graphics.fillStyle(colorTop, alpha);
  graphics.beginPath();
  graphics.moveTo(x, y);
  graphics.lineTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT / 2);
  graphics.lineTo(x, y + TILE_HEIGHT);
  graphics.lineTo(x - TILE_WIDTH / 2, y + TILE_HEIGHT / 2);
  graphics.closePath();
  graphics.fillPath();
  // Left face
  graphics.fillStyle(colorLeft, alpha);
  graphics.beginPath();
  graphics.moveTo(x - TILE_WIDTH / 2, y + TILE_HEIGHT / 2);
  graphics.lineTo(x, y + TILE_HEIGHT);
  graphics.lineTo(x, y + TILE_HEIGHT + TILE_HEIGHT);
  graphics.lineTo(x - TILE_WIDTH / 2, y + TILE_HEIGHT + TILE_HEIGHT / 2);
  graphics.closePath();
  graphics.fillPath();
  // Right face
  graphics.fillStyle(colorRight, alpha);
  graphics.beginPath();
  graphics.moveTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT / 2);
  graphics.lineTo(x, y + TILE_HEIGHT);
  graphics.lineTo(x, y + TILE_HEIGHT + TILE_HEIGHT);
  graphics.lineTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT + TILE_HEIGHT / 2);
  graphics.closePath();
  graphics.fillPath();
  return graphics;
}
