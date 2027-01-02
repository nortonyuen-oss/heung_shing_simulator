'use strict';

// 香城醫院, 香城大學, 香城理工大學 and 香城會議展覽中心 at true size (building-models-draft/hospital, university, expo;
// Norton 2027-01-02), and the smaller ones of older saves with the pictures they had.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const c = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'constants.js'), 'utf8'), c);
const plain = (code) => JSON.parse(JSON.stringify(vm.runInContext(code, c)));

test('new ones take their true lots; the old lots and pictures are for old saves only', () => {
  const lots = (models) => models.map((m) => [m.spriteKey, m.footprintCols, m.footprintRows, !!m.legacy]);
  assert.deepEqual(lots(plain("getServiceBuildingModelsWithLegacy('hospital')")), [['hospital_6x6', 6, 6, false], ['hospital_5x5', 5, 5, true], ['hospital_4x4', 4, 4, true]]);
  assert.deepEqual(lots(plain("getServiceBuildingModelsWithLegacy('university')")), [['university_6x6', 6, 6, false], ['university_6x6_alt', 6, 6, false], ['university_4x4', 4, 4, true], ['university_4x4_alt', 4, 4, true]]);
  assert.deepEqual(lots(plain("getAllSpecialBuildingModels('exhibition_center')")), [['exhibition_center_10x10', 10, 10, false], ['exhibition_center_4x4', 4, 4, true]]);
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
