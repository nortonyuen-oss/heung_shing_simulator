const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(global, { TILE_WIDTH: 100, TILE_HEIGHT: 50, TILE_IMAGE_HEIGHT: 60, MAX_TERRAIN_HEIGHT: 4, HEIGHT_STEP_PIXELS: 12 });
const ground = require('../ground-chunks.js');
const { GROUND_CHUNK } = ground;

const sceneAt = (zoom, on = false) => ({ sys: { game: { renderer: { gl: {} } } }, cameras: { main: { zoom } }, groundChunks: on ? { on: true } : undefined, offsetX: 0, offsetY: 0 });
const tile = (key, x, y, more = {}) => ({ scene: {}, x, y, depth: y, displayWidth: 100, displayHeight: 60, frame: key, texture: { key }, __terrainTextureKey: key, tintTopLeft: 0xffffff, tintFill: false, ...more });

test('the ground is large pictures only from far off, and does not go to and fro at the edge', () => {
  assert.equal(ground.isGroundFarView(sceneAt(0.5)), false, 'not at the view a city opens at');
  assert.equal(ground.isGroundFarView(sceneAt(0.2)), true);
  const between = (GROUND_CHUNK.enterZoom + GROUND_CHUNK.leaveZoom) / 2;
  assert.equal(ground.isGroundFarView(sceneAt(between)), false);
  assert.equal(ground.isGroundFarView(sceneAt(between, true)), true);
  assert.equal(ground.isGroundFarView({ ...sceneAt(0.2), sys: { game: { renderer: {} } } }), false, 'a canvas renderer keeps its tiles');
  assert.ok(Number.isInteger(Math.log2(GROUND_CHUNK.size)));
});

test('a square is painted again when a tile of it changes, not for the sea\'s shimmer', () => {
  const grass = tile('ground_full', 0, 100), sea = tile('water_full', 50, 125);
  const chunk = { size: GROUND_CHUNK.size, tiles: [grass, sea] };
  chunk.looks = chunk.tiles.map((one) => [ground.groundTileLook(one), one.tintTopLeft, one.x, one.y]);
  assert.equal(ground.isGroundChunkStale(chunk), false);
  sea.texture = { key: 'water_full_flow_light:0_3' }; sea.frame = 'other'; sea.tintFill = false;
  const still = ground.isGroundChunkStale({ ...chunk, looks: [chunk.looks[0], [ground.groundTileLook(sea), 0xffffff, 50, 125]] });
  assert.equal(still, false);
  grass.frame = 'road_ns';
  assert.equal(ground.isGroundChunkStale(chunk), true, 'a road laid');
  grass.frame = 'ground_full'; grass.tintTopLeft = 0xaaaaaa;
  assert.equal(ground.isGroundChunkStale(chunk), true, 'a hill shaded');
});

test('the sea is cut out of the land behind it, and the land before it drawn over again', () => {
  const behind = tile('ground_full', 0, 100), sea = tile('water_full', 50, 125), front = tile('ground_full', 100, 150), far = tile('ground_full', 900, 150), open = tile('water_full', 2000, 125);
  const { cut, over } = ground.findGroundCoast([behind, sea, open, front, far]);
  assert.deepEqual(cut, [sea]);
  assert.deepEqual(over, [front]);
});

test('a tile refreshed marks the squares its picture can reach, only once there are any', () => {
  const scene = sceneAt(0.2);
  ground.markGroundChunkTile(scene, tile('ground_full', 1600, 1700));
  scene.groundChunks = { map: new Map([['0:0', {}]]), dirty: new Set() };
  ground.markGroundChunkTile(scene, tile('ground_full', 1600, 1700));
  assert.deepEqual([...scene.groundChunks.dirty].sort(), ['0:0', '0:1', '1:0', '1:1'].filter((id) => scene.groundChunks.dirty.has(id)).sort());
  assert.ok(scene.groundChunks.dirty.has('0:1') && scene.groundChunks.dirty.has('1:1'));
});

test('a turned or newly loaded map lets go of every far picture at once, and turns about the middle of the screen', () => {
  const main = require('node:fs').readFileSync(require('node:path').join(__dirname, '../main.js'), 'utf8');
  const body = (name) => main.slice(main.indexOf(`function ${name}(`)).split(/\n}\n/)[0];
  const refresh = body('refreshAllTiles');
  assert.match(refresh, /dropGroundChunks\(scene\)/);
  assert.match(refresh, /terrainViewportCacheKey = null/, 'and the next frame draws them, a still camera too');
  assert.ok(refresh.indexOf('dropGroundChunks(scene)') > refresh.indexOf('sprite.setPosition('));
  const turn = body('rotateMap');
  assert.match(turn, /refreshAllTiles\(scene\)/);
  assert.match(turn, /camera\.centerOn\(/);
  assert.doesNotMatch(body('getCameraCenterWorld'), /camera\.zoom/);
});
