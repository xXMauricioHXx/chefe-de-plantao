// PROTOTYPE - NOT FOR PRODUCTION
export type AdType = 'speed_operation' | 'speed_build' | 'extra_reward' | 'fast_heal' | 'offline_double';

/** Anúncios recompensados por dia, por tipo. Provisório. */
export const AD_DAILY_LIMIT: Record<AdType, number> = {
  speed_operation: 5, speed_build: 5, extra_reward: 3, fast_heal: 3, offline_double: 2,
};

/** Duração do anúncio de teste, em segundos. */
export const AD_SECONDS = 5;

/** Parte do tempo restante que um anúncio corta. */
export const AD_TIME_CUT = 0.5;

/** Preço, em gemas, de cada ficha que falta. */
export const GEMS_PER_TOKEN = 2;
/** Gemas só completam: pelo menos esta parte do custo precisa ser paga em fichas. */
export const MIN_TOKEN_SHARE = 0.5;
/** Gemas para concluir na hora: `base` pelo primeiro minuto que falta; `curve` menor que 1 dá desconto às esperas longas. */
export const GEM_SPEED = { base: 2, curve: 0.8 } as const;

export const gemsForTokens = (tokens: number) => Math.max(0, tokens) * GEMS_PER_TOKEN;
/** Fichas completas que uma quantia de gemas cobre. */
export const tokensForGems = (gems: number) => Math.floor(Math.max(0, gems) / GEMS_PER_TOKEN);
/** Gemas para terminar agora algo que acaba em `endsAt`. */
export const gemsToFinish = (endsAt: number, now: number) => Math.max(1, Math.round(GEM_SPEED.base * (Math.max(0, endsAt - now) / 60_000) ** GEM_SPEED.curve));
/** Novo fim depois de assistir a um anúncio. */
export const endAfterAd = (endsAt: number, now: number) => Math.round(now + Math.max(0, endsAt - now) * (1 - AD_TIME_CUT));
