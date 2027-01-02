#!/usr/bin/env node

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const lodArt = require('./lod-art.js');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_ROOT = path.join(ROOT, 'Models');
const DATA_ROOT = path.join(ROOT, '.data');
const STAGE_ROOT = path.join(DATA_ROOT, 'package-assets');
const NEXT_STAGE_ROOT = path.join(DATA_ROOT, 'package-assets.next');
const CACHE_ROOT = path.join(DATA_ROOT, 'webp-cache');
const MAX_DIMENSION = Number(process.env.ASSET_MAX_DIMENSION || 512);
// Landmark / large-footprint showpieces stay larger - they read at a much
// bigger on-screen size and are usually viewed zoomed out. Override per top
// folder with ASSET_LANDMARK_MAX / ASSET_LANDMARK_FOLDERS.
const LANDMARK_MAX_DIMENSION = Number(process.env.ASSET_LANDMARK_MAX || 1024);
const LANDMARK_FOLDERS = new Set(
  (process.env.ASSET_LANDMARK_FOLDERS || 'specialSites,airPort,containerPort')
    .split(',').map((s) => s.trim()).filter(Boolean),
);

// Small street props (junction signal poles, street lamps: ~20-60px on screen) never need
// more than 256px. Matched by folder prefix under Models/.
const SMALL_PROP_MAX_DIMENSION = 256;
const SMALL_PROP_PREFIXES = ['trafficLight/', 'traffic/lightPost/', 'roadAssessories/'];
// Drawn in code at their exact canvas (power-of-two already, Norton 2026-11-06), placed by fixed
// anchors: kept as they are - not trimmed, not shrunk to fit - and up to 1024 px (the 高架站's strips,
// the tallest piers), so the staged copy is the source.
// (and the 電車 and their stops: power-of-two canvases with clear margins, anchors set on them -
// scripts/prepare-tram-assets.py)
// (and the 霓虹招牌's two 1024-px sheets: their frames are set on the canvas -
// scripts/source-art/neonSigns/prep.py)
// (and the container lorries' sheets, 120 cells of one: port-lorries.js)
const FIXED_GROUND_TILE_PREFIXES = ['metroTrack/', 'metroViaduct/', 'metroPlatform/', 'tramways/', 'lightRail/', 'lightRailViaduct/', 'neonSigns/', 'traffic/lorry/', 'roads/'];

// Road vehicles: drawn at one fixed scale against their source canvas (traffic-visuals.js
// setScale(model.scale), lamps at calibrated offsets), so they are never shrunk to fit a power of two -
// that left a taxi heading NE/NW a fifth smaller than the same taxi heading SE, its headlamps off the
// bonnet (Norton 2026-12-23: 點解呢架的士比其他車細架咁多). Trim + pad alone keep the canvas as drawn.
const KEEP_CANVAS_SCALE_PREFIXES = ['traffic/'];

// Zone folders whose one model is shown landmark-sized (中銀, the tallest tower: some 500 px wide and 1,300 tall at zoom 1), and the
// 珍寶海鮮舫 (76 m, some 250 px wide at zoom 1; one view of it is loaded at a time).
const LANDMARK_PREFIXES = ['commercial/9x9/', 'commercial/5x5/commercialBuilding5-01', 'commercial/3x3/commercialBuilding3-08', 'commercial/4x4/commercialBuilding4-09', 'commercial/4x4/commercialBuilding4-10', 'typhoonShelter/ts_floatingRestaurant', 'typhoonShelter/ts_superYacht', 'typhoonShelter/ts_oilTanker', 'vessels/cargoShip01'];

function maxDimensionFor(relativeFromModels) {
  const top = relativeFromModels.split('/')[0];
  if (SMALL_PROP_PREFIXES.some((prefix) => relativeFromModels.startsWith(prefix))) return SMALL_PROP_MAX_DIMENSION;
  if (LANDMARK_PREFIXES.some((prefix) => relativeFromModels.startsWith(prefix))) return LANDMARK_MAX_DIMENSION;
  if (relativeFromModels.startsWith('traffic/lorry/')) return 2048;
  if (FIXED_GROUND_TILE_PREFIXES.some((prefix) => relativeFromModels.startsWith(prefix))) return LANDMARK_MAX_DIMENSION;
  return LANDMARK_FOLDERS.has(top) ? LANDMARK_MAX_DIMENSION : MAX_DIMENSION;
}
// Bump whenever pixel processing changes so cached WebP files cannot retain an
// older matte-removal, resize, padding, or encoder result.
// 6: raw buffers are declared straight-alpha (premultiplied: false). sharp 0.34 otherwise
//    unpremultiplies a raw RGBA input on encode, brightening every semi-transparent pixel -
//    antialiased edges got lighter and the street lamps' orange light pools came out yellow.
// 7: a texture whose content comes out just over a power of two (up to POW2_FIT_SLACK over) is
//    scaled down a little to fit it, instead of being padded to twice the size (see fitPowerOfTwo).
const SETTINGS_VERSION = 7;

// Padding to a power of two doubles a side that is even one pixel over; up to this much over, the
// texture is shrunk to fit instead (at most ~20% smaller, a quarter or half the memory). Not for the
// small props or the road vehicles (KEEP_CANVAS_SCALE_PREFIXES), whose anchors are calibrated against their exact canvas.
const POW2_FIT_SLACK = Number(process.env.ASSET_POW2_FIT_SLACK || 1.25);

// Every raw RGBA buffer in this pipeline holds straight (non-premultiplied) alpha; say so, or
// sharp treats it as premultiplied and divides the colour by alpha on the way out.
function rawInput(info) {
  return { raw: { width: info.width, height: info.height, channels: info.channels ?? 4, premultiplied: false } };
}
const SOURCE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

function walk(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    const fullPath = path.join(root, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  });
}

function normalizePath(value) {
  return value.split(path.sep).join('/');
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function nextPowerOfTwo(value) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new TypeError('Texture dimensions must be positive integers.');
  }
  return 2 ** Math.ceil(Math.log2(value));
}

// The factor (< 1) that brings a content just over a power of two down to it on that side - the
// smaller of the two sides' factors - or 1 when neither side is within POW2_FIT_SLACK of fitting.
function fitPowerOfTwo(width, height) {
  let k = 1;
  [width, height].forEach((v) => {
    const half = nextPowerOfTwo(v) / 2;
    if (v > half && v <= half * POW2_FIT_SLACK) k = Math.min(k, half / v);
  });
  return k;
}

function getPowerOfTwoPadding(width, height) {
  const outputWidth = nextPowerOfTwo(width);
  const outputHeight = nextPowerOfTwo(height);
  const horizontal = outputWidth - width;
  const vertical = outputHeight - height;
  const left = Math.floor(horizontal / 2);
  const right = horizontal - left;

  // Keep the old bottom-centre sprite origin stable. Zone-model anchors are
  // read from the padded geometry, while fixed models and trees commonly use
  // setOrigin(0.5, 1) and therefore also remain aligned.
  return {
    left,
    top: vertical,
    right,
    bottom: 0,
    outputWidth,
    outputHeight,
  };
}

function findAlphaBounds(data, width, height, threshold = 1) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < threshold) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < left || bottom < top) return { left: 0, top: 0, width, height };
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function findGeometry(data, width, height, threshold = 20) {
  let minX = width;
  let maxX = -1;
  let bottomY = -1;
  const rows = [];
  for (let y = 0; y < height; y++) {
    let count = 0;
    let xTotal = 0;
    let rowMinX = width;
    let rowMaxX = -1;
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= threshold) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      bottomY = y;
      count++;
      xTotal += x;
      rowMinX = Math.min(rowMinX, x);
      rowMaxX = Math.max(rowMaxX, x);
    }
    if (count > 0) rows.push({ y, count, xTotal, minX: rowMinX, maxX: rowMaxX });
  }
  if (bottomY < 0) return null;
  const maxCount = Math.max(...rows.map((row) => row.count));
  const baseThreshold = Math.max(6, Math.floor(maxCount * 0.08));
  const stableBaseY = rows.filter((row) => row.count >= baseThreshold).at(-1)?.y ?? bottomY;
  const baseRows = rows.filter((row) => row.y >= stableBaseY - 3 && row.y <= stableBaseY && row.count >= baseThreshold);
  const bottomXCount = baseRows.reduce((sum, row) => sum + row.count, 0);
  const bottomXTotal = baseRows.reduce((sum, row) => sum + row.xTotal, 0);
  const lowestRows = rows.filter((row) => row.y === bottomY);
  const lowestCount = lowestRows.reduce((sum, row) => sum + row.count, 0);
  return {
    minX,
    maxX,
    bottomY,
    stableBaseY,
    bottomX: bottomXCount ? bottomXTotal / bottomXCount : (minX + maxX) / 2,
    leftBaseX: baseRows.reduce((value, row) => Math.min(value, row.minX), width),
    lowestCornerX: lowestCount
      ? lowestRows.reduce((sum, row) => sum + row.xTotal, 0) / lowestCount
      : (minX + maxX) / 2,
  };
}

async function prepareFile(sourcePath) {
  const sourceBuffer = fs.readFileSync(sourcePath);
  const relativeFromModels = normalizePath(path.relative(SOURCE_ROOT, sourcePath));
  const logicalPath = `Models/${relativeFromModels}`;
  const packagedRelative = relativeFromModels.replace(/\.[^.]+$/, '.webp');
  const packagedPath = `Models/${packagedRelative}`;
  const shouldTrim = !relativeFromModels.startsWith('trees/')
    && !FIXED_GROUND_TILE_PREFIXES.some((prefix) => relativeFromModels.startsWith(prefix));
  const fileMaxDimension = maxDimensionFor(relativeFromModels);
  const fitsPowerOfTwo = shouldTrim
    && ![...SMALL_PROP_PREFIXES, ...KEEP_CANVAS_SCALE_PREFIXES].some((prefix) => relativeFromModels.startsWith(prefix));
  const cacheKey = sha256(Buffer.concat([
    sourceBuffer,
    Buffer.from(JSON.stringify({
      SETTINGS_VERSION,
      MAX_DIMENSION: fileMaxDimension,
      shouldTrim,
      defringe: 'none-source-preserved',
      webp: 'lossless',
      mipmapLayout: 'power-of-two-bottom-center',
      pow2Fit: fitsPowerOfTwo ? POW2_FIT_SLACK : 0,
    })),
  ]));
  const cacheImage = path.join(CACHE_ROOT, `${cacheKey}.webp`);
  const cacheMetadata = path.join(CACHE_ROOT, `${cacheKey}.json`);
  let metadata;

  if (fs.existsSync(cacheImage) && fs.existsSync(cacheMetadata)) {
    metadata = JSON.parse(fs.readFileSync(cacheMetadata, 'utf8'));
  } else {
    // The checked-in PNG is the visual master. Do not reinterpret its
    // antialiased edge pixels during packaging: a lossless WebP must decode to
    // exactly the same RGBA values after the optional size cap.
    const decoded = await sharp(sourceBuffer, { animated: false })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    // the size cap, then the trim; a content just over a power of two is redone a little smaller
    const shrinkTo = async (dimension) => {
      let pipeline = sharp(decoded.data, rawInput(decoded.info));
      if (decoded.info.width > dimension || decoded.info.height > dimension) {
        pipeline = pipeline.resize({ width: dimension, height: dimension, fit: 'inside', withoutEnlargement: true });
      }
      const resized = await pipeline.raw().toBuffer({ resolveWithObject: true });
      const trim = shouldTrim
        ? findAlphaBounds(resized.data, resized.info.width, resized.info.height)
        : { left: 0, top: 0, width: resized.info.width, height: resized.info.height };
      const trimmed = await sharp(resized.data, rawInput(resized.info)).extract(trim).raw().toBuffer({ resolveWithObject: true });
      return { trim, trimmedRaw: trimmed };
    };
    let effectiveMax = Math.min(fileMaxDimension, Math.max(decoded.info.width, decoded.info.height));
    let { trim, trimmedRaw } = await shrinkTo(effectiveMax);
    const fitFactor = fitsPowerOfTwo ? fitPowerOfTwo(trimmedRaw.info.width, trimmedRaw.info.height) : 1;
    if (fitFactor < 1) {
      const targetW = nextPowerOfTwo(trimmedRaw.info.width) / (trimmedRaw.info.width > nextPowerOfTwo(trimmedRaw.info.width) / 2 * POW2_FIT_SLACK ? 1 : 2);
      const targetH = nextPowerOfTwo(trimmedRaw.info.height) / (trimmedRaw.info.height > nextPowerOfTwo(trimmedRaw.info.height) / 2 * POW2_FIT_SLACK ? 1 : 2);
      for (let k = fitFactor, tries = 0; tries < 6; tries++, k *= 0.99) {
        const dimension = Math.max(1, Math.floor(effectiveMax * k));
        const next = await shrinkTo(dimension);
        if (next.trimmedRaw.info.width <= Math.max(targetW, 1) && next.trimmedRaw.info.height <= Math.max(targetH, 1)) {
          ({ trim, trimmedRaw } = next);
          effectiveMax = dimension;
          break;
        }
      }
    }
    const processedMax = effectiveMax;
    const padding = getPowerOfTwoPadding(trimmedRaw.info.width, trimmedRaw.info.height);
    const paddedRaw = await sharp(trimmedRaw.data, rawInput(trimmedRaw.info))
      .extend({
        left: padding.left,
        top: padding.top,
        right: padding.right,
        bottom: padding.bottom,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const webp = await sharp(paddedRaw.data, rawInput(paddedRaw.info))
      .webp({
        lossless: true,
        effort: 6,
      })
      .toBuffer();
    fs.mkdirSync(CACHE_ROOT, { recursive: true });
    fs.writeFileSync(cacheImage, webp);
    metadata = {
      sourceWidth: decoded.info.width,
      sourceHeight: decoded.info.height,
      // the longest side after the size cap (and any fit to a power of two): the scale the game
      // maps source pixels by (getModelTexturePixelMapping)
      maxDimension: processedMax,
      contentWidth: trimmedRaw.info.width,
      contentHeight: trimmedRaw.info.height,
      outputWidth: paddedRaw.info.width,
      outputHeight: paddedRaw.info.height,
      trim,
      padding: {
        left: padding.left,
        top: padding.top,
        right: padding.right,
        bottom: padding.bottom,
      },
      geometry: findGeometry(paddedRaw.data, paddedRaw.info.width, paddedRaw.info.height),
      defringe: { algorithm: 'none-source-preserved', passes: [], changedPixels: 0 },
      mipmapEligible: true,
    };
    fs.writeFileSync(cacheMetadata, `${JSON.stringify(metadata)}\n`);
  }

  const entry = {
    logicalPath,
    packagedPath,
    hash: cacheKey,
    sourceBytes: sourceBuffer.length,
    outputBytes: fs.statSync(cacheImage).size,
    ...metadata,
    maxDimension: metadata.maxDimension ?? fileMaxDimension,
  };
  // A building's picture ships at three sizes, by the lot it stands on (asset-scale.js). The canvas
  // described above stays the one everything is measured on; only the pixels shipped for it change.
  const lod = lodArt.getEntryLod(logicalPath, entry);
  if (lod) {
    const levels = await cachedLevels(cacheKey, sourceBuffer, entry, lod);
    entry.lod = lodArt.writeLevels(NEXT_STAGE_ROOT, packagedPath, levels);
    entry.lodRegion = lod.region;
    entry.hash = sha256(`${cacheKey}:lod${lodArt.LOD_ART_VERSION}:${JSON.stringify(lod)}`);
    entry.outputBytes = Object.values(levels).reduce((sum, level) => sum + level.data.length, 0);
    return entry;
  }
  const stagedPath = path.join(NEXT_STAGE_ROOT, 'Models', ...packagedRelative.split('/'));
  fs.mkdirSync(path.dirname(stagedPath), { recursive: true });
  fs.copyFileSync(cacheImage, stagedPath);
  return entry;
}

async function cachedLevels(cacheKey, source, entry, plan) {
  const name = `${cacheKey}.lod${lodArt.LOD_ART_VERSION}.${plan.top.width}x${plan.top.height}${plan.near ? 'n' : ''}`;
  const index = path.join(CACHE_ROOT, `${name}.json`);
  const file = (tier) => path.join(CACHE_ROOT, `${name}.${tier}.webp`);
  if (fs.existsSync(index)) {
    const sizes = JSON.parse(fs.readFileSync(index, 'utf8'));
    if (Object.keys(sizes).every((tier) => fs.existsSync(file(tier)))) {
      return Object.fromEntries(Object.entries(sizes).map(([tier, size]) => [tier, { ...size, data: fs.readFileSync(file(tier)) }]));
    }
  }
  const levels = await lodArt.encodeLevels(await lodArt.renderStagedLevel(source, entry, plan.exponent), plan, entry);
  Object.entries(levels).forEach(([tier, level]) => fs.writeFileSync(file(tier), level.data));
  fs.writeFileSync(index, JSON.stringify(Object.fromEntries(Object.entries(levels)
    .map(([tier, { width, height }]) => [tier, { width, height }]))));
  return levels;
}

async function main() {
  const files = walk(SOURCE_ROOT)
    .filter((filePath) => SOURCE_EXTENSIONS.has(path.extname(filePath).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
  if (files.length === 0) throw new Error('No model source images found');

  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.rmSync(NEXT_STAGE_ROOT, { recursive: true, force: true });
  // Sharp keeps decoded RGBA buffers alive while an operation is in flight.
  // Processing sequentially avoids a large transient RAM spike on the full
  // model library while the content-addressed cache keeps repeat builds fast.
  const entries = [];
  for (const filePath of files) {
    entries.push(await prepareFile(filePath));
  }
  const sourceBytes = entries.reduce((sum, entry) => sum + entry.sourceBytes, 0);
  const outputBytes = entries.reduce((sum, entry) => sum + entry.outputBytes, 0);
  const manifestVersion = sha256(entries.map((entry) => `${entry.logicalPath}:${entry.hash}`).join('\n'));
  const manifest = {
    formatVersion: 1,
    version: manifestVersion,
    settings: {
      maxDimension: MAX_DIMENSION,
      defringe: 'none-source-preserved',
      alphaResize: 'premultiplied',
      webpMode: 'lossless',
      mipmapLayout: 'power-of-two-bottom-center',
    },
    totals: { files: entries.length, sourceBytes, outputBytes },
    entries: Object.fromEntries(entries.map((entry) => [entry.logicalPath, entry])),
  };
  const manifestPath = path.join(NEXT_STAGE_ROOT, 'Models', 'model-assets.json');
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.rmSync(STAGE_ROOT, { recursive: true, force: true });
  fs.renameSync(NEXT_STAGE_ROOT, STAGE_ROOT);

  const toMiB = (bytes) => (bytes / 1024 / 1024).toFixed(1);
  console.log(`Prepared ${entries.length} lossless mipmapped WebP assets: ${toMiB(sourceBytes)} MiB -> ${toMiB(outputBytes)} MiB (${(100 - outputBytes / sourceBytes * 100).toFixed(1)}% smaller)`);
  console.log(`Manifest: ${path.relative(ROOT, path.join(STAGE_ROOT, 'Models', 'model-assets.json'))}`);
}

main().catch((error) => {
  console.error('Release asset preparation failed:', error);
  process.exitCode = 1;
});
