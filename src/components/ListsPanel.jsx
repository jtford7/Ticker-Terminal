import { useEffect, useState } from 'react';
import Panel from './Panel.jsx';
import { loadWatchlist, saveWatchlist, addManyToWatchlist } from '../lib/watchlist.js';
import { SP500_COMPANIES, SP500_SECTORS } from '../data/sp500.js';
import { BROAD_TICKER_BATCHES } from '../data/broadTickers.js';

function sectorTickers(sector) {
  return SP500_COMPANIES.filter((c) => c.sector === sector);
}

export default function ListsPanel({ onOpenTicker }) {
  const [sectorSelected, setSectorSelected] = useState(SP500_SECTORS[0]);
  const [batchSelected, setBatchSelected] = useState(BROAD_TICKER_BATCHES[0]?.name);
  const [flash, setFlash] = useState('');

  // Clears itself so it doesn't linger stale after switching sector/batch.
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(''), 4000);
    return () => clearTimeout(t);
  }, [flash]);

  function addTickers(tickers, label) {
    if (tickers.length === 0) return;
    const next = addManyToWatchlist(loadWatchlist(), tickers);
    saveWatchlist(next);
    setFlash(`Added ${tickers.length} tickers from ${label} to your watchlist -- see the Screener tab.`);
  }

  const sectorList = sectorTickers(sectorSelected);
  const batch = BROAD_TICKER_BATCHES.find((b) => b.name === batchSelected);
  const batchList = batch?.tickers ?? [];

  return (
    <Panel title="LISTS" loading={false} areaClass="area-full">
      <p className="footnote" style={{ marginTop: 0 }}>
        Browse S&amp;P 500 sectors and the broader-coverage batches here, then add a whole list to your
        Screener watchlist in one click -- moved out of the Screener toolbar to keep that screen focused on
        your actual watchlist rather than cluttered with browsing controls. Click a ticker to open it in the
        Terminal tab.
      </p>

      {flash && <p className="footnote green">{flash}</p>}

      <div className="portfolio-toolbar" style={{ marginBottom: 8 }}>
        <span className="muted" style={{ fontSize: 11 }}>S&amp;P 500 SECTOR:</span>
        <select value={sectorSelected} onChange={(e) => setSectorSelected(e.target.value)}>
          {SP500_SECTORS.map((s) => (
            <option key={s} value={s}>
              {s} ({sectorTickers(s).length})
            </option>
          ))}
        </select>
        <button type="button" className="amber" onClick={() => addTickers(sectorList.map((c) => c.ticker), sectorSelected)}>
          + Add {sectorList.length} to Watchlist
        </button>
      </div>

      <div className="table-scroll table-scroll-tall" style={{ marginBottom: 20 }}>
        <table>
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Name</th>
            </tr>
          </thead>
          <tbody>
            {sectorList.map((c) => (
              <tr key={c.ticker} onClick={() => onOpenTicker?.(c.ticker)} style={{ cursor: 'pointer' }}>
                <td>{c.ticker}</td>
                <td>{c.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="portfolio-toolbar" style={{ marginBottom: 8 }}>
        <span className="muted" style={{ fontSize: 11 }}>
          BROADER COVERAGE BATCH (price/market cap only, no grade):
        </span>
        <select value={batchSelected} onChange={(e) => setBatchSelected(e.target.value)}>
          {BROAD_TICKER_BATCHES.map((b) => (
            <option key={b.name} value={b.name}>
              {b.name} ({b.tickers.length})
            </option>
          ))}
        </select>
        <button type="button" className="amber" onClick={() => addTickers(batchList.map((t) => t.ticker), batchSelected)}>
          + Add {batchList.length} to Watchlist
        </button>
      </div>

      <div className="table-scroll table-scroll-tall">
        <table>
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Name</th>
            </tr>
          </thead>
          <tbody>
            {batchList.map((t) => (
              <tr key={t.ticker} onClick={() => onOpenTicker?.(t.ticker)} style={{ cursor: 'pointer' }}>
                <td>{t.ticker}</td>
                <td>{t.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
