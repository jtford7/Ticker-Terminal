// Runtime-agnostic /api/* handler, written against the web-standard
// Request/Response/fetch APIs so the exact same code runs in both:
//   - server/server.js (Express on Node 18+, used by Render / Fly / local dev)
//   - worker/index.js  (Cloudflare Workers)
//
// `env` is a plain object of configuration values -- process.env on Node,
// the Worker's `env` bindings on Cloudflare. Only string vars are read:
// MARKETDATA_TOKEN, SEC_EDGAR_CONTACT, GITHUB_DATA_OWNER, GITHUB_DATA_REPO,
// GITHUB_DATA_BRANCH.
//
// In-memory caches below are module-level: one per Node process, or one per
// Worker isolate on Cloudflare (best-effort there -- isolates come and go,
// which only costs an extra upstream fetch).
import { getOptionsChain } from './marketdata.js';

const RANGE_WHITELIST = new Set(['1mo', '3mo', '6mo', '1y', '2y', '5y']);
const SYMBOL_RE = /^[A-Za-z0-9.\-^]{1,15}$/;

function json(body, status = 200, { noStore = false } = {}) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (noStore) headers['Cache-Control'] = 'no-store';
  return new Response(JSON.stringify(body), { status, headers });
}

// ---------------------------------------------------------------------------
// GET /api/candles -- Yahoo chart proxy
// ---------------------------------------------------------------------------
async function handleCandles(q) {
  const symbol = String(q.get('symbol') || '').toUpperCase();
  const range = RANGE_WHITELIST.has(q.get('range')) ? q.get('range') : '1y';

  if (!SYMBOL_RE.test(symbol)) {
    return json({ error: 'invalid_symbol' }, 400);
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
      return json({ error: 'upstream_error', status: upstream.status }, 502);
    }

    const data = await upstream.json();
    const result = data?.chart?.result?.[0];

    if (!result) {
      return json({ error: 'no_data' }, 502);
    }

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};

    return json(
      {
        symbol,
        range,
        timestamps,
        closes: quote.close || [],
        highs: quote.high || [],
        lows: quote.low || [],
        volumes: quote.volume || [],
        opens: quote.open || [],
      },
      200,
      { noStore: true }
    );
  } catch (err) {
    return json({ error: 'proxy_failure', message: String(err?.message || err) }, 502);
  }
}

// ---------------------------------------------------------------------------
// GET /api/options/chain/:underlying -- MarketData.app proxy
//
// The token can come from either end: this deployment's own MARKETDATA_TOKEN
// (site-wide, shared across every visitor), or a per-request `marketDataKey`
// the browser sends (stored in that visitor's own localStorage, same
// bring-your-own-key pattern as the FRED key below) -- the latter takes
// priority when present. Relayed only, never persisted server-side. Without
// either, this route is inert (returns 500).
// ---------------------------------------------------------------------------
const OPTIONS_SIDE_WHITELIST = new Set(['call', 'put']);
const OPTIONS_RANGE_WHITELIST = new Set(['itm', 'otm', 'all']);
const OPTIONS_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MARKETDATA_KEY_RE = /^[A-Za-z0-9._-]{10,128}$/;

function optionalBool(value) {
  return value === null ? undefined : value === 'true';
}
function optional(value) {
  return value === null ? undefined : value;
}

async function handleOptionsChain(underlyingParam, q, env) {
  const underlying = String(underlyingParam || '').toUpperCase();
  if (!SYMBOL_RE.test(underlying)) {
    return json({ error: 'invalid_symbol' }, 400);
  }

  const side = optional(q.get('side'));
  const range = optional(q.get('range'));
  const date = optional(q.get('date'));
  const marketDataKey = optional(q.get('marketDataKey'));

  if (side !== undefined && !OPTIONS_SIDE_WHITELIST.has(side)) {
    return json({ error: 'invalid_side' }, 400);
  }
  if (range !== undefined && !OPTIONS_RANGE_WHITELIST.has(range)) {
    return json({ error: 'invalid_range' }, 400);
  }
  if (date !== undefined && !OPTIONS_DATE_RE.test(date)) {
    return json({ error: 'invalid_date' }, 400);
  }
  if (marketDataKey !== undefined && !MARKETDATA_KEY_RE.test(marketDataKey)) {
    return json({ error: 'invalid_marketdata_key' }, 400);
  }

  try {
    const { raw, contracts } = await getOptionsChain({
      underlying,
      dte: optional(q.get('dte')),
      expiration: optional(q.get('expiration')),
      side,
      range,
      strike: optional(q.get('strike')),
      delta: optional(q.get('delta')),
      weekly: optionalBool(q.get('weekly')),
      monthly: optionalBool(q.get('monthly')),
      quarterly: optionalBool(q.get('quarterly')),
      minOpenInterest: optional(q.get('minOpenInterest')),
      minVolume: optional(q.get('minVolume')),
      maxBidAskSpreadPct: optional(q.get('maxBidAskSpreadPct')),
      strikeLimit: optional(q.get('strikeLimit')),
      date,
      token: marketDataKey || env.MARKETDATA_TOKEN,
    });
    return json({ underlying, raw, contracts }, 200, { noStore: true });
  } catch (err) {
    // Sanitized, known error messages only -- never relay a raw caught
    // error here (unlike the other proxies), since this is the one route
    // whose request carries a token and we don't want an unexpected error
    // shape to end up echoing anything token-adjacent.
    const message = String(err?.message || '');
    if (message === 'MARKETDATA_TOKEN is not configured') {
      return json({ error: 'server_misconfigured' }, 500);
    }
    if (message === 'invalid_underlying') {
      return json({ error: 'invalid_symbol' }, 400);
    }
    if (message.startsWith('marketdata_http_')) {
      return json({ error: 'upstream_error', status: message.replace('marketdata_http_', '') }, 502);
    }
    if (message.startsWith('marketdata_error:')) {
      return json({ error: 'upstream_error', message: message.replace('marketdata_error: ', '') }, 502);
    }
    return json({ error: 'proxy_failure' }, 502);
  }
}

// ---------------------------------------------------------------------------
// GET /api/macro -- FRED proxy (FRED sends no CORS headers). The FRED key is
// supplied per-request by the client and only relayed. Fixed, hardcoded
// series list (not client-controlled) so this can't become an open relay.
// ---------------------------------------------------------------------------
const MACRO_SERIES = {
  fedFunds: 'FEDFUNDS', // effective federal funds rate, %
  cpi: 'CPIAUCSL', // CPI index (not seasonally adjusted rate) -- YoY computed client-side
  unemployment: 'UNRATE', // unemployment rate, %
  yieldCurve: 'T10Y2Y', // 10Y-2Y treasury yield spread, pp
  treasury10y: 'DGS10', // 10-year treasury constant maturity rate, %
};
const FRED_KEY_RE = /^[A-Za-z0-9]{10,64}$/;

async function handleMacro(q) {
  const apiKey = String(q.get('apiKey') || '');
  if (!FRED_KEY_RE.test(apiKey)) {
    return json({ error: 'invalid_api_key' }, 400);
  }

  const results = await Promise.all(
    Object.entries(MACRO_SERIES).map(async ([label, seriesId]) => {
      try {
        const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${seriesId}&api_key=${encodeURIComponent(
          apiKey
        )}&file_type=json&sort_order=desc&limit=14`;
        const upstream = await fetch(url);
        if (!upstream.ok) {
          return [label, { error: 'upstream_error', status: upstream.status }];
        }
        const data = await upstream.json();
        const observations = (data.observations || [])
          .map((o) => ({ date: o.date, value: o.value === '.' ? null : Number(o.value) }))
          .filter((o) => o.value != null);
        return [label, { observations }];
      } catch (err) {
        return [label, { error: 'proxy_failure', message: String(err?.message || err) }];
      }
    })
  );

  return json({ series: Object.fromEntries(results) }, 200, { noStore: true });
}

// ---------------------------------------------------------------------------
// GET /api/screener-cache, /api/price-cache
//
// Background scan results (scripts/scan.mjs + .github/workflows) are
// published by GitHub Actions to a dedicated `cache-data` branch, kept
// separate from the deploy branch so those commits never trigger a
// redeploy. Fetched live with a short in-memory cache.
// ---------------------------------------------------------------------------
const BACKGROUND_CACHE_TTL_MS = 60_000;
const backgroundCache = new Map(); // filename -> { value, storedAt }

async function fetchBackgroundData(filename, env) {
  const cached = backgroundCache.get(filename);
  if (cached && Date.now() - cached.storedAt < BACKGROUND_CACHE_TTL_MS) {
    return cached.value;
  }

  const owner = env.GITHUB_DATA_OWNER || 'jtford7';
  const repo = env.GITHUB_DATA_REPO || 'Ticker-Terminal';
  const branch = env.GITHUB_DATA_BRANCH || 'cache-data';
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filename}`;
  const upstream = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
  if (!upstream.ok) {
    throw new Error(`upstream_${upstream.status}`);
  }
  const value = await upstream.json();
  backgroundCache.set(filename, { value, storedAt: Date.now() });
  return value;
}

async function handleBackgroundFile(filename, env) {
  try {
    return json(await fetchBackgroundData(filename, env));
  } catch (err) {
    return json({ error: 'proxy_failure', message: String(err?.message || err) }, 502);
  }
}

// ---------------------------------------------------------------------------
// GET /api/edgar/facts -- SEC EDGAR proxy. Free, no key, but requires a
// descriptive User-Agent (SEC fair-access policy) and sends no CORS headers.
// Set SEC_EDGAR_CONTACT (e.g. "Your Name your@email.com") to identify
// yourself; the default is non-deceptive but anonymous.
// ---------------------------------------------------------------------------
function edgarUserAgent(env) {
  return env.SEC_EDGAR_CONTACT
    ? `TickerTerminal/1.0 (${env.SEC_EDGAR_CONTACT})`
    : 'TickerTerminal/1.0 (personal research tool, no contact configured)';
}

const EDGAR_TAG_CANDIDATES = {
  operatingCashFlow: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax'],
};

const CIK_MAP_TTL_MS = 24 * 60 * 60 * 1000;
const EDGAR_FACTS_TTL_MS = 24 * 60 * 60 * 1000;
let cikMapCache = null; // { value: Map<ticker, cik10>, storedAt }
const edgarFactsCache = new Map(); // ticker -> { value, storedAt }

async function getCikMap(env) {
  if (cikMapCache && Date.now() - cikMapCache.storedAt < CIK_MAP_TTL_MS) {
    return cikMapCache.value;
  }
  const res = await fetch('https://www.sec.gov/files/company_tickers.json', {
    headers: { 'User-Agent': edgarUserAgent(env) },
  });
  if (!res.ok) throw new Error(`cik_map_http_${res.status}`);
  const data = await res.json();
  const map = new Map();
  for (const entry of Object.values(data)) {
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

async function handleEdgarFacts(q, env) {
  const ticker = String(q.get('ticker') || '').toUpperCase();
  if (!SYMBOL_RE.test(ticker)) {
    return json({ error: 'invalid_symbol' }, 400);
  }

  const cached = edgarFactsCache.get(ticker);
  if (cached && Date.now() - cached.storedAt < EDGAR_FACTS_TTL_MS) {
    return json(cached.value);
  }

  try {
    const cikMap = await getCikMap(env);
    const cik = cikMap.get(ticker);
    if (!cik) {
      const result = { ticker, error: 'not_a_sec_filer' };
      edgarFactsCache.set(ticker, { value: result, storedAt: Date.now() });
      return json(result);
    }

    const upstream = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, {
      headers: { 'User-Agent': edgarUserAgent(env) },
    });
    if (!upstream.ok) {
      return json({ error: 'upstream_error', status: upstream.status }, 502);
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
    return json(result, 200, { noStore: true });
  } catch (err) {
    return json({ error: 'proxy_failure', message: String(err?.message || err) }, 502);
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
const OPTIONS_CHAIN_RE = /^\/api\/options\/chain\/([^/]+)\/?$/;

/**
 * Handles a single /api/* request. Returns a Response, or null if the path
 * isn't an API route this handler knows (caller decides what to do then).
 *
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 * @returns {Promise<Response | null>}
 */
export async function handleApiRequest(request, env = {}) {
  const url = new URL(request.url);
  const path = url.pathname;
  const q = url.searchParams;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return path.startsWith('/api/') ? json({ error: 'method_not_allowed' }, 405) : null;
  }

  if (path === '/api/candles') return handleCandles(q);
  if (path === '/api/macro') return handleMacro(q);
  if (path === '/api/screener-cache') return handleBackgroundFile('screener-cache.json', env);
  if (path === '/api/price-cache') return handleBackgroundFile('price-cache.json', env);
  if (path === '/api/edgar/facts') return handleEdgarFacts(q, env);

  const chainMatch = path.match(OPTIONS_CHAIN_RE);
  if (chainMatch) {
    let underlying;
    try {
      underlying = decodeURIComponent(chainMatch[1]);
    } catch {
      return json({ error: 'invalid_symbol' }, 400);
    }
    return handleOptionsChain(underlying, q, env);
  }

  return null;
}
