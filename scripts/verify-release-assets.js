#!/usr/bin/env node

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const lodArt = require('./lod-art.js');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_ROOT = path.join(ROOT, 'Models');
const STAGE_ROOT = path.join(ROOT, '.data', 'package-assets', 'Models');
const MANIFEST_PATH = path.join(STAGE_ROOT, 'model-assets.json');
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

function walk(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(root, entry.name);
    return entry.isDirectory() ? walk(absolutePath) : [absolutePath];
  });
}

function portable(value) {
  return value.split(path.sep).join('/');
}

function isPowerOfTwo(value) {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

function findVisiblePixelDifference(actual, expected) {
  if (actual.length !== expected.length) return { reason: 'buffer length', offset: -1 };
  for (let offset = 0; offset < actual.length; offset += 4) {
    if (actual[offset + 3] !== expected[offset + 3]) {
      return { reason: 'alpha', offset };
    }
    // libwebp may normalize hidden RGB values where alpha is exactly zero.
    // Those values cannot affect rendering, including Phaser's premultiplied
    // texture upload. Every visible RGB channel must remain bit-exact.
    if (expected[offset + 3] === 0) continue;
    for (let channel = 0; channel < 3; channel++) {
      if (actual[offset + channel] !== expected[offset + channel]) {
        return { reason: `RGB channel ${channel}`, offset };
      }
    }
  }
  return null;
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
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= threshold) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      bottomY = y;
      count++;
      xTotal += x;
      rowMinX = Math.min(rowMinX, x);
    }
    if (count > 0) rows.push({ y, count, xTotal, minX: rowMinX });
  }
  if (bottomY < 0) return null;
  const maxCount = Math.max(...rows.map((row) => row.count));
  const baseThreshold = Math.max(6, Math.floor(maxCount * 0.08));
  const stableBaseY = rows.filter((row) => row.count >= baseThreshold).at(-1)?.y ?? bottomY;
  const baseRows = rows.filter((row) => (
    row.y >= stableBaseY - 3 && row.y <= stableBaseY && row.count >= baseThreshold
  ));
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

// A building's picture comes at the sizes its lot is given (asset-scale.js), each the whole of the
// region of the staged canvas the manifest says, its content edge to edge and on the bottom row.
async function verifyLevels(logicalPath, entry, plan) {
  assert.ok(plan, `${logicalPath} ships in sizes but stands on no lot`);
  assert.deepEqual(entry.lodRegion, plan.region, `${logicalPath}: the region its sizes cover`);
  assert.deepEqual(Object.keys(entry.lod).sort(), plan.near ? ['far', 'mid', 'near'] : ['far', 'mid'], `${logicalPath}: its sizes`);
  assert.equal(entry.lod.mid.path, entry.packagedPath, `${logicalPath}: the ordinary picture is the mid one`);
  for (const [tier, level] of Object.entries(entry.lod)) {
    const file = path.join(ROOT, '.data', 'package-assets', ...level.path.split('/'));
    assert.ok(fs.existsSync(file), `missing ${tier} picture of ${logicalPath}`);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, plan.widths[tier], `${logicalPath}: ${tier} width for a ${plan.lot.cols}x${plan.lot.rows} lot`);
    assert.equal(info.height, plan.top.height * plan.widths[tier] / plan.top.width, `${logicalPath}: ${tier} height`);
    assert.deepEqual([info.width, info.height], [level.width, level.height]);
    assert.ok(isPowerOfTwo(info.width) && isPowerOfTwo(info.height), `${logicalPath}: ${tier} is not mipmap-safe`);
    if (tier === 'far') continue;
    const box = findGeometry(data, info.width, info.height, 0);
    // (the region is in the staged canvas's whole pixels, up to eight of an H's; and a crane's outermost rope is fainter than one of them)
    const slack = Math.max(3, Math.ceil(info.width / 100));
    if (logicalPath.startsWith('Models/roads/')) {
      // a piece of road is drawn in its tile's frame, not up to its own edges: it must sit in the frame as it was drawn
      const drawn = await sharp(path.join(ROOT, ...logicalPath.split('/'))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const source = findGeometry(drawn.data, drawn.info.width, drawn.info.height, 0); const k = info.width / drawn.info.width;
      assert.equal(info.height, Math.round(drawn.info.height * k), `${logicalPath}: ${tier} is not the whole frame`);
      assert.ok(box && source && ['minX', 'maxX', 'bottomY'].every((edge) => Math.abs(box[edge] + .5 - (source[edge] + .5) * k) <= 2), `${logicalPath}: ${tier} moved in its frame`);
      continue;
    }
    assert.ok(box && box.minX <= slack && box.maxX >= info.width - 1 - slack && box.bottomY >= info.height - 1 - slack,
      `${logicalPath}: ${tier} does not fill its width`);
  }
}

async function verify() {
  assert.ok(fs.existsSync(MANIFEST_PATH), 'release model manifest is missing; run prepare:release-assets');
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  assert.ok(manifest.version && manifest.entries, 'release model manifest is invalid');
  assert.equal(manifest.settings?.defringe, 'none-source-preserved', 'release pipeline must preserve source edge pixels');
  assert.equal(manifest.settings?.alphaResize, 'premultiplied', 'alpha-safe resize must be recorded');
  assert.equal(manifest.settings?.webpMode, 'lossless', 'lossless WebP mode must be recorded');
  assert.equal(
    manifest.settings?.mipmapLayout,
    'power-of-two-bottom-center',
    'power-of-two mipmap layout must be recorded',
  );

  const sourceLogicalPaths = walk(SOURCE_ROOT)
    .filter((filePath) => IMAGE_EXTENSIONS.has(path.extname(filePath).toLowerCase()))
    .map((filePath) => `Models/${portable(path.relative(SOURCE_ROOT, filePath))}`)
    .sort();
  // Night variants are derived by scripts/bake-night-textures.js from the staged
  // day texture, so they have no source image of their own. They are checked
  // separately below against the day entry they came from.
  const isNightVariant = (p) => /__night(half|deep|lamps|christmas)?\.png$/.test(p);
  const manifestLogicalPaths = Object.keys(manifest.entries).filter((p) => !isNightVariant(p)).sort();
  assert.deepStrictEqual(manifestLogicalPaths, sourceLogicalPaths, 'manifest must exactly match source images');

  const nightEntries = Object.entries(manifest.entries).filter(([p]) => isNightVariant(p));
  // The runtime picks one of the three per building (getBuildingNightVariant),
  // so a model that has any night art must have all of it.
  const nightVariantsByDay = new Map();
  for (const [logicalPath, entry] of nightEntries) {
    const dayLogical = logicalPath.replace(/__night(half|deep|lamps|christmas)?\.png$/, '.png');
    const day = manifest.entries[dayLogical];
    assert.ok(day, `${logicalPath} has no day counterpart`);
    if (day.lod) {
      assert.deepEqual([entry.outputWidth, entry.outputHeight], [day.outputWidth, day.outputHeight], `${logicalPath}: its day canvas`);
      assert.deepEqual(entry.lodRegion, day.lodRegion, `${logicalPath}: its day region`);
      for (const [tier, level] of Object.entries(day.lod)) {
        const mine = entry.lod?.[tier];
        assert.ok(mine && mine.width === level.width && mine.height === level.height, `${logicalPath}: ${tier} must match its day art's`);
        const size = await sharp(path.join(ROOT, '.data', 'package-assets', ...mine.path.split('/'))).metadata();
        assert.deepEqual([size.width, size.height], [mine.width, mine.height], `${logicalPath}: ${tier} picture`);
      }
    }
    const set = nightVariantsByDay.get(dayLogical) || new Set();
    set.add(logicalPath.slice(dayLogical.length - 4, -4));
    nightVariantsByDay.set(dayLogical, set);
    const stagedPath = path.join(ROOT, '.data', 'package-assets', ...entry.packagedPath.split('/'));
    assert.ok(fs.existsSync(stagedPath), `missing staged night output for ${logicalPath}`);
    const meta = await sharp(stagedPath).metadata();
    // A night variant must be pixel-aligned with its day texture, or the
    // calibrated window positions land in the wrong place.
    // (it may ship scaled down - entry.nightScale - as long as it is the whole day canvas, scaled)
    if (day.lod) continue;
    const nightScale = Number(entry.nightScale) || 1;
    assert.equal(meta.width, Math.max(1, Math.round(day.outputWidth * nightScale)), `${logicalPath} width must match its day texture`);
    assert.equal(meta.height, Math.max(1, Math.round(day.outputHeight * nightScale)), `${logicalPath} height must match its day texture`);
  }
  // (a bake that failed part of the way leaves the manifest without them: every building with a painted night has its art)
  const stagedByName = new Map(manifestLogicalPaths.map((p) => [path.posix.basename(p).replace(/\.[^.]+$/, ''), p]));
  for (const slug of require('./painted-night.js').findPaintedNightSources(ROOT).keys()) {
    const day = stagedByName.get(slug);
    assert.ok(day && nightVariantsByDay.has(day.replace(/\.[^.]+$/, '.png')), `${slug} has no night art: run npm run bake:night-textures`);
  }
  for (const [dayLogical, variants] of nightVariantsByDay) {
    // __nightchristmas is extra: only the models with calibrated Christmas walls have it
    assert.deepStrictEqual(
      [...variants].filter((v) => v !== '__nightchristmas').sort(),
      require('./painted-night.js').hasOneNight(path.posix.basename(dayLogical)) ? ['__night'] : ['__night', '__nightdeep', '__nighthalf', '__nightlamps'],
      `${dayLogical} must ship all its night variants`,
    );
  }

  const stagedFiles = walk(STAGE_ROOT);
  stagedFiles.forEach((filePath) => {
    const relative = portable(path.relative(STAGE_ROOT, filePath));
    assert.ok(
      relative === 'model-assets.json' || path.extname(relative).toLowerCase() === '.webp',
      `unexpected staged file: ${relative}`,
    );
  });

  let maximumAnchorError = 0;
  let mipmapEligibleCount = 0;
  for (const [logicalPath, entry] of Object.entries(manifest.entries)) {
    if (isNightVariant(logicalPath)) continue; // checked above
    assert.equal(path.extname(entry.packagedPath).toLowerCase(), '.webp', `${logicalPath} is not mapped to WebP`);
    const stagedPath = path.join(ROOT, '.data', 'package-assets', ...entry.packagedPath.split('/'));
    assert.ok(fs.existsSync(stagedPath), `missing staged output for ${logicalPath}`);
    const plan = lodArt.getEntryLod(logicalPath, entry);
    if (entry.lod || plan) {
      await verifyLevels(logicalPath, entry, plan);
      mipmapEligibleCount++;
      continue;
    }
    const decoded = await sharp(stagedPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(decoded.info.format, 'raw');
    assert.equal(decoded.info.width, entry.outputWidth, `${logicalPath} width mismatch`);
    assert.equal(decoded.info.height, entry.outputHeight, `${logicalPath} height mismatch`);
    assert.ok(isPowerOfTwo(decoded.info.width), `${logicalPath} width is not mipmap-safe: ${decoded.info.width}`);
    assert.ok(isPowerOfTwo(decoded.info.height), `${logicalPath} height is not mipmap-safe: ${decoded.info.height}`);
    assert.equal(entry.mipmapEligible, true, `${logicalPath} is not marked mipmap eligible`);
    mipmapEligibleCount++;

    const padding = entry.padding;
    assert.ok(padding && ['left', 'top', 'right', 'bottom'].every((key) => (
      Number.isInteger(padding[key]) && padding[key] >= 0
    )), `${logicalPath} has invalid transparent padding`);
    assert.equal(entry.contentWidth + padding.left + padding.right, entry.outputWidth, `${logicalPath} padded width mismatch`);
    assert.equal(entry.contentHeight + padding.top + padding.bottom, entry.outputHeight, `${logicalPath} padded height mismatch`);
    assert.equal(padding.bottom, 0, `${logicalPath} must remain bottom-aligned`);

    const sourcePath = path.join(ROOT, ...logicalPath.split('/'));
    const source = await sharp(sourcePath, { animated: false })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    // Straight alpha, as the pipeline declares it (see prepare-release-assets.js rawInput).
    const rawInput = (info) => ({ raw: { width: info.width, height: info.height, channels: info.channels ?? 4, premultiplied: false } });
    let expectedPipeline = sharp(source.data, rawInput(source.info));
    // Landmark folders are capped larger than the baseline, recorded per entry.
    const entryMaxDimension = entry.maxDimension ?? manifest.settings.maxDimension;
    if (source.info.width > entryMaxDimension || source.info.height > entryMaxDimension) {
      expectedPipeline = expectedPipeline.resize({
        width: entryMaxDimension,
        height: entryMaxDimension,
        fit: 'inside',
        withoutEnlargement: true,
      });
    }
    const resized = await expectedPipeline.raw().toBuffer({ resolveWithObject: true });
    const expected = await sharp(resized.data, rawInput(resized.info))
      .extract(entry.trim)
      .extend({
        left: padding.left,
        top: padding.top,
        right: padding.right,
        bottom: padding.bottom,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .raw()
      .toBuffer();
    const pixelDifference = findVisiblePixelDifference(decoded.data, expected);
    assert.equal(
      pixelDifference,
      null,
      `${logicalPath} lossless WebP visible pixels differ at byte ${pixelDifference?.offset} (${pixelDifference?.reason})`,
    );

    const decodedGeometry = findGeometry(decoded.data, decoded.info.width, decoded.info.height);
    assert.equal(entry.defringe?.algorithm, 'none-source-preserved', `${logicalPath} unexpectedly applies defringe`);
    assert.equal(entry.defringe?.passes?.length, 0, `${logicalPath} unexpectedly records a defringe pass`);
    assert.equal(entry.defringe?.changedPixels, 0, `${logicalPath} unexpectedly changes edge pixels`);
    if (entry.geometry && decodedGeometry) {
      const errors = [
        Math.abs(decodedGeometry.bottomY - entry.geometry.bottomY),
        Math.abs(decodedGeometry.stableBaseY - entry.geometry.stableBaseY),
        Math.abs(decodedGeometry.bottomX - entry.geometry.bottomX),
        Math.abs(decodedGeometry.lowestCornerX - entry.geometry.lowestCornerX),
      ];
      maximumAnchorError = Math.max(maximumAnchorError, ...errors);
    }
  }
  assert.ok(maximumAnchorError <= 1, `maximum PNG/WebP anchor error is ${maximumAnchorError.toFixed(2)}px`);
  // totals.files counts the source-derived entries only; night variants are
  // added afterwards by the bake step and verified separately above.
  assert.equal(mipmapEligibleCount, manifest.totals.files, 'not every staged model is mipmap eligible');
  const christmasCount = nightEntries.filter(([p]) => p.endsWith('__nightchristmas.png')).length;
  // (a port works all night: one night picture a module, painted-night.js)
  const oneNight = [...nightVariantsByDay.keys()].filter((p) => require('./painted-night.js').hasOneNight(path.posix.basename(p).replace(/\.[^.]+$/, ''))).length;
  assert.equal(nightEntries.length - christmasCount, nightVariantsByDay.size * 4 - oneNight * 3, 'night variants must come in evening/half/deep/lamps sets');

  const registrySources = ['constants.js', 'main.js'];
  const referencedModels = new Set(registrySources.flatMap((fileName) => {
    const source = fs.readFileSync(path.join(ROOT, fileName), 'utf8');
    return [...source.matchAll(/Models\/[A-Za-z0-9_./ -]+\.(?:png|jpe?g)/gi)].map((match) => match[0]);
  }));
  referencedModels.forEach((logicalPath) => {
    assert.ok(manifest.entries[logicalPath], `fixed registry path is absent from manifest: ${logicalPath}`);
  });

  const ratio = manifest.totals.outputBytes / manifest.totals.sourceBytes;
  assert.ok(ratio <= 0.80, `lossless model package ratio ${(ratio * 100).toFixed(1)}% exceeds 80% target`);
  const toMiB = (bytes) => (bytes / 1024 / 1024).toFixed(1);
  console.log(`Verified ${manifest.totals.files} lossless WebP assets; ${toMiB(manifest.totals.sourceBytes)} MiB -> ${toMiB(manifest.totals.outputBytes)} MiB; ${mipmapEligibleCount} mipmap-safe textures; max anchor error ${maximumAnchorError.toFixed(2)}px`);
}

verify().catch((error) => {
  console.error('Release asset audit failed:', error.message);
  process.exitCode = 1;
});
