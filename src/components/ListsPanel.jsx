import { useEffect, useState } from 'react';
import Panel from './Panel.jsx';
import { loadWatchlist, saveWatchlist, addManyToWatchlist } from '../lib/watchlist.js';
import {
  loadCustomLists,
  createCustomList,
  renameCustomList,
  deleteCustomList,
  addManyTickersToCustomList,
  removeTickerFromCustomList,
} from '../lib/customLists.js';
import { SP500_COMPANIES, SP500_SECTORS } from '../data/sp500.js';
import { BROAD_TICKER_BATCHES } from '../data/broadTickers.js';

function sectorTickers(sector) {
  return SP500_COMPANIES.filter((c) => c.sector === sector);
}

export default function ListsPanel({ onOpenTicker, active }) {
  const [sectorSelected, setSectorSelected] = useState(SP500_SECTORS[0]);
  const [batchSelected, setBatchSelected] = useState(BROAD_TICKER_BATCHES[0]?.name);
  const [customLists, setCustomLists] = useState(() => loadCustomLists());
  const [customSelectedId, setCustomSelectedId] = useState(() => loadCustomLists()[0]?.id ?? null);
  const [customBulkText, setCustomBulkText] = useState('');
  const [flash, setFlash] = useState('');

  // Clears itself so it doesn't linger stale after switching sector/batch.
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(''), 4000);
    return () => clearTimeout(t);
  }, [flash]);

  // Custom lists can also be created/edited from the "+ List" quick-add
  // button (Header, Screener rows) and Screener's "Save as List", all
  // independently mounted -- refresh whenever this tab becomes the one
  // showing, same pattern Screener uses to pick up Lists-tab additions.
  useEffect(() => {
    if (!active) return;
    const next = loadCustomLists();
    setCustomLists(next);
    setCustomSelectedId((prev) => (prev && next.some((l) => l.id === prev) ? prev : next[0]?.id ?? null));
  }, [active]);

  function refreshCustomLists(selectId) {
    const next = loadCustomLists();
    setCustomLists(next);
    if (selectId !== undefined) {
      setCustomSelectedId(selectId);
    } else {
      setCustomSelectedId((prev) => (prev && next.some((l) => l.id === prev) ? prev : next[0]?.id ?? null));
    }
  }

  function addTickers(tickers, label) {
    if (tickers.length === 0) return;
    const next = addManyToWatchlist(loadWatchlist(), tickers);
    saveWatchlist(next);
    setFlash(`Added ${tickers.length} tickers from ${label} to your watchlist -- see the Screener tab.`);
  }

  function handleNewCustomList() {
    const name = window.prompt('New list name (e.g. "Nuclear", "Robotics"):');
    if (!name || !name.trim()) return;
    const id = createCustomList(name, []);
    if (id) refreshCustomLists(id);
  }

  function handleRenameCustomList() {
    if (!customSelected) return;
    const name = window.prompt('Rename list to:', customSelected.name);
    if (!name || !name.trim()) return;
    renameCustomList(customSelected.id, name);
    refreshCustomLists(customSelected.id);
  }

  function handleDeleteCustomList() {
    if (!customSelected) return;
    if (!window.confirm(`Delete the list "${customSelected.name}" (${customSelected.tickers.length} tickers)? This can't be undone.`)) return;
    deleteCustomList(customSelected.id);
    refreshCustomLists();
  }

  function handleCustomBulkAdd(e) {
    e.preventDefault();
    if (!customSelected) return;
    const tickers = customBulkText
      .split(/[\s,]+/)
      .map((t) => t.trim().toUpperCase())
      .filter((t) => /^[A-Z0-9.]+$/.test(t));
    if (tickers.length === 0) return;
    addManyTickersToCustomList(customSelected.id, tickers);
    setCustomBulkText('');
    refreshCustomLists(customSelected.id);
  }

  function handleRemoveFromCustomList(ticker) {
    if (!customSelected) return;
    removeTickerFromCustomList(customSelected.id, ticker);
    refreshCustomLists(customSelected.id);
  }

  const sectorList = sectorTickers(sectorSelected);
  const batch = BROAD_TICKER_BATCHES.find((b) => b.name === batchSelected);
  const batchList = batch?.tickers ?? [];
  const customSelected = customLists.find((l) => l.id === customSelectedId) ?? null;

  return (
    <Panel title="Lists" loading={false} areaClass="area-full">
      <p className="footnote" style={{ marginTop: 0 }}>
        Browse S&amp;P 500 sectors, the broader-coverage batches, and your own custom lists here, then add a
        whole list to your Screener watchlist in one click -- moved out of the Screener toolbar to keep that
        screen focused on your actual watchlist rather than cluttered with browsing controls. Click a ticker
        to open it in the Terminal tab.
      </p>

      {flash && <p className="footnote green">{flash}</p>}

      <div className="portfolio-toolbar" style={{ marginBottom: 8 }}>
        <span className="muted" style={{ fontSize: 11 }}>YOUR CUSTOM LISTS:</span>
        {customLists.length > 0 ? (
          <select value={customSelectedId ?? ''} onChange={(e) => setCustomSelectedId(e.target.value)}>
            {customLists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.tickers.length})
              </option>
            ))}
          </select>
        ) : (
          <span className="muted" style={{ fontSize: 11 }}>none yet</span>
        )}
        <button type="button" onClick={handleNewCustomList}>
          + New List
        </button>
        {customSelected && (
          <>
            <button
              type="button"
              className="amber"
              onClick={() => addTickers(customSelected.tickers, customSelected.name)}
              disabled={customSelected.tickers.length === 0}
            >
              + Add {customSelected.tickers.length} to Watchlist
            </button>
            <button type="button" onClick={handleRenameCustomList}>
              Rename
            </button>
            <button type="button" onClick={handleDeleteCustomList}>
              Delete List
            </button>
          </>
        )}
      </div>

      {customSelected ? (
        <>
          <form className="add-form" onSubmit={handleCustomBulkAdd} style={{ marginBottom: 10 }}>
            <div className="add-form-field" style={{ gridColumn: '1 / -1' }}>
              <label>Add tickers to "{customSelected.name}" (comma, space, or newline separated)</label>
              <textarea
                value={customBulkText}
                onChange={(e) => setCustomBulkText(e.target.value)}
                rows={2}
                style={{ fontFamily: 'var(--font-mono)', fontSize: 12, resize: 'vertical' }}
                placeholder="Tickers like AAPL, MSFT, and GOOGL"
              />
            </div>
            <div className="add-form-actions">
              <button type="submit" className="amber">
                Add to List
              </button>
            </div>
          </form>

          <div className="table-scroll table-scroll-tall" style={{ marginBottom: 20 }}>
            <table>
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {customSelected.tickers.length === 0 && (
                  <tr>
                    <td colSpan={2} className="muted">
                      No tickers in this list yet -- add some above, or use the "+ List" button next to any
                      ticker in the Terminal header or Screener rows.
                    </td>
                  </tr>
                )}
                {customSelected.tickers.map((ticker) => (
                  <tr key={ticker} onClick={() => onOpenTicker?.(ticker)} style={{ cursor: 'pointer' }}>
                    <td>{ticker}</td>
                    <td onClick={(e) => e.stopPropagation()} style={{ textAlign: 'right' }}>
                      <button type="button" className="icon-btn" onClick={() => handleRemoveFromCustomList(ticker)}>
                        Del
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="footnote" style={{ marginBottom: 20 }}>
          No custom lists yet. Click "+ New List" above, use "Save as List" in the Screener toolbar to save your
          current watchlist, or click "+ List" next to any ticker to create one on the fly.
        </p>
      )}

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
