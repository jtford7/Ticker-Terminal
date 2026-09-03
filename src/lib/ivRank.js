// IV Rank / IV Percentile: where today's at-the-money implied volatility
// sits inside its own trailing-52-week range, which is the number that
// actually tells a trader whether premium is rich or cheap *for this
// ticker*. A raw 35% IV means nothing on its own -- it's expensive for a
// utility and cheap for a biotech.
//
//   IV Rank       = (IV_now - IV_52wLow) / (IV_52wHigh - IV_52wLow) * 100
//   IV Percentile = share of sampled days whose IV was below IV_now
//
// Both are reported because they disagree in exactly the situation that
// matters: one spike to a 52-week high compresses IV Rank for the rest of
// the year while leaving IV Percentile intact, so a low rank next to a high
// percentile is the tell that the range is being set by a single outlier.
//
// -- Where the history comes from, and why it isn't free --
//
// MarketData.app has no "IV history" endpoint. The only way to get a real
// 52-week IV series is to re-request the options chain with `date=` for
// each historical session, which bills one metered request per sample. A
// daily series would be ~250 requests per ticker -- far past a free-tier
// day's allowance for a single number. So this samples IV_HISTORY_SAMPLES
// evenly spaced sessions across the trailing year instead, and the fetch is
// user-initiated (a button in the Analytics tab), not automatic on ticker
// load, so nobody burns their quota by browsing. Results are cached in
// localStorage per symbol per day: the second visit to a ticker is free,
// and IV rank does not move meaningfully intraday anyway.

import { computeAtmIv, fetchOptionsChain } from './optionsChain.js';

// Trailing window the rank is measured over -- the industry-standard
// "IV Rank" is explicitly a 52-week figure, so this is not a tunable.
export const IV_HISTORY_DAYS = 365;

// Sample count, i.e. metered MarketData.app requests per uncached ticker.
// 26 fortnightly samples resolve the shape of a year of IV well enough to
// place today's reading inside it (a vol regime lasts weeks, not days),
// while staying a quarter of a free-tier daily allowance. Surfaced in the
// UI so the cost is stated before the user opts in, never hidden.
export const IV_HISTORY_SAMPLES = 26;

// Historical chains are fetched at a fixed ~30-day tenor and only a handful
// of strikes around the money: the ATM IV is all that's extracted, so
// pulling a full chain per sample would be slower for identical output.
// A constant tenor also matters for correctness -- comparing a 7-day IV to
// a 90-day IV across samples would measure the term structure, not the
// change in vol.
const IV_HISTORY_DTE = 30;
const IV_HISTORY_STRIKE_LIMIT = 6;

// Concurrency cap for the sample fetches. High enough that 26 samples come
// back in a few seconds, low enough not to trip MarketData.app's rate
// limiter (which would fail the whole run for a cosmetic speedup).
const IV_HISTORY_CONCURRENCY = 4;

const STORAGE_KEY = 'tt_iv_history_v1';

function clampPct(v) {
  return Math.min(100, Math.max(0, v));
}

// Sample dates: evenly spaced calendar days back from today, each pulled
// back onto the previous Friday if it lands on a weekend (there's no
// end-of-day chain for a day the market never opened, and MarketData.app
// returns no data rather than the prior session's).
export function ivHistorySampleDates(today = new Date(), samples = IV_HISTORY_SAMPLES, spanDays = IV_HISTORY_DAYS) {
  const stepDays = spanDays / samples;
  const dates = [];
  for (let i = samples; i >= 1; i--) {
    const d = new Date(today.getTime());
    d.setUTCDate(d.getUTCDate() - Math.round(stepDays * i));
    const day = d.getUTCDay();
    if (day === 0) d.setUTCDate(d.getUTCDate() - 2);
    if (day === 6) d.setUTCDate(d.getUTCDate() - 1);
    dates.push(d.toISOString().slice(0, 10));
  }
  return Array.from(new Set(dates));
}

// IV Rank, IV Percentile, and the 52-week range they're measured against.
// `history` is [{ date, iv }] with iv as a decimal (0.32 = 32%), matching
// the chain's own convention; `currentIv` likewise.
export function computeIvRank(currentIv, history) {
  if (currentIv == null || !Array.isArray(history)) return null;
  const values = history.map((h) => h.iv).filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
  // Two points can't describe a range worth ranking against -- better to
  // read "n/a (not enough history)" than to publish a 0% or 100% rank that
  // only reflects a failed fetch.
  if (values.length < 4) return null;

  const min = Math.min(...values, currentIv);
  const max = Math.max(...values, currentIv);
  const span = max - min;
  const rank = span > 0 ? clampPct(((currentIv - min) / span) * 100) : 50;
  const below = values.filter((v) => v < currentIv).length;
  const percentile = clampPct((below / values.length) * 100);

  return { rank, percentile, min, max, currentIv, samples: values.length };
}

// The actionable read on an IV rank. Deliberately phrased as which side of
// premium the environment favors, not as a trade instruction -- the same
// convention the rest of this app uses for its heuristics.
export function describeIvRegime(rank) {
  if (rank == null) return null;
  if (rank >= 70) {
    return {
      label: 'IV elevated',
      tone: 'neg',
      note: 'Options are pricing volatility near the top of this ticker’s own 52-week range — conditions that favor selling premium (credit spreads, covered calls) over buying it.',
    };
  }
  if (rank >= 30) {
    return {
      label: 'IV mid-range',
      tone: 'amber',
      note: 'Implied volatility is in the middle of its 52-week range — no strong edge either way from vol alone; direction and liquidity matter more here.',
    };
  }
  return {
    label: 'IV cheap',
    tone: 'pos',
    note: 'Options are pricing volatility near the bottom of this ticker’s own 52-week range — conditions that favor buying premium (long calls/puts, debit spreads) over selling it.',
  };
}

// Color band for the rank readout itself: high IV is red because it's the
// expensive-to-buy end, low IV green because it's the cheap end. Matches
// the direction the brief called for.
export function ivRankTone(rank) {
  if (rank == null) return '';
  if (rank >= 70) return 'neg';
  if (rank >= 30) return 'amber';
  return 'pos';
}

// --- localStorage cache (per symbol, per calendar day) ---

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadCachedIvHistory(symbol, today = new Date()) {
  if (!symbol) return null;
  const entry = readStore()[symbol.toUpperCase()];
  if (!entry || entry.fetchedOn !== today.toISOString().slice(0, 10)) return null;
  return Array.isArray(entry.history) ? entry.history : null;
}

export function saveIvHistory(symbol, history, today = new Date()) {
  if (!symbol) return;
  try {
    const store = readStore();
    store[symbol.toUpperCase()] = { fetchedOn: today.toISOString().slice(0, 10), history };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // A full or disabled localStorage costs the cache, not the feature --
    // the history is already in memory for this session.
  }
}

// Fetches one historical end-of-day chain and reduces it to a single ATM IV
// point. A sample that fails (a holiday, a date the provider has no chain
// for, a transient upstream error) resolves to null and is dropped rather
// than failing the whole run -- 24 good points still rank fine.
async function fetchIvSample(symbol, date, marketDataKey) {
  try {
    const json = await fetchOptionsChain(symbol, {
      date,
      dte: IV_HISTORY_DTE,
      strikeLimit: IV_HISTORY_STRIKE_LIMIT,
      marketDataKey: marketDataKey || undefined,
    });
    const contracts = json?.contracts;
    if (!Array.isArray(contracts) || contracts.length === 0) return null;
    // Historical chains carry the underlying's price on that date, which is
    // what "at the money" has to mean for a past sample -- using today's
    // price would pick a strike that was far OTM back then and read its IV
    // off the smile instead of the ATM point.
    const price = contracts.find((c) => c.underlyingPrice != null)?.underlyingPrice ?? null;
    const iv = computeAtmIv(contracts, price);
    return iv != null && iv > 0 ? { date, iv } : null;
  } catch {
    return null;
  }
}

/**
 * Samples a trailing year of ATM implied volatility for `symbol`.
 *
 * Costs one metered MarketData.app request per sample (see
 * IV_HISTORY_SAMPLES) -- call it from an explicit user action, not from a
 * render or a ticker-load effect. `onProgress(done, total)` fires as
 * samples land so the UI can show progress on what is a multi-second run.
 *
 * @returns {Promise<Array<{date: string, iv: number}>>} oldest-first,
 *   failed samples omitted.
 */
export async function fetchIvHistory(symbol, { marketDataKey, onProgress, today = new Date() } = {}) {
  const dates = ivHistorySampleDates(today);
  const results = new Array(dates.length).fill(null);
  let done = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < dates.length) {
      const index = cursor++;
      results[index] = await fetchIvSample(symbol, dates[index], marketDataKey);
      done += 1;
      onProgress?.(done, dates.length);
    }
  }

  await Promise.all(Array.from({ length: Math.min(IV_HISTORY_CONCURRENCY, dates.length) }, worker));
  return results.filter(Boolean);
}
