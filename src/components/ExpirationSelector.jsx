import { DTE_TARGETS, activeTarget, nearestExpiration } from '../lib/expirationTargets.js';

// Expiration picker for the Options pages. Two ways in:
//   * "Days out" chips (7 / 14 / 30 / 45 / 60 / 90) -- the way a trader
//     frames it. Each snaps to whichever listed expiration lands closest to
//     that many days out, so a chip always resolves to a real date even when
//     the underlying doesn't list one exactly N days away.
//   * The exact-date dropdown, for when a specific expiration matters.
// Both drive the same `selected` expiration the rest of the page filters on.
export default function ExpirationSelector({ expirations, selected, onSelect }) {
  if (!expirations || expirations.length === 0) return null;

  const active = activeTarget(expirations, selected);
  const selectedObj = expirations.find((e) => e.expiration === selected);

  return (
    <div className="expiration-selector">
      <div className="expiration-targets" role="group" aria-label="Choose expiration by days out">
        <span className="expiration-targets-label">Expiration</span>
        {DTE_TARGETS.map((target) => {
          const nearest = nearestExpiration(expirations, target);
          if (!nearest) return null;
          const isActive = active === target;
          return (
            <button
              key={target}
              type="button"
              className={`expiration-chip${isActive ? ' active' : ''}`}
              onClick={() => onSelect(nearest.expiration)}
              title={`~${target} days out — snaps to ${nearest.expiration} (${nearest.dte}d), the closest listed expiration`}
            >
              {target}D
            </button>
          );
        })}
        <label className="expiration-exact">
          <span>or exact</span>
          <select value={selected ?? ''} onChange={(e) => onSelect(e.target.value)}>
            {expirations.map(({ expiration, dte }) => (
              <option key={expiration} value={expiration}>
                {expiration} · {dte}d
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="expiration-help">
        {selectedObj ? (
          <>
            Showing options that expire <strong>{selectedObj.expiration}</strong> —{' '}
            <strong>{selectedObj.dte} days</strong> from today. Every strike, probability, and expected move below is
            for that date. Pick a different horizon above to see how the trade changes.
          </>
        ) : (
          'Pick how far out you want to trade.'
        )}
      </p>
    </div>
  );
}
