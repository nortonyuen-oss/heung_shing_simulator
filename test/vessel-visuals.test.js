const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const vesselRouteMetadata = require('../vessel-route-metadata.js');
const vessels = require('../vessel-visuals.js');

function assertClose(actual, expected, message = '') {
  assert.ok(Math.abs(actual - expected) < 0.000001, `${message} expected ${expected}, got ${actual}`);
}

function source(fileName) {
  return fs.readFileSync(path.join(ROOT, fileName), 'utf8');
}

test('vessel sound registry ships a playable horn effect', () => {
  const main = require('./main-source').mainSource;
  assert.match(main, /key: 'vessel_horn'.*file: 'Sounds\/vesselFlute\.m4a'/);
  const filePath = path.join(ROOT, 'Sounds/vesselFlute.m4a');
  assert.ok(fs.existsSync(filePath));
  assert.ok(fs.statSync(filePath).size > 0);
  assert.equal(vessels.VESSEL_AUDIO_CONFIG.horn.key, 'vessel_horn');
});

test('vessel horn sound uses proximity mixing and follows simulation pause', () => {
  const originalAmbient = global.getStoredAmbientVolume;
  const originalPaused = global.simPaused;
  const calls = [];
  const sound = {
    once: () => {},
    play: () => calls.push('play'),
    setVolume: (value) => calls.push(['volume', value]),
    pause: () => calls.push('pause'),
    resume: () => calls.push('resume'),
    off: () => calls.push('off'),
    stop: () => calls.push('stop'),
    destroy: () => calls.push('destroy'),
  };
  const scene = {
    cameras: {
      main: {
        zoom: 1, width: 1000, height: 800, scrollX: 0, scrollY: 0, originX: 0.5, originY: 0.5,
      },
    },
    cache: { audio: { has: () => true } },
    sound: { locked: false, add: () => sound },
  };
  const event = { lastWorld: { x: 500, y: 400 }, sound: null };
  try {
    global.getStoredAmbientVolume = () => 0.5;
    global.simPaused = false;
    assert.equal(vessels.startVesselEventSound(scene, event, vessels.VESSEL_AUDIO_CONFIG.horn), true);
    assert.equal(calls[0], 'play');
    assert.equal(event.sound, sound);
    assert.equal(vessels.getVesselEventAudioVolume(scene, event.lastWorld, 0.44), 0.22);
    global.simPaused = true;
    vessels.updateVesselEventSound(scene, event);
    assert.ok(calls.includes('pause'));
    global.simPaused = false;
    vessels.updateVesselEventSound(scene, event);
    assert.ok(calls.includes('resume'));
    vessels.stopVesselEventSound(event);
    assert.equal(event.sound, null);
    assert.ok(calls.includes('stop'));
    assert.ok(calls.includes('destroy'));
  } finally {
    if (originalAmbient === undefined) delete global.getStoredAmbientVolume;
    else global.getStoredAmbientVolume = originalAmbient;
    if (originalPaused === undefined) delete global.simPaused;
    else global.simPaused = originalPaused;
  }
});

test('the vessel horn plays exactly when a ship enters cargo exchange', () => {
  const moduleSource = source('vessel-visuals.js');
  assert.match(
    moduleSource,
    /event\.phase = 'cargo_exchange'[\s\S]*?startVesselEventSound\(scene, event, VESSEL_AUDIO_CONFIG\.horn\)/,
  );
});

test('vessel registry has empty, half and full variants in every direction', async () => {
  assert.deepEqual(Object.keys(vessels.VESSEL_ASSET_REGISTRY), ['empty', 'half', 'full']);
  for (const cargoState of vessels.VESSEL_CARGO_STATES) {
    const directions = vessels.VESSEL_ASSET_REGISTRY[cargoState];
    assert.deepEqual(Object.keys(directions), [...vessels.VESSEL_DIRECTIONS]);
    for (const direction of vessels.VESSEL_DIRECTIONS) {
      // by day and with her lights on
      for (const file of [directions[direction].path, directions[direction].nightPath]) {
        const filePath = path.join(ROOT, file);
        assert.ok(fs.existsSync(filePath), file);
        const metadata = await sharp(filePath).metadata();
        assert.deepEqual([metadata.width, metadata.height], [1024, 1024], file);
        assert.equal(metadata.hasAlpha, true);
      }
    }
  }
});

test('vessel directions follow screen movement in all four quadrants', () => {
  assert.equal(vessels.getVesselTextureDirection(1, -1), 'ne');
  assert.equal(vessels.getVesselTextureDirection(-1, -1), 'nw');
  assert.equal(vessels.getVesselTextureDirection(1, 1), 'se');
  assert.equal(vessels.getVesselTextureDirection(-1, 1), 'sw');
  assert.equal(vessels.getVesselTextureDirection(0, 0, 'sw'), 'sw');
});

test('only signal 8 or above suspends new vessel activity', () => {
  ['none', 'signal1', 'signal3'].forEach((typhoonStage) => {
    assert.equal(vessels.isVesselSevereWeather({ typhoonStage }), false);
  });
  ['signal8', 'signal9', 'signal10'].forEach((typhoonStage) => {
    assert.equal(vessels.isVesselSevereWeather({ typhoonStage }), true);
  });
});

test('cargo scenarios divide the random range into three equal outcomes', () => {
  assert.equal(vessels.getCargoScenarioDefinition(0).id, 'exchange');
  assert.equal(vessels.getCargoScenarioDefinition(0.32).id, 'exchange');
  assert.equal(vessels.getCargoScenarioDefinition(0.34).id, 'offload');
  assert.equal(vessels.getCargoScenarioDefinition(0.66).id, 'offload');
  assert.equal(vessels.getCargoScenarioDefinition(0.67).id, 'export');
  assert.deepEqual(
    vessels.CARGO_SCENARIO_DEFS.map((scenario) => [...scenario.states]),
    [['full', 'half', 'full'], ['full', 'half', 'empty'], ['empty', 'half', 'full']],
  );
});

test('harbor berth follows all four water-facing sides and beach buffers', () => {
  const water = 1;
  const land = 0;
  const map = Array.from({ length: 12 }, () => Array(12).fill(land));
  for (let col = 4; col < 8; col++) { map[3][col] = water; map[8][col] = water; }
  for (let row = 4; row < 8; row++) { map[row][3] = water; map[row][8] = water; }
  assert.equal(vessels.getHarborBerthCandidates(map, 4, 4, 'n', water)[0].center.row, 3);
  assert.equal(vessels.getHarborBerthCandidates(map, 4, 4, 's', water)[0].center.row, 8);
  assert.equal(vessels.getHarborBerthCandidates(map, 4, 4, 'w', water)[0].center.col, 3);
  assert.equal(vessels.getHarborBerthCandidates(map, 4, 4, 'e', water)[0].center.col, 8);

  map[3].fill(2, 4, 8);
  map[2].fill(water, 4, 8);
  const buffered = vessels.getHarborBerthCandidates(map, 4, 4, 'n', water);
  assert.equal(buffered[0].offset, 2);
  assert.equal(buffered[0].center.row, 2);
});

test('vessel dock point uses the recorded visual anchor for every quay direction', () => {
  const originalGlobals = Object.fromEntries(['mapRotation', 'rotateDirection'].map((key) => [key, global[key]]));
  global.mapRotation = 0;
  global.rotateDirection = (direction, steps) => {
    const order = ['n', 'e', 's', 'w'];
    const index = order.indexOf(direction);
    return order[(index + ((steps % 4) + 4)) % 4];
  };
  try {
    const portEntry = { row: 4, col: 4, record: { footprintCols: 4, footprintRows: 4 } };
    const north = vessels.getVesselDockPoint(portEntry, 'n', { offset: 1, center: { row: 3, col: 5 } });
    assertClose(north.row, 2.17, 'north/ur row');
    assertClose(north.col, 5.5, 'north/ur col');

    const west = vessels.getVesselDockPoint(portEntry, 'w', { offset: 1, center: { row: 5, col: 3 } });
    assertClose(west.row, 5.5, 'west/ul row');
    assertClose(west.col, 2.17, 'west/ul col');

    const south = vessels.getVesselDockPoint(portEntry, 's', { offset: 1, center: { row: 8, col: 5 } });
    assertClose(south.row, 8.83, 'south/ll row');
    assertClose(south.col, 5.5, 'south/ll col');

    const east = vessels.getVesselDockPoint(portEntry, 'e', { offset: 1, center: { row: 5, col: 8 } });
    assertClose(east.row, 5.5, 'east/lr row');
    assertClose(east.col, 8.83, 'east/lr col');

    const bufferedNorth = vessels.getVesselDockPoint(portEntry, 'n', { offset: 2, center: { row: 2, col: 5 } });
    assertClose(bufferedNorth.row, 1.17, 'buffered north row');
    assertClose(bufferedNorth.col, 5.5, 'buffered north col');
  } finally {
    Object.entries(originalGlobals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

test('route metadata preserves all four recorded quay-relative anchors exactly', () => {
  assert.equal(vesselRouteMetadata.calibrationId, 'vessel-berth-2026-12-29-v13');
  assert.deepEqual(vesselRouteMetadata.berthAnchorsByVisualVariant, {
    ll: { alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 },
    lr: { alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 },
    ul: { alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 },
    ur: { alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 },
  });
  assert.deepEqual(vesselRouteMetadata.depthRulesByVisualVariant, {
    ll: { nearBerthMode: 'front-of-port', portDepthOffset: 1 },
    lr: { nearBerthMode: 'front-of-port', portDepthOffset: 1 },
  });
});

test('LL and LR vessels render in front of their port along the whole quay, and never where they pass behind it', () => {
  const originalGetWorldDepth = global.getWorldDepth;
  try {
    global.getWorldDepth = (_layer, localDepth) => 200000 + localDepth;
    const event = {
      portSprite: { depth: 200500 },
      route: { side: 's', berth: { row: 10, col: 20 }, berthAnchor: { nearBerthDepthMode: 'front-of-port', portDepthOffset: 1 } },
    };
    const depthAt = (row, col) => vessels.getVesselRenderDepth(event, { depthY: 400 }, { row, col });
    assert.equal(depthAt(10, 20), 200501, 'alongside');
    assert.equal(depthAt(10, 8), 200501, 'her stern still off the end of the quay');
    assert.equal(depthAt(15, 17), 200501, 'abeam of it, further out');
    assert.equal(depthAt(10, 6), 200400, 'clear of it: the ordinary order');
    assert.equal(depthAt(7, 15), 200400, 'round the end of the quay, behind the port');
  } finally {
    if (originalGetWorldDepth === undefined) delete global.getWorldDepth;
    else global.getWorldDepth = originalGetWorldDepth;
  }
});

test('her whole length lies in front of the land behind her, and behind the land before her', () => {
  const keys = ['getWorldDepth', 'isoToScreen', 'mapData', 'WATER'];
  const originals = Object.fromEntries(keys.map((key) => [key, global[key]]));
  try {
    global.getWorldDepth = (_layer, localDepth) => localDepth;
    global.isoToScreen = (col, row) => ({ x: (col - row) * 50, y: (col + row) * 25 });
    global.WATER = 1;
    global.mapData = Array.from({ length: 60 }, (_, row) => Array(60).fill(row < 20 || row > 50 ? 0 : 1));
    const depthAt = (row) => vessels.getVesselRenderDepth({ heading: 'e', route: {} }, { depthY: (30 + row) * 25 }, { row, col: 30 }) - (30 + row) * 25;
    const half = (vessels.VESSEL_VISUAL_CONFIG.vesselLengthTiles / 2) * 25;
    assertClose(depthAt(22), half, 'as near as her foremost end');
    assertClose(depthAt(49), -half, 'as far as her farthest end');
    assert.equal(depthAt(35), 0, 'in the open: her middle');
  } finally {
    keys.forEach((key) => { if (originals[key] === undefined) delete global[key]; else global[key] = originals[key]; });
  }
});

// A map as the routes see it: 1 px a tile's hundredth, the view a box of tiles [row0, col0, row1, col1].
function withHarbour(map, run) {
  const globals = {
    mapData: map, WATER: 1, mapRotation: 0, TILE_WIDTH: 100, TILE_HEIGHT: 0, BUILDING_SURFACE_Y_OFFSET: 0,
    rotateDirection: (direction) => direction,
    isoToScreen: (col, row) => ({ x: col * 100, y: row * 100 }),
  };
  const originals = Object.fromEntries(Object.keys(globals).map((key) => [key, global[key]]));
  Object.assign(global, globals);
  try {
    return run((port, view) => vessels.findVesselShipRoute({ offsetX: 0, offsetY: 0 }, port,
      { x: view[1] * 100, y: view[0] * 100, width: (view[3] - view[1]) * 100, height: (view[2] - view[0]) * 100 }));
  } finally {
    Object.entries(originals).forEach(([key, value]) => { if (value === undefined) delete global[key]; else global[key] = value; });
  }
}
const seaMap = (rows, cols, isLand) => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_u, c) => (isLand(r, c) ? 0 : 1)));
const northPort = (row, col) => ({ id: `${row}:${col}`, row, col, record: { type: 'container_port', footprintRows: 6, footprintCols: 6, harborWaterSide: 'n' } });

test('she comes in along the shore, goes sideways on to the quay and off it, and away ahead', () => {
  withHarbour(seaMap(80, 80, (r) => r >= 50), (find) => {
    const route = find(northPort(50, 40), [35, 25, 65, 60]);
    assert.ok(['e', 'w'].includes(route.heading));
    const [first, last] = [route.inboundTrack.segments[0], route.inboundTrack.segments.at(-1)];
    assert.equal(last.sideways, true);
    assert.equal(last.heading, route.heading);
    assert.equal(first.sideways, false);
    assert.deepEqual([route.berth.row, route.berth.col], [50 - 1.83, 42.5], 'alongside, amidships at the quay');
    const beforeLast = route.inboundTrack.segments.at(-2);
    assert.equal(beforeLast.heading, route.heading, 'abeam of the berth already lying as she will there');
    assert.ok(beforeLast.length >= 8, 'and no turn within half her length of it');
    const [off, ahead] = route.outboundTrack.segments;
    assert.deepEqual([off.sideways, off.heading, ahead.sideways, ahead.heading], [true, route.heading, false, route.heading]);
    for (const track of [route.inboundTrack, route.outboundTrack]) {
      const end = track === route.inboundTrack ? track.points[0] : track.points.at(-1);
      assert.ok(end.offMap || end.col <= 20 || end.col >= 65 || end.row <= 32, 'from and to well outside the view');
    }
  });
});

test('at the map\'s edge she comes in from off the map, even when all of it is in view', () => {
  withHarbour(seaMap(60, 60, (r) => r >= 40), (find) => {
    const route = find(northPort(40, 25), [-50, -50, 120, 120]);
    assert.equal(route.points[0].offMap, true);
    const { row, col } = route.points[0];
    assert.ok(row <= -10 || col <= -10 || col >= 69);
    // and such a way is good for the next ship too, whatever is in view
    assert.equal(vessels.isVesselRouteStillOutsideView({ offsetX: 0, offsetY: 0 }, route, { x: -1e6, y: -1e6, width: 2e6, height: 2e6 }), true);
  });
});

test('she lies along the quay where the least land is under her, and never leaves it', () => {
  // a headland close by the quay's west end
  withHarbour(seaMap(80, 80, (r, c) => r >= 50 || (r >= 44 && c < 38)), (find) => {
    const route = find(northPort(50, 40), [35, 25, 65, 60]);
    assert.ok(route.berth.col > 42.5, `moved off it: ${route.berth.col}`);
    assert.ok(route.berth.col <= 47.5);
    assert.equal(route.landUnderHull, 0);
  });
  withHarbour(seaMap(80, 80, (r, c) => r >= 50 || (r >= 44 && (c < 36 || c > 50))), (find) => {
    assert.ok(find(northPort(50, 40), [35, 25, 65, 60])?.landUnderHull > 0, 'a basin too short for her: still she calls');
  });
});

test('ul (side "n") berth anchor deliberately keeps ordinary world sorting, not front-of-port', () => {
  // 2026-08-02: briefly gave ul the same front-of-port override as ll/lr
  // after its recalibration moved it closer to the quay, on the theory it
  // had hit the same "vessel tucked under the harbor artwork" problem.
  // Reverted - screenshots showed it made things look WORSE: the port
  // sprite is one flat image (pier + cranes + yard painted together, no
  // per-element depth within it), so forcing the ship permanently in front
  // of the whole thing made it draw over crane legs that are supposed to
  // occlude it from ul's specific camera angle. Not every "moved closer to
  // the quay" berth needs this fix - verify it stays off for ul.
  const originalGlobals = Object.fromEntries(['mapRotation', 'rotateDirection'].map((key) => [key, global[key]]));
  // Matches the real report: logicalSide "n" at mapRotation 3 visually reads as "ul".
  global.mapRotation = 3;
  global.rotateDirection = (direction, steps) => {
    const order = ['n', 'e', 's', 'w'];
    const index = order.indexOf(direction);
    return order[(index + ((steps % 4) + 4)) % 4];
  };
  try {
    const portEntry = { row: 4, col: 4, record: { footprintCols: 4, footprintRows: 4 } };
    const anchor = vessels.getVesselBerthAnchor(portEntry, 'n', { offset: 1 });
    assert.equal(anchor.visualVariant, 'ul');
    assert.equal(anchor.nearBerthDepthMode, 'world');
  } finally {
    Object.entries(originalGlobals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

test('a port shut off but for a way round the end of its quay is still called at', () => {
  const open = (r, c) => (r <= 45 && r >= 38 && c >= 10 && c <= 60) || (c >= 52 && c <= 60 && r >= 38) || (r >= 70 && c >= 52);
  withHarbour(seaMap(80, 80, (r, c) => !open(r, c)), (find) => {
    const route = find(northPort(46, 30), [35, 25, 60, 50]);
    assert.ok(route);
    assert.ok(route.points.some((point) => vessels.getVesselQuayNormalDistance({ row: 46, col: 30, record: { footprintRows: 6, footprintCols: 6 } }, 'n', point) < 0));
  });
});

// The occlusion-clearance fix: the harbor_ul/harbor_ur artwork draws its
// crane/warehouse structure much closer to the water edge than harbor_ll/
// harbor_lr do, so a docked ship can end up visually hidden behind that
// structure even though it's fully clear of the land tiles underneath. This
// only depends on which artwork variant is on screen for the port's *fixed*
// logical side at the *current* view rotation - every side passes through
// every variant across the 4 rotations, so this cannot be baked into the
// fixed per-side table above without breaking rotation-invariance.
test('harbor visual variant follows the fixed side through every map rotation, not a static lookup', () => {
  const originalGlobals = Object.fromEntries(['mapRotation', 'rotateDirection'].map((key) => [key, global[key]]));
  global.rotateDirection = (direction, steps) => {
    const order = ['n', 'e', 's', 'w'];
    const index = order.indexOf(direction);
    return order[(index + ((steps % 4) + 4)) % 4];
  };
  try {
    // side 'e' sweeps lr -> ll -> ul -> ur as the view rotates 0..3, so it
    // passes through the occlusion-prone ul/ur pair exactly like every other
    // side does - the bug the user found wasn't specific to one logical side.
    const expectedForE = ['lr', 'll', 'ul', 'ur'];
    expectedForE.forEach((expected, rotation) => {
      global.mapRotation = rotation;
      assert.equal(vessels.getVesselHarborVisualVariant('e'), expected, `rotation ${rotation}`);
    });
  } finally {
    Object.entries(originalGlobals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

// A docked ship must lie broadside against the pier (parallel), never
// pointed bow-first into it (perpendicular). A first version of this fix
// used a static side->direction lookup table, which was correct at the
// default view rotation but silently wrong under any other rotation, since
// isoToScreen() remaps which screen diagonal a given logical axis lands on
// once the map is rotated. getVesselDockDirection must derive the direction
// from real screen-space points (going through isoToScreen) so it rotates
// along with everything else instead of staying pinned to a fixed diagonal.
test('her picture follows her heading on the map through every rotation of the view', () => {
  const original = global.isoToScreen;
  const scene = { offsetX: 0, offsetY: 0 };
  const seen = (heading) => vessels.getVesselHeadingDirection(scene, heading, { row: 10, col: 20 });
  try {
    global.isoToScreen = (col, row) => ({ x: (col - row) * 50, y: (col + row) * 25 });
    assert.deepEqual(['n', 'e', 's', 'w'].map(seen), ['ne', 'se', 'sw', 'nw']);
    // a quarter turn (main.js: vizCol = MAP_HEIGHT - 1 - row, vizRow = col)
    global.isoToScreen = (col, row) => ({ x: ((255 - row) - col) * 50, y: ((255 - row) + col) * 25 });
    assert.deepEqual(['n', 'e', 's', 'w'].map(seen), ['se', 'sw', 'nw', 'ne']);
  } finally {
    if (original === undefined) delete global.isoToScreen; else global.isoToScreen = original;
  }
});

test('berth calibration measures centerline and outward normal for all four quay sides', () => {
  const originalBuildingData = global.buildingData;
  global.buildingData = {
    '10:20': { type: 'container_port', footprintRows: 4, footprintCols: 4 },
  };
  try {
    const expected = {
      n: { logical: { row: 8.75, col: 21.75 }, along: 0.25, normal: 1.25 },
      s: { logical: { row: 14.25, col: 21.25 }, along: 0.25, normal: 1.25 },
      w: { logical: { row: 11.75, col: 18.5 }, along: -0.25, normal: 1.5 },
      e: { logical: { row: 11.25, col: 24.5 }, along: -0.25, normal: 1.5 },
    };
    Object.entries(expected).forEach(([side, sample]) => {
      const event = {
        portId: '10:20',
        route: { side, berth: sample.logical },
      };
      const measurement = vessels.getVesselBerthCalibrationMeasurement(event, sample.logical);
      assert.equal(measurement.quayCenterRow, 11.5, side);
      assert.equal(measurement.quayCenterCol, 21.5, side);
      assert.equal(measurement.alongFromQuayCenterTiles, sample.along, side);
      assert.equal(measurement.normalFromQuayTiles, sample.normal, side);
      assert.equal(measurement.alongDeltaTiles, 0, side);
      assert.equal(measurement.normalDeltaTiles, 0, side);
    });
  } finally {
    if (originalBuildingData === undefined) delete global.buildingData;
    else global.buildingData = originalBuildingData;
  }
});

test('vessel calibration adapter exposes the docked sprite center only while paused', () => {
  const keys = [
    'syncVisualRouteCalibrationTarget', 'simPaused', 'mapRotation', 'rotateDirection',
    'isoToScreen', 'TILE_HEIGHT', 'BUILDING_SURFACE_Y_OFFSET', 'getWorldDepth',
  ];
  const originals = Object.fromEntries(keys.map((key) => [key, global[key]]));
  let descriptor;
  try {
    global.syncVisualRouteCalibrationTarget = (_scene, target) => {
      descriptor = target;
      return target.eligible && target.paused;
    };
    global.simPaused = true;
    global.mapRotation = 0;
    global.rotateDirection = (side) => side;
    global.TILE_HEIGHT = 50;
    global.BUILDING_SURFACE_Y_OFFSET = 50;
    global.isoToScreen = (col, row) => ({ x: col * 50, y: row * 25 });
    global.getWorldDepth = (_kind, y) => y + 1000;
    const sprite = {
      depth: 0,
      setDepth(value) { this.depth = value; return this; },
    };
    const event = {
      id: 'vessel_9',
      portId: '10:20',
      phase: 'cargo_exchange',
      sprite,
      portSprite: { x: 500, y: 250 },
      route: { side: 'n', berth: { row: 8.5, col: 21.5 } },
    };
    const scene = { offsetX: 7, offsetY: 11 };

    assert.equal(vessels.syncVesselBerthCalibration(scene, event), true);
    assert.equal(descriptor.kind, 'vessel-berth');
    assert.equal(descriptor.slot, 'ur');
    assert.deepEqual(descriptor.slots, ['ll', 'lr', 'ul', 'ur']);
    assert.equal(descriptor.sprite, sprite);
    assert.equal(descriptor.eligible, true);
    assert.equal(descriptor.paused, true);
    assert.deepEqual(descriptor.baselineWorld, { x: 1082, y: 148.5 });

    descriptor.onMove(1100, 160, { row: 9, col: 22 });
    assert.equal(sprite.depth, 1250);
    assert.deepEqual(event.lastWorld, { x: 1100, y: 160, depthY: 250 });
    assert.deepEqual(event.lastLogical, { row: 9, col: 22 });

    global.simPaused = false;
    assert.equal(vessels.syncVesselBerthCalibration(scene, event), false);
    assert.equal(descriptor.paused, false);
  } finally {
    Object.entries(originals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

test('paused berth calibration owns the sprite position so the route cannot snap a drag back', () => {
  const keys = [
    'buildingData', 'syncVisualRouteCalibrationTarget', 'simPaused', 'mapRotation',
    'rotateDirection', 'isoToScreen', 'TILE_HEIGHT', 'BUILDING_SURFACE_Y_OFFSET',
  ];
  const originals = Object.fromEntries(keys.map((key) => [key, global[key]]));
  let positionWrites = 0;
  try {
    global.buildingData = { '4:5': { type: 'container_port', footprintRows: 4, footprintCols: 4 } };
    global.syncVisualRouteCalibrationTarget = () => true;
    global.simPaused = true;
    global.mapRotation = 0;
    global.rotateDirection = (side) => side;
    global.TILE_HEIGHT = 50;
    global.BUILDING_SURFACE_Y_OFFSET = 50;
    global.isoToScreen = (col, row) => ({ x: col * 50, y: row * 25 });
    const event = {
      id: 'vessel_10',
      portId: '4:5',
      phase: 'cargo_exchange',
      sprite: { setPosition: () => { positionWrites++; } },
      portSprite: { active: true },
      route: { side: 's', berth: { row: 8.8, col: 6.5 } },
      sound: null,
    };
    const portState = { event, cooldownMs: 0 };
    vessels.updateVesselEvent({ offsetX: 0, offsetY: 0 }, {}, portState, 0, () => 0.5);
    assert.equal(positionWrites, 0);
    assert.equal(portState.event, event);
  } finally {
    Object.entries(originals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

test('a port on an enclosed lake has no ships', () => {
  withHarbour(seaMap(80, 80, (r, c) => !(r >= 30 && r < 50 && c >= 20 && c < 70)), (find) => {
    assert.equal(find(northPort(50, 40), [35, 25, 65, 60]), null);
  });
});

test('track metrics preserve endpoints and headings, and nearby routes conflict', () => {
  const simplified = vessels.simplifyVesselTrack([
    { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 2 },
  ]);
  assert.deepEqual(simplified, [{ row: 0, col: 0 }, { row: 0, col: 2 }, { row: 1, col: 2 }]);
  const track = vessels.buildVesselTrackMetrics([...simplified, { row: 1, col: 3, sidewaysHeading: 's' }]);
  assert.equal(track.total, 4);
  assert.deepEqual(vessels.evaluateVesselLogicalTrack(track, 0), { row: 0, col: 0, heading: 'e', sideways: false });
  assert.deepEqual(vessels.evaluateVesselLogicalTrack(track, 2.5), { row: 0.5, col: 2, heading: 's', sideways: false });
  assert.deepEqual(vessels.evaluateVesselLogicalTrack(track, 4), { row: 1, col: 3, heading: 's', sideways: true });
  const route = (row, berthCol) => {
    const points = [{ row, col: 0 }, { row, col: 60 }];
    const t = vessels.buildVesselTrackMetrics(points);
    return { berth: { row, col: berthCol }, inboundTrack: t, outboundTrack: t };
  };
  assert.equal(vessels.vesselRoutesConflict(route(0, 0), route(30, 60)), false);
  assert.equal(vessels.vesselRoutesConflict(route(0, 0), route(9, 60)), true, 'long legs too close, their ends far apart');
  assert.equal(vessels.vesselRoutesConflict(route(0, 30), route(17, 30)), true, 'berths bow to stern');
});

// Redesigned from the stashed prototype: that version checked points.at(-1)
// (the near-berth end) for view membership, which is unrelated to why the
// cache exists - the point that must stay off-screen is where a *new* ship
// would first appear (points[0], the open-water exit the Dijkstra search
// found), so a newly spawned ship never visibly pops in mid-screen.
test('cached port route is reused while its spawn point stays off-screen, recomputed once it scrolls into view', () => {
  const originalGlobals = Object.fromEntries([
    'isoToScreen', 'TILE_WIDTH', 'TILE_HEIGHT', 'TILE_IMAGE_HEIGHT', 'BUILDING_SURFACE_Y_OFFSET',
  ].map((key) => [key, global[key]]));
  try {
    global.isoToScreen = (col, row) => ({ x: col * 70, y: row * 35 });
    global.TILE_WIDTH = 100;
    global.TILE_HEIGHT = 50;
    global.TILE_IMAGE_HEIGHT = 100;
    global.BUILDING_SURFACE_Y_OFFSET = 50;
    const scene = { offsetX: 0, offsetY: 0 };
    const route = {
      routeMetadataId: vessels.getVesselRouteMetadataId(),
      points: [{ row: 20, col: 20 }, { row: 0, col: 0 }],
    };
    const portState = { route };
    // A broken portEntry (null) stands in for "findVesselShipRoute got
    // called" - that function dereferences portEntry.record and throws
    // immediately, so a thrown error proves a real recompute was attempted
    // while a clean return proves the cache was reused instead.
    const offScreenRect = { x: 1000, y: 500, width: 100, height: 100 };
    const cached = vessels.getVesselPortRoute(scene, portState, null, offScreenRect);
    assert.equal(cached, route);
    assert.equal(portState.route, route);

    const onScreenRect = { x: -5000, y: -5000, width: 10000, height: 10000 };
    assert.throws(() => vessels.getVesselPortRoute(scene, portState, null, onScreenRect));
  } finally {
    Object.entries(originalGlobals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

test('vessel module is wired into Phaser lifecycle and remains visual-only', () => {
  const html = source('index.html');
  const main = require('./main-source').mainSource;
  const moduleSource = source('vessel-visuals.js');
  assert.match(html, /traffic-visuals\.js[\s\S]*vessel-route-metadata\.js[\s\S]*visual-route-calibrator\.js[\s\S]*vessel-visuals\.js[\s\S]*main\.js/);
  assert.match(main, /setupVesselVisuals\(this\)/);
  assert.match(main, /updateVesselVisuals\.call\(this, time, delta\)/);
  assert.match(main, /clearVesselVisuals\(scene\)/);
  assert.match(main, /invalidateVesselVisualView\(this, true\)/);
  assert.doesNotMatch(moduleSource, /monthlyIncome|monthlyExpenses|tourismRevenue|industrialDemand|queueCityChangeAutosave/);
});

test('runtime update only starts work for a container port near the camera view', () => {
  const originalGlobals = Object.fromEntries([
    'city', 'buildingData', 'mapData', 'WATER', 'isoToScreen', 'simPaused',
    'simSpeedMul', 'isTerrainCreatorMode', 'TILE_WIDTH', 'TILE_HEIGHT',
    'TILE_IMAGE_HEIGHT', 'BUILDING_SURFACE_Y_OFFSET', 'getHarborRecordWaterSide',
    'getBuildingFacilityEntries',
  ].map((key) => [key, global[key]]));
  const createdSprites = [];
  const makeSprite = (overrides = {}) => ({
    x: 0, y: 0, scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, depth: 200000, active: true,
    texture: { key: '' },
    setOrigin() { return this; },
    setScale(value) { this.scaleX = value; this.scaleY = value; return this; },
    setMask() { return this; },
    setDepth(value) { this.depth = value; return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setTexture(key) { this.texture.key = key; return this; },
    destroy() { this.active = false; },
    ...overrides,
  });
  const makeScene = (portSprite) => ({
    offsetX: 0,
    offsetY: 0,
    worldMask: {},
    cameras: { main: { zoom: 1, width: 800, height: 600, scrollX: 0, scrollY: 0, originX: 0, originY: 0 } },
    scene: { isVisible: () => true },
    textures: { exists: () => true },
    buildingSprites: new Map([['5:5', portSprite]]),
    add: { image: (x, y, textureKey) => {
      const sprite = makeSprite({ x, y });
      sprite.texture.key = textureKey;
      createdSprites.push(sprite);
      return sprite;
    } },
  });
  try {
    global.city = { weather: { typhoonStage: 'none' } };
    global.WATER = 1;
    global.simPaused = false;
    global.simSpeedMul = 1;
    global.isTerrainCreatorMode = false;
    global.TILE_WIDTH = 100;
    global.TILE_HEIGHT = 50;
    global.TILE_IMAGE_HEIGHT = 100;
    global.BUILDING_SURFACE_Y_OFFSET = 50;
    global.isoToScreen = (col, row) => ({ x: col * 70, y: row * 35 });
    global.getHarborRecordWaterSide = (row, col, record) => record?.harborWaterSide || '';
    global.mapData = seaMap(40, 60, (_r, c) => c < 9);
    global.buildingData = {
      '5:5': { type: 'container_port', footprintCols: 4, footprintRows: 4, harborWaterSide: 'e' },
    };
    // getVesselPortEntries defers to city-state.js's cached facility lookup
    // in production; that module isn't loaded by this test file (like
    // aircraft-visuals.test.js's equivalent airport mock), so stand in with
    // the same buildingData-scan the real cache builder does.
    global.getBuildingFacilityEntries = (type) => Object.entries(global.buildingData)
      .filter(([, record]) => record?.type === type)
      .map(([id, record]) => {
        const [row, col] = id.split(':').map(Number);
        return { id, row, col, record };
      });

    // Port sprite far outside the camera - nothing should be created.
    const offScreenScene = makeScene(makeSprite({ x: 50000, y: 50000 }));
    const offScreenState = vessels.setupVesselVisuals(offScreenScene);
    offScreenState.portStates.set('5:5', { cooldownMs: 0, event: null });
    vessels.updateVesselVisuals.call(offScreenScene, 0, 16);
    assert.equal(createdSprites.length, 0, 'an off-screen port must not spawn a vessel or load textures');

    // Same port, now inside the camera view - a vessel should spawn.
    const onScreenScene = makeScene(makeSprite({ x: 500, y: 300 }));
    const state = vessels.setupVesselVisuals(onScreenScene);
    state.portStates.set('5:5', { cooldownMs: 0, event: null });
    vessels.updateVesselVisuals.call(onScreenScene, 0, 16);
    assert.ok(state.portStates.get('5:5').event, 'an on-screen, off-cooldown port should spawn a vessel');
    const spawnedRoute = state.portStates.get('5:5').event.route;
    assert.equal(spawnedRoute.routeMetadataId, vesselRouteMetadata.calibrationId);
    assert.equal(spawnedRoute.berthAnchor.calibrated, true);
    assert.equal(spawnedRoute.berthAnchor.nearBerthDepthMode, 'front-of-port');
    assert.equal(spawnedRoute.inboundTrack.segments.at(-1).sideways, true);
    assert.equal(createdSprites.length, 1);
    vessels.clearVesselVisuals(onScreenScene);
    assert.equal(state.portStates.size, 0);
    assert.ok(createdSprites.every((sprite) => sprite.active === false));
  } finally {
    Object.entries(originalGlobals).forEach(([key, value]) => {
      if (value === undefined) delete global[key];
      else global[key] = value;
    });
  }
});

test('desktop release pipeline discovers vessel PNG sources without an allowlist', () => {
  const prepare = source('scripts/prepare-release-assets.js');
  const optimize = source('scripts/optimize-model-assets.js');
  assert.match(prepare, /const SOURCE_ROOT = path\.join\(ROOT, 'Models'\)/);
  // optimize walks a set of Models/* roots (vessels included) rather than an
  // allowlist of vessel filenames
  assert.match(optimize, /DEFAULT_MODEL_ROOT_NAMES[\s\S]*?'vessels'/);
  assert.match(optimize, /path\.join\(projectRoot, 'Models', name\)/);
  assert.ok(fs.existsSync(path.join(ROOT, 'Models/vessels')));
  assert.ok(fs.readdirSync(path.join(ROOT, 'Models/vessels')).some((name) => name.endsWith('.png')));
});

test('the hull lies on the vessel point whichever way the art is packaged, always her 334 m', () => {
  const { fitVesselSpriteToHull, getVesselDrawnHullOffset, VESSEL_VISUAL_CONFIG } = vessels;
  const made = (width, height) => ({
    texture: { key: 'vessel_full_nw' }, frame: { width, height },
    setOrigin(x, y) { this.originX = x; this.originY = y; return this; },
    setScale(k) { this.scaleX = k; this.scaleY = k; return this; },
  });
  // 16.7 tiles along a tile's side, 50 px across the screen each; her hull is 851.6 px across the source picture
  assert.equal(VESSEL_VISUAL_CONFIG.vesselLengthTiles * 20, 334);
  assert.ok(Math.abs(851.6 * VESSEL_VISUAL_CONFIG.vesselScale - VESSEL_VISUAL_CONFIG.vesselLengthTiles * 50) < 1e-9);
  try {
    // the source art; and a packaged copy trimmed, shrunk to fit 1024 x 512 and padded
    for (const [mapping, w, h] of [[{ resize: 1, offsetX: 0, offsetY: 0 }, 1024, 1024], [{ resize: 0.84, offsetX: 40, offsetY: -30 }, 1024, 512]]) {
      globalThis.getModelTexturePixelMapping = () => mapping;
      const sprite = made(w, h);
      fitVesselSpriteToHull(sprite);
      const offset = getVesselDrawnHullOffset(sprite);
      assert.ok(Math.hypot(offset.x, offset.y) < 1e-9);
      assert.ok(Math.abs(sprite.scaleX * mapping.resize - VESSEL_VISUAL_CONFIG.vesselScale) < 1e-9);
    }
    assert.deepEqual(getVesselDrawnHullOffset({ ...made(1024, 1024), texture: { key: 'not_a_ship' } }), { x: 0, y: 0 });
  } finally {
    delete globalThis.getModelTexturePixelMapping;
  }
});

test('her pictures are loaded as she comes to show them, lit ones by night, and let go when she has done with them', () => {
  const loaded = new Set(); let complete = null; const asked = [];
  const scene = {
    offsetX: 0, offsetY: 0,
    textures: { exists: (k) => loaded.has(k), remove: (k) => loaded.delete(k) },
    load: { isLoading: () => !!complete, image: (k) => { asked.push(k); }, once: (_e, f) => { complete = f; }, start() {} },
  };
  const arrive = () => { loaded.add(asked.at(-1)); const f = complete; complete = null; f(); };
  const original = global.isoToScreen;
  let lit = false;
  globalThis.streetLampsShouldBeLit = () => lit;
  global.isoToScreen = (col, row) => ({ x: (col - row) * 50, y: (col + row) * 25 });
  try {
    const state = vessels.setupVesselVisuals(scene);
    const inboundTrack = vessels.buildVesselTrackMetrics([{ row: 0, col: 0 }, { row: 0, col: 30 }, { row: 30, col: 30 }]);
    const event = {
      phase: 'inbound', distance: 0, cargoState: 'full', heading: 'e', direction: 'se', lastLogical: { row: 0, col: 0 },
      scenario: { states: ['full', 'half', 'empty'] }, cargoStepIndex: 0, sprite: { texture: { key: 'vessel_full_se' } },
      route: { inboundTrack, outboundTrack: inboundTrack, heading: 's' },
    };
    loaded.add('vessel_full_se').add('vessel_empty_nw');
    state.portStates.set('5:5', { event });
    const frame = () => vessels.releaseVesselTextures(scene, state);
    frame();
    assert.deepEqual([...loaded], ['vessel_full_se'], 'nothing kept that no ship is to show');
    assert.deepEqual(asked, ['vessel_full_sw'], 'the turn ahead of her');
    arrive(); frame();
    assert.equal(asked.length, 1, 'and no more than that');
    // night falls
    lit = true;
    assert.equal(vessels.chooseVesselTexture(scene, event), 'vessel_full_se', "the day's until the night's is there");
    vessels.chooseVesselTexture(scene, event);
    assert.deepEqual(asked.slice(1), ['vessel_full_se__lit'], 'asked for once');
    arrive();
    assert.equal(vessels.chooseVesselTexture(scene, event), 'vessel_full_se__lit');
    event.sprite.texture.key = 'vessel_full_se__lit';
    frame(); arrive(); frame();
    assert.deepEqual([...loaded].sort(), ['vessel_full_se__lit', 'vessel_full_sw__lit']);
    // at the quay: the next load
    Object.assign(event, { phase: 'cargo_exchange', heading: 's', direction: 'sw' }); event.sprite.texture.key = 'vessel_full_sw__lit';
    frame(); arrive(); frame();
    assert.deepEqual([...loaded].sort(), ['vessel_full_sw__lit', 'vessel_half_sw__lit']);
    // gone
    state.portStates.get('5:5').event = null;
    frame();
    assert.equal(loaded.size, 0);
  } finally {
    delete globalThis.streetLampsShouldBeLit;
    if (original === undefined) delete global.isoToScreen; else global.isoToScreen = original;
  }
});
