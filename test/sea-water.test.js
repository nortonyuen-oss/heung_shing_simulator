'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const shaders = path.join(root, 'node_modules/phaser/src/renderer/webgl/shaders/src');
const read = (file) => fs.readFileSync(file, 'utf8');

function load({ saved = null, touch = false } = {}) {
  const store = new Map(saved === null ? [] : [['citybuilder.seaFlow.v1', JSON.stringify(saved)]]);
  const context = vm.createContext({
    SEA_FLOW_SETTING_KEY: 'citybuilder.seaFlow.v1', SEA_FLOW_BASE_KEY: 'water_full', MAP_WIDTH: 10, MAP_HEIGHT: 10,
    localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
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
