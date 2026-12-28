// PROTOTYPE - NOT FOR PRODUCTION
import { BED_COSTS, CUSTODY } from '../../config/economy.ts';
import { SLOTS } from '../../config/waypoints.ts';
import { nextBedCost, openCells, totalBeds, transferGain, useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { compactDollars, plural } from './labels.ts';
import { LevelRows, seconds } from './LevelRows.tsx';
import { RoomBottomSheet, type RoomItem } from './RoomBottomSheet.tsx';

const CELL_BEDS = new Set(SLOTS.filter((s) => s.cell).map((s) => s.id));

/** Celas: cada uma ganha camas por conta própria. Mais camas, mais detentos ao mesmo tempo. */
export function CellsModal({ onClose }: { onClose: () => void }) {
  const zones = useMapStore((s) => s.zones);
  const beds = useGameStore((s) => s.beds);
  const slots = useGameStore((s) => s.slots);
  const bookingLevel = useGameStore((s) => s.bookingLevel);
  const addBed = useGameStore((s) => s.addBed);
  const { money, reputation } = transferGain(useStaffStore(() => leadBuff('cells')), bookingLevel);
  const open = openCells(zones);
  const total = totalBeds(beds, zones);
  const busy = slots.filter((s) => CELL_BEDS.has(s.id) && s.occupiedByNpcId).length;
  const most = Object.values(BED_COSTS).reduce((sum, costs) => sum + costs.length + 1, 0);

  const items = Object.keys(BED_COSTS).map((id, i): RoomItem => {
    const now = beds[id];
    const max = BED_COSTS[id].length + 1;
    const cost = nextBedCost(id, beds);
    const bought = open.includes(id);
    return {
      id, icon: 'item_bunk', name: `Cela ${i + 1}`, level: now, label: plural(now, 'cama', 'camas'), progress: now / max, action: '+1 cama',
      effect: !bought ? 'Compre esta cela tocando nela no mapa' : cost === null ? plural(now, 'cama', 'camas') : `${now} → ${plural(now + 1, 'cama', 'camas')}`,
      locked: bought ? undefined : 'À venda',
      upgrade: !bought || cost === null ? undefined : { cost, label: `Pôr mais uma cama na cela ${i + 1}`, onClick: () => addBed(id) },
    };
  });
  return (
    <RoomBottomSheet title="CELAS" theme="booking" sector="cells" badge={plural(total, 'cama', 'camas')} progress={total / most} upgrade={null} mainTab="Celas" items={items} onClose={onClose}
      metrics={[
        ['room_cells', 'Ocupação', `${busy}/${total}`],
        ['time', 'Detenção', seconds(CUSTODY.jailDuration)],
        ['cash', 'Transferência', compactDollars(money, 10_000)],
        ['reputation', 'Reputação', `+${reputation}`],
      ]}
      info={(
        <>
          <p className="m-0 mb-2 text-left text-xs leading-4 text-slate-600">Cada detento ocupa uma cama até embarcar no ônibus. Com mais camas, a viatura traz mais de um por viagem. O valor da transferência sobe com o Fichamento depois do nível 10.</p>
          <LevelRows rows={[['item_bunk', 'Camas', `${total} de ${most}`], ['room_cells', 'Celas', `${open.length} de ${items.length}`]]} />
        </>
      )} />
  );
}
