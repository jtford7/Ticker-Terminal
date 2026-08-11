export default function ExpirationToggle({ expirations, selected, onSelect }) {
  if (!expirations || expirations.length === 0) return null;

  return (
    <div className="horizon-selector expiration-toggle">
      {expirations.map(({ expiration, dte }) => (
        <button
          key={expiration}
          type="button"
          className={`horizon-chip ${selected === expiration ? 'active' : ''}`}
          onClick={() => onSelect(expiration)}
          title={`${dte} days to expiration`}
        >
          {expiration} · {dte}d
        </button>
      ))}
    </div>
  );
}
