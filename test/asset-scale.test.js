// One scale and one sharpness for the whole city (asset-scale.js, docs/scale-zoom-texture-plan.md).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const scale = require('../asset-scale.js');
const lodArt = require('../scripts/lod-art.js');

test('a lot sets the width of its building\'s picture at L, M and H', () => {
  const widths = (c, r) => { const w = scale.getLodPictureWidths(c, r); return [w.far, w.mid, w.near]; };
  const table = {
    '1x1': [32, 128, 256], '2x2': [64, 256, 512], '3x3': [64, 256, 512], '4x4': [128, 512, 1024], '5x5': [128, 512, 1024],
    '6x6': [128, 512, 1024], '8x8': [256, 1024, 2048], '9x9': [256, 1024, 2048], '12x12': [256, 1024, 2048],
    '6x5': [128, 512, 1024], '12x4': [256, 1024, 2048], '20x4': [256, 1024, 2048],
  };
  Object.entries(table).forEach(([lot, expected]) => assert.deepEqual(widths(...lot.split('x').map(Number)), expected, lot));
  for (let n = 2; n <= 24; n += 1) {
    const { mid } = scale.getLodPictureWidths(n - 1, 1);
    const density = mid / (n * 50);
    assert.ok(density >= 0.85 && density < 1.7, `${n}: ${density}`);
  }
  assert.equal(scale.ASSET_SCALE.metresPerTile, 20);
});

test('the view picks the level, and does not flicker on the line between two', () => {
  const pick = scale.getLodTierForView;
  assert.equal(pick(0.2), 'far');
  assert.equal(pick(0.5), 'mid');
  assert.equal(pick(1), 'mid');
  assert.equal(pick(2), 'near');
  assert.equal(pick(scale.LOD_TIER_LIMITS.far * 1.05, 'far'), 'far');
  assert.equal(pick(scale.LOD_TIER_LIMITS.far * 1.05, 'mid'), 'mid');
  assert.equal(pick(scale.LOD_TIER_LIMITS.mid * 0.95, 'near'), 'near');
  assert.equal(pick(scale.LOD_TIER_LIMITS.mid * 0.95, 'mid'), 'mid');
});

// Source art drawn too small for its lot, to be drawn again. Take a name off when it is; never add one:
// new art is drawn at least as wide as its lot's M (better its H).
const TO_BE_REDRAWN = new Set([
  'Models/commercial/9x9/commercialBuilding9-01-UH.png',
]);

const GROUND_CORNERS = vm.runInNewContext(`${read('constants.js')}\nBUILDING_GROUND_CORNERS`);

test('every building picture stands on a known lot, and its art is sharp enough for M', async () => {
  const lots = lodArt.getBuildingPictureLots();
  assert.ok(lots.size >= 360, String(lots.size));
  const thin = [];
  await Promise.all([...lots].map(async ([file, lot]) => {
    const source = path.join(ROOT, file);
    assert.ok(fs.existsSync(source), file);
    const { info } = await sharp(source).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).toBuffer({ resolveWithObject: true });
    const { mid } = scale.getLodPictureWidths(lot.cols, lot.rows, lot.scale);
    // a slice of a landmark (landmark-lots.js), or a layer of a port's module (port-estate-city.js), may show only a corner of its
    // lot: the lot's own width in the picture is what counts
    const corners = /^Models\/(specialSites\/lots|containerPort\/estate)\//.test(file) && GROUND_CORNERS[file];
    const width = corners ? Math.max(info.width, corners.right[0] - corners.left[0]) : info.width;
    const small = width < mid * 0.9;
    if (small && !TO_BE_REDRAWN.has(file)) thin.push(`${file}: ${info.width} px wide for a ${lot.cols}x${lot.rows} lot, which needs ${mid}`);
    if (!small && TO_BE_REDRAWN.has(file)) thin.push(`${file} is big enough now: take it off the list`);
  }));
  assert.deepEqual(thin, []);
});

// a staged canvas: a 60 x 90 block of colour standing on the bottom of 128 x 128
function sampleEntry() {
  return { sourceWidth: 240, sourceHeight: 400, maxDimension: 120, outputWidth: 128, outputHeight: 128,
    contentWidth: 60, contentHeight: 90, trim: { left: 6, top: 25 }, padding: { left: 34, top: 38, right: 34, bottom: 0 } };
}

test('the levels hold the content edge to edge, and say where on the staged canvas it is', async () => {
  const entry = { ...sampleEntry(), sourceWidth: 240, sourceHeight: 400, maxDimension: 120 };
  const lots = lodArt.getBuildingPictureLots();
  const logical = [...lots].find(([, lot]) => lot.cols === 1 && lot.rows === 1)[0];
  const plan = lodArt.getEntryLod(logical, entry);
  assert.deepEqual(plan.widths, { far: 32, mid: 128, near: 256 });
  assert.equal(plan.near, true, 'its source is 200 px wide: more than M has');
  const k = 2 ** plan.exponent;
  const W = entry.outputWidth * k, H = entry.outputHeight * k;
  const data = Buffer.alloc(W * H * 4);
  for (let y = 38 * k; y < H; y += 1) for (let x = 34 * k; x < 94 * k; x += 1) data.set([200, 100, 50, 255], (y * W + x) * 4);
  const levels = await lodArt.encodeLevels({ data, width: W, height: H }, plan, entry);
  assert.deepEqual(Object.keys(levels), ['far', 'mid', 'near']);
  for (const [tier, level] of Object.entries(levels)) {
    assert.equal(level.width, plan.widths[tier]);
    assert.equal(Math.log2(level.height) % 1, 0);
    const out = await sharp(level.data).ensureAlpha().raw().toBuffer();
    const alpha = (x, y) => out[(y * level.width + x) * 4 + 3];
    assert.ok(alpha(0, level.height - 1) > 250 && alpha(level.width - 1, level.height - 1) > 250, `${tier}: edge to edge on the bottom row`);
    // the content's top is where the region puts it
    const top = (38 - plan.region.y) / plan.region.h * level.height;
    assert.ok(alpha(level.width >> 1, Math.min(level.height - 1, Math.ceil(top) + 1)) > 200, `${tier}: content from its top`);
    if (top > 3) assert.ok(alpha(level.width >> 1, Math.floor(top) - 3) < 20, `${tier}: clear above it`);
  }
  assert.equal(plan.region.x, 34);
  assert.equal(plan.region.w, 60);
  assert.ok(Math.abs(plan.region.y + plan.region.h - 128) < 1e-9, 'on the canvas\'s bottom');
});

test('the game keeps a building the size of its staged canvas whatever level it holds', () => {
  const context = vm.createContext({ document: {}, performance, ...scale, Map, Set });
  vm.runInContext(read('asset-lod.js'), context);
  const calls = [];
  const frame = { setSize: (...a) => calls.push(['size', ...a]), setTrim: (...a) => calls.push(['trim', ...a]) };
  const source = { width: 256, height: 512, image: { naturalWidth: 256 }, renderer: { gl: {} } };
  context.texture = { source: [source], get: () => frame };
  context.entry = { outputWidth: 512, outputHeight: 512, lodRegion: { x: 130, y: 12, w: 250, h: 500 }, lod: { mid: {} } };
  vm.runInContext("fitLodTexture(texture, entry, 'mid')", context);
  assert.deepEqual(calls, [['size', 250, 500], ['trim', 512, 512, 130, 12, 250, 500]]);
  assert.deepEqual([frame.width, frame.height], [512, 512]);
  assert.deepEqual([source.image.width, source.image.height], [512, 512], 'the picture answers with the canvas\'s size');
  assert.equal(source.hsHeldBytes, 256 * 512 * 4 * (4 / 3), 'and the memory with what it holds');
  assert.equal(vm.runInContext("resolveLodTier(entry, 'near')", context), 'mid', 'no near picture: mid');
});

test('the browser loads the rule before the pictures, and changes them after the view is culled', () => {
  const html = read('index.html');
  const at = (file) => html.indexOf(`src="${file}"`);
  assert.ok(at('asset-scale.js') > 0 && at('asset-scale.js') < at('gpu-texture-compression.js'));
  assert.ok(at('gpu-texture-compression.js') < at('asset-lod.js') && at('asset-lod.js') < at('model-assets.js'));
  assert.match(read('main.js'), /updateTerrainViewportCulling\(this\);\n(?:[^\n]*\n){2}\s+if \(typeof updateBuildingLod === 'function'\) updateBuildingLod\(this\);/);
});
