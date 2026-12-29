// PROTOTYPE - NOT FOR PRODUCTION
import { BOOKING_LEVELS, BOOKING_MAX, type BookingLevel } from '../../config/economy.ts';
import { nextItems, ROOM_ITEMS, type RoomItemSteps } from '../../config/roomItems.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { compactDollars } from './labels.ts';
import type { PanelItem } from '../../systems/missionDestination.ts';
import { LevelPanel, type RoomPart } from './LevelPanel.tsx';
import { seconds } from './LevelRows.tsx';

/** `buff`: o que o chefe do setor tira do tempo, em fração. */
const rows = (level: BookingLevel, { booking_desks: desks, booking_officers: officers }: RoomItemSteps, buff: number) => {
  const s = BOOKING_LEVELS[level];
  return [
    ['time', 'Fichamento', seconds(s.duration * (1 - buff))],
    ['cash', 'Receita', compactDollars(s.reward, 10_000)],
    ['officer', 'Policiais', String(ROOM_ITEMS.booking_officers.count(officers))],
    ['car', 'Viaturas', `a cada ${s.carInterval} s`],
    ['desk', 'Mesas', String(ROOM_ITEMS.booking_desks.count(desks))],
  ] as const;
};

const PARTS: readonly RoomPart[] = [
  { id: 'booking_desks', icon: 'item_files', name: 'Mesas', one: 'mesa', many: 'mesas' },
  { id: 'booking_officers', icon: 'officer', name: 'Policiais', one: 'policial', many: 'policiais' },
];

/** Painel do fichamento. */
export function BookingPanel({ startItem, onClose }: { startItem?: PanelItem; onClose: () => void }) {
  const level = useGameStore((s) => s.bookingLevel);
  const items = useGameStore((s) => s.roomItems);
  const upgrade = useGameStore((s) => s.upgradeBooking);
  const buff = useStaffStore(() => leadBuff('booking'));
  const next = Math.min(level + 1, BOOKING_MAX);
  const now = rows(level, items, buff);
  const after = rows(next, nextItems(items), buff);
  const [time, income, officers, cars] = now;
  return (
    <LevelPanel startItem={startItem} title="FICHAMENTO" sector="booking" level={level} max={BOOKING_MAX} cost={BOOKING_LEVELS[next].upgradeCost} metrics={[time, income, officers, cars]} parts={PARTS}
      effect={next > level ? `${time[2]} → ${after[0][2]} · ${income[2]} → ${after[1][2]}` : `${time[2]} · ${income[2]}`}
      description="Registra os detentos antes de irem para a cela." rows={now} nextRows={after} onUpgrade={upgrade} onClose={onClose} />
  );
}
