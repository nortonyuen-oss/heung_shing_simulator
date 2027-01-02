// ── Managed route bus visuals ────────────────────────────────────────────────
// Each sprite here is tied to a real, individually-owned vehicle entity
// (transport-expansion.js's state.vehicles, §12) by id - fleet size and
// on-screen count come from what the player actually bought, not a formula.
// Position, passengers and revenue all come from the same persistent vehicle
// progress in transport-expansion.js. This layer only projects that state to
// a sprite; it never runs a second visual-only vehicle clock.

const TRANSPORT_VISUAL_CONFIG = Object.freeze({
  maxManagedVehicles: 48,
  zoomMin: 0.45,   // the same as the ambient traffic (TRAFFIC_VISUAL_CONFIG)
  busStopSignZoomMin: 0.5,
  overlayRefreshMs: 200,
  // §1 restore: fraction of a stop-adjacent leg spent easing rather than at
  // cruise speed - OpenTTD-style slow-in/slow-out around a dwell, purely a
  // render-time remap of the backend's linear progress (never touches
  // advanceTransportVehiclesByDisplayMinutes's timing, so game-speed economics are
  // unaffected).
  stopEaseFraction: 0.3,
  fareFloatRiseY: 30,
  fareFloatDurationMs: 900,
});

function transportEaseInQuad(t) { return t * t; }
function transportEaseOutQuad(t) { const inv = 1 - t; return 1 - inv * inv; }

// Remaps a leg's linear 0..1 progress so a vehicle decelerates into a stop
// tile at the end of its leg and/or accelerates away from one at the start -
// whichever ends of *this specific tile hop* actually touch a route stop.
// Most hops touch neither end and pass through unchanged (current behaviour).
function getTransportLegVisualProgress(progress, departingStop, approachingStop) {
  const t = Math.min(1, Math.max(0, Number(progress) || 0));
  const ease = TRANSPORT_VISUAL_CONFIG.stopEaseFraction;
  if (departingStop && t < ease) return transportEaseInQuad(t / ease) * ease;
  if (approachingStop && t > 1 - ease) {
    const local = (t - (1 - ease)) / ease;
    return (1 - ease) + transportEaseOutQuad(local) * ease;
  }
  return t;
}

// A stop's tile only ever appears at the two ends of a leg (the tile-by-tile
// path is built stop-to-stop), so a plain row/col match against every stop on
// the route is enough to tell whether *this* hop's near/far tile is a stop -
// no need to re-derive the cycle's stop indices here.
function getTransportRouteStopTileKeySet(route) {
  const keys = new Set();
  if (!route || typeof getTransportStopById !== 'function') return keys;
  (route.stopIds || []).forEach((stopId) => {
    const stop = getTransportStopById(stopId);
    if (stop) keys.add(`${stop.row},${stop.col}`);
  });
  return keys;
}

function updateTransportVehicleLegStopFlags(vehicle) {
  const keys = getTransportRouteStopTileKeySet(vehicle.route);
  vehicle.departingStop = keys.has(`${vehicle.current.row},${vehicle.current.col}`);
  vehicle.approachingStop = keys.has(`${vehicle.next.row},${vehicle.next.col}`);
}

function getTransportVisualState(scene) {
  if (!scene) return null;
  if (!scene.transportVisualState) {
    scene.transportVisualState = {
      vehicles: [],
      signature: '',
      dirty: true,
      routeGraphic: null,
      stopLabels: [],
      lastOverlayRefresh: -Infinity,
      lastOverlaySignature: '',
    };
  }
  return scene.transportVisualState;
}

function setupTransportVisuals(scene) {
  return getTransportVisualState(scene);
}

function destroyManagedTransportVehicle(vehicle) {
  if (typeof destroyTrafficVehicle === 'function') destroyTrafficVehicle(vehicle);
  else vehicle?.sprite?.destroy?.();
  vehicle?.badge?.destroy?.();
}

function clearManagedTransportVehicles(state) {
  state?.vehicles?.forEach(destroyManagedTransportVehicle);
  if (state?.vehicles) state.vehicles.length = 0;
  if (state) state.signature = '';
}

function clearTransportStopLabels(state) {
  state?.stopLabels?.forEach((label) => label?.destroy?.());
  if (state?.stopLabels) state.stopLabels.length = 0;
}

function clearBusStopSigns(state) {
  state?.busStopSigns?.root.remove();
  if (state) state.busStopSigns = null;
}

function clearTransportVisuals(scene, options = {}) {
  const state = scene?.transportVisualState;
  if (!state) return;
  clearManagedTransportVehicles(state);
  if (options.keepOverlay !== true && state.routeGraphic) {
    state.routeGraphic.destroy?.();
    state.routeGraphic = null;
  } else {
    state.routeGraphic?.clear?.();
  }
  clearTransportStopLabels(state);
  clearBusStopSigns(state);
  if (typeof clearStationSigns === 'function') clearStationSigns(state);
  if (typeof clearMetroExitSigns === 'function') clearMetroExitSigns(state);
  state.dirty = true;
  state.lastOverlaySignature = '';
}

// Screen-space signs sit above the WebGL buildings, like OpenTTD's station
// labels. DOM buttons also stay legible when zoomed out and work with touch.
function areBusStopSignsVisible() {
  return typeof city !== 'undefined' && city.showBusStopSigns !== false;
}

function getBusStopSignStyle() {
  return typeof city !== 'undefined' && city.busStopSignStyle === 'citybus' ? 'citybus' : 'kmb';
}

function setBusStopSignStyle(style) {
  city.busStopSignStyle = style === 'citybus' ? 'citybus' : 'kmb';
  const scene = typeof activeScene !== 'undefined' ? activeScene : null;
  const signs = scene?.transportVisualState?.busStopSigns;
  if (signs) { signs.viewKey = ''; signs.nextRefresh = -Infinity; }
  if (typeof updateSettingsMenu === 'function') updateSettingsMenu();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
}

function setBusStopSignsVisible(visible) {
  city.showBusStopSigns = visible !== false;
  const scene = typeof activeScene !== 'undefined' ? activeScene : null;
  const signs = scene?.transportVisualState?.busStopSigns;
  if (signs) {
    signs.viewKey = '';
    signs.nextRefresh = -Infinity;
    if (!city.showBusStopSigns) clearBusStopSigns(scene.transportVisualState);
  }
  // (the one setting shows the stations' signs too: station-signs.js)
  if (!city.showBusStopSigns && scene?.transportVisualState && typeof clearStationSigns === 'function') clearStationSigns(scene.transportVisualState);
}

function getBusStopSignRouteCode(route) {
  const name = String(route.name || '').trim();
  return name.match(/(?:^|[^A-Za-z0-9])([A-Za-z]{0,3}\d{1,4}[A-Za-z]{0,2})(?=$|[^A-Za-z0-9])/)?.[1] || name;
}

function getBusStopSignScreenPoint(scene, stop, canvasRect) {
  const camera = scene.cameras.main;
  const point = getTileFaceGeometry(stop.row, stop.col, scene.offsetX, scene.offsetY).center;
  const origin = mapCameraOrigin(camera);
  return {
    x: canvasRect.left + ((camera.x || 0) + origin.x + (point.x - camera.scrollX - origin.x) * camera.zoom) * canvasRect.width / scene.scale.width,
    y: canvasRect.top + ((camera.y || 0) + origin.y + (point.y - camera.scrollY - origin.y) * camera.zoom) * canvasRect.height / scene.scale.height,
  };
}

function getBusStopSignViewport(canvasRect) {
  const bounds = { left: canvasRect.left, right: canvasRect.right, top: canvasRect.top, bottom: canvasRect.bottom };
  if (typeof isTouchUiProfile !== 'function' || !isTouchUiProfile()) return bounds;
  const mobile = document.getElementById('mobile-ui');
  if (!mobile || mobile.hidden) return bounds;
  const header = mobile.querySelector('.m-top');
  if (header) {
    const padding = getComputedStyle(header);
    bounds.left += Number.parseFloat(padding.paddingLeft) || 0;
    bounds.right -= Number.parseFloat(padding.paddingRight) || 0;
  }
  for (const selector of ['.m-top', '.m-ticker']) {
    const rect = mobile.querySelector(selector)?.getBoundingClientRect();
    if (rect?.width && rect.height) bounds.top = Math.max(bounds.top, rect.bottom + 6);
  }
  for (const selector of ['.m-nav', '#mobile-route-picker']) {
    const rect = mobile.querySelector(selector)?.getBoundingClientRect();
    if (rect?.width && rect.height) bounds.bottom = Math.min(bounds.bottom, rect.top - 6);
  }
  return bounds;
}

function createBusStopSignOverlay(state) {
  const root = document.createElement('div');
  root.id = 'bus-stop-signs';
  root.addEventListener('pointerdown', (event) => event.stopPropagation());
  root.addEventListener('pointerup', (event) => event.stopPropagation());
  root.addEventListener('dblclick', (event) => event.stopPropagation());
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-stop-id]');
    if (!button) return;
    event.stopPropagation();
    const stop = getTransportStopById(button.dataset.stopId);
    if (!stop || !isTransportStopPresent(stop)) return;
    if (button.dataset.action === 'pick' && isTransportRoutePicking()) {
      handleTransportRouteMapClick(stop.row, stop.col);
    } else if (button.dataset.action === 'rename') {
      renameTransportStopPrompt(stop.id).catch((error) => console.warn('[Bus stop sign rename]', error));
    }
  });
  document.body.appendChild(root);
  state.busStopSigns = { root, entries: new Map(), stops: [], routes: [], nextRefresh: -Infinity, viewKey: '' };
  return state.busStopSigns;
}

function updateBusStopSigns(scene, state, time) {
  if (typeof document === 'undefined') return;
  const visible = typeof isTransportModeActive !== 'undefined' && isTransportModeActive
    && areBusStopSignsVisible() && !(typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode)
    && scene.cameras.main.zoom >= TRANSPORT_VISUAL_CONFIG.busStopSignZoomMin
    && scene.sys?.isVisible() !== false;
  if (!visible) {
    // Release old painted layers when zooming out or leaving Transport Mode.
    // Returning to the map builds signs from the current stops and camera.
    clearBusStopSigns(state);
    return;
  }
  const signs = state.busStopSigns || createBusStopSignOverlay(state);
  signs.root.hidden = false;
  const refresh = time >= signs.nextRefresh;
  if (refresh) {
    signs.stops = listTransportStopSites(); // includes unserved stops while creating the first route
    signs.routes = getTransportExpansionState().routes;
    signs.nextRefresh = time + 200;
  }
  const camera = scene.cameras.main;
  const rect = scene.game.canvas.getBoundingClientRect();
  const mobileLayout = typeof isTouchUiProfile === 'function' && isTouchUiProfile()
    ? document.getElementById('mobile-ui')?.className : '';
  const viewKey = [camera.scrollX, camera.scrollY, camera.zoom, mapRotation, rect.left, rect.top, rect.width, rect.height, scene.offsetX, scene.offsetY, mobileLayout].join(':');
  if (!refresh && signs.viewKey === viewKey) return;
  signs.viewKey = viewKey;
  const labelViewport = getBusStopSignViewport(rect);
  const selectedIds = getTransportRouteEditorStopIds();
  const picking = isTransportRoutePicking();
  const style = getBusStopSignStyle();
  const signHeight = style === 'citybus' ? 128 : 123;
  const liveIds = new Set();
  const boxes = [];
  const servingRoutes = new Map();
  for (const route of signs.routes) for (const id of route.stopIds || []) {
    if (!servingRoutes.has(id)) servingRoutes.set(id, []);
    servingRoutes.get(id).push(route);
  }
  for (const stop of signs.stops) {
    const point = getBusStopSignScreenPoint(scene, stop, rect);
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) continue;
    liveIds.add(stop.id);
    let entry = signs.entries.get(stop.id);
    if (!entry) {
      const element = document.createElement('div');
      element.className = 'bus-stop-sign';
      const leader = document.createElement('i');
      leader.className = 'bus-stop-sign-leader';
      leader.setAttribute('aria-hidden', 'true');
      const flag = document.createElement('button');
      flag.type = 'button'; flag.className = 'bus-stop-flag';
      flag.dataset.action = 'pick'; flag.dataset.stopId = stop.id;
      const nameplate = document.createElement('button');
      nameplate.type = 'button'; nameplate.className = 'bus-stop-nameplate';
      nameplate.dataset.action = 'rename'; nameplate.dataset.stopId = stop.id;
      element.append(leader, flag, nameplate);
      signs.root.appendChild(element);
      entry = { element, leader, flag, nameplate, signature: '' };
      signs.entries.set(stop.id, entry);
    }
    const name = getTransportStopDisplayName(stop);
    const auto = stop.name ? null : getTransportStopAutoName(stop);
    const english = auto && auto.en !== name ? auto.en : '';
    const routes = servingRoutes.get(stop.id) || [];
    const codes = routes.map(getBusStopSignRouteCode);
    const selected = selectedIds.indexOf(stop.id);
    const signature = JSON.stringify([name, english, codes, selected, picking, style, getCurrentLanguage()]);
    if (entry.signature !== signature) {
      entry.element.dataset.style = style;
      entry.element.style.setProperty('--bus-stop-sign-height', `${signHeight}px`);
      const escape = transportEscapeHtml;
      const cells = codes.length > 4 ? [...codes.slice(0, 3), `+${codes.length - 3}`] : codes;
      const slots = cells.length ? [...cells] : ['—'];
      // Real flags retain their empty route cells: two rows on the circle,
      // three on the upright Citybus board, with the stop name above them.
      while (slots.length < (style === 'citybus' ? 6 : 4)) slots.push('');
      entry.flag.innerHTML = (style === 'citybus'
        ? '<span class="bus-stop-brand bus-stop-citybus-brand" aria-hidden="true"><i></i><span>城巴 <small>Citybus</small></span></span>'
        : '<span class="bus-stop-brand" aria-hidden="true">KMB</span>')
        + `<span class="bus-stop-route-grid" aria-hidden="true">${slots.map((code) => `<span${code.length > 3 ? ' class="is-long-route"' : ''}>${escape(code)}</span>`).join('')}</span>`
        + (style === 'kmb' ? `<span class="bus-stop-flag-locality" aria-hidden="true">${escape(name)}</span>` : '')
        + (selected >= 0 ? `<b class="bus-stop-selection">${selected + 1}</b>` : '');
      entry.flag.title = `${name}\n${routes.map((route) => route.name).join(' · ')}${picking ? `\n${t('transport.busStopSigns.pick')}` : ''}`;
      entry.flag.setAttribute('aria-label', entry.flag.title);
      entry.flag.tabIndex = picking ? 0 : -1;
      if (picking) entry.flag.setAttribute('aria-pressed', String(selected >= 0));
      else entry.flag.removeAttribute('aria-pressed');
      entry.nameplate.innerHTML = `<strong>${escape(name)}</strong>${english ? `<small>${escape(english)}</small>` : ''}<span class="bus-stop-edit" aria-hidden="true">✎</span>`;
      entry.nameplate.title = `${name} — ${t('transport.busStopSigns.rename')}`;
      entry.nameplate.setAttribute('aria-label', entry.nameplate.title);
      entry.element.classList.toggle('is-selected', selected >= 0);
      entry.element.classList.toggle('is-picking', picking);
      entry.signature = signature;
    }
    // Stagger nearby boards, retaining a leader to their exact stop tile.
    let left = Math.max(labelViewport.left, Math.min(labelViewport.right - 112, point.x - 56));
    let top = labelViewport.top;
    for (let level = 0; level < 4; level++) {
      const candidate = Math.max(labelViewport.top, Math.min(labelViewport.bottom - signHeight,
        point.y - signHeight - 12 - level * (signHeight + 6)));
      top = candidate;
      if (!boxes.some((box) => left < box.left + 114 && left + 114 > box.left && top < box.top + box.height && top + signHeight + 4 > box.top)) break;
    }
    boxes.push({ left, top, height: signHeight + 4 });
    // Ordinary positioning repaints both the old and new rectangles. A moving
    // filtered/translated wrapper can retain old pixels in WebKit (322424).
    entry.element.style.left = `${left}px`;
    entry.element.style.top = `${top}px`;
    const dx = point.x - left - 56, dy = point.y - top - signHeight;
    entry.leader.style.height = `${Math.hypot(dx, dy)}px`;
    entry.leader.style.transform = `rotate(${Math.atan2(dy, dx) - Math.PI / 2}rad)`;
  }
  for (const [id, entry] of signs.entries) if (!liveIds.has(id)) {
    entry.element.remove(); signs.entries.delete(id);
  }
  // (the station signs keep clear of these: station-signs.js)
  signs.boxes = boxes.map((box) => ({ ...box, width: 114 }));
  signs.layoutVersion = (signs.layoutVersion || 0) + 1;
}

function invalidateTransportVisuals(scene, clear = false) {
  const state = getTransportVisualState(scene);
  if (!state) return;
  if (clear) {
    clearManagedTransportVehicles(state);
    state.routeGraphic?.clear?.();
    clearTransportStopLabels(state);
  }
  state.dirty = true;
  state.lastOverlaySignature = '';
}

// Counts only buses actually inside `rect` (defaults to the full managed
// fleet when omitted). refreshVisibleTraffic subtracts this from a roads-in-
// view-based ambient target so buses aren't double-counted as road capacity -
// but that only makes sense scoped to the SAME viewport: the unscoped count
// stays roughly constant regardless of zoom (it's driven by route coverage,
// not the camera rect), while the roads-in-view target shrinks a lot at high
// zoom, so subtracting the whole city's bus count could drive the ambient
// target to zero even though the zoomed-in view has no buses in it at all.
function getManagedTransportVehicleCount(scene, rect) {
  const vehicles = scene?.transportVisualState?.vehicles;
  if (!vehicles) return 0;
  if (!rect) return vehicles.length;
  return vehicles.filter((vehicle) => (
    vehicle.sprite && trafficPointInRect({ x: vehicle.sprite.x, y: vehicle.sprite.y }, rect)
  )).length;
}

function transportHexToNumber(value) {
  const parsed = Number.parseInt(String(value || '#1e88e5').replace('#', ''), 16);
  return Number.isFinite(parsed) ? parsed : 0x1e88e5;
}

function getTransportVisualSignature(routeEntries) {
  return routeEntries.map(({ route, runtime }) => (
    `${route.id}:${route.color}:${runtime.effectiveBuses}:`
    + runtime.roundTripPath.map((tile) => `${tile.row},${tile.col}`).join(';')
  )).join('|');
}

// Each bus wears its own design's picture (its class's skin, transport-expansion.js), 2026-12-06;
// before, the company's buses took the KMB and Citybus pictures in turn whatever their class.
// null until that picture has loaded (asked for here; the next sync draws the bus).
function getTransportBusModelForVehicle(scene, vehicle) {
  if (typeof TRAFFIC_MODEL_BY_ID === 'undefined') return null;
  const skin = typeof getTransportVehicleSkin === 'function' ? getTransportVehicleSkin(vehicle) : null;
  const model = TRAFFIC_MODEL_BY_ID.get(skin) || TRAFFIC_MODEL_BY_ID.get('bus_kmb');
  if (!model) return null;
  if (trafficModelTexturesAreReady(scene, model)) return model;
  if (typeof requestTrafficModels === 'function') requestTrafficModels(scene, [model]);
  return null;
}

function createManagedTransportVehicle(scene, route, runtime, model, vehicleId, lineNumber) {
  const cycle = runtime.roundTripPath;
  if (!Array.isArray(cycle) || cycle.length < 2) return null;
  const backing = getTransportExpansionState().vehicles.find((entry) => entry.id === vehicleId);
  const backingPosition = typeof getTransportVehiclePathPosition === 'function'
    ? getTransportVehiclePathPosition(backing, route, runtime)
    : null;
  const currentIndex = backingPosition?.currentIndex ?? 0;
  const progress = backingPosition?.progress ?? 0;
  const previous = cycle[(currentIndex - 1 + cycle.length) % cycle.length];
  const current = cycle[currentIndex];
  const next = cycle[(currentIndex + 1) % cycle.length];
  const sprite = scene.add.image(0, 0, model.directions.ne.key);
  addToRenderLayer(scene, sprite, 'objectLayer');
  sprite.setOrigin(model.originX, model.originY);
  sprite.setScale(model.scale);
  sprite.setMask(scene.worldMask);
  sprite.setInteractive({ cursor: 'pointer' });
  sprite.on('pointerdown', (pointer) => {
    if (typeof isTransportModeActive === 'undefined' || !isTransportModeActive) return;
    // (a phone's taps belong to its touch controller and bus tools)
    if (typeof isTouchUiProfile === 'function' && isTouchUiProfile()) return;
    if (typeof openTransportVehicleInspector === 'function') openTransportVehicleInspector(vehicleId, pointer);
  });
  const badge = scene.add.text(0, 0, String(lineNumber), {
    fontFamily: 'Arial, sans-serif',
    fontSize: '8px',
    fontStyle: 'bold',
    color: '#ffffff',
    backgroundColor: route.color,
    padding: { x: 2, y: 1 },
  });
  addToRenderLayer(scene, badge, 'effectLayer');
  badge.setOrigin(0.5, 0.5);
  badge.setMask(scene.worldMask);
  const vehicle = {
    id: `managed:${vehicleId}`,
    vehicleId,
    routeId: route.id,
    route,
    runtime,
    cycle,
    model,
    sprite,
    badge,
    currentIndex,
    previous,
    current,
    next,
    progress,
    textureDirection: 'ne',
    leg: createTrafficLeg(scene, previous, current, next),
    lastPosition: null,
    departingStop: false,
    approachingStop: false,
    lastSeenRevenueSerial: backing?.tripRevenueSerial || 0,
    renderedProgress: 0,
    offMapAlpha: backing && typeof getTransportVehicleOffMapAlpha === 'function'
      ? getTransportVehicleOffMapAlpha(backing, route, runtime) : 1,
  };
  if (typeof createTrafficVehicleLights === 'function') {
    createTrafficVehicleLights(scene, vehicle);
  }
  updateTransportVehicleLegStopFlags(vehicle);
  vehicle.renderedProgress = getTransportLegVisualProgress(progress, vehicle.departingStop, vehicle.approachingStop);
  if (typeof markVehicleTrackerDynamicObject === 'function') {
    markVehicleTrackerDynamicObject(sprite);
    markVehicleTrackerDynamicObject(badge);
  }
  setManagedTransportVehicleVisual(vehicle, evaluateTrafficLeg(vehicle.leg, vehicle.renderedProgress), true);
  return vehicle;
}

function setManagedTransportVehicleVisual(vehicle, position, forceDepth = false) {
  const direction = getTrafficTextureDirection(
    position.dx,
    position.dy,
    vehicle.textureDirection,
  );
  vehicle.textureDirection = direction;
  const key = vehicle.model.directions[direction].key;
  if (vehicle.sprite.texture?.key !== key) vehicle.sprite.setTexture(key);
  vehicle.sprite.setPosition(position.x, position.y);
  vehicle.badge.setPosition(position.x, position.y - 13);
  vehicle.lastPosition = position;
  const depth = typeof getTrafficVehicleDepth === 'function'
    ? getTrafficVehicleDepth(vehicle, position)
    : getWorldDepth('object', position.depthY + TILE_HEIGHT / 2);
  vehicle.sprite.setDepth(depth);
  vehicle.badge.setDepth(getWorldDepth('effect', position.depthY + TILE_HEIGHT / 2));
  // under the sea in a 海底隧道, out of sight with its badge and lamps (traffic-visuals.js); or
  // off the map at a 區外站, fading out over the last tiles before the edge and back in after
  const offMapAlpha = Number.isFinite(vehicle.offMapAlpha) ? vehicle.offMapAlpha : 1;
  const underSea = (typeof isTrafficVehicleUnderSea === 'function' && isTrafficVehicleUnderSea(vehicle)) || offMapAlpha <= 0.02;
  if (vehicle.sprite.visible === underSea) vehicle.sprite.setVisible(!underSea);
  if (vehicle.sprite.alpha !== offMapAlpha) vehicle.sprite.setAlpha(offMapAlpha);
  if (underSea || offMapAlpha < 0.6) vehicle.badge.setVisible(false);
  if (underSea || offMapAlpha < 0.6) {
    if (vehicle.lightsVisible !== false && typeof forEachTrafficVehicleLamp === 'function') {
      forEachTrafficVehicleLamp(vehicle, (lamp) => { lamp.setVisible(false).setAlpha(0); });
      forEachTrafficVehicleTube(vehicle, (bar) => { bar.setVisible(false).setAlpha(0); });
      vehicle.lightsVisible = false;
    }
    return;
  }
  if (typeof updateTrafficVehicleLights === 'function') {
    updateTrafficVehicleLights(vehicle, position, true);
  }
}

// Which real vehicles should currently have a sprite: assigned to an active
// route, and either actually moving ('active') or visibly stalled
// ('broken_down' - frozen in place, not hidden). Parked/servicing/returning
// vehicles are conceptually off-network and have no sprite.
function getTransportVisibleVehicleIds(routeEntries) {
  const ids = [];
  for (const { route, runtime } of routeEntries) {
    if (runtime.status !== 'active' || !Array.isArray(runtime.roundTripPath) || runtime.roundTripPath.length < 2) continue;
    const vehicles = typeof getTransportRouteVehicles === 'function' ? getTransportRouteVehicles(route.id) : [];
    for (const vehicle of vehicles) {
      if (vehicle.status === 'active' || vehicle.status === 'broken_down') ids.push(vehicle.id);
    }
  }
  return ids;
}

// Incremental sync, not a rebuild-on-any-change: a sprite persists across
// frames as long as its backing vehicle stays visible, only ever
// created/destroyed when a vehicle actually becomes/stops being eligible
// (bought, sold, assigned, route breaks, etc.) - promoted from the old
// formula-driven full-rebuild-on-signature-change (§13).
function syncManagedTransportVehicles(scene, state, routeEntries, vehicleById) {
  const runtimeByRoute = new Map(routeEntries.map((entry) => [entry.route.id, entry]));
  // A tracked bus keeps its real shared sprite even if it falls beyond the
  // ordinary fleet cap. Tracker cameras render this same object; they never
  // construct a private visual clone.
  const trackedIds = typeof getTrackedVehicleIds === 'function'
    ? getTrackedVehicleIds(scene, 'transport')
    : [];
  const visibleIds = new Set([
    ...trackedIds,
    ...getTransportVisibleVehicleIds(routeEntries),
  ].slice(0, TRANSPORT_VISUAL_CONFIG.maxManagedVehicles + trackedIds.length));

  for (let index = state.vehicles.length - 1; index >= 0; index--) {
    const visual = state.vehicles[index];
    if (!visibleIds.has(visual.vehicleId)) {
      destroyManagedTransportVehicle(visual);
      state.vehicles.splice(index, 1);
    }
  }

  const existingIds = new Set(state.vehicles.map((visual) => visual.vehicleId));
  for (const vehicleId of visibleIds) {
    if (existingIds.has(vehicleId)) continue;
    const vehicleEntity = vehicleById.get(vehicleId);
    const entry = vehicleEntity ? runtimeByRoute.get(vehicleEntity.routeId) : null;
    if (!entry) continue;
    const model = getTransportBusModelForVehicle(scene, vehicleEntity);
    if (!model) continue;
    const lineNumber = routeEntries.findIndex((candidate) => candidate.route.id === entry.route.id) + 1;
    const visual = createManagedTransportVehicle(scene, entry.route, entry.runtime, model, vehicleId, lineNumber);
    if (visual) state.vehicles.push(visual);
  }
  if (scene.trafficVisualState) scene.trafficVisualState.dirty = true;
}

// Restores minimum following distance without ever touching the backend's
// own timing: scans other bus visuals and ambient traffic sharing this exact
// tile-to-tile leg for one ahead of us, using the SAME headway rule
// traffic-visuals.js applies to ordinary vehicles (getTrafficLeaderEffectiveProgress/
// TRAFFIC_VISUAL_CONFIG.minimumHeadwayTiles), so buses and cars read as one
// shared traffic stream instead of two that ignore each other. Returns the
// furthest progress this vehicle may render at this frame, or null if clear.
// leaderBuckets groups every transport + ambient-traffic vehicle by its
// current->next leg (see traffic-visuals.js's buildTrafficLegBuckets/
// trafficLegBucketKey, shared globally) so this only ever compares against
// vehicles that could plausibly block us, instead of the full transport +
// traffic vehicle lists every frame per managed vehicle.
function findTransportVisualLeaderCeiling(scene, vehicle, leaderBuckets) {
  const current = vehicle.current;
  const next = vehicle.next;
  if (!current || !next || typeof getTrafficLeaderEffectiveProgress !== 'function') return null;
  const headway = (other) => TRAFFIC_VISUAL_CONFIG.minimumHeadwayTiles
    * Math.max(vehicle.model.headwayFactor, other.model?.headwayFactor ?? 1);
  let ceiling = null;
  const limit = (candidate) => { if (ceiling === null || candidate < ceiling) ceiling = candidate; };
  for (const other of leaderBuckets.get(trafficLegBucketKey(current, next)) ?? []) {
    if (other === vehicle) continue;
    const leaderProgress = getTrafficLeaderEffectiveProgress(other);
    if (!(leaderProgress > vehicle.renderedProgress)) continue;
    limit(leaderProgress - headway(other));
  }
  // and one already on the tile this leg ends at (not oncoming), as ambient traffic does
  // (trafficVehicleHasBlockingLeader): without it a bus ran up into the bus that had just crossed
  // onto the next tile
  const ahead = typeof trafficTileBucketKey === 'function' ? leaderBuckets.byTile?.get(trafficTileBucketKey(next)) : null;
  for (const other of ahead ?? []) {
    if (other === vehicle || !other.next) continue;
    if (trafficTileBucketKey(other.next) === trafficTileBucketKey(current)) continue;
    if (typeof trafficVehiclesInSeparateBandLanes === 'function' && trafficVehiclesInSeparateBandLanes(vehicle, other, next)) continue;
    limit(1 + getTrafficLeaderEffectiveProgress(other) - headway(other));
  }
  return ceiling;
}

function syncManagedTransportVehiclePosition(scene, vehicle, backing, leaderBuckets) {
  const target = typeof getTransportVehiclePathPosition === 'function'
    ? getTransportVehiclePathPosition(backing, vehicle.route, vehicle.runtime)
    : null;
  if (!target) return;
  vehicle.offMapAlpha = typeof getTransportVehicleOffMapAlpha === 'function'
    ? getTransportVehicleOffMapAlpha(backing, vehicle.route, vehicle.runtime) : 1;
  vehicle.cycle = target.path;
  const legChanged = vehicle.currentIndex !== target.currentIndex;
  if (legChanged) {
    vehicle.currentIndex = target.currentIndex;
    vehicle.previous = vehicle.cycle[
      (vehicle.currentIndex - 1 + vehicle.cycle.length) % vehicle.cycle.length
    ];
    vehicle.current = vehicle.cycle[vehicle.currentIndex];
    vehicle.next = vehicle.cycle[(vehicle.currentIndex + 1) % vehicle.cycle.length];
    vehicle.leg = createTrafficLeg(scene, vehicle.previous, vehicle.current, vehicle.next);
    updateTransportVehicleLegStopFlags(vehicle);
  }
  vehicle.progress = target.progress;
  const desiredProgress = getTransportLegVisualProgress(vehicle.progress, vehicle.departingStop, vehicle.approachingStop);
  if (legChanged) {
    // A fresh tile hop starts where the backend puts it, held back only by a vehicle ahead on
    // this leg (it cannot fall back into the leg it left)
    vehicle.renderedProgress = 0;
    const ceiling = findTransportVisualLeaderCeiling(scene, vehicle, leaderBuckets);
    vehicle.renderedProgress = Math.max(0, ceiling === null ? desiredProgress : Math.min(desiredProgress, ceiling));
  } else {
    const ceiling = findTransportVisualLeaderCeiling(scene, vehicle, leaderBuckets);
    let allowed = ceiling === null ? desiredProgress : Math.min(desiredProgress, ceiling);
    if (allowed < vehicle.renderedProgress) allowed = vehicle.renderedProgress;
    if (allowed > desiredProgress) allowed = desiredProgress;
    vehicle.renderedProgress = Math.min(1, Math.max(0, allowed));
  }
  setManagedTransportVehicleVisual(vehicle, evaluateTrafficLeg(vehicle.leg, vehicle.renderedProgress));
}

// §4 restore: OpenTTD-style floating fare readout - a small green "+$X" that
// rises and fades where a bus just earned money, fired once per dwell event
// (tripRevenueSerial) rather than by polling the dollar amount, so two
// dwells that happen to earn the identical amount still both show.
function spawnTransportFareFloatText(scene, x, y, amount, depth) {
  if (!scene?.add?.text || !(amount > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const text = scene.add.text(x, y, `+$${Math.round(amount)}`, {
    fontFamily: 'Arial, sans-serif',
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#3ddc5a',
    stroke: '#0b2612',
    strokeThickness: 3,
  });
  addToRenderLayer(scene, text, 'effectLayer');
  text.setOrigin(0.5, 1);
  text.setDepth((Number.isFinite(depth) ? depth : 0) + 1);
  text.setMask(scene.worldMask);
  if (typeof markVehicleTrackerDynamicObject === 'function') markVehicleTrackerDynamicObject(text);
  scene.tweens?.add({
    targets: text,
    y: y - TRANSPORT_VISUAL_CONFIG.fareFloatRiseY,
    alpha: 0,
    duration: TRANSPORT_VISUAL_CONFIG.fareFloatDurationMs,
    ease: 'Cubic.easeOut',
    onComplete: () => text.destroy(),
  });
  return text;
}

function checkTransportVehicleFareFloat(scene, vehicle, backing) {
  const serial = backing?.tripRevenueSerial || 0;
  if (vehicle.lastSeenRevenueSerial === undefined) {
    vehicle.lastSeenRevenueSerial = serial;
    return;
  }
  if (serial === vehicle.lastSeenRevenueSerial) return;
  vehicle.lastSeenRevenueSerial = serial;
  // only in Transport Mode: the mayor's map stays clear of the company's takings
  const transportMode = typeof isTransportModeActive !== 'undefined' && isTransportModeActive;
  if (transportMode && backing.tripRevenueAccrued > 0 && vehicle.sprite?.active !== false) {
    spawnTransportFareFloatText(
      scene,
      vehicle.sprite.x,
      vehicle.sprite.y,
      backing.tripRevenueAccrued,
      vehicle.badge?.depth,
    );
  }
}

function ensureTransportRouteGraphic(scene, state) {
  if (state.routeGraphic) return state.routeGraphic;
  const graphic = scene.add.graphics();
  graphic.vehicleTrackerUiOverlay = true;
  addToRenderLayer(scene, graphic, 'effectLayer');
  graphic.setDepth(getPreviewOverlayDepth(2));
  graphic.setMask(scene.worldMask);
  state.routeGraphic = graphic;
  return graphic;
}

function getTransportOverlaySignature(routeEntries) {
  const editorStops = typeof getTransportRouteEditorStopIds === 'function'
    ? getTransportRouteEditorStopIds().join(',')
    : '';
  // Queue revision changes both at each daily arrival and at an actual bus
  // boarding, so the badge refreshes immediately instead of only at midnight.
  const queueRevision = typeof getTransportQueueRevision === 'function'
    ? getTransportQueueRevision()
    : 0;
  return `${mapRotation}:${getTransportVisualSignature(routeEntries)}:${editorStops}:${queueRevision}`;
}

function drawTransportRouteOverlay(scene, state, routeEntries, time) {
  const requested = typeof isTransportRouteOverlayRequested === 'function'
    && isTransportRouteOverlayRequested();
  if (!requested) {
    state.routeGraphic?.clear?.();
    clearTransportStopLabels(state);
    state.lastOverlaySignature = '';
    return;
  }
  const signature = getTransportOverlaySignature(routeEntries);
  if (signature === state.lastOverlaySignature) return;
  const graphic = ensureTransportRouteGraphic(scene, state);
  graphic.clear();
  clearTransportStopLabels(state);
  const queueLabeledStopIds = new Set();
  for (const { route, runtime } of routeEntries) {
    const path = runtime.path;
    if (!Array.isArray(path) || path.length < 2) continue;
    graphic.lineStyle(4, transportHexToNumber(route.color), 0.78);
    const first = getTrafficSurfacePoint(scene, path[0].row, path[0].col);
    graphic.beginPath();
    graphic.moveTo(first.x, first.y);
    for (let index = 1; index < path.length; index++) {
      const point = getTrafficSurfacePoint(scene, path[index].row, path[index].col);
      graphic.lineTo(point.x, point.y);
    }
    graphic.strokePath();
    route.stopIds.map(getTransportStopById).filter(Boolean).forEach((stop, index) => {
      const point = getTrafficSurfacePoint(scene, stop.row, stop.col);
      graphic.fillStyle(transportHexToNumber(route.color), 0.98);
      graphic.fillCircle(point.x, point.y, 5);
      graphic.lineStyle(1.5, 0xffffff, 1);
      graphic.strokeCircle(point.x, point.y, 5);
      const label = scene.add.text(point.x, point.y, String(index + 1), {
        fontFamily: 'Arial, sans-serif',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: route.color,
        padding: { x: 2, y: 1 },
      });
      label.vehicleTrackerUiOverlay = true;
      addToRenderLayer(scene, label, 'effectLayer');
      label.setOrigin(0.5, 0.5);
      label.setDepth(getPreviewOverlayDepth(3));
      label.setMask(scene.worldMask);
      state.stopLabels.push(label);

      // §7: visible passenger queue - one badge per stop even if served by
      // several routes (queueLabeledStopIds dedupes across the outer loop).
      if (queueLabeledStopIds.has(stop.id)) return;
      queueLabeledStopIds.add(stop.id);
      const waiting = typeof getTransportStopWaitingCount === 'function'
        ? getTransportStopWaitingCount(stop.id)
        : 0;
      if (waiting <= 0) return;
      const queueLabel = scene.add.text(point.x, point.y - 13, `👤${waiting}`, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#2a2118',
        backgroundColor: '#ffe9a8',
        padding: { x: 3, y: 1 },
      });
      queueLabel.vehicleTrackerUiOverlay = true;
      addToRenderLayer(scene, queueLabel, 'effectLayer');
      queueLabel.setOrigin(0.5, 1);
      queueLabel.setDepth(getPreviewOverlayDepth(3));
      queueLabel.setMask(scene.worldMask);
      state.stopLabels.push(queueLabel);
    });
  }
  const editorStopIds = typeof getTransportRouteEditorStopIds === 'function'
    ? getTransportRouteEditorStopIds()
    : [];
  editorStopIds.map(getTransportStopById).filter(Boolean).forEach((stop, index) => {
    const point = getTrafficSurfacePoint(scene, stop.row, stop.col);
    graphic.fillStyle(0xffd54f, 0.98);
    graphic.fillCircle(point.x, point.y, 7);
    graphic.lineStyle(2, 0x1d2930, 1);
    graphic.strokeCircle(point.x, point.y, 7);
    const label = scene.add.text(point.x, point.y, String(index + 1), {
      fontFamily: 'Arial, sans-serif',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#1d2930',
      backgroundColor: '#ffd54f',
      padding: { x: 2, y: 1 },
    });
    label.vehicleTrackerUiOverlay = true;
    addToRenderLayer(scene, label, 'effectLayer');
    label.setOrigin(0.5, 0.5);
    label.setDepth(getPreviewOverlayDepth(4));
    label.setMask(scene.worldMask);
    state.stopLabels.push(label);
  });
  state.lastOverlaySignature = signature;
  state.lastOverlayRefresh = time;
}

function updateTransportVisuals(time, delta) {
  const scene = this;
  const state = getTransportVisualState(scene);
  if (!state || !scene?.cameras?.main) return;
  updateBusStopSigns(scene, state, time);
  // 電車站, 地鐵站, 碼頭, 輕鐵站 (station-signs.js)
  if (typeof updateStationSigns === 'function') updateStationSigns(scene, state, time);
  // 出區口: the metro's track off the map edge (metro-exit-signs.js)
  if (typeof updateMetroExitSigns === 'function') updateMetroExitSigns(scene, state, time);
  const routeEntries = typeof getTransportRoutesForVisuals === 'function'
    ? getTransportRoutesForVisuals()
    : [];
  drawTransportRouteOverlay(scene, state, routeEntries, time);

  const visible = !(scene.scene?.isVisible && !scene.scene.isVisible());
  const trackerNeedsSprites = typeof hasActiveVehicleTrackers === 'function'
    && hasActiveVehicleTrackers(scene, 'transport');
  const zoomReady = scene.cameras.main.zoom >= TRANSPORT_VISUAL_CONFIG.zoomMin || trackerNeedsSprites;
  const terrainMode = typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode;
  if (!visible || !zoomReady || terrainMode || routeEntries.length === 0) {
    if (state.vehicles.length > 0) clearManagedTransportVehicles(state);
    state.dirty = true;
    return;
  }
  const allVehicles = getTransportExpansionState().vehicles;
  const vehicleById = new Map(allVehicles.map((entry) => [entry.id, entry]));
  syncManagedTransportVehicles(scene, state, routeEntries, vehicleById);
  const showRouteMarkers = typeof isTransportRouteOverlayRequested === 'function'
    && isTransportRouteOverlayRequested();
  // not under the sea in a 海底隧道, where the bus itself is out of sight (setManagedTransportVehicleVisual)
  state.vehicles.forEach((vehicle) => vehicle.badge?.setVisible?.(showRouteMarkers && vehicle.sprite?.visible !== false && (vehicle.offMapAlpha ?? 1) >= 0.6));
  if (state.vehicles.length === 0) return;
  const leaderBuckets = buildTrafficLegBuckets([
    ...state.vehicles,
    ...(scene.trafficVisualState?.vehicles || []),
    ...(scene.trafficVisualState?.lorries?.list || []),
    ...(scene.trafficVisualState?.iceCreamEvent ? [scene.trafficVisualState.iceCreamEvent] : []),
    // (the trams in the lanes of a narrow road: tram-lines.js)
    ...(scene.tramTrafficLeaders || []),
    ...(scene.lightRailTrafficLeaders || []),
  ]);
  state.vehicles.forEach((vehicle) => {
    const backing = vehicleById.get(vehicle.vehicleId);
    if (!backing) return;
    syncManagedTransportVehiclePosition(scene, vehicle, backing, leaderBuckets);
    checkTransportVehicleFareFloat(scene, vehicle, backing);
    if (backing?.status === 'broken_down') {
      // Frozen in place (§12's lightweight breakdown model) - a stalled bus
      // doesn't advance, it just visibly sits there until it self-recovers.
      vehicle.sprite.setTint(0xd45a5a);
      return;
    }
    vehicle.sprite.clearTint();
  });
}

const transportVisualTestApi = {
  TRANSPORT_VISUAL_CONFIG,
  transportHexToNumber,
  getTransportVisualSignature,
};

if (typeof module !== 'undefined' && module.exports) module.exports = transportVisualTestApi;
