import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8787;

const RANGE_WHITELIST = new Set(['1mo', '3mo', '6mo', '1y', '2y', '5y']);
const SYMBOL_RE = /^[A-Za-z0-9.\-^]{1,15}$/;

app.get('/api/candles', async (req, res) => {
  const symbol = String(req.query.symbol || '').toUpperCase();
  const range = RANGE_WHITELIST.has(req.query.range) ? req.query.range : '1y';

  if (!SYMBOL_RE.test(symbol)) {
    return res.status(400).json({ error: 'invalid_symbol' });
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?range=${range}&interval=1d`;

    const upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (TickerTerminal/1.0)' },
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'upstream_error', status: upstream.status });
    }

    const json = await upstream.json();
    const result = json?.chart?.result?.[0];

    if (!result) {
      return res.status(502).json({ error: 'no_data' });
    }

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};

    res.set('Cache-Control', 'no-store');
    res.json({
      symbol,
      range,
      timestamps,
      closes: quote.close || [],
      highs: quote.high || [],
      lows: quote.low || [],
      volumes: quote.volume || [],
      opens: quote.open || [],
    });
  } catch (err) {
    res.status(502).json({ error: 'proxy_failure', message: String(err?.message || err) });
  }
});

// Static hosting for the built client (production).
const distDir = path.join(__dirname, '..', 'dist');
app.use(express.static(distDir));
app.get(/^(?!\/api).*/, (req, res, next) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next();
  });
});

app.listen(PORT, () => {
  console.log(`[ticker-terminal] server listening on :${PORT}`);
});
