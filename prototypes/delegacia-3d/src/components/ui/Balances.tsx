// PROTOTYPE - NOT FOR PRODUCTION
import { useGameStore } from '../../store/gameStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { compactDollars, decimal } from './labels.ts';

/** Saldos para o topo das telas cheias, que cobrem o HUD. */
export function Balances({ wildcards }: { wildcards?: boolean }) {
  const { money, gems } = useGameStore();
  const wildcardTokens = useStaffStore((s) => s.wildcardTokens);
  const items = [['💵', 'Dinheiro', compactDollars(money, 1_000_000)], ['💎', 'Gemas', decimal(gems)]];
  if (wildcards) items.push(['🃏', 'Fichas coringa', decimal(wildcardTokens)]);
  return (
    <div className="flex gap-1.5">
      {items.map(([icon, label, value]) => (
        <span key={label} className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--secondary)] text-xs font-bold text-white tabular-nums">
          <span role="img" aria-label={label} title={label}>{icon}</span>{value}
        </span>
      ))}
    </div>
  );
}
