'use strict';

// 立法局大樓 at true size (legislative-council.js, Norton 2027-01-02): the 4x3 lot at every turn of the map, its
// four pictures, and the 2x2 ones of older saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
function fnSource(file, name) {
  const s = source(file);
  const at = s.indexOf(`function ${name}(`);
  return s.slice(at, s.indexOf('\n}', at) + 2);
}
function setup(rotation = 0) {
  const c = vm.createContext({ console, MAP_WIDTH: 64, MAP_HEIGHT: 64, ORIGIN_X: 0, TILE_WIDTH: 100, TILE_HEIGHT: 50, mapRotation: rotation });
  vm.runInContext([fnSource('main.js', 'isoToScreen'), ...['shun-tak.js', 'landmark-lots.js', 'landmark-facing.js', 'legislative-council.js'].map(source)].join('\n;\n'), c);
  return c;
}
const run = (c, code) => vm.runInContext(code, c);

test('a new one is put up with its pediment facing down-right, and turning the map takes it round with it', () => {
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup(rotation);
    const lot = run(c, "getLandmarkFacingPlan('legislative_council')");
    assert.equal(lot.footprintCols * lot.footprintRows, 12);
    c.record = { type: 'legislative_council', ...lot };
    const views = [0, 1, 2, 3].map((turn) => { c.mapRotation = (rotation + turn) % 4; return run(c, 'getLegislativeCouncilArtKey(record)'); });
    assert.deepEqual(views, ['b', 'a', 'd', 'c'].map((v) => `legislative_council_4x3_${v}`), `put up at turn ${rotation}`);
    // one saved before it could be turned takes the way it was drawn
    c.mapRotation = rotation;
    delete c.record.facing;
    assert.equal(run(c, 'getLegislativeCouncilArtKey(record)'), 'legislative_council_4x3_b');
    assert.equal(c.record.facing, lot.facing);
  }
});

test('the picture changes once the new one is in; a 2x2 one of an older save is left alone', () => {
  const c = setup(0);
  const set = [];
  const asked = [];
  const ready = new Set(['legislative_council_4x3_b']);
  Object.assign(c, {
    getBuildingCount: () => 2, getShunTakRecordArt: (key) => ({ model: { path: key } }), getFixedBuildingModelLoadPath: (m) => m.path,
    setShunTakPieceArt: (scene, id, record, key) => { record.spriteKey = key; set.push([id, key]); },
    requestZoneModelTexture: (scene, model, callback) => asked.push([model.key, callback]),
    buildingData: {
      '5:5': { type: 'legislative_council', spriteKey: 'legislative_council_4x3_b', ...run(c, "getLandmarkFacingPlan('legislative_council')") },
      '30:30': { type: 'legislative_council', spriteKey: 'legislative_council_2x2_alt', footprintCols: 2, footprintRows: 2 },
    },
    scene: { buildingSprites: new Map([['5:5', { active: true }], ['30:30', { active: true }]]), textures: { exists: (key) => ready.has(key) } },
  });
  run(c, 'updateLegislativeCouncil(scene)');
  assert.equal(asked.length + set.length, 0);
  c.mapRotation = 1;
  run(c, 'updateLegislativeCouncil(scene)'); run(c, 'updateLegislativeCouncil(scene)');
  assert.deepEqual(asked.map(([key]) => key), ['legislative_council_4x3_a']);
  assert.equal(set.length, 0, 'the old picture stands while it loads');
  ready.add('legislative_council_4x3_a'); asked[0][1](true);
  assert.deepEqual(set, [['5:5', 'legislative_council_4x3_a']]);
  assert.equal(c.buildingData['30:30'].spriteKey, 'legislative_council_2x2_alt');
});

test('the models, their lots, ground corners and night art agree; the 2x2 ones are for old saves only', () => {
  const c = vm.createContext({});
  vm.runInContext(source('constants.js'), c);
  assert.deepEqual([...run(c, "getServiceBuildingModels('legislative_council')")].map((m) => m.spriteKey), ['legislative_council_4x3_b'], 'what a new one may be');
  const models = [...run(c, "getServiceBuildingModelsWithLegacy('legislative_council')")];
  assert.deepEqual(models.map((m) => [m.spriteKey, !!m.legacy, !!m.onDemand]), [
    ['legislative_council_4x3_b', false, false], ['legislative_council_2x2', true, false], ['legislative_council_2x2_alt', true, false],
    ...['a', 'c', 'd'].map((view) => [`legislative_council_4x3_${view}`, false, true]),
  ]);
  models.forEach((m) => assert.ok(fs.existsSync(path.join(ROOT, m.path)), m.path));
  models.filter((m) => !m.legacy).forEach((m) => {
    c.path = m.path;
    const g = run(c, 'BUILDING_GROUND_CORNERS[path]');
    const px = 1024 / 7;
    assert.ok(g.oblong, m.path);
    assert.ok(Math.abs((g.front[0] - g.left[0]) / px - m.footprintCols) < 0.01, `${m.path}: columns`);
    assert.ok(Math.abs((g.right[0] - g.front[0]) / px - m.footprintRows) < 0.01, `${m.path}: rows`);
    assert.ok(fs.existsSync(path.join(ROOT, 'scripts/source-art/legislativeCouncil/night', path.basename(m.path))), `${m.path}: night`);
  });
});

test('a saved one keeps its tiles whichever picture it was saved with', () => {
  const c = vm.createContext({
    getHouseModelBySpriteKey: () => null, getCommercialBuildingModelBySpriteKey: () => null, getIndustrialBuildingModelBySpriteKey: () => null, isPowerPlantSpriteKey: () => false,
  });
  vm.runInContext(source('constants.js'), c);
  vm.runInContext('let serviceBuildingModelMetadata = { legislative_council_4x3_b: { footprintCols: 3, footprintRows: 4, scale: 0.5 } };', c);
  for (const name of ['getTurnedLot', 'isServiceBuildingSpriteKey', 'getServiceBuildingTypeBySpriteKey', 'getServiceBuildingModelBySpriteKey', 'normalizeSpriteBuildingOptions']) vm.runInContext(fnSource('building-placement.js', name), c);
  const size = (key, cols, rows) => { const o = run(c, `normalizeSpriteBuildingOptions('${key}', { footprintCols: ${cols}, footprintRows: ${rows} })`); return [o.footprintCols, o.footprintRows]; };
  assert.deepEqual(size('legislative_council_4x3_b', 3, 4), [3, 4]);
  assert.deepEqual(size('legislative_council_4x3_b', 4, 3), [4, 3]);
  assert.deepEqual(size('legislative_council_4x3_a', 3, 4), [3, 4]);
  assert.deepEqual(size('legislative_council_2x2', 2, 2), [2, 2]);
});
