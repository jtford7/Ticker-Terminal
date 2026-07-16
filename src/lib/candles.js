import { cache } from './cache.js';
import { throttleYahoo } from './rateLimiter.js';

export async function getCandles(symbol, range = '1y') {
  const key = `${symbol}:candles:${range}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  await throttleYahoo();

  const res = await fetch(
    `/api/candles?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}`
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
