import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Panel from './Panel.jsx';
import GradeHoverCard from './GradeHoverCard.jsx';
import { getQuote, getProfile, getMetrics } from '../lib/finnhub.js';
import { getCandles } from '../lib/candles.js';
import { computeTechnicals } from '../lib/technicals.js';
import { computeQualityScore, computeValueScore, computeMomentumScore, computeOverallGrade } from '../lib/scoring.js';
import { loadCompareTickers, saveCompareTickers, MAX_COMPARE } from '../lib/compareList.js';
import { gradeColorClass, scoreColorClass, computeSignal, signalColorClass } from '../lib/gradeDisplay.js';
import { fmtPrice, fmtPct, fmtMarketCapFromMillions, colorClassForSign } from '../lib/format.js';

const ROWS = [
  { label: 'Price', get: (r) => fmtPrice(r.quote?.c), cls: (r) => colorClassForSign(r.quote?.dp) },
  { label: 'Chg %', get: (r) => fmtPct(r.quote?.dp), cls: (r) => colorClassForSign(r.quote?.dp) },
  { label: 'Market Cap', get: (r) => fmtMarketCapFromMillions(r.profile?.marketCapitalization) },
  { label: 'Grade', get: (r) => r.grade?.letter, cls: (r) => gradeColorClass(r.grade?.letter), bold: true },
  {
    label: 'Signal',
    get: (r) => computeSignal(r.grade?.letter),
    cls: (r) => signalColorClass(computeSignal(r.grade?.letter)),
    bold: true,
  },
  { label: 'Quality', get: (r) => (r.quality?.score != null ? Math.round(r.quality.score) : null), cls: (r) => scoreColorClass(r.quality?.score) },
  { label: 'Value', get: (r) => (r.value?.score != null ? Math.round(r.value.score) : null), cls: (r) => scoreColorClass(r.value?.score) },
  { label: 'Momentum', get: (r) => (r.momentum?.score != null ? Math.round(r.momentum.score) : null), cls: (r) => scoreColorClass(r.momentum?.score) },
  { label: 'P/E', get: (r) => (r.value?.inputs?.pe != null ? `${r.value.inputs.pe.toFixed(1)}x` : null) },
  { label: 'P/S', get: (r) => (r.value?.inputs?.ps != null ? `${r.value.inputs.ps.toFixed(1)}x` : null) },
  { label: 'PEG', get: (r) => (r.value?.inputs?.peg != null ? r.value.inputs.peg.toFixed(2) : null) },
  { label: 'Rev Growth', get: (r) => fmtPct(r.quality?.inputs?.revenueGrowth), cls: (r) => colorClassForSign(r.quality?.inputs?.revenueGrowth) },
  { label: 'Net Margin', get: (r) => fmtPct(r.quality?.inputs?.netMargin), cls: (r) => colorClassForSign(r.quality?.inputs?.netMargin) },
  { label: 'ROE', get: (r) => fmtPct(r.quality?.inputs?.roe), cls: (r) => colorClassForSign(r.quality?.inputs?.roe) },
];

export default function ComparePanel({ apiKey, fredKey, macroScore, onOpenTicker, active, scoreWeights }) {
  const [tickers, setTickers] = useState(() => loadCompareTickers());
  const [addInput, setAddInput] = useState('');
  const [results, setResults] = useState({});
  const [loadingTickers, setLoadingTickers] = useState(() => new Set());
  const [hoverGrade, setHoverGrade] = useState(null); // { ticker, rect }

  useEffect(() => {
    saveCompareTickers(tickers);
  }, [tickers]);

  // Compare can also be built up via the "+ Compare" quick-add button in
  // the Terminal header, which writes straight to localStorage the same
  // way custom lists do -- pick that up whenever this tab becomes active.
  useEffect(() => {
    if (active) setTickers(loadCompareTickers());
  }, [active]);

  async function fetchTicker(ticker) {
    if (!apiKey) return;
    setLoadingTickers((prev) => new Set(prev).add(ticker));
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
        // Momentum sub-score just excludes this input -- not fatal.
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

      setResults((prev) => ({ ...prev, [ticker]: { quote, profile, quality, value, momentum, grade, error: false } }));
    } catch {
      setResults((prev) => ({ ...prev, [ticker]: { error: true } }));
    } finally {
      setLoadingTickers((prev) => {
        const next = new Set(prev);
        next.delete(ticker);
        return next;
      });
    }
  }

  // Fetches whatever's in the list but not yet in results -- covers both a
  // freshly-added ticker and a persisted list picked up on mount/tab-switch.
  useEffect(() => {
    for (const ticker of tickers) {
      if (!results[ticker] && !loadingTickers.has(ticker)) fetchTicker(ticker);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers, apiKey]);

  function handleAdd(e) {
    e.preventDefault();
    const clean = addInput.trim().toUpperCase().replace(/[^A-Z0-9.]/g, '');
    if (!clean || tickers.includes(clean) || tickers.length >= MAX_COMPARE) return;
    setTickers((prev) => [...prev, clean]);
    setAddInput('');
  }

  function handleRemove(ticker) {
    setTickers((prev) => prev.filter((t) => t !== ticker));
    setResults((prev) => {
      const next = { ...prev };
      delete next[ticker];
      return next;
    });
  }

  return (
    <Panel title="Compare" loading={false} areaClass="area-full">
      <form className="portfolio-toolbar" onSubmit={handleAdd} style={{ marginBottom: 10 }}>
        <input
          value={addInput}
          onChange={(e) => setAddInput(e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, ''))}
          placeholder="ADD TICKER"
          style={{ width: 130, textTransform: 'uppercase' }}
        />
        <button type="submit" disabled={!addInput || tickers.length >= MAX_COMPARE}>
          + Add
        </button>
        <span className="muted" style={{ fontSize: 11 }}>
          {tickers.length}/{MAX_COMPARE} tickers
        </span>
      </form>

      {!apiKey && <p className="footnote">Set a Finnhub API key (gear icon) to compare tickers.</p>}

      {tickers.length === 0 ? (
        <div className="empty-state">
          No tickers to compare yet. Add up to {MAX_COMPARE} above, or use "+ Compare" next to any
          loaded ticker in the Terminal tab.
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                {tickers.map((ticker) => (
                  <th key={ticker} className="right">
                    <span className="cyan compare-col-ticker" onClick={() => onOpenTicker?.(ticker)}>
                      {ticker}
                    </span>{' '}
                    <button type="button" className="icon-btn" onClick={() => handleRemove(ticker)}>
                      ✕
                    </button>
                    {loadingTickers.has(ticker) && <span className="cursor-blink"> ▮</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  {tickers.map((ticker) => {
                    const r = results[ticker];
                    const val = r && !r.error ? row.get(r) : null;
                    const cellContent = r?.error ? (
                      <span className="na">err</span>
                    ) : (
                      val ?? <span className="na">n/a</span>
                    );
                    return (
                      <td
                        key={ticker}
                        className={`right num ${r && !r.error ? row.cls?.(r) ?? '' : ''}`}
                        style={row.bold ? { fontWeight: 700 } : undefined}
                      >
                        {row.label === 'Grade' && r && !r.error ? (
                          <span
                            className="grade-hover-trigger"
                            onMouseEnter={(e) => setHoverGrade({ ticker, rect: e.currentTarget.getBoundingClientRect() })}
                            onMouseLeave={() => setHoverGrade((prev) => (prev?.ticker === ticker ? null : prev))}
                          >
                            {cellContent}
                          </span>
                        ) : (
                          cellContent
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="footnote">
        Compare up to {MAX_COMPARE} tickers side by side. Click a ticker's column header to open it in
        the Terminal tab. Grade/Quality/Value/Momentum use the same Composite Score as the Terminal tab. Signal is
        that Grade relabeled (A+/A → BUY, B/C → HOLD, D/F → SELL) — not a separate model. Hover a Grade to see how
        the four sub-scores blend into it. Informational only, not a trade recommendation.
      </p>

      {hoverGrade &&
        results[hoverGrade.ticker] &&
        createPortal(
          <div
            className="grade-hover-card"
            style={{
              position: 'fixed',
              top: hoverGrade.rect.bottom + 4,
              left: Math.max(8, Math.min(window.innerWidth - 248, hoverGrade.rect.right - 240)),
            }}
            onMouseEnter={() => setHoverGrade(hoverGrade)}
            onMouseLeave={() => setHoverGrade(null)}
          >
            <GradeHoverCard
              quality={results[hoverGrade.ticker].quality}
              value={results[hoverGrade.ticker].value}
              momentum={results[hoverGrade.ticker].momentum}
              macro={macroScore}
              grade={results[hoverGrade.ticker].grade}
              weights={scoreWeights?.grade}
              fredKeySet={Boolean(fredKey)}
            />
          </div>,
          document.body
        )}
    </Panel>
  );
}
