import Panel from './Panel.jsx';
import { computeDcfFairValue, computeCompsFairValue, computeDdmFairValue, computeBlendedValuation } from '../lib/valuationModel.js';
import { fmtPrice, fmtPct, colorClassForSign } from '../lib/format.js';

function verdictClass(verdict) {
  if (verdict === 'BULLISH') return 'verdict-up';
  if (verdict === 'BEARISH') return 'verdict-down';
  return 'verdict-mixed';
}

function ModelCard({ label, sub, fairValue, price, detail }) {
  const diffPct = fairValue != null && price ? ((fairValue - price) / price) * 100 : null;
  return (
    <div className="panel valuation-model-card">
      <div className="kv-label" style={{ marginBottom: 4 }}>
        {label}
      </div>
      <div className="valuation-model-value">
        {fairValue != null ? fmtPrice(fairValue) : <span className="na">n/a</span>}
      </div>
      {diffPct != null && (
        <div className={`num ${colorClassForSign(diffPct)}`} style={{ fontSize: 'var(--text-sm)' }}>
          {fmtPct(diffPct)}
        </div>
      )}
      <div className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
        {detail}
      </div>
    </div>
  );
}

export default function ValuationModelPanel({ price, fcfPerShare, revenueGrowthPct, treasury10yPct, eps, peerPEs, dividendPerShare, loading }) {
  const dcf = computeDcfFairValue({ fcfPerShare, revenueGrowthPct, treasury10yPct });
  const comps = computeCompsFairValue({ eps, peerPEs });
  const ddm = computeDdmFairValue({ dividendPerShare, treasury10yPct });
  const blended = computeBlendedValuation({ price, dcf, comps: comps, ddm });

  return (
    <Panel title="Intrinsic Valuation" loading={loading} areaClass="area-full">
      <p className="footnote" style={{ marginTop: 0, textAlign: 'right' }}>
        DCF · Comps · DDM → blended fair value
      </p>

      <div className="valuation-headline">
        <div>
          <span className="kv-label">Current → Fair Value</span>
          <div className="valuation-headline-value">
            <span className="num">{price != null ? fmtPrice(price) : <span className="na">n/a</span>}</span>
            <span className="muted"> → fair </span>
            <span className="num">
              {blended.blendedFairValue != null ? fmtPrice(blended.blendedFairValue) : <span className="na">n/a</span>}
            </span>
          </div>
          {blended.diffPct != null && (
            <p className="footnote" style={{ marginTop: 4, marginBottom: 0 }}>
              {fmtPct(blended.diffPct)} blended · {Math.round(blended.confidence)}% confidence · DCF + Comps + DDM
            </p>
          )}
        </div>
        {blended.verdict && <span className={`verdict ${verdictClass(blended.verdict)}`}>{blended.verdict}</span>}
      </div>

      <div className="valuation-model-cards">
        <ModelCard
          label="DCF (FCFF)"
          fairValue={dcf}
          price={price}
          detail={
            fcfPerShare != null
              ? `base ${fmtPrice(fcfPerShare)}/sh FCF · single-stage Gordon-growth, discount rate = 10Y + 5.5% ERP`
              : '— n/a (no FCF data for this ticker)'
          }
        />
        <ModelCard
          label="Comps (Peers)"
          fairValue={comps?.fairValue}
          price={price}
          detail={comps ? `${comps.peerCount} peer P/E multiple${comps.peerCount === 1 ? '' : 's'} avg ${comps.avgPe.toFixed(1)}x × this ticker's EPS` : '— n/a (no peer P/E data)'}
        />
        <ModelCard
          label="DDM (Dividend)"
          fairValue={ddm}
          price={price}
          detail={dividendPerShare > 0 ? `${fmtPrice(dividendPerShare)}/sh trailing dividend · 5% growth assumption` : '— n/a (this ticker doesn’t pay a dividend)'}
        />
      </div>

      <p className="footnote">
        DCF/Comps/DDM are model-implied fair values, not price targets -- DCF is sensitive to the current FCF and
        growth-rate assumption, Comps reflects relative peer pricing (not intrinsic value), and DDM only applies to
        dividend payers. Blended = simple average of whichever models produced a value; confidence reflects how many
        of the three could be computed, not model agreement. Informational only.
      </p>
    </Panel>
  );
}
