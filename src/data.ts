import { useEffect, useMemo, useState } from 'react';
import { COUNTIES, DATA_URL, LEVELS, MIN_POP, type Level } from './constants';
import type { Bounds } from './camera';
import type { Filters } from './store';

export interface Dims { offense: string[]; nibrs_category: string[]; nibrs_crime_against: string[]; premise: string[]; hour_bucket: string[] }

export interface Facts {
  dims: Dims; n: number; keys: string[]; idx: Map<string, number>;
  key: Int32Array; month: Uint8Array; wkend: Uint8Array;
  off: Uint8Array; ag: Uint8Array; pr: Uint8Array; hr: Uint8Array; offenses: Int32Array;
  pop: Float64Array | null; names: Record<string, string>;
}

export interface Boundary { geo: GeoJSON.FeatureCollection; bounds: Map<string, Bounds> }

const getJson = async <T,>(file: string): Promise<T> => {
  const r = await fetch(DATA_URL + file);
  if (!r.ok || (r.headers.get('content-type') ?? '').includes('html')) throw new Error(`${file} not found`);
  return r.json();
};

const shift = (a: number[]) => Uint8Array.from(a, (v) => v + 1);

const factsCache = new Map<Level, Promise<Facts>>();
export const loadFacts = (level: Level) => {
  let p = factsCache.get(level);
  if (!p) {
    const cfg = LEVELS[level];
    p = (async () => {
      const [raw, extra] = await Promise.all([
        getJson<{ dims: Dims; cols: Record<string, any[]> }>(cfg.facts),
        level === 'tract' ? getJson<Record<string, { population: number }>>('tract_summary.json') : level === 'neighborhood' ? getJson<Record<string, string>>('neighborhood_names.json') : null,
      ]);
      const c = raw.cols, keys: string[] = [], idx = new Map<string, number>();
      const key = new Int32Array(c.offenses.length);
      (c[cfg.keyCol] as string[]).forEach((k, i) => {
        let j = idx.get(k);
        if (j === undefined) { j = keys.length; idx.set(k, j); keys.push(k); }
        key[i] = j;
      });
      const summary = level === 'tract' ? (extra as Record<string, { population: number }>) : null;
      return {
        dims: raw.dims, n: key.length, keys, idx, key,
        month: Uint8Array.from(c.month), wkend: Uint8Array.from(c.is_weekend),
        off: shift(c.offense), ag: shift(c.nibrs_crime_against), pr: shift(c.premise), hr: shift(c.hour_bucket),
        offenses: Int32Array.from(c.offenses),
        pop: summary && Float64Array.from(keys, (k) => { const v = summary[k]?.population; return v >= MIN_POP ? v : NaN; }),
        names: level === 'neighborhood' ? (extra as Record<string, string>) : {},
      };
    })();
    p.catch(() => factsCache.delete(level));
    factsCache.set(level, p);
  }
  return p;
};

const walk = (c: any, b: Bounds) => {
  if (typeof c[0] === 'number') { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); }
  else for (const x of c) walk(x, b);
};

const boundaryCache = new Map<Level, Promise<Boundary>>();
export const loadBoundary = (level: Level) => {
  let p = boundaryCache.get(level);
  if (!p) {
    const cfg = LEVELS[level];
    p = getJson<GeoJSON.FeatureCollection>(cfg.boundary).then((geo) => {
      const bounds = new Map<string, Bounds>();
      for (const f of geo.features) {
        const b: Bounds = [180, 90, -180, -90];
        walk((f.geometry as any).coordinates, b);
        bounds.set(String(f.properties?.[cfg.boundaryProp]), b);
      }
      return { geo, bounds };
    });
    p.catch(() => boundaryCache.delete(level));
    boundaryCache.set(level, p);
  }
  return p;
};

export type Status = 'loading' | 'ok' | 'missing';

export function useLevelData(level: Level) {
  // each result is tagged with its level so a render right after a level switch never pairs old data with the new level
  const [facts, setFacts] = useState<{ level: Level; v: Facts } | null>(null);
  const [boundary, setBoundary] = useState<{ level: Level; v: Boundary } | null>(null);
  const [failed, setFailed] = useState<{ level: Level; boundary?: boolean; error?: string } | null>(null);
  useEffect(() => {
    let live = true;
    loadFacts(level).then((v) => live && setFacts({ level, v })).catch((e) => live && setFailed((p) => ({ ...(p?.level === level ? p : null), level, error: String(e.message ?? e) })));
    loadBoundary(level).then((v) => live && setBoundary({ level, v })).catch(() => live && setFailed((p) => ({ ...(p?.level === level ? p : null), level, boundary: true })));
    return () => { live = false; };
  }, [level]);
  const fail = failed?.level === level ? failed : null;
  const b = boundary?.level === level ? boundary.v : null;
  const status: Status = b ? 'ok' : fail?.boundary ? 'missing' : 'loading';
  return { facts: facts?.level === level ? facts.v : null, boundary: b, status, error: fail?.error ?? null };
}

interface Mask { off: Uint8Array; ag: Uint8Array; pr: Uint8Array; hr: Uint8Array; m0: number; m1: number; wk: number }

const lut = (labels: string[], pick: string[] | null) => {
  const m = new Uint8Array(labels.length + 1);
  m[0] = pick ? 0 : 1;
  labels.forEach((l, i) => { m[i + 1] = !pick || pick.includes(l) ? 1 : 0; });
  return m;
};

const compile = (d: Dims, f: Filters): Mask => ({
  off: lut(d.offense, f.offense ? [f.offense] : null),
  ag: lut(d.nibrs_crime_against, f.against.length ? f.against : null),
  pr: lut(d.premise, f.premise ? [f.premise] : null),
  hr: lut(d.hour_bucket, f.hours.length ? f.hours : null),
  m0: f.m0, m1: f.m1, wk: f.day === 'all' ? -1 : f.day === 'weekend' ? 1 : 0,
});

export interface Agg { sums: Float64Array; total: number; monthly: Float64Array }

export function aggregate(fx: Facts, f: Filters): Agg {
  const { off, ag, pr, hr, m0, m1, wk } = compile(fx.dims, f);
  const sums = new Float64Array(fx.keys.length), monthly = new Float64Array(12);
  let total = 0;
  for (let i = 0; i < fx.n; i++) {
    if (!(off[fx.off[i]] & ag[fx.ag[i]] & pr[fx.pr[i]] & hr[fx.hr[i]])) continue;
    if (wk >= 0 && fx.wkend[i] !== wk) continue;
    const m = fx.month[i], v = fx.offenses[i];
    monthly[m - 1] += v;
    if (m >= m0 && m <= m1) { sums[fx.key[i]] += v; total += v; }
  }
  return { sums, total, monthly };
}

export interface Detail { total: number; monthly: number[]; hours: { label: string; v: number }[]; top: { label: string; v: number }[] }

export function detail(fx: Facts, f: Filters, key: string): Detail | null {
  const k = fx.idx.get(key);
  if (k === undefined) return null;
  const { off, ag, pr, hr, m0, m1, wk } = compile(fx.dims, f);
  const monthly = new Array(12).fill(0), hours = new Array(fx.dims.hour_bucket.length).fill(0), offs = new Array(fx.dims.offense.length).fill(0);
  let total = 0;
  for (let i = 0; i < fx.n; i++) {
    if (fx.key[i] !== k || !(off[fx.off[i]] & ag[fx.ag[i]] & pr[fx.pr[i]])) continue;
    if (wk >= 0 && fx.wkend[i] !== wk) continue;
    const m = fx.month[i], v = fx.offenses[i], okH = hr[fx.hr[i]] === 1, okM = m >= m0 && m <= m1;
    if (okH) monthly[m - 1] += v;
    if (okM && fx.hr[i]) hours[fx.hr[i] - 1] += v;
    if (okH && okM) { offs[fx.off[i] - 1] += v; total += v; }
  }
  const top = offs.map((v, i) => ({ label: fx.dims.offense[i], v })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
  return { total, monthly, hours: hours.map((v, i) => ({ label: fx.dims.hour_bucket[i], v })).sort((a, b) => a.label.localeCompare(b.label)), top };
}

export interface Values { get: (key: string) => number | null; min: number; max: number; total: number; monthly: Float64Array; ranked: { key: string; v: number }[] }

export function useValues(fx: Facts | null, f: Filters): Values | null {
  const { rate, offense, against, m0, m1, day, hours, premise } = f;
  return useMemo(() => {
    if (!fx) return null;
    const a = aggregate(fx, f);
    const val = (i: number) => (rate ? (fx.pop && fx.pop[i] > 0 ? (a.sums[i] / fx.pop[i]) * 1000 : null) : a.sums[i]);
    let min = Infinity, max = -Infinity;
    const ranked: Values['ranked'] = [];
    fx.keys.forEach((key, i) => {
      const v = val(i);
      if (v === null) return;
      if (v < min) min = v;
      if (v > max) max = v;
      ranked.push({ key, v });
    });
    ranked.sort((x, y) => y.v - x.v);
    const get = (key: string) => { const i = fx.idx.get(key); return i === undefined ? (rate ? null : 0) : val(i); };
    return { get, min: min === Infinity ? 0 : min, max: max === -Infinity ? 0 : max, total: a.total, monthly: a.monthly, ranked };
  }, [fx, rate, offense, against, m0, m1, day, hours, premise]);
}

export const areaName = (level: Level, key: string, fx: Facts | null) => {
  if (level === 'neighborhood') return fx?.names[key] ?? key;
  if (level === 'beat') return `Beat ${key}`;
  const num = (Number(key.slice(5)) / 100).toFixed(key.endsWith('00') ? 0 : 2);
  return `Tract ${num}, ${COUNTIES[key.slice(2, 5)] ?? key.slice(2, 5)} County`;
};

export const fmt = (n: number, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d });
