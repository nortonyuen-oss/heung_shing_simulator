#!/usr/bin/env node
// 循環線 / 環狀綫 (Norton 2026-12-15: 巴士同其他交通工具可否加個 option 設定為循環線 - 由最後一個車站 find path 返
// 第一個車站; 地鐵輕鐵也可以係「環狀線」) in a disposable city: a tram line, a light rail line and a surface metro
// line, each on track round a block with three stops; the box on each line's card ticked; each then runs one
// way round, calling at its stops in turn and never turning back; the bus route editor has its box too.
// Screenshots in test-results/circular-lines/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/circular-lines');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'circular-lines-'));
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
      await startNewGame('循環線測試', { terrain: { width: size, height: size, seed: 'circular-lines-smoke',
        mapData: Array.from({ length: size }, () => Array(size).fill(GROUND)),
        heightMap: Array.from({ length: size }, () => Array(size).fill(0)) } });
      setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
      city.budget = 1000000; city.population = 40000;
      city.environmentMinutes = 6 * 60;
      setExpansionEnabled('transport', true, { notify: false });
      const tx = getTransportExpansionState();
      tx.company.cash = 5000000;
      tx.metro = normalizeMetroState({ unlocked: true });
      const scene = activeScene;
      const ring = (r0, c0, r1, c1) => [[r1, c0, r0, c0], [r0, c0, r0, c1], [r0, c1, r1, c1], [r1, c1, r1, c0]];
      // 電車: a road round a block, tram track all round it
      const roadRing = [];
      for (let c = 4; c <= 18; c++) { roadRing.push({ row: 30, col: c }); roadRing.push({ row: 44, col: c }); }
      for (let r = 31; r <= 43; r++) { roadRing.push({ row: r, col: 4 }); roadRing.push({ row: r, col: 18 }); }
      buildRoadPath(scene, roadRing);
      const tramLaid = ring(30, 4, 44, 18).map(([a, b, c, d]) => commitTramTrackDrag(scene, { row: a, col: b }, { row: c, col: d }));
      const tramStops = [[37, 4], [30, 11], [37, 18]].map(([r, c]) => placeTramStop(scene, r, c));
      // 輕鐵: track over open ground round a block
      grantLightRailFunding(500000);
      const lrtLaid = ring(30, 30, 44, 44).map(([a, b, c, d]) => commitLightRailTrackDrag(scene, { row: a, col: b }, { row: c, col: d }, 'ground'));
      const lrtStations = [[37, 30], [30, 37], [37, 44]].map(([r, c]) => placeLightRailStation(scene, r, c));
      // 地鐵 on the ground track round a block
      const metroLaid = ring(4, 36, 24, 58).map(([a, b, c, d]) => commitMetroTrackDrag(scene, { row: a, col: b }, { row: c, col: d }, 'ground'));
      const metroStations = [[14, 36], [4, 47], [14, 58]].map(([r, c]) => whyNotMetroSurfaceStation(r, c) || placeMetroSurfaceStation(scene, r, c));
      // a line through each block's three stops (the last again ends the drawing)
      selectedTool = 'tram-line';
      tramLineDraft = { forceNew: true };
      [[37, 4], [30, 11], [37, 18], [37, 18]].forEach(([r, c]) => handleTramLineClick(scene, r, c));
      selectedTool = 'light-rail-line';
      lightRailLineDraft = { forceNew: true };
      [[37, 30], [30, 37], [37, 44], [37, 44]].forEach(([r, c]) => handleLightRailLineClick(scene, r, c));
      selectedTool = 'metro-line';
      metroLineDraft = { forceNew: true };
      [[14, 36], [4, 47], [14, 58], [14, 58]].forEach(([r, c]) => handleMetroLineClick(scene, r, c));
      selectedTool = null;
      setTransportModeActive(true);
      return {
        tramLaid, tramStops: getTramState().stops.length, lrtLaid, lrtStations: getLightRailState().stations.length,
        metroLaid, metroStations: getMetroState().stations.length, metroResults: metroStations,
        lines: [getTramState().lines.length, getLightRailState().lines.length, getMetroState().lines.length],
        stops: [getTramState().lines[0]?.stopIds.length, getLightRailState().lines[0]?.stationIds.length, getMetroState().lines[0]?.stationIds.length],
        vehicles: [getTramState().trams.length, getLightRailState().cars.length, getMetroState().trains.length],
      };
    });
    assert.deepEqual({ ...built, metroResults: undefined, tramStops: undefined }, {
      tramLaid: [true, true, true, true], lrtLaid: [true, true, true, true], metroLaid: [true, true, true, true],
      lrtStations: 3, metroStations: 3, lines: [1, 1, 1], stops: [3, 3, 3], vehicles: [1, 1, 1], metroResults: undefined, tramStops: undefined,
    }, JSON.stringify(built));
    console.log('PASS: three lines round three blocks', JSON.stringify(built));

    // before: out and back, turning at the ends
    const before = await page.evaluate(() => ({
      tram: getTramLineRoute(getTramState().lines[0])?.route.circular ?? false,
      lrt: getLightRailLineRoute(getLightRailState().lines[0])?.route.circular ?? false,
      metro: getMetroLineSchedule(getMetroState().lines[0])?.circular ?? false,
    }));
    assert.deepEqual(before, { tram: false, lrt: false, metro: false });

    const centre = (row, col, zoom = 1) => page.evaluate(([r, c, z]) => {
      const camera = activeScene.cameras.main;
      camera.setZoom(z);
      const point = getTileFaceGeometry(r, c, activeScene.offsetX, activeScene.offsetY).center;
      const scroll = mapCameraScrollForAnchor(camera, z, 750, 470, point.x, point.y);
      camera.scrollX = scroll.x; camera.scrollY = scroll.y;
      onMapViewChanged(activeScene);
    }, [row, col, zoom]);
    const shot = async (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

    // each line's card: tick its box. The toasts are taken as showToast is called: a toast leaves the page
    // after 2.8 s, and the bundled headless Chromium (CI=1) can take longer than that over the click.
    await page.evaluate(() => {
      window.__smokeToasts = [];
      const show = showToast;
      showToast = (message, type) => { window.__smokeToasts.push(String(message)); return show(message, type); };
    });
    const tick = async (tab, mode) => {
      await page.evaluate((t) => { closeAllTransportPanels(); openTransportPanel('routes', t); window.__smokeToasts = []; }, tab);
      const box = page.locator(`input[data-transport-circular="${mode}"]`).first();
      await box.waitFor({ state: 'visible', timeout: 10000 });
      assert.equal(await box.isChecked(), false);
      await box.check();
      await page.waitForFunction((m) => document.querySelector(`input[data-transport-circular="${m}"]`)?.checked === true, mode, { timeout: 5000 });
      const toast = await page.evaluate(() => window.__smokeToasts.join(' | '));
      await shot(`1-${mode}-card`);
      return toast;
    };
    const tramToast = await tick('tram', 'tram');
    const lrtToast = await tick('lightrail', 'lightRail');
    const metroToast = await tick('metro', 'metro');
    assert.match(tramToast, /循環綫/, tramToast);
    assert.match(lrtToast, /環狀綫/, lrtToast);
    assert.match(metroToast, /環狀綫/, metroToast);
    console.log('PASS: the boxes ticked', JSON.stringify({ tramToast, lrtToast, metroToast }));

    const after = await page.evaluate(() => {
      const tramPlan = getTramLineRoute(getTramState().lines[0]);
      const lrtPlan = getLightRailLineRoute(getLightRailState().lines[0]);
      const schedule = getMetroLineSchedule(getMetroState().lines[0]);
      return {
        flags: [getTramState().lines[0].circular, getLightRailState().lines[0].circular, getMetroState().lines[0].circular],
        tram: tramPlan && { circular: tramPlan.route.circular, calls: tramPlan.route.calls.map((c) => [c.stop, c.leaving]), folds: tramPlan.route.folds.length },
        lrt: lrtPlan && { circular: lrtPlan.route.circular, calls: lrtPlan.route.calls.map((c) => [c.stop, c.leaving]), folds: lrtPlan.route.folds.length },
        metro: schedule && { circular: schedule.circular, legs: schedule.legs.map((l) => [l.fromIndex, l.toIndex]) },
      };
    });
    assert.deepEqual(after, {
      flags: [true, true, true],
      tram: { circular: true, calls: [[0, 1], [1, 1], [2, 1]], folds: 0 },
      lrt: { circular: true, calls: [[0, 1], [1, 1], [2, 1]], folds: 0 },
      metro: { circular: true, legs: [[0, 1], [1, 2], [2, 0]] },
    }, JSON.stringify(after));
    console.log('PASS: each line one way round', JSON.stringify(after));

    // the tram and the light rail set run on: each calls at its stops in turn, round to the first and on,
    // never turning back
    const run = await page.evaluate(() => {
      const follow = (v, getPlan, advance) => {
        const calls = [];
        let lastCall = v.callIndex, minDot = 1, prev = null;
        for (let frames = 0; frames < 60000 && calls.length < 5; frames++) {
          advance();
          if (v.callIndex !== lastCall) { calls.push(getPlan().route.calls[(v.callIndex - 1 + 3) % 3].stop); lastCall = v.callIndex; }
          const heading = tramRoutePointAt(getPlan().route, v.dist).heading;
          if (prev) minDot = Math.min(minDot, prev[0] * heading[0] + prev[1] * heading[1]);
          prev = heading;
        }
        return { calls, minDot: Number(minDot.toFixed(2)) };
      };
      const tram = follow(getTramState().trams[0], () => getTramLineRoute(getTramState().lines[0]), () => advanceTramFleet(null, 16, 0.2));
      const lrt = follow(getLightRailState().cars[0], () => getLightRailLineRoute(getLightRailState().lines[0]), () => advanceLightRailFleet(null, 16, 0.2));
      return { tram, lrt };
    });
    const inTurn = (calls) => calls.slice(1).every((stop, i) => stop === (calls[i] + 1) % 3);
    assert.ok(run.tram.calls.length >= 5 && inTurn(run.tram.calls), `the tram calls in turn: ${JSON.stringify(run.tram)}`);
    assert.ok(run.lrt.calls.length >= 5 && inTurn(run.lrt.calls), `the light rail set calls in turn: ${JSON.stringify(run.lrt)}`);
    assert.ok(run.tram.minDot > 0 && run.lrt.minDot > 0, `neither turns back: ${JSON.stringify(run)}`);
    console.log('PASS: the tram and the light rail run round', JSON.stringify(run));

    // the metro's train over the join at its first station: its cars on one track, in a line
    await page.evaluate(() => { closeAllTransportPanels(); });
    const metroRun = await page.evaluate(() => {
      const line = getMetroState().lines[0];
      const v = getMetroState().trains[0];
      const schedule = getMetroLineSchedule(line);
      const geom = getSurfaceLineGeometry(line);
      const last = schedule.legs[2];
      // nearly round to the first station again
      const sky = getTyphoonShelterFleetClock();
      v.phase = ((((last.start + last.length * 0.0 + schedule.dwell + (last.length - 0.8) / schedule.speed) - sky) / schedule.cycle) % 1 + 1) % 1;
      updateMetroSurfaceTrains(activeScene);
      const cars = activeScene.metroTrainSprites.get(v.id) || [];
      return { geom: { circular: geom.circular, length: Math.round(geom.length) }, cars: cars.length, visible: cars.filter((s) => s.visible).length,
        positions: cars.map((s) => [Math.round(s.x), Math.round(s.y)]) };
    });
    assert.equal(metroRun.geom.circular, true);
    assert.equal(metroRun.cars, metroRun.visible, JSON.stringify(metroRun));
    assert.ok(metroRun.cars >= 2, JSON.stringify(metroRun));
    for (let i = 1; i < metroRun.positions.length; i++) {
      const [ax, ay] = metroRun.positions[i - 1], [bx, by] = metroRun.positions[i];
      assert.ok(Math.hypot(ax - bx, ay - by) < 120, `the cars together over the join: ${JSON.stringify(metroRun)}`);
    }
    console.log('PASS: the metro train runs on over the join', JSON.stringify(metroRun));

    await centre(37, 11, 1.1);
    await page.waitForTimeout(400);
    await shot('2-tram-loop');
    await centre(37, 37, 1.1);
    await page.waitForTimeout(400);
    await shot('3-light-rail-loop');
    await centre(14, 47, 0.8);
    await page.waitForTimeout(400);
    await shot('4-metro-loop');

    // 區外: a loop line has no end to run off the map from
    const offMap = await page.evaluate(() => {
      const line = getMetroState().lines[0];
      metroLineDraft = { lineId: line.id };
      const said = [];
      const was = showToast;
      showToast = (text, kind) => said.push([text, kind]);
      try { addMetroOffMapEnd({ side: 'n', row: 0, col: 47 }, line, null, (key, fallback, vars, kind = 'info') => { showToast(metroT(key, fallback, vars), kind); return kind !== 'warning'; }); } finally { showToast = was; metroLineDraft = null; }
      return { said, offMap: Boolean(line.offMap) };
    });
    assert.equal(offMap.offMap, false);
    assert.match(offMap.said[0]?.[0] || '', /環狀綫/);
    console.log('PASS: no 區外 for a loop', JSON.stringify(offMap));

    // untick: out and back again
    await page.evaluate(() => { closeAllTransportPanels(); openTransportPanel('routes', 'tram'); });
    await page.locator('input[data-transport-circular="tram"]').first().uncheck();
    const untick = await page.evaluate(() => ({ flag: getTramState().lines[0].circular ?? false, circular: getTramLineRoute(getTramState().lines[0])?.route.circular ?? false }));
    assert.deepEqual(untick, { flag: false, circular: false });
    console.log('PASS: unticked, the tram runs there and back');

    // the bus route editor: its 循環線 box
    const bus = await page.evaluate(() => {
      closeAllTransportPanels();
      openTransportPanel('routes', 'bus');
      beginTransportRouteEditor();
      const box = document.querySelector('input[data-transport-field="circular"]');
      box.checked = true;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      return { box: Boolean(box), label: box?.closest('label')?.textContent.trim(), editor: transportUiState.editor?.circular };
    });
    assert.deepEqual(bus, { box: true, label: '循環線', editor: true });
    await shot('5-bus-editor');
    console.log('PASS: the bus route editor has its 循環線 box');

    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS smoke-circular-lines');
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
