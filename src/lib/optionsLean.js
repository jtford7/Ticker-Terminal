// "Options Lean" -- a heuristic read on options positioning built entirely
// from data this app already computes: short-term technicals (moving
// averages, MACD, RSI, today's move) blended with long-term financials
// (the existing Quality/Value scores), plus ATR% and next-earnings date for
// the strike band and expiration window. No options-chain data (real
// strikes, open interest, implied volatility) is used because no free-tier
// API this app relies on provides one -- so there is no real strike/expiry
// to "look up," only documented judgment-call formulas, same convention as
// scoring.js. Informational only -- not a trade recommendation, and never
// presented as if pulled from a real chain.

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

// Short-term technical leg: moving-average position (trend), MACD
// histogram (convergence/divergence of momentum), RSI(14), and today's %
// move in the underlying (there's no live options price feed in this app,
// so the underlying's own day move stands in for "has the option moved
// today" -- that move is what actually drives an option's short-term
// value). Weights (MA 25% / MACD 25% / RSI 15% / RS vs SPY 20% / day move
// 15%) are a judgment call, not backtested; each missing input is dropped
// and the rest renormalized rather than failing the whole leg.
//
// MACD and today's move are both normalized against this ticker's own ATR%
// (realized volatility) rather than raw price -- without that, a
// high-volatility ticker's histogram/price ratio or day-over-day % change
// routinely dwarfs a low-volatility ticker's, so the same raw score meant
// very different things ticker to ticker. Expressing both "in ATRs"
// (how many typical days' worth of range did this represent) makes the
// score comparable across tickers. Falls back to unnormalized price-based
// scaling if ATR% isn't available for this ticker (same n/a-degrade
// convention as elsewhere), rather than dropping the input outright.
export function computeTechnicalLeanScore({
  pctAboveMA50,
  pctAboveMA200,
  macd,
  price,
  todayChangePct,
  rsi14,
  rsVsSpy,
  atrPct,
}) {
  const ma50Score = pctAboveMA50 != null ? clamp(50 + pctAboveMA50 * 3) : null;
  const ma200Score = pctAboveMA200 != null ? clamp(50 + pctAboveMA200 * 2) : null;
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
  const inputCount = weighted.filter(([v]) => v != null).length;

  return {
    score: weightedAverage(weighted),
    inputCount,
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

// Long-term financials leg: reuses the app's existing Quality and Value
// scores as-is (revenue growth/margins/ROE/debt-equity, and P/E, P/S, PEG,
// P/FCF vs the ticker's own 5Y history) -- not a new fundamentals model,
// just the same two scores already computed for the Composite Score panel,
// averaged equally.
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

// Blends the two legs 50/50 (a missing leg falls back to 100% on the other,
// same renormalization pattern used throughout scoring.js) into direction +
// conviction. Thresholds: >=55 call lean, <=45 put lean, in between neutral
// -- a judgment call, not derived from backtesting.
export function computeDirectionAndConviction(finalScore) {
  if (finalScore == null) return { bias: null, conviction: { label: null, pct: null } };
  const bias = finalScore >= 55 ? 'CALL' : finalScore <= 45 ? 'PUT' : 'NEUTRAL';
  const pct = clamp((Math.abs(finalScore - 50) / 50) * 100, 0, 100);
  const label = pct >= 60 ? 'HIGH' : pct >= 25 ? 'MEDIUM' : 'LOW';
  return { bias, conviction: { label, pct } };
}

// Suggested moneyness band, derived from ATR% (14-day average true range as
// % of price -- the same volatility figure already shown in Technicals).
// Higher realized volatility widens the suggested distance out-of-the-money;
// this is a rule-of-thumb scaling (1.5x ATR%, clamped to a 3-20% band), not
// a delta or probability computed from a real options chain. Returns null
// (not a fabricated default) when ATR% isn't available for this ticker.
export function computeMoneynessBand(atrPct, price, bias) {
  if (atrPct == null || price == null || !bias) return null;

  const baseOffsetPct = clamp(atrPct * 1.5, 3, 20);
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

// Expiration framing. If a next-earnings date is known and within ~60 days,
// the earnings date is the dominant fact -- an expiration on either side of
// it has a materially different risk profile (holding through earnings
// exposes the position to an implied-volatility crush right after the
// print), so both options are surfaced rather than picking one. Otherwise
// falls back to a generic 30-45 DTE band, a commonly cited liquidity/theta
// sweet spot -- not derived from this ticker's own data.
export function computeExpirationGuidance(daysToEarnings) {
  if (daysToEarnings != null && daysToEarnings >= 0 && daysToEarnings <= 60) {
    return {
      mode: 'earnings-aware',
      daysToEarnings,
      throughEarnings: daysToEarnings + 5,
      beforeEarnings: daysToEarnings > 7 ? daysToEarnings - 3 : null,
    };
  }
  return { mode: 'default', minDte: 30, maxDte: 45 };
}

/**
 * @param {object} params
 * @param {object|null} params.technicals - result of computeTechnicals() (needs pctAboveMA50/200, macd, rsi14, atrPct)
 * @param {object|null} params.quality - computeQualityScore() result
 * @param {object|null} params.value - computeValueScore() result
 * @param {number|null} params.price - last close / live price
 * @param {number|null} params.todayChangePct - today's % change in the underlying (quote.dp)
 * @param {number|null} params.daysToEarnings - days until next earnings date, or null
 */
export function computeOptionsLean({ technicals, quality, value, price, todayChangePct, daysToEarnings }) {
  const technicalLean = computeTechnicalLeanScore({
    pctAboveMA50: technicals?.pctAboveMA50,
    pctAboveMA200: technicals?.pctAboveMA200,
    macd: technicals?.macd,
    price,
    todayChangePct,
    rsi14: technicals?.rsi14,
    rsVsSpy: technicals?.rsVsSpy,
    atrPct: technicals?.atrPct,
  });
  const financialLean = computeFinancialLeanScore({ quality, value });

  const finalScore = weightedAverage([
    [technicalLean.score, 0.5],
    [financialLean.score, 0.5],
  ]);

  const { bias, conviction } = computeDirectionAndConviction(finalScore);
  const moneyness = computeMoneynessBand(technicals?.atrPct, price, bias);
  const expiration = computeExpirationGuidance(daysToEarnings);

  return {
    bias,
    conviction,
    finalScore,
    technicalLean,
    financialLean,
    moneyness,
    expiration,
    inputs: { price, todayChangePct, daysToEarnings, atrPct: technicals?.atrPct },
  };
}
