#!/usr/bin/env node
// Follow the actual phone navigation; do not pre-enable desktop Transport Mode.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { webkit, chromium } = require('playwright-core');
const kind = process.env.PHONE_TEST_BROWSER || 'webkit';
const url = process.env.PHONE_PREVIEW_URL || 'http://127.0.0.1:3001/?ui=touch&renderer=canvas';
const output = path.resolve('test-results/phone-bus-stop-signs');
let browser, page;
const errors = [];

async function checkPanTrail(flag, style) {
  const old = await flag.evaluate(button => {
    const box = button.parentElement.getBoundingClientRect();
    return { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 };
  });
  // WebKit exposes tap automation only. Send a moving touch pointer through
  // the game's DOM listeners and gesture controller for this drag check.
  await page.evaluate(async () => {
    const canvas = activeScene.game.canvas;
    const send = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
      pointerId: 741, pointerType: 'touch', isPrimary: true, button: 0,
      buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y,
      bubbles: true, cancelable: true, composed: true,
    }));
    send('pointerdown', 220, 460);
    for (let step = 1; step <= 6; step++) {
      await new Promise(requestAnimationFrame);
      send('pointermove', 220 + 130 * step / 6, 460 + 190 * step / 6);
    }
    send('pointerup', 350, 650);
  });
  await flag.waitFor({ state: 'visible' });
  await page.waitForFunction(({ id, old }) => {
    const box = document.querySelector(`.bus-stop-flag[data-stop-id="${id}"]`)?.parentElement.getBoundingClientRect();
    return box && box.x > old.x + 100 && box.y > old.y + 100;
  }, { id: await flag.getAttribute('data-stop-id'), old });
  const painted = await page.screenshot({ clip: old });
  await page.evaluate(() => setBusStopSignsVisible(false));
  const clean = await page.screenshot({ clip: old });
  const a = await sharp(painted).ensureAlpha().raw().toBuffer();
  const b = await sharp(clean).ensureAlpha().raw().toBuffer();
  assert.equal(a.length, b.length);
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) changed++;
  }
  fs.writeFileSync(path.join(output, `${kind}-${style}-old-position.png`), painted);
  fs.writeFileSync(path.join(output, `${kind}-${style}-old-position-clean.png`), clean);
  assert(changed / (a.length / 4) < .003, `no sign pixels left at the old position: ${changed} changed pixels`);
  await page.evaluate(() => {
    setBusStopSignsVisible(true);
    const camera = activeScene.cameras.main;
    const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
    const scroll = mapCameraScrollForAnchor(camera, camera.zoom, 125, 410, point.x, point.y);
    camera.scrollX = scroll.x; camera.scrollY = scroll.y; onMapViewChanged(activeScene);
  });
  await flag.waitFor({ state: 'visible' });
  console.log(`PASS ${kind}/${style}: old sign rectangle matches the clean map after dragging (${changed} changed pixels)`);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  browser = await (kind === 'webkit' ? webkit.launch({ headless: true })
    : chromium.launch({ channel: 'chrome', headless: true }));
  page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3,
    isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
  const stopId = await page.evaluate(async () => {
    setLanguage('zhHant');
    await startNewGame('手機站牌驗證', { terrain: { width: 32, height: 32, seed: 'phone-stops',
      mapData: Array.from({ length: 32 }, () => Array(32).fill(GROUND)),
      heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
    setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
    city.budget = 100000; city.population = 3000;
    selectedTool = 'road';
    for (let col = 4; col <= 24; col++) applyToolAt(activeScene, 10, col);
    setExpansionEnabled('transport', true, { notify: false });
    placeBusDepotBuilding(activeScene, 7, 4, { rawSide: 's' });
    for (const col of [10, 18]) { setBusStopSides(10, col, ['w', 'e']); refreshBusStopSpriteAt(activeScene, 10, col); }
    const tower = Object.entries(houseModelSets).flatMap(([set, models]) => models.map(model => ({ set, model })))
      .find(({ model }) => model.sourceFileName === 'residential2-18-H-HD.png');
    await new Promise((resolve, reject) => requestZoneModelTexture(activeScene, tower.model,
      loaded => loaded ? resolve() : reject(Error('Tower texture failed'))));
    placeHouseModel(activeScene, 13, 14, tower.set, tower.model.key);
    const stops = listTransportStopSites();
    createTransportRoute({ name: '2A', stopIds: stops.map(stop => stop.id) });
    const camera = activeScene.cameras.main;
    camera.setZoom(1);
    const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
    const scroll = mapCameraScrollForAnchor(camera, camera.zoom, 125, 410, point.x, point.y);
    camera.scrollX = scroll.x; camera.scrollY = scroll.y; onMapViewChanged(activeScene);
    return stops[0].id;
  });
  const flag = page.locator(`.bus-stop-flag[data-stop-id="${stopId}"]`);
  const name = page.locator(`.bus-stop-nameplate[data-stop-id="${stopId}"]`);
  assert.equal(await page.evaluate(() => isTransportModeActive), false, 'fixture starts in normal city mode');
  await page.locator('[data-mobile-page="transport"]').tap();
  await page.locator('#mobile-panel-close').tap();
  console.log('Navigation state', await page.evaluate(() => ({ mode: isTransportModeActive,
    body: document.body.className, signs: document.querySelectorAll('.bus-stop-sign').length,
    hidden: document.getElementById('bus-stop-signs')?.hidden, renderer: activeScene.game.renderer.type })));
  await flag.waitFor({ state: 'visible', timeout: 10000 });
  const occlusion = await flag.evaluate(button => {
    const scene = activeScene, camera = scene.cameras.main;
    const tower = scene.buildingSprites.get('13:14');
    const box = button.getBoundingClientRect();
    const alphaAt = world => {
      const local = tower.getWorldTransformMatrix().applyInverse(world.x, world.y);
      return scene.textures.getPixelAlpha(Math.floor(local.x + tower.displayOriginX),
        Math.floor(local.y + tower.displayOriginY), tower.texture.key, tower.frame.name);
    };
    const world = mapCameraWorldPoint(camera, box.x + box.width / 2, box.y + box.height / 2);
    return { flag: alphaAt(world), stop: alphaAt(getTileFaceGeometry(10, 10, scene.offsetX, scene.offsetY).center) };
  });
  console.log('Tower opacity at sign/physical stop', occlusion);
  assert(occlusion.flag > 200 && occlusion.stop > 200, 'opaque tower pixels cover both the sign position and the physical stop');
  for (const style of ['kmb', 'citybus']) {
    await page.locator('[data-mobile-page="more"]').tap();
    await page.selectOption('[data-mobile-bus-stop-sign-style]', style);
    await page.locator('[data-mobile-setting="toggle-bus-stop-signs"]').tap();
    await flag.waitFor({ state: 'hidden' });
    await page.locator('[data-mobile-setting="toggle-bus-stop-signs"]').tap();
    await page.locator('#mobile-panel-close').tap();
    for (const zoom of [.4, .49, .5, 1.25, 1]) {
      await page.evaluate(zoom => {
        const camera = activeScene.cameras.main;
        camera.setZoom(zoom);
        const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
        const scroll = mapCameraScrollForAnchor(camera, zoom, 125, 410, point.x, point.y);
        camera.scrollX = scroll.x; camera.scrollY = scroll.y; onMapViewChanged(activeScene);
      }, zoom);
      await flag.waitFor({ state: zoom < .5 ? 'hidden' : 'visible' });
      if (zoom < .5) assert.equal(await page.locator('.bus-stop-sign').count(), 0, 'zooming out releases old sign nodes');
      assert.equal(await page.evaluate(() => city.showBusStopSigns), true, 'zooming does not change the saved display preference');
    }
    for (const target of [flag, flag.locator('.bus-stop-brand'), flag.locator('.bus-stop-route-grid > span').first()]) {
      const box = await target.boundingBox();   // (a tap goes through the flag to the map)
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      assert.equal(await page.locator('#text-prompt-dialog').isVisible(), false, 'only the nameplate can open rename');
    }
    const nameBox = await name.boundingBox();
    await page.touchscreen.tap(nameBox.x + 5, nameBox.y - 2);
    assert.equal(await page.locator('#text-prompt-dialog').isVisible(), false, 'the nameplate has no invisible rename area above it');
    await checkPanTrail(flag, style);
    await name.tap();
    await page.locator('#text-prompt-dialog input').fill(`手機${style}站`);
    await page.locator('#text-prompt-dialog .dialog-ok-btn').tap();
    await page.waitForFunction(({ id, style }) => document.querySelector(`.bus-stop-nameplate[data-stop-id="${id}"] strong`)?.textContent === `手機${style}站`, { id: stopId, style });
    await page.locator('[data-mobile-page="transport"]').tap();
    await page.locator('[data-mobile-native="transport-routes"]').tap();
    await page.locator('[data-transport-action="new-route"]').tap();
    await page.locator('[data-transport-action="pick-stops"]').tap();
    await page.locator('#mobile-route-picker').waitFor({ state: 'visible' });
    await flag.tap();
    assert.deepEqual(await page.evaluate(() => getTransportRouteEditorStopIds()), [stopId]);
    await page.evaluate(() => activeScene.cameras.main.setZoom(.49));
    await flag.waitFor({ state: 'hidden' });
    await page.evaluate(() => activeScene.cameras.main.setZoom(1));
    await flag.waitFor({ state: 'visible' });
    assert.deepEqual(await page.evaluate(() => getTransportRouteEditorStopIds()), [stopId], 'zoom visibility does not change selected route stops');
    const hit = await flag.evaluate(button => { const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    assert(hit, 'the high-rise does not cover the sign or intercept its touch');
    await page.screenshot({ path: path.join(output, `${kind}-${style}.png`) });
    await page.locator('#mobile-route-picker-done').tap();
    await page.locator('[data-transport-action="cancel-editor"]').tap();
    await page.locator('#mobile-panel-close').tap();
    console.log(`PASS ${kind}/${style}: 1x visibility threshold, phone navigation, toggle, rename and route selection over high-rise`);
  }
  await page.locator('[data-mobile-page="build"]').tap();
  await page.locator('#mobile-panel-close').tap();
  await flag.waitFor({ state: 'hidden' });
  await page.locator('[data-mobile-page="transport"]').tap();
  await page.locator('[data-mobile-tool="bus-stop"]').tap();
  await flag.waitFor({ state: 'visible' });
  await page.evaluate(() => mobileCancelBuild());
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.__frameErrors || []), []);
  console.log(`PASS ${kind}: signs hide in city mode and return while building bus stops`);
})().catch(async error => {
  console.error(error, errors);
  if (page) await page.screenshot({ path: path.join(output, `${kind}-failure.png`) }).catch(() => {});
  process.exitCode = 1;
}).finally(async () => { await browser?.close(); });
