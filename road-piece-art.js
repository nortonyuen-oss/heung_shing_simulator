// The road's pictures at work (road-pieces.js has the list, scripts/build-road-tiles.js draws them, road-line-variants.js
// says which a tile wears): their texture keys, and a tile's picture changed for another.
//
// A city uses some sixty of the two hundred and more, so the plain pieces come with the game and the rest when a tile
// first wants one; until it is in, the tile wears its plain picture. What a tile is, its sprite says at once
// (__roadVariant): railings, kerbside things and the median's planters ask that, not the picture.

const ROAD_LINE_TEXTURE_SUFFIX = '__lines';

// The texture key of one (shape, variant): null for the plain picture, or a set of tiles that has no such picture.
function getRoadLineTextureKey(logicalKey, variantId, tileSetId) {
  if (!variantId || !getRoadTileSet(tileSetId)?.pieces || !hasRoadPieceVariant(logicalKey, variantId)) return null;
  return `${getRoadTileTextureKey(logicalKey, tileSetId)}${ROAD_LINE_TEXTURE_SUFFIX}_${variantId}`;
}

// The pictures loaded with the game: every plain piece, and the two ramps' parts that lie over a bridge's deck.
function getRoadPiecePreloads(tileSetId) {
  const list = Object.keys(ROAD_TILE_LOGICAL_FILES).map((key) => ({ key: getRoadTileTextureKey(key, tileSetId), path: getRoadTileAssetPath(key, tileSetId) }));
  if (getRoadTileSet(tileSetId).pieces) {
    Object.entries(getRoadPieceVariants()).forEach(([key, variants]) => {
      if (variants.includes('top')) list.push({ key: getRoadLineTextureKey(key, 'top', tileSetId), path: getRoadPiecePath(key, 'top') });
    });
  }
  return list;
}

// Ask for a picture, and have `sprite` (wearing its plain one) put it on when it comes.
function requestRoadPiece(scene, sprite, textureKey, path) {
  const queue = (scene.__roadPieces ??= { waiting: new Map(), failed: new Set(), asked: [], scheduled: false });
  if (queue.failed.has(textureKey) || !scene.load) return;
  let waiting = queue.waiting.get(textureKey);
  if (!waiting) {
    queue.waiting.set(textureKey, waiting = new Set());
    queue.asked.push([textureKey, path]);
    if (!queue.scheduled) {
      queue.scheduled = true;
      Promise.resolve().then(() => loadRoadPieces(scene, queue));
    }
  }
  waiting.add(sprite);
}

function loadRoadPieces(scene, queue) {
  queue.scheduled = false;
  const batch = queue.asked.splice(0);
  const open = new Set(batch.map(([key]) => key));
  const settle = (key) => {
    if (!open.delete(key)) return;
    const waiting = queue.waiting.get(key);
    queue.waiting.delete(key);
    if (!open.size) scene.load.off('loaderror', onError);
    if (!scene.textures.exists(key)) { queue.failed.add(key); return; }   // (not asked for again)
    waiting.forEach((sprite) => {
      // (gone since, or wanting another)
      if (!sprite.scene || sprite.__roadWantedKey !== key) return;
      wearRoadPiece(scene, sprite, key);
    });
  };
  const onError = (file) => settle(file?.key);
  scene.load.on('loaderror', onError);
  batch.forEach(([key, path]) => {
    scene.load.once(`filecomplete-image-${key}`, () => settle(key));
    scene.load.image(key, typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(path) : path);
  });
  scene.load.once('complete', () => batch.forEach(([key]) => settle(key)));
  scene.load.start();
}

function wearRoadPiece(scene, sprite, key) {
  sprite.setTexture(key);
  if (typeof applyTileTextureDisplayScale === 'function') applyTileTextureDisplayScale(sprite);
  if (typeof markGroundChunkTile === 'function') markGroundChunkTile(scene, sprite);
}

// Give a road tile's sprite the picture of a (shape, variant) - its plain one, `baseTextureKey`, where there is none.
function applyRoadLineTexture(scene, sprite, logicalKey, variantId, tileSetId, baseTextureKey) {
  const key = getRoadLineTextureKey(logicalKey, variantId, tileSetId);
  sprite.__roadVariant = key ? variantId : null;
  sprite.__roadWantedKey = key;
  const ready = !!key && scene.textures.exists(key);
  if (key && !ready) requestRoadPiece(scene, sprite, key, getRoadPiecePath(logicalKey, variantId));
  const now = ready ? key : baseTextureKey;
  if (now && sprite.texture?.key !== now) sprite.setTexture(now);
  return ready;
}

// Which variant the tile there is (null: a plain one, no road, or not drawn yet).
function getRoadTileVariant(scene, row, col) {
  return (typeof getTileSprite === 'function' && getTileSprite(scene, row, col)?.__roadVariant) || null;
}

// A place where people cross between junctions: a zebra, or the lights on a wide road.
function isRoadCrossingVariant(variantId) {
  return /^(zebraCrossing|dualCross_)/.test(variantId || '');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ROAD_LINE_TEXTURE_SUFFIX, getRoadLineTextureKey, getRoadPiecePreloads, applyRoadLineTexture, getRoadTileVariant, isRoadCrossingVariant };
}
