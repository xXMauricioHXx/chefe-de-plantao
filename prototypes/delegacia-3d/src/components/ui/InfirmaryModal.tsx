// PROTOTYPE - NOT FOR PRODUCTION
import { equipmentValue } from '../../store/mapStore.ts';
import { bedMinutes, useStaffStore, type StaffMember } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import type { RoomModalProps } from './RoomSheet.tsx';
import { Places } from './RoomStaff.tsx';
import { countdown, useNow } from './useNow.ts';

const severity = (m: StaffMember) => {
  const severe = m.injury === 'severe';
  return <span className={`rounded px-1 text-[10px] ${severe ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'}`}>{severe ? 'Grave' : 'Leve'}</span>;
};

/** Enfermaria: equipamentos na grade; leitos e fila na aba de pacientes. */
export function InfirmaryModal({ zone, onClose }: RoomModalProps) {
  const members = useStaffStore((s) => s.members);
  const now = useNow(true);
  const patients = Object.values(members).filter((m) => m.status === 'injured');
  const treated = patients.filter((m) => m.assisted).length;
  const time = (injury: 'light' | 'severe') => countdown(bedMinutes(injury) * 60_000, 0);
  return (
    <EquipmentPanel zone={zone} title="ENFERMARIA" sector="infirmary" theme="clinic" onClose={onClose}
      metrics={[
        ['item_bed', 'Leitos', `${treated}/${equipmentValue('beds', 0)}`],
        ['wait', 'Na fila', String(patients.length - treated)],
        ['bandage', 'Cura leve', time('light')],
        ['ambulance', 'Cura grave', time('severe')],
      ]}
      extraTabs={[{
        id: 'patients',
        label: patients.length > 0 ? `Pacientes (${patients.length})` : 'Pacientes',
        content: (
          <div className="grid gap-3">
            <Places title="Leitos" equipment="beds" icon="item_bed" columns={3} now={now} tag={severity} members={patients} waitingTitle="Esperando leito" waitingNote="curam mais devagar" />
          </div>
        ),
      }]} />
  );
}
