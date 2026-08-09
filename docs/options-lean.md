# Options Lean & Options Chain — developer reference

Technical reference for the Options tab's logic, for picking this back up later without re-deriving it from the
code. User-facing behavior is documented in the README's "Options tab" section; this doc is the "how/why" behind
the numbers, in one place.

## Files

| File | Role |
|---|---|
| `src/lib/technicals.js` | Computes MAs, RSI(14), MACD(12,26,9), ATR%, CAGR, and RS-vs-SPY at 3M/6M/12M from candle data. |
| `src/lib/optionsLean.js` | The heuristic scoring model — three horizons, technical + financial legs, strike band, expiration. No options-chain data used. |
| `src/lib/optionsLeanHistory.js` | `localStorage`-based day-over-day tracking of Options Lean snapshots, per ticker per horizon. |
| `src/lib/optionsChain.js` | Client-side fetch + derived math (ATM IV, expected move, candidate strikes) for the real MarketData.app chain. |
| `server/marketdata.js` | Server-only MarketData.app API client (`getOptionsChain()`). Holds the bearer token; never imported by client code. |
| `server/server.js` | Exposes `GET /api/options/chain/:underlying`, proxying to `marketdata.js`. |
| `src/components/OptionsLeanPanel.jsx` | Renders one horizon's Direction/Conviction/strike-band/expiration. |
| `src/components/OptionsLeanHistoryPanel.jsx` | Renders tracking history for the selected horizon. |
| `src/components/OptionsChainPanel.jsx` | Renders the real chain data (ATM IV, expected move, candidate contracts). |
| `src/App.jsx` | Wires it together: computes all three horizons every render, records snapshots, holds `optionsHorizon` selection state. |

## Why two systems (heuristic vs. real chain) instead of one

Options Lean predates any options-chain data source being available (no free-tier API provided one). It's a
heuristic built entirely from stock-market data already in the app (price, volume, fundamentals) — documented,
judgment-call formulas in the same spirit as the Composite Score, explicitly **not** presented as if pulled from a
real chain.

MarketData.app was added later as a real, paid options-chain source. Rather than merge it into Options Lean's
score, it's kept as a **separate, display-only panel** (Live Options Chain). Reasons this was a deliberate choice,
not an oversight:

- Options Lean has to keep working for anyone without a `MARKETDATA_TOKEN` — folding chain data into the score
  would mean the score's behavior silently changes (or degrades) based on whether a paid token is configured.
- The two numbers answer different questions and are shown side by side on purpose: Options Lean's ATR-based
  strike band is a volatility-scaled guess from stock-market data; the chain panel's IV-based expected move is the
  real number. Showing both, clearly labeled, is more honest than quietly picking one.

If a future task wants a true "options leg" folded into the Direction/Conviction score (IV rank, skew, put/call
ratio, liquidity-weighted), see the "Possible future work" section below — this was scoped out deliberately, not
forgotten.

## Options Lean: the three horizons

`OPTIONS_LEAN_HORIZONS` in `optionsLean.js`:

```js
short:  { dte: 30,  technicalWeight: 0.7,  financialWeight: 0.3 }
medium: { dte: 180, technicalWeight: 0.5,  financialWeight: 0.5 }
long:   { dte: 360, technicalWeight: 0.25, financialWeight: 0.75 }
```

`computeOptionsLean(params)` returns `{ short, medium, long }` — all three are always computed (cheap, pure
functions over already-fetched data), and `App.jsx` picks one via `optionsHorizon` state for display + chain
fetch. All three are recorded to history together on every load, regardless of which is currently selected.

Rationale for the weight progression: Quality/Value (the financial leg) are structural, slow-moving,
multi-year reads — they matter more the longer you're notionally holding a position, and a daily RSI/MACD
reading has no real bearing on where a stock will be in 360 days. So technical weight decreases and financial
weight increases with horizon length. This is a judgment call, **not backtested**.

### Technical leg per horizon

**Short (30D)** — `computeShortTermTechnicalScore()`. Weights sum to 100% of the technical leg (not the whole
blend):

| Input | Weight | Formula |
|---|---|---|
| Moving averages | 25% | `avg(clamp(50 + %-above-50D-MA×3), clamp(50 + %-above-200D-MA×2))` |
| MACD histogram | 25% | `clamp(50 + (histogram / 14-day-ATR-in-$) × 20)` — falls back to `clamp(50 + histogram-as-%-of-price × 50)` if ATR% unavailable |
| RSI(14) | 15% | used directly as the 0–100 score |
| RS vs SPY (3M) | 20% | `clamp(50 + (ticker 3M return − SPY 3M return) × 2)` |
| Today's move | 15% | `clamp(50 + (today's %Δ / ATR%) × 15)` — falls back to `clamp(50 + today's %Δ × 5)` if ATR% unavailable |

**Medium (180D)** — `computeMediumTermTechnicalScore()`. Daily oscillators dropped entirely:

| Input | Weight | Formula |
|---|---|---|
| vs. 200D MA | 30% | `clamp(50 + %-above-200D-MA × 2)` |
| RS vs SPY (6M) | 50% (dominant) | `clamp(50 + (ticker 6M return − SPY 6M return) × 2)` |
| 6M return | 20% | `clamp(50 + ticker's own 6M return × 1)` |

**Long (360D)** — `computeLongTermTechnicalScore()`. Same shape as medium, one window out:

| Input | Weight | Formula |
|---|---|---|
| vs. 200D MA | 30% | `clamp(50 + %-above-200D-MA × 2)` |
| RS vs SPY (12M) | 50% (dominant) | `clamp(50 + (ticker 12M return − SPY 12M return) × 2)` |
| CAGR | 20% | `clamp(50 + CAGR × 1)` |

`rsVsSpy` (3M, pre-existing), `rsVsSpy6m`, `rsVsSpy12m` all come from `technicals.js`, computed off the same SPY
candle data already fetched for the Composite Score's Momentum sub-score (`Promise.all([getCandles(symbol),
getCandles('SPY')])` in `App.jsx`).

### Financial leg (all horizons)

`computeFinancialLeanScore()` — `average(quality.score, value.score)`, unchanged from the original Options Lean.
Not horizon-specific; reused as-is from the Composite Score panel.

### Blend → Direction → Conviction

```
finalScore = technicalLean.score × technicalWeight + financialLean.score × financialWeight
             (renormalized if one leg is missing — same convention as computeOverallGrade in scoring.js)

bias = finalScore >= 55 ? 'CALL' : finalScore <= 45 ? 'PUT' : 'NEUTRAL'   // thresholds are a judgment call
conviction.pct = |finalScore - 50| / 50 × 100
conviction.label = pct >= 60 ? 'HIGH' : pct >= 25 ? 'MEDIUM' : 'LOW'
```

### Strike band

`computeMoneynessBand(atrPct, price, bias, dte)`:

```
timeScale = √(dte / 14)          // ATR is inherently a ~14-day measure
baseOffsetPct = clamp(atrPct × 1.5 × timeScale, 3, 100)
lowOffsetPct  = baseOffsetPct × 0.6
highOffsetPct = baseOffsetPct × 1.4
```

CALL: `[price×(1+low%), price×(1+high%)]`. PUT: `[price×(1-high%), price×(1-low%)]`. NEUTRAL: symmetric
`±lowOffsetPct`. This is why the suggested band widens noticeably from Short → Medium → Long — without the
`timeScale` factor it would be a flat, wrong-by-construction offset regardless of horizon (this was a known gap
in the original single-horizon version, fixed when horizons were added).

### Expiration

`computeExpirationInfo(dte, daysToEarnings)` — just the horizon's fixed DTE, plus:

```
earningsWithinWindow = daysToEarnings != null && 0 <= daysToEarnings <= dte
approxEarningsCount  = earningsWithinWindow ? max(1, floor((dte - daysToEarnings) / 91) + 1) : 0
```

(≈91 days between quarterly earnings prints.) At Short horizon, the UI adds an extra note that a single print
dominates the risk at 30 DTE; at Medium/Long, the count is shown without that framing since a binary
before/through-earnings choice stops being meaningful once multiple prints fall inside the window.

## Options Lean history (`optionsLeanHistory.js`)

- `localStorage` key: `tt_options_lean_history_v2`.
- Shape: `{ [ticker]: { [horizon]: [ { date, score, bias, conviction }, ... ] } }`, capped at 90 entries per
  ticker per horizon.
- One entry per ticker per horizon per **calendar day** — re-viewing the same ticker later the same day updates
  that day's entry in place (`recordOptionsLeanSnapshot`) rather than appending a duplicate.
- `v1` (flat `{ [ticker]: [...] }`, no horizon dimension, from before horizons existed) is **not migrated** — it's
  simply orphaned under its own unused key. It held one undifferentiated lean that doesn't map cleanly onto any
  single horizon, and this is informational tracking history, not data worth writing a migration for.
- No bulk background scan feeds this (unlike the Composite Grade's Trends tab / `scripts/scan.mjs`) — history only
  accumulates for tickers actually loaded in the Terminal tab. All three horizons are recorded together on every
  load (see the `useEffect` in `App.jsx`), so switching which horizon is selected later doesn't lose history for
  the others.

## MarketData.app options chain

### Server side (`server/marketdata.js` + `server/server.js`)

- `getOptionsChain(params)` calls `GET https://api.marketdata.app/v1/options/chain/{underlying}/`, auth via
  `Authorization: Bearer ${process.env.MARKETDATA_TOKEN}`. Token is **only** read server-side; `server/` is never
  part of the Vite client bundle.
- Throws on: missing token (`'MARKETDATA_TOKEN is not configured'`), invalid ticker, non-200 upstream response,
  or `response.s !== 'ok'`.
- Returns `{ raw, contracts }` — `raw` is the untouched upstream JSON (parallel arrays, one index per contract);
  `contracts` reshapes that into one object per contract with `optionSymbol, expiration, side, strike, dte, bid,
  mid, ask, last, volume, openInterest, iv, delta, gamma, theta, vega, inTheMoney, underlyingPrice`.
- `GET /api/options/chain/:underlying` in `server.js` accepts `dte, expiration, side, range, strike, delta,
  weekly, monthly, quarterly, minOpenInterest, minVolume, maxBidAskSpreadPct, strikeLimit, date`, validates
  `side`/`range`/`date` against whitelists, and returns sanitized error messages only (no raw caught errors are
  ever relayed, unlike the app's other proxies) so nothing token-adjacent can leak through an unexpected failure
  shape.
- Env var: `MARKETDATA_TOKEN`. See `.env.example`. No dotenv dependency in this project — must be a real env var
  in whatever process runs the server (Render dashboard, or exported in your shell for local dev).

### Client side (`src/lib/optionsChain.js` + `OptionsChainPanel.jsx`)

- `fetchOptionsChain(symbol, params)` — thin wrapper around `fetch('/api/options/chain/...')`.
- `computeAtmIv(contracts, price)` — averages the call + put IV at whichever single strike is closest to the
  current price. (Not a true interpolated ATM IV — if price sits between two strikes, this effectively picks one
  side rather than interpolating.)
- `computeExpectedMove(price, iv, dte)` — `price × iv × √(dte / 365)`, the standard one-sigma lognormal
  approximation. Assumes IV holds constant (it won't) and ignores skew.
- `selectCandidateContracts(contracts, { bias, price, expectedMove, count })` — sorts the (already
  liquidity-filtered server-side) contracts by distance from `price ± 0.5×expectedMove` on the bias-matching side,
  returns the closest 6.
- `OptionsChainPanel` only fetches while the Options tab is actually open (`active` prop), at whichever horizon's
  DTE is currently selected in `App.jsx` — each fetch is a real paid API call, unlike the rest of the Terminal
  tab's data which loads unconditionally on ticker load.
- Display-only: none of this feeds back into Options Lean's `finalScore`/bias/conviction.

## Known limitations / judgment calls (carried over, still true)

- **No backtesting anywhere in this file.** All weights, thresholds (55/45 for bias, 25/60 for conviction
  labels), and scaling constants (the `×3`, `×2`, `×20`, `×1.5`, etc. multipliers) are hand-picked, not fit to
  historical outcomes.
- **RSI is used as a raw linear score**, not as the overbought/oversold oscillator it's conventionally read as —
  a reading of 72 and 95 both just read "high," distinguished only by a cosmetic `OVERBOUGHT` flag that doesn't
  affect the score.
- **ATM IV is single-strike, not interpolated**, and Expected Move assumes constant IV with no skew adjustment.
- **The financial leg is identical at all three horizons** — there's no genuinely "medium-term" or "long-term"
  version of Quality/Value; only the blend *weight* changes, not the inputs themselves.
- **No liquidity/spread awareness in Options Lean's own strike band** (the ATR-based one) — only the real chain
  panel's `minOpenInterest`/`minVolume` filters address that, and only for the horizon currently selected.

## Possible future work (deliberately not done yet)

- Fold real chain data into the score as a third leg (IV rank/percentile — needs accumulated daily IV history,
  same bootstrapping problem `optionsLeanHistory.js` already solves for lean snapshots; skew; put/call ratio).
- True ATM IV via interpolation between the two nearest strikes instead of nearest-strike-only.
- Backtest the horizon weights / thresholds against historical outcomes instead of leaving them as judgment calls.
- Extend the background scan (`scripts/scan.mjs`, GitHub Actions) to compute Options Lean for the whole watchlist,
  the way it already does for the Composite Grade — current tracking only covers tickers actually viewed in the
  Terminal tab.
