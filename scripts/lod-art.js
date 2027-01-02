// The three sizes a building picture ships at (asset-scale.js): which pictures stand on a lot and how
// big it is, and a picture drawn at each.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sharp = require('sharp');
const scale = require('../asset-scale.js');
const { getRoadPieceVariants, getRoadPiecePath } = require('../road-pieces.js');
const ROAD_PLAIN_KEYS = Object.keys(require('../road-tile-sets.js').ROAD_TILE_LOGICAL_FILES);

const ROOT = path.resolve(__dirname, '..');
// (bump when a level's pixels are made another way: cached levels are keyed by it)
const LOD_ART_VERSION = 2;
// The near level is seen close up but never read back: a high quality lossy WebP, a fifth of the size.
const NEAR_WEBP = Object.freeze({ quality: 92, alphaQuality: 100, smartSubsample: true, effort: 4 });
const LOSSLESS_WEBP = Object.freeze({ lossless: true, effort: 4 });

let lotsCache = null;
// logical picture path -> { cols, rows, scale }: every building the game can put on a lot, and every piece of road. A picture used on
// more than one lot is sized for the biggest.
function getBuildingPictureLots() {
  if (lotsCache) return lotsCache;
  const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
  const context = vm.createContext({
    DEFAULT_BUILDING_ANCHOR_MODE: 'bottom', resolveModelAssetPath: (p) => p, getManifestZoneModelMetadata: () => null,
  });
  vm.runInContext(`${read('constants.js')}\n${read('model-catalog.js')}`, context);
  const assets = read('model-assets.js');
  const start = assets.indexOf('function sortModelFiles(');
  const end = assets.indexOf('function selectInitialZoneModelsForPreload(');
  if (start < 0 || end <= start) throw new Error('Cannot locate model catalog functions');
  vm.runInContext(assets.slice(start, end), context);
  context.listFolder = (folder) => {
    const dir = path.join(ROOT, folder);
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)) : [];
  };
  const models = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const out = [];
    for (const [key, config] of [
      ...Object.entries(HOUSE_MODEL_SETS),
      ...COMMERCIAL_BUILDING_MODEL_SETS.map(c => [c.keyPrefix, c]),
      ...INDUSTRIAL_BUILDING_MODEL_SETS.map(c => [c.keyPrefix, c]),
    ]) out.push(...createModelEntries(key, sortModelFiles(listFolder(config.folder), config), config));
    out.push(...Object.values(POWER_PLANT_MODELS),
      ...Object.keys(SERVICE_BUILDING_MODELS).flatMap(getServiceBuildingModelsWithLegacy),
      ...Object.keys(SPECIAL_BUILDING_MODELS).flatMap(getAllSpecialBuildingModels),
      ...Object.values(HARBOR_MODELS), ...Object.values(PARK_MODELS), ...Object.values(BUS_DEPOT_MODELS));
    return out.map(m => ({ path: m.logicalPath || m.path, cols: m.footprintCols, rows: m.footprintRows, scale: m.scaleMultiplier || 1 }));
  })()`, context)));
  const lots = new Map();
  const put = (p, lot) => { const old = lots.get(p); if (!old || (lot.cols + lot.rows) * lot.scale > (old.cols + old.rows) * old.scale) lots.set(p, lot); };
  models.forEach((m) => {
    if (!m.path || !(m.cols > 0) || !(m.rows > 0)) return;
    const logical = String(m.path).split('?')[0];
    const lot = { cols: m.cols, rows: m.rows, scale: m.scale };
    put(logical, lot);
    // (the picture of it drawn mirrored: zone-mirror-art.js)
    const mirrored = logical.replace(/(\.[^.]+)$/, '_m$1');
    if (fs.existsSync(path.join(ROOT, mirrored))) put(mirrored, lot);
  });
  // the road's pieces, a tile each (road-pieces.js)
  Object.entries({ ...getRoadPieceVariants() }).concat(ROAD_PLAIN_KEYS.map((key) => [key, []])).forEach(([key, variants]) => {
    [null, ...variants].forEach((variant) => put(getRoadPiecePath(key, variant), { cols: 1, rows: 1, scale: 1 }));
  });
  lotsCache = lots;
  return lots;
}

// What a staged day picture ships as, or null when it does not stand on a lot: the width of each level,
// how big to draw it first (2^exponent of its staged canvas), and the region of that canvas the levels cover.
function getEntryLod(logicalPath, entry) {
  const lot = getBuildingPictureLots().get(logicalPath);
  if (!lot || !(entry?.contentWidth > 0) || !entry.padding) return null;
  const widths = scale.getLodPictureWidths(lot.cols, lot.rows, lot.scale);
  const longest = Math.max(entry.sourceWidth, entry.sourceHeight);
  const sourceWidth = entry.contentWidth * longest / Math.min(longest, entry.maxDimension || longest);
  const near = sourceWidth >= widths.mid * scale.LOD_NEAR_MIN_GAIN;
  const top = near ? widths.near : widths.mid;
  const exponent = Math.max(0, Math.ceil(Math.log2(Math.min(top, sourceWidth) / entry.contentWidth) - 1e-9));
  const straight = entry.contentHeight * top / entry.contentWidth;
  const over = 2 ** Math.ceil(Math.log2(straight) - 1e-9);
  const height = straight <= over / 2 * scale.LOD_HEIGHT_SLACK ? over / 2 : over;
  const contentHeight = Math.max(1, Math.min(height, Math.round(straight)));
  const regionHeight = entry.contentHeight * height / contentHeight;
  return {
    lot, widths, near, exponent, top: { width: top, height, contentHeight },
    region: { x: entry.padding.left, y: entry.padding.top + entry.contentHeight - regionHeight, w: entry.contentWidth, h: regionHeight },
  };
}

const rawOf = (info) => ({ raw: { width: info.width, height: info.height, channels: 4, premultiplied: false } });

// The staged entry as if its canvas were 2^exponent the size (for what is worked out in its pixels).
function scaleStagedEntry(entry, exponent) {
  const k = 2 ** exponent;
  const times = (o) => o && Object.fromEntries(Object.entries(o).map(([key, v]) => [key, v * k]));
  const longest = Math.max(entry.sourceWidth, entry.sourceHeight);
  return { ...entry, outputWidth: entry.outputWidth * k, outputHeight: entry.outputHeight * k,
    maxDimension: Math.min(longest, entry.maxDimension || longest) * k,
    trim: times(entry.trim), padding: times(entry.padding) };
}

function halve(data, info, width, height) {
  if (info.width === width && info.height === height) return Promise.resolve({ data, width, height });
  return sharp(data, rawOf(info)).resize(width, height, { fit: 'fill', kernel: 'lanczos3' }).raw()
    .toBuffer().then((out) => ({ data: out, width, height }));
}

// A source picture on its staged canvas at 2^exponent (0 or more): { data, width, height } (straight RGBA).
async function renderStagedLevel(source, entry, exponent = 0) {
  const k = 2 ** exponent;
  const input = Buffer.isBuffer(source) ? source : fs.readFileSync(source);
  const decoded = await sharp(input, { animated: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const longest = Math.max(decoded.info.width, decoded.info.height);
  const target = Math.round(Math.min(longest, entry.maxDimension || longest) * k);
  let pipeline = sharp(decoded.data, rawOf(decoded.info));
  if (target !== longest) pipeline = pipeline.resize({ width: target, height: target, fit: 'inside' });
  const art = await pipeline.raw().toBuffer({ resolveWithObject: true });
  const W = entry.outputWidth * k, H = entry.outputHeight * k;
  const left = Math.round(((entry.padding?.left || 0) - (entry.trim?.left || 0)) * k);
  const top = Math.round(((entry.padding?.top || 0) - (entry.trim?.top || 0)) * k);
  const canvas = Buffer.alloc(W * H * 4);
  const x0 = Math.max(0, left), x1 = Math.min(W, left + art.info.width);
  for (let y = Math.max(0, top); y < Math.min(H, top + art.info.height); y += 1) {
    const from = ((y - top) * art.info.width + (x0 - left)) * 4;
    art.data.copy(canvas, (y * W + x0) * 4, from, from + Math.max(0, x1 - x0) * 4);
  }
  return { data: canvas, width: W, height: H };
}

const resizeRaw = (picture, width, height) => (picture.width === width && picture.height === height ? Promise.resolve(picture)
  : sharp(picture.data, rawOf(picture)).resize(width, height, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer()
    .then((data) => ({ data, width, height })));

// Every level of a picture as WebP, from a drawing of its staged canvas at 2^plan.exponent:
// { far|mid|near: { data, width, height } }; near only where the source has more to show than mid.
async function encodeLevels(picture, plan, entry) {
  const k = 2 ** plan.exponent;
  const { width, height, contentHeight } = plan.top;
  const content = await sharp(picture.data, rawOf(picture)).extract({ left: entry.padding.left * k, top: entry.padding.top * k,
    width: entry.contentWidth * k, height: entry.contentHeight * k }).raw().toBuffer();
  const fitted = await resizeRaw({ data: content, width: entry.contentWidth * k, height: entry.contentHeight * k }, width, contentHeight);
  const top = { data: Buffer.concat([Buffer.alloc(width * (height - contentHeight) * 4), fitted.data]), width, height };
  const out = {};
  for (const tier of scale.LOD_TIERS) {
    if (tier === 'near' && !plan.near) continue;
    const s = plan.widths[tier] / width;
    const level = await resizeRaw(top, plan.widths[tier], Math.max(1, height * s));
    const data = await sharp(level.data, rawOf(level)).webp(tier === 'near' ? NEAR_WEBP : LOSSLESS_WEBP).toBuffer();
    out[tier] = { data, width: level.width, height: level.height };
  }
  return out;
}

// where a level of a staged picture is kept, beside the mid one
function lodLevelPath(packagedPath, tier) {
  return tier === 'mid' ? packagedPath : packagedPath.replace(/\.webp$/, `__lod${tier}.webp`);
}

// Write the levels under `root` and describe them for the manifest.
function writeLevels(root, packagedPath, levels) {
  const lod = {};
  Object.entries(levels).forEach(([tier, level]) => {
    const file = lodLevelPath(packagedPath, tier);
    const target = path.join(root, ...file.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, level.data);
    lod[tier] = { path: file, width: level.width, height: level.height };
  });
  return lod;
}

module.exports = { LOD_ART_VERSION, NEAR_WEBP, LOSSLESS_WEBP, getBuildingPictureLots, getEntryLod, scaleStagedEntry,
  renderStagedLevel, encodeLevels, lodLevelPath, writeLevels };
