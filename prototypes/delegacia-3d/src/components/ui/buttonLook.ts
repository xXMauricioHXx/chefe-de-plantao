// PROTOTYPE - NOT FOR PRODUCTION
/** Cara dos botões de ação: cantos firmes e uma borda mais escura em baixo, que some ao apertar. Tamanho e texto ficam com cada tela. */
const BASE = 'rounded-lg active:translate-y-0.5 active:shadow-none disabled:translate-y-0 disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none';

export const BUTTON_LOOK = {
  green: `${BASE} bg-emerald-600 text-white shadow-[0_3px_0_#065f46] hover:bg-emerald-700`,
  blue: `${BASE} bg-blue-600 text-white shadow-[0_3px_0_#1e3a8a] hover:bg-blue-700`,
  red: `${BASE} bg-red-700 text-white shadow-[0_3px_0_#7f1d1d]`,
  /** Voltar, trocar e outras ações secundárias. */
  gray: `${BASE} bg-slate-200 text-slate-800 shadow-[0_3px_0_#94a3b8]`,
  /** Recusar, demolir e remover, antes de confirmar. */
  softRed: `${BASE} bg-red-100 text-red-700 shadow-[0_3px_0_#f0a3a3]`,
} as const;
