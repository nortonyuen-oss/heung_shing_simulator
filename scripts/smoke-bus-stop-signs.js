#!/usr/bin/env node
// Real pointer/touch interaction and save reload in a disposable city/database.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/bus-stop-signs');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'bus-stop-signs-'));
  fs.mkdirSync(OUT, { recursive: true });
  let browser, server;
  const errors = [];
  try {
    const staged = path.join(ROOT, '.data/package-assets');
    server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite'),
      ...(fs.existsSync(path.join(staged, 'Models/model-assets.json')) ? { modelAssetRootDir: staged } : {}) });
    browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
    const page = await browser.newPage({ viewport: { width: 1365, height: 900 }, hasTouch: true });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    const ids = await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      await startNewGame('站牌測試', { terrain: { width: 32, height: 32, seed: 'sign-smoke',
        mapData: Array.from({ length: 32 }, () => Array(32).fill(GROUND)),
        heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 100000; city.population = 3000;
      selectedTool = 'road';
      for (let col = 4; col <= 27; col++) applyToolAt(activeScene, 10, col);
      setExpansionEnabled('transport', true, { notify: false });
      if (!placeBusDepotBuilding(activeScene, 7, 4, { rawSide: 's' })) throw Error('Depot fixture failed');
      for (const col of [10, 18, 24]) {
        setBusStopSides(10, col, ['w', 'e']); refreshBusStopSpriteAt(activeScene, 10, col);
      }
      const house = Object.entries(houseModelSets).flatMap(([set, models]) => models.map(model => ({ set, model })))
        .find(({ model }) => model.sourceFileName === 'residential2-18-H-HD.png');
      if (!house) throw Error('Missing high-rise model for occlusion fixture');
      await new Promise((resolve, reject) => requestZoneModelTexture(activeScene, house.model, loaded => loaded ? resolve() : reject(Error('High-rise texture failed'))));
      // The 2x2 tower is in front of the stop at rotation 0, on a valid lot.
      placeHouseModel(activeScene, 11, 10, house.set, house.model.key);
      if (!activeScene.buildingSprites.get('11:10')) throw Error('High-rise placement failed');
      setTransportModeActive(true); closeAllTransportPanels();
      const camera = activeScene.cameras.main;
      camera.setZoom(1);
      const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, 1, 500, 500, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
      return listTransportStopSites().map(stop => stop.id);
    });
    const flag = id => page.locator(`.bus-stop-flag[data-stop-id="${id}"]`);
    const nameplate = id => page.locator(`.bus-stop-nameplate[data-stop-id="${id}"]`);
    await flag(ids[0]).waitFor({ state: 'visible' });
    assert.equal(await page.locator('.bus-stop-sign').count(), 3, 'unserved stops have clickable signs');
    await flag(ids[0]).click();
    assert.equal(await page.locator('#text-prompt-dialog').isVisible(), false, 'route board does not rename outside route picking');
    await page.evaluate(() => { beginTransportRouteEditor(); transportUiState.pickingStops = true; });
    await flag(ids[0]).click(); await flag(ids[1]).click();
    assert.deepEqual(await page.evaluate(() => getTransportRouteEditorStopIds()), ids.slice(0, 2));
    await flag(ids[0]).click();
    assert.deepEqual(await page.evaluate(() => getTransportRouteEditorStopIds()), [ids[1]], 'flag removes selected stops');
    await flag(ids[0]).click();
    await nameplate(ids[0]).click();
    await page.locator('#text-prompt-dialog input').fill('美孚總站');
    await page.locator('#text-prompt-dialog .dialog-ok-btn').click();
    await page.waitForFunction(id => getTransportStopById(id).name === '美孚總站', ids[0]);
    assert.deepEqual(await page.evaluate(() => getTransportRouteEditorStopIds()), [ids[1], ids[0]], 'renaming never changes the route selection');
    await page.evaluate(ids => {
      cancelTransportRouteEditor();
      createTransportRoute({ name: '2A', stopIds: ids.slice(0, 2) });
      createTransportRoute({ name: '2X', stopIds: ids.slice(0, 2) });
      createTransportRoute({ name: 'N269', stopIds: ids.slice(0, 2) });
      createTransportRoute({ name: '42C', stopIds: ids.slice(0, 2) });
      createTransportRoute({ name: 'A31', stopIds: ids.slice(0, 2) });
    }, ids);
    await page.waitForFunction(id => document.querySelector(`.bus-stop-flag[data-stop-id="${id}"]`).textContent.includes('+2'), ids[0]);
    assert.equal(await nameplate(ids[0]).locator('strong').textContent(), '美孚總站');
    for (const style of ['kmb', 'citybus']) {
      if (style === 'citybus') {
        await page.click('#topbar-more-btn');
        await page.click('[data-menu="settings"] .menu-btn');
        await page.selectOption('#menu-bus-stop-sign-style', style);
        await page.click('#topbar-more-btn');
      }
      await page.waitForFunction(({ id, style }) => document.querySelector(`.bus-stop-flag[data-stop-id="${id}"]`)?.parentElement.dataset.style === style, { id: ids[0], style });
      await flag(ids[0]).click();
      assert.equal(await page.locator('#text-prompt-dialog').isVisible(), false, `${style}: only the nameplate opens rename`);
      const blocker = await page.evaluate(id => {
        const scene = activeScene, tower = scene.buildingSprites.get('11:10'), camera = scene.cameras.main;
        const alphaAt = world => {
          const local = tower.getWorldTransformMatrix().applyInverse(world.x, world.y);
          return scene.textures.getPixelAlpha(Math.floor(local.x + tower.displayOriginX), Math.floor(local.y + tower.displayOriginY), tower.texture.key, tower.frame.name);
        };
        const sample = selector => {
          const button = document.querySelector(`${selector}[data-stop-id="${id}"]`), rect = button.getBoundingClientRect();
          const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
          return { alpha: alphaAt(mapCameraWorldPoint(camera, x, y)), clickable: button.contains(document.elementFromPoint(x, y)) };
        };
        const physicalStops = [...scene.busStopSprites.values()].filter(sprite => sprite.mapRow === 10 && sprite.mapCol === 10);
        return { model: tower.modelSourceFileName, towerHeight: tower.displayHeight,
          flag: sample('.bus-stop-flag'), nameplate: sample('.bus-stop-nameplate'),
          stopAlpha: alphaAt(getTileFaceGeometry(10, 10, scene.offsetX, scene.offsetY).center),
          towerInFront: physicalStops.length > 0 && physicalStops.every(sprite => tower.depth > sprite.depth) };
      }, ids[0]);
      assert(blocker.towerHeight > 250 && blocker.towerInFront, `real foreground tower: ${JSON.stringify(blocker)}`);
      assert(blocker.stopAlpha > 200 && blocker.flag.alpha > 200 && blocker.nameplate.alpha > 200,
        `tower's opaque pixels cover the stop and both sign buttons: ${JSON.stringify(blocker)}`);
      assert(blocker.flag.clickable && blocker.nameplate.clickable, 'both buttons remain above the opaque foreground tower');
      await page.evaluate(() => { beginTransportRouteEditor(); transportUiState.pickingStops = true; });
      await flag(ids[0]).click();
      assert.deepEqual(await page.evaluate(() => getTransportRouteEditorStopIds()), [ids[0]], `${style}: select the hidden stop through its sign`);
      await nameplate(ids[0]).click();
      await page.locator('#text-prompt-dialog input').fill('美孚總站');
      await page.locator('#text-prompt-dialog .dialog-ok-btn').click();
      await page.evaluate(() => cancelTransportRouteEditor());
      await page.waitForFunction(id => !document.querySelector(`.bus-stop-flag[data-stop-id="${id}"]`)?.parentElement.classList.contains('is-selected'), ids[0]);
      await page.waitForFunction(() => !document.querySelector('#toast-container .toast'), null, { timeout: 10000 });
      await page.screenshot({ path: path.join(OUT, `highrise-${style}.png`) });
      console.log(`PASS: ${style} remains visible and clickable behind a high-rise`, blocker);
    }
    await page.screenshot({ path: path.join(OUT, 'desktop.png') });
    for (const style of ['kmb', 'citybus']) for (const zoom of [.5, 1.5]) for (let rotation = 0; rotation < 4; rotation++) {
      await page.evaluate(style => setBusStopSignStyle(style), style);
      await page.evaluate(({ zoom, rotation }) => {
        if (mapRotation !== rotation) rotateMap(activeScene, rotation - mapRotation);
        const camera = activeScene.cameras.main;
        camera.setZoom(zoom);
        const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
        const scroll = mapCameraScrollForAnchor(camera, zoom, 700, 500, point.x, point.y);
        camera.scrollX = scroll.x; camera.scrollY = scroll.y; onMapViewChanged(activeScene);
      }, { zoom, rotation });
      if (zoom < 1) {
        await page.locator('#bus-stop-signs').waitFor({ state: 'hidden' });
        continue;
      }
      await flag(ids[0]).waitFor({ state: 'visible' });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const pose = await page.evaluate(id => {
        const entry = activeScene.transportVisualState.busStopSigns.entries.get(id);
        const rect = entry.element.getBoundingClientRect();
        const line = entry.leader;
        const height = parseFloat(line.style.height), angle = parseFloat(line.style.transform.slice(7));
        const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
        const world = mapCameraWorldPoint(activeScene.cameras.main,
          rect.x + 56 - Math.sin(angle) * height, rect.y + rect.height + Math.cos(angle) * height);
        return { error: Math.hypot(world.x - point.x, world.y - point.y), width: rect.width };
      }, ids[0]);
      assert(pose.error < 1, `leader stays on its stop after rotation/zoom: ${JSON.stringify(pose)}`);
      assert.equal(pose.width, 112, 'sign text stays the same readable size');
    }
    await page.evaluate(() => setBusStopSignStyle('citybus'));
    await page.evaluate(() => handleMenuAction('toggle-bus-stop-signs'));
    await page.locator('#bus-stop-signs').waitFor({ state: 'hidden' });
    await page.evaluate(() => {
      currentTerrainMetadata = { profileType: 'hk-any', generatorVersion: 3, features: ['lands-department-dtm', 'hk-sample:1700,1400,1m'] };
      window.savedGeographicName = getDistrictNameForTile(10, 10).zh;
      window.signSave = buildSavePayload().save_data;
      city.showBusStopSigns = true;
      currentTerrainMetadata = null;
      applySaveData(activeScene, decodeSaveDataForLoad(window.signSave));
    });
    assert.equal(await page.evaluate(() => city.showBusStopSigns), false, 'visibility setting survives reload');
    assert.equal(await page.evaluate(() => getBusStopSignStyle()), 'citybus', 'selected design survives reload');
    assert.equal(await page.evaluate(id => getTransportStopById(id).name, ids[0]), '美孚總站', 'custom stop name survives reload');
    assert.equal(await page.evaluate(() => getCityGeographicReference().key), 'hk-sample:1700,1400,1m', 'sampled-terrain coordinates and orientation survive reload');
    assert(await page.evaluate(() => getDistrictNameForTile(10, 10).zh === window.savedGeographicName));
    await page.evaluate(() => {
      const legacy = JSON.parse(JSON.stringify(window.signSave));
      delete legacy.terrainMetadata;
      delete legacy.city.busStopSignStyle;
      applySaveData(activeScene, decodeSaveDataForLoad(legacy));
    });
    assert.equal(await page.evaluate(() => getCityGeographicReference()), null, 'an older fictional save clears the previous real reference');
    assert.equal(await page.evaluate(() => getBusStopSignStyle()), 'kmb', 'older saves retain the red KMB design');
    await page.evaluate(() => { setTransportModeActive(true); setBusStopSignsVisible(true); });
    await nameplate(ids[0]).waitFor({ state: 'visible' });
    await nameplate(ids[0]).click();
    await page.locator('#text-prompt-dialog input').fill('');
    await page.locator('#text-prompt-dialog .dialog-ok-btn').click();
    await page.waitForFunction(id => getTransportStopById(id).name === '', ids[0]);
    await page.evaluate(() => setTransportModeActive(false));
    await page.locator('#bus-stop-signs').waitFor({ state: 'hidden' });
    await page.evaluate(() => { setUiProfilePreference('touch'); setTransportModeActive(true); });
    await page.setViewportSize({ width: 852, height: 393 });
    await page.evaluate(() => mobileOpenPage('more'));
    await page.selectOption('[data-mobile-bus-stop-sign-style]', 'citybus');
    assert.equal(await page.evaluate(() => getBusStopSignStyle()), 'citybus', 'phone settings select the yellow rectangular design');
    await page.evaluate(() => mobileClosePanel());
    await page.evaluate(() => {
      const camera = activeScene.cameras.main, point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, camera.zoom, 500, 240, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y; onMapViewChanged(activeScene);
    });
    await nameplate(ids[0]).waitFor({ state: 'visible' });
    await nameplate(ids[0]).tap();
    await page.locator('#text-prompt-dialog input').fill('手機站名');
    await page.locator('#text-prompt-dialog .dialog-ok-btn').click();
    await page.waitForFunction(id => getTransportStopById(id).name === '手機站名', ids[0]);
    await page.waitForFunction(() => !document.querySelector('#toast-container .toast'), null, { timeout: 10000 });
    await page.waitForFunction(id => document.querySelector(`.bus-stop-nameplate[data-stop-id="${id}"] strong`)?.textContent === '手機站名', ids[0]);
    await page.screenshot({ path: path.join(OUT, 'touch.png') });
    // A real mobile browser context, including device scale, touch events and
    // notch/home-indicator insets, rather than only resizing the desktop page.
    const phoneSave = await page.evaluate(() => buildSavePayload().save_data);
    const phoneContext = await browser.newContext({ viewport: { width: 393, height: 852 },
      deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const phone = await phoneContext.newPage();
    phone.on('pageerror', error => errors.push(error.message));
    await phone.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', route => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await phone.goto(`${server.url}/?ui=touch`, { waitUntil: 'domcontentloaded' });
    await phone.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await phone.evaluate(async save => {
      setMapDimensions(save.mapWidth, save.mapHeight);
      const decoded = decodeSaveDataForLoad(save);
      await startNewGame('手機站牌測試', { terrain: { width: save.mapWidth, height: save.mapHeight,
        mapData: decoded.mapData, heightMap: decoded.heightMap } });
      await ensureSaveBuildingTextures(activeScene, decoded);
      applySaveData(activeScene, decoded);
      setLanguage('zhHant'); setGameSpeed(GAME_SPEEDS.PAUSED);
      setTransportModeActive(true); setBusStopSignsVisible(true);
      closeAllTransportPanels(); mobileClosePanel();
      if (mapRotation) rotateMap(activeScene, -mapRotation);
    }, phoneSave);
    const cdp = await phoneContext.newCDPSession(phone);
    const sizes = [
      { name: 'portrait', width: 393, height: 852, insets: { top: 59, left: 0, right: 0, bottom: 34 }, x: 120, y: 420 },
      { name: 'landscape', width: 852, height: 393, insets: { top: 0, left: 59, right: 59, bottom: 21 }, x: 370, y: 250 },
      { name: 'compact', width: 360, height: 740, insets: { top: 0, left: 0, right: 0, bottom: 0 }, x: 105, y: 380 },
    ];
    const phoneFlag = id => phone.locator(`.bus-stop-flag[data-stop-id="${id}"]`);
    const phoneName = id => phone.locator(`.bus-stop-nameplate[data-stop-id="${id}"]`);
    for (const size of sizes) for (const style of ['kmb', 'citybus']) {
      await phone.setViewportSize({ width: size.width, height: size.height });
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: size.insets });
      await phone.waitForFunction(() => activeScene.scale.width === innerWidth && activeScene.scale.height === innerHeight);
      await phone.evaluate(() => mobileOpenPage('more'));
      await phone.selectOption('[data-mobile-bus-stop-sign-style]', style);
      await phone.locator('[data-mobile-setting="toggle-bus-stop-signs"]').tap();
      await phone.locator('#bus-stop-signs').waitFor({ state: 'hidden' });
      await phone.locator('[data-mobile-setting="toggle-bus-stop-signs"]').tap();
      await phone.evaluate(({ x, y }) => {
        mobileClosePanel();
        const camera = activeScene.cameras.main;
        camera.setZoom(1);
        const point = getTileFaceGeometry(10, 10, activeScene.offsetX, activeScene.offsetY).center;
        const scroll = mapCameraScrollForAnchor(camera, camera.zoom, x, y, point.x, point.y);
        camera.scrollX = scroll.x; camera.scrollY = scroll.y; onMapViewChanged(activeScene);
      }, size);
      await phoneName(ids[0]).tap();
      await phone.locator('#text-prompt-dialog input').fill('美孚總站');
      await phone.locator('#text-prompt-dialog .dialog-ok-btn').tap();
      await phone.waitForFunction(id => document.querySelector(`.bus-stop-nameplate[data-stop-id="${id}"] strong`)?.textContent === '美孚總站', ids[0]);
      await phone.waitForFunction(() => !document.querySelector('#toast-container .toast'), null, { timeout: 10000 });
      await phone.screenshot({ path: path.join(OUT, `mobile-${size.name}-${style}.png`) });
      const inputBefore = await phone.evaluate(() => ({ roads: roadTileCount, cash: city.budget, count: getTransportExpansionState().routes.length }));
      await phone.evaluate(() => mobileShowNative('transport-routes'));
      await phone.locator('[data-transport-action="new-route"]').tap();
      await phone.locator('[data-transport-action="pick-stops"]').tap();
      await phone.locator('#mobile-route-picker').waitFor({ state: 'visible' });
      await phoneFlag(ids[0]).tap();
      assert.deepEqual(await phone.evaluate(() => getTransportRouteEditorStopIds()), [ids[0]], `${size.name}/${style}: touch selects a stop behind the tower`);
      await phone.waitForFunction(() => [...document.querySelectorAll('#bus-stop-signs button')].every(button => {
        const rect = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      }));
      const layout = await phone.evaluate(() => {
        const viewport = getBusStopSignViewport(activeScene.game.canvas.getBoundingClientRect());
        return [...document.querySelectorAll('#bus-stop-signs .bus-stop-sign')].map(element => {
          const rect = element.getBoundingClientRect();
          return { inside: rect.left >= viewport.left && rect.right <= viewport.right
            && rect.top >= viewport.top && rect.bottom <= viewport.bottom };
        });
      });
      assert(layout.every(label => label.inside), 'all phone signs stay clear of the header, notch and route-picker controls');
      await phone.screenshot({ path: path.join(OUT, `mobile-${size.name}-${style}-picking.png`) });
      await phoneFlag(ids[0]).tap();
      assert.deepEqual(await phone.evaluate(() => getTransportRouteEditorStopIds()), [], 'a second touch removes the selected stop');
      await phone.locator('#mobile-route-picker-done').tap();
      await phone.locator('[data-transport-action="cancel-editor"]').tap();
      await phone.evaluate(() => mobileClosePanel());
      assert.deepEqual(await phone.evaluate(() => ({ roads: roadTileCount, cash: city.budget, count: getTransportExpansionState().routes.length })), inputBefore, 'sign touches do not paint roads, spend money or commit routes');
      if (size.name === 'portrait' && style === 'kmb') {
        const before = await phone.evaluate(() => ({ x: activeScene.cameras.main.scrollX, zoom: activeScene.cameras.main.zoom }));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: 220, y: 600 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: 190, y: 620 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await phone.waitForFunction(x => activeScene.cameras.main.scrollX !== x, before.x);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: 200, y: 600 }, { id: 2, x: 260, y: 600 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: 180, y: 600 }, { id: 2, x: 280, y: 600 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await phone.waitForFunction(zoom => activeScene.cameras.main.zoom > zoom, before.zoom);
        assert.deepEqual(await phone.evaluate(() => ({ roads: roadTileCount, cash: city.budget, count: getTransportExpansionState().routes.length })), inputBefore, 'panning and pinching with signs visible do not build or spend');
        console.log('PASS: mobile one-finger pan and two-finger pinch with signs visible');
      }
      console.log(`PASS: mobile ${size.name}/${style}, rename, route picking and settings`);
    }
    const phoneFrames = await phone.evaluate(() => window.__frameErrors || []);
    assert.deepEqual(phoneFrames, [], 'no mobile frame errors');
    await phoneContext.close();
    await page.evaluate(id => { removeBusStopsAt(activeScene, 10, 10); }, ids[0]);
    await flag(ids[0]).waitFor({ state: 'detached' });
    const frames = await page.evaluate(() => window.__frameErrors || []);
    assert.deepEqual([...errors, ...frames], [], 'no browser/frame errors');
    console.log('PASS: both designs behind an opaque high-rise, route selection, rename, 16 camera poses, desktop/mobile settings, save compatibility, touch, removal');
    console.log(`Screenshots: ${OUT}`);
  } finally {
    await browser?.close(); await server?.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
