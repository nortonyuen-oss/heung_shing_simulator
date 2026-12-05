#!/usr/bin/env node
// 電車站, 地鐵站, 碼頭 and 輕鐵站 signs (station-signs.js, docs/station-signs.md) in a disposable city:
// each kind's sign and name, the tram stop's codes, the light rail's route numbers, the mosaic's colour,
// rename (and back to the place's name), picking for a line tool, English, the setting, save and load.
// Screenshots in test-results/station-signs/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/station-signs');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'station-signs-'));
  fs.mkdirSync(OUT, { recursive: true });
  let browser, server;
  const errors = [];
  try {
    const staged = path.join(ROOT, '.data/package-assets');
    server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite'),
      ...(fs.existsSync(path.join(staged, 'Models/model-assets.json')) ? { modelAssetRootDir: staged } : {}) });
    browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
    const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: 2 });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      const size = 48;
      await startNewGame('車站站牌測試', { terrain: { width: size, height: size, seed: 'station-sign-smoke',
        mapData: Array.from({ length: size }, (_, r) => Array(size).fill(r >= 41 ? WATER : GROUND)),
        heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 100000; city.population = 3000;
      setExpansionEnabled('transport', true, { notify: false });
      // the places: player district signs (as real localities would name them)
      city.districtSigns = [
        // (12 tiles across at least, as city-state.js keeps them)
        { id: 'd1', name: '太子', englishName: 'Prince Edward', row: 6, col: 6, radius: 12 },
        { id: 'd2', name: '尖沙咀', englishName: 'Tsim Sha Tsui', row: 6, col: 34, radius: 12 },
        { id: 'd3', name: '大興', englishName: 'Tai Hing', row: 26, col: 6, radius: 12 },
        { id: 'd4', name: '西營盤', englishName: 'Sai Ying Pun', row: 26, col: 34, radius: 12 },
        { id: 'd5', name: '中環', englishName: 'Central', row: 44, col: 8, radius: 12 },
        { id: 'd6', name: '灣仔', englishName: 'Wan Chai', row: 44, col: 36, radius: 12 },
      ];
      const tx = getTransportExpansionState();
      tx.metro = normalizeMetroState({
        stations: [
          { id: 'station-1', row: 6, col: 6, name: '地鐵站 1' },
          { id: 'station-2', row: 6, col: 34, name: '地鐵站 2' },
          { id: 'station-3', row: 20, col: 20, name: '地鐵站 3' },
        ],
        lines: [
          { id: 'line-1', name: '荃灣綫', color: '#e2231a', stationIds: ['station-1', 'station-2'] },
          { id: 'line-2', name: '觀塘綫', color: '#00a040', stationIds: ['station-2', 'station-3'] },
        ],
        nextId: 4,
      });
      tx.tram = normalizeTramState({ stops: [
        { id: 'tstop-1', row: 26, col: 30, axis: 'ew', name: '電車站 1' },
        { id: 'tstop-2', row: 26, col: 38, axis: 'ew', name: '電車站 2' },
      ], nextId: 3 });
      tx.lightRail = normalizeLightRailState({
        stations: [
          { id: 'lst-1', row: 18, col: 6, axis: 'ns', name: '輕鐵站 1' },
          { id: 'lst-2', row: 34, col: 6, axis: 'ns', name: '輕鐵站 2' },
          { id: 'lst-3', row: 30, col: 20, axis: 'ns', name: '輕鐵站 3' },
        ],
        lines: [
          { id: 'lline-1', name: '505綫', color: '#e8711a', stationIds: ['lst-1', 'lst-2'] },
          { id: 'lline-2', name: '610綫', color: '#c0392b', stationIds: ['lst-1', 'lst-3'] },
          { id: 'lline-3', name: '610綫', color: '#2471a3', stationIds: ['lst-2', 'lst-3'] },
        ],
        nextId: 9, approved: true,
      });
      tx.ferry = normalizeFerryState({
        piers: [
          { id: 'pier-1', row: 40, col: 8, land: 'n', name: '渡輪碼頭 1' },
          { id: 'pier-2', row: 40, col: 36, land: 'n', name: '渡輪碼頭 2' },
        ],
        routes: [{ id: 'froute-1', name: '中環－灣仔', pierIds: ['pier-1', 'pier-2'] }],
        nextId: 3,
      });
      syncTransitStationNames(true);
      setTransportModeActive(true); closeAllTransportPanels();
      activeScene.cameras.main.setZoom(1);
    });
    const centre = (row, col, zoom = 1) => page.evaluate(([r, c, z]) => {
      const camera = activeScene.cameras.main;
      camera.setZoom(z);
      const point = getTileFaceGeometry(r, c, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, z, 750, 560, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    }, [row, col, zoom]);
    const sign = (kind, id) => page.locator(`#station-signs .station-sign-board[data-kind="${kind}"][data-station-id="${id}"]`);
    const shot = async (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

    // names after their places, the old numbered ones replaced
    const named = await page.evaluate(() => ({
      metro: getMetroState().stations.map((s) => s.name),
      tram: getTramState().stops.map((s) => s.name),
      lightRail: getLightRailState().stations.map((s) => s.name),
      ferry: getFerryState().piers.map((s) => s.name),
      routes: getLightRailState().lines.map((l) => [l.routeNumber, l.name]),
    }));
    assert.deepEqual(named.metro.slice(0, 2), ['太子', '尖沙咀']);
    assert.doesNotMatch(named.metro[2], /地鐵站/, 'a station between the signs takes its district');
    assert.deepEqual(named.tram, ['西營盤（西）', '西營盤（東）']);
    assert.deepEqual(named.lightRail.slice(0, 2), ['大興（北）', '大興（南）']);
    assert.deepEqual(named.ferry, ['中環碼頭', '灣仔碼頭']);
    assert.deepEqual(named.routes.map(([n]) => n), ['505', '610', '506'], 'an old save\'s twin 610 is renumbered by its own length (short: 5xx)');
    console.log('PASS: stations named after their places', JSON.stringify(named));

    const metroLook = [];
    for (const [id, row, col] of [['station-1', 6, 6], ['station-2', 6, 34], ['station-3', 20, 20]]) {
      await centre(row, col, 1);
      await sign('metro', id).waitFor({ state: 'visible' });
      metroLook.push(await page.evaluate((stationId) => {
        const wall = document.querySelector(`#station-signs .station-sign-board[data-station-id="${stationId}"] .metro-sign-wall`);
        return {
          name: wall.querySelector('strong').textContent, english: wall.querySelector('small')?.textContent || '',
          background: getComputedStyle(wall).backgroundColor, color: getComputedStyle(wall).color,
          mosaic: getComputedStyle(wall).backgroundImage.startsWith('url("data:image/png'),
          lines: wall.parentElement.querySelectorAll('.metro-sign-lines i').length,
        };
      }, id));
      await shot(`metro-${id}`);
    }
    const princeEdward = metroLook.find((m) => m.name === '太子');
    assert.equal(princeEdward.background, 'rgb(130, 104, 159)', '太子 wears its light purple');
    assert.equal(princeEdward.color, 'rgb(255, 255, 255)', 'white lettering on 太子');
    assert.equal(princeEdward.english, 'Prince Edward');
    assert.equal(princeEdward.mosaic, true);
    assert.equal(metroLook.find((m) => m.name === '尖沙咀').color, 'rgb(17, 17, 17)', 'black lettering on 尖沙咀 yellow');
    assert.equal(metroLook.find((m) => m.name === '尖沙咀').lines, 2, 'the interchange shows both lines');
    console.log('PASS: metro mosaic', JSON.stringify(metroLook));

    await centre(26, 12, 1);
    await sign('lightRail', 'lst-2').waitFor({ state: 'visible' });
    const lrt = await page.evaluate(() => [...document.querySelectorAll('#station-signs .station-sign-board[data-kind="lightRail"]')].map((b) => ({
      name: b.querySelector('strong').textContent, routes: [...b.querySelectorAll('.lrt-sign-routes b')].map((x) => x.textContent),
    })));
    assert.deepEqual(lrt.find((s) => s.name === '大興（北）').routes, ['505', '610']);
    await shot('light-rail');

    await centre(26, 34, 1);
    await sign('tram', 'tstop-1').waitFor({ state: 'visible' });
    const tram = await page.evaluate(() => [...document.querySelectorAll('#station-signs .station-sign-board[data-kind="tram"]')].map((b) => ({
      name: b.querySelector('strong').textContent, codes: [...b.querySelectorAll('.tram-sign-dir b')].map((x) => x.textContent),
    })));
    assert.deepEqual(tram.find((s) => s.name === '西營盤（西）').codes, ['01E', '04W']);
    assert.deepEqual(tram.find((s) => s.name === '西營盤（東）').codes, ['03E', '02W']);
    await shot('tram');

    await centre(40, 12, 1);
    await sign('ferry', 'pier-1').waitFor({ state: 'visible' });
    const sailings = await page.evaluate(() => [...document.querySelectorAll('#station-signs .station-sign-board[data-kind="ferry"]')].map((b) => ({
      name: b.querySelector('strong').textContent, sailings: [...b.querySelectorAll('.pier-sign-sailings span')].map((x) => x.textContent),
    })));
    assert.deepEqual(sailings.find((s) => s.name === '中環碼頭').sailings, ['往 灣仔碼頭']);
    await shot('ferry');
    console.log('PASS: tram codes, light rail routes, pier sailings', JSON.stringify({ tram, lrt, sailings }));

    // the leader ends on its station's tile
    const leaderError = await page.evaluate(() => {
      const entry = activeScene.transportVisualState.stationSigns.entries.get('ferry:pier-1');
      const rect = entry.element.getBoundingClientRect();
      const height = parseFloat(entry.leader.style.height), angle = parseFloat(entry.leader.style.transform.slice(7));
      const anchor = getTransitStationAnchor('ferry', getFerryState().piers[0]);
      const point = getTileFaceGeometry(anchor.row, anchor.col, activeScene.offsetX, activeScene.offsetY).center;
      const world = mapCameraWorldPoint(activeScene.cameras.main, rect.x + rect.width / 2 - Math.sin(angle) * height, rect.y + rect.height + Math.cos(angle) * height);
      return Math.hypot(world.x - point.x, world.y - point.y);
    });
    assert(leaderError < 2, `leader ends on the pier: ${leaderError}`);

    // rename: a name of the player's (旺角 wears red), then empty - the place's again
    await centre(6, 34, 1);
    await sign('metro', 'station-2').click();
    await page.locator('#text-prompt-dialog input').fill('旺角');
    await page.locator('#text-prompt-dialog .dialog-ok-btn').click();
    await page.waitForFunction(() => document.querySelector('#station-signs [data-station-id="station-2"] strong')?.textContent === '旺角');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#station-signs [data-station-id="station-2"] .metro-sign-wall')).backgroundColor), 'rgb(184, 40, 42)');
    assert.equal(await page.evaluate(() => getMetroState().stations[1].autoName), false);
    await shot('renamed');
    await sign('metro', 'station-2').click();
    await page.locator('#text-prompt-dialog input').fill('');
    await page.locator('#text-prompt-dialog .dialog-ok-btn').click();
    await page.waitForFunction(() => document.querySelector('#station-signs [data-station-id="station-2"] strong')?.textContent === '尖沙咀');
    console.log('PASS: rename and back to the place\'s name');

    // the line tool out: a click picks the station, as a click on its tile
    await centre(20, 20, 1);
    const picked = await page.evaluate(() => {
      window.__picked = [];
      const original = handleMetroLineClick;
      window.handleMetroLineClick = (scene, row, col) => { window.__picked.push([row, col]); return true; };
      selectedTool = 'metro-line';
      return typeof original;
    });
    assert.equal(picked, 'function');
    await page.waitForFunction(() => document.querySelector('#station-signs .station-sign[data-kind="metro"]')?.classList.contains('is-picking'));
    await sign('metro', 'station-3').click();
    assert.deepEqual(await page.evaluate(() => window.__picked), [[20, 20]]);
    assert.equal(await page.locator('#text-prompt-dialog').isVisible(), false, 'no rename while picking');
    await page.evaluate(() => { selectedTool = 'road'; });
    console.log('PASS: picking with the line tool');

    // English: still Chinese over English on the signs; the panels' names in English
    await page.evaluate(() => setLanguage('en'));
    await page.waitForFunction(() => getMetroState().stations[0].name === 'Prince Edward', null, { timeout: 5000 }).catch(async (error) => {
      console.log('DEBUG', JSON.stringify(await page.evaluate(() => ({ language: getCurrentLanguage(), names: getMetroState().stations.map((s) => [s.name, s.autoName]),
        synced: syncTransitStationNames(true), after: getMetroState().stations.map((s) => s.name), errors: window.__frameErrors || [] }))));
      throw error;
    });
    await centre(40, 12, 1);
    await page.waitForFunction(() => document.querySelector('#station-signs [data-station-id="pier-1"] .pier-sign-english')?.textContent === 'Central Pier');
    await shot('ferry-english');
    await page.evaluate(() => setLanguage('zhHant'));
    console.log('PASS: English');

    // shown as the bus stop signs are: zoom 1x or nearer, in Transport Mode only
    await page.evaluate(() => { activeScene.cameras.main.setZoom(0.95); onMapViewChanged(activeScene); });
    await page.locator('#station-signs').waitFor({ state: 'detached' });
    await page.evaluate(() => { activeScene.cameras.main.setZoom(1); onMapViewChanged(activeScene); });
    await sign('ferry', 'pier-1').waitFor({ state: 'visible' });
    await page.evaluate(() => setTransportModeActive(false));
    await page.locator('#station-signs').waitFor({ state: 'detached' });
    await page.evaluate(() => { setTransportModeActive(true); closeAllTransportPanels(); });
    await sign('ferry', 'pier-1').waitFor({ state: 'visible' });
    console.log('PASS: below 1x and outside Transport Mode, no station signs (as the bus stops)');

    // the setting hides them; save and load keep names, numbers and the setting
    await page.evaluate(() => handleMenuAction('toggle-bus-stop-signs'));
    await page.locator('#station-signs').waitFor({ state: 'detached' });
    await page.evaluate(() => handleMenuAction('toggle-bus-stop-signs'));
    await sign('ferry', 'pier-1').waitFor({ state: 'visible' });
    const reloaded = await page.evaluate(() => {
      getTramState().stops[0].name = '屈地街'; getTramState().stops[0].autoName = false;
      const save = buildSavePayload().save_data;
      applySaveData(activeScene, decodeSaveDataForLoad(save));
      return {
        tram: getTramState().stops.map((s) => [s.name, s.autoName === true]),
        routes: getLightRailState().lines.map((l) => l.routeNumber),
        metro: getMetroState().stations.map((s) => s.name),
      };
    });
    assert.deepEqual(reloaded.tram, [['屈地街', false], ['西營盤', true]], 'a lone auto stop loses its （東）');
    assert.deepEqual(reloaded.routes, ['505', '610', '506']);
    assert.deepEqual(reloaded.metro.slice(0, 2), ['太子', '尖沙咀']);
    console.log('PASS: setting, save and load', JSON.stringify(reloaded));

    // a phone: the same city, the signs clear of the phone's bars, a tap renames
    const phoneSave = await page.evaluate(() => buildSavePayload().save_data);
    const phoneContext = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const phone = await phoneContext.newPage();
    phone.on('pageerror', (error) => errors.push(error.message));
    await phone.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await phone.goto(`${server.url}/?ui=touch`, { waitUntil: 'domcontentloaded' });
    await phone.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await phone.evaluate(async (save) => {
      setMapDimensions(save.mapWidth, save.mapHeight);
      const decoded = decodeSaveDataForLoad(save);
      await startNewGame('手機車站站牌', { terrain: { width: save.mapWidth, height: save.mapHeight, mapData: decoded.mapData, heightMap: decoded.heightMap } });
      applySaveData(activeScene, decoded);
      setLanguage('zhHant'); setGameSpeed(GAME_SPEEDS.PAUSED);
      setTransportModeActive(true); setBusStopSignsVisible(true);
      closeAllTransportPanels(); mobileClosePanel();
    }, phoneSave);
    // (after the phone's own start-up moves of the camera)
    await phone.waitForTimeout(1500);
    await phone.evaluate(() => {
      const camera = activeScene.cameras.main;
      camera.setZoom(1);
      const point = getTileFaceGeometry(26, 38, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, 1, 196, 520, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    });
    const phoneSign = phone.locator('#station-signs .station-sign-board[data-kind="tram"][data-station-id="tstop-2"]');
    await phoneSign.waitFor({ state: 'visible', timeout: 8000 }).catch(async (error) => {
      console.log('DEBUG phone', JSON.stringify(await phone.evaluate(() => ({
        mode: isTransportModeActive, zoom: activeScene.cameras.main.zoom, body: document.body.className,
        root: !!document.getElementById('station-signs'), entries: [...(activeScene.transportVisualState?.stationSigns?.entries?.keys() || [])],
        sites: (activeScene.transportVisualState?.stationSigns?.sites || []).map((s) => s.key), tram: getTramState().stops.map((s) => s.name),
        canvas: activeScene.game.canvas.getBoundingClientRect().toJSON(), errors: window.__frameErrors || [],
      }))));
      throw error;
    });
    const clear = await phone.evaluate(() => {
      const sign = document.querySelector('#station-signs .station-sign-board[data-station-id="tstop-2"]').getBoundingClientRect();
      const top = document.querySelector('#mobile-ui .m-top')?.getBoundingClientRect();
      const nav = document.querySelector('#mobile-ui .m-nav')?.getBoundingClientRect();
      return { below: !top || sign.top >= top.bottom, above: !nav || sign.bottom <= nav.top };
    });
    assert.deepEqual(clear, { below: true, above: true }, 'the sign keeps clear of the phone\'s bars');
    await phoneSign.tap();
    await phone.locator('#text-prompt-dialog input').fill('筲箕灣');
    await phone.locator('#text-prompt-dialog .dialog-ok-btn').tap();
    await phone.waitForFunction(() => document.querySelector('#station-signs [data-station-id="tstop-2"] strong')?.textContent === '筲箕灣');
    await phone.screenshot({ path: path.join(OUT, 'phone.png') });
    assert.deepEqual(await phone.evaluate(() => window.__frameErrors || []), [], 'no phone frame errors');
    await phoneContext.close();
    console.log('PASS: phone');

    const frames = await page.evaluate(() => window.__frameErrors || []);
    assert.deepEqual([...errors, ...frames], [], 'no browser/frame errors');
    console.log(`PASS: station signs. Screenshots: ${OUT}`);
  } finally {
    await browser?.close(); await server?.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
