// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import type { Reward } from '../config/calls.ts';

/** Aviso curto que aparece sobre o mapa e some sozinho. */
export interface Notice { id: number; icon: string; title: string; text: string; reward?: Reward }

export interface NoticeState {
  /** Do mais antigo para o mais novo. A tela mostra um por vez. */
  notices: readonly Notice[];
  notify: (notice: Omit<Notice, 'id'>) => void;
  dismissNotice: (id: number) => void;
  clearNotices: () => void;
}

/** Mais que isto na fila, os antigos somem (muito tempo com o jogo fechado). */
const MAX_NOTICES = 4;
let nextId = 0;

export const useNoticeStore = create<NoticeState>()((set) => ({
  notices: [],
  notify: (notice) => set((s) => {
    // Tocar várias vezes em algo trancado não enche a fila.
    const repeated = !notice.reward && s.notices.some((n) => n.title === notice.title && n.text === notice.text);
    return repeated ? s : { notices: [...s.notices, { ...notice, id: nextId++ }].slice(-MAX_NOTICES) };
  }),
  dismissNotice: (id) => set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
  clearNotices: () => set({ notices: [] }),
}));
