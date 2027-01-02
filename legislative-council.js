// 立法局大樓 (Norton 2027-01-02): the old Supreme Court at true size, a lot of four tiles by three in one picture.
//
// The art (building-models-draft/legco) is one 3D model in two views, for the lot's long side running up-right on
// screen (b, the pediment facing down-right, as a new one is put up) or up-left (a, the pediment facing down-left).
// The 2x2 ones of older saves keep their lot and picture.

const LEGISLATIVE_COUNCIL_LOT = Object.freeze({ short: 3, long: 4 });
let legislativeCouncilStamp = '';
let legislativeCouncilCity = null;

function isNewLegislativeCouncil(record) {
  return record?.type === 'legislative_council' && Number(record.footprintCols) !== Number(record.footprintRows);
}

// The lot a new one takes at this turn of the map: as in view b.
function getLegislativeCouncilFootprint() {
  const { short, long } = LEGISLATIVE_COUNCIL_LOT;
  return isFootballStadiumColsUpRight() ? { footprintCols: long, footprintRows: short } : { footprintCols: short, footprintRows: long };
}

function getLegislativeCouncilArtKey(record) {
  const upRight = isFootballStadiumColsUpRight() === (Number(record.footprintCols) > Number(record.footprintRows));
  return `legislative_council_4x3_${upRight ? 'b' : 'a'}`;
}

// Each frame: its picture, when the map turns.
function updateLegislativeCouncil(scene) {
  if (!scene?.buildingSprites || typeof buildingData === 'undefined') return;
  const count = typeof getBuildingCount === 'function' ? getBuildingCount('legislative_council') : 0;
  const stamp = count ? `${mapRotation}|${count}` : '';
  if (stamp === legislativeCouncilStamp && legislativeCouncilCity === buildingData) return;
  legislativeCouncilStamp = stamp;
  legislativeCouncilCity = buildingData;
  if (count) refreshLegislativeCouncilSprites(scene);
}

function refreshLegislativeCouncilSprites(scene) {
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!isNewLegislativeCouncil(record)) return;
    const key = getLegislativeCouncilArtKey(record);
    if (key === record.spriteKey) return;
    const sprite = scene.buildingSprites.get(id);
    if (sprite && !scene.textures.exists(key)) {
      // the old picture stays until the new one is in
      const { model } = getShunTakRecordArt(key);
      if (!model || typeof requestZoneModelTexture !== 'function') return;
      requestZoneModelTexture(scene, { key, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
        if (loaded && sprite.active) refreshLegislativeCouncilSprites(scene);
      }, { persistent: true, sprite });
      return;
    }
    setShunTakPieceArt(scene, id, record, key);      // (shun-tak.js: one building's picture changed for another)
  });
}

if (typeof module !== 'undefined') module.exports = { LEGISLATIVE_COUNCIL_LOT };
