const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const source = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');

function game() {
  const marked = [];
  const context = vm.createContext({ console, TILE_WIDTH: 100, marked, module: undefined });
  for (const name of ['road-pieces.js', 'road-tile-sets.js', 'road-piece-art.js']) vm.runInContext(source(name), context, { filename: name });
  vm.runInContext("function applyTileTextureDisplayScale() {} function markGroundChunkTile(scene, sprite) { marked.push(sprite); } function getTileSprite(scene, r, c) { return scene.tiles?.[r + ':' + c]; } function resolveModelAssetPath(p) { return p; }", context);
  const textures = new Set(), handlers = {}, asked = [];
  const load = {
    on: (name, fn) => { (handlers[name] ??= new Set()).add(fn); }, off: (name, fn) => handlers[name]?.delete(fn), once: (name, fn) => { (handlers[name] ??= new Set()).add(fn); },
    image: (key, file) => asked.push([key, file]), start: () => {},
  };
  const fire = (name, arg) => [...(handlers[name] || [])].forEach((fn) => fn(arg));
  const scene = { load, textures: { exists: (key) => textures.has(key) } };
  const sprite = () => { const s = { scene, texture: { key: 'plain' }, setTexture(key) { s.texture = { key }; } }; return s; };
  const wear = (s, key, variant, set = 'newRoadTiles') => vm.runInContext('applyRoadLineTexture', context)(scene, s, key, variant, set, 'plain');
  return { context, scene, textures, asked, fire, sprite, wear, marked, run: (code) => vm.runInContext(code, context) };
}
const KEY = 'roads_new_road_straight_v__lines_stop_n_alr';

test('a road picture is asked for once, and the tiles that wait for it put it on together', async () => {
  const g = game(), a = g.sprite(), b = g.sprite(), other = g.sprite();
  assert.equal(g.wear(a, 'road_straight_v', 'stop_n_alr'), false);
  g.wear(b, 'road_straight_v', 'stop_n_alr');
  g.wear(other, 'road_straight_v', 'stop_n_alr');
  assert.equal(a.texture.key, 'plain', 'the plain one until then');
  assert.equal(a.__roadVariant, 'stop_n_alr', 'but what it is, at once');
  g.wear(other, 'road_straight_v', null);   // the road changed meanwhile
  await null;
  assert.deepEqual(g.asked.map((x) => [...x]), [[KEY, 'Models/roads/road_straight_v__lines_stop_n_alr.png']]);
  g.textures.add(KEY);
  g.fire(`filecomplete-image-${KEY}`);
  assert.deepEqual([a, b, other].map((s) => s.texture.key), [KEY, KEY, 'plain']);
  assert.deepEqual(g.marked, [a, b], 'the far view is drawn again there');
  const late = g.sprite();
  assert.equal(g.wear(late, 'road_straight_v', 'stop_n_alr'), true);
  assert.equal(late.texture.key, KEY);
});

test('a picture that does not come is not asked for again, and the plain one stays', async () => {
  const g = game(), a = g.sprite();
  g.wear(a, 'road_straight_v', 'stop_n_alr');
  await null;
  g.fire('loaderror', { key: KEY });
  assert.equal(a.texture.key, 'plain');
  g.wear(a, 'road_straight_v', 'stop_n_alr');
  await null;
  assert.equal(g.asked.length, 1);
});

test('the classic roads have no pictures of markings, and the game starts with the plain pieces alone', () => {
  const g = game(), a = g.sprite();
  g.wear(a, 'road_straight_v', 'stop_n_alr', 'classic');
  assert.equal(a.__roadVariant, null);
  const first = g.run("getRoadPiecePreloads('newRoadTiles')").map((x) => x.path);
  assert.equal(first.length, 28, 'every shape, and two ramps over their decks');
  first.forEach((file) => assert.ok(fs.existsSync(path.join(ROOT, file)), file));
  assert.ok(g.run("isRoadCrossingVariant('dualCross_n_o') && isRoadCrossingVariant('zebraCrossingNS') && !isRoadCrossingVariant('dual_n_o') && !isRoadCrossingVariant(null)"));
});

test('the page loads the road\'s files in the order they need each other', () => {
  const html = source('index.html'), at = (name) => html.indexOf(`src="${name}`);
  const names = ['road-pieces.js', 'road-tile-sets.js', 'road-piece-art.js'];
  names.concat('road-line-variants.js').forEach((name) => assert.ok(at(name) > 0, name));
  assert.ok(at(names[0]) < at(names[1]));
  assert.ok(!/road-line-(markings|warp|calibrator)\.js/.test(html));
});
