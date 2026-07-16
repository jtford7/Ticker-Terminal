import { cache } from './cache.js';
import { throttleYahoo } from './rateLimiter.js';

// baseUrl defaults to '' (relative -- resolved against the page origin in a
// browser). scripts/scan.mjs runs outside a browser, with no origin to
// resolve against, so it passes the deployed app's absolute URL instead --
// reusing this same proxy rather than duplicating the Yahoo-fetch logic.
export async function getCandles(symbol, range = '1y', baseUrl = '') {
  const key = `${symbol}:candles:${range}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  await throttleYahoo();

  const res = await fetch(
    `${baseUrl}/api/candles?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}`
  );
  if (!res.ok) {
    throw new Error(`candles_http_${res.status}`);
  }
  const json = await res.json();
  if (json.error) {
    throw new Error(json.error);
  }
  cache.set(key, json);
  return json;
}
