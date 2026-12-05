#!/usr/bin/env node
// The phone's news strip (Norton 2026-12-05): its headline glides across as a 走馬燈 (hud-ticker.js),
// whole rather than cut short with "…"; a tap opens 香城討論區; no Beta notice or badge anywhere.
// Screenshots in test-results/mobile-ticker/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/mobile-ticker');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'mobile-ticker-'));
  const server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite') });
  const browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
    await page.goto(`${server.url}/?ui=touch`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await page.evaluate(() => setLanguage('zhHant'));
    assert.equal(await page.locator('#mobile-beta-notice').count(), 0, 'no Beta notice on the title screen');
    assert.doesNotMatch(await page.locator('#landing-screen').innerText(), /手機版 Beta/);
    await page.screenshot({ path: path.join(OUT, 'title.png') });
    await page.evaluate(async () => {
      await startNewGame('走馬燈測試', { terrain: { width: 32, height: 32, seed: 'ticker',
        mapData: Array.from({ length: 32 }, () => Array(32).fill(GROUND)), heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
      setFestivalsEnabled(false); mobileClosePanel();
    });
    await page.waitForFunction(() => !document.getElementById('mobile-ui').hidden && document.getElementById('mobile-ticker-inner')?.textContent.trim());
    assert.doesNotMatch(await page.locator('#mobile-ui .m-top').innerText(), /BETA/, 'no BETA in the top bar');

    // the headline moves, right to left, and is whole (no ellipsis)
    const sample = () => page.evaluate(() => {
      const inner = document.getElementById('mobile-ticker-inner');
      const track = document.getElementById('mobile-ticker-text');
      return { text: inner.textContent, x: inner.getBoundingClientRect().left - track.getBoundingClientRect().left,
        ellipsis: getComputedStyle(track).textOverflow, width: inner.scrollWidth, track: track.clientWidth };
    });
    const first = await sample();
    await page.waitForTimeout(1500);
    const second = await sample();
    assert.equal(second.ellipsis, 'clip', 'not cut short with …');
    if (second.text === first.text) assert.ok(second.x < first.x - 30, `the headline glides left: ${first.x} -> ${second.x}`);
    // it stays on one headline for the whole crossing (not a new one every 1.2 s)
    const texts = new Set();
    for (let i = 0; i < 6; i++) { texts.add((await sample()).text); await page.waitForTimeout(500); }
    assert.ok(texts.size <= 2, `one headline at a time, not a new one every 1.2 s: ${[...texts].join(' | ')}`);
    await page.screenshot({ path: path.join(OUT, 'ticker.png') });
    console.log('PASS: the strip scrolls as a 走馬燈', JSON.stringify({ first, second }));

    // a tap opens 香城討論區
    await page.locator('#mobile-ticker').tap();
    await page.waitForFunction(() => {
      const dialog = document.getElementById('forum-history-dialog');
      return dialog && getComputedStyle(dialog).display !== 'none';
    }, null, { timeout: 10000 });
    await page.screenshot({ path: path.join(OUT, 'forum.png') });
    console.log('PASS: a tap on the strip opens 香城討論區');

    // the desktop's ticker still runs on a desktop
    const desktop = await browser.newContext({ viewport: { width: 1365, height: 860 } });
    const desk = await desktop.newPage();
    desk.on('pageerror', (error) => errors.push(error.message));
    await desk.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
      path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
    await desk.goto(`${server.url}/?ui=desktop`, { waitUntil: 'domcontentloaded' });
    await desk.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
    await desk.evaluate(async () => {
      await startNewGame('桌面走馬燈', { terrain: { width: 32, height: 32, seed: 'ticker-desk',
        mapData: Array.from({ length: 32 }, () => Array(32).fill(GROUND)), heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
    });
    await desk.waitForFunction(() => document.getElementById('tip-ticker-inner')?.textContent.trim());
    const at = () => desk.evaluate(() => document.getElementById('tip-ticker-inner').getBoundingClientRect().left);
    const a = await at(); await desk.waitForTimeout(1200); const b = await at();
    assert.ok(b < a - 30, `the desktop ticker still glides: ${a} -> ${b}`);
    await desktop.close();
    console.log('PASS: the desktop ticker unchanged');

    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS: phone news strip');
  } finally {
    await browser.close(); await server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
