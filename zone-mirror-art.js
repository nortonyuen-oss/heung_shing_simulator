// 鏡像大廈: zone art that is not square on its lot - the 3x4 Grade A offices on their 4x4 lots
// (model-catalog.js mirroredFiles) - is drawn mirrored in the odd map turns, when the building's long
// side runs along the other screen diagonal. The mirror is a file of its own beside the art
// (<name>_m.png, written by scripts/source-art/gradeAOffices/fit.py), never setFlipX: the release
// trim and the night bake work per texture, as for the typhoon shelter's mirrored parts. It is
// fetched the first time a standing building needs it, and the art stays put until it arrives.
//
// Only the sprite changes: the record keeps its model's key and file, so a save, the growth sim and
// the night art all still name the model; the night art of the mirror is the model's own night art
// mirrored (<name>_m__night*, scripts/bake-night-textures.js).

function isZoneMirrorView(rotation = typeof mapRotation === 'number' ? mapRotation : 0) {
  return ((Math.round(rotation) % 2) + 2) % 2 === 1;
}

// The zone models that have a mirror, by key - rebuilt only when the model lists are rediscovered.
let zoneMirrorModelCache = { lists: null, models: new Map() };
function getMirroredZoneModels() {
  if (typeof getAllZoneModels !== 'function') return zoneMirrorModelCache.models;
  const lists = [
    typeof houseModelSets !== 'undefined' ? houseModelSets : null,
    typeof commercialBuildingModels !== 'undefined' ? commercialBuildingModels : null,
    typeof industrialBuildingModels !== 'undefined' ? industrialBuildingModels : null,
  ];
  const cached = zoneMirrorModelCache.lists;
  if (cached && cached.every((list, i) => list === lists[i])) return zoneMirrorModelCache.models;
  const models = new Map(getAllZoneModels().filter((model) => model?.mirror?.key).map((model) => [model.key, model]));
  zoneMirrorModelCache = { lists, models };
  return models;
}

// Shows `sprite` with the art of the current view: its model's mirror in an odd turn, its own art
// otherwise. True when the texture changed now; a mirror still loading swaps in when it lands.
function syncZoneMirrorArt(scene, sprite, models = getMirroredZoneModels()) {
  if (!scene?.textures || !sprite?.active) return false;
  const model = models.get(sprite.logicalSpriteKey);
  if (!model) {
    // redeveloped into a model with no mirror: swapZoneBuildingModel already drew its own art
    if (sprite.__zoneMirrored) sprite.__zoneMirrored = false;
    return false;
  }
  // the browser's stand-in while the model's own art downloads: synced again when it arrives
  if (sprite.__artPending) return false;
  const mirrored = isZoneMirrorView();
  const key = mirrored ? model.mirror.key : model.key;
  if (sprite.renderTextureKey === key && !!sprite.__zoneMirrored === mirrored) {
    sprite.__wantedMirrorKey = null;
    return false;
  }
  if (!scene.textures.exists(key)) {
    if (sprite.__wantedMirrorKey === key) return false;
    sprite.__wantedMirrorKey = key;
    const request = mirrored ? { ...model, key, path: model.mirror.path, logicalPath: model.mirror.logicalPath } : model;
    requestZoneModelTexture(scene, request, (loaded) => {
      if (!loaded || !sprite.active || sprite.__wantedMirrorKey !== key) return;
      sprite.__wantedMirrorKey = null;
      syncZoneMirrorArt(scene, sprite);
    }, { persistent: true, sprite });
    return false;
  }
  sprite.__wantedMirrorKey = null;
  sprite.setTexture(key);
  sprite.renderTextureKey = key;
  sprite.__zoneMirrored = mirrored;
  // the night art belongs to the picture just replaced (day-night-lighting.js)
  sprite.__dayTextureKey = null;
  sprite.skipNightTint = false;
  // the mirror stands on the same lot: the model's fit, its anchor mirrored
  const options = applyBuildingGroundFit(scene, model.key, normalizeSpriteBuildingOptions(model.key, {
    footprintCols: sprite.footprintCols,
    footprintRows: sprite.footprintRows,
  }));
  sprite.setOrigin(getZoneMirrorOriginX(options.originX ?? 0.5, mirrored), options.originY ?? 1);
  sprite.spriteOffsetX = (mirrored ? -1 : 1) * (options.offsetX ?? 0);
  if (typeof positionBuilding === 'function') positionBuilding(scene, sprite);
  if (typeof markBuildingNightArtDirty === 'function') markBuildingNightArtDirty(scene);
  return true;
}

function getZoneMirrorOriginX(originX, mirrored) {
  return mirrored ? 1 - originX : originX;
}

// On a map turn: every standing building with a mirror, drawn for the new view.
function refreshZoneMirrorArtSprites(scene) {
  const models = getMirroredZoneModels();
  if (!models.size || !scene?.buildingSprites) return 0;
  let changed = 0;
  new Set(scene.buildingSprites.values()).forEach((sprite) => {
    if (models.has(sprite?.logicalSpriteKey) && syncZoneMirrorArt(scene, sprite, models)) changed += 1;
  });
  return changed;
}

if (typeof module !== 'undefined') {
  module.exports = {
    isZoneMirrorView,
    getMirroredZoneModels,
    syncZoneMirrorArt,
    getZoneMirrorOriginX,
    refreshZoneMirrorArtSprites,
  };
}
