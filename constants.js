// Zone types
const ZONE_NONE = 0;
const ZONE_RES  = 1;
const ZONE_COM  = 2;
const ZONE_IND  = 3;

// Zone density levels
const DENSITY_LOW  = 1;
const DENSITY_MED  = 2;
const DENSITY_HIGH = 3;

// Cost multipliers per density level (applied on top of base zone cost)
const DENSITY_COST_MUL = { 1: 1.0, 2: 1.5, 3: 2.5 };

// Growth-chance multipliers — high density fills more slowly but packs more people
const DENSITY_GROW_MUL = { 1: 1.0, 2: 0.65, 3: 0.40 };

// Population multipliers per density (relative to base POP_PER_LEVEL)
const DENSITY_POP_MUL  = { 1: 1.0, 2: 2.5, 3: 6.0 };

// Simulation timing. Legacy per-tick cadence (5000ms/tick); the calendar
// itself now runs on GameClock's daily accumulator (see game-clock.js) but
// the heavy city simulation still pulses at this cadence — four times per
// game month — so all TICKS_PER_MONTH-keyed monthly tuning stays intact.
const TICKS_PER_MONTH = 4;

// Tax rate bounds
const TAX_RATE_MIN = 0.04;
const TAX_RATE_MAX = 0.20;
const TAX_PER_RESIDENT = 0.5;   // $ per resident per month at 9% base
const TAX_PER_COMMERCIAL = 32;  // $ per commercial building per month at 9% base
const TAX_PER_INDUSTRIAL = 40;  // $ per industrial building per month at 9% base

// Department funding sliders: 100 = normal service, 50 = austerity, 150 = premium.
const DEPARTMENT_BUDGET_MIN = 50;
const DEPARTMENT_BUDGET_MAX = 150;
const DEPARTMENT_BUDGET_DEFAULT = 100;

// Loan options for the first city-finance pass.
const LOAN_OPTIONS = [
  { amount: 5000,  months: 36, annualRate: 0.08 },
  { amount: 10000, months: 48, annualRate: 0.10 },
  { amount: 25000, months: 60, annualRate: 0.12 },
];

// Acts/laws are presented inside the Legislative Council window, grouped by category
// and each attributed to a mover for the chamber UI (council-ui.js). moverId is purely
// the "who proposed this" narrative attribution — distinct from COUNCIL_POLICY_METADATA's
// leadOfficialIds (council-policy-preview.js), which drives fiscal/need advisor opinions
// and stays as-is.
const CITY_POLICY_CATEGORY_IDS = Object.freeze([
  'financeEconomy',
  'safetyTransport',
  'environmentPlanning',
  'educationScience',
  'socialWelfare',
  'governanceReform',
]);
const CITY_POLICY_DEFS = [
  { id: 'cleanAir',       titleKey: 'policy.cleanAir.title',       descKey: 'policy.cleanAir.desc',       monthlyBase: 150, category: 'environmentPlanning', moverId: 'observatory_head' },
  { id: 'roadRepair',     titleKey: 'policy.roadRepair.title',     descKey: 'policy.roadRepair.desc',     monthlyBase: 120, category: 'safetyTransport', moverId: 'chief_executive' },
  { id: 'publicSafety',   titleKey: 'policy.publicSafety.title',   descKey: 'policy.publicSafety.desc',   monthlyBase: 200, category: 'safetyTransport', moverId: 'police_head' },
  { id: 'smallBusiness',  titleKey: 'policy.smallBusiness.title',  descKey: 'policy.smallBusiness.desc',  monthlyBase: 180, category: 'financeEconomy', moverId: 'councillor_business' },
  { id: 'greenParks',     titleKey: 'policy.greenParks.title',     descKey: 'policy.greenParks.desc',     monthlyBase: 100, category: 'environmentPlanning', moverId: 'culture_head' },
  { id: 'educationReform', titleKey: 'policy.educationReform.title', descKey: 'policy.educationReform.desc', monthlyBase: 220, category: 'educationScience', moverId: 'councillor_democracy' },
  { id: 'scienceDevelopment', titleKey: 'policy.scienceDevelopment.title', descKey: 'policy.scienceDevelopment.desc', monthlyBase: 260, category: 'educationScience', moverId: 'councillor_liberty' },
  { id: 'industrialBuildingRevitalization', titleKey: 'policy.industrialBuildingRevitalization.title', descKey: 'policy.industrialBuildingRevitalization.desc', monthlyBase: 180, category: 'financeEconomy', moverId: 'councillor_business' },
  {
    id: 'strongCountryManufacturing',
    titleKey: 'policy.strongCountryManufacturing.title',
    descKey: 'policy.strongCountryManufacturing.desc',
    monthlyBase: 320,
    requiresPolicies: ['scienceDevelopment'],
    hideUntilPolicyRequirements: true,
    category: 'educationScience',
    moverId: 'councillor_liberty',
  },
  { id: 'smokingBan', titleKey: 'policy.smokingBan.title', descKey: 'policy.smokingBan.desc', monthlyBase: 130, unlockPopulation: 10000, category: 'safetyTransport', moverId: 'councillor_religion' },
  { id: 'schoolHealthProgram', titleKey: 'policy.schoolHealthProgram.title', descKey: 'policy.schoolHealthProgram.desc', monthlyBase: 180, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_religion' },
  { id: 'tourismPromotion', titleKey: 'policy.tourismPromotion.title', descKey: 'policy.tourismPromotion.desc', monthlyBase: 160, unlockPopulation: 10000, category: 'financeEconomy', moverId: 'councillor_tourism' },
  { id: 'foreignInvestmentIncentive', titleKey: 'policy.foreignInvestmentIncentive.title', descKey: 'policy.foreignInvestmentIncentive.desc', monthlyBase: 240, unlockPopulation: 10000, category: 'financeEconomy', moverId: 'treasury_head' },
  { id: 'districtCouncilElection', titleKey: 'policy.districtCouncilElection.title', descKey: 'policy.districtCouncilElection.desc', monthlyBase: 140, unlockPopulation: 10000, category: 'governanceReform', moverId: 'councillor_democracy' },
  { id: 'icac', titleKey: 'policy.icac.title', descKey: 'policy.icac.desc', monthlyBase: 200, unlockPopulation: 10000, category: 'governanceReform', moverId: 'chief_executive' },
  { id: 'legislativeCouncilElection', titleKey: 'policy.legislativeCouncilElection.title', descKey: 'policy.legislativeCouncilElection.desc', monthlyBase: 180, unlockPopulation: 10000, category: 'governanceReform', moverId: 'councillor_democracy' },
  { id: 'stockExchangeAct', titleKey: 'policy.stockExchangeAct.title', descKey: 'policy.stockExchangeAct.desc', monthlyBase: 220, unlockPopulation: 50000, category: 'financeEconomy', moverId: 'treasury_head' },
  { id: 'elderlyTwoDollarFare', titleKey: 'policy.elderlyTwoDollarFare.title', descKey: 'policy.elderlyTwoDollarFare.desc', monthlyBase: 260, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_religion' },
  { id: 'arcticPenguinReserve', titleKey: 'policy.arcticPenguinReserve.title', descKey: 'policy.arcticPenguinReserve.desc', monthlyBase: 320, unlockPopulation: 25000, requiresBuildingTypes: ['ocean_park'], hideUntilBuildingRequirements: true, category: 'environmentPlanning', moverId: 'observatory_head' },
  { id: 'busSeatbeltMandate', titleKey: 'policy.busSeatbeltMandate.title', descKey: 'policy.busSeatbeltMandate.desc', monthlyBase: 190, unlockPopulation: 10000, category: 'safetyTransport', moverId: 'police_head' },
  // 香城夜繽週 (Norton 2026-10-31): the event grounds' 大排檔 night market (street-food-market.js)
  // runs only under this act - every day from after school to 宵夜, whenever no festival has the lot.
  // 政府補貼 (Norton 2026-10-31): the government pays the transport company a share of its running
  // costs each month (transport-expansion.js settleTransportMonth); monthlyBase is the admin on top.
  { id: 'transportOperatingSubsidy', titleKey: 'policy.transportOperatingSubsidy.title', descKey: 'policy.transportOperatingSubsidy.desc', monthlyBase: 40, unlockPopulation: 10000, category: 'safetyTransport', moverId: 'treasury_head' },
  { id: 'nightBazaarWeekend', titleKey: 'policy.nightBazaarWeekend.title', descKey: 'policy.nightBazaarWeekend.desc', monthlyBase: 140, unlockPopulation: 10000, category: 'financeEconomy', moverId: 'councillor_tourism' },
  // 城超聯足球聯賽制度 (Norton 2027-01-01): a match at the stadium every third month (football-stadium.js)
  { id: 'footballLeagueSystem', titleKey: 'policy.footballLeagueSystem.title', descKey: 'policy.footballLeagueSystem.desc', monthlyBase: 180, unlockPopulation: 10000, requiresBuildingTypes: ['football_stadium'], category: 'financeEconomy', moverId: 'culture_head' },
  // 福利法案 (welfare.js, docs/campaign-p4-design.md §3.1): each reaches a group of residents; the
  // cost grows with the people reached (welfare.js WELFARE_POLICIES), monthlyBase is the base of it
  { id: 'elderlyLivingAllowance', titleKey: 'policy.elderlyLivingAllowance.title', descKey: 'policy.elderlyLivingAllowance.desc', monthlyBase: 200, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_religion' },
  { id: 'lowIncomeFamilySubsidy', titleKey: 'policy.lowIncomeFamilySubsidy.title', descKey: 'policy.lowIncomeFamilySubsidy.desc', monthlyBase: 180, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_democracy' },
  { id: 'publicHousingRentSupport', titleKey: 'policy.publicHousingRentSupport.title', descKey: 'policy.publicHousingRentSupport.desc', monthlyBase: 120, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_democracy' },
  { id: 'communityHealthSubsidy', titleKey: 'policy.communityHealthSubsidy.title', descKey: 'policy.communityHealthSubsidy.desc', monthlyBase: 200, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_religion' },
  { id: 'youthEmploymentScheme', titleKey: 'policy.youthEmploymentScheme.title', descKey: 'policy.youthEmploymentScheme.desc', monthlyBase: 160, unlockPopulation: 10000, category: 'socialWelfare', moverId: 'councillor_liberty' },
];

const HSI_BASE_LEVEL = 20000;
const STOCK_LISTING_COUNT = 20;
const STOCK_LISTING_ROTATE_COUNT = 2;
// Stock-market long-run tuning: HSI is derived from constituent market caps.
// Growth is driven entirely by the bull/range/bear regime cycle below (see
// STOCK_MARKET_REGIME_ANNUAL_DRIFT) rather than a fixed background rate, so
// the index genuinely rises and falls with the cycle instead of climbing at
// a constant pace regardless of regime.
// A city can run for centuries of in-game time, and a simple compounding
// drift has no natural ceiling - left unbounded, a modest annual return still
// diverges to absurd (trillions-of-points) levels over that many ticks. Real
// indices don't behave that way either: they cycle within a historical band
// shaped by earnings and macro cycles, not a straight exponential. Clamping
// each stock's long-run fair value to a bounded multiple of its base price
// (and HSI itself as a defence-in-depth backstop) keeps the short-term
// dynamics - regimes, crashes, mean reversion, volatility - fully intact
// while stopping runaway growth over very long play sessions.
const STOCK_FAIR_VALUE_MIN_MULTIPLE = 0.25;
const STOCK_FAIR_VALUE_MAX_MULTIPLE = 4;
const HSI_MIN_LEVEL = 2000;
const HSI_MAX_LEVEL = 100000;
const STOCK_CITY_PREMIUM_ANNUAL_MAX = 0.022;
const STOCK_MARKET_MEAN_REVERSION = 0.16;
const STOCK_IDIO_SHOCK_DECAY = 0.78;
const STOCK_IDIO_SHOCK_SCALE = 0.55;
const STOCK_CRASH_BASE_MONTHLY_CHANCE = 0.003;
const STOCK_CRASH_MAX_MONTHLY_CHANCE = 0.09;
const STOCK_CRASH_DROP_RANGE = Object.freeze([0.30, 0.50]);
const STOCK_CRASH_DURATION_MONTHS = Object.freeze([3, 6]);
const STOCK_CRASH_COOLDOWN_MONTHS = Object.freeze([18, 36]);
const STOCK_MARKET_REGIME_ANNUAL_DRIFT = {
  bull: 0.11,
  range: 0.00,
  bear: -0.14,
};
// Fundamentals cycle with the regime too (bear markets really do erode
// earnings, not just sentiment) but move less sharply than price itself -
// price overshoots/undershoots the fair-value anchor during a cycle, which
// mean reversion then corrects. Previously fair value grew at a fixed
// positive rate in every regime, including bear, which kept dragging price
// back up even mid-crash and made the whole market feel like a straight
// climb instead of a real boom-bust cycle.
const STOCK_FAIR_VALUE_REGIME_WEIGHT = 0.4;
const STOCK_MARKET_REGIME_VOL_MULTIPLIER = {
  bull: 0.85,
  range: 1.0,
  bear: 1.35,
};
// Previously bull was almost a one-way trap (84% to stay bull, only 2% to
// ever slip into bear from it), so the market spent the vast majority of
// time climbing and bear phases were rare, brief blips. Rebalanced so all
// three regimes trade off more evenly - bull still the most common state
// (markets do trend up more than down over time), but bear is a real,
// recurring phase rather than a near-impossible edge case.
const STOCK_MARKET_REGIME_TRANSITION = {
  bull: { bull: 0.72, range: 0.20, bear: 0.08 },
  range: { bull: 0.22, range: 0.52, bear: 0.26 },
  bear: { bull: 0.10, range: 0.30, bear: 0.60 },
};
const STOCK_MARKET_REGIME_DURATION_MONTHS = {
  bull: [4, 10],
  range: [3, 8],
  bear: [3, 7],
};

// Government ("Monetary Authority") market participation: once the treasury
// is healthy enough, the player can buy/sell any listed stock directly from
// city funds. This is deliberately not a free lunch - trades carry a real
// fee, move the market price they're transacted through (both directions, so
// selling a large position genuinely depresses it too, not just buying
// lifting it), and a single stock can't be cornered outright. That market
// impact is what makes buying beaten-down HSI names during a crash function
// as an actual rescue rather than a quiet side investment.
// Norton 2026-12-22 (城市資金過50萬就可以投資): buying needs a treasury above $500,000, down from
// $10M; selling a holding needs only the exchange (isGovernmentStockSellingUnlocked).
const STOCK_GOV_UNLOCK_BUDGET = 500000;
const STOCK_GOV_TRANSACTION_FEE_RATE = 0.0025;
const STOCK_GOV_MAX_OWNERSHIP_FRACTION = 0.15;
const STOCK_GOV_PRICE_IMPACT_COEFFICIENT = 0.6;
const STOCK_GOV_MAX_PRICE_IMPACT_PER_TRADE = 0.12;
// Forum posts about government trades only fire above this size, so routine
// small trades don't spam the feed - only a real rescue buy, a large buy, or
// a genuinely notable profit/loss is newsworthy. The 15% ownership cap keeps
// most single-stock trades well under $5M, so a higher separate threshold
// for the non-crash "large buy" story almost never fired in practice -
// shares the same bar as the other government-trading stories instead.
const STOCK_GOV_NEWS_MIN_NOTABLE_AMOUNT = 1000000;
const HSI_COMPONENT_SYMBOLS = [
  'GTT', 'ALI', 'MEO', 'HBF', 'AIA',
  'BYD', 'MTR', 'HKE', 'SNO', 'LNK',
];
const STOCK_MARKET_CATALOG = [
  { symbol: 'GTT', name: '港騰互娛', sector: '科技' },
  { symbol: 'ALI', name: '阿里爸爸雲商', sector: '科技' },
  { symbol: 'MEO', name: '美味團到家', sector: '消費' },
  { symbol: 'HBF', name: '匯豐豐金服', sector: '金融' },
  { symbol: 'AIA', name: '友邦邦保險', sector: '金融' },
  { symbol: 'BYD', name: '比亞電動', sector: '工業' },
  { symbol: 'MTR', name: '港鐵通勤網', sector: '交通' },
  { symbol: 'HKE', name: '港交易廣場', sector: '金融' },
  { symbol: 'SNO', name: '信義玻璃璃', sector: '工業' },
  { symbol: 'LNK', name: '領展展業', sector: '地產' },
  { symbol: 'NWS', name: '新創世界城', sector: '地產' },
  { symbol: 'HLD', name: '恆樓置業', sector: '地產' },
  { symbol: 'SNP', name: '新鴻基地地', sector: '地產' },
  { symbol: 'CKR', name: '長實實業', sector: '地產' },
  { symbol: 'MGM', name: '煤氣街坊能源', sector: '公用' },
  { symbol: 'CLP', name: '中電好電', sector: '公用' },
  { symbol: 'HKT', name: '香通電訊', sector: '通訊' },
  { symbol: 'SMC', name: '數碼城城', sector: '科技' },
  { symbol: 'TKS', name: '騰芯半導體', sector: '科技' },
  { symbol: 'RTL', name: '日日零售聯盟', sector: '消費' },
  { symbol: 'FOD', name: '快好送餐飲', sector: '消費' },
  { symbol: 'CIN', name: '城際影院線', sector: '文娛' },
  { symbol: 'TRV', name: '遊歷旅遊網', sector: '文旅' },
  { symbol: 'AIR', name: '空運達物流', sector: '交通' },
  { symbol: 'SEA', name: '海運通航', sector: '交通' },
  { symbol: 'EDU', name: '學霸通教育', sector: '教育' },
  { symbol: 'MED', name: '仁和醫護', sector: '醫療' },
  { symbol: 'BIO', name: '生科未來', sector: '醫療' },
  { symbol: 'PET', name: '石油龍能源', sector: '能源' },
  { symbol: 'SOL', name: '曬爆太陽能', sector: '新能源' },
  { symbol: 'WND', name: '追風風電', sector: '新能源' },
  { symbol: 'BNK', name: '大灣商銀', sector: '金融' },
  { symbol: 'FNB', name: '第一市民銀行', sector: '金融' },
  { symbol: 'NET', name: '網運速遞', sector: '交通' },
  { symbol: 'PAY', name: '拍住付科技', sector: '科技' },
  { symbol: 'GME', name: '戲院宇宙互娛', sector: '文娛' },
];

// Growth probabilities per tick
const GROW_CHANCE_BASE = 0.4;
const UPGRADE_CHANCE   = 0.15;
const SHRINK_CHANCE    = 0.30;
// Decline is evaluated monthly and hard-capped so a weak power grid cannot
// remove or downgrade a large share of the city in one simulation callback.
// For a roughly 1,000-building city this allows at most five mutations, of
// which no more than two may make a level-one building disappear.
const ZONE_DECLINE_MUTATION_FRACTION_PER_MONTH = 0.005;
const ZONE_DECLINE_REMOVAL_FRACTION_PER_MONTH = 0.0015;
const ZONE_DECLINE_MAX_MUTATIONS_PER_MONTH = 8;
const ZONE_DECLINE_MAX_REMOVALS_PER_MONTH = 2;
const PREMIUM_VISUAL_UPGRADE_CHANCE_PER_MONTH = 0.012;
const PREMIUM_VISUAL_REBALANCE_CHANCE_PER_MONTH = 0.045;
const SKYLINE_NEIGHBORHOOD_RADIUS = 6;
const SKYLINE_REPEAT_MODEL_PENALTY = 0.18;
// Low density can no longer only ever grow 1x1 village houses - it can now
// grow the same 2x2/3x3 low-rise building stock as medium/high density (any
// wealth tier, not just the UH villa/estate exceptions below), just at a
// lower base chance so the district still reads as sparser. It stays hard
// capped at 3x3 - see tools.js's separate, still-intact low-density zoning
// lock (a tile once zoned low density can never be re-zoned medium/high) and
// RES_LARGE_SPAWN_CHANCE below for the 4x4/5x5 tower cutoff.
const RES_2X2_SPAWN_CHANCE = { 1: 0.20, 2: 0.45, 3: 0.70 };
// 4x4/5x5 lots were previously all-but-unreachable outside max-density blocks
// (0.10-0.18 chance, stacked on top of needing a clear 4x4/5x5 block in an
// already-built city) - raised across the board so a large city actually
// grows some of these towers instead of only ever seeing 2x2/3x3. Medium
// density now gets a real, smaller shot at them too. Low density gets a real
// (if smaller) shot at 3x3 as well, but 4x4/5x5 stay off-limits there - those
// footprints are reserved for medium/high-density towers, keeping low density
// capped at "6 storeys and under" low-rise massing.
// 8x8 and 9x9 (2026-10-17): the large estates drawn at that scale under 一格 20m
// (docs/world-scale.md), grown by scanForLargeResidentialLots on a clear block.
const RES_LARGE_SPAWN_CHANCE = {
  3: { 3: 0.30, 4: 0.26, 5: 0.22, 8: 0.16, 9: 0.12 },
  2: { 3: 0.20, 4: 0.10, 5: 0.05, 8: 0.04, 9: 0.02 },
  1: { 3: 0.10, 4: 0.00, 5: 0.00, 8: 0.00, 9: 0.00 },
};
// The wealth districts (sim-wealth-districts.js) an estate lot may grow in: the 8x8 public estate
// where ordinary people live, the 9x9 private estates (YOHO) where they can afford it.
const ESTATE_LOT_DISTRICTS = Object.freeze({
  8: Object.freeze(['commoner', 'middleClass']),
  9: Object.freeze(['middleClass', 'wealthy']),
});
// An open block big enough for an estate is held from small piecemeal growth this long after the
// estate scan first finds it, so the estate gets its rolls; the same block is not held again for
// ESTATE_LOT_HOLD_COOLDOWN_MONTHS.
const ESTATE_LOT_HOLD_MONTHS = 2;
const ESTATE_LOT_HOLD_COOLDOWN_MONTHS = 12;
// Zoned land develops when a road lies within this many tiles (100 m at 20 m a tile; Chebyshev
// distance). For a multi-tile lot, any of its tiles may be the one near the road.
const ZONE_ROAD_ACCESS_TILES = 5;
// ── Residential wealth-district system ───────────────────────────────────────
// Residential wealth tier (L/M/H/UH) is no longer chosen from a continuous
// per-tile "quality band" gated by a checklist of independent minimums (the
// old RESIDENTIAL_WEALTH_PROBABILITIES/RESIDENTIAL_H_MINIMUMS/
// RESIDENTIAL_UH_MINIMUMS system). Instead the built-up map is divided into a
// fixed grid of "wealth districts" - 平民區/中產區/富人區/富豪區域 - each
// classified from the average land value of its own built residential tiles,
// and each with its own fixed L/M/H/UH odds. See sim-wealth-districts.js for
// the grid classification and constants.js/RESIDENTIAL_WEALTH_DISTRICT_TIERS
// below for the odds themselves. This also removes the old "UH only at
// DENSITY_LOW" rule entirely - a district's odds apply at any density.
const WEALTH_DISTRICT_GRID_CELL_SIZE = 16; // 256/16 = a 16x16 grid of cells
// A cell needs at least this many *built* residential tiles before it gets a
// real classification - below that it defaults to 'commoner', so a single
// lucky house doesn't misclassify a still-mostly-empty 16x16 block.
const WEALTH_DISTRICT_MIN_BUILT_TILES = 8;
// Thresholds on a cell's average land value (0-1, same scale as the existing
// land value overlay/map). Calibrated to roughly track where the old
// quality-band table's H/UH odds used to ramp up - tunable like any other
// balance constant here.
const WEALTH_DISTRICT_LAND_VALUE_BANDS = [
  { maxAvgLandValue: 0.45, tier: 'commoner' },
  { maxAvgLandValue: 0.65, tier: 'middleClass' },
  { maxAvgLandValue: 0.85, tier: 'wealthy' },
  { maxAvgLandValue: 1.01, tier: 'ultraRich' },
];
// Exact odds requested for each district - the sole driver of residential
// wealth tier now, independent of density/footprint size (which still
// separately control whether a 2x2/3x3/etc footprint is available at all).
const RESIDENTIAL_WEALTH_DISTRICT_PROBABILITIES = Object.freeze({
  commoner:    Object.freeze({ L: 0.60, M: 0.40, H: 0.00, UH: 0.00 }),
  middleClass: Object.freeze({ L: 0.30, M: 0.50, H: 0.20, UH: 0.00 }),
  wealthy:     Object.freeze({ L: 0.00, M: 0.40, H: 0.60, UH: 0.00 }),
  ultraRich:   Object.freeze({ L: 0.00, M: 0.00, H: 0.30, UH: 0.70 }),
});
// Building massing/silhouette (LD/MD/HD - low/medium/high-rise, tagged on
// residential model filenames e.g. "residential2-15-H-HD.png") is a second,
// independent axis on top of wealth tier: wealth tier comes from the wealth
// district (above), massing comes from zone density here. The two are
// "superimposed" when picking a model - see getRandomHouseModel in
// sim-growth.js - so e.g. a UH building in a low-density zone leans toward
// the LD-tagged mansion variants over the single UH-MD one, while the same
// UH tier at high density leans toward taller HD/MD art instead. Keyed by
// the numeric DENSITY_LOW/MED/HIGH values, same convention as
// RES_2X2_SPAWN_CHANCE/RES_LARGE_SPAWN_CHANCE above.
const RESIDENTIAL_MASSING_PROBABILITIES = Object.freeze({
  1: Object.freeze({ LD: 0.70, MD: 0.30, HD: 0.00 }), // low density
  2: Object.freeze({ LD: 0.25, MD: 0.60, HD: 0.15 }), // medium density
  3: Object.freeze({ LD: 0.00, MD: 0.60, HD: 0.40 }), // high density
});
// Ultra-rich districts additionally require a nearby prestige amenity - a
// flagship park (e.g. Victoria Park), a waterfront/coastal edge, or a named
// landmark (temple, church, museum, stadium, etc.) - on top of clearing the
// land-value band above. Without this an ultraRich cell was reachable from
// land value alone (services + trees + scenic + no pollution), which didn't
// read as distinctly "prestigious" the way a real luxury district does - a
// cell that clears the land-value bar but has none of these nearby is capped
// at 'wealthy' instead. See sim-wealth-districts.js.
const WEALTH_DISTRICT_ULTRA_RICH_WATERFRONT_RADIUS = 12;
const WEALTH_DISTRICT_ULTRA_RICH_LANDMARK_RADIUS = 18;
// Every SPECIAL_BUILDING_MODELS type except airport/container_port - those
// are noisy infrastructure (see their nuisanceRadius/Strength in
// SPECIAL_BUILDING_EFFECTS), the opposite of what should draw a mansion
// district, not a prestige draw.
const WEALTH_DISTRICT_ULTRA_RICH_LANDMARK_TYPES = Object.freeze([
  'exhibition_center', 'cultural_center', 'space_museum', 'buddha_statue',
  'heritage_temple', 'grand_temple', 'heritage_church', 'indoor_coliseum',
  'murray_house', 'ocean_park', 'football_stadium', 'yacht_club', 'walled_city_park',
  'wetland_park', 'racecourse', 'waterfront_hotel',
]);
// The flip side of the amenity requirement above: a cell within reach of a
// noxious facility - industrial buildings, any power plant, the container
// port, or the airport (exactly the ones excluded from the landmark list
// above, plus industrial) - can never read as 富人區/富豪區域 (wealthy/
// ultraRich) no matter how high its land value averages out, since bad views
// and constant noise don't fit either prestige tier. Capped at middleClass
// instead. See sim-wealth-districts.js.
const WEALTH_DISTRICT_NOXIOUS_RADIUS = 16;
const WEALTH_DISTRICT_NOXIOUS_FACILITY_TYPES = Object.freeze([
  'industrial', 'power_plant_coal', 'power_plant_solar', 'power_plant_nuclear',
  'container_port', 'airport',
]);
// 商業區地級 (Norton 2026-12-22: 有UH地都唔起UH樓, then the grades themselves): every commercial lot
// is L, M, H or UH land - the highest of UH / H / M whose checklist below it passes, else L - and
// its land fixes the odds of what grows there. UH land is 商業(甲類) (high density) only, H land
// 甲類 or 乙類; 丙類 (low density) land stops at M. The old quality bands, the CBD-core weighting,
// the crowded-skyline rule and the one-UH-in-six-tiles spacing are all gone.
const COMMERCIAL_LAND_TIER_ODDS = Object.freeze({
  L: Object.freeze({ L: 1.00, M: 0.00, H: 0.00, UH: 0.00 }),
  M: Object.freeze({ L: 0.50, M: 0.50, H: 0.00, UH: 0.00 }),
  H: Object.freeze({ L: 0.00, M: 0.30, H: 0.70, UH: 0.00 }),
  UH: Object.freeze({ L: 0.00, M: 0.00, H: 0.40, UH: 0.60 }),
});
const COMMERCIAL_TIERS = Object.freeze(['L', 'M', 'H', 'UH']);
const COMMERCIAL_M_MINIMUMS = Object.freeze({
  quality: 0.40,
  landValue: 0.30,
});
// A standing commercial building whose tier its land no longer takes (an L shop on H land, an H
// tower on M land) re-picks by its land's odds at this chance a month - about half within a year.
const COMMERCIAL_LAND_REPICK_CHANCE_PER_MONTH = 0.05;
// H and UH land grow no 1x1 lot (there is no H or UH art that small): a tile there that no 2x2
// lot can ever cover, empty this many months, becomes a small park (as 空格綠化 does for estates).
const COMMERCIAL_GAP_PARK_MONTHS = 6;
const COMMERCIAL_H_MINIMUMS = Object.freeze({
  quality: 0.60,
  landValue: 0.50,
  environment: 0.40,
  economy: 0.52,
});
// quality 0.78 -> 0.75: Norton 2026-12-21 (將UH調到75%)
const COMMERCIAL_UH_MINIMUMS = Object.freeze({
  quality: 0.75,
  landValue: 0.70,
  scenic: 0.35,
  environment: 0.55,
  economy: 0.72,
  stockExchange: 0.55,
  airport: 0.55,
  maxPollution: 0.25,
});
const COMMERCIAL_CATALYST_RADIUS = Object.freeze({ stockExchange: 28, airport: 42 });
// 4x4/5x5 commercial towers (5x5 is the single UH landmark model - see
// COMMERCIAL_UH_MINIMUMS/COMMERCIAL_CATALYST_RADIUS for its stock-exchange/
// airport gating) were reachable in theory but the roll chance was too low to
// matter next to how rarely a clear 4x4/5x5 block exists in a built-up city.
// Raised across the board, most for the top two sizes.
const COM_LARGE_SPAWN_CHANCE = {
  3: { 2: 0.82, 3: 0.64, 4: 0.42, 5: 0.22 },
  2: { 2: 0.70, 3: 0.42, 4: 0.24, 5: 0.10 },
  1: { 2: 0.46, 3: 0.22, 4: 0.10, 5: 0.02 },
};
const IND_LARGE_SPAWN_CHANCE = {
  3: { 2: 0.65, 3: 0.30 },
  2: { 2: 0.48, 3: 0.14 },
  1: { 2: 0.24, 3: 0.00 },
};

// Population per zone level [unused, level1, level2, level3]
const POP_PER_LEVEL = [0, 4, 12, 30];

// Jobs provided per building
const JOBS_PER_COM = 8;
const JOBS_PER_IND = 12;

// Service coverage radii (Manhattan distance in tiles)
const FIRE_STATION_RADIUS   = 20;
const POLICE_STATION_RADIUS = 16;
const PRIMARY_SCHOOL_RADIUS = 14;
const SECONDARY_SCHOOL_RADIUS = 16;
const LIBRARY_RADIUS = 18;
const COMMUNITY_COLLEGE_RADIUS = 20;
const UNIVERSITY_RADIUS = 26;
const HOSPITAL_RADIUS = 22;
const SMALL_PARK_RADIUS      = 6;
const LARGE_PARK_RADIUS      = 12;
const SPORTS_GROUND_RADIUS   = 10;

// Education simulation tuning: each month the city's education moves this share of the way to what the
// homes' school coverage gives (simulation.js updateEducationLevels). Tripled 2026-11-22 (Norton: 冇起嘢嘅
// 區域計教育值唔合理，應該係 cover 咗住宅嘅教育值) - at 0.10 / 0.07 a town whose homes were all covered
// showed 21% against their 69% after three months, and took most of chapter 6's 24 months to reach 60%.
const EDUCATION_BASIC_SMOOTHING = 0.30;
const EDUCATION_HIGHER_SMOOTHING = 0.21;
const EDUCATION_POLICY_REFORM_MUL = 1.25;
const SCIENCE_DEVELOPMENT_HIGHER_BONUS = 0.06;
const STRONG_COUNTRY_HIGHER_EDU_BONUS = 0.03;

// Placement costs (player-paid per action)
const COST_ROAD          = 10;
const COST_BRIDGE        = 75;
const COST_ZONE_RES      = 50;
const COST_ZONE_COM      = 60;
const COST_ZONE_IND      = 50;
const COST_POWER_LINE    = 5;
const COST_COAL_PLANT    = 3000;
const COST_SOLAR_PLANT   = 6000;
// 12x12 since 2026-10-17 (was 4x4 at 28,000): five times the output, three times the price
const COST_NUCLEAR_PLANT = 84000;
const COST_FIRE_STATION  = 1000;
const COST_POLICE_STATION = 800;
const COST_PRIMARY_SCHOOL = 1200;
const COST_SECONDARY_SCHOOL = 1800;
const COST_LIBRARY = 1600;
const COST_COMMUNITY_COLLEGE = 3200;
const COST_UNIVERSITY = 8000;
const COST_HOSPITAL = 7200;
const COST_LEGISLATIVE_COUNCIL = 5200;
const COST_STOCK_EXCHANGE = 9800;
const COST_EVENT_GROUND        = 150;
const COST_PARK_SMALL          = 250;
const COST_PARK_LARGE          = 900;
const COST_SPORTS_GROUND_SMALL = 600;
const COST_SPORTS_GROUND_LARGE = 1400;
const COST_TREE          = 15;
const COST_BUS_STOP      = 20;
const COST_BUS_DEPOT     = 4000;
const COST_BULLDOZE      = 5;

// Bus stop shoulder placement (decorative road prop, no simulation effect)
// Raw (rotation-invariant) mapData edge → which fixed source image to use,
// with North as the reference orientation: a N-S road (road_straight_v, raw
// sides n/s) uses UR/LL; an E-W road (road_straight_h, raw sides w/e) uses
// UL/LR. No runtime flip or rotation is applied — each of the 4 source images
// is used exactly as drawn.
const BUS_STOP_RAW_SIDE_TO_VISUAL_CORNER = { n: 'ur', e: 'lr', s: 'll', w: 'ul' };
const BUS_STOP_SCALE = 0.16 * 0.7 * 0.7 * 0.8;
// Per-corner pixel offset from the tile centre, hand-tuned in test mode via
// the bus-stop-calibrator drag tool (visual-route-calibrator.js panel) and
// fed back in here as the shipped default — see getBusStopAnchorPoint,
// main.js.
const BUS_STOP_ANCHOR_OFFSETS = {
  ur: { dx: -18.0075, dy: 17.9021 },
  ul: { dx: -19.8261, dy: -0.2845 },
  ll: { dx: 16.4173, dy: -0.9005 },
  lr: { dx: 18.4353, dy: 18.3707 },
};
// Which corner should win depth-sort ties against a passing vehicle. The
// road's two shoulders always get opposite-signed depth margins from the
// vehicle's lane-offset (each shoulder serves one direction of travel, and
// Hong Kong left-hand traffic's "kerb is on the driver's left" rule flips
// the offset sign between opposite directions - see getTrafficLeftLaneOffset,
// traffic-visuals.js). UR/LR's shelter roof faces away from the kerb the
// vehicle hugs, so the vehicle should always render in front; UL/LL's roof
// (and its sign pole, standing right at the kerb edge) faces the vehicle, so
// the stop should always render in front instead - confirmed against
// reference photos of both orientations. See getBusStopSortDepth, main.js.
const BUS_STOP_VEHICLE_WINS_CORNERS = new Set(['ur', 'lr']);
// Comfortably larger than the vehicle's own lane-offset depth swing (at most
// laneOffsetTiles(0.20) * TILE_HEIGHT/2 = 0.1*TILE_HEIGHT - see
// getTrafficLeftLaneOffset/getTrafficLanePoint, traffic-visuals.js) so the
// intended winner is never flipped by that swing, but well under a single
// tile row's depth separation (~TILE_HEIGHT/2) so bus-stop-vs-building
// occlusion on neighbouring tiles is untouched.
const BUS_STOP_DEPTH_PRIORITY_MARGIN_TILES = 0.25;

// ── Junction traffic signals (traffic-signals.js) ────────────────────────────
// Where on the approach tile the pole stands, in tile units from the tile centre: pushed
// `forward` towards the junction (0.5 would be the shared edge) and `left` out to the
// driver's-left kerb (Hong Kong keeps left; 0.5 would be the tile edge). Hand-tuned so the foot
// lands on the pavement just before the junction's crossing, not in the traffic lane.
const TRAFFIC_SIGNAL_LOGICAL_INSET = { forward: 0.40, left: 0.42 };
// On-screen size of a pole relative to its 256px baked canvas, pole ~246px tall (~20px at
// zoom 1). Recorded with the test-mode traffic-signal calibrator on 2026-09-20 against the
// 256px bake.
const TRAFFIC_SIGNAL_SCALE = 0.082;
// Per-facing pixel nudges on top of the geometric anchor, recorded with the test-mode
// traffic-signal calibrator on 2026-09-19 (facings are screen-relative: calibrate at the
// default North view).
const TRAFFIC_SIGNAL_ANCHOR_OFFSETS = {
  sw: { dx: 5.667, dy: 2.667 },
  se: { dx: 3.904, dy: -2.928 },
  nw: { dx: -4, dy: 4 },
  ne: { dx: -4, dy: -2.333 },
};

// Signal timing in visual milliseconds at 1x (the same clock ambient traffic moves on, so
// pausing freezes the lights and fast-forward speeds them up together). Hong Kong sequence:
// red -> red+amber -> green -> amber -> red, with an all-red intergreen between stages. A cross
// junction runs two equal stages (~30 s cycle); a T junction favours its through road.
const TRAFFIC_SIGNAL_TIMING = Object.freeze({
  redAmberMs: 2000,
  amberMs: 3000,
  allRedMs: 2000,
  crossGreenMs: 8000,
  teeThroughGreenMs: 10000,
  teeSideGreenMs: 5000,
  // lights halfway along a wide road, for people to cross it
  crossingRoadGreenMs: 16000,
  crossingPeopleGreenMs: 6000,
  // Green man flashes for the last pedFlashMs of the crossing traffic's green.
  pedFlashMs: 3000,
  pedFlashPeriodMs: 500,
  // Neighbouring junctions along a road start their cycles this much later each, so a run of
  // junctions reads as a green wave rather than the whole city changing together.
  offsetStepMs: 1300,
});
// Where on the approach leg (0 = approach tile centre, 1 = junction centre; the junction's edge
// is at 0.5) a car-length vehicle's anchor waits at a red: 0.10 is 8 m short of the junction
// mouth on a 20 m tile. Longer vehicles hold further back so their nose stays clear too:
// per unit of headwayFactor above a car's (0.55), TRAFFIC_SIGNAL_STOP_LONG_VEHICLE_SETBACK
// tiles more (a bus, factor 1, waits at the approach tile centre).
const TRAFFIC_SIGNAL_STOP_PROGRESS = 0.10;
// At a crossing halfway along a wide road the stop line is on the crossing's own tile, 6.8 m over its edge.
const TRAFFIC_CROSSING_STOP_PROGRESS = 0.69;
const TRAFFIC_CROSSING_POLE_FORWARD = -0.1;
const TRAFFIC_SIGNAL_STOP_CAR_HEADWAY_FACTOR = 0.55;
const TRAFFIC_SIGNAL_STOP_LONG_VEHICLE_SETBACK = 0.10;
const TRAFFIC_SIGNAL_STOP_MIN_PROGRESS = 0.02;
// A vehicle closer than this (in tiles) to the stop line when the light turns amber drives
// through rather than braking.
const TRAFFIC_SIGNAL_AMBER_COMMIT_TILES = 0.15;

// Street lamps (street-lamps.js): derived from the road map like the signals, never saved.
// Hong Kong Highways Department practice for 8-10 m posts on two-way streets: staggered
// arrangement, ~30 m between consecutive posts (alternate sides). One tile is 20 m, so along
// a straight the pattern repeats every 3 tiles: tile k%3==0 lamps side A pulled back a quarter
// tile, k%3==1 side B pushed forward a quarter tile, k%3==2 none - consecutive lamps are
// exactly 1.5 tiles (30 m) apart. Bends get one lamp on the outside.
const STREET_LAMP_SPACING_PERIOD = 3;
const STREET_LAMP_LOGICAL_INSET = { side: 0.42, along: 0.25, cornerOuter: 0.30 };
// On-screen size relative to the 256px baked canvas (post ~150px): a 10 m post ~30px.
// Recorded with the test-mode street lamp calibrator on 2026-09-20 against the 256px bake.
const STREET_LAMP_SCALE = 0.2;
// Per-facing pixel nudges recorded with the test-mode street lamp calibrator on 2026-09-20
// (facings are the arm direction on screen; calibrate at the default North view).
const STREET_LAMP_ANCHOR_OFFSETS = {
  nw: { dx: -2.72, dy: -2.176 },
  ne: { dx: 2.172, dy: -1.448 },
  sw: { dx: -2.897, dy: 5.069 },
  se: { dx: 4.897, dy: 2.72 },
};
// Lamps switch to their baked night texture when the vehicle-lamp night strength passes ON and
// back at OFF (hysteresis so dusk does not flicker).
const STREET_LAMP_NIGHT_ON = 0.35;
const STREET_LAMP_NIGHT_OFF = 0.25;

// Bridge parapets (bridge-parapets.js): the concrete-and-rail barrier along both long edges of
// every bridge deck and ramp tile, derived from the bridge map like the lamps, never saved.
// One texture segment spans one tile edge; the baked art (scripts/bake-bridge-parapet-
// textures.js) is 440 px wide on its 512 px canvas, so a 50 px edge is scale 0.1136. Norton
// calibrated 0.078 against the earlier 650 px bake; this is that same on-screen size.
const BRIDGE_PARAPET_SCALE = 0.1152;
// Per-edge pixel nudges from the edge midpoint, recorded with the test-mode 天橋護欄位置微調
// on 2026-09-20 (facings are the screen edge the segment stands on, calibrated at the default
// North view).
const BRIDGE_PARAPET_ANCHOR_OFFSETS = {
  ne: { dx: -6.583, dy: 3.591 },
  se: { dx: -7.767, dy: -2.453 },
  sw: { dx: 5.069, dy: -1.448 },
  nw: { dx: 8.069, dy: 2.897 },
};

// ── The map's zoom (Norton 2027-01-01: 全城市default縮小一半, 新既1x) ─────────────────
// The camera's zoom is what it always was - 1 draws a tile 100 px wide - and everything here and in the
// other files is in it. What the player reads is that over MAP_ZOOM_BASE: the view a city opens at is
// "1×", half the old one. World mode (香港全境) keeps its old farthest view.
const MAP_ZOOM_BASE = 0.5;
const MAP_ZOOM_MIN = 0.2;
const MAP_ZOOM_MIN_WORLD = 0.4;
const MAP_ZOOM_MAX = 3;

// Railings and roadside furniture are a few pixels tall below this zoom - barely visible, yet
// thousands of sprites on a big city - so the viewport culling hides them there.
const SMALL_STREET_PROP_MIN_ZOOM = 0.8;
// Lamp posts and signal poles are a few pixels tall when zoomed far out, and ~2,600 of them on a
// big city cost a tenth of the render pass there: in daylight they are hidden below this zoom.
// After dark they stay - the lit lamps and the signal halos are what draw the streets at night.
const ROAD_POLE_MIN_ZOOM = 0.45;

// ── Pedestrian railings (pedestrian-railings.js) ─────────────────────────────
// A run is two ~5 m sets (half a tile edge): the bake spans 440 canvas px, half a 50 px tile
// edge is 25 screen px at zoom 1.
const PEDESTRIAN_RAILING_SCALE = 25 / 440;
// Where a run stands, in tile units from the tile centre: `lateral` out to the pavement just
// behind the kerb (the 512 road art's yellow kerb line is at ±0.25, kerb stones ±0.28-0.36),
// `forward` to the middle of the tile's half nearest the junction or zebra crossing.
const PEDESTRIAN_RAILING_LOGICAL_INSET = { lateral: 0.30, forward: 0.25 };
// Per-facing pixel nudges on top of the geometric anchor (test-mode 行人路欄杆位置微調).
const PEDESTRIAN_RAILING_ANCHOR_OFFSETS = {
  ne: { dx: 0, dy: 0 },
  se: { dx: 0, dy: 0 },
  sw: { dx: 0, dy: 0 },
  nw: { dx: 0, dy: 0 },
};

// ── Roadside furniture (street-furniture.js) ─────────────────────────────────
// Size multiplier per kind on top of its real height (STREET_FURNITURE_KINDS), and per
// kind-and-kerb-edge pixel nudges from the geometric foot (test-mode 路邊設施位置微調). Facing
// keys are `${kind}_${edge}` with the kerb's screen edge at the North view, e.g. bin_ne.
// Recorded with the test-mode 路邊設施位置微調 on 2026-09-28 at the default North view.
const STREET_FURNITURE_KIND_SCALES = {
  bin: 1.1, cabinet: 1.1, signalCabinet: 1.05, postbox: 1.05, parkingMeter: 1.05,
  hydrant: 1.1, phoneBooth: 1.1, newsstand: 1, bollard: 1,
  streetSign: 1.05, streetSignSingle: 1.05,
  // the 海濱步道's bench (promenade.js): its render is drawn small for its height
  bench: 1.6,
};
const STREET_FURNITURE_ANCHOR_OFFSETS = {
  bin_ne: { dx: -8.47, dy: 1.613 },
  bin_nw: { dx: 13.713, dy: -1.21 },
  bin_se: { dx: -10.99, dy: 2.42 },
  bin_sw: { dx: 2.017, dy: -2.42 },
  cabinet_ne: { dx: -9.448, dy: 2.953 },
  cabinet_nw: { dx: 14.923, dy: -0.403 },
  cabinet_se: { dx: -4, dy: -3 },
  cabinet_sw: { dx: 0, dy: 0 },
  signalCabinet_ne: { dx: -14.52, dy: 0 },
  signalCabinet_nw: { dx: 14.923, dy: 0 },
  signalCabinet_se: { dx: 2.42, dy: -5.647 },
  signalCabinet_sw: { dx: -3.227, dy: -6.05 },
  postbox_ne: { dx: 5.647, dy: -2.046 },
  postbox_nw: { dx: -2.42, dy: -3.227 },
  postbox_se: { dx: 4.608, dy: 5.267 },
  postbox_sw: { dx: -3.227, dy: 3.63 },
  parkingMeter_ne: { dx: -4.033, dy: 1.613 },
  parkingMeter_nw: { dx: 2.42, dy: 2.823 },
  parkingMeter_se: { dx: 0, dy: 0 },
  parkingMeter_sw: { dx: 0, dy: 0 },
  hydrant_ne: { dx: 4.258, dy: 4.62 },
  hydrant_nw: { dx: 2.362, dy: 1.181 },
  hydrant_se: { dx: -1.181, dy: 0 },
  hydrant_sw: { dx: -2.282, dy: -2.027 },
  phoneBooth_ne: { dx: -2.928, dy: 5.856 },
  phoneBooth_nw: { dx: 11.81, dy: 1.181 },
  phoneBooth_se: { dx: 0, dy: -2.806 },
  phoneBooth_sw: { dx: 0.591, dy: -0.591 },
  newsstand_ne: { dx: 0, dy: 0 },
  newsstand_nw: { dx: 0, dy: 0 },
  newsstand_se: { dx: 0, dy: 0 },
  newsstand_sw: { dx: 0, dy: 0 },
  bollard_ne: { dx: 0, dy: 0 },
  bollard_nw: { dx: 0, dy: 0 },
  bollard_se: { dx: 0, dy: 0 },
  bollard_sw: { dx: 0, dy: 0 },
  // Street name plates stand on their geometric foot: one nudge per kerb edge cannot slide a plate
  // along the kerb, since on one arm of a junction the corner is ahead and on the other behind - the
  // old nudges (up to 36 px along) pushed half the corner plates out into the crossing.
  streetSign_ne: { dx: 0, dy: 0 },
  streetSign_nw: { dx: 0, dy: 0 },
  streetSign_se: { dx: 0, dy: 0 },
  streetSign_sw: { dx: 0, dy: 0 },
  streetSignSingle_ne: { dx: 0, dy: 0 },
  streetSignSingle_nw: { dx: 0, dy: 0 },
  streetSignSingle_se: { dx: 0, dy: 0 },
  streetSignSingle_sw: { dx: 0, dy: 0 },
};

// Tree simulation
const TREE_SYSTEM_VERSION = 3;            // bump when generation algorithm changes
const TREE_MATURE_AGE = 6;
const TREE_BASE_DENSITY = 0.008;          // background (non-forest) tile density
const TREE_FOREST_COUNT_MIN = 15;
const TREE_FOREST_COUNT_MAX = 25;
const TREE_FOREST_RADIUS_MIN = 5;
const TREE_FOREST_RADIUS_MAX = 12;
const TREE_FOREST_STRENGTH_MIN = 0.45;
const TREE_FOREST_STRENGTH_MAX = 0.70;
const TREE_GROW_CHANCE_PER_TICK = 0.34;
const TREE_SPREAD_CHANCE_GROUND = 0.001;   // was 0.006 — slower spread prevents map saturation
const TREE_SPREAD_CHANCE_HILL = 0.003;     // was 0.024
const TREE_DEATH_CHANCE_PER_TICK = 0.0008; // mature trees slowly die, balancing spread
const TREE_SPREAD_NEIGHBOR_CAP = 3;        // no spread when this many cardinal neighbours already have trees
const TREE_VISUAL_OFFSET_COL_MAX = 5;
const TREE_VISUAL_OFFSET_ROW_MAX = 3;
const TREE_CANOPY_RADIUS = 5;
const TREE_POLLUTION_REDUCTION_PER_MATURE_TREE = 0.015;
const TREE_POLLUTION_REDUCTION_MAX_RATIO = 0.25;
const TREE_HAPPINESS_BONUS_MAX = 0.06;
const TREE_LAND_VALUE_BONUS_MAX = 0.14;
const TREE_FIRE_RISK_YOUNG = 0.018;
const TREE_FIRE_RISK_MATURE = 0.045;
const SCENIC_VIEW_RADIUS = 6;
const SCENIC_HAPPINESS_BONUS_MAX = 0.08;
const SCENIC_LAND_VALUE_BONUS_MAX = 0.16;
// The view a commercial lot's H/UH checklist reads (景觀) also counts what the city builds in
// sight - Norton 2026-12-21: 城市景觀一直好差好難升上UH. The natural view (getScenicValue: the
// sea within 6 tiles, or a hill) left an inland centre near 0, so UH's 0.35 was out of reach
// whatever the player built. A park by its kind (small/promenade, large), 維多利亞公園 by how
// many of its six parts are within reach, the tree canopy and the landmarks in sight add up to
// CITY_VIEW_BUILT_MAX on top. Land value and happiness still read the natural view alone.
const CITY_VIEW_PARK = Object.freeze({ 1: 0.10, 2: 0.18, 3: 0.30 });
// 維多利亞公園 (park_flagship, six 4x4 parts): the first part within FLAGSHIP_PARK_RADIUS gives
// CITY_VIEW_PARK[3], every further part more (Norton: 維多利亞公園疊加既景觀可以再上升多啲)
const CITY_VIEW_FLAGSHIP_EXTRA_PART = 0.08;
const CITY_VIEW_FLAGSHIP_PARTS_MAX = 6;
const CITY_VIEW_CANOPY = 0.15;
// Landmarks by their size and draw (Norton: 海洋公園，濕地公園，馬場 higher): view at the landmark,
// fading out over its radius. The strongest counts in full, the next at half, the third at a quarter.
const CITY_VIEW_LANDMARKS = Object.freeze({
  ocean_park: Object.freeze({ view: 0.40, radius: 18 }),
  wetland_park: Object.freeze({ view: 0.36, radius: 18 }),
  racecourse: Object.freeze({ view: 0.36, radius: 18 }),
  buddha_statue: Object.freeze({ view: 0.32, radius: 16 }),
  yacht_club: Object.freeze({ view: 0.30, radius: 16 }),
  walled_city_park: Object.freeze({ view: 0.28, radius: 14 }),
  cultural_center: Object.freeze({ view: 0.28, radius: 14 }),
  exhibition_center: Object.freeze({ view: 0.28, radius: 14 }),
  indoor_coliseum: Object.freeze({ view: 0.24, radius: 14 }),
  football_stadium: Object.freeze({ view: 0.24, radius: 14 }),
  grand_temple: Object.freeze({ view: 0.24, radius: 14 }),
  space_museum: Object.freeze({ view: 0.24, radius: 12 }),
  murray_house: Object.freeze({ view: 0.22, radius: 12 }),
  heritage_church: Object.freeze({ view: 0.20, radius: 10 }),
  heritage_temple: Object.freeze({ view: 0.18, radius: 10 }),
});
const CITY_VIEW_LANDMARK_STACK = Object.freeze([1, 0.5, 0.25]);
const CITY_VIEW_BUILT_MAX = 0.80;

// Bare land: dirt patches scattered across large flat grass regions, and
// derelict debris (dumped vehicles/containers) scattered across those dirt
// tiles. Both are purely decorative - see model-catalog.js's
// BARE_LAND_DEBRIS_KINDS for the actual sprite/weight table.
const BARE_LAND_VERSION = 3;                    // bump when either generator changes
const BARE_LAND_DIRT_CLUSTER_MIN_REGION_TILES = 60;   // smallest flat-grass region eligible for clusters
const BARE_LAND_DIRT_CLUSTER_TILES_PER_CLUSTER = 180; // ~1 cluster seed per this many eligible tiles
const BARE_LAND_DIRT_CLUSTER_RADIUS_MIN = 2;
const BARE_LAND_DIRT_CLUSTER_RADIUS_MAX = 4;
const BARE_LAND_DEBRIS_SPAWN_CHANCE = 0.10;
// Debris now renders at the same real-world scale as the game's own traffic
// vehicles (see BARE_LAND_DEBRIS_KINDS) - a small sprite, so its jitter range
// matches the tree canopy's (TREE_VISUAL_OFFSET_*), not a large prop's.
const BARE_LAND_DEBRIS_VISUAL_OFFSET_COL_MAX = 4;
const BARE_LAND_DEBRIS_VISUAL_OFFSET_ROW_MAX = 3;

// Power plant model assets and logical footprints
// Updated model canvases have an intentional isometric base point. Anchor that
// true lowest corner to the map rather than the wider "stable" alpha row above it.
const DEFAULT_BUILDING_ANCHOR_MODE = 'effective-bottom-to-map-bottom';

// Ground corners of building models whose picture is wider than their lot (signs, flagpoles, a
// bridge stub) or whose front corner is not centred under it (art drawn a little off 45°): the
// left, front and right points where the lot meets the ground, in source-PNG pixels. A model listed
// here is sized by its left-to-right ground span and anchored on its lot's centre line and front
// corner (building-ground-fit.js) instead of by its whole visible width; the front corner may lie
// below the canvas when the art's tip is clipped or its corner is chamfered. Proposed by
// scripts/detect-building-ground-corners.js and hand-calibrated with the 建築地盤校正 test-mode tool
// (2026-09-28). A corner may lie outside the canvas: that shrinks art drawn larger than its lot.
const BUILDING_GROUND_CORNERS = {
  // 信德中心's twelve pictures (building-models-draft/shuntak/game.py): one scale, the lot's corners where the model has them
  ...Object.fromEntries(['a', 'b', 'c', 'd'].flatMap((view) => [1, 2, 3].map((part) => [
    `Models/specialSites/4x4/shunTak4-${view}${part}.png`,
    { left: [0, 1784], front: [512, 2040], right: [1024, 1784] },
  ]))),
  // the 港澳碼頭's: the same scale, with room for what reaches out of its lot
  ...Object.fromEntries(['a', 'b', 'c', 'd'].flatMap((view) => [1, 2, 3, 4, 5, 6].map((part) => [
    `Models/specialSites/4x4/macauTerminal4-${view}${part}.png`,
    { left: [512, 1608], front: [1024, 1864], right: [1536, 1608] },
  ]))),
  // 海港城's (building-models-draft/harbourcity): 港威大廈 as the 信德中心; 海運大廈's pier and its two by two car ramp; 海洋中心's
  // lot of six by five, whose front corner is off the middle
  ...Object.fromEntries(['a', 'b', 'c', 'd'].flatMap((view, turn) => [
    ...[1, 2, 3].map((part) => [`Models/specialSites/4x4/gateway4-${view}${part}.png`, { left: [0, 1784], front: [512, 2040], right: [1024, 1784] }]),
    ...[1, 2, 3, 4, 5].map((part) => [`Models/specialSites/4x4/oceanTerminal4-${view}${part}.png`, { left: [0, 760], front: [512, 1016], right: [1024, 760] }]),
    [`Models/specialSites/4x4/oceanTerminal4-${view}6.png`, { left: [0, 376], front: [256, 504], right: [512, 376] }],
    [`Models/specialSites/6x5/oceanCentre6-${view}1.png`, turn % 2
      ? { left: [0, 783.3], front: [465.5, 1016], right: [1024, 736.7], oblong: true } : { left: [0, 736.7], front: [558.5, 1016], right: [1024, 783.3], oblong: true }],
  ])),
  // 香城大球場 (building-models-draft/stadium): its oblong lot, the long side on the right in views a and c and on the left in b and d
  ...Object.fromEntries(['', '-match'].flatMap((day) => [['a', 'b'], ['c', 'd']].flatMap(([right, left]) => [
    [`Models/specialSites/10x13/footballStadium10-${right}${day}.png`, { left: [0, 1594.78], front: [890.43, 2040], right: [2048, 1461.22], oblong: true }],
    [`Models/specialSites/10x13/footballStadium10-${left}${day}.png`, { left: [0, 1461.22], front: [1157.57, 2040], right: [2048, 1594.78], oblong: true }],
  ]))),
  // the container port's (building-models-draft/port/port_game.py): a module's lot is 1024 across whichever way it lies, a half one's 512;
  // the taller canvases are the offices' and the cranes', whose boom reaches past the lot
  ...Object.fromEntries(['a', 'b', 'c', 'd'].flatMap((view, turn) => {
    // [the lot's leftmost x, its span, how far the left corner, the front one and the right one are down, how far the front one is across], view a
    const lot = (name, [x, span, left, front, right, across], layers = ['g', 'u']) => layers.map((layer) => [`Models/containerPort/estate/portEstate-${name}-${layer}-${view}.png`, {
      left: [x, turn % 2 ? right : left], front: [x + (turn % 2 ? span - across : across), front], right: [x + span, turn % 2 ? left : right], oblong: true,
    }]);
    return [
      ...['yard', 'yardb', 'yardc', 'empty', 'gate', 'cfs', 'park'].flatMap((name) => lot(name, [512, 1024, 723.43, 1016, 796.57, 585.14])),
      ...lot('office', [512, 1024, 1747.43, 2040, 1820.57, 585.14]),
      ...lot('quay', [512, 1024, 690.43, 983, 763.57, 585.14]),
      ...['yardhalf', 'parkhalf'].flatMap((name) => lot(name, [0, 512, 401.6, 504, 350.4, 204.8])),
      ...lot('quayhalf', [256, 512, 378.6, 481, 327.4, 204.8]),
      ...['craneredup', 'cranenavyup', 'cranereddown', 'cranenavydown']
        .flatMap((name) => lot(name, [512, 1024, 1706.43, 1999, 1779.57, 585.14], name.endsWith('down') && turn < 2 ? ['u', 'b'] : ['u'])),
      [`Models/containerPort/estate/portEstate-lane-g-${view}.png`, { left: [0, 184], front: [128, 248], right: [256, 184] }],
    ];
  })),
  // (from all four sides, as the next ones: getLandmarkViewModels)
  ...Object.fromEntries(['', '-b', '-c', '-d'].map((view) => [`Models/specialSites/4x4/grandTemple4-01${view}.png`, { left: [0, 760], front: [512, 1016], right: [1024, 760] }])),   // 大型寺廟 (building-models-draft/temple)
  // 香城醫院, 香城大學, 香城理工大學 and 香城會議展覽中心 (building-models-draft/hospital, university, expo)
  ...Object.fromEntries(['hospital6-01', 'university6-01', 'university6-02'].flatMap((name) => ['', '-b', '-c', '-d'].map((view) => `${name}${view}`)).map((name) => [`Models/government/6x6/${name}.png`, { left: [0, 760], front: [512, 1016], right: [1024, 760] }])),
  ...Object.fromEntries(['', '-b', '-c', '-d'].map((view) => [`Models/specialSites/10x10/exhibitionCentre10-01${view}.png`, { left: [0, 1528], front: [1024, 2040], right: [2048, 1528] }])),
  // 立法局大樓 (building-models-draft/legco): its lot of four by three, the long side on the left in views a and c and on the right in b and d
  ...Object.fromEntries(['a', 'c'].map((view) => [`Models/government/4x3/legislativeCouncil4-${view}.png`, { left: [0, 723.43], front: [585.14, 1016], right: [1024, 796.57], oblong: true }])),
  ...Object.fromEntries(['b', 'd'].map((view) => [`Models/government/4x3/legislativeCouncil4-${view}.png`, { left: [0, 796.57], front: [438.86, 1016], right: [1024, 723.43], oblong: true }])),
  // The parks and sports grounds, drawn true to scale (building-models-draft/parks)
  ...Object.fromEntries(['park1-01', 'park1-02', 'park1-03', 'park1-04'].map((name) => [
    `Models/parks/park1x1/${name}.png`, { left: [32, 392], front: [256, 504], right: [480, 392] },
  ])),
  ...Object.fromEntries(['park2x2/park2-02', 'park2x2/park2-03-highScore', 'park2x2/sportField3-02', 'park3x3/park3-01', 'park3x3/sportField3-01', 'park3x3/swimmingPool3-01'].map((name) => [
    `Models/parks/${name}.png`, { left: [32, 776], front: [512, 1016], right: [992, 776] },
  ])),
  // Accepted civic replacements: fit their parcel, not the transparent canvas.
  'Models/publicMarket/pm_market3x3_style_v3.png': { left: [200, 800], front: [800, 1100], right: [1400, 800] },
  // All six Victoria Park modules (building-models-draft/parks/victoria.py) share the same 80m lot and must keep identical anchors.
  'Models/parks/park4x4/victoriaPark4-01.png': { left: [32, 776], front: [512, 1016], right: [992, 776] },
  ...Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
    `Models/parks/park4x4/victoriaPark4-module0${index + 1}.png`,
    { left: [32, 776], front: [512, 1016], right: [992, 776] },
  ])),
  'Models/commercial/1x1/commercialBuilding1-03-L.png': { left: [172, 864.3], front: [545.4, 1066.9], right: [871.3, 871.8] },
  'Models/commercial/3x3/commercialBuilding3-07-M.png': { left: [-47.2, 612.5], front: [558.7, 930.4], right: [1062.1, 656.9] },
  'Models/commercial/3x3/commercialBuilding3-10-M.png': { left: [11, 771.3], front: [539.3, 1019.7], right: [1013, 785.2] },
  'Models/commercial/3x3/commercialBuilding3-11-H.png': { left: [-32.4, 732.5], front: [547.2, 1037.8], right: [1066.9, 756.8] },
  'Models/commercial/3x3/commercialBuilding3-13-H.png': { left: [0, 936.44], front: [512, 1192.44], right: [1024, 936.44] },
  'Models/commercial/4x4/commercialBuilding4-02-H.png': { left: [16, 739], front: [531, 996.4], right: [1014.3, 749.6] },
  'Models/commercial/4x4/commercialBuilding4-03-L.png': { left: [17, 709.7], front: [531.6, 967], right: [1007, 729.3] },
  'Models/commercial/4x4/commercialBuilding4-04-L.png': { left: [14, 710.8], front: [526.6, 967.1], right: [1017, 721.9] },
  'Models/government/2x2/fireStation2-01.png': { left: [-14.5, 695.7], front: [539.1, 981.8], right: [1057.9, 719.2] },
  'Models/government/2x2/firestation2-02.png': { left: [4, 741.6], front: [516.9, 998.1], right: [1019, 747] },
  'Models/government/3x3/college3-01.png': { left: [162, 862.3], front: [528.8, 1036.5], right: [860, 867.6] },
  'Models/government/3x3/college3-02.png': { left: [162, 859.7], front: [515.7, 1034.8], right: [860, 867.8] },
  'Models/government/3x3/college3-03.png': { left: [158, 858.5], front: [519.5, 1033.9], right: [865, 861.2] },
  'Models/industrial/1x1/industrialBuilding1-01.png': { left: [72, 789.3], front: [485.3, 996], right: [936, 741.6] },
  'Models/industrial/1x1/industrialBuilding1-02.png': { left: [70, 774.5], front: [545.3, 1005], right: [1004, 773.3] },
  'Models/industrial/2x2/industrialBuilding2-04.png': { left: [20, 783.5], front: [507.7, 1027.4], right: [1006, 783.3] },
  'Models/industrial/2x2/industrialBuilding2-05.png': { left: [24, 778.1], front: [509.3, 1008.6], right: [1006, 772.6] },
  'Models/industrial/2x2/industrialBuilding2-06.png': { left: [7, 770.9], front: [463.8, 999.4], right: [1023, 719.8] },
  'Models/industrial/2x2/industrialBuilding2-07.png': { left: [18, 740.5], front: [533.4, 998.2], right: [1005, 762.4] },
  'Models/industrial/2x2/sciencePark2-04.png': { left: [0, 759.6], front: [504.3, 1011.8], right: [1023, 755] },
  'Models/industrial/3x3/industrialBuilding3-01.png': { left: [1, 756.6], front: [546, 1018.2], right: [1023, 784.5] },
  'Models/industrial/3x3/sciencePark3-02.png': { left: [0, 741.9], front: [518.6, 1001.2], right: [1023, 749] },
  'Models/powerStation/nuclearPower4x4.png': { left: [-90, 670.4], front: [513.2, 968.8], right: [1110.8, 666.2] },
  'Models/residential/house1x1/house1-01-L-LD.png': { left: [41, 782.7], front: [486.5, 1005.4], right: [972, 762.6] },
  'Models/residential/house1x1/house1-02-L-LD.png': { left: [18, 755.2], front: [518.2, 1018.2], right: [1076.2, 726.9] },
  'Models/residential/house1x1/house1-05-H-LD.png': { left: [0, 765.6], front: [498.3, 1014.7], right: [1021, 753.3] },
  'Models/residential/house2x2/residential2-02-M-HD.png': { left: [220, 1000.1], front: [501.5, 1140.8], right: [801, 991] },
  'Models/residential/house2x2/residential2-03-UH-LD.png': { left: [15, 775.4], front: [501.8, 1016.4], right: [1008, 763.3] },
  'Models/residential/house2x2/residential2-16-H-HD.png': { left: [212, 991], front: [520.5, 1146.8], right: [807, 999.3] },
  'Models/residential/house2x2/residential2-17-H-HD.png': { left: [232, 1000.6], front: [515.5, 1142.3], right: [791, 1004.6] },
  'Models/residential/house3x3/residential3-05-UH-LD.png': { left: [-82.9, 698.2], front: [516.2, 1001.6], right: [1103.8, 711.6] },
  'Models/residential/house4x4/residential4-02-M-MD.png': { left: [22.7, 684.9], front: [497.8, 926], right: [1001, 675] },
  'Models/residential/house5x5/residential5-01-H-MD.png': { left: [21, 717.9], front: [523.7, 966.7], right: [1008, 722.2] },
  'Models/specialSites/2x2/murrayHouse2-02.png': { left: [0, 759.76], front: [512, 1015.76], right: [1024, 759.76] },
  'Models/specialSites/3x3/stJohnsCathedral3-01.png': { left: [0, 760.15], front: [512, 1016.15], right: [1024, 760.15] },
  'Models/specialSites/2x2/tample2-01.png': { left: [21, 718.3], front: [518.2, 966.9], right: [1002, 724.9] },
  'Models/specialSites/3x3/hungHomColiseum3-01_fixed.png': { left: [18, 720.6], front: [519.8, 971.4], right: [1006, 728.3] },
  'Models/specialSites/3x3/tample3-01.png': { left: [9, 699.6], front: [563.6, 971.4], right: [1012, 753.9] },
  'Models/specialSites/4x4/culturalCentre4-01.png': { left: [5, 905.8], front: [524.7, 1165.7], right: [1014, 921] },
  // 聖約翰座堂, 美利樓 and The Waterfront (landmark-lots.js): one scale, 256 pixels a tile, each piece's corners where the model
  // has them (building-models-draft/landmarks/gamelook.py)
  'Models/specialSites/lots/stJohnsCathedral2-a1.png': { left: [0, 760.29], front: [512, 1016.29], right: [1024, 760.29] },
  'Models/specialSites/lots/stJohnsCathedral2-a2.png': { left: [0, 760.29], front: [512, 1016.29], right: [1024, 760.29] },
  'Models/specialSites/lots/stJohnsCathedral2-b1.png': { left: [0, 759.83], front: [512, 1015.83], right: [1024, 759.83] },
  'Models/specialSites/lots/stJohnsCathedral2-b2.png': { left: [0, 1783.83], front: [512, 2039.83], right: [1024, 1783.83] },
  'Models/specialSites/lots/stJohnsCathedral2-c1.png': { left: [0, 759.83], front: [512, 1015.83], right: [1024, 759.83] },
  'Models/specialSites/lots/stJohnsCathedral2-c2.png': { left: [0, 1783.83], front: [512, 2039.83], right: [1024, 1783.83] },
  'Models/specialSites/lots/stJohnsCathedral2-d1.png': { left: [0, 760.29], front: [512, 1016.29], right: [1024, 760.29] },
  'Models/specialSites/lots/stJohnsCathedral2-d2.png': { left: [0, 760.29], front: [512, 1016.29], right: [1024, 760.29] },
  'Models/specialSites/lots/murrayHouse2r-a1.png': { left: [0, 760.34], front: [512, 1016.34], right: [1024, 760.34] },
  'Models/specialSites/lots/murrayHouse2r-a2.png': { left: [0, 760.34], front: [512, 1016.34], right: [1024, 760.34] },
  'Models/specialSites/lots/murrayHouse2r-b1.png': { left: [0, 760.5], front: [512, 1016.5], right: [1024, 760.5] },
  'Models/specialSites/lots/murrayHouse2r-b2.png': { left: [0, 760.5], front: [512, 1016.5], right: [1024, 760.5] },
  'Models/specialSites/lots/murrayHouse2r-c1.png': { left: [0, 759.52], front: [512, 1015.52], right: [1024, 759.52] },
  'Models/specialSites/lots/murrayHouse2r-c2.png': { left: [0, 759.52], front: [512, 1015.52], right: [1024, 759.52] },
  'Models/specialSites/lots/murrayHouse2r-d1.png': { left: [0, 759.74], front: [512, 1015.74], right: [1024, 759.74] },
  'Models/specialSites/lots/murrayHouse2r-d2.png': { left: [0, 759.74], front: [512, 1015.74], right: [1024, 759.74] },
  'Models/specialSites/lots/waterfrontHotel-a1.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-a2.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-a3.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-a4.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-a5.png': { left: [0, 1783.55], front: [512, 2039.55], right: [1024, 1783.55] },
  'Models/specialSites/lots/waterfrontHotel-b1.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-b2.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-b3.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-b4.png': { left: [128, 439.55], front: [256, 503.55], right: [384, 439.55] },
  'Models/specialSites/lots/waterfrontHotel-b5.png': { left: [0, 1783.55], front: [512, 2039.55], right: [1024, 1783.55] },
  'Models/specialSites/lots/waterfrontHotel-c1.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-c2.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-c3.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-c4.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-c5.png': { left: [0, 1784.31], front: [512, 2040.31], right: [1024, 1784.31] },
  'Models/specialSites/lots/waterfrontHotel-d1.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-d2.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-d3.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-d4.png': { left: [128, 440.31], front: [256, 504.31], right: [384, 440.31] },
  'Models/specialSites/lots/waterfrontHotel-d5.png': { left: [0, 1784.31], front: [512, 2040.31], right: [1024, 1784.31] },
};

const POWER_PLANT_MODELS = {
  power_plant_coal: {
    spriteKey: 'power_plant_coal_2x2',
    path: 'Models/powerStation/coalPowerPlant.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  power_plant_solar: {
    spriteKey: 'power_plant_solar_2x2',
    path: 'Models/powerStation/solarPowerPlant.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  // 一格 20m: the reactor dome (about 40 m across) puts this art at 12x12 (2026-10-17)
  power_plant_nuclear: {
    spriteKey: 'power_plant_nuclear_12x12',
    path: 'Models/powerStation/nuclearPower4x4.png',
    footprintCols: 12,
    footprintRows: 12,
  },
};

// Power plant models at a lot size since replaced: only plants already standing in saved cities use
// them. Same art, sharing the current model's texture.
const LEGACY_POWER_PLANT_MODELS = {
  power_plant_nuclear: [
    { spriteKey: 'power_plant_nuclear_4x4', textureKey: 'power_plant_nuclear_12x12', path: 'Models/powerStation/nuclearPower4x4.png', footprintCols: 4, footprintRows: 4, legacy: true },
  ],
};

// [type, model] for every power plant model, legacy lots included.
function getPowerPlantModelEntries() {
  return [
    ...Object.entries(POWER_PLANT_MODELS),
    ...Object.entries(LEGACY_POWER_PLANT_MODELS).flatMap(([type, models]) => models.map((model) => [type, model])),
  ];
}

function getPowerPlantModelBySpriteKey(key) {
  const entry = getPowerPlantModelEntries().find(([, model]) => model.spriteKey === key);
  return entry ? { type: entry[0], model: entry[1] } : null;
}

const SERVICE_BUILDING_MODELS = {
  fire_station: {
    spriteKey: 'fire_station_2x2',
    path: 'Models/government/2x2/fireStation2-01.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  police_station: {
    spriteKey: 'police_station_2x2',
    path: 'Models/government/2x2/policeStation2-01.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  // 2026-10-17 一格 20m (docs/world-scale.md): the school art is drawn for a 3x3 and a 4x4 lot,
  // the hospital's then for 5x5 (6x6 since 2027-01-02). Schools and hospitals already built keep their old lot through
  // LEGACY_SERVICE_BUILDING_MODELS below. The primary school's 3x3 art is its own file (the old art on a plinth).
  primary_school: {
    // the 2x2 art shrunk to 80% on a paved plinth: about 22.6 m a tile on 3x3
    spriteKey: 'primary_school_3x3',
    path: 'Models/government/3x3/primarySchool3-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  secondary_school: {
    // the 2x2 art as it is: about 22.9 m a tile on 3x3 (4x4 drew it too big, 17 m a tile)
    spriteKey: 'secondary_school_3x3',
    path: 'Models/government/2x2/secondarySchool2-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  library: {
    // the 2x2 art as it is: a storey of 2.6 m on 2x2, 4 m on 3x3
    spriteKey: 'library_3x3',
    path: 'Models/government/2x2/library2-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  community_college: {
    spriteKey: 'community_college_3x3',
    path: 'Models/government/3x3/college3-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  university: {
    // 香城大學 (building-models-draft/university/campus.py)
    spriteKey: 'university_6x6',
    path: 'Models/government/6x6/university6-01.png',
    footprintCols: 6,
    footprintRows: 6,
  },
  hospital: {
    // 香城醫院 (building-models-draft/hospital)
    spriteKey: 'hospital_6x6',
    path: 'Models/government/6x6/hospital6-01.png',
    footprintCols: 6,
    footprintRows: 6,
  },
  // 立法局大樓 (legislative-council.js): LEGISLATIVE_COUNCIL_VIEW_MODELS are its pictures from the other sides
  legislative_council: {
    spriteKey: 'legislative_council_4x3_b',
    path: 'Models/government/4x3/legislativeCouncil4-b.png',
    footprintCols: 3,
    footprintRows: 4,
  },
  stock_exchange: {
    spriteKey: 'stock_exchange_4x4',
    path: 'Models/government/4x4/stockExchange4-01.png',
    footprintCols: 4,
    footprintRows: 4,
  },
  // Sports grounds: two sizes, handled via SPORT_GROUND_OPTIONS picker
  sports_ground_small: {
    spriteKey: 'sports_ground_2x2',
    path: 'Models/parks/park2x2/sportField3-02.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 2,
    footprintRows: 2,
  },
  sports_ground_large: {
    spriteKey: 'sports_ground_3x3',
    path: 'Models/parks/park3x3/sportField3-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
};

// Same-service visual variants are chosen when the player constructs the
// building. The chosen sprite key is persisted, so loading a save never
// changes an existing building's appearance.
const SERVICE_BUILDING_MODEL_VARIANTS = {
  fire_station: [
    SERVICE_BUILDING_MODELS.fire_station,
    {
      spriteKey: 'fire_station_2x2_alt',
      path: 'Models/government/2x2/firestation2-02.png',
      footprintCols: 2,
      footprintRows: 2,
    },
  ],
  police_station: [
    SERVICE_BUILDING_MODELS.police_station,
    {
      spriteKey: 'police_station_2x2_alt',
      path: 'Models/government/2x2/policeStation2-02.png',
      footprintCols: 2,
      footprintRows: 2,
    },
  ],
  secondary_school: [
    SERVICE_BUILDING_MODELS.secondary_school,
    {
      spriteKey: 'secondary_school_3x3_alt',
      path: 'Models/government/2x2/secondarySchool2-02.png',
      footprintCols: 3,
      footprintRows: 3,
    },
  ],
  community_college: [
    SERVICE_BUILDING_MODELS.community_college,
    {
      spriteKey: 'community_college_3x3_alt_2',
      path: 'Models/government/3x3/college3-02.png',
      footprintCols: 3,
      footprintRows: 3,
    },
    {
      spriteKey: 'community_college_3x3_alt_3',
      path: 'Models/government/3x3/college3-03.png',
      footprintCols: 3,
      footprintRows: 3,
    },
    {
      spriteKey: 'community_college_3x3_alt_4',
      path: 'Models/government/3x3/college3-04.png',
      footprintCols: 3,
      footprintRows: 3,
    },
  ],
  university: [
    SERVICE_BUILDING_MODELS.university,
    {
      // 香城理工大學 (building-models-draft/university/poly.py)
      spriteKey: 'university_6x6_alt',
      path: 'Models/government/6x6/university6-02.png',
      footprintCols: 6,
      footprintRows: 6,
    },
  ],
};

function getServiceBuildingModels(buildingType) {
  return SERVICE_BUILDING_MODEL_VARIANTS[buildingType]
    ?? (SERVICE_BUILDING_MODELS[buildingType] ? [SERVICE_BUILDING_MODELS[buildingType]] : []);
}

// Service models at the lot size they had before a resize, under their old sprite keys: only the
// buildings standing in saved cities use them (never chosen for a new building, so not in
// getServiceBuildingModels). Same art as the current model, sharing its texture (textureKey); its
// night bake and light profile are shared too (day-night-lighting.js names night art after the file).
const LEGACY_SERVICE_BUILDING_MODELS = {
  primary_school: [
    { spriteKey: 'primary_school_2x2', path: 'Models/government/2x2/primarySchool2-01.png', footprintCols: 2, footprintRows: 2, legacy: true },
  ],
  secondary_school: [
    { spriteKey: 'secondary_school_2x2', textureKey: 'secondary_school_3x3', path: 'Models/government/2x2/secondarySchool2-01.png', footprintCols: 2, footprintRows: 2, legacy: true },
    { spriteKey: 'secondary_school_2x2_alt', textureKey: 'secondary_school_3x3_alt', path: 'Models/government/2x2/secondarySchool2-02.png', footprintCols: 2, footprintRows: 2, legacy: true },
    // 4x4 for one day (2026-10-17) before it proved too big
    { spriteKey: 'secondary_school_4x4', textureKey: 'secondary_school_3x3', path: 'Models/government/2x2/secondarySchool2-01.png', footprintCols: 4, footprintRows: 4, legacy: true },
    { spriteKey: 'secondary_school_4x4_alt', textureKey: 'secondary_school_3x3_alt', path: 'Models/government/2x2/secondarySchool2-02.png', footprintCols: 4, footprintRows: 4, legacy: true },
  ],
  library: [
    { spriteKey: 'library_2x2', textureKey: 'library_3x3', path: 'Models/government/2x2/library2-01.png', footprintCols: 2, footprintRows: 2, legacy: true },
  ],
  // (the new ones' pictures on the lots they had; landmark-renewal.js gives a loaded one its true lot where there is room)
  hospital: [
    { spriteKey: 'hospital_5x5', textureKey: 'hospital_6x6', path: 'Models/government/6x6/hospital6-01.png', footprintCols: 5, footprintRows: 5, legacy: true },
    { spriteKey: 'hospital_4x4', textureKey: 'hospital_6x6', path: 'Models/government/6x6/hospital6-01.png', footprintCols: 4, footprintRows: 4, legacy: true },
  ],
  university: [
    { spriteKey: 'university_4x4', textureKey: 'university_6x6', path: 'Models/government/6x6/university6-01.png', footprintCols: 4, footprintRows: 4, legacy: true },
    { spriteKey: 'university_4x4_alt', textureKey: 'university_6x6_alt', path: 'Models/government/6x6/university6-02.png', footprintCols: 4, footprintRows: 4, legacy: true },
  ],
  // (with their own pictures)
  legislative_council: [
    { spriteKey: 'legislative_council_2x2', path: 'Models/government/2x2/legislativeCouncil2-02.png', footprintCols: 2, footprintRows: 2, legacy: true },
    { spriteKey: 'legislative_council_2x2_alt', path: 'Models/government/2x2/legislativeCouncil2-01.png', footprintCols: 2, footprintRows: 2, legacy: true },
  ],
};
// 立法局大樓 from its other sides: fetched when first shown, on the desktop too (main.js preload)
const LEGISLATIVE_COUNCIL_VIEW_MODELS = Object.freeze([['a', 4, 3], ['c', 4, 3], ['d', 3, 4]].map(([view, footprintCols, footprintRows]) => Object.freeze({
  spriteKey: `legislative_council_4x3_${view}`, path: `Models/government/4x3/legislativeCouncil4-${view}.png`, footprintCols, footprintRows, onDemand: true })));

// Every model a service building of this type may be drawn with, legacy lots included: for
// resolving saved sprite keys and loading their art.
function getServiceBuildingModelsWithLegacy(buildingType) {
  const models = [...getServiceBuildingModels(buildingType), ...(LEGACY_SERVICE_BUILDING_MODELS[buildingType] ?? [])];
  if (buildingType === 'legislative_council') return [...models, ...LEGISLATIVE_COUNCIL_VIEW_MODELS];
  return buildingType === 'hospital' || buildingType === 'university'
    ? [...models, ...getServiceBuildingModels(buildingType).flatMap(getLandmarkViewModels)] : models;
}

// The landmarks in one picture that can be turned (landmark-facing.js): the same 3D model with its front to the viewer's lower
// right (b), upper right (c) and upper left (d), fetched when first shown. The model itself is view a, to the lower left.
function getLandmarkViewModels(model) {
  return ['b', 'c', 'd'].map((view) => ({
    spriteKey: `${model.spriteKey}_${view}`,
    path: model.path.replace(/\.png$/, `-${view}.png`),
    footprintCols: model.footprintCols,
    footprintRows: model.footprintRows,
    onDemand: true,
  }));
}

// These frequently repeated civic buildings use every visual variant in a
// predictable order before starting over. Other service types retain their
// existing random selection behaviour.
const CYCLIC_SERVICE_BUILDING_TYPES = new Set([
  'fire_station',
  'police_station',
  'community_college',
  'university',
]);

function selectServiceBuildingModel(buildingType, existingCount = 0, randomValue = Math.random()) {
  const models = getServiceBuildingModels(buildingType);
  if (models.length === 0) return null;

  if (CYCLIC_SERVICE_BUILDING_TYPES.has(buildingType)) {
    const index = Math.max(0, Math.floor(Number(existingCount) || 0)) % models.length;
    return models[index];
  }

  const randomIndex = Math.min(models.length - 1, Math.floor(Math.max(0, Number(randomValue) || 0) * models.length));
  return models[randomIndex];
}

// ── Special buildings (landmarks) ──────────────────────────────────────────
// Population/policy-gated one-off buildings. Placed through the same
// placeInfraBuilding() pipeline as SERVICE_BUILDING_MODELS, but gated by
// SPECIAL_BUILDING_UNLOCKS instead of budget alone.
const SPECIAL_BUILDING_MODELS = {
  // 社區中心 (welfare.js): Norton's render (2026-11-21, scripts/source-art/artDebt/fit_square.py), after the
  // library's art stood in. The sprite key stays, so centres already built take the new art.
  community_centre: {
    spriteKey: 'community_centre_2x2',
    path: 'Models/government/2x2/communityCentre2-01.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  public_market: {
    spriteKey: 'public_market_2x2',
    path: 'Models/publicMarket/pm_market3x3_style_v3.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  exhibition_center: {
    // 香城會議展覽中心 (building-models-draft/expo)
    spriteKey: 'exhibition_center_10x10',
    path: 'Models/specialSites/10x10/exhibitionCentre10-01.png',
    footprintCols: 10,
    footprintRows: 10,
  },
  cultural_center: {
    // 6x6 since 2026-10-17: its clock tower (44 m to the roof) measured about 30 m a tile at 4x4
    spriteKey: 'cultural_center_6x6',
    path: 'Models/specialSites/4x4/culturalCentre4-01.png',
    footprintCols: 6,
    footprintRows: 6,
  },
  space_museum: {
    // 3x3 since 2026-10-17: its dome (at least the 23 m projection dome) measured 24-31 m a tile at 2x2
    spriteKey: 'space_museum_3x3',
    path: 'Models/specialSites/2x2/spaceMuseum2-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  buddha_statue: {
    spriteKey: 'buddha_statue_3x3',
    path: 'Models/specialSites/3x3/buddha3-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  heritage_temple: {
    spriteKey: 'heritage_temple_2x2',
    path: 'Models/specialSites/2x2/tample2-01.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  grand_temple: {
    // at true size (building-models-draft/temple); the 3x3 one of older saves: LEGACY_SPECIAL_BUILDING_MODELS
    spriteKey: 'grand_temple_4x4',
    path: 'Models/specialSites/4x4/grandTemple4-01.png',
    footprintCols: 4,
    footprintRows: 4,
  },
  indoor_coliseum: {
    // 5x5 since 2026-10-17: its roof (an estimated 80-90 m square round a 40 m arena) measured
    // about 34-38 m a tile at 3x3
    spriteKey: 'indoor_coliseum_5x5',
    path: 'Models/specialSites/3x3/hungHomColiseum3-01_fixed.png',
    footprintCols: 5,
    footprintRows: 5,
  },
  ocean_park: {
    spriteKey: 'ocean_park_8x8',
    path: 'Models/specialSites/4x4/oceanPark4-01.png',
    footprintCols: 8,
    footprintRows: 8,
  },
  // 香城大球場 (football-stadium.js): its four pictures are FOOTBALL_STADIUM_MODELS
  football_stadium: {
    spriteKey: 'football_stadium_10x13_a',
    path: 'Models/specialSites/10x13/footballStadium10-a.png',
    footprintCols: 10,
    footprintRows: 13,
  },
  airport: {
    spriteKey: 'airport_12x12',
    path: 'Models/airPort/12x12/airport12-01.png',
    // The source image is occasionally replaced without changing its filename.
    // Version the request URL so browsers do not retain the previous airport.
    cacheVersion: '20260802-12x12-hd-v1',
    footprintCols: 12,
    footprintRows: 12,
    // The painted ground diamond is slightly taller than the game's 2:1
    // isometric projection. Correct Y only so it fits exactly inside 12×12
    // instead of covering the sidewalk on either diagonal edge.
    scaleYMultiplier: 0.964,
  },
};

// 機場客運大樓 (Terminal B, airport expansion phase 1): a compact 6x6 terminal built beside the airport.
// Art: cut from the airport's own terminal (airport-parts-draft/build_terminal_compact.py). It is
// square on purpose: building sprites do not turn with the map, so only square lots stay true.
SPECIAL_BUILDING_MODELS.airport_terminal = {
  spriteKey: 'airport_terminal_6x6',
  path: 'Models/airPort/terminal/6x6/airportTerminal6-01.png',
  cacheVersion: '20261220-terminal-6x6-v1',
  footprintCols: 6,
  footprintRows: 6,
  // same painted tile ratio as the airport art (see the airport's scaleYMultiplier)
  scaleYMultiplier: 0.964,
};

// 機場跑道（二號）: a 6x6 section of a second runway, parallel to the airport's, two sections end to end
// (airport-routes.js: the lots, the daily-flight bonus). Drawn in code (airport-parts-draft/build_runway.py),
// one picture per map rotation (SPECIAL_BUILDING_ROTATION_MODELS).
SPECIAL_BUILDING_MODELS.airport_runway = {
  spriteKey: 'airport_runway_6x6',
  path: 'Models/airPort/runway/6x6/airportRunway6-rot3.png',
  cacheVersion: '20261220-runway-6x6-v1',
  footprintCols: 6,
  footprintRows: 6,
  scaleYMultiplier: 0.964,
};

// 機場配套建築 (the airport parts art pack, Models/airPort/parts/, staged by airport-parts-draft/build_parts.py):
// square lots with one picture per map rotation. The pack's pictures turn the other way round from the
// airport's (its rot1 is the view a quarter turn the other way), so map rotation r shows picture (4 - r) % 4.
const AIRPORT_PART_TYPES = Object.freeze({
  airport_tower_small:     Object.freeze({ folder: 'towerS', size: 1 }),
  airport_tower_large:     Object.freeze({ folder: 'towerL', size: 2 }),
  airport_radar:           Object.freeze({ folder: 'radar', size: 1 }),
  airport_light_mast:      Object.freeze({ folder: 'lightmast', size: 1 }),
  airport_fire_station:    Object.freeze({ folder: 'firestation', size: 2 }),
  airport_fuel_farm:       Object.freeze({ folder: 'fuelfarm', size: 2 }),
  airport_car_park:        Object.freeze({ folder: 'carpark', size: 3 }),
  airport_terminal_small:  Object.freeze({ folder: 'terminalS', size: 4 }),
  airport_terminal_medium: Object.freeze({ folder: 'terminalM', size: 6 }),
});
const AIRPORT_PART_CACHE_VERSION = '20261220-airport-parts-v1';
function getAirportPartPicture(rotation) {
  return (4 - (((Number(rotation) || 0) % 4) + 4) % 4) % 4;
}
function getAirportPartModel(type, picture) {
  const part = AIRPORT_PART_TYPES[type];
  return {
    spriteKey: `${type}_rot${picture}`,
    path: `Models/airPort/parts/${part.folder}/${part.folder}-rot${picture}.png`,
    cacheVersion: AIRPORT_PART_CACHE_VERSION,
    footprintCols: part.size,
    footprintRows: part.size,
  };
}
Object.keys(AIRPORT_PART_TYPES).forEach((type) => {
  SPECIAL_BUILDING_MODELS[type] = getAirportPartModel(type, 0);
});

// Existing saves used the same source art as a 6x6 airport. Keep that visual
// footprint loadable so migration never claims or overwrites adjacent tiles.
const LEGACY_AIRPORT_MODEL = {
  spriteKey: 'airport_6x6_legacy',
  // Keep the legacy key as a footprint/save profile only. All airport sizes
  // render from the canonical 12x12 texture so Phaser decodes/uploads the
  // shared source image once instead of once per historic footprint.
  textureKey: 'airport_12x12',
  path: 'Models/airPort/12x12/airport12-01.png',
  cacheVersion: '20260802-12x12-hd-v1',
  footprintCols: 6,
  footprintRows: 6,
  scaleYMultiplier: 0.964,
};

const LEGACY_AIRPORT_8X8_MODEL = {
  spriteKey: 'airport_8x8_legacy',
  textureKey: 'airport_12x12',
  path: 'Models/airPort/12x12/airport12-01.png',
  cacheVersion: '20260802-12x12-hd-v1',
  footprintCols: 8,
  footprintRows: 8,
  scaleYMultiplier: 0.964,
};

// Ocean Park used a 4x4 footprint before becoming a council-approved 8x8
// project. Keep old cities on their original occupied tiles while new
// construction uses the larger footprint.
const LEGACY_OCEAN_PARK_MODEL = {
  spriteKey: 'ocean_park_4x4',
  path: 'Models/specialSites/4x4/oceanPark4-01.png',
  footprintCols: 4,
  footprintRows: 4,
};

// 海事處 (typhoon-shelter-market.js): built on a typhoon shelter's waterfront gravel, beside a
// road - a wholesale fish market where the boats land their catch, a seafood restaurant, and a
// loading bay the fish trucks pull into and the catch is piled up in.
SPECIAL_BUILDING_MODELS.fish_market = {
  spriteKey: 'fish_market_1x1',
  path: 'Models/specialSites/1x1/fishMarket1-01.png',
  footprintCols: 1,
  footprintRows: 1,
};
SPECIAL_BUILDING_MODELS.seafood_restaurant = {
  spriteKey: 'seafood_restaurant_1x1',
  path: 'Models/specialSites/1x1/seafoodRestaurant1-01.png',
  footprintCols: 1,
  footprintRows: 1,
};
// 遊艇會: a yacht club's house on a shelter's waterfront - a strong view and a wealthy neighbourhood
// (SPECIAL_BUILDING_EFFECTS, WEALTH_DISTRICT_ULTRA_RICH_LANDMARK_TYPES), and more of its shelter's
// berths given to yachts (typhoon-shelter-fishery.js).
SPECIAL_BUILDING_MODELS.yacht_club = {
  spriteKey: 'yacht_club_1x1',
  path: 'Models/specialSites/1x1/yachtClub1-01.png',
  footprintCols: 1,
  footprintRows: 1,
};
// 黃金海岸酒店: a resort hotel by a yacht club (whyNotGoldCoastHotel, typhoon-shelter-market.js) - its
// guests count in the city's tourism (getTyphoonShelterTouristCapacity). Never mirrored (its name is
// on the tower); its lights come on at dusk (refreshTyphoonShelterBuildingSprites).
SPECIAL_BUILDING_MODELS.gold_coast_hotel = {
  spriteKey: 'gold_coast_hotel_4x4',
  path: 'Models/specialSites/4x4/goldCoastHotel4-01.png',
  footprintCols: 4,
  footprintRows: 4,
};
SPECIAL_BUILDING_MODELS.fish_loading_bay = {
  spriteKey: 'fish_loading_bay_2x2',
  path: 'Models/specialSites/2x2/fishLoadingBay2-01.png',
  footprintCols: 2,
  footprintRows: 2,
};
// 郵輪碼頭 (cruise-terminal.js, P4 第 14 章): Norton's two views (2026-11-20, sea side and land side)
// squared to 2:1 on a 6x6 lot on the shore, the berth along the sea side, what the art leaves bare on a
// faint pad (scripts/source-art/cruiseTerminal/fit.py). Turned to the sea by CRUISE_TERMINAL_FACING_MODELS.
SPECIAL_BUILDING_MODELS.cruise_terminal = {
  spriteKey: 'cruise_terminal_6x6',
  path: 'Models/specialSites/6x6/cruiseTerminal6-01.png',
  footprintCols: 6,
  footprintRows: 6,
};
// 九龍城寨文化園區 (walled-city.js, P4 第 14 章): Norton's render (2026-11-20), drawn at 2:1 already;
// scripts/source-art/walledCity/fit.py only cleans its alpha and cuts it to its box. A 4x4 lot (Norton:
// 「好似4x4比例啱啲」); parks built on the stand-in's 6x6 keep it (LEGACY_SPECIAL_BUILDING_MODELS).
SPECIAL_BUILDING_MODELS.walled_city_park = {
  spriteKey: 'walled_city_park_4x4',
  path: 'Models/specialSites/4x4/walledCityPark4-01.png',
  footprintCols: 4,
  footprintRows: 4,
};
// 濕地公園 (第 8 章): Norton's render (2026-11-21), drawn at 2:1 already (artDebt/fit_square.py), after the
// flagship park stood in.
SPECIAL_BUILDING_MODELS.wetland_park = {
  spriteKey: 'wetland_park_4x4',
  path: 'Models/specialSites/4x4/wetlandPark4-01.png',
  footprintCols: 4,
  footprintRows: 4,
};
// 沙田馬場 (第 6 章, racecourse.js): Norton's render (2026-11-21) cut in two 6x6 halves for its 6x12 lot
// (artDebt/fit_racecourse.py). The model is the front half; RACECOURSE_HALF_MODELS hold the back half and
// both mirrors, which racecourse.js picks by how the map is turned so the halves always join.
SPECIAL_BUILDING_MODELS.racecourse = {
  spriteKey: 'racecourse_6x6a',
  path: 'Models/specialSites/6x6/racecourse6-01a.png',
  footprintCols: 6,
  footprintRows: 6,
};
// 信德中心 (shun-tak.js): three 4x4 pieces of a 12x4 lot, each in the map's four views (one 3D model,
// building-models-draft/shuntak). The model is the piece with the front door, as first seen.
const SHUN_TAK_MODELS = Object.freeze(['a', 'b', 'c', 'd'].flatMap((view) => [1, 2, 3].map((part) => Object.freeze({
  spriteKey: `shun_tak_4x4_${view}${part}`,
  path: `Models/specialSites/4x4/shunTak4-${view}${part}.png`,
  footprintCols: 4,
  footprintRows: 4,
}))));
SPECIAL_BUILDING_MODELS.shun_tak_centre = SHUN_TAK_MODELS[2];
// 聖約翰座堂, 美利樓 and The Waterfront 海濱大酒店 at true size (landmark-lots.js): the pieces of their lots, each in the map's four
// views (one 3D model each, building-models-draft/landmarks). A type's model is its last piece, the building itself, as first seen.
const LANDMARK_LOT_MODELS = Object.freeze(Object.fromEntries([
  ['heritage_church', 'st_johns', 'stJohnsCathedral2', [2, 2]],
  ['murray_house', 'murray_house_lot', 'murrayHouse2r', [2, 2]],
  ['waterfront_hotel', 'waterfront_hotel', 'waterfrontHotel', [1, 1, 1, 1, 4]],
].map(([type, key, file, sizes]) => [type, Object.freeze(['a', 'b', 'c', 'd'].flatMap((view) => sizes.map((size, i) => Object.freeze({
  spriteKey: `${key}_${view}${i + 1}`,
  path: `Models/specialSites/lots/${file}-${view}${i + 1}.png`,
  footprintCols: size,
  footprintRows: size,
}))))])));
Object.entries(LANDMARK_LOT_MODELS).forEach(([type, models]) => {
  SPECIAL_BUILDING_MODELS[type] = models[models.length / 4 - 1];
});
// 模組化貨櫃碼頭 (port-estate.js, port-estate-city.js): each module's lot, 4 x 3 or less, in the map's four views and in two layers
// laid over each other - `g` the ground, under the lorries, and `u` what stands on it, over those behind it; and the quay
// cranes, red or navy, boom up or down - down in the two views from the sea in two, `b` the boom over the ship at the berth and
// `u` the frame behind her. One 3D model (building-models-draft/port). The gate is the port's own record, a container_port;
// the rest are container_port_module. `onDemand`: fetched when first shown.
const PORT_ESTATE_MODULE_ART = Object.freeze({
  quay: 'gu', yard: 'gu', yardb: 'gu', yardc: 'gu', empty: 'gu', gate: 'gu', office: 'gu', cfs: 'gu', park: 'gu', quayhalf: 'gu', yardhalf: 'gu', parkhalf: 'gu', lane: 'g',
});
const PORT_ESTATE_MODULE_TYPE = 'container_port_module';
const getPortEstateArtKey = (kind, layer, view) => `port_${kind}_${layer}_${view}`;
// (a module lies along the quay or, seen from the side, across it: its lot's columns and rows are the record's own)
const PORT_ESTATE_MODELS = Object.freeze([
  ...Object.entries(PORT_ESTATE_MODULE_ART).flatMap(([kind, layers]) => [...layers].flatMap((layer) => ['a', 'b', 'c', 'd'].map((view) => [
    kind, layer, view, kind === 'lane' ? 1 : kind.endsWith('half') ? 2 : 4, kind === 'lane' ? 1 : 3]))),
  // (a crane's picture is as wide as its boom reaches, more than its quay's lot: its size goes by this, asset-scale.js)
  ...['red', 'navy'].flatMap((colour) => [['down', 'u', 'a'], ['down', 'b', 'a'], ['down', 'u', 'b'], ['down', 'b', 'b'], ['down', 'u', 'c'], ['down', 'u', 'd'],
    ...['a', 'b', 'c', 'd'].map((view) => ['up', 'u', view])].map(([pose, layer, view]) => [`crane${colour}${pose}`, layer, view, pose === 'up' ? 3 : 4, pose === 'up' ? 2 : 4])),
].map(([kind, layer, view, footprintCols, footprintRows]) => Object.freeze({
  spriteKey: getPortEstateArtKey(kind, layer, view),
  path: `Models/containerPort/estate/portEstate-${kind}-${layer}-${view}.png`,
  footprintCols,
  footprintRows,
  onDemand: true,
})));
SPECIAL_BUILDING_MODELS[PORT_ESTATE_MODULE_TYPE] = PORT_ESTATE_MODELS.find((model) => model.spriteKey === 'port_yard_u_a');
// 港澳碼頭 (macau-terminal.js): six 4x4 pieces of a 12x8 lot of sea, the same way; the model is the piece with the helipad's sign.
const MACAU_TERMINAL_MODELS = Object.freeze(['a', 'b', 'c', 'd'].flatMap((view) => [1, 2, 3, 4, 5, 6].map((part) => Object.freeze({
  spriteKey: `macau_terminal_4x4_${view}${part}`,
  path: `Models/specialSites/4x4/macauTerminal4-${view}${part}.png`,
  cacheVersion: '20270102-wider',
  footprintCols: 4,
  footprintRows: 4,
}))));
SPECIAL_BUILDING_MODELS.macau_terminal = MACAU_TERMINAL_MODELS[4];
// 海港城 (harbour-city.js), the same way: 港威大廈 in three 4x4 pieces; 海洋中心 in one, 6x5; 海運大廈 in five 4x4 and its
// car ramp, 2x2. The models are the middle tower, the building, and the end with the front door.
const HARBOUR_CITY_MODELS = Object.freeze(Object.fromEntries([
  ['gateway_towers', 'gateway_4x4', '4x4/gateway4', [[4, 4], [4, 4], [4, 4]]],
  ['ocean_centre', 'ocean_centre_6x5', '6x5/oceanCentre6', [[6, 5]]],
  ['ocean_terminal', 'ocean_terminal_4x4', '4x4/oceanTerminal4', [[4, 4], [4, 4], [4, 4], [4, 4], [4, 4], [2, 2]]],
].map(([type, key, path, parts]) => [type, Object.freeze(['a', 'b', 'c', 'd'].flatMap((view) => parts.map(([footprintCols, footprintRows], i) => Object.freeze({
  spriteKey: `${key}_${view}${i + 1}`,
  path: `Models/specialSites/${path}-${view}${i + 1}.png`,
  footprintCols,
  footprintRows,
}))))])));
SPECIAL_BUILDING_MODELS.gateway_towers = HARBOUR_CITY_MODELS.gateway_towers[1];
SPECIAL_BUILDING_MODELS.ocean_centre = HARBOUR_CITY_MODELS.ocean_centre[0];
SPECIAL_BUILDING_MODELS.ocean_terminal = HARBOUR_CITY_MODELS.ocean_terminal[0];
// 香城大球場's pictures: two views of a 10x13 lot, empty and on a match day (football-stadium.js).
// `onDemand`: fetched when first shown, on the desktop too (main.js preload).
const FOOTBALL_STADIUM_MODELS = Object.freeze(['', '_match'].flatMap((day) => [['a', 10, 13], ['b', 13, 10], ['c', 10, 13], ['d', 13, 10]].map(([view, footprintCols, footprintRows]) => Object.freeze({
  spriteKey: `football_stadium_10x13_${view}${day}`,
  path: `Models/specialSites/10x13/footballStadium10-${view}${day.replace('_', '-')}.png`,
  footprintCols,
  footprintRows,
  onDemand: view !== 'a' || day !== '',
}))));
const RACECOURSE_HALF_MODELS = Object.freeze([
  ['racecourse_6x6b', 'Models/specialSites/6x6/racecourse6-01b.png'],
  ['racecourse_6x6a_m', 'Models/specialSites/6x6/racecourse6-01a_m.png'],
  ['racecourse_6x6b_m', 'Models/specialSites/6x6/racecourse6-01b_m.png'],
].map(([spriteKey, path]) => Object.freeze({ spriteKey, path, footprintCols: 6, footprintRows: 6 })));
// The terminal's other facings, by where the sea lies on screen (refreshCruiseTerminalSprites): the sea
// view's mirror, and the land view (the berth behind) with its mirror.
const CRUISE_TERMINAL_FACING_MODELS = Object.freeze([
  ['cruise_terminal_6x6_m', 'Models/specialSites/6x6/cruiseTerminal6-01_m.png'],
  ['cruise_terminal_6x6_back', 'Models/specialSites/6x6/cruiseTerminal6-01_back.png'],
  ['cruise_terminal_6x6_back_m', 'Models/specialSites/6x6/cruiseTerminal6-01_back_m.png'],
].map(([spriteKey, path]) => Object.freeze({ spriteKey, path, footprintCols: 6, footprintRows: 6 })));

const SPECIAL_BUILDING_MODEL_VARIANTS = {
  fish_market: [
    SPECIAL_BUILDING_MODELS.fish_market,
    { spriteKey: 'fish_market_1x1_alt', path: 'Models/specialSites/1x1/fishMarket1-02.png', footprintCols: 1, footprintRows: 1 },
  ],
  seafood_restaurant: [
    SPECIAL_BUILDING_MODELS.seafood_restaurant,
    { spriteKey: 'seafood_restaurant_1x1_alt', path: 'Models/specialSites/1x1/seafoodRestaurant1-02.png', footprintCols: 1, footprintRows: 1 },
  ],
  heritage_temple: [
    SPECIAL_BUILDING_MODELS.heritage_temple,
    {
      spriteKey: 'heritage_temple_2x2_alt',
      path: 'Models/specialSites/2x2/tample2-02.png',
      footprintCols: 2,
      footprintRows: 2,
    },
  ],
};

function getSpecialBuildingModels(buildingType) {
  return SPECIAL_BUILDING_MODEL_VARIANTS[buildingType]
    ?? (SPECIAL_BUILDING_MODELS[buildingType] ? [SPECIAL_BUILDING_MODELS[buildingType]] : []);
}

// The 海事處 markets and restaurants keep their front (or back) to the sea however the map turns,
// and the loading bay its driveway to the road: each model has its mirror image, chosen per
// rotation (refreshTyphoonShelterBuildingSprites, typhoon-shelter-market.js). Not a variant of its own.
const SPECIAL_BUILDING_MIRROR_MODELS = Object.freeze(Object.fromEntries([
  ['fish_market_1x1', 'Models/specialSites/1x1/fishMarket1-01_m.png', 1],
  ['fish_market_1x1_alt', 'Models/specialSites/1x1/fishMarket1-02_m.png', 1],
  ['seafood_restaurant_1x1', 'Models/specialSites/1x1/seafoodRestaurant1-01_m.png', 1],
  ['seafood_restaurant_1x1_alt', 'Models/specialSites/1x1/seafoodRestaurant1-02_m.png', 1],
  ['fish_loading_bay_2x2', 'Models/specialSites/2x2/fishLoadingBay2-01_m.png', 2],
  ['yacht_club_1x1', 'Models/specialSites/1x1/yachtClub1-01_m.png', 1],
].map(([key, path, size]) => [key, Object.freeze({ spriteKey: `${key}_m`, path, footprintCols: size, footprintRows: size })])));

// And each market and restaurant (and its mirror) by day with the lights off, drawn while it is shut
// in daylight - the plain art is lit, as it is when open and all night
// (refreshTyphoonShelterBuildingSprites). The loading bay is an open lot with no lights of its own.
const SPECIAL_BUILDING_DAY_MODELS = Object.freeze(Object.fromEntries(
  [
    ...Object.entries(SPECIAL_BUILDING_MIRROR_MODELS).filter(([key]) => key !== 'fish_loading_bay_2x2').flatMap(([key, mirror]) => [
      { ...mirror, spriteKey: key, path: mirror.path.replace(/_m\.png$/, '.png') }, mirror,
    ]),
    SPECIAL_BUILDING_MODELS.gold_coast_hotel,
  ].map((model) => [model.spriteKey, Object.freeze({
    spriteKey: `${model.spriteKey}_day`, path: model.path.replace(/(_m)?\.png$/, '_day$1.png'),
    footprintCols: model.footprintCols, footprintRows: model.footprintRows,
  })]),
));

// Landmarks at a lot size since replaced (一格 20m, 2026-10-17): only those already standing in saved
// cities use them. Same art, sharing the current model's texture; never offered for a new one.
const LEGACY_SPECIAL_BUILDING_MODELS = {
  space_museum: [{ spriteKey: 'space_museum_2x2', textureKey: 'space_museum_3x3', path: 'Models/specialSites/2x2/spaceMuseum2-01.png', footprintCols: 2, footprintRows: 2, legacy: true }],
  cultural_center: [{ spriteKey: 'cultural_center_4x4', textureKey: 'cultural_center_6x6', path: 'Models/specialSites/4x4/culturalCentre4-01.png', footprintCols: 4, footprintRows: 4, legacy: true }],
  indoor_coliseum: [{ spriteKey: 'indoor_coliseum_3x3', textureKey: 'indoor_coliseum_5x5', path: 'Models/specialSites/3x3/hungHomColiseum3-01_fixed.png', footprintCols: 3, footprintRows: 3, legacy: true }],
  // (the new centre's picture on the old lot: landmark-renewal.js gives a loaded one its true lot where there is room)
  exhibition_center: [{ spriteKey: 'exhibition_center_4x4', textureKey: 'exhibition_center_10x10', path: 'Models/specialSites/10x10/exhibitionCentre10-01.png', footprintCols: 4, footprintRows: 4, legacy: true }],
  // (the stadium's and the temple's with their own pictures)
  football_stadium: [{ spriteKey: 'football_stadium_4x4', path: 'Models/specialSites/4x4/footballStadium4-02.png', footprintCols: 4, footprintRows: 4, legacy: true }],
  grand_temple: [{ spriteKey: 'grand_temple_3x3', path: 'Models/specialSites/3x3/tample3-01.png', cacheVersion: '20260808-temple3-v1', footprintCols: 3, footprintRows: 3, legacy: true }],
  // churches and Murray Houses built before their true-size lots (2027-01-02, landmark-lots.js): the same models with a garden
  // down both sides, 80 m square (building-models-draft/landmarks, stjohn4 and murray4)
  heritage_church: [{ spriteKey: 'heritage_church_3x3', path: 'Models/specialSites/3x3/stJohnsCathedral3-01.png', footprintCols: 3, footprintRows: 3, legacy: true }],
  murray_house: [{ spriteKey: 'murray_house_2x2', path: 'Models/specialSites/2x2/murrayHouse2-02.png', footprintCols: 2, footprintRows: 2, legacy: true }],
  // 城寨 parks built 2026-11-20 on the stand-in's 6x6 lot: the same picture over their old ground
  walled_city_park: [{ spriteKey: 'walled_city_park_6x6', textureKey: 'walled_city_park_4x4', path: 'Models/specialSites/4x4/walledCityPark4-01.png', footprintCols: 6, footprintRows: 6, legacy: true }],
};

// Art drawn for one map rotation, for a building whose picture would otherwise stay the same however the
// map turns: SPECIAL_BUILDING_ROTATION_MODELS[type][rotation] = { spriteKey, path, footprintCols, footprintRows }.
// Empty until the art exists; building-rotation-art.js swaps a standing building to the model of the
// current view (and back to its plain art in a view with none).
// airport: the art was drawn for the view it is calibrated at (map rotation 3) and then turned a quarter at
// a time: map rotation r shows picture (r + 1) % 4. The terminal has the same four, turned the same way.
const SPECIAL_BUILDING_ROTATION_MODELS = {
  airport_runway: Object.fromEntries([0, 1, 2, 3].map((rotation) => [rotation, {
    spriteKey: `airport_runway_6x6_rot${rotation}`,
    path: `Models/airPort/runway/6x6/airportRunway6-rot${rotation}.png`,
    cacheVersion: '20261220-runway-6x6-v1',
    footprintCols: 6,
    footprintRows: 6,
    scaleYMultiplier: 0.964,
  }])),
  airport: Object.fromEntries([0, 1, 2, 3].map((rotation) => [rotation, {
    spriteKey: `airport_12x12_rot${(rotation + 1) % 4}`,
    path: `Models/airPort/12x12/airport12-rot${(rotation + 1) % 4}.png`,
    cacheVersion: '20261220-rotation-art-v1',
    footprintCols: 12,
    footprintRows: 12,
    scaleYMultiplier: 0.964,
  }])),
  airport_terminal: Object.fromEntries([[3, 0], [0, 1], [1, 2], [2, 3]].map(([rotation, picture]) => [rotation, {
    spriteKey: `airport_terminal_6x6_rot${picture}`,
    path: `Models/airPort/terminal/6x6/airportTerminal6-rot${picture}.png`,
    cacheVersion: '20261220-rotation-art-v1',
    footprintCols: 6,
    footprintRows: 6,
    scaleYMultiplier: 0.964,
  }])),
};
Object.keys(AIRPORT_PART_TYPES).forEach((type) => {
  SPECIAL_BUILDING_ROTATION_MODELS[type] = Object.fromEntries([0, 1, 2, 3].map((rotation) => [
    rotation, getAirportPartModel(type, getAirportPartPicture(rotation)),
  ]));
});

function getSpecialBuildingRotationModel(buildingType, rotation) {
  return SPECIAL_BUILDING_ROTATION_MODELS[buildingType]?.[((Number(rotation) || 0) % 4 + 4) % 4] ?? null;
}

function getAllSpecialBuildingModels(buildingType) {
  const plain = getSpecialBuildingModels(buildingType);
  const facing = [...plain, ...plain.map((model) => SPECIAL_BUILDING_MIRROR_MODELS[model.spriteKey]).filter(Boolean)];
  const models = [
    ...facing,
    ...Object.values(SPECIAL_BUILDING_ROTATION_MODELS[buildingType] ?? {}),
    ...facing.map((model) => SPECIAL_BUILDING_DAY_MODELS[model.spriteKey]).filter(Boolean),
    ...(LEGACY_SPECIAL_BUILDING_MODELS[buildingType] ?? []),
  ];
  if (buildingType === 'airport') return [...models, LEGACY_AIRPORT_MODEL, LEGACY_AIRPORT_8X8_MODEL];
  if (buildingType === 'ocean_park') return [...models, LEGACY_OCEAN_PARK_MODEL];
  if (buildingType === 'cruise_terminal') return [...models, ...CRUISE_TERMINAL_FACING_MODELS];
  if (buildingType === 'racecourse') return [...models, ...RACECOURSE_HALF_MODELS];
  if (buildingType === 'grand_temple' || buildingType === 'exhibition_center') return [...models, ...plain.flatMap(getLandmarkViewModels)];
  if (buildingType === 'football_stadium') return [...models, ...FOOTBALL_STADIUM_MODELS.slice(1)];
  if (buildingType === 'shun_tak_centre') return [...SHUN_TAK_MODELS];
  if (buildingType === 'macau_terminal') return [...MACAU_TERMINAL_MODELS];
  if (HARBOUR_CITY_MODELS[buildingType]) return [...HARBOUR_CITY_MODELS[buildingType]];
  if (buildingType === PORT_ESTATE_MODULE_TYPE) return [...PORT_ESTATE_MODELS];
  if (LANDMARK_LOT_MODELS[buildingType]) return [...LANDMARK_LOT_MODELS[buildingType], ...(LEGACY_SPECIAL_BUILDING_MODELS[buildingType] ?? [])];
  return models;
}

function getFixedBuildingTextureKey(model) {
  return model?.textureKey ?? model?.spriteKey ?? '';
}

// Container port: footprint is fixed but the sprite is chosen per-tile from the
// coastline shape (see getHarborVisualKey in main.js), so it isn't a simple
// type→spriteKey map like the other registries.
const HARBOR_BUILDING_TYPE = 'container_port';
// 6x6 since 2026-10-17 (一格 20m: its 40 ft containers measure about 32 m a tile at 4x4). Ports
// built at 4x4 keep that lot (LEGACY_HARBOR_FOOTPRINT).
const HARBOR_FOOTPRINT_COLS = 6;
const HARBOR_FOOTPRINT_ROWS = 6;
const LEGACY_HARBOR_FOOTPRINT = 4;
const HARBOR_MODELS = {
  harbor_ll: {
    spriteKey: 'harbor_ll',
    path: 'Models/containerPort/4x4/containerPort4-LL.png',
    footprintCols: HARBOR_FOOTPRINT_COLS,
    footprintRows: HARBOR_FOOTPRINT_ROWS,
  },
  harbor_lr: {
    spriteKey: 'harbor_lr',
    path: 'Models/containerPort/4x4/containerPort4-LR.png',
    footprintCols: HARBOR_FOOTPRINT_COLS,
    footprintRows: HARBOR_FOOTPRINT_ROWS,
  },
  harbor_ul: {
    spriteKey: 'harbor_ul',
    path: 'Models/containerPort/4x4/containerPort4-UL.png',
    footprintCols: HARBOR_FOOTPRINT_COLS,
    footprintRows: HARBOR_FOOTPRINT_ROWS,
  },
  harbor_ur: {
    spriteKey: 'harbor_ur',
    path: 'Models/containerPort/4x4/containerPort4-UR.png',
    footprintCols: HARBOR_FOOTPRINT_COLS,
    footprintRows: HARBOR_FOOTPRINT_ROWS,
  },
};

// Parks and the two sports grounds' art, keyed by sprite key. The picker
// tables in main.js (PARK_OPTIONS / SPORT_GROUND_OPTIONS) carry the gameplay
// side; this is the one place the art path lives, so preload, the night bake
// (which scans for spriteKey/path pairs) and the light calibrator all agree.
const PARK_MODELS = {
  ...Object.fromEntries(Array.from({ length: 15 }, (_, mask) => [
    `event_ground_edges${mask}`, {
      spriteKey: `event_ground_edges${mask}`,
      path: `Models/parks/park1x1/eventGround_edges${mask}.png`,
      footprintCols: 1,
      footprintRows: 1,
    },
  ])),
  event_ground: {
    spriteKey: 'event_ground',
    path: 'Models/parks/park1x1/eventGround.png',
    footprintCols: 1,
    footprintRows: 1,
  },
  park_small_open: {
    spriteKey: 'park_small_open',
    path: 'Models/parks/park1x1/park1-01.png',
    footprintCols: 1,
    footprintRows: 1,
  },
  park_small_playground: {
    spriteKey: 'park_small_playground',
    path: 'Models/parks/park1x1/park1-02.png',
    footprintCols: 1,
    footprintRows: 1,
  },
  park_small_garden: {
    spriteKey: 'park_small_garden',
    path: 'Models/parks/park1x1/park1-03.png',
    footprintCols: 1,
    footprintRows: 1,
  },
  park_small_plaza: {
    spriteKey: 'park_small_plaza',
    path: 'Models/parks/park1x1/park1-04.png',
    footprintCols: 1,
    footprintRows: 1,
  },
  // 冬菇亭: a 公屋邨's cooked food pavilion, planned by the estate (housing-estates.js) - not in the
  // park menu (scripts/bake-food-pavilion-texture.js)
  park_small_food_pavilion: {
    spriteKey: 'park_small_food_pavilion',
    path: 'Models/parks/park1x1/foodPavilion1-01.png',
    footprintCols: 1,
    footprintRows: 1,
  },
  park_small_palm: {
    spriteKey: 'park_small_palm',
    path: 'Models/parks/park2x2/park2-02.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  park_large_highscore: {
    spriteKey: 'park_large_highscore',
    path: 'Models/parks/park2x2/park2-03-highScore.png',
    footprintCols: 2,
    footprintRows: 2,
  },
  park_large: {
    spriteKey: 'park_large',
    path: 'Models/parks/park3x3/park3-01.png',
    footprintCols: 3,
    footprintRows: 3,
  },
  park_large_pool: {
    spriteKey: 'park_large_pool',
    path: 'Models/parks/park3x3/swimmingPool3-01.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 3,
    footprintRows: 3,
  },
  park_flagship_victoria: {
    // Keep the old key/path and 4x4 footprint for saves; its art is now module 01.
    spriteKey: 'park_flagship_victoria',
    titleKey: 'park.victoriaPark.module01',
    path: 'Models/parks/park4x4/victoriaPark4-01.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 4,
    footprintRows: 4,
  },
  park_flagship_victoria_module02: {
    spriteKey: 'park_flagship_victoria_module02',
    titleKey: 'park.victoriaPark.module02',
    path: 'Models/parks/park4x4/victoriaPark4-module02.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 4,
    footprintRows: 4,
  },
  park_flagship_victoria_module03: {
    spriteKey: 'park_flagship_victoria_module03',
    titleKey: 'park.victoriaPark.module03',
    path: 'Models/parks/park4x4/victoriaPark4-module03.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 4,
    footprintRows: 4,
  },
  park_flagship_victoria_module04: {
    spriteKey: 'park_flagship_victoria_module04',
    titleKey: 'park.victoriaPark.module04',
    path: 'Models/parks/park4x4/victoriaPark4-module04.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 4,
    footprintRows: 4,
  },
  park_flagship_victoria_module05: {
    spriteKey: 'park_flagship_victoria_module05',
    titleKey: 'park.victoriaPark.module05',
    path: 'Models/parks/park4x4/victoriaPark4-module05.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 4,
    footprintRows: 4,
  },
  park_flagship_victoria_module06: {
    spriteKey: 'park_flagship_victoria_module06',
    titleKey: 'park.victoriaPark.module06',
    path: 'Models/parks/park4x4/victoriaPark4-module06.png',
    cacheVersion: '20270102-true-scale',
    footprintCols: 4,
    footprintRows: 4,
  },
};

// One picker entry, like universities: count standing variants, choose the next,
// and save its actual sprite key so reloads never reroll already placed modules.
const PARK_MODEL_VARIANTS = {
  park_flagship_victoria: [
    PARK_MODELS.park_flagship_victoria,
    PARK_MODELS.park_flagship_victoria_module02,
    PARK_MODELS.park_flagship_victoria_module03,
    PARK_MODELS.park_flagship_victoria_module04,
    PARK_MODELS.park_flagship_victoria_module05,
    PARK_MODELS.park_flagship_victoria_module06,
  ],
};

function getParkModels(spriteKey) {
  return PARK_MODEL_VARIANTS[spriteKey] ?? (PARK_MODELS[spriteKey] ? [PARK_MODELS[spriteKey]] : []);
}

function selectParkModel(spriteKey, existingCount = 0) {
  const models = getParkModels(spriteKey);
  return models[Math.max(0, Math.floor(Number(existingCount) || 0)) % models.length] ?? null;
}

// Bus depot: 3x3 directional garage, placed under the roads/highways tool
// category. Unlike the harbor its orientation isn't derived from geography -
// the player picks it directly (see getBusDepotRawSideForCorner, main.js):
// placing on empty ground always starts at the LL corner, and clicking an
// already-placed depot cycles LL -> LR -> UR -> UL -> LL. The *raw*
// (rotation-invariant) side is what's persisted on the building record, same
// convention as the harbor/bus stop, so it re-resolves to the correct corner
// after the player rotates the map view (see getBusDepotVisualKey, main.js).
const BUS_DEPOT_FOOTPRINT_COLS = 3;
const BUS_DEPOT_FOOTPRINT_ROWS = 3;
const BUS_DEPOT_RAW_SIDE_TO_VISUAL_CORNER = { n: 'ur', e: 'lr', s: 'll', w: 'ul' };
const BUS_DEPOT_VISUAL_CORNER_TO_RAW_SIDE = { ur: 'n', lr: 'e', ll: 's', ul: 'w' };
const BUS_DEPOT_CORNER_CYCLE_ORDER = ['ll', 'lr', 'ur', 'ul'];
const BUS_DEPOT_MODELS = {
  bus_depot_ll: {
    spriteKey: 'bus_depot_ll',
    path: 'Models/busDepot/busDepot3_LL_fixed.png',
    footprintCols: BUS_DEPOT_FOOTPRINT_COLS,
    footprintRows: BUS_DEPOT_FOOTPRINT_ROWS,
  },
  bus_depot_lr: {
    spriteKey: 'bus_depot_lr',
    path: 'Models/busDepot/busDepot3_LR_fixed.png',
    footprintCols: BUS_DEPOT_FOOTPRINT_COLS,
    footprintRows: BUS_DEPOT_FOOTPRINT_ROWS,
  },
  bus_depot_ur: {
    spriteKey: 'bus_depot_ur',
    path: 'Models/busDepot/busDepot3_UR_fixed.png',
    footprintCols: BUS_DEPOT_FOOTPRINT_COLS,
    footprintRows: BUS_DEPOT_FOOTPRINT_ROWS,
  },
  bus_depot_ul: {
    spriteKey: 'bus_depot_ul',
    path: 'Models/busDepot/busDepot3_UL_fixed.png',
    footprintCols: BUS_DEPOT_FOOTPRINT_COLS,
    footprintRows: BUS_DEPOT_FOOTPRINT_ROWS,
  },
};

// Unlock gates for special buildings + the harbour. Checked generically by
// getSpecialBuildingUnlockState() in city-state.js.
// Most landmarks are one-off. Community religious buildings are deliberately
// repeatable up to a small city-wide cap so all same-footprint variants can be
// used without letting their city-wide social bonuses stack indefinitely.
const SPECIAL_BUILDING_UNLOCKS = {
  exhibition_center: { unlockPopulation: 30000, maxCount: 1 },
  cultural_center:    { unlockPopulation: 20000, maxCount: 1 },
  space_museum:       { unlockPopulation: 15000, requiresPolicy: 'scienceDevelopment', maxCount: 1 },
  buddha_statue:      { unlockPopulation: 12000, maxCount: 1 },
  heritage_temple:    { unlockPopulation: 3000, maxCount: 4 },
  grand_temple:       { unlockPopulation: 12000, unlockAttractiveness: 35, maxCount: 1 },
  heritage_church:    { unlockPopulation: 5000, maxCount: 2 },
  indoor_coliseum:    { unlockPopulation: 30000, maxCount: 1 },
  murray_house:       { unlockAttractiveness: 60, maxCount: 1 },
  ocean_park:         { requiresResolution: 'oceanParkDevelopmentProject', hideUntilApproved: true, maxCount: 1 },
  community_centre:   { unlockPopulation: 3000 },
  cruise_terminal:    { unlockPopulation: 40000, maxCount: 2 },
  walled_city_park:   { unlockPopulation: 60000, maxCount: 1 },
  wetland_park:       { unlockPopulation: 20000, maxCount: 1 },
  // (its two halves are two records: one racecourse reaches the limit)
  racecourse:         { unlockPopulation: 30000, maxCount: 1 },
  // (three pieces, three records: one centre reaches the limit)
  shun_tak_centre:    { unlockPopulation: 35000, maxCount: 1 },
  macau_terminal:     { unlockPopulation: 25000, maxCount: 1 },
  // 海港城's three (harbour-city.js)
  gateway_towers:     { unlockPopulation: 40000, maxCount: 1 },
  ocean_centre:       { unlockPopulation: 20000, maxCount: 1 },
  ocean_terminal:     { unlockPopulation: 15000, maxCount: 1 },
  waterfront_hotel:   { unlockPopulation: 25000, maxCount: 1 },
  football_stadium:   { unlockPopulation: 40000, maxCount: 1 },
  airport:            { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 1 },
  // 機場客運大樓: only beside a built airport (airport-routes.js: each lifts the routes' daily cap)
  airport_terminal:   { requiresBuildingType: 'airport', hideUntilApproved: true, maxCount: 2 },
  airport_runway:     { requiresBuildingType: 'airport', hideUntilApproved: true, maxCount: 2 },
  // 機場配套 (AIRPORT_PART_TYPES): with the airport project, like the airfield tiles (airfield.js)
  airport_tower_small:     { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 2 },
  airport_tower_large:     { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 1 },
  airport_radar:           { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 4 },
  airport_light_mast:      { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 40 },
  airport_fire_station:    { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 2 },
  airport_fuel_farm:       { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 2 },
  airport_car_park:        { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 6 },
  airport_terminal_small:  { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 3 },
  airport_terminal_medium: { requiresResolution: 'roseGardenAirportProject', hideUntilApproved: true, maxCount: 3 },
  container_port:     { unlockPopulation: 15000 },
  container_port_module: { unlockPopulation: 15000 },
};

// Gameplay effects for each special building / the harbour. attractivenessBonus
// happinessBonus and communitySupportBonus are flat city-wide contributions
// (summed in council-effects.js / simulation.js). Community support modestly
// reduces crime and improves public health, with caps applied in simulation.js;
// landValueBonus is radius-based like the
// tree/scenic bonuses in overlay-controls.js; nuisanceRadius/Strength dents
// nearby land value like POWER_PLANT_STATS; revenue/upkeep feed the monthly
// budget in city-state.js.
const SPECIAL_BUILDING_EFFECTS = {
  // reaches the people in need within WELFARE_TUNING.communityCentreRadius (welfare.js)
  community_centre:   { happinessBonus: 0.004, communitySupportBonus: 0.01, upkeep: 160 },
  // its takings are the passengers' (cruise-terminal.js: tourism and dues); this is the berth's lease
  cruise_terminal:    { attractivenessBonus: 4, landValueBonus: 0.04, landValueRadius: 8, revenue: 300, upkeep: 1500 },
  // its tickets are its visitors' (walled-city.js); the upkeep is an old city's to keep standing
  walled_city_park:   { attractivenessBonus: 6, landValueBonus: 0.06, landValueRadius: 8, happinessBonus: 0.01, upkeep: 900 },
  // the reed beds clean the air round them, as the stadium's green does
  wetland_park:       {
    attractivenessBonus: 4, landValueBonus: 0.06, landValueRadius: 8, happinessBonus: 0.012,
    pollutionReductionRadius: 8, pollutionReductionStrength: 0.12, upkeep: 300,
  },
  // each of its two halves (racecourse.js): the whole is twice this - race days' takings, a big draw
  racecourse:         { attractivenessBonus: 4, landValueBonus: 0.05, landValueRadius: 8, happinessBonus: 0.006, revenue: 450, upkeep: 400 },
  // each of its three pieces (shun-tak.js): offices, shops and a car park, the whole is three times this
  shun_tak_centre:    { attractivenessBonus: 2, landValueBonus: 0.05, landValueRadius: 8, revenue: 420, upkeep: 260 },
  // The Waterfront 海濱大酒店 (landmark-lots.js): the grand hotel on the harbour front; its rooms and shops pay well
  waterfront_hotel:   { attractivenessBonus: 4, landValueBonus: 0.07, landValueRadius: 9, revenue: 900, upkeep: 560 },
  // each of its six pieces (macau-terminal.js); what it earns is its jetfoils' fares
  macau_terminal:     { attractivenessBonus: 0.5, landValueBonus: 0.005, landValueRadius: 6, upkeep: 60 },
  // 海港城 (harbour-city.js): offices over shops, each of its three pieces; offices over a mall, one piece; and the mall on
  // the pier, each of its six
  gateway_towers:     { attractivenessBonus: 2, landValueBonus: 0.05, landValueRadius: 8, revenue: 460, upkeep: 290 },
  ocean_centre:       { attractivenessBonus: 4, landValueBonus: 0.06, landValueRadius: 8, revenue: 760, upkeep: 460 },
  ocean_terminal:     { attractivenessBonus: 1.2, landValueBonus: 0.01, landValueRadius: 6, happinessBonus: 0.001, revenue: 190, upkeep: 120 },
  public_market:      { landValueBonus: 0.02, landValueRadius: 6, upkeep: 80 },
  exhibition_center: { attractivenessBonus: 6,  landValueBonus: 0.10, landValueRadius: 10, revenue: 260, upkeep: 900 },
  cultural_center:    { attractivenessBonus: 5,  landValueBonus: 0.08, landValueRadius: 8,  happinessBonus: 0.015, upkeep: 520 },
  space_museum:       { attractivenessBonus: 4,  landValueBonus: 0.06, landValueRadius: 7,  happinessBonus: 0.010, upkeep: 380 },
  buddha_statue:      { attractivenessBonus: 5,  landValueBonus: 0.05, landValueRadius: 9,  happinessBonus: 0.015, upkeep: 150 },
  heritage_temple:    { attractivenessBonus: 2,  landValueBonus: 0.04, landValueRadius: 6,  happinessBonus: 0.006, communitySupportBonus: 0.008, upkeep: 120 },
  grand_temple:       { attractivenessBonus: 5,  landValueBonus: 0.07, landValueRadius: 9,  happinessBonus: 0.012, communitySupportBonus: 0.018, upkeep: 260 },
  heritage_church:    { attractivenessBonus: 3,  landValueBonus: 0.05, landValueRadius: 7,  happinessBonus: 0.008, communitySupportBonus: 0.012, upkeep: 150 },
  indoor_coliseum:    { attractivenessBonus: 6,  landValueBonus: 0.07, landValueRadius: 8,  happinessBonus: 0.010, revenue: 300, upkeep: 650 },
  murray_house:       { attractivenessBonus: 3,  landValueBonus: 0.06, landValueRadius: 6,  upkeep: 140 },
  ocean_park:         { attractivenessBonus: 10, landValueBonus: 0.06, landValueRadius: 10, revenue: 900, upkeep: 1400 },
  football_stadium:   {
    attractivenessBonus: 6, landValueBonus: 0.08, landValueRadius: 9, happinessBonus: 0.010,
    pollutionReductionRadius: 8, pollutionReductionStrength: 0.10,
    revenue: 400, upkeep: 900,
  },
  airport:            {
    attractivenessBonus: 14, landValueBonus: 0.05, landValueRadius: 8,
    nuisanceRadius: 20, nuisanceStrength: 0.30,
    revenue: 1400, upkeep: 2600,
  },
  airport_runway:     {
    landValueBonus: 0.01, landValueRadius: 4,
    nuisanceRadius: 14, nuisanceStrength: 0.14,
    revenue: 150, upkeep: 700,
  },
  // 機場配套: the control tower lifts the airfield's daily flights (airfield-traffic.js), the rest are upkeep
  airport_tower_small:     { upkeep: 120 },
  airport_tower_large:     { attractivenessBonus: 1, upkeep: 260 },
  airport_radar:           { upkeep: 80 },
  airport_light_mast:      { upkeep: 10 },
  airport_fire_station:    { upkeep: 220 },
  airport_fuel_farm:       { nuisanceRadius: 4, nuisanceStrength: 0.10, revenue: 120, upkeep: 150 },
  airport_car_park:        { revenue: 160, upkeep: 60 },
  airport_terminal_small:  { attractivenessBonus: 1, landValueBonus: 0.02, landValueRadius: 5, nuisanceRadius: 10, nuisanceStrength: 0.10, revenue: 160, upkeep: 450 },
  airport_terminal_medium: { attractivenessBonus: 2, landValueBonus: 0.03, landValueRadius: 6, nuisanceRadius: 12, nuisanceStrength: 0.12, revenue: 300, upkeep: 900 },
  airport_terminal:   {
    attractivenessBonus: 2, landValueBonus: 0.03, landValueRadius: 6,
    nuisanceRadius: 12, nuisanceStrength: 0.12,
    revenue: 300, upkeep: 900,
  },
  container_port:     {
    nuisanceRadius: 12, nuisanceStrength: 0.28,
    revenue: 500, upkeep: 700,
  },
  // 海事處: their upkeep is the typhoon shelters' (getTyphoonShelterMonthlyUpkeep), not a landmark's
  seafood_restaurant: { attractivenessBonus: 1, landValueBonus: 0.02, landValueRadius: 4 },
  // the strongest view in the game: the marina, the club, the money it draws
  yacht_club:         { attractivenessBonus: 6, landValueBonus: 0.15, landValueRadius: 14, revenue: 400, upkeep: 300 },
  // its guests are the tourism (TYPHOON_SHELTER_TOURISM.hotelVisitors); this is the view and the rooms' rent
  gold_coast_hotel:   { attractivenessBonus: 5, landValueBonus: 0.1, landValueRadius: 12, revenue: 900, upkeep: 450 },
};

const SPECIAL_BUILDING_COSTS = {
  community_centre:   1800,
  cruise_terminal:    40000,
  walled_city_park:   30000,
  wetland_park:       8000,
  racecourse:         24000,
  shun_tak_centre:    36000,
  waterfront_hotel:   20000,
  macau_terminal:     28000,
  gateway_towers:     40000,
  ocean_centre:       22000,
  ocean_terminal:     32000,
  public_market:      3200,
  exhibition_center: 15000,
  cultural_center:    9000,
  space_museum:       6500,
  buddha_statue:       4200,
  heritage_temple:     2600,
  fish_market:         3200,
  seafood_restaurant:  2400,
  fish_loading_bay:    1500,
  yacht_club:         16000,
  gold_coast_hotel:   45000,
  grand_temple:        6200,
  heritage_church:     3200,
  indoor_coliseum:    12000,
  murray_house:        1800,
  ocean_park:         22000,
  football_stadium:   18000,
  airport:           150000,
  airport_terminal:   60000,
  airport_runway:     45000,
  airport_tower_small:      6000,
  airport_tower_large:     14000,
  airport_radar:            3500,
  airport_light_mast:        400,
  airport_fire_station:     5000,
  airport_fuel_farm:        4500,
  airport_car_park:         2500,
  airport_terminal_small:  35000,
  airport_terminal_medium: 60000,
  container_port:     12000,
};

// Flagship park tier (e.g. Victoria Park) — mechanically a bigger, pricier,
// stronger-coverage sibling of park_large, repeatable like any other park.
const COST_PARK_FLAGSHIP   = 2200;
const UPKEEP_PARK_FLAGSHIP = 180;
const FLAGSHIP_PARK_RADIUS = 16;

const POWER_PLANT_STATS = {
  power_plant_coal: {
    generationMW: 600,
    baseUpkeep: 420,
    maxAgeMonths: 420,
    degradeStartMonths: 300,
    warningMonths: 60,
    minOutputRatio: 0.35,
    pollutionRadius: 24,
    pollutionStrength: 1.0,
    fireRadius: 16,
    fireStrength: 0.90,
    nuisanceRadius: 14,
    nuisanceStrength: 0.40,
  },
  power_plant_solar: {
    generationMW: 180,
    baseUpkeep: 140,
    maxAgeMonths: 300,
    degradeStartMonths: 240,
    warningMonths: 36,
    minOutputRatio: 0.45,
    pollutionRadius: 10,
    pollutionStrength: 0.18,
    fireRadius: 10,
    fireStrength: 0.12,
    nuisanceRadius: 10,
    nuisanceStrength: 0.18,
  },
  // 12x12 (2026-10-17): five times the 4x4 plant's output and upkeep, so a 400,000 city needs
  // three, not eleven. Plants built at 4x4 keep the old figures (LEGACY_POWER_PLANT_STATS).
  power_plant_nuclear: {
    generationMW: 12000,
    baseUpkeep: 4500,
    maxAgeMonths: 720,          // 60 years
    degradeStartMonths: 600,    // starts degrading at 50 years
    warningMonths: 60,          // 5-year decommission warning
    minOutputRatio: 0.65,       // stays efficient longer than coal
    pollutionRadius: 4,         // near-zero operational air emissions
    pollutionStrength: 0.015,   // lifecycle footprint is tiny beside coal
    fireRadius: 22,             // meltdown blast radius
    fireStrength: 0.98,         // catastrophic if ignited
    nuisanceRadius: 22,         // NIMBY radiation fear
    nuisanceStrength: 0.70,
  },
};

// Power plants standing in saved cities at a size since replaced, by sprite key: their old output
// and upkeep (the rest of the type's stats apply).
const LEGACY_POWER_PLANT_STATS = {
  power_plant_nuclear_4x4: { generationMW: 2400, baseUpkeep: 900 },
};

const BUILDING_POWER_DEMAND = {
  residential: [0, 3, 6, 10],
  commercial:  [0, 4, 8, 14],
  industrial:  [0, 8, 14, 22],
  fire_station: 10,
  police_station: 8,
  primary_school: 6,
  secondary_school: 8,
  library: 7,
  community_college: 12,
  university: 30,
  hospital: 22,
  park_small: 2,
  park_large: 4,
  park_flagship: 7,
  sports_ground_small: 4,
  sports_ground_large: 8,
  exhibition_center: 24,
  cultural_center: 14,
  space_museum: 10,
  buddha_statue: 4,
  heritage_temple: 3,
  fish_market: 6,
  public_market: 8,
  community_centre: 6,
  cruise_terminal: 24,
  walled_city_park: 10,
  wetland_park: 4,
  racecourse: 12,
  shun_tak_centre: 14,
  waterfront_hotel: 18,
  macau_terminal: 3,
  gateway_towers: 15,
  ocean_centre: 24,
  ocean_terminal: 7,
  seafood_restaurant: 4,
  fish_loading_bay: 1,
  yacht_club: 5,
  gold_coast_hotel: 16,
  grand_temple: 7,
  heritage_church: 4,
  indoor_coliseum: 18,
  murray_house: 3,
  ocean_park: 32,
  football_stadium: 26,
  airport: 60,
  airport_terminal: 18,
  airport_runway: 2,
  airport_tower_small: 3,
  airport_tower_large: 5,
  airport_radar: 3,
  airport_light_mast: 1,
  airport_fire_station: 3,
  airport_fuel_farm: 2,
  airport_car_park: 1,
  airport_terminal_small: 10,
  airport_terminal_medium: 18,
  container_port: 20,
};

// Monthly upkeep costs
const UPKEEP_ROAD_PER_TILE  = 0.10;
const UPKEEP_COAL_PLANT     = POWER_PLANT_STATS.power_plant_coal.baseUpkeep;
const UPKEEP_SOLAR_PLANT    = POWER_PLANT_STATS.power_plant_solar.baseUpkeep;
const UPKEEP_NUCLEAR_PLANT  = POWER_PLANT_STATS.power_plant_nuclear.baseUpkeep;
const UPKEEP_FIRE_STATION   = 500;
const UPKEEP_POLICE_STATION = 400;
const UPKEEP_PRIMARY_SCHOOL = 180;
const UPKEEP_SECONDARY_SCHOOL = 260;
const UPKEEP_LIBRARY = 220;
const UPKEEP_COMMUNITY_COLLEGE = 420;
const UPKEEP_UNIVERSITY = 900;
const UPKEEP_HOSPITAL = 700;

// Health system tuning
const HOSPITAL_CAPACITY_PER_BUILDING = 12000;
const HEALTH_SMOKING_BAN_BONUS = 0.04;
const HEALTH_SCHOOL_PROGRAM_BONUS = 0.035;
const EPIDEMIC_MONTHLY_TRIGGER_BASE = 0.018;
const EPIDEMIC_RECOVERY_RATE = 0.18;
const UPKEEP_EVENT_GROUND        = 5;
const UPKEEP_PARK_SMALL          = 25;
const UPKEEP_PARK_LARGE          = 80;
const UPKEEP_SPORTS_GROUND_SMALL = 60;
const UPKEEP_SPORTS_GROUND_LARGE = 160;

// Starting budget
const STARTING_BUDGET = 10000;

// Pollution per building type per month
const POLLUTION_COAL_PLANT    = 20;
// Nuclear lifecycle emissions are roughly 0.5% of coal per kWh. One nuclear
// plant produces 4x the electricity of coal here, so 0.4 is ~2% of a coal
// plant's total pollution contribution at four times the output. Accident risk
// and perceived nuisance remain separate in POWER_PLANT_STATS.
const POLLUTION_NUCLEAR_PLANT = 0.4;
const POLLUTION_IND_BUILDING  = 2;
const POLLUTION_SCIENCE_PARK_BUILDING = 0.2;

// Science-park progression tuning
const SCIENCE_PARK_UNLOCK_HIGHER_EDU = 0.8;
const SCIENCE_PARK_CONVERSION_CHANCE_BASE = 0.06;
const SCIENCE_PARK_CONVERSION_CHANCE_EDU_BONUS = 0.24;
const INDUSTRIAL_DEMAND_PENALTY_BASE = 3.0;
const INDUSTRIAL_DEMAND_PENALTY_MIN = 1.5;

// Labour market model
// Each job anchor (JOBS_PER_COM / JOBS_PER_IND) represents this many residents
// economically, so job capacity is anchor_count × ANCHOR_RATIO.
const ANCHOR_RATIO = 30;
// Fraction of population that is working-age labour force
const LABOUR_FORCE_RATIO = 0.60;
// Max happiness penalty when unemployment is 100%
const UNEMPLOYMENT_HAPPINESS_PENALTY = 0.25;
// A city-wide shortage acts through the R/C/I market instead of directly
// selecting buildings for decline. At 50% supply the demand penalty is 0.70;
// at 18% supply it reaches the capped 1.15-point penalty.
const POWER_SHORTAGE_DEMAND_PENALTY_SCALE = 1.40;
const POWER_SHORTAGE_DEMAND_PENALTY_MAX = 1.15;
// Fraction of higher-edu labour force preferring commercial / science-park jobs
const HIGH_EDU_COM_PREFERENCE = 0.70;
// Fraction of non-higher-edu labour force seeking industrial jobs
const LOW_EDU_IND_PREFERENCE = 0.55;
// Unemployment rate at which crime risk starts being amplified
const UNEMPLOYMENT_CRIME_AMPLIFY_MAX = 0.50;

// Month names for display
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Utility: create a 2D map array filled with a value
function createFilledMap(value) {
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) return createWorldGameGrid(value);
  return Array.from({ length: MAP_HEIGHT }, () => Array(MAP_WIDTH).fill(value));
}

// Same shape as createFilledMap (arr[row][col]), but each row is a typed array instead of a
// plain Array - ~8x less memory per cell, which matters once MAP_WIDTH/MAP_HEIGHT can be set to
// the full Hong Kong territory (setMapDimensions in main.js) rather than the fixed 256x256.
function createFilledTypedMap(ArrayCtor, value) {
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) return createWorldGameGrid(value);
  return Array.from({ length: MAP_HEIGHT }, () => {
    const row = new ArrayCtor(MAP_WIDTH);
    if (value) row.fill(value);
    return row;
  });
}

// City nameplate colour picker: UI/nameplateNew.webp is a single 5x2 grid of
// colour swatches: one sprite sheet, selected at runtime via CSS
// background-position instead of shipping 10 separate image files.
const CITY_PLATE_GRID_COLS = 5;
const CITY_PLATE_GRID_ROWS = 2;
const CITY_PLATE_COLOR_COUNT = CITY_PLATE_GRID_COLS * CITY_PLATE_GRID_ROWS;
const CITY_PLATE_SHEET_WIDTH  = 1448;
const CITY_PLATE_SHEET_HEIGHT = 1086;
const CITY_PLATE_CELL_WIDTH   = CITY_PLATE_SHEET_WIDTH  / CITY_PLATE_GRID_COLS;
const CITY_PLATE_CELL_HEIGHT  = CITY_PLATE_SHEET_HEIGHT / CITY_PLATE_GRID_ROWS;

// The 5x2 grid in nameplateNew.webp was hand-collaged, not machine-cut: the
// white gutters between cells sit a few px off from an exact width/5, height/2
// split (measured gutter columns at x=291-297/577-583/864-868/1151-1156, row
// gutter at y=532-539). Cropping at the naive uniform boundary clips a sliver
// of that white gutter into the edge of the visible tile. Pulling the crop
// window in by this inset on every edge keeps it safely inside real content.
const CITY_PLATE_CELL_INSET = 18;

// Each source cell is a tall photo (~1:1.9) of a *square* mosaic-tile texture,
// much taller than the wide nameplate box. Scaling both axes independently to
// fill the box (the old `background-size: 500% 200%` approach) squashes the
// square tiles into rectangles. Instead scale uniformly to the box width and
// let the box crop the excess height - this keeps every tile square and only
// ever shows the top slice of each cell (before the dark baseboard strip).
function getCityPlateCrop(colorIndex, boxWidth) {
  const total = CITY_PLATE_COLOR_COUNT;
  const idx = ((Number(colorIndex) || 0) % total + total) % total;
  const col = idx % CITY_PLATE_GRID_COLS;
  const row = Math.floor(idx / CITY_PLATE_GRID_COLS);
  const visibleCellWidth = CITY_PLATE_CELL_WIDTH - 2 * CITY_PLATE_CELL_INSET;
  const scale = (Number(boxWidth) || visibleCellWidth) / visibleCellWidth;
  const sheetWidth  = CITY_PLATE_SHEET_WIDTH  * scale;
  const sheetHeight = CITY_PLATE_SHEET_HEIGHT * scale;
  const originX = col * CITY_PLATE_CELL_WIDTH  + CITY_PLATE_CELL_INSET;
  const originY = row * CITY_PLATE_CELL_HEIGHT + CITY_PLATE_CELL_INSET;
  return {
    backgroundSize: `${sheetWidth}px ${sheetHeight}px`,
    backgroundPosition: `${-(originX * scale)}px ${-(originY * scale)}px`,
  };
}
