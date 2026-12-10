import { LEVELS } from './constants';
import { useLevelData, useValues } from './data';
import { useFilters } from './store';
import DetailCard from './DetailCard';
import FiltersPanel from './Filters';
import Headline from './Headline';
import Legend from './Legend';
import MapView from './MapView';
import Questions from './Questions';
import RotateWidget from './RotateWidget';

export default function App() {
  const f = useFilters();
  const { facts, boundary, status, error } = useLevelData(f.level);
  const values = useValues(facts, f);
  const cfg = LEVELS[f.level];

  return (
    <div className="app">
      <MapView level={f.level} boundary={boundary} values={values} facts={facts} />
      <Questions />
      <div className="left">
        <div className="glass brandbox"><span className="brand">Houston offenses, 2024</span><span className="brand-sub">Houston Police Department NIBRS offense reports</span></div>
        <Headline facts={facts} values={values} boundary={boundary} />
        <DetailCard facts={facts} values={values} />
      </div>
      <FiltersPanel dims={facts?.dims ?? null} />
      <Legend values={values} />
      <RotateWidget />
      {(error || status === 'loading' || status === 'missing') && (
        <div className="glass notice" role="status">
          {error ? <><b>Could not load the crime data.</b> {error}</>
            : status === 'loading' ? <><span className="spin" />Loading {cfg.noun}...</>
            : <><b>Boundary file missing: <code>public/data/{cfg.boundary}</code></b>
              <p>The numbers load, but there is nothing to draw the map on yet. Add a GeoJSON polygon file with a <code>{cfg.boundaryProp}</code> property matching the {cfg.noun} code
                {f.level === 'tract' ? <>, or run <code>npm run boundaries</code> once to build it from Census TIGER/Line</> : ''}. The property name is set in <code>src/constants.ts</code>. See README.</p></>}
        </div>
      )}
    </div>
  );
}
