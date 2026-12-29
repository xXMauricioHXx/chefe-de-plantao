// PROTOTYPE - NOT FOR PRODUCTION
/**
 * Civis na calçada, antes de chegar à delegacia e depois de sair dela. Só visual: quem decide quando cada um chega é o npcStore.
 * Quem vem anda no tempo certo de estar na entrada na hora dele; quem vai segue pela calçada do quarteirão até sair da tela.
 */
import { NPC } from '../config/economy.ts';
import { EAST_ROAD, NORTH_ROAD, SOUTH_ROAD, WEST_ROAD } from '../config/streets.ts';
import { WAYPOINTS } from '../config/waypoints.ts';
import type { TilePos } from '../config/zones.ts';
import type { Mover, Npc } from '../store/npc.ts';

export interface Walker extends Npc {
  /** Da frente da delegacia em diante, em tiles. */
  readonly route: readonly TilePos[];
  readonly leaving: boolean;
  /** Metros até a frente da delegacia, pela rota. */
  far: number;
}
/** Próxima chegada: número do civil, segundos que faltam e intervalo entre um e outro. */
export interface Arrival { n: number; wait: number; every: number }
type Seen = (x: number, z: number) => boolean;

/** De onde os civis começam a vir (m pela calçada): de um dos lados, isto fica sempre fora da tela. */
export const APPROACH = 60;
/** Quem se atrasou esperando uma viatura passar recupera andando mais rápido. */
const HURRY = 1.6;
/** Distância da borda da rua (m): cada sentido usa um lado da calçada, sem bater nos postes. */
const INSET = { outer: [0.25, 0.45], inner: [1.35, 1.75] } as const;
/** Calçada da frente, em metros. */
const FRONT = { from: 45.8, to: SOUTH_ROAD.from };
/** Meia largura da passagem de um veículo pela calçada (m). */
const PASSAGE = 1.9;
/** Uma viatura a esta distância do ponto de travessia (m) já faz os civis esperarem. */
const LOOK_AHEAD = 35;

/** Volta no quarteirão pela calçada, a partir de `door`, saindo para oeste ou para leste. */
function routeFrom(door: TilePos, west: boolean, inset: number): TilePos[] {
  const [w, e, n, s] = [WEST_ROAD.to + inset, EAST_ROAD.from - inset, NORTH_ROAD.to + inset, SOUTH_ROAD.from - inset].map((v) => v - 0.5);
  const corners = [{ x: w, z: s }, { x: w, z: n }, { x: e, z: n }, { x: e, z: s }];
  return [door, { x: door.x, z: s }, ...(west ? corners : corners.reverse()), { x: door.x, z: s }];
}

/** Ponto da rota a `far` metros do começo, e a direção de quem se afasta. Depois de uma volta, começa outra pela calçada. */
export function pointAt(route: readonly TilePos[], far: number) {
  let left = far;
  for (let i = 1; ; i++) {
    if (i === route.length) i = 2;
    const a = route[i - 1], b = route[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= length) {
      const t = length ? left / length : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, angle: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    left -= length;
  }
}

/** O que falta andar até a entrada, em metros do mundo. Vazio para quem já chegou. */
export function restOfRoute({ route, far }: Walker): TilePos[] {
  if (far < 0.3) return [];
  const rest: TilePos[] = [];
  let from = 0;
  for (let i = 0; i < route.length && from < far; i++) {
    rest.unshift({ x: route[i].x + 0.5, z: route[i].z + 0.5 });
    if (i + 1 < route.length) from += Math.hypot(route[i + 1].x - route[i].x, route[i + 1].z - route[i].z);
  }
  return rest;
}

function place(w: Walker) {
  const { x, z, angle } = pointAt(w.route, w.far);
  w.x = x;
  w.z = z;
  w.angle = w.leaving ? angle : angle + Math.PI;
}

/** Quem está na calçada. A lista só é trocada quando alguém entra ou sai dela. */
let walkers: readonly Walker[] = [];
export const resetStreet = () => { walkers = []; };

/** Ninguém no caminho de um veículo que cruza a calçada em `x` (m). */
export const sidewalkClear = (x: number) => !walkers.some((w) => Math.abs(w.x + 0.5 - x) < PASSAGE && w.z + 0.5 > FRONT.from && w.z + 0.5 < FRONT.to);

/** Veículo pronto para sair que ainda espera alguém terminar de passar. `half` = 0,5 se a posição está em tiles. */
export function waitsForPeople(m: Mover, half = 0): boolean {
  const next = m.path[0];
  return !!next && next.x === m.x && next.z > FRONT.to && m.z + half >= 39 && m.z + half <= 43.6 && !sidewalkClear(m.x + half);
}

/** Onde, em x, um veículo está cruzando a calçada ou vai cruzar logo. */
export function crossingsOf(m: Mover, half = 0): number[] {
  // Do primeiro ao último instante em que alguma parte do ônibus, o mais comprido, está sobre a calçada.
  const found: number[] = [];
  let from: TilePos = m, ahead = 0;
  for (const to of m.path) {
    const [near, far] = [Math.min(from.z, to.z) + half, Math.max(from.z, to.z) + half];
    if (ahead < LOOK_AHEAD && Math.abs(to.x - from.x) < 0.01 && near < 50.9 && far > 42.3) found.push(from.x + half);
    ahead += Math.hypot(to.x - from.x, to.z - from.z);
    from = to;
  }
  return found;
}

/** Passo que cabe sem entrar na frente de um veículo. Quem já está na passagem termina de atravessar. */
function allowed(w: Walker, step: number, crossings: readonly number[]) {
  const next = pointAt(w.route, w.far + (w.leaving ? step : -step));
  if (next.z + 0.5 < FRONT.from) return step;
  const enters = crossings.some((x) => Math.abs(next.x + 0.5 - x) < PASSAGE && Math.abs(w.x + 0.5 - x) >= PASSAGE);
  return enters ? 0 : step;
}

const create = (id: string, n: number, west: boolean, far: number, leaving: boolean): Walker => {
  // Mão da direita: quem vai para oeste, ou vem do leste, anda do lado do prédio.
  const inset = INSET[west === leaving ? 'inner' : 'outer'][n >> 1 & 1];
  const walker: Walker = {
    id, kind: 'citizen', state: 'strolling', x: 0, z: 0, angle: 0, path: [], timer: 0, progress: 0, partner: null,
    route: routeFrom(leaving ? WAYPOINTS.exit_point : WAYPOINTS.spawn_point, west, inset), leaving, far,
  };
  place(walker);
  return walker;
};

const hidden = (w: Walker, seen: Seen) => !seen(w.x + 0.5, w.z + 0.5);

/** Avança `dt` segundos. `left` = civis que acabaram de sair; `crossings` = onde há veículos cruzando a calçada. */
export function updateStreet(dt: number, { n: first, wait, every }: Arrival, left: readonly string[], crossings: readonly number[], seen: Seen): readonly Walker[] {
  const step = NPC.citizenSpeed * dt;
  const numberOf = (id: string) => Number(id.slice(id.lastIndexOf('_') + 1));
  const kept = walkers.filter((w) => {
    if (!w.leaving) {
      const n = numberOf(w.id);
      if (n < first) return false;
      const due = (wait + (n - first) * every) * NPC.citizenSpeed;
      // Com a fila da porta parada, quem vem também para, mas nunca na passagem de um veículo.
      const goal = crossings.some((x) => Math.abs(w.x + 0.5 - x) < PASSAGE) ? 0 : due;
      w.far -= allowed(w, Math.min(step * HURRY, Math.max(0, w.far - goal)), crossings);
    } else w.far += allowed(w, step, crossings);
    place(w);
    return !w.leaving || !hidden(w, seen);
  });

  const added: Walker[] = left.map((id) => {
    const n = numberOf(id);
    // O lado que sai da tela primeiro; se os dois servem, alterna.
    const reach = [true, false].map((west) => {
      const w = create(id, n, west, 0, true);
      for (; w.far < 200 && !hidden(w, seen); w.far += 2) place(w);
      return w.far;
    });
    const west = Math.max(...reach) < 45 ? n % 2 === 0 : reach[0] < reach[1];
    return create(id, n, west, 0, true);
  });
  const coming = new Set(kept.filter((w) => !w.leaving).map((w) => w.id));
  for (let n = first; (wait + (n - first) * every) * NPC.citizenSpeed <= APPROACH; n++) {
    const id = `citizen_${n}`;
    if (coming.has(id)) continue;
    const options = [n % 2 === 0, n % 2 !== 0].map((west) => create(id, n, west, (wait + (n - first) * every) * NPC.citizenSpeed, false));
    added.push(options.find((w) => hidden(w, seen)) ?? options[0]);
  }
  if (added.length > 0 || kept.length !== walkers.length) walkers = [...kept, ...added];
  return walkers;
}
