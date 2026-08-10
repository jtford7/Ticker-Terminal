// Blends three independent fair-value estimates into one intrinsic
// valuation read -- a genuinely new model, distinct from ValuationPanel's
// multiples-vs-own-5Y-average flags. Every assumption below is a documented
// heuristic, not a validated forecast; treat this as a sanity-check
// framework, not a price target.

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

const TERMINAL_GROWTH = 0.025; // conservative long-run (roughly GDP-level) growth assumption
const EQUITY_RISK_PREMIUM = 0.055; // rough long-run equity risk premium over the risk-free rate
const DEFAULT_RISK_FREE = 0.045; // fallback if the 10Y treasury level isn't available (no FRED key set)
const DIVIDEND_GROWTH = 0.05; // fixed Gordon-growth assumption for the DDM leg

// Discount rate = risk-free rate (10Y treasury) + a fixed equity risk
// premium -- a standard CAPM-style proxy, not a company-specific beta-based
// cost of equity (we don't model beta into this).
function discountRate(treasury10yPct) {
  const rf = treasury10yPct != null ? treasury10yPct / 100 : DEFAULT_RISK_FREE;
  return rf + EQUITY_RISK_PREMIUM;
}

// Single-stage FCFF DCF: next year's FCF/share (grown at the company's own
// recent revenue growth, capped to a plausible band) as a Gordon-growth
// perpetuity at the terminal growth rate. Deliberately simple -- a full
// multi-stage DCF needs a multi-year FCF/growth forecast this app doesn't
// have (see src/lib/edgar.js: EDGAR only gives the latest fiscal year).
export function computeDcfFairValue({ fcfPerShare, revenueGrowthPct, treasury10yPct }) {
  if (!(fcfPerShare > 0)) return null;
  const r = discountRate(treasury10yPct);
  if (r <= TERMINAL_GROWTH) return null;
  const g0 = clamp((revenueGrowthPct ?? 5) / 100, -0.1, 0.25);
  const nextYearFcf = fcfPerShare * (1 + g0);
  return nextYearFcf / (r - TERMINAL_GROWTH);
}

// Peer-relative: this ticker's EPS at the average P/E of its peer set
// (already computed for Peer Comparison / the Value sub-score -- no new
// fetch here).
export function computeCompsFairValue({ eps, peerPEs }) {
  if (!(eps > 0) || !Array.isArray(peerPEs)) return null;
  const valid = peerPEs.filter((pe) => pe != null && pe > 0);
  if (valid.length === 0) return null;
  const avgPe = valid.reduce((a, b) => a + b, 0) / valid.length;
  return { fairValue: eps * avgPe, avgPe, peerCount: valid.length };
}

// Gordon-growth dividend discount model on the trailing dividend/share,
// grown at a fixed 5% assumption. Null (not zero) for non-payers -- most
// growth stocks don't pay a dividend, and that's a "not applicable," not a
// bearish signal.
export function computeDdmFairValue({ dividendPerShare, treasury10yPct }) {
  if (!(dividendPerShare > 0)) return null;
  const r = discountRate(treasury10yPct);
  if (r <= DIVIDEND_GROWTH) return null;
  return (dividendPerShare * (1 + DIVIDEND_GROWTH)) / (r - DIVIDEND_GROWTH);
}

// Blends whichever of the three models produced a value (equal weight,
// missing ones dropped -- same renormalization pattern as the Composite
// Score elsewhere in this app), plus a simple data-completeness "confidence"
// (all 3 models = 100%, 2 of 3 = 67%, 1 of 3 = 33%).
export function computeBlendedValuation({ price, dcf, comps, ddm }) {
  const compsFairValue = comps?.fairValue ?? null;
  const values = [dcf, compsFairValue, ddm].filter((v) => v != null);
  if (values.length === 0 || !(price > 0)) return { blendedFairValue: null, confidence: 0, diffPct: null, verdict: null };

  const blendedFairValue = values.reduce((a, b) => a + b, 0) / values.length;
  const confidence = (values.length / 3) * 100;
  const diffPct = ((blendedFairValue - price) / price) * 100;
  const verdict = diffPct >= 10 ? 'BULLISH' : diffPct <= -10 ? 'BEARISH' : 'NEUTRAL';

  return { blendedFairValue, confidence, diffPct, verdict };
}
