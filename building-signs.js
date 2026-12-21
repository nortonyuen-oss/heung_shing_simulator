// 霓虹招牌: 80年代 Nathan Road signs on the old commercial walk-ups (Norton 2026-12-21: 招牌要最後讓
// 舊式商業街區有80年代香港風味; 請參考網路上就彌敦道既相). Read off old photos of 彌敦道 (Gwulo: 1960s
// 旺角, August 1980 by the Mirador Mansion): most signs stick out over the pavement at right angles,
// stacked floor over floor up the front, from the first floor to near the roof; a long flat board or two
// rides along the wall; the corner blocks carry the most; at night the whole street is lit.
//
// Not baked into the buildings: sprites over them, laid out per building (seeded by its lot, so a block
// keeps its signs), only on the walls that face a road - and, past a back corner, over a road behind it,
// so a block shows signs whichever way the map is turned. Laid out again when a road or the turn
// changes. Every sign is a frame of one sheet a state (neonSigns.png by day, _lit after dark;
// scripts/source-art/neonSigns/prep.py), so a street of them draws in one batch between the buildings.

// screen px at zoom 1 for a px of Norton's original sign pictures (a 930-px blade is some 51 px: two to
// three floors of a walk-up; at 0.04 the street read as a few tidy signs, not 彌敦道)
const BUILDING_SIGN_SCREEN_PX = 0.055;
const BUILDING_SIGN_TICK_MS = 500;
const BUILDING_SIGN_TEXTURE_KEY = 'building_signs';
const BUILDING_SIGN_LIT_TEXTURE_KEY = 'building_signs_lit';

// The walk-ups that take signs, by their pictures' file names (1-03-L wears a street of its own already).
// In px of the model's picture: the base corners L (left), FL / FR (the front corner, as the left wall
// ends and the right wall starts: two points on a cut corner), R (right); wall = the lowest a sign's
// bottom and the highest its top may reach, in px over the base: from the shopfront's top to the top of
// the third floor (Norton 2026-12-21: 招牌最多在3樓; measured off each picture's floors);
// left / right = the stretch of each front wall (0 at its left end) the signs may use, null for none -
// clear of the signs painted on it.
const BUILDING_SIGN_SLOTS = Object.freeze({
  'commercialBuilding1-06-L': { L: [338, 872], FL: [512, 957], FR: [512, 957], R: [686, 870], wall: [100, 250] },
  'commercialBuilding1-07-L': { L: [318, 838], FL: [505, 930], FR: [520, 930], R: [718, 832], wall: [115, 300] },
  // (押 is painted near its right corner)
  'commercialBuilding1-08-L': { L: [132, 905], FL: [258, 965], FR: [258, 965], R: [380, 905], wall: [135, 405], right: [0.1, 0.6] },
  'commercialBuilding1-09-M': { L: [330, 845], FL: [512, 928], FR: [512, 928], R: [695, 842], wall: [130, 296] },
  // (賓館 boards painted up its left wall)
  'commercialBuilding1-10-M': { L: [126, 885], FL: [256, 955], FR: [256, 955], R: [386, 885], wall: [105, 242], left: null },
  // (its own 酒樓 sign by the front corner)
  'commercialBuilding1-11-M': { L: [302, 862], FL: [505, 958], FR: [520, 958], R: [716, 862], wall: [90, 330], right: [0.45, 0.94] },
  'commercialBuilding1-12-M': { L: [94, 880], FL: [256, 960], FR: [256, 960], R: [416, 880], wall: [175, 322] },
});
const BUILDING_SIGN_WALL_RANGE = Object.freeze([0.06, 0.94]);
// past a back corner: how far along the back wall (from the corner) the sign meets it
const BUILDING_SIGN_BACK_RANGE = Object.freeze([0.08, 0.3]);
// the most of a sign another of the same building may hide, as drawn (Norton 2026-12-21, 執執啲細節位:
// a 戲院 board over the 百貨公司 one, 麻雀館 over 茶餐廳 over 戲院 read as a heap, not a street)
const BUILDING_SIGN_MAX_COVER = 0.3;
// a sign too tall for a low walk-up's band, or too long for its wall, is drawn smaller to fit, down to this much of its size
// (else the tall blades - 酒店, 麻雀館, 桑拿, 藥房, 理髮 - never hung on three of the seven walk-ups, and
// 茶餐廳 and 電器音響 filled every street)
const BUILDING_SIGN_MIN_FIT = 0.6;

// Which signs hang which way. A sign drawn lying along the left wall is drawn just as one sticking out of
// the right wall would be (and one along the right wall as one out of the left), so the ones with no
// brackets to give them away do both. The end that meets the wall: the right end on the left wall (and
// past the left corner), the left end on the right wall (and past the right corner).
const BUILDING_SIGN_USES = Object.freeze({
  left: Object.freeze({
    flat: Object.freeze(['N06', 'N07', 'N08', 'N10', 'N11', 'N12', 'N13', 'N16', 'N17']),
    out: Object.freeze(['N01', 'N04', 'N18', 'N05']),
  }),
  right: Object.freeze({
    flat: Object.freeze(['N02', 'N05', 'N09']),
    out: Object.freeze(['N03', 'N14', 'N15', 'N10', 'N12', 'N13', 'N16']),
  }),
  // (卡拉OK's brackets are on its right end, 押's on its left: the ends that meet the back wall; the
  // 藥房 and 理髮 blades' are at their top right)
  backLeft: Object.freeze(['N07', 'N10', 'N11', 'N12', 'N13', 'N16', 'N17']),
  backRight: Object.freeze(['N02', 'N05']),
});

// How many (the old photos: signs over signs): a walk-up with none only now and then; on a wall over a
// road a flat board most times (now and then a second), and up to three signs sticking out (a tall one
// four) - most times three, as many as the wall takes once no sign may hide much of another; up to two
// past the left back corner over the road behind, one past the right (only two signs hang that way:
// two would always be both). Weights for 0, 1, 2... of each.
const BUILDING_SIGN_DENSITY = Object.freeze({
  none: 0.04,
  flat: 0.75,
  secondFlat: 0.3,
  out: Object.freeze([0.02, 0.12, 0.36, 0.5]),
  outTall: Object.freeze([0.02, 0.12, 0.3, 0.34, 0.22]),
  tallWall: 420,
  back: Object.freeze([0.1, 0.45, 0.45]),
  backRight: Object.freeze([0.3, 0.7]),
});

// How often a sign comes up against the others (1 if not here). The bracketless boards hang three ways
// (flat, out, past a corner) and 金行 three too, so at even odds they were a third of a street: five
// 百貨公司 in one view (Norton 2026-12-21). 戲院 and 百貨公司 are one venue a street, under the rest; the
// signs that hang only one way (鐘錶, 夜總會, the tall blades) over them. 押 and 金行 are two of the
// three boards along a right wall and the only two past a right-hand corner, so they stay the most
// common: over a street of lots each on one road an eighth of the signs or so; the 桑拿 blade, which
// fits few walls, a hundredth.
const BUILDING_SIGN_WEIGHT = Object.freeze({
  N01: 0.9, N02: 0.18, N03: 2.4, N05: 0.18, N06: 2.2, N08: 2.2, N09: 0.9, N10: 0.6, N11: 1.8,
  N12: 0.3, N13: 0.6, N14: 2.2, N15: 5, N16: 0.3, N17: 1.8,
});

// After the last show: the shops' signs go off between 23:00 and 01:30; the hotels, karaoke, the
// nightclub, the sauna and the mahjong school burn till the lamps go out.
const BUILDING_SIGN_ALL_NIGHT = Object.freeze(['N03', 'N04', 'N07', 'N08', 'N14', 'N15', 'N18']);
const BUILDING_SIGN_OFF_FROM = 23 * 60;
const BUILDING_SIGN_OFF_SPREAD = 150;
const BUILDING_SIGN_DAWN = 5 * 60;

function getBuildingSignModelName(building) {
  const path = String(building?.modelLogicalPath || '');
  const file = path.split('/').pop() || '';
  return file.replace(/\.png$/i, '') || null;
}

function hashBuildingSignSeed(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function makeBuildingSignRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickBuildingSignCount(weights, rand) {
  let r = rand();
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return weights.length - 1;
}

// The sign's half height across its body (a parallelogram: the box's height less what its slope takes),
// in its canvas px; and the length of its body along its own line.
function getBuildingSignBody(art) {
  const w = art.body.x1 - art.body.x0;
  const h = art.body.y1 - art.body.y0;
  return { length: w, half: Math.max(8, (h - Math.abs(art.slope) * w) / 2) };
}

function getBuildingSignEnd(art, use) {
  return use === 'left' || use === 'backLeft' ? art.ends.right : art.ends.left;
}

// The view's tiles: isoToScreen's turn, backwards.
function getBuildingSignLogicalTile(vizCol, vizRow, rotation, width, height) {
  if (rotation === 1) return { row: height - 1 - vizCol, col: vizRow };
  if (rotation === 2) return { row: height - 1 - vizRow, col: width - 1 - vizCol };
  if (rotation === 3) return { row: vizCol, col: width - 1 - vizRow };
  return { row: vizRow, col: vizCol };
}

function getBuildingSignVizTile(row, col, rotation, width, height) {
  if (rotation === 1) return { vizCol: height - 1 - row, vizRow: col };
  if (rotation === 2) return { vizCol: width - 1 - col, vizRow: height - 1 - row };
  if (rotation === 3) return { vizCol: row, vizRow: width - 1 - col };
  return { vizCol: col, vizRow: row };
}

// The roads around a 1x1 lot as it is drawn now: by its left and right walls (the tiles down-left and
// down-right of it on screen) and its back ones (up-left, up-right).
function getBuildingSignStreetSides(row, col, rotation, isRoad, width, height) {
  const { vizCol, vizRow } = getBuildingSignVizTile(row, col, rotation, width, height);
  const road = (vc, vr) => {
    const t = getBuildingSignLogicalTile(vc, vr, rotation, width, height);
    return t.row >= 0 && t.col >= 0 && t.row < height && t.col < width && !!isRoad(t.row, t.col);
  };
  return {
    left: road(vizCol, vizRow + 1),
    right: road(vizCol + 1, vizRow),
    backLeft: road(vizCol - 1, vizRow),
    backRight: road(vizCol, vizRow - 1),
  };
}

// Where a building's signs go, in its picture's px: [{ sign, use, mount, u, h }] - u along the wall
// (0 at its left end; past a back corner, from that corner along the back wall), h the height over the
// base the sign's wall end meets it. kx / ky: world px per picture px of the building as drawn.
function layoutBuildingSigns(slotName, sides, seed, kx, ky, art = BUILDING_SIGN_ART) {
  const slot = BUILDING_SIGN_SLOTS[slotName];
  if (!slot || !(kx > 0) || !(ky > 0)) return [];
  const rand = makeBuildingSignRandom(seed);
  if (rand() < BUILDING_SIGN_DENSITY.none) return [];
  const [low, high] = slot.wall;
  const tall = high - low > BUILDING_SIGN_DENSITY.tallWall;
  const used = new Set();
  const placed = [];
  const shapes = [];
  const pick = (ids) => {
    const free = ids.filter((id) => !used.has(id) && art[id]);
    if (!free.length) return null;
    const weightOf = (id) => BUILDING_SIGN_WEIGHT[id] ?? 1;
    let r = rand() * free.reduce((sum, id) => sum + weightOf(id), 0);
    for (const id of free) {
      r -= weightOf(id);
      if (r < 0) return id;
    }
    return free[free.length - 1];
  };
  const scaleOf = (id) => BUILDING_SIGN_SCREEN_PX / art[id].scale;
  // how much smaller a sign is drawn so it fits the wall's band (a tall blade on a low walk-up), 1 if
  // it fits, 0 if it would be too small to read
  const fitOf = (id) => {
    const tall = (2 * getBuildingSignBody(art[id]).half * scaleOf(id)) / ky;
    const fit = tall > high - low ? ((high - low) / tall) * 0.98 : 1;
    return fit >= BUILDING_SIGN_MIN_FIT ? fit : 0;
  };
  // the height range a sign's wall end may take, so the whole sign stays on the wall's band
  const heightRange = (id, fit) => {
    const half = (getBuildingSignBody(art[id]).half * scaleOf(id) * fit) / ky;
    return [low + half, high - half, half];
  };
  const wallSpan = (a, b) => Math.abs(b[0] - a[0]) * kx;
  const tryPlace = (use, mount, ids, range, boxes) => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const id = pick(ids);
      if (!id) return false;
      let fit = fitOf(id);
      if (!fit) { used.add(id); continue; }
      // a board along a wall: as long as the wall's stretch at most (鐘錶, 夜總會 and 海鮮酒家 are longer
      // than a 12 m walk-up's wall: drawn full size they never hung at all)
      let len = 0;
      if (mount === 'flat') {
        const a = use === 'left' ? slot.L : slot.FR;
        const b = use === 'left' ? slot.FL : slot.R;
        len = (getBuildingSignBody(art[id]).length * scaleOf(id) * fit) / Math.max(1, wallSpan(a, b));
        const room = range[1] - range[0];
        if (len > room) {
          const shrink = (room / len) * 0.98;
          if (fit * shrink < BUILDING_SIGN_MIN_FIT) continue;
          fit *= shrink;
          len *= shrink;
        }
      }
      // (kept to 4 places, rounded down so the sign stays inside the band and the stretch it was fitted to)
      fit = Math.floor(fit * 1e4) / 1e4;
      const [hMin, hMax, half] = heightRange(id, fit);
      const h = hMin + rand() * (hMax - hMin);
      let u0, u1, u;
      if (mount === 'flat') {
        // its wall end on the left wall is its right one, on the right wall its left one
        u = use === 'left' ? range[0] + len + rand() * (range[1] - range[0] - len) : range[0] + rand() * (range[1] - range[0] - len);
        [u0, u1] = use === 'left' ? [u - len, u] : [u, u + len];
      } else {
        u = range[0] + 0.06 + rand() * (range[1] - range[0] - 0.12);
        [u0, u1] = [u - 0.05, u + 0.05];
      }
      const box = { u0, u1, h0: h - half, h1: h + half };
      if (boxes.some((o) => box.u0 < o.u1 && o.u0 < box.u1 && box.h0 < o.h1 && o.h0 < box.h1)) continue;
      // and as drawn: a sign out of one wall reaches across the other's, so no sign may hide much of another
      const placement = fit < 1 ? { sign: id, use, mount, u, h, fit } : { sign: id, use, mount, u, h };
      const shape = getBuildingSignShape(slot, placement, kx, ky, art);
      if (shapes.some((o) => getBuildingSignCover(shape, o) > BUILDING_SIGN_MAX_COVER || getBuildingSignCover(o, shape) > BUILDING_SIGN_MAX_COVER)) continue;
      shapes.push(shape);
      boxes.push(box);
      used.add(id);
      placed.push(placement);
      return true;
    }
    return false;
  };
  ['left', 'right'].forEach((use) => {
    if (!sides[use]) return;
    const range = slot[use] === undefined ? BUILDING_SIGN_WALL_RANGE : slot[use];
    if (!range) return;
    const boxes = [];
    if (rand() < BUILDING_SIGN_DENSITY.flat) {
      tryPlace(use, 'flat', BUILDING_SIGN_USES[use].flat, range, boxes);
      if (rand() < BUILDING_SIGN_DENSITY.secondFlat) tryPlace(use, 'flat', BUILDING_SIGN_USES[use].flat, range, boxes);
    }
    const count = pickBuildingSignCount(tall ? BUILDING_SIGN_DENSITY.outTall : BUILDING_SIGN_DENSITY.out, rand);
    for (let i = 0; i < count; i++) tryPlace(use, 'out', BUILDING_SIGN_USES[use].out, range, boxes);
  });
  ['backLeft', 'backRight'].forEach((use) => {
    if (!sides[use]) return;
    const boxes = [];
    const count = pickBuildingSignCount(use === 'backRight' ? BUILDING_SIGN_DENSITY.backRight : BUILDING_SIGN_DENSITY.back, rand);
    for (let i = 0; i < count; i++) tryPlace(use, 'back', BUILDING_SIGN_USES[use], BUILDING_SIGN_BACK_RANGE, boxes);
  });
  return placed;
}

// A sign's body as drawn, in the building's picture px: points across it (8 along, 4 across) and a test
// for a point inside it (the body is a parallelogram along the sign's slope).
function getBuildingSignShape(slot, placement, kx, ky, art = BUILDING_SIGN_ART) {
  const a = art[placement.sign];
  const end = getBuildingSignEnd(a, placement.use);
  const [sx, sy] = getBuildingSignWallPoint(slot, placement);
  const f = (BUILDING_SIGN_SCREEN_PX / a.scale) * (placement.fit || 1);
  const b = a.body;
  const { half } = getBuildingSignBody(a);
  const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  const points = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    const ax = b.x0 + ((b.x1 - b.x0) * (i + 0.5)) / 8;
    const ay = my + a.slope * (ax - mx) + half * (((j + 0.5) * 2) / 4 - 1);
    points.push([sx + ((ax - end.x) * f) / kx, sy + ((ay - end.y) * f) / ky]);
  }
  const inside = (px, py) => {
    const ax = end.x + ((px - sx) * kx) / f;
    const ay = end.y + ((py - sy) * ky) / f;
    return ax >= b.x0 && ax <= b.x1 && Math.abs(ay - (my + a.slope * (ax - mx))) <= half;
  };
  return { points, inside };
}

// How much of one sign another hides (0 to 1), as drawn.
function getBuildingSignCover(shape, over) {
  return shape.points.filter(([x, y]) => over.inside(x, y)).length / shape.points.length;
}

// Where a sign's wall end is, in the building's picture px.
function getBuildingSignWallPoint(slot, placement) {
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  let base;
  if (placement.use === 'left') base = lerp(slot.L, slot.FL, placement.u);
  else if (placement.use === 'right') base = lerp(slot.FR, slot.R, placement.u);
  else if (placement.use === 'backLeft') base = [slot.L[0] + (slot.R[0] - slot.FR[0]) * placement.u, slot.L[1] + (slot.R[1] - slot.FR[1]) * placement.u];
  else base = [slot.R[0] + (slot.L[0] - slot.FL[0]) * placement.u, slot.R[1] + (slot.L[1] - slot.FL[1]) * placement.u];
  return [base[0], base[1] - placement.h];
}

// The depth over (or, past a back corner, under) the building: boards on the wall under the signs
// sticking out, and of those the nearer the front corner the nearer.
function getBuildingSignDepth(buildingDepth, placement) {
  if (placement.mount === 'back') return buildingDepth - 0.01;
  if (placement.mount === 'flat') return buildingDepth + 0.01;
  const near = placement.use === 'left' ? placement.u : 1 - placement.u;
  return buildingDepth + 0.011 + near * 0.001;
}

// When a sign goes dark tonight (minutes after midnight), or null for one that burns all night.
function getBuildingSignOffMinute(signId, seed) {
  if (BUILDING_SIGN_ALL_NIGHT.includes(signId)) return null;
  const r = makeBuildingSignRandom(seed ^ hashBuildingSignSeed(signId))();
  return (BUILDING_SIGN_OFF_FROM + Math.floor(r * BUILDING_SIGN_OFF_SPREAD)) % (24 * 60);
}

function isBuildingSignOffAt(offMinute, minute) {
  if (offMinute === null || offMinute === undefined) return false;
  if (offMinute >= 12 * 60) return minute >= offMinute || minute < BUILDING_SIGN_DAWN;
  return minute >= offMinute && minute < BUILDING_SIGN_DAWN;
}

// ---- the sprites ----

function markBuildingSignsDirty(scene) {
  if (scene) scene.buildingSignsDirty = true;
}

// The map turned or moved: lay every building's signs out again.
function refreshBuildingSigns(scene) {
  if (!scene) return;
  scene.buildingSignsDirty = true;
  scene.buildingSignNextAt = 0;
}

function ensureBuildingSignTextures(scene) {
  if (scene.buildingSignTexturesReady) return true;
  if (scene.buildingSignTexturesLoading || !scene.load || typeof BUILDING_SIGN_SHEETS === 'undefined') return false;
  // (a sheet that would not load is tried twice, not on every edit)
  if ((scene.buildingSignTextureTries || 0) >= 2) return false;
  scene.buildingSignTextureTries = (scene.buildingSignTextureTries || 0) + 1;
  scene.buildingSignTexturesLoading = true;
  const resolve = (path) => (typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(path) : path);
  const start = () => {
    if (!scene.textures.exists(BUILDING_SIGN_TEXTURE_KEY)) scene.load.image(BUILDING_SIGN_TEXTURE_KEY, resolve(BUILDING_SIGN_SHEETS.file));
    if (!scene.textures.exists(BUILDING_SIGN_LIT_TEXTURE_KEY)) scene.load.image(BUILDING_SIGN_LIT_TEXTURE_KEY, resolve(BUILDING_SIGN_SHEETS.litFile));
    scene.load.once('complete', () => {
      scene.buildingSignTexturesLoading = false;
      const ok = [BUILDING_SIGN_TEXTURE_KEY, BUILDING_SIGN_LIT_TEXTURE_KEY].every((key) => addBuildingSignFrames(scene, key));
      scene.buildingSignTexturesReady = ok;
      if (ok) refreshBuildingSigns(scene);
    });
    scene.load.start();
  };
  if (scene.load.isLoading()) scene.load.once('complete', start); else start();
  return false;
}

// The sheet's frames, one a sign (by the sheet as staged: a fixed canvas, so as drawn).
function addBuildingSignFrames(scene, key) {
  if (!scene.textures.exists(key)) return false;
  const texture = scene.textures.get(key);
  const source = texture.source?.[0];
  const k = source?.width ? source.width / BUILDING_SIGN_SHEETS.width : 1;
  scene.buildingSignSheetScale = k;
  Object.entries(BUILDING_SIGN_ART).forEach(([id, art]) => {
    if (texture.has(id)) return;
    texture.add(id, 0, art.frame.x * k, art.frame.y * k, art.frame.w * k, art.frame.h * k);
  });
  return true;
}

function destroyBuildingSignGroup(scene, id) {
  const group = scene.buildingSignGroups?.get(id);
  if (group) group.sprites.forEach((sprite) => sprite.destroy());
  scene.buildingSignGroups?.delete(id);
  scene.buildingSignSprites?.delete(id);
}

function removeBuildingSigns(scene, building) {
  if (!scene?.buildingSignGroups || !building) return;
  destroyBuildingSignGroup(scene, getTileId(building.mapRow, building.mapCol));
}

// Which buildings take signs now, by their model, lot, the map's turn and the roads around them.
function syncBuildingSignGroups(scene) {
  const groups = scene.buildingSignGroups || (scene.buildingSignGroups = new Map());
  const sprites = scene.buildingSignSprites || (scene.buildingSignSprites = new Map());
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  const isRoad = typeof isRoadTile === 'function' ? isRoadTile : () => false;
  const live = new Set();
  const seen = new Set();
  scene.buildingSprites?.forEach((building) => {
    if (!building?.active || seen.has(building)) return;
    seen.add(building);
    const name = getBuildingSignModelName(building);
    if (!name || !BUILDING_SIGN_SLOTS[name]) return;
    if ((building.footprintCols ?? 1) !== 1 || (building.footprintRows ?? 1) !== 1 || building.__zoneMirrored) return;
    const id = getTileId(building.mapRow, building.mapCol);
    const sides = getBuildingSignStreetSides(building.mapRow, building.mapCol, rotation, isRoad, MAP_WIDTH, MAP_HEIGHT);
    const key = `${name}|${rotation}|${+sides.left}${+sides.right}${+sides.backLeft}${+sides.backRight}`;
    let group = groups.get(id);
    if (group && (group.building !== building || group.key !== key)) {
      destroyBuildingSignGroup(scene, id);
      group = null;
    }
    if (!group) {
      groups.set(id, { building, key, name, sides, sprites: [], placements: null, pose: null });
      sprites.set(id, groups.get(id).sprites);
    }
    live.add(id);
  });
  [...groups.keys()].forEach((id) => { if (!live.has(id)) destroyBuildingSignGroup(scene, id); });
  if (groups.size) ensureBuildingSignTextures(scene);
}

function getBuildingSignPictureMapping(building) {
  const frame = building.frame;
  const m = typeof getModelTexturePixelMapping === 'function'
    ? getModelTexturePixelMapping(building.modelLogicalPath, { width: frame.width, height: frame.height })
    : { resize: 1, offsetX: 0, offsetY: 0 };
  return {
    kx: m.resize * Math.abs(building.scaleX),
    ky: m.resize * Math.abs(building.scaleY),
    at: (sx, sy) => ({
      x: building.x + (sx * m.resize + m.offsetX - building.displayOriginX) * building.scaleX,
      y: building.y + (sy * m.resize + m.offsetY - building.displayOriginY) * building.scaleY,
    }),
  };
}

// Lay out (on a new pose of the building: its art came, the map moved) and place a building's signs.
function placeBuildingSignGroup(scene, id, group) {
  const building = group.building;
  const mapping = getBuildingSignPictureMapping(building);
  const scaleKey = `${mapping.kx.toFixed(5)}|${mapping.ky.toFixed(5)}`;
  if (!group.placements || group.scaleKey !== scaleKey) {
    group.seed = hashBuildingSignSeed(`${id}|${group.name}`);
    group.placements = layoutBuildingSigns(group.name, group.sides, group.seed, mapping.kx, mapping.ky);
    group.scaleKey = scaleKey;
    group.sprites.forEach((sprite) => sprite.destroy());
    group.sprites.length = 0;
    group.placements.forEach((placement) => {
      const sprite = scene.add.image(0, 0, BUILDING_SIGN_TEXTURE_KEY, placement.sign);
      if (typeof addToRenderLayer === 'function') addToRenderLayer(scene, sprite, 'objectLayer');
      if (scene.worldMask) sprite.setMask(scene.worldMask);
      sprite.setVisible(false);
      sprite.buildingSign = placement;
      sprite.__signOffMinute = getBuildingSignOffMinute(placement.sign, group.seed + group.sprites.length);
      sprite.__signLit = false;
      group.sprites.push(sprite);
    });
  }
  const slot = BUILDING_SIGN_SLOTS[group.name];
  group.sprites.forEach((sprite) => {
    const placement = sprite.buildingSign;
    const art = BUILDING_SIGN_ART[placement.sign];
    const end = getBuildingSignEnd(art, placement.use);
    const [sx, sy] = getBuildingSignWallPoint(slot, placement);
    const at = mapping.at(sx, sy);
    sprite.setOrigin(end.x / art.frame.w, end.y / art.frame.h);
    sprite.setScale((BUILDING_SIGN_SCREEN_PX / art.scale / (scene.buildingSignSheetScale || 1)) * (placement.fit || 1));
    sprite.setPosition(at.x, at.y);
    sprite.setDepth(getBuildingSignDepth(building.depth, placement));
    // culled with its building
    sprite.__cullX = building.x;
    sprite.__cullY = building.y;
  });
  group.pose = getBuildingSignPose(building);
}

function getBuildingSignPose(building) {
  return `${building.x}|${building.y}|${building.scaleX}|${building.scaleY}|${building.frame?.width}|${building.frame?.height}|${building.depth}`;
}

function setBuildingSignLit(scene, sprite, lit) {
  sprite.__signLit = lit;
  sprite.setTexture(lit ? BUILDING_SIGN_LIT_TEXTURE_KEY : BUILDING_SIGN_TEXTURE_KEY, sprite.buildingSign.sign);
  // its light is its own; by day (or switched off) it darkens with the street
  sprite.__nightNone = lit;
  if (lit) sprite.clearTint();
  else if (typeof applyNightPropTint === 'function') applyNightPropTint(scene, sprite);
}

// Twice a second: which buildings have signs (when something changed), where they stand, whether
// they show (the building's 建築顯示 look, its art come) and whether they are lit.
function updateBuildingSigns(scene, time) {
  if (!scene?.buildingSprites) return;
  if (time < (scene.buildingSignNextAt || 0)) return;
  scene.buildingSignNextAt = time + BUILDING_SIGN_TICK_MS;
  if (scene.buildingSignsDirty) {
    scene.buildingSignsDirty = false;
    syncBuildingSignGroups(scene);
  }
  const groups = scene.buildingSignGroups;
  if (!groups?.size || !scene.buildingSignTexturesReady) return;
  const night = typeof streetLampsShouldBeLit === 'function' ? streetLampsShouldBeLit(scene) : !!scene.streetLampsLit;
  const minute = typeof getGameTimeOfDayMinutes === 'function' ? getGameTimeOfDayMinutes() : 12 * 60;
  const camera = scene.cameras?.main;
  let bounds;
  const onScreen = (sprite) => {
    if (bounds === undefined) {
      bounds = camera && typeof getPaddedWorldViewportBounds === 'function'
        ? getPaddedWorldViewportBounds(camera, TILE_WIDTH * 6, TILE_IMAGE_HEIGHT * 6) : null;
    }
    return !bounds || typeof isPointWithinCullBounds !== 'function' || isPointWithinCullBounds(sprite.__cullX, sprite.__cullY, bounds);
  };
  groups.forEach((group, id) => {
    const building = group.building;
    if (!building?.active) { destroyBuildingSignGroup(scene, id); return; }
    const waiting = !!building.__artPending;
    if (!waiting && group.pose !== getBuildingSignPose(building)) placeBuildingSignGroup(scene, id, group);
    const hidden = waiting || !!building.__viewHidden;
    const alpha = building.__viewAlpha ?? 1;
    group.sprites.forEach((sprite) => {
      if (Boolean(sprite.__viewHidden) !== hidden || sprite.__shown !== true) {
        sprite.__viewHidden = hidden;
        sprite.__shown = true;
        sprite.setVisible(!hidden && onScreen(sprite));
      }
      if (sprite.alpha !== alpha) sprite.setAlpha(alpha);
      const lit = night && !isBuildingSignOffAt(sprite.__signOffMinute, minute);
      if (sprite.__signLit !== lit || sprite.__signTextured !== true) {
        sprite.__signTextured = true;
        setBuildingSignLit(scene, sprite, lit);
      }
    });
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BUILDING_SIGN_SCREEN_PX, BUILDING_SIGN_SLOTS, BUILDING_SIGN_USES, BUILDING_SIGN_DENSITY, BUILDING_SIGN_ALL_NIGHT, BUILDING_SIGN_WEIGHT,
    getBuildingSignModelName, hashBuildingSignSeed, makeBuildingSignRandom, getBuildingSignBody, getBuildingSignEnd,
    getBuildingSignStreetSides, getBuildingSignVizTile, getBuildingSignLogicalTile, layoutBuildingSigns,
    getBuildingSignWallPoint, getBuildingSignDepth, getBuildingSignOffMinute, isBuildingSignOffAt,
    getBuildingSignShape, getBuildingSignCover, BUILDING_SIGN_MAX_COVER, BUILDING_SIGN_MIN_FIT,
  };
}
