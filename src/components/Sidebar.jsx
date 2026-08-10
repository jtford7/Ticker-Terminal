const PRIMARY_PAGES = [
  ['opportunities', 'OP', 'Opportunities'],
  ['overview', 'OV', 'Overview'],
  ['volatility', 'VL', 'Volatility'],
  ['valuation', 'VM', 'Valuation'],
  ['strategies', 'ST', 'Strategies'],
  ['earnings', 'ER', 'Earnings'],
  ['chain', 'CH', 'Chain'],
  ['news', 'NW', 'News'],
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
