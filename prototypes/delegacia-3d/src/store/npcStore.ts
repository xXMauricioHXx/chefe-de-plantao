// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { BOOKING_LEVELS, CUSTODY, NPC, RECEPTION_LEVELS } from '../config/economy.ts';
import { ROOM_ITEMS, spawnInterval } from '../config/roomItems.ts';
import { WANTED_RULES } from '../config/wanted.ts';
import { WAYPOINTS } from '../config/waypoints.ts';
import { bringDetainees, createCar, createOfficer, isFollowing, updateCar, updateCrew, updateDetainee, updateOfficer, type Car } from './custody.ts';
import { resetBus, updateBus } from './bus.ts';
import { useGameStore } from './gameStore.ts';
import { useMapStore } from './mapStore.ts';
import { leadBuff } from './staffStore.ts';
import { enter, goTo, NORTH, walk, type Npc } from './npc.ts';

export type { Npc } from './npc.ts';

export interface NpcStoreState {
  npcs: readonly Npc[];
  /** Viatura em cena. Como os NPCs, muda a cada quadro no próprio objeto. */
  car: Car | null;
  /** Avança a simulação. `random` pode ser trocado nos testes. */
  tick: (dt: number, random?: () => number) => void;
  /** Traz um procurado capturado, com um policial, até o banco do Fichamento, de onde segue como os outros. Falso se não houver cela ou lugar de espera. */
  deliverWanted: () => boolean;
  resetNpcs: () => void;
}

function leave(npc: Npc) {
  useGameStore.getState().releaseSlots(npc.id);
  enter(npc, goTo(npc, WAYPOINTS.exit_point) ? 'leaving' : 'despawned');
}

/** Um passo da máquina de estados do cidadão. */
function updateCitizen(npc: Npc, dt: number) {
  const game = useGameStore.getState();
  const step = NPC.citizenSpeed * dt;
  switch (npc.state) {
    case 'spawning': {
      const seat = game.reserveSlot('seat', npc.id);
      if (seat) {
        if (goTo(npc, seat)) enter(npc, 'walking_to_seat');
        else leave(npc);
        return;
      }
      if (npc.timer === 0) goTo(npc, WAYPOINTS.door_wait);
      npc.timer += dt;
      if (walk(npc, step)) npc.angle = NORTH;
      if (npc.timer >= NPC.doorPatience) leave(npc);
      return;
    }
    case 'walking_to_seat':
      if (walk(npc, step)) {
        npc.angle = NORTH;
        enter(npc, 'waiting');
      }
      return;
    case 'waiting': {
      const desk = game.reserveSlot('service_desk', npc.id);
      if (!desk) return;
      game.releaseSlots(npc.id, 'seat');
      if (goTo(npc, desk)) enter(npc, 'walking_to_desk');
      else leave(npc);
      return;
    }
    case 'walking_to_desk':
      if (walk(npc, step)) {
        npc.angle = NORTH;
        enter(npc, 'being_served');
      }
      return;
    case 'being_served':
      npc.progress += dt / (RECEPTION_LEVELS[game.receptionLevel].serviceDuration * (1 - leadBuff('reception')));
      if (npc.progress >= 1) {
        game.completeService(npc);
        leave(npc);
      }
      return;
    case 'leaving':
      if (walk(npc, step)) enter(npc, 'despawned');
      return;
  }
}

/** Primeiro cidadão chega logo após abrir o jogo. */
const FIRST_SPAWN = 0.5;
let spawnIn = FIRST_SPAWN;
let carIn: number = CUSTODY.firstCar;
let citizenId = 0;
let knownTiles = useMapStore.getState().tiles;

const createOfficers = () => Array.from({ length: ROOM_ITEMS.booking_officers.count(useGameStore.getState().roomItems.booking_officers) }, (_, n) => createOfficer(n));

/** Quem chega a seguir e em quanto tempo: a calçada mostra essas pessoas a caminho. */
export const nextArrival = () => ({ n: citizenId, wait: spawnIn, every: spawnInterval(useGameStore.getState().roomItems.reception_seats) });

export const useNpcStore = create<NpcStoreState>()((set, get) => ({
  npcs: createOfficers(),
  car: null,
  tick: (dt, random = Math.random) => {
    const { npcs } = get();
    const { tiles } = useMapStore.getState();
    if (tiles !== knownTiles) {
      // O mapa mudou: quem está andando refaz o caminho.
      knownTiles = tiles;
      for (const npc of npcs) {
        const goal = npc.path.at(-1);
        if (goal && !isFollowing(npc) && !goTo(npc, goal) && npc.kind === 'citizen') leave(npc);
      }
    }

    const before = npcs.map((n) => n.state);
    for (const npc of npcs) {
      if (npc.kind === 'citizen') updateCitizen(npc, dt);
      else if (npc.kind === 'detainee') updateDetainee(npc, dt);
      else if (npc.kind === 'crew') updateCrew(npc, dt);
      else updateOfficer(npc, dt, random, npcs);
    }
    // Um policial pode mudar o estado do detento e vice-versa: compara só no fim.
    const changed = npcs.some((n, i) => n.state !== before[i]);

    // Só uma pessoa por vez sem cadeira: enquanto ela espera, ninguém mais chega.
    spawnIn = Math.max(0, spawnIn - dt);
    const arrivals: Npc[] = [];
    if (spawnIn === 0 && !npcs.some((n) => n.state === 'spawning')) {
      spawnIn = spawnInterval(useGameStore.getState().roomItems.reception_seats);
      const n = citizenId++;
      arrivals.push({
        id: `citizen_${n}`, kind: 'citizen', state: 'spawning',
        ...WAYPOINTS.spawn_point, angle: NORTH, path: [], timer: 0, progress: 0, partner: null,
      });
    }

    // Policial comprado no Fichamento chega pela rua.
    const officers = npcs.filter((n) => n.kind === 'officer').length;
    for (let n = officers; n < ROOM_ITEMS.booking_officers.count(useGameStore.getState().roomItems.booking_officers); n++) arrivals.push(createOfficer(n, true));

    updateBus(dt);
    // Sem lugar no banco, a próxima viatura aguarda fora de cena.
    carIn = Math.max(0, carIn - dt);
    const { car } = get();
    if (car) {
      arrivals.push(...updateCar(car, dt));
      if (car.phase === 'leaving' && car.path.length === 0) set({ car: null });
    } else if (carIn === 0 && useGameStore.getState().hasFreeSlot('holding')) {
      carIn = BOOKING_LEVELS[useGameStore.getState().bookingLevel].carInterval;
      set({ car: createCar() });
    }

    if (changed || arrivals.length > 0) set({ npcs: [...npcs.filter((n) => n.state !== 'despawned'), ...arrivals] });
  },
  deliverWanted: () => {
    const arrivals = useGameStore.getState().hasFreeSlot('cell') ? bringDetainees(1, WANTED_RULES.detaineeColor) : [];
    if (arrivals.length > 0) set({ npcs: [...get().npcs, ...arrivals] });
    return arrivals.length > 0;
  },
  resetNpcs: () => {
    spawnIn = FIRST_SPAWN;
    carIn = CUSTODY.firstCar;
    resetBus();
    set({ npcs: createOfficers(), car: null });
  },
}));

/** Maior passo da simulação (s): acima disto, um NPC atravessaria etapas. */
const MAX_STEP = 0.1;
/** Aba parada por muito tempo não vira um salto: esse tempo é do ganho com o jogo fechado. */
const MAX_FRAME = 1;

/** Avança um quadro. Um quadro demorado vira vários passos: em aparelho lento, o jogo aberto rende o mesmo por minuto. */
export function advanceFrame(delta: number, random?: () => number) {
  const steps = Math.ceil(Math.min(delta, MAX_FRAME) / MAX_STEP);
  for (let i = 0; i < steps; i++) useNpcStore.getState().tick(Math.min(delta, MAX_FRAME) / steps, random);
}
