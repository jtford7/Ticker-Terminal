import Panel from './Panel.jsx';

export default function ComingSoonPanel({ title, areaClass = 'area-full', children }) {
  return (
    <Panel title={title} loading={false} areaClass={areaClass}>
      <div className="empty-state">{children}</div>
    </Panel>
  );
}
