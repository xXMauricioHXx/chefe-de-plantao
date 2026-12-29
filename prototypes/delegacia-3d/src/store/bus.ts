// PROTOTYPE - NOT FOR PRODUCTION
/** Ônibus prisional: parte a cada `CUSTODY.busSeats` embarques e volta vazio. Só atrasa o embarque de quem chega com ele fora; o prêmio é pago ao embarcar. */
import { CUSTODY } from '../config/economy.ts';
import { BUS_ROUTE } from '../config/waypoints.ts';
import { waitsForPeople } from '../systems/street.ts';
import { SOUTH, walk, type Mover } from './npc.ts';

export interface Bus extends Mover {
  phase: 'parked' | 'leaving' | 'returning';
  /** Lugares prometidos a quem vai até a porta. */
  reserved: number;
  boarded: number;
}

const parked = (): Bus => ({ ...BUS_ROUTE.bay, angle: SOUTH, path: [], phase: 'parked', reserved: 0, boarded: 0 });

/** Um só, sempre o mesmo objeto. Muda a cada quadro, sem avisar o React. Posição em metros. */
export const bus: Bus = parked();
export const resetBus = () => { Object.assign(bus, parked()); };

/** Promete um lugar. Falso se o ônibus está fora ou se os lugares desta viagem acabaram. */
export function reserveSeat(): boolean {
  if (bus.phase !== 'parked' || bus.reserved >= CUSTODY.busSeats) return false;
  bus.reserved++;
  return true;
}

/** Alguém entrou. Com o último lugar ocupado, o ônibus parte. */
export function boardBus() {
  bus.boarded++;
  if (bus.boarded < CUSTODY.busSeats) return;
  bus.phase = 'leaving';
  bus.path = [...BUS_ROUTE.exit];
}

export function updateBus(dt: number) {
  if (bus.phase === 'parked' || waitsForPeople(bus)) return;
  const arrived = walk(bus, CUSTODY.busSpeed * dt);
  // Entra na vaga de ré, com a frente para a rua.
  if (bus.phase === 'returning' && bus.path.length === 1) bus.angle = SOUTH;
  if (!arrived) return;
  if (bus.phase === 'returning') resetBus();
  else Object.assign(bus, BUS_ROUTE.enter[0], { phase: 'returning', path: BUS_ROUTE.enter.slice(1) });
}
