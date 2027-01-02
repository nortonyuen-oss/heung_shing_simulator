async function renameInspectedBuilding() {
  if (!activeScene || !lastInspectTile) return;

  const info = resolveBuildingRecordForInspect(activeScene, lastInspectTile.row, lastInspectTile.col);
  if (!info.bData || !info.anchorId || !buildingData[info.anchorId]) {
    showToast(t('toast.noBuildingToName'), 'warning');
    return;
  }

  const currentName = getBuildingCustomName(buildingData[info.anchorId]);
  // window.prompt() is not implemented by Electron/Chromium (unlike
  // alert/confirm) - it returns null immediately with no dialog shown at
  // all, silently no-opping this whole feature. showTextPromptDialog is the
  // app's own in-page modal (already used for "Save As"), which actually works.
  const next = await showTextPromptDialog(t('prompt.buildingName'), currentName);
  if (next === null) return;

  const trimmed = next.trim().slice(0, 30);
  if (trimmed) {
    buildingData[info.anchorId].customName = trimmed;
    showToast(t('toast.buildingNamed', { name: trimmed }), 'info');
  } else {
    delete buildingData[info.anchorId].customName;
    showToast(t('toast.buildingNameCleared'), 'info');
  }

  showInspectPanel(activeScene, lastInspectTile.row, lastInspectTile.col);
}

// ── 地鐵站 (metro.js) ─────────────────────────────────────────────────────────
// A station's tiles (an entrance, a platform's five, a 地面站's or 高架站's row each side) show the
// station: its name, its kind, the lines calling there, who waits, its share of the property round
// it last month - and it can be renamed here (Norton, 2026-11-07).
function inspectMetroStationAt(row, col) {
  return typeof getMetroStationAt === 'function' ? getMetroStationAt(row, col) : null;
}

function buildMetroStationInspectHtml(row, col) {
  const station = inspectMetroStationAt(row, col);
  if (!station || typeof metroT !== 'function') return '';
  const kind = station.elevated ? metroT('inspect.metro.elevated', '高架站')
    : station.surface && !station.underground ? metroT('inspect.metro.ground', '地面站')
      : metroT('inspect.metro.underground', '地底站');
  const lines = typeof getMetroStationLines === 'function' ? getMetroStationLines(station) : [];
  const lineHtml = lines.length
    ? lines.map((l) => `<span style="color:${/^#[0-9a-f]{6}$/i.test(l.color || '') ? l.color : '#ccc'}">●</span> ${escapeHtml(l.name || '')}`).join('<br>')
    : `<span class="insp-muted">${metroT('inspect.metro.noLine', '未有地鐵綫停呢個站')}</span>`;
  const waiting = typeof getMetroStationWaiting === 'function' ? Math.round(getMetroStationWaiting(station)) : 0;
  return `
    <div class="insp-section">
      <div class="insp-bldg-name" style="color:#e2231a">🚇 ${escapeHtml(station.name || '')}</div>
      <div class="insp-row insp-muted">${kind}${lines.length > 1 ? ` · ${metroT('inspect.metro.interchange', '轉車站')}` : ''}</div>
      <div class="insp-row">${lineHtml}</div>
      <div class="insp-row insp-muted">${metroT('inspect.metro.waiting', '候車：{n} 人', { n: waiting.toLocaleString() })}</div>
      <div class="insp-row insp-muted">${metroT('inspect.metro.property', '上月鐵路物業收入：${value}', { value: (Number(station.lastPropertyIncome) || 0).toLocaleString() })}</div>
      <button class="insp-action-btn" type="button" onclick="renameInspectedMetroStation()">${metroT('inspect.metro.rename', '改站名')}</button>
    </div>`;
}

async function renameInspectedMetroStation() {
  if (!activeScene || !lastInspectTile) return;
  const station = inspectMetroStationAt(lastInspectTile.row, lastInspectTile.col);
  if (!station || typeof showTextPromptDialog !== 'function') return;
  const next = await showTextPromptDialog(metroT('metro.ui.renameStationPrompt', '地鐵站名稱'), station.name || '');
  if (next === null) return;
  const trimmed = String(next).trim().slice(0, 40);
  if (trimmed) station.name = trimmed;
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (typeof refreshMetroUi === 'function') refreshMetroUi();
  showInspectPanel(activeScene, lastInspectTile.row, lastInspectTile.col);
}

// ── Zone growth eligibility breakdown ────────────────────────────────────────
// Commercial wealth tier (L/M/H/UH) is still gated by a per-tile minimums
// checklist (quality/land value/scenic/environment/economy, plus stock-
// exchange/airport proximity for UH) that was never surfaced anywhere in the
// UI, so a tile could look "maxed out" on the visible top-of-panel stats
// while silently failing an invisible one. This renders every factor that
// feeds COMMERCIAL_H_MINIMUMS/COMMERCIAL_UH_MINIMUMS side by side with both
// tiers' thresholds. Residential no longer has an equivalent checklist - its
// wealth tier comes entirely from the wealth district the tile sits in (see
// sim-wealth-districts.js) - so it gets a district readout instead.
const ZONE_ELIGIBILITY_FACTOR_LABEL_KEYS = {
  quality: 'inspect.factorQuality',
  landValue: 'inspect.factorLandValue',
  scenic: 'inspect.factorScenic',
  environment: 'inspect.factorEnvironment',
  health: 'inspect.factorHealth',
  economy: 'inspect.factorEconomy',
  pollution: 'inspect.factorPollution',
  stockExchange: 'inspect.factorStockExchange',
  airport: 'inspect.factorAirport',
};

const WEALTH_DISTRICT_NAME_KEYS = {
  commoner: 'inspect.wealthDistrictCommoner',
  middleClass: 'inspect.wealthDistrictMiddleClass',
  wealthy: 'inspect.wealthDistrictWealthy',
  ultraRich: 'inspect.wealthDistrictUltraRich',
};

function getZoneEligibilityFactorThreshold(minimums, factorKey) {
  if (!minimums) return null;
  if (factorKey === 'pollution') {
    return Number.isFinite(minimums.maxPollution) ? { value: minimums.maxPollution, isMax: true } : null;
  }
  return Number.isFinite(minimums[factorKey]) ? { value: minimums[factorKey], isMax: false } : null;
}

function renderZoneEligibilityMark(threshold, actualValue) {
  if (!threshold) return '<span class="insp-muted">—</span>';
  const pass = threshold.isMax ? actualValue <= threshold.value : actualValue >= threshold.value;
  return `<span class="${pass ? 'insp-ok' : 'insp-fail'}">${pass ? '✓' : '✗'}</span>`;
}

function zonePassesMinimums(factors, minimums) {
  if (!minimums) return true;
  return Object.entries(minimums).every(([key, threshold]) => (
    key === 'maxPollution' ? (factors.pollution ?? 1) <= threshold : (factors[key] ?? 0) >= threshold
  ));
}

// Residential: which wealth district this tile is in, and that district's
// base L/M/H/UH odds, adjusted for local market nuisance.
function buildResidentialWealthDistrictHtml(row, col, record = null) {
  const context = typeof createResidentialQualityContext === 'function' ? createResidentialQualityContext() : null;
  const factors = getResidentialSiteFactors(row, col, Math.max(record?.footprintCols ?? 1, record?.footprintRows ?? 1), context);
  const tierKey = factors.wealthDistrictTier ?? 'commoner';
  const districtName = t(WEALTH_DISTRICT_NAME_KEYS[tierKey] ?? WEALTH_DISTRICT_NAME_KEYS.commoner);
  const probabilities = { ...(RESIDENTIAL_WEALTH_DISTRICT_PROBABILITIES[tierKey]
    ?? RESIDENTIAL_WEALTH_DISTRICT_PROBABILITIES.commoner) };
  probabilities.UH *= factors.marketUltraRichWeight ?? 1;
  const totalWeight = Object.values(probabilities).reduce((sum, weight) => sum + weight, 0) || 1;
  const oddsText = ['UH', 'H', 'M', 'L']
    .filter((tier) => probabilities[tier] > 0)
    .map((tier) => `${tier} ${Math.round(probabilities[tier] / totalWeight * 100)}%`)
    .join(' · ');

  return `
    <div class="insp-section">
      <div class="insp-row insp-muted" style="font-weight:bold">${t('inspect.wealthDistrictTitle')}</div>
      <div class="insp-row insp-ok">📍 ${districtName}</div>
      <div class="insp-row insp-muted">${oddsText}</div>
      <div class="insp-row insp-muted" style="font-size:10px">${t('inspect.wealthDistrictHint')}</div>
      ${buildPublicMarketResidentialInspectHtml(row, col, record, tierKey)}
    </div>`;
}

function buildPublicMarketInspectHtml(row, col) {
  if (typeof getPublicMarketState !== 'function') return '';
  const market = getPublicMarketState().markets.get(`${row}:${col}`);
  if (!market) return '';
  const statusKey = !market.roadConnected ? 'market.noRoad'
    : !market.powered || market.availability <= 0 ? 'market.noPower'
      : market.availability < 1 ? 'market.limitedPower' : 'market.operating';
  return `<div class="insp-section">
    <div class="insp-row ${market.availability > 0 ? 'insp-ok' : 'insp-warn'}">${t(statusKey)}</div>
    <div class="insp-row">${t('market.customers', { value: Math.round(market.servedResidents).toLocaleString() })}</div>
    <div class="insp-row">${t('market.occupancy', { value: Math.round(market.occupancy * 100) })}</div>
    <div class="insp-row">${t('market.rent', { value: Math.round(market.rent) })}</div>
    <div class="insp-row">${t('market.upkeep', { value: market.upkeep })}</div>
    <div class="insp-row ${market.net >= 0 ? 'insp-ok' : 'insp-warn'}">${t('market.net', { value: `${market.net >= 0 ? '+' : '−'}$${Math.abs(Math.round(market.net))}` })}</div>
    <div class="insp-row insp-muted">${t('market.effects')}</div>
    <div class="insp-row insp-muted">${t('market.traffic')}</div>
  </div>`;
}

// 福利 (welfare.js): the city's welfare coverage and who each bill in force reaches, on a 社區中心
function buildWelfareInspectHtml() {
  if (typeof getWelfareState !== 'function') return '';
  const state = getWelfareState();
  const n = (value) => Math.round(value).toLocaleString();
  const coverage = Math.round(state.coverage * 100);
  const bills = WELFARE_POLICY_IDS.filter((id) => state.bills[id]?.active)
    .map((id) => `<div class="insp-row insp-muted">${t('welfare.billLine', { name: getCouncilPolicyDisplayTitle(id), value: n(state.bills[id].beneficiaries) })}</div>`).join('');
  return `<div class="insp-section">
    <div class="insp-row ${coverage >= 60 ? 'insp-ok' : 'insp-warn'}">${t('welfare.coverage', { value: coverage, needy: n(state.needy), reached: n(state.reached) })}</div>
    <div class="insp-row insp-muted">${t('welfare.centreReach', { value: n(state.centreReached || 0) })}</div>
    ${bills || `<div class="insp-row insp-muted">${t('welfare.noBills')}</div>`}
  </div>`;
}

// 舊樓 (welfare.js): a home's age and condition, and below the repair mark the two ways out
function buildOldBuildingInspectHtml(id, record) {
  if (typeof getOldBuildingCondition !== 'function' || typeof OLD_BUILDING_TUNING === 'undefined') return '';
  const condition = getOldBuildingCondition(record);
  const built = Number(record?.builtMonthIndex);
  const now = typeof getCityMonthIndex === 'function' ? getCityMonthIndex() : built;
  const years = Number.isFinite(built) ? Math.max(0, Math.floor((now - built) / 12)) : 0;
  const dangerous = condition < OLD_BUILDING_TUNING.dangerousBelow;
  const canRepair = condition < OLD_BUILDING_TUNING.repairTo;
  const safeId = String(id).replace(/[^0-9:]/g, '');
  return `<div class="insp-row ${dangerous ? 'insp-warn' : 'insp-muted'}">${t('oldBuilding.state', { years, condition: Math.round(condition) })}</div>
    ${dangerous ? `<div class="insp-row insp-warn">${t('oldBuilding.dangerous')}</div>` : ''}
    ${canRepair ? `<div class="insp-row">
      <button class="insp-action-btn" type="button" onclick="repairOldBuilding('${safeId}')">${t('oldBuilding.repair', { cost: getOldBuildingRepairCost(record).toLocaleString() })}</button>
      <button class="insp-action-btn" type="button" onclick="redevelopOldBuilding('${safeId}')">${t('oldBuilding.rebuild')}</button>
    </div>` : ''}`;
}

// 貨櫃貨運 (port-freight.js): this port's cargo, where it comes from, and the trucks past homes
function buildContainerPortInspectHtml(portId) {
  if (typeof getPortFreightState !== 'function') return '';
  const state = getPortFreightState();
  const port = state.ports.find((entry) => entry.id === portId);
  if (!port) return '';
  const n = (value) => Math.round(value).toLocaleString();
  const share = Math.round(state.residentialShare * 100);
  if (!port.roadConnected) {
    return `<div class="insp-section"><div class="insp-row insp-warn">${t('port.noRoad')}</div></div>`;
  }
  return `<div class="insp-section">
    <div class="insp-row ${port.teu > 0 ? 'insp-ok' : 'insp-warn'}">${t('port.throughput', { teu: n(port.teu), capacity: n(port.capacity) })}</div>
    <div class="insp-row">${t('port.sources', { local: n(port.local), transit: n(port.transit) })}</div>
    ${port.source > port.capacity ? `<div class="insp-row insp-warn">${t('port.full', { source: n(port.source) })}</div>` : ''}
    ${port.transit === 0 ? `<div class="insp-row insp-muted">${t('port.noTransit')}</div>` : ''}
    <div class="insp-row ${share >= 30 ? 'insp-warn' : 'insp-muted'}">${t('port.trucks', { trucks: n(state.trucks), share })}</div>
    <div class="insp-row insp-muted">${t('port.dues', { dues: n(state.dues), jobs: n(state.jobs) })}</div>
    <button class="insp-action-btn" type="button" onclick="flashPortFreightRoutes()">${t('port.showRoutes')}</button>
  </div>`;
}

function buildPublicMarketResidentialInspectHtml(row, col, record, districtTier = 'commoner') {
  if (typeof getPublicMarketResidentialEffect !== 'function') return '';
  const effect = getPublicMarketResidentialEffect(row, col,
    record?.footprintCols ?? 1, record?.footprintRows ?? 1,
    getPublicMarketResidentialTier(row, col, districtTier));
  if (!effect.nearby) return '';
  const points = effect.qualityBonus * 100;
  const value = `${points >= 0 ? '+' : '−'}${Math.abs(points).toFixed(1)}`;
  return `<div class="insp-row ${points < 0 ? 'insp-warn' : points > 0 ? 'insp-ok' : 'insp-muted'}">${t('market.residentialEffect', { value })}</div>
    ${points < 0 ? `<div class="insp-row insp-muted">${t('market.ultraRichNuisance')}</div>` : ''}`;
}

// 公屋／居屋 are not zoned by group (Norton 2026-12-22): no density next to their name.
function isUnclassedHousingTile(zone, row, col) {
  return zone === ZONE_RES && typeof getHousingZoneType === 'function' && getHousingZoneType(row, col) !== 'private';
}

// Commercial (Norton 2026-12-22): each site's land grade is the highest of M/H/UH whose checklist
// passes (else L), and the grade alone sets the L/M/H/UH odds (COMMERCIAL_LAND_TIER_ODDS).
// 丙類 land stops at M, 乙類 at H; only 甲類 reaches UH.
function formatCommercialTierOdds(weights) {
  return COMMERCIAL_TIERS
    .filter((tier) => weights[tier] > 0)
    .map((tier) => `${tier} ${Math.round(weights[tier] * 100)}%`)
    .join(t('inspect.landGradeOddsJoin')) || '—';
}

function buildCommercialEligibilityHtml(row, col, bData, anchorRow, anchorCol, density) {
  const footprintCols = bData ? (bData.footprintCols ?? 1) : 1;
  const footprintRows = bData ? (bData.footprintRows ?? 1) : 1;
  const footprintSize = Math.max(footprintCols, footprintRows);
  const targetRow = bData ? anchorRow : row;
  const targetCol = bData ? anchorCol : col;

  const factors = getCommercialSiteFactors(targetRow, targetCol, footprintSize, createCommercialQualityContext());
  const checklists = [['M', COMMERCIAL_M_MINIMUMS], ['H', COMMERCIAL_H_MINIMUMS], ['UH', COMMERCIAL_UH_MINIMUMS]];
  const factorKeys = ['quality', 'landValue', 'scenic', 'environment', 'economy', 'stockExchange', 'airport', 'pollution'];

  const rows = factorKeys.map((key) => {
    const value = factors[key] ?? 0;
    const thresholds = checklists.map(([, minimums]) => getZoneEligibilityFactorThreshold(minimums, key));
    if (!thresholds.some(Boolean)) return '';
    const label = t(ZONE_ELIGIBILITY_FACTOR_LABEL_KEYS[key]);
    const pct = `${Math.round(clampUnit(value) * 100)}%`;
    const marks = checklists.map(([tier], index) => `${tier}${renderZoneEligibilityMark(thresholds[index], value)}`).join(' ');
    return `<div class="insp-row insp-muted">${label} ${pct} ${marks}</div>`;
  }).join('');

  const grade = getCommercialLandTier(factors, density);
  const gradeAtHighDensity = getCommercialLandTier(factors, DENSITY_HIGH);
  const tierOrder = COMMERCIAL_TIERS.indexOf.bind(COMMERCIAL_TIERS);
  const capNote = tierOrder(gradeAtHighDensity) <= tierOrder(grade) ? ''
    : density <= DENSITY_LOW ? t('inspect.landGradeCapLow', { grade: gradeAtHighDensity })
      : t('inspect.landGradeCapMedium');
  const tallGrade = grade === 'H' || grade === 'UH';
  const odds = bData
    ? t('inspect.landGradeOdds', { odds: formatCommercialTierOdds(getCommercialTierWeights(factors, density, getSelectableCommercialModels(footprintCols, footprintRows))) })
    : t('inspect.landGradeOddsEmpty', { odds: formatCommercialTierOdds(COMMERCIAL_LAND_TIER_ODDS[grade]) });
  const lotNote = !tallGrade ? ''
    : bData && footprintSize === 1 ? t('inspect.landGradeSmallLot')
      : !bData ? t('inspect.landGradeGapPark')
        : '';
  const note = (text, cls = 'insp-muted') => (text ? `<div class="insp-row ${cls}" style="font-size:10px">${text}</div>` : '');

  return `
    <div class="insp-section">
      <div class="insp-row insp-muted" style="font-weight:bold">${t('inspect.growthEligibilityTitle')}</div>
      ${rows}
      <div class="insp-divider"></div>
      <div class="insp-row ${grade === 'L' ? 'insp-muted' : 'insp-ok'}" style="font-weight:bold">${t('inspect.landGrade', { grade })}</div>
      <div class="insp-row">${odds}</div>
      ${note(capNote, 'insp-warn')}
      ${note(lotNote)}
      ${note(t('inspect.economyIsCitywide'))}
      ${note(t('inspect.scenicIncludesBuilt'))}
    </div>`;
}

// Builds the "what drives this tile's wealth tier" panel section for a zoned
// residential/commercial tile. Returns '' for every other zone type.
function buildZoneEligibilityHtml(zone, row, col, bData, anchorRow, anchorCol, density) {
  if (zone === ZONE_RES) return buildResidentialWealthDistrictHtml(bData ? anchorRow : row, bData ? anchorCol : col, bData);
  if (zone === ZONE_COM) return buildCommercialEligibilityHtml(row, col, bData, anchorRow, anchorCol, density);
  return '';
}

// ── Inspect panel (click-to-inspect mode) ────────────────────────────────────

function showInspectPanel(scene, row, col, pointer = null) {
  lastInspectTile = { row, col };
  const panel   = document.getElementById('inspect-panel');
  const content = document.getElementById('inspect-content');
  if (!panel || !content) return;

  const id      = getTileId(row, col);
  const terrain = mapData[row][col];
  const tileHeight = getTileHeight(row, col);
  const zone    = zoneMap[row]?.[col] ?? ZONE_NONE;
  const powered = !!powerMap[row]?.[col];
  const svc     = serviceMap.get(id);
  const tree    = treeMap.get(id);

  const inspectRecord = resolveBuildingRecordForInspect(scene, row, col);
  const hasBldg = inspectRecord.hasBldg;
  const bData = inspectRecord.bData;
  const buildingPowered = bData?.type === 'public_market'
    ? !!powerMap[inspectRecord.anchorRow]?.[inspectRecord.anchorCol] : powered;

  const ZONE_COLORS   = { [ZONE_RES]:'#66ff88', [ZONE_COM]:'#6699ff', [ZONE_IND]:'#ffcc33' };
  const INFRA_LABELS  = {
    power_plant_coal: `⚡ ${t('building.coalPlant')}`,
    power_plant_solar: `☀️ ${t('building.solarPlant')}`,
    fire_station: `🚒 ${t('building.fireStation')}`,
    police_station: `👮 ${t('building.policeStation')}`,
    primary_school: `🏫 ${t('building.primarySchool')}`,
    secondary_school: `🏫 ${t('building.secondarySchool')}`,
    library: `📚 ${t('building.library')}`,
    community_college: `🎓 ${t('building.communityCollege')}`,
    university: `🎓 ${t('building.university')}`,
    hospital: `🏥 ${t('building.hospital')}`,
    legislative_council: `🏛️ ${t('building.legislativeCouncil')}`,
    stock_exchange: `🏦 ${t('building.stockExchange')}`,
    public_market: `🛒 ${t('building.publicMarket')}`,
    community_centre: `🤝 ${t('building.communityCentre')}`,
    event_ground: `▧ ${t('park.eventGround')}`,
    park_small: `🌳 ${t('building.smallPark')}`,
    park_large: `🌲 ${t('building.largePark')}`,
  };
  const INFRA_DESCS   = {
    power_plant_coal: t('inspect.gridPowerSource', { upkeep: UPKEEP_COAL_PLANT, quality: t('inspect.polluting') }),
    power_plant_solar: t('inspect.gridPowerSource', { upkeep: UPKEEP_SOLAR_PLANT, quality: t('inspect.clean') }),
    fire_station: t('inspect.coverageRadius', { radius: FIRE_STATION_RADIUS, upkeep: UPKEEP_FIRE_STATION }),
    police_station: t('inspect.coverageRadius', { radius: POLICE_STATION_RADIUS, upkeep: UPKEEP_POLICE_STATION }),
    primary_school: t('inspect.educationRadiusBasic', { radius: PRIMARY_SCHOOL_RADIUS, upkeep: UPKEEP_PRIMARY_SCHOOL }),
    secondary_school: t('inspect.educationRadiusBasic', { radius: SECONDARY_SCHOOL_RADIUS, upkeep: UPKEEP_SECONDARY_SCHOOL }),
    library: t('inspect.educationRadiusBasic', { radius: LIBRARY_RADIUS, upkeep: UPKEEP_LIBRARY }),
    community_college: t('inspect.educationRadiusHigher', { radius: COMMUNITY_COLLEGE_RADIUS, upkeep: UPKEEP_COMMUNITY_COLLEGE }),
    university: t('inspect.educationRadiusHigher', { radius: UNIVERSITY_RADIUS, upkeep: UPKEEP_UNIVERSITY }),
    hospital: t('inspect.healthRadius', { radius: HOSPITAL_RADIUS, upkeep: UPKEEP_HOSPITAL }),
    legislative_council: t('inspect.legislativeCouncil'),
    stock_exchange: t('inspect.stockExchange'),
    public_market: t('inspect.publicMarket', { upkeep: SPECIAL_BUILDING_EFFECTS.public_market.upkeep }),
    community_centre: t('inspect.communityCentre', { radius: typeof WELFARE_TUNING !== 'undefined' ? WELFARE_TUNING.communityCentreRadius : 12, upkeep: SPECIAL_BUILDING_EFFECTS.community_centre.upkeep }),
    event_ground: t('inspect.eventGround', { upkeep: UPKEEP_EVENT_GROUND }),
    park_small: t('inspect.parkRadius', { radius: SMALL_PARK_RADIUS, upkeep: UPKEEP_PARK_SMALL }),
    park_large: t('inspect.parkRadius', { radius: LARGE_PARK_RADIUS, upkeep: UPKEEP_PARK_LARGE }),
  };
  const INFRA_COLORS  = {
    power_plant_coal:'#ffcc44',
    power_plant_solar:'#ffe066',
    fire_station:'#ff7755',
    police_station:'#6699ff',
    primary_school:'#59a9ff',
    secondary_school:'#2f78cc',
    library:'#6f9cd6',
    community_college:'#7a77cc',
    university:'#5f52b4',
    hospital:'#35b98f',
    legislative_council:'#4d6bbf',
    stock_exchange:'#c39a2d',
    public_market:'#699e70',
    community_centre:'#c27a3a',
    event_ground:'#d0bc94',
    park_small:'#58d66a',
    park_large:'#32b457',
  };
  const INFRA_TYPES   = Object.keys(INFRA_LABELS);

  // Build the coord line: prefer building name over raw terrain name
  const bSpriteInsp  = scene.buildingSprites.get(id);
  const spriteKeyInsp = bData?.spriteKey ?? bSpriteInsp?.texture?.key ?? null;
  let coordTitle;
  if (bData) {
    const customName = getBuildingCustomName(bData);
    if (customName) {
      coordTitle = customName;
    } else {
      const tl = getBuildingTypeLabel(bData.type);
      const subLabelKey = bData.type === 'residential' ? getResidentialSubLabelKey(bData) : (bData.level ?? 1);
      const sl = getBuildingSubLabel(bData.type, subLabelKey);
      coordTitle = sl ? `${tl} · ${sl}` : tl;
    }
  } else if (inspectMetroStationAt(row, col)) {
    coordTitle = escapeHtml(inspectMetroStationAt(row, col).name || '');
  } else if (hasBldg) {
    coordTitle = t('building.generic');
  } else if (tree) {
    coordTitle = (tree.age ?? 0) >= TREE_MATURE_AGE ? 'Mature Tree' : 'Young Tree';
  } else {
    coordTitle = getTerrainName(terrain);
  }

  const indicators = getInspectIndicators(row, col);
  const landValuePct = `${Math.round(indicators.landValue * 100)}%`;
  const happinessPct = `${Math.round(indicators.happiness * 100)}%`;
  const healthScore = typeof getLocalHealthScore === 'function' ? getLocalHealthScore(row, col) : (svc?.health ?? 0);
  const healthPct = `${Math.round(clampUnit(healthScore) * 100)}%`;
  const hospitalCoveragePct = `${Math.round(clampUnit(svc?.health ?? 0) * 100)}%`;
  const healthPollution = typeof getLocalHealthPollutionPressure === 'function' ? getLocalHealthPollutionPressure(row, col) : 0;
  const healthPollutionPct = `${Math.round(clampUnit(healthPollution) * 100)}%`;
  const hospitalUsagePct = `${Math.round(Math.max(0, Math.min(1.35, Number(city.hospitalUtilization ?? 0))) * 100)}%`;
  const epidemicRiskPct = `${Math.round(clampUnit(city.epidemicRisk ?? 0) * 100)}%`;
  const epidemicSeverityPct = `${Math.round(clampUnit(city.epidemicSeverity ?? 0) * 100)}%`;

  let html = `
    <div class="insp-coord">[${row}, ${col}] — ${coordTitle}</div>
    ${spriteKeyInsp && (hasBldg || bData) ? `<div class="insp-sprite-key">${spriteKeyInsp}</div>` : ''}
    <div class="insp-row insp-muted">Terrain height: L${tileHeight} (${tileHeight * 100}m)</div>
    <div class="insp-row">${t('inspect.landValue', { value: landValuePct })}</div>
    <div class="insp-row">${t('inspect.happiness', { value: happinessPct })}</div>
    <div class="insp-row">${t('inspect.health', { value: healthPct })}</div>`;

  if (tree && !bData) {
    html += `<div class="insp-row insp-ok">Tree age: ${tree.age ?? 0}/${TREE_MATURE_AGE} · ${tree.species}</div>`;
  }

  html += buildMetroStationInspectHtml(row, col);

  if (bData) {
    html += `
      <div class="insp-section">
        <button class="insp-action-btn" type="button" onclick="renameInspectedBuilding()">${t('inspect.renameBuilding')}</button>
        ${bData.type === 'legislative_council' ? `<button class="insp-action-btn" type="button" onclick="openLegislativeWindow()">${t('building.legislativeCouncil')}</button>` : ''}
        ${typeof findTurnableLandmark === 'function' && findTurnableLandmark(scene, row, col) ? `<button class="insp-action-btn" type="button" onclick="turnInspectedLandmark()">${t('landmark.turn')}</button>` : ''}
        ${bData.type === 'stock_exchange' ? `<button class="insp-action-btn" type="button" onclick="openStockExchangeWindow()">${t('building.stockExchange')}</button>` : ''}
      </div>`;
    // 貨櫃碼頭 (port-freight.js)
    if (bData.type === 'container_port' || bData.portEstate) {
      html += buildContainerPortInspectHtml((bData.portEstate && getPortEstateGateId(bData.portEstate)) || `${inspectRecord.anchorRow}:${inspectRecord.anchorCol}`);
      // 模組化 (port-estate-city.js): its quay, its phases and how to lengthen it
      if (bData.portEstate) html += buildPortEstateInspectHtml(bData);
    }
    // 航班 (airport-routes.js): the routes, their daily flights and the night curfew
    const airportPart = typeof AIRPORT_PART_TYPES !== 'undefined' && !!AIRPORT_PART_TYPES[bData.type];
    if ((bData.type === 'airport' || bData.type === 'airport_terminal' || bData.type === 'airport_terminal_small'
      || bData.type === 'airport_terminal_medium' || bData.type === 'airport_tower_small' || bData.type === 'airport_tower_large')
      && typeof buildAirportInspectHtml === 'function') html += buildAirportInspectHtml();
    // 機場區 (airport-estate.js): its runways, its phases and how to grow it
    if (airportPart && typeof isAirportEstateTile === 'function' && isAirportEstateTile(inspectRecord.anchorRow, inspectRecord.anchorCol)) {
      html += buildAirportEstateInspectHtml();
    }
    // 郵輪碼頭 (cruise-terminal.js): the month's calls, the passengers and how they get into town
    if (bData.type === 'cruise_terminal' && typeof buildCruiseTerminalInspectHtml === 'function') {
      html += buildCruiseTerminalInspectHtml(`${inspectRecord.anchorRow}:${inspectRecord.anchorCol}`);
    }
    // 港澳碼頭 (macau-terminal.js): its jetfoils, and the press that sends them to 澳門
    if (bData.type === 'macau_terminal' && typeof buildMacauTerminalInspectHtml === 'function') html += buildMacauTerminalInspectHtml(bData.shunTakLot);
    // 九龍城寨文化園區 (walled-city.js): its visitors, its fire cover and its films
    if (bData.type === 'walled_city_park' && typeof buildWalledCityInspectHtml === 'function') html += buildWalledCityInspectHtml();
    // 天壇大佛 (big-buddha.js): on a hill, by bus
    if (bData.type === 'buddha_statue' && typeof buildBigBuddhaInspectHtml === 'function') html += buildBigBuddhaInspectHtml();
  }

  // Infrastructure building
  if (bData && INFRA_TYPES.includes(bData.type)) {
    const isPark = bData.type === 'park_small' || bData.type === 'park_large';
    html += `
      <div class="insp-section">
        <div class="insp-bldg-name" style="color:${INFRA_COLORS[bData.type]}">${INFRA_LABELS[bData.type]}</div>
        <div class="insp-row">${INFRA_DESCS[bData.type]}</div>
        ${bData.type === 'event_ground' ? (typeof buildStreetFoodInspectHtml === 'function' ? buildStreetFoodInspectHtml(activeScene, row, col) : '') : isPark
          ? `<div class="insp-row insp-ok">${t('inspect.nearbyResidentialBoost')}</div>`
          : `<div class="insp-row ${buildingPowered ? 'insp-ok' : 'insp-warn'}">${t('inspect.power', { status: buildingPowered ? t('inspect.powerActive') : t('inspect.powerUnpowered') })}</div>`}
        <div class="insp-row insp-muted">${POWER_PLANT_STATS[bData.type] ? t('inspect.powerAge', { age: formatPowerPlantAge(bData) }) : t('inspect.age', { age: bData.age ?? 0 })}</div>
      </div>`;
    if (bData.type === 'power_plant_coal' || bData.type === 'power_plant_solar') {
      const generation = getPowerPlantGenerationSummary(bData);
      const load = getPowerPlantLoadSummary(bData);
      const powerState = getPowerPlantState(bData);
      html += `
        <div class="insp-section">
          <div class="insp-row insp-ok">${t('inspect.powerGeneration', { output: generation.output, maxOutput: generation.maxOutput })}</div>
          <div class="insp-row ${load.status === 'overloaded' ? 'insp-warn' : 'insp-ok'}">${t('inspect.powerLoad', { load: load.load, maxLoad: load.maxLoad })}</div>
          <div class="insp-row insp-muted">${t('inspect.powerState', { state: t(`inspect.powerState${powerState.charAt(0).toUpperCase()}${powerState.slice(1)}`) })}</div>
          <div class="insp-row insp-muted">${t('inspect.powerRemaining', { remaining: getPowerPlantRemainingMonths(bData) })}</div>
          ${bData.powerWarning ? `<div class="insp-row insp-warn">${t('inspect.powerWarning')}</div>` : ''}
          <div class="insp-row insp-muted">$${getPowerPlantMaintenance(bData)}/mo upkeep</div>
        </div>`;
    }
    if (bData.type === 'public_market') {
      html += buildPublicMarketInspectHtml(inspectRecord.anchorRow, inspectRecord.anchorCol);
    }
    if (bData.type === 'community_centre') html += buildWelfareInspectHtml();
  }

  // Zone / residential building
  if (zone !== ZONE_NONE) {
    const density  = zoneDensityMap[row]?.[col] ?? 1;
    const demand   = zone === ZONE_RES ? city.demandR : zone === ZONE_COM ? city.demandC
      : typeof getIndustrialGrowthDemand === 'function' ? getIndustrialGrowthDemand(row, col, bData) : city.demandI;
    const zColor   = ZONE_COLORS[zone] ?? '#aaa';
    const hasRoad  = hasAdjacentRoad(row, col);

    // Residential no longer labels itself by population-growth level (1/2/3)
    // - wealth tier is now the primary, player-planned classification (see
    // sim-wealth-districts.js), so it's keyed by wealthTier (L/M/H/UH)
    // instead. Commercial/industrial are unrelated to the district system and
    // keep their existing level-keyed display untouched.
    const BLDG_DISPLAY = {
      residential: {
        L: t('building.lowRentResidence'), M: t('building.privateResidence'), H: t('building.wealthyResidence'), UH: t('building.mansion'),
        public: t('building.publicEstate'), hos: t('building.hosCourt'),
      },
      commercial:  { 1: t('building.smallShop'), 2: t('building.commercialBlockIcon'), 3: t('building.officeTowerIcon') },
      industrial:  { 1: t('building.smallFactory'), 2: t('building.industrialComplexIcon'), 3: t('building.heavyIndustryIcon') },
    };
    const BLDG_POP_LABEL = { residential: t('inspect.residents'), commercial: t('inspect.workers'), industrial: t('inspect.workers') };

    let bldgHtml = '';
    if (bData && BLDG_DISPLAY[bData.type]) {
      const isResidentialBldg = bData.type === 'residential';
      const lvl      = bData.level ?? 1;
      const dispKey  = isResidentialBldg ? getResidentialSubLabelKey(bData) : lvl;
      const dispName = bData.type === 'industrial' && isScienceParkIndustrialRecord(bData) ? t('building.sciencePark')
        : BLDG_DISPLAY[bData.type][dispKey] ?? `${getBuildingTypeLabel(bData.type)} ${dispKey}`;
      const popLabel = BLDG_POP_LABEL[bData.type] ?? t('inspect.residents');
      const avgEducation = typeof getAverageEducationForBuilding === 'function'
        ? getAverageEducationForBuilding(bData, inspectRecord.anchorRow, inspectRecord.anchorCol)
        : 0;
      const avgEducationPct = `${Math.round(clampUnit(avgEducation) * 100)}%`;
      const occupancy = isResidentialBldg
        ? (bData.population ?? 0)
        : getBuildingJobCapacity(bData);
      const populationRow = isResidentialBldg
        ? t('inspect.residentPopulation', { population: occupancy.toLocaleString(), label: popLabel })
        : t('inspect.levelPopulation', { level: lvl, population: occupancy.toLocaleString(), label: popLabel });
      bldgHtml = `
        <div class="insp-bldg-name" style="color:${zColor}">${dispName}</div>
        <div class="insp-row insp-muted">${populationRow}</div>
        <div class="insp-row insp-muted">${t('inspect.avgEducation', { value: avgEducationPct })}</div>
        ${isResidentialBldg ? buildOldBuildingInspectHtml(`${inspectRecord.anchorRow}:${inspectRecord.anchorCol}`, bData) : ''}`;
    } else {
      bldgHtml = `<div class="insp-row insp-muted">${t('inspect.emptyLot')}</div>`;
      // 公屋／居屋 come only as whole blocks (housing-types.js): a strip too narrow stays open
      const lotHousingType = zone === ZONE_RES && typeof getHousingZoneType === 'function' ? getHousingZoneType(row, col) : 'private';
      if (lotHousingType !== 'private') bldgHtml += `<div class="insp-row insp-muted">${t(`zone.housingLotTip.${lotHousingType}`)}</div>`;
      if (zone === ZONE_IND && typeof getIndustrialZoneType === 'function' && getIndustrialZoneType(row, col) === 'science') {
        bldgHtml += `<div class="insp-row insp-muted">${t('zone.scienceLotTip')}</div>`;
      }
    }

    html += `
      <div class="insp-section">
        <div class="insp-zone-name" style="color:${zColor}">${getZoneName(zone, row, col)}${isUnclassedHousingTile(zone, row, col) ? '' : ` · ${getDensityLabel(density, zone)}`}</div>
        ${bldgHtml}
        <div class="insp-divider"></div>
        <div class="insp-row ${hasRoad  ? 'insp-ok' : 'insp-fail'}">${t('inspect.roadAccess', { status: hasRoad ? '✓' : t('inspect.needed') })}</div>
        <div class="insp-row ${powered  ? 'insp-ok' : 'insp-warn'}">${t('inspect.power', { status: powered ? '✓' : t('inspect.powerGrowth') })}</div>
        <div class="insp-row">${t('inspect.demand', { demand: `${demand >= 0 ? '+' : ''}${demand.toFixed(2)}` })}</div>
      </div>`;

    html += buildZoneEligibilityHtml(zone, row, col, bData, inspectRecord.anchorRow, inspectRecord.anchorCol, density);

  }

  // 公屋／居屋屋邨: its blocks, open space and facilities (housing-estates.js)
  if (typeof buildHousingEstateInspectHtml === 'function') html += buildHousingEstateInspectHtml(row, col);

  // Service coverage
  if (svc || zone !== ZONE_NONE) {
    html += `
      <div class="insp-section">
        <div class="insp-row ${svc?.fire   ? 'insp-ok' : 'insp-muted'}">🚒 ${svc?.fire   ? t('inspect.fireProtected')  : t('inspect.noFireCover')}</div>
        <div class="insp-row ${svc?.police ? 'insp-ok' : 'insp-muted'}">👮 ${svc?.police ? t('inspect.policeCoverage') : t('inspect.noPoliceCover')}</div>
        <div class="insp-row ${svc?.park   ? 'insp-ok' : 'insp-muted'}">🌳 ${svc?.park >= 3 ? t('inspect.flagshipParkNearby') : svc?.park === 2 ? t('inspect.largeParkNearby') : svc?.park === 1 ? t('inspect.smallParkNearby') : t('inspect.noParkNearby')}</div>
        <div class="insp-row ${svc?.health ? 'insp-ok' : 'insp-muted'}">🏥 ${svc?.health ? t('inspect.hospitalCoverage', { value: hospitalCoveragePct }) : t('inspect.noHospitalCover')}</div>
        <div class="insp-row insp-muted">🧑‍⚕️ ${t('inspect.hospitalUsage', { value: hospitalUsagePct })}</div>
        <div class="insp-row ${city.epidemicSeverity > 0.01 ? 'insp-warn' : 'insp-muted'}">🦠 ${t('inspect.epidemicStatus', { risk: epidemicRiskPct, severity: epidemicSeverityPct })}</div>
        <div class="insp-row insp-muted">🏭 ${t('inspect.healthPollution', { value: healthPollutionPct })}</div>
      </div>`;
  }

  // Power line
  if (powerLineSet.has(id)) html += `<div class="insp-row insp-warn" style="margin-top:4px">${t('inspect.powerLineOnTile')}</div>`;

  content.innerHTML = html;
  panel.style.display = 'block';
  positionInspectPanel(panel, pointer);
}

function refreshInspectPanelLanguage() {
  const panel = document.getElementById('inspect-panel');
  if (!panel || panel.style.display === 'none' || !activeScene || !lastInspectTile) return;
  showInspectPanel(activeScene, lastInspectTile.row, lastInspectTile.col);
}

function positionInspectPanel(panel, pointer) {
  if (!pointer) {
    panel.style.left = '';
    panel.style.top = '';
    panel.style.transform = '';
    return;
  }

  const pad = 14;
  const margin = 8;
  const clientX = pointer.event?.clientX ?? pointer.x;
  const clientY = pointer.event?.clientY ?? pointer.y;

  panel.style.transform = 'none';

  const width = panel.offsetWidth || 230;
  const height = panel.offsetHeight || 180;
  let left = clientX + pad;
  let top = clientY + pad;

  if (left + width + margin > window.innerWidth) {
    left = clientX - width - pad;
  }
  if (top + height + margin > window.innerHeight) {
    top = clientY - height - pad;
  }

  panel.style.left = `${Math.max(margin, left)}px`;
  panel.style.top = `${Math.max(margin, top)}px`;
}

// ── Park textures ─────────────────────────────────────────────────────────────
