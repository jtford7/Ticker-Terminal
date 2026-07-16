// Both Finnhub and the Yahoo candle proxy have real (if unofficial, in
// Yahoo's case) rate limits. A single ticker load only uses a handful of
// calls, but scanning a Screener watchlist can easily burst past either
// limit, so every real network call funnels through one of these two
// shared throttles first (wired into finnhub.js and candles.js) rather
// than pacing at each call site individually.

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createRateLimiter(maxCallsPerWindow, windowMs) {
  const callTimestamps = [];

  return async function throttle() {
    while (true) {
      const now = Date.now();
      while (callTimestamps.length && now - callTimestamps[0] > windowMs) {
        callTimestamps.shift();
      }
      if (callTimestamps.length < maxCallsPerWindow) {
        callTimestamps.push(now);
        return;
      }
      await sleep(windowMs - (now - callTimestamps[0]) + 50);
    }
  };
}

// Finnhub free tier: 60 calls/minute. Leave a little headroom.
export const throttleFinnhub = createRateLimiter(55, 60_000);

// Yahoo's chart endpoint is unofficial/undocumented -- no published limit,
// so this is a deliberately conservative guess to avoid our server's IP
// getting rate-limited or blocked during a large Screener scan.
export const throttleYahoo = createRateLimiter(30, 60_000);
