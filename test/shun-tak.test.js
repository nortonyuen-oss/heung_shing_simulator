// 信德中心 (shun-tak.js): a 12x4 lot drawn as three 4x4 pieces that must join at every turn of the map.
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

function setup(rotation = 0, sea = () => false) {
  const MAP = 64;
  const context = vm.createContext({
    console, MAP_WIDTH: MAP, MAP_HEIGHT: MAP, ORIGIN_X: 0, TILE_WIDTH: 100, TILE_HEIGHT: 50, mapRotation: rotation, WATER: 1,
    mapData: Array.from({ length: MAP }, (_, r) => Array.from({ length: MAP }, (_, c) => (sea(r, c) ? 1 : 0))),
    isInsideMap: (r, c) => r >= 0 && c >= 0 && r < MAP && c < MAP,
    canPlaceBuildingFootprint: () => true,
  });
  vm.runInContext(source('shun-tak.js'), context);
  vm.runInContext(fnSource('main.js', 'isoToScreen'), context);
  return context;
}

test('at every turn of the map the four facings take the four views', () => {
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup(rotation);
    const views = ['n', 'e', 's', 'w'].map((dir) => vm.runInContext(`getShunTakView('${dir}')`, c));
    assert.deepEqual([...views].sort(), ['a', 'b', 'c', 'd'], `turn ${rotation}`);
  }
});

test('the three pieces tile the lot, and on screen run the way the cut pictures do', () => {
  // part 1 to part 3 on screen, by view: the sea side faces lower left in a, and part 1 is on the right hand
  // of someone looking out of it
  const run = { a: [1, 1], b: [1, -1], c: [-1, -1], d: [-1, 1] };
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup(rotation);
    for (const dir of ['n', 'e', 's', 'w']) {
      const lot = vm.runInContext(`getShunTakFootprint('${dir}')`, c);
      const pieces = vm.runInContext(`getShunTakPieces(10, 10, '${dir}')`, c);
      const seen = new Set();
      pieces.forEach(([r, col]) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) seen.add(`${r + i}:${col + j}`); });
      assert.equal(seen.size, 48);
      for (let r = 10; r < 10 + lot.footprintRows; r++) for (let k = 10; k < 10 + lot.footprintCols; k++) assert.ok(seen.has(`${r}:${k}`), `${dir} ${r}:${k}`);
      const view = vm.runInContext(`getShunTakView('${dir}')`, c);
      const at = ([r, k]) => c.isoToScreen(k + 1.5, r + 1.5);
      const [first, , last] = pieces.map(at);
      assert.deepEqual([Math.sign(last.x - first.x), Math.sign(last.y - first.y)], run[view], `turn ${rotation}, facing ${dir}, view ${view}`);
      assert.equal(vm.runInContext(`getShunTakArtKey('${dir}', 2)`, c), `shun_tak_4x4_${view}2`);
    }
  }
});

test('near the sea it turns to it; inland the sea side faces the viewer', () => {
  const inland = setup(0);
  const plan = vm.runInContext('getShunTakPlan(10, 10)', inland);
  assert.equal(vm.runInContext(`getShunTakView('${plan.facing}')`, inland), 'a');
  for (const [dir, sea] of [['n', (r) => r < 10], ['s', (r) => r > 13], ['w', (r, c) => c < 10], ['e', (r, c) => c > 13]]) {
    for (let rotation = 0; rotation < 4; rotation++) {
      const c = setup(rotation, sea);
      assert.equal(vm.runInContext('getShunTakPlan(10, 10).facing', c), dir, `sea ${dir}, turn ${rotation}`);
    }
  }
});

test('one piece bulldozed takes the lot, and no other centre\'s', () => {
  const c = setup(0);
  const gone = [];
  c.buildingData = {
    '1:1': { type: 'shun_tak_centre', shunTakLot: '1:1' }, '1:5': { type: 'shun_tak_centre', shunTakLot: '1:1' },
    '1:9': { type: 'shun_tak_centre', shunTakLot: '1:1' }, '20:1': { type: 'shun_tak_centre', shunTakLot: '20:1' },
  };
  c.removeBuilding = (scene, row, col) => { gone.push(`${row}:${col}`); delete c.buildingData[`${row}:${col}`]; };
  vm.runInContext("removeShunTakPieces(null, '1:1')", c);
  assert.deepEqual(gone, ['1:1', '1:5', '1:9']);
  assert.ok(c.buildingData['20:1']);
});

test('twelve day pictures and their night ones, 1024x2048, and the game wired to them', async () => {
  const sharp = require('sharp');
  for (const view of 'abcd') for (const part of [1, 2, 3]) {
    for (const file of [`Models/specialSites/4x4/shunTak4-${view}${part}.png`, `scripts/source-art/shunTak/night/shunTak4-${view}${part}.png`]) {
      const { width, height } = await sharp(path.join(ROOT, file)).metadata();
      assert.deepEqual([width, height], [1024, 2048], file);
    }
  }
  const html = source('index.html');
  assert.ok(html.indexOf('src="shun-tak.js"') > html.indexOf('src="racecourse.js"'));
  assert.match(html, /data-tool="shun-tak-centre"/);
  assert.match(source('main.js'), /updateShunTak\(this\)/);
  assert.match(source('tools.js'), /placeShunTak\(scene, row, col\);/);
  assert.match(source('building-placement.js'), /removeShunTakPieces\(scene, record\.shunTakLot, options\)/);
  assert.match(source('scripts/painted-night.js'), /scripts\/source-art\/shunTak\/night/);
  const i18n = source('i18n.js');
  assert.equal((i18n.match(/'building\.shunTakCentre'/g) || []).length, 3);
});
