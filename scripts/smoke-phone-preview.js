#!/usr/bin/env node
// Exercise the built web game over the actual Wi-Fi HTTP origin. A touch UI
// on the desktop renderer does not exercise the phone's loading/memory profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require('playwright-core');
const kind = process.env.PHONE_TEST_BROWSER || 'webkit';
const url = process.env.PHONE_PREVIEW_URL || 'http://127.0.0.1:3001/?ui=touch';
const recover = process.env.PHONE_TEST_RECOVERY === '1';
const tag = `${kind}-${recover ? 'recovery' : new URL(url).searchParams.get('renderer') || 'auto'}`;
const output = path.resolve('test-results/phone-preview');
const errors = [], failures = [], samples = [];
let browser, page;

async function ready() {
  await page.waitForFunction(() => typeof gameReady !== 'undefined' && gameReady, null, { timeout: 120000 });
}

async function sample(label) {
  const value = await page.evaluate(label => {
    let textures = 0, audio = 0;
    const sources = new Set();
    for (const texture of Object.values(activeScene.textures.list)) for (const source of texture.source || []) {
      if (sources.has(source)) continue;
      sources.add(source);
      textures += estimateTextureBytes({ source: [source] });
    }
    for (const key of activeScene.cache.audio.getKeys()) {
      const sound = activeScene.cache.audio.get(key);
      if (sound?.length && sound.numberOfChannels) audio += sound.length * sound.numberOfChannels * 4;
    }
    return { label, platform: HEUNG_SHING_CONFIG.platform, memory: getMemoryProfile(), ui: getUiProfile(),
      texturesMiB: Math.round(textures / 1048576), decodedAudioMiB: Math.round(audio / 1048576),
      renderer: activeScene.game.renderer.type === Phaser.CANVAS ? 'canvas' : 'webgl',
      secure: isSecureContext, writable: HeungShingStorage.writable,
      frameErrors: (window.__frameErrors || []).map(error => error.text),
      playing: document.getElementById('landing-screen').style.display === 'none' };
  }, label);
  samples.push(value);
  console.log(JSON.stringify(value));
  assert.equal(value.platform, 'web');
  assert.equal(value.memory, 'low');
  assert.equal(value.ui, 'touch');
  assert.equal(value.writable, true, 'Wi-Fi HTTP origin can save locally');
  assert(value.texturesMiB < 420, 'phone texture budget');
  assert(value.decodedAudioMiB < 60, 'phone decoded audio budget');
  assert.deepEqual(value.frameErrors, []);
  return value;
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  console.log(`Launching ${kind} phone preview test`);
  browser = await (kind === 'webkit' ? webkit.launch({ headless: true })
    : chromium.launch({ channel: 'chrome', headless: true }));
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3,
    isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  page = await context.newPage();
  console.log(`Opening ${url}`);
  page.on('pageerror', error => errors.push(error.message));
  page.on('crash', () => errors.push('Browser page crashed'));
  page.on('response', response => {
    if (response.url().startsWith(new URL(url).origin) && response.status() >= 400
      && !response.url().endsWith('/favicon.ico')) failures.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await ready();
  await sample('title');
  await page.evaluate(() => setLanguage('zhHant'));
  await page.locator('#btn-new-game').tap();
  await page.locator('#btn-start-city').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => document.activeElement?.id === 'city-name-input'), false,
    'opening New City does not automatically raise the phone keyboard');
  await page.waitForFunction(() => !document.getElementById('btn-start-city').disabled);
  await page.locator('#btn-start-city').tap();
  await page.waitForFunction(() => document.getElementById('landing-screen').style.display === 'none', null, { timeout: 120000 });
  await page.evaluate(() => setGameSpeed(GAME_SPEEDS.PAUSED));
  assert((await sample('city-start')).playing);
  if (recover) {
    assert.equal(await page.evaluate(() => currentSaveId), null, 'exercise recovery before the first manual save');
    assert.equal(await page.evaluate(() => !!activeScene.game.renderer.gl.getExtension('WEBGL_lose_context')), true);
    await page.evaluate(() => activeScene.game.renderer.gl.getExtension('WEBGL_lose_context').loseContext());
    await page.waitForURL(value => value.searchParams.get('renderer') === 'canvas');
    await ready();
    await page.waitForFunction(() => currentSaveId != null
      && document.getElementById('landing-screen').style.display === 'none', null, { timeout: 120000 });
    assert.equal((await sample('graphics-recovery')).renderer, 'canvas');
  } else assert.equal(await page.evaluate(() => saveGame()), true);
  const id = await page.evaluate(() => currentSaveId);
  assert(id != null);
  await page.waitForFunction(id => JSON.parse(sessionStorage.getItem('heung-shing.resume-city.v1') || 'null')?.id === id, id);
  // Recovery already consumes one of the two consecutive resume attempts.
  // A third quick restart intentionally stops at the menu to break crash loops.
  const reloads = recover ? 1 : 2;
  for (let n = 1; n <= reloads; n++) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    await page.waitForFunction(id => currentSaveId === id
      && document.getElementById('landing-screen').style.display === 'none', id, { timeout: 120000 });
    await page.evaluate(() => setGameSpeed(GAME_SPEEDS.PAUSED));
    assert((await sample(`reload-${n}`)).playing, 'a page reload reopens the city instead of leaving the title screen');
  }
  await page.screenshot({ path: path.join(output, `${tag}-city.png`) });
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
  fs.writeFileSync(path.join(output, `${tag}-report.json`), JSON.stringify({ browser: kind, url, samples, errors, failures }, null, 2));
  console.log(`PASS: ${kind}, low-memory web startup, create/save, Wi-Fi HTTP storage, ${recover ? 'graphics recovery and one reload' : 'two city reloads'}`);
})().catch(async error => {
  console.error(error);
  if (page) {
    console.error({ errors, failures });
    await page.screenshot({ path: path.join(output, `${tag}-failure.png`) }).catch(() => {});
    console.error(await page.evaluate(() => ({ platform: globalThis.HEUNG_SHING_CONFIG,
      frameErrors: window.__frameErrors || [], landing: document.getElementById('landing-screen')?.style.display })).catch(() => null));
  }
  process.exitCode = 1;
}).finally(async () => { await browser?.close(); });
