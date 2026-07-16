import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
const GITHUB_REPO_NAME = process.env.GITHUB_DATA_REPO || 'Stock-Terminal';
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
