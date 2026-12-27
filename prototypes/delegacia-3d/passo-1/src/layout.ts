// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from './config.ts';
import type { Ground } from './cameraMath.ts';

const C = CONFIG.colors;
const FLOOR: number = CONFIG.floorHeight;

/** Caixa: x/z no centro, y na base. */
export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; color: string }
/** Vão de porta: [centro, largura]. */
type Gap = readonly [number, number];

export interface Person { color: string; path: readonly Ground[]; speed: number; delay: number; seated: boolean; angle: number }

const box = (x: number, z: number, w: number, d: number, h: number, color: string, y = FLOOR): Box =>
  ({ x, y, z, w, h, d, color });

/** Chão que vai de (x0, z0) a (x1, z1). */
const floor = (x0: number, z0: number, x1: number, z1: number, color: string, h: number = FLOOR) =>
  box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, color, 0);

/** Trechos sólidos de uma parede, descontando os vãos. */
function segments(from: number, to: number, gaps: readonly Gap[]): [number, number][] {
  const out: [number, number][] = [];
  let at = from;
  for (const [center, width] of [...gaps].sort((a, b) => a[0] - b[0])) {
    out.push([at, center - width / 2]);
    at = center + width / 2;
  }
  out.push([at, to]);
  return out.filter(([a, b]) => b > a);
}

function chair(x: number, z: number, facing: 'z' | 'x'): Box[] {
  const back = facing === 'z' ? box(x, z + 0.24, 0.5, 0.08, 0.9, C.chair) : box(x - 0.24, z, 0.08, 0.5, 0.9, C.chair);
  return [box(x, z, 0.5, 0.5, 0.45, C.chair), back];
}

function car(x: number, z: number): Box[] {
  return [
    box(x, z, 4.6, 1.9, 0.75, C.car, 0.25),
    box(x - 0.2, z, 2.3, 1.7, 0.6, C.line, 1),
    box(x - 0.2, z, 0.3, 1.2, 0.15, C.police, 1.6),
  ];
}

const desk = (x: number, z: number) => box(x, z, 1.6, 0.8, 0.75, C.furniture);

/** Cadeiras da recepção viradas para o balcão. */
const RECEPTION_CHAIRS = [6.2, 8.2].flatMap((z) => [1.8, 2.5, 3.2, 3.9].map((x) => ({ x, z })));

/** Toda a planta parada, em caixas. */
export function buildStation(wallHeight: number): Box[] {
  const t = CONFIG.wallThickness;
  const wallX = (z: number, x0: number, x1: number, gaps: Gap[] = []) =>
    segments(x0, x1, gaps).map(([a, b]) => box((a + b) / 2, z, b - a + t, t, wallHeight, C.wall));
  const wallZ = (x: number, z0: number, z1: number, gaps: Gap[] = []) =>
    segments(z0, z1, gaps).map(([a, b]) => box(x, (a + b) / 2, t, b - a + t, wallHeight, C.wall));
  const bars = (z: number, x0: number, x1: number) =>
    Array.from({ length: Math.round((x1 - x0) / 0.4) - 1 }, (_, i) =>
      box(x0 + 0.4 * (i + 1), z, 0.07, 0.07, Math.max(wallHeight, 0.3), C.bars));

  const westRooms = [12, 2, -8, -15, -22, -29];

  return [
    // Terreno
    floor(-150, -150, 150, 150, C.asphalt, 0.01),
    floor(-14, 12, 19, 19.5, C.sidewalk, 0.03),
    floor(-13, 13, 2.5, 16.5, C.grass, 0.12),
    floor(7.5, 13, 18, 16.5, C.grass, 0.12),
    ...Array.from({ length: 14 }, (_, i) => floor(-30 + i * 5, 24, -27.5 + i * 5, 24.25, C.line, 0.03)),

    // Pisos
    floor(0, 0, 12, 12, C.floor), // recepção 12 x 12
    floor(-4, -29, 0, 12, C.corridor),
    floor(-12, -29, -4, 12, C.floor), // salas a oeste
    floor(0, -4, 16, 0, C.corridor), // corredor das celas
    floor(0, -9, 16, -4, C.cellFloor),
    floor(0, -16, 8, -9, C.cellFloor), // interrogatório
    floor(12, 0, 18, 12, C.floor), // fichamento e sala de apoio

    // Paredes
    ...wallX(12, -12, 18, [[5, 2.6]]),
    ...wallX(0, 0, 18),
    ...wallX(6, 12, 18),
    ...wallZ(12, 0, 12, [[3, 1.4], [9, 1.4]]),
    ...wallZ(18, 0, 12),
    ...wallZ(0, -29, 12, [[2.5, 1.6], [-2, 2], [-12, 1.4]]),
    ...wallZ(-4, -29, 12, [[7, 1.4], [-3, 1.4], [-11, 1.4], [-18, 1.4], [-25, 1.4]]),
    ...wallZ(-12, -29, 12),
    ...westRooms.slice(1, -1).flatMap((z) => wallX(z, -12, -4)),
    ...wallX(-29, -12, 0),
    ...wallX(-9, 0, 16),
    ...wallZ(16, -9, 0),
    ...[4, 8, 12].flatMap((x) => wallZ(x, -9, -4)),
    ...wallX(-16, 0, 8),
    ...wallZ(8, -16, -9),
    ...[0, 4, 8, 12].flatMap((x) => bars(-4, x, x + 4)),

    // Recepção: balcão em L, cadeiras e fila
    box(8, 3.4, 6, 0.8, 1.1, C.counter),
    box(5.4, 2, 0.8, 2, 1.1, C.counter),
    ...RECEPTION_CHAIRS.flatMap(({ x, z }) => chair(x, z, 'z')),
    ...[5.4, 6.1, 6.8, 7.5].flatMap((z) => chair(0.5, z, 'x')),
    ...[5, 6.4, 7.8].map((z) => box(7.1, z, 0.1, 0.1, 0.95, C.bars)),
    box(7.1, 6.4, 0.05, 2.8, 0.06, C.bars, 0.85),

    // Móveis das outras salas
    ...[0, 4, 8, 12].map((x) => box(x + 1, -7.4, 1, 2.2, 0.5, C.furniture)),
    box(4, -12.5, 2.4, 1.2, 0.75, C.furniture),
    desk(16, 2), desk(15.5, 9),
    desk(-9, 8), desk(-9, 4.5),
    desk(-10, 0), desk(-7, 0), desk(-10, -4), desk(-7, -4),
    box(-11.4, -11.5, 0.6, 5, 1.8, C.furniture), box(-8, -14.4, 5, 0.6, 1.8, C.furniture),
    box(-8, -18.5, 2.4, 1.1, 0.75, C.furniture),
    box(-8, -25, 1.8, 1.2, 0.75, C.furniture), box(-8, -28.4, 6, 0.7, 0.9, C.furniture),

    // Pátio
    ...[-6.5, -3, 0.5, 4, 7.5, 11, 14.5].map((z) => floor(20, z - 0.06, 26, z + 0.06, C.line, 0.03)),
    ...[-1.25, 2.25, 9.25, 12.75].flatMap((z) => car(23, z)),
    box(23.5, -9, 9, 2.5, 2.6, C.bus, 0.35),
  ];
}

const still = (color: string, x: number, z: number, angle = 0, seated = false): Person =>
  ({ color, path: [{ x, z }], speed: 0, delay: 0, seated, angle });
const walker = (color: string, points: [number, number][], delay = 0, speed = 1.2): Person =>
  ({ color, path: points.map(([x, z]) => ({ x, z })), speed, delay, seated: false, angle: 0 });

const NORTH = Math.PI;

export const PEOPLE: readonly Person[] = [
  // Balcão e fila
  still(C.police, 7, 2.3), still(C.staff, 9.4, 2.3),
  still(C.civilC, 7.8, 4.5, NORTH), still(C.civilB, 9.4, 4.5, NORTH),
  still(C.civilA, 7.8, 5.7, NORTH), still(C.civilB, 7.8, 6.9, NORTH),
  // Sentados
  ...[0, 1, 3, 5, 6].map((i) => still(
    [C.civilA, C.civilB, C.civilC][i % 3], RECEPTION_CHAIRS[i].x, RECEPTION_CHAIRS[i].z, NORTH, true)),
  // Entrando e saindo
  walker(C.civilA, [[-6, 18], [5.4, 18], [5.4, 9.8], [9.4, 9], [9.4, 6]]),
  walker(C.civilC, [[14, 18.4], [4.6, 18.4], [4.6, 10.4], [1.2, 10.4]], 12),
  walker(C.police, [[4.8, 14.5], [4.8, 10.8], [6, 5], [4.4, 4.5], [1, 2.5], [-1.4, 2.5], [-1.4, -16]], 6),
  // Escolta: policial, preso, policial
  walker(C.police, [[-2.4, 10], [-2.4, -2], [13, -2]], 2.2),
  walker(C.prisoner, [[-2.4, 10], [-2.4, -2], [13, -2]], 1.1),
  walker(C.police, [[-2.4, 10], [-2.4, -2], [13, -2]], 0),
  walker(C.staff, [[-1, -27], [-1, 9]], 15),
  walker(C.police, [[1, -3.1], [15, -3.1]], 4, 0.9),
  // Celas, interrogatório, fichamento, salas
  still(C.prisoner, 2.6, -6.5), still(C.prisoner, 6.8, -7), still(C.prisoner, 10.4, -6),
  still(C.prisoner, 4, -13.7), still(C.staff, 4, -11.3, NORTH),
  still(C.police, 14, 3.6, 2.4), still(C.prisoner, 16.6, 0.9),
  still(C.staff, -10, 1), still(C.staff, -7, -5), still(C.staff, -9, 7.1),
  still(C.staff, -8, -19.7), still(C.police, 21, 6),
];
