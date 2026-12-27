// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';

export interface DebugState {
  /** Quantas vezes mais rápido correm obras, patrulhas, chamados, casos e descansos. Vale para o que começar depois. */
  timeScale: number;
  setTimeScale: (scale: number) => void;
}

export const useDebugStore = create<DebugState>()((set) => ({
  timeScale: 1,
  setTimeScale: (timeScale) => set({ timeScale }),
}));

/** Minutos de jogo em milissegundos reais, já com o acelerador de testes. */
export const minutes = (n: number) => (n * 60_000) / useDebugStore.getState().timeScale;
