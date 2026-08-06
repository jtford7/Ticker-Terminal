import { useEffect, useState } from 'react';
import Panel from './Panel.jsx';
import AddToListButton from './AddToListButton.jsx';
import Sparkline from './Sparkline.jsx';
import { createCustomList, loadCustomLists } from '../lib/customLists.js';
import { getQuote, getProfile, getMetrics } from '../lib/finnhub.js';
import { getCandles } from '../lib/candles.js';
import { computeTechnicals } from '../lib/technicals.js';
import { computeQualityScore, computeValueScore, computeMomentumScore, computeOverallGrade } from '../lib/scoring.js';
import { recordSnapshot, computeMover } from '../lib/gradeHistory.js';
import { GRADE_RANK, scoreColorClass, gradeColorClass, computeSignal, signalColorClass } from '../lib/gradeDisplay.js';
import {
  loadWatchlist,
  saveWatchlist,
  addToWatchlist,
  addManyToWatchlist,
  removeFromWatchlist,
} from '../lib/watchlist.js';
import { loadScreenerResults, saveScreenerResults } from '../lib/screenerResults.js';
import { loadPositions, computeConcentration, concentrationClass } from '../lib/portfolio.js';
import { getBackgroundScreenerCache, getBackgroundPriceCache, mergeBackgroundData } from '../lib/backgroundScan.js';
import { fmtPrice, fmtPct, fmtMarketCapFromMillions, colorClassForSign, fmtDateTime } from '../lib/format.js';
import { SP500_COMPANIES } from '../data/sp500.js';
import { BROAD_TICKERS } from '../data/broadTickers.js';

const PAGE_SIZE = 50;
const STALE_MS = 24 * 60 * 60 * 1000; // scans older than this count as stale for incremental rescans

function marketCapBand(mcapMillions) {
  if (mcapMillions == null) return null;
  if (mcapMillions >= 200_000) return 'mega';
  if (mcapMillions >= 10_000) return 'large';
  if (mcapMillions >= 2_000) return 'mid';
  return 'small';
}

const MARKET_CAP_LABELS = {
  any: 'Any Market Cap',
  mega: 'Mega (≥$200B)',
  large: 'Large ($10B-$200B)',
  mid: 'Mid ($2B-$10B)',
  small: 'Small (<$2B)',
};

const GRADE_FILTER_LABELS = { any: 'Any Grade', A: 'A or better', B: 'B or better', C: 'C or better', D: 'D or better' };

function TrendArrow({ direction }) {
  if (direction === 'up') return <span className="green" title="grade improved since last scan">▲</span>;
  if (direction === 'down') return <span className="red" title="grade worsened since last scan">▼</span>;
  if (direction === 'same') return <span className="muted" title="grade unchanged since last scan">–</span>;
  return <span className="na" title="only one scan on record">n/a</span>;
}

export default function ScreenerPanel({ apiKey, fredKey, macroScore, onOpenTicker, active, scoreWeights }) {
  const [watchlist, setWatchlist] = useState(() => loadWatchlist());
  const [addInput, setAddInput] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [results, setResults] = useState(() => loadScreenerResults());
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [marketCapFilter, setMarketCapFilter] = useState('any');
  const [minGradeFilter, setMinGradeFilter] = useState('any');
  const [listFilter, setListFilter] = useState('any');
  const [depthFilter, setDepthFilter] = useState('any');
  const [customLists, setCustomLists] = useState(() => loadCustomLists());
  const [analyzeListId, setAnalyzeListId] = useState('');
  const [sortKey, setSortKey] = useState('grade');
  const [sortDir, setSortDir] = useState(-1);
  const [currentPage, setCurrentPage] = useState(0);
  // Screening in a vacuum is how you end up "discovering" a name you're
  // already heavily long. Read positions when this tab becomes active so
  // held tickers can be marked inline, with their weight.
  const [heldPct, setHeldPct] = useState({});

  useEffect(() => {
    if (!active) return;
    const { byTicker } = computeConcentration(loadPositions());
    setHeldPct(Object.fromEntries(Object.entries(byTicker).map(([t, v]) => [t, v.pct])));
  }, [active]);

  // Persisted so a scan survives a page reload, not just a tab switch --
  // otherwise the ~25-30min it takes to cover the whole S&P 500 would be
  // lost the moment the browser tab closes.
  useEffect(() => {
    saveScreenerResults(results);
  }, [results]);

  // Pulls in whatever GitHub Actions has scanned in the background (see
  // .github/workflows/) once on mount -- a newer background result adopts
  // over a stale/missing local one, never the other way around, so this is
  // safe even if you've already got fresher data from a manual scan.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [screenerCache, priceCache] = await Promise.allSettled([
        getBackgroundScreenerCache(),
        getBackgroundPriceCache(),
      ]);
      if (cancelled) return;
      setResults((prev) =>
        mergeBackgroundData(
          prev,
          screenerCache.status === 'fulfilled' ? screenerCache.value : null,
          priceCache.status === 'fulfilled' ? priceCache.value : null
        )
      );
      if (screenerCache.status === 'fulfilled') {
        for (const [ticker, r] of Object.entries(screenerCache.value.results || {})) {
          if (r.grade?.letter) recordSnapshot(ticker, { score: r.grade.score, letter: r.grade.letter });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The Lists tab writes straight to localStorage rather than through this
  // component's state (they're mounted independently, both persistently, so
  // there's no shared React state to update directly) -- pick up whatever it
  // added whenever this tab becomes visible again.
  useEffect(() => {
    if (!active) return;
    setWatchlist(loadWatchlist());
    const lists = loadCustomLists();
    setCustomLists(lists);
    setAnalyzeListId((prev) => (prev && lists.some((l) => l.id === prev) ? prev : lists[0]?.id ?? ''));
  }, [active]);

  function persistWatchlist(next) {
    setWatchlist(next);
    saveWatchlist(next);
    setCurrentPage(0);
  }

  function handleAdd(e) {
    e.preventDefault();
    const clean = addInput.trim().toUpperCase().replace(/[^A-Z0-9.]/g, '');
    if (!clean) return;
    persistWatchlist(addToWatchlist(watchlist, clean));
    setAddInput('');
  }

  function handleRemove(ticker) {
    persistWatchlist(removeFromWatchlist(watchlist, ticker));
    setResults((prev) => {
      const next = { ...prev };
      delete next[ticker];
      return next;
    });
  }

  function handleAddAllSp500() {
    persistWatchlist(addManyToWatchlist(watchlist, SP500_COMPANIES.map((c) => c.ticker)));
  }

  function handleAddAllBroad() {
    persistWatchlist(addManyToWatchlist(watchlist, BROAD_TICKERS.map((t) => t.ticker)));
  }

  function handleBulkAdd(e) {
    e.preventDefault();
    const tickers = bulkText
      .split(/[\s,]+/)
      .map((t) => t.trim().toUpperCase())
      .filter((t) => /^[A-Z0-9.]+$/.test(t));
    if (tickers.length === 0) return;
    persistWatchlist(addManyToWatchlist(watchlist, tickers));
    setBulkText('');
    setBulkOpen(false);
  }

  function handleSaveAsList() {
    if (watchlist.length === 0) return;
    const name = window.prompt(`Save this watchlist (${watchlist.length} tickers) as a new list named:`);
    if (!name || !name.trim()) return;
    createCustomList(name, watchlist);
  }

  function handleClearWatchlist() {
    if (watchlist.length === 0) return;
    if (window.confirm(`Remove all ${watchlist.length} tickers from your watchlist?`)) {
      persistWatchlist([]);
      setResults({});
    }
  }

  async function scanOne(ticker) {
    setResults((prev) => ({ ...prev, [ticker]: { ...(prev[ticker] || {}), loading: true, error: false } }));
    try {
      const [quote, profile, metrics] = await Promise.all([
        getQuote(ticker, apiKey),
        getProfile(ticker, apiKey),
        getMetrics(ticker, apiKey),
      ]);

      let technicals = null;
      let sparkline = null;
      try {
        const [candles, spy] = await Promise.all([getCandles(ticker, '2y'), getCandles('SPY', '2y')]);
        technicals = computeTechnicals(candles, spy);
        // Last 30 closes, reusing the candles already fetched for
        // technicals rather than a separate request -- just enough points
        // for a compact inline trend line in the table, not a real chart.
        sparkline = candles.closes?.filter((c) => c != null).slice(-30) ?? null;
      } catch {
        // Momentum sub-score just excludes this input -- not fatal to the scan.
      }

      const sector = profile?.finnhubIndustry ?? null;
      const quality = computeQualityScore(metrics, { sector });
      const value = computeValueScore(metrics, {
        sector,
        valueGroupWeights: scoreWeights?.valueGroups,
      });
      const momentum = computeMomentumScore(technicals);
      const grade = computeOverallGrade(
        {
          quality: quality.score,
          value: value.score,
          momentum: momentum.score,
          macro: fredKey ? macroScore.score : null,
        },
        scoreWeights?.grade
      );

      recordSnapshot(ticker, { score: grade.score, letter: grade.letter });

      const now = Date.now();
      setResults((prev) => ({
        ...prev,
        [ticker]: { quote, profile, quality, value, momentum, grade, sparkline, loading: false, error: false, scannedAt: now, priceUpdatedAt: now },
      }));
    } catch {
      setResults((prev) => ({ ...prev, [ticker]: { ...(prev[ticker] || {}), loading: false, error: true } }));
    }
  }

  function isStale(ticker) {
    const r = results[ticker];
    if (!r || r.error || !r.scannedAt) return true;
    return Date.now() - r.scannedAt > STALE_MS;
  }

  async function scanTickers(targets) {
    if (!apiKey || targets.length === 0 || scanning) return;
    setScanning(true);
    setProgress({ done: 0, total: targets.length });

    await Promise.allSettled(
      targets.map(async (ticker) => {
        await scanOne(ticker);
        setProgress((prev) => ({ done: prev.done + 1, total: targets.length }));
      })
    );

    setScanning(false);
  }

  async function scanAll({ force = false } = {}) {
    await scanTickers(force ? watchlist : watchlist.filter(isStale));
  }

  // Pulls a saved custom list into the watchlist and immediately scans it --
  // scans by the list's own tickers rather than reading `watchlist` back out
  // of state right after persisting it, since that state update wouldn't
  // have landed yet (same render pass) and scanTickers would otherwise run
  // against the stale pre-merge watchlist.
  function handleAnalyzeList() {
    const list = customLists.find((l) => l.id === analyzeListId);
    if (!list || list.tickers.length === 0) return;
    persistWatchlist(addManyToWatchlist(watchlist, list.tickers));
    scanTickers(list.tickers.filter(isStale));
  }

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => -d);
    } else {
      setSortKey(key);
      setSortDir(key === 'ticker' ? 1 : -1);
    }
    setCurrentPage(0);
  }

  const staleCount = watchlist.filter(isStale).length;

  // computeMover() re-parses the whole grade-history blob from localStorage
  // on every call -- fine for the ~50 rows actually rendered per page, but
  // calling it inside the sort comparator would run it O(n log n) times
  // against the full (possibly thousands-long) filtered list. Precompute
  // once per render instead, only when the Trend column is actually driving
  // the sort.
  const trendDirectionByTicker =
    sortKey === 'trend'
      ? Object.fromEntries(watchlist.map((ticker) => [ticker, computeMover(ticker).direction]))
      : null;

  const listFilterSet =
    listFilter !== 'any' ? new Set(customLists.find((l) => l.id === listFilter)?.tickers ?? []) : null;

  // A row either carries a real Composite Score or it's price-only. Making
  // that split visible up front beats a column full of unexplained "n/a".
  const scoredCount = watchlist.filter((t) => results[t]?.grade?.letter).length;
  const priceOnlyCount = watchlist.length - scoredCount;

  const filteredSortedRows = watchlist
    .map((ticker) => ({ ticker, r: results[ticker] || {} }))
    .filter(({ ticker, r }) => {
      if (listFilterSet && !listFilterSet.has(ticker)) return false;
      if (depthFilter === 'scored' && !r.grade?.letter) return false;
      if (marketCapFilter !== 'any') {
        if (marketCapBand(r.profile?.marketCapitalization) !== marketCapFilter) return false;
      }
      if (minGradeFilter !== 'any') {
        const rank = GRADE_RANK[r.grade?.letter] ?? 0;
        if (rank < GRADE_RANK[minGradeFilter]) return false;
      }
      return true;
    })
    .sort((a, b) => {
      let av;
      let bv;
      if (sortKey === 'ticker') {
        av = a.ticker;
        bv = b.ticker;
      } else if (sortKey === 'price') {
        av = a.r.quote?.c ?? -Infinity;
        bv = b.r.quote?.c ?? -Infinity;
      } else if (sortKey === 'changePct') {
        av = a.r.quote?.dp ?? -Infinity;
        bv = b.r.quote?.dp ?? -Infinity;
      } else if (sortKey === 'marketCap') {
        av = a.r.profile?.marketCapitalization ?? -Infinity;
        bv = b.r.profile?.marketCapitalization ?? -Infinity;
      } else if (sortKey === 'trend') {
        const rank = { up: 1, same: 0, down: -1 };
        av = rank[trendDirectionByTicker[a.ticker]] ?? -Infinity;
        bv = rank[trendDirectionByTicker[b.ticker]] ?? -Infinity;
      } else if (sortKey === 'quality') {
        av = a.r.quality?.score ?? -Infinity;
        bv = b.r.quality?.score ?? -Infinity;
      } else if (sortKey === 'value') {
        av = a.r.value?.score ?? -Infinity;
        bv = b.r.value?.score ?? -Infinity;
      } else if (sortKey === 'momentum') {
        av = a.r.momentum?.score ?? -Infinity;
        bv = b.r.momentum?.score ?? -Infinity;
      } else {
        av = a.r.grade?.score ?? -Infinity;
        bv = b.r.grade?.score ?? -Infinity;
      }
      if (av < bv) return -1 * sortDir;
      if (av > bv) return 1 * sortDir;
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(filteredSortedRows.length / PAGE_SIZE));
  const page = Math.min(currentPage, totalPages - 1);
  const rows = filteredSortedRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <Panel title="SCREENER" loading={false} areaClass="area-full">
      <form className="portfolio-toolbar" onSubmit={handleAdd} style={{ marginBottom: 8 }}>
        <input
          value={addInput}
          onChange={(e) => setAddInput(e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, ''))}
          placeholder="ADD TICKER"
          style={{ width: 130, textTransform: 'uppercase' }}
        />
        <button type="submit" disabled={!addInput}>
          + Add
        </button>
        <button type="button" onClick={() => setBulkOpen((v) => !v)}>
          Bulk Paste
        </button>
        <button type="button" onClick={handleAddAllSp500}>
          + Add All S&amp;P 500 ({SP500_COMPANIES.length})
        </button>
        <button type="button" onClick={handleAddAllBroad}>
          + Add All Broad List ({BROAD_TICKERS.length})
        </button>
        <button type="button" onClick={handleSaveAsList} disabled={watchlist.length === 0} title="Save the current watchlist as a named list, reusable from the Lists tab">
          Save as List
        </button>
        <span className="spacer" />
        <button type="button" onClick={handleClearWatchlist} disabled={watchlist.length === 0}>
          Clear Watchlist
        </button>
      </form>

      <div className="portfolio-toolbar" style={{ marginBottom: 8 }}>
        <span className="muted" style={{ fontSize: 11 }}>CUSTOM LIST:</span>
        {customLists.length > 0 ? (
          <select value={analyzeListId} onChange={(e) => setAnalyzeListId(e.target.value)}>
            {customLists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.tickers.length})
              </option>
            ))}
          </select>
        ) : (
          <span className="muted" style={{ fontSize: 11 }}>none yet -- build one in the Lists tab</span>
        )}
        <button
          type="button"
          className="amber"
          onClick={handleAnalyzeList}
          disabled={!apiKey || !analyzeListId || scanning}
          title="Pulls this list into the watchlist and scans whatever in it is new or stale"
        >
          Analyze
        </button>
      </div>

      {bulkOpen && (
        <form className="add-form" onSubmit={handleBulkAdd} style={{ marginBottom: 10 }}>
          <div className="add-form-field" style={{ gridColumn: '1 / -1' }}>
            <label>Paste tickers (comma, space, or newline separated)</label>
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={4}
              style={{ fontFamily: 'var(--font-mono)', fontSize: 12, resize: 'vertical' }}
              placeholder="AAPL MSFT GOOGL&#10;AMZN, NVDA"
            />
          </div>
          <div className="add-form-actions">
            <button type="button" onClick={() => setBulkOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="amber">
              Add List
            </button>
          </div>
        </form>
      )}

      <div className="portfolio-toolbar" style={{ marginBottom: 10 }}>
        <button
          type="button"
          className="amber"
          onClick={() => scanAll({ force: false })}
          disabled={!apiKey || staleCount === 0 || scanning}
          title="Only fetches tickers never scanned or scanned more than 24h ago"
        >
          {scanning
            ? `Scanning ${progress.done}/${progress.total}...`
            : staleCount === 0 && watchlist.length > 0
            ? 'All Up To Date'
            : `Scan Watchlist (${staleCount} new/stale)`}
        </button>
        <button
          type="button"
          onClick={() => scanAll({ force: true })}
          disabled={!apiKey || watchlist.length === 0 || scanning}
          title="Re-fetches every ticker regardless of when it was last scanned"
        >
          Rescan All
        </button>
        <span className="spacer" />
        <select value={marketCapFilter} onChange={(e) => { setMarketCapFilter(e.target.value); setCurrentPage(0); }}>
          {Object.entries(MARKET_CAP_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select value={minGradeFilter} onChange={(e) => { setMinGradeFilter(e.target.value); setCurrentPage(0); }}>
          {Object.entries(GRADE_FILTER_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select value={listFilter} onChange={(e) => { setListFilter(e.target.value); setCurrentPage(0); }}>
          <option value="any">Any List</option>
          {customLists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.tickers.length})
            </option>
          ))}
        </select>
        <select
          value={depthFilter}
          onChange={(e) => { setDepthFilter(e.target.value); setCurrentPage(0); }}
          title="Price-only rows have a live quote but no fundamentals, so no Composite Score can be computed for them"
        >
          <option value="any">Any Data Depth</option>
          <option value="scored">Fully scored only</option>
        </select>
      </div>

      {!apiKey && <p className="footnote">Set a Finnhub API key (gear icon) to scan your watchlist.</p>}
      {watchlist.length > 0 && (
        <p className="footnote">
          <span className="cyan">Data depth:</span> {scoredCount} of {watchlist.length} tickers have a full
          Composite Score
          {priceOnlyCount > 0 && (
            <>
              {' '}
              · <span className="amber">{priceOnlyCount} are price-only</span> (live quote and market cap, but no
              fundamentals — so no Grade/Quality/Value/Momentum). Mostly broader-coverage names sourced from the
              Google Sheet, plus anything not yet scanned. Use "Fully scored only" above to hide them
            </>
          )}
          .
        </p>
      )}
      {watchlist.length > 20 && staleCount > 0 && (
        <p className="footnote">
          {staleCount} of {watchlist.length} tickers are new or scanned more than 24h ago — at Finnhub's free-tier
          rate limit, scanning them takes roughly {Math.ceil((staleCount * 3) / 55)} minute(s). Results fill in as
          each ticker finishes and are saved, so a page reload or tab switch won't lose progress.
        </p>
      )}

      {watchlist.length === 0 ? (
        <div className="empty-state">No tickers in your watchlist yet. Add one above, then Scan Watchlist.</div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th className="sortable" onClick={() => handleSort('ticker')}>
                    Ticker {sortKey === 'ticker' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right sortable" onClick={() => handleSort('price')}>
                    Price {sortKey === 'price' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right sortable" onClick={() => handleSort('changePct')}>
                    Chg % {sortKey === 'changePct' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right" title="Last 30 scanned closes -- only available for tickers scanned in this browser, not background/Sheets-sourced rows">
                    30D
                  </th>
                  <th className="right sortable" onClick={() => handleSort('marketCap')}>
                    Market Cap {sortKey === 'marketCap' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right sortable" onClick={() => handleSort('grade')}>
                    Grade {sortKey === 'grade' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right" title="Grade relabeled: A+/A -> BUY, B/C -> HOLD, D/F -> SELL. Not a separate model.">
                    Signal
                  </th>
                  <th className="right sortable" onClick={() => handleSort('trend')}>
                    Trend {sortKey === 'trend' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right sortable" onClick={() => handleSort('quality')}>
                    Quality {sortKey === 'quality' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right sortable" onClick={() => handleSort('value')}>
                    Value {sortKey === 'value' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th className="right sortable" onClick={() => handleSort('momentum')}>
                    Momentum {sortKey === 'momentum' ? (sortDir === 1 ? '▲' : '▼') : ''}
                  </th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ ticker, r }) => {
                  const mover = computeMover(ticker);
                  return (
                    <tr key={ticker} onClick={() => onOpenTicker?.(ticker)} style={{ cursor: 'pointer' }}>
                      <td>
                        {ticker}
                        {heldPct[ticker] != null && (
                          <span
                            className={`held-badge ${concentrationClass(heldPct[ticker])}`}
                            title={`You already hold this — ${heldPct[ticker].toFixed(1)}% of your portfolio's cost basis`}
                          >
                            HELD {heldPct[ticker].toFixed(0)}%
                          </span>
                        )}
                      </td>
                      <td className="right num">
                        {r.loading ? <span className="cursor-blink">▮</span> : fmtPrice(r.quote?.c) ?? <span className="na">n/a</span>}
                      </td>
                      <td className={`right num ${colorClassForSign(r.quote?.dp)}`}>
                        {r.loading ? '' : fmtPct(r.quote?.dp) ?? <span className="na">n/a</span>}
                      </td>
                      <td className="right">
                        <Sparkline values={r.sparkline} />
                      </td>
                      <td className="right num">{fmtMarketCapFromMillions(r.profile?.marketCapitalization) ?? <span className="na">n/a</span>}</td>
                      <td
                        className={`right ${gradeColorClass(r.grade?.letter)}`}
                        style={{ fontWeight: 700 }}
                        title={
                          r.error
                            ? undefined
                            : r.grade?.letter
                              ? `scanned ${fmtDateTime(r.scannedAt)}${isStale(ticker) ? ' (stale)' : ''}`
                              : r.quote
                                ? 'Price-only row — no fundamentals available, so no Composite Score can be computed'
                                : 'Not yet scanned'
                        }
                      >
                        {r.error ? (
                          <span className="na">err</span>
                        ) : r.grade?.letter ?? (
                          <span className="na">{r.quote ? 'price only' : 'n/a'}</span>
                        )}
                      </td>
                      <td className={`right ${signalColorClass(computeSignal(r.grade?.letter))}`} style={{ fontWeight: 700 }}>
                        {r.error ? <span className="na">err</span> : computeSignal(r.grade?.letter) ?? <span className="na">n/a</span>}
                      </td>
                      <td className="right">
                        <TrendArrow direction={mover.direction} />
                      </td>
                      <td className={`right num ${scoreColorClass(r.quality?.score)}`}>
                        {r.quality?.score != null ? Math.round(r.quality.score) : <span className="na">n/a</span>}
                      </td>
                      <td className={`right num ${scoreColorClass(r.value?.score)}`}>
                        {r.value?.score != null ? Math.round(r.value.score) : <span className="na">n/a</span>}
                      </td>
                      <td className={`right num ${scoreColorClass(r.momentum?.score)}`}>
                        {r.momentum?.score != null ? Math.round(r.momentum.score) : <span className="na">n/a</span>}
                      </td>
                      <td onClick={(e) => e.stopPropagation()} style={{ cursor: 'default', whiteSpace: 'nowrap' }}>
                        <AddToListButton ticker={ticker} small />{' '}
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleRemove(ticker)}
                        >
                          Del
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="portfolio-toolbar" style={{ marginTop: 10 }}>
            <button type="button" onClick={() => setCurrentPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
              ← Prev
            </button>
            <span className="muted">
              Page {page + 1} of {totalPages} · {filteredSortedRows.length} of {watchlist.length} tickers
            </span>
            <button type="button" onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
              Next →
            </button>
          </div>
        </>
      )}
      <p className="footnote">
        Click a row to open it in the Terminal tab. Scans are rate-limited to stay under Finnhub's free-tier cap, so a
        large watchlist may take a while — but results are saved to this browser as they come in, so they survive a
        page reload or switching tabs, and "Scan Watchlist" only re-fetches tickers that are new or scanned more than
        24h ago (hover a Grade cell to see when it was last scanned). Use "Rescan All" to force a fresh pull on
        everything. Grades use the same Composite Score as the Terminal tab. Signal is that Grade relabeled (A+/A →
        BUY, B/C → HOLD, D/F → SELL) — not a separate model, and informational only, not a trade recommendation.
        "Analyze" pulls a custom list (built in
        the <strong>Lists</strong> tab) into the watchlist and immediately scans whatever's new or stale in it; the
        "Any List" filter next to Market Cap/Grade narrows the table below to just one custom list's tickers without
        removing the rest of your watchlist. To add a single S&amp;P 500 sector or one of the broader-coverage
        batches instead of everything at once, also use the Lists tab. Broader
        coverage (NASDAQ/NYSE names beyond the S&amp;P 500, junk securities like rights/warrants/units filtered out)
        comes from a published Google Sheet using live <code>GOOGLEFINANCE()</code> formulas, fetched by the same
        background scan as everything else — real price/market-cap/52-week data, but always "n/a" for Grade/Quality/
        Value/Momentum, since a Composite Score needs fundamentals (margins, growth, ROE) that source doesn't provide.
      </p>
    </Panel>
  );
}
