function runEconomyProfiledStep(scene, section, action) {
  const shouldProfile = (
    typeof isVisualRouteCalibrationTestModeEnabled === 'function'
    && isVisualRouteCalibrationTestModeEnabled()
    && typeof recordVisualRoutePerformanceDuration === 'function'
  );
  if (!shouldProfile) return action();
  const startedAt = performance.now();
  try {
    return action();
  } finally {
    recordVisualRoutePerformanceDuration(
      scene,
      `sim.economy.${section}`,
      performance.now() - startedAt,
    );
  }
}

function runEconomy(scene) {
  if (city.tick % TICKS_PER_MONTH !== 0) return;
  runEconomyProfiledStep(scene, 'preparation', () => {
    normalizeCityFinanceState();
    updateScienceParkUnlockState();
    const convertedScienceParks = convertEligibleIndustrialToScienceParks(scene);
    if (convertedScienceParks > 0) {
      updatePopulationAndPollution();
      computeHappiness(scene);
      updateDemand();
    }
  });
  const loanPayment = runEconomyProfiledStep(
    scene,
    'loans',
    () => applyMonthlyLoanPayments(),
  );

  runEconomyProfiledStep(scene, 'powerPlants', () => agePowerPlants(scene));

  // 漁業: the night just landed is this month's catch; settled before the budget reads it
  runEconomyProfiledStep(scene, 'fishery', () => {
    if (typeof settleTyphoonShelterFishery === 'function') settleTyphoonShelterFishery();
  });

  const snapshot = runEconomyProfiledStep(
    scene,
    'budget',
    () => {
      // Settle rents against this month's population after the growth pass.
      if (typeof invalidatePublicMarketState === 'function') invalidatePublicMarketState();
      return computeBudgetSnapshot({ loanPayment });
    },
  );
  runEconomyProfiledStep(scene, 'commit', () => {
    city.monthlyIncome = snapshot.totalIncome;
    city.monthlyExpenses = snapshot.totalExpenses;
    city.lastPolicyCost = snapshot.expenses.policy;
    city.lastLoanPayment = snapshot.expenses.loans;
    city.lastBudgetSnapshot = snapshot;
    updateCreditRating();

    const net = city.monthlyIncome - city.monthlyExpenses;
    city.budget += net;

    if (net < 0 && city.tick > TICKS_PER_MONTH) {
      showToast(t('toast.monthlyLoss', { amount: Math.abs(net) }), 'warning');
    }

    if (city.budget < 0 && !city.isBankrupt) {
      city.isBankrupt = true;
      showToast(t('toast.bankruptcy'), 'danger');
    } else if (city.budget >= 0 && city.isBankrupt) {
      city.isBankrupt = false;
    }
  });

  runEconomyProfiledStep(scene, 'history', () => recordCityMetricHistory());
}

function getStockSectorSensitivity(sector) {
  const table = {
    地產: 0.85,
    消費: 0.75,
    科技: 1.00,
    公用: 0.35,
    教育: 0.60,
    金融: 0.90,
    能源: 0.70,
    新能源: 0.82,
    交通: 0.65,
    文娛: 0.68,
    文旅: 0.62,
    醫療: 0.58,
    工業: 0.72,
    通訊: 0.55,
  };
  return table[sector] ?? 0.60;
}

function getStockSectorVolatility(sector) {
  const table = {
    科技: 0.020,
    文娛: 0.018,
    文旅: 0.015,
    消費: 0.013,
    工業: 0.012,
    地產: 0.011,
    金融: 0.010,
    交通: 0.009,
    能源: 0.010,
    新能源: 0.016,
    醫療: 0.009,
    通訊: 0.008,
    公用: 0.006,
    教育: 0.010,
  };
  return table[sector] ?? 0.010;
}

function pickRandomStocks(pool, count) {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, count));
}

function refreshStockListings(force = false) {
  const market = city.stockMarket;
  if (!market || !Array.isArray(market.stocks) || market.stocks.length === 0) return;

  const shouldRotate = force || (city.tick % TICKS_PER_MONTH === 0 && market.lastRotationTick !== city.tick);
  if (!shouldRotate) return;

  const nonHsiListed = market.stocks.filter((stock) => !stock.isHSI && stock.listed);
  const unlisted = market.stocks.filter((stock) => !stock.isHSI && !stock.listed);
  const rotateCount = Math.min(STOCK_LISTING_ROTATE_COUNT, nonHsiListed.length, unlisted.length);
  if (rotateCount <= 0) {
    market.lastRotationTick = city.tick;
    return;
  }

  const delistTargets = [...nonHsiListed]
    .sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0))
    .slice(0, rotateCount);
  const addTargets = pickRandomStocks(unlisted, rotateCount);

  delistTargets.forEach((stock) => { stock.listed = false; });
  addTargets.forEach((stock) => {
    stock.listed = true;
    stock.prevPrice = stock.price;
    stock.changePct = 0;
  });

  market.lastRotationTick = city.tick;
}

function annualToMonthlyReturn(annualReturn) {
  const safeAnnual = clamp(Number(annualReturn) || 0, -0.85, 1.2);
  return Math.pow(1 + safeAnnual, 1 / 12) - 1;
}

function monthlyToTickReturn(monthlyReturn) {
  const safeMonthly = clamp(Number(monthlyReturn) || 0, -0.75, 0.75);
  const ticks = Math.max(1, Number(TICKS_PER_MONTH) || 1);
  return Math.pow(1 + safeMonthly, 1 / ticks) - 1;
}

function monthlyDecayToTickDecay(monthlyDecay) {
  const safeDecay = clamp(Number(monthlyDecay) || 0, 0, 0.999);
  const ticks = Math.max(1, Number(TICKS_PER_MONTH) || 1);
  return Math.pow(safeDecay, 1 / ticks);
}

function getCityStockGrowthPremiumAnnual() {
  const clampOr = (value, min, max, fallback = 0) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return fallback;
    return clamp(numeric, min, max);
  };

  const happiness = clampOr(city.happiness, 0, 1, 0.5);
  const ruleOfLaw = clampOr(city.ruleOfLawIndex, 0, 1, 0.4);
  const demandC = clampOr(city.demandC, -1, 1, 0);
  const pollution = clampOr((Number(city.pollution ?? 0) / 150), 0, 1, 0);
  const net = Number(city.monthlyIncome ?? 0) - Number(city.monthlyExpenses ?? 0);
  const treasuryScore = clamp(net / 22000, -1, 1);

  const rawStrength =
    demandC * 0.34
    + (happiness - 0.5) * 0.36
    + (ruleOfLaw - 0.45) * 0.26
    + treasuryScore * 0.20
    - pollution * 0.28;

  const normalizedStrength = clamp(rawStrength, -1, 1);
  return normalizedStrength * STOCK_CITY_PREMIUM_ANNUAL_MAX;
}

function pickNextStockMarketRegime(currentRegime = 'range') {
  const transition = STOCK_MARKET_REGIME_TRANSITION[currentRegime] ?? STOCK_MARKET_REGIME_TRANSITION.range;
  const roll = Math.random();
  let acc = 0;
  for (const regime of ['bull', 'range', 'bear']) {
    acc += Number(transition?.[regime] ?? 0);
    if (roll <= acc) return regime;
  }
  return 'range';
}

function getRegimeDurationMonths(regime = 'range') {
  const range = STOCK_MARKET_REGIME_DURATION_MONTHS[regime] ?? STOCK_MARKET_REGIME_DURATION_MONTHS.range;
  const min = Math.max(1, Math.floor(range?.[0] ?? 3));
  const max = Math.max(min, Math.floor(range?.[1] ?? min));
  return min + Math.floor(Math.random() * (max - min + 1));
}

function refreshStockMarketRegime() {
  const market = city.stockMarket;
  if (!market) return;

  if (!['bull', 'range', 'bear'].includes(market.regime)) {
    market.regime = 'range';
  }
  if (!Number.isFinite(Number(market.regimeMonthsLeft)) || market.regimeMonthsLeft <= 0) {
    market.regimeMonthsLeft = getRegimeDurationMonths(market.regime);
    return;
  }

  if (city.tick % TICKS_PER_MONTH !== 0) return;

  market.regimeMonthsLeft = Math.max(0, market.regimeMonthsLeft - 1);
  if (market.regimeMonthsLeft <= 0) {
    market.regime = pickNextStockMarketRegime(market.regime);
    market.regimeMonthsLeft = getRegimeDurationMonths(market.regime);
  }
}

function ensureStockCrashState(market = city.stockMarket) {
  if (!market) return null;
  if (!market.crash || typeof market.crash !== 'object') market.crash = {};
  const crash = market.crash;
  crash.active = !!crash.active;
  crash.monthsLeft = Math.max(0, Math.floor(Number(crash.monthsLeft) || 0));
  crash.cooldownMonths = Math.max(0, Math.floor(Number(crash.cooldownMonths) || 0));
  crash.severity = clamp(Number(crash.severity) || 0, 0, STOCK_CRASH_DROP_RANGE[1]);
  crash.openingHsi = Math.max(1, Math.round(Number(crash.openingHsi) || Number(market.hsi) || HSI_BASE_LEVEL));
  crash.closingHsi = Math.max(1, Math.round(Number(crash.closingHsi) || Number(market.hsi) || HSI_BASE_LEVEL));
  crash.startedYear = Math.max(0, Math.floor(Number(crash.startedYear) || 0));
  crash.startedMonth = Math.max(0, Math.floor(Number(crash.startedMonth) || 0));
  crash.lastUpdateMonthIndex = Number.isFinite(Number(crash.lastUpdateMonthIndex))
    ? Math.floor(Number(crash.lastUpdateMonthIndex))
    : -1;
  crash.trigger = String(crash.trigger || '');
  crash.newsVariant = Math.max(0, Math.floor(Number(crash.newsVariant) || 0)) % 5;
  if (crash.monthsLeft <= 0) crash.active = false;
  return crash;
}

function getStockCrashRiskProfile() {
  const epidemic = clamp(city.epidemicSeverity ?? 0, 0, 1) * 0.045;
  const pollution = clamp((city.pollution ?? 0) / 160, 0, 1) * 0.025;
  const unemployment = clamp(((city.unemploymentRate ?? 0) - 0.10) / 0.35, 0, 1) * 0.020;
  const net = Number(city.monthlyIncome ?? 0) - Number(city.monthlyExpenses ?? 0);
  const fiscal = clamp(-net / 25000, 0, 1) * 0.012;
  const bear = city.stockMarket?.regime === 'bear' ? 0.008 : 0;
  const contributions = { epidemic, pollution, unemployment, fiscal, bear };
  const trigger = Object.entries(contributions)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || 'market';
  const chance = clamp(
    STOCK_CRASH_BASE_MONTHLY_CHANCE + Object.values(contributions).reduce((sum, value) => sum + value, 0),
    0,
    STOCK_CRASH_MAX_MONTHLY_CHANCE,
  );
  return { chance, trigger, contributions };
}

function recalculateStockMarketHsi(market = city.stockMarket) {
  if (!market || !Array.isArray(market.stocks)) return HSI_BASE_LEVEL;
  const componentStocks = market.stocks.filter((stock) => stock.isHSI && stock.listed);
  if (componentStocks.length === 0) return Number(market.hsi) || HSI_BASE_LEVEL;
  const currentCap = componentStocks.reduce((sum, stock) => {
    const shares = Math.max(1, Number(stock.sharesOutstanding ?? 1));
    return sum + Math.max(1, Number(stock.price ?? 1)) * shares;
  }, 0);
  const baseCap = componentStocks.reduce((sum, stock) => {
    const shares = Math.max(1, Number(stock.sharesOutstanding ?? 1));
    return sum + Math.max(1, Number(stock.basePrice ?? stock.price ?? 1)) * shares;
  }, 0);
  market.prevHsi = Number.isFinite(market.hsi) ? market.hsi : HSI_BASE_LEVEL;
  market.hsi = baseCap > 0
    ? Math.round(clamp(HSI_BASE_LEVEL * (currentCap / baseCap), HSI_MIN_LEVEL, HSI_MAX_LEVEL))
    : HSI_BASE_LEVEL;
  return market.hsi;
}

// ── Government ("Monetary Authority") stock trading ─────────────────────────

function getGovernmentPortfolio(market = city.stockMarket) {
  if (!market) return null;
  if (!market.governmentPortfolio || typeof market.governmentPortfolio !== 'object') {
    market.governmentPortfolio = { positions: {}, realizedPnl: 0 };
  }
  if (!market.governmentPortfolio.positions || typeof market.governmentPortfolio.positions !== 'object') {
    market.governmentPortfolio.positions = {};
  }
  if (!Number.isFinite(Number(market.governmentPortfolio.realizedPnl))) {
    market.governmentPortfolio.realizedPnl = 0;
  }
  return market.governmentPortfolio;
}

// buying: the exchange and a treasury above STOCK_GOV_UNLOCK_BUDGET
function isGovernmentStockTradingUnlocked() {
  return hasBuildingType('stock_exchange') && Number(city.budget) > STOCK_GOV_UNLOCK_BUDGET;
}

function hasGovernmentStockHoldings(market = city.stockMarket) {
  return Object.values(market?.governmentPortfolio?.positions ?? {}).some((position) => Number(position?.shares) > 0);
}

// selling: the exchange and something to sell. A buy that took the treasury under the bar
// used to lock the shares it bought too, until the budget came back over it.
function isGovernmentStockSellingUnlocked(market = city.stockMarket) {
  return hasBuildingType('stock_exchange') && hasGovernmentStockHoldings(market);
}

function getStockMarketCapValue(stock) {
  const shares = Math.max(1, Number(stock.sharesOutstanding ?? 1));
  return Math.max(1, Number(stock.price ?? stock.basePrice ?? 1)) * shares;
}

// How far an order of this size moves the price (unsigned).
function getGovernmentTradeImpact(stock, notional) {
  const marketCap = getStockMarketCapValue(stock);
  const rawImpact = (Math.max(0, notional) / marketCap) * STOCK_GOV_PRICE_IMPACT_COEFFICIENT;
  return clamp(rawImpact, 0, STOCK_GOV_MAX_PRICE_IMPACT_PER_TRADE);
}

// A government order fills along the move it makes (Norton 2026-11-17, 合理的投資獲利): half way
// between the price before it and the price it leaves behind - a buy above the quote, a sale below.
// Filling at the old quote while the order itself moved the price let a buy then an immediate sale
// bank the move: ten clicks while paused made $3.6M. Now a round trip costs a little, and profit has
// to come from the market itself (a crash bought, a bull market held).
function getGovernmentTradeFillPrice(price, impact, direction) {
  return price * (1 + direction * impact / 2);
}

// direction: +1 for a buy order (pushes price up), -1 for a sell order
// (pushes price down) - both directions use the same formula, so a large
// government sale depresses a stock exactly as much as an equal-sized
// purchase would have lifted it.
function applyGovernmentTradePriceImpact(stock, notional, direction) {
  const impact = getGovernmentTradeImpact(stock, notional) * direction;
  const prevPrice = Math.max(1, Number(stock.price ?? stock.basePrice ?? 1));
  const nextPrice = Math.max(1, prevPrice * (1 + impact));
  stock.prevPrice = prevPrice;
  stock.price = Number(nextPrice.toFixed(2));
  stock.changePct = (stock.price - prevPrice) / prevPrice;
  if (!Array.isArray(stock.history)) stock.history = [prevPrice];
  stock.history.push(stock.price);
  if (stock.history.length > 32) stock.history.shift();
  return impact;
}

function buyGovernmentStock(symbol, cashAmount) {
  if (!isGovernmentStockTradingUnlocked()) return { success: false, reason: 'locked' };
  const market = city.stockMarket;
  const stock = market?.stocks?.find((entry) => entry.symbol === symbol && entry.listed);
  if (!stock) return { success: false, reason: 'not-found' };

  const requestedCash = Math.max(0, Number(cashAmount) || 0);
  if (requestedCash <= 0) return { success: false, reason: 'invalid-amount' };
  if (requestedCash > Number(city.budget)) return { success: false, reason: 'insufficient-funds' };

  const price = Math.max(1, Number(stock.price ?? stock.basePrice ?? 1));
  const feeRate = STOCK_GOV_TRANSACTION_FEE_RATE;
  const shares = Math.floor(requestedCash / (price * (1 + feeRate)));
  if (shares <= 0) return { success: false, reason: 'amount-too-small' };

  const portfolio = getGovernmentPortfolio(market);
  const existing = portfolio.positions[symbol] ?? { shares: 0, avgCost: 0 };
  const sharesOutstanding = Math.max(1, Number(stock.sharesOutstanding ?? 1));
  const maxShares = Math.floor(sharesOutstanding * STOCK_GOV_MAX_OWNERSHIP_FRACTION);
  let allowedShares = Math.min(shares, Math.max(0, maxShares - existing.shares));
  if (allowedShares <= 0) return { success: false, reason: 'ownership-cap' };

  // the fill is above the quote, so the order shrinks to what the cash asked for still buys
  let fillPrice = getGovernmentTradeFillPrice(price, getGovernmentTradeImpact(stock, allowedShares * price), 1);
  if (allowedShares * fillPrice * (1 + feeRate) > requestedCash) {
    allowedShares = Math.floor(requestedCash / (fillPrice * (1 + feeRate)));
    if (allowedShares <= 0) return { success: false, reason: 'amount-too-small' };
    fillPrice = getGovernmentTradeFillPrice(price, getGovernmentTradeImpact(stock, allowedShares * price), 1);
  }
  const cost = allowedShares * fillPrice;
  const fee = cost * feeRate;
  const totalSpend = cost + fee;
  if (totalSpend > Number(city.budget)) return { success: false, reason: 'insufficient-funds' };

  city.budget -= totalSpend;
  const newShares = existing.shares + allowedShares;
  const newAvgCost = ((existing.shares * existing.avgCost) + cost) / newShares;
  portfolio.positions[symbol] = { shares: newShares, avgCost: newAvgCost };

  const impact = applyGovernmentTradePriceImpact(stock, allowedShares * price, 1);
  recalculateStockMarketHsi(market);

  if (
    market.crash?.active
    && cost >= STOCK_GOV_NEWS_MIN_NOTABLE_AMOUNT
    && typeof announceGovernmentMarketIntervention === 'function'
  ) {
    announceGovernmentMarketIntervention({ symbol, cost, newPrice: stock.price });
  } else if (
    !market.crash?.active
    && cost >= STOCK_GOV_NEWS_MIN_NOTABLE_AMOUNT
    && typeof announceGovernmentLargeBuy === 'function'
  ) {
    announceGovernmentLargeBuy({ symbol, cost, newPrice: stock.price });
  }

  return {
    success: true, symbol, shares: allowedShares, cost, fee, totalSpend, impact, fillPrice, newPrice: stock.price,
  };
}

function sellGovernmentStock(symbol, shareCount) {
  if (!hasBuildingType('stock_exchange')) return { success: false, reason: 'locked' };
  const market = city.stockMarket;
  const stock = market?.stocks?.find((entry) => entry.symbol === symbol);
  if (!stock) return { success: false, reason: 'not-found' };

  const portfolio = getGovernmentPortfolio(market);
  const position = portfolio.positions[symbol];
  if (!position || position.shares <= 0) return { success: false, reason: 'no-position' };

  const requestedShares = Math.max(0, Math.floor(Number(shareCount) || 0));
  if (requestedShares <= 0) return { success: false, reason: 'invalid-amount' };
  const sellShares = Math.min(requestedShares, position.shares);

  const price = Math.max(1, Number(stock.price ?? stock.basePrice ?? 1));
  const fillPrice = getGovernmentTradeFillPrice(price, getGovernmentTradeImpact(stock, sellShares * price), -1);
  const grossProceeds = sellShares * fillPrice;
  const fee = grossProceeds * STOCK_GOV_TRANSACTION_FEE_RATE;
  const netProceeds = grossProceeds - fee;
  const realizedGain = (fillPrice - position.avgCost) * sellShares - fee;

  city.budget += netProceeds;
  portfolio.realizedPnl = (Number(portfolio.realizedPnl) || 0) + realizedGain;
  const remainingShares = position.shares - sellShares;
  if (remainingShares <= 0) {
    delete portfolio.positions[symbol];
  } else {
    portfolio.positions[symbol] = { shares: remainingShares, avgCost: position.avgCost };
  }

  const impact = applyGovernmentTradePriceImpact(stock, sellShares * price, -1);
  recalculateStockMarketHsi(market);

  if (realizedGain >= STOCK_GOV_NEWS_MIN_NOTABLE_AMOUNT && typeof announceGovernmentTradingProfit === 'function') {
    announceGovernmentTradingProfit({ symbol, gain: realizedGain });
  } else if (
    realizedGain <= -STOCK_GOV_NEWS_MIN_NOTABLE_AMOUNT
    && typeof announceGovernmentTradingLoss === 'function'
  ) {
    announceGovernmentTradingLoss({ symbol, loss: -realizedGain });
  }

  return {
    success: true, symbol, shares: sellShares, grossProceeds, fee, netProceeds, realizedGain, impact, fillPrice, newPrice: stock.price,
  };
}

function getGovernmentPortfolioMarketValue(market = city.stockMarket) {
  const portfolio = getGovernmentPortfolio(market);
  if (!portfolio) return 0;
  return Object.entries(portfolio.positions).reduce((sum, [symbol, position]) => {
    const stock = market.stocks?.find((entry) => entry.symbol === symbol);
    const price = Math.max(1, Number(stock?.price ?? stock?.basePrice ?? 1));
    return sum + position.shares * price;
  }, 0);
}

function getGovernmentPortfolioUnrealizedPnl(market = city.stockMarket) {
  const portfolio = getGovernmentPortfolio(market);
  if (!portfolio) return 0;
  return Object.entries(portfolio.positions).reduce((sum, [symbol, position]) => {
    const stock = market.stocks?.find((entry) => entry.symbol === symbol);
    const price = Math.max(1, Number(stock?.price ?? stock?.basePrice ?? 1));
    return sum + (price - position.avgCost) * position.shares;
  }, 0);
}

function triggerStockMarketCrash(
  market = city.stockMarket,
  severityRoll = Math.random(),
  durationRoll = Math.random(),
  cooldownRoll = Math.random(),
  newsRoll = Math.random(),
  trigger = 'market',
) {
  if (!market || !Array.isArray(market.stocks)) return null;
  const crash = ensureStockCrashState(market);
  const severity = STOCK_CRASH_DROP_RANGE[0]
    + clamp(Number(severityRoll) || 0, 0, 0.999999)
      * (STOCK_CRASH_DROP_RANGE[1] - STOCK_CRASH_DROP_RANGE[0]);
  const duration = STOCK_CRASH_DURATION_MONTHS[0]
    + Math.floor(clamp(Number(durationRoll) || 0, 0, 0.999999)
      * (STOCK_CRASH_DURATION_MONTHS[1] - STOCK_CRASH_DURATION_MONTHS[0] + 1));
  const cooldown = STOCK_CRASH_COOLDOWN_MONTHS[0]
    + Math.floor(clamp(Number(cooldownRoll) || 0, 0, 0.999999)
      * (STOCK_CRASH_COOLDOWN_MONTHS[1] - STOCK_CRASH_COOLDOWN_MONTHS[0] + 1));
  const openingHsi = Math.max(1, Math.round(Number(market.hsi) || HSI_BASE_LEVEL));

  market.stocks.forEach((stock) => {
    if (!stock.listed) return;
    const previousPrice = Math.max(1, Number(stock.price ?? stock.basePrice ?? 1));
    const closingPrice = Math.max(1, previousPrice * (1 - severity));
    stock.prevPrice = previousPrice;
    stock.price = Number(closingPrice.toFixed(2));
    stock.changePct = (stock.price - previousPrice) / previousPrice;
    stock.idioShock = Math.min(Number(stock.idioShock) || 0, -0.04 * getStockSectorSensitivity(stock.sector));
    if (!Array.isArray(stock.history)) stock.history = [previousPrice];
    stock.history.push(stock.price);
    if (stock.history.length > 32) stock.history.shift();
  });
  recalculateStockMarketHsi(market);

  Object.assign(crash, {
    active: true,
    monthsLeft: duration,
    cooldownMonths: cooldown,
    severity,
    openingHsi,
    closingHsi: Math.max(1, Math.round(Number(market.hsi) || openingHsi * (1 - severity))),
    startedYear: city.year,
    startedMonth: city.month,
    lastUpdateMonthIndex: city.year * 12 + city.month - 1,
    trigger,
    newsVariant: Math.floor(clamp(Number(newsRoll) || 0, 0, 0.999999) * 5),
  });
  market.regime = 'bear';
  market.regimeMonthsLeft = Math.max(Number(market.regimeMonthsLeft) || 0, duration);

  if (typeof announceStockMarketCrash === 'function') announceStockMarketCrash(crash);
  if (typeof showToast === 'function') {
    const percent = Math.round(severity * 100);
    showToast(`股災爆發：恆指單日急跌 ${percent}%`, 'danger');
  }
  return crash;
}

function updateStockMarketCrashEvent(market = city.stockMarket) {
  if (!market || city.tick % TICKS_PER_MONTH !== 0) return null;
  const crash = ensureStockCrashState(market);
  const monthIndex = city.year * 12 + city.month - 1;
  if (crash.lastUpdateMonthIndex === monthIndex) return null;
  crash.lastUpdateMonthIndex = monthIndex;

  if (crash.active) {
    crash.monthsLeft = Math.max(0, crash.monthsLeft - 1);
    if (crash.monthsLeft <= 0) crash.active = false;
    return null;
  }
  if (crash.cooldownMonths > 0) {
    crash.cooldownMonths--;
    return null;
  }

  const risk = getStockCrashRiskProfile();
  if (Math.random() >= risk.chance) return null;
  return triggerStockMarketCrash(market, Math.random(), Math.random(), Math.random(), Math.random(), risk.trigger);
}

function updateStockMarketTick() {
  const market = city.stockMarket;
  if (!market || !Array.isArray(market.stocks) || market.stocks.length === 0) return;
  if (!hasBuildingType('stock_exchange')) {
    resetDormantStockMarket(market);
    return;
  }

  const clampOr = (value, min, max, fallback = 0) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return fallback;
    return clamp(numeric, min, max);
  };

  refreshStockMarketRegime();

  const crashState = ensureStockCrashState(market);
  const crashActive = !!crashState?.active;
  const regime = ['bull', 'range', 'bear'].includes(market.regime) ? market.regime : 'range';
  const regimeAnnualDrift = STOCK_MARKET_REGIME_ANNUAL_DRIFT[regime] ?? STOCK_MARKET_REGIME_ANNUAL_DRIFT.range;
  const regimeVolMultiplier = (STOCK_MARKET_REGIME_VOL_MULTIPLIER[regime] ?? STOCK_MARKET_REGIME_VOL_MULTIPLIER.range)
    * (crashActive ? 1.35 : 1);
  const ticksPerMonth = Math.max(1, Number(TICKS_PER_MONTH) || 1);
  const tickVolScale = 1 / Math.sqrt(ticksPerMonth);
  const tickShockDecay = monthlyDecayToTickDecay(STOCK_IDIO_SHOCK_DECAY);
  const cityPremiumAnnual = getCityStockGrowthPremiumAnnual();
  const policyPremiumAnnual =
    (isPolicyActive('stockExchangeAct') ? 0.006 : 0)
    + (isPolicyActive('foreignInvestmentIncentive') ? 0.004 : 0)
    + (isPolicyActive('tourismPromotion') ? 0.002 : 0);
  const fairGrowthAnnual = regimeAnnualDrift * STOCK_FAIR_VALUE_REGIME_WEIGHT + cityPremiumAnnual * 0.5;
  const fairGrowthMonthly = annualToMonthlyReturn(fairGrowthAnnual);
  const fairGrowthTick = monthlyToTickReturn(fairGrowthMonthly);

  market.stocks.forEach((stock) => {
    if (!stock.listed) return;
    const sensitivity = getStockSectorSensitivity(stock.sector);
    const volatility = getStockSectorVolatility(stock.sector);
    const prevPrice = Math.max(1, Number(stock.price ?? stock.basePrice ?? 1));

    const basePrice = Math.max(1, Number(stock.basePrice ?? prevPrice));
    const fairValue = Math.max(1, Number(stock.fairValue ?? prevPrice));
    const nextFairValue = clamp(
      fairValue * (1 + fairGrowthTick),
      basePrice * STOCK_FAIR_VALUE_MIN_MULTIPLE,
      basePrice * STOCK_FAIR_VALUE_MAX_MULTIPLE,
    );
    stock.fairValue = Number(nextFairValue.toFixed(4));

    const crashDriftAnnual = crashActive ? -(0.10 + crashState.severity * 0.20) * sensitivity : 0;
    const stockDriftAnnual = regimeAnnualDrift
      + (cityPremiumAnnual + policyPremiumAnnual) * sensitivity
      + crashDriftAnnual;
    const stockDriftMonthly = annualToMonthlyReturn(stockDriftAnnual);
    const stockDriftTick = monthlyToTickReturn(stockDriftMonthly);
    const valuationGap = (prevPrice - nextFairValue) / nextFairValue;
    const meanReversion = -valuationGap * (STOCK_MARKET_MEAN_REVERSION / ticksPerMonth)
      * (stock.isHSI ? 1.12 : 1)
      * (crashActive ? 0.18 : 1);

    const prevIdioShock = clampOr(stock.idioShock, -0.5, 0.5, 0);
    const shockKick = ((Math.random() - 0.5) * 2) * volatility * STOCK_IDIO_SHOCK_SCALE * tickVolScale;
    const nextIdioShock = prevIdioShock * tickShockDecay + shockKick;
    stock.idioShock = clamp(nextIdioShock, -0.28, 0.28);

    const noise = ((Math.random() - 0.5) * 2) * volatility * regimeVolMultiplier * tickVolScale;
    const tickChangeRaw = stockDriftTick + meanReversion + stock.idioShock + noise;
    const tickChange = Number.isFinite(tickChangeRaw)
      ? clamp(tickChangeRaw, -volatility * 3.5 * regimeVolMultiplier, volatility * 3.3 * regimeVolMultiplier)
      : ((Math.random() - 0.5) * volatility);

    const nextPriceRaw = prevPrice * (1 + tickChange);
    const nextPrice = Math.max(1, Number.isFinite(nextPriceRaw) ? nextPriceRaw : prevPrice);

    stock.prevPrice = prevPrice;
    stock.price = Number(nextPrice.toFixed(2));
    stock.changePct = (stock.price - prevPrice) / prevPrice;
    if (!Array.isArray(stock.history)) stock.history = [stock.prevPrice];
    stock.history.push(stock.price);
    if (stock.history.length > 32) stock.history.shift();
  });

  recalculateStockMarketHsi(market);
  updateStockMarketCrashEvent(market);

  refreshStockListings(false);
}

function resetDormantStockMarket(market = city.stockMarket) {
  if (!market || !Array.isArray(market.stocks)) return;
  market.hsi = HSI_BASE_LEVEL;
  market.prevHsi = HSI_BASE_LEVEL;
  market.regime = 'range';
  market.regimeMonthsLeft = 0;
  market.crash = {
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
  };
  market.stocks.forEach((stock) => {
    const basePrice = Math.max(1, Number(stock.basePrice ?? stock.price ?? 1));
    stock.price = basePrice;
    stock.prevPrice = basePrice;
    stock.changePct = 0;
    stock.fairValue = basePrice;
    stock.idioShock = 0;
    stock.history = [basePrice];
  });
}

function recordCityMetricHistory() {
  const label = `${city.year}-${String(city.month).padStart(2, '0')}`;
  const pushPoint = (arr, value) => {
    if (!Array.isArray(arr)) return;
    if (arr.length && arr[arr.length - 1]?.label === label) {
      arr[arr.length - 1].value = value;
      return;
    }
    arr.push({ label, value });
    if (arr.length > 120) arr.shift();
  };

  let avgLandValue = 0;
  const cachedLandValueMap = typeof getCachedZoneGrowthLandValueMap === 'function'
    ? getCachedZoneGrowthLandValueMap()
    : null;
  if (Array.isArray(cachedLandValueMap)) {
    avgLandValue = computeAverageLandValueFromMap(cachedLandValueMap);
  } else if (typeof computeLandValueMap === 'function') {
    avgLandValue = computeAverageLandValueFromMap(computeLandValueMap());
  }

  pushPoint(city.educationHistory, clamp(city.educationAverageLevel ?? 0, 0, 1));
  pushPoint(city.crimeHistory, clamp(city.crimeRateIndex ?? 0, 0, 1));
  pushPoint(city.governmentIncomeHistory, Number(city.monthlyIncome ?? 0));
  pushPoint(city.happinessHistory, clamp(city.happiness ?? 0, 0, 1));
  pushPoint(city.landValueHistory, clamp(avgLandValue, 0, 1));
  pushPoint(city.pollutionHistory, Number(city.pollution ?? 0));
  pushPoint(city.hsiHistory, Number(city.stockMarket?.hsi ?? HSI_BASE_LEVEL));
  pushPoint(city.unemploymentHistory, clamp(city.unemploymentRate ?? 0, 0, 1));
  pushPoint(city.healthHistory, clamp(city.healthIndex ?? 0, 0, 1));
  pushPoint(city.lifeExpectancyHistory, Number(city.lifeExpectancy ?? 70));
  pushPoint(city.epidemicHistory, clamp(city.epidemicSeverity ?? 0, 0, 1));
  pushPoint(city.hospitalUtilizationHistory, clamp(city.hospitalUtilization ?? 0, 0, 1.35));
  pushPoint(city.cityAttractivenessHistory, clamp(city.cityAttractiveness ?? 0, 0, 100));
  pushPoint(city.cityRidiculeHistory, clamp(city.cityRidicule ?? 0, 0, 100));
  pushPoint(city.tourismAppealHistory, clamp(city.tourismAppeal ?? 0, 0, 100));
}

function computeAverageLandValueFromMap(landValueMap) {
  if (!Array.isArray(landValueMap)) return 0;
  let sum = 0;
  let count = 0;
  const cachedTiles = typeof getZoneGrowthTiles === 'function'
    ? getZoneGrowthTiles()
    : null;
  if (Array.isArray(cachedTiles)) {
    cachedTiles.forEach(({ row, col }) => {
      if (zoneMap[row]?.[col] === ZONE_NONE) return;
      const value = landValueMap[row]?.[col];
      if (!Number.isFinite(value)) return;
      sum += value;
      count++;
    });
    return count > 0 ? sum / count : 0;
  }
  for (let r = 0; r < MAP_HEIGHT; r++) {
    for (let c = 0; c < MAP_WIDTH; c++) {
      if (zoneMap[r][c] === ZONE_NONE) continue;
      const value = landValueMap[r]?.[c];
      if (!Number.isFinite(value)) continue;
      sum += value;
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

function agePowerPlants(scene) {
  Object.entries(buildingData).forEach(([id, record]) => {
    if (!POWER_PLANT_STATS[record.type]) return;

    record.age = Math.max(0, Number(record.age ?? 0) + 1);
    let remaining = getPowerPlantRemainingMonths(record);
    let state = getPowerPlantState(record);
    const building = scene?.buildingSprites.get(id);

    if (remaining <= 0) {
      const replacementCost = getPowerPlantReplacementCost(record.type);
      if (city.autoReplacePowerPlants && replacementCost > 0 && city.budget >= replacementCost) {
        city.budget -= replacementCost;
        record.age = 0;
        record.powerState = 'active';
        record.powerOutput = getPowerPlantOutput(record);
        record.powerLoad = 0;
        remaining = getPowerPlantRemainingMonths(record);
        showToast(t('toast.powerPlantAutoReplaced', {
          plant: getPowerPlantDisplayName(record.type),
          cost: replacementCost,
        }), 'success');
      } else {
        record.powerState = 'abandoned';
        record.powerOutput = 0;
      }
    } else if (state === 'degraded') {
      record.powerState = 'degraded';
      record.powerOutput = getPowerPlantOutput(record);
    } else {
      record.powerState = 'active';
      record.powerOutput = getPowerPlantOutput(record);
    }

    record.powerRemainingMonths = remaining;
    record.powerWarning = isPowerPlantNearRetirement(record);
    record.powerMaintenance = getPowerPlantMaintenance(record);

    if (!building) return;
    if (record.powerState === 'abandoned') {
      building.setAlpha(0.55);
      building.setTint(0x9a9a9a);
    } else if (record.powerState === 'degraded') {
      building.setAlpha(0.86);
      building.setTint(record.type === 'power_plant_coal' ? 0xd9b873 : 0xf0dc98);
    } else {
      building.clearTint();
      building.setAlpha(1);
    }
  });
}

function getPowerPlantReplacementCost(type) {
  if (type === 'power_plant_coal') return COST_COAL_PLANT;
  if (type === 'power_plant_solar') return COST_SOLAR_PLANT;
  if (type === 'power_plant_nuclear') return COST_NUCLEAR_PLANT;
  return 0;
}

function getPowerPlantDisplayName(type) {
  if (type === 'power_plant_coal') return t('building.coalPlant');
  if (type === 'power_plant_solar') return t('building.solarPlant');
  if (type === 'power_plant_nuclear') return t('building.nuclearPlant');
  return t('building.generic');
}

function applyMonthlyLoanPayments() {
  if (!city.loans.length) return 0;
  let total = 0;
  city.loans.forEach((loan) => {
    const monthlyRate = (loan.annualRate ?? 0) / 12;
    const interest = loan.balance * monthlyRate;
    const payment = Math.min(loan.balance + interest, loan.monthlyPayment ?? 0);
    loan.balance = Math.max(0, loan.balance + interest - payment);
    loan.monthsLeft = Math.max(0, (loan.monthsLeft ?? 1) - 1);
    total += payment;
  });
  city.loans = city.loans.filter((loan) => loan.balance > 1 && loan.monthsLeft > 0);
  return Math.round(total);
}
