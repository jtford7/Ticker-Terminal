// "Options Lean" -- a heuristic read on options positioning built entirely
// from data this app already computes (Composite Grade, ATR%, next earnings
// date). No options-chain data (strikes, open interest, implied volatility)
// is used because no free-tier API this app relies on provides one -- so
// there is no real strike/expiration to "look up," only a documented
// judgment-call band, same convention as scoring.js. Informational only --
// not a trade recommendation, and never presented as if pulled from a real
// chain.

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

// Reuses the same Grade -> BUY/HOLD/SELL relabeling as gradeDisplay.js's
// computeSignal so the directional lean can never disagree with the Signal
// already shown in the Composite Score panel.
export function computeDirectionBias(signal) {
  if (signal === 'BUY') return 'CALL';
  if (signal === 'SELL') return 'PUT';
  if (signal === 'HOLD') return 'NEUTRAL';
  return null;
}

// Conviction is just how far the underlying grade score sits from the 50
// (neutral) midpoint -- a grade of 95 or 5 is a strong lean, a grade of 55
// is barely a lean at all. Not a separate model, just a confidence label on
// top of the existing score.
export function computeConviction(gradeScore) {
  if (gradeScore == null) return { label: null, pct: null };
  const pct = clamp((Math.abs(gradeScore - 50) / 50) * 100, 0, 100);
  const label = pct >= 60 ? 'HIGH' : pct >= 25 ? 'MEDIUM' : 'LOW';
  return { label, pct };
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
 * @param {string|null} params.signal - 'BUY' | 'HOLD' | 'SELL' from gradeDisplay.computeSignal
 * @param {number|null} params.gradeScore - the 0-100 Composite Score
 * @param {number|null} params.atrPct - 14-day ATR as % of price, from computeTechnicals
 * @param {number|null} params.price - last close / live price
 * @param {number|null} params.daysToEarnings - days until next earnings date, or null
 */
export function computeOptionsLean({ signal, gradeScore, atrPct, price, daysToEarnings }) {
  const bias = computeDirectionBias(signal);
  const conviction = computeConviction(gradeScore);
  const moneyness = computeMoneynessBand(atrPct, price, bias);
  const expiration = computeExpirationGuidance(daysToEarnings);

  return { bias, conviction, moneyness, expiration, inputs: { signal, gradeScore, atrPct, price, daysToEarnings } };
}
