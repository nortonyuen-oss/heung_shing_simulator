#!/usr/bin/env node
// 已儲存遊戲 on phones (portrait, small, landscape) and the desktop (Norton 2026-12-05: on a phone the rows
// overflowed sideways, the city names and bins cut off): no sideways scroll, every row and button inside the
// dialog, cards on a narrow phone with the bin beside 載入, nothing of the touch UI over its title or 關閉.
// Screenshots in test-results/save-list/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/save-list');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'save-list-'));
  const server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite') });
  const browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const errors = [];
  try {
    const sizes = [
      { name: 'phone-portrait', viewport: { width: 393, height: 852 }, mobile: true, query: '?ui=touch' },
      { name: 'phone-small', viewport: { width: 360, height: 640 }, mobile: true, query: '?ui=touch' },
      { name: 'phone-landscape', viewport: { width: 852, height: 393 }, mobile: true, query: '?ui=touch' },
      { name: 'desktop', viewport: { width: 1280, height: 860 }, mobile: false, query: '' },
    ];
    let seeded = false;
    for (const size of sizes) {
      const context = await browser.newContext({ viewport: size.viewport, deviceScaleFactor: 2, isMobile: size.mobile, hasTouch: size.mobile });
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
        path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
      await page.goto(`${server.url}/${size.query}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
      await page.evaluate(() => setLanguage('zhHant'));
      if (!seeded) {
        await page.evaluate(async () => {
          await startNewGame('存檔測試', { terrain: { width: 32, height: 32, seed: 'save-list',
            mapData: Array.from({ length: 32 }, () => Array(32).fill(GROUND)), heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
          for (const name of ['一個名字非常非常非常長嘅香城新市鎮測試城市', '沙田', 'A city with a really rather long English name indeed', '屯門']) {
            currentSaveId = null; city.name = name; city.budget = 320253; city.population = 123456;
            await saveGame(false);
          }
        });
        seeded = true;
      }
      await page.evaluate(() => openSaveListModal());
      await page.locator('#save-list-items .save-list-item').first().waitFor();
      await page.waitForFunction(() => document.querySelectorAll('#save-list-items [data-export-slot]').length >= 4);
      const report = await page.evaluate(() => {
        const box = document.querySelector('#save-list-modal .dialog-box').getBoundingClientRect();
        const list = document.getElementById('save-list-items');
        const outside = [...document.querySelectorAll('#save-list-items .save-list-item, #save-list-items button, #save-list-modal .dialog-footer button')]
          .map((el) => ({ text: el.textContent.trim().slice(0, 14), r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.left < box.left - 0.5 || r.right > box.right + 0.5);
        const footer = document.querySelector('#save-list-modal .dialog-footer').getBoundingClientRect();
        // nothing of the game's own UI over the dialog's title or 關閉
        const at = (el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); };
        const titleOnTop = document.querySelector('#save-list-modal .dialog-title-bar').contains(at(document.querySelector('#save-list-modal .dialog-title-bar span')));
        const closeOnTop = at(document.querySelector('#save-list-modal .dialog-footer .dialog-ok-btn')) === document.querySelector('#save-list-modal .dialog-footer .dialog-ok-btn');
        const card = document.querySelector('#save-list-items .save-list-item');
        const load = card.querySelector('.save-list-load-btn').getBoundingClientRect(); const bin = card.querySelector('.save-list-del-btn').getBoundingClientRect();
        return {
          box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
          viewport: { w: innerWidth, h: innerHeight },
          listOverflowX: list.scrollWidth - list.clientWidth,
          boxOverflowX: document.querySelector('#save-list-modal .dialog-box').scrollWidth - document.querySelector('#save-list-modal .dialog-box').clientWidth,
          outside: outside.map((o) => o.text),
          footerVisible: footer.bottom <= innerHeight + 0.5 && footer.top >= 0,
          stacked: getComputedStyle(document.querySelector('.save-list-item')).flexDirection,
          firstName: document.querySelector('.save-list-name').getBoundingClientRect().width,
          titleOnTop, closeOnTop, binBesideLoad: Math.abs(load.top - bin.top) < 1,
        };
      });
      await page.screenshot({ path: path.join(OUT, `${size.name}.png`) });
      console.log(size.name, JSON.stringify(report));
      assert.equal(report.listOverflowX, 0, `${size.name}: the list does not scroll sideways`);
      assert.ok(report.boxOverflowX <= 0, `${size.name}: the dialog does not scroll sideways`);
      assert.deepEqual(report.outside, [], `${size.name}: every row and button inside the dialog`);
      assert.ok(report.footerVisible, `${size.name}: 關閉 on screen`);
      assert.ok(report.titleOnTop && report.closeOnTop, `${size.name}: nothing over the title or 關閉`);
      assert.ok(report.binBesideLoad, `${size.name}: the bin beside 載入`);
      assert.ok(report.box.left >= 0 && report.box.right <= report.viewport.w, `${size.name}: the dialog on screen`);
      if (size.mobile && size.viewport.width < 500) assert.equal(report.stacked, 'column', `${size.name}: cards on a phone`);
      if (!size.mobile) assert.equal(report.stacked, 'row', 'desktop keeps its rows');
      await context.close();
    }
    assert.deepEqual(errors, []);
    console.log('PASS: saved games dialog fits phones and the desktop');
  } finally {
    await browser.close(); await server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
