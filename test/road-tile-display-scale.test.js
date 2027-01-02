const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const sharp = require('sharp');
const pieces = require('../road-pieces.js');
Object.assign(global, { TILE_WIDTH: 100, ROAD_PIECE_WIDTH_TILES: pieces.ROAD_PIECE_WIDTH_TILES, getRoadPiecePath: pieces.getRoadPiecePath });
const { getRoadTextureDisplayScale, ROAD_TILE_LOGICAL_FILES } = require('../road-tile-sets.js');

const texture = (key, width) => ({ key, source: [{ width }] });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is ${b}`);

test('a road piece is drawn a tile wide and a hair over, whatever its picture\'s size', () => {
  for (const width of [128, 256, 512]) {
    near(width * getRoadTextureDisplayScale(texture('roads_new_road_straight_v', width)), 100 * 512 / 508);
    near(width * getRoadTextureDisplayScale(texture('roads_new_road_straight_v__lines_stop_n_alr', width)), 100 * 512 / 508);
  }
  assert.equal(getRoadTextureDisplayScale(texture('roads_classic_road_cross', 100)), 1, 'the classic set is drawn as it is');
  assert.equal(getRoadTextureDisplayScale(texture('ground_full', 512)), 1, 'only road-set textures are rescaled');
  assert.equal(getRoadTextureDisplayScale(null), 1);
});

// Every piece: a power-of-two square, its face a 2:1 diamond a tile wide standing on the same foot, and nothing of the
// road cut off at the sides (two tiles must meet).
test('every road piece is a 256 square with its tile\'s face at the same place', async () => {
  const all = [...Object.keys(ROAD_TILE_LOGICAL_FILES).map((key) => [key, null]), ...Object.entries(pieces.getRoadPieceVariants()).flatMap(([key, names]) => names.map((name) => [key, name]))];
  await Promise.all(all.map(async ([key, variant]) => {
    const file = pieces.getRoadPiecePath(key, variant);
    const { data, info } = await sharp(path.join(__dirname, '..', file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [256, 256], file);
    if (/hill|bridge/.test(key) || variant === 'top') return;
    const solid = (x, y) => data[(y * 256 + x) * 4 + 3] > 128;
    const inRow = (y) => Array.from({ length: 256 }, (_, x) => x).filter((x) => solid(x, y));
    const rows = Array.from({ length: 256 }, (_, y) => inRow(y));
    const widest = Math.max(...rows.map((xs) => xs.length));
    assert.ok(widest >= 252, `${file}: ${widest} wide`);
    const face = rows.findIndex((xs) => xs.length === widest);
    const top = rows.findIndex((xs) => xs.length > 0);
    assert.ok(Math.abs((face - top) * 2 - widest / 2) <= 6, `${file}: 2:1, ${face - top} over the middle`);
  }));
});
