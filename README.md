# Ticker Terminal

Single-page stock research dashboard in a Bloomberg-terminal aesthetic. Enter a ticker to see
fundamentals, valuation, technicals, and catalysts; track manually-entered holdings in the
Portfolio panel; rank a watchlist and track grade changes over time in the Screener/Trends tabs.

## Stack

- Vite + React (hand-rolled CSS, no UI framework)
- Small Express server: serves the built client and proxies Yahoo Finance candle data
  (`/api/candles`) and FRED macro data (`/api/macro`), since neither sends CORS headers a
  browser can use directly.
- Finnhub free tier for quotes, fundamentals, valuation metrics, earnings calendar, and news —
  called directly from the browser with a key you provide (stored in `localStorage` only).
- FRED (Federal Reserve Economic Data) free tier, optional, for the macro sub-score — also
  stored client-side and only relayed (never persisted) by the `/api/macro` proxy.

## Local development

```bash
npm install
npm run dev
```

This runs the Express proxy on `:8787` and the Vite dev server on `:5173` (proxying `/api` to
the Express server). Open `http://localhost:5173`, click the API key gear icon, and paste a free
Finnhub API key (https://finnhub.io).

## Production build

```bash
npm run build
npm start
```

`npm start` serves the built `dist/` directory and the `/api/candles` proxy from a single Express
process on `$PORT` (default 8080).

## Deploy (Render — free tier)

1. Push this repo to GitHub (already done if you're reading this from the deployed branch).
2. In the Render dashboard: **New → Blueprint**, point it at this repo. Render reads
   `render.yaml` and provisions a single free web service (`npm install && npm run build` to
   build, `npm start` to run) — no further config needed.
3. Once deployed, open the Render URL, click the API key gear icon, and paste a free Finnhub key.

Render's free plan spins the service down after 15 minutes idle; the next request takes about a
minute to wake it back up. No credit card required.

## Deploy (Fly.io — paid, no free tier as of 2026)

```bash
fly launch --no-deploy   # first time only, reuses fly.toml
fly deploy
```

`fly.toml` sets `auto_stop_machines`/`min_machines_running = 0` so the app scales to zero when
idle, keeping cost minimal (roughly $0–2/month for this workload) — but Fly no longer offers a
standing free tier, just a short trial for new accounts.

## Data notes

- Every Finnhub/Yahoo response is cached in memory for 5 minutes, keyed by `symbol:endpoint`.
  The header shows the timestamp of the last successful load ("as of HH:MM:SS").
- If any endpoint fails, the affected panel/field renders `— n/a (source unavailable)` instead of
  breaking the page.
- Technicals (MAs, returns, RS vs SPY, ATR%, distance from 52W high, trend verdict) are computed
  client-side from the Yahoo candle proxy. The trend verdict is informational only — the app never
  renders buy/sell instructions.

## SEC EDGAR fallback (Free Cash Flow / Capex Intensity)

- Finnhub's free tier usually doesn't include raw Free Cash Flow or Capex figures (they're gated
  behind Finnhub's paid Fundamentals add-on) — the Fundamentals panel's "Free Cash Flow" and
  "Capex Intensity" rows fall back to [SEC EDGAR's](https://www.sec.gov/edgar) free, unlimited,
  no-key-needed `companyfacts` API when Finnhub doesn't have them, labeled "(FYxxxx, SEC)" to make
  clear it's a different source and period than Finnhub's usual TTM figures.
- This is the most recent **annual** (10-K) figure, not a trailing-twelve-month one. Cash flow
  statement facts in quarterly 10-Q filings are typically reported as fiscal-year-to-date
  cumulative totals rather than standalone-quarter amounts, so deriving a true TTM by combining
  quarters would need real period-arithmetic (subtracting cumulative Q3 − cumulative Q2, etc.) —
  skipped in favor of a correct annual figure over a TTM that's easy to get subtly wrong.
- `server/server.js`'s `/api/edgar/facts` route resolves ticker → CIK (from SEC's published
  `company_tickers.json`, cached in memory for 24h) then pulls the company's full XBRL facts and
  extracts just the three tags needed (operating cash flow, capex, revenue, each with a couple of
  fallback tag names for filers that use slightly different XBRL taxonomy), so the client never
  has to download SEC's full (often multi-MB) per-company facts payload. Also cached 24h
  server-side, since annual filings don't change intraday.
- Only covers US SEC filers — foreign-primary-listed names (ADRs) and non-SEC-registered
  companies won't have a CIK, and those rows just stay "n/a" same as any other missing-data case.
- SEC's fair-access policy asks for a descriptive `User-Agent` identifying the requester. Set the
  optional `SEC_EDGAR_CONTACT` environment variable (e.g. `Your Name your@email.com`) to identify
  yourself per their guidance; the default is a non-deceptive but anonymous string, which works
  fine for this app's light, cached request volume but isn't as considerate as providing real
  contact info.

## Additional fundamentals, valuation & analyst data

- **Fundamentals**: EPS (TTM), Revenue/Share (TTM), Current Ratio, Quick Ratio, and Interest
  Coverage (EBIT / interest expense — colored red below 1x, since that means earnings don't cover
  interest payments) round out the existing revenue growth/margins/ROE/debt-equity rows.
- **Valuation**: P/B (price-to-book) sits alongside the existing P/E, P/S, PEG, P/FCF, EV/EBITDA.
- **Technicals**: CAGR — annualized price growth over the ~2y candle window this app already
  fetches (`computeCagr()` in `src/lib/technicals.js`, using the real first/last timestamp gap, not
  an assumed exactly-2.0-year span). This is price CAGR, not a revenue/earnings CAGR — no API used
  here provides multi-year revenue/EPS history to compute that version.
- **Catalysts** gained two new sections:
  - **Analyst Consensus**: Strong Buy/Buy/Hold/Sell/Strong Sell counts from Finnhub's
    `/stock/recommendation` endpoint — third-party sell-side estimates, not this app's own analysis.
  - **Price Target**: mean target, low-high range, and upside/downside vs. the current price from
    Finnhub's `/stock/price-target` endpoint.
- All of these follow the same defensive pattern as every other field in this app: Finnhub's free
  tier doesn't guarantee any particular field or endpoint is included (this previously turned out
  to gate FCF/Capex behind a paid add-on entirely — see the SEC EDGAR section above), so each one
  tries a list of candidate field names (`src/lib/metrics.js`'s `KEYS`/`pick()`) or, for the two new
  endpoints, simply renders "n/a" if Finnhub returns an empty array/object rather than data.
- Not included, because no API used in this app provides them as structured data: **market share**,
  **brand strength/IP**, and **industry trends**. These would need a specialized market-research or
  NLP-on-filings data provider, which is out of scope for a free-tier-only app.

## Price chart

- The Terminal tab's "Price Chart" panel renders daily candlesticks via
  [`lightweight-charts`](https://github.com/tradingview/lightweight-charts) (free, MIT-licensed),
  using the same Yahoo candle data already fetched for Technicals — no extra network call, no live
  data required. Informational only, same as the rest of the Terminal tab.
- The Screener table's "30D" column renders a tiny inline sparkline (`src/components/Sparkline.jsx`,
  hand-rolled SVG, no dependency) from the last 30 closes of whatever candle data a manual scan
  already fetched for that ticker's Technicals — same "reuse what's already being fetched" approach
  as the chart panel. Only populated for tickers scanned in this browser; background/Sheets-sourced
  rows show "n/a" here like they already do for Grade/Quality/Value/Momentum.

## Peer comparison

- The Terminal tab's "Peer Comparison" panel (BBG's "RV" function, roughly) shows up to 5 same-sector
  S&amp;P 500 names' P/E, P/S, PEG, and Value Score next to whatever ticker is loaded
  (`src/lib/peers.js` picks peers from `sp500.js`'s sector field; only covers S&amp;P 500
  constituents since that's the only ticker universe with sector data available client-side). Metrics
  only, deliberately no per-peer price fetch, to keep this to one Finnhub call per peer rather than
  two.
- **Known tradeoff**: this panel's fetches share the same Finnhub free-tier rate limit as the ticker
  tape's ~49-symbol REST seed. On a cold page load with the tape expanded, that seed can consume most
  of the rate-limit window before peer comparison's own calls get a turn, so it may take up to a
  minute to populate; it's fast on later loads (once the tape's data is cached) or with the tape
  minimized. Verified this is a pacing issue and not a logic bug by isolating it with the tape
  collapsed — all 5 peers populated correctly within 5 seconds.

## Keyboard shortcuts

- Press `/` from anywhere (except while already typing in a field) to jump focus to the ticker
  input — the input is blurred right after a successful Load specifically so this and the next
  shortcut work immediately afterward, without needing to click away first.
- Press `1`-`7` to switch tabs (Terminal / Options / Lists / Screener / Trends / Portfolio / Compare), same
  guard against hijacking actual typing. On narrow viewports the tab bar itself scrolls
  horizontally rather than wrapping, so all six stay reachable without breaking the page layout.

## Market Wire

- A small always-visible panel at the bottom of the Terminal tab (`src/components/MarketWirePanel.jsx`)
  showing general market headlines (Finnhub's `/news?category=general`, not ticker-specific — see
  `CatalystsPanel` for the per-ticker news list). Refreshes every 5 minutes on its own timer, and
  renders even before you've loaded a ticker (below the "enter a ticker" prompt), unlike everything
  else in the Terminal tab. Deliberately at the bottom rather than the top -- ambient market news
  is useful to have around, but shouldn't be the first thing between you and the ticker data you
  actually opened the tab to see.

## Ticker tape

- A scrolling bar of 49 large-cap tickers (`src/data/top50.js`, a manually curated point-in-time
  snapshot — exact ranking doesn't matter for a tape, just that the names are reliably large caps)
  runs across the top of every tab. Click a ticker to open it in the Terminal tab; the ▾ button in
  the top-right minimizes it to a thin strip, persisted to `localStorage`
  (`tt_ticker_tape_collapsed`) so it stays collapsed across reloads.
- Prices update over Finnhub's **free-tier WebSocket** (`src/lib/liveQuotes.js`) — genuinely
  real-time trade data, unlike the ~15min-delayed REST `/quote` endpoint used elsewhere in the app.
  The free tier caps out at 50 concurrent symbols; the tape is sized to 49, reserving one slot for
  whatever ticker is loaded in the Terminal tab (see below) so the combined subscription count
  never exceeds the cap. `liveQuotes.js` shares one WebSocket connection and refcounts per-symbol
  subscriptions across every caller — if the Terminal's loaded ticker is also on the tape (e.g.
  AAPL), they share a single underlying Finnhub subscription rather than double-counting. The
  previous close needed to compute % change is seeded once per symbol over the existing
  rate-limited REST path, then the live price ticks in over the socket from there. Reconnects with
  capped exponential backoff if the socket drops.
- Needs the same Finnhub API key as everything else in the app — no extra signup, no cost. If no
  key is set, the tape shows a collapsed placeholder instead of attempting to connect.
- The Terminal tab's loaded ticker also gets live pricing over this same shared WebSocket
  (`src/lib/useLiveQuote.js`) — the Header and Snapshot panel's price both flash green/red
  (`useFlashOnChange.js`) on every tick, and a small "● LIVE" badge shows next to the price
  whenever the socket is actually delivering trades.
- A market session badge (`src/components/MarketSessionBadge.jsx`) next to the ticker input shows
  PRE-MARKET / OPEN / AFTER-HOURS / CLOSED based on US Eastern time and standard NYSE/NASDAQ hours
  — doesn't account for market holidays, so it'll read OPEN on a holiday during regular hours.

## Composite Score

- Below the header, a full-width panel blends four heuristic sub-scores (0-100) into a single
  weighted letter grade (A+ to F): **Quality** (revenue growth, margins, ROE, debt/equity),
  **Value** (60% P/E and P/S vs their own 5Y average, 40% PEG and P/FCF), **Momentum** (trend verdict, RS vs
  SPY, position vs 50D/200D MAs), and **Macro** (Fed funds rate trend, CPI vs the ~2% target,
  unemployment trend, 10Y-2Y yield curve — market-wide, not stock-specific, and only shown if a
  FRED key is set). The grade, the four sub-score tiles, and their input breakdowns sit in one row
  (wrapping only on narrow viewports) rather than the breakdown stacking below as its own
  full-width block — keeps the panel shorter so the Price Chart underneath sits higher on the page.
- Every score is a documented linear formula, shown on hover (see `src/lib/scoring.js` and
  `src/lib/macroScore.js`) — these are judgment-call heuristics built from data already in the
  app, not a validated quantitative model. Missing inputs (e.g. a company with no 5Y valuation
  history, or no FRED key) are excluded and the remaining ones re-weighted rather than failing.
- A negative P/E, P/FCF, EV/EBITDA, or EPS growth rate makes the corresponding figure "NM" (not
  meaningful) rather than a misleading ratio — same principle applied in the Valuation panel.
- **Value is a multiple-vs-its-own-history score, not a price-level score.** It compares each
  ticker's current P/E and P/S to that same ticker's own trailing 5-year average — it says nothing
  about where the price sits in its 52-week range. A stock at a 52-week low can still post a low
  Value score if its earnings/sales multiple hasn't compressed as much as the price has, or if
  GAAP earnings are temporarily depressed (e.g. by a heavy capex build-out), which inflates the P/E
  even as the price falls. Negative P/FCF (same capex scenario) is excluded from the score rather
  than treated as "infinitely cheap."
- Within Value, **P/E and P/S vs. 5Y average carry 60% of the weight; PEG and P/FCF carry 40%**
  (`computeValueScore()` in `src/lib/scoring.js`) — not an equal four-way average. PEG and P/FCF
  both react to the same underlying cause when near-term earnings/cash flow are compressed (e.g.
  the same capex build-out), so weighting all four equally let that one story get counted twice and
  swamp the multiple-vs-history read. A ticker missing either group falls back to 100% weight on
  whichever group is available, same renormalization pattern used for the four top-level scores.
- Each score tile shows an **"N/4 inputs" coverage note** — when a ticker is missing most of a
  sub-score's inputs (e.g. Finnhub's free tier not returning the annual P/E/P/S history a ticker
  needs for the Value comparison), the resulting score rests on very few data points and is flagged
  as lower-confidence rather than presented with the same weight as a fully-populated score. Hover
  the Value inputs in the breakdown to see each ticker's actual 5Y average and % vs. that average
  (or "n/a" when Finnhub didn't return enough history to compute one) — same defensive
  degrade-to-n/a pattern used everywhere else in the app, now surfaced instead of hidden.
- Next to the Overall Grade sits a **Signal** (BUY/HOLD/SELL) — the same letter grade relabeled
  (A+/A → BUY, B/C → HOLD, D/F → SELL; `computeSignal()` in `src/lib/gradeDisplay.js`). It is not a
  separate model or additional analysis, just the existing grade under a different label, and it
  inherits every limitation of the heuristic score above it (missing inputs, unvalidated weights,
  no macro key = incomplete grade, etc). It also appears as a row in the Compare tab and a column
  in the Screener, both derived from the same per-ticker grade. Informational only — not a trade
  recommendation, not financial advice, and not a substitute for your own research.
- **Every weight is editable** (gear icon → Settings, `src/lib/scoreWeights.js`) — Quality/Value/
  Momentum/Macro's top-level split, and Value's internal P/E&amp;P/S-vs-PEG&amp;P/FCF split. These
  were never backtested against real returns, so the shipped defaults are a starting judgment call,
  not an answer; changing them applies everywhere a grade is computed (Terminal, Screener, Compare,
  and the next daily background scan). Percentages that don't sum to 100 are normalized on save
  rather than rejected — 30/30/30/30 just means "equal weight."
- **Financials are scored differently.** Debt/Equity (Quality) and P/FCF (Value) are excluded
  outright — not scored as 0/50/100, just left out and the rest re-weighted — for any ticker whose
  sector matches bank/insurance/financial-services/capital-markets (`isFinancialSector()` in
  `src/lib/scoring.js`). Banks and insurers carry deposits and policy reserves as debt by design,
  and their cash-flow statements move with loan/deposit balances rather than the capex-vs-earnings
  story P/FCF is built to read — scoring them on the same fixed bands as an industrial or software
  company was actively misleading rather than just imprecise. No other sector gets special
  treatment yet; this is a first, targeted fix for the most obviously broken case, not a general
  sector-relative model (there's still no sector-median comparison for anything).

## Options tab

*(Full formulas, weights, and file map: [`docs/options-lean.md`](docs/options-lean.md) — this section is the
user-facing summary.)*

- Its own tab (`src/components/OptionsLeanPanel.jsx` + `OptionsLeanHistoryPanel.jsx`, `src/lib/optionsLean.js` +
  `optionsLeanHistory.js`) — moved out of the Terminal tab's grid into a dedicated space. Shows the Options Lean
  for whichever ticker is currently loaded (load it from the Terminal tab first), plus a tracking section below
  it.
- **Options Lean** offers a heuristic read on options positioning — direction, a suggested strike band, and an
  expiration window — built entirely from data this app already computes. It does **not** use the real
  options-chain data described below (that's shown separately, display-only), so there is nothing to "look up"
  here, only documented judgment-call formulas, same convention as the Composite Score.
- **Three horizons** (`OPTIONS_LEAN_HORIZONS` in `src/lib/optionsLean.js`), switchable via chips at the top of the
  tab — **Short (30D)**, **Medium (180D)**, **Long (360D)**. Each computes its own Direction, Conviction, strike
  band, and expiration, because the inputs that actually matter change with horizon: a 14-day RSI or a single
  day's move says nothing about a 360-day view, so those short-horizon oscillators are dropped entirely at
  medium/long rather than reused as if they still meant something.
  - **Short (30D)** technical leg: moving-average position (25% — clamp formulas off the 50D/200D MAs), MACD
    histogram (25% — expressed in units of this ticker's own 14-day ATR so high- and low-volatility tickers score
    comparably; "expanding"/"contracting" flags whether momentum is accelerating or fading), RSI(14) used directly
    as a 0-100 score (15% — overbought/oversold flagged above 70/below 30 as a reversal-risk caution, not a sign
    flip), RS vs SPY over the trailing 3M (20%), and today's ATR-normalized % move in the underlying (15% — a
    single day is noisy, hence the small weight; there's no live options price feed in this app, so the
    underlying's own move stands in for "has this moved today").
  - **Medium (180D)** technical leg: position vs. the 200D MA (30%), RS vs SPY over the trailing 6M (50% —
    dominant), and this ticker's own raw 6M return as a trend-magnitude read (20%).
  - **Long (360D)** technical leg: position vs. the 200D MA (30%), RS vs SPY over the trailing 12M (50% —
    dominant), and CAGR (annualized price growth over the ~2y candle window this app fetches) as the
    trend-magnitude read (20%). `technicals.js` computes `rsVsSpy` (3M, pre-existing), `rsVsSpy6m`, and
    `rsVsSpy12m` from the same SPY candle data already fetched for the Composite Score's Momentum sub-score.
  - **Long-term financials leg** (same at all three horizons — Quality + Value, averaged equally, reused as-is
    from the Composite Score panel; there's no "30-day version" of a company's margins or valuation) is blended
    against the technical leg with a horizon-dependent weight: **70/30** (technical/financial) at Short, **50/50**
    at Medium, **25/75** at Long — financials matter more the longer you're notionally holding, technicals matter
    more the shorter. A missing leg falls back to 100% on the other, same renormalization convention as the
    Composite Score.
  - The blended score maps to a lean at ≥55 (call), ≤45 (put), in between (neutral) — a judgment-call threshold,
    not backtested. **Conviction** (Low/Medium/High) is how far that blended score sits from the neutral 50
    midpoint, not a probability.
- **Suggested strike band** scales off the ticker's own 14-day ATR% (the same realized-volatility figure shown in
  Technicals), additionally scaled by `√(horizon DTE / 14)` since ATR is inherently a ~14-day measure and the true
  expected range should widen with time: `1.5 × ATR% × √(DTE/14)`, clamped to a 3-100% offset, split 0.6×-1.4×
  around that midpoint into a range rather than a single number. This is a volatility-scaled rule of thumb, not a
  delta or probability computed from a real options chain (see the Live Options Chain panel below for that) —
  reads "n/a" for any ticker missing ATR% (insufficient candle history).
- **Expiration** is simply the selected horizon's fixed DTE (30/180/360). If a next-earnings date is on file
  within that window, a note flags it — roughly how many earnings prints (one per ~91 days) fall before that
  expiration, since a 30-day window might contain zero or one print (worth avoiding or specifically targeting)
  while a 180- or 360-day window will almost certainly span several, at which point a binary before/through choice
  stops being meaningful.
- Same disclaimer as the rest of the app, stated explicitly on the panel: informational only, not a trade
  recommendation, not financial advice, not a substitute for your own research or a real options chain.
- **Tracking**: one snapshot (score, direction, conviction) is recorded **per ticker per horizon per day**, in
  this browser's `localStorage` (`tt_options_lean_history_v2`), whenever that ticker's Options Lean is computed in
  the Terminal tab — all three horizons are recorded together each time, so switching horizons later doesn't lose
  history. Unlike the Composite Grade's Trends tab, there's no bulk background scan feeding this — history only
  accumulates for tickers you've actually loaded, and re-loading the same ticker later the same day updates that
  day's entry in place rather than adding a duplicate. The Options tab shows the last 10 snapshots for the
  currently loaded ticker **at the currently selected horizon**, plus an "All Tracked Tickers" table (every ticker
  with history at that horizon, not just the watchlist) comparing each one's current vs. previous lean with a ▲
  more bullish / ▼ more bearish / – stable read, same convention as the Trends tab's grade movers. Click any row
  to open that ticker in the Terminal tab.

### Choosing an expiration (the "days out" picker)

Every Options page (Analytics, Volatility, Opportunities, Strategies) and the standalone Options Chain page share
one expiration picker (`src/components/ExpirationSelector.jsx`, `src/lib/expirationTargets.js`) and one cached
chain fetch. The picker offers two ways to choose, because the whole page — every strike, probability, expected
move, and spread — is computed for a *single* expiration date at a time:

- **"Days out" chips** — `7D / 14D / 30D / 45D / 60D / 90D`, the way a trader frames it. Each snaps to whichever
  listed expiration lands closest to that many calendar days out, so a chip always resolves to a real date even
  when the underlying doesn't list a contract exactly N days away (the active chip is the one that best matches the
  selected expiration; a very short or very long expiration that matches no horizon simply lights none). A one-line
  caption spells out the resolved date and its days-to-expiration so it's never a mystery which contracts are on
  screen.
- **Exact-date dropdown** — every listed expiration with its days-out, for when a specific date matters.

The shared fetch pulls **all** of a symbol's listed expirations (no monthly-only restriction), bounded by the
open-interest floor and `strikeLimit` rather than by dropping dates — this is deliberate, because a monthly-only
chain can't honor a short "7 days out" horizon (the nearest monthly is usually weeks away). It's still a single
metered request per symbol, cached, with the client filtering to the selected expiration; switching horizons or
pages re-uses it and never re-fetches.

### Options > Analytics (IV Rank, probabilities, spread builder)

`src/components/OptionsAnalyticsPanel.jsx`, backed by `src/lib/blackScholes.js`, `src/lib/ivRank.js`, and
`src/lib/optionsAnalytics.js`. The first sub-tab of the Options page, and the one part of the Options page whose
numbers are *not* heuristics — every figure below is standard Black-Scholes evaluated on the live chain, so it
should agree with Thinkorswim / OptionStrat to well within a percentage point rather than being a judgment-call
model like Options Lean or the Opportunities score.

- **Risk-free rate and dividends.** All of it discounts at the live 3-month T-bill (FRED `DGS3MO`, added to the
  macro series in `server/server.js` and read by `resolveRiskFreeRate()`), falling back to a hardcoded **4.5%**
  when no FRED key is configured, and carries the ticker's **continuous dividend yield** (`resolveDividendYield()`,
  off the same annual-dividend-yield metric the Valuation panel uses) so a dividend payer's probabilities line up
  with Thinkorswim, which discounts the forward — leaving `q` at zero is fine for a non-payer but is the single
  biggest source of drift for a KO or an MO beyond the front month. Both the rate and the yield in force are stated
  in the panel's footnote; the yield clause is omitted (and `q` silently 0) when the metric is unavailable, rather
  than asserting a dividend that wasn't applied. The pre-existing zero-rate helpers in `optionsOpportunities.js`
  are deliberately left alone — changing them would silently move every Opportunities and Strategies score — so the
  analytics path carries `r` and `q` and the heuristic scoring path does not.
- **IV Rank / IV Percentile.** `(IV_now − IV_52wLow) / (IV_52wHigh − IV_52wLow) × 100`, alongside the share of
  sampled days that were below today's IV. Both are shown because they disagree exactly where it matters: one spike
  to a 52-week high compresses IV Rank for the rest of the year while leaving IV Percentile intact, so a low rank
  next to a high percentile means the range is being set by a single outlier. Banded green (cheap, ≤30) / amber
  (mid) / red (elevated, ≥70) with the regime read spelled out — *"IV elevated … favors selling premium"*.
  - **Where the history comes from, and why there's a button.** MarketData.app has no IV-history endpoint. The only
    real 52-week IV series is one metered chain request per historical session (`date=`), which would be ~250
    requests per ticker for a daily series. So `fetchIvHistory()` samples **26 fortnightly points** across the
    trailing year (each a ~30-day-tenor chain, 6 strikes, 4 at a time), and it runs **only when the user clicks
    "Load 52-week IV history"** — the request count is stated on the button rather than quietly charged to your key
    on every ticker you browse. Results are cached in `localStorage` (`tt_iv_history_v1`) per symbol per calendar
    day, so revisiting a ticker the same day shows IV Rank immediately with no requests. Samples that fail (market
    holidays, dates the provider has no chain for) are dropped; fewer than 4 good samples reads "n/a" rather than
    ranking against a broken fetch.
- **Probability to a price target.** A slider (±25% around spot, defaulting to 5% in the direction of the current
  Options Lean) drives two numbers, deliberately kept separate because they answer different questions:
  - **Finish probability** — `N(d₂)`, the chance the stock closes beyond the target on expiration day. This is the
    one that matters if you hold to expiry.
  - **Touch probability** — the closed-form first-passage probability for GBM (`probTouch()` in `blackScholes.js`),
    the chance the stock trades *through* the level at any point first. Roughly double the finish probability near
    the money, and the one that matters if you plan to close early. The exact form is used rather than the "touch ≈
    2 × finish" rule of thumb, which drifts badly for long-dated or high-IV cases.
  - IV for both comes from the chain's ATM IV at the selected expiration (not interpolated along the smile at the
    target strike — the difference is well inside the noise of an IV that moves every tick).
- **Strike probability table.** Every strike at the selected expiration with bid / ask / IV plus three probability
  columns, colour-banded green ≥60 / amber ≥35 / red below:
  - **PoP %** — probability of *profit*: finishing past the breakeven (strike ± premium).
  - **ITM %** — probability of finishing past the *strike*, ignoring the premium. This is Thinkorswim's "Prob ITM".
  - **Touch %** — probability of trading through that strike at any point before expiration.
  - PoP % is also added to the **Live Options Chain** panel's table, next to "To Breakeven" — that column says how
    far the stock has to move, PoP says how likely the move is.
- **Vertical spread builder.** Click **Long** on one strike and **Short** on another and the panel prices the
  spread: net debit/credit, max profit, max loss, breakeven, **reward-to-risk** (formatted the way a trader says it
  — `5:1`, or `1:2.5` below parity), and a **combined PoP** (a vertical's payoff crosses zero exactly once, so the
  single breakeven probability *is* the probability of profit). It also draws an **OptionStrat-style payoff
  diagram** (`src/components/SpreadPayoffChart.jsx`, off `spreadPayoffCurve()`): the profit-and-loss-at-expiration
  curve with the profitable region shaded green and the losing region red, the breakeven and current price marked,
  and the max-profit / max-loss shelves labeled — the sampled curve is cross-checked in the test suite to never
  exceed the stated max profit or loss. Legs must share a side and an expiration —
  anything else is a different structure whose max-loss arithmetic would be wrong, so it's rejected with a reason
  rather than a credible-looking wrong number. Per-share and per-contract figures both shown; priced at each leg's
  mid, no commissions or slippage. Distinct from the **Strategies** sub-tab, which auto-generates and grades every
  vertical it can find — this one prices the two legs *you* picked.
- **Tests.** `scripts/test-options-analytics.mjs` (run with `npm test`, zero dependencies — the math files are
  ESM and Node runs them directly) pins the model to independently-known reference values (textbook Black-Scholes
  prices, `N(1.96) ≈ 0.975`), to invariants that would break loudly on any regression (put-call parity to 1e-6,
  call-ITM + put-ITM = 100, touch ≥ finish, dividend lowering a call's ITM probability), and to the spread
  arithmetic and payoff asymptotes (`payoff(deep loss) = −maxLoss`, `payoff(breakeven) = 0`). This is what backs
  the "within 1-2%" bar in the Definition of Done: the numerical error against a high-precision normal CDF is
  ~1e-7, so any gap against Thinkorswim or OptionStrat comes from differing IV/rate/dividend inputs, not the math.
- Same convention as the rest of the app: any input the model needs and doesn't have (no IV on a contract, an
  expired tenor, no live price) reads "n/a" rather than being guessed at. Model outputs, not forecasts — they
  assume no dividends, no early exercise or assignment, no drift beyond the risk-free rate, and that IV is a
  correct estimate of future volatility.

### MarketData.app options chain

- `server/marketdata.js` exports `getOptionsChain()`, a server-side-only function that calls MarketData.app's
  `GET /v1/options/chain/{underlying}/` and returns `{ raw, contracts }` — the raw upstream response plus a
  normalized `contracts` array (one object per contract, reshaped from MarketData.app's parallel-array response)
  with `optionSymbol, expiration, side, strike, dte, bid, mid, ask, last, volume, openInterest, iv, delta, gamma,
  theta, vega, inTheMoney, underlyingPrice`. `server/server.js` exposes it as `GET /api/options/chain/:underlying`,
  accepting `dte`, `expiration`, `side`, `range`, `strike`, `delta`, `weekly`, `monthly`, `quarterly`,
  `minOpenInterest`, `minVolume`, `maxBidAskSpreadPct`, `strikeLimit`, and `date` (historical end-of-day chain) as
  query params, passed straight through to MarketData.app.
- **This is real options-chain data (strikes, open interest, volume, implied volatility, greeks)** — unlike the
  rest of the Options tab, which is a heuristic built entirely from stock-market data because no options-chain
  source was originally available. It requires a paid MarketData.app API token.
- **Setup**: set `MARKETDATA_TOKEN` in the server's environment (Render: Settings → Environment; locally, export it
  before `npm run dev`/`npm start` — this project doesn't use a dotenv loader, so a `.env` file isn't read
  automatically). See `.env.example`. Without it, the route returns `500 {"error":"server_misconfigured"}` rather
  than failing at startup — same "degrade instead of crash" convention as every other data source in this app, and
  the **Live Options Chain panel** (below) degrades to an explicit "n/a, token not configured" message rather than
  breaking the rest of the tab.
- The token is read server-side only (`process.env.MARKETDATA_TOKEN`) and sent as an `Authorization: Bearer`
  header to MarketData.app — it never reaches the browser, and error responses are sanitized to a small fixed set
  of messages so an unexpected upstream failure can't accidentally echo anything token-adjacent back to the
  client.
- **Live Options Chain panel** (`src/components/OptionsChainPanel.jsx`, `src/lib/optionsChain.js`) — the standalone
  **Options Chain** nav page. Reads the shared, cached chain fetch (see "Choosing an expiration" above) rather than
  fetching its own, so it shows whichever expiration the days-out picker has selected and switching expirations or
  pages never re-fetches. The chain is fetched only while an Options-family page is open (a real API call against a
  paid token, unlike everything else that loads with the Terminal tab), pre-filtered server-side by the shared
  open-interest floor. Shows:
  - **ATM IV** — the average implied volatility of the call and put at the strike nearest the current price.
  - **Expected Move** — price × ATM IV × √(DTE/365), a real one-sigma expected range from actual implied
    volatility, distinct from (and more principled than) the ATR-based strike band in the Options Lean panel,
    which keeps using that since it works even without a MarketData.app token.
  - **A full strike table** for the selected expiration, toggled between calls and puts, each row showing strike,
    breakeven, distance-to-breakeven, **PoP %**, IV, open interest, and ask, with the current share price marked
    inline. (Probability of profit shares the Black-Scholes model documented under Options > Analytics above.)
  - This is display-only — it does **not** feed back into Options Lean's Direction/Conviction score, which
    remains the same two-leg (technicals + financials) blend documented above. Real IV/EM/liquidity are shown
    alongside the heuristic, not merged into it, so the score keeps working identically for anyone without a
    MarketData.app token.
- Example — SPY, 30 DTE, both calls and puts, 20 closest ATM strikes, min open interest 500, min volume 100:
  ```js
  // server-side, e.g. from another server/ module
  import { getOptionsChain } from './marketdata.js';
  const { contracts } = await getOptionsChain({
    underlying: 'SPY',
    dte: 30,
    strikeLimit: 20,
    minOpenInterest: 500,
    minVolume: 100,
  });
  ```
  ```bash
  curl "http://localhost:8787/api/options/chain/SPY?dte=30&strikeLimit=20&minOpenInterest=500&minVolume=100"
  ```

## Screener &amp; Trends tabs

- **Screener**: maintain a watchlist (persisted to `localStorage` under `tt_watchlist_v1`), then
  "Scan Watchlist" to fetch quote/fundamentals/valuation/technicals for every ticker in it and
  rank them by the same Composite Score used in the Terminal tab. Filter by market-cap band or
  minimum grade, sort by clicking a column header, click a row to open it in the Terminal tab.
  Results paginate at 50/page once the watchlist gets large.
- Build the watchlist by adding one ticker at a time, pasting a list (comma/space/newline
  separated), adding all of the S&P 500 (`src/data/sp500.js`, 503 constituents with GICS sector,
  sourced from a maintained public dataset — a point-in-time snapshot, not a live feed), adding all
  of the broader-coverage list, or loading any list from the **Lists** tab (see below). "Save as
  List" saves the current watchlist as a new custom list, reusable later.
- "Analyze" (next to the "Custom List" dropdown) pulls a saved custom list straight into the
  watchlist and immediately scans whatever in it is new or stale, without a separate "Scan
  Watchlist" click. The "Any List" filter next to Market Cap/Grade narrows the table to just one
  custom list's tickers without removing anything else from the watchlist underneath it.
- There's no free, reliable "Fortune 1000" data source (it's a paywalled/licensed list), so that's
  not included. "Top N by sector" is scoped to S&P 500 constituents in that sector rather than a
  true market-cap-ranked top 100 across the whole market — S&P 500 sectors top out at ~81 names
  (Industrials), so within that universe "top 100" is just "all of them." Same issue rules out a
  free "Russell 1000" list — it's FTSE Russell's licensed data, not something a free feed exposes.
- A **"Data depth"** line above the table shows how many watchlist tickers have a full Composite
  Score vs. how many are price-only (a live quote and market cap, but no fundamentals — mostly
  broader-coverage names from the Google Sheet, or anything not yet scanned). The Grade cell for a
  price-only row reads "price only" instead of a bare "n/a" so it's clear the ticker was never
  scored rather than scored and dropped. A "Fully scored only" filter hides price-only rows
  entirely when you just want ranked names.
- Any ticker already in your **Portfolio** gets a `HELD` badge next to its symbol, showing its
  share of your portfolio's cost basis (color-coded once it crosses the concentration thresholds
  described in the Portfolio section below) — screening for new ideas shouldn't require separately
  remembering what you're already holding, and how heavily.

## Lists tab

Browsing/bulk-add controls live here instead of cluttering the Screener toolbar:

- **S&P 500 sectors** and the **broader-coverage batches** (see below), each with a scrollable
  ticker/name table and a one-click "Add to Watchlist."
- **Your custom lists** (`localStorage` under `tt_custom_lists_v1`): create a named list (e.g.
  "Nuclear", "Robotics"), bulk-paste tickers into it, remove tickers, rename, or delete. Three ways
  to add a ticker to a custom list without leaving whatever tab you're on: the **"+ List"** button
  next to the loaded ticker in the Terminal header, the **"+ List"** button on any Screener row, or
  typing/pasting directly into a list from this tab. "Save as List" in the Screener toolbar saves
  the whole current watchlist as a new custom list in one step.
- Every ticker row across all three sections opens that ticker in the Terminal tab on click.
- Every real network call funnels through one of two shared rate limiters
  (`src/lib/rateLimiter.js`): 55/min for Finnhub (headroom under its 60/min free-tier cap) and a
  conservative 30/min for the Yahoo candle proxy (unofficial endpoint, no published limit). A full
  503-ticker S&P 500 scan takes on the order of 25-30 minutes as a result, but that cost is paid
  once: results (and the timestamp of when each ticker was scanned) are persisted to `localStorage`
  under `tt_screener_results_v1` as they come in, and both the Screener and Trends tabs stay
  mounted permanently once visited (hidden via CSS on tab switch, not unmounted), so a page reload
  or navigating to another tab mid-scan doesn't lose progress. "Scan Watchlist" is incremental by
  default — it only re-fetches tickers that are new or scanned more than 24h ago (hover a Grade
  cell to see when it was last scanned); "Rescan All" forces a full refresh regardless of age.
- **Trends**: shows each watchlist ticker's current grade vs. its previous one, with the score
  delta and an ▲/▼ direction. Grade history is recorded client-side (`tt_grade_history_v1`) once
  per ticker per day — either from a manual Screener scan, or from the background scan below.
- "Real-time": the Terminal tab's price is now genuinely real-time, not just display-refreshed —
  see "Ticker tape" above for how (`src/lib/liveQuotes.js`, the same shared free-tier Finnhub
  WebSocket). A green "● LIVE" badge appears next to the price once the first trade tick arrives;
  until then (or if the loaded ticker never trades, or the WebSocket can't connect) it shows the
  last REST-fetched quote instead, same as before.

## Background scan (GitHub Actions)

Two scheduled workflows keep the S&P 500 scanned even when nobody has the app open:

- **`.github/workflows/daily-scan.yml`** — once a day (~8am ET, weekdays), computes the full
  Composite Score for every S&P 500 constituent via `scripts/scan.mjs --mode=full`.
- **`.github/workflows/price-ping.yml`** — every 30 minutes during trading hours, refreshes just a
  quote per ticker via `--mode=price-only` (cheap — fundamentals/technicals don't move intraday,
  so only price is worth this frequency).

Both publish their output (`data/screener-cache.json` / `data/price-cache.json`) to a dedicated
**`cache-data`** branch — deliberately *not* the app's deploy branch, so these commits never
trigger a Render redeploy. The running server's `/api/screener-cache` and `/api/price-cache`
routes fetch that branch's latest content live on each request (with a short in-memory cache), and
the Screener tab merges it in automatically on load — a background result only overrides local
data if it's actually newer, so this is safe alongside manual scans.

**One-time setup** (nothing here happens automatically — you have to do this once):

1. Repo → Settings → Secrets and variables → Actions:
   - **Secret** `FINNHUB_API_KEY` — same key you use in the app itself, no need for a separate one.
   - **Secret** `FRED_API_KEY` (optional) — only needed if you want the Macro sub-score included in
     the background-computed grades.
   - **Variable** `DEPLOYED_URL` — your Render URL (e.g. `https://ticker-terminal.onrender.com`),
     used by the daily scan to reach `/api/candles` and `/api/macro` for technicals/macro data.
2. The repo needs to be **public** for this to run on GitHub's free tier without cost — Actions
   minutes are unlimited for public repos but capped at 2,000/month for private ones, and the
   30-minute price ping alone would blow past that cap on a private repo. Settings → scroll to
   "Danger Zone" → Change visibility. (No secrets or personal data live in the repo either way —
   API keys are GitHub Actions secrets, not committed files, and your portfolio/watchlist never
   leave your browser's `localStorage`.)
3. That's it — the workflows pick up the schedule automatically. Use the "Run workflow" button
   under the Actions tab to trigger either one manually the first time, rather than waiting for the
   schedule.

Known limitation: `raw.githubusercontent.com` has its own CDN caching layer independent of this
app's — a push can take a few minutes to actually show up even though the commit itself succeeds
immediately. Not a bug, just propagation lag; irrelevant at daily/30-min cadence.

### Broader coverage beyond the S&P 500 (Google Sheets)

The daily scan also merges in NASDAQ/NYSE tickers beyond the S&P 500 — junk securities
(rights/warrants/units) filtered out, sorted by market cap into batches of ~500 — sourced from a
published Google Sheet using live `GOOGLEFINANCE()` formulas (`src/data/broadSheets.js` lists the
published CSV URLs; `src/data/broadTickers.js` has the client-side ticker/name list for the
Screener's "Add Batch" / "Add All Broad List" buttons).

This is deliberately a **secondary, lower-fidelity source**: it provides live price, change %,
market cap, and 52-week range, but never a Composite Score — that needs fundamentals
(margins, growth, ROE) that Sheets doesn't reliably provide, so Grade/Quality/Value/Momentum
always read "n/a" for these tickers, same as any other missing-data case. Only Finnhub-covered
S&P 500 names get a full grade. Market cap for ADRs (foreign-primary-listed tickers trading in the
US, e.g. TSM, ASML, HSBC) is a known soft spot for automated feeds generally, not just this one —
`GOOGLEFINANCE`'s `marketcap` attribute has been observed returning a figure in the wrong
currency/unit for these names (e.g. TSM read as ~$60T). `scripts/scan.mjs` nulls out any Sheets
market cap above $10T (no real company has approached that as of 2026) rather than display a
nonsensical number, but treat that column as informational for ADRs generally, not authoritative.

To extend coverage further: publish another Sheet tab (File → Share → Publish to web → CSV, for
that specific tab) and add a `{ name, url }` entry to `BROAD_SHEETS` in `src/data/broadSheets.js`
— no other code changes needed, the next daily scan picks it up automatically. Verified via a
throwaway GitHub Actions run against 1,000 real tickers across 2 tabs before committing to the
full ~4,300-ticker build-out: fetches complete in under a second per tab, with a healthy (<1%)
rate of `#N/A` cells from thin/newly-listed names, no signs of throttling.

## Portfolio

- Its own tab (previously embedded at the bottom of the Terminal tab). Manual entry only (shares,
  calls, puts). Persisted to `localStorage` under `tt_portfolio_v1`.
- Click a row to edit inline; delete asks for confirmation first.
- Export / Import JSON buttons make the data portable.
- Option rows show the underlying's live price for reference; live option marks are out of scope
  for v1, so option P&L cells read "underlying ref" and are excluded from the portfolio totals.
  Breakeven and days-to-expiration are shown per option row.
- A **"% of Port"** column shows each position's share of total cost basis (not live market value —
  cost basis stays computable even when a quote is missing or rate-limited, so the read never
  silently drops rows). Crossing 20% turns the cell amber, 35% turns it red
  (`CONCENTRATION_WARN_PCT`/`CONCENTRATION_HIGH_PCT` in `src/lib/portfolio.js`, conventional rules
  of thumb, not derived from anything). A summary line lists every flagged ticker. This is a flag,
  not a recommendation — a deliberate concentrated bet is a legitimate strategy the app has no way
  to distinguish from an accidental one, so it surfaces the fact and leaves the judgment to you.
  There's still no sector- or correlation-level concentration check (e.g. five different tickers
  that are all the same trade), only single-ticker.

## Recently viewed

- A row of clickable ticker chips at the top of the Terminal tab (`src/lib/recentlyViewed.js`,
  `localStorage` under `tt_recently_viewed_v1`) — the last 10 tickers you've loaded, most recent
  first, deduped (re-viewing one moves it to the front instead of appearing twice). The currently
  loaded ticker is highlighted amber. Click any chip to jump straight back to it.

## Compare

- A dedicated tab for side-by-side comparison of up to 5 tickers (`src/lib/compareList.js`,
  `localStorage` under `tt_compare_tickers_v1`) — Price, Chg %, Market Cap, Grade,
  Quality/Value/Momentum, P/E, P/S, PEG, Rev Growth, Net Margin, and ROE, one column per ticker.
  Add tickers from the Compare tab's own input, or use the "+ Compare" button next to any loaded
  ticker in the Terminal header for a one-click add. Click a column's ticker to open it in the
  Terminal tab; click ✕ to remove it from the comparison.
