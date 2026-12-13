function isScienceParkIndustrialRecord(record) {
  if (!record || record.type !== 'industrial') return false;
  if (isScienceParkModel(record)) return true;
  const catalogModel = Array.isArray(industrialBuildingModels)
    ? industrialBuildingModels.find((model) => model.key === record.spriteKey)
    : null;
  return isScienceParkModel(catalogModel);
}

function updateScienceParkUnlockState() {
  const higherEdu = clamp(city.educationHigherIndex ?? 0, 0, 1);
  if (!city.scienceParkUnlocked && higherEdu >= SCIENCE_PARK_UNLOCK_HIGHER_EDU) {
    city.scienceParkUnlocked = true;
  }
}

function pickScienceParkIndustrialModel(footprintCols, footprintRows) {
  const all = Array.isArray(industrialBuildingModels) ? industrialBuildingModels : [];
  const scienceModels = all.filter((m) => (
    !m.legacy  // kept only for buildings already standing (model-catalog.js legacyFiles)
    && m.metadata
    && m.metadata.scale > 0.05
    && isScienceParkModel(m)
    && (footprintCols === null || m.footprintCols === footprintCols)
    && (footprintRows === null || m.footprintRows === footprintRows)
  ));

  if (scienceModels.length === 0) return null;
  return pickVariedModel(scienceModels, `industrial:${footprintCols ?? 'any'}x${footprintRows ?? 'any'}:science-convert`);
}

// Convert a single industrial building to a science park in-place.
// Preserves all simulation data (type, level, density, population) —
// only swaps the visual model and updates spriteKey / sourceFileName.
// Returns true if conversion happened.
function tryConvertSingleIndustrialToSciencePark(scene, row, col, record, requestedModel = null) {
  const fp  = record.footprintCols ?? 1;
  const fpr = record.footprintRows ?? 1;
  if (fp < 2) return false; // no 1×1 science-park models exist

  const model = requestedModel ?? pickScienceParkIndustrialModel(fp, fpr);
  if (!model) return false;

  const id = getTileId(row, col);
  if (!scene.textures.exists(model.key)) {
    if (typeof requestZoneModelTexture === 'function') {
      requestZoneModelTexture(scene, model, (loaded) => {
        const current = buildingData[id];
        if (
          loaded
          && current === record
          && current?.type === 'industrial'
          && !isScienceParkIndustrialRecord(current)
        ) {
          tryConvertSingleIndustrialToSciencePark(scene, row, col, current, model);
        }
      });
    }
    return false;
  }

  const oldRecord = { ...record };
  if (!removeBuilding(scene, row, col, { refreshInfrastructure: false })) return false;

  const options = { ...(model.metadata ?? {}) };
  placeSpriteBuilding(scene, row, col, model.key, options);

  buildingData[id] = {
    ...oldRecord,
    spriteKey:    model.key,
    assetId: model.assetId,
    sourceFileName: model.sourceFileName,
    footprintCols: options.footprintCols ?? model.footprintCols ?? fp,
    footprintRows: options.footprintRows ?? model.footprintRows ?? fpr,
    originX:   options.originX,
    originY:   options.originY,
    scale:     options.scale,
    scaleX:    options.scaleX,
    scaleY:    options.scaleY,
    offsetX:   options.offsetX,
    offsetY:   options.offsetY,
    anchorMode: options.anchorMode,
  };
  markPowerGridDirty();
  invalidateBuildingCountCache();
  return true;
}

// Ordinary industry can also form a 5x5 science park (19W) by merging a block it already fills.
// Dedicated science land can grow this art directly. For a merge, every tile is industrial, level, and
// covered by level-3 industrial buildings lying wholly inside it. At most one a month.
const SCIENCE_PARK_LARGE_SIZE = 5;
const SCIENCE_PARK_LARGE_MERGE_FACTOR = 0.5;

function getScienceParkMergeBlockAt(scene, r, c, size = SCIENCE_PARK_LARGE_SIZE) {
  const baseHeight = getTileHeight(r, c);
  const industrialType = typeof getIndustrialZoneType === 'function' ? getIndustrialZoneType(r, c) : null;
  const anchors = new Map();
  for (let dr = 0; dr < size; dr++) {
    for (let dc = 0; dc < size; dc++) {
      const rr = r + dr, cc = c + dc;
      if (!isInsideMap(rr, cc) || zoneMap[rr][cc] !== ZONE_IND) return null;
      if (industrialType !== null && getIndustrialZoneType(rr, cc) !== industrialType) return null;
      if (!canPlaceBuilding(rr, cc) || getTileHeight(rr, cc) !== baseHeight) return null;
      const sprite = scene.buildingSprites.get(getTileId(rr, cc));
      const rec = sprite ? buildingData[getTileId(sprite.mapRow, sprite.mapCol)] : null;
      if (!rec || rec.type !== 'industrial' || (rec.level ?? 1) < 3) return null;
      if (!isBuildingInsideFootprint(sprite.mapRow, sprite.mapCol, rec, r, c, size, size)) return null;
      anchors.set(getTileId(sprite.mapRow, sprite.mapCol), { row: sprite.mapRow, col: sprite.mapCol });
    }
  }
  return anchors.size >= 2 ? [...anchors.values()] : null;
}

function tryMergeLargeSciencePark(scene) {
  const size = SCIENCE_PARK_LARGE_SIZE;
  const model = pickScienceParkIndustrialModel(size, size);
  if (!model) return false;
  if (!scene.textures.exists(model.key)) {
    if (typeof requestZoneModelTexture === 'function') requestZoneModelTexture(scene, model);
    return false;
  }
  const seen = new Set();
  for (const [id, record] of Object.entries(buildingData)) {
    if (!record || record.type !== 'industrial' || (record.level ?? 1) < 3) continue;
    const [row, col] = id.split(':').map(Number);
    for (let ar = row - size + 1; ar <= row; ar++) {
      for (let ac = col - size + 1; ac <= col; ac++) {
        const key = `${ar}:${ac}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const members = getScienceParkMergeBlockAt(scene, ar, ac, size);
        if (!members) continue;
        const density = zoneDensityMap[ar]?.[ac] ?? DENSITY_LOW;
        members.forEach((m) => removeBuilding(scene, m.row, m.col, { refreshInfrastructure: false }));
        spawnZoneBuilding(scene, ar, ac, ZONE_IND, 3, density, { forceFootprint: size, scienceOnly: true });
        return !!buildingData[getTileId(ar, ac)];
      }
    }
  }
  return false;
}

function convertEligibleIndustrialToScienceParks(scene) {
  if (!scene || !city.scienceParkUnlocked) return 0;

  const higherEdu = clamp(city.educationHigherIndex ?? 0, 0, 1);
  const policyBonus = (isPolicyActive('scienceDevelopment') ? 0.10 : 0)
    + (isPolicyActive('strongCountryManufacturing') ? 0.08 : 0);
  const conversionChance = clamp(
    SCIENCE_PARK_CONVERSION_CHANCE_BASE + SCIENCE_PARK_CONVERSION_CHANCE_EDU_BONUS * higherEdu + policyBonus,
    0,
    0.75,
  );

  let converted = 0;
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!record || record.type !== 'industrial') return;
    if (isScienceParkIndustrialRecord(record)) return;
    if (Math.random() >= conversionChance) return;

    const [row, col] = id.split(':').map(Number);
    if (!Number.isFinite(row) || !Number.isFinite(col)) return;

    const footprintCols = record.footprintCols ?? 1;
    const footprintRows = record.footprintRows ?? 1;
    const model = pickScienceParkIndustrialModel(footprintCols, footprintRows);
    if (!model) return;

    if (tryConvertSingleIndustrialToSciencePark(scene, row, col, record, model)) converted++;
  });

  if (Math.random() < conversionChance * SCIENCE_PARK_LARGE_MERGE_FACTOR && tryMergeLargeSciencePark(scene)) converted++;
  return converted;
}

// ── Power grid (BFS from plants through conductors) ───────────────────────────

function updatePowerGrid(scene) {
  if (!_powerGridDirty) return;
  _powerGridDirty = false;
  if (typeof invalidatePublicMarketState === 'function') invalidatePublicMarketState();
  // 起左樓就唔要電線: line tiles beside new buildings that carry nothing more come down first (power-lines.js)
  if (typeof tidyPowerLines === 'function') tidyPowerLines(scene);

  // 香港全境: this fires on nearly every edit (markPowerGridDirty), so a full MAP_WIDTH x
  // MAP_HEIGHT sweep here is the same territory-scale freeze the road-decoration rebuilders had
  // (main.js's getActiveSweepBounds) - bounded to the explored area instead. A zone or building
  // can only exist where the player has actually been (zoning/building requires a tile sprite,
  // which requires its chunk to already be generated), so nothing outside that area is lost.
  const bounds = typeof getActiveSweepBounds === 'function'
    ? getActiveSweepBounds() : { rowStart: 0, colStart: 0, rowCount: MAP_HEIGHT, colCount: MAP_WIDTH };

  if (powerMap.clearSparse) powerMap.clearSparse();
  else for (let r = bounds.rowStart; r < bounds.rowStart + bounds.rowCount; r++)
    for (let c = bounds.colStart; c < bounds.colStart + bounds.colCount; c++) powerMap[r][c] = false;

  let totalSupply = 0;
  let totalDemand = 0;
  const activePlants = [];

  const worldSummary = typeof isWorldGameActive==='function'&&isWorldGameActive() ? globalThis.__worldGameHost : null;
  if(worldSummary){
    worldSummary.refreshChunkSummaryTable();
    for(const row of worldSummary.chunkTable.rows.values()){totalSupply+=row.powerSupply;totalDemand+=row.powerDemand;}
    for(const record of Object.values(buildingData))if(POWER_PLANT_STATS[record.type]&&(record.powerState??'active')!=='abandoned')activePlants.push({record,output:getPowerPlantOutput(record)});
  }
  for (const { row: r, col: c } of worldSummary?[]:iterateGameTiles(bounds)) {
    {
      const id = getTileId(r, c);
      const record = buildingData[id];
      if (record) {
        totalDemand += getBuildingPowerDemand(record);
        if (POWER_PLANT_STATS[record.type] && (record.powerState ?? 'active') !== 'abandoned') {
          const output = getPowerPlantOutput(record);
          totalSupply += output;
          activePlants.push({ record, output });
        }
      }
    }
  }

  // Empty zones need a connection to grow, but draw power only after a building
  // exists. Reserving full-density load here can stall a new city before it grows.
  city.totalPowerSupply = Math.max(0, Math.round(totalSupply));
  city.totalPowerDemand = Math.max(0, Math.round(totalDemand));
  city.powerRatio = city.totalPowerDemand > 0
    ? clamp(city.totalPowerSupply / city.totalPowerDemand, 0, 1)
    : 1;
  city.powerStatus = city.totalPowerDemand === 0
    ? 'surplus'
    : city.totalPowerSupply >= city.totalPowerDemand
      ? (city.totalPowerSupply > city.totalPowerDemand * 1.1 ? 'surplus' : 'ok')
      : (city.totalPowerSupply >= city.totalPowerDemand * 0.75 ? 'strained' : 'overloaded');

  activePlants.forEach(({ record, output }) => {
    if (output <= 0) {
      record.powerLoad = 0;
      record.powerLoadRatio = 0;
      record.powerLoadState = 'off';
      return;
    }

    const share = totalSupply > 0 ? output / totalSupply : 0;
    const served = Math.min(output, Math.round(totalDemand * share));
    record.powerLoad = served;
    record.powerLoadRatio = clamp(served / output, 0, 1);
    record.powerLoadState = city.powerStatus === 'overloaded'
      ? 'overloaded'
      : record.powerLoadRatio >= 0.9
        ? 'busy'
        : record.powerLoadRatio >= 0.5
          ? 'balanced'
          : 'underused';
  });

  Object.entries(buildingData).forEach(([, record]) => {
    if (!POWER_PLANT_STATS[record.type]) return;
    if ((record.powerState ?? 'active') === 'abandoned') {
      record.powerLoad = 0;
      record.powerLoadRatio = 0;
      record.powerLoadState = 'abandoned';
    }
  });

  const queue = [];

  // Seed BFS from every tile occupied by a power plant
  powerSources.forEach((id) => {
    const record=buildingData[id], [row,col]=id.split(':').map(Number);
    if(!record)return;
    getFootprintTiles(
      row,
      col,
      record.footprintCols ?? 1,
      record.footprintRows ?? 1,
    ).forEach(([r, c]) => {
      if (isInsideMap(r, c) && !powerMap[r][c]) {
        powerMap[r][c] = true;
        queue.push([r, c]);
      }
    });
  });

  let queueIndex = 0;
  while (queueIndex < queue.length) {
    const [r, c] = queue[queueIndex++];
    for (const [nr, nc] of getCardinalNeighbors(r, c)) {
      if (!isInsideMap(nr, nc) || powerMap[nr][nc]) continue;
      const nid = getTileId(nr, nc);
      const conducts = powerLineSet.has(nid)
        || mapData[nr][nc] === ROAD
        || scene.buildingSprites.has(nid);
      if (conducts) {
        powerMap[nr][nc] = true;
        queue.push([nr, nc]);
      }
    }
  }

  // Second pass: empty zoned tiles are powered if adjacent to a powered tile.
  for (const { row: r, col: c } of iterateGameTiles()) {
    {
      if (zoneMap[r][c] === ZONE_NONE || powerMap[r][c]) continue;
      if (scene.buildingSprites.has(getTileId(r, c))) continue;
      if (getCardinalNeighbors(r, c).some(([nr, nc]) => isInsideMap(nr, nc) && powerMap[nr][nc])) {
        powerMap[r][c] = true;
      }
    }
  }
}

// ── Service coverage (BFS with radius cap) ────────────────────────────────────

function updateServiceCoverage() {
  if (!_serviceCoverageDirty) return;
  _serviceCoverageDirty = false;

  serviceMap = new Map();

  Object.entries(buildingData).forEach(([id, record]) => {
    const anchorId = getServiceCoverageAnchorId(id, record);
    if (record.type === 'fire_station')   bfsService(anchorId, 'fire',   FIRE_STATION_RADIUS);
    if (record.type === 'police_station') bfsService(anchorId, 'police', POLICE_STATION_RADIUS);
    if (record.type === 'primary_school') bfsService(anchorId, 'eduBasic', PRIMARY_SCHOOL_RADIUS, 0.45);
    if (record.type === 'secondary_school') bfsService(anchorId, 'eduBasic', SECONDARY_SCHOOL_RADIUS, 0.55);
    if (record.type === 'library') bfsService(anchorId, 'eduBasic', LIBRARY_RADIUS, 0.35);
    if (record.type === 'community_college') bfsService(anchorId, 'eduHigher', COMMUNITY_COLLEGE_RADIUS, 0.45);
    if (record.type === 'university') bfsService(anchorId, 'eduHigher', UNIVERSITY_RADIUS, 0.75);
    if (record.type === 'hospital') bfsService(anchorId, 'health', HOSPITAL_RADIUS, 1);
    if (record.type === 'park_small')           bfsService(anchorId, 'park',         SMALL_PARK_RADIUS,   1);
    if (record.type === 'park_large')           bfsService(anchorId, 'park',         LARGE_PARK_RADIUS,   2);
    if (record.type === 'park_flagship')        bfsService(anchorId, 'park',         FLAGSHIP_PARK_RADIUS, 3);
    if (record.type === 'sports_ground_small')  bfsService(anchorId, 'sportsGround', SPORTS_GROUND_RADIUS, 1);
    if (record.type === 'sports_ground_large')  bfsService(anchorId, 'sportsGround', SPORTS_GROUND_RADIUS, 2);
  });
  // 海濱步道 (promenade.js): each tile as a small park
  if (typeof getPromenadeServiceTiles === 'function') {
    getPromenadeServiceTiles().forEach((id) => bfsService(id, 'park', PROMENADE.parkRadius, 1));
  }
}

function getServiceCoverageAnchorId(id, record) {
  const [row, col] = id.split(':').map(Number);
  const footprintRows = Math.max(1, Number(record.footprintRows ?? 1) || 1);
  const footprintCols = Math.max(1, Number(record.footprintCols ?? 1) || 1);
  const centerRow = Math.min(MAP_HEIGHT - 1, Math.max(0, row + Math.floor(footprintRows / 2)));
  const centerCol = Math.min(MAP_WIDTH - 1, Math.max(0, col + Math.floor(footprintCols / 2)));
  return getTileId(centerRow, centerCol);
}

function ensureServiceCell(r, c) {
  const id = getTileId(r, c);
  let cell = serviceMap.get(id);
  if (!cell) {
    cell = {
      fire: false,
      police: false,
      park: 0,
      health: 0,
      eduBasic: 0,
      eduHigher: 0,
    };
    serviceMap.set(id, cell);
  }
  return cell;
}

function bfsService(anchorId, key, radius, value = true) {
  const [startR, startC] = anchorId.split(':').map(Number);
  const visited = new Set([anchorId]);
  const queue = [[startR, startC, 0]];

  let queueIndex = 0;
  while (queueIndex < queue.length) {
    const [r, c, dist] = queue[queueIndex++];
    const cell = ensureServiceCell(r, c);
    if (key === 'park') {
      cell.park = Math.max(cell.park ?? 0, value);
    } else if (key === 'health') {
      const falloff = radius > 0 ? Math.max(0, 1 - dist / radius) : 1;
      cell.health = Math.max(cell.health ?? 0, clamp(Number(value || 0) * falloff, 0, 1));
    } else if (key === 'eduBasic' || key === 'eduHigher') {
      cell[key] = clamp((cell[key] ?? 0) + Number(value || 0), 0, 1);
    } else {
      cell[key] = value;
    }
    if (dist >= radius) continue;
    for (const [nr, nc] of getCardinalNeighbors(r, c)) {
      if (!isInsideMap(nr, nc)) continue;
      const nid = getTileId(nr, nc);
      if (visited.has(nid)) continue;
      visited.add(nid);
      queue.push([nr, nc, dist + 1]);
    }
  }
}

// ── Traffic map ───────────────────────────────────────────────────────────────
// Each zone building generates traffic demand proportional to zone type and
// density.  That demand radiates outward along the road network and decays
// with distance.  The accumulated per-tile values are normalised to 0–1 and
// stored in trafficMap as time-neutral demand. traffic-demand.js applies the
// live game-clock multiplier to city.trafficIndex and the rendered vehicles.
//
// Demand weights (arbitrary units):
//   Residential  low=1  med=3  high=7
//   Commercial   low=4  med=8  high=14   (attracts visitors + deliveries)
//   Industrial   low=5  med=10 high=17   (goods vehicles + shift workers)

const TRAFFIC_DEMAND_WEIGHTS = {
  residential: { 1: 1,  2: 3,  3: 7  },
  commercial:  { 1: 4,  2: 8,  3: 14 },
  industrial:  { 1: 5,  2: 10, 3: 17 },
};
const TRAFFIC_DIFFUSE_RADIUS  = 7;   // max tiles from building that demand spreads
// Every zone building's traffic counts since 2026-11-28 (getTrafficRoadRoutes): about a fifth of a
// city's people had been left out, so the buildings' demand is scaled to keep a city's overall
// traffic where the campaign's traffic goals were set (太子 showcase: 0.262 before and after).
// Region commuters, container trucks and cruise coaches were counted right and keep their load.
const TRAFFIC_ZONE_DEMAND_SCALE = 80 / 105;
const TRAFFIC_ROAD_CAP        = 80;  // raw units above which a tile is "saturated"
const TRAFFIC_ROUTE_CACHE_LIMIT = 8192;
const trafficRouteCache = new Map();
let trafficRoadTilesCache = null;
let trafficThroughChainsCache = null;

// A 海底隧道's portals and the sea it runs under carry traffic like a road (undersea-tunnel.js).
function isRoadTile(r, c) {
  if (mapData[r]?.[c] === ROAD) return true;
  const id = getTileId(r, c);
  return roadUnderlayMap.get(id) != null || bridgeMap.get(id) != null
    || (typeof getUnderseaTunnelTile === 'function' && getUnderseaTunnelTile(r, c) != null);
}

function clearTrafficLoadForRoadTiles(roadTiles) {
  if (!Array.isArray(roadTiles) || !Array.isArray(trafficMap)) return;
  roadTiles.forEach((tileIndex) => {
    const row = Math.floor(tileIndex / MAP_WIDTH);
    const col = tileIndex % MAP_WIDTH;
    if (trafficMap[row]) trafficMap[row][col] = 0;
  });
}

function getTrafficRoadTiles() {
  if (trafficRoadTilesCache) return trafficRoadTilesCache;
  const roadTiles = [];
  for (const { row: row, col: col } of iterateGameTiles()) {
    {
      if (isRoadTile(row, col)) roadTiles.push(row * MAP_WIDTH + col);
    }
  }
  trafficRoadTilesCache = roadTiles;
  return trafficRoadTilesCache;
}

function markTrafficNetworkDirty(changedTiles = null) {
  clearTrafficLoadForRoadTiles(trafficRoadTilesCache);
  trafficRoadTilesCache = null;
  trafficThroughChainsCache = null;
  trafficRouteCache.clear();
  if (typeof invalidateTrafficVisualNetwork === 'function') {
    invalidateTrafficVisualNetwork(typeof activeScene === 'undefined' ? null : activeScene);
  }
  if (typeof invalidateOverlayCache === 'function') invalidateOverlayCache();
  if (typeof markTransportNetworkDirty === 'function') markTransportNetworkDirty(changedTiles);
}

// The roads a lot's traffic comes out by: the nearest roads to any of its tiles, as far as a lot
// develops from a road (ZONE_ROAD_ACCESS_TILES, Chebyshev, as hasRoadNearFootprint) - only the
// nearest ring, so a lot on one road does not also send its traffic to one behind it. Roads along a
// side come before those touching only at a corner. A lot that is a road itself starts there.
function getTrafficEntryRoads(row, col, rows = 1, cols = 1) {
  const reach = typeof ZONE_ROAD_ACCESS_TILES === 'number' ? ZONE_ROAD_ACCESS_TILES : 1;
  const bottom = row + rows - 1;
  const right = col + cols - 1;
  for (let d = 0; d <= reach; d++) {
    const sides = [];
    const corners = [];
    for (let r = row - d; r <= bottom + d; r++) {
      for (let c = col - d; c <= right + d; c++) {
        if (d > 0 && r > row - d && r < bottom + d && c > col - d && c < right + d) continue; // the ring only
        if (!isInsideMap(r, c) || !isRoadTile(r, c)) continue;
        const corner = d > 0 && (r < row || r > bottom) && (c < col || c > right);
        (corner ? corners : sides).push([r, c]);
      }
    }
    if (sides.length) return { dist: d, roads: sides };
    if (corners.length) return { dist: d, roads: corners };
  }
  return null;
}

// Every road tile a lot's traffic reaches, with its distance: in from the lot's nearest roads, then
// along the roads to TRAFFIC_DIFFUSE_RADIUS. Until 2026-11-28 only roads touching the lot's first tile
// counted: a lot whose road ran along another side, or a tile or more away - every 公屋 block, set
// in its estate's gardens - gave no traffic at all.
function getTrafficRoadRoutes(startR, startC, rows = 1, cols = 1) {
  const cacheKey = `${startR}:${startC}:${rows}x${cols}`;
  const cached = trafficRouteCache.get(cacheKey);
  if (cached) return cached;

  const routes = [];
  const entry = getTrafficEntryRoads(startR, startC, rows, cols);
  if (entry) {
    const visited = new Set();
    const queue = [];
    entry.roads.forEach(([r, c]) => {
      visited.add(getTileId(r, c));
      queue.push([r, c, entry.dist]);
    });
    let queueIndex = 0;
    while (queueIndex < queue.length) {
      const [r, c, dist] = queue[queueIndex++];
      routes.push([r, c, dist]);
      if (dist >= TRAFFIC_DIFFUSE_RADIUS) continue;
      for (const [nr, nc] of getCardinalNeighbors(r, c)) {
        if (!isInsideMap(nr, nc) || !isRoadTile(nr, nc)) continue;
        const nid = getTileId(nr, nc);
        if (visited.has(nid)) continue;
        visited.add(nid);
        queue.push([nr, nc, dist + 1]);
      }
    }
  }

  // A very large city can have more anchors than are worth retaining. Keep the
  // first stable working set cached and compute uncommon overflow anchors on demand.
  if (trafficRouteCache.size < TRAFFIC_ROUTE_CACHE_LIMIT) {
    trafficRouteCache.set(cacheKey, routes);
  }
  return routes;
}

// A bridge or a 海底隧道 carries the traffic between the places at its two ends (Norton,
// 2026-11-28: 橋因為係跨海，而海中間沒有樓宇，所以條橋通常冇車). A building's traffic spreads only
// TRAFFIC_DIFFUSE_RADIUS along the roads, and a 懸索橋 spans ten tiles of sea or more, so its middle
// carried nothing. Each run of road with no junction that crosses one - from the junction (or dead
// end) at one end to the one at the other - carries at least the lesser of the two ends' traffic:
// busy on both sides, a busy bridge; to empty land, an empty one. Cached with the road network.
function getTrafficThroughChains(roadTiles) {
  if (trafficThroughChainsCache) return trafficThroughChainsCache;
  const isRoad = (r, c) => isInsideMap(r, c) && isRoadTile(r, c);
  const roadNeighbours = (r, c) => getCardinalNeighbors(r, c).filter(([nr, nc]) => isRoad(nr, nc));
  const crosses = (r, c) => bridgeMap.get(getTileId(r, c)) != null
    || (typeof getUnderseaTunnelTile === 'function' && getUnderseaTunnelTile(r, c) != null);
  const done = new Set();
  const chains = [];
  for (const tileIndex of roadTiles) {
    const row = Math.floor(tileIndex / MAP_WIDTH);
    const col = tileIndex % MAP_WIDTH;
    if (done.has(tileIndex) || !crosses(row, col) || roadNeighbours(row, col).length !== 2) continue;
    const tiles = [tileIndex];
    const ends = [];
    done.add(tileIndex);
    roadNeighbours(row, col).forEach(([nr, nc]) => {
      let previous = tileIndex;
      let current = [nr, nc];
      for (let guard = 0; guard < MAP_WIDTH * MAP_HEIGHT; guard++) {
        const index = current[0] * MAP_WIDTH + current[1];
        const neighbours = roadNeighbours(current[0], current[1]);
        if (neighbours.length !== 2 || done.has(index)) {
          ends.push(index);
          return;
        }
        done.add(index);
        tiles.push(index);
        const onward = neighbours.find(([r, c]) => r * MAP_WIDTH + c !== previous);
        previous = index;
        current = onward;
      }
    });
    if (ends.length === 2 && ends[0] !== ends[1]) chains.push({ tiles, ends });
  }
  trafficThroughChainsCache = chains;
  return chains;
}

function applyTrafficThroughChains(roadTiles) {
  const load = (index) => trafficMap[Math.floor(index / MAP_WIDTH)]?.[index % MAP_WIDTH] ?? 0;
  getTrafficThroughChains(roadTiles).forEach(({ tiles, ends }) => {
    const through = Math.min(load(ends[0]), load(ends[1]));
    if (!(through > 0)) return;
    tiles.forEach((index) => {
      const r = Math.floor(index / MAP_WIDTH);
      const c = index % MAP_WIDTH;
      if (trafficMap[r][c] < through) trafficMap[r][c] = through;
    });
  });
}

// The land a zone building's traffic leaves from: its own lot, or for a block of a 公屋／居屋
// estate the estate's land - its paths carry the residents out to the roads around it.
function getTrafficSourceLot(row, col, record) {
  const hit = typeof getHousingEstateAt === 'function' ? getHousingEstateAt(row, col) : null;
  if (hit && hit.slot?.row === row && hit.slot?.col === col && typeof getHousingEstateLand === 'function') {
    const land = getHousingEstateLand(hit.estate);
    if (land) return land;
  }
  return {
    row,
    col,
    rows: Math.max(1, Number(record?.footprintRows ?? 1) || 1),
    cols: Math.max(1, Number(record?.footprintCols ?? 1) || 1),
  };
}

function updateTrafficMap() {
  // Road geometry changes only after an infrastructure edit. Reuse the sparse
  // road list between ticks and clear only cells that can carry traffic instead
  // of scanning and resetting all 65,536 map cells every five seconds.
  const roadTiles = getTrafficRoadTiles();
  clearTrafficLoadForRoadTiles(roadTiles);
  let zonedCount = 0;
  let coveredZoned = 0;
  const zonedTiles = typeof getZoneGrowthTiles === 'function'
    ? getZoneGrowthTiles()
    : null;
  const countCoverage = (r, c) => {
    if (zoneMap[r]?.[c] === ZONE_NONE) return;
    zonedCount++;
    if (
      isRoadTile(r, c)
      || (r > 0 && isRoadTile(r - 1, c))
      || (c + 1 < MAP_WIDTH && isRoadTile(r, c + 1))
      || (r + 1 < MAP_HEIGHT && isRoadTile(r + 1, c))
      || (c > 0 && isRoadTile(r, c - 1))
    ) {
      coveredZoned++;
    }
  };
  if (Array.isArray(zonedTiles)) {
    zonedTiles.forEach(({ row, col }) => countCoverage(row, col));
  } else {
    for (const { row: r, col: c } of iterateGameTiles()) {
    {
        countCoverage(r, c);
      }
    }
  }

  // Accumulate demand from every developed zone building
  Object.entries(buildingData).forEach(([id, record]) => {
    const zoneType = record.type;
    if (zoneType !== 'residential' && zoneType !== 'commercial' && zoneType !== 'industrial') return;

    const separator = id.indexOf(':');
    const startR = Number(id.slice(0, separator));
    const startC = Number(id.slice(separator + 1));
    const density = record.density ?? zoneDensityMap[startR]?.[startC] ?? DENSITY_LOW;
    const level   = Math.max(1, Math.min(3, density));
    const industrialRevitalizationMultiplier = (
      zoneType === 'industrial' && isPolicyActive('industrialBuildingRevitalization')
    ) ? 1.65 : 1;
    const transportModeShare = typeof getBuildingTransportModeShare === 'function'
      ? getBuildingTransportModeShare(id)
      : 0;
    const demand = (TRAFFIC_DEMAND_WEIGHTS[zoneType]?.[level] ?? 1)
      * TRAFFIC_ZONE_DEMAND_SCALE
      * industrialRevitalizationMultiplier
      * (1 - clamp(transportModeShare, 0, 0.25));

    // The route geometry changes only when the road/bridge network changes.
    // Reuse it across ticks while applying the current building demand each time.
    const lot = getTrafficSourceLot(startR, startC, record);
    for (const [r, c, dist] of getTrafficRoadRoutes(lot.row, lot.col, lot.rows, lot.cols)) {
      const decay = 1 - dist / TRAFFIC_DIFFUSE_RADIUS;
      trafficMap[r][c] += demand * decay;
    }
  });

  // 區外連線: cross-district commuters load the edge roads they come and go by
  if (typeof addRegionTrafficLoad === 'function') {
    addRegionTrafficLoad((row, col, load) => {
      for (const [r, c, dist] of getTrafficRoadRoutes(row, col)) {
        trafficMap[r][c] += load * (1 - dist / TRAFFIC_DIFFUSE_RADIUS);
      }
    });
  }

  // 貨櫃車 (port-freight.js): the trucks load each road they take, no spreading
  if (typeof addPortFreightTrafficLoad === 'function') {
    addPortFreightTrafficLoad((row, col, load) => {
      if (trafficMap[row]) trafficMap[row][col] += load;
    });
  }

  // 郵輪碼頭 (cruise-terminal.js): with a ship alongside the roads near the terminal carry twice their
  // traffic and its coaches and taxis; the call-day peak is worked out either way
  if (typeof applyCruiseTerminalTrafficPeak === 'function') applyCruiseTerminalTrafficPeak(trafficMap, roadTiles, TRAFFIC_ROAD_CAP);

  // Normalise only the cells known to be roads and compute the city-wide index.
  let totalLoad = 0;
  const weatherMultiplier = typeof getWeatherTrafficMultiplier === 'function'
    ? getWeatherTrafficMultiplier()
    : 1;

  for (const tileIndex of roadTiles) {
    const r = Math.floor(tileIndex / MAP_WIDTH);
    const c = tileIndex % MAP_WIDTH;
    trafficMap[r][c] = clamp((trafficMap[r][c] / TRAFFIC_ROAD_CAP) * weatherMultiplier, 0, 1);
  }
  // bridges and tunnels carry the traffic between their two ends
  applyTrafficThroughChains(roadTiles);
  for (const tileIndex of roadTiles) totalLoad += trafficMap[Math.floor(tileIndex / MAP_WIDTH)][tileIndex % MAP_WIDTH];

  const roadCount = roadTiles.length;
  city.trafficBaseIndex = roadCount > 0 ? clamp(totalLoad / roadCount, 0, 1) : 0;
  if (typeof updateTrafficIndexForTimeOfDay === 'function') {
    updateTrafficIndexForTimeOfDay();
  } else {
    city.trafficIndex = city.trafficBaseIndex;
  }
  city.trafficCoverage = zonedCount > 0 ? clamp(coveredZoned / zonedCount, 0, 1) : 0;
}
