import { useEffect, useState } from 'react';
import { AGAINST, LEVELS, MONTHS, type Level } from './constants';
import type { Dims } from './data';
import { useFilters, useStore, type Filters } from './store';

const Seg = <T extends string>({ value, options, onChange, label }: { value: T; options: [T, string, boolean?][]; onChange: (v: T) => void; label: string }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([v, text, off]) => (
      <button key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} disabled={off} onClick={() => onChange(v)}>{text}</button>
    ))}
  </div>
);

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function FiltersPanel({ dims }: { dims: Dims | null }) {
  const f = useFilters();
  const patch = useStore((s) => s.patch);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(f.offense ?? '');
  const [copied, setCopied] = useState(false);
  useEffect(() => setText(f.offense ?? ''), [f.offense]);

  const offenses = dims ? [...dims.offense].sort() : [];
  const hours = dims ? [...dims.hour_bucket].sort() : [];
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => patch({ [k]: v } as Partial<Filters>);
  const share = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt('Copy this link', location.href); }
  };
  const monthOpts = MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>);

  return (
    <>
      <button className="glass fab" aria-expanded={open} onClick={() => setOpen(!open)}>Filters</button>
      <aside className={'glass controls' + (open ? ' open' : '')} aria-label="Filters">
        <div className="sec"><span className="lbl">Level</span>
          <Seg label="Map level" value={f.level} onChange={(v) => patch({ level: v as Level })} options={(Object.keys(LEVELS) as Level[]).map((l) => [l, LEVELS[l].label])} />
        </div>
        <div className="sec"><span className="lbl">Shade by</span>
          <Seg label="Measure" value={f.rate ? 'rate' : 'count'} onChange={(v) => set('rate', v === 'rate')} options={[['count', 'Offenses'], ['rate', 'Per 1,000 residents', f.level !== 'tract']]} />
          {f.level !== 'tract' && <span className="hint">Rates need population, so they are available for tracts only.</span>}
        </div>
        <label className="check"><input type="checkbox" checked={f.extrude} onChange={(e) => set('extrude', e.target.checked)} />3D height by value</label>
        <div className="sec"><span className="lbl">Crime against</span>
          <div className="chips">{AGAINST.map((a) => <button key={a} className={'chip' + (f.against.includes(a) ? ' on' : '')} aria-pressed={f.against.includes(a)} onClick={() => set('against', toggle(f.against, a))}>{a}</button>)}</div>
        </div>
        <div className="sec"><label className="lbl" htmlFor="off">Offense (type to search)</label>
          <input id="off" className="field" list="offenses" placeholder="All offenses" value={text}
            onChange={(e) => { setText(e.target.value); if (!e.target.value) set('offense', null); else if (offenses.includes(e.target.value)) set('offense', e.target.value); }} />
          <datalist id="offenses">{offenses.map((o) => <option key={o} value={o} />)}</datalist>
        </div>
        <div className="sec"><span className="lbl">Months</span>
          <div className="range">
            <select className="field" aria-label="From month" value={f.m0} onChange={(e) => { const v = +e.target.value; patch({ m0: v, m1: Math.max(v, f.m1) }); }}>{monthOpts}</select>
            <span>to</span>
            <select className="field" aria-label="To month" value={f.m1} onChange={(e) => { const v = +e.target.value; patch({ m1: v, m0: Math.min(v, f.m0) }); }}>{monthOpts}</select>
          </div>
        </div>
        <div className="sec"><span className="lbl">Days</span>
          <Seg label="Days" value={f.day} onChange={(v) => set('day', v)} options={[['all', 'All'], ['weekday', 'Weekdays'], ['weekend', 'Weekends']]} />
        </div>
        <div className="sec"><span className="lbl">Time of day</span>
          <div className="chips wrap">{hours.map((h) => <button key={h} className={'chip' + (f.hours.includes(h) ? ' on' : '')} aria-pressed={f.hours.includes(h)} onClick={() => set('hours', toggle(f.hours, h))}>{h.slice(6)}<small> {h.slice(0, 5)}</small></button>)}</div>
        </div>
        <div className="sec"><label className="lbl" htmlFor="prem">Where it happened</label>
          <select id="prem" className="field" value={f.premise ?? ''} onChange={(e) => set('premise', e.target.value || null)}>
            <option value="">Any place</option>
            {dims && [...dims.premise].sort().map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <label className="opac">Opacity<input type="range" min={0.2} max={1} step={0.05} value={f.opacity} aria-label="Layer opacity" onChange={(e) => set('opacity', +e.target.value)} /><b>{Math.round(f.opacity * 100)}%</b></label>
        <div className="btnrow">
          <button className="share" onClick={() => useStore.getState().apply({ level: f.level, opacity: f.opacity, extrude: f.extrude })}>Reset filters</button>
          <button className="share" onClick={share}>{copied ? 'Link copied' : 'Share link'}</button>
        </div>
      </aside>
    </>
  );
}
