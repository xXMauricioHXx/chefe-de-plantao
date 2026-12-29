// PROTOTYPE - NOT FOR PRODUCTION
import { offlineCapHours, offlineRate, RECEPTION_LEVELS, RECEPTION_MAX, type ReceptionLevel } from '../../config/economy.ts';
import { desksBeforeSeats, nextItems, ROOM_ITEMS, spawnInterval, type RoomItemSteps } from '../../config/roomItems.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { compactDollars, duration, finePercent } from './labels.ts';
import type { PanelItem } from '../../systems/missionDestination.ts';
import { LevelPanel, type RoomPart } from './LevelPanel.tsx';
import { seconds } from './LevelRows.tsx';

/** `buff`: o que o chefe do setor tira do tempo, em fração. */
const rows = (level: ReceptionLevel, { reception_desks: desks, reception_seats: seats }: RoomItemSteps, buff: number) => {
  const s = RECEPTION_LEVELS[level];
  return [
    ['time', 'Atendimento', seconds(s.serviceDuration * (1 - buff))],
    ['cash', 'Receita', compactDollars(s.payment, 10_000)],
    ['chair', 'Cadeiras', String(ROOM_ITEMS.reception_seats.count(seats))],
    ['counter', 'Balcões', String(ROOM_ITEMS.reception_desks.count(desks))],
  ] as const;
};

const PARTS: readonly RoomPart[] = [
  { id: 'reception_desks', icon: 'item_counter', name: 'Balcões', one: 'balcão', many: 'balcões' },
  { id: 'reception_seats', icon: 'item_chair', name: 'Cadeiras', one: 'cadeira', many: 'cadeiras', extra: (step) => `chega 1 a cada ${spawnInterval(step).toLocaleString('pt-BR')} s`,
    notYet: (steps) => { const desks = desksBeforeSeats(steps); return desks === null ? null : `Espere ter ${desks} balcões: antes disso, só aumenta a fila`; } },
];

/** Só na aba Info: quanto e por quanto tempo a delegacia rende com o jogo fechado. */
const offlineRows = (level: ReceptionLevel) => [
  ['night', 'Renda fechado', finePercent(offlineRate(level))],
  ['wait', 'Limite fechado', duration(offlineCapHours(level) * 3_600_000).replaceAll(' ', '\u00a0')],
] as const;

/** Painel da recepção. */
export function ReceptionPanel({ startItem, onClose }: { startItem?: PanelItem; onClose: () => void }) {
  const level = useGameStore((s) => s.receptionLevel);
  const items = useGameStore((s) => s.roomItems);
  const upgrade = useGameStore((s) => s.upgradeReception);
  const buff = useStaffStore(() => leadBuff('reception'));
  const next = Math.min(level + 1, RECEPTION_MAX);
  const now = rows(level, items, buff);
  const after = rows(next, nextItems(items), buff);
  return (
    <LevelPanel startItem={startItem} title="RECEPÇÃO" sector="reception" level={level} max={RECEPTION_MAX} cost={RECEPTION_LEVELS[next].upgradeCost} metrics={now} parts={PARTS}
      effect={next > level ? `${now[0][2]} → ${after[0][2]} · ${now[1][2]} → ${after[1][2]}` : `${now[0][2]} · ${now[1][2]}`}
      description="Atende os cidadãos e cobra por atendimento." rows={[...now, ...offlineRows(level)]} nextRows={[...after, ...offlineRows(next)]} onUpgrade={upgrade} onClose={onClose} />
  );
}
