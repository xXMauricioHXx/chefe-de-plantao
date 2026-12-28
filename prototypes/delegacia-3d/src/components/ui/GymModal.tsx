// PROTOTYPE - NOT FOR PRODUCTION
import { RARITIES, STAFF_RULES } from '../../config/staff.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { canTrainMore, leadBuff, staffConfig, strengthOf, trainingGain, trainingMinutes, useStaffStore, type StaffMember } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { decimal } from './labels.ts';
import { SHEET_HEADING, type RoomModalProps } from './RoomSheet.tsx';
import { Occupants, StaffRows } from './RoomStaff.tsx';
import { countdown, useNow } from './useNow.ts';

const limitOf = (m: StaffMember) => RARITIES[staffConfig(m.id).rarity].maxTrainedStrength;
/** O que esta sessão ainda pode dar: o treino para no limite da raridade. */
const gain = (m: StaffMember) => `+${decimal(Math.min(trainingGain(m.id), limitOf(m) - m.trainedStrength))}`;

/** Academia: equipamentos na grade; quem está treinando e quem pode treinar na aba de treino. */
export function GymModal(props: RoomModalProps) {
  const { members, train } = useStaffStore();
  const now = useNow(true);
  const owned = Object.values(members).filter((m) => m.owned);
  const training = owned.filter((m) => m.status === 'training').sort((a, b) => a.busyUntil! - b.busyUntil!);
  const idle = owned.filter((m) => m.status === 'idle').sort((a, b) => strengthOf(b) - strengthOf(a));
  const full = idle.filter((m) => !canTrainMore(m));
  return (
    <EquipmentPanel {...props} title="ACADEMIA" sector="gym" theme="gym"
      metrics={[
        ['item_weights', 'Treinando', String(training.length)],
        ['time', 'Sessão', countdown(trainingMinutes() * 60_000, 0)],
        ['strength', 'Força', `+${decimal(equipmentValue('punching_bag', 0) * (1 + leadBuff('gym')))}`],
        ['item_treadmill', 'Operações', `-${Math.round(equipmentValue('treadmill', 0) * 100)}% tempo`],
      ]}
      extraTabs={[{
        id: 'training',
        label: training.length > 0 ? `Treino (${training.length})` : 'Treino',
        content: (
          <div className="grid gap-3">
            {training.length > 0 && (
              <section>
                <h3 className={SHEET_HEADING}>Treinando</h3>
                <Occupants members={training} now={now} tag={(m) => <span className="rounded bg-(--tint) px-1 text-[10px] text-(--badge)">{gain(m)} força</span>} />
              </section>
            )}
            <section>
              <h3 className={SHEET_HEADING}>Escolha quem treina</h3>
              <StaffRows members={idle.filter(canTrainMore)} empty="Nenhum policial livre pode treinar agora." action="Treinar" time={countdown(trainingMinutes() * 60_000, 0)}
                detail={(m) => `Força ${decimal(strengthOf(m))} (${gain(m)}) · Treino ${decimal(m.trainedStrength)}/${limitOf(m)}`}
                blocked={(m) => (m.energy < STAFF_RULES.trainingEnergy ? `Precisa de ${STAFF_RULES.trainingEnergy} de energia` : null)} onAction={(m) => train(m.id)} />
              {full.length > 0 && <p className="m-0 mt-2 text-left text-[11px] leading-4 text-slate-600">No limite da raridade: {full.map((m) => staffConfig(m.id).name).join(', ')}.</p>}
            </section>
          </div>
        ),
      }]} />
  );
}
