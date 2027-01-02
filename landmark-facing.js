// 起地標時轉方向 (Norton 2027-01-02: 「起地標建築既時候可否好似巴士車廠咁俾玩家改方向？」)
//
// The landmarks made as 3D models are drawn from all four sides, so their front may look any way: one in hand is turned with R
// (or the button on a phone) before it is put up, one that stands by pressing it with its own tool, or from its window. Left
// alone, a front is turned to the road before it, else to the viewer, as before; and a building turns with the map, its front
// staying on the street it was built on.
//
// Two kinds: those in pieces on lots of their own (landmark-lots.js, shun-tak.js: landmarkFacing, shunTakFacing), and those in one
// picture, listed here, whose record keeps `facing` - the way the front looks on the map, n/e/s/w. Their pictures (constants.js
// getLandmarkViewModels) are views a to d, the front to the viewer's lower left, lower right, upper right and upper left; only
// the one seen is fetched. What faces the sea (港澳碼頭, 海港城, the cruise terminal, a port) is turned by the shore, not by hand.

// across: tiles along the front; deep: back from it. view: how one is put up when nothing else decides.
const LANDMARK_FACING_LOTS = Object.freeze({
  grand_temple: Object.freeze({ across: 4, deep: 4 }),
  exhibition_center: Object.freeze({ across: 10, deep: 10 }),
  hospital: Object.freeze({ across: 6, deep: 6 }),
  university: Object.freeze({ across: 6, deep: 6 }),
  legislative_council: Object.freeze({ across: 4, deep: 3, view: 'b' }),
  football_stadium: Object.freeze({ across: 10, deep: 13 }),
});
const LANDMARK_TURN = Object.freeze({ n: 'e', e: 's', s: 'w', w: 'n' });          // a quarter turn
const LANDMARK_FACING_ARROWS = Object.freeze({ a: '↙', b: '↘', c: '↗', d: '↖' });
let landmarkFacingChoice = null;      // { type, facing }: what the player has turned the one in hand to
let landmarkFacingStamp = '';
let landmarkFacingCity = null;
let landmarkFacingAt = null;          // the tile the one in hand was last shown at: { row, col }
let landmarkFacingPress = null;       // the press that last put one up or turned one
const LANDMARK_FACING_OWN_ART = Object.freeze(['legislative_council', 'football_stadium']);      // (their own files see to their pictures)
const LANDMARK_FACING_ART = Object.freeze(Object.keys(LANDMARK_FACING_LOTS).filter((type) => !LANDMARK_FACING_OWN_ART.includes(type)));

function isLandmarkFacingType(type) {
  return Object.prototype.hasOwnProperty.call(LANDMARK_FACING_LOTS, type);
}

function isTurnableLandmark(type) {
  return isLandmarkFacingType(type) || type === 'shun_tak_centre' || (typeof isLandmarkLotType === 'function' && isLandmarkLotType(type));
}

function getTurnableLandmarkFootprint(type, facing) {
  if (type === 'shun_tak_centre') return getShunTakFootprint(facing);
  if (!isLandmarkFacingType(type)) return getLandmarkLotFootprint(type, facing);
  const { across, deep } = LANDMARK_FACING_LOTS[type];
  return facing === 'n' || facing === 's' ? { footprintCols: across, footprintRows: deep } : { footprintCols: deep, footprintRows: across };
}

function getLandmarkFacingForView(view) {
  return Object.keys(SHUN_TAK_DIRS).find((dir) => getShunTakView(dir) === view) || 's';
}

// ── the one in hand ──
function getLandmarkFacingChoice(type) {
  return landmarkFacingChoice?.type === type ? landmarkFacingChoice.facing : null;
}

// The lot one in a single picture would take at a tile: { facing, footprintCols, footprintRows }. Its front to a road along it on one of
// the two sides the viewer sees, unless the player has turned it.
function getLandmarkFacingPlan(type, row, col) {
  const chosen = getLandmarkFacingChoice(type);
  if (chosen) return { facing: chosen, ...getTurnableLandmarkFootprint(type, chosen) };
  const plain = LANDMARK_FACING_LOTS[type].view || 'a';
  let facing = getLandmarkFacingForView(plain);
  if (Number.isInteger(row) && Number.isInteger(col)) {
    let best = 0;
    [plain, plain === 'a' ? 'b' : 'a'].map(getLandmarkFacingForView).forEach((dir) => {
      const lot = getTurnableLandmarkFootprint(type, dir);
      const share = getLandmarkFrontRoadShare(row, col, dir, lot);
      if (share < LANDMARK_LOT_ROAD_SHARE || share <= best || !canPlaceBuildingFootprint(row, col, lot.footprintCols, lot.footprintRows)) return;
      best = share;
      facing = dir;
    });
  }
  return { facing, ...getTurnableLandmarkFootprint(type, facing) };
}

function getTurnableLandmarkPlan(type, row, col) {
  if (type === 'shun_tak_centre') return getShunTakPlan(row, col);
  return isLandmarkFacingType(type) ? getLandmarkFacingPlan(type, row, col) : getLandmarkLotPlan(type, row, col);
}

// A quarter turn of the one in hand, from the way it would go at (row, col).
function turnLandmarkInHand(type, row, col) {
  if (!isTurnableLandmark(type)) return null;
  landmarkFacingChoice = { type, facing: LANDMARK_TURN[getTurnableLandmarkPlan(type, row, col).facing] };
  return landmarkFacingChoice.facing;
}

function getLandmarkFacingArrow(facing) {
  return LANDMARK_FACING_ARROWS[getShunTakView(facing)];
}

// The landmark the tool in hand puts up, or null.
function getTurnableToolType(tool = typeof selectedTool !== 'undefined' ? selectedTool : '') {
  const type = (typeof TOUCH_BUILDING_TYPES !== 'undefined' && TOUCH_BUILDING_TYPES[tool])
    || (typeof LANDMARK_TOOL_BUILDING_TYPES !== 'undefined' && LANDMARK_TOOL_BUILDING_TYPES[tool]) || null;
  return type && isTurnableLandmark(type) ? type : null;
}

// ── the pictures ──
const getLandmarkBaseKey = (key) => String(key || '').replace(/_[bcd]$/, '');

function getLandmarkViewKey(type, baseKey, facing) {
  const view = getShunTakView(facing);
  if (type === 'legislative_council') return `legislative_council_4x3_${view}`;
  if (type === 'football_stadium') return `football_stadium_10x13_${view}`;
  return view === 'a' ? getLandmarkBaseKey(baseKey) : `${getLandmarkBaseKey(baseKey)}_${view}`;
}

// Whether a standing building is one of these at its true lot (the small ones of old saves have one picture, and stay as they are).
function isFacingLandmarkRecord(record) {
  if (!record || !isLandmarkFacingType(record.type)) return false;
  const { across, deep } = LANDMARK_FACING_LOTS[record.type];
  const [cols, rows] = [Number(record.footprintCols), Number(record.footprintRows)];
  return (cols === across && rows === deep) || (cols === deep && rows === across);
}

// The way a standing one's front looks. One saved before they could be turned is given the way it was drawn.
function getLandmarkRecordFacing(record) {
  if (!SHUN_TAK_DIRS[record.facing]) {
    const plain = LANDMARK_FACING_LOTS[record.type].view || 'a';
    const fits = (dir) => {
      const lot = getTurnableLandmarkFootprint(record.type, dir);
      return lot.footprintCols === Number(record.footprintCols) && lot.footprintRows === Number(record.footprintRows);
    };
    record.facing = [plain, 'a', 'b', 'c', 'd'].map(getLandmarkFacingForView).find(fits) || getLandmarkFacingForView(plain);
  }
  return record.facing;
}

// Each frame: the pictures for the map's turn, when it turns or one comes, goes or is turned; and the button for the one in hand.
function updateLandmarkFacings(scene) {
  syncLandmarkTurnButton();
  if (!scene?.buildingSprites || typeof buildingData === 'undefined') return;
  const count = typeof getBuildingCount === 'function' ? LANDMARK_FACING_ART.map((type) => getBuildingCount(type)).join(',') : '';
  const stamp = `${mapRotation}|${count}`;
  if (stamp === landmarkFacingStamp && landmarkFacingCity === buildingData) return;
  landmarkFacingStamp = stamp;
  landmarkFacingCity = buildingData;
  refreshLandmarkFacingSprites(scene);
}

function refreshLandmarkFacingSprites(scene) {
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!isFacingLandmarkRecord(record) || LANDMARK_FACING_OWN_ART.includes(record.type)) return;
    const key = getLandmarkViewKey(record.type, record.spriteKey, getLandmarkRecordFacing(record));
    if (key === record.spriteKey) return;
    const sprite = scene.buildingSprites.get(id);
    if (sprite && !scene.textures.exists(key)) {
      // the old picture stays until the new one is in
      const { model } = getShunTakRecordArt(key);
      if (!model || typeof requestZoneModelTexture !== 'function') return;
      requestZoneModelTexture(scene, { key, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
        if (loaded && sprite.active) refreshLandmarkFacingSprites(scene);
      }, { persistent: true, sprite });
      return;
    }
    setShunTakPieceArt(scene, id, record, key);
  });
}

// ── one that stands ──
// The landmark on a tile: { type, id, record (its own, or its main piece's), facing, row, col, pieces: [ids] }, or null.
function findTurnableLandmark(scene, row, col, type = null) {
  const sprite = scene?.buildingSprites?.get(getTileId(row, col));
  const id = sprite ? getTileId(sprite.mapRow, sprite.mapCol) : null;
  const record = id ? buildingData[id] : null;
  if (!record || !isTurnableLandmark(record.type) || (type && record.type !== type)) return null;
  const lot = record.landmarkLot || record.shunTakLot;
  if (!lot) return isFacingLandmarkRecord(record) ? { type: record.type, id, record, facing: getLandmarkRecordFacing(record), row: sprite.mapRow, col: sprite.mapCol, pieces: [id] } : null;
  const pieces = Object.keys(buildingData).filter((key) => buildingData[key]?.type === record.type && (buildingData[key].landmarkLot || buildingData[key].shunTakLot) === lot);
  const main = buildingData[pieces.find((key) => !buildingData[key].landmarkWing) ?? id];
  const [lotRow, lotCol] = lot.split(':').map(Number);
  return { type: record.type, id, record: main, facing: record.landmarkFacing || record.shunTakFacing, row: lotRow, col: lotCol, pieces };
}

// The next way it can be turned where it stands - its own ground counts as free - or null.
function getLandmarkTurn(found) {
  const own = new Set(found.pieces.flatMap((id) => {
    const [row, col] = id.split(':').map(Number);
    return getFootprintTiles(row, col, buildingData[id].footprintCols, buildingData[id].footprintRows).map(([r, c]) => getTileId(r, c));
  }));
  let facing = LANDMARK_TURN[found.facing];
  for (let k = 0; k < 3; k += 1, facing = LANDMARK_TURN[facing]) {
    const lot = getTurnableLandmarkFootprint(found.type, facing);
    if (getFootprintTiles(found.row, found.col, lot.footprintCols, lot.footprintRows)
      .every(([r, c]) => own.has(getTileId(r, c)) || canPlaceBuildingFootprint(r, c, 1, 1))) return { facing, ...lot };
  }
  return null;
}

// Turned where it stands, free of charge; everything else about it stays.
function turnStandingLandmark(scene, found) {
  const turn = getLandmarkTurn(found);
  if (!turn) return false;
  const { type, record, row, col, pieces } = found;
  const square = turn.footprintCols === Number(record.footprintCols) && turn.footprintRows === Number(record.footprintRows);
  if (isLandmarkFacingType(type) && square) {
    record.facing = turn.facing;
  } else {
    const before = pieces.map((id) => ({ ...buildingData[id] }));
    const part = (r) => r.landmarkPart || r.shunTakPart || 1;
    removeBuilding(scene, ...pieces[0].split(':').map(Number), { refreshInfrastructure: false });      // (the other pieces go with it)
    if (type === 'shun_tak_centre') placeShunTakPieces(scene, type, getShunTakPieces(row, col, turn.facing), { lot: getTileId(row, col), facing: turn.facing });
    else if (!isLandmarkFacingType(type)) placeLandmarkLot(scene, type, row, col, turn.facing);
    else {
      const key = getLandmarkViewKey(type, record.spriteKey, turn.facing);
      const { model, opts } = getShunTakRecordArt(key);
      const fit = { ...opts, footprintCols: turn.footprintCols, footprintRows: turn.footprintRows };
      placeSpriteBuilding(scene, row, col, key, fit);
      buildingData[getTileId(row, col)] = {
        ...before[0], facing: turn.facing, spriteKey: key, assetId: model.path,
        footprintCols: fit.footprintCols, footprintRows: fit.footprintRows,
        originX: fit.originX, originY: fit.originY, scale: fit.scale, scaleX: fit.scaleX, scaleY: fit.scaleY,
        offsetX: fit.offsetX, offsetY: fit.offsetY, anchorMode: fit.anchorMode,
      };
    }
    // (its age, and what the player has called it)
    Object.values(buildingData).filter((r) => r?.type === type && (r.landmarkLot || r.shunTakLot) === getTileId(row, col)).forEach((r) => {
      const old = before.find((b) => part(b) === part(r)) || {};
      Object.entries(old).forEach(([name, value]) => { if (!(name in r) || name === 'age' || name === 'level' || name === 'population') r[name] = value; });
    });
    if (typeof invalidateBuildingCountCache === 'function') invalidateBuildingCountCache();
  }
  landmarkFacingStamp = footballStadiumStamp = legislativeCouncilStamp = '';
  if (typeof markServiceCoverageDirty === 'function' && typeof SERVICE_BUILDING_TYPES !== 'undefined' && SERVICE_BUILDING_TYPES.has(type)) markServiceCoverageDirty();
  if (typeof markPowerGridDirty === 'function') markPowerGridDirty();
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  if (typeof refreshInfrastructureEffects === 'function') refreshInfrastructureEffects(scene);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

function turnStandingLandmarkOrSayWhy(scene, found) {
  const turned = turnStandingLandmark(scene, found);
  if (!turned) showToast(t('landmark.noRoomToTurn'), 'warning');
  return turned;
}

// From the building's window (inspect-panel.js).
function turnInspectedLandmark() {
  if (!activeScene || !lastInspectTile) return false;
  const found = findTurnableLandmark(activeScene, lastInspectTile.row, lastInspectTile.col);
  if (!found || !turnStandingLandmarkOrSayWhy(activeScene, found)) return false;
  showInspectPanel(activeScene, found.row, found.col);
  return true;
}

// A press of the landmark's own tool (tools.js handleNewTool): on one that stands it turns it, once a press - not the one that has just
// put it up, nor again as the pointer is dragged over it.
function turnPressedLandmark(scene, row, col) {
  const type = getTurnableToolType();
  if (!type) return false;
  const press = scene?.input?.activePointer?.downTime ?? null;
  const again = press !== null && press === landmarkFacingPress;
  landmarkFacingPress = press;
  const found = findTurnableLandmark(scene, row, col, type);
  if (!found) return false;
  if (!again) turnStandingLandmarkOrSayWhy(scene, found);
  return true;
}

// The same for a phone's draft (tool-actions.js): what confirming it would do to the one that stands there, or null.
function getStandingLandmarkTurnPlan(scene, row, col, type) {
  const turns = findTurnableLandmark(scene, row, col, type);
  if (!turns) return null;
  const turn = getLandmarkTurn(turns);
  const lot = turn || { facing: turns.facing, ...getTurnableLandmarkFootprint(type, turns.facing) };
  return {
    ok: !!turn, reason: turn ? '' : t('landmark.noRoomToTurn'), cost: 0, footprintCols: lot.footprintCols, footprintRows: lot.footprintRows,
    site: { row: turns.row, col: turns.col }, front: { row: turns.row, col: turns.col, ...lot }, turns,
  };
}

// ── the guide, the key and the button ──
// The lot under the pointer, and an arrow out of the side its front is on.
function drawLandmarkFacingGuide(scene, type, { row, col }) {
  const standing = getStandingLandmarkTurnPlan(scene, row, col, type);
  const front = standing ? standing.front : { row, col, ...getTurnableLandmarkPlan(type, row, col) };
  const ok = standing ? standing.ok : canPlaceBuildingFootprint(row, col, front.footprintCols, front.footprintRows);
  landmarkFacingAt = { row, col };
  drawFootprintGuide(scene, front.row, front.col, front.footprintCols, front.footprintRows, ok);
  drawLandmarkFrontArrow(scene, scene.buildingGuideGraphic, front, ok ? 0x45e6c3 : 0xff4d4d);
}

function drawLandmarkFrontArrow(scene, g, { row, col, facing, footprintCols: cols, footprintRows: rows }, color) {
  if (!g || !isInsideMap(row, col)) return;
  const { center } = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY);
  const [o, c, r] = [isoToScreen(0, 0), isoToScreen(1, 0), isoToScreen(0, 1)];
  const at = (dr, dc) => ({ x: center.x + (r.x - o.x) * dr + (c.x - o.x) * dc, y: center.y + (r.y - o.y) * dr + (c.y - o.y) * dc });
  const [fr, fc] = SHUN_TAK_DIRS[facing];
  // from the middle of the front edge: out (along the way it looks) and across
  const point = (out, across) => at((rows - 1) / 2 + fr * (rows / 2 + out) + fc * across, (cols - 1) / 2 + fc * (cols / 2 + out) + fr * across);
  const size = Math.max(0.8, Math.min(1.6, Math.min(cols, rows) / 4));
  // with a shaft: lying on the ground a mere triangle is so flat that it seems to point along the edge
  const arrow = [[0.3, -0.16], [0.9, -0.16], [0.9, -0.42], [1.75, 0], [0.9, 0.42], [0.9, 0.16], [0.3, 0.16]]
    .map(([out, across]) => point(0.3 + (out - 0.3) * size, across * size));
  g.fillStyle(color, 0.95).lineStyle(1.5, 0x12332c, 0.9).beginPath();
  arrow.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath().fillPath().strokePath();
}

// R, or the button: the one in hand, or the one that stands under the pointer.
function turnLandmarkInHandAtPointer(scene, tile = null) {
  const type = getTurnableToolType();
  if (!type || !scene || document.documentElement.dataset.uiProfile === 'touch') return false;
  const at = tile || pointerToTile(scene, scene.input.activePointer) || landmarkFacingAt;
  const standing = at ? findTurnableLandmark(scene, at.row, at.col, type) : null;
  if (standing) turnStandingLandmarkOrSayWhy(scene, standing);
  else turnLandmarkInHand(type, at?.row, at?.col);
  updateBuildingPlacementGuide(scene, scene.input.activePointer);
  syncLandmarkTurnButton();
  return true;
}

// The button over the map while such a landmark is in hand (a phone has its own among the draft's: mobile-ui.js). What the player has
// turned one to is forgotten with the tool.
function syncLandmarkTurnButton() {
  if (typeof document === 'undefined') return;
  const type = getTurnableToolType();
  if (landmarkFacingChoice && landmarkFacingChoice.type !== type) landmarkFacingChoice = null;
  const button = document.getElementById('landmark-turn');
  if (!button) return;
  if (button.hidden !== !type) button.hidden = !type;
  if (!type) return;
  const { facing } = getTurnableLandmarkPlan(type, landmarkFacingAt?.row, landmarkFacingAt?.col);
  const label = `↻ ${t('landmark.turn')} ${getLandmarkFacingArrow(facing)}`;
  if (button.firstElementChild.textContent !== label) button.firstElementChild.textContent = label;
}

if (typeof module !== 'undefined') module.exports = { LANDMARK_FACING_LOTS, LANDMARK_TURN };
