// PROTOTYPE - NOT FOR PRODUCTION
import { useState } from 'react';
import { gemsToFinish } from '../../config/monetization.ts';
import { SUPPORT_ROOMS, type SupportRoomId } from '../../config/rooms.ts';
import type { SupportSlotId, TilePos, ZoneConfig } from '../../config/zones.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { availableRooms, buildCost, buildProgress, buildRoom, finishBuildWithGems } from '../../systems/construction.ts';
import { ArmoryModal } from './ArmoryModal.tsx';
import { BuyButton } from './BuyButton.tsx';
import { DetectivesModal } from './DetectivesModal.tsx';
import { EvidenceModal } from './EvidenceModal.tsx';
import { GymModal } from './GymModal.tsx';
import { InfirmaryModal } from './InfirmaryModal.tsx';
import { KitchenModal } from './KitchenModal.tsx';
import { GameIcon, InlineIcon } from './GameIcon.tsx';
import { dollars, ROOM_ICON } from './labels.ts';
import { Modal } from './Modal.tsx';
import { GuideText } from './GuideModal.tsx';
import { LabModal } from './LabModal.tsx';
import { RadioCenterModal } from './RadioCenterModal.tsx';
import { useConfirm } from './useConfirm.ts';
import { countdown, useNow } from './useNow.ts';

const ROOM_MODALS = { kitchen: KitchenModal, gym: GymModal, armory: ArmoryModal, infirmary: InfirmaryModal, forensic_lab: LabModal, radio_center: RadioCenterModal, evidence: EvidenceModal, detectives: DetectivesModal };

/** Slot vazio: escolher a sala. Em um de lugar fixo não há escolha, só a explicação e o preço. */
function RoomPicker({ zone, at, onClose }: { zone: ZoneConfig; at: TilePos; onClose: () => void }) {
  const zones = useMapStore((s) => s.zones);
  const rooms = availableRooms(zone, zones);
  const [picked, setPicked] = useState<SupportRoomId>(rooms[0]);
  const room = SUPPORT_ROOMS[picked];
  return (
    <Modal sheet="tall" theme="works" icon={zone.fixedRoom ? ROOM_ICON[zone.fixedRoom] : 'room_empty'} title={zone.name.toUpperCase()} detail={zone.fixedRoom ? '' : zone.slot?.owned ? 'Terreno seu' : `Terreno ${dollars(zone.unlockCost)}`} onClose={onClose}
      footer={<BuyButton zone={zone} cost={buildCost(zone, picked)}
        onBuy={() => { if (buildRoom(zone.id as SupportSlotId, picked, at).ok) onClose(); }} />}>
      <div className="grid gap-2.5">
        {!zone.fixedRoom && <div data-tutorial-id="room-options" className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Sala">
          {rooms.map((id) => (
            <button key={id} role="radio" aria-checked={id === picked} onClick={() => setPicked(id)}
              className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-slate-900 ${id === picked ? 'border-amber-500 bg-amber-50 shadow-[inset_0_0_0_1px_#f59e0b]' : 'border-slate-200 bg-white shadow-sm'}`}>
              <GameIcon name={ROOM_ICON[id]} className="size-9" />
              <span className="grid min-w-0 gap-0.5">
                <strong className="text-xs leading-4 font-bold">{SUPPORT_ROOMS[id].name}</strong>
                <span className="text-[11px] leading-4 font-semibold text-emerald-700">+{dollars(SUPPORT_ROOMS[id].cost)}</span>
              </span>
            </button>
          ))}
        </div>}
        <div className="rounded-xl bg-slate-100 p-2.5">
          {/* min-h: a sala de texto mais longo, para a folha não mudar de altura ao trocar. */}
          <div className="min-h-28"><GuideText id={picked} /></div>
          <span className="mt-1.5 inline-block rounded-full bg-white px-2 text-[11px] leading-5 font-semibold text-slate-700"><InlineIcon name="time" />Obra: {room.buildMinutes} min</span>
        </div>
      </div>
    </Modal>
  );
}

/** Slot em obra. */
function BuildProgress({ zone, readyAt, onClose }: { zone: ZoneConfig; readyAt: number; onClose: () => void }) {
  const gems = useGameStore((s) => s.gems);
  const now = useNow(true);
  const price = gemsToFinish(readyAt, now);
  const { sure, onClick } = useConfirm(() => { if (finishBuildWithGems(zone.id as SupportSlotId).ok) onClose(); });
  const room = zone.slot!.room!;
  const done = Math.round(buildProgress(room, readyAt, now) * 100);
  const short = price - gems;
  return (
    <Modal sheet="half" theme="works" icon="works" title={SUPPORT_ROOMS[room].name} detail="Em obra" onClose={onClose}>
      <div className="grid gap-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">Progresso da obra</span>
            <span className="font-extrabold text-slate-800 tabular-nums"><InlineIcon name="time" />{countdown(readyAt, now)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Progresso da obra" aria-valuenow={done}>
            <div className="h-full rounded-full bg-amber-500 transition-all duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${done}%` }} />
          </div>
        </div>
        <button disabled={short > 0} onClick={onClick}
          className={`h-11 rounded-xl text-sm font-extrabold text-white shadow-sm disabled:cursor-default disabled:bg-slate-300 disabled:text-slate-600 ${sure ? 'bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
          {sure ? 'CONFIRMAR?' : 'TERMINAR AGORA'} • <InlineIcon name="gem" label="gemas" />{price}
        </button>
        {short > 0 && <p className="m-0 text-center text-xs font-semibold text-amber-700">{short === 1 ? 'Falta 1 gema.' : `Faltam ${short} gemas.`}</p>}
      </div>
    </Modal>
  );
}

/** Painel de um slot: escolher a sala, acompanhar a obra ou usar a sala pronta. */
export function SupportSlotModal({ zone, at, onClose }: { zone: ZoneConfig; at: TilePos; onClose: () => void }) {
  const { room, readyAt } = zone.slot!;
  if (readyAt !== null) return <BuildProgress zone={zone} readyAt={readyAt} onClose={onClose} />;
  if (!room) return <RoomPicker zone={zone} at={at} onClose={onClose} />;
  const RoomModal = ROOM_MODALS[room];
  return <RoomModal zone={zone} onClose={onClose} />;
}
