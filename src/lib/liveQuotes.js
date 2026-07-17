// Shared singleton over Finnhub's free-tier WebSocket (wss://ws.finnhub.io)
// -- a genuinely real-time trade feed, unlike the ~15min-delayed REST
// /quote endpoint the rest of this app uses. One connection is reused by
// every caller (the ticker tape's ~49 symbols, plus whichever ticker is
// loaded in the Terminal tab) so two callers subscribed to the same symbol
// share a single underlying Finnhub subscription instead of double-billing
// against the free tier's 50-concurrent-symbol cap.
//
// Reconnects with capped exponential backoff on unexpected close/error --
// the free-tier socket can drop under normal conditions (idle timeouts,
// network blips), and going silent forever on the first hiccup would be
// worse than a few dropped ticks during a reconnect.

const MAX_BACKOFF_MS = 30_000;

let socket = null;
let socketApiKey = null;
let backoffMs = 1000;
let reconnectTimer = null;

// symbol -> Set<callback>
const listeners = new Map();

function send(msg) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

function open() {
  socket = new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(socketApiKey)}`);

  socket.onopen = () => {
    backoffMs = 1000;
    for (const symbol of listeners.keys()) {
      send({ type: 'subscribe', symbol });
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
      if (!trade?.s || typeof trade.p !== 'number') continue;
      const cbs = listeners.get(trade.s);
      if (cbs) for (const cb of cbs) cb(trade.p, trade.t);
    }
  };

  socket.onclose = () => {
    if (listeners.size === 0) return; // nothing wants data -- don't reconnect
    reconnectTimer = setTimeout(open, backoffMs);
    backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
  };

  socket.onerror = () => {
    socket?.close();
  };
}

function ensureSocket(apiKey) {
  const isUsable = socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING);
  if (isUsable && socketApiKey === apiKey) return;
  if (socket) {
    socket.onclose = null; // this instance is being replaced, not dropped -- don't trigger its own reconnect
    socket.close();
  }
  if (reconnectTimer) clearTimeout(reconnectTimer);
  socketApiKey = apiKey;
  backoffMs = 1000;
  open();
}

// Returns an unsubscribe function. Multiple subscribers to the same symbol
// share one underlying Finnhub subscription.
export function subscribeLiveQuote(apiKey, symbol, onTrade) {
  if (!apiKey || !symbol) return () => {};
  ensureSocket(apiKey);

  let set = listeners.get(symbol);
  const isNewSymbol = !set;
  if (isNewSymbol) {
    set = new Set();
    listeners.set(symbol, set);
  }
  set.add(onTrade);
  if (isNewSymbol) send({ type: 'subscribe', symbol });

  return function unsubscribe() {
    const s = listeners.get(symbol);
    if (!s) return;
    s.delete(onTrade);
    if (s.size > 0) return;

    listeners.delete(symbol);
    send({ type: 'unsubscribe', symbol });

    if (listeners.size === 0) {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
      socket = null;
      socketApiKey = null;
    }
  };
}
