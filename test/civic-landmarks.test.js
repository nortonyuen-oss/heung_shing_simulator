'use strict';

// 香城醫院, 香城大學, 香城理工大學 and 香城會議展覽中心 at true size (building-models-draft/hospital, university, expo;
// Norton 2027-01-02), and the smaller ones of older saves: the same pictures on the lots they had.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const c = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), c);
const plain = (code) => JSON.parse(JSON.stringify(vm.runInContext(code, c)));

test('new ones take their true lots; the old lots are for old saves only, and wear the new pictures', () => {
  const lots = (models) => models.map((m) => [m.spriteKey, m.footprintCols, m.footprintRows, !!m.legacy]);
  // (and from their other sides, never drawn for a new one but by its turn: landmark-facing.js)
  const sides = (...keys) => keys.flatMap((key) => ['b', 'c', 'd'].map((view) => [`${key}_${view}`, ...(key.startsWith('exhibition') ? [10, 10] : [6, 6]), false]));
  assert.deepEqual(plain("getServiceBuildingModels('hospital').concat(getServiceBuildingModels('university')).map((m) => m.spriteKey)"), ['hospital_6x6', 'university_6x6', 'university_6x6_alt']);
  assert.deepEqual(lots(plain("getServiceBuildingModelsWithLegacy('hospital')")), [['hospital_6x6', 6, 6, false], ['hospital_5x5', 5, 5, true], ['hospital_4x4', 4, 4, true], ...sides('hospital_6x6')]);
  assert.deepEqual(lots(plain("getServiceBuildingModelsWithLegacy('university')")), [['university_6x6', 6, 6, false], ['university_6x6_alt', 6, 6, false], ['university_4x4', 4, 4, true], ['university_4x4_alt', 4, 4, true], ...sides('university_6x6', 'university_6x6_alt')]);
  assert.deepEqual(lots(plain("getAllSpecialBuildingModels('exhibition_center')")), [['exhibition_center_10x10', 10, 10, false], ['exhibition_center_4x4', 4, 4, true], ...sides('exhibition_center_10x10')]);
  const art = plain("Object.fromEntries([...getServiceBuildingModelsWithLegacy('hospital'), ...getServiceBuildingModelsWithLegacy('university'), ...getAllSpecialBuildingModels('exhibition_center')].map((m) => [m.spriteKey, [getFixedBuildingTextureKey(m), m.path]]))");
  for (const [old, now] of Object.entries({ hospital_5x5: 'hospital_6x6', hospital_4x4: 'hospital_6x6', university_4x4: 'university_6x6', university_4x4_alt: 'university_6x6_alt', exhibition_center_4x4: 'exhibition_center_10x10' })) assert.deepEqual(art[old], art[now], old);
});

test('each has its day and night pictures, drawn to fill its lot', () => {
  const models = [...plain("getServiceBuildingModels('hospital')"), ...plain("getServiceBuildingModels('university')"), plain('SPECIAL_BUILDING_MODELS.exhibition_center')];
  models.forEach((m) => {
    const day = fs.readFileSync(path.join(ROOT, m.path)); const night = fs.readFileSync(path.join(ROOT, 'scripts/source-art/civicLandmarks/night', path.basename(m.path)));
    const size = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)];
    assert.deepEqual(size(night), size(day), m.path);
    const { left, front, right } = plain(`BUILDING_GROUND_CORNERS['${m.path}']`); const [w] = size(day);
    assert.deepEqual([right[0] - left[0], front[0] - left[0], front[1] - left[1]], [w, w / 2, w / 4], m.path);
  });
});
