// Landmarks at true size on lots that are not square (Norton 2027-01-02, 一格 20 米): 聖約翰座堂 4x2, 美利樓 4x2 and
// The Waterfront 海濱大酒店 4x5. Each is one 3D model (building-models-draft/landmarks) seen from the map's four views and
// cut into square pieces by where each point stands, as 信德中心 is (shun-tak.js, whose views and directions these share), so
// that every piece sorts among the streets and buildings round it.
//
// A building is as many buildingData records as it has pieces, all of its own type, each with the lot's anchor tile
// (landmarkLot), its front (landmarkFacing: the way the front looks on the map, n/e/s/w) and its place (landmarkPart, from
// 1). The last piece is the building itself; the others carry landmarkWing and count for nothing - effects, upkeep, limits,
// power, visitors (isLandmarkWing) - so a building in pieces is worth what it was in one.
//
// The front is turned to a road beside it when there is one; otherwise it faces the viewer's lower left, and turning the
// map first turns the lot. Churches and Murray Houses built before these keep their old pictures on their old square lots
// (constants.js LEGACY_SPECIAL_BUILDING_MODELS): they have no landmarkLot.

// pieces: [x, y, size] in tiles; x from the right-hand end of someone looking out of the front, y back from the front.
const LANDMARK_LOTS = Object.freeze({
  heritage_church: Object.freeze({ art: 'st_johns', across: 4, deep: 2, pieces: [[0, 0, 2], [2, 0, 2]] }),
  murray_house: Object.freeze({ art: 'murray_house_lot', across: 4, deep: 2, pieces: [[0, 0, 2], [2, 0, 2]] }),
  waterfront_hotel: Object.freeze({ art: 'waterfront_hotel', across: 4, deep: 5, pieces: [[0, 0, 1], [1, 0, 1], [2, 0, 1], [3, 0, 1], [0, 1, 4]] }),
});
const LANDMARK_LOT_ROAD_SHARE = 0.5;     // of the tiles along the front, to turn to the road there
let landmarkLotStamp = '';

function isLandmarkLotType(type) {
  return Object.prototype.hasOwnProperty.call(LANDMARK_LOTS, type);
}

function isLandmarkWing(record) {
  return !!record?.landmarkWing;
}

function getLandmarkLotFootprint(type, facing) {
  const { across, deep } = LANDMARK_LOTS[type];
  return facing === 'n' || facing === 's'
    ? { footprintCols: across, footprintRows: deep }
    : { footprintCols: deep, footprintRows: across };
}

// The pieces of a lot at (row, col) whose front looks `facing`: [{ row, col, size }], parts 1 up.
function getLandmarkLotPieces(type, row, col, facing) {
  const { across, deep, pieces } = LANDMARK_LOTS[type];
  const [rr, rc] = SHUN_TAK_DIRS[SHUN_TAK_RIGHT_HAND[facing]];
  const [fr, fc] = SHUN_TAK_DIRS[facing];
  return pieces.map(([x, y, size]) => {
    const along = rr + rc > 0 ? across - x - size : x;      // from the lot's low end
    const back = fr + fc > 0 ? deep - y - size : y;
    return { row: row + (rr ? along : back), col: col + (rc ? along : back), size };
  });
}

// The share of the tiles just outside the front that are road.
function getLandmarkLotRoadShare(type, row, col, facing) {
  const { footprintCols: cols, footprintRows: rows } = getLandmarkLotFootprint(type, facing);
  const [dr, dc] = SHUN_TAK_DIRS[facing];
  const { across } = LANDMARK_LOTS[type];
  let road = 0;
  for (let i = 0; i < across; i++) {
    const r = dr ? (dr < 0 ? row - 1 : row + rows) : row + i;
    const c = dc ? (dc < 0 ? col - 1 : col + cols) : col + i;
    if (isInsideMap(r, c) && mapData[r][c] === ROAD) road += 1;
  }
  return road / across;
}

// The lot a landmark would take at a tile: { facing, footprintCols, footprintRows }. Ties go to the sides the viewer sees.
function getLandmarkLotPlan(type, row, col) {
  const order = ['a', 'b', 'd', 'c'];
  const dirs = Object.keys(SHUN_TAK_DIRS).sort((p, q) => order.indexOf(getShunTakView(p)) - order.indexOf(getShunTakView(q)));
  let facing = dirs[0];
  if (Number.isInteger(row) && Number.isInteger(col)) {
    let best = 0;
    dirs.forEach((dir) => {
      const share = getLandmarkLotRoadShare(type, row, col, dir);
      if (share < LANDMARK_LOT_ROAD_SHARE || share <= best) return;
      const lot = getLandmarkLotFootprint(type, dir);
      if (!canPlaceBuildingFootprint(row, col, lot.footprintCols, lot.footprintRows)) return;
      best = share;
      facing = dir;
    });
  }
  return { facing, ...getLandmarkLotFootprint(type, facing) };
}

function whyNotLandmarkLot(type, row, col) {
  const { footprintCols, footprintRows } = getLandmarkLotPlan(type, row, col);
  return canPlaceBuildingFootprint(row, col, footprintCols, footprintRows) ? '' : t('mobile.blocked');
}

function getLandmarkLotArtKey(type, facing, part) {
  return `${LANDMARK_LOTS[type].art}_${getShunTakView(facing)}${part}`;
}

// All the pieces at once, on a lot the tool's quote has already found clear (tools.js placeInfraBuilding).
function placeLandmarkLot(scene, type, row, col) {
  const { facing } = getLandmarkLotPlan(type, row, col);
  const pieces = getLandmarkLotPieces(type, row, col, facing);
  pieces.forEach(({ row: r, col: c, size }, i) => {
    const key = getLandmarkLotArtKey(type, facing, i + 1);
    const { model, opts } = getShunTakRecordArt(key);
    placeSpriteBuilding(scene, r, c, key, opts);
    const record = {
      type,
      level: 1,
      population: 0,
      age: 0,
      spriteKey: key,
      assetId: model.path,
      footprintCols: size,
      footprintRows: size,
      landmarkLot: getTileId(row, col),
      landmarkFacing: facing,
      landmarkPart: i + 1,
      originX: opts.originX,
      originY: opts.originY,
      scale: opts.scale,
      scaleX: opts.scaleX,
      scaleY: opts.scaleY,
      offsetX: opts.offsetX,
      offsetY: opts.offsetY,
      anchorMode: opts.anchorMode,
    };
    if (i < pieces.length - 1) record.landmarkWing = true;
    buildingData[getTileId(r, c)] = record;
  });
  landmarkLotStamp = '';
  return true;
}

// One piece bulldozed takes the others with it (building-placement.js removeBuilding).
function removeLandmarkLotPieces(scene, type, lotId, options = {}) {
  Object.entries(buildingData).filter(([, record]) => record?.type === type && record.landmarkLot === lotId).forEach(([id]) => {
    if (!buildingData[id]) return;      // gone with the piece before it
    const [row, col] = id.split(':').map(Number);
    removeBuilding(scene, row, col, options);
  });
}

// Each frame: the pieces' art for the map's turn, when it turns or a landmark comes or goes.
function updateLandmarkLots(scene) {
  if (!scene?.buildingSprites || typeof buildingData === 'undefined') return;
  const count = typeof getBuildingCount === 'function'
    ? Object.keys(LANDMARK_LOTS).reduce((sum, type) => sum * 10 + getBuildingCount(type), 0) : 0;
  const stamp = count ? `${mapRotation}|${count}` : '';
  if (stamp === landmarkLotStamp) return;
  landmarkLotStamp = stamp;
  if (count) refreshLandmarkLotSprites(scene);
}

function refreshLandmarkLotSprites(scene) {
  const pieces = Object.entries(buildingData)
    .filter(([, record]) => record?.landmarkLot && isLandmarkLotType(record.type))
    .map(([id, record]) => ({ id, record, key: getLandmarkLotArtKey(record.type, record.landmarkFacing, record.landmarkPart) }))
    .filter(({ record, key }) => record.spriteKey !== key);
  // the browser fetches building art on demand: they turn together, once all their art is in
  const waiting = pieces.filter(({ id, key }) => scene.buildingSprites.get(id) && !scene.textures.exists(key));
  if (waiting.length) {
    waiting.forEach(({ id, key }) => {
      const { model } = getShunTakRecordArt(key);
      if (!model || typeof requestZoneModelTexture !== 'function') return;
      requestZoneModelTexture(scene, { key, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
        if (loaded) refreshLandmarkLotSprites(scene);
      }, { persistent: true, sprite: scene.buildingSprites.get(id) });
    });
    return;
  }
  pieces.forEach(({ id, record, key }) => setShunTakPieceArt(scene, id, record, key, record.footprintCols));
}

if (typeof module !== 'undefined') {
  module.exports = { LANDMARK_LOTS, isLandmarkWing, getLandmarkLotFootprint, getLandmarkLotPieces, getLandmarkLotPlan, getLandmarkLotArtKey };
}
