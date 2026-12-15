// ── 出區口 icons: where the metro's, the tram's or the light rail's track runs off the map ─────
//
// Norton 2026-12-12 (路軌出區地方加個小 icon，好似巴士站咁，click 到; 高架、地鐵、平面都要咁做跨區): in
// Transport Mode, a small icon over each edge tile whose track - on the ground, on a viaduct or in a
// tunnel - leaves the map, with a leader to its tile, as the bus stop and station signs have. A click
// carries a line on off the map there (connectMetroLineAtExit, metro.js): the line being drawn, else
// the line on the track nearest it. The icon wears that line's colour once it runs off there; its
// label is where it goes (往中環), its tooltip what a click would do. Few icons, so at any zoom.
// Norton 2026-12-13 (輕鐵電車都可以出區): the tram's and the light rail's exits too, each its own
// icon - a tram, a light rail car - in its own colour (street-rail-off-map.js does what a click does).

const METRO_EXIT_SIGN = Object.freeze({ zoomMin: 0.3, refreshMs: 250, iconPx: 24 });

// The train leaving: a front, and an arrow out.
const METRO_EXIT_SIGN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<rect x="2.5" y="4" width="11" height="13.5" rx="2.6" fill="currentColor"/>'
  + '<rect x="4.4" y="6" width="7.2" height="4.6" rx=".9" fill="var(--metro-exit-bg)"/>'
  + '<circle cx="5.4" cy="14" r=".95" fill="var(--metro-exit-bg)"/><circle cx="10.6" cy="14" r=".95" fill="var(--metro-exit-bg)"/>'
  + '<path d="M4 20.5 L6 17.6 M12 20.5 L10 17.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<path d="M15.6 11 H21.6 M19 8.3 L21.7 11 L19 13.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  + '</svg>';

function metroExitSignText(key, fallback, vars = {}) {
  return typeof metroT === 'function' ? metroT(key, fallback, vars)
    : fallback.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// 往中環（區外） -> 往中環 (the icon says it is the way off the map)
function metroExitShortPlace(place) {
  return String(place || '').replace(/\s*[（(][^）)]*[）)]\s*$/, '');
}

function metroExitSignEscape(value) {
  if (typeof transportEscapeHtml === 'function') return transportEscapeHtml(value);
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// A double-deck tram head-on, and an arrow out.
const TRAM_EXIT_SIGN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<path d="M8 2.2 L8 4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>'
  + '<rect x="2.5" y="4" width="11" height="14" rx="1.8" fill="currentColor"/>'
  + '<rect x="4.2" y="5.6" width="7.6" height="3" rx=".6" fill="var(--metro-exit-bg)"/>'
  + '<rect x="4.2" y="10" width="7.6" height="3" rx=".6" fill="var(--metro-exit-bg)"/>'
  + '<circle cx="5.2" cy="15.6" r=".85" fill="var(--metro-exit-bg)"/><circle cx="10.8" cy="15.6" r=".85" fill="var(--metro-exit-bg)"/>'
  + '<path d="M4.2 20.6 L5.6 18 M11.8 20.6 L10.4 18" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<path d="M15.6 11 H21.6 M19 8.3 L21.7 11 L19 13.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  + '</svg>';

// A light rail car head-on, its pantograph up, and an arrow out.
const LIGHT_RAIL_EXIT_SIGN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<path d="M5.5 4.6 L8 2.4 L10.5 4.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>'
  + '<path d="M3.6 4.6 H12.4 L13.5 16.6 Q13.5 18 12.1 18 H3.9 Q2.5 18 2.5 16.6 Z" fill="currentColor"/>'
  + '<path d="M4.4 6.4 H11.6 L12.1 11.2 H3.9 Z" fill="var(--metro-exit-bg)"/>'
  + '<circle cx="5.1" cy="14.6" r=".95" fill="var(--metro-exit-bg)"/><circle cx="10.9" cy="14.6" r=".95" fill="var(--metro-exit-bg)"/>'
  + '<path d="M4.2 20.6 L5.6 18 M11.8 20.6 L10.4 18" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<path d="M15.6 11 H21.6 M19 8.3 L21.7 11 L19 13.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  + '</svg>';

const METRO_EXIT_SIGN_ICONS = Object.freeze({ metro: METRO_EXIT_SIGN_ICON, tram: TRAM_EXIT_SIGN_ICON, lightRail: LIGHT_RAIL_EXIT_SIGN_ICON });

// Each exit with what a click would do there (getMetroExitPlan; the tram's and the light rail's,
// street-rail-off-map.js): its label, colour and tooltip.
function listMetroExitSignSites() {
  const sites = [...listMetroOnlyExitSignSites()];
  if (typeof listStreetRailExitSignSites === 'function') {
    ['tram', 'lightRail'].forEach((mode) => sites.push(...listStreetRailExitSignSites(mode)));
  }
  return sites;
}

// (kept while the network, the line being drawn, the lines, the places beyond and the language stay:
// each plan looks along the track from both ends of every line, a few times a second otherwise)
let metroExitSignSiteCache = null;
function listMetroOnlyExitSignSites() {
  if (typeof getMetroTrackExits !== 'function' || typeof getMetroExitPlan !== 'function') return [];
  if (typeof getTransportExpansionState !== 'function' || !getTransportExpansionState()?.metro) return [];
  const state = getMetroState();
  const offMapKey = (o) => (o ? `${o.side},${o.row},${o.col},${o.destination || ''}` : '');
  const key = [
    typeof metroNetworkRevision !== 'undefined' ? metroNetworkRevision : '',
    typeof metroTrackRevisionKey === 'function' ? metroTrackRevisionKey() : '',
    typeof metroLineDraft !== 'undefined' ? JSON.stringify(metroLineDraft) : '',
    state.lines.map((l) => `${l.id}:${(l.stationIds || []).join(',')}:${offMapKey(l.offMap)}:${l.name}:${l.color}:${l.surface ? 1 : 0}:${l.circular ? 'c' : ''}`).join('|'),
    (state.stations || []).length,
    typeof city !== 'undefined' ? JSON.stringify(city.regionDestinations || null) : '',
    typeof currentLanguage !== 'undefined' ? currentLanguage : '',
  ].join('#');
  const cached = metroExitSignSiteCache;
  // (another city's network is another object: its revisions may read the same)
  if (cached && cached.state === state && cached.tracks === state.tracks && cached.key === key) return cached.sites;
  const sites = buildMetroOnlyExitSignSites(state);
  metroExitSignSiteCache = { state, tracks: state.tracks, key, sites };
  return sites;
}

function buildMetroOnlyExitSignSites(state) {
  return getMetroTrackExits(state).map((exit) => {
    const plan = getMetroExitPlan(exit, state);
    // the far end's own name, short: 往中環
    const place = metroExitShortPlace(plan.place);
    const vars = { line: plan.line?.name || '', place, cost: Number(plan.cost || 0).toLocaleString() };
    const title = {
      open: () => metroExitSignText('metro.exit.titleOpen', '「{line}」由呢度開出區外：{place}', vars),
      draft: () => metroExitSignText('metro.exit.titleDraft', '撳一下：畫緊嘅綫開出區外，{place}（區外路軌 ${cost}）', vars),
      line: () => metroExitSignText('metro.exit.titleLine', '撳一下：「{line}」開出區外，{place}（區外路軌 ${cost}）', vars),
      move: () => metroExitSignText('metro.exit.titleMove', '撳一下：「{line}」改由呢度開出區外，{place}（區外路軌 ${cost}）', vars),
      none: () => metroExitSignText('metro.exit.titleNone', '出區口：{place}。用路軌將地鐵站駁到呢度，再撳呢個 icon。', vars),
    }[plan.kind]();
    return {
      key: `metro:${exit.row}:${exit.col}:${exit.side}`, mode: 'metro', exit, kind: plan.kind, title,
      label: place,
      color: plan.kind === 'open' ? plan.line.color : '',
    };
  });
}

// Where an icon's leader points: its tile - or, on a road out of the district (the tram's, the light
// rail's street track), the top of the road's own green 往XX sign there (region-connections.js), so the
// icon sits on the sign rather than over it.
function getMetroExitSignAnchor(scene, exit, rect) {
  const sign = (scene.regionConnectionSigns || []).find((s) => s.visible && s.regionConnection?.side === exit.side
    && (s.regionConnection.tiles || []).some(([r, c]) => r === exit.row && c === exit.col));
  if (!sign || typeof mapCameraOrigin !== 'function') return getBusStopSignScreenPoint(scene, exit, rect);
  const camera = scene.cameras.main;
  const origin = mapCameraOrigin(camera);
  // (the plate is 58 high about its middle)
  const wx = sign.x, wy = sign.y - 30;
  return {
    x: rect.left + ((camera.x || 0) + origin.x + (wx - camera.scrollX - origin.x) * camera.zoom) * rect.width / scene.scale.width,
    y: rect.top + ((camera.y || 0) + origin.y + (wy - camera.scrollY - origin.y) * camera.zoom) * rect.height / scene.scale.height,
  };
}

function clearMetroExitSigns(state) {
  state?.metroExitSigns?.root.remove();
  if (state) state.metroExitSigns = null;
}

function createMetroExitSignOverlay(state) {
  const root = document.createElement('div');
  root.id = 'metro-exit-signs';
  root.addEventListener('pointerdown', (event) => event.stopPropagation());
  root.addEventListener('pointerup', (event) => event.stopPropagation());
  root.addEventListener('dblclick', (event) => event.stopPropagation());
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-exit]');
    if (!button) return;
    event.stopPropagation();
    const site = state.metroExitSigns?.sites.find((s) => s.key === button.dataset.exit);
    if (site?.mode === 'metro') {
      if (typeof connectMetroLineAtExit === 'function') connectMetroLineAtExit(site.exit);
    } else if (site && typeof connectStreetRailLineAtExit === 'function') connectStreetRailLineAtExit(site.mode, site.exit);
    const signs = state.metroExitSigns;
    if (signs) signs.nextRefresh = -Infinity;
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    if (typeof refreshTransportUi === 'function') refreshTransportUi();
  });
  document.body.appendChild(root);
  state.metroExitSigns = { root, entries: new Map(), sites: [], nextRefresh: -Infinity, viewKey: '' };
  return state.metroExitSigns;
}

// Each frame in Transport Mode after the station signs: the exits again as the track or the lines
// change (four times a second at most), placed again as the camera moves.
function updateMetroExitSigns(scene, state, time) {
  if (typeof document === 'undefined') return;
  const visible = typeof isTransportModeActive !== 'undefined' && isTransportModeActive
    && (typeof areBusStopSignsVisible !== 'function' || areBusStopSignsVisible())
    && !(typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode)
    && typeof getTransportExpansionState === 'function' && Boolean(getTransportExpansionState())
    && scene.cameras.main.zoom >= METRO_EXIT_SIGN.zoomMin
    && scene.sys?.isVisible() !== false;
  if (!visible) { clearMetroExitSigns(state); return; }
  const signs = state.metroExitSigns || createMetroExitSignOverlay(state);
  const refresh = time >= signs.nextRefresh;
  if (refresh) {
    signs.sites = listMetroExitSignSites();
    signs.nextRefresh = time + METRO_EXIT_SIGN.refreshMs;
  }
  signs.root.hidden = signs.sites.length === 0;
  if (!signs.sites.length) {
    for (const entry of signs.entries.values()) entry.element.remove();
    signs.entries.clear();
    return;
  }
  const camera = scene.cameras.main;
  const rect = scene.game.canvas.getBoundingClientRect();
  // (a phone's icons are bigger: measured again when the profile changes)
  const touch = typeof isTouchUiProfile === 'function' && isTouchUiProfile();
  const viewKey = [camera.scrollX, camera.scrollY, camera.zoom, mapRotation, rect.left, rect.top, rect.width, rect.height, scene.offsetX, scene.offsetY, touch].join(':');
  if (!refresh && signs.viewKey === viewKey) return;
  signs.viewKey = viewKey;
  const viewport = typeof getBusStopSignViewport === 'function' ? getBusStopSignViewport(rect) : rect;
  const liveKeys = new Set();
  // (two systems' exits on one tile: the second's icon over the first's)
  const stacked = new Map();
  for (const site of signs.sites) {
    const tileKey = `${site.exit.row}:${site.exit.col}`;
    const stack = stacked.get(tileKey) || 0;
    stacked.set(tileKey, stack + 1);
    const point = getMetroExitSignAnchor(scene, site.exit, rect);
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) continue;
    liveKeys.add(site.key);
    let entry = signs.entries.get(site.key);
    if (!entry) {
      const element = document.createElement('div');
      element.className = 'metro-exit-sign';
      const leader = document.createElement('i');
      leader.className = 'metro-exit-sign-leader';
      leader.setAttribute('aria-hidden', 'true');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'metro-exit-sign-button';
      button.dataset.exit = site.key;
      element.append(leader, button);
      signs.root.appendChild(element);
      entry = { element, leader, button, signature: '' };
      signs.entries.set(site.key, entry);
    }
    const signature = JSON.stringify([site.kind, site.label, site.title, site.color, touch]);
    if (entry.signature !== signature) {
      entry.element.dataset.state = site.kind;
      entry.element.dataset.mode = site.mode || 'metro';
      entry.element.style.setProperty('--metro-exit-bg', site.color || '');
      entry.button.innerHTML = `${METRO_EXIT_SIGN_ICONS[site.mode] || METRO_EXIT_SIGN_ICON}<span>${metroExitSignEscape(site.label)}</span>`;
      entry.button.title = site.title;
      entry.button.setAttribute('aria-label', site.title);
      entry.signature = signature;
      entry.width = 0;
    }
    if (!entry.width) { entry.width = entry.button.offsetWidth || 72; entry.height = entry.button.offsetHeight || METRO_EXIT_SIGN.iconPx; }
    const w = entry.width; const h = entry.height;
    // over its tile, its leader down to it
    const left = Math.max(viewport.left, Math.min(viewport.right - w, point.x - w / 2));
    const top = Math.max(viewport.top, Math.min(viewport.bottom - h, point.y - h - 16 - stack * (h + 6)));
    entry.element.style.left = `${left}px`;
    entry.element.style.top = `${top}px`;
    const dx = point.x - left - w / 2; const dy = point.y - top - h;
    entry.leader.style.left = `${w / 2 - 1}px`;
    entry.leader.style.top = `${h}px`;
    entry.leader.style.height = `${Math.max(0, Math.hypot(dx, dy))}px`;
    entry.leader.style.transform = `rotate(${Math.atan2(dy, dx) - Math.PI / 2}rad)`;
  }
  for (const [key, entry] of signs.entries) if (!liveKeys.has(key)) { entry.element.remove(); signs.entries.delete(key); }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { METRO_EXIT_SIGN, METRO_EXIT_SIGN_ICON, METRO_EXIT_SIGN_ICONS };
}
