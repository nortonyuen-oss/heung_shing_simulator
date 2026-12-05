#!/usr/bin/env node
// 台灣中文 in the running game (Norton 2026-12-05): the title screen, a city, every window and panel
// it can open, the touch interface - nothing left in Cantonese. Lists any text that is, by element.
// Screenshots in test-results/zh-tw/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startGameServer } = require('../server');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/zh-tw');

// what a page holds in Cantonese: every text node, title, aria-label and placeholder, hidden ones too
const SCAN = () => {
  const CANTONESE = /[嘅咗唔喺嗰啲冇佢哋咁嚟睇噉嘢搵乜咩㗎喎嘞撳畀俾揀攞嗌諗冚晒]/;
  const NAMES = /咩拿|攞你命3000|香港仔/g;
  const found = new Map();
  const where = (el) => {
    const parts = [];
    for (let node = el; node && node !== document.body && parts.length < 4; node = node.parentElement) {
      parts.unshift(node.id ? `#${node.id}` : `${node.tagName.toLowerCase()}${node.classList[0] ? `.${node.classList[0]}` : ''}`);
      if (node.id) break;
    }
    return parts.join(' > ');
  };
  const add = (el, text) => {
    const t = String(text || '').trim();
    if (!t || !CANTONESE.test(t.replace(NAMES, ''))) return;
    if (el.closest?.('input, textarea, [contenteditable], #forum-history-list .forum-comment strong, script, style')) return;
    found.set(t.slice(0, 140), where(el));
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) add(node.parentElement, node.nodeValue);
  document.querySelectorAll('[title], [aria-label], [placeholder]').forEach((el) => {
    add(el, el.getAttribute('title')); add(el, el.getAttribute('aria-label')); add(el, el.getAttribute('placeholder'));
  });
  return [...found].map(([text, at]) => `${at} | ${text}`);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'zh-tw-'));
  const server = await startGameServer({ port: 0, dbPath: path.join(temporary, 'game.sqlite') });
  const browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const errors = [];
  const all = new Set();
  try {
    for (const profile of ['desktop', 'touch']) {
      const context = await browser.newContext(profile === 'touch'
        ? { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, locale: 'zh-TW' }
        : { viewport: { width: 1440, height: 900 }, locale: 'zh-TW' });
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(`${profile}: ${error.message}`));
      page.on('dialog', (dialog) => dialog.dismiss());
      await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js', (route) => route.fulfill({
        path: require.resolve('phaser/dist/phaser.js'), contentType: 'text/javascript' }));
      await page.goto(`${server.url}/?ui=${profile}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
      assert.equal(await page.evaluate(() => getCurrentLanguage()), 'zhTW', 'a Taiwan browser starts in 台灣中文');
      await page.screenshot({ path: path.join(OUT, `${profile}-title.png`) });
      const titleScan = await page.evaluate(SCAN);
      titleScan.forEach((line) => all.add(`[${profile} title] ${line}`));
      await page.evaluate(async () => {
        await startNewGame('台灣中文測試', { terrain: { width: 32, height: 32, seed: 'zh-tw',
          mapData: Array.from({ length: 32 }, (_, r) => Array(32).fill(r > 25 ? WATER : GROUND)),
          heightMap: Array.from({ length: 32 }, () => Array(32).fill(0)) } });
        setGameSpeed(GAME_SPEEDS.PAUSED); setFestivalsEnabled(false);
        setExpansionEnabled('transport', true, { notify: false });
      });
      // every window and panel a player can open
      const opened = await page.evaluate(async () => {
        const tried = [];
        // (each given two seconds: a window waiting for the player must not hold the sweep up)
        const attempt = async (name, fn) => {
          try {
            const result = await Promise.race([Promise.resolve().then(fn).then(() => 'ok'), new Promise((resolve) => setTimeout(() => resolve('waiting'), 2000))]);
            tried.push(result === 'ok' ? name : `${name} (waiting)`);
          } catch (error) { tried.push(`${name} ✗ ${error.message}`); }
        };
        if (typeof getCampaignProfile === 'function') getCampaignProfile().mayor = { name: '測試市長', birthMonth: 7, birthDay: 1, portrait: 0 };
        for (const id of ['about-dialog', 'help-dialog', 'weather-legend-dialog', 'ai-news-dialog']) await attempt(id, () => showDialog(id));
        await attempt('forum', () => openForumHistory());
        for (const fn of ['openBudgetWindow', 'openChartWindow', 'openLegislativeWindow', 'openStockExchangeWindow', 'openFestivalCalendar', 'openOverlayWindow', 'openJukebox', 'openRoadTileSetWindow', 'openSaveListModal', 'openAiNewsSettings']) {
          if (typeof globalThis[fn] === 'function') await attempt(fn, () => globalThis[fn]());
        }
        for (const panel of ['routes', 'fleet', 'demand', 'finance', 'metro', 'tram', 'lightRail', 'ferry']) {
          if (typeof openTransportPanel === 'function') await attempt(`transport ${panel}`, () => openTransportPanel(panel));
        }
        if (typeof refreshTransportUi === 'function') await attempt('refreshTransportUi', () => refreshTransportUi());
        if (typeof openCampaignSelect === 'function') await attempt('campaign', () => openCampaignSelect());
        if (typeof openMedalCabinet === 'function') await attempt('medals', () => openMedalCabinet());
        for (const page of ['build', 'transport', 'layers', 'manage', 'more']) {
          if (typeof mobileOpenPage === 'function' && isTouchUiProfile()) await attempt(`mobile ${page}`, () => mobileOpenPage(page));
          await new Promise((resolve) => setTimeout(resolve, 100));
          if (typeof mobileOpenPage === 'function' && isTouchUiProfile()) {
            const text = document.getElementById('mobile-ui')?.innerHTML || '';
            window.__mobilePages = (window.__mobilePages || '') + text;
          }
        }
        return tried;
      });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, `${profile}-city.png`) });
      const cityScan = await page.evaluate(SCAN);
      cityScan.forEach((line) => all.add(`[${profile} city] ${line}`));
      console.log(profile, 'opened:', opened.join(', '));
      await context.close();
    }
    const lines = [...all];
    fs.writeFileSync(path.join(OUT, 'cantonese-left.txt'), `${lines.join('\n')}\n`);
    console.log(`Cantonese left: ${lines.length}`);
    lines.slice(0, 80).forEach((line) => console.log('  ', line));
    assert.deepEqual(errors, [], 'no page errors');
    assert.equal(lines.length, 0, 'nothing in Cantonese in 台灣中文 (test-results/zh-tw/cantonese-left.txt)');
    console.log('PASS: 台灣中文 throughout');
  } finally {
    await browser.close(); await server.close();
  }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
