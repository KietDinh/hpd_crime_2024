import { NO_DATA, RAMP } from './constants';
import { fmt, type Values } from './data';
import { useFilters } from './store';

export default function Legend({ values }: { values: Values | null }) {
  const { rate } = useFilters();
  if (!values) return null;
  const d = rate ? 1 : 0;
  return (
    <div className="glass legend" role="img" aria-label={`Legend: ${fmt(values.min, d)} to ${fmt(values.max, d)} ${rate ? 'offenses per 1,000 residents' : 'offenses'}`}>
      <div className="lbl">{rate ? 'Offenses per 1,000 residents' : 'Offenses per area'}</div>
      <div className="bar" style={{ background: `linear-gradient(90deg, ${RAMP.join(', ')})` }} />
      <div className="bl"><span>{fmt(values.min, d)}</span><span>{fmt(values.max, d)}</span></div>
      {rate && <div className="nd"><i style={{ background: NO_DATA }} />Population under 500</div>}
    </div>
  );
}
