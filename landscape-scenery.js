// ── 區域景觀延伸: what lies past each side (Norton 2026-12-05, 方案一 + 方案三) ──────────────────────
// The ring round the map (regional-landscape.js) was all forest and grass. Now it carries on what
// is beside it and turns, outward, into what lies across that side of the map in Hong Kong:
//  - each side reads its neighbour across it (city.regionNeighbours, the 區外連線 neighbours from
//    real geography) or, without one, the map's own district (city.districtProfileId); generated
//    and the player's own maps get a generic countryside;
//  - the ring is laid out in parcels of 4 x 4 tiles; each takes a use - forest, open grass, farmland
//    (農田), fish ponds (魚塘), a village (村屋) or town - weighted from what the map's edge holds
//    beside it (its buildings, trees and hills) at the edge toward what the side's scenery holds
//    at the ring's end, so nothing steps at the edge;
//  - farmland and fish ponds are flat pictures made at start from the game's own grass and sea;
//    villages are the game's 丁屋 and 祠堂 (house1x1); town is the map's own buildings beside the
//    far edges carried on behind it (their textures are already loaded), only on the far sides (on
//    the near sides they would stand in front of the map) and lower the further out, so none
//    rises past the ring's far line out of the haze.
// Nothing here is simulated or saved: a parcel's use comes from a hash of where it is, so the same
// map always shows the same countryside.

const LANDSCAPE_PARCEL_TILES = 4;
const LANDSCAPE_TOWN_SOURCE_TILES = 8;      // map buildings this far in from a far edge are carried on
const LANDSCAPE_TOWN_MAX_FOOTPRINT = 4;
const LANDSCAPE_SCENERY_KEY_MS = 30000;     // how often the map's edge buildings are read again
const LANDSCAPE_FIELD_PX = 32;              // farmland / pond picture pixels per tile
const LANDSCAPE_FIELD_TILES = 4;            // a picture covers a parcel
const LANDSCAPE_PARCEL_GROUPING = 0.6;      // of the parcels that take their neighbourhood's use

// The uses' weights in the ring's outermost parcels, by the scenery across that side.
const LANDSCAPE_SCENERY = Object.freeze({
  urban: Object.freeze({ town: 8, grass: 1, forest: 1 }),
  newTown: Object.freeze({ town: 4, forest: 4, grass: 1, village: 1 }),
  plains: Object.freeze({ pond: 4, field: 3, village: 3, grass: 1, forest: 1 }),   // 元朗、天水圍: 農田魚塘村屋
  farmland: Object.freeze({ field: 5, village: 3, forest: 2, pond: 1, grass: 1 }), // 上水: 農地
  country: Object.freeze({ forest: 8, village: 1, grass: 1, field: 0.5 }),         // 西貢、大嶼山、南丫島
  generic: Object.freeze({ forest: 6, grass: 1.5, village: 1, field: 1 }),
});

// hk-district-maps.js's maps, by what lies round them
const LANDSCAPE_DISTRICT_SCENERY = Object.freeze({
  'victoria-harbour': 'urban', 'central-western': 'urban', 'wan-chai': 'urban', eastern: 'urban',
  'yau-tsim-mong': 'urban', 'sham-shui-po': 'urban', 'kowloon-city': 'urban', 'kwun-tong': 'urban',
  'tsuen-wan': 'newTown', 'tseung-kwan-o': 'newTown', 'sha-tin': 'newTown', 'tai-po': 'newTown',
  'tuen-mun': 'newTown', 'tsing-yi': 'newTown', aberdeen: 'newTown',
  'yuen-long': 'plains', 'tin-shui-wai': 'plains', 'sheung-shui': 'farmland',
  'sai-kung': 'country', 'clear-water-bay': 'country', lantau: 'country', lamma: 'country',
  stanley: 'country', 'chek-lap-kok': 'country',
});

const LANDSCAPE_USES = Object.freeze(['forest', 'grass', 'field', 'pond', 'village', 'town']);
// trees on a parcel's open tiles, against the forest's own density
const LANDSCAPE_USE_TREES = Object.freeze({ forest: 1, grass: 0.15, village: 0.35, town: 0.05, field: 0, pond: 0 });
// how lit each is at night, against the countryside's extra darkness (regional-landscape.js)
const LANDSCAPE_USE_LIT = Object.freeze({ town: 1, village: 0.25 });
// the village houses: 丁屋 mostly, a 祠堂 in a bigger village now and then
const LANDSCAPE_VILLAGE_HOUSES = Object.freeze(['house1-03-L-LD.png']);
const LANDSCAPE_VILLAGE_HALLS = Object.freeze(['house1-01-L-LD.png', 'house1-02-L-LD.png']);
const LANDSCAPE_FIELD_KINDS = Object.freeze(['veg', 'sprout', 'fallow', 'rough']);
const LANDSCAPE_POND_KINDS = Object.freeze(['pond', 'pondAerated']);

// Which side of the map (n: row 0, s: the last row, w: column 0, e: the last column) each edge as
// drawn is, at this turn of the map.
function getLandscapeGridSides(cols, rows) {
  const ends = {
    right: [[0, 0], [cols - 1, 0]],
    left: [[0, 0], [0, rows - 1]],
    nearLeft: [[0, rows - 1], [cols - 1, rows - 1]],
    nearRight: [[cols - 1, 0], [cols - 1, rows - 1]],
  };
  const out = {};
  for (const [side, [a, b]] of Object.entries(ends)) {
    const from = backdropVisualToTile(...a);
    const to = backdropVisualToTile(...b);
    out[side] = from.row === to.row ? (from.row === 0 ? 'n' : 's') : (from.col === 0 ? 'w' : 'e');
  }
  return out;
}

// The scenery across each drawn edge: the neighbouring district there, else the map's own.
function getLandscapeSideScenery(cols, rows) {
  const own = typeof city !== 'undefined' ? city?.districtProfileId || '' : '';
  const neighbours = typeof city !== 'undefined' ? city?.regionNeighbours || {} : {};
  const sides = getLandscapeGridSides(cols, rows);
  const out = {};
  for (const [side, gridSide] of Object.entries(sides)) {
    const id = neighbours[gridSide] || own;
    out[side] = LANDSCAPE_DISTRICT_SCENERY[id] || 'generic';
  }
  return out;
}

// The drawn edge a ring tile faces (the one it is furthest out past) and how far out it is.
function getLandscapeTileSide(cols, rows, u, v) {
  const past = [['right', -v], ['left', -u], ['nearLeft', v - rows + 1], ['nearRight', u - cols + 1]];
  let best = past[0];
  for (const entry of past) if (entry[1] > best[1]) best = entry;
  return { side: best[0], out: best[1] };
}

function isLandscapeFarSide(side) {
  return side === 'right' || side === 'left';
}

// The ring cut into parcels: each of its eight regions in squares of LANDSCAPE_PARCEL_TILES from
// the map outward (the last along an edge narrower where the map's length is not a multiple).
function getLandscapeParcels(cols, rows, ring = LANDSCAPE_RING_TILES) {
  const step = LANDSCAPE_PARCEL_TILES;
  const spans = (from, to, outward) => {
    const out = [];
    if (outward < 0) for (let b = to; b > from; b -= step) out.push([Math.max(from, b - step), b]);
    else for (let a = from; a < to; a += step) out.push([a, Math.min(to, a + step)]);
    return out;
  };
  const regions = [
    [spans(0, cols, 1), spans(-ring, 0, -1)], [spans(-ring, 0, -1), spans(0, rows, 1)],
    [spans(0, cols, 1), spans(rows, rows + ring, 1)], [spans(cols, cols + ring, 1), spans(0, rows, 1)],
    [spans(-ring, 0, -1), spans(-ring, 0, -1)], [spans(cols, cols + ring, 1), spans(-ring, 0, -1)],
    [spans(-ring, 0, -1), spans(rows, rows + ring, 1)], [spans(cols, cols + ring, 1), spans(rows, rows + ring, 1)],
  ];
  const parcels = [];
  for (const [uSpans, vSpans] of regions) {
    for (const [u0, u1] of uSpans) for (const [v0, v1] of vSpans) {
      const { side, out } = getLandscapeTileSide(cols, rows, (u0 + u1) / 2 - 0.5, (v0 + v1) / 2 - 0.5);
      parcels.push({ u0, u1, v0, v1, side, band: Math.max(0, Math.min(3, Math.floor((out - 0.5) / step))) });
    }
  }
  return parcels;
}

// A parcel's use. beside: what the map's edge holds next to it ({ built, trees, hill } 0..1);
// scenery: the side's; flags: { sea, coast, road, town } (town: buildings to carry on exist).
// Weighted from the edge's own mix at the map toward the scenery's at the ring's end.
function pickLandscapeParcelUse(parcel, beside, scenery, flags, roll) {
  if (flags.sea) return 'sea';
  const character = LANDSCAPE_SCENERY[scenery] || LANDSCAPE_SCENERY.generic;
  const t0 = parcel.band / 3;
  const t = t0 * t0 * (3 - 2 * t0);
  const open = Math.max(0, 1 - beside.built - beside.trees - beside.hill);
  const edge = {
    town: beside.built * 8,
    forest: (beside.trees + beside.hill) * 6,
    grass: open * 2,
    village: open * 0.6,
    field: character.field ? open * 1.2 : 0,
    pond: character.pond ? open * 1.2 : 0,
  };
  const weights = {};
  for (const use of LANDSCAPE_USES) weights[use] = (1 - t) * (edge[use] || 0) + t * (character[use] || 0);
  const far = isLandscapeFarSide(parcel.side);
  if (!far || !flags.town) weights.town = 0;
  if ((!far && parcel.band < 1) || flags.noVillage) weights.village = 0; // (in front of the map: not right against it)
  if (flags.coast || flags.road) { weights.field = 0; weights.pond = 0; }
  if (flags.coast) weights.village = 0;
  if (flags.road) { weights.village *= 3; weights.town *= 1.5; }
  weights.field *= 1 - beside.hill * 0.8;
  weights.pond *= 1 - beside.hill * 0.8;
  const total = LANDSCAPE_USES.reduce((sum, use) => sum + weights[use], 0);
  if (total <= 0) return 'forest';
  let left = roll * total;
  for (const use of LANDSCAPE_USES) { left -= weights[use]; if (left <= 0 && weights[use] > 0) return use; }
  return LANDSCAPE_USES.filter((use) => weights[use] > 0).pop();
}

// What the map holds along each drawn edge, tile by tile along it (smoothed a little): its zone
// buildings' share of the edge strip (four tiles in), and - beside the far edges - those buildings
// themselves, to carry on behind the map.
function readLandscapeEdgeBuildings(scene, cols, rows) {
  const sprites = scene?.buildingSprites;
  const empty = { built: {}, sources: { right: [], left: [] } };
  const strip = {
    right: [cols, (i, d) => [i, d]], left: [rows, (i, d) => [d, i]],
    nearLeft: [cols, (i, d) => [i, rows - 1 - d]], nearRight: [rows, (i, d) => [cols - 1 - d, i]],
  };
  const zoneTypes = new Set(['residential', 'commercial', 'industrial']);
  const recordOf = (sprite) => (typeof buildingData !== 'undefined' && typeof getTileId === 'function'
    ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)] : null);
  const eligible = (sprite) => {
    if (!sprite?.active || sprite.__artPending) return false;
    const size = sprite.footprintCols ?? 1;
    if (size !== (sprite.footprintRows ?? 1) || size > LANDSCAPE_TOWN_MAX_FOOTPRINT) return false;
    return zoneTypes.has(recordOf(sprite)?.type);
  };
  for (const [side, [count, at]] of Object.entries(strip)) {
    const has = Array.from({ length: count }, (_, i) => {
      let found = 0;
      for (let d = 0; d < 4; d++) {
        const [u, v] = at(i, d);
        const { row, col } = backdropVisualToTile(u, v);
        const sprite = sprites && typeof getTileId === 'function' ? sprites.get(getTileId(row, col)) : null;
        if (sprite && eligible(sprite)) found += 1;
      }
      return found / 4;
    });
    empty.built[side] = has.map((_, i) => {
      let sum = 0;
      for (let j = i - 4; j <= i + 4; j++) sum += has[Math.max(0, Math.min(count - 1, j))];
      return Math.min(1, sum / 9);
    });
  }
  if (!sprites) return empty;
  for (const side of ['right', 'left']) {
    const [count, at] = strip[side];
    const seen = new Set();
    for (let i = 0; i < count; i++) {
      for (let d = 0; d < LANDSCAPE_TOWN_SOURCE_TILES; d++) {
        const [u, v] = at(i, d);
        const { row, col } = backdropVisualToTile(u, v);
        const sprite = typeof getTileId === 'function' ? sprites.get(getTileId(row, col)) : null;
        if (!sprite || seen.has(sprite) || !eligible(sprite)) continue;
        seen.add(sprite);
        const key = sprite.__dayTextureKey ?? sprite.texture?.key;
        if (!key || !scene.textures.exists(key)) continue;
        empty.sources[side].push({
          key, sprite, size: sprite.footprintCols ?? 1, originX: sprite.originX, originY: sprite.originY,
          scaleX: sprite.scaleX, scaleY: sprite.scaleY, flipX: !!sprite.flipX,
          offsetX: sprite.spriteOffsetX ?? 0, offsetY: sprite.spriteOffsetY ?? 0,
          // how far it rises over its foot, in world px
          rise: (scene.textures.getFrame(key)?.height ?? sprite.height) * Math.abs(sprite.scaleY) * sprite.originY,
        });
      }
    }
  }
  return empty;
}

// Without buildings beside a far edge, town is the zone art already loaded (the denser kinds).
function getLandscapeFallbackTownSources(scene) {
  if (typeof getAllZoneModels !== 'function' || typeof normalizeSpriteBuildingOptions !== 'function') return [];
  const out = [];
  for (const model of getAllZoneModels()) {
    if (model.legacy || !model.metadata || !scene.textures.exists(model.key)) continue;
    const size = model.footprintCols ?? 1;
    if (size !== (model.footprintRows ?? 1) || size > 3) continue;
    if (/-LD\.png$/i.test(model.sourceFileName || '')) continue;
    const fit = getLandscapeModelFit(scene, model);
    if (!fit) continue;
    out.push({ key: model.key, size, ...fit, flipX: false });
  }
  return out;
}

// A zone model's origin, scale and offsets on its lot, as placeSpriteBuilding sets them (its art
// loaded); rise: how far it stands over its foot.
function getLandscapeModelFit(scene, model) {
  if (!model?.key || !scene.textures.exists(model.key)) return null;
  if (!model.metadata && typeof prepareZoneMetadataForLoadedTextures === 'function') prepareZoneMetadataForLoadedTextures(scene);
  let options = normalizeSpriteBuildingOptions(model.key, model.metadata ?? { footprintCols: model.footprintCols, footprintRows: model.footprintRows });
  if (typeof applyBuildingGroundFit === 'function') options = applyBuildingGroundFit(scene, model.key, options);
  const scaleX = options.scaleX ?? options.scale ?? 1;
  const scaleY = options.scaleY ?? options.scale ?? 1;
  const originY = options.originY ?? 1;
  const height = scene.textures.getFrame(model.key)?.height ?? 0;
  return {
    originX: options.originX ?? 0.5, originY, scaleX, scaleY,
    offsetX: options.offsetX ?? 0, offsetY: options.offsetY ?? 0, rise: height * scaleY * originY,
  };
}

function findLandscapeHouseModel(fileName) {
  if (typeof houseModelSets === 'undefined') return null;
  return (houseModelSets.house || []).find((model) => !model.legacy && model.sourceFileName === fileName) || null;
}

// What the scenery depends on besides the map's edges: the neighbours, and the buildings beside the
// far edges (read at most every LANDSCAPE_SCENERY_KEY_MS, and only their kinds and how built-up, so
// a city growing at its edge does not rebuild the ring at every new building).
function getLandscapeSceneryKey(scene) {
  const now = Date.now();
  // (read at once for another map or turn)
  const map = [MAP_WIDTH, MAP_HEIGHT, typeof mapRotation === 'number' ? mapRotation : 0, typeof currentSeed !== 'undefined' ? currentSeed : '',
    typeof city !== 'undefined' ? city?.districtProfileId || '' : ''].join(',');
  if (scene.__landscapeSceneryKey && scene.__landscapeSceneryMap === map
    && now - (scene.__landscapeSceneryKeyAt || 0) < LANDSCAPE_SCENERY_KEY_MS) return scene.__landscapeSceneryKey;
  scene.__landscapeSceneryMap = map;
  const neighbours = typeof city !== 'undefined' ? city?.regionNeighbours || {} : {};
  const { cols, rows } = getBackdropVisualSize();
  const edge = readLandscapeEdgeBuildings(scene, cols, rows);
  const built = Object.entries(edge.built).map(([side, list]) => `${side}:${list.map((v) => Math.round(v * 4)).join('')}`);
  const kinds = ['right', 'left'].map((side) => [...new Set(edge.sources[side].map((s) => s.key))].sort().join(','));
  scene.__landscapeSceneryKey = [['n', 'e', 's', 'w'].map((s) => neighbours[s] || '').join(','), ...built, ...kinds].join('|');
  scene.__landscapeSceneryKeyAt = now;
  return scene.__landscapeSceneryKey;
}

// ── Farmland and fish ponds ──────────────────────────────────────────────────────────────────────
// Square pictures of LANDSCAPE_FIELD_TILES x LANDSCAPE_FIELD_TILES tiles, unsquashed (the iso
// projection squashes them), their rows along u ('_u') or v ('_v'); muted, from the game's grass.

function landscapeRgb([r, g, b]) {
  const c = (value) => Math.max(0, Math.min(255, Math.round(value)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

function landscapeMixRgb(a, b, t) {
  return a.map((value, i) => value + (b[i] - value) * t);
}

function drawLandscapeFieldPicture(ctx, kind, along, grass, sea, seed) {
  const size = LANDSCAPE_FIELD_PX * LANDSCAPE_FIELD_TILES;
  let n = 0;
  const rand = () => landscapeHash(seed, n++, 17);
  const soil = landscapeMixRgb(grass, [128, 110, 84], 0.7);
  const soilDark = soil.map((value) => value * 0.85);
  const crop = [grass[0] * 0.85, grass[1] * 1.0, grass[2] * 0.72];
  const cropLight = [grass[0] * 1.0, grass[1] * 1.1, grass[2] * 0.82];
  const rows = (period, width, color) => {
    ctx.fillStyle = landscapeRgb(color);
    for (let p = 0; p < size; p += period) {
      if (along === 'u') ctx.fillRect(0, p, size, width); else ctx.fillRect(p, 0, width, size);
    }
  };
  const speckle = (count, color, radius = 1) => {
    ctx.fillStyle = landscapeRgb(color);
    for (let i = 0; i < count; i++) ctx.fillRect(Math.floor(rand() * size), Math.floor(rand() * size), radius, radius);
  };
  if (kind === 'veg') {
    ctx.fillStyle = landscapeRgb(soilDark); ctx.fillRect(0, 0, size, size);
    rows(6, 4, crop);
    speckle(500, cropLight);
    speckle(200, crop.map((value) => value * 0.8));
  } else if (kind === 'sprout') {
    ctx.fillStyle = landscapeRgb(soil); ctx.fillRect(0, 0, size, size);
    rows(6, 2, soilDark);
    ctx.fillStyle = landscapeRgb(cropLight);
    for (let p = 3; p < size; p += 6) for (let q = 1; q < size; q += 3) {
      if (rand() < 0.75) { if (along === 'u') ctx.fillRect(q, p, 2, 1); else ctx.fillRect(p, q, 1, 2); }
    }
  } else if (kind === 'fallow') {
    ctx.fillStyle = landscapeRgb(soil); ctx.fillRect(0, 0, size, size);
    rows(4, 1, soilDark);
    speckle(300, soil.map((value) => value * 1.08));
    speckle(120, landscapeMixRgb(soil, grass, 0.6));
  } else if (kind === 'rough') {
    // 荒廢農地: the old beds still showing under the grass
    const rough = landscapeMixRgb(grass, [172, 162, 112], 0.35);
    ctx.fillStyle = landscapeRgb(rough); ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 0.35;
    rows(8, 3, rough.map((value) => value * 0.88));
    ctx.globalAlpha = 1;
    speckle(500, rough.map((value) => value * 1.08), 2);
    speckle(300, grass.map((value) => value * 0.85), 2);
  } else {
    // a fish pond: still, greener and duller than the sea, a ripple or two, and in some the
    // aerators' white splash
    const water = landscapeMixRgb(sea, grass, 0.36).map((value) => value * 0.98);
    ctx.fillStyle = landscapeRgb(water); ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = landscapeRgb(water.map((value) => value * 1.25));
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      if (along === 'u') ctx.fillRect(x, y, 6 + Math.floor(rand() * 10), 1); else ctx.fillRect(y, x, 1, 6 + Math.floor(rand() * 10));
    }
    ctx.globalAlpha = 1;
    if (kind === 'pondAerated') {
      for (let i = 0; i < 3; i++) {
        const x = Math.floor(size * (0.2 + 0.6 * rand()));
        const y = Math.floor(size * (0.2 + 0.6 * rand()));
        ctx.fillStyle = 'rgba(236,240,236,0.85)';
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = 'rgba(236,240,236,0.35)';
        ctx.fillRect(x - 2, y - 2, 5, 5);
      }
    }
  }
}

function ensureLandscapeFieldTextures(scene) {
  if (scene.textures.exists('landscape_field_pondAerated_v')) return true;
  const grass = scene.landscapeAverageColors?.landscape_ground;
  const sea = scene.landscapeAverageColors?.landscape_sea;
  if (!grass || !sea) return false;
  const size = LANDSCAPE_FIELD_PX * LANDSCAPE_FIELD_TILES;
  [...LANDSCAPE_FIELD_KINDS, ...LANDSCAPE_POND_KINDS].forEach((kind, k) => {
    for (const along of ['u', 'v']) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      drawLandscapeFieldPicture(canvas.getContext('2d'), kind, along, grass, sea, 31 + k);
      // (drawn first, then added: a canvas texture refreshed later keeps empty mipmaps)
      scene.textures.addCanvas(`landscape_field_${kind}_${along}`, canvas);
    }
  });
  return true;
}

// ── The plan ────────────────────────────────────────────────────────────────────────────────────
// Every parcel's use, and from it: the plots (farmland, ponds) to lay on the ground, the houses and
// town buildings to stand on it, and how wooded each ring tile is against the forest.
//   env: { edges, cols, rows, ring, roadCells (Set of 'u,v'), landAt(u, v) 0..1, codeAt(u, v),
//          treesBeside(u, v) 0..1, edgeBuildings (readLandscapeEdgeBuildings), scenery (per side),
//          fallbackTown (sources), villageModels { houses: [...], halls: [...] } }
function planLandscapeScenery(env) {
  const { cols, rows, roadCells } = env;
  const parcels = getLandscapeParcels(cols, rows, env.ring);
  const treeFactor = new Map(); // 'u,v' -> 0..1 of the forest's density (absent: forest)
  const useAt = new Map(); // 'u,v' -> its parcel's use
  const taken = new Set();
  const plots = [];
  const buildings = [];
  const builtAt = (side, u, v) => {
    const list = env.edgeBuildings?.built?.[side];
    if (!list?.length) return 0;
    const s = side === 'right' || side === 'nearLeft' ? u : v;
    return list[Math.max(0, Math.min(list.length - 1, Math.floor(s)))] ?? 0;
  };
  const counts = { forest: 0, grass: 0, field: 0, pond: 0, village: 0, town: 0, sea: 0 };
  for (const parcel of parcels) {
    const cells = [];
    for (let u = parcel.u0; u < parcel.u1; u++) for (let v = parcel.v0; v < parcel.v1; v++) cells.push([u, v]);
    const lands = cells.map(([u, v]) => env.landAt(u, v));
    const sea = lands.filter((value) => value < 0.6).length > cells.length / 2;
    const coast = !sea && lands.some((value) => value < 0.6);
    const road = cells.some(([u, v]) => roadCells.has(`${u},${v}`));
    const cu = (parcel.u0 + parcel.u1) / 2 - 0.5;
    const cv = (parcel.v0 + parcel.v1) / 2 - 0.5;
    const codes = cells.map(([u, v]) => env.codeAt(u, v));
    const hill = codes.filter((code) => code === 'h').length / cells.length;
    const sources = isLandscapeFarSide(parcel.side) ? (env.edgeBuildings?.sources?.[parcel.side]?.length
      ? env.edgeBuildings.sources[parcel.side] : env.fallbackTown || []) : [];
    const beside = { built: builtAt(parcel.side, cu, cv), trees: env.treesBeside(cu, cv), hill };
    beside.trees = Math.min(beside.trees, Math.max(0, 1 - beside.built - beside.hill));
    // most parcels follow their neighbourhood's roll (12 tiles square), so a use comes in groups -
    // a stretch of farmland, a town, a wood - not a parcel at a time
    const roll = landscapeHash(parcel.u0, parcel.v0, 39) < LANDSCAPE_PARCEL_GROUPING
      ? landscapeHash(Math.floor(parcel.u0 / 12), Math.floor(parcel.v0 / 12), 37) : landscapeHash(parcel.u0, parcel.v0, 41);
    const noVillage = !env.villageModels?.houses?.length;
    const use = pickLandscapeParcelUse(parcel, beside, env.scenery[parcel.side] || 'generic', { sea, coast, road, town: sources.length > 0, noVillage }, roll);
    parcel.use = use;
    counts[use] = (counts[use] || 0) + 1;
    cells.forEach(([u, v]) => useAt.set(`${u},${v}`, use));
    const factor = use === 'sea' ? 0 : LANDSCAPE_USE_TREES[use] ?? 1;
    if (use !== 'forest') cells.forEach(([u, v]) => treeFactor.set(`${u},${v}`, factor));

    if (use === 'field' || use === 'pond') {
      // two plots or one, split across the parcel's longer way, a path or bund round each
      const w = parcel.u1 - parcel.u0;
      const h = parcel.v1 - parcel.v0;
      const split = landscapeHash(parcel.u0, parcel.v0, 43) < 0.7 && Math.max(w, h) >= 2;
      const pieces = !split ? [[parcel.u0, parcel.u1, parcel.v0, parcel.v1]]
        : (w >= h ? [[parcel.u0, parcel.u0 + w / 2, parcel.v0, parcel.v1], [parcel.u0 + w / 2, parcel.u1, parcel.v0, parcel.v1]]
          : [[parcel.u0, parcel.u1, parcel.v0, parcel.v0 + h / 2], [parcel.u0, parcel.u1, parcel.v0 + h / 2, parcel.v1]]);
      pieces.forEach((piece, k) => {
        const kinds = use === 'pond' ? LANDSCAPE_POND_KINDS : LANDSCAPE_FIELD_KINDS;
        const pick = landscapeHash(piece[0] * 7 + k, piece[2], 53);
        const kind = use === 'pond' ? (pick < 0.3 ? kinds[1] : kinds[0]) : kinds[Math.floor(pick * kinds.length)];
        // the rows run the plot's long way (a square one either way)
        const pw = piece[1] - piece[0];
        const ph = piece[3] - piece[2];
        const along = pw > ph || (pw === ph && landscapeHash(piece[0], piece[2], 47) < 0.5) ? 'u' : 'v';
        plots.push({ use, kind, along, u0: piece[0], u1: piece[1], v0: piece[2], v1: piece[3], inset: use === 'pond' ? 0.12 : 0.08 });
      });
      cells.forEach(([u, v]) => taken.add(`${u},${v}`));
    } else if (use === 'village') {
      const free = cells.filter(([u, v]) => !roadCells.has(`${u},${v}`) && env.landAt(u, v) >= 0.6);
      free.sort((a, b) => landscapeHash(a[0], a[1], 59) - landscapeHash(b[0], b[1], 59));
      // more houses beside a road; a 祠堂 in a bigger village, further out
      const count = Math.min(free.length, 2 + Math.floor(landscapeHash(parcel.u0, parcel.v0, 61) * (road ? 5 : 3)));
      for (let k = 0; k < count; k++) {
        const [u, v] = free[k];
        const hall = k === 0 && parcel.band >= 1 && landscapeHash(u, v, 67) < 0.3;
        const names = hall ? env.villageModels?.halls : env.villageModels?.houses;
        const model = names?.length ? names[Math.floor(landscapeHash(u, v, 71) * names.length)] : null;
        if (!model) continue;
        buildings.push({ type: 'house', model, u, v, size: 1, far: u < 0 || v < 0 });
        taken.add(`${u},${v}`);
      }
    } else if (use === 'town' && sources.length) {
      // the map's own buildings carried on, lots filled most of the way, lower further out
      const occupancy = 0.8 - 0.12 * parcel.band;
      const order = cells.slice().sort((a, b) => landscapeHash(a[0], a[1], 73) - landscapeHash(b[0], b[1], 73));
      for (const [u, v] of order) {
        if (taken.has(`${u},${v}`) || landscapeHash(u, v, 79) > occupancy) continue;
        const pick = Math.floor(landscapeHash(u, v, 83) * sources.length);
        let placed = false;
        for (let attempt = 0; attempt < Math.min(6, sources.length) && !placed; attempt++) {
          const source = sources[(pick + attempt) % sources.length];
          const size = source.size;
          // the lot (u..u+size, v..v+size) inside the parcel, clear, on land
          if (u + size > parcel.u1 || v + size > parcel.v1) continue;
          let clear = true;
          for (let a = u; a < u + size && clear; a++) for (let b = v; b < v + size && clear; b++) {
            if (taken.has(`${a},${b}`) || roadCells.has(`${a},${b}`) || env.landAt(a, b) < 0.6) clear = false;
          }
          if (!clear) continue;
          // its foot: the lot's lowest tile; nothing rises past the ring's far line
          const footU = u + size - 1;
          const footV = v + size - 1;
          const out = Math.max(-footU, -footV);
          const allowed = (env.ring - out) * (typeof TILE_HEIGHT === 'number' ? TILE_HEIGHT : 50) * 0.9;
          if (source.rise > allowed) continue;
          for (let a = u; a < u + size; a++) for (let b = v; b < v + size; b++) taken.add(`${a},${b}`);
          buildings.push({ type: 'town', source, u: footU, v: footV, size, far: true });
          placed = true;
        }
      }
    }
  }
  return { parcels, plots, buildings, treeFactor, taken, counts, useAt };
}

// The textures the ring's buildings stand in (kept from the zone art's eviction while it does).
function getRegionalLandscapeTextureKeys(scene = typeof activeScene !== 'undefined' ? activeScene : null) {
  return scene?.regionalLandscape?.textureKeys || new Set();
}
