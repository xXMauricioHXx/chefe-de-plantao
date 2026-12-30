// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { browserStorage } from '../systems/persistence.ts';

const KEYS = { on: 'delegacia-sons', music: 'delegacia-musica' } as const;
type Switch = keyof typeof KEYS;

export interface SoundState {
  /** Preferências deste aparelho: não vão para o save nem para a nuvem. */
  on: boolean;
  music: boolean;
  toggle: (which: Switch) => void;
}

const read = (which: Switch) => { if (typeof window === 'undefined') return true; try { return browserStorage()?.getItem(KEYS[which]) !== 'off'; } catch { return true; } };

export const useSoundStore = create<SoundState>()((set, get) => ({
  on: read('on'),
  music: read('music'),
  toggle: (which) => {
    const next = !get()[which];
    set({ [which]: next });
    // Armazenamento cheio ou bloqueado: vale só até fechar o jogo.
    try { if (typeof window !== 'undefined') browserStorage()?.setItem(KEYS[which], next ? 'on' : 'off'); } catch { /* segue sem guardar */ }
  },
}));
