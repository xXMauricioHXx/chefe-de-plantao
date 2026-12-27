// PROTOTYPE - NOT FOR PRODUCTION
/** Resposta de uma ação do jogador. `reason` é um texto pronto para mostrar na tela. */
export type Result = { ok: true } | { ok: false; reason: string };

export const OK: Result = { ok: true };
export const fail = (reason: string): Result => ({ ok: false, reason });
