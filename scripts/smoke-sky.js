#!/usr/bin/env node
// The sky around the map (Norton 2026-12-05): a zenith-to-horizon gradient and drifting cloud,
// coloured by the hour and the weather; nothing drawn while the map fills the view; Canvas mode
// keeps the plain colour. With the scenery round the map (map-backdrop.js) the sky is iso: the
// screen's gradient is the horizon's haze, the zenith and the cloud lie along the far lines
// (scripts/smoke-map-backdrop.js covers the scenery). Screenshots in test-results/sky/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/sky');

async function openCity(browser, server, query, errors) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
    path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
  await page.goto(`${process.env.SKY_TEST_URL || `${server.url}/`}${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
  await page.evaluate(async () => {
    setUiProfilePreference('desktop');
    await startNewGame('天空測試', { terrain: { width: 24, height: 24, seed: 'sky',
      mapData: Array.from({ length: 24 }, (_, r) => Array(24).fill(r > 17 ? WATER : GROUND)),
      heightMap: Array.from({ length: 24 }, () => Array(24).fill(0)) } });
    setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
    const camera = activeScene.cameras.main;
    camera.setZoom(0.4);
    const centre = getTileFaceGeometry(12, 12, activeScene.offsetX, activeScene.offsetY).center;
    camera.centerOn(centre.x, centre.y);
    onMapViewChanged(activeScene);
  });
  return page;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'sky-'));
  const server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite') });
  const browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const errors = [];
  try {
    const page = await openCity(browser, server, '', errors);
    const scenes = [
      ['noon-clear', 12 * 60, { condition: 'clear' }],
      ['golden-hour', 17 * 60 + 20, { condition: 'clear' }],
      ['sunset', 17 * 60 + 52, { condition: 'clear' }],
      ['dusk', 18 * 60 + 15, { condition: 'clear' }],
      ['night', 22 * 60, { condition: 'clear' }],
      ['cloudy', 12 * 60, { condition: 'cloudy' }],
      ['showers', 15 * 60, { condition: 'showers' }],
      ['typhoon-8', 14 * 60, { condition: 'windy', typhoonStage: 'signal8' }],
    ];
    // the scenery round the map, built once its far edges are in view (its pictures load first)
    await page.waitForFunction(() => {
      activeScene.mapBackdropCheckedAt = 0;
      updateDynamicLighting(activeScene);
      return !!activeScene.mapBackdrop && !activeScene.mapBackdropLoading;
    }, null, { timeout: 30000, polling: 250 });
    for (const [name, minutes, weather] of scenes) {
      const state = await page.evaluate(([m, w]) => {
        city.timeOfDayMinutes = m;
        city.weather = { ...(city.weather || {}), condition: w.condition, typhoonStage: w.typhoonStage || null, rainWarning: null };
        updateDynamicLighting(activeScene); updateHUD?.();
        const g = activeScene.skyGradient; const c = activeScene.skyClouds;
        const expected = getSkyVisualState(getGameTimeOfDayMinutes(), getCloudDensityTier());
        const backdrop = activeScene.mapBackdrop;
        const zenith = backdrop.skies.find((sky) => sky.backdropSkySolid);
        return {
          time: formatGameTimeOfDay(), expected,
          // the screen's own gradient: the haze below the far lines, one colour; its cloud hidden
          visible: g.visible && !c.visible, top: g.tintTopLeft, bottom: g.tintBottomLeft,
          // over the far lines: the zenith; the cloud in bands along them
          zenith: zenith.visible ? zenith.tintTopLeft : null,
          cloud: backdrop.clouds.every((band) => band.visible) ? backdrop.clouds[0].tintTopLeft : null,
          cover: backdrop.clouds[0].alphaBottomLeft,
          covers: g.displayWidth >= activeScene.scale.width / activeScene.cameras.main.zoom - 1,
        };
      }, [minutes, weather]);
      assert.ok(state.visible, `${name}: the sky shows round a zoomed-out map (the haze; the screen's cloud gives way to the bands)`);
      assert.equal(state.top, state.expected.horizon, `${name}: haze colour`);
      assert.equal(state.bottom, state.expected.horizon, `${name}: haze colour (one colour)`);
      assert.equal(state.zenith, state.expected.zenith, `${name}: zenith over the far lines`);
      assert.equal(state.cloud, state.expected.cloud, `${name}: cloud tint`);
      assert.ok(Math.abs(state.cover - state.expected.cover) < 1e-6, `${name}: cloud cover`);
      assert.ok(state.covers, `${name}: the gradient covers the view`);
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      console.log(name, state.time, `zenith #${state.zenith.toString(16).padStart(6, '0')} haze #${state.top.toString(16).padStart(6, '0')} cloud #${state.cloud.toString(16).padStart(6, '0')} cover ${state.expected.cover}`);
    }
    // the cloud sheet tiles without a seam (its left edge meets its right, its top its bottom)
    const seam = await page.evaluate(() => {
      const src = activeScene.textures.get('fx_sky_clouds').getSourceImage();
      const data = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
      const alpha = (x, y) => data[(y * src.width + x) * 4 + 3];
      let lr = 0; let tb = 0;
      for (let y = 0; y < src.height; y++) lr = Math.max(lr, Math.abs(alpha(0, y) - alpha(src.width - 1, y)));
      for (let x = 0; x < src.width; x++) tb = Math.max(tb, Math.abs(alpha(x, 0) - alpha(x, src.height - 1)));
      return { lr, tb };
    });
    assert.ok(seam.lr < 30 && seam.tb < 30, `the cloud sheet tiles without a seam: ${JSON.stringify(seam)}`);
    // the cloud drifts along the far lines
    const drift = await page.evaluate(async () => {
      const band = activeScene.mapBackdrop.clouds[0];
      const a = band.tilePositionX;
      await new Promise((resolve) => setTimeout(resolve, 1200));
      updateDynamicLighting(activeScene);
      return band.tilePositionX - a;
    });
    assert.ok(Math.abs(drift) > 1, `the cloud drifts (${drift})`);
    // close in on the middle of the map: no sky to draw
    const hidden = await page.evaluate(() => {
      const camera = activeScene.cameras.main;
      camera.setZoom(3);
      const centre = getTileFaceGeometry(12, 12, activeScene.offsetX, activeScene.offsetY).center;
      camera.centerOn(centre.x, centre.y);
      camera.preRender?.();
      onMapViewChanged(activeScene);
      updateDynamicLighting(activeScene);
      return { gradient: activeScene.skyGradient.visible, clouds: activeScene.skyClouds.visible,
        scenery: activeScene.mapBackdrop.containers.some((container) => container.visible) };
    });
    assert.deepEqual(hidden, { gradient: false, clouds: false, scenery: false }, 'nothing drawn while the map fills the view');
    // dynamic lighting off: the plain colour
    const off = await page.evaluate(() => {
      setDynamicLightingEnabled?.(false);
      activeScene.cameras.main.setZoom(0.4); onMapViewChanged(activeScene);
      updateDynamicLighting(activeScene);
      const result = activeScene.skyGradient.visible;
      setDynamicLightingEnabled?.(true);
      return result;
    });
    assert.equal(off, false, 'no sky layers with the lighting off');
    await page.close();
    console.log('PASS: hours, weathers, drift, hidden close in, lighting off');

    // Canvas mode: the plain colour, no sky objects, no errors
    const canvas = await openCity(browser, server, '?renderer=canvas', errors);
    const canvasState = await canvas.evaluate(() => ({
      canvas: activeScene.sys.game.renderer.type === Phaser.CANVAS, sky: !!activeScene.skyGradient,
    }));
    // (?renderer=canvas is the browser version's: run this against the built web game to see Canvas)
    if (canvasState.canvas) assert.equal(canvasState.sky, false, 'Canvas mode keeps the plain colour');
    else console.log('SKIP: Canvas mode is the browser version\'s only (SKY_TEST_URL=http://127.0.0.1:4173/ for the built game)');
    await canvas.screenshot({ path: path.join(OUT, 'canvas.png') });
    await canvas.close();
    console.log('PASS: Canvas mode', JSON.stringify(canvasState));

    assert.deepEqual(errors, [], 'no page errors');
    console.log(`PASS: sky. Screenshots: ${OUT}`);
  } finally {
    await browser.close(); await server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
