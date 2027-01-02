// 港澳碼頭 (macau-terminal.js): six pieces of a 12x8 lot of sea, its berths in the channel, and the line to 澳門.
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

const MAP = 64;
// a coast to the south of the sea (rows 40 on are land), a road along it; `turn` makes another side the land
function setup({ rotation = 0, land = (r) => r >= 40, road = (r) => r === 41 } = {}) {
  const c = vm.createContext({
    console, MAP_WIDTH: MAP, MAP_HEIGHT: MAP, TILE_WIDTH: 100, TILE_HEIGHT: 50, ORIGIN_X: 0, mapRotation: rotation,
    WATER: 0, GROUND: 1, BEACH: 3, DIRT: 4, ROAD: 2, activeScene: null, buildingData: {},
    mapData: Array.from({ length: MAP }, (_, r) => Array.from({ length: MAP }, (_, k) => (land(r, k) ? (road(r, k) ? 2 : 1) : 0))),
    isInsideMap: (r, k) => r >= 0 && k >= 0 && r < MAP && k < MAP, getTileId: (r, k) => `${r}:${k}`, removeTree() {},
    isBridgeTile: () => false, canPlaceBuildingFootprint: () => true, toasts: [], city: {},
    transport: { company: { cash: 1e6 }, ferry: null },
    getRegionSeaDestinations: (terminal) => ['macau', ...(terminal ? ['shekou', 'zhuhai', 'zhongshan', 'nansha', 'shunde'] : [])].map((id) => ({ id, km: 60 })), getRegionDestinations: () => ({}), getRegionDestinationName: (id) => id,
    getRegionTransitLegTiles: () => 60, getSpecialBuildingModelBySpriteKey: (key) => ({ spriteKey: key, path: `${key}.png` }),
  });
  c.getTransportExpansionState = () => c.transport;
  c.showToast = (m, k) => c.toasts.push([m, k]);
  c.spendTransportConstruction = (n) => { if (c.transport.company.cash < n) return false; c.transport.company.cash -= n; return true; };
  c.placeSpriteBuilding = (scene, r, k, key) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) scene.buildingSprites.set(`${r + i}:${k + j}`, { key, mapRow: r, mapCol: k, depth: c.isoToScreen(k + 3, r + 3).y }); };
  c.removeBuilding = (scene, r, k) => {
    const record = c.buildingData[`${r}:${k}`];
    delete c.buildingData[`${r}:${k}`];
    c.removeShunTakPieces(scene, record.shunTakLot, {}, 'macau_terminal');
    c.removeMacauTerminalPier(record.shunTakLot);
  };
  vm.runInContext([fnSource('main.js', 'isoToScreen'), source('ferry.js'), source('ferry-sea-exits.js'), source('shun-tak.js'), source('macau-terminal.js')].join('\n;\n'), c);
  c.scene = { buildingSprites: new Map() };
  c.run = (code) => vm.runInContext(code, c);
  return c;
}

const COASTS = {
  n: { land: (r) => r >= 40, road: (r) => r === 41 },
  s: { land: (r) => r < 24, road: (r) => r === 22 },
  w: { land: (r, k) => k >= 40, road: (r, k) => k === 41 },
  e: { land: (r, k) => k < 24, road: (r, k) => k === 22 },
};
const PRESS = { n: [34, 32], s: [29, 32], w: [32, 34], e: [32, 29] };

test('off any coast a press finds its lot: on the sea, its way in on the shore, six pieces tiling it', () => {
  for (const [dir, coast] of Object.entries(COASTS)) {
    const c = setup(coast);
    const plan = c.run(`getMacauTerminalPlan(${PRESS[dir]})`);
    assert.ok(plan.ok, `${dir}: ${plan.code}`);
    assert.equal(plan.facing, dir);
    const seen = new Set();
    c.run(`getMacauTerminalPieces(${plan.row}, ${plan.col}, '${dir}')`).forEach(([r, k]) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { seen.add(`${r + i}:${k + j}`); assert.equal(c.mapData[r + i][k + j], 0); }
    });
    assert.equal(seen.size, 96);
    for (let r = plan.row; r < plan.row + plan.footprintRows; r++) for (let k = plan.col; k < plan.col + plan.footprintCols; k++) assert.ok(seen.has(`${r}:${k}`));
    c.run(`getMacauTerminalShoreTiles(${plan.row}, ${plan.col}, '${dir}')`).forEach(([r, k]) => assert.notEqual(c.mapData[r][k], 0));
  }
});

test('it says why not: far out at sea, no road, a strait too narrow, something in the way', () => {
  assert.equal(setup().run('getMacauTerminalPlan(15, 32).ok'), false);
  assert.equal(setup({ road: () => false }).run('getMacauTerminalPlan(34, 32).code'), 'noRoad');
  assert.equal(setup({ land: (r) => r >= 40 || r < 34 }).run('getMacauTerminalPlan(36, 32).ok'), false);
  const c = setup();
  for (let k = 0; k < MAP; k += 3) c.buildingData[`34:${k}`] = { type: 'x' };
  assert.equal(c.run('getMacauTerminalPlan(34, 32).ok'), false);
});

test('one press: the terminal up, the line to 澳門 open, a jetfoil on it out of the channel and off the map', () => {
  for (const [dir, coast] of Object.entries(COASTS)) {
    const c = setup(coast);
    c.run(`placeMacauTerminal(scene, getMacauTerminalPlan(${PRESS[dir]}))`);
    assert.equal(Object.values(c.buildingData).filter((b) => b.type === 'macau_terminal').length, 6);
    const state = c.run('getFerryState()');
    assert.equal(state.piers.length, 1);
    assert.equal(state.routes.length, 1, `${dir}: ${JSON.stringify(c.toasts)}`);
    assert.equal(state.routes[0].offMap.destination, 'macau');
    assert.equal(state.vessels.length, 1);
    assert.equal(c.transport.company.cash, 1e6 - 2400);
    const legs = c.run('getFerryRouteLegs(getFerryState().routes[0])');
    const lot = c.run('getFerryPierLot(getFerryState().piers[0])');
    // straight out along the channel, then never over the piers
    const berth = legs.out.from;
    const across = dir === 'n' || dir === 's';
    const [r1, k1] = legs.out.points[1];
    assert.ok(across ? Math.abs(r1 - berth.r) < 1e-9 : Math.abs(k1 - berth.c) < 1e-9, `${dir}: out along the channel`);
    assert.ok(across ? 'ew'.includes(berth.dir) : 'ns'.includes(berth.dir));
    legs.out.points.slice(1).forEach(([r, k]) => assert.ok(!(r > lot.row - 0.5 && r < lot.row + lot.rows - 0.5 && k > lot.col - 0.5 && k < lot.col + lot.cols - 0.5), `${dir}: ${r},${k} clear of the lot`));
    assert.ok(legs.out.flying && legs.back.flying);
    assert.equal(legs.back.to.dir, { n: 's', s: 'n', e: 'w', w: 'e' }[berth.dir]);
    // kept through a save
    const again = c.run('normalizeFerryState(JSON.parse(JSON.stringify(getFerryState())))');
    assert.equal(again.piers[0].kind, 'macau');
    // a second press from its window is another boat; nothing may be built under its way in
    assert.equal(c.run('pressMacauTerminal(getFerryState().piers[0].id)'), true);
    assert.equal(c.run('getFerryState().vessels.length'), 2);
    const way = c.run(`getMacauTerminalWayTiles(${lot.row}, ${lot.col}, '${dir}')`);
    assert.ok(way.every(([r, k]) => c.run(`isMacauTerminalWayTile(${r}, ${k})`)));
    // and pulled down, pier, line and boats go with it
    const [r, k] = Object.keys(c.buildingData)[2].split(':').map(Number);
    c.run(`removeBuilding(scene, ${r}, ${k})`);
    assert.equal(Object.keys(c.buildingData).length, 0);
    assert.deepEqual([c.run('getFerryState().piers.length'), c.run('getFerryState().routes.length'), c.run('getFerryState().vessels.length')], [0, 0, 0]);
  }
});

test('the Greater Bay Area\'s ports from its window: a line each, at its own berth, clear of the boats at the others', () => {
  const c = setup();
  c.transport.company.cash = 1e6;
  c.run('placeMacauTerminal(scene, getMacauTerminalPlan(34, 32))');
  const ports = c.run('FERRY_JETFOIL_DESTINATIONS');
  assert.equal(ports.length, c.run('MACAU_TERMINAL.berths.length'));
  const pierId = c.run('getFerryState().piers[0].id');
  ports.slice(1).forEach((id) => assert.equal(c.run(`pressMacauTerminal('${pierId}', '${id}')`), true, id));
  const state = c.run('getFerryState()');
  assert.deepEqual([...state.routes.map((r) => r.offMap.destination)], [...ports]);
  assert.equal(state.vessels.length, 6);
  assert.equal(c.transport.company.cash, 1e6 - 6 * 2400);
  const legs = state.routes.map((_, i) => c.run(`getFerryRouteLegs(getFerryState().routes[${i}])`));
  // (the lot looks north: the channel runs along the map's columns) a jetfoil is 1.37 tiles long and 0.45 across
  const clear = (a, b) => Math.abs(a.c - b.c) >= 1.37 || Math.abs(a.r - b.r) >= 0.45;
  legs.forEach((leg, i) => {
    legs.forEach((other, j) => {
      if (i === j) return;
      const last = leg.out.lengths[1];
      for (let d = 0; d <= last; d += 0.05) assert.ok(clear(c.run(`ferryPointAlong(getFerryRouteLegs(getFerryState().routes[${i}]).out, ${d})`), other.out.from), `${ports[i]} passes the ${ports[j]} boat at ${d.toFixed(2)}`);
    });
    // on her hull all along the channel
    const at = c.run(`ferrySailingPoint(getFerryRouteLegs(getFerryState().routes[${i}]).out, ${leg.out.lengths[1]} / FERRY.speedTilesPerMinute)`);
    assert.equal(at.foil, undefined, ports[i]);
  });
  // a line cannot be turned to a port that has one; every port more brings riders, but fewer to each line
  assert.equal(c.run(`setFerryRouteOffMapDestination(getFerryState().routes[1].id, 'macau')`), false);
  assert.equal(c.run('ferryPierDraw(getFerryState().piers[0])'), 2.25);
  const html = c.run(`buildMacauTerminalInspectHtml(getTileId(getFerryState().piers[0].row, getFerryState().piers[0].col))`);
  ports.forEach((id) => assert.ok(html.includes(`data-destination="${id}"`), id));
});

test('the bulldozer on its pier takes the building too; a landlocked sea has no way to 澳門', () => {
  const c = setup();
  c.run('placeMacauTerminal(scene, getMacauTerminalPlan(34, 32))');
  c.run('{ const p = getFerryState().piers[0]; demolishFerryPierAt(scene, p.row + 1, p.col + 1, { confirmed: true }); }');
  assert.equal(Object.keys(c.buildingData).length, 0);
  const lake = setup({ land: (r, k) => r >= 40 || r < 10 || k < 10 || k > 54 });
  lake.run('placeMacauTerminal(scene, getMacauTerminalPlan(34, 32))');
  assert.equal(lake.run('getFerryState().routes.length'), 0);
  assert.equal(lake.toasts.at(-1)[1], 'warning');
});

test('off a 信德中心 it takes its own place, so that the way in meets the podium', () => {
  for (const [dir, lot] of [['n', [42, 20]], ['s', [18, 20]], ['w', [20, 42]], ['e', [20, 18]]]) {
    const c = setup({ n: { ...COASTS.n }, s: { ...COASTS.s }, w: { ...COASTS.w }, e: { ...COASTS.e } }[dir]);
    c.buildingData[`${lot[0]}:${lot[1]}`] = { type: 'shun_tak_centre', shunTakLot: `${lot[0]}:${lot[1]}`, shunTakFacing: dir };
    // the podium stands all along the shore, the road on its far side: through it is the way
    c.activeScene = c.scene;
    c.run(`getShunTakPieces(${lot}, '${dir}')`).forEach(([r, k]) => {
      c.placeSpriteBuilding(c.scene, r, k, 'x');
      c.buildingData[`${r}:${k}`] = { type: 'shun_tak_centre', shunTakLot: `${lot[0]}:${lot[1]}`, shunTakFacing: dir };
    });
    for (let r = 0; r < MAP; r++) for (let k = 0; k < MAP; k++) if (c.mapData[r][k] === 2) c.mapData[r][k] = 1;
    const at = { n: [36, 30], s: [26, 30], w: [30, 36], e: [30, 26] }[dir];
    const plan = c.run(`getMacauTerminalPlan(${at})`);
    assert.ok(plan.ok, `${dir} ${plan.code}`);
    assert.equal(plan.facing, dir);
    // the two lots' right-hand corners in line, two tiles between them
    const pieces = c.run(`getShunTakPieces(${lot}, '${dir}')`);
    const across = dir === 'n' || dir === 's';
    assert.equal(across ? plan.col : plan.row, across ? lot[1] : lot[0]);
    assert.equal(pieces.length, 3);
    const gap = { n: lot[0] - plan.row - 8, s: plan.row - lot[0] - 4, w: lot[1] - plan.col - 8, e: plan.col - lot[1] - 4 }[dir];
    assert.equal(gap, 2);
  }
});

test('a jetfoil in the channel is drawn between the two piers at every turn of the map', () => {
  for (const [dir, coast] of Object.entries(COASTS)) for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup({ ...coast, rotation });
    c.run(`placeMacauTerminal(scene, getMacauTerminalPlan(${PRESS[dir]}))`);
    const pier = c.run('getFerryState().piers[0]');
    const berths = c.run('getMacauTerminalBerths(getFerryState().piers[0])');
    const pieces = c.run(`getMacauTerminalPieces(${pier.row}, ${pier.col}, '${dir}')`);
    berths.forEach((b, k) => [0, 1e6].forEach((depth) => {
      c.boat = { depth, setDepth(d) { this.depth = d; } };
      c.point = b.berth; c.pier = pier;
      assert.equal(c.run('orderBoatByMacauTerminal(scene, boat, point, pier)'), true);
      const col = Math.floor(c.run(`MACAU_TERMINAL.berths[${k}].along`) / 4);
      const [outer, inner] = [col, col + 3].map((i) => c.scene.buildingSprites.get(pieces[i].join(':')).depth);
      assert.ok(c.boat.depth > Math.min(outer, inner) && c.boat.depth < Math.max(outer, inner), `facing ${dir}, turn ${rotation}, berth ${k + 1}`);
    }));
  }
});

test('a city with no other pier still learns how big a jetfoil is', () => {
  const c = setup();
  c.asked = 0;
  c.loadTyphoonShelterPlacement = () => { c.asked++; };
  c.loadTyphoonShelterTextures = () => {};
  c.getTyphoonShelterObjectTexturePaths = () => [];
  c.run('loadJetfoilTextures(scene); loadJetfoilTextures(scene);');
  assert.equal(c.asked, 1);
});

test('its art and its place in the game', async () => {
  const sharp = require('sharp');
  for (const view of 'abcd') for (let part = 1; part <= 6; part++) {
    for (const file of [`Models/specialSites/4x4/macauTerminal4-${view}${part}.png`, `scripts/source-art/macauTerminal/night/macauTerminal4-${view}${part}.png`]) {
      const { width, height } = await sharp(path.join(ROOT, file)).metadata();
      assert.deepEqual([width, height], [1024, 1024], file);
    }
  }
  const html = source('index.html');
  assert.ok(html.indexOf('src="macau-terminal.js"') > html.indexOf('src="shun-tak.js"'));
  assert.match(html, /data-tool="macau-terminal"/);
  assert.match(source('tools.js'), /placeMacauTerminal\(scene, quote\.site\)/);
  assert.match(source('building-placement.js'), /removeMacauTerminalPier\(record\.shunTakLot\)/);
  assert.match(source('scripts/painted-night.js'), /scripts\/source-art\/macauTerminal\/night/);
  const i18n = source('i18n.js');
  ['building.macauTerminal', 'macauTerminal.go', 'macauTerminal.place.way'].forEach((key) => assert.equal(i18n.split(`'${key}'`).length - 1, 3, key));
});
