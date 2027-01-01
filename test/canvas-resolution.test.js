const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function fresh(saved = {}, globals = {}) {
  const store = new Map(Object.entries(saved));
  const keep = {};
  const set = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    document: { addEventListener() {}, getElementById: () => null, visibilityState: 'visible' }, addEventListener: undefined, matchMedia: undefined, ...globals };
  Object.entries(set).forEach(([k, v]) => { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); });
  delete require.cache[require.resolve('../canvas-resolution.js')];
  const api = require('../canvas-resolution.js');
  return { api, store, done: () => { Object.entries(keep).forEach(([k, d]) => { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }); delete globalThis.heungShingCanvasPixelRatio; } };
}

test('高清 follows the screen up to two, within what the device can fill', () => {
  const { api, done } = fresh();
  try {
    const ratio = (w, h, screenRatio, phone = false, level = 'high') => api.computeCanvasPixelRatio(w, h, { level, screenRatio, phone });
    assert.equal(ratio(1440, 900, 1), 1);
    assert.equal(ratio(1440, 900, 1.5), 1.5);
    assert.equal(ratio(1440, 900, 2), 2);
    assert.equal(ratio(393, 852, 3, true), 2, 'a phone has two at the most');
    assert.equal(ratio(393, 852, 3, true, 'standard'), 1);
    const big = ratio(2560, 1440, 2);
    assert.ok(big > 1.25 && big < 2 && big * big * 2560 * 1440 <= api.CANVAS_RESOLUTION.maxPixels.computer * 1.001);
    assert.equal(ratio(3840, 2160, 2), 1, 'no half measures worth nothing');
  } finally { done(); }
});

// a canvas and its context as the browser has them: sizes on the prototypes
function fakeGame() {
  const calls = [];
  class Canvas { constructor() { this._w = 400; this._h = 800; this.style = {}; } get width() { return this._w; } set width(v) { this._w = v; } get height() { return this._h; } set height(v) { this._h = v; } }
  const canvas = new Canvas();
  class Gl {
    get drawingBufferWidth() { return canvas._w; } get drawingBufferHeight() { return canvas._h; }
    viewport(...a) { calls.push(['viewport', ...a]); } scissor(...a) { calls.push(['scissor', ...a]); } bindFramebuffer() {}
  }
  const gl = new Gl();
  const renderer = { gl, width: 400, height: 800, flush() {}, resize(w, h) { gl.viewport(0, 0, w, h); } };
  return { canvas, gl, calls, renderer };
}

test('only the graphics card hears of the finer pixels', () => {
  const { api, done } = fresh({}, { devicePixelRatio: 2, document: { addEventListener() {}, visibilityState: 'visible' } });
  try {
    const game = fakeGame();
    assert.equal(api.installCanvasResolution(game), true);
    assert.equal(game.canvas._w, 800); assert.equal(game.canvas._h, 1600);
    assert.equal(game.canvas.width, 400, 'to the game the canvas is the page\'s size');
    assert.equal(game.canvas.style.width, '400px');
    assert.equal(game.gl.drawingBufferHeight, 800);
    assert.equal(globalThis.heungShingCanvasPixelRatio, 2);
    assert.deepEqual(game.calls.at(-1), ['viewport', 0, 0, 800, 1600]);
    game.gl.scissor(10, 20, 30, 40);
    assert.deepEqual(game.calls.at(-1), ['scissor', 20, 40, 60, 80]);
    game.gl.bindFramebuffer(1, {});
    game.gl.viewport(0, 0, 512, 512);
    assert.deepEqual(game.calls.at(-1), ['viewport', 0, 0, 512, 512], 'a picture drawn on is its own size');
    game.gl.bindFramebuffer(1, null);
    game.canvas.width = 500;
    assert.equal(game.canvas._w, 1000);
    api.setCanvasResolution('standard');
    assert.equal(game.canvas._w, 500); assert.equal(globalThis.heungShingCanvasPixelRatio, 1);
  } finally { done(); }
});

test('a phone closed by its browser in 高清 starts in 標準', () => {
  const { api, store, done } = fresh({ 'citybuilder.canvasResolutionRunning': '1' }, { devicePixelRatio: 3, getMemoryProfile: () => 'low' });
  try {
    const game = fakeGame();
    api.installCanvasResolution(game);
    assert.equal(api.getCanvasResolution(), 'standard');
    assert.equal(store.get('citybuilder.canvasResolution'), 'auto-standard');
    assert.equal(game.canvas._w, 400);
  } finally { done(); }
});

test('the picture\'s item is in both menus, in three languages', () => {
  assert.match(source('index.html'), /data-menu-action="toggle-canvas-resolution" id="menu-canvas-resolution"/);
  assert.match(source('topbar.js'), /case 'toggle-canvas-resolution':\s*if \(typeof cycleCanvasResolution === 'function'\) cycleCanvasResolution\(\);/);
  assert.match(source('mobile-ui.js'), /'canvas-resolution', 'sea-flow'/);
  for (const key of ['menu.canvasResolution', 'menu.canvasResolution.standard', 'menu.canvasResolution.high', 'canvasResolution.movedToStandard', 'canvasResolution.crashedToStandard']) {
    assert.equal(source('i18n.js').split(`'${key}':`).length - 1, 3, key);
  }
});
