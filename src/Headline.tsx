import { useEffect, useRef, useState } from 'react';
import { LEVELS, MONTHS } from './constants';
import { useCam } from './camera';
import { areaName, fmt, type Boundary, type Facts, type Values } from './data';
import { useFilters, useStore } from './store';

function useCountUp(target: number) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = target; setV(target); return; }
    const a = from.current, t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 600), e = 1 - (1 - k) ** 3;
      from.current = a + (target - a) * e; setV(from.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return Math.round(v);
}

interface Props { facts: Facts | null; values: Values | null; boundary: Boundary | null }

export default function Headline({ facts, values, boundary }: Props) {
  const f = useFilters();
  const total = useCountUp(values?.total ?? 0);
  const select = useStore((s) => s.select);
  const fly = (key: string) => {
    select(key);
    const b = boundary?.bounds.get(key);
    if (b) useCam.getState().send({ kind: 'fit', bounds: b, ms: 1400 });
  };

  const tags = [
    f.against.length ? `Crimes against ${f.against.join(' / ').toLowerCase()}` : '',
    f.hours.map((h) => h.slice(6).toLowerCase()).join(' + '),
    f.day === 'all' ? '' : f.day === 'weekend' ? 'weekends' : 'weekdays',
    f.m0 === 1 && f.m1 === 12 ? '' : f.m0 === f.m1 ? MONTHS[f.m0 - 1] : `${MONTHS[f.m0 - 1]} to ${MONTHS[f.m1 - 1]}`,
    f.premise ? `at: ${f.premise}` : '',
  ].filter(Boolean);
  const active = tags.length > 0 || f.offense !== null;
  const mapped = (k: string) => !boundary || boundary.bounds.has(k);
  const top = values?.ranked.filter((r) => mapped(r.key)).slice(0, 5) ?? [];
  // offenses in areas the boundary file has no polygon for: counted in the total, but not drawn
  const unmapped = values && boundary && !f.rate ? values.ranked.filter((r) => r.v > 0 && !mapped(r.key)) : [];
  const unmappedTotal = unmapped.reduce((a, r) => a + r.v, 0);
  const peak = values ? Math.max(...values.monthly, 1) : 1;

  if (!values) return <section className="glass headline"><div className="hl-main">Loading 2024 offenses...</div></section>;
  return (
    <>
      <section className="glass headline" aria-live="polite">
        <div className="hl-main">
          <strong>{fmt(total)}</strong> {f.offense ? `${f.offense.toLowerCase()} offenses` : 'reported offenses'} in 2024{active ? ' matching your filters' : ''}
          <span className="ldim"> in {fmt(values.ranked.length)} {LEVELS[f.level].noun}</span>
        </div>
        {unmappedTotal > 0 && <div className="hl-sub" style={{ textTransform: 'none' }}>Includes {fmt(unmappedTotal)} offenses in {unmapped.length} {LEVELS[f.level].noun} with no boundary, not shown on the map.</div>}
        {tags.length > 0 && <div className="hl-sub">{tags.join(' · ')}</div>}
        <div className="months" role="img" aria-label={`Offenses by month: ${MONTHS.map((m, i) => `${m} ${fmt(values.monthly[i])}`).join(', ')}`}>
          {Array.from(values.monthly, (v, i) => (
            <i key={i} className={i + 1 >= f.m0 && i + 1 <= f.m1 ? 'w' : ''} style={{ height: `${Math.max(4, (v / peak) * 100)}%` }} title={`${MONTHS[i]}: ${fmt(v)}`}><span>{MONTHS[i][0]}</span></i>
          ))}
        </div>
      </section>
      {top.length > 0 && (
        <section className="glass toplist" aria-label="Top areas">
          <div className="lbl">Top areas ({f.rate ? 'per 1,000 residents' : 'offenses'})</div>
          <ol>
            {top.map((t) => (
              <li key={t.key}><button onClick={() => fly(t.key)} disabled={!boundary?.bounds.has(t.key)}><span>{areaName(f.level, t.key, facts)}</span><b>{fmt(t.v, f.rate ? 1 : 0)}</b></button></li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
