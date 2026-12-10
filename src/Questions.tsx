import { useEffect, useRef, useState } from 'react';
import { HOURS, RESIDENCE, SOURCE } from './constants';
import { useCam } from './camera';
import { useStore, type Filters } from './store';

interface QA { q: string; steps: string[]; apply?: Partial<Filters>; tilt?: boolean }

const [NIGHT, , , EVENING] = HOURS;

const ITEMS: QA[] = [
  { q: 'Where do car break-ins cluster?', apply: { offense: 'Theft from motor vehicle', extrude: true }, steps: ['In Filters, set Offense to "Theft from motor vehicle".', 'Switch on 3D height: taller, brighter tracts have more break-ins.', 'Click a tract to see which hours and months it peaks.'] },
  { q: 'What happens overnight on weekends?', apply: { hours: [NIGHT], day: 'weekend' }, steps: ['Under Time of day pick Overnight (midnight to 5 AM).', 'Under Days pick Weekends.', 'Read the headline, then compare with Weekdays.'] },
  { q: 'Which tracts have the highest crime rate?', apply: { rate: true }, steps: ['In Filters, set Shade by to Per 1,000 residents (tracts only).', 'Grey tracts have under 500 residents, so a rate would be unreliable.', 'Top areas lists the five highest; click one to fly there.'] },
  { q: 'Where do aggravated assaults happen late at night?', apply: { offense: 'Aggravated Assault', hours: [EVENING, NIGHT] }, steps: ['Set Offense to "Aggravated Assault".', 'Under Time of day pick Evening and Overnight.'] },
  { q: 'Is crime worse in summer?', apply: { m0: 6, m1: 8 }, steps: ['The monthly bars in the headline show the whole year for your filters.', 'Set From June to August in Filters to total just the summer months.', 'Reset the months to compare with the full year.'] },
  { q: 'Which neighborhoods see the most vehicle thefts?', apply: { level: 'neighborhood', offense: 'Motor vehicle theft' }, steps: ['Set Level to Neighborhoods.', 'Set Offense to "Motor vehicle theft".', 'Top areas ranks the five super neighborhoods with the most.'] },
  { q: 'Which police beats have the most robberies?', apply: { level: 'beat', offense: 'Robbery' }, steps: ['Set Level to Police beats.', 'Set Offense to "Robbery".'] },
  { q: 'Where are crimes against people concentrated?', apply: { against: ['Person'], level: 'beat' }, steps: ['Under Crime against pick Person.', 'Switch Level between beats and tracts to see how the picture sharpens.'] },
  { q: 'Where do home burglaries happen?', apply: { offense: 'Burglary, Breaking and Entering', premise: RESIDENCE }, steps: ['Set Offense to "Burglary, Breaking and Entering".', 'Set Where it happened to Residence, Home (Includes Apartment).'] },
  { q: 'Where is shoplifting concentrated in the afternoon?', apply: { offense: 'Shoplifting', hours: [HOURS[2]], extrude: true }, steps: ['Set Offense to Shoplifting and Time of day to Afternoon.', 'Tall tracts are retail corridors.'] },
  { q: 'How do I rotate or tilt the map?', tilt: true, apply: { extrude: true }, steps: ['Drag the round dial (bottom right): left or right turns the map, up or down tilts it.', 'Turn on "Drag map to rotate" to rotate by dragging the map itself.', 'Click N to point north up, or Reset view for the start view. Arrow keys work on the dial.'] },
  { q: 'How do I share what I am looking at?', steps: ['In Filters, click Share link. Your filters are saved in the link.'] },
];

export default function Questions() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); btn.current?.focus(); };

  const show = (x: QA) => {
    const st = useStore.getState();
    if (x.apply) st.apply(x.apply);
    if (x.tilt) useCam.getState().send({ kind: 'set', bearing: 30, pitch: 60, ms: 1200 });
    close();
  };

  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const f = Array.from(box.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])'));
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (e.shiftKey && (a === first || a === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button ref={btn} className={'helpbtn' + (open ? ' hide' : '')} aria-label="Help: what does this map answer?" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 9.3a2.9 2.9 0 1 1 4.4 2.5c-1 .6-1.6 1.2-1.6 2.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="17.8" r="1.4" fill="currentColor" /></svg>
      </button>
      {open && (
        <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="qa-title" ref={box} tabIndex={-1}>
            <button className="modal-x" aria-label="Close" onClick={close}>×</button>
            <h2 id="qa-title">What this map answers</h2>
            <p className="modal-intro">Every number is a count of offenses Houston police reported in 2024. Press <b>Show me</b> to set the filters for a question, or follow the steps yourself in <b>Filters</b> (top right; tap Filters on a phone).</p>
            <div className="qa">
              {ITEMS.map((x) => (
                <section key={x.q}>
                  <h3>{x.q}</h3>
                  <ol>{x.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                  <button className="show" onClick={() => show(x)}>Show me</button>
                </section>
              ))}
            </div>
            <p className="modal-not"><b>Not covered:</b> there is no latitude or longitude in the data, so no points, heatmaps or street addresses. It is 2024 only. Counts are reported offenses, not convictions or arrests. Rates are hidden where fewer than 500 people live, and tracts with big daytime crowds (downtown, malls, airports) can look worse than their residents' risk.</p>
            <p className="modal-src">Data: <a href={SOURCE} target="_blank" rel="noopener noreferrer">Houston Police Department 2024 NIBRS data, via the Urban Data Platform</a>. Boundaries: US Census TIGER/Line 2020, City of Houston super neighborhoods and police beats.</p>
          </div>
        </div>
      )}
    </>
  );
}
