export default function ExpirationToggle({ expirations, selected, onSelect }) {
  if (!expirations || expirations.length === 0) return null;

  return (
    <div className="expiration-dropdown-row">
      <label>
        Expiring
        <select value={selected ?? ''} onChange={(e) => onSelect(e.target.value)}>
          {expirations.map(({ expiration, dte }) => (
            <option key={expiration} value={expiration}>
              {expiration} ({dte}d)
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
