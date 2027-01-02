// New cities start on the marked roads. Saves written before the set was stored were all on
// the classic Kenney tiles, so a save with no roadTileSetId still loads as 'classic' (save.js).
const ROAD_TILE_SET_DEFAULT_ID = 'newRoadTiles';
const ROAD_TILE_SET_LEGACY_ID = 'classic';

const ROAD_TILE_LOGICAL_FILES = {
  road_straight_h: 'roadNS.png',
  road_straight_v: 'roadEW.png',
  road_cross: 'crossroad.png',
  road_corner_ne: 'roadES.png',
  road_corner_nw: 'roadNE.png',
  road_corner_se: 'roadSW.png',
  road_corner_sw: 'roadNW.png',
  road_t_n: 'crossroadNES.png',
  road_t_e: 'crossroadESW.png',
  road_t_s: 'crossroadNSW.png',
  road_t_w: 'crossroadNEW.png',
  road_hill_n: 'roadHillE.png',
  road_hill_e: 'roadHillS.png',
  road_hill_s: 'roadHillW.png',
  road_hill_w: 'roadHillN.png',
  road_hill2_n: 'roadHill2E.png',
  road_hill2_e: 'roadHill2S.png',
  road_hill2_s: 'roadHill2W.png',
  road_hill2_w: 'roadHill2N.png',
  road_end_n: 'endW.png',
  road_end_e: 'endN.png',
  road_end_s: 'endE.png',
  road_end_w: 'endS.png',
  road_isolated: 'road.png',
  road_bridge_h: 'bridgeNS_iso21_shoulders_top.png',
  road_bridge_v: 'bridgeEW_iso21_shoulders_top.png',
};

const ROAD_TILE_SETS = [
  {
    id: 'classic',
    texturePrefix: 'roads_classic',
    folder: 'kenney_isometric-roads/png/',
    labelKey: 'roadTileSet.classic',
    descriptionKey: 'roadTileSet.classicDesc',
    canvasWidth: 100,
    canvasHeight: 65,
    renderScale: 1,
    bridgeRampMode: 'hill2',
    files: ROAD_TILE_LOGICAL_FILES,
  },
  {
    id: 'newRoadTiles',
    texturePrefix: 'roads_new',
    labelKey: 'roadTileSet.new',
    descriptionKey: 'roadTileSet.newDesc',
    bridgeRampMode: 'hill2',
    // its pictures are road-pieces.js's, by shape and variant, at three sizes (asset-lod.js)
    pieces: true,
  },
];

let currentRoadTileSetId = ROAD_TILE_SET_DEFAULT_ID;

function getRoadTileSets() {
  return ROAD_TILE_SETS;
}

function getRoadTileSet(id = currentRoadTileSetId) {
  return ROAD_TILE_SETS.find((set) => set.id === id) ?? ROAD_TILE_SETS[0];
}

function normalizeRoadTileSetId(id) {
  return getRoadTileSet(id).id;
}

function setCurrentRoadTileSetId(id) {
  currentRoadTileSetId = normalizeRoadTileSetId(id);
  return currentRoadTileSetId;
}

function getCurrentRoadTileSetId() {
  return currentRoadTileSetId;
}

function isRoadTileLogicalKey(logicalKey) {
  return Object.prototype.hasOwnProperty.call(ROAD_TILE_LOGICAL_FILES, logicalKey);
}

function getRoadTileTextureKey(logicalKey, tileSetId = currentRoadTileSetId) {
  if (!isRoadTileLogicalKey(logicalKey)) return logicalKey;
  const set = getRoadTileSet(tileSetId);
  return `${set.texturePrefix}_${logicalKey}`;
}

function getRoadTileAssetPath(logicalKey, tileSetId = currentRoadTileSetId) {
  if (!isRoadTileLogicalKey(logicalKey)) return null;
  const set = getRoadTileSet(tileSetId);
  if (set.pieces) {
    const path = getRoadPiecePath(logicalKey);
    return typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(path) : path;
  }
  return `${set.folder}${set.files[logicalKey]}`;
}

function getRoadTileSetBridgeRampMode(tileSetId = currentRoadTileSetId) {
  return getRoadTileSet(tileSetId).bridgeRampMode ?? 'hill2';
}

// The sprite scale that draws `texture` (a Phaser Texture) at a tile's size: a road piece's canvas is a tile wide and a
// hair over, however many pixels it has (its frame keeps the staged canvas's size, whatever level is held); 1 for anything else.
function getRoadTextureDisplayScale(texture) {
  const key = texture?.key;
  const width = texture?.frames?.__BASE?.width ?? texture?.source?.[0]?.width;
  if (!key || !width) return 1;
  const set = ROAD_TILE_SETS.find((candidate) => key.startsWith(`${candidate.texturePrefix}_`));
  return set?.pieces ? TILE_WIDTH * ROAD_PIECE_WIDTH_TILES / width : 1;
}

function getRoadTilePreviewAssets(tileSetId = currentRoadTileSetId) {
  return [
    getRoadTileAssetPath('road_straight_h', tileSetId),
    getRoadTileAssetPath('road_cross', tileSetId),
    getRoadTileAssetPath('road_bridge_h', tileSetId),
  ].filter(Boolean).map(asset => typeof resolveBundledAssetPath === 'function'
    ? resolveBundledAssetPath(asset) : asset);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ROAD_TILE_LOGICAL_FILES,
    ROAD_TILE_SETS,
    getRoadTileSets,
    getRoadTileSet,
    normalizeRoadTileSetId,
    setCurrentRoadTileSetId,
    getCurrentRoadTileSetId,
    isRoadTileLogicalKey,
    getRoadTileTextureKey,
    getRoadTileAssetPath,
    getRoadTileSetBridgeRampMode,
    getRoadTextureDisplayScale,
    getRoadTilePreviewAssets,
  };
}
