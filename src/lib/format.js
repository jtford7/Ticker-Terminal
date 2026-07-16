export function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

export function fmtPrice(v, decimals = 2) {
  return isNum(v) ? `$${v.toFixed(decimals)}` : null;
}

export function fmtPct(v, decimals = 2) {
  return isNum(v) ? `${v >= 0 ? '+' : ''}${v.toFixed(decimals)}%` : null;
}

export function fmtNum(v, decimals = 2) {
  return isNum(v) ? v.toFixed(decimals) : null;
}

export function fmtRatio(v, decimals = 1) {
  return isNum(v) ? `${v.toFixed(decimals)}x` : null;
}

export function fmtLargeNumber(v) {
  if (!isNum(v)) return null;
  const abs = Math.abs(v);
  if (abs >= 1e12) return `${(v / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(2)}K`;
  return v.toFixed(0);
}

// No real public company has approached $10T as of 2026 -- both Finnhub and
// the Google Sheets broad-coverage source have been observed returning
// market cap in the wrong currency/unit for foreign-primary-listed ADRs
// (e.g. TSM read as ~$60T). Treat anything past that ceiling as unreliable
// and show "n/a" rather than a nonsensical figure.
const MAX_PLAUSIBLE_MARKET_CAP = 10e12;

// Finnhub market cap / shares outstanding are already expressed in millions.
export function fmtMarketCapFromMillions(v) {
  if (!isNum(v)) return null;
  const dollars = v * 1e6;
  if (dollars > MAX_PLAUSIBLE_MARKET_CAP) return null;
  return fmtLargeNumber(dollars);
}

export function fmtSharesFromMillions(v) {
  if (!isNum(v)) return null;
  return fmtLargeNumber(v * 1e6);
}

// Finnhub's *DayAverageTradingVolume metrics are also expressed in millions.
export function fmtVolumeFromMillions(v) {
  if (!isNum(v)) return null;
  return fmtLargeNumber(v * 1e6);
}

export function fmtVolume(v) {
  return fmtLargeNumber(v);
}

export function fmtDate(d) {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

export function fmtDateTime(d) {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtClock(d) {
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleTimeString(undefined, { hour12: false });
}

export function colorClassForSign(v) {
  if (!isNum(v)) return '';
  if (v > 0) return 'pos';
  if (v < 0) return 'neg';
  return '';
}

export function daysBetween(fromDate, toDate) {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const from = new Date(fromDate);
  const to = new Date(toDate);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}
