import Panel from './Panel.jsx';
import KVRow from './KVRow.jsx';
import { fmtPct, colorClassForSign } from '../lib/format.js';

export default function MacroBackdropPanel({ vixLevel, treasury10y, spyPrice, spyChangePct, regime, loading }) {
  return (
    <Panel title="Macro Backdrop" loading={loading} areaClass="area-macro-backdrop">
      <div className="macro-backdrop-grid">
        <KVRow label="VIX (Volatility)" value={vixLevel != null ? vixLevel.toFixed(1) : null} />
        <KVRow label="10Y Treasury" value={treasury10y != null ? `${treasury10y.toFixed(2)}%` : null} />
        <KVRow
          label="S&P 500"
          value={
            spyPrice != null ? (
              <>
                {spyPrice.toFixed(2)}
                {spyChangePct != null && (
                  <span className={colorClassForSign(spyChangePct)} style={{ marginLeft: 6 }}>
                    {fmtPct(spyChangePct)}
                  </span>
                )}
              </>
            ) : null
          }
        />
        <KVRow
          label="Regime"
          value={regime}
          colorClass={regime === 'SUPPORTIVE' ? 'green' : regime === 'RESTRICTIVE' ? 'red' : 'amber'}
          title="Blended read on Fed funds trend, CPI YoY, unemployment trend, and the 10Y-2Y yield curve -- see the Macro sub-score in Compare for the full breakdown."
        />
      </div>
    </Panel>
  );
}
