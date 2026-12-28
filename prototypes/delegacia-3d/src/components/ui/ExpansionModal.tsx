// PROTOTYPE - NOT FOR PRODUCTION
import type { GuideId } from '../../config/guide.ts';
import { cellsIn } from '../../config/waypoints.ts';
import type { TilePos, ZoneId } from '../../config/zones.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { BuyButton } from './BuyButton.tsx';
import { GuideText } from './GuideModal.tsx';
import { Modal } from './Modal.tsx';
import { SupportSlotModal } from './SupportSlotModal.tsx';

/** Sala em que o jogador tocou, e onde mostrar o gasto. */
export interface ZoneChoice { id: ZoneId; at: TilePos }

/** Painel de uma sala trancada ou de um slot, em qualquer situação. */
export function ExpansionModal({ choice, onClose }: { choice: ZoneChoice; onClose: () => void }) {
  const zone = useMapStore((s) => s.zones.find((z) => z.id === choice.id));
  const buyZone = useGameStore((s) => s.buyZone);
  if (!zone) return null;
  if (zone.slot) return <SupportSlotModal zone={zone} at={choice.at} onClose={onClose} />;
  const cells = cellsIn(zone.id);
  return (
    <Modal sheet="tall" theme="works" icon="works" title={zone.name.toUpperCase()} detail={`Etapa ${zone.requiredStage}`} onClose={onClose}
      footer={<BuyButton zone={zone} cost={zone.unlockCost} onBuy={() => { buyZone(zone.id, choice.at); onClose(); }} />}>
      <div className="rounded-xl bg-slate-100 p-2.5 text-xs leading-4 text-slate-700">
        {cells > 0 ? (
          <>
            <p className="m-0 text-left">{zone.description}</p>
            <p className="m-0 mt-1.5 text-left font-semibold">{`Libera ${cells} vagas de cela.`}</p>
          </>
        ) : <GuideText id={zone.id as GuideId} />}
      </div>
    </Modal>
  );
}
