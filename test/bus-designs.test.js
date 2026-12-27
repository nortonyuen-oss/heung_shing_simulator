// The company's bus designs (2026-12-06, Norton: 買巴士參考 OpenTTD，揀嘅時候顯示巴士縮圖，按設計揀):
// each design's own picture on the road and in the buying list, its lamps, and the list itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const transport = require('../transport-expansion.js');
const traffic = require('../traffic-visuals.js');

test('every design is drawn with registered four-view buses, named in all three languages', () => {
  const translations = source('i18n.js');
  for (const vehicleClass of Object.values(transport.TRANSPORT_VEHICLE_CLASSES)) {
    const skins = transport.getTransportVehicleClassSkins(vehicleClass);
    assert.equal(skins[0], vehicleClass.skin, `${vehicleClass.id}: its picture in the buying list`);
    for (const skin of skins) {
      const model = traffic.TRAFFIC_MODEL_BY_ID.get(skin);
      assert.ok(model, `${vehicleClass.id}: skin ${skin}`);
      assert.equal(model.category, 'bus');
    }
    for (const key of [`transport.vehicleClass.${vehicleClass.id}`, `transport.vehicleClass.${vehicleClass.id}.desc`]) {
      assert.equal(translations.split(`'${key}':`).length - 1, 3, key);
    }
  }
});

const COMPANY_ONLY = traffic.TRAFFIC_MODEL_REGISTRY.filter((model) => model.category === 'bus' && !['bus_kmb', 'bus_ctb_e500'].includes(model.id));   // the street's two: KMB's and Citybus's Enviro500s

test('the new designs are the company\'s only: never picked for ambient traffic', () => {
  assert.equal(COMPANY_ONLY.length, 22);   // the four Tridents, 大嶼山巴士's two, and the gold and Cityflyer Enviro500s among them now
  for (const model of COMPANY_ONLY) {
    assert.equal(model.weight, 0, model.id);
    assert.equal(model.scale, traffic.TRAFFIC_MODEL_BY_ID.get('bus_kmb').scale, model.id);
  }
  for (let i = 0; i < 50; i++) {
    assert.ok(!COMPANY_ONLY.includes(traffic.pickWeightedTrafficModel(() => i / 50)), 'ambient pick');
  }
});

test('a design in two liveries runs both, each bus keeping its own', () => {
  const seen = new Set();
  for (let n = 1; n <= 20; n++) {
    const bus = { id: `bus-${n}`, classId: 'cmb_classic_double_decker' };
    const skin = transport.getTransportVehicleSkin(bus);
    assert.equal(transport.getTransportVehicleSkin(bus), skin, 'the same bus, the same livery');
    seen.add(skin);
  }
  assert.deepEqual([...seen].sort(), ['bus_cmb_classic_a', 'bus_cmb_classic_b']);
  assert.equal(transport.getTransportVehicleSkin({ id: 'bus-7', classId: 'standard_double_decker' }), 'bus_kmb');
});

test('no bus lights its deck tubes (巴士唔要光管)', () => {
  for (const model of traffic.TRAFFIC_MODEL_REGISTRY.filter((entry) => entry.category === 'bus')) {
    for (const view of ['ne', 'nw', 'se', 'sw']) {
      for (const lamp of ['deckUpL', 'deckUpR', 'deckLoL', 'deckLoR']) {
        const value = model.lightAnchors?.[view]?.[lamp];
        assert.ok(Array.isArray(value), `${model.id} ${view} ${lamp} has its calibrated place`);
        assert.equal(value[2], 0, `${model.id} ${view} ${lamp} off`);
      }
    }
  }
});

test('the 新巴 lamps: head and tail lamps in every view, the far side\'s off', () => {
  const anchors = traffic.TRAFFIC_MODEL_BY_ID.get('bus_nwfb_dennis_condor').lightAnchors;
  const lamps = ['headL', 'headR', 'tailL', 'tailR'];
  const hidden = { ne: 'headL', nw: 'headR', se: 'tailL', sw: 'tailR' };
  for (const view of ['ne', 'nw', 'se', 'sw']) {
    for (const lamp of lamps) {
      const value = anchors[view][lamp];
      assert.ok(Array.isArray(value) && value.length >= 2, `${view} ${lamp}`);
      assert.equal(value.length === 3 && value[2] === 0, lamp === hidden[view], `${view} ${lamp} on/off`);
    }
    // heads lead the way the view faces, tails trail it (TRAFFIC_LIGHT_VIEW_UNIT)
    const [ux, uy] = { ne: [1, -0.5], nw: [-1, -0.5], se: [1, 0.5], sw: [-1, 0.5] }[view];
    const along = ([x, y]) => x * ux + y * uy;
    const head = ['headL', 'headR'].map((lamp) => along(anchors[view][lamp]));
    const tail = ['tailL', 'tailR'].map((lamp) => along(anchors[view][lamp]));
    assert.ok(Math.min(...head) > Math.max(...tail), `${view}: heads ahead of tails`);
  }
});

test('the new designs\' art: four 256 px views each, set bottom-centre as the release staging leaves them', async () => {
  // each design's length across: (length + 2.5 m width) at the KMB's 16.22 px a metre
  const lengthOf = {};
  for (const vehicleClass of Object.values(transport.TRANSPORT_VEHICLE_CLASSES)) {
    for (const skin of transport.getTransportVehicleClassSkins(vehicleClass)) lengthOf[skin] = vehicleClass.lengthMetres;
  }
  for (const model of COMPANY_ONLY) for (const view of ['NE', 'NW', 'SE', 'SW']) {
    const file = path.join(ROOT, model.directions[view.toLowerCase()].path);
    const across = (lengthOf[model.id] + 2.5) * 236 / 14.55;
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 256); assert.equal(info.height, 256);
    let minX = 256, maxX = -1, maxY = -1, minY = 256;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      if (data[(y * 256 + x) * 4 + 3] === 0) continue;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const name = `${model.id} ${view}`;
    assert.equal(maxY, 255, `${name} sits on the bottom row`);
    assert.equal(minX, Math.floor((256 - (maxX - minX + 1)) / 2), `${name} centred as the staging pads it`);
    // as long as it is, beside the KMB double-decker (12 m, 236 px): mirrors may add a little, and art
    // drawn tall is shrunk a little so no view stands over 248 px (skew-bus.py)
    const width = maxX - minX + 1, height = maxY - minY + 1;
    assert.ok(width <= across + 14 && width >= across * 0.9 - 4, `${name} width ${width} for ${Math.round(across)}`);
    // a picture's height takes in its footprint too, so a shorter bus stands lower (the 9.1 m Guy Arab, 4.37 m high: 172 px)
    assert.ok(height >= 170 && height <= 248, `${name} height ${height}`);
  }
});

test('each company bus wears its design\'s picture', () => {
  const visuals = source('transport-visuals.js');
  assert.match(visuals, /function getTransportBusModelForVehicle\(scene, vehicle\)/);
  assert.match(visuals, /getTransportVehicleSkin\(vehicle\)/);
  assert.doesNotMatch(visuals, /modelCursor/, 'no more taking the KMB and Citybus pictures in turn');
});

test('the buying list: thumbnails by design, the chosen one big, bought for a route from its "+ 巴士"', () => {
  const ui = source('transport-ui.js');
  assert.match(ui, /function renderTransportBuyChooser\(state, depotId\)/);
  assert.match(ui, /class="transport-buy-thumb" src="\$\{transportEscapeHtml\(getTransportVehicleClassPicture\(vc, 'sw'\)\)\}"/);
  assert.match(ui, /data-transport-action="select-buy-class"/);
  assert.match(ui, /data-transport-action="turn-buy-picture"/);
  assert.match(ui, /data-transport-buy-sort/);
  // the picture the game draws, through the staged/web asset resolvers
  assert.match(ui, /resolveModelAssetPath\(logical\)/);
  assert.match(ui, /resolveBundledAssetPath\(staged\)/);
  // "+ 巴士" opens the list for the route; buying there sends the bus out and keeps the design
  assert.match(ui, /transportUiState\.buyForRouteId = route\.id;\s*\n\s*transportUiState\.buyClassId = getTransportVehicleClass\(route\.vehicleClassId\)\.id;/);
  assert.match(ui, /setTransportRouteVehicleClass\(routeId, vehicle\.classId\);\s*\n\s*assignTransportVehicleToRoute\(vehicle\.id, routeId\);/);
  const translations = source('i18n.js');
  for (const key of ['transport.buy.rowStats', 'transport.buy.buyForRoute', 'transport.buy.sort.price', 'transport.buy.turn', 'transport.inspector.topSpeed']) {
    assert.equal(translations.split(`'${key}':`).length - 1, 3, key);
  }
});

test('the buying list sorts by company or by era, a heading over each group (公司 / 年代)', () => {
  const classes = transport.listTransportVehicleClasses();
  for (const vc of classes) {
    assert.ok(transport.TRANSPORT_BUS_COMPANIES.includes(vc.company), `${vc.id} has its company`);
    assert.ok([1960, 1970, 1980, 1990, 2000, 2010].includes(vc.era), `${vc.id} has its era`);
  }
  assert.deepEqual([...new Set(classes.map((vc) => vc.company))].sort(),
    ['cmb', 'ctb', 'kmb', 'lwb', 'nlb', 'nwfb']);
  const ui = fs.readFileSync(path.join(__dirname, '..', 'transport-ui.js'), 'utf8');
  assert.match(ui, /const TRANSPORT_BUY_SORTS = \['default', 'company', 'era', 'price', 'capacity', 'speed'\];/);
  assert.match(ui, /class="transport-buy-group"/);
  const i18n = fs.readFileSync(path.join(__dirname, '..', 'i18n.js'), 'utf8');
  for (const key of ['transport.buy.sort.company', 'transport.buy.sort.era', 'transport.buy.eraValue',
    ...transport.TRANSPORT_BUS_COMPANIES.map((c) => `transport.buy.company.${c}`)]) {
    assert.equal(i18n.split(`'${key}':`).length - 1, 3, key);
  }
});
