const TRAFFIC_VISUAL_CONFIG = Object.freeze({
  // (just under the view a city opens at, MAP_ZOOM_BASE; the sounds fade out to zoomSilent)
  zoomMin: 0.45,
  zoomSilent: 0.2,
  refreshMs: 250,
  // Raised from 28/3/4 - a busy city was reading as noticeably emptier than
  // its traffic load implied. Roughly matches transport-visuals.js's own
  // maxManagedVehicles (48), which the renderer batching fix (agent/
  // performance) already sized for without a separate pipeline per vehicle.
  maxVehicles: 44,
  // ...at camera zoom 1 and closer. Further out the view holds more road: the cap grows with it, to
  // this many times at the most (less on a phone) - at half the zoom, a view four times the ground.
  maxVehiclesWide: 2.2,
  maxVehiclesWideLow: 1.4,
  minimumLoad: 0.02,
  densityDivisor: 2.4,
  laneOffsetTiles: 0.20,
  baseSpeedTilesPerSecond: 0.9,
  minimumHeadwayTiles: 0.65,
  viewportPaddingTiles: 1,
  maxDeltaMs: 50,
  maxLoadAttempts: 2,
  maxResidentModels: 12,
  maxModelsPerLoadBatch: 1,
  maxPendingModels: 2,
  maxSpawnsPerRefresh: 6,
  maxLegTransitionsPerFrame: 4,
  modelDiscoveryMs: 1500,
  depthRefreshMs: 250,
  uphillSpeedFactor: 0.82,
  downhillSpeedFactor: 0.94,
  surfaceConnectionTolerancePx: 0.75,
  busStopDwellMs: 3000,
  busStopApproachStartProgress: 0.5,
  busStopDepartEndProgress: 0.5,
  busStopDwellMinSpeedFactor: 0.08,
});

// Vehicle lamps are generated once as tiny transparent textures, then reused by
// every road vehicle - nothing is allocated in the frame loop. Because the art
// is a fixed four-view set (ne/nw/se/sw), each lamp sits at a per-view
// screen-pixel offset from the vehicle's draw position instead of being
// projected along the live travel vector, which keeps it pinned to the art
// through turns and lets every model be tuned against its own render
// (traffic-light-calibrator.js writes the per-model overrides read here).
//
// A lamp anchor is [dx, dy] or [dx, dy, on] - the optional third element (0/1,
// default on) lets the calibrator switch off a lamp that the isometric angle
// hides for that view. Buses additionally carry two interior fluorescent tubes
// (upper + lower deck), each defined by its two endpoint anchors.
const TRAFFIC_LIGHT_CONFIG = Object.freeze({
  headlightTextureKey: 'fx_traffic_headlights',
  taillightTextureKey: 'fx_traffic_taillights',
  deckTubeTextureKey: 'fx_traffic_decktube',
  deckTubeThickness: 2.6,
  nightOnsetAlpha: 0.01,
  nightFullAlpha: 0.32,
  weatherOnsetAlpha: 0.08,
  weatherFullAlpha: 0.30,
  weatherMaximumStrength: 0.9,
  visibleThreshold: 0.002,
});

const TRAFFIC_LIGHT_VIEW_DIRECTIONS = Object.freeze(['ne', 'nw', 'se', 'sw']);
const TRAFFIC_LIGHT_EXTERIOR_LAMPS = Object.freeze(['headL', 'headR', 'tailL', 'tailR']);
const TRAFFIC_LIGHT_DECK_LAMPS = Object.freeze(['deckUpL', 'deckUpR', 'deckLoL', 'deckLoR']);
// Kept as the historical name some callers/tests import.
const TRAFFIC_LIGHT_LAMPS = TRAFFIC_LIGHT_EXTERIOR_LAMPS;
// Interior tube = one stretched bar sprite spanning two endpoint anchors.
const TRAFFIC_LIGHT_DECK_TUBES = Object.freeze([
  Object.freeze({ key: 'upper', a: 'deckUpL', b: 'deckUpR' }),
  Object.freeze({ key: 'lower', a: 'deckLoL', b: 'deckLoR' }),
]);

function trafficLampXY(value) {
  return [Number(value?.[0]) || 0, Number(value?.[1]) || 0];
}
function trafficLampIsOn(value) {
  return value != null && (value.length < 3 || !!value[2]);
}

// The screen-space unit vector each four-view render faces, on the 2:1 iso grid.
// Only used to seed sensible per-view, per-lamp defaults from the legacy single
// front/rear offset - a calibrated override (baked or live) replaces it wholesale.
const TRAFFIC_LIGHT_VIEW_UNIT = Object.freeze({
  ne: Object.freeze([0.8944, -0.4472]),
  nw: Object.freeze([-0.8944, -0.4472]),
  se: Object.freeze([0.8944, 0.4472]),
  sw: Object.freeze([-0.8944, 0.4472]),
});

// An anchor set is { ne, nw, se, sw }, each carrying every lamp the profile uses
// as a [dx, dy, on] screen-pixel offset from the vehicle draw position
// (position.x/y), in world pixels so they follow camera zoom for free.
function buildDefaultTrafficLightAnchors({ frontOffset, rearOffset, bodyLift, spread, deck }) {
  return Object.freeze(Object.fromEntries(TRAFFIC_LIGHT_VIEW_DIRECTIONS.map((dir) => {
    const [ux, uy] = TRAFFIC_LIGHT_VIEW_UNIT[dir];
    // Screen perpendicular to the facing vector - the axle the lamp pair spreads
    // along.
    const [px, py] = [-uy, ux];
    const frontX = ux * frontOffset;
    const frontY = uy * frontOffset - bodyLift;
    const rearX = -ux * rearOffset;
    const rearY = -uy * rearOffset - bodyLift;
    const entry = {
      headL: Object.freeze([frontX - px * spread, frontY - py * spread, 1]),
      headR: Object.freeze([frontX + px * spread, frontY + py * spread, 1]),
      tailL: Object.freeze([rearX - px * spread, rearY - py * spread, 1]),
      tailR: Object.freeze([rearX + px * spread, rearY + py * spread, 1]),
    };
    if (deck) {
      // Tubes run along the body's long axis. Seed them spanning most of the
      // length, lifted into the upper and lower window bands.
      const half = (frontOffset + rearOffset) * 0.4;
      const midX = (frontX + rearX) / 2;
      const midY = (frontY + rearY) / 2;
      const upperY = midY - 7;
      const lowerY = midY - 1.5;
      entry.deckUpL = Object.freeze([midX - ux * half, upperY - uy * half, 1]);
      entry.deckUpR = Object.freeze([midX + ux * half, upperY + uy * half, 1]);
      entry.deckLoL = Object.freeze([midX - ux * half, lowerY - uy * half, 1]);
      entry.deckLoR = Object.freeze([midX + ux * half, lowerY + uy * half, 1]);
    }
    return [dir, Object.freeze(entry)];
  })));
}

function makeTrafficLightProfile({ headScale, tailScale, deck = false, ...offsets }) {
  return Object.freeze({
    headScale,
    tailScale,
    deck,
    lamps: deck
      ? Object.freeze([...TRAFFIC_LIGHT_EXTERIOR_LAMPS, ...TRAFFIC_LIGHT_DECK_LAMPS])
      : TRAFFIC_LIGHT_EXTERIOR_LAMPS,
    tubes: deck ? TRAFFIC_LIGHT_DECK_TUBES : Object.freeze([]),
    anchors: buildDefaultTrafficLightAnchors({ ...offsets, deck }),
  });
}

const TRAFFIC_LIGHT_PROFILES = Object.freeze({
  bus: makeTrafficLightProfile({ frontOffset: 15, rearOffset: 10, bodyLift: 9, spread: 7, deck: true, headScale: 1.00, tailScale: 0.92 }),
  car: makeTrafficLightProfile({ frontOffset: 7, rearOffset: 5, bodyLift: 5, spread: 3.4, headScale: 0.62, tailScale: 0.62 }),
  minibus: makeTrafficLightProfile({ frontOffset: 10, rearOffset: 7, bodyLift: 7, spread: 4.4, headScale: 0.78, tailScale: 0.76 }),
  taxi: makeTrafficLightProfile({ frontOffset: 7, rearOffset: 5, bodyLift: 5, spread: 3.4, headScale: 0.62, tailScale: 0.62 }),
  truck: makeTrafficLightProfile({ frontOffset: 11, rearOffset: 8, bodyLift: 7, spread: 5, headScale: 0.84, tailScale: 0.80 }),
  van: makeTrafficLightProfile({ frontOffset: 9, rearOffset: 7, bodyLift: 6, spread: 4.2, headScale: 0.74, tailScale: 0.72 }),
  icecream: makeTrafficLightProfile({ frontOffset: 9, rearOffset: 7, bodyLift: 6, spread: 4.2, headScale: 0.74, tailScale: 0.72 }),
});

// Per-model lamp anchors calibrated against each render in traffic-light-calibrator.js
// (schema v3). [dx, dy] is a lit lamp, [dx, dy, 0] a lamp the isometric angle hides
// for that view. createTrafficModel merges this in when the call passes no
// lightAnchors of its own; a model absent here falls back to the category default.
const TRAFFIC_LIGHT_ANCHOR_OVERRIDES = {
  // No bus lights its deck tubes (Norton 2026-12-06: 巴士唔要光管 - the KMB's were off already):
  // their endpoints stay for the calibrator, every one switched off.
  // 九巴 ADL Enviro500 MMC (城市脈搏): projected from the model (bus-models-draft/enviro500-mmc-hd, --livery kmbred)
  bus_kmb: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 大嶼山巴士 ADL Enviro500 MMC: projected from the model (bus-models-draft/enviro500-mmc-hd, --livery nlb)
  bus_nlb_e500: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 城巴 ADL Enviro500 MMC: projected from the model (bus-models-draft/enviro500-mmc-hd, --livery ctb)
  bus_ctb_e500: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 城巴 Trident ALX500: projected from the model (bus-models-draft/dennis-trident-alx500-hd, --livery ctb)
  bus_citybus: {
    ne: { headL: [13.07, -13.57, 0], headR: [19.58, -10.31], tailL: [-21.01, 0.99], tailR: [-12.39, 5.3], deckUpL: [13.52, -22.24, 0], deckUpR: [-13.9, -8.52, 0], deckLoL: [13.52, -14.93, 0], deckLoR: [-13.9, -1.22, 0] },
    nw: { headL: [-19.2, -10.31], headR: [-12.69, -13.57, 0], tailL: [12.77, 5.3], tailR: [21.39, 0.99], deckUpL: [-13.15, -22.24, 0], deckUpR: [14.28, -8.52, 0], deckLoL: [-13.15, -14.93, 0], deckLoR: [14.28, -1.22, 0] },
    se: { headL: [19.01, 2.95], headR: [12.51, 6.2], tailL: [-12.96, -15.52, 0], tailR: [-21.58, -11.21], deckUpL: [12.96, -8.52, 0], deckUpR: [-14.46, -22.24, 0], deckLoL: [12.96, -1.22, 0], deckLoR: [-14.46, -14.93, 0] },
    sw: { headL: [-13.26, 6.2], headR: [-19.77, 2.95], tailL: [20.82, -11.21], tailR: [12.2, -15.52, 0], deckUpL: [-13.71, -8.52, 0], deckUpR: [13.71, -22.24, 0], deckLoL: [-13.71, -1.22, 0], deckLoR: [13.71, -14.93, 0] },
  },
  // 九巴 Trident ALX500: projected from the model (bus-models-draft/dennis-trident-alx500-hd, --livery kmb)
  bus_kmb_trident: {
    ne: { headL: [13.07, -13.57, 0], headR: [19.58, -10.31], tailL: [-21.01, 0.99], tailR: [-12.39, 5.3], deckUpL: [13.52, -22.24, 0], deckUpR: [-13.9, -8.52, 0], deckLoL: [13.52, -14.93, 0], deckLoR: [-13.9, -1.22, 0] },
    nw: { headL: [-19.2, -10.31], headR: [-12.69, -13.57, 0], tailL: [12.77, 5.3], tailR: [21.39, 0.99], deckUpL: [-13.15, -22.24, 0], deckUpR: [14.28, -8.52, 0], deckLoL: [-13.15, -14.93, 0], deckLoR: [14.28, -1.22, 0] },
    se: { headL: [19.01, 2.95], headR: [12.51, 6.2], tailL: [-12.96, -15.52, 0], tailR: [-21.58, -11.21], deckUpL: [12.96, -8.52, 0], deckUpR: [-14.46, -22.24, 0], deckLoL: [12.96, -1.22, 0], deckLoR: [-14.46, -14.93, 0] },
    sw: { headL: [-13.26, 6.2], headR: [-19.77, 2.95], tailL: [20.82, -11.21], tailR: [12.2, -15.52, 0], deckUpL: [-13.71, -8.52, 0], deckUpR: [13.71, -22.24, 0], deckLoL: [-13.71, -1.22, 0], deckLoR: [13.71, -14.93, 0] },
  },
  // 龍運 Trident ALX500: projected from the model (bus-models-draft/dennis-trident-alx500-hd, --livery lwb)
  bus_lwb_trident: {
    ne: { headL: [13.07, -13.57, 0], headR: [19.58, -10.31], tailL: [-21.01, 0.99], tailR: [-12.39, 5.3], deckUpL: [13.52, -22.24, 0], deckUpR: [-13.9, -8.52, 0], deckLoL: [13.52, -14.93, 0], deckLoR: [-13.9, -1.22, 0] },
    nw: { headL: [-19.2, -10.31], headR: [-12.69, -13.57, 0], tailL: [12.77, 5.3], tailR: [21.39, 0.99], deckUpL: [-13.15, -22.24, 0], deckUpR: [14.28, -8.52, 0], deckLoL: [-13.15, -14.93, 0], deckLoR: [14.28, -1.22, 0] },
    se: { headL: [19.01, 2.95], headR: [12.51, 6.2], tailL: [-12.96, -15.52, 0], tailR: [-21.58, -11.21], deckUpL: [12.96, -8.52, 0], deckUpR: [-14.46, -22.24, 0], deckLoL: [12.96, -1.22, 0], deckLoR: [-14.46, -14.93, 0] },
    sw: { headL: [-13.26, 6.2], headR: [-19.77, 2.95], tailL: [20.82, -11.21], tailR: [12.2, -15.52, 0], deckUpL: [-13.71, -8.52, 0], deckUpR: [13.71, -22.24, 0], deckLoL: [-13.71, -1.22, 0], deckLoR: [13.71, -14.93, 0] },
  },
  // 新巴 Trident ALX500: projected from the model (bus-models-draft/dennis-trident-alx500-hd, --livery nwfb)
  bus_nwfb_trident: {
    ne: { headL: [13.07, -13.57, 0], headR: [19.58, -10.31], tailL: [-21.01, 0.99], tailR: [-12.39, 5.3], deckUpL: [13.52, -22.24, 0], deckUpR: [-13.9, -8.52, 0], deckLoL: [13.52, -14.93, 0], deckLoR: [-13.9, -1.22, 0] },
    nw: { headL: [-19.2, -10.31], headR: [-12.69, -13.57, 0], tailL: [12.77, 5.3], tailR: [21.39, 0.99], deckUpL: [-13.15, -22.24, 0], deckUpR: [14.28, -8.52, 0], deckLoL: [-13.15, -14.93, 0], deckLoR: [14.28, -1.22, 0] },
    se: { headL: [19.01, 2.95], headR: [12.51, 6.2], tailL: [-12.96, -15.52, 0], tailR: [-21.58, -11.21], deckUpL: [12.96, -8.52, 0], deckUpR: [-14.46, -22.24, 0], deckLoL: [12.96, -1.22, 0], deckLoR: [-14.46, -14.93, 0] },
    sw: { headL: [-13.26, 6.2], headR: [-19.77, 2.95], tailL: [20.82, -11.21], tailR: [12.2, -15.52, 0], deckUpL: [-13.71, -8.52, 0], deckUpR: [13.71, -22.24, 0], deckLoL: [-13.71, -1.22, 0], deckLoR: [13.71, -14.93, 0] },
  },
  // The company's other designs, by scripts/source-art/buses/skew-bus.py (2026-12-06): the 10 m classics and
  // the 新巴新款 skewed, the other 12 m ones boxed (bus-box.py) to the KMB double-decker's shape on the road;
  // lamps set on the end faces at a share of the body's height, carried through the same transform; not yet
  // calibrator-trimmed.
  // 九巴勝利二型: projected from the 3D model (bus-models-draft/leyland-victory2/out/kmb/sprites)
  bus_kmb_classic: {
    ne: { headL: [8.95, -10.95, 0], headR: [16.94, -6.96], tailL: [-17.3, 1.25], tailR: [-10.09, 4.86], deckUpL: [10.14, -19.13, 0], deckUpR: [-10.9, -8.61, 0], deckLoL: [10.14, -11.83, 0], deckLoR: [-10.9, -1.31, 0] },
    nw: { headL: [-17.12, -6.96], headR: [-9.14, -10.95, 0], tailL: [9.9, 4.86], tailR: [17.12, 1.25], deckUpL: [-10.33, -19.13, 0], deckUpR: [10.71, -8.61, 0], deckLoL: [-10.33, -11.83, 0], deckLoR: [10.71, -1.31, 0] },
    se: { headL: [16.94, 1.99], headR: [8.95, 5.99], tailL: [-10.09, -12.45, 0], tailR: [-17.3, -8.84], deckUpL: [10.14, -8.99, 0], deckUpR: [-10.9, -19.51, 0], deckLoL: [10.14, -1.68, 0], deckLoR: [-10.9, -12.2, 0] },
    sw: { headL: [-9.14, 5.99], headR: [-17.12, 1.99], tailL: [17.12, -8.84], tailR: [9.9, -12.45, 0], deckUpL: [-10.33, -8.99, 0], deckUpR: [10.71, -19.51, 0], deckLoL: [-10.33, -1.68, 0], deckLoR: [10.71, -12.2, 0] },
  },
  // 中巴勝利二型: the same, out/cmb (LV127) and out/cmb_lv18
  bus_cmb_classic_a: {
    ne: { headL: [8.95, -10.95, 0], headR: [16.94, -6.96], tailL: [-17.3, 1.25], tailR: [-10.09, 4.86], deckUpL: [10.14, -19.13, 0], deckUpR: [-10.9, -8.61, 0], deckLoL: [10.14, -11.83, 0], deckLoR: [-10.9, -1.31, 0] },
    nw: { headL: [-17.12, -6.96], headR: [-9.14, -10.95, 0], tailL: [9.9, 4.86], tailR: [17.12, 1.25], deckUpL: [-10.33, -19.13, 0], deckUpR: [10.71, -8.61, 0], deckLoL: [-10.33, -11.83, 0], deckLoR: [10.71, -1.31, 0] },
    se: { headL: [16.94, 1.99], headR: [8.95, 5.99], tailL: [-10.09, -12.45, 0], tailR: [-17.3, -8.84], deckUpL: [10.14, -8.99, 0], deckUpR: [-10.9, -19.51, 0], deckLoL: [10.14, -1.68, 0], deckLoR: [-10.9, -12.2, 0] },
    sw: { headL: [-9.14, 5.99], headR: [-17.12, 1.99], tailL: [17.12, -8.84], tailR: [9.9, -12.45, 0], deckUpL: [-10.33, -8.99, 0], deckUpR: [10.71, -19.51, 0], deckLoL: [-10.33, -1.68, 0], deckLoR: [10.71, -12.2, 0] },
  },
  bus_cmb_classic_b: {
    ne: { headL: [8.95, -10.95, 0], headR: [16.94, -6.96], tailL: [-17.3, 1.25], tailR: [-10.09, 4.86], deckUpL: [10.14, -19.13, 0], deckUpR: [-10.9, -8.61, 0], deckLoL: [10.14, -11.83, 0], deckLoR: [-10.9, -1.31, 0] },
    nw: { headL: [-17.12, -6.96], headR: [-9.14, -10.95, 0], tailL: [9.9, 4.86], tailR: [17.12, 1.25], deckUpL: [-10.33, -19.13, 0], deckUpR: [10.71, -8.61, 0], deckLoL: [-10.33, -11.83, 0], deckLoR: [10.71, -1.31, 0] },
    se: { headL: [16.94, 1.99], headR: [8.95, 5.99], tailL: [-10.09, -12.45, 0], tailR: [-17.3, -8.84], deckUpL: [10.14, -8.99, 0], deckUpR: [-10.9, -19.51, 0], deckLoL: [10.14, -1.68, 0], deckLoR: [-10.9, -12.2, 0] },
    sw: { headL: [-9.14, 5.99], headR: [-17.12, 1.99], tailL: [17.12, -8.84], tailR: [9.9, -12.45, 0], deckUpL: [-10.33, -8.99, 0], deckUpR: [10.71, -19.51, 0], deckLoL: [-10.33, -1.68, 0], deckLoR: [10.71, -12.2, 0] },
  },
  // 大嶼山巴士勝利二型: the same, out/nlb (LD7)
  bus_nlb_classic: {
    ne: { headL: [8.95, -10.95, 0], headR: [16.94, -6.96], tailL: [-17.3, 1.25], tailR: [-10.09, 4.86], deckUpL: [10.14, -19.13, 0], deckUpR: [-10.9, -8.61, 0], deckLoL: [10.14, -11.83, 0], deckLoR: [-10.9, -1.31, 0] },
    nw: { headL: [-17.12, -6.96], headR: [-9.14, -10.95, 0], tailL: [9.9, 4.86], tailR: [17.12, 1.25], deckUpL: [-10.33, -19.13, 0], deckUpR: [10.71, -8.61, 0], deckLoL: [-10.33, -11.83, 0], deckLoR: [10.71, -1.31, 0] },
    se: { headL: [16.94, 1.99], headR: [8.95, 5.99], tailL: [-10.09, -12.45, 0], tailR: [-17.3, -8.84], deckUpL: [10.14, -8.99, 0], deckUpR: [-10.9, -19.51, 0], deckLoL: [10.14, -1.68, 0], deckLoR: [-10.9, -12.2, 0] },
    sw: { headL: [-9.14, 5.99], headR: [-17.12, 1.99], tailL: [17.12, -8.84], tailR: [9.9, -12.45, 0], deckUpL: [-10.33, -8.99, 0], deckUpR: [10.71, -19.51, 0], deckLoL: [-10.33, -1.68, 0], deckLoR: [10.71, -12.2, 0] },
  },
  // 倫敦寶: projected from the 3D model by render_sprites.py, not calibrator-trimmed
  bus_cmb_dms: {
    ne: { headL: [9.17, -10.63, 0], headR: [16.38, -7.03], tailL: [-17.25, 1.49], tailR: [-9.05, 5.59], deckUpL: [9.97, -18.96, 0], deckUpR: [-10.35, -8.79, 0], deckLoL: [9.97, -11.65, 0], deckLoR: [-10.35, -1.49, 0] },
    nw: { headL: [-16.57, -7.03], headR: [-9.36, -10.63, 0], tailL: [8.86, 5.59], tailR: [17.07, 1.49], deckUpL: [-10.16, -18.96, 0], deckUpR: [10.16, -8.79, 0], deckLoL: [-10.16, -11.65, 0], deckLoR: [10.16, -1.49, 0] },
    se: { headL: [16.38, 2.52], headR: [9.17, 6.13], tailL: [-9.05, -11.29, 0], tailR: [-17.25, -7.19], deckUpL: [9.97, -8.6, 0], deckUpR: [-10.35, -18.77, 0], deckLoL: [9.97, -1.3, 0], deckLoR: [-10.35, -11.46, 0] },
    sw: { headL: [-9.36, 6.13], headR: [-16.57, 2.52], tailL: [17.07, -7.19], tailR: [8.86, -11.29, 0], deckUpL: [-10.16, -8.6, 0], deckUpR: [10.16, -18.77, 0], deckLoL: [-10.16, -1.3, 0], deckLoR: [10.16, -11.46, 0] },
  },
  // 九巴倫敦寶: the same, out/kmb (2D8)
  bus_kmb_dms: {
    ne: { headL: [9.17, -10.63, 0], headR: [16.38, -7.03], tailL: [-17.25, 1.49], tailR: [-9.05, 5.59], deckUpL: [9.97, -18.96, 0], deckUpR: [-10.35, -8.79, 0], deckLoL: [9.97, -11.65, 0], deckLoR: [-10.35, -1.49, 0] },
    nw: { headL: [-16.57, -7.03], headR: [-9.36, -10.63, 0], tailL: [8.86, 5.59], tailR: [17.07, 1.49], deckUpL: [-10.16, -18.96, 0], deckUpR: [10.16, -8.79, 0], deckLoL: [-10.16, -11.65, 0], deckLoR: [10.16, -1.49, 0] },
    se: { headL: [16.38, 2.52], headR: [9.17, 6.13], tailL: [-9.05, -11.29, 0], tailR: [-17.25, -7.19], deckUpL: [9.97, -8.6, 0], deckUpR: [-10.35, -18.77, 0], deckLoL: [9.97, -1.3, 0], deckLoR: [-10.35, -11.46, 0] },
    sw: { headL: [-9.36, 6.13], headR: [-16.57, 2.52], tailL: [17.07, -7.19], tailR: [8.86, -11.29, 0], deckUpL: [-10.16, -8.6, 0], deckUpR: [10.16, -18.77, 0], deckLoL: [-10.16, -1.3, 0], deckLoR: [10.16, -11.46, 0] },
  },
  // 中巴佳牌: projected from the 3D model by render_sprites.py, not calibrator-trimmed
  bus_cmb_guy_arab: {
    ne: { headL: [8.26, -10.63, 0], headR: [16.09, -6.72], tailL: [-16.62, 1.8], tailR: [-9.23, 5.5], deckUpL: [9.37, -18.37, 0], deckUpR: [-10.13, -8.62, 0], deckLoL: [9.37, -11.07, 0], deckLoR: [-10.13, -1.32, 0] },
    nw: { headL: [-16.09, -6.72], headR: [-8.26, -10.63, 0], tailL: [9.23, 5.5], tailR: [16.62, 1.8], deckUpL: [-9.37, -18.37, 0], deckUpR: [10.13, -8.62, 0], deckLoL: [-9.37, -11.07, 0], deckLoR: [10.13, -1.32, 0] },
    se: { headL: [15.9, 1.55], headR: [8.07, 5.46], tailL: [-9.42, -11.12, 0], tailR: [-16.81, -7.43], deckUpL: [9.19, -9, 0], deckUpR: [-10.32, -18.75, 0], deckLoL: [9.19, -1.69, 0], deckLoR: [-10.32, -11.44, 0] },
    sw: { headL: [-8.26, 5.46], headR: [-16.09, 1.55], tailL: [16.62, -7.43], tailR: [9.23, -11.12, 0], deckUpL: [-9.37, -9, 0], deckUpR: [10.13, -18.75, 0], deckLoL: [-9.37, -1.69, 0], deckLoR: [10.13, -11.44, 0] },
  },
  bus_cmb_dennis_condor: {
    ne: { headL: [11.65, -12.35, 0], headR: [18.45, -8.94], tailL: [-19.66, 2.23], tailR: [-11.95, 6.08], deckUpL: [12.25, -20.94, 0], deckUpR: [-13, -8.32, 0], deckLoL: [12.25, -13.63, 0], deckLoR: [-13, -1.01, 0] },
    nw: { headL: [-18.45, -8.94], headR: [-11.65, -12.35, 0], tailL: [11.95, 6.08], tailR: [19.66, 2.23], deckUpL: [-12.25, -20.94, 0], deckUpR: [13, -8.32, 0], deckLoL: [-12.25, -13.63, 0], deckLoR: [13, -1.01, 0] },
    se: { headL: [18.45, 2.7], headR: [11.65, 6.1], tailL: [-11.95, -13.57, 0], tailR: [-19.66, -9.72], deckUpL: [12.25, -8.69, 0], deckUpR: [-13, -21.32, 0], deckLoL: [12.25, -1.39, 0], deckLoR: [-13, -14.01, 0] },
    sw: { headL: [-11.65, 6.1], headR: [-18.45, 2.7], tailL: [19.66, -9.72], tailR: [11.95, -13.57, 0], deckUpL: [-12.25, -8.69, 0], deckUpR: [13, -21.32, 0], deckLoL: [-12.25, -1.39, 0], deckLoR: [13, -14.01, 0] },
  },
  bus_cmb_dennis_condor_white: {
    ne: { headL: [11.65, -12.35, 0], headR: [18.45, -8.94], tailL: [-19.66, 2.23], tailR: [-11.95, 6.08], deckUpL: [12.25, -20.94, 0], deckUpR: [-13, -8.32, 0], deckLoL: [12.25, -13.63, 0], deckLoR: [-13, -1.01, 0] },
    nw: { headL: [-18.45, -8.94], headR: [-11.65, -12.35, 0], tailL: [11.95, 6.08], tailR: [19.66, 2.23], deckUpL: [-12.25, -20.94, 0], deckUpR: [13, -8.32, 0], deckLoL: [-12.25, -13.63, 0], deckLoR: [13, -1.01, 0] },
    se: { headL: [18.45, 2.7], headR: [11.65, 6.1], tailL: [-11.95, -13.57, 0], tailR: [-19.66, -9.72], deckUpL: [12.25, -8.69, 0], deckUpR: [-13, -21.32, 0], deckLoL: [12.25, -1.39, 0], deckLoR: [-13, -14.01, 0] },
    sw: { headL: [-11.65, 6.1], headR: [-18.45, 2.7], tailL: [19.66, -9.72], tailR: [11.95, -13.57, 0], deckUpL: [-12.25, -8.69, 0], deckUpR: [13, -21.32, 0], deckLoL: [-12.25, -1.39, 0], deckLoR: [13, -14.01, 0] },
  },
  bus_cmb_dennis_condor_970: {
    ne: { headL: [11.65, -12.35, 0], headR: [18.45, -8.94], tailL: [-19.66, 2.23], tailR: [-11.95, 6.08], deckUpL: [12.25, -20.94, 0], deckUpR: [-13, -8.32, 0], deckLoL: [12.25, -13.63, 0], deckLoR: [-13, -1.01, 0] },
    nw: { headL: [-18.45, -8.94], headR: [-11.65, -12.35, 0], tailL: [11.95, 6.08], tailR: [19.66, 2.23], deckUpL: [-12.25, -20.94, 0], deckUpR: [13, -8.32, 0], deckLoL: [-12.25, -13.63, 0], deckLoR: [13, -1.01, 0] },
    se: { headL: [18.45, 2.7], headR: [11.65, 6.1], tailL: [-11.95, -13.57, 0], tailR: [-19.66, -9.72], deckUpL: [12.25, -8.69, 0], deckUpR: [-13, -21.32, 0], deckLoL: [12.25, -1.39, 0], deckLoR: [-13, -14.01, 0] },
    sw: { headL: [-11.65, 6.1], headR: [-18.45, 2.7], tailL: [19.66, -9.72], tailR: [11.95, -13.57, 0], deckUpL: [-12.25, -8.69, 0], deckUpR: [13, -21.32, 0], deckLoL: [-12.25, -1.39, 0], deckLoR: [13, -14.01, 0] },
  },
  bus_nwfb_dennis_condor: {
    ne: { headL: [11.65, -12.35, 0], headR: [18.45, -8.94], tailL: [-19.66, 2.23], tailR: [-11.95, 6.08], deckUpL: [12.25, -20.94, 0], deckUpR: [-13, -8.32, 0], deckLoL: [12.25, -13.63, 0], deckLoR: [-13, -1.01, 0] },
    nw: { headL: [-18.45, -8.94], headR: [-11.65, -12.35, 0], tailL: [11.95, 6.08], tailR: [19.66, 2.23], deckUpL: [-12.25, -20.94, 0], deckUpR: [13, -8.32, 0], deckLoL: [-12.25, -13.63, 0], deckLoR: [13, -1.01, 0] },
    se: { headL: [18.45, 2.7], headR: [11.65, 6.1], tailL: [-11.95, -13.57, 0], tailR: [-19.66, -9.72], deckUpL: [12.25, -8.69, 0], deckUpR: [-13, -21.32, 0], deckLoL: [12.25, -1.39, 0], deckLoR: [-13, -14.01, 0] },
    sw: { headL: [-11.65, 6.1], headR: [-18.45, 2.7], tailL: [19.66, -9.72], tailR: [11.95, -13.57, 0], deckUpL: [-12.25, -8.69, 0], deckUpR: [13, -21.32, 0], deckLoL: [-12.25, -1.39, 0], deckLoR: [13, -14.01, 0] },
  },
  // 城巴巨龍: projected from the model (bus-models-draft/dennis-dragon-ctb/out/sprites)
  bus_ctb_dragon: {
    ne: { headL: [13.44, -13.34, 0], headR: [19.64, -10.25], tailL: [-20.42, 2.13], tailR: [-12.65, 6.02], deckUpL: [13.73, -22.25, 0], deckUpR: [-13.73, -8.51, 0], deckLoL: [13.73, -14.94, 0], deckLoR: [-13.73, -1.21, 0] },
    nw: { headL: [-19.26, -10.25], headR: [-13.06, -13.34, 0], tailL: [13.03, 6.02], tailR: [20.8, 2.13], deckUpL: [-13.36, -22.25, 0], deckUpR: [14.11, -8.51, 0], deckLoL: [-13.36, -14.94, 0], deckLoR: [14.11, -1.21, 0] },
    se: { headL: [19.07, 3.19], headR: [12.87, 6.29], tailL: [-13.22, -14.4, 0], tailR: [-20.98, -10.52], deckUpL: [13.17, -8.51, 0], deckUpR: [-14.3, -22.25, 0], deckLoL: [13.17, -1.21, 0], deckLoR: [-14.3, -14.94, 0] },
    sw: { headL: [-13.62, 6.29], headR: [-19.82, 3.19], tailL: [20.23, -10.52], tailR: [12.46, -14.4, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 九巴巨龍: projected from the model (bus-models-draft/dennis-dragon-kmb/out/sprites)
  bus_kmb_dragon: {
    ne: { headL: [12.2, -12.04, 0], headR: [18.16, -9.07], tailL: [-19.32, 2.43], tailR: [-11.79, 6.2], deckUpL: [12.38, -21.1, 0], deckUpR: [-12.75, -8.53, 0], deckLoL: [12.38, -13.79, 0], deckLoR: [-12.75, -1.23, 0] },
    nw: { headL: [-18.34, -9.07], headR: [-12.39, -12.04, 0], tailL: [11.6, 6.2], tailR: [19.13, 2.43], deckUpL: [-12.57, -21.1, 0], deckUpR: [12.57, -8.53, 0], deckLoL: [-12.57, -13.79, 0], deckLoR: [12.57, -1.23, 0] },
    se: { headL: [18.16, 3.14], headR: [12.2, 6.11], tailL: [-11.79, -13.12, 0], tailR: [-19.32, -9.36], deckUpL: [12.38, -8.72, 0], deckUpR: [-12.75, -21.29, 0], deckLoL: [12.38, -1.41, 0], deckLoR: [-12.75, -13.98, 0] },
    sw: { headL: [-12.2, 6.11], headR: [-18.16, 3.14], tailL: [19.32, -9.36], tailR: [11.79, -13.12, 0], deckUpL: [-12.38, -8.72, 0], deckUpR: [12.75, -21.29, 0], deckLoL: [-12.38, -1.41, 0], deckLoR: [12.75, -13.98, 0] },
  },
  // 新巴 ADL Enviro500 MMC (光榮告別新巴): projected from the model (bus-models-draft/enviro500-mmc-hd, --livery nwfb)
  bus_nwfb_modern: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 九巴金色 ADL Enviro500 MMC (TV 1089): projected from the model (bus-models-draft/enviro500-mmc-hd, --livery kmbgold)
  bus_kmb_gold_e500: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 龍運 ADL Enviro500 MMC (UD 3393): projected from the model (bus-models-draft/enviro500-mmc-hd, --livery lwb)
  bus_lwb_e500: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  // 城巴機場快線 Cityflyer ADL Enviro500 MMC: projected from the model (bus-models-draft/enviro500-mmc-hd, --livery cityflyer)
  bus_ctb_cityflyer: {
    ne: { headL: [12.5, -15.23, 0], headR: [20.95, -11], tailL: [-20.68, 1.09], tailR: [-12.01, 5.43], deckUpL: [13.92, -22.25, 0], deckUpR: [-13.55, -8.51, 0], deckLoL: [13.92, -14.94, 0], deckLoR: [-13.55, -1.21, 0] },
    nw: { headL: [-19.63, -11], headR: [-11.18, -15.23, 0], tailL: [13.33, 5.43], tailR: [22, 1.09], deckUpL: [-12.6, -22.25, 0], deckUpR: [14.86, -8.51, 0], deckLoL: [-12.6, -14.94, 0], deckLoR: [14.86, -1.21, 0] },
    se: { headL: [19.63, 1.31], headR: [11.18, 5.53], tailL: [-13.33, -15.45, 0], tailR: [-22, -11.11], deckUpL: [12.6, -8.51, 0], deckUpR: [-14.86, -22.25, 0], deckLoL: [12.6, -1.21, 0], deckLoR: [-14.86, -14.94, 0] },
    sw: { headL: [-12.5, 5.53], headR: [-20.95, 1.31], tailL: [20.68, -11.11], tailR: [12.01, -15.45, 0], deckUpL: [-13.92, -8.51, 0], deckUpR: [13.55, -22.25, 0], deckLoL: [-13.92, -1.21, 0], deckLoR: [13.55, -14.94, 0] },
  },
  car_hrv: {
    ne: { headL: [3.84, -8.06, 0], headR: [8.11, -5.92], tailL: [-8.0, -2.62], tailR: [-4.15, -0.69] },
    nw: { headL: [-8.19, -5.92], headR: [-3.92, -8.06, 0], tailL: [4.07, -0.69], tailR: [7.92, -2.62] },
    se: { headL: [8.11, -2.0], headR: [3.84, 0.13], tailL: [-4.15, -8.62, 0], tailR: [-8.0, -6.69] },
    sw: { headL: [-3.92, 0.13], headR: [-8.19, -2.0], tailL: [7.92, -6.69], tailR: [4.07, -8.62, 0] },
  },
  car_odyssey: {
    ne: { headL: [4.81, -7.48, 0], headR: [8.63, -5.57], tailL: [-8.74, -1.76], tailR: [-3.93, 0.64] },
    nw: { headL: [-8.63, -5.57], headR: [-4.81, -7.48, 0], tailL: [3.93, 0.64], tailR: [8.74, -1.76] },
    se: { headL: [8.63, -0.93], headR: [4.81, 0.98], tailL: [-3.93, -8.26, 0], tailR: [-8.74, -5.86] },
    sw: { headL: [-4.81, 0.98], headR: [-8.63, -0.93], tailL: [8.74, -5.86], tailR: [3.93, -8.26, 0] },
  },
  car_odyssey2: {
    ne: { headL: [4.83, -7.6, 0], headR: [8.66, -5.68], tailL: [-8.56, -1.76], tailR: [-4.56, 0.24] },
    nw: { headL: [-8.66, -5.68], headR: [-4.83, -7.6, 0], tailL: [4.56, 0.24], tailR: [8.56, -1.76] },
    se: { headL: [8.66, -0.94], headR: [4.83, 0.98], tailL: [-4.56, -8.4, 0], tailR: [-8.56, -6.4] },
    sw: { headL: [-4.83, 0.98], headR: [-8.66, -0.94], tailL: [8.56, -6.4], tailR: [4.56, -8.4, 0] },
  },
  minibus_green: {
    ne: { headL: [7.24, -9.43, 0], headR: [12.39, -6.85], tailL: [-12.7, 0.21], tailR: [-7.38, 2.87] },
    nw: { headL: [-12.06, -6.85], headR: [-6.91, -9.43, 0], tailL: [7.71, 2.87], tailR: [13.03, 0.21] },
    se: { headL: [12.06, 0.39], headR: [6.91, 2.97], tailL: [-7.71, -9.83, 0], tailR: [-13.03, -7.17] },
    sw: { headL: [-7.24, 2.97], headR: [-12.39, 0.39], tailL: [12.7, -7.17], tailR: [7.38, -9.83, 0] },
  },
  minibus_red1: {
    ne: { headL: [7.24, -9.43, 0], headR: [12.39, -6.85], tailL: [-12.7, 0.21], tailR: [-7.38, 2.87] },
    nw: { headL: [-12.06, -6.85], headR: [-6.91, -9.43, 0], tailL: [7.71, 2.87], tailR: [13.03, 0.21] },
    se: { headL: [12.06, 0.39], headR: [6.91, 2.97], tailL: [-7.71, -9.83, 0], tailR: [-13.03, -7.17] },
    sw: { headL: [-7.24, 2.97], headR: [-12.39, 0.39], tailL: [12.7, -7.17], tailR: [7.38, -9.83, 0] },
  },
  minibus_red2: {
    ne: { headL: [8.03, -9.72, 0], headR: [12.18, -7.64], tailL: [-12.58, 0.18], tailR: [-7.35, 2.79] },
    nw: { headL: [-12.18, -7.64], headR: [-8.03, -9.72, 0], tailL: [7.35, 2.79], tailR: [12.58, 0.18] },
    se: { headL: [12.18, 0.38], headR: [8.03, 2.46], tailL: [-7.35, -9.79, 0], tailR: [-12.58, -7.17] },
    sw: { headL: [-8.03, 2.46], headR: [-12.18, 0.38], tailL: [12.58, -7.17], tailR: [7.35, -9.79, 0] },
  },
  minibus_green2: {
    ne: { headL: [8.03, -9.72, 0], headR: [12.18, -7.64], tailL: [-12.58, 0.18], tailR: [-7.35, 2.79] },
    nw: { headL: [-12.18, -7.64], headR: [-8.03, -9.72, 0], tailL: [7.35, 2.79], tailR: [12.58, 0.18] },
    se: { headL: [12.18, 0.38], headR: [8.03, 2.46], tailL: [-7.35, -9.79, 0], tailR: [-12.58, -7.17] },
    sw: { headL: [-8.03, 2.46], headR: [-12.18, 0.38], tailL: [12.58, -7.17], tailR: [7.35, -9.79, 0] },
  },
  school_bus1: {
    ne: { headL: [7.24, -9.43, 0], headR: [12.39, -6.85], tailL: [-12.7, 0.21], tailR: [-7.38, 2.87] },
    nw: { headL: [-12.06, -6.85], headR: [-6.91, -9.43, 0], tailL: [7.71, 2.87], tailR: [13.03, 0.21] },
    se: { headL: [12.06, 0.39], headR: [6.91, 2.97], tailL: [-7.71, -9.83, 0], tailR: [-13.03, -7.17] },
    sw: { headL: [-7.24, 2.97], headR: [-12.39, 0.39], tailL: [12.7, -7.17], tailR: [7.38, -9.83, 0] },
  },
  school_bus2: {
    ne: { headL: [8.03, -9.72, 0], headR: [12.18, -7.64], tailL: [-12.58, 0.18], tailR: [-7.35, 2.79] },
    nw: { headL: [-12.18, -7.64], headR: [-8.03, -9.72, 0], tailL: [7.35, 2.79], tailR: [12.58, 0.18] },
    se: { headL: [12.18, 0.38], headR: [8.03, 2.46], tailL: [-7.35, -9.79, 0], tailR: [-12.58, -7.17] },
    sw: { headL: [-8.03, 2.46], headR: [-12.18, 0.38], tailL: [12.58, -7.17], tailR: [7.35, -9.79, 0] },
  },
  taxi_red: {
    ne: { headL: [5.35, -7.56, 0], headR: [8.69, -5.89], tailL: [-9.02, -0.85], tailR: [-4.67, 1.33] },
    nw: { headL: [-8.77, -5.89], headR: [-5.44, -7.56, 0], tailL: [4.59, 1.33], tailR: [8.94, -0.85] },
    se: { headL: [8.69, -0.62], headR: [5.35, 1.05], tailL: [-4.67, -7.77, 0], tailR: [-9.02, -5.6] },
    sw: { headL: [-5.44, 1.05], headR: [-8.77, -0.62], tailL: [8.94, -5.6], tailR: [4.59, -7.77, 0] },
  },
  taxi_green: {
    ne: { headL: [5.35, -7.56, 0], headR: [8.69, -5.89], tailL: [-9.02, -0.85], tailR: [-4.67, 1.33] },
    nw: { headL: [-8.77, -5.89], headR: [-5.44, -7.56, 0], tailL: [4.59, 1.33], tailR: [8.94, -0.85] },
    se: { headL: [8.69, -0.62], headR: [5.35, 1.05], tailL: [-4.67, -7.77, 0], tailR: [-9.02, -5.6] },
    sw: { headL: [-5.44, 1.05], headR: [-8.77, -0.62], tailL: [8.94, -5.6], tailR: [4.59, -7.77, 0] },
  },
  taxi_blue: {
    ne: { headL: [5.35, -7.56, 0], headR: [8.69, -5.89], tailL: [-9.02, -0.85], tailR: [-4.67, 1.33] },
    nw: { headL: [-8.77, -5.89], headR: [-5.44, -7.56, 0], tailL: [4.59, 1.33], tailR: [8.94, -0.85] },
    se: { headL: [8.69, -0.62], headR: [5.35, 1.05], tailL: [-4.67, -7.77, 0], tailR: [-9.02, -5.6] },
    sw: { headL: [-5.44, 1.05], headR: [-8.77, -0.62], tailL: [8.94, -5.6], tailR: [4.59, -7.77, 0] },
  },
  truck_basic: {
    ne: { headL: [5.81, -9.93, 0], headR: [11.16, -7.25], tailL: [-12.04, -0.33], tailR: [-6.62, 2.38] },
    nw: { headL: [-11.16, -7.25], headR: [-5.81, -9.93, 0], tailL: [6.62, 2.38], tailR: [12.04, -0.33] },
    se: { headL: [11.05, -1.55], headR: [5.7, 1.13], tailL: [-6.73, -9.76, 0], tailR: [-12.14, -7.05] },
    sw: { headL: [-5.91, 1.13], headR: [-11.26, -1.55], tailL: [11.93, -7.05], tailR: [6.52, -9.76, 0] },
  },
  truck_logistic: {
    ne: { headL: [5.81, -10.03, 0], headR: [11.16, -7.35], tailL: [-11.39, -0.02], tailR: [-6.95, 2.2] },
    nw: { headL: [-11.05, -7.35], headR: [-5.7, -10.03, 0], tailL: [7.06, 2.2], tailR: [11.5, -0.02] },
    se: { headL: [11.05, -1.44], headR: [5.7, 1.23], tailL: [-7.06, -9.09, 0], tailR: [-11.5, -6.87] },
    sw: { headL: [-5.81, 1.23], headR: [-11.16, -1.44], tailL: [11.39, -6.87], tailR: [6.95, -9.09, 0] },
  },
  truck_fish: {
    ne: { headL: [5.81, -10.13, 0], headR: [11.16, -7.45], tailL: [-11.47, -0.25], tailR: [-7.21, 1.88] },
    nw: { headL: [-11.16, -7.45], headR: [-5.81, -10.13, 0], tailL: [7.21, 1.88], tailR: [11.47, -0.25] },
    se: { headL: [11.05, -1.34], headR: [5.7, 1.34], tailL: [-7.32, -9.28, 0], tailR: [-11.58, -7.16] },
    sw: { headL: [-5.91, 1.34], headR: [-11.26, -1.34], tailL: [11.37, -7.16], tailR: [7.11, -9.28, 0] },
  },
  truck_gas: {
    ne: { headL: [5.37, -9.11, 0], headR: [10.23, -6.68], tailL: [-10.25, -0.02], tailR: [-6.22, 2.0] },
    nw: { headL: [-10.13, -6.68], headR: [-5.27, -9.11, 0], tailL: [6.31, 2.0], tailR: [10.35, -0.02] },
    se: { headL: [10.13, -1.31], headR: [5.27, 1.12], tailL: [-6.31, -8.25, 0], tailR: [-10.35, -6.24] },
    sw: { headL: [-5.37, 1.12], headR: [-10.23, -1.31], tailL: [10.25, -6.24], tailR: [6.22, -8.25, 0] },
  },
  van_plain: {
    ne: { headL: [4.84, -8.81, 0], headR: [9.04, -6.71], tailL: [-9.25, -2.23], tailR: [-4.36, 0.22] },
    nw: { headL: [-9.04, -6.71], headR: [-4.84, -8.81, 0], tailL: [4.36, 0.22], tailR: [9.25, -2.23] },
    se: { headL: [9.04, -1.79], headR: [4.84, 0.31], tailL: [-4.36, -8.95, 0], tailR: [-9.25, -6.5] },
    sw: { headL: [-4.84, 0.31], headR: [-9.04, -1.79], tailL: [9.25, -6.5], tailR: [4.36, -8.95, 0] },
  },
  van_garden: {
    ne: { headL: [4.84, -8.81, 0], headR: [9.04, -6.71], tailL: [-9.25, -2.23], tailR: [-4.36, 0.22] },
    nw: { headL: [-9.04, -6.71], headR: [-4.84, -8.81, 0], tailL: [4.36, 0.22], tailR: [9.25, -2.23] },
    se: { headL: [9.04, -1.79], headR: [4.84, 0.31], tailL: [-4.36, -8.95, 0], tailR: [-9.25, -6.5] },
    sw: { headL: [-4.84, 0.31], headR: [-9.04, -1.79], tailL: [9.25, -6.5], tailR: [4.36, -8.95, 0] },
  },
  van_silver: {
    ne: { headL: [4.84, -8.81, 0], headR: [9.04, -6.71], tailL: [-9.25, -2.23], tailR: [-4.36, 0.22] },
    nw: { headL: [-9.04, -6.71], headR: [-4.84, -8.81, 0], tailL: [4.36, 0.22], tailR: [9.25, -2.23] },
    se: { headL: [9.04, -1.79], headR: [4.84, 0.31], tailL: [-4.36, -8.95, 0], tailR: [-9.25, -6.5] },
    sw: { headL: [-4.84, 0.31], headR: [-9.04, -1.79], tailL: [9.25, -6.5], tailR: [4.36, -8.95, 0] },
  },
  van_namkee: {
    ne: { headL: [4.84, -8.81, 0], headR: [9.04, -6.71], tailL: [-9.25, -2.23], tailR: [-4.36, 0.22] },
    nw: { headL: [-9.04, -6.71], headR: [-4.84, -8.81, 0], tailL: [4.36, 0.22], tailR: [9.25, -2.23] },
    se: { headL: [9.04, -1.79], headR: [4.84, 0.31], tailL: [-4.36, -8.95, 0], tailR: [-9.25, -6.5] },
    sw: { headL: [-4.84, 0.31], headR: [-9.04, -1.79], tailL: [9.25, -6.5], tailR: [4.36, -8.95, 0] },
  },
  icecream_van: {
    ne: { headL: [4.97, -8.29, 0], headR: [9.01, -6.27], tailL: [-9.13, -0.19], tailR: [-4.49, 2.14] },
    nw: { headL: [-9.09, -6.27], headR: [-5.06, -8.29, 0], tailL: [4.4, 2.14], tailR: [9.05, -0.19] },
    se: { headL: [9.01, -1.56], headR: [4.97, 0.46], tailL: [-4.49, -7.25, 0], tailR: [-9.13, -4.93] },
    sw: { headL: [-5.06, 0.46], headR: [-9.09, -1.56], tailL: [9.05, -4.93], tailR: [4.4, -7.25, 0] },
  },
};

function smoothTrafficLightStep(value) {
  const t = Math.max(0, Math.min(1, Number(value) || 0));
  return t * t * (3 - 2 * t);
}

function computeTrafficLightStrength(
  nightAlpha,
  weatherAlpha,
  config = TRAFFIC_LIGHT_CONFIG,
) {
  const nightRange = Math.max(1e-6, config.nightFullAlpha - config.nightOnsetAlpha);
  const weatherRange = Math.max(1e-6, config.weatherFullAlpha - config.weatherOnsetAlpha);
  const night = smoothTrafficLightStep(
    ((Number(nightAlpha) || 0) - config.nightOnsetAlpha) / nightRange,
  );
  const weather = smoothTrafficLightStep(
    ((Number(weatherAlpha) || 0) - config.weatherOnsetAlpha) / weatherRange,
  ) * config.weatherMaximumStrength;
  return Math.max(night, weather);
}

function getTrafficLightProfile(model) {
  return TRAFFIC_LIGHT_PROFILES[model?.category] ?? TRAFFIC_LIGHT_PROFILES.car;
}

// Merge order: a live calibration override (traffic-light-calibrator.js) wins,
// then a baked per-model model.lightAnchors, then the per-category default set.
function getTrafficVehicleLightAnchors(model) {
  const override = typeof getTrafficLightCalibrationOverride === 'function'
    ? getTrafficLightCalibrationOverride(model?.id)
    : null;
  return override || model?.lightAnchors || getTrafficLightProfile(model).anchors;
}

function getTrafficVehicleLightPose(position, anchors, direction = 'ne') {
  const carAnchors = TRAFFIC_LIGHT_PROFILES.car.anchors;
  const set = anchors?.[direction] || anchors?.ne
    || carAnchors[direction] || carAnchors.ne;
  const baseX = Number(position?.x) || 0;
  const baseY = Number(position?.y) || 0;
  const pts = {};
  for (const key in set) {
    const value = set[key];
    if (!Array.isArray(value)) continue;
    const [ox, oy] = trafficLampXY(value);
    pts[key] = { x: baseX + ox, y: baseY + oy, on: trafficLampIsOn(value) };
  }
  return { direction, pts };
}

function ensureTrafficLightTextures(scene) {
  if (!scene?.textures?.exists || !scene?.make?.graphics) return false;
  const headReady = scene.textures.exists(TRAFFIC_LIGHT_CONFIG.headlightTextureKey);
  const tailReady = scene.textures.exists(TRAFFIC_LIGHT_CONFIG.taillightTextureKey);
  const deckReady = scene.textures.exists(TRAFFIC_LIGHT_CONFIG.deckTubeTextureKey);
  if (headReady && tailReady && deckReady) return true;

  const graphic = scene.make.graphics({ x: 0, y: 0, add: false });
  if (!graphic) return false;
  if (!headReady) {
    // One warm headlamp: soft outer halo, a bright core, and a faint vertical
    // and horizontal streak so it reads as a lamp rather than a plain dot. Two
    // of these placed per vehicle make the pair.
    graphic.fillStyle(0xffd27a, 0.07);
    graphic.fillCircle(11, 11, 10);
    graphic.fillStyle(0xffdd93, 0.16);
    graphic.fillCircle(11, 11, 6);
    graphic.fillStyle(0xffe9b8, 0.4);
    graphic.fillCircle(11, 11, 3.4);
    graphic.fillStyle(0xfff6da, 0.97);
    graphic.fillCircle(11, 11, 1.5);
    graphic.fillStyle(0xfff2cf, 0.28);
    graphic.fillRect(10.2, 1, 1.6, 20);
    graphic.fillRect(1, 10.2, 20, 1.6);
    graphic.generateTexture(TRAFFIC_LIGHT_CONFIG.headlightTextureKey, 22, 22);
    graphic.clear();
  }
  if (!tailReady) {
    // One red tail lamp - smaller, no streaks.
    graphic.fillStyle(0xff2a1e, 0.14);
    graphic.fillCircle(8, 8, 7);
    graphic.fillStyle(0xff3324, 0.5);
    graphic.fillCircle(8, 8, 3.4);
    graphic.fillStyle(0xff6a4a, 0.95);
    graphic.fillCircle(8, 8, 1.5);
    graphic.generateTexture(TRAFFIC_LIGHT_CONFIG.taillightTextureKey, 16, 16);
    graphic.clear();
  }
  if (!deckReady) {
    // A cool fluorescent bar: soft outer bloom, a bright inner strip, a white
    // core line. Drawn once at unit length and stretched between the calibrated
    // endpoint anchors for each deck.
    graphic.fillStyle(0xdfe9ff, 0.11);
    graphic.fillRect(0, 0, 64, 10);
    graphic.fillStyle(0xecf2ff, 0.46);
    graphic.fillRect(2, 3, 60, 4);
    graphic.fillStyle(0xffffff, 0.95);
    graphic.fillRect(2, 4.4, 60, 1.2);
    graphic.generateTexture(TRAFFIC_LIGHT_CONFIG.deckTubeTextureKey, 64, 10);
  }
  graphic.destroy?.();
  return scene.textures.exists(TRAFFIC_LIGHT_CONFIG.headlightTextureKey)
    && scene.textures.exists(TRAFFIC_LIGHT_CONFIG.taillightTextureKey)
    && scene.textures.exists(TRAFFIC_LIGHT_CONFIG.deckTubeTextureKey);
}

// The lamp strength is identical for every vehicle in a frame and its inputs
// (night + weather overlay alpha) only move on the 100ms day/night cadence, so
// updateDynamicLighting caches the fresh value on scene.trafficLightStrength and
// the per-vehicle path just reads it. computeRuntimeTrafficLightStrength is the
// fallback for the first few frames before that cadence runs, and for tests.
function computeRuntimeTrafficLightStrength(scene) {
  const timeMinutes = typeof getGameTimeOfDayMinutes === 'function'
    ? getGameTimeOfDayMinutes()
    : 12 * 60;
  // scene.nightRawAlpha is the unsplit keyframe curve this ramp is calibrated
  // against; nightOverlay.alpha is now only the atmosphere share of it.
  const nightAlpha = Number.isFinite(Number(scene?.nightRawAlpha))
    ? Number(scene.nightRawAlpha)
    : (typeof getNightOverlayAlpha === 'function' ? getNightOverlayAlpha(timeMinutes) : 0);
  const weatherAlpha = Number.isFinite(Number(scene?.weatherOverlay?.alpha))
    ? Number(scene.weatherOverlay.alpha)
    : (typeof getWeatherOverlayAlpha === 'function' ? getWeatherOverlayAlpha() : 0);
  return computeTrafficLightStrength(nightAlpha, weatherAlpha);
}

function getRuntimeTrafficLightStrength(scene) {
  const cached = Number(scene?.trafficLightStrength);
  return Number.isFinite(cached) ? cached : computeRuntimeTrafficLightStrength(scene);
}

function createTrafficVehicleLights(scene, vehicle) {
  if (!vehicle || !ensureTrafficLightTextures(scene)) return false;
  const profile = getTrafficLightProfile(vehicle.model);
  const additiveBlend = typeof Phaser !== 'undefined' ? Phaser.BlendModes.ADD : 'ADD';
  const makeLamp = (textureKey, spriteScale) => {
    const lamp = scene.add.image(0, 0, textureKey);
    addToRenderLayer(scene, lamp, 'objectLayer');
    lamp.setOrigin(0.5, 0.5);
    lamp.setScale(spriteScale);
    lamp.setMask(scene.worldMask);
    lamp.setBlendMode?.(additiveBlend);
    lamp.setAlpha(0);
    lamp.setVisible(false);
    if (typeof markVehicleTrackerDynamicObject === 'function') markVehicleTrackerDynamicObject(lamp);
    return lamp;
  };
  const headKey = TRAFFIC_LIGHT_CONFIG.headlightTextureKey;
  const tailKey = TRAFFIC_LIGHT_CONFIG.taillightTextureKey;
  vehicle.scene = scene;
  vehicle.lampSprites = {
    headL: makeLamp(headKey, profile.headScale),
    headR: makeLamp(headKey, profile.headScale),
    tailL: makeLamp(tailKey, profile.tailScale),
    tailR: makeLamp(tailKey, profile.tailScale),
  };
  // Buses get two interior fluorescent tubes (upper + lower deck) - a stretched
  // bar sprite each, spanning that deck's calibrated endpoint anchors.
  if (profile.deck) {
    const tubeKey = TRAFFIC_LIGHT_CONFIG.deckTubeTextureKey;
    vehicle.tubeSprites = {};
    for (let i = 0; i < TRAFFIC_LIGHT_DECK_TUBES.length; i++) {
      vehicle.tubeSprites[TRAFFIC_LIGHT_DECK_TUBES[i].key] = makeLamp(tubeKey, 1);
    }
  }
  vehicle.lightDirection = 'ne';
  vehicle.lightsVisible = false;
  return true;
}

function forEachTrafficVehicleLamp(vehicle, visit) {
  const lamps = vehicle?.lampSprites;
  if (!lamps) return;
  for (let i = 0; i < TRAFFIC_LIGHT_EXTERIOR_LAMPS.length; i++) {
    const lamp = lamps[TRAFFIC_LIGHT_EXTERIOR_LAMPS[i]];
    if (lamp) visit(lamp, TRAFFIC_LIGHT_EXTERIOR_LAMPS[i]);
  }
}

function forEachTrafficVehicleTube(vehicle, visit) {
  const tubes = vehicle?.tubeSprites;
  if (!tubes) return;
  for (let i = 0; i < TRAFFIC_LIGHT_DECK_TUBES.length; i++) {
    const desc = TRAFFIC_LIGHT_DECK_TUBES[i];
    const bar = tubes[desc.key];
    if (bar) visit(bar, desc);
  }
}

function setTrafficVehicleLightDepth(vehicle, position) {
  if (!position) return;
  const depth = getTrafficVehicleDepth(vehicle, position);
  forEachTrafficVehicleLamp(vehicle, (lamp, key) => {
    lamp.setDepth?.(depth + (key[0] === 'h' ? 0.12 : 0.14));
  });
  forEachTrafficVehicleTube(vehicle, (bar) => bar.setDepth?.(depth + 0.1));
}

function updateTrafficVehicleLights(vehicle, position, forceDepth = false, preserveDirection = false) {
  const lamps = vehicle?.lampSprites;
  if (!lamps || !position) return;

  const scene = vehicle.scene;
  // The calibrator forces every lamp fully lit so offsets can be judged in
  // daylight; otherwise the shared per-frame strength decides.
  const strength = scene?.trafficLightCalibrationActive
    ? 1
    : getRuntimeTrafficLightStrength(scene);
  const visible = strength > TRAFFIC_LIGHT_CONFIG.visibleThreshold;

  // Daytime is the common case. Once the lamps are dark there is nothing to
  // pose or move, so skip the lookup and the transform writes entirely and only
  // touch the sprites on the frame they actually switch off.
  if (!visible) {
    if (vehicle.lightsVisible !== false) {
      forEachTrafficVehicleLamp(vehicle, (lamp) => { lamp.setVisible(false).setAlpha(0); });
      forEachTrafficVehicleTube(vehicle, (bar) => { bar.setVisible(false).setAlpha(0); });
      vehicle.lightsVisible = false;
    }
    return;
  }

  const anchors = getTrafficVehicleLightAnchors(vehicle.model);
  // The vehicle body sprite has already picked its four-view render this frame;
  // pin the lamps to the same view so a curve can never desync them.
  const direction = (!preserveDirection && (position.dx || position.dy))
    ? getTrafficTextureDirection(
      position.dx, position.dy, vehicle.textureDirection || vehicle.lightDirection || 'ne',
    )
    : (vehicle.textureDirection || vehicle.lightDirection || 'ne');
  const { pts } = getTrafficVehicleLightPose(position, anchors, direction);
  vehicle.lightDirection = direction;
  const headAlpha = strength * 0.92;
  forEachTrafficVehicleLamp(vehicle, (lamp, key) => {
    const p = pts[key];
    if (!p || !p.on) { lamp.setVisible(false).setAlpha(0); return; }
    lamp.setPosition(p.x, p.y).setVisible(true).setAlpha(key[0] === 'h' ? headAlpha : strength);
  });
  forEachTrafficVehicleTube(vehicle, (bar, desc) => {
    const a = pts[desc.a];
    const b = pts[desc.b];
    if (!a || !b || !a.on || !b.on) { bar.setVisible(false).setAlpha(0); return; }
    const dxt = b.x - a.x;
    const dyt = b.y - a.y;
    bar.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2);
    bar.setRotation(Math.atan2(dyt, dxt));
    bar.setDisplaySize(Math.hypot(dxt, dyt) || 1, TRAFFIC_LIGHT_CONFIG.deckTubeThickness);
    bar.setVisible(true).setAlpha(strength * 0.8);
  });
  vehicle.lightsVisible = true;
  if (forceDepth) setTrafficVehicleLightDepth(vehicle, position);
}

// Cooldown is counted in displayed minutes — the same clock basis weather and
// the calendar use (see game-clock.js's header comment) — not raw real ms.
// It used to be a flat 90-180 real seconds, timed back when weather rerolled
// almost continuously in real time, so waiting for a clear/cloudy window to
// spawn in was nearly free. Since weather moved onto the day/night clock
// (a condition now holds 5-11 displayed hours, and only ~30-55% of rolls are
// clear/cloudy depending on season) that real-time cooldown routinely expired
// and then sat idle for a whole weather-holding period waiting for a
// qualifying roll, on top of the 23:00-06:00 quiet hours excluding another
// ~29% of the day — the van all but vanished. Values below are shortened to
// compensate for that lost eligible time, so the felt cadence during
// clear/cloudy daytime is back to roughly what it was originally.
const ICE_CREAM_EVENT_CONFIG = Object.freeze({
  initialCooldownMinMinutes: 15,
  initialCooldownMaxMinutes: 45,
  cooldownMinMinutes: 30,
  cooldownMaxMinutes: 90,
  retryCooldownMs: 5000,
  parkingOffsetTiles: 0.42,
  parkingCurveLeadTiles: 0.38,
  musicDurationFallbackMs: 22422,
  musicBaseVolume: 0.55,
});
const ICE_CREAM_AUDIO_KEY = 'event_ice_cream_truck';
const ICE_CREAM_EDUCATION_TARGET_TYPES = Object.freeze([
  'primary_school',
  'secondary_school',
  'community_college',
  'university',
]);
const ICE_CREAM_VISITOR_ATTRACTION_TYPES = Object.freeze([
  'exhibition_center',
  'cultural_center',
  'space_museum',
  'buddha_statue',
  'heritage_temple',
  'grand_temple',
  'heritage_church',
  'indoor_coliseum',
  'murray_house',
  'ocean_park',
  'football_stadium',
  'walled_city_park',
  'wetland_park',
  'racecourse',
]);
const ICE_CREAM_TARGET_TYPES = Object.freeze([
  ...ICE_CREAM_EDUCATION_TARGET_TYPES,
  ...ICE_CREAM_VISITOR_ATTRACTION_TYPES,
]);

const TRAFFIC_DIRECTIONS = Object.freeze(['ne', 'nw', 'se', 'sw']);
const TRAFFIC_LOGICAL_DIRECTIONS = Object.freeze({
  n: Object.freeze({ row: -1, col: 0 }),
  e: Object.freeze({ row: 0, col: 1 }),
  s: Object.freeze({ row: 1, col: 0 }),
  w: Object.freeze({ row: 0, col: -1 }),
});
const TRAFFIC_OPPOSITE_DIRECTION = Object.freeze({
  n: 's',
  e: 'w',
  s: 'n',
  w: 'e',
});

function createTrafficDirectionAssets(id, folder, baseName) {
  return Object.freeze(Object.fromEntries(TRAFFIC_DIRECTIONS.map((direction) => {
    const suffix = direction.toUpperCase();
    return [
      direction,
      Object.freeze({
        key: `traffic_${id}_${direction}`,
        path: `Models/traffic/${folder}/${baseName}${suffix}.png`,
      }),
    ];
  })));
}

// Every bus drawn at 0.93 of its sprite's size (Norton 2026-12-26, 方案 2): the sprites (scale 0.18816, the Blender
// renders' and skew-bus.py's) came out about 1.25 x true size at 20 m a tile, against 1.15 - 1.2 for the cars; at
// 0.93 a bus stands to the cars as it does in life. Its drawn length and its lamps (screen px from the origin, as
// TRAFFIC_LIGHT_ANCHOR_OVERRIDES holds them at the sprite's own scale) go down with it. A lamp block re-baked by the
// calibrator is at the drawn size: divide it by BUS_DRAW_FACTOR before it goes into the overrides.
const BUS_DRAW_FACTOR = 0.93;

function scaleTrafficLightAnchors(anchors, k) {
  if (!anchors || k === 1) return anchors;
  const out = {};
  for (const [view, lamps] of Object.entries(anchors)) {
    out[view] = {};
    for (const [lamp, v] of Object.entries(lamps)) {
      out[view][lamp] = Array.isArray(v) ? v.map((n, i) => (i < 2 ? Math.round(n * k * 100) / 100 : n)) : v;
    }
  }
  return out;
}

function createTrafficModel({
  id,
  category,
  folder,
  baseName,
  scale,
  weight,
  speedFactor,
  headwayFactor,
  lengthTiles,
  originY,
  lightAnchors,
  schoolBus = false,
}) {
  const k = category === 'bus' ? BUS_DRAW_FACTOR : 1;
  const drawnLength = lengthTiles ?? Math.max(0.2, headwayFactor * 0.65 - 0.12);
  return Object.freeze({
    id,
    category,
    scale: Math.round(scale * k * 1e6) / 1e6,
    weight,
    schoolBus,         // out at school run times only, in places of its own (getTrafficSchoolBusQuota)
    speedFactor,
    headwayFactor,
    // how long it is drawn, in tiles (its NE picture's opaque width at its scale, 2026-11-28)
    lengthTiles: Math.round(drawnLength * k * 1000) / 1000,
    originX: 0.5,
    originY,
    directions: createTrafficDirectionAssets(id, folder, baseName),
    // Per-model lamp anchors: an explicit arg wins, else the calibrated block in
    // TRAFFIC_LIGHT_ANCHOR_OVERRIDES, else null -> per-category defaults.
    lightAnchors: scaleTrafficLightAnchors(lightAnchors ?? TRAFFIC_LIGHT_ANCHOR_OVERRIDES[id] ?? null, k),
  });
}

// headwayFactor x minimumHeadwayTiles is the distance kept, centre to centre, behind the vehicle
// ahead: each model's is its drawn length (lengthTiles) and a gap of TRAFFIC_FOLLOW_GAP_TILES, so no
// two vehicles following each other are drawn one in the other (Norton, 2026-11-28: 巴士行走時都疊在
// 一起了 / 所有交通都唔好疊埋一齊 - a double-decker, 0.76 of a tile, kept 0.65 behind a bus).
// (Norton, 2026-11-28: 車與車之間留少少空隙，唔好貼到實一實)
const TRAFFIC_FOLLOW_GAP_TILES = 0.15;
const TRAFFIC_MODEL_REGISTRY = Object.freeze([
  createTrafficModel({
    // 九巴 ADL Enviro500 MMC, 12 m (bus-models-draft/enviro500-mmc-hd, --livery kmbred), in place of the hand art
    id: 'bus_kmb', category: 'bus', folder: 'bus', baseName: 'kmbEnviro500Mmc',
    scale: 0.18816, weight: 6, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 城巴 Dennis Trident, Alexander ALX500, 12 m (bus-models-draft/dennis-trident-alx500-hd, --livery ctb): 2309
    // (the company's 城巴三叉戟 alone now: the street's Citybus is the Enviro500, below; Norton: 取代ALX500做街上城巴)
    id: 'bus_citybus', category: 'bus', folder: 'bus', baseName: 'ctbTridentAlx500',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 大嶼山巴士 ADL Enviro500 MMC, 12 m (bus-models-draft/enviro500-mmc-hd, --livery nlb): the company's only
    id: 'bus_nlb_e500', category: 'bus', folder: 'bus', baseName: 'nlbEnviro500Mmc',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 城巴 ADL Enviro500 MMC, 12 m (bus-models-draft/enviro500-mmc-hd, --livery ctb): the street's Citybus
    id: 'bus_ctb_e500', category: 'bus', folder: 'bus', baseName: 'ctbEnviro500Mmc',
    scale: 0.18816, weight: 4, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  // the rest of the company's designs (skew-bus.py): 10 m two-axle buses drawn 0.63 tiles long, set a
  // little lower on their sprite (originY) so their footprint sits on the lane as the 12 m ones do
  createTrafficModel({
    // 九巴 Leyland Victory II (勝利二型), 9.7 m: rendered from the 3D model (bus-models-draft/leyland-victory2, --livery kmb)
    id: 'bus_kmb_classic', category: 'bus', folder: 'bus', baseName: 'kmbVictory2',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.6, originY: 0.82,
  }),
  createTrafficModel({
    // 中巴 Leyland Victory II (勝利二型): the same model, --livery cmb (LV127)
    id: 'bus_cmb_classic_a', category: 'bus', folder: 'bus', baseName: 'cmbVictory2A',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.6, originY: 0.82,
  }),
  createTrafficModel({
    // 中巴 Leyland Victory II (勝利二型): the same model, --livery cmb_lv18 (LV18, the hot line advert)
    id: 'bus_cmb_classic_b', category: 'bus', folder: 'bus', baseName: 'cmbVictory2B',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.6, originY: 0.82,
  }),
  createTrafficModel({
    // 大嶼山巴士 Leyland Victory II (勝利二型): the same model, --livery nlb (LD7)
    id: 'bus_nlb_classic', category: 'bus', folder: 'bus', baseName: 'nlbVictory2',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.6, originY: 0.82,
  }),
  // 倫敦寶 (2026-12-25): the ex-London Daimler Fleetline in China Motor Bus colours, rendered from the 3D
  // model in bus-models-draft/dms-fleetline (render_sprites.py) - 9.4 m long, its lamps projected
  createTrafficModel({
    id: 'bus_cmb_dms', category: 'bus', folder: 'bus', baseName: 'cmbDms',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.62, originY: 0.82,
  }),
  createTrafficModel({
    // 九巴倫敦寶: the same model, --livery kmb (2D8)
    id: 'bus_kmb_dms', category: 'bus', folder: 'bus', baseName: 'kmbDms',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.62, originY: 0.82,
  }),
  // 中巴佳牌 (2026-12-25): the front-engined Guy Arab V, China Motor Bus's LX class, rendered from the 3D
  // model in bus-models-draft/guy-arab-lx (render_sprites.py) - 9.1 m long, its lamps projected
  createTrafficModel({
    id: 'bus_cmb_guy_arab', category: 'bus', folder: 'bus', baseName: 'cmbGuyArabLx',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.18, lengthTiles: 0.6, originY: 0.82,
  }),
  createTrafficModel({
    id: 'bus_cmb_dennis_condor', category: 'bus', folder: 'bus', baseName: 'cmbDennisCondorDa',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.34, lengthTiles: 0.69, originY: 0.82,
  }),
  createTrafficModel({
    id: 'bus_cmb_dennis_condor_white', category: 'bus', folder: 'bus', baseName: 'cmbDennisCondorDaWhite',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.34, lengthTiles: 0.69, originY: 0.82,
  }),
  createTrafficModel({
    // 西隧巴士970號: the same model, --livery w970 (DA37)
    id: 'bus_cmb_dennis_condor_970', category: 'bus', folder: 'bus', baseName: 'cmbDennisCondorDa970',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.34, lengthTiles: 0.69, originY: 0.82,
  }),
  createTrafficModel({
    id: 'bus_nwfb_dennis_condor', category: 'bus', folder: 'bus', baseName: 'nwfbDennisCondorDa',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.34, lengthTiles: 0.69, originY: 0.82,
  }),
  createTrafficModel({
    // 城巴巨龍 (ctb_olympian_double_decker): Citybus's Dennis Dragon from the 3D model (bus-models-draft/dennis-dragon-ctb), 12 m
    id: 'bus_ctb_dragon', category: 'bus', folder: 'bus', baseName: 'ctbDennisDragon',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 九巴巨龍 (kmb_cream_red_double_decker): the KMB Dennis Dragon from the 3D model (bus-models-draft/dennis-dragon-kmb), 11.2 m
    id: 'bus_kmb_dragon', category: 'bus', folder: 'bus', baseName: 'kmbDennisDragon',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.32, lengthTiles: 0.67, originY: 0.82,
  }),
  createTrafficModel({
    id: 'bus_nwfb_modern', category: 'bus', folder: 'bus', baseName: 'nwfbEnviro500Mmc',   // 新巴 Enviro500 MMC, 光榮告別新巴
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 九巴金色 ADL Enviro500 MMC (TV 1089), 12 m (bus-models-draft/enviro500-mmc-hd, --livery kmbgold)
    id: 'bus_kmb_gold_e500', category: 'bus', folder: 'bus', baseName: 'kmbGoldEnviro500Mmc',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 龍運 ADL Enviro500 MMC (UD 3393), 12 m (bus-models-draft/enviro500-mmc-hd, --livery lwb)
    id: 'bus_lwb_e500', category: 'bus', folder: 'bus', baseName: 'lwbEnviro500Mmc',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 城巴機場快線 Cityflyer ADL Enviro500 MMC, 12 m (bus-models-draft/enviro500-mmc-hd, --livery cityflyer)
    id: 'bus_ctb_cityflyer', category: 'bus', folder: 'bus', baseName: 'cityflyerEnviro500Mmc',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 九巴 Dennis Trident, Alexander ALX500, 12 m (KW 376; bus-models-draft/dennis-trident-alx500-hd, --livery kmb): the company's only
    id: 'bus_kmb_trident', category: 'bus', folder: 'bus', baseName: 'kmbTridentAlx500',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 龍運 Dennis Trident, Alexander ALX500, 12 m (HT 8940; bus-models-draft/dennis-trident-alx500-hd, --livery lwb): the company's only
    id: 'bus_lwb_trident', category: 'bus', folder: 'bus', baseName: 'lwbTridentAlx500',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  createTrafficModel({
    // 新巴 Dennis Trident, Alexander ALX500, 12 m (1188; bus-models-draft/dennis-trident-alx500-hd, --livery nwfb): the company's only
    id: 'bus_nwfb_trident', category: 'bus', folder: 'bus', baseName: 'nwfbTridentAlx500',
    scale: 0.18816, weight: 0, speedFactor: 1, headwayFactor: 1.38, lengthTiles: 0.68, originY: 0.82,
  }),
  // Private cars from vehicle-models-draft: hrv, odyssey-rb1 (green) and odyssey-rb3 (pearl); one scale of road for all, so each drawing's own.
  createTrafficModel({
    id: 'car_hrv', category: 'car', folder: 'car', baseName: 'hrv',
    scale: 0.078, weight: 13.6, speedFactor: 1.35, headwayFactor: 0.57, lengthTiles: 0.22, originY: 0.854,
  }),
  createTrafficModel({
    id: 'car_odyssey', category: 'car', folder: 'car', baseName: 'odyssey',
    scale: 0.0836, weight: 10.2, speedFactor: 1.3, headwayFactor: 0.63, lengthTiles: 0.26, originY: 0.854,
  }),
  createTrafficModel({
    id: 'car_odyssey2', category: 'car', folder: 'car', baseName: 'odyssey2',
    scale: 0.084, weight: 10.2, speedFactor: 1.3, headwayFactor: 0.63, lengthTiles: 0.26, originY: 0.854,
  }),
  // Toyota Coasters from vehicle-models-draft/coaster: green and red1 the current one (19 seats), red2 and green2 the older (16).
  createTrafficModel({
    id: 'minibus_green', category: 'minibus', folder: 'minibus', baseName: 'greenMinibus',
    scale: 0.1104, weight: 4.2, speedFactor: 1.15, headwayFactor: 0.91, lengthTiles: 0.44, originY: 0.848,
  }),
  createTrafficModel({
    id: 'minibus_red1', category: 'minibus', folder: 'minibus', baseName: 'redMinibus1',
    scale: 0.1104, weight: 3.5, speedFactor: 1.15, headwayFactor: 0.91, lengthTiles: 0.44, originY: 0.848,
  }),
  createTrafficModel({
    id: 'minibus_red2', category: 'minibus', folder: 'minibus', baseName: 'redMinibus2',
    scale: 0.1104, weight: 2.8, speedFactor: 1.15, headwayFactor: 0.91, lengthTiles: 0.44, originY: 0.85,
  }),
  createTrafficModel({
    id: 'minibus_green2', category: 'minibus', folder: 'minibus', baseName: 'greenMinibus2',
    scale: 0.1104, weight: 3.5, speedFactor: 1.15, headwayFactor: 0.91, lengthTiles: 0.44, originY: 0.85,
  }),
  // 學校私家小巴 (the new and the old Coaster without a destination box): on the road at school run times only
  createTrafficModel({
    id: 'school_bus1', category: 'minibus', folder: 'minibus', baseName: 'schoolMinibus1',
    scale: 0.1104, weight: 0, schoolBus: true, speedFactor: 1.1, headwayFactor: 0.91, lengthTiles: 0.44, originY: 0.848,
  }),
  createTrafficModel({
    id: 'school_bus2', category: 'minibus', folder: 'minibus', baseName: 'schoolMinibus2',
    scale: 0.1104, weight: 0, schoolBus: true, speedFactor: 1.1, headwayFactor: 0.91, lengthTiles: 0.44, originY: 0.85,
  }),
  createTrafficModel({
    id: 'taxi_red', category: 'taxi', folder: 'taxi', baseName: 'redTaxi',
    scale: 0.082, weight: 20.8, speedFactor: 1.25, headwayFactor: 0.6, lengthTiles: 0.24, originY: 0.85,
  }),
  createTrafficModel({
    id: 'taxi_green', category: 'taxi', folder: 'taxi', baseName: 'greenTaxi',
    scale: 0.082, weight: 3.12, speedFactor: 1.25, headwayFactor: 0.6, lengthTiles: 0.24, originY: 0.85,
  }),
  createTrafficModel({
    id: 'taxi_blue', category: 'taxi', folder: 'taxi', baseName: 'blueTaxi',
    scale: 0.082, weight: 2.08, speedFactor: 1.25, headwayFactor: 0.6, lengthTiles: 0.24, originY: 0.85,
  }),
  // Isuzu NPR 5.5-tonne trucks from vehicle-models-draft/truck
  createTrafficModel({
    id: 'truck_basic', category: 'truck', folder: 'truck', baseName: 'basicTruck',
    scale: 0.1035, weight: 3.25, speedFactor: 0.82, headwayFactor: 0.85, lengthTiles: 0.4, originY: 0.863,
  }),
  createTrafficModel({
    id: 'truck_logistic', category: 'truck', folder: 'truck', baseName: 'logisticTruck',
    scale: 0.1035, weight: 2.85, speedFactor: 0.82, headwayFactor: 0.85, lengthTiles: 0.4, originY: 0.859,
  }),
  createTrafficModel({
    // rarer among the ambient traffic (the other trucks take up its share of the 7% truck mix):
    // before dawn they queue at the typhoon shelters' 魚檔
    id: 'truck_fish', category: 'truck', folder: 'truck', baseName: 'fishTruck',
    scale: 0.1035, weight: 0.5, speedFactor: 0.85, headwayFactor: 0.85, lengthTiles: 0.4, originY: 0.855,
  }),
  createTrafficModel({
    // 石油氣車: gas cylinders behind slotted sides, 不准吸煙 and 高度易燃物品 on the boards; now and then
    id: 'truck_gas', category: 'truck', folder: 'truck', baseName: 'gasTruck',
    scale: 0.094, weight: 0.4, speedFactor: 0.8, headwayFactor: 0.85, lengthTiles: 0.4, originY: 0.859,
  }),
  // Toyota HiAce vans from vehicle-models-draft/hiace
  createTrafficModel({
    id: 'van_plain', category: 'van', folder: 'van', baseName: 'plainVan',
    scale: 0.0825, weight: 2.8, speedFactor: 1.05, headwayFactor: 0.71, lengthTiles: 0.31, originY: 0.85,
  }),
  createTrafficModel({
    id: 'van_garden', category: 'van', folder: 'van', baseName: 'gardenVan',
    scale: 0.0825, weight: 2, speedFactor: 1.05, headwayFactor: 0.71, lengthTiles: 0.31, originY: 0.85,
  }),
  createTrafficModel({
    id: 'van_silver', category: 'van', folder: 'van', baseName: 'silverVan',
    scale: 0.0825, weight: 2, speedFactor: 1.05, headwayFactor: 0.71, lengthTiles: 0.31, originY: 0.85,
  }),
  createTrafficModel({
    id: 'van_namkee', category: 'van', folder: 'van', baseName: 'namkeeVan',
    scale: 0.0825, weight: 1.2, speedFactor: 1.05, headwayFactor: 0.71, lengthTiles: 0.31, originY: 0.85,
  }),
  // Ford Transit with its coachbuilt body, from vehicle-models-draft/icecream
  createTrafficModel({
    id: 'icecream_van', category: 'icecream', folder: 'icecream', baseName: 'iceCream',
    scale: 0.0852, weight: 0, speedFactor: 0.85, headwayFactor: 0.69, lengthTiles: 0.3, originY: 0.852,
  }),
]);

const TRAFFIC_MODEL_BY_ID = new Map(TRAFFIC_MODEL_REGISTRY.map((model) => [model.id, model]));

// 紅的、綠的、藍的 by the map's district (Norton, 2026-11-28: 跟香港區域設定唔同顏色既的士喺預設18區
// 地圖上既出現機率). The Transport Department's permitted operating areas of taxis (td.gov.hk, under
// Schedule 7 of Cap. 374E):
//   urban taxis (red)   - throughout Hong Kong except Tung Chung Road and the roads of South Lantau
//   NT taxis (green)    - Tuen Mun, Yuen Long, Tai Po, North and Ma On Shan districts and most of Sai
//                         Kung district (not Tseung Kwan O New Town); and along specified routes to
//                         the airport, Tsing Yi AR station, Tsuen Wan MTR station, Prince of Wales
//                         Hospital, Sha Tin Racecourse, Shun Lee Estate, TKO Hospital A&E, Hang Hau
//                         MTR station, Disneyland and the HZMB port
//   Lantau taxis (blue) - Lantau Island, Chek Lap Kok and the HZMB port only
// So each district map's taxis (city.districtProfileId, campaign chapters too) are this mix; red,
// the biggest fleet and free to go anywhere, keeps a share in the New Territories. The taxis stay
// the same share of all the traffic; only their colours change. A map with no district (generated,
// the player's own, older saves) keeps the registry's mix.
const TRAFFIC_TAXI_MODEL_IDS = Object.freeze({ red: 'taxi_red', green: 'taxi_green', blue: 'taxi_blue' });
const TRAFFIC_TAXI_MIX_BY_DISTRICT = Object.freeze({
  // 港島、九龍: red only (green and blue may not ply here)
  'victoria-harbour': { red: 1 },
  'central-western': { red: 1 },
  'wan-chai': { red: 1 },
  eastern: { red: 1 },
  aberdeen: { red: 1 },
  stanley: { red: 1 },
  lamma: { red: 1 },                                   // (the island has no taxis: those across the channel)
  'yau-tsim-mong': { red: 1 },
  'sham-shui-po': { red: 1 },
  'kowloon-city': { red: 1 },
  'kwun-tong': { red: 0.98, green: 0.02 },             // green only to 順利邨
  // 新界南: red; green only on their routes to a station or hospital
  'tseung-kwan-o': { red: 0.93, green: 0.07 },         // 坑口站, 將軍澳醫院 (TKO New Town is outside)
  'tsuen-wan': { red: 0.92, green: 0.08 },             // 荃灣站
  'tsing-yi': { red: 0.92, green: 0.08 },              // 青衣機鐵站, and through to the airport
  'sha-tin': { red: 0.85, green: 0.15 },               // 威爾斯親王醫院, 沙田馬場, through to 馬鞍山 and 大埔
  // 西貢區 (but TKO): green's
  'sai-kung': { red: 0.35, green: 0.65 },
  'clear-water-bay': { red: 0.5, green: 0.5 },         // (TKO's edge on the map)
  // 新界東北、西北: green's own
  'tai-po': { red: 0.3, green: 0.7 },
  'sheung-shui': { red: 0.25, green: 0.75 },
  'yuen-long': { red: 0.3, green: 0.7 },
  'tin-shui-wai': { red: 0.3, green: 0.7 },
  'tuen-mun': { red: 0.35, green: 0.65 },
  // 大嶼山: blue's; red in 東涌 (not on 東涌道 or South Lantau), green only through to the airport
  lantau: { red: 0.5, green: 0.05, blue: 0.45 },
  'chek-lap-kok': { red: 0.6, green: 0.25, blue: 0.15 },   // every colour has its rank at the airport
});
const TRAFFIC_TAXI_TOTAL_WEIGHT = Object.values(TRAFFIC_TAXI_MODEL_IDS)
  .reduce((sum, id) => sum + (Number(TRAFFIC_MODEL_BY_ID.get(id)?.weight) || 0), 0);
const TRAFFIC_TAXI_COLOUR_BY_MODEL = Object.freeze(Object.fromEntries(Object.entries(TRAFFIC_TAXI_MODEL_IDS).map(([colour, id]) => [id, colour])));

function getTrafficTaxiMix(districtId = typeof city !== 'undefined' ? city?.districtProfileId : '') {
  return (districtId && TRAFFIC_TAXI_MIX_BY_DISTRICT[districtId]) || null;
}

// The school runs, in minutes of the displayed day. (No weekdays: a sky-day is a whole month on the
// calendar, game-clock.js, so a calendar date is only some 46 of these minutes long.)
const TRAFFIC_SCHOOL_RUN_WINDOWS = Object.freeze([
  Object.freeze([6 * 60 + 30, 9 * 60]),
  Object.freeze([15 * 60, 17 * 60 + 30]),
]);
const TRAFFIC_SCHOOL_RUN_PRELOAD_MINUTES = 30;    // their pictures are asked for this long before
const TRAFFIC_SCHOOL_RUN_CLEAR_MINUTES = 30;      // a bus still in view has this long after to drive off,
const TRAFFIC_SCHOOL_RUN_FADE_MINUTES = 6;        // and fades out over the last of it
const TRAFFIC_SCHOOL_BUS_MODELS = Object.freeze(TRAFFIC_MODEL_REGISTRY.filter((model) => model.schoolBus));

function getTrafficClockMinutes() {
  return typeof getGameTimeOfDayMinutes === 'function' ? getGameTimeOfDayMinutes() : NaN;
}

function isTrafficSchoolRun(minutes = getTrafficClockMinutes(), before = 0, after = 0) {
  return TRAFFIC_SCHOOL_RUN_WINDOWS.some(([start, end]) => minutes >= start - before && minutes < end + after);
}

// How many school buses a view with this many other vehicles has: one in a dozen or so, at most three. They come
// on top of the others (within maxVehicles), as a run is too short to wait for places on a full road.
const TRAFFIC_SCHOOL_BUS_SHARE = 0.08;
const TRAFFIC_SCHOOL_BUS_MAX = 3;
function getTrafficSchoolBusQuota(target, minutes = getTrafficClockMinutes()) {
  if (!(target > 0) || !isTrafficSchoolRun(minutes)) return 0;
  return Math.min(TRAFFIC_SCHOOL_BUS_MAX, Math.ceil(target * TRAFFIC_SCHOOL_BUS_SHARE));
}

// How solid a school bus is drawn at this time: 1 through the run and just after, 0 once it should be gone.
function getTrafficSchoolBusPresence(minutes = getTrafficClockMinutes()) {
  if (isTrafficSchoolRun(minutes)) return 1;
  const window = TRAFFIC_SCHOOL_RUN_WINDOWS.find(([, end]) => minutes >= end && minutes < end + TRAFFIC_SCHOOL_RUN_CLEAR_MINUTES);
  if (!window) return 0;
  return Math.min(1, (window[1] + TRAFFIC_SCHOOL_RUN_CLEAR_MINUTES - minutes) / TRAFFIC_SCHOOL_RUN_FADE_MINUTES);
}

// A model's weight among the traffic of this city: a taxi's from its colour's share of the map's.
function getTrafficModelSpawnWeight(model, mix = getTrafficTaxiMix()) {
  const weight = Number(model?.weight) || 0;
  const colour = TRAFFIC_TAXI_COLOUR_BY_MODEL[model?.id];
  if (!mix || !colour || weight <= 0) return weight;
  return TRAFFIC_TAXI_TOTAL_WEIGHT * (Number(mix[colour]) || 0);
}
const TRAFFIC_STARTER_MODEL_IDS = Object.freeze([
  'car_hrv',
]);

function getTrafficTextureDirection(dx, dy, fallback = 'ne') {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return fallback;
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return fallback;
  if (dx < 0) return dy < 0 ? 'nw' : 'sw';
  return dy < 0 ? 'ne' : 'se';
}

function getTrafficLeftLaneOffset(deltaRow, deltaCol, amount = TRAFFIC_VISUAL_CONFIG.laneOffsetTiles) {
  const row = -deltaCol * amount;
  const col = deltaRow * amount;
  return {
    row: row === 0 ? 0 : row,
    col: col === 0 ? 0 : col,
  };
}

// Where a vehicle drives across a road tile: a signed distance in tiles to the driver's left of
// the tile centre, per kind of lane and per SCREEN direction of travel (kept per direction
// because each render's apparent wheel-contact point can sit differently on the road art).
//   single    - a two-way road: the keep-left lane.
//   dualOuter - a one-way tile of a widened road: the kerb lane.
//   dualInner - the same tile's other lane, beside the centre line (negative = right of centre).
// Calibrated with traffic-lane-calibrator.js (test mode -> 校正工具 -> 行車線位置校正) on
// 2026-09-27 against the 512x256 road art: 0.12 reads centred in every lane and direction;
// the dual-carriageway lanes were fine-tuned per direction on 2026-09-28.
const TRAFFIC_LANE_OFFSETS = Object.freeze({
  single: Object.freeze({ ne: 0.12, se: 0.12, sw: 0.12, nw: 0.12 }),
  dualOuter: Object.freeze({ ne: 0.12, se: 0.11, sw: 0.13, nw: 0.125 }),
  dualInner: Object.freeze({ ne: -0.14, se: -0.12, sw: -0.11, nw: -0.12 }),
});
const TRAFFIC_LANE_KINDS = Object.freeze(Object.keys(TRAFFIC_LANE_OFFSETS));
const TRAFFIC_LANE_SCREEN_DIRECTIONS = Object.freeze(['ne', 'se', 'sw', 'nw']);

function getTrafficLaneScreenDirection(screenDeltaX, screenDeltaY) {
  if (screenDeltaX > 0 && screenDeltaY < 0) return 'ne';
  if (screenDeltaX * screenDeltaY > 0) return screenDeltaX > 0 ? 'se' : 'nw';
  return 'sw';
}

function getTrafficLaneOffsetAmount(screenDeltaX, screenDeltaY, kind = 'single') {
  const direction = getTrafficLaneScreenDirection(screenDeltaX, screenDeltaY);
  const override = typeof getTrafficLaneCalibrationOffset === 'function'
    ? getTrafficLaneCalibrationOffset(kind, direction)
    : null;
  if (Number.isFinite(override)) return override;
  return (TRAFFIC_LANE_OFFSETS[kind] ?? TRAFFIC_LANE_OFFSETS.single)[direction];
}

// Which kind of lane a vehicle on `tile` moving by (deltaRow, deltaCol) is in: a one-way tile of
// a widened road running this way has two lanes (`lane` picks 'outer' or 'inner'); everything
// else - two-way roads, junctions, a shared middle lane, a move against the band - is 'single'.
function getTrafficLaneKind(tile, deltaRow, deltaCol, lane = 'outer') {
  if (typeof getRoadCarriagewayBand !== 'function') return 'single';
  const band = getRoadCarriagewayBand(tile.row, tile.col);
  if (!band || band.direction === 'shared') return 'single';
  if (TRAFFIC_BAND_DIRECTION_CODE[band.direction] !== getTrafficDirectionForDelta(deltaRow, deltaCol)) return 'single';
  return lane === 'inner' ? 'dualInner' : 'dualOuter';
}

// A phone, or 低階 on anything (graphics-quality.js).
function isTrafficLean() {
  return (typeof getMemoryProfile === 'function' && getMemoryProfile() === 'low')
    || (typeof getGraphicsSettings === 'function' && getGraphicsSettings().lean);
}

// The most vehicles for a view at this camera zoom.
function getTrafficVehicleCap(zoom, low = isTrafficLean(), config = TRAFFIC_VISUAL_CONFIG) {
  const wide = 1 / Math.max(0.0001, Math.min(1, Number(zoom) || 1)) ** 1.2;
  return Math.round(config.maxVehicles * Math.min(low ? config.maxVehiclesWideLow : config.maxVehiclesWide, wide));
}

function computeTrafficVehicleTarget(loads, config = TRAFFIC_VISUAL_CONFIG, demandMultiplier = 1) {
  const score = Array.from(loads ?? []).reduce((sum, value) => {
    const load = Number(value);
    return load > config.minimumLoad ? sum + Math.sqrt(load) : sum;
  }, 0);
  const timeScale = Math.max(0, Number(demandMultiplier) || 0);
  return Math.min(config.maxVehicles, Math.floor((score / config.densityDivisor) * timeScale));
}

function computeTrafficSpawnBudget(currentCount, targetCount, config = TRAFFIC_VISUAL_CONFIG) {
  const missing = Math.max(0, Math.floor(targetCount) - Math.max(0, Math.floor(currentCount)));
  return Math.min(config.maxSpawnsPerRefresh, missing);
}

function computeTrafficProgressAmount(
  delta,
  paused,
  speedMultiplier,
  config = TRAFFIC_VISUAL_CONFIG,
  vehicleSpeedFactor = 1,
) {
  if (paused) return 0;
  const speed = Math.max(0, Number(speedMultiplier) || 0);
  const vehicleSpeed = Math.max(0, Number(vehicleSpeedFactor) || 0);
  const clampedDelta = Math.min(config.maxDeltaMs, Math.max(0, Number(delta) || 0));
  return config.baseSpeedTilesPerSecond * speed * vehicleSpeed * clampedDelta / 1000;
}

function getTrafficLegSpeedFactor(leg, config = TRAFFIC_VISUAL_CONFIG) {
  const startLift = Number(leg?.surfaceLifts?.start) || 0;
  const endLift = Number(leg?.surfaceLifts?.end) || 0;
  if (endLift > startLift + config.surfaceConnectionTolerancePx) {
    return config.uphillSpeedFactor;
  }
  if (endLift < startLift - config.surfaceConnectionTolerancePx) {
    return config.downhillSpeedFactor;
  }
  return 1;
}

// ── Bus stop dwell (buses only) ──────────────────────────────────────────────
// A bus slows, stops for a few seconds, then pulls away when it passes a stop
// on its own side of the road. The raw side label a bus stop is stored
// against (n/e/s/w — see BUS_STOP_ROAD_ORIENTATIONS/getBusStopEligibleSides,
// main.js) turns out to equal the compass direction of the traffic it serves
// (confirmed by comparing each side's calibrated screen anchor offset,
// BUS_STOP_ANCHOR_OFFSETS, against the vehicle's own lane-offset screen delta
// for each cardinal direction — they pair up cleanly: n with northbound, e
// with eastbound, etc.), so matching is a direct membership check with no
// pixel math needed at runtime. Opposite-direction traffic uses the road's
// other shoulder and never gets close enough to this one to plausibly stop.
function getTrafficCompassDirection(deltaRow, deltaCol) {
  if (deltaRow < 0) return 'n';
  if (deltaRow > 0) return 's';
  if (deltaCol > 0) return 'e';
  if (deltaCol < 0) return 'w';
  return null;
}

function findMatchingBusStopSide(row, col, deltaRow, deltaCol) {
  const sides = typeof getBusStopSides === 'function' ? getBusStopSides(row, col) : null;
  if (!sides || sides.length === 0) return null;
  const direction = getTrafficCompassDirection(deltaRow, deltaCol);
  return direction && sides.includes(direction) ? direction : null;
}

// Tapers vehicle speed down approaching the dwell point and back up leaving
// it; the hold at zero for busStopDwellMs is handled separately as a frozen
// countdown (see updateTrafficVisuals), not by this factor reaching 0 here.
// Tapers down from 1x to busStopDwellMinSpeedFactor as progress runs from
// busStopApproachStartProgress up to 1 (the leg's end point - see
// createTrafficLeg - which is where the matched stop actually is). The
// symmetric ramp back up after departing is handled separately, on the
// following leg, since the dwell freeze always lands exactly at progress 1
// of *this* leg - see the busDepartTaperActive handling in
// updateTrafficVisuals.
function getBusStopDwellSpeedFactor(progress, config = TRAFFIC_VISUAL_CONFIG) {
  const start = config.busStopApproachStartProgress;
  const minFactor = config.busStopDwellMinSpeedFactor;
  if (progress <= start) return 1;
  const t = (progress - start) / Math.max(1e-6, 1 - start);
  return 1 - (1 - minFactor) * Math.min(1, t);
}

function pickWeightedTrafficModel(
  random = Math.random,
  models = TRAFFIC_MODEL_REGISTRY,
  mix = getTrafficTaxiMix(),
) {
  const weightOf = (model) => getTrafficModelSpawnWeight(model, mix);
  const candidates = Array.from(models ?? []).filter((model) => weightOf(model) > 0);
  const total = candidates.reduce((sum, model) => sum + weightOf(model), 0);
  if (total <= 0) return null;
  let pick = random() * total;
  for (const model of candidates) {
    pick -= weightOf(model);
    if (pick <= 0) return model;
  }
  return candidates.at(-1) ?? null;
}

function classifyTrafficTurn(previous, current, next) {
  const incoming = {
    row: current.row - previous.row,
    col: current.col - previous.col,
  };
  const outgoing = {
    row: next.row - current.row,
    col: next.col - current.col,
  };
  if (incoming.row === outgoing.row && incoming.col === outgoing.col) return 'straight';
  if (incoming.row === -outgoing.row && incoming.col === -outgoing.col) return 'uturn';

  // Logical columns are screen-independent X and rows increase toward Y.
  // With Y pointing down, a negative 2D cross product is a left turn.
  const cross = incoming.col * outgoing.row - incoming.row * outgoing.col;
  return cross < 0 ? 'left' : 'right';
}

function chooseNextTrafficTile(previous, current, neighbours, random = Math.random) {
  const candidates = (neighbours ?? []).filter((tile) => (
    tile.row !== previous?.row || tile.col !== previous?.col
  ));
  if (candidates.length === 0) {
    return (neighbours ?? []).find((tile) => (
      tile.row === previous?.row && tile.col === previous?.col
    )) ?? null;
  }

  const weights = candidates.map((tile) => {
    const turn = previous ? classifyTrafficTurn(previous, current, tile) : 'straight';
    if (turn === 'straight') return 0.65;
    if (turn === 'left' || turn === 'right') return 0.175;
    return 0;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return candidates[Math.floor(random() * candidates.length)] ?? candidates[0];

  let pick = random() * total;
  for (let index = 0; index < candidates.length; index++) {
    pick -= weights[index];
    if (pick <= 0) return candidates[index];
  }
  return candidates.at(-1);
}

function isTrafficFlatRoadTile(row, col, layers) {
  const roadValue = layers?.roadValue ?? 2;
  const id = `${row}:${col}`;
  return layers?.mapData?.[row]?.[col] === roadValue
    && Number(layers?.heightMap?.[row]?.[col] ?? 0) === 0
    && !layers?.bridgeMap?.get(id)
    && layers?.roadUnderlayMap?.get(id) == null
    && !layers?.slopeMap?.[row]?.[col]
    && !(typeof layers?.isSlopeRoad === 'function' && layers.isSlopeRoad(row, col));
}

function normalizeTrafficBridgeValue(value) {
  if (value === 'row' || value === 'col') return `deck:${value}`;
  if (value === 'deck:row' || value === 'deck:col') return value;
  if (typeof value === 'string' && /^ramp:[nesw]$/.test(value)) return value;
  // a 天橋 / 懸索橋 tile: its level after it (road-flyovers.js)
  if (typeof value === 'string' && /^(?:deck:(?:row|col)|ramp:[nesw]):\d(?::s)?$/.test(value)) return value;
  return null;
}

function getTrafficDirectionForDelta(deltaRow, deltaCol) {
  if (deltaRow === -1 && deltaCol === 0) return 'n';
  if (deltaRow === 0 && deltaCol === 1) return 'e';
  if (deltaRow === 1 && deltaCol === 0) return 's';
  if (deltaRow === 0 && deltaCol === -1) return 'w';
  return null;
}

// Signal8+ grounds buses and minibuses specifically (Norton's ask named only
// those two categories, not taxis/cars/trucks/vans) - matches the severe
// threshold used elsewhere in the codebase (sim-weather.js, aircraft-visuals.js).
const TRAFFIC_SEVERE_WEATHER_GROUNDED_CATEGORIES = Object.freeze(['bus', 'minibus']);

function isTrafficSevereWeather(weather) {
  return ['signal8', 'signal9', 'signal10'].includes(weather?.typhoonStage);
}

// No van after 23:00 or before 06:00 sky time: nobody buys ice cream at three
// in the morning, and the jingle over a sleeping block is wrong. A van already
// out at 23:00 finishes its stop and leaves on its own.
const ICE_CREAM_QUIET_FROM_MINUTE = 23 * 60;
const ICE_CREAM_QUIET_UNTIL_MINUTE = 6 * 60;
function isIceCreamTruckHour(minuteOfDay) {
  const m = (((Number(minuteOfDay) || 0) % 1440) + 1440) % 1440;
  return m >= ICE_CREAM_QUIET_UNTIL_MINUTE && m < ICE_CREAM_QUIET_FROM_MINUTE;
}

function canSpawnIceCreamTruckForWeather(weather) {
  return (
    ICE_CREAM_TARGET_TYPES.length > 0
    && ['clear', 'cloudy'].includes(weather?.condition)
    && weather?.typhoonStage === 'none'
    && weather?.typhoonActive !== true
    && Number(weather?.rainfallMm ?? 0) === 0
    && (weather?.rainWarning ?? 'none') === 'none'
  );
}

function isIceCreamTargetBuilding(type) {
  return ICE_CREAM_TARGET_TYPES.includes(type);
}

function findTrafficPathOutsideView(start, isOutsideView, getNeighbours, options = {}) {
  if (!start || typeof isOutsideView !== 'function' || typeof getNeighbours !== 'function') {
    return null;
  }
  const startKey = `${start.row}:${start.col}`;
  const parents = new Map([[startKey, null]]);
  const requiredFirstStep = options.firstStep ?? null;
  let queue;
  if (requiredFirstStep) {
    const firstStepIsConnected = getNeighbours(start.row, start.col).some((tile) => (
      tile.row === requiredFirstStep.row && tile.col === requiredFirstStep.col
    ));
    if (!firstStepIsConnected) return null;
    parents.set(`${requiredFirstStep.row}:${requiredFirstStep.col}`, start);
    queue = [{ row: requiredFirstStep.row, col: requiredFirstStep.col }];
  } else {
    queue = [{ row: start.row, col: start.col }];
  }
  let destination = null;
  let queueIndex = 0;

  while (queueIndex < queue.length) {
    const current = queue[queueIndex++];
    if (isOutsideView(current.row, current.col)) {
      destination = current;
      break;
    }
    for (const next of getNeighbours(current.row, current.col)) {
      const key = `${next.row}:${next.col}`;
      if (parents.has(key)) continue;
      parents.set(key, current);
      queue.push({ row: next.row, col: next.col });
    }
  }
  if (!destination) return null;

  const path = [];
  let current = destination;
  while (current) {
    path.push(current);
    current = parents.get(`${current.row}:${current.col}`);
  }
  return path.reverse();
}

function getTrafficVirtualOutsideTile(path) {
  if (!Array.isArray(path) || path.length < 2) return null;
  const outsideRoad = path[0];
  const nextRoad = path[1];
  return {
    row: outsideRoad.row - (nextRoad.row - outsideRoad.row),
    col: outsideRoad.col - (nextRoad.col - outsideRoad.col),
  };
}

function getIceCreamArrivalDirectionForBuildingSide(buildingSide) {
  if (!buildingSide) return null;
  const row = Number(buildingSide.row);
  const col = Number(buildingSide.col);
  if (Math.abs(row) + Math.abs(col) !== 1) return null;
  // Hong Kong left-hand traffic: the destination curb must be on the van's
  // left. getTrafficLeftLaneOffset(dr, dc) points to {-dc, dr}, so invert
  // that relationship to obtain the required direction of travel.
  const directionRow = col;
  const directionCol = -row;
  return {
    row: directionRow === 0 ? 0 : directionRow,
    col: directionCol === 0 ? 0 : directionCol,
  };
}

function collectIceCreamParkingCandidates(
  anchor,
  record,
  isParkingRoad,
) {
  if (!anchor || !record || !isIceCreamTargetBuilding(record.type)) return [];
  const footprintRows = Math.max(1, Number(record.footprintRows ?? 1) || 1);
  const footprintCols = Math.max(1, Number(record.footprintCols ?? 1) || 1);
  const footprint = new Set();
  for (let rowOffset = 0; rowOffset < footprintRows; rowOffset++) {
    for (let colOffset = 0; colOffset < footprintCols; colOffset++) {
      footprint.add(`${anchor.row + rowOffset}:${anchor.col + colOffset}`);
    }
  }

  const candidates = new Map();
  for (const key of footprint) {
    const [buildingRow, buildingCol] = key.split(':').map(Number);
    for (const delta of Object.values(TRAFFIC_LOGICAL_DIRECTIONS)) {
      const road = {
        row: buildingRow - delta.row,
        col: buildingCol - delta.col,
      };
      const roadKey = `${road.row}:${road.col}`;
      if (footprint.has(roadKey) || candidates.has(roadKey)) continue;
      if (!isParkingRoad(road.row, road.col)) continue;
      candidates.set(roadKey, {
        road,
        buildingSide: { row: delta.row, col: delta.col },
      });
    }
  }
  return Array.from(candidates.values());
}

function getTrafficLayerHeight(layers, row, col) {
  return Math.max(0, Number(layers?.heightMap?.[row]?.[col]) || 0);
}

function getTrafficRoadSlopeKey(layers, row, col) {
  if (typeof layers?.getRoadSlopeKey === 'function') {
    return layers.getRoadSlopeKey(row, col);
  }
  return layers?.roadSlopeKeyMap?.[row]?.[col] ?? null;
}

function createTrafficRoadSurface({
  row,
  col,
  kind,
  directions,
  centerLift,
  endpointLifts,
}) {
  return {
    row,
    col,
    kind,
    directions,
    centerLift,
    endpointLifts,
  };
}

// `layer`: 'deck' for the road up on a 天橋 that crosses a road (立交, road-flyovers.js) - the one tile
// then has two roads, the ground's (the default) and the deck's. Anywhere else a tile has one road
// and the layer is not asked.
function getTrafficRoadSurface(row, col, layers, layer = null) {
  const roadValue = layers?.roadValue ?? 2;
  const heightStep = Math.max(0, Number(layers?.heightStepPixels) || 12);
  const bridgeDeckLift = Math.max(0, Number(layers?.bridgeDeckLiftPixels) || 15);
  const bridge = normalizeTrafficBridgeValue(layers?.bridgeMap?.get(`${row}:${col}`));

  // 海底隧道 (undersea-tunnel.js): its portals and the sea it runs under, at sea level, along
  // the tunnel only; under the sea the vehicles are hidden
  const tunnel = layers?.tunnelAt?.(row, col);
  if (tunnel) {
    const directions = tunnel.axis === 'row' ? ['e', 'w'] : ['n', 's'];
    return createTrafficRoadSurface({
      row,
      col,
      kind: tunnel.hidden ? 'tunnel' : 'tunnel-portal',
      directions,
      centerLift: 0,
      endpointLifts: Object.fromEntries(directions.map((direction) => [direction, 0])),
    });
  }

  // a 天橋 / 懸索橋 (road-flyovers.js): the deck at its level, each ramp a level a tile - in terrain
  // levels, as the roads up the hills are
  const highBridge = bridge?.match(/^(?:deck:(row|col)|ramp:([nesw])):(\d)/);
  // (a deck over a road: its own road only when the deck layer is asked for, else the road under it)
  const interchange = Boolean(highBridge?.[1]) && layers?.mapData?.[row]?.[col] === roadValue;
  if (highBridge && (!interchange || layer === 'deck')) {
    const level = Number(highBridge[3]);
    if (highBridge[1]) {
      const directions = highBridge[1] === 'row' ? ['e', 'w'] : ['n', 's'];
      return createTrafficRoadSurface({
        row,
        col,
        kind: 'bridge-deck',
        directions,
        centerLift: level * heightStep,
        endpointLifts: Object.fromEntries(directions.map((direction) => [direction, level * heightStep])),
      });
    }
    const highDirection = highBridge[2];
    const lowDirection = TRAFFIC_OPPOSITE_DIRECTION[highDirection];
    return createTrafficRoadSurface({
      row,
      col,
      kind: 'bridge-ramp',
      directions: [highDirection, lowDirection],
      centerLift: (level + 0.5) * heightStep,
      endpointLifts: { [highDirection]: (level + 1) * heightStep, [lowDirection]: level * heightStep },
    });
  }

  if (bridge === 'deck:row' || bridge === 'deck:col') {
    const directions = bridge === 'deck:row' ? ['e', 'w'] : ['n', 's'];
    return createTrafficRoadSurface({
      row,
      col,
      kind: 'bridge-deck',
      directions,
      centerLift: bridgeDeckLift,
      endpointLifts: Object.fromEntries(directions.map((direction) => [direction, bridgeDeckLift])),
    });
  }

  const rampMatch = bridge?.match(/^ramp:([nesw])$/);
  if (rampMatch) {
    const highDirection = rampMatch[1];
    const lowDirection = TRAFFIC_OPPOSITE_DIRECTION[highDirection];
    return createTrafficRoadSurface({
      row,
      col,
      kind: 'bridge-ramp',
      directions: [highDirection, lowDirection],
      centerLift: bridgeDeckLift / 2,
      endpointLifts: {
        [highDirection]: bridgeDeckLift,
        [lowDirection]: 0,
      },
    });
  }

  if (layers?.mapData?.[row]?.[col] !== roadValue) return null;

  const tileHeight = getTrafficLayerHeight(layers, row, col);
  const tileLift = tileHeight * heightStep;
  const slopeKey = getTrafficRoadSlopeKey(layers, row, col);
  if (slopeKey === 'road_slope_corner') return null;

  const crestMatch = slopeKey?.match(/^road_hill2_([nesw])$/);
  if (crestMatch) {
    const axisDirection = crestMatch[1];
    const directions = axisDirection === 'n' || axisDirection === 's'
      ? ['n', 's']
      : ['e', 'w'];
    const endpointLifts = Object.fromEntries(directions.map((direction) => {
      const delta = TRAFFIC_LOGICAL_DIRECTIONS[direction];
      return [
        direction,
        getTrafficLayerHeight(layers, row + delta.row, col + delta.col) * heightStep,
      ];
    }));
    return createTrafficRoadSurface({
      row,
      col,
      kind: 'terrain-crest',
      directions,
      centerLift: tileLift,
      endpointLifts,
    });
  }

  const slopeMatch = slopeKey?.match(/^road_hill_([nesw])$/);
  if (slopeMatch) {
    const lowDirection = slopeMatch[1];
    const highDirection = TRAFFIC_OPPOSITE_DIRECTION[lowDirection];
    const delta = TRAFFIC_LOGICAL_DIRECTIONS[lowDirection];
    const lowLift = getTrafficLayerHeight(
      layers,
      row + delta.row,
      col + delta.col,
    ) * heightStep;
    return createTrafficRoadSurface({
      row,
      col,
      kind: 'terrain-slope',
      directions: [lowDirection, highDirection],
      centerLift: (lowLift + tileLift) / 2,
      endpointLifts: {
        [lowDirection]: lowLift,
        [highDirection]: tileLift,
      },
    });
  }

  const directions = ['n', 'e', 's', 'w'];
  return createTrafficRoadSurface({
    row,
    col,
    kind: tileHeight > 0 ? 'elevated-flat' : 'flat',
    directions,
    centerLift: tileLift,
    endpointLifts: Object.fromEntries(directions.map((direction) => [direction, tileLift])),
  });
}

function trafficRoadSurfacesConnect(
  current,
  next,
  direction,
  config = TRAFFIC_VISUAL_CONFIG,
) {
  if (!current || !next || !direction) return false;
  const opposite = TRAFFIC_OPPOSITE_DIRECTION[direction];
  if (!current.directions.includes(direction) || !next.directions.includes(opposite)) {
    return false;
  }
  const currentLift = Number(current.endpointLifts[direction]);
  const nextLift = Number(next.endpointLifts[opposite]);
  return Number.isFinite(currentLift)
    && Number.isFinite(nextLift)
    && Math.abs(currentLift - nextLift) <= config.surfaceConnectionTolerancePx;
}

function getTrafficRuntimeLayers() {
  return {
    mapData,
    heightMap,
    bridgeMap,
    roadUnderlayMap,
    roadValue: ROAD,
    heightStepPixels: typeof HEIGHT_STEP_PIXELS === 'number' ? HEIGHT_STEP_PIXELS : 12,
    bridgeDeckLiftPixels: typeof BRIDGE_DECK_VISUAL_LIFT === 'number'
      ? BRIDGE_DECK_VISUAL_LIFT
      : 15,
    getRoadSlopeKey: (row, col) => (
      typeof getRoadSlopeKey === 'function' ? getRoadSlopeKey(row, col) : null
    ),
    tunnelAt: typeof getUnderseaTunnelSurface === 'function' ? getUnderseaTunnelSurface : null,
  };
}

function isRuntimeTrafficRoad(row, col) {
  return isInsideMap(row, col)
    && !!getTrafficRoadSurface(row, col, getTrafficRuntimeLayers());
}

// A widened road's interior tiles are one-way (getRoadCarriagewayBand, main.js): on a
// 2-wide road the left tile only carries traffic up and the right tile only down, per
// Hong Kong keep-left. A move must agree with the band direction of the tile it leaves
// AND the tile it enters, which also rules out hopping sideways between the two lanes.
// Junctions, corners, ends and ordinary single-lane roads aren't band tiles and stay
// two-way in every direction. An odd-width band's middle lane is shared: either way
// along the road, never sideways.
const TRAFFIC_BAND_DIRECTION_CODE = Object.freeze({ north: 'n', east: 'e', south: 's', west: 'w' });

function trafficCarriagewayBandAllows(band, direction) {
  if (!band) return true;
  if (band.direction === 'shared') {
    return band.orientation === 'v'
      ? direction === 'n' || direction === 's'
      : direction === 'e' || direction === 'w';
  }
  return TRAFFIC_BAND_DIRECTION_CODE[band.direction] === direction;
}

// A 海底隧道's bores are one-way (undersea-tunnel.js): a move leaving or entering one must go its way.
function trafficTunnelAllowsMove(row, col, direction) {
  const tunnel = typeof getUnderseaTunnelSurface === 'function' ? getUnderseaTunnelSurface(row, col) : null;
  return !tunnel || tunnel.oneWay === direction;
}

function trafficCarriagewayAllowsMove(fromRow, fromCol, toRow, toCol, direction, fromLayer = null, toLayer = null, memo = null) {
  if (memo) {
    const tunnelOk = (r, c) => { const tunnel = memo.tunnel(r, c); return !tunnel || tunnel.oneWay === direction; };
    if (!tunnelOk(fromRow, fromCol) || !tunnelOk(toRow, toCol)) return false;
  } else if (!trafficTunnelAllowsMove(fromRow, fromCol, direction) || !trafficTunnelAllowsMove(toRow, toCol, direction)) return false;
  if (typeof getRoadCarriagewayBand !== 'function') return true;
  const band = (r, c) => (memo ? memo.band(r, c) : getRoadCarriagewayBand(r, c));
  // (a band is the ground road's: up on a 天橋's deck over it, the deck's own way goes)
  return (fromLayer === 'deck' || trafficCarriagewayBandAllows(band(fromRow, fromCol), direction))
    && (toLayer === 'deck' || trafficCarriagewayBandAllows(band(toRow, toCol), direction));
}

// One look at the roads, for a pass over many tiles at once (collectVisibleTrafficRoads, every
// refreshMs): each tile's surfaces, carriageway band and tunnel worked out once, not again for each
// neighbour that asks. Only for as long as nothing on the map changes - one pass.
function createTrafficRoadMemo(layers = getTrafficRuntimeLayers()) {
  const width = typeof MAP_WIDTH === 'number' ? MAP_WIDTH : 65536;
  const surfaces = new Map();
  const lists = new Map();
  const bands = new Map();
  const tunnels = new Map();
  const at = (row, col) => row * width + col;
  const memo = {
    layers,
    surface(row, col, layer = null) {
      const key = at(row, col) * 2 + (layer === 'deck' ? 1 : 0);
      if (!surfaces.has(key)) surfaces.set(key, getTrafficRoadSurface(row, col, layers, layer));
      return surfaces.get(key);
    },
    interchange(row, col) {
      return isTrafficInterchangeTile(row, col, layers);
    },
    // every road on the tile, as getTrafficRoadSurfaces
    surfaces(row, col) {
      const key = at(row, col);
      if (lists.has(key)) return lists.get(key);
      const out = [];
      const ground = memo.surface(row, col);
      if (ground) out.push({ layer: null, surface: ground });
      if (memo.interchange(row, col)) {
        const deck = memo.surface(row, col, 'deck');
        if (deck) out.push({ layer: 'deck', surface: deck });
      }
      lists.set(key, out);
      return out;
    },
    band(row, col) {
      const key = at(row, col);
      if (!bands.has(key)) bands.set(key, getRoadCarriagewayBand(row, col));
      return bands.get(key);
    },
    tunnel(row, col) {
      if (typeof getUnderseaTunnelSurface !== 'function') return null;
      const key = at(row, col);
      if (!tunnels.has(key)) tunnels.set(key, getUnderseaTunnelSurface(row, col));
      return tunnels.get(key);
    },
  };
  return memo;
}

// Every road on a tile: [{ layer, surface }] - the ground's (layer null) and, under a 天橋 crossing
// it, the deck's ('deck').
function getTrafficRoadSurfaces(row, col, layers) {
  const out = [];
  const ground = getTrafficRoadSurface(row, col, layers);
  if (ground) out.push({ layer: null, surface: ground });
  if (isTrafficInterchangeTile(row, col, layers)) {
    const deck = getTrafficRoadSurface(row, col, layers, 'deck');
    if (deck) out.push({ layer: 'deck', surface: deck });
  }
  return out;
}

function isTrafficInterchangeTile(row, col, layers) {
  const value = layers?.bridgeMap?.get(`${row}:${col}`);
  return typeof value === 'string' && /^deck:(?:row|col):\d/.test(value)
    && layers?.mapData?.[row]?.[col] === (layers?.roadValue ?? 2);
}

// A tile with its layer when it has one: what the traffic's tiles are ({ row, col, layer? }).
function trafficLayeredTile(row, col, layer) {
  return layer ? { row, col, layer } : { row, col };
}

// (memo: createTrafficRoadMemo, for a pass over many tiles)
function getTrafficRoadNeighbours(row, col, layer = null, memo = null) {
  const layers = memo?.layers || getTrafficRuntimeLayers();
  const surface = memo ? memo.surface(row, col, layer) : getTrafficRoadSurface(row, col, layers, layer);
  if (!surface) return [];
  return Object.entries(TRAFFIC_LOGICAL_DIRECTIONS).flatMap(([direction, delta]) => {
    const r = row + delta.row, c = col + delta.col;
    if (!isInsideMap(r, c)) return [];
    // (the road on it that meets this one at its height: under a 天橋 or up on it)
    const match = (memo ? memo.surfaces(r, c) : getTrafficRoadSurfaces(r, c, layers)).find(({ surface: nextSurface }) => (
      trafficRoadSurfacesConnect(surface, nextSurface, direction)));
    return match && trafficCarriagewayAllowsMove(row, col, r, c, direction, layer, match.layer, memo)
      ? [trafficLayeredTile(r, c, match.layer)]
      : [];
  });
}

// The tiles a vehicle may legally arrive at (row, col) FROM — the reverse of
// getTrafficRoadNeighbours. Needed wherever a route is searched backwards from its
// destination and then reversed (an ice cream truck's arrival), because one-way band
// tiles mean "B is reachable from A" no longer implies "A is reachable from B".
function getTrafficRoadIncomingNeighbours(row, col, layer = null) {
  const layers = getTrafficRuntimeLayers();
  const surface = getTrafficRoadSurface(row, col, layers, layer);
  if (!surface) return [];
  return Object.entries(TRAFFIC_LOGICAL_DIRECTIONS).flatMap(([direction, delta]) => {
    const r = row + delta.row, c = col + delta.col;
    if (!isInsideMap(r, c)) return [];
    const inbound = TRAFFIC_OPPOSITE_DIRECTION[direction];
    const match = getTrafficRoadSurfaces(r, c, layers).find(({ surface: fromSurface }) => (
      trafficRoadSurfacesConnect(fromSurface, surface, inbound)));
    return match && trafficCarriagewayAllowsMove(r, c, row, col, inbound, match.layer, layer)
      ? [trafficLayeredTile(r, c, match.layer)]
      : [];
  });
}

function runtimeTrafficTilesConnect(current, next, layers = getTrafficRuntimeLayers()) {
  if (!current || !next) return false;
  const direction = getTrafficDirectionForDelta(
    next.row - current.row,
    next.col - current.col,
  );
  if (!direction) return false;
  return trafficRoadSurfacesConnect(
    getTrafficRoadSurface(current.row, current.col, layers, current.layer),
    getTrafficRoadSurface(next.row, next.col, layers, next.layer),
    direction,
  ) && trafficCarriagewayAllowsMove(current.row, current.col, next.row, next.col, direction, current.layer, next.layer);
}

function getTrafficState(scene) {
  if (!scene) return null;
  if (!scene.trafficVisualState) {
    scene.trafficVisualState = {
      vehicles: [],
      nextVehicleId: 1,
      lastRefreshTime: -Infinity,
      modelTextureState: new Map(),
      pendingModelIds: new Set(),
      modelLastUsed: new Map(),
      modelUseCounter: 0,
      loaderActive: false,
      loaderWaiting: false,
      starterRequested: false,
      lastModelDiscoveryTime: -Infinity,
      nextDepthRefreshTime: 0,
      iceCreamEvent: null,
      iceCreamCooldownMinutes: randomIceCreamCooldown(true),
      dirty: true,
    };
  }
  return scene.trafficVisualState;
}

function setupTrafficVisuals(scene) {
  return getTrafficState(scene);
}

function destroyTrafficVehicle(vehicle) {
  vehicle?.sprite?.destroy?.();
  forEachTrafficVehicleLamp(vehicle, (lamp) => lamp.destroy?.());
  forEachTrafficVehicleTube(vehicle, (bar) => bar.destroy?.());
}

// Returns a cooldown length in displayed minutes (see ICE_CREAM_EVENT_CONFIG).
function randomIceCreamCooldown(initial = false, random = Math.random) {
  const min = initial
    ? ICE_CREAM_EVENT_CONFIG.initialCooldownMinMinutes
    : ICE_CREAM_EVENT_CONFIG.cooldownMinMinutes;
  const max = initial
    ? ICE_CREAM_EVENT_CONFIG.initialCooldownMaxMinutes
    : ICE_CREAM_EVENT_CONFIG.cooldownMaxMinutes;
  return min + Math.max(0, Math.min(1, Number(random()) || 0)) * (max - min);
}

// How many displayed minutes passed this frame, the same conversion
// game-clock.js's advanceGameTimeOfDay uses for weather/the calendar — not
// getVehicleVisualSpeedMultiplier(), which floors at 1x purely to keep moving
// sprites from crawling at slow-motion sim speeds and would leave this timer
// badly out of step with how fast the weather it waits on actually changes.
function getDisplayedMinutesElapsed(deltaMs) {
  if (
    typeof getDayNightSpeedMultiplier !== 'function'
    || typeof GAME_DAY_NIGHT_CYCLE_REAL_MS === 'undefined'
    || typeof GAME_TIME_MINUTES_PER_DAY === 'undefined'
  ) return 0;
  const displaySpeed = getDayNightSpeedMultiplier();
  return (Math.max(0, Number(deltaMs) || 0) / GAME_DAY_NIGHT_CYCLE_REAL_MS) * GAME_TIME_MINUTES_PER_DAY * displaySpeed;
}

function destroyIceCreamEvent(event) {
  if (!event) return;
  if (event.sound) {
    event.sound.off?.('complete');
    event.sound.stop?.();
    event.sound.destroy?.();
  }
  destroyTrafficVehicle(event);
}

function clearOrdinaryTrafficVisuals(state) {
  state?.vehicles?.forEach(destroyTrafficVehicle);
  if (state?.vehicles) state.vehicles.length = 0;
}

// "8號風球以上巴士小巴停駛，全部巴士小巴在路上消失" - unlike
// clearOrdinaryTrafficVisuals (every vehicle, e.g. on the zoom-out/terrain-
// creator gate), this is a selective purge: only the two grounded categories
// vanish immediately, everything else keeps driving. Pairs with
// chooseTrafficModelForSpawn's severe-weather filter, which stops new
// buses/minibuses from spawning for as long as the same condition holds.
function purgeSevereWeatherGroundedTraffic(state, weather) {
  if (!state?.vehicles?.length || !isTrafficSevereWeather(weather)) return;
  const remaining = state.vehicles.filter((vehicle) => {
    if (!TRAFFIC_SEVERE_WEATHER_GROUNDED_CATEGORIES.includes(vehicle.model?.category)) return true;
    destroyTrafficVehicle(vehicle);
    return false;
  });
  if (remaining.length === state.vehicles.length) return;
  state.vehicles = remaining;
  state.dirty = true;
}

// School is in, or everyone is home: the last school buses drive off or fade (one being followed stays).
function retireSchoolBuses(scene, state, presence = getTrafficSchoolBusPresence()) {
  if (presence >= 1 || !state?.vehicles?.length) return;
  const remaining = state.vehicles.filter((vehicle) => {
    if (!vehicle.model?.schoolBus) return true;
    if (typeof isVehicleTrackerTarget === 'function' && isVehicleTrackerTarget(scene, 'traffic', vehicle.id)) return true;
    if (presence > 0) { vehicle.sprite?.setAlpha?.(presence); return true; }
    destroyTrafficVehicle(vehicle);
    return false;
  });
  if (remaining.length === state.vehicles.length) return;
  state.vehicles = remaining;
  state.dirty = true;
}

function purgeAmbientBusesForTransportExpansion(state) {
  if (
    !state?.vehicles?.length
    || typeof isTransportExpansionActive !== 'function'
    || !isTransportExpansionActive()
  ) return;
  const remaining = state.vehicles.filter((vehicle) => {
    if (vehicle.model?.category !== 'bus') return true;
    destroyTrafficVehicle(vehicle);
    return false;
  });
  if (remaining.length === state.vehicles.length) return;
  state.vehicles = remaining;
  state.dirty = true;
}

function clearTrafficVisuals(scene) {
  const state = scene?.trafficVisualState;
  if (!state) return;
  clearOrdinaryTrafficVisuals(state);
  destroyIceCreamEvent(state.iceCreamEvent);
  state.iceCreamEvent = null;
  state.iceCreamCooldownMinutes = randomIceCreamCooldown(true);
  state.fishTrucks?.forEach(destroyTrafficVehicle);
  state.fishTrucks?.clear();
  if (typeof clearPortLorries === 'function') clearPortLorries(state);
  state.dirty = true;
}

function invalidateTrafficVisualView(scene, clear = false) {
  const state = getTrafficState(scene);
  if (!state) return;
  if (clear) clearTrafficVisuals(scene);
  state.dirty = true;
}

function invalidateTrafficVisualNetwork(scene) {
  // (the roads kept for the next refreshes: collectVisibleTrafficRoads)
  trafficRoadStartsRevision += 1;
  const state = scene?.trafficVisualState;
  if (!state) return;
  state.vehicles = state.vehicles.filter((vehicle) => {
    const valid = runtimeTrafficTilesConnect(vehicle.current, vehicle.next);
    if (!valid) destroyTrafficVehicle(vehicle);
    return valid;
  });
  const event = state.iceCreamEvent;
  const eventRouteBroken = event?.movementLegs
    ?.slice(event.movementIndex)
    .some((descriptor) => (
      descriptor.kind === 'road'
      && !runtimeTrafficTilesConnect(descriptor.current, descriptor.next)
    ));
  if (eventRouteBroken) {
    destroyIceCreamEvent(event);
    state.iceCreamEvent = null;
    state.iceCreamCooldownMinutes = randomIceCreamCooldown();
  }
  // a fish truck whose road was dug up goes (its pile still empties on the clock)
  state.fishTrucks?.forEach((truck, key) => {
    const broken = truck.movementLegs?.slice(truck.movementIndex)
      .some((descriptor) => descriptor.kind === 'road' && !runtimeTrafficTilesConnect(descriptor.current, descriptor.next));
    if (broken) { destroyTrafficVehicle(truck); state.fishTrucks.delete(key); }
  });
  state.dirty = true;
}

function getTrafficModelTextureRecord(state, modelId) {
  let record = state.modelTextureState.get(modelId);
  if (!record) {
    record = { status: 'unloaded', attempts: 0 };
    state.modelTextureState.set(modelId, record);
  }
  return record;
}

function trafficModelTexturesAreReady(scene, model) {
  return TRAFFIC_DIRECTIONS.every((direction) => (
    scene?.textures?.exists?.(model.directions[direction].key)
  ));
}

function touchTrafficModel(state, modelId) {
  state.modelUseCounter++;
  state.modelLastUsed.set(modelId, state.modelUseCounter);
}

function getReadyTrafficModels(scene) {
  const state = getTrafficState(scene);
  return TRAFFIC_MODEL_REGISTRY.filter((model) => {
    const record = getTrafficModelTextureRecord(state, model.id);
    if (record.status === 'ready' && trafficModelTexturesAreReady(scene, model)) return true;
    if (trafficModelTexturesAreReady(scene, model)) {
      record.status = 'ready';
      return true;
    }
    return false;
  });
}

function getPinnedTrafficModelIds(scene, state) {
  const pinnedModelIds = new Set();
  state?.vehicles?.forEach((vehicle) => {
    if (vehicle?.model?.id) pinnedModelIds.add(vehicle.model.id);
  });
  if (state?.iceCreamEvent?.model?.id) {
    pinnedModelIds.add(state.iceCreamEvent.model.id);
  }
  state?.fishTrucks?.forEach((truck) => { if (truck?.model?.id) pinnedModelIds.add(truck.model.id); });
  // kept loaded while there is a 魚檔 for the trucks to come to (typhoon-shelter-market.js)
  if (typeof isTyphoonShelterFishTruckModelNeeded === 'function' && isTyphoonShelterFishTruckModelNeeded()) pinnedModelIds.add('truck_fish');
  // Managed route buses share the ambient traffic model registry and texture
  // cache, but live in transportVisualState rather than state.vehicles. Keep
  // their models resident too: removing one while its Phaser Image still
  // references the old frame leaves frame.source null and freezes WebGL on the
  // following render.
  scene?.transportVisualState?.vehicles?.forEach((vehicle) => {
    if (vehicle?.model?.id) pinnedModelIds.add(vehicle.model.id);
  });
  return pinnedModelIds;
}

function evictTrafficModelsForCapacity(scene, state, incomingCount) {
  const activeModelIds = getPinnedTrafficModelIds(scene, state);
  const ready = getReadyTrafficModels(scene);
  let excess = Math.max(
    0,
    ready.length + incomingCount - TRAFFIC_VISUAL_CONFIG.maxResidentModels,
  );
  if (excess === 0) return;

  const candidates = ready
    .filter((model) => !activeModelIds.has(model.id))
    .sort((a, b) => (
      (state.modelLastUsed.get(a.id) ?? -Infinity)
      - (state.modelLastUsed.get(b.id) ?? -Infinity)
    ));
  for (const model of candidates) {
    if (excess <= 0) break;
    TRAFFIC_DIRECTIONS.forEach((direction) => {
      const key = model.directions[direction].key;
      if (scene.textures.exists(key)) scene.textures.remove(key);
    });
    getTrafficModelTextureRecord(state, model.id).status = 'unloaded';
    state.modelLastUsed.delete(model.id);
    excess--;
  }
}

function finalizeTrafficModelLoad(scene, state, models) {
  models.forEach((model) => {
    const record = getTrafficModelTextureRecord(state, model.id);
    if (trafficModelTexturesAreReady(scene, model)) {
      record.status = 'ready';
      touchTrafficModel(state, model.id);
    } else if (record.attempts < TRAFFIC_VISUAL_CONFIG.maxLoadAttempts) {
      record.status = 'unloaded';
      state.pendingModelIds.add(model.id);
    } else {
      record.status = 'failed';
    }
  });
  state.loaderActive = false;
  state.dirty = true;
  pumpTrafficTextureQueue(scene);
}

function pumpTrafficTextureQueue(scene) {
  const state = getTrafficState(scene);
  if (!state || state.loaderActive || state.pendingModelIds.size === 0) return;

  if (scene.load?.isLoading?.()) {
    if (!state.loaderWaiting) {
      state.loaderWaiting = true;
      scene.load.once('complete', () => {
        state.loaderWaiting = false;
        pumpTrafficTextureQueue(scene);
      });
    }
    return;
  }

  const batch = [];
  for (const modelId of state.pendingModelIds) {
    state.pendingModelIds.delete(modelId);
    const model = TRAFFIC_MODEL_BY_ID.get(modelId);
    if (!model) continue;
    const record = getTrafficModelTextureRecord(state, modelId);
    if (record.status === 'ready' || record.status === 'loading' || record.status === 'failed') {
      continue;
    }
    batch.push(model);
    if (batch.length >= TRAFFIC_VISUAL_CONFIG.maxModelsPerLoadBatch) break;
  }
  if (batch.length === 0) return;

  evictTrafficModelsForCapacity(scene, state, batch.length);
  state.loaderActive = true;
  let queuedFileCount = 0;
  batch.forEach((model) => {
    const record = getTrafficModelTextureRecord(state, model.id);
    record.status = 'loading';
    record.attempts++;
    TRAFFIC_DIRECTIONS.forEach((direction) => {
      const { key, path } = model.directions[direction];
      if (scene.textures.exists(key)) return;
      const resolved = typeof resolveModelAssetPath === 'function'
        ? resolveModelAssetPath(path)
        : path;
      const separator = resolved.includes('?') ? '&' : '?';
      scene.load.image(
        key,
        `${resolved}${separator}trafficModel=${encodeURIComponent(model.id)}&load=${record.attempts}`,
      );
      queuedFileCount++;
    });
  });

  if (queuedFileCount === 0) {
    finalizeTrafficModelLoad(scene, state, batch);
    return;
  }

  scene.load.once('complete', () => {
    finalizeTrafficModelLoad(scene, state, batch);
  });
  scene.load.start();
}

function requestTrafficModels(scene, models) {
  const state = getTrafficState(scene);
  if (!state) return;
  Array.from(models ?? []).forEach((model) => {
    if (!model) return;
    const record = getTrafficModelTextureRecord(state, model.id);
    if (trafficModelTexturesAreReady(scene, model)) {
      record.status = 'ready';
      touchTrafficModel(state, model.id);
      return;
    }
    if (
      record.status === 'unloaded'
      && state.pendingModelIds.size < TRAFFIC_VISUAL_CONFIG.maxPendingModels
    ) {
      state.pendingModelIds.add(model.id);
    }
  });
  pumpTrafficTextureQueue(scene);
}

function ensureTrafficStarterTextures(scene) {
  const state = getTrafficState(scene);
  if (!state || state.starterRequested) return;
  state.starterRequested = true;
  requestTrafficModels(
    scene,
    TRAFFIC_STARTER_MODEL_IDS.map((modelId) => TRAFFIC_MODEL_BY_ID.get(modelId)),
  );
}

function getTrafficCameraRect(scene, paddingTiles = 0) {
  const camera = scene?.cameras?.main;
  if (!camera) return null;
  const zoom = Math.max(0.0001, Number(camera.zoom) || 1);
  const viewWidth = Math.max(0, Number(camera.width) || 0) / zoom;
  const viewHeight = Math.max(0, Number(camera.height) || 0) / zoom;
  const originX = Number.isFinite(camera.originX) ? camera.originX : 0.5;
  const originY = Number.isFinite(camera.originY) ? camera.originY : 0.5;
  const view = {
    x: (Number(camera.scrollX) || 0) + (Number(camera.width) || 0) * originX - viewWidth * originX,
    y: (Number(camera.scrollY) || 0) + (Number(camera.height) || 0) * originY - viewHeight * originY,
    width: viewWidth,
    height: viewHeight,
  };
  const padX = paddingTiles * TILE_WIDTH;
  const padY = paddingTiles * TILE_IMAGE_HEIGHT;
  return {
    x: view.x - padX,
    y: view.y - padY,
    width: view.width + padX * 2,
    height: view.height + padY * 2,
  };
}

function trafficPointInRect(point, rect) {
  return !!rect
    && point.x >= rect.x
    && point.x <= rect.x + rect.width
    && point.y >= rect.y
    && point.y <= rect.y + rect.height;
}

function getTrafficSurfacePoint(scene, row, col) {
  const iso = isoToScreen(col, row);
  return {
    x: iso.x + scene.offsetX,
    y: iso.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET - TILE_HEIGHT / 2,
    depthY: iso.y + TILE_HEIGHT / 2,
  };
}

// On a one-way tile of a widened road (getRoadCarriagewayBand), the whole tile carries
// one direction in two lanes: 'outer' is the kerb lane, 'inner' the lane beside the centre
// line. Everywhere else — two-way tiles, junctions, or a tile whose band direction doesn't
// match this move — `lane` is ignored and the point sits in the normal keep-left lane
// (getTrafficLaneKind / TRAFFIC_LANE_OFFSETS).
function getTrafficLanePoint(scene, tile, deltaRow, deltaCol, lane = 'outer') {
  const centerScreen = isoToScreen(tile.col, tile.row);
  const nextScreen = isoToScreen(tile.col + deltaCol, tile.row + deltaRow);
  const amount = getTrafficLaneOffsetAmount(
    nextScreen.x - centerScreen.x,
    nextScreen.y - centerScreen.y,
    getTrafficLaneKind(tile, deltaRow, deltaCol, lane),
  );
  const offset = getTrafficLeftLaneOffset(deltaRow, deltaCol, amount);
  const center = getTrafficSurfacePoint(scene, tile.row, tile.col);
  const shifted = isoToScreen(tile.col + offset.col, tile.row + offset.row);
  const unshifted = centerScreen;
  return {
    x: center.x + shifted.x - unshifted.x,
    y: center.y + shifted.y - unshifted.y,
    depthY: center.depthY + shifted.y - unshifted.y,
  };
}

function getTrafficLogicalBounds(scene, rect) {
  const surfaceYOffset = BUILDING_SURFACE_Y_OFFSET + TILE_HEIGHT / 2;
  const corners = [
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y],
    [rect.x + rect.width, rect.y + rect.height],
    [rect.x, rect.y + rect.height],
  ].map(([worldX, worldY]) => screenToIso(
    worldX - scene.offsetX,
    worldY - scene.offsetY + surfaceYOffset,
  ));
  return {
    minRow: Math.max(0, Math.floor(Math.min(...corners.map((point) => point.y))) - 2),
    maxRow: Math.min(MAP_HEIGHT - 1, Math.ceil(Math.max(...corners.map((point) => point.y))) + 2),
    minCol: Math.max(0, Math.floor(Math.min(...corners.map((point) => point.x))) - 2),
    maxCol: Math.min(MAP_WIDTH - 1, Math.ceil(Math.max(...corners.map((point) => point.x))) + 2),
  };
}

// A tile's roads a car may set out on, each with where it leads: [{ layer, neighbours }], or null.
// (memo: createTrafficRoadMemo)
function getTrafficRoadStarts(row, col, memo) {
  if (!isInsideMap(row, col) || !memo.surface(row, col)) return null;
  // nothing starts out inside a 海底隧道, but cars do come out of one: from the last tile
  // under the sea before a mouth (undersea-tunnel.js)
  if (memo.tunnel(row, col) && !isUnderseaTunnelExitTile(row, col)) return null;
  const starts = [];
  // (under a 天橋 crossing it, its deck's road too)
  [null, ...(memo.interchange(row, col) ? ['deck'] : [])].forEach((layer) => {
    const neighbours = getTrafficRoadNeighbours(row, col, layer, memo);
    if (neighbours.length) starts.push({ layer, neighbours });
  });
  return starts.length ? starts : null;
}

// The visible tiles' roads, kept from one refresh to the next (every refreshMs, they were all worked
// out again - most of the traffic's time a frame): until the road network changes
// (markTrafficNetworkDirty, via invalidateTrafficVisualNetwork), the number of road tiles or bridges
// does, or TRAFFIC_ROAD_STARTS_MS passes (anything else under a road, a terrain edit).
const TRAFFIC_ROAD_STARTS_MS = 2000;
let trafficRoadStartsRevision = 0;
let trafficRoadStartsCache = null;
function getTrafficRoadStartsCache(now) {
  const key = `${trafficRoadStartsRevision}|${typeof roadTileCount !== 'undefined' ? roadTileCount : ''}|${typeof bridgeMap !== 'undefined' ? bridgeMap?.size ?? '' : ''}|${typeof MAP_WIDTH === 'number' ? MAP_WIDTH : ''}`;
  const cache = trafficRoadStartsCache;
  if (!cache || cache.key !== key || !(now - cache.time <= TRAFFIC_ROAD_STARTS_MS)) {
    trafficRoadStartsCache = { key, time: now, tiles: new Map() };
  }
  return trafficRoadStartsCache;
}

function collectVisibleTrafficRoads(scene, rect) {
  const bounds = getTrafficLogicalBounds(scene, rect);
  const roads = [];
  const timeMultiplier = typeof getTrafficTimeOfDayMultiplier === 'function'
    ? getTrafficTimeOfDayMultiplier()
    : 1;
  const cache = getTrafficRoadStartsCache(Date.now());
  const width = typeof MAP_WIDTH === 'number' ? MAP_WIDTH : 65536;
  // (a tile not yet known is worked out with its neighbours once in this pass)
  let memo = null;
  for (let row = bounds.minRow; row <= bounds.maxRow; row++) {
    for (let col = bounds.minCol; col <= bounds.maxCol; col++) {
      // (the load first: most tiles carry none, and it is the cheapest to read)
      const baseLoad = Number(trafficMap?.[row]?.[col] ?? 0);
      const load = typeof applyTrafficTimeOfDayMultiplier === 'function'
        ? applyTrafficTimeOfDayMultiplier(baseLoad, timeMultiplier)
        : Math.max(0, Math.min(1, baseLoad * timeMultiplier));
      if (load <= TRAFFIC_VISUAL_CONFIG.minimumLoad) continue;
      const key = row * width + col;
      let starts = cache.tiles.get(key);
      if (starts === undefined) {
        memo ??= createTrafficRoadMemo();
        starts = getTrafficRoadStarts(row, col, memo);
        cache.tiles.set(key, starts);
      }
      if (!starts) continue;
      const point = getTrafficSurfacePoint(scene, row, col);
      if (!trafficPointInRect(point, rect)) continue;
      for (const { layer, neighbours } of starts) {
        roads.push(layer ? { row, col, layer, baseLoad, load, neighbours } : { row, col, baseLoad, load, neighbours });
      }
    }
  }
  return roads;
}

function weightedTrafficRoadPick(roads, random = Math.random) {
  const total = roads.reduce((sum, road) => sum + road.load ** 0.75, 0);
  if (total <= 0) return null;
  let pick = random() * total;
  for (const road of roads) {
    pick -= road.load ** 0.75;
    if (pick <= 0) return road;
  }
  return roads.at(-1) ?? null;
}

function getTrafficLegSurfaceLifts(current, next, layers = getTrafficRuntimeLayers()) {
  const direction = getTrafficDirectionForDelta(
    next.row - current.row,
    next.col - current.col,
  );
  const currentSurface = getTrafficRoadSurface(current.row, current.col, layers, current.layer);
  const nextSurface = getTrafficRoadSurface(next.row, next.col, layers, next.layer);
  if (!trafficRoadSurfacesConnect(currentSurface, nextSurface, direction)) {
    return { start: 0, boundary: 0, end: 0 };
  }

  const opposite = TRAFFIC_OPPOSITE_DIRECTION[direction];
  const currentBoundaryLift = Number(currentSurface.endpointLifts[direction]);
  const nextBoundaryLift = Number(nextSurface.endpointLifts[opposite]);
  return {
    start: currentSurface.centerLift,
    boundary: (currentBoundaryLift + nextBoundaryLift) / 2,
    end: nextSurface.centerLift,
  };
}

// Re-plot every ambient vehicle's current leg (keeping its progress along it) after the lane
// offsets change, so a calibration shows on the cars already on the road straight away.
function rebuildTrafficVehicleLegs(scene) {
  const vehicles = scene?.trafficVisualState?.vehicles;
  if (!Array.isArray(vehicles)) return 0;
  let rebuilt = 0;
  vehicles.forEach((vehicle) => {
    if (!vehicle?.leg || !vehicle.previous || !vehicle.current || !vehicle.next) return;
    vehicle.leg = createTrafficLeg(scene, vehicle.previous, vehicle.current, vehicle.next, vehicle.bandLane);
    rebuilt++;
  });
  if (typeof rebuildPortLorryLegs === 'function') rebuildPortLorryLegs(scene, scene.trafficVisualState);
  return rebuilt;
}

// How far past the tile centre the turn-back curve is drawn towards (it reaches about 3/4 of it)
const TRAFFIC_UTURN_PULL_TILES = 0.5;

function createTrafficLeg(scene, previous, current, next, lane = 'outer') {
  const incoming = {
    row: current.row - previous.row,
    col: current.col - previous.col,
  };
  const outgoing = {
    row: next.row - current.row,
    col: next.col - current.col,
  };
  const start = getTrafficLanePoint(scene, current, incoming.row, incoming.col, lane);
  const end = getTrafficLanePoint(scene, next, outgoing.row, outgoing.col, lane);
  const turn = classifyTrafficTurn(previous, current, next);
  if (turn === 'uturn') {
    // A turn back (a bus at its terminus, a car at a dead end) sets off along the way it came - a
    // bus stands parallel to its stop - pulls forward and swings round into the other lane
    // (Norton, 2026-11-28: 依家係總站既時候會轉左90度。應該平行停站，停完之後再行前少少掉頭).
    // It used to cut straight across, so a bus waited at its terminus side-on to the kerb.
    const centre = isoToScreen(current.col, current.row);
    const ahead = isoToScreen(current.col + incoming.col * TRAFFIC_UTURN_PULL_TILES, current.row + incoming.row * TRAFFIC_UTURN_PULL_TILES);
    const forward = { x: ahead.x - centre.x, y: ahead.y - centre.y };
    const across = getTrafficLanePoint(scene, current, outgoing.row, outgoing.col, lane);
    const pulled = (point) => ({ x: point.x + forward.x, y: point.y + forward.y, depthY: point.depthY + forward.y });
    return {
      cubic: true,
      start,
      control1: pulled(start),
      control2: pulled(across),
      end,
      turn,
      surfaceLifts: getTrafficLegSurfaceLifts(current, next),
    };
  }
  const control = turn === 'straight'
    ? {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
        depthY: (start.depthY + end.depthY) / 2,
      }
    : getTrafficLanePoint(scene, current, outgoing.row, outgoing.col, lane);
  return {
    start,
    control,
    end,
    turn,
    surfaceLifts: getTrafficLegSurfaceLifts(current, next),
  };
}

function trafficLegSurfaceLiftAt(leg, t) {
  const startLift = Number(leg.surfaceLifts?.start) || 0;
  const boundaryLift = Number(leg.surfaceLifts?.boundary) || 0;
  const endLift = Number(leg.surfaceLifts?.end) || 0;
  return t <= 0.5
    ? startLift + (boundaryLift - startLift) * t * 2
    : boundaryLift + (endLift - boundaryLift) * (t - 0.5) * 2;
}

function evaluateTrafficLeg(leg, progress) {
  const t = Math.max(0, Math.min(1, progress));
  const inverse = 1 - t;
  if (leg?.cubic) {
    const value = (key) => (
      inverse ** 3 * leg.start[key]
      + 3 * inverse * inverse * t * leg.control1[key]
      + 3 * inverse * t * t * leg.control2[key]
      + t ** 3 * leg.end[key]
    );
    const derivative = (key) => (
      3 * inverse * inverse * (leg.control1[key] - leg.start[key])
      + 6 * inverse * t * (leg.control2[key] - leg.control1[key])
      + 3 * t * t * (leg.end[key] - leg.control2[key])
    );
    // (a turn back on a bridge deck keeps to the deck: lifted as the quadratic legs are)
    const lift = leg.surfaceLifts ? trafficLegSurfaceLiftAt(leg, t) : 0;
    return {
      x: value('x'),
      y: value('y') - lift,
      depthY: value('depthY') - lift,
      dx: derivative('x'),
      dy: derivative('y'),
      surfaceLift: lift,
    };
  }
  const value = (key) => (
    inverse * inverse * leg.start[key]
    + 2 * inverse * t * leg.control[key]
    + t * t * leg.end[key]
  );
  const derivative = (key) => (
    2 * inverse * (leg.control[key] - leg.start[key])
    + 2 * t * (leg.end[key] - leg.control[key])
  );
  const surfaceLift = trafficLegSurfaceLiftAt(leg, t);
  return {
    x: value('x'),
    y: value('y') - surfaceLift,
    depthY: value('depthY') - surfaceLift,
    dx: derivative('x'),
    dy: derivative('y'),
    surfaceLift,
  };
}

function createIceCreamCubicLeg(start, control1, control2, end) {
  return {
    cubic: true,
    start,
    control1,
    control2,
    end,
    turn: 'parking',
    surfaceLifts: { start: 0, boundary: 0, end: 0 },
  };
}

function createIceCreamPointLeg(start, end) {
  return {
    start,
    control: {
      x: (start.x + end.x) / 2,
      y: (start.y + end.y) / 2,
      depthY: (start.depthY + end.depthY) / 2,
    },
    end,
    turn: 'straight',
    surfaceLifts: { start: 0, boundary: 0, end: 0 },
  };
}

function getIceCreamParkingPoint(scene, parking) {
  const center = getTrafficSurfacePoint(scene, parking.road.row, parking.road.col);
  // `shift` (tiles, optional) moves the spot along the curb: the fish trucks queue one behind
  // another (typhoon-shelter-market.js)
  const shift = parking.shift || { row: 0, col: 0 };
  const shifted = isoToScreen(
    parking.road.col + parking.buildingSide.col * ICE_CREAM_EVENT_CONFIG.parkingOffsetTiles + shift.col,
    parking.road.row + parking.buildingSide.row * ICE_CREAM_EVENT_CONFIG.parkingOffsetTiles + shift.row,
  );
  const unshifted = isoToScreen(parking.road.col, parking.road.row);
  const surface = getTrafficRoadSurface(
    parking.road.row,
    parking.road.col,
    getTrafficRuntimeLayers(),
  );
  const lift = Number(surface?.centerLift) || 0;
  return {
    x: center.x + shifted.x - unshifted.x,
    y: center.y + shifted.y - unshifted.y - lift,
    depthY: center.depthY + shifted.y - unshifted.y - lift,
    dx: 0,
    dy: 0,
    surfaceLift: lift,
  };
}

function getIceCreamForwardScreenVector(tile, direction, amountTiles) {
  const start = isoToScreen(tile.col, tile.row);
  const end = isoToScreen(
    tile.col + direction.col * amountTiles,
    tile.row + direction.row * amountTiles,
  );
  return {
    x: end.x - start.x,
    y: end.y - start.y,
    depthY: end.y - start.y,
  };
}

function createIceCreamRoadLegs(scene, path) {
  const legs = [];
  for (let index = 0; index < path.length - 1; index++) {
    const current = path[index];
    const next = path[index + 1];
    const previous = index > 0
      ? path[index - 1]
      : {
          row: current.row - (next.row - current.row),
          col: current.col - (next.col - current.col),
        };
    legs.push({
      kind: 'road',
      current,
      next,
      leg: createTrafficLeg(scene, previous, current, next),
    });
  }
  return legs;
}

function createIceCreamArrivalLegs(scene, path, outside, parking) {
  const roadLegs = createIceCreamRoadLegs(scene, path);
  if (roadLegs.length === 0) return [];
  const finalRoadLeg = roadLegs.at(-1);
  const arrivalDirection = {
    row: finalRoadLeg.next.row - finalRoadLeg.current.row,
    col: finalRoadLeg.next.col - finalRoadLeg.current.col,
  };
  const parkingPoint = getIceCreamParkingPoint(scene, parking);
  // a spot with a `heading` (a fish truck's parking bay, typhoon-shelter-market.js) is driven into
  // nose first, the curve ending that way; otherwise the vehicle pulls in along the road
  const forward = getIceCreamForwardScreenVector(
    parking.road,
    parking.heading || arrivalDirection,
    ICE_CREAM_EVENT_CONFIG.parkingCurveLeadTiles,
  );
  finalRoadLeg.kind = 'parkingApproach';
  finalRoadLeg.leg = createIceCreamCubicLeg(
    evaluateTrafficLeg(finalRoadLeg.leg, 0),
    evaluateTrafficLeg(finalRoadLeg.leg, 0.42),
    {
      x: parkingPoint.x - forward.x,
      y: parkingPoint.y - forward.y,
      depthY: parkingPoint.depthY - forward.depthY,
    },
    parkingPoint,
  );
  const delta = {
    row: path[1].row - path[0].row,
    col: path[1].col - path[0].col,
  };
  const outsidePoint = getTrafficLanePoint(scene, outside, delta.row, delta.col);
  const edgePoint = evaluateTrafficLeg(roadLegs[0].leg, 0);
  return [{
    kind: 'entry',
    current: null,
    next: path[0],
    leg: createIceCreamPointLeg(outsidePoint, edgePoint),
  }, ...roadLegs];
}

function createIceCreamDepartureLegs(scene, path, outside, parking) {
  const roadLegs = createIceCreamRoadLegs(scene, path);
  if (roadLegs.length === 0) return [];
  const firstRoadLeg = roadLegs[0];
  const departureDirection = {
    row: firstRoadLeg.next.row - firstRoadLeg.current.row,
    col: firstRoadLeg.next.col - firstRoadLeg.current.col,
  };
  const parkingPoint = getIceCreamParkingPoint(scene, parking);
  // out of a parking bay it backs out the way it went in, then drives off
  const forward = getIceCreamForwardScreenVector(
    parking.road,
    parking.heading ? { row: -parking.heading.row, col: -parking.heading.col } : departureDirection,
    ICE_CREAM_EVENT_CONFIG.parkingCurveLeadTiles,
  );
  firstRoadLeg.kind = 'parkingDeparture';
  firstRoadLeg.leg = createIceCreamCubicLeg(
    parkingPoint,
    {
      x: parkingPoint.x + forward.x,
      y: parkingPoint.y + forward.y,
      depthY: parkingPoint.depthY + forward.depthY,
    },
    evaluateTrafficLeg(firstRoadLeg.leg, 0.58),
    evaluateTrafficLeg(firstRoadLeg.leg, 1),
  );
  const lastRoadLeg = roadLegs.at(-1);
  const delta = {
    row: outside.row - path.at(-1).row,
    col: outside.col - path.at(-1).col,
  };
  const edgePoint = evaluateTrafficLeg(lastRoadLeg.leg, 1);
  const outsidePoint = getTrafficLanePoint(scene, outside, delta.row, delta.col);
  return [...roadLegs, {
    kind: 'exit',
    current: path.at(-1),
    next: null,
    leg: createIceCreamPointLeg(edgePoint, outsidePoint),
  }];
}

function setIceCreamTruckPosition(event, position, updateDirection = true) {
  if (updateDirection) {
    setTrafficVehicleVisual(event, position, 0, true);
    return;
  }
  event.sprite.setPosition(position.x, position.y);
  event.lastPosition = position;
  event.sprite.setDepth(getWorldDepth('object', position.depthY + TILE_HEIGHT / 2));
  updateTrafficVehicleLights(event, position, true, true);
}

function isRuntimeIceCreamParkingRoad(row, col) {
  if (!isRuntimeTrafficRoad(row, col)) return false;
  const surface = getTrafficRoadSurface(row, col, getTrafficRuntimeLayers());
  return surface?.kind === 'flat' || surface?.kind === 'elevated-flat';
}

// `getNeighbours` must be getTrafficRoadIncomingNeighbours when the result's `path` (the
// reversed search) is what gets driven — an arrival — since one-way band tiles make the
// forward graph unsafe to walk backwards. Departures drive `targetToOutside` directly and
// keep the default outgoing neighbours.
function getRuntimeIceCreamRouteOutsideView(scene, parking, firstTravelDelta, getNeighbours = getTrafficRoadNeighbours) {
  const visibleRect = getTrafficCameraRect(scene);
  const spawnRect = getTrafficCameraRect(
    scene,
    TRAFFIC_VISUAL_CONFIG.viewportPaddingTiles + 1,
  );
  if (!visibleRect || !spawnRect) return null;
  const parkingPoint = getTrafficSurfacePoint(scene, parking.road.row, parking.road.col);
  if (!trafficPointInRect(parkingPoint, visibleRect)) return null;
  const firstStep = firstTravelDelta
    ? {
        row: parking.road.row + firstTravelDelta.row,
        col: parking.road.col + firstTravelDelta.col,
      }
    : null;

  const targetToOutside = findTrafficPathOutsideView(
    parking.road,
    (row, col) => !trafficPointInRect(getTrafficSurfacePoint(scene, row, col), spawnRect),
    getNeighbours,
    { firstStep },
  );
  if (!targetToOutside || targetToOutside.length < 2) return null;
  const path = [...targetToOutside].reverse();
  const outside = getTrafficVirtualOutsideTile(path);
  return outside ? { targetToOutside, path, outside } : null;
}

function collectRuntimeIceCreamTargets(scene, random = Math.random) {
  if (typeof buildingData === 'undefined') return [];

  const targets = [];
  for (const [id, record] of Object.entries(buildingData)) {
    if (!isIceCreamTargetBuilding(record?.type)) continue;
    const [row, col] = id.split(':').map(Number);
    const parkingCandidates = collectIceCreamParkingCandidates(
      { row, col },
      record,
      isRuntimeIceCreamParkingRoad,
    );
    for (const parking of parkingCandidates) {
      const arrivalDirection = getIceCreamArrivalDirectionForBuildingSide(parking.buildingSide);
      if (!arrivalDirection) continue;
      const arrivalOutboundDirection = {
        row: -arrivalDirection.row,
        col: -arrivalDirection.col,
      };
      const route = getRuntimeIceCreamRouteOutsideView(
        scene,
        parking,
        arrivalOutboundDirection,
        getTrafficRoadIncomingNeighbours,
      );
      const departureRoute = getRuntimeIceCreamRouteOutsideView(
        scene,
        parking,
        arrivalDirection,
      );
      if (!route || !departureRoute) continue;
      targets.push({
        targetId: id,
        targetType: record.type,
        parking,
        arrivalDirection,
        path: route.path,
        outside: route.outside,
        departurePath: departureRoute.targetToOutside,
        departureOutside: departureRoute.outside,
      });
    }
  }
  for (let index = targets.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.max(0, Math.min(0.999999, random())) * (index + 1));
    [targets[index], targets[swapIndex]] = [targets[swapIndex], targets[index]];
  }
  return targets;
}

function spawnIceCreamEvent(scene, state, random = Math.random) {
  const model = TRAFFIC_MODEL_BY_ID.get('icecream_van');
  if (!model) return false;
  if (!trafficModelTexturesAreReady(scene, model)) {
    requestTrafficModels(scene, [model]);
    return false;
  }

  const target = collectRuntimeIceCreamTargets(scene, random)[0];
  if (!target) return false;
  const movementLegs = createIceCreamArrivalLegs(
    scene,
    target.path,
    target.outside,
    target.parking,
  );
  if (movementLegs.length === 0) return false;

  const sprite = scene.add.image(0, 0, model.directions.ne.key);
  addToRenderLayer(scene, sprite, 'objectLayer');
  sprite.setOrigin(model.originX, model.originY);
  sprite.setScale(model.scale);
  sprite.setMask(scene.worldMask);

  const event = {
    id: `icecream_${state.nextVehicleId++}`,
    model,
    sprite,
    targetId: target.targetId,
    targetType: target.targetType,
    parking: target.parking,
    arrivalDirection: target.arrivalDirection,
    arrivalPath: target.path,
    outside: target.outside,
    departurePath: target.departurePath,
    departureOutside: target.departureOutside,
    phase: 'entering',
    movementLegs,
    movementIndex: 0,
    progress: 0,
    current: null,
    next: target.path[0],
    textureDirection: 'ne',
    lastPosition: null,
    sound: null,
    soundPausedForSimulation: false,
    musicElapsedMs: 0,
    musicComplete: false,
  };
  createTrafficVehicleLights(scene, event);
  setIceCreamTruckPosition(event, evaluateTrafficLeg(movementLegs[0].leg, 0));
  state.iceCreamEvent = event;
  return true;
}

function getIceCreamEventAudioVolume(scene, event) {
  const camera = scene?.cameras?.main;
  const position = event?.lastPosition;
  if (!camera || !position) return 0;
  const rect = getTrafficCameraRect(scene);
  if (!rect) return 0;
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const distance = Math.hypot(position.x - centerX, position.y - centerY);
  const audibleRadius = Math.max(rect.width, rect.height) * 0.8;
  const proximity = Math.max(0, Math.min(1, 1 - distance / Math.max(1, audibleRadius)));
  const zoomFade = Math.max(0, Math.min(
    1,
    (camera.zoom - TRAFFIC_VISUAL_CONFIG.zoomSilent) / (TRAFFIC_VISUAL_CONFIG.zoomMin - TRAFFIC_VISUAL_CONFIG.zoomSilent),
  ));
  const ambientMix = typeof getStoredAmbientVolume === 'function'
    ? getStoredAmbientVolume()
    : 1;
  return ICE_CREAM_EVENT_CONFIG.musicBaseVolume * proximity * zoomFade * ambientMix;
}

function startIceCreamEventMusic(scene, event) {
  if (typeof ensureGameEventAudio === 'function' && !ensureGameEventAudio(scene, ICE_CREAM_AUDIO_KEY,
    () => startIceCreamEventMusic(scene, event))) return;
  event.musicElapsedMs = 0;
  event.musicComplete = false;
  const audioCache = scene?.cache?.audio;
  // (the browser version streams it: audio.js isStreamedGameAudio)
  const audioIsReady = (typeof isStreamedGameAudio === 'function' && isStreamedGameAudio(ICE_CREAM_AUDIO_KEY))
    || (audioCache?.has?.(ICE_CREAM_AUDIO_KEY)
    ?? audioCache?.exists?.(ICE_CREAM_AUDIO_KEY)
    ?? true);
  if (!scene?.sound || scene.sound.locked || !audioIsReady) {
    return;
  }
  const sound = (typeof addGameSound === 'function' ? addGameSound : (s, key, config) => s.sound.add(key, config))(scene, ICE_CREAM_AUDIO_KEY, {
    loop: false,
    volume: getIceCreamEventAudioVolume(scene, event),
  });
  sound.once('complete', () => {
    event.musicComplete = true;
  });
  sound.play();
  event.sound = sound;
}

function completeIceCreamParking(scene, event) {
  event.phase = 'parkedPlaying';
  event.current = null;
  event.next = null;
  startIceCreamEventMusic(scene, event);
}

function beginIceCreamDeparture(scene, event) {
  if (event.sound) {
    event.sound.off?.('complete');
    event.sound.stop?.();
    event.sound.destroy?.();
    event.sound = null;
  }
  const currentRoute = getRuntimeIceCreamRouteOutsideView(
    scene,
    event.parking,
    event.arrivalDirection,
  );
  const departurePath = currentRoute?.targetToOutside ?? event.departurePath;
  const departureOutside = currentRoute?.outside ?? event.departureOutside;
  const movementLegs = createIceCreamDepartureLegs(
    scene,
    departurePath,
    departureOutside,
    event.parking,
  );
  if (movementLegs.length === 0) {
    event.phase = 'finished';
    return;
  }
  event.phase = 'leaving';
  event.movementLegs = movementLegs;
  event.movementIndex = 0;
  event.progress = 0;
  event.current = movementLegs[0].current;
  event.next = movementLegs[0].next;
}

// Also drives the fish trucks (typhoon-shelter-market.js), which park with their own `onParked`.
function advanceIceCreamMovement(scene, state, event, delta, speedMultiplier, onParked = completeIceCreamParking) {
  let descriptor = event.movementLegs[event.movementIndex];
  if (!descriptor) {
    event.phase = event.phase === 'leaving' ? 'finished' : event.phase;
    return;
  }
  event.current = descriptor.current;
  event.next = descriptor.next;
  if (
    ['road', 'parkingApproach', 'parkingDeparture'].includes(descriptor.kind)
    && trafficVehicleHasBlockingLeader(event, buildTrafficLegBuckets([
      ...state.vehicles,
      ...(scene.transportVisualState?.vehicles || []),
      // the fish trucks follow one another into their queue
      ...(state.fishTrucks ? [...state.fishTrucks.values()].filter((truck) => truck !== event) : []),
    ]))
  ) {
    return;
  }

  const progressAmount = computeTrafficProgressAmount(
    delta,
    false,
    speedMultiplier,
    TRAFFIC_VISUAL_CONFIG,
    event.model.speedFactor * getTrafficLegSpeedFactor(descriptor.leg),
  );
  const hold = typeof getTrafficSignalHoldProgress === 'function'
    ? getTrafficSignalHoldProgress(scene, event.current, event.next, event.progress)
    : null;
  event.progress = hold === null
    ? event.progress + progressAmount
    : Math.min(event.progress + progressAmount, hold);
  let transitions = 0;
  while (
    event.progress >= 1
    && transitions++ < TRAFFIC_VISUAL_CONFIG.maxLegTransitionsPerFrame
  ) {
    event.progress -= 1;
    event.movementIndex++;
    const nextDescriptor = event.movementLegs[event.movementIndex];
    if (!nextDescriptor) {
      setIceCreamTruckPosition(event, evaluateTrafficLeg(descriptor.leg, 1));
      event.current = null;
      event.next = null;
      if (event.phase === 'leaving') event.phase = 'finished';
      else onParked(scene, event);
      return;
    }
    if (
      event.phase === 'entering'
      && ['road', 'parkingApproach'].includes(nextDescriptor.kind)
    ) {
      event.phase = 'drivingToTarget';
    }
    event.current = nextDescriptor.current;
    event.next = nextDescriptor.next;
    descriptor = nextDescriptor;
    // Carry-over progress must also obey the signal on the new leg.
    const nextHold = typeof getTrafficSignalHoldProgress === 'function'
      ? getTrafficSignalHoldProgress(scene, event.current, event.next, 0)
      : null;
    if (nextHold !== null) event.progress = Math.min(event.progress, nextHold);
  }
  const activeDescriptor = event.movementLegs[event.movementIndex];
  setIceCreamTruckPosition(
    event,
    evaluateTrafficLeg(activeDescriptor.leg, event.progress),
    ['road', 'parkingApproach', 'parkingDeparture'].includes(activeDescriptor.kind),
  );
}

function updateIceCreamEvent(scene, state, delta, paused, speedMultiplier) {
  const event = state.iceCreamEvent;
  if (!event) {
    if (paused || scene.cameras.main.zoom < TRAFFIC_VISUAL_CONFIG.zoomMin) return;
    state.iceCreamCooldownMinutes = Math.max(
      0,
      state.iceCreamCooldownMinutes - getDisplayedMinutesElapsed(Math.min(1000, Math.max(0, delta))),
    );
    if (state.iceCreamCooldownMinutes > 0) return;
    const weather = typeof city === 'undefined' ? null : city.weather;
    if (!canSpawnIceCreamTruckForWeather(weather)) return;
    if (typeof getGameTimeOfDayMinutes === 'function' && !isIceCreamTruckHour(getGameTimeOfDayMinutes())) return;
    if (!spawnIceCreamEvent(scene, state)) {
      state.iceCreamCooldownMinutes = getDisplayedMinutesElapsed(ICE_CREAM_EVENT_CONFIG.retryCooldownMs);
      return;
    }
    return;
  }

  const targetStillExists = typeof buildingData !== 'undefined'
    && buildingData[event.targetId]?.type === event.targetType;
  if (!targetStillExists && !['parkedPlaying', 'leaving'].includes(event.phase)) {
    destroyIceCreamEvent(event);
    state.iceCreamEvent = null;
    state.iceCreamCooldownMinutes = randomIceCreamCooldown();
    return;
  }

  if (event.sound) {
    event.sound.setVolume?.(getIceCreamEventAudioVolume(scene, event));
    if (paused && !event.soundPausedForSimulation) {
      event.sound.pause?.();
      event.soundPausedForSimulation = true;
    } else if (!paused && event.soundPausedForSimulation) {
      event.sound.resume?.();
      event.soundPausedForSimulation = false;
    }
  }
  if (paused) return;

  if (event.phase === 'entering' || event.phase === 'drivingToTarget' || event.phase === 'leaving') {
    advanceIceCreamMovement(scene, state, event, delta, speedMultiplier);
  } else if (event.phase === 'parkedPlaying') {
    event.musicElapsedMs += Math.max(0, delta);
    if (
      event.musicComplete
      || event.musicElapsedMs >= ICE_CREAM_EVENT_CONFIG.musicDurationFallbackMs
      || !targetStillExists
    ) {
      beginIceCreamDeparture(scene, event);
    }
  }

  if (event.phase === 'finished') {
    destroyIceCreamEvent(event);
    state.iceCreamEvent = null;
    state.iceCreamCooldownMinutes = randomIceCreamCooldown();
  }
}

// Under the sea in a 海底隧道 (undersea-tunnel.js): a leg that starts or ends on a tile under the
// water, from the mouth in to the mouth out.
function isTrafficVehicleUnderSea(vehicle) {
  if (typeof getUnderseaTunnelSurface !== 'function') return false;
  return [vehicle?.current, vehicle?.next].some((tile) => tile && getUnderseaTunnelSurface(tile.row, tile.col)?.hidden);
}

// A vehicle's depth in the object band; on a 海底隧道 portal, between the portal's layers.
function getTrafficVehicleDepth(vehicle, position) {
  // up on a 天橋 / 懸索橋, or running onto one: over its deck (road-flyovers.js)
  const raised = typeof highBridgeVehicleDepth === 'function' ? highBridgeVehicleDepth(vehicle, position) : null;
  if (raised != null) return raised;
  const portalDepth = typeof getUnderseaTunnelVehicleDepth === 'function' ? getUnderseaTunnelVehicleDepth(vehicle) : null;
  // (the nudge: a vehicle in the nearer of two lanes kept over its neighbour - refreshTrafficVehicleDepths)
  const depth = portalDepth ?? getWorldDepth('object', position.depthY + TILE_HEIGHT / 2) + (vehicle.__depthNudge || 0);
  // under a 地鐵 viaduct: below its deck, and its lamps too (they sort up to 0.14 after it)
  const deck = typeof metroDeckDepthOver === 'function' && typeof activeScene !== 'undefined'
    ? metroDeckDepthOver(activeScene, position.x, position.y) : null;
  return deck != null && depth > deck - 0.2 ? deck - 0.2 : depth;
}

function setTrafficVehicleVisual(vehicle, position, time = 0, forceDepth = false) {
  const underSea = isTrafficVehicleUnderSea(vehicle);
  if (vehicle.sprite.visible === underSea) vehicle.sprite.setVisible(!underSea);
  if (underSea && vehicle.lightsVisible !== false) {
    forEachTrafficVehicleLamp(vehicle, (lamp) => { lamp.setVisible(false).setAlpha(0); });
    forEachTrafficVehicleTube(vehicle, (bar) => { bar.setVisible(false).setAlpha(0); });
    vehicle.lightsVisible = false;
  }
  const direction = getTrafficTextureDirection(
    position.dx,
    position.dy,
    vehicle.textureDirection,
  );
  vehicle.textureDirection = direction;
  const key = vehicle.model.directions[direction].key;
  if (vehicle.sprite.texture?.key !== key) vehicle.sprite.setTexture(key);
  vehicle.sprite.setPosition(position.x, position.y);
  vehicle.lastPosition = position;
  // Share the object band so foreground buildings can occlude traffic. Building
  // sprites include a half-tile front-edge bias in getBuildingSortDepth(); apply
  // the same bias to the wheel contact point so a bus beside the first footprint
  // tile does not disappear for a full tile before its depth catches up.
  // on a 海底隧道 portal the depth is kept between its layers every frame, lamps and all
  const onPortal = typeof getUnderseaTunnelVehicleDepth === 'function' && getUnderseaTunnelVehicleDepth(vehicle) != null;
  // under a 地鐵 viaduct, and the frame it comes out: every frame too, kept under the deck
  const underDeck = typeof metroDeckDepthOver === 'function' && typeof activeScene !== 'undefined'
    && metroDeckDepthOver(activeScene, position.x, position.y) != null;
  const deckEdge = underDeck || vehicle.__underDeck;
  vehicle.__underDeck = underDeck;
  // on a 天橋 / 懸索橋 (and the frame it leaves one): sorted every frame, a tile at a time
  const raised = typeof highBridgeVehicleDepth === 'function' && highBridgeVehicleDepth(vehicle, position) != null;
  const raisedEdge = raised || vehicle.__onHighBridge;
  vehicle.__onHighBridge = raised;
  if (forceDepth || onPortal || deckEdge || raisedEdge) {
    vehicle.sprite.setDepth(getTrafficVehicleDepth(vehicle, position));
  }
  if (!underSea) updateTrafficVehicleLights(vehicle, position, forceDepth || onPortal || deckEdge || raisedEdge);
}

// Two vehicles side by side in neighbouring lanes (passing each other, or overtaking) whose ends overlap
// on screen: sorted by their centres, the one further down the road always drew on top, even from the
// far lane, and the near one's end showed through it (Norton 2026-12-26: 車輪顯示圖層有問題). Boxes
// side by side on a 2:1 ground overlap on screen only where their lengths overlap, and there the nearer
// lane is in front, so that one is nudged just over the other. Plain road only: not on a bridge deck,
// a tunnel portal or under a viaduct, which keep their own depths.
const TRAFFIC_ISO_AXES = [[2 / Math.sqrt(5), 1 / Math.sqrt(5)], [2 / Math.sqrt(5), -1 / Math.sqrt(5)]];
const trafficTileAxisPx = () => (typeof TILE_WIDTH === 'number' ? Math.hypot(TILE_WIDTH / 2, TILE_HEIGHT / 2) : Math.hypot(50, 25));   // one tile along a map axis

function trafficVehicleLaneFrame(position) {
  const len = Math.hypot(position.dx || 0, position.dy || 0);
  if (!len) return null;
  const d = [position.dx / len, position.dy / len];
  const dots = TRAFFIC_ISO_AXES.map((a) => a[0] * d[0] + a[1] * d[1]);
  const i = Math.abs(dots[0]) >= Math.abs(dots[1]) ? 0 : 1;
  if (Math.abs(dots[i]) < 0.97) return null;                 // turning: left as it is
  const other = TRAFFIC_ISO_AXES[1 - i];
  return { axis: i, u: TRAFFIC_ISO_AXES[i], e: other[1] > 0 ? other : [-other[0], -other[1]] };
}

function nudgeSideBySideTrafficDepths(vehicles) {
  const items = [];
  const TILE_AXIS_PX = trafficTileAxisPx();
  for (const vehicle of vehicles) {
    vehicle.__depthNudge = 0;
    const position = vehicle.lastPosition;
    if (!position || !vehicle.sprite?.visible || vehicle.__onHighBridge || vehicle.__underDeck) continue;
    if (typeof getUnderseaTunnelVehicleDepth === 'function' && getUnderseaTunnelVehicleDepth(vehicle) != null) continue;
    const frame = trafficVehicleLaneFrame(position);
    if (!frame) continue;
    const half = ((vehicle.model?.lengthTiles ?? 0.3) * TILE_AXIS_PX) / 2;
    items.push({ vehicle, position, frame, half, depth: position.depthY });
  }
  const reach = TILE_AXIS_PX * 1.6;
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (a.frame.axis !== b.frame.axis) continue;
      const dx = b.position.x - a.position.x, dy = b.position.y - a.position.y;
      if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
      // delta = along * u + across * e
      const { u, e } = a.frame;
      const det = u[0] * e[1] - u[1] * e[0];
      const along = (dx * e[1] - dy * e[0]) / det;
      const across = (u[0] * dy - u[1] * dx) / det;
      if (Math.abs(across) < 6 || Math.abs(across) > TILE_AXIS_PX * 0.7) continue;   // one lane, or apart
      if (Math.abs(along) >= a.half + b.half) continue;                                      // not side by side
      const [near, far] = across > 0 ? [b, a] : [a, b];
      const need = far.depth + far.vehicle.__depthNudge + 0.2 - near.depth;
      if (need > near.vehicle.__depthNudge) near.vehicle.__depthNudge = need;
    }
  }
}

function refreshTrafficVehicleDepths(state, time) {
  if (!state || time < state.nextDepthRefreshTime) return;
  nudgeSideBySideTrafficDepths(state.vehicles);
  state.vehicles.forEach((vehicle) => {
    const position = vehicle.lastPosition;
    if (!position) return;
    vehicle.sprite.setDepth(getTrafficVehicleDepth(vehicle, position));
    setTrafficVehicleLightDepth(vehicle, position);
  });
  state.nextDepthRefreshTime = time + TRAFFIC_VISUAL_CONFIG.depthRefreshMs;
}

function maybeRequestTrafficModelForSpawn(scene, time, random = Math.random) {
  const state = getTrafficState(scene);
  if (
    state.loaderActive
    || state.pendingModelIds.size > 0
    || time - state.lastModelDiscoveryTime < TRAFFIC_VISUAL_CONFIG.modelDiscoveryMs
  ) {
    return;
  }

  const desired = pickWeightedTrafficModel(random, TRAFFIC_MODEL_REGISTRY);
  if (desired && !trafficModelTexturesAreReady(scene, desired)) {
    state.lastModelDiscoveryTime = time;
    requestTrafficModels(scene, [desired]);
  }
}

function pickTrafficModelWithTruckBoost(random, models, boost, mix = getTrafficTaxiMix()) {
  const weightOf = (model) => getTrafficModelSpawnWeight(model, mix) * (model?.category === 'truck' ? boost : 1);
  const candidates = models.filter((model) => weightOf(model) > 0);
  const total = candidates.reduce((sum, model) => sum + weightOf(model), 0);
  if (total <= 0) return null;
  let pick = random() * total;
  for (const model of candidates) {
    pick -= weightOf(model);
    if (pick <= 0) return model;
  }
  return candidates.at(-1) ?? null;
}

function chooseTrafficModelForSpawn(scene, random = Math.random, road = null) {
  const state = getTrafficState(scene);
  let readyModels = getReadyTrafficModels(scene);
  if (typeof isTransportExpansionActive === 'function' && isTransportExpansionActive()) {
    readyModels = readyModels.filter((model) => model.category !== 'bus');
  }
  const weather = typeof city === 'undefined' ? null : city.weather;
  if (isTrafficSevereWeather(weather)) {
    readyModels = readyModels.filter((model) => !TRAFFIC_SEVERE_WEATHER_GROUNDED_CATEGORIES.includes(model.category));
  }
  if (readyModels.length === 0) return null;
  // 貨櫃車 (port-freight.js): more trucks on the roads the port's cargo takes
  // (the same model objects, only weighed differently: a vehicle keeps its registry model)
  const truckBoost = road && typeof getPortFreightTruckBoostAt === 'function' ? getPortFreightTruckBoostAt(road.row, road.col) : 1;
  const selected = truckBoost > 1
    ? pickTrafficModelWithTruckBoost(random, readyModels, truckBoost)
    : pickWeightedTrafficModel(random, readyModels);
  if (selected) touchTrafficModel(state, selected.id);
  return selected;
}

function hasTrafficSpawnConflict(state, current, next, scene = null) {
  const vehicles = [...state.vehicles, ...(state.iceCreamEvent ? [state.iceCreamEvent] : []), ...(state.lorries?.list ?? [])];
  // not on a tile a tram is on, or about to be (tram-lines.js updateTramVehicles)
  const onTram = (tile) => tile && tile.row === current.row && tile.col === current.col;
  if (scene?.tramTrafficLeaders?.some((tram) => onTram(tram.current) || onTram(tram.next))) return true;
  if (scene?.lightRailTrafficLeaders?.some((car) => onTram(car.current) || onTram(car.next))) return true;
  return vehicles.some((vehicle) => (
    vehicle.current
    && vehicle.next
    && trafficTileBucketKey(vehicle.current) === trafficTileBucketKey(current)
    && trafficTileBucketKey(vehicle.next) === trafficTileBucketKey(next)
  ));
}

function chooseSchoolBusForSpawn(scene, random = Math.random) {
  const ready = TRAFFIC_SCHOOL_BUS_MODELS.filter((model) => trafficModelTexturesAreReady(scene, model));
  const selected = ready[Math.min(ready.length - 1, Math.floor(random() * ready.length))] ?? null;
  if (selected) touchTrafficModel(getTrafficState(scene), selected.id);
  return selected;
}

function spawnTrafficVehicle(scene, roads, random = Math.random, time = 0, schoolBus = false) {
  const state = getTrafficState(scene);
  for (let attempt = 0; attempt < 12; attempt++) {
    const road = weightedTrafficRoadPick(roads, random);
    if (!road) return false;
    const next = road.neighbours[Math.floor(random() * road.neighbours.length)];
    if (!next || hasTrafficSpawnConflict(state, road, next, scene)) continue;
    const model = schoolBus ? chooseSchoolBusForSpawn(scene, random) : chooseTrafficModelForSpawn(scene, random, road);
    if (!model) return false;

    const previous = {
      row: road.row - (next.row - road.row),
      col: road.col - (next.col - road.col),
    };
    const current = trafficLayeredTile(road.row, road.col, road.layer);
    const sprite = scene.add.image(0, 0, model.directions.ne.key);
    addToRenderLayer(scene, sprite, 'objectLayer');
    sprite.setOrigin(model.originX, model.originY);
    sprite.setScale(model.scale);
    sprite.setMask(scene.worldMask);

    const vehicle = {
      id: state.nextVehicleId++,
      model,
      sprite,
      previous,
      current,
      next: trafficLayeredTile(next.row, next.col, next.layer),
      progress: random() * 0.8,
      textureDirection: 'ne',
      leg: null,
      busDwellRemainingMs: 0,
      busDwellHandledForLeg: false,
      busDwellMatchedSide: undefined,
      busDepartTaperActive: false,
      // Which of a widened road's two same-direction lanes this car keeps to (see
      // getTrafficLanePoint). Buses stay on the kerb side, where their stops are.
      bandLane: model.category === 'bus' || random() < 0.5 ? 'outer' : 'inner',
    };
    createTrafficVehicleLights(scene, vehicle);
    vehicle.leg = createTrafficLeg(scene, vehicle.previous, vehicle.current, vehicle.next, vehicle.bandLane);
    setTrafficVehicleVisual(
      vehicle,
      evaluateTrafficLeg(vehicle.leg, vehicle.progress),
      time,
      true,
    );
    if (typeof registerVehicleTrackingSprite === 'function') {
      registerVehicleTrackingSprite(vehicle, 'traffic');
    }
    state.vehicles.push(vehicle);
    return true;
  }
  return false;
}

function removeTrafficVehiclesOutside(scene, rect, time) {
  const state = getTrafficState(scene);
  state.vehicles = state.vehicles.filter((vehicle) => {
    const position = evaluateTrafficLeg(vehicle.leg, vehicle.progress);
    const tracked = typeof isVehicleTrackerTarget === 'function'
      && isVehicleTrackerTarget(scene, 'traffic', vehicle.id);
    const keep = (trafficPointInRect(position, rect) || tracked)
      && runtimeTrafficTilesConnect(vehicle.current, vehicle.next);
    if (!keep) destroyTrafficVehicle(vehicle);
    return keep;
  });
  refreshTrafficVehicleDepths(state, time);
}

function refreshVisibleTraffic(scene, time) {
  const state = getTrafficState(scene);
  const rect = getTrafficCameraRect(scene, TRAFFIC_VISUAL_CONFIG.viewportPaddingTiles);
  removeTrafficVehiclesOutside(scene, rect, time);
  const roads = collectVisibleTrafficRoads(scene, rect);
  const managedCount = typeof getManagedTransportVehicleCount === 'function'
    ? getManagedTransportVehicleCount(scene, rect)
    : 0;
  const timeMultiplier = typeof getTrafficTimeOfDayMultiplier === 'function'
    ? getTrafficTimeOfDayMultiplier()
    : 1;
  const config = { ...TRAFFIC_VISUAL_CONFIG, maxVehicles: getTrafficVehicleCap(scene.cameras?.main?.zoom) };
  const lorryCount = typeof refreshPortLorries === 'function' ? refreshPortLorries(scene, state, roads, rect, time, timeMultiplier) : 0;
  const ordinaryTarget = Math.max(0, computeTrafficVehicleTarget(
    roads.map((road) => road.baseLoad),
    config,
    timeMultiplier,
  ) - managedCount - lorryCount);
  const schoolBuses = state.vehicles.reduce((n, vehicle) => n + (vehicle.model?.schoolBus ? 1 : 0), 0);
  const stormy = isTrafficSevereWeather(typeof city === 'undefined' ? null : city.weather);
  const schoolBusQuota = stormy ? 0 : getTrafficSchoolBusQuota(ordinaryTarget);
  // (those still on their way after the run keep their places: retireSchoolBuses sees them off)
  const target = Math.min(config.maxVehicles, ordinaryTarget + Math.max(schoolBusQuota, schoolBuses));

  const excess = Math.max(0, state.vehicles.length - target);
  if (excess > 0) {
    let remaining = excess;
    for (let index = state.vehicles.length - 1; index >= 0 && remaining > 0; index--) {
      const vehicle = state.vehicles[index];
      if (typeof isVehicleTrackerTarget === 'function'
        && isVehicleTrackerTarget(scene, 'traffic', vehicle.id)) continue;
      state.vehicles.splice(index, 1);
      destroyTrafficVehicle(vehicle);
      remaining--;
    }
  }

  const spawnBudget = computeTrafficSpawnBudget(state.vehicles.length - schoolBuses, Math.min(ordinaryTarget, target - schoolBuses));
  if (ordinaryTarget > 0 && !stormy && isTrafficSchoolRun(getTrafficClockMinutes(), TRAFFIC_SCHOOL_RUN_PRELOAD_MINUTES)) {
    requestTrafficModels(scene, TRAFFIC_SCHOOL_BUS_MODELS.filter((model) => !trafficModelTexturesAreReady(scene, model)));
  }
  for (let n = schoolBuses; n < schoolBusQuota && state.vehicles.length < target; n++) {
    if (!spawnTrafficVehicle(scene, roads, Math.random, time, true)) break;
  }
  if (spawnBudget > 0) maybeRequestTrafficModelForSpawn(scene, time);
  for (let attempt = 0; attempt < spawnBudget && state.vehicles.length < target; attempt++) {
    if (!spawnTrafficVehicle(scene, roads, Math.random, time)) break;
  }

  state.lastRefreshTime = time;
  state.dirty = false;
}

// A managed transport (real bus company) vehicle keeps a `renderedProgress`
// distinct from its backend-driven `progress` (transport-visuals.js eases it
// and clamps it for spacing) - anything reading a leader's position for
// headway purposes should prefer that on-screen value over the raw backend
// one, since that's what would actually visually overlap. Ordinary ambient
// vehicles have no such split, so they fall back to their own `.progress`.
function getTrafficLeaderEffectiveProgress(leader) {
  return Number.isFinite(leader.renderedProgress) ? leader.renderedProgress : leader.progress;
}

// leaders on a given frame overwhelmingly sit on a handful of distinct
// current->next legs, and only same-leg vehicles can ever block one another
// - bucketing by leg turns the per-vehicle scan below from O(vehicles ×
// leaders) into O(vehicles + leaders), same-leg group sizes staying tiny even
// as citywide vehicle counts grow.
function trafficLegBucketKey(current, next) {
  return `${trafficTileBucketKey(current)}|${trafficTileBucketKey(next)}`;
}

// (a 天橋's deck over a road is a road of its own: its traffic never queues behind the road's)
function trafficTileBucketKey(tile) {
  return tile.layer ? `${tile.row},${tile.col},${tile.layer}` : `${tile.row},${tile.col}`;
}

// Two indexes over the same pass: leaders by leg (same-leg following) and leaders by the tile
// they are on (`byTile`), so a vehicle can also see the one just ahead on the next tile - the
// queue that forms behind a red signal or a dwelling bus spans legs.
function buildTrafficLegBuckets(vehicles) {
  const buckets = new Map();
  const byTile = new Map();
  const byNext = new Map();
  const push = (map, key, vehicle) => { let list = map.get(key); if (!list) map.set(key, list = []); list.push(vehicle); };
  for (const vehicle of vehicles) {
    if (!vehicle.current || !vehicle.next) continue;
    push(buckets, trafficLegBucketKey(vehicle.current, vehicle.next), vehicle);
    push(byTile, trafficTileBucketKey(vehicle.current), vehicle);
    push(byNext, trafficTileBucketKey(vehicle.next), vehicle);
  }
  buckets.byTile = byTile;
  buckets.byNext = byNext;
  return buckets;
}

function trafficVehicleLengthTiles(vehicle) {
  const model = vehicle?.model;
  if (Number.isFinite(model?.lengthTiles)) return model.lengthTiles;
  return Math.max(0.2, (Number(model?.headwayFactor) || 1) * TRAFFIC_VISUAL_CONFIG.minimumHeadwayTiles - TRAFFIC_FOLLOW_GAP_TILES);
}

// Keep the junction clear (Norton, 2026-11-28: 所有交通都唔好疊埋一齊): a vehicle whose nose has reached
// the edge of the tile ahead does not go in while another vehicle is crossing that tile the other way
// - leaving it at right angles, or already in it from a side road. A leg runs centre to centre, so
// the tile's edge is half way. Once in, it carries on. A vehicle kept waiting
// TRAFFIC_JUNCTION_PATIENCE frames goes anyway, rather than a ring of them waiting on each other
// for ever. `tile` is the vehicle's next tile.
const TRAFFIC_JUNCTION_PATIENCE = 240;
function trafficJunctionOccupiedAcross(vehicle, progress, leaderBuckets) {
  const { current, next } = vehicle;
  if (!current || !next || !leaderBuckets.byTile) return false;
  const nose = progress + trafficVehicleLengthTiles(vehicle) / 2;
  if (nose < 0.44 || nose > 0.58) return false;
  const dr = next.row - current.row, dc = next.col - current.col;
  const across = (other) => {
    if (other === vehicle || !other.current || !other.next) return false;
    return (other.next.row - other.current.row) * dr + (other.next.col - other.current.col) * dc === 0;
  };
  // (one turning on it, whichever way it came from, is in the way too)
  const turning = (other) => other !== vehicle && !!other.leg && other.leg.turn !== 'straight';
  const key = trafficTileBucketKey(next);
  const leaving = (leaderBuckets.byTile.get(key) ?? []).some((other) => (across(other) || turning(other))
    && getTrafficLeaderEffectiveProgress(other) < 0.5 + trafficVehicleLengthTiles(other) / 2);
  if (leaving) return true;
  return (leaderBuckets.byNext?.get(key) ?? []).some((other) => across(other)
    && getTrafficLeaderEffectiveProgress(other) + trafficVehicleLengthTiles(other) / 2 > 0.5);
}

function trafficHeadwayFor(vehicle, leader) {
  return TRAFFIC_VISUAL_CONFIG.minimumHeadwayTiles
    * Math.max(vehicle.model?.headwayFactor ?? 1, leader.model?.headwayFactor ?? 1);
}

// Two cars heading onto the same one-way widened-road tile in different lanes (see
// getTrafficLanePoint) are side by side, not nose to tail — neither should queue behind
// the other. Where the lanes merge again (a junction, a plain road) they do queue.
function trafficVehiclesInSeparateBandLanes(vehicle, leader, tile) {
  if ((vehicle.bandLane ?? 'outer') === (leader.bandLane ?? 'outer')) return false;
  if (typeof getRoadCarriagewayBand !== 'function') return false;
  const band = getRoadCarriagewayBand(tile.row, tile.col);
  return !!band && band.direction !== 'shared';
}

// A 輕鐵 level crossing kept clear (Norton, 2026-11-28: 啲車會卡住): a vehicle about to go over a
// crossing's stop line holds there unless there is room for the whole of it beyond the track -
// otherwise it stood on the track, queued behind the traffic past it, and the light rail waited for
// it. The stop line (progress) to hold at, or null.
function getTrafficCrossingKeepClearHold(scene, vehicle, leaderBuckets) {
  const { current, next } = vehicle;
  const junctions = scene?.trafficSignalJunctions;
  if (!junctions?.size || !current || !next || current.layer === 'deck' || next.layer === 'deck') return null;
  if (typeof trafficSignalJunctionKey !== 'function' || !junctions.get(trafficSignalJunctionKey(next.row, next.col))?.lightRail) return null;
  const stop = typeof lightRailCrossingStopProgress === 'function' ? lightRailCrossingStopProgress(vehicle.model?.headwayFactor) : 0.52;
  if (vehicle.progress > stop + 1e-6) return null;   // over the line: it carries on
  const dr = next.row - current.row, dc = next.col - current.col;
  const beyondKey = trafficTileBucketKey({ row: next.row + dr, col: next.col + dc });
  const nextKey = trafficTileBucketKey(next);
  const mine = trafficVehicleLengthTiles(vehicle);
  // its front past the crossing's far edge: 0.5 + its length from the crossing's middle
  const needed = 0.5 + mine;
  const blocks = (o, base) => {
    const rear = base + getTrafficLeaderEffectiveProgress(o) - trafficVehicleLengthTiles(o) / 2;
    return rear - TRAFFIC_FOLLOW_GAP_TILES < needed;
  };
  const leaving = (leaderBuckets.byTile?.get(nextKey) ?? []).some((o) => o !== vehicle && o.next
    && trafficTileBucketKey(o.next) === beyondKey && blocks(o, 0));
  const past = (leaderBuckets.byTile?.get(beyondKey) ?? []).some((o) => o !== vehicle && o.next
    && trafficTileBucketKey(o.next) !== nextKey && blocks(o, 1));
  return leaving || past ? stop : null;
}

function trafficVehicleHasBlockingLeader(vehicle, leaderBuckets) {
  if (!vehicle.current || !vehicle.next) return false;
  if (trafficJunctionOccupiedAcross(vehicle, vehicle.progress, leaderBuckets)) {
    vehicle.junctionWaitFrames = (vehicle.junctionWaitFrames || 0) + 1;
    if (vehicle.junctionWaitFrames < TRAFFIC_JUNCTION_PATIENCE) return true;
  } else {
    vehicle.junctionWaitFrames = 0;
  }
  const bucket = leaderBuckets.get(trafficLegBucketKey(vehicle.current, vehicle.next));
  if (bucket?.some((leader) => {
    if (leader === vehicle) return false;
    if (trafficVehiclesInSeparateBandLanes(vehicle, leader, vehicle.next)) return false;
    const leaderProgress = getTrafficLeaderEffectiveProgress(leader);
    return leaderProgress > vehicle.progress
      && leaderProgress - vehicle.progress < trafficHeadwayFor(vehicle, leader);
  })) return true;
  // One that left the same tile just ahead of it by another way (they part at a junction): until
  // it is a headway on, it is still in the way.
  const sameTile = leaderBuckets.byTile?.get(trafficTileBucketKey(vehicle.current));
  if (sameTile?.some((leader) => {
    if (leader === vehicle || !leader.next || !leader.previous || !vehicle.previous) return false;
    if (trafficTileBucketKey(leader.next) === trafficTileBucketKey(vehicle.next)) return false; // same leg: above
    if (trafficTileBucketKey(leader.previous) !== trafficTileBucketKey(vehicle.previous)) return false;
    const leaderProgress = getTrafficLeaderEffectiveProgress(leader);
    return leaderProgress > vehicle.progress && leaderProgress - vehicle.progress < trafficHeadwayFor(vehicle, leader);
  })) return true;
  // A leader already on the tile this leg ends at is (1 - progress) + its own progress ahead,
  // unless it is oncoming traffic heading back onto our tile.
  const ahead = leaderBuckets.byTile?.get(trafficTileBucketKey(vehicle.next));
  if (!ahead) return false;
  return ahead.some((leader) => {
    if (leader === vehicle || !leader.next) return false;
    if (trafficTileBucketKey(leader.next) === trafficTileBucketKey(vehicle.current)) {
      // one about to turn back there (a bus at its terminus) still stands in this lane, facing on
      // (createTrafficLeg 'uturn'): queue behind it; anything else coming this way is oncoming
      if (leader.leg?.turn !== 'uturn' || getTrafficLeaderEffectiveProgress(leader) > 0.5) return false;
      return (1 - vehicle.progress) < trafficHeadwayFor(vehicle, leader);
    }
    if (trafficVehiclesInSeparateBandLanes(vehicle, leader, vehicle.next)) return false;
    const leaderProgress = getTrafficLeaderEffectiveProgress(leader);
    const gap = (1 - vehicle.progress) + leaderProgress;
    if (gap < trafficHeadwayFor(vehicle, leader)) return true;
    // round a corner the way along the road is longer than the way between them: by the straight
    // line too (the middles of the legs)
    const at = (v, p) => [v.current.row + (v.next.row - v.current.row) * p, v.current.col + (v.next.col - v.current.col) * p];
    const [ar, ac] = at(vehicle, vehicle.progress), [br, bc] = at(leader, leaderProgress);
    // (a leader turning cuts inside the corner: a little more room)
    const margin = leader.leg && leader.leg.turn !== 'straight' ? 0.1 : 0;
    return Math.hypot(ar - br, ac - bc) < trafficHeadwayFor(vehicle, leader) + margin;
  });
}

function advanceTrafficVehicle(scene, vehicle, amount, viewRect, time) {
  vehicle.progress += amount;
  let transitions = 0;
  while (
    vehicle.progress >= 1
    && transitions < TRAFFIC_VISUAL_CONFIG.maxLegTransitionsPerFrame
  ) {
    transitions++;
    vehicle.progress -= 1;
    const previous = vehicle.current;
    const current = vehicle.next;
    // no turning back in front of a 海底隧道 (undersea-tunnel.js)
    const neighbours = getTrafficRoadNeighbours(current.row, current.col, current.layer).filter((tile) => (
      typeof isUnderseaTunnelUTurn !== 'function' || !isUnderseaTunnelUTurn(previous, current, tile)
    ));
    const next = chooseNextTrafficTile(previous, current, neighbours);
    if (!next) return false;

    vehicle.previous = previous;
    vehicle.current = current;
    vehicle.next = trafficLayeredTile(next.row, next.col, next.layer);
    vehicle.leg = createTrafficLeg(scene, vehicle.previous, vehicle.current, vehicle.next, vehicle.bandLane);
    vehicle.busDwellHandledForLeg = false;
    vehicle.busDwellMatchedSide = undefined;
    const tracked = typeof isVehicleTrackerTarget === 'function'
      && isVehicleTrackerTarget(scene, 'traffic', vehicle.id);
    if (!trafficPointInRect(vehicle.leg.start, viewRect) && !tracked) return false;
  }
  if (vehicle.progress >= 1) return false;
  setTrafficVehicleVisual(vehicle, evaluateTrafficLeg(vehicle.leg, vehicle.progress), time);
  return true;
}

function updateTrafficVisuals(time, delta) {
  const scene = this;
  const state = getTrafficState(scene);
  const camera = scene?.cameras?.main;
  if (!state || !camera) return;

  if (scene.scene?.isVisible && !scene.scene.isVisible()) {
    if (state.vehicles.length > 0 || state.iceCreamEvent || state.fishTrucks?.size) clearTrafficVisuals(scene);
    return;
  }

  purgeSevereWeatherGroundedTraffic(state, typeof city === 'undefined' ? null : city.weather);
  purgeAmbientBusesForTransportExpansion(state);
  retireSchoolBuses(scene, state);

  const paused = typeof simPaused !== 'undefined' && simPaused;
  const speedMultiplier = typeof getVehicleVisualSpeedMultiplier === 'function'
    ? getVehicleVisualSpeedMultiplier()
    : (paused ? 0 : Math.max(0, Number(typeof simSpeedMul === 'undefined' ? 1 : simSpeedMul) || 0));

  if (!(typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode)) {
    updateIceCreamEvent(scene, state, delta, paused, speedMultiplier);
    // the fish trucks queueing at the typhoon shelters' 魚檔 before dawn
    if (typeof updateTyphoonShelterFishTrucks === 'function') updateTyphoonShelterFishTrucks(scene, state, delta, paused, speedMultiplier);
  }

  if (
    (camera.zoom < TRAFFIC_VISUAL_CONFIG.zoomMin
      && !(typeof hasActiveVehicleTrackers === 'function' && hasActiveVehicleTrackers(scene, 'traffic')))
    || (typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode)
  ) {
    if (state.vehicles.length > 0 || state.lorries?.list.length) {
      clearOrdinaryTrafficVisuals(state);
      if (typeof clearPortLorries === 'function') clearPortLorries(state);
      state.dirty = true;
    }
    if (
      typeof isTerrainCreatorMode !== 'undefined'
      && isTerrainCreatorMode
      && state.iceCreamEvent
    ) {
      destroyIceCreamEvent(state.iceCreamEvent);
      state.iceCreamEvent = null;
      state.iceCreamCooldownMinutes = randomIceCreamCooldown(true);
    }
    return;
  }

  ensureTrafficStarterTextures(scene);
  if (getReadyTrafficModels(scene).length === 0) return;

  if (state.dirty || time - state.lastRefreshTime >= TRAFFIC_VISUAL_CONFIG.refreshMs) {
    refreshVisibleTraffic(scene, time);
  }

  const lorries = state.lorries?.list ?? [];
  if (lorries.length && speedMultiplier <= 0) updatePortLorries(scene, state, delta, 0, null);
  if (speedMultiplier <= 0 || state.vehicles.length + lorries.length === 0) return;

  const viewRect = getTrafficCameraRect(scene, TRAFFIC_VISUAL_CONFIG.viewportPaddingTiles);
  // Real transport-company buses are on-screen obstacles too, not just other
  // ambient vehicles - otherwise ordinary traffic drives straight through them.
  const busLeaders = scene?.transportVisualState?.vehicles || [];
  const fishTruckLeaders = state.fishTrucks ? [...state.fishTrucks.values()] : [];
  // and the trams on a narrow road, in the lanes with the cars (tram-lines.js updateTramVehicles)
  // (and the 輕鐵's on a narrow road: light-rail-lines.js updateLightRailCars)
  const tramLeaders = [...(scene.tramTrafficLeaders || []), ...(scene.lightRailTrafficLeaders || [])];
  const leaders = state.iceCreamEvent
    ? [...state.vehicles, state.iceCreamEvent, ...busLeaders, ...fishTruckLeaders, ...tramLeaders, ...lorries]
    : [...state.vehicles, ...busLeaders, ...fishTruckLeaders, ...tramLeaders, ...lorries];
  const leaderBuckets = buildTrafficLegBuckets(leaders);
  state.vehicles = state.vehicles.filter((vehicle) => {
    if (trafficVehicleHasBlockingLeader(vehicle, leaderBuckets)) return true;

    if (vehicle.busDwellRemainingMs > 0) {
      if (!paused) vehicle.busDwellRemainingMs -= delta * speedMultiplier;
      if (vehicle.busDwellRemainingMs > 0) {
        setTrafficVehicleVisual(vehicle, evaluateTrafficLeg(vehicle.leg, vehicle.progress), time);
        return true;
      }
      vehicle.busDwellRemainingMs = 0;
      vehicle.busDepartTaperActive = true;
    }

    let progressAmount = computeTrafficProgressAmount(
      delta,
      paused,
      speedMultiplier,
      TRAFFIC_VISUAL_CONFIG,
      vehicle.model.speedFactor * getTrafficLegSpeedFactor(vehicle.leg),
    );

    // Apply the stop line before bus-stop arrival can consume the step.
    if (typeof getTrafficSignalHoldProgress === 'function') {
      const hold = getTrafficSignalHoldProgress(scene, vehicle.current, vehicle.next, vehicle.progress, vehicle.model?.headwayFactor);
      if (hold !== null && vehicle.progress + progressAmount > hold) {
        progressAmount = Math.max(0, hold - vehicle.progress);
      }
    }
    // and keep a 輕鐵 crossing clear: no going over the stop line without room beyond the track
    {
      const hold = getTrafficCrossingKeepClearHold(scene, vehicle, leaderBuckets);
      if (hold !== null && vehicle.progress + progressAmount > hold) progressAmount = Math.max(0, hold - vehicle.progress);
    }

    if (vehicle.model.category === 'bus' && vehicle.current && vehicle.next) {
      // A leg's progress runs from AT vehicle.current (0) to AT vehicle.next
      // (1) - see createTrafficLeg - so the stop to check against is the tile
      // the bus is heading toward (next, via the outgoing current->next
      // direction), and dwelling must freeze at progress 1 to actually land
      // on that tile instead of stopping partway there.
      //
      // Determined once per leg (reset on leg transition) and reused for the
      // whole crossing, so a leg with no bus stop never tapers speed at all -
      // only a leg that actually has one beside it slows/stops/resumes.
      if (vehicle.busDwellMatchedSide === undefined) {
        const deltaRow = vehicle.next.row - vehicle.current.row;
        const deltaCol = vehicle.next.col - vehicle.current.col;
        vehicle.busDwellMatchedSide = findMatchingBusStopSide(
          vehicle.next.row, vehicle.next.col, deltaRow, deltaCol,
        );
      }

      if (vehicle.busDepartTaperActive) {
        const departEnd = TRAFFIC_VISUAL_CONFIG.busStopDepartEndProgress;
        if (vehicle.progress >= departEnd) {
          vehicle.busDepartTaperActive = false;
        } else {
          const minFactor = TRAFFIC_VISUAL_CONFIG.busStopDwellMinSpeedFactor;
          const t = vehicle.progress / Math.max(1e-6, departEnd);
          progressAmount *= minFactor + (1 - minFactor) * t;
        }
      }

      if (vehicle.busDwellMatchedSide) {
        progressAmount *= getBusStopDwellSpeedFactor(vehicle.progress);
        if (
          !vehicle.busDwellHandledForLeg
          && vehicle.progress < 1
          && vehicle.progress + progressAmount >= 1
        ) {
          vehicle.busDwellHandledForLeg = true;
          vehicle.progress = 1;
          vehicle.busDwellRemainingMs = TRAFFIC_VISUAL_CONFIG.busStopDwellMs;
          setTrafficVehicleVisual(vehicle, evaluateTrafficLeg(vehicle.leg, vehicle.progress), time);
          return true;
        }
      }
    }

    const keep = advanceTrafficVehicle(scene, vehicle, progressAmount, viewRect, time);
    if (!keep) destroyTrafficVehicle(vehicle);
    return keep;
  });
  // the container ports' lorries (port-lorries.js), in the same queues
  if (lorries.length) updatePortLorries(scene, state, delta, speedMultiplier, leaderBuckets);
}

const trafficVisualTestApi = {
  TRAFFIC_VISUAL_CONFIG,
  TRAFFIC_LIGHT_CONFIG,
  TRAFFIC_LIGHT_PROFILES,
  ICE_CREAM_EVENT_CONFIG,
  ICE_CREAM_EDUCATION_TARGET_TYPES,
  ICE_CREAM_VISITOR_ATTRACTION_TYPES,
  ICE_CREAM_TARGET_TYPES,
  TRAFFIC_DIRECTIONS,
  TRAFFIC_MODEL_REGISTRY,
  TRAFFIC_MODEL_BY_ID,
  trafficCarriagewayBandAllows,
  getTrafficTextureDirection,
  computeTrafficLightStrength,
  getTrafficLightProfile,
  getTrafficVehicleLightAnchors,
  getTrafficVehicleLightPose,
  trafficLampIsOn,
  TRAFFIC_LIGHT_VIEW_DIRECTIONS,
  TRAFFIC_LIGHT_LAMPS,
  TRAFFIC_LIGHT_EXTERIOR_LAMPS,
  TRAFFIC_LIGHT_DECK_LAMPS,
  TRAFFIC_LIGHT_DECK_TUBES,
  getTrafficLeftLaneOffset,
  getTrafficLaneOffsetAmount,
  getTrafficLaneScreenDirection,
  getTrafficLaneKind,
  TRAFFIC_LANE_OFFSETS,
  TRAFFIC_LANE_KINDS,
  TRAFFIC_LANE_SCREEN_DIRECTIONS,
  rebuildTrafficVehicleLegs,
  computeTrafficVehicleTarget,
  computeTrafficSpawnBudget,
  computeTrafficProgressAmount,
  pickWeightedTrafficModel,
  TRAFFIC_TAXI_MIX_BY_DISTRICT,
  getTrafficModelSpawnWeight,
  classifyTrafficTurn,
  chooseNextTrafficTile,
  buildTrafficLegBuckets,
  trafficVehicleHasBlockingLeader,
  isTrafficFlatRoadTile,
  getTrafficLegSpeedFactor,
  getTrafficCompassDirection,
  findMatchingBusStopSide,
  getBusStopDwellSpeedFactor,
  getTrafficDirectionForDelta,
  TRAFFIC_SEVERE_WEATHER_GROUNDED_CATEGORIES,
  isTrafficSevereWeather,
  chooseTrafficModelForSpawn,
  isTrafficSchoolRun,
  getTrafficSchoolBusQuota,
  getTrafficSchoolBusPresence,
  retireSchoolBuses,
  purgeSevereWeatherGroundedTraffic,
  purgeAmbientBusesForTransportExpansion,
  canSpawnIceCreamTruckForWeather,
  isIceCreamTruckHour,
  isIceCreamTargetBuilding,
  findTrafficPathOutsideView,
  getTrafficVirtualOutsideTile,
  getIceCreamArrivalDirectionForBuildingSide,
  collectIceCreamParkingCandidates,
  getTrafficRoadSurface,
  getTrafficRoadSurfaces,
  isTrafficInterchangeTile,
  trafficRoadSurfacesConnect,
  getTrafficLegSurfaceLifts,
  evaluateTrafficLeg,
  getTrafficCameraRect,
  setTrafficVehicleVisual,
  createTrafficVehicleLights,
  updateTrafficVehicleLights,
  refreshTrafficVehicleDepths,
  nudgeSideBySideTrafficDepths,
  trafficModelTexturesAreReady,
  getPinnedTrafficModelIds,
  evictTrafficModelsForCapacity,
  requestTrafficModels,
  getReadyTrafficModels,
  setupTrafficVisuals,
  updateTrafficVisuals,
  destroyTrafficVehicle,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = trafficVisualTestApi;
}

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, {
    setupTrafficVisuals,
    updateTrafficVisuals,
    clearTrafficVisuals,
    invalidateTrafficVisualView,
    invalidateTrafficVisualNetwork,
  });
}
