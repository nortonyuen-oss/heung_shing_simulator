// The road's pictures (2027-01-02, Norton: 抓所有路段劃線設計，更新至解析度與其他模型匹配的LOD的資產): every piece of
// road there is, by its name. The game picks one a tile (road-line-variants.js says which), and
// scripts/build-road-tiles.js draws them all from the same list into Models/roads/, 20 m square in metres:
// Hong Kong's markings at the sizes of the Transport Planning & Design Manual (docs/road-tiles.md).
//
// A piece is a shape of road (road-tile-sets.js's logical keys, as seen on screen) and, for most, a variant of
// it: 'road_straight_v' + 'stop_n_alr' is the straight tile before a junction, its traffic heading n into it,
// where it may go ahead, left or right. Directions are the screen's: n the upper right edge, e the lower right,
// s the lower left, w the upper left.
//
//   straight  (none) | b | a2 | b2  the centre line, its dashes 8 m apart: two tiles that take turns (and the same two, mended)
//             busStopNE ...        a bus stop box, named by the corner its stop stands at; Both1 / Both2 each side
//             zebraCrossing(NS)    a zebra crossing and its zigzags
//             park_<sides>         parking bays at the kerb on those sides
//             stop_<to>_<moves>    the last tile before signals: stop line, and the arrow for what the junction allows
//             stopBoth_<moves>_<moves>  a tile between two junctions: heading n (or e), then s (or w)
//             giveWay_<to>         a side street's last tile before the main road: no lights
//             dual_<to>_<o|i>      one way of a wide road: o = the outer carriageway tile (pavement on the driver's left,
//                                  the reserve on the right), i = an inner one (reserve either side)
//             dualStop_<to>_<o|i>_<moves>, dualBus_<to>, dualCross_<to>_<o|i> (lights halfway along, for people to cross),
//             shared (the middle one of an odd number)
//   corners   stop_<sides>         a stop line where it meets a junction
//   junctions open_<sides>         the sides where the junction goes on into the next tile: one yellow box
//             giveWay              a T without lights (its stem gives way)
//   ramps     top                  the part that draws over the bridge deck it climbs to (bridges.js)

const ROAD_PIECE_FOLDER = 'Models/roads/';
// A picture's width in tiles: a tile, and a hair over each edge so that two meet without a seam.
const ROAD_PIECE_WIDTH_TILES = 512 / 508;
const ROAD_PIECE_COMPASS = Object.freeze(['n', 'e', 's', 'w']);
const ROAD_PIECE_MOVES = Object.freeze(['alr', 'al', 'ar', 'lr']);
// (one way of a wide road may also have a lane that only goes on)
const ROAD_PIECE_LANE_MOVES = Object.freeze([...ROAD_PIECE_MOVES, 'a']);
const ROAD_JUNCTION_ARMS = Object.freeze({
  road_cross: 'nesw', road_t_n: 'new', road_t_e: 'nes', road_t_s: 'esw', road_t_w: 'nsw',
});
// the side a T's side street joins from
const ROAD_TEE_STEM = Object.freeze({ road_t_n: 'n', road_t_e: 'e', road_t_s: 's', road_t_w: 'w' });
const ROAD_RAMP_KEYS = Object.freeze(['road_hill2_n', 'road_hill2_e', 'road_hill2_s', 'road_hill2_w']);

function roadPieceSubsets(letters) {
  const out = [];
  for (let m = 1; m < 2 ** letters.length; m++) out.push([...letters].filter((_, i) => m & (1 << i)).join(''));
  return out;
}

let roadPieceVariants = null;
// logical key -> the variants drawn for it, beyond its plain picture
function getRoadPieceVariants() {
  if (roadPieceVariants) return roadPieceVariants;
  const straight = (to, stops, zebra, sides) => [
    'b', 'a2', 'b2', ...stops, zebra, 'shared',
    ...sides.map((s) => `park_${s}`), `park_${sides.join('')}`,
    ...ROAD_PIECE_MOVES.flatMap((a) => ROAD_PIECE_MOVES.map((b) => `stopBoth_${a}_${b}`)),
    ...to.flatMap((d) => [
      ...ROAD_PIECE_MOVES.map((m) => `stop_${d}_${m}`), `giveWay_${d}`, `dualBus_${d}`,
      ...['o', 'i'].flatMap((side) => [`dual_${d}_${side}`, `dualCross_${d}_${side}`, ...ROAD_PIECE_LANE_MOVES.map((m) => `dualStop_${d}_${side}_${m}`)]),
    ]),
  ];
  roadPieceVariants = {
    road_straight_v: straight(['n', 's'], ['busStopNE', 'busStopSW', 'busStopBoth2'], 'zebraCrossingNS', ['e', 'w']),
    road_straight_h: straight(['e', 'w'], ['busStopNW', 'busStopSE', 'busStopBoth1'], 'zebraCrossing', ['n', 's']),
  };
  Object.entries(ROAD_JUNCTION_ARMS).forEach(([key, arms]) => {
    roadPieceVariants[key] = roadPieceSubsets(arms).map((open) => `open_${open}`);
    if (key !== 'road_cross') roadPieceVariants[key].push('giveWay');
  });
  ['ne', 'es', 'sw', 'nw'].forEach((arms) => { roadPieceVariants[`road_corner_${arms === 'es' ? 'se' : arms}`] = [...roadPieceSubsets(arms).map((open) => `stop_${open}`)]; });
  // (only the two that climb away from the camera have a deck behind them to draw over)
  ['road_hill2_s', 'road_hill2_e'].forEach((key) => { roadPieceVariants[key] = ['top']; });
  return roadPieceVariants;
}

function hasRoadPieceVariant(logicalKey, variantId) {
  return !!getRoadPieceVariants()[logicalKey]?.includes(variantId);
}

function getRoadPiecePath(logicalKey, variantId = null) {
  return `${ROAD_PIECE_FOLDER}${logicalKey}${variantId ? `__lines_${variantId}` : ''}.png`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ROAD_PIECE_FOLDER, ROAD_PIECE_WIDTH_TILES, ROAD_PIECE_COMPASS, ROAD_PIECE_MOVES, ROAD_JUNCTION_ARMS, ROAD_TEE_STEM, ROAD_RAMP_KEYS,
    roadPieceSubsets, getRoadPieceVariants, hasRoadPieceVariant, getRoadPiecePath,
  };
}
