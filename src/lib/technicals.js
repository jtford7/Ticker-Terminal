// Cleans raw Yahoo candle payload into parallel arrays with nulls dropped.
function cleanSeries(raw) {
  const { timestamps = [], closes = [], highs = [], lows = [], volumes = [] } = raw || {};
  const out = { t: [], c: [], h: [], l: [], v: [] };
  for (let i = 0; i < timestamps.length; i++) {
    if (closes[i] == null) continue;
    out.t.push(timestamps[i]);
    out.c.push(closes[i]);
    out.h.push(highs[i] ?? closes[i]);
    out.l.push(lows[i] ?? closes[i]);
    out.v.push(volumes[i] ?? null);
  }
  return out;
}

function sma(arr, n) {
  if (arr.length < n) return null;
  const slice = arr.slice(-n);
  return slice.reduce((a, b) => a + b, 0) / n;
}

function pctReturn(closes, tradingDaysAgo) {
  if (closes.length <= tradingDaysAgo) return null;
  const past = closes[closes.length - 1 - tradingDaysAgo];
  const now = closes[closes.length - 1];
  if (!past) return null;
  return ((now - past) / past) * 100;
}

// Annualized price CAGR over whatever span of candles was fetched (2y, see
// App.jsx) -- uses the actual first/last timestamp gap rather than assuming
// exactly 2.0 years, since real calendar coverage varies slightly.
function computeCagr(timestamps, closes) {
  if (closes.length < 2) return null;
  const startClose = closes[0];
  const endClose = closes[closes.length - 1];
  if (!startClose || startClose <= 0) return null;
  const years = (timestamps[timestamps.length - 1] - timestamps[0]) / (365.25 * 24 * 60 * 60);
  if (years <= 0) return null;
  return (Math.pow(endClose / startClose, 1 / years) - 1) * 100;
}

function atr14(highs, lows, closes) {
  if (closes.length < 15) return null;
  const trueRanges = [];
  for (let i = 1; i < closes.length; i++) {
    const h = highs[i];
    const l = lows[i];
    const prevClose = closes[i - 1];
    const tr = Math.max(h - l, Math.abs(h - prevClose), Math.abs(l - prevClose));
    trueRanges.push(tr);
  }
  return sma(trueRanges, 14);
}

// Wilder's RSI(14) -- smoothed average gain/loss over the whole series
// (seeded with a plain SMA of the first 14 daily changes, then the standard
// 1/14-weighted recursive smoothing) rather than a naive 14-day rolling
// average, since Wilder's smoothing is what "RSI" conventionally means.
function rsi14(closes) {
  const period = 14;
  if (closes.length <= period) return null;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

// Standard EMA over `values`, seeded with a plain SMA of the first `period`
// values (the conventional seeding method) -- returns an array the same
// length as `values`, with the first `period - 1` entries null.
function emaSeries(values, period) {
  const out = new Array(values.length).fill(null);
  if (values.length < period) return out;
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  const k = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

// MACD(12,26,9): the 12/26-day EMA spread ("convergence/divergence" of the
// two moving averages) and its own 9-day EMA as the signal line. `histogram`
// (macd − signal) is the conventional read: positive and widening means
// upward momentum is accelerating ("diverging" bullish), negative and
// widening means the same to the downside, and a shrinking histogram toward
// either side means the two averages are "converging" -- momentum fading,
// regardless of trend direction. `prevHistogram` is included so callers can
// tell expanding from contracting without re-deriving it.
function macd(closes) {
  if (closes.length < 35) return null;
  const ema12 = emaSeries(closes, 12);
  const ema26 = emaSeries(closes, 26);
  const macdLine = closes
    .map((_, i) => (ema12[i] != null && ema26[i] != null ? ema12[i] - ema26[i] : null))
    .filter((v) => v != null);
  if (macdLine.length < 9) return null;

  const signalLine = emaSeries(macdLine, 9);
  const macdValue = macdLine[macdLine.length - 1];
  const signalValue = signalLine[signalLine.length - 1];
  if (macdValue == null || signalValue == null) return null;
  const histogram = macdValue - signalValue;

  const prevMacdLine = macdLine.slice(0, -1);
  const prevSignalLine = emaSeries(prevMacdLine, 9);
  const prevMacdValue = prevMacdLine[prevMacdLine.length - 1];
  const prevSignalValue = prevSignalLine[prevSignalLine.length - 1];
  const prevHistogram = prevMacdValue != null && prevSignalValue != null ? prevMacdValue - prevSignalValue : null;

  return { macd: macdValue, signal: signalValue, histogram, prevHistogram };
}

/**
 * @param {object} candlesRaw - raw response from /api/candles for the target symbol
 * @param {object} spyCandlesRaw - raw response from /api/candles for SPY
 */
export function computeTechnicals(candlesRaw, spyCandlesRaw) {
  const s = cleanSeries(candlesRaw);
  if (s.c.length === 0) {
    throw new Error('no_candle_data');
  }

  const lastClose = s.c[s.c.length - 1];

  const ma9 = sma(s.c, 9);
  const ma20 = sma(s.c, 20);
  const ma50 = sma(s.c, 50);
  const ma200 = sma(s.c, 200);

  const pctAbove = (ma) => (ma ? ((lastClose - ma) / ma) * 100 : null);

  const ret1m = pctReturn(s.c, 21);
  const ret3m = pctReturn(s.c, 63);
  const ret6m = pctReturn(s.c, 126);
  const ret12m = pctReturn(s.c, 252);

  const atrAbs = atr14(s.h, s.l, s.c);
  const atrPct = atrAbs != null ? (atrAbs / lastClose) * 100 : null;
  const cagr = computeCagr(s.t, s.c);
  const rsi = rsi14(s.c);
  const macdData = macd(s.c);

  const lookback = Math.min(s.h.length, 252);
  const high52w = lookback > 0 ? Math.max(...s.h.slice(-lookback)) : null;
  const distFrom52wHigh = high52w ? ((lastClose - high52w) / high52w) * 100 : null;

  // Relative strength vs SPY at three windows -- 3M is the original (used by
  // the Composite Score's Momentum sub-score and Options Lean's short-term
  // leg), 6M/12M exist so Options Lean's medium/long-term legs can compare
  // this ticker's return against the market over a matching window rather
  // than reusing the 3M figure for horizons it wasn't measuring.
  let rsVsSpy = null;
  let rsVsSpy6m = null;
  let rsVsSpy12m = null;
  if (spyCandlesRaw) {
    const spy = cleanSeries(spyCandlesRaw);
    const spyRet3m = pctReturn(spy.c, 63);
    const spyRet6m = pctReturn(spy.c, 126);
    const spyRet12m = pctReturn(spy.c, 252);
    if (ret3m != null && spyRet3m != null) {
      rsVsSpy = ret3m - spyRet3m;
    }
    if (ret6m != null && spyRet6m != null) {
      rsVsSpy6m = ret6m - spyRet6m;
    }
    if (ret12m != null && spyRet12m != null) {
      rsVsSpy12m = ret12m - spyRet12m;
    }
  }

  const aboveMA200 = ma200 != null ? lastClose > ma200 : null;
  const aboveMA50 = ma50 != null ? lastClose > ma50 : null;
  const rsPositive = rsVsSpy != null ? rsVsSpy > 0 : null;

  let trendVerdict = 'MIXED';
  if (aboveMA200 === false) {
    trendVerdict = 'DOWNTREND';
  } else if (aboveMA200 === true && aboveMA50 === true && rsPositive === true) {
    trendVerdict = 'UPTREND';
  } else if (aboveMA200 == null) {
    trendVerdict = null; // insufficient data
  }

  return {
    lastClose,
    ma9,
    ma20,
    ma50,
    ma200,
    pctAboveMA9: pctAbove(ma9),
    pctAboveMA20: pctAbove(ma20),
    pctAboveMA50: pctAbove(ma50),
    pctAboveMA200: pctAbove(ma200),
    ret1m,
    ret3m,
    ret6m,
    ret12m,
    cagr,
    rsVsSpy,
    rsVsSpy6m,
    rsVsSpy12m,
    atrPct,
    high52w,
    distFrom52wHigh,
    rsi14: rsi,
    macd: macdData,
    trendVerdict,
    trendInputs: { aboveMA200, aboveMA50, rsPositive },
  };
}
