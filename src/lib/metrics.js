// Finnhub free-tier `stock/metric?metric=all` field names vary slightly by
// symbol/plan. We try a list of candidate keys per figure and fall back to
// null (rendered as n/a) rather than throwing.

export function pick(obj, keys) {
  if (!obj) return null;
  for (const k of keys) {
    const v = obj[k];
    if (v !== undefined && v !== null && !Number.isNaN(v)) return v;
  }
  return null;
}

export const KEYS = {
  pe: ['peTTM', 'peBasicExclExtraTTM', 'peExclExtraTTM', 'peInclExtraTTM', 'peNormalizedAnnual'],
  ps: ['psTTM', 'psAnnual'],
  pb: ['pbQuarterly', 'pbAnnual', 'pb'],
  pfcf: ['pfcfShareTTM', 'pfcfShareAnnual', 'currentEv/freeCashFlowTTM'],
  evEbitda: ['evEbitdaTTM', 'evEbitdaAnnual', 'enterpriseValueEbitdaTTM'],
  eps: ['epsTTM', 'epsExclExtraItemsTTM', 'epsNormalizedAnnual'],
  epsGrowth: ['epsGrowth5Y', 'epsGrowth3Y', 'epsGrowthTTMYoy'],
  revenueGrowth: ['revenueGrowthTTMYoy', 'revenueGrowth3Y', 'revenueGrowth5Y'],
  revenuePerShare: ['revenuePerShareTTM', 'revenuePerShareAnnual'],
  grossMargin: ['grossMarginTTM', 'grossMarginAnnual'],
  operatingMargin: ['operatingMarginTTM', 'operatingMarginAnnual'],
  netMargin: ['netProfitMarginTTM', 'netProfitMarginAnnual'],
  freeCashFlow: ['freeCashFlowTTM', 'freeCashFlowAnnual'],
  capexIntensity: ['capexToRevenueTTM', 'capexToRevenueAnnual'],
  roe: ['roeTTM', 'roeRfy', 'roeAnnual'],
  debtEquity: ['totalDebt/totalEquityQuarterly', 'totalDebt/totalEquityAnnual'],
  currentRatio: ['currentRatioQuarterly', 'currentRatioAnnual'],
  quickRatio: ['quickRatioQuarterly', 'quickRatioAnnual'],
  interestCoverage: ['netInterestCoverageTTM', 'netInterestCoverageAnnual'],
  beta: ['beta'],
  week52High: ['52WeekHigh'],
  week52Low: ['52WeekLow'],
  avgVolume10D: ['10DayAverageTradingVolume'],
  dividendYield: ['currentDividendYieldTTM', 'dividendYieldIndicatedAnnual'],
};

export function metricRoot(metricsResponse) {
  return metricsResponse?.metric || null;
}

// Reads metricsResponse.series.annual[key] = [{period, v}, ...] (newest first
// on Finnhub). Returns average of all entries after the most recent one.
export function seriesAverageExcludingLatest(metricsResponse, candidateKeys) {
  const annual = metricsResponse?.series?.annual;
  if (!annual) return null;
  for (const key of candidateKeys) {
    const arr = annual[key];
    if (Array.isArray(arr) && arr.length > 1) {
      const rest = arr.slice(1).map((e) => e.v).filter((v) => typeof v === 'number');
      if (rest.length > 0) {
        return rest.reduce((a, b) => a + b, 0) / rest.length;
      }
    }
  }
  return null;
}

// PEG is only meaningful for a profitable company with positive earnings
// growth -- a negative growth rate produces a large-magnitude, misleading
// ratio rather than a real "cheap/expensive" signal, so it's null otherwise.
export function computePeg(pe, epsGrowth) {
  return pe > 0 && epsGrowth > 0 ? pe / epsGrowth : null;
}

export function vsAvgFlag(current, avg, tolerancePct = 10) {
  if (current == null || avg == null || avg === 0) return null;
  const diffPct = ((current - avg) / Math.abs(avg)) * 100;
  if (diffPct > tolerancePct) return { label: 'ABOVE 5Y AVG', diffPct, expensive: true };
  if (diffPct < -tolerancePct) return { label: 'BELOW 5Y AVG', diffPct, expensive: false };
  return { label: 'IN-LINE W/ 5Y AVG', diffPct, expensive: null };
}
