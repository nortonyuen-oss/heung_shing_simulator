const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const transport = require('../transport-expansion.js');
const trafficVisuals = require('../traffic-visuals.js');

function countTurns(route) {
  let turns = 0;
  let previousDirection = '';
  for (let index = 1; index < route.length; index++) {
    const direction = `${route[index].row - route[index - 1].row}:${route[index].col - route[index - 1].col}`;
    if (previousDirection && direction !== previousDirection) turns++;
    previousDirection = direction;
  }
  return turns;
}

function createTransportVm() {
  const mapSize = 12;
  const roadCells = new Set(Array.from({ length: 10 }, (_, index) => `5:${index + 1}`));
  const context = vm.createContext({
    console,
    COST_BUS_STOP: 20,
    city: {
      population: 3000,
      budget: 5000,
      year: 1900,
      month: 1,
      day: 1,
      tick: 0,
      commercialCount: 1,
      weather: { typhoonStage: 'none' },
    },
    buildingData: {
      '2:1': {
        type: 'bus_depot',
        footprintRows: 3,
        footprintCols: 3,
        busDepotRawSide: 's',
      },
      '4:2': { type: 'residential', population: 3000, footprintRows: 1, footprintCols: 1 },
      '4:9': { type: 'commercial', level: 3, footprintRows: 3, footprintCols: 3 },
    },
    trafficMap: Array.from({ length: mapSize }, () => Array(mapSize).fill(0)),
    getBusStopEligibleSides: () => ['w', 'e'],
    getBuildingJobCapacity: (record) => record.type === 'commercial' ? 1000 : 0,
    getTrafficRoadNeighbours: (row, col) => [[-1, 0], [0, 1], [1, 0], [0, -1]]
      .map(([dr, dc]) => ({ row: row + dr, col: col + dc }))
      .filter((tile) => roadCells.has(`${tile.row}:${tile.col}`)),
    isInsideMap: (row, col) => row >= 0 && row < mapSize && col >= 0 && col < mapSize,
    isRoadTile: (row, col) => roadCells.has(`${row}:${col}`),
    t: (key) => key,
  });
  // transport-expansion.js checks `busStopMap instanceof Map` - built via vm.runInContext so the
  // Map is constructed with the context's own realm's Map, not the outer realm's (context.Map
  // isn't reachable as a plain property from outside), avoiding a cross-realm instanceof failure.
  vm.runInContext("busStopMap = new Map([['5:2', ['w', 'e']], ['5:9', ['w', 'e']]]);", context);
  const busStopMap = context.busStopMap;
  context.getBusStopSides = (row, col) => busStopMap.get(`${row}:${col}`) ?? null;
  context.setBusStopSides = (row, col, sides) => {
    const id = `${row}:${col}`;
    if (sides.length) busStopMap.set(id, Array.from(sides)); else busStopMap.delete(id);
  };
  // the commuter pools follow the road traffic's time-of-day curve
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'traffic-demand.js'), 'utf8'), context, { filename: 'traffic-demand.js' });
  const source = fs.readFileSync(path.join(ROOT, 'transport-expansion.js'), 'utf8');
  vm.runInContext(source, context, { filename: 'transport-expansion.js' });
  // Drive the movement and environmental clocks explicitly for these
  // service/economy fixtures. Runtime movement uses the road traffic clock.
  vm.runInContext(`
    var __transportClockMinutes = 0;
    function driveTransportMinutes(minutes, step = 15) {
      const end = __transportClockMinutes + minutes;
      while (__transportClockMinutes < end - 0.000001) {
        const next = Math.min(end, __transportClockMinutes + step);
        advanceTransportVehiclesByDisplayMinutes(next - __transportClockMinutes);
        advanceTransportClock(__transportClockMinutes, next);
        __transportClockMinutes = next;
      }
    }
  `, context);
  return context;
}

function createRoadTransportVm() {
  const context = createTransportVm();
  context.computeTrafficProgressAmount = trafficVisuals.computeTrafficProgressAmount;
  context.simPaused = false;
  context.simSpeedMul = 1;
  for (const file of ['constants.js', 'game-clock.js', 'traffic-signals.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
  }
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    const stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    const route = createTransportRoute({ stopIds, fare: 35 });
    const depotId = getConnectedCommissionedTransportDepots()[0].id;
    const bought = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(bought.id, route.id);
    var bus = getTransportExpansionState().vehicles.find((entry) => entry.id === bought.id);
    var junction = describeTrafficSignalJunction(5, 5, 'road_cross');
    var scene = { trafficSignalJunctions: new Map([['5:5', junction]]) };
    function setBusSignal(phaseMs) { scene.trafficSignalClockMs = phaseMs - junction.offsetMs; }
  `, context);
  return context;
}

test('managed buses stop their authoritative mileage on red and red-amber, then resume on green', () => {
  const context = createRoadTransportVm();
  vm.runInContext(`
    bus.passengersAboard = 10;
    setBusSignal(TRAFFIC_SIGNAL_TIMING.redAmberMs + 1000); // west approach is red
    advanceTransportVehiclesByDisplayMinutes(100, scene); // crosses multiple tiles
    var stoppedDistance = bus.odometerTiles;
    var stoppedPassengerDistance = bus.passengerDistanceTiles;
    var stoppedProgress = bus.progress;
    advanceTransportVehiclesByDisplayMinutes(100, scene);
    setBusSignal(junction.starts[1]); // west approach red-amber
    advanceTransportVehiclesByDisplayMinutes(100, scene);
  `, context);
  assert.ok(Math.abs(context.stoppedDistance - (2 + context.trafficSignalStopProgressFor(1))) < 1e-8, 'two tiles plus the bus stop line');
  assert.equal(context.bus.odometerTiles, context.stoppedDistance);
  assert.equal(context.bus.passengerDistanceTiles, context.stoppedPassengerDistance);
  assert.equal(context.bus.progress, context.stoppedProgress);
  assert.equal(context.bus.dwellMinutesRemaining, 0, 'waiting for a signal is not a stop arrival');
  vm.runInContext(`
    setBusSignal(junction.starts[1] + TRAFFIC_SIGNAL_TIMING.redAmberMs + 1000);
    advanceTransportVehicleMovement(scene, 50);
  `, context);
  assert.ok(Math.abs(context.bus.odometerTiles - context.stoppedDistance - 0.045) < 1e-8);
});

test('managed buses share road speed at every game speed, pause, and long frame delta', () => {
  const context = createRoadTransportVm();
  vm.runInContext('scene.trafficSignalJunctions.clear()', context);
  for (const speed of [0.15, 0.5, 1, 2]) {
    for (const delta of [16, 50, 1000]) {
      context.simSpeedMul = speed;
      const before = context.bus.odometerTiles;
      vm.runInContext(`advanceTransportVehicleMovement(scene, ${delta})`, context);
      const expected = trafficVisuals.computeTrafficProgressAmount(delta, false, Math.max(1, speed));
      assert.ok(Math.abs(context.bus.odometerTiles - before - expected) < 1e-8);
    }
  }
  context.simPaused = true;
  const before = context.bus.odometerTiles;
  vm.runInContext('advanceTransportVehicleMovement(scene, 50)', context);
  assert.equal(context.bus.odometerTiles, before);
  vm.runInContext('advanceTransportClock(0, 1)', context);
  assert.equal(context.bus.odometerTiles, before, 'environment clock must not advance buses a second time');
});

test('managed buses use road slope factors and retain stop dwell and boarding', () => {
  const context = createRoadTransportVm();
  context.getTrafficLegSurfaceLifts = () => ({ start: 0, end: 12 });
  context.getTrafficLegSpeedFactor = trafficVisuals.getTrafficLegSpeedFactor;
  vm.runInContext(`
    scene.trafficSignalJunctions.clear();
    advanceTransportVehicleMovement(scene, 50);
  `, context);
  assert.ok(Math.abs(context.bus.odometerTiles - 0.045 * trafficVisuals.TRAFFIC_VISUAL_CONFIG.uphillSpeedFactor) < 1e-8);
  vm.runInContext(`
    simulateTransportVehiclesDaily();
    bus.progress = 0.999;
    advanceTransportVehicleMovement(scene, 50);
    var arrivalDistance = bus.odometerTiles;
    var arrivalDwell = bus.dwellMinutesRemaining;
    advanceTransportVehicleMovement(scene, 50);
  `, context);
  assert.equal(context.bus.orderIndex, 1);
  assert.equal(context.bus.odometerTiles, context.arrivalDistance);
  assert.ok(context.bus.dwellMinutesRemaining > 0 && context.bus.dwellMinutesRemaining < context.arrivalDwell);
});

test('old cities default to a disabled schema-v4 state with no routes or vehicles', () => {
  const oldCity = transport.normalizeTransportExpansionState(undefined);
  assert.equal(oldCity.schemaVersion, 4);
  assert.equal(oldCity.enabled, false);
  assert.equal(oldCity.unlocked, false);
  assert.deepEqual(oldCity.routes, []);
  assert.deepEqual(oldCity.vehicles, []);
  assert.deepEqual(oldCity.financeHistory, []);
  assert.equal(oldCity.company.cash, 0);
});

test('v1 saves migrate to schema v4: route bus counts become grandfathered vehicles, startup credit becomes company cash', () => {
  const history = Array.from({ length: 30 }, (_, index) => ({
    year: 1900 + Math.floor(index / 12),
    month: index % 12 + 1,
    passengers: index,
  }));
  const restored = transport.normalizeTransportExpansionState({
    enabled: true,
    unlocked: true,
    lastSettledMonthIndex: 0,
    startupCreditRemaining: 1500,
    stops: [{ id: 'central', row: 2, col: 3 }],
    routes: [{
      id: 'route-1',
      name: '1A',
      stopIds: ['central'],
      buses: 99,
      fare: 9,
      servicePlan: { vehicleClassId: 'future-electric-bus' },
      history,
    }],
  });
  assert.equal(restored.schemaVersion, 4);
  assert.equal(restored.lastSettledMonthIndex, 0);
  // raw fare 9 is below the new TRANSPORT_FARE_MIN (15) and clamps up to it.
  assert.equal(restored.routes[0].fare, 15);
  assert.equal(restored.routes[0].vehicleClassId, 'future-electric-bus');
  assert.equal(restored.routes[0].servicePlan.vehicleClassId, 'future-electric-bus');
  assert.equal(restored.routes[0].history.length, 24);
  assert.equal(restored.routes[0].buses, undefined);
  assert.equal(restored.stops[0].waitingPassengers, 0, 'old saves begin with an empty persistent queue');

  // 99 buses clamps to TRANSPORT_ROUTE_BUS_MAX (8), each grandfathered in for free.
  assert.equal(restored.vehicles.length, 8);
  for (const vehicle of restored.vehicles) {
    assert.equal(vehicle.routeId, 'route-1');
    assert.equal(vehicle.classId, 'future-electric-bus');
    assert.equal(vehicle.purchasePrice, 0);
  }
  assert.equal(restored.nextVehicleId, 9);
  assert.equal(restored.company.cash, 1500);
});

test('v2 companies receive the corrected founding grant once, without changing unfounded saves', () => {
  const founded = transport.normalizeTransportExpansionState({
    schemaVersion: 2,
    enabled: true,
    unlocked: true,
    company: { cash: 40, foundedYear: 1900, foundedMonth: 1 },
  });
  assert.equal(founded.schemaVersion, 4);
  assert.equal(founded.company.cash, 5440);

  const restoredAgain = transport.normalizeTransportExpansionState(founded);
  assert.equal(restoredAgain.company.cash, 5440, 'the correction must not be applied twice');

  const notYetFounded = transport.normalizeTransportExpansionState({
    schemaVersion: 2,
    enabled: true,
    unlocked: false,
    company: { cash: 0, foundedYear: 0, foundedMonth: 0 },
  });
  assert.equal(notYetFounded.company.cash, 0);
});

test('startup capital pays for the required depot, a route, and two standard buses', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    openingCash = getTransportExpansionState().company.cash;
    depotPaid = spendTransportConstruction(4000);
    stopIds = listTransportStopSites().map((stop) => stop.id);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    firstBus = buyTransportVehicle(depotId, 'standard_double_decker');
    secondBus = buyTransportVehicle(depotId, 'standard_double_decker');
    closingCash = getTransportExpansionState().company.cash;
  `, context);

  assert.equal(context.openingCash, 6000);
  assert.equal(context.depotPaid, true);
  assert.equal(context.route.id, 'route-1');
  assert.equal(context.firstBus.purchasePrice, 280);
  assert.equal(context.secondBus.purchasePrice, 280);
  assert.equal(context.closingCash, 1440);
});

test('a pre-queue save receives one day of waiting passengers once, immediately on load', () => {
  const context = createTransportVm();
  vm.runInContext(`
    restoreExpansionState({ transport: {
      schemaVersion: 2,
      enabled: true,
      unlocked: true,
      stops: [
        { id: 'legacy-a', row: 5, col: 2 },
        { id: 'legacy-b', row: 5, col: 9 },
      ],
    } });
    waitingAfterLegacyLoad = getTransportStopWaitingCount('legacy-a');
    migratedSave = getExpansionSaveState();
    markerLeakedIntoSave = Object.hasOwn(
      migratedSave.transport.stops[0], 'needsWaitingPassengerSeed',
    );
    restoreExpansionState(migratedSave);
    waitingAfterSecondLoad = getTransportStopWaitingCount('legacy-a');
  `, context);

  assert.equal(context.waitingAfterLegacyLoad, 405);
  assert.equal(context.waitingAfterSecondLoad, 405, 'a migrated queue must not be seeded twice');
  assert.equal(context.markerLeakedIntoSave, false);
});

test('route metrics use the planned frequency, fare, capacity and operating formulas', () => {
  const balanced = transport.computeTransportRouteMetrics({
    potentialPassengers: 540,
    outboundTiles: 7,
    stopCount: 2,
    effectiveBuses: 2,
    fare: 35,
    averageTraffic: 0,
    weatherAvailability: 1,
  });
  assert.equal(balanced.roundTripMinutes, 16.5);
  assert.equal(balanced.headwayMinutes, 8.25);
  assert.equal(balanced.waitMinutes, 4.125);
  assert.equal(balanced.monthlyPassengers, 540);
  // Distance fare: 540 riders x 7 tiles x $35 x 0.00015 = $19.85 -> $20.
  // Two standard buses cover about 180 tiles each/month and cost $6 rounded.
  assert.equal(balanced.averageFareDistanceTiles, 7);
  assert.equal(balanced.revenue, 20);
  assert.equal(balanced.cost, 6);
  assert.equal(balanced.net, 14);
  // Conservative one-tile peak sanity: even the shortest full service pays
  // itself back in roughly 1-2 game years, while longer trips earn more.
  const doubleDecker = transport.TRANSPORT_VEHICLE_CLASSES.standard_double_decker;
  const peakMonthlyNet = transport.calculateTransportFareRevenue(
    doubleDecker.monthlyRidershipCap, 35, 1,
  )
    - (doubleDecker.monthlyUpkeep + doubleDecker.tileRunningCost * transport.TRANSPORT_ESTIMATED_TILES_PER_MONTH);
  const paybackMonths = doubleDecker.purchasePrice / peakMonthlyNet;
  assert.ok(
    paybackMonths >= 10 && paybackMonths <= 26,
    `expected a ~1-2 game-year peak payback, got ${paybackMonths.toFixed(1)} months`,
  );

  const doubleDeckerCap = transport.TRANSPORT_VEHICLE_CLASSES.standard_double_decker.monthlyRidershipCap;
  const capped = transport.computeTransportRouteMetrics({
    potentialPassengers: 100000,
    outboundTiles: 1,
    stopCount: 2,
    effectiveBuses: 2,
    fare: 15,
    averageTraffic: 0,
    weatherAvailability: 1,
  });
  assert.equal(capped.monthlyPassengers, 2 * doubleDeckerCap);

  const expressCap = transport.TRANSPORT_VEHICLE_CLASSES.express_single_deck.monthlyRidershipCap;
  const cappedExpress = transport.computeTransportRouteMetrics({
    potentialPassengers: 100000,
    outboundTiles: 1,
    stopCount: 2,
    effectiveBuses: 2,
    fare: 15,
    classId: 'express_single_deck',
    averageTraffic: 0,
    weatherAvailability: 1,
  });
  assert.equal(cappedExpress.monthlyPassengers, 2 * expressCap);
  assert.equal(expressCap, doubleDeckerCap);   // 城巴三叉戟 (its id the old express's) seats as many as the KMB Enviro500

  assert.ok(transport.getTransportFareDemandFactor(15) > transport.getTransportFareDemandFactor(60));
});

test('road routing is shortest-first, then fewest-turns, and scales to 50 full maps', () => {
  const smoother = [
    [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [1, 4], [0, 4],
  ];
  const zigzag = [
    [0, 0], [0, 1], [1, 1], [1, 2], [0, 2], [0, 3], [1, 3], [1, 4], [0, 4],
  ];
  const edges = new Map();
  const addPath = (points) => points.forEach((point, index) => {
    if (index === 0) return;
    const previous = points[index - 1];
    const left = `${previous[0]}:${previous[1]}`;
    const right = `${point[0]}:${point[1]}`;
    if (!edges.has(left)) edges.set(left, []);
    if (!edges.has(right)) edges.set(right, []);
    edges.get(left).push({ row: point[0], col: point[1] });
    edges.get(right).push({ row: previous[0], col: previous[1] });
  });
  addPath(smoother);
  addPath(zigzag);
  const chosen = transport.findTransportPath(
    { row: 0, col: 0 },
    { row: 0, col: 4 },
    (row, col) => edges.get(`${row}:${col}`) ?? [],
  );
  assert.equal(chosen.length, 9);
  assert.equal(countTurns(chosen), 2);

  let neighbourReads = 0;
  const fullMapNeighbours = (row, col) => {
    neighbourReads++;
    return [[-1, 0], [0, 1], [1, 0], [0, -1]]
      .map(([dr, dc]) => ({ row: row + dr, col: col + dc }))
      .filter((tile) => tile.row >= 0 && tile.row < 256 && tile.col >= 0 && tile.col < 256);
  };
  for (let index = 0; index < 50; index++) {
    const route = transport.findTransportPath(
      { row: 0, col: 0 },
      { row: 255, col: 255 },
      fullMapNeighbours,
    );
    assert.equal(route.length, 511);
  }
  assert.ok(neighbourReads < 50000, `expected bounded A* work, got ${neighbourReads} neighbour reads`);
});

test('live expansion unlocks, routes, breaks, settles and restores without affecting disabled cities', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    createdRoute = createTransportRoute({
      name: 'Cross-town', color: '#e53935', fare: 35,
      stopIds: listTransportStopSites().map((stop) => stop.id),
    });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicleA = buyTransportVehicle(depotId, 'standard_double_decker');
    vehicleB = buyTransportVehicle(depotId, 'standard_double_decker');
    cashAfterPurchase = getTransportExpansionState().company.cash;
    assignTransportVehicleToRoute(vehicleA.id, createdRoute.id);
    assignTransportVehicleToRoute(vehicleB.id, createdRoute.id);
    updateTransportSimulation();
    simulateTransportVehiclesDaily();
    driveTransportMinutes(6 * 60);
    updateTransportSimulation();
    activeResult = {
      unlocked: getTransportExpansionState().unlocked,
      cash: getTransportExpansionState().company.cash,
      depotCapacity: getTransportFleetCapacity(),
      status: getTransportRouteRuntime(createdRoute.id).status,
      assignedVehicles: getTransportRouteVehicles(createdRoute.id).length,
      passengers: createdRoute.lastStats.monthlyPassengers,
      cost: createdRoute.lastStats.cost,
      relief: getBuildingTransportModeShare('4:2'),
      happiness: getTransportHappinessBonus(),
      commercial: getTransportCommercialDemandBonus(),
      land: getTransportLandValueBonus(5, 2),
    };
    savedExpansion = getExpansionSaveState();

    busStopMap.delete('5:9');
    markTransportStopsDirty();
    updateTransportSimulation();
    brokenResult = {
      status: getTransportRouteRuntime(createdRoute.id).status,
      reason: getTransportRouteRuntime(createdRoute.id).brokenReason,
      routeCost: createdRoute.lastStats.cost,
      finance: settleTransportMonth(),
    };
    cashAfterFirstSettlement = getTransportExpansionState().company.cash;
    repeatedSettlement = settleTransportMonth();
    cashAfterRepeatedSettlement = getTransportExpansionState().company.cash;

    busStopMap.set('5:9', ['w', 'e']);
    markTransportStopsDirty();
    updateTransportSimulation();
    restoredStatus = getTransportRouteRuntime(createdRoute.id).status;

    city.day = 2;
    city.weather.typhoonStage = 'signal8';
    recordTransportDailyAvailability();
    severeResult = {
      weatherDays: getTransportExpansionState().weatherSuspendedDaysThisMonth,
      relief: getBuildingTransportModeShare('4:2'),
      visibleRoutes: getTransportRoutesForVisuals().length,
    };

    city.weather.typhoonStage = 'none';
    setExpansionEnabled('transport', false, { notify: false, autosave: false });
    disabledResult = {
      routesPreserved: getTransportExpansionState().routes.length,
      vehiclesPreserved: getTransportExpansionState().vehicles.length,
      relief: getBuildingTransportModeShare('4:2'),
      happiness: getTransportHappinessBonus(),
      commercial: getTransportCommercialDemandBonus(),
      land: getTransportLandValueBonus(5, 2),
      finance: getTransportFinancials(),
    };

    restoreExpansionState(savedExpansion);
    roundTripResult = {
      enabled: isExpansionEnabled('transport'),
      routeName: getTransportExpansionState().routes[0].name,
      vehicleCount: getTransportExpansionState().vehicles.length,
      fare: getTransportExpansionState().routes[0].fare,
      waitingPassengers: getTransportExpansionState().stops[0].waitingPassengers,
      savedWaitingPassengers: savedExpansion.transport.stops[0].waitingPassengers,
      savedHasNoPath: Object.hasOwn(savedExpansion.transport.routes[0], 'path'),
    };
  `, context);

  const active = JSON.parse(JSON.stringify(context.activeResult));
  assert.equal(active.unlocked, true);
  assert.equal(context.cashAfterPurchase, transport.TRANSPORT_STARTUP_CAPITAL - 2 * 280);
  // Real-time boarding revenue (§12) has since flowed in on top of the purchase debit.
  assert.ok(active.cash > context.cashAfterPurchase);
  assert.equal(active.depotCapacity, transport.TRANSPORT_DEPOT_CAPACITY);
  assert.equal(active.status, 'active');
  assert.equal(active.assignedVehicles, 2);
  assert.ok(active.passengers > 0);
  // Six days of prorated running cost can legitimately round to $0 on the
  // stylized scale - the full-month cost being positive is asserted in the
  // dedicated individual-vehicle-simulation test.
  assert.ok(active.cost >= 0);
  assert.ok(active.relief > 0 && active.relief <= transport.TRANSPORT_TRAFFIC_RELIEF_MAX);
  assert.ok(active.happiness > 0 && active.happiness <= transport.TRANSPORT_HAPPINESS_BONUS_MAX);
  assert.ok(active.commercial > 0 && active.commercial <= transport.TRANSPORT_COMMERCIAL_DEMAND_BONUS_MAX);
  assert.ok(active.land > 0 && active.land <= transport.TRANSPORT_LAND_VALUE_BONUS_MAX);

  const broken = JSON.parse(JSON.stringify(context.brokenResult));
  assert.equal(broken.status, 'broken');
  assert.equal(broken.reason, 'missingStop');
  assert.equal(broken.routeCost, 0);
  assert.equal(broken.finance.routeOperations, 0);
  assert.equal(broken.finance.depotUpkeep, transport.TRANSPORT_DEPOT_MONTHLY_UPKEEP);
  assert.equal(context.cashAfterFirstSettlement, context.cashAfterRepeatedSettlement);
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.repeatedSettlement)),
    broken.finance,
  );
  assert.equal(context.restoredStatus, 'active');

  assert.deepEqual(JSON.parse(JSON.stringify(context.severeResult)), {
    weatherDays: 1,
    relief: 0,
    visibleRoutes: 0,
  });
  const disabled = JSON.parse(JSON.stringify(context.disabledResult));
  assert.equal(disabled.routesPreserved, 1);
  assert.equal(disabled.vehiclesPreserved, 2);
  assert.equal(disabled.relief, 0);
  assert.equal(disabled.happiness, 0);
  assert.equal(disabled.commercial, 0);
  assert.equal(disabled.land, 0);
  assert.deepEqual(disabled.finance, {
    revenue: 0,
    routeOperations: 0,
    depotUpkeep: 0,
    ferryOperations: 0,
    metroOperations: 0,
    metroProperty: 0,
    tramOperations: 0,
    lightRailOperations: 0,
    operatingSubsidy: 0,
    elderlyFareSubsidy: 0,
    subsidy: 0,
    cost: 0,
    net: 0,
  });

  const roundTrip = JSON.parse(JSON.stringify(context.roundTripResult));
  assert.equal(roundTrip.enabled, true);
  assert.equal(roundTrip.routeName, 'Cross-town');
  assert.equal(roundTrip.vehicleCount, 2);
  assert.equal(roundTrip.fare, 35);
  assert.ok(roundTrip.waitingPassengers > 0);
  assert.equal(roundTrip.waitingPassengers, roundTrip.savedWaitingPassengers);
  assert.equal(roundTrip.savedHasNoPath, false);
});

test('one-click platform pairing still costs $20, drawn from company.cash', () => {
  const context = createTransportVm();
  context.busStopMap.set('5:9', ['w']);
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    pairingCost = getTransportStopPairingCost(stopIds);
    cashBeforePairing = getTransportExpansionState().company.cash;
    paired = ensureTransportStopPairs(stopIds, null);
    cashAfterPairing = getTransportExpansionState().company.cash;
  `, context);
  assert.equal(context.pairingCost, 20);
  assert.equal(context.paired, true);
  assert.deepEqual(context.busStopMap.get('5:9'), ['w', 'e']);
  assert.equal(context.cashBeforePairing - context.cashAfterPairing, 20);
});

test('depot capacity rejects a 13th vehicle at the same depot', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    getTransportExpansionState().company.cash = 1000000000;
    bought = [];
    for (let i = 0; i < 12; i++) {
      bought.push(buyTransportVehicle(depotId, 'standard_double_decker'));
    }
    depotVehicleCount = getTransportDepotVehicleCount(depotId);
    overflowError = '';
    try {
      buyTransportVehicle(depotId, 'standard_double_decker');
    } catch (error) {
      overflowError = error.code;
    }
  `, context);
  assert.equal(context.bought.length, 12);
  assert.equal(context.depotVehicleCount, 12);
  assert.equal(context.overflowError, 'depotFull');
});

test('buying a vehicle debits company.cash and rejects insufficient funds', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    cashBefore = getTransportExpansionState().company.cash;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    cashAfter = getTransportExpansionState().company.cash;
    getTransportExpansionState().company.cash = 100;
    brokeError = '';
    try {
      buyTransportVehicle(depotId, 'standard_double_decker');
    } catch (error) {
      brokeError = error.code;
    }
    invalidClassError = '';
    try {
      buyTransportVehicle(depotId, 'flying_saucer');
    } catch (error) {
      invalidClassError = error.code;
    }
  `, context);
  assert.equal(context.vehicle.status, 'depot');
  assert.equal(context.vehicle.purchasePrice, 280);
  assert.equal(context.cashBefore - context.cashAfter, 280);
  assert.equal(context.brokeError, 'insufficientFunds');
  assert.equal(context.invalidClassError, 'invalidClass');
});

test('selling a vehicle out on a route requires it to return to depot first', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    cashBeforeSell = getTransportExpansionState().company.cash;
    firstSellAttempt = sellTransportVehicle(vehicle.id);
    statusAfterFirstAttempt = getTransportExpansionState().vehicles[0].status;
    advanceTransportVehicleMaintenance(48);
    statusAfterOneDay = getTransportExpansionState().vehicles[0].status;
    conditionBeforeSell = getTransportExpansionState().vehicles[0].condition;
    secondSellAttempt = sellTransportVehicle(vehicle.id);
    cashAfterSell = getTransportExpansionState().company.cash;
    vehiclesRemaining = getTransportExpansionState().vehicles.length;
  `, context);
  assert.equal(context.firstSellAttempt, false);
  assert.equal(context.statusAfterFirstAttempt, 'delivering_to_depot');
  assert.equal(context.statusAfterOneDay, 'depot');
  assert.equal(context.secondSellAttempt, true);
  assert.equal(context.vehiclesRemaining, 0);
  // resale = purchasePrice * condition (decayed by the 48 displayed minutes
  // spent returning to depot) * TRANSPORT_VEHICLE_RESALE_FACTOR
  assert.equal(
    context.cashAfterSell - context.cashBeforeSell,
    Math.round(280 * context.conditionBeforeSell * transport.TRANSPORT_VEHICLE_RESALE_FACTOR),
  );
});

test('mandatory periodic service recalls, services and resumes a vehicle, timed in displayed minutes', () => {
  const context = createTransportVm();
  context.SERVICE_INTERVAL = transport.TRANSPORT_SERVICE_INTERVAL_MINUTES;
  context.SERVICE_DURATION = transport.TRANSPORT_SERVICE_DURATION_MINUTES;
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    const stored = () => getTransportExpansionState().vehicles.find((entry) => entry.id === vehicle.id);
    stored().minutesSinceService = SERVICE_INTERVAL;
    stored().condition = 0.4;
    advanceTransportVehicleMaintenance(1);
    statusAfterOverdue = stored().status;
    advanceTransportVehicleMaintenance(1);
    statusAfterReturn = stored().status;
    serviceMinutesRemainingAtStart = stored().serviceMinutesRemaining;
    advanceTransportVehicleMaintenance(SERVICE_DURATION - 30);
    statusMidService = stored().status;
    advanceTransportVehicleMaintenance(30);
    statusAfterService = stored().status;
    conditionAfterService = stored().condition;
    minutesSinceServiceAfterService = stored().minutesSinceService;
  `, context);
  // four sky-days between services, a three-hour visit
  assert.equal(transport.TRANSPORT_SERVICE_INTERVAL_DISPLAY_DAYS, 4);
  assert.equal(transport.TRANSPORT_SERVICE_INTERVAL_MINUTES, 4 * 24 * 60);
  assert.equal(transport.TRANSPORT_SERVICE_DURATION_MINUTES, 180);
  assert.equal(context.statusAfterOverdue, 'returning_for_service');
  assert.equal(context.statusAfterReturn, 'servicing');
  assert.equal(context.serviceMinutesRemainingAtStart, transport.TRANSPORT_SERVICE_DURATION_MINUTES);
  assert.equal(context.statusMidService, 'servicing');
  assert.equal(context.statusAfterService, 'active');
  assert.equal(context.conditionAfterService, 1);
  assert.equal(context.minutesSinceServiceAfterService, 0);
});

test('a save from the calendar-day era migrates its service timers at 48 displayed minutes per day', () => {
  const vehicle = transport.normalizeTransportVehicle({
    id: 'v1', status: 'servicing', daysSinceService: 46, serviceDaysRemaining: 3, brokenDaysRemaining: 0,
  });
  assert.equal(vehicle.minutesSinceService, 46 * 48);
  assert.equal(vehicle.serviceMinutesRemaining, 3 * 48);
  assert.equal(vehicle.brokenMinutesRemaining, 0);
  assert.equal(vehicle.dwellMinutesRemaining, 0);
  assert.equal(vehicle.boardingsThisMonth, 0);
  // new-format saves pass straight through
  const fresh = transport.normalizeTransportVehicle({ id: 'v2', minutesSinceService: 500, serviceMinutesRemaining: 90 });
  assert.equal(fresh.minutesSinceService, 500);
  assert.equal(fresh.serviceMinutesRemaining, 90);
  // the old 120-calendar-day interval and the new four-sky-day one are the same span
  assert.equal(120 * transport.TRANSPORT_LEGACY_MINUTES_PER_CALENDAR_DAY, transport.TRANSPORT_SERVICE_INTERVAL_MINUTES);
});

test('individual vehicle simulation moves a vehicle, boards/alights riders, and credits revenue in real time', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    const stored = () => getTransportExpansionState().vehicles.find((entry) => entry.id === vehicle.id);
    cashBeforeDriving = getTransportExpansionState().company.cash;
    // one sky-day is one calendar month: commuters accrue hour by hour and
    // the bus runs round the clock
    driveTransportMinutes(24 * 60);
    odometerAfterMonth = stored().odometerTiles;
    tilesThisMonthAfterMonth = stored().tilesThisMonth;
    cashAfterMonth = getTransportExpansionState().company.cash;
    passengersAfterMonth = getTransportExpansionState().routes[0].monthToDatePassengers;
    revenueAfterMonth = getTransportExpansionState().routes[0].monthToDateRevenue;

    cashBeforeSettle = getTransportExpansionState().company.cash;
    finance = settleTransportMonth();
    cashAfterSettle = getTransportExpansionState().company.cash;
    monthToDateAfterSettle = getTransportExpansionState().routes[0].monthToDatePassengers;
    tilesThisMonthAfterSettle = stored().tilesThisMonth;
  `, context);
  assert.ok(context.odometerAfterMonth > 0);
  assert.equal(context.odometerAfterMonth, context.tilesThisMonthAfterMonth);
  assert.ok(context.passengersAfterMonth > 0);
  assert.ok(context.revenueAfterMonth > 0);
  // Revenue credits company.cash in real time as riders alight; the
  // cashFraction accumulator means integer cash trails the exact float
  // total by strictly less than one dollar.
  const cashDelta = context.cashAfterMonth - context.cashBeforeDriving;
  assert.ok(cashDelta >= 1, `expected at least $1 credited over a month, got ${cashDelta}`);
  assert.ok(
    Math.abs(cashDelta - context.revenueAfterMonth) < 1,
    `cash delta ${cashDelta} should trail exact revenue ${context.revenueAfterMonth} by <$1`,
  );
  assert.ok(Math.abs(context.finance.revenue - context.revenueAfterMonth) <= 1);
  assert.ok(context.finance.cost > 0);
  // Settling only ever subtracts cost - revenue already flowed in above, so
  // it must not be re-added (that would double-count it).
  assert.equal(context.cashAfterSettle, context.cashBeforeSettle - context.finance.cost);
  assert.equal(context.monthToDateAfterSettle, 0);
  assert.equal(context.tilesThisMonthAfterSettle, 0);
});

test('alighting fare uses measured passenger tiles and caps at one outbound route length', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    purchased = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(purchased.id, route.id);
    vehicle = getTransportExpansionState().vehicles.find((entry) => entry.id === purchased.id);
    // 70 riders have each remained aboard for 100 tiles, but this route is
    // only seven tiles end-to-end. The bill must cap at seven, not 100.
    vehicle.passengersAboard = 70;
    vehicle.passengerDistanceTiles = 7000;
    cashBeforeDistanceFare = getTransportExpansionState().company.cash;
    dwellTransportVehicleAtStop(vehicle, route, getTransportStopById(stopIds[1]));
    distanceFareResult = {
      aboard: vehicle.passengersAboard,
      lastFareDistanceTiles: vehicle.lastFareDistanceTiles,
      passengerDistanceTiles: vehicle.passengerDistanceTiles,
      tripRevenue: vehicle.tripRevenueAccrued,
      routeRevenue: route.monthToDateRevenue,
      passengerTiles: route.monthToDatePassengerTiles,
      cashDelta: getTransportExpansionState().company.cash - cashBeforeDistanceFare,
    };
  `, context);

  const result = JSON.parse(JSON.stringify(context.distanceFareResult));
  const expectedRevenue = 42 * 35 * 7 * transport.TRANSPORT_FARE_ECONOMY_SCALE;
  assert.equal(result.aboard, 28);
  assert.equal(result.lastFareDistanceTiles, 7);
  assert.equal(result.passengerDistanceTiles, 2800);
  assert.ok(Math.abs(result.tripRevenue - expectedRevenue) < 1e-9);
  assert.ok(Math.abs(result.routeRevenue - expectedRevenue) < 1e-9);
  assert.equal(result.passengerTiles, 42 * 7);
  assert.equal(result.cashDelta, 1, 'fractional remainder stays in company.cashFraction');
});

test('a broken route\'s vehicle idles in place instead of driving or boarding riders', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    busStopMap.delete('5:9');
    markTransportStopsDirty();
    updateTransportSimulation();
    simulateTransportVehiclesDaily();
    driveTransportMinutes(60);
    const stored = () => getTransportExpansionState().vehicles.find((entry) => entry.id === vehicle.id);
    odometerAfterBrokenDay = stored().odometerTiles;
    passengersOnBrokenRoute = getTransportExpansionState().routes[0].monthToDatePassengers;
  `, context);
  assert.equal(context.odometerAfterBrokenDay, 0);
  assert.equal(context.passengersOnBrokenRoute, 0);
});

test('two vehicles dwelling at the same stop share, not double-claim, its persistent queue', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    stop = getTransportStopById(stopIds[0]);
    simulateTransportVehiclesDaily();
    vehicleA = { classId: 'standard_double_decker', passengersAboard: 0, tripRevenueAccrued: 0 };
    vehicleB = { classId: 'standard_double_decker', passengersAboard: 0, tripRevenueAccrued: 0 };
    dwellTransportVehicleAtStop(vehicleA, route, stop);
    boardedByA = vehicleA.passengersAboard;
    dwellTransportVehicleAtStop(vehicleB, route, stop);
    boardedByB = vehicleB.passengersAboard;
    waitingAfterBoth = getTransportStopWaitingCount(stop.id);
  `, context);
  // Fixture: '4:2' is a 3000-population residential building 1 tile from
  // this stop -> originUnits 3000*0.18=540, waiting pool round(540*0.75)=405.
  // The double-decker's 85-seat capacity caps each vehicle's boarding below
  // the pool; the second boards from what the first left, not the full pool.
  assert.equal(context.boardedByA, 85);
  assert.equal(context.boardedByB, 85);
  assert.equal(context.waitingAfterBoth, 405 - 170);
});

test('bus stop queue only falls when the vehicle actually arrives, on the display-minute movement model', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    stop = getTransportStopById(stopIds[0]);
    waitingBeforeAnyRoute = getTransportStopWaitingCount(stop.id);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    simulateTransportVehiclesDaily();
    waitingSeeded = getTransportStopWaitingCount(stop.id);
    // stops are seven tiles apart at 0.75 minutes a tile: 3 minutes in the
    // bus is four tiles down the road
    advanceTransportVehiclesByDisplayMinutes(3);
    progressMidLeg = getTransportExpansionState().vehicles[0].progress;
    waitingMidLeg = getTransportStopWaitingCount(stop.id);
    simulateTransportVehiclesDaily();
    waitingReseeded = getTransportStopWaitingCount(stop.id);
    // 5.25 minutes to the far stop, 1.5 standing there, 5.25 back: at 12
    // minutes the bus is back at this stop and boards its 70 seats
    advanceTransportVehiclesByDisplayMinutes(3);
    waitingWhileAtFarStop = getTransportStopWaitingCount(stop.id);
    dwellAtFarStop = getTransportExpansionState().vehicles[0].dwellMinutesRemaining;
    advanceTransportVehiclesByDisplayMinutes(6);
    waitingAfterActualArrival = getTransportStopWaitingCount(stop.id);
    simulateTransportVehiclesDaily();
    waitingAfterReseed = getTransportStopWaitingCount(stop.id);
    city.weather.typhoonStage = 'signal8';
    waitingDuringStorm = getTransportStopWaitingCount(stop.id);
    city.weather.typhoonStage = 'none';
    setExpansionEnabled('transport', false, { notify: false, autosave: false });
    waitingWhenDisabled = getTransportStopWaitingCount(stop.id);
  `, context);
  assert.equal(context.waitingBeforeAnyRoute, 0);
  // Fixture: '4:2' is a 3000-population residential building 1 tile from
  // this stop -> originUnits 3000*0.18=540, day pool round(540*0.75)=405.
  assert.equal(context.waitingSeeded, 405);
  assert.ok(context.progressMidLeg > 0.5 && context.progressMidLeg < 0.6, `four of seven tiles, got ${context.progressMidLeg}`);
  assert.equal(context.waitingMidLeg, 405);
  assert.equal(context.waitingReseeded, 405, 'seeding replaces rather than stacks the pool');
  assert.equal(context.waitingWhileAtFarStop, 405);
  assert.ok(context.dwellAtFarStop > 0 && context.dwellAtFarStop <= 1.5, 'standing at the far stop');
  // it comes back carrying riders from the shops' stop, so boards up to its free seats
  assert.ok(context.waitingAfterActualArrival < 405 && context.waitingAfterActualArrival >= 405 - 70,
    `queue fell on arrival only, got ${context.waitingAfterActualArrival}`);
  assert.equal(context.waitingAfterReseed, 405);
  assert.equal(context.waitingDuringStorm, 0);
  assert.equal(context.waitingWhenDisabled, 0);
});

test('commuters accrue hour by hour along the traffic curve and the pool is cleared before dawn', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    stop = getTransportStopById(stopIds[0]);
    perHour = [];
    for (let hour = 0; hour < 24; hour++) {
      const before = getTransportStopWaitingCount(stop.id);
      accrueTransportStopCommutersForHour(hour);
      perHour.push(getTransportStopWaitingCount(stop.id) - before);
    }
    afterFullDay = getTransportStopWaitingCount(stop.id);
    accrueTransportStopCommutersForHour(TRANSPORT_STOP_POOL_RESET_HOUR);
    afterReset = getTransportStopWaitingCount(stop.id);
  `, context);
  const perHour = JSON.parse(JSON.stringify(context.perHour));
  // the reset hour clears yesterday, so the day's total is what accrued since
  const accruedSinceReset = perHour.slice(transport.TRANSPORT_STOP_POOL_RESET_HOUR).reduce((a, b) => a + b, 0)
    + perHour[transport.TRANSPORT_STOP_POOL_RESET_HOUR];
  // (hours 0-3 belong to the previous day's pool, hence a little short of 405)
  assert.ok(Math.abs(context.afterFullDay - 405) <= 20, `a day's accrual is the 405-rider pool, got ${context.afterFullDay}`);
  assert.ok(perHour[8] > perHour[12] && perHour[12] > perHour[2], 'morning peak > midday > night');
  assert.ok(perHour[18] > perHour[21], 'evening peak > late evening');
  assert.ok(context.afterReset < context.afterFullDay, 'the reset hour clears the pool');
  assert.ok(accruedSinceReset > 0);
});

test('workplaces send riders home in the evening, and fractional arrivals are carried, not rounded away', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    homeStop = getTransportStopById(stopIds.find((id) => getTransportStopById(id).col === 2));
    workStop = getTransportStopById(stopIds.find((id) => getTransportStopById(id).col === 9));
    home = []; work = [];
    // one sky-day starting at the reset hour, so nothing is cleared midway
    for (let i = 0; i < 24; i++) {
      const hour = (TRANSPORT_STOP_POOL_RESET_HOUR + i) % 24;
      const homeBefore = getTransportStopWaitingCount(homeStop.id);
      const workBefore = getTransportStopWaitingCount(workStop.id);
      accrueTransportStopCommutersForHour(hour);
      home[hour] = getTransportStopWaitingCount(homeStop.id) - homeBefore;
      work[hour] = getTransportStopWaitingCount(workStop.id) - workBefore;
    }
    homeTotal = getTransportStopWaitingCount(homeStop.id);
    workTotal = getTransportStopWaitingCount(workStop.id);
    workCatchment = getTransportStopCatchmentUnits(workStop);
  `, context);
  const home = JSON.parse(JSON.stringify(context.home));
  const work = JSON.parse(JSON.stringify(context.work));
  // '4:9' holds 1000 jobs and no homes: 1000*0.18*0.75 = 135 riders heading home a day
  assert.equal(context.workCatchment.residents, 0);
  assert.ok(Math.abs(context.workCatchment.returnUnits - 180) < 1e-9);
  assert.ok(context.workTotal >= 134 && context.workTotal <= 135, `work stop day total ${context.workTotal}`);
  assert.ok(work[18] > work[8] * 2, `evening rush home (${work[18]}) outweighs the morning (${work[8]})`);
  assert.ok(home[8] > 0 && home[8] >= work[8]);
  // floor-and-carry: the whole day's 405 riders arrive, give or take the last fraction
  assert.ok(context.homeTotal >= 404 && context.homeTotal <= 405, `home stop day total ${context.homeTotal}`);
  assert.ok(home.every((n) => n >= 0) && work.filter((n) => n === 0).length < 6, 'even quiet hours add riders once the carry fills');
});

test('riders held back by signal 8 join the queues when it comes down, and the next 04:00 clear waits for them', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    stop = getTransportStopById(stopIds.find((id) => getTransportStopById(id).col === 2));
    accrueTransportStopCommutersForHour(TRANSPORT_STOP_POOL_RESET_HOUR);
    city.weather.typhoonStage = 'signal8';
    for (let hour = 6; hour < 18; hour++) accrueTransportStopCommutersForHour(hour);
    storedDuringStorm = stop.waitingPassengers;
    backlog = stop.stormBacklog;
    expectedBacklog = 0;
    for (let hour = 6; hour < 18; hour++) expectedBacklog += getTransportStopRidersForHour(stop, hour);
    city.weather.typhoonStage = 'none';
    beforeRelease = getTransportStopWaitingCount(stop.id);
    accrueTransportStopCommutersForHour(18);
    afterRelease = getTransportStopWaitingCount(stop.id);
    hourAlone = getTransportStopRidersForHour(stop, 18);
    // through to 04:00 the next morning (hour 28), ten hours after the signal came down
    for (let hour = 19; hour <= 28; hour++) accrueTransportStopCommutersForHour(hour % 24);
    afterSkippedClear = getTransportStopWaitingCount(stop.id);
    surgeAfterClear = getTransportExpansionState().stormSurgeHour;
    // and on to the following 04:00 (hour 52)
    for (let hour = 29; hour <= 52; hour++) accrueTransportStopCommutersForHour(hour % 24);
    afterNormalClear = getTransportStopWaitingCount(stop.id);
  `, context);
  assert.ok(Math.abs(context.backlog - context.expectedBacklog) < 1e-6, 'every storm hour is held back');
  assert.equal(context.storedDuringStorm, context.beforeRelease, 'nobody joins the visible queue during the storm');
  const released = context.afterRelease - context.beforeRelease;
  assert.ok(Math.abs(released - (context.backlog * 0.7 + context.hourAlone)) <= 1, `70% of the backlog arrives at once, got ${released}`);
  assert.ok(context.afterSkippedClear > context.afterRelease, 'the 04:00 ten hours later does not clear the surge');
  assert.equal(context.surgeAfterClear, null);
  assert.ok(context.afterNormalClear < context.afterSkippedClear, 'the next day clears as usual');
});

test('v3 saves move their history back to the month it covers, once', () => {
  const v3 = {
    schemaVersion: 3,
    enabled: true,
    financeHistory: [{ year: 3027, month: 1, passengers: 9 }, { year: 3027, month: 2, passengers: 8 }],
    routes: [{ id: 'route-1', name: 'A', stopIds: [], history: [{ year: 3027, month: 9, passengers: 5 }] }],
  };
  const migrated = transport.normalizeTransportExpansionState(v3);
  assert.equal(migrated.schemaVersion, 4);
  assert.deepEqual(migrated.financeHistory.map((e) => [e.year, e.month]), [[3026, 12], [3027, 1]]);
  assert.deepEqual(migrated.routes[0].history.map((e) => [e.year, e.month]), [[3027, 8]]);
  const again = transport.normalizeTransportExpansionState(JSON.parse(JSON.stringify(migrated)));
  assert.deepEqual(again.financeHistory.map((e) => [e.year, e.month]), [[3026, 12], [3027, 1]]);
});

test('pre-v0.6 dev saves with x10,000-scale money load back onto the stylized scale', () => {
  const restored = transport.normalizeTransportExpansionState({
    schemaVersion: 2,
    enabled: true,
    unlocked: true,
    company: { name: '九龍巴士有限公司', cash: -400013 },
    vehicles: [
      { id: 'bus-1', classId: 'standard_double_decker', purchasePrice: 2800000 },
      { id: 'bus-2', classId: 'express_single_deck', purchasePrice: 210 },
    ],
  });
  assert.equal(restored.company.cash, -40);
  assert.equal(restored.vehicles[0].purchasePrice, 280);
  // Already-new-scale values pass through untouched.
  assert.equal(restored.vehicles[1].purchasePrice, 210);

  const sane = transport.normalizeTransportExpansionState({
    schemaVersion: 2,
    company: { cash: 599 },
  });
  assert.equal(sane.company.cash, 599);
});

test('three consecutive months in the red auto-suspend every route, and vehicles age monthly (§4)', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    getTransportExpansionState().company.cash = -100;
    settleTransportMonth();
    statusAfterMonth1 = getTransportExpansionState().routes[0].status;
    city.month = 2;
    settleTransportMonth();
    statusAfterMonth2 = getTransportExpansionState().routes[0].status;
    city.month = 3;
    settleTransportMonth();
    statusAfterMonth3 = getTransportExpansionState().routes[0].status;
    monthsInDebtAfterSuspend = getTransportExpansionState().monthsInDebt;
    ageAfterThreeMonths = getTransportExpansionState().vehicles[0].ageMonths;
    financeHistory = getTransportExpansionState().financeHistory;
  `, context);
  assert.equal(context.statusAfterMonth1, 'active');
  assert.equal(context.statusAfterMonth2, 'active');
  assert.equal(context.statusAfterMonth3, 'suspended');
  assert.equal(context.monthsInDebtAfterSuspend, 0);
  assert.equal(context.ageAfterThreeMonths, 3);
  assert.equal(context.financeHistory.length, 3);
  // each settlement, run as months 1, 2 and 3 begin, reports the month that just ended
  assert.deepEqual(
    Array.from(context.financeHistory, (entry) => entry.month),
    [12, 1, 2],
  );
  assert.ok(context.financeHistory.every((entry) => Number.isFinite(entry.net)));
});

test('a positive month-end resets the bankruptcy debt counter', () => {
  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    createTransportRoute({ stopIds, fare: 35 });
    getTransportExpansionState().company.cash = -100;
    settleTransportMonth();
    debtAfterRedMonth = getTransportExpansionState().monthsInDebt;
    getTransportExpansionState().company.cash = 500000;
    city.month = 2;
    settleTransportMonth();
    debtAfterBlackMonth = getTransportExpansionState().monthsInDebt;
  `, context);
  assert.equal(context.debtAfterRedMonth, 1);
  assert.equal(context.debtAfterBlackMonth, 0);
});

test('industrial demand bonus (§14.3) activates only for served industrial buildings and pauses in storms', () => {
  const context = createTransportVm();
  context.buildingData['7:2'] = { type: 'industrial', footprintRows: 1, footprintCols: 1 };
  context.getBuildingJobCapacity = (record) => {
    if (record.type === 'commercial') return 1000;
    if (record.type === 'industrial') return 400;
    return 0;
  };
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    simulateTransportVehiclesDaily();
    driveTransportMinutes(6 * 60);
    updateTransportSimulation();
    industrialBonus = getTransportIndustrialDemandBonus();
    city.weather.typhoonStage = 'signal8';
    industrialBonusInStorm = getTransportIndustrialDemandBonus();
  `, context);
  assert.ok(
    context.industrialBonus > 0 && context.industrialBonus <= transport.TRANSPORT_INDUSTRIAL_DEMAND_BONUS_MAX,
    `expected a positive capped industrial bonus, got ${context.industrialBonus}`,
  );
  assert.equal(context.industrialBonusInStorm, 0);
});

test('ultra-rich (UH) residents generate no boarding demand (§14.4)', () => {
  const context = createTransportVm();
  context.buildingData['4:2'].wealthTier = 'UH';
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    catchment = getTransportStopCatchmentUnits(getTransportStopById(stopIds[0]));
  `, context);
  assert.equal(context.catchment.originUnits, 0);

  const control = createTransportVm();
  control.buildingData['4:2'].wealthTier = 'M';
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    catchment = getTransportStopCatchmentUnits(getTransportStopById(stopIds[0]));
  `, control);
  assert.equal(control.catchment.originUnits, 3000 * 0.18);
});

test('transport construction falls back to city.budget only while the expansion is inactive', () => {
  const context = createTransportVm();
  context.spendBudget = (amount) => {
    if (context.city.budget < amount) return false;
    context.city.budget -= amount;
    return true;
  };
  vm.runInContext(`
    budgetBefore = city.budget;
    inactiveSpend = spendTransportConstruction(50);
    budgetAfterInactiveSpend = city.budget;
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    cashBefore = getTransportExpansionState().company.cash;
    activeSpend = spendTransportConstruction(70);
    budgetAfterActiveSpend = city.budget;
    cashAfterActiveSpend = getTransportExpansionState().company.cash;
  `, context);
  assert.equal(context.inactiveSpend, true);
  assert.equal(context.budgetBefore - context.budgetAfterInactiveSpend, 50);
  assert.equal(context.activeSpend, true);
  // Once active, spending must come from company cash and never touch city.budget.
  assert.equal(context.budgetAfterActiveSpend, context.budgetAfterInactiveSpend);
  assert.equal(context.cashBefore - context.cashAfterActiveSpend, 70);
});

test('a route past TRANSPORT_MAX_ROUTES is rejected, editing/deleting existing routes is not', () => {
  const context = createTransportVm();
  context.TRANSPORT_MAX_ROUTES = transport.TRANSPORT_MAX_ROUTES;
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    createdRoutes = [];
    for (let i = 0; i < TRANSPORT_MAX_ROUTES; i++) {
      createdRoutes.push(createTransportRoute({ stopIds, fare: 35 }));
    }
    limitError = '';
    try {
      createTransportRoute({ stopIds, fare: 35 });
    } catch (error) {
      limitError = error.code;
    }
    routeCountAtLimit = getTransportExpansionState().routes.length;
    updated = updateTransportRoute(createdRoutes[0].id, { fare: 60 });
    deleteTransportRoute(createdRoutes[0].id);
    routeCountAfterDelete = getTransportExpansionState().routes.length;
    recreated = createTransportRoute({ stopIds, fare: 35 });
  `, context);
  assert.equal(context.createdRoutes.length, transport.TRANSPORT_MAX_ROUTES);
  assert.equal(context.limitError, 'routeLimit');
  assert.equal(context.routeCountAtLimit, transport.TRANSPORT_MAX_ROUTES);
  assert.equal(context.updated.fare, 60);
  assert.equal(context.routeCountAfterDelete, transport.TRANSPORT_MAX_ROUTES - 1);
  assert.ok(context.recreated.id);
});

test('enabling managed transport immediately removes fake ambient buses only', () => {
  const originalGate = global.isTransportExpansionActive;
  global.isTransportExpansionActive = () => true;
  try {
    const destroyed = [];
    const vehicle = (category) => ({
      model: { category },
      sprite: { destroy: () => destroyed.push(category) },
    });
    const state = {
      vehicles: [vehicle('bus'), vehicle('minibus'), vehicle('private')],
      dirty: false,
    };
    trafficVisuals.purgeAmbientBusesForTransportExpansion(state);
    assert.deepEqual(state.vehicles.map((entry) => entry.model.category), ['minibus', 'private']);
    assert.deepEqual(destroyed, ['bus']);
    assert.equal(state.dirty, true);
  } finally {
    if (originalGate === undefined) delete global.isTransportExpansionActive;
    else global.isTransportExpansionActive = originalGate;
  }
});

test('browser wiring keeps simulation state out of the visual frame loop', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const simulation = fs.readFileSync(path.join(ROOT, 'simulation.js'), 'utf8');
  const economy = fs.readFileSync(path.join(ROOT, 'sim-economy.js'), 'utf8');
  const visuals = fs.readFileSync(path.join(ROOT, 'transport-visuals.js'), 'utf8');
  assert.ok(html.indexOf('traffic-visuals.js') < html.indexOf('transport-expansion.js'));
  assert.ok(html.indexOf('transport-expansion.js') < html.indexOf('transport-visuals.js'));
  assert.ok(html.indexOf('transport-visuals.js') < html.indexOf('main.js'));
  assert.match(simulation, /updateTransportSimulation\(\)[\s\S]*updateTrafficMap\(\)/);
  // the company's month closes as the calendar turns, not on the pulse count
  assert.doesNotMatch(economy, /settleTransportMonth\(\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'game-clock.js'), 'utf8'), /monthAdvanced && typeof settleTransportMonth === 'function'\) settleTransportMonth\(\)/);
  assert.doesNotMatch(visuals, /Object\.entries\(buildingData\)|for\s*\([^)]*MAP_(?:WIDTH|HEIGHT)/);
  assert.match(visuals, /getTransportVehiclePathPosition\(backing/);
  assert.doesNotMatch(visuals, /Math\.random\(\)|computeTrafficProgressAmount\(/);
});

test('an unnamed stop gets a district+direction default name that a player rename overrides', () => {
  const context = createTransportVm();
  context.getDistrictNameForTile = () => ({
    zh: '油尖旺區', en: 'Yau Tsim Mong', zhRoot: '油尖旺', center: { row: 10, col: 5 },
  });
  context.isNearWaterfront = (row, col) => row === 5 && col === 2;
  context.getCurrentLanguage = () => 'zhHant';
  // Fixed RNG: index 0 always selects the geo-computed direction template.
  context.createRandom = () => () => 0;

  vm.runInContext(`
    stops = listTransportStopSites({ presentOnly: false });
    stopNorth = stops.find((stop) => stop.row === 5 && stop.col === 2);
    stopNorthName = getTransportStopAutoName(stopNorth);
    displayZh = getTransportStopDisplayName(stopNorth, 0);
  `, context);
  // stop is at row 5 above the district centre at row 10 -> north.
  assert.equal(context.stopNorthName.zh, '油尖旺北');
  assert.equal(context.stopNorthName.en, 'Yau Tsim Mong North');
  assert.equal(context.displayZh, '油尖旺北');

  context.getCurrentLanguage = () => 'en';
  vm.runInContext('displayEn = getTransportStopDisplayName(stopNorth, 0);', context);
  assert.equal(context.displayEn, 'Yau Tsim Mong North');

  vm.runInContext(`
    renamed = renameTransportStop(stopNorth.id, '  Custom Name  ');
    displayAfterRename = getTransportStopDisplayName(getTransportStopById(stopNorth.id), 0);
    reverted = renameTransportStop(stopNorth.id, '');
    displayAfterRevert = getTransportStopDisplayName(getTransportStopById(stopNorth.id), 0);
  `, context);
  assert.equal(context.renamed, true);
  assert.equal(context.displayAfterRename, 'Custom Name');
  assert.equal(context.reverted, true);
  assert.equal(context.displayAfterRevert, 'Yau Tsim Mong North');
});

test('the pier template only appears for stops the game considers near water', () => {
  const context = createTransportVm();
  context.getDistrictNameForTile = () => ({
    zh: '油尖旺區', en: 'Yau Tsim Mong', zhRoot: '油尖旺', center: { row: 10, col: 5 },
  });
  // Index -1 (last template) picks "碼頭" only when it was pushed onto the
  // candidate list, i.e. only when isNearWaterfront reports true.
  context.createRandom = () => () => 0.999;

  context.isNearWaterfront = (row, col) => row === 5 && col === 2;
  vm.runInContext(`
    stops = listTransportStopSites({ presentOnly: false });
    waterStop = stops.find((stop) => stop.row === 5 && stop.col === 2);
    waterName = getTransportStopAutoName(waterStop);
  `, context);
  assert.equal(context.waterName.zh, '油尖旺碼頭');
  assert.equal(context.waterName.en, 'Yau Tsim Mong Pier');

  context.isNearWaterfront = () => false;
  vm.runInContext('landName = getTransportStopAutoName(waterStop);', context);
  assert.notEqual(context.landName.zh, '油尖旺碼頭');
});

test('政府補貼: under the act the company is paid 30% of last month\'s costs, and the 兩蚊長者優惠 cost too', () => {
  const context = createTransportVm();
  context.activeActs = new Set();
  vm.runInContext(`
    function isPolicyActive(id) { return activeActs.has(id); }
    function getCouncilPolicyEstimatedMonthlyCost(id) { return id === 'elderlyTwoDollarFare' ? 287 : 0; }
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    vehicle = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(vehicle.id, route.id);
    driveTransportMinutes(24 * 60);
    first = settleTransportMonth();
    dueAfterFirst = getTransportOperatingSubsidyDue();
  `, context);
  assert.equal(context.first.subsidy, 0, 'no act, no subsidy');
  assert.ok(context.first.cost > 0);
  assert.equal(context.dueAfterFirst, Math.round(0.3 * context.first.cost), 'what the act will cost the city next month');

  context.activeActs.add('transportOperatingSubsidy');
  context.activeActs.add('elderlyTwoDollarFare');
  vm.runInContext(`
    city.month = 2;
    driveTransportMinutes(24 * 60);
    cashBefore = getTransportExpansionState().company.cash;
    second = settleTransportMonth();
    cashAfter = getTransportExpansionState().company.cash;
  `, context);
  const s = context.second;
  assert.equal(s.operatingSubsidy, Math.round(0.3 * context.first.cost), 'a month in arrears: last month\'s costs');
  assert.equal(s.elderlyFareSubsidy, 287, 'the elderly-fare act\'s monthly cost goes to the company');
  assert.equal(s.subsidy, s.operatingSubsidy + s.elderlyFareSubsidy);
  assert.equal(s.net, s.revenue + s.subsidy - s.cost);
  assert.equal(context.cashAfter - context.cashBefore, s.subsidy - s.cost, 'cash: costs out, subsidy in (fares were credited as riders alighted)');
  assert.equal(vm.runInContext('getTransportExpansionState().financeHistory.at(-1).subsidy', context), s.subsidy, 'kept in the books');
});

test('a company with $100,000 and more keeps it through a save; only a pre-v0.6 save is scaled back', () => {
  const saved = transport.normalizeTransportExpansionState({
    schemaVersion: 4,
    company: { cash: 150000 },
    vehicles: [{ id: 'bus-1', purchasePrice: 28000 }],
  });
  assert.equal(saved.company.cash, 150000, 'not read back as $15');
  assert.equal(saved.vehicles[0].purchasePrice, 28000);
  const legacy = transport.normalizeTransportExpansionState({
    schemaVersion: 2,
    company: { cash: -400013 },
  });
  assert.equal(legacy.company.cash, -40, 'the old x10,000 scale is still repaired');
});

test('bus designs: each has its own figures, a route counts each bus by its own design', () => {
  const classes = transport.TRANSPORT_VEHICLE_CLASSES;
  assert.deepEqual(Object.keys(classes), [
    'standard_double_decker', 'express_single_deck', 'triaxle_double_decker',
    'kmb_classic_double_decker', 'cmb_classic_double_decker', 'cmb_dms_double_decker', 'cmb_guy_arab_double_decker', 'kmb_cream_red_double_decker',
    'cmb_aircon_white', 'cmb_aircon_cream', 'ctb_olympian_double_decker', 'airport_express', 'nwfb_modern_double_decker', 'ctb_e500_double_decker', 'nlb_e500_double_decker', 'nlb_classic_double_decker', 'kmb_dms_double_decker', 'cmb_aircon_970',
    'kmb_gold_e500_double_decker', 'ctb_cityflyer_double_decker', 'kmb_trident_double_decker', 'lwb_trident_double_decker', 'nwfb_trident_double_decker',
  ]);
  assert.equal(classes.triaxle_double_decker.skin, 'bus_nwfb_dennis_condor');
  assert.equal(transport.getTransportVehicleClassTopSpeed(classes.standard_double_decker), 70);
  assert.equal(transport.getTransportVehicleClassTopSpeed(classes.express_single_deck), 70);
  assert.equal(transport.getTransportVehicleClassTopSpeed(classes.triaxle_double_decker), 67);
  for (const vehicleClass of Object.values(classes)) {
    // riders a month in step with the seats (60 a seat), as the planned economy has it
    assert.equal(vehicleClass.monthlyRidershipCap, vehicleClass.capacity * 60, vehicleClass.id);
    for (const field of ['lengthMetres', 'decks', 'axles']) assert.ok(vehicleClass[field] > 0, `${vehicleClass.id} ${field}`);
  }

  const context = createTransportVm();
  vm.runInContext(`
    setExpansionEnabled('transport', true, { notify: false, autosave: false });
    stopIds = listTransportStopSites().map((stop) => stop.id);
    ensureTransportStopPairs(stopIds, null);
    route = createTransportRoute({ stopIds, fare: 35 });
    depotId = getConnectedCommissionedTransportDepots()[0].id;
    capBefore = getTransportRouteRidershipCapPerBus(route);
    cashBefore = getTransportExpansionState().company.cash;
    nwfb = buyTransportVehicle(depotId, 'triaxle_double_decker');
    paid = cashBefore - getTransportExpansionState().company.cash;
    kmb = buyTransportVehicle(depotId, 'standard_double_decker');
    assignTransportVehicleToRoute(nwfb.id, route.id);
    assignTransportVehicleToRoute(kmb.id, route.id);
    capMixed = getTransportRouteRidershipCapPerBus(route);
    set = setTransportRouteVehicleClass(route.id, 'triaxle_double_decker');
    routeClass = route.vehicleClassId;
    planClass = route.servicePlan.vehicleClassId;
    rejected = setTransportRouteVehicleClass(route.id, 'flying_saucer');
  `, context);
  assert.equal(context.capBefore, 5100, 'no bus yet: the route\'s design');
  assert.equal(context.paid, 230);
  assert.equal(context.nwfb.classId, 'triaxle_double_decker');
  assert.equal(context.capMixed, (4500 + 5100) / 2);
  assert.equal(context.set, true);
  assert.equal(context.routeClass, 'triaxle_double_decker');
  assert.equal(context.planClass, 'triaxle_double_decker');
  assert.equal(context.rejected, false);
});
