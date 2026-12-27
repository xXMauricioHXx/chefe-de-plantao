// PROTOTYPE - NOT FOR PRODUCTION
import { useState, type ReactNode } from 'react';
import type { EquipmentId } from '../../config/equipment.ts';
import type { SupportSlotId, ZoneConfig } from '../../config/zones.ts';
import { leadOf, useStaffStore } from '../../store/staffStore.ts';
import { demolishRoom, refundOf } from '../../systems/construction.ts';
import { dollars, ROOM_ICON } from './labels.ts';
import { LeadSlot } from './LeadSlot.tsx';
import { Modal } from './Modal.tsx';
import { SECTOR_STEP } from '../../config/tutorialSteps.ts';
import { useTutorialStep } from './useTutorialTriggers.ts';
import { useConfirm } from './useConfirm.ts';

export interface RoomModalProps { zone: ZoneConfig; onClose: () => void }

export const EQUIPMENT_ICON: Record<EquipmentId, string> = {
  coffee: '☕', pantry: '🥪', tables: '🪑',
  punching_bag: '🥊', weights: '🏋️', treadmill: '🏃',
  workbench: '🔫', vests: '🦺', ammo_safe: '🗄️', research: '📘',
  beds: '🛏️', medicine: '💊', diagnosis: '🩺',
  radio_console: '🎙️', phone_lines: '☎️', city_map: '🗺️',
  shelves: '🗄️', seal_desk: '🏷️', evidence_locker: '🔐',
  clue_board: '📌', profiles: '📇', detective_desks: '🗒️',
};

export const SHEET_HEADING = 'm-0 mb-1.5 flex justify-between text-xs font-bold text-slate-600 uppercase';

/** Linha discreta no rodapé. Demolir pede um segundo toque; o slot vazio volta a mostrar a escolha de sala. */
export function Remodel({ zone }: { zone: ZoneConfig }) {
  const [error, setError] = useState<string | null>(null);
  const { room, levels } = zone.slot!;
  const lead = useStaffStore((s) => leadOf(room!, s.members));
  const { sure, onClick } = useConfirm(() => {
    const result = demolishRoom(zone.id as SupportSlotId);
    if (!result.ok) setError(result.reason);
  });
  return (
    <div className="flex items-center justify-between gap-2">
      <span role="status" className={`text-[11px] leading-4 ${error && !sure ? 'text-red-700' : 'text-slate-600'}`}>
        {sure ? `As melhorias também saem${lead ? ' e o chefe fica livre' : ''}. O terreno continua seu.` : error ?? `Trocar sala (devolve ${dollars(refundOf(room!, levels))})`}
      </span>
      {/* after: alvo de toque maior que o desenho. */}
      <button onClick={() => { setError(null); onClick(); }}
        className={`relative h-8 min-h-0 shrink-0 rounded-lg border px-3 text-xs font-bold after:absolute after:-inset-1.5 ${sure ? 'border-red-700 bg-red-700 text-white' : 'border-red-300 bg-red-50 text-red-600'}`}>
        {sure ? 'Confirmar' : 'Demolir'}
      </button>
    </div>
  );
}

/** Painel claro de uma sala de apoio sem equipamentos, hoje só o Laboratório: o conteúdo dela e, no rodapé, a demolição. As outras usam `EquipmentPanel`. */
export function RoomSheet({ zone, onClose, children }: RoomModalProps & { children?: ReactNode }) {
  const room = zone.slot!.room!;
  useTutorialStep(SECTOR_STEP[room]);
  useTutorialStep('first_lead');
  return (
    <Modal sheet="max" help={room} theme="lab" title={`${ROOM_ICON[room]} LABORATÓRIO`} detail="Apoio" onClose={onClose} footer={<Remodel zone={zone} />}>
      <div className="grid grid-cols-1 gap-3">
        <LeadSlot sector={room} />
        <p className="m-0 text-left text-xs text-slate-600">{zone.description}</p>
        {children}
      </div>
    </Modal>
  );
}
