// 巴士大典 (docs/buses.html): the data scripts/bus-encyclopedia/build.mjs writes, the files it points at, and
// the page's text in all four site languages.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DOCS = path.resolve(__dirname, '..', 'docs');
const read = (file) => fs.readFileSync(path.join(DOCS, file), 'utf8');

function loadData() {
  const context = {};
  vm.runInNewContext(`${read('bus-encyclopedia-data.js')}\nthis.buses = SITE_BUSES; this.viewer = SITE_BUS_VIEWER;`, context);
  return context;
}

function loadSiteText() {
  const context = vm.createContext({
    window: { localStorage: { getItem() { return null; }, setItem() {} } },
    navigator: { languages: ['zh-HK'], language: 'zh-HK' },
    document: { addEventListener() {}, querySelectorAll: () => [] },
  });
  vm.runInContext(read('i18n.js'), context);
  return { text: vm.runInContext('SITE_TEXT', context), languages: vm.runInContext('SITE_LANGUAGES', context) };
}

test('every bus has its name, blurb and figures, and every livery its picture', () => {
  const { buses } = loadData();
  assert.ok(buses.length >= 10, 'expected the game\'s bus designs');
  assert.equal(new Set(buses.map((bus) => bus.id)).size, buses.length, 'one entry a design');
  for (const bus of buses) {
    for (const lang of ['zhHant', 'zhTW', 'en', 'ja']) {
      assert.ok(bus.name[lang], `${bus.id}: no ${lang} name`);
      assert.ok(bus.desc[lang], `${bus.id}: no ${lang} blurb`);
    }
    for (const key of ['capacity', 'topSpeed', 'price', 'lengthMetres', 'axles', 'decks']) assert.ok(Number(bus[key]) > 0, `${bus.id}: ${key}`);
    assert.ok(bus.liveries.length >= 1, `${bus.id}: no livery`);
    for (const livery of bus.liveries) {
      assert.ok(livery.picture && fs.existsSync(path.join(DOCS, livery.picture)), `${bus.id}: picture ${livery.picture}`);
      if (bus.liveries.length > 1) assert.ok(livery.name, `${bus.id}: a design in two liveries names each`);
    }
  }
});

test('every model is a compressed glTF the viewer can place: its size, its front, under 2 MB', () => {
  const { buses, viewer } = loadData();
  const models = buses.flatMap((bus) => bus.liveries).filter((livery) => livery.model);
  assert.ok(models.length >= 10, 'expected 3D models');
  for (const livery of models) {
    const file = path.join(DOCS, livery.model);
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.toString('latin1', 0, 4), 'glTF', `${livery.model}: not a .glb`);
    assert.equal(bytes.length, livery.bytes, `${livery.model}: re-run scripts/bus-encyclopedia/build.mjs`);
    assert.ok(bytes.length < 2 * 1024 * 1024, `${livery.model}: ${bytes.length} bytes`);
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.ok((json.extensionsUsed || []).includes('EXT_meshopt_compression'), `${livery.model}: not meshopt-compressed`);
    const { length, width, height } = livery.size;
    assert.ok(length > 8 && length < 13.5 && width > 2 && width < 3.5 && height > 3.5 && height < 5, `${livery.model}: odd size ${length} x ${width} x ${height}`);
    assert.equal(Math.hypot(...livery.front), 1, `${livery.model}: front`);
  }
  assert.ok(fs.existsSync(path.join(DOCS, viewer.file)), `missing ${viewer.file}`);
  // nothing left over from an older build
  const used = new Set(buses.flatMap((bus) => bus.liveries).flatMap((l) => [l.picture, l.model]).filter(Boolean).map((f) => path.basename(f)));
  assert.deepEqual(fs.readdirSync(path.join(DOCS, 'assets', 'buses')).filter((file) => !used.has(file)), []);
  assert.deepEqual(fs.readdirSync(path.join(DOCS, 'vendor')).filter((file) => /bus-viewer/.test(file) && `vendor/${file}` !== viewer.file), []);
});

test('the page text: every busesPage key the viewer uses, and every company, in all four languages', () => {
  const { text, languages } = loadSiteText();
  const { buses } = loadData();
  const source = read('bus-encyclopedia.js');
  const used = new Set([...source.matchAll(/\btr\('([\w.]+)'/g)].map((m) => m[1]));
  ['loading', 'loadingPlain', 'noModel', 'noWebgl', 'failed', 'hint', 'hintTouch'].forEach((key) => used.add(key));
  buses.forEach((bus) => used.add(`operators.${bus.operator}`));
  const keysOf = (lang) => JSON.stringify(Object.keys(text[lang].busesPage).sort());
  for (const lang of languages) {
    assert.equal(keysOf(lang), keysOf('zh-HK'), `${lang}: busesPage keys differ from zh-HK`);
    assert.ok(text[lang].shell.buses, `${lang}: shell.buses`);
    for (const key of used) {
      const value = key.split('.').reduce((node, part) => node?.[part], text[lang].busesPage);
      assert.equal(typeof value, 'string', `${lang}: busesPage.${key}`);
    }
  }
});

test('buses.html loads the data before the viewer, and the nav links to it', () => {
  const html = read('buses.html');
  const data = html.indexOf('bus-encyclopedia-data.js'), viewer = html.indexOf('bus-encyclopedia.js');
  assert.ok(data > 0 && viewer > data, 'bus-encyclopedia-data.js, then bus-encyclopedia.js');
  assert.ok(html.indexOf('i18n.js') < viewer, 'i18n.js before the viewer');
  assert.match(html, /data-page="buses"/);
  assert.match(read('site-shell.js'), /\['buses', 'shell\.buses'\]/);
});
