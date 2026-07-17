// Thin wrapper around Finnhub's free-tier WebSocket (wss://ws.finnhub.io) --
// a genuinely real-time trade feed, unlike the ~15min-delayed REST /quote
// endpoint the rest of this app uses. Free tier caps out at 50 concurrent
// subscribed symbols; this module doesn't enforce that itself, callers
// (TickerTape) are responsible for keeping their symbol list at or under it.
//
// Reconnects with a capped exponential backoff on unexpected close/error --
// the free-tier socket can drop under normal conditions (idle timeouts,
// network blips), and a live ticker tape going silent forever on the first
// hiccup would be worse than a few dropped ticks during a reconnect.

const MAX_BACKOFF_MS = 30_000;

export function connectFinnhubTrades(apiKey, symbols, onTrade) {
  let socket = null;
  let closedByCaller = false;
  let backoffMs = 1000;
  let reconnectTimer = null;

  function open() {
    socket = new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(apiKey)}`);

    socket.onopen = () => {
      backoffMs = 1000;
      for (const symbol of symbols) {
        socket.send(JSON.stringify({ type: 'subscribe', symbol }));
      }
    };

    socket.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type !== 'trade' || !Array.isArray(msg.data)) return;
      for (const trade of msg.data) {
        if (trade?.s && typeof trade.p === 'number') {
          onTrade(trade.s, trade.p, trade.t);
        }
      }
    };

    socket.onclose = () => {
      if (closedByCaller) return;
      reconnectTimer = setTimeout(open, backoffMs);
      backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
    };

    socket.onerror = () => {
      socket?.close();
    };
  }

  open();

  return function disconnect() {
    closedByCaller = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      for (const symbol of symbols) {
        try {
          socket.send(JSON.stringify({ type: 'unsubscribe', symbol }));
        } catch {
          /* socket already unusable, nothing to clean up */
        }
      }
      socket.close();
    }
  };
}
