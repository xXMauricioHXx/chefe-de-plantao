// PROTOTYPE - NOT FOR PRODUCTION
import { BED_COSTS } from './economy.ts';
import { PATIO_MARKS, type TilePos, type ZoneId } from './zones.ts';

export type SlotType = 'seat' | 'service_desk' | 'holding' | 'booking' | 'cell';

/** Lugar em que o detento para e onde o policial fica ao lado dele. */
export interface Stop extends TilePos { guard: TilePos }

/** Vaga que só um NPC usa por vez. O tile (x, z) continua caminhável. */
export interface InteractionSlot {
  id: string;
  type: SlotType;
  x: number;
  z: number;
  /** Passo do item (balcões, cadeiras ou mesas) que traz a vaga. Nas demais, sempre 1. */
  step: number;
  /** Sala que precisa estar comprada; sem isto, a vaga já vem liberada. */
  zoneId?: ZoneId;
  /** Só nas celas: a qual pertence e que número de cama é, a partir de 1. */
  cell?: { id: string; bed: number };
  /** Onde o policial para. Só nas vagas de custódia. */
  guard?: TilePos;
  occupiedByNpcId: string | null;
}

export const WAYPOINTS = {
  spawn_point: { x: 6, z: 45 },
  exit_point: { x: 8, z: 45 },
  /** Quem não achou cadeira espera aqui. */
  door_wait: { x: 7, z: 39 },
} as const satisfies Record<string, TilePos>;

/** Do tile de espera até o assento do banco, encostado na parede oeste (m). Só visual. */
export const BENCH_OFFSET = -0.86;
/** Onde descem da viatura: o policial na frente e um detento atrás do outro. */
export const DROP_OFF: { officer: TilePos; detainees: readonly TilePos[] } = { officer: { x: 17, z: 39 }, detainees: [40, 41, 42].map((z) => ({ x: 17, z })) };

/** Porta do ônibus prisional. Vários podem embarcar, então não é uma vaga reservada. */
export const TRANSFER_BUS_BAY: Stop = { x: 13, z: 40, guard: { x: 14, z: 39 } };
/** Ao lado do ônibus. O primeiro é a porta; nos demais, espera quem chega com ela ocupada ou com o ônibus fora. */
export const BUS_QUEUE: readonly Stop[] = [TRANSFER_BUS_BAY, ...[41, 42, 43, 44].map((z) => ({ x: 13, z, guard: { x: 14, z } }))];

const seat = (n: number, x: number, z: number, step: number): InteractionSlot =>
  ({ id: `seat_${n}`, type: 'seat', x, z, step, occupiedByNpcId: null });
const desk = (n: number, x: number, z: number, step: number): InteractionSlot =>
  ({ id: `desk_service_${n}`, type: 'service_desk', x, z, step, occupiedByNpcId: null });
const custody = (type: SlotType, id: string, x: number, z: number, guard: TilePos, zoneId?: ZoneId, step = 1): InteractionSlot =>
  ({ id, type, x, z, guard, zoneId, step, occupiedByNpcId: null });

/** Uma vaga por cama. Cada detento para em um tile próprio; a cama extra é beliche. */
const cell = (id: string, x: number, z: number, guard: TilePos, zoneId?: ZoneId): InteractionSlot[] => {
  const spots = [{ x, z }, { x: x + 1, z }, { x, z: z + 1 }];
  return [1, ...BED_COSTS[id].map((_, i) => i + 2)].map((bed) => ({
    ...custody('cell', bed === 1 ? id : `${id}_bed_${bed}`, spots[bed - 1].x, spots[bed - 1].z, { x: guard.x + 1 - bed, z: guard.z }, zoneId), cell: { id, bed },
  }));
};

export const SLOTS: readonly InteractionSlot[] = [
  desk(1, 7, 29, 1),
  desk(2, 4, 29, 2),
  desk(3, 10, 29, 3),
  seat(1, 4, 32, 1), seat(2, 3, 32, 1),
  seat(3, 2, 32, 2), seat(4, 4, 34, 2),
  seat(5, 3, 34, 3), seat(6, 2, 34, 3),
  seat(7, 5, 32, 4), seat(8, 5, 34, 4),
  // No banco do Fichamento: três podem esperar por um policial, uma mesa e uma cama.
  custody('holding', 'bench_1', 15, 34, { x: 16, z: 34 }),
  custody('holding', 'bench_2', 15, 35, { x: 16, z: 35 }),
  custody('holding', 'bench_3', 15, 36, { x: 16, z: 36 }),
  // Lado a lado na parede do fundo, todos de frente para a câmera fotográfica.
  custody('booking', 'booking_desk', 18, 31, { x: 17, z: 31 }),
  custody('booking', 'booking_desk_2', 20, 31, { x: 19, z: 31 }, undefined, 2),
  custody('booking', 'booking_desk_3', 22, 31, { x: 21, z: 31 }, undefined, 3),
  // O policial para do lado de fora da grade.
  ...cell('cell_1', 15, 16, { x: 16, z: 19 }),
  ...cell('cell_2', 18, 16, { x: 19, z: 19 }, 'cells'),
  ...cell('cell_3', 21, 16, { x: 22, z: 19 }, 'cells'),
  ...cell('cell_4', 18, 22, { x: 19, z: 20 }, 'cells_south'),
  ...cell('cell_5', 21, 22, { x: 22, z: 20 }, 'cells_south'),
];

/** Quantas celas a compra da zona libera. */
export const cellsIn = (zoneId: ZoneId) => SLOTS.filter((s) => s.cell?.bed === 1 && s.zoneId === zoneId).length;

/** Balcões: tiles que bloqueiam a passagem e onde fica a secretária. */
export const COUNTERS: readonly { id: string; tiles: readonly TilePos[]; clerk: TilePos; step: number }[] = [
  { id: 'counter_1', tiles: [{ x: 6, z: 28 }, { x: 7, z: 28 }, { x: 8, z: 28 }], clerk: { x: 7, z: 27 }, step: 1 },
  { id: 'counter_2', tiles: [{ x: 3, z: 28 }, { x: 4, z: 28 }, { x: 5, z: 28 }], clerk: { x: 4, z: 27 }, step: 2 },
  { id: 'counter_3', tiles: [{ x: 9, z: 28 }, { x: 10, z: 28 }, { x: 11, z: 28 }], clerk: { x: 10, z: 27 }, step: 3 },
];

const area = (xs: readonly number[], zs: readonly number[]) => zs.flatMap((z) => xs.map((x): TilePos => ({ x, z })));

/** Árvores do pátio. */
export const TREES: readonly TilePos[] = [{ x: 22, z: 40 }, { x: 22, z: 44 }, { x: 2, z: 43 }];

/** O que bloqueia a passagem além dos balcões. `bookingDesk` = só com aquela mesa comprada. A vaga da viatura fica reservada mesmo vazia. */
export const FIXTURES: readonly { id: string; tiles: readonly TilePos[]; bookingDesk?: number }[] = [
  { id: 'car_bay', tiles: area([15, 16], [39, 40, 41, 42, 43]) },
  { id: 'trees', tiles: TREES },
  { id: 'transfer_bus', tiles: area([10, 11, 12], [39, 40, 41, 42, 43, 44]) },
  { id: 'booking_computer', tiles: area([20, 21], [35, 36]) },
  { id: 'booking_camera', tiles: [{ x: 18, z: 33 }] },
  { id: 'booking_camera_2', tiles: [{ x: 20, z: 33 }], bookingDesk: 2 },
  { id: 'booking_camera_3', tiles: [{ x: 22, z: 33 }], bookingDesk: 3 },
  // Bancos, plantas e lixeiras do corredor (corridorDecor.ts). As linhas das portas ficam livres.
  { id: 'corridor_props', tiles: [...area([10], [0, 1, 3, 4, 5, 6, 8, 9, 10, 11, 14, 15, 16, 18, 19, 20, 21, 23]), ...area([8, 9, 13, 14, 15], [-3])] },
];

const STREET_Z = 50.5;
const BUS_BAY = { x: (PATIO_MARKS.bus.xStart + PATIO_MARKS.bus.xEnd) / 2, z: (PATIO_MARKS.bus.zStart + PATIO_MARKS.bus.zEnd) / 2 };
/** Rota do ônibus prisional, em metros: sai de frente para a rua, some a oeste e volta pelo leste. */
export const BUS_ROUTE = {
  bay: BUS_BAY,
  exit: [{ x: BUS_BAY.x, z: STREET_Z + 0.5 }, { x: -32, z: STREET_Z + 0.5 }],
  enter: [{ x: 60, z: STREET_Z + 0.5 }, { x: BUS_BAY.x, z: STREET_Z + 0.5 }, BUS_BAY],
} as const;
/** Rota da viatura: vem da rua, para na vaga, sai de ré e segue em frente. */
export const CAR_ROUTE: { enter: readonly TilePos[]; exit: readonly TilePos[] } = {
  enter: [{ x: 50, z: STREET_Z }, { x: 15.5, z: STREET_Z }, { x: 15.5, z: 41 }],
  exit: [{ x: 15.5, z: STREET_Z }, { x: -32, z: STREET_Z }],
};

/** Ronda dos policiais: recepção e corredor. */
export const PATROL: readonly TilePos[] = [
  { x: 11, z: 21 }, { x: 12, z: 28 }, { x: 11, z: 34 }, { x: 9, z: 31 }, { x: 3, z: 36 },
];

/** Quantas vagas do tipo existem no passo dado do item. */
export const slotsAtStep = (type: SlotType, step: number) => SLOTS.filter((s) => s.type === type && s.step <= step).length;
