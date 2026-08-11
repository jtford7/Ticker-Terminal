// Shared fetch defaults -- every consumer of the chain (Chain, Volatility,
// Opportunities, Strategies pages) should request the same liquidity floor
// and strike window so they can share one fetch per symbol/DTE instead of
// each hitting the metered MarketData.app endpoint separately.
export const DEFAULT_MIN_OPEN_INTEREST = 100;
export const DEFAULT_MIN_VOLUME = 10;
export const STRIKE_LIMIT = 20;

// Client-side fetch wrapper for GET /api/options/chain/:underlying
// (server/marketdata.js) -- real options-chain data (strikes, bid/ask,
// volume, open interest, IV, greeks) from MarketData.app, unlike every
// other Options Lean number in this app, which is a heuristic built from
// stock-market data. Requires the server's MARKETDATA_TOKEN to be
// configured; degrades to a thrown error (never a fabricated chain) if it
// isn't, same "n/a over a guess" convention as the rest of this app.

export async function fetchOptionsChain(symbol, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();

  const res = await fetch(`/api/options/chain/${encodeURIComponent(symbol)}${qs ? `?${qs}` : ''}`);
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error === 'server_misconfigured' ? 'options_chain_unconfigured' : `options_chain_http_${res.status}`);
  }
  return json;
}

// Turns the terse error codes fetchOptionsChain()/server errors surface
// into something a user can actually act on, instead of a bare HTTP status.
export function describeChainError(error) {
  if (!error) return null;
  if (error === 'options_chain_unconfigured') {
    return "MARKETDATA_TOKEN isn't configured on the server";
  }
  const httpMatch = /^options_chain_http_(\d+)$/.exec(error);
  if (httpMatch) {
    const status = httpMatch[1];
    if (['502', '503', '504'].includes(status)) {
      return `MarketData.app returned HTTP ${status} -- usually a transient issue on their end, try again shortly`;
    }
    if (['401', '403'].includes(status)) {
      return `MarketData.app rejected the request (HTTP ${status}) -- check that MARKETDATA_TOKEN is set and still valid`;
    }
    if (status === '429') {
      return 'MarketData.app rate limit hit (HTTP 429) -- try again shortly';
    }
    return `MarketData.app returned HTTP ${status}`;
  }
  return error;
}

// Average of the nearest call and put IV at the strike closest to the
// current price -- MarketData.app doesn't return a single "ATM IV" field,
// so this approximates it from the chain itself.
export function computeAtmIv(contracts, price) {
  if (!Array.isArray(contracts) || contracts.length === 0 || price == null) return null;
  let nearestStrike = null;
  let nearestDist = Infinity;
  for (const c of contracts) {
    if (c.strike == null) continue;
    const dist = Math.abs(c.strike - price);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestStrike = c.strike;
    }
  }
  if (nearestStrike == null) return null;
  const atStrike = contracts.filter((c) => c.strike === nearestStrike && c.iv != null);
  if (atStrike.length === 0) return null;
  return atStrike.reduce((sum, c) => sum + c.iv, 0) / atStrike.length;
}

// One-sigma expected move over `dte` days: price * IV * sqrt(dte/365).
// IV is a decimal (e.g. 0.15 for 15%), as returned by MarketData.app.
export function computeExpectedMove(price, iv, dte) {
  if (price == null || iv == null || dte == null || dte <= 0) return null;
  return price * iv * Math.sqrt(dte / 365);
}

// Picks the handful of contracts closest to the suggested strike (price
// skewed by half the expected move, in the lean's direction) on the
// relevant side -- 'call'/'put' for a directional lean, both sides for
// neutral. Contracts are assumed pre-filtered for liquidity server-side
// (minOpenInterest/minVolume query params), so this only sorts/selects.
export function selectCandidateContracts(contracts, { bias, price, expectedMove, count = 6 }) {
  if (!Array.isArray(contracts) || contracts.length === 0 || price == null) return [];

  const side = bias === 'CALL' ? 'call' : bias === 'PUT' ? 'put' : null;
  const skew = expectedMove != null ? expectedMove * 0.5 : 0;
  const targetStrike = bias === 'CALL' ? price + skew : bias === 'PUT' ? price - skew : price;

  return contracts
    .filter((c) => (side ? c.side === side : true) && c.strike != null)
    .sort((a, b) => Math.abs(a.strike - targetStrike) - Math.abs(b.strike - targetStrike))
    .slice(0, count)
    .sort((a, b) => a.strike - b.strike);
}
