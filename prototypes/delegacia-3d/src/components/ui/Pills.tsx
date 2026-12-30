// PROTOTYPE - NOT FOR PRODUCTION
import type { ReactNode } from 'react';
import type { Reward } from '../../config/calls.ts';
import { tokenText } from '../../store/dispatchStore.ts';
import { clueChance, useCaseStore } from '../../store/caseStore.ts';
import { cluesLeftToday, needsClues, useWantedStore } from '../../store/wantedStore.ts';
import { InlineIcon } from './GameIcon.tsx';
import { dollars } from './labels.ts';

/** Tamanho único das etiquetas do jogo. */
export const PILL_SIZE = 'px-2 py-1 text-[13px] leading-4 font-bold whitespace-nowrap tabular-nums';

/** Etiqueta curta. `label` = o que o leitor de tela diz no lugar do texto abreviado. */
export const Pill = ({ color, label, children }: { color: string; label?: string; children: ReactNode }) => (
  <span role={label && 'img'} aria-label={label} className={`rounded-full ${PILL_SIZE} ${color}`}>{children}</span>
);

/** Chance de o caso dar uma pista de Procurado; garantida se o anterior não deu. Some quando já não falta nenhuma. */
export function CluePill() {
  const wanted = useWantedStore();
  const due = useCaseStore((s) => s.clueDue);
  const chance = `${Math.round(clueChance() * 100)}%`;
  if (!needsClues(wanted)) return null;
  if (cluesLeftToday(wanted, Date.now()) === 0) return <Pill color="bg-slate-200 text-slate-800" label="As pistas de Procurado de hoje acabaram"><InlineIcon name="clue" />Pista só amanhã</Pill>;
  return <Pill color="bg-amber-100 text-amber-900" label={due ? 'Pista de Procurado garantida' : `${chance} de chance de pista de Procurado`}><InlineIcon name="clue" />{due ? '+1 Pista' : `+${chance} Pista`}</Pill>;
}

/** `each`: texto depois das fichas quando vão vários policiais, porque cada um recebe as suas. */
export function Gains({ reward: { money, reputation, xp, orderPoints }, tokens, each }: { reward: Reward; tokens: number; each: string }) {
  return (
    <>
      {!!money && <Pill color="bg-green-100 text-green-800">+{dollars(money)}</Pill>}
      {!!reputation && <Pill color="bg-purple-100 text-purple-800" label={`+${reputation} de reputação`}>+{reputation} Rep.</Pill>}
      {!!xp && <Pill color="bg-blue-100 text-blue-800">+{xp} XP</Pill>}
      {!!orderPoints && <Pill color="bg-cyan-100 text-cyan-800">+{orderPoints} Ordem</Pill>}
      {tokens > 0 && <Pill color="bg-amber-100 text-amber-900" label={tokenText(tokens)}>+{tokens} {tokens === 1 ? 'Ficha' : 'Fichas'}{each}</Pill>}
    </>
  );
}
