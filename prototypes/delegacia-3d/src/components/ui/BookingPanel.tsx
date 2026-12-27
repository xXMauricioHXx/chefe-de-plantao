// PROTOTYPE - NOT FOR PRODUCTION
import { BOOKING_LEVELS, BOOKING_MAX, type BookingLevel } from '../../config/economy.ts';
import { slotsAtLevel } from '../../config/waypoints.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { compactDollars } from './labels.ts';
import { LevelPanel, type RoomPart } from './LevelPanel.tsx';
import { seconds } from './LevelRows.tsx';

/** `buff`: o que o chefe do setor tira do tempo, em fração. */
const rows = (level: BookingLevel, buff: number) => {
  const s = BOOKING_LEVELS[level];
  return [
    ['⏱️', 'Fichamento', seconds(s.duration * (1 - buff))],
    ['💵', 'Receita', compactDollars(s.reward, 10_000)],
    ['👮', 'Policiais', String(s.officers)],
    ['🚓', 'Viaturas', `a cada ${s.carInterval} s`],
    ['🗂️', 'Mesas', String(slotsAtLevel('booking', level))],
  ] as const;
};

const PARTS: readonly RoomPart[] = [
  { id: 'desks', icon: '🗂️', name: 'Mesas', one: 'mesa', many: 'mesas', count: (l) => slotsAtLevel('booking', l) },
  { id: 'officers', icon: '👮', name: 'Policiais', one: 'policial', many: 'policiais', count: (l) => BOOKING_LEVELS[l].officers },
];

/** Painel do fichamento. */
export function BookingPanel({ onClose }: { onClose: () => void }) {
  const level = useGameStore((s) => s.bookingLevel);
  const upgrade = useGameStore((s) => s.upgradeBooking);
  const buff = useStaffStore(() => leadBuff('booking'));
  const next = level < BOOKING_MAX ? level + 1 : null;
  const now = rows(level, buff);
  const after = next ? rows(next, buff) : undefined;
  const [time, income, officers, cars] = now;
  return (
    <LevelPanel title="FICHAMENTO" sector="booking" level={level} max={BOOKING_MAX} cost={next ? BOOKING_LEVELS[next].upgradeCost : 0} metrics={[time, income, officers, cars]} parts={PARTS}
      effect={after ? `${time[2]} → ${after[0][2]} · ${income[2]} → ${after[1][2]}` : `${time[2]} · ${income[2]}`}
      description="Registra os detentos antes de irem para a cela." rows={now} nextRows={after} onUpgrade={upgrade} onClose={onClose} />
  );
}
