'use strict';

// 大型寺廟 at true size (building-models-draft/temple, Norton 2027-01-02): 4x4, and the 3x3 one of older saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('a new temple is 4x4 with its own night art; the 3x3 picture is for old saves only', () => {
  const c = vm.createContext({});
  vm.runInContext(source('constants.js'), c);
  const models = [...vm.runInContext("getAllSpecialBuildingModels('grand_temple')", c)];
  assert.deepEqual(models.map((m) => [m.spriteKey, m.footprintCols, m.footprintRows, !!m.legacy]), [['grand_temple_4x4', 4, 4, false], ['grand_temple_3x3', 3, 3, true],
    ...['b', 'c', 'd'].map((view) => [`grand_temple_4x4_${view}`, 4, 4, false])]);      // (from its other sides: landmark-facing.js)
  models.forEach((m) => assert.ok(fs.existsSync(path.join(ROOT, m.path)), m.path));
  const corners = vm.runInContext(`BUILDING_GROUND_CORNERS['${models[0].path}']`, c);
  assert.deepEqual(JSON.parse(JSON.stringify(corners)), { left: [0, 760], front: [512, 1016], right: [1024, 760] });
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/source-art/grandTemple/night', path.basename(models[0].path))));
});

test('both have a forecourt for the New Year incense, and the new one\'s burner stands before the steps', () => {
  const { FESTIVAL_BUILDING_SPOTS, layoutLunarNewYear } = require('../festival-venues.js');
  assert.ok(FESTIVAL_BUILDING_SPOTS.grand_temple_3x3.spots.forecourt);
  const burner = layoutLunarNewYear({ tier: 'standard', phase: 'peak', seed: 'x', temples: [{ id: '4:4', textureKey: 'grand_temple_4x4' }] }).find((p) => p.partId === 'templeIncenseBurner');
  // the picture's pixels to the lot's metres (left corner 0,0; 6.4 px a metre across, 3.2 up)
  const sum = burner.point[0] / 6.4; const diff = (1016 - burner.point[1]) / 3.2;
  const x = (sum + 80 - diff) / 2; const y = (sum - 80 + diff) / 2;
  assert.ok(Math.abs(x - 30) < 1.5, `on the axis: ${x}`);
  assert.ok(y > 5 && y < 15, `between the wall and the steps: ${y}`);
});
