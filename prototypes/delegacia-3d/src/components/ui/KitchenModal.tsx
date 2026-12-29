// PROTOTYPE - NOT FOR PRODUCTION
import { STAFF_RULES } from '../../config/staff.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { kitchenFactor, useStaffStore } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { finePercent } from './labels.ts';
import { SHEET_HEADING, type RoomModalProps } from './RoomSheet.tsx';
import { Places, StaffRows } from './RoomStaff.tsx';
import { countdown, useNow } from './useNow.ts';

/** Cozinha: equipamentos na grade; cadeiras, fila e quem pode fazer uma pausa na aba de descanso. */
export function KitchenModal(props: RoomModalProps) {
  const { members, rest } = useStaffStore();
  const now = useNow(true);
  const owned = Object.values(members).filter((m) => m.owned);
  const resting = owned.filter((m) => m.status === 'resting');
  const tired = owned.filter((m) => m.status === 'idle' && m.energy < STAFF_RULES.maxEnergy).sort((a, b) => a.energy - b.energy);
  const seated = resting.filter((m) => m.assisted).length;
  const seats = equipmentValue('tables', 0);
  const time = (factor: number) => countdown(STAFF_RULES.restMinutes * factor * 60_000, 0);
  return (
    <EquipmentPanel {...props} title="COZINHA" sector="kitchen" theme="kitchen"
      metrics={[
        ['chair', 'Cadeiras', `${seated}/${seats}`],
        ['wait', 'Na fila', String(resting.length - seated)],
        ['time', 'Descanso', time(kitchenFactor())],
        ['bolt', 'Gasto', `-${finePercent(1 - equipmentValue('coffee', 1))}`],
      ]}
      extraTabs={[{
        id: 'rest',
        label: resting.length > 0 ? `Descanso (${resting.length})` : 'Descanso',
        content: (
          <div className="grid gap-3">
            <Places title="Cadeiras" equipment="tables" icon="item_table" columns={2} now={now} members={resting} waitingTitle="Esperando cadeira" waitingNote="descansam mais devagar" />
            <section>
              <h3 className={SHEET_HEADING}>Podem fazer uma pausa</h3>
              <StaffRows members={tired} empty="Todos os policiais livres estão com a energia cheia." action="Descansar" time={time(seated < seats ? kitchenFactor() : 1)} onAction={(m) => rest(m.id)} />
            </section>
          </div>
        ),
      }]} />
  );
}
