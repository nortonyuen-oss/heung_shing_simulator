// The three sizes of a building's picture, at work (asset-scale.js has the rule, scripts/lod-art.js makes
// them): a picture comes at the size the view needs and is changed for a bigger or a smaller one in
// place. A texture keeps its key and the size of its staged canvas whatever it holds - only the pixels
// under it change - so nothing that places, lights or clicks a building knows about the sizes.
//
//   - a picture is asked for with load.image as ever: it comes at mid, or at far in the wide view and on a
//     phone (which then gets mid for the buildings it sees, not for all three hundred the city has);
//   - every LOD_CHECK_MS the buildings on screen are looked over, and those wearing less than the view
//     needs get it, a few at a time, nearest the middle first;
//   - a view that has been wide for LOD_FAR_AFTER_MS has every picture at far, on screen and off: the whole
//     city is in it, and holds a sixteenth of the memory;
//   - near pictures not needed for LOD_NEAR_KEEP_MS go back to mid; past the memory budget
//     (memory-budget.js lodTextures) what is off screen goes back to far, least lately seen first, and
//     then what is on screen wearing more than the view needs.

const LOD_CHECK_MS = 300;
const LOD_NEAR_KEEP_MS = 8000;
const LOD_RETRY_MS = 30000;
const LOD_FAR_AFTER_MS = 3000;
const LOD_SWAPS_AT_ONCE = 6;
const LOD_NEXT_MS = 50;
const LOD_TEMP_PREFIX = 'lod!';
const lodPendingFits = new Map();    // key -> { entry, tier } of a picture on its way through the loader
const lodTextures = new Map();       // key -> { entry, tier, seenAt, neededAt, failedAt }
const lodSwapsInFlight = new Set();
let lodIndex = null;
let lodIndexManifest = null;

function getLodIndex() {
  const manifest = typeof modelAssetManifest !== 'undefined' ? modelAssetManifest : null;
  if (!manifest?.entries) return null;
  if (lodIndexManifest !== manifest) {
    lodIndexManifest = manifest;
    lodIndex = new Map();
    Object.entries(manifest.entries).forEach(([logical, entry]) => {
      if (!entry?.lod?.mid) return;
      lodIndex.set(normalizeGpuTexturePath(logical), entry);
      lodIndex.set(normalizeGpuTexturePath(entry.packagedPath), entry);
    });
  }
  return lodIndex;
}

// The level a picture has for a tier: one with no near (its source holds no more) gives mid, and so on.
function resolveLodTier(entry, tier) {
  if (entry.lod[tier]) return tier;
  return 'mid';
}

function getLodUrl(entry, tier) {
  return `${encodeURI(entry.lod[tier].path)}?asset=${encodeURIComponent(String(entry.hash || '').slice(0, 16))}`;
}

function getCanvasPixelRatio() {
  return Number(globalThis.heungShingCanvasPixelRatio) || 1;
}

function isLodLowMemory() {
  return typeof getMemoryProfile === 'function' && getMemoryProfile() === 'low';
}

// What the view needs: a phone without compressed textures stays at mid (its pictures are nine times the memory).
function getWantedLodTier(camera, held = null) {
  const tier = getLodTierForView((Number(camera?.zoom) || 1) * getCanvasPixelRatio(), held);
  if (tier === 'near' && isLodLowMemory()
    && typeof gpuTexturesEnabled === 'function' && !gpuTexturesEnabled(activeScene?.game?.renderer)) return 'mid';
  if (tier === 'near' && typeof getGraphicsSettings === 'function' && !getGraphicsSettings().nearArt) return 'mid';
  return tier;
}

// A texture that arrived at one of its levels, given the size of its staged canvas.
function fitLodTexture(texture, entry, tier) {
  const source = texture?.source?.[0];
  if (!source) return;
  const width = Number(entry.outputWidth), height = Number(entry.outputHeight);
  const region = entry.lodRegion;
  const heldWidth = source.width, heldHeight = source.height;
  if (source.image && !source.compressionAlgorithm) {
    if (!source.renderer?.gl) {
      // (the Canvas renderer draws from the picture itself: it is given one of the full size)
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(source.image, region.x, region.y, region.w, region.h);
      source.image = canvas;
      source.width = width; source.height = height;
      texture.get('__BASE')?.setSize(width, height);
      texture.hsLodTier = tier;
      return;
    }
    source.hsHeldBytes = heldWidth * heldHeight * 4 * (4 / 3);
    source.image = { width, height, hsPicture: source.image };
  } else if (source.image) {
    source.image.width = width; source.image.height = height;
  }
  // the picture is the part of the staged canvas its region says, drawn there as a trimmed frame is
  source.width = region.w; source.height = region.h;
  const frame = texture.get('__BASE');
  if (frame) {
    frame.setSize(region.w, region.h);
    frame.setTrim(width, height, region.x, region.y, region.w, region.h);
    // (the size everything outside the renderer reads: the whole canvas)
    frame.width = width; frame.height = height;
    frame.halfWidth = width / 2; frame.halfHeight = height / 2;
  }
  texture.hsLodTier = tier;
}

function registerLodTexture(key, texture, entry, tier) {
  fitLodTexture(texture, entry, tier);
  const now = lodClock();
  lodTextures.set(key, { entry, tier, seenAt: now, neededAt: now, failedAt: -Infinity });
}

function lodClock() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

// gpu-texture-compression.js, once a compressed picture is ready (its texture is added before it is)
function onGpuTextureFinished(key, texture) {
  const pending = lodPendingFits.get(key);
  if (!pending) return;
  lodPendingFits.delete(key);
  registerLodTexture(key, texture, pending.entry, pending.tier);
}

function watchLodTextures(manager) {
  if (!manager || manager.__hsLodWatched) return;
  manager.__hsLodWatched = true;
  manager.on('addtexture', (key, texture) => {
    const pending = lodPendingFits.get(key);
    if (!pending || texture?.source?.[0]?.compressionAlgorithm) return;
    lodPendingFits.delete(key);
    registerLodTexture(key, texture, pending.entry, pending.tier);
  });
  manager.on('removetexture', (key) => lodTextures.delete(key));
}

function installAssetLod() {
  const Loader = globalThis.Phaser?.Loader;
  const TextureManager = globalThis.Phaser?.Textures?.TextureManager;
  if (!Loader?.LoaderPlugin || !Loader.FileTypesManager || !TextureManager || Loader.LoaderPlugin.prototype.__hsLod) return;
  const types = {};
  Loader.FileTypesManager.install(types);
  const innerImage = types.image;
  if (typeof innerImage !== 'function') return;
  Loader.FileTypesManager.register('image', function image(key, url, xhrSettings) {
    if (typeof key === 'string' && typeof url === 'string') {
      const entry = getLodIndex()?.get(normalizeGpuTexturePath(url));
      if (entry) {
        watchLodTextures(this.textureManager);
        const camera = typeof activeScene !== 'undefined' ? activeScene?.cameras?.main : null;
        // (the road's pictures are small and few, and all over the view: never begun at far on a phone)
        const begunFar = isLodLowMemory() && !entry.packagedPath.startsWith(ROAD_PIECE_FOLDER);
        const tier = resolveLodTier(entry, begunFar || (camera && getWantedLodTier(camera) === 'far') ? 'far' : 'mid');
        lodPendingFits.set(key, { entry, tier });
        const query = url.includes('loadAttempt=') ? `&loadAttempt=${url.split('loadAttempt=')[1]}` : '';
        return innerImage.call(this, key, getLodUrl(entry, tier) + query, xhrSettings);
      }
    }
    return innerImage.call(this, key, url, xhrSettings);
  });
  Loader.LoaderPlugin.prototype.__hsLod = true;

  // a pixel of the staged canvas, read from whatever size is held
  const innerPixelAlpha = TextureManager.prototype.getPixelAlpha;
  TextureManager.prototype.getPixelAlpha = function getPixelAlpha(x, y, key, frame) {
    const textureFrame = this.getFrame(key, frame);
    const source = textureFrame?.source;
    const texture = source?.texture;
    if (!texture?.hsLodTier || !textureFrame.data.trim) return innerPixelAlpha.call(this, x, y, key, frame);
    const u = (x - textureFrame.x) / source.width, v = (y - textureFrame.y) / source.height;
    if (x < 0 || y < 0 || x >= textureFrame.width || y >= textureFrame.height) return null;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0;
    const mask = texture.hsAlphaMask;
    if (source.compressionAlgorithm) return mask ? mask.data[Math.floor(v * mask.h) * mask.w + Math.floor(u * mask.w)] : null;
    return readLodPixelAlpha(source.image.hsPicture, u, v);
  };
}

let lodPixelReader = null;
function readLodPixelAlpha(picture, u, v) {
  if (!picture) return null;
  if (!lodPixelReader) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    lodPixelReader = canvas.getContext('2d', { willReadFrequently: true });
  }
  const w = picture.naturalWidth || picture.width, h = picture.naturalHeight || picture.height;
  lodPixelReader.clearRect(0, 0, 1, 1);
  lodPixelReader.drawImage(picture, Math.floor(u * w), Math.floor(v * h), 1, 1, 0, 0, 1, 1);
  return lodPixelReader.getImageData(0, 0, 1, 1).data[3];
}

// Draw a texture's whole staged canvas onto a 2d canvas at (0, 0), whatever size it is held at. False when
// its pixels cannot be read (a GPU-compressed picture).
function drawTexturePicture(ctx, texture) {
  const source = texture?.source?.[0], frame = texture?.get?.();
  const picture = source?.image?.hsPicture;
  if (picture) { ctx.drawImage(picture, frame.x, frame.y, source.width, source.height); return true; }
  const image = texture?.getSourceImage?.();
  if (!image || image.hsCompressed) return false;
  ctx.drawImage(image, frame.cutX || 0, frame.cutY || 0, frame.cutWidth, frame.cutHeight, 0, 0, frame.width, frame.height);
  return true;
}

// ── Changing a picture for another of its sizes ─────────────────────────────

async function loadLodPicture(scene, tempKey, entry, tier) {
  const url = getLodUrl(entry, tier);
  const manager = scene.textures;
  const compressed = typeof gpuTexturesEnabled === 'function' && gpuTexturesEnabled(scene.game.renderer) ? getGpuTextureUrl(url) : null;
  if (compressed) {
    try {
      return await loadGpuTexture(scene, tempKey, compressed);
    } catch {
      // (the WebP instead)
    }
  }
  const image = new Image();
  image.src = typeof resolveBundledAssetPath === 'function' ? resolveBundledAssetPath(url) : url;
  await image.decode();
  return manager.addImage(tempKey, image);
}

// The new picture's pixels go under the old texture, and the old pixels go with the temporary one.
function swapLodPixels(scene, key, temp, tempKey) {
  const texture = scene.textures.get(key);
  const mine = texture.source[0], other = temp.source[0];
  ['glTexture', 'image', 'source', 'compressionAlgorithm', 'hsGpuBytes', 'hsHeldBytes'].forEach((name) => {
    const value = mine[name]; mine[name] = other[name]; other[name] = value;
  });
  const mask = texture.hsAlphaMask; texture.hsAlphaMask = temp.hsAlphaMask; temp.hsAlphaMask = mask;
  Object.values(texture.frames).forEach((frame) => { if (frame.source === mine) frame.glTexture = mine.glTexture; });
  Object.values(temp.frames).forEach((frame) => { frame.glTexture = other.glTexture; });
  texture.hsLodTier = temp.hsLodTier;
  scene.textures.remove(tempKey);
}

async function changeLodTier(scene, key, tier) {
  const record = lodTextures.get(key);
  if (!record || record.tier === tier || lodSwapsInFlight.has(key)) return false;
  lodSwapsInFlight.add(key);
  const tempKey = `${LOD_TEMP_PREFIX}${tier}!${key}`;
  try {
    const temp = await loadLodPicture(scene, tempKey, record.entry, tier);
    if (!temp) throw new Error('no picture');
    fitLodTexture(temp, record.entry, tier);
    if (lodTextures.get(key) !== record || !scene.textures.exists(key)) { scene.textures.remove(tempKey); return false; }
    swapLodPixels(scene, key, temp, tempKey);
    record.tier = tier;
    if (tier !== 'far' && record.entry.packagedPath.startsWith(ROAD_PIECE_FOLDER)) refreshLandscapeRoadTexture(scene, key);
    return true;
  } catch {
    record.failedAt = lodClock();
    if (scene.textures.exists(tempKey)) scene.textures.remove(tempKey);
    return false;
  } finally {
    lodSwapsInFlight.delete(key);
  }
}

// ── Looking over the view ───────────────────────────────────────────────────

const lodRank = (tier) => LOD_TIERS.indexOf(tier);

function collectLodNeeds(scene, now) {
  const needs = new Map();   // key -> { tier, distance }
  const cameras = typeof getActiveWorldViewportCameras === 'function' ? getActiveWorldViewportCameras(scene) : [scene.cameras.main];
  const views = cameras.map((camera) => {
    const view = getCameraWorldViewRect(camera);
    return { camera, minX: view.x, maxX: view.x + view.width, minY: view.y, maxY: view.y + view.height,
      cx: view.x + view.width / 2, cy: view.y + view.height / 2 };
  });
  const seen = new Set();
  scene.buildingSprites?.forEach((sprite) => {
    if (!sprite?.visible || seen.has(sprite)) return;
    seen.add(sprite);
    const key = sprite.texture?.key;
    const record = key && lodTextures.get(key);
    if (!record) return;
    views.forEach((view) => {
      if (!objectMayDrawIn(sprite, view, null)) return;
      record.seenAt = now;
      const tier = resolveLodTier(record.entry, getWantedLodTier(view.camera, record.tier));
      const distance = Math.hypot(sprite.x - view.cx, sprite.y - view.cy);
      const need = needs.get(key);
      if (!need || lodRank(tier) > lodRank(need.tier) || distance < need.distance) {
        needs.set(key, { tier: need && lodRank(need.tier) > lodRank(tier) ? need.tier : tier, distance: Math.min(distance, need?.distance ?? Infinity) });
      }
    });
  });
  collectRoadLodNeeds(scene, views, needs, now);
  needs.forEach((need, key) => { const r = lodTextures.get(key); if (lodRank(need.tier) >= lodRank(r.tier)) r.neededAt = now; });
  return needs;
}

// The road pieces on the tiles in view and on the bridges: the whole view is full of each, so what one needs they all do.
function collectRoadLodNeeds(scene, views, needs, now) {
  const seen = new Set();
  const look = (sprite) => {
    const key = sprite?.texture?.key;
    if (!key || seen.has(key)) return;
    seen.add(key);
    const record = lodTextures.get(key);
    if (!record) return;
    record.seenAt = now;
    const tier = views.map((view) => resolveLodTier(record.entry, getWantedLodTier(view.camera, record.tier)))
      .reduce((a, b) => (lodRank(b) > lodRank(a) ? b : a));
    needs.set(key, { tier, distance: 0 });
  };
  scene.activeTerrainSpriteIds?.forEach((id) => look(scene.tileSprites.get(id)));
  scene.bridgeSprites?.forEach((entry) => {
    if (entry?.texture) { if (entry.visible) look(entry); } else if (entry?.body?.visible) { look(entry.body); look(entry.top); }
  });
}

function updateBuildingLod(scene, force = false) {
  if (!scene?.textures || !lodTextures.size || !scene.cameras?.main || !scene.game?.renderer?.gl) return;
  const now = lodClock();
  if (!force && now - (scene.__lodCheckedAt ?? -Infinity) < LOD_CHECK_MS) return;
  scene.__lodCheckedAt = now;
  const needs = collectLodNeeds(scene, now);
  let room = LOD_SWAPS_AT_ONCE - lodSwapsInFlight.size;
  // (one done, the next is begun at the next frame)
  const start = (key, tier) => { room -= 1; changeLodTier(scene, key, tier).then(() => { scene.__lodCheckedAt = Math.min(scene.__lodCheckedAt, lodClock() - LOD_CHECK_MS + LOD_NEXT_MS); }); };

  const upgrades = [...needs].filter(([key, need]) => {
    const r = lodTextures.get(key);
    return lodRank(need.tier) > lodRank(r.tier) && !lodSwapsInFlight.has(key) && now - r.failedAt > LOD_RETRY_MS;
  }).sort(([a, x], [b, y]) => lodRank(lodTextures.get(a).tier) - lodRank(lodTextures.get(b).tier) || x.distance - y.distance);
  for (const [key, need] of upgrades) { if (room <= 0) return; start(key, need.tier); }

  // near pictures nothing has needed for a while
  for (const [key, r] of lodTextures) {
    if (room <= 0) return;
    if (r.tier === 'near' && now - r.neededAt > LOD_NEAR_KEEP_MS && !lodSwapsInFlight.has(key) && now - r.failedAt > LOD_RETRY_MS) start(key, 'mid');
  }
  const wide = getWantedLodTier(scene.cameras.main) === 'far';
  if (!wide) scene.__lodWideSince = null;
  else scene.__lodWideSince ??= now;
  if (wide && now - scene.__lodWideSince > LOD_FAR_AFTER_MS) {
    for (const [key, r] of lodTextures) {
      if (room <= 0) break;
      // (a vehicle-tracker's camera may still need more of one)
      if (r.tier !== 'far' && r.entry.lod.far && (needs.get(key)?.tier || 'far') === 'far'
        && !lodSwapsInFlight.has(key) && now - r.failedAt > LOD_RETRY_MS) start(key, 'far');
    }
  }
  // past the budget, what is off screen goes back to far
  const budget = typeof getMemoryBudgetBytes === 'function' ? getMemoryBudgetBytes('lodTextures') : Infinity;
  let total = 0;
  for (const key of lodTextures.keys()) total += estimateTextureBytes(scene.textures.list[key]);
  scene.lodStats = { textures: lodTextures.size, bytes: total, waiting: upgrades.length };
  if (total <= budget) return;
  const spare = [...lodTextures].filter(([key, r]) => r.tier !== 'far' && r.entry.lod.far && needs.get(key)?.tier !== r.tier && !(needs.has(key) && lodRank(needs.get(key).tier) > lodRank(r.tier))
    && !lodSwapsInFlight.has(key) && now - r.failedAt > LOD_RETRY_MS)
    .sort((a, b) => needs.has(a[0]) - needs.has(b[0]) || a[1].seenAt - b[1].seenAt);
  for (const [key] of spare) {
    if (room <= 0 || total <= budget) return;
    total -= estimateTextureBytes(scene.textures.list[key]);
    start(key, needs.get(key)?.tier || 'far');
  }
}

if (typeof globalThis.Phaser !== 'undefined') installAssetLod();
