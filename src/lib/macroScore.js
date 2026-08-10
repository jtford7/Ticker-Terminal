function clamp(v, lo = 0, hi = 100) {
  return Math.min(hi, Math.max(lo, v));
}

// observations are sorted desc (index 0 = latest). Returns latest − value
// `monthsBack` observations earlier, or null if there isn't enough history.
function trend(observations, monthsBack) {
  if (!observations || observations.length <= monthsBack) return null;
  return observations[0].value - observations[monthsBack].value;
}

function latest(observations) {
  return observations && observations.length > 0 ? observations[0].value : null;
}

function yoyPct(observations) {
  if (!observations || observations.length <= 12) return null;
  const now = observations[0].value;
  const yearAgo = observations[12].value;
  if (!yearAgo) return null;
  return ((now - yearAgo) / yearAgo) * 100;
}

/**
 * Computes a 0-100 "macro regime" score from a FRED snapshot
 * ({ series: { fedFunds, cpi, unemployment, yieldCurve } }, each either
 * { observations: [...] } or { error }). This is a single market-wide score
 * (not stock-specific) meant as one input into the overall composite grade.
 *
 * Every sub-score uses a fixed, documented linear band centered on a
 * "neutral" reading of 50 -- these are heuristic judgment calls, not a
 * scientifically validated model. Missing series are excluded and the
 * remaining ones are re-averaged.
 */
export function computeMacroScore(snapshot) {
  const series = snapshot?.series || {};

  const fedFundsObs = series.fedFunds?.observations;
  const cpiObs = series.cpi?.observations;
  const unemploymentObs = series.unemployment?.observations;
  const yieldCurveObs = series.yieldCurve?.observations;
  const treasury10yObs = series.treasury10y?.observations;

  const fedFundsChange6mo = trend(fedFundsObs, 6);
  const cpiYoy = yoyPct(cpiObs);
  const unemploymentChange6mo = trend(unemploymentObs, 6);
  const yieldCurveSpread = latest(yieldCurveObs);
  // Level, not a scored input -- shown as a raw stat (e.g. the Overview
  // page's "10Y Yield" tile) rather than folded into the regime score,
  // since the yield curve *spread* above already captures the signal
  // this app cares about (inversion risk), not the absolute rate level.
  const treasury10yLevel = latest(treasury10yObs);

  // Falling/flat policy rate over 6mo = supportive; rising = restrictive.
  const fedFundsScore =
    fedFundsChange6mo != null ? clamp(50 - fedFundsChange6mo * 40) : null;
  // CPI YoY near the Fed's ~2% target scores highest; further away (either
  // direction) scores lower.
  const cpiScore = cpiYoy != null ? clamp(100 - Math.abs(cpiYoy - 2) * 15) : null;
  // Rising unemployment over 6mo = restrictive/weakening; falling = supportive.
  const unemploymentScore =
    unemploymentChange6mo != null ? clamp(50 - unemploymentChange6mo * 50) : null;
  // Positive (normal) yield curve = supportive; inverted = recession risk.
  const yieldCurveScore = yieldCurveSpread != null ? clamp(50 + yieldCurveSpread * 25) : null;

  const parts = [fedFundsScore, cpiScore, unemploymentScore, yieldCurveScore].filter(
    (v) => v != null
  );
  const score = parts.length > 0 ? parts.reduce((a, b) => a + b, 0) / parts.length : null;

  let regime = null;
  if (score != null) {
    regime = score >= 65 ? 'SUPPORTIVE' : score >= 35 ? 'NEUTRAL' : 'RESTRICTIVE';
  }

  return {
    score,
    regime,
    treasury10yLevel,
    inputs: {
      fedFundsChange6mo,
      fedFundsScore,
      cpiYoy,
      cpiScore,
      unemploymentChange6mo,
      unemploymentScore,
      yieldCurveSpread,
      yieldCurveScore,
    },
  };
}
