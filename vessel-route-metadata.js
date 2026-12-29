// Immutable calibration data captured with the visual route calibrator.
//
// Coordinates are logical isometric-world tiles, not screen pixels:
//   alongFromQuayCenterTiles: positive clockwise along the quay from its
//                             outward normal (n:+col, e:+row, s:-col, w:-row)
//   normalFromQuayTiles:      positive from the land edge out toward water
//
// Keeping these values in a script-loaded metadata object avoids fetches and
// lets vessel-visuals cache the fully resolved absolute berth with its route.

const VESSEL_ROUTE_METADATA_VALUE = Object.freeze({
  schemaVersion: 1,
  // 2026-12-29: the 334 m ship at her true size, her sprite's origin at the middle of her waterline (vessel-visuals.js). The
  // land ends half a tile out from the last tile's middle and she is 2.42 tiles broad: alongside, amidships at the quay's
  // middle - from where vessel-visuals.js moves her along it, off what land there is past its ends.
  calibrationId: 'vessel-berth-2026-12-29-v13',
  berthAnchorsByVisualVariant: Object.freeze({
    ll: Object.freeze({ alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 }),
    lr: Object.freeze({ alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 }),
    ul: Object.freeze({ alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 }),
    ur: Object.freeze({ alongFromQuayCenterTiles: 0, normalFromQuayTiles: 1.83 }),
  }),
  depthRulesByVisualVariant: Object.freeze({
    // LL and LR both sit close enough to the quay that ordinary world-Y
    // sorting can tuck the vessel below the large harbor artwork. Off the
    // quay they draw in front (getVesselRenderDepth); UL/UR retain world sorting.
    //
    // Tried adding UL here too on 2026-08-02 after its recalibration moved
    // it closer to the quay (thinking it had hit the same problem LL/LR
    // needed this for) - reverted, screenshots showed it made things WORSE,
    // not better. The port sprite is one flat image (pier + cranes +
    // container yard painted together, no per-element depth within it), so
    // "always render the ship in front of the whole port" can only be
    // globally right or wrong for a given berth's camera geometry - for UL
    // it made the ship draw over crane legs that are supposed to occlude
    // it from this angle, which reads as visually worse than the original
    // "sinks into the yard" issue it was meant to fix.
    ll: Object.freeze({
      nearBerthMode: 'front-of-port',
      portDepthOffset: 1,
    }),
    lr: Object.freeze({
      nearBerthMode: 'front-of-port',
      portDepthOffset: 1,
    }),
  }),
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = VESSEL_ROUTE_METADATA_VALUE;
}

if (typeof globalThis !== 'undefined') {
  globalThis.VESSEL_ROUTE_METADATA = VESSEL_ROUTE_METADATA_VALUE;
}
