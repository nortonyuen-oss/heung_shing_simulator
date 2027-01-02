// ── Optional Transport Expansion: Buses First ──────────────────────────────
//
// The base game deliberately treats bus stops, depots and ambient buses as
// decorative. This module upgrades those existing assets into an optional,
// save-scoped TTD-lite service layer. Every public read returns a neutral value
// unless the expansion is available, enabled and unlocked, which is the key
// compatibility guarantee for old cities and players who prefer the original
// city-building rhythm.

const TRANSPORT_EXPANSION_ID = 'transport';
const TRANSPORT_EXPANSION_SCHEMA_VERSION = 4;
const TRANSPORT_EXPANSION_UNLOCK_POPULATION = 3000;
// v1's "credit that falls through to city.budget" is gone as of schema v2 -
// the company now has its own real treasury (company.cash), seeded once at
// unlock and never topped up from or drained into city.budget again. See
// docs/transport-ttd-spec.md §4. All company money uses the SAME stylized dollar
// scale as the rest of the game (COST_HOSPITAL: 7200 etc.), where each $1
// reads as 萬. The old $600 grant could buy buses but not the required
// $4,000 depot, making a newly unlocked company impossible to start. $6,000
// covers one depot, two standard double-deckers, and initial working capital.
const TRANSPORT_LEGACY_STARTUP_CAPITAL = 600;
const TRANSPORT_STARTUP_CAPITAL = 6000;
const TRANSPORT_STOP_CATCHMENT_RADIUS = 5;
// How close a stop needs to be to water/beach before its auto-generated
// default name is allowed to draw the "XX碼頭" (pier) template - see
// getTransportStopAutoName.
const TRANSPORT_STOP_PIER_WATERFRONT_RADIUS = 4;
const TRANSPORT_DEPOT_CAPACITY = 12;
const TRANSPORT_DEPOT_MONTHLY_UPKEEP = 12;
// Legacy v1 clamp only - a v1 save's raw `route.buses` count is clamped to
// this range while being converted into that many grandfathered vehicles
// during migration (migrateTransportRoutesToVehicles). Schema v2 itself has
// no per-route bus cap; fleet size is bounded by depot capacity instead, §10.
const TRANSPORT_LEGACY_ROUTE_BUS_MAX = 8;
// §9: player-selected fare rate per travelled road tile. The actual charge is
// passengers alighting x chargeable trip tiles x this rate, converted onto
// the game's stylized dollar economy below.
const TRANSPORT_FARE_MIN = 15;
const TRANSPORT_FARE_MAX = 60;
const TRANSPORT_FARE_STEP = 5;
const TRANSPORT_DEFAULT_FARE = 35;
const TRANSPORT_MINUTES_PER_ROAD_TILE = 0.75;
const TRANSPORT_MINUTES_PER_STOP = 1.5;
// Buses of one route keep at least this far apart along it, nose to nose (Norton, 2026-11-28:
// 巴士行走時都疊在一起了). Buses put on a route together all left its first stop at once and,
// running at one speed, stayed on top of each other for good; now each waits for the one ahead.
const TRANSPORT_BUS_MIN_GAP_TILES = 1.25;   // (round a corner 1.25 along the way is ~0.9 apart: a bus is 0.76)
// Converts riders x per-tile fare x travelled tiles into company dollars on
// the stylized 萬 scale. Sub-dollar amounts accrue via company.cashFraction,
// so short trips are never lost to rounding.
// Unchanged when buses moved onto the display clock: the route editor's
// estimate (computeTransportRouteMetrics) was always priced at this rate and
// capped by monthlyRidershipCap; the real sim simply never reached it while a
// bus crawled six tiles a calendar day. Now that it makes ~18 round trips a
// month the same cap binds in dwellTransportVehicleAtStop, so the estimate and
// the money that actually arrives finally agree.
const TRANSPORT_FARE_ECONOMY_SCALE = 0.00015;
// A standard bus runs round the clock at 0.75 display minutes per tile: on a
// typical 40-tile route with six stops each way that is a 78-minute round
// trip, ~18 trips per sky-day (= calendar month), ~1500 tiles. Express
// classes go further by their speedFactor. Month-end settlement still
// charges each vehicle's exact tilesThisMonth.
const TRANSPORT_ESTIMATED_TILES_PER_MONTH = 1500;
const TRANSPORT_TRAFFIC_RELIEF_MAX = 0.25;
const TRANSPORT_HAPPINESS_BONUS_MAX = 0.025;
const TRANSPORT_COMMERCIAL_DEMAND_BONUS_MAX = 0.03;
const TRANSPORT_INDUSTRIAL_DEMAND_BONUS_MAX = 0.03;
const TRANSPORT_LAND_VALUE_BONUS_MAX = 0.08;
const TRANSPORT_HISTORY_LIMIT = 24;
const TRANSPORT_MAX_ROUTES = 50;
const TRANSPORT_DEFAULT_VEHICLE_CLASS_ID = 'standard_double_decker';
// §9 purchase catalog, in the game's stylized dollars where $1 reads as 萬:
// $280 = 280萬 = a realistic year-2000 HK double-decker, sitting naturally
// next to COST_HOSPITAL's $7,200 (7200萬). monthlyUpkeep and tileRunningCost
// are calibrated against the REAL per-vehicle simulation's mileage (a bus
// genuinely drives ~20k tiles/month), keeping running costs a small fraction
// of peak revenue so the strategic risk is ridership falling short, not
// fixed costs - see docs/transport-ttd-spec.md §9.
// 2026-12-06 (Norton: 買巴士參考 OpenTTD，揀嘅時候顯示巴士縮圖，按設計揀): each class is one
// design - its own picture (skin = a traffic model in traffic-visuals.js, drawn for every bus
// of the class) and its own figures in the depot's buying list. lengthMetres/decks/axles are
// shown there only; topSpeed in km/h is TRANSPORT_BASE_SPEED_KMH x speedFactor.
const TRANSPORT_BASE_SPEED_KMH = 70;
const TRANSPORT_VEHICLE_CLASSES = Object.freeze({
  standard_double_decker: Object.freeze({
    id: 'standard_double_decker',
    company: 'kmb',
    era: 2010,
    skin: 'bus_kmb',
    capacity: 85,   // as the other companies' Enviro500s (Norton 2026-12-26)
    speedFactor: 1.0,
    purchasePrice: 280,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // 城巴三叉戟: Citybus's Dennis Trident, Alexander ALX500, 12 m (bus-models-draft/dennis-trident-alx500-hd). The id is
  // the old express design's, kept for saves; its figures now an ordinary double-decker's (Norton 2026-12-26):
  // a low-floor bus of 1997 - 2002, more seats than the Olympian, dearer to buy and keep
  express_single_deck: Object.freeze({
    id: 'express_single_deck',
    company: 'ctb',
    era: 1990,
    skin: 'bus_citybus',
    capacity: 85,
    speedFactor: 1.0,
    purchasePrice: 290,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3.8,
    tileRunningCost: 0.00011,
    lengthMetres: 11.98,
    decks: 2,
    axles: 3,
  }),
  // 新巴禿鷹: the CMB's Condors after New World First Bus took the franchise over in 1998, in NWFB's green, white
  // and orange (bus-models-draft/dennis-condor-da, --livery nwfb), in place of the hand-drawn swoosh art: the same
  // bus as the CMB's, older now - a little cheaper, a little dearer to keep
  triaxle_double_decker: Object.freeze({
    id: 'triaxle_double_decker',
    company: 'nwfb',
    era: 1990,
    skin: 'bus_nwfb_dennis_condor',
    capacity: 75,
    speedFactor: 0.95,
    purchasePrice: 230,
    monthlyRidershipCap: 4500,
    monthlyUpkeep: 3.9,
    tileRunningCost: 0.00012,
    lengthMetres: 11.3,
    decks: 2,
    axles: 3,
  }),
  // the older designs: cheap to buy, small, slow and dear to keep going
  kmb_classic_double_decker: Object.freeze({
    id: 'kmb_classic_double_decker',
    company: 'kmb',
    era: 1970,
    skin: 'bus_kmb_classic',
    capacity: 60,
    speedFactor: 0.85,
    purchasePrice: 150,
    monthlyRidershipCap: 3600,
    monthlyUpkeep: 4,
    tileRunningCost: 0.00014,
    lengthMetres: 9.7,
    decks: 2,
    axles: 2,
  }),
  cmb_classic_double_decker: Object.freeze({
    id: 'cmb_classic_double_decker',
    company: 'cmb',
    era: 1970,
    skin: 'bus_cmb_classic_a',
    skins: Object.freeze(['bus_cmb_classic_a', 'bus_cmb_classic_b']),
    capacity: 60,
    speedFactor: 0.85,
    purchasePrice: 150,
    monthlyRidershipCap: 3600,
    monthlyUpkeep: 4,
    tileRunningCost: 0.00014,
    lengthMetres: 9.7,
    decks: 2,
    axles: 2,
  }),
  // 倫敦寶: the Daimler Fleetlines China Motor Bus bought second-hand from London - the cheapest
  // double-decker going, but the oldest: slow and the dearest to keep running
  cmb_dms_double_decker: Object.freeze({
    id: 'cmb_dms_double_decker',
    company: 'cmb',
    era: 1980,
    skin: 'bus_cmb_dms',
    capacity: 65,
    speedFactor: 0.8,
    purchasePrice: 120,
    monthlyRidershipCap: 3900,
    monthlyUpkeep: 4.5,
    tileRunningCost: 0.00015,
    lengthMetres: 9.4,
    decks: 2,
    axles: 2,
  }),
  // 中巴佳牌: China Motor Bus's front-engined Guy Arab Vs (LX), the driver in a cab of his own beside the
  // engine - more seats than the 倫敦寶, but the slowest double-decker on the road
  cmb_guy_arab_double_decker: Object.freeze({
    id: 'cmb_guy_arab_double_decker',
    company: 'cmb',
    era: 1960,
    skin: 'bus_cmb_guy_arab',
    capacity: 70,
    speedFactor: 0.75,
    purchasePrice: 130,
    monthlyRidershipCap: 4200,
    monthlyUpkeep: 4.4,
    tileRunningCost: 0.00015,
    lengthMetres: 9.1,
    decks: 2,
    axles: 2,
  }),
  // 九巴巨龍 (熱狗): KMB's 11 m three-axle Dennis Dragon (S3N), Duple Metsec body, cream and red, no air-con, GK9754 on the 80
  // (bus-models-draft/dennis-dragon-kmb). It took the Leyland Olympian's place (Norton 2026-12-26); the id and figures stay for the saves
  kmb_cream_red_double_decker: Object.freeze({
    id: 'kmb_cream_red_double_decker',
    company: 'kmb',
    era: 1980,
    skin: 'bus_kmb_dragon',
    capacity: 80,
    speedFactor: 0.95,
    purchasePrice: 250,
    monthlyRidershipCap: 4800,
    monthlyUpkeep: 4,
    tileRunningCost: 0.00012,
    lengthMetres: 11.2,
    decks: 2,
    axles: 3,
  }),
  // the same Dennis Condor in DA16's white, drawn from the 3D model in place of the out-of-proportion hand art
  cmb_aircon_white: Object.freeze({
    id: 'cmb_aircon_white',
    company: 'cmb',
    era: 1990,
    skin: 'bus_cmb_dennis_condor_white',
    capacity: 75,
    speedFactor: 1.0,
    purchasePrice: 270,
    monthlyRidershipCap: 4500,
    monthlyUpkeep: 3.5,
    tileRunningCost: 0.00011,
    lengthMetres: 11.3,
    decks: 2,
    axles: 3,
  }),
  // the Dennis Condor (DA), China Motor Bus's first air-conditioned double-decker, drawn from the 3D model
  // (bus-models-draft/dennis-condor-da): it took the place of the two hand-drawn liveries, out of proportion
  cmb_aircon_cream: Object.freeze({
    id: 'cmb_aircon_cream',
    company: 'cmb',
    era: 1990,
    skin: 'bus_cmb_dennis_condor',
    capacity: 75,
    speedFactor: 1.0,
    purchasePrice: 270,
    monthlyRidershipCap: 4500,
    monthlyUpkeep: 3.5,
    tileRunningCost: 0.00011,
    lengthMetres: 11.3,
    decks: 2,
    axles: 3,
  }),
  // 城巴巨龍: Citybus's 12 m three-axle Dennis Dragons, Duple Metsec bodies (bus-models-draft/dennis-dragon-ctb):
  // a big, quick bus for a fair price. The id is from its first art, a Leyland Olympian: saved games name it
  ctb_olympian_double_decker: Object.freeze({
    id: 'ctb_olympian_double_decker',
    company: 'ctb',
    era: 1990,
    skin: 'bus_ctb_dragon',
    capacity: 80,
    speedFactor: 1.0,
    purchasePrice: 250,
    monthlyRidershipCap: 4800,
    monthlyUpkeep: 3.6,
    tileRunningCost: 0.00011,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // 龍運 Enviro500 MMC: Long Win's in orange, white and grey, UD 3393 (bus-models-draft/enviro500-mmc-hd, --livery lwb). It took the
  // hand-drawn Volvo Olympian's place (Norton 2026-12-26), with the figures of the Enviro500s; the id stays for the saves
  airport_express: Object.freeze({
    id: 'airport_express',
    company: 'lwb',
    era: 2010,
    skin: 'bus_lwb_e500',
    capacity: 85,
    speedFactor: 1.05,
    purchasePrice: 320,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // the newest: the most riders and quick, the dearest
  nwfb_modern_double_decker: Object.freeze({
    id: 'nwfb_modern_double_decker',
    company: 'nwfb',
    era: 2010,
    skin: 'bus_nwfb_modern',
    capacity: 85,
    speedFactor: 1.05,
    purchasePrice: 320,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // 城巴 Enviro500 MMC: Citybus's, in its yellow, red and blue (bus-models-draft/enviro500-mmc-hd, --livery ctb), the
  // street's Citybus too (bus_ctb_e500); as the NWFB's of its age
  ctb_e500_double_decker: Object.freeze({
    id: 'ctb_e500_double_decker',
    company: 'ctb',
    era: 2010,
    skin: 'bus_ctb_e500',
    capacity: 85,
    speedFactor: 1.05,
    purchasePrice: 320,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // 大嶼山巴士: New Lantao Bus's Enviro500 MMC in its lime and mint, the white chevrons (bus-models-draft/enviro500-mmc-hd,
  // --livery nlb, traced off VU 4736): the hills' bus - as many riders as the others of its age, a little slower
  nlb_e500_double_decker: Object.freeze({
    id: 'nlb_e500_double_decker',
    company: 'nlb',
    era: 2010,
    skin: 'bus_nlb_e500',
    capacity: 85,
    speedFactor: 1.0,
    purchasePrice: 310,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // 大嶼山巴士勝利二型: Lantao Bus's Leyland Victory II in red and yellow, LD7 (bus-models-draft/leyland-victory2,
  // --livery nlb) - the same bus as KMB's and CMB's, the same figures
  nlb_classic_double_decker: Object.freeze({
    id: 'nlb_classic_double_decker',
    company: 'nlb',
    era: 1970,
    skin: 'bus_nlb_classic',
    capacity: 60,
    speedFactor: 0.85,
    purchasePrice: 150,
    monthlyRidershipCap: 3600,
    monthlyUpkeep: 4,
    tileRunningCost: 0.00014,
    lengthMetres: 9.7,
    decks: 2,
    axles: 2,
  }),
  // 九巴倫敦寶: the ex-London Fleetlines Kowloon Motor Bus bought too, its 2D class (bus-models-draft/dms-fleetline,
  // --livery kmb) - the same bus as China Motor Bus's, the same figures
  kmb_dms_double_decker: Object.freeze({
    id: 'kmb_dms_double_decker',
    company: 'kmb',
    era: 1980,
    skin: 'bus_kmb_dms',
    capacity: 65,
    speedFactor: 0.8,
    purchasePrice: 120,
    monthlyRidershipCap: 3900,
    monthlyUpkeep: 4.5,
    tileRunningCost: 0.00015,
    lengthMetres: 9.4,
    decks: 2,
    axles: 2,
  }),
  // 西隧巴士970號: the white Dennis Condor in the green strip of the Western Harbour Crossing's route 970, DA37
  // (bus-models-draft/dennis-condor-da, --livery w970) - the same bus as the other two, the same figures
  cmb_aircon_970: Object.freeze({
    id: 'cmb_aircon_970',
    company: 'cmb',
    era: 1990,
    skin: 'bus_cmb_dennis_condor_970',
    capacity: 75,
    speedFactor: 1.0,
    purchasePrice: 270,
    monthlyRidershipCap: 4500,
    monthlyUpkeep: 3.5,
    tileRunningCost: 0.00011,
    lengthMetres: 11.3,
    decks: 2,
    axles: 3,
  }),
  // the Enviro500 MMC's other two liveries (Norton 2026-12-26: 所以有7個塗裝; bus-models-draft/enviro500-mmc-hd): each has the
  // figures of the Enviro500s already here. 九巴金色: KMB's gold over brown, TV 1089
  kmb_gold_e500_double_decker: Object.freeze({
    id: 'kmb_gold_e500_double_decker',
    company: 'kmb',
    era: 2010,
    skin: 'bus_kmb_gold_e500',
    capacity: 85,
    speedFactor: 1.0,
    purchasePrice: 280,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // 城巴機場快線: Citybus's Cityflyer in yellow and reds
  ctb_cityflyer_double_decker: Object.freeze({
    id: 'ctb_cityflyer_double_decker',
    company: 'ctb',
    era: 2010,
    skin: 'bus_ctb_cityflyer',
    capacity: 85,
    speedFactor: 1.05,
    purchasePrice: 320,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3,
    tileRunningCost: 0.0001,
    lengthMetres: 12,
    decks: 2,
    axles: 3,
  }),
  // the Trident ALX500's other three companies (Norton 2026-12-27: 四款都OK，入遊戲), with 城巴三叉戟's figures. 九巴: cheaper,
  // between its Dragon and its Enviro500
  kmb_trident_double_decker: Object.freeze({
    id: 'kmb_trident_double_decker',
    company: 'kmb',
    era: 1990,
    skin: 'bus_kmb_trident',
    capacity: 85,
    speedFactor: 1.0,
    purchasePrice: 260,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3.8,
    tileRunningCost: 0.00011,
    lengthMetres: 11.98,
    decks: 2,
    axles: 3,
  }),
  // 龍運: on the airport routes
  lwb_trident_double_decker: Object.freeze({
    id: 'lwb_trident_double_decker',
    company: 'lwb',
    era: 1990,
    skin: 'bus_lwb_trident',
    capacity: 85,
    speedFactor: 1.0,
    purchasePrice: 290,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3.8,
    tileRunningCost: 0.00011,
    lengthMetres: 11.98,
    decks: 2,
    axles: 3,
  }),
  // 新巴: in orange, white and green
  nwfb_trident_double_decker: Object.freeze({
    id: 'nwfb_trident_double_decker',
    company: 'nwfb',
    era: 1990,
    skin: 'bus_nwfb_trident',
    capacity: 85,
    speedFactor: 1.0,
    purchasePrice: 290,
    monthlyRidershipCap: 5100,
    monthlyUpkeep: 3.8,
    tileRunningCost: 0.00011,
    lengthMetres: 11.98,
    decks: 2,
    axles: 3,
  }),
});

// The buying list's groups (Norton 2026-12-26: 公司 / 年代): the companies in this order, an era its decade
const TRANSPORT_BUS_COMPANIES = Object.freeze(['kmb', 'ctb', 'nwfb', 'cmb', 'nlb', 'lwb']);

// A design's liveries: most have one; a design drawn in two (skins) runs both, each bus keeping its own.
function getTransportVehicleClassSkins(vehicleClass) {
  return Array.isArray(vehicleClass?.skins) && vehicleClass.skins.length ? vehicleClass.skins : [vehicleClass?.skin].filter(Boolean);
}

function getTransportVehicleSkin(vehicle) {
  const skins = getTransportVehicleClassSkins(getTransportVehicleClass(vehicle?.classId));
  if (skins.length <= 1) return skins[0] || null;
  let hash = 0;
  for (const ch of String(vehicle?.id || '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return skins[hash % skins.length];
}

function getTransportVehicleClassTopSpeed(vehicleClass) {
  return Math.round(TRANSPORT_BASE_SPEED_KMH * (Number(vehicleClass?.speedFactor) || 1));
}

// A month's running cost at the usual mileage (TRANSPORT_ESTIMATED_TILES_PER_MONTH), as the
// route planner estimates it.
function getTransportVehicleClassMonthlyRunningCost(vehicleClass) {
  return transportRoundMoney((Number(vehicleClass?.monthlyUpkeep) || 0)
    + (Number(vehicleClass?.tileRunningCost) || 0) * TRANSPORT_ESTIMATED_TILES_PER_MONTH);
}

// The riders a route's buses can carry in a month: each bus by its own design (a route may run
// more than one design), the route's design for a bus not yet out.
function getTransportRouteRidershipCapPerBus(route) {
  const vehicles = typeof getTransportRouteVehicles === 'function' ? getTransportRouteVehicles(route?.id) : [];
  const running = vehicles.filter((vehicle) => vehicle.status === 'active' || vehicle.status === 'broken_down');
  const counted = running.length ? running : vehicles;
  if (!counted.length) return getTransportVehicleClass(route?.vehicleClassId).monthlyRidershipCap;
  return counted.reduce((sum, vehicle) => sum + getTransportVehicleClass(vehicle.classId).monthlyRidershipCap, 0) / counted.length;
}
// §10/§12: mandatory periodic servicing and the lightweight breakdown model,
// timed on the display clock (one sky-day = one calendar month, see
// game-clock.js). Every four sky-days a working bus goes home for a
// three-hour service; a worn one (condition below the threshold) has a 3%
// chance per sky-day of breaking down, rolled hourly, and is off the road for
// two hours when it does. The service interval equals the old 120 calendar
// days exactly (120 x 48 displayed minutes), so legacy saves migrate 1:1.
const TRANSPORT_DISPLAY_MINUTES_PER_HOUR = 60;
const TRANSPORT_DISPLAY_MINUTES_PER_DAY = 24 * TRANSPORT_DISPLAY_MINUTES_PER_HOUR;
const TRANSPORT_SERVICE_INTERVAL_DISPLAY_DAYS = 4;
const TRANSPORT_SERVICE_INTERVAL_MINUTES = TRANSPORT_SERVICE_INTERVAL_DISPLAY_DAYS * TRANSPORT_DISPLAY_MINUTES_PER_DAY;
const TRANSPORT_SERVICE_DURATION_MINUTES = 180;
const TRANSPORT_CONDITION_DECAY_PER_MINUTE = 1 / (TRANSPORT_SERVICE_INTERVAL_MINUTES * 3);
const TRANSPORT_BREAKDOWN_CONDITION_THRESHOLD = 0.35;
const TRANSPORT_BREAKDOWN_CHANCE_PER_DAY = 0.03;
const TRANSPORT_BREAKDOWN_CHANCE_PER_HOUR = 1 - Math.pow(1 - TRANSPORT_BREAKDOWN_CHANCE_PER_DAY, 1 / 24);
const TRANSPORT_BREAKDOWN_DURATION_MINUTES = 120;
// Saves from before the display clock timed these in calendar days; a
// calendar day is 48 displayed minutes.
const TRANSPORT_LEGACY_MINUTES_PER_CALENDAR_DAY = 48;
// Resale value on Sell (§10): worn, aged vehicles fetch less than a fresh one.
const TRANSPORT_VEHICLE_RESALE_FACTOR = 0.5;
// §4/§16: v1's whole bankruptcy mechanic - after this many *consecutive*
// month-end settlements with company.cash below zero, every route is
// auto-suspended (running costs stop; the player sells vehicles or waits
// out the grace period next time). No company loan mechanic in v1.
const TRANSPORT_BANKRUPTCY_GRACE_MONTHS = 3;
// Movement uses the road traffic clock; these minutes are movement units for
// tile travel and dwell. Route headways are nominal estimates before signals.
// The map sprite renders the same saved progress used for boarding and fares.
//
// §12 boarding: fraction of a stop's catchment origin units that forms one
// sky-day's commuter pool. It accrues hour by hour following the road
// traffic's time-of-day curve (traffic-demand.js) - queues build toward the
// 08:30 and 18:00 peaks and are empty before dawn - and the pool is cleared
// once a day at TRANSPORT_STOP_POOL_RESET_HOUR so unserved riders do not
// stack into an unrealistic crowd. Vehicles reaching the stop subtract from
// the current pool. One sky-day is a whole calendar month of fares, so the
// share was raised from 0.15 to 0.75 (2026-10): at 0.15 a stop by 9,000
// residents queued ~245 riders a month and every bus ran ~1% full.
//
// Riders are counted from both ends of the commute: residents leave home
// (origin units, along the whole traffic curve) and workers and visitors head
// home again from their jobs and destinations (return units, weighted to the
// evening by TRANSPORT_RETURN_HOUR_BIAS), so stops in shopping and industrial
// streets have a queue too.
const TRANSPORT_STOP_DAILY_BOARDING_SHARE = 0.75;
// share of residents (origin) and of destination units (return) who ride
const TRANSPORT_RIDER_SHARE = 0.18;
const TRANSPORT_RETURN_HOUR_BIAS = Object.freeze([
  0.4, 0.4, 0.4, 0.4, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.5,
  0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 1, 1, 1, 0.4,
]);
const TRANSPORT_STOP_POOL_RESET_HOUR = 4;
// At signal 8 and above nothing runs, but the trips people meant to make pile up behind the
// signal (stop.stormBacklog). When it comes down most of them still want to travel and join
// the queues at once, and the next 04:00 clear is skipped if it falls within
// TRANSPORT_STORM_SURGE_HOLD_HOURS of that, so the crowd is still there to be carried. With a
// sky-day a whole month, a storm used to wipe out most of a month's riders.
const TRANSPORT_STORM_BACKLOG_KEEP = 0.7;
const TRANSPORT_STORM_SURGE_HOLD_HOURS = 12;
const TRANSPORT_STOP_WAITING_CAP = 9999;
// This epsilon keeps tile count strictly ahead of turn count even on a full
// 256x256 route, while still breaking equal-length ties in favour of fewer
// turns.
const TRANSPORT_ROUTE_TURN_COST = 0.000001;
const TRANSPORT_ROUTE_COLORS = Object.freeze([
  '#e53935', '#1e88e5', '#43a047', '#fb8c00',
  '#8e24aa', '#00897b', '#6d4c41', '#3949ab',
]);

const TRANSPORT_DESTINATION_UNITS = Object.freeze({
  primary_school: 70,
  secondary_school: 100,
  library: 45,
  community_college: 110,
  university: 180,
  hospital: 180,
  fire_station: 35,
  police_station: 35,
  legislative_council: 90,
  stock_exchange: 160,
  public_market: 90,
  community_centre: 40,
  park_small: 25,
  park_large: 80,
  park_flagship: 160,
  sports_ground_small: 55,
  sports_ground_large: 110,
  exhibition_center: 150,
  cultural_center: 120,
  space_museum: 100,
  buddha_statue: 90,
  heritage_temple: 55,
  grand_temple: 100,
  heritage_church: 55,
  indoor_coliseum: 170,
  murray_house: 60,
  ocean_park: 240,
  football_stadium: 220,
  airport: 260,
  container_port: 180,
  cruise_terminal: 220,
  walled_city_park: 160,
  wetland_park: 90,
  racecourse: 200,
  shun_tak_centre: 110,
  waterfront_hotel: 180,
  macau_terminal: 20,
  gateway_towers: 110,
  ocean_centre: 160,
  ocean_terminal: 60,
});

const GAME_EXPANSION_REGISTRY = Object.freeze({
  [TRANSPORT_EXPANSION_ID]: Object.freeze({
    id: TRANSPORT_EXPANSION_ID,
    schemaVersion: TRANSPORT_EXPANSION_SCHEMA_VERSION,
    // v1 ships inside the main application. A future store connector only
    // needs to replace this entitlement predicate; save and gameplay gates do
    // not need to change.
    isAvailable: () => true,
  }),
});

function createDefaultTransportExpansionState(enabled = false) {
  return {
    schemaVersion: TRANSPORT_EXPANSION_SCHEMA_VERSION,
    enabled: !!enabled,
    unlocked: false,
    unlockAnnounced: false,
    company: createDefaultTransportCompany(),
    nextStopId: 1,
    nextRouteId: 1,
    nextVehicleId: 1,
    stops: [],
    routes: [],
    vehicles: [],
    commissionedDepotIds: [],
    weatherSuspendedDaysThisMonth: 0,
    lastWeatherDayKey: '',
    lastSettledMonthIndex: -1,
    lastFinancials: createEmptyTransportFinancials(),
    financeHistory: [],
    monthsInDebt: 0,
  };
}

// Name/presidentName default to '' (not a hardcoded language) - the UI shows
// a localized placeholder via t() when empty, same pattern
// getTransportStopDisplayName already uses for unnamed stops.
function createDefaultTransportCompany() {
  return {
    name: '',
    presidentName: '',
    cash: 0,
    // Sub-dollar fare revenue accrues here until it crosses a whole dollar,
    // which then lands in `cash` - keeps per-dwell credits real-time without
    // losing fractions of the 萬-scale dollar to rounding.
    cashFraction: 0,
    foundedYear: 0,
    foundedMonth: 0,
  };
}

// `legacyScale`: a save from before the v0.6 unit correction (schema < 3), whose money may still be
// x10,000 (normalizeTransportLegacyScaleMoney). Never for a save written since: a company can now
// hold $100,000 and more (the metro), and that cash is real.
function normalizeTransportCompany(raw, legacyScale = false) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    name: String(source.name || '').slice(0, 60),
    presidentName: String(source.presidentName || '').slice(0, 40),
    // Unlike building/route money, company cash is allowed to go negative -
    // that's the bankruptcy signal in docs/transport-ttd-spec.md §4, not a bug.
    cash: legacyScale ? normalizeTransportLegacyScaleMoney(Number(source.cash) || 0, 100000) : Math.round(Number(source.cash) || 0),
    cashFraction: transportClamp(Number(source.cashFraction) || 0, 0, 0.999999),
    foundedYear: Math.max(0, Math.floor(Number(source.foundedYear) || 0)),
    foundedMonth: transportClamp(Math.floor(Number(source.foundedMonth) || 0), 0, 12),
  };
}

// Dev-branch saves written before the v0.6 unit correction stored company
// money x10,000 too large (the "real dollar" scale). Any magnitude beyond
// what the stylized economy can possibly produce is that old scale, so
// divide the exact factor back out - e.g. a legacy cash of -400,013 loads
// as -$40. Values in the plausible new-scale range pass through untouched.
function normalizeTransportLegacyScaleMoney(value, threshold) {
  const numeric = Math.round(Number(value) || 0);
  return Math.abs(numeric) > threshold ? Math.round(numeric / 10000) : numeric;
}

function createEmptyTransportFinancials() {
  return {
    revenue: 0,
    routeOperations: 0,
    depotUpkeep: 0,
    // the ferries' and piers' upkeep and running (ferry.js)
    ferryOperations: 0,
    // the trains' and stations' upkeep and running (metro.js)
    metroOperations: 0,
    // 鐵路加物業: the company's share of the rise in land value round its stations (metro.js)
    metroProperty: 0,
    // the trams' upkeep and running, and their stops' and track's (tram-lines.js)
    tramOperations: 0,
    // the light rail's cars', stations' and track's (light-rail-lines.js)
    lightRailOperations: 0,
    // paid in by the government (getTransportGovernmentSubsidy): 政府補貼 and the 兩蚊長者優惠
    operatingSubsidy: 0,
    elderlyFareSubsidy: 0,
    subsidy: 0,
    cost: 0,
    net: 0,
  };
}

// ── 政府補貼 (Norton 2026-10-31) ─────────────────────────────────────────────────────────────
// Under the 公共交通營運補貼 act the government pays the company this share of its running costs,
// a month in arrears: what it pays at a month-end is the share of the month before's costs, the
// same figure the council and the city's own books charge for the act that month - so the city's
// spending and the company's takings agree. The 兩蚊長者優惠 act's monthly cost goes to the company
// too: the government makes up the fares the elderly no longer pay.
const TRANSPORT_OPERATING_SUBSIDY_SHARE = 0.3;

function getTransportOperatingSubsidyDue() {
  if (typeof isTransportExpansionActive === 'function' && !isTransportExpansionActive()) return 0;
  const state = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  return Math.round(TRANSPORT_OPERATING_SUBSIDY_SHARE * Math.max(0, Number(state?.lastFinancials?.cost) || 0));
}

/** What the government pays the company at this month-end, by act. */
function getTransportGovernmentSubsidy() {
  const active = (id) => typeof isPolicyActive === 'function' && isPolicyActive(id);
  const operatingSubsidy = active('transportOperatingSubsidy') ? getTransportOperatingSubsidyDue() : 0;
  const elderlyFareSubsidy = active('elderlyTwoDollarFare') && typeof getCouncilPolicyEstimatedMonthlyCost === 'function'
    ? Math.round(getCouncilPolicyEstimatedMonthlyCost('elderlyTwoDollarFare')) : 0;
  return { operatingSubsidy, elderlyFareSubsidy, subsidy: operatingSubsidy + elderlyFareSubsidy };
}

function normalizeTransportFinanceHistory(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter((entry) => entry && typeof entry === 'object')
    .slice(-TRANSPORT_HISTORY_LIMIT)
    .map((entry) => {
      const financials = {
        ...createEmptyTransportFinancials(),
        ...Object.fromEntries(Object.entries(entry).map(([key, value]) => [key, Number(value) || 0])),
      };
      return {
        year: Math.max(0, Math.floor(Number(entry.year) || 0)),
        month: transportClamp(Math.floor(Number(entry.month) || 1), 1, 12),
        passengers: transportRoundMoney(entry.passengers),
        revenue: transportRoundMoney(financials.revenue),
        routeOperations: transportRoundMoney(financials.routeOperations),
        depotUpkeep: transportRoundMoney(financials.depotUpkeep),
        ferryOperations: transportRoundMoney(financials.ferryOperations),
        metroOperations: transportRoundMoney(financials.metroOperations),
        metroProperty: transportRoundMoney(financials.metroProperty),
        tramOperations: transportRoundMoney(financials.tramOperations),
        lightRailOperations: transportRoundMoney(financials.lightRailOperations),
        operatingSubsidy: transportRoundMoney(financials.operatingSubsidy),
        elderlyFareSubsidy: transportRoundMoney(financials.elderlyFareSubsidy),
        subsidy: transportRoundMoney(financials.subsidy),
        cost: transportRoundMoney(financials.cost),
        net: Math.round(Number(financials.net) || 0),
        closingCash: Math.round(Number(entry.closingCash) || 0),
      };
    });
}

let expansionState = {
  [TRANSPORT_EXPANSION_ID]: createDefaultTransportExpansionState(false),
};

const transportRuntime = {
  dirtyNetwork: true,
  dirtyStops: true,
  dirtyDemand: true,
  dirtyRouteIds: new Set(),
  revision: 0,
  routeRuntime: new Map(),
  buildingModeShare: new Map(),
  landValueBonus: new Map(),
  happinessBonus: 0,
  commercialDemandBonus: 0,
  industrialDemandBonus: 0,
  stopWaitingEstimate: new Map(),
  queueRevision: 0,
  summary: createEmptyTransportSummary(),
};

function createEmptyTransportSummary() {
  return {
    activeRoutes: 0,
    totalRoutes: 0,
    monthlyPassengers: 0,
    averageReliability: 0,
    residentialCoverage: 0,
    residentialReach: 0,
    serviceQuality: 0,
    connectedDepots: 0,
    fleetCapacity: 0,
    fleetAllocated: 0,
  };
}

function transportClamp(value, min, max) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return min;
  return Math.max(min, Math.min(max, numeric));
}

// Months are their real length (game-clock.js); the prorated month-to-date
// figures divide by the current month's day count, not a flat thirty.
function getTransportDaysInMonth() {
  if (typeof getDaysInMonth === 'function' && typeof city !== 'undefined') {
    return getDaysInMonth(city.month, city.year);
  }
  return 30;
}

function getTransportMonthDayFraction() {
  const days = getTransportDaysInMonth();
  const day = typeof city === 'undefined' ? days : Math.max(1, Number(city.day) || 1);
  return transportClamp(day / days, 1 / days, 1);
}

function transportRoundMoney(value) {
  return Math.max(0, Math.round(Number(value) || 0));
}

function normalizeTransportFare(value) {
  const clamped = transportClamp(value, TRANSPORT_FARE_MIN, TRANSPORT_FARE_MAX);
  return Math.round(clamped / TRANSPORT_FARE_STEP) * TRANSPORT_FARE_STEP;
}

function normalizeTransportColor(value, fallbackIndex = 0) {
  const text = String(value || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase();
  return TRANSPORT_ROUTE_COLORS[fallbackIndex % TRANSPORT_ROUTE_COLORS.length];
}

function getDefaultTransportRouteName(index) {
  const number = Math.max(1, Math.floor(Number(index) || 1));
  if (typeof t !== 'function') return `Bus ${number}`;
  const translated = t('transport.defaultRouteName', { number });
  return translated === 'transport.defaultRouteName' ? `Bus ${number}` : translated;
}

function normalizeTransportStop(raw, fallbackIndex) {
  if (!raw || typeof raw !== 'object') return null;
  const row = Math.floor(Number(raw.row));
  const col = Math.floor(Number(raw.col));
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  const id = String(raw.id || `stop-${fallbackIndex + 1}`).slice(0, 80);
  const stop = {
    id,
    row,
    col,
    name: String(raw.name || '').slice(0, 60),
    createdTick: Math.max(0, Math.floor(Number(raw.createdTick) || 0)),
    waitingPassengers: transportClamp(
      Math.floor(Number(raw.waitingPassengers) || 0), 0, TRANSPORT_STOP_WAITING_CAP,
    ),
    stormBacklog: transportClamp(Number(raw.stormBacklog) || 0, 0, TRANSPORT_STOP_WAITING_CAP),
  };
  // 區外站 (docs/region-transit-design.md): a stop off the map, through the exit at (row, col)
  const offMap = normalizeTransportOffMap(raw.offMap);
  if (offMap) stop.offMap = offMap;
  // Saves created before persistent queues existed have no queue value to
  // restore. Preserve that distinction as a non-enumerable migration marker;
  // it never leaks into save JSON and is removed after the initial seed.
  if (!Object.prototype.hasOwnProperty.call(raw, 'waitingPassengers')) {
    Object.defineProperty(stop, 'needsWaitingPassengerSeed', {
      value: true,
      writable: true,
      configurable: true,
      enumerable: false,
    });
  }
  return stop;
}

const TRANSPORT_OFF_MAP_SIDES = Object.freeze(['n', 'e', 's', 'w']);
function normalizeTransportOffMap(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const side = TRANSPORT_OFF_MAP_SIDES.includes(raw.side) ? raw.side : null;
  const destination = String(raw.destination || '').slice(0, 40);
  return side && destination ? { side, destination } : null;
}

function normalizeTransportStats(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    potentialPassengers: transportRoundMoney(source.potentialPassengers),
    monthlyPassengers: transportRoundMoney(source.monthlyPassengers),
    loadFactor: transportClamp(source.loadFactor, 0, 2),
    reliability: transportClamp(source.reliability, 0, 1),
    headwayMinutes: Math.max(0, Number(source.headwayMinutes) || 0),
    waitMinutes: Math.max(0, Number(source.waitMinutes) || 0),
    roundTripMinutes: Math.max(0, Number(source.roundTripMinutes) || 0),
    averageFareDistanceTiles: Math.max(0, Number(source.averageFareDistanceTiles) || 0),
    revenue: transportRoundMoney(source.revenue),
    cost: transportRoundMoney(source.cost),
    net: Math.round(Number(source.net) || 0),
    quality: transportClamp(source.quality, 0, 1),
    effectiveBuses: Math.max(0, Math.floor(Number(source.effectiveBuses) || 0)),
    // 區外交通: of the month's riders, those getting on or off at the 區外站
    offMapPassengers: transportRoundMoney(source.offMapPassengers),
  };
}

function normalizeTransportRoute(raw, fallbackIndex) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || `route-${fallbackIndex + 1}`).slice(0, 80);
  const stopIds = Array.from(new Set((Array.isArray(raw.stopIds) ? raw.stopIds : [])
    .map((value) => String(value || '').slice(0, 80))
    .filter(Boolean)));
  const history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((entry) => entry && typeof entry === 'object')
    .slice(-TRANSPORT_HISTORY_LIMIT)
    .map((entry) => ({
      year: Math.floor(Number(entry.year) || 0),
      month: transportClamp(Math.floor(Number(entry.month) || 1), 1, 12),
      passengers: transportRoundMoney(entry.passengers),
      revenue: transportRoundMoney(entry.revenue),
      cost: transportRoundMoney(entry.cost),
      net: Math.round(Number(entry.net) || 0),
      reliability: transportClamp(entry.reliability, 0, 1),
      offMapPassengers: transportRoundMoney(entry.offMapPassengers),
    }));
  const vehicleClassId = String(
    raw.vehicleClassId || raw.servicePlan?.vehicleClassId || 'standard_double_decker',
  ).slice(0, 80);
  return {
    id,
    name: String(raw.name || getDefaultTransportRouteName(fallbackIndex + 1)).slice(0, 60),
    color: normalizeTransportColor(raw.color, fallbackIndex),
    stopIds,
    // No `buses` field as of schema v2 - which (and how many) vehicles serve
    // a route is derived at runtime from vehicle.routeId (docs/transport-ttd-spec.md
    // §8.3), never stored on the route itself. A v1 blob's `raw.buses` is
    // read separately during migration (migrateTransportRoutesToVehicles),
    // not here.
    fare: normalizeTransportFare(raw.fare ?? TRANSPORT_DEFAULT_FARE),
    status: raw.status === 'suspended' ? 'suspended' : 'active',
    // §3 restore: opt-in - when true, a vehicle also boards/alights at any
    // other present bus stop its path happens to pass, not only the stops
    // the player explicitly added to stopIds.
    pickupPassthroughStops: raw.pickupPassthroughStops === true,
    // 循環線 (Norton 2026-12-15): from the last stop on round to the first, never back the way it
    // came - only with three stops or more and no 區外站 (isTransportRouteCircular)
    ...(raw.circular === true ? { circular: true } : {}),
    vehicleClassId,
    servicePlan: {
      ...(raw.servicePlan && typeof raw.servicePlan === 'object' && !Array.isArray(raw.servicePlan)
        ? raw.servicePlan
        : {}),
      mode: String(raw.servicePlan?.mode || 'pooled').slice(0, 40),
      vehicleClassId,
    },
    lastStats: normalizeTransportStats(raw.lastStats),
    history,
    // §12 real per-vehicle accrual, month-to-date - reset to 0 by
    // settleTransportMonth. Revenue is credited to company.cash the instant
    // a rider alights (dwellTransportVehicleAtStop), not batched here; these
    // fields exist purely for live route.lastStats/history reporting.
    monthToDatePassengers: transportRoundMoney(raw.monthToDatePassengers),
    monthToDateRevenue: transportRoundMoney(raw.monthToDateRevenue),
    monthToDatePassengerTiles: Math.max(0, Number(raw.monthToDatePassengerTiles) || 0),
    monthToDateOffMapPassengers: transportRoundMoney(raw.monthToDateOffMapPassengers),
  };
}

const TRANSPORT_VEHICLE_STATUSES = Object.freeze(new Set([
  'active', 'depot', 'servicing', 'broken_down', 'delivering_to_depot', 'returning_for_service',
]));

function normalizeTransportLegacyDayMinutes(minutes, legacyDays) {
  const numericMinutes = Number(minutes);
  if (Number.isFinite(numericMinutes)) return Math.max(0, numericMinutes);
  const numericDays = Number(legacyDays);
  return Number.isFinite(numericDays)
    ? Math.max(0, Math.floor(numericDays)) * TRANSPORT_LEGACY_MINUTES_PER_CALENDAR_DAY
    : 0;
}

function normalizeTransportVehicle(raw, legacyScale = false) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').slice(0, 80);
  if (!id) return null;
  return {
    id,
    classId: String(raw.classId || TRANSPORT_DEFAULT_VEHICLE_CLASS_ID).slice(0, 80),
    routeId: raw.routeId ? String(raw.routeId).slice(0, 80) : null,
    depotId: raw.depotId ? String(raw.depotId).slice(0, 80) : null,
    orderIndex: Math.max(0, Math.floor(Number(raw.orderIndex) || 0)),
    progress: transportClamp(raw.progress, 0, 1),
    ageMonths: Math.max(0, Math.floor(Number(raw.ageMonths) || 0)),
    odometerTiles: Math.max(0, Math.floor(Number(raw.odometerTiles) || 0)),
    condition: transportClamp(raw.condition ?? 1, 0, 1),
    // Timed in displayed minutes. Saves from before the display clock stored
    // calendar days in the *DaysRemaining / daysSinceService fields; those
    // convert at 48 minutes per day so a bus mid-service picks up where it was.
    minutesSinceService: normalizeTransportLegacyDayMinutes(raw.minutesSinceService, raw.daysSinceService),
    status: TRANSPORT_VEHICLE_STATUSES.has(raw.status) ? raw.status : 'depot',
    // Counts down status: 'servicing' / 'broken_down' respectively; 0 when neither.
    serviceMinutesRemaining: normalizeTransportLegacyDayMinutes(raw.serviceMinutesRemaining, raw.serviceDaysRemaining),
    brokenMinutesRemaining: normalizeTransportLegacyDayMinutes(raw.brokenMinutesRemaining, raw.brokenDaysRemaining),
    // Time left standing at the current stop before pulling away.
    dwellMinutesRemaining: Math.max(0, Number(raw.dwellMinutesRemaining) || 0),
    // Riders boarded this calendar month, capped by the class's
    // monthlyRidershipCap in dwellTransportVehicleAtStop; reset at settlement.
    boardingsThisMonth: Math.max(0, Math.floor(Number(raw.boardingsThisMonth) || 0)),
    purchasePrice: Math.max(0, legacyScale ? normalizeTransportLegacyScaleMoney(raw.purchasePrice, 10000) : Math.round(Number(raw.purchasePrice) || 0)),
    passengersAboard: Math.max(0, Math.floor(Number(raw.passengersAboard) || 0)),
    // Aggregate distance already travelled by everyone currently aboard.
    // Adding passengers does not alter the balance; movement adds
    // passengersAboard x tiles, and alighting removes their proportional
    // share. This gives distance fares without storing one record per rider.
    passengerDistanceTiles: Math.max(0, Number(raw.passengerDistanceTiles) || 0),
    lastFareDistanceTiles: Math.max(0, Number(raw.lastFareDistanceTiles) || 0),
    // Set at each dwell to that dwell's alighting revenue (not a running
    // total) - a transient "just collected $X" figure for the vehicle
    // inspector, §6/§12.
    tripRevenueAccrued: Math.max(0, Number(raw.tripRevenueAccrued) || 0),
    // Increments once per dwell (whether or not it earned revenue) so a
    // renderer can detect "a new dwell just happened" even when two
    // consecutive dwells happen to accrue the identical dollar amount.
    tripRevenueSerial: Math.max(0, Math.floor(Number(raw.tripRevenueSerial) || 0)),
    // Tiles driven this calendar month - feeds tileRunningCost at
    // settleTransportMonth, then resets to 0. Distinct from odometerTiles
    // (lifetime, never resets).
    tilesThisMonth: Math.max(0, Math.floor(Number(raw.tilesThisMonth) || 0)),
  };
}

// v1 -> v2: a route's old `buses` count becomes that many real, free
// ("grandfathered") vehicles assigned to it - the player already "paid" for
// them conceptually under the old model (docs/transport-ttd-spec.md §8.4).
// `rawRoutes` must be the *unnormalized* source routes (normalizeTransportRoute
// no longer keeps `buses`), matched by array position to `normalizedRoutes`.
function migrateTransportRoutesToVehicles(rawRoutes, normalizedRoutes, startVehicleId) {
  const vehicles = [];
  let nextVehicleId = Math.max(1, Math.floor(Number(startVehicleId) || 1));
  const allDepotIds = typeof buildingData === 'undefined'
    ? []
    : Object.keys(buildingData).filter((id) => buildingData[id]?.type === 'bus_depot');
  const connectedDepotIds = typeof isTransportDepotConnected === 'function'
    ? allDepotIds.filter((id) => isTransportDepotConnected(id, buildingData[id]))
    : [];
  // Prefer connected depots so a grandfathered fleet starts road-usable; if
  // none are connected (yet), still grandfather the vehicles rather than
  // silently deleting the player's fleet - they just start parked/inactive
  // until a depot is reconnected.
  const pool = connectedDepotIds.length > 0 ? connectedDepotIds : allDepotIds;
  let depotCursor = 0;

  normalizedRoutes.forEach((route, index) => {
    const rawBusCount = Math.round(transportClamp(
      rawRoutes?.[index]?.buses, 0, TRANSPORT_LEGACY_ROUTE_BUS_MAX,
    ));
    for (let i = 0; i < rawBusCount; i++) {
      const depotId = pool.length > 0 ? pool[depotCursor % pool.length] : null;
      depotCursor++;
      const vehicle = normalizeTransportVehicle({
        id: `bus-${nextVehicleId++}`,
        classId: route.vehicleClassId,
        routeId: route.id,
        depotId,
        status: depotId ? 'active' : 'depot',
        condition: 1,
        purchasePrice: 0, // grandfathered, not a real purchase - see §8.4
      });
      if (vehicle) vehicles.push(vehicle);
    }
  });
  return { vehicles, nextVehicleId };
}

function normalizeTransportExpansionState(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const defaults = createDefaultTransportExpansionState(false);
  const sourceVersion = Math.max(1, Math.floor(Number(source.schemaVersion) || 1));
  const stops = (Array.isArray(source.stops) ? source.stops : [])
    .map(normalizeTransportStop)
    .filter(Boolean);
  const stopIds = new Set(stops.map((stop) => stop.id));
  const routes = (Array.isArray(source.routes) ? source.routes : [])
    .map(normalizeTransportRoute)
    .filter(Boolean)
    .map((route) => ({
      ...route,
      stopIds: route.stopIds.filter((id) => stopIds.has(id)),
    }));

  let vehicles = (Array.isArray(source.vehicles) ? source.vehicles : [])
    .map((vehicle) => normalizeTransportVehicle(vehicle, sourceVersion < 3))
    .filter(Boolean);
  let nextVehicleId = Math.max(1, Math.floor(Number(source.nextVehicleId) || vehicles.length + 1));
  let company = normalizeTransportCompany(source.company, sourceVersion < 3);

  // v1 -> v2: synthesize vehicles from each route's old `buses` count, and
  // carry forward whatever startup credit was left as the new company's
  // opening cash - see docs/transport-ttd-spec.md §8.4. One-way; a v2 save is
  // never read by pre-migration code.
  if (sourceVersion < 2) {
    const migrated = migrateTransportRoutesToVehicles(
      Array.isArray(source.routes) ? source.routes : [], routes, nextVehicleId,
    );
    vehicles = migrated.vehicles;
    nextVehicleId = migrated.nextVehicleId;
    company = {
      ...company,
      cash: transportRoundMoney(source.startupCreditRemaining),
    };
  }

  // v2 -> v3: the original $600 founding grant was lower than the mandatory
  // $4,000 depot cost. Credit the $5,400 correction exactly once to companies
  // that had already been founded; unfounded saves receive the full new grant
  // normally when they unlock. The schema bump makes this migration idempotent.
  if (sourceVersion < 3 && company.foundedYear > 0) {
    company = {
      ...company,
      cash: Math.round(
        company.cash + TRANSPORT_STARTUP_CAPITAL - TRANSPORT_LEGACY_STARTUP_CAPITAL,
      ),
    };
  }

  let financeHistory = normalizeTransportFinanceHistory(source.financeHistory);
  const ferry = typeof normalizeFerryState === 'function' ? normalizeFerryState(source.ferry) : source.ferry;
  const metro = typeof normalizeMetroState === 'function' ? normalizeMetroState(source.metro) : source.metro;
  const tram = typeof normalizeTramState === 'function' ? normalizeTramState(source.tram) : source.tram;
  const lightRail = typeof normalizeLightRailState === 'function' ? normalizeLightRailState(source.lightRail) : source.lightRail;
  if (sourceVersion < 4) {
    financeHistory = shiftTransportHistoryMonthBack(financeHistory);
    routes.forEach((route) => { route.history = shiftTransportHistoryMonthBack(route.history); });
    (ferry?.routes || []).forEach((route) => { route.history = shiftTransportHistoryMonthBack(route.history); });
  }

  return {
    ...defaults,
    schemaVersion: TRANSPORT_EXPANSION_SCHEMA_VERSION,
    enabled: source.enabled === true,
    unlocked: source.unlocked === true,
    unlockAnnounced: source.unlockAnnounced === true,
    company,
    nextStopId: Math.max(1, Math.floor(Number(source.nextStopId) || stops.length + 1)),
    nextRouteId: Math.max(1, Math.floor(Number(source.nextRouteId) || routes.length + 1)),
    nextVehicleId,
    stops,
    routes,
    vehicles,
    // 渡海小輪 (ferry.js): its piers, routes and ferries, in the same company
    ferry,
    // 地鐵 (metro.js): its stations, lines and trains
    metro,
    // 電車 (tram.js): its track
    tram,
    // 輕鐵 (light-rail.js): its track
    lightRail,
    commissionedDepotIds: Array.from(new Set(
      (Array.isArray(source.commissionedDepotIds) ? source.commissionedDepotIds : [])
        .map((id) => String(id || '').slice(0, 80))
        .filter(Boolean),
    )),
    weatherSuspendedDaysThisMonth: transportClamp(
      Math.floor(Number(source.weatherSuspendedDaysThisMonth) || 0), 0, 30,
    ),
    lastWeatherDayKey: String(source.lastWeatherDayKey || '').slice(0, 40),
    lastSettledMonthIndex: Number.isFinite(Number(source.lastSettledMonthIndex))
      ? Math.floor(Number(source.lastSettledMonthIndex))
      : -1,
    lastFinancials: {
      ...createEmptyTransportFinancials(),
      ...(source.lastFinancials && typeof source.lastFinancials === 'object'
        ? Object.fromEntries(Object.entries(source.lastFinancials).map(([key, value]) => [key, Number(value) || 0]))
        : {}),
    },
    financeHistory,
    monthsInDebt: Math.max(0, Math.floor(Number(source.monthsInDebt) || 0)),
    // the hour a storm's backlog last joined the queues, until the next 04:00 clear
    stormSurgeHour: normalizeTransportStormSurgeHour(source.stormSurgeHour),
  };
}

function normalizeTransportStormSurgeHour(value) {
  const hour = Number(value);
  return value !== null && Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : null;
}

// Whether the 04:00 clear goes ahead, given the hour a storm's riders were last let
// loose (null when none since the last clear). Clears the mark either way.
function shouldClearTransportPoolAfterStorm(holder, hour) {
  const surge = holder.stormSurgeHour;
  holder.stormSurgeHour = null;
  if (surge === null || surge === undefined) return true;
  return ((hour - surge + 24) % 24) >= TRANSPORT_STORM_SURGE_HOLD_HOURS;
}

function getTransportExpansionState() {
  if (!expansionState[TRANSPORT_EXPANSION_ID]) {
    expansionState[TRANSPORT_EXPANSION_ID] = createDefaultTransportExpansionState(false);
  }
  return expansionState[TRANSPORT_EXPANSION_ID];
}

function isExpansionAvailable(id) {
  const entry = GAME_EXPANSION_REGISTRY[id];
  return !!entry && entry.isAvailable() === true;
}

function isExpansionEnabled(id) {
  if (!isExpansionAvailable(id)) return false;
  return expansionState[id]?.enabled === true;
}

function isTransportExpansionActive() {
  const state = getTransportExpansionState();
  return isExpansionEnabled(TRANSPORT_EXPANSION_ID) && state.unlocked === true;
}

function isTransportOperational() {
  return isTransportExpansionActive() && getTransportExpansionState().routes.length > 0;
}

function resetExpansionState(options = {}) {
  expansionState = {
    [TRANSPORT_EXPANSION_ID]: createDefaultTransportExpansionState(options.transportEnabled === true),
  };
  resetTransportRuntime();
  if (typeof resetTransportUiForCityChange === 'function') resetTransportUiForCityChange();
}

function resetTransportRuntime() {
  transportRuntime.dirtyNetwork = true;
  transportRuntime.dirtyStops = true;
  transportRuntime.dirtyDemand = true;
  transportRuntime.dirtyRouteIds.clear();
  transportRuntime.revision++;
  transportRuntime.routeRuntime.clear();
  transportRuntime.buildingModeShare.clear();
  transportRuntime.landValueBonus.clear();
  transportRuntime.happinessBonus = 0;
  transportRuntime.commercialDemandBonus = 0;
  transportRuntime.industrialDemandBonus = 0;
  transportRuntime.stopWaitingEstimate.clear();
  transportRuntime.queueRevision++;
  transportRuntime.summary = createEmptyTransportSummary();
  if (typeof invalidateTransportVisuals === 'function') {
    invalidateTransportVisuals(typeof activeScene === 'undefined' ? null : activeScene, true);
  }
}

function getExpansionSaveState() {
  const state = getTransportExpansionState();
  // Derived paths, coverage maps and live vehicle positions intentionally do
  // not exist in the persistent object.
  return {
    [TRANSPORT_EXPANSION_ID]: JSON.parse(JSON.stringify(state)),
  };
}

function restoreExpansionState(rawExpansions) {
  expansionState = {
    [TRANSPORT_EXPANSION_ID]: normalizeTransportExpansionState(rawExpansions?.transport),
  };
  resetTransportRuntime();
  syncTransportStops();
  // stations named after their place (transit-station-names.js)
  if (typeof syncTransitStationNames === 'function') syncTransitStationNames(true);
  updateTransportUnlockState({ notify: false });
  seedLegacyTransportWaitingQueues();
  if (typeof resetTransportUiForCityChange === 'function') resetTransportUiForCityChange();
}

function updateTransportUnlockState(options = {}) {
  const state = getTransportExpansionState();
  if (!state.enabled || !isExpansionAvailable(TRANSPORT_EXPANSION_ID)) return false;
  const population = Number(typeof city === 'undefined' ? 0 : city.population) || 0;
  if (state.unlocked || population < TRANSPORT_EXPANSION_UNLOCK_POPULATION) return state.unlocked;
  state.unlocked = true;
  // Founding grant: the company's one and only transfer from the city -
  // see docs/transport-ttd-spec.md §4. `foundedYear === 0` means "not founded
  // yet" (createDefaultTransportCompany's sentinel), so this only fires
  // once, even if population dips and re-crosses the threshold somehow.
  if (state.company.foundedYear === 0) {
    state.company.cash = TRANSPORT_STARTUP_CAPITAL;
    state.company.foundedYear = typeof city === 'undefined' ? 1900 : city.year;
    state.company.foundedMonth = typeof city === 'undefined' ? 1 : city.month;
  }
  if (!state.unlockAnnounced && options.notify !== false) {
    state.unlockAnnounced = true;
    if (typeof showToast === 'function') showToast(t('transport.toast.unlocked'), 'info');
  }
  markTransportDemandDirty();
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
  return true;
}

function setExpansionEnabled(id, enabled, options = {}) {
  if (id !== TRANSPORT_EXPANSION_ID || !isExpansionAvailable(id)) return false;
  const state = getTransportExpansionState();
  state.enabled = !!enabled;
  updateTransportUnlockState({ notify: options.notify !== false });
  resetTransportRuntime();
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
  if (typeof updateSettingsMenu === 'function') updateSettingsMenu();
  if (typeof queueCityChangeAutosave === 'function' && options.autosave !== false) {
    queueCityChangeAutosave();
  }
  return state.enabled;
}

// The ONLY construction spender for transport infrastructure (stop pairing,
// depot buildings, vehicle purchases). While the expansion isn't active yet,
// it's ordinary city spending (a city can have bus stops long before anyone
// unlocks the company). Once active, it draws *exclusively* from
// company.cash - no fallback to city.budget, ever. See docs/transport-ttd-spec.md
// §4: "Company cannot spend city.budget, and the city cannot spend
// company.cash."
function getTransportConstructionFunds() {
  return isTransportExpansionActive()
    ? { payer: 'company', balance: getTransportExpansionState().company.cash }
    : { payer: 'city', balance: city.budget };
}

function spendTransportConstruction(amount) {
  const cost = Math.max(0, Math.round(Number(amount) || 0));
  if (getTransportConstructionFunds().payer === 'city') {
    return typeof spendBudget === 'function' ? spendBudget(cost) : false;
  }
  const state = getTransportExpansionState();
  if (state.company.cash < cost) return false;
  state.company.cash = Math.round(state.company.cash - cost);
  if (typeof refreshTransportUi === 'function') refreshTransportUi();
  return true;
}

function getTransportStopKey(row, col) {
  return `${Math.floor(Number(row))}:${Math.floor(Number(col))}`;
}

function syncTransportStops() {
  const state = getTransportExpansionState();
  // (a 區外站 shares its edge tile with no bus stop: it is not one)
  const byLocation = new Map(state.stops.filter((stop) => !stop.offMap)
    .map((stop) => [getTransportStopKey(stop.row, stop.col), stop]));
  if (typeof busStopMap !== 'undefined' && busStopMap instanceof Map) {
    // busStopMap keys are already "row:col", the same shape getTransportStopKey produces.
    busStopMap.forEach((sides, key) => {
      if (!Array.isArray(sides) || sides.length === 0 || byLocation.has(key)) return;
      const [row, col] = key.split(':').map(Number);
      const stop = {
        id: `stop-${state.nextStopId++}`,
        row,
        col,
        name: '',
        createdTick: Math.max(0, Number(typeof city === 'undefined' ? 0 : city.tick) || 0),
        waitingPassengers: 0,
      };
      state.stops.push(stop);
      byLocation.set(key, stop);
    });
  }
  transportRuntime.dirtyStops = false;
  return state.stops;
}

function getTransportStopById(id) {
  if (transportRuntime.dirtyStops) syncTransportStops();
  return getTransportExpansionState().stops.find((stop) => stop.id === id) ?? null;
}

function getTransportStopAt(row, col, options = {}) {
  if (transportRuntime.dirtyStops) syncTransportStops();
  const stop = getTransportExpansionState().stops.find((entry) => (
    !entry.offMap && entry.row === row && entry.col === col
  )) ?? null;
  if (!stop || options.presentOnly !== true) return stop;
  return isTransportStopPresent(stop) ? stop : null;
}

function isTransportStopPresent(stop) {
  if (!stop) return false;
  // a 區外站 stands while its road still leaves the map
  if (stop.offMap) return getTransportOffMapStopTiles(stop).length > 0;
  const sides = typeof getBusStopSides === 'function' ? getBusStopSides(stop.row, stop.col) : null;
  return Array.isArray(sides) && sides.length > 0;
}

// §15 auto-naming: a stop with no player-chosen name is labelled after its
// district (a nearby district sign, a real locality, or a seeded district
// for fictional terrain, per city-districts.js). Fictional names add a compass
// direction picked from the stop's real position relative to that district's
// centre, "碼頭" only when the stop is actually near water, and the other
// templates picked deterministically (per stop.id, stable across reloads)
// from what's left. Nothing here is stored - it's recomputed every call, so
// a stop's default name tracks its district live until the player renames it.
function getTransportStopAutoName(stop) {
  if (!stop || typeof getDistrictNameForTile !== 'function') return null;
  const district = getDistrictNameForTile(stop.row, stop.col);
  if (!district) return null;
  // Real localities already have a real name; do not invent a "New Town" or
  // "Plaza" on top of it. Custom names and player district signs still win.
  if (district.sourceId?.startsWith('real:')) return { zh: district.zhRoot, en: district.en };
  const random = typeof createRandom === 'function' ? createRandom(`transport-stop-name:${stop.id}`) : Math.random;

  const dRow = stop.row - district.center.row;
  const dCol = stop.col - district.center.col;
  let directionZh;
  let directionEn;
  if (dRow === 0 && dCol === 0) {
    const options = [['北', 'North'], ['南', 'South'], ['東', 'East'], ['西', 'West']];
    [directionZh, directionEn] = options[Math.floor(random() * options.length)];
  } else if (Math.abs(dRow) >= Math.abs(dCol)) {
    [directionZh, directionEn] = dRow < 0 ? ['北', 'North'] : ['南', 'South'];
  } else {
    [directionZh, directionEn] = dCol < 0 ? ['西', 'West'] : ['東', 'East'];
  }

  const nearWater = typeof isNearWaterfront === 'function'
    && isNearWaterfront(stop.row, stop.col, TRANSPORT_STOP_PIER_WATERFRONT_RADIUS);
  const templates = [
    { zh: directionZh, en: ` ${directionEn}` },
    { zh: '市中心', en: ' Town Centre' },
    { zh: '新城', en: ' New Town' },
    { zh: '廣場', en: ' Plaza' },
    { zh: '花園', en: ' Garden' },
  ];
  if (nearWater) templates.push({ zh: '碼頭', en: ' Pier' });
  const template = templates[Math.floor(random() * templates.length)];

  return {
    zh: `${district.zhRoot}${template.zh}`,
    en: `${district.en}${template.en}`,
  };
}

function getTransportStopDisplayName(stop, index = 0) {
  if (stop?.offMap) {
    const place = typeof getRegionDestinationName === 'function' ? getRegionDestinationName(stop.offMap.destination) : stop.offMap.destination;
    return typeof t === 'function' ? t('transport.offMap.stopName', { place }) : `To ${place}`;
  }
  if (stop?.name) return stop.name;
  const auto = getTransportStopAutoName(stop);
  if (auto) {
    const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'en';
    return language === 'en' ? auto.en : auto.zh;
  }
  return `${typeof t === 'function' ? t('transport.stop') : 'Stop'} ${index + 1}`;
}

function renameTransportStop(stopId, name) {
  const stop = getTransportStopById(stopId);
  if (!stop) return false;
  stop.name = String(name || '').trim().slice(0, 60);
  return true;
}

function listTransportStopSites(options = {}) {
  if (transportRuntime.dirtyStops) syncTransportStops();
  return getTransportExpansionState().stops.filter((stop) => {
    if (stop.offMap) return false; // not a bus stop on the map
    if (options.presentOnly === false) return true;
    return isTransportStopPresent(stop);
  });
}

function isTransportStopPaired(stop) {
  if (!stop) return false;
  const sides = typeof getBusStopSides === 'function' ? getBusStopSides(stop.row, stop.col) : null;
  const eligible = typeof getBusStopEligibleSides === 'function'
    ? getBusStopEligibleSides(stop.row, stop.col)
    : null;
  return Array.isArray(eligible)
    && eligible.length === 2
    && Array.isArray(sides)
    && eligible.every((side) => sides.includes(side));
}

function getTransportStopPairingCost(stopIds) {
  return Array.from(new Set(stopIds || [])).reduce((sum, id) => {
    const stop = getTransportStopById(id);
    if (!stop || stop.offMap) return sum;
    const sides = typeof getBusStopSides === 'function' ? getBusStopSides(stop.row, stop.col) : null;
    const eligible = typeof getBusStopEligibleSides === 'function'
      ? getBusStopEligibleSides(stop.row, stop.col)
      : null;
    if (!Array.isArray(eligible)) return sum;
    const missing = eligible.filter((side) => !Array.isArray(sides) || !sides.includes(side)).length;
    return sum + missing * (typeof COST_BUS_STOP === 'number' ? COST_BUS_STOP : 20);
  }, 0);
}

function ensureTransportStopPairs(stopIds, scene = (typeof activeScene === 'undefined' ? null : activeScene)) {
  // a 區外站 has no shelters to pair
  const uniqueIds = Array.from(new Set(stopIds || [])).filter((id) => !getTransportStopById(id)?.offMap);
  const stops = uniqueIds.map(getTransportStopById).filter(Boolean);
  if (stops.length !== uniqueIds.length) return false;
  if (stops.some((stop) => !isTransportStopPresent(stop))) return false;
  const eligibleSides = stops.map((stop) => (
    typeof getBusStopEligibleSides === 'function'
      ? getBusStopEligibleSides(stop.row, stop.col)
      : null
  ));
  if (eligibleSides.some((eligible) => !Array.isArray(eligible) || eligible.length !== 2)) return false;
  const totalCost = getTransportStopPairingCost(uniqueIds);
  if (totalCost > 0 && !spendTransportConstruction(totalCost)) return false;
  for (let index = 0; index < stops.length; index++) {
    const stop = stops[index];
    const eligible = eligibleSides[index];
    if (typeof setBusStopSides === 'function') setBusStopSides(stop.row, stop.col, Array.from(eligible));
    if (typeof refreshBusStopSpriteAt === 'function') refreshBusStopSpriteAt(scene, stop.row, stop.col);
  }
  markTransportStopsDirty(stops);
  return true;
}

// ── 區外站 (docs/region-transit-design.md) ───────────────────────────────────
// A route may end at one stop off the map: buses leave through a region connection's edge road,
// run the off-map leg out and back while out of sight, and return. The stop sits on the exit tile
// it was picked at; a dual carriageway's lanes are its other tiles, so a bus can leave on one lane
// and come back on the other.

const TRANSPORT_OFF_MAP_FADE_TILES = 2;

function getTransportOffMapStopTiles(stop) {
  if (!stop?.offMap) return [];
  return typeof getRegionTransitExitTiles === 'function'
    ? getRegionTransitExitTiles(stop.row, stop.col, stop.offMap.side)
    : [];
}

function isTransportStopOnTile(stop, tile) {
  if (!stop || !tile) return false;
  if (!stop.offMap) return stop.row === tile.row && stop.col === tile.col;
  return getTransportOffMapStopTiles(stop).some((entry) => entry.row === tile.row && entry.col === tile.col);
}

// the off-map leg one way, in tiles (12-60, from the destination's distance)
function getTransportOffMapLegTiles(stop) {
  if (!stop?.offMap) return 0;
  const destination = typeof getRegionDestination === 'function'
    ? getRegionDestination(stop.offMap.side, stop.offMap.destination) : null;
  return typeof getRegionTransitLegTiles === 'function' ? getRegionTransitLegTiles(destination?.km ?? 0) : 12;
}

function getTransportRouteOffMapStop(route) {
  if (!route?.stopIds?.length) return null;
  const ends = [route.stopIds[0], route.stopIds[route.stopIds.length - 1]].map(getTransportStopById);
  return ends.find((stop) => stop?.offMap) ?? null;
}

// The 區外站 for an exit and a destination: one per pair, shared by every route that uses it.
function getOrCreateTransportOffMapStop({ row, col, side, destination } = {}) {
  const offMap = normalizeTransportOffMap({ side, destination });
  if (!offMap || !Number.isFinite(Number(row)) || !Number.isFinite(Number(col))) return null;
  const state = getTransportExpansionState();
  const tiles = typeof getRegionTransitExitTiles === 'function' ? getRegionTransitExitTiles(row, col, side) : [];
  const existing = state.stops.find((stop) => stop.offMap
    && stop.offMap.side === offMap.side && stop.offMap.destination === offMap.destination
    && tiles.some((tile) => tile.row === stop.row && tile.col === stop.col));
  if (existing) return existing;
  const stop = {
    id: `stop-${state.nextStopId++}`,
    row: Math.floor(Number(row)),
    col: Math.floor(Number(col)),
    name: '',
    createdTick: Math.max(0, Number(typeof city === 'undefined' ? 0 : city.tick) || 0),
    waitingPassengers: 0,
    stormBacklog: 0,
    offMap,
  };
  state.stops.push(stop);
  return stop;
}

// 區外站 no route uses any more go (they are not on the map to see)
function pruneTransportOffMapStops() {
  const state = getTransportExpansionState();
  const used = new Set(state.routes.flatMap((route) => route.stopIds));
  for (let index = state.stops.length - 1; index >= 0; index--) {
    if (state.stops[index].offMap && !used.has(state.stops[index].id)) state.stops.splice(index, 1);
  }
}

// Riders at a 區外站, in the units every stop's catchment counts (getTransportStopCatchmentUnits):
// - getting off: a share (more to a district with more jobs) of all trips along its routes, so
//   its draw beside the route's other stops comes to that share;
// - the evening back: those same residents coming home;
// - the morning in: outsiders riding to the jobs and sights along the routes.
function getTransportOffMapStopUnits(stop) {
  const shares = typeof getRegionTransitRiderShares === 'function'
    ? getRegionTransitRiderShares(stop.offMap.destination) : { out: 0.25, in: 0.15 };
  const state = getTransportExpansionState();
  const along = new Map();
  for (const route of state.routes) {
    if (route.status === 'suspended' || !route.stopIds.includes(stop.id)) continue;
    for (const id of route.stopIds) {
      const other = getTransportStopById(id);
      if (other && !other.offMap) along.set(other.id, other);
    }
  }
  let origin = 0;
  let destination = 0;
  along.forEach((other) => {
    const units = getTransportStopCatchmentUnits(other);
    origin += units.originUnits;
    destination += units.destinationUnits;
  });
  const out = transportClamp(shares.out, 0, 0.9);
  const draw = (origin + destination) * out / (1 - out);
  const originUnits = destination * TRANSPORT_RIDER_SHARE * Math.max(0, shares.in);
  return {
    originUnits,
    destinationUnits: Math.max(0, draw - originUnits),
    returnUnits: origin * out,
    residents: 0,
  };
}

// The bus routes off the map, for the region flows (region-connections.js): last month's riders
// at their 區外站 by destination, and what their buses can carry in a month.
function getTransportOffMapSummary() {
  const summary = { mode: 'bus', lines: 0, riders: 0, capacity: 0, byDestination: {} };
  if (!isTransportExpansionActive()) return summary;
  ensureTransportRouteRuntime();
  for (const route of getTransportExpansionState().routes) {
    const stop = getTransportRouteOffMapStop(route);
    const runtime = transportRuntime.routeRuntime.get(route.id);
    if (!stop || runtime?.status !== 'active') continue;
    const riders = Math.max(0, Number(route.history.at(-1)?.offMapPassengers) || 0);
    summary.lines += 1;
    summary.riders += riders;
    summary.capacity += Math.max(0, runtime.effectiveBuses || 0) * getTransportRouteRidershipCapPerBus(route);
    summary.byDestination[stop.offMap.destination] = (summary.byDestination[stop.offMap.destination] || 0) + riders;
  }
  return summary;
}

// How much of a bus shows as it nears the 區外站: fading out over the last two tiles, gone while
// off the map, back in over the first two (1 = all of it).
function getTransportVehicleOffMapAlpha(vehicle, route = null, runtime = null) {
  const assignedRoute = route || getTransportExpansionState().routes.find((entry) => entry.id === vehicle?.routeId);
  if (!vehicle || !getTransportRouteOffMapStop(assignedRoute)) return 1;
  const routeRuntime = runtime || transportRuntime.routeRuntime.get(assignedRoute.id);
  const position = getTransportVehiclePathPosition(vehicle, assignedRoute, routeRuntime);
  if (!position) return 1;
  const cycleStops = getTransportRouteCycleStops(assignedRoute);
  const indices = getTransportRouteCycleStopPathIndices(assignedRoute, routeRuntime);
  const length = position.path.length;
  const at = position.currentIndex + position.progress;
  let nearest = Infinity;
  cycleStops.forEach((stop, order) => {
    if (!stop.offMap) return;
    const index = indices[order];
    const ahead = ((index - at) % length + length) % length;
    const behind = ((at - index) % length + length) % length;
    nearest = Math.min(nearest, ahead, behind);
  });
  return transportClamp(nearest / TRANSPORT_OFF_MAP_FADE_TILES, 0, 1);
}

function getTransportDepotFrontageTiles(anchorId, record) {
  if (!record || record.type !== 'bus_depot') return [];
  const [row, col] = String(anchorId).split(':').map(Number);
  const rows = Math.max(1, Number(record.footprintRows) || 3);
  const cols = Math.max(1, Number(record.footprintCols) || 3);
  const side = ['n', 'e', 's', 'w'].includes(record.busDepotRawSide)
    ? record.busDepotRawSide
    : 's';
  const tiles = [];
  if (side === 'n' || side === 's') {
    const frontageRow = side === 'n' ? row - 1 : row + rows;
    for (let offset = 0; offset < cols; offset++) tiles.push([frontageRow, col + offset]);
  } else {
    const frontageCol = side === 'w' ? col - 1 : col + cols;
    for (let offset = 0; offset < rows; offset++) tiles.push([row + offset, frontageCol]);
  }
  return tiles;
}

function isTransportDepotConnected(anchorId, record = (typeof buildingData === 'undefined' ? null : buildingData[anchorId])) {
  return getTransportDepotFrontageTiles(anchorId, record).some(([row, col]) => (
    typeof isInsideMap === 'function'
      && isInsideMap(row, col)
      && (typeof isRoadTile === 'function' ? isRoadTile(row, col) : false)
  ));
}

function listTransportDepots(options = {}) {
  if (typeof buildingData === 'undefined') return [];
  const state = getTransportExpansionState();
  const commissioned = new Set(state.commissionedDepotIds);
  return Object.entries(buildingData)
    .filter(([, record]) => record?.type === 'bus_depot')
    .map(([id, record]) => ({
      id,
      record,
      connected: isTransportDepotConnected(id, record),
      commissioned: commissioned.has(id),
    }))
    .filter((depot) => options.connectedOnly !== true || depot.connected);
}

// Commissions every currently-connected depot (idempotent), not just the
// first one ever seen - a depot only needs a road frontage to go into
// service, so all of them should become selectable/usable as soon as
// they're connected.
function commissionAllConnectedTransportDepots() {
  const state = getTransportExpansionState();
  const connected = listTransportDepots({ connectedOnly: true });
  connected.forEach((depot) => {
    if (!state.commissionedDepotIds.includes(depot.id)) state.commissionedDepotIds.push(depot.id);
  });
  return connected;
}

function getConnectedCommissionedTransportDepots() {
  const commissioned = new Set(getTransportExpansionState().commissionedDepotIds);
  return listTransportDepots({ connectedOnly: true }).filter((depot) => commissioned.has(depot.id));
}

// The maintenance step runs every frame and only needs the ids; listing depots walks every
// building record (thousands in a big city, ~4ms a frame), so the answer is reused for a
// second - a depot that has just been connected joins the next second.
const TRANSPORT_DEPOT_ID_CACHE_MS = 1000;
let transportDepotIdCache = { at: -Infinity, ids: new Set() };
function getConnectedCommissionedTransportDepotIds(now = Date.now()) {
  if (now - transportDepotIdCache.at < TRANSPORT_DEPOT_ID_CACHE_MS) return transportDepotIdCache.ids;
  transportDepotIdCache = { at: now, ids: new Set(getConnectedCommissionedTransportDepots().map((depot) => depot.id)) };
  return transportDepotIdCache.ids;
}

// §13: repurposed from an abstract per-route pool into literal depot parking
// capacity - citywide total (reporting) and per-depot (purchase gating).
function getTransportFleetCapacity() {
  return getConnectedCommissionedTransportDepots().length * TRANSPORT_DEPOT_CAPACITY;
}

function getTransportRequestedFleet() {
  return getTransportExpansionState().vehicles.length;
}

function getTransportDepotVehicleCount(depotId) {
  return getTransportExpansionState().vehicles.filter((vehicle) => vehicle.depotId === depotId).length;
}

function getTransportRouteVehicles(routeId) {
  return getTransportExpansionState().vehicles.filter((vehicle) => vehicle.routeId === routeId);
}

// "Effective" = actually able to run today: assigned, not laid up for
// service/repair/return, and homed at a depot that's currently connected+
// commissioned (a disconnected depot's vehicles idle in place, §11).
function getTransportRouteEffectiveVehicleCount(routeId) {
  const connectedDepotIds = new Set(getConnectedCommissionedTransportDepots().map((depot) => depot.id));
  return getTransportRouteVehicles(routeId).filter((vehicle) => (
    vehicle.status === 'active' && connectedDepotIds.has(vehicle.depotId)
  )).length;
}

// §12 running cost: tileRunningCost x tiles driven this month + monthlyUpkeep,
// summed per-vehicle. `dayFraction` prorates monthlyUpkeep for a live
// mid-month display estimate (updateTransportSimulation); settleTransportMonth
// calls this with dayFraction 1 (full month) right before resetting the
// per-vehicle/per-route month-to-date counters.
function getTransportRouteAccruedCost(route, dayFraction = 1) {
  let cost = 0;
  for (const vehicle of getTransportRouteVehicles(route.id)) {
    const vehicleClass = getTransportVehicleClass(vehicle.classId);
    cost += vehicle.tilesThisMonth * vehicleClass.tileRunningCost + vehicleClass.monthlyUpkeep * dayFraction;
  }
  return transportRoundMoney(cost);
}

function getTransportVehicleClass(classId) {
  return TRANSPORT_VEHICLE_CLASSES[classId] || TRANSPORT_VEHICLE_CLASSES[TRANSPORT_DEFAULT_VEHICLE_CLASS_ID];
}

function listTransportVehicleClasses() {
  return Object.values(TRANSPORT_VEHICLE_CLASSES);
}

// §10 Buy tab: creates a parked, unassigned vehicle at `depotId`, debiting
// company.cash. Throws createTransportError on any validation failure so
// callers (UI, tests) can branch on `.code` the same way route creation does.
function buyTransportVehicle(depotId, classId) {
  if (!isTransportExpansionActive()) throw createTransportError('notActive');
  const state = getTransportExpansionState();
  const depot = listTransportDepots({ connectedOnly: true }).find((entry) => entry.id === depotId);
  if (!depot || !state.commissionedDepotIds.includes(depotId)) throw createTransportError('needsDepot');
  if (getTransportDepotVehicleCount(depotId) >= TRANSPORT_DEPOT_CAPACITY) {
    throw createTransportError('depotFull');
  }
  const vehicleClass = TRANSPORT_VEHICLE_CLASSES[classId];
  if (!vehicleClass) throw createTransportError('invalidClass');
  if (!spendTransportConstruction(vehicleClass.purchasePrice)) throw createTransportError('insufficientFunds');
  const vehicle = normalizeTransportVehicle({
    id: `bus-${state.nextVehicleId}`,
    classId,
    routeId: null,
    depotId,
    status: 'depot',
    condition: 1,
    purchasePrice: vehicleClass.purchasePrice,
  });
  state.nextVehicleId++;
  state.vehicles.push(vehicle);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return vehicle;
}

// The design a route runs (route.vehicleClassId): what its "+ 巴士" picks first in the buying list
// and what the route planner estimates with. Set when a bus is bought for the route.
function setTransportRouteVehicleClass(routeId, classId) {
  const route = getTransportExpansionState().routes.find((entry) => entry.id === routeId);
  if (!route || !TRANSPORT_VEHICLE_CLASSES[classId]) return false;
  route.vehicleClassId = classId;
  route.servicePlan = { ...(route.servicePlan || {}), vehicleClassId: classId };
  markTransportRouteDirty(routeId);
  return true;
}

// §10 Fleet tab "Assign to route": pass routeId: null to unassign back to
// idle-at-depot. Only a vehicle currently parked at its depot (status
// 'depot') can be (re)assigned - one already out on a route must be sold or
// reassigned via the depot's own service/return flow, not teleported.
function assignTransportVehicleToRoute(vehicleId, routeId) {
  const state = getTransportExpansionState();
  const vehicle = state.vehicles.find((entry) => entry.id === vehicleId);
  if (!vehicle) throw createTransportError('missingVehicle');
  if (vehicle.status !== 'depot') throw createTransportError('vehicleNotAvailable');
  if (routeId) {
    const route = state.routes.find((entry) => entry.id === routeId);
    if (!route) throw createTransportError('missingRoute');
    vehicle.routeId = routeId;
    vehicle.orderIndex = 0;
    vehicle.progress = 0;
    vehicle.passengersAboard = 0;
    vehicle.passengerDistanceTiles = 0;
    vehicle.lastFareDistanceTiles = 0;
    vehicle.status = 'active';
  } else {
    vehicle.routeId = null;
  }
  markTransportRouteDirty(routeId || '');
  updateTransportSimulation();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return vehicle;
}

// §10 Fleet tab "Sell": a vehicle out on a route must return to its depot
// first (mirrors OpenTTD - no mid-road scrapping). Since real per-vehicle
// movement isn't simulated yet (§12 lands later), this flags the return and
// reports false; advanceTransportVehicleMaintenance() resolves the trip once the
// depot is reachable, at which point a follow-up Sell call succeeds.
function sellTransportVehicle(vehicleId) {
  const state = getTransportExpansionState();
  const vehicle = state.vehicles.find((entry) => entry.id === vehicleId);
  if (!vehicle) return false;
  if (vehicle.status !== 'depot') {
    sendTransportVehicleToDepot(vehicleId);
    return false;
  }
  const index = state.vehicles.indexOf(vehicle);
  state.vehicles.splice(index, 1);
  const resaleValue = Math.round(vehicle.purchasePrice * vehicle.condition * TRANSPORT_VEHICLE_RESALE_FACTOR);
  state.company.cash = Math.round(state.company.cash + resaleValue);
  markTransportRouteDirty(vehicle.routeId || '');
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// OpenTTD-style explicit "send to depot" command. A moving bus keeps its
// route assignment until the daily movement state reaches its home depot;
// advanceTransportVehicleMaintenance() then parks and unassigns it so it can be
// reassigned or sold without teleporting it off the road.
function sendTransportVehicleToDepot(vehicleId) {
  const vehicle = getTransportExpansionState().vehicles.find((entry) => entry.id === vehicleId);
  if (!vehicle) return false;
  if (vehicle.status === 'depot' || vehicle.status === 'delivering_to_depot') return true;
  if (vehicle.status !== 'active' && vehicle.status !== 'returning_for_service'
    && vehicle.status !== 'broken_down') return false;
  vehicle.status = 'delivering_to_depot';
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

// §10/§12 daily tick: ages every non-parked vehicle, runs the mandatory
// periodic-service state machine, resolves in-progress depot returns (sell
// or service recall), and rolls the lightweight breakdown chance for
// vehicles whose service was skipped (most likely a disconnected depot).
// Call once per simulated day, e.g. from game-clock.js's daily advance hook.
// Continuous part of §10/§12 maintenance, in displayed minutes: condition
// decays while a bus works and recovers while it sits in the yard, service
// and breakdown countdowns run, and a bus that is due goes home. Called from
// advanceTransportClock with the span the frame covered.
function advanceTransportVehicleMaintenance(elapsedMinutes) {
  const minutes = Math.max(0, Number(elapsedMinutes) || 0);
  if (minutes <= 0 || !isTransportExpansionActive()) return;
  const state = getTransportExpansionState();
  const connectedDepotIds = getConnectedCommissionedTransportDepotIds();
  for (const vehicle of state.vehicles) {
    if (vehicle.status === 'depot') {
      // §10: idle parked time slowly restores condition (a mechanic can
      // always get to a bus that's sitting in the yard) - but a *working*
      // vehicle relies on the mandatory periodic service below, never this.
      vehicle.condition = transportClamp(
        vehicle.condition + TRANSPORT_CONDITION_DECAY_PER_MINUTE * 2 * minutes, 0, 1,
      );
      continue;
    }
    if (vehicle.status === 'servicing') {
      vehicle.serviceMinutesRemaining = Math.max(0, vehicle.serviceMinutesRemaining - minutes);
      if (vehicle.serviceMinutesRemaining <= 0) {
        vehicle.condition = 1;
        vehicle.minutesSinceService = 0;
        vehicle.status = vehicle.routeId ? 'active' : 'depot';
      }
      continue;
    }
    if (vehicle.status === 'broken_down') {
      vehicle.brokenMinutesRemaining = Math.max(0, vehicle.brokenMinutesRemaining - minutes);
      if (vehicle.brokenMinutesRemaining <= 0) vehicle.status = vehicle.routeId ? 'active' : 'depot';
      continue;
    }
    vehicle.minutesSinceService += minutes;
    vehicle.condition = transportClamp(vehicle.condition - TRANSPORT_CONDITION_DECAY_PER_MINUTE * minutes, 0, 1);
    if (vehicle.status === 'delivering_to_depot' || vehicle.status === 'returning_for_service') {
      // No real movement sim yet (§12) - resolve the return the moment the
      // depot is reachable; otherwise the vehicle idles in place, unable to
      // route home, exactly like a broken route's assigned vehicles (§11).
      if (!vehicle.depotId || !connectedDepotIds.has(vehicle.depotId)) continue;
      if (vehicle.status === 'returning_for_service') {
        vehicle.status = 'servicing';
        vehicle.serviceMinutesRemaining = TRANSPORT_SERVICE_DURATION_MINUTES;
        vehicle.passengersAboard = 0;
        vehicle.passengerDistanceTiles = 0;
        vehicle.lastFareDistanceTiles = 0;
      } else {
        vehicle.status = 'depot';
        vehicle.routeId = null;
        vehicle.passengersAboard = 0;
        vehicle.passengerDistanceTiles = 0;
        vehicle.lastFareDistanceTiles = 0;
      }
      continue;
    }
    if (vehicle.status !== 'active') continue;
    if (vehicle.minutesSinceService >= TRANSPORT_SERVICE_INTERVAL_MINUTES) {
      if (vehicle.depotId && connectedDepotIds.has(vehicle.depotId)) {
        vehicle.status = 'returning_for_service';
      }
      // Depot disconnected: service deferred, condition keeps decaying - the
      // natural in-fiction consequence, no special-case code needed (§10).
    }
  }
}

// Hourly part of §12's breakdown model: a worn, working bus rolls once per
// displayed hour at the per-hour equivalent of the per-day chance.
function rollTransportVehicleBreakdowns() {
  if (!isTransportExpansionActive()) return;
  const state = getTransportExpansionState();
  for (const vehicle of state.vehicles) {
    if (vehicle.status !== 'active') continue;
    if (
      vehicle.condition < TRANSPORT_BREAKDOWN_CONDITION_THRESHOLD
      && Math.random() < TRANSPORT_BREAKDOWN_CHANCE_PER_HOUR
    ) {
      vehicle.status = 'broken_down';
      vehicle.brokenMinutesRemaining = TRANSPORT_BREAKDOWN_DURATION_MINUTES;
    }
  }
}

function setTransportStopWaitingCount(stop, value) {
  if (!stop) return 0;
  const next = transportClamp(
    Math.floor(Number(value) || 0), 0, TRANSPORT_STOP_WAITING_CAP,
  );
  const previous = Math.max(0, Math.floor(Number(stop.waitingPassengers) || 0));
  stop.waitingPassengers = next;
  transportRuntime.stopWaitingEstimate.set(stop.id, next);
  if (next !== previous) transportRuntime.queueRevision++;
  return next;
}

function seedLegacyTransportWaitingQueues() {
  if (!isTransportExpansionActive()) return 0;
  let seeded = 0;
  for (const stop of getTransportExpansionState().stops) {
    if (stop.needsWaitingPassengerSeed !== true) continue;
    const arrivals = isTransportStopPresent(stop)
      ? Math.round(getTransportStopDailyRiders(stop))
      : 0;
    setTransportStopWaitingCount(stop, arrivals);
    delete stop.needsWaitingPassengerSeed;
    seeded++;
  }
  return seeded;
}

function getTransportRouteFareDistanceCap(route) {
  if (!route) return 1;
  ensureTransportRouteRuntime();
  const runtime = transportRuntime.routeRuntime.get(route.id);
  // a route off the map charges for its leg out there too
  return Math.max(1, (runtime?.path?.length || 2) - 1) + getTransportOffMapLegTiles(getTransportRouteOffMapStop(route));
}

function calculateTransportFareRevenue(passengers, farePerTile, distanceTiles) {
  return Math.max(0, Number(passengers) || 0)
    * normalizeTransportFare(farePerTile)
    * Math.max(0, Number(distanceTiles) || 0)
    * TRANSPORT_FARE_ECONOMY_SCALE;
}

// §12 dwell: alight (destination-weighted among the route's stops) before
// boarding from the stop's persistent queue. Revenue credits company.cash
// immediately - real per-trip cash flow, not batched to month-end like
// running costs.
function dwellTransportVehicleAtStop(vehicle, route, stop) {
  const vehicleClass = getTransportVehicleClass(vehicle.classId);
  vehicle.tripRevenueAccrued = 0;
  vehicle.tripRevenueSerial = (Math.max(0, Math.floor(Number(vehicle.tripRevenueSerial) || 0))) + 1;

  const legTiles = getTransportOffMapLegTiles(stop);
  if (legTiles > 0 && vehicle.passengersAboard > 0) {
    vehicle.passengerDistanceTiles = Math.max(0, Number(vehicle.passengerDistanceTiles) || 0)
      + vehicle.passengersAboard * legTiles;
  }
  if (vehicle.passengersAboard > 0) {
    const stops = route.stopIds.map(getTransportStopById).filter(Boolean);
    let totalDestinationUnits = 0;
    for (const routeStop of stops) totalDestinationUnits += getTransportStopAlightingDraw(routeStop);
    const stopDestinationUnits = getTransportStopAlightingDraw(stop);
    const alightShare = totalDestinationUnits > 0
      ? transportClamp(stopDestinationUnits / totalDestinationUnits, 0.05, 0.6)
      : 0.2;
    const alighting = Math.min(vehicle.passengersAboard, Math.round(vehicle.passengersAboard * alightShare));
    if (alighting > 0) {
      const aboardBeforeAlighting = vehicle.passengersAboard;
      const passengerDistanceBalance = Math.max(0, Number(vehicle.passengerDistanceTiles) || 0);
      const averageTravelledTiles = passengerDistanceBalance / aboardBeforeAlighting;
      const chargeableDistanceTiles = Math.min(
        averageTravelledTiles,
        getTransportRouteFareDistanceCap(route),
      );
      vehicle.passengersAboard -= alighting;
      vehicle.passengerDistanceTiles = vehicle.passengersAboard > 0
        ? Math.max(0, passengerDistanceBalance - averageTravelledTiles * alighting)
        : 0;
      vehicle.lastFareDistanceTiles = chargeableDistanceTiles;
      // Fare is distance based: riders x actual average travelled tiles x
      // the route's per-tile rate. A single outbound route length caps the
      // bill so somebody staying aboard for a return loop is not overcharged.
      const revenue = calculateTransportFareRevenue(
        alighting, route.fare, chargeableDistanceTiles,
      );
      const state = getTransportExpansionState();
      state.company.cashFraction += revenue;
      const wholeDollars = Math.floor(state.company.cashFraction);
      if (wholeDollars > 0) {
        state.company.cash += wholeDollars;
        state.company.cashFraction -= wholeDollars;
      }
      vehicle.tripRevenueAccrued = revenue;
      route.monthToDatePassengers += alighting;
      route.monthToDateRevenue += revenue;
      route.monthToDatePassengerTiles = Math.max(0, Number(route.monthToDatePassengerTiles) || 0)
        + alighting * chargeableDistanceTiles;
      if (stop.offMap) route.monthToDateOffMapPassengers = (Number(route.monthToDateOffMapPassengers) || 0) + alighting;
    }
  }

  const waitingPool = Math.max(0, Math.floor(Number(stop.waitingPassengers) || 0));
  // Seats free now, and riders left under this month's per-vehicle cap. The
  // cap used to live only in the route editor's estimate; with a bus making
  // ~18 round trips a month it has to bind in the real sim too.
  const seatsFree = Math.max(0, vehicleClass.capacity - vehicle.passengersAboard);
  const monthAllowance = Math.max(
    0,
    vehicleClass.monthlyRidershipCap - Math.max(0, Math.floor(Number(vehicle.boardingsThisMonth) || 0)),
  );
  const boarding = Math.min(waitingPool, seatsFree, monthAllowance);
  if (boarding > 0) {
    vehicle.passengersAboard += boarding;
    vehicle.boardingsThisMonth = Math.max(0, Math.floor(Number(vehicle.boardingsThisMonth) || 0)) + boarding;
    setTransportStopWaitingCount(stop, waitingPool - boarding);
    if (legTiles > 0) {
      vehicle.passengerDistanceTiles = Math.max(0, Number(vehicle.passengerDistanceTiles) || 0) + boarding * legTiles;
      route.monthToDateOffMapPassengers = (Number(route.monthToDateOffMapPassengers) || 0) + boarding;
    }
  }
}

// §7/§12 commuter pools follow the sky-day. Each displayed hour every stop
// gains its share of the day's pool, weighted by the road traffic's
// time-of-day curve so queues build toward the commute peaks and are empty
// before dawn. The pool is cleared once a day at TRANSPORT_STOP_POOL_RESET_HOUR
// so yesterday's unserved riders do not stack into an unrealistic crowd.
// Boarding is exclusively performed by advanceTransportVehiclesByDisplayMinutes
// when a vehicle reaches a stop, so several vehicles share one queue.
let transportHourlyPoolWeights = null;
let transportReturnHourlyPoolWeights = null;
function getTransportHourlyPoolWeights() {
  if (transportHourlyPoolWeights) return transportHourlyPoolWeights;
  const raw = [];
  for (let hour = 0; hour < 24; hour++) {
    raw.push(typeof getTrafficTimeOfDayMultiplier === 'function'
      ? Math.max(0, Number(getTrafficTimeOfDayMultiplier(hour * 60 + 30)) || 0)
      : 1);
  }
  const total = raw.reduce((sum, value) => sum + value, 0) || 24;
  transportHourlyPoolWeights = raw.map((value) => value / total);
  return transportHourlyPoolWeights;
}

// The homeward half of the commute: the same traffic curve leant towards the
// evening, so a stop among offices and factories fills after work.
function getTransportReturnHourlyPoolWeights() {
  if (transportReturnHourlyPoolWeights) return transportReturnHourlyPoolWeights;
  const raw = getTransportHourlyPoolWeights().map((value, hour) => value * TRANSPORT_RETURN_HOUR_BIAS[hour]);
  const total = raw.reduce((sum, value) => sum + value, 0) || 1;
  transportReturnHourlyPoolWeights = raw.map((value) => value / total);
  return transportReturnHourlyPoolWeights;
}

// Riders a stop's catchment sends out in a whole sky-day, both directions.
function getTransportStopDailyRiders(stop, share = TRANSPORT_STOP_DAILY_BOARDING_SHARE) {
  const units = getTransportStopCatchmentUnits(stop);
  return (units.originUnits + (units.returnUnits || 0)) * share;
}

// ...and in one hour of it (unrounded: the caller keeps the fraction).
function getTransportStopRidersForHour(stop, hour, share = TRANSPORT_STOP_DAILY_BOARDING_SHARE) {
  const units = getTransportStopCatchmentUnits(stop);
  return (
    units.originUnits * getTransportHourlyPoolWeights()[hour]
    + (units.returnUnits || 0) * getTransportReturnHourlyPoolWeights()[hour]
  ) * share;
}

// Where riders get off: workplaces and destinations for the outward trip,
// homes for the trip back.
function getTransportStopAlightingDraw(stop) {
  const units = getTransportStopCatchmentUnits(stop);
  return units.destinationUnits + units.originUnits;
}

// Hourly arrivals are fractional - a quiet stop gains 0.3 of a rider an hour -
// so the part not yet a whole person is carried to the next hour instead of
// being rounded away (rounding left small stops at 0 most of the day).
const transportStopArrivalRemainders = new Map();

function accrueTransportStopCommutersForHour(displayHour) {
  if (!isTransportExpansionActive()) return;
  const hour = ((Math.floor(Number(displayHour) || 0) % 24) + 24) % 24;
  const state = getTransportExpansionState();
  if (isTransportSevereWeather()) {
    for (const stop of state.stops) {
      if (!isTransportStopPresent(stop)) continue;
      stop.stormBacklog = Math.min(
        TRANSPORT_STOP_WAITING_CAP,
        (Number(stop.stormBacklog) || 0) + getTransportStopRidersForHour(stop, hour),
      );
    }
    return;
  }
  const releasing = state.stops.some((stop) => (Number(stop.stormBacklog) || 0) > 0 && isTransportStopPresent(stop));
  const reset = hour === TRANSPORT_STOP_POOL_RESET_HOUR && !releasing
    && shouldClearTransportPoolAfterStorm(state, hour);
  for (const stop of state.stops) {
    if (!isTransportStopPresent(stop)) continue;
    const backlog = Number(stop.stormBacklog) || 0;
    stop.stormBacklog = 0;
    const current = reset ? 0 : Math.max(0, Math.floor(Number(stop.waitingPassengers) || 0));
    const exact = (reset ? 0 : transportStopArrivalRemainders.get(stop.id) || 0)
      + getTransportStopRidersForHour(stop, hour)
      + backlog * TRANSPORT_STORM_BACKLOG_KEEP;
    const arrivals = Math.floor(exact);
    transportStopArrivalRemainders.set(stop.id, exact - arrivals);
    setTransportStopWaitingCount(stop, current + arrivals);
  }
  if (releasing) state.stormSurgeHour = hour;
}

// Kept for callers that seed a whole day's pool at once (tests, route
// editing previews): the same total the hourly accrual reaches over 24 hours.
function simulateTransportVehiclesDaily() {
  if (!isTransportExpansionActive() || isTransportSevereWeather()) return;
  const state = getTransportExpansionState();
  for (const stop of state.stops) {
    if (!isTransportStopPresent(stop)) continue;
    const arrivals = Math.round(getTransportStopDailyRiders(stop));
    setTransportStopWaitingCount(stop, arrivals);
  }
}

function getTransportStopWaitingCount(stopId) {
  if (!isTransportExpansionActive() || isTransportSevereWeather()) return 0;
  const stop = getTransportStopById(stopId);
  return stop ? Math.max(0, Math.floor(Number(stop.waitingPassengers) || 0)) : 0;
}

// Best-known map tile for a vehicle when no on-screen sprite exists (zoomed
// out, §15's culling): the cycle stop its daily simulation last reached, or
// its home depot's anchor tile while parked/servicing. Camera tracking and
// the inspector's position row fall back to this.
function getTransportVehicleApproximateTile(vehicleId) {
  const state = getTransportExpansionState();
  const vehicle = state.vehicles.find((entry) => entry.id === vehicleId);
  if (!vehicle) return null;
  const route = state.routes.find((entry) => entry.id === vehicle.routeId);
  if (route) {
    const runtime = transportRuntime.routeRuntime.get(route.id);
    const position = getTransportVehiclePathPosition(vehicle, route, runtime);
    if (position) return position.path[position.currentIndex];
    const cycleStops = getTransportRouteCycleStops(route);
    if (cycleStops.length > 0) {
      const stop = cycleStops[((vehicle.orderIndex % cycleStops.length) + cycleStops.length) % cycleStops.length];
      if (stop) return { row: stop.row, col: stop.col };
    }
  }
  if (vehicle.depotId) {
    const separator = String(vehicle.depotId).indexOf(':');
    const row = Number(String(vehicle.depotId).slice(0, separator));
    const col = Number(String(vehicle.depotId).slice(separator + 1));
    if (Number.isFinite(row) && Number.isFinite(col)) return { row, col };
  }
  return null;
}

function transportDirectionBetween(current, next) {
  const dr = next.row - current.row;
  const dc = next.col - current.col;
  if (dr === -1 && dc === 0) return 'n';
  if (dr === 0 && dc === 1) return 'e';
  if (dr === 1 && dc === 0) return 's';
  if (dr === 0 && dc === -1) return 'w';
  return '';
}

class TransportMinHeap {
  constructor() { this.items = []; }
  isBefore(left, right) {
    if (left.priority !== right.priority) return left.priority < right.priority;
    // For equal A* scores, advance the node closest to the goal. This avoids
    // flooding a large open road grid with every equally short partial path.
    return (left.remaining ?? Infinity) < (right.remaining ?? Infinity);
  }
  push(value) {
    this.items.push(value);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!this.isBefore(value, this.items[parent])) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = value;
  }
  pop() {
    if (this.items.length === 0) return null;
    const root = this.items[0];
    const tail = this.items.pop();
    if (this.items.length === 0) return root;
    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      if (left >= this.items.length) break;
      const smaller = right < this.items.length && this.isBefore(this.items[right], this.items[left])
        ? right : left;
      if (!this.isBefore(this.items[smaller], tail)) break;
      this.items[index] = this.items[smaller];
      index = smaller;
    }
    this.items[index] = tail;
    return root;
  }
}

// A* over (tile, incoming direction). Equal-length paths therefore prefer
// fewer turns without making a longer geometric detour merely to stay straight.
function findTransportPath(start, destination, getNeighbours) {
  if (!start || !destination || typeof getNeighbours !== 'function') return null;
  if (start.row === destination.row && start.col === destination.col) return [{ ...start }];
  const heap = new TransportMinHeap();
  const startKey = `${start.row}:${start.col}:`;
  const costs = new Map([[startKey, 0]]);
  const parents = new Map([[startKey, null]]);
  const nodes = new Map([[startKey, { row: start.row, col: start.col, direction: '' }]]);
  const heuristic = (node) => Math.abs(node.row - destination.row) + Math.abs(node.col - destination.col);
  heap.push({ key: startKey, priority: heuristic(start), remaining: heuristic(start), cost: 0 });
  let goalKey = null;

  while (heap.items.length > 0) {
    const item = heap.pop();
    if (!item || item.cost !== costs.get(item.key)) continue;
    const current = nodes.get(item.key);
    if (current.row === destination.row && current.col === destination.col) {
      goalKey = item.key;
      break;
    }
    // (a 天橋's deck over a road is a road of its own on the same tile: its layer travels with it)
    const neighbours = Array.from(getNeighbours(current.row, current.col, current.layer) || [])
      .filter((next) => next && Number.isFinite(next.row) && Number.isFinite(next.col))
      .sort((a, b) => (
        'nesw'.indexOf(transportDirectionBetween(current, a))
        - 'nesw'.indexOf(transportDirectionBetween(current, b))
      ));
    for (const next of neighbours) {
      const direction = transportDirectionBetween(current, next);
      if (!direction) continue;
      const turnCost = current.direction && current.direction !== direction ? TRANSPORT_ROUTE_TURN_COST : 0;
      const nextCost = item.cost + 1 + turnCost;
      const nextKey = `${next.row}:${next.col}:${direction}${next.layer ? `:${next.layer}` : ''}`;
      if (nextCost >= (costs.get(nextKey) ?? Infinity)) continue;
      const node = next.layer ? { row: next.row, col: next.col, direction, layer: next.layer } : { row: next.row, col: next.col, direction };
      costs.set(nextKey, nextCost);
      parents.set(nextKey, item.key);
      nodes.set(nextKey, node);
      const remaining = heuristic(node);
      heap.push({ key: nextKey, cost: nextCost, priority: nextCost + remaining, remaining });
    }
  }
  if (!goalKey) return null;
  const path = [];
  let key = goalKey;
  while (key) {
    const node = nodes.get(key);
    path.push(node.layer ? { row: node.row, col: node.col, layer: node.layer } : { row: node.row, col: node.col });
    key = parents.get(key);
  }
  return path.reverse();
}

function buildTransportRoutePathResult(stopIds, getNeighbours = (
  typeof getTrafficRoadNeighbours === 'function' ? getTrafficRoadNeighbours : null
)) {
  const stops = (stopIds || []).map(getTransportStopById).filter(Boolean);
  if (stops.length < 2 || typeof getNeighbours !== 'function') return { path: null, brokenPoint: null };
  const combined = [];
  // a 區外站 is reached at whichever lane of its exit has a way (a carriageway's lanes are one-way)
  const tilesOf = (stop) => (stop.offMap ? getTransportOffMapStopTiles(stop) : [stop]);
  const shortest = (from, to) => {
    let best = null;
    for (const a of tilesOf(from)) {
      for (const b of tilesOf(to)) {
        const found = findTransportPath(a, b, getNeighbours);
        if (found && found.length >= 2 && (!best || found.length < best.length)) best = found;
      }
    }
    return best;
  };
  for (let index = 0; index < stops.length - 1; index++) {
    const segment = shortest(stops[index], stops[index + 1]);
    if (!segment || segment.length < 2) {
      return {
        path: null,
        brokenPoint: { row: stops[index + 1].row, col: stops[index + 1].col },
      };
    }
    combined.push(...(index === 0 ? segment : segment.slice(1)));
  }
  return { path: combined, brokenPoint: null };
}

function buildTransportRoutePath(stopIds, getNeighbours = (
  typeof getTrafficRoadNeighbours === 'function' ? getTrafficRoadNeighbours : null
)) {
  return buildTransportRoutePathResult(stopIds, getNeighbours).path;
}

// 循環線: a route run one way round, its last stop on to the first (three stops or more; a route
// with a 區外站 ends out there, so it never is one).
const TRANSPORT_CIRCULAR_MIN_STOPS = 3;

function isTransportRouteCircular(route) {
  if (route?.circular !== true) return false;
  const ids = route.stopIds || [];
  return ids.length >= TRANSPORT_CIRCULAR_MIN_STOPS && !ids.some((id) => getTransportStopById(id)?.offMap);
}

// The stops a route's way is planned through: a 循環線's back round to its first.
function getTransportRoutePlannedStopIds(route) {
  const ids = Array.from(route?.stopIds || []);
  return isTransportRouteCircular(route) ? [...ids, ids[0]] : ids;
}

function createTransportError(code, message = code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

// Fleet size is no longer validated here (§13) - a route can exist with zero
// assigned vehicles (broken/idle until the player assigns some from the
// Depot window, §10/§11); capacity is enforced at vehicle purchase time
// instead (buyTransportVehicle).
function validateTransportRouteDraft(draft) {
  if (!isTransportExpansionActive()) throw createTransportError('notActive');
  const stopIds = Array.from(new Set((draft.stopIds || []).map(String)));
  if (stopIds.length < 2) throw createTransportError('needsStops');
  const stops = stopIds.map(getTransportStopById);
  if (stops.some((stop) => !stop)) throw createTransportError('missingStop');
  if (stops.some((stop) => !isTransportStopPresent(stop))) throw createTransportError('missingStop');
  // 區外站 (Norton 2026-11-19): one at most, and only at an end of the route
  const offMapAt = stops.map((stop, index) => (stop.offMap ? index : -1)).filter((index) => index >= 0);
  if (offMapAt.length > 1) throw createTransportError('offMapOne');
  if (offMapAt.length === 1 && offMapAt[0] !== 0 && offMapAt[0] !== stops.length - 1) throw createTransportError('offMapEnds');
  // A stop with only one road-shoulder shelter built is still a valid,
  // one-sided stop - the pathfinder only needs to reach its tile, it never
  // reasons about which curb a shelter sits on. Requiring both sides here
  // used to force the player to pay to add the missing shelter just to use
  // an otherwise-functional stop; that upgrade is now optional (see
  // ensureTransportStopPairs), never mandatory.
  // 循環線: three stops at least, none of them off the map, and a way on from the last to the first
  const circular = draft.circular === true;
  if (circular && stopIds.length < TRANSPORT_CIRCULAR_MIN_STOPS) throw createTransportError('circularStops');
  if (circular && offMapAt.length) throw createTransportError('circularOffMap');
  const path = buildTransportRoutePath(circular ? [...stopIds, stopIds[0]] : stopIds);
  if (!path) throw createTransportError(circular ? 'circularNoPath' : 'noPath');
  // One-way widened roads mean a route can be drivable out but not back.
  if (!circular && !buildTransportRoutePath([...stopIds].reverse())) throw createTransportError('noPath');
  const connectedDepots = commissionAllConnectedTransportDepots();
  if (connectedDepots.length === 0) throw createTransportError('needsDepot');
  return {
    stopIds,
    fare: normalizeTransportFare(draft.fare ?? TRANSPORT_DEFAULT_FARE),
    pickupPassthroughStops: draft.pickupPassthroughStops === true,
    circular,
    path,
  };
}

function createTransportRoute(draft = {}) {
  const state = getTransportExpansionState();
  if (state.routes.length >= TRANSPORT_MAX_ROUTES) throw createTransportError('routeLimit');
  const valid = validateTransportRouteDraft(draft);
  const routeIndex = state.nextRouteId++;
  const route = normalizeTransportRoute({
    id: `route-${routeIndex}`,
    name: String(draft.name || '').trim() || getDefaultTransportRouteName(routeIndex),
    color: draft.color,
    stopIds: valid.stopIds,
    fare: valid.fare,
    pickupPassthroughStops: valid.pickupPassthroughStops,
    circular: valid.circular,
    status: 'active',
    servicePlan: draft.servicePlan,
  }, state.routes.length);
  state.routes.push(route);
  pruneTransportOffMapStops();
  markTransportRouteDirty(route.id);
  updateTransportSimulation();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return route;
}

function updateTransportRoute(routeId, draft = {}) {
  const state = getTransportExpansionState();
  const route = state.routes.find((entry) => entry.id === routeId);
  if (!route) throw createTransportError('missingRoute');
  const valid = validateTransportRouteDraft({ ...route, ...draft });
  route.name = String(draft.name ?? route.name).trim().slice(0, 60) || route.name;
  route.color = normalizeTransportColor(draft.color ?? route.color, state.routes.indexOf(route));
  route.stopIds = valid.stopIds;
  route.fare = valid.fare;
  route.pickupPassthroughStops = valid.pickupPassthroughStops;
  if (valid.circular) route.circular = true;
  else delete route.circular;
  pruneTransportOffMapStops();
  markTransportRouteDirty(route.id);
  updateTransportSimulation();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return route;
}

function setTransportRouteSuspended(routeId, suspended) {
  const route = getTransportExpansionState().routes.find((entry) => entry.id === routeId);
  if (!route) return false;
  route.status = suspended ? 'suspended' : 'active';
  markTransportRouteDirty(routeId);
  updateTransportSimulation();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

function deleteTransportRoute(routeId) {
  const state = getTransportExpansionState();
  const index = state.routes.findIndex((entry) => entry.id === routeId);
  if (index < 0) return false;
  state.routes.splice(index, 1);
  // Free up its vehicles rather than leaving them pointed at a route that no
  // longer exists - they head back to being idle, unassigned depot stock.
  for (const vehicle of getTransportRouteVehicles(routeId)) {
    vehicle.routeId = null;
    if (vehicle.status === 'active') vehicle.status = 'delivering_to_depot';
  }
  transportRuntime.routeRuntime.delete(routeId);
  pruneTransportOffMapStops();
  markTransportRouteDirty(routeId);
  updateTransportSimulation();
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  return true;
}

function normalizeTransportChangedTiles(changedTiles) {
  const source = Array.isArray(changedTiles) ? changedTiles : [changedTiles];
  return source
    .filter((tile) => tile && Number.isFinite(Number(tile.row)) && Number.isFinite(Number(tile.col)))
    .map((tile) => ({ row: Math.floor(Number(tile.row)), col: Math.floor(Number(tile.col)) }));
}

function transportRuntimeTouchesTiles(runtime, changedTiles) {
  if (!runtime || runtime.status === 'broken') return true;
  const route = getTransportExpansionState().routes.find((entry) => entry.id === runtime.routeId);
  const points = Array.isArray(runtime.roundTripPath) && runtime.roundTripPath.length > 0
    ? runtime.roundTripPath
    : Array.isArray(runtime.path) && runtime.path.length > 0
      ? runtime.path
      : (route?.stopIds || []).map(getTransportStopById).filter(Boolean);
  if (points.length === 0) return true;
  let minRow = Infinity;
  let maxRow = -Infinity;
  let minCol = Infinity;
  let maxCol = -Infinity;
  for (const point of points) {
    minRow = Math.min(minRow, point.row);
    maxRow = Math.max(maxRow, point.row);
    minCol = Math.min(minCol, point.col);
    maxCol = Math.max(maxCol, point.col);
  }
  // A tile's one-way status (getRoadCarriagewayBand, main.js) can change because of an
  // edit up to a band's full width away, so pad by that much rather than by 1.
  const pad = 1 + (typeof CARRIAGEWAY_MAX_BAND_WIDTH === 'number' ? CARRIAGEWAY_MAX_BAND_WIDTH : 0);
  minRow -= pad;
  maxRow += pad;
  minCol -= pad;
  maxCol += pad;
  return changedTiles.some((tile) => (
    tile.row >= minRow && tile.row <= maxRow && tile.col >= minCol && tile.col <= maxCol
  ));
}

function changedTilesTouchTransportDepot(changedTiles) {
  return listTransportDepots().some((depot) => {
    const frontage = getTransportDepotFrontageTiles(depot.id, depot.record);
    return changedTiles.some((tile) => frontage.some(([row, col]) => (
      Math.abs(tile.row - row) + Math.abs(tile.col - col) <= 1
    )));
  });
}

function markTransportNetworkDirty(changedTiles = null) {
  const normalizedTiles = normalizeTransportChangedTiles(changedTiles);
  let affected = false;
  if (normalizedTiles.length === 0 || changedTilesTouchTransportDepot(normalizedTiles)) {
    transportRuntime.dirtyNetwork = true;
    transportRuntime.dirtyRouteIds.clear();
    affected = true;
  } else if (!transportRuntime.dirtyNetwork) {
    for (const runtime of transportRuntime.routeRuntime.values()) {
      if (!transportRuntimeTouchesTiles(runtime, normalizedTiles)) continue;
      transportRuntime.dirtyRouteIds.add(runtime.routeId);
      affected = true;
    }
  }
  transportRuntime.dirtyDemand = true;
  transportRuntime.revision++;
  if (affected && typeof invalidateTransportVisuals === 'function') {
    invalidateTransportVisuals(typeof activeScene === 'undefined' ? null : activeScene, true);
  }
}

function markTransportRouteDirty(routeId) {
  if (routeId) transportRuntime.dirtyRouteIds.add(String(routeId));
  transportRuntime.dirtyDemand = true;
  transportRuntime.revision++;
  if (typeof invalidateTransportVisuals === 'function') {
    invalidateTransportVisuals(typeof activeScene === 'undefined' ? null : activeScene, true);
  }
}

function markTransportStopsDirty(changedTiles = null) {
  transportRuntime.dirtyStops = true;
  markTransportNetworkDirty(changedTiles);
}

function markTransportDemandDirty() {
  transportRuntime.dirtyDemand = true;
  transportRuntime.revision++;
  if (typeof invalidateTransportVisuals === 'function') {
    invalidateTransportVisuals(typeof activeScene === 'undefined' ? null : activeScene);
  }
}

function getTransportDestinationUnits(record) {
  if (!record || record.landmarkWing) return 0;      // (a landmark in pieces counts once: landmark-lots.js)
  if (record.type === 'commercial' || record.type === 'industrial') {
    return typeof getBuildingJobCapacity === 'function' ? getBuildingJobCapacity(record) : 0;
  }
  const fixed = TRANSPORT_DESTINATION_UNITS[record.type];
  if (fixed) return fixed;
  if (typeof SPECIAL_BUILDING_EFFECTS !== 'undefined' && SPECIAL_BUILDING_EFFECTS[record.type]) {
    const area = Math.max(1, (record.footprintCols ?? 1) * (record.footprintRows ?? 1));
    return Math.max(30, area * 20);
  }
  return 0;
}

// §12 real boarding/alighting: origin (boarding demand) and destination
// (alighting draw) catchment units around a single stop. Mirrors the
// per-route building scan in updateTransportSimulation, but for one stop in
// isolation - a building within radius of two nearby stops can count toward
// both (accepted simplification; the per-day claimed-riders tracking in
// simulateTransportVehiclesDaily is what actually prevents double-boarding).
// Catchment lookups used to walk every building record per stop, and they run per stop
// every game hour and for every stop of a route at each bus arrival - in 旺角 that was a
// ~500ms hitch every few seconds. The buildings are bucketed once into a coarse grid and each
// stop's answer memoised; both are rebuilt after TRANSPORT_CATCHMENT_INDEX_MS, which is well
// inside how fast the underlying population moves.
const TRANSPORT_CATCHMENT_INDEX_MS = 2000;
const TRANSPORT_CATCHMENT_CELL = TRANSPORT_STOP_CATCHMENT_RADIUS;
let transportCatchmentIndex = { at: -Infinity, cells: new Map(), stops: new Map() };

function buildTransportCatchmentIndex() {
  const cells = new Map();
  if (typeof buildingData !== 'undefined') {
    for (const id in buildingData) {
      const record = buildingData[id];
      if (!record || record.type === 'bus_depot') continue;
      const separator = id.indexOf(':');
      const anchorRow = Number(id.slice(0, separator));
      const anchorCol = Number(id.slice(separator + 1));
      const row = anchorRow + (Math.max(1, Number(record.footprintRows) || 1) - 1) / 2;
      const col = anchorCol + (Math.max(1, Number(record.footprintCols) || 1) - 1) / 2;
      // §14.4: UH (ultra-rich) residents don't ride the bus at all, not just
      // "don't count toward happiness" - they generate no boarding demand.
      const residents = record.type === 'residential' ? Math.max(0, Number(record.population) || 0) : 0;
      const originUnits = record.wealthTier !== 'UH' ? residents * TRANSPORT_RIDER_SHARE : 0;
      const destinationUnits = getTransportDestinationUnits(record);
      if (!residents && !destinationUnits) continue;
      const key = `${Math.floor(row / TRANSPORT_CATCHMENT_CELL)}:${Math.floor(col / TRANSPORT_CATCHMENT_CELL)}`;
      let cell = cells.get(key);
      if (!cell) cells.set(key, cell = []);
      cell.push({
        row, col, residents, originUnits, destinationUnits,
        returnUnits: destinationUnits * TRANSPORT_RIDER_SHARE,
      });
    }
  }
  transportCatchmentIndex = { at: Date.now(), cells, stops: new Map() };
  return transportCatchmentIndex;
}

function getTransportCatchmentIndex(now = Date.now()) {
  if (now - transportCatchmentIndex.at < TRANSPORT_CATCHMENT_INDEX_MS) return transportCatchmentIndex;
  return buildTransportCatchmentIndex();
}

function getTransportStopCatchmentUnits(stop) {
  // a stand-in stop whose riders are worked out elsewhere (a ferry route's far end off the map)
  if (stop?.fixedUnits) return stop.fixedUnits;
  if (!stop || typeof buildingData === 'undefined') {
    return { originUnits: 0, destinationUnits: 0, returnUnits: 0, residents: 0 };
  }
  const index = getTransportCatchmentIndex();
  if (stop.offMap) {
    const key = `offmap:${stop.id}`;
    if (!index.stops.has(key)) index.stops.set(key, getTransportOffMapStopUnits(stop));
    return index.stops.get(key);
  }
  // (a stop may reach further than a bus stop's: a ferry pier's riders walk to it - ferry.js)
  const radius = Number(stop.radius) > 0 ? Number(stop.radius) : TRANSPORT_STOP_CATCHMENT_RADIUS;
  // (and only some of the tiles in reach: a pier counts its own shore, not the far one - ferry.js)
  const memoKey = `${stop.id ?? ''}@${stop.row}:${stop.col}/${radius}${stop.acceptsKey ? `|${stop.acceptsKey}` : ''}`;
  const memo = index.stops.get(memoKey);
  if (memo) return memo;
  let originUnits = 0;
  let destinationUnits = 0;
  let returnUnits = 0;
  let residents = 0;
  const minCellRow = Math.floor((stop.row - radius) / TRANSPORT_CATCHMENT_CELL);
  const maxCellRow = Math.floor((stop.row + radius) / TRANSPORT_CATCHMENT_CELL);
  const minCellCol = Math.floor((stop.col - radius) / TRANSPORT_CATCHMENT_CELL);
  const maxCellCol = Math.floor((stop.col + radius) / TRANSPORT_CATCHMENT_CELL);
  for (let cellRow = minCellRow; cellRow <= maxCellRow; cellRow++) {
    for (let cellCol = minCellCol; cellCol <= maxCellCol; cellCol++) {
      const cell = index.cells.get(`${cellRow}:${cellCol}`);
      if (!cell) continue;
      for (const entry of cell) {
        if (Math.abs(stop.row - entry.row) + Math.abs(stop.col - entry.col) > radius) continue;
        if (stop.accepts && !stop.accepts(entry.row, entry.col)) continue;
        originUnits += entry.originUnits;
        destinationUnits += entry.destinationUnits;
        returnUnits += entry.returnUnits;
        residents += entry.residents;
      }
    }
  }
  const result = { originUnits, destinationUnits, returnUnits, residents };
  index.stops.set(memoKey, result);
  return result;
}

// §12 movement: a route's stops visited in round-trip cyclic order (forward
// through stopIds, then back through the interior stops) - the same shape
// as ensureTransportRouteRuntime's tile-level roundTripPath, but at stop
// granularity. vehicle.orderIndex indexes into this array.
function getTransportRouteCycleStops(route) {
  const stops = (route?.stopIds || []).map(getTransportStopById).filter(Boolean);
  if (stops.length < 2) return [];
  // (a 循環線 goes on round from its last stop to its first)
  if (isTransportRouteCircular(route)) return stops;
  return [...stops, ...stops.slice(1, -1).reverse()];
}

// Locate every stop-order point on the tile-level round-trip path. Repeated
// interior stops are deliberately found in sequence, first outbound and then
// inbound, so vehicle.orderIndex and the rendered tile always describe the
// same leg.
function getTransportRouteCycleStopPathIndices(route, runtime) {
  const cycleStops = getTransportRouteCycleStops(route);
  const path = runtime?.roundTripPath;
  if (cycleStops.length < 2 || !Array.isArray(path) || path.length < 2) return [];
  const indices = [];
  let searchFrom = 0;
  for (const stop of cycleStops) {
    let found = -1;
    for (let index = searchFrom; index < path.length; index++) {
      if (isTransportStopOnTile(stop, path[index])) {
        found = index;
        break;
      }
    }
    if (found < 0) return [];
    indices.push(found);
    searchFrom = found + 1;
  }
  return indices;
}

function getTransportVehiclePathPosition(vehicle, route = null, runtime = null) {
  if (!vehicle) return null;
  const state = getTransportExpansionState();
  const assignedRoute = route || state.routes.find((entry) => entry.id === vehicle.routeId);
  if (!assignedRoute) return null;
  ensureTransportRouteRuntime();
  const routeRuntime = runtime || transportRuntime.routeRuntime.get(assignedRoute.id);
  const path = routeRuntime?.roundTripPath;
  const stopIndices = getTransportRouteCycleStopPathIndices(assignedRoute, routeRuntime);
  if (!Array.isArray(path) || path.length < 2 || stopIndices.length < 2) return null;
  const orderIndex = ((vehicle.orderIndex % stopIndices.length) + stopIndices.length) % stopIndices.length;
  const startIndex = stopIndices[orderIndex];
  const nextIndex = stopIndices[(orderIndex + 1) % stopIndices.length];
  const segmentTiles = Math.max(
    1,
    nextIndex > startIndex ? nextIndex - startIndex : path.length - startIndex + nextIndex,
  );
  const distance = transportClamp(vehicle.progress, 0, 1) * segmentTiles;
  const positionAlongPath = (startIndex + distance) % path.length;
  const currentIndex = Math.floor(positionAlongPath) % path.length;
  return {
    path,
    currentIndex,
    progress: positionAlongPath - Math.floor(positionAlongPath),
    orderIndex,
    segmentTiles,
  };
}

// Continuous, authoritative movement measured in calendar days. game-clock.js
// calls this for each fraction of a day before firing the next daily arrival
// tick, which keeps queue growth and vehicle arrivals correctly ordered even
// at fast-forward speeds.
// §3 restore: scans forward from the vehicle's current position (in tiles,
// within the *current* stop-to-stop segment) for the nearest other present
// bus stop that isn't already one of the route's designated stops. Only
// consulted when the route opts in (route.pickupPassthroughStops) - most
// routes never pay this scan.
function findTransportOpportunisticStopWithinSegment(route, runtime, startIndex, segmentTiles, fromTiles) {
  const path = runtime.roundTripPath;
  const len = path.length;
  if (!Array.isArray(path) || len === 0) return null;
  const stopIdSet = new Set(route.stopIds);
  // (a bus at a passthrough stop is at a whole tile give or take rounding - 26.9999999 - and must
  // not find the stop it is standing at again, or it calls there for ever: bus-13/14 in the 太子
  // showcase sat at one, side by side, until 2026-11-28)
  const firstStep = Math.max(1, Math.floor(fromTiles + 1e-6) + 1);
  for (let steps = firstStep; steps < segmentTiles; steps++) {
    const tile = path[(startIndex + steps) % len];
    const stop = getTransportStopAt(tile.row, tile.col, { presentOnly: true });
    if (stop && !stopIdSet.has(stop.id)) return { stop, tilesFromStart: steps };
  }
  return null;
}

// Convert the shared road traffic step to the movement units used below.
// This runs independently of sprite visibility, including zoomed-out buses.
function advanceTransportVehicleMovement(scene, delta) {
  const amount = computeTrafficProgressAmount(
    delta,
    typeof simPaused !== 'undefined' && simPaused,
    getVehicleVisualSpeedMultiplier(),
  );
  advanceTransportVehiclesByDisplayMinutes(amount * TRANSPORT_MINUTES_PER_ROAD_TILE, scene);
}

// Where a bus is along its route's round trip, in tiles from the path's start.
function getTransportVehicleRoutePositionTiles(vehicle, stopIndices, pathLength) {
  const count = stopIndices.length;
  const orderIndex = ((vehicle.orderIndex % count) + count) % count;
  const startIndex = stopIndices[orderIndex];
  const nextIndex = stopIndices[(orderIndex + 1) % count];
  const segmentTiles = Math.max(1, nextIndex > startIndex ? nextIndex - startIndex : pathLength - startIndex + nextIndex);
  return (startIndex + transportClamp(vehicle.progress, 0, 1) * segmentTiles) % pathLength;
}

// How far ahead along the route the next bus of the same route is (Infinity if none counts). Two at
// one spot: the one earlier in the fleet list is ahead. A bus away on a 區外站's off-map leg is not
// on the road. A route too short for its buses to keep their gaps is left alone (they would wait on
// each other round the loop for ever).
function getTransportRouteGapAhead(vehicle, routeVehicles, stopIndices, pathLength, cycleStops) {
  if (routeVehicles.length < 2 || routeVehicles.length * TRANSPORT_BUS_MIN_GAP_TILES >= pathLength * 0.8) return Infinity;
  const here = getTransportVehicleRoutePositionTiles(vehicle, stopIndices, pathLength);
  const myRank = routeVehicles.indexOf(vehicle);
  let gap = Infinity;
  routeVehicles.forEach((other, rank) => {
    if (other === vehicle) return;
    if (other.dwellMinutesRemaining > 0 && !(other.progress > 0)
      && getTransportOffMapLegTiles(cycleStops[((other.orderIndex % cycleStops.length) + cycleStops.length) % cycleStops.length]) > 0) return;
    let ahead = (getTransportVehicleRoutePositionTiles(other, stopIndices, pathLength) - here + pathLength) % pathLength;
    if (ahead < 1e-9) {
      if (rank > myRank) return;
      ahead = 0;
    }
    if (ahead < gap) gap = ahead;
  });
  return gap;
}

// A bus does not drive into the traffic on screen in front of it (traffic-visuals.js), as the cars do
// not drive into it: the furthest it may go on this leg (tile progress) behind the car ahead on the
// leg or already on the tile beyond, and short of a junction a car is crossing. null: clear. The
// cars exist only on screen, so a bus out of view runs on its timetable; one held up waits at most
// TRANSPORT_TRAFFIC_PATIENCE_MINUTES, then goes on (no jam holds a route for ever).
const TRANSPORT_TRAFFIC_PATIENCE_MINUTES = 3;
function getTransportTrafficAheadLimit(scene, current, next, tileProgress, vehicleId = null, afterNext = null) {
  // the cars, and the other buses on screen (any route: where routes share a road or cross)
  const cars = [
    ...(scene?.trafficVisualState?.vehicles || []),
    ...(scene?.trafficVisualState?.lorries?.list || []),
    ...(scene?.transportVisualState?.vehicles || []).filter((visual) => visual.vehicleId !== vehicleId),
  ];
  if (!cars.length || typeof trafficTileBucketKey !== 'function') return null;
  const progressOf = (car) => (Number.isFinite(car.renderedProgress) ? car.renderedProgress : Number(car.progress) || 0);
  const bus = typeof TRAFFIC_MODEL_BY_ID !== 'undefined' ? TRAFFIC_MODEL_BY_ID.get('bus_kmb') : null;
  const busFactor = bus?.headwayFactor ?? 1.35;
  const busHalf = (bus?.lengthTiles ?? 0.76) / 2;
  const unit = typeof TRAFFIC_VISUAL_CONFIG !== 'undefined' ? TRAFFIC_VISUAL_CONFIG.minimumHeadwayTiles : 0.65;
  const currentKey = trafficTileBucketKey(current);
  const nextKey = trafficTileBucketKey(next);
  const dr = next.row - current.row, dc = next.col - current.col;
  let limit = null;
  const cap = (value) => { if (limit === null || value < limit) limit = value; };
  for (const car of cars) {
    if (!car.current || !car.next) continue;
    const carKey = trafficTileBucketKey(car.current);
    const carNextKey = trafficTileBucketKey(car.next);
    const headway = unit * Math.max(busFactor, Number(car.model?.headwayFactor) || 1);
    const carHalf = (Number(car.model?.lengthTiles) || 0.3) / 2;
    const across = (car.next.row - car.current.row) * dr + (car.next.col - car.current.col) * dc === 0;
    // (turning on the junction ahead, whichever way it came: in the way too)
    const turning = !!car.leg && car.leg.turn !== 'straight';
    const carProgress = progressOf(car);
    if (carKey === currentKey && carNextKey === nextKey) {
      if (carProgress > tileProgress) cap(carProgress - headway);
    } else if (carKey === nextKey && carNextKey === currentKey && car.leg?.turn === 'uturn' && carProgress <= 0.5) {
      // about to turn back there (a bus at its terminus): it stands in this lane, facing on
      cap(1 - headway);
    } else if (carKey === nextKey && carNextKey !== currentKey) {
      if (!across) cap(1 + carProgress - headway);
      if ((across || turning) && carProgress < 0.5 + carHalf && tileProgress + busHalf < 0.5) cap(0.5 - busHalf - 0.04);
    } else if (carNextKey === nextKey && across && carProgress + carHalf > 0.5 && tileProgress + busHalf < 0.5) {
      cap(0.5 - busHalf - 0.04);
    } else if (carNextKey === nextKey && carKey !== currentKey && afterNext && Array.isArray(car.cycle) && tileProgress + busHalf < 0.5) {
      // two buses coming to one junction from different ways, both turning out by the same road: the
      // one further from it waits
      const theirs = car.cycle[(car.currentIndex + 2) % car.cycle.length];
      const nearer = carProgress > tileProgress || (carProgress === tileProgress && String(car.vehicleId) < String(vehicleId));
      if (theirs && trafficTileBucketKey(theirs) === trafficTileBucketKey(afterNext) && nearer) cap(0.5 - busHalf - 0.04);
    }
  }
  return limit;
}

// Authoritative movement, including stop dwell, boarding and mileage. Check
// every tile crossed so a large step cannot skip a signal on a later leg.
function advanceTransportVehiclesByDisplayMinutes(displayMinutes, scene = null) {
  const elapsedMinutes = Math.max(0, Number(displayMinutes) || 0);
  if (elapsedMinutes <= 0 || !isTransportExpansionActive() || isTransportSevereWeather()) return;
  ensureTransportRouteRuntime();
  const state = getTransportExpansionState();
  const byRoute = new Map();
  state.vehicles.forEach((vehicle) => {
    if (vehicle.status !== 'active' || !vehicle.routeId) return;
    if (!byRoute.has(vehicle.routeId)) byRoute.set(vehicle.routeId, []);
    byRoute.get(vehicle.routeId).push(vehicle);
  });
  for (const vehicle of state.vehicles) {
    if (vehicle.status !== 'active') continue;
    const route = state.routes.find((entry) => entry.id === vehicle.routeId);
    const runtime = route ? transportRuntime.routeRuntime.get(route.id) : null;
    if (!route || !runtime || runtime.status !== 'active') continue;
    const cycleStops = getTransportRouteCycleStops(route);
    const stopIndices = getTransportRouteCycleStopPathIndices(route, runtime);
    if (cycleStops.length < 2 || stopIndices.length !== cycleStops.length) continue;

    vehicle.orderIndex = ((vehicle.orderIndex % cycleStops.length) + cycleStops.length) % cycleStops.length;
    vehicle.progress = transportClamp(vehicle.progress, 0, 1);
    const vehicleClass = getTransportVehicleClass(vehicle.classId);
    const minutesPerTile = TRANSPORT_MINUTES_PER_ROAD_TILE / Math.max(0.05, vehicleClass.speedFactor || 1);
    let minutesRemaining = elapsedMinutes;
    let travelled = 0;
    let transitions = 0;
    const arriveAt = (stop) => {
      dwellTransportVehicleAtStop(vehicle, route, stop);
      vehicle.dwellMinutesRemaining = TRANSPORT_MINUTES_PER_STOP;
      // 區外站: the leg out and back, run off the map at the bus's own pace
      const legTiles = getTransportOffMapLegTiles(stop);
      if (legTiles > 0) {
        vehicle.dwellMinutesRemaining += legTiles * 2 * minutesPerTile;
        travelled += legTiles * 2;
      }
    };
    while (minutesRemaining > 0.000001 && transitions < 1000) {
      // still standing at the last stop
      if (vehicle.dwellMinutesRemaining > 0) {
        const hold = Math.min(minutesRemaining, vehicle.dwellMinutesRemaining);
        vehicle.dwellMinutesRemaining -= hold;
        minutesRemaining -= hold;
        if (minutesRemaining <= 0.000001) break;
      }
      const startIndex = stopIndices[vehicle.orderIndex];
      const nextOrderIndex = (vehicle.orderIndex + 1) % cycleStops.length;
      const nextIndex = stopIndices[nextOrderIndex];
      const segmentTiles = Math.max(
        1,
        nextIndex > startIndex
          ? nextIndex - startIndex
          : runtime.roundTripPath.length - startIndex + nextIndex,
      );
      const positionTiles = vehicle.progress * segmentTiles;
      let targetTiles = segmentTiles;
      let opportunisticStop = null;
      if (route.pickupPassthroughStops) {
        const found = findTransportOpportunisticStopWithinSegment(
          route, runtime, startIndex, segmentTiles, positionTiles,
        );
        if (found) {
          targetTiles = found.tilesFromStart;
          opportunisticStop = found.stop;
        }
      }
      const tilesToTarget = Math.max(0, targetTiles - positionTiles);
      if (tilesToTarget <= 0.000001) {
        if (opportunisticStop) {
          arriveAt(opportunisticStop);
        } else {
          vehicle.progress = 0;
          vehicle.orderIndex = nextOrderIndex;
          arriveAt(cycleStops[vehicle.orderIndex]);
        }
        transitions++;
        continue;
      }
      const tileOffset = Math.floor(positionTiles + 1e-9);
      const tileProgress = Math.max(0, positionTiles - tileOffset);
      const current = runtime.roundTripPath[(startIndex + tileOffset) % runtime.roundTripPath.length];
      const next = runtime.roundTripPath[(startIndex + tileOffset + 1) % runtime.roundTripPath.length];
      const hold = typeof getTrafficSignalHoldProgress === 'function'
        ? getTrafficSignalHoldProgress(scene, current, next, tileProgress)
        : null;
      let allowed = hold === null ? 1 - tileProgress : Math.max(0, hold - tileProgress);
      if (allowed <= 1e-9) break;
      // behind the traffic in front of it, for a while
      if ((Number(vehicle.trafficHoldMinutes) || 0) < TRANSPORT_TRAFFIC_PATIENCE_MINUTES) {
        const afterNext = runtime.roundTripPath[(startIndex + tileOffset + 2) % runtime.roundTripPath.length];
        const traffic = getTransportTrafficAheadLimit(scene, current, next, tileProgress, vehicle.id, afterNext);
        if (traffic !== null) allowed = Math.min(allowed, Math.max(0, traffic - tileProgress));
        if (allowed <= 1e-9) {
          vehicle.trafficHoldMinutes = (Number(vehicle.trafficHoldMinutes) || 0) + minutesRemaining;
          break;
        }
      }
      // no closer than TRANSPORT_BUS_MIN_GAP_TILES to the bus ahead on the route
      const room = getTransportRouteGapAhead(vehicle, byRoute.get(vehicle.routeId) || [], stopIndices, runtime.roundTripPath.length, cycleStops)
        - TRANSPORT_BUS_MIN_GAP_TILES;
      if (room <= 1e-9) break;
      const slopeFactor = scene && typeof getTrafficLegSurfaceLifts === 'function'
        ? getTrafficLegSpeedFactor({ surfaceLifts: getTrafficLegSurfaceLifts(current, next) })
        : 1;
      const legMinutesPerTile = minutesPerTile / slopeFactor;
      const step = Math.min(minutesRemaining / legMinutesPerTile, tilesToTarget, allowed, room);
      vehicle.passengerDistanceTiles = Math.max(
        0,
        Number(vehicle.passengerDistanceTiles) || 0,
      ) + vehicle.passengersAboard * step;
      vehicle.progress += step / segmentTiles;
      if (step > 1e-6) vehicle.trafficHoldMinutes = 0;
      travelled += step;
      minutesRemaining -= step * legMinutesPerTile;
      transitions++;
      if (step < tilesToTarget - 0.000001) continue;
      if (opportunisticStop) {
        arriveAt(opportunisticStop);
      } else {
        vehicle.progress = 0;
        vehicle.orderIndex = nextOrderIndex;
        arriveAt(cycleStops[vehicle.orderIndex]);
      }
      transitions++;
    }
    vehicle.odometerTiles = Math.max(0, Number(vehicle.odometerTiles) || 0) + travelled;
    vehicle.tilesThisMonth = Math.max(0, Number(vehicle.tilesThisMonth) || 0) + travelled;
  }
}

// Driven from game-clock.js's advanceGameTimeOfDay with the environmental
// minutes the frame covered (minute 0 of the environmental clock is 06:00 on
// the sky). Maintenance, commuter accrual and breakdowns use this clock;
// movement and dwell use the shared road traffic step in the scene update.
function advanceTransportClock(fromMinutes, toMinutes) {
  if (!isTransportExpansionActive()) return;
  const from = Math.max(0, Number(fromMinutes) || 0);
  const to = Math.max(from, Number(toMinutes) || 0);
  if (to <= from) return;
  advanceTransportVehicleMaintenance(to - from);
  const firstHour = Math.floor(from / TRANSPORT_DISPLAY_MINUTES_PER_HOUR) + 1;
  const lastHour = Math.floor(to / TRANSPORT_DISPLAY_MINUTES_PER_HOUR);
  const dayStartHour = typeof GAME_DAY_START_MINUTES === 'number'
    ? Math.floor(GAME_DAY_START_MINUTES / TRANSPORT_DISPLAY_MINUTES_PER_HOUR)
    : 6;
  for (let hour = firstHour; hour <= lastHour; hour++) {
    accrueTransportStopCommutersForHour((hour + dayStartHour) % 24);
    rollTransportVehicleBreakdowns();
  }
  // 渡海小輪 (ferry.js): its piers' queues and every berthing in the span, on the same clock
  if (typeof advanceFerryClock === 'function') advanceFerryClock(from, to);
  // 地鐵 (metro.js): its stations' queues and every call in the span
  if (typeof advanceMetroClock === 'function') advanceMetroClock(from, to);
  // 電車 (tram-lines.js): its stops' queues and every call
  if (typeof advanceTramClock === 'function') advanceTramClock(from, to);
  // 輕鐵 (light-rail-lines.js): its stations' queues
  if (typeof advanceLightRailClock === 'function') advanceLightRailClock(from, to);
}

function getTransportQueueRevision() {
  return transportRuntime.queueRevision;
}

function getTransportFareDemandFactor(fare) {
  return transportClamp(1 - 0.12 * (normalizeTransportFare(fare) - TRANSPORT_DEFAULT_FARE), 0.55, 1.18);
}

function getTransportFrequencyFactor(headwayMinutes) {
  return transportClamp(20 / Math.max(1, Number(headwayMinutes) || 1), 0.35, 1);
}

// §13: kept as the demand-ceiling estimator (route editor's "potential
// ridership" preview) - real per-vehicle trips (§12) will eventually be what
// actually generates revenue, but this formula shape still stands in for
// that until then, now driven by the route's vehicleClassId (§9) instead of
// the old flat aggregate constants.
function computeTransportRouteMetrics(options = {}) {
  const potentialPassengers = Math.max(0, Math.round(Number(options.potentialPassengers) || 0));
  const outboundTiles = Math.max(1, Math.round(Number(options.outboundTiles) || 1));
  const stopCount = Math.max(2, Math.round(Number(options.stopCount) || 2));
  const effectiveBuses = Math.max(0, Math.round(Number(options.effectiveBuses) || 0));
  const fare = normalizeTransportFare(options.fare ?? TRANSPORT_DEFAULT_FARE);
  const vehicleClass = getTransportVehicleClass(options.classId);
  const averageTraffic = transportClamp(options.averageTraffic, 0, 1);
  const weatherAvailability = transportClamp(options.weatherAvailability ?? 1, 0, 1);
  const roundTripTiles = outboundTiles * 2;
  const roundTripMinutes = roundTripTiles * TRANSPORT_MINUTES_PER_ROAD_TILE
    + stopCount * 2 * TRANSPORT_MINUTES_PER_STOP;
  const headwayMinutes = effectiveBuses > 0 ? roundTripMinutes / effectiveBuses : 0;
  const frequencyFactor = effectiveBuses > 0 ? getTransportFrequencyFactor(headwayMinutes) : 0;
  const reliability = transportClamp((1 - averageTraffic * 0.35) * weatherAvailability, 0, 1);
  const demandAfterService = potentialPassengers
    * frequencyFactor
    * getTransportFareDemandFactor(fare)
    * reliability;
  const capacity = effectiveBuses * vehicleClass.monthlyRidershipCap;
  const monthlyPassengers = Math.max(0, Math.round(Math.min(demandAfterService, capacity)));
  // Two-stop services charge the full end-to-end distance. On routes with
  // intermediate stops, half the outbound path is a stable planning estimate;
  // live revenue always uses each vehicle's measured passenger distance.
  const averageFareDistanceTiles = stopCount <= 2
    ? outboundTiles
    : Math.max(1, outboundTiles / 2);
  const quality = potentialPassengers > 0
    ? transportClamp(monthlyPassengers / potentialPassengers, 0, 1)
    : 0;
  const loadFactor = capacity > 0 ? transportClamp(monthlyPassengers / capacity, 0, 2) : 0;
  const revenue = transportRoundMoney(calculateTransportFareRevenue(
    monthlyPassengers, fare, averageFareDistanceTiles,
  ));
  const cost = transportRoundMoney(
    effectiveBuses
    * (vehicleClass.monthlyUpkeep + vehicleClass.tileRunningCost * TRANSPORT_ESTIMATED_TILES_PER_MONTH)
    * weatherAvailability,
  );
  return {
    potentialPassengers,
    monthlyPassengers,
    loadFactor,
    reliability,
    headwayMinutes,
    waitMinutes: headwayMinutes / 2,
    roundTripMinutes,
    averageFareDistanceTiles,
    revenue,
    cost,
    net: revenue - cost,
    quality,
    effectiveBuses,
  };
}

function isTransportSevereWeather() {
  const stage = typeof city === 'undefined' ? 'none' : city.weather?.typhoonStage;
  return ['signal8', 'signal9', 'signal10'].includes(stage);
}

function recordTransportDailyAvailability() {
  const state = getTransportExpansionState();
  if (!isTransportExpansionActive()) return;
  const key = `${city.year}:${city.month}:${city.day}`;
  if (state.lastWeatherDayKey === key) return;
  state.lastWeatherDayKey = key;
  if (isTransportSevereWeather()) {
    state.weatherSuspendedDaysThisMonth = Math.min(getTransportDaysInMonth(), state.weatherSuspendedDaysThisMonth + 1);
  }
}

function getTransportRouteRuntime(routeId) {
  return transportRuntime.routeRuntime.get(routeId) ?? null;
}

function ensureTransportRouteRuntime() {
  if (transportRuntime.dirtyStops) syncTransportStops();
  if (!transportRuntime.dirtyNetwork && transportRuntime.dirtyRouteIds.size === 0) return;
  const state = getTransportExpansionState();
  const connectedDepots = getConnectedCommissionedTransportDepots();
  const previousRuntime = transportRuntime.routeRuntime;
  const nextRuntime = new Map();

  for (const route of state.routes) {
    const previous = previousRuntime.get(route.id);
    const rebuildPath = transportRuntime.dirtyNetwork
      || transportRuntime.dirtyRouteIds.has(route.id)
      || !previous;
    let status = route.status === 'suspended' ? 'suspended' : 'active';
    let brokenReason = '';
    let brokenPoint = null;
    const stops = route.stopIds.map(getTransportStopById);
    if (stops.length < 2 || stops.some((stop) => !stop || !isTransportStopPresent(stop))) {
      status = 'broken';
      brokenReason = 'missingStop';
      const missing = stops.find((stop) => !stop || !isTransportStopPresent(stop));
      if (missing) brokenPoint = { row: missing.row, col: missing.col };
    }
    let path = null;
    let returnPath = null;
    const circular = isTransportRouteCircular(route);
    if (status === 'active') {
      if (rebuildPath) {
        // (a 循環線: one way round, through every stop and on from the last back to the first)
        const result = buildTransportRoutePathResult(getTransportRoutePlannedStopIds(route));
        path = result.path;
        brokenPoint = result.brokenPoint;
        // The inbound leg is planned on its own through the stops in reverse, not by
        // retracing the outbound tiles backwards: widened roads are one-way per lane
        // (getRoadCarriagewayBand), so the way out is not necessarily a legal way back.
        if (path && !circular) {
          const back = buildTransportRoutePathResult([...route.stopIds].reverse());
          returnPath = back.path;
          if (!returnPath) brokenPoint = back.brokenPoint;
        }
      } else {
        path = previous.path;
        returnPath = previous.returnPath ?? null;
        brokenPoint = previous.brokenPoint ?? null;
      }
      if (!path || (!circular && !returnPath)) {
        status = 'broken';
        brokenReason = 'noPath';
      }
    }
    if (status === 'active' && connectedDepots.length === 0) {
      status = 'broken';
      brokenReason = 'needsDepot';
    }
    const effectiveBuses = status === 'active' ? getTransportRouteEffectiveVehicleCount(route.id) : 0;
    if (status === 'active' && effectiveBuses <= 0) {
      status = 'broken';
      brokenReason = 'fleetCapacity';
    }
    nextRuntime.set(route.id, {
      routeId: route.id,
      status,
      brokenReason,
      brokenPoint,
      path,
      returnPath,
      // Outbound through every stop, then the separately-planned inbound leg minus its
      // two ends (they are the outbound's last and first tiles) — the cycle wraps back
      // to path[0]. The inbound leg passes the interior stops in reverse order, matching
      // getTransportRouteCycleStops.
      // A 循環線's way is one lap: it ends back on its first stop's tile, which the cycle wraps to.
      roundTripPath: circular
        ? (path && path.length >= 3 ? path.slice(0, -1) : null)
        : path && returnPath && path.length >= 2
          ? [...path, ...returnPath.slice(1, -1)]
          : null,
      circular,
      effectiveBuses,
      coveredBuildingIds: rebuildPath ? [] : Array.from(previous?.coveredBuildingIds || []),
      stats: normalizeTransportStats(route.lastStats),
    });
  }
  transportRuntime.routeRuntime = nextRuntime;
  transportRuntime.dirtyNetwork = false;
  transportRuntime.dirtyRouteIds.clear();
}

function updateTransportSimulation() {
  updateTransportUnlockState();
  transportRuntime.buildingModeShare.clear();
  transportRuntime.landValueBonus.clear();
  transportRuntime.happinessBonus = 0;
  transportRuntime.commercialDemandBonus = 0;
  transportRuntime.industrialDemandBonus = 0;
  transportRuntime.summary = createEmptyTransportSummary();
  if (!isTransportExpansionActive()) {
    transportRuntime.routeRuntime.clear();
    transportRuntime.dirtyDemand = false;
    return transportRuntime.summary;
  }

  seedLegacyTransportWaitingQueues();

  ensureTransportRouteRuntime();
  const state = getTransportExpansionState();
  const weatherAvailability = transportClamp(1 - state.weatherSuspendedDaysThisMonth / getTransportDaysInMonth(), 0, 1);
  const currentlySuspendedForWeather = isTransportSevereWeather();
  const residentialBenefits = new Map();
  // homes within walking range of a running route, however good the service
  const residentialReached = new Set();
  const commercialBenefits = new Map();
  const industrialBenefits = new Map();
  let reliabilityTotal = 0;
  let qualityTotal = 0;
  let activeRoutes = 0;
  let monthlyPassengers = 0;

  for (const route of state.routes) {
    const runtime = transportRuntime.routeRuntime.get(route.id);
    if (!runtime || runtime.status !== 'active' || !runtime.path) {
      route.lastStats = normalizeTransportStats({ effectiveBuses: runtime?.effectiveBuses ?? 0 });
      if (runtime) runtime.stats = route.lastStats;
      continue;
    }
    const stops = route.stopIds.map(getTransportStopById).filter(Boolean);
    const assignments = [];
    let originUnits = 0;
    let destinationUnits = 0;
    if (typeof buildingData !== 'undefined') {
      for (const [id, record] of Object.entries(buildingData)) {
        if (!record || record.type === 'bus_depot') continue;
        const separator = id.indexOf(':');
        const anchorRow = Number(id.slice(0, separator));
        const anchorCol = Number(id.slice(separator + 1));
        const row = anchorRow + (Math.max(1, Number(record.footprintRows) || 1) - 1) / 2;
        const col = anchorCol + (Math.max(1, Number(record.footprintCols) || 1) - 1) / 2;
        let nearestStop = null;
        let nearestDistance = Infinity;
        for (const stop of stops) {
          const distance = Math.abs(stop.row - row) + Math.abs(stop.col - col);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestStop = stop;
          }
        }
        if (!nearestStop || nearestDistance > TRANSPORT_STOP_CATCHMENT_RADIUS) continue;
        const origin = record.type === 'residential'
          ? Math.max(0, Number(record.population) || 0) * TRANSPORT_RIDER_SHARE
          : 0;
        const destination = getTransportDestinationUnits(record);
        if (origin <= 0 && destination <= 0) continue;
        originUnits += origin;
        destinationUnits += destination;
        assignments.push({ id, row, col, record, origin, destination });
      }
    }

    const potentialPassengers = Math.max(0, Math.round(Math.min(originUnits, destinationUnits)));
    let averageTraffic = 0;
    if (typeof trafficMap !== 'undefined' && runtime.path.length > 0) {
      averageTraffic = runtime.path.reduce((sum, tile) => (
        sum + Math.max(0, Number(trafficMap[tile.row]?.[tile.col]) || 0)
      ), 0) / runtime.path.length;
    }
    // §12/§14.1: route.lastStats is now real accrued data from per-vehicle
    // arrivals (advanceTransportVehiclesByDisplayMinutes), not the aggregate
    // formula - the same numbers driving traffic relief/happiness/demand
    // now reflect actual usage, not an estimate. potentialPassengers/
    // capacity are prorated to "so far this month" so quality/loadFactor
    // stay meaningful mid-month instead of reading as near-zero on day 1.
    // computeTransportRouteMetrics remains available separately as the
    // route editor's "potential ridership" ceiling preview (§13).
    const dayFraction = getTransportMonthDayFraction();
    const potentialSoFar = potentialPassengers * dayFraction;
    const capacitySoFar = runtime.effectiveBuses * getTransportRouteRidershipCapPerBus(route) * dayFraction;
    const servedPassengers = route.monthToDatePassengers;
    const averageFareDistanceTiles = servedPassengers > 0
      ? (Math.max(0, Number(route.monthToDatePassengerTiles) || 0) / servedPassengers)
      : 0;
    const reliability = transportClamp((1 - averageTraffic * 0.35) * weatherAvailability, 0, 1);
    const quality = potentialSoFar > 0 ? transportClamp(servedPassengers / potentialSoFar, 0, 1) : 0;
    const loadFactor = capacitySoFar > 0 ? transportClamp(servedPassengers / capacitySoFar, 0, 2) : 0;
    const revenue = route.monthToDateRevenue;
    const cost = getTransportRouteAccruedCost(route, dayFraction);
    // Headway/wait are pure route-geometry figures (unaffected by real vs.
    // estimated ridership) - still worth showing in the route card.
    // (a 循環線's lap passes each stop once, its way the whole loop)
    const legs = runtime.circular ? 1 : 2;
    const roundTripMinutes = (runtime.path.length - 1) * legs * TRANSPORT_MINUTES_PER_ROAD_TILE
      + stops.length * legs * TRANSPORT_MINUTES_PER_STOP;
    const headwayMinutes = runtime.effectiveBuses > 0 ? roundTripMinutes / runtime.effectiveBuses : 0;
    const stats = normalizeTransportStats({
      potentialPassengers,
      monthlyPassengers: servedPassengers,
      offMapPassengers: route.monthToDateOffMapPassengers,
      loadFactor,
      reliability,
      headwayMinutes,
      waitMinutes: headwayMinutes / 2,
      roundTripMinutes,
      averageFareDistanceTiles,
      revenue,
      cost,
      net: revenue - cost,
      quality,
      effectiveBuses: runtime.effectiveBuses,
    });
    const benefitQuality = quality * transportClamp(loadFactor / 0.35, 0, 1);
    route.lastStats = stats;
    runtime.stats = stats;
    runtime.coveredBuildingIds = assignments.map((entry) => entry.id);
    for (const assignment of assignments) {
      if (assignment.record.type === 'residential') residentialReached.add(assignment.id);
    }
    runtime.currentlySuspendedForWeather = currentlySuspendedForWeather;
    activeRoutes++;
    monthlyPassengers += servedPassengers;
    reliabilityTotal += reliability;
    qualityTotal += benefitQuality;

    if (!currentlySuspendedForWeather && benefitQuality > 0) {
      for (const assignment of assignments) {
        if (assignment.record.type === 'residential' || assignment.record.type === 'commercial'
          || assignment.record.type === 'industrial') {
          const share = Math.min(
            TRANSPORT_TRAFFIC_RELIEF_MAX,
            benefitQuality * TRANSPORT_TRAFFIC_RELIEF_MAX,
          );
          transportRuntime.buildingModeShare.set(
            assignment.id,
            Math.max(transportRuntime.buildingModeShare.get(assignment.id) || 0, share),
          );
        }
        // §14.4: UH (ultra-rich) residents never contribute to the transit
        // happiness bonus, however well-served their building is - they
        // don't ride the bus. L/M/H residents do.
        if (assignment.origin > 0 && assignment.record.type === 'residential'
          && assignment.record.wealthTier !== 'UH') {
          residentialBenefits.set(
            assignment.id,
            Math.max(residentialBenefits.get(assignment.id) || 0, benefitQuality),
          );
        }
        if (assignment.record.type === 'commercial') {
          commercialBenefits.set(
            assignment.id,
            Math.max(commercialBenefits.get(assignment.id) || 0, benefitQuality),
          );
        }
        // §14.3: industrial demand boost - only counts an industrial
        // building whose nearest stop is served by an active route (this
        // loop already only runs for active routes' assignments).
        if (assignment.record.type === 'industrial') {
          industrialBenefits.set(
            assignment.id,
            Math.max(industrialBenefits.get(assignment.id) || 0, benefitQuality),
          );
        }
      }
      for (const stop of stops) {
        for (let dr = -TRANSPORT_STOP_CATCHMENT_RADIUS; dr <= TRANSPORT_STOP_CATCHMENT_RADIUS; dr++) {
          for (let dc = -TRANSPORT_STOP_CATCHMENT_RADIUS; dc <= TRANSPORT_STOP_CATCHMENT_RADIUS; dc++) {
            const distance = Math.abs(dr) + Math.abs(dc);
            if (distance > TRANSPORT_STOP_CATCHMENT_RADIUS) continue;
            const row = stop.row + dr;
            const col = stop.col + dc;
            if (typeof isInsideMap === 'function' && !isInsideMap(row, col)) continue;
            const bonus = benefitQuality * TRANSPORT_LAND_VALUE_BONUS_MAX
              * (1 - distance / (TRANSPORT_STOP_CATCHMENT_RADIUS + 1));
            const key = getTransportStopKey(row, col);
            transportRuntime.landValueBonus.set(
              key,
              Math.max(transportRuntime.landValueBonus.get(key) || 0, bonus),
            );
          }
        }
      }
    }
  }

  // 地鐵 (metro.js): its stations' land value, traffic relief and the homes, shops and works they serve
  if (typeof applyMetroCityEffects === 'function') {
    const metro = applyMetroCityEffects({
      landValueBonus: transportRuntime.landValueBonus,
      buildingModeShare: transportRuntime.buildingModeShare,
      residentialBenefits, residentialReached, commercialBenefits, industrialBenefits,
      keyOf: getTransportStopKey,
    });
    activeRoutes += metro.lines;
    qualityTotal += metro.quality;
  }

  let coveredResidentialPopulation = 0;
  for (const [id, quality] of residentialBenefits) {
    coveredResidentialPopulation += Math.max(0, Number(buildingData[id]?.population) || 0) * quality;
  }
  const residentialCoverage = typeof city === 'undefined' || city.population <= 0
    ? 0
    : transportClamp(coveredResidentialPopulation / city.population, 0, 1);
  // What the player reads as 住宅覆蓋: the share of residents a stop on a running route
  // reaches. residentialCoverage above is that weighted by service quality - it drives the
  // happiness bonus, but shown as coverage it read 0% beside eleven working routes.
  let reachedResidentialPopulation = 0;
  for (const id of residentialReached) {
    reachedResidentialPopulation += Math.max(0, Number(buildingData[id]?.population) || 0);
  }
  const residentialReach = typeof city === 'undefined' || city.population <= 0
    ? 0
    : transportClamp(reachedResidentialPopulation / city.population, 0, 1);
  const averageQuality = activeRoutes > 0 ? qualityTotal / activeRoutes : 0;
  transportRuntime.happinessBonus = Math.min(
    TRANSPORT_HAPPINESS_BONUS_MAX,
    residentialCoverage * averageQuality * TRANSPORT_HAPPINESS_BONUS_MAX,
  );
  const commercialCount = Math.max(1, Number(typeof city === 'undefined' ? 1 : city.commercialCount) || 1);
  const commercialCoverage = transportClamp(commercialBenefits.size / commercialCount, 0, 1);
  transportRuntime.commercialDemandBonus = Math.min(
    TRANSPORT_COMMERCIAL_DEMAND_BONUS_MAX,
    commercialCoverage * averageQuality * TRANSPORT_COMMERCIAL_DEMAND_BONUS_MAX,
  );
  const industrialCount = Math.max(1, Number(typeof city === 'undefined' ? 1 : city.industrialCount) || 1);
  const industrialCoverage = transportClamp(industrialBenefits.size / industrialCount, 0, 1);
  transportRuntime.industrialDemandBonus = Math.min(
    TRANSPORT_INDUSTRIAL_DEMAND_BONUS_MAX,
    industrialCoverage * averageQuality * TRANSPORT_INDUSTRIAL_DEMAND_BONUS_MAX,
  );
  const connectedDepots = getConnectedCommissionedTransportDepots().length;
  transportRuntime.summary = {
    activeRoutes,
    totalRoutes: state.routes.length,
    monthlyPassengers,
    averageReliability: activeRoutes > 0 ? reliabilityTotal / activeRoutes : 0,
    residentialCoverage,
    residentialReach,
    serviceQuality: averageQuality,
    connectedDepots,
    fleetCapacity: connectedDepots * TRANSPORT_DEPOT_CAPACITY,
    fleetAllocated: Array.from(transportRuntime.routeRuntime.values())
      .reduce((sum, runtime) => sum + runtime.effectiveBuses, 0),
  };
  transportRuntime.dirtyDemand = false;
  return transportRuntime.summary;
}

// The month a settlement reports on: the one that just ended. Settlement runs as the
// calendar turns (game-clock.js), with city.month already the new month.
function getTransportEndedMonth() {
  const year = typeof city === 'undefined' ? 0 : city.year;
  const month = typeof city === 'undefined' ? 1 : city.month;
  return month > 1 ? { year, month: month - 1 } : { year: year - 1, month: 12 };
}

// v3 -> v4: history used to be labelled with the month a settlement ran in, the month
// after the one it covered. Each entry moves back to its own month, once.
function shiftTransportHistoryMonthBack(entries) {
  return (Array.isArray(entries) ? entries : []).map((entry) => {
    if (!entry || typeof entry !== 'object') return entry;
    const month = Math.floor(Number(entry.month) || 1);
    return month > 1 ? { ...entry, month: month - 1 } : { ...entry, year: Math.floor(Number(entry.year) || 0) - 1, month: 12 };
  });
}

function settleTransportMonth() {
  const state = getTransportExpansionState();
  const monthIndex = typeof city === 'undefined' ? 0 : city.year * 12 + city.month - 1;
  if (state.lastSettledMonthIndex === monthIndex) return state.lastFinancials;
  state.lastSettledMonthIndex = monthIndex;
  if (!isTransportExpansionActive()) {
    state.lastFinancials = createEmptyTransportFinancials();
    state.lastModeTotals = {};
    state.weatherSuspendedDaysThisMonth = 0;
    return state.lastFinancials;
  }
  updateTransportSimulation();
  const ended = getTransportEndedMonth();
  let busPassengers = 0;
  // §12: revenue was already credited to company.cash in real time as each
  // rider alighted (dwellTransportVehicleAtStop) - this pass only *reports*
  // the month's real totals and debits the month's real running costs
  // (which do stay batched to month-end, per spec). Final cost uses
  // dayFraction 1 (full month), independent of route.lastStats' live
  // mid-month-prorated figure, since city.day may have already rolled over
  // to the new month by the time this runs.
  let revenue = 0;
  let routeOperations = 0;
  for (const route of state.routes) {
    const runtime = transportRuntime.routeRuntime.get(route.id);
    const routeCost = getTransportRouteAccruedCost(route, 1);
    if (runtime?.status === 'active') {
      revenue += route.monthToDateRevenue;
      routeOperations += routeCost;
      busPassengers += Number(route.monthToDatePassengers) || 0;
    }
    route.history.push({
      year: ended.year,
      month: ended.month,
      passengers: route.monthToDatePassengers,
      revenue: transportRoundMoney(route.monthToDateRevenue),
      cost: routeCost,
      net: Math.round(route.monthToDateRevenue - routeCost),
      reliability: route.lastStats.reliability,
      offMapPassengers: transportRoundMoney(route.monthToDateOffMapPassengers),
    });
    if (route.history.length > TRANSPORT_HISTORY_LIMIT) {
      route.history.splice(0, route.history.length - TRANSPORT_HISTORY_LIMIT);
    }
    route.monthToDatePassengers = 0;
    route.monthToDateRevenue = 0;
    route.monthToDatePassengerTiles = 0;
    route.monthToDateOffMapPassengers = 0;
  }
  for (const vehicle of state.vehicles) {
    vehicle.tilesThisMonth = 0;
    vehicle.boardingsThisMonth = 0;
    vehicle.ageMonths++;
  }
  // the ferries' fares, credited as they berthed (ferry.js), reported with the buses' - and their
  // costs, the ferries' upkeep and running and the piers', paid with the depots'
  const ferryMonth = typeof settleFerryMonth === 'function' ? settleFerryMonth(ended) : { revenue: 0, passengers: 0, cost: 0 };
  revenue += ferryMonth.revenue;
  // and the metro's (metro.js) the same way
  const metroMonth = typeof settleMetroMonth === 'function' ? settleMetroMonth(ended) : { revenue: 0, passengers: 0, cost: 0, property: 0 };
  // 鐵路加物業 (metro.js): paid in at the month's turn, kept apart from the fares
  const metroProperty = Math.max(0, Math.round(Number(metroMonth.property) || 0));
  revenue += metroMonth.revenue;
  // and the trams' (tram-lines.js)
  const tramMonth = typeof settleTramMonth === 'function' ? settleTramMonth(ended) : { revenue: 0, passengers: 0, cost: 0 };
  revenue += tramMonth.revenue;
  // and the light rail's (light-rail-lines.js)
  const lightRailMonth = typeof settleLightRailMonth === 'function' ? settleLightRailMonth(ended) : { revenue: 0, passengers: 0, cost: 0 };
  revenue += lightRailMonth.revenue;
  // 洋紫荊勳章 (medals.js): each mode's riders for the month, for 首條路線 and 交通大臣
  state.lastModeTotals = {
    bus: busPassengers,
    ferry: Number(ferryMonth.passengers) || 0,
    metro: Number(metroMonth.passengers) || 0,
    tram: Number(tramMonth.passengers) || 0,
    lightRail: Number(lightRailMonth.passengers) || 0,
  };
  if (typeof noteMedalTransitMonth === 'function') noteMedalTransitMonth(state.lastModeTotals);
  const depotUpkeep = getConnectedCommissionedTransportDepots().length * TRANSPORT_DEPOT_MONTHLY_UPKEEP;
  const ferryOperations = Number(ferryMonth.cost) || 0;
  const metroOperations = Number(metroMonth.cost) || 0;
  const tramOperations = Number(tramMonth.cost) || 0;
  const lightRailOperations = Number(lightRailMonth.cost) || 0;
  const cost = transportRoundMoney(routeOperations + depotUpkeep + ferryOperations + metroOperations + tramOperations + lightRailOperations);
  const roundedRevenue = transportRoundMoney(revenue);
  // worked out before lastFinancials moves on: the operating subsidy is last month's costs' share
  const grant = getTransportGovernmentSubsidy();
  // Cost only - revenue already flowed into company.cash above - plus the government's subsidy.
  // company.cash is allowed to go negative (bankruptcy signal, §4), unlike every other money field
  // in this module.
  state.company.cash = Math.round(state.company.cash - cost + grant.subsidy + metroProperty);
  state.lastFinancials = {
    revenue: roundedRevenue,
    routeOperations: transportRoundMoney(routeOperations),
    depotUpkeep: transportRoundMoney(depotUpkeep),
    ferryOperations: transportRoundMoney(ferryOperations),
    metroOperations: transportRoundMoney(metroOperations),
    metroProperty,
    tramOperations: transportRoundMoney(tramOperations),
    lightRailOperations: transportRoundMoney(lightRailOperations),
    operatingSubsidy: grant.operatingSubsidy,
    elderlyFareSubsidy: grant.elderlyFareSubsidy,
    subsidy: grant.subsidy,
    cost,
    net: roundedRevenue + grant.subsidy + metroProperty - cost,
  };
  state.financeHistory.push({
    year: ended.year,
    month: ended.month,
    passengers: state.routes.reduce((sum, route) => (
      sum + (route.history.at(-1)?.passengers || 0)
    ), 0) + ferryMonth.passengers + metroMonth.passengers + tramMonth.passengers + lightRailMonth.passengers,
    ...state.lastFinancials,
    closingCash: state.company.cash,
  });
  if (state.financeHistory.length > TRANSPORT_HISTORY_LIMIT) {
    state.financeHistory.splice(0, state.financeHistory.length - TRANSPORT_HISTORY_LIMIT);
  }
  // §4 bankruptcy: three consecutive month-ends in the red auto-suspends
  // every route (the grace period), rather than any harder game-over -
  // suspended routes stop accruing running costs, and the player digs out
  // by selling vehicles. The counter restarts once cash is positive again.
  if (state.company.cash < 0) {
    state.monthsInDebt++;
    if (state.monthsInDebt >= TRANSPORT_BANKRUPTCY_GRACE_MONTHS) {
      state.monthsInDebt = 0;
      let suspendedAny = false;
      for (const route of state.routes) {
        if (route.status !== 'suspended') {
          route.status = 'suspended';
          markTransportRouteDirty(route.id);
          suspendedAny = true;
        }
      }
      // and the ferry routes (ferry.js)
      (state.ferry?.routes || []).forEach((route) => {
        if (route.status !== 'suspended') { route.status = 'suspended'; suspendedAny = true; }
      });
      // and the metro lines (metro.js)
      (state.metro?.lines || []).forEach((line) => {
        if (line.status !== 'suspended') { line.status = 'suspended'; suspendedAny = true; }
      });
      // and the tram lines (tram-lines.js)
      (state.tram?.lines || []).forEach((line) => {
        if (line.status !== 'suspended') { line.status = 'suspended'; suspendedAny = true; }
      });
      if (suspendedAny && typeof showToast === 'function') {
        showToast(t('transport.toast.bankruptSuspended'), 'warning');
      }
    }
  } else {
    state.monthsInDebt = 0;
  }
  state.weatherSuspendedDaysThisMonth = 0;
  return state.lastFinancials;
}

function getTransportFinancials() {
  if (!isTransportExpansionActive()) return createEmptyTransportFinancials();
  return { ...createEmptyTransportFinancials(), ...getTransportExpansionState().lastFinancials };
}

function getBuildingTransportModeShare(id) {
  if (!isTransportExpansionActive() || isTransportSevereWeather()) return 0;
  // (a metro station relieves more than a bus route: metro.js)
  const max = typeof METRO !== 'undefined' ? Math.max(TRANSPORT_TRAFFIC_RELIEF_MAX, METRO.trafficReliefMax) : TRANSPORT_TRAFFIC_RELIEF_MAX;
  return transportClamp(transportRuntime.buildingModeShare.get(String(id)) || 0, 0, max);
}

function getTransportLandValueBonus(row, col) {
  if (!isTransportExpansionActive() || isTransportSevereWeather()) return 0;
  return transportClamp(
    transportRuntime.landValueBonus.get(getTransportStopKey(row, col)) || 0,
    0,
    // (a metro station's reaches higher than a bus stop's: metro.js)
    typeof METRO !== 'undefined' ? Math.max(TRANSPORT_LAND_VALUE_BONUS_MAX, METRO.landValueBonusMax) : TRANSPORT_LAND_VALUE_BONUS_MAX,
  );
}

function getTransportHappinessBonus() {
  return isTransportExpansionActive() && !isTransportSevereWeather()
    ? transportRuntime.happinessBonus
    : 0;
}

function getTransportCommercialDemandBonus() {
  return isTransportExpansionActive() && !isTransportSevereWeather()
    ? transportRuntime.commercialDemandBonus
    : 0;
}

function getTransportIndustrialDemandBonus() {
  return isTransportExpansionActive() && !isTransportSevereWeather()
    ? transportRuntime.industrialDemandBonus
    : 0;
}

function getTransportSummary() {
  return { ...transportRuntime.summary };
}

function getTransportRoutesForVisuals() {
  if (!isTransportExpansionActive() || isTransportSevereWeather()) return [];
  if (getTransportExpansionState().routes.length === 0) return [];
  ensureTransportRouteRuntime();
  return getTransportExpansionState().routes.flatMap((route) => {
    const runtime = transportRuntime.routeRuntime.get(route.id);
    if (!runtime || runtime.status !== 'active' || !runtime.roundTripPath || runtime.effectiveBuses <= 0) return [];
    return [{ route, runtime }];
  });
}

const transportExpansionTestApi = {
  TRANSPORT_EXPANSION_SCHEMA_VERSION,
  TRANSPORT_EXPANSION_UNLOCK_POPULATION,
  TRANSPORT_STARTUP_CAPITAL,
  TRANSPORT_STOP_CATCHMENT_RADIUS,
  TRANSPORT_DEPOT_CAPACITY,
  TRANSPORT_DEPOT_MONTHLY_UPKEEP,
  TRANSPORT_MAX_ROUTES,
  TRANSPORT_MINUTES_PER_ROAD_TILE,
  TRANSPORT_MINUTES_PER_STOP,
  TRANSPORT_STOP_DAILY_BOARDING_SHARE,
  TRANSPORT_RIDER_SHARE,
  TRANSPORT_STOP_POOL_RESET_HOUR,
  TRANSPORT_STORM_BACKLOG_KEEP,
  TRANSPORT_STOP_WAITING_CAP,
  TRANSPORT_DEFAULT_VEHICLE_CLASS_ID,
  TRANSPORT_VEHICLE_CLASSES,
  TRANSPORT_BASE_SPEED_KMH,
  TRANSPORT_SERVICE_INTERVAL_DISPLAY_DAYS,
  TRANSPORT_SERVICE_INTERVAL_MINUTES,
  TRANSPORT_SERVICE_DURATION_MINUTES,
  TRANSPORT_CONDITION_DECAY_PER_MINUTE,
  TRANSPORT_BREAKDOWN_CONDITION_THRESHOLD,
  TRANSPORT_BREAKDOWN_CHANCE_PER_DAY,
  TRANSPORT_BREAKDOWN_CHANCE_PER_HOUR,
  TRANSPORT_BREAKDOWN_DURATION_MINUTES,
  TRANSPORT_LEGACY_MINUTES_PER_CALENDAR_DAY,
  TRANSPORT_VEHICLE_RESALE_FACTOR,
  TRANSPORT_BANKRUPTCY_GRACE_MONTHS,
  TRANSPORT_FARE_MIN,
  TRANSPORT_FARE_MAX,
  TRANSPORT_FARE_STEP,
  TRANSPORT_DEFAULT_FARE,
  TRANSPORT_FARE_ECONOMY_SCALE,
  TRANSPORT_ESTIMATED_TILES_PER_MONTH,
  TRANSPORT_TRAFFIC_RELIEF_MAX,
  TRANSPORT_HAPPINESS_BONUS_MAX,
  TRANSPORT_COMMERCIAL_DEMAND_BONUS_MAX,
  TRANSPORT_INDUSTRIAL_DEMAND_BONUS_MAX,
  TRANSPORT_LAND_VALUE_BONUS_MAX,
  createDefaultTransportExpansionState,
  createDefaultTransportCompany,
  normalizeTransportCompany,
  normalizeTransportVehicle,
  migrateTransportRoutesToVehicles,
  TRANSPORT_VEHICLE_STATUSES,
  normalizeTransportExpansionState,
  normalizeTransportFare,
  getTransportFareDemandFactor,
  calculateTransportFareRevenue,
  getTransportRouteFareDistanceCap,
  getTransportFrequencyFactor,
  getTransportVehicleClass,
  listTransportVehicleClasses,
  TRANSPORT_BUS_COMPANIES,
  getTransportVehicleClassTopSpeed,
  getTransportVehicleClassSkins,
  getTransportVehicleSkin,
  getTransportVehicleClassMonthlyRunningCost,
  getTransportRouteRidershipCapPerBus,
  setTransportRouteVehicleClass,
  computeTransportRouteMetrics,
  findTransportPath,
  getTransportDepotFrontageTiles,
  createEmptyTransportFinancials,
  normalizeTransportFinanceHistory,
  spendTransportConstruction,
  getTransportConstructionFunds,
  settleTransportMonth,
  getTransportFinancials,
  buyTransportVehicle,
  sellTransportVehicle,
  sendTransportVehicleToDepot,
  assignTransportVehicleToRoute,
  getTransportDepotVehicleCount,
  getTransportRouteVehicles,
  getTransportRouteEffectiveVehicleCount,
  getTransportFleetCapacity,
  getTransportRequestedFleet,
  getTransportIndustrialDemandBonus,
  simulateTransportVehiclesDaily,
  advanceTransportVehiclesByDisplayMinutes,
  advanceTransportVehicleMovement,
  advanceTransportClock,
  advanceTransportVehicleMaintenance,
  rollTransportVehicleBreakdowns,
  accrueTransportStopCommutersForHour,
  getTransportStopDailyRiders,
  getTransportStopRidersForHour,
  getTransportReturnHourlyPoolWeights,
  dwellTransportVehicleAtStop,
  getTransportStopCatchmentUnits,
  getTransportRouteCycleStops,
  getTransportRouteCycleStopPathIndices,
  isTransportRouteCircular,
  getTransportRoutePlannedStopIds,
  getTransportVehiclePathPosition,
  getTransportRouteAccruedCost,
  getTransportStopWaitingCount,
  getTransportQueueRevision,
  getTransportVehicleApproximateTile,
  getTransportStopDisplayName,
  getTransportStopAutoName,
  renameTransportStop,
};

if (typeof module !== 'undefined' && module.exports) module.exports = transportExpansionTestApi;
