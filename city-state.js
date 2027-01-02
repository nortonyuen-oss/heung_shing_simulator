// Parallel map layers — initialized in resetGameState(), called from create()
let zoneMap         = [];   // ZONE_NONE | ZONE_RES | ZONE_COM | ZONE_IND per cell
let zoneDensityMap  = [];   // DENSITY_LOW | DENSITY_MED | DENSITY_HIGH per cell
let heightMap       = [];   // 0 = sea/flat, each +1 step is 100m altitude
let bridgeMap       = new Map(); // tileId -> 'deck:row' | 'deck:col' | 'ramp:n/e/s/w'; absent = none
let roadUnderlayMap = new Map(); // tileId -> original terrain below a bridge road tile
let powerMap        = [];   // 0 | 1 per cell (is this cell powered?) - Uint8Array rows
let serviceMap      = new Map(); // tileId -> { fire, police, park, health, eduBasic, eduHigher }; absent = none
let treeMap         = new Map(); // tileId -> { species, age, variant, count, planted? }; absent = none
let debrisMap       = new Map(); // tileId -> { kind, variant }; absent = none
let busStopMap      = new Map(); // tileId -> array of raw sides ('n'|'e'|'s'|'w'); absent = none
let trafficMap      = [];   // 0–1 traffic load per road tile (updated each sim tick)

// Simulation metadata for every placed building (player-placed or sim-spawned)
// Keyed by getTileId(anchorRow, anchorCol)
const buildingData = new Proxy({}, {
  set(target, key, value) { target[key] = value; globalThis.__worldGameHost?.buildingChanged(); return true; },
  deleteProperty(target, key) { delete target[key]; globalThis.__worldGameHost?.buildingChanged(); return true; },
});

// Infrastructure state
let powerSources  = new Set();  // tile IDs of power plant anchor tiles
let powerLineSet  = new Set();  // tile IDs of placed power line tiles
let roadTileCount = 0;          // maintained by setTileType()

// Permanent planning designation: once a tile is zoned low-density
// residential it's added here and can never be re-zoned medium/high density
// afterwards, even after dezoning/bulldozing (see placeZone in tools.js) -
// this keeps low-density districts low-rise for the rest of the game.
let lowDensityLockSet = new Set();  // tile IDs of permanently low-density-locked land

// 香港全境: which 256x256 terrain chunks (terrain-presets.js) have already been generated -
// ensureTerritoryChunkGenerated must never run finishHkTerrain twice on the same chunk, since
// it's a stabilizing pass that would reapply slope/topology constraints over a player's own
// terraforming. Empty/unused on every non-chunked map.
let territoryGeneratedChunkIds = new Set();  // "chunkRow:chunkCol"

// The smallest row/col rectangle covering every chunk generated so far - lets the road-
// decoration rebuilders (bridge parapets, traffic signals, street lamps, pedestrian railings,
// street furniture) sweep only the explored area instead of the full territory (getActiveSweepBounds
// in main.js). null until the first chunk is generated. Empty/unused on every non-chunked map.
let territoryGeneratedBounds = null;  // { rowStart, colStart, rowEnd, colEnd }

function createDefaultStockMarketState() {
  let listedNonHsi = 0;
  const stocks = STOCK_MARKET_CATALOG.map((entry, index) => {
    const basePrice = 42 + index * 6;
    const isHSI = HSI_COMPONENT_SYMBOLS.includes(entry.symbol);
    // Scaled so each stock's market cap (price * shares) lands in the tens to
    // low hundreds of millions - the same order of magnitude as a city
    // treasury - so the government ownership cap (STOCK_GOV_MAX_OWNERSHIP_
    // FRACTION of shares) is a meaningful trade size rather than a few
    // hundred dollars' worth of stock.
    const sharesOutstanding = Number.isFinite(entry.sharesOutstanding)
      ? Math.max(1, Number(entry.sharesOutstanding))
      : (200000 + index * 15000);
    let listed = isHSI;
    if (!listed && listedNonHsi < (STOCK_LISTING_COUNT - HSI_COMPONENT_SYMBOLS.length)) {
      listed = true;
      listedNonHsi++;
    }
    return {
      symbol: entry.symbol,
      name: entry.name,
      sector: entry.sector,
      basePrice,
      price: basePrice,
      prevPrice: basePrice,
      changePct: 0,
      sharesOutstanding,
      history: [basePrice],
      fairValue: basePrice,
      idioShock: 0,
      isHSI,
      listed,
    };
  });

  return {
    hsi: HSI_BASE_LEVEL,
    prevHsi: HSI_BASE_LEVEL,
    regime: 'range',
    regimeMonthsLeft: 0,
    lastRotationTick: 0,
    crash: {
      active: false,
      monthsLeft: 0,
      cooldownMonths: 0,
      severity: 0,
      openingHsi: HSI_BASE_LEVEL,
      closingHsi: HSI_BASE_LEVEL,
      startedYear: 0,
      startedMonth: 0,
      lastUpdateMonthIndex: -1,
      trigger: '',
      newsVariant: 0,
    },
    governmentPortfolio: {
      positions: {},
      realizedPnl: 0,
    },
    stocks,
  };
}

// City-wide simulation state
// 開局年份 (Norton 2026-10-11): the year a new city starts in, picked on the new-city form.
// 'now' is the current real year. 1900 stays the default, as every city before this option.
const CITY_START_YEAR_OPTIONS = Object.freeze([1850, 1900, 1950, 1980, 2000, 'now']);
const CITY_DEFAULT_START_YEAR = 1900;

/** The game year a start-year option means; anything unknown is the default. */
function resolveCityStartYear(option, now = new Date()) {
  if (option === 'now') return now.getFullYear();
  const year = Math.trunc(Number(option));
  return CITY_START_YEAR_OPTIONS.includes(year) ? year : CITY_DEFAULT_START_YEAR;
}

const city = {
  name: getDefaultCityName(),
  nameEn: '',
  plateColor: 0,
  // 地區特色: the Hong Kong district map the city was founded on ('' = none; district-profiles.js)
  districtProfileId: '',
  // 區外連線: each side's neighbouring district id (null = a neutral 鄰區) and last month's flows
  regionNeighbours: null,
  regionFlows: null,
  // 貨櫃貨運 (port-freight.js): this month's rates (derived) and the months' record (saved)
  portFreight: null,
  portFreightHistory: [],
  cruiseTerminal: null,
  cruiseHistory: [],
  airportRoutes: null,
  airportRoutesSeeded: false,
  // 機場區 (airport-estate.js): null, or { row, col, rows, cols, axis, level, built, lastBuildMonth, blocked }
  airportEstate: null,
  // 貨櫃碼頭 (port-estate-city.js): the stretches of coast dragged out for container ports
  portEstates: [],
  airportHistory: [],
  // 九龍城寨文化園區 (walled-city.js): the film shooting, the films made
  walledCity: null,
  // 公屋區／居屋區 (housing-types.js): { 'row:col': 1 公屋 | 2 居屋 }; private residential tiles are absent
  housingZones: {},
  industrialZones: {}, // { 'row:col': 1 } for dedicated science-park land
  // 公屋／居屋屋邨 (housing-estates.js): { id: estate }, and 空格綠化's months a stuck tile has stood empty
  housingEstates: {},
  housingGapMonths: {},
  // 商業區卡位小公園 (sim-growth.js): the months a stuck H/UH commercial tile has stood empty
  commercialGapMonths: {},
  // 舊樓 (welfare.js): homes repaired and blocks redeveloped, all time
  buildingRepairs: 0,
  buildingRebuilds: 0,
  // 區外交通: each side's districts a line can run off the map to, nearest first ({ id, km })
  regionDestinations: null,
  // 海底隧道 (undersea-tunnel.js): its two portals (tiles, direction, approach roads) and the sea tiles it runs under
  underseaTunnels: [],
  budget: STARTING_BUDGET,
  taxRate: 0.09,
  departmentBudgets: {
    roads: DEPARTMENT_BUDGET_DEFAULT,
    police: DEPARTMENT_BUDGET_DEFAULT,
    fire: DEPARTMENT_BUDGET_DEFAULT,
    parks: DEPARTMENT_BUDGET_DEFAULT,
  },
  activePolicies: {
    cleanAir: false,
    roadRepair: false,
    publicSafety: false,
    smallBusiness: false,
    greenParks: false,
    educationReform: false,
    scienceDevelopment: false,
    industrialBuildingRevitalization: false,
    strongCountryManufacturing: false,
    smokingBan: false,
    schoolHealthProgram: false,
    tourismPromotion: false,
    foreignInvestmentIncentive: false,
    districtCouncilElection: false,
    icac: false,
    legislativeCouncilElection: false,
    stockExchangeAct: false,
    elderlyTwoDollarFare: false,
    arcticPenguinReserve: false,
    busSeatbeltMandate: false,
    nightBazaarWeekend: false,
    footballLeagueSystem: false,
    transportOperatingSubsidy: false,
    elderlyLivingAllowance: false,
    lowIncomeFamilySubsidy: false,
    publicHousingRentSupport: false,
    communityHealthSubsidy: false,
    youthEmploymentScheme: false,
  },
  council: createDefaultCouncilState(),
  loans: [],
  nextLoanId: 1,
  creditRating: 'A',
  lastPolicyCost: 0,
  lastLoanPayment: 0,
  lastBudgetSnapshot: null,
  autoReplacePowerPlants: false,
  monthlyIncome: 0,
  monthlyExpenses: 0,
  totalPowerSupply: 0,
  totalPowerDemand: 0,
  powerRatio: 1,
  population: 0,
  residentialCount: 0,
  commercialCount: 0,
  industrialCount: 0,
  demandR: 0.3,
  demandC: 0.3,
  demandI: 0.5,
  demandRegularI: 0.5,
  demandScienceI: -0.2,
  educationBasicIndex: 0,
  educationHigherIndex: 0,
  educationAverageLevel: 0,
  healthIndex: 0.5,
  lifeExpectancy: 70,
  hospitalCoverageRate: 0,
  hospitalCapacity: 0,
  hospitalUtilization: 0,
  epidemicRisk: 0,
  epidemicSeverity: 0,
  epidemicMonthsLeft: 0,
  scienceParkUnlocked: false,
  ruleOfLawIndex: 0,
  crimeRateIndex: 0,
  scienceIndustryShare: 0,
  unemploymentRate: 0,
  highEduUnemploymentRate: 0,
  stockMarket: createDefaultStockMarketState(),
  educationHistory: [],
  crimeHistory: [],
  governmentIncomeHistory: [],
  happinessHistory: [],
  landValueHistory: [],
  pollutionHistory: [],
  hsiHistory: [],
  unemploymentHistory: [],
  healthHistory: [],
  lifeExpectancyHistory: [],
  epidemicHistory: [],
  hospitalUtilizationHistory: [],
  cityAttractivenessHistory: [],
  cityRidiculeHistory: [],
  tourismAppealHistory: [],
  happiness: 0.5,
  pollution: 0,
  cityAttractiveness: 50,
  cityRidicule: 0,
  tourismAppeal: 40,
  monthlyVisitors: 0,
  tourismRevenue: 0,
  temporaryEffects: [],
  trafficBaseIndex: 0,    // time-neutral road demand before the live 24-hour profile
  trafficTimeMultiplier: 1,
  trafficIndex: 0,        // 0–1 city-wide congestion pressure (0 = free-flow, 1 = gridlock)
  trafficCoverage: 0,     // fraction of zoned tiles within road reach
  weather: {
    condition: 'clear',
    temperatureC: 24,
    humidityPct: 60,
    rainfallMm: 0,
    rainWarning: 'none',
    windKph: 10,
    // environmental-clock timing (sim-weather.js): when the current condition
    // expires, how far the active storm has run, and the countdown to the next
    conditionUntilMinutes: 0,
    conditionIntensity: 0.5,
    typhoonStage: 'none',
    typhoonActive: false,
    typhoonName: '',
    typhoonPeakWindKph: 0,
    typhoonDurationHours: 0,
    typhoonHoursElapsed: 0,
    typhoonNextInDays: 0,
    typhoonWindKph: 0,
    typhoonNameIndex: 0,
    signal8ReachedThisStorm: false,
  },
  citizenActivityDigest: null,
  showDistrictSigns: true,
  showBusStopSigns: true,
  busStopSignStyle: 'kmb',
  districtSigns: [],
  aiNews: {
    headline: '',
    model: '',
    provider: '',
    language: '',
    generatedAtTick: -1,
    lastRequestKey: '',
    pendingDisplay: false,
    history: [],
  },
  forumPosts: [],
  lastForumMonthIndex: -1,
  lastCaacaantengAdMonthIndex: -1,
  loversStories: { seen: {} },
  // 洋紫荊勳章 (medals.js): this city's absurd events by game year, for 國際笑話中心
  medalLog: { absurd: [] },
  // 《玩轉18區》 (campaign.js): the chapter this city is a run of, or null
  campaign: null,
  // 造景模式 (landing-screen.js applySandboxMode): $10 億 for the city and the transport company,
  // everything unlocked, no medals
  sandbox: false,
  // 避風塘 plans (typhoon-shelter.js); only the basin and entrances are stored.
  typhoonShelters: { version: 1, nextId: 1, shelters: [] },
  // 海濱步道 built from the parks menu (promenade.js): its tiles and their public piers
  promenade: { version: 1, tiles: {} },
  // 模組機場 laid tile by tile (airfield.js): runway, taxiway and apron tiles
  airfield: { version: 1, tiles: {} },
  // 漁業 (typhoon-shelter-fishery.js): the last night settled and the months' catch and money
  fishery: { lastSettledDay: null, lastMonth: null, history: [] },
  // 香城節令 (festivals.js): switches, funding tiers, chosen venues, past years, the UFO
  festivals: null,
  acknowledgedLandmarkUnlocks: [],
  landmarkRevenue: 0,
  landmarkUpkeep: 0,
  tick: 0,
  // Environmental 24-hour clock; 06:00 gives a new city a readable sunrise.
  timeOfDayMinutes: 6 * 60,
  environmentMinutes: 0,
  day:   1,
  month: 1,
  year: CITY_DEFAULT_START_YEAR,
  isBankrupt: false,
};

function resetGameState() {
  if (typeof clearEstateLotHolds === 'function') clearEstateLotHolds();
  if (typeof stopCoastalWeatherSession === 'function') stopCoastalWeatherSession();
  city.coastalWeather = null;
  if (typeof resetExpansionState === 'function') resetExpansionState();
  zoneMap        = createFilledTypedMap(Uint8Array, ZONE_NONE);
  zoneDensityMap = createFilledTypedMap(Uint8Array, DENSITY_LOW);
  powerMap       = createFilledTypedMap(Uint8Array, 0);
  serviceMap     = new Map();
  treeMap        = new Map();
  debrisMap      = new Map();
  busStopMap     = new Map();
  if (typeof invalidateTreeSimulationTiles === 'function') invalidateTreeSimulationTiles();
  if (typeof invalidateDebrisSimulationTiles === 'function') invalidateDebrisSimulationTiles();
  if (typeof invalidateResidentialEnvironmentScoreCache === 'function') invalidateResidentialEnvironmentScoreCache();
  bridgeMap      = new Map();
  roadUnderlayMap = new Map();
  trafficMap     = createFilledTypedMap(Float32Array, 0);

  Object.keys(buildingData).forEach((k) => delete buildingData[k]);
  if (typeof clearHarborFrontageTileCache === 'function') clearHarborFrontageTileCache();
  powerSources.clear();
  powerLineSet.clear();
  lowDensityLockSet.clear();
  territoryGeneratedChunkIds.clear();
  territoryGeneratedBounds = null;
  roadTileCount = 0;
  // These maps have just been replaced with empty arrays.  A load immediately
  // repopulates the source sets/buildings and calls the cached infrastructure
  // passes, so their dirty flags must belong to the new city rather than retain
  // the previous city's "already computed" state.  Otherwise updatePowerGrid()
  // and updateServiceCoverage() return early and happiness is recomputed as if
  // every zone were unpowered and uncovered.
  invalidateBuildingCountCache();
  markPowerGridDirty();
  markServiceCoverageDirty();
  if (typeof markTrafficNetworkDirty === 'function') markTrafficNetworkDirty();

  city.budget          = STARTING_BUDGET;
  city.taxRate         = 0.09;
  city.departmentBudgets = {
    roads: DEPARTMENT_BUDGET_DEFAULT,
    police: DEPARTMENT_BUDGET_DEFAULT,
    fire: DEPARTMENT_BUDGET_DEFAULT,
    parks: DEPARTMENT_BUDGET_DEFAULT,
  };
  city.activePolicies = {
    cleanAir: false,
    roadRepair: false,
    publicSafety: false,
    smallBusiness: false,
    greenParks: false,
    educationReform: false,
    scienceDevelopment: false,
    industrialBuildingRevitalization: false,
    strongCountryManufacturing: false,
    smokingBan: false,
    schoolHealthProgram: false,
    tourismPromotion: false,
    foreignInvestmentIncentive: false,
    districtCouncilElection: false,
    icac: false,
    legislativeCouncilElection: false,
    stockExchangeAct: false,
    elderlyTwoDollarFare: false,
    arcticPenguinReserve: false,
    busSeatbeltMandate: false,
    nightBazaarWeekend: false,
    footballLeagueSystem: false,
    transportOperatingSubsidy: false,
    elderlyLivingAllowance: false,
    lowIncomeFamilySubsidy: false,
    publicHousingRentSupport: false,
    communityHealthSubsidy: false,
    youthEmploymentScheme: false,
  };
  city.council = createDefaultCouncilState(city.activePolicies);
  city.loans = [];
  city.nextLoanId = 1;
  city.creditRating = 'A';
  city.lastPolicyCost = 0;
  city.lastLoanPayment = 0;
  city.lastBudgetSnapshot = null;
  city.autoReplacePowerPlants = false;
  city.monthlyIncome   = 0;
  city.monthlyExpenses = 0;
  city.totalPowerSupply = 0;
  city.totalPowerDemand = 0;
  city.powerRatio      = 1;
  city.population      = 0;
  city.residentialCount = 0;
  city.commercialCount = 0;
  city.industrialCount = 0;
  city.demandR    = 0.3;
  city.demandC    = 0.3;
  city.demandI    = 0.5;
  city.demandRegularI = 0.5;
  city.demandScienceI = -0.2;
  city.educationBasicIndex = 0;
  city.educationHigherIndex = 0;
  city.educationAverageLevel = 0;
  delete city.educationTargetLevel; // (set by the first education update)
  city.healthIndex = 0.5;
  city.lifeExpectancy = 70;
  city.hospitalCoverageRate = 0;
  city.hospitalCapacity = 0;
  city.hospitalUtilization = 0;
  city.epidemicRisk = 0;
  city.epidemicSeverity = 0;
  city.epidemicMonthsLeft = 0;
  city.scienceParkUnlocked = false;
  city.ruleOfLawIndex = 0;
  city.crimeRateIndex = 0;
  city.scienceIndustryShare = 0;
  city.unemploymentRate = 0;
  city.highEduUnemploymentRate = 0;
  city.stockMarket = createDefaultStockMarketState();
  city.educationHistory = [];
  city.crimeHistory = [];
  city.governmentIncomeHistory = [];
  city.happinessHistory = [];
  city.landValueHistory = [];
  city.pollutionHistory = [];
  city.hsiHistory = [];
  city.unemploymentHistory = [];
  city.healthHistory = [];
  city.lifeExpectancyHistory = [];
  city.epidemicHistory = [];
  city.hospitalUtilizationHistory = [];
  city.cityAttractivenessHistory = [];
  city.cityRidiculeHistory = [];
  city.tourismAppealHistory = [];
  city.happiness  = 0.5;
  city.pollution  = 0;
  city.cityAttractiveness = 50;
  city.cityRidicule = 0;
  city.tourismAppeal = 40;
  city.monthlyVisitors = 0;
  city.tourismRevenue = 0;
  city.acknowledgedLandmarkUnlocks = [];
  city.landmarkRevenue = 0;
  city.landmarkUpkeep = 0;
  city.temporaryEffects = [];
  city.trafficBaseIndex = 0;
  city.trafficTimeMultiplier = 1;
  city.trafficIndex = 0;
  city.trafficCoverage = 0;
  city.weather = {
    condition: 'clear',
    temperatureC: 24,
    humidityPct: 60,
    rainfallMm: 0,
    rainWarning: 'none',
    windKph: 10,
    // environmental-clock timing (sim-weather.js): when the current condition
    // expires, how far the active storm has run, and the countdown to the next
    conditionUntilMinutes: 0,
    conditionIntensity: 0.5,
    typhoonStage: 'none',
    typhoonActive: false,
    typhoonName: '',
    typhoonPeakWindKph: 0,
    typhoonDurationHours: 0,
    typhoonHoursElapsed: 0,
    typhoonNextInDays: 0,
    typhoonWindKph: 0,
    typhoonNameIndex: 0,
    signal8ReachedThisStorm: false,
  };
  city.citizenActivityDigest = null;
  city.showDistrictSigns = true;
  city.showBusStopSigns = true;
  city.busStopSignStyle = 'kmb';
  city.districtSigns = [];
  city.aiNews = {
    headline: '',
    model: '',
    provider: '',
    language: '',
    generatedAtTick: -1,
    lastRequestKey: '',
    pendingDisplay: false,
    history: [],
  };
  city.forumPosts = [];
  city.lastForumMonthIndex = -1;
  city.lastCaacaantengAdMonthIndex = -1;
  city.loversStories = { seen: {} };
  city.medalLog = { absurd: [] };
  city.campaign = null;
  city.sandbox = false;
  city.districtProfileId = '';
  city.regionNeighbours = null;
  city.regionFlows = null;
  city.portFreight = null;
  city.portFreightHistory = [];
  city.cruiseTerminal = null;
  city.cruiseHistory = [];
  city.airportRoutes = null;
  city.airportRoutesSeeded = false;
  city.airportEstate = null;
  city.portEstates = [];
  city.airportHistory = [];
  city.walledCity = null;
  city.housingZones = {};
  city.industrialZones = {};
  city.housingEstates = {};
  city.housingGapMonths = {};
  city.commercialGapMonths = {};
  city.buildingRepairs = 0;
  city.buildingRebuilds = 0;
  city.regionDestinations = null;
  city.underseaTunnels = [];
  city.typhoonShelters = { version: 1, nextId: 1, shelters: [] };
  city.promenade = { version: 1, tiles: {} };
  city.airfield = { version: 1, tiles: {} };
  city.fishery = { lastSettledDay: null, lastMonth: null, history: [] };
  city.fisheryLabour = null;
  city.festivals = typeof createFestivalState === 'function' ? createFestivalState() : null;
  if (typeof resetTyphoonShelterPlanning === 'function') resetTyphoonShelterPlanning();
  if (typeof resetAiNewsRuntime === 'function') resetAiNewsRuntime();
  city.tick       = 0;
  city.timeOfDayMinutes = 6 * 60;
  city.environmentMinutes = 0;
  city.day        = 1;
  city.month      = 1;
  city.year       = CITY_DEFAULT_START_YEAR;
  city.isBankrupt = false;
  if (typeof clearZoneGrowthQualityContextCache === 'function') {
    clearZoneGrowthQualityContextCache();
  }
  invalidateBuildingCountCache();
}

// Deep save migration used to rebuild the council, stock market, weather and
// forum tree on every call.  This function is also called by several hot paths
// during each simulation tick, so those rebuilds generated a large amount of
// garbage and invalidated live references held by asynchronous UI work.  A
// parsed save introduces fresh object references; runtime updates mutate or
// replace them with already-valid data.  Remember which references have been
// migrated so each tree is sanitized at most once.
const _normalizedCityStateObjects = new WeakSet();
const CITY_STATE_POLICY_IDS = Object.freeze([
  'cleanAir', 'roadRepair', 'publicSafety', 'smallBusiness', 'greenParks',
  'educationReform', 'scienceDevelopment', 'smokingBan', 'schoolHealthProgram',
  'industrialBuildingRevitalization', 'strongCountryManufacturing',
  'tourismPromotion', 'foreignInvestmentIncentive', 'districtCouncilElection',
  'icac', 'legislativeCouncilElection', 'stockExchangeAct', 'elderlyTwoDollarFare',
  'arcticPenguinReserve', 'busSeatbeltMandate', 'nightBazaarWeekend', 'transportOperatingSubsidy',
  'footballLeagueSystem',
  'elderlyLivingAllowance', 'lowIncomeFamilySubsidy', 'publicHousingRentSupport', 'communityHealthSubsidy',
  'youthEmploymentScheme',
]);

function isNormalizedCityStateObject(value) {
  return !!value && typeof value === 'object' && _normalizedCityStateObjects.has(value);
}

function rememberNormalizedCityStateObject(value) {
  if (value && typeof value === 'object') _normalizedCityStateObjects.add(value);
  return value;
}

// Forum images migrated from UI/News/*.png to UI/news/*.webp; this also runs on
// values already in the new format, so it is safe to apply unconditionally to any
// image path a forum post is built with (migrating old saves, validating new ones).
// Also accepts a moderator-uploaded news photo proxied through the local server from
// Cloudflare R2 (see syncPlayerNewsComments()) — the filename is a server-validated
// UUID+extension, so it's as safe to use as an <img src> as a bundled build-time asset.
// newspaper.js uses this too; it loads after this file.
function normalizeForumImagePath(value) {
  const raw = String(value || '');
  if (/^\/api\/forum\/images\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|jpeg|png|webp)$/.test(raw)) return raw;
  const migrated = raw
    .replace(/^UI\/News\//, 'UI/news/')
    .replace(/\.png$/i, '.webp');
  return /^UI\/news\/[a-zA-Z0-9_.-]+\.webp$/.test(migrated) ? migrated : '';
}

// What an <img> should actually request for a stored forum image path. Saves
// keep the logical path (so a city moves freely between desktop and browser);
// the browser build serves bundled art under content-hashed names and has no
// local /api proxy, so both kinds are resolved here at display time.
const FORUM_PUBLIC_IMAGE_BASE = 'https://heung-shing-forum.nortonyuen.workers.dev/images/';
function resolveForumImageSrc(value) {
  const path = normalizeForumImagePath(value);
  if (!path || globalThis.HEUNG_SHING_CONFIG?.platform !== 'web') return path;
  const proxied = '/api/forum/images/';
  if (path.startsWith(proxied)) return FORUM_PUBLIC_IMAGE_BASE + path.slice(proxied.length);
  return typeof resolveBundledAssetPath === 'function' ? resolveBundledAssetPath(path) : path;
}

function resolveForumImageThumbnailSrc(value) {
  const path = normalizeForumImagePath(value);
  if (!path.startsWith('UI/news/')) return resolveForumImageSrc(value);
  const thumbnail = path.replace(/^UI\/news\//, 'UI/news/thumbs/');
  return globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && typeof resolveBundledAssetPath === 'function'
    ? resolveBundledAssetPath(thumbnail) : thumbnail;
}

// Typhoon lifecycle used to be counted in calendar-day ticks (4-9 per storm);
// it is now counted in displayed hours (18-36). A storm in a legacy save keeps
// its fractional progress so the signal it was flying carries on from there.
function migrateTyphoonLifecycle(savedWeather) {
  const toFiniteOr = (value, fallback) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  };
  const hours = toFiniteOr(savedWeather?.typhoonDurationHours, NaN);
  if (Number.isFinite(hours)) {
    const duration = Math.max(0, Math.floor(hours));
    return {
      typhoonDurationHours: duration,
      typhoonHoursElapsed: Math.max(0, Math.min(duration, Math.floor(toFiniteOr(savedWeather.typhoonHoursElapsed, 0)))),
    };
  }
  const ticks = Math.max(0, Math.floor(toFiniteOr(savedWeather?.typhoonDurationTicks, 0)));
  if (ticks <= 0 || !savedWeather?.typhoonActive) return { typhoonDurationHours: 0, typhoonHoursElapsed: 0 };
  const elapsed = Math.max(0, Math.min(ticks, Math.floor(toFiniteOr(savedWeather.typhoonTicksElapsed, 0))));
  // legacy 4..9 ticks -> 18..36 hours, same proportion of the arc elapsed
  const duration = Math.round(18 + ((Math.min(9, Math.max(4, ticks)) - 4) / 5) * 18);
  return {
    typhoonDurationHours: duration,
    typhoonHoursElapsed: Math.round((elapsed / ticks) * duration),
  };
}

function normalizeCityFinanceState() {
  const toFiniteOr = (value, fallback) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  };

  const departmentBudgets = city.departmentBudgets && typeof city.departmentBudgets === 'object'
    ? city.departmentBudgets
    : {};
  departmentBudgets.roads = clampDepartmentBudget(departmentBudgets.roads);
  departmentBudgets.police = clampDepartmentBudget(departmentBudgets.police);
  departmentBudgets.fire = clampDepartmentBudget(departmentBudgets.fire);
  departmentBudgets.parks = clampDepartmentBudget(departmentBudgets.parks);
  city.departmentBudgets = departmentBudgets;

  const activePolicies = city.activePolicies && typeof city.activePolicies === 'object'
    ? city.activePolicies
    : {};
  CITY_STATE_POLICY_IDS.forEach((policyId) => { activePolicies[policyId] = !!activePolicies[policyId]; });
  city.activePolicies = activePolicies;

  if (!isNormalizedCityStateObject(city.council)) {
    city.council = rememberNormalizedCityStateObject(normalizeCouncilState(city.council, city.activePolicies));
  }
  if (!isNormalizedCityStateObject(city.loans)) {
    city.loans = rememberNormalizedCityStateObject(
      (Array.isArray(city.loans) ? city.loans : []).filter((loan) => loan && loan.balance > 0),
    );
    city.nextLoanId = Math.max(city.nextLoanId ?? 1, ...city.loans.map((loan) => Number(loan.id ?? 0) + 1), 1);
  }
  city.lastPolicyCost = city.lastPolicyCost ?? 0;
  city.lastLoanPayment = city.lastLoanPayment ?? 0;
  city.lastBudgetSnapshot = city.lastBudgetSnapshot ?? null;
  city.autoReplacePowerPlants = !!city.autoReplacePowerPlants;
  city.totalPowerSupply = toFiniteOr(city.totalPowerSupply, 0);
  city.totalPowerDemand = toFiniteOr(city.totalPowerDemand, 0);
  city.powerRatio = toFiniteOr(city.powerRatio, 1);
  city.educationBasicIndex = toFiniteOr(city.educationBasicIndex, 0);
  city.educationHigherIndex = toFiniteOr(city.educationHigherIndex, 0);
  city.educationAverageLevel = toFiniteOr(city.educationAverageLevel, 0);
  city.healthIndex = toFiniteOr(city.healthIndex, 0.5);
  city.lifeExpectancy = toFiniteOr(city.lifeExpectancy, 70);
  city.hospitalCoverageRate = toFiniteOr(city.hospitalCoverageRate, 0);
  city.hospitalCapacity = toFiniteOr(city.hospitalCapacity, 0);
  city.hospitalUtilization = toFiniteOr(city.hospitalUtilization, 0);
  city.epidemicRisk = toFiniteOr(city.epidemicRisk, 0);
  city.epidemicSeverity = toFiniteOr(city.epidemicSeverity, 0);
  city.epidemicMonthsLeft = Math.max(0, Math.floor(toFiniteOr(city.epidemicMonthsLeft, 0)));
  city.scienceParkUnlocked = !!city.scienceParkUnlocked;
  city.demandRegularI = toFiniteOr(city.demandRegularI, city.demandI ?? 0.5);
  city.demandScienceI = toFiniteOr(city.demandScienceI, -0.2);
  city.ruleOfLawIndex = toFiniteOr(city.ruleOfLawIndex, 0);
  city.crimeRateIndex = toFiniteOr(city.crimeRateIndex, 0);
  city.scienceIndustryShare = toFiniteOr(city.scienceIndustryShare, 0);
  if (!isNormalizedCityStateObject(city.stockMarket)) {
    if (!city.stockMarket || !Array.isArray(city.stockMarket.stocks)) {
      city.stockMarket = createDefaultStockMarketState();
    }

    const defaultStockMarket = createDefaultStockMarketState();
    const market = city.stockMarket;
    market.hsi = toFiniteOr(market.hsi, defaultStockMarket.hsi);
    market.prevHsi = toFiniteOr(market.prevHsi, defaultStockMarket.prevHsi);
    market.regime = ['bull', 'range', 'bear'].includes(market.regime) ? market.regime : defaultStockMarket.regime;
    market.regimeMonthsLeft = Math.max(0, Math.floor(toFiniteOr(market.regimeMonthsLeft, defaultStockMarket.regimeMonthsLeft)));
    market.lastRotationTick = toFiniteOr(market.lastRotationTick, 0);
    const defaultCrash = defaultStockMarket.crash ?? { startedYear: 0, startedMonth: 0 };
    const sourceCrash = market.crash && typeof market.crash === 'object' ? market.crash : {};
    market.crash = {
      active: !!sourceCrash.active,
      monthsLeft: Math.max(0, Math.floor(toFiniteOr(sourceCrash.monthsLeft, 0))),
      cooldownMonths: Math.max(0, Math.floor(toFiniteOr(sourceCrash.cooldownMonths, 0))),
      severity: Math.max(0, Math.min(0.50, toFiniteOr(sourceCrash.severity, 0))),
      openingHsi: Math.max(1, Math.round(toFiniteOr(sourceCrash.openingHsi, market.hsi))),
      closingHsi: Math.max(1, Math.round(toFiniteOr(sourceCrash.closingHsi, market.hsi))),
      startedYear: Math.max(0, Math.floor(toFiniteOr(sourceCrash.startedYear, defaultCrash.startedYear))),
      startedMonth: Math.max(0, Math.floor(toFiniteOr(sourceCrash.startedMonth, defaultCrash.startedMonth))),
      lastUpdateMonthIndex: Math.floor(toFiniteOr(sourceCrash.lastUpdateMonthIndex, -1)),
      trigger: ['epidemic', 'pollution', 'unemployment', 'fiscal', 'bear', 'market'].includes(sourceCrash.trigger)
        ? sourceCrash.trigger
        : '',
      newsVariant: Math.max(0, Math.floor(toFiniteOr(sourceCrash.newsVariant, 0))) % 5,
    };
    if (market.crash.monthsLeft <= 0) market.crash.active = false;

    const existingMap = new Map((Array.isArray(market.stocks) ? market.stocks : [])
      .filter((stock) => stock && stock.symbol)
      .map((stock) => [stock.symbol, stock]));

    let listedNonHsi = 0;
    const normalizedStocks = defaultStockMarket.stocks.map((stock) => {
      const existing = existingMap.get(stock.symbol);
      const source = existing ?? stock;
      const price = Math.max(1, toFiniteOr(source.price, stock.price));
      const prevPrice = Math.max(1, toFiniteOr(source.prevPrice, price));
      const history = Array.isArray(source.history)
        ? source.history.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0).slice(-32)
        : [];
      let listed = !!source.listed;
      if (stock.isHSI) listed = true;
      if (!stock.isHSI && listed) listedNonHsi++;
      return {
        ...stock,
        price,
        prevPrice,
        changePct: toFiniteOr(source.changePct, 0),
        // sharesOutstanding intentionally always adopts the current catalog
        // default (via the `...stock` spread above) rather than preserving
        // whatever a legacy save recorded: every symbol's default share
        // count scales by the same constant factor, so HSI - which depends
        // only on the ratio between stocks' market caps - is unaffected,
        // and old saves get the government trading ownership caps sized
        // correctly instead of being stuck at a stale, much smaller scale.
        history: history.length > 0 ? history : [price],
        fairValue: Math.max(1, toFiniteOr(source.fairValue, price)),
        idioShock: toFiniteOr(source.idioShock, 0),
        listed,
      };
    });

    market.stocks = normalizedStocks;
    const maxNonHsiListed = Math.max(0, STOCK_LISTING_COUNT - HSI_COMPONENT_SYMBOLS.length);
    if (listedNonHsi > maxNonHsiListed) {
      const overflow = listedNonHsi - maxNonHsiListed;
      let removed = 0;
      market.stocks.forEach((stock) => {
        if (removed >= overflow) return;
        if (stock.isHSI || !stock.listed) return;
        stock.listed = false;
        removed++;
      });
    } else if (listedNonHsi < maxNonHsiListed) {
      let needed = maxNonHsiListed - listedNonHsi;
      market.stocks.forEach((stock) => {
        if (needed <= 0) return;
        if (stock.isHSI || stock.listed) return;
        stock.listed = true;
        needed--;
      });
    }

    const validSymbols = new Set(market.stocks.map((stock) => stock.symbol));
    const sourcePortfolio = market.governmentPortfolio && typeof market.governmentPortfolio === 'object'
      ? market.governmentPortfolio
      : {};
    const sourcePositions = sourcePortfolio.positions && typeof sourcePortfolio.positions === 'object'
      ? sourcePortfolio.positions
      : {};
    const normalizedPositions = {};
    Object.entries(sourcePositions).forEach(([symbol, position]) => {
      if (!validSymbols.has(symbol) || !position) return;
      const shares = Math.max(0, Math.floor(toFiniteOr(position.shares, 0)));
      if (shares <= 0) return;
      normalizedPositions[symbol] = {
        shares,
        avgCost: Math.max(0, toFiniteOr(position.avgCost, 0)),
      };
    });
    market.governmentPortfolio = {
      positions: normalizedPositions,
      realizedPnl: toFiniteOr(sourcePortfolio.realizedPnl, 0),
    };

    rememberNormalizedCityStateObject(market);
  }
  city.educationHistory = Array.isArray(city.educationHistory) ? city.educationHistory : [];
  city.crimeHistory = Array.isArray(city.crimeHistory) ? city.crimeHistory : [];
  city.governmentIncomeHistory = Array.isArray(city.governmentIncomeHistory) ? city.governmentIncomeHistory : [];
  city.happinessHistory = Array.isArray(city.happinessHistory) ? city.happinessHistory : [];
  city.landValueHistory = Array.isArray(city.landValueHistory) ? city.landValueHistory : [];
  city.pollutionHistory = Array.isArray(city.pollutionHistory) ? city.pollutionHistory : [];
  city.hsiHistory = Array.isArray(city.hsiHistory) ? city.hsiHistory : [];
  city.unemploymentHistory = Array.isArray(city.unemploymentHistory) ? city.unemploymentHistory : [];
  city.healthHistory = Array.isArray(city.healthHistory) ? city.healthHistory : [];
  city.lifeExpectancyHistory = Array.isArray(city.lifeExpectancyHistory) ? city.lifeExpectancyHistory : [];
  city.epidemicHistory = Array.isArray(city.epidemicHistory) ? city.epidemicHistory : [];
  city.hospitalUtilizationHistory = Array.isArray(city.hospitalUtilizationHistory) ? city.hospitalUtilizationHistory : [];
  city.cityAttractivenessHistory = Array.isArray(city.cityAttractivenessHistory) ? city.cityAttractivenessHistory : [];
  city.cityRidiculeHistory = Array.isArray(city.cityRidiculeHistory) ? city.cityRidiculeHistory : [];
  city.tourismAppealHistory = Array.isArray(city.tourismAppealHistory) ? city.tourismAppealHistory : [];
  city.cityAttractiveness = Math.max(0, Math.min(100, toFiniteOr(city.cityAttractiveness, 50)));
  city.cityRidicule = Math.max(0, Math.min(100, toFiniteOr(city.cityRidicule, 0)));
  city.tourismAppeal = Math.max(0, Math.min(100, toFiniteOr(city.tourismAppeal, 40)));
  city.timeOfDayMinutes = ((toFiniteOr(city.timeOfDayMinutes, 6 * 60) % (24 * 60)) + (24 * 60)) % (24 * 60);
  city.environmentMinutes = Math.max(0, toFiniteOr(city.environmentMinutes, 0));
  city.monthlyVisitors = Math.max(0, Math.round(toFiniteOr(city.monthlyVisitors, 0)));
  city.tourismRevenue = Math.max(0, Math.round(toFiniteOr(city.tourismRevenue, 0)));
  city.acknowledgedLandmarkUnlocks = Array.isArray(city.acknowledgedLandmarkUnlocks) ? city.acknowledgedLandmarkUnlocks : [];
  city.landmarkRevenue = Math.max(0, Math.round(toFiniteOr(city.landmarkRevenue, 0)));
  city.landmarkUpkeep = Math.max(0, Math.round(toFiniteOr(city.landmarkUpkeep, 0)));
  if (!isNormalizedCityStateObject(city.temporaryEffects)) {
    city.temporaryEffects = rememberNormalizedCityStateObject(
      (Array.isArray(city.temporaryEffects) ? city.temporaryEffects : [])
        .filter((effect) => effect && typeof effect === 'object' && typeof effect.id === 'string')
        .slice(-40)
        .map((effect) => ({
          id: String(effect.id).slice(0, 100),
          sourceId: String(effect.sourceId ?? '').slice(0, 80),
          startMonthIndex: Math.max(0, Math.floor(toFiniteOr(effect.startMonthIndex, 0))),
          endMonthIndex: Math.max(0, Math.floor(toFiniteOr(effect.endMonthIndex, 0))),
          modifiers: effect.modifiers && typeof effect.modifiers === 'object' ? { ...effect.modifiers } : {},
          outcome: String(effect.outcome ?? 'success').slice(0, 40),
        })),
    );
  }
  city.unemploymentRate = toFiniteOr(city.unemploymentRate, 0);
  city.highEduUnemploymentRate = toFiniteOr(city.highEduUnemploymentRate, 0);
  city.trafficBaseIndex = Math.max(0, Math.min(1, toFiniteOr(city.trafficBaseIndex, city.trafficIndex)));
  city.trafficTimeMultiplier = Math.max(0, toFiniteOr(city.trafficTimeMultiplier, 1));
  city.trafficIndex    = Math.max(0, Math.min(1, toFiniteOr(city.trafficIndex, 0)));
  city.trafficCoverage = toFiniteOr(city.trafficCoverage, 0);
  if (!isNormalizedCityStateObject(city.weather)) {
    const savedWeather = city.weather && typeof city.weather === 'object' ? city.weather : {};
    const validConditions = ['clear', 'cloudy', 'showers', 'heavyRain', 'hot', 'cool', 'windy'];
    const validTyphoonStages = ['none', 'signal1', 'signal3', 'signal8', 'signal9', 'signal10'];
    const validRainWarnings = ['none', 'amber', 'red', 'black'];
    const migratedTyphoonActive = validTyphoonStages.includes(savedWeather.typhoonStage)
      ? savedWeather.typhoonStage !== 'none'
      : false;
    city.weather = rememberNormalizedCityStateObject({
      condition: validConditions.includes(savedWeather.condition) ? savedWeather.condition : 'clear',
      temperatureC: toFiniteOr(savedWeather.temperatureC, 24),
      humidityPct: Math.max(0, Math.min(100, toFiniteOr(savedWeather.humidityPct, 60))),
      rainfallMm: Math.max(0, toFiniteOr(savedWeather.rainfallMm, 0)),
      rainWarning: validRainWarnings.includes(savedWeather.rainWarning) ? savedWeather.rainWarning : 'none',
      windKph: Math.max(0, toFiniteOr(savedWeather.windKph, 10)),
      // Saves from before weather moved onto the environmental clock timed
      // the condition in calendar days (conditionTicksLeft): let it expire and
      // re-roll on the first tick. A storm in progress keeps its place in the
      // arc - its tick-based progress is mapped onto the hour-based lifespan.
      conditionUntilMinutes: Math.max(0, toFiniteOr(savedWeather.conditionUntilMinutes, 0)),
      conditionIntensity: Math.max(0, Math.min(1, toFiniteOr(savedWeather.conditionIntensity, 0.5))),
      typhoonStage: validTyphoonStages.includes(savedWeather.typhoonStage) ? savedWeather.typhoonStage : 'none',
      typhoonActive: !!savedWeather.typhoonActive || migratedTyphoonActive,
      typhoonName: typeof savedWeather.typhoonName === 'string' ? savedWeather.typhoonName.slice(0, 40) : '',
      typhoonPeakWindKph: Math.max(0, toFiniteOr(savedWeather.typhoonPeakWindKph, 0)),
      ...migrateTyphoonLifecycle(savedWeather),
      typhoonNextInDays: Math.max(0, toFiniteOr(savedWeather.typhoonNextInDays, 0)),
      typhoonWindKph: Math.max(0, toFiniteOr(savedWeather.typhoonWindKph, 0)),
      typhoonNameIndex: Math.max(0, Math.floor(toFiniteOr(savedWeather.typhoonNameIndex, 0))) % TYPHOON_NAMES.length,
      signal8ReachedThisStorm: !!savedWeather.signal8ReachedThisStorm,
    });
  }
  city.citizenActivityDigest = city.citizenActivityDigest
    && typeof city.citizenActivityDigest.key === 'string'
    ? city.citizenActivityDigest
    : null;
  city.showDistrictSigns = city.showDistrictSigns !== false;
  city.showBusStopSigns = city.showBusStopSigns !== false;
  city.busStopSignStyle = city.busStopSignStyle === 'citybus' ? 'citybus' : 'kmb';
  if (!isNormalizedCityStateObject(city.districtSigns)) {
    const seenDistrictSignIds = new Set();
    city.districtSigns = rememberNormalizedCityStateObject((Array.isArray(city.districtSigns) ? city.districtSigns : [])
      .slice(0, 16)
      .map((sign, index) => {
      const row = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(toFiniteOr(sign?.row, -1))));
      const col = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(toFiniteOr(sign?.col, -1))));
      const name = Array.from(String(sign?.name || '').trim()).slice(0, 30).join('');
      let id = String(sign?.id || `district-loaded-${index}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
      if (!id || seenDistrictSignIds.has(id)) id = `district-loaded-${index}`;
      seenDistrictSignIds.add(id);
      const englishName = Array.from(String(sign?.englishName || `District ${index + 1}`).replace(/\s+/g, ' ').trim()).slice(0, 48).join('');
      const radius = Math.max(12, Math.min(64, Math.floor(toFiniteOr(sign?.radius, 36))));
      const createdAtTick = Math.floor(toFiniteOr(sign?.createdAtTick, -1));

      // Reuse the existing object when nothing actually needed normalizing so
      // live references held elsewhere (e.g. a drawn sign sprite mid-edit)
      // don't get silently orphaned from the array that gets saved.
      if (
        sign && typeof sign === 'object'
        && sign.id === id && sign.name === name && sign.englishName === englishName
        && sign.row === row && sign.col === col && sign.radius === radius
        && sign.createdAtTick === createdAtTick
      ) {
        return sign;
      }
        return { id, name, englishName, row, col, radius, createdAtTick };
      })
      .filter((sign) => sign.name));
  }
  if (!isNormalizedCityStateObject(city.aiNews)) {
    const savedAiNews = city.aiNews && typeof city.aiNews === 'object' ? city.aiNews : {};
    city.aiNews = rememberNormalizedCityStateObject({
    headline: String(savedAiNews.headline || '').slice(0, 220),
    model: String(savedAiNews.model || '').slice(0, 120),
    provider: ['local', 'cloud'].includes(savedAiNews.provider) ? savedAiNews.provider : '',
    language: ['en', 'zhHant', 'zhTW', 'ja'].includes(savedAiNews.language) ? savedAiNews.language : '',
    generatedAtTick: Math.floor(toFiniteOr(savedAiNews.generatedAtTick, -1)),
    lastRequestKey: String(savedAiNews.lastRequestKey || '').slice(0, 160),
    pendingDisplay: !!savedAiNews.pendingDisplay,
    history: (Array.isArray(savedAiNews.history) ? savedAiNews.history : []).slice(-12).map((item) => ({
      headline: String(item?.headline || '').slice(0, 220),
      desk: String(item?.desk || '').slice(0, 40),
      district: String(item?.district || '').slice(0, 60),
      location: String(item?.location || '').slice(0, 60),
      angle: String(item?.angle || '').slice(0, 80),
      tick: Math.floor(toFiniteOr(item?.tick, -1)),
      year: Math.floor(toFiniteOr(item?.year, city.year)),
      month: Math.max(1, Math.min(12, Math.floor(toFiniteOr(item?.month, city.month)))),
      })).filter((item) => item.headline),
    });
  }
  if (!isNormalizedCityStateObject(city.typhoonShelters)) {
    city.typhoonShelters = rememberNormalizedCityStateObject(typeof normalizeTyphoonShelterState === 'function'
      ? normalizeTyphoonShelterState(city.typhoonShelters)
      : (city.typhoonShelters && typeof city.typhoonShelters === 'object' ? city.typhoonShelters : { version: 1, nextId: 1, shelters: [] }));
  }
  if (!isNormalizedCityStateObject(city.promenade)) {
    city.promenade = rememberNormalizedCityStateObject(typeof normalizePromenadeState === 'function'
      ? normalizePromenadeState(city.promenade)
      : (city.promenade && typeof city.promenade === 'object' ? city.promenade : { version: 1, tiles: {} }));
  }
  if (!isNormalizedCityStateObject(city.airfield)) {
    city.airfield = rememberNormalizedCityStateObject(typeof normalizeAirfieldState === 'function'
      ? normalizeAirfieldState(city.airfield)
      : (city.airfield && typeof city.airfield === 'object' ? city.airfield : { version: 1, tiles: {} }));
  }
  if (!isNormalizedCityStateObject(city.fishery)) {
    city.fishery = rememberNormalizedCityStateObject(typeof normalizeCityFishery === 'function'
      ? normalizeCityFishery(city.fishery)
      : (city.fishery && typeof city.fishery === 'object' ? city.fishery : { lastSettledDay: null, lastMonth: null, history: [] }));
  }
  if (!isNormalizedCityStateObject(city.festivals) && typeof normalizeFestivalState === 'function') {
    city.festivals = rememberNormalizedCityStateObject(normalizeFestivalState(city.festivals));
  }
  if (!isNormalizedCityStateObject(city.forumPosts)) {
    city.forumPosts = rememberNormalizedCityStateObject((Array.isArray(city.forumPosts) ? city.forumPosts : []).slice(-60).map((post, index) => ({
    id: String(post?.id || `forum-loaded-${index}`).slice(0, 120),
    category: String(post?.category || '城市熱話').slice(0, 30),
    headline: String(post?.headline || '').slice(0, 220),
    image: normalizeForumImagePath(post?.image),
    body: (Array.isArray(post?.body) ? post.body : [post?.body]).slice(0, 3).map((text) => String(text || '').slice(0, 500)).filter(Boolean),
    author: String(post?.author || '香城街坊').slice(0, 40),
    officialId: String(post?.officialId || '').slice(0, 60),
    date: String(post?.date || '').slice(0, 60),
    year: Math.floor(toFiniteOr(post?.year, city.year)),
    month: Math.max(1, Math.min(12, Math.floor(toFiniteOr(post?.month, city.month)))),
    outcome: String(post?.outcome || '').slice(0, 60),
    resolutionId: String(post?.resolutionId || '').slice(0, 60),
    resolutionMonthIndex: Math.floor(toFiniteOr(post?.resolutionMonthIndex, -1)),
    source: post?.source === 'ai' ? 'ai' : 'local',
    aiCommentsStatus: post?.aiCommentsStatus === 'complete' ? 'complete' : '',
    social: {
      likes: String(post?.social?.likes || '0').slice(0, 20),
      laughs: String(post?.social?.laughs || '0').slice(0, 20),
      angry: String(post?.social?.angry || '0').slice(0, 20),
      commentCount: String(post?.social?.commentCount || '0').slice(0, 20),
      shares: String(post?.social?.shares || '0').slice(0, 20),
      clowns: String(post?.social?.clowns || '0').slice(0, 20),
      comments: (Array.isArray(post?.social?.comments) ? post.social.comments : []).slice(0, 8).map((comment) => ({
        author: String(comment?.author || '香城街坊').slice(0, 40),
        text: String(comment?.text || '').slice(0, 240),
        ai: comment?.ai === true,
        official: comment?.official === true,
        officialId: String(comment?.officialId || '').slice(0, 60),
        // Marks a comment as already synced from a given services/forum news_comments row, so
        // syncPlayerNewsComments() (newspaper.js) can dedupe on repeat syncs. Dropping this field
        // here would silently re-add every previously-synced comment the next time this game's
        // periodic re-normalization rebuilds city.forumPosts (e.g. whenever any new post is
        // pushed elsewhere and slices the array to a fresh reference).
        ...(Number.isSafeInteger(comment?.newsCommentId) ? { newsCommentId: comment.newsCommentId } : {}),
      })).filter((comment) => comment.text),
      },
    })).filter((post) => post.headline));
  }
  city.lastForumMonthIndex = Math.floor(toFiniteOr(city.lastForumMonthIndex, -1));
  city.lastCaacaantengAdMonthIndex = Math.floor(toFiniteOr(city.lastCaacaantengAdMonthIndex, -1));
  if (typeof normalizeLoversStoryState === 'function') city.loversStories = normalizeLoversStoryState(city.loversStories, city.forumPosts);
  city.creditRating = city.creditRating || 'A';
}

let _buildingCountCache = null;
let _estatePartCountCache = Object.create(null);
let _buildingFacilityCache = null;
const EMPTY_BUILDING_FACILITY_ENTRIES = Object.freeze([]);
const _buildingFacilityCacheStats = {
  hits: 0,
  misses: 0,
  rebuilds: 0,
  entryCount: 0,
};
let _powerGridDirty = true;
let _serviceCoverageDirty = true;

function invalidateBuildingCountCache(options = {}) {
  if (typeof invalidatePublicMarketState === 'function') invalidatePublicMarketState({ deferDuringPulse: true });
  _buildingCountCache = null;
  if (options.facilities !== false) _buildingFacilityCache = null;
}

function rebuildBuildingFacilityCache() {
  const byType = new Map();
  Object.entries(buildingData).forEach(([id, record]) => {
    const type = String(record?.type || '');
    if (!type) return;
    const [row, col] = id.split(':').map(Number);
    if (!Number.isFinite(row) || !Number.isFinite(col)) return;
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(Object.freeze({
      id,
      type,
      row,
      col,
      centerRow: row + (Math.max(1, Number(record.footprintRows) || 1) - 1) / 2,
      centerCol: col + (Math.max(1, Number(record.footprintCols) || 1) - 1) / 2,
      record,
    }));
  });
  byType.forEach((entries, type) => byType.set(type, Object.freeze(entries)));
  _buildingFacilityCache = byType;
  _buildingFacilityCacheStats.rebuilds++;
  _buildingFacilityCacheStats.entryCount = [...byType.values()]
    .reduce((total, entries) => total + entries.length, 0);
  return byType;
}

function getBuildingFacilityEntries(type) {
  if (!_buildingFacilityCache) {
    _buildingFacilityCacheStats.misses++;
    rebuildBuildingFacilityCache();
  } else {
    _buildingFacilityCacheStats.hits++;
  }
  return _buildingFacilityCache.get(type) ?? EMPTY_BUILDING_FACILITY_ENTRIES;
}

function getBuildingFacilityCacheStats() {
  return {
    valid: _buildingFacilityCache instanceof Map,
    typeCount: _buildingFacilityCache?.size ?? 0,
    ..._buildingFacilityCacheStats,
  };
}

function markPowerGridDirty() {
  if (typeof invalidatePublicMarketState === 'function') invalidatePublicMarketState({ deferDuringPulse: true });
  _powerGridDirty = true;
}

function markServiceCoverageDirty() {
  _serviceCoverageDirty = true;
}

const SERVICE_BUILDING_TYPES = new Set([
  'fire_station', 'police_station',
  'primary_school', 'secondary_school', 'library',
  'community_college', 'university', 'hospital',
  'park_small', 'park_large',
]);

function getBuildingCount(type) {
  // computeBudgetSnapshot/computeLandmarkFinancials query dozens of distinct
  // building types every time they run - tallying every type in one pass on
  // the first miss (like rebuildBuildingFacilityCache already does) turns
  // that into a single O(buildings) scan per pulse instead of one full scan
  // per distinct type requested.
  if (!_buildingCountCache) {
    _buildingCountCache = Object.create(null);
    _estatePartCountCache = Object.create(null);
    for (const record of Object.values(buildingData)) {
      const recordType = record?.type;
      if (!recordType || record.landmarkWing) continue;   // a landmark in pieces is one building (landmark-lots.js)
      _buildingCountCache[recordType] = (_buildingCountCache[recordType] || 0) + 1;
      if (record.estate) _estatePartCountCache[recordType] = (_estatePartCountCache[recordType] || 0) + 1;
    }
  }
  // the planned airport (airport-estate.js) is the city's airport: the old one's effects, unlocks and limits
  if (type === 'airport' && typeof getAirportEstateAirportCount === 'function') {
    return (_buildingCountCache.airport || 0) + getAirportEstateAirportCount();
  }
  return _buildingCountCache[type] || 0;
}

// How many of `type` count for their own effects: the planned airport's parts (airport-estate.js) run as
// part of the airport, which is counted once as 'airport' with the old airport's running costs and draw,
// so a city's airport costs the same whichever kind it is (Norton 2026-12-20, 舊機場無縫轉至第一版機場).
function getBuildingEffectCount(type) {
  const count = getBuildingCount(type);
  return count - Math.min(count, _estatePartCountCache[type] || 0);
}

// Sums SPECIAL_BUILDING_EFFECTS.revenue/upkeep across every placed landmark +
// the harbour. Ocean Park ticket sales, port fees, stadium match revenue etc.
// all flow through the same flat per-building fields rather than separate
// bespoke income lines.
function computeLandmarkFinancials() {
  let revenue = 0;
  let upkeep = 0;
  Object.keys(SPECIAL_BUILDING_EFFECTS).forEach((type) => {
    const count = typeof getBuildingEffectCount === 'function' ? getBuildingEffectCount(type) : getBuildingCount(type);
    if (!count) return;
    const effects = SPECIAL_BUILDING_EFFECTS[type];
    revenue += count * (effects.revenue || 0);
    upkeep += count * (effects.upkeep || 0);
  });
  // and the modular airfield's paving (airfield.js)
  if (typeof getAirfieldMonthlyUpkeep === 'function') upkeep += getAirfieldMonthlyUpkeep();
  if (typeof getPublicMarketMonthlyRevenue === 'function') revenue += getPublicMarketMonthlyRevenue();
  // the container ports' dues on what they carried, on top of their flat lease (port-freight.js)
  if (typeof getPortFreightMonthlyDues === 'function') revenue += getPortFreightMonthlyDues();
  // and the cruise terminals' passenger dues (cruise-terminal.js)
  if (typeof getCruiseMonthlyDues === 'function') revenue += getCruiseMonthlyDues();
  // the 城寨 park's tickets (walled-city.js)
  if (typeof getWalledCityMonthlyTakings === 'function') revenue += getWalledCityMonthlyTakings();
  // the airport's charges on its passengers, and what its daily flights cost (airport-routes.js)
  if (typeof getAirportRouteFinancials === 'function') {
    const flights = getAirportRouteFinancials();
    revenue += flights.revenue;
    upkeep += flights.upkeep;
  }
  return { revenue, upkeep };
}

// Flat city-wide sum of a SPECIAL_BUILDING_EFFECTS numeric field across every
// placed landmark (e.g. 'attractivenessBonus', 'happinessBonus'). Used by
// council-effects.js (attractiveness/tourism) and simulation.js (happiness).
function sumSpecialBuildingEffect(field) {
  let total = 0;
  Object.keys(SPECIAL_BUILDING_EFFECTS).forEach((type) => {
    const count = typeof getBuildingEffectCount === 'function' ? getBuildingEffectCount(type) : getBuildingCount(type);
    if (!count) return;
    total += count * (SPECIAL_BUILDING_EFFECTS[type][field] || 0);
  });
  // a stroll along the 海濱步道 (promenade.js) draws visitors too
  if (field === 'attractivenessBonus' && typeof getPromenadeAttractiveness === 'function') total += getPromenadeAttractiveness();
  return total;
}

function computeBudgetSnapshot(options = {}) {
  normalizeCityFinanceState();

  const fireCount = getBuildingCount('fire_station');
  const policeCount = getBuildingCount('police_station');
  const coalCount    = getBuildingCount('power_plant_coal');
  const solarCount   = getBuildingCount('power_plant_solar');
  const primarySchoolCount = getBuildingCount('primary_school');
  const secondarySchoolCount = getBuildingCount('secondary_school');
  const libraryCount = getBuildingCount('library');
  const communityCollegeCount = getBuildingCount('community_college');
  const universityCount = getBuildingCount('university');
  const hospitalCount = getBuildingCount('hospital');
  const eventGrounds = getBuildingCount('event_ground');
  const smallParks = getBuildingCount('park_small');
  const largeParks = getBuildingCount('park_large');
  const flagshipParks = getBuildingCount('park_flagship');
  const sportsGroundSmall = getBuildingCount('sports_ground_small');
  const sportsGroundLarge = getBuildingCount('sports_ground_large');
  const landmarkFinancials = computeLandmarkFinancials();

  const taxScale = city.taxRate / 0.09;
  // 地區特色 (district-profiles.js): each district's tax base for the three kinds
  const districtTax = (key) => 1 + (typeof getDistrictProfileEffect === 'function' ? getDistrictProfileEffect(key) : 0);
  const residentialTax = city.population * TAX_PER_RESIDENT * taxScale * districtTax('taxR');
  // a seafood restaurant (typhoon-shelter-market.js) pays as a shop does
  const commercialTax = (city.commercialCount + getBuildingCount('seafood_restaurant')) * TAX_PER_COMMERCIAL * taxScale
    * districtTax('taxC');
  const industrialTax = city.industrialCount * TAX_PER_INDUSTRIAL * taxScale
    * (isPolicyActive('industrialBuildingRevitalization') ? 1.10 : 1) * districtTax('taxI');
  const grossIncome = residentialTax + commercialTax + industrialTax;
  const policyTaxAdjustment = isPolicyActive('smallBusiness') ? -grossIncome * 0.02 : 0;

  const roadsUpkeep = roadTileCount * UPKEEP_ROAD_PER_TILE * getDepartmentFunding('roads');
  const fireUpkeep = fireCount * UPKEEP_FIRE_STATION * getDepartmentFunding('fire');
  const policeUpkeep = policeCount * UPKEEP_POLICE_STATION * getDepartmentFunding('police');
  // nuclear by plant: one built at 4x4 keeps its old upkeep
  const nuclearUpkeep = Object.values(buildingData ?? {})
    .filter((record) => record?.type === 'power_plant_nuclear')
    .reduce((sum, record) => sum + (getPowerPlantStats(record)?.baseUpkeep ?? UPKEEP_NUCLEAR_PLANT), 0);
  const powerUpkeep = coalCount * UPKEEP_COAL_PLANT + solarCount * UPKEEP_SOLAR_PLANT + nuclearUpkeep;
  const educationUpkeep = (
    primarySchoolCount * UPKEEP_PRIMARY_SCHOOL
    + secondarySchoolCount * UPKEEP_SECONDARY_SCHOOL
    + libraryCount * UPKEEP_LIBRARY
    + communityCollegeCount * UPKEEP_COMMUNITY_COLLEGE
    + universityCount * UPKEEP_UNIVERSITY
  );
  const healthUpkeep = hospitalCount * UPKEEP_HOSPITAL;
  const parksUpkeep = (
    eventGrounds * UPKEEP_EVENT_GROUND
    + smallParks * UPKEEP_PARK_SMALL
    + largeParks * UPKEEP_PARK_LARGE
    + flagshipParks * UPKEEP_PARK_FLAGSHIP
    + sportsGroundSmall * UPKEEP_SPORTS_GROUND_SMALL
    + sportsGroundLarge * UPKEEP_SPORTS_GROUND_LARGE
    // 海濱步道 (promenade.js)
    + (typeof getPromenadeMonthlyUpkeep === 'function' ? getPromenadeMonthlyUpkeep() : 0)
  ) * getDepartmentFunding('parks');
  const policyCost = getPolicyMonthlyCost();
  const loanPayment = Number.isFinite(options.loanPayment)
    ? options.loanPayment
    : getMonthlyLoanDue();

  const tourismIncome = Math.max(0, Number(city.tourismRevenue || 0));
  // 漁業 (typhoon-shelter-fishery.js): the tax on last month's catch and the fish markets' commission,
  // with the restaurants' fresh-seafood takings - settled at the turn of the month, not the catch's value
  const fisheryMonth = city.fishery?.lastMonth;
  const fisheryIncome = Math.max(0, Number(fisheryMonth?.tax || 0));
  const fishMarketIncome = Math.max(0, Number(fisheryMonth?.commission || 0) + Number(fisheryMonth?.fresh || 0));
  // the yachts' mooring fees in the shelters (typhoon-shelter-fishery.js)
  const marinaIncome = typeof getTyphoonShelterMooringFees === 'function' ? getTyphoonShelterMooringFees() : 0;
  // with the 海鮮舫's takings (typhoon-shelter-fishery.js); their upkeep is on the shelters' line
  const landmarkIncome = landmarkFinancials.revenue
    + (typeof getTyphoonShelterLandmarkRevenue === 'function' ? getTyphoonShelterLandmarkRevenue() : 0);
  const landmarkUpkeep = landmarkFinancials.upkeep;
  // Transport Mode owns a separate OpenTTD-style company treasury. Fare
  // revenue and bus/depot costs are settled in transport-expansion.js and
  // must never be counted a second time in the mayor's city budget.
  const transportIncome = 0;
  const transportCost = 0;
  // 避風塘: upkeep of built breakwaters, piers and buoys (typhoon-shelter-planning.js).
  const marineUpkeep = typeof getTyphoonShelterMonthlyUpkeep === 'function' ? getTyphoonShelterMonthlyUpkeep() : 0;
  // 海底隧道 tolls, by the traffic through the tunnels (undersea-tunnel.js)
  const tunnelToll = typeof getUnderseaTunnelToll === 'function' ? getUnderseaTunnelToll() : 0;
  const totalIncome = Math.round(
    grossIncome + policyTaxAdjustment + tourismIncome + landmarkIncome + transportIncome
    + fisheryIncome + fishMarketIncome + marinaIncome + tunnelToll
  );
  const totalExpenses = Math.round(
    roadsUpkeep + fireUpkeep + policeUpkeep + powerUpkeep + educationUpkeep + healthUpkeep
    + parksUpkeep + policyCost + loanPayment + landmarkUpkeep + transportCost + marineUpkeep
  );
  const net = totalIncome - totalExpenses;
  city.landmarkRevenue = Math.round(landmarkIncome);
  city.landmarkUpkeep = Math.round(landmarkUpkeep);

  return {
    income: {
      residentialTax: Math.round(residentialTax),
      commercialTax: Math.round(commercialTax),
      industrialTax: Math.round(industrialTax),
      policyAdjustment: Math.round(policyTaxAdjustment),
      tourism: Math.round(tourismIncome),
      landmarks: Math.round(landmarkIncome),
      transport: Math.round(transportIncome),
      fishery: Math.round(fisheryIncome),
      fishMarket: Math.round(fishMarketIncome),
      marina: Math.round(marinaIncome),
      tunnelToll: Math.round(tunnelToll),
    },
    expenses: {
      roads: Math.round(roadsUpkeep),
      fire: Math.round(fireUpkeep),
      police: Math.round(policeUpkeep),
      power: Math.round(powerUpkeep),
      landmarks: Math.round(landmarkUpkeep),
      education: Math.round(educationUpkeep),
      health: Math.round(healthUpkeep),
      parks: Math.round(parksUpkeep),
      policy: Math.round(policyCost),
      loans: Math.round(loanPayment),
      transport: Math.round(transportCost),
      marine: Math.round(marineUpkeep),
    },
    totalIncome,
    totalExpenses,
    net,
    annualNet: net * 12,
  };
}

function clampDepartmentBudget(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEPARTMENT_BUDGET_DEFAULT;
  return Math.max(DEPARTMENT_BUDGET_MIN, Math.min(DEPARTMENT_BUDGET_MAX, Math.round(numeric)));
}

function getDepartmentFunding(key) {
  const raw = Number(city.departmentBudgets?.[key] ?? DEPARTMENT_BUDGET_DEFAULT);
  return (Number.isFinite(raw) ? raw : DEPARTMENT_BUDGET_DEFAULT) / 100;
}

function isPolicyActive(id) {
  return !!city.activePolicies[id];
}

function isCouncilResolutionApproved(id) {
  return Number(city.council?.resolutionStates?.[id]?.timesApproved || 0) > 0;
}

function hasBuildingType(type) {
  return getBuildingCount(type) > 0;
}

function getCouncilRequiredBuildingTypes(definition) {
  if (!definition) return [];
  const types = Array.isArray(definition.requiresBuildingTypes)
    ? definition.requiresBuildingTypes
    : definition.requiresBuildingType ? [definition.requiresBuildingType] : [];
  return [...new Set(types.filter(Boolean))];
}

function getMissingCouncilBuildingRequirement(definition) {
  return getCouncilRequiredBuildingTypes(definition).find((type) => !hasBuildingType(type)) || '';
}

function getCouncilRequiredPolicyIds(definition) {
  if (!definition) return [];
  const ids = Array.isArray(definition.requiresPolicies)
    ? definition.requiresPolicies
    : definition.requiresPolicy ? [definition.requiresPolicy] : [];
  return [...new Set(ids.filter(Boolean))];
}

function getMissingCouncilPolicyRequirement(definition) {
  return getCouncilRequiredPolicyIds(definition).find((id) => !isPolicyActive(id)) || '';
}

// ── Special building (landmark) unlock gating ──────────────────────────────
// Generic check against SPECIAL_BUILDING_UNLOCKS (constants.js), covering the
// harbour, airport, football stadium and the specialSites landmarks. Mirrors
// the unlockPopulation pattern already used by CITY_POLICY_DEFS.
function getSpecialBuildingUnlockState(type) {
  const rule = SPECIAL_BUILDING_UNLOCKS[type];
  if (!rule) return { unlocked: true, reason: '', type };
  // 造景模式: everything may be built from the start (a city-wide limit still holds)
  if (city.sandbox) {
    return rule.maxCount && getBuildingCount(type) >= rule.maxCount
      ? { unlocked: false, reason: 'maxCount', type } : { unlocked: true, reason: '', type };
  }
  if (rule.unlockPopulation && city.population < rule.unlockPopulation) {
    return { unlocked: false, reason: 'population', threshold: rule.unlockPopulation, type };
  }
  if (rule.unlockAttractiveness && (city.cityAttractiveness ?? 0) < rule.unlockAttractiveness) {
    return { unlocked: false, reason: 'attractiveness', threshold: rule.unlockAttractiveness, type };
  }
  if (rule.requiresBuildingType && !hasBuildingType(rule.requiresBuildingType)
      && !(type === 'airport_terminal' && typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked())) {
    return { unlocked: false, reason: 'building', requires: rule.requiresBuildingType, type };
  }
  if (rule.requiresPolicy && !isPolicyActive(rule.requiresPolicy)) {
    return { unlocked: false, reason: 'policy', requires: rule.requiresPolicy, type };
  }
  if (rule.requiresResolution && !isCouncilResolutionApproved(rule.requiresResolution)) {
    return { unlocked: false, reason: 'resolution', requires: rule.requiresResolution, type };
  }
  if (rule.maxCount && getBuildingCount(type) >= rule.maxCount) {
    return { unlocked: false, reason: 'maxCount', type };
  }
  return { unlocked: true, reason: '', type };
}

function isSpecialBuildingUnlocked(type) {
  return getSpecialBuildingUnlockState(type).unlocked;
}

// Fires the ticker + forum "just unlocked" notice exactly once per building
// type per game, the first time updateHUD() observes a locked→unlocked flip
// for a building that hasn't been placed yet. Called from hud.js:updateHUD().
function checkSpecialBuildingUnlockNotices() {
  if (!Array.isArray(city.acknowledgedLandmarkUnlocks)) city.acknowledgedLandmarkUnlocks = [];
  const acknowledgeOnce = (noticeId, buildingType, unlocked, alreadyExists = false, reason = '') => {
    if (city.acknowledgedLandmarkUnlocks.includes(noticeId)) return;
    if (alreadyExists) {
      city.acknowledgedLandmarkUnlocks.push(noticeId);
      return;
    }
    if (!unlocked) return;
    city.acknowledgedLandmarkUnlocks.push(noticeId);
    if (typeof announceLandmarkUnlockNotice === 'function') {
      announceLandmarkUnlockNotice(buildingType, reason);
    }
  };

  Object.keys(SPECIAL_BUILDING_UNLOCKS).forEach((type) => {
    acknowledgeOnce(type, type, isSpecialBuildingUnlocked(type), hasBuildingType(type));
  });

  acknowledgeOnce(
    'infrastructure:legislative_council',
    'legislative_council',
    city.population >= 10000,
    hasBuildingType('legislative_council'),
    'population',
  );
  acknowledgeOnce(
    'infrastructure:stock_exchange',
    'stock_exchange',
    city.population >= 50000
      && hasBuildingType('legislative_council')
      && isPolicyActive('stockExchangeAct'),
    hasBuildingType('stock_exchange'),
    'policy',
  );
  const hasSciencePark = Object.values(buildingData).some((record) => (
    typeof isScienceParkIndustrialRecord === 'function'
      ? isScienceParkIndustrialRecord(record)
      : /science.?park/i.test(`${record?.sourceFileName ?? ''} ${record?.spriteKey ?? ''}`)
  ));
  acknowledgeOnce(
    'industry:science_park',
    'science_park',
    Boolean(city.scienceParkUnlocked),
    hasSciencePark,
    'education',
  );
}

function isPolicyAvailable(id) {
  const policy = CITY_POLICY_DEFS.find((entry) => entry.id === id);
  if (!policy) return false;

  if (!hasBuildingType('legislative_council')) return false;
  if (policy.unlockPopulation && city.population < policy.unlockPopulation) return false;
  if (getMissingCouncilBuildingRequirement(policy)) return false;
  if (getMissingCouncilPolicyRequirement(policy)) return false;
  return true;
}

function getTotalDebt() {
  return Math.round(city.loans.reduce((sum, loan) => sum + Number(loan.balance || 0), 0));
}

function getMonthlyLoanDue() {
  return Math.round(city.loans.reduce((sum, loan) => sum + Number(loan.monthlyPayment || 0), 0));
}

// A plant's stats; given its record, a plant standing at a replaced lot size keeps its old output
// and upkeep (constants.js LEGACY_POWER_PLANT_STATS).
function getPowerPlantStats(typeOrRecord) {
  const record = typeOrRecord && typeof typeOrRecord === 'object' ? typeOrRecord : null;
  const base = POWER_PLANT_STATS[record ? record.type : typeOrRecord] ?? null;
  const legacy = record && typeof LEGACY_POWER_PLANT_STATS !== 'undefined' ? LEGACY_POWER_PLANT_STATS[record.spriteKey] : null;
  return base && legacy ? { ...base, ...legacy } : base;
}

function getBuildingPowerDemand(record) {
  if (!record) return 0;
  if (POWER_PLANT_STATS[record.type]) return 0;

  if (record.type === 'residential' || record.type === 'commercial' || record.type === 'industrial') {
    const table = BUILDING_POWER_DEMAND[record.type] ?? BUILDING_POWER_DEMAND.residential;
    return table[Math.max(1, Math.min(3, record.level ?? 1))] ?? table[1];
  }

  if (record.landmarkWing) return 0;     // its building's last piece draws for all (landmark-lots.js)
  return BUILDING_POWER_DEMAND[record.type] ?? 0;
}

function getBuildingJobCapacity(record) {
  if (!record) return 0;
  if (record.type !== 'commercial' && record.type !== 'industrial') return 0;

  const baseJobs = record.type === 'commercial' ? JOBS_PER_COM : JOBS_PER_IND;
  const footprintArea = Math.max(1, (record.footprintCols ?? 1) * (record.footprintRows ?? 1));
  const districtJobs = 1 + (typeof getDistrictProfileEffect === 'function' ? getDistrictProfileEffect('jobs') : 0);
  return Math.round(baseJobs * ANCHOR_RATIO * footprintArea * districtJobs);
}

function getPowerPlantAgeMonths(record) {
  return Math.max(0, Number(record?.age ?? 0));
}

function getPowerPlantOutput(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return 0;

  const age = getPowerPlantAgeMonths(record);
  if ((record.powerState ?? 'active') === 'abandoned' || age >= stats.maxAgeMonths) return 0;
  if (age <= stats.degradeStartMonths) return stats.generationMW;

  const wornMonths = age - stats.degradeStartMonths;
  const wearRange = Math.max(1, stats.maxAgeMonths - stats.degradeStartMonths);
  const wear = Math.min(1, wornMonths / wearRange);
  const outputRatio = 1 - wear * (1 - stats.minOutputRatio);
  return Math.round(stats.generationMW * outputRatio);
}

function getPowerPlantMaintenance(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return 0;

  const age = getPowerPlantAgeMonths(record);
  const wornRatio = clamp(age / Math.max(1, stats.maxAgeMonths), 0, 1);
  const upkeepScale = 1 + wornRatio * 0.45;
  return Math.round(stats.baseUpkeep * upkeepScale);
}

function isPowerPlantNearRetirement(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return false;
  const age = getPowerPlantAgeMonths(record);
  return age >= Math.max(0, stats.maxAgeMonths - stats.warningMonths) && age < stats.maxAgeMonths;
}

function getPowerPlantRemainingMonths(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return 0;
  return Math.max(0, stats.maxAgeMonths - getPowerPlantAgeMonths(record));
}

function formatPowerPlantAge(record) {
  const months = getPowerPlantAgeMonths(record);
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return years > 0 ? `${years}y ${remMonths}m` : `${remMonths}m`;
}

function getPowerPlantState(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return 'normal';
  const age = getPowerPlantAgeMonths(record);
  if ((record.powerState ?? 'active') === 'abandoned' || age >= stats.maxAgeMonths) return 'abandoned';
  if (age >= stats.degradeStartMonths) return 'degraded';
  return 'active';
}

function getPowerPlantGenerationSummary(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return { output: 0, maxOutput: 0, ratio: 0 };
  const output = getPowerPlantOutput(record);
  const ratio = stats.generationMW > 0 ? output / stats.generationMW : 0;
  return { output, maxOutput: stats.generationMW, ratio };
}

function getPowerPlantLoadSummary(record) {
  const stats = getPowerPlantStats(record);
  if (!stats) return { load: 0, maxLoad: 0, loadRatio: 0, status: 'unknown' };

  const maxLoad = stats.generationMW;
  const load = Math.max(0, Number(record?.powerLoad ?? 0));
  const loadRatio = clamp(load / Math.max(1, maxLoad), 0, 1);
  let status = 'balanced';
  if ((record?.powerState ?? 'active') === 'abandoned') status = 'abandoned';
  else if (loadRatio >= 0.95) status = 'overloaded';
  else if (loadRatio >= 0.75) status = 'busy';
  else if (loadRatio < 0.25) status = 'underused';

  return { load, maxLoad, loadRatio, status };
}

function computeLoanPayment(amount, months, annualRate) {
  const monthlyRate = annualRate / 12;
  if (!monthlyRate) return Math.ceil(amount / months);
  return Math.ceil(amount * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months)));
}

function takeCityLoan(optionIndex) {
  normalizeCityFinanceState();
  const option = LOAN_OPTIONS[optionIndex];
  if (!option) return null;
  const loan = {
    id: city.nextLoanId++,
    amount: option.amount,
    balance: option.amount,
    monthsLeft: option.months,
    annualRate: option.annualRate,
    monthlyPayment: computeLoanPayment(option.amount, option.months, option.annualRate),
  };
  city.loans.push(loan);
  city.budget += option.amount;
  updateCreditRating();
  return loan;
}

function getPolicyMonthlyCost() {
  normalizeCityFinanceState();
  const active = city.activePolicies;
  let cost = 0;
  CITY_POLICY_DEFS.forEach((policy) => {
    if (!active[policy.id]) return;
    cost += policy.monthlyBase;
    if (policy.id === 'cleanAir') cost += city.industrialCount * 4;
    if (policy.id === 'roadRepair') cost += roadTileCount * 0.12;
    if (policy.id === 'greenParks') cost += countPolicyParks() * 12;
    if (policy.id === 'educationReform') cost += countEducationBuildings() * 24;
    if (policy.id === 'scienceDevelopment') cost += city.industrialCount * 5;
    if (policy.id === 'industrialBuildingRevitalization') cost += city.industrialCount * 3;
    if (policy.id === 'strongCountryManufacturing') cost += city.industrialCount * 8;
    if (policy.id === 'smokingBan') cost += Math.ceil(city.population / 2500) * 8;
    if (policy.id === 'schoolHealthProgram') cost += countSchoolHealthProgramBuildings() * 18;
    if (policy.id === 'elderlyTwoDollarFare') cost += Math.ceil(city.population / 1000) * 9;
    if (policy.id === 'arcticPenguinReserve') cost += Math.ceil(city.population / 5000) * 6;
    if (policy.id === 'busSeatbeltMandate') cost += Math.ceil(roadTileCount / 100) * 4;
    if (policy.id === 'nightBazaarWeekend') cost += countNightBazaarGroundTiles() * 6;
    if (policy.id === 'transportOperatingSubsidy' && typeof getTransportOperatingSubsidyDue === 'function') cost += getTransportOperatingSubsidyDue();
    // 福利法案 (welfare.js): so much more per thousand people reached
    if (typeof isWelfarePolicy === 'function' && isWelfarePolicy(policy.id)) cost += getWelfareMonthlyCost(policy.id) - policy.monthlyBase;
  });
  return Math.round(cost);
}

function countSchoolHealthProgramBuildings() {
  return Object.values(buildingData).filter((rec) => (
    rec.type === 'primary_school'
    || rec.type === 'secondary_school'
  )).length;
}

function countEducationBuildings() {
  return Object.values(buildingData).filter((rec) => (
    rec.type === 'primary_school'
    || rec.type === 'secondary_school'
    || rec.type === 'library'
    || rec.type === 'community_college'
    || rec.type === 'university'
  )).length;
}

// 香城夜繽週: cleansing, hawker management and power for each 活動空地 tile the market can use.
function countNightBazaarGroundTiles() {
  return Object.values(buildingData).filter((rec) => rec.type === 'event_ground').length;
}

// How much of 香城夜繽週's lift the city gets (0..1): nothing without the act, and nothing without
// grounds to hold it - a market on 4+ event-ground tiles gives the full commercial/happiness bonus.
function getNightBazaarEffectShare() {
  if (typeof isPolicyActive !== 'function' || !isPolicyActive('nightBazaarWeekend')) return 0;
  return Math.min(1, countNightBazaarGroundTiles() / 4);
}

function countPolicyParks() {
  return Object.values(buildingData).filter((rec) => rec.type === 'park_small' || rec.type === 'park_large').length;
}

function updateCreditRating() {
  const debt = getTotalDebt();
  const annualIncome = Math.max(12000, city.monthlyIncome * 12);
  const ratio = debt / annualIncome;
  city.creditRating = ratio < 1 ? 'A' : ratio < 2 ? 'B' : ratio < 3.5 ? 'C' : 'D';
  return city.creditRating;
}
