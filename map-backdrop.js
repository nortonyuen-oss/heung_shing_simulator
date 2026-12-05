// ── Scenery behind the map's far edges (Norton 2026-12-05, after v6.3.0) ─────────────────────────
// The map used to end in a clean cut against the sky. Behind its two far edges (the ones running up
// to the top corner on screen, whichever way the map is turned) now stand Norton's painted strips
// (scripts/prepare-backdrop-assets.py → UI/backdrops/): far mountains along the whole edge, a calm
// coast where the edge meets the sea, forested hills with pylons and a near canopy where it meets
// land, and in the harbour districts the Victoria Harbour skyline (a night picture fading in after
// dark) on the longest stretch of sea. The near-side edges keep their earth sides: nothing stands
// in front of the map.
//
// How it stays cheap:
//  - each edge is one container drawn through a vertical shear (y += ±x/2, the edge's slope), so a
//    side-on strip lies along the diagonal edge with trees, pylons and towers still upright; the
//    shear costs nothing - the strips are ordinary quads, cropped where the land/sea mix changes;
//  - depth by height: each layer stands higher up the screen the further away it is, its foot
//    behind the layer in front;
//  - pictures are halved (about 2 MB for a land edge, 4.8 MB with everything) and loaded only when
//    an edge first comes into view; nothing is drawn while the map fills the view (isSkyInView);
//  - land or sea is read once from the edge tiles and rebuilt only when they, the map's size, its
//    turn or its offset change.
// Since the 區域景觀延伸 (regional-landscape.js) the strips stand on the far side of the decorative
// ring of land and sea around the map, LANDSCAPE_RING_TILES out from it, and the sky follows the
// iso world: above those far lines (a "^" over the top corner) the sky runs from the horizon's
// colour up to the zenith's, its cloud drifting in bands along them behind the mountains; below
// them - where the ring fades out - the haze of the horizon's colour. Nothing is square to the screen.
// Colour: under the terrain, so the ground's night pass darkens them with the map; fogged in the
// sky's horizon colour like the ring before them (more for the further layers; gold, coral at
// sunset; thicker in rain and typhoons, the far range fading into the mist). Canvas mode and the 香港全境 world (its own far terrain) have none.

const BACKDROP_DEPTH = -50; // over the sky (-2000002), its cloud, stars and moon; under the terrain (0+)
const BACKDROP_SKY_DEPTH = -150; // the iso sky: under the stars (-100) and moon (-99)
// How far the decorative ring runs out from the map on every side (regional-landscape.js), in tiles.
const LANDSCAPE_RING_TILES = 16;
const BACKDROP_SAMPLE_TILES = 12; // alpha changes along an edge at most this often
const BACKDROP_CORNER_FADE_TILES = 24; // the strips fade out before the side corners
const BACKDROP_BOTTOM_OVERLAP = 12; // world px below the edge line, hidden behind the edge tiles
const BACKDROP_SKYLINE_MIN_SEA_TILES = 40;
// The sky's cloud sheet (day-night-lighting.js) laid along each far edge behind the mountains, so
// its streaks run with the edge like everything else here instead of square to the screen: one
// TileSprite per edge, kept small (Phaser gives a TileSprite a canvas of its own size) and scaled
// up; worldScale is world px per cloud-sheet px, height how far up the sky it reaches (thinning to
// nothing), extend how far past the side corner it runs.
const BACKDROP_CLOUD = Object.freeze({ worldScale: 4, height: 2400, extend: 4000, objectScale: 16 });
// The sky's gradient too: while the backdrop shows, the screen's own gradient turns to the horizon's
// one colour (the haze below the far lines) and over each far line the zenith's colour fades in
// over `fade` world px, solid above that for `reach`; both run on far past the side corners.
const BACKDROP_SKY = Object.freeze({ fade: 2000, reach: 60000, extend: 60000 });

// Back to front. width/height: the texture (UI/backdrops); scale: world px per texture px; lift:
// world px its foot stands above the edge line - further away is higher up the screen, its foot
// hidden behind the nearer layer (the far range sits lower behind sea, at the coast's horizon);
// along: where on the edge it stands; depthFog: how much further into the haze it stands than the
// ring's far line (0 there .. 1 all haze) - every layer is fogged as the ground is (a copy of it in
// the haze's colour over it, regional-landscape.js's fog at the far line plus this), so nothing
// steps from dark to light: it all grades into the haze, more in worse weather.
const BACKDROP_LAYERS = Object.freeze([
  { id: 'farLand', key: 'backdrop_far', path: 'UI/backdrops/far-mountains.webp', width: 1086, height: 154, scale: 2.8, lift: 260, along: 'land', depthFog: 0.3 },
  { id: 'farSea', key: 'backdrop_far', path: 'UI/backdrops/far-mountains.webp', width: 1086, height: 154, scale: 2.8, lift: 70, along: 'sea', depthFog: 0.34 },
  { id: 'coast', key: 'backdrop_coast', path: 'UI/backdrops/coast.webp', width: 2172, height: 81, scale: 2, lift: 0, along: 'sea', depthFog: 0.06 },
  { id: 'harbour', key: 'backdrop_harbour', path: 'UI/backdrops/harbour-day.webp', width: 1086, height: 276, scale: 2, lift: 0, along: 'skyline', depthFog: 0.1 },
  { id: 'harbourNight', key: 'backdrop_harbour_night', path: 'UI/backdrops/harbour-night.webp', width: 1086, height: 276, scale: 2, lift: 0, along: 'skyline', night: true, depthFog: 0.1 },
  { id: 'mid', key: 'backdrop_mid', path: 'UI/backdrops/mid-hills.webp', width: 2172, height: 167, scale: 2.2, lift: 120, along: 'land', depthFog: 0.14 },
  { id: 'near', key: 'backdrop_near', path: 'UI/backdrops/near-canopy.webp', width: 1086, height: 154, scale: 1.5, lift: 0, along: 'land', depthFog: 0 },
]);
// Districts across the water from (or on) Victoria Harbour: their sea edge shows the skyline.
const BACKDROP_SKYLINE_DISTRICTS = new Set([
  'victoria-harbour', 'yau-tsim-mong', 'wan-chai', 'central-western', 'eastern', 'kowloon-city', 'kwun-tong',
]);

function backdropMixColor(from, to, amount) {
  const t = Math.max(0, Math.min(1, amount));
  const channel = (shift) => Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function backdropSmoothStep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// The map's on-screen width and height in tiles at its current turn (isoToScreen's vizCol/vizRow).
function getBackdropVisualSize() {
  const turned = (typeof mapRotation === 'number' ? mapRotation : 0) % 2 === 1;
  return { cols: turned ? MAP_HEIGHT : MAP_WIDTH, rows: turned ? MAP_WIDTH : MAP_HEIGHT };
}

// The map tile shown at visual (vizCol, vizRow): isoToScreen's turn, inverted.
function backdropVisualToTile(vizCol, vizRow) {
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  if (rotation === 1) return { row: MAP_HEIGHT - 1 - vizCol, col: vizRow };
  if (rotation === 2) return { row: MAP_HEIGHT - 1 - vizRow, col: MAP_WIDTH - 1 - vizCol };
  if (rotation === 3) return { row: vizCol, col: MAP_WIDTH - 1 - vizRow };
  return { row: vizRow, col: vizCol };
}

// For each edge of the map as drawn, tile by tile: 1 where it is land, 0 sea (the edge tile and the
// two inside it). 'right' (far) runs along vizRow 0 and 'left' (far) along vizCol 0, both outward
// from the top corner; 'nearLeft' along the last vizRow and 'nearRight' along the last vizCol, from
// their far ends. codes: one letter a tile for the edge tile itself - s sea, r a road running off
// the map (區外連線), h hill, l other land - so a rebuild follows any of them changing.
function readBackdropEdges() {
  const { cols, rows } = getBackdropVisualSize();
  const terrainAt = (vizCol, vizRow) => {
    const { row, col } = backdropVisualToTile(vizCol, vizRow);
    return { row, col, terrain: mapData?.[row]?.[col] };
  };
  const isLand = (vizCol, vizRow) => {
    const { terrain } = terrainAt(vizCol, vizRow);
    return terrain === undefined || terrain !== WATER ? 1 : 0;
  };
  const codeAt = (vizCol, vizRow) => {
    const { row, col, terrain } = terrainAt(vizCol, vizRow);
    if (terrain === WATER) return 's';
    if (typeof ROAD !== 'undefined' && terrain === ROAD && typeof getRoadEdgeExitSide === 'function' && getRoadEdgeExitSide(row, col)) return 'r';
    return typeof HILL !== 'undefined' && terrain === HILL ? 'h' : 'l';
  };
  const read = (count, at) => Array.from({ length: count }, (_, i) => {
    let land = 0;
    for (let depth = 0; depth < 3; depth++) land += at(i, depth);
    return land / 3;
  });
  const codes = (count, at) => Array.from({ length: count }, (_, i) => at(i)).join('');
  // how dark the map draws the edge tile (main.js applyTileVisualStyle: higher hills darker)
  const shadeAt = (vizCol, vizRow) => {
    const { row, col } = terrainAt(vizCol, vizRow);
    const height = typeof getTileHeight === 'function' ? getTileHeight(row, col) : 0;
    if (!height || typeof getTileKey !== 'function' || !String(getTileKey(row, col) || '').startsWith('hill_')) return 1;
    return Math.max(0, 1 - height * 0.08);
  };
  const shades = (count, at) => Array.from({ length: count }, (_, i) => at(i));
  return {
    right: read(cols, (i, depth) => isLand(i, depth)),
    left: read(rows, (i, depth) => isLand(depth, i)),
    nearLeft: read(cols, (i, depth) => isLand(i, rows - 1 - depth)),
    nearRight: read(rows, (i, depth) => isLand(cols - 1 - depth, i)),
    shades: {
      right: shades(cols, (i) => shadeAt(i, 0)),
      left: shades(rows, (i) => shadeAt(0, i)),
      nearLeft: shades(cols, (i) => shadeAt(i, rows - 1)),
      nearRight: shades(rows, (i) => shadeAt(cols - 1, i)),
    },
    codes: {
      right: codes(cols, (i) => codeAt(i, 0)),
      left: codes(rows, (i) => codeAt(0, i)),
      nearLeft: codes(cols, (i) => codeAt(i, rows - 1)),
      nearRight: codes(rows, (i) => codeAt(cols - 1, i)),
    },
  };
}

// A far edge run on past both its ends by the ring: the corner tiles' land or sea repeated, so the
// strips standing on the ring's far line read the same as the map's edge they face.
function padBackdropEdge(edge, ring = LANDSCAPE_RING_TILES) {
  if (!edge.length) return edge;
  return [...Array(ring).fill(edge[0]), ...edge, ...Array(ring).fill(edge[edge.length - 1])];
}

// The ring's top corner (its far lines meet there): the map's top corner, ring tiles further up.
function getLandscapeTopCorner(scene, ring = LANDSCAPE_RING_TILES) {
  return { x: ORIGIN_X + (scene.offsetX || 0), y: (scene.offsetY || 0) - TILE_IMAGE_HEIGHT - ring * TILE_HEIGHT };
}

// 0..1 land along an edge at tile position s (smoothed over the sample spacing either side).
function backdropLandAt(edge, s) {
  const reach = BACKDROP_SAMPLE_TILES / 2;
  let sum = 0;
  let count = 0;
  for (let i = Math.floor(s - reach); i <= Math.ceil(s + reach); i++) {
    const clamped = Math.max(0, Math.min(edge.length - 1, i));
    sum += edge[clamped];
    count += 1;
  }
  return backdropSmoothStep(0.3, 0.7, count ? sum / count : 1);
}

// The longest run of sea along either far edge, in tiles: { side, start, end } or null.
function findBackdropSkylineRun(edges) {
  let best = null;
  for (const side of ['right', 'left']) {
    const edge = edges[side];
    let start = -1;
    for (let i = 0; i <= edge.length; i++) {
      const sea = i < edge.length && edge[i] < 0.5;
      if (sea && start < 0) start = i;
      if (!sea && start >= 0) {
        if (!best || i - start > best.end - best.start) best = { side, start, end: i };
        start = -1;
      }
    }
  }
  return best && best.end - best.start >= BACKDROP_SKYLINE_MIN_SEA_TILES ? best : null;
}

function isMapBackdropAvailable(scene) {
  if (scene?.sys?.game?.renderer?.type !== Phaser.WEBGL) return false;
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) return false;
  return typeof mapData !== 'undefined' && Array.isArray(mapData) && MAP_WIDTH > 0 && MAP_HEIGHT > 0;
}

function getBackdropSignature(scene, edges) {
  const district = typeof city !== 'undefined' ? city?.districtProfileId || '' : '';
  const pack = (edge) => edge.map((v) => (v >= 0.5 ? 1 : 0)).join('');
  return [MAP_WIDTH, MAP_HEIGHT, mapRotation, scene.offsetX, scene.offsetY, district, pack(edges.right), pack(edges.left),
    pack(edges.nearLeft), pack(edges.nearRight), ...Object.values(edges.codes || {}),
    ...Object.values(edges.shades || {}).map((list) => list.map((v) => Math.round(v * 12).toString(16)).join('')),
    // what lies across each side and the buildings beside the far edges (landscape-scenery.js)
    typeof getLandscapeSceneryKey === 'function' ? getLandscapeSceneryKey(scene) : '',
    // where rail runs off the map (regional-landscape.js carries it on)
    typeof getLandscapeRailTiles === 'function' ? getLandscapeRailTiles(getBackdropVisualSize().cols, getBackdropVisualSize().rows, 1).map((tile) => `${tile.u},${tile.v}`).join(';') : ''].join('|');
}

// The layers this map needs, loaded once (and kept: they are small).
function requestBackdropTextures(scene, layers) {
  const missing = [...new Map(layers.map((layer) => [layer.key, layer])).values()]
    .filter((layer) => !scene.textures.exists(layer.key));
  if (!missing.length) return true;
  if (scene.mapBackdropLoading) return false;
  scene.mapBackdropLoading = true;
  const start = () => {
    if (scene.load.isLoading()) { scene.load.once('complete', start); return; }
    missing.forEach((layer) => scene.load.image(layer.key, layer.path));
    scene.load.once('complete', () => { scene.mapBackdropLoading = false; scene.mapBackdropSignature = ''; });
    scene.load.start();
  };
  start();
  return false;
}

// One far edge: a container whose children are laid out side-on (x along the edge from the top
// corner, y up from the edge line) and drawn through the edge's shear.
function createBackdropEdgeContainer(scene, slope, depth = BACKDROP_DEPTH) {
  const container = scene.add.container(0, 0).setDepth(depth);
  container.vehicleTrackerUiOverlay = true; // never in a vehicle tracker's little camera
  container.backdropMatrix = new Phaser.GameObjects.Components.TransformMatrix(1, slope, 0, 1, 0, 0);
  const render = container.renderWebGL;
  container.renderWebGL = (renderer, src, camera) => render.call(container, renderer, src, camera, container.backdropMatrix);
  return container;
}

function destroyMapBackdrop(scene) {
  scene.mapBackdrop?.containers.forEach((container) => container.destroy());
  scene.mapBackdrop = null;
  if (typeof destroyRegionalLandscape === 'function') destroyRegionalLandscape(scene);
}

// Lays one layer along [from, to] tiles of an edge (s outward from the top corner), as repeats of
// its picture cut wherever alpha(s) is sampled, so the alpha follows land and sea and the fades.
function addBackdropStrip(scene, container, layer, sideSign, from, to, alphaAt, images, repeatFrom = 0) {
  const half = TILE_WIDTH / 2;
  const width = layer.width * layer.scale;
  const step = BACKDROP_SAMPLE_TILES * half;
  for (let a = from * half; a < to * half - 0.5;) {
    const copy = Math.floor((a - repeatFrom) / width);
    const copyStart = repeatFrom + copy * width;
    const b = Math.min(to * half, copyStart + width, (Math.floor(a / step) + 1) * step);
    const alphaA = alphaAt(a / half);
    const alphaB = alphaAt(b / half);
    if (alphaA > 0.01 || alphaB > 0.01) {
      // right edge: s runs left to right; left edge: s runs right to left from the top corner
      const x0 = sideSign > 0 ? a : -b;
      const left = sideSign > 0 ? alphaA : alphaB;
      const right = sideSign > 0 ? alphaB : alphaA;
      // the picture's column at x0: left edge repeats mirror the right edge's about the corner
      const offset = sideSign > 0 ? (a - copyStart) : (width - (b - copyStart));
      const image = new Phaser.GameObjects.Image(scene, x0 - offset, BACKDROP_BOTTOM_OVERLAP - layer.lift, layer.key)
        .setOrigin(0, 1).setScale(layer.scale);
      image.setCrop(offset / layer.scale, 0, (b - a) / layer.scale, layer.height);
      image.backdropAlpha = [left, right];
      image.backdropLayer = layer;
      // its fog: the same piece in the haze's one colour over it, as thick as its distance says
      const fog = new Phaser.GameObjects.Image(scene, image.x, image.y, layer.key).setOrigin(0, 1).setScale(layer.scale);
      fog.setCrop(offset / layer.scale, 0, (b - a) / layer.scale, layer.height);
      image.backdropFog = fog;
      container.add(image);
      container.add(fog);
      images.push(image);
    }
    a = b;
  }
}

function buildMapBackdrop(scene, mapEdges, signature) {
  destroyMapBackdrop(scene);
  // the strips stand on the ring's far lines, which run on past the map's corners by the ring
  const edges = { right: padBackdropEdge(mapEdges.right), left: padBackdropEdge(mapEdges.left) };
  const district = typeof city !== 'undefined' ? city?.districtProfileId || '' : '';
  const skyline = BACKDROP_SKYLINE_DISTRICTS.has(district) ? findBackdropSkylineRun(edges) : null;
  const hasSea = edges.right.some((v) => v < 0.5) || edges.left.some((v) => v < 0.5);
  const hasLand = edges.right.some((v) => v >= 0.5) || edges.left.some((v) => v >= 0.5);
  const wanted = BACKDROP_LAYERS.filter((layer) => (layer.along === 'sea' && hasSea) || (layer.along === 'land' && hasLand) || (layer.along === 'skyline' && skyline));
  if (!requestBackdropTextures(scene, wanted)) return false;

  const corner = getLandscapeTopCorner(scene);
  const images = [];
  const containers = [];
  const clouds = [];
  const skies = [];
  for (const side of ['right', 'left']) {
    const edge = edges[side];
    const sideSign = side === 'right' ? 1 : -1;
    const slope = sideSign * (TILE_HEIGHT / TILE_WIDTH);
    // the sky over this far line, under the stars: the zenith fading in upward, then solid
    const skyContainer = createBackdropEdgeContainer(scene, slope, BACKDROP_SKY_DEPTH);
    skyContainer.backdropMatrix.tx = corner.x;
    skyContainer.backdropMatrix.ty = corner.y;
    containers.push(skyContainer);
    const span = edge.length * (TILE_WIDTH / 2) + BACKDROP_SKY.extend;
    for (const solid of [false, true]) {
      const sky = new Phaser.GameObjects.Image(scene, sideSign > 0 ? 0 : -span, solid ? -BACKDROP_SKY.fade + 1 : 0, '__WHITE')
        .setOrigin(0, 1).setDisplaySize(span, solid ? BACKDROP_SKY.reach : BACKDROP_SKY.fade);
      sky.backdropSkySolid = solid;
      skyContainer.add(sky);
      skies.push(sky);
    }
    const container = createBackdropEdgeContainer(scene, slope);
    container.backdropMatrix.tx = corner.x;
    container.backdropMatrix.ty = corner.y;
    containers.push(container);
    const length = edge.length;
    const fade = (s) => backdropSmoothStep(length, length - BACKDROP_CORNER_FADE_TILES, s);
    if (scene.textures.exists('fx_sky_clouds')) {
      const { objectScale, worldScale, height, extend } = BACKDROP_CLOUD;
      const span = length * (TILE_WIDTH / 2) + extend;
      const start = sideSign > 0 ? 0 : -span;
      const band = new Phaser.GameObjects.TileSprite(scene, start, BACKDROP_BOTTOM_OVERLAP, span / objectScale, height / objectScale, 'fx_sky_clouds')
        .setOrigin(0, 1).setScale(objectScale).setTileScale(worldScale / objectScale);
      band.backdropCloudStart = start;
      container.add(band);
      clouds.push(band);
    }
    for (const layer of wanted) {
      if (layer.along === 'sea') addBackdropStrip(scene, container, layer, sideSign, 0, length, (s) => fade(s) * (1 - backdropLandAt(edge, s)), images);
      else if (layer.along === 'land') addBackdropStrip(scene, container, layer, sideSign, 0, length, (s) => fade(s) * backdropLandAt(edge, s), images);
      else if (layer.along === 'skyline' && skyline.side === side) {
        const tiles = (layer.width * layer.scale) / (TILE_WIDTH / 2);
        const centre = (skyline.start + skyline.end) / 2;
        const start = Math.max(0, centre - tiles / 2);
        const end = Math.min(length, start + tiles);
        const ends = tiles * 0.12;
        const alpha = (s) => fade(s) * backdropSmoothStep(start, start + ends, s) * backdropSmoothStep(end, end - ends, s);
        addBackdropStrip(scene, container, layer, sideSign, start, end, alpha, images, start * (TILE_WIDTH / 2));
      }
    }
  }
  scene.mapBackdrop = { signature, containers, images, clouds, skies, skyline: !!skyline };
  scene.mapBackdropSignature = signature;
  if (typeof buildRegionalLandscape === 'function') buildRegionalLandscape(scene, mapEdges);
  return true;
}

// Each lighting tick: build or rebuild when the map changed, show only with sky in view, colour by
// the hour and weather.
function updateMapBackdrop(scene, timeMinutes, nightAlpha = 0, lightingOn = true) {
  if (!isMapBackdropAvailable(scene)) { if (scene?.mapBackdrop) destroyMapBackdrop(scene); return; }
  const showing = typeof isSkyInView !== 'function' || isSkyInView(scene);
  if (!showing && !scene.mapBackdrop) return;
  const now = Date.now();
  if (!scene.mapBackdrop || now - (scene.mapBackdropCheckedAt || 0) > 1000) {
    scene.mapBackdropCheckedAt = now;
    const edges = readBackdropEdges();
    const signature = getBackdropSignature(scene, edges);
    if (signature !== scene.mapBackdropSignature && showing) buildMapBackdrop(scene, edges, signature);
  }
  const backdrop = scene.mapBackdrop;
  if (!backdrop) return;
  backdrop.containers.forEach((container) => container.setVisible(showing));
  if (typeof updateRegionalLandscape === 'function') updateRegionalLandscape(scene, showing, timeMinutes, lightingOn);
  if (!showing) return;
  const tier = lightingOn && typeof getCloudDensityTier === 'function' ? getCloudDensityTier() : 'minimal';
  const night = lightingOn ? Math.max(0, Math.min(1, (nightAlpha / 0.54) * 1.25)) : 0;
  const haze = typeof getSkyVisualState === 'function' ? getSkyVisualState(lightingOn ? timeMinutes : 12 * 60, tier).horizon : 0xc4d7da;
  const farLineFog = typeof LANDSCAPE_FAR_FOG !== 'undefined' ? (LANDSCAPE_FAR_FOG[tier] ?? LANDSCAPE_FAR_FOG.minimal) : 0.3;
  // at night the countryside goes darker still away from the city's lights (night-remote-darkness.js):
  // the scenery is all countryside, so it takes the whole of that, as the ring's outer tiles do
  const remote = lightingOn ? Math.max(0, Math.min(1, scene.nightRemoteExtraAlpha || 0)) : 0;
  const shade = (color) => (remote > 0 ? backdropMixColor(color, 0x000000, remote) : color);
  const dimmed = shade(0xffffff);
  // the cloud: along the edges here, so not square to the screen as well
  const sky = lightingOn && typeof getSkyVisualState === 'function' ? getSkyVisualState(timeMinutes, tier) : null;
  if (sky) {
    scene.skyClouds?.setVisible(false);
    scene.skyGradient?.setTint(sky.horizon); // the haze below the far lines
  }
  for (const image of backdrop.skies) {
    image.setVisible(!!sky);
    if (!sky) continue;
    image.setTint(sky.zenith);
    if (image.backdropSkySolid) image.setAlpha(1);
    else image.setAlpha(1, 1, 0, 0);
  }
  const sheetWidth = typeof SKY_CLOUD_SHEET !== 'undefined' ? SKY_CLOUD_SHEET.width : 512;
  const drift = sky ? ((Date.now() / 1000) * (typeof SKY_CLOUD_SHEET !== 'undefined' ? SKY_CLOUD_SHEET.driftPxPerSecond : 5) * sky.drift) % sheetWidth : 0;
  for (const band of backdrop.clouds) {
    band.setVisible(!!sky);
    if (!sky) continue;
    // one phase for both edges, so their cloud meets at the top corner; drifting along the edge
    band.tilePositionX = -drift + band.backdropCloudStart / BACKDROP_CLOUD.worldScale;
    band.setTint(sky.cloud);
    band.setAlpha(0, 0, sky.cover, sky.cover);
  }
  for (const image of backdrop.images) {
    const layer = image.backdropLayer;
    const strength = layer.night ? night : 1;
    const [left, right] = image.backdropAlpha;
    image.setAlpha(left * strength, right * strength, left * strength, right * strength);
    image.setTint(dimmed);
    const fog = (farLineFog + (1 - farLineFog) * layer.depthFog) * strength;
    image.backdropFog.setTintFill(shade(haze));
    image.backdropFog.setAlpha(left * fog, right * fog, left * fog, right * fog);
  }
}
