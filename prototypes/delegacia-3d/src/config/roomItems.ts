// PROTOTYPE - NOT FOR PRODUCTION
/** Itens da Recepção e do Fichamento comprados à parte. Os Equipamentos são o nível da sala e ficam em economy.ts. */
import { officerCost } from './economy.ts';
import { slotsAtStep } from './waypoints.ts';

export interface RoomItemConfig {
  room: 'reception' | 'booking';
  /** Preço de cada passo, a partir do 2º. */
  costs: readonly number[];
  /** Nível da sala que trazia cada passo antes de os itens serem separados: converte saves antigos. */
  oldLevels: readonly number[];
  /** Quantos há no passo dado. */
  count: (step: number) => number;
}

/**
 * Com os Equipamentos, até o nível 10: $93.250 e $145.250, cerca de 15% acima de quando a sala melhorava inteira ($79.750 e $128.000).
 * Dá para escolher a ordem, e com o mesmo total o nível 10 chegava até 20% mais cedo.
 */
export const ROOM_ITEMS = {
  reception_desks: { room: 'reception', costs: [4000, 14_000], oldLevels: [1, 7, 10], count: (step) => slotsAtStep('service_desk', step) },
  reception_seats: { room: 'reception', costs: [300, 1600, 4500], oldLevels: [1, 4, 7, 10], count: (step) => slotsAtStep('seat', step) },
  booking_desks: { room: 'booking', costs: [7000, 18_000], oldLevels: [1, 7, 10], count: (step) => slotsAtStep('booking', step) },
  booking_officers: { room: 'booking', costs: [1100, 4500, 10_000, officerCost(20), officerCost(30), officerCost(40)], oldLevels: [1, 4, 7, 10, 20, 30, 40], count: (step) => step + 1 },
} as const satisfies Record<string, RoomItemConfig>;
export type RoomItemId = keyof typeof ROOM_ITEMS;
export const ROOM_ITEM_IDS = Object.keys(ROOM_ITEMS) as RoomItemId[];
/** Passo de cada item, a partir de 1. */
export type RoomItemSteps = Readonly<Record<RoomItemId, number>>;

export const maxStep = (id: RoomItemId) => ROOM_ITEMS[id].costs.length + 1;
/** Preço do próximo passo; null = no máximo. */
export const nextStepCost = (id: RoomItemId, step: number): number | null => ROOM_ITEMS[id].costs[step - 1] ?? null;

/** Com mais um passo em cada item que ainda não está no máximo. */
export const nextItems = (items: RoomItemSteps): RoomItemSteps =>
  Object.fromEntries(ROOM_ITEM_IDS.map((id) => [id, Math.min(items[id] + 1, maxStep(id))])) as Record<RoomItemId, number>;

/** Segundos entre a chegada de cidadãos, em cada passo das cadeiras. */
const SPAWN_INTERVALS = [4, 3, 2, 1.5];
export const spawnInterval = (seats: number) => SPAWN_INTERVALS[seats - 1];

/** Balcões que cada passo das cadeiras pede para render. Com menos, quem espera senta mais longe e o atendimento cai até 15% (medido na simulação). */
const DESKS_FOR_SEATS = [1, 2, 2, 3];
/** Balcões que faltam comprar antes da próxima cadeira; null = ela já rende, ou não há mais nenhuma. Só um aviso: a compra não é impedida. */
export function desksBeforeSeats({ reception_seats: seats, reception_desks: desks }: RoomItemSteps): number | null {
  const needed = DESKS_FOR_SEATS[seats];
  return needed > desks ? needed : null;
}

/** O que cada nível de sala já trazia quando ela melhorava inteira. */
export const itemsAtLevels = (reception: number, booking: number): RoomItemSteps => Object.fromEntries(ROOM_ITEM_IDS.map((id) => {
  const { room, oldLevels } = ROOM_ITEMS[id];
  return [id, oldLevels.filter((level) => level <= (room === 'reception' ? reception : booking)).length];
})) as Record<RoomItemId, number>;
