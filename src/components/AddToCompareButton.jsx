import { useEffect, useState } from 'react';
import { addToCompare, loadCompareTickers, MAX_COMPARE } from '../lib/compareList.js';

// Simpler sibling of AddToListButton -- there's only one Compare list (not
// several named ones), so this is a single direct action rather than a
// dropdown.
export default function AddToCompareButton({ ticker }) {
  const [flash, setFlash] = useState('');

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(''), 2500);
    return () => clearTimeout(t);
  }, [flash]);

  function handleClick() {
    const current = loadCompareTickers();
    if (current.includes(ticker)) {
      setFlash(`${ticker} already in Compare`);
      return;
    }
    if (current.length >= MAX_COMPARE) {
      setFlash(`Compare is full (${MAX_COMPARE} max)`);
      return;
    }
    addToCompare(ticker);
    setFlash(`Added ${ticker} to Compare`);
  }

  return (
    <span className="add-to-list-wrap">
      <button type="button" className="icon-btn" onClick={handleClick} title="Add to Compare (up to 5 tickers)">
        + Compare
      </button>
      {flash && <span className="add-to-list-flash green">{flash}</span>}
    </span>
  );
}
