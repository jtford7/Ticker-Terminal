// Annualized realized (historical) volatility from daily closes -- the
// standard "HV20"/"HV60" style calculation: stdev of daily log returns over
// the trailing `window` sessions, annualized by sqrt(252). Used to compare
// against options-implied volatility (IV/HV ratio) once a chain is loaded.
export function computeRealizedVol(candles, window = 20) {
  const closes = candles?.closes;
  if (!Array.isArray(closes) || closes.length < window + 1) return null;

  const recent = closes.slice(-(window + 1));
  const logReturns = [];
  for (let i = 1; i < recent.length; i++) {
    if (recent[i - 1] > 0 && recent[i] > 0) {
      logReturns.push(Math.log(recent[i] / recent[i - 1]));
    }
  }
  if (logReturns.length < 2) return null;

  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance = logReturns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (logReturns.length - 1);
  const dailyStdev = Math.sqrt(variance);
  return dailyStdev * Math.sqrt(252) * 100;
}
