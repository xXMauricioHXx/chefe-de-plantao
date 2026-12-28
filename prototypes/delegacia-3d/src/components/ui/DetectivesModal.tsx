// PROTOTYPE - NOT FOR PRODUCTION
import { clueChance } from '../../store/caseStore.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { finePercent } from './labels.ts';
import type { RoomModalProps } from './RoomSheet.tsx';

/** Sala dos Detetives: só melhorias, que valem para os casos. */
export function DetectivesModal(props: RoomModalProps) {
  const buff = useStaffStore(() => leadBuff('detectives'));
  return (
    <EquipmentPanel {...props} title="DETETIVES" sector="detectives" theme="detectives"
      note="Se um caso resolvido não der pista, o próximo dá com certeza. O chefe do setor aumenta o dinheiro dos casos."
      metrics={[
        ['clue', 'Pista', finePercent(clueChance())],
        ['chat', 'Interrogar', `+${finePercent(equipmentValue('profiles', 0))}`],
        ['time', 'Investigação', `-${finePercent(equipmentValue('detective_desks', 0))}`],
        ['cash', 'Prêmios', `+${finePercent(buff)}`],
      ]} />
  );
}
