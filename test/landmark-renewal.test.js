'use strict';

// Old convention centres, hospitals, universities, churches and Murray Houses of a loaded city take their true lots where
// there is bare land for them (landmark-renewal.js; Norton 2027-01-02: 新會展取代舊會展…), and never at anyone's cost.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const MAP = 40;

// A city with the real lots and rules, its sprites and placement stood in for.
function city({ taken = () => false, zoned = () => false, road = () => false, hill = () => 0, buildings = {}, campaign } = {}) {
  const c = vm.createContext({ console });
  vm.runInContext(source('constants.js'), c);
  vm.runInContext(`
    var ORIGIN_X = 0, MAP_WIDTH = ${MAP}, MAP_HEIGHT = ${MAP}, GROUND = 1, ROAD = 2, WATER = 5, TILE_WIDTH = 100, TILE_HEIGHT = 50;
    var buildingData = {}, mapRotation = 0, sprites = new Map(), toasts = [], refreshed = 0, city = {};
    var zoneMap = [], heightMap = [], mapData = [];
    function getTileId(r, k) { return r + ':' + k; }
    function isInsideMap(r, k) { return r >= 0 && k >= 0 && r < ${MAP} && k < ${MAP}; }
    function getSpecialBuildingModelBySpriteKey(key) { return Object.keys(SPECIAL_BUILDING_MODELS).flatMap((type) => getAllSpecialBuildingModels(type)).find((m) => m.spriteKey === key) || null; }
    function getServiceBuildingModelBySpriteKey(key) { return Object.keys(SERVICE_BUILDING_MODELS).flatMap((type) => getServiceBuildingModelsWithLegacy(type)).find((m) => m.spriteKey === key) || null; }
    function placeSpriteBuilding(scene, r, k, key, opts) { for (let i = 0; i < opts.footprintRows; i++) for (let j = 0; j < opts.footprintCols; j++) { if (sprites.has(getTileId(r + i, k + j))) throw new Error('on another: ' + (r + i) + ':' + (k + j)); sprites.set(getTileId(r + i, k + j), key + '@' + r + ':' + k); } }
    function removeBuilding(scene, r, k) { const own = sprites.get(getTileId(r, k)); [...sprites].forEach(([id, at]) => { if (at === own) sprites.delete(id); }); delete buildingData[getTileId(r, k)]; }
    function invalidateBuildingCountCache() {} function refreshInfrastructureEffects() { refreshed++; }
    function showToast(text) { toasts.push(text); } function t(key, v) { return key + ' ' + v.count; }
  `, c);
  vm.runInContext([source('shun-tak.js'), source('landmark-lots.js'), source('landmark-renewal.js'),
    source('main.js').match(/function isoToScreen\([\s\S]*?\n}\n/)[0]].join('\n;\n'), c);
  Object.assign(c, { taken, zoned, road, hill });
  vm.runInContext(`
    for (let r = 0; r < ${MAP}; r++) { zoneMap.push([]); heightMap.push([]); mapData.push([]); for (let k = 0; k < ${MAP}; k++) { zoneMap[r].push(zoned(r, k) ? ZONE_RES : ZONE_NONE); heightMap[r].push(hill(r, k)); mapData[r].push(road(r, k) ? ROAD : GROUND); } }
    function canPlaceBuildingFootprint(r, k, w, h) { for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { if (!isInsideMap(r + i, k + j) || mapData[r + i][k + j] === ROAD || taken(r + i, k + j) || sprites.has(getTileId(r + i, k + j))) return false; } return true; }
  `, c);
  for (const [id, record] of Object.entries(buildings)) {
    c.at = { id, record };
    vm.runInContext('{ const [r, k] = at.id.split(":").map(Number); buildingData[at.id] = JSON.parse(JSON.stringify(at.record)); placeSpriteBuilding(null, r, k, at.record.spriteKey, at.record); }', c);
  }
  if (campaign) vm.runInContext('city.campaign = {}', c);
  c.renewed = vm.runInContext('renewOldLandmarks({})', c);
  return { renewed: c.renewed, data: JSON.parse(JSON.stringify(c.buildingData)), toasts: c.toasts, refreshed: c.refreshed };
}
const old = (type, spriteKey, size, more = {}) => ({ type, spriteKey, footprintCols: size, footprintRows: size, level: 1, population: 0, age: 77, ...more });
const OLD = {
  exhibition_center_4x4: ['exhibition_center', 4, 'exhibition_center_10x10', 10],
  hospital_5x5: ['hospital', 5, 'hospital_6x6', 6],
  hospital_4x4: ['hospital', 4, 'hospital_6x6', 6],
  university_4x4: ['university', 4, 'university_6x6', 6],
  university_4x4_alt: ['university', 4, 'university_6x6_alt', 6],
};

test('one with open ground beside it moves up to its true lot, over its old one, and is the same building', () => {
  for (const [key, [type, size, to, now]] of Object.entries(OLD)) {
    const { renewed, data, toasts, refreshed } = city({ buildings: { '15:15': old(type, key, size, { name: 'x' }) } });
    assert.equal(renewed, 1, key);
    const [[id, record], ...rest] = Object.entries(data);
    const [r, k] = id.split(':').map(Number);
    assert.equal(rest.length, 0);
    assert.deepEqual([record.type, record.spriteKey, record.footprintCols, record.footprintRows, record.age, record.name], [type, to, now, now, 77, 'x']);
    assert.ok(r <= 15 && k <= 15 && r + now >= 15 + size && k + now >= 15 + size, 'over the old lot');
    assert.equal(refreshed, 1); assert.equal(toasts.length, 1);
  }
});

test('a church and a Murray House become the pieces of their lots, fronts to the road, counted once', () => {
  for (const [type, key, size] of [['heritage_church', 'heritage_church_3x3', 3], ['murray_house', 'murray_house_2x2', 2]]) {
    const { renewed, data } = city({ road: (r) => r === 20, buildings: { [`${20 - size}:15`]: old(type, key, size) } });
    assert.equal(renewed, 1, type);
    const records = Object.values(data);
    assert.equal(records.length, 2);
    assert.ok(records.every((record) => record.type === type && record.landmarkFacing === 's' && record.footprintCols === 2));
    assert.deepEqual(records.filter((record) => !record.landmarkWing).map((record) => record.age), [77]);
  }
});

test('nothing of the player\'s goes for it: streets, zoned land, buildings and slopes keep the old lot', () => {
  const round = (size) => (r, k) => r < 15 || k < 15 || r >= 15 + size || k >= 15 + size;
  const all = { ...Object.fromEntries(Object.entries(OLD).map(([key, [type, size]]) => [key, [type, size]])), heritage_church_3x3: ['heritage_church', 3], murray_house_2x2: ['murray_house', 2] };
  for (const [key, [type, size]] of Object.entries(all)) {
    for (const what of ['taken', 'zoned', 'road']) {
      const { renewed, data, toasts } = city({ [what]: round(size), buildings: { '15:15': old(type, key, size) } });
      assert.equal(renewed, 0, `${key} ${what}`);
      assert.deepEqual(data, { '15:15': old(type, key, size) });
      assert.equal(toasts.length, 0);
    }
    assert.equal(city({ hill: (r, k) => (round(size)(r, k) ? 1 : 0), buildings: { '15:15': old(type, key, size) } }).renewed, 0, `${key} on a rise`);
  }
});

test('two beside each other do not take the same ground; a chapter\'s city is left as it was laid out', () => {
  const buildings = { '15:15': old('hospital', 'hospital_5x5', 5), '15:20': old('hospital', 'hospital_4x4', 4) };
  assert.equal(city({ buildings }).renewed, 2);      // (the stand-in above throws if one is put on another)
  assert.equal(city({ buildings, campaign: true }).renewed, 0);
});

test('the game is wired to it, for the player\'s own saves', () => {
  const html = source('index.html');
  assert.ok(html.indexOf('src="landmark-renewal.js"') > html.indexOf('src="landmark-lots.js"'));
  assert.match(source('save.js'), /applySaveData\(readyScene, save\);[\s\S]{0,260}renewOldLandmarks\(readyScene\)/);
});
