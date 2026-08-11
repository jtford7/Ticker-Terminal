// General -> specific: a snapshot, then stock-level analysis (fundamentals,
// catalysts), then options analysis from broad context (vol) down to
// curated picks, constructed positions, and finally the raw chain.
const PRIMARY_PAGES = [
  ['overview', 'OV', 'Overview'],
  ['valuation', 'VM', 'Valuation'],
  ['earnings', 'ER', 'Earnings'],
  ['news', 'NW', 'News'],
  ['volatility', 'VL', 'Volatility'],
  ['opportunities', 'OP', 'Opportunities'],
  ['strategies', 'ST', 'Strategies'],
  ['chain', 'CH', 'Chain'],
];

const SECONDARY_PAGES = [
  ['portfolio', 'PF', 'Portfolio'],
  ['compare', 'CP', 'Compare'],
];

const TOOLS_PAGES = [
  ['lists', 'LI', 'Lists'],
  ['screener', 'SC', 'Screener'],
  ['trends', 'TR', 'Trends'],
];

export const ALL_PAGES = [...PRIMARY_PAGES, ...SECONDARY_PAGES, ...TOOLS_PAGES];

function NavGroup({ pages, activePage, onSelect }) {
  return (
    <>
      {pages.map(([key, code, label]) => (
        <button
          key={key}
          type="button"
          className={`sidebar-item ${activePage === key ? 'active' : ''}`}
          onClick={() => onSelect(key)}
          title={`Press ${ALL_PAGES.findIndex(([k]) => k === key) + 1} from anywhere to jump here`}
        >
          <span className="sidebar-item-code">{code}</span>
          <span className="sidebar-item-label">{label}</span>
        </button>
      ))}
    </>
  );
}

export default function Sidebar({ activePage, onSelect }) {
  return (
    <nav className="sidebar">
      <NavGroup pages={PRIMARY_PAGES} activePage={activePage} onSelect={onSelect} />
      <div className="sidebar-divider" />
      <NavGroup pages={SECONDARY_PAGES} activePage={activePage} onSelect={onSelect} />
      <div className="sidebar-divider" />
      <NavGroup pages={TOOLS_PAGES} activePage={activePage} onSelect={onSelect} />
    </nav>
  );
}
