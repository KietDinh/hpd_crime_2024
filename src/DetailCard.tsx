import { useMemo } from 'react';
import { MONTHS } from './constants';
import { areaName, detail, fmt, type Facts, type Values } from './data';
import { useFilters, useStore } from './store';

export default function DetailCard({ facts, values }: { facts: Facts | null; values: Values | null }) {
  const key = useStore((s) => s.selected);
  const select = useStore((s) => s.select);
  const f = useFilters();
  const d = useMemo(() => (facts && key ? detail(facts, f, key) : null), [facts, key, f]);
  if (!key || !d || !facts) return null;
  const rate = facts.pop && facts.pop[facts.idx.get(key)!] > 0 ? (d.total / facts.pop[facts.idx.get(key)!]) * 1000 : null;
  const mMax = Math.max(...d.monthly, 1), hMax = Math.max(...d.hours.map((h) => h.v), 1);
  const rank = values ? values.ranked.findIndex((r) => r.key === key) + 1 : 0;
  return (
    <section className="glass detail" aria-label="Area details">
      <button className="x" aria-label="Close details" onClick={() => select(null)}>×</button>
      <div className="pt">{areaName(f.level, key, facts)}</div>
      {f.level === 'tract' && <div className="pcoord">GEOID {key}</div>}
      <div className="pstats">
        <div><b>{fmt(d.total)}</b><span>offenses</span></div>
        <div><b>{rate === null ? 'n/a' : fmt(rate, 1)}</b><span>per 1,000 residents</span></div>
        <div><b>{rank ? `#${rank}` : 'n/a'}</b><span>rank{values ? ` of ${fmt(values.ranked.length)}` : ''}</span></div>
      </div>
      <div className="lbl">Top offenses</div>
      <ol className="topoff">{d.top.map((t) => <li key={t.label}><span>{t.label}</span><b>{fmt(t.v)}</b></li>)}{d.top.length === 0 && <li>No offenses match the filters.</li>}</ol>
      <div className="lbl">By month</div>
      <div className="spark" role="img" aria-label={`By month: ${MONTHS.map((m, i) => `${m} ${d.monthly[i]}`).join(', ')}`}>
        {d.monthly.map((v, i) => <i key={i} className={i + 1 >= f.m0 && i + 1 <= f.m1 ? 'w' : ''} style={{ height: `${Math.max(3, (v / mMax) * 100)}%` }} title={`${MONTHS[i]}: ${v}`} />)}
      </div>
      <div className="lbl">By time of day</div>
      <div className="hbars">
        {d.hours.map((h) => (
          <div key={h.label}><span>{h.label.slice(6)}</span><i style={{ width: `${(h.v / hMax) * 100}%` }} /><b>{fmt(h.v)}</b></div>
        ))}
      </div>
    </section>
  );
}
