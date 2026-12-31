// PROTOTYPE - NOT FOR PRODUCTION
import { Fragment, useMemo } from 'react';
import { CONFIG } from '../../config/game.ts';
import { equipmentIn, type EquipmentId } from '../../config/equipment.ts';
import type { BufferGeometry } from 'three';
import type { SupportRoomId } from '../../config/rooms.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { type SeizedItem, useSeizureStore } from '../../store/seizureStore.ts';
import { useStaffStore } from '../../store/staffStore.ts';
import { ARMORY_SIGN, ARMORY_STATIONS, armoryDecor } from './armoryDecor.ts';
import { patientPerson, personOf, staffPerson } from './cast.ts';
import { DETECTIVE_SIGN, DETECTIVE_STATIONS, detectiveDecor } from './detectiveDecor.ts';
import { EVIDENCE_SIGN, EVIDENCE_STATIONS, evidenceDecor } from './evidenceDecor.ts';
import { GYM_SIGN, GYM_STATIONS, gymDecor, TRAINING_SPOTS } from './gymDecor.ts';
import { HELIPAD_SIGN, HELIPAD_STATIONS, helipadDecor } from './helipadDecor.ts';
import { BED_STEP, INFIRMARY_SIGN, INFIRMARY_STATIONS, infirmaryDecor } from './infirmaryDecor.ts';
import { KITCHEN_CHAIRS, KITCHEN_SIGN, KITCHEN_STATIONS, kitchenDecor } from './kitchenDecor.ts';
import { LAB_SIGN, LAB_STATIONS, labDecor } from './labDecor.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';
import type { PersonRole } from './personPresets.ts';
import { Pop } from './Pop.tsx';
import { propKit } from './propKit.ts';
import { RADIO_SIGN, RADIO_STATIONS, radioDecor } from './radioDecor.ts';
import { Props, WallSign } from './SceneProps.tsx';
import { Moving, Worker, type WorkStop } from './Worker.tsx';

const Y: number = CONFIG.floorHeight;

/** Móveis de cada estação. As do Laboratório ainda não têm níveis. x = 0 no centro da estação; z = 0 na parede do fundo. */
const STATIONS = {
  ...KITCHEN_STATIONS, ...RADIO_STATIONS, ...DETECTIVE_STATIONS, ...EVIDENCE_STATIONS, ...ARMORY_STATIONS, ...GYM_STATIONS, ...INFIRMARY_STATIONS, ...LAB_STATIONS, ...HELIPAD_STATIONS,
} satisfies Record<EquipmentId, unknown>;
type PropId = keyof typeof STATIONS;

/** Onde o funcionário para, a partir da parede do fundo (m). */
const STAND: Record<PropId, number> = {
  coffee: 1.2, pantry: 1.2, tables: 3.7, punching_bag: 3.2, weights: 3.2, treadmill: 3.2,
  workbench: 1.35, ammo_safe: 1.2, vests: 1, research: 1.6, beds: 2.65, medicine: 1.1, diagnosis: 1.25,
  microscope: 1.4, flasks: 1, lab_computer: 1.5,
  radio_console: 1.55, phone_lines: 1.5, city_map: 1, shelves: 1.3, seal_desk: 1.7, evidence_locker: 1.2,
  clue_board: 1, profiles: 1.2, detective_desks: 1.95,
  helicopter: 5.4, spotlight: 1.7,
};
/** Faixa livre na frente de todos os móveis. */
const LANE = 3.7;
/** O helicóptero ocupa a frente do Heliponto. */
const HELIPAD_LANE = 6.2;

/** Funcionários de cada sala. `from` = soma dos níveis dos equipamentos que traz mais um; sem ele, vem com a sala. */
const WORKERS: Record<SupportRoomId, readonly { role: PersonRole; from?: number }[]> = {
  kitchen: [{ role: 'cozinha' }, { role: 'cozinha', from: 6 }],
  armory: [{ role: 'tático' }, { role: 'patrulha' }],
  gym: [{ role: 'treinador' }],
  infirmary: [{ role: 'médico' }, { role: 'enfermagem', from: 5 }],
  radio_center: [{ role: 'rádio' }, { role: 'rádio', from: 6 }],
  evidence: [{ role: 'patrulha' }, { role: 'atendente', from: 6 }],
  detectives: [{ role: 'detetive' }, { role: 'detetive' }],
  forensic_lab: [{ role: 'perícia' }, { role: 'perícia' }],
  helipad: [{ role: 'tático' }, { role: 'patrulha', from: 4 }],
};

/** Largura relativa da estação; sem valor, 1. */
const WIDTH: Partial<Record<PropId, number>> = { beds: 2, helicopter: 2.6 };
const SIDE_GAP = 0.6;

/** Ordem própria das estações: no canto direito, a parede do lado esconde o que é baixo; mesas ficam no meio. */
const ORDER: Partial<Record<SupportRoomId, readonly PropId[]>> = {
  kitchen: ['coffee', 'tables', 'pantry'], gym: ['treadmill', 'weights', 'punching_bag'], infirmary: ['beds', 'diagnosis', 'medicine'], armory: ['workbench', 'research', 'ammo_safe', 'vests'], detectives: ['clue_board', 'detective_desks', 'profiles'], forensic_lab: ['microscope', 'lab_computer', 'flasks'],
};

interface RoomDecor { draw: (zone: ZoneConfig) => BufferGeometry; sign: { text: string; w: number; h: number }; over: PropId; signY: number }
/** Cenário fixo de cada sala. A placa fica acima da estação `over`. */
const DECOR: Record<SupportRoomId, RoomDecor> = {
  kitchen: { draw: kitchenDecor, sign: KITCHEN_SIGN, over: 'tables', signY: 1.62 },
  radio_center: { draw: radioDecor, sign: RADIO_SIGN, over: 'phone_lines', signY: 1.66 },
  infirmary: { draw: infirmaryDecor, sign: INFIRMARY_SIGN, over: 'beds', signY: 1.68 },
  forensic_lab: { draw: labDecor, sign: LAB_SIGN, over: 'lab_computer', signY: 1.62 },
  gym: { draw: gymDecor, sign: GYM_SIGN, over: 'weights', signY: 1.62 },
  armory: { draw: armoryDecor, sign: ARMORY_SIGN, over: 'ammo_safe', signY: 1.62 },
  evidence: { draw: evidenceDecor, sign: EVIDENCE_SIGN, over: 'seal_desk', signY: 1.66 },
  detectives: { draw: detectiveDecor, sign: DETECTIVE_SIGN, over: 'detective_desks', signY: 1.66 },
  helipad: { draw: helipadDecor, sign: HELIPAD_SIGN, over: 'helicopter', signY: 1.62 },
};

/** Há três desenhos por equipamento: do nível 1, do 4 e do 7 em diante, os mesmos em que os lugares aumentam. */
const lookOf = (level: number) => (level < 4 ? 1 : level < 7 ? 2 : 3);

/** Centro de cada estação, repartindo a parede do fundo. Vale para qualquer tamanho de slot. */
function stationsOf(zone: ZoneConfig) {
  const { xStart, xEnd, zStart } = zone.bounds;
  const room = zone.slot!.room!;
  const ids: readonly PropId[] = ORDER[room] ?? equipmentIn(room);
  const width = (id: PropId) => WIDTH[id] ?? 1;
  const unit = (xEnd - xStart - SIDE_GAP * 2) / ids.reduce((sum, id) => sum + width(id), 0);
  let left = xStart + SIDE_GAP;
  return ids.map((id) => {
    const x = left + (unit * width(id)) / 2;
    left += unit * width(id);
    return { id, x, z: zStart + CONFIG.wall.thickness, level: lookOf(zone.slot!.levels?.[id as EquipmentId] ?? 1) };
  });
}

/** Policiais usando a sala: sentados à mesa, treinando ou no leito. */
function Occupants({ zone, stations }: { zone: ZoneConfig; stations: ReturnType<typeof stationsOf> }) {
  const members = useStaffStore((s) => s.members);
  const room = zone.slot!.room!;
  const users = Object.values(members).filter((m) =>
    (room === 'kitchen' && m.status === 'resting' && m.assisted) || (room === 'gym' && m.status === 'training') || (room === 'infirmary' && m.status === 'injured' && m.assisted));
  const at = (id: EquipmentId) => stations.find((s) => s.id === id)!;
  return users.map((m, i) => {
    if (room === 'kitchen') {
      const [x, z, angle] = KITCHEN_CHAIRS[i % KITCHEN_CHAIRS.length];
      const s = at('tables');
      return <LowPolyPerson key={m.id} isSeated person={staffPerson(m.id)} rotationY={angle} position={[s.x + x, Y, s.z + z]} />;
    }
    if (room === 'gym') {
      // Um por aparelho; os demais voltam ao primeiro, no lugar ao lado.
      const s = stations[i % stations.length];
      const runs = s.id === 'treadmill';
      const spot = TRAINING_SPOTS[s.id as keyof typeof TRAINING_SPOTS](Math.floor(i / stations.length), s.level);
      const person = <LowPolyPerson isWalking={runs} walkSpeed={2.4} person={staffPerson(m.id)} rotationY={Math.PI} position={[s.x + spot.x, Y + spot.y, s.z + spot.z]} />;
      return runs ? <Fragment key={m.id}>{person}</Fragment> : <Moving key={m.id} kind="exercise" offset={i}>{person}</Moving>;
    }
    const s = at('beds');
    // Deitado, com a cabeça no travesseiro.
    return (
      <Moving key={m.id} kind="breathe" offset={i}>
      <group position={[s.x + (i - (s.level - 1) / 2) * BED_STEP, 0.72, s.z + 2.1]} rotation-x={-Math.PI / 2}>
        <LowPolyPerson person={patientPerson(m.id)} position={[0, 0, 0]} />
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
  const lane = zone.slot!.room === 'helipad' ? HELIPAD_LANE : LANE;
  return WORKERS[zone.slot!.room!].filter((w) => total >= (w.from ?? 0))
    .map((w, i) => <Worker key={i} stops={stops} lane={stations[0].z + lane - i * 0.45} person={personOf(w.role, `${zone.id} ${i}`)} start={i} />);
}

function RoomProps({ zone }: { zone: ZoneConfig }) {
  const stations = useMemo(() => stationsOf(zone), [zone]);
  const decor = DECOR[zone.slot!.room!];
  return (
    <>
      {stations.map(({ id, x, z, level }) => (
        <Pop key={id} x={x} z={z + 1} trigger={level}>
          <Station id={id} x={x} z={z} level={level} />
        </Pop>
      ))}
      <RoomDecorProps zone={zone} decor={decor} x={stations.find((s) => s.id === decor.over)!.x} />
      <Occupants zone={zone} stations={stations} />
      <Workers zone={zone} stations={stations} />
    </>
  );
}

const NOTHING: readonly SeizedItem[] = [];

function Station({ id, x, z, level }: { id: PropId; x: number; z: number; level: number }) {
  const stored = useSeizureStore((s) => (id === 'shelves' ? s.items : NOTHING));
  const geometry = useMemo(() => {
    const k = propKit();
    k.at(x, Y, z, 0, () => STATIONS[id](k, level, stored.map((i) => i.kind)));
    return k.build();
  }, [id, x, z, level, stored]);
  return <Props geometry={geometry} />;
}

/** Cenário fixo e placa da sala. */
function RoomDecorProps({ zone, decor, x }: { zone: ZoneConfig; decor: RoomDecor; x: number }) {
  const geometry = useMemo(() => decor.draw(zone), [zone, decor]);
  return (
    <>
      <Props geometry={geometry} />
      <WallSign {...decor.sign} x={x} y={Y + decor.signY} z={zone.bounds.zStart + CONFIG.wall.thickness + 0.05} />
    </>
  );
}

/** Equipamentos, ocupantes e funcionários das salas de apoio prontas. */
export function SupportRoomProps() {
  const zones = useMapStore((s) => s.zones);
  return zones.filter((z) => z.isUnlocked && z.slot?.room).map((z) => <RoomProps key={`${z.id}-${z.slot!.room}`} zone={z} />);
}
