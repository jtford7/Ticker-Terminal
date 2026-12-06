# Ticker Terminal

Stock research dashboard with a terminal layout. Look up a ticker for price, fundamentals, valuation, technicals, news, and options, or screen a watchlist of S&P 500 names.

**Live:** https://ticker-terminal.onrender.com

The Render deployment is this branch. A local production build emits the same `index-DrYJnj_c.js` and `index-BL0CNald.css` the live site serves. Render’s free instance sleeps after idle time; the first request after that can take about a minute.

## What it does

Pages in the left sidebar:

- **Overview** — price chart, snapshot, 52-week range, macro backdrop, and technicals for the loaded ticker.
- **Options Chain** — live options chain when a MarketData.app token is configured (server env, or a key pasted in Settings).
- **Valuation** — fundamentals (with an SEC EDGAR fallback for cash-flow fields), valuation multiples, peer comparison, and a simple valuation model.
- **Earnings** and **News**.
- **Options** — Volatility, Opportunities, and Strategies, plus an options-lean score and a history of leans you have actually viewed.
- **Portfolio** — holdings you type in yourself. Stored in this browser only.
- **Compare** — up to five tickers, including the same Composite Score grades the Screener uses.
- **Lists**, **Screener**, and **Trends** — personal lists, an S&P 500 screener graded with a Composite Score (Quality, Value, Momentum, and an optional Macro leg), and grade history.

Quotes update from Finnhub. A ticker tape, recently viewed strip, and quick-search chips sit around the pages. Keys `1`–`9` jump between sidebar pages when you are not typing in a field.

Nothing here is a buy or sell recommendation. Scores are heuristics, and missing inputs are dropped rather than treated as zero.

## Tech stack

- React 18 and Vite 5, with hand-written CSS (no component library)
- Express (`server/server.js`) serves the built client and proxies sources that do not send browser CORS headers
- [lightweight-charts](https://github.com/tradingview/lightweight-charts) for the price chart
- Node.js 18 or newer

Data sources:

| Source | How it is used |
| --- | --- |
| Finnhub | Quotes, profile, metrics, earnings, and news. Called from the browser with a key you paste into Settings (`localStorage` only). |
| Yahoo Finance | Daily candles, via `GET /api/candles`. |
| FRED | Optional macro series, via `GET /api/macro`. The key stays in the browser; the server only relays it. |
| SEC EDGAR | Company facts for cash-flow fields, via `GET /api/edgar/facts`. No API key. |
| MarketData.app | Options chain, via `GET /api/options/chain/:underlying`. Token stays on the server unless the visitor supplies their own in Settings. |
| GitHub `cache-data` branch | Daily screener grades and intraday price pings, fetched by `GET /api/screener-cache` and `GET /api/price-cache`. |

`render.yaml` is the Render blueprint (`npm install && npm run build`, then `npm start`). `fly.toml` is an optional Fly.io config (port 8080). GitHub Actions in `.github/workflows/` rebuild the screener and price caches onto the `cache-data` branch so those jobs do not redeploy the site.

## Run locally

There is no dotenv loader. Export variables yourself, or set them in the host dashboard. `.env` is gitignored; `.env.example` lists the same names.

```bash
npm install
npm run dev
```

That starts Express on port 8787 and Vite on port 5173 (Vite proxies `/api` to Express). Open http://localhost:5173, open Settings, and paste a free [Finnhub](https://finnhub.io/register) key. A [FRED](https://fred.stlouisfed.org/docs/api/api_key.html) key is optional (Macro sub-score). A [MarketData.app](https://www.marketdata.app/) key is optional (options chain).

Production mode:

```bash
npm run build
npm start
```

`npm start` listens on `$PORT`, default **8787**.

Server environment variables (placeholders only):

```bash
PORT=8787
MARKETDATA_TOKEN=your_token_here
SEC_EDGAR_CONTACT=Your Name your@email.com
GITHUB_DATA_OWNER=your_github_user
GITHUB_DATA_REPO=Ticker-Terminal
GITHUB_DATA_BRANCH=cache-data
```

`MARKETDATA_TOKEN` and `SEC_EDGAR_CONTACT` are optional. The GitHub cache variables default to `jtford7` / `Ticker-Terminal` / `cache-data` when unset. `SERVER_PORT` overrides the port Vite proxies to (default 8787).

The daily scan workflows use GitHub Actions secrets `FINNHUB_API_KEY` and `FRED_API_KEY`, and the repository variable `DEPLOYED_URL`. Those are not files in this repo.

## How this was built

The application code was written with Claude, Anthropic’s coding agent. Across the full history, 54 commits are authored by Claude (`noreply@anthropic.com`) on `claude/*` session branches. The repo owner made 13 follow-up commits (the UI redesign, mobile layout, and MarketData.app chain fixes). Scheduled screener and price-cache commits come from `github-actions[bot]` and only update JSON on `cache-data`.
