// Converts the candle-proxy response shape (parallel arrays, see
// server/server.js's /api/candles and src/lib/candles.js) into the
// {time, open, high, low, close} row shape lightweight-charts expects.
export function candlesToChartSeries(candles) {
  if (!candles?.timestamps?.length) return [];
  const { timestamps, opens, highs, lows, closes } = candles;
  const rows = [];
  for (let i = 0; i < timestamps.length; i++) {
    const open = opens?.[i];
    const high = highs?.[i];
    const low = lows?.[i];
    const close = closes?.[i];
    if (open == null || high == null || low == null || close == null) continue;
    rows.push({ time: timestamps[i], open, high, low, close });
  }
  return rows;
}
