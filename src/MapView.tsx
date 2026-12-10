import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { BASEMAP, EXTRUDE_M, HOUSTON, LEVELS, NO_DATA, OUTLINE, RAMP, type Level } from './constants';
import { MAX_PITCH, normBearing, useCam } from './camera';
import { areaName, fmt, type Boundary, type Facts, type Values } from './data';
import { useFilters, useStore } from './store';

const SRC = 'areas';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clampPitch = (p: number) => Math.max(0, Math.min(MAX_PITCH, p));
const MOBILE = window.matchMedia('(max-width: 900px)').matches;

const colorExpr = (): any => ['case', ['<', ['coalesce', ['feature-state', 't'], -1], 0], NO_DATA,
  ['interpolate', ['linear'], ['feature-state', 't'], ...RAMP.flatMap((c, i) => [i / (RAMP.length - 1), c])]];

interface Props { level: Level; boundary: Boundary | null; values: Values | null; facts: Facts | null }

export default function MapView({ level, boundary, values, facts }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [mounted, setMounted] = useState<Boundary | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; key: string } | null>(null);
  const { rate, extrude, opacity } = useFilters();
  const selected = useStore((s) => s.selected);
  const rotateMode = useCam((s) => s.rotateMode);
  const cmd = useCam((s) => s.cmd);
  const tween = useRef<{ ids: string[]; cur: Float32Array; raf: number }>({ ids: [], cur: new Float32Array(0), raf: 0 });
  const live = useRef({ extrude, level });
  live.current = { extrude, level };

  useEffect(() => {
    const map = new maplibregl.Map({
      container: box.current!, style: BASEMAP, center: HOUSTON.center, zoom: MOBILE ? 8.8 : HOUSTON.zoom,
      pitch: HOUSTON.pitch, maxPitch: MAX_PITCH, minZoom: 6, attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.on('load', () => setReady(true));
    const sync = () => {
      const c = useCam.getState(), b = Math.round(normBearing(map.getBearing()) * 10) / 10, p = Math.round(map.getPitch() * 10) / 10;
      if (b !== c.bearing || p !== c.pitch) c.set({ bearing: b, pitch: p });
    };
    map.on('rotate', sync); map.on('pitch', sync);
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !boundary) return;
    const cfg = LEVELS[level];
    const before = map.getStyle()?.layers.find((l) => l.type === 'symbol')?.id;
    map.addSource(SRC, { type: 'geojson', data: boundary.geo, promoteId: cfg.boundaryProp });
    map.addLayer({ id: 'a-fill', type: 'fill', source: SRC, paint: { 'fill-color': colorExpr() } }, before);
    map.addLayer({ id: 'a-ext', type: 'fill-extrusion', source: SRC, paint: { 'fill-extrusion-color': colorExpr(), 'fill-extrusion-base': 0,
      'fill-extrusion-height': ['*', ['max', ['coalesce', ['feature-state', 't'], 0], 0], EXTRUDE_M] } }, before);
    map.addLayer({ id: 'a-line', type: 'line', source: SRC, paint: {
      'line-color': ['case', ['boolean', ['feature-state', 'sel'], false], OUTLINE.sel, ['boolean', ['feature-state', 'hover'], false], OUTLINE.hover, OUTLINE.base],
      'line-width': ['case', ['boolean', ['feature-state', 'sel'], false], 3, ['boolean', ['feature-state', 'hover'], false], 2, 0.5] } }, before);
    setMounted(boundary);
    let hover: string | null = null;
    const setHover = (id: string | null) => {
      if (id === hover) return;
      if (hover) map.setFeatureState({ source: SRC, id: hover }, { hover: false });
      if (id) map.setFeatureState({ source: SRC, id }, { hover: true });
      hover = id;
    };
    const hit = (e: maplibregl.MapMouseEvent) => {
      const f = map.queryRenderedFeatures(e.point, { layers: [live.current.extrude ? 'a-ext' : 'a-fill'] })[0];
      return f ? String(f.properties?.[cfg.boundaryProp]) : null;
    };
    const move = (e: maplibregl.MapMouseEvent) => {
      const key = hit(e);
      setHover(key);
      map.getCanvas().style.cursor = key ? 'pointer' : '';
      setTip(key ? { x: e.point.x, y: e.point.y, key } : null);
    };
    const leave = () => { setHover(null); setTip(null); };
    const click = (e: maplibregl.MapMouseEvent) => { if (!useCam.getState().rotateMode) useStore.getState().select(hit(e)); };
    map.on('mousemove', move); map.on('mouseout', leave); map.on('click', click);
    return () => {
      map.off('mousemove', move); map.off('mouseout', leave); map.off('click', click);
      cancelAnimationFrame(tween.current.raf);
      tween.current = { ids: [], cur: new Float32Array(0), raf: 0 };
      if (!map.getStyle()) return; // map already removed on unmount
      ['a-fill', 'a-ext', 'a-line'].forEach((id) => map.getLayer(id) && map.removeLayer(id));
      if (map.getSource(SRC)) map.removeSource(SRC);
      setMounted(null); setTip(null);
    };
  }, [ready, boundary, level]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mounted) return;
    map.setLayoutProperty('a-fill', 'visibility', extrude ? 'none' : 'visible');
    map.setLayoutProperty('a-ext', 'visibility', extrude ? 'visible' : 'none');
    map.setPaintProperty('a-fill', 'fill-opacity', opacity);
    map.setPaintProperty('a-ext', 'fill-extrusion-opacity', opacity);
  }, [mounted, extrude, opacity]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mounted || !values) return;
    const prop = LEVELS[level].boundaryProp, tw = tween.current;
    cancelAnimationFrame(tw.raf);
    const ids = mounted.geo.features.map((f) => String(f.properties?.[prop]));
    const span = values.max - values.min || 1;
    const to = Float32Array.from(ids, (id) => { const v = values.get(id); return v === null ? -1 : Math.sqrt(Math.max(0, (v - values.min) / span)); });
    const first = tw.cur.length !== ids.length;
    const from = first ? null : tw.cur.slice();
    tw.ids = ids; tw.cur = first ? new Float32Array(ids.length) : tw.cur;
    const t0 = performance.now(), dur = first || reduced() ? 0 : 300;
    const step = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      ids.forEach((id, i) => {
        const a = from ? from[i] : to[i], b = to[i];
        const t = a < 0 || b < 0 ? b : a + (b - a) * k;
        if (t !== tw.cur[i] || first) { tw.cur[i] = t; map.setFeatureState({ source: SRC, id }, { t }); }
      });
      if (k < 1) tw.raf = requestAnimationFrame(step);
    };
    step(t0);
    return () => cancelAnimationFrame(tw.raf);
  }, [mounted, values, level]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mounted || !selected) return;
    map.setFeatureState({ source: SRC, id: selected }, { sel: true });
    return () => { if (map.getSource(SRC)) map.setFeatureState({ source: SRC, id: selected }, { sel: false }); };
  }, [mounted, selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !cmd) return;
    const ms = reduced() ? 0 : cmd.ms;
    if (cmd.kind === 'fit' && cmd.bounds) {
      map.fitBounds(cmd.bounds, { padding: { top: 80, bottom: 80, left: MOBILE ? 20 : 440, right: MOBILE ? 20 : 220 }, maxZoom: 13, duration: reduced() ? 0 : 1400 });
    } else if (cmd.kind === 'reset') {
      map.easeTo({ center: HOUSTON.center, zoom: MOBILE ? 8.8 : HOUSTON.zoom, pitch: HOUSTON.pitch, bearing: 0, duration: ms });
    } else {
      const from = normBearing(map.getBearing()), b = cmd.bearing ?? from;
      const target = from + normBearing(b - from);
      const opts = { bearing: cmd.ms ? target : b, pitch: clampPitch(cmd.pitch ?? map.getPitch()) };
      if (ms) map.easeTo({ ...opts, duration: ms }); else map.jumpTo(opts);
    }
  }, [ready, cmd]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !rotateMode) return;
    let start: { x: number; y: number; b: number; p: number } | null = null;
    const down = (e: maplibregl.MapMouseEvent) => {
      if (e.originalEvent.button === 0) start = { x: e.originalEvent.clientX, y: e.originalEvent.clientY, b: map.getBearing(), p: map.getPitch() };
    };
    const move = (e: MouseEvent) => start && map.jumpTo({ bearing: start.b + (e.clientX - start.x) * 0.4, pitch: clampPitch(start.p + (start.y - e.clientY) * 0.3) });
    const up = () => { start = null; };
    map.dragPan.disable();
    map.on('mousedown', down);
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    return () => {
      map.dragPan.enable(); map.off('mousedown', down);
      window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
    };
  }, [ready, rotateMode]);

  const v = tip && values?.get(tip.key);
  return (
    <>
      <div ref={box} className={'map-wrap' + (rotateMode ? ' rotating' : '')} />
      {tip && (
        <div className="tip" style={{ left: tip.x + 14, top: tip.y + 14 }} role="status">
          <b>{areaName(level, tip.key, facts)}</b>
          <span>{v == null ? 'Population under 500: rate not shown' : rate ? `${fmt(v, 1)} per 1,000 residents` : `${fmt(v)} offenses`}</span>
        </div>
      )}
    </>
  );
}
