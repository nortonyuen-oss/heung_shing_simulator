// The map drawn at the screen's own pixels.
//
// A phone's or a good laptop's screen has two or three pixels to each of the page's. The map's canvas had one, blown up
// by the browser. 畫質 (graphics-quality.js) gives the canvas up to two a side. Nothing in the game or in Phaser works in
// the finer pixels: the canvas says it is the page's size, and only what reaches the graphics card about the canvas itself
// - how big it is, which part of it to draw on - is multiplied (installCanvasResolution). So zoom, pointers, culling and
// the size of everything are the same either way.

const CANVAS_RESOLUTION = Object.freeze({
  worthwhile: 1.25,                              // a screen with fewer pixels than this to the page's has nothing to gain
  maxPixels: Object.freeze({ computer: 6.5e6, phone: 2.6e6 }),
});

let canvasResolutionInstalled = null;   // { game, apply }

function isCanvasResolutionPhone() {
  return typeof getMemoryProfile === 'function' && getMemoryProfile() === 'low';
}

// The most pixels the level has to a page's pixel.
function getCanvasPixelLimit() {
  return typeof getGraphicsSettings === 'function' ? getGraphicsSettings().canvas[isCanvasResolutionPhone() ? 'phone' : 'computer'] : 1;
}

// How many canvas pixels to a page's pixel, each way, for a canvas of this size.
function computeCanvasPixelRatio(width, height, { limit = 1, screenRatio, phone } = {}) {
  const screen = Number(screenRatio) || 1;
  if (limit <= 1 || screen < CANVAS_RESOLUTION.worthwhile) return 1;
  const most = Math.sqrt(CANVAS_RESOLUTION.maxPixels[phone ? 'phone' : 'computer'] / Math.max(1, width * height));
  const ratio = Math.min(screen, limit, most);
  return ratio < CANVAS_RESOLUTION.worthwhile ? 1 : ratio;
}

// After the level has changed.
function applyCanvasResolution() {
  canvasResolutionInstalled?.apply();
}

// On a booted game with a WebGL renderer: its canvas and what it tells the graphics card of it.
function installCanvasResolution(game) {
  const renderer = game?.renderer, gl = renderer?.gl, canvas = game?.canvas;
  if (!gl || !canvas || canvasResolutionInstalled?.game === game) return false;
  const proto = Object.getPrototypeOf(canvas);
  const own = { width: Object.getOwnPropertyDescriptor(proto, 'width'), height: Object.getOwnPropertyDescriptor(proto, 'height') };
  const glProto = Object.getPrototypeOf(gl);
  const buffer = { width: Object.getOwnPropertyDescriptor(glProto, 'drawingBufferWidth'), height: Object.getOwnPropertyDescriptor(glProto, 'drawingBufferHeight') };
  if (!own.width?.set || !own.height?.set || !buffer.width?.get || !buffer.height?.get) return false;
  const size = { width: canvas.width, height: canvas.height };   // the page's px: what the canvas says it is
  let ratio = 1;
  let onCanvas = true;   // drawing on the canvas itself, not on a picture

  const resize = () => {
    ratio = computeCanvasPixelRatio(size.width, size.height, { limit: getCanvasPixelLimit(), screenRatio: globalThis.devicePixelRatio, phone: isCanvasResolutionPhone() });
    globalThis.heungShingCanvasPixelRatio = ratio;
    ['width', 'height'].forEach((side) => {
      const px = Math.round(size[side] * ratio);
      if (own[side].get.call(canvas) !== px) own[side].set.call(canvas, px);
      canvas.style[side] = `${size[side]}px`;
    });
  };
  ['width', 'height'].forEach((side) => Object.defineProperty(canvas, side, {
    configurable: true, enumerable: true,
    get: () => size[side],
    set: (value) => { size[side] = Math.max(0, Math.floor(Number(value) || 0)); resize(); },
  }));
  Object.defineProperty(gl, 'drawingBufferWidth', { configurable: true, get: () => Math.round(buffer.width.get.call(gl) / ratio) });
  Object.defineProperty(gl, 'drawingBufferHeight', { configurable: true, get: () => Math.round(buffer.height.get.call(gl) / ratio) });

  const bindFramebuffer = gl.bindFramebuffer;
  gl.bindFramebuffer = (target, framebuffer) => { onCanvas = !framebuffer; bindFramebuffer.call(gl, target, framebuffer); };
  ['viewport', 'scissor'].forEach((name) => {
    const inner = gl[name];
    gl[name] = (x, y, width, height) => {
      if (!onCanvas || ratio === 1) { inner.call(gl, x, y, width, height); return; }
      const left = Math.round(x * ratio), bottom = Math.round(y * ratio);
      inner.call(gl, left, bottom, Math.round((x + width) * ratio) - left, Math.round((y + height) * ratio) - bottom);
    };
  });

  const apply = () => {
    resize();
    renderer.flush?.();
    renderer.resize(renderer.width, renderer.height);
    const scene = typeof activeScene !== 'undefined' ? activeScene : null;
    if (scene) { scene.terrainViewportCacheKey = null; scene.__lodCheckedAt = undefined; }
  };
  canvasResolutionInstalled = { game, apply };
  // (a window moved to another screen, a page zoomed)
  const watchScreen = () => {
    const query = globalThis.matchMedia?.(`(resolution: ${globalThis.devicePixelRatio || 1}dppx)`);
    query?.addEventListener?.('change', () => { apply(); watchScreen(); }, { once: true });
  };
  watchScreen();
  apply();
  return true;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CANVAS_RESOLUTION, computeCanvasPixelRatio, installCanvasResolution, applyCanvasResolution };
}
