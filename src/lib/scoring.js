import { pick, KEYS, metricRoot, seriesAverageExcludingLatest, vsAvgFlag, computePeg } from './metrics.js';

// These band functions are heuristic judgment calls, not a scientifically
// validated model -- every score is centered on a "neutral" reading of 50
// with a documented linear slope, and every input that fed it is exposed in
// `inputs` so the UI can show its work (same convention as the trend
// verdict). Missing inputs are excluded and the remaining ones re-averaged
// rather than failing the whole score.

function clamp(v, lo = 0, hi = 100) {
  return Math.min(hi, Math.max(lo, v));
}

function average(scores) {
  const parts = scores.filter((v) => v != null);
  return parts.length > 0 ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
}

export function computeQualityScore(metrics) {
  const m = metricRoot(metrics);
  const revenueGrowth = pick(m, KEYS.revenueGrowth);
  const netMargin = pick(m, KEYS.netMargin);
  const roe = pick(m, KEYS.roe);
  const debtEquity = pick(m, KEYS.debtEquity);

  const revenueGrowthScore = revenueGrowth != null ? clamp(revenueGrowth * 2 + 50) : null;
  const netMarginScore = netMargin != null ? clamp(netMargin * 3 + 30) : null;
  const roeScore = roe != null ? clamp(roe * 2 + 30) : null;
  const debtEquityScore = debtEquity != null ? clamp(100 - debtEquity * 30) : null;

  return {
    score: average([revenueGrowthScore, netMarginScore, roeScore, debtEquityScore]),
    inputs: {
      revenueGrowth,
      revenueGrowthScore,
      netMargin,
      netMarginScore,
      roe,
      roeScore,
      debtEquity,
      debtEquityScore,
    },
  };
}

export function computeValueScore(metrics) {
  const m = metricRoot(metrics);
  const pe = pick(m, KEYS.pe);
  const ps = pick(m, KEYS.ps);
  const pfcf = pick(m, KEYS.pfcf);
  const epsGrowth = pick(m, KEYS.epsGrowth);
  const peg = computePeg(pe, epsGrowth);

  const peAvg = seriesAverageExcludingLatest(metrics, ['pe', 'peTTM', 'peInclExtraTTM']);
  const psAvg = seriesAverageExcludingLatest(metrics, ['ps', 'psTTM']);
  const peFlag = vsAvgFlag(pe, peAvg);
  const psFlag = vsAvgFlag(ps, psAvg);

  // Cheaper vs. its own 5Y average scores higher; pricier scores lower.
  const peScore = peFlag ? clamp(50 - peFlag.diffPct) : null;
  const psScore = psFlag ? clamp(50 - psFlag.diffPct) : null;
  // PEG of ~1.0 is conventionally "fair value."
  const pegScore = peg != null ? clamp(100 - (peg - 1) * 40) : null;
  // P/FCF of ~15x as a rough neutral band.
  const pfcfScore = pfcf > 0 ? clamp(100 - (pfcf - 15) * 3) : null;

  return {
    score: average([peScore, psScore, pegScore, pfcfScore]),
    inputs: { pe, peScore, ps, psScore, peg, pegScore, pfcf, pfcfScore },
  };
}

export function computeMomentumScore(technicals) {
  if (!technicals) return { score: null, inputs: {} };
  const { trendVerdict, rsVsSpy, pctAboveMA50, pctAboveMA200 } = technicals;

  const trendScore =
    trendVerdict === 'UPTREND' ? 100 : trendVerdict === 'MIXED' ? 50 : trendVerdict === 'DOWNTREND' ? 0 : null;
  const rsScore = rsVsSpy != null ? clamp(50 + rsVsSpy * 2) : null;
  const ma50Score = pctAboveMA50 != null ? clamp(50 + pctAboveMA50 * 3) : null;
  const ma200Score = pctAboveMA200 != null ? clamp(50 + pctAboveMA200 * 2) : null;

  return {
    score: average([trendScore, rsScore, ma50Score, ma200Score]),
    inputs: { trendVerdict, trendScore, rsVsSpy, rsScore, pctAboveMA50, ma50Score, pctAboveMA200, ma200Score },
  };
}

export const GRADE_WEIGHTS = { quality: 0.3, value: 0.25, momentum: 0.25, macro: 0.2 };

export function computeOverallGrade({ quality, value, momentum, macro }) {
  const weighted = [
    [quality, GRADE_WEIGHTS.quality],
    [value, GRADE_WEIGHTS.value],
    [momentum, GRADE_WEIGHTS.momentum],
    [macro, GRADE_WEIGHTS.macro],
  ].filter(([v]) => v != null);

  if (weighted.length === 0) return { score: null, letter: null };

  const totalWeight = weighted.reduce((sum, [, w]) => sum + w, 0);
  const score = weighted.reduce((sum, [v, w]) => sum + v * w, 0) / totalWeight;
  const letter =
    score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 60 ? 'C' : score >= 50 ? 'D' : 'F';

  return { score, letter };
}
