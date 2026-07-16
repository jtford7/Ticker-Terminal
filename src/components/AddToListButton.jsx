import { useEffect, useRef, useState } from 'react';
import { loadCustomLists, createCustomList, addTickerToCustomList } from '../lib/customLists.js';

// Small "+ List" control usable anywhere a single ticker is shown (Header,
// Screener rows) -- click opens a dropdown of existing custom lists plus a
// "+ New List" option, so adding a stock to a themed list (e.g. "Nuclear")
// never requires leaving the current tab.
export default function AddToListButton({ ticker, small = false }) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState(() => loadCustomLists());
  const [flash, setFlash] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(''), 2500);
    return () => clearTimeout(t);
  }, [flash]);

  function handleToggle(e) {
    e.stopPropagation();
    setLists(loadCustomLists());
    setOpen((v) => !v);
  }

  function handleAdd(id, name) {
    addTickerToCustomList(id, ticker);
    setOpen(false);
    setFlash(`Added ${ticker} to "${name}"`);
  }

  function handleNewList(e) {
    e.stopPropagation();
    const name = window.prompt('New list name:');
    if (!name || !name.trim()) return;
    const id = createCustomList(name, [ticker]);
    if (id) {
      setOpen(false);
      setFlash(`Added ${ticker} to "${name.trim()}"`);
    }
  }

  return (
    <span className="add-to-list-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn"
        onClick={handleToggle}
        title="Add to a custom list"
        style={small ? { fontSize: 10, padding: '2px 6px' } : undefined}
      >
        + List
      </button>
      {open && (
        <div className="add-to-list-menu" onClick={(e) => e.stopPropagation()}>
          {lists.length === 0 && <div className="muted add-to-list-empty">No custom lists yet</div>}
          {lists.map((l) => (
            <button key={l.id} type="button" onClick={() => handleAdd(l.id, l.name)}>
              {l.name} ({l.tickers.length})
            </button>
          ))}
          <button type="button" className="amber" onClick={handleNewList}>
            + New List...
          </button>
        </div>
      )}
      {flash && <span className="add-to-list-flash green">{flash}</span>}
    </span>
  );
}
