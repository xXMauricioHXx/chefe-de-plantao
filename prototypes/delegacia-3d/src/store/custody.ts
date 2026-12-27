// PROTOTYPE - NOT FOR PRODUCTION
/** Regras da custódia: viatura, detentos e policiais. Quem chama a cada quadro é o npcStore. */
import { BOOKING_LEVELS, CUSTODY, NPC } from '../config/economy.ts';
import { BUS_QUEUE, CAR_ROUTE, PATROL, WAYPOINTS, TRANSFER_BUS_BAY, type InteractionSlot, type Stop } from '../config/waypoints.ts';
import { boardBus, reserveSeat } from './bus.ts';
import { totalBeds, useGameStore } from './gameStore.ts';
import { useMapStore } from './mapStore.ts';
import { leadBuff } from './staffStore.ts';
import { distance, enter, faceTo, goTo, NORTH, SOUTH, tileOf, walk, type Mover, type Npc } from './npc.ts';

export interface Car extends Mover {
  phase: 'arriving' | 'unloading' | 'leaving';
  timer: number;
}

const stopOf = (slot: InteractionSlot): Stop => ({ x: slot.x, z: slot.z, guard: slot.guard ?? slot });

/** Vaga que o detento ocupa ou já reservou. */
const slotOf = (npc: Npc, type: InteractionSlot['type']): Stop => {
  const slot = useGameStore.getState().slots.find((s) => s.type === type && s.occupiedByNpcId === npc.id);
  if (!slot) throw new Error(`${npc.id} está sem vaga de ${type}`);
  return stopOf(slot);
};

/** Para onde a escolta atual leva. */
function destination(detainee: Npc): Stop {
  if (detainee.state === 'escorted_to_booking') return slotOf(detainee, 'booking');
  if (detainee.state === 'escorted_to_cell') return slotOf(detainee, 'cell');
  return BUS_QUEUE[detainee.queueSpot ?? 0];
}

/** Os do início começam na ronda; os contratados depois chegam pela rua. */
export const createOfficer = (n: number, hired = false): Npc => ({
  id: `officer_${n + 1}`, kind: 'officer', color: NPC.officerColor, state: 'pausing',
  ...(hired ? WAYPOINTS.spawn_point : PATROL[n % PATROL.length]), angle: SOUTH, path: [], timer: 0, progress: 0, partner: null,
});

/** O policial sai na frente; o detento vai pelo rastro dele. */
function startEscort(officer: Npc, detainee: Npc, state: Npc['state']) {
  enter(detainee, state);
  enter(officer, 'escorting');
  goTo(detainee, tileOf(officer));
  goTo(officer, destination(detainee).guard);
}

/**
 * Reserva o próximo trabalho para um policial livre. Saídas têm prioridade, porque liberam cela.
 * Quem está no pátio só é buscado com mesa e cela já garantidas: assim nenhuma escolta para no meio.
 */
function claimTask(officer: Npc, npcs: readonly Npc[]): boolean {
  const waiting = (state: Npc['state']) => npcs.find((n) => n.state === state && !n.partner);
  const game = useGameStore.getState();
  let detainee = waiting('ready_for_transfer');
  if (!detainee) {
    detainee = waiting('arriving');
    if (!detainee || !game.hasFreeSlot('booking') || !game.hasFreeSlot('cell')) return false;
    game.reserveSlot('booking', detainee.id);
    game.reserveSlot('cell', detainee.id);
  }
  detainee.partner = officer;
  officer.partner = detainee;
  goTo(officer, slotOf(detainee, detainee.state === 'arriving' ? 'holding' : 'cell').guard);
  enter(officer, 'fetching');
  return true;
}

export function updateOfficer(npc: Npc, dt: number, random: () => number, npcs: readonly Npc[]) {
  const detainee = npc.partner;
  switch (npc.state) {
    case 'patrolling':
    case 'pausing': {
      if (claimTask(npc, npcs)) return;
      if (npc.state === 'patrolling') {
        if (walk(npc, NPC.officerSpeed * dt)) enter(npc, 'pausing');
        return;
      }
      npc.timer += dt;
      if (npc.timer < NPC.officerPause) return;
      const options = PATROL.filter((p) => p.x !== npc.x || p.z !== npc.z);
      enter(npc, goTo(npc, options[Math.floor(random() * options.length)]) ? 'patrolling' : 'pausing');
      return;
    }
    case 'fetching':
      if (!detainee || !walk(npc, CUSTODY.escortSpeed * dt)) return;
      if (detainee.state === 'arriving') {
        useGameStore.getState().releaseSlots(detainee.id, 'holding');
        startEscort(npc, detainee, 'escorted_to_booking');
      } else {
        const taken = npcs.filter((n) => n.state === 'escorted_to_bus').map((n) => n.queueSpot);
        const free = BUS_QUEUE.findIndex((_, i) => !taken.includes(i));
        // Com a fila cheia, divide o último lugar.
        detainee.queueSpot = free < 0 ? BUS_QUEUE.length - 1 : free;
        startEscort(npc, detainee, 'escorted_to_bus');
      }
      return;
    case 'escorting': {
      if (!detainee) return;
      const arrived = walk(npc, CUSTODY.escortSpeed * dt, (tile) => {
        // Passou por cima do detento: o rastro recomeça dali.
        if (distance(tile, tileOf(detainee)) === 0) detainee.path = [];
        else detainee.path.push(tile);
      });
      if (!arrived) return;
      enter(npc, 'guarding');
      goTo(detainee, destination(detainee));
      return;
    }
    case 'guarding':
      if (detainee) faceTo(npc, detainee);
      return;
  }
}

/** Fim da escolta: os dois ficam livres um do outro. */
function dismiss(detainee: Npc) {
  if (detainee.partner) {
    detainee.partner.partner = null;
    enter(detainee.partner, 'pausing');
  }
  detainee.partner = null;
}

export function updateDetainee(npc: Npc, dt: number) {
  const game = useGameStore.getState();
  switch (npc.state) {
    case 'escorted_to_booking':
    case 'escorted_to_cell':
    case 'escorted_to_bus': {
      const officer = npc.partner;
      if (!officer) return;
      const step = CUSTODY.escortSpeed * dt;
      if (officer.state === 'escorting') {
        // Um pouco mais rápido que o policial, para recuperar a distância depois das curvas.
        const slack = distance(npc, officer) - CUSTODY.escortGap;
        if (slack > 0) walk(npc, Math.min(step * 1.3, slack));
        return;
      }
      if (!walk(npc, step)) return;
      npc.angle = SOUTH;
      if (npc.state === 'escorted_to_booking') {
        enter(npc, 'being_booked');
      } else if (npc.state === 'escorted_to_cell') {
        enter(npc, 'jailed');
        dismiss(npc);
      } else if (npc.timer === 0) {
        // Espera ao lado até ter lugar; então vai até a porta. `timer` 1 = lugar garantido.
        if (!reserveSeat()) return;
        npc.timer = 1;
        goTo(npc, TRANSFER_BUS_BAY);
      } else {
        boardBus();
        game.completeTransfer(npc, leadBuff('cells'));
        game.releaseSlots(npc.id);
        enter(npc, 'despawned');
        dismiss(npc);
      }
      return;
    }
    case 'being_booked': {
      const { duration, reward } = BOOKING_LEVELS[game.bookingLevel];
      npc.progress += dt / (duration * (1 - leadBuff('booking')));
      if (npc.progress < 1) return;
      game.earn(reward, 0, npc, 'booking');
      game.releaseSlots(npc.id, 'booking');
      startEscort(npc.partner!, npc, 'escorted_to_cell');
      return;
    }
    case 'jailed':
      npc.progress += dt / CUSTODY.jailDuration;
      if (npc.progress >= 1) enter(npc, 'ready_for_transfer');
      return;
  }
}

/** O detento segue o rastro do policial, então não recalcula caminho sozinho. */
export const isFollowing = (npc: Npc) => npc.kind === 'detainee' && npc.partner?.state === 'escorting';

let detaineeId = 0;

export const createCar = (): Car => ({
  phase: 'arriving', timer: 0, angle: NORTH, x: CAR_ROUTE.enter[0].x, z: CAR_ROUTE.enter[0].z, path: CAR_ROUTE.enter.slice(1),
});

/** Põe um detento no pátio, à espera da escolta. Null = sem lugar de espera. */
export function bringDetainee(color: string = CUSTODY.detaineeColor): Npc | null {
  const id = `detainee_${detaineeId++}`;
  const spot = useGameStore.getState().reserveSlot('holding', id);
  return spot && {
    id, kind: 'detainee', color, state: 'arriving',
    x: spot.x, z: spot.z, angle: SOUTH, path: [], timer: 0, progress: 0, partner: null,
  };
}

/** Camas para cada detento a mais que a viatura traz. */
const BEDS_PER_DETAINEE = 5;

/** Move a viatura. Devolve os detentos no instante em que descem: com mais camas na delegacia, vêm mais por viagem. */
export function updateCar(car: Car, dt: number): Npc[] {
  if (car.phase === 'unloading') {
    car.timer += dt;
    if (car.timer >= CUSTODY.carUnload) {
      car.phase = 'leaving';
      car.path = [...CAR_ROUTE.exit];
    }
    return [];
  }
  const arrived = walk(car, CUSTODY.carSpeed * dt);
  // Sai da vaga de ré, com a frente ainda para o norte.
  if (car.phase === 'leaving' && car.path.length === CAR_ROUTE.exit.length) car.angle = NORTH;
  if (!arrived || car.phase !== 'arriving') return [];
  car.phase = 'unloading';
  const { beds } = useGameStore.getState();
  const load = Math.ceil(totalBeds(beds, useMapStore.getState().zones) / BEDS_PER_DETAINEE);
  return Array.from({ length: load }, () => bringDetainee()).filter((npc) => npc !== null);
}
