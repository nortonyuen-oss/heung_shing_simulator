#!/usr/bin/env node
// 出區口 (docs/region-transit-design.md §15; Norton 2026-12-12: 高架、地鐵、平面都要咁做跨區) in a disposable
// city: ground, elevated and tunnel track laid to the north edge each get a small icon there; a finished
// line on the ground track runs off the map by one click on its icon, a line being drawn on the viaduct
// by a click at the edge, and one from a 地底站 by its icon; the icons then wear the lines' colours; a
// train running off fades at the edge. Screenshots in test-results/metro-exits/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/metro-exits');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'metro-exits-'));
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
    const laid = await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      const size = 64;
      await startNewGame('出區口測試', { terrain: { width: size, height: size, seed: 'metro-exit-smoke',
        mapData: Array.from({ length: size }, () => Array(size).fill(GROUND)),
        heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 100000; city.population = 40000;
      // midday, the trains running
      city.environmentMinutes = 6 * 60;
      // the north edge leads to 中環 and 灣仔 (as 南區's does)
      city.regionDestinations = { n: [{ id: 'central-western', km: 1.7 }, { id: 'wan-chai', km: 2.8 }], e: [], s: [], w: [] };
      setExpansionEnabled('transport', true, { notify: false });
      const tx = getTransportExpansionState();
      tx.company.cash = 5000000;
      tx.metro = normalizeMetroState({ unlocked: true });
      const scene = activeScene;
      return {
        ground: commitMetroTrackDrag(scene, { row: 44, col: 12 }, { row: 0, col: 12 }, 'ground'),
        deck: commitMetroTrackDrag(scene, { row: 44, col: 30 }, { row: 0, col: 30 }, 'deck'),
        under: commitMetroTrackDrag(scene, { row: 44, col: 48 }, { row: 0, col: 48 }, 'under'),
        elev: [getMetroState().trackElev['0:12'] || 'g', getMetroState().trackElev['0:30'], getMetroState().trackElev['0:48']],
      };
    });
    assert.deepEqual([laid.ground, laid.deck, laid.under], [true, true, true], 'the three tracks laid');
    assert.deepEqual(laid.elev, ['g', 'd', 'u'], 'on the ground, on a viaduct, in a tunnel at the edge');
    const stations = await page.evaluate(() => {
      const scene = activeScene;
      const results = [[34, 12], [20, 12], [20, 30], [20, 48]].map(([r, c]) => [r, c, whyNotMetroSurfaceStation(r, c) || placeMetroSurfaceStation(scene, r, c)]);
      return { results, count: getMetroState().stations.length };
    });
    assert.equal(stations.count, 4, `four stations: ${JSON.stringify(stations.results)}`);

    // a finished line on the ground track
    await page.evaluate(() => {
      selectedTool = 'metro-line';
      metroLineDraft = { forceNew: true };
      handleMetroLineClick(activeScene, 34, 12);
      handleMetroLineClick(activeScene, 20, 12);
      handleMetroLineClick(activeScene, 20, 12);
      selectedTool = null;
      setTransportModeActive(true); closeAllTransportPanels();
    });
    const centre = (row, col, zoom = 1) => page.evaluate(([r, c, z]) => {
      const camera = activeScene.cameras.main;
      camera.setZoom(z);
      const point = getTileFaceGeometry(r, c, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, z, 750, 470, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    }, [row, col, zoom]);
    const shot = async (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
    const icon = (key) => page.locator(`#metro-exit-signs button[data-exit="metro:${key}"]`);
    const states = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#metro-exit-signs .metro-exit-sign')]
      .map((el) => [el.querySelector('button').dataset.exit.replace(/^metro:/, ''), [el.dataset.state, el.querySelector('span').textContent, getComputedStyle(el.querySelector('button')).backgroundColor]])));

    await centre(4, 30, 0.5);
    await page.waitForFunction(() => document.querySelectorAll('#metro-exit-signs .metro-exit-sign').length === 3, null, { timeout: 20000 })
      .catch(async (error) => {
        console.error('icons:', JSON.stringify(await page.evaluate(() => ({ transportMode: isTransportModeActive, zoom: activeScene.cameras.main.zoom,
          exits: getMetroTrackExits(), shown: document.querySelectorAll('#metro-exit-signs .metro-exit-sign').length,
          root: Boolean(document.getElementById('metro-exit-signs')), signs: typeof areBusStopSignsVisible === 'function' ? areBusStopSignsVisible() : null }))));
        throw error;
      });
    const before = await states();
    assert.equal(before['0:12:n'][0], 'line', 'the ground line can run off here');
    assert.equal(before['0:30:n'][0], 'none', 'no line on the viaduct yet');
    assert.equal(before['0:48:n'][0], 'none', 'no line in the tunnel yet');
    assert.equal(before['0:12:n'][1], '往中環');
    assert.match(await icon('0:12:n').getAttribute('title'), /荃灣綫.*開出區外.*往中環/);
    await shot('1-icons');
    console.log('PASS: an icon on each track off the map edge', JSON.stringify(before));

    // one click: the finished ground line runs on off the map
    await icon('0:12:n').click();
    const ground = await page.evaluate(() => {
      const line = getMetroState().lines[0];
      return { offMap: line.offMap && [line.offMap.side, line.offMap.row, line.offMap.col, line.offMap.destination], color: line.color,
        geom: Boolean(getSurfaceLineGeometry(line)), schedule: Boolean(getMetroLineSchedule(line)) };
    });
    assert.deepEqual(ground.offMap, ['n', 0, 12, 'central-western']);
    assert.ok(ground.geom && ground.schedule, 'it runs along the track and on out there');

    // the viaduct: a line being drawn, ended by a click at the edge
    await page.evaluate(() => {
      selectedTool = 'metro-line';
      metroLineDraft = { forceNew: true };
      handleMetroLineClick(activeScene, 20, 30);
      handleMetroLineClick(activeScene, 1, 31);
    });
    // the tunnel: a 地底站 picked, then its icon
    await page.evaluate(() => { metroLineDraft = { forceNew: true }; handleMetroLineClick(activeScene, 20, 48); });
    await page.waitForFunction(() => document.querySelector('#metro-exit-signs button[data-exit="metro:0:48:n"]')?.closest('.metro-exit-sign').dataset.state === 'draft');
    await icon('0:48:n').click();
    await page.evaluate(() => { selectedTool = null; });
    const lines = await page.evaluate(() => getMetroState().lines.map((l) => ({ id: l.id, color: l.color, surface: l.surface, offMap: l.offMap && `${l.offMap.row}:${l.offMap.col}:${l.offMap.side}` })));
    assert.equal(lines.length, 3);
    assert.ok(lines.every((l) => l.surface && l.offMap), `every line off the map: ${JSON.stringify(lines)}`);
    await page.waitForFunction(() => [...document.querySelectorAll('#metro-exit-signs .metro-exit-sign')].every((el) => el.dataset.state === 'open'));
    const after = await states();
    const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
    lines.forEach((line) => assert.equal(after[line.offMap][2], rgb(line.color), `${line.offMap} wears its line's colour`));
    await page.waitForTimeout(400);
    await shot('2-lines-off-the-map');
    console.log('PASS: ground, elevated and tunnel lines off the map', JSON.stringify(lines));

    // a train on the ground line leaving the map: half its first car past the fade's start
    const fade = await page.evaluate(() => {
      const state = getMetroState();
      const line = state.lines[0];
      const schedule = getMetroLineSchedule(line);
      const geom = getSurfaceLineGeometry(line);
      const leg = schedule.legs.find((l) => l.toIndex === schedule.legs.length / 2);
      const from = geom.stationAt[leg.fromIndex], to = geom.stationAt[leg.toIndex];
      // where the centre line crosses row 0.8 going north
      const edgeAt = from + (getMetroLineStations(line).at(-1).row + 0.5 - 0.8);
      const k = (edgeAt - from) / (to - from);
      const into = schedule.dwell + k * leg.length / schedule.speed;
      const sky = getTyphoonShelterFleetClock();
      const train = getMetroLineTrains(line, state)[0];
      train.phase = ((((leg.start + into - sky) / schedule.cycle) % 1) + 1) % 1;
      return { phase: train.phase, id: train.id };
    });
    await centre(2, 12, 2);
    await page.waitForFunction((id) => activeScene.metroTrainSprites?.get(id)?.some((s) => s.visible), fade.id, { timeout: 20000 });
    await page.waitForTimeout(300);
    const alphas = await page.evaluate((id) => activeScene.metroTrainSprites.get(id).map((s) => (s.visible ? Number(s.alpha.toFixed(2)) : 0)), fade.id);
    assert.ok(alphas.some((a) => a < 1), `a car fading at the edge: ${alphas}`);
    assert.ok(alphas.some((a) => a > 0), `a car still in sight: ${alphas}`);
    await shot('3-train-leaving');
    console.log('PASS: a train fading out at the edge', JSON.stringify(alphas));

    // a phone: a finished ground line, its icon bigger for a finger, clear of the phone's bars, a tap
    const phoneContext = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const phone = await phoneContext.newPage();
    phone.on('pageerror', (error) => errors.push(error.message));
    await phone.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await phone.goto(`${server.url}/?ui=touch`, { waitUntil: 'domcontentloaded' });
    await phone.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    const phoneSetup = await phone.evaluate(async () => {
      setLanguage('zhHant');
      const size = 64;
      await startNewGame('手機出區口', { terrain: { width: size, height: size, seed: 'metro-exit-phone',
        mapData: Array.from({ length: size }, () => Array(size).fill(GROUND)),
        heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 100000; city.population = 40000; city.environmentMinutes = 6 * 60;
      city.regionDestinations = { n: [{ id: 'central-western', km: 1.7 }, { id: 'wan-chai', km: 2.8 }], e: [], s: [], w: [] };
      setExpansionEnabled('transport', true, { notify: false });
      const tx = getTransportExpansionState();
      tx.company.cash = 5000000;
      tx.metro = normalizeMetroState({ unlocked: true });
      commitMetroTrackDrag(activeScene, { row: 44, col: 12 }, { row: 0, col: 12 }, 'ground');
      commitMetroTrackDrag(activeScene, { row: 44, col: 24 }, { row: 0, col: 24 }, 'deck');
      placeMetroSurfaceStation(activeScene, 34, 12);
      placeMetroSurfaceStation(activeScene, 20, 12);
      selectedTool = 'metro-line';
      metroLineDraft = { forceNew: true };
      handleMetroLineClick(activeScene, 34, 12);
      handleMetroLineClick(activeScene, 20, 12);
      handleMetroLineClick(activeScene, 20, 12);
      selectedTool = null;
      setTransportModeActive(true); setBusStopSignsVisible(true);
      closeAllTransportPanels(); mobileClosePanel();
      return { touch: isTouchUiProfile(), lines: getMetroState().lines.length, exits: getMetroTrackExits().length };
    });
    assert.deepEqual(phoneSetup, { touch: true, lines: 1, exits: 2 });
    // (after the phone's own start-up moves of the camera)
    await phone.waitForTimeout(1500);
    await phone.evaluate(() => {
      const camera = activeScene.cameras.main;
      camera.setZoom(1);
      const point = getTileFaceGeometry(3, 12, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, 1, 196, 430, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    });
    const phoneIcon = phone.locator('#metro-exit-signs button[data-exit="metro:0:12:n"]');
    await phoneIcon.waitFor({ state: 'visible', timeout: 10000 }).catch(async (error) => {
      console.error('phone icons:', JSON.stringify(await phone.evaluate(() => {
        const rect = activeScene.game.canvas.getBoundingClientRect();
        const exits = getMetroTrackExits();
        return { mode: isTransportModeActive, zoom: activeScene.cameras.main.zoom, body: document.body.className,
          root: document.getElementById('metro-exit-signs')?.outerHTML?.slice(0, 400), canvas: rect.toJSON(),
          points: exits.map((exit) => getBusStopSignScreenPoint(activeScene, exit, rect)), errors: window.__frameErrors || [] };
      })));
      await phone.screenshot({ path: path.join(OUT, 'phone-debug.png') });
      throw error;
    });
    await phone.waitForTimeout(300);
    const phoneLook = await phone.evaluate(() => {
      const button = document.querySelector('#metro-exit-signs button[data-exit="metro:0:12:n"]');
      const box = button.getBoundingClientRect();
      const top = document.querySelector('#mobile-ui .m-top')?.getBoundingClientRect();
      const nav = document.querySelector('#mobile-ui .m-nav')?.getBoundingClientRect();
      return { height: Math.round(box.height), state: button.closest('.metro-exit-sign').dataset.state,
        below: !top || box.top >= top.bottom, above: !nav || box.bottom <= nav.top };
    });
    assert.deepEqual(phoneLook, { height: 32, state: 'line', below: true, above: true }, 'a finger-sized icon, clear of the bars');
    // (the setting up's toasts gone first)
    await phone.waitForFunction(() => !document.querySelector('#toast-container .toast'), null, { timeout: 15000 }).catch(() => {});
    await phone.screenshot({ path: path.join(OUT, '4-phone-icons.png') });
    await phoneIcon.tap();
    await phone.waitForFunction(() => document.querySelector('#metro-exit-signs button[data-exit="metro:0:12:n"]')?.closest('.metro-exit-sign').dataset.state === 'open');
    assert.equal(await phone.evaluate(() => getMetroState().lines[0].offMap?.destination), 'central-western', 'a tap runs the line off the map');
    await phone.waitForTimeout(400);
    await phone.screenshot({ path: path.join(OUT, '5-phone-after-tap.png') });
    assert.deepEqual(await phone.evaluate(() => window.__frameErrors || []), [], 'no phone frame errors');
    await phoneContext.close();
    console.log('PASS: phone', JSON.stringify(phoneLook));

    assert.deepEqual(errors, [], 'no page errors');
    console.log('Metro exits smoke passed.');
  } catch (error) {
    console.error(error);
    if (errors.length) console.error('page errors:', errors);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    await server?.close?.();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})();
