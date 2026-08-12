// Shared fetch defaults -- every consumer of the chain (Chain, Volatility,
// Opportunities, Strategies pages) should request the same liquidity floor
// and strike window so they can share one fetch per symbol/DTE instead of
// each hitting the metered MarketData.app endpoint separately.
//
// minVolume is a *daily traded volume* floor, which for a single-expiration
// snapshot only ever reflects that day's trading -- monthly expirations more
// than a few weeks out routinely see zero contracts trade on any given day
// even when they carry real open interest, so a nonzero minVolume here was
// silently dropping every contract (and therefore the whole expiration) for
// anything past the front month. Left at 0 so distant expirations still
// surface; open interest is a steadier liquidity signal and stays filtered.
export const DEFAULT_MIN_OPEN_INTEREST = 25;
export const DEFAULT_MIN_VOLUME = 0;

// MarketData.app's strikeLimit caps the *total* strikes across the entire
// response, not per expiration -- with a dozen-plus monthly expirations in
// play (monthly:true, no dte/from/to bound, so "every" monthly cycle the
// underlying lists), a low limit like 20 gets almost entirely consumed by
// the front month alone, leaving distant expirations with few or zero
// strikes and making them effectively disappear from the expiration
// toggle. Sized to comfortably cover strikes across a year of monthly
// expirations (~12 dates) rather than just the nearest one or two.
export const STRIKE_LIMIT = 300;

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
    if (json?.error === 'server_misconfigured') throw new Error('options_chain_unconfigured');
    if (json?.error === 'invalid_marketdata_key') throw new Error('options_chain_invalid_key');
    throw new Error(`options_chain_http_${res.status}`);
  }
  return json;
}

// Turns the terse error codes fetchOptionsChain()/server errors surface
// into something a user can actually act on, instead of a bare HTTP status.
export function describeChainError(error) {
  if (!error) return null;
  if (error === 'options_chain_unconfigured') {
    return "No MarketData.app key available -- paste one into Settings (gear icon) to see real options data";
  }
  if (error === 'options_chain_invalid_key') {
    return "That MarketData.app key doesn't look right -- check it in Settings (gear icon)";
  }
  const httpMatch = /^options_chain_http_(\d+)$/.exec(error);
  if (httpMatch) {
    const status = httpMatch[1];
    if (['502', '503', '504'].includes(status)) {
      return `MarketData.app returned HTTP ${status} -- usually a transient issue on their end, try again shortly`;
    }
    if (['401', '403'].includes(status)) {
      return `MarketData.app rejected the request (HTTP ${status}) -- check your MarketData.app key in Settings (gear icon)`;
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
