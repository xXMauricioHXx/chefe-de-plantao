// PROTOTYPE - NOT FOR PRODUCTION
/** Trânsito da cidade. Só visual: carros em faixas retas, que guardam distância, param no vermelho e dão passagem às viaturas. */
import { CITY, EAST_ROAD, LANES, NORTH_ROAD, POLICE_LANE_END, SOUTH_ROAD, STOP_GAP, TRAFFIC, WEST_ROAD, type Lane, type Road } from '../config/streets.ts';

export interface TrafficCar {
  lane: Lane;
  /** Qual dos modelos desenhar. */
  model: number;
  length: number;
  /** Metros andados na faixa, até o meio do carro. */
  s: number;
  v: number;
}
export interface Traffic { cars: TrafficCar[]; time: number }
export interface Point { x: number; z: number }

const span = (axis: 'x' | 'z') => (axis === 'x' ? [CITY.xStart, CITY.xEnd] : [CITY.zStart, CITY.zEnd]) as [number, number];
const laneLength = (axis: 'x' | 'z') => span(axis)[1] - span(axis)[0];
const startOf = ({ axis, dir }: Lane) => span(axis)[dir === 1 ? 0 : 1];
/** Onde está o meio do carro. */
export function carPosition({ lane, s }: TrafficCar): Point {
  const along = startOf(lane) + lane.dir * s;
  return lane.axis === 'x' ? { x: along, z: lane.at } : { x: lane.at, z: along };
}
/** Giro do carro, com a frente do modelo para +z. */
export const carAngle = ({ lane: { axis, dir } }: TrafficCar) => (axis === 'x' ? (dir * Math.PI) / 2 : dir === 1 ? 0 : Math.PI);

interface Junction { x: Road; z: Road }
export const JUNCTIONS: readonly Junction[] = [WEST_ROAD, EAST_ROAD].flatMap((x) => [NORTH_ROAD, SOUTH_ROAD].map((z) => ({ x, z })));

/** Qual sentido está com o verde; null = vermelho para todos. */
export function greenAxis(time: number): 'x' | 'z' | null {
  const { green, allRed } = TRAFFIC;
  const t = time % (green.x + green.z + allRed * 2);
  if (t < green.x) return 'x';
  return t >= green.x + allRed && t < green.x + allRed + green.z ? 'z' : null;
}

/** `lengths` = comprimento de cada modelo. */
export function createTraffic(lengths: readonly number[]): Traffic {
  let n = 0;
  return {
    time: 0,
    cars: LANES.flatMap((lane, l) => Array.from({ length: lane.cars }, (_, i): TrafficCar => {
      const model = (n++ * 3 + l) % lengths.length;
      // Espaçados, e nunca dentro de um cruzamento ao começar.
      let s = ((i + 0.3 + (l % 3) * 0.2) / lane.cars) * laneLength(lane.axis);
      for (const j of JUNCTIONS) {
        const [enter, leave] = crossing(lane, j);
        if (s > enter - 6 && s < leave + 6) s = leave + 6;
      }
      return { lane, model, length: lengths[model], s, v: TRAFFIC.speed };
    })),
  };
}

/** Trecho [entrada, saída] do cruzamento, em metros andados na faixa. */
function crossing(lane: Lane, j: Junction): [number, number] {
  const road = j[lane.axis];
  const [a, b] = [road.from, road.to].map((edge) => (edge - startOf(lane)) * lane.dir);
  return [Math.min(a, b), Math.max(a, b)];
}

/** Alguém do outro sentido ainda está no cruzamento? */
const boxBusy = (cars: readonly TrafficCar[], axis: 'x' | 'z', j: Junction) => cars.some((c) => {
  if (c.lane.axis === axis || c.lane.at < j[axis].from || c.lane.at > j[axis].to) return false;
  const [enter, leave] = crossing(c.lane, j);
  return c.s + c.length / 2 > enter && c.s - c.length / 2 < leave;
});

/** Viatura saindo da vaga ou na faixa dela, prestes a cruzar a rua oeste. */
const policeNear = (police: readonly Point[]) => police.some((p) =>
  p.z > 42.3 && p.z < POLICE_LANE_END && p.x > WEST_ROAD.from - 6 && p.x < WEST_ROAD.to + TRAFFIC.yieldDistance);

/** Avança `dt` segundos. `police` = viaturas e ônibus em cena. */
export function stepTraffic(traffic: Traffic, dt: number, police: readonly Point[]) {
  traffic.time += dt;
  const { cars } = traffic;
  const green = greenAxis(traffic.time);
  const yields = policeNear(police);
  for (const lane of LANES) {
    const queue = cars.filter((c) => c.lane === lane).sort((a, b) => b.s - a.s);
    queue.forEach((car, i) => {
      const front = car.s + car.length / 2;
      const leader = queue[i - 1];
      let room = leader ? leader.s - leader.length / 2 - TRAFFIC.gap - front : Infinity;
      for (const j of JUNCTIONS) {
        if (lane.at < j[lane.axis === 'x' ? 'z' : 'x'].from || lane.at > j[lane.axis === 'x' ? 'z' : 'x'].to) continue;
        const line = crossing(lane, j)[0] - STOP_GAP;
        if (front > line + 0.05) continue;
        const crossesPolice = lane.axis === 'z' && j.x === WEST_ROAD && j.z === SOUTH_ROAD;
        if (green === lane.axis && !boxBusy(cars, lane.axis, j) && !(crossesPolice && yields)) continue;
        // Se já não dá para parar, segue: o vermelho para todos cobre a travessia.
        if (car.v ** 2 / (2 * TRAFFIC.brake * 1.6) > line - front + 0.3) continue;
        room = Math.min(room, line - front);
      }
      room = Math.max(0, room);
      car.v = Math.min(car.v + TRAFFIC.accel * dt, TRAFFIC.speed, Math.sqrt(2 * TRAFFIC.brake * room), room / dt);
      car.s += car.v * dt;
    });
    // Quem sai de cena volta pelo começo, se houver espaço.
    const [first] = queue;
    const last = queue.at(-1);
    if (first && last && first.s > laneLength(lane.axis) && (first === last || last.s > 14)) first.s = 0;
  }
}
