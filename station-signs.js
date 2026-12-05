// ── Station signs: 電車站, 地鐵站, 碼頭, 輕鐵站 ─────────────────────────────────────────
//
// Norton 2026-12-05 (docs/station-signs.md), as the bus stop signs (transport-visuals.js): screen-space
// boards over the map in Transport Mode from zoom 1.0, each with a leader to its station; a click
// renames it, or picks it while that kind's line tool is out. Each kind wears its real sign:
//   電車站  - the tram stop's: white over tram green, its two codes (13E 東行 / 14W 西行), the tram
//   地鐵站  - the platform wall's mosaic in the station's own colour, its name in bold 黑體
//   碼頭    - an old pier's name plaque (皇后碼頭): brush 楷書 on off-white, its sailings hung below
//   輕鐵站  - the platform board: navy, the yellow LRV, 明體; the route numbers on a vermilion band
// Names: transit-station-names.js (a station is its place's until renamed). Signs are bilingual
// Chinese over English as the real ones, whatever the game's language.

const STATION_SIGN_SIZE = Object.freeze({
  tram: { w: 120, h: 98 },
  metro: { w: 124, h: 58 },     // the mosaic; the lines' colours under it
  lightRail: { w: 156, h: 48 },
  ferry: { w: 132, h: 40 },     // the plaque; its sailings under it
});

// The wall colours of real MTR stations. The first nine are sampled from Norton's mosaic reference
// (2026-12-05), the rest from Wikipedia's words (太子 light purple, 灣仔 chartreuse ...).
const METRO_STATION_MOSAIC_COLORS = Object.freeze({
  佐敦: ['#164637', 'Jordan'],
  金鐘: ['#5187a8', 'Admiralty'],
  鑽石山: ['#2b2b2b', 'Diamond Hill'],
  尖沙咀: ['#cfab03', 'Tsim Sha Tsui'],
  中環: ['#a62c1a', 'Central'],
  長沙灣: ['#a08365', 'Cheung Sha Wan'],
  大窩口: ['#55673a', 'Tai Wo Hau'],
  油麻地: ['#a7a7a7', 'Yau Ma Tei'],
  柴灣: ['#2d4022', 'Chai Wan'],
  太子: ['#82689f', 'Prince Edward'],
  旺角: ['#b8282a', 'Mong Kok'],
  深水埗: ['#1e4d2b', 'Sham Shui Po'],
  灣仔: ['#a3b51f', 'Wan Chai'],
  銅鑼灣: ['#6a3d8c', 'Causeway Bay'],
  天后: ['#e8692a', 'Tin Hau'],
  鰂魚涌: ['#1f7a78', 'Quarry Bay'],
  炮台山: ['#23472f', 'Fortress Hill'],
});

// A station of no real colour wears one of these (fixed by its id).
const METRO_MOSAIC_PALETTE = Object.freeze(['#164637', '#5187a8', '#2b2b2b', '#cfab03', '#a62c1a', '#a08365',
  '#55673a', '#a7a7a7', '#82689f', '#b8282a', '#a3b51f', '#6a3d8c', '#e8692a', '#1f7a78']);

const TRAM_SIGN_DIRECTIONS = Object.freeze({
  e: ['東行', 'Eastbound'], w: ['西行', 'Westbound'], s: ['南行', 'Southbound'], n: ['北行', 'Northbound'],
});

const STATION_SIGN_LINE_TOOLS = Object.freeze({ metro: 'metro-line', tram: 'tram-line', lightRail: 'light-rail-line', ferry: 'ferry-route' });

function stationSignHash(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Pure: a metro station's mosaic colour - its real station's (by its Chinese or English name, a
// （北） and the like aside), else one of the palette's by its id.
function getMetroStationMosaicColor(name, id) {
  const bare = String(name || '').replace(/[（(][^）)]*[）)]\s*$/, '').trim();
  if (METRO_STATION_MOSAIC_COLORS[bare]) return METRO_STATION_MOSAIC_COLORS[bare][0];
  const lower = bare.toLowerCase();
  const byEnglish = Object.values(METRO_STATION_MOSAIC_COLORS).find(([, en]) => en.toLowerCase() === lower);
  if (byEnglish) return byEnglish[0];
  return METRO_MOSAIC_PALETTE[stationSignHash(id) % METRO_MOSAIC_PALETTE.length];
}

function stationSignRgb(hex) {
  const n = Number.parseInt(String(hex).replace('#', ''), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Pure: white lettering on a dark wall, black on a light one (as 尖沙咀, 長沙灣, 油麻地).
function getMosaicTextColor(hex) {
  const [r, g, b] = stationSignRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 130 ? '#ffffff' : '#111111';
}

// The mosaic itself: small square tiles (about 1/36 of the wall across, as the reference), each a
// shade of its own, in pale grout. Drawn once per colour and size.
const metroMosaicCache = new Map();
function getMetroMosaicDataUrl(hex, width, height) {
  const ratio = Math.min(2, Math.max(1, Math.round((typeof window !== 'undefined' && window.devicePixelRatio) || 1)));
  const key = `${hex}:${width}x${height}@${ratio}`;
  if (metroMosaicCache.has(key)) return metroMosaicCache.get(key);
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = width * ratio; canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const [r, g, b] = stationSignRgb(hex);
  const grout = [r, g, b].map((v) => Math.round(v * 0.72 + 128 * 0.28));
  ctx.fillStyle = `rgb(${grout.join(',')})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let seed = stationSignHash(hex) || 1;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 10000) / 10000; };
  const tile = 3.5 * ratio;
  const gap = Math.max(1, Math.round(0.5 * ratio));
  for (let y = 0; y < canvas.height; y += tile) {
    for (let x = 0; x < canvas.width; x += tile) {
      const shade = 0.86 + random() * 0.26;
      const warm = (random() - 0.5) * 6;
      ctx.fillStyle = `rgb(${[r + warm, g, b - warm].map((v) => Math.max(0, Math.min(255, Math.round(v * shade)))).join(',')})`;
      ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(tile) - gap, Math.ceil(tile) - gap);
    }
  }
  const url = canvas.toDataURL('image/png');
  metroMosaicCache.set(key, url);
  return url;
}

// The tram stop's pictogram: the tram head-on in a white disc, its pole up to the wire, a smile under.
const TRAM_SIGN_PICTOGRAM = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#fff"/>'
  + '<path d="M20 9 L26 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<rect x="12.5" y="8.5" width="15" height="23" rx="3.4" fill="currentColor"/>'
  + '<g fill="#fff"><rect x="14.4" y="11.2" width="3" height="4" rx=".6"/><rect x="18.5" y="11.2" width="3" height="4" rx=".6"/><rect x="22.6" y="11.2" width="3" height="4" rx=".6"/>'
  + '<rect x="18" y="17.2" width="4" height="1.5" rx=".4"/>'
  + '<rect x="14.4" y="20" width="3" height="4.4" rx=".6"/><rect x="18.5" y="20" width="3" height="4.4" rx=".6"/><rect x="22.6" y="20" width="3" height="4.4" rx=".6"/>'
  + '<circle cx="20" cy="27.6" r="1"/></g>'
  + '<path d="M8.5 31.5 Q20 39.5 31.5 31.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

// The light rail's LRV head-on, yellow, as on the platform boards.
const LIGHT_RAIL_SIGN_ICON = '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x=".5" y=".5" width="17" height="17" rx="3" fill="#f2c230"/>'
  + '<path d="M6 3.2 L9 1.6 L12 3.2" fill="none" stroke="#1d1f33" stroke-width=".9"/>'
  + '<rect x="4" y="3.6" width="10" height="11.2" rx="2" fill="#1d1f33"/><rect x="5.2" y="5" width="7.6" height="4.6" rx=".8" fill="#f2c230"/>'
  + '<rect x="6.4" y="10.6" width="5.2" height="1" fill="#f2c230"/><circle cx="6" cy="13" r=".7" fill="#f2c230"/><circle cx="12" cy="13" r=".7" fill="#f2c230"/></svg>';

function stationSignEscape(value) {
  if (typeof transportEscapeHtml === 'function') return transportEscapeHtml(value);
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// The sign's two lines: Chinese over English while the name is its place's; the player's name alone.
function getStationSignNames(kind, station) {
  const auto = typeof getTransitStationAutoName === 'function' ? getTransitStationAutoName(kind, station) : null;
  if (auto) return { zh: auto.zh, en: auto.en };
  return { zh: String(station.name || ''), en: '' };
}

function getStationSignDraftIds(kind) {
  const fromDraft = (draft, lines, key) => {
    if (!draft) return [];
    if (draft.lineId) return lines.find((l) => l.id === draft.lineId)?.[key] || [];
    const first = draft.firstStationId || draft.firstStopId;
    return first ? [first] : (draft.stationIds || []);
  };
  if (kind === 'metro' && typeof metroLineDraft !== 'undefined') return fromDraft(metroLineDraft, getMetroState().lines, 'stationIds');
  if (kind === 'tram' && typeof tramLineDraft !== 'undefined') return fromDraft(tramLineDraft, getTramState().lines, 'stopIds');
  if (kind === 'lightRail' && typeof lightRailLineDraft !== 'undefined') return fromDraft(lightRailLineDraft, getLightRailState().lines, 'stationIds');
  if (kind === 'ferry' && typeof ferryRouteDraft !== 'undefined' && ferryRouteDraft) return [ferryRouteDraft];
  return [];
}

function isStationSignPicking(kind) {
  return typeof selectedTool !== 'undefined' && selectedTool === STATION_SIGN_LINE_TOOLS[kind];
}

// A sign as wide as its name needs (as the real boards are made to their names), within bounds.
function getStationSignWidth(kind, names, extras = []) {
  const zh = Array.from(String(names.zh || '')).length;
  const en = String(names.en || '').length;
  const base = STATION_SIGN_SIZE[kind].w;
  const clamp = (w, max) => Math.round(Math.max(base, Math.min(max, w)));
  if (kind === 'tram') return clamp(zh * 15 + 18, 190);
  if (kind === 'metro') return clamp(Math.max(zh * 23 + 22, en * 5.6 + 18), 230);
  if (kind === 'lightRail') return clamp(48 + zh * 15.5 + (en ? 6 + en * 5 : 0), 280);
  return clamp(Math.max(zh * 24 + 22, ...extras.map((text) => (Array.from(String(text)).length + 2) * 11.5 + 20)), 250);
}

// Everything a sign shows, with its size: one entry per station of each kind.
function listStationSignSites() {
  const sites = [];
  const kinds = typeof TRANSIT_STATION_KINDS !== 'undefined' ? TRANSIT_STATION_KINDS : ['metro', 'tram', 'lightRail', 'ferry'];
  const tramCodes = typeof computeTramStopCodes === 'function' && typeof getTramState === 'function'
    ? computeTramStopCodes(getTramState().stops || []) : new Map();
  kinds.forEach((kind) => {
    const stations = typeof getTransitStations === 'function' ? getTransitStations(kind) : [];
    stations.forEach((station) => {
      const anchor = typeof getTransitStationAnchor === 'function' ? getTransitStationAnchor(kind, station) : station;
      const site = { kind, station, anchor, key: `${kind}:${station.id}`, ...STATION_SIGN_SIZE[kind] };
      if (kind === 'tram') site.codes = tramCodes.get(station.id) || null;
      if (kind === 'metro') {
        site.lineColors = getMetroState().lines.filter((l) => l.stationIds.includes(station.id)).map((l) => l.color);
        if (site.lineColors.length) site.h += 10;
      }
      if (kind === 'lightRail') {
        site.routes = getLightRailState().lines.filter((l) => l.stationIds.includes(station.id))
          .map((l) => l.routeNumber || l.name).sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }));
      }
      if (kind === 'ferry') {
        site.sailings = getFerrySignSailings(station);
        site.w = getStationSignWidth(kind, getStationSignNames(kind, station), site.sailings);
        site.h += site.sailings.length ? 2 + 21 * site.sailings.length : 0;
        if (typeof getCurrentLanguage === 'function' && getCurrentLanguage() === 'en') site.h += 9;
      }
      if (kind !== 'ferry') site.w = getStationSignWidth(kind, getStationSignNames(kind, station));
      sites.push(site);
    });
  });
  return sites;
}

// "往 尖沙咀碼頭": where each route from a pier sails, the far end off the map by its district.
// Two at most, then "+n".
function getFerrySignSailings(pier) {
  if (typeof getFerryState !== 'function') return [];
  const state = getFerryState();
  const ends = [];
  state.routes.filter((r) => r.pierIds.includes(pier.id)).forEach((route) => {
    const index = route.pierIds[0] === pier.id ? 1 : 0;
    let name = '';
    if (index === 1 && route.offMap) {
      name = typeof getRegionDestinationName === 'function' ? getRegionDestinationName(route.offMap.destination) : route.offMap.destination;
    } else {
      const other = state.piers.find((p) => p.id === route.pierIds[index]);
      name = other ? getStationSignNames('ferry', other).zh : '';
    }
    if (name && !ends.includes(name)) ends.push(name);
  });
  return ends.length > 2 ? [ends[0], `${ends[1]} +${ends.length - 2}`] : ends;
}

function renderStationSign(site) {
  const escape = stationSignEscape;
  const { kind, station } = site;
  const names = getStationSignNames(kind, station);
  const zh = escape(names.zh); const en = escape(names.en);
  if (kind === 'tram') {
    const half = (part) => {
      if (!part) return '<span class="tram-sign-dir"></span>';
      const [dirZh, dirEn] = TRAM_SIGN_DIRECTIONS[part.dir] || ['', ''];
      return `<span class="tram-sign-dir"><b>${escape(part.code)}</b><small>${dirZh}<br>${dirEn}</small></span>`;
    };
    return `<span class="tram-sign-name"><strong>${zh}</strong>${en ? `<small>${en}</small>` : ''}</span>`
      + `<span class="tram-sign-green">${half(site.codes?.forward)}<i class="tram-sign-pictogram">${TRAM_SIGN_PICTOGRAM}</i>${half(site.codes?.back)}</span>`;
  }
  if (kind === 'metro') {
    const color = getMetroStationMosaicColor(names.zh || station.name, station.id);
    const mosaic = getMetroMosaicDataUrl(color, site.w, STATION_SIGN_SIZE.metro.h);
    const lines = (site.lineColors || []).map((c) => `<i style="background:${escape(c)}"></i>`).join('');
    return `<span class="metro-sign-wall" style="background-color:${color};${mosaic ? `background-image:url(${mosaic});` : ''}color:${getMosaicTextColor(color)}">`
      + `<strong>${zh}</strong>${en ? `<small>${en}</small>` : ''}</span>`
      + (lines ? `<span class="metro-sign-lines">${lines}</span>` : '');
  }
  if (kind === 'lightRail') {
    const routes = site.routes || [];
    const shown = routes.length > 3 ? [...routes.slice(0, 3), `+${routes.length - 3}`] : routes;
    return `<span class="lrt-sign-board"><i class="lrt-sign-icon">${LIGHT_RAIL_SIGN_ICON}</i><span class="lrt-sign-names"><strong>${zh}</strong>${en ? `<small>${en}</small>` : ''}</span></span>`
      + `<span class="lrt-sign-band">${shown.length ? `<span class="lrt-sign-routes">${shown.map((r) => `<b>${escape(r)}</b>`).join('')}</span>` : ''}</span>`;
  }
  // 碼頭
  const english = typeof getCurrentLanguage === 'function' && getCurrentLanguage() === 'en' ? en : '';
  return `<span class="pier-sign-plaque"><strong>${zh}</strong></span>${english ? `<small class="pier-sign-english">${english}</small>` : ''}`
    + (site.sailings?.length ? `<span class="pier-sign-sailings">${site.sailings.map((s) => `<span>往 ${escape(s)}</span>`).join('')}</span>` : '');
}

function stationSignRenamePrompt(kind) {
  const keys = {
    metro: ['metro.ui.renameStationPrompt', '地鐵站名稱'], tram: ['tram.ui.renameStopPrompt', '電車站名稱'],
    lightRail: ['lightRail.ui.renameStationPrompt', '輕鐵站名稱'], ferry: ['ferry.pier.renamePrompt', '碼頭名稱'],
  };
  const [key, fallback] = keys[kind];
  return typeof t === 'function' ? t(key) : fallback;
}

async function renameStationFromSign(kind, station) {
  if (typeof showTextPromptDialog !== 'function') return;
  const input = await showTextPromptDialog(stationSignRenamePrompt(kind), station.name || '');
  if (input === null) return;
  renameTransitStation(kind, station, input);
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
}

// A click on a sign: its station picked while its kind's line tool is out (as a click on its tile), else
// renamed.
function handleStationSignClick(kind, id) {
  const station = (typeof getTransitStations === 'function' ? getTransitStations(kind) : []).find((s) => s.id === id);
  if (!station) return;
  const scene = typeof activeScene !== 'undefined' ? activeScene : null;
  if (isStationSignPicking(kind) && scene) {
    const handlers = { metro: 'handleMetroLineClick', tram: 'handleTramLineClick', lightRail: 'handleLightRailLineClick', ferry: 'handleFerryRouteClick' };
    const handler = globalThis[handlers[kind]];
    if (typeof handler === 'function') handler(scene, station.row, station.col);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    if (typeof refreshTransportUi === 'function') refreshTransportUi();
    return;
  }
  renameStationFromSign(kind, station).catch((error) => console.warn('[Station sign rename]', error));
}

function clearStationSigns(state) {
  state?.stationSigns?.root.remove();
  if (state) state.stationSigns = null;
}

function createStationSignOverlay(state) {
  const root = document.createElement('div');
  root.id = 'station-signs';
  root.addEventListener('pointerdown', (event) => event.stopPropagation());
  root.addEventListener('pointerup', (event) => event.stopPropagation());
  root.addEventListener('dblclick', (event) => event.stopPropagation());
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-station-id]');
    if (!button) return;
    event.stopPropagation();
    handleStationSignClick(button.dataset.kind, button.dataset.stationId);
  });
  document.body.appendChild(root);
  state.stationSigns = { root, entries: new Map(), sites: [], nextRefresh: -Infinity, viewKey: '' };
  return state.stationSigns;
}

// Each frame after the bus stop signs (their boards are kept clear of): built afresh as stations,
// names or lines change (every 200 ms at most), placed again as the camera moves.
function updateStationSigns(scene, state, time) {
  if (typeof document === 'undefined') return;
  const visible = typeof isTransportModeActive !== 'undefined' && isTransportModeActive
    && (typeof areBusStopSignsVisible !== 'function' || areBusStopSignsVisible())
    && !(typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode)
    && scene.cameras.main.zoom >= TRANSPORT_VISUAL_CONFIG.busStopSignZoomMin
    && scene.sys?.isVisible() !== false;
  if (!visible) { clearStationSigns(state); return; }
  const signs = state.stationSigns || createStationSignOverlay(state);
  const refresh = time >= signs.nextRefresh;
  if (refresh) {
    if (typeof syncTransitStationNames === 'function') syncTransitStationNames();
    signs.sites = listStationSignSites();
    signs.nextRefresh = time + 200;
  }
  signs.root.hidden = signs.sites.length === 0;
  if (!signs.sites.length) {
    for (const entry of signs.entries.values()) entry.element.remove();
    signs.entries.clear();
    return;
  }
  const camera = scene.cameras.main;
  const rect = scene.game.canvas.getBoundingClientRect();
  const mobileLayout = typeof isTouchUiProfile === 'function' && isTouchUiProfile()
    ? document.getElementById('mobile-ui')?.className : '';
  const busLayout = state.busStopSigns?.layoutVersion || 0;
  const viewKey = [camera.scrollX, camera.scrollY, camera.zoom, mapRotation, rect.left, rect.top, rect.width, rect.height, scene.offsetX, scene.offsetY, mobileLayout, busLayout].join(':');
  if (!refresh && signs.viewKey === viewKey) return;
  signs.viewKey = viewKey;
  const viewport = getBusStopSignViewport(rect);
  const boxes = (state.busStopSigns?.boxes || []).slice();
  const liveKeys = new Set();
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : '';
  for (const site of signs.sites) {
    const point = getBusStopSignScreenPoint(scene, site.anchor, rect);
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) continue;
    liveKeys.add(site.key);
    let entry = signs.entries.get(site.key);
    if (!entry) {
      const element = document.createElement('div');
      element.className = 'station-sign';
      element.dataset.kind = site.kind;
      const leader = document.createElement('i');
      leader.className = 'station-sign-leader';
      leader.setAttribute('aria-hidden', 'true');
      const board = document.createElement('button');
      board.type = 'button'; board.className = 'station-sign-board';
      board.dataset.kind = site.kind; board.dataset.stationId = site.station.id;
      element.append(leader, board);
      signs.root.appendChild(element);
      entry = { element, leader, board, signature: '' };
      signs.entries.set(site.key, entry);
    }
    const picking = isStationSignPicking(site.kind);
    const order = picking ? getStationSignDraftIds(site.kind).indexOf(site.station.id) : -1;
    const names = getStationSignNames(site.kind, site.station);
    const signature = JSON.stringify([site.station.name, names, site.codes, site.lineColors, site.routes, site.sailings, site.w, site.h, picking, order, language]);
    if (entry.signature !== signature) {
      entry.element.style.width = `${site.w}px`;
      entry.element.style.height = `${site.h}px`;
      entry.element.style.setProperty('--station-sign-height', `${site.h}px`);
      entry.board.innerHTML = renderStationSign(site) + (order >= 0 ? `<b class="station-sign-order">${order + 1}</b>` : '');
      const name = names.en ? `${names.zh} ${names.en}` : names.zh;
      const hint = picking ? (typeof t === 'function' ? t('transport.stationSigns.pick') : '') : (typeof t === 'function' ? t('transport.stationSigns.rename') : '');
      entry.board.title = `${name}${hint ? `\n${hint}` : ''}`;
      entry.board.setAttribute('aria-label', entry.board.title);
      entry.element.classList.toggle('is-picking', picking);
      entry.element.classList.toggle('is-selected', order >= 0);
      entry.signature = signature;
    }
    // stagger it among the other boards (the bus stops' too), its leader to the station's tile
    const left = Math.max(viewport.left, Math.min(viewport.right - site.w, point.x - site.w / 2));
    let top = viewport.top;
    for (let level = 0; level < 4; level++) {
      top = Math.max(viewport.top, Math.min(viewport.bottom - site.h, point.y - site.h - 12 - level * (site.h + 6)));
      if (!boxes.some((box) => left < box.left + box.width + 2 && left + site.w + 2 > box.left && top < box.top + box.height && top + site.h + 4 > box.top)) break;
    }
    boxes.push({ left, top, width: site.w, height: site.h + 4 });
    entry.element.style.left = `${left}px`;
    entry.element.style.top = `${top}px`;
    const dx = point.x - left - site.w / 2; const dy = point.y - top - site.h;
    entry.leader.style.left = `${site.w / 2 - 1}px`;
    entry.leader.style.height = `${Math.hypot(dx, dy)}px`;
    entry.leader.style.transform = `rotate(${Math.atan2(dy, dx) - Math.PI / 2}rad)`;
  }
  for (const [key, entry] of signs.entries) if (!liveKeys.has(key)) { entry.element.remove(); signs.entries.delete(key); }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STATION_SIGN_SIZE, METRO_STATION_MOSAIC_COLORS, METRO_MOSAIC_PALETTE, getMetroStationMosaicColor, getMosaicTextColor, getStationSignWidth,
    renderStationSign, getStationSignNames,
  };
}
