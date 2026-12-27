// PROTOTYPE - NOT FOR PRODUCTION
import { offlineCapHours, offlineRate, RECEPTION_LEVELS, RECEPTION_MAX, type ReceptionLevel } from '../../config/economy.ts';
import { slotsAtLevel } from '../../config/waypoints.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { leadBuff, useStaffStore } from '../../store/staffStore.ts';
import { compactDollars, duration, finePercent } from './labels.ts';
import { LevelPanel, type RoomPart } from './LevelPanel.tsx';
import { seconds } from './LevelRows.tsx';

/** `buff`: o que o chefe do setor tira do tempo, em fração. */
const rows = (level: ReceptionLevel, buff: number) => {
  const s = RECEPTION_LEVELS[level];
  return [
    ['⏱️', 'Atendimento', seconds(s.serviceDuration * (1 - buff))],
    ['💵', 'Receita', compactDollars(s.payment, 10_000)],
    ['🪑', 'Cadeiras', String(slotsAtLevel('seat', level))],
    ['🛎️', 'Postos', String(slotsAtLevel('service_desk', level))],
  ] as const;
};

const PARTS: readonly RoomPart[] = [
  { id: 'desks', icon: '🛎️', name: 'Balcões', one: 'balcão', many: 'balcões', count: (l) => slotsAtLevel('service_desk', l) },
  { id: 'seats', icon: '🪑', name: 'Cadeiras', one: 'cadeira', many: 'cadeiras', count: (l) => slotsAtLevel('seat', l) },
];

/** Só na aba Info: quanto e por quanto tempo a delegacia rende com o jogo fechado. */
const offlineRows = (level: ReceptionLevel) => [
  ['🌙', 'Renda fechado', finePercent(offlineRate(level))],
  ['⏳', 'Limite fechado', duration(offlineCapHours(level) * 3_600_000).replaceAll(' ', '\u00a0')],
] as const;

/** Painel da recepção. */
export function ReceptionPanel({ onClose }: { onClose: () => void }) {
  const level = useGameStore((s) => s.receptionLevel);
  const upgrade = useGameStore((s) => s.upgradeReception);
  const buff = useStaffStore(() => leadBuff('reception'));
  const next = level < RECEPTION_MAX ? level + 1 : null;
  const now = rows(level, buff);
  const after = next ? rows(next, buff) : undefined;
  return (
    <LevelPanel title="RECEPÇÃO" sector="reception" level={level} max={RECEPTION_MAX} cost={next ? RECEPTION_LEVELS[next].upgradeCost : 0} metrics={now} parts={PARTS}
      effect={after ? `${now[0][2]} → ${after[0][2]} · ${now[1][2]} → ${after[1][2]}` : `${now[0][2]} · ${now[1][2]}`}
      description="Atende os cidadãos e cobra por atendimento." rows={[...now, ...offlineRows(level)]} nextRows={next && after ? [...after, ...offlineRows(next)] : undefined} onUpgrade={upgrade} onClose={onClose} />
  );
}
