const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

// The main camera draws only what its view shows (viewport-culling.js refreshMainCameraDrawFilter):
// Phaser 3.60 transforms and batches every visible object each frame, on screen or not, and the
// garbage it made at 8x helped close the game on a phone (Norton 2026-11-29). An object stays
// visible and listed; only the main camera's filter bit is set.
function load() {
  const context = vm.createContext({
    TILE_WIDTH: 100, TILE_HEIGHT: 50, TILE_IMAGE_HEIGHT: 65, MAX_TERRAIN_HEIGHT: 0, HEIGHT_STEP_PIXELS: 0,
    MAP_WIDTH: 16, MAP_HEIGHT: 16, Math, Number, Set, Map, Array, Object, performance,
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'viewport-culling.js'), 'utf8'), context, { filename: 'viewport-culling.js' });
  return context;
}

const camera = { id: 1, width: 400, height: 400, zoom: 1, originX: 0, originY: 0, scrollX: 0, scrollY: 0 };
function sprite(x, y, extra = {}) {
  return {
    type: 'Image', x, y, displayWidth: 100, displayHeight: 200, originX: 0.5, originY: 1, rotation: 0,
    texture: { key: 'building' }, visible: true, cameraFilter: 0, setVisible(v) { this.visible = v; }, ...extra,
  };
}
const drawn = (s) => (s.cameraFilter & camera.id) === 0;

test('a picture that reaches into the view is drawn; one wholly outside it is not, though it stays visible', () => {
  const c = load();
  // view 0..400; the margin a tile (110 x 71.5)
  const tallBelow = sprite(200, 560);          // anchored below the view, its top (360) inside it
  const farBelow = sprite(200, 900);           // its top at 700: outside view and margin
  const right = sprite(570, 200);              // its left edge at 520: past 400 + 110
  const nearRight = sprite(500, 200);          // left edge 450: inside the margin
  const scene = { cameras: { main: camera }, buildingSprites: new Map([['a', tallBelow], ['b', farBelow], ['c', right], ['d', nearRight]]) };
  c.scene = scene;
  vm.runInContext('refreshMainCameraDrawFilter(scene)', c);
  assert.equal(drawn(tallBelow), true);
  assert.equal(drawn(farBelow), false);
  assert.equal(farBelow.visible, true, 'still visible: the tracker cameras may draw it');
  assert.equal(drawn(right), false);
  assert.equal(drawn(nearRight), true);
  // the camera moves onto it: drawn again
  camera.scrollY = 600;
  vm.runInContext('refreshMainCameraDrawFilter(scene)', c);
  assert.equal(drawn(farBelow), true);
  camera.scrollY = 0;
});

test('a flipped picture is mirrored about its origin; a turned one keeps within its diagonal', () => {
  const c = load();
  // origin at the left edge: unflipped it spans x 520..620 (past 400 + 110), flipped 420..520
  const plain = sprite(520, 200, { originX: 0, displayHeight: 50, originY: 0.5 });
  const flipped = sprite(520, 200, { originX: 0, displayHeight: 50, originY: 0.5, flipX: true });
  // a cable turned, 30 x 4: no further than 30.3 from its origin - at 545 outside, at 530 inside
  const cable = sprite(545, 200, { displayWidth: 30, displayHeight: 4, originX: 0, originY: 0.5, rotation: 0.3 });
  const cableNear = sprite(530, 200, { displayWidth: 30, displayHeight: 4, originX: 0, originY: 0.5, rotation: 0.3 });
  const scene = { cameras: { main: camera }, bridgeSprites: new Map([['p', plain], ['f', flipped], ['c', { body: cable, top: cableNear, extra: [] }]]) };
  c.scene = scene;
  vm.runInContext('refreshMainCameraDrawFilter(scene)', c);
  assert.equal(drawn(plain), false);
  assert.equal(drawn(flipped), true);
  assert.equal(drawn(cable), false);
  assert.equal(drawn(cableNear), true);
});

test('without a plain picture box the anchor test stands; a hidden object is let draw', () => {
  const c = load();
  const container = sprite(700, 200, { type: 'Container', displayWidth: undefined });
  const missing = sprite(700, 200, { texture: { key: '__MISSING' } });
  const hidden = sprite(2000, 2000, { visible: false, cameraFilter: 1 });
  const scene = { cameras: { main: camera }, buildingSprites: new Map([['a', container], ['b', missing], ['h', hidden]]) };
  c.scene = scene;
  vm.runInContext('refreshMainCameraDrawFilter(scene)', c);
  // the padded anchor bounds reach 600 past the view: 700 is inside them
  assert.equal(drawn(container), true);
  assert.equal(drawn(missing), true);
  assert.equal(drawn(hidden), true, 'shown later, it is drawn until a pass finds it off screen');
});

test('the railways\' sprites are kept from the main camera off screen, their visibility left to their own code', () => {
  const c = load();
  const track = sprite(1500, 200, { displayHeight: 50, originY: 0.5 });
  const hiddenByView = sprite(1500, 200, { displayHeight: 50, originY: 0.5, visible: false });
  const scene = { cameras: { main: camera }, lightRailTrackSprites: new Map([['t', track], ['u', hiddenByView]]), metroPlatformSprites: new Map() };
  c.scene = scene;
  vm.runInContext('refreshMainCameraDrawFilter(scene)', c);
  assert.equal(drawn(track), false);
  assert.equal(track.visible, true);
  assert.equal(hiddenByView.visible, false, 'not shown by the filter');
});

// The view stays over the map (Norton 2026-12-05): the camera's centre on the map's diamond as
// drawn, at every turn; inside it, nothing moves.
test('the camera\'s centre is kept on the map\'s diamond, whichever way the map is turned', () => {
  const c = load();
  c.ORIGIN_X = 1000;
  c.MAP_WIDTH = 40;
  c.MAP_HEIGHT = 20;
  const scene = { offsetX: 0, offsetY: 0 };
  const view = { width: 800, height: 600, zoom: 0.5, originX: 0.5, originY: 0.5 };
  const centre = (cam) => [cam.scrollX + cam.width / 2, cam.scrollY + cam.height / 2];
  const at = (u, v) => [1000 + (u - v) * 50, -65 + (u + v) * 25];
  const lookAt = ([x, y]) => ({ ...view, scrollX: x - 400, scrollY: y - 300 });
  c.mapRotation = 0;
  const inside = lookAt(at(20, 10));
  assert.equal(c.clampCameraToMapDiamond(scene, inside), false, 'inside the diamond: left alone');
  assert.deepEqual(centre(inside), at(20, 10));
  const beyond = lookAt(at(20, -30)); // far past the far right edge
  assert.equal(c.clampCameraToMapDiamond(scene, beyond), true);
  assert.deepEqual(centre(beyond).map(Math.round), at(20, 0), 'back onto that edge, along it where it was');
  const corner = lookAt(at(-50, -50)); // far above the top corner
  c.clampCameraToMapDiamond(scene, corner);
  assert.deepEqual(centre(corner).map(Math.round), at(0, 0));
  c.mapRotation = 1; // turned: 20 tiles along, 40 down
  const turned = lookAt(at(30, 10));
  c.clampCameraToMapDiamond(scene, turned);
  assert.deepEqual(centre(turned).map(Math.round), at(20, 10), 'the turned map is 20 tiles across');
});
