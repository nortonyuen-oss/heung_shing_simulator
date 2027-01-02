#!/usr/bin/env node
// Bake a night variant of every building model that has a calibrated light
// profile: dark facade, lit windows, lamp pools.
//
// WHY OFFLINE
// Night render cost is ~0.34ms per visible additive object and is essentially
// independent of what is drawn into it - measured on one fixed dense view, 400
// glow objects rendered in 165ms and 48 in 46ms with the same drawn geometry.
// The only way to reach zero is to have no extra object at all, which means the
// glow has to be pixels in the building's own texture.
//
// RUNS AFTER prepare-release-assets.js, ON THE STAGED TEXTURES
// The calibrator ran against the texture the game actually shows, which is the
// packaged one: prepare-release-assets trims each source to its alpha bounds and
// re-pads it to a power of two. Baking onto the raw PNG puts the same 0..1
// coordinates somewhere else entirely - windows land visibly off the real ones.
// So this reads the staged WebP, writes its night variants beside it, and adds
// manifest entries for them.
//
// HOW THE GLOW IS DRAWN
// Not by painting solid quads. The source art already draws windows, and the
// calibrated grid does not line up with them, so painted quads read as white
// bands smeared down the facade. Instead each lit cell is used as a MASK and the
// artwork underneath it is brightened and pushed warm - so what lights up is the
// real window in the art, keeping frames, mullions and balconies intact.
//
// Contrast comes from darkening the facade, not from raw brightness: the window
// pixels are already bright, so a brightness multiplier saturates almost
// immediately. DIM and WARM_MIX are the knobs that matter.
//
// A MODEL WITH PAINTED NIGHT ART (scripts/painted-night.js)
// needs no profile: its night picture (in PAINTED_NIGHT_DIRS, named as the day art) gives the lights,
// laid over the same night facade, in the same four variants. It wins over a profile of the same art.
//
// WORKFLOW FOR A MODEL THAT IS NOT CALIBRATED YET
// Nothing here touches it: with no profile there is no baked art, and
// building-lighting.js falls back to its live glow (one dim street lamp from
// BUILDING_LIGHT_MINIMAL_PROFILE), subject to the camera LOD. Calibrate it in
// game, then re-run `npm run prepare:release-assets` to bake it in. While the
// calibrator is open the live glow is used even for already-baked models, so
// edits are visible instead of being hidden behind stale baked art.
//
//   node scripts/bake-night-textures.js                  # write __night.webp next to sources
//   BAKE_SAMPLES=slug1,slug2 node scripts/...            # PNG samples to .data/night-samples
//   BAKE_DIM=0.65 BAKE_WARM_MIX=0.85 node scripts/...    # stronger, moodier

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { normalizeChristmasWalls, compositeChristmasWall } = require('../christmas-wall.js');
const { DatabaseSync } = require('node:sqlite');
const vm = require('node:vm');
const paintedNight = require('./painted-night.js');
const lodArt = require('./lod-art.js');

const ROOT = path.resolve(__dirname, '..');
const bl = require(path.join(ROOT, 'building-lighting.js'));

// Facade darkening baked into the texture. Buildings using a baked night
// texture set `skipNightTint` so main.js does not darken them a second time.
// Deliberately deeper than the runtime building tint (~0.18): lit windows can
// only reach 255, so the wall has to come down for the contrast to exist.
const DIM = Number(process.env.BAKE_DIM || 0.55);
const DIM_TINT = [0x8f, 0x99, 0xb0];
// Lit-window treatment. BOOST saturates quickly because window pixels start
// bright; WARM_MIX is what actually separates a lit window from a grey one.
const BOOST = Number(process.env.BAKE_BOOST || 3.0);
const WARM_MIX = Number(process.env.BAKE_WARM_MIX || 0.70);
const HALO_RADIUS = Number(process.env.BAKE_HALO_RADIUS || 3.2);
const HALO_ALPHA = Number(process.env.BAKE_HALO_ALPHA || 0.55);
// The lit-window colour is the profile's own class colour, the same one the
// live glow uses (BUILDING_LIGHT_CLASS_COLOR): homes are warm, offices are a
// cool white, industry amber, services pale blue. Baking one fixed warm tone
// turned every calibrated office block yellow.
function lightColor(profile) {
  const rgb = Number.isFinite(profile?.color) ? profile.color : 0xffcf87;
  return [(rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff];
}
// The halo is the same hue, lifted toward white so the bloom reads as light
// spilling rather than as a coloured wash.
function haloColor(profile) {
  return lightColor(profile).map((c) => Math.round(c + (255 - c) * 0.25));
}
const LAMP_ALPHA = Number(process.env.BAKE_LAMP_ALPHA || 1);
// A calibrated lamp point is the lamp HEAD (the top of a post or pillar lamp, a
// sign's spotlight), and r its reach. It is drawn as a light, not a disc:
//  - the head: a small hot core with a soft bloom, falling off smoothly;
//  - the pool it throws: an isometric ellipse (2:1, lying on the ground) a
//    little below the head, which brightens and warms the art underneath -
//    paving, grass and walls read as lit - instead of pasting colour over it.
// Every falloff is continuous, so there are no rings.
const LAMP_POOL_DROP = Number(process.env.BAKE_LAMP_POOL_DROP || 0.45);   // pool centre below the head, in r
const LAMP_POOL_GAIN = Number(process.env.BAKE_LAMP_POOL_GAIN || 1.5);    // brightening of the lit art
const LAMP_POOL_HAZE = Number(process.env.BAKE_LAMP_POOL_HAZE || 0.1);    // light in the air over it
const LAMP_HEAD_CORE = Number(process.env.BAKE_LAMP_HEAD_CORE || 0.07);   // core radius, in r
const LAMP_HEAD_BLOOM = Number(process.env.BAKE_LAMP_HEAD_BLOOM || 0.28); // bloom radius, in r
const LAMP_POOL_COLOR = [0xff, 0xc4, 0x82]; // sodium/warm LED on the ground
const LAMP_HEAD_COLOR = [0xff, 0xf0, 0xd2];
// Fraction of a lamp pool allowed to fall outside the model before the lamp is
// dropped rather than baked with its glow clipped off.
const LAMP_SPILL_TOLERANCE = Number(process.env.BAKE_LAMP_SPILL || 0.10);
// Four tiers of night. Evening is the busy one; half-lit is exactly half of
// peak in every class, worn on the way up at dusk and on the way down after
// 23:00; deep night has far fewer lit windows (the schedule in
// building-lighting.js already thins them) and a darker facade; lamps-only is
// the deep facade with no lit windows at all, just the street lamps - the
// building has gone to bed. Which of the four a building wears at a given
// minute is decided per building at runtime (getBuildingNightVariant,
// building-lighting.js), so the city lights up and settles down block by
// block rather than all at once.
const VARIANTS = [
  { suffix: '__night', bucket: 'eveningPeak', dim: Number(process.env.BAKE_DIM || 0.55), windows: true },
  { suffix: '__nighthalf', bucket: 'halfPeak', dim: Number(process.env.BAKE_DIM || 0.55), windows: true },
  { suffix: '__nightdeep', bucket: 'deepNight', dim: Number(process.env.BAKE_DIM_DEEP || 0.68), windows: true },
  { suffix: '__nightlamps', bucket: 'deepNight', dim: Number(process.env.BAKE_DIM_DEEP || 0.68), windows: false },
];
const SAMPLE_DIR = path.join(ROOT, '.data', 'night-samples');
const STAGE_ROOT = path.join(ROOT, '.data', 'package-assets');

// A night picture ships at the same three sizes as its day art (asset-scale.js). The bake runs once, on
// the staged canvas drawn big enough for its H - the calibrated windows are fractions of the canvas, the same at any size -
// and the levels are made from that. The manifest keeps the day canvas's size for the night art too.
async function stageNight(manifest, day, logicalPath, suffix, hash, picture) {
  const nightLogical = logicalPath.replace(/\.[^.]+$/, `${suffix}.png`);
  const packagedPath = day.packagedPath.replace(/\.webp$/, `${suffix}.webp`);
  const entry = { logicalPath: nightLogical, packagedPath, hash, outputWidth: day.outputWidth, outputHeight: day.outputHeight, nightScale: 1 };
  if (day.lod) {
    const levels = await lodArt.encodeLevels(picture, lodArt.getEntryLod(logicalPath, day), day);
    entry.lodRegion = day.lodRegion;
    entry.lod = lodArt.writeLevels(STAGE_ROOT, packagedPath, levels);
  } else {
    await sharp(picture.data, { raw: { width: picture.width, height: picture.height, channels: 4, premultiplied: false } })
      .webp({ lossless: true }).toFile(path.join(STAGE_ROOT, packagedPath));
  }
  manifest.entries[nightLogical] = entry;
  bakedEntries[nightLogical] = entry;
  return entry;
}
// What this process changed in the manifest, for the one that started it (bakeInShards).
const bakedEntries = {};
const SHARD = /^(\d+)\/(\d+)$/.exec(process.env.BAKE_SHARD || '');
const inShard = (slug, index) => !SHARD || index % Number(SHARD[2]) === Number(SHARD[1]);

// A full bake is mostly one core's arithmetic: shared out over the machine's cores, each process
// baking its own models, and their manifest entries put together here.
async function bakeInShards(count) {
  const { spawn } = require('node:child_process');
  const part = (i) => path.join(ROOT, '.data', `night-bake-part-${process.pid}-${i}.json`);
  await Promise.all(Array.from({ length: count }, (_, i) => new Promise((resolve, reject) => {
    spawn(process.execPath, [__filename], { stdio: 'inherit', env: { ...process.env, BAKE_SHARD: `${i}/${count}`, BAKE_PART: part(i) } })
      .on('error', reject).on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`night bake ${i + 1} of ${count} failed (${code})`))));
  })));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  let baked = 0;
  for (let i = 0; i < count; i += 1) {
    Object.entries(JSON.parse(fs.readFileSync(part(i), 'utf8'))).forEach(([key, entry]) => {
      if (entry) { manifest.entries[key] = entry; baked += 1; } else delete manifest.entries[key];
    });
    fs.rmSync(part(i), { force: true });
  }
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`\n${baked} night pictures baked by ${count} processes into the staged tree + manifest.`);
}

// The day art the bake runs on, its staged canvas at 2^exponent, and its manifest entry in those pixels.
async function bakeCanvas(logicalPath, entry) {
  const exponent = entry.lod ? lodArt.getEntryLod(logicalPath, entry).exponent : 0;
  const day = await lodArt.renderStagedLevel(path.join(ROOT, logicalPath), entry, exponent);
  return { day, exponent, pixel: 2 ** exponent, scaled: lodArt.scaleStagedEntry(entry, exponent) };
}
const MANIFEST_PATH = path.join(STAGE_ROOT, 'Models', 'model-assets.json');

// A lamp is only baked if its whole pool falls inside the model's silhouette.
// One that spills onto the pavement or road cannot be baked at all: the texture
// is clipped to the building's own alpha, so the overhanging part would simply
// be cut off, and drawing those few lamps as separate objects costs a batch
// flush each (measured: ~5 fps for 220 of them). Dropping them is the honest
// trade - every lamp you see is one that actually fits.
function lampFitsInsideSilhouette(alphaAt, W, H, lamp) {
  const cx = lamp.x * W;
  const cy = lamp.y * H;
  const r = lamp.r * W;
  if (r <= 0) return false;
  let outside = 0;
  let total = 0;
  // sample the pool's disc on a coarse polar grid
  for (let ring = 1; ring <= 3; ring++) {
    const rr = (r * ring) / 3;
    for (let step = 0; step < 16; step++) {
      const a = (step / 16) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * rr);
      const y = Math.round(cy + Math.sin(a) * rr);
      total += 1;
      if (x < 0 || y < 0 || x >= W || y >= H || alphaAt(x, y) < 8) outside += 1;
    }
  }
  return total > 0 && outside / total <= LAMP_SPILL_TOLERANCE;
}

// Per-pixel light from every lamp that fits: `pool` (0..1, how lit the ground
// under it is) and `head` (0..1, the lamp's own glow).
function lampLightField(profile, W, H, alphaAt) {
  const pool = new Float32Array(W * H);
  const head = new Float32Array(W * H);
  let kept = 0;
  let dropped = 0;
  for (const l of (profile.lamps || [])) {
    if (!lampFitsInsideSilhouette(alphaAt, W, H, l)) { dropped += 1; continue; }
    kept += 1;
    const hx = l.x * W;
    const hy = l.y * H;
    const r = Math.max(2, l.r * W);
    const px = hx;
    const py = hy + r * LAMP_POOL_DROP;
    const core = Math.max(0.9, r * LAMP_HEAD_CORE);
    const bloom = Math.max(2, r * LAMP_HEAD_BLOOM);
    const x0 = Math.max(0, Math.floor(hx - r - 1));
    const x1 = Math.min(W - 1, Math.ceil(hx + r + 1));
    const y0 = Math.max(0, Math.floor(hy - bloom * 2));
    const y1 = Math.min(H - 1, Math.ceil(py + r * 0.5 + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        // Pool: smooth 2:1 ellipse, (1 - d^2)^2 so it fades to nothing at its rim.
        const ex = (x - px) / r;
        const ey = (y - py) / (r * 0.5);
        const d2 = ex * ex + ey * ey;
        if (d2 < 1) {
          const f = (1 - d2) * (1 - d2);
          pool[i] = 1 - (1 - pool[i]) * (1 - f * LAMP_ALPHA);
        }
        // Head: a gaussian core plus a wider, weaker bloom.
        const dx = x - hx;
        const dy = y - hy;
        const q = dx * dx + dy * dy;
        const g = Math.exp(-q / (core * core)) + 0.45 * Math.exp(-q / (bloom * bloom));
        if (g > 0.004) head[i] = Math.min(1, head[i] + g * LAMP_ALPHA);
      }
    }
  }
  return { pool, head, kept, dropped };
}

// White where a window is lit, feathered a little so the boost does not clip to
// a hard polygon edge over the artwork.
function litWindowMaskSvg(profile, W, H, bucket, pixel = 1) {
  const cells = bl.computeLitBuildingWindows(
    profile, 0, bucket, 0, bl.getBuildingLightPersonality(0),
  );
  const pts = (q) => q.map((p) => `${(p[0] * W).toFixed(1)},${(p[1] * H).toFixed(1)}`).join(' ');
  const parts = [];
  let lit = 0;
  for (const c of cells) {
    if (!c.on) continue;
    lit += 1;
    parts.push(`<polygon points="${pts(c.quad)}" fill="#ffffff" fill-opacity="${Math.min(1, c.alpha).toFixed(3)}"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`
    + `<g filter="url(#soften)">${parts.join('')}</g>`
    + `<defs><filter id="soften"><feGaussianBlur stdDeviation="${0.6 * pixel}"/></filter></defs></svg>`;
  // A much wider, weaker copy of the same shapes. Screened over the facade it
  // restores the halo the additive runtime glow used to give: without it the lit
  // windows read as flat colour blocks pasted onto the wall.
  const halo = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`
    + `<g filter="url(#bloom)">${parts.join('')}</g>`
    + `<defs><filter id="bloom" x="-30%" y="-30%" width="160%" height="160%">`
    + `<feGaussianBlur stdDeviation="${HALO_RADIUS * pixel}"/></filter></defs></svg>`;
  return { svg, halo, lit };
}

// ── Profiles in the art's own pixels (2026-11-22) ───────────────────────────────────────────────────
// A profile with sourcePixels gives its lamps in the source PNG's pixels and its windows as a traced mask
// (scripts/source-art/night/make-window-masks.py: one id per window, in the RGB). Both are mapped onto
// the packaged texture the way the game maps any source pixel (model-assets.js getModelTexturePixelMapping):
// scaled by the size cap, moved by the padding less the trim.
function stagedPixelMapping(entry) {
  const longest = Math.max(Number(entry.sourceWidth) || 0, Number(entry.sourceHeight) || 0);
  const max = Number(entry.maxDimension) || longest;
  return {
    resize: longest > max ? max / longest : 1,
    offsetX: (entry.padding?.left || 0) - (entry.trim?.left || 0),
    offsetY: (entry.padding?.top || 0) - (entry.trim?.top || 0),
  };
}

function stagedSourcePixelProfile(profile, entry) {
  const map = stagedPixelMapping(entry);
  const W = Number(entry.outputWidth);
  const H = Number(entry.outputHeight);
  return {
    ...profile,
    lamps: (profile.lamps || []).map((l) => ({
      x: (l.x * map.resize + map.offsetX) / W,
      y: (l.y * map.resize + map.offsetY) / H,
      r: (l.r * map.resize) / W,
    })),
  };
}

// The traced windows on the packaged texture: an id per pixel (0 = no window), nearest-sampled.
async function stagedWindowIds(profile, entry) {
  const raw = await sharp(path.join(ROOT, profile.windowMask)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: sw, height: sh } = raw.info;
  if (sw !== Number(entry.sourceWidth) || sh !== Number(entry.sourceHeight)) {
    throw new Error(`${profile.windowMask} is ${sw}x${sh}, its art ${entry.sourceWidth}x${entry.sourceHeight}`);
  }
  const map = stagedPixelMapping(entry);
  const W = Number(entry.outputWidth);
  const H = Number(entry.outputHeight);
  const ids = new Int32Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = Math.floor((y + 0.5 - map.offsetY) / map.resize);
    if (sy < 0 || sy >= sh) continue;
    for (let x = 0; x < W; x++) {
      const sx = Math.floor((x + 0.5 - map.offsetX) / map.resize);
      if (sx < 0 || sx >= sw) continue;
      const i = (sy * sw + sx) * 4;
      if (raw.data[i + 3] < 128) continue;
      ids[y * W + x] = (raw.data[i] << 16) | (raw.data[i + 1] << 8) | raw.data[i + 2];
    }
  }
  return ids;
}

// The share of a model's traced windows lit for a variant: its own litShare, else the schedule's.
function windowShare(profile, bucket) {
  if (profile.litShare && Number.isFinite(Number(profile.litShare[bucket]))) return Number(profile.litShare[bucket]);
  const cls = profile.service ? 'svc' : (profile.class || 'off');
  return bl.getBuildingLightTargetRatio(bucket, cls, bl.getBuildingLightPersonality(0));
}

// Mask and halo (alpha 0..255 per pixel) for the traced windows lit in this variant: each window on or off
// as a whole, at its own brightness - the same hash for a window in every variant, so a window lit at
// half is also lit at peak.
async function windowMaskLayers(ids, W, H, profile, variant, pixel = 1) {
  const share = variant.windows === false ? 0 : windowShare(profile, variant.bucket);
  const level = new Map();
  let lit = 0;
  const mask = Buffer.alloc(W * H);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!id) continue;
    let a = level.get(id);
    if (a === undefined) {
      a = bl.hashBuildingLight(0, id * 7 + 1, 0) < share ? 0.6 + bl.hashBuildingLight(0, id * 7 + 3, 0) * 0.32 : 0;
      level.set(id, a);
      if (a > 0) lit += 1;
    }
    if (a > 0) mask[i] = Math.round(a * 255);
  }
  const blur = async (sigma) => (sigma > 0.3
    ? sharp(mask, { raw: { width: W, height: H, channels: 1 } }).blur(sigma).raw().toBuffer()
    : mask);
  return { mask: await blur(0.6 * pixel), bloom: await blur(HALO_RADIUS * pixel), lit };
}

// day: the staged canvas at 2^n its size (bakeCanvas); pixel: 2^n, so that a halo is as wide on the
// building whatever size it is baked at.
async function bakeOne(day, profile, variant, windowIds = null, pixel = 1) {
  const { width: W, height: H } = day;
  const LIGHT = lightColor(profile);
  const HALO = haloColor(profile);

  // The lamps-only variant bakes no windows at all: an empty mask and halo
  // rather than a schedule row that happens to light nothing.
  const emptySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"></svg>`;
  let mask;
  let bloom;
  let lit;
  // (the alpha of each layer is read at i + 3: a traced mask's single channel is laid out the same way)
  if (windowIds) {
    const layers = await windowMaskLayers(windowIds, W, H, profile, variant, pixel);
    mask = Buffer.alloc(W * H * 4);
    bloom = Buffer.alloc(W * H * 4);
    for (let p = 0; p < W * H; p++) {
      mask[p * 4 + 3] = layers.mask[p];
      bloom[p * 4 + 3] = layers.bloom[p];
    }
    lit = layers.lit;
  } else {
    const svgs = variant.windows === false
      ? { svg: emptySvg, halo: emptySvg, lit: 0 }
      : litWindowMaskSvg(profile, W, H, variant.bucket, pixel);
    mask = (await sharp(Buffer.from(svgs.svg)).resize(W, H).ensureAlpha()
      .raw().toBuffer({ resolveWithObject: true })).data;
    bloom = (await sharp(Buffer.from(svgs.halo)).resize(W, H).ensureAlpha()
      .raw().toBuffer({ resolveWithObject: true })).data;
    lit = svgs.lit;
  }
  const D0 = day.data;
  const alphaAt = (x, y) => D0[(y * W + x) * 4 + 3];
  const { pool, head, kept, dropped } = lampLightField(profile, W, H, alphaAt);

  const D = day.data;
  const N = Buffer.alloc(D.length);
  for (let i = 0; i < D.length; i += 4) {
    const m = mask[i + 3] / 255;
    for (let c = 0; c < 3; c++) {
      // night facade: multiply toward the cool tint
      let v = D[i + c] * (1 - variant.dim) + D[i + c] * (DIM_TINT[c] / 255) * variant.dim;
      if (m > 0) {
        const boosted = Math.min(255, D[i + c] * BOOST);
        const tinted = boosted * (1 - WARM_MIX) + LIGHT[c] * WARM_MIX;
        v = v * (1 - m) + tinted * m;
      }
      // soft halo, then any lamp that fits inside the silhouette, screened over
      const ha = (bloom[i + 3] / 255) * HALO_ALPHA;
      if (ha > 0) v = 255 - ((255 - v) * (255 - HALO[c] * ha)) / 255;
      // Lamp pool: the art under it is brightened and warmed, plus a little haze.
      const p = pool[i / 4];
      if (p > 0) {
        v = Math.min(255, v * (1 + LAMP_POOL_GAIN * p * (LAMP_POOL_COLOR[c] / 255)));
        const haze = LAMP_POOL_COLOR[c] * p * LAMP_POOL_HAZE;
        v = 255 - ((255 - v) * (255 - haze)) / 255;
      }
      // Lamp head: screened on top, so the core goes near white.
      const h = head[i / 4];
      if (h > 0) v = 255 - ((255 - v) * (255 - LAMP_HEAD_COLOR[c] * h)) / 255;
      N[i + c] = Math.min(255, Math.round(v));
    }
    // silhouette must stay byte-identical to the day art
    N[i + 3] = D[i + 3];
  }
  return { raw: N, width: W, height: H, lit, kept, dropped };
}

// Map model slug -> staged texture, using the manifest the game itself reads.
function buildStagedIndex(manifest) {
  const bySlug = new Map();
  Object.entries(manifest.entries || {}).forEach(([logicalPath, entry]) => {
    if (!entry?.packagedPath) return;
    const file = logicalPath.split('/').pop() || '';
    if (file.includes('__night')) return;
    bySlug.set(file.replace(/\.[^.]+$/, ''), { logicalPath, entry });
  });
  // service/park/special profiles are keyed by hand-authored sprite keys
  const sources = ['constants.js', 'main.js']
    .map((f) => path.join(ROOT, f))
    .filter((f) => fs.existsSync(f))
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n');
  const re = /spriteKey:\s*'([^']+)'[\s\S]{0,240}?path:\s*'(Models\/[^']+)'/g;
  let m;
  while ((m = re.exec(sources)) !== null) {
    const [, spriteKey, relPath] = m;
    if (bySlug.has(spriteKey)) continue;
    const entry = manifest.entries?.[relPath];
    if (entry?.packagedPath) bySlug.set(spriteKey, { logicalPath: relPath, entry });
  }
  // Zone calibrations use discovery slot keys; textures use source filenames.
  // Reuse the game's sorter so preferred files, aliases and disabled art agree.
  const context = vm.createContext({ console, window: {} });
  for (const file of ['model-catalog.js', 'model-assets.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
  }
  const configs = vm.runInContext('[...Object.entries(HOUSE_MODEL_SETS).map(([keyPrefix, config]) => ({ ...config, keyPrefix })), ...COMMERCIAL_BUILDING_MODEL_SETS, ...INDUSTRIAL_BUILDING_MODEL_SETS]', context);
  for (const config of configs) {
    const files = Object.keys(manifest.entries || {}).filter(p => p.startsWith(config.folder))
      .map(p => p.slice(config.folder.length)).filter(f => !f.includes('/') && !f.includes('__night'));
    context.bakeFiles = files; context.bakeConfig = config;
    const models = vm.runInContext('sortModelFiles(bakeFiles, bakeConfig)', context).map((file, index) => ({ key: `${config.keyPrefix}_${index}`, logicalPath: `${config.folder}${file.sourceFileName}` }));
    for (const model of models) {
      const entry = manifest.entries[model.logicalPath];
      if(entry?.packagedPath) bySlug.set(model.key, { logicalPath: model.logicalPath, entry });
    }
  }
  return bySlug;
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('No staged manifest. Run `npm run prepare:release-assets` first.');
  }
  const shards = Number(process.env.BAKE_PROCESSES || Math.min(4, require('node:os').cpus().length));
  if (!SHARD && shards > 1 && !process.env.BAKE_SAMPLES && process.env.BAKE_CHRISTMAS_ONLY !== '1') return bakeInShards(shards);
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const profiles = { ...bl.BUILDING_LIGHT_HERO_PROFILES };
  const wallProfiles = {};
  const dbPath = process.env.CITY_DB_PATH || path.join(ROOT, '.data', 'citybuilder.sqlite');
  const profileJsonPath = process.env.BAKE_PROFILE_JSON;
  const christmasOnly = process.env.BAKE_CHRISTMAS_ONLY === '1';
  if (profileJsonPath) {
    const parsed = JSON.parse(fs.readFileSync(profileJsonPath, 'utf8'));
    for (const [key, data] of Object.entries(parsed.entries || parsed)) {
      profiles[key.replace(/^@/, '')] = bl.makeBuildingLightProfile(data);
      wallProfiles[key.replace(/^@/, '')] = normalizeChristmasWalls(data.christmasWalls);
    }
  } else if (fs.existsSync(dbPath)) {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    db.exec('PRAGMA busy_timeout = 15000');   // (the other processes of this bake, or a game running, have it open too)
    try {
      if(db.prepare("SELECT name FROM sqlite_master WHERE name='building_light_profiles'").get()) {
        for(const row of db.prepare('SELECT sprite_key, data FROM building_light_profiles').all()) {
          const data = JSON.parse(row.data), key = row.sprite_key.replace(/^@/, '');
          profiles[key] = bl.makeBuildingLightProfile(data);
          wallProfiles[key] = normalizeChristmasWalls(data.christmasWalls);
        }
      }
    } finally { db.close(); }
  }
  const staged = buildStagedIndex(manifest);
  const sampleOnly = (process.env.BAKE_SAMPLES || '').split(',').map((s) => s.trim()).filter(Boolean);
  // models with painted night art (scripts/painted-night.js): their lights come from the painting
  const paintedSources = paintedNight.findPaintedNightSources(ROOT);
  const unstagedPainted = [...paintedSources.keys()].filter((s) => !staged.has(s));
  if (unstagedPainted.length) throw new Error(`Painted night art with no staged day art: ${unstagedPainted.join(', ')}`);
  const paintedPaths = new Set([...paintedSources.keys()].map((s) => staged.get(s).logicalPath));
  const paintedTargets = christmasOnly ? [] : [...paintedSources.keys()]
    .filter((s) => !sampleOnly.length || sampleOnly.includes(s)).filter(inShard);
  const slugs = Object.keys(profiles).filter((s) => staged.has(s) && !paintedPaths.has(staged.get(s).logicalPath));
  const selected = sampleOnly.length ? slugs.filter((s) => sampleOnly.includes(s)) : slugs;
  const targets = (christmasOnly ? selected.filter(s => wallProfiles[s]?.length) : selected).filter(inShard);
  if(christmasOnly) {
    for(const [key,walls] of Object.entries(wallProfiles)) {
      if(walls.length && !staged.has(key)) throw new Error(`No staged model for Christmas calibration: ${key}`);
    }
    for(const key of targets) {
      const source = staged.get(key).entry.packagedPath.replace(/\.webp$/, '__nightdeep.webp');
      if(!fs.existsSync(path.join(STAGE_ROOT,source))) throw new Error(`Missing existing deep-night texture: ${source}`);
    }
  }

  const missing = Object.keys(profiles).filter((s) => !staged.has(s));
  if (missing.length) console.warn(`No staged art for ${missing.length} profile(s): ${missing.join(', ')}`);
  if (sampleOnly.length) fs.mkdirSync(SAMPLE_DIR, { recursive: true });

  // A model drawn mirrored in the odd map turns (<slug>_m, zone-mirror-art.js) wears its own night
  // art mirrored: the calibration is made on the model's art, and the mirror's staged texture is
  // that texture's mirror image (the same trim, mirrored - to the pixel of pow2 padding).
  const flopRaw = (raw, width, height) => {
    const out = Buffer.alloc(raw.length);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        raw.copy(out, (y * width + (width - 1 - x)) * 4, (y * width + x) * 4, (y * width + x) * 4 + 4);
      }
    }
    return out;
  };
  const writeMirrored = async (slug, suffix, raw, width, height, hash) => {
    const mirror = staged.get(`${slug}_m`);
    if (!mirror || sampleOnly.length) return false;
    await stageNight(manifest, mirror.entry, mirror.logicalPath, suffix, `${mirror.entry.hash}${hash}`,
      { data: flopRaw(raw, width, height), width, height });
    return true;
  };

  let written = 0;
  // The seasonal art: a model's Christmas walls laid on its deep-night picture, at full size.
  const writeChristmasWalls = async (slug, logicalPath, entry, { raw, width, height }, walls) => {
    const data = Buffer.from(raw);
    for (const wall of walls) {
      const packaged = manifest.entries[wall.asset]?.packagedPath;
      const art = await sharp(packaged ? path.join(STAGE_ROOT, packaged) : path.join(ROOT, wall.asset)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      compositeChristmasWall(data, width, height, art.data, art.info.width, art.info.height, wall.c);
    }
    if (sampleOnly.length) {
      await sharp(data, { raw: { width, height, channels: 4, premultiplied: false } }).png().toFile(path.join(SAMPLE_DIR, `${slug}__nightchristmas.png`));
    } else {
      await stageNight(manifest, entry, logicalPath, '__nightchristmas', require('crypto').createHash('sha256').update(data).digest('hex'), { data, width, height });
      const hash = manifest.entries[logicalPath.replace(/\.[^.]+$/, '__nightchristmas.png')].hash;
      await writeMirrored(slug, '__nightchristmas', data, width, height, `__nightchristmas${hash.slice(0, 12)}`);
    }
    written += 1;
  };
  for (const slug of paintedTargets) {
    const { logicalPath, entry } = staged.get(slug);
    const { day, exponent, pixel } = await bakeCanvas(logicalPath, entry);
    const { width, height } = day;
    const night = await paintedNight.stagePaintedNight(sharp, paintedSources.get(slug), entry, exponent);
    if (night.width !== width || night.height !== height) {
      throw new Error(`${slug}: painted night staged at ${night.width}x${night.height}, its day texture ${width}x${height}`);
    }
    const { variants, stats, lights } = paintedNight.paintedNightVariants(day.data, night.data, width, height, slug, pixel);
    // (the painting is part of what the variants are made from: its own hash in theirs)
    const paintedHash = require('crypto').createHash('sha256').update(fs.readFileSync(paintedSources.get(slug))).digest('hex').slice(0, 12);
    for (const variant of VARIANTS) {
      if (variant.suffix !== '__night' && paintedNight.hasOneNight(path.basename(logicalPath))) continue;
      const raw = variants[variant.suffix];
      if (sampleOnly.length) {
        await sharp(raw, { raw: { width, height, channels: 4, premultiplied: false } }).png()
          .toFile(path.join(SAMPLE_DIR, `${slug}${variant.suffix}.png`));
      } else {
        await stageNight(manifest, entry, logicalPath, variant.suffix, `${entry.hash}${variant.suffix}${paintedHash}`,
          { data: raw, width, height });
      }
      if (await writeMirrored(slug, variant.suffix, raw, width, height, `${variant.suffix}${paintedHash}`)) written += 1;
      written += 1;
    }
    const walls = wallProfiles[slug] || normalizeChristmasWalls(profiles[slug]?.christmasWalls);
    if (walls.length) await writeChristmasWalls(slug, logicalPath, entry, { raw: variants.__nightdeep, width, height }, walls);
    console.log(`${slug}: painted night, ${lights} lights (${Object.entries(stats).map(([s, v]) => `${s.slice(7) || 'night'} ${v.lights}`).join(', ')})`);
  }
  for (const slug of targets) {
    const { logicalPath, entry } = staged.get(slug);
    if (!fs.existsSync(path.join(STAGE_ROOT, entry.packagedPath))) continue;
    const { day, pixel, scaled } = await bakeCanvas(logicalPath, entry);
    if (sampleOnly.length) {
      await sharp(day.data, { raw: { width: day.width, height: day.height, channels: 4, premultiplied: false } })
        .webp({ lossless: true }).toFile(path.join(SAMPLE_DIR, `${slug}--day.webp`));
    }
    const counts = [];
    const walls = wallProfiles[slug] || normalizeChristmasWalls(profiles[slug].christmasWalls);
    const christmasLogical = logicalPath.replace(/\.[^.]+$/, '__nightchristmas.png');
    // A removed calibration must also remove stale seasonal art from the manifest.
    if (!walls.length && manifest.entries[christmasLogical]) {
      const old = manifest.entries[christmasLogical];
      if(!sampleOnly.length) { [old.packagedPath, ...Object.values(old.lod || {}).map((l) => l.path)].forEach((p) => fs.rmSync(path.join(STAGE_ROOT, p), { force: true })); delete manifest.entries[christmasLogical]; bakedEntries[christmasLogical] = null; }
    }
    let deepFull = null;   // the full-size deep-night bake, for the Christmas walls below
    // a profile in the art's own pixels: its lamps and its traced windows onto this texture
    const profile = profiles[slug].sourcePixels ? stagedSourcePixelProfile(profiles[slug], scaled) : profiles[slug];
    const windowIds = profiles[slug].windowMask ? await stagedWindowIds(profiles[slug], scaled) : null;
    for (const variant of christmasOnly ? [] : VARIANTS) {
      const { raw, width, height, lit, kept, dropped } = await bakeOne(day, profile, variant, windowIds, pixel);
      if (variant.suffix === '__nightdeep') deepFull = { raw, width, height };
      // Straight alpha: without the flag sharp unpremultiplies on encode and the glow halos
      // (semi-transparent) come out brighter and paler than baked.
      const img = sharp(raw, { raw: { width, height, channels: 4, premultiplied: false } });
      if (sampleOnly.length) {
        await img.png().toFile(path.join(SAMPLE_DIR, `${slug}${variant.suffix}.png`));
      } else {
        await stageNight(manifest, entry, logicalPath, variant.suffix, `${entry.hash}${variant.suffix}`, { data: raw, width, height });
      }
      if (await writeMirrored(slug, variant.suffix, raw, width, height, variant.suffix)) written += 1;
      counts.push(`${variant.bucket} ${lit}w/${kept}L` + (dropped ? ` (${dropped} lamp(s) spill, dropped)` : ''));
      written += 1;
    }
    if(walls.length) {
      // composited at full size, on the deep-night bake (baked again when only the walls changed)
      if (!deepFull) {
        const deepVariant = VARIANTS.find((v) => v.suffix === '__nightdeep');
        const baked = await bakeOne(day, profile, deepVariant, windowIds, pixel);
        deepFull = { raw: baked.raw, width: baked.width, height: baked.height };
      }
      await writeChristmasWalls(slug, logicalPath, entry, deepFull, walls);
    }
    console.log(`${slug}: ${christmasOnly ? `${walls.length} Christmas wall(s)` : counts.join(', ') + ' lit windows'}`);
  }
  if (SHARD) {
    fs.writeFileSync(process.env.BAKE_PART, JSON.stringify(bakedEntries));
  } else if (!sampleOnly.length && written) {
    fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  }
  console.log(`\n${written} texture(s)${sampleOnly.length ? ` -> ${path.relative(ROOT, SAMPLE_DIR)}` : ' baked into the staged tree + manifest'}.`);
  console.log(`dim=${VARIANTS.map((v) => v.dim).join('/')} boost=${BOOST} mix=${WARM_MIX} halo=${HALO_RADIUS}@${HALO_ALPHA} (window colour follows each profile's class)`);
}

main().catch((error) => {
  console.error('Night texture bake failed:', error);
  process.exitCode = 1;
});
