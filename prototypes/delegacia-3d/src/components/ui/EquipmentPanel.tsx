// PROTOTYPE - NOT FOR PRODUCTION
import { EQUIPMENT, EQUIPMENT_MAX, equipmentIn, levelEffect, stepEffect, upgradeMinutes } from '../../config/equipment.ts';
import type { SupportRoomId } from '../../config/rooms.ts';
import { equipmentLevel } from '../../store/mapStore.ts';
import { buildProgress, finishUpgradeWithGems, nextUpgrade, runningUpgrade, upgradeEquipment } from '../../systems/construction.ts';
import { RoomBottomSheet, type RoomBottomSheetProps, type RoomItem } from './RoomBottomSheet.tsx';
import { duration, EQUIPMENT_ICON, EQUIPMENT_SHORT } from './labels.ts';
import { Remodel, type RoomModalProps } from './RoomSheet.tsx';
import { useNow } from './useNow.ts';

/** Painel de uma sala de apoio: a grade traz os equipamentos. O nível da sala é o do equipamento mais atrasado, e o painel abre no item de melhoria mais barata. */
export function EquipmentPanel({ zone, sector, note = '', ...panel }: RoomModalProps & {
  sector: SupportRoomId;
  /** Aviso próprio da sala, na aba Info. */
  note?: string;
} & Pick<RoomBottomSheetProps, 'title' | 'theme' | 'metrics' | 'extraTabs'>) {
  const ids = equipmentIn(sector);
  const now = useNow(!!zone.slot!.upgrades);
  const items = ids.map((id): RoomItem => {
    const { name } = EQUIPMENT[id];
    const level = equipmentLevel(id) || 1;
    const next = nextUpgrade(id);
    const work = runningUpgrade(id);
    return {
      id, icon: EQUIPMENT_ICON[id], name, short: EQUIPMENT_SHORT[id], level, progress: level / EQUIPMENT_MAX,
      effect: stepEffect(id, level, next?.level), time: next && next.minutes > 0 ? duration(next.minutes * 60_000) : undefined,
      work: work ? { level: work.level, readyAt: work.readyAt, now, progress: buildProgress(upgradeMinutes(work.level), work.readyAt, now), onFinish: () => { finishUpgradeWithGems(id); } } : undefined,
      upgrade: next ? { cost: next.cost, blockedBy: next.blockedBy, label: `Melhorar para o nível ${next.level}`, onClick: () => { upgradeEquipment(id); } } : undefined,
    };
  });
  const cheapest = items.filter((i) => i.upgrade && !i.upgrade.blockedBy).sort((a, b) => a.upgrade!.cost - b.upgrade!.cost)[0];
  return (
    <RoomBottomSheet {...panel} sector={sector} mainTab="Equipamentos" items={items} level={Math.min(...items.map((i) => i.level))}
      progress={items.reduce((sum, i) => sum + i.progress, 0) / items.length}
      startItem={cheapest?.id}
      info={(
        <div className="grid gap-3">
          <p className="m-0 text-left text-xs leading-4 text-slate-600">{zone.description} {note} O nível da sala sobe quando todos os equipamentos sobem.</p>
          <ul className="m-0 grid list-none gap-1 rounded-xl border border-(--line) bg-white p-2.5 text-left text-xs leading-4 text-slate-700">
            {ids.map((id) => { return <li key={id}><strong>{EQUIPMENT[id].name}:</strong> {levelEffect(id, equipmentLevel(id) || 1)}</li>; })}
          </ul>
          {!zone.fixedRoom && <Remodel zone={zone} />}
        </div>
      )} />
  );
}
