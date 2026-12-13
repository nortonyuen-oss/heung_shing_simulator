#!/usr/bin/env node
// 電車、輕鐵出區 (street-rail-off-map.js; Norton 2026-12-13: 輕鐵電車都可以出區 - a Threads player's 輕鐵
// track to the map's edge could not carry its line on) in a disposable city: tram track up a road and
// light rail track over open ground, both to the north edge, each get their own icon there; a click
// carries each finished line on off the map; the icons then wear the lines' colours; a tram and a light
// rail car at the edge are faded, out past it hidden; the lines' cards list the far end and pick its
// district. Screenshots in test-results/street-rail-exits/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/street-rail-exits');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'street-rail-exits-'));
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
    const built = await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      const size = 64;
      await startNewGame('電車輕鐵出區測試', { terrain: { width: size, height: size, seed: 'street-rail-exit-smoke',
        mapData: Array.from({ length: size }, () => Array(size).fill(GROUND)),
        heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 1000000; city.population = 40000;
      // midday, the trams and the light rail running
      city.environmentMinutes = 6 * 60;
      // the north edge leads to 上水 way (the metro smoke's districts: 中環, 灣仔)
      city.regionDestinations = { n: [{ id: 'central-western', km: 1.7 }, { id: 'wan-chai', km: 2.8 }], e: [], s: [], w: [] };
      setExpansionEnabled('transport', true, { notify: false });
      const tx = getTransportExpansionState();
      tx.company.cash = 5000000;
      const scene = activeScene;
      // a road up to the north edge, tram track along it
      buildRoadPath(scene, Array.from({ length: 41 }, (_, i) => ({ row: i, col: 20 })));
      const tramLaid = commitTramTrackDrag(scene, { row: 40, col: 20 }, { row: 0, col: 20 });
      placeTramStop(scene, 30, 20);
      placeTramStop(scene, 16, 20);
      // the light rail funded, its track over open ground to the edge
      grantLightRailFunding(500000);
      const lrtLaid = commitLightRailTrackDrag(scene, { row: 44, col: 40 }, { row: 0, col: 40 }, 'ground');
      placeLightRailStation(scene, 34, 40);
      placeLightRailStation(scene, 20, 40);
      // a finished line on each
      selectedTool = 'tram-line';
      tramLineDraft = { forceNew: true };
      handleTramLineClick(scene, 30, 20); handleTramLineClick(scene, 16, 20); handleTramLineClick(scene, 16, 20);
      selectedTool = 'light-rail-line';
      lightRailLineDraft = { forceNew: true };
      handleLightRailLineClick(scene, 34, 40); handleLightRailLineClick(scene, 20, 40); handleLightRailLineClick(scene, 20, 40);
      selectedTool = null;
      setTransportModeActive(true); closeAllTransportPanels();
      return {
        road: mapData[0][20] === ROAD, tramLaid, lrtLaid,
        tram: { stops: getTramState().stops.length, lines: getTramState().lines.length, trams: getTramState().trams.length },
        lrt: { stations: getLightRailState().stations.length, lines: getLightRailState().lines.length, cars: getLightRailState().cars.length },
        exits: { tram: getStreetRailExits('tram').length, lightRail: getStreetRailExits('lightRail').length },
      };
    });
    assert.deepEqual(built, { road: true, tramLaid: true, lrtLaid: true, tram: { stops: 2, lines: 1, trams: 1 },
      lrt: { stations: 2, lines: 1, cars: 1 }, exits: { tram: 1, lightRail: 1 } }, 'a tram line and a light rail line, each to an exit');

    const centre = (row, col, zoom = 1) => page.evaluate(([r, c, z]) => {
      const camera = activeScene.cameras.main;
      camera.setZoom(z);
      const point = getTileFaceGeometry(r, c, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, z, 750, 470, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    }, [row, col, zoom]);
    const shot = async (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
    const icon = (key) => page.locator(`#metro-exit-signs button[data-exit="${key}"]`);
    const states = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#metro-exit-signs .metro-exit-sign')]
      .map((el) => [el.querySelector('button').dataset.exit, [el.dataset.mode, el.dataset.state, el.querySelector('span').textContent,
        getComputedStyle(el.querySelector('button')).backgroundColor, el.querySelector('button').title, getComputedStyle(el.querySelector('button')).color]])));

    await centre(6, 30, 0.6);
    await page.waitForFunction(() => document.querySelectorAll('#metro-exit-signs .metro-exit-sign').length === 2, null, { timeout: 20000 })
      .catch(async (error) => {
        console.error('icons:', JSON.stringify(await page.evaluate(() => ({ mode: isTransportModeActive, zoom: activeScene.cameras.main.zoom,
          tram: getStreetRailExits('tram'), lrt: getStreetRailExits('lightRail'), sites: listMetroExitSignSites() }))));
        throw error;
      });
    const before = await states();
    assert.deepEqual(Object.keys(before).sort(), ['lightRail:0:40:n', 'tram:0:20:n']);
    assert.equal(before['tram:0:20:n'][0], 'tram');
    assert.equal(before['tram:0:20:n'][1], 'line', 'the tram line can run off here');
    assert.equal(before['lightRail:0:40:n'][1], 'line', 'so can the light rail line');
    assert.equal(before['tram:0:20:n'][2], '往中環');
    assert.match(before['lightRail:0:40:n'][4], /開出區外.*往中環/);
    assert.notEqual(before['tram:0:20:n'][5], before['lightRail:0:40:n'][5], 'each its own colour');
    // the tram's icon on top of the road's own 往中環 sign, not over it
    const clear = await page.evaluate(() => {
      const button = document.querySelector('#metro-exit-signs button[data-exit="tram:0:20:n"]').getBoundingClientRect();
      const sign = activeScene.regionConnectionSigns.find((s) => s.regionConnection.tiles.some(([r, c]) => r === 0 && c === 20));
      const top = getMetroExitSignAnchor(activeScene, { row: 0, col: 20, side: 'n' }, activeScene.game.canvas.getBoundingClientRect());
      return { buttonBottom: Math.round(button.bottom), signTop: Math.round(top.y), sign: Boolean(sign) };
    });
    assert.ok(clear.sign && clear.buttonBottom <= clear.signTop, `the icon above the road sign: ${JSON.stringify(clear)}`);
    await page.waitForFunction(() => !document.querySelector('#toast-container .toast'), null, { timeout: 15000 }).catch(() => {});
    await shot('1-icons');
    console.log('PASS: a tram icon and a light rail icon at the edge', JSON.stringify(before));

    // a click each: the lines run on off the map
    await icon('tram:0:20:n').click();
    await icon('lightRail:0:40:n').click();
    await page.waitForFunction(() => [...document.querySelectorAll('#metro-exit-signs .metro-exit-sign')].every((el) => el.dataset.state === 'open'), null, { timeout: 10000 });
    const lines = await page.evaluate(() => {
      const tram = getTramState().lines[0], lrt = getLightRailState().lines[0];
      const tramPlan = getTramLineRoute(tram), lrtPlan = getLightRailLineRoute(lrt);
      return {
        tram: { offMap: [tram.offMap.side, tram.offMap.row, tram.offMap.col, tram.offMap.destination], color: tram.color, runs: tramPlan?.offMap,
          stops: tramPlan?.stops.map((s) => s.name) },
        lrt: { offMap: [lrt.offMap.side, lrt.offMap.row, lrt.offMap.col, lrt.offMap.destination], color: lrt.color, runs: lrtPlan?.offMap,
          stops: lrtPlan?.stops.map((s) => s.name), number: lrt.routeNumber },
        cash: getTransportExpansionState().company.cash,
      };
    });
    assert.deepEqual(lines.tram.offMap, ['n', 0, 20, 'central-western']);
    assert.deepEqual(lines.lrt.offMap, ['n', 0, 40, 'central-western']);
    assert.ok(lines.tram.runs && lines.lrt.runs, 'both run out there');
    assert.equal(lines.tram.stops.at(-1), '往中環（區外）');
    assert.equal(lines.lrt.stops.at(-1), '往中環（區外）');
    const after = await states();
    const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
    assert.equal(after['tram:0:20:n'][3], rgb(lines.tram.color), 'the tram icon wears its line\'s colour');
    assert.equal(after['lightRail:0:40:n'][3], rgb(lines.lrt.color), 'the light rail icon wears its line\'s');
    await page.waitForTimeout(300);
    await shot('2-lines-off-the-map');
    console.log('PASS: both lines off the map', JSON.stringify(lines));

    // a tram and a light rail car put at the edge, going out: faded; then out past it: hidden
    const putAt = (y) => page.evaluate((targetY) => {
      const place = (plan, v) => {
        const { pts, cum } = plan.route;
        // the first point going north across `targetY`
        let i = 1;
        while (i < pts.length && !(pts[i - 1][1] >= targetY && pts[i][1] < targetY)) i++;
        v.dist = cum[i];
        v.dwellLeft = 0;
        v.callIndex = tramNextCallIndex(plan.route, v.dist);
      };
      const tram = getTramState().trams[0], car = getLightRailState().cars[0];
      place(getTramLineRoute(getTramState().lines[0]), tram);
      place(getLightRailLineRoute(getLightRailState().lines[0]), car);
      return { tram: tram.id, car: car.id };
    }, y);
    const look = (ids) => page.evaluate(({ tram, car }) => {
      const a = activeScene.tramSprites?.get(tram), b = activeScene.lightRailCarSprites?.get(`${car}#0`);
      return { tram: a ? [a.visible, Number(a.alpha.toFixed(2))] : null, lrt: b ? [b.visible, Number(b.alpha.toFixed(2))] : null };
    }, ids);
    const ids = await putAt(0.4);
    await centre(2, 20, 1.6);
    await page.waitForTimeout(400);
    const fading = await look(ids);
    assert.ok(fading.tram?.[0] && fading.tram[1] > 0 && fading.tram[1] < 1, `a tram fading at the edge: ${JSON.stringify(fading)}`);
    assert.ok(fading.lrt?.[0] && fading.lrt[1] > 0 && fading.lrt[1] < 1, `a light rail car fading: ${JSON.stringify(fading)}`);
    await shot('3a-tram-fading-at-the-edge');
    await centre(2, 40, 1.6);
    await page.waitForTimeout(300);
    await shot('3b-light-rail-fading-at-the-edge');
    await putAt(-6);
    await page.waitForTimeout(400);
    const gone = await look(ids);
    assert.equal(gone.tram?.[0], false, `a tram out there not drawn: ${JSON.stringify(gone)}`);
    assert.equal(gone.lrt?.[0], false, `nor a light rail car: ${JSON.stringify(gone)}`);
    console.log('PASS: cars fade out at the edge', JSON.stringify({ fading, gone }));

    // the cars run: each calls at the far stop out there, turns, and comes back on to the map (an
    // empty city has no riders to carry: the unit test counts them)
    const run = await page.evaluate(() => {
      const follow = (v, getPlan, advance) => {
        let calledOut = false, back = false, frames = 0;
        while (frames < 40000 && !back) {
          advance();
          frames++;
          const plan = getPlan();
          const calls = plan.route.calls;
          const last = calls[((v.callIndex || 0) - 1 + calls.length) % calls.length];
          if (plan.stops[last.stop]?.offMap) calledOut = true;
          if (calledOut && tramRoutePointAt(plan.route, v.dist).pos[1] > 3) back = true;
        }
        return { calledOut, back, frames };
      };
      const tramLine = getTramState().lines[0], lrtLine = getLightRailState().lines[0];
      return {
        tram: follow(getTramState().trams[0], () => getTramLineRoute(tramLine), () => advanceTramFleet(activeScene, 16, 0.25)),
        lrt: follow(getLightRailState().cars[0], () => getLightRailLineRoute(lrtLine), () => advanceLightRailFleet(activeScene, 16, 0.25)),
      };
    });
    assert.ok(run.tram.calledOut && run.tram.back, `a tram out to the far stop and back: ${JSON.stringify(run)}`);
    assert.ok(run.lrt.calledOut && run.lrt.back, `a light rail car out and back: ${JSON.stringify(run)}`);
    console.log('PASS: the cars call out there and come back', JSON.stringify(run));

    // the cards: the far end listed, its district picked
    await page.evaluate(() => {
      tramUiState.expandedLineId = getTramState().lines[0].id;
      openTransportWindowTab('routes', 'tram');
    });
    const picker = page.locator('select[data-street-rail-offmap="tram"]');
    await picker.waitFor({ state: 'visible', timeout: 10000 });
    assert.match(await page.locator('.transport-route-name').first().textContent(), /往中環（區外）/);
    const legBefore = await page.evaluate(() => getStreetRailOffMapLegTiles(getTramState().lines[0].offMap));
    await picker.selectOption('wan-chai');
    await page.waitForFunction(() => getTramState().lines[0].offMap.destination === 'wan-chai');
    const legAfter = await page.evaluate(() => getStreetRailOffMapLegTiles(getTramState().lines[0].offMap));
    assert.ok(legAfter >= legBefore, `a further district, as long a leg or longer: ${legBefore} -> ${legAfter}`);
    await page.locator('.transport-route').first().screenshot({ path: path.join(OUT, '4-tram-card.png') });
    await page.evaluate(() => {
      lightRailUiState.expandedLineId = getLightRailState().lines[0].id;
      openTransportWindowTab('routes', 'lightrail');
    });
    await page.locator('select[data-street-rail-offmap="lightRail"]').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('.transport-route').first().screenshot({ path: path.join(OUT, '5-light-rail-card.png') });
    console.log('PASS: the cards list the far end and pick its district', JSON.stringify({ legBefore, legAfter }));

    // saved and loaded: the far ends kept
    const kept = await page.evaluate(() => {
      const tx = JSON.parse(JSON.stringify(getTransportExpansionState()));
      return { tram: normalizeTramState(tx.tram).lines[0]?.offMap?.destination, lrt: normalizeLightRailState(tx.lightRail).lines[0]?.offMap?.destination };
    });
    assert.deepEqual(kept, { tram: 'wan-chai', lrt: 'central-western' });

    assert.deepEqual(await page.evaluate(() => window.__frameErrors || []), [], 'no frame errors');

    // a phone (the Threads player's case): light rail track to the edge, its line drawn, the icon tapped
    const phoneContext = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const phone = await phoneContext.newPage();
    phone.on('pageerror', (error) => errors.push(`phone: ${error.message}`));
    await phone.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await phone.goto(`${server.url}/?ui=touch`, { waitUntil: 'domcontentloaded' });
    await phone.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    const phoneSetup = await phone.evaluate(async () => {
      setLanguage('zhHant');
      const size = 64;
      await startNewGame('手機輕鐵出區', { terrain: { width: size, height: size, seed: 'lrt-exit-phone',
        mapData: Array.from({ length: size }, () => Array(size).fill(GROUND)),
        heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 1000000; city.population = 40000; city.environmentMinutes = 6 * 60;
      city.regionDestinations = { n: [{ id: 'central-western', km: 1.7 }], e: [], s: [], w: [] };
      setExpansionEnabled('transport', true, { notify: false });
      getTransportExpansionState().company.cash = 5000000;
      grantLightRailFunding(500000);
      commitLightRailTrackDrag(activeScene, { row: 44, col: 12 }, { row: 0, col: 12 }, 'ground');
      placeLightRailStation(activeScene, 34, 12);
      placeLightRailStation(activeScene, 20, 12);
      lightRailLineDraft = { forceNew: true };
      handleLightRailLineClick(activeScene, 34, 12); handleLightRailLineClick(activeScene, 20, 12); handleLightRailLineClick(activeScene, 20, 12);
      setTransportModeActive(true); setBusStopSignsVisible(true);
      closeAllTransportPanels(); mobileClosePanel();
      return { touch: isTouchUiProfile(), lines: getLightRailState().lines.length, exits: getStreetRailExits('lightRail').length };
    });
    assert.deepEqual(phoneSetup, { touch: true, lines: 1, exits: 1 });
    await phone.waitForTimeout(1500);
    await phone.evaluate(() => {
      const camera = activeScene.cameras.main;
      camera.setZoom(1);
      const point = getTileFaceGeometry(3, 12, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, 1, 196, 430, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    });
    const phoneIcon = phone.locator('#metro-exit-signs button[data-exit="lightRail:0:12:n"]');
    await phoneIcon.waitFor({ state: 'visible', timeout: 10000 });
    await phone.waitForTimeout(300);
    const phoneLook = await phone.evaluate(() => {
      const button = document.querySelector('#metro-exit-signs button[data-exit="lightRail:0:12:n"]');
      return { height: Math.round(button.getBoundingClientRect().height), state: button.closest('.metro-exit-sign').dataset.state };
    });
    assert.deepEqual(phoneLook, { height: 32, state: 'line' }, 'a finger-sized light rail icon');
    await phone.waitForFunction(() => !document.querySelector('#toast-container .toast'), null, { timeout: 15000 }).catch(() => {});
    await phone.screenshot({ path: path.join(OUT, '6-phone-icon.png') });
    await phoneIcon.tap();
    await phone.waitForFunction(() => document.querySelector('#metro-exit-signs button[data-exit="lightRail:0:12:n"]')?.closest('.metro-exit-sign').dataset.state === 'open');
    assert.equal(await phone.evaluate(() => getLightRailState().lines[0].offMap?.destination), 'central-western', 'a tap runs the light rail line off the map');
    await phone.waitForTimeout(400);
    await phone.screenshot({ path: path.join(OUT, '7-phone-after-tap.png') });
    assert.deepEqual(await phone.evaluate(() => window.__frameErrors || []), [], 'no phone frame errors');
    await phoneContext.close();
    console.log('PASS: phone', JSON.stringify(phoneLook));

    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS smoke-street-rail-exits');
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
