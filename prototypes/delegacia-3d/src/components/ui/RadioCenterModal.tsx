// PROTOTYPE - NOT FOR PRODUCTION
import { CALL_RULES } from '../../config/calls.ts';
import { attendantShare, callInterval, useDispatchStore } from '../../store/dispatchStore.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { decimal, finePercent } from './labels.ts';
import type { RoomModalProps } from './RoomSheet.tsx';

/** Central de Rádio: o atendente resolve sozinho os chamados tranquilos que passarem do prazo. */
export function RadioCenterModal(props: RoomModalProps) {
  const share = useStaffStore(() => attendantShare());
  const waiting = useDispatchStore((s) => s.calls.filter((c) => c.status === 'open').length);
  const [soonest, latest] = callInterval().map((m) => decimal(Math.round(m * 10) / 10));
  return (
    <EquipmentPanel {...props} title="RÁDIO" sector="radio_center" theme="radio"
      note="O atendente não gasta equipe nem dá fichas, e o que ele resolve conta nas missões. Despachar você mesmo paga o prêmio inteiro. Chamado perigoso ainda expira sem equipe."
      metrics={[
        ['item_radio', 'Atendente', `${finePercent(share)}`],
        ['room_radio', 'Na espera', `${waiting}/${CALL_RULES.maxOpen}`],
        ['item_phone', 'Novo em', `${soonest}–${latest} min`],
        ['car_patrol', 'Despacho', `-${finePercent(equipmentValue('city_map', 0))}`],
      ]} />
  );
}
