# Ticker Terminal

Single-page stock research dashboard in a Bloomberg-terminal aesthetic. Enter a ticker to see
fundamentals, valuation, technicals, and catalysts; track manually-entered holdings in the
Portfolio panel.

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

## Composite Score

- Below the header, a full-width panel blends four heuristic sub-scores (0-100) into a single
  weighted letter grade (A+ to F): **Quality** (revenue growth, margins, ROE, debt/equity),
  **Value** (P/E and P/S vs their own 5Y average, PEG, P/FCF), **Momentum** (trend verdict, RS vs
  SPY, position vs 50D/200D MAs), and **Macro** (Fed funds rate trend, CPI vs the ~2% target,
  unemployment trend, 10Y-2Y yield curve — market-wide, not stock-specific, and only shown if a
  FRED key is set).
- Every score is a documented linear formula, shown on hover (see `src/lib/scoring.js` and
  `src/lib/macroScore.js`) — these are judgment-call heuristics built from data already in the
  app, not a validated quantitative model. Missing inputs (e.g. a company with no 5Y valuation
  history, or no FRED key) are excluded and the remaining ones re-weighted rather than failing.
- A negative P/E, P/FCF, EV/EBITDA, or EPS growth rate makes the corresponding figure "NM" (not
  meaningful) rather than a misleading ratio — same principle applied in the Valuation panel.
- Informational only, same as the Technicals trend verdict — it never renders buy/sell
  instructions.

## Portfolio

- Manual entry only (shares, calls, puts). Persisted to `localStorage` under `tt_portfolio_v1`.
- Click a row to edit inline; delete asks for confirmation first.
- Export / Import JSON buttons make the data portable.
- Option rows show the underlying's live price for reference; live option marks are out of scope
  for v1, so option P&L cells read "underlying ref" and are excluded from the portfolio totals.
  Breakeven and days-to-expiration are shown per option row.
