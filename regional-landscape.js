// ── 區域景觀延伸 Regional Landscape (Norton 2026-12-05) ───────────────────────────────────────────
// The playable map stays exactly as it is; the visual world does not end with it. Around the map, on
// every side, runs a decorative ring LANDSCAPE_RING_TILES wide (map-backdrop.js) that nothing can
// be built on and nothing simulates - the map's land and sea carried on:
//  - ground: grass where the map's edge is land, sea where it is sea, blended along the edge, in
//    the game's own grass and sea; the near edges' earth sides covered, so the map sits in it;
//  - trees: forest on the land (the green kinds, a flowering one now and then), thick off hills,
//    thin off open ground and roads, thickening outward;
//  - roads: every road that runs off the map (區外連線, "往元朗") runs on straight across it, and
//    so does ground rail (地鐵, 輕鐵);
//  - what lies past each side (landscape-scenery.js): in parcels, farmland, fish ponds, villages and
//    - behind the map only - the town beside its far edges carried on, from what the edge holds
//    toward what the neighbouring district across that side holds;
//  - atmospheric fog (大氣霧化): the further out, the more of the horizon's colour, until the near
//    side melts into the haze and the far side meets the painted mountains (map-backdrop.js) - the
//    colour following the hour and the weather with the sky.
// Laid out in the map's turned (visual) tile space, so a turn of the map rebuilds it around the new
// far and near sides.
//
// Cost: the ground is ~300 quads of two 384 px pictures (8 x 8 tiles each, made at start from the
// game's own grass and sea tiles); the fog a few dozen quads; trees and roads the game's own
// textures, trees made chunk by chunk the first time a chunk is in view and shown only while it is;
// nothing at all while the map fills the view. Ground, roads and the far trees sit under the
// terrain, so the night pass darkens them with the map; the near trees stand in front of everything
// on the map (nothing on the map is nearer the viewer than the ring in front of it) and take the
// tint the map's trees take; the near fog takes the night pass's darkening itself. Away from the
// city's lights the map goes darker still at night (night-remote-darkness.js, map-shaped): the
// ring takes that too - the map edge's own amount beside it, the full countryside amount a few
// tiles out - so the ground does not stay light round a dark map.

const LANDSCAPE_GROUND_DEPTH = -45; // over the strips (-50), under the terrain (0+)
const LANDSCAPE_ROAD_DEPTH = -44.95;
const LANDSCAPE_FAR_TREE_DEPTH = -44.5;
const LANDSCAPE_FAR_FOG_DEPTH = -40;
const LANDSCAPE_LIP_DEPTH = 99999; // over the terrain (its near edges' earth sides), under the roads
const LANDSCAPE_NEAR_TREE_DEPTH = 299000; // after every map object (200000 + y), before effects (300000)
const LANDSCAPE_NEAR_FOG_DEPTH = 299900;
const LANDSCAPE_TILE_PX = 48; // ground picture pixels per tile
const LANDSCAPE_PATTERN_TILES = 8; // tiles a ground picture covers each way
const LANDSCAPE_ROAD_PX = 128; // a flat road piece's picture, pixels a side
const LANDSCAPE_LIP_TILES = 0.45; // how far the near edges' cover reaches (an edge tile's side is 15 px, 0.3)
const LANDSCAPE_CHUNK_TILES = 16;
const LANDSCAPE_NIGHT_DEPTH_OFFSET = -0.5; // with night-remote-darkness.js's layer: over the ground and its pass, under every object
const LANDSCAPE_FAR_BUILDING_DEPTH_OFFSET = -0.25; // over that too, as the map's buildings are; under every object on the map
const LANDSCAPE_REMOTE_TILES = 4; // the ring reaches the full countryside darkness this far out
// Fog at the far line, by cloud tier (the near side always melts fully into the haze at its end),
// and how soon it rises on the way out (a smooth curve to that power: below 1, sooner - rain).
const LANDSCAPE_FAR_FOG = Object.freeze({ minimal: 0.3, light: 0.4, moderate: 0.55, heavy: 0.7, extreme: 0.85 });
const LANDSCAPE_FOG_RISE = Object.freeze({ minimal: 1.25, light: 1.05, moderate: 0.85, heavy: 0.7, extreme: 0.55 });
// The ring's ground starts as dark as the map draws the edge beside it (its hills darker) and
// lightens to plain ground over this many tiles, so no step at the edge.
const LANDSCAPE_SHADE_TILES = 10;
const LANDSCAPE_PLAIN_SHADE = 1; // as the map draws level ground and the sea
// The forest's kinds and how often each (the green ones; a flowering tree now and then).
const LANDSCAPE_TREE_WEIGHTS = Object.freeze({ hillGreen: 5, broadleaf: 4, whiteBark: 2, banyan: 2, palmLeaf: 1, flameTr: 0.2, jacaranda: 0.15 });

function landscapeHash(u, v, salt = 0) {
  let h = (Math.imul(u | 0, 374761393) + Math.imul(v | 0, 668265263) + Math.imul(salt | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The ring's tiles in the map's visual space (vizCol u, vizRow v; the map is 0..cols x 0..rows),
// drawn through the iso projection: local (u, v) in tiles to the screen, from the map's top corner.
function createLandscapeIsoContainer(scene, depth, shiftY = 0) {
  const corner = { x: ORIGIN_X + (scene.offsetX || 0), y: (scene.offsetY || 0) - TILE_IMAGE_HEIGHT + shiftY };
  const container = scene.add.container(0, 0).setDepth(depth);
  container.vehicleTrackerUiOverlay = true;
  const matrix = new Phaser.GameObjects.Components.TransformMatrix(TILE_WIDTH / 2, TILE_HEIGHT / 2, -TILE_WIDTH / 2, TILE_HEIGHT / 2, corner.x, corner.y);
  const render = container.renderWebGL;
  container.renderWebGL = (renderer, src, camera) => render.call(container, renderer, src, camera, matrix);
  return container;
}

// A square picture of LANDSCAPE_PATTERN_TILES x LANDSCAPE_PATTERN_TILES of one tile's top face (its
// diamond unsquashed, so the iso projection squashes it back), seamless. Made once from the game's
// own tile.
function ensureLandscapeGroundTexture(scene, key, tileKey) {
  if (scene.textures.exists(key)) return true;
  const resolved = typeof resolveTileTextureKey === 'function' ? resolveTileTextureKey(tileKey) : tileKey;
  if (!scene.textures.exists(resolved)) return false;
  const frame = scene.textures.getFrame(resolved);
  const source = frame?.source?.image;
  if (!source) return false;
  const w = frame.cutWidth;
  const face = w / 2;
  const size = LANDSCAPE_TILE_PX;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  // the diamond (top (w/2, 0), right (w, w/4), bottom (w/2, w/2), left (0, w/4)) onto the square
  const k1 = face / size;
  const k2 = face / 2 / size;
  ctx.setTransform(1 / (2 * k1), -1 / (2 * k1), 1 / (2 * k2), 1 / (2 * k2), -face / (2 * k1), face / (2 * k1));
  // the four neighbours first (they fill the square's rim), the tile itself last
  for (const [dx, dy] of [[face, -w / 4], [-face, -w / 4], [face, w / 4], [-face, w / 4], [0, 0]]) {
    ctx.drawImage(source, frame.cutX, frame.cutY, w, face, dx, dy, w, face);
  }
  // its average colour (map-edge-skirt.js draws grass slopes in it)
  const pixels = ctx.getImageData(0, 0, size, size).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4) { sum[0] += pixels[i]; sum[1] += pixels[i + 1]; sum[2] += pixels[i + 2]; }
  const n = pixels.length / 4;
  scene.landscapeAverageColors = { ...(scene.landscapeAverageColors || {}), [key]: sum.map((value) => value / n) };
  const pattern = document.createElement('canvas');
  pattern.width = size * LANDSCAPE_PATTERN_TILES;
  pattern.height = size * LANDSCAPE_PATTERN_TILES;
  const out = pattern.getContext('2d');
  for (let x = 0; x < LANDSCAPE_PATTERN_TILES; x++) for (let y = 0; y < LANDSCAPE_PATTERN_TILES; y++) out.drawImage(tile, x * size, y * size);
  scene.textures.addCanvas(key, pattern);
  return true;
}

// A road tile's top face alone as a square picture (unsquashed, as the ground's), for the ring's
// roads. The map's road pictures are wider than a tile, their kerbs and banks hanging past it, and on
// the map the tiles in front cover that; on the ring's open ground they stood up like a causeway,
// the first piece past a near edge most of all (Norton 2026-12-05: 「有兩塊道路的邊邊突了出來」).
// Its neighbours' copies along `axis` ('u' or 'v', the way the road runs) fill its rim, so the pieces
// join without a seam; across the road the rim is left open to the grass.
function ensureLandscapeRoadTexture(scene, textureKey, axis) {
  const key = `landscape_road_${textureKey}_${axis}`;
  if (scene.textures.exists(key)) return key;
  if (!scene.textures.exists(textureKey)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LANDSCAPE_ROAD_PX;
  if (!drawLandscapeRoadFace(scene, textureKey, axis, canvas)) return null;
  scene.textures.addCanvas(key, canvas);
  return key;
}

function drawLandscapeRoadFace(scene, textureKey, axis, canvas) {
  const texture = scene.textures.get(textureKey), frame = texture.get();
  const whole = document.createElement('canvas');
  whole.width = frame.width;
  whole.height = frame.height;
  if (!drawTexturePicture(whole.getContext('2d'), texture)) return false;
  // the tile's face inside the picture (drawn at this scale, its foot at the tile image's foot)
  const scale = getRoadTextureDisplayScale(texture);
  const w = TILE_WIDTH / scale;
  const face = w / 2;
  const x0 = frame.width / 2 - w / 2;
  const y0 = frame.height - TILE_IMAGE_HEIGHT / scale;
  const ctx = canvas.getContext('2d');
  const k1 = face / canvas.width;
  const k2 = face / 2 / canvas.width;
  ctx.setTransform(1 / (2 * k1), -1 / (2 * k1), 1 / (2 * k2), 1 / (2 * k2), -face / (2 * k1), face / (2 * k1));
  const along = axis === 'u' ? [[face, -w / 4], [-face, w / 4]] : [[-face, -w / 4], [face, w / 4]];
  for (const [dx, dy] of [...along, [0, 0]]) ctx.drawImage(whole, x0, y0, w, face, dx, dy, w, face);
  return true;
}

// A road's picture has come at another size (asset-lod.js): the ring's is drawn from it again.
function refreshLandscapeRoadTexture(scene, textureKey) {
  for (const axis of ['u', 'v']) {
    const key = `landscape_road_${textureKey}_${axis}`;
    if (!scene.textures.exists(key)) continue;
    const texture = scene.textures.get(key);
    if (drawLandscapeRoadFace(scene, textureKey, axis, texture.getSourceImage())) texture.refresh();
  }
}

// The ring's land (0 sea .. 1 land) at a ring tile: from the map edge it faces, smoothed along that
// edge; the four corner squares take the map's corner tile.
// (an edge's smoothed land at each whole tile, worked out once: the ring asks it of every tile)
const landscapeLandCache = new WeakMap();
function getLandscapeLand(edges, cols, rows, u, v) {
  const at = (edge, s) => {
    const i = Math.max(0, Math.min(edge.length - 1, s));
    if (!Number.isInteger(i)) return backdropLandAt(edge, i);
    let cache = landscapeLandCache.get(edge);
    if (!cache) {
      cache = new Float32Array(edge.length).fill(-1);
      landscapeLandCache.set(edge, cache);
    }
    if (cache[i] < 0) cache[i] = backdropLandAt(edge, i);
    return cache[i];
  };
  if (v < 0 && u >= 0 && u < cols) return at(edges.right, u);
  if (u < 0 && v >= 0 && v < rows) return at(edges.left, v);
  if (v >= rows && u >= 0 && u < cols) return at(edges.nearLeft, u);
  if (u >= cols && v >= 0 && v < rows) return at(edges.nearRight, v);
  if (u < 0 && v < 0) return at(edges.right, 0);
  if (u >= cols && v < 0) return at(edges.right, cols - 1);
  if (u < 0 && v >= rows) return at(edges.left, rows - 1);
  return at(edges.nearLeft, cols - 1);
}

// The ring as rectangles of visual tile space: the four sides along the map and the four corners.
// along: which way its land changes; land(u, v) reads it as the ring tile there; far: beyond a far
// line (drawn under the terrain).
function getLandscapeRegions(edges, cols, rows, ring = LANDSCAPE_RING_TILES) {
  const land = (u, v) => getLandscapeLand(edges, cols, rows, u, v);
  return [
    { u0: 0, u1: cols, v0: -ring, v1: 0, along: 'u', far: true, land: (u) => land(Math.min(cols - 1, u), -1) },
    { u0: -ring, u1: 0, v0: 0, v1: rows, along: 'v', far: true, land: (u, v) => land(-1, Math.min(rows - 1, v)) },
    { u0: 0, u1: cols, v0: rows, v1: rows + ring, along: 'u', far: false, land: (u) => land(Math.min(cols - 1, u), rows) },
    { u0: cols, u1: cols + ring, v0: 0, v1: rows, along: 'v', far: false, land: (u, v) => land(cols, Math.min(rows - 1, v)) },
    { u0: -ring, u1: 0, v0: -ring, v1: 0, far: true, land: () => land(-1, -1) },
    { u0: cols, u1: cols + ring, v0: -ring, v1: 0, far: true, land: () => land(cols, -1) },
    { u0: -ring, u1: 0, v0: rows, v1: rows + ring, far: true, land: () => land(-1, rows) },
    { u0: cols, u1: cols + ring, v0: rows, v1: rows + ring, far: false, land: () => land(cols, rows) },
  ];
}

// Fog (0..1) at a point of visual tile space: from nothing at the map's edge, rising smoothly with
// the distance past the far lines toward their strips (farEnd there), and past the near edges until
// it is all haze at the ring's end.
function getLandscapeFog(cols, rows, u, v, farEnd, rise = 1, ring = LANDSCAPE_RING_TILES) {
  const smooth = (t) => { const c = Math.max(0, Math.min(1, t)); return Math.pow(c * c * (3 - 2 * c), rise); };
  const far = Math.max(0, -u, -v) / ring;
  const near = Math.max(0, u - cols, v - rows) / ring;
  return Math.max(farEnd * smooth(far), smooth(near));
}

// How dark the ring's ground is at a point (1 plain): the map edge's own shade beside it (averaged
// a little along the edge), lightening outward to plain ground.
function getLandscapeShade(edges, cols, rows, u, v) {
  const shades = edges.shades;
  if (!shades) return LANDSCAPE_PLAIN_SHADE;
  const along = (list, s) => {
    let sum = 0;
    let count = 0;
    for (let i = Math.floor(s) - 3; i <= Math.floor(s) + 3; i++) { sum += list[Math.max(0, Math.min(list.length - 1, i))]; count += 1; }
    return sum / count;
  };
  const cu = Math.max(0, Math.min(cols - 1, u));
  const cv = Math.max(0, Math.min(rows - 1, v));
  // the nearest edge, by how far out the point is past each
  const past = [[-v, shades.right, cu], [-u, shades.left, cv], [v - rows + 1, shades.nearLeft, cu], [u - cols + 1, shades.nearRight, cv]];
  past.sort((a, b) => b[0] - a[0]);
  const [out, list, s] = past[0];
  const edgeShade = Math.min(LANDSCAPE_PLAIN_SHADE, along(list, s));
  const t = Math.max(0, Math.min(1, out / LANDSCAPE_SHADE_TILES));
  return edgeShade + (LANDSCAPE_PLAIN_SHADE - edgeShade) * t * t * (3 - 2 * t);
}

// Ground over a rectangle of visual tile space: the sea laid whole where there is any, the grass over
// it as the land at each picture's corners says.
function addLandscapeGround(scene, container, region, u0, u1, v0, v1, shadeAt = null) {
  const step = LANDSCAPE_PATTERN_TILES;
  for (let a = u0; a < u1 - 1e-6; a += step) {
    for (let b = v0; b < v1 - 1e-6; b += step) {
      const a1 = Math.min(u1, a + step);
      const b1 = Math.min(v1, b + step);
      const corners = [[a, b], [a1, b], [a, b1], [a1, b1]].map(([u, v]) => region.land(u, v));
      const place = (key, alpha) => {
        const image = new Phaser.GameObjects.Image(scene, a, b, key).setOrigin(0, 0).setScale(1 / LANDSCAPE_TILE_PX);
        if (a1 - a < step || b1 - b < step) image.setCrop(0, 0, (a1 - a) * LANDSCAPE_TILE_PX, (b1 - b) * LANDSCAPE_TILE_PX);
        if (alpha) image.setAlpha(...alpha);
        if (shadeAt) {
          image.setTint(...[[a, b], [a1, b], [a, b1], [a1, b1]].map(([u, v]) => {
            const grey = Math.round(255 * shadeAt(u, v));
            return (grey << 16) | (grey << 8) | grey;
          }));
        }
        if (key === 'landscape_sea' && typeof isSeaWaterDrawn === 'function' && isSeaWaterDrawn()) image.tintFill = SEA_WATER_OPEN_TINT;
        container.add(image);
      };
      if (corners.some((value) => value < 0.99)) place('landscape_sea', null);
      if (corners.some((value) => value > 0.01)) place('landscape_ground', corners);
    }
  }
}

// Night's extra darkness away from the lights (0..extra) at a point of the ring: the map's own
// amount at the edge tile beside it, rising to the whole of it a few tiles out where the ring is
// countryside (less where it is town or village: lit). 0 by day, with the lighting off, or with that
// darkness switched off.
function getLandscapeRemoteDim(scene, cols, rows, u, v, lit = 0) {
  const extra = scene?.nightRemoteExtraAlpha || 0;
  if (extra <= 0) return 0;
  const info = scene.__nightRemoteField;
  let edge = extra;
  if (info?.field) {
    // the map's layer at the edge point nearest: its picture, a texel a tile, blended between tiles
    // as the GPU draws it (so the two meet tile by tile, not just at a parcel's corners)
    const x = Math.max(0, Math.min(info.width - 1, Math.max(0, Math.min(cols, u)) - 0.5 - (info.originCol || 0)));
    const y = Math.max(0, Math.min(info.height - 1, Math.max(0, Math.min(rows, v)) - 0.5 - (info.originRow || 0)));
    const [c0, r0] = [Math.floor(x), Math.floor(y)];
    const [c1, r1] = [Math.min(info.width - 1, c0 + 1), Math.min(info.height - 1, r0 + 1)];
    const [fx, fy] = [x - c0, y - r0];
    const at = (c, r) => info.field[r * info.width + c];
    const top = at(c0, r0) + (at(c1, r0) - at(c0, r0)) * fx;
    const bottom = at(c0, r1) + (at(c1, r1) - at(c0, r1)) * fx;
    edge = extra * (top + (bottom - top) * fy);
  }
  const out = Math.max(0, -u, -v, u - cols, v - rows) / LANDSCAPE_REMOTE_TILES;
  const t = Math.min(1, out);
  // (lit: how much of the ring there is town or village, with lights of its own)
  const target = extra * (1 - Math.max(0, Math.min(1, lit)));
  return edge + (target - edge) * t * t * (3 - 2 * t);
}

function destroyRegionalLandscape(scene) {
  const landscape = scene?.regionalLandscape;
  if (!landscape) return;
  landscape.containers.forEach((container) => container.destroy());
  scene.regionalLandscape = null;
  if (typeof scheduleMapEdgeSkirtRedraw === 'function') scheduleMapEdgeSkirtRedraw(scene); // rock again
}

// While the ring is there, the map edge skirt's faces (map-edge-skirt.js) are grass: (side, shade)
// gives a face's colour at its top (the edge tile's darkness) and its foot (lighter, as the ring's
// ground starts); the left faces lit, the right shaded. Null without the ring.
function getLandscapeSkirtFill(scene) {
  const grass = scene?.regionalLandscape && scene.landscapeAverageColors?.landscape_ground;
  if (!grass) return null;
  const color = (k) => {
    const [r, g, b] = grass.map((value) => Math.max(0, Math.min(255, Math.round(value * k))));
    return (r << 16) | (g << 8) | b;
  };
  return (side, shade = 1) => {
    const light = side === 'left' ? 0.95 : 0.85;
    return { top: color(shade * light), bottom: color(Math.min(LANDSCAPE_PLAIN_SHADE, shade + 0.2) * light) };
  };
}

// The ring's rail tiles: from each edge tile whose ground track (地鐵 or 輕鐵) runs out of the map,
// straight on outward, LANDSCAPE_RING_TILES of them; texture: the straight piece along that way.
function getLandscapeRailTiles(cols, rows, ring = LANDSCAPE_RING_TILES) {
  if (typeof railVisualMask !== 'function' || typeof railBitsOf !== 'function' || typeof RAIL_BIT_SIDES === 'undefined'
    || typeof getRailwayTrackLayout !== 'function') return [];
  const systems = [];
  if (typeof getMetroTrackBits === 'function') systems.push([getMetroTrackBits() || {}, typeof getMetroTrackElev === 'function' ? getMetroTrackElev() || {} : {}]);
  if (typeof getLightRailState === 'function') {
    const state = getLightRailState();
    if (state?.tracks) systems.push([state.tracks, state.trackElev || {}]);
  }
  if (!systems.some(([bits]) => Object.keys(bits).length)) return [];
  // (in the drawn frame: n is a row up the screen's left-to-right diagonal, as railVisualMask turns it)
  const sides = {
    right: { out: 'n', step: [0, -1], along: [cols, (i) => [i, 0]], straight: ['n', 's'] },
    left: { out: 'w', step: [-1, 0], along: [rows, (i) => [0, i]], straight: ['e', 'w'] },
    nearLeft: { out: 's', step: [0, 1], along: [cols, (i) => [i, rows - 1]], straight: ['n', 's'] },
    nearRight: { out: 'e', step: [1, 0], along: [rows, (i) => [cols - 1, i]], straight: ['e', 'w'] },
  };
  const tiles = [];
  for (const [side, { out, step, along: [count, at], straight }] of Object.entries(sides)) {
    const texture = getRailwayTrackLayout(railBitFor(...straight))?.asset;
    if (!texture) continue;
    for (let i = 0; i < count; i++) {
      const [u, v] = at(i);
      const { row, col } = backdropVisualToTile(u, v);
      const key = `${row}:${col}`;
      const leaves = systems.some(([bits, elev]) => bits[key] && !elev[key]
        && railBitsOf(railVisualMask(bits[key])).some((bit) => RAIL_BIT_SIDES[bit].includes(out)));
      if (!leaves) continue;
      for (let k = 1; k <= ring; k++) tiles.push({ u: u + step[0] * k, v: v + step[1] * k, texture, overLip: k === 1 && side.startsWith('near') });
    }
  }
  return tiles;
}

// The rail pieces, once their picture is in (it is fetched the first time any track wants it).
function placeLandscapeRails(scene, landscape) {
  if (scene.regionalLandscape !== landscape || !landscape.railTiles.length || landscape.rails >= landscape.railTiles.length) return;
  const [roads, lipRoads] = [landscape.roadContainer, landscape.lipRoadContainer];
  const corner = { x: ORIGIN_X + (scene.offsetX || 0), y: (scene.offsetY || 0) - TILE_IMAGE_HEIGHT };
  const waiting = [];
  for (const tile of landscape.railTiles) {
    if (tile.placed) continue;
    const ready = typeof ensureRailTexture === 'function'
      ? ensureRailTexture(scene, tile.texture, 'landscapeRails', () => placeLandscapeRails(scene, landscape)) : scene.textures.exists(tile.texture);
    if (!ready) { waiting.push(tile); continue; }
    const x = corner.x + (tile.u - tile.v) * (TILE_WIDTH / 2);
    const y = corner.y + (tile.u + tile.v) * (TILE_HEIGHT / 2) + TILE_HEIGHT / 2;
    const image = new Phaser.GameObjects.Image(scene, x, y, tile.texture).setScale(TILE_WIDTH / (typeof RAILWAY_TRACK_TILE !== 'undefined' ? RAILWAY_TRACK_TILE.width : 512));
    (tile.overLip ? lipRoads : roads).add(image);
    tile.placed = true;
    landscape.rails += 1;
  }
}

// One tree or building of a chunk: a tree as it is; a building (landscape-scenery.js) at its lot's
// foot with its own fit - a village house's once its art is in (null until then).
function createLandscapePlaceSprite(scene, place) {
  if (!place.building) return new Phaser.GameObjects.Image(scene, place.x, place.y, place.key).setOrigin(0.5, 1).setScale(place.scale);
  const fit = place.fit || (typeof getLandscapeModelFit === 'function' ? getLandscapeModelFit(scene, place.model) : null);
  const key = place.key || place.model?.key;
  if (!fit || !key || !scene.textures.exists(key)) return null;
  const sprite = new Phaser.GameObjects.Image(scene, place.x + fit.offsetX, place.y + fit.offsetY, key)
    .setOrigin(fit.originX, fit.originY).setScale(fit.scaleX, fit.scaleY);
  if (fit.flipX) sprite.setFlipX(true);
  if (place.fit?.sprite) {
    sprite.landscapeDayKey = key;
    sprite.landscapeSource = place.fit.sprite;
  }
  return sprite;
}

// The town carried on wears what the map's building it copies wears - its lit windows at night (the
// baked night art is fitted to the day art's size) - and its day art when that is gone or its night
// art has been let go.
function syncLandscapeTownSprite(scene, sprite) {
  const source = sprite.landscapeSource;
  let want = source?.active && !source.__artPending && typeof source.texture?.key === 'string' ? source.texture.key : sprite.landscapeDayKey;
  if (!scene.textures.exists(want)) want = sprite.landscapeDayKey;
  if (sprite.texture?.key === want) return false;
  sprite.setTexture(want);
  sprite.landscapeFogTwin?.setTexture(want);
  return true;
}

// The far side's houses and town stand over the ground's night pass, as the map's buildings do: by
// night, one in day art takes that pass as a tint (and the countryside's extra darkness where it
// stands); one in its lit night art takes nothing. Its fog twin: the haze at its foot, darkened as
// the ground's fog is under those passes.
function updateLandscapeFarBuildings(scene, landscape, { horizon, farEnd, rise, groundNight, extra }) {
  const groundTint = groundNight > 0 ? scene.__nightGroundTint : null;
  const nightPrefix = typeof BUILDING_NIGHT_TEXTURE_PREFIX === 'string' ? BUILDING_NIGHT_TEXTURE_PREFIX : 'bl_night__';
  const fogColor = backdropMixColor(horizon, 0x020713, groundNight);
  for (const sprite of landscape.farBuildingSprites) {
    if (!sprite.visible) continue;
    const [u, v] = sprite.landscapeTile;
    const remote = extra > 0 ? getLandscapeRemoteDim(scene, landscape.cols, landscape.rows, u, v, landscape.tileLit?.(u, v) ?? 0) : 0;
    const lit = String(sprite.texture?.key || '').startsWith(nightPrefix);
    if (lit || ((groundTint === null || groundTint === undefined) && remote <= 0.004)) sprite.clearTint();
    else sprite.setTint(typeof scaleNightTint === 'function' ? scaleNightTint(groundTint ?? 0xffffff, 1 - remote) : (groundTint ?? 0xffffff));
    const twin = sprite.landscapeFogTwin;
    if (!twin) continue;
    twin.setTintFill(remote > 0 ? backdropMixColor(fogColor, 0x000000, remote) : fogColor);
    twin.setAlpha(getLandscapeFog(landscape.cols, landscape.rows, u + 0.5, v + 0.5, farEnd, rise));
  }
}

// A chunk's sprites, made on its first showing and slotted into their container by their foot
// (each container draws its children in order: back to front). A house whose art is still on its
// way waits in chunk.waiting (addLandscapeWaitingSprites).
function createLandscapeChunkSprites(scene, landscape, chunk, places = chunk.places) {
  chunk.sprites = chunk.sprites || [];
  chunk.waiting = [];
  for (const place of places) {
    const sprite = createLandscapePlaceSprite(scene, place);
    if (!sprite) { chunk.waiting.push(place); continue; }
    sprite.landscapeNear = !place.far;
    sprite.landscapeTile = [place.u, place.v];
    sprite.landscapeSortY = place.sortY ?? place.y;
    sprite.setVisible(chunk.visible);
    const farBuilding = place.building && place.far;
    const container = farBuilding ? landscape.farBuildings : place.far ? landscape.farTrees : landscape.nearTrees;
    const list = container.list;
    let lo = 0;
    let hi = list.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if ((list[mid].landscapeSortY ?? list[mid].y) <= sprite.landscapeSortY) lo = mid + 1; else hi = mid; }
    container.addAt(sprite, lo);
    chunk.sprites.push(sprite);
    if (farBuilding) {
      // its haze: the same picture filled with the fog's colour over it (a tint only darkens)
      const twin = new Phaser.GameObjects.Image(scene, sprite.x, sprite.y, sprite.texture.key)
        .setOrigin(sprite.originX, sprite.originY).setScale(sprite.scaleX, sprite.scaleY).setFlipX(sprite.flipX).setVisible(chunk.visible);
      twin.landscapeSortY = sprite.landscapeSortY;
      sprite.landscapeFogTwin = twin;
      container.addAt(twin, lo + 1);
      chunk.sprites.push(twin);
      landscape.farBuildingSprites.push(sprite);
      landscape.farBuildingsDirty = true;
    }
    if (sprite.landscapeSource) {
      landscape.townSprites.push(sprite);
      syncLandscapeTownSprite(scene, sprite);
    }
  }
}

// Art the villages wait for has come in: the chunks already made take their houses now (re-tinted
// on the next tick).
function addLandscapeWaitingSprites(scene, landscape) {
  if (!landscape || scene.regionalLandscape !== landscape) return;
  landscape.chunks.forEach((chunk) => {
    if (!chunk.sprites || !chunk.waiting?.length) return;
    createLandscapeChunkSprites(scene, landscape, chunk, chunk.waiting);
  });
  landscape.nightTint = undefined;
}

function buildRegionalLandscape(scene, edges) {
  destroyRegionalLandscape(scene);
  if (!ensureLandscapeGroundTexture(scene, 'landscape_ground', 'ground_full')
    || !ensureLandscapeGroundTexture(scene, 'landscape_sea', 'water_full')) return null;
  const { cols, rows } = getBackdropVisualSize();
  const ring = LANDSCAPE_RING_TILES;
  const regions = getLandscapeRegions(edges, cols, rows, ring);
  const containers = [];
  const corner = { x: ORIGIN_X + (scene.offsetX || 0), y: (scene.offsetY || 0) - TILE_IMAGE_HEIGHT };
  const screenOf = (u, v) => ({ x: corner.x + (u - v) * (TILE_WIDTH / 2), y: corner.y + (u + v) * (TILE_HEIGHT / 2) });

  // ground, each region reaching a tile in under the map (no hairline of sky between them)
  const ground = createLandscapeIsoContainer(scene, LANDSCAPE_GROUND_DEPTH);
  containers.push(ground);
  const shadeAt = (u, v) => getLandscapeShade(edges, cols, rows, u, v);
  for (const region of regions) {
    const u0 = region.u0 === cols ? cols - 1 : region.u0;
    const u1 = region.u1 === 0 ? 1 : region.u1;
    const v0 = region.v0 === rows ? rows - 1 : region.v0;
    const v1 = region.v1 === 0 ? 1 : region.v1;
    addLandscapeGround(scene, ground, region, u0, u1, v0, v1, shadeAt);
  }
  // the near edges' earth sides covered by the ring's ground, so the map sits in it
  const lip = createLandscapeIsoContainer(scene, LANDSCAPE_LIP_DEPTH);
  containers.push(lip);
  const [, , nearLeft, nearRight] = regions;
  addLandscapeGround(scene, lip, nearLeft, 0, cols + LANDSCAPE_LIP_TILES, rows, rows + LANDSCAPE_LIP_TILES, shadeAt);
  addLandscapeGround(scene, lip, nearRight, cols, cols + LANDSCAPE_LIP_TILES, 0, rows, shadeAt);

  // roads running off the map carry on across the ring, the edge tile's own straight piece (the
  // first one over the near edges' cover too)
  const outward = { right: [0, -1], left: [-1, 0], nearLeft: [0, 1], nearRight: [1, 0] };
  const roadTiles = [];
  for (const [side, code] of Object.entries(edges.codes || {})) {
    const [du, dv] = outward[side];
    for (let i = 0; i < code.length; i++) {
      if (code[i] !== 'r') continue;
      const u = side === 'right' || side === 'nearLeft' ? i : side === 'left' ? 0 : cols - 1;
      const v = side === 'left' || side === 'nearRight' ? i : side === 'right' ? 0 : rows - 1;
      const { row, col } = backdropVisualToTile(u, v);
      const key = typeof getTileKey === 'function' ? getTileKey(row, col) : null;
      const texture = key && typeof resolveTileTextureKey === 'function' ? resolveTileTextureKey(key) : key;
      if (!texture || !scene.textures.exists(texture)) continue;
      const axis = du ? 'u' : 'v';
      for (let k = 1; k <= ring; k++) roadTiles.push({ u: u + du * k, v: v + dv * k, texture, axis, overLip: k === 1 && side.startsWith('near') });
    }
  }
  roadTiles.sort((a, b) => (a.u + a.v) - (b.u + b.v)); // back to front, as the terrain is
  const roads = scene.add.container(0, 0).setDepth(LANDSCAPE_ROAD_DEPTH);
  const lipRoads = scene.add.container(0, 0).setDepth(LANDSCAPE_LIP_DEPTH + 0.5);
  roads.vehicleTrackerUiOverlay = true;
  lipRoads.vehicleTrackerUiOverlay = true;
  containers.push(roads, lipRoads);
  // (flat on the ground, the road picture's top face only: ensureLandscapeRoadTexture)
  for (const tile of roadTiles) {
    const flat = ensureLandscapeRoadTexture(scene, tile.texture, tile.axis);
    if (!flat) continue;
    const image = new Phaser.GameObjects.Image(scene, tile.u, tile.v, flat).setOrigin(0, 0).setScale(1 / LANDSCAPE_ROAD_PX);
    (tile.overLip ? lip : ground).add(image);
  }
  // rail running off the map - the 地鐵's and the 輕鐵's track on open ground - carries on across the
  // ring too, a straight piece a tile (its picture fetched as the map's track's is: placeLandscapeRails)
  const railTiles = getLandscapeRailTiles(cols, rows, ring);
  const roadCells = new Set([...roadTiles, ...railTiles].map((tile) => `${tile.u},${tile.v}`));

  // trees: forest on the ring's land - thick off hills, thinner off open ground and roads,
  // thickening outward. Only their places are worked out here; a chunk's sprites are made the first
  // time it is in view.
  const farTrees = scene.add.container(0, 0).setDepth(LANDSCAPE_FAR_TREE_DEPTH);
  const nearTrees = scene.add.container(0, 0).setDepth(LANDSCAPE_NEAR_TREE_DEPTH);
  const farBuildings = scene.add.container(0, 0)
    .setDepth((typeof getWorldDepth === 'function' ? getWorldDepth('object') : 200000) + LANDSCAPE_FAR_BUILDING_DEPTH_OFFSET);
  farTrees.vehicleTrackerUiOverlay = true;
  nearTrees.vehicleTrackerUiOverlay = true;
  farBuildings.vehicleTrackerUiOverlay = true;
  containers.push(farTrees, nearTrees, farBuildings);
  const kinds = typeof TREE_SPECIES !== 'undefined'
    ? TREE_SPECIES.filter((entry) => LANDSCAPE_TREE_WEIGHTS[entry.id] && scene.textures.exists(entry.tallKey)) : [];
  const totalWeight = kinds.reduce((sum, entry) => sum + LANDSCAPE_TREE_WEIGHTS[entry.id], 0);
  const pickKind = (value) => {
    let left = value * totalWeight;
    for (const entry of kinds) { left -= LANDSCAPE_TREE_WEIGHTS[entry.id]; if (left <= 0) return entry; }
    return kinds[kinds.length - 1];
  };
  const edgeCode = (u, v) => {
    const cu = Math.max(0, Math.min(cols - 1, u));
    const cv = Math.max(0, Math.min(rows - 1, v));
    if (v < 0) return edges.codes?.right?.[cu];
    if (u < 0) return edges.codes?.left?.[cv];
    if (v >= rows) return edges.codes?.nearLeft?.[cu];
    return edges.codes?.nearRight?.[cv];
  };
  const footOffset = typeof TILE_PROP_FOOT_OFFSET_Y === 'number' ? TILE_PROP_FOOT_OFFSET_Y : -40;
  // the map's own trees along each edge (four tiles in, a few either way): the ring starts as
  // wooded as the map is beside it and thickens from there - no line where the forest begins.
  // (Read when built: the map's trees growing later do not rebuild it.)
  const treesBeside = {};
  const strip = { right: [cols, (i, d) => [i, d]], left: [rows, (i, d) => [d, i]], nearLeft: [cols, (i, d) => [i, rows - 1 - d]], nearRight: [rows, (i, d) => [cols - 1 - d, i]] };
  for (const [side, [count, at]] of Object.entries(strip)) {
    const has = Array.from({ length: count }, (_, i) => {
      let found = 0;
      for (let d = 0; d < 4; d++) {
        const [vizCol, vizRow] = at(i, d);
        const { row, col } = backdropVisualToTile(vizCol, vizRow);
        const tree = typeof treeMap !== 'undefined' && typeof getTileId === 'function' ? treeMap.get(getTileId(row, col)) : null;
        found += tree ? Math.min(2, tree.count ?? 1) : 0;
      }
      return found / 4;
    });
    treesBeside[side] = has.map((_, i) => {
      let sum = 0;
      for (let j = i - 4; j <= i + 4; j++) sum += has[Math.max(0, Math.min(count - 1, j))];
      return Math.min(1, sum / 9);
    });
  }
  const besideAt = (u, v) => {
    const cu = Math.max(0, Math.min(cols - 1, u));
    const cv = Math.max(0, Math.min(rows - 1, v));
    const past = [[-v, treesBeside.right, cu], [-u, treesBeside.left, cv], [v - rows + 1, treesBeside.nearLeft, cu], [u - cols + 1, treesBeside.nearRight, cv]];
    past.sort((a, b) => b[0] - a[0]);
    return past[0][1][past[0][2]] ?? 0;
  };
  const chunks = new Map();
  const addPlace = (place, bounds) => {
    const id = `${Math.floor(place.u / LANDSCAPE_CHUNK_TILES)},${Math.floor(place.v / LANDSCAPE_CHUNK_TILES)}`;
    let chunk = chunks.get(id);
    if (!chunk) { chunk = { places: [], sprites: null, left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity, visible: false }; chunks.set(id, chunk); }
    chunk.places.push(place);
    chunk.left = Math.min(chunk.left, place.x - bounds.side);
    chunk.right = Math.max(chunk.right, place.x + bounds.side);
    chunk.top = Math.min(chunk.top, place.y - bounds.up);
    chunk.bottom = Math.max(chunk.bottom, place.y + 10);
  };

  // what each parcel of the ring is (landscape-scenery.js): forest, open grass, farmland, fish
  // ponds, a village or town, from what the map holds beside it toward what lies across that side
  const plan = typeof planLandscapeScenery === 'function' ? planLandscapeScenery({
    edges, cols, rows, ring, roadCells,
    landAt: (u, v) => getLandscapeLand(edges, cols, rows, u, v),
    codeAt: edgeCode,
    treesBeside: besideAt,
    edgeBuildings: readLandscapeEdgeBuildings(scene, cols, rows),
    scenery: getLandscapeSideScenery(cols, rows),
    fallbackTown: getLandscapeFallbackTownSources(scene),
    villageModels: {
      houses: LANDSCAPE_VILLAGE_HOUSES.map(findLandscapeHouseModel).filter(Boolean),
      halls: LANDSCAPE_VILLAGE_HALLS.map(findLandscapeHouseModel).filter(Boolean),
    },
  }) : null;
  // farmland and fish ponds on the ground (under the roads, the fog and the night's darkness)
  if (plan?.plots.length && ensureLandscapeFieldTextures(scene)) {
    const px = LANDSCAPE_FIELD_PX;
    const grass = scene.landscapeAverageColors?.landscape_ground || [110, 130, 80];
    const earth = grass.map((value, i) => Math.round(value + ([156, 146, 116][i] - value) * 0.6));
    const bundColor = (earth[0] << 16) | (earth[1] << 8) | earth[2];
    for (const plot of plan.plots) {
      const w = plot.u1 - plot.u0 - plot.inset * 2;
      const h = plot.v1 - plot.v0 - plot.inset * 2;
      if (w <= 0 || h <= 0) continue;
      const corners = [[plot.u0, plot.v0], [plot.u1, plot.v0], [plot.u0, plot.v1], [plot.u1, plot.v1]];
      const tints = (color, sheen = [1, 1, 1, 1]) => corners.map(([u, v], i) => {
        const k = shadeAt(u, v) * sheen[i];
        return (Math.round(((color >> 16) & 0xff) * k) << 16) | (Math.round(((color >> 8) & 0xff) * k) << 8) | Math.round((color & 0xff) * k);
      });
      if (plot.use === 'pond') {
        // its bund: a bank of bare earth round the water
        const bund = new Phaser.GameObjects.Image(scene, plot.u0 + 0.05, plot.v0 + 0.05, '__WHITE').setOrigin(0, 0)
          .setDisplaySize(plot.u1 - plot.u0 - 0.1, plot.v1 - plot.v0 - 0.1);
        bund.setTint(...tints(bundColor));
        ground.add(bund);
      }
      const image = new Phaser.GameObjects.Image(scene, plot.u0 + plot.inset, plot.v0 + plot.inset, `landscape_field_${plot.kind}_${plot.along}`)
        .setOrigin(0, 0).setScale(1 / px).setCrop(0, 0, w * px, h * px);
      // (a pond takes the sky's sheen at its far corner)
      image.setTint(...tints(0xffffff, plot.use === 'pond' ? [1, 0.92, 0.92, 0.84] : undefined));
      ground.add(image);
    }
  }
  // the villages' houses and the town carried on, at their lots' feet (the lowest tile)
  const textureKeys = new Set();
  const villageKeys = new Map();
  for (const building of plan?.buildings || []) {
    const top = screenOf(building.u, building.v);
    const size = building.size || 1;
    const x = top.x;
    const y = top.y + TILE_HEIGHT;
    // (sorted as the map sorts a lot: a bigger one a little further back)
    const sortY = y - Math.max(0, (size * 2 - 2) * (TILE_HEIGHT / 4)) - 1;
    if (building.type === 'town') {
      textureKeys.add(building.source.key);
      addPlace({ building: true, key: building.source.key, fit: building.source, x, y, sortY, far: true, u: building.u, v: building.v },
        { side: 60 * size + 40, up: building.source.rise + 20 });
    } else {
      textureKeys.add(building.model.key);
      villageKeys.set(building.model.key, building.model);
      addPlace({ building: true, model: building.model, x, y, sortY, far: building.far, u: building.u, v: building.v }, { side: 80, up: 160 });
    }
  }
  let treeCount = 0;
  if (kinds.length) {
    for (let u = -ring; u < cols + ring; u++) {
      for (let v = -ring; v < rows + ring; v++) {
        if (u >= 0 && u < cols && v >= 0 && v < rows) { v = rows - 1; continue; } // the map itself
        if (roadCells.has(`${u},${v}`) || getLandscapeLand(edges, cols, rows, u, v) < 0.6) continue;
        if (plan?.taken.has(`${u},${v}`)) continue; // a plot, a house or a building
        const outTiles = Math.max(-u, -v, u - cols + 1, v - rows + 1);
        const code = edgeCode(u, v);
        // as wooded as the map beside it at first, thickening to forest (thicker off hills); the
        // parcel's use thins it (open grass, villages, town)
        const beside = code === 'r' ? 0.05 : besideAt(u, v);
        const forest = code === 'h' ? 0.8 : 0.6;
        const t = Math.max(0, Math.min(1, (outTiles - 1) / (ring * 0.7)));
        const density = (beside + (forest - beside) * t * t * (3 - 2 * t)) * (plan?.treeFactor.get(`${u},${v}`) ?? 1);
        const count = landscapeHash(u, v, 1) < density ? (landscapeHash(u, v, 2) < density * 0.6 ? 2 : 1) : 0;
        for (let n = 0; n < count; n++) {
          const kind = pickKind(landscapeHash(u, v, 3 + n));
          const top = screenOf(u, v);
          addPlace({
            x: top.x + (landscapeHash(u, v, 5 + n) - 0.5) * 44,
            y: top.y + TILE_IMAGE_HEIGHT + footOffset + (landscapeHash(u, v, 7 + n) - 0.5) * 20,
            key: kind.tallKey, scale: 0.28 * (0.85 + landscapeHash(u, v, 9 + n) * 0.35), far: u < 0 || v < 0, u, v,
          }, { side: 40, up: 90 });
          treeCount += 1;
        }
      }
    }
  }

  // fog: over the far side under the terrain, over the near side in front of its trees; in quarter
  // steps out from the map (its smooth curve, near enough), whole along the edge
  const farFog = createLandscapeIsoContainer(scene, LANDSCAPE_FAR_FOG_DEPTH);
  const nearFog = createLandscapeIsoContainer(scene, LANDSCAPE_NEAR_FOG_DEPTH);
  containers.push(farFog, nearFog);
  const fogQuads = [];
  for (const region of regions) {
    const quarters = (from, to) => [0, 0.25, 0.5, 0.75, 1].map((t) => from + (to - from) * t);
    const uSteps = region.along === 'u' ? [region.u0, region.u1] : quarters(region.u0, region.u1);
    const vSteps = region.along === 'v' ? [region.v0, region.v1] : quarters(region.v0, region.v1);
    for (let i = 0; i < uSteps.length - 1; i++) {
      for (let j = 0; j < vSteps.length - 1; j++) {
        const [u0, u1, v0, v1] = [uSteps[i], uSteps[i + 1], vSteps[j], vSteps[j + 1]];
        const quad = new Phaser.GameObjects.Image(scene, u0, v0, '__WHITE').setOrigin(0, 0).setDisplaySize(u1 - u0, v1 - v0);
        quad.landscapeFogCorners = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]];
        quad.landscapeNearFog = !region.far;
        (region.far ? farFog : nearFog).add(quad);
        fogQuads.push(quad);
      }
    }
  }

  // night's extra darkness away from the lights, over the ring's ground, roads and far trees (the
  // near trees, over it, take it in their tint): along each edge in steps, out in two
  // (laid as night-remote-darkness.js lays the map's - its diamond sits a tile's side, 15 px, lower
  // than the tiles' top faces - so the two meet edge to edge, no lighter or darker seam between)
  const night = createLandscapeIsoContainer(scene, (typeof getWorldDepth === 'function' ? getWorldDepth('object') : 200000) + LANDSCAPE_NIGHT_DEPTH_OFFSET,
    TILE_IMAGE_HEIGHT - TILE_HEIGHT);
  containers.push(night);
  const nightQuads = [];
  // (laid 15 px low, the far line is reached 0.3 of a tile further out: 15 px across the 50 px a
  // tile's far edge drops)
  const reach = (value) => (value === -ring ? value - 0.3 : value);
  // a corner's lit share: the town and villages on the ring tiles round it
  const tileLit = (u, v) => LANDSCAPE_USE_LIT[plan?.useAt.get(`${u},${v}`)] ?? 0;
  const cornerLit = (u, v) => {
    let sum = 0;
    let count = 0;
    for (const [a, b] of [[u - 1, v - 1], [u, v - 1], [u - 1, v], [u, v]]) {
      if (!plan?.useAt.has(`${a},${b}`)) continue;
      sum += tileLit(a, b);
      count += 1;
    }
    return count ? sum / count : 0;
  };
  // (by parcel, but the ones against the map's edges a tile wide along it: there the ring meets the
  // map's own darkness, which changes tile by tile - a street's lamps light only the street)
  const nightRects = [];
  for (const parcel of typeof getLandscapeParcels === 'function' ? getLandscapeParcels(cols, rows, ring) : []) {
    const alongU = (parcel.v1 === 0 || parcel.v0 === rows) && parcel.u0 >= 0 && parcel.u1 <= cols;
    const alongV = (parcel.u1 === 0 || parcel.u0 === cols) && parcel.v0 >= 0 && parcel.v1 <= rows;
    if (!alongU && !alongV) { nightRects.push(parcel); continue; }
    const [from, to] = alongU ? [parcel.u0, parcel.u1] : [parcel.v0, parcel.v1];
    for (let a = from; a < to; a++) {
      nightRects.push(alongU ? { ...parcel, u0: a, u1: a + 1 } : { ...parcel, v0: a, v1: a + 1 });
    }
  }
  for (const parcel of nightRects) {
    const [u0, u1, v0, v1] = [reach(parcel.u0), parcel.u1, reach(parcel.v0), parcel.v1];
    const quad = new Phaser.GameObjects.Image(scene, u0, v0, '__WHITE').setOrigin(0, 0).setDisplaySize(u1 - u0, v1 - v0)
      .setTint(typeof NIGHT_REMOTE_DARKNESS_COLOR === 'number' ? NIGHT_REMOTE_DARKNESS_COLOR : 0x020713).setVisible(false);
    // (not setAlpha(0): a whole-object 0 marks it not to be drawn, and the four-corner alpha set
    // later does not lift that)
    quad.landscapeCorners = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]];
    quad.landscapeLit = [[parcel.u0, parcel.v0], [parcel.u1, parcel.v0], [parcel.u0, parcel.v1], [parcel.u1, parcel.v1]].map(([u, v]) => cornerLit(u, v));
    night.add(quad);
    nightQuads.push(quad);
  }

  const landscape = {
    containers, chunks, farTrees, nearTrees, farBuildings, roadContainer: roads, lipRoadContainer: lipRoads, farBuildingSprites: [], farBuildingsDirty: false, trees: treeCount, roads: roadTiles.length, fogQuads, nightQuads, cols, rows,
    viewKey: '', nightTint: undefined, fogKey: '', remoteKey: '',
    parcels: plan?.counts || null, plots: plan?.plots.length || 0, buildings: plan?.buildings.length || 0, textureKeys,
    townSprites: [], tileLit, railTiles, rails: 0,
  };
  scene.regionalLandscape = landscape;
  placeLandscapeRails(scene, landscape);
  // the village art the browser has not fetched yet (the desktop has it all): the houses join their
  // chunks when it comes in
  villageKeys.forEach((model, key) => {
    if (scene.textures.exists(key) || typeof requestZoneModelTexture !== 'function') return;
    requestZoneModelTexture(scene, model, (loaded) => { if (loaded) addLandscapeWaitingSprites(scene, landscape); });
  });
  if (typeof scheduleMapEdgeSkirtRedraw === 'function') scheduleMapEdgeSkirtRedraw(scene); // grass slopes now
  return landscape;
}

// Each lighting tick, with the backdrop: shown only with the sky in view; tree chunks in view; the
// fog's colour and thickness by the hour and weather; the near trees' night tint.
function updateRegionalLandscape(scene, showing, timeMinutes, lightingOn = true) {
  const landscape = scene?.regionalLandscape;
  if (!landscape) return;
  landscape.containers.forEach((container) => container.setVisible(showing));
  if (!showing) return;
  const view = scene.cameras?.main?.worldView;
  const viewKey = view ? `${Math.round(view.x)},${Math.round(view.y)},${Math.round(view.width)},${Math.round(view.height)}` : '';
  // night's extra darkness away from the lights: the quads over the ring, and in the near trees' tint
  const extra = lightingOn ? (scene.nightRemoteExtraAlpha || 0) : 0;
  const remoteKey = `${extra.toFixed(3)}|${extra > 0 ? (scene.__nightRemoteField?.field?.length ?? 0) : 0}|${scene.__nightRemoteField ? 1 : 0}`;
  const remoteChanged = remoteKey !== landscape.remoteKey || (extra > 0 && landscape.remoteField !== scene.__nightRemoteField);
  if (remoteChanged) {
    landscape.remoteKey = remoteKey;
    landscape.remoteField = scene.__nightRemoteField;
    for (const quad of landscape.nightQuads) {
      quad.setAlpha(...quad.landscapeCorners.map(([u, v], i) => (extra > 0 ? getLandscapeRemoteDim(scene, landscape.cols, landscape.rows, u, v, quad.landscapeLit?.[i] ?? 0) : 0)));
      quad.setVisible(extra > 0);
    }
  }
  const baseTint = lightingOn ? scene.__nightPropTint : null;
  const nightTint = extra > 0 ? `${baseTint}|${remoteKey}` : baseTint;
  const tintChanged = nightTint !== landscape.nightTint;
  if (viewKey !== landscape.viewKey || tintChanged) {
    landscape.viewKey = viewKey;
    landscape.nightTint = nightTint;
    landscape.chunks.forEach((chunk) => {
      const visible = !view || (chunk.right >= view.x - 50 && chunk.left <= view.right + 50 && chunk.bottom >= view.y - 50 && chunk.top <= view.bottom + 50);
      if (visible === chunk.visible && !(visible && tintChanged)) return;
      if (visible !== chunk.visible) landscape.farBuildingsDirty = true; // (what showed again is brought up to date)
      chunk.visible = visible;
      if (visible && !chunk.sprites) createLandscapeChunkSprites(scene, landscape, chunk);
      (chunk.sprites || []).forEach((sprite) => {
        sprite.setVisible(visible);
        // the near trees stand over the ground's night pass: they take the map's trees' tint, and
        // the countryside's extra darkness where they stand
        if (visible && sprite.landscapeNear && sprite.landscapeTint !== nightTint) {
          sprite.landscapeTint = nightTint;
          const remote = extra > 0 ? getLandscapeRemoteDim(scene, landscape.cols, landscape.rows, ...sprite.landscapeTile, landscape.tileLit?.(...sprite.landscapeTile) ?? 0) : 0;
          if ((baseTint === null || baseTint === undefined) && remote <= 0.004) sprite.clearTint();
          else sprite.setTint(typeof scaleNightTint === 'function' ? scaleNightTint(baseTint ?? 0xffffff, 1 - remote) : (baseTint ?? 0xffffff));
        }
      });
    });
  }
  // the town wears its map buildings' art (night, day), checked every tick: night art let go this
  // tick (day-night-lighting.js trims it) must not be drawn
  for (const sprite of landscape.townSprites) {
    if (sprite.visible && syncLandscapeTownSprite(scene, sprite)) landscape.farBuildingsDirty = true;
  }
  // the fog: the horizon's colour, thicker in worse weather; the near fog sits over the ground's
  // night pass, so it takes that darkening itself to meet the darkened haze beyond the ring
  const tier = lightingOn && typeof getCloudDensityTier === 'function' ? getCloudDensityTier() : 'minimal';
  const sky = typeof getSkyVisualState === 'function' ? getSkyVisualState(lightingOn ? timeMinutes : 12 * 60, tier) : { horizon: 0xc4d7da };
  const groundNight = lightingOn ? (scene.groundNightOverlay?.alpha ?? 0) : 0;
  const fogKey = `${sky.horizon}|${tier}|${groundNight.toFixed(3)}`;
  const farEnd = LANDSCAPE_FAR_FOG[tier] ?? LANDSCAPE_FAR_FOG.minimal;
  const rise = LANDSCAPE_FOG_RISE[tier] ?? 1;
  const buildingsKey = `${fogKey}|${remoteKey}`;
  if (landscape.farBuildingsDirty || buildingsKey !== landscape.farBuildingsKey) {
    landscape.farBuildingsDirty = false;
    landscape.farBuildingsKey = buildingsKey;
    updateLandscapeFarBuildings(scene, landscape, { horizon: sky.horizon, farEnd, rise, groundNight, extra });
  }
  if (fogKey === landscape.fogKey) return;
  landscape.fogKey = fogKey;
  const nearColor = backdropMixColor(sky.horizon, 0x020713, groundNight);
  for (const quad of landscape.fogQuads) {
    quad.setTint(quad.landscapeNearFog ? nearColor : sky.horizon);
    const [tl, tr, bl, br] = quad.landscapeFogCorners.map(([u, v]) => getLandscapeFog(landscape.cols, landscape.rows, u, v, farEnd, rise));
    quad.setAlpha(tl, tr, bl, br);
  }
}
