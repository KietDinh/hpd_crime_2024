import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import type { Level } from './constants';

export interface Filters {
  level: Level; rate: boolean; extrude: boolean; against: string[]; offense: string | null;
  m0: number; m1: number; day: 'all' | 'weekday' | 'weekend'; hours: string[]; premise: string | null; opacity: number;
}

export const DEFAULTS: Filters = {
  level: 'tract', rate: false, extrude: false, against: [], offense: null, m0: 1, m1: 12, day: 'all', hours: [], premise: null, opacity: 0.8,
};

interface State extends Filters {
  selected: string | null;
  patch: (p: Partial<Filters>) => void;
  apply: (p: Partial<Filters>) => void;
  select: (k: string | null) => void;
}

const list = ['against', 'hours'] as const;

const encode = (f: Filters) => {
  const q = new URLSearchParams();
  (Object.keys(DEFAULTS) as (keyof Filters)[]).forEach((k) => {
    const v = f[k], d = DEFAULTS[k];
    if (JSON.stringify(v) === JSON.stringify(d)) return;
    q.set(k, Array.isArray(v) ? v.join('|') : String(v));
  });
  return q.toString();
};

const decode = (hash: string): Partial<Filters> => {
  const out: Record<string, unknown> = {};
  new URLSearchParams(hash.replace(/^#/, '')).forEach((v, k) => {
    if (!(k in DEFAULTS)) return;
    const d = DEFAULTS[k as keyof Filters];
    out[k] = (list as readonly string[]).includes(k) ? v.split('|').filter(Boolean) : typeof d === 'boolean' ? v === 'true' : typeof d === 'number' ? Number(v) : v;
  });
  // drop malformed share-link values so a bad hash cannot crash the app or blank the map
  if (!['tract', 'neighborhood', 'beat'].includes(out.level as string)) delete out.level;
  if (!['all', 'weekday', 'weekend'].includes(out.day as string)) delete out.day;
  for (const k of ['m0', 'm1']) { const n = out[k] as number; if (!Number.isInteger(n) || n < 1 || n > 12) delete out[k]; }
  const o = out.opacity as number; if (!(o >= 0.2 && o <= 1)) delete out.opacity;
  if (((out.m0 as number) ?? 1) > ((out.m1 as number) ?? 12)) { delete out.m0; delete out.m1; }
  if (out.rate && (out.level ?? 'tract') !== 'tract') out.rate = false;
  return out as Partial<Filters>;
};

export const useFilters = () => useStore(useShallow(pickFilters));

export const useStore = create<State>((set) => ({
  ...DEFAULTS, ...decode(location.hash), selected: null,
  patch: (p) => set((s) => (p.level ? { ...p, rate: p.level === 'tract' && (p.rate ?? s.rate), selected: null } : p)),
  apply: (p) => set({ ...DEFAULTS, ...p, selected: null }),
  select: (selected) => set({ selected }),
}));

export const pickFilters = (s: State): Filters => ({
  level: s.level, rate: s.rate, extrude: s.extrude, against: s.against, offense: s.offense,
  m0: s.m0, m1: s.m1, day: s.day, hours: s.hours, premise: s.premise, opacity: s.opacity,
});

useStore.subscribe((s) => {
  const h = encode(pickFilters(s));
  history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search);
});

// pasting a share link into a tab already showing the app only changes the hash, so restore from it too
window.addEventListener('hashchange', () => useStore.getState().apply(decode(location.hash)));
