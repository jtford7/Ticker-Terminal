import { fmtPct, fmtPrice, colorClassForSign, fmtClock, isNum } from '../lib/format.js';
import { useFlashOnChange } from '../lib/useFlashOnChange.js';
import AddToListButton from './AddToListButton.jsx';
import AddToCompareButton from './AddToCompareButton.jsx';
import MarketSessionBadge from './MarketSessionBadge.jsx';

function sanitizeTicker(raw) {
  return raw.toUpperCase().replace(/[^A-Z0-9.]/g, '');
}

export default function Header({
  inputValue,
  onInputChange,
  onSubmit,
  loadedSymbol,
  quote,
  live,
  profile,
  dataAge,
  headerLoading,
  apiKeySet,
  onOpenSettings,
  tickerInputRef,
}) {
  function handleChange(e) {
    onInputChange(sanitizeTicker(e.target.value));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!inputValue) return;
    onSubmit(inputValue);
    // Blur so the 1-4 tab-switch keyboard shortcuts work immediately after
    // loading a ticker, rather than requiring a click away from the input
    // first -- Enter-to-submit is the single most common moment someone
    // would reach for a shortcut next.
    tickerInputRef?.current?.blur();
  }

  const price = quote?.c;
  const change = quote?.d;
  const changePct = quote?.dp;
  const exchange = profile?.exchange || 'US EQUITY';
  const name = profile?.name;
  const priceFlash = useFlashOnChange(price);

  return (
    <header className="topbar">
      <div className="topbar-row1">
        <span className="brand">TICKER TERMINAL</span>
        <form className="ticker-form" onSubmit={handleSubmit}>
          <input
            ref={tickerInputRef}
            className="ticker-input"
            type="text"
            value={inputValue}
            onChange={handleChange}
            placeholder="TICKER"
            maxLength={15}
            aria-label="Ticker symbol"
            title="Press / from anywhere to jump here"
          />
          <button type="submit" disabled={!inputValue}>
            Load
          </button>
        </form>
        <MarketSessionBadge />
        <span className="spacer" />
        <button
          type="button"
          className="gear-btn"
          onClick={onOpenSettings}
          title="Configure Finnhub API key"
          aria-label="API key settings"
        >
          {apiKeySet ? 'API KEY ⚙' : 'SET API KEY ⚙'}
        </button>
      </div>

      {loadedSymbol && (
        <div className="topbar-row2">
          <span className="quote-symbol">
            {loadedSymbol} {exchange}
            {name ? ` — ${name}` : ''}
          </span>
          {headerLoading ? (
            <span className="cursor-blink">▮</span>
          ) : (
            <>
              <span
                key={priceFlash.tickId}
                className={`quote-price num ${priceFlash.direction ? `flash-${priceFlash.direction}` : ''}`}
              >
                {fmtPrice(price) ?? <span className="na">— n/a</span>}
              </span>
              <span className={`num ${colorClassForSign(changePct)}`}>
                {isNum(change) ? `${change >= 0 ? '+' : ''}${change.toFixed(2)} ` : ''}
                {fmtPct(changePct) ?? <span className="na">n/a</span>}
              </span>
              {live && (
                <span className="live-badge green" title="Streaming real-time trades over Finnhub's free WebSocket">
                  ● LIVE
                </span>
              )}
            </>
          )}
          {dataAge && <span className="data-age">as of {fmtClock(dataAge)}</span>}
          <span className="spacer" />
          <AddToCompareButton ticker={loadedSymbol} />
          <AddToListButton ticker={loadedSymbol} />
        </div>
      )}
    </header>
  );
}
