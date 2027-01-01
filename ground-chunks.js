// 遠景地面: the ground drawn as a few large pictures when the map is seen from far off.
//
// At the farthest view a screen holds some 14,000 tiles of ground - six of every seven things drawn - each a few
// pixels across, and every step of the camera works out which of them are in it. So from that far the main camera is
// given the ground in squares of the map's plane (GROUND_CHUNK.world px a side), each drawn once from the tiles' own
// sprites and kept. Two pictures a square where it has both: the sea's tiles below, marked for sea-water.js so that
// the waves still move, and the rest above with the sea's tiles cut out of it.
//
// Nothing has to tell them of a change: a square remembers what each of its tiles looked like, and one square a frame
// is compared with the tiles as they are (a tile just refreshed is looked at on the next frame, markGroundChunkTile).
// Close up the tiles are drawn as ever, and the pictures are let go a while after.

const GROUND_CHUNK = Object.freeze({
  enterZoom: 0.34, leaveZoom: 0.36,
  world: 1600,           // map px a side
  size: 512,             // picture px a side (power of two; twice that on a canvas of two px a px)
  keep: 12,              // squares kept beyond those in view
  releaseMs: 20000,      // let go after this long close up
  seaDepth: -20, landDepth: -10,   // within the terrain band: under every tile, over the map's earth edge
});

function getGroundChunkState(scene) {
  if (!scene.groundChunks) scene.groundChunks = { on: false, map: new Map(), dirty: new Set(), next: 0, leftAt: 0, scratch: null, serial: 0 };
  return scene.groundChunks;
}

function canDrawGroundChunks(scene) {
  return !!scene?.sys?.game?.renderer?.gl && !(typeof isWorldGameActive === 'function' && isWorldGameActive())
    && !globalThis.heungShingNoGroundChunks;
}

// Whether the main camera's ground is the large pictures at this zoom (with a little held back, so a view at the edge
// of the two does not go to and fro).
function isGroundFarView(scene, zoom = scene?.cameras?.main?.zoom) {
  if (!canDrawGroundChunks(scene)) return false;
  return Number(zoom) < (scene.groundChunks?.on ? GROUND_CHUNK.leaveZoom : GROUND_CHUNK.enterZoom);
}

function getGroundChunkPictureSize() {
  return GROUND_CHUNK.size * (typeof getCanvasPixelRatio === 'function' && getCanvasPixelRatio() > 1.25 ? 2 : 1);
}

// What of a tile shows in its picture (the sea's shimmer, a picture swapped every few frames, does not count).
function groundTileLook(tile) {
  const sea = tile.tintFill >= 3 || tile.texture?.key?.startsWith('water_full_flow_');
  return sea ? tile.__terrainTextureKey : tile.frame;
}

function collectGroundChunkTiles(scene, x0, y0) {
  const size = GROUND_CHUNK.world;
  const pad = { x: TILE_WIDTH, y: TILE_IMAGE_HEIGHT + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS + TILE_HEIGHT };
  const range = getTerrainViewportLogicalRange(scene, { minX: x0 - pad.x, maxX: x0 + size + pad.x, minY: y0 - pad.y, maxY: y0 + size + pad.y });
  const tiles = [];
  for (let row = range.minRow; row <= range.maxRow; row++) {
    for (let col = range.minCol; col <= range.maxCol; col++) {
      // (its column of ground first: making and measuring every tile of the range's square is twice the work)
      const tile = ensureTileSprite(scene, row, col);
      if (!tile) continue;
      const w = tile.displayWidth / 2, h = tile.displayHeight;
      if (tile.x + w < x0 || tile.x - w > x0 + size || tile.y < y0 || tile.y - h > y0 + size) continue;
      tiles.push(tile);
    }
  }
  return tiles.sort((a, b) => a.depth - b.depth);
}

function isGroundSeaTile(tile) {
  return /^(water|beach)_/.test(tile.__terrainTextureKey || tile.texture?.key || '');
}

// Draws into the one scratch target, then copies to a plain picture (a target of its own would hold its depth buffer too).
function paintGroundPicture(scene, state, key, x0, y0, paint) {
  const renderer = scene.sys.game.renderer, gl = renderer.gl;
  const size = getGroundChunkPictureSize();
  if (state.scratch && state.scratch.width !== size) { state.scratch.destroy(); state.scratch = null; }
  if (!state.scratch) {
    state.scratch = scene.make.renderTexture({ width: size, height: size, add: false }, false);
    state.scratch.texture.setIsSpriteTexture(false);   // (the picture copied from it is an ordinary one, top row first)
  }
  const target = state.scratch.texture;
  const camera = target.camera;
  camera.setOrigin(0, 0).setZoom(size / GROUND_CHUNK.world).setScroll(x0, y0);
  target.dirty = true;
  target.clear();
  target.beginDraw();
  paint((tile, erase) => {
    // (without the map's edge mask they all share: set and cleared for each, it would be thousands of draws)
    const { tintFill, blendMode, cameraFilter, alpha, mask } = tile;
    if (mask) tile.mask = null;
    if (tintFill >= 3) tile.tintFill = false;
    if (erase) tile.blendMode = Phaser.BlendModes.ERASE;
    if (alpha !== 1) tile.alpha = 1;
    target.batchGameObject(tile);
    tile.tintFill = tintFill;
    if (erase) tile.blendMode = blendMode;
    if (alpha !== 1) tile.alpha = alpha;
    if (mask) tile.mask = mask;
    tile.cameraFilter = cameraFilter;
  });
  renderer.setBlendMode(Phaser.BlendModes.NORMAL);   // (a cut last of all would cut the whole picture as it is put down)
  target.endDraw();
  let texture = scene.textures.exists(key) ? scene.textures.get(key) : null;
  if (!texture) {
    texture = scene.textures.addGLTexture(key, renderer.createTextureFromSource(null, size, size, 0, true), size, size);
    texture.source[0].hsHeldBytes = size * size * 4 * (renderer.mipmapFilter ? 4 / 3 : 1);
  }
  const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
  renderer.setFramebuffer(target.renderTarget.framebuffer);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture.source[0].glTexture);
  gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, size, size);
  if (renderer.mipmapFilter) gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(unit);
  renderer.setFramebuffer(null);
  renderer.pipelines.rebind();
  return texture;
}

// Where sea and land meet: the sea's tiles that lie over the earth side of land behind them, to be cut out of the land's
// picture, and the land that stands before those and is drawn over them again. (Each in one go: drawn in their true order,
// back to front, every change from drawing to cutting is an upload of its own to the graphics card - thousands a square.)
function findGroundCoast(tiles) {
  const land = new Map();   // the land by column of half tiles
  const column = (tile) => Math.round(tile.x / (TILE_WIDTH / 2));
  tiles.forEach((tile) => {
    if (isGroundSeaTile(tile)) return;
    const key = column(tile);
    if (!land.has(key)) land.set(key, []);
    land.get(key).push(tile);
  });
  const cut = [], over = new Set();
  tiles.forEach((tile) => {
    if (!isGroundSeaTile(tile)) return;
    const top = tile.y - tile.displayHeight, at = column(tile);
    const front = [];
    let behind = false;
    for (let key = at - 1; key <= at + 1; key++) {
      for (const other of land.get(key) || []) {
        if (other.depth < tile.depth) behind ||= other.y > top;
        else if (other.y - other.displayHeight < tile.y) front.push(other);
      }
    }
    if (!behind) return;
    cut.push(tile);
    front.forEach((other) => over.add(other));
  });
  return { cut, over: [...over].sort((a, b) => a.depth - b.depth) };
}

function paintGroundChunk(scene, state, chunk) {
  const { x0, y0 } = chunk;
  const tiles = collectGroundChunkTiles(scene, x0, y0);
  const sea = tiles.filter(isGroundSeaTile);
  chunk.size = getGroundChunkPictureSize();
  chunk.tiles = tiles;
  chunk.looks = tiles.map((tile) => [groundTileLook(tile), tile.tintTopLeft, tile.x, tile.y]);
  const layer = (name, wanted, depth, paint) => {
    const key = `ground_far_${name}_${chunk.slot}`;
    if (!wanted) { chunk[name]?.setVisible(false); return; }
    const texture = paintGroundPicture(scene, state, key, x0, y0, paint);
    if (!chunk[name]) {
      chunk[name] = scene.add.image(x0, y0, key).setOrigin(0, 0).setDepth(getWorldDepth('terrain', depth));
      chunk[name].vehicleTrackerTerrain = true;   // (not for a tracker's camera, which has the tiles)
      chunk[name].cameraFilter = ~scene.cameras.main.id;
    }
    chunk[name].setTexture(key).setDisplaySize(GROUND_CHUNK.world, GROUND_CHUNK.world).setVisible(true);
    return texture;
  };
  layer('sea', sea.length > 0, GROUND_CHUNK.seaDepth, (draw) => {
    // (the open sea's again and again: between two tiles' soft edges the earth side of the one behind would show)
    sea.forEach((tile) => { draw(tile); if ((tile.__terrainTextureKey || '') === 'water_full') { draw(tile); draw(tile); } });
  });
  const coast = sea.length < tiles.length && sea.length ? findGroundCoast(tiles) : null;
  layer('land', sea.length < tiles.length, GROUND_CHUNK.landDepth, (draw) => {
    tiles.forEach((tile) => { if (!isGroundSeaTile(tile)) draw(tile); });
    coast?.cut.forEach((tile) => draw(tile, true));
    coast?.over.forEach((tile) => draw(tile));
  });
  chunk.painted = true;
}

function isGroundChunkStale(chunk) {
  if (chunk.size !== getGroundChunkPictureSize()) return true;
  const { tiles, looks } = chunk;
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i], look = looks[i];
    if (!tile.scene || tile.x !== look[2] || tile.y !== look[3] || tile.tintTopLeft !== look[1] || groundTileLook(tile) !== look[0]) return true;
  }
  return false;
}

function dropGroundChunk(scene, state, id) {
  const chunk = state.map.get(id);
  state.map.delete(id);
  ['sea', 'land'].forEach((name) => {
    chunk[name]?.destroy();
    const key = `ground_far_${name}_${chunk.slot}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
  });
}

function dropGroundChunks(scene) {
  const state = scene?.groundChunks;
  if (!state) return;
  [...state.map.keys()].forEach((id) => dropGroundChunk(scene, state, id));
  state.scratch?.destroy();
  state.scratch = null;
  state.dirty.clear();
}

function groundChunkId(scene, x, y) {
  return `${Math.floor((x - scene.offsetX) / GROUND_CHUNK.world)}:${Math.floor((y - scene.offsetY) / GROUND_CHUNK.world)}`;
}

// A tile's sprite has just been given another look (main.js refreshTileSprite).
function markGroundChunkTile(scene, tile) {
  const state = scene?.groundChunks;
  if (!state?.map.size || !tile) return;
  const w = TILE_WIDTH / 2, h = TILE_IMAGE_HEIGHT + MAX_TERRAIN_HEIGHT * HEIGHT_STEP_PIXELS;
  for (const [x, y] of [[tile.x - w, tile.y], [tile.x + w, tile.y], [tile.x - w, tile.y - h], [tile.x + w, tile.y - h]]) state.dirty.add(groundChunkId(scene, x, y));
}

// From the culling pass: the far ground for this view, or none of it. True when it stands in for the tiles.
function syncGroundChunks(scene, view) {
  const on = isGroundFarView(scene);
  const state = on ? getGroundChunkState(scene) : scene.groundChunks;
  if (!state) return false;
  if (!on) {
    if (state.on) {
      state.on = false;
      state.leftAt = performance.now();
      state.map.forEach((chunk) => { chunk.sea?.setVisible(false); chunk.land?.setVisible(false); });
    }
    return false;
  }
  state.on = true;
  const size = GROUND_CHUNK.world;
  const left = Math.floor((view.x - scene.offsetX) / size), right = Math.floor((view.x + view.width - scene.offsetX) / size);
  const top = Math.floor((view.y - scene.offsetY) / size), bottom = Math.floor((view.y + view.height - scene.offsetY) / size);
  const drawn = typeof isSeaWaterDrawn === 'function' && isSeaWaterDrawn();
  const inView = new Set();
  for (let cy = top; cy <= bottom; cy++) {
    for (let cx = left; cx <= right; cx++) {
      const id = `${cx}:${cy}`;
      let chunk = state.map.get(id);
      const x0 = cx * size + scene.offsetX, y0 = cy * size + scene.offsetY;
      if (chunk && (chunk.x0 !== x0 || chunk.y0 !== y0)) { dropGroundChunk(scene, state, id); chunk = null; }
      if (!chunk) {
        chunk = { x0, y0, slot: state.serial++, tiles: [], looks: [] };
        state.map.set(id, chunk);
        paintGroundChunk(scene, state, chunk);
      } else {
        // (most lately seen last: the first are let go first)
        state.map.delete(id);
        state.map.set(id, chunk);
      }
      inView.add(id);
      const sea = chunk.sea;
      if (sea) sea.tintFill = drawn ? 3 : false;
    }
  }
  state.inView = inView;
  let spare = state.map.size - inView.size - GROUND_CHUNK.keep;
  for (const id of [...state.map.keys()]) {
    if (inView.has(id)) continue;
    if (spare-- > 0) { dropGroundChunk(scene, state, id); continue; }
  }
  state.map.forEach((chunk, id) => {
    const shown = inView.has(id);
    if (chunk.sea) chunk.sea.setVisible(shown && chunk.tiles.some(isGroundSeaTile));
    if (chunk.land) chunk.land.setVisible(shown && chunk.tiles.some((tile) => !isGroundSeaTile(tile)));
  });
  return true;
}

// Every frame: a square looked over, and painted again if its tiles have changed.
function updateGroundChunks(scene) {
  const state = scene?.groundChunks;
  if (!state?.map.size) return;
  if (!state.on) {
    if (performance.now() - state.leftAt > GROUND_CHUNK.releaseMs) dropGroundChunks(scene);
    return;
  }
  let id = null;
  for (const marked of state.dirty) { state.dirty.delete(marked); if (state.inView.has(marked)) { id = marked; break; } }
  if (id == null) {
    const ids = [...state.inView];
    id = ids[state.next++ % ids.length];
  }
  const chunk = state.map.get(id);
  if (chunk && isGroundChunkStale(chunk)) paintGroundChunk(scene, state, chunk);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GROUND_CHUNK, findGroundCoast, isGroundFarView, isGroundChunkStale, groundTileLook, isGroundSeaTile, markGroundChunkTile, updateGroundChunks, groundChunkId };
}
