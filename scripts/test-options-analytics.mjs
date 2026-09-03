// Zero-dependency assertion suite for the options-analytics math, run with
// plain `node scripts/test-options-analytics.mjs` (wired to `npm test`).
// The Definition of Done for this feature is that the numbers match
// external calculators (Thinkorswim, OptionStrat) within 1-2%, so the point
// of these tests is to pin the model's outputs to independently-known
// reference values and to internal invariants (put-call parity, payoff
// asymptotes, probability monotonicity) that would break loudly if the math
// ever regressed. No test runner, no transpile -- these files are ESM and
// Node runs them directly.

import {
  bsPrice,
  probFinishAbove,
  probItm,
  probOfProfit,
  probTouch,
  normalCdf,
  RISK_FREE_RATE_FALLBACK,
} from '../src/lib/blackScholes.js';
import {
  buildVerticalSpread,
  computeTargetProbability,
  fmtRewardRisk,
  resolveDividendYield,
  resolveRiskFreeRate,
  spreadPayoffCurve,
  verticalPayoffAt,
} from '../src/lib/optionsAnalytics.js';
import { computeIvRank, ivHistorySampleDates } from '../src/lib/ivRank.js';

let passed = 0;
let failed = 0;

function ok(name, cond, detail = '') {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// Assert |a - b| <= tol, reporting the gap when it fails.
function near(name, a, b, tol) {
  const gap = Math.abs(a - b);
  ok(name, gap <= tol, `expected ${b}, got ${a} (gap ${gap.toExponential(2)} > tol ${tol})`);
}

// ---- normalCdf against known values ----
near('normalCdf(0) = 0.5', normalCdf(0), 0.5, 1e-9);
near('normalCdf(1.96) ≈ 0.975', normalCdf(1.96), 0.975, 1e-3);
near('normalCdf(-1.96) ≈ 0.025', normalCdf(-1.96), 0.025, 1e-3);
near('normalCdf(1) ≈ 0.8413', normalCdf(1), 0.8413447, 1e-4);

// ---- Black-Scholes reference price ----
// S=100, K=100, t=1, iv=0.20, r=0.05, q=0 -> textbook ATM call ≈ 10.4506,
// put ≈ 5.5735 (Hull, Options Futures & Other Derivatives).
near('BS ATM call (Hull reference)', bsPrice('call', 100, 100, 1, 0.2, 0.05, 0), 10.4506, 5e-3);
near('BS ATM put (Hull reference)', bsPrice('put', 100, 100, 1, 0.2, 0.05, 0), 5.5735, 5e-3);

// ---- put-call parity: C - P = S·e^(-qt) - K·e^(-rt) ----
for (const [S, K, t, iv, r, q] of [
  [100, 105, 0.5, 0.3, 0.045, 0],
  [240, 220, 0.25, 0.35, 0.041, 0.005],
  [50, 55, 1.5, 0.6, 0.05, 0.02],
]) {
  const c = bsPrice('call', S, K, t, iv, r, q);
  const p = bsPrice('put', S, K, t, iv, r, q);
  const parity = S * Math.exp(-q * t) - K * Math.exp(-r * t);
  near(`put-call parity (S=${S},K=${K})`, c - p, parity, 1e-6);
}

// ---- probItm call + probItm put at same strike sum to ~100 (finish is
// either above or below the strike) ----
near(
  'call ITM + put ITM = 100',
  probItm('call', 100, 105, 0.5, 0.3, 0.045, 0) + probItm('put', 100, 105, 0.5, 0.3, 0.045, 0),
  100,
  1e-6
);

// ---- touch >= finish always (you must trade through a level to finish
// beyond it), and touch <= 100 ----
for (const target of [90, 95, 105, 110, 130]) {
  const finish = probFinishAbove(target, 100, 0.5, 0.3, 0.045, 0);
  const touch = probTouch(target, 100, 0.5, 0.3, 0.045, 0);
  const finishBeyond = target >= 100 ? finish : 100 - finish;
  ok(`touch ≥ finish (target ${target})`, touch >= finishBeyond - 1e-6, `touch ${touch.toFixed(2)} < finish ${finishBeyond.toFixed(2)}`);
  ok(`touch ≤ 100 (target ${target})`, touch <= 100 + 1e-9);
}
// The exact first-passage touch probability sits in the neighborhood of the
// classic "twice the finish probability" rule of thumb -- strictly above
// the finish probability, and below 2.5× it -- but is deliberately NOT
// equal to 2× (that approximation drifts, which is why the exact form is
// used). Bounds, not an equality.
{
  const finish = probFinishAbove(105, 100, 0.25, 0.3, 0.0, 0);
  const touch = probTouch(105, 100, 0.25, 0.3, 0.0, 0);
  ok('touch above finish (OTM)', touch > finish, `touch ${touch.toFixed(2)}, finish ${finish.toFixed(2)}`);
  ok('touch below 2.5× finish', touch < 2.5 * finish, `touch ${touch.toFixed(2)}, 2.5×finish ${(2.5 * finish).toFixed(2)}`);
}

// ---- dividend yield lowers a call's ITM probability, raises a put's ----
{
  const callNoDiv = probItm('call', 100, 105, 1, 0.3, 0.045, 0);
  const callDiv = probItm('call', 100, 105, 1, 0.3, 0.045, 0.04);
  ok('dividend lowers call ITM prob', callDiv < callNoDiv, `${callDiv.toFixed(2)} !< ${callNoDiv.toFixed(2)}`);
  const putNoDiv = probItm('put', 100, 95, 1, 0.3, 0.045, 0);
  const putDiv = probItm('put', 100, 95, 1, 0.3, 0.045, 0.04);
  ok('dividend raises put ITM prob', putDiv > putNoDiv, `${putDiv.toFixed(2)} !> ${putNoDiv.toFixed(2)}`);
}

// ---- PoP < ITM for a long option (breakeven is further than the strike) ----
{
  const itm = probItm('call', 100, 105, 0.5, 0.3, 0.045, 0);
  const be = 105 + 4; // strike + premium
  const pop = probOfProfit('call', be, 100, 0.5, 0.3, 0.045, 0);
  ok('PoP < ITM for a long call', pop < itm, `pop ${pop.toFixed(2)} !< itm ${itm.toFixed(2)}`);
}

// ---- vertical spread arithmetic & payoff asymptotes ----
const leg = (side, strike, mid, iv = 0.3) => ({ optionSymbol: `${side}${strike}`, side, strike, mid, iv, dte: 45, expiration: '2026-10-16' });
{
  // Bull call debit: long 100 @5, short 110 @1.5 -> net debit 3.5, width 10,
  // max profit 6.5, max loss 3.5, breakeven 103.5, R:R = 6.5/3.5.
  const s = buildVerticalSpread(leg('call', 100, 5), leg('call', 110, 1.5), { price: 100 });
  ok('bull call kind', s.kind === 'bull_call', s.kind);
  ok('bull call is a debit', s.isCredit === false);
  near('bull call net debit', s.net, 3.5, 1e-9);
  near('bull call max profit', s.maxProfit, 6.5, 1e-9);
  near('bull call max loss', s.maxLoss, 3.5, 1e-9);
  near('bull call breakeven', s.breakeven, 103.5, 1e-9);
  near('bull call R:R', s.rr, 6.5 / 3.5, 1e-9);
  ok('R:R formats as 1.9:1', fmtRewardRisk(s.rr) === '1.9:1', fmtRewardRisk(s.rr));
  near('payoff at deep loss = -maxLoss', verticalPayoffAt(s, 80), -s.maxLoss, 1e-9);
  near('payoff at deep profit = +maxProfit', verticalPayoffAt(s, 130), s.maxProfit, 1e-9);
  near('payoff at breakeven = 0', verticalPayoffAt(s, s.breakeven), 0, 1e-9);
  // The sampled curve must never exceed the stated max profit/loss.
  const curve = spreadPayoffCurve(s, 100);
  const maxY = Math.max(...curve.points.map((p) => p.y));
  const minY = Math.min(...curve.points.map((p) => p.y));
  ok('curve respects max profit', maxY <= s.maxProfit + 1e-9, `maxY ${maxY}`);
  ok('curve respects max loss', minY >= -s.maxLoss - 1e-9, `minY ${minY}`);
}
{
  // Bull put credit: long 90 @1.2, short 100 @4.8 -> credit 3.6, width 10,
  // max profit 3.6, max loss 6.4.
  const s = buildVerticalSpread(leg('put', 90, 1.2), leg('put', 100, 4.8), { price: 100 });
  ok('bull put kind', s.kind === 'bull_put', s.kind);
  ok('bull put is a credit', s.isCredit === true);
  near('bull put max profit = credit', s.maxProfit, 3.6, 1e-9);
  near('bull put max loss', s.maxLoss, 6.4, 1e-9);
  near('bull put breakeven', s.breakeven, 96.4, 1e-9);
  near('credit payoff above short strike = +credit', verticalPayoffAt(s, 120), 3.6, 1e-9);
  near('credit payoff below long strike = -maxLoss', verticalPayoffAt(s, 70), -6.4, 1e-9);
}
// Rejections: mixed side, mixed expiration, same contract.
ok('rejects mixed side', !!buildVerticalSpread(leg('call', 100, 5), leg('put', 110, 1.5), { price: 100 }).error);
ok('rejects mixed expiration', !!buildVerticalSpread(leg('call', 100, 5), { ...leg('call', 110, 1.5), expiration: '2026-11-20' }, { price: 100 }).error);
ok('rejects identical legs', !!buildVerticalSpread(leg('call', 100, 5), leg('call', 100, 5), { price: 100 }).error);

// ---- target probability: move-required sign and finish/touch relationship ----
{
  const up = computeTargetProbability({ price: 100, target: 110, dte: 30, iv: 0.3 });
  ok('upside target flagged upside', up.isUpside === true);
  near('move required +10%', up.movePct, 10, 1e-9);
  ok('target touch ≥ finish', up.touchPct >= up.finishPct - 1e-6);
  const down = computeTargetProbability({ price: 100, target: 90, dte: 30, iv: 0.3 });
  ok('downside target flagged downside', down.isUpside === false);
  near('move required -10%', down.movePct, -10, 1e-9);
}

// ---- IV rank / percentile ----
{
  const hist = [0.2, 0.25, 0.3, 0.35, 0.4].map((iv, i) => ({ date: `d${i}`, iv }));
  const r = computeIvRank(0.3, hist);
  near('IV rank of midpoint', r.rank, 50, 1e-9);
  near('52w low', r.min, 0.2, 1e-9);
  near('52w high', r.max, 0.4, 1e-9);
  // Current IV above the whole history -> rank 100.
  near('IV rank above range = 100', computeIvRank(0.5, hist).rank, 100, 1e-9);
  ok('too little history -> null', computeIvRank(0.3, [{ date: 'a', iv: 0.3 }]) === null);
}
// Sample dates: 52-week span, none on a weekend, none in the future.
{
  const dates = ivHistorySampleDates(new Date('2026-09-03T00:00:00Z'));
  ok('sample dates non-empty', dates.length > 10);
  const today = new Date('2026-09-03T00:00:00Z');
  ok('no future sample', dates.every((d) => new Date(d + 'T00:00:00Z') < today));
  ok('no weekend sample', dates.every((d) => { const day = new Date(d + 'T00:00:00Z').getUTCDay(); return day !== 0 && day !== 6; }));
}

// ---- resolvers: bounds and fallbacks ----
near('risk-free default with no macro', resolveRiskFreeRate(null).rate, RISK_FREE_RATE_FALLBACK, 1e-12);
near('risk-free from FRED reading', resolveRiskFreeRate({ series: { treasury3m: { observations: [{ date: '2026-09-02', value: 4.2 }] } } }).rate, 0.042, 1e-9);
ok('risk-free rejects nonsense reading', resolveRiskFreeRate({ series: { treasury3m: { observations: [{ value: 999 }] } } }).source === 'default');
near('dividend yield 3% -> 0.03', resolveDividendYield(3), 0.03, 1e-12);
ok('dividend yield rejects missing', resolveDividendYield(null) === null);
ok('dividend yield rejects mis-scaled >40', resolveDividendYield(80) === null);

console.log(`\noptions-analytics: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
