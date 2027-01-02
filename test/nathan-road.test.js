// 彌敦道: the Nathan Road buildings (scripts/source-art/nathanRoad) in the commercial zone, with night
// art from their painted night renders (scripts/painted-night.js) instead of a light calibration.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const ASSETS = JSON.parse(source('scripts/source-art/nathanRoad/assets.json')).assets;
const painted = require('../scripts/painted-night.js');

const isPow2 = (n) => n > 0 && (n & (n - 1)) === 0;
const dayFile = (spec) => path.join(ROOT, 'Models/commercial', `${spec.lot}x${spec.lot}`, `${spec.name}.png`);
const nightFile = (spec) => path.join(ROOT, 'scripts/source-art/nathanRoad/night', `${spec.name}.png`);

test('fifteen buildings, B03 left out; the originals kept', () => {
  assert.equal(Object.keys(ASSETS).length, 15);
  assert.ok(!ASSETS.B03, 'B03 (three tong lau in a row) would read its signs backwards mirrored');
  for (let n = 1; n <= 16; n++) {
    const id = `B${String(n).padStart(2, '0')}`;
    for (const kind of ['day', 'night']) {
      assert.ok(fs.existsSync(path.join(ROOT, 'scripts/source-art/nathanRoad/original', `${id}-${kind}-rot0.png`)), `${id} ${kind}`);
    }
  }
});

test('day and night art: power-of-two pictures, one canvas, one silhouette', async () => {
  const sharp = require('sharp');
  for (const [id, spec] of Object.entries(ASSETS)) {
    const [day, night] = await Promise.all([dayFile(spec), nightFile(spec)].map((file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
    assert.ok(isPow2(day.info.width) && isPow2(day.info.height), `${id} ${day.info.width}x${day.info.height}`);
    assert.deepEqual([night.info.width, night.info.height], [day.info.width, day.info.height], `${id} night canvas`);
    for (let i = 3; i < day.data.length; i += 4) {
      if (day.data[i] !== night.data[i]) assert.fail(`${id}: the night's alpha differs from the day's at pixel ${(i - 3) / 4}`);
    }
  }
});

test('B13 no longer carries the generator\'s "B13" caption on its corner', async () => {
  const sharp = require('sharp');
  const spec = ASSETS.B13;
  // the caption's box in the original, carried through prep.py's crop and padding
  const original = await sharp(path.join(ROOT, 'scripts/source-art/nathanRoad/original/B13-day-rot0.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = Infinity; let minY = Infinity; let maxX = -1; let maxY = -1;
  for (let p = 0; p < original.info.width * original.info.height; p++) {
    if (!original.data[p * 4 + 3]) continue;
    const x = p % original.info.width; const y = (p - x) / original.info.width;
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const w = maxX - minX + 1 + 4; const h = maxY - minY + 1 + 4;
  for (const file of [dayFile(spec), nightFile(spec)]) {
    const art = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const ox = Math.floor((art.info.width - w) / 2) - (minX - 2);
    const oy = art.info.height - h - (minY - 2);
    const [x0, y0, x1, y1] = spec.eraseLabel;
    let brightest = 0;
    for (let y = y0 + 4; y < y1 - 4; y++) for (let x = x0 + 4; x < x1 - 4; x++) {
      const i = ((y + oy) * art.info.width + (x + ox)) * 4;
      if (art.data[i + 3] < 200) continue;
      brightest = Math.max(brightest, art.data[i] * 0.299 + art.data[i + 1] * 0.587 + art.data[i + 2] * 0.114);
    }
    assert.ok(brightest < 150, `${path.basename(path.dirname(file))}: brightest pixel ${brightest.toFixed(0)} in the caption's box`);
  }
});

test('the buildings join the commercial sets after every older model, on their lots and grades', () => {
  const context = vm.createContext({});
  vm.runInContext(source('model-catalog.js'), context, { filename: 'model-catalog.js' });
  const sets = vm.runInContext('COMMERCIAL_BUILDING_MODEL_SETS', context);
  [1, 2, 3].forEach((n) => {
    const config = sets.find((set) => set.footprintCols === n);
    const added = Object.values(ASSETS).filter((spec) => spec.lot === n).map((spec) => `${spec.name}.png`);
    for (const list of [config.preferredFiles, config.fallbackSourceFiles]) {
      assert.deepEqual([...list].slice(-added.length), added, `${n}x${n}: last in the list`);
      assert.equal(new Set(list).size, list.length, `${n}x${n}: no file twice`);
    }
  });
  const grades = Object.values(ASSETS).map((spec) => spec.name.split('-').pop());
  assert.deepEqual(grades.reduce((acc, g) => ({ ...acc, [g]: (acc[g] || 0) + 1 }), {}), { L: 3, M: 6, H: 6 });
});

test('every painted night is found by the bake, named as its day art', () => {
  const found = painted.findPaintedNightSources(ROOT);
  // and the 信德中心's and the 港澳碼頭's (shun-tak.js, macau-terminal.js), by turn of the map and piece
  const pieces = (name, count) => ['a', 'b', 'c', 'd'].flatMap((view) => Array.from({ length: count }, (_, i) => `${name}4-${view}${i + 1}`));
  const expected = [...Object.values(ASSETS).map((spec) => spec.name), ...pieces('shunTak', 3), ...pieces('macauTerminal', 6),
    // 海港城's three (harbour-city.js)
    ...pieces('gateway', 3), ...pieces('oceanTerminal', 6), ...pieces('oceanCentre', 1).map((n) => n.replace('4-', '6-')),
    // 中銀 (building-models-draft/bankofchina)
    'commercialBuilding5-01-UH',
    // 香城銀行 (building-models-draft/hsbc)
    'commercialBuilding4-10-UH',
    // 二期國金款 (building-models-draft/ifc)
    'commercialBuilding4-09-UH',
    // 康樂大廈款 (building-models-draft/connaught)
    'commercialBuilding3-08-H',
    // the landmarks that can be turned (landmark-facing.js), from their four sides: 香城大球場, an ordinary night and a match's
    // (building-models-draft/stadium), 立法局大樓 (legco),
    ...['a', 'b', 'c', 'd'].flatMap((view) => [`footballStadium10-${view}`, `footballStadium10-${view}-match`, `legislativeCouncil4-${view}`]),
    // 大型寺廟 (temple), 醫院, the two universities and 會展 (hospital, university, expo)
    ...['grandTemple4-01', 'hospital6-01', 'university6-01', 'university6-02', 'exhibitionCentre10-01'].flatMap((name) => ['', '-b', '-c', '-d'].map((view) => `${name}${view}`)),
    // the parks and sports grounds (building-models-draft/parks)
    'park1-01', 'park1-02', 'park1-03', 'park1-04', 'park2-02', 'park2-03-highScore', 'park3-01', 'sportField3-01', 'sportField3-02', 'swimmingPool3-01',
    'victoriaPark4-01', ...[1, 2, 3, 4, 5, 6].map((n) => `victoriaPark4-module0${n}`),
    // and the landmarks on lots that are not square (landmark-lots.js)
    ...[['stJohnsCathedral2', 2], ['murrayHouse2r', 2], ['waterfrontHotel', 5]].flatMap(([name, count]) => ['a', 'b', 'c', 'd'].flatMap((view) => Array.from({ length: count }, (_, i) => `${name}-${view}${i + 1}`))),
    // and the same hotel on the 3x3 lots that had another's picture
    'commercialBuilding3-13-H',
    // and the church and Murray House on the square lots of old saves
    'stJohnsCathedral3-01', 'murrayHouse2-02',
    // and every layer of the container port's modules (constants.js PORT_ESTATE_*), a night each
    ...fs.readdirSync(path.join(ROOT, 'Models/containerPort/estate')).map((f) => f.replace(/\.png$/, ''))];
  assert.deepEqual([...found.keys()].sort(), expected.sort());
  const bake = source('scripts/bake-night-textures.js');
  assert.match(bake, /require\('\.\/painted-night\.js'\)/);
  assert.match(bake, /paintedNight\.stagePaintedNight\(sharp, paintedSources\.get\(slug\), entry, exponent\)/);
  assert.match(bake, /for \(const variant of VARIANTS\) \{\n(?:\s+\/\/.*\n|\s+if \(.*\) continue;.*\n)*\s+const raw = variants\[variant\.suffix\];/);
  // the four variants the game picks among, with the bake's own dims
  const bakeVariants = [...bake.matchAll(/\{ suffix: '(__night[a-z]*)', bucket: '[A-Za-z]+', dim: Number\(process\.env\.BAKE_DIM(?:_DEEP)? \|\| ([0-9.]+)\)/g)]
    .map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(bakeVariants, Object.entries(painted.PAINTED_NIGHT_VARIANTS).map(([s, v]) => [s, v.dim]));
});

// A small wall: grey by day, dark at night, with two lit windows up high and a shop light at the foot.
function syntheticModel() {
  const W = 40; const H = 100;
  const day = Buffer.alloc(W * H * 4);
  const night = Buffer.alloc(W * H * 4);
  const set = (buf, x, y, rgb, a = 255) => { const i = (y * W + x) * 4; buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2]; buf[i + 3] = a; };
  for (let y = 10; y < H; y++) for (let x = 5; x < 35; x++) { set(day, x, y, [180, 180, 175]); set(night, x, y, [55, 55, 60]); }
  const box = (x0, y0, x1, y1, d, n) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { set(day, x, y, d); set(night, x, y, n); } };
  box(8, 20, 14, 26, [60, 70, 80], [250, 210, 140]);    // a window, dark glass by day, lit at night
  box(24, 40, 30, 46, [200, 195, 185], [240, 200, 130]); // a window in a pale wall, lit
  box(10, 90, 30, 97, [90, 90, 90], [255, 230, 180]);    // the shop front at street level
  return { W, H, day, night };
}

test('painted lights: each window and the shop front found as a light, the wall not', () => {
  const { W, H, day, night } = syntheticModel();
  const { id, lights } = painted.paintedNightLights(day, night, W, H);
  const at = (x, y) => id[y * W + x];
  assert.ok(at(11, 23) > 0 && at(27, 43) > 0 && at(20, 93) > 0, 'both windows and the shop lit');
  assert.equal(at(20, 60), 0, 'the plain wall is no light');
  assert.notEqual(at(11, 23), at(27, 43), 'separate windows are separate lights');
  assert.equal(lights[at(20, 93)].street, true, 'the shop front is the street\'s');
  assert.equal(lights[at(11, 23)].street, false);
});

test('a wall floodlit all over stays lit all night; only its lit panes go out, and look as the dark panes do', () => {
  const name = 'commercialBuilding3-08-H';
  const { luma: litLuma } = painted.FLOODLIT[name];
  const W = 80; const H = 200;
  const day = Buffer.alloc(W * H * 4); const night = Buffer.alloc(W * H * 4);
  const fill = (x0, y0, x1, y1, d, n) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { day.set([...d, 255], (y * W + x) * 4); night.set([...n, 255], (y * W + x) * 4); } };
  fill(5, 5, 75, 200, [190, 192, 192], [70, 80, 95]);
  fill(8, 10, 72, 60, [200, 200, 200], [160, 175, 185]);      // the floodlit part: far brighter than the wall, no lamp of its own
  fill(18, 18, 22, 22, [70, 90, 95], [245, 250, 245]);        // a lit pane in it
  const { id, lights } = painted.paintedNightLights(day, night, W, H, 1, litLuma);
  assert.equal(lights.length - 1, 1, 'one light: the pane');
  assert.equal(id[12 * W + 10], 0, 'the floodlit wall is none');
  const { variants } = painted.paintedNightVariants(day, night, W, H, name);
  const at = (buf, x, y) => [...buf.subarray((y * W + x) * 4, (y * W + x) * 4 + 3)];
  assert.ok(at(variants.__night, 20, 20)[0] > 200, 'lit at the peak');
  assert.ok(at(variants.__nightlamps, 20, 20)[0] < 80, 'dark with the last lamps');
  assert.ok(at(variants.__nightlamps, 10, 12)[0] > 130, 'the wall round it still floodlit');
});

test('painted night variants: the bake\'s facade, the day\'s alpha, lights nested from lamps to the peak', () => {
  const { W, H, day, night } = syntheticModel();
  const { variants, stats } = painted.paintedNightVariants(day, night, W, H, 'synthetic');
  const { mask, id, lights } = painted.paintedNightLights(day, night, W, H);
  const order = ['__nightlamps', '__nightdeep', '__nighthalf', '__night'];
  assert.deepEqual(Object.keys(variants).sort(), [...order].sort());
  const wall = (20 * 60 + 20) * 4;
  for (const suffix of order) {
    const raw = variants[suffix];
    const dim = painted.PAINTED_NIGHT_VARIANTS[suffix].dim;
    for (let i = 3; i < raw.length; i += 4) assert.equal(raw[i], day[i]);
    // the wall: the day art dimmed toward the bake's cool tint, never the painting's darker wall
    assert.equal(raw[wall], Math.round(180 * (1 - dim) + 180 * (0x8f / 255) * dim), suffix);
  }
  // the shop front is lit in every variant; a light lit in one variant is lit in every later one
  const litIn = (suffix) => new Set(lights.map((light, k) => k).filter((k) => k > 0 && (() => {
    for (let p = 0; p < W * H; p++) if (id[p] === k && mask[p] >= 0.5) return variants[suffix][p * 4] > night[p * 4] * 0.9;
    return false;
  })()));
  const sets = order.map(litIn);
  assert.ok(sets[0].has(id[93 * W + 20]), 'the shop at dusk');
  for (let v = 1; v < sets.length; v++) for (const k of sets[v - 1]) assert.ok(sets[v].has(k), `${order[v - 1]} ⊆ ${order[v]}`);
  assert.equal(stats.__night.lights, lights.length - 1, 'every light at the peak');
  assert.equal(stats.__nightlamps.lights, lights.filter((light) => light?.street).length, 'only the street at dusk');
});

test('every new building is as bright at night as the rest of the town, its lamps\' spill on its walls', () => {
  const { W, H, day, night } = syntheticModel();
  for (let x = 20; x < 30; x++) night.set([85, 80, 70], (70 * W + x) * 4);       // a lamp's light on the wall, no light itself
  const spot = (70 * W + 25) * 4; const wall = (20 * 60 + 20) * 4;
  for (const name of painted.AS_PAINTED) {
    const { variants } = painted.paintedNightVariants(day, night, W, H, name);
    for (const [suffix, { dim }] of Object.entries(painted.PAINTED_NIGHT_VARIANTS)) {
      const facade = Math.round(180 * (1 - dim) + 180 * (0x8f / 255) * dim);
      assert.equal(variants[suffix][wall], facade, `${name}${suffix}`);
      assert.ok(variants[suffix][spot] > facade + 3, `${name}${suffix} spill`);
    }
  }
});

test('a light keeps its colour, lifted with the brighter facade', () => {
  const { W, H, day, night } = syntheticModel();
  const { variants } = painted.paintedNightVariants(day, night, W, H, 'synthetic');
  const i = (23 * W + 11) * 4;
  const [r, g, b] = variants.__night.subarray(i, i + 3);
  assert.ok(r >= 245 && r >= g && g >= b, `warm and bright: ${r},${g},${b}`);
});
