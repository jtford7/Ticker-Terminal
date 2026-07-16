import { useState } from 'react';
import Panel from './Panel.jsx';
import { getQuote, getProfile, getMetrics } from '../lib/finnhub.js';
import { getCandles } from '../lib/candles.js';
import { computeTechnicals } from '../lib/technicals.js';
import { computeQualityScore, computeValueScore, computeMomentumScore, computeOverallGrade } from '../lib/scoring.js';
import { recordSnapshot, computeMover } from '../lib/gradeHistory.js';
import { GRADE_RANK, scoreColorClass, gradeColorClass } from '../lib/gradeDisplay.js';
import { loadWatchlist, saveWatchlist, addToWatchlist, removeFromWatchlist } from '../lib/watchlist.js';
import { fmtPrice, fmtPct, fmtMarketCapFromMillions, colorClassForSign } from '../lib/format.js';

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

export default function ScreenerPanel({ apiKey, fredKey, macroScore, onOpenTicker }) {
  const [watchlist, setWatchlist] = useState(() => loadWatchlist());
  const [addInput, setAddInput] = useState('');
  const [results, setResults] = useState({});
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [marketCapFilter, setMarketCapFilter] = useState('any');
  const [minGradeFilter, setMinGradeFilter] = useState('any');
  const [sortKey, setSortKey] = useState('grade');
  const [sortDir, setSortDir] = useState(-1);

  function persistWatchlist(next) {
    setWatchlist(next);
    saveWatchlist(next);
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

  async function scanOne(ticker) {
    setResults((prev) => ({ ...prev, [ticker]: { ...(prev[ticker] || {}), loading: true, error: false } }));
    try {
      const [quote, profile, metrics] = await Promise.all([
        getQuote(ticker, apiKey),
        getProfile(ticker, apiKey),
        getMetrics(ticker, apiKey),
      ]);

      let technicals = null;
      try {
        const [candles, spy] = await Promise.all([getCandles(ticker, '2y'), getCandles('SPY', '2y')]);
        technicals = computeTechnicals(candles, spy);
      } catch {
        // Momentum sub-score just excludes this input -- not fatal to the scan.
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

      recordSnapshot(ticker, { score: grade.score, letter: grade.letter });

      setResults((prev) => ({
        ...prev,
        [ticker]: { quote, profile, quality, value, momentum, grade, loading: false, error: false },
      }));
    } catch {
      setResults((prev) => ({ ...prev, [ticker]: { loading: false, error: true } }));
    }
  }

  async function scanAll() {
    if (!apiKey || watchlist.length === 0 || scanning) return;
    setScanning(true);
    setProgress({ done: 0, total: watchlist.length });

    await Promise.allSettled(
      watchlist.map(async (ticker) => {
        await scanOne(ticker);
        setProgress((prev) => ({ done: prev.done + 1, total: watchlist.length }));
      })
    );

    setScanning(false);
  }

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => -d);
    } else {
      setSortKey(key);
      setSortDir(key === 'ticker' ? 1 : -1);
    }
  }

  const rows = watchlist
    .map((ticker) => ({ ticker, r: results[ticker] || {} }))
    .filter(({ r }) => {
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
      } else if (sortKey === 'marketCap') {
        av = a.r.profile?.marketCapitalization ?? -Infinity;
        bv = b.r.profile?.marketCapitalization ?? -Infinity;
      } else {
        av = a.r.grade?.score ?? -Infinity;
        bv = b.r.grade?.score ?? -Infinity;
      }
      if (av < bv) return -1 * sortDir;
      if (av > bv) return 1 * sortDir;
      return 0;
    });

  return (
    <Panel title="SCREENER" loading={false} areaClass="area-full">
      <form className="portfolio-toolbar" onSubmit={handleAdd} style={{ marginBottom: 10 }}>
        <input
          value={addInput}
          onChange={(e) => setAddInput(e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, ''))}
          placeholder="ADD TICKER"
          style={{ width: 130, textTransform: 'uppercase' }}
        />
        <button type="submit" disabled={!addInput}>
          + Add to Watchlist
        </button>
        <button type="button" className="amber" onClick={scanAll} disabled={!apiKey || watchlist.length === 0 || scanning}>
          {scanning ? `Scanning ${progress.done}/${progress.total}...` : 'Scan Watchlist'}
        </button>
        <span className="spacer" />
        <select value={marketCapFilter} onChange={(e) => setMarketCapFilter(e.target.value)}>
          {Object.entries(MARKET_CAP_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select value={minGradeFilter} onChange={(e) => setMinGradeFilter(e.target.value)}>
          {Object.entries(GRADE_FILTER_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </form>

      {!apiKey && <p className="footnote">Set a Finnhub API key (gear icon) to scan your watchlist.</p>}

      {watchlist.length === 0 ? (
        <div className="empty-state">No tickers in your watchlist yet. Add one above, then Scan Watchlist.</div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={() => handleSort('ticker')}>
                  Ticker {sortKey === 'ticker' ? (sortDir === 1 ? '▲' : '▼') : ''}
                </th>
                <th className="right">Price</th>
                <th className="right">Chg %</th>
                <th className="right sortable" onClick={() => handleSort('marketCap')}>
                  Market Cap {sortKey === 'marketCap' ? (sortDir === 1 ? '▲' : '▼') : ''}
                </th>
                <th className="right sortable" onClick={() => handleSort('grade')}>
                  Grade {sortKey === 'grade' ? (sortDir === 1 ? '▲' : '▼') : ''}
                </th>
                <th className="right">Trend</th>
                <th className="right">Quality</th>
                <th className="right">Value</th>
                <th className="right">Momentum</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ ticker, r }) => {
                const mover = computeMover(ticker);
                return (
                  <tr key={ticker} onClick={() => onOpenTicker?.(ticker)} style={{ cursor: 'pointer' }}>
                    <td>{ticker}</td>
                    <td className="right num">{r.loading ? <span className="cursor-blink">▮</span> : fmtPrice(r.quote?.c) ?? <span className="na">n/a</span>}</td>
                    <td className={`right num ${colorClassForSign(r.quote?.dp)}`}>
                      {r.loading ? '' : fmtPct(r.quote?.dp) ?? <span className="na">n/a</span>}
                    </td>
                    <td className="right num">{fmtMarketCapFromMillions(r.profile?.marketCapitalization) ?? <span className="na">n/a</span>}</td>
                    <td className={`right ${gradeColorClass(r.grade?.letter)}`} style={{ fontWeight: 700 }}>
                      {r.error ? <span className="na">err</span> : r.grade?.letter ?? <span className="na">n/a</span>}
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
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(ticker);
                        }}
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
      )}
      <p className="footnote">
        Click a row to open it in the Terminal tab. Scans are rate-limited to stay under Finnhub's free-tier cap, so a
        large watchlist may take a while. Grades use the same Composite Score as the Terminal tab.
      </p>
    </Panel>
  );
}
