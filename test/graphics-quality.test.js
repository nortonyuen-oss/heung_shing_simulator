'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const KEY = 'citybuilder.graphicsQuality';
const MARK = 'citybuilder.graphicsQualityRunning';

function load({ phone = false, saved = {}, fps = 60 } = {}) {
  const store = new Map(Object.entries(saved));
  const told = [];
  const heard = {};
  const scene = { time: { now: 0 }, sys: { game: { loop: { actualFps: fps } } } };
  const context = vm.createContext({
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    document: { visibilityState: 'visible', hidden: false, hasFocus: () => true, getElementById: () => ({ style: { display: 'none' } }), addEventListener: (name, fn) => { heard[name] = fn; } },
    getMemoryProfile: () => (phone ? 'low' : 'web'), t: (key, values) => `${key} ${values?.level || ''}`.trim(), showToast: (text) => told.push(text),
    clearVesselWakes: () => told.push('no wakes'), clearShoreReflections: () => told.push('no lights in the water'), activeScene: scene,
  });
  vm.runInContext(read('graphics-quality.js'), context);
  return { game: context, store, told, heard, scene, run(seconds, from = 21000) { for (let k = 0; k < seconds; k++) { scene.time.now = from + k * 1001; context.updateGraphicsQuality(scene, scene.time.now); } return context.getGraphicsQuality(); } };
}

test('a phone starts with 低階, a computer with 高清, and what the player picked is kept', () => {
  assert.equal(load({ phone: true }).game.getGraphicsQuality(), 'low');
  assert.equal(load().game.getGraphicsQuality(), 'high');
  for (const level of ['low', 'normal', 'high']) {
    const first = load({ phone: true });
    first.game.setGraphicsQuality(level);
    assert.equal(first.store.get(KEY), level);
    assert.equal(load({ phone: true, saved: { [KEY]: level } }).game.getGraphicsQuality(), level);
    assert.equal(load({ saved: { [KEY]: `auto-${level}` } }).game.getGraphicsQuality(), level);
  }
  const odd = load();
  odd.game.setGraphicsQuality('ultra');
  assert.equal(odd.game.getGraphicsQuality(), 'high');
});

test('a computer\'s old switches are read once as the nearest level', () => {
  const was = (saved) => load({ saved }).game.getGraphicsQuality();
  assert.equal(was({ 'citybuilder.seaFlow.v1': '"auto-simple"' }), 'normal');
  assert.equal(was({ 'citybuilder.seaFlow.v1': '"full"' }), 'high');
  assert.equal(was({ 'citybuilder.seaFlow.v1': 'false' }), 'low');
  assert.equal(was({ 'citybuilder.buildingLights.v1': 'false' }), 'low');
  assert.equal(was({ 'citybuilder.weatherEffects.v1': 'true' }), 'high');
});

test('each level asks for no less than the one below it', () => {
  const { GRAPHICS_QUALITY: q, GRAPHICS_QUALITY_ORDER: order } = require('../graphics-quality.js');
  assert.deepEqual(Object.keys(q), [...order]);
  assert.deepEqual(order.map((l) => q[l].canvas.phone), [1, 1.5, 2]);
  assert.deepEqual(order.map((l) => q[l].canvas.computer), [1, 1, 2]);
  assert.deepEqual(order.map((l) => q[l].waterEffects), [false, true, true]);
  assert.deepEqual(order.map((l) => q[l].nearArt), [false, true, true]);
  assert.deepEqual(order.map((l) => q[l].lean), [true, false, false]);
});

test('going to 低階 takes away the wakes and the lights already in the water', () => {
  const { game, told } = load();
  game.setGraphicsQuality('normal');
  assert.deepEqual(told, []);
  game.setGraphicsQuality('low');
  assert.deepEqual(told, ['no wakes', 'no lights in the water']);
});

test('a slow device goes down a level at a time; a computer whose player picked the level keeps it', () => {
  const phone = load({ phone: true, saved: { [KEY]: 'high' }, fps: 12 });
  assert.equal(phone.run(3), 'high');
  assert.equal(phone.run(1, 25000), 'normal');
  assert.equal(phone.store.get(KEY), 'auto-normal');
  assert.match(phone.told.at(-1), /graphicsQuality\.slow graphicsQuality\.normal/);
  assert.equal(phone.run(10, 26000), 'normal', 'left to settle first');
  const computer = load({ fps: 12 });
  assert.equal(computer.run(7), 'high');
  assert.equal(computer.run(1, 30000), 'normal');
  computer.scene.graphicsSettledAt = 0;
  assert.equal(computer.run(8, 60000), 'low');
  assert.equal(computer.run(30, 90000), 'low');
  assert.equal(load({ saved: { [KEY]: 'high' }, fps: 12 }).run(30), 'high');
  assert.equal(load({ fps: 40 }).run(30), 'high');
});

test('a phone closed by its browser starts again a level down; left in the ordinary way it does not', () => {
  const closed = load({ phone: true, saved: { [KEY]: 'high', [MARK]: '1' } });
  closed.game.watchGraphicsCrash();
  assert.equal(closed.game.getGraphicsQuality(), 'normal');
  closed.run(1);
  assert.match(closed.told.at(-1), /graphicsQuality\.crashed/);
  assert.ok(closed.store.has(MARK), 'and is watched at this level too');
  closed.game.markGraphicsRunning(false);
  assert.ok(!closed.store.has(MARK));
  const left = load({ phone: true, saved: { [KEY]: 'high' } });
  left.game.watchGraphicsCrash();
  assert.equal(left.game.getGraphicsQuality(), 'high');
  const computer = load({ saved: { [KEY]: 'high', [MARK]: '1' } });
  computer.game.watchGraphicsCrash();
  assert.equal(computer.game.getGraphicsQuality(), 'high');
  const low = load({ phone: true });
  low.run(1);
  assert.ok(!low.store.has(MARK), 'nothing lower to go to');
  const lost = load({ phone: true, saved: { [KEY]: 'high' } });
  lost.game.watchGraphicsCrash();
  lost.heard.webglcontextlost();
  assert.equal(lost.store.get(KEY), 'auto-normal');
});

test('the three levels are in both menus and every language, and the old switches are gone', () => {
  const html = read('index.html');
  for (const level of ['low', 'normal', 'high']) assert.match(html, new RegExp(`data-menu-action="graphics-${level}" id="menu-graphics-${level}"`));
  assert.match(read('mobile-ui.js'), /data-mobile-graphics-quality/);
  for (const old of ['weather-effects', 'dynamic-lighting', 'building-lights', 'canvas-resolution', 'sea-flow', 'vessel-wakes', 'shore-reflections', 'night-remote-darkness', 'yulan-night-tint']) {
    for (const file of ['index.html', 'topbar.js', 'mobile-ui.js']) assert.ok(!read(file).includes(`toggle-${old}`) && !read(file).includes(`menu-${old}`), `${old} in ${file}`);
  }
  for (const key of ['menu.graphicsQuality', 'menu.graphicsQuality.low', 'graphicsQuality.normal', 'graphicsQuality.slow', 'graphicsQuality.crashed']) {
    assert.equal(read('i18n.js').split(`'${key}':`).length - 1, 3, key);
  }
  assert.ok(html.indexOf('graphics-quality.js') > html.indexOf('memory-budget.js') && html.indexOf('graphics-quality.js') < html.indexOf('canvas-resolution.js'));
});
