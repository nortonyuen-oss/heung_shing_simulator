// 海面: the sea's ripples, swell and drifting crests, worked out by the graphics card.
//
// Water tiles are drawn as before, in the same batches and with the same pictures: the sprite pipeline's shader is
// given one more kind of tint (SEA_WATER_TINT, beside Phaser's 1 and 2), and a tile marked with it has its water - the
// blue-green of the picture, not its bank or its sand - drawn as moving waves. The waves are figured from where the
// pixel lies on the map, so they run on from tile to tile. No pictures are kept for them, and no tile is touched as
// they move: the simple sea (weather-effects.js) holds eight pictures a sea state and swaps every tile in view.
//
// 海面 in the 檢視 menu: full (this), simple (weather-effects.js) or off. Until the player picks one, computers get full and
// phones simple. A device that cannot keep up with it is moved to simple (watchSeaWaterFrameRate), and so is a phone whose
// browser closed the game while it was drawn (watchSeaWaterCrash). On a phone the shader is a lighter one (SEA_LITE): five
// waves for eight, one layer of sparks for two, no ripples too fine for its screen - and thirty pictures a second (paceSeaWaterFrames).

const SEA_WATER_TINT = 3; // water beside land: only what is blue-green
const SEA_WATER_OPEN_TINT = 4; // open sea: all of it (no line of the tile's earth side between tiles)
const SEA_WATER_LEVELS = Object.freeze(['full', 'simple', 'off']);
// what share of the rings' places the rain is falling on (getRainEffectTier)
const SEA_WATER_RAIN = Object.freeze({ none: 0, light: 0.18, moderate: 0.38, heavy: 0.7, extreme: 1 });
// how rough (0 calm .. 1 typhoon) for each sea state (getSeaStateTier, sim-weather.js)
const SEA_WATER_ROUGHNESS = Object.freeze({ minimal: 0.12, light: 0.24, moderate: 0.42, heavy: 0.7, extreme: 1 });

const SEA_WATER_VERTEX = Object.freeze({
  declare: 'varying vec2 outSeaScreen;\n',
  main: '    outSeaScreen = inPosition;\n',
});

// p is the sea's plane in px at zoom 1 (the screen's y stretched back out, the map being drawn 2:1); a tile edge, 20 m, is 71.
const SEA_WATER_FRAGMENT = Object.freeze({
  declare: `
varying vec2 outSeaScreen;
uniform vec4 uSea;       // the map point at the screen's corner (x, y), map px a screen px, seconds
uniform vec4 uSeaState;  // roughness, night, sunset, rain
uniform vec4 uSeaSun;    // a low sun: the middle of its path on the screen (px), 1 / the path's half width, how it glitters, how low
float seaHash (vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float seaNoise (vec2 p)
{
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(seaHash(i), seaHash(i + vec2(1.0, 0.0)), f.x), mix(seaHash(i + vec2(0.0, 1.0)), seaHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// rings where the rain falls: one drop at a time in each patch of water, each time somewhere else in it
float seaRain (vec2 p, float t, float rain)
{
    float rings = 0.0;
    for (int i = 0; i < 2; i++)
    {
        float k = float(i); vec2 g = p * (0.024 + 0.007 * k) + k * 0.37; vec2 cell = floor(g);
        float beat = t * (1.1 + 0.2 * k) + 7.0 * seaHash(cell + 17.0 * k); float n = floor(beat); float age = fract(beat);
        vec2 at = 0.28 + 0.44 * vec2(seaHash(cell + n * 1.7 + 3.1), seaHash(cell + n * 2.3 + 7.7));
        float away = length(fract(g) - at);
        float ring = smoothstep(0.050, 0.0, abs(away - 0.03 - age * 0.23)) * (1.0 - age) + smoothstep(0.075, 0.0, away) * smoothstep(0.16, 0.0, age);
        rings += ring * step(seaHash(cell + n * 0.7 + 11.0), rain);
    }
    return min(rings, 1.0);
}
// points of sunlight, each a facet that catches the sun for a moment: one to a cell of the sea, never two in step
float seaSpark (vec2 p, float t, float cell, float share)
{
    vec2 g = p / cell; vec2 at = floor(g); float one = seaHash(at + 5.3); float two = seaHash(at + 41.7);
    vec2 away = (fract(g) - 0.2 - 0.6 * vec2(two, seaHash(at + 23.1))) * cell / uSea.z;
    float lit = max(0.0, sin(t * (1.3 + 2.2 * one) + 40.0 * two)); lit *= lit; lit *= lit;
    float size = 0.8 + 0.9 * one;
    float x = abs(away.x); float y = abs(away.y) * 0.5;
    float point = exp(-(x * x * 0.55 + y * y * 1.5) / (size * size)) + 0.45 * step(0.75, one) * (exp(-y * 1.7) * exp(-x * 0.38) + exp(-x * 1.7) * exp(-y * 0.55));
    return point * lit * step(seaHash(at + 77.7), share);
}
vec4 seaWater (vec4 color, float open)
{
    float water = max(open, smoothstep(0.02, 0.10, color.b - color.r)) * step(0.004, color.a);
    vec4 dry = vec4(color.rgb * outTint.bgr, color.a);
    if (water < 0.01) { return dry; }
    float rough = uSeaState.x; float night = uSeaState.y; float t = uSea.w;
    vec2 p = (uSea.xy + outSeaScreen * uSea.z) * vec2(1.0, 2.0);
    // wave upon wave, each pushed along by the ones before it: crests that never line up
    float patchy = seaNoise(p * 0.0045 + vec2(t * 0.02, -t * 0.035));
    vec2 q = p * 0.068; float freq = 1.0; float weight = 1.0; float total = 0.0; float height = 0.0; float slope = 0.0; float turn = 0.0; float speed = 1.15;
    for (int i = 0; i < SEA_WAVES; i++)
    {
        float angle = 1.86 + 0.85 * sin(turn); turn += 2.4;
        vec2 dir = vec2(cos(angle), sin(angle));
        float x = dot(dir, q) * freq - t * speed;
        float e = exp(sin(x) - 1.0); float d = e * cos(x);
        q -= dir * d * weight * 0.38;
        // ripples too fine for the screen are left out
        float seen = weight * clamp(30.0 / (freq * uSea.z) - 0.6, 0.0, 1.0);
        height += e * seen; slope += d * dir.y * seen * freq * 0.55; total += weight;
        freq *= SEA_WAVE_STEP.x; weight *= SEA_WAVE_STEP.y; speed *= SEA_WAVE_STEP.z;
    }
    height /= total; slope /= total;
    // a storm's swell: long rollers, one behind another, steep in front
    float storm = rough * rough;
    float roll = dot(p, vec2(0.010, 0.031)) - t * 1.05 + 3.2 * patchy + 0.9 * sin(p.x * 0.0085 + t * 0.1);
    float roller = exp(1.6 * (sin(roll) - 1.0));
    height += storm * 0.42 * (roller - 0.35); slope += storm * 0.16 * roller * cos(roll);
    float swing = (0.55 + 0.75 * patchy) * (0.75 + 0.6 * rough);
    // the picture's own colour, its painted ripples smoothed away
    vec3 base = mix(vec3(0.268, 0.452, 0.437), color.rgb / max(color.a, 0.01), 0.22);
    vec3 deep = base * vec3(0.72, 0.82, 0.88);
    vec3 sky = mix(vec3(0.62, 0.78, 0.80), vec3(0.98, 0.70, 0.54), uSeaState.z);
    sky = mix(sky, vec3(0.62, 0.80, 1.0), night);
    float dusk = uSeaState.z * (1.0 - night); deep = mix(deep, vec3(0.13, 0.24, 0.34), 0.6 * dusk);
    vec3 sea = mix(deep, base * 1.05, clamp(0.42 + (height - 0.36) * 1.5 * swing, 0.0, 1.0));
    float shine = clamp(slope * 2.3 * swing, 0.0, 1.0);
    sea = mix(sea, sky, shine * shine * (0.62 + 0.38 * night));
    // the evening sky on every slope that faces it
    sea = mix(sea, sky, 0.42 * dusk * smoothstep(-0.05, 0.55, slope * 2.3 * swing));
    sea *= 0.95 + 0.10 * patchy;
    if (uSeaSun.z > 0.0)
    {
        // 波光粼粼: a path of broken light under the sun, and sparks of it over the rest of the sea
        vec3 sun = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.75, 0.52), uSeaSun.w);
        float side = (outSeaScreen.x - uSeaSun.x) * uSeaSun.y + 0.5 * (patchy - 0.5); float path = exp(-side * side);
        float zoomed = max(1.0, uSea.z);
        float dashes = seaNoise(p * vec2(0.085, 0.17) / zoomed + vec2(t * 0.35, -t * 0.9));
        float face = slope * 2.0 * swing + dashes * 0.75 + 0.42 * path;
        // (close to, the light on a wave is broken again by its own ripples)
#ifndef SEA_LITE
        face += 0.30 * clamp(1.4 - uSea.z, 0.0, 0.8) * (seaNoise(p * vec2(0.30, 0.75) + vec2(t * 0.6, -t * 1.6)) - 0.55);
#endif
        float glow = smoothstep(0.80, 1.36, face);
        // (white hot in the middle of the path)
        vec3 hot = mix(sun, vec3(1.0, 0.98, 0.90), smoothstep(0.35, 1.0, glow) * path * (0.90 - 0.25 * uSeaSun.w));
        sea = mix(sea, hot, uSeaSun.z * clamp(glow * (0.25 + 0.75 * path), 0.0, 0.94));
        float cell = 9.0 * exp2(floor(log2(zoomed) + 0.5));
#ifdef SEA_LITE
        float sparks = 1.3 * seaSpark(p, t, cell * 1.25, 0.24 + 0.62 * path);
#else
        float sparks = seaSpark(p, t, cell, 0.10 + 0.55 * path) + 1.3 * seaSpark(p + 131.0, t * 1.17, cell * 1.8, 0.22 + 0.60 * path);
#endif
        sea += mix(vec3(1.0), sun, 0.55) * uSeaSun.z * min(1.4, sparks) * (0.55 + 0.45 * path);
    }
    // crests that break, drift with the wind and fade
    vec2 c = vec2(p.x * 0.0065 + p.y * 0.002, p.y * 0.030 - t * 0.16);
#ifdef SEA_LITE
    c.y += 0.55 * patchy;
#else
    c.y += 0.55 * seaNoise(p * 0.012 + vec2(0.0, -t * 0.05));
#endif
    float line = 1.0 - abs(2.0 * seaNoise(c) - 1.0);
    float where = seaNoise(p * vec2(0.010, 0.016) + vec2(-t * 0.03, -t * 0.10));
    float crest = smoothstep(0.90 - 0.10 * rough, 1.0, line) * smoothstep(0.62 - 0.42 * rough, 0.95 - 0.25 * rough, where);
    crest *= 0.25 + 0.75 * smoothstep(0.25, 0.75, seaNoise(p * vec2(0.13, 0.30) + vec2(t * 0.4, -t * 1.2)));
    if (storm > 0.15) crest += storm * smoothstep(0.80, 0.98, roller) * smoothstep(0.42, 0.75, seaNoise(p * vec2(0.022, 0.05) + vec2(0.0, -t * 0.5))) * smoothstep(0.2, 0.6, seaNoise(p * vec2(0.11, 0.25) - t * 0.6));
    if (uSeaState.w > 0.0) { crest = max(crest, 0.62 * clamp(2.2 - uSea.z, 0.0, 1.0) * seaRain(p, t, uSeaState.w)); }
    sea = mix(sea, vec3(0.86, 0.93, 0.93), clamp(crest * (0.65 + 0.35 * rough), 0.0, 0.9));
    return mix(dry, vec4(sea * outTint.bgr * color.a, color.a), water);
}
`,
  main: `    if (outTintEffect > ${SEA_WATER_TINT}.0 - 0.5) { color = seaWater(texture, outTintEffect - ${SEA_WATER_TINT}.0) * vec4(vec3(outTint.a), outTint.a); }\n`,
});

// How many waves, and how each differs from the one before it (finer, lower, faster).
const SEA_WATER_WAVES = Object.freeze({
  full: '#define SEA_WAVES 8\n#define SEA_WAVE_STEP vec3(1.46, 0.83, 1.21)\n',
  lite: '#define SEA_LITE\n#define SEA_WAVES 5\n#define SEA_WAVE_STEP vec3(1.72, 0.76, 1.34)\n',
});

// { vertex, fragment } with the sea added, or null when the sources are not Phaser's sprite shaders.
function addSeaWaterToShader(vertex, fragment, lite = false) {
  const put = (source, before, text) => {
    const at = source.lastIndexOf(before);
    return at < 0 ? null : source.slice(0, at) + text + source.slice(at);
  };
  const v = put(vertex, '    outTexCoord = inTexCoord;', SEA_WATER_VERTEX.main);
  const f = put(fragment, '    gl_FragColor = color;', SEA_WATER_FRAGMENT.main);
  const vertexOut = v && put(v, 'void main', SEA_WATER_VERTEX.declare);
  const fragmentOut = f && put(f, 'void main', `\n${SEA_WATER_WAVES[lite ? 'lite' : 'full']}${SEA_WATER_FRAGMENT.declare}`);
  return vertexOut && fragmentOut ? { vertex: vertexOut, fragment: fragmentOut } : null;
}

// A phone or tablet (memory-budget.js).
function isSeaWaterPhone() {
  return typeof getMemoryProfile === 'function' && getMemoryProfile() === 'low';
}

let seaWaterShaders = null; // the sprite pipelines' shaders the sea was added to
let seaWaterLevelCache = null;

function readSeaWaterChoice() {
  try { return JSON.parse(localStorage.getItem(SEA_FLOW_SETTING_KEY)); } catch { return null; }
}

// 'full' | 'simple' | 'off'. (Saved as the old on/off setting was, true and false still read.)
function getSeaWaterLevel() {
  if (seaWaterLevelCache) return seaWaterLevelCache;
  const saved = readSeaWaterChoice();
  if (saved === false) seaWaterLevelCache = 'off';
  else if (SEA_WATER_LEVELS.includes(saved)) seaWaterLevelCache = saved;
  else if (saved === 'auto-simple') seaWaterLevelCache = 'simple';
  else {
    const touch = typeof isTouchUiProfile === 'function' ? isTouchUiProfile() : false;
    seaWaterLevelCache = touch ? 'simple' : 'full';
  }
  return seaWaterLevelCache;
}

function setSeaWaterLevel(level, { auto = false } = {}) {
  if (!SEA_WATER_LEVELS.includes(level)) return;
  seaWaterLevelCache = level;
  try { localStorage.setItem(SEA_FLOW_SETTING_KEY, JSON.stringify(auto ? `auto-${level}` : level)); } catch {}
  markSeaWaterRunning();
  if (typeof activeScene !== 'undefined' && activeScene) applySeaWaterLevel(activeScene);
}

// Whether the sea is drawn by the shader now.
function isSeaWaterDrawn() {
  return !!seaWaterShaders && getSeaWaterLevel() === 'full';
}

// Compiled the first time the full sea is wanted; a card that will not have it keeps the simple one.
function installSeaWater(scene) {
  const renderer = scene?.sys?.game?.renderer;
  if (seaWaterShaders || renderer?.__seaWaterRefused || !renderer?.gl || !renderer.pipelines?.get) return !!seaWaterShaders;
  const shaders = [];
  try {
    renderer.pipelines.flush?.();
    for (const name of ['MultiPipeline', 'MobilePipeline']) {
      const pipeline = renderer.pipelines.get(name);
      const shader = pipeline?.shaders?.[0];
      const sources = shader && addSeaWaterToShader(shader.vertSrc, shader.fragSrc, isSeaWaterPhone());
      if (!sources) continue;
      renderer.gl.bindBuffer(renderer.gl.ARRAY_BUFFER, pipeline.vertexBuffer);
      const own = { vertex: shader.vertSrc, fragment: shader.fragSrc };
      // (Phaser keeps the old program's place for an array by its short name: started afresh)
      shader.uniforms = {};
      try { shader.createProgram(sources.vertex, sources.fragment); } catch (error) {
        shader.uniforms = {};
        shader.createProgram(own.vertex, own.fragment);
        if (name === 'MultiPipeline') shader.set1iv('uMainSampler', renderer.textureIndexes);
        pipeline.setProjectionMatrix(renderer.width, renderer.height);
        throw error;
      }
      // (made anew, the program has lost what it is told once at the start)
      if (name === 'MultiPipeline') shader.set1iv('uMainSampler', renderer.textureIndexes);
      if (shader.hasUniform('uProjectionMatrix')) pipeline.setProjectionMatrix(renderer.width, renderer.height);
      shaders.push({ pipeline, shader });
    }
  } catch (error) {
    console.warn('[sea] the full sea is not to be had here:', error?.message);
    renderer.__seaWaterRefused = true;
  }
  if (!shaders.length || renderer.__seaWaterRefused) return false;
  renderer.pipelines.rebind();
  seaWaterShaders = shaders;
  renderer.on('render', (drawn, camera) => { if (drawn === activeScene && isSeaWaterDrawn()) aimSeaWater(renderer, drawn, camera); });
  return true;
}

// The sun's path on the sea, in shares of the picture's width: under the side the evening light comes from (day-night-lighting.js).
const SEA_WATER_SUN_PATH = Object.freeze({ x: 0.64, halfWidth: 0.21 });

// 波光粼粼, a clear evening's sea: { glitter: the sun broken up on the water, from an hour and a half before sunset until it
// has set; sheen: the evening sky on the waves, which outlasts it; low: 0 a white sun .. 1 an orange one }, each 0..1.
function getSeaWaterSun(minutes = typeof getGameTimeOfDayMinutes === 'function' ? getGameTimeOfDayMinutes() : 12 * 60) {
  const none = { glitter: 0, sheen: 0, low: 0 };
  if (typeof isDynamicLightingEnabled === 'function' && !isDynamicLightingEnabled()) return none;
  if (typeof isClearSkyCondition !== 'function' || !isClearSkyCondition() || typeof getAstronomyVisualDay !== 'function') return none;
  const after = minutes - (Number(getAstronomyVisualDay().sunsetMinutes) || 18 * 60);
  const rise = (from, to) => { const x = Math.max(0, Math.min(1, (after - from) / (to - from))); return x * x * (3 - 2 * x); };
  return { glitter: rise(-90, -40) * (1 - rise(0, 16)), sheen: rise(-55, -5) * (1 - rise(10, 45)), low: rise(-60, 0) };
}

// Each camera, before it draws: where on the map its corner is, the time and the weather.
function aimSeaWater(renderer, scene, camera) {
  renderer.pipelines.flush();
  const m = camera.matrix;
  const px = 1 / (m.a || 1);
  const x = camera.scrollX - m.e * px;
  const y = camera.scrollY - m.f * px;
  const seconds = ((scene.time?.now || 0) / 1000) % 7200;
  const rough = SEA_WATER_ROUGHNESS[typeof getSeaStateTier === 'function' ? getSeaStateTier() : 'light'] ?? 0.24;
  // (eased: a signal hoisted does not change the sea in a frame)
  scene.seaWaterRoughness = scene.seaWaterRoughness === undefined ? rough : scene.seaWaterRoughness + (rough - scene.seaWaterRoughness) * 0.01;
  const night = Math.min(1, (scene.groundNightOverlay?.alpha || 0) / 0.6);
  const sun = getSeaWaterSun();
  const raining = typeof isWeatherEffectsEnabled === 'function' && isWeatherEffectsEnabled() && typeof getRainEffectTier === 'function';
  const rain = raining ? SEA_WATER_RAIN[getRainEffectTier()] || 0 : 0;
  for (const { shader } of seaWaterShaders) {
    shader.set4f('uSea', x, y, px, seconds);
    shader.set4f('uSeaState', scene.seaWaterRoughness, night, sun.sheen, rain);
    shader.set4f('uSeaSun', renderer.width * SEA_WATER_SUN_PATH.x, 1 / (renderer.width * SEA_WATER_SUN_PATH.halfWidth), sun.glitter, sun.low);
  }
}

// A terrain sprite's picture has just been set: marked if it has water in it.
function markSeaWaterTile(sprite, row, col, drawn = isSeaWaterDrawn()) {
  const key = drawn ? sprite.__terrainTextureKey || sprite.texture?.key || '' : '';
  // (at the map's rim the tile's earth side is to be seen)
  const rim = row <= 0 || col <= 0 || row >= MAP_HEIGHT - 1 || col >= MAP_WIDTH - 1;
  if (key === SEA_FLOW_BASE_KEY && !rim) sprite.tintFill = SEA_WATER_OPEN_TINT;
  else if (/^(water|beach)_/.test(key)) sprite.tintFill = SEA_WATER_TINT;
  else if (sprite.tintFill >= SEA_WATER_TINT) sprite.tintFill = false;
}

function applySeaWaterLevel(scene) {
  if (!scene) return;
  if (getSeaWaterLevel() === 'full') installSeaWater(scene);
  const drawn = isSeaWaterDrawn();
  if (drawn || getSeaWaterLevel() === 'off') dropSeaFlowTextures(scene);
  scene.tileSprites?.forEach((tile, id) => markSeaWaterTile(tile, Math.floor(id / MAP_WIDTH), id % MAP_WIDTH, drawn));
  scene.regionalLandscape?.containers?.forEach((container) => container.list?.forEach((image) => {
    if (image.texture?.key === 'landscape_sea') image.tintFill = drawn ? SEA_WATER_OPEN_TINT : false;
  }));
}

// A phone whose browser closes the game while the full sea is drawn gives no warning, and going back in with the same sea
// would only close it again (2026-12-31: the evening's gold light and the waves together). So a mark is kept while the
// full sea is on screen, taken away whenever the page is hidden or left in the ordinary way; found at the next start, the
// game was closed under the player, and the sea is the simple one from then on, until they pick the full one again.
const SEA_WATER_RUNNING_KEY = 'citybuilder.seaWaterRunning.v1';
let seaWaterCrashed = false;
function markSeaWaterRunning(shown = typeof document === 'undefined' || document.visibilityState !== 'hidden') {
  try {
    if (shown && isSeaWaterPhone() && isSeaWaterDrawn()) localStorage.setItem(SEA_WATER_RUNNING_KEY, '1');
    else localStorage.removeItem(SEA_WATER_RUNNING_KEY);
  } catch {}
}

function watchSeaWaterCrash() {
  let mark = null;
  try { mark = localStorage.getItem(SEA_WATER_RUNNING_KEY); localStorage.removeItem(SEA_WATER_RUNNING_KEY); } catch {}
  if (mark && isSeaWaterPhone() && getSeaWaterLevel() === 'full') {
    seaWaterCrashed = true;
    setSeaWaterLevel('simple', { auto: true });
  }
  if (typeof document === 'undefined' || !document.addEventListener) return;
  document.addEventListener('visibilitychange', () => markSeaWaterRunning());
  globalThis.addEventListener?.('pagehide', () => markSeaWaterRunning(false));
  globalThis.addEventListener?.('pageshow', () => markSeaWaterRunning());
  // (the graphics card taken back from the game: the page reloads itself, platform-ui.js)
  document.addEventListener('webglcontextlost', () => {
    if (isSeaWaterPhone() && isSeaWaterDrawn()) try { localStorage.setItem(SEA_FLOW_SETTING_KEY, JSON.stringify('auto-simple')); } catch {}
  }, true);
}

// A phone draws thirty pictures a second, not sixty, while the full sea is on screen: half the work for its graphics card.
const SEA_WATER_PHONE_FRAME_MS = 28; // (two of a 60 Hz screen's frames, four of a 120 Hz one's)
function paceSeaWaterFrames(game) {
  const raf = game?.loop?.raf;
  if (!raf || typeof raf.callback !== 'function' || raf.callback.seaWaterPaced || !isSeaWaterPhone()) return;
  const step = raf.callback;
  let last = -Infinity;
  // (the loop puts its own step back when the game wakes: seen to again within the second)
  const paced = (time) => {
    if (isSeaWaterDrawn() && time - last < SEA_WATER_PHONE_FRAME_MS && time >= last) return;
    last = time;
    step(time);
  };
  paced.seaWaterPaced = true;
  raf.callback = paced;
}

// Told once, when there is a city to see it in.
function tellSeaWaterCrashed() {
  if (!seaWaterCrashed) return;
  seaWaterCrashed = false;
  if (typeof showToast === 'function') showToast(t('seaWater.crashedToSimple'), 'info');
}

// Slow with the full sea for ten seconds together: moved to the simple one. A computer whose player picked it keeps it; a
// phone does not, and is moved after four.
const SEA_WATER_SLOW_FPS = 24;
const SEA_WATER_SLOW_SECONDS = Object.freeze({ computer: 10, phone: 4 });
function watchSeaWaterFrameRate(scene, time) {
  if (!isSeaWaterDrawn() || scene.seaWaterWatched) return;
  if (scene.seaWaterWatchAt && time < scene.seaWaterWatchAt) return;
  scene.seaWaterWatchAt = time + 1000;
  const phone = isSeaWaterPhone();
  if (phone) { markSeaWaterRunning(); paceSeaWaterFrames(scene.sys.game); }
  if (!phone && readSeaWaterChoice() === 'full') { scene.seaWaterWatched = true; return; }
  const hidden = typeof document !== 'undefined' && (document.hidden || !document.hasFocus?.());
  let slow = !hidden && time > 20000 && scene.sys.game.loop.actualFps < SEA_WATER_SLOW_FPS;
  if (slow) {
    // (only where the sea is a good part of the view: elsewhere it is not what is slow)
    let water = 0;
    for (const id of scene.activeTerrainSpriteIds) if (scene.tileSprites.get(id)?.tintFill >= SEA_WATER_TINT) water++;
    slow = water > scene.activeTerrainSpriteIds.size * 0.3;
  }
  scene.seaWaterSlowSeconds = slow ? (scene.seaWaterSlowSeconds || 0) + 1 : 0;
  if (scene.seaWaterSlowSeconds < SEA_WATER_SLOW_SECONDS[phone ? 'phone' : 'computer']) return;
  scene.seaWaterWatched = !phone;
  scene.seaWaterSlowSeconds = 0;
  setSeaWaterLevel('simple', { auto: true });
  if (typeof showToast === 'function') showToast(t('seaWater.movedToSimple'), 'info');
  if (typeof updateViewMenu === 'function') updateViewMenu();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SEA_WATER_TINT, SEA_WATER_LEVELS, SEA_WATER_ROUGHNESS, addSeaWaterToShader, markSeaWaterTile };
}
