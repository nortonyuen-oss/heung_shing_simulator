#!/usr/bin/env node
// 起地標時轉方向 and the half-transparent building (landmark-facing.js, placement-ghost.js) in the browser: with a landmark's tool in
// hand its ghost stands under the pointer, its front to the road; R and the button turn it; a press puts it up as the ghost was;
// another press on it, and its window's button, turn it where it stands; the map turned, it turns with it; saved and loaded it looks
// the same way; where there is no room the ghost is red; and the tool put down, the ghost and the button go. No page errors.
// Then on a phone: a tap shows the ghost, the panel's button turns it, the tick builds it so.
// FACING_SMOKE_ONLY=desktop or phone: one of the two (run them side by side).
// Screenshots in test-results/landmark-facing/ (FACING_SMOKE_OUT: elsewhere). FACING_SMOKE_TYPES: a few tools only, "grand-temple,hospital".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.FACING_SMOKE_OUT || path.join(ROOT, 'test-results/landmark-facing');
const ALL = ['grand-temple', 'hospital', 'university', 'exhibition-center', 'legislative-council', 'football-stadium', 'heritage-church', 'murray-house', 'waterfront-hotel', 'shun-tak-centre'];
const PART = process.env.FACING_SMOKE_ONLY || '';
const TOOLS = PART === 'phone' ? [] : process.env.FACING_SMOKE_TYPES ? process.env.FACING_SMOKE_TYPES.split(',') : ALL;

async function onThePhone(browser, url, errors) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
    path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
  }));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
  await page.evaluate(async () => {
    setUiProfilePreference('touch');
    setLanguage('zhHant');
    setAttractModeEnabled(false);
    const size = 64;
    await startNewGame('手機', { terrain: { width: size, height: size, mapData: Array.from({ length: size }, () => Array(size).fill(GROUND)), heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
    setGameSpeed(GAME_SPEEDS.PAUSED);
    city.sandbox = true;
    city.budget = 90000000;
    city.population = 900000;
    city.weather = 'clear';
    city.timeOfDayMinutes = 720;
    for (let c = 0; c < size; c++) setTileType(activeScene, 24, c, ROAD);
  });
  await page.waitForFunction(() => mobileGameVisible() && !document.getElementById('mobile-ui').hidden, null, { timeout: 60000 });
  const settled = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => pendingZoneTextureLoads.size === 0 && !activeScene.load.isLoading(), null, { timeout: 60000 }); await page.waitForTimeout(200); };
  for (const tool of ['grand-temple', 'legislative-council']) {
    const type = await page.evaluate((t) => TOUCH_BUILDING_TYPES[t], tool);
    const shelf = await page.evaluate((t) => document.querySelector(`#tool-menu [data-tool="${t}"]`)?.closest('[data-tool-panel]')?.dataset.toolPanel || getToolCategoryForTool(t), tool);
    if (await page.locator('#mobile-nav-toggle').isVisible()) await page.click('#mobile-nav-toggle');
    await page.click('#mobile-nav [data-mobile-page="build"]');
    await page.click(`[data-mobile-category="${shelf}"]`);
    await page.click(`[data-mobile-tool="${tool}"]`);
    const [x, y] = await page.evaluate(([r, c]) => {
      const cam = activeScene.cameras.main;
      const geom = getTileFaceGeometry(r, c, activeScene.offsetX, activeScene.offsetY);
      cam.setZoom(0.5);
      const scroll = mapCameraScrollForAnchor(cam, 0.5, 370, 130, geom.center.x, geom.center.y);
      Object.assign(cam, { scrollX: scroll.x, scrollY: scroll.y });
      onMapViewChanged(activeScene);
      const origin = mapCameraOrigin(cam);
      return [(geom.center.x - cam.scrollX - origin.x) * cam.zoom + origin.x, (geom.center.y - cam.scrollY - origin.y) * cam.zoom + origin.y];
    }, [25, 28]);
    await page.touchscreen.tap(x, y);
    await settled();
    const ghost = () => page.evaluate(() => activeScene.placementGhosts?.filter((g) => g.visible).map((g) => g.texture.key));
    const sides = [(await ghost()).join()];
    assert.ok(sides[0], `phone ${tool}: its ghost stands`);
    for (let i = 0; i < 4; i += 1) {
      await page.click('#mobile-depot-rotate');
      await settled();
      sides.push((await ghost()).join());
      if (i === 0) await page.screenshot({ path: path.join(OUT, `phone-${tool}.png`) });
    }
    assert.equal(new Set(sides).size, 4, `phone ${tool}: four sides ${sides}`);
    assert.equal(sides[4], sides[0]);
    await page.click('#mobile-depot-rotate');
    await settled();
    await page.click('#mobile-confirm');
    await settled();
    const built = await page.evaluate((t) => Object.values(buildingData).filter((r) => r?.type === t).map((r) => r.spriteKey), type);
    assert.deepEqual(built, [sides[1]], `phone ${tool}: built as its ghost`);
    assert.deepEqual(await ghost(), [], `phone ${tool}: the ghost gone`);
    await page.evaluate(() => { Object.keys(buildingData).forEach((id) => { if (buildingData[id]) removeBuilding(activeScene, ...id.split(':').map(Number)); }); });
    console.log(`phone ${tool}: ok`);
  }
  await page.close();
}

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'landmark-facing-'));
  fs.mkdirSync(OUT, { recursive: true });
  let browser, server;
  const errors = [];
  try {
    const staged = path.join(ROOT, '.data/package-assets');
    server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite'),
      ...(fs.existsSync(path.join(staged, 'Models/model-assets.json')) && !process.env.FACING_SMOKE_RAW ? { modelAssetRootDir: staged } : {}) });
    browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
    const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: Number(process.env.FACING_SMOKE_SCALE) || 1 });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => { Object.defineProperty(document, 'hasFocus', { value: () => true }); });
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      setAttractModeEnabled(false);
      const size = 64;
      const mapData = Array.from({ length: size }, () => Array(size).fill(GROUND));
      const heightMap = Array.from({ length: size }, () => Array(size).fill(0));
      await startNewGame('地標方向測試', { terrain: { width: size, height: size, mapData, heightMap } });
      setGameSpeed(GAME_SPEEDS.PAUSED);
      if (typeof setFestivalsEnabled === 'function') setFestivalsEnabled(false);
      city.sandbox = true;
      city.budget = 90000000;
      city.population = 900000;
      city.weather = 'clear';
      city.environmentMinutes = 6 * 60;
      for (let c = 0; c < size; c++) setTileType(activeScene, 24, c, ROAD);      // a road along row 24
    });
    const frames = (n = 4) => page.evaluate((count) => new Promise((resolve) => {
      let left = count;
      const step = () => (--left > 0 ? requestAnimationFrame(step) : resolve());
      requestAnimationFrame(step);
    }), n);
    const settled = async () => { await frames(3); await page.waitForFunction(() => pendingZoneTextureLoads.size === 0 && !activeScene.load.isLoading(), null, { timeout: 60000 }); await frames(3); };
    const shot = async (name) => { await settled(); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
    const look = (row, col, zoom = 0.5) => page.evaluate(([r, c, z]) => {
      activeScene.cameras.main.setZoom(z);
      centerCameraOnTile(activeScene, r, c);
      updateTerrainViewportCulling(activeScene, true);
    }, [row, col, zoom]);
    // the pointer over a tile, wherever it is on screen
    const point = (row, col) => page.evaluate(([r, c]) => {
      const { center } = getTileFaceGeometry(r, c, activeScene.offsetX, activeScene.offsetY);
      const camera = activeScene.cameras.main;
      const canvas = activeScene.game.canvas.getBoundingClientRect();
      const ratio = canvas.width / camera.width;
      return { x: canvas.left + (center.x - camera.worldView.x) * camera.zoom * ratio, y: canvas.top + (center.y - camera.worldView.y) * camera.zoom * ratio };
    }, [row, col]);
    const hover = async (row, col) => { const at = await point(row, col); await page.mouse.move(at.x + 1, at.y + 1); await page.mouse.move(at.x, at.y); await frames(3); return at; };
    const ghost = () => page.evaluate(() => {
      const shown = activeScene.placementGhostShown;
      return shown && { ok: shown.ok, keys: shown.pieces.map((p) => p.key), visible: activeScene.placementGhosts.filter((g) => g.visible).map((g) => g.texture.key),
        alpha: activeScene.placementGhosts[0]?.alpha };
    });
    const button = () => page.evaluate(() => { const b = document.getElementById('landmark-turn'); return b.hidden ? null : b.textContent; });
    const standing = (type) => page.evaluate((t) => Object.entries(buildingData).filter(([, r]) => r?.type === t).map(([id, r]) => ({
      id, key: r.spriteKey, facing: r.facing || r.landmarkFacing || r.shunTakFacing, size: [r.footprintCols, r.footprintRows], shown: activeScene.buildingSprites.get(id)?.logicalSpriteKey,
    })), type);

    for (const tool of TOOLS) {
      const type = await page.evaluate((t) => TOUCH_BUILDING_TYPES[t], tool);
      await page.evaluate((t) => { selectedTool = t; }, tool);
      await look(30, 32, 0.4);
      await hover(25, 28);
      await settled();
      await hover(25, 28);
      const plan = await page.evaluate((t) => getTurnableLandmarkPlan(t, 25, 28), type);
      const first = await ghost();
      assert.ok(first?.ok && first.visible.length === first.keys.length, `${tool}: its ghost stands ${JSON.stringify(first)}`);
      assert.match(await button(), /轉方向 [↙↘↗↖]/);
      // R, four times: every side of it, and back
      const keys = [];
      for (let i = 0; i < 4; i += 1) {
        await page.keyboard.press('r');
        await settled();
        const now = await ghost();
        keys.push(now.visible.join());
        if (i === 0) await shot(`${tool}-ghost`);
      }
      assert.equal(new Set(keys).size, 4, `${tool}: four sides ${keys}`);
      assert.equal(await page.evaluate((t) => getTurnableLandmarkPlan(t, 25, 28).facing, type), plan.facing, `${tool}: round to the first again`);
      await page.click('#landmark-turn');
      await hover(25, 28);
      await settled();
      const chosen = await ghost();
      const at = await hover(25, 28);
      await page.mouse.click(at.x, at.y);
      await settled();
      const built = await standing(type);
      assert.deepEqual(built.map((b) => b.key).sort(), [...chosen.keys].sort(), `${tool}: built as its ghost`);
      await page.evaluate(() => { document.getElementById('newspaper-dialog').style.display = 'none'; });      // (the council's opening is in the papers)
      // pressed again: a quarter turn where it stands (the council, one to a city, puts its tool away: its window only)
      let turned = built;
      if (await page.evaluate(() => selectedTool) === tool) {
        const on = await hover(26, 29);
        await frames(2);
        const next = await ghost();
        await page.mouse.click(on.x, on.y);
        await settled();
        turned = await standing(type);
        assert.deepEqual(turned.map((b) => b.key).sort(), [...next.keys].sort(), `${tool}: turned as its ghost`);
        assert.notEqual(turned[0].facing, built[0].facing);
        assert.ok(turned.every((b) => b.shown === b.key));
      } else assert.equal(tool, 'legislative-council');
      // and from its window
      await page.evaluate(() => { selectedTool = 'inspect'; lastInspectTile = { row: 26, col: 29 }; showInspectPanel(activeScene, 26, 29); });
      await frames(3);
      assert.equal(await ghost(), null, `${tool}: no ghost without its tool`);
      assert.equal(await button(), null);
      await page.click('#inspect-panel button[onclick="turnInspectedLandmark()"]');
      await settled();
      const again = await standing(type);
      assert.notEqual(again[0].facing, turned[0].facing);
      await page.evaluate(() => { document.getElementById('inspect-panel').style.display = 'none'; });
      // saved and loaded: as it stood
      const loaded = await page.evaluate(async () => {
        const save = JSON.parse(JSON.stringify(buildSavePayload().save_data));
        applySaveData(activeScene, decodeSaveDataForLoad(save));
        stopSimTimer();
        return Object.keys(save).length;
      });
      assert.ok(loaded > 0);
      await settled();
      assert.deepEqual(await standing(type), again, `${tool}: loaded as it was saved`);
      await look(30, 32, 0.4);
      // the map turned: its picture is another side's, its front on the same tiles
      const sides = [];
      for (let turn = 0; turn < 4; turn += 1) {
        await page.evaluate((r) => { rotateMap(activeScene, r); }, 1).catch(() => {});
        await settled();
        const now = await standing(type);
        assert.equal(now[0].facing, again[0].facing);
        sides.push(now.map((b) => b.shown).join());
      }
      assert.equal(new Set(sides).size, 4, `${tool}: the map turned ${sides}`);
      // one more beside it, where there is no room
      await page.evaluate((t) => { selectedTool = t; }, tool);
      await hover(24, 20);
      const blocked = await ghost();
      assert.equal(blocked?.ok, false, `${tool}: red on the road`);
      await page.evaluate(() => { selectedTool = 'inspect'; });
      await frames(3);
      // gone for the next
      await page.evaluate(() => { Object.keys(buildingData).forEach((id) => { if (buildingData[id]) removeBuilding(activeScene, ...id.split(':').map(Number)); }); });
      console.log(`${tool}: ok`);
    }
    await page.close();
    if (PART !== 'desktop') await onThePhone(browser, server.url, errors);
    assert.deepEqual(errors, []);
    console.log('landmark facing smoke ok');
  } catch (error) {
    console.error('errors', errors);
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    await server?.close?.();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})();
