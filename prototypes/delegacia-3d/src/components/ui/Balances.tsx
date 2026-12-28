// PROTOTYPE - NOT FOR PRODUCTION
import type { ReactNode } from 'react';
import { useGameStore } from '../../store/gameStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { GameIcon } from './GameIcon.tsx';
import { compactDollars, decimal } from './labels.ts';

/** Saldos para o topo das telas cheias, que cobrem o HUD. */
export function Balances({ wildcards }: { wildcards?: boolean }) {
  const { money, gems } = useGameStore();
  const wildcardTokens = useStaffStore((s) => s.wildcardTokens);
  const items: [icon: ReactNode, label: string, value: string][] = [[<GameIcon name="cash" label="Dinheiro" className="size-5.5" />, 'Dinheiro', compactDollars(money, 1_000_000)], [<GameIcon name="gem" label="Gemas" className="size-5" />, 'Gemas', decimal(gems)]];
  if (wildcards) items.push([<GameIcon name="wildcard" label="Fichas coringa" className="size-5" />, 'Fichas coringa', decimal(wildcardTokens)]);
  return (
    <div className="flex gap-1.5">
      {items.map(([icon, label, value]) => (
        <span key={label} title={label} className="wallet flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-extrabold text-white tabular-nums">
          {icon}{value}
        </span>
      ))}
    </div>
  );
}
