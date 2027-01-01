// 甲級寫字樓: the 23 Grade A office towers (scripts/source-art/gradeAOffices) in the commercial zone,
// and the mirrored art the 3x4 ones wear in the odd map turns (zone-mirror-art.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const ASSETS = JSON.parse(source('scripts/source-art/gradeAOffices/assets.json')).assets;

function pngSize(file) {
  const head = fs.readFileSync(file).subarray(0, 24);
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

function sliceFunctions(file, first, last) {
  const text = source(file);
  const start = text.indexOf(`function ${first}(`);
  const end = text.indexOf('\n}\n', text.indexOf(`function ${last}(`, start)) + 3;
  assert.ok(start >= 0 && end > start, `${first}..${last} in ${file}`);
  return text.slice(start, end);
}

function commercialSets() {
  const context = vm.createContext({});
  vm.runInContext(source('model-catalog.js'), context, { filename: 'model-catalog.js' });
  vm.runInContext(sliceFunctions('model-assets.js', 'sortModelFiles', 'createModelEntries'), context);
  Object.assign(context, {
    DEFAULT_BUILDING_ANCHOR_MODE: 'bottom',
    resolveModelAssetPath: (value) => `staged/${value}`,
    getManifestZoneModelMetadata: () => null,
  });
  return { context, sets: vm.runInContext('COMMERCIAL_BUILDING_MODEL_SETS', context) };
}

test('every office is on its lot in a power-of-two picture, the 3x4 ones with a true mirror', async () => {
  const sharp = require('sharp');
  assert.equal(ASSETS.length, 23);
  for (const asset of ASSETS) {
    const file = path.join(ROOT, 'Models/commercial', `${asset.lot}x${asset.lot}`, `${asset.name}.png`);
    assert.ok(fs.existsSync(path.join(ROOT, 'scripts/source-art/gradeAOffices/original', `${asset.id}.png`)), `${asset.id} original kept`);
    const { width, height } = pngSize(file);
    assert.equal(width, 1024, asset.name);
    // one is drawn from a model true to scale now, 412 m high
    assert.ok(asset.replacedBy ? height === 4096 : height === 1024 || height === 2048, `${asset.name} is ${width}x${height}`);
    const mirror = file.replace(/\.png$/, '_m.png');
    assert.equal(fs.existsSync(mirror), asset.plan !== `${asset.lot}x${asset.lot}`, `${asset.name}: a mirror only for a plate that is not square`);
    if (!fs.existsSync(mirror)) continue;
    const [a, b] = await Promise.all([sharp(file).flop().ensureAlpha().raw().toBuffer(), sharp(mirror).ensureAlpha().raw().toBuffer()]);
    assert.ok(a.equals(b), `${asset.name}_m is its mirror image`);
  }
  assert.deepEqual(ASSETS.filter((asset) => asset.plan === '3x4').map((asset) => asset.id), ['A16', 'A18']);
  assert.deepEqual(ASSETS.filter((asset) => asset.name.endsWith('-UH')).map((asset) => asset.id).sort(), ['A08', 'A09', 'A12', 'A24']);
});

test('the offices join the commercial sets after every older model, so saved slots keep their art', () => {
  const { sets } = commercialSets();
  const old = {
    2: ['2-02-H', '2-03-M', '2-04-M', '2-05-L', '2-06-L'],
    3: ['3-03-M', '3-04-H', '3-07-M', '3-09-M', '3-10-M', '3-11-H', '3-01-H', '3-05-UH', '3-08-H', '3-12-M', '3-13-H'],
    4: ['4-01-H', '4-02-H', '4-03-L', '4-04-L'],
  };
  Object.entries(old).forEach(([n, names]) => {
    const config = sets.find((set) => set.footprintCols === Number(n));
    const added = ASSETS.filter((asset) => asset.lot === Number(n)).map((asset) => `${asset.name}.png`);
    const expected = [...names.map((name) => `commercialBuilding${name}.png`), ...added];
    // (art added later still comes after them: 彌敦道, test/nathan-road.test.js)
    assert.deepEqual([...config.preferredFiles].slice(0, expected.length), expected, `${n}x${n} preferred order`);
    assert.deepEqual([...config.fallbackSourceFiles].slice(0, expected.length), expected, `${n}x${n} fallback list`);
  });
  const fourByFour = sets.find((set) => set.footprintCols === 4);
  assert.deepEqual([...fourByFour.mirroredFiles], ['commercialBuilding4-06-H.png', 'commercialBuilding4-07-H.png']);
});

test('a mirror file never takes a model slot; its model carries it', () => {
  const { context, sets } = commercialSets();
  context.config = sets.find((set) => set.footprintCols === 4);
  for (const ext of ['png', 'webp']) {
    context.files = fs.readdirSync(path.join(ROOT, 'Models/commercial/4x4')).filter((file) => file.endsWith('.png'))
      .map((file) => file.replace(/\.png$/, `.${ext}`));
    const models = vm.runInContext('createModelEntries(config.keyPrefix, sortModelFiles(files, config), config)', context);
    assert.equal(models.length, 10, ext);
    assert.ok(models.every((model) => !/_m\./.test(model.sourceFileName)), ext);
    const mirrored = models.filter((model) => model.mirror);
    assert.deepEqual(Array.from(mirrored, (model) => model.key), ['commercial_building_4x4_5', 'commercial_building_4x4_6'], ext);
    assert.deepEqual({ ...mirrored[0].mirror }, {
      key: 'commercial_building_4x4_5_m',
      sourceFileName: `commercialBuilding4-06-H_m.${ext}`,
      logicalPath: `Models/commercial/4x4/commercialBuilding4-06-H_m.${ext}`,
      path: `staged/Models/commercial/4x4/commercialBuilding4-06-H_m.${ext}`,
    });
    assert.equal(models[4].commercialTier, 'UH');
  }
});

function mirrorHarness() {
  const loaded = new Set(['office', 'plain']);
  const requests = [];
  const context = vm.createContext({
    mapRotation: 0,
    houseModelSets: {},
    industrialBuildingModels: [],
    commercialBuildingModels: [
      { key: 'office', path: 'office.webp', mirror: { key: 'office_m', path: 'office_m.webp', logicalPath: 'office_m.png' } },
      { key: 'plain', path: 'plain.webp' },
    ],
    getAllZoneModels() { return [...this.commercialBuildingModels]; },
    normalizeSpriteBuildingOptions: () => ({ originX: 0.48, originY: 0.97, offsetX: 2 }),
    applyBuildingGroundFit: (scene, key, options) => options,
    positionBuilding: (scene, sprite) => { sprite.positioned = (sprite.positioned || 0) + 1; },
    markBuildingNightArtDirty: () => {},
    requestZoneModelTexture: (scene, model, callback) => { requests.push({ model, callback }); return false; },
  });
  context.getAllZoneModels = context.getAllZoneModels.bind(context);
  vm.runInContext(source('zone-mirror-art.js'), context, { filename: 'zone-mirror-art.js' });
  const scene = { textures: { exists: (key) => loaded.has(key) }, buildingSprites: new Map() };
  const sprite = (key) => ({
    active: true, logicalSpriteKey: key, renderTextureKey: key, footprintCols: 4, footprintRows: 4,
    originX: 0.48, originY: 0.97,
    setTexture(k) { this.texture = { key: k }; },
    setOrigin(x, y) { this.originX = x; this.originY = y; },
  });
  return { context, scene, loaded, requests, sprite };
}

test('in the odd turns a 3x4 office wears its mirror, fetched first, on the same lot', () => {
  const { context, scene, loaded, requests, sprite } = mirrorHarness();
  const office = sprite('office');
  const plain = sprite('plain');
  scene.buildingSprites.set('1:1', office).set('1:2', office).set('5:5', plain);
  assert.equal(context.refreshZoneMirrorArtSprites(scene), 0, 'the plain view needs nothing');

  context.mapRotation = 1;
  assert.equal(context.refreshZoneMirrorArtSprites(scene), 0, 'the mirror is not loaded yet');
  assert.equal(office.renderTextureKey, 'office', 'the art stays up until the mirror arrives');
  assert.equal(requests.length, 1, 'one request for a building on four tiles');
  assert.equal(requests[0].model.key, 'office_m');
  assert.equal(requests[0].model.path, 'office_m.webp');
  context.refreshZoneMirrorArtSprites(scene);
  assert.equal(requests.length, 1, 'not asked for twice');

  loaded.add('office_m');
  requests[0].callback(true);
  assert.equal(office.texture.key, 'office_m');
  assert.equal(office.renderTextureKey, 'office_m');
  assert.equal(office.__zoneMirrored, true);
  assert.equal(office.originX, 0.52, 'its anchor mirrored');
  assert.equal(office.originY, 0.97);
  assert.equal(office.spriteOffsetX, -2);
  assert.equal(office.__dayTextureKey, null, 'the night art is looked up again');
  assert.equal(plain.texture, undefined, 'a square model is left alone');

  context.mapRotation = 2;
  assert.equal(context.refreshZoneMirrorArtSprites(scene), 1);
  assert.equal(office.texture.key, 'office');
  assert.equal(office.__zoneMirrored, false);
  assert.equal(office.originX, 0.48);
  assert.equal(office.spriteOffsetX, 2);

  context.mapRotation = 3;
  assert.equal(context.refreshZoneMirrorArtSprites(scene), 1, 'the mirror, loaded now, swaps at once');
  assert.equal(office.texture.key, 'office_m');

  // redeveloped into a square model: swapZoneBuildingModel drew its art, the flag goes
  office.logicalSpriteKey = 'plain';
  context.syncZoneMirrorArt(scene, office);
  assert.equal(office.__zoneMirrored, false);
});

test('a browser stand-in waits for its own art before it is mirrored', () => {
  const { context, scene, requests, sprite } = mirrorHarness();
  context.mapRotation = 1;
  const office = sprite('office');
  office.__artPending = true;
  assert.equal(context.syncZoneMirrorArt(scene, office), false);
  assert.equal(requests.length, 0);
});

test('a mirrored office wears its mirror\'s night art, never the unmirrored one', () => {
  const index = new Map([['commercialBuilding4-06-H', 'a'], ['commercialBuilding4-06-H_m', 'b'], ['commercialBuilding4-07-H', 'c']]);
  const context = vm.createContext({
    buildBuildingNightTextureIndex: () => index,
    getFixedBuildingModelBySpriteKey: () => null,
  });
  vm.runInContext(sliceFunctions('day-night-lighting.js', 'getBuildingNightSlug', 'getBuildingNightSlug'), context);
  const slug = (file, mirrored) => context.getBuildingNightSlug({ __zoneMirrored: mirrored }, { sourceFileName: file });
  assert.equal(slug('commercialBuilding4-06-H.webp', false), 'commercialBuilding4-06-H');
  assert.equal(slug('commercialBuilding4-06-H.webp', true), 'commercialBuilding4-06-H_m');
  assert.equal(slug('commercialBuilding4-07-H.webp', true), null, 'no mirrored bake yet: no night art');
  const sprite = { __zoneMirrored: false };
  context.getBuildingNightSlug(sprite, { sourceFileName: 'commercialBuilding4-06-H.webp' });
  sprite.__zoneMirrored = true;
  assert.equal(context.getBuildingNightSlug(sprite, { sourceFileName: 'commercialBuilding4-06-H.webp' }), 'commercialBuilding4-06-H_m', 'the memo notices the turn');
});

test('the mirror art is wired into the map turn, placement, redevelopment, the live glows and the bake', () => {
  assert.match(source('index.html'), /<script src="building-rotation-art\.js"><\/script>\n\s*<script src="zone-mirror-art\.js"><\/script>/);
  const rotate = sliceFunctions('main.js', 'rotateMap', 'rotateMap');
  assert.match(rotate, /refreshZoneMirrorArtSprites\(scene\)/);
  const place = sliceFunctions('building-placement.js', 'placeSpriteBuilding', 'placeSpriteBuilding');
  assert.equal((place.match(/syncZoneMirrorArt\(scene, building\)/g) || []).length, 2, 'on placement and when the browser\'s art lands');
  const swap = sliceFunctions('sim-growth.js', 'swapZoneBuildingModel', 'swapZoneBuildingModel');
  assert.match(swap, /sprite\.logicalSpriteKey = newModel\.key;[\s\S]*syncZoneMirrorArt\(scene, sprite\)/);
  assert.match(source('building-lighting.js'), /mirrored: !!sprite\.__zoneMirrored/);
  assert.match(source('building-lighting.js'), /x: \(nx\(p\[0\]\) - glow\.originX\)/);
  assert.match(source('scripts/bake-night-textures.js'), /staged\.get\(`\$\{slug\}_m`\)/);
});
