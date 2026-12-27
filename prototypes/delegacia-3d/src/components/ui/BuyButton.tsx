// PROTOTYPE - NOT FOR PRODUCTION
import type { ZoneConfig } from '../../config/zones.ts';
import { missingRequirement, useGameStore } from '../../store/gameStore.ts';
import { dollars } from './labels.ts';

/** O que falta para poder comprar: requisito primeiro, depois dinheiro. */
function useBlocker(zone: ZoneConfig, cost: number) {
  const game = useGameStore();
  return missingRequirement(zone, game) ?? (game.money < cost ? `Faltam ${dollars(cost - game.money)}` : null);
}

/** Botão de preço para o rodapé de uma folha, com o motivo acima quando não dá. */
export function PriceButton({ action, cost, blocker, onClick }: { action: string; cost: number; blocker: string | null; onClick: () => void }) {
  return (
    <>
      {/* A linha fica reservada: sem ela, a folha mudaria de altura quando o motivo aparece ou some. */}
      <p className="m-0 mb-1.5 min-h-4 text-center text-xs leading-4 font-bold text-red-600">{blocker}</p>
      <button data-tutorial-id="build" disabled={blocker !== null} onClick={onClick}
        className="h-11 w-full rounded-xl bg-emerald-600 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-500">
        {action} • {dollars(cost)}
      </button>
    </>
  );
}

/** Comprar um terreno ou construir uma sala. */
export const BuyButton = ({ zone, cost, onBuy }: { zone: ZoneConfig; cost: number; onBuy: () => void }) =>
  <PriceButton action="CONSTRUIR" cost={cost} blocker={useBlocker(zone, cost)} onClick={onBuy} />;
