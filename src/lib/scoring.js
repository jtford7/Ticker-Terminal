import { pick, KEYS, metricRoot, seriesAverageExcludingLatest, vsAvgFlag, computePeg } from './metrics.js';
import { DEFAULT_GRADE_WEIGHTS, DEFAULT_VALUE_GROUP_WEIGHTS } from './scoreWeights.js';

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

// Debt/Equity and P/FCF assume an "operating company" balance sheet and
// cash-flow shape. Banks, insurers, and other financials carry debt (customer
// deposits, policy reserves) as their raw material rather than leverage risk,
// and their cash-flow statements move with loan/deposit balances rather than
// the capex-vs-earnings story P/FCF is built to read -- so both ratios are
// structurally distorted rather than informative for this sector, and are
// excluded (not scored as 0/50/100) when a ticker's sector matches. Matched
// by substring against whatever sector string the caller has on hand
// (Finnhub's finnhubIndustry, or the GICS "sector" field in src/data/sp500.js)
// since the two use different naming conventions for the same industries.
export function isFinancialSector(sector) {
  if (!sector) return false;
  const s = sector.toLowerCase();
  return (
    s.includes('bank') ||
    s.includes('insur') ||
    s.includes('financial') ||
    s.includes('capital markets') ||
    s.includes('diversified financ')
  );
}

export function computeQualityScore(metrics, { sector } = {}) {
  const m = metricRoot(metrics);
  const revenueGrowth = pick(m, KEYS.revenueGrowth);
  const netMargin = pick(m, KEYS.netMargin);
  const roe = pick(m, KEYS.roe);
  const debtEquity = pick(m, KEYS.debtEquity);
  const excludeDebtEquity = isFinancialSector(sector);

  const revenueGrowthScore = revenueGrowth != null ? clamp(revenueGrowth * 2 + 50) : null;
  const netMarginScore = netMargin != null ? clamp(netMargin * 3 + 30) : null;
  const roeScore = roe != null ? clamp(roe * 2 + 30) : null;
  const debtEquityScore = debtEquity != null && !excludeDebtEquity ? clamp(100 - debtEquity * 30) : null;

  const subScores = [revenueGrowthScore, netMarginScore, roeScore, debtEquityScore];

  return {
    score: average(subScores),
    inputCount: subScores.filter((v) => v != null).length,
    maxInputs: subScores.length,
    inputs: {
      revenueGrowth,
      revenueGrowthScore,
      netMargin,
      netMarginScore,
      roe,
      roeScore,
      debtEquity,
      debtEquityScore,
      debtEquityExcluded: excludeDebtEquity && debtEquity != null,
    },
  };
}

export function computeValueScore(metrics, { sector, valueGroupWeights } = {}) {
  const groupWeights = { ...DEFAULT_VALUE_GROUP_WEIGHTS, ...(valueGroupWeights || {}) };
  const m = metricRoot(metrics);
  const pe = pick(m, KEYS.pe);
  const ps = pick(m, KEYS.ps);
  const pfcf = pick(m, KEYS.pfcf);
  const epsGrowth = pick(m, KEYS.epsGrowth);
  const peg = computePeg(pe, epsGrowth);
  const excludePfcf = isFinancialSector(sector);

  const peAvg = seriesAverageExcludingLatest(metrics, ['pe', 'peTTM', 'peInclExtraTTM']);
  const psAvg = seriesAverageExcludingLatest(metrics, ['ps', 'psTTM']);
  const peFlag = vsAvgFlag(pe, peAvg);
  const psFlag = vsAvgFlag(ps, psAvg);

  // Cheaper vs. its own 5Y average scores higher; pricier scores lower. Note
  // this measures the earnings/sales multiple against the stock's own
  // history -- it is NOT a read on price level or 52-week range, and the two
  // can diverge sharply (e.g. a name at a 52-week low on heavy growth capex
  // crushing GAAP earnings can still screen "expensive" here if the multiple
  // hasn't compressed as much as the price has).
  const peScore = peFlag ? clamp(50 - peFlag.diffPct) : null;
  const psScore = psFlag ? clamp(50 - psFlag.diffPct) : null;
  // PEG of ~1.0 is conventionally "fair value."
  const pegScore = peg != null ? clamp(100 - (peg - 1) * 40) : null;
  // P/FCF of ~15x as a rough neutral band. Deeply negative FCF (e.g. a
  // company in a heavy capex build-out) makes the ratio meaningless rather
  // than "infinitely cheap," so it's excluded, not scored as 0 or 100.
  // Financials are excluded outright -- see isFinancialSector() above.
  const pfcfScore = pfcf > 0 && !excludePfcf ? clamp(100 - (pfcf - 15) * 3) : null;

  const subScores = [peScore, psScore, pegScore, pfcfScore];
  const inputCount = subScores.filter((v) => v != null).length;

  // P/E and P/S (vs. this ticker's own 5Y average) get more weight than PEG
  // and P/FCF. The latter two are correlated -- both get hit by the same
  // underlying cause when a company's near-term earnings/cash flow are
  // compressed (e.g. a heavy capex build-out), so weighting all four equally
  // let that one story count twice and swamp the multiple-vs-history read.
  // Missing inputs within a group are excluded and the group re-averaged;
  // a fully-missing group is excluded and the other takes 100% weight, same
  // renormalization pattern as computeOverallGrade below. The 60/40 split is
  // the default but user-tunable (src/lib/scoreWeights.js).
  const multipleVsHistoryScore = average([peScore, psScore]);
  const growthCashAdjustedScore = average([pegScore, pfcfScore]);
  const weightedGroups = [
    [multipleVsHistoryScore, groupWeights.multipleVsHistory],
    [growthCashAdjustedScore, groupWeights.growthCashAdjusted],
  ].filter(([v]) => v != null);
  const totalGroupWeight = weightedGroups.reduce((sum, [, w]) => sum + w, 0);
  const score =
    totalGroupWeight > 0
      ? weightedGroups.reduce((sum, [v, w]) => sum + v * w, 0) / totalGroupWeight
      : null;

  return {
    score,
    inputCount,
    maxInputs: subScores.length,
    groupWeights,
    inputs: {
      pe,
      peScore,
      peAvg,
      peDiffPct: peFlag?.diffPct ?? null,
      ps,
      psScore,
      psAvg,
      psDiffPct: psFlag?.diffPct ?? null,
      peg,
      pegScore,
      epsGrowth,
      pfcf,
      pfcfScore,
      pfcfExcluded: excludePfcf && pfcf != null,
    },
  };
}

export function computeMomentumScore(technicals) {
  if (!technicals) return { score: null, inputCount: 0, maxInputs: 4, inputs: {} };
  const { trendVerdict, rsVsSpy, pctAboveMA50, pctAboveMA200 } = technicals;

  const trendScore =
    trendVerdict === 'UPTREND' ? 100 : trendVerdict === 'MIXED' ? 50 : trendVerdict === 'DOWNTREND' ? 0 : null;
  const rsScore = rsVsSpy != null ? clamp(50 + rsVsSpy * 2) : null;
  const ma50Score = pctAboveMA50 != null ? clamp(50 + pctAboveMA50 * 3) : null;
  const ma200Score = pctAboveMA200 != null ? clamp(50 + pctAboveMA200 * 2) : null;

  const subScores = [trendScore, rsScore, ma50Score, ma200Score];

  return {
    score: average(subScores),
    inputCount: subScores.filter((v) => v != null).length,
    maxInputs: subScores.length,
    inputs: { trendVerdict, trendScore, rsVsSpy, rsScore, pctAboveMA50, ma50Score, pctAboveMA200, ma200Score },
  };
}

// Re-exported for callers that just want the shipped defaults. Live weights
// come from src/lib/scoreWeights.js (user-tunable) and are threaded through
// as the second argument below.
export const GRADE_WEIGHTS = DEFAULT_GRADE_WEIGHTS;

export function computeOverallGrade({ quality, value, momentum, macro }, gradeWeights) {
  const w = { ...DEFAULT_GRADE_WEIGHTS, ...(gradeWeights || {}) };
  const weighted = [
    [quality, w.quality],
    [value, w.value],
    [momentum, w.momentum],
    [macro, w.macro],
  ].filter(([v]) => v != null);

  if (weighted.length === 0) return { score: null, letter: null };

  const totalWeight = weighted.reduce((sum, [, w]) => sum + w, 0);
  const score = weighted.reduce((sum, [v, w]) => sum + v * w, 0) / totalWeight;
  const letter =
    score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 60 ? 'C' : score >= 50 ? 'D' : 'F';

  return { score, letter };
}
