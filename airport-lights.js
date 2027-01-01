'use strict';

// 機場夜景 (Norton, 2026-12-20: 「機場夜景燈光，跑道指示燈，航空塔指示燈」). The modular airfield (airfield.js)
// and the parts pack's buildings (constants.js AIRPORT_PART_TYPES) at night:
// - the runways: white edge lights, a green threshold and red end bar at each end, and a sequenced white
//   approach strobe beyond each end;
// - the taxiways: blue edge lights where the paving stops, green centre-line studs;
// - the apron: a warm pool under every light mast, the car park's and the fire station's lamps;
// - the buildings: the terminals' (and the fire station's, the towers' cab's) glass lit a cool white, a red beacon
//   blinking on top of each control tower and radar, the light masts' heads.
// All of it is placed from what is on the map, never from hand-measured points: the ground lights from the
// tiles, the lit glass and the beacons from the building's own texture as loaded (its glass picked out by
// colour, its top found by alpha), so the same code holds for every view's picture and for the staged,
// trimmed and re-padded textures of a packaged build.
// Few display objects and little per-frame work, as the night lighting asks (building-lighting.js): the ground's
// lights baked once into one half-size texture, a small Graphics for the strobes redrawn on each step, an image
// per lit building and a sprite per beacon, placed twice a second; by day and in a city with no airfield, a look
// every half second and nothing else.

const AIRPORT_LIGHTS = Object.freeze({
  refreshMs: 500,
  runwayEdge: 0xf4f1e2,
  threshold: 0x39d353,
  runwayEnd: 0xff3b30,
  taxiEdge: 0x3b82ff,
  taxiCentre: 0x39d353,
  strobe: 0xffffff,
  pool: 0xffd9a0,
  glass: [214, 232, 255],   // 赤鱲角 at night: the glass walls a cool white, faintly blue
  beaconPeriod: 1400,
  strobePeriod: 1600,
});

// Per part: whether its glass is lit (and in which band of its height, top 0 .. bottom 1), its beacon, a
// lamp head on top, the ground pools it casts (in its lot's own frame, 0..size).
const AIRPORT_LIGHT_PARTS = Object.freeze({
  airport_terminal_small: { glass: [0, 1] },
  airport_terminal_medium: { glass: [0, 1] },
  airport_fire_station: { glass: [0, 1], pools: [[1, 1, 0.9]] },
  airport_tower_small: { glass: [0.04, 0.3], beacon: 'red' },
  airport_tower_large: { glass: [0.05, 0.3], beacon: 'red' },
  airport_radar: { beacon: 'red' },
  airport_light_mast: { head: true, pools: [[0.5, 0.5, 1.6]] },
  airport_car_park: { pools: [[0.8, 0.8, 0.9], [0.8, 2.2, 0.9], [2.2, 0.8, 0.9], [2.2, 2.2, 0.9]] },
  airport_fuel_farm: { pools: [[1, 1, 0.8]] },
});

function airportLightStrength(scene) {
  if (typeof isBuildingLightsEnabled === 'function' && !isBuildingLightsEnabled()) return 0;
  if (typeof getRuntimeBuildingLightStrength === 'function') return Math.max(0, Math.min(1, Number(getRuntimeBuildingLightStrength(scene)) || 0));
  return 0;
}

// ── the ground: the tiles' lights (pure, in the map's logical frame) ──────────────────────────────────
// [{ row, col, color, size, kind, role }] - a light at (row, col), a tile's centre at the integer.
function getAirfieldLightPoints(kindAt, keys) {
  const out = [];
  const isPaved = (k) => k === 'R' || k === 'T' || k === 'A';
  const add = (row, col, color, size, role) => out.push({ row, col, color, size, kind: 'steady', role });
  (keys || []).forEach((key) => {
    const [row, col] = key.split(':').map(Number);
    const kind = kindAt(row, col);
    if (kind === 'R') {
      // the runway's direction: along the column when its row neighbours are runway too
      const alongCol = kindAt(row, col - 1) === 'R' || kindAt(row, col + 1) === 'R';
      const alongRow = kindAt(row - 1, col) === 'R' || kindAt(row + 1, col) === 'R';
      const horizontal = alongCol || !alongRow;
      const [dr, dc] = horizontal ? [0, 1] : [1, 0];   // along
      const [er, ec] = horizontal ? [1, 0] : [0, 1];   // across
      // an intersection's crossing tile: no edge lights across the other runway
      if (alongCol && alongRow) return;
      [-0.25, 0.25].forEach((t) => [-0.46, 0.46].forEach((s) => {
        add(row + dr * t + er * s, col + dc * t + ec * s, AIRPORT_LIGHTS.runwayEdge, 1.25, 'runwayEdge');
      }));
      add(row, col, AIRPORT_LIGHTS.runwayEdge, 0.8, 'runwayCentre');
      [-1, 1].forEach((sign) => {
        if (kindAt(row - dr * sign, col - dc * sign) === 'R') return;
        // the runway's end: the green threshold, the red end bar just inside, the approach strobes out
        [-0.4, -0.2, 0, 0.2, 0.4].forEach((s) => {
          add(row - dr * sign * 0.47 + er * s, col - dc * sign * 0.47 + ec * s, AIRPORT_LIGHTS.threshold, 1.4, 'threshold');
          add(row - dr * sign * 0.38 + er * s, col - dc * sign * 0.38 + ec * s, AIRPORT_LIGHTS.runwayEnd, 1.2, 'runwayEnd');
        });
        for (let i = 1; i <= 4; i++) {
          const r = row - dr * sign * (0.5 + i * 0.4); const c = col - dc * sign * (0.5 + i * 0.4);
          if (isPaved(kindAt(Math.round(r), Math.round(c))) && i > 1) break;
          out.push({ row: r, col: c, color: AIRPORT_LIGHTS.strobe, size: 1.5, kind: 'strobe', role: 'strobe', step: 4 - i });
        }
      });
    } else if (kind === 'T') {
      add(row, col, AIRPORT_LIGHTS.taxiCentre, 0.8, 'taxiCentre');
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([sr, sc]) => {
        if (isPaved(kindAt(row + sr, col + sc))) return;
        [-0.25, 0.25].forEach((t) => add(row + sr * 0.46 + sc * t, col + sc * 0.46 + sr * t, AIRPORT_LIGHTS.taxiEdge, 1.1, 'taxiEdge'));
      });
    }
  });
  return out;
}

// ── the buildings' own art: glass and top (from the loaded texture's pixels) ─────────────────────────
const airportLightTextureInfo = new Map();

function isAirportGlassPixel(r, g, b) {
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b);
  return b > r + 12 && g >= r && mx > 55 && mx < 175 && mx - mn > 18 && mx - mn < 120;
}

// { width, height, top: {x, y}, glowKey } for a building texture, in its frame's pixels; null until loaded.
function getAirportLightTextureInfo(scene, textureKey, type) {
  const cacheKey = `${textureKey}|${type}`;
  if (airportLightTextureInfo.has(cacheKey)) return airportLightTextureInfo.get(cacheKey);
  const texture = scene?.textures?.exists?.(textureKey) ? scene.textures.get(textureKey) : null;
  const source = texture?.getSourceImage?.();
  const frame = texture?.get?.();
  if (!source || !frame || typeof document === 'undefined') return null;
  const width = Math.max(1, Math.round(frame.width)); const height = Math.max(1, Math.round(frame.height));
  let info = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    // (a building's picture comes at the size the view needs: asset-lod.js)
    if (typeof drawTexturePicture === 'function') { if (!drawTexturePicture(ctx, texture)) return null; }
    else ctx.drawImage(source, frame.cutX || 0, frame.cutY || 0, frame.cutWidth || width, frame.cutHeight || height, 0, 0, width, height);
    const image = ctx.getImageData(0, 0, width, height);
    const px = image.data;
    // the content's box, and its top near the middle (the mast, the tower's antenna, not a radar arm's end)
    let minY = height; let maxY = -1; let minX = width; let maxX = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (px[(y * width + x) * 4 + 3] < 40) continue;
      if (y < minY) minY = y; if (y > maxY) maxY = y; if (x < minX) minX = x; if (x > maxX) maxX = x;
    }
    if (maxY < 0) return null;
    const midX = (minX + maxX) / 2; const band = (maxX - minX) * 0.12;
    let top = null;
    for (let y = minY; y <= maxY && !top; y++) for (let x = Math.floor(midX - band); x <= Math.ceil(midX + band); x++) {
      if (px[(y * width + x) * 4 + 3] >= 120) { top = { x, y }; break; }
    }
    const part = AIRPORT_LIGHT_PARTS[type] || {};
    let glowKey = null;
    if (part.glass) {
      const y0 = minY + (maxY - minY) * part.glass[0]; const y1 = minY + (maxY - minY) * part.glass[1];
      const out = ctx.createImageData(width, height);
      const o = out.data; let lit = 0;
      const [gr, gg, gb] = AIRPORT_LIGHTS.glass;
      // the glass, smoothed: a pane counts when most of its neighbourhood is glass, so the facade glows as
      // one sheet (as 赤鱲角's does at night) instead of the speckle the colour key alone leaves
      const ya = Math.max(1, Math.floor(y0)); const yb = Math.min(height - 2, Math.ceil(y1));
      const glass = new Uint8Array(width * height);
      for (let y = ya - 1; y <= yb + 1; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (px[i + 3] >= 200 && isAirportGlassPixel(px[i], px[i + 1], px[i + 2])) glass[y * width + x] = 1;
      }
      for (let y = ya; y <= yb; y++) {
        for (let x = 1; x < width - 1; x++) {
          const i = (y * width + x) * 4;
          if (px[i + 3] < 200) continue;
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += glass[(y + dy) * width + x + dx];
          if (n < 5) continue;
          // cool white light from inside, the pane's day shading kept faintly so the mullions still read
          const lum = (px[i] * 0.3 + px[i + 1] * 0.55 + px[i + 2] * 0.15) / 255;
          const k = 0.62 + lum * 0.5;
          o[i] = Math.min(255, gr * k); o[i + 1] = Math.min(255, gg * k); o[i + 2] = Math.min(255, gb * k);
          o[i + 3] = Math.round(120 + 70 * (n / 9));
          lit += 1;
        }
      }
      if (lit) {
        glowKey = `fx_airport_glow_${textureKey}`;
        if (!scene.textures.exists(glowKey)) {
          const glow = scene.textures.createCanvas(glowKey, width, height);
          glow.getContext().putImageData(out, 0, 0);
          glow.refresh();
        }
      }
    }
    info = { width, height, top, glowKey };
  } catch (error) {
    info = { width, height, top: null, glowKey: null };
  }
  airportLightTextureInfo.set(cacheKey, info);
  return info;
}

// ── the scene ─────────────────────────────────────────────────────────────────────────────────────────
function getAirportLightsState(scene) {
  if (!scene.__airportLights) scene.__airportLights = { signature: '', nextCheckAt: 0, buildings: new Map(), ground: null, strobes: null, strobePoints: [], strobeStep: -1, strength: -1, active: false };
  return scene.__airportLights;
}

function airportLightGroundPoint(scene, row, col) {
  const r0 = Math.round(row); const c0 = Math.round(col);
  const centre = (r, c) => getTileFaceGeometry(r, c, scene.offsetX, scene.offsetY).center;
  const p = centre(r0, c0); const pr = centre(r0 + 1, c0); const pc = centre(r0, c0 + 1);
  const fr = row - r0; const fc = col - c0;
  return { x: p.x + (pr.x - p.x) * fr + (pc.x - p.x) * fc, y: p.y + (pr.y - p.y) * fr + (pc.y - p.y) * fc };
}

function getAirportLightBuildingEntries() {
  if (typeof getBuildingFacilityEntries !== 'function') return [];
  return Object.keys(AIRPORT_LIGHT_PARTS).flatMap((type) => getBuildingFacilityEntries(type));
}

function airportLightsSignature(scene, entries) {
  const keys = typeof getAirfieldTileKeys === 'function' ? getAirfieldTileKeys() : [];
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  const parts = entries.map((e) => `${e.id}=${scene.buildingSprites?.get?.(e.id)?.texture?.key || ''}`).join(',');
  return `${rotation}|${scene.offsetX}|${scene.offsetY}|${keys.length}|${keys.length < 4000 ? keys.join(',').length : 0}|${parts}`;
}

function destroyAirportLightBuilding(item) {
  item?.glow?.destroy?.();
  item?.beacon?.destroy?.();
}

function rebuildAirportLights(scene, entries) {
  const state = getAirportLightsState(scene);
  const additive = typeof Phaser !== 'undefined' ? Phaser.BlendModes.ADD : 'ADD';
  // the ground: drawn once into a half-size texture (a Graphics of a thousand lights would be rebuilt
  // every frame), redrawn only when the airfield or the view changes
  const depth = (typeof getWorldDepth === 'function' ? getWorldDepth('object') : 200000);
  if (!state.strobes) {
    state.strobes = scene.add.graphics();
    state.strobes.setBlendMode?.(additive);
    state.strobes.setDepth(depth - 0.4);
  }
  state.ground?.destroy?.(); state.ground = null;
  const keys = typeof getAirfieldTileKeys === 'function' ? getAirfieldTileKeys() : [];
  const kindAt = typeof getAirfieldKind === 'function' ? getAirfieldKind : () => null;
  const points = getAirfieldLightPoints(kindAt, keys);
  state.strobePoints = [];
  state.strobeStep = -1;
  const marks = [];   // [x, y, w, h, color, alpha]
  points.forEach((p) => {
    const at = airportLightGroundPoint(scene, p.row, p.col);
    if (p.kind === 'strobe') { state.strobePoints.push({ ...p, x: at.x, y: at.y }); return; }
    marks.push([at.x, at.y, 11 * p.size, 5.5 * p.size, p.color, 0.25], [at.x, at.y, 3.4 * p.size, 2 * p.size, p.color, 1]);
  });
  // the pools the parts cast on the ground
  entries.forEach((entry) => {
    (AIRPORT_LIGHT_PARTS[entry.type]?.pools || []).forEach(([dr, dc, reach]) => {
      const at = airportLightGroundPoint(scene, entry.row + dr - 0.5, entry.col + dc - 0.5);
      const w = (typeof TILE_WIDTH === 'number' ? TILE_WIDTH : 100) * reach;
      [[1, 0.06], [0.66, 0.08], [0.36, 0.1]].forEach(([k, a]) => marks.push([at.x, at.y, w * k, w * k * 0.5, AIRPORT_LIGHTS.pool, a]));
    });
  });
  if (marks.length && scene.make?.graphics && scene.add?.renderTexture) {
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
    marks.forEach(([x, y, w, h]) => {
      minX = Math.min(minX, x - w / 2); maxX = Math.max(maxX, x + w / 2);
      minY = Math.min(minY, y - h / 2); maxY = Math.max(maxY, y + h / 2);
    });
    minX = Math.floor(minX) - 2; minY = Math.floor(minY) - 2;
    // half size; a third past 4096 px of world (the lights are soft, the texture stays under 2048)
    const k = Math.min(0.5, 2048 / Math.max(1, maxX - minX + 4, maxY - minY + 4));
    const w = Math.max(2, Math.ceil((maxX - minX + 4) * k)); const h = Math.max(2, Math.ceil((maxY - minY + 4) * k));
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    marks.forEach(([x, y, mw, mh, color, alpha]) => {
      g.fillStyle(color, alpha);
      g.fillEllipse((x - minX) * k, (y - minY) * k, Math.max(1.2, mw * k), Math.max(0.8, mh * k));
    });
    const rt = scene.add.renderTexture(minX, minY, w, h);
    rt.setOrigin(0, 0);
    rt.draw(g, 0, 0);
    g.destroy();
    rt.setScale(1 / k);
    rt.setBlendMode?.(additive);
    rt.setDepth(depth - 0.5);
    state.ground = rt;
  }
  // the buildings
  const seen = new Set();
  entries.forEach((entry) => {
    const sprite = scene.buildingSprites?.get?.(entry.id);
    if (!sprite?.texture?.key) return;
    const part = AIRPORT_LIGHT_PARTS[entry.type];
    const textureKey = sprite.__dayTextureKey || sprite.texture.key;
    const info = getAirportLightTextureInfo(scene, textureKey, entry.type);
    if (!info) return;
    seen.add(entry.id);
    let item = state.buildings.get(entry.id);
    if (item && item.textureKey !== textureKey) { destroyAirportLightBuilding(item); item = null; }
    if (!item) {
      item = { textureKey, sprite, glow: null, beacon: null, phase: (entry.row * 7 + entry.col * 13) % 10 / 10, kind: part.beacon ? 'beacon' : 'head' };
      if (info.glowKey) {
        // (drawn over the pane, not added to it: added to the day art the glass went white)
        item.glow = scene.add.image(0, 0, info.glowKey);
      }
      if ((part.beacon || part.head) && info.top && typeof ensureBuildingBeaconTexture === 'function') {
        item.beacon = scene.add.image(0, 0, ensureBuildingBeaconTexture(scene, part.beacon || 'yellow'));
        item.beacon.setBlendMode?.(additive);
        item.beaconAt = info.top;
      }
      state.buildings.set(entry.id, item);
    }
    item.info = info;
    item.sprite = sprite;
  });
  state.buildings.forEach((item, id) => { if (!seen.has(id)) { destroyAirportLightBuilding(item); state.buildings.delete(id); } });
}

// The building's frame pixel (fx, fy) in the world, the way Phaser draws the sprite.
function airportLightSpritePoint(sprite, info, fx, fy) {
  const sx = sprite.scaleX * ((sprite.frame?.width || info.width) / info.width);
  const sy = sprite.scaleY * ((sprite.frame?.height || info.height) / info.height);
  return {
    x: sprite.x - sprite.originX * info.width * sx + fx * sx,
    y: sprite.y - sprite.originY * info.height * sy + fy * sy,
  };
}

function setAirportLightsVisible(state, visible) {
  if (state.ground) state.ground.setVisible(visible);
  if (state.strobes) state.strobes.setVisible(visible);
  state.buildings.forEach((item) => { item.glow?.setVisible(visible); item.beacon?.setVisible(visible); });
}

// A building's lights laid on its sprite: where it stands and how it is drawn (on a rebuild, a change of the
// night's strength and twice a second, not every frame).
function placeAirportLightBuilding(item, strength) {
  const sprite = item.sprite;
  const shown = !!sprite?.visible && (sprite.alpha ?? 1) > 0.05 && sprite.active !== false;
  item.shown = shown;
  item.beaconOn = undefined;
  if (item.glow) {
    item.glow.setVisible(shown);
    if (shown) {
      item.glow.setPosition(sprite.x, sprite.y);
      item.glow.setOrigin(sprite.originX, sprite.originY);
      item.glow.setScale(sprite.scaleX * ((sprite.frame?.width || item.info.width) / item.info.width), sprite.scaleY * ((sprite.frame?.height || item.info.height) / item.info.height));
      item.glow.setDepth((sprite.depth || 0) + 0.05);
      item.glow.setAlpha(0.9 * strength * (sprite.alpha ?? 1));
    }
  }
  if (item.beacon) {
    item.beacon.setVisible(shown);
    if (shown) {
      const at = airportLightSpritePoint(sprite, item.info, item.beaconAt.x, item.beaconAt.y + 1);
      item.beacon.setPosition(at.x, at.y);
      item.beacon.setDepth((sprite.depth || 0) + 0.2);
      if (item.kind !== 'beacon') { item.beacon.setAlpha(strength); item.beacon.setScale(1.3); }
    }
  }
}

function updateAirportLights(scene, time = 0) {
  if (!scene?.add) return;
  const state = getAirportLightsState(scene);
  // (the clock went back - a scene restarted: look again now)
  if (state.nextCheckAt - time > AIRPORT_LIGHTS.refreshMs * 2) state.nextCheckAt = 0;
  // (a city with no airfield: one look every half second, nothing more)
  if (time < state.nextCheckAt && !state.active) return;
  const strength = airportLightStrength(scene);
  let checked = false;
  if (time >= state.nextCheckAt) {
    state.nextCheckAt = time + AIRPORT_LIGHTS.refreshMs;
    checked = true;
    const tiles = typeof getAirfieldTileKeys === 'function' ? getAirfieldTileKeys().length : 0;
    const entries = tiles || state.active ? getAirportLightBuildingEntries() : [];
    state.active = tiles > 0 || entries.length > 0 || state.buildings.size > 0;
    if (!state.active) return;
    if (strength > 0.01) {
      const signature = airportLightsSignature(scene, entries);
      // (a texture still loading leaves a building out, so the next check tries again)
      if (signature !== state.signature || state.buildings.size < entries.length) {
        rebuildAirportLights(scene, entries);
        state.signature = signature;
        state.strength = -1;
      }
    }
  }
  if (strength <= 0.01) {
    if (state.strength !== 0) { setAirportLightsVisible(state, false); state.strength = 0; }
    return;
  }
  const changed = state.strength !== strength;
  if (changed) { state.ground?.setAlpha(strength); state.ground?.setVisible(true); state.strength = strength; }
  if (changed || checked) state.buildings.forEach((item) => placeAirportLightBuilding(item, strength));
  // the approach strobes: a white flash running in toward the runway, then a pause (redrawn on a step)
  const s = state.strobes;
  const step = Math.floor(((time % AIRPORT_LIGHTS.strobePeriod) / AIRPORT_LIGHTS.strobePeriod) * 8);
  if (s && (step !== state.strobeStep || changed)) {
    state.strobeStep = step;
    s.clear(); s.setVisible(true);
    state.strobePoints.forEach((p) => {
      s.fillStyle(p.color, 0.18 * strength); s.fillEllipse(p.x, p.y, 6, 3);
      if (p.step !== step) return;
      s.fillStyle(p.color, 0.35 * strength); s.fillEllipse(p.x, p.y, 26, 13);
      s.fillStyle(p.color, strength); s.fillEllipse(p.x, p.y, 6, 3.5);
    });
  }
  // the beacons blink (a handful: the towers and radars)
  state.buildings.forEach((item) => {
    if (item.kind !== 'beacon' || !item.beacon || !item.shown) return;
    const t = ((time / AIRPORT_LIGHTS.beaconPeriod) + item.phase) % 1;
    const on = t < 0.18;
    if (item.beaconOn === on) return;
    item.beaconOn = on;
    item.beacon.setAlpha(strength * (on ? 1 : 0.12));
    item.beacon.setScale(on ? 1.1 : 0.7);
  });
}

function clearAirportLights(scene) {
  const state = scene?.__airportLights;
  if (!state) return;
  state.ground?.destroy?.(); state.strobes?.destroy?.();
  state.buildings.forEach(destroyAirportLightBuilding);
  scene.__airportLights = null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AIRPORT_LIGHTS, AIRPORT_LIGHT_PARTS, getAirfieldLightPoints, isAirportGlassPixel };
}
