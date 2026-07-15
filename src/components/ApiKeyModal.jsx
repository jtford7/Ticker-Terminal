import { useState } from 'react';

export default function ApiKeyModal({ initialKey, onSave, onClose }) {
  const [value, setValue] = useState(initialKey || '');

  function handleSubmit(e) {
    e.preventDefault();
    onSave(value.trim());
  }

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={handleSubmit}>
        <h2>▸ Finnhub API Key</h2>
        <p>
          Stored in this browser's localStorage only. Get a free key at finnhub.io. Required to
          load quotes, fundamentals, valuation metrics, earnings and news.
        </p>
        <div className="modal-field">
          <label htmlFor="api-key-input">API Key</label>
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
