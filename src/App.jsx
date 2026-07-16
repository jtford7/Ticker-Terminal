import { useState } from 'react';
import Header from './components/Header.jsx';
import ApiKeyModal from './components/ApiKeyModal.jsx';
import SnapshotPanel from './components/SnapshotPanel.jsx';
import FundamentalsPanel from './components/FundamentalsPanel.jsx';
import ValuationPanel from './components/ValuationPanel.jsx';
import TechnicalsPanel from './components/TechnicalsPanel.jsx';
import CatalystsPanel from './components/CatalystsPanel.jsx';
import PortfolioPanel from './components/PortfolioPanel.jsx';
import { getApiKey, setApiKey as persistApiKey } from './lib/apiKey.js';
import { getQuote, getProfile, getMetrics, getEarningsCalendar, getCompanyNews } from './lib/finnhub.js';
import { getCandles } from './lib/candles.js';
import { computeTechnicals } from './lib/technicals.js';

const PANEL_KEYS = ['quote', 'profile', 'metrics', 'technicals', 'earnings', 'news'];

function emptyState(value) {
  return PANEL_KEYS.reduce((acc, k) => ({ ...acc, [k]: value }), {});
}

export default function App() {
  const [apiKey, setApiKeyState] = useState(() => getApiKey());
  const [settingsOpen, setSettingsOpen] = useState(!getApiKey());

  const [inputValue, setInputValue] = useState('');
  const [loadedSymbol, setLoadedSymbol] = useState('');
  const [dataAge, setDataAge] = useState(null);

  const [data, setData] = useState(emptyState(null));
  const [loading, setLoading] = useState(emptyState(false));
  const [errors, setErrors] = useState(emptyState(false));
  const [latestVolume, setLatestVolume] = useState(null);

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

      (async () => {
        try {
          // Fetch 2y of history even though only ~1y of MAs/returns are shown --
          // a 252-trading-day (12M) lookback needs more than exactly 1y of candles.
          const [candles, spy] = await Promise.all([getCandles(symbol, '2y'), getCandles('SPY', '2y')]);
          const tech = computeTechnicals(candles, spy);
          setLatestVolume(candles.volumes?.[candles.volumes.length - 1] ?? null);
          patchData('technicals', tech);
        } catch {
          patchError('technicals', true);
        } finally {
          patchLoading('technicals', false);
        }
      })(),
    ];

    await Promise.allSettled(tasks);
    setDataAge(new Date());
  }

  function handleSaveApiKey(key) {
    persistApiKey(key);
    setApiKeyState(key);
    setSettingsOpen(false);
  }

  return (
    <div className="app">
      <Header
        inputValue={inputValue}
        onInputChange={setInputValue}
        onSubmit={loadTicker}
        loadedSymbol={loadedSymbol}
        quote={data.quote}
        profile={data.profile}
        dataAge={dataAge}
        headerLoading={loading.quote}
        apiKeySet={Boolean(apiKey)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className={`terminal-grid ${loadedSymbol ? '' : 'no-symbol'}`}>
        {loadedSymbol ? (
          <>
            <SnapshotPanel
              quote={data.quote}
              profile={data.profile}
              metrics={data.metrics}
              latestVolume={latestVolume}
              loading={loading.quote || loading.profile || loading.metrics}
              error={errors.quote || errors.profile || errors.metrics}
            />
            <FundamentalsPanel metrics={data.metrics} loading={loading.metrics} error={errors.metrics} />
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

      {settingsOpen && (
        <ApiKeyModal
          initialKey={apiKey}
          onSave={handleSaveApiKey}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
