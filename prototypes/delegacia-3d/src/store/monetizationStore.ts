// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { AD_DAILY_LIMIT, type AdType } from '../config/monetization.ts';

export interface AdUsage {
  /** Dia local do último uso, como 2026-12-31. */
  day: string;
  used: Partial<Record<AdType, number>>;
}

/** Quem exibe o anúncio. Ainda não há SDK: a tela que existir depois recebe uma implementação disto. */
export interface AdProvider {
  /** Verdadeiro se o jogador assistiu até o fim. */
  show: (type: AdType) => Promise<boolean>;
}

/** Dia no fuso do aparelho. */
export function dayOf(now: number) {
  const d = new Date(now);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

/** Anúncios que ainda restam hoje. O limite volta ao virar o dia. */
export const adsLeft = (usage: AdUsage, type: AdType, now: number) =>
  AD_DAILY_LIMIT[type] - (usage.day === dayOf(now) ? usage.used[type] ?? 0 : 0);

export interface MonetizationState extends AdUsage {
  /** Registra um anúncio assistido. Falso, sem registrar, se o limite do dia acabou. */
  registerAd: (type: AdType, now?: number) => boolean;
  resetAds: (usage?: AdUsage) => void;
}

export const useMonetizationStore = create<MonetizationState>()((set, get) => ({
  day: '',
  used: {},
  registerAd: (type, now = Date.now()) => {
    if (adsLeft(get(), type, now) <= 0) return false;
    const day = dayOf(now);
    set((s) => {
      const used = s.day === day ? s.used : {};
      return { day, used: { ...used, [type]: (used[type] ?? 0) + 1 } };
    });
    return true;
  },
  resetAds: (usage) => set({ day: usage?.day ?? '', used: usage?.used ?? {} }),
}));
