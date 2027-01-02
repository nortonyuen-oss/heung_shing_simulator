'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { GRAPHICS_QUALITY } = require('../graphics-quality.js');

const root = path.join(__dirname, '..');
const shaders = path.join(root, 'node_modules/phaser/src/renderer/webgl/shaders/src');
const read = (file) => fs.readFileSync(file, 'utf8');

function load({ quality = 'high', touch = false } = {}) {
  const context = vm.createContext({
    SEA_FLOW_BASE_KEY: 'water_full', MAP_WIDTH: 10, MAP_HEIGHT: 10, console,
    getMemoryProfile: () => (touch ? 'low' : 'web'), getGraphicsSettings: () => GRAPHICS_QUALITY[quality],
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

test('高清 has the full sea, the other levels the simple one', () => {
  assert.deepEqual(['low', 'normal', 'high'].map((quality) => load({ quality }).getSeaWaterLevel()), ['simple', 'simple', 'full']);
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
  assert.equal(steps({ touch: true }, true), 30);
  assert.equal(steps({ touch: true, quality: 'normal' }, true), 60);
  assert.equal(steps({}, true), 60);
  // paced once, and again after the loop has put its own step back
  const game = load({ touch: true });
  const loop = { raf: { callback: () => {} } };
  game.paceSeaWaterFrames({ loop });
  const first = loop.raf.callback;
  game.paceSeaWaterFrames({ loop });
  assert.equal(loop.raf.callback, first);
  loop.raf.callback = () => {};
  game.paceSeaWaterFrames({ loop });
  assert.ok(loop.raf.callback.seaWaterPaced);
});
