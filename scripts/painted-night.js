// Painted night art (彌敦道, Norton 2026-12-21): a model drawn by its artist at night as well as by day
// needs no light calibration. scripts/bake-night-textures.js reads the painted night picture of each
// model in PAINTED_NIGHT_DIRS (named as the model's day art; prepared by its source-art script with
// the day art's own canvas and alpha) and makes the four night variants from it.
//
// The facade is the bake's own night facade (the day art dimmed toward the cool tint), not the
// painting's, which is about a third as bright: a painted building beside a calibrated one would be
// far darker, and the dusk swap (day-night-lighting.js tints the day art toward the deep facade
// before it changes texture) would jolt. What the painting brings is its lights - windows, shop
// fronts, neon - found as the pixels much brighter in the painting than its dark facade, and laid
// over that facade. Each light (a connected patch with its glow) is on or off as a whole, the
// street-level ones on in every variant and the rest by a share per variant, the same draw for a
// light in every variant, so a light on deep in the night is also on at the peak.
const fs = require('node:fs');
const path = require('node:path');

const PAINTED_NIGHT_DIRS = Object.freeze(['scripts/source-art/nathanRoad/night', 'scripts/source-art/shunTak/night', 'scripts/source-art/macauTerminal/night', 'scripts/source-art/harbourCity/night', 'scripts/source-art/bankOfChina/night', 'scripts/source-art/heungShingBank/night', 'scripts/source-art/ifcTower/night', 'scripts/source-art/connaughtTower/night', 'scripts/source-art/footballStadium/night', 'scripts/source-art/parks/night', 'scripts/source-art/legislativeCouncil/night', 'scripts/source-art/grandTemple/night', 'scripts/source-art/landmarks/night', 'scripts/source-art/civicLandmarks/night', 'scripts/source-art/containerPort/night']);
// 香城大球場's eight (football-stadium.js): its roofs, stands and pitch lie under the floodlights.
const STADIUM = ['a', 'b', 'c', 'd'].flatMap((view) => [`footballStadium10-${view}`, `footballStadium10-${view}-match`]);
// The parks and sports grounds (building-models-draft/parks): lamps and floodlights over open ground, lit till morning.
const PARKS = ['park1-01', 'park1-02', 'park1-03', 'park1-04', 'park2-02', 'park2-03-highScore', 'park3-01', 'sportField3-01', 'sportField3-02', 'swimmingPool3-01',
  'victoriaPark4-01', ...[1, 2, 3, 4, 5, 6].map((n) => `victoriaPark4-module0${n}`)];
// 立法局大樓 (legislative-council.js), its arcades and dome, and 大型寺廟, its roofs and lanterns: floodlit till morning.
// And 香城醫院, 香城大學, 香城理工大學 and 香城會議展覽中心.
// (and from their other sides, now that they can be turned: landmark-facing.js)
const CIVIC = [...['a', 'b', 'c', 'd'].map((view) => `legislativeCouncil4-${view}`),
  ...['grandTemple4-01', 'hospital6-01', 'university6-01', 'university6-02', 'exhibitionCentre10-01'].flatMap((name) => ['', '-b', '-c', '-d'].map((view) => `${name}${view}`))];
// A building known by its lights (中銀大廈's braces, 香城銀行's trusses, 二期國金款's crown, 康樂大廈款's rings, Norton 2027-01-01) keeps every light of
// its painting: the spill of its lamps down the walls, their halo reaching out past them, and its large lights, the
// frame itself, burning in every variant. All of it is laid over the bake's own night facade, as bright as every other
// building's (Norton 2027-01-02: 全部新起既夜景要跟返之前既明暗度; these had their paintings' walls, half as bright).
// 貨櫃碼頭's modules and cranes (port-estate-city.js): the yards and the quay lie under high masts, lit till morning.
const PORT = (() => { try { return fs.readdirSync(path.join(__dirname, 'source-art/containerPort/night')).map((f) => f.replace(/\.png$/, '')); } catch { return []; } })();
const AS_PAINTED = new Set(['commercialBuilding5-01-UH', 'commercialBuilding4-10-UH', 'commercialBuilding4-09-UH', 'commercialBuilding3-08-H', ...STADIUM, ...PARKS, ...CIVIC, ...PORT]);
// A wall floodlit all over (康樂大廈款, every window rim a silver ring) is no light that goes out room by room: only
// what is nearly white, the lit panes, is;
// the rest of the painting burns all night. `allNight`: and the stadium's every light does, its roofs as white as its panes; and a park's lamps.
const FLOODLIT = Object.freeze({ 'commercialBuilding3-08-H': Object.freeze({ luma: Object.freeze([178, 210]) }),
  ...Object.fromEntries([...STADIUM, ...PARKS, ...CIVIC, ...PORT].map((k) => [k, Object.freeze({ allNight: true })])) });
// A port works all night: its modules wear `__night` from dusk to dawn (getBuildingNightKind), so they have no other variant.
const hasOneNight = (name) => name.startsWith('portEstate-');
const SPILL_OVER_FACADE = 1.2;       // lamplight on a wall: what the painting has beyond this much of its dark facade
const FRAME_SHARE = 0.002;           // a light of this much of the silhouette is the frame's
// the bake's night facade (scripts/bake-night-textures.js VARIANTS / DIM_TINT)
const PAINTED_NIGHT_TINT = Object.freeze([0x8f, 0x99, 0xb0]);
const PAINTED_NIGHT_VARIANTS = Object.freeze({
  __night: Object.freeze({ dim: 0.55, upper: 1, ambient: true }),
  __nighthalf: Object.freeze({ dim: 0.55, upper: 0.5, ambient: true }),
  __nightdeep: Object.freeze({ dim: 0.68, upper: 0.22, ambient: false }),
  __nightlamps: Object.freeze({ dim: 0.68, upper: 0, ambient: false }),
});
// A light: brighter than the painting's own dark facade by these times (against the day art, which
// a lit window on a cream wall is hardly brighter than), and bright in itself. The painted facade
// level is the model's night/day brightness at its 30th percentile (a well-lit model's median is
// its lights' as much as its walls').
const LIT_OVER_FACADE = Object.freeze([1.4, 2.2]);
const LIT_LUMA = Object.freeze([30, 90]);
// the bake's facade is brighter than the painting's: the lights are lifted by as much (hue kept), so
// they stand out of it as they do out of the painting
const BAKED_FACADE_LEVEL = 0.7;
const LIGHT_GAIN_MAX = 2.4;
const LIT_CORE = 0.5;        // the mask level a light's own pixels reach; below it, its glow
const GLOW_REACH = 4;        // px: a glow pixel belongs to the light within this reach
const STREET_SHARE = 0.2;    // a light centred in the lowest fifth of the silhouette is the street's

function findPaintedNightSources(root) {
  const out = new Map();
  PAINTED_NIGHT_DIRS.forEach((dir) => {
    const abs = path.join(root, dir);
    if (!fs.existsSync(abs)) return;
    fs.readdirSync(abs).filter((f) => /\.png$/i.test(f)).forEach((f) => out.set(f.replace(/\.[^.]+$/, ''), path.join(abs, f)));
  });
  return out;
}

// The painted night on the staged texture's pixels: the same size cap, trim and padding as its day art
// (scripts/prepare-release-assets.js), which the prepared night shares canvas and alpha with.
async function stagePaintedNight(sharp, nightPath, entry, exponent = 0) {
  const meta = await sharp(nightPath).metadata();
  if (meta.width !== Number(entry.sourceWidth) || meta.height !== Number(entry.sourceHeight)) {
    throw new Error(`${nightPath} is ${meta.width}x${meta.height}, its day art ${entry.sourceWidth}x${entry.sourceHeight}`);
  }
  return require('./lod-art.js').renderStagedLevel(nightPath, entry, exponent);
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const luma = (d, i) => d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;

// A stable draw in [0, 1) for light k of a model.
function lightDraw(seed, k) {
  let h = 2166136261 >>> 0;
  const s = `${seed}#${k}`;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// The painting's lights on the day art's pixels: a mask level per pixel and a light id per pixel
// (0: a glow that belongs to no light), with each light's centre height.
function paintedFacadeLevel(day, night, W, H) {
  const ratios = [];
  for (let p = 0; p < W * H; p += 1) {
    const i = p * 4;
    if (day[i + 3] < 128) continue;
    const ld = luma(day, i);
    if (ld > 30) ratios.push(luma(night, i) / ld);
  }
  if (!ratios.length) return 0.3;
  ratios.sort((a, b) => a - b);
  return Math.max(0.05, ratios[Math.floor(ratios.length * 0.3)]);
}

function paintedNightLights(day, night, W, H, pixel = 1, litLuma = LIT_LUMA) {
  const reach = Math.max(1, Math.round(GLOW_REACH * pixel));
  const N = W * H;
  const mask = new Float32Array(N);
  const facade = paintedFacadeLevel(day, night, W, H);
  for (let p = 0; p < N; p++) {
    const i = p * 4;
    if (day[i + 3] === 0) continue;
    const ln = luma(night, i);
    const ld = Math.max(24, luma(day, i));
    mask[p] = smooth(LIT_OVER_FACADE[0], LIT_OVER_FACADE[1], ln / ld / facade) * smooth(litLuma[0], litLuma[1], ln);
  }
  const id = new Int32Array(N);
  const lights = [null];
  const stack = [];
  for (let p = 0; p < N; p++) {
    if (mask[p] < LIT_CORE || id[p]) continue;
    const k = lights.length;
    let sumY = 0;
    let count = 0;
    id[p] = k;
    stack.push(p);
    while (stack.length) {
      const q = stack.pop();
      const x = q % W;
      const y = (q - x) / W;
      sumY += y; count += 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const r = ny * W + nx;
        if (!id[r] && mask[r] >= LIT_CORE) { id[r] = k; stack.push(r); }
      }
    }
    lights.push({ y: sumY / count, size: count });
  }
  // the glow round each light is that light's, out to GLOW_REACH
  let front = [];
  for (let p = 0; p < N; p++) if (id[p]) front.push(p);
  for (let step = 0; step < reach && front.length; step++) {
    const next = [];
    for (const q of front) {
      const x = q % W;
      const y = (q - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const r = ny * W + nx;
        if (!id[r] && mask[r] > 0) { id[r] = id[q]; next.push(r); }
      }
    }
    front = next;
  }
  let top = H;
  let bottom = -1;
  for (let p = 0; p < N; p++) if (day[p * 4 + 3] > 0) { const y = (p - (p % W)) / W; if (y < top) top = y; if (y > bottom) bottom = y; }
  const streetY = bottom - (bottom - top) * STREET_SHARE;
  lights.forEach((light) => { if (light) light.street = light.y >= streetY; });
  return { mask, id, lights, facade };
}

// The four night variants (raw RGBA, the day art's alpha) of a model with painted night art.
function paintedNightVariants(day, night, W, H, seed = '', pixel = 1) {
  const { mask, id, lights, facade } = paintedNightLights(day, night, W, H, pixel, FLOODLIT[seed]?.luma);
  const own = AS_PAINTED.has(seed);
  if (own) {
    let area = 0;
    for (let p = 0; p < W * H; p += 1) if (day[p * 4 + 3] > 127) area += 1;
    lights.forEach((light) => { if (light && light.size >= area * FRAME_SHARE) light.street = true; });
  }
  const flood = FLOODLIT[seed];
  if (flood?.allNight) lights.forEach((light) => { if (light) light.street = true; });
  const gain = own ? 1 : Math.min(LIGHT_GAIN_MAX, Math.max(1, BAKED_FACADE_LEVEL / facade));
  const out = {};
  const stats = {};
  Object.entries(PAINTED_NIGHT_VARIANTS).forEach(([suffix, v]) => {
    const on = lights.map((light, k) => (k === 0 ? v.ambient : (light.street || lightDraw(seed, k) < v.upper)));
    const raw = Buffer.alloc(W * H * 4);
    let lit = 0;
    for (let p = 0; p < W * H; p++) {
      const i = p * 4;
      const m = mask[p] > 0 && on[id[p]] ? mask[p] : 0;
      const spill = !own || (id[p] && !on[id[p]]) ? 0
        : day[i + 3] > 127 ? Math.max(0, 1 - facade * SPILL_OVER_FACADE * luma(day, i) / Math.max(1, luma(night, i))) : 1;
      const k = m > 0 ? Math.min(gain, 255 / Math.max(1, night[i], night[i + 1], night[i + 2])) : 1;
      for (let c = 0; c < 3; c++) {
        let wall = day[i + c] * (1 - v.dim) + day[i + c] * (PAINTED_NIGHT_TINT[c] / 255) * v.dim;
        if (spill) wall = 255 - (255 - wall) * (1 - night[i + c] * spill / 255);      // (light on light, never past white)
        raw[i + c] = Math.min(255, Math.round(wall * (1 - m) + night[i + c] * k * m));
      }
      raw[i + 3] = own ? Math.max(day[i + 3], night[i + 3]) : day[i + 3];
      if (m >= LIT_CORE) lit += 1;
    }
    out[suffix] = raw;
    stats[suffix] = { lights: on.filter((x, k) => k > 0 && x).length, litPixels: lit };
  });
  return { variants: out, stats, lights: lights.length - 1, facade, gain };
}

// One night picture made the same way from a render of a model lit by its own lamps (the boats: relight-ship-nights.js): the day art
// dimmed as every wall is, the lamps' light on it, and the lamps and the panes as they were rendered, never darker than the wall beside them.
function relitNight(day, night, W, H) {
  const { mask, facade } = paintedNightLights(day, night, W, H);
  const { dim } = PAINTED_NIGHT_VARIANTS.__night;
  const raw = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H; p += 1) {
    const i = p * 4;
    const alpha = Math.max(day[i + 3], night[i + 3]);
    if (!alpha) continue;
    const solid = day[i + 3] > 127;
    const spill = solid ? Math.max(0, 1 - facade * SPILL_OVER_FACADE * luma(day, i) / Math.max(1, luma(night, i))) : 1;
    for (let c = 0; c < 3; c += 1) {
      // (past her outline: the render's own, the halo and the light on the water)
      const wall = day[i + 3] ? day[i + c] * (1 - dim + dim * PAINTED_NIGHT_TINT[c] / 255) : 0;
      const lit = 255 - (255 - wall) * (1 - night[i + c] * spill / 255);
      raw[i + c] = Math.round(Math.max(lit, night[i + c] * mask[p]));
    }
    raw[i + 3] = alpha;
  }
  return raw;
}

module.exports = {
  AS_PAINTED, FLOODLIT, hasOneNight,
  PAINTED_NIGHT_DIRS, PAINTED_NIGHT_VARIANTS, findPaintedNightSources, stagePaintedNight,
  paintedNightLights, paintedNightVariants, relitNight, lightDraw,
};
