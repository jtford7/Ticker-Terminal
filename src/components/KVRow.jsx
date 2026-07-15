export default function KVRow({ label, value, colorClass = '', title, naText = '— n/a (source unavailable)' }) {
  const isEmpty = value === null || value === undefined || value === '';
  return (
    <div className="kv-row">
      <span className="kv-label">{label}</span>
      <span className={`kv-value num ${isEmpty ? 'na' : colorClass}`} title={title}>
        {isEmpty ? naText : value}
      </span>
    </div>
  );
}
