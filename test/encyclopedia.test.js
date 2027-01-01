// 素材大典 (docs/encyclopedia.html): the data scripts/encyclopedia/build.mjs writes, the files it points at, and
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
  vm.runInNewContext(`${read('encyclopedia-data.js')}\nthis.buses = SITE_VEHICLES; this.viewer = SITE_MODEL_VIEWER;`, context);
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

test('every vehicle has its name, blurb and figures, and every livery its picture', () => {
  const { buses } = loadData();
  // a tab each: the buses, the trams' liveries, every train and light rail car the game sells, the other traffic
  const count = (category) => buses.filter((bus) => bus.category === category).length;
  assert.ok(count('bus') >= 10, 'expected the game\'s bus designs');
  assert.deepEqual([count('tram'), count('metro'), count('lightrail')], [4, 12, 8]);
  assert.ok(count('other') >= 20);
  assert.equal(count('boat'), 16);
  assert.equal(new Set(buses.map((bus) => bus.id)).size, buses.length, 'one entry a design');
  for (const bus of buses) {
    for (const lang of ['zhHant', 'zhTW', 'en', 'ja']) {
      assert.ok(bus.name[lang], `${bus.id}: no ${lang} name`);
      assert.ok(bus.desc[lang], `${bus.id}: no ${lang} blurb`);
    }
    const figures = { bus: ['capacity', 'topSpeed', 'price', 'lengthMetres', 'axles', 'decks'], tram: ['capacity', 'price'], boat: [], other: [] }[bus.category] || ['capacity', 'price', 'year'];
    if (bus.category === 'other') assert.ok(bus.make, `${bus.id}: make`);
    for (const key of figures) assert.ok(Number(bus[key]) > 0, `${bus.id}: ${key}`);
    assert.ok(bus.liveries.length >= 1, `${bus.id}: no livery`);
    for (const livery of bus.liveries) {
      assert.ok(livery.picture && fs.existsSync(path.join(DOCS, livery.picture)), `${bus.id}: picture ${livery.picture}`);
      if (bus.liveries.length > 1) assert.ok(livery.name || livery.part, `${bus.id}: a design in two liveries names each`);
    }
  }
});

test('the trams\', trains\' and light rail cars\' figures are the game\'s', () => {
  const { buses } = loadData();
  // (metro.js exports nothing: its declarations as they stand)
  const metro = fs.readFileSync(path.resolve(__dirname, '..', 'metro.js'), 'utf8');
  const declared = (name) => { const at = metro.indexOf(`const ${name} = Object.freeze(`); return metro.slice(at, at + metro.slice(at).search(/\n[\]}]\);/) + 4); };
  const METRO_TRAIN_DESIGNS = JSON.parse(vm.runInNewContext(`${declared('METRO')}\n${declared('METRO_TRAIN_DESIGNS')}\nJSON.stringify(METRO_TRAIN_DESIGNS)`));
  const { LIGHT_RAIL_DESIGNS } = require('../light-rail-lines.js');
  const { TRAM_SERVICE } = require('../tram-lines.js');
  const liveries = /TRAM_LIVERIES = Object\.freeze\(\[(.*?)\]\)/.exec(fs.readFileSync(path.resolve(__dirname, '..', 'tram-lines.js'), 'utf8'))[1].match(/\w+/g);
  const plain = (category) => JSON.parse(JSON.stringify(buses.filter((v) => v.category === category).map((v) => [v.id, v.capacity, v.price, v.year ?? null])));
  assert.deepEqual(plain('metro'), METRO_TRAIN_DESIGNS.map((d) => [`metro_${d.id}`, d.capacity, d.price, d.year]));
  assert.deepEqual(plain('lightrail'), LIGHT_RAIL_DESIGNS.map((d) => [`lrt_${d.id}`, d.capacity, d.price, d.year]));
  assert.deepEqual(plain('tram'), liveries.map((id) => [`tram_${id}`, TRAM_SERVICE.tramCapacity, TRAM_SERVICE.tramPrice, null]));
});

test('the boats: their lengths and the ferry\'s figures are the game\'s, their paint and lamps came with them', () => {
  const { buses } = loadData();
  const { TYPHOON_SHELTER_REAL_SIZES } = require('../typhoon-shelter-assets.js');
  const { FERRY, FERRY_JETFOIL } = require('../ferry.js');
  const ART = { boat_star_ferry: 'starFerry', boat_jetfoil: 'jetfoil1', boat_jumbo: 'floatingRestaurant1', boat_seiner: 'fishingBoat1', boat_gillnetter: 'fishingBoat2', boat_shrimp: 'fishingBoat3', boat_trawler: 'fishingBoat4',
    boat_junk: 'redJunk', boat_ketch: 'sailboat1', boat_sloop: 'sailboat2', boat_motor_yacht: 'speedboat1', boat_superyacht: 'superYacht1', boat_tanker: 'oilTanker1', boat_sampan: 'sanpan1', boat_speedboat: 'speedboat4' };
  for (const boat of buses.filter((v) => v.category === 'boat')) {
    for (const livery of boat.liveries) {
      const metres = boat.id === 'boat_container_ship' ? 334 : TYPHOON_SHELTER_REAL_SIZES[ART[boat.id]].lengthM;   // (the port's own ship, not a shelter boat)
      assert.ok(Math.abs(livery.size.length - metres) < 0.5, `${boat.id}: ${livery.size.length} m`);
      const bytes = fs.readFileSync(path.join(DOCS, livery.model));
      const { materials } = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
      assert.ok(new Set(materials.map((m) => String(m.pbrMetallicRoughness?.baseColorFactor))).size > 12, `${boat.id}: painted`);
      assert.ok(materials.some((m) => m.extras?.night > 0 && m.emissiveFactor), `${boat.id}: no lamps`);
    }
  }
  const ferry = buses.find((v) => v.id === 'boat_star_ferry');
  assert.deepEqual([ferry.capacity, ferry.price], [FERRY.capacity, FERRY.vesselPrice]);
  const jetfoil = buses.find((v) => v.id === 'boat_jetfoil');
  assert.deepEqual([jetfoil.capacity, jetfoil.price], [FERRY_JETFOIL.capacity, FERRY_JETFOIL.vesselPrice]);
});

test('every model is a compressed glTF the viewer can place: its size, its front, under 2.25 MB (the Jumbo 5)', () => {
  const { buses, viewer } = loadData();
  const models = buses.flatMap((bus) => bus.liveries.map((livery) => ({ ...livery, category: bus.category }))).filter((livery) => livery.model);
  assert.equal(models.length, buses.flatMap((bus) => bus.liveries).length, 'every one is a 3D model');
  // length, width, height: [least, most] m
  const RANGE = { bus: [[8, 13.5], [2, 3.5], [3.5, 5]], tram: [[8, 10], [2, 2.6], [4, 6.2]], metro: [[22, 26], [3, 3.4], [3.6, 6]], lightrail: [[19, 21], [2.6, 2.9], [3.6, 5.6]], boat: [[6.5, 335], [2.4, 49], [1.7, 56]], other: [[4, 7.5], [1.7, 2.7], [1.4, 3.2]] };
  for (const livery of models) {
    const file = path.join(DOCS, livery.model);
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.toString('latin1', 0, 4), 'glTF', `${livery.model}: not a .glb`);
    assert.equal(bytes.length, livery.bytes, `${livery.model}: re-run scripts/encyclopedia/build.mjs`);
    assert.ok(bytes.length < (/boat_jumbo/.test(livery.model) ? 5 : 2.25) * 1024 * 1024, `${livery.model}: ${bytes.length} bytes`);
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.ok((json.extensionsUsed || []).includes('EXT_meshopt_compression'), `${livery.model}: not meshopt-compressed`);
    const { length, width, height } = livery.size;
    assert.ok([length, width, height].every((v, i) => v > RANGE[livery.category][i][0] && v < RANGE[livery.category][i][1]), `${livery.model}: odd size ${length} x ${width} x ${height}`);
    assert.equal(Math.hypot(...livery.front), 1, `${livery.model}: front`);
  }
  assert.ok(fs.existsSync(path.join(DOCS, viewer.file)), `missing ${viewer.file}`);
  // nothing left over from an older build
  const used = new Set(buses.flatMap((bus) => bus.liveries).flatMap((l) => [l.picture, l.model]).filter(Boolean).map((f) => path.basename(f)));
  assert.deepEqual(fs.readdirSync(path.join(DOCS, 'assets', 'vehicles')).filter((file) => !used.has(file)), []);
  assert.deepEqual(fs.readdirSync(path.join(DOCS, 'vendor')).filter((file) => /bus-viewer/.test(file) && `vendor/${file}` !== viewer.file), []);
});

test('the page text: every encyclopediaPage key the viewer uses, every tab and group, in all four languages', () => {
  const { text, languages } = loadSiteText();
  const { buses } = loadData();
  const source = read('encyclopedia.js');
  const used = new Set([...source.matchAll(/\btr\('([\w.]+)'/g)].map((m) => m[1]));
  ['loading', 'loadingPlain', 'noModel', 'noWebgl', 'failed', 'hint', 'hintTouch'].forEach((key) => used.add(key));
  buses.forEach((bus) => {
    used.add(`tabs.${bus.category}`).add(`groups.${bus.group}`);
    bus.liveries.forEach((livery) => livery.part && used.add(`parts.${livery.part}`).add(`partsOf.${bus.category}`));
  });
  const keysOf = (lang) => JSON.stringify(Object.keys(text[lang].encyclopediaPage).sort());
  for (const lang of languages) {
    assert.equal(keysOf(lang), keysOf('zh-HK'), `${lang}: encyclopediaPage keys differ from zh-HK`);
    assert.ok(text[lang].shell.encyclopedia, `${lang}: shell.encyclopedia`);
    for (const key of used) {
      const value = key.split('.').reduce((node, part) => node?.[part], text[lang].encyclopediaPage);
      assert.equal(typeof value, 'string', `${lang}: encyclopediaPage.${key}`);
    }
  }
});

test('encyclopedia.html loads the data before the viewer, and the nav links to it', () => {
  const html = read('encyclopedia.html');
  const data = html.indexOf('encyclopedia-data.js'), viewer = html.indexOf('encyclopedia.js');
  assert.ok(data > 0 && viewer > data, 'encyclopedia-data.js, then encyclopedia.js');
  assert.ok(html.indexOf('i18n.js') < viewer, 'i18n.js before the viewer');
  assert.match(html, /data-page="encyclopedia"/);
  assert.match(read('site-shell.js'), /\['encyclopedia', 'shell\.encyclopedia'\]/);
  // the old address goes on to the new one, with the bus it named
  assert.match(read('buses.html'), /location\.replace\('encyclopedia\.html' \+ location\.hash\)/);
});
