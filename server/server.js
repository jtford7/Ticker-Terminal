import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getOptionsChain } from './marketdata.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8787;

const RANGE_WHITELIST = new Set(['1mo', '3mo', '6mo', '1y', '2y', '5y']);
const SYMBOL_RE = /^[A-Za-z0-9.\-^]{1,15}$/;

app.get('/api/candles', async (req, res) => {
  const symbol = String(req.query.symbol || '').toUpperCase();
  const range = RANGE_WHITELIST.has(req.query.range) ? req.query.range : '1y';

  if (!SYMBOL_RE.test(symbol)) {
    return res.status(400).json({ error: 'invalid_symbol' });
  }

  try {
    // Yahoo's chart endpoint wants share classes as e.g. "BRK-B", while
    // Finnhub (and this app's own symbol input) use "BRK.B" -- convert only
    // for the Yahoo request; the JSON response still echoes back `symbol`
    // as originally requested so client-side cache keys stay consistent.
    const yahooSymbol = symbol.replace(/\./g, '-');
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?range=${range}&interval=1d`;

    const upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (TickerTerminal/1.0)' },
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'upstream_error', status: upstream.status });
    }

    const json = await upstream.json();
    const result = json?.chart?.result?.[0];

    if (!result) {
      return res.status(502).json({ error: 'no_data' });
    }

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};

    res.set('Cache-Control', 'no-store');
    res.json({
      symbol,
      range,
      timestamps,
      closes: quote.close || [],
      highs: quote.high || [],
      lows: quote.low || [],
      volumes: quote.volume || [],
      opens: quote.open || [],
    });
  } catch (err) {
    res.status(502).json({ error: 'proxy_failure', message: String(err?.message || err) });
  }
});

// MarketData.app options chain -- proxied server-side to keep the request
// shape/validation in one place (server/marketdata.js). The token itself
// can come from either end: this deployment's own MARKETDATA_TOKEN env var
// (site-wide, shared across every visitor), or a per-request `marketDataKey`
// the browser sends (stored in that visitor's own localStorage, same
// bring-your-own-key pattern as the FRED key below) -- the latter takes
// priority when present, same as Finnhub/FRED already work. Relayed only,
// never persisted server-side. Without either, this route is inert (returns
// 500).
const OPTIONS_SIDE_WHITELIST = new Set(['call', 'put']);
const OPTIONS_RANGE_WHITELIST = new Set(['itm', 'otm', 'all']);
const OPTIONS_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MARKETDATA_KEY_RE = /^[A-Za-z0-9._-]{10,128}$/;

app.get('/api/options/chain/:underlying', async (req, res) => {
  const underlying = String(req.params.underlying || '').toUpperCase();
  if (!SYMBOL_RE.test(underlying)) {
    return res.status(400).json({ error: 'invalid_symbol' });
  }

  const {
    dte,
    expiration,
    side,
    range,
    strike,
    delta,
    weekly,
    monthly,
    quarterly,
    minOpenInterest,
    minVolume,
    maxBidAskSpreadPct,
    strikeLimit,
    date,
    marketDataKey,
  } = req.query;

  if (side !== undefined && !OPTIONS_SIDE_WHITELIST.has(side)) {
    return res.status(400).json({ error: 'invalid_side' });
  }
  if (range !== undefined && !OPTIONS_RANGE_WHITELIST.has(range)) {
    return res.status(400).json({ error: 'invalid_range' });
  }
  if (date !== undefined && !OPTIONS_DATE_RE.test(date)) {
    return res.status(400).json({ error: 'invalid_date' });
  }
  if (marketDataKey !== undefined && !MARKETDATA_KEY_RE.test(marketDataKey)) {
    return res.status(400).json({ error: 'invalid_marketdata_key' });
  }

  try {
    const { raw, contracts } = await getOptionsChain({
      underlying,
      dte,
      expiration,
      side,
      range,
      strike,
      delta,
      weekly: weekly === undefined ? undefined : weekly === 'true',
      monthly: monthly === undefined ? undefined : monthly === 'true',
      quarterly: quarterly === undefined ? undefined : quarterly === 'true',
      minOpenInterest,
      minVolume,
      maxBidAskSpreadPct,
      strikeLimit,
      date,
      token: marketDataKey,
    });
    res.set('Cache-Control', 'no-store');
    res.json({ underlying, raw, contracts });
  } catch (err) {
    // Sanitized, known error messages only -- never relay a raw caught
    // error here (unlike the other proxies below), since this is the one
    // route whose request carries a bearer token and we don't want an
    // unexpected error shape to end up echoing anything token-adjacent.
    const message = String(err?.message || '');
    if (message === 'MARKETDATA_TOKEN is not configured') {
      return res.status(500).json({ error: 'server_misconfigured' });
    }
    if (message === 'invalid_underlying') {
      return res.status(400).json({ error: 'invalid_symbol' });
    }
    if (message.startsWith('marketdata_http_')) {
      return res.status(502).json({ error: 'upstream_error', status: message.replace('marketdata_http_', '') });
    }
    if (message.startsWith('marketdata_error:')) {
      return res.status(502).json({ error: 'upstream_error', message: message.replace('marketdata_error: ', '') });
    }
    return res.status(502).json({ error: 'proxy_failure' });
  }
});

// FRED (Federal Reserve Economic Data) doesn't send CORS headers, so this
// proxies it server-side the same way /api/candles proxies Yahoo. The FRED
// key is supplied per-request by the client (stored in the browser's
// localStorage) and never persisted server-side -- only relayed.
//
// Fixed, hardcoded series list (not client-controlled) to keep this proxy
// from becoming an open relay to arbitrary FRED series.
const MACRO_SERIES = {
  fedFunds: 'FEDFUNDS', // effective federal funds rate, %
  cpi: 'CPIAUCSL', // CPI index (not seasonally adjusted rate) -- YoY computed client-side
  unemployment: 'UNRATE', // unemployment rate, %
  yieldCurve: 'T10Y2Y', // 10Y-2Y treasury yield spread, pp
  treasury10y: 'DGS10', // 10-year treasury constant maturity rate, %
  // 3-month T-bill -- the conventional short rate for discounting listed
  // options, used as the risk-free rate in Options > Analytics (see
  // resolveRiskFreeRate() in src/lib/optionsAnalytics.js). Falls back to a
  // hardcoded 4.5% when no FRED key is configured.
  treasury3m: 'DGS3MO', // 3-month treasury constant maturity rate, %
};
const FRED_KEY_RE = /^[A-Za-z0-9]{10,64}$/;

app.get('/api/macro', async (req, res) => {
  const apiKey = String(req.query.apiKey || '');
  if (!FRED_KEY_RE.test(apiKey)) {
    return res.status(400).json({ error: 'invalid_api_key' });
  }

  const entries = Object.entries(MACRO_SERIES);
  const results = await Promise.all(
    entries.map(async ([label, seriesId]) => {
      try {
        const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${seriesId}&api_key=${encodeURIComponent(
          apiKey
        )}&file_type=json&sort_order=desc&limit=14`;
        const upstream = await fetch(url);
        if (!upstream.ok) {
          return [label, { error: 'upstream_error', status: upstream.status }];
        }
        const json = await upstream.json();
        const observations = (json.observations || [])
          .map((o) => ({ date: o.date, value: o.value === '.' ? null : Number(o.value) }))
          .filter((o) => o.value != null);
        return [label, { observations }];
      } catch (err) {
        return [label, { error: 'proxy_failure', message: String(err?.message || err) }];
      }
    })
  );

  res.set('Cache-Control', 'no-store');
  res.json({ series: Object.fromEntries(results) });
});

// Background scan results (see scripts/scan.mjs + .github/workflows) are
// published by GitHub Actions to a dedicated `cache-data` branch, kept
// separate from the app's deploy branch so those commits never trigger a
// Render redeploy. This server just fetches the latest committed JSON live
// on each request (short in-memory cache to avoid hammering GitHub), so
// updates show up without any deploy at all.
const GITHUB_OWNER = process.env.GITHUB_DATA_OWNER || 'jtford7';
const GITHUB_REPO_NAME = process.env.GITHUB_DATA_REPO || 'Ticker-Terminal';
const GITHUB_DATA_BRANCH = process.env.GITHUB_DATA_BRANCH || 'cache-data';
const BACKGROUND_CACHE_TTL_MS = 60_000;
const backgroundCache = new Map(); // filename -> { value, storedAt }

async function fetchBackgroundData(filename) {
  const cached = backgroundCache.get(filename);
  if (cached && Date.now() - cached.storedAt < BACKGROUND_CACHE_TTL_MS) {
    return cached.value;
  }

  const url = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO_NAME}/${GITHUB_DATA_BRANCH}/${filename}`;
  const upstream = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
  if (!upstream.ok) {
    throw new Error(`upstream_${upstream.status}`);
  }
  const json = await upstream.json();
  backgroundCache.set(filename, { value: json, storedAt: Date.now() });
  return json;
}

app.get('/api/screener-cache', async (req, res) => {
  try {
    res.json(await fetchBackgroundData('screener-cache.json'));
  } catch (err) {
    res.status(502).json({ error: 'proxy_failure', message: String(err?.message || err) });
  }
});

app.get('/api/price-cache', async (req, res) => {
  try {
    res.json(await fetchBackgroundData('price-cache.json'));
  } catch (err) {
    res.status(502).json({ error: 'proxy_failure', message: String(err?.message || err) });
  }
});

// SEC EDGAR: free, unlimited, no API key -- but requires a descriptive
// User-Agent (SEC's fair-access policy) and doesn't send CORS headers, so
// this proxies it server-side the same way /api/candles proxies Yahoo.
// Set SEC_EDGAR_CONTACT (e.g. "Your Name your@email.com") to identify
// yourself per SEC's guidance; the default below is non-deceptive but
// anonymous, which SEC's automated access tolerates for light, cached use.
const EDGAR_USER_AGENT = process.env.SEC_EDGAR_CONTACT
  ? `TickerTerminal/1.0 (${process.env.SEC_EDGAR_CONTACT})`
  : 'TickerTerminal/1.0 (personal research tool, no contact configured)';

const EDGAR_TAG_CANDIDATES = {
  operatingCashFlow: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax'],
};

const CIK_MAP_TTL_MS = 24 * 60 * 60 * 1000;
const EDGAR_FACTS_TTL_MS = 24 * 60 * 60 * 1000;
let cikMapCache = null; // { value: Map<ticker, cik10>, storedAt }
const edgarFactsCache = new Map(); // ticker -> { value, storedAt }

async function getCikMap() {
  if (cikMapCache && Date.now() - cikMapCache.storedAt < CIK_MAP_TTL_MS) {
    return cikMapCache.value;
  }
  const res = await fetch('https://www.sec.gov/files/company_tickers.json', {
    headers: { 'User-Agent': EDGAR_USER_AGENT },
  });
  if (!res.ok) throw new Error(`cik_map_http_${res.status}`);
  const json = await res.json();
  const map = new Map();
  for (const entry of Object.values(json)) {
    if (entry?.ticker && entry?.cik_str != null) {
      map.set(String(entry.ticker).toUpperCase(), String(entry.cik_str).padStart(10, '0'));
    }
  }
  cikMapCache = { value: map, storedAt: Date.now() };
  return map;
}

// Picks the most recent standalone-annual (10-K, ~365-day duration) value
// for the first tag (in priority order) that has one. Quarterly 10-Q cash
// flow facts are typically YTD-cumulative, not standalone-quarter, so this
// deliberately only looks at 10-Ks rather than trying to derive a TTM from
// quarters -- annual, clearly labeled as such, beats a wrong TTM.
function pickAnnualFact(facts, tagCandidates) {
  for (const tag of tagCandidates) {
    const entries = facts?.['us-gaap']?.[tag]?.units?.USD;
    if (!Array.isArray(entries)) continue;
    const annual = entries
      .filter((e) => e.form === '10-K' && e.start && e.end)
      .filter((e) => {
        const days = (new Date(e.end) - new Date(e.start)) / (1000 * 60 * 60 * 24);
        return days > 350 && days < 380;
      })
      .sort((a, b) => new Date(b.end) - new Date(a.end));
    if (annual.length > 0) {
      return { val: annual[0].val, end: annual[0].end, fy: annual[0].fy };
    }
  }
  return null;
}

app.get('/api/edgar/facts', async (req, res) => {
  const ticker = String(req.query.ticker || '').toUpperCase();
  if (!SYMBOL_RE.test(ticker)) {
    return res.status(400).json({ error: 'invalid_symbol' });
  }

  const cached = edgarFactsCache.get(ticker);
  if (cached && Date.now() - cached.storedAt < EDGAR_FACTS_TTL_MS) {
    return res.json(cached.value);
  }

  try {
    const cikMap = await getCikMap();
    const cik = cikMap.get(ticker);
    if (!cik) {
      const result = { ticker, error: 'not_a_sec_filer' };
      edgarFactsCache.set(ticker, { value: result, storedAt: Date.now() });
      return res.json(result);
    }

    const upstream = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, {
      headers: { 'User-Agent': EDGAR_USER_AGENT },
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: 'upstream_error', status: upstream.status });
    }
    const facts = await upstream.json();

    const result = {
      ticker,
      cik,
      operatingCashFlow: pickAnnualFact(facts.facts, EDGAR_TAG_CANDIDATES.operatingCashFlow),
      capex: pickAnnualFact(facts.facts, EDGAR_TAG_CANDIDATES.capex),
      revenue: pickAnnualFact(facts.facts, EDGAR_TAG_CANDIDATES.revenue),
    };
    edgarFactsCache.set(ticker, { value: result, storedAt: Date.now() });
    res.set('Cache-Control', 'no-store');
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: 'proxy_failure', message: String(err?.message || err) });
  }
});

// Static hosting for the built client (production).
const distDir = path.join(__dirname, '..', 'dist');
app.use(express.static(distDir));
app.get(/^(?!\/api).*/, (req, res, next) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next();
  });
});

app.listen(PORT, () => {
  console.log(`[ticker-terminal] server listening on :${PORT}`);
});
