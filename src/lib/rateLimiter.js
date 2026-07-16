// Finnhub's free tier caps out at 60 calls/minute. A single ticker load only
// uses ~5 calls, but scanning a watchlist in the Screener can easily exceed
// that in a burst, so every real network call funnels through here first
// (wired into finnhub.js's cachedGet) rather than throttling call sites
// individually.
const MAX_CALLS_PER_WINDOW = 55; // headroom under the 60/min cap
const WINDOW_MS = 60_000;

const callTimestamps = [];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function throttle() {
  while (true) {
    const now = Date.now();
    while (callTimestamps.length && now - callTimestamps[0] > WINDOW_MS) {
      callTimestamps.shift();
    }
    if (callTimestamps.length < MAX_CALLS_PER_WINDOW) {
      callTimestamps.push(now);
      return;
    }
    await sleep(WINDOW_MS - (now - callTimestamps[0]) + 50);
  }
}
