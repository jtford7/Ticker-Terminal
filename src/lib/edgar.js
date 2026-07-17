import { cache } from './cache.js';

// SEC EDGAR: free, unlimited, no API key needed -- supplements Finnhub's
// free tier, which usually doesn't include raw Free Cash Flow / Capex
// (those are gated behind Finnhub's paid Fundamentals add-on). The server
// route resolves ticker -> CIK and pulls the most recent annual (10-K)
// values for operating cash flow, capex, and revenue -- see
// server/server.js's /api/edgar/facts for why this is annual, not TTM.
//
// baseUrl defaults to '' (relative, browser-origin), same convention as
// getCandles/getMacroSnapshot.
export async function getEdgarFundamentals(ticker, baseUrl = '') {
  const key = `${ticker}:edgar`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const res = await fetch(`${baseUrl}/api/edgar/facts?ticker=${encodeURIComponent(ticker)}`);
  if (!res.ok) {
    throw new Error(`edgar_http_${res.status}`);
  }
  const json = await res.json();
  cache.set(key, json);
  return json;
}

// FCF = operating cash flow − capex, both from the same fiscal year so
// they're apples-to-apples. capexIntensity is a %, same convention as
// Finnhub's capexToRevenueTTM/Annual fields it stands in for.
export function computeEdgarFundamentals(edgar) {
  const ocf = edgar?.operatingCashFlow?.val;
  const capex = edgar?.capex?.val;
  const revenue = edgar?.revenue?.val;
  const fcf = ocf != null && capex != null ? ocf - capex : null;
  const capexIntensity = capex != null && revenue ? (capex / revenue) * 100 : null;
  const fiscalYearEnd = edgar?.operatingCashFlow?.end ?? edgar?.capex?.end ?? null;
  // SEC's own fiscal-year label (e.g. "FY2025") -- not necessarily the same
  // as fiscalYearEnd's calendar year for companies whose fiscal year doesn't
  // end in December (Apple's FY2025 ends September 2025, for example).
  const fiscalYear = edgar?.operatingCashFlow?.fy ?? edgar?.capex?.fy ?? null;
  return { fcf, capexIntensity, fiscalYearEnd, fiscalYear };
}

// "Sep 2025" from an ISO date string, for labeling exactly which period an
// annual SEC figure covers (fiscal year end dates vary by company).
export function fmtFiscalPeriodEnd(isoDateStr) {
  if (!isoDateStr) return null;
  const d = new Date(isoDateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
