import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Header from './components/Header.jsx';
import TickerTape from './components/TickerTape.jsx';
import ApiKeyModal from './components/ApiKeyModal.jsx';
import ChartPanel from './components/ChartPanel.jsx';
import MarketWirePanel from './components/MarketWirePanel.jsx';
import SnapshotPanel from './components/SnapshotPanel.jsx';
import FundamentalsPanel from './components/FundamentalsPanel.jsx';
import ValuationPanel from './components/ValuationPanel.jsx';
import TechnicalsPanel from './components/TechnicalsPanel.jsx';
import CatalystsPanel from './components/CatalystsPanel.jsx';
import PortfolioPanel from './components/PortfolioPanel.jsx';
import PeerComparisonPanel from './components/PeerComparisonPanel.jsx';
import ComparePanel from './components/ComparePanel.jsx';
import RecentlyViewedStrip from './components/RecentlyViewedStrip.jsx';
import QuickSearchStrip from './components/QuickSearchStrip.jsx';
import ScorePanel from './components/ScorePanel.jsx';
import OptionsLeanPanel from './components/OptionsLeanPanel.jsx';
import OptionsLeanHistoryPanel from './components/OptionsLeanHistoryPanel.jsx';
import OptionsChainPanel from './components/OptionsChainPanel.jsx';
import ScreenerPanel from './components/ScreenerPanel.jsx';
import ListsPanel from './components/ListsPanel.jsx';
import TrendsPanel from './components/TrendsPanel.jsx';
import { getApiKey, setApiKey as persistApiKey } from './lib/apiKey.js';
import { getFredKey, setFredKey as persistFredKey } from './lib/fredKey.js';
import {
  getQuote,
  getProfile,
  getMetrics,
  getEarningsCalendar,
  getCompanyNews,
  getRecommendationTrends,
  getPriceTarget,
} from './lib/finnhub.js';
import { getCandles } from './lib/candles.js';
import { computeTechnicals } from './lib/technicals.js';
import { getMacroSnapshot } from './lib/fred.js';
import { useLiveQuote } from './lib/useLiveQuote.js';
import { getEdgarFundamentals } from './lib/edgar.js';
import { findPeers } from './lib/peers.js';
import { recordRecentlyViewed, loadRecentlyViewed } from './lib/recentlyViewed.js';
import { computeMacroScore } from './lib/macroScore.js';
import { computeQualityScore, computeValueScore, computeMomentumScore, computeOverallGrade } from './lib/scoring.js';
import { loadScoreWeights, saveScoreWeights } from './lib/scoreWeights.js';
import { computeOptionsLean, OPTIONS_LEAN_HORIZONS } from './lib/optionsLean.js';
import { recordOptionsLeanSnapshot } from './lib/optionsLeanHistory.js';
import { daysBetween } from './lib/format.js';

const PANEL_KEYS = [
  'quote',
  'profile',
  'metrics',
  'technicals',
  'candles',
  'earnings',
  'news',
  'edgar',
  'peers',
  'recommendation',
  'priceTarget',
];

const TABS = [
  ['terminal', 'Terminal'],
  ['options', 'Options'],
  ['lists', 'Lists'],
  ['screener', 'Screener'],
  ['trends', 'Trends'],
  ['portfolio', 'Portfolio'],
  ['compare', 'Compare'],
];

// Grouped into a "More" dropdown in the tab bar so the main row doesn't show
// all seven tabs at once -- keyboard shortcuts (digit = TABS index) are
// unaffected since TABS itself is untouched, only how it's rendered changes.
const MORE_TAB_KEYS = ['lists', 'screener', 'trends'];

function isTypingTarget(el) {
  return Boolean(el) && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function emptyState(value) {
  return PANEL_KEYS.reduce((acc, k) => ({ ...acc, [k]: value }), {});
}

export default function App() {
  const [apiKey, setApiKeyState] = useState(() => getApiKey());
  const [fredKey, setFredKeyState] = useState(() => getFredKey());
  const [settingsOpen, setSettingsOpen] = useState(!getApiKey());
  const [scoreWeights, setScoreWeights] = useState(() => loadScoreWeights());
  const [activeTab, setActiveTab] = useState('terminal');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreMenuPos, setMoreMenuPos] = useState(null);
  const moreMenuWrapRef = useRef(null);
  const moreMenuPortalRef = useRef(null);
  const [optionsHorizon, setOptionsHorizon] = useState('short');

  const [inputValue, setInputValue] = useState('');
  const [loadedSymbol, setLoadedSymbol] = useState('');
  const [dataAge, setDataAge] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState(() => loadRecentlyViewed());
  const tickerInputRef = useRef(null);

  const [data, setData] = useState(emptyState(null));
  const [loading, setLoading] = useState(emptyState(false));
  const [errors, setErrors] = useState(emptyState(false));
  const [latestVolume, setLatestVolume] = useState(null);

  // Macro data is market-wide, not ticker-specific, so it's fetched once
  // (whenever the FRED key is set/changed) rather than on every ticker load.
  const [macroData, setMacroData] = useState(null);
  const [macroLoading, setMacroLoading] = useState(false);
  const [macroError, setMacroError] = useState(false);

  useEffect(() => {
    if (!fredKey) {
      setMacroData(null);
      setMacroError(false);
      return;
    }
    let cancelled = false;
    setMacroLoading(true);
    getMacroSnapshot(fredKey)
      .then((d) => {
        if (!cancelled) {
          setMacroData(d);
          setMacroError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setMacroError(true);
      })
      .finally(() => {
        if (!cancelled) setMacroLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fredKey]);

  function patchData(key, value) {
    setData((prev) => ({ ...prev, [key]: value }));
  }
  function patchLoading(key, value) {
    setLoading((prev) => ({ ...prev, [key]: value }));
  }
  function patchError(key, value) {
    setErrors((prev) => ({ ...prev, [key]: value }));
  }

  async function loadTicker(rawSymbol) {
    const symbol = rawSymbol.toUpperCase().trim();
    if (!symbol) return;

    setActiveTab('terminal');
    setLoadedSymbol(symbol);
    setRecentlyViewed(recordRecentlyViewed(symbol));
    setDataAge(null);
    setData(emptyState(null));
    setErrors(emptyState(false));
    setLoading(emptyState(true));
    setLatestVolume(null);

    if (!apiKey) {
      setLoading(emptyState(false));
      setErrors(emptyState(true));
      setSettingsOpen(true);
      return;
    }

    const tasks = [
      getQuote(symbol, apiKey)
        .then((d) => patchData('quote', d))
        .catch(() => patchError('quote', true))
        .finally(() => patchLoading('quote', false)),

      getProfile(symbol, apiKey)
        .then((d) => patchData('profile', d))
        .catch(() => patchError('profile', true))
        .finally(() => patchLoading('profile', false)),

      getMetrics(symbol, apiKey)
        .then((d) => patchData('metrics', d))
        .catch(() => patchError('metrics', true))
        .finally(() => patchLoading('metrics', false)),

      getEarningsCalendar(symbol, apiKey)
        .then((d) => patchData('earnings', d))
        .catch(() => patchError('earnings', true))
        .finally(() => patchLoading('earnings', false)),

      getCompanyNews(symbol, apiKey)
        .then((d) => patchData('news', d))
        .catch(() => patchError('news', true))
        .finally(() => patchLoading('news', false)),

      getRecommendationTrends(symbol, apiKey)
        .then((d) => patchData('recommendation', d))
        .catch(() => patchError('recommendation', true))
        .finally(() => patchLoading('recommendation', false)),

      getPriceTarget(symbol, apiKey)
        .then((d) => patchData('priceTarget', d))
        .catch(() => patchError('priceTarget', true))
        .finally(() => patchLoading('priceTarget', false)),

      // SEC EDGAR needs no API key, but only gets fetched alongside everything
      // else here (behind the Finnhub-key gate above) since it's a
      // supplement to Finnhub's data, not a standalone path -- see
      // src/lib/edgar.js for why these are annual (10-K) figures, not TTM.
      getEdgarFundamentals(symbol)
        .then((d) => patchData('edgar', d))
        .catch(() => patchError('edgar', true))
        .finally(() => patchLoading('edgar', false)),

      (async () => {
        try {
          // Fetch 2y of history even though only ~1y of MAs/returns are shown --
          // a 252-trading-day (12M) lookback needs more than exactly 1y of candles.
          const [candles, spy] = await Promise.all([getCandles(symbol, '2y'), getCandles('SPY', '2y')]);
          const tech = computeTechnicals(candles, spy);
          setLatestVolume(candles.volumes?.[candles.volumes.length - 1] ?? null);
          patchData('technicals', tech);
          patchData('candles', candles);
        } catch {
          patchError('technicals', true);
          patchError('candles', true);
        } finally {
          patchLoading('technicals', false);
          patchLoading('candles', false);
        }
      })(),

      // Peer comparison (BBG's "RV" function, roughly) -- only covers S&P
      // 500 constituents since that's the only universe with sector data
      // available client-side; see src/lib/peers.js. Metrics only, no
      // per-peer quote call: this is a relative-valuation comparison, not
      // a price display, and every peer call here shares the same Finnhub
      // rate-limit queue as the ticker tape's ~49-symbol REST seed, which
      // can otherwise back up badly on a cold page load -- halving the
      // per-peer call count matters more than showing a redundant price.
      (async () => {
        const peerTickers = findPeers(symbol, 5);
        if (peerTickers.length === 0) {
          patchData('peers', []);
          patchLoading('peers', false);
          return;
        }
        const settled = await Promise.allSettled(
          peerTickers.map(async (peerTicker) => {
            const metrics = await getMetrics(peerTicker, apiKey);
            const value = computeValueScore(metrics, { valueGroupWeights: scoreWeights.valueGroups });
            return { ticker: peerTicker, ...value.inputs, score: value.score };
          })
        );
        const peers = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
        if (peers.length === 0) patchError('peers', true);
        patchData('peers', peers);
        patchLoading('peers', false);
      })(),
    ];

    await Promise.allSettled(tasks);
    setDataAge(new Date());
  }

  // Live price for whatever's loaded in the Terminal tab, over the same
  // shared Finnhub WebSocket the ticker tape uses (src/lib/liveQuotes.js) --
  // genuinely real-time trades, replacing the REST-polling approach this
  // used before. `dataAge` intentionally isn't touched by live ticks; it
  // still reflects when the rest of the panel data (fundamentals etc.) was
  // last fetched, while the price itself gets its own "live" indicator.
  const liveQuote = useLiveQuote(apiKey, loadedSymbol);
  const displayQuote =
    data.quote && liveQuote
      ? {
          ...data.quote,
          c: liveQuote.price,
          d: data.quote.pc != null ? liveQuote.price - data.quote.pc : data.quote.d,
          dp: data.quote.pc ? ((liveQuote.price - data.quote.pc) / data.quote.pc) * 100 : data.quote.dp,
        }
      : data.quote;

  // Keyboard-first navigation: "/" jumps to the ticker input from anywhere
  // (common web-app convention), 1-N switch tabs -- both ignored while
  // already typing in a field so this doesn't hijack normal input.
  useEffect(() => {
    function handleKeyDown(e) {
      if (isTypingTarget(document.activeElement)) return;
      if (e.key === '/') {
        e.preventDefault();
        tickerInputRef.current?.focus();
        tickerInputRef.current?.select();
        return;
      }
      const digit = Number(e.key);
      if (Number.isInteger(digit) && digit >= 1 && digit <= TABS.length) {
        setActiveTab(TABS[digit - 1][0]);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!moreMenuOpen) return;
    function handleOutsideClick(e) {
      const inWrap = moreMenuWrapRef.current?.contains(e.target);
      const inPortal = moreMenuPortalRef.current?.contains(e.target);
      if (!inWrap && !inPortal) setMoreMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [moreMenuOpen]);

  function openTicker(ticker) {
    setInputValue(ticker);
    loadTicker(ticker);
  }

  function handleSaveApiKey(key, newFredKey, newWeights) {
    persistApiKey(key);
    setApiKeyState(key);
    persistFredKey(newFredKey);
    setFredKeyState(newFredKey);
    if (newWeights) {
      saveScoreWeights(newWeights);
      setScoreWeights(newWeights);
    }
    setSettingsOpen(false);
  }

  // Finnhub's own sector label for the loaded ticker, used to skip ratios
  // that are structurally meaningless for financials (see scoring.js).
  const loadedSector = data.profile?.finnhubIndustry ?? null;
  const qualityScore = computeQualityScore(data.metrics, { sector: loadedSector });
  const valueScore = computeValueScore(data.metrics, {
    sector: loadedSector,
    valueGroupWeights: scoreWeights.valueGroups,
  });
  const momentumScore = computeMomentumScore(data.technicals);
  const macroScore = computeMacroScore(macroData);
  const overallGrade = computeOverallGrade(
    {
      quality: qualityScore.score,
      value: valueScore.score,
      momentum: momentumScore.score,
      macro: fredKey ? macroScore.score : null,
    },
    scoreWeights.grade
  );
  const nextEarnings = data.earnings?.earningsCalendar?.[0] || null;
  const daysToEarnings = nextEarnings ? daysBetween(new Date(), nextEarnings.date) : null;
  // Short (30D) / Medium (180D) / Long (360D) -- each its own direction,
  // conviction, strike band, and expiration. See src/lib/optionsLean.js for
  // how the technical leg's inputs (and its blend weight against the
  // Quality+Value financial leg) change per horizon.
  const optionsLean = computeOptionsLean({
    technicals: data.technicals,
    quality: qualityScore,
    value: valueScore,
    price: displayQuote?.c,
    todayChangePct: displayQuote?.dp,
    daysToEarnings,
  });
  const selectedLean = optionsLean[optionsHorizon];

  // One snapshot per ticker per horizon per day, recorded whenever a fully
  // computed lean is on screen -- there's no bulk background scan for this
  // (unlike the Composite Grade), so history only accumulates for tickers
  // actually viewed in the Terminal tab. All three horizons are recorded
  // together (they're already computed above) so tracking works for
  // whichever horizon you look at later, not just the one selected today.
  useEffect(() => {
    if (!loadedSymbol) return;
    for (const horizon of Object.keys(optionsLean)) {
      const lean = optionsLean[horizon];
      if (lean.bias == null || lean.finalScore == null) continue;
      recordOptionsLeanSnapshot(loadedSymbol, horizon, {
        score: lean.finalScore,
        bias: lean.bias,
        conviction: lean.conviction?.label ?? null,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loadedSymbol,
    optionsLean.short.bias,
    optionsLean.short.finalScore,
    optionsLean.medium.bias,
    optionsLean.medium.finalScore,
    optionsLean.long.bias,
    optionsLean.long.finalScore,
  ]);

  return (
    <div className="app">
      <TickerTape apiKey={apiKey} onOpenTicker={openTicker} />
      <Header
        inputValue={inputValue}
        onInputChange={setInputValue}
        onSubmit={loadTicker}
        loadedSymbol={loadedSymbol}
        quote={displayQuote}
        live={Boolean(liveQuote)}
        profile={data.profile}
        dataAge={dataAge}
        headerLoading={loading.quote}
        apiKeySet={Boolean(apiKey)}
        onOpenSettings={() => setSettingsOpen(true)}
        tickerInputRef={tickerInputRef}
      />

      <div className="tab-bar">
        {TABS.map(([key, label], i) => {
          if (MORE_TAB_KEYS.includes(key)) {
            if (key !== MORE_TAB_KEYS[0]) return null;
            const moreActive = MORE_TAB_KEYS.includes(activeTab);
            const activeLabel = TABS.find(([k]) => k === activeTab)?.[1];
            return (
              <div className="tab-more-wrap" key="more" ref={moreMenuWrapRef}>
                <button
                  type="button"
                  className={`tab-button ${moreActive ? 'active' : ''}`}
                  onClick={() => {
                    if (!moreMenuOpen && moreMenuWrapRef.current) {
                      const rect = moreMenuWrapRef.current.getBoundingClientRect();
                      setMoreMenuPos({ top: rect.bottom + 4, left: rect.left });
                    }
                    setMoreMenuOpen((v) => !v);
                  }}
                >
                  {moreActive ? activeLabel : 'More'} ▾
                </button>
                {moreMenuOpen &&
                  moreMenuPos &&
                  createPortal(
                    <div
                      className="tab-more-menu"
                      ref={moreMenuPortalRef}
                      style={{ position: 'fixed', top: moreMenuPos.top, left: moreMenuPos.left }}
                    >
                      {TABS.filter(([k]) => MORE_TAB_KEYS.includes(k)).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          className={activeTab === k ? 'active' : ''}
                          onClick={() => {
                            setActiveTab(k);
                            setMoreMenuOpen(false);
                          }}
                          title={`Press ${TABS.findIndex(([tk]) => tk === k) + 1} from anywhere to jump here`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>,
                    document.body
                  )}
              </div>
            );
          }
          return (
            <button
              key={key}
              type="button"
              className={`tab-button ${activeTab === key ? 'active' : ''}`}
              onClick={() => setActiveTab(key)}
              title={`Press ${i + 1} from anywhere to jump here`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* All tabs stay mounted once visited (hidden via CSS, not unmounted)
          so an in-progress Screener scan survives switching tabs instead of
          being silently orphaned mid-scan. */}
      <div style={{ display: activeTab === 'terminal' ? 'block' : 'none' }}>
        <div className="quick-search-row">
          <QuickSearchStrip current={loadedSymbol} onOpenTicker={openTicker} />
          <RecentlyViewedStrip tickers={recentlyViewed} current={loadedSymbol} onOpenTicker={openTicker} />
        </div>

        {loadedSymbol && (
          <ScorePanel
            quality={qualityScore}
            value={valueScore}
            momentum={momentumScore}
            macro={macroScore}
            grade={overallGrade}
            loading={loading.metrics || loading.technicals || macroLoading}
            fredKeySet={Boolean(fredKey) && !macroError}
            weights={scoreWeights}
            sector={loadedSector}
          />
        )}

        {loadedSymbol ? (
          <div className="terminal-grid">
            <ChartPanel candles={data.candles} loading={loading.candles} error={errors.candles} />
            <SnapshotPanel
              quote={displayQuote}
              profile={data.profile}
              metrics={data.metrics}
              latestVolume={latestVolume}
              loading={loading.quote || loading.profile || loading.metrics}
              error={errors.quote || errors.profile || errors.metrics}
            />
            <FundamentalsPanel
              metrics={data.metrics}
              edgar={data.edgar}
              loading={loading.metrics}
              error={errors.metrics}
            />
            <ValuationPanel metrics={data.metrics} loading={loading.metrics} error={errors.metrics} />
            <TechnicalsPanel technicals={data.technicals} loading={loading.technicals} error={errors.technicals} />
            <CatalystsPanel
              earnings={data.earnings}
              news={data.news}
              recommendation={data.recommendation}
              priceTarget={data.priceTarget}
              price={displayQuote?.c}
              loading={loading.earnings || loading.news}
              error={errors.earnings && errors.news}
            />
            <PeerComparisonPanel peers={data.peers} loading={loading.peers} onOpenTicker={openTicker} />
          </div>
        ) : (
          <div className="panel area-intro-standalone">
            <div className="empty-state">Enter a ticker above and press Load to populate the terminal.</div>
          </div>
        )}

        <MarketWirePanel apiKey={apiKey} />
      </div>

      <div style={{ display: activeTab === 'options' ? 'block' : 'none' }}>
        <QuickSearchStrip current={loadedSymbol} onOpenTicker={openTicker} />
        <div className="horizon-selector">
          {Object.entries(OPTIONS_LEAN_HORIZONS).map(([key, config]) => (
            <button
              key={key}
              type="button"
              className={`horizon-chip ${optionsHorizon === key ? 'active' : ''}`}
              onClick={() => setOptionsHorizon(key)}
              title={`${config.label}: ${Math.round(config.technicalWeight * 100)}% technicals / ${Math.round(config.financialWeight * 100)}% long-term financials`}
            >
              {config.label}
            </button>
          ))}
        </div>
        {loadedSymbol ? (
          <>
            <OptionsLeanPanel lean={selectedLean} loading={loading.metrics || loading.technicals || loading.earnings} />
            <OptionsChainPanel
              symbol={loadedSymbol}
              active={activeTab === 'options'}
              bias={selectedLean.bias}
              price={displayQuote?.c}
              targetDte={selectedLean.dte}
            />
          </>
        ) : (
          <div className="panel area-full">
            <div className="empty-state">Load a ticker in the Terminal tab to see its Options Lean here.</div>
          </div>
        )}
        <OptionsLeanHistoryPanel loadedSymbol={loadedSymbol} horizon={optionsHorizon} onOpenTicker={openTicker} />
      </div>

      <div style={{ display: activeTab === 'lists' ? 'block' : 'none' }}>
        <ListsPanel onOpenTicker={openTicker} active={activeTab === 'lists'} />
      </div>

      <div style={{ display: activeTab === 'screener' ? 'block' : 'none' }}>
        <ScreenerPanel
          apiKey={apiKey}
          fredKey={fredKey}
          macroScore={macroScore}
          onOpenTicker={openTicker}
          active={activeTab === 'screener'}
          scoreWeights={scoreWeights}
        />
      </div>

      <div style={{ display: activeTab === 'trends' ? 'block' : 'none' }}>
        <TrendsPanel onOpenTicker={openTicker} />
      </div>

      <div style={{ display: activeTab === 'portfolio' ? 'block' : 'none' }}>
        <PortfolioPanel apiKey={apiKey} />
      </div>

      <div style={{ display: activeTab === 'compare' ? 'block' : 'none' }}>
        <ComparePanel
          apiKey={apiKey}
          fredKey={fredKey}
          macroScore={macroScore}
          onOpenTicker={openTicker}
          active={activeTab === 'compare'}
          scoreWeights={scoreWeights}
        />
      </div>

      {settingsOpen && (
        <ApiKeyModal
          initialKey={apiKey}
          initialFredKey={fredKey}
          initialWeights={scoreWeights}
          onSave={handleSaveApiKey}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
