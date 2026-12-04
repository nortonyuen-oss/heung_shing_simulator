const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');

function createRandom(seedText) {
  const seedString = String(seedText ?? '');
  let hash = 2166136261;
  for (let index = 0; index < seedString.length; index++) {
    hash ^= seedString.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createDistrictsVm(overrides = {}) {
  const context = vm.createContext({
    console,
    currentSeed: 'seed-a',
    MAP_WIDTH: 256,
    MAP_HEIGHT: 256,
    createRandom,
    getDistrictSignForTile: () => null,
    ...overrides,
  });
  const source = fs.readFileSync(path.join(ROOT, 'city-districts.js'), 'utf8');
  vm.runInContext(source, context, { filename: 'city-districts.js' });
  return context;
}

test('every tile resolves to one of the 18 HK districts when no sign covers it', () => {
  const context = createDistrictsVm();
  const samples = [[0, 0], [0, 255], [255, 0], [255, 255], [128, 128], [40, 200], [200, 40]];
  const zhNames = new Set(context.getBaseCityDistricts().map((d) => d.zh));
  samples.forEach(([row, col]) => {
    const result = context.getDistrictNameForTile(row, col);
    assert.ok(zhNames.has(result.zh), `${result.zh} should be one of the 18 HK districts`);
    assert.ok(result.sourceId.startsWith('base:'));
    assert.equal(result.zh.endsWith('區'), true);
  });
});

test('the 18 base districts are scattered as distinct, non-overlapping seed points', () => {
  const context = createDistrictsVm();
  const districts = context.getBaseCityDistricts();
  assert.equal(districts.length, 18);
  const uniquePositions = new Set(districts.map((d) => `${d.row}:${d.col}`));
  assert.equal(uniquePositions.size, 18);
  const uniqueNames = new Set(districts.map((d) => d.zh));
  assert.equal(uniqueNames.size, 18);
});

test('zhRoot strips the trailing 區 for compounding into place names', () => {
  const context = createDistrictsVm();
  context.getBaseCityDistricts().forEach((district) => {
    assert.equal(district.zhRoot, district.zh.replace(/區$/, ''));
    assert.equal(district.zhRoot.endsWith('區'), false);
  });
});

test('the same seed always reproduces the same district layout', () => {
  const a = createDistrictsVm({ currentSeed: 'same-seed' });
  const b = createDistrictsVm({ currentSeed: 'same-seed' });
  assert.equal(JSON.stringify(a.getBaseCityDistricts()), JSON.stringify(b.getBaseCityDistricts()));
});

test('a different seed reshuffles the district layout', () => {
  const a = createDistrictsVm({ currentSeed: 'seed-one' });
  const b = createDistrictsVm({ currentSeed: 'seed-two' });
  assert.notEqual(JSON.stringify(a.getBaseCityDistricts()), JSON.stringify(b.getBaseCityDistricts()));
});

test('a district sign overrides the base HK district for tiles within its radius', () => {
  const sign = { id: 'sign-1', name: '自定義新市鎮', englishName: 'Custom New Town', row: 50, col: 50, radius: 10 };
  const context = createDistrictsVm({
    getDistrictSignForTile: (row, col) => (
      Math.hypot(row - sign.row, col - sign.col) <= sign.radius ? sign : null
    ),
  });
  const covered = context.getDistrictNameForTile(52, 51);
  assert.equal(covered.zh, '自定義新市鎮');
  assert.equal(covered.en, 'Custom New Town');
  assert.equal(covered.zhRoot, '自定義新市鎮');
  assert.equal(covered.sourceId, 'sign:sign-1');
  assert.equal(JSON.stringify(covered.center), JSON.stringify({ row: 50, col: 50 }));

  const outside = context.getDistrictNameForTile(200, 200);
  assert.equal(outside.sourceId.startsWith('base:'), true);
});

function createRealDistrictsVm(overrides = {}) {
  const context = createDistrictsVm(overrides);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'hk-district-maps.js'), 'utf8'), context);
  return context;
}

test('all 24 real map presets have researched localities in their own map coordinates', () => {
  const context = createRealDistrictsVm();
  const maps = vm.runInContext('HK_DISTRICT_MAPS', context);
  assert.equal(maps.length, 24);
  for (const map of maps) {
    context.currentSeed = `hk-district:${map.id}:v1`;
    const districts = context.getBaseCityDistricts();
    assert.ok(districts.length >= 3, `${map.id} needs local locality coverage`);
    for (const district of districts) {
      assert.ok(district.sourceId.startsWith('real:'));
      assert.equal(context.getDistrictNameForTile(district.row, district.col).zh, district.zh);
    }
  }
});

test('opposite sides of Victoria Harbour have their real names, including legacy saves', () => {
  const context = createRealDistrictsVm({ currentSeed: 'hk-district:victoria-harbour:v1' });
  const names = context.getBaseCityDistricts();
  const central = names.find((entry) => entry.zh === '中環');
  const tst = names.find((entry) => entry.zh === '尖沙咀');
  assert.ok(central.row > tst.row);
  assert.equal(context.getDistrictNameForTile(central.row, central.col).zh, '中環');
  assert.equal(context.getDistrictNameForTile(tst.row, tst.col).zh, '尖沙咀');
  assert.ok(!names.some((entry) => entry.zh === '元朗區'));
});

test('real naming follows geography rather than city seed and invalidates on a source change', () => {
  const context = createRealDistrictsVm({ currentTerrainMetadata: { features: ['hk-district:sha-tin'] } });
  const original = JSON.stringify(context.getBaseCityDistricts());
  context.currentSeed = 'another-seed';
  assert.equal(JSON.stringify(context.getBaseCityDistricts()), original);
  context.currentTerrainMetadata = { features: ['hk-district:tai-po'] };
  assert.notEqual(JSON.stringify(context.getBaseCityDistricts()), original);
  assert.ok(context.getBaseCityDistricts().some((entry) => entry.zh === '大埔墟'));
  context.currentTerrainMetadata = { features: ['original-terrain'] };
  assert.equal(context.getBaseCityDistricts().length, 18);
  assert.ok(context.getBaseCityDistricts().every((entry) => entry.zh.endsWith('區')));
});

test('all eight sampled-terrain orientations keep names on the corresponding terrain tile', () => {
  const context = createRealDistrictsVm();
  const locality = { zh: 'test', en: 'test', e: 1810, n: -810 };
  const expected = [[40, 90], [165, 40], [215, 165], [90, 215], [40, 165], [165, 215], [215, 90], [90, 40]];
  for (let index = 0; index < 8; index++) {
    const point = context.projectHkLocalityToTile(locality, { westE: 0, northN: 0, turns: index % 4, mirror: index >= 4 });
    assert.deepEqual([point.row, point.col], expected[index]);
  }
});

test('an isolated real window uses the nearest real locality without random district fallback', () => {
  const context = createRealDistrictsVm({ currentTerrainMetadata: { features: ['hk-sample:10,10,0'] } });
  assert.equal(context.getBaseCityDistricts().length, 0);
  assert.ok(context.getDistrictNameForTile(128, 128).sourceId.startsWith('real:'));
});

test('a player sign still overrides real geography', () => {
  const context = createRealDistrictsVm({
    currentSeed: 'hk-district:sha-tin:v1',
    getDistrictSignForTile: () => ({ id: 'custom', name: '新名字', englishName: 'New name', row: 128, col: 128 }),
  });
  assert.equal(context.getDistrictNameForTile(128, 128).sourceId, 'sign:custom');
});

test('a fictional map stays random even when its player-entered seed resembles a preset id', () => {
  const context = createRealDistrictsVm({ currentSeed: 'hk-district:sha-tin:v1',
    currentTerrainMetadata: { profileType: 'hk-any', features: ['original-terrain'] } });
  assert.equal(context.getBaseCityDistricts().length, 18);
  assert.ok(context.getBaseCityDistricts().every((entry) => !entry.sourceId));
});
