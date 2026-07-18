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

  const lookback = Math.min(s.h.length, 252);
  const high52w = lookback > 0 ? Math.max(...s.h.slice(-lookback)) : null;
  const distFrom52wHigh = high52w ? ((lastClose - high52w) / high52w) * 100 : null;

  let rsVsSpy = null;
  if (spyCandlesRaw) {
    const spy = cleanSeries(spyCandlesRaw);
    const spyRet3m = pctReturn(spy.c, 63);
    if (ret3m != null && spyRet3m != null) {
      rsVsSpy = ret3m - spyRet3m;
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
    atrPct,
    high52w,
    distFrom52wHigh,
    trendVerdict,
    trendInputs: { aboveMA200, aboveMA50, rsPositive },
  };
}
