import { useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import TickerTape from './components/TickerTape.jsx';
import Sidebar, { ALL_PAGES } from './components/Sidebar.jsx';
import StatHeader from './components/StatHeader.jsx';
import ApiKeyModal from './components/ApiKeyModal.jsx';
import ChartPanel from './components/ChartPanel.jsx';
import MarketWirePanel from './components/MarketWirePanel.jsx';
import SnapshotPanel from './components/SnapshotPanel.jsx';
import FundamentalsPanel from './components/FundamentalsPanel.jsx';
import ValuationPanel from './components/ValuationPanel.jsx';
import TechnicalsPanel from './components/TechnicalsPanel.jsx';
import CatalystsPanel from './components/CatalystsPanel.jsx';
import WeekRangePanel from './components/WeekRangePanel.jsx';
import MacroBackdropPanel from './components/MacroBackdropPanel.jsx';
import PortfolioPanel from './components/PortfolioPanel.jsx';
import PeerComparisonPanel from './components/PeerComparisonPanel.jsx';
import ComparePanel from './components/ComparePanel.jsx';
import RecentlyViewedStrip from './components/RecentlyViewedStrip.jsx';
import QuickSearchStrip from './components/QuickSearchStrip.jsx';
import OptionsLeanPanel from './components/OptionsLeanPanel.jsx';
import OptionsLeanHistoryPanel from './components/OptionsLeanHistoryPanel.jsx';
import OptionsChainPanel from './components/OptionsChainPanel.jsx';
import VolatilityPanel from './components/VolatilityPanel.jsx';
import OpportunitiesPanel from './components/OpportunitiesPanel.jsx';
import StrategiesPanel from './components/StrategiesPanel.jsx';
import ValuationModelPanel from './components/ValuationModelPanel.jsx';
import ScreenerPanel from './components/ScreenerPanel.jsx';
import ListsPanel from './components/ListsPanel.jsx';
import TrendsPanel from './components/TrendsPanel.jsx';
import { getApiKey, setApiKey as persistApiKey } from './lib/apiKey.js';
import { getFredKey, setFredKey as persistFredKey } from './lib/fredKey.js';
import { getMarketDataKey, setMarketDataKey as persistMarketDataKey } from './lib/marketDataKey.js';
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
import { computeRealizedVol } from './lib/volatility.js';
import { pick, KEYS, metricRoot } from './lib/metrics.js';
import { getMacroSnapshot } from './lib/fred.js';
import { useLiveQuote } from './lib/useLiveQuote.js';
import { getEdgarFundamentals, computeEdgarFundamentals } from './lib/edgar.js';
import { findPeers } from './lib/peers.js';
import { recordRecentlyViewed, loadRecentlyViewed } from './lib/recentlyViewed.js';
import { computeMacroScore } from './lib/macroScore.js';
import { computeQualityScore, computeValueScore, computeMomentumScore, computeOverallGrade } from './lib/scoring.js';
import { loadScoreWeights, saveScoreWeights } from './lib/scoreWeights.js';
import { computeOptionsLean, OPTIONS_LEAN_HORIZONS } from './lib/optionsLean.js';
import { recordOptionsLeanSnapshot } from './lib/optionsLeanHistory.js';
import {
  fetchOptionsChain,
  computeAtmIv,
  DEFAULT_MIN_OPEN_INTEREST,
  DEFAULT_MIN_VOLUME,
  STRIKE_LIMIT,
} from './lib/optionsChain.js';
import { getAvailableExpirations, filterByExpiration } from './lib/optionsExpirations.js';
import ExpirationToggle from './components/ExpirationToggle.jsx';
import { daysBetween, fmtDate } from './lib/format.js';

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

// Pages that fetch a real options chain (a metered MarketData.app call) --
// visiting any one of these triggers the shared chain fetch in App, cached
// per symbol+DTE so switching between them doesn't refetch.
const OPTIONS_CHAIN_PAGES = ['opportunities', 'volatility', 'strategies', 'chain'];

// Pages that show the persistent stat-tile header + quick-search row (i.e.
// every page whose content is scoped to whatever ticker is loaded).
const TICKER_SCOPED_PAGES = [
  'opportunities',
  'overview',
  'volatility',
  'valuation',
  'strategies',
  'earnings',
  'chain',
  'news',
];

function isTypingTarget(el) {
  return Boolean(el) && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function emptyState(value) {
  return PANEL_KEYS.reduce((acc, k) => ({ ...acc, [k]: value }), {});
}

export default function App() {
  const [apiKey, setApiKeyState] = useState(() => getApiKey());
  const [fredKey, setFredKeyState] = useState(() => getFredKey());
  const [marketDataKey, setMarketDataKeyState] = useState(() => getMarketDataKey());
  const [settingsOpen, setSettingsOpen] = useState(!getApiKey());
  const [scoreWeights, setScoreWeights] = useState(() => loadScoreWeights());
  const [activePage, setActivePage] = useState('overview');
  const [optionsHorizon, setOptionsHorizon] = useState('short');

  // Shared options chain -- fetched once per symbol+DTE and reused across
  // the Opportunities/Volatility/Strategies/Chain pages instead of each
  // fetching it separately (see OPTIONS_CHAIN_PAGES above).
  const [chain, setChain] = useState(null);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState(null);
  const lastChainKeyRef = useRef(null);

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

  // VIX and SPY are market-wide, not ticker-specific -- fetched once (like
  // macro data above) rather than per ticker load.
  const [vixQuote, setVixQuote] = useState(null);
  const [spyQuote, setSpyQuote] = useState(null);
  useEffect(() => {
    if (!apiKey) {
      setVixQuote(null);
      setSpyQuote(null);
      return;
    }
    let cancelled = false;
    getQuote('^VIX', apiKey)
      .then((d) => {
        if (!cancelled) setVixQuote(d);
      })
      .catch(() => {
        if (!cancelled) setVixQuote(null);
      });
    getQuote('SPY', apiKey)
      .then((d) => {
        if (!cancelled) setSpyQuote(d);
      })
      .catch(() => {
        if (!cancelled) setSpyQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey]);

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

    setActivePage('overview');
    setLoadedSymbol(symbol);
    setRecentlyViewed(recordRecentlyViewed(symbol));
    setDataAge(null);
    setData(emptyState(null));
    setErrors(emptyState(false));
    setLoading(emptyState(true));
    setLatestVolume(null);
    setChain(null);
    setChainError(null);
    setSelectedExpiration(null);
    lastChainKeyRef.current = null;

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
  // (common web-app convention), 1-9 jump to the first 9 sidebar pages --
  // both ignored while already typing in a field so this doesn't hijack
  // normal input.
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
      if (Number.isInteger(digit) && digit >= 1 && digit <= 9 && digit <= ALL_PAGES.length) {
        setActivePage(ALL_PAGES[digit - 1][0]);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);


  function openTicker(ticker) {
    setInputValue(ticker);
    loadTicker(ticker);
  }

  function handleSaveApiKey(key, newFredKey, newMarketDataKey, newWeights) {
    persistApiKey(key);
    setApiKeyState(key);
    persistFredKey(newFredKey);
    setFredKeyState(newFredKey);
    persistMarketDataKey(newMarketDataKey);
    setMarketDataKeyState(newMarketDataKey);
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
  const week52High = pick(metricRoot(data.metrics), KEYS.week52High);
  const week52Low = pick(metricRoot(data.metrics), KEYS.week52Low);
  const realizedVol = computeRealizedVol(data.candles);
  const nextEarningsLabel = nextEarnings
    ? `${fmtDate(nextEarnings.date)}${daysToEarnings != null ? ` (${daysToEarnings}d)` : ''}`
    : null;

  // Intrinsic-valuation model inputs -- see src/lib/valuationModel.js.
  const fcfFinnhub = pick(metricRoot(data.metrics), KEYS.freeCashFlow);
  const fcfTotal = fcfFinnhub ?? computeEdgarFundamentals(data.edgar).fcf;
  const sharesOutstandingRaw = data.profile?.shareOutstanding != null ? data.profile.shareOutstanding * 1e6 : null;
  const fcfPerShare = fcfTotal != null && sharesOutstandingRaw ? fcfTotal / sharesOutstandingRaw : null;
  const revenueGrowthPct = pick(metricRoot(data.metrics), KEYS.revenueGrowth);
  const epsForValuation = pick(metricRoot(data.metrics), KEYS.eps);
  const dividendYieldPct = pick(metricRoot(data.metrics), KEYS.dividendYield);
  const dividendPerShare = dividendYieldPct != null && displayQuote?.c ? (dividendYieldPct / 100) * displayQuote.c : null;
  const peerPEs = Array.isArray(data.peers) ? data.peers.map((p) => p.pe).filter((v) => v != null) : [];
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

  // Shared options-chain fetch -- see OPTIONS_CHAIN_PAGES/chain state above.
  // Pulls every expiration for the symbol in one request (no dte filter) so
  // the Opportunities/Volatility/Strategies/Chain pages can toggle between
  // real expiration dates entirely client-side instead of each date needing
  // its own metered MarketData.app call. Cached per symbol via
  // lastChainKeyRef so switching between those four pages, or toggling the
  // expiration, doesn't re-fetch.
  useEffect(() => {
    if (!OPTIONS_CHAIN_PAGES.includes(activePage) || !loadedSymbol) return;
    const key = `${loadedSymbol}:${marketDataKey}`;
    if (lastChainKeyRef.current === key) return;
    lastChainKeyRef.current = key;
    let cancelled = false;
    setChainLoading(true);
    setChainError(null);
    fetchOptionsChain(loadedSymbol, {
      strikeLimit: STRIKE_LIMIT,
      minOpenInterest: DEFAULT_MIN_OPEN_INTEREST,
      minVolume: DEFAULT_MIN_VOLUME,
      marketDataKey: marketDataKey || undefined,
      // Bounded to standard monthly expirations rather than every listed
      // weekly/LEAP -- fetching literally every expiration for a symbol in
      // one request (no dte/expiration filter at all) risks a large,
      // slow response that can time out upstream, especially on a free-tier
      // key. Monthlies alone still cover a normal date range for the
      // expiration toggle without that risk.
      monthly: true,
    })
      .then((json) => {
        if (!cancelled) setChain(json);
      })
      .catch((err) => {
        if (!cancelled) setChainError(err?.message || 'options_chain_error');
      })
      .finally(() => {
        if (!cancelled) setChainLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activePage, loadedSymbol, marketDataKey]);

  // Available expirations from the shared chain, nearest-first -- and which
  // one is currently selected across Opportunities/Volatility/Strategies/
  // Chain. Defaults to the nearest expiration whenever the chain (re)loads
  // for a new symbol; a manual pick sticks until the symbol changes.
  const availableExpirations = getAvailableExpirations(chain?.contracts);
  const [selectedExpiration, setSelectedExpiration] = useState(null);
  useEffect(() => {
    if (availableExpirations.length === 0) return;
    if (!availableExpirations.some((e) => e.expiration === selectedExpiration)) {
      setSelectedExpiration(availableExpirations[0].expiration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chain]);

  const selectedExpirationContracts = filterByExpiration(chain?.contracts, selectedExpiration);
  const chainAtmIv = computeAtmIv(selectedExpirationContracts, displayQuote?.c);
  const chainAtmIvPct = chainAtmIv != null ? chainAtmIv * 100 : null;
  const ivHvRatio = chainAtmIvPct != null && realizedVol ? chainAtmIvPct / realizedVol : null;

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

      <div className="app-shell">
        <Sidebar activePage={activePage} onSelect={setActivePage} />

        <div className="main-content">
          {TICKER_SCOPED_PAGES.includes(activePage) && (
            <>
              <div className="quick-search-row">
                <QuickSearchStrip current={loadedSymbol} onOpenTicker={openTicker} />
                <RecentlyViewedStrip tickers={recentlyViewed} current={loadedSymbol} onOpenTicker={openTicker} />
              </div>
              {loadedSymbol && (
                <StatHeader
                  price={displayQuote?.c}
                  todayChangePct={displayQuote?.dp}
                  atmIv={chainAtmIvPct}
                  ivHvRatio={ivHvRatio}
                  realizedVol={realizedVol}
                  nextEarningsLabel={nextEarningsLabel}
                  vixLevel={vixQuote?.c}
                  spyChangePct={spyQuote?.dp}
                  treasury10y={macroScore.treasury10yLevel}
                  week52High={week52High}
                />
              )}
            </>
          )}

          {/* Every page stays mounted once visited (hidden via CSS, not
              unmounted) so an in-progress Screener scan survives switching
              pages instead of being silently orphaned mid-scan. */}
          <div style={{ display: activePage === 'opportunities' ? 'block' : 'none' }}>
            {loadedSymbol ? (
              <>
                <OptionsLeanPanel lean={selectedLean} loading={loading.metrics || loading.technicals || loading.earnings} />
                <ExpirationToggle expirations={availableExpirations} selected={selectedExpiration} onSelect={setSelectedExpiration} />
                <OpportunitiesPanel
                  symbol={loadedSymbol}
                  chain={chain}
                  expiration={selectedExpiration}
                  loading={chainLoading}
                  error={chainError}
                  price={displayQuote?.c}
                  ivHvRatio={ivHvRatio}
                  realizedVolPct={realizedVol}
                  daysToEarnings={daysToEarnings}
                />
              </>
            ) : (
              <div className="panel area-full">
                <div className="empty-state">Load a ticker to see options opportunities here.</div>
              </div>
            )}
            <OptionsLeanHistoryPanel loadedSymbol={loadedSymbol} horizon={optionsHorizon} onOpenTicker={openTicker} />
          </div>

          <div style={{ display: activePage === 'overview' ? 'block' : 'none' }}>
            {loadedSymbol ? (
              <div className="overview-grid">
                <ChartPanel candles={data.candles} loading={loading.candles} error={errors.candles} />
                <SnapshotPanel
                  quote={displayQuote}
                  profile={data.profile}
                  metrics={data.metrics}
                  latestVolume={latestVolume}
                  loading={loading.quote || loading.profile || loading.metrics}
                  error={errors.quote || errors.profile || errors.metrics}
                />
                <WeekRangePanel
                  price={displayQuote?.c}
                  low={week52Low}
                  high={week52High}
                  loading={loading.metrics}
                  error={errors.metrics}
                />
                <MacroBackdropPanel
                  vixLevel={vixQuote?.c}
                  treasury10y={macroScore.treasury10yLevel}
                  spyPrice={spyQuote?.c}
                  spyChangePct={spyQuote?.dp}
                  regime={macroScore.regime}
                  loading={macroLoading}
                />
                <TechnicalsPanel technicals={data.technicals} loading={loading.technicals} error={errors.technicals} />
              </div>
            ) : (
              <div className="panel area-intro-standalone">
                <div className="empty-state">Enter a ticker above and press Load to populate the terminal.</div>
              </div>
            )}
          </div>

          <div style={{ display: activePage === 'volatility' ? 'block' : 'none' }}>
            <ExpirationToggle expirations={availableExpirations} selected={selectedExpiration} onSelect={setSelectedExpiration} />
            {loadedSymbol ? (
              <VolatilityPanel
                symbol={loadedSymbol}
                chain={chain}
                expiration={selectedExpiration}
                loading={chainLoading}
                error={chainError}
                price={displayQuote?.c}
                realizedVol={realizedVol}
              />
            ) : (
              <div className="panel area-full">
                <div className="empty-state">Load a ticker to see its volatility profile here.</div>
              </div>
            )}
          </div>

          <div style={{ display: activePage === 'valuation' ? 'block' : 'none' }}>
            {loadedSymbol ? (
              <div className="valuation-grid">
                <FundamentalsPanel
                  metrics={data.metrics}
                  edgar={data.edgar}
                  loading={loading.metrics}
                  error={errors.metrics}
                />
                <ValuationPanel metrics={data.metrics} loading={loading.metrics} error={errors.metrics} />
                <PeerComparisonPanel peers={data.peers} loading={loading.peers} onOpenTicker={openTicker} />
              </div>
            ) : (
              <div className="panel area-intro-standalone">
                <div className="empty-state">Enter a ticker above and press Load to populate valuation.</div>
              </div>
            )}
            {loadedSymbol && (
              <ValuationModelPanel
                price={displayQuote?.c}
                fcfPerShare={fcfPerShare}
                revenueGrowthPct={revenueGrowthPct}
                treasury10yPct={macroScore.treasury10yLevel}
                eps={epsForValuation}
                peerPEs={peerPEs}
                dividendPerShare={dividendPerShare}
                loading={loading.metrics || loading.peers}
              />
            )}
          </div>

          <div style={{ display: activePage === 'strategies' ? 'block' : 'none' }}>
            <ExpirationToggle expirations={availableExpirations} selected={selectedExpiration} onSelect={setSelectedExpiration} />
            {loadedSymbol ? (
              <StrategiesPanel
                chain={chain}
                expiration={selectedExpiration}
                loading={chainLoading}
                error={chainError}
                price={displayQuote?.c}
                realizedVolPct={realizedVol}
              />
            ) : (
              <div className="panel area-full">
                <div className="empty-state">Load a ticker to see graded strategies here.</div>
              </div>
            )}
          </div>

          <div style={{ display: activePage === 'earnings' ? 'block' : 'none' }}>
            {loadedSymbol ? (
              <CatalystsPanel
                earnings={data.earnings}
                news={data.news}
                recommendation={data.recommendation}
                priceTarget={data.priceTarget}
                price={displayQuote?.c}
                loading={loading.earnings || loading.news}
                error={errors.earnings && errors.news}
                sections={['earnings', 'analysts', 'target']}
                title="Earnings"
                areaClass="area-full"
              />
            ) : (
              <div className="panel area-intro-standalone">
                <div className="empty-state">Enter a ticker above to see its earnings.</div>
              </div>
            )}
          </div>

          <div style={{ display: activePage === 'chain' ? 'block' : 'none' }}>
            <ExpirationToggle expirations={availableExpirations} selected={selectedExpiration} onSelect={setSelectedExpiration} />
            {loadedSymbol ? (
              <OptionsChainPanel
                symbol={loadedSymbol}
                active={activePage === 'chain'}
                chain={chain}
                expiration={selectedExpiration}
                loading={chainLoading}
                error={chainError}
                bias={selectedLean.bias}
                price={displayQuote?.c}
              />
            ) : (
              <div className="panel area-full">
                <div className="empty-state">Load a ticker to see its live options chain here.</div>
              </div>
            )}
          </div>

          <div style={{ display: activePage === 'news' ? 'block' : 'none' }}>
            {loadedSymbol && (
              <CatalystsPanel
                earnings={data.earnings}
                news={data.news}
                recommendation={data.recommendation}
                priceTarget={data.priceTarget}
                price={displayQuote?.c}
                loading={loading.news}
                error={errors.news}
                sections={['news']}
                title="News"
                areaClass="area-full"
              />
            )}
            <MarketWirePanel apiKey={apiKey} />
          </div>

          <div style={{ display: activePage === 'lists' ? 'block' : 'none' }}>
            <ListsPanel onOpenTicker={openTicker} active={activePage === 'lists'} />
          </div>

          <div style={{ display: activePage === 'screener' ? 'block' : 'none' }}>
            <ScreenerPanel
              apiKey={apiKey}
              fredKey={fredKey}
              macroScore={macroScore}
              onOpenTicker={openTicker}
              active={activePage === 'screener'}
              scoreWeights={scoreWeights}
            />
          </div>

          <div style={{ display: activePage === 'trends' ? 'block' : 'none' }}>
            <TrendsPanel onOpenTicker={openTicker} />
          </div>

          <div style={{ display: activePage === 'portfolio' ? 'block' : 'none' }}>
            <PortfolioPanel apiKey={apiKey} />
          </div>

          <div style={{ display: activePage === 'compare' ? 'block' : 'none' }}>
            <ComparePanel
              apiKey={apiKey}
              fredKey={fredKey}
              macroScore={macroScore}
              onOpenTicker={openTicker}
              active={activePage === 'compare'}
              scoreWeights={scoreWeights}
            />
          </div>
        </div>
      </div>

      {settingsOpen && (
        <ApiKeyModal
          initialKey={apiKey}
          initialFredKey={fredKey}
          initialMarketDataKey={marketDataKey}
          initialWeights={scoreWeights}
          onSave={handleSaveApiKey}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
