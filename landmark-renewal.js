// The convention centre, hospital, universities, church and Murray House of an older save are the new ones too (Norton
// 2027-01-02: 新會展取代舊會展…大學、醫院都請取代舊的). Their records keep the small lots they were built on (constants.js
// LEGACY_*_BUILDING_MODELS), where the new model is drawn to the size of the old lot. When the player's own city is loaded,
// one with the room for it - bare land beside it that is neither built on, zoned nor a road - moves up to its true lot.
// Nothing of the player's is cleared for one. Campaign and demonstration cities are left as they were laid out (save.js
// calls this for a loaded save only, and a chapter's save is passed by).

const RENEWED_LANDMARKS = Object.freeze({
  exhibition_center_4x4: 'exhibition_center_10x10',
  hospital_5x5: 'hospital_6x6',
  hospital_4x4: 'hospital_6x6',
  university_4x4: 'university_6x6',
  university_4x4_alt: 'university_6x6_alt',
  heritage_church_3x3: 'heritage_church',      // (a lot in pieces, landmark-lots.js)
  murray_house_2x2: 'murray_house',
});

// Whether one tile of a larger lot may be taken: the old building's own, or bare land no one has planned for.
function isLandmarkRenewalTileFree(row, col, height) {
  return isInsideMap(row, col) && canPlaceBuildingFootprint(row, col, 1, 1)
    && (zoneMap[row]?.[col] ?? ZONE_NONE) === ZONE_NONE
    && (heightMap[row]?.[col] ?? 0) === height;
}

// The best lot of cols x rows over the old one at (row, col, size): { row, col, overlap }, or null.
function findLandmarkRenewalLot(old, cols, rows, free, rate = () => 0) {
  let best = null;
  const contains = cols >= old.cols && rows >= old.rows;
  const r0 = contains ? old.row + old.rows - rows : old.row - rows + 1, r1 = contains ? old.row : old.row + old.rows - 1;
  const c0 = contains ? old.col + old.cols - cols : old.col - cols + 1, c1 = contains ? old.col : old.col + old.cols - 1;
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      let overlap = 0, ok = true;
      for (let r = row; ok && r < row + rows; r++) {
        for (let c = col; c < col + cols; c++) {
          if (r >= old.row && r < old.row + old.rows && c >= old.col && c < old.col + old.cols) overlap++;
          else if (!free(r, c)) { ok = false; break; }
        }
      }
      if (!ok || overlap * 2 < Math.min(cols * rows, old.cols * old.rows)) continue;
      const score = rate(row, col) * 1000 + overlap;
      if (!best || score > best.score) best = { row, col, overlap, score };
    }
  }
  return best;
}

function renewOldLandmark(scene, row, col, record) {
  const to = RENEWED_LANDMARKS[record.spriteKey];
  const old = { row, col, cols: record.footprintCols || 1, rows: record.footprintRows || 1 };
  const height = heightMap[row]?.[col] ?? 0;
  const free = (r, c) => isLandmarkRenewalTileFree(r, c, height);
  const kept = { level: record.level, age: record.age, population: record.population };
  if (isLandmarkLotType(to)) {
    let plan = null;
    Object.keys(SHUN_TAK_DIRS).forEach((facing) => {
      const { footprintCols, footprintRows } = getLandmarkLotFootprint(to, facing);
      // its front to a road first, then the side the viewer sees
      const lot = findLandmarkRenewalLot(old, footprintCols, footprintRows, free, (r, c) => getLandmarkLotRoadShare(to, r, c, facing));
      const score = lot ? lot.score + (getShunTakView(facing) === 'a' ? 0.5 : 0) : -1;
      if (lot && (!plan || score > plan.score)) plan = { ...lot, facing, score };
    });
    if (!plan) return false;
    removeBuilding(scene, row, col, { refreshInfrastructure: false });
    placeLandmarkLot(scene, to, plan.row, plan.col, plan.facing);
    const main = Object.values(buildingData).find((entry) => entry?.type === to && entry.landmarkLot === getTileId(plan.row, plan.col) && !entry.landmarkWing);
    Object.assign(main, kept);
    return true;
  }
  const { model, opts } = getShunTakRecordArt(to);
  if (!model) return false;
  const lot = findLandmarkRenewalLot(old, model.footprintCols, model.footprintRows, free);
  if (!lot) return false;
  removeBuilding(scene, row, col, { refreshInfrastructure: false });
  placeSpriteBuilding(scene, lot.row, lot.col, to, opts);
  buildingData[getTileId(lot.row, lot.col)] = {
    ...record, ...kept, spriteKey: to, assetId: model.path,
    footprintCols: model.footprintCols, footprintRows: model.footprintRows,
    originX: opts.originX, originY: opts.originY, scale: opts.scale, scaleX: opts.scaleX, scaleY: opts.scaleY,
    offsetX: opts.offsetX, offsetY: opts.offsetY, anchorMode: opts.anchorMode,
  };
  return true;
}

// From save.js, once a saved city stands: how many of its old landmarks moved up to their true lots.
function renewOldLandmarks(scene) {
  if (!scene || city.campaign) return 0;
  let renewed = 0;
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!Object.prototype.hasOwnProperty.call(RENEWED_LANDMARKS, record?.spriteKey) || record.landmarkLot) return;
    const [row, col] = id.split(':').map(Number);
    if (renewOldLandmark(scene, row, col, record)) renewed++;
  });
  if (renewed) {
    invalidateBuildingCountCache();
    refreshInfrastructureEffects(scene);
    showToast(t('toast.landmarksRenewed', { count: renewed }), 'success');
  }
  return renewed;
}

if (typeof module !== 'undefined') {
  module.exports = { RENEWED_LANDMARKS, findLandmarkRenewalLot };
}
