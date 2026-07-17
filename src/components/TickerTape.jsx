import { useEffect, useMemo, useState } from 'react';
import { getQuote } from '../lib/finnhub.js';
import { subscribeLiveQuote } from '../lib/liveQuotes.js';
import { useFlashOnChange } from '../lib/useFlashOnChange.js';
import { TOP_50_TICKERS } from '../data/top50.js';
import { fmtPrice, fmtPct, colorClassForSign } from '../lib/format.js';

const COLLAPSED_KEY = 'tt_ticker_tape_collapsed';
const SYMBOLS = TOP_50_TICKERS.map((t) => t.ticker);

function loadCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveCollapsed(v) {
  try {
    localStorage.setItem(COLLAPSED_KEY, v ? '1' : '0');
  } catch {
    /* localStorage unavailable, ignore */
  }
}

// Its own component (rather than inlined in the .map() below) so each
// ticker gets an independent useFlashOnChange instance -- hooks can't be
// called from inside a loop in the parent.
function TickerTapeItem({ ticker, last, changePct, hidden, onOpenTicker }) {
  const priceFlash = useFlashOnChange(last);
  return (
    <button
      type="button"
      className="ticker-tape-item"
      onClick={() => onOpenTicker?.(ticker)}
      tabIndex={hidden ? -1 : undefined}
    >
      <span className="ticker-tape-symbol">{ticker}</span>
      <span key={priceFlash.tickId} className={`num ${priceFlash.direction ? `flash-${priceFlash.direction}` : ''}`}>
        {last != null ? fmtPrice(last) : '—'}
      </span>
      <span className={`num ${colorClassForSign(changePct)}`}>{changePct != null ? fmtPct(changePct) : ''}</span>
    </button>
  );
}

export default function TickerTape({ apiKey, onOpenTicker }) {
  const [collapsed, setCollapsed] = useState(loadCollapsed);
  const [prices, setPrices] = useState({});

  useEffect(() => {
    saveCollapsed(collapsed);
  }, [collapsed]);

  // Seeds each symbol's previous close + a starting price over the existing
  // rate-limited/cached REST path, so the tape shows real numbers right
  // away instead of sitting blank until the first live trade ticks in.
  useEffect(() => {
    if (!apiKey || collapsed) return;
    let cancelled = false;
    Promise.allSettled(
      SYMBOLS.map(async (ticker) => {
        try {
          const q = await getQuote(ticker, apiKey);
          if (cancelled) return;
          setPrices((prev) => ({ ...prev, [ticker]: { pc: q.pc ?? null, last: q.c ?? null } }));
        } catch {
          // Leave this symbol out of the tape rather than show a stale/fake price.
        }
      })
    );
    return () => {
      cancelled = true;
    };
  }, [apiKey, collapsed]);

  // Finnhub's free-tier WebSocket trade feed -- real-time, unlike the
  // REST /quote endpoint's ~15min delay. Shares one connection (and, for
  // any symbol also loaded in the Terminal tab, one subscription) with
  // useLiveQuote via src/lib/liveQuotes.js.
  useEffect(() => {
    if (!apiKey || collapsed) return undefined;
    const unsubscribes = SYMBOLS.map((symbol) =>
      subscribeLiveQuote(apiKey, symbol, (price) => {
        setPrices((prev) => ({ ...prev, [symbol]: { pc: prev[symbol]?.pc ?? null, last: price } }));
      })
    );
    return () => unsubscribes.forEach((unsub) => unsub());
  }, [apiKey, collapsed]);

  const rows = useMemo(
    () =>
      TOP_50_TICKERS.map(({ ticker }) => {
        const p = prices[ticker];
        const last = p?.last ?? null;
        const pc = p?.pc ?? null;
        const changePct = last != null && pc ? ((last - pc) / pc) * 100 : null;
        return { ticker, last, changePct };
      }),
    [prices]
  );

  if (!apiKey || collapsed) {
    return (
      <div className="ticker-tape-collapsed">
        {!apiKey && <span className="muted">Ticker tape needs a Finnhub API key</span>}
        <button type="button" onClick={() => setCollapsed(false)} title="Expand ticker tape">
          ▸ Ticker Tape
        </button>
      </div>
    );
  }

  return (
    <div className="ticker-tape">
      <div className="ticker-tape-track">
        {[0, 1].map((dup) => (
          <div className="ticker-tape-row" key={dup} aria-hidden={dup === 1 || undefined}>
            {rows.map(({ ticker, last, changePct }) => (
              <TickerTapeItem
                key={`${dup}-${ticker}`}
                ticker={ticker}
                last={last}
                changePct={changePct}
                hidden={dup === 1}
                onOpenTicker={onOpenTicker}
              />
            ))}
          </div>
        ))}
      </div>
      <button type="button" className="ticker-tape-toggle" onClick={() => setCollapsed(true)} title="Minimize ticker tape">
        ▾
      </button>
    </div>
  );
}
