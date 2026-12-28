// PROTOTYPE - NOT FOR PRODUCTION
import { EQUIPMENT, equipmentIn } from '../../config/equipment.ts';
import type { SupportRoomId } from '../../config/rooms.ts';
import { equipmentLevel } from '../../store/mapStore.ts';
import { nextUpgrade, upgradeEquipment } from '../../systems/construction.ts';
import { RoomBottomSheet, type RoomBottomSheetProps, type RoomItem } from './RoomBottomSheet.tsx';
import { EQUIPMENT_ICON } from './labels.ts';
import { Remodel, type RoomModalProps } from './RoomSheet.tsx';

/** Painel de uma sala de apoio: a grade traz os equipamentos. O nível da sala é o do equipamento mais atrasado, e o ↑ compra a melhoria mais barata. */
export function EquipmentPanel({ zone, sector, note = '', ...panel }: RoomModalProps & {
  sector: SupportRoomId;
  /** Aviso próprio da sala, na aba Info. */
  note?: string;
} & Pick<RoomBottomSheetProps, 'title' | 'theme' | 'metrics' | 'extraTabs'>) {
  const ids = equipmentIn(sector);
  const items = ids.map((id): RoomItem => {
    const { name, values, short } = EQUIPMENT[id];
    const level = equipmentLevel(id) || 1;
    const next = nextUpgrade(id);
    return {
      id, icon: EQUIPMENT_ICON[id], name, level, progress: level / values.length,
      effect: `${short.value(values[level - 1])}${next ? ` → ${short.value(values[next.level - 1])}` : ''} ${short.unit}`,
      upgrade: next ? { cost: next.cost, blockedBy: next.blockedBy, label: `Melhorar para o nível ${next.level}`, onClick: () => { upgradeEquipment(id); } } : undefined,
    };
  });
  const cheapest = items.filter((i) => i.upgrade && !i.upgrade.blockedBy).sort((a, b) => a.upgrade!.cost - b.upgrade!.cost)[0];
  return (
    <RoomBottomSheet {...panel} sector={sector} mainTab="Equipamentos" items={items} level={Math.min(...items.map((i) => i.level))}
      progress={items.reduce((sum, i) => sum + i.progress, 0) / items.length}
      upgrade={cheapest && { ...cheapest.upgrade!, label: `Melhorar ${cheapest.name}` }}
      info={(
        <div className="grid gap-3">
          <p className="m-0 text-left text-xs leading-4 text-slate-600">{zone.description} {note} O nível da sala sobe quando todos os equipamentos sobem. O botão ↑ compra a melhoria mais barata.</p>
          <ul className="m-0 grid list-none gap-1 rounded-xl border border-(--line) bg-white p-2.5 text-left text-xs leading-4 text-slate-700">
            {ids.map((id) => { const { name, effect, values } = EQUIPMENT[id]; return <li key={id}><strong>{name}:</strong> {effect(values[(equipmentLevel(id) || 1) - 1])}</li>; })}
          </ul>
          {!zone.fixedRoom && <Remodel zone={zone} />}
        </div>
      )} />
  );
}
