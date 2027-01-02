// ── 建築顯示: the buildings as drawn, see-through, or hidden to their lots' zone colours ───────────
//
// Norton 2026-12-12 (整一個 mode，喺設定度做開關，啲樓可以睇到，半透明同消失，剩下分區顏色 - 依家啲樓會遮住路同
// 車站等交通): a Settings choice, kept for every city on this device.
// - 半透明: each building drawn at under a third of its opacity. The alpha rides in the sprite batch
//   as it is, so this costs what drawing them costs.
// - 隱藏: the buildings taken out of the drawing (their night glows go with them), and on each tile
//   they stood on the lot's zone colour - the diamond an empty zone wears; a building with no zone
//   (a school, a power station) leaves a grey one. The diamonds share the zone overlays' few small
//   textures and are culled like them, so this draws less than the buildings did.
// Open ground - parks, sports grounds, the racecourse - has no zone colour to leave, so both ways
// it is drawn see-through (Norton: 公園都做半透明). The transport's own buildings (bus depots, the
// airport, the port and the cruise terminal) stay as they are: they are what a player looks for.
// The title screen's live city always shows its buildings.

const BUILDING_VIEW_SETTING_KEY = 'citybuilder.buildingView.v1';
const BUILDING_VIEW_MODES = Object.freeze(['shown', 'faded', 'hidden']);
const BUILDING_VIEW = Object.freeze({
  fadedAlpha: 0.3,
  tileAlpha: 0.8,          // a lot's colour, as bright as a powered empty zone's
  refreshMs: 250,          // as the city grows, its buildings looked at again at most this often
  civicTexture: 'building_view_civic',
  civicColor: 0xa9b0ac,
});
// see-through, never hidden
const BUILDING_VIEW_OPEN_GROUND_TYPES = Object.freeze(new Set([
  'park_small', 'park_large', 'park_flagship', 'walled_city_park',
  'sports_ground_small', 'sports_ground_large', 'event_ground', 'racecourse',
]));
// as drawn whatever the setting
const BUILDING_VIEW_TRANSPORT_TYPES = Object.freeze(new Set([
  'bus_depot', 'airport', 'airport_terminal', 'airport_runway', 'container_port',
  'airport_tower_small', 'airport_tower_large', 'airport_radar', 'airport_light_mast', 'airport_fire_station', 'airport_fuel_farm', 'airport_car_park', 'airport_terminal_small', 'airport_terminal_medium', 'cruise_terminal', 'macau_terminal', 'ocean_terminal',
]));

let buildingViewModeCache = null;
// bumped as a building is put up: a lot redeveloped keeps the map's size
let buildingViewVersion = 0;

function normalizeBuildingViewMode(mode) {
  return BUILDING_VIEW_MODES.includes(mode) ? mode : 'shown';
}

function getBuildingViewMode() {
  if (buildingViewModeCache !== null) return buildingViewModeCache;
  try {
    const raw = localStorage.getItem(BUILDING_VIEW_SETTING_KEY);
    buildingViewModeCache = raw === null ? 'shown' : normalizeBuildingViewMode(JSON.parse(raw));
  } catch {
    buildingViewModeCache = 'shown';
  }
  return buildingViewModeCache;
}

function setBuildingViewMode(mode) {
  buildingViewModeCache = normalizeBuildingViewMode(mode);
  try {
    localStorage.setItem(BUILDING_VIEW_SETTING_KEY, JSON.stringify(buildingViewModeCache));
  } catch {}
  const scene = typeof activeScene !== 'undefined' ? activeScene : null;
  if (scene?.buildingSprites) updateBuildingView(scene, scene.game?.loop?.time ?? 0);
  return buildingViewModeCache;
}

// the mode this scene draws with: always the buildings behind the title screen
function getSceneBuildingViewMode() {
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return 'shown';
  return getBuildingViewMode();
}

// 'transport' (as drawn), 'open' (see-through, never hidden) or 'building'
function getBuildingViewGroup(type) {
  if (BUILDING_VIEW_TRANSPORT_TYPES.has(type)) return 'transport';
  if (BUILDING_VIEW_OPEN_GROUND_TYPES.has(type)) return 'open';
  return 'building';
}

function getBuildingViewRecordType(sprite) {
  if (typeof buildingData === 'undefined' || typeof getTileId !== 'function') return null;
  return buildingData[getTileId(sprite.mapRow, sprite.mapCol)]?.type ?? null;
}

// How a building is drawn in `mode`: its alpha, and whether it is taken out.
function getBuildingViewLook(mode, type) {
  const group = getBuildingViewGroup(type);
  if (mode === 'shown' || group === 'transport') return { alpha: 1, hidden: false };
  if (mode === 'faded' || group === 'open') return { alpha: BUILDING_VIEW.fadedAlpha, hidden: false };
  return { alpha: 1, hidden: true };
}

// True when the building was hidden or shown again by this call.
function applyBuildingViewToSprite(sprite, mode) {
  const look = getBuildingViewLook(mode, getBuildingViewRecordType(sprite));
  if ((sprite.__viewAlpha ?? 1) !== look.alpha) {
    sprite.__viewAlpha = look.alpha;
    sprite.setAlpha(look.alpha);
  }
  if (Boolean(sprite.__viewHidden) === look.hidden) return false;
  sprite.__viewHidden = look.hidden;
  // (shown again: the culling pass the caller forces puts it back if it is on screen)
  if (look.hidden) sprite.setVisible(false);
  return true;
}

// A building just put up (building-placement.js): drawn the current way at once, before the next
// look over the city - which, its record written by then, puts a park or a depot right.
function applyBuildingViewOnPlace(scene, sprite) {
  buildingViewVersion++;
  const mode = getSceneBuildingViewMode();
  if (mode === 'shown' && !(scene?.__buildingView && scene.__buildingView.mode !== 'shown')) return;
  applyBuildingViewToSprite(sprite, mode);
}

// The colour a hidden building's tile wears: its zone's overlay, or grey with no zone.
function getBuildingViewTileTexture(row, col) {
  const zone = typeof zoneMap !== 'undefined' ? zoneMap[row]?.[col] : undefined;
  if (zone == null || zone === ZONE_NONE) return BUILDING_VIEW.civicTexture;
  const code = typeof getZoneOverlayCode === 'function' ? getZoneOverlayCode(zone, row, col)
    : zone === ZONE_RES ? 'res' : zone === ZONE_COM ? 'com' : 'ind';
  const density = (typeof zoneDensityMap !== 'undefined' ? zoneDensityMap[row]?.[col] : null) ?? DENSITY_LOW;
  return `zone_overlay_${code}_${density}`;
}

// the grey diamond, drawn as the zone overlays are (main.js preGenerateZoneTextures)
function ensureBuildingViewCivicTexture(scene) {
  if (scene.textures.exists(BUILDING_VIEW.civicTexture)) return;
  const g = scene.make.graphics({ add: false });
  g.fillStyle(BUILDING_VIEW.civicColor, 0.6);
  g.beginPath();
  g.moveTo(TILE_WIDTH / 2, 0);
  g.lineTo(TILE_WIDTH, TILE_HEIGHT / 2);
  g.lineTo(TILE_WIDTH / 2, TILE_HEIGHT);
  g.lineTo(0, TILE_HEIGHT / 2);
  g.closePath();
  g.fillPath();
  g.generateTexture(BUILDING_VIEW.civicTexture, TILE_WIDTH, TILE_IMAGE_HEIGHT);
  g.destroy();
}

function placeBuildingViewTile(scene, tile, row, col) {
  const pos = isoToScreen(col, row);
  tile.setPosition(pos.x + scene.offsetX, pos.y + scene.offsetY + getElevationVisualOffset(row, col));
  tile.setDepth(getTerrainTileDepth(row, col, getTileKey(row, col), pos.y) + 0.05);
}

// (the city cleared away: tools.js clearAllOverlays - the next frame starts the look again)
function clearBuildingViewTiles(scene) {
  if (!scene) return;
  scene.buildingViewTiles?.forEach((tile) => tile.destroy());
  scene.buildingViewTiles?.clear();
  scene.__buildingView = null;
}

// Each frame (main.js, before the culling): nothing at all while the buildings are drawn as usual;
// otherwise the buildings and the lots' colours brought up to date when the setting, the city's
// buildings or the view's turn change - the growth's changes four times a second at most.
function updateBuildingView(scene, time) {
  if (!scene?.buildingSprites) return;
  const mode = getSceneBuildingViewMode();
  const state = scene.__buildingView || (scene.__buildingView = { mode: 'shown', stamp: '', nextAt: -Infinity });
  if (mode === 'shown' && state.mode === 'shown') return;
  const turn = typeof mapRotation === 'number' ? mapRotation : 0;
  const placeKey = `${turn}|${scene.offsetX}|${scene.offsetY}`;
  const stamp = `${mode}|${scene.buildingSprites.size}|${buildingViewVersion}|${placeKey}`;
  if (stamp === state.stamp) return;
  const modeChanged = mode !== state.mode;
  if (!modeChanged && time < state.nextAt) return;
  state.nextAt = time + BUILDING_VIEW.refreshMs;
  state.stamp = stamp;

  const tiles = scene.buildingViewTiles || (scene.buildingViewTiles = new Map());
  const seen = new Set();
  const wanted = new Set();
  let shownAgain = false;
  scene.buildingSprites.forEach((sprite, id) => {
    if (!sprite?.active) return;
    if (!seen.has(sprite)) {
      seen.add(sprite);
      if (applyBuildingViewToSprite(sprite, mode) && !sprite.__viewHidden) shownAgain = true;
    }
    if (sprite.__viewHidden && !sprite.portPart) wanted.add(id);
  });

  for (const [id, tile] of tiles) {
    if (!wanted.has(id)) { tile.destroy(); tiles.delete(id); }
  }
  if (wanted.size) {
    ensureBuildingViewCivicTexture(scene);
    const moved = state.placeKey !== placeKey;
    // (made where the camera is not looking: hidden till the culling finds it on screen)
    const camera = scene.cameras?.main;
    const bounds = camera && typeof getPaddedWorldViewportBounds === 'function'
      ? getPaddedWorldViewportBounds(camera, TILE_WIDTH * 6,
        TILE_IMAGE_HEIGHT * 6 + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS + TILE_HEIGHT * 4)
      : null;
    for (const id of wanted) {
      const [row, col] = id.split(':').map(Number);
      const key = getBuildingViewTileTexture(row, col);
      let tile = tiles.get(id);
      if (!tile) {
        tile = scene.add.image(0, 0, key);
        if (typeof addToRenderLayer === 'function') addToRenderLayer(scene, tile, 'terrainLayer');
        tile.setOrigin(0.5, 1);
        tile.setAlpha(BUILDING_VIEW.tileAlpha);
        if (scene.worldMask) tile.setMask(scene.worldMask);
        placeBuildingViewTile(scene, tile, row, col);
        if (bounds && !modeChanged && typeof isPointWithinCullBounds === 'function') {
          tile.setVisible(isPointWithinCullBounds(tile.x, tile.y, bounds));
        }
        tiles.set(id, tile);
        continue;
      }
      if (tile.texture?.key !== key) tile.setTexture(key);
      if (moved) placeBuildingViewTile(scene, tile, row, col);
    }
  }
  state.placeKey = placeKey;
  state.mode = mode;
  // a switch of mode shows the buildings put back and culls the new diamonds at once
  if ((modeChanged || shownAgain) && typeof updateTerrainViewportCulling === 'function') {
    updateTerrainViewportCulling(scene, true);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BUILDING_VIEW, BUILDING_VIEW_MODES, BUILDING_VIEW_OPEN_GROUND_TYPES, BUILDING_VIEW_TRANSPORT_TYPES,
    normalizeBuildingViewMode, getBuildingViewLook, getBuildingViewGroup,
  };
}
