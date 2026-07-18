import { cache } from './cache.js';
import { throttleFinnhub } from './rateLimiter.js';

const BASE = 'https://finnhub.io/api/v1';

function dateStr(d) {
  return d.toISOString().slice(0, 10);
}

async function cachedGet(cacheKey, url, { bypassCache = false } = {}) {
  if (!bypassCache) {
    const hit = cache.get(cacheKey);
    if (hit !== undefined) return hit;
  }

  // Every real network call (cache misses, and bypassCache polls) is
  // throttled here so a Screener scan across many tickers can't blow
  // through Finnhub's free-tier 60/min cap.
  await throttleFinnhub();

  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('invalid_api_key');
    }
    if (res.status === 429) {
      throw new Error('rate_limited');
    }
    throw new Error(`finnhub_http_${res.status}`);
  }

  const json = await res.json();
  cache.set(cacheKey, json);
  return json;
}

export async function getQuote(symbol, apiKey, opts) {
  const key = `${symbol}:quote`;
  const url = `${BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
  return cachedGet(key, url, opts);
}

export async function getProfile(symbol, apiKey) {
  const key = `${symbol}:profile2`;
  const url = `${BASE}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
  return cachedGet(key, url);
}

export async function getMetrics(symbol, apiKey) {
  const key = `${symbol}:metric`;
  const url = `${BASE}/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all&token=${apiKey}`;
  return cachedGet(key, url);
}

export async function getEarningsCalendar(symbol, apiKey) {
  const key = `${symbol}:earnings`;
  const from = dateStr(new Date());
  const to = dateStr(new Date(Date.now() + 120 * 24 * 60 * 60 * 1000));
  const url = `${BASE}/calendar/earnings?from=${from}&to=${to}&symbol=${encodeURIComponent(
    symbol
  )}&token=${apiKey}`;
  return cachedGet(key, url);
}

// General market headlines (not ticker-specific) for the Market Wire panel.
// Shares the default 5-minute cache TTL, which doubles as the wire's
// refresh cadence -- no point polling faster than the cache would serve
// stale data anyway.
export async function getMarketNews(apiKey, opts) {
  const key = 'market:news';
  const url = `${BASE}/news?category=general&token=${apiKey}`;
  return cachedGet(key, url, opts);
}

// Analyst recommendation trends and price target -- unconfirmed whether
// these are actually included on Finnhub's free tier (same category of
// uncertainty that turned out to gate FCF/capex behind a paid add-on; see
// src/lib/edgar.js). Built the same way regardless: if the free tier
// doesn't have it, Finnhub returns an empty array/object rather than an
// error, which the UI already renders as "n/a" like any other missing
// field -- no special-casing needed either way.
export async function getRecommendationTrends(symbol, apiKey) {
  const key = `${symbol}:recommendation`;
  const url = `${BASE}/stock/recommendation?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
  return cachedGet(key, url);
}

export async function getPriceTarget(symbol, apiKey) {
  const key = `${symbol}:price-target`;
  const url = `${BASE}/stock/price-target?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
  return cachedGet(key, url);
}

export async function getCompanyNews(symbol, apiKey) {
  const key = `${symbol}:news`;
  const from = dateStr(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000));
  const to = dateStr(new Date());
  const url = `${BASE}/company-news?symbol=${encodeURIComponent(
    symbol
  )}&from=${from}&to=${to}&token=${apiKey}`;
  return cachedGet(key, url);
}
