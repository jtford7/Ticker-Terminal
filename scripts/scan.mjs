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

        const quality = computeQualityScore(metrics);
        const value = computeValueScore(metrics);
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

  writeJson('screener-cache.json', { generatedAt: new Date().toISOString(), results });
  console.log(`[daily-scan] done: ${Object.keys(results).length}/${SP500_COMPANIES.length} tickers`);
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
