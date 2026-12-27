// 輕鐵 in the transport company's windows (the rules are light-rail-lines.js's): the light rail lines in
// the routes tab's 輕鐵綫 section - each with its stations and cars; a car bought or sold, a pair
// coupled or uncoupled, the line renamed, suspended, resumed, carried on or closed.

const lightRailUiState = { expandedLineId: '', buyLineId: '', buyDesignId: '', buyView: 'rise_front' };

// ── 買輕鐵: the designs as the buses' buying list (transport-ui.js renderTransportBuyChooser) - Norton
// 2026-12-06: 我想好似巴士咁俾多幾款輕鐵玩家選擇. Opened from a line's 加輕鐵, it buys for that line: each design
// a row with its picture; the chosen one big (click it to turn it round), its figures, the buy button.
const LIGHT_RAIL_BUY_VIEWS = ['rise_front', 'fall_front', 'rise_rear', 'fall_rear'];

function lightRailDesignName(design) {
  return lightRailT(`lightRail.design.${design.id}`, LIGHT_RAIL_DESIGN_NAMES[design.id] || design.id);
}

// (the zh-HK names, for when i18n is not there)
const LIGHT_RAIL_DESIGN_NAMES = Object.freeze({
  comeng1988: '第一期 Comeng（原裝橙色）',
  kawasaki1992: '第二期 Kawasaki（原裝橙色）',
  comengKcr: '第一期 Comeng（九鐵色）',
  goninanKcr: '第三期 Goninan（九鐵色）',
  kawasakiKcr: '第二期 Kawasaki（九鐵色）',
  phase4Mtr: '第四期（港鐵色）',
  comengRefurb: '翻新第一期（港鐵色）',
  phase5Mtr: '第五期（港鐵色）',
});

// A design's picture as the game draws it, in a box `w` x `h` px: its texture (a power-of-two canvas, the car
// in its middle, as large in every design) shown at the size that fits the car in the box.
function lightRailDesignPicture(design, view, w, h, alt = '') {
  const art = typeof lightRailDesignArt === 'function' ? lightRailDesignArt(design.id)?.[view] : null;
  if (!art) return '';
  const logical = art.path;
  const staged = typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(logical) : logical;
  const src = typeof resolveBundledAssetPath === 'function' ? resolveBundledAssetPath(staged) : staged;
  // (the car is some 245 x 185 px of it on the slant, 306 across side on, 54 x 210 end on)
  const k = Math.min(w / (view.startsWith('horiz') ? 316 : 256), h / (view.startsWith('vert') ? 220 : 196));
  return `<span class="lrt-buy-pic" style="width:${w}px;height:${h}px"><img src="${lrtUiEscape(src)}" alt="${lrtUiEscape(alt)}" draggable="false" loading="lazy" style="width:${Math.round(art.size[0] * k)}px;height:${Math.round(art.size[1] * k)}px"></span>`;
}

function renderLightRailBuyChooser(line, state) {
  if (!LIGHT_RAIL_DESIGNS.some((d) => d.id === lightRailUiState.buyDesignId)) lightRailUiState.buyDesignId = lightRailLastDesignId;
  const chosen = getLightRailDesign(lightRailUiState.buyDesignId);
  const view = LIGHT_RAIL_BUY_VIEWS.includes(lightRailUiState.buyView) ? lightRailUiState.buyView : 'rise_front';
  const money = (n) => lrtUiMoney(n);
  const rows = LIGHT_RAIL_DESIGNS.map((d) => {
    const selected = d.id === chosen.id;
    return `
      <button type="button" role="option" aria-selected="${selected}" class="transport-buy-row${selected ? ' is-selected' : ''}" data-transport-action="lrt-buy-select" data-line-id="${lrtUiEscape(line.id)}" data-design-id="${lrtUiEscape(d.id)}">
        <span class="transport-buy-thumb">${lightRailDesignPicture(d, 'rise_front', 76, 58)}</span>
        <span class="transport-buy-name"><strong>${lrtUiEscape(lightRailDesignName(d))}</strong><small>${lrtUiEscape(lightRailT('lightRail.buy.rowStats', '載客 {capacity} · {year} 年', { capacity: d.capacity, year: d.year }))}</small></span>
        <span class="transport-buy-price">${lrtUiEscape(money(d.price))}</span>
      </button>`;
  }).join('');
  const owned = state.cars.filter((v) => lightRailDesignOf(v).id === chosen.id).length;
  const spec = (label, value) => `<dt>${lrtUiEscape(label)}</dt><dd>${lrtUiEscape(value)}</dd>`;
  const turn = lightRailT('lightRail.buy.turn', '撳一下轉方向');
  const name = lightRailDesignName(chosen);
  return `
    <div class="transport-buy-window lrt-buy-window">
      <div class="transport-buy-bar">
        <strong>${lrtUiEscape(lightRailT('lightRail.buy.title', '揀輕鐵車款'))}</strong>
        <span class="transport-buy-for">${lrtUiEscape(lightRailT('lightRail.buy.forLine', '加落「{line}」', { line: line.name }))}
          <button type="button" class="transport-buy-for-clear" data-transport-action="lrt-buy-close" aria-label="${lrtUiEscape(lightRailT('lightRail.buy.close', '收埋'))}" title="${lrtUiEscape(lightRailT('lightRail.buy.close', '收埋'))}">✕</button></span>
      </div>
      <div class="transport-buy-layout">
        <div class="transport-buy-list" role="listbox" aria-label="${lrtUiEscape(lightRailT('lightRail.buy.title', '揀輕鐵車款'))}">${rows}</div>
        <div class="transport-buy-detail">
          <button type="button" class="transport-buy-picture" data-transport-action="lrt-buy-turn" title="${lrtUiEscape(turn)}" aria-label="${lrtUiEscape(turn)}">
            ${lightRailDesignPicture(chosen, view, 220, 142, name)}
            <span aria-hidden="true">⟳</span>
          </button>
          <div class="transport-buy-title">${lrtUiEscape(name)}</div>
          <p class="transport-buy-desc">${lrtUiEscape(lightRailT(`lightRail.design.${chosen.id}.desc`, ''))}</p>
          <dl class="transport-buy-specs">
            ${spec(lightRailT('lightRail.buy.price', '售價'), money(chosen.price))}
            ${spec(lightRailT('lightRail.buy.capacity', '載客量'), lightRailT('lightRail.buy.capacityValue', '每卡 {count} 人', { count: chosen.capacity }))}
            ${spec(lightRailT('lightRail.buy.upkeep', '保養費'), lightRailT('lightRail.buy.upkeepValue', '每卡每月 ${cost}', { cost: chosen.upkeep }))}
            ${spec(lightRailT('lightRail.buy.year', '投入服務'), lightRailT('lightRail.buy.yearValue', '{year} 年', { year: chosen.year }))}
            ${spec(lightRailT('lightRail.buy.owned', '已有'), lightRailT('lightRail.buy.ownedValue', '{count} 班', { count: owned }))}
          </dl>
          <button class="transport-btn primary transport-buy-go" type="button" data-transport-action="lrt-buy-go" data-line-id="${lrtUiEscape(line.id)}" data-design-id="${lrtUiEscape(chosen.id)}">${lrtUiEscape(lightRailT('lightRail.buy.buy', '買呢款（${price}）', { price: chosen.price.toLocaleString() }))}</button>
        </div>
      </div>
    </div>`;
}

function lrtUiEscape(value) {
  return typeof transportEscapeHtml === 'function' ? transportEscapeHtml(value) : String(value ?? '');
}

function lrtUiMoney(value, signed = false) {
  return typeof transportFormatMoney === 'function' ? transportFormatMoney(value, signed) : `$${Math.round(value)}`;
}

function renderLightRailLineCard(line, state) {
  const sets = getLightRailLineSets(line, state);
  const stations = getLightRailLineStations(line, state);
  const plan = getLightRailLineRoute(line, state);
  const cycle = plan ? lightRailRoundTripMinutes(plan.route) : 0;
  const id = lrtUiEscape(line.id);
  const expanded = lightRailUiState.expandedLineId === line.id;
  const suspended = line.status === 'suspended';
  const pairs = sets.filter((v) => v.cars === 2).length;
  const metric = (label, value) => `<div class="transport-metric"><span>${lrtUiEscape(label)}</span><strong>${lrtUiEscape(value)}</strong></div>`;
  const loops = plan?.route?.loops || [false, false];
  const end = (loop) => (loop ? lightRailT('lightRail.ui.loop', '迴圈') : lightRailT('lightRail.ui.reverse', '掉頭'));
  // (a 環狀綫 has no termini: one way round)
  const circular = Boolean(plan?.route?.circular);
  const metrics = [
    metric(lightRailT('lightRail.ui.headway', '班次'), sets.length && cycle ? lightRailT('lightRail.ui.headwayValue', '每 {n} 分鐘', { n: Math.max(1, Math.round(cycle / sets.length)) }) : '—'),
    metric(circular ? lightRailT('transit.circular.lap', '行一圈') : lightRailT('lightRail.ui.roundTrip', '來回'), `${Math.round(cycle)} min`),
    metric(lightRailT('lightRail.ui.termini', '總站'), circular ? `⟳ ${lightRailT('transit.circular.kind.lightRail', '環狀綫')}` : `${end(loops[0])} / ${end(loops[1])}`),
    metric(lightRailT('lightRail.ui.cars', '車卡'), lightRailT('lightRail.ui.carsValue', '{sets} 班（兩卡 {pairs}）', { sets: sets.length, pairs })),
    metric(lightRailT('lightRail.ui.passengers', '本月乘客'), Math.round(line.monthToDatePassengers || 0).toLocaleString()),
    metric(lightRailT('lightRail.ui.revenue', '本月收入'), lrtUiMoney(line.monthToDateRevenue || 0)),
    metric(lightRailT('lightRail.ui.lastNet', '上月盈虧'), (line.history || []).length ? lrtUiMoney(line.history.at(-1).net, true) : '—'),
    ...(line.offMap ? [metric(typeof t === 'function' ? t('transport.metric.offMap') : '區外乘客', Math.round(line.history?.at(-1)?.offMapPassengers || 0).toLocaleString())] : []),
  ].join('');
  const list = !expanded ? '' : `
    <div class="transport-route-fleet">
      ${stations.map((st, i) => `
        <div class="metro-station-row">
          <button class="transport-route-vehicle" type="button" data-transport-action="lrt-locate-station" data-station-id="${lrtUiEscape(st.id)}">
            <span>${i + 1}. 🚉 ${lrtUiEscape(st.name)}</span>
            <span>👥 ${Math.round(st.waitingByLine?.[line.id] || 0).toLocaleString()}</span>
          </button>
          <button class="transport-btn metro-station-rename" type="button" data-transport-action="lrt-rename-station" data-station-id="${lrtUiEscape(st.id)}" title="${lrtUiEscape(lightRailT('lightRail.ui.renameStation', '車站改名'))}">✎</button>
        </div>`).join('')}
      ${line.offMap ? `
        <div class="metro-station-row">
          <span class="transport-route-vehicle"><span>${stations.length + 1}. 🚉 ${lrtUiEscape(getStreetRailOffMapName(line.offMap))}</span>
            <span>👥 ${Math.round(line.offMap.waitingByLine?.[line.id] || 0).toLocaleString()}</span></span>
        </div>
        ${renderStreetRailOffMapPicker('lightRail', line, lrtUiEscape)}` : ''}
      ${sets.map((v) => `
        <button class="transport-route-vehicle" type="button" data-transport-action="lrt-watch" data-vehicle-id="${lrtUiEscape(v.id)}" title="${lrtUiEscape(lightRailT('lightRail.ui.watchHint', '實時監控'))}">
          <span>📹 🚈 ${lrtUiEscape(v.id)}${v.cars === 2 ? ' ×2' : ''} · ${lrtUiEscape(lightRailDesignName(lightRailDesignOf(v)))}</span>
          <span>👤 ${Math.round(v.aboard || 0)} / ${lightRailSetCapacity(v)}</span>
          <span>${lrtUiEscape(lrtUiMoney(v.monthToDateRevenue || 0))}</span>
        </button>`).join('')}
    </div>`;
  const issue = typeof renderTransportIssue !== 'function' ? '' : suspended
    ? renderTransportIssue(lightRailT('lightRail.issue.suspended', '輕鐵綫暫停中。'), `<button class="transport-btn" type="button" data-transport-action="lrt-toggle" data-line-id="${id}">${lrtUiEscape(t('transport.resume'))}</button>`)
    : !plan
      ? renderTransportIssue(line.circular && stations.length >= 3
        ? lightRailT('transit.circular.issueNoWay', '路軌冇由「{last}」兜返「{first}」：{kind}行唔到（要由出站嗰邊返入頭站）。', { last: stations.at(-1)?.name || '', first: stations[0]?.name || '', kind: lightRailT('transit.circular.kind.lightRail', '環狀綫') })
        : lightRailT('lightRail.issue.noWay', '站與站之間嘅路軌斷咗：輕鐵行唔到。'), '')
      : sets.length === 0
        ? renderTransportIssue(lightRailT('lightRail.issue.noCars', '未有輕鐵行走：加一架輕鐵先有乘客。'), `<button class="transport-btn primary" type="button" data-transport-action="lrt-buy" data-line-id="${id}">${lrtUiEscape(lightRailT('lightRail.ui.addCar', '＋加輕鐵'))}</button>`)
        : line.offMap && !plan.offMap
          ? renderTransportIssue(lightRailT('lightRail.issue.offMapCut', '出區嗰段路軌斷咗：輕鐵暫時喺區內掉頭。'), '')
          : '';
  // (coupling a single set: its own design's price)
  const single = sets.find((v) => v.cars !== 2);
  const couplePrice = (single ? lightRailDesignOf(single).price : getLightRailDesign(lightRailLastDesignId).price).toLocaleString();
  const chooser = lightRailUiState.buyLineId === line.id ? renderLightRailBuyChooser(line, state) : '';
  return `
    <article class="transport-route" style="--route-color:${lrtUiEscape(line.color)}">
      <div class="transport-route-head">
        <div>
          <div class="transport-route-name">🚈 ${lrtUiEscape(line.name)} · ${lrtUiEscape([...stations.map((st) => st.name), ...(line.offMap ? [getStreetRailOffMapName(line.offMap)] : []), ...(circular ? [stations[0]?.name] : [])].join(circular ? ' → ' : ' – '))}</div>
          <button class="transport-route-fleet-toggle${expanded ? ' is-open' : ''}" type="button" data-transport-action="lrt-toggle-stations" data-line-id="${id}">${stations.length} 🚉 · ${sets.length} 🚈 ${expanded ? '▴' : '▾'}</button>
        </div>
        <span class="transport-status" data-status="${suspended ? 'suspended' : 'active'}">${lrtUiEscape(typeof t === 'function' ? t(`transport.status.${suspended ? 'suspended' : 'active'}`) : '')}</span>
      </div>
      ${list}
      ${issue}
      <div class="transport-metrics">${metrics}</div>
      <div class="transport-actions">
        <button class="transport-btn primary" type="button" data-transport-action="lrt-buy" data-line-id="${id}" aria-expanded="${chooser ? 'true' : 'false'}">${lrtUiEscape(lightRailT('lightRail.ui.buyChoose', '加輕鐵…'))}</button>
        <button class="transport-btn" type="button" data-transport-action="lrt-sell-one" data-line-id="${id}"${sets.length ? '' : ' disabled'}>${lrtUiEscape(lightRailT('lightRail.ui.sellOne', '減輕鐵'))}</button>
        <button class="transport-btn" type="button" data-transport-action="lrt-couple" data-line-id="${id}"${sets.length ? '' : ' disabled'} title="${lrtUiEscape(lightRailT('lightRail.ui.coupleHint', '撳一下多一班掛成兩卡（${price}）；全部兩卡之後再撳就全部變返單卡', { price: couplePrice }))}">${lrtUiEscape(lightRailT('lightRail.ui.couple', '兩卡 {n}/{total}', { n: pairs, total: sets.length }))}</button>
        <button class="transport-btn" type="button" data-transport-action="lrt-extend" data-line-id="${id}">${lrtUiEscape(lightRailT('lightRail.ui.extend', '延長'))}</button>
        ${typeof renderTransitCircularToggle === 'function' ? renderTransitCircularToggle('lightRail', line) : ''}
        <button class="transport-btn" type="button" data-transport-action="lrt-rename" data-line-id="${id}">${lrtUiEscape(lightRailT('lightRail.ui.rename', '改名'))}</button>
        <button class="transport-btn" type="button" data-transport-action="lrt-toggle" data-line-id="${id}">${lrtUiEscape(typeof t === 'function' ? t(suspended ? 'transport.resume' : 'transport.suspend') : '')}</button>
        <button class="transport-btn danger" type="button" data-transport-action="lrt-delete" data-line-id="${id}">${lrtUiEscape(typeof t === 'function' ? t('transport.delete') : 'Delete')}</button>
      </div>
      ${chooser}
    </article>`;
}

// The routes tab's light rail section.
function renderLightRailLinesSection() {
  if (typeof getLightRailState !== 'function') return '';
  const state = getLightRailState();
  if (!isLightRailUnlocked()) {
    const population = Number(typeof city !== 'undefined' ? city.population : 0) || 0;
    return `<div class="transport-empty">${lrtUiEscape(lightRailT('lightRail.ui.locked', '輕鐵未開放：城市人口要有 15,000（而家 {population}），再喺立法會通過「輕便鐵路撥款」。撥款會交畀運輸公司，專款專用嚟起輕鐵。', { population: Math.round(population).toLocaleString() }))}</div>`;
  }
  const cards = state.lines.length
    ? state.lines.map((line) => renderLightRailLineCard(line, state)).join('')
    : `<div class="transport-empty">${lrtUiEscape(lightRailT('lightRail.ui.empty', '未有輕鐵綫：先鋪輕鐵路軌，喺空地直路軌上起兩個輕鐵站，再用「輕鐵路線」工具由一個站撳去另一個站。'))}</div>`;
  return `
    <div class="transport-actions">
      <button class="transport-btn primary" type="button" data-transport-action="lrt-new-line">${lrtUiEscape(lightRailT('lightRail.ui.newLine', '新增輕鐵綫'))}</button>
      <button class="transport-btn" type="button" data-transport-action="lrt-new-station">${lrtUiEscape(lightRailT('lightRail.ui.newStation', '起輕鐵站（${cost}）', { cost: LIGHT_RAIL_SERVICE.stationCost.toLocaleString() }))}</button>
      <button class="transport-btn" type="button" data-transport-action="lrt-track">${lrtUiEscape(lightRailT('lightRail.ui.track', '鋪路軌'))}</button>
    </div>
    <p class="transport-depots">${lrtUiEscape(lightRailT('lightRail.ui.stats', '輕鐵站 {stations} 個 · 輕鐵 {sets} 班 · 路軌 {tiles} 格', { stations: state.stations.length, sets: state.cars.length, tiles: Object.keys(state.tracks).length }))}</p>
    ${state.grantBalance > 0 ? `<p class="transport-depots">${lrtUiEscape(lightRailT('lightRail.ui.grant', '政府輕鐵撥款餘額 ${amount}：鋪路軌、起站同買車會先用撥款。', { amount: Math.round(state.grantBalance).toLocaleString() }))}</p>` : ''}
    <p class="transport-depots">${lrtUiEscape(lightRailT('lightRail.ui.fareHint', '車費劃一 ${fare}；兩卡車載客多一倍。總站有迴圈就行迴圈，冇就喺站外轉軌掉頭。', { fare: LIGHT_RAIL_SERVICE.fare }))}</p>
    <div class="transport-routes">${cards}</div>`;
}

function pickLightRailTool(tool) {
  if (typeof isTouchUiProfile === 'function' && isTouchUiProfile() && typeof mobileSelectTool === 'function') { mobileSelectTool(tool); return; }
  if (typeof selectTransportModeTool === 'function') selectTransportModeTool(tool);
  else document.querySelector(`[data-tool="${tool}"]`)?.click();
}

function refreshLightRailUi() {
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
}

function handleLightRailUiAction(action, button) {
  if (!String(action || '').startsWith('lrt-')) return false;
  const toast = (text, kind = 'info') => { if (typeof showToast === 'function') showToast(text, kind); };
  const state = getLightRailState();
  const lineId = button.dataset.lineId;
  const line = lineId && state.lines.find((l) => l.id === lineId);
  if (!isLightRailUnlocked() && ['lrt-new-line', 'lrt-new-station', 'lrt-track', 'lrt-buy', 'lrt-buy-go', 'lrt-couple', 'lrt-extend'].includes(action)) {
    toast(lightRailT(...LIGHT_RAIL_TRACK_REFUSALS.locked), 'warning');
    return true;
  }
  if (action === 'lrt-new-line') {
    pickLightRailTool('light-rail-line');
    lightRailLineDraft = { forceNew: true };
    toast(lightRailT('lightRail.toast.newLineHow', '撳一個輕鐵站，再一個個撳落去；再撳最後一個站完成。'));
    return true;
  }
  if (action === 'lrt-new-station') { pickLightRailTool('light-rail-station'); return true; }
  if (action === 'lrt-track') { pickLightRailTool('light-rail-track'); return true; }
  if (action === 'lrt-toggle-stations') {
    lightRailUiState.expandedLineId = lightRailUiState.expandedLineId === lineId ? '' : lineId;
  } else if (action === 'lrt-buy' && line) {
    // the buying list for this line (again: shut)
    lightRailUiState.buyLineId = lightRailUiState.buyLineId === line.id ? '' : line.id;
  } else if (action === 'lrt-buy-close') {
    lightRailUiState.buyLineId = '';
  } else if (action === 'lrt-buy-select') {
    lightRailUiState.buyDesignId = button.dataset.designId || '';
  } else if (action === 'lrt-buy-turn') {
    const i = LIGHT_RAIL_BUY_VIEWS.indexOf(lightRailUiState.buyView);
    lightRailUiState.buyView = LIGHT_RAIL_BUY_VIEWS[(i + 1) % LIGHT_RAIL_BUY_VIEWS.length];
  } else if (action === 'lrt-buy-go' && line) {
    const result = buyLightRailCar(line.id, button.dataset.designId);
    const price = result.design.price.toLocaleString();
    if (result.ok) toast(lightRailT('lightRail.toast.boughtDesign', '買咗一架{name}（${price}）。', { name: lightRailDesignName(result.design), price }), 'success');
    else toast(result.code === 'full'
      ? lightRailT('lightRail.toast.full', '每條綫最多 {n} 班輕鐵。', { n: LIGHT_RAIL_SERVICE.maxSetsPerLine })
      : lightRailT('lightRail.toast.funds', '公司資金唔夠買輕鐵（要 ${price}）。', { price }), 'warning');
  } else if (action === 'lrt-sell-one' && line) {
    const value = sellOneLightRailCar(line.id);
    toast(lightRailT('lightRail.toast.sold', '賣咗一班輕鐵，收返 ${value}。', { value: Math.round(value).toLocaleString() }));
  } else if (action === 'lrt-couple' && line) {
    const result = coupleLightRailCars(line.id);
    if (!result.ok && result.code === 'funds') toast(lightRailT('lightRail.toast.funds', '公司資金唔夠買輕鐵（要 ${price}）。', { price: Number(result.price || 0).toLocaleString() }), 'warning');
  } else if (action === 'lrt-extend' && line) {
    pickLightRailTool('light-rail-line');
    // (a line off the map is carried on from its first station)
    lightRailLineDraft = line.offMap ? { lineId: line.id, prepend: true } : { lineId: line.id };
    const last = getLightRailStationById(line.offMap ? line.stationIds[0] : line.stationIds.at(-1), state);
    toast(lightRailT('lightRail.line.extend', '延長「{line}」：撳下一個站；再撳「{name}」完成。', { line: line.name, name: last?.name || '' }));
    return true;
  } else if (action === 'lrt-rename' && line) {
    if (typeof showTextPromptDialog === 'function') {
      showTextPromptDialog(lightRailT('lightRail.ui.renamePrompt', '輕鐵綫名稱'), line.name || '').then((input) => {
        if (input === null) return;
        line.name = String(input).trim().slice(0, 40) || line.name;
        if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
        refreshLightRailUi();
      }).catch((error) => console.warn('[light rail line rename]', error));
    }
    return true;
  } else if (action === 'lrt-toggle' && line) {
    setLightRailLineSuspended(line.id, line.status !== 'suspended');
  } else if (action === 'lrt-delete' && line) {
    if (typeof window !== 'undefined' && !window.confirm(lightRailT('lightRail.confirmDelete', '取消「{name}」？佢嘅輕鐵會即刻賣出，車站留低。', { name: line.name }))) return true;
    const value = removeLightRailLine(line.id);
    toast(lightRailT('lightRail.toast.lineClosed', '輕鐵綫取消咗，賣輕鐵收返 ${value}。', { value: Math.round(value).toLocaleString() }));
  } else if (action === 'lrt-rename-station') {
    const station = getLightRailStationById(button.dataset.stationId, state);
    if (station && typeof showTextPromptDialog === 'function') {
      showTextPromptDialog(lightRailT('lightRail.ui.renameStationPrompt', '輕鐵站名稱'), station.name || '').then((input) => {
        if (input === null) return;
        // (left empty: named after its place again, transit-station-names.js)
        renameTransitStation('lightRail', station, input);
        refreshLightRailUi();
      }).catch((error) => console.warn('[light rail station rename]', error));
    }
    return true;
  } else if (action === 'lrt-watch') {
    if (typeof openVehicleTrackingWindow === 'function') openVehicleTrackingWindow('lightrail', button.dataset.vehicleId);
    return true;
  } else if (action === 'lrt-locate-station') {
    const station = getLightRailStationById(button.dataset.stationId, state);
    if (station && activeScene?.cameras?.main) {
      const face = getTileFaceGeometry(station.row, station.col, activeScene.offsetX, activeScene.offsetY);
      activeScene.cameras.main.centerOn(face.center.x, face.center.y);
    }
    return true;
  }
  refreshLightRailUi();
  return true;
}
