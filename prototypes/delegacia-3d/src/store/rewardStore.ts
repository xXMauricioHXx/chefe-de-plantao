// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import type { SeizedKind } from '../config/seizures.ts';
import { useGameStore } from './gameStore.ts';
import { useMonetizationStore } from './monetizationStore.ts';
import { useStaffStore } from './staffStore.ts';

/** Um ganho da tela de recompensa. `tokens.amount` é para cada policial. */
export type RewardItem =
  | { kind: 'money' | 'reputation' | 'xp' | 'gems' | 'wildcards'; amount: number }
  | { kind: 'tokens'; amount: number; officerIds: readonly string[] }
  | { kind: 'seized'; item: SeizedKind }
  | { kind: 'clue' }
  /** Um trecho da história ou algo que abriu. */
  | { kind: 'news'; icon: string; title: string; text: string };

/** Um prêmio à espera da tela cheia. O valor normal já foi pago: a tela só mostra e, com anúncio, soma a segunda metade. */
export interface PendingReward {
  id: number;
  icon: string;
  title: string;
  subtitle: string;
  items: readonly RewardItem[];
  /** Feridos, oficina e outras notícias do trabalho. */
  notes: string;
  /** Sem a oferta de dobrar com anúncio. */
  noAd?: boolean;
  doubled: boolean;
}

export interface RewardState {
  /** Do mais antigo para o mais novo. A tela mostra um por vez. */
  rewards: readonly PendingReward[];
  /** Põe o prêmio na fila. Ganhos zerados ficam de fora. */
  showReward: (reward: Omit<PendingReward, 'id' | 'doubled'>) => void;
  /** Anúncio visto até o fim: paga de novo dinheiro e fichas. Falso, sem pagar, se já dobrou ou se o limite do dia acabou. */
  doubleReward: (id: number, now?: number) => boolean;
  dismissReward: (id: number) => void;
  resetRewards: () => void;
}

/** Só dinheiro e fichas dobram: gemas são moeda paga, e reputação aceleraria os níveis do chefe. */
export const canDouble = (item: RewardItem) => item.kind === 'money' || item.kind === 'tokens';

let nextId = 0;

export const useRewardStore = create<RewardState>()((set, get) => ({
  rewards: [],
  showReward: (reward) => set((s) => ({
    rewards: [...s.rewards, { ...reward, items: reward.items.filter((i) => !('amount' in i) || i.amount > 0), id: nextId++, doubled: false }],
  })),
  doubleReward: (id, now = Date.now()) => {
    const reward = get().rewards.find((r) => r.id === id);
    if (!reward || reward.doubled || reward.noAd || !reward.items.some(canDouble) || !useMonetizationStore.getState().registerAd('extra_reward', now)) return false;
    for (const item of reward.items) {
      // Fora dos totais: o prêmio do anúncio não conta para as missões de ganhar dinheiro.
      if (item.kind === 'money') useGameStore.getState().credit({ money: item.amount });
      if (item.kind === 'tokens') item.officerIds.forEach((officer) => useStaffStore.getState().addTokens(officer, item.amount));
    }
    set((s) => ({ rewards: s.rewards.map((r) => (r.id === id ? { ...r, doubled: true } : r)) }));
    return true;
  },
  dismissReward: (id) => set((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),
  resetRewards: () => set({ rewards: [] }),
}));
