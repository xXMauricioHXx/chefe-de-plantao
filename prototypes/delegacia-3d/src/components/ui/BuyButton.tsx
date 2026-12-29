// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { missingRequirement, useGameStore, worksBlocker } from '../../store/gameStore.ts';
import { dollars } from './labels.ts';

/** O que falta para poder comprar: requisito, depois equipe de obra livre, depois dinheiro. */
function useBlocker(zone: ZoneConfig, cost: number) {
  const game = useGameStore();
  const busy = useMapStore((s) => worksBlocker(s.zones));
  return missingRequirement(zone, game) ?? busy ?? (game.money < cost ? `Faltam ${dollars(cost - game.money)}` : null);
}

/** Botão de preço para o rodapé de uma folha, com o motivo acima quando não dá. */
export function PriceButton({ action, cost, blocker, onClick }: { action: string; cost: number; blocker: string | null; onClick: () => void }) {
  return (
    <>
      {/* A linha fica reservada: sem ela, a folha mudaria de altura quando o motivo aparece ou some. */}
      <p className="m-0 mb-1.5 min-h-4 text-center text-xs leading-4 font-bold text-red-600">{blocker}</p>
      <button data-tutorial-id="build" disabled={blocker !== null} onClick={onClick}
        className={`h-11 w-full text-sm font-extrabold ${BUTTON_LOOK.green}`}>
        {action} • {dollars(cost)}
      </button>
    </>
  );
}

/** Comprar um terreno ou construir uma sala. */
export const BuyButton = ({ zone, cost, onBuy }: { zone: ZoneConfig; cost: number; onBuy: () => void }) =>
  <PriceButton action="CONSTRUIR" cost={cost} blocker={useBlocker(zone, cost)} onClick={onBuy} />;
