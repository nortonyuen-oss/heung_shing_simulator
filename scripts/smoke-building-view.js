#!/usr/bin/env node
// 建築顯示 (building-view.js; Norton 2026-12-12: 啲樓可以睇到，半透明同消失，剩下分區顏色) in the bundled
// 太子 showcase city loaded as a city to play: Settings' select switches the buildings to see-through and
// to hidden with each lot in its zone colour, then back; parks see-through both ways, bus depots as
// drawn; the draw calls a
// frame are counted in each mode (see-through the same as shown, hidden fewer). Screenshots in
// test-results/building-view/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/building-view');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'building-view-'));
  fs.mkdirSync(OUT, { recursive: true });
  let browser, server;
  const errors = [];
  try {
    const staged = path.join(ROOT, '.data/package-assets');
    server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite'),
      ...(fs.existsSync(path.join(staged, 'Models/model-assets.json')) ? { modelAssetRootDir: staged } : {}) });
    browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
    const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: 1 });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    const loaded = await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      setAttractModeEnabled(false);
      await startNewGame('建築顯示測試', {});
      // the showcase city, as a city to play (attract-mode.js loads it the same way)
      const file = await (await fetch('UI/attract-city.json', { cache: 'no-store' })).json();
      const save = decodeSaveDataForLoad(file.save_data);
      save.city.timeOfDayMinutes = 12 * 60;
      await ensureSaveBuildingTextures(activeScene, save);
      beginNewCitySaveSession(null);
      applySaveData(activeScene, save);
      setGameSpeed(GAME_SPEEDS.PAUSED);
      if (typeof setFestivalsEnabled === 'function') setFestivalsEnabled(false);
      // the camera over the middle of the buildings
      const sprites = [...new Set(activeScene.buildingSprites.values())];
      const mid = sprites.reduce((a, s) => ({ x: a.x + s.x / sprites.length, y: a.y + s.y / sprites.length }), { x: 0, y: 0 });
      const camera = activeScene.cameras.main;
      camera.setZoom(0.9);
      camera.centerOn(mid.x, mid.y - 120);
      updateTerrainViewportCulling(activeScene, true);
      return { buildings: sprites.length, attract: isAttractModeActive() };
    });
    assert.ok(loaded.buildings > 300, `a built-up city: ${JSON.stringify(loaded)}`);
    assert.equal(loaded.attract, false, 'played, not the title screen');

    const frames = (n = 3) => page.evaluate((count) => new Promise((resolve) => {
      let left = count;
      const step = () => (--left > 0 ? requestAnimationFrame(step) : resolve());
      requestAnimationFrame(step);
    }), n);
    // the draw calls in one frame (as docs/performance-notes.md counts them)
    const drawCalls = () => page.evaluate(() => new Promise((resolve) => {
      const gl = activeScene.sys.game.renderer.gl;
      const arrays = gl.drawArrays, elements = gl.drawElements;
      let calls = 0;
      gl.drawArrays = function (...args) { calls++; return arrays.apply(this, args); };
      gl.drawElements = function (...args) { calls++; return elements.apply(this, args); };
      requestAnimationFrame(() => requestAnimationFrame(() => {
        gl.drawArrays = arrays; gl.drawElements = elements;
        resolve(calls);
      }));
    }));
    const look = () => page.evaluate(() => {
      const sprites = [...new Set(activeScene.buildingSprites.values())];
      const type = (s) => buildingData[getTileId(s.mapRow, s.mapCol)]?.type;
      const kept = sprites.filter((s) => getBuildingViewGroup(type(s)) === 'transport');
      const open = sprites.filter((s) => getBuildingViewGroup(type(s)) === 'open');
      const others = sprites.filter((s) => getBuildingViewGroup(type(s)) === 'building');
      const tiles = [...(activeScene.buildingViewTiles?.values() || [])];
      return {
        mode: getBuildingViewMode(),
        select: document.getElementById('menu-building-view').value,
        othersVisible: others.filter((s) => s.visible).length,
        othersHidden: others.filter((s) => s.__viewHidden).length,
        othersAlpha: [...new Set(others.map((s) => s.alpha))],
        keptAlpha: [...new Set(kept.map((s) => s.alpha))],
        keptHidden: kept.filter((s) => s.__viewHidden).length,
        kept: kept.length,
        open: open.length,
        openAlpha: [...new Set(open.map((s) => s.alpha))],
        openHidden: open.filter((s) => s.__viewHidden).length,
        others: others.length,
        tiles: tiles.length,
        tilesOnScreen: tiles.filter((t) => t.visible).length,
        tileTextures: [...new Set(tiles.map((t) => t.texture.key))].sort(),
      };
    });
    const choose = async (mode) => {
      // through the Settings menu, as a player would
      await page.click('#topbar-more-btn');
      await page.click('[data-menu="settings"] .menu-btn');
      await page.selectOption('#menu-building-view', mode);
      if (mode === 'hidden') await page.screenshot({ path: path.join(OUT, 'settings-menu.png'), clip: { x: 700, y: 0, width: 800, height: 560 } });
      await page.click('#topbar-more-btn');
      await frames(4);
    };

    await frames(4);
    const shownCalls = await drawCalls();
    const shown = await look();
    await page.screenshot({ path: path.join(OUT, 'shown.png') });
    assert.equal(shown.mode, 'shown');
    assert.ok(shown.othersVisible > 50, `buildings on screen: ${JSON.stringify(shown)}`);

    await choose('faded');
    const faded = await look();
    const fadedCalls = await drawCalls();
    await page.screenshot({ path: path.join(OUT, 'faded.png') });
    assert.deepEqual(faded.othersAlpha, [0.3], `see-through: ${JSON.stringify(faded)}`);
    assert.deepEqual(faded.keptAlpha.filter((a) => a !== 1), [], 'depots as drawn');
    assert.ok(faded.open > 0, 'the showcase has parks');
    assert.deepEqual(faded.openAlpha, [0.3], 'parks see-through');
    assert.equal(faded.tiles, 0);
    assert.equal(faded.othersVisible, shown.othersVisible, 'as many drawn as before');

    await choose('hidden');
    const hidden = await look();
    const hiddenCalls = await drawCalls();
    await page.screenshot({ path: path.join(OUT, 'hidden.png') });
    assert.equal(hidden.select, 'hidden');
    assert.equal(hidden.othersVisible, 0, `no building drawn: ${JSON.stringify(hidden)}`);
    assert.equal(hidden.othersHidden, hidden.others);
    assert.equal(hidden.keptHidden, 0, 'depots stay');
    assert.equal(hidden.openHidden, 0, 'parks stay, see-through');
    assert.deepEqual(hidden.openAlpha, [0.3]);
    assert.ok(hidden.tiles >= hidden.others, `a colour on each lot's tiles: ${JSON.stringify(hidden)}`);
    assert.ok(hidden.tilesOnScreen > 0 && hidden.tilesOnScreen < hidden.tiles, 'the diamonds culled with the view');
    assert.ok(hidden.tileTextures.some((k) => k.startsWith('zone_overlay_')), `zone colours: ${hidden.tileTextures}`);
    assert.ok(hiddenCalls < shownCalls, `fewer draw calls hidden: ${hiddenCalls} vs ${shownCalls}`);

    // the map turned while hidden: the diamonds follow
    const turned = await page.evaluate(async () => {
      const before = [...activeScene.buildingViewTiles.values()][0];
      const x = before.x;
      rotateMap(activeScene, 1);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const after = [...activeScene.buildingViewTiles.values()][0];
      const anyShown = [...new Set(activeScene.buildingSprites.values())]
        .filter((s) => getBuildingViewGroup(buildingData[getTileId(s.mapRow, s.mapCol)]?.type) === 'building').some((s) => s.visible);
      rotateMap(activeScene, 3);
      return { moved: after.x !== x, anyShown };
    });
    assert.equal(turned.moved, true, 'diamonds placed again for the turned map');
    assert.equal(turned.anyShown, false, 'a turn does not bring the buildings back');

    // the inspect tool picks the tile under the pointer, not the hidden building's picture
    await choose('shown');
    await frames(4);
    const back = await look();
    await page.screenshot({ path: path.join(OUT, 'shown-again.png') });
    assert.equal(back.tiles, 0);
    assert.equal(back.othersHidden, 0);
    assert.deepEqual(back.othersAlpha, [1]);
    assert.deepEqual(back.openAlpha, [1]);
    assert.equal(back.othersVisible, shown.othersVisible, 'the same buildings back on screen');

    // on a phone: the same choice on the 更多 page
    const phone = await browser.newPage({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    phone.on('pageerror', (error) => errors.push(`phone: ${error.message}`));
    await phone.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await phone.goto(`${server.url}?ui=touch`, { waitUntil: 'domcontentloaded' });
    await phone.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await phone.evaluate(async () => {
      setLanguage('zhHant');
      setAttractModeEnabled(false);
      await startNewGame('手機建築顯示', {});
      mobileOpenPage('more');
    });
    const phoneSelect = phone.locator('[data-mobile-building-view]');
    await phoneSelect.scrollIntoViewIfNeeded();
    assert.deepEqual(await phoneSelect.locator('option').allTextContents(), ['正常顯示', '半透明', '隱藏（只顯示分區顏色）']);
    await phoneSelect.selectOption('hidden');
    assert.equal(await phone.evaluate(() => getBuildingViewMode()), 'hidden');
    await phone.screenshot({ path: path.join(OUT, 'phone-more-page.png') });
    await phoneSelect.selectOption('shown');
    await phone.close();

    assert.deepEqual(errors, [], `page errors: ${errors.join('\n')}`);
    console.log(JSON.stringify({
      buildings: loaded.buildings, onScreen: shown.othersVisible, transport: shown.kept, open: shown.open,
      drawCalls: { shown: shownCalls, faded: fadedCalls, hidden: hiddenCalls },
      hiddenTiles: { total: hidden.tiles, onScreen: hidden.tilesOnScreen, textures: hidden.tileTextures.length },
    }));
    console.log('PASS smoke-building-view');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    await server?.close?.();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})();
