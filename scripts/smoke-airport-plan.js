#!/usr/bin/env node
// 機場規劃 (airport-estate.js; Norton 2026-12-25: 「我想玩家劃出加建地嘅位置，機場會自己擴建。擴建嘅時候好似公屋模式
// 咁，先由玩家講會擴建幾多條跑道、幾多座航空樓」) in the browser: on a flat coast, the 機場區 tool opens the
// planning dialog; a new airport is dragged and builds itself a phase a month; then the dialog asks for a
// second runway and the land is dragged on the south side over a road, houses and the sea (收地 and 填海),
// the runway growing longer by itself; then a third to the north on land deep enough for large terminals.
// No page errors; screenshots of each step in test-results/airport-plan/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/airport-plan');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'airport-plan-'));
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
    await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      setAttractModeEnabled(false);
      // a flat coast: land to row 45, the sea past it
      const size = 80;
      const mapData = Array.from({ length: size }, (_, r) => Array(size).fill(r >= 46 ? WATER : GROUND));
      const heightMap = Array.from({ length: size }, () => Array(size).fill(0));
      await startNewGame('機場規劃測試', { terrain: { width: size, height: size, mapData, heightMap } });
      setGameSpeed(GAME_SPEEDS.PAUSED);
      if (typeof setFestivalsEnabled === 'function') setFestivalsEnabled(false);
      window.isAirfieldUnlocked = () => true;
      city.budget = 5000000;
      city.timeOfDayMinutes = 12 * 60;
      // a road along row 42 and houses beside it, where the airport will grow
      for (let c = 8; c < 64; c++) setTileType(activeScene, 42, c, ROAD);
      if (typeof refreshInfrastructureEffects === 'function') refreshInfrastructureEffects(activeScene);
    });
    const frames = (n = 4) => page.evaluate((count) => new Promise((resolve) => {
      let left = count;
      const step = () => (--left > 0 ? requestAnimationFrame(step) : resolve());
      requestAnimationFrame(step);
    }), n);
    const shot = async (name) => { await frames(6); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
    const houses = await page.evaluate(() => {
      // houses on a residential strip beside the road, else small parks
      let placed = 0;
      for (let c = 22; c < 46; c += 2) {
        zoneMap[43][c] = ZONE_RES;
        if (spawnZoneBuilding(activeScene, 43, c, ZONE_RES, 1, DENSITY_LOW)) placed += 1;
        else if (placePark(activeScene, 43, c, { type: 'park_small', spriteKey: 'park_small_open', footprintCols: 1, footprintRows: 1 })) placed += 1;
      }
      refreshInfrastructureEffects(activeScene);
      return placed;
    });
    assert.ok(houses > 3, `something on the land to resume: ${houses}`);
    const view = (row, col, zoom) => page.evaluate(([r, c, z]) => {
      activeScene.cameras.main.setZoom(z);
      centerCameraOnTile(activeScene, r, c);
      updateTerrainViewportCulling(activeScene, true);
    }, [row, col, zoom]);
    // the tool taken up: the dialog asks first
    await page.evaluate(() => document.querySelector('#tool-menu [data-tool="airfield-estate"]')?.click());
    let dialog = await page.evaluate(() => {
      const d = document.getElementById('airport-plan-dialog');
      return d && { shown: getComputedStyle(d).display !== 'none', title: d.querySelector('[data-airport-plan-title]').textContent, text: d.innerText };
    });
    assert.ok(dialog?.shown, `the dialog opens with the tool: ${JSON.stringify(dialog)}`);
    assert.equal(dialog.title, '規劃新機場');
    // two terminals on one runway
    await page.click('#airport-plan-dialog [data-airport-plan-step="1"]');
    dialog = await page.evaluate(() => ({ request: getAirportEstateRequest(), text: document.getElementById('airport-plan-dialog').innerText }));
    assert.deepEqual(dialog.request, { runways: 1, terminals: 2 });
    await view(34, 32, 0.9);
    await shot('01-dialog-new');
    await page.click('#airport-plan-dialog [data-airport-plan-ok]');
    // the drag: rows 28-39, columns 20-43
    const preview = (start, end) => page.evaluate(([s, e]) => {
      drawAirportEstateDragPreview(activeScene, s, e);
      const drag = getAirportEstateDrag(s, e);
      return { ok: !!drag.site && !drag.reason, label: describeAirportEstateDrag(drag), cost: drag.cost, site: drag.site };
    }, [start, end]);
    const commit = (start, end) => page.evaluate(([s, e]) => {
      const ok = commitAirportEstateDrag(activeScene, s, e);
      activeScene.zonePreviewGraphic?.clear();
      activeScene.tunnelPreviewLabel?.setVisible(false);
      return ok;
    }, [start, end]);
    const buildOut = () => page.evaluate(() => {
      let months = 0;
      while (!isAirportEstateComplete() && months < 120) {
        getAirportEstate().lastBuildMonth = -1e9;
        if (!growAirportEstate(activeScene)) break;
        months += 1;
      }
      const sum = summarizeAirportEstateState(getAirportEstate());
      return { months, complete: isAirportEstateComplete(), runways: sum.runways, terminals: sum.terminals, daily: getAirportEstateDailyCap(), budget: city.budget };
    });
    let p = await preview({ row: 28, col: 20 }, { row: 39, col: 43 });
    assert.ok(p.ok, p.label);
    await shot('02-drag-new');
    assert.equal(await commit({ row: 28, col: 20 }, { row: 39, col: 43 }), true);
    let built = await buildOut();
    assert.deepEqual([built.complete, built.runways, built.terminals], [true, 1, 2], JSON.stringify(built));
    await shot('03-built-one-runway');

    // 擴建: the inspect panel's button opens the dialog; two runways and four terminals
    await page.evaluate(() => { setAirportEstateRequest(null); openAirportEstatePlanDialog({ takeTool: true }); });
    dialog = await page.evaluate(() => ({ title: document.querySelector('#airport-plan-dialog [data-airport-plan-title]').textContent, request: getAirportEstateRequest() }));
    assert.equal(dialog.title, '機場擴建');
    assert.deepEqual(dialog.request, { runways: 2, terminals: 5 }, 'a runway more and three terminals');
    await page.click('#airport-plan-dialog [data-airport-plan-step="-1"]');
    await shot('04-dialog-grow');
    await page.click('#airport-plan-dialog [data-airport-plan-ok]');
    // the south side: two rows dragged over the road; the land snapped to the runway's ten, over the houses and the sea
    p = await preview({ row: 40, col: 20 }, { row: 41, col: 43 });
    assert.ok(p.ok, p.label);
    assert.match(p.label, /收地：\d+ 幢樓、\d+ 格路/);
    assert.match(p.label, /填海：\d+ 格/);
    await view(40, 34, 0.75);
    await shot('05-drag-south-resume-reclaim');
    const before = await page.evaluate(() => ({ road: mapData[42][30], sea: mapData[47][30], news: (city.news || city.cityNews || []).length }));
    assert.equal(await commit({ row: 40, col: 20 }, { row: 41, col: 43 }), true);
    built = await buildOut();
    assert.deepEqual([built.complete, built.runways, built.terminals], [true, 2, 4], JSON.stringify(built));
    const after = await page.evaluate(() => ({ road: mapData[42][30], sea: mapData[47][30], estate: { row: getAirportEstate().row, rows: getAirportEstate().rows, cols: getAirportEstate().cols } }));
    assert.equal(before.road, 2);
    assert.notEqual(after.road, 2, 'the road taken up');
    assert.equal(before.sea, 5);
    assert.notEqual(after.sea, 5, 'the sea filled in');
    await shot('06-built-two-runways');

    // the third runway to the north, on land two rows deeper than it needs: large terminals
    await page.evaluate(() => { setAirportEstateRequest({ runways: 3, terminals: 7 }); });
    p = await preview({ row: 18, col: 20 }, { row: 27, col: 47 });
    assert.ok(p.ok, p.label);
    assert.match(p.label, /大型客運大樓/);
    await view(30, 34, 0.6);
    await shot('07-drag-north-deep');
    assert.equal(await commit({ row: 18, col: 20 }, { row: 27, col: 47 }), true);
    built = await buildOut();
    assert.deepEqual([built.complete, built.runways, built.terminals], [true, 3, 7], JSON.stringify(built));
    await page.evaluate(() => document.querySelector('[data-tool="inspect"]')?.click());
    await shot('08-built-three-runways');
    // saved and loaded again: the same airport, every phase where it was
    const reloaded = await page.evaluate(async () => {
      // (its keys sorted: the 三跑 overrun is added to a live airport after its other fields)
      const canonical = (value) => JSON.stringify(value, (key, v) => (v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
      const before = canonical(getAirportEstate());
      const payload = buildSavePayload();
      const save = decodeSaveDataForLoad(JSON.parse(JSON.stringify(payload.save_data)));
      await ensureSaveBuildingTextures(activeScene, save);
      applySaveData(activeScene, save);
      const estate = getAirportEstate();
      return { same: canonical(estate) === before, v: estate?.v, stages: estate?.stages.length, complete: isAirportEstateComplete(), daily: getAirportEstateDailyCap() };
    });
    assert.deepEqual([reloaded.same, reloaded.v, reloaded.complete, reloaded.daily], [true, 2, true, built.daily], JSON.stringify(reloaded));
    assert.deepEqual(errors, [], 'no page errors');
    console.log(`airport plan smoke ok: ${JSON.stringify(built)}; screenshots in ${path.relative(ROOT, OUT)}`);
  } finally {
    await browser?.close();
    await server?.close?.();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exit(1); });
