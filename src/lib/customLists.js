const STORAGE_KEY = 'tt_custom_lists_v1';

export function loadCustomLists() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomLists(lists) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lists));
  } catch {
    /* localStorage unavailable, ignore */
  }
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Returns the new list's id, or null if name/dedup produced nothing to save.
export function createCustomList(name, tickers = []) {
  const clean = name.trim();
  if (!clean) return null;
  const lists = loadCustomLists();
  const id = makeId();
  const dedupedTickers = [...new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean))];
  saveCustomLists([...lists, { id, name: clean, tickers: dedupedTickers, updatedAt: Date.now() }]);
  return id;
}

export function renameCustomList(id, name) {
  const clean = name.trim();
  if (!clean) return;
  saveCustomLists(loadCustomLists().map((l) => (l.id === id ? { ...l, name: clean } : l)));
}

export function deleteCustomList(id) {
  saveCustomLists(loadCustomLists().filter((l) => l.id !== id));
}

export function addTickerToCustomList(id, ticker) {
  const clean = ticker.trim().toUpperCase();
  if (!clean) return;
  saveCustomLists(
    loadCustomLists().map((l) =>
      l.id === id && !l.tickers.includes(clean)
        ? { ...l, tickers: [...l.tickers, clean], updatedAt: Date.now() }
        : l
    )
  );
}

export function addManyTickersToCustomList(id, tickers) {
  saveCustomLists(
    loadCustomLists().map((l) => {
      if (l.id !== id) return l;
      const merged = [...l.tickers];
      for (const raw of tickers) {
        const clean = raw.trim().toUpperCase();
        if (clean && !merged.includes(clean)) merged.push(clean);
      }
      return { ...l, tickers: merged, updatedAt: Date.now() };
    })
  );
}

export function removeTickerFromCustomList(id, ticker) {
  saveCustomLists(
    loadCustomLists().map((l) => (l.id === id ? { ...l, tickers: l.tickers.filter((t) => t !== ticker) } : l))
  );
}

// Overwrites an existing list's tickers wholesale (used by "Save as List"
// when the user picks an existing list instead of creating a new one).
export function replaceCustomListTickers(id, tickers) {
  const deduped = [...new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean))];
  saveCustomLists(
    loadCustomLists().map((l) => (l.id === id ? { ...l, tickers: deduped, updatedAt: Date.now() } : l))
  );
}
