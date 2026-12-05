#!/usr/bin/env node
// The scenery past the map's edges (Norton 2026-12-05): the 區域景觀延伸 ring around the map
// (regional-landscape.js) - ground, forest, a road running on off the map, fog, the near edges'
// faces as grass - and the painted strips on its far lines (map-backdrop.js). Built when an edge
// comes into view, standing on the far side whichever way the map is turned, forest on land and
// coast on sea, the harbour skyline only in a harbour district, hidden while the map fills the view,
// kept in plain daylight with the lighting off, the near trees darkened at night, absent in Canvas
// mode; what lies across each side (landscape-scenery.js) - 元朗's farmland, fish ponds and
// villages, the town beside a far edge carried on behind it. Screenshots in test-results/map-backdrop/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/map-backdrop');
const LANDSCAPE_RING_TILES_IN_TEST = 16; // map-backdrop.js LANDSCAPE_RING_TILES

async function openPage(browser, server, query, errors) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
    path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
  await page.goto(`${process.env.BACKDROP_TEST_URL || `${server.url}/`}${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
  return page;
}

// 120 x 60: the first 40 columns land, the rest sea, so the far edge along row 0 is a third land
// and two thirds sea and the one along column 0 all land; a road runs off the map along row 30.
async function openCity(page, district) {
  await page.evaluate(async (district) => {
    setUiProfilePreference('desktop');
    await startNewGame('背景測試', { districtProfileId: district, terrain: { width: 120, height: 60, seed: 'backdrop',
      mapData: Array.from({ length: 60 }, (_, r) => Array.from({ length: 120 }, (_, c) => (r === 30 && c < 6 ? ROAD : c < 40 ? GROUND : WATER))),
      heightMap: Array.from({ length: 60 }, () => Array(120).fill(0)) } });
    setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
    city.timeOfDayMinutes = 12 * 60;
    city.weather = { ...(city.weather || {}), condition: 'clear', typhoonStage: null, rainWarning: null };
  }, district);
}

// The view on the top corner, at the farthest zoom; wait for the pictures and the rebuild.
async function lookAtTopCorner(page) {
  await page.evaluate(() => {
    const camera = activeScene.cameras.main;
    camera.setZoom(0.4);
    camera.centerOn(ORIGIN_X + activeScene.offsetX, activeScene.offsetY - TILE_IMAGE_HEIGHT + 260);
    camera.preRender?.();
    onMapViewChanged(activeScene);
    activeScene.mapBackdropCheckedAt = 0;
    updateDynamicLighting(activeScene);
  });
  await page.waitForFunction(() => {
    activeScene.mapBackdropCheckedAt = 0;
    updateDynamicLighting(activeScene);
    return !!activeScene.mapBackdrop && !activeScene.mapBackdropLoading;
  }, null, { timeout: 30000, polling: 250 });
}

function state(page) {
  return page.evaluate(() => {
    const backdrop = activeScene.mapBackdrop;
    const layers = {};
    backdrop?.images.forEach((image) => { layers[image.backdropLayer.id] = (layers[image.backdropLayer.id] || 0) + 1; });
    // the top corner the strips hang from is the top vertex of the tile drawn there
    const { row, col } = backdropVisualToTile(0, 0);
    const corner = getTileFaceGeometry(row, col, activeScene.offsetX, activeScene.offsetY).top;
    const landscape = activeScene.regionalLandscape;
    return {
      built: !!backdrop, visible: !!backdrop?.containers.every((c) => c.visible), layers,
      ring: landscape ? { trees: landscape.trees, roads: landscape.roads, fog: landscape.fogQuads.length, visible: landscape.containers.every((c) => c.visible),
        // (laid flat on the ground: the map's road pictures hang kerbs past the tile, which stood up on the open ring)
        flatRoads: landscape.containers.flatMap((c) => c.list).filter((image) => String(image.texture?.key).startsWith('landscape_road_')).length } : null,
      grassSkirt: typeof getLandscapeSkirtFill === 'function' && !!getLandscapeSkirtFill(activeScene),
      skyline: !!backdrop?.skyline,
      anchors: backdrop?.containers.map((c) => [c.backdropMatrix.tx, c.backdropMatrix.ty]),
      // the strips stand on the ring's far lines, which meet the ring's width above the map's corner
      corner: [corner.x, corner.y - LANDSCAPE_RING_TILES * TILE_HEIGHT], rotation: mapRotation,
      loaded: ['backdrop_far', 'backdrop_coast', 'backdrop_mid', 'backdrop_near', 'backdrop_harbour'].filter((key) => activeScene.textures.exists(key)),
      tint: backdrop?.images.find((image) => image.backdropLayer.id === 'farLand')?.tintTopLeft,
    };
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'backdrop-'));
  const server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite') });
  const browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const errors = [];
  try {
    const page = await openPage(browser, server, '', errors);
    await openCity(page, '');
    const before = await page.evaluate(() => ['backdrop_far', 'backdrop_near'].filter((key) => activeScene.textures.exists(key)));
    assert.deepEqual(before, [], 'no backdrop pictures before an edge is seen');

    await lookAtTopCorner(page);
    let s = await state(page);
    assert.ok(s.built && s.visible, 'built and shown with the top corner in view');
    for (const id of ['farLand', 'farSea', 'coast', 'mid', 'near']) assert.ok(s.layers[id] > 0, `${id} stands along a mixed edge`);
    assert.equal(s.layers.harbour, undefined, 'no skyline outside a harbour district');
    assert.deepEqual(s.anchors[0], s.corner, 'the strips stand at the top corner of the ring around the drawn map');
    assert.ok(s.ring && s.ring.visible && s.ring.trees > 100 && s.ring.fog > 0, `the ring around the map: ${JSON.stringify(s.ring)}`);
    assert.equal(s.ring.roads, LANDSCAPE_RING_TILES_IN_TEST, 'the road off the map runs on across the ring');
    assert.equal(s.ring.flatRoads, LANDSCAPE_RING_TILES_IN_TEST, 'flat on the ground, the road picture\'s top face only');
    assert.ok(s.grassSkirt, 'the near edges\' faces are grass with the ring there');
    await page.screenshot({ path: path.join(OUT, 'top-corner.png') });
    console.log('PASS: built on sight, land and sea layers, the ring with its forest, road and fog', JSON.stringify(s.layers), JSON.stringify(s.ring));

    // every turn of the map: still on its far edges
    for (let turn = 1; turn <= 4; turn++) {
      await page.evaluate(() => rotateMap(activeScene, 1));
      await lookAtTopCorner(page);
      s = await state(page);
      assert.deepEqual(s.anchors[0], s.corner, `turn ${s.rotation}: anchored at the new top corner`);
      assert.ok(s.visible, `turn ${s.rotation}: shown`);
    }
    console.log('PASS: follows all four turns of the map');

    // the view stays over the map: dragged far past the top corner, its centre stops on it
    const held = await page.evaluate(() => {
      const camera = activeScene.cameras.main;
      camera.setZoom(0.4);
      camera.scrollX -= 200000;
      camera.scrollY -= 200000;
      updateTerrainViewportCulling(activeScene, true);
      const { row, col } = backdropVisualToTile(0, 0);
      const corner = getTileFaceGeometry(row, col, activeScene.offsetX, activeScene.offsetY).top;
      return { centre: [camera.scrollX + camera.width / 2, camera.scrollY + camera.height / 2].map(Math.round), corner: [corner.x, corner.y].map(Math.round) };
    });
    assert.deepEqual(held.centre, held.corner, `dragged off the map, the view stops at its top corner: ${JSON.stringify(held)}`);
    await page.evaluate(() => { onMapViewChanged(activeScene); activeScene.mapBackdropCheckedAt = 0; updateDynamicLighting(activeScene); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'furthest-view.png') });
    console.log('PASS: the view stays over the map');

    // close in on the middle: nothing drawn
    const hidden = await page.evaluate(() => {
      const camera = activeScene.cameras.main;
      camera.setZoom(3);
      const centre = getTileFaceGeometry(30, 60, activeScene.offsetX, activeScene.offsetY).center;
      camera.centerOn(centre.x, centre.y);
      camera.preRender?.();
      onMapViewChanged(activeScene);
      updateDynamicLighting(activeScene);
      return activeScene.mapBackdrop.containers.some((c) => c.visible) || activeScene.regionalLandscape.containers.some((c) => c.visible);
    });
    assert.equal(hidden, false, 'hidden while the map fills the view');
    console.log('PASS: hidden close in');

    // sunset colours it; with the lighting off it stays, untinted
    await lookAtTopCorner(page);
    const sunset = await page.evaluate(() => {
      city.timeOfDayMinutes = 17 * 60 + 52;
      updateDynamicLighting(activeScene);
      const fog = activeScene.mapBackdrop.images.find((i) => i.backdropLayer.id === 'farLand').backdropFog;
      // (the sky's horizon colour, darkened as the countryside is once night's extra darkness begins)
      const haze = backdropMixColor(getSkyVisualState(17 * 60 + 52, getCloudDensityTier()).horizon, 0x000000, activeScene.nightRemoteExtraAlpha || 0);
      return { fog: fog.tintTopLeft, fill: fog.tintFill, haze };
    });
    assert.deepEqual(sunset, { fog: sunset.haze, fill: true, haze: sunset.haze }, 'the far range is fogged in the sunset sky\'s colour');
    const off = await page.evaluate(() => {
      setDynamicLightingEnabled(false); updateDynamicLighting(activeScene);
      const result = { visible: activeScene.mapBackdrop.containers.every((c) => c.visible), tint: activeScene.mapBackdrop.images[0].tintTopLeft };
      setDynamicLightingEnabled(true);
      return result;
    });
    assert.deepEqual(off, { visible: true, tint: 0xffffff }, 'lighting off: shown in plain daylight');
    // night: the near side's trees (over the ground's night pass) take the map's trees' tint
    const night = await page.evaluate(() => {
      city.timeOfDayMinutes = 22 * 60;
      updateDynamicLighting(activeScene);
      const camera = activeScene.cameras.main;
      const { rows } = getBackdropVisualSize();
      // the ring in front of the map's near edge where it is land (columns under 40), six tiles out
      const [u, v] = [20, rows + 6];
      camera.centerOn(ORIGIN_X + activeScene.offsetX + (u - v) * 50, activeScene.offsetY - TILE_IMAGE_HEIGHT + (u + v) * 25);
      camera.preRender?.();
      onMapViewChanged(activeScene);
      updateDynamicLighting(activeScene);
      const landscape = activeScene.regionalLandscape;
      const near = landscape.nearTrees.list.filter((sprite) => sprite.visible);
      const extra = activeScene.nightRemoteExtraAlpha || 0;
      // the ring takes night's extra darkness away from the lights as the map does (2026-12-05: the
      // map went dark at night and the ring stayed light); the outer corner of a quad has all of it
      const outer = landscape.nightQuads.filter((quad) => quad.visible).map((quad) => Math.max(quad.alphaTopLeft, quad.alphaTopRight, quad.alphaBottomLeft, quad.alphaBottomRight));
      const strip = activeScene.mapBackdrop.images.find((image) => image.backdropLayer.id === 'near');
      return {
        count: near.length, extra, quads: outer.length, quadMax: Math.max(0, ...outer),
        tinted: near.filter((sprite) => sprite.tintTopLeft === scaleNightTint(activeScene.__nightPropTint ?? 0xffffff,
          1 - getLandscapeRemoteDim(activeScene, landscape.cols, landscape.rows, ...sprite.landscapeTile, landscape.tileLit(...sprite.landscapeTile)))).length,
        stripTint: strip.tintTopLeft, stripExpected: backdropMixColor(0xffffff, 0x000000, extra), tint: activeScene.__nightPropTint,
      };
    });
    assert.ok(night.extra > 0, `night has its extra darkness away from the lights here: ${JSON.stringify(night)}`);
    assert.ok(night.quads > 0 && Math.abs(night.quadMax - night.extra) < 1e-6, `the ring takes it, all of it out in the countryside: ${JSON.stringify(night)}`);
    assert.equal(night.stripTint, night.stripExpected, 'the painted scenery takes it too');
    assert.ok(night.count > 0 && night.tinted === night.count && night.tint !== 0xffffff, `the near trees in view take the night tint and that darkness: ${JSON.stringify(night)}`);
    await page.screenshot({ path: path.join(OUT, 'near-night.png') });
    console.log('PASS: sunset colour, lighting off, near trees at night', JSON.stringify(night));

    // 方案三, what lies across each side: 元朗's ring has farmland, fish ponds and villages (the
    // game's 丁屋 and 祠堂, fetched as a browser needs them)
    await openCity(page, 'yuen-long');
    await lookAtTopCorner(page);
    const rural = await (await page.waitForFunction(() => {
      activeScene.mapBackdropCheckedAt = 0;
      updateDynamicLighting(activeScene);
      const landscape = activeScene.regionalLandscape;
      if (!landscape?.farBuildingSprites.length) return null;
      const { cols, rows } = getBackdropVisualSize();
      return { parcels: landscape.parcels, plots: landscape.plots, houses: landscape.farBuildingSprites.length, scenery: getLandscapeSideScenery(cols, rows),
        pictures: ['veg', 'sprout', 'fallow', 'rough', 'pond', 'pondAerated'].every((kind) => activeScene.textures.exists(`landscape_field_${kind}_u`)) };
    }, null, { timeout: 60000, polling: 250 })).jsonValue();
    assert.ok(Object.values(rural.scenery).includes('plains'), `元朗's sides: ${JSON.stringify(rural.scenery)}`);
    assert.ok(rural.plots > 0 && rural.parcels.field + rural.parcels.pond > 0 && rural.pictures, `farmland and fish ponds: ${JSON.stringify(rural)}`);
    assert.ok(rural.parcels.village > 0 && rural.houses > 0, `villages: ${JSON.stringify(rural)}`);
    await page.screenshot({ path: path.join(OUT, 'yuen-long.png') });
    console.log('PASS: 元朗 - farmland, fish ponds, villages', JSON.stringify(rural.parcels));

    // the town beside the far edge carries on behind it (never in front), its art kept from eviction,
    // and at night the houses there darken as the map's unlit ones do, in their own haze
    const placed = await page.evaluate(() => {
      const models = houseModelSets.house2x2.filter((model) => !model.legacy);
      let count = 0;
      for (let col = 0; col < 38; col += 2) {
        const model = models[col % models.length];
        if (!canPlaceBuildingFootprint(0, col, 2, 2)) continue;
        placeHouseModel(activeScene, 0, col, 'house2x2', model.key);
        count += 1;
      }
      return count;
    });
    const town = await (await page.waitForFunction((placed) => {
      const standing = Object.values(buildingData).filter((record) => record?.type === 'residential').length;
      if (standing < placed) return null;
      activeScene.__landscapeSceneryKeyAt = 0;
      activeScene.mapBackdropCheckedAt = 0;
      updateDynamicLighting(activeScene);
      const landscape = activeScene.regionalLandscape;
      if (!landscape?.townSprites.length) return null;
      const keys = getRegionalLandscapeTextureKeys();
      return {
        town: landscape.parcels.town, sprites: landscape.townSprites.length,
        allFar: landscape.farBuildingSprites.every((sprite) => sprite.landscapeTile[0] < 0 || sprite.landscapeTile[1] < 0),
        kept: landscape.townSprites.every((sprite) => keys.has(sprite.landscapeDayKey)),
      };
    }, placed, { timeout: 60000, polling: 250 })).jsonValue();
    assert.ok(placed > 0 && town.town > 0 && town.sprites > 0, `the town carried on: ${JSON.stringify({ placed, ...town })}`);
    assert.ok(town.allFar, 'houses and town only behind the far edges');
    assert.ok(town.kept, 'their art is kept from the zone art\'s eviction');
    const farNight = await page.evaluate(() => {
      city.timeOfDayMinutes = 22 * 60;
      updateDynamicLighting(activeScene);
      updateDynamicLighting(activeScene);
      const sprites = activeScene.regionalLandscape.farBuildingSprites.filter((sprite) => sprite.visible && !String(sprite.texture.key).startsWith('bl_night__'));
      return { count: sprites.length, dark: sprites.filter((sprite) => sprite.tintTopLeft !== 0xffffff).length,
        hazed: sprites.filter((sprite) => sprite.landscapeFogTwin?.tintFill).length };
    });
    assert.ok(farNight.count > 0 && farNight.dark === farNight.count && farNight.hazed === farNight.count, `far houses at night: ${JSON.stringify(farNight)}`);
    await page.screenshot({ path: path.join(OUT, 'town-night.png') });
    console.log('PASS: the town carried on behind the map, its houses at night', JSON.stringify(town), JSON.stringify(farNight));

    // a harbour district: the skyline on its long stretch of sea
    await openCity(page, 'victoria-harbour');
    await lookAtTopCorner(page);
    s = await state(page);
    assert.ok(s.skyline && s.layers.harbour > 0 && s.layers.harbourNight > 0, 'the harbour skyline on the sea edge');
    await page.screenshot({ path: path.join(OUT, 'harbour.png') });
    console.log('PASS: harbour skyline');
    await page.close();

    // Canvas mode: none
    const canvas = await openPage(browser, server, '?renderer=canvas', errors);
    const canvasState = await canvas.evaluate(async () => {
      await startNewGame('背景測試', {});
      updateDynamicLighting(activeScene);
      return { canvas: activeScene.sys.game.renderer.type === Phaser.CANVAS, backdrop: !!activeScene.mapBackdrop };
    });
    if (canvasState.canvas) assert.equal(canvasState.backdrop, false, 'Canvas mode has no backdrop');
    else console.log('SKIP: Canvas mode is the browser version\'s only (BACKDROP_TEST_URL=http://127.0.0.1:4173/ for the built game)');
    await canvas.close();

    assert.deepEqual(errors, [], 'no page errors');
    console.log(`PASS: map backdrop. Screenshots: ${OUT}`);
  } finally {
    await browser.close(); await server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
