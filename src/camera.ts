import { create } from 'zustand';

export const DEFAULT_PITCH = 45;
export const MAX_PITCH = 70;
export type Bounds = [number, number, number, number];

export interface CamCmd { nonce: number; kind: 'set' | 'reset' | 'fit'; bearing?: number; pitch?: number; bounds?: Bounds; ms: number }

interface Cam {
  bearing: number; pitch: number; rotateMode: boolean; used: boolean; cmd: CamCmd | null;
  set: (p: Partial<Pick<Cam, 'bearing' | 'pitch' | 'rotateMode' | 'used'>>) => void;
  send: (c: Omit<CamCmd, 'nonce'>) => void;
}

export const useCam = create<Cam>((set) => ({
  bearing: 0, pitch: DEFAULT_PITCH, rotateMode: false, used: false, cmd: null,
  set: (p) => set(p),
  send: (c) => set({ cmd: { ...c, nonce: Date.now() + Math.random() } }),
}));

export const normBearing = (b: number) => ((((b + 180) % 360) + 360) % 360) - 180;
