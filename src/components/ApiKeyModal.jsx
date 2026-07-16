import { useState } from 'react';

export default function ApiKeyModal({ initialKey, initialFredKey, onSave, onClose }) {
  const [value, setValue] = useState(initialKey || '');
  const [fredValue, setFredValue] = useState(initialFredKey || '');

  function handleSubmit(e) {
    e.preventDefault();
    onSave(value.trim(), fredValue.trim());
  }

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={handleSubmit}>
        <h2>▸ API Keys</h2>
        <p>
          Stored in this browser's localStorage only, never sent anywhere but the relevant
          provider (and our own candle/macro proxy, which relays your key without storing it).
        </p>
        <div className="modal-field">
          <label htmlFor="api-key-input">Finnhub API Key (required)</label>
          <input
            id="api-key-input"
            type="text"
            autoFocus
            spellCheck={false}
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. c9abc1234defgh5678ijkl"
          />
          <p className="footnote">Free key at finnhub.io. Powers quotes, fundamentals, valuation, earnings, news.</p>
        </div>
        <div className="modal-field">
          <label htmlFor="fred-key-input">FRED API Key (optional)</label>
          <input
            id="fred-key-input"
            type="text"
            spellCheck={false}
            autoComplete="off"
            value={fredValue}
            onChange={(e) => setFredValue(e.target.value)}
            placeholder="e.g. abcd1234ef567890abcd1234ef567890"
          />
          <p className="footnote">
            Free key at fred.stlouisfed.org. Adds the Macro sub-score to Composite Score (rates, CPI,
            unemployment, yield curve). Grade still works without it, just re-weighted over the other three.
          </p>
        </div>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="amber">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
