// Opt-in touch shell; the desktop DOM stays in place for live statistics and profile switching.
let mobileBuildSession = null;
let mobileUi = null;
let mobilePage = null;
let mobileCategory = null;
let mobileMode = 'inspect';
let mobileOwner = 0;
let mobileWorldMap = null;
let mobileNudgeOpen = true;
let mobileNative = null;
let mobilePanelHistory = [];
const mobilePageScroll = new Map();
const mobileDynamicPanels = new Map();
// Phase C3: all transport construction is now mobile-supported, so nothing is pending any more.
const MOBILE_PENDING_TRANSPORT_ACTIONS = new Set();
const TOUCH_METRO_TOOLS = Object.freeze(['metro-line', 'metro-station', 'metro-track', 'metro-surface-station']);
const TOUCH_TRAM_TOOLS = Object.freeze(['tram-track', 'tram-stop', 'tram-line']);
const TOUCH_LIGHT_RAIL_TOOLS = Object.freeze(['light-rail-track', 'light-rail-station', 'light-rail-line']);
const TOUCH_FERRY_TOOLS = Object.freeze(['ferry-pier', 'ferry-route']);
function mobileToolCostLabel(tool) {
  return document.querySelector(`#tool-menu [data-tool="${tool}"] .tool-row-cost`)?.textContent || '';
}
const mobileText = (key, values) => t(`mobile.${key}`, values);
const mobileEscape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function mobileIsPortrait() { return window.matchMedia('(orientation: portrait)').matches; }
// Mobile-only: desktop's ticker has no such toggle, so this doesn't mirror a #menu-* checkbox
// the way the other "display" rows do (see mobileRenderPage's 'more' branch).
const MOBILE_TICKER_SETTING_KEY = 'citybuilder.mobileTicker.v1';
function isMobileTickerEnabled() {
  try { return localStorage.getItem(MOBILE_TICKER_SETTING_KEY) !== 'off'; } catch { return true; }
}
function setMobileTickerEnabled(enabled) {
  try { localStorage.setItem(MOBILE_TICKER_SETTING_KEY, enabled ? 'on' : 'off'); } catch {}
}
// #game-container locks page scrolling (touch-action: none) so the browser never sees the
// scroll gesture it normally uses to auto-collapse its own address bar. This nudge scroll is
// the standard workaround for that; it is best-effort (no browser guarantees it) and landscape-
// only, since portrait keeps the mobile top/nav bars that already assume the chrome is visible.
function mobileNudgeBrowserChrome() {
  if (!isTouchUiProfile() || mobileIsPortrait()) return;
  window.scrollTo(0, 1);
}
// The handle is icon-only (☰/✕) now - open.nav already highlights the active page's own icon, so
// the page name only needs to reach assistive tech, via aria-label, not sighted users.
function mobileSetNavToggleLabel(open, label) {
  const toggle = document.getElementById('mobile-nav-toggle');
  if (!toggle) return;
  toggle.textContent = open ? '✕' : '☰';
  toggle.setAttribute('aria-label', label);
}
function mobileGameVisible() {
  return typeof gameReady !== 'undefined' && gameReady && activeScene
    && getComputedStyle(document.getElementById('landing-screen')).display === 'none';
}
function mobileModalOpen() {
  return [...document.querySelectorAll('.sim-dialog')].some((el) => getComputedStyle(el).display !== 'none');
}
function mobileToolLabel(tool) {
  if (tool === 'inspect' || tool === 'bulldoze') return mobileText(tool);
  const button = document.querySelector(`#tool-menu [data-tool="${tool}"]`);
  const label = button?.querySelector('.tool-row-name, .tool-label, [data-i18n]');
  return label?.textContent.trim() || button?.getAttribute('title') || tool;
}
function mobileToolIcon(tool) {
  return document.querySelector(`#tool-menu [data-tool="${tool}"] .tool-row-icon`)?.textContent || (tool.startsWith('zone-') ? '🏘️' : tool === 'road' ? '🛣️' : '🏗️');
}
function mobileCancelBuild() {
  mobileBuildSession?.cancel();
  clearTouchPlacementPreview(typeof activeScene === 'undefined' ? null : activeScene);
}
function mobileInvalidateWorld() {
  mobileOwner++;
  mobileWorldMap = typeof mapData === 'undefined' ? null : mapData;
  mobileCancelBuild();
}
function mobileSelectTool(tool, options = {}) {
  if (!TOUCH_SUPPORTED_TOOLS.includes(tool) && !MOBILE_DIRECT_TAP_TOOLS.includes(tool)) return;
  // another tool puts a typhoon shelter's panel away (it would cover half the map)
  if (tool !== 'typhoon-shelter' && typeof closeTyphoonShelterPanel === 'function' && typeof typhoonShelterSelectedId !== 'undefined' && typhoonShelterSelectedId) closeTyphoonShelterPanel();
  mobileCancelBuild();
  mobileMode = tool;
  // Bus construction belongs to the same Transport Mode as route planning.
  // Other tools return to city mode; closing a panel keeps the map's mode.
  if (typeof setTransportModeActive === 'function') setTransportModeActive(TOUCH_BUS_TOOLS.includes(tool), { explainLocked: false });
  // The desktop selection has no ownership of the draft; this merely keeps profile switching tidy.
  selectedTool = tool;
  // the shelter outline goes with its tool (it is drawn while the tool is in use)
  if (typeof redrawTyphoonShelterPlanning === 'function') redrawTyphoonShelterPlanning();
  mobileClosePanel();
  document.getElementById('inspect-panel').style.display = 'none';
  if (tool === 'inspect') return;
  if (MOBILE_DIRECT_TAP_TOOLS.includes(tool)) { mobileSyncRoutePicker(); return; }
  mobileBuildSession.begin(tool, getTouchToolOptions(tool), mobileOwner);
  // 機場區: what the airport is to have is said first, then its land dragged (airport-estate.js 機場規劃)
  if (tool === 'airfield-estate' && !options.quiet && typeof openAirportEstatePlanDialog === 'function') openAirportEstatePlanDialog();
}

// 地鐵綫／電車綫／渡輪航線: each tap commits straight to the desktop writer (metro.js/tram-
// lines.js/ferry.js), same as a desktop click while the tool is selected - there is no draft to
// preview, so build-session never sees these taps.
function mobileDirectTapHandler(tool) {
  if (tool === 'metro-line') return typeof handleMetroLineClick === 'function' ? handleMetroLineClick : null;
  if (tool === 'tram-line') return typeof handleTramLineClick === 'function' ? handleTramLineClick : null;
  if (tool === 'light-rail-line') return typeof handleLightRailLineClick === 'function' ? handleLightRailLineClick : null;
  if (tool === 'ferry-route') return typeof handleFerryRouteClick === 'function' ? handleFerryRouteClick : null;
  return null;
}
function mobileCancelDirectTapDraft(tool) {
  if (tool === 'metro-line' && typeof metroLineDraft !== 'undefined') metroLineDraft = null;
  if (tool === 'tram-line' && typeof tramLineDraft !== 'undefined') tramLineDraft = null;
  if (tool === 'light-rail-line' && typeof lightRailLineDraft !== 'undefined') lightRailLineDraft = null;
  if (tool === 'ferry-route' && typeof ferryRouteDraft !== 'undefined') ferryRouteDraft = null;
}

async function mobilePromptDistrictNames() {
  const draft = mobileBuildSession.getState();
  if (draft?.tool !== 'district-sign') return;
  const world = mapData;
  const current = () => mapData === world && mobileBuildSession.getState()?.id === draft.id
    && mobileBuildSession.getState()?.owner === draft.owner;
  const count = getDistrictSigns().length + 1;
  const name = await showTextPromptDialog(t('districtSign.namePrompt'), draft.options.name || t('districtSign.defaultName', { count }));
  if (!current() || name === null || !trimDistrictName(name)) return;
  const englishName = await showTextPromptDialog(t('districtSign.englishNamePrompt'), draft.options.englishName || t('districtSign.defaultEnglishName', { count }), { maxLength: 48 });
  if (!current() || englishName === null || !trimDistrictEnglishName(englishName)) return;
  mobileBuildSession.setOptions({ name: trimDistrictName(name), englishName: trimDistrictEnglishName(englishName) });
}

function handleMobileMapTap({ x, y }) {
  if (!isTouchUiProfile() || !mobileGameVisible() || mobileModalOpen()) return;
  if (mobileWorldMap !== mapData) mobileInvalidateWorld();
  const world = mapCameraWorldPoint(activeScene.cameras.main, x, y);
  const tile = screenPointToTile(activeScene, world.x, world.y);
  if (!tile) return;
  if (isTransportRoutePicking()) {
    handleTransportRouteMapClick(tile.row, tile.col);
    return;
  }
  if (mobilePage) return;
  if (mobileMode === 'typhoon-shelter' && typeof typhoonShelterMode !== 'undefined' && typhoonShelterMode === 'entrance') {
    if (typeof handleTyphoonShelterToolClick === 'function') handleTyphoonShelterToolClick(activeScene, tile.row, tile.col);
    mobileUpdateStatus();
    return;
  }
  if (MOBILE_DIRECT_TAP_TOOLS.includes(mobileMode)) {
    mobileDirectTapHandler(mobileMode)?.(activeScene, tile.row, tile.col);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    mobileSyncRoutePicker();
    return;
  }
  if (mobileMode === 'inspect') {
    mobileCancelBuild();
    // a typhoon shelter's water or breakwater opens its panel, as the desktop inspect tool does
    if (typeof inspectTyphoonShelterAt === 'function' && inspectTyphoonShelterAt(activeScene, tile.row, tile.col)) {
      document.getElementById('inspect-panel').style.display = 'none';
      return;
    }
    const sign = areDistrictSignsVisible() && [...getDistrictSigns()].reverse().find((item) => {
      const sprite = activeScene.districtSignSprites?.get(item.id);
      return (item.row === tile.row && item.col === tile.col)
        || (sprite?.visible && Phaser.Geom.Rectangle.Contains(sprite.getBounds(), world.x, world.y));
    });
    if (sign) { editDistrictSign(activeScene, sign).catch((error) => console.warn('[Mobile district sign]', error)); return; }
    lastInspectTile = { ...tile };
    drawInspectHighlight(activeScene, tile.row, tile.col);
    showInspectPanel(activeScene, tile.row, tile.col);
    return;
  }
  const state = mobileBuildSession.getState();
  if (!state) return; // choosing a tool is explicit; dismissing a draft never arms a new one
  mobileBuildSession.select(tile, isTouchRangeDraft(state));
}

function mobileRenderDraft(draft) {
  if (!mobileUi) return;
  // a typhoon shelter's panel hides while its tool drafts, and returns once the draft is done; its
  // outline follows (a cancelled draft or a closed panel must not leave it on the map)
  if (typeof renderTyphoonShelterPanel === 'function') renderTyphoonShelterPanel();
  if (typeof redrawTyphoonShelterPlanning === 'function') redrawTyphoonShelterPlanning();
  const building = !!draft;
  mobileUi.classList.toggle('is-building', building);
  mobileUi.classList.toggle('is-district-sign', draft?.tool === 'district-sign');
  document.getElementById('mobile-build-controls').hidden = !building;
  if (typeof setMetroTouchUndergroundView === 'function') setMetroTouchUndergroundView(draft?.tool === 'bulldoze' && draft.options?.underground === true);
  if (!draft) { clearTouchPlacementPreview(typeof activeScene === 'undefined' ? null : activeScene); return; }
  const plan = draft.plan;
  document.getElementById('mobile-build-name').textContent = draft.tool === 'zone-res' && ['public', 'hos'].includes(draft.options.housingType)
    ? t(`zone.housing.${draft.options.housingType}`) : draft.tool === 'zone-ind' && draft.options.industrialType === 'science'
      ? t('zone.industry.science') : mobileToolLabel(draft.tool);
  const status = document.getElementById('mobile-build-status');
  status.textContent = plan?.reason || (plan?.summary ? mobileText('summary', plan.summary)
    : plan ? mobileText('valid', { count: plan.tiles.length, skipped: plan.skipped || 0 }) : mobileText('tap'));
  if (draft.tool === 'zone-ind' && !draft.start) status.textContent = t(`zone.industryShortTip.${draft.options.industrialType || 'regular'}`);
  if (draft.tool === 'bus-stop' && plan?.eligibleSides?.length && !plan.reason) {
    const catchment = getTransportStopCatchmentUnits({ id: 'mobile-preview', ...draft.start });
    status.textContent = mobileText('stopCoverage', { residents: Math.round(catchment.residents || 0), jobs: Math.round(catchment.destinationUnits || 0) });
  }
  if (draft.tool === 'bus-depot' && plan && !plan.reason) status.textContent = plan.vehicleCount
    ? mobileText(plan.connected ? 'depotInUseConnected' : 'depotInUseDisconnected', { buses: plan.vehicleCount, routes: plan.routeCount })
    : mobileText(plan.connected ? 'depotConnected' : 'depotDisconnected');
  if (draft.tool === 'dezone' && plan?.ok) status.textContent = mobileText('dezoneSummary', { count: plan.tiles.length, buildings: plan.keptBuildings });
  if (draft.tool === 'zone-res' && plan?.ok && plan.estateSummary) status.textContent = plan.estateSummary;
  if (draft.tool === 'power-line' && plan?.ok) status.textContent = mobileText('powerLineSummary', { count: plan.tiles.length, skipped: plan.skipped, trees: plan.clearedTrees });
  if (draft.tool === 'district-sign' && plan?.ok) status.textContent = `${plan.name} · ${plan.englishName}`;
  if (draft.tool === 'metro-track' && plan?.ok) status.textContent = mobileText('metroTrackPreview', { parts: metroTrackSummary(plan.kinds) });
  if (draft.tool === 'light-rail-track' && plan?.ok) status.textContent = mobileText('metroTrackPreview', { parts: lightRailTrackSummary(plan.kinds) });
  if (draft.tool === 'promenade' && plan?.pierToggle) status.textContent = mobileText('pierToggleHint');
  // 機場區: the airport the rectangle makes - runways, terminals, flights - or what stops it (airport-estate.js)
  if (draft.tool === 'airfield-estate' && plan?.airportSummary) status.textContent = plan.airportSummary;
  if (draft.tool === 'harbor' && plan?.portSummary) status.textContent = plan.portSummary;
  if (plan?.option) document.getElementById('mobile-build-name').textContent = t(plan.option.titleKey);
  status.style.color = plan && !plan.ok ? '#8d1f1e' : '#374451';
  document.getElementById('mobile-build-cost').textContent = plan ? formatMoney(plan.cost) : '—';
  const companyFundedTool = TOUCH_BUS_TOOLS.includes(draft.tool) || draft.tool === 'ferry-pier'
    || ['metro-track', 'metro-station', 'metro-surface-station', 'tram-track', 'tram-stop', 'light-rail-track', 'light-rail-station'].includes(draft.tool);
  const funding = document.getElementById('mobile-build-funding');
  funding.hidden = !companyFundedTool;
  if (companyFundedTool) {
    const account = plan?.funding || getTransportConstructionFunds();
    funding.textContent = mobileText(account.payer === 'company' ? 'companyFunding' : 'cityFunding', { balance: formatMoney(account.balance) });
  }
  document.getElementById('mobile-stop-options').hidden = draft.tool !== 'bus-stop';
  const turnable = typeof getTurnableToolType === 'function' ? getTurnableToolType(draft.tool) : null;      // (landmark-facing.js)
  document.getElementById('mobile-depot-options').hidden = draft.tool !== 'bus-depot' && !turnable;
  document.getElementById('mobile-district-options').hidden = draft.tool !== 'district-sign';
  document.getElementById('mobile-metro-height-options').hidden = draft.tool !== 'metro-track';
  document.getElementById('mobile-lrt-height-options').hidden = draft.tool !== 'light-rail-track';
  // the road's 橋款 (road-flyovers.js)
  document.getElementById('mobile-bridge-style-options').hidden = draft.tool !== 'road';
  if (draft.tool === 'road') {
    document.querySelectorAll('[data-mobile-bridge-style]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mobileBridgeStyle === (draft.options.bridge || 'ground')));
    });
  }
  if (draft.tool === 'light-rail-track') {
    document.querySelectorAll('[data-mobile-lrt-height]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mobileLrtHeight === draft.options.height));
    });
  }
  if (draft.tool === 'metro-track') {
    document.querySelectorAll('[data-mobile-metro-height]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mobileMetroHeight === draft.options.height));
    });
  }
  document.getElementById('mobile-shelter-options').hidden = draft.tool !== 'typhoon-shelter';
  if (draft.tool === 'typhoon-shelter') {
    const mode = typeof typhoonShelterMode !== 'undefined' ? typhoonShelterMode : 'basin';
    document.querySelectorAll('[data-mobile-shelter-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mobileShelterMode === mode));
    });
    document.getElementById('mobile-shelter-subtract-options').hidden = mode !== 'basin';
    document.querySelectorAll('[data-mobile-shelter-subtract]').forEach((button) => {
      button.setAttribute('aria-pressed', String((button.dataset.mobileShelterSubtract === 'true') === !!draft.options.subtract));
    });
  }
  const terrainSelect = document.getElementById('mobile-terrain-select');
  terrainSelect.hidden = draft.tool !== 'terrain';
  if (draft.tool === 'terrain') {
    terrainSelect.innerHTML = TERRAIN_OPTIONS.map((opt) => `<option value="${opt.key}" ${opt.key === draft.options.terrainType ? 'selected' : ''}>${opt.emoji} ${mobileEscape(t(opt.titleKey))}</option>`).join('');
  }
  document.getElementById('mobile-restaurant-options').hidden = draft.tool !== 'floating-restaurant';
  const recreation = getTouchRecreationOptions(draft.tool);
  const recreationSelect = document.getElementById('mobile-recreation-select');
  recreationSelect.hidden = !recreation.length;
  if (recreation.length) recreationSelect.innerHTML = recreation.map((option) => `<option value="${option.id}" ${option.id === draft.options.variant ? 'selected' : ''}>${mobileEscape(t(option.titleKey))} · ${option.badge} · ${formatMoney(option.cost)}</option>`).join('');
  document.querySelectorAll('[data-mobile-stop-side]').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(button.dataset.mobileStopSide === draft.options.stopSide));
    const side = plan?.eligibleSides?.[index];
    button.textContent = index === 2 ? mobileText('bothSides') : `${index ? 'B' : 'A'} ${side ? { ul: '↖', ur: '↗', ll: '↙', lr: '↘' }[getBusStopAnchorCorner(side)] : ''}`;
  });
  if (turnable) document.getElementById('mobile-depot-rotate').textContent = `↻ ${t('landmark.turn')} ${getLandmarkFacingArrow(draft.options.facing ?? getTurnableLandmarkPlan(turnable, draft.start?.row, draft.start?.col).facing)}`;
  if (draft.tool === 'bus-depot') document.getElementById('mobile-depot-rotate').textContent = `${mobileText('rotateEntrance')} ${ { ul: '↖', ur: '↗', ll: '↙', lr: '↘' }[getBusDepotVisualCorner(draft.options.depotSide)] }`;
  const confirm = document.getElementById('mobile-confirm');
  confirm.textContent = mobileText(draft.tool === 'bulldoze' ? 'demolish' : draft.tool === 'dezone' ? 'confirmDezone'
    : draft.tool === 'promenade' && plan?.pierToggle ? 'confirmPier' : 'confirm');
  confirm.className = draft.tool === 'bulldoze' ? 'm-danger' : 'm-primary';
  confirm.disabled = !building || !draft.ready || !plan?.ok;
  document.getElementById('mobile-build-step').textContent = mobileText(!draft.start ? 'tapStart' : !draft.ready ? 'tapEnd' : 'ready');
  const isZone = draft.tool.startsWith('zone-');
  // 公屋／居屋 are not zoned by group (always 甲類), so they show no density buttons
  const unclassedHousing = draft.tool === 'zone-res' && ['public', 'hos'].includes(draft.options.housingType);
  document.getElementById('mobile-density').hidden = !isZone || unclassedHousing;
  document.getElementById('mobile-bulldoze-options').hidden = draft.tool !== 'bulldoze';
  // 地底: the bulldozer digs for 地鐵 tunnels, the ground dimmed and the tunnels drawn while it does
  // (the desktop's 地底 button sits in the top bar the phone hides)
  const underground = document.getElementById('mobile-bulldoze-underground');
  underground.hidden = !(draft.tool === 'bulldoze' && (draft.options.underground || (typeof hasMetroTunnelTrack === 'function' && hasMetroTunnelTrack())));
  underground.setAttribute('aria-pressed', String(draft.options.underground === true));
  document.getElementById('mobile-demolition-warning').hidden = draft.tool !== 'bulldoze';
  // 私人／公屋／居屋 for residential zoning (housing-types.js): one compact list beside the densities
  const housingType = draft.tool === 'zone-res' ? (draft.options.housingType || 'private') : 'private';
  const housingSelect = document.getElementById('mobile-housing-select');
  housingSelect.hidden = draft.tool !== 'zone-res';
  if (draft.tool === 'zone-res') {
    // (第 1 章: private homes only, housing-types.js)
    housingSelect.innerHTML = ['private', 'public', 'hos'].map((type) => `<option value="${type}" ${type === housingType ? 'selected' : ''}${typeof isHousingTypeAvailable === 'function' && !isHousingTypeAvailable(type) ? ' disabled' : ''}>${mobileEscape(t(`zone.housing.${type}`))}</option>`).join('');
  }
  const industrialSelect = document.getElementById('mobile-industry-select');
  industrialSelect.hidden = draft.tool !== 'zone-ind';
  if (draft.tool === 'zone-ind') {
    industrialSelect.setAttribute('aria-label', t('zone.industryType'));
    industrialSelect.title = t(`zone.industryTip.${draft.options.industrialType || 'regular'}`);
    industrialSelect.innerHTML = ['regular', 'science'].map((type) => {
      const value = (type === 'science' ? city.demandScienceI : city.demandRegularI) ?? city.demandI ?? 0;
      return `<option value="${type}" ${type === (draft.options.industrialType || 'regular') ? 'selected' : ''}>${mobileEscape(t(`zone.industry.${type}`))} ${value >= 0 ? '+' : ''}${value.toFixed(2)}</option>`;
    }).join('');
  }
  const maxDensity = getDistrictMaxZoneDensity();
  const density = isZone && typeof getHousingZoneDensity === 'function' ? getHousingZoneDensity(draft.options.density, housingType) : draft.options.density;
  // 住宅／商業 read 甲／乙／丙類, 工業 keeps 低／中／高密度
  const grouped = draft.tool === 'zone-res' || draft.tool === 'zone-com';
  document.querySelectorAll('[data-mobile-density]').forEach((button) => {
    const value = Number(button.dataset.mobileDensity);
    button.setAttribute('aria-pressed', String(value === density));
    button.disabled = value > maxDensity;
    const level = { [DENSITY_LOW]: 'low', [DENSITY_MED]: 'medium', [DENSITY_HIGH]: 'high' }[value];
    button.dataset.mobileText = grouped ? `group${level[0].toUpperCase()}${level.slice(1)}` : level;
    button.textContent = mobileText(button.dataset.mobileText);
  });
  document.querySelectorAll('[data-mobile-range]').forEach((button) => {
    button.setAttribute('aria-pressed', String((button.dataset.mobileRange === 'true') === draft.options.range));
  });
  document.getElementById('mobile-nudge').hidden = !draft.start;
  document.getElementById('mobile-nudge-pad').hidden = !mobileNudgeOpen;
  const toggle = document.getElementById('mobile-nudge-toggle');
  toggle.textContent = mobileText(mobileNudgeOpen ? 'hideNudge' : 'showNudge');
  toggle.setAttribute('aria-expanded', String(mobileNudgeOpen));
  const endToggle = document.getElementById('mobile-end-toggle');
  endToggle.textContent = draft.activeEnd === 'end' ? 'B' : 'A';
  endToggle.setAttribute('aria-label', mobileText(draft.activeEnd === 'end' ? 'endB' : 'endA'));
  endToggle.hidden = !isTouchRangeDraft(draft);
  if (activeScene) drawTouchPlacementPreview(activeScene, draft);
}

function mobileClosePanel() {
  mobileReleaseNative();
  mobilePanelHistory = [];
  mobilePage = null;
  document.getElementById('mobile-panel').hidden = true;
  mobileUi?.classList.remove('nav-open');
  document.getElementById('mobile-nav-toggle')?.setAttribute('aria-expanded', 'false');
}
function mobileOpenPage(page, category = null) {
  mobileRememberScroll();
  mobileReleaseNative();
  mobilePanelHistory = category ? [{ page, category: null }] : [];
  mobileCancelBuild();
  if (typeof setTransportModeActive === 'function' && (page === 'transport' || page === 'build')) {
    // (a locked company must not cover this page with its routes window: the page lists it)
    setTransportModeActive(page === 'transport', { explainLocked: false });
  }
  activeScene?.mapTouchInput?.controller.cancelAll('panel');
  document.getElementById('inspect-panel').style.display = 'none';
  mobilePage = page;
  mobileCategory = category;
  mobileUi.classList.remove('nav-open');
  document.getElementById('mobile-nav-toggle').setAttribute('aria-expanded', 'false');
  mobileSetNavToggleLabel(false, mobileText(page));
  mobileRenderPage();
  document.getElementById('mobile-panel-body').scrollTop = mobilePageScroll.get(`${page}/${category || ''}`) || 0;
  mobileUpdateStatus();
}

// Move the existing window, including its listeners and form state. A marker
// returns it to exactly the same DOM position when the mobile panel closes.
function mobileNativeConfig(key) {
  if (mobileDynamicPanels.has(key)) return mobileDynamicPanels.get(key);
  const windows = {
    finance: { id: 'budget-detail', title: 'budget.label', page: 'manage', open: () => { updateHUD(); mobileHostNative('finance'); }, close: () => {} },
    budget: { id: 'budget-window', title: 'budget.windowTitle', page: 'manage', open: openBudgetWindow, close: closeBudgetWindow },
    council: { id: 'legislative-window', title: 'council.windowTitle', page: 'manage', open: openLegislativeWindow, close: closeLegislativeWindow },
    stocks: { id: 'stock-exchange-window', title: 'stockExchange.windowTitle', page: 'manage', open: openStockExchangeWindow, close: closeStockExchangeWindow },
    charts: { id: 'chart-window', title: 'chart.title', page: 'manage', open: openChartWindow, close: closeChartWindow },
    overlay: { id: 'overlay-window', title: OVERLAY_TITLES[activeOverlay] || 'toolCategory.maps', page: 'layers', open: openOverlayWindow, close: closeOverlayWindow },
    jukebox: { id: 'jukebox-window', title: 'jukebox.title', page: 'more', open: openJukebox, close: closeJukebox },
    roads: { id: 'road-tile-set-window', title: 'roadTileSet.windowTitle', page: 'more', open: openRoadTileSetWindow, close: closeRoadTileSetWindow },
  };
  if (key.startsWith('transport-')) {
    const id = key.slice('transport-'.length);
    if (!TRANSPORT_PANEL_IDS.includes(id)) return null;
    return { node: transportPanels.get(id)?.root, title: TRANSPORT_PANEL_META[id].labelKey, page: 'transport',
      open: () => openTransportPanel(id), close: () => closeTransportPanel(id) };
  }
  return windows[key];
}
function mobileRememberScroll() {
  if (mobilePage && !mobileNative) mobilePageScroll.set(`${mobilePage}/${mobileCategory || ''}`, document.getElementById('mobile-panel-body').scrollTop);
}
function mobileReleaseNative() {
  if (!mobileNative) return;
  const { node, marker, config, role } = mobileNative;
  mobileNative = null; // close callbacks may request another mobile navigation
  node.classList.remove('m-native');
  if (role === null) node.removeAttribute('role'); else node.setAttribute('role', role);
  marker.replaceWith(node);
  config.close();
  mobileSyncRoutePicker();
}
function mobileHostNative(key, dynamicConfig = null) {
  if (!mobileUi || !isTouchUiProfile() || !mobileGameVisible()) return;
  if (dynamicConfig) mobileDynamicPanels.set(key, dynamicConfig);
  const config = mobileNativeConfig(key);
  const node = config?.getNode?.() || config?.node || document.getElementById(config?.id);
  if (!node) return;
  if (mobileNative?.key === key) { mobileRenderPanelHeading(); return; }
  mobileRememberScroll();
  const previous = mobilePage ? { page: mobilePage, category: mobileCategory, native: mobileNative?.key,
    scroll: document.getElementById('mobile-panel-body').scrollTop } : { page: config.page, category: null };
  mobilePanelHistory.push(previous);
  mobileReleaseNative();
  mobileCancelBuild();
  activeScene?.mapTouchInput?.controller.cancelAll('panel');
  document.getElementById('inspect-panel').style.display = 'none';
  mobilePage = config.page;
  mobileCategory = null;
  const marker = document.createComment(`mobile:${key}`);
  node.before(marker);
  mobileNative = { key, config, node, marker, role: node.getAttribute('role') };
  node.classList.add('m-native');
  node.removeAttribute('role');
  document.getElementById('mobile-panel-body').replaceChildren(node);
  document.getElementById('mobile-panel-body').scrollTop = 0;
  mobileUi.classList.remove('nav-open');
  document.getElementById('mobile-nav-toggle').setAttribute('aria-expanded', 'false');
  mobileSetNavToggleLabel(false, mobileText(mobilePage));
  document.getElementById('mobile-panel').hidden = false;
  mobileRenderPanelHeading();
  mobileRefreshNativeLayout();
  mobileUpdateStatus();
  document.getElementById('mobile-panel-back').focus({ preventScroll: true });
}
function mobileNativeClosed(key) {
  if (mobileNative?.key === key) mobileBack();
}
function mobileRequestNativeClose(key) {
  if (mobileNative?.key !== key) return false;
  mobileBack();
  return true;
}
function mobileShowNative(key) {
  if (key === 'council' && !isCouncilMeetingUnlocked()) { showToast(t('legislative.windowLocked'), 'warning'); return; }
  if (key.startsWith('transport-') && typeof setTransportModeActive === 'function') setTransportModeActive(true, { explainLocked: false });
  mobileNativeConfig(key)?.open();
}
function mobileBack() {
  const previous = mobilePanelHistory.pop();
  if (!previous) { mobileClosePanel(); return; }
  const history = [...mobilePanelHistory];
  mobileReleaseNative();
  mobilePage = null;
  if (previous.native) mobileShowNative(previous.native);
  else mobileOpenPage(previous.page, previous.category);
  mobilePanelHistory = history;
  document.getElementById('mobile-panel-body').scrollTop = previous.scroll || mobilePageScroll.get(`${previous.page}/${previous.category || ''}`) || 0;
  mobileRenderPanelHeading();
}
function mobileRenderPanelHeading() {
  document.getElementById('mobile-panel-title').textContent = mobileNative ? (mobileNative.config.getTitle?.() || t(mobileNative.key === 'overlay' ? OVERLAY_TITLES[activeOverlay] || 'toolCategory.maps' : mobileNative.config.title))
    : mobileCategory ? document.querySelector(`[data-tool-category="${mobileCategory}"] .tool-category-title`)?.textContent || mobileText(mobilePage)
      : mobileText(mobilePage === 'manage' ? 'overview' : mobilePage);
  document.getElementById('mobile-panel-back').hidden = !mobilePanelHistory.length;
  document.querySelectorAll('[data-mobile-page]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mobilePage === mobilePage)));
}
function mobileRefreshNativeLayout() {
  if (mobileNative?.key === 'charts') updateChartWindow(true);
  if (mobileNative?.key === 'overlay') { updateMiniMap(); resetMapView(); }
}
function mobileSyncRoutePicker() {
  if (!mobileUi) return;
  const busPicking = isTouchUiProfile() && mobileNative?.key === 'transport-routes' && isTransportRoutePicking();
  const directTap = isTouchUiProfile() && !mobilePage && !mobileNative && MOBILE_DIRECT_TAP_TOOLS.includes(mobileMode);
  const entranceMode = isTouchUiProfile() && !mobilePage && !mobileNative && mobileMode === 'typhoon-shelter'
    && typeof typhoonShelterMode !== 'undefined' && typhoonShelterMode === 'entrance';
  const picking = busPicking || directTap || entranceMode;
  mobileUi.classList.toggle('is-picking-route', !!picking);
  const picker = document.getElementById('mobile-route-picker');
  picker.hidden = !picking;
  if (!picking) return;
  document.getElementById('mobile-route-picker-status').textContent = busPicking
    ? mobileText('pickRouteStops', { count: transportUiState.editor.stopIds.length })
    : entranceMode ? mobileText('tapEntrance') : mobileText('tapLineStops');
  document.getElementById('mobile-route-picker-done').textContent = mobileText(busPicking ? 'donePicking' : directTap ? 'cancelLine' : 'doneEntrances');
}
function mobileHostVehicleTracker(tracker) {
  if (!tracker) return;
  const { key, type, targetId } = tracker;
  mobileHostNative(`tracker:${key}`, {
    page: 'transport', getNode: () => vehicleTrackerManager.trackers.get(key)?.root,
    getTitle: () => vehicleTrackerManager.trackers.get(key)?.root.querySelector('[data-vehicle-tracker-title]')?.textContent,
    open: () => openVehicleTrackingWindow(type, targetId), close: () => closeVehicleTrackingWindow(key),
  });
}
function mobileAdaptTransportPanel(root) {
  if (!isTouchUiProfile()) return;
  root.querySelectorAll('[data-transport-action]').forEach((button) => {
    if (!mobileIsPendingTransportAction(button.dataset.transportAction, button.dataset.tool)) return;
    button.disabled = true;
    button.title = mobileText('futureTools');
  });
}
function mobileIsPendingTransportAction(action, tool) {
  return MOBILE_PENDING_TRANSPORT_ACTIONS.has(action) && !(action === 'select-tool' && TOUCH_BUS_TOOLS.includes(tool));
}
function mobileSetupOverlayGestures() {
  const viewport = document.getElementById('overlay-win-body');
  const pointers = new Map();
  const measure = () => {
    const points = [...pointers.values()];
    const [a, b = a] = points;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  viewport.addEventListener('pointerdown', (event) => {
    if (!isTouchUiProfile() || event.target.closest('button') || event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    viewport.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!isTouchUiProfile() || !pointers.has(event.pointerId)) return;
    const before = measure();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = measure();
    mapViewPanX += after.x - before.x; mapViewPanY += after.y - before.y;
    if (before.distance > 0 && after.distance > 0) {
      const rect = viewport.getBoundingClientRect();
      _zoomAtPoint(after.x - rect.left, after.y - rect.top, after.distance / before.distance);
    } else _applyCanvasTransform();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => viewport.addEventListener(type, (event) => pointers.delete(event.pointerId)));
  document.addEventListener('uiprofilechange', () => pointers.clear());
}
function mobileRow(action, title, detail = '', icon = '', tail = '') {
  return `<button type="button" class="m-row" ${action}><span aria-hidden="true">${icon}</span><span class="m-row-text"><strong>${mobileEscape(title)}</strong>${detail ? `<small>${mobileEscape(detail)}</small>` : ''}</span><span class="m-cost">${mobileEscape(tail)}</span></button>`;
}
function mobileRenderPage() {
  if (!mobilePage) return;
  mobileRenderPanelHeading();
  if (mobileNative) return;
  const panel = document.getElementById('mobile-panel');
  const body = document.getElementById('mobile-panel-body');
  panel.hidden = false;
  if (mobilePage === 'build') {
    const categories = [...document.querySelectorAll('#tool-menu [data-tool-category]')]
      .filter((button) => ['roads', 'zones', 'power', 'services', 'parks', 'landmarks', 'terrain', 'marine', 'transport', 'maps'].includes(button.dataset.toolCategory));
    const intro = `<div class="m-shortcuts"><button type="button" data-mobile-tool="inspect">🔍 ${mobileText('inspect')}</button><button type="button" data-mobile-tool="bulldoze">🚜 ${mobileText('bulldoze')}</button></div>`;
    if (!mobileCategory) {
      body.innerHTML = intro + `<div class="m-categories">${categories.map((button) => `<button type="button" class="m-category" data-mobile-category="${button.dataset.toolCategory}"><span aria-hidden="true">${button.querySelector('.tool-category-icon').textContent}</span><strong>${mobileEscape(button.querySelector('.tool-category-title').textContent)}</strong></button>`).join('')}</div><p>${mobileText('toolInfo')}</p>`;
    } else {
      const tools = TOUCH_SUPPORTED_TOOLS.filter((tool) => tool !== 'inspect' && tool !== 'bulldoze' && (document.querySelector(`#tool-menu [data-tool="${tool}"]`)?.closest('[data-tool-panel]')?.dataset.toolPanel || getToolCategoryForTool(tool)) === mobileCategory)
        // (the old airport's tools, and the airport's own parts outside the sandbox, the 機場區 until it is unlocked: tool-menu.js)
        .filter((tool) => !(typeof isAirportToolHiddenNow === 'function' && isAirportToolHiddenNow(tool)));
      body.innerHTML = intro + `<div class="m-list">${tools.map((tool) => {
        const type = TOUCH_BUILDING_TYPES[tool];
        const lock = type ? getInfraPlacementLock(type) : { unlocked: true };
        const detail = lock.unlocked ? '' : describeSpecialBuildingLockReason(lock);
        const cost = tool === 'harbor' ? `${formatMoney(PORT_ESTATE_MIN_COST)}+` : type ? formatMoney(INFRA_COSTS[type]) : tool === 'road' ? `${formatMoney(COST_ROAD)} / ▧`
          : tool === 'bus-stop' ? formatMoney(COST_BUS_STOP) : tool === 'bus-depot' ? formatMoney(COST_BUS_DEPOT)
            : tool === 'dezone' ? t('toolRow.free') : tool === 'tree' ? formatMoney(COST_TREE)
              : tool === 'power-line' ? formatMoney(COST_POWER_LINE) : tool === 'district-sign' ? formatMoney(DISTRICT_SIGN_COST)
                : tool === 'airfield-estate' && typeof AIRPORT_ESTATE_LEVELS !== 'undefined' ? `${formatMoney(AIRPORT_ESTATE_LEVELS[0].cost)}+`
                : getTouchRecreationOptions(tool).length ? mobileText('chooseStyle') : '';
        return mobileRow(`data-mobile-tool="${tool}" ${!lock.unlocked ? 'aria-disabled="true"' : ''}`, mobileToolLabel(tool), detail, mobileToolIcon(tool), lock.unlocked ? cost : '🔒');
      }).join('')}</div><p>${mobileText('futureTools')}</p>`;
    }
  } else if (mobilePage === 'more') {
    const rows = [['save', 'save', '💾'], ['save-as', 'saveAs', '💾'], ['load-game', 'load', '📂'], ['export-save', 'export', '↗'], ['import-save', 'import', '↙'], ['main-menu', 'mainMenu', '🏠']];
    const dialogs = [['open-medal-cabinet', 'menu.medalCabinet', '🏵'], ['open-forum-history', 'menu.openForum', '💬'], ['open-festival-calendar', 'menu.festivalCalendar', '🗓️'], ['open-ai-news-settings', 'menu.aiNews', '📰'], ['show-help', 'menu.help', '❔'], ['show-about', 'menu.about', 'ℹ️']];
    updateSettingsMenu();
    // (the display rows read their labels from the desktop menu: 夜晚亮度 shows its level in this language)
    if (typeof updateViewMenu === 'function') updateViewMenu();
    body.innerHTML = `<h3>${mobileText('file')}</h3><div class="m-list">${rows.map(([action, key, icon]) => mobileRow(`data-mobile-menu="${action}"`, mobileText(key), '', icon)).join('')}${mobileRow('data-mobile-action="rename"', mobileText('rename'), '', '✏️')}</div>
      <h3>${mobileText('settings')}</h3><div class="m-list">${mobileRow('data-mobile-native="jukebox"', t('jukebox.title'), '', '🎵')}${mobileRow('data-mobile-native="roads"', t('roadTileSet.windowTitle'), '', '🛣️')}${dialogs.map(([action, key, icon]) => mobileRow(`data-mobile-dialog="${action}"`, document.querySelector(`[data-menu-action="${action}"]`)?.textContent || t(key), '', icon)).join('')}</div>
      <h3>${mobileText('display')}</h3>
      <label>${t('menu.graphicsQuality')} <select data-mobile-graphics-quality>${GRAPHICS_QUALITY_ORDER.map(level => `<option value="${level}" ${getGraphicsQuality() === level ? 'selected' : ''}>${t(`menu.graphicsQuality.${level}`)}</option>`).join('')}</select></label>
      <div class="m-list">${['district-signs', 'bus-stop-signs', 'night-brightness', 'auto-replace-plants', 'festivals', 'transport-expansion', 'attract-mode'].map((key) => {
        const source = document.getElementById(`menu-${key}`);
        return source && source.style.display !== 'none' ? mobileRow(`data-mobile-setting="toggle-${key}" aria-pressed="${source.classList.contains('menu-checked')}"`, source.textContent.trim(), '', source.classList.contains('menu-checked') ? '✓' : '○') : '';
      }).join('')}${mobileRow(`data-mobile-setting="toggle-mobile-ticker" aria-pressed="${isMobileTickerEnabled()}"`, mobileText('showTicker'), '', isMobileTickerEnabled() ? '✓' : '○')}</div>
      <label>${t('menu.buildingView')} <select data-mobile-building-view>${(typeof BUILDING_VIEW_MODES !== 'undefined' ? BUILDING_VIEW_MODES : []).map(mode => `<option value="${mode}" ${getBuildingViewMode() === mode ? 'selected' : ''}>${t(`menu.buildingView.${mode}`)}</option>`).join('')}</select></label>
      <label>${t('menu.busStopSignStyle')} <select data-mobile-bus-stop-sign-style>${['kmb', 'citybus'].map(style => `<option value="${style}" ${getBusStopSignStyle() === style ? 'selected' : ''}>${t(`transport.busStopSigns.style.${style}`)}</option>`).join('')}</select></label>
      <label>${mobileText('language')} <select data-mobile-language>${Object.entries(LANGUAGES).map(([key, label]) => `<option value="${key}" ${getCurrentLanguage() === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label>${mobileText('profile')} ${mobileProfileSelect()}</label>`;
  } else if (mobilePage === 'manage') {
    const windows = [['finance', 'budget.label', '💰'], ['budget', 'budget.windowTitle', '📋'], ['council', 'council.windowTitle', '🏛️'], ['stocks', 'stockExchange.windowTitle', '🏦'], ['charts', 'chart.title', '📈']];
    // 洋紫荊勳章: the desktop opens the cabinet from the top bar's KPI and the menu (Norton 2026-11-21: 手機版查看唔到勳章)
    const medals = mobileRow('data-mobile-dialog="open-medal-cabinet"', t('menu.medalCabinet').replace(/^🏵\s*/, '').replace(/[….]+$/, ''), '', '🏵');
    body.innerHTML = `<div class="m-list">${windows.map(([key, title, icon]) => mobileRow(`data-mobile-native="${key}" ${key === 'council' && !isCouncilMeetingUnlocked() ? 'aria-disabled="true"' : ''}`, t(title), key === 'council' && !isCouncilMeetingUnlocked() ? t('legislative.windowLocked') : '', icon)).join('')}${medals}</div><h3>${mobileText('demand')}</h3><div id="mobile-demand"></div><h3>${mobileText('indices')}</h3><div id="mobile-indices"></div>`;
    mobileUpdateOverview();
  } else if (mobilePage === 'layers') {
    body.innerHTML = `<div class="m-list">${Object.keys(OVERLAY_TITLES).map((key) => mobileRow(`data-mobile-overlay="${key}"`, t(OVERLAY_TITLES[key]), '', OVERLAY_ICONS[key])).join('')}</div>${mobileRow('data-mobile-action="weather"', t('topbar.currentWeather'), '', '🌦️')}`;
  } else if (mobilePage === 'transport') {
    const group = (titleKey, tools) => `<h3>${mobileEscape(t(titleKey))}</h3><div class="m-list">${tools.map((tool) => mobileRow(`data-mobile-tool="${tool}"`, mobileToolLabel(tool), '', mobileToolIcon(tool), mobileToolCostLabel(tool))).join('')}</div>`;
    body.innerHTML = group('toolCategory.busTitle', TOUCH_BUS_TOOLS) + group('toolCategory.metroTitle', TOUCH_METRO_TOOLS)
      + group('toolCategory.tramTitle', TOUCH_TRAM_TOOLS) + group('toolCategory.lightRailTitle', TOUCH_LIGHT_RAIL_TOOLS)
      // (until the council funds it, why it will not build yet: light-rail.js)
      + (typeof isLightRailUnlocked === 'function' && !isLightRailUnlocked() ? `<p>${mobileEscape(lightRailTrackRefusal('locked'))}</p>` : '')
      + group('toolCategory.ferryTitle', TOUCH_FERRY_TOOLS)
      + `<h3>${mobileText('transportManagement')}</h3><div class="m-list">${TRANSPORT_PANEL_IDS.map((key) => mobileRow(`data-mobile-native="transport-${key}"`, t(TRANSPORT_PANEL_META[key].labelKey), '', TRANSPORT_PANEL_META[key].icon)).join('')}</div><p>${mobileText('transportInfo')}</p>`;
  }
  panel.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
}

function mobileProfileSelect() {
  return `<select data-mobile-profile aria-label="${mobileText('profile')}">${['auto', 'desktop', 'touch'].map((mode) => `<option value="${mode}" ${getUiProfilePreference() === mode ? 'selected' : ''}>${mobileText(mode)}</option>`).join('')}</select>`;
}
function mobileUpdateOverview() {
  const demand = document.getElementById('mobile-demand');
  if (!demand) return;
  demand.innerHTML = ['R', 'C', 'I'].map((key) => `<div class="m-overview-row"><span>${key}</span><strong>${Math.round((city[`demand${key}`] || 0) * 100)}%</strong></div>`).join('');
  document.getElementById('mobile-indices').innerHTML = ['livability', 'economy', 'environment', 'transport', 'overall'].map((key) => `<div class="m-overview-row"><span>${mobileEscape(t(`status.index.${key}`))}</span><strong>${mobileEscape(document.getElementById(`hud-index-${key}`)?.textContent || '0')}</strong></div>`).join('');
}

function setupMobileUi() {
  mobileUi = document.createElement('div');
  mobileUi.id = 'mobile-ui';
  mobileUi.hidden = true;
  mobileUi.innerHTML = `
    <header class="m-top">
      <span class="m-city"><span id="mobile-city-name"></span></span>
      <button type="button" class="m-funds m-kpi" data-mobile-page="manage"><small data-mobile-text="funds"></small><strong id="mobile-funds"></strong></button>
      <span class="m-kpi"><small data-mobile-text="population"></small><strong id="mobile-population"></strong></span>
      <span class="m-kpi m-date"><small id="mobile-date"></small><strong id="mobile-weather"></strong></span>
      <button type="button" id="mobile-pause" data-mobile-aria="pause">⏸</button>
      <select id="mobile-speed" data-i18n-aria="topbar.simSpeed"><option value="0.15">1×</option><option value="0.5">2×</option><option value="1">4×</option><option value="2">8×</option></select>
    </header>
    <button type="button" class="m-ticker" id="mobile-ticker" data-mobile-aria="openForum">
      <span class="m-ticker-icon" aria-hidden="true">💬</span>
      <span class="m-ticker-text" id="mobile-ticker-text"><span id="mobile-ticker-inner"></span></span>
    </button>
    <div class="m-rotate" role="group"><button type="button" id="mobile-rotate-ccw" data-i18n-aria="tool.rotateCCW" data-i18n-title="tool.rotateCCW">↺</button><button type="button" id="mobile-rotate-cw" data-i18n-aria="tool.rotateCW" data-i18n-title="tool.rotateCW">↻</button></div>
    <section class="m-panel" id="mobile-panel" hidden aria-labelledby="mobile-panel-title">
      <header class="m-panel-head"><button type="button" class="m-icon" id="mobile-panel-back" data-mobile-aria="back">‹</button><h2 id="mobile-panel-title"></h2><button type="button" class="m-icon" id="mobile-panel-close" data-mobile-aria="close">✕</button></header>
      <div class="m-panel-body" id="mobile-panel-body"></div>
    </section>
    <div id="mobile-route-picker" hidden><span id="mobile-route-picker-status" role="status" aria-live="polite"></span><button type="button" id="mobile-route-picker-done" data-mobile-text="donePicking"></button></div>
    <button type="button" class="m-nav-handle" id="mobile-nav-toggle" aria-controls="mobile-nav" aria-expanded="false"></button>
    <nav class="m-nav" id="mobile-nav" aria-label="${mobileText('menu')}">${[['build','🏗️'],['transport','🚌'],['layers','🗺️'],['manage','🏛️'],['more','☰']].map(([page, icon]) => `<button type="button" data-mobile-page="${page}" aria-pressed="false"><span aria-hidden="true">${icon}</span><span data-mobile-text="${page}"></span></button>`).join('')}</nav>
    <div id="mobile-build-controls" hidden>
      <div class="m-nudge" id="mobile-nudge" hidden>
        <button type="button" class="m-nudge-toggle" id="mobile-nudge-toggle" aria-controls="mobile-nudge-pad" aria-expanded="true"></button>
        <div class="m-nudge-pad" id="mobile-nudge-pad" role="group" data-mobile-aria="nudge">
          ${[['nw','↖'],['ne','↗'],['sw','↙'],['se','↘']].map(([key, arrow]) => `<button type="button" data-nudge="${key}" data-mobile-aria="${key}">${arrow}</button>`).join('')}
          <button type="button" class="m-end-toggle" id="mobile-end-toggle"></button>
        </div>
      </div>
      <div class="m-context">
        <select id="mobile-recreation-select" hidden data-mobile-aria="chooseStyle"></select>
        <span id="mobile-district-options" hidden><button type="button" id="mobile-district-names" data-mobile-text="signNames"></button></span>
        <span id="mobile-stop-options" hidden role="group" data-mobile-aria="stopSides"><button type="button" data-mobile-stop-side="first" data-mobile-aria="sideA"></button><button type="button" data-mobile-stop-side="second" data-mobile-aria="sideB"></button><button type="button" data-mobile-stop-side="both"></button></span>
        <span id="mobile-depot-options" hidden><button type="button" id="mobile-depot-rotate" data-mobile-aria="rotateEntrance"></button></span>
        <span id="mobile-metro-height-options" hidden role="group" data-mobile-aria="metroHeight">${METRO_RAIL_HEIGHTS.map((height) => `<button type="button" data-mobile-metro-height="${height}" aria-pressed="false" data-i18n="metroHeight.${height}"></button>`).join('')}<button type="button" data-metro-underground-mode aria-pressed="true" class="is-active" data-i18n="metroHeight.undergroundMode"></button></span>
        <span id="mobile-lrt-height-options" hidden role="group" data-mobile-aria="metroHeight">${LIGHT_RAIL_HEIGHTS.map((height) => `<button type="button" data-mobile-lrt-height="${height}" aria-pressed="false" data-i18n="lightRailHeight.${height}"></button>`).join('')}</span>
        <span id="mobile-bridge-style-options" hidden role="group" data-i18n-aria="bridgeStyle.label">${(typeof ROAD_BRIDGE_STYLES !== 'undefined' ? ROAD_BRIDGE_STYLES : ['ground', 'flyover', 'suspension']).map((style) => `<button type="button" data-mobile-bridge-style="${style}" aria-pressed="false" data-i18n="bridgeStyle.${style}"></button>`).join('')}</span>
        <span id="mobile-shelter-options" hidden>
          <span role="group" data-mobile-aria="shelterMode"><button type="button" data-mobile-shelter-mode="basin" aria-pressed="false" data-i18n="typhoonShelter.mode.basin"></button><button type="button" data-mobile-shelter-mode="entrance" aria-pressed="false" data-i18n="typhoonShelter.mode.entrance"></button></span>
          <span id="mobile-shelter-subtract-options" role="group" data-mobile-aria="shelterRange"><button type="button" data-mobile-shelter-subtract="false" aria-pressed="false" data-mobile-text="shelterAdd"></button><button type="button" data-mobile-shelter-subtract="true" aria-pressed="false" data-mobile-text="shelterSubtract"></button></span>
        </span>
        <select id="mobile-terrain-select" hidden data-mobile-aria="chooseStyle"></select>
        <span id="mobile-restaurant-options" hidden><button type="button" id="mobile-restaurant-rotate" data-mobile-text="rotateRestaurant"></button></span>
        <select id="mobile-housing-select" hidden data-mobile-aria="housingType"></select>
        <select id="mobile-industry-select" hidden></select>
        <span id="mobile-density" hidden>${[[DENSITY_LOW,'low'],[DENSITY_MED,'medium'],[DENSITY_HIGH,'high']].map(([value,key]) => `<button type="button" data-mobile-density="${value}" aria-pressed="false" data-mobile-text="${key}"></button>`).join('')}</span>
        <span id="mobile-bulldoze-options" hidden><button type="button" data-mobile-range="false" data-mobile-text="single"></button><button type="button" data-mobile-range="true" data-mobile-text="range"></button><button type="button" id="mobile-bulldoze-underground" hidden aria-pressed="false" data-i18n="transport.nav.underground"></button></span>
        <span id="mobile-demolition-warning" hidden data-mobile-text="irreversible" style="font-size:12px;color:#8d1f1e"></span>
        <span id="mobile-build-step"></span>
      </div>
      <footer class="m-confirm"><div class="m-confirm-description"><strong id="mobile-build-name"></strong><span id="mobile-build-status" role="status" aria-live="polite"></span><small id="mobile-build-funding" hidden></small></div><span id="mobile-build-cost"></span><button type="button" id="mobile-cancel" data-mobile-text="cancel"></button><button type="button" id="mobile-confirm" class="m-primary" disabled></button></footer>
    </div>`;
  document.body.appendChild(mobileUi);
  mobileBuildSession = createBuildSession({
    preview: (draft) => previewTouchToolAction(activeScene, draft),
    commit: (draft, plan) => commitTouchToolAction(activeScene, draft, plan),
  }, { onChange: mobileRenderDraft });
  mobileWorldMap = mapData;
  // A UI touch cancels any canvas finger already down, preventing a lingering tap after a button.
  mobileUi.addEventListener('pointerdown', () => activeScene?.mapTouchInput?.controller.cancelAll('ui'), true);
  mobileUi.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.mobilePage) mobileOpenPage(button.dataset.mobilePage);
    else if (button.dataset.mobileCategory) mobileOpenPage('build', button.dataset.mobileCategory);
    else if (button.dataset.mobileTool) {
      const type = TOUCH_BUILDING_TYPES[button.dataset.mobileTool];
      if (type && !getInfraPlacementLock(type).unlocked) showToast(describeSpecialBuildingLockReason(getInfraPlacementLock(type)), 'warning');
      else mobileSelectTool(button.dataset.mobileTool);
    } else if (button.dataset.mobileNative) mobileShowNative(button.dataset.mobileNative);
    else if (button.dataset.mobileOverlay) {
      activeOverlay = button.dataset.mobileOverlay; invalidateOverlayCache(); openOverlayWindow();
    } else if (button.dataset.mobileSetting) {
      const scroll = document.getElementById('mobile-panel-body').scrollTop;
      handleMenuAction(button.dataset.mobileSetting); mobileRenderPage();
      document.getElementById('mobile-panel-body').scrollTop = scroll;
    } else if (button.dataset.mobileDialog) handleMenuAction(button.dataset.mobileDialog);
    else if (button.dataset.mobileAction === 'weather') { updateWeatherLegendDialog(); showDialog('weather-legend-dialog'); }
    else if (button.id === 'mobile-rotate-cw' || button.id === 'mobile-rotate-ccw') {
      // the desktop's rotate arrows sit on the minimap, which the touch UI hides (Norton 2026-11-21)
      if (typeof activeScene !== 'undefined' && activeScene) rotateMap(activeScene, button.id === 'mobile-rotate-cw' ? 1 : -1);
    } else if (button.id === 'mobile-route-picker-done') {
      if (MOBILE_DIRECT_TAP_TOOLS.includes(mobileMode)) {
        mobileCancelDirectTapDraft(mobileMode);
        mobileSelectTool('inspect');
      } else if (mobileMode === 'typhoon-shelter' && typeof typhoonShelterMode !== 'undefined' && typhoonShelterMode === 'entrance') {
        typhoonShelterMode = 'basin';
        mobileBuildSession.begin('typhoon-shelter', getTouchToolOptions('typhoon-shelter'), mobileOwner);
      } else {
        transportUiState.pickingStops = false; refreshTransportUi();
      }
      mobileSyncRoutePicker();
      document.querySelector('[data-transport-action="pick-stops"]')?.focus({ preventScroll: true });
    } else if (button.dataset.mobileMenu) {
      mobileClosePanel(); mobileCancelBuild(); handleMenuAction(button.dataset.mobileMenu);
    } else if (button.dataset.mobileAction === 'rename') { mobileClosePanel(); renameCityPrompt(); }
    else if (button.id === 'mobile-district-names') mobilePromptDistrictNames().catch((error) => console.warn('[Mobile district draft]', error));
    else if (button.dataset.mobileStopSide) mobileBuildSession.setOptions({ stopSide: button.dataset.mobileStopSide });
    else if (button.id === 'mobile-depot-rotate') {
      const draft = mobileBuildSession.getState();
      const turnable = typeof getTurnableToolType === 'function' ? getTurnableToolType(draft.tool) : null;
      if (turnable) {
        mobileBuildSession.setOptions({ facing: turnLandmarkInHand(turnable, draft.start?.row, draft.start?.col) });
        return;
      }
      const corner = getBusDepotVisualCorner(draft.options.depotSide);
      const next = BUS_DEPOT_CORNER_CYCLE_ORDER[(BUS_DEPOT_CORNER_CYCLE_ORDER.indexOf(corner) + 1) % BUS_DEPOT_CORNER_CYCLE_ORDER.length];
      mobileBuildSession.setOptions({ depotSide: getBusDepotRawSideForCorner(next) });
    } else if (button.dataset.mobileMetroHeight) {
      if (typeof setMetroRailHeight === 'function') setMetroRailHeight(button.dataset.mobileMetroHeight);
      mobileBuildSession.setOptions({ height: button.dataset.mobileMetroHeight });
    } else if (button.hasAttribute('data-metro-underground-mode')) {
      if (typeof setMetroUndergroundMode === 'function') setMetroUndergroundMode(!getMetroUndergroundMode());
    } else if (button.dataset.mobileLrtHeight) {
      mobileBuildSession.setOptions({ height: button.dataset.mobileLrtHeight });
    } else if (button.dataset.mobileBridgeStyle) {
      if (typeof setRoadBridgeStyle === 'function') setRoadBridgeStyle(button.dataset.mobileBridgeStyle);
      mobileBuildSession.setOptions({ bridge: button.dataset.mobileBridgeStyle });
    } else if (button.dataset.mobileShelterMode) {
      typhoonShelterMode = button.dataset.mobileShelterMode;
      if (typhoonShelterMode === 'entrance') mobileCancelBuild();
      else if (!mobileBuildSession.getState()) mobileBuildSession.begin('typhoon-shelter', getTouchToolOptions('typhoon-shelter'), mobileOwner);
      mobileSyncRoutePicker();
    } else if (button.dataset.mobileShelterSubtract) {
      mobileBuildSession.setOptions({ subtract: button.dataset.mobileShelterSubtract === 'true' });
    } else if (button.id === 'mobile-restaurant-rotate') {
      mobileBuildSession.setOptions({ turn: turnTyphoonShelterFloatingRestaurant() });
    } else if (button.dataset.mobileDensity) mobileBuildSession.setOptions({ density: Number(button.dataset.mobileDensity) });
    else if (button.id === 'mobile-bulldoze-underground') {
      mobileBuildSession.setOptions({ underground: mobileBuildSession.getState()?.options.underground !== true });
    } else if (button.dataset.mobileRange) {
      const draft = mobileBuildSession.getState();
      mobileBuildSession.begin(draft.tool, { ...draft.options, range: button.dataset.mobileRange === 'true' }, mobileOwner);
    } else if (button.dataset.nudge) {
      // Screen diagonal -> logical grid direction, accounting for map rotation.
      const { dr, dc } = touchNudgeDelta(button.dataset.nudge, mapRotation);
      mobileBuildSession.nudge(dr, dc);
    } else if (button.id === 'mobile-nav-toggle') {
      const open = mobileUi.classList.toggle('nav-open');
      button.setAttribute('aria-expanded', String(open));
      mobileSetNavToggleLabel(open, mobileText(open ? 'close' : mobilePage || 'menu'));
    } else if (button.id === 'mobile-panel-close') mobileClosePanel();
    else if (button.id === 'mobile-panel-back') mobileBack();
    else if (button.id === 'mobile-pause') { toggleSimPause(); mobileUpdateStatus(); }
    else if (button.id === 'mobile-ticker') openDiscussionForum();
    else if (button.id === 'mobile-cancel') mobileCancelBuild();
    else if (button.id === 'mobile-nudge-toggle') { mobileNudgeOpen = !mobileNudgeOpen; mobileRenderDraft(mobileBuildSession.getState()); }
    else if (button.id === 'mobile-end-toggle') {
      const draft = mobileBuildSession.getState();
      mobileBuildSession.setActiveEnd(draft.activeEnd === 'start' ? 'end' : 'start');
    } else if (button.id === 'mobile-confirm') {
      if (!mobileGameVisible() || mobileModalOpen()) return;
      if (mobileWorldMap !== mapData) { mobileInvalidateWorld(); return; }
      const draft = mobileBuildSession.getState();
      if (!draft) return;
      const result = mobileBuildSession.confirm(draft.id, mobileOwner);
      if (result.reason === 'changed') showToast(mobileText('changed'), 'warning');
      else if (result.ok) showToast(mobileText(draft.tool === 'bulldoze' ? 'demolished' : draft.tool === 'dezone' ? 'dezoned' : 'built'), 'info');
    }
  });
  mobileUi.addEventListener('change', (event) => {
    if (event.target.id === 'mobile-industry-select') {
      selectedIndustrialType = normalizeIndustrialType(event.target.value);
      selectedZoneDensity.ind = mobileBuildSession.getState()?.options.density ?? DENSITY_LOW;
      if (typeof updateZoneDensityBadges === 'function') updateZoneDensityBadges();
      mobileBuildSession.setOptions({ industrialType: selectedIndustrialType });
    }
    if (event.target.id === 'mobile-recreation-select') mobileBuildSession.setOptions({ variant: event.target.value });
    if (event.target.id === 'mobile-terrain-select') mobileBuildSession.setOptions({ terrainType: event.target.value });
    if (event.target.id === 'mobile-housing-select') {
      // 公屋／居屋 start at medium density at least; the desktop menu remembers the same choice
      const housingType = typeof getAvailableHousingType === 'function' ? getAvailableHousingType(event.target.value) : event.target.value;
      const draft = mobileBuildSession.getState();
      selectedHousingType = housingType;
      if (typeof updateZoneDensityBadges === 'function') updateZoneDensityBadges();
      // 公屋／居屋屋邨: the first time, how an estate is planned (housing-estates.js)
      if (housingType !== 'private' && typeof showHousingEstateTipOnce === 'function') showHousingEstateTipOnce();
      mobileBuildSession.setOptions({ housingType, density: getHousingZoneDensity(draft?.options?.density ?? DENSITY_LOW, housingType) });
    }
    if (event.target.id === 'mobile-speed') setSimSpeed(Number(event.target.value));
    if (event.target.matches('[data-mobile-profile]')) setUiProfilePreference(event.target.value);
    if (event.target.matches('[data-mobile-language]')) setLanguage(event.target.value);
    if (event.target.matches('[data-mobile-bus-stop-sign-style]')) setBusStopSignStyle(event.target.value);
    if (event.target.matches('[data-mobile-graphics-quality]')) setGraphicsQuality(event.target.value);
    if (event.target.matches('[data-mobile-building-view]')) setBuildingViewMode(event.target.value);
  });
  // Reachable from the existing desktop Settings menu (not shown on the landing screen itself).
  const desktopSetting = document.createElement('label');
  desktopSetting.className = 'ui-profile-setting';
  desktopSetting.id = 'desktop-ui-profile';
  document.querySelector('[data-menu="settings"] .menu-dropdown')?.appendChild(desktopSetting);
  desktopSetting.addEventListener('change', (event) => {
    if (event.target.matches('[data-mobile-profile]')) setUiProfilePreference(event.target.value);
  });
  const translate = () => {
    mobileUi.querySelectorAll('[data-mobile-text]').forEach((el) => { el.textContent = mobileText(el.dataset.mobileText); });
    mobileUi.querySelectorAll('[data-mobile-aria]').forEach((el) => { el.setAttribute('aria-label', mobileText(el.dataset.mobileAria)); });
    // Buttons that reuse an existing (non-mobile-prefixed) i18n key, like the shelter mode and
    // metro height picks: swept here too so they show text on first load, not just after the
    // page-wide applyTranslations() sweep (whose timing this must not depend on).
    mobileUi.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    mobileSetNavToggleLabel(mobileUi.classList.contains('nav-open'), mobileText(mobilePage || 'menu'));
    desktopSetting.innerHTML = `${mobileText('profile')} ${mobileProfileSelect()}`;
    mobileRenderDraft(mobileBuildSession.getState());
    mobileRenderPage();
    mobileUpdateStatus();
    mobileRefreshNativeLayout();
  };
  document.addEventListener('languagechange', translate);
  document.addEventListener('uiprofilechange', () => {
    cancelPaintStroke(); mobileInvalidateWorld(); mobileClosePanel(); translate(); mobileUpdateStatus();
  });
  document.addEventListener('heungshing:maptap', (event) => handleMobileMapTap(event.detail));
  document.addEventListener('heungshing:mapcancel', mobileCancelBuild);
  document.addEventListener('heungshing:citywillchange', () => { mobileClosePanel(); mobilePageScroll.clear(); mobileDynamicPanels.clear(); mobileInvalidateWorld(); });
  window.addEventListener('blur', mobileCancelBuild);
  window.addEventListener('orientationchange', () => { mobileCancelBuild(); setTimeout(mobileNudgeBrowserChrome, 300); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) mobileCancelBuild(); });
  const orientation = window.matchMedia('(orientation: portrait)');
  orientation.addEventListener('change', () => { mobileCancelBuild(); mobileUpdateStatus(); setTimeout(mobileNudgeBrowserChrome, 300); });
  translate();
  setTimeout(mobileNudgeBrowserChrome, 300);
  mobileSetupOverlayGestures();
  new ResizeObserver(mobileRefreshNativeLayout).observe(document.getElementById('mobile-panel-body'));
  mobileUi.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || mobileModalOpen()) return;
    event.stopPropagation(); mobileBack();
  });
  setInterval(mobileUpdateStatus, 500);
}

function mobileUpdateStatus() {
  if (!mobileUi) return;
  const visible = isTouchUiProfile() && mobileGameVisible();
  mobileUi.hidden = !visible;
  if (!visible) { if (mobileBuildSession.getState()) mobileCancelBuild(); return; }
  mobileUi.classList.toggle('ticker-hidden', !isMobileTickerEnabled());
  if (mobileWorldMap !== mapData) mobileInvalidateWorld();
  const read = (id) => document.getElementById(id)?.textContent.trim() || '';
  document.getElementById('mobile-city-name').textContent = read('topbar-city-name-zh') || city.name;
  const compact = (value) => new Intl.NumberFormat(typeof getLanguageLocale === 'function' ? getLanguageLocale() : 'en', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  document.getElementById('mobile-funds').textContent = mobileIsPortrait() ? `$${compact(city.budget)}` : formatMoney(city.budget);
  document.getElementById('mobile-funds').parentElement.setAttribute('aria-label', `${mobileText('funds')} ${formatMoney(city.budget)}`);
  document.getElementById('mobile-population').textContent = mobileIsPortrait() ? compact(city.population || 0) : Number(city.population || 0).toLocaleString();
  // Portrait has the least room in the status bar: drop the weekday so the date and time
  // (what was actually asked for) survive the .m-date cell's overflow:hidden intact.
  const fullDate = read('topbar-date-zh');
  const dateLabel = mobileIsPortrait() ? fullDate.replace(/\s*星期[日一二三四五六]$/, '') : fullDate;
  document.getElementById('mobile-date').textContent = `${dateLabel} ${read('topbar-time')}`;
  document.getElementById('mobile-weather').textContent = `${read('topbar-weather-icon')} ${read('topbar-weather-temp')}`;
  // (the strip's headlines scroll by themselves: hud-ticker.js runs them on it as a 走馬燈)
  document.getElementById('mobile-pause').textContent = simPaused ? '▶' : '⏸';
  document.getElementById('mobile-pause').setAttribute('aria-pressed', String(simPaused));
  document.getElementById('mobile-speed').value = String(simSpeedMul);
  if (mobilePage === 'manage') mobileUpdateOverview();
  if (mobileNative) mobileRenderPanelHeading();
  mobileSyncRoutePicker();
  activeScene?.mapTouchInput?.controller.setUiCaptured(mobileModalOpen());
}

setupMobileUi();
