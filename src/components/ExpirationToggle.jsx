import { useEffect, useState } from 'react';

// Quick date-range buckets layered on top of the exact-date dropdown below --
// "All" leaves every fetched expiration visible, the rest narrow the
// dropdown to a DTE window so a specific date is easier to find once a
// symbol has many monthly expirations listed.
const BLOCKS = [
  { key: 'all', label: 'All' },
  { key: '30', label: '≤30D', min: 0, max: 30 },
  { key: '90', label: '31–90D', min: 31, max: 90 },
  { key: '180', label: '91–180D', min: 91, max: 180 },
  { key: '180+', label: '180D+', min: 181, max: Infinity },
];

function inBlock(dte, block) {
  return block.key === 'all' || (dte >= block.min && dte <= block.max);
}

export default function ExpirationToggle({ expirations, selected, onSelect }) {
  const [blockKey, setBlockKey] = useState('all');
  const activeBlock = BLOCKS.find((b) => b.key === blockKey) ?? BLOCKS[0];
  const list = expirations ?? [];
  const filtered = list.filter((e) => inBlock(e.dte, activeBlock));
  // Falls back to the unfiltered list if a block happens to contain no
  // expirations, rather than leaving the dropdown empty.
  const visible = filtered.length > 0 ? filtered : list;

  // Snap the selection onto the nearest visible date whenever the active
  // block (or the underlying expirations) changes and the current selection
  // no longer falls inside it, instead of leaving a stale/hidden date
  // selected in the dropdown.
  useEffect(() => {
    if (visible.length === 0) return;
    if (!visible.some((e) => e.expiration === selected)) {
      onSelect(visible[0].expiration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockKey, expirations]);

  if (list.length === 0) return null;

  return (
    <div className="expiration-dropdown-row">
      <div className="expiration-block-filter">
        {BLOCKS.map((b) => (
          <button
            key={b.key}
            type="button"
            className={`expiration-block-btn${blockKey === b.key ? ' active' : ''}`}
            onClick={() => setBlockKey(b.key)}
          >
            {b.label}
          </button>
        ))}
      </div>
      <label>
        Expiring
        <select value={selected ?? ''} onChange={(e) => onSelect(e.target.value)}>
          {visible.map(({ expiration, dte }) => (
            <option key={expiration} value={expiration}>
              {expiration} ({dte}d)
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
