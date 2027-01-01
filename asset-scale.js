// One scale and one sharpness for the whole city (Norton 2027-01-01: 先整理好曬啲比例…LOD唔同建築唔同
// 解像度成件事好odd; docs/scale-zoom-texture-plan.md). Used by the game and by the build scripts.
//
// SCALE: a tile is 20 m. 2.5 px a metre along a ground axis, 3.062 px a metre up, at camera zoom 1.
//
// SHARPNESS: every building picture ships at three levels whose width in pixels is set by the lot it stands
// on, not by its file (Norton 2027-01-01: 定義好1x1建築物喺L M H細緻度的像素，2x2的像素…如此類推):
//
//   lot (columns + rows)     on screen, zoom 1    L far    M mid    H near
//   1x1 (2)                  100                  32       128      256
//   2x2, 3x3 (3 to 6)        150 - 300            32 - 64  128-256  256 - 512
//   3x4 to 6x6 (7 to 12)     350 - 600            128      512      1024
//   12x4, 8x8 ... 12x12 (to 24)  650 - 1200       256      1024     2048
//
// M is the least power of two that gives each screen pixel at zoom 1 at least LOD_MID_MIN_DENSITY of the
// picture's; H is twice M, L a quarter. The height follows the building, padded to a power of two. The
// picture's width is its content's, edge to edge, so two buildings on the same lot are equally sharp.
//   L - the wide view, where a whole district is on screen
//   M - the ordinary view
//   H - only for what is on screen when the camera is close
// The game goes on measuring a building on its staged canvas (prepare-release-assets.js): a level says which
// part of that canvas it covers, so anchors, lamps and windows are the same at every level.

const ASSET_SCALE = Object.freeze({
  metresPerTile: 20,
  groundPxPerMetre: 2.5,
  uprightPxPerMetre: 3.062,
  // what is drawn bigger than life on purpose (docs/world-scale.md): so it can be read on the map
  exceptions: Object.freeze({ vehicles: 1.15, roads: 1.33, people: 1.63, streetProps: 1.63 }),
});

const LOD_TIERS = Object.freeze(['far', 'mid', 'near']);
const LOD_MID_MIN_DENSITY = 0.85;
const LOD_NEAR_MIN_GAIN = 1.4;      // H ships only where the source art has at least this much more than M
const LOD_HEIGHT_SLACK = 1.125;     // a height this little over a power of two is squeezed into it
// The camera zoom (times the canvas's own pixel ratio) up to which a level is enough.
const LOD_TIER_LIMITS = Object.freeze({ far: 0.3, mid: 1.25 });
const LOD_TIER_HYSTERESIS = 1.12;

// The width of a building's picture at each level, by its lot.
function getLodPictureWidths(cols, rows, scaleMultiplier = 1) {
  const screen = getLotScreenWidth(cols, rows) * (scaleMultiplier || 1);
  if (!(screen > 0)) return null;
  const mid = 2 ** Math.ceil(Math.log2(screen * LOD_MID_MIN_DENSITY) - 1e-9);
  return { far: mid / 4, mid, near: mid * 2 };
}

// A lot's width on the screen at camera zoom 1.
function getLotScreenWidth(cols, rows) {
  return (Number(cols) + Number(rows)) * 50;
}
// The level a view needs: pixelsPerUnit is the camera zoom times the canvas's pixel ratio. `held` is the
// level worn now; a view on the line between two keeps it.
function getLodTierForView(pixelsPerUnit, held = null) {
  const v = Number(pixelsPerUnit) || 1;
  const farLimit = LOD_TIER_LIMITS.far * (held === 'far' ? LOD_TIER_HYSTERESIS : 1);
  const midLimit = LOD_TIER_LIMITS.mid / (held === 'near' ? LOD_TIER_HYSTERESIS : 1);
  return v <= farLimit ? 'far' : v <= midLimit ? 'mid' : 'near';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ASSET_SCALE, LOD_TIERS, LOD_MID_MIN_DENSITY, LOD_NEAR_MIN_GAIN, LOD_HEIGHT_SLACK, LOD_TIER_LIMITS, LOD_TIER_HYSTERESIS,
    getLodPictureWidths, getLotScreenWidth, getLodTierForView,
  };
}
