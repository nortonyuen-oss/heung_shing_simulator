#!/usr/bin/env node
// Screenshots for the official site's 新手教學 (docs/tutorial.html) and 進階遊玩手冊 (docs/guide.html):
// the built web game (release/web: npm run build:web) in headless Chrome, played step by step the way
// the tutorial tells a new player to, in each of the site's four languages, with the parts each step
// talks about ringed and numbered. Output: docs/assets/guide/<lang>/<name>.webp (1280x720).
//
//   node scripts/site-guide-shots.js                 every language, every shot
//   node scripts/site-guide-shots.js zh-HK en        those languages
//   ONLY=road,plant node scripts/site-guide-shots.js  those shots (the steps before them still run, the
//                                                     ones after the last of them do not)
//   GAME_URL=http://127.0.0.1:4173/ ...               a preview server already running
//
// Needs Chrome with a GPU (--use-angle=metal): SwiftShader draws the map too slowly to be useful.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
const { chromium } = require('playwright-core');
const sharp = require('sharp');

const SITE_LANGUAGES = { 'zh-HK': 'zhHant', 'zh-TW': 'zhTW', en: 'en', ja: 'ja' };
const CITY_NAMES = { 'zh-HK': '香城', 'zh-TW': '香城', en: 'Heung Shing', ja: '香城' };
const OUT = path.join(ROOT, 'docs/assets/guide');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
// ONLY's tutorial shots not yet taken in this language: once none are left the tutorial stops, so a
// later step that has broken cannot keep the shots asked for from every language
let pendingShots = null;
class AllShotsTaken extends Error {}
const languages = process.argv.slice(2).filter((a) => SITE_LANGUAGES[a]);

// ── in the page: rings and numbers, tiles to screen pixels, fast-forward ─────────────────────────
const PAGE_HELPERS = () => {
  const ACCENT = '#e8452c';
  window.__annoClear = () => { document.getElementById('guide-anno')?.remove(); };
  const rectOf = (it) => {
    if (it.rect) return { x: it.rect[0], y: it.rect[1], w: it.rect[2], h: it.rect[3] };
    if (it.tile) {
      const p = window.__tileScreen(it.tile[0], it.tile[1]);
      const s = it.size || 60;
      return { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s };
    }
    const sels = it.sels || [it.sel];
    let box = null;
    sels.forEach((sel) => {
      const el = [...document.querySelectorAll(sel)].find((e) => {
        const b = e.getBoundingClientRect();
        return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden';
      });
      if (!el) return;
      const b = el.getBoundingClientRect();
      box = box ? { l: Math.min(box.l, b.left), t: Math.min(box.t, b.top), r: Math.max(box.r, b.right), b: Math.max(box.b, b.bottom) }
        : { l: b.left, t: b.top, r: b.right, b: b.bottom };
    });
    return box && { x: box.l, y: box.t, w: box.r - box.l, h: box.b - box.t };
  };
  // items: { sel | sels | rect | tile, label, pos: tl tr bl br l r t b, pad }
  window.__anno = (items) => {
    window.__annoClear();
    const root = document.createElement('div');
    root.id = 'guide-anno';
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
    document.body.appendChild(root);
    const missing = [];
    items.forEach((it) => {
      const r = rectOf(it);
      if (!r) { missing.push(it.sel || String(it.sels)); return; }
      const pad = it.pad ?? 4;
      const box = document.createElement('div');
      box.style.cssText = `position:absolute;left:${r.x - pad}px;top:${r.y - pad}px;width:${r.w + pad * 2}px;height:${r.h + pad * 2}px;`
        + `border:3px solid ${ACCENT};border-radius:${it.round ?? 8}px;box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 12px rgba(0,0,0,.45);`;
      root.appendChild(box);
      if (it.label == null) return;
      const size = 32;
      const pos = it.pos || 'tl';
      let x = r.x - pad - size / 2;
      let y = r.y - pad - size / 2;
      if (pos.includes('r')) x = r.x + r.w + pad - size / 2;
      if (pos.includes('b')) y = r.y + r.h + pad - size / 2;
      if (pos === 'l') { x = r.x - pad - size - 6; y = r.y + r.h / 2 - size / 2; }
      if (pos === 'r') { x = r.x + r.w + pad + 6; y = r.y + r.h / 2 - size / 2; }
      if (pos === 't') { x = r.x + r.w / 2 - size / 2; y = r.y - pad - size - 6; }
      if (pos === 'b') { x = r.x + r.w / 2 - size / 2; y = r.y + r.h + pad + 6; }
      x = Math.max(2, Math.min(innerWidth - size - 2, x));
      y = Math.max(2, Math.min(innerHeight - size - 2, y));
      const n = document.createElement('div');
      n.textContent = it.label;
      n.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;border-radius:50%;background:${ACCENT};`
        + 'color:#fff;font:700 18px/32px "Helvetica Neue",Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.5);';
      root.appendChild(n);
    });
    return missing;
  };
  window.__tileScreen = (row, col) => {
    const scene = activeScene;
    const cam = scene.cameras.main;
    const c = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY).center;
    const canvas = scene.sys.game.canvas.getBoundingClientRect();
    const sx = (c.x - cam.worldView.x) * cam.zoom + cam.x;
    const sy = (c.y - cam.worldView.y) * cam.zoom + cam.y;
    return { x: canvas.left + sx * canvas.width / scene.scale.width, y: canvas.top + sy * canvas.height / scene.scale.height };
  };
  window.__view = (row, col, zoom) => {
    const scene = activeScene;
    const cam = scene.cameras.main;
    for (let i = 0; i < 12 && Math.abs(cam.zoom - zoom) > 0.01; i++) changeMapZoom(scene, cam.zoom < zoom ? 1 : -1);
    const c = getTileFaceGeometry(row, col, scene.offsetX, scene.offsetY).center;
    cam.centerOn(c.x, c.y);
    if (typeof updateMapNavigationControls === 'function') updateMapNavigationControls();
    return cam.zoom;
  };
  // the calendar is driven by environment minutes: step them a day at a time and settle each pulse
  window.__ff = async (months) => {
    setGameSpeed(GAME_SPEEDS.PAUSED);
    const scene = activeScene;
    const end = city.year * 12 + city.month + months;
    for (let guard = 0; guard < 4000 && city.year * 12 + city.month < end; guard++) {
      const from = getEnvironmentMinutes();
      const step = getMinutesPerCalendarDay(city.month, city.year);
      city.environmentMinutes = from + step;
      advanceCalendarForEnvironmentMinutes(scene, from, from + step);
      flushCitySimulationPulses();
      if (guard % 8 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    updateHUD();
    return { date: [city.year, city.month], population: city.population, budget: Math.round(city.budget) };
  };
  // daylight for the pictures, whatever day the city has reached
  window.__noon = (clock = 720) => {
    // (environment minute 0 is 06:00; timeOfDayMinutes is the clock itself)
    const base = Math.floor(getEnvironmentMinutes() / 1440) * 1440;
    city.environmentMinutes = base + clock - 360;
    city.timeOfDayMinutes = clock;
    if (typeof alignCalendarDayToEnvironment === 'function') alignCalendarDayToEnvironment();
    if (typeof updateDynamicLighting === 'function') updateDynamicLighting(activeScene);
    updateHUD();
  };
  // a department's flyout (and one of its groups) open, as if the player had it open
  window.__showFlyout = (category, group) => {
    const button = document.querySelector(`[data-tool-category="${category}"]`);
    const panel = document.querySelector(`.tool-flyout[data-tool-panel="${category}"]`);
    if (!button || !panel) return false;
    openToolCategory(button, panel);
    if (group) {
      const g = panel.querySelector(`[data-tool-group="${group}"]`);
      if (g && panel.querySelector(`[data-tool-group-items="${group}"]`)?.hidden) toggleToolGroup(g);
    }
    return true;
  };
  window.__rect = (r0, c0, r1, c1) => {
    const out = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push([r, c]);
    return out;
  };
  // a tool laid without the mouse (the parts of the city a picture does not show being built)
  window.__lay = (tool, cells) => {
    selectedTool = tool;
    let ok = 0;
    cells.forEach(([r, c]) => { const res = applyToolAt(activeScene, r, c); if (res?.changed) ok += 1; });
    if (typeof updatePowerGrid === 'function') updatePowerGrid(activeScene);
    updateHUD();
    return ok;
  };
  return true;
};

// ── in Node: the mouse on tiles, the tool menu ──────────────────────────────────────────────────
const tile = (page, r, c) => page.evaluate(([r, c]) => __tileScreen(r, c), [r, c]);
async function pick(page, category, tool, group = null) {
  if (!(await page.locator(`[data-tool="${tool}"]:visible`).count())) {
    await page.evaluate(([c, g]) => __showFlyout(c, g), [category, group]);
    await page.waitForTimeout(350);
  }
  await page.locator(`[data-tool="${tool}"]:visible`).first().click();
  await page.waitForTimeout(300);
  // the tool stays chosen; its menu folds away so the mouse can reach the map under it
  await page.evaluate(() => { closeToolCategoryFlyouts(); if (typeof closeZoneDensityMenu === 'function') closeZoneDensityMenu(); });
  await page.waitForTimeout(150);
}
async function drag(page, from, to, { release = true, steps = 12 } = {}) {
  const a = await tile(page, ...from);
  const b = await tile(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(300);
  if (release) await up(page);
}
async function up(page) { await page.mouse.up(); await page.waitForTimeout(350); }
async function hover(page, r, c) {
  const a = await tile(page, r, c);
  await page.mouse.move(a.x - 4, a.y);
  await page.mouse.move(a.x, a.y);
  await page.waitForTimeout(350);
}
async function clickTile(page, r, c) {
  await hover(page, r, c);
  const a = await tile(page, r, c);
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(400);
}
async function closeFlyouts(page) {
  await page.keyboard.press('Escape');
  await page.mouse.move(900, 860);
  await page.waitForTimeout(250);
}

async function shoot(page, lang, name, annotations = [], { flyout = null, group = null } = {}) {
  if (ONLY && !ONLY.has(name)) return;
  if (flyout) { await page.evaluate(([c, g]) => __showFlyout(c, g), [flyout, group]); await page.waitForTimeout(300); }
  await page.evaluate(() => { updateHUD(); document.querySelectorAll('.toast, #toast-container').forEach((e) => { e.style.visibility = 'hidden'; }); });
  const missing = await page.evaluate((a) => __anno(a), annotations);
  if (missing.length) console.warn(`  ${name}: nothing to ring for ${missing.join(', ')}`);
  await page.waitForTimeout(250);
  const png = await page.screenshot();
  await page.evaluate(() => __annoClear());
  if (flyout) await page.evaluate(() => closeToolCategoryFlyouts());
  const file = path.join(OUT, lang, `${name}.webp`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(png).resize(1280, 720).webp({ quality: 80, effort: 5 }).toFile(file);
  console.log(`  ${lang}/${name}.webp ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  if (pendingShots) {
    pendingShots.delete(name);
    if (![...pendingShots].some((n) => !n.startsWith('phone-'))) throw new AllShotsTaken();
  }
}

// ── the tutorial, step by step ──────────────────────────────────────────────────────────────────
// The city: 上水 (one star, flat), a road along row 128 and one up column 130; a coal plant south-east
// joined by a power line; homes north of the road, shops south of it, industry by the plant.
async function tutorial(page, lang) {
  const shot = (name, a, o) => shoot(page, lang, name, a, o);
  // the title screen
  await page.waitForFunction(() => document.querySelector('#btn-new-game')?.offsetParent);
  await page.waitForTimeout(1500);
  await shot('title', [
    { sel: '#btn-campaign', label: 1, pos: 'l' }, { sel: '#btn-new-game', label: 2, pos: 'l' },
    { sel: '#btn-continue', label: 3, pos: 'l' }, { sel: '#btn-import-city', label: 4, pos: 'l' },
  ]);

  // a new city
  await page.click('#btn-new-game');
  await page.waitForTimeout(900);
  await page.click('[data-source-id="hk-district:sheung-shui"]');
  await page.waitForTimeout(700);
  await page.fill('#city-name-input', CITY_NAMES[lang]);
  await page.evaluate(() => { const c = document.getElementById('newgame-transport-expansion'); if (!c.checked) c.click(); });
  await page.waitForTimeout(300);
  await shot('new-city', [
    { sel: '.setup-tabs', label: 1 }, { sel: '[data-source-id="hk-district:sheung-shui"]', label: 2, pos: 'bl' },
    { sel: '.setup-district-intro', label: 3 }, { sel: '#city-name-input', label: 4 },
    { sel: '#newgame-start-year', label: 5 }, { sel: '#newgame-road-tile-set', label: 6, pos: 'tr' },
    { sel: '.setup-switch:has(#newgame-transport-expansion)', label: 7 },
    { sel: '.setup-switch:has(#newgame-sandbox)', label: 8 }, { sel: '#btn-start-city', label: 9, pos: 'tr' },
  ]);

  await page.click('#btn-start-city');
  await page.waitForFunction(() => typeof activeScene !== 'undefined' && activeScene && getComputedStyle(document.getElementById('landing-screen')).display === 'none', null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { setGameSpeed(GAME_SPEEDS.PAUSED); __noon(); __view(128, 130, 0.8); });
  await page.waitForTimeout(800);
  await shot('screen', [
    { sel: '#topbar-city-plate', label: 1, pos: 'br' }, { sel: '#play-mode-switch', label: 2, pos: 'b' },
    { sels: ['#topbar-primary .topbar-chip', '#topbar-weather-chip'], label: 3, pos: 'b' },
    { sel: '#topbar-speed', label: 4, pos: 'b' }, { sel: '#topbar-more-btn', label: 5, pos: 'bl' },
    { sel: '#topbar-kpis', label: 6, pos: 'b' }, { sel: '#tool-menu', label: 7, pos: 'r' },
    { sel: '.map-zoom-control', label: 8, pos: 'l' }, { sel: '#city-minimap', label: 9, pos: 'l' },
    { sel: '#status-pill', label: 10, pos: 't' }, { sel: '#status-ticker-main', label: 11, pos: 't' },
    { sel: '#status-index-main', label: 12, pos: 't' }, { sel: '#status-more-btn', label: 13, pos: 't' },
  ]);

  // 1 a road
  await pick(page, 'roads', 'road');
  await drag(page, [128, 118], [128, 142], { release: false });
  await shot('road', [
    { sel: '[data-tool-category="roads"]', label: 1, pos: 'l' }, { sel: '[data-tool="road"]', label: 2, pos: 'r' },
  ], { flyout: 'roads' });
  await up(page);
  await pick(page, 'roads', 'road');
  await drag(page, [120, 130], [136, 130]);
  await closeFlyouts(page);

  // 2 a power plant
  await pick(page, 'power', 'power-coal');
  await hover(page, 131, 139);
  await shot('plant', [
    { sel: '[data-tool-category="power"]', label: 1, pos: 'l' }, { sel: '[data-tool="power-coal"]', label: 2, pos: 'r' },
    { sel: '[data-tool="power-solar"]', label: 3, pos: 'r' },
  ], { flyout: 'power' });
  await clickTile(page, 131, 139);
  await closeFlyouts(page);

  // 3 a power line from the plant to the road
  await pick(page, 'power', 'power-line');
  await drag(page, [130, 140], [129, 140], { release: false });
  await shot('power-line', [{ sel: '[data-tool="power-line"]', label: 1, pos: 'r' }], { flyout: 'power' });
  await up(page);
  await closeFlyouts(page);

  // 4 homes
  // (a click on 住宅區 takes the tool up and opens its density menu; the menu closes on a click)
  await page.click('[data-tool-category="zones"]');
  await page.waitForTimeout(350);
  await page.click('.tool-row[data-tool="zone-res"]');
  await page.waitForTimeout(500);
  await shot('density', [
    { sel: '[data-tool="zone-res"]', label: 1, pos: 'l' }, { sel: '#zone-density-menu', label: 2, pos: 'r' },
  ]);
  await page.evaluate(() => { closeToolCategoryFlyouts(); closeZoneDensityMenu(); });
  await page.mouse.move(900, 600);
  await page.waitForTimeout(400);
  await drag(page, [124, 119], [127, 129], { release: false });
  await shot('zone-res', [{ sel: '[data-tool="zone-res"]', label: 1, pos: 'r' }], { flyout: 'zones' });
  await up(page);

  // 5 shops and industry (the lot east of the shops stays free for the bus depot)
  await pick(page, 'zones', 'zone-com');
  await page.mouse.move(900, 600);
  await drag(page, [129, 119], [130, 124]);
  await pick(page, 'zones', 'zone-ind');
  await page.mouse.move(900, 600);
  await drag(page, [129, 133], [131, 137], { release: false });
  await shot('zone-ci', [
    { sel: '[data-tool="zone-com"]', label: 1, pos: 'r' }, { sel: '[data-tool="zone-ind"]', label: 2, pos: 'r' },
  ], { flyout: 'zones' });
  await up(page);
  await closeFlyouts(page);

  // 6 time: the town grows
  await page.evaluate(() => __ff(10));
  await page.evaluate(() => { __noon(); __view(127, 129, 0.8); });
  await page.waitForTimeout(1200);
  await shot('grow', [
    { sel: '#topbar-speed', label: 1, pos: 'b' }, { sel: '#status-pill', label: 2, pos: 't' },
    { sels: ['#topbar-funds', '#topbar-population'], label: 3, pos: 'b' },
  ]);

  // 7 a fire station, and its cover on the info map
  await page.evaluate(() => { if (city.budget < 4000) city.budget = 4000; updateHUD(); });
  await pick(page, 'services', 'fire-station', 'safety-health');
  await hover(page, 125, 132);
  await shot('fire-station', [
    { sel: '[data-tool-category="services"]', label: 1, pos: 'l' }, { sel: '[data-tool-group="safety-health"]', label: 2, pos: 'r' },
    { sel: '[data-tool="fire-station"]', label: 3, pos: 'r' },
  ], { flyout: 'services', group: 'safety-health' });
  await clickTile(page, 125, 132);
  await closeFlyouts(page);
  await page.evaluate(() => { __showFlyout('maps'); });
  await page.waitForTimeout(300);
  await page.locator('[data-action="open-overlay-maps"]:visible').click();
  await page.waitForTimeout(700);
  await page.click('#overlay-window [data-overlay="fire"]');
  await page.waitForTimeout(900);
  await shot('info-map', [
    { sel: '[data-tool-category="maps"]', label: 1, pos: 'r' }, { sel: '#overlay-window [data-overlay="fire"]', label: 2, pos: 'l' },
    { sel: '#overlay-window', label: 3, pos: 'tr', pad: 2 },
  ]);
  await page.evaluate(() => { document.querySelector('#overlay-window [data-overlay="fire"]')?.click(); if (typeof closeOverlayWindow === 'function') closeOverlayWindow(); else document.getElementById('overlay-window').style.display = 'none'; });

  // 8 money: the drawer under 更多訊息 (the minimap folded: it sits over the tax rate) and the budget window
  await page.evaluate(() => __ff(2));
  await page.evaluate(() => { __noon(); __view(127, 129, 0.8); });
  await page.click('#city-minimap-toggle');
  await page.click('#status-more-btn');
  await page.waitForTimeout(700);
  await shot('money', [
    { sel: '#status-more-btn', label: 1, pos: 't' }, { sel: '.tax-row', label: 2, pos: 't' },
    { sel: '#budget-roads', sels: ['.budget-slider-row'], label: 3, pos: 't' },
    { sel: '.loan-btn', sels: ['.loan-btn[data-loan-option="0"]', '.loan-btn[data-loan-option="2"]'], label: 4, pos: 't' },
    { sel: '#budget-open-window', label: 5, pos: 'r' },
  ]);
  await page.click('#budget-open-window');
  await page.waitForTimeout(700);
  await shot('budget-window', [{ sel: '#budget-window', label: 1, pos: 'l', pad: 2 }]);
  await page.evaluate(() => { closeBudgetWindow(); });
  await page.click('#status-more-btn');
  await page.click('#city-minimap-toggle');
  await page.waitForTimeout(400);

  // 9 schools, hospitals and parks as the town grows
  await pick(page, 'services', 'primary-school', 'education');
  await hover(page, 121, 125);
  await shot('services', [
    { sel: '[data-tool-group="education"]', label: 1, pos: 'r' }, { sel: '[data-tool-category="parks"]', label: 2, pos: 'r' },
  ], { flyout: 'services', group: 'education' });
  await closeFlyouts(page);

  // 10 tile query: why a building does (not) grow
  await page.click('[data-tool-category="inspect"]');
  await page.waitForTimeout(300);
  const house = await page.evaluate(() => {
    const ids = Object.entries(buildingData).filter(([, b]) => b.type === 'residential').map(([id]) => id.split(':').map(Number));
    ids.sort((p, q) => (Math.abs(p[0] - 126) + Math.abs(p[1] - 124)) - (Math.abs(q[0] - 126) + Math.abs(q[1] - 124)));
    return ids[0];
  });
  if (house) await clickTile(page, house[0], house[1]);
  await page.waitForTimeout(500);
  await shot('inspect', [
    { sel: '[data-tool-category="inspect"]', label: 1, pos: 'r' },
    { sel: '#inspect-panel', label: 2, pos: 'l', pad: 2 },
  ]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.querySelectorAll('#inspect-panel .close, #inspect-panel [aria-label]').forEach((b) => { if (/×|close/i.test(b.textContent + b.getAttribute('aria-label'))) b.click(); }); });
  await closeFlyouts(page);

  // the town to 3,000 people (buses open then): more homes, shops and a second street, off camera
  await page.evaluate(async () => {
    city.budget += 30000;
    __lay('police-station', [[131, 131]]);
    __lay('road', __rect(120, 118, 120, 142));
    __lay('zone-res', __rect(121, 131, 127, 141));
    __lay('zone-res', __rect(121, 119, 123, 129));
    __lay('zone-res', __rect(117, 119, 119, 141));
    __lay('zone-com', __rect(129, 131, 130, 132));
    __lay('zone-com', __rect(132, 119, 133, 124));
    for (let i = 0; i < 12 && city.population < 3200; i++) await __ff(6);
    return city.population;
  });

  // 11 the transport company: the first bus line
  await page.locator('#play-mode-switch button').nth(1).click();
  await page.waitForTimeout(900);
  await page.evaluate(() => { __noon(); __view(128, 128, 0.8); });
  await page.waitForTimeout(800);
  await shot('transport', [
    { sel: '#play-mode-switch', label: 1, pos: 'b' }, { sel: '[data-tool-category="transport"]', label: 2, pos: 'r' },
    { sel: '#transport-checklist', label: 3, pos: 'r', pad: 2 },
    { sel: '#topbar-kpis', label: 4, pos: 'b' },
  ]);
  await pick(page, 'transport', 'bus-stop');
  await hover(page, 128, 122);
  await shot('bus-stop', [{ sel: '[data-tool="bus-stop"]', label: 1, pos: 'r' }, { tile: [128, 122], size: 70, label: 2, pos: 'tr' }], { flyout: 'transport' });
  await clickTile(page, 128, 122);
  await clickTile(page, 128, 138);
  await closeFlyouts(page);
  await pick(page, 'transport', 'bus-depot');
  await clickTile(page, 129, 126);
  for (let i = 0; i < 4; i++) {
    const connected = await page.evaluate(() => listTransportDepots().some((d) => d.connected));
    if (connected) break;
    await clickTile(page, 129, 126);
  }
  await hover(page, 133, 128);
  await shot('bus-depot', [{ sel: '[data-tool="bus-depot"]', label: 1, pos: 'r' }, { tile: [130, 127], size: 150, label: 2, pos: 'tr' }], { flyout: 'transport' });
  await closeFlyouts(page);
  await page.evaluate(() => __showFlyout('transport'));
  await page.locator('[data-action="new-bus-route"]:visible').click();
  await page.waitForTimeout(500);
  await clickTile(page, 128, 122);
  await clickTile(page, 128, 138);
  await page.evaluate(() => { if (typeof closeTransportInspector === 'function') closeTransportInspector(); });
  await page.waitForTimeout(200);
  await shot('bus-route', [
    { tile: [128, 122], size: 70, label: 1, pos: 'tr' }, { tile: [128, 138], size: 70, label: 2, pos: 'tr' },
    { sel: '[data-transport-action="save-route"]', label: 3, pos: 'l' },
  ]);
  await page.evaluate(() => document.querySelector('[data-transport-action="save-route"]').click());
  await page.waitForTimeout(800);
  await page.evaluate(() => { if (typeof closeTransportInspector === 'function') closeTransportInspector(); });
  await page.click('[data-transport-action="route-add-bus"]');
  await page.waitForTimeout(900);
  await shot('bus-buy', [
    { sel: '.transport-buy-list', label: 1, pos: 'l', pad: 2 },
    { sel: '[data-transport-action="buy-vehicle"]', label: 2, pos: 'l' },
  ]);
  await page.click('[data-transport-action="buy-vehicle"]');
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelectorAll('.transport-panel-window [data-transport-action="close-panel"], .transport-panel-window .transport-panel-close').forEach((b) => b.click()));

  // 12 saving
  await page.click('#topbar-more-btn');
  await page.waitForTimeout(400);
  await page.locator('[data-menu="file"]').first().click();
  await page.waitForTimeout(500);
  await shot('save', [{ sel: '#topbar-more-btn', label: 1, pos: 'l' }, { sel: '[data-menu="file"]', label: 2, pos: 'l', pad: 2 }]);
  await page.click('#topbar-more-btn');
  await page.waitForTimeout(300);

  // for the manual: the rail tools (transport mode) and the medal cabinet
  await page.evaluate(() => { closeToolCategoryFlyouts(); __view(127, 129, 0.8); });
  await shot('metro-tools', [
    { sel: '[data-tool-category="transport-metro"]', label: 1, pos: 'l' }, { sel: '[data-tool-group="metro-rail"]', label: 2, pos: 'r' },
  ], { flyout: 'transport-metro', group: 'metro-rail' });
  await shot('lightrail-tools', [{ sel: '[data-tool-category="transport-lightrail"]', label: 1, pos: 'l' }], { flyout: 'transport-lightrail' });
  await shot('tram-ferry-tools', [{ sel: '[data-tool-category="transport-tram"]', label: 1, pos: 'l' }], { flyout: 'transport-tram' });
  await page.locator('#play-mode-switch button').nth(0).click();
  await page.waitForTimeout(500);
  await page.click('#topbar-medals-btn');
  await page.waitForTimeout(1200);
  await shot('medals', []);
  await page.keyboard.press('Escape');
}


// ── the phone: the same city, held sideways (the touch layout: 建造 / 交通 / 地圖 / 管理 / 更多) ──────
async function phone(browser, url, lang) {
  if (ONLY && ![...ONLY].some((n) => n.startsWith('phone-'))) return;
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: lang, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.warn(`  pageerror ${e.message}`));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
  await page.evaluate(PAGE_HELPERS);
  await page.evaluate((code) => { setUiProfilePreference('touch'); setLanguage(code); }, SITE_LANGUAGES[lang]);
  await page.waitForSelector('#btn-new-game', { state: 'visible' });
  await page.click('#btn-new-game');
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('[data-source-id="hk-district:sheung-shui"]')?.click());
  await page.fill('#city-name-input', CITY_NAMES[lang]);
  await page.evaluate(() => { const c = document.getElementById('newgame-transport-expansion'); if (!c.checked) c.click(); document.getElementById('btn-start-city').click(); });
  await page.waitForFunction(() => typeof mobileGameVisible === 'function' && mobileGameVisible() && !document.getElementById('mobile-ui').hidden, null, { timeout: 120000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled?.(false); __noon();
    __lay('road', __rect(128, 118, 128, 142)); __lay('road', __rect(120, 130, 136, 130));
    __lay('power-coal', [[131, 139]]); __lay('power-line', __rect(129, 140, 130, 140));
    __lay('zone-res', __rect(124, 119, 127, 129)); __lay('zone-com', __rect(129, 119, 130, 124));
  });
  await page.evaluate(() => __ff(10));
  await page.evaluate(() => { __noon(); const cam = activeScene.cameras.main; cam.setZoom(0.6); __view(127, 127, 0.6); onMapViewChanged?.(activeScene); updateHUD(); });
  await page.waitForTimeout(1200);
  const pshot = async (name, annotations) => {
    if (ONLY && !ONLY.has(name)) return;
    await page.evaluate(() => document.querySelectorAll('.toast, #toast-container').forEach((e) => { e.style.visibility = 'hidden'; }));
    const missing = await page.evaluate((a) => __anno(a), annotations);
    if (missing.length) console.warn(`  ${name}: nothing to ring for ${missing.join(', ')}`);
    await page.waitForTimeout(250);
    const png = await page.screenshot();
    await page.evaluate(() => __annoClear());
    const file = path.join(OUT, lang, `${name}.webp`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await sharp(png).resize(1280).webp({ quality: 80, effort: 5 }).toFile(file);
    console.log(`  ${lang}/${name}.webp ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  };
  const tap = async (x, y) => { await page.touchscreen.tap(x, y); await page.waitForTimeout(250); };
  // the build page and its departments
  if (await page.locator('#mobile-nav-toggle').isVisible()) await page.click('#mobile-nav-toggle');
  await page.waitForTimeout(300);
  await pshot('phone-nav', [{ sel: '#mobile-nav', label: 1, pos: 'r' }]);
  await page.click('#mobile-nav [data-mobile-page="build"]');
  await page.waitForTimeout(500);
  // (the bar folds away while a page is open: its title stands for the button)
  await pshot('phone-build', [{ sel: '#mobile-panel-title', label: 1, pos: 'l' }, { sel: '#mobile-panel-body', label: 2, pos: 'l', pad: 2 }]);
  // a road: tap the start, tap the end, then confirm
  await page.click('[data-mobile-category="roads"]');
  await page.click('[data-mobile-tool="road"]');
  await page.waitForTimeout(400);
  const a = await page.evaluate(() => __tileScreen(131, 121));
  const b = await page.evaluate(() => __tileScreen(131, 127));
  await tap(a.x, a.y);
  await tap(b.x, b.y);
  await page.waitForTimeout(500);
  await pshot('phone-road', [
    { rect: [a.x - 18, a.y - 18, 36, 36], label: 1, pos: 'tl' }, { rect: [b.x - 18, b.y - 18, 36, 36], label: 2, pos: 'tr' },
    { sel: '#mobile-confirm', label: 3, pos: 'l' },
  ]);
  await page.evaluate(() => document.getElementById('mobile-confirm')?.click());
  await page.waitForTimeout(400);
  // the city's books on the manage page
  await page.evaluate(() => { document.getElementById('mobile-panel-close')?.click(); });
  if (await page.locator('#mobile-nav-toggle').isVisible()) await page.click('#mobile-nav-toggle');
  await page.click('#mobile-nav [data-mobile-page="manage"]');
  await page.waitForTimeout(600);
  await pshot('phone-manage', [{ sel: '#mobile-panel-title', label: 1, pos: 'l' }, { sel: '#mobile-panel-body', label: 2, pos: 'l', pad: 2 }]);
  await context.close();
}

(async () => {
  let server = null;
  let url = process.env.GAME_URL;
  if (!url) {
    const port = 4190 + Math.floor(Math.random() * 9);
    server = spawn(process.execPath, [path.join(ROOT, 'scripts/static-web-server.js')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
    url = `http://127.0.0.1:${port}/`;
    await new Promise((r) => setTimeout(r, 800));
  }
  const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    for (const lang of languages.length ? languages : Object.keys(SITE_LANGUAGES)) {
      console.log(`${lang}:`);
      const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, locale: lang, serviceWorkers: 'block' });
      const page = await context.newPage();
      page.on('pageerror', (e) => console.warn(`  pageerror ${e.message}`));
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
      await page.evaluate(PAGE_HELPERS);
      await page.evaluate((code) => { setLanguage(code); if (typeof setUiProfilePreference === 'function') setUiProfilePreference('desktop'); }, SITE_LANGUAGES[lang]);
      pendingShots = ONLY ? new Set(ONLY) : null;
      if (!ONLY || [...ONLY].some((n) => !n.startsWith('phone-'))) {
        try {
          await tutorial(page, lang);
        } catch (error) {
          if (!(error instanceof AllShotsTaken)) throw error;
        }
      }
      await context.close();
      await phone(browser, url, lang);
    }
  } finally {
    await browser.close();
    server?.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
