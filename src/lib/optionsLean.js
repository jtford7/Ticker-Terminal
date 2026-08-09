// "Options Lean" -- a heuristic read on options positioning built entirely
// from data this app already computes: technicals blended with long-term
// financials (the existing Quality/Value scores), plus ATR% and
// next-earnings date for the strike band and expiration window. No
// options-chain data (real strikes, open interest, implied volatility) is
// used in this scoring -- the /api/options/chain route exists (see
// optionsChain.js) but is display-only, not folded into this score. So
// there is no real strike/expiry to "look up" here, only documented
// judgment-call formulas, same convention as scoring.js. Informational
// only -- not a trade recommendation, and never presented as if pulled
// from a real chain.

// Three horizons, each with its own fixed DTE and its own leg-blend weight.
// The DTE doubles as both "how far out is the suggested expiration" and
// "which RS-vs-SPY window / which technical inputs even make sense at this
// horizon" -- a 14-day RSI or a single day's move says nothing useful about
// a 360-day view, so those inputs are only used for 'short'. Financial-leg
// weight rises with horizon length (Quality/Value are structural,
// multi-year reads -- they matter more the longer you're notionally
// holding), a judgment call, not backtested.
export const OPTIONS_LEAN_HORIZONS = {
  short: { label: 'Short (30D)', dte: 30, technicalWeight: 0.7, financialWeight: 0.3 },
  medium: { label: 'Medium (180D)', dte: 180, technicalWeight: 0.5, financialWeight: 0.5 },
  long: { label: 'Long (360D)', dte: 360, technicalWeight: 0.25, financialWeight: 0.75 },
};

function clamp(v, lo = 0, hi = 100) {
  return Math.min(hi, Math.max(lo, v));
}

function weightedAverage(parts) {
  // parts: [[value, weight], ...] -- missing values (null/undefined) are
  // dropped and the remaining weights renormalized, same pattern as
  // computeOverallGrade/computeValueScore in scoring.js.
  const present = parts.filter(([v]) => v != null);
  if (present.length === 0) return null;
  const totalWeight = present.reduce((sum, [, w]) => sum + w, 0);
  if (totalWeight === 0) return null;
  return present.reduce((sum, [v, w]) => sum + v * w, 0) / totalWeight;
}

function maSubScore(pctAboveMA50, pctAboveMA200) {
  const ma50Score = pctAboveMA50 != null ? clamp(50 + pctAboveMA50 * 3) : null;
  const ma200Score = pctAboveMA200 != null ? clamp(50 + pctAboveMA200 * 2) : null;
  return { ma50Score, ma200Score };
}

// SHORT (30D): moving-average position, MACD histogram (convergence/
// divergence of momentum), RSI(14), RS vs SPY over 3M, and today's % move
// in the underlying (there's no live options price feed in this app, so the
// underlying's own day move stands in for "has the option moved today").
// Weights (MA 25% / MACD 25% / RSI 15% / RS-3M 20% / day move 15%) are a
// judgment call, not backtested; each missing input is dropped and the rest
// renormalized. MACD and today's move are both normalized against this
// ticker's own ATR% (realized volatility) rather than raw price -- without
// that, a high-volatility ticker's histogram/price ratio or day-over-day %
// change routinely dwarfs a low-volatility ticker's, so the same raw score
// meant very different things ticker to ticker.
function computeShortTermTechnicalScore({ pctAboveMA50, pctAboveMA200, macd, price, todayChangePct, rsi14, rsVsSpy, atrPct }) {
  const { ma50Score, ma200Score } = maSubScore(pctAboveMA50, pctAboveMA200);
  const maScore = ma50Score != null || ma200Score != null ? weightedAverage([[ma50Score, 1], [ma200Score, 1]]) : null;

  const atrAbs = atrPct != null && price ? (atrPct / 100) * price : null;
  const histPct = macd?.histogram != null && price ? (macd.histogram / price) * 100 : null;
  const histInAtrs = macd?.histogram != null && atrAbs ? macd.histogram / atrAbs : null;
  const macdScore =
    histInAtrs != null ? clamp(50 + histInAtrs * 20) : histPct != null ? clamp(50 + histPct * 50) : null;
  const macdExpanding =
    macd?.histogram != null && macd?.prevHistogram != null ? Math.abs(macd.histogram) > Math.abs(macd.prevHistogram) : null;

  const rsiScore = rsi14 != null ? clamp(rsi14) : null;
  const rsiExtreme = rsi14 != null ? (rsi14 >= 70 ? 'OVERBOUGHT' : rsi14 <= 30 ? 'OVERSOLD' : null) : null;

  const moveInAtrs = todayChangePct != null && atrPct ? todayChangePct / atrPct : null;
  const dayMoveScore =
    moveInAtrs != null ? clamp(50 + moveInAtrs * 15) : todayChangePct != null ? clamp(50 + todayChangePct * 5) : null;

  // Same formula as the Composite Score's Momentum sub-score (scoring.js)
  // -- outperformance vs SPY over the trailing 3M.
  const rsScore = rsVsSpy != null ? clamp(50 + rsVsSpy * 2) : null;

  const weighted = [
    [maScore, 0.25],
    [macdScore, 0.25],
    [rsiScore, 0.15],
    [rsScore, 0.2],
    [dayMoveScore, 0.15],
  ];

  return {
    score: weightedAverage(weighted),
    inputCount: weighted.filter(([v]) => v != null).length,
    maxInputs: weighted.length,
    inputs: {
      pctAboveMA50,
      pctAboveMA200,
      maScore,
      macdHistogram: macd?.histogram ?? null,
      macdHistPct: histPct,
      macdHistInAtrs: histInAtrs,
      macdScore,
      macdExpanding,
      rsi14,
      rsiScore,
      rsiExtreme,
      rsVsSpy,
      rsScore,
      todayChangePct,
      moveInAtrs,
      dayMoveScore,
    },
  };
}

// MEDIUM (180D): drops the daily oscillators (RSI/MACD/day-move -- noise at
// this horizon) in favor of trend + relative strength measured over
// comparable windows. MA200 position 30%, RS vs SPY over 6M 50% (dominant --
// the closest thing to "is this actually the stronger asset over roughly
// this horizon"), and the ticker's own raw 6M return as a trend-magnitude
// read 20% (same clamp(50 + return) shape used for CAGR at the long
// horizon, just a shorter window).
function computeMediumTermTechnicalScore({ pctAboveMA200, rsVsSpy6m, ret6m }) {
  const ma200Score = pctAboveMA200 != null ? clamp(50 + pctAboveMA200 * 2) : null;
  const rs6mScore = rsVsSpy6m != null ? clamp(50 + rsVsSpy6m * 2) : null;
  const ret6mScore = ret6m != null ? clamp(50 + ret6m * 1) : null;

  const weighted = [
    [ma200Score, 0.3],
    [rs6mScore, 0.5],
    [ret6mScore, 0.2],
  ];

  return {
    score: weightedAverage(weighted),
    inputCount: weighted.filter(([v]) => v != null).length,
    maxInputs: weighted.length,
    inputs: { pctAboveMA200, ma200Score, rsVsSpy6m, rs6mScore, ret6m, ret6mScore },
  };
}

// LONG (360D): same shape as medium, one window further out -- MA200
// position 30%, RS vs SPY over 12M 50%, and CAGR (annualized price growth
// over the ~2y candle window this app fetches) as the trend-magnitude read
// 20%, instead of a raw 6M return.
function computeLongTermTechnicalScore({ pctAboveMA200, rsVsSpy12m, cagr }) {
  const ma200Score = pctAboveMA200 != null ? clamp(50 + pctAboveMA200 * 2) : null;
  const rs12mScore = rsVsSpy12m != null ? clamp(50 + rsVsSpy12m * 2) : null;
  const cagrScore = cagr != null ? clamp(50 + cagr * 1) : null;

  const weighted = [
    [ma200Score, 0.3],
    [rs12mScore, 0.5],
    [cagrScore, 0.2],
  ];

  return {
    score: weightedAverage(weighted),
    inputCount: weighted.filter(([v]) => v != null).length,
    maxInputs: weighted.length,
    inputs: { pctAboveMA200, ma200Score, rsVsSpy12m, rs12mScore, cagr, cagrScore },
  };
}

function computeTechnicalLeanScore(horizon, technicals, price, todayChangePct) {
  if (horizon === 'medium') {
    return computeMediumTermTechnicalScore({
      pctAboveMA200: technicals?.pctAboveMA200,
      rsVsSpy6m: technicals?.rsVsSpy6m,
      ret6m: technicals?.ret6m,
    });
  }
  if (horizon === 'long') {
    return computeLongTermTechnicalScore({
      pctAboveMA200: technicals?.pctAboveMA200,
      rsVsSpy12m: technicals?.rsVsSpy12m,
      cagr: technicals?.cagr,
    });
  }
  return computeShortTermTechnicalScore({
    pctAboveMA50: technicals?.pctAboveMA50,
    pctAboveMA200: technicals?.pctAboveMA200,
    macd: technicals?.macd,
    price,
    todayChangePct,
    rsi14: technicals?.rsi14,
    rsVsSpy: technicals?.rsVsSpy,
    atrPct: technicals?.atrPct,
  });
}

// Long-term financials leg: reuses the app's existing Quality and Value
// scores as-is (revenue growth/margins/ROE/debt-equity, and P/E, P/S, PEG,
// P/FCF vs the ticker's own 5Y history) -- not a new fundamentals model,
// just the same two scores already computed for the Composite Score panel,
// averaged equally. Same at all three horizons: these are structural,
// multi-year reads with no natural "30-day version."
export function computeFinancialLeanScore({ quality, value }) {
  const weighted = [
    [quality?.score, 1],
    [value?.score, 1],
  ];
  return {
    score: weightedAverage(weighted),
    inputCount: weighted.filter(([v]) => v != null).length,
    maxInputs: weighted.length,
  };
}

// Thresholds: >=55 call lean, <=45 put lean, in between neutral -- a
// judgment call, not derived from backtesting. Conviction is how far the
// blended score sits from the neutral 50 midpoint, not a probability.
export function computeDirectionAndConviction(finalScore) {
  if (finalScore == null) return { bias: null, conviction: { label: null, pct: null } };
  const bias = finalScore >= 55 ? 'CALL' : finalScore <= 45 ? 'PUT' : 'NEUTRAL';
  const pct = clamp((Math.abs(finalScore - 50) / 50) * 100, 0, 100);
  const label = pct >= 60 ? 'HIGH' : pct >= 25 ? 'MEDIUM' : 'LOW';
  return { bias, conviction: { label, pct } };
}

// Suggested moneyness band, derived from ATR% (14-day average true range as
// % of price) scaled to the horizon's DTE by sqrt(dte/14) -- ATR is
// inherently a ~14-day measure, so without this a 360-day band would use
// the same raw offset as a 30-day one despite the true expected range
// growing with time. This is a rule-of-thumb scaling (1.5x ATR%, sqrt-time
// scaled, clamped to a 3-100% band), not a delta or probability computed
// from a real options chain -- for that, see the real, IV-based expected
// move in the Live Options Chain panel (optionsChain.js), which this
// number is deliberately kept separate from so it still works without a
// MarketData.app token. Returns null (not a fabricated default) when ATR%
// isn't available for this ticker.
export function computeMoneynessBand(atrPct, price, bias, dte = 14) {
  if (atrPct == null || price == null || !bias) return null;

  const timeScale = Math.sqrt(dte / 14);
  const baseOffsetPct = clamp(atrPct * 1.5 * timeScale, 3, 100);
  const lowOffsetPct = baseOffsetPct * 0.6;
  const highOffsetPct = baseOffsetPct * 1.4;

  let strikeLow;
  let strikeHigh;
  if (bias === 'CALL') {
    strikeLow = price * (1 + lowOffsetPct / 100);
    strikeHigh = price * (1 + highOffsetPct / 100);
  } else if (bias === 'PUT') {
    strikeLow = price * (1 - highOffsetPct / 100);
    strikeHigh = price * (1 - lowOffsetPct / 100);
  } else {
    // NEUTRAL: a near-the-money band in both directions rather than a
    // directional strike -- there's no call/put lean to skew it.
    strikeLow = price * (1 - lowOffsetPct / 100);
    strikeHigh = price * (1 + lowOffsetPct / 100);
  }

  return { strikeLow, strikeHigh, lowOffsetPct, highOffsetPct, baseOffsetPct };
}

// Expiration is just the horizon's fixed DTE now -- 30/180/360. Earnings
// context is layered on top rather than switching modes: a 30-day window
// might contain zero or one earnings print (worth flagging, since holding
// through one risks an IV crush), while a 180- or 360-day window will
// almost certainly contain multiple (roughly one per ~91 days), so a binary
// "before/through earnings" choice stops being meaningful past ~60 days.
export function computeExpirationInfo(dte, daysToEarnings) {
  const earningsWithinWindow = daysToEarnings != null && daysToEarnings >= 0 && daysToEarnings <= dte;
  const approxEarningsCount = earningsWithinWindow ? Math.max(1, Math.floor((dte - daysToEarnings) / 91) + 1) : 0;
  return { dte, daysToEarnings, earningsWithinWindow, approxEarningsCount };
}

function computeHorizonLean(horizon, { technicals, quality, value, price, todayChangePct, daysToEarnings }) {
  const config = OPTIONS_LEAN_HORIZONS[horizon];
  const technicalLean = computeTechnicalLeanScore(horizon, technicals, price, todayChangePct);
  const financialLean = computeFinancialLeanScore({ quality, value });

  const finalScore = weightedAverage([
    [technicalLean.score, config.technicalWeight],
    [financialLean.score, config.financialWeight],
  ]);

  const { bias, conviction } = computeDirectionAndConviction(finalScore);
  const moneyness = computeMoneynessBand(technicals?.atrPct, price, bias, config.dte);
  const expiration = computeExpirationInfo(config.dte, daysToEarnings);

  return {
    horizon,
    label: config.label,
    dte: config.dte,
    technicalWeight: config.technicalWeight,
    financialWeight: config.financialWeight,
    bias,
    conviction,
    finalScore,
    technicalLean,
    financialLean,
    moneyness,
    expiration,
  };
}

/**
 * @param {object} params
 * @param {object|null} params.technicals - result of computeTechnicals()
 * @param {object|null} params.quality - computeQualityScore() result
 * @param {object|null} params.value - computeValueScore() result
 * @param {number|null} params.price - last close / live price
 * @param {number|null} params.todayChangePct - today's % change in the underlying (quote.dp)
 * @param {number|null} params.daysToEarnings - days until next earnings date, or null
 * @returns {{short: object, medium: object, long: object}}
 */
export function computeOptionsLean(params) {
  return {
    short: computeHorizonLean('short', params),
    medium: computeHorizonLean('medium', params),
    long: computeHorizonLean('long', params),
  };
}
