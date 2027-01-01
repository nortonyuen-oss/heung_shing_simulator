// 畫面清晰度: the map drawn at the screen's own pixels.
//
// A phone's or a good laptop's screen has two or three pixels to each of the page's. The map's canvas had one, blown up
// by the browser. 高清 gives the canvas up to two a side; 標準 draws as before. Nothing in the game or in Phaser works in
// the finer pixels: the canvas says it is the page's size, and only what reaches the graphics card about the canvas itself
// - how big it is, which part of it to draw on - is multiplied (installCanvasResolution). So zoom, pointers, culling and
// the size of everything are the same either way.
//
// Until the player picks one it is 高清 wherever the screen has the pixels. A device that cannot keep up is moved to 標準
// (watchCanvasFrameRate), and so is a phone whose browser closed the game while it was on (watchCanvasCrash).

const CANVAS_RESOLUTION_KEY = 'citybuilder.canvasResolution';
const CANVAS_RESOLUTION_RUNNING_KEY = 'citybuilder.canvasResolutionRunning';
const CANVAS_RESOLUTION = Object.freeze({
  max: 2,
  worthwhile: 1.25,                              // a screen with fewer pixels than this to the page's has nothing to gain
  maxPixels: Object.freeze({ computer: 6.5e6, phone: 2.6e6 }),
  slowFps: 24,
  slowSeconds: Object.freeze({ computer: 6, phone: 3 }),
});

let canvasResolutionCache = null;
let canvasResolutionInstalled = null;   // { game, apply }

function isCanvasResolutionPhone() {
  return typeof getMemoryProfile === 'function' && getMemoryProfile() === 'low';
}

// 'high' | 'standard'
function getCanvasResolution() {
  if (canvasResolutionCache) return canvasResolutionCache;
  let saved = null;
  try { saved = localStorage.getItem(CANVAS_RESOLUTION_KEY); } catch {}
  canvasResolutionCache = saved === 'standard' || saved === 'auto-standard' ? 'standard' : 'high';
  return canvasResolutionCache;
}

// How many canvas pixels to a page's pixel, each way, for a canvas of this size.
function computeCanvasPixelRatio(width, height, { level, screenRatio, phone } = {}) {
  const screen = Number(screenRatio) || 1;
  if (level !== 'high' || screen < CANVAS_RESOLUTION.worthwhile) return 1;
  const most = Math.sqrt(CANVAS_RESOLUTION.maxPixels[phone ? 'phone' : 'computer'] / Math.max(1, width * height));
  const ratio = Math.min(screen, CANVAS_RESOLUTION.max, most);
  return ratio < CANVAS_RESOLUTION.worthwhile ? 1 : ratio;
}

// Whether this screen has the pixels for 高清 at all (the menu's item says so otherwise).
function canCanvasBeHigh() {
  return computeCanvasPixelRatio(innerWidth, innerHeight, { level: 'high', screenRatio: globalThis.devicePixelRatio, phone: isCanvasResolutionPhone() }) > 1;
}

function setCanvasResolution(level, { auto = false } = {}) {
  canvasResolutionCache = level === 'standard' ? 'standard' : 'high';
  try { localStorage.setItem(CANVAS_RESOLUTION_KEY, auto ? `auto-${canvasResolutionCache}` : canvasResolutionCache); } catch {}
  canvasResolutionInstalled?.apply();
  markCanvasRunning();
}

function cycleCanvasResolution() {
  setCanvasResolution(getCanvasResolution() === 'high' ? 'standard' : 'high');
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
    ratio = computeCanvasPixelRatio(size.width, size.height, { level: getCanvasResolution(), screenRatio: globalThis.devicePixelRatio, phone: isCanvasResolutionPhone() });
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
  watchCanvasCrash();
  return true;
}

// As with the full sea (sea-water.js): a mark while a phone draws in 高清, found at the next start if its browser closed the
// game without a word.
let canvasResolutionCrashed = false;
function markCanvasRunning(shown = typeof document === 'undefined' || document.visibilityState !== 'hidden') {
  try {
    if (shown && isCanvasResolutionPhone() && globalThis.heungShingCanvasPixelRatio > 1) localStorage.setItem(CANVAS_RESOLUTION_RUNNING_KEY, '1');
    else localStorage.removeItem(CANVAS_RESOLUTION_RUNNING_KEY);
  } catch {}
}

function watchCanvasCrash() {
  let mark = null;
  try { mark = localStorage.getItem(CANVAS_RESOLUTION_RUNNING_KEY); localStorage.removeItem(CANVAS_RESOLUTION_RUNNING_KEY); } catch {}
  if (mark && isCanvasResolutionPhone() && getCanvasResolution() === 'high') {
    canvasResolutionCrashed = true;
    setCanvasResolution('standard', { auto: true });
  }
  document.addEventListener('visibilitychange', () => markCanvasRunning());
  globalThis.addEventListener?.('pagehide', () => markCanvasRunning(false));
  globalThis.addEventListener?.('pageshow', () => markCanvasRunning());
}

// Once a second with a city on screen: slow for a few together, 標準 (before the sea is made simpler: that is asked next, if
// it is still slow). A computer whose player picked 高清 keeps it.
function watchCanvasFrameRate(scene, time) {
  if (!(globalThis.heungShingCanvasPixelRatio > 1) || (scene.canvasWatchAt && time < scene.canvasWatchAt)) return;
  scene.canvasWatchAt = time + 1000;
  if (document.getElementById('landing-screen')?.style.display !== 'none') return;
  const phone = isCanvasResolutionPhone();
  if (phone) markCanvasRunning();
  let picked = null;
  try { picked = localStorage.getItem(CANVAS_RESOLUTION_KEY); } catch {}
  if (!phone && picked === 'high') return;
  const slow = time > 20000 && !document.hidden && document.hasFocus() && scene.sys.game.loop.actualFps < CANVAS_RESOLUTION.slowFps;
  scene.canvasSlowSeconds = slow ? (scene.canvasSlowSeconds || 0) + 1 : 0;
  if (scene.canvasSlowSeconds < CANVAS_RESOLUTION.slowSeconds[phone ? 'phone' : 'computer']) return;
  scene.canvasSlowSeconds = 0;
  scene.seaWaterSlowSeconds = 0;
  setCanvasResolution('standard', { auto: true });
  if (typeof showToast === 'function') showToast(t('canvasResolution.movedToStandard'), 'info');
  if (typeof updateViewMenu === 'function') updateViewMenu();
}

function tellCanvasCrashed() {
  if (!canvasResolutionCrashed || document.getElementById('landing-screen')?.style.display !== 'none') return;
  canvasResolutionCrashed = false;
  if (typeof showToast === 'function') showToast(t('canvasResolution.crashedToStandard'), 'info');
}

function updateCanvasResolution(scene, time) {
  tellCanvasCrashed();
  watchCanvasFrameRate(scene, time);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CANVAS_RESOLUTION, computeCanvasPixelRatio, installCanvasResolution, getCanvasResolution, setCanvasResolution };
}
