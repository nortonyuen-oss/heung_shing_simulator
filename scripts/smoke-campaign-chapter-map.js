#!/usr/bin/env node
// 《玩轉18區》's chapter map opened from a city (Norton 2026-12-05: after a chapter, the panel's 章節地圖
// opened the map under the game's own interface): the city is saved and left, and the map is on top,
// full screen, over the title screen - on a phone and on the desktop. Screenshots in
// test-results/campaign-chapter-map/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/campaign-chapter-map');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'campaign-map-'));
  const server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite') });
  const browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const errors = [];
  try {
    for (const size of [
      { name: 'phone', viewport: { width: 393, height: 852 }, mobile: true, query: '?ui=touch' },
      { name: 'desktop', viewport: { width: 1365, height: 860 }, mobile: false, query: '?ui=desktop' },
    ]) {
      const context = await browser.newContext({ viewport: size.viewport, deviceScaleFactor: 2, isMobile: size.mobile, hasTouch: size.mobile });
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
        path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
      await page.goto(`${server.url}/${size.query}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
      await page.evaluate(async () => {
        setLanguage('zhHant');
        await startNewGame('章節地圖測試', { terrain: { width: 32, height: 32, seed: 'chapter-map',
          mapData: Array.from({ length: 32 }, () => Array(32).fill(GROUND)), heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
        hideLandingScreen?.();
        // a registered mayor (the map asks for one first otherwise)
        getCampaignProfile().mayor = { name: '測試市長', birthMonth: 7, birthDay: 1, portrait: 0 };
      });
      await page.waitForFunction(() => getComputedStyle(document.getElementById('landing-screen')).display === 'none');
      // from the city, as the chapter panel's 章節地圖 / the menu's 18區 do
      await page.evaluate(() => { openCampaignChapterMap(); });
      await page.waitForFunction(() => {
        const dialog = document.getElementById('campaign-select-dialog');
        return dialog && getComputedStyle(dialog).display !== 'none';
      }, null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const report = await page.evaluate(() => {
        const dialog = document.getElementById('campaign-select-dialog');
        const box = dialog.querySelector('.dialog-box').getBoundingClientRect();
        const probes = [[0.5, 0.15], [0.5, 0.5], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]]
          .map(([fx, fy]) => document.elementFromPoint(box.left + box.width * fx, box.top + box.height * fy));
        const mobile = document.getElementById('mobile-ui');
        return {
          onTop: probes.every((el) => dialog.contains(el)),
          landing: getComputedStyle(document.getElementById('landing-screen')).display !== 'none',
          mobileHidden: !mobile || mobile.hidden || getComputedStyle(mobile).display === 'none',
          cityLeft: typeof isAttractModeActive === 'function' ? isAttractModeActive() : null,
        };
      });
      await page.screenshot({ path: path.join(OUT, `${size.name}.png`) });
      console.log(size.name, JSON.stringify(report));
      assert.ok(report.onTop, `${size.name}: nothing of the game over the chapter map`);
      assert.ok(report.landing, `${size.name}: the city is left for the title screen`);
      assert.ok(report.mobileHidden, `${size.name}: the phone's bars are gone`);
      await context.close();
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS: the chapter map opens full screen after leaving the city');
  } finally {
    await browser.close(); await server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
