import { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import TickerTape from './components/TickerTape.jsx';
import ApiKeyModal from './components/ApiKeyModal.jsx';
import ChartPanel from './components/ChartPanel.jsx';
import SnapshotPanel from './components/SnapshotPanel.jsx';
import FundamentalsPanel from './components/FundamentalsPanel.jsx';
import ValuationPanel from './components/ValuationPanel.jsx';
import TechnicalsPanel from './components/TechnicalsPanel.jsx';
import CatalystsPanel from './components/CatalystsPanel.jsx';
import PortfolioPanel from './components/PortfolioPanel.jsx';
import ScorePanel from './components/ScorePanel.jsx';
import ScreenerPanel from './components/ScreenerPanel.jsx';
import ListsPanel from './components/ListsPanel.jsx';
import TrendsPanel from './components/TrendsPanel.jsx';
import { getApiKey, setApiKey as persistApiKey } from './lib/apiKey.js';
import { getFredKey, setFredKey as persistFredKey } from './lib/fredKey.js';
import { getQuote, getProfile, getMetrics, getEarningsCalendar, getCompanyNews } from './lib/finnhub.js';
import { getCandles } from './lib/candles.js';
import { computeTechnicals } from './lib/technicals.js';
import { getMacroSnapshot } from './lib/fred.js';
import { useLiveQuote } from './lib/useLiveQuote.js';
import { getEdgarFundamentals } from './lib/edgar.js';
import { computeMacroScore } from './lib/macroScore.js';
import { computeQualityScore, computeValueScore, computeMomentumScore, computeOverallGrade } from './lib/scoring.js';

const PANEL_KEYS = ['quote', 'profile', 'metrics', 'technicals', 'candles', 'earnings', 'news', 'edgar'];

function emptyState(value) {
  return PANEL_KEYS.reduce((acc, k) => ({ ...acc, [k]: value }), {});
}

export default function App() {
  const [apiKey, setApiKeyState] = useState(() => getApiKey());
  const [fredKey, setFredKeyState] = useState(() => getFredKey());
  const [settingsOpen, setSettingsOpen] = useState(!getApiKey());
  const [activeTab, setActiveTab] = useState('terminal');

  const [inputValue, setInputValue] = useState('');
  const [loadedSymbol, setLoadedSymbol] = useState('');
  const [dataAge, setDataAge] = useState(null);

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

  function openTicker(ticker) {
    setInputValue(ticker);
    loadTicker(ticker);
  }

  function handleSaveApiKey(key, newFredKey) {
    persistApiKey(key);
    setApiKeyState(key);
    persistFredKey(newFredKey);
    setFredKeyState(newFredKey);
    setSettingsOpen(false);
  }

  const qualityScore = computeQualityScore(data.metrics);
  const valueScore = computeValueScore(data.metrics);
  const momentumScore = computeMomentumScore(data.technicals);
  const macroScore = computeMacroScore(macroData);
  const overallGrade = computeOverallGrade({
    quality: qualityScore.score,
    value: valueScore.score,
    momentum: momentumScore.score,
    macro: fredKey ? macroScore.score : null,
  });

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
      />

      <div className="tab-bar">
        {[
          ['terminal', 'Terminal'],
          ['lists', 'Lists'],
          ['screener', 'Screener'],
          ['trends', 'Trends'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab-button ${activeTab === key ? 'active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* All tabs stay mounted once visited (hidden via CSS, not unmounted)
          so an in-progress Screener scan survives switching tabs instead of
          being silently orphaned mid-scan. */}
      <div style={{ display: activeTab === 'terminal' ? 'block' : 'none' }}>
        {loadedSymbol && (
          <ScorePanel
            quality={qualityScore}
            value={valueScore}
            momentum={momentumScore}
            macro={macroScore}
            grade={overallGrade}
            loading={loading.metrics || loading.technicals || macroLoading}
            fredKeySet={Boolean(fredKey) && !macroError}
          />
        )}

        <div className={`terminal-grid ${loadedSymbol ? '' : 'no-symbol'}`}>
          {loadedSymbol ? (
            <>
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
                loading={loading.earnings || loading.news}
                error={errors.earnings && errors.news}
              />
            </>
          ) : (
            <div className="panel area-intro">
              <div className="empty-state">Enter a ticker above and press Load to populate the terminal.</div>
            </div>
          )}
          <PortfolioPanel apiKey={apiKey} />
        </div>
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
        />
      </div>

      <div style={{ display: activeTab === 'trends' ? 'block' : 'none' }}>
        <TrendsPanel onOpenTicker={openTicker} />
      </div>

      {settingsOpen && (
        <ApiKeyModal
          initialKey={apiKey}
          initialFredKey={fredKey}
          onSave={handleSaveApiKey}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
