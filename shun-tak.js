// 信德中心 (Norton 2027-01-01): the twin towers on their long podium, at true size - a 12x4 lot, built as three
// 4x4 pieces that join, so that each piece sorts among the streets and buildings round it: three buildingData
// records of type 'shun_tak_centre', each with the lot's anchor tile (shunTakLot), its front (shunTakFacing: the
// way its sea side looks on the map, n/e/s/w) and its place on the lot (shunTakPart, 1-3).
//
// The art (building-models-draft/shuntak/game.py) is one 3D model seen from the map's four views, cut in three by
// where each point stands. View a: the sea side faces lower left on screen; b lower right; c upper right; d upper
// left. Part 1 is the east tower's end - on the right hand of someone looking out from the sea side - and part 3
// the west tower's, with the front door. Each piece carries a third of the centre's effects (constants.js
// SPECIAL_BUILDING_EFFECTS.shun_tak_centre).
//
// Put up near the sea it turns its sea side to it; elsewhere that side faces the viewer's lower left, and turning
// the map first turns the lot.

const SHUN_TAK_PARTS = 3;
const SHUN_TAK_PART_TILES = 4;
const SHUN_TAK_SEA_REACH = 3;          // tiles out from the lot's side in which the sea counts
const SHUN_TAK_SEA_SHARE = 0.3;        // of that strip, to turn to it
const SHUN_TAK_DIRS = Object.freeze({ n: [-1, 0], e: [0, 1], s: [1, 0], w: [0, -1] });
const SHUN_TAK_RIGHT_HAND = Object.freeze({ n: 'e', e: 's', s: 'w', w: 'n' });
// The buildings drawn this way, by type: their art's keys (the 港澳碼頭 is six such pieces: macau-terminal.js; the three
// of 海港城: harbour-city.js).
const SHUN_TAK_ART = Object.freeze({
  shun_tak_centre: 'shun_tak_4x4', macau_terminal: 'macau_terminal_4x4',
  gateway_towers: 'gateway_4x4', ocean_centre: 'ocean_centre_6x5', ocean_terminal: 'ocean_terminal_4x4',
});
let shunTakStamp = '';

// Where a map direction points on screen at this turn of the map, as the art's view.
function getShunTakView(facing) {
  const [dr, dc] = SHUN_TAK_DIRS[facing] || SHUN_TAK_DIRS.n;
  const from = isoToScreen(0, 0);
  const to = isoToScreen(dc, dr);
  if (to.y > from.y) return to.x < from.x ? 'a' : 'b';
  return to.x > from.x ? 'c' : 'd';
}

function getShunTakFootprint(facing) {
  const long = SHUN_TAK_PARTS * SHUN_TAK_PART_TILES;
  return facing === 'n' || facing === 's'
    ? { footprintCols: long, footprintRows: SHUN_TAK_PART_TILES }
    : { footprintCols: SHUN_TAK_PART_TILES, footprintRows: long };
}

// The three pieces' anchor tiles, parts 1 to 3, of a lot at (row, col) whose sea side looks `facing`.
function getShunTakPieces(row, col, facing) {
  const [dr, dc] = SHUN_TAK_DIRS[SHUN_TAK_RIGHT_HAND[facing]];
  return Array.from({ length: SHUN_TAK_PARTS }, (_, i) => {
    const k = (dr + dc > 0 ? SHUN_TAK_PARTS - 1 - i : i) * SHUN_TAK_PART_TILES;
    return [row + Math.abs(dr) * k, col + Math.abs(dc) * k];
  });
}

// The share of the strip off the lot's `facing` side that is sea.
function getShunTakSeaShare(row, col, facing) {
  const { footprintCols: cols, footprintRows: rows } = getShunTakFootprint(facing);
  const [dr, dc] = SHUN_TAK_DIRS[facing];
  let sea = 0;
  let all = 0;
  for (let out = 1; out <= SHUN_TAK_SEA_REACH; out++) {
    for (let i = 0; i < SHUN_TAK_PARTS * SHUN_TAK_PART_TILES; i++) {
      const r = dr ? (dr < 0 ? row - out : row + rows - 1 + out) : row + i;
      const c = dc ? (dc < 0 ? col - out : col + cols - 1 + out) : col + i;
      all += 1;
      if (isInsideMap(r, c) && mapData[r][c] === WATER) sea += 1;
    }
  }
  return sea / all;
}

// The lot the centre would take at a tile: { facing, footprintCols, footprintRows }. (Unless the player has turned it: landmark-facing.js.)
function getShunTakPlan(row, col) {
  const chosen = typeof getLandmarkFacingChoice === 'function' ? getLandmarkFacingChoice('shun_tak_centre') : null;
  if (chosen) return { facing: chosen, ...getShunTakFootprint(chosen) };
  const dirs = Object.keys(SHUN_TAK_DIRS);
  let facing = dirs.find((dir) => getShunTakView(dir) === 'a') || 'n';
  if (Number.isInteger(row) && Number.isInteger(col)) {
    let best = SHUN_TAK_SEA_SHARE;
    dirs.forEach((dir) => {
      const share = getShunTakSeaShare(row, col, dir);
      if (share <= best) return;
      const lot = getShunTakFootprint(dir);
      if (!canPlaceBuildingFootprint(row, col, lot.footprintCols, lot.footprintRows)) return;
      best = share;
      facing = dir;
    });
  }
  return { facing, ...getShunTakFootprint(facing) };
}

function whyNotShunTak(row, col) {
  const { footprintCols, footprintRows } = getShunTakPlan(row, col);
  return canPlaceBuildingFootprint(row, col, footprintCols, footprintRows) ? '' : t('mobile.blocked');
}

function getShunTakArtKey(facing, part, type = 'shun_tak_centre') {
  return `${SHUN_TAK_ART[type]}_${getShunTakView(facing)}${part}`;
}

function getShunTakRecordArt(key) {
  // (or a service building's: 立法局大樓, legislative-council.js)
  const model = getSpecialBuildingModelBySpriteKey(key) ?? (typeof getServiceBuildingModelBySpriteKey === 'function' ? getServiceBuildingModelBySpriteKey(key) : null);
  const opts = (typeof specialBuildingModelMetadata !== 'undefined' ? specialBuildingModelMetadata[key] : null)
    ?? (typeof serviceBuildingModelMetadata !== 'undefined' ? serviceBuildingModelMetadata[key] : null) ?? model;
  return { model, opts };
}

// All three pieces at once, on a lot the tool's quote has already found clear (tools.js placeInfraBuilding).
function placeShunTak(scene, row, col) {
  const { facing } = getShunTakPlan(row, col);
  placeShunTakPieces(scene, 'shun_tak_centre', getShunTakPieces(row, col, facing), { lot: getTileId(row, col), facing });
  return true;
}

// pieces: [row, col] of each, and its [cols, rows] when it is not four by four.
function placeShunTakPieces(scene, type, pieces, { lot, facing }) {
  pieces.forEach(([r, c, cols = SHUN_TAK_PART_TILES, rows = SHUN_TAK_PART_TILES], i) => {
    const key = getShunTakArtKey(facing, i + 1, type);
    const { model, opts: fit } = getShunTakRecordArt(key);
    const opts = { ...fit, footprintCols: cols, footprintRows: rows };      // (a lot not square lies either way)
    placeSpriteBuilding(scene, r, c, key, opts);
    buildingData[getTileId(r, c)] = {
      type,
      level: 1,
      population: 0,
      age: 0,
      spriteKey: key,
      assetId: model.path,
      footprintCols: cols,
      footprintRows: rows,
      shunTakLot: lot,
      shunTakFacing: facing,
      shunTakPart: i + 1,
      originX: opts.originX,
      originY: opts.originY,
      scale: opts.scale,
      scaleX: opts.scaleX,
      scaleY: opts.scaleY,
      offsetX: opts.offsetX,
      offsetY: opts.offsetY,
      anchorMode: opts.anchorMode,
    };
  });
  shunTakStamp = '';
}

// One piece bulldozed takes the others with it (building-placement.js removeBuilding).
function removeShunTakPieces(scene, lotId, options = {}, type = 'shun_tak_centre') {
  Object.entries(buildingData).filter(([, record]) => record?.type === type && record.shunTakLot === lotId).forEach(([id]) => {
    if (!buildingData[id]) return;      // gone with the piece before it
    const [row, col] = id.split(':').map(Number);
    removeBuilding(scene, row, col, options);
  });
}

// Each frame: the pieces' art for the map's turn, when it turns or a centre comes or goes.
function updateShunTak(scene) {
  if (!scene?.buildingSprites || typeof buildingData === 'undefined') return;
  const count = typeof getBuildingCount === 'function' ? Object.keys(SHUN_TAK_ART).reduce((sum, type) => sum * 10 + getBuildingCount(type), 0) : 0;
  const stamp = count ? `${mapRotation}|${count}` : '';
  if (stamp === shunTakStamp) return;
  shunTakStamp = stamp;
  if (count) refreshShunTakSprites(scene);
}

function refreshShunTakSprites(scene) {
  const pieces = Object.entries(buildingData)
    .filter(([, record]) => !!SHUN_TAK_ART[record?.type])
    .map(([id, record]) => ({ id, record, key: getShunTakArtKey(record.shunTakFacing, record.shunTakPart, record.type) }))
    .filter(({ record, key }) => record.spriteKey !== key);
  // the browser fetches building art on demand: they turn together, once all their art is in
  const waiting = pieces.filter(({ id, key }) => scene.buildingSprites.get(id) && !scene.textures.exists(key));
  if (waiting.length) {
    waiting.forEach(({ id, key }) => {
      const { model } = getShunTakRecordArt(key);
      if (!model || typeof requestZoneModelTexture !== 'function') return;
      requestZoneModelTexture(scene, { key, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
        if (loaded) refreshShunTakSprites(scene);
      }, { persistent: true, sprite: scene.buildingSprites.get(id) });
    });
    return;
  }
  pieces.forEach(({ id, record, key }) => setShunTakPieceArt(scene, id, record, key));
}

// (landmark-lots.js and harbour-city.js turn their pieces with this too)
function setShunTakPieceArt(scene, id, record, key) {
  const { model, opts } = getShunTakRecordArt(key);
  if (!model) return;
  const fit = typeof applyBuildingGroundFit === 'function'
    ? applyBuildingGroundFit(scene, key, { ...opts, footprintCols: record.footprintCols ?? SHUN_TAK_PART_TILES, footprintRows: record.footprintRows ?? SHUN_TAK_PART_TILES }) : opts;
  Object.assign(record, {
    spriteKey: key, assetId: model.path,
    originX: fit.originX, originY: fit.originY, scale: fit.scale, scaleX: fit.scaleX, scaleY: fit.scaleY,
    offsetX: fit.offsetX, offsetY: fit.offsetY, anchorMode: fit.anchorMode,
  });
  const sprite = scene.buildingSprites.get(id);
  if (!sprite) return;
  sprite.setTexture(key);
  sprite.logicalSpriteKey = key;
  sprite.renderTextureKey = key;
  if (typeof getBuildingModelLogicalPath === 'function') sprite.modelLogicalPath = getBuildingModelLogicalPath(key);
  sprite.__dayTextureKey = null;
  sprite.skipNightTint = false;
  if (typeof markBuildingNightArtDirty === 'function') markBuildingNightArtDirty(scene);
  sprite.setOrigin(fit.originX ?? 0.5, fit.originY ?? 1);
  sprite.setScale(fit.scaleX ?? fit.scale ?? 1, fit.scaleY ?? fit.scale ?? 1);
  sprite.spriteOffsetX = fit.offsetX ?? 0;
  sprite.spriteOffsetY = fit.offsetY ?? 0;
  if (typeof positionBuilding === 'function') positionBuilding(scene, sprite);
}

if (typeof module !== 'undefined') {
  module.exports = { getShunTakView, getShunTakFootprint, getShunTakPieces, getShunTakPlan, getShunTakArtKey, SHUN_TAK_PARTS, SHUN_TAK_PART_TILES };
}
