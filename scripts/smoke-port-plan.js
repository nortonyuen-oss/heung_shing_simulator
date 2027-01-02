#!/usr/bin/env node
// 模組化貨櫃碼頭 (port-estate-city.js, port-lorries.js) in the browser: on a flat coast with a road and factories behind it, the
// 貨櫃碼頭 tool is dragged; the road outside the gate forks; the port grows a phase at a time to its full length; a ship comes
// alongside and the cranes' booms go down; lorries go through the gate and along the roads; the quay is lengthened by another drag;
// it is saved and loaded; and the gate's removal takes the port and the fork away. No page errors. Screenshots from the four sides,
// by day and by night, in test-results/port-plan/ (PORT_SMOKE_OUT: elsewhere; PORT_SMOKE_SCALE: pixels a pixel).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.PORT_SMOKE_OUT || path.join(ROOT, 'test-results/port-plan');

(async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'port-plan-'));
  fs.mkdirSync(OUT, { recursive: true });
  let browser, server;
  const errors = [];
  try {
    const staged = path.join(ROOT, '.data/package-assets');
    server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite'),
      ...(fs.existsSync(path.join(staged, 'Models/model-assets.json')) && !process.env.PORT_SMOKE_RAW ? { modelAssetRootDir: staged } : {}) });
    browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
    const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: Number(process.env.PORT_SMOKE_SCALE) || 1 });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => { Object.defineProperty(document, 'hasFocus', { value: () => true }); });
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript',
    }));
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    const works = await page.evaluate(async () => {
      setUiProfilePreference('desktop');
      setLanguage('zhHant');
      setAttractModeEnabled(false);
      // a flat coast: land to row 35, the sea past it
      const size = 64;
      const mapData = Array.from({ length: size }, (_, r) => Array(size).fill(r >= 36 ? WATER : GROUND));
      const heightMap = Array.from({ length: size }, () => Array(size).fill(0));
      await startNewGame('碼頭規劃測試', { terrain: { width: size, height: size, mapData, heightMap } });
      setGameSpeed(GAME_SPEEDS.PAUSED);
      if (typeof setFestivalsEnabled === 'function') setFestivalsEnabled(false);
      city.budget = 5000000;
      city.population = 60000;
      city.weather = 'clear';
      city.timeOfDayMinutes = 12 * 60;
      // the coast road, off the map both ways, and a road inland with factories along it
      for (let c = 0; c < size; c++) setTileType(activeScene, 26, c, ROAD);
      for (let r = 12; r < 26; r++) setTileType(activeScene, r, 20, ROAD);
      let placed = 0;
      for (let r = 12; r < 25; r++) for (const c of [19, 21]) { zoneMap[r][c] = ZONE_IND; if (spawnZoneBuilding(activeScene, r, c, ZONE_IND, 1, DENSITY_LOW)) placed += 1; }
      if (typeof refreshInfrastructureEffects === 'function') refreshInfrastructureEffects(activeScene);
      return placed;
    });
    assert.ok(works > 10, `factories behind the coast: ${works}`);
    const frames = (n = 4) => page.evaluate((count) => new Promise((resolve) => {
      let left = count;
      const step = () => (--left > 0 ? requestAnimationFrame(step) : resolve());
      requestAnimationFrame(step);
    }), n);
    const settled = () => page.waitForFunction(() => pendingZoneTextureLoads.size === 0 && !activeScene.load.isLoading(), null, { timeout: 60000 });
    const shot = async (name) => {
      if (process.env.PORT_SMOKE_FAST && !/^0[125-7]/.test(name)) return;     // the steps alone, without the pictures from every side
      await frames(8); await settled().catch(() => {}); await frames(20); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
    const view = (row, col, zoom) => page.evaluate(([r, c, z]) => {
      activeScene.cameras.main.setZoom(z);
      centerCameraOnTile(activeScene, r, c);
      updateTerrainViewportCulling(activeScene, true);
    }, [row, col, zoom]);
    const clock = (hour) => page.evaluate((h) => { city.environmentMinutes = (h * 60 - 360 + 1440) % 1440; city.timeOfDayMinutes = h * 60; }, hour);
    const roadKey = (row, col) => page.evaluate(([r, c]) => getTileKey(r, c), [row, col]);

    // the drag: twenty tiles of quay, nine deep
    const drag = { start: { row: 27, col: 12 }, end: { row: 35, col: 31 } };
    const quote = await page.evaluate(({ start, end }) => {
      drawPortEstateDragPreview(activeScene, start, end);
      const d = getPortEstateDrag(start, end);
      return { reason: d.reason, sea: d.sea, label: describePortEstateDrag(d), cost: d.cost, phases: d.plan.phases, gate: getPortEstateGateTiles(d.frame, d.plan) };
    }, drag);
    assert.equal(quote.reason, '', quote.label);
    assert.equal(quote.sea, 's');
    await view(31, 21, 0.62);
    await shot('01-drag');
    const gate = quote.gate;
    assert.equal(gate.road.row, 26);
    const before = await roadKey(gate.road.row, gate.road.col);
    const built = await page.evaluate(({ start, end }) => {
      const money = city.budget;
      const ok = commitPortEstateDrag(activeScene, start, end);
      activeScene.zonePreviewGraphic?.clear();
      activeScene.tunnelPreviewLabel?.setVisible(false);
      return { ok, paid: money - city.budget, estates: city.portEstates.length, port: summarizePortEstateCity(getPortEstates()[0]) };
    }, drag);
    assert.ok(built.ok);
    assert.equal(built.paid, quote.cost, 'the first phase is paid at the drag');
    const forked = await roadKey(gate.road.row, gate.road.col);
    assert.notEqual(forked, before, `the road outside the gate forks: ${before}`);
    await shot('02-first-phase');

    // its phases, one a month, each paid as it is built
    const grown = await page.evaluate(() => {
      const root = getPortEstates()[0];
      let months = 0;
      while (summarizePortEstateCity(root).next && months < 40) {
        root.lastBuildMonth = -1;
        buildPortEstatePhase(activeScene, root, root.built);
        root.built += 1;
        months += 1;
      }
      updateTrafficMap?.();
      updatePortFreight();
      return { months, ...summarizePortEstateCity(root), freight: getPortFreightState().ports[0] };
    });
    assert.equal(grown.next, null);
    assert.equal(grown.cranes, 5);
    assert.ok(grown.freight.roadConnected && grown.freight.teu > 0, JSON.stringify(grown.freight));

    // a ship alongside: the booms come down
    const alongside = () => page.evaluate(() => {
      const scene = activeScene;
      const state = getVesselVisualState(scene);
      const entry = getVesselPortEntries().find((e) => e.id.startsWith('port1'));
      if (!entry) return 'no berth';
      const port = state.portStates.get(entry.id) ?? { cooldownMs: 0, event: null, route: null };
      state.portStates.set(entry.id, port);
      port.cooldownMs = 0;
      if (!port.event) {
        const route = findVesselShipRoute(scene, entry, { x: -1e6, y: -1e6, width: 1, height: 1 });
        if (!route) return 'no route';
        spawnVessel(scene, state, port, entry, route, () => 0.3);
      }
      if (!port.event) return 'the picture is on its way';
      for (let k = 0; k < 4000 && port.event.phase === 'inbound'; k += 1) updateVesselEvent(scene, state, port, 500, () => 0.3);
      return port.event.phase;
    });
    const speed = (name) => page.evaluate((n) => setGameSpeed(GAME_SPEEDS[n]), name);
    await speed('NORMAL');
    let ship = '';
    for (let k = 0; k < 30 && ship !== 'cargo_exchange'; k += 1) { ship = await alongside(); await page.waitForTimeout(200); }
    assert.equal(ship, 'cargo_exchange');
    const booms = await page.waitForFunction(() => {
      const keys = [...activeScene.buildingSprites.values()].map((s) => s.logicalSpriteKey).filter((k) => /^port_crane/.test(k));
      return keys.some((k) => /down_u/.test(k)) && keys.length;         // (the pictures are fetched as they are wanted)
    }, null, { timeout: 30000 }).then((h) => h.jsonValue());
    assert.equal(booms, 10, 'five cranes, each with its boom over the ship');

    // the lorries: two minutes of the traffic run through at once (a browser without a graphics card draws a few frames a second)
    await view(31, 21, 0.62);
    await page.waitForFunction(() => activeScene.trafficVisualState?.lorries?.sheets.tier, null, { timeout: 30000 });
    const lorries = await page.evaluate(() => {
      const scene = activeScene;
      const seen = { poses: {}, liveries: {}, through: 0, most: 0, astray: [] };
      const was = new Map();
      let time = scene.time.now + 1000;
      for (let k = 0; k < 2400; k += 1) {
        time += 50;
        updateTrafficVisuals.call(scene, time, 50);
        const list = scene.trafficVisualState.lorries.list;
        seen.most = Math.max(seen.most, list.length);
        list.forEach((l) => {
          seen.poses[l.textureDirection] = true;
          seen.liveries[l.model.livery] = true;
          if (was.has(l.id) && was.get(l.id) !== !!l.yard) seen.through += 1;
          was.set(l.id, !!l.yard);
          if (!l.yard && l.current.layer !== 'port' && mapData[l.current.row][l.current.col] !== ROAD) seen.astray.push(`${l.current.row}:${l.current.col}`);
        });
      }
      return { ...seen, poses: Object.keys(seen.poses).length, bent: Object.keys(seen.poses).filter((p) => Number(p.slice(1)) >= 8).length, liveries: Object.keys(seen.liveries).length, lorries: was.size };
    });
    assert.deepEqual(lorries.astray, [], 'on the roads');
    assert.ok(lorries.through >= 4 && lorries.bent >= 4 && lorries.liveries >= 4, `in and out at the gate, bent on the corners: ${JSON.stringify(lorries)}`);
    assert.ok(lorries.most <= 14, `no more than their number: ${JSON.stringify(lorries)}`);

    for (const turn of [0, 1, 2, 3]) {
      if (turn) await page.evaluate(() => rotateMap(activeScene, 1));
      await view(31, 21, 0.62);
      await speed('NORMAL');
      await page.waitForFunction(() => (activeScene.trafficVisualState?.lorries?.list ?? []).length > 3, null, { timeout: 20000 });
      let there = '';
      for (let k = 0; k < 60 && there !== 'cargo_exchange'; k += 1) { there = await alongside(); if (k) await page.waitForTimeout(200); }
      assert.equal(there, 'cargo_exchange', `a ship alongside on the map's turn ${turn}`);
      await page.waitForTimeout(1500);
      await speed('PAUSED');
      await page.waitForFunction(() => activeScene.trafficVisualState.lorries.list.every((l) => l.fade >= 1), null, { timeout: 30000 });
      await clock(13);
      await shot(`03-day-${turn}`);
      await clock(21);
      await page.waitForTimeout(1500);
      await shot(`04-night-${turn}`);
      // the gate and its fork from near by, in both lights
      await view(28, 22, 1.5);
      await shot(`08-gate-night-${turn}`);
      await clock(13);
      await page.waitForTimeout(800);
      await shot(`08-gate-day-${turn}`);
    }
    await page.evaluate(() => rotateMap(activeScene, 1));
    await clock(13);
    await speed('PAUSED');

    // longer by another drag along the quay; it has no gate of its own
    const longer = await page.evaluate(() => {
      city.population = 60000;              // (nobody lives here: they have left since, and the port with them off the unlocked list)
      const why = getPortEstateDrag({ row: 27, col: 32 }, { row: 35, col: 39 }).reason;
      const ok = commitPortEstateDrag(activeScene, { row: 27, col: 32 }, { row: 35, col: 39 });
      const root = getPortEstates()[0];
      return { why, ok, joins: getPortEstates()[1]?.joins, root: root.id, length: summarizePortEstateCity(root).length, gates: getPortEstateGates().size };
    });
    assert.deepEqual(longer, { why: '', ok: true, joins: longer.root, root: longer.root, length: 28, gates: 1 });
    await view(31, 26, 0.5);
    await shot('05-longer');

    // saved and loaded
    const reloaded = await page.evaluate(async () => {
      const was = JSON.stringify(city.portEstates);
      const count = Object.values(buildingData).filter((d) => d.portEstate).length;
      const save = decodeSaveDataForLoad(JSON.parse(JSON.stringify(buildSavePayload().save_data)));
      await ensureSaveBuildingTextures(activeScene, save);
      applySaveData(activeScene, save);
      return { same: JSON.stringify(getPortEstates()) === was, count: Object.values(buildingData).filter((d) => d.portEstate).length === count };
    });
    assert.deepEqual(reloaded, { same: true, count: true });
    await shot('06-loaded');

    // the gate bulldozed: the port goes, and its fork
    const gone = await page.evaluate(() => {
      const root = getPortEstates()[0];
      const [r, c] = getPortEstateGateId(root.id).split(':').map(Number);
      removeBuilding(activeScene, r, c, { notify: false });
      return { estates: getPortEstates().length, modules: Object.values(buildingData).filter((d) => d.portEstate).length, layers: [...activeScene.buildingSprites.values()].filter((s) => s.portLayer).length };
    });
    assert.deepEqual(gone, { estates: 0, modules: 0, layers: 0 });
    assert.equal(await roadKey(gate.road.row, gate.road.col), before, 'the road as it was');
    await shot('07-gone');
    assert.deepEqual(errors, [], 'no page errors');
    console.log(`port plan smoke ok: ${JSON.stringify({ cranes: grown.cranes, teu: grown.freight.teu, lorries })}; screenshots in ${path.relative(ROOT, OUT)}`);
  } finally {
    if (errors.length) console.log('page errors', errors.slice(0, 5));
    await browser?.close();
    await server?.close?.();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exit(1); });
