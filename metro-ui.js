// 地鐵 in the transport company's windows (the rules are metro.js's): the metro lines in the routes
// tab - each with its stations, trains, takings and costs; a train bought or sold, the line
// suspended, resumed, carried on or closed.

const metroUiState = { expandedLineId: '', buyLineId: '', buyDesignId: '', buyView: 'fall_cabNear' };

// ── 買列車: the designs (metro.js METRO_TRAIN_DESIGNS) as the 輕鐵's buying list (light-rail-ui.js) -
// Norton 2026-12-25: 可揀車款，參考現在輕鐵的選擇方式. Opened from a line's 加列車, it buys for that line:
// each design a row with its picture; the chosen one big (click it to turn it round), its figures, the
// buy button.
const METRO_BUY_VIEWS = ['fall_cabNear', 'rise_cabNear', 'horiz_cabR', 'rise_cabFar'];

// (the zh-HK names, for when i18n is not there)
const METRO_TRAIN_DESIGN_NAMES = Object.freeze({
  m: 'M-Train',
  k: '黃頭（東鐵綫）',
  mtrain: 'M-Train（新版）',
  tcl: '東涌綫列車',
  ael: '機場快綫',
  sp1900: 'SP1900',
  ktrain: 'K-Train',
  disney: '迪士尼綫列車',
  ctrain: 'C-Train',
  strain: 'S-Train',
  rtrain: 'R-Train',
  qtrain: 'Q-Train',
});

function metroTrainDesignName(design) {
  return metroT(`metro.design.${design.id}`, METRO_TRAIN_DESIGN_NAMES[design.id] || design.id);
}

// A design's picture as the game draws it (metro-surface-lines.js metroTrainDesignArtFor), in a box
// `w` x `h` px: its power-of-two canvas, the car in its middle, at the size that fits a car (some
// 390 x 250 px of it, every design the same) in the box.
function metroTrainDesignPicture(design, view, w, h, alt = '') {
  const art = typeof metroTrainDesignArtFor === 'function' ? metroTrainDesignArtFor(design.id)?.[view] : null;
  if (!art) return '';
  const staged = typeof resolveModelAssetPath === 'function' ? resolveModelAssetPath(art.path) : art.path;
  const src = typeof resolveBundledAssetPath === 'function' ? resolveBundledAssetPath(staged) : staged;
  const [cw, ch] = art.size || [512, 256];
  const k = Math.min(w / 390, h / 250);
  return `<span class="metro-buy-pic" style="width:${w}px;height:${h}px"><img src="${metroUiEscape(src)}" alt="${metroUiEscape(alt)}" draggable="false" loading="lazy" style="width:${Math.round(cw * k)}px;height:${Math.round(ch * k)}px"></span>`;
}

function renderMetroBuyChooser(line, state) {
  if (!METRO_TRAIN_DESIGNS.some((d) => d.id === metroUiState.buyDesignId)) metroUiState.buyDesignId = metroLastDesignId;
  const chosen = getMetroTrainDesign(metroUiState.buyDesignId);
  const view = METRO_BUY_VIEWS.includes(metroUiState.buyView) ? metroUiState.buyView : METRO_BUY_VIEWS[0];
  const rows = METRO_TRAIN_DESIGNS.map((d) => {
    const selected = d.id === chosen.id;
    return `
      <button type="button" role="option" aria-selected="${selected}" class="transport-buy-row${selected ? ' is-selected' : ''}" data-transport-action="metro-buy-select" data-line-id="${metroUiEscape(line.id)}" data-design-id="${metroUiEscape(d.id)}">
        <span class="transport-buy-thumb">${metroTrainDesignPicture(d, METRO_BUY_VIEWS[0], 76, 58)}</span>
        <span class="transport-buy-name"><strong>${metroUiEscape(metroTrainDesignName(d))}</strong><small>${metroUiEscape(metroT('metro.buy.rowStats', '載客 {capacity} · {year} 年', { capacity: d.capacity.toLocaleString(), year: d.year }))}</small></span>
        <span class="transport-buy-price">${metroUiEscape(metroUiMoney(d.price))}</span>
      </button>`;
  }).join('');
  const owned = state.trains.filter((v) => metroTrainDesignOf(v).id === chosen.id).length;
  // 每條綫幾多列車: this line's trains and as many as it runs (metro.js getMetroLineMaxTrains) - on
  // the track by its length, said under the button
  const onLine = getMetroLineTrains(line, state).length;
  const max = getMetroLineMaxTrains(line, state);
  const full = onLine >= max;
  const byLength = max < METRO.maxTrainsPerLine;
  const limitNote = full
    ? metroT('metro.buy.fullNote', '呢條綫已經有 {max} 列車，滿晒：總站一次只可以掉頭一列車，再加只會喺總站排隊。延長條綫就可以行多啲。', { max })
    : byLength ? metroT('metro.buy.limitNote', '呢條綫最多行 {max} 列車：總站一次只可以掉頭一列車，條綫越長行得越多。', { max }) : '';
  const spec = (label, value) => `<dt>${metroUiEscape(label)}</dt><dd>${metroUiEscape(value)}</dd>`;
  const turn = metroT('metro.buy.turn', '撳一下轉方向');
  const name = metroTrainDesignName(chosen);
  const close = metroT('metro.buy.close', '收埋');
  return `
    <div class="transport-buy-window metro-buy-window">
      <div class="transport-buy-bar">
        <strong>${metroUiEscape(metroT('metro.buy.title', '揀列車車款'))}</strong>
        <span class="transport-buy-for">${metroUiEscape(metroT('metro.buy.forLine', '加落「{line}」', { line: line.name }))}
          <button type="button" class="transport-buy-for-clear" data-transport-action="metro-buy-close" aria-label="${metroUiEscape(close)}" title="${metroUiEscape(close)}">✕</button></span>
      </div>
      <div class="transport-buy-layout">
        <div class="transport-buy-list" role="listbox" aria-label="${metroUiEscape(metroT('metro.buy.title', '揀列車車款'))}">${rows}</div>
        <div class="transport-buy-detail">
          <button type="button" class="transport-buy-picture" data-transport-action="metro-buy-turn" title="${metroUiEscape(turn)}" aria-label="${metroUiEscape(turn)}">
            ${metroTrainDesignPicture(chosen, view, 220, 142, name)}
            <span aria-hidden="true">⟳</span>
          </button>
          <div class="transport-buy-title">${metroUiEscape(name)}</div>
          <p class="transport-buy-desc">${metroUiEscape(metroT(`metro.design.${chosen.id}.desc`, ''))}</p>
          <dl class="transport-buy-specs">
            ${spec(metroT('metro.buy.price', '售價'), metroUiMoney(chosen.price))}
            ${spec(metroT('metro.buy.capacity', '載客量'), metroT('metro.buy.capacityValue', '每列 {count} 人', { count: chosen.capacity.toLocaleString() }))}
            ${spec(metroT('metro.buy.upkeep', '保養費'), metroT('metro.buy.upkeepValue', '每列每月 ${cost}', { cost: chosen.upkeep }))}
            ${spec(metroT('metro.buy.year', '投入服務'), metroT('metro.buy.yearValue', '{year} 年', { year: chosen.year }))}
            ${spec(metroT('metro.buy.owned', '已有'), metroT('metro.buy.ownedValue', '{count} 列', { count: owned }))}
            ${spec(metroT('metro.buy.onLine', '呢條綫'), metroT('metro.buy.onLineValue', '{count} / {max} 列', { count: onLine, max }))}
          </dl>
          <button class="transport-btn primary transport-buy-go" type="button" data-transport-action="metro-buy-go" data-line-id="${metroUiEscape(line.id)}" data-design-id="${metroUiEscape(chosen.id)}"${full ? ' disabled' : ''}>${metroUiEscape(full ? metroT('metro.buy.full', '呢條綫滿晒車') : metroT('metro.buy.buy', '買呢款（${price}）', { price: chosen.price.toLocaleString() }))}</button>
          ${limitNote ? `<p class="metro-buy-limit">${metroUiEscape(limitNote)}</p>` : ''}
        </div>
      </div>
    </div>`;
}

function metroUiEscape(value) {
  return typeof transportEscapeHtml === 'function' ? transportEscapeHtml(value)
    : String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function metroUiMoney(value, signed = false) {
  return typeof transportFormatMoney === 'function' ? transportFormatMoney(value, signed) : `$${Math.round(value)}`;
}

// A line at a glance: how often a train calls, its round trip, this month so far and last month.
function getMetroLineSummary(line, state = getMetroState()) {
  const trains = getMetroLineTrains(line, state);
  const schedule = getMetroLineSchedule(line, state);
  const cycle = schedule ? schedule.cycle : 0;
  return {
    trains,
    stations: getMetroLineStations(line, state),
    cycleMinutes: cycle,
    headwayMinutes: trains.length ? cycle / trains.length : 0,
    aboard: trains.reduce((sum, v) => sum + v.aboard, 0),
    passengers: line.monthToDatePassengers || 0,
    revenue: line.monthToDateRevenue || 0,
    last: (line.history || []).at(-1) || null,
  };
}

function renderMetroLineCard(line, state) {
  const s = getMetroLineSummary(line, state);
  const id = metroUiEscape(line.id);
  const expanded = metroUiState.expandedLineId === line.id;
  const suspended = line.status === 'suspended';
  const metric = (label, value) => `<div class="transport-metric"><span>${metroUiEscape(label)}</span><strong>${metroUiEscape(value)}</strong></div>`;
  // (a 環狀綫: one way round, its lap instead of a round trip)
  const circular = typeof isMetroLineCircular === 'function' && isMetroLineCircular(line, s.stations.length);
  const metrics = [
    metric(metroT('metro.ui.headway', '班次'), s.trains.length ? metroT('metro.ui.headwayValue', '每 {n} 分鐘', { n: Math.max(1, Math.round(s.headwayMinutes)) }) : '—'),
    metric(circular ? metroT('transit.circular.lap', '行一圈') : metroT('metro.ui.roundTrip', '來回'), `${Math.round(s.cycleMinutes)} min`),
    metric(metroT('metro.ui.passengers', '本月乘客'), Math.round(s.passengers).toLocaleString()),
    metric(metroT('metro.ui.revenue', '本月收入'), metroUiMoney(s.revenue)),
    metric(metroT('metro.ui.lastCost', '上月成本'), s.last ? metroUiMoney(s.last.cost) : '—'),
    metric(metroT('metro.ui.lastNet', '上月盈虧'), s.last ? metroUiMoney(s.last.net, true) : '—'),
    // a line through a 轉車站: how many came on from other lines last month
    ...(s.stations.some((st) => getMetroStationLines(st, state).length > 1)
      ? [metric(metroT('metro.ui.lastTransfers', '上月轉綫乘客'), s.last ? Math.round(s.last.transfers || 0).toLocaleString() : '—')] : []),
  ].join('');
  // each station: where it is, its queue for this line, the other lines calling (a 轉車站) in their
  // colours, last month's property income, and its name to change
  const stations = !expanded ? '' : `
    <div class="transport-route-fleet">
      ${s.stations.map((station, i) => {
        const others = getMetroStationLines(station, state).filter((l) => l.id !== line.id);
        const dots = others.map((l) => `<i class="transport-line-swatch" style="--route-color:${metroUiEscape(l.color)}" title="${metroUiEscape(l.name)}"></i>`).join('');
        const property = station.lastPropertyIncome > 0 ? ` · 🏠 ${metroUiEscape(metroUiMoney(station.lastPropertyIncome))}` : '';
        return `
        <div class="metro-station-row">
          <button class="transport-route-vehicle" type="button" data-transport-action="metro-locate-station" data-station-id="${metroUiEscape(station.id)}">
            <span>${i + 1}. Ⓜ ${metroUiEscape(station.name)} ${dots}</span>
            <span>👥 ${Math.round(station.waitingByLine?.[line.id] || 0).toLocaleString()}${property}</span>
          </button>
          <button class="transport-btn metro-station-rename" type="button" data-transport-action="metro-rename-station" data-station-id="${metroUiEscape(station.id)}" title="${metroUiEscape(metroT('metro.ui.renameStation', '車站改名'))}">✎</button>
        </div>`;
      }).join('')}
      ${s.trains.map((v) => `
        <button class="transport-route-vehicle" type="button" data-transport-action="metro-watch" data-vehicle-id="${metroUiEscape(v.id)}" title="${metroUiEscape(metroT('metro.ui.watchHint', '實時監控'))}">
          <span>📹 🚇 ${metroUiEscape(v.id)} · ${metroUiEscape(metroTrainDesignName(metroTrainDesignOf(v)))}</span>
          <span>👤 ${Math.round(v.aboard || 0).toLocaleString()} / ${metroTrainDesignOf(v).capacity.toLocaleString()}</span>
          <span>${metroUiEscape(metroUiMoney(v.monthToDateRevenue || 0))}</span>
        </button>`).join('')}
    </div>`;
  const statusKey = suspended ? 'suspended' : 'active';
  const chooser = metroUiState.buyLineId === line.id ? renderMetroBuyChooser(line, state) : '';
  const maxTrains = getMetroLineMaxTrains(line, state);
  return `
    <article class="transport-route" style="--route-color:${metroUiEscape(line.color)}">
      <div class="transport-route-head">
        <div>
          <div class="transport-route-name">🚇 ${metroUiEscape(line.name)} · ${circular ? '⟳ ' : ''}${metroUiEscape([...s.stations.map((st) => st.name), ...(line.offMap && typeof getMetroOffMapName === 'function' ? [getMetroOffMapName(line.offMap)] : []), ...(circular ? [s.stations[0]?.name] : [])].join(circular ? ' → ' : ' – '))}</div>
          <button class="transport-route-fleet-toggle${expanded ? ' is-open' : ''}" type="button" data-transport-action="metro-toggle-stations" data-line-id="${id}">${s.stations.length} Ⓜ · ${s.trains.length} 🚇 ${expanded ? '▴' : '▾'}</button>
        </div>
        ${typeof renderTransportSparkline === 'function' ? renderTransportSparkline(line.history, line.color) : ''}
        <span class="transport-status" data-status="${statusKey}">${metroUiEscape(typeof t === 'function' ? t(`transport.status.${statusKey}`) : statusKey)}</span>
      </div>
      ${renderMetroOffMapPicker(line)}
      ${stations}
      ${typeof renderTransportIssue !== 'function' ? '' : suspended
        ? renderTransportIssue(metroT('metro.issue.suspended', '地鐵綫暫停中，列車唔會開出。'), `<button class="transport-btn" type="button" data-transport-action="metro-toggle" data-line-id="${id}">${metroUiEscape(t('transport.resume'))}</button>`)
        : line.circular && line.surface && s.stations.length >= 3 && !getMetroLineSchedule(line, state)
          ? renderTransportIssue(metroT('transit.circular.issueNoWay', '路軌冇由「{last}」兜返「{first}」：{kind}行唔到（要由出站嗰邊返入頭站）。', { last: s.stations.at(-1)?.name || '', first: s.stations[0]?.name || '', kind: metroT('transit.circular.kind.metro', '環狀綫') }), '')
        : s.trains.length === 0
          ? renderTransportIssue(metroT('metro.issue.noTrains', '未有列車行走：加一列車先有乘客。'), `<button class="transport-btn primary" type="button" data-transport-action="metro-buy" data-line-id="${id}">${metroUiEscape(metroT('metro.ui.addTrain', '＋加列車'))}</button>`)
        // (more trains than the line runs: bought before the limit, or the line since cut short)
        : s.trains.length > maxTrains
          ? renderTransportIssue(metroT('metro.issue.tooManyTrains', '車太多：呢條綫最多行 {max} 列，而家有 {count} 列。多出嘅會喺總站排隊，短綫仲會塞死。減列車或者延長條綫。', { max: maxTrains, count: s.trains.length }), `<button class="transport-btn" type="button" data-transport-action="metro-sell-one" data-line-id="${id}">${metroUiEscape(metroT('metro.ui.sellOne', '減列車'))}</button>`)
          : ''}
      <div class="transport-metrics">${metrics}</div>
      <div class="transport-actions">
        <button class="transport-btn primary" type="button" data-transport-action="metro-buy" data-line-id="${id}" aria-expanded="${chooser ? 'true' : 'false'}">${metroUiEscape(metroT('metro.ui.buyChoose', '加列車…'))}</button>
        <button class="transport-btn" type="button" data-transport-action="metro-sell-one" data-line-id="${id}"${s.trains.length ? '' : ' disabled'}>${metroUiEscape(metroT('metro.ui.sellOne', '減列車'))}</button>
        <button class="transport-btn" type="button" data-transport-action="metro-extend" data-line-id="${id}">${metroUiEscape(metroT('metro.ui.extend', '延長'))}</button>
        ${typeof renderTransitCircularToggle === 'function' ? renderTransitCircularToggle('metro', line) : ''}
        <button class="transport-btn" type="button" data-transport-action="metro-rename" data-line-id="${id}">${metroUiEscape(metroT('metro.ui.rename', '改名'))}</button>
        <button class="transport-btn" type="button" data-transport-action="metro-toggle" data-line-id="${id}">${metroUiEscape(typeof t === 'function' ? t(suspended ? 'transport.resume' : 'transport.suspend') : (suspended ? 'Resume' : 'Suspend'))}</button>
        <button class="transport-btn danger" type="button" data-transport-action="metro-delete" data-line-id="${id}">${metroUiEscape(typeof t === 'function' ? t('transport.delete') : 'Delete')}</button>
      </div>
      ${chooser}
    </article>`;
}

// 區外站: the district the line runs on to, from those off that side of the map, and the leg out there.
function renderMetroOffMapPicker(line) {
  if (!line.offMap || typeof getRegionDestinations !== 'function') return '';
  const options = getRegionDestinations()[line.offMap.side].map((destination) => `
    <option value="${metroUiEscape(destination.id)}" ${destination.id === line.offMap.destination ? 'selected' : ''}>${metroUiEscape(getRegionDestinationName(destination.id))}${destination.km > 0 ? ` · ${destination.km} km` : ''}</option>`).join('');
  return `
      <div class="transport-offmap-picker">
        <label>${metroUiEscape(metroT('transport.offMap.destination', '目的地'))} <select data-metro-offmap-line="${metroUiEscape(line.id)}">${options}</select></label>
        <small>${metroUiEscape(metroT('transport.offMap.leg', '區外一程：每程 {tiles} 格', { tiles: getMetroOffMapLegTiles(line.offMap) }))}</small>
      </div>`;
}

// The routes window's change events for the metro (a line's district off the map).
function handleMetroUiChange(event) {
  const select = event.target?.closest?.('[data-metro-offmap-line]');
  if (!select) return false;
  setMetroLineOffMapDestination(select.dataset.metroOffmapLine, select.value);
  return true;
}

// The routes tab's metro section.
function renderMetroLinesSection() {
  if (typeof getMetroState !== 'function') return '';
  if (!isMetroUnlocked()) {
    const population = Math.round(Number(typeof city !== 'undefined' ? city.population : 0) || 0);
    return `<div class="transport-empty">${metroUiEscape(metroT('metro.ui.locked', '城市人口要有 {need} 先可以起地鐵（而家 {now}）。', { need: METRO.unlockPopulation.toLocaleString(), now: population.toLocaleString() }))}</div>`;
  }
  const state = getMetroState();
  const cards = state.lines.length
    ? state.lines.map((line) => renderMetroLineCard(line, state)).join('')
    : `<div class="transport-empty">${metroUiEscape(metroT('metro.ui.empty', '未有地鐵綫：先喺路邊起兩個地鐵站，再用「地鐵綫」工具由一個站撳去另一個站。'))}</div>`;
  return `
    <div class="transport-actions">
      <button class="transport-btn primary" type="button" data-transport-action="metro-new-line">${metroUiEscape(metroT('metro.ui.newLine', '新增地鐵綫'))}</button>
      <button class="transport-btn" type="button" data-transport-action="metro-new-station">${metroUiEscape(metroT('metro.ui.newStation', '起地鐵站（${cost}）', { cost: METRO.stationCost.toLocaleString() }))}</button>
    </div>
    <p class="transport-depots">${metroUiEscape(metroT('metro.ui.stations', '地鐵站 {n} 個 · 列車 {trains} 列', { n: state.stations.length, trains: state.trains.length }))}</p>
    <p class="transport-depots">${metroUiEscape(state.lastPropertyIncome > 0
      ? metroT('metro.ui.property', '鐵路加物業：上月車站附近地價升值收入 ${amount}。', { amount: Math.round(state.lastPropertyIncome).toLocaleString() })
      : metroT('metro.ui.propertyHint', '鐵路加物業：有列車行走嘅站，附近住宅同商業地價升值，公司每月分一份（通車一年後到足）。'))}</p>
    <p class="transport-depots">${metroUiEscape(state.grantBalance > 0
      ? metroT('metro.ui.grant', '政府地鐵撥款餘額 ${amount}：起站、掘隧道同買列車會先用撥款。', { amount: Math.round(state.grantBalance).toLocaleString() })
      : metroT('metro.ui.grantHint', '公司資金唔夠？可以喺立法會提出「地下鐵路撥款」，由市庫注資起地鐵。'))}</p>
    <div class="transport-routes">${cards}</div>`;
}

function metroUiToast(text, kind = 'info') {
  if (typeof showToast === 'function') showToast(text, kind);
}

function locateMetroStation(station) {
  if (!station || !activeScene?.cameras?.main || typeof getTileFaceGeometry !== 'function') return;
  const face = getTileFaceGeometry(station.row, station.col, activeScene.offsetX, activeScene.offsetY);
  activeScene.cameras.main.centerOn(face.center.x, face.center.y);
  if (typeof isTouchUiProfile === 'function' && isTouchUiProfile() && typeof mobileClosePanel === 'function') mobileClosePanel();
}

function pickMetroTool(tool) {
  if (typeof isTouchUiProfile === 'function' && isTouchUiProfile() && typeof mobileSelectTool === 'function') { mobileSelectTool(tool); return; }
  if (typeof selectTransportModeTool === 'function') selectTransportModeTool(tool);
  else document.querySelector(`[data-tool="${tool}"]`)?.click();
}

// The metro actions of the transport windows: true when it was one of them.
function handleMetroUiAction(action, button) {
  if (!String(action || '').startsWith('metro-')) return false;
  const state = getMetroState();
  const lineId = button.dataset.lineId;
  const line = lineId && state.lines.find((l) => l.id === lineId);
  if (action === 'metro-new-line') {
    pickMetroTool('metro-line');
    // the first click starts a new line, even on the end of another (a 轉車站 to start from)
    metroLineDraft = { forceNew: true };
    metroUiToast(metroT('metro.toast.newLineHow', '撳一個地鐵站，再一個個撳落去，就起到地鐵綫；再撳最後一個站完成。'), 'info');
    return true;
  }
  if (action === 'metro-new-station') {
    pickMetroTool('metro-station');
    return true;
  }
  if (action === 'metro-watch') {
    if (typeof openVehicleTrackingWindow === 'function') openVehicleTrackingWindow('metro', button.dataset.vehicleId);
    return true;
  }
  if (action === 'metro-toggle-stations') {
    metroUiState.expandedLineId = metroUiState.expandedLineId === lineId ? '' : lineId;
  } else if (action === 'metro-buy' && line) {
    // the buying list for this line (again: shut)
    metroUiState.buyLineId = metroUiState.buyLineId === line.id ? '' : line.id;
  } else if (action === 'metro-buy-close') {
    metroUiState.buyLineId = '';
  } else if (action === 'metro-buy-select') {
    metroUiState.buyDesignId = button.dataset.designId || '';
  } else if (action === 'metro-buy-turn') {
    const i = METRO_BUY_VIEWS.indexOf(metroUiState.buyView);
    metroUiState.buyView = METRO_BUY_VIEWS[(i + 1) % METRO_BUY_VIEWS.length];
  } else if (action === 'metro-buy-go' && line) {
    const result = buyMetroTrain(line.id, button.dataset.designId);
    const price = result.design.price.toLocaleString();
    if (result.ok) metroUiToast(metroT('metro.toast.boughtDesign', '買咗一列{name}（${price}）。', { name: metroTrainDesignName(result.design), price }), 'success');
    else metroUiToast(result.code === 'full'
      ? (result.max < METRO.maxTrainsPerLine
        ? metroT('metro.toast.fullTrack', '「{line}」最多行 {n} 列車：總站一次只可以掉頭一列車。延長條綫就可以行多啲。', { line: line.name, n: result.max })
        : metroT('metro.toast.full', '每條綫最多 {n} 列車。', { n: METRO.maxTrainsPerLine }))
      : metroT('metro.toast.funds', '公司資金唔夠買列車（要 ${price}）。', { price }), 'warning');
  } else if (action === 'metro-sell-one' && line) {
    if (typeof window !== 'undefined' && !window.confirm(metroT('metro.confirmSell', '賣出「{name}」一列列車？', { name: line.name }))) return true;
    const value = sellOneMetroTrain(line.id);
    metroUiToast(metroT('metro.toast.sold', '賣咗一列列車，收返 ${value}。', { value: Math.round(value).toLocaleString() }), 'info');
  } else if (action === 'metro-extend' && line) {
    pickMetroTool('metro-line');
    const ends = getMetroLineStations(line, state);
    // (a line off the map carries on from its first station, at the front)
    const last = line.offMap ? ends[0] : ends.at(-1);
    metroLineDraft = line.offMap ? { lineId: line.id, prepend: true } : { lineId: line.id };
    metroUiToast(metroT('metro.line.extend', '延長「{line}」：撳下一個站；再撳「{name}」完成。', { line: line.name, name: last?.name || '' }), 'info');
    return true;
  } else if (action === 'metro-rename' && line) {
    if (typeof showTextPromptDialog === 'function') {
      showTextPromptDialog(metroT('metro.ui.renamePrompt', '地鐵綫名稱'), line.name || '').then((input) => {
        if (input === null) return;
        line.name = String(input).trim().slice(0, 40) || line.name;
        if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
        refreshMetroUi();
      }).catch((error) => console.warn('[metro line rename]', error));
    }
    return true;
  } else if (action === 'metro-toggle' && line) {
    setMetroLineSuspended(line.id, line.status !== 'suspended');
  } else if (action === 'metro-delete' && line) {
    if (typeof window !== 'undefined' && !window.confirm(metroT('metro.confirmDelete', '取消「{name}」？佢嘅列車會即刻賣出，車站留低。', { name: line.name }))) return true;
    const value = removeMetroLine(line.id);
    metroUiToast(metroT('metro.toast.lineClosed', '地鐵綫取消咗，賣列車收返 ${value}。', { value: Math.round(value).toLocaleString() }), 'info');
  } else if (action === 'metro-rename-station') {
    const station = getMetroStationById(button.dataset.stationId, state);
    if (station && typeof showTextPromptDialog === 'function') {
      showTextPromptDialog(metroT('metro.ui.renameStationPrompt', '地鐵站名稱'), station.name || '').then((input) => {
        if (input === null) return;
        // (left empty: named after its place again, transit-station-names.js)
        renameTransitStation('metro', station, input);
        refreshMetroUi();
      }).catch((error) => console.warn('[metro station rename]', error));
    }
    return true;
  } else if (action === 'metro-locate-station') {
    locateMetroStation(getMetroStationById(button.dataset.stationId, state));
    return true;
  }
  refreshMetroUi();
  return true;
}

function refreshMetroUi() {
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
}
