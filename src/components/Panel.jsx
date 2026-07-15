export default function Panel({ title, loading, areaClass, children }) {
  return (
    <section className={`panel ${areaClass}`} aria-busy={loading || undefined}>
      <div className="panel-header">
        <span className="title">{title}</span>
        {loading && (
          <span className="cursor-blink" aria-label="loading">
            ▮
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
