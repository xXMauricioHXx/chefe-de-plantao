// PROTOTYPE - NOT FOR PRODUCTION
import { WANTED } from '../../config/wanted.ts';
import { equipmentValue } from '../../store/mapStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { useWantedStore } from '../../store/wantedStore.ts';
import { EquipmentPanel } from './EquipmentPanel.tsx';
import { finePercent } from './labels.ts';
import type { RoomModalProps } from './RoomSheet.tsx';

/** Heliponto: só melhorias, que valem para as capturas. */
export function HelipadModal(props: RoomModalProps) {
  const buff = useStaffStore(() => leadBuff('helipad'));
  const caught = useWantedStore((s) => WANTED.filter((w) => s.records[w.id].capturedAt !== null).length);
  return (
    <EquipmentPanel {...props} title="HELIPONTO" sector="helipad" theme="blue"
      note="O chefe do setor também encurta as capturas."
      metrics={[
        ['time', 'Capturas', `-${finePercent(1 - (1 - equipmentValue('helicopter', 0)) * (1 - buff))}`],
        ['clue', 'Pistas salvas', finePercent(equipmentValue('spotlight', 0))],
        ['officer', 'Chefe', `-${finePercent(buff)}`],
        ['siren', 'Presos', `${caught}/${WANTED.length}`],
      ]} />
  );
}
