// Stable council data shared by comments, voting, events, saves, and future AI news.
// Display names and copy belong in i18n; never use them as persistence keys.

const COUNCIL_SCHEMA_VERSION = 2;

const COUNCIL_ISSUE_IDS = Object.freeze([
  'finance',
  'tax',
  'roads',
  'public_safety',
  'environment',
  'parks_culture',
  'education',
  'health',
  'business',
  'tourism',
  'governance',
  'science',
  'disaster_readiness',
]);

const COUNCIL_OFFICIAL_DEFS = Object.freeze([
  {
    id: 'chief_executive',
    nameKey: 'official.chief_executive.name',
    titleKey: 'official.chief_executive.title',
    role: 'chair',
    portrait: 'UI/officials/chiefExecutive.PNG',
    voteWeight: 0,
    coreBeliefKey: 'official.chief_executive.belief',
    tone: 'pragmatic',
    fiscalPreference: 'balanced',
    stubbornness: 3,
    expertise: ['finance', 'governance'],
    issueWeights: { finance: 1, governance: 2, public_safety: 1, health: 1 },
    likes: ['problem_solving', 'public_approval', 'balanced_government'],
    dislikes: ['gridlock', 'low_public_approval'],
    specialEventIds: [],
  },
  {
    id: 'treasury_head',
    nameKey: 'official.treasury_head.name',
    titleKey: 'official.treasury_head.title',
    role: 'official',
    portrait: 'UI/officials/headOfTreasury.PNG',
    voteWeight: 0,
    coreBeliefKey: 'official.treasury_head.belief',
    tone: 'formal',
    fiscalPreference: 'austerity',
    stubbornness: 5,
    expertise: ['finance', 'tax', 'business'],
    issueWeights: { finance: 2, tax: 2, business: 1, governance: 1 },
    likes: ['tax_cut', 'surplus', 'credit_rating', 'gdp_growth', 'stock_growth'],
    dislikes: ['deficit', 'debt', 'unfunded_welfare'],
    specialEventIds: ['treasury_sweetener', 'treasury_pay_cut'],
  },
  {
    id: 'police_head',
    nameKey: 'official.police_head.name',
    titleKey: 'official.police_head.title',
    role: 'official',
    portrait: 'UI/officials/headOfPoliceForce.PNG',
    voteWeight: 0,
    coreBeliefKey: 'official.police_head.belief',
    tone: 'formal',
    fiscalPreference: 'balanced',
    stubbornness: 5,
    expertise: ['public_safety', 'governance'],
    issueWeights: { public_safety: 2, governance: 1 },
    likes: ['cctv', 'police_funding', 'prison', 'law_and_order'],
    dislikes: ['crime', 'riot', 'police_budget_cut'],
    specialEventIds: ['police_reinforcement_request'],
  },
  {
    id: 'observatory_head',
    nameKey: 'official.observatory_head.name',
    titleKey: 'official.observatory_head.title',
    role: 'official',
    portrait: 'UI/officials/headOfObservatory.PNG',
    voteWeight: 0,
    coreBeliefKey: 'official.observatory_head.belief',
    tone: 'pragmatic',
    fiscalPreference: 'austerity',
    stubbornness: 5,
    expertise: ['environment', 'disaster_readiness'],
    issueWeights: { environment: 2, disaster_readiness: 2, science: 1 },
    likes: ['trees', 'clean_air', 'solar_power', 'energy_saving', 'recycling'],
    dislikes: ['air_conditioning', 'nuclear_power', 'energy_waste'],
    specialEventIds: ['observatory_natural_cooling'],
  },
  {
    id: 'culture_head',
    nameKey: 'official.culture_head.name',
    titleKey: 'official.culture_head.title',
    role: 'official',
    portrait: 'UI/officials/headOfLeisureAndCulturalService.PNG',
    voteWeight: 0,
    coreBeliefKey: 'official.culture_head.belief',
    tone: 'enthusiastic',
    fiscalPreference: 'spending',
    stubbornness: 3,
    expertise: ['parks_culture', 'tourism'],
    issueWeights: { parks_culture: 2, tourism: 1, environment: 1 },
    likes: ['concert', 'pop_culture', 'film_festival', 'parks', 'carnival', 'fireworks', 'flower_show', 'arts_festival'],
    dislikes: ['culture_budget_cut', 'cancelled_event', 'dull_city'],
    specialEventIds: ['culture_international_star'],
  },
  {
    id: 'councillor_democracy',
    nameKey: 'official.councillor_democracy.name',
    titleKey: 'official.councillor_democracy.title',
    role: 'councillor',
    portrait: 'UI/officials/councilMember-democracyParty.PNG',
    voteWeight: 1,
    coreBeliefKey: 'official.councillor_democracy.belief',
    tone: 'outspoken',
    fiscalPreference: 'spending',
    stubbornness: 4,
    expertise: ['governance', 'education', 'health'],
    issueWeights: { governance: 2, education: 2, health: 2, public_safety: -1, business: -1 },
    likes: ['welfare', 'public_healthcare', 'education', 'democracy', 'transparency'],
    dislikes: ['police_expansion', 'surveillance', 'corporate_privilege'],
    specialEventIds: ['democracy_filibuster'],
  },
  {
    id: 'councillor_liberty',
    nameKey: 'official.councillor_liberty.name',
    titleKey: 'official.councillor_liberty.title',
    role: 'councillor',
    portrait: 'UI/officials/councilMamber-freedom.PNG',
    voteWeight: 1,
    coreBeliefKey: 'official.councillor_liberty.belief',
    tone: 'measured',
    fiscalPreference: 'austerity',
    stubbornness: 3,
    expertise: ['tax', 'business', 'science'],
    issueWeights: { tax: 2, business: 2, science: 1, governance: -1 },
    likes: ['privatization', 'tax_cut', 'startup', 'technology', 'free_market'],
    dislikes: ['bureaucracy', 'regulation', 'subsidy'],
    specialEventIds: ['liberty_civil_service_cut'],
  },
  {
    id: 'councillor_business',
    nameKey: 'official.councillor_business.name',
    titleKey: 'official.councillor_business.title',
    role: 'councillor',
    portrait: 'UI/officials/councilMember-business.PNG',
    voteWeight: 1,
    coreBeliefKey: 'official.councillor_business.belief',
    tone: 'confident',
    fiscalPreference: 'balanced',
    stubbornness: 4,
    expertise: ['business', 'finance', 'tourism'],
    issueWeights: { business: 2, finance: 2, tourism: 1, tax: 1 },
    likes: ['luxury_housing', 'luxury_retail', 'luxury_hotel', 'finance', 'international_brand', 'high_end_tourism'],
    dislikes: ['tax_increase', 'labour_regulation', 'low_end_city_image'],
    specialEventIds: ['business_market_confidence', 'business_ceremony_qipao'],
  },
  {
    id: 'councillor_tourism',
    nameKey: 'official.councillor_tourism.name',
    titleKey: 'official.councillor_tourism.title',
    role: 'councillor',
    portrait: 'UI/officials/councilMember-tourism.PNG',
    voteWeight: 1,
    coreBeliefKey: 'official.councillor_tourism.belief',
    tone: 'enthusiastic',
    fiscalPreference: 'balanced',
    stubbornness: 2,
    expertise: ['tourism', 'parks_culture', 'environment'],
    issueWeights: { tourism: 2, parks_culture: 2, environment: 1, business: 1 },
    likes: ['waterfront', 'food', 'festival', 'landmark', 'night_view', 'photo_spot'],
    dislikes: ['pollution', 'derelict_building', 'ugly_industry'],
    specialEventIds: ['tourism_record_selfie'],
  },
  {
    id: 'councillor_religion',
    nameKey: 'official.councillor_religion.name',
    titleKey: 'official.councillor_religion.title',
    role: 'councillor',
    portrait: 'UI/officials/councilMember-religion.PNG',
    voteWeight: 1,
    coreBeliefKey: 'official.councillor_religion.belief',
    tone: 'conservative',
    fiscalPreference: 'balanced',
    stubbornness: 3,
    expertise: ['health', 'education', 'disaster_readiness'],
    issueWeights: { health: 2, education: 1, disaster_readiness: 2, governance: 1 },
    likes: ['family', 'elderly', 'education', 'volunteer', 'community', 'healthcare'],
    dislikes: ['gambling', 'drugs', 'violence'],
    specialEventIds: ['religion_disaster_mutual_aid'],
  },
]);

const COUNCIL_OFFICIAL_IDS = Object.freeze(COUNCIL_OFFICIAL_DEFS.map((official) => official.id));

// Directed relationships: a source's opinion of a target. Missing pairs default to zero.
const COUNCIL_INITIAL_RELATIONSHIPS = Object.freeze({
  treasury_head: { councillor_business: 30, observatory_head: 10 },
  police_head: { councillor_democracy: -45 },
  observatory_head: { treasury_head: 10 },
  culture_head: { councillor_tourism: 35, councillor_religion: 20 },
  councillor_democracy: { police_head: -45, councillor_business: -20 },
  councillor_business: { treasury_head: 30, councillor_democracy: -20, culture_head: 10 },
  councillor_tourism: { culture_head: 35 },
  councillor_religion: { culture_head: 20 },
});

const COUNCIL_SPECIAL_EVENT_DEFS = Object.freeze([
  { id: 'treasury_sweetener', ownerId: 'treasury_head', cooldownMonths: 12, trigger: 'treasury_high' },
  { id: 'treasury_pay_cut', ownerId: 'treasury_head', cooldownMonths: 6, trigger: 'deficit_severe' },
  { id: 'police_reinforcement_request', ownerId: 'police_head', cooldownMonths: 6, trigger: 'crime_high' },
  { id: 'observatory_natural_cooling', ownerId: 'observatory_head', cooldownMonths: 3, trigger: 'temperature_hot' },
  { id: 'culture_international_star', ownerId: 'culture_head', cooldownMonths: 12, trigger: 'international_star_visit' },
  { id: 'democracy_filibuster', ownerId: 'councillor_democracy', cooldownMonths: 12, trigger: 'unemployment_high' },
  { id: 'liberty_civil_service_cut', ownerId: 'councillor_liberty', cooldownMonths: 12, trigger: 'administration_oversized' },
  { id: 'business_market_confidence', ownerId: 'councillor_business', cooldownMonths: 6, trigger: 'stock_market_fall' },
  { id: 'business_ceremony_qipao', ownerId: 'councillor_business', cooldownMonths: 12, trigger: 'major_ceremony', cosmetic: true },
  { id: 'tourism_record_selfie', ownerId: 'councillor_tourism', cooldownMonths: 12, trigger: 'tourism_record' },
  { id: 'religion_disaster_mutual_aid', ownerId: 'councillor_religion', cooldownMonths: 6, trigger: 'major_disaster' },
]);

// One-off resolutions share the council debate/vote pipeline with ordinances, but
// create temporary effects or scheduled programmes instead of toggling activePolicies.
// One-off bills are priced as months of the city's current monthly income
// (see getCouncilResolutionUpfrontCost): upfrontBase is a small floor so a
// village still pays something, monthsOfIncome is the real price. The old
// flat 0.5M-1.8M figures were 50-100 months of a mid-sized city's income and
// never came within reach; a sky-day is a month now, so a bill of a few
// months' income is something a city with a little surplus can actually pass.
const COUNCIL_RESOLUTION_DEFS = Object.freeze([
  {
    id: 'cashHandout', titleKey: 'resolution.cashHandout.title', descKey: 'resolution.cashHandout.desc',
    upfrontBase: 20000, monthsOfIncome: 3, durationMonths: 3, cooldownMonths: 18, absurdity: 1,
    issues: { finance: -1, business: 1, governance: 0.5 },
    tags: ['cash_handout', 'welfare', 'consumer_spending'],
    leadOfficialIds: ['treasury_head', 'chief_executive'],
    successModifiers: { happiness: 0.06, commercialDemand: 0.12, tourism: 2, attractiveness: 3 },
    riskModifiers: { happiness: 0.02, commercialDemand: 0.05, ridicule: 3 },
  },
  {
    // Priced on a month of tourism takings (2026-10-09): at two months of the whole budget it could
    // never pay for itself - tourism is a sliver of the budget and appeal soon tops out at 100. It
    // brings 35% more visitors for its three months (5% if it flops), and three times the visitors
    // to any working typhoon shelter (typhoon-shelter-fishery.js), so it pays back about its price,
    // and more with a shelter.
    id: 'tourEverywhere', titleKey: 'resolution.tourEverywhere.title', descKey: 'resolution.tourEverywhere.desc',
    upfrontBase: 3000, monthsOfIncome: 0, monthsOfTourism: 1, durationMonths: 3, cooldownMonths: 18, absurdity: 2,
    issues: { tourism: 2, business: 1, environment: -0.5 },
    tags: ['tourism_campaign', 'photo_spot', 'crowding'],
    leadOfficialIds: ['culture_head', 'councillor_tourism'],
    successModifiers: { happiness: 0.03, commercialDemand: 0.09, tourism: 16, attractiveness: 8, traffic: 0.05, tourismCapacity: 0.35 },
    riskModifiers: { happiness: -0.03, tourism: 4, attractiveness: -2, traffic: 0.12, ridicule: 7, tourismCapacity: 0.05 },
  },
  {
    id: 'menaConcert', titleKey: 'resolution.menaConcert.title', descKey: 'resolution.menaConcert.desc',
    upfrontBase: 40000, monthsOfIncome: 2.5, durationMonths: 3, cooldownMonths: 24, absurdity: 1,
    requiresBuildingTypes: ['airport', 'indoor_coliseum'],
    hideUntilBuildingRequirements: true,
    issues: { parks_culture: 2, tourism: 2, business: 1 },
    tags: ['concert', 'international_star', 'kpop', 'crowding'],
    leadOfficialIds: ['culture_head', 'councillor_tourism'],
    successModifiers: { happiness: 0.09, commercialDemand: 0.10, tourism: 22, attractiveness: 12, traffic: 0.08 },
    riskModifiers: { happiness: -0.02, tourism: 5, attractiveness: -3, traffic: 0.14, ridicule: 8 },
  },
  {
    id: 'muiKinKwokMatch', titleKey: 'resolution.muiKinKwokMatch.title', descKey: 'resolution.muiKinKwokMatch.desc',
    upfrontBase: 40000, monthsOfIncome: 2.5, durationMonths: 3, cooldownMonths: 24, absurdity: 1,
    requiresBuildingTypes: ['airport', 'football_stadium'],
    hideUntilBuildingRequirements: true,
    issues: { tourism: 2, parks_culture: 1, business: 1, public_safety: 0.5 },
    tags: ['football', 'international_star', 'sports_event', 'crowding'],
    leadOfficialIds: ['culture_head', 'police_head'],
    successModifiers: { happiness: 0.07, commercialDemand: 0.08, tourism: 18, attractiveness: 10, traffic: 0.09 },
    failureOutcome: 'bench_warmer_refund', failureRefundRate: 0.75,
    riskModifiers: { happiness: -0.06, tourism: -5, attractiveness: -8, traffic: 0.15, ridicule: 20 },
  },
  {
    id: 'leagueMatchday', titleKey: 'resolution.leagueMatchday.title', descKey: 'resolution.leagueMatchday.desc',
    upfrontBase: 5000, monthsOfIncome: 0.5, durationMonths: 1, cooldownMonths: 3, absurdity: 0,
    requiresBuildingType: 'football_stadium',
    issues: { tourism: 1, parks_culture: 1, business: 1, public_safety: -0.5 },
    tags: ['football', 'sports_event', 'city_super_league', 'crowding'],
    leadOfficialIds: ['culture_head', 'police_head'],
    successModifiers: { happiness: 0.03, commercialDemand: 0.05, tourism: 9, attractiveness: 4, traffic: 0.16 },
    failureOutcome: 'pitch_invasion_chaos', failureRefundRate: 0.6,
    riskModifiers: { happiness: -0.02, attractiveness: -3, traffic: 0.22, ridicule: 6 },
  },
  {
    id: 'aiAntiDrugGirlGroup', titleKey: 'resolution.aiAntiDrugGirlGroup.title', descKey: 'resolution.aiAntiDrugGirlGroup.desc',
    upfrontBase: 10000, monthsOfIncome: 1.5, durationMonths: 3, cooldownMonths: 24, absurdity: 3,
    issues: { public_safety: 1, education: 1, science: 1, governance: -0.5 },
    tags: ['anti_drug', 'ai_girl_group', 'government_campaign'],
    leadOfficialIds: ['police_head', 'councillor_religion'],
    successModifiers: { happiness: 0.02, commercialDemand: 0.02, attractiveness: 3, crime: -0.04 },
    // Canonical failure: lavish drug-themed styling glamorises the imagery and
    // turns the campaign into counter-advertising. News may reword, not alter it.
    failureOutcome: 'glamourised_drugs_backfire',
    riskModifiers: { happiness: -0.04, attractiveness: -6, ridicule: 18, crime: 0.05 },
  },
  {
    id: 'fantasyFingHeungShing', titleKey: 'resolution.fantasyFingHeungShing.title', descKey: 'resolution.fantasyFingHeungShing.desc',
    upfrontBase: 60000, monthsOfIncome: 5, durationMonths: 12, cooldownMonths: 24, absurdity: 2,
    issues: { tourism: 2, parks_culture: 2, business: 1, environment: -0.5 },
    tags: ['drone_show', 'light_show', 'spectacle', 'noise', 'energy_use'],
    leadOfficialIds: ['culture_head', 'observatory_head'],
    programmeType: 'quarterly_drone_show', programmeShows: 4,
    successModifiers: { happiness: 0.035, commercialDemand: 0.035, tourism: 8, attractiveness: 6, traffic: 0.04 },
    riskModifiers: { happiness: -0.025, tourism: 1, attractiveness: -3, traffic: 0.08, ridicule: 10 },
  },
  {
    id: 'oceanParkDevelopmentProject',
    titleKey: 'resolution.oceanParkDevelopmentProject.title',
    descKey: 'resolution.oceanParkDevelopmentProject.desc',
    upfrontBase: 10000,
    monthsOfIncome: 0,
    durationMonths: 1,
    cooldownMonths: 0,
    absurdity: 0,
    oneTime: true,
    unlockBuildingType: 'ocean_park',
    unlockPopulation: 35000,
    minimumMonthlyIncome: 6000,
    minimumMonthlySurplus: 1000,
    minimumEconomyIndex: 50,
    issues: { finance: -0.5, parks_culture: 2, business: 1, tourism: 2, environment: -0.5 },
    tags: ['theme_park', 'tourism', 'family_recreation', 'landmark', 'environment'],
    leadOfficialIds: ['culture_head', 'councillor_tourism'],
    successModifiers: {},
    riskModifiers: {},
  },
  {
    id: 'roseGardenAirportProject',
    titleKey: 'resolution.roseGardenAirportProject.title',
    descKey: 'resolution.roseGardenAirportProject.desc',
    upfrontBase: 25000,
    monthsOfIncome: 0,
    durationMonths: 1,
    cooldownMonths: 0,
    absurdity: 0,
    oneTime: true,
    unlockBuildingType: 'airport',
    unlockPopulation: 80000,
    minimumMonthlyIncome: 12000,
    minimumMonthlySurplus: 2000,
    minimumEconomyIndex: 65,
    issues: { finance: -1, roads: 1, business: 2, tourism: 2, environment: -1 },
    tags: ['airport', 'infrastructure', 'international_brand', 'high_end_tourism', 'landmark'],
    leadOfficialIds: ['treasury_head', 'councillor_business'],
    successModifiers: {},
    riskModifiers: {},
  },
  // 二跑 / 三跑 (airport-estate.js, Norton 2026-12-20): the planned airport's second and third levels - the site
  // widens for a runway more (北跑道, then 三跑), its terminals and apron. Each needs the level before built and
  // the airport's own growth: its daily flights and passengers, the city's people and its commerce (the number
  // of commercial buildings); approval cannot fail. 三跑 may run over budget (airport-estate.js).
  {
    id: 'airportSecondRunwayProject',
    titleKey: 'resolution.airportSecondRunwayProject.title',
    descKey: 'resolution.airportSecondRunwayProject.desc',
    upfrontBase: 40000,
    monthsOfIncome: 0,
    durationMonths: 1,
    cooldownMonths: 0,
    absurdity: 0,
    oneTime: true,
    projectApproval: true,
    requiresAirportLevel: 1,
    requiresAirportDailyFlights: 40,
    requiresAirportDailyPassengers: 3000,
    unlockPopulation: 150000,
    requiresCommercialCount: 200,
    issues: { finance: -1, business: 2, tourism: 2, environment: -1.5 },
    tags: ['airport', 'infrastructure', 'international_brand', 'landmark'],
    leadOfficialIds: ['treasury_head', 'councillor_business'],
    successModifiers: {},
    riskModifiers: {},
  },
  {
    id: 'airportThirdRunwayProject',
    titleKey: 'resolution.airportThirdRunwayProject.title',
    descKey: 'resolution.airportThirdRunwayProject.desc',
    upfrontBase: 60000,
    monthsOfIncome: 0,
    durationMonths: 1,
    cooldownMonths: 0,
    absurdity: 0,
    oneTime: true,
    projectApproval: true,
    requiresAirportLevel: 2,
    requiresAirportDailyFlights: 80,
    requiresAirportDailyPassengers: 6000,
    unlockPopulation: 250000,
    requiresCommercialCount: 400,
    issues: { finance: -1.5, business: 2, tourism: 2, environment: -2 },
    tags: ['airport', 'infrastructure', 'international_brand', 'landmark'],
    leadOfficialIds: ['treasury_head', 'councillor_business'],
    successModifiers: {},
    riskModifiers: {},
  },
  {
    // 地下鐵路撥款 (Norton 2026-11-03): the treasury funds the metro, as the government's equity built
    // the MTR in 1975. Its price - a floor plus months of income - goes to the transport company as
    // a grant for the metro only (metro.js grantMetroFunding); a new grant for each stage of the
    // network, three years apart.
    id: 'metroRailwayFunding',
    titleKey: 'resolution.metroRailwayFunding.title',
    descKey: 'resolution.metroRailwayFunding.desc',
    upfrontBase: 40000,
    monthsOfIncome: 5,
    durationMonths: 1,
    cooldownMonths: 36,
    absurdity: 0,
    unlockPopulation: 30000,
    requiresTransportCompany: true,
    transportGrant: true,
    // business backs it as the MTR's stations lift the trade and property round them; a jammed city
    // (the roads' need) is what carries the vote
    issues: { roads: 2, finance: -1, business: 1.5, tourism: 0.5, environment: 0.5 },
    tags: ['railway', 'infrastructure', 'public_transport', 'landmark'],
    leadOfficialIds: ['treasury_head', 'chief_executive'],
    successModifiers: {},
    riskModifiers: {},
  },
  {
    // 輕便鐵路撥款 (Norton 2026-11-16: 輕鐵建造請好似地鐵咁，要在立法局通過，然後人口基數達15000，然後
    // 政府撥款比運輸公司建造): the light rail opens to the transport company only when the council has
    // passed this - a city of 15,000 at least - and its price goes to the company as a grant for the
    // light rail only (light-rail.js grantLightRailFunding). A new grant for each stage, two years apart.
    id: 'lightRailFunding',
    titleKey: 'resolution.lightRailFunding.title',
    descKey: 'resolution.lightRailFunding.desc',
    upfrontBase: 15000,
    monthsOfIncome: 3,
    durationMonths: 1,
    cooldownMonths: 24,
    absurdity: 0,
    unlockPopulation: 15000,
    requiresTransportCompany: true,
    transportGrant: 'lightRail',
    // the new towns' case (as the 屯門 light rail's): the roads' need first, the districts it serves
    issues: { roads: 1.5, finance: -0.5, business: 1, environment: 0.5 },
    tags: ['railway', 'infrastructure', 'public_transport'],
    leadOfficialIds: ['treasury_head', 'chief_executive'],
    successModifiers: {},
    riskModifiers: {},
  },
]);

const COUNCIL_RESOLUTION_IDS = Object.freeze(COUNCIL_RESOLUTION_DEFS.map((resolution) => resolution.id));

function getCouncilResolutionDefinition(id) {
  return COUNCIL_RESOLUTION_DEFS.find((resolution) => resolution.id === id) ?? null;
}

// The face an official shows: the 行政長官 is the player's registered mayor (campaign.js getPlayerMayor,
// Norton 2026-11-21: 市長名稱和圖片 hook up with 遊戲玩家設定的市長和名稱), everyone else their own.
function getCouncilOfficialPortrait(official) {
  if (official?.id === 'chief_executive' && typeof getPlayerMayor === 'function') {
    const portrait = getPlayerMayor()?.portrait;
    if (portrait) return portrait;
  }
  return official?.portrait ?? '';
}

// The registered mayor's name for the 行政長官, or null (a name given in the council window still wins)
function getCouncilPlayerMayorName(official) {
  if (official?.id !== 'chief_executive' || typeof getPlayerMayor !== 'function') return null;
  return getPlayerMayor()?.name || null;
}

function getCouncilOfficialDefinition(id) {
  return COUNCIL_OFFICIAL_DEFS.find((official) => official.id === id) ?? null;
}
