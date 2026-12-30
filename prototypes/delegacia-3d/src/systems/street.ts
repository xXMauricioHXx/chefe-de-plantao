// PROTOTYPE - NOT FOR PRODUCTION
/**
 * Civis na calçada, antes de chegar à delegacia e depois de sair dela. Só visual: quem decide quando cada um chega é o npcStore.
 * Quem vem acerta o passo para estar na entrada na hora dele; quem vai segue pela calçada do quarteirão até sair da tela.
 * Entre eles passam pedestres que só dão a volta no quarteirão. Cada um tem o seu passo e a sua faixa da calçada.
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
/** Passo de quem vem (1 = normal): devagar se está adiantado, rápido se está atrasado. Só para de andar no fim da fila da porta. */
const STROLL = 0.6, HURRY = 1.6;
/** Quantos esperam a vez em frente à porta. Os outros passam reto. */
const QUEUE = 2;
/** Metros entre um e outro na fila da porta. */
const QUEUE_GAP = 1.3;
/** Pedestres que só passam. */
const PASSERS = 10;
/** Distância da borda da rua (m): cada sentido usa um lado da calçada, sem bater nos postes. */
const INSET = { outer: [0.2, 0.5], inner: [1.3, 2.1] } as const;
/** Parte das pessoas que respeita a mão da direita. Com todas, cada sentido vira uma fila. */
const KEEP_RIGHT = 0.6;
/** Calçada da frente, em metros. */
const FRONT = { from: 45.8, to: SOUTH_ROAD.from };
/** Meia largura da passagem de um veículo pela calçada (m). */
const PASSAGE = 1.9;
/** Uma viatura a esta distância do ponto de travessia (m) já faz os civis esperarem. */
const LOOK_AHEAD = 20;

/** Número fixo entre 0 e 1 para o civil `n`: o jeito dele de andar. `salt` separa um uso do outro. */
const trait = (n: number, salt: number) => { const v = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
const numberOf = (id: string) => Number(id.slice(id.lastIndexOf('_') + 1));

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

/** Metros de uma volta completa, sem o trecho da porta. */
const lapOf = ([, ...lap]: readonly TilePos[]) => lap.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - lap[i - 1].x, p.z - lap[i - 1].z) : 0), 0);

/** Quem está na calçada. A lista só é trocada quando alguém entra ou sai dela. */
let walkers: readonly Walker[] = [];
/** Ritmo real das chegadas: com a Recepção cheia, elas demoram mais que o intervalo da regra. */
const flow = { first: -1, since: 0, every: 0 };
/** Corpo com que cada civil da delegacia veio pela calçada. Quem está a caminho só ganha número ao chegar: se um passa reto, o de trás fica com a vez. */
const bodies = new Map<string, string>();
export const bodyOf = (id: string) => bodies.get(id) ?? id;
/** Uma lista por corpo, na ordem de `previous`, com os novos no fim: trocar alguém de lugar faria a cena recolocá-lo onde nasceu. */
export function stableOrder<T extends { id: string }>(previous: readonly string[], people: readonly T[]): [string, T][] {
  const by = new Map(people.map((p) => [bodyOf(p.id), p]));
  const old = previous.filter((body) => by.has(body)), known = new Set(old);
  return [...old, ...[...by.keys()].filter((body) => !known.has(body))].map((body) => [body, by.get(body)!]);
}
let serial = 0;
export const resetStreet = () => { walkers = []; flow.first = -1; bodies.clear(); };

/** Segundos até a vez de cada um, a contar do próximo a chegar. */
function schedule(dt: number, { n, wait, every }: Arrival) {
  if (flow.first < 0 || n < flow.first) Object.assign(flow, { first: n, since: 0, every });
  flow.since += dt;
  if (n > flow.first) {
    flow.every += (flow.since / (n - flow.first) - flow.every) * 0.3;
    Object.assign(flow, { first: n, since: 0 });
  }
  flow.every = Math.max(every, flow.every);
  // Demorou mais que o costume: deve demorar mais um pouco.
  const next = Math.max(wait, flow.every - flow.since, wait === 0 ? flow.since * 0.3 : 0);
  return (m: number) => (m === n ? wait : next + (m - n) * flow.every);
}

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
  // A maioria usa a mão da direita: quem vai para oeste, ou vem do leste, anda do lado do prédio.
  const [from, to] = INSET[(west === leaving) === trait(n, 6) < KEEP_RIGHT ? 'inner' : 'outer'];
  const inset = from + (to - from) * trait(n, 1);
  const walker: Walker = {
    id, kind: 'citizen', state: 'strolling', x: 0, z: 0, angle: 0, path: [], timer: 0, progress: 0, partner: null,
    route: routeFrom(leaving ? WAYPOINTS.exit_point : WAYPOINTS.spawn_point, west, inset), leaving, far,
  };
  place(walker);
  return walker;
};

/** Pedestres espalhados pela volta, metade para cada lado. */
const passers = () => Array.from({ length: PASSERS }, (_, n) => {
  const w = create(`passer_${n}`, n, n % 2 === 0, 0, true);
  w.far = 20 + ((n + trait(n, 2) * 0.8) / PASSERS) * lapOf(w.route);
  place(w);
  return w;
});
const isPasser = (w: Walker) => w.id.startsWith('passer');

const hidden = (w: Walker, seen: Seen) => !seen(w.x + 0.5, w.z + 0.5);

/** Quem vinha e achou a fila grande segue em frente, na mesma linha da calçada, e vai embora pelo outro lado. */
function passBy(w: Walker): Walker {
  const [door, front, ...lap] = w.route;
  const route = [door, front, ...lap.slice(0, -1).reverse(), front];
  return { ...w, route, leaving: true, far: lapOf(route) + 2 * Math.hypot(front.x - door.x, front.z - door.z) - w.far };
}

/** Avança `dt` segundos. `left` = civis que acabaram de sair; `crossings` = onde há veículos cruzando a calçada. */
export function updateStreet(dt: number, arrival: Arrival, left: readonly string[], crossings: readonly number[], seen: Seen): readonly Walker[] {
  const step = NPC.citizenSpeed * dt;
  const { n: first } = arrival;
  const opening = walkers.length === 0;
  const arrived = opening ? 0 : first - flow.first;
  const secondsTo = schedule(dt, arrival);
  // Do mais perto da porta ao mais longe. Quem chegou passa a ser o civil da delegacia.
  const coming = walkers.filter((w) => !w.leaving).sort((a, b) => a.far - b.far);
  const entered = new Set(coming.splice(0, arrived).map((w, i) => (bodies.set(`citizen_${first - arrived + i}`, w.id), w)));
  // Um por quadro: os de trás assumem a vez e refazem a conta.
  const k = coming.findIndex((w, i) => i >= QUEUE && w.far > 5 && w.far < secondsTo(first + i) * NPC.citizenSpeed * STROLL - 3);
  const over = k < 0 ? undefined : coming.splice(k, 1)[0];
  const turn = new Map(coming.map((w, i) => [w, i]));

  const kept = walkers.filter((w) => !entered.has(w) && w !== over).filter((w) => {
    const n = numberOf(w.id);
    const crossing = crossings.some((x) => Math.abs(w.x + 0.5 - x) < PASSAGE);
    const rank = turn.get(w);
    if (rank !== undefined) {
      const due = secondsTo(first + rank) * NPC.citizenSpeed;
      const pace = due > 0 ? Math.min(HURRY, Math.max(crossing ? 1 : STROLL, w.far / due)) : HURRY;
      // Ninguém espera a vez parado na passagem de um veículo.
      const goal = crossing ? 0 : rank * QUEUE_GAP;
      w.far -= allowed(w, Math.min(step * pace, Math.max(0, w.far - goal)), crossings);
    } else {
      const pace = 0.75 + 0.4 * trait(n, 3);
      w.far += allowed(w, step * (crossing ? Math.max(1, pace) : pace), crossings);
      const lap = lapOf(w.route);
      if (isPasser(w) && w.far > 2 * lap) w.far -= lap;
    }
    place(w);
    return !w.leaving || isPasser(w) || !hidden(w, seen);
  });

  const added: Walker[] = left.map((id) => {
    const body = bodyOf(id);
    bodies.delete(id);
    const n = numberOf(body);
    // O lado que sai da tela primeiro; se os dois servem, alterna.
    const reach = [true, false].map((west) => {
      const w = create(body, n, west, 0, true);
      for (; w.far < 200 && !hidden(w, seen); w.far += 2) place(w);
      return w.far;
    });
    const west = Math.max(...reach) < 90 ? n % 2 === 0 : reach[0] < reach[1];
    return create(body, n, west, 0, true);
  });
  if (over) added.push(passBy(over));
  if (opening) added.push(...passers());
  for (let i = coming.length; secondsTo(first + i) * NPC.citizenSpeed <= APPROACH; i++) {
    const n = serial++;
    // Um pouco antes ou depois da hora: cada um acerta o passo no caminho, e os espaços ficam desiguais.
    const due = secondsTo(first + i) * NPC.citizenSpeed * (i === 0 ? 1 : 0.8 + 0.4 * trait(n, 4));
    const options = [trait(n, 5) < 0.5, trait(n, 5) >= 0.5].map((west) => {
      const w = create(`walker_${n}`, n, west, due, false);
      // Com o jogo já aberto, só entra em cena fora da tela, mesmo que se atrase.
      for (; !opening && w.far < 150 && !hidden(w, seen); w.far += 2) place(w);
      place(w);
      return w;
    });
    const [a, b] = options;
    // O lado sorteado, a não ser que dali não dê para chegar na hora.
    added.push((a.far > due * 1.4 + 5 && b.far < a.far) || (!hidden(a, seen) && hidden(b, seen)) ? b : a);
  }
  if (added.length > 0 || kept.length !== walkers.length) walkers = [...kept, ...added];
  return walkers;
}
