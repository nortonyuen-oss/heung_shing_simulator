// 畫質: one choice for everything the picture costs - 低階, 普通, 高清 (Norton 2027-01-02: 「option裡面依家太多details啦，
// 幫我整合做3個」). It took the place of eight switches in the 檢視 menu (the canvas's sharpness, the sea, the boats' wakes,
// the lights in the water, the weather, the sun and clouds, the lit windows, the dark countryside): what differs between
// the levels is in the table below and nowhere else, and day and night, weather and lit windows are there at every level.
//
// Until the player picks one, a phone (memory-budget.js) has 低階 and a computer 高清. A device that cannot keep up is moved
// down a level (watchGraphicsFrameRate), and so is a phone whose browser closed the game without a word
// (watchGraphicsCrash). A computer whose player picked the level keeps it.

const GRAPHICS_QUALITY_KEY = 'citybuilder.graphicsQuality';
const GRAPHICS_QUALITY_RUNNING_KEY = 'citybuilder.graphicsQualityRunning';
const GRAPHICS_QUALITY_ORDER = Object.freeze(['low', 'normal', 'high']);
const GRAPHICS_QUALITY = Object.freeze({
  // canvas: pixels to a page's pixel at the most, each way (canvas-resolution.js); sea: 'full' | 'simple' (sea-water.js);
  // waterEffects: wakes, rain rings, the shore's lights in the water; nearArt: the largest building pictures (asset-lod.js);
  // lean: a phone's share of memory and traffic, whatever the device
  low: Object.freeze({ canvas: Object.freeze({ computer: 1, phone: 1 }), sea: 'simple', waterEffects: false, nearArt: false, lean: true }),
  normal: Object.freeze({ canvas: Object.freeze({ computer: 1, phone: 1.5 }), sea: 'simple', waterEffects: true, nearArt: true, lean: false }),
  high: Object.freeze({ canvas: Object.freeze({ computer: 2, phone: 2 }), sea: 'full', waterEffects: true, nearArt: true, lean: false }),
});
const GRAPHICS_SLOW = Object.freeze({
  fps: 24,
  seconds: Object.freeze({ computer: 8, phone: 4 }),
  settleMs: 20000,   // after the start, and after a change
});

let graphicsQualityCache = null;
let graphicsQualityPicked = false;
let graphicsQualityCrashed = false;

function isGraphicsPhone() {
  return typeof getMemoryProfile === 'function' && getMemoryProfile() === 'low';
}

// What a player of an earlier version had asked for with the old switches, on a computer.
function readOldGraphicsChoice() {
  const read = (key) => { try { return JSON.parse(localStorage.getItem(`citybuilder.${key}.v1`)); } catch { return null; } };
  if (['weatherEffects', 'dynamicLighting', 'buildingLights', 'seaFlow'].some((key) => read(key) === false) || read('seaFlow') === 'off') return 'low';
  return ['simple', 'auto-simple'].includes(read('seaFlow')) ? 'normal' : 'high';
}

// 'low' | 'normal' | 'high'
function getGraphicsQuality() {
  if (graphicsQualityCache) return graphicsQualityCache;
  let saved = null;
  try { saved = localStorage.getItem(GRAPHICS_QUALITY_KEY); } catch {}
  const level = String(saved || '').replace(/^auto-/, '');
  graphicsQualityPicked = GRAPHICS_QUALITY_ORDER.includes(saved);
  graphicsQualityCache = GRAPHICS_QUALITY_ORDER.includes(level) ? level : isGraphicsPhone() ? 'low' : readOldGraphicsChoice();
  return graphicsQualityCache;
}

function getGraphicsSettings() {
  return GRAPHICS_QUALITY[getGraphicsQuality()];
}

function setGraphicsQuality(level, { auto = false } = {}) {
  if (!GRAPHICS_QUALITY_ORDER.includes(level)) return;
  graphicsQualityCache = level;
  graphicsQualityPicked = !auto;
  try { localStorage.setItem(GRAPHICS_QUALITY_KEY, auto ? `auto-${level}` : level); } catch {}
  markGraphicsRunning();
  const scene = typeof activeScene !== 'undefined' ? activeScene : null;
  if (typeof applyCanvasResolution === 'function') applyCanvasResolution();
  if (scene) {
    scene.graphicsWatchAt = undefined;
    scene.graphicsSlowSeconds = 0;
    scene.graphicsSettledAt = (scene.time?.now || 0) + GRAPHICS_SLOW.settleMs;
    if (typeof applySeaWaterLevel === 'function') applySeaWaterLevel(scene);
    if (!getGraphicsSettings().waterEffects) {
      if (typeof clearVesselWakes === 'function') clearVesselWakes(scene);
      if (typeof clearShoreReflections === 'function') clearShoreReflections(scene);
    }
  }
  if (typeof updateViewMenu === 'function') updateViewMenu();
}

// A phone's browser closes a game that asks too much of it without a word, and going back in the same way would only close
// it again (2026-12-31). So a mark is kept while a phone shows more than 低階, taken away whenever the page is hidden or left
// in the ordinary way; found at the next start, the game was closed under the player, and the picture is one level down.
function markGraphicsRunning(shown = typeof document === 'undefined' || document.visibilityState !== 'hidden') {
  try {
    if (shown && isGraphicsPhone() && getGraphicsQuality() !== 'low') localStorage.setItem(GRAPHICS_QUALITY_RUNNING_KEY, '1');
    else localStorage.removeItem(GRAPHICS_QUALITY_RUNNING_KEY);
  } catch {}
}

function getLowerGraphicsQuality() {
  return GRAPHICS_QUALITY_ORDER[GRAPHICS_QUALITY_ORDER.indexOf(getGraphicsQuality()) - 1] || null;
}

// Once, before anything is set up for the level.
function watchGraphicsCrash() {
  let mark = null;
  try { mark = localStorage.getItem(GRAPHICS_QUALITY_RUNNING_KEY); localStorage.removeItem(GRAPHICS_QUALITY_RUNNING_KEY); } catch {}
  if (mark && isGraphicsPhone() && getLowerGraphicsQuality()) {
    graphicsQualityCrashed = true;
    setGraphicsQuality(getLowerGraphicsQuality(), { auto: true });
  }
  if (typeof document === 'undefined' || !document.addEventListener) return;
  document.addEventListener('visibilitychange', () => markGraphicsRunning());
  globalThis.addEventListener?.('pagehide', () => markGraphicsRunning(false));
  globalThis.addEventListener?.('pageshow', () => markGraphicsRunning());
  // (the graphics card taken back from the game: the page reloads itself, platform-ui.js)
  document.addEventListener('webglcontextlost', () => {
    const lower = isGraphicsPhone() && getLowerGraphicsQuality();
    if (!lower) return;
    try { localStorage.setItem(GRAPHICS_QUALITY_KEY, `auto-${lower}`); localStorage.removeItem(GRAPHICS_QUALITY_RUNNING_KEY); } catch {}
  }, true);
}

function tellGraphicsChanged(key) {
  if (typeof showToast === 'function') showToast(t(key, { level: t(`graphicsQuality.${getGraphicsQuality()}`) }), 'info');
}

// Once a second with a city on screen: slow for some seconds together, one level down.
function updateGraphicsQuality(scene, time) {
  if (scene.graphicsWatchAt !== undefined && time < scene.graphicsWatchAt) return;
  scene.graphicsWatchAt = time + 1000;
  if (document.getElementById('landing-screen')?.style.display !== 'none') return;
  if (graphicsQualityCrashed) { graphicsQualityCrashed = false; tellGraphicsChanged('graphicsQuality.crashed'); }
  const phone = isGraphicsPhone();
  if (phone) markGraphicsRunning();
  const lower = getLowerGraphicsQuality();
  if (!lower || (!phone && graphicsQualityPicked)) return;
  const slow = time > (scene.graphicsSettledAt ?? GRAPHICS_SLOW.settleMs) && !document.hidden && document.hasFocus()
    && scene.sys.game.loop.actualFps < GRAPHICS_SLOW.fps;
  scene.graphicsSlowSeconds = slow ? (scene.graphicsSlowSeconds || 0) + 1 : 0;
  if (scene.graphicsSlowSeconds < GRAPHICS_SLOW.seconds[phone ? 'phone' : 'computer']) return;
  setGraphicsQuality(lower, { auto: true });
  tellGraphicsChanged('graphicsQuality.slow');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GRAPHICS_QUALITY, GRAPHICS_QUALITY_ORDER, GRAPHICS_SLOW };
}
