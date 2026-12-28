// PROTOTYPE - NOT FOR PRODUCTION
import { equipmentValue } from '../../store/mapStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { decimal } from './labels.ts';
import type { RoomModalProps } from './RoomSheet.tsx';

/** Arsenal: só melhorias, que valem para toda a equipe. */
export function ArmoryModal(props: RoomModalProps) {
  const buff = useStaffStore(() => leadBuff('armory'));
  const percent = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <EquipmentPanel {...props} title="ARSENAL" sector="armory" theme="armory"
      note="As melhorias valem para as operações dos casos. Uma falha crítica causa ferimento grave, que leva o dobro do tempo para curar."
      metrics={[
        ['target', 'Sucesso', `+${decimal(Math.round((equipmentValue('workbench', 0) + buff) * 1000) / 10)}%`],
        ['item_vest', 'Ferimentos', `-${percent(1 - equipmentValue('vests', 1))}`],
        ['impact', 'Falha crítica', percent(equipmentValue('ammo_safe', 0))],
        ['item_book', 'Pesquisa', `Nív. ${equipmentValue('research', 1)}`],
      ]} />
  );
}
