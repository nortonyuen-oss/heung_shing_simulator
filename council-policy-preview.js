const COUNCIL_POLICY_METADATA = Object.freeze({
  cleanAir: { issues: { environment: 2, business: -0.5 }, tags: ['clean_air', 'regulation'], leadOfficialIds: ['observatory_head', 'treasury_head'] },
  roadRepair: { issues: { roads: 2, business: 1 }, leadOfficialIds: ['chief_executive', 'treasury_head'] },
  publicSafety: { issues: { public_safety: 2, governance: 0.5 }, leadOfficialIds: ['police_head', 'treasury_head'] },
  smallBusiness: { issues: { business: 2, tax: 1 }, leadOfficialIds: ['treasury_head', 'chief_executive'] },
  greenParks: { issues: { parks_culture: 2, environment: 1 }, leadOfficialIds: ['culture_head', 'treasury_head'] },
  educationReform: { issues: { education: 2, business: 0.5 }, leadOfficialIds: ['chief_executive', 'treasury_head'] },
  scienceDevelopment: { issues: { science: 2, education: 1, business: 1 }, leadOfficialIds: ['chief_executive', 'treasury_head'] },
  industrialBuildingRevitalization: { issues: { business: 2, roads: -1, environment: 0.75 }, tags: ['deregulation', 'industrial_growth'], leadOfficialIds: ['treasury_head', 'chief_executive'] },
  strongCountryManufacturing: { issues: { science: 2, education: 1, business: 1, finance: -0.75 }, tags: ['subsidy', 'industrial_growth', 'innovation'], leadOfficialIds: ['chief_executive', 'treasury_head'] },
  smokingBan: { issues: { health: 2, governance: 1, business: -0.25 }, tags: ['healthcare', 'regulation', 'smoking_restriction'], leadOfficialIds: ['chief_executive', 'police_head'] },
  schoolHealthProgram: { issues: { health: 1.5, education: 1.5 }, leadOfficialIds: ['chief_executive', 'treasury_head'] },
  tourismPromotion: { issues: { tourism: 2, parks_culture: 0.5, business: 1 }, leadOfficialIds: ['culture_head', 'treasury_head'] },
  foreignInvestmentIncentive: { issues: { business: 2, finance: 1, tax: 0.5 }, leadOfficialIds: ['treasury_head', 'chief_executive'] },
  districtCouncilElection: { issues: { governance: 2 }, leadOfficialIds: ['chief_executive', 'treasury_head'] },
  icac: { issues: { governance: 2, business: 0.5 }, leadOfficialIds: ['chief_executive', 'police_head'] },
  legislativeCouncilElection: { issues: { governance: 3 }, leadOfficialIds: ['chief_executive', 'treasury_head'] },
  stockExchangeAct: { issues: { business: 2, finance: 1 }, leadOfficialIds: ['treasury_head', 'chief_executive'] },
  elderlyTwoDollarFare: { issues: { health: 0.5, business: 0.75, governance: 0.5, finance: -0.5 }, tags: ['elderly', 'welfare', 'subsidy', 'public_transport'], leadOfficialIds: ['councillor_religion', 'treasury_head'] },
  arcticPenguinReserve: { issues: { tourism: 1.5, environment: 0.5, science: -1, finance: -0.5 }, tags: ['photo_spot', 'penguin', 'energy_waste', 'scientific_nonsense'], leadOfficialIds: ['councillor_tourism', 'observatory_head'] },
  busSeatbeltMandate: { issues: { public_safety: 1.25, governance: -0.5, roads: -0.25 }, tags: ['regulation', 'public_transport', 'safety_belt', 'bureaucracy'], leadOfficialIds: ['police_head', 'treasury_head'] },
  transportOperatingSubsidy: { issues: { roads: 1.5, business: 0.5, finance: -1 }, tags: ['subsidy', 'public_transport'], leadOfficialIds: ['treasury_head', 'chief_executive'] },
  // 福利法案 (welfare.js)
  elderlyLivingAllowance: { issues: { health: 1, governance: 0.5, finance: -1 }, tags: ['elderly', 'welfare', 'subsidy'], leadOfficialIds: ['councillor_religion', 'treasury_head'] },
  lowIncomeFamilySubsidy: { issues: { governance: 0.75, business: 0.5, finance: -1 }, tags: ['family', 'welfare', 'subsidy'], leadOfficialIds: ['councillor_democracy', 'treasury_head'] },
  publicHousingRentSupport: { issues: { governance: 0.75, finance: -0.75 }, tags: ['welfare', 'subsidy', 'community'], leadOfficialIds: ['councillor_democracy', 'treasury_head'] },
  communityHealthSubsidy: { issues: { health: 2, finance: -0.75 }, tags: ['healthcare', 'welfare', 'subsidy'], leadOfficialIds: ['councillor_religion', 'treasury_head'] },
  youthEmploymentScheme: { issues: { business: 1, education: 0.5, finance: -0.5 }, tags: ['education', 'welfare', 'volunteer'], leadOfficialIds: ['councillor_liberty', 'treasury_head'] },
  footballLeagueSystem: { issues: { parks_culture: 1.5, tourism: 1, business: 0.75, public_safety: -0.5 }, tags: ['football', 'sports_event', 'city_super_league', 'community', 'crowding'], leadOfficialIds: ['culture_head', 'police_head'] },
  nightBazaarWeekend: { issues: { tourism: 1.5, business: 1, parks_culture: 0.75, public_safety: -0.25, environment: -0.25 }, tags: ['food', 'night_view', 'festival', 'community', 'crowding'], leadOfficialIds: ['culture_head', 'treasury_head'] },
});

const COUNCIL_VOTING_OFFICIAL_IDS = Object.freeze(
  COUNCIL_OFFICIAL_DEFS.filter((official) => official.role === 'councillor').map((official) => official.id),
);

function getCouncilPolicyDefinition(policyId) {
  return CITY_POLICY_DEFS.find((policy) => policy.id === policyId) ?? null;
}

function getCouncilPolicyDisplayYear(policyId) {
  const enactedYear = Number(city.council?.policyStates?.[policyId]?.enactedYear);
  const active = typeof isPolicyActive === 'function'
    ? isPolicyActive(policyId)
    : city.activePolicies?.[policyId] === true;
  return active && Number.isFinite(enactedYear) && enactedYear > 0
    ? Math.floor(enactedYear)
    : Math.floor(Number(city.year) || 1900);
}

function getCouncilPolicyDisplayTitle(policyId) {
  const policy = getCouncilPolicyDefinition(policyId);
  if (!policy) return policyId;
  return t(policy.titleKey, { year: getCouncilPolicyDisplayYear(policyId) });
}

function getCouncilPolicyEstimatedMonthlyCost(policyId) {
  const policy = getCouncilPolicyDefinition(policyId);
  if (!policy) return 0;
  let cost = Number(policy.monthlyBase || 0);
  if (policyId === 'cleanAir') cost += city.industrialCount * 4;
  if (policyId === 'roadRepair') cost += roadTileCount * 0.12;
  if (policyId === 'greenParks') cost += countPolicyParks() * 12;
  if (policyId === 'educationReform') cost += countEducationBuildings() * 24;
  if (policyId === 'scienceDevelopment') cost += city.industrialCount * 5;
  if (policyId === 'industrialBuildingRevitalization') cost += city.industrialCount * 3;
  if (policyId === 'strongCountryManufacturing') cost += city.industrialCount * 8;
  if (policyId === 'smokingBan') cost += Math.ceil(city.population / 2500) * 8;
  if (policyId === 'schoolHealthProgram') cost += countSchoolHealthProgramBuildings() * 18;
  if (policyId === 'elderlyTwoDollarFare') cost += Math.ceil(city.population / 1000) * 9;
  if (policyId === 'arcticPenguinReserve') cost += Math.ceil(city.population / 5000) * 6;
  if (policyId === 'busSeatbeltMandate') cost += Math.ceil(roadTileCount / 100) * 4;
  if (policyId === 'nightBazaarWeekend') cost += countNightBazaarGroundTiles() * 6;
  if (policyId === 'transportOperatingSubsidy' && typeof getTransportOperatingSubsidyDue === 'function') cost += getTransportOperatingSubsidyDue();
  if (typeof isWelfarePolicy === 'function' && isWelfarePolicy(policyId)) cost += getWelfareMonthlyCost(policyId) - policy.monthlyBase;
  return Math.round(cost);
}

function getCouncilIssueNeed(issueId) {
  const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
  if (issueId === 'finance') return city.budget < 0 ? 1 : clamp01(1 - city.budget / Math.max(10000, city.monthlyExpenses * 6));
  if (issueId === 'tax') return clamp01((Number(city.taxRate || 0.09) - 0.07) / 0.09);
  if (issueId === 'roads') return clamp01((city.trafficIndex ?? 0) * 1.4);
  if (issueId === 'public_safety') return clamp01((city.crimeRateIndex ?? 0) * 1.5);
  if (issueId === 'environment') return clamp01((city.pollution ?? 0) / 80);
  if (issueId === 'parks_culture') return clamp01((1 - (city.happiness ?? 0.5)) * 0.8 + (1 - getDepartmentFunding('parks')) * 0.5);
  if (issueId === 'education') return clamp01(1 - (city.educationAverageLevel ?? 0));
  if (issueId === 'health') return clamp01(Math.max(1 - (city.healthIndex ?? 0.5), city.epidemicSeverity ?? 0));
  if (issueId === 'business') return clamp01(Math.max((city.unemploymentRate ?? 0) * 4, -(city.demandC ?? 0)));
  if (issueId === 'tourism') return clamp01((city.pollution ?? 0) / 120 + (1 - (city.happiness ?? 0.5)) * 0.5);
  if (issueId === 'governance') return clamp01(1 - (city.ruleOfLawIndex ?? 0));
  if (issueId === 'science') return clamp01(1 - (city.scienceIndustryShare ?? 0));
  if (issueId === 'disaster_readiness') return clamp01(Math.max(city.epidemicSeverity ?? 0, typeof getTyphoonDisasterPressure === 'function' ? getTyphoonDisasterPressure() : 0));
  return 0.25;
}

function getCouncilPolicyNeedScore(policyId) {
  const metadata = COUNCIL_POLICY_METADATA[policyId];
  if (!metadata) return 0;
  let weightedNeed = 0;
  let totalWeight = 0;
  Object.entries(metadata.issues).forEach(([issueId, effect]) => {
    if (effect <= 0) return;
    weightedNeed += getCouncilIssueNeed(issueId) * effect;
    totalWeight += effect;
  });
  return totalWeight > 0 ? weightedNeed / totalWeight : 0;
}

function getCouncilPolicyFiscalScore(official, policyCost) {
  const netBefore = Number(city.monthlyIncome || 0) - Number(city.monthlyExpenses || 0);
  const projectedNet = netBefore - policyCost;
  const pressure = projectedNet >= 0 ? 0 : Math.min(2, Math.abs(projectedNet) / Math.max(250, city.monthlyIncome * 0.15));
  const multipliers = { austerity: 1.35, balanced: 1, spending: 0.65 };
  return -pressure * (multipliers[official.fiscalPreference] ?? 1);
}

function getCouncilPolicyPosition(policyId, officialId) {
  const policy = getCouncilPolicyDefinition(policyId);
  const metadata = COUNCIL_POLICY_METADATA[policyId];
  const official = getCouncilOfficialDefinition(officialId);
  if (!policy || !metadata || !official) return null;
  const ideology = Object.entries(metadata.issues).reduce(
    (sum, [issueId, effect]) => sum + Number(official.issueWeights?.[issueId] ?? 0) * effect,
    0,
  );
  const need = getCouncilPolicyNeedScore(policyId) * 2;
  const cost = getCouncilPolicyEstimatedMonthlyCost(policyId);
  const fiscal = getCouncilPolicyFiscalScore(official, cost);
  const score = ideology + need + fiscal;
  const stance = score >= 1.5 ? 'support' : (score <= -1 ? 'oppose' : 'reserve');
  const strongestReason = fiscal <= -1 && Math.abs(fiscal) >= Math.abs(ideology)
    ? 'fiscal'
    : (ideology >= 1.5 ? 'values' : (need >= 1.2 ? 'need' : 'uncertain'));
  return {
    officialId,
    policyId,
    stance,
    score,
    confidence: Math.min(1, Math.abs(score) / 5 * (0.6 + official.stubbornness * 0.1)),
    reasonCode: strongestReason,
    components: { ideology, need, fiscal },
  };
}

function getCouncilPolicyAdvisorOpinion(policyId, officialId) {
  const official = getCouncilOfficialDefinition(officialId);
  if (!official) return null;
  const cost = getCouncilPolicyEstimatedMonthlyCost(policyId);
  const need = getCouncilPolicyNeedScore(policyId);
  const fiscal = getCouncilPolicyFiscalScore(official, cost);
  const stance = officialId === 'treasury_head'
    ? (fiscal <= -1 ? 'concern' : 'support')
    : (need >= 0.45 ? 'support' : 'concern');
  return {
    officialId,
    stance,
    messageKey: `council.advice.${officialId}.${stance}`,
    params: { cost: councilMoney(cost), policy: getCouncilPolicyDisplayTitle(policyId) },
  };
}

function getCouncilPolicyPreview(policyId) {
  const policy = getCouncilPolicyDefinition(policyId);
  const metadata = COUNCIL_POLICY_METADATA[policyId];
  if (!policy || !metadata) return null;
  const cost = getCouncilPolicyEstimatedMonthlyCost(policyId);
  const active = isPolicyActive(policyId);
  const motion = active ? 'repeal' : 'enact';
  const currentNet = Number(city.monthlyIncome || 0) - Number(city.monthlyExpenses || 0);
  return {
    policy,
    metadata,
    cost,
    currentNet,
    projectedNet: currentNet + (active ? cost : -cost),
    active,
    available: isPolicyAvailable(policyId),
    advisors: metadata.leadOfficialIds.map((id) => getCouncilPolicyAdvisorOpinion(policyId, id)).filter(Boolean),
    positions: COUNCIL_VOTING_OFFICIAL_IDS.map((id) => (
      typeof getCouncilMotionPosition === 'function'
        ? getCouncilMotionPosition('policy', policyId, motion, id, `preview:${city.tick}`)
        : getCouncilPolicyPosition(policyId, id)
    )).filter(Boolean),
  };
}
