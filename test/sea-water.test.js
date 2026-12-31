'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const shaders = path.join(root, 'node_modules/phaser/src/renderer/webgl/shaders/src');
const read = (file) => fs.readFileSync(file, 'utf8');

function load({ saved = null, touch = false, crashed = false } = {}) {
  const store = new Map(saved === null ? [] : [['citybuilder.seaFlow.v1', JSON.stringify(saved)]]);
  if (crashed) store.set('citybuilder.seaWaterRunning.v1', '1');
  const context = vm.createContext({
    SEA_FLOW_SETTING_KEY: 'citybuilder.seaFlow.v1', SEA_FLOW_BASE_KEY: 'water_full', MAP_WIDTH: 10, MAP_HEIGHT: 10,
    localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) },
    getMemoryProfile: () => (touch ? 'low' : 'web'), t: (key) => key,
    isTouchUiProfile: () => touch, console, store,
  });
  vm.runInContext(read(path.join(root, 'sea-water.js')), context);
  return context;
}

test('the sea is added to both of Phaser\'s sprite shaders, and to nothing else', () => {
  const { addSeaWaterToShader } = load();
  const bundled = (name) => read(path.join(shaders, name));
  for (const name of ['Multi', 'Mobile']) {
    const out = addSeaWaterToShader(bundled(`${name}.vert`), bundled(`${name}.frag`));
    assert.ok(out, `${name} shader not recognised`);
    assert.match(out.vertex, /varying vec2 outSeaScreen;[\s\S]*void main[\s\S]*outSeaScreen = inPosition;/);
    // (outside the loop the Multi shader's texture list is unrolled from)
    assert.match(out.fragment, /vec4 seaWater[\s\S]*void main[\s\S]*seaWater\(texture, outTintEffect - 3\.0\)[\s\S]*gl_FragColor = color;/);
    assert.equal(out.fragment.match(/seaWater \(/g).length, 1);
  }
  assert.equal(addSeaWaterToShader('void main () {}', 'void main () {}'), null);
});

test('computers get the full sea, phones the simple one, and what the player picked is kept', () => {
  assert.equal(load().getSeaWaterLevel(), 'full');
  assert.equal(load({ touch: true }).getSeaWaterLevel(), 'simple');
  assert.equal(load({ touch: true, saved: 'full' }).getSeaWaterLevel(), 'full');
  // the old on/off setting
  assert.equal(load({ saved: false }).getSeaWaterLevel(), 'off');
  assert.equal(load({ saved: true }).getSeaWaterLevel(), 'full');
  assert.equal(load({ saved: true, touch: true }).getSeaWaterLevel(), 'simple');
  // moved to simple for its speed: stays so
  const slow = load();
  slow.setSeaWaterLevel('simple', { auto: true });
  assert.equal(slow.store.get('citybuilder.seaFlow.v1'), '"auto-simple"');
  assert.equal(load({ saved: 'auto-simple' }).getSeaWaterLevel(), 'simple');
});

test('open sea, shores and the map\'s rim are marked for the shader, and land is not', () => {
  const { markSeaWaterTile } = load();
  const mark = (key, row, col, drawn = true, tintFill = false) => {
    const tile = { __terrainTextureKey: key, tintFill };
    markSeaWaterTile(tile, row, col, drawn);
    return tile.tintFill;
  };
  assert.equal(mark('water_full', 5, 5), 4);
  assert.equal(mark('water_full', 0, 5), 3);
  assert.equal(mark('water_edge_n', 5, 5), 3);
  assert.equal(mark('beach_edge_n', 5, 5), 3);
  assert.equal(mark('ground_full', 5, 5), false);
  assert.equal(mark('ground_full', 5, 5, true, 4), false); // reclaimed
  assert.equal(mark('water_full', 5, 5, false, 4), false); // the full sea switched off
});

test('a clear evening\'s sea glitters until the sun is down; no other hour or weather does', () => {
  const sea = load();
  let clear = true;
  Object.assign(sea, { getAstronomyVisualDay: () => ({ sunsetMinutes: 1080 }), isClearSkyCondition: () => clear });
  assert.deepEqual({ ...sea.getSeaWaterSun(720) }, { glitter: 0, sheen: 0, low: 0 });
  const golden = sea.getSeaWaterSun(1080 - 35);
  assert.equal(golden.glitter, 1);
  assert.ok(golden.low < 0.5, 'a white sun first');
  const last = sea.getSeaWaterSun(1080);
  assert.ok(last.glitter === 1 && last.low === 1 && last.sheen > 0.9);
  const after = sea.getSeaWaterSun(1080 + 20);
  assert.ok(after.glitter === 0 && after.sheen > 0.3, 'the sky stays on the water a while');
  assert.equal(sea.getSeaWaterSun(1080 + 60).sheen, 0);
  clear = false;
  assert.equal(sea.getSeaWaterSun(1080 - 20).glitter, 0);
});

test('a phone gets the lighter sea shader: fewer waves, one layer of sparks', () => {
  const { addSeaWaterToShader } = load();
  const source = (name) => read(path.join(shaders, name));
  const [full, lite] = [false, true].map((phone) => addSeaWaterToShader(source('Mobile.vert'), source('Mobile.frag'), phone).fragment);
  assert.match(full, /#define SEA_WAVES 8/);
  assert.doesNotMatch(full, /#define SEA_LITE/);
  assert.match(lite, /#define SEA_LITE\n#define SEA_WAVES 5/);
  for (const out of [full, lite]) assert.ok(out.indexOf('#define SEA_WAVES') < out.indexOf('i < SEA_WAVES'), 'defined before it is used');
});

test('a phone closed with the full sea on screen starts again with the simple one; a computer does not', () => {
  const phone = load({ touch: true, saved: 'full', crashed: true });
  phone.watchSeaWaterCrash();
  assert.equal(phone.getSeaWaterLevel(), 'simple');
  assert.equal(phone.store.get('citybuilder.seaFlow.v1'), '"auto-simple"');
  assert.equal(phone.store.has('citybuilder.seaWaterRunning.v1'), false);
  // left in the ordinary way: what the player picked is kept
  const left = load({ touch: true, saved: 'full' });
  left.watchSeaWaterCrash();
  assert.equal(left.getSeaWaterLevel(), 'full');
  const computer = load({ saved: 'full', crashed: true });
  computer.watchSeaWaterCrash();
  assert.equal(computer.getSeaWaterLevel(), 'full');
});

test('the mark is kept only while the full sea is on a phone\'s screen', () => {
  const key = 'citybuilder.seaWaterRunning.v1';
  const phone = load({ touch: true, saved: 'full' });
  vm.runInContext('seaWaterShaders = [];', phone);
  phone.markSeaWaterRunning(true);
  assert.ok(phone.store.has(key));
  phone.markSeaWaterRunning(false);
  assert.ok(!phone.store.has(key));
  phone.markSeaWaterRunning(true);
  phone.setSeaWaterLevel('simple');
  assert.ok(!phone.store.has(key));
});

test('a phone slow with the full sea is moved to the simple one in four seconds, picked or not; a computer that picked it keeps it', () => {
  const run = (options, seconds) => {
    const game = load(options);
    vm.runInContext('seaWaterShaders = [];', game);
    const tiles = new Map([[1, { tintFill: 4 }]]);
    const scene = { activeTerrainSpriteIds: new Set([1]), tileSprites: tiles, sys: { game: { loop: { actualFps: 12 } } } };
    for (let k = 0; k < seconds; k++) game.watchSeaWaterFrameRate(scene, 21000 + k * 1001);
    return game.getSeaWaterLevel();
  };
  assert.equal(run({ touch: true, saved: 'full' }, 3), 'full');
  assert.equal(run({ touch: true, saved: 'full' }, 4), 'simple');
  assert.equal(run({ saved: 'full' }, 30), 'full');
  assert.equal(run({}, 9), 'full');
  assert.equal(run({}, 10), 'simple');
});

test('a phone draws the full sea at thirty pictures a second, and everything else at the screen\'s own rate', () => {
  const steps = (options, drawn) => {
    const game = load(options);
    if (drawn) vm.runInContext('seaWaterShaders = [];', game);
    let count = 0;
    const loop = { raf: { callback: () => { count += 1; } } };
    game.paceSeaWaterFrames({ loop });
    for (let k = 0; k < 60; k++) loop.raf.callback(1000 + k * (1000 / 60));
    return count;
  };
  assert.equal(steps({ touch: true, saved: 'full' }, true), 30);
  assert.equal(steps({ touch: true, saved: 'simple' }, true), 60);
  assert.equal(steps({ saved: 'full' }, true), 60);
  // paced once, and again after the loop has put its own step back
  const game = load({ touch: true, saved: 'full' });
  const loop = { raf: { callback: () => {} } };
  game.paceSeaWaterFrames({ loop });
  const first = loop.raf.callback;
  game.paceSeaWaterFrames({ loop });
  assert.equal(loop.raf.callback, first);
  loop.raf.callback = () => {};
  game.paceSeaWaterFrames({ loop });
  assert.ok(loop.raf.callback.seaWaterPaced);
});
