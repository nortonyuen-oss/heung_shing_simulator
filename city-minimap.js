// City minimap (bottom right): the whole map drawn the way the camera sees it - the isometric
// diamond, turned with the view - with the camera's view outlined. Press or drag on it to move
// the camera there. The map-editor mode keeps its own top-down terrain map (overlay-controls.js).

const CITY_MINIMAP_REDRAW_MS = 2000;
const CITY_MINIMAP_COLLAPSED_KEY = 'cityMinimapCollapsed';
const CITY_MINIMAP_POSITION_KEY = 'cityMinimapPosition';

let cityMinimapLastDrawAt = 0;
let cityMinimapLastRotation = null;
let cityMinimapLastView = '';
let cityMinimapDragging = false;

function worldCityMinimap() { return isWorldGameActive() ? globalThis.__worldGameHost.minimap : null; }

function updateWorldCityMinimapControls() {
  const map = worldCityMinimap(), modes = document.getElementById('city-minimap-modes'), location = document.getElementById('city-minimap-location');
  if (modes) modes.hidden = !map;
  if (location) location.hidden = !map;
  if (!map) return;
  document.querySelectorAll('[data-city-minimap-mode]').forEach(button => {
    const active = button.dataset.cityMinimapMode === map.mode;
    button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active));
  });
  if (location) {
    const host = globalThis.__worldGameHost, focus = host.adapter.cameraFocus(activeScene.cameras.main), geo = host.manifest.geography;
    const e = geo.westE + (focus.col + .5) * geo.tileMetres, n = geo.northN - (focus.row + .5) * geo.tileMetres;
    let nearest, distance = Infinity;
    for (const district of HK_DISTRICT_MAPS) { const d = (district.centre.e - e) ** 2 + (district.centre.n - n) ** 2; if (d < distance) { distance = d; nearest = district; } }
    const names = HK_DISTRICT_INFO[nearest?.id]?.names, name = names ? (typeof pickLocalizedText === 'function' ? pickLocalizedText(names, currentLanguage) : names?.[currentLanguage] ?? names?.en) : undefined;
    location.textContent = distance < 100000000 && name ? t('minimap.near', { name }) : t('landing.territoryName');
  }
}

function setWorldCityMinimapMode(mode) {
  const map = worldCityMinimap(); if (!map) return;
  map.setMode(mode); try { localStorage.setItem('heung-shing.world-minimap-mode', map.mode); } catch {}
  cityMinimapLastView = ''; drawCityMinimap(); updateCityMinimapView();
}

// The canvas is a fixed 512x256 (UI/index.html) - exactly 2x a normal 256x256 map's diamond, one
// pixel per tile. 香港全境's explored area can grow far past that, so every function below works
// against a "grid" - rowStart/colStart (the explored area's own origin, getCityMinimapGrid),
// step (how many real tiles one grid cell covers; 1 for a normal map) and gridWidth/gridHeight
// (the grid's own size, always <=256 on both axes) - instead of the live MAP_WIDTH/MAP_HEIGHT
// directly. A normal map's grid is exactly { rowStart:0, colStart:0, step:1, gridWidth:MAP_WIDTH,
// gridHeight:MAP_HEIGHT }, so every formula below reduces to exactly what it was before.
function getCityMinimapGrid() {
  if (worldCityMinimap()) {
    const map = worldCityMinimap(); map.layout(); const r = map.region, step = Math.max(r.width, r.height) / 256;
    return { rowStart: r.row, colStart: r.col, step, gridWidth: r.width / step, gridHeight: r.height / step };
  }
  if (typeof isLazyWorldMap === 'function' && isLazyWorldMap()) {
    if (typeof getActiveSweepBounds !== 'function') return null;
    const bounds = getActiveSweepBounds();
    if (!bounds.rowCount || !bounds.colCount) return null; // nothing generated yet
    // Downsample so the grid never exceeds a normal map's own 256-tile budget on either axis -
    // the minimap's per-redraw cost stays the same regardless of how much territory is explored,
    // instead of growing without bound as the player wanders further (Norton: "唔好load全圖").
    const step = Math.max(1, Math.ceil(Math.max(bounds.rowCount, bounds.colCount) / 256));
    return {
      rowStart: bounds.rowStart,
      colStart: bounds.colStart,
      step,
      gridWidth: Math.ceil(bounds.colCount / step),
      gridHeight: Math.ceil(bounds.rowCount / step),
    };
  }
  return { rowStart: 0, colStart: 0, step: 1, gridWidth: MAP_WIDTH, gridHeight: MAP_HEIGHT };
}

// One canvas pixel per grid cell: a tile at grid column c and grid row r lands on
// x = c - r + gridWidth, y = floor((c + r) / 2). Tiles whose c + r is even fill the even x
// of a canvas row and the odd ones the odd x, so the diamond has no gaps.
function getCityMinimapViewCoords(gridRow, gridCol, grid) {
  if (mapRotation === 1) return { c: grid.gridHeight - 1 - gridRow, r: gridCol };
  if (mapRotation === 2) return { c: grid.gridWidth - 1 - gridCol, r: grid.gridHeight - 1 - gridRow };
  if (mapRotation === 3) return { c: gridRow, r: grid.gridWidth - 1 - gridCol };
  return { c: gridCol, r: gridRow };
}

// Inverts getCityMinimapViewCoords: a diamond (c, r) back to the grid (row, col) that painted it.
function invertCityMinimapViewCoords(c, r, grid) {
  if (mapRotation === 1) return { gridRow: grid.gridHeight - 1 - c, gridCol: r };
  if (mapRotation === 2) return { gridRow: grid.gridHeight - 1 - r, gridCol: grid.gridWidth - 1 - c };
  if (mapRotation === 3) return { gridRow: c, gridCol: grid.gridWidth - 1 - r };
  return { gridRow: r, gridCol: c };
}

// The colours are fixed arrays, the hillside's one array written again for each tile: the minimap is
// drawn again every two seconds, 65,536 tiles, and a fresh array a tile (and a view point a tile)
// was some 3 MB of garbage a second on a phone (2026-11-29). A caller uses the colour at once.
const CITY_MINIMAP_TILE_COLORS = Object.freeze({
  water: [74, 112, 140], road: [70, 72, 76], residential: [104, 170, 96], commercial: [92, 136, 196],
  industrial: [204, 168, 72], beach: [214, 201, 160], dirt: [150, 128, 96],
});
const cityMinimapHillColor = [0, 0, 0];
function cityMinimapTileColor(row, col) {
  const tile = mapData[row]?.[col];
  if (tile === WATER) return CITY_MINIMAP_TILE_COLORS.water;
  if (tile === ROAD) return CITY_MINIMAP_TILE_COLORS.road;
  const zone = zoneMap[row]?.[col];
  if (zone === ZONE_RES) return CITY_MINIMAP_TILE_COLORS.residential;
  if (zone === ZONE_COM) return CITY_MINIMAP_TILE_COLORS.commercial;
  if (zone === ZONE_IND) return CITY_MINIMAP_TILE_COLORS.industrial;
  if (tile === BEACH) return CITY_MINIMAP_TILE_COLORS.beach;
  if (tile === DIRT) return CITY_MINIMAP_TILE_COLORS.dirt;
  const rise = Math.min(1, Math.max(0, heightMap[row]?.[col] ?? 0) / MAX_TERRAIN_HEIGHT);
  cityMinimapHillColor[0] = 118 + 34 * rise;
  cityMinimapHillColor[1] = 148 - 4 * rise;
  cityMinimapHillColor[2] = 98 + 22 * rise;
  return cityMinimapHillColor;
}

let cityMinimapImage = null;
function drawCityMinimap() {
  const canvas = document.getElementById('city-minimap-canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx || !mapData?.length) return;
  updateWorldCityMinimapControls();
  if (worldCityMinimap()) {
    const host = globalThis.__worldGameHost;
    host.paintMinimap(ctx); host.minimap.clip(ctx);
    const metro = typeof getTransportExpansionState === 'function' ? getTransportExpansionState()?.metro : null;
    drawCityMinimapMetroLines(ctx, metro, getCityMinimapGrid()); ctx.restore();
    cityMinimapLastDrawAt = performance.now(); cityMinimapLastRotation = mapRotation; return;
  }
  const grid = getCityMinimapGrid();
  if (!grid) {
    // 香港全境: no chunk generated yet - nothing real to show.
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const width = canvas.width;
  // (one image, cleared, while the canvas keeps its size)
  let image = cityMinimapImage;
  if (!image || image.width !== width || image.height !== canvas.height) image = cityMinimapImage = ctx.createImageData(width, canvas.height);
  else image.data.fill(0);
  const data = image.data;
  // Takes a real (row, col) - converts to the grid cell it falls in (step-scaled, clipped to the
  // grid's own bounds) so every caller below keeps iterating real tile/building positions.
  const paint = (row, col, rgb) => {
    const gridRow = Math.floor((row - grid.rowStart) / grid.step);
    const gridCol = Math.floor((col - grid.colStart) / grid.step);
    if (gridRow < 0 || gridRow >= grid.gridHeight || gridCol < 0 || gridCol >= grid.gridWidth) return;
    // (getCityMinimapViewCoords, without an object a tile)
    let c = gridCol, r = gridRow;
    if (mapRotation === 1) { c = grid.gridHeight - 1 - gridRow; r = gridCol; }
    else if (mapRotation === 2) { c = grid.gridWidth - 1 - gridCol; r = grid.gridHeight - 1 - gridRow; }
    else if (mapRotation === 3) { c = gridRow; r = grid.gridWidth - 1 - gridCol; }
    const idx = (((c + r) >> 1) * width + (c - r + grid.gridWidth)) * 4;
    data[idx] = rgb[0];
    data[idx + 1] = rgb[1];
    data[idx + 2] = rgb[2];
    data[idx + 3] = 255;
  };

  for (let gridRow = 0; !isWorldGameActive() && gridRow < grid.gridHeight; gridRow++) {
    for (let gridCol = 0; gridCol < grid.gridWidth; gridCol++) {
      const row = grid.rowStart + gridRow * grid.step;
      const col = grid.colStart + gridCol * grid.step;
      paint(row, col, cityMinimapTileColor(row, col));
    }
  }
  // Buildings that are not zone growth (civic, landmarks, utilities) stand out in pale stone.
  Object.entries(buildingData).forEach(([id, record]) => {
    if (['residential', 'commercial', 'industrial'].includes(record?.type)) return;
    const [row, col] = id.split(':').map(Number);
    const rows = Math.max(1, Number(record.footprintRows) || 1);
    const cols = Math.max(1, Number(record.footprintCols) || 1);
    for (let dr = 0; dr < rows; dr++) {
      for (let dc = 0; dc < cols; dc++) {
        if (isInsideMap(row + dr, col + dc)) paint(row + dr, col + dc, [214, 208, 194]);
      }
    }
  });

  // 地鐵路軌 laid (metro-surface.js) in a dull rail tone - not the tunnels, under the ground
  const metro = typeof getTransportExpansionState === 'function' ? getTransportExpansionState()?.metro : null;
  if (metro?.tracks) {
    const elev = metro.trackElev || {};
    Object.keys(metro.tracks).forEach((key) => {
      const code = elev[key];
      if (code === 'u' || (code && code[0] === 't')) return;
      const [row, col] = key.split(':').map(Number);
      if (isInsideMap(row, col)) paint(row, col, [132, 118, 110]);
    });
  }

  ctx.putImageData(image, 0, 0);
  drawCityMinimapMetroLines(ctx, metro, grid);
  cityMinimapLastDrawAt = performance.now();
  cityMinimapLastRotation = mapRotation;
}

// The 地鐵 lines over the map, quietly (Norton, 2026-11-07: 簡單就好，不需要強調): each a thin line in
// its colour, part see-through - a surface line along its track, an underground one station to
// station - and its stations a pale dot. A point (col, row) with a tile's middle at +0.5.
function cityMinimapPointAt(col, row, grid) {
  if (worldCityMinimap()) return worldCityMinimap().tileToPoint(col - .5, row - .5);
  const gridRow = (row - 0.5 - grid.rowStart) / grid.step;
  const gridCol = (col - 0.5 - grid.colStart) / grid.step;
  const { c, r } = getCityMinimapViewCoords(gridRow, gridCol, grid);
  return { x: c - r + grid.gridWidth + 0.5, y: (c + r) / 2 + 0.5 };
}

function drawCityMinimapMetroLines(ctx, metro, grid) {
  if (!metro?.lines?.length || typeof getMetroLineStations !== 'function') return;
  ctx.save();
  // (the canvas is shown at about half size: 1.5 px reads as a fine line, not a bold one)
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  metro.lines.forEach((line) => {
    const stations = getMetroLineStations(line);
    if (stations.length < 2) return;
    const geom = line.surface && typeof getSurfaceLineGeometry === 'function' ? getSurfaceLineGeometry(line) : null;
    // (a line off the map: as far as the edge)
    const verts = geom?.verts?.length && line.offMap && typeof clipSurfaceVertsToMap === 'function'
      ? clipSurfaceVertsToMap(geom.verts, MAP_WIDTH, MAP_HEIGHT) : geom?.verts;
    const pts = verts?.length
      ? verts.map((v) => cityMinimapPointAt(v.x, v.y, grid))
      : stations.map((s) => cityMinimapPointAt(s.col + 0.5, s.row + 0.5, grid));
    ctx.globalAlpha = line.status === 'suspended' ? 0.3 : 0.65;
    ctx.strokeStyle = line.color || '#c0392b';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  });
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#f2efe6';
  (metro.stations || []).forEach((s) => {
    const p = cityMinimapPointAt(s.col + 0.5, s.row + 0.5, grid);
    ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
  });
  ctx.restore();
}

// World position <-> minimap fraction, in the same grid the background paint above uses (so the
// camera-position overlay and click-to-navigate line up with whatever's actually drawn - the
// full map for a normal city, just the explored, downsampled area for 香港全境).
// screenToIso (main.js) inverts isoToScreen's rotation and projection back to the plain
// (col, row) a world position corresponds to; getCityMinimapViewCoords re-applies the same
// rotation the paint above uses, pivoted on the grid instead of the live MAP_WIDTH/MAP_HEIGHT.
function cityMinimapWorldToFraction(scene, worldX, worldY) {
  if (worldCityMinimap()) {
    const map = worldCityMinimap(), tile = globalThis.__worldGameHost.adapter.unproject(worldX, worldY), p = map.tileToPoint(tile.col, tile.row);
    return { x: p.x / map.width, y: p.y / map.height };
  }
  const grid = getCityMinimapGrid();
  if (!grid) return { x: 0.5, y: 0.5 }; // nothing generated yet - no frame to place meaningfully
  const iso = screenToIso(worldX - scene.offsetX, worldY - scene.offsetY);
  const gridRow = (iso.y - grid.rowStart) / grid.step;
  const gridCol = (iso.x - grid.colStart) / grid.step;
  const { c, r } = getCityMinimapViewCoords(gridRow, gridCol, grid);
  return {
    x: (c - r + grid.gridWidth) / (grid.gridWidth * 2),
    y: ((c + r) / 2) / grid.gridHeight,
  };
}

function cityMinimapFractionToWorld(scene, fx, fy) {
  if (worldCityMinimap()) {
    const tile = worldCityMinimap().fractionToTile(fx, fy);
    return globalThis.__worldGameHost.adapter.project(tile.col, tile.row);
  }
  const grid = getCityMinimapGrid();
  if (!grid) return { x: scene.offsetX, y: scene.offsetY };
  const cMinusR = fx * grid.gridWidth * 2 - grid.gridWidth;
  const cPlusR = fy * grid.gridHeight * 2;
  const c = (cMinusR + cPlusR) / 2;
  const r = (cPlusR - cMinusR) / 2;
  const { gridRow, gridCol } = invertCityMinimapViewCoords(c, r, grid);
  const row = grid.rowStart + gridRow * grid.step;
  const col = grid.colStart + gridCol * grid.step;
  const pos = isoToScreen(col, row);
  return { x: pos.x + scene.offsetX, y: pos.y + scene.offsetY };
}

function updateCityMinimapView() {
  const frame = document.getElementById('city-minimap-view');
  const camera = activeScene?.cameras?.main;
  if (!frame || !camera) return;
  if (worldCityMinimap()) {
    const map = worldCityMinimap(); map.layout();
    const key = `world:${map.layoutKey}:${camera.scrollX}:${camera.scrollY}:${camera.zoom}:${camera.width}:${camera.height}:${camera.originX}:${camera.originY}`;
    if (key === cityMinimapLastView) return; cityMinimapLastView = key;
    const points = map.viewport(camera);
    const left = Math.min(...points.map(p => p.x)), top = Math.min(...points.map(p => p.y));
    frame.style.left = `${left / map.width * 100}%`; frame.style.top = `${top / map.height * 100}%`;
    frame.style.width = `${Math.max(2, Math.max(...points.map(p => p.x)) - left) / map.width * 100}%`;
    frame.style.height = `${Math.max(2, Math.max(...points.map(p => p.y)) - top) / map.height * 100}%`;
    return;
  }
  const view = camera.worldView;
  const key = `${view.x | 0}:${view.y | 0}:${view.width | 0}:${view.height | 0}`;
  if (key === cityMinimapLastView) return;
  cityMinimapLastView = key;
  const topLeft = cityMinimapWorldToFraction(activeScene, view.x, view.y);
  const bottomRight = cityMinimapWorldToFraction(activeScene, view.right, view.bottom);
  frame.style.left = `${topLeft.x * 100}%`;
  frame.style.top = `${topLeft.y * 100}%`;
  frame.style.width = `${(bottomRight.x - topLeft.x) * 100}%`;
  frame.style.height = `${(bottomRight.y - topLeft.y) * 100}%`;
}

function isCityMinimapShown() {
  const panel = document.getElementById('city-minimap');
  if (!panel || panel.classList.contains('is-collapsed')) return false;
  if (typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode) return false;
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return false;
  return document.getElementById('landing-screen')?.style.display === 'none';
}

function tickCityMinimap() {
  requestAnimationFrame(tickCityMinimap);
  const panel = document.getElementById('city-minimap');
  if (panel) panel.dataset.worldMap = String(isWorldGameActive() && !isTerrainCreatorMode && !isAttractModeActive() && document.getElementById('landing-screen')?.style.display === 'none');
  if (!gameReady || !activeScene || !isCityMinimapShown()) return;
  const map = worldCityMinimap(), canvas = document.getElementById('city-minimap-canvas');
  if (mapRotation !== cityMinimapLastRotation || performance.now() - cityMinimapLastDrawAt > CITY_MINIMAP_REDRAW_MS || map?.needsRedraw(canvas.width, canvas.height)) {
    drawCityMinimap();
    cityMinimapLastView = '';
  }
  updateCityMinimapView();
}

function moveCameraToCityMinimapPoint(event) {
  const surface = document.getElementById('city-minimap-surface');
  const camera = activeScene?.cameras?.main;
  if (!surface || !camera) return;
  const rect = surface.getBoundingClientRect();
  const fx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const fy = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  const world = cityMinimapFractionToWorld(activeScene, fx, fy);
  camera.centerOn(world.x, world.y);
}

function setCityMinimapCollapsed(collapsed) {
  const panel = document.getElementById('city-minimap');
  const toggle = document.getElementById('city-minimap-toggle');
  if (!panel) return;
  panel.classList.toggle('is-collapsed', collapsed);
  if (toggle) {
    toggle.textContent = collapsed ? '+' : '−';
    const key = collapsed ? 'minimap.show' : 'minimap.hide';
    toggle.dataset.i18nTitle = key;
    toggle.title = t(key);
    toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }
  try { localStorage.setItem(CITY_MINIMAP_COLLAPSED_KEY, collapsed ? '1' : '0'); } catch {}
  if (!collapsed) cityMinimapLastDrawAt = 0;
}

// The panel starts bottom right (CSS). Once dragged by its header it is placed by left/top,
// remembered per player, and kept inside the window.
function placeCityMinimap(panel, left, top) {
  const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
  const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
  panel.style.left = `${Math.round(Math.max(0, Math.min(maxLeft, left)))}px`;
  panel.style.top = `${Math.round(Math.max(0, Math.min(maxTop, top)))}px`;
  panel.style.right = 'auto';
  panel.style.bottom = 'auto';
}

function setupCityMinimapDragging(panel) {
  const header = panel.querySelector('.city-minimap-header');
  if (!header) return;
  let grab = null;

  header.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const rect = panel.getBoundingClientRect();
    grab = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    panel.classList.add('is-dragging');
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener('pointermove', (event) => {
    if (grab) placeCityMinimap(panel, event.clientX - grab.dx, event.clientY - grab.dy);
  });
  const endDrag = () => {
    if (!grab) return;
    grab = null;
    panel.classList.remove('is-dragging');
    try {
      localStorage.setItem(CITY_MINIMAP_POSITION_KEY, JSON.stringify({
        left: parseFloat(panel.style.left) || 0,
        top: parseFloat(panel.style.top) || 0,
      }));
    } catch {}
  };
  header.addEventListener('pointerup', endDrag);
  header.addEventListener('pointercancel', endDrag);

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(CITY_MINIMAP_POSITION_KEY) || 'null'); } catch {}
  if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
    // Measured once laid out; a hidden panel (title screen) has no size yet.
    requestAnimationFrame(() => placeCityMinimap(panel, saved.left, saved.top));
  }
  window.addEventListener('resize', () => {
    if (panel.style.left) placeCityMinimap(panel, parseFloat(panel.style.left), parseFloat(panel.style.top));
  });
}

function setupCityMinimap() {
  const panel = document.getElementById('city-minimap');
  const surface = document.getElementById('city-minimap-surface');
  if (!panel || !surface) return;

  // Keep presses on the minimap from reaching the map underneath (painting, selecting).
  panel.addEventListener('pointerdown', (event) => event.stopPropagation());
  panel.addEventListener('wheel', (event) => event.stopPropagation());
  surface.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button')) return;
    cityMinimapDragging = true;
    if (typeof isTouchUiProfile === 'function' && isTouchUiProfile()) {
      activeScene?.mapTouchInput?.controller.cancelAll('minimap');
      if (typeof mobileCancelBuild === 'function') mobileCancelBuild();
    }
    worldCityMinimap()?.beginNavigation();
    surface.setPointerCapture(event.pointerId);
    moveCameraToCityMinimapPoint(event);
  });
  surface.addEventListener('pointermove', (event) => {
    if (cityMinimapDragging) moveCameraToCityMinimapPoint(event);
  });
  const endDrag = () => { if (cityMinimapDragging) worldCityMinimap()?.endNavigation(); cityMinimapDragging = false; };
  surface.addEventListener('pointerup', endDrag);
  surface.addEventListener('pointercancel', endDrag);
  surface.addEventListener('lostpointercapture', endDrag);

  document.querySelectorAll('[data-city-minimap-mode]').forEach(button => button.addEventListener('click', () => setWorldCityMinimapMode(button.dataset.cityMinimapMode)));

  document.getElementById('city-minimap-toggle')?.addEventListener('click', () => {
    setCityMinimapCollapsed(!panel.classList.contains('is-collapsed'));
  });
  let collapsed = false;
  try { collapsed = localStorage.getItem(CITY_MINIMAP_COLLAPSED_KEY) === '1'; } catch {}
  setCityMinimapCollapsed(collapsed);
  setupCityMinimapDragging(panel);

  requestAnimationFrame(tickCityMinimap);
}
