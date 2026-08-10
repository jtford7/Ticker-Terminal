import { useEffect, useRef, useState } from 'react';
import Panel from './Panel.jsx';
import { getQuote } from '../lib/finnhub.js';
import {
  loadPositions,
  savePositions,
  newPositionId,
  isOption,
  breakeven,
  daysToExpiration,
  positionCostTotal,
  positionPnl,
  uniqueTickers,
  computeConcentration,
  concentrationClass,
  CONCENTRATION_WARN_PCT,
  OPTION_CONTRACT_MULTIPLIER,
} from '../lib/portfolio.js';
import { fmtPrice, fmtPct, colorClassForSign } from '../lib/format.js';

const EMPTY_DRAFT = {
  ticker: '',
  type: 'shares',
  qty: '',
  costBasis: '',
  strike: '',
  expiration: '',
};

function PositionForm({ draft, onChange, onCancel, onSubmit, submitLabel }) {
  const optionMode = draft.type === 'call' || draft.type === 'put';
  return (
    <form
      className="add-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="add-form-field">
        <label>Ticker</label>
        <input
          value={draft.ticker}
          onChange={(e) => onChange({ ...draft, ticker: e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, '') })}
          required
        />
      </div>
      <div className="add-form-field">
        <label>Type</label>
        <select value={draft.type} onChange={(e) => onChange({ ...draft, type: e.target.value })}>
          <option value="shares">Shares</option>
          <option value="call">Call</option>
          <option value="put">Put</option>
        </select>
      </div>
      <div className="add-form-field">
        <label>{optionMode ? 'Contracts' : 'Quantity'}</label>
        <input
          type="number"
          step="any"
          min="0"
          value={draft.qty}
          onChange={(e) => onChange({ ...draft, qty: e.target.value })}
          required
        />
      </div>
      <div className="add-form-field">
        <label>Cost Basis / Unit</label>
        <input
          type="number"
          step="any"
          min="0"
          value={draft.costBasis}
          onChange={(e) => onChange({ ...draft, costBasis: e.target.value })}
          required
        />
      </div>
      {optionMode && (
        <>
          <div className="add-form-field">
            <label>Strike</label>
            <input
              type="number"
              step="any"
              min="0"
              value={draft.strike}
              onChange={(e) => onChange({ ...draft, strike: e.target.value })}
              required
            />
          </div>
          <div className="add-form-field">
            <label>Expiration</label>
            <input
              type="date"
              value={draft.expiration}
              onChange={(e) => onChange({ ...draft, expiration: e.target.value })}
              required
            />
          </div>
        </>
      )}
      <div className="add-form-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="amber">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function PositionRow({ position, livePrice, priceError, concentrationPct, isEditing, onStartEdit, onDelete, onSave, onCancel }) {
  const [draft, setDraft] = useState(position);

  useEffect(() => {
    setDraft(position);
  }, [isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isEditing) {
    return (
      <tr>
        <td colSpan={9}>
          <PositionForm
            draft={draft}
            onChange={setDraft}
            onCancel={onCancel}
            onSubmit={() => onSave(draft)}
            submitLabel="Save"
          />
        </td>
      </tr>
    );
  }

  const optionRow = isOption(position);
  const be = optionRow ? breakeven(position) : null;
  const dte = optionRow ? daysToExpiration(position) : null;
  const cost = positionCostTotal(position);
  const { pnlDollar, pnlPct } = positionPnl(position, livePrice);

  return (
    <tr onClick={() => onStartEdit(position.id)} style={{ cursor: 'pointer' }}>
      <td>{position.ticker}</td>
      <td>{position.type.toUpperCase()}</td>
      <td className="right num">{position.qty}</td>
      <td>
        {optionRow ? (
          <>
            ${position.strike} exp {position.expiration}
            <span className="sub" title="days to expiration">
              DTE {dte ?? 'n/a'} · BE {fmtPrice(be) ?? 'n/a'}
            </span>
          </>
        ) : (
          <span className="muted">—</span>
        )}
      </td>
      <td className="right num" title={optionRow ? 'qty × 100 × premium' : 'qty × cost basis'}>
        {cost != null ? `$${cost.toFixed(2)}` : <span className="na">n/a</span>}
      </td>
      <td
        className={`right num ${concentrationClass(concentrationPct)}`}
        title={`this ticker's share of total portfolio cost basis${
          concentrationPct >= CONCENTRATION_WARN_PCT ? ' — flagged as concentrated' : ''
        }`}
      >
        {concentrationPct != null ? `${concentrationPct.toFixed(1)}%` : <span className="na">n/a</span>}
      </td>
      <td className="right num">
        {priceError ? (
          <span className="na">n/a</span>
        ) : livePrice != null ? (
          fmtPrice(livePrice)
        ) : (
          <span className="cursor-blink">▮</span>
        )}
      </td>
      <td className={`right num ${colorClassForSign(pnlDollar)}`}>
        {optionRow ? (
          <span className="muted">underlying ref</span>
        ) : pnlDollar != null ? (
          `${pnlDollar >= 0 ? '+' : ''}$${pnlDollar.toFixed(2)}`
        ) : (
          <span className="na">n/a</span>
        )}
      </td>
      <td className={`right num ${colorClassForSign(pnlPct)}`}>
        {optionRow ? (
          <span className="muted">underlying ref</span>
        ) : (
          fmtPct(pnlPct) ?? <span className="na">n/a</span>
        )}
      </td>
      <td>
        <button
          type="button"
          className="icon-btn"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(position.id);
          }}
        >
          Del
        </button>
      </td>
    </tr>
  );
}

export default function PortfolioPanel({ apiKey }) {
  const [positions, setPositions] = useState(() => loadPositions());
  const [showAddForm, setShowAddForm] = useState(false);
  const [addDraft, setAddDraft] = useState(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState(null);
  const [livePrices, setLivePrices] = useState({}); // { TICKER: number }
  const [priceErrors, setPriceErrors] = useState({}); // { TICKER: true }
  const fileInputRef = useRef(null);

  useEffect(() => {
    savePositions(positions);
  }, [positions]);

  useEffect(() => {
    const tickers = uniqueTickers(positions);
    if (tickers.length === 0 || !apiKey) return;

    let cancelled = false;
    tickers.forEach(async (ticker) => {
      try {
        const q = await getQuote(ticker, apiKey);
        if (cancelled) return;
        if (q?.c != null) {
          setLivePrices((prev) => ({ ...prev, [ticker]: q.c }));
          setPriceErrors((prev) => ({ ...prev, [ticker]: false }));
        } else {
          setPriceErrors((prev) => ({ ...prev, [ticker]: true }));
        }
      } catch {
        if (!cancelled) setPriceErrors((prev) => ({ ...prev, [ticker]: true }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [positions, apiKey]);

  function handleAddSubmit() {
    const cleaned = {
      id: newPositionId(),
      ticker: addDraft.ticker.trim().toUpperCase(),
      type: addDraft.type,
      qty: Number(addDraft.qty),
      costBasis: Number(addDraft.costBasis),
      strike: addDraft.type === 'shares' ? null : Number(addDraft.strike),
      expiration: addDraft.type === 'shares' ? null : addDraft.expiration,
    };
    if (!cleaned.ticker || !(cleaned.qty > 0) || !(cleaned.costBasis >= 0)) return;
    setPositions((prev) => [...prev, cleaned]);
    setAddDraft(EMPTY_DRAFT);
    setShowAddForm(false);
  }

  function handleDelete(id) {
    const pos = positions.find((p) => p.id === id);
    const label = pos ? `${pos.qty} ${pos.ticker} ${pos.type}` : 'this position';
    if (window.confirm(`Delete ${label}? This cannot be undone.`)) {
      setPositions((prev) => prev.filter((p) => p.id !== id));
    }
  }

  function handleSaveEdit(draft) {
    const cleaned = {
      ...draft,
      ticker: draft.ticker.trim().toUpperCase(),
      qty: Number(draft.qty),
      costBasis: Number(draft.costBasis),
      strike: draft.type === 'shares' ? null : Number(draft.strike),
      expiration: draft.type === 'shares' ? null : draft.expiration,
    };
    setPositions((prev) => prev.map((p) => (p.id === cleaned.id ? cleaned : p)));
    setEditingId(null);
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(positions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tt_portfolio_export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('not_array');
        if (positions.length > 0 && !window.confirm('Import will replace your current portfolio. Continue?')) {
          return;
        }
        setPositions(parsed.map((p) => ({ ...p, id: p.id || newPositionId() })));
      } catch {
        window.alert('Invalid portfolio JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const { byTicker: concentration } = computeConcentration(positions);
  const concentratedTickers = Object.entries(concentration)
    .filter(([, v]) => v.pct >= CONCENTRATION_WARN_PCT)
    .sort((a, b) => b[1].pct - a[1].pct);

  const totalCost = positions.reduce((sum, p) => sum + (positionCostTotal(p) || 0), 0);
  const shareRows = positions.filter((p) => !isOption(p));
  const pricedShareRows = shareRows.filter((p) => livePrices[p.ticker.toUpperCase()] != null);
  const totalValue = pricedShareRows.reduce(
    (sum, p) => sum + p.qty * livePrices[p.ticker.toUpperCase()],
    0
  );
  const pricedShareCost = pricedShareRows.reduce((sum, p) => sum + (positionCostTotal(p) || 0), 0);
  const totalPnl = pricedShareRows.length > 0 ? totalValue - pricedShareCost : null;
  const allSharesPriced = shareRows.length > 0 && pricedShareRows.length === shareRows.length;
  const hasOptions = positions.some(isOption);

  return (
    <Panel title="Portfolio" loading={false} areaClass="area-full">
      <div className="portfolio-toolbar" style={{ marginBottom: 12 }}>
        <button type="button" className="amber" onClick={() => setShowAddForm((v) => !v)}>
          + Add
        </button>
        <button type="button" onClick={handleExport} disabled={positions.length === 0}>
          Export JSON
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()}>
          Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />
        <span className="spacer" />
        {!apiKey && <span className="footnote">Set an API key to fetch live prices.</span>}
      </div>

      {showAddForm && (
        <PositionForm
          draft={addDraft}
          onChange={setAddDraft}
          onCancel={() => {
            setShowAddForm(false);
            setAddDraft(EMPTY_DRAFT);
          }}
          onSubmit={handleAddSubmit}
          submitLabel="Add Position"
        />
      )}

      {positions.length === 0 ? (
        <div className="empty-state">No positions yet. Click + Add to enter a holding.</div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Type</th>
                <th className="right">Qty</th>
                <th>Strike / Exp</th>
                <th className="right">Cost Basis</th>
                <th className="right" title="this ticker's share of total portfolio cost basis">
                  % of Port
                </th>
                <th className="right">Live Price</th>
                <th className="right">P&amp;L $</th>
                <th className="right">P&amp;L %</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => (
                <PositionRow
                  key={p.id}
                  position={p}
                  livePrice={livePrices[p.ticker.toUpperCase()]}
                  priceError={priceErrors[p.ticker.toUpperCase()]}
                  concentrationPct={concentration[p.ticker.toUpperCase()]?.pct ?? null}
                  isEditing={editingId === p.id}
                  onStartEdit={setEditingId}
                  onDelete={handleDelete}
                  onSave={handleSaveEdit}
                  onCancel={() => setEditingId(null)}
                />
              ))}
            </tbody>
            <tfoot>
              <tr className="portfolio-footer">
                <td colSpan={4}>TOTAL</td>
                <td className="right num" title="sum of qty × cost basis (options: × 100)">
                  ${totalCost.toFixed(2)}
                </td>
                <td className="right num muted">100%</td>
                <td className="right num" title="shares only — live value">
                  {pricedShareRows.length > 0 ? (
                    `$${totalValue.toFixed(2)}`
                  ) : (
                    <span className="na">n/a</span>
                  )}
                </td>
                <td className={`right num ${colorClassForSign(totalPnl)}`} colSpan={2}>
                  {totalPnl != null ? (
                    `${totalPnl >= 0 ? '+' : ''}$${totalPnl.toFixed(2)}`
                  ) : (
                    <span className="na">n/a</span>
                  )}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {concentratedTickers.length > 0 && (
        <p className="footnote">
          <span className="amber">▲ Concentration:</span>{' '}
          {concentratedTickers.map(([t, v], i) => (
            <span key={t}>
              {i > 0 && ' · '}
              <strong className={concentrationClass(v.pct)}>
                {t} {v.pct.toFixed(0)}%
              </strong>
            </span>
          ))}{' '}
          of total cost basis. Measured at cost, not market value, so it stays consistent even when a
          live quote is missing. A deliberate concentrated position is a valid strategy — this is a
          flag, not a recommendation to trim.
        </p>
      )}
      {hasOptions && (
        <p className="footnote">
          * Totals reflect share positions only. Option marks are out of scope for v1 — option rows show
          the underlying's live price as a reference and are excluded from Total Value / P&amp;L. Option cost
          basis assumes a {OPTION_CONTRACT_MULTIPLIER}-share contract multiplier.
        </p>
      )}
      {shareRows.length > 0 && !allSharesPriced && (
        <p className="footnote">
          * Total Value / P&amp;L pending live price for {shareRows.length - pricedShareRows.length} of{' '}
          {shareRows.length} share position(s).
        </p>
      )}
    </Panel>
  );
}
