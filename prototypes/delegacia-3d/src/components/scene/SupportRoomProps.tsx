// PROTOTYPE - NOT FOR PRODUCTION
import { Fragment, useMemo } from 'react';
import { CONFIG } from '../../config/game.ts';
import { equipmentIn, type EquipmentId } from '../../config/equipment.ts';
import { PROFESSION, type Profession } from '../../config/staff.ts';
import type { SupportRoomId } from '../../config/rooms.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { useSeizureStore } from '../../store/seizureStore.ts';
import { staffConfig, useStaffStore } from '../../store/staffStore.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { getCharacterAppearance, type CharacterAppearance, type CharacterRole } from './characterPresets.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';
import { Pop } from './Pop.tsx';
import { Moving, Worker, type WorkStop } from './Worker.tsx';

const Y: number = CONFIG.floorHeight;
const WOOD = '#8a5a3c';
const DARK = '#2a3038';
const STEEL = '#aeb6be';
const WHITE = '#f1f3f4';
const RED = '#c0392b';
const BLUE = '#3f6fa5';
const SCREEN = '#6fc3ff';
const GREEN = '#55705a';

/** Caixa: posição no centro, y a partir do piso. */
const box = (x: number, z: number, y: number, w: number, h: number, d: number, color: string): Box => ({ x, z, y: Y + y, w, h, d, color });
/** `n` itens lado a lado, centrados em 0, com o passo dado. */
const row = (n: number, step: number, draw: (x: number, i: number) => Box[]) => Array.from({ length: n }, (_, i) => draw((i - (n - 1) / 2) * step, i)).flat();

/** Cadeiras em volta da mesa, na ordem em que são liberadas. */
const CHAIRS = [[-0.95, 2.1, Math.PI / 2], [0.95, 2.1, -Math.PI / 2], [0, 1.15, 0], [0, 3.05, Math.PI]] as const;
const BED_STEP = 1.1;

/** Móveis do Laboratório: ele ainda não tem equipamentos para melhorar. */
type LabProp = 'microscope' | 'flasks' | 'lab_computer';
type PropId = EquipmentId | LabProp;
const LAB: readonly LabProp[] = ['microscope', 'flasks', 'lab_computer'];

/**
 * Móveis de cada equipamento por nível. x = 0 no centro da estação; z = 0 na parede do fundo.
 * Cabem em cerca de 2 m de largura (leitos, 3,3 m) por 3,4 m de profundidade.
 */
const DRAW: Record<PropId, (level: number, stored: number) => Box[]> = {
  coffee: (n) => [
    box(0, 0.45, 0, 1.8, 0.85, 0.65, WOOD), box(0, 0.45, 0.85, 1.9, 0.06, 0.75, '#e9e2d6'),
    ...row(n, 0.55, (x) => [box(x, 0.4, 0.91, 0.36, 0.42, 0.34, DARK), box(x, 0.6, 0.93, 0.12, 0.12, 0.12, RED)]),
  ],
  pantry: (n) => row(n, 0.62, (x) => [box(x, 0.45, 0, 0.56, 1.55, 0.6, WHITE), box(x, 0.76, 0.95, 0.5, 0.03, 0.03, STEEL), box(x + 0.18, 0.78, 1.05, 0.05, 0.3, 0.05, STEEL)]),
  tables: (n) => [
    box(0, 2.1, 0, 0.14, 0.7, 0.14, DARK), box(0, 2.1, 0.7, 1.15, 0.07, 1.15, '#d9b98d'),
    ...CHAIRS.slice(0, n + 1).map(([x, z]) => box(x, z, 0, 0.45, 0.45, 0.45, CONFIG.colors.chair)),
  ],
  punching_bag: (n) => [
    box(-0.95, 0.9, 0, 0.1, 2, 0.1, DARK), box(0.95, 0.9, 0, 0.1, 2, 0.1, DARK), box(0, 0.9, 2, 2, 0.1, 0.1, DARK),
    ...row(n, 0.6, (x) => [box(x, 0.9, 1.7, 0.04, 0.3, 0.04, STEEL), box(x, 0.9, 0.65, 0.36, 1.05, 0.36, RED)]),
  ],
  weights: (n) => [
    box(0, 1.3, 0.3, 0.5, 0.14, 1.4, DARK), box(0, 1.3, 0, 0.3, 0.3, 1.1, STEEL),
    box(-0.45, 0.75, 0, 0.08, 1.05, 0.08, STEEL), box(0.45, 0.75, 0, 0.08, 1.05, 0.08, STEEL), box(0, 0.75, 1.05, 1.7, 0.06, 0.06, STEEL),
    ...[-1, 1].flatMap((side) => Array.from({ length: n }, (_, i) => box(side * (0.6 + i * 0.11), 0.75, 0.82 + i * 0.04, 0.08, 0.52 - i * 0.08, 0.52 - i * 0.08, i % 2 ? BLUE : DARK))),
  ],
  treadmill: (n) => row(n, 0.68, (x) => [box(x, 1.2, 0, 0.56, 0.2, 1.6, DARK), box(x, 1.25, 0.2, 0.42, 0.02, 1.4, '#59636e'), box(x, 0.5, 0.2, 0.08, 0.9, 0.08, STEEL), box(x, 0.52, 1.05, 0.5, 0.28, 0.08, SCREEN)]),
  workbench: (n) => [
    box(0, 0.5, 0, 1.8, 0.8, 0.8, WOOD), box(0, 0.5, 0.8, 1.9, 0.08, 0.9, '#6b4630'), box(0, 0.12, 1, 1.7, 0.75, 0.06, '#59636e'),
    ...row(n, 0.55, (x) => [box(x, 0.55, 0.88, 0.45, 0.08, 0.16, DARK), box(x, 0.17, 1.25, 0.4, 0.1, 0.05, STEEL)]),
  ],
  ammo_safe: (n) => row(n, 0.66, (x) => [box(x, 0.45, 0, 0.6, 0.95, 0.6, GREEN), box(x, 0.77, 0.12, 0.48, 0.7, 0.03, '#6d8a72'), box(x, 0.8, 0.42, 0.14, 0.14, 0.04, '#f0c34a')]),
  vests: (n) => [
    box(0, 0.3, 0, 1.9, 1.6, 0.4, '#59636e'),
    ...row(n * 2 - 1, 0.36, (x) => [box(x, 0.54, 0.75, 0.3, 0.45, 0.1, BLUE), box(x, 0.6, 0.95, 0.2, 0.08, 0.02, WHITE)]),
  ],
  research: (n) => [
    box(0, 0.7, 0, 1.5, 0.75, 0.9, '#d5d9dd'), box(0, 0.7, 0.75, 1.6, 0.05, 1, WHITE),
    ...row(n, 0.5, (x) => [box(x, 0.45, 0.85, 0.44, 0.34, 0.06, DARK), box(x, 0.49, 0.89, 0.38, 0.26, 0.04, SCREEN)]),
  ],
  beds: (n) => row(n, BED_STEP, (x) => [
    box(x, 1.25, 0.12, 0.85, 0.3, 2, STEEL), box(x, 1.25, 0.42, 0.8, 0.12, 1.9, WHITE), box(x, 1.65, 0.54, 0.82, 0.04, 1.1, '#8fb8d8'), box(x, 0.5, 0.54, 0.55, 0.1, 0.35, '#ffffff'), box(x, 0.24, 0, 0.85, 0.9, 0.06, STEEL),
  ]),
  medicine: (n) => [
    box(0, 0.4, 0, 1.3, 1.5, 0.5, WHITE), box(0, 0.66, 1.05, 0.34, 0.1, 0.03, RED), box(0, 0.66, 0.93, 0.1, 0.34, 0.03, RED),
    ...row(n, 0.36, (x, i) => [box(x, 0.4, 1.5, 0.26, 0.24, 0.26, ['#55b3a6', '#e8a33d', '#7a8fd0'][i])]),
  ],
  diagnosis: (n) => [
    box(0, 0.5, 0, 0.7, 0.9, 0.6, '#d5d9dd'), box(0, 0.45, 0.9, 0.8, 0.55, 0.1, DARK), box(0, 0.51, 0.95, 0.7, 0.45, 0.04, '#7be0a0'),
    ...row(n - 1, 1.3, (x) => [box(n === 2 ? 0.7 : x, 0.5, 0, 0.08, 1.6, 0.08, STEEL), box(n === 2 ? 0.7 : x, 0.5, 1.45, 0.3, 0.3, 0.16, SCREEN)]),
  ],
  radio_console: (n) => [
    box(0, 0.65, 0, 2.3, 0.75, 0.8, '#39434f'), box(0, 0.65, 0.75, 2.4, 0.06, 0.9, STEEL), box(0, 0.25, 0.81, 2.3, 0.75, 0.3, DARK),
    ...row(n + 1, 0.56, (x, i) => [box(x, 0.42, 0.92, 0.44, 0.34, 0.04, i % 2 ? '#7be0a0' : SCREEN), box(x, 0.42, 1.34, 0.3, 0.08, 0.04, RED)]),
    box(-1.02, 0.25, 1.56, 0.06, 0.9, 0.06, STEEL), box(-1.02, 0.25, 2.46, 0.14, 0.14, 0.14, RED),
  ],
  phone_lines: (n) => [
    box(0, 0.6, 0, 1.9, 0.72, 0.8, '#d5d9dd'), box(0, 0.6, 0.72, 2, 0.06, 0.9, WHITE),
    ...row(n, 0.6, (x) => [box(x, 0.6, 0.78, 0.36, 0.12, 0.34, RED), box(x, 0.56, 0.9, 0.42, 0.08, 0.12, DARK)]),
  ],
  city_map: (n) => [
    box(0, 0.12, 0.45, 2.3, 1.3, 0.08, WOOD), box(0, 0.17, 0.52, 2.14, 1.16, 0.04, '#cfe3c4'),
    ...[-0.55, 0.15, 0.7].map((x) => box(x, 0.2, 0.52, 0.07, 1.16, 0.02, WHITE)), ...[0.85, 1.3].map((y) => box(0, 0.2, y, 2.14, 0.07, 0.02, WHITE)),
    ...[[-0.8, 1.05], [0.4, 1.45], [0.9, 0.7], [-0.2, 0.65], [-0.35, 1.45], [0.45, 1]].slice(0, n * 2).map(([x, y], i) => box(x, 0.23, y, 0.13, 0.13, 0.05, i % 2 ? BLUE : RED)),
  ],
  // Três andares: cada coluna guarda três itens, e cada nível traz mais uma.
  shelves: (n, stored) => {
    const columns = n + 1;
    const [step, left] = [0.62, -(n * 0.62) / 2];
    return [
      ...[0.02, 0.6, 1.18].map((y) => box(0, 0.45, y, columns * step + 0.1, 0.06, 0.66, STEEL)),
      ...Array.from({ length: columns + 1 }, (_, i) => box(left - step / 2 + i * step, 0.45, 0, 0.06, 1.75, 0.62, '#59636e')),
      ...Array.from({ length: Math.min(stored, columns * 3) }, (_, i) => {
        const [x, y] = [left + (i % columns) * step, [0.66, 1.24, 0.08][Math.floor(i / columns)]];
        return [box(x, 0.48, y, 0.44, 0.38, 0.46, i % 3 === 1 ? '#c7a26b' : '#b98a4e'), box(x, 0.72, y + 0.1, 0.24, 0.16, 0.02, i % 2 ? WHITE : '#f0c34a')];
      }).flat(),
    ];
  },
  seal_desk: (n) => [
    box(0, 0.7, 0, 1.8, 0.75, 0.9, WOOD), box(0, 0.7, 0.75, 1.9, 0.06, 1, '#e0c79c'),
    box(-0.55, 0.65, 0.81, 0.5, 0.04, 0.6, WHITE), box(0.05, 0.6, 0.81, 0.3, 0.3, 0.3, DARK),
    ...row(n, 0.24, (x) => [box(x + 0.6, 0.65, 0.81, 0.16, 0.2, 0.16, RED), box(x + 0.6, 0.65, 1.01, 0.08, 0.14, 0.08, '#f0c34a')]),
  ],
  evidence_locker: (n) => row(n, 0.64, (x) => [
    box(x, 0.4, 0, 0.6, 1.6, 0.6, '#4d5b6b'), ...[0.12, 0.62, 1.12].flatMap((y) => [box(x, 0.71, y, 0.5, 0.42, 0.03, '#71829a'), box(x + 0.16, 0.74, y + 0.16, 0.06, 0.12, 0.03, '#f0c34a')]),
  ]),
  // Fotos ligadas por um fio vermelho; cada nível cobre mais o quadro.
  clue_board: (n) => [
    box(0, 0.12, 0.4, 2.4, 1.4, 0.08, WOOD), box(0, 0.17, 0.47, 2.24, 1.26, 0.04, '#d8b483'),
    ...[[-0.85, 1.3], [0, 1.35], [0.85, 1.25], [-0.5, 0.65], [0.4, 0.7], [0.95, 0.6]].slice(0, n * 2).map(([x, y], i) => box(x, 0.21, y, 0.3, 0.34, 0.03, i % 2 ? '#fff4c2' : WHITE)),
    box(0, 0.24, 1.1, 1.7, 0.03, 0.02, RED), ...(n > 1 ? [box(-0.1, 0.24, 0.98, 0.03, 0.5, 0.02, RED)] : []), ...(n > 2 ? [box(0.7, 0.24, 0.85, 0.03, 0.5, 0.02, RED)] : []),
  ],
  profiles: (n) => row(n, 0.6, (x) => [
    box(x, 0.42, 0, 0.54, 1.2, 0.6, '#6b7a5c'), ...[0.1, 0.48, 0.86].flatMap((y) => [box(x, 0.73, y, 0.46, 0.3, 0.03, '#8a9a78'), box(x, 0.76, y + 0.13, 0.16, 0.05, 0.03, STEEL)]), box(x, 0.42, 1.2, 0.36, 0.14, 0.4, '#e6cf9a'),
  ]),
  detective_desks: (n) => [
    box(0, 0.9, 0, n > 1 ? 2.3 : 1.5, 0.72, 0.85, WOOD), box(0, 0.9, 0.72, n > 1 ? 2.4 : 1.6, 0.06, 0.95, '#6b4630'),
    ...row(n, 0.75, (x) => [box(x, 0.72, 0.78, 0.46, 0.36, 0.05, DARK), box(x, 0.76, 0.83, 0.4, 0.27, 0.04, SCREEN), box(x + 0.05, 1.12, 0.78, 0.3, 0.03, 0.24, WHITE)]),
    box(n > 1 ? 1.05 : 0.65, 0.75, 0.78, 0.12, 0.34, 0.12, '#f0c34a'),
  ],
  microscope: () => [
    box(0, 0.55, 0, 2, 0.8, 0.8, '#d5d9dd'), box(0, 0.55, 0.8, 2.1, 0.06, 0.9, WHITE),
    ...row(2, 0.9, (x) => [box(x, 0.6, 0.86, 0.3, 0.06, 0.3, DARK), box(x, 0.5, 0.92, 0.08, 0.35, 0.08, DARK), box(x, 0.6, 1.2, 0.14, 0.16, 0.24, '#7c5cc4')]),
  ],
  flasks: () => [
    box(0, 0.3, 0, 1.9, 1.6, 0.4, STEEL),
    ...[0.45, 0.95, 1.6].flatMap((y, r) => row(5, 0.34, (x, i) => [box(x, 0.46, y, 0.17, 0.26, 0.17, ['#7be0a0', '#e8a33d', '#6fc3ff', '#d06fb5'][(i + r) % 4])])),
  ],
  lab_computer: () => [
    box(0, 0.6, 0, 1.7, 0.75, 0.85, '#d5d9dd'), box(0, 0.6, 0.75, 1.8, 0.05, 0.95, WHITE),
    box(-0.35, 0.4, 0.85, 0.8, 0.5, 0.06, DARK), box(-0.35, 0.44, 0.9, 0.72, 0.4, 0.04, SCREEN), box(0.55, 0.55, 0.8, 0.5, 0.45, 0.5, '#7c5cc4'),
  ],
};

/** Onde o funcionário para, a partir da parede do fundo (m). */
const STAND: Record<PropId, number> = {
  coffee: 1.2, pantry: 1.2, tables: 3.7, punching_bag: 3.2, weights: 3.2, treadmill: 3.2,
  workbench: 1.35, ammo_safe: 1.2, vests: 1, research: 1.6, beds: 2.65, medicine: 1.1, diagnosis: 1.25,
  microscope: 1.4, flasks: 1, lab_computer: 1.5,
  radio_console: 1.6, phone_lines: 1.5, city_map: 1, shelves: 1.3, seal_desk: 1.7, evidence_locker: 1.2,
  clue_board: 1, profiles: 1.2, detective_desks: 1.9,
};
/** Faixa livre na frente de todos os móveis. */
const LANE = 3.7;

/** Funcionários de cada sala. `from` = soma dos níveis dos equipamentos que traz mais um; sem ele, vem com a sala. */
const WORKERS: Record<SupportRoomId, readonly { role: CharacterRole; look?: Partial<CharacterAppearance>; from?: number }[]> = {
  kitchen: [{ role: 'admin', look: { shirt: '#FFFFFF', headGear: 'cook' } }, { role: 'admin', look: { headGear: 'cook' }, from: 6 }],
  armory: [{ role: 'tactical' }, { role: 'patrol' }],
  gym: [{ role: 'tactical', look: { hasCap: true, vest: undefined, shorts: true } }],
  infirmary: [{ role: 'admin', look: { shirt: '#FFFFFF', coat: true, headGear: 'nurse' } }, { role: 'admin', look: { shirt: '#7FC4C0', headGear: 'nurse' }, from: 5 }],
  radio_center: [{ role: 'admin', look: { headGear: 'headset' } }, { role: 'admin', look: { headGear: 'headset' }, from: 6 }],
  evidence: [{ role: 'patrol' }, { role: 'admin', from: 6 }],
  detectives: [{ role: 'investigation', look: { headGear: 'fedora' } }, { role: 'investigation', look: { headGear: 'fedora' } }],
  forensic_lab: [{ role: 'admin', look: { shirt: '#FFFFFF', coat: true, headGear: 'goggles', hasGlasses: false } }, { role: 'admin', look: { shirt: '#DFE6EE', coat: true, headGear: 'goggles', hasGlasses: false } }],
};

/** Largura relativa da estação; sem valor, 1. */
const WIDTH: Partial<Record<PropId, number>> = { beds: 2 };
const SIDE_GAP = 0.6;

/** Centro de cada estação, repartindo a parede do fundo. Vale para qualquer tamanho de slot. */
function stationsOf(zone: ZoneConfig) {
  const { xStart, xEnd, zStart } = zone.bounds;
  const room = zone.slot!.room!;
  const ids: readonly PropId[] = room === 'forensic_lab' ? LAB : equipmentIn(room);
  const width = (id: PropId) => WIDTH[id] ?? 1;
  const unit = (xEnd - xStart - SIDE_GAP * 2) / ids.reduce((sum, id) => sum + width(id), 0);
  let left = xStart + SIDE_GAP;
  return ids.map((id) => {
    const x = left + (unit * width(id)) / 2;
    left += unit * width(id);
    return { id, x, z: zStart + CONFIG.wall.thickness, level: zone.slot!.levels?.[id as EquipmentId] ?? 1 };
  });
}

const ROLE: Record<Profession, CharacterRole> = { patrol: 'patrol', investigation: 'investigation', tactical: 'tactical', support: 'admin' };
/** O funcionário com o uniforme da profissão dele. */
const lookOf = (id: string) => getCharacterAppearance(ROLE[PROFESSION[staffConfig(id).role]], id);
/** No leito: camisola no lugar do uniforme, e sem quepe. */
const patientLook = (id: string): CharacterAppearance => ({ ...getCharacterAppearance('admin', id), shirt: '#8FB8D8', pants: '#8FB8D8', hasGlasses: false });

/** Policiais usando a sala: sentados à mesa, treinando ou no leito. */
function Occupants({ zone, stations }: { zone: ZoneConfig; stations: ReturnType<typeof stationsOf> }) {
  const members = useStaffStore((s) => s.members);
  const room = zone.slot!.room!;
  const users = Object.values(members).filter((m) =>
    (room === 'kitchen' && m.status === 'resting' && m.assisted) || (room === 'gym' && m.status === 'training') || (room === 'infirmary' && m.status === 'injured' && m.assisted));
  const at = (id: EquipmentId) => stations.find((s) => s.id === id)!;
  return users.map((m, i) => {
    if (room === 'kitchen') {
      const [x, z, angle] = CHAIRS[i % CHAIRS.length];
      const s = at('tables');
      return <LowPolyPerson key={m.id} isSeated appearance={lookOf(m.id)} rotationY={angle} position={[s.x + x, Y, s.z + z]} />;
    }
    if (room === 'gym') {
      // Um por estação; os demais ficam na fileira de trás.
      const s = stations[i % stations.length];
      const runs = s.id === 'treadmill';
      const person = <LowPolyPerson isWalking={runs} walkSpeed={2.4} appearance={lookOf(m.id)} rotationY={Math.PI} position={[s.x + Math.floor(i / 3) * 0.7, Y, s.z + (runs ? 1.3 : 2.3)]} />;
      return runs ? <Fragment key={m.id}>{person}</Fragment> : <Moving key={m.id} kind="exercise" offset={i}>{person}</Moving>;
    }
    const s = at('beds');
    // Deitado, com a cabeça no travesseiro.
    return (
      <Moving key={m.id} kind="breathe" offset={i}>
      <group position={[s.x + (i - (s.level - 1) / 2) * BED_STEP, 0.72, s.z + 2.1]} rotation-x={-Math.PI / 2}>
        <LowPolyPerson appearance={patientLook(m.id)} position={[0, 0, 0]} />
      </group>
      </Moving>
    );
  });
}

/** Quem trabalha na sala. Na Enfermaria, visita cada leito. */
function Workers({ zone, stations }: { zone: ZoneConfig; stations: ReturnType<typeof stationsOf> }) {
  const stops = useMemo(() => stations.flatMap(({ id, x, z, level }): WorkStop[] => (id === 'beds'
    ? Array.from({ length: level }, (_, i) => ({ x: x + (i - (level - 1) / 2) * BED_STEP, z: z + STAND.beds }))
    : [{ x, z: z + STAND[id] }])), [stations]);
  const total = stations.reduce((sum, s) => sum + s.level, 0);
  return WORKERS[zone.slot!.room!].filter((w) => total >= (w.from ?? 0))
    .map((w, i) => <Worker key={i} stops={stops} lane={stations[0].z + LANE - i * 0.45} appearance={{ ...getCharacterAppearance(w.role, `${zone.id} ${i}`), ...w.look }} start={i} />);
}

function RoomProps({ zone }: { zone: ZoneConfig }) {
  const stations = useMemo(() => stationsOf(zone), [zone]);
  return (
    <>
      {stations.map(({ id, x, z, level }) => (
        <Pop key={id} x={x} z={z + 1} trigger={level}>
          <Station id={id} x={x} z={z} level={level} />
        </Pop>
      ))}
      <Occupants zone={zone} stations={stations} />
      <Workers zone={zone} stations={stations} />
    </>
  );
}

function Station({ id, x, z, level }: { id: PropId; x: number; z: number; level: number }) {
  const stored = useSeizureStore((s) => (id === 'shelves' ? s.items.length : 0));
  const boxes = useMemo(() => DRAW[id](level, stored).map((b) => ({ ...b, x: b.x + x, z: b.z + z })), [id, x, z, level, stored]);
  return <Boxes boxes={boxes} roughness={0.7} />;
}

/** Equipamentos, ocupantes e funcionários das salas de apoio prontas. */
export function SupportRoomProps() {
  const zones = useMapStore((s) => s.zones);
  return zones.filter((z) => z.isUnlocked && z.slot?.room).map((z) => <RoomProps key={`${z.id}-${z.slot!.room}`} zone={z} />);
}
