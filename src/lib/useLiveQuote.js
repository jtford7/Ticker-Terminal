import { useEffect, useState } from 'react';
import { subscribeLiveQuote } from './liveQuotes.js';

// Live { price, t } for one symbol over the shared Finnhub WebSocket, or
// null until the first trade tick arrives (or if no key/symbol is set).
export function useLiveQuote(apiKey, symbol) {
  const [live, setLive] = useState(null);

  useEffect(() => {
    setLive(null);
    if (!apiKey || !symbol) return undefined;
    return subscribeLiveQuote(apiKey, symbol, (price, t) => {
      setLive({ price, t });
    });
  }, [apiKey, symbol]);

  return live;
}
