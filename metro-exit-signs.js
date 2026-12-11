// ── 出區口 icons: where the metro's track runs off the map ───────────────────────────────────
//
// Norton 2026-12-12 (路軌出區地方加個小 icon，好似巴士站咁，click 到; 高架、地鐵、平面都要咁做跨區): in
// Transport Mode, a small icon over each edge tile whose track - on the ground, on a viaduct or in a
// tunnel - leaves the map, with a leader to its tile, as the bus stop and station signs have. A click
// carries a line on off the map there (connectMetroLineAtExit, metro.js): the line being drawn, else
// the line on the track nearest it. The icon wears that line's colour once it runs off there; its
// label is where it goes (往中環), its tooltip what a click would do. Few icons, so at any zoom.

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

// Each exit with what a click would do there (getMetroExitPlan): its label, colour and tooltip.
function listMetroExitSignSites() {
  if (typeof getMetroTrackExits !== 'function' || typeof getMetroExitPlan !== 'function') return [];
  const state = getMetroState();
  return getMetroTrackExits(state).map((exit) => {
    const plan = getMetroExitPlan(exit, state);
    // the far end's own name, short: 往中環
    const place = metroExitShortPlace(plan.place);
    const vars = { line: plan.line?.name || '', place, cost: Number(plan.cost || 0).toLocaleString() };
    const title = {
      open: () => metroExitSignText('metro.exit.titleOpen', '「{line}」由呢度開出區外：{place}', vars),
      draft: () => metroExitSignText('metro.exit.titleDraft', '撳一下：畫緊嘅綫開出區外，{place}（區外路軌 ${cost}）', vars),
      line: () => metroExitSignText('metro.exit.titleLine', '撳一下：「{line}」開出區外，{place}（區外路軌 ${cost}）', vars),
      none: () => metroExitSignText('metro.exit.titleNone', '出區口：{place}。用路軌將地鐵站駁到呢度，再撳呢個 icon。', vars),
    }[plan.kind]();
    return {
      key: `${exit.row}:${exit.col}:${exit.side}`, exit, kind: plan.kind, title,
      label: place,
      color: plan.kind === 'open' ? plan.line.color : '',
    };
  });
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
    const [row, col, side] = button.dataset.exit.split(':');
    if (typeof connectMetroLineAtExit === 'function') connectMetroLineAtExit({ row: Number(row), col: Number(col), side });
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
    && typeof getTransportExpansionState === 'function' && Boolean(getTransportExpansionState()?.metro)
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
  for (const site of signs.sites) {
    const point = getBusStopSignScreenPoint(scene, site.exit, rect);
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
      entry.element.style.setProperty('--metro-exit-bg', site.color || '');
      entry.button.innerHTML = `${METRO_EXIT_SIGN_ICON}<span>${metroExitSignEscape(site.label)}</span>`;
      entry.button.title = site.title;
      entry.button.setAttribute('aria-label', site.title);
      entry.signature = signature;
      entry.width = 0;
    }
    if (!entry.width) { entry.width = entry.button.offsetWidth || 72; entry.height = entry.button.offsetHeight || METRO_EXIT_SIGN.iconPx; }
    const w = entry.width; const h = entry.height;
    // over its tile, its leader down to it
    const left = Math.max(viewport.left, Math.min(viewport.right - w, point.x - w / 2));
    const top = Math.max(viewport.top, Math.min(viewport.bottom - h, point.y - h - 16));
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
  module.exports = { METRO_EXIT_SIGN, METRO_EXIT_SIGN_ICON };
}
