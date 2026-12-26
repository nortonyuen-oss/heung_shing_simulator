// Buildings with art drawn per map rotation (SPECIAL_BUILDING_ROTATION_MODELS, constants.js): on a map
// turn, a load or a placement each standing one is drawn with the picture of the current view, or its
// plain art in a view that has none. Same shape as refreshTyphoonShelterBuildingSprites.
function refreshBuildingRotationArtSprites(scene) {
  if (typeof buildingData === 'undefined' || typeof SPECIAL_BUILDING_ROTATION_MODELS === 'undefined') return;
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  Object.entries(buildingData).forEach(([id, record]) => {
    const type = record?.type;
    if (!SPECIAL_BUILDING_ROTATION_MODELS[type] || !Object.keys(SPECIAL_BUILDING_ROTATION_MODELS[type]).length) return;
    const plain = SPECIAL_BUILDING_MODELS[type];
    const model = getSpecialBuildingRotationModel(type, rotation + (Number(record.artTurn) || 0)) ?? plain;
    if (!model || model.spriteKey === record.spriteKey) return;
    const textureKey = getFixedBuildingTextureKey(model);
    const sprite = scene?.buildingSprites?.get(id);
    if (sprite && !scene.textures.exists(textureKey)) {
      // the browser fetches building art on demand: turn this one once its art is in (Norton 2026-12-20:
      // 航廈角度冇跟地圖變 - the terminal kept its old view while its planes parked at the new view's gates)
      if (sprite.__rotationArtWanted !== textureKey && typeof requestZoneModelTexture === 'function'
        && typeof getFixedBuildingModelLoadPath === 'function') {
        sprite.__rotationArtWanted = textureKey;
        requestZoneModelTexture(scene, { key: textureKey, path: getFixedBuildingModelLoadPath(model) }, (loaded) => {
          if (sprite.__rotationArtWanted === textureKey) sprite.__rotationArtWanted = null;
          if (loaded && sprite.active) refreshBuildingRotationArtSprites(scene);
        }, { persistent: true, sprite });
      }
      return;
    }
    if (sprite) sprite.__rotationArtWanted = null;
    const opts = specialBuildingModelMetadata[model.spriteKey] ?? specialBuildingModelMetadata[plain.spriteKey];
    record.spriteKey = model.spriteKey;
    record.assetId = model.path;
    if (!sprite) return;
    sprite.setTexture(textureKey);
    sprite.__dayTextureKey = null;
    sprite.skipNightTint = false;
    if (typeof markBuildingNightArtDirty === 'function') markBuildingNightArtDirty(scene);
    if (opts) {
      sprite.setOrigin(opts.originX ?? 0.5, opts.originY ?? 1);
      if (opts.scaleX || opts.scaleY) sprite.setScale(opts.scaleX ?? opts.scale ?? 1, opts.scaleY ?? opts.scale ?? 1);
      else if (opts.scale) sprite.setScale(opts.scale);
      sprite.spriteOffsetX = opts.offsetX ?? 0;
      sprite.spriteOffsetY = opts.offsetY ?? 0;
    }
    positionBuilding(scene, sprite);
  });
}

if (typeof module !== 'undefined') module.exports = { refreshBuildingRotationArtSprites };
