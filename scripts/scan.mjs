#!/usr/bin/env node
// Standalone background scan, run on a schedule by GitHub Actions (see
// .github/workflows/daily-scan.yml and price-ping.yml) -- not part of the
// browser app itself. Reuses the same pure scoring/computation modules the
// browser uses (src/lib/scoring.js, technicals.js, metrics.js) so results
// are identical to what a manual in-browser scan would produce, and reuses
// the deployed app's own /api/candles + /api/macro proxy (via --base-url)
// rather than re-implementing the Yahoo/FRED fetch logic here.
//
// Usage:
//   node scripts/scan.mjs --mode=full --base-url=https://your-app.onrender.com
//   node scripts/scan.mjs --mode=price-only --base-url=https://your-app.onrender.com
//
// Env vars: FINNHUB_API_KEY (required), FRED_API_KEY (optional, enables the
// macro sub-score in --mode=full).

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SP500_COMPANIES } from '../src/data/sp500.js';
import { BROAD_SHEETS } from '../src/data/broadSheets.js';
import { getQuote, getProfile, getMetrics } from '../src/lib/finnhub.js';
import { getCandles } from '../src/lib/candles.js';
import { getMacroSnapshot } from '../src/lib/fred.js';
import { computeTechnicals } from '../src/lib/technicals.js';
import { computeMacroScore } from '../src/lib/macroScore.js';
import {
  computeQualityScore,
  computeValueScore,
  computeMomentumScore,
  computeOverallGrade,
} from '../src/lib/scoring.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');

function parseArgs() {
  const args = { mode: 'price-only', baseUrl: '' };
  for (const arg of process.argv.slice(2)) {
    const [key, value] = arg.replace(/^--/, '').split('=');
    if (key === 'mode') args.mode = value;
    if (key === 'base-url') args.baseUrl = value;
  }
  return args;
}

function writeJson(filename, data) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(join(DATA_DIR, filename), JSON.stringify(data, null, 2));
}

// Minimal RFC4180 CSV parser -- company names can contain commas ("Company,
// Inc."), so a naive split(',') would misalign columns.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 && r[0].trim() !== '');
}

// Fetches every published broad-coverage Sheets tab (see
// src/data/broadSheets.js) and returns price-only result entries shaped
// like scanFull()'s Finnhub-sourced ones (quality/value/momentum/grade all
// null, since that needs fundamentals this data doesn't provide). Failures
// on one tab don't block the others -- this is supplementary data, never
// the primary S&P 500 scan.
// No real public company has approached $10T as of 2026 -- GOOGLEFINANCE's
// "marketcap" attribute is unreliable for foreign-primary-listed ADRs (e.g.
// TSM, ASML), sometimes returning a figure in the wrong currency/unit
// entirely (observed: TSM read as ~$60T). Rather than display a nonsensical
// number, null it out, same as any other missing-data case.
const MAX_PLAUSIBLE_MCAP_MILLIONS = 10_000_000; // $10T expressed in millions

async function fetchBroadSheetResults() {
  const entries = {};
  for (const sheet of BROAD_SHEETS) {
    try {
      const res = await fetch(sheet.url);
      if (!res.ok) {
        console.warn(`[broad] ${sheet.name} failed: HTTP ${res.status}`);
        continue;
      }
      const text = await res.text();
      const rows = parseCsv(text);
      const [header, ...dataRows] = rows;
      const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
      let count = 0;
      for (const row of dataRows) {
        const ticker = row[idx.Ticker]?.trim().toUpperCase();
        const price = Number(row[idx.Price]);
        if (!ticker || !Number.isFinite(price)) continue;
        // Number('') is 0, not NaN -- a blank cell must not silently become
        // a real-looking $0 market cap, so check for blank explicitly.
        const rawMcap = row[idx.MarketCap]?.trim();
        let marketCapitalization = rawMcap ? Number(rawMcap) / 1e6 : null;
        if (marketCapitalization != null && marketCapitalization > MAX_PLAUSIBLE_MCAP_MILLIONS) {
          marketCapitalization = null;
        }
        entries[ticker] = {
          quote: {
            c: price,
            d: null,
            dp: Number(row[idx.ChangePct]) || null,
            h: Number(row[idx.High52]) || null,
            l: Number(row[idx.Low52]) || null,
          },
          profile: {
            name: row[idx.Name],
            exchange: row[idx.Exchange],
            marketCapitalization,
          },
          quality: { score: null, inputs: {} },
          value: { score: null, inputs: {} },
          momentum: { score: null, inputs: {} },
          grade: { score: null, letter: null },
          loading: false,
          error: false,
          scannedAt: Date.now(),
          source: 'sheets',
        };
        count++;
      }
      console.log(`[broad] ${sheet.name}: ${count} tickers`);
    } catch (err) {
      console.warn(`[broad] ${sheet.name} failed: ${err.message}`);
    }
  }
  return entries;
}

async function scanPriceOnly(apiKey) {
  const prices = {};
  let done = 0;
  await Promise.allSettled(
    SP500_COMPANIES.map(async ({ ticker }) => {
      try {
        const quote = await getQuote(ticker, apiKey);
        prices[ticker] = { c: quote.c, d: quote.d, dp: quote.dp, h: quote.h, l: quote.l, pc: quote.pc };
      } catch (err) {
        console.warn(`[price-ping] ${ticker} failed: ${err.message}`);
      } finally {
        done += 1;
        if (done % 50 === 0) console.log(`[price-ping] ${done}/${SP500_COMPANIES.length}`);
      }
    })
  );
  writeJson('price-cache.json', { generatedAt: new Date().toISOString(), prices });
  console.log(`[price-ping] done: ${Object.keys(prices).length}/${SP500_COMPANIES.length} tickers`);
}

async function scanFull(apiKey, fredKey, baseUrl) {
  let macroScore = { score: null };
  if (fredKey) {
    try {
      const macroSnapshot = await getMacroSnapshot(fredKey, baseUrl);
      macroScore = computeMacroScore(macroSnapshot);
    } catch (err) {
      console.warn(`[daily-scan] macro snapshot failed: ${err.message}`);
    }
  }

  const results = {};
  let done = 0;
  await Promise.allSettled(
    SP500_COMPANIES.map(async ({ ticker }) => {
      try {
        const [quote, profile, metrics] = await Promise.all([
          getQuote(ticker, apiKey),
          getProfile(ticker, apiKey),
          getMetrics(ticker, apiKey),
        ]);

        let technicals = null;
        try {
          const [candles, spy] = await Promise.all([
            getCandles(ticker, '2y', baseUrl),
            getCandles('SPY', '2y', baseUrl),
          ]);
          technicals = computeTechnicals(candles, spy);
        } catch {
          // Momentum sub-score just excludes this input -- not fatal.
        }

        // Same sector-aware exclusions the browser applies (see
        // src/lib/scoring.js) so background-computed grades can't disagree
        // with a freshly-scanned one for the same ticker. Weights stay at
        // defaults here -- per-user tuning lives in the browser, and this
        // cache is shared by everyone who loads the app.
        const sector = profile?.finnhubIndustry ?? null;
        const quality = computeQualityScore(metrics, { sector });
        const value = computeValueScore(metrics, { sector });
        const momentum = computeMomentumScore(technicals);
        const grade = computeOverallGrade({
          quality: quality.score,
          value: value.score,
          momentum: momentum.score,
          macro: fredKey ? macroScore.score : null,
        });

        results[ticker] = {
          quote,
          profile,
          quality,
          value,
          momentum,
          grade,
          loading: false,
          error: false,
          scannedAt: Date.now(),
        };
      } catch (err) {
        console.warn(`[daily-scan] ${ticker} failed: ${err.message}`);
      } finally {
        done += 1;
        if (done % 25 === 0) console.log(`[daily-scan] ${done}/${SP500_COMPANIES.length}`);
      }
    })
  );

  console.log(`[daily-scan] S&P 500 done: ${Object.keys(results).length}/${SP500_COMPANIES.length} tickers`);

  if (BROAD_SHEETS.length > 0) {
    const broadResults = await fetchBroadSheetResults();
    let added = 0;
    for (const [ticker, entry] of Object.entries(broadResults)) {
      if (!results[ticker]) {
        results[ticker] = entry;
        added++;
      }
    }
    console.log(`[broad] merged ${added} additional tickers (${Object.keys(broadResults).length} fetched, rest already covered by S&P 500)`);
  }

  writeJson('screener-cache.json', { generatedAt: new Date().toISOString(), results });
  console.log(`[daily-scan] total tickers written: ${Object.keys(results).length}`);
}

async function main() {
  const { mode, baseUrl } = parseArgs();
  const apiKey = process.env.FINNHUB_API_KEY;
  const fredKey = process.env.FRED_API_KEY || '';

  if (!apiKey) {
    console.error('FINNHUB_API_KEY environment variable is required.');
    process.exit(1);
  }
  if (mode === 'full' && !baseUrl) {
    console.error('--base-url is required for --mode=full (used to reach /api/candles and /api/macro).');
    process.exit(1);
  }

  if (mode === 'price-only') {
    await scanPriceOnly(apiKey);
  } else if (mode === 'full') {
    await scanFull(apiKey, fredKey, baseUrl);
  } else {
    console.error(`Unknown --mode=${mode}. Use "full" or "price-only".`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
