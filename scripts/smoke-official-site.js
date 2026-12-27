#!/usr/bin/env node
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let browser, server;
(async () => {
  const root = path.resolve(__dirname, '../release/site');
  server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    try {
      if (!file.startsWith(root + path.sep)) throw new Error('path');
      const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json' };
      response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); response.end(fs.readFileSync(file));
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  browser = await chromium.launch(process.env.CI ? { headless: true } : { channel: 'chrome', headless: true });
  const page = await browser.newPage();
  let unavailable = false, playPosts = 0;
  await page.route('**/release-manifest.json', route => route.fulfill({ json: { available: true, version: '5.5.0',
    playUrl: 'https://play.example', statisticsUrl: 'https://statistics.example',
    desktopAssets: ['The.City.of.Heung.Shing-5.5.0-arm64.dmg', 'The.City.of.Heung.Shing-5.5.0-x64.dmg',
      'The.City.of.Heung.Shing.Setup.5.5.0.exe', 'The.City.of.Heung.Shing.5.5.0.exe'],
    mobileAssets: ['The.City.of.Heung.Shing-5.5.0-android.apk'] } }));
  await page.route('https://statistics.example/**', route => {
    if (route.request().method() === 'POST') playPosts += 1;
    return unavailable ? route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: 'Unavailable' })
      : route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { webPlaySessions: 12345,
        since: '2026-11-09T00:00:00Z', updatedAt: '2026-11-09T12:00:00Z', status: 'available' } });
  });
  const release = (id, downloads = 0) => ({ id, tag_name: 'v5.5.0',
    assets: [{ name: 'The.City.of.Heung.Shing-5.5.0-arm64.dmg', download_count: downloads }] });
  const firstPage = Array.from({ length: 100 }, (_, i) => release(110 - i, i === 0 ? 1398 : 0));
  let releaseRequests = 0;
  await page.route('https://api.github.com/**', route => {
    releaseRequests += 1;
    const pageNumber = new URL(route.request().url()).searchParams.get('page') || '1';
    if (unavailable && pageNumber === '2') return route.fulfill({ status: 503, body: 'Unavailable' });
    const legacy = { id: 1, tag_name: 'v1.0.0', assets: [
      { name: 'The.City.of.Heung.Shing-1.0.0.dmg', download_count: 11 },
    ] };
    return route.fulfill({ json: pageNumber === '1' ? firstPage : [release(10, 71), legacy] });
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction('document.querySelector("[data-web-play-total]").textContent.includes("12,345")');
  await page.waitForFunction('document.querySelector("[data-total-downloads]").textContent.includes("1,480")');
  for (const language of ['zh-HK', 'zh-TW', 'en', 'ja']) {
    await page.evaluate(language => setSiteLanguage(language), language);
    await page.waitForFunction(() => document.querySelector('[data-web-copy="play"]').textContent.length > 0);
    assert.equal(await page.locator('[data-web-play-link]').first().getAttribute('href'), 'https://play.example');
    assert.match(await page.locator('[data-download-link="mac-arm64"]').getAttribute('href'), /5\.5\.0-arm64\.dmg$/);
    assert.match(await page.locator('[data-download-link="android"]').getAttribute('href'), /5\.5\.0-android\.apk$/);
    assert.match(await page.locator('[data-total-downloads]').textContent(), /1,480/);
  }
  assert.equal(releaseRequests, 2, 'download totals include old releases and language changes use the cache');
  // the 1999 site: the shell, the latest three orders, the chart, a panel's lightbox, the release history page
  await page.evaluate(() => setSiteLanguage('zh-HK'));
  // the game box turns in 3D once its six faces load: a drag turns it, 背面 shows the back, labels follow the language
  await page.waitForSelector('.hs-box.hs-box-3d-ready .hs-box-3d-stage');
  assert.equal(await page.locator('.hs-box-3d-face').count(), 6);
  assert.equal(await page.locator('.hs-box > img').isVisible(), false, 'the flat box gives way to the 3D one');
  const boxTurn = () => page.locator('.hs-box-3d-model').evaluate(el => el.style.transform);
  const boxAtRest = await boxTurn();
  const stage = await page.locator('.hs-box-3d-stage').boundingBox();
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width / 2 + 80, stage.y + stage.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  assert.notEqual(await boxTurn(), boxAtRest, 'a drag turns the box');
  await page.locator('.hs-box-3d-controls button', { hasText: '背面' }).click();
  assert.equal(await boxTurn(), 'rotateX(0deg) rotateY(180deg)');
  await page.evaluate(() => setSiteLanguage('en'));
  assert.deepEqual(await page.locator('.hs-box-3d-controls button').allTextContents(), ['Front', 'Back', 'Reset']);
  await page.evaluate(() => setSiteLanguage('zh-HK'));
  assert.equal(await page.locator('.hs-nav > a').count(), 6, 'six places in the nav');
  assert.equal(await page.locator('[data-render="latest-orders"] li').count(), 3);
  assert.equal(await page.locator('.hs-pin').count(), 18);
  assert.equal(await page.locator('.hs-chip').count(), 18);
  await page.locator('.hs-chip').nth(4).click();
  assert.match(await page.locator('[data-render="campaign-chapter"] b').textContent(), /第 5 章/);
  assert.equal(await page.locator('.hs-pin.is-on').textContent(), '5');
  await page.locator('.hs-panel').first().click();
  await page.waitForFunction(() => document.querySelector('[data-gallery-dialog]').open);
  assert.ok((await page.locator('[data-gallery-dialog-title]').textContent()).length > 0);
  await page.locator('[data-gallery-close]').click();
  const version = require('../package.json').version;
  await page.goto(`http://127.0.0.1:${server.address().port}/changelog.html`);
  await page.waitForSelector('.hs-group[open] .hs-release.is-latest');
  assert.match(await page.locator('.hs-release.is-latest .v').textContent(), new RegExp(`^v${version.replace(/\./g, '\\.')}$`));
  assert.ok(await page.locator('.hs-group').count() >= 6, 'one group per major version');
  assert.equal(await page.locator('.hs-group[open]').count(), 1, 'only the newest group starts open');
  // 素材大典 (by its old address, 巴士大典's): every bus listed on the first tab, the chosen one turnable in 3D (or, without WebGL, its picture and a note)
  await page.goto(`http://127.0.0.1:${server.address().port}/buses.html#cmb_classic_double_decker`);
  await page.waitForURL('**/encyclopedia.html#cmb_classic_double_decker');
  await page.waitForFunction(() => typeof SITE_VEHICLES !== 'undefined');
  const busCount = await page.evaluate(() => SITE_VEHICLES.filter(v => v.category === 'bus').length);
  await page.waitForFunction(count => document.querySelectorAll('.busdex-card').length === count, busCount);
  await page.waitForFunction(() => document.querySelector('.busdex-stage.is-live')
    || /3D/.test(document.querySelector('[data-busdex-status]').textContent), null, { timeout: 60000 });
  assert.equal(await page.locator('.busdex-card.is-on').getAttribute('data-bus'), 'cmb_classic_double_decker', 'the link picks its bus');
  assert.equal(await page.locator('.busdex-liveries button').count(), 2, 'a design in two liveries offers both');
  await page.locator('.busdex-card[data-bus="airport_express"]').click();
  await page.waitForFunction(() => location.hash === '#airport_express');
  assert.equal(await page.locator('.busdex-liveries').count(), 0);
  await page.waitForFunction(() => document.querySelector('.busdex-stage.is-live')
    || /3D/.test(document.querySelector('[data-busdex-status]').textContent), null, { timeout: 60000 });
  await page.evaluate(() => setSiteLanguage('en'));
  assert.equal(await page.locator('.busdex-group-title').first().evaluate(node => node.firstChild.textContent), 'KMB');
  assert.equal(await page.locator('.busdex-info h2').textContent(), 'Long Win Enviro500 MMC');
  // the other tabs: each its own list and its own scale
  for (const [tab, first] of [['tram', 'tram_green'], ['metro', 'metro_m'], ['lightrail', 'lrt_comeng1988'], ['other', 'taxi_red']]) {
    await page.locator(`[data-busdex-tab="${tab}"]`).click();
    await page.waitForFunction(hash => location.hash === `#${hash}`, first);
    assert.equal(await page.locator('.busdex-card').count(), await page.evaluate(id => SITE_VEHICLES.filter(v => v.category === id).length, tab), tab);
    await page.waitForFunction(() => document.querySelector('.busdex-stage.is-live')
      || /3D/.test(document.querySelector('[data-busdex-status]').textContent), null, { timeout: 60000 });
  }
  await page.evaluate(() => setSiteLanguage('zh-HK'));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const file of ['index.html', 'changelog.html', 'gallery.html', 'encyclopedia.html', 'tutorial.html', 'guide.html', 'news.html']) {
    await page.goto(`http://127.0.0.1:${server.address().port}/${file}`);
    await page.waitForSelector('.hs-bottom-nav');
    assert.ok(await page.locator('.hs-bottom-nav').isVisible(), `${file}: the phone has the bottom bar`);
    assert.equal(await page.locator('.hs-nav').isVisible(), false, `${file}: the phone hides the left nav`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), `${file}: no sideways scroll on a phone`);
    // the phone picks its language from the top bar's picker (the four buttons are desktop only)
    assert.ok(await page.locator('.hs-lang-select').isVisible(), `${file}: the phone has a language picker`);
  }
  await page.selectOption('.hs-lang-select', 'en');
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  assert.equal(await page.locator('.hs-footer-langs .lang-btn.active').textContent(), 'English');
  await page.selectOption('.hs-lang-select', 'zh-HK');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(() => setSiteLanguage('ja')); // the checks below read the Japanese fallbacks
  unavailable = true;
  await page.reload();
  await page.waitForFunction('document.querySelector("[data-web-play-time]").textContent.includes("未更新")');
  await page.waitForFunction('document.querySelector("[data-total-downloads]").textContent === "現在利用できません"');
  assert.equal(await page.locator('[data-web-play-total]').textContent(), '12,345');
  await page.evaluate(() => localStorage.removeItem('heung-shing.website-play-stats.v1'));
  await page.reload();
  await page.waitForFunction('document.querySelector("[data-web-play-total]").textContent === "現在利用できません"');
  assert.equal(playPosts, 0, 'viewing the website cannot add play sessions');
  console.log('Official website: four languages, published links, the 1999 shell, chart, lightbox, release history, 素材大典, phone layout, cached counts and unavailable fallback passed.');
  await browser.close(); await new Promise(resolve => server.close(resolve));
})().catch(async error => { console.error(error); await browser?.close(); server?.close(); process.exitCode = 1; });
