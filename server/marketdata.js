// MarketData.app options-chain integration -- server-side only. This file is
// only ever imported by server/api.js (run by the Node server or the
// Cloudflare Worker, never part of the Vite client bundle), so the token it reads never ships to the
// browser. Never log the raw upstream response or the request URL (which
// carries the token as a query param, see getOptionsChain below) -- only
// the sanitized Error messages thrown below should surface upward.

const MARKETDATA_CHAIN_URL = 'https://api.marketdata.app/v1/options/chain';

// Same ticker-format convention as SYMBOL_RE in server.js.
const TICKER_RE = /^[A-Za-z0-9.\-^]{1,15}$/;

// Passed straight through as query params, using MarketData.app's own names
// for this endpoint.
const PASSTHROUGH_PARAMS = [
  'dte',
  'expiration',
  'side',
  'range',
  'strike',
  'delta',
  'minOpenInterest',
  'minVolume',
  'maxBidAskSpreadPct',
  'strikeLimit',
  'date',
];
const BOOLEAN_PARAMS = ['weekly', 'monthly', 'quarterly'];

function buildQueryString(params) {
  const qs = new URLSearchParams();
  for (const key of PASSTHROUGH_PARAMS) {
    const value = params[key];
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value));
  }
  for (const key of BOOLEAN_PARAMS) {
    const value = params[key];
    if (value !== undefined && value !== null && value !== '') qs.set(key, value ? 'true' : 'false');
  }
  return qs.toString();
}

// MarketData.app returns one object with parallel arrays (index i across
// every array describes one contract) rather than an array of per-contract
// objects. This reshapes that into one object per contract, which is what
// most callers actually want -- the raw response is still returned
// alongside it for anything not covered by CONTRACT_FIELDS.
const CONTRACT_FIELDS = [
  'optionSymbol',
  'expiration',
  'side',
  'strike',
  'dte',
  'bid',
  'mid',
  'ask',
  'last',
  'volume',
  'openInterest',
  'iv',
  'delta',
  'gamma',
  'theta',
  'vega',
  'inTheMoney',
  'underlyingPrice',
];

function normalizeContracts(raw) {
  const length = Array.isArray(raw?.optionSymbol) ? raw.optionSymbol.length : 0;
  const contracts = [];
  for (let i = 0; i < length; i++) {
    const contract = {};
    for (const field of CONTRACT_FIELDS) {
      contract[field] = Array.isArray(raw?.[field]) ? raw[field][i] ?? null : null;
    }
    contracts.push(contract);
  }
  return contracts;
}

/**
 * Fetches an options chain from MarketData.app (GET /v1/options/chain/{underlying}/).
 *
 * @param {object} params
 * @param {string} params.underlying - required, e.g. "SPY"
 * @param {number|string} [params.dte] - days to expiration filter
 * @param {string} [params.expiration] - specific expiration date (YYYY-MM-DD)
 * @param {'call'|'put'} [params.side]
 * @param {string} [params.range] - e.g. "itm", "otm", "all"
 * @param {number|string} [params.strike]
 * @param {number|string} [params.delta]
 * @param {boolean} [params.weekly]
 * @param {boolean} [params.monthly]
 * @param {boolean} [params.quarterly]
 * @param {number|string} [params.minOpenInterest]
 * @param {number|string} [params.minVolume]
 * @param {number|string} [params.maxBidAskSpreadPct]
 * @param {number|string} [params.strikeLimit] - caps the number of strikes returned, centered near the money
 * @param {string} [params.date] - YYYY-MM-DD, requests a historical end-of-day chain instead of the live one
 * @param {string} [params.token] - per-request MarketData.app token supplied by the browser (see
 *   server.js's /api/options/chain route), used instead of the server's own MARKETDATA_TOKEN when
 *   present -- lets a visitor bring their own key rather than requiring the site owner to configure one.
 * @returns {Promise<{raw: object, contracts: Array<object>}>}
 *
 * @example
 * // SPY, 30 DTE, both calls and puts, 20 closest ATM strikes,
 * // minimum open interest 500, minimum volume 100.
 * const { contracts } = await getOptionsChain({
 *   underlying: 'SPY',
 *   dte: 30,
 *   strikeLimit: 20,
 *   minOpenInterest: 500,
 *   minVolume: 100,
 * });
 */
export async function getOptionsChain(params = {}) {
  // `process` doesn't exist on Cloudflare Workers -- there the caller
  // (server/api.js) always passes the Worker's env token in params.token.
  const token =
    params.token || (typeof process !== 'undefined' ? process.env?.MARKETDATA_TOKEN : undefined);
  if (!token) {
    throw new Error('MARKETDATA_TOKEN is not configured');
  }

  const underlying = String(params.underlying || '').toUpperCase();
  if (!TICKER_RE.test(underlying)) {
    throw new Error('invalid_underlying');
  }

  // Token as a query param, not an Authorization header -- confirmed live
  // that MarketData.app's chain endpoint returns a clean 200 for
  // ?token=...&monthly=true hit directly from a browser, while this same
  // request via the Bearer header was consistently 502ing through this
  // proxy. Their docs describe both as supported, but empirically only the
  // query param actually works for this endpoint.
  const query = buildQueryString(params);
  const qs = new URLSearchParams(query);
  qs.set('token', token);
  const url = `${MARKETDATA_CHAIN_URL}/${encodeURIComponent(underlying)}/?${qs.toString()}`;

  const upstream = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!upstream.ok) {
    // Logged server-side only (never sent to the client, which only ever
    // sees the sanitized `marketdata_http_${status}` below) so the real
    // upstream error text -- rate limit detail, plan restriction, etc. --
    // is visible in the server's own logs (e.g. Render's dashboard) for
    // debugging, without risking the token leaking into a client response.
    const bodyText = await upstream.text().catch(() => '');
    console.error(`[marketdata] ${upstream.status} for ${underlying}: ${bodyText.slice(0, 500)}`);
    throw new Error(`marketdata_http_${upstream.status}`);
  }

  const json = await upstream.json();
  if (json?.s !== 'ok') {
    // MarketData.app's own error payloads use `errmsg` -- safe to surface,
    // it's upstream-authored text, never anything derived from our token.
    throw new Error(`marketdata_error: ${json?.errmsg || json?.s || 'unknown'}`);
  }

  return { raw: json, contracts: normalizeContracts(json) };
}
