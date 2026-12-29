// PROTOTYPE - NOT FOR PRODUCTION
import type { TilePos } from '../config/zones.ts';
import { findPath } from '../systems/pathfinding.ts';
import type { GridTile } from './grid.ts';
import { slotOwned, useGameStore } from './gameStore.ts';
import { useMapStore } from './mapStore.ts';

export type CitizenState =
  /** `strolling` = na calçada, só visual (street.ts). */
  | 'strolling' | 'spawning' | 'walking_to_seat' | 'waiting' | 'walking_to_desk' | 'being_served' | 'leaving' | 'despawned';
/** `fetching` = indo buscar; `escorting` = andando à frente do detento; `guarding` = parado até ele terminar. */
export type OfficerState = 'patrolling' | 'pausing' | 'fetching' | 'escorting' | 'guarding';
/** Policial da viatura: leva os detentos ao banco e volta. */
export type CrewState = 'delivering' | 'returning' | 'despawned';
/** `led_to_bench` = da viatura ao banco; `on_bench` = sentado, à espera da escolta. */
export type DetaineeState =
  | 'led_to_bench' | 'on_bench' | 'escorted_to_booking' | 'being_booked' | 'escorted_to_cell' | 'jailed'
  | 'ready_for_transfer' | 'escorted_to_bus' | 'despawned';

/** Qualquer coisa que anda por uma lista de pontos: pessoa ou viatura. */
export interface Mover {
  /** Em tiles; inteiro = centro do tile. */
  x: number;
  z: number;
  /** Direção em radianos; 0 = sul, Math.PI = norte. */
  angle: number;
  path: TilePos[];
}

/**
 * NPC vivo. Posição, caminho e tempos mudam a cada quadro no próprio objeto,
 * sem avisar o React; a lista `npcs` só é trocada quando alguém entra, sai ou muda de estado.
 */
export interface Npc extends Mover {
  readonly id: string;
  readonly kind: 'citizen' | 'officer' | 'detainee' | 'crew';
  /** Roupa fora do uniforme: a do procurado. */
  readonly color?: string;
  state: CitizenState | OfficerState | CrewState | DetaineeState;
  /** Segundos no estado atual. */
  timer: number;
  /** Atendimento, fichamento ou pena, de 0 a 1. */
  progress: number;
  /** Só no detento a caminho do ônibus: índice em BUS_QUEUE. */
  queueSpot?: number;
  /** Só no policial da viatura: quem ele trouxe. */
  readonly charges?: readonly Npc[];
  /** Policial ↔ detento durante a escolta. */
  partner: Npc | null;
}

export const NORTH = Math.PI;
export const SOUTH = 0;
export const EAST = Math.PI / 2;

export const distance = (a: TilePos, b: TilePos) => Math.hypot(a.x - b.x, a.z - b.z);
export const tileOf = (n: TilePos): TilePos => ({ x: Math.round(n.x), z: Math.round(n.z) });
export const faceTo = (npc: Mover, to: TilePos) => { npc.angle = Math.atan2(to.x - npc.x, to.z - npc.z); };

/** O detento anda algemado; só fica sem algemas dentro da cela. */
export const isCuffed = ({ kind, state }: Npc) => kind === 'detainee' && state !== 'jailed' && state !== 'ready_for_transfer';

/** Traça o caminho até o destino. Falso se não houver. */
export function goTo(npc: Mover, goal: TilePos): boolean {
  const { slots, roomItems } = useGameStore.getState();
  const isSeat = (t: GridTile) =>
    slots.some((s) => s.type === 'seat' && slotOwned(s, roomItems) && s.x === t.x && s.z === t.z);
  const path = findPath(useMapStore.getState().tiles, tileOf(npc), goal, isSeat);
  // O primeiro ponto é o tile onde ele já está.
  npc.path = path.length > 1 ? path.slice(1) : path;
  return path.length > 0;
}

/** Anda até `step` metros pelo caminho. Verdadeiro quando chegou. `onTile` avisa cada ponto alcançado. */
export function walk(npc: Mover, step: number, onTile?: (tile: TilePos) => void): boolean {
  let left = step;
  while (npc.path.length > 0) {
    const next = npc.path[0];
    const gap = distance(npc, next);
    if (gap > 1e-6) faceTo(npc, next);
    if (gap > left) {
      npc.x += ((next.x - npc.x) / gap) * left;
      npc.z += ((next.z - npc.z) / gap) * left;
      return false;
    }
    left -= gap;
    npc.x = next.x;
    npc.z = next.z;
    npc.path.shift();
    onTile?.(next);
  }
  return true;
}

export function enter(npc: Npc, state: Npc['state']) {
  npc.state = state;
  npc.timer = 0;
  npc.progress = 0;
}
