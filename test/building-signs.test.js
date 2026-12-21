const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const source = (fileName) => fs.readFileSync(path.join(ROOT, fileName), 'utf8');
const { BUILDING_SIGN_ART, BUILDING_SIGN_SHEETS } = require('../building-sign-art.js');
global.BUILDING_SIGN_ART = BUILDING_SIGN_ART;
const signs = require('../building-signs.js');

const pngSize = (file) => {
  const buffer = fs.readFileSync(path.join(ROOT, file));
  assert.equal(buffer.toString('ascii', 12, 16), 'IHDR', `${file} is a PNG`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
};
const ALL_ROADS = { left: true, right: true, backLeft: true, backRight: true };
// world px a px of each walk-up's picture as the game draws it (at 20 m a tile a walk-up is some 12 m
// wide, so its three floors are some 30 px): read off the game, 2026-12-21
const WALK_UP_K = {
  'commercialBuilding1-06-L': 0.1887, 'commercialBuilding1-07-L': 0.1638, 'commercialBuilding1-08-L': 0.2439,
  'commercialBuilding1-09-M': 0.1794, 'commercialBuilding1-10-M': 0.2174, 'commercialBuilding1-11-M': 0.152,
  'commercialBuilding1-12-M': 0.2033,
};

test('the 霓虹招牌 come as two 1024-px sheets, one frame a sign, none over another', () => {
  assert.deepEqual(pngSize(BUILDING_SIGN_SHEETS.file), { width: 1024, height: 1024 });
  assert.deepEqual(pngSize(BUILDING_SIGN_SHEETS.litFile), { width: 1024, height: 1024 });
  const ids = Object.keys(BUILDING_SIGN_ART);
  assert.equal(ids.length, 18);
  const frames = ids.map((id) => BUILDING_SIGN_ART[id].frame);
  frames.forEach((f, i) => {
    assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 1024 && f.y + f.h <= 1024, `${ids[i]} on the sheet`);
    frames.slice(i + 1).forEach((g, j) => {
      const apart = f.x + f.w <= g.x || g.x + g.w <= f.x || f.y + f.h <= g.y || g.y + g.h <= f.y;
      assert.ok(apart, `${ids[i]} and ${ids[i + 1 + j]} apart`);
    });
  });
  // Norton's originals, day and night, are kept beside the script that made the sheets
  for (let n = 1; n <= 18; n++) {
    const id = `N${String(n).padStart(2, '0')}`;
    ['day', 'night'].forEach((state) => assert.ok(fs.existsSync(path.join(ROOT, `scripts/source-art/neonSigns/original/${id}-${state}-rot0.png`)), `${id} ${state}`));
  }
});

test('each sign hangs only the ways its picture allows', () => {
  const art = BUILDING_SIGN_ART;
  const { left, right, backLeft, backRight } = signs.BUILDING_SIGN_USES;
  left.flat.forEach((id) => assert.ok(art[id].face === 'left' && art[id].flat, `${id} along the left wall`));
  right.flat.forEach((id) => assert.ok(art[id].face === 'right' && art[id].flat, `${id} along the right wall`));
  // out of the left wall: its own sticking-out signs, or one drawn along the right wall
  left.out.forEach((id) => assert.ok((art[id].face === 'left' && !art[id].flat) || (art[id].face === 'right' && art[id].flat), `${id} out of the left wall`));
  right.out.forEach((id) => assert.ok((art[id].face === 'right' && !art[id].flat) || (art[id].face === 'left' && art[id].flat), `${id} out of the right wall`));
  backLeft.forEach((id) => assert.ok(art[id].face === 'left' && art[id].flat, `${id} past the left corner`));
  backRight.forEach((id) => assert.ok(art[id].face === 'right' && art[id].flat, `${id} past the right corner`));
  // the wall end: the right end on the left wall, the left end on the right wall
  assert.equal(signs.getBuildingSignEnd(art.N01, 'left'), art.N01.ends.right);
  assert.equal(signs.getBuildingSignEnd(art.N03, 'right'), art.N03.ends.left);
  assert.equal(signs.getBuildingSignEnd(art.N07, 'backLeft'), art.N07.ends.right);
  assert.equal(signs.getBuildingSignEnd(art.N02, 'backRight'), art.N02.ends.left);
});

test('the walk-ups that take signs are real pictures, their corners on the canvas', () => {
  Object.entries(signs.BUILDING_SIGN_SLOTS).forEach(([name, slot]) => {
    const file = `Models/commercial/1x1/${name}.png`;
    const { width, height } = pngSize(file);
    ['L', 'FL', 'FR', 'R'].forEach((k) => {
      assert.ok(slot[k][0] > 0 && slot[k][0] < width && slot[k][1] > 0 && slot[k][1] < height, `${name} ${k}`);
    });
    assert.ok(slot.L[0] < slot.FL[0] && slot.FR[0] < slot.R[0], `${name} corners left to right`);
    assert.ok(slot.wall[0] < slot.wall[1] && slot.wall[1] < height, `${name} wall band`);
  });
  assert.equal(signs.getBuildingSignModelName({ modelLogicalPath: 'Models/commercial/1x1/commercialBuilding1-06-L.png' }), 'commercialBuilding1-06-L');
});

test('a building keeps its signs, on the walls over a road only, each sign once, all on the wall', () => {
  assert.deepEqual(Object.keys(WALK_UP_K).sort(), Object.keys(signs.BUILDING_SIGN_SLOTS).sort());
  Object.keys(signs.BUILDING_SIGN_SLOTS).forEach((name) => {
    const k = WALK_UP_K[name];
    const slot = signs.BUILDING_SIGN_SLOTS[name];
    let total = 0;
    for (let i = 0; i < 60; i++) {
      const seed = signs.hashBuildingSignSeed(`${i}:${i * 3}|${name}`);
      const placed = signs.layoutBuildingSigns(name, ALL_ROADS, seed, k, k);
      assert.deepEqual(signs.layoutBuildingSigns(name, ALL_ROADS, seed, k, k), placed, 'the same signs every time');
      assert.equal(new Set(placed.map((p) => p.sign)).size, placed.length, 'no sign twice on one building');
      total += placed.length;
      placed.forEach((p) => {
        const art = BUILDING_SIGN_ART[p.sign];
        // (a tall blade on a low walk-up drawn smaller to fit its band, never under BUILDING_SIGN_MIN_FIT)
        const fit = p.fit || 1;
        assert.ok(fit >= signs.BUILDING_SIGN_MIN_FIT && fit <= 1, `${name} ${p.sign} fit ${fit}`);
        const half = (signs.getBuildingSignBody(art).half * signs.BUILDING_SIGN_SCREEN_PX * fit / art.scale) / k;
        assert.ok(p.h - half >= slot.wall[0] - 1e-6 && p.h + half <= slot.wall[1] + 1e-6, `${name} ${p.sign} on the band`);
        assert.ok(p.u >= 0 && p.u <= 1, `${name} ${p.sign} on the wall`);
        if (p.use === 'left' || p.use === 'right') assert.notEqual(slot[p.use], null, `${name} has no signs on its ${p.use} wall`);
      });
      // one road by the left wall: signs there and past no corner
      const leftOnly = signs.layoutBuildingSigns(name, { left: true, right: false, backLeft: false, backRight: false }, seed, k, k);
      leftOnly.forEach((p) => assert.equal(p.use, 'left'));
      assert.deepEqual(signs.layoutBuildingSigns(name, { left: false, right: false, backLeft: false, backRight: false }, seed, k, k), []);
    }
    // 80年代: a corner block over four roads averages three signs or more
    assert.ok(total / 60 >= 3, `${name} averages ${total / 60}`);
  });
});

test('as drawn, no sign hides much of another on its building, and no board crowds the street', () => {
  // Norton 2026-12-21 (執執啲細節位): 戲院 over 百貨公司, 麻雀館 over 茶餐廳 over 戲院, five 百貨公司 in a view
  const count = {};
  let total = 0;
  // a street as built: most lots on one road (by a wall or past a back corner), corner lots on two, a few on four
  const on = (...sides) => ({ left: sides.includes('left'), right: sides.includes('right'), backLeft: sides.includes('backLeft'), backRight: sides.includes('backRight') });
  const sidesList = [on('right'), on('backLeft'), on('left'), on('backRight'), on('right', 'backRight'), on('left', 'backLeft'), on('left', 'right'), ALL_ROADS];
  Object.keys(signs.BUILDING_SIGN_SLOTS).forEach((name) => {
    const k = WALK_UP_K[name];
    const slot = signs.BUILDING_SIGN_SLOTS[name];
    sidesList.forEach((sides) => {
      for (let i = 0; i < 80; i++) {
        const placed = signs.layoutBuildingSigns(name, sides, signs.hashBuildingSignSeed(`${i}:${i * 7}|${name}`), k, k);
        const shapes = placed.map((p) => signs.getBuildingSignShape(slot, p, k, k));
        shapes.forEach((a, x) => shapes.forEach((b, y) => {
          if (x !== y) assert.ok(signs.getBuildingSignCover(a, b) <= signs.BUILDING_SIGN_MAX_COVER, `${name} ${placed[y].sign} hides ${placed[x].sign}`);
        }));
        placed.forEach((p) => { count[p.sign] = (count[p.sign] || 0) + 1; total += 1; });
      }
    });
  });
  // the cover test itself: a sign hides all of itself, and none of one far off
  const k = 0.29;
  const one = { sign: 'N12', use: 'left', mount: 'flat', u: 0.6, h: 180 };
  const shape = signs.getBuildingSignShape(signs.BUILDING_SIGN_SLOTS['commercialBuilding1-08-L'], one, k, k);
  assert.equal(signs.getBuildingSignCover(shape, shape), 1);
  const far = signs.getBuildingSignShape(signs.BUILDING_SIGN_SLOTS['commercialBuilding1-08-L'], { ...one, sign: 'N05', use: 'right', u: 0.9 }, k, k);
  assert.equal(signs.getBuildingSignCover(shape, far), 0);
  // 戲院 and 百貨公司 are one venue a street; no sign is more than a seventh of them all, every one shows
  const share = (id) => (count[id] || 0) / total;
  assert.ok(share('N12') < 0.06 && share('N16') < 0.06, `戲院 ${share('N12')} 百貨公司 ${share('N16')}`);
  assert.ok(share('N10') < 0.09 && share('N13') < 0.09, `電器音響 ${share('N10')} 茶餐廳 ${share('N13')}`);
  // (鐘錶, 夜總會 and 海鮮酒家, longer than a walk-up's wall, never hung before they were drawn to fit it)
  Object.keys(BUILDING_SIGN_ART).forEach((id) => assert.ok(share(id) < 1 / 7 && share(id) > 0.005, `${id} ${share(id)}`));
  ['N06', 'N08', 'N09'].forEach((id) => assert.ok(share(id) > 0.02, `${id} ${share(id)}`));
});

test('the roads around a lot are read off the map as it is turned', () => {
  const W = 20, H = 16;
  for (let rotation = 0; rotation < 4; rotation++) {
    for (const [row, col] of [[3, 4], [10, 2], [0, 19], [15, 0]]) {
      const viz = signs.getBuildingSignVizTile(row, col, rotation, W, H);
      assert.deepEqual(signs.getBuildingSignLogicalTile(viz.vizCol, viz.vizRow, rotation, W, H), { row, col });
    }
  }
  // isoToScreen's own turns (main.js)
  const main = source('main.js');
  assert.match(main, /mapRotation === 1\) \{\s*vizCol = MAP_HEIGHT - 1 - row;\s*vizRow = col;/);
  assert.match(main, /mapRotation === 3\) \{\s*vizCol = row;\s*vizRow = MAP_WIDTH - 1 - col;/);
  // unturned, a road down-left of the lot (row + 1) is by its left wall, down-right (col + 1) by its right
  const roadAt = (r0, c0) => (r, c) => r === r0 && c === c0;
  assert.deepEqual(signs.getBuildingSignStreetSides(5, 5, 0, roadAt(6, 5), W, H), { left: true, right: false, backLeft: false, backRight: false });
  assert.deepEqual(signs.getBuildingSignStreetSides(5, 5, 0, roadAt(5, 6), W, H), { left: false, right: true, backLeft: false, backRight: false });
  assert.deepEqual(signs.getBuildingSignStreetSides(5, 5, 0, roadAt(5, 4), W, H), { left: false, right: false, backLeft: true, backRight: false });
  // a quarter turn later the same road is by another wall
  const turned = signs.getBuildingSignStreetSides(5, 5, 1, roadAt(6, 5), W, H);
  assert.equal(Object.values(turned).filter(Boolean).length, 1);
  assert.equal(turned.left, false);
});

test('after the last show the shops go dark; hotels, karaoke and the nightclub burn till dawn', () => {
  signs.BUILDING_SIGN_ALL_NIGHT.forEach((id) => assert.equal(signs.getBuildingSignOffMinute(id, 7), null));
  for (let seed = 0; seed < 50; seed++) {
    const off = signs.getBuildingSignOffMinute('N05', seed);
    assert.ok(off >= 23 * 60 || off <= 90, `off at ${off}`);
  }
  assert.equal(signs.isBuildingSignOffAt(23 * 60 + 30, 22 * 60), false);
  assert.equal(signs.isBuildingSignOffAt(23 * 60 + 30, 23 * 60 + 45), true);
  assert.equal(signs.isBuildingSignOffAt(23 * 60 + 30, 3 * 60), true);
  assert.equal(signs.isBuildingSignOffAt(23 * 60 + 30, 18 * 60), false);
  assert.equal(signs.isBuildingSignOffAt(60, 23 * 60), false);
  assert.equal(signs.isBuildingSignOffAt(60, 2 * 60), true);
  assert.equal(signs.isBuildingSignOffAt(null, 2 * 60), false);
});

test('the signs are wired in: loaded, updated, culled, darkened, removed, staged at their canvas', () => {
  const html = source('index.html');
  const art = html.indexOf('<script src="building-sign-art.js">');
  const runtime = html.indexOf('<script src="building-signs.js">');
  assert.ok(art > 0 && runtime > art, 'the art table before the module');
  assert.match(source('main.js'), /updateBuildingSigns\(this, time\)/);
  assert.match(source('main.js'), /refreshBuildingSigns\(scene\)/);
  assert.match(source('viewport-culling.js'), /cullSpriteMapEntries\(scene\.buildingSignSprites/);
  assert.match(source('day-night-lighting.js'), /scene\.buildingSignSprites\?\.forEach/);
  assert.match(source('building-placement.js'), /removeBuildingSigns\(scene, building\)/);
  assert.match(source('street-furniture.js'), /markBuildingSignsDirty\(scene\)/);
  assert.match(source('scripts/prepare-release-assets.js'), /FIXED_GROUND_TILE_PREFIXES = \[[^\]]*'neonSigns\/'/);
  // one sheet a state, under the buildings' own world mask (no batch broken between them)
  const runtimeSource = source('building-signs.js');
  assert.match(runtimeSource, /sprite\.setMask\(scene\.worldMask\)/);
  assert.match(runtimeSource, /scene\.load\.image\(BUILDING_SIGN_TEXTURE_KEY, resolve\(BUILDING_SIGN_SHEETS\.file\)\)/);
});
