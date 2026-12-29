// PROTOTYPE - NOT FOR PRODUCTION
/** Peças da Academia. Estações com até 1,92 m: no menor espaço, as três dividem 5,8 m de parede. */
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { plant, wallClock, waterCooler } from './props.ts';
import { fillWest, type WestItem } from './slotDecor.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const PAPER = '#f6f3ea';
const RED = '#c0392b';
const GOLD = '#f0c34a';
const BLUE = '#2f5f95';
const WOOD = '#9a6643';
const PLATES = [RED, BLUE, GOLD];

const DECK = 0.17;
const STEP = { treadmill: 0.62, bag: 0.62 };
/** Onde treina a pessoa `i` de cada aparelho, a partir do centro da estação e da parede; `y` = altura do piso dela. */
export const TRAINING_SPOTS = {
  treadmill: (i: number, level: number) => ({ x: (i % level - (level - 1) / 2) * STEP.treadmill, y: DECK, z: 1.15 }),
  punching_bag: (i: number, level: number) => ({ x: (i % level - (level - 1) / 2) * STEP.bag, y: 0.03, z: 1.75 }),
  weights: (i: number) => ({ x: i * 0.7, y: 0.03, z: 2.4 }),
};

/** Tapete de borracha com borda. */
const mat = (k: PropKit, d: number, color: string) => { k.box(0, 0, 0.1 + d / 2, 1.9, 0.012, d, DARK); k.box(0, 0.003, 0.1 + d / 2, 1.8, 0.012, d - 0.1, color); };

/** Espelho da parede, em três folhas. */
function mirror(k: PropKit) {
  k.box(0, 0.86, 0.02, 1.84, 0.98, 0.04, STEEL);
  for (const x of [-0.6, 0, 0.6]) {
    k.box(x, 0.89, 0.03, 0.57, 0.92, 0.04, '#a9cbdb');
    for (let r = 0; r < 8; r++) k.box(x - 0.14 + r * 0.03, 0.89 + r * 0.115, 0.034, 0.09, 0.115, 0.04, '#cfe5ef');
  }
}

/** Halter curto, deitado de frente para +z. */
function dumbbell(k: PropKit, r: number, color: string) {
  for (const z of [-0.08, 0.08]) k.disc(0, r, z, r, 0.07, color, 8);
  k.disc(0, r, 0, 0.018, 0.16, STEEL, 6);
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const GYM_STATIONS = {
  /** Cada nível traz mais uma esteira. */
  treadmill: (k: PropKit, n: number) => {
    mat(k, 2.1, '#59636e');
    mirror(k);
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * STEP.treadmill, 0, 0, 0, () => {
      k.box(0, 0.02, 1.2, 0.54, DECK - 0.03, 1.5, DARK);
      k.box(0, 0.1, 1.2, 0.4, DECK - 0.1, 1.44, '#4a525c');
      for (let s = 0; s < 6; s++) k.box(0, DECK, 0.62 + s * 0.23, 0.38, 0.003, 0.02, '#69737e');
      for (const x of [-0.235, 0.235]) {
        k.box(x, 0.05, 1.2, 0.06, DECK - 0.03, 1.5, STEEL);
        k.box(x, DECK, 0.52, 0.045, 0.85, 0.06, STEEL_DARK);
        k.box(x, 0.88, 0.75, 0.045, 0.045, 0.48, DARK);
      }
      k.at(0, 0.98, 0.5, 0, () => { k.box(0, 0, 0, 0.5, 0.26, 0.06, DARK); k.box(0, 0.08, 0.032, 0.32, 0.14, 0.01, '#6fe3b0'); k.box(-0.08, 0.025, 0.032, 0.12, 0.035, 0.01, '#55d67c'); k.box(0.08, 0.025, 0.032, 0.12, 0.035, 0.01, RED); }, -0.25);
    });
  },
  /** Cada nível põe mais uma anilha de cada lado e mais uma fila de halteres. */
  weights: (k: PropKit, n: number) => {
    mat(k, 2.1, '#6b7683');
    // Estante de halteres na parede
    for (const x of [-0.88, 0.88]) k.box(x, 0, 0.2, 0.06, 1, 0.34, DARK);
    for (let r = 0; r < 3; r++) {
      const y = 0.16 + r * 0.32;
      k.box(0, y, 0.2, 1.76, 0.03, 0.32, STEEL_DARK);
      if (r < n) for (let i = 0; i < 6; i++) k.at(-0.7 + i * 0.28, y + 0.03, 0.22, 0, () => dumbbell(k, 0.055 + (i % 3) * 0.015, [DARK, BLUE, RED][r]));
    }
    // Banco de supino com a barra
    k.box(0, 0.36, 1.5, 0.34, 0.09, 1.15, RED);
    k.box(0, 0.45, 1.05, 0.3, 0.03, 0.22, '#d94a3a');
    k.box(0, 0.06, 1.5, 0.08, 0.3, 1, STEEL_DARK);
    for (const z of [1.02, 1.98]) k.box(0, 0.012, z, 0.5, 0.05, 0.08, DARK);
    for (const x of [-0.42, 0.42]) { k.box(x, 0.012, 0.9, 0.08, 0.06, 0.5, DARK); k.box(x, 0.07, 0.86, 0.07, 0.95, 0.07, STEEL_DARK); k.box(x, 0.92, 0.94, 0.07, 0.04, 0.12, GOLD); }
    k.at(0, 0.99, 0.95, EAST, () => {
      k.disc(0, 0, 0, 0.022, 1.86, STEEL, 8);
      for (const side of [-1, 1]) for (let i = 0; i < n; i++) k.disc(0, 0, side * (0.58 + i * 0.09), 0.25 - i * 0.045, 0.07, PLATES[i], 14);
    });
  },
  /** Cada nível pendura mais um saco. */
  punching_bag: (k: PropKit, n: number) => {
    mat(k, 2.4, '#3a6ea5');
    for (const x of [-0.91, 0.91]) { k.box(x, 0, 1.1, 0.08, 1.92, 0.08, DARK); k.box(x, 0, 0.9, 0.1, 0.06, 1.2, DARK); }
    k.box(0, 1.86, 1.1, 1.92, 0.08, 0.1, DARK);
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * STEP.bag, 0, 1.1, 0, () => {
      for (const x of [-0.07, 0.07]) k.box(x, 1.62, 0, 0.02, 0.25, 0.02, STEEL);
      k.tube(0, 1.58, 0, 0.13, 0.17, 0.06, DARK, 10);
      k.tube(0, 0.66, 0, 0.17, 0.17, 0.92, i % 2 ? BLUE : RED, 10);
      k.tube(0, 1.18, 0, 0.175, 0.175, 0.1, PAPER, 10);
      k.tube(0, 0.6, 0, 0.17, 0.14, 0.06, DARK, 10);
    });
    // Luvas penduradas na parede
    k.box(0, 1.32, 0.03, 1.3, 0.07, 0.05, WOOD);
    for (let i = 0; i < n; i++) for (const g of [-0.08, 0.08]) {
      const x = (i - 1) * 0.42 + g;
      k.box(x, 1.2, 0.07, 0.07, 0.12, 0.05, PAPER);
      k.tube(x, 1.03, 0.09, 0.055, 0.075, 0.17, i % 2 ? BLUE : RED, 8);
    }
  },
};

export const GYM_SIGN = { text: 'ACADEMIA', w: 1.6, h: 0.36 };

/** Banco com toalhas, garrafa e mochila embaixo. */
function towelBench(k: PropKit) {
  k.box(0, 0.38, 0, 1.15, 0.06, 0.4, WOOD);
  for (const x of [-0.48, 0.48]) k.box(x, 0, 0, 0.06, 0.38, 0.36, STEEL_DARK);
  for (let i = 0; i < 3; i++) k.box(-0.32, 0.44 + i * 0.06, 0, 0.32, 0.055, 0.26, [PAPER, '#8fb8d8', PAPER][i]);
  k.tube(0.08, 0.44, 0.02, 0.035, 0.045, 0.2, '#55b3e0', 8);
  k.tube(0.08, 0.64, 0.02, 0.02, 0.03, 0.04, DARK, 8);
  k.box(0.24, 0, 0, 0.44, 0.24, 0.26, BLUE);
  k.box(0.24, 0.24, 0, 0.2, 0.05, 0.03, DARK);
  k.box(0.24, 0.08, 0.135, 0.2, 0.08, 0.01, GOLD);
}

/** Suporte com bolas de exercício. */
function ballRack(k: PropKit) {
  for (const x of [-0.42, 0.42]) k.box(x, 0, 0, 0.05, 1.1, 0.36, STEEL_DARK);
  for (let r = 0; r < 3; r++) {
    k.box(0, 0.08 + r * 0.36, 0, 0.84, 0.03, 0.34, STEEL);
    for (let i = 0; i < 3; i++) {
      const [x, y, color] = [(i - 1) * 0.27, 0.11 + r * 0.36, ['#e0a63a', '#4f8f6a', '#c0483b', '#3f6fa5'][(i + r) % 4]];
      k.tube(x, y, 0, 0.12, 0.07, 0.07, color, 9);
      k.tube(x, y + 0.07, 0, 0.12, 0.12, 0.06, color, 9);
      k.tube(x, y + 0.13, 0, 0.06, 0.12, 0.07, color, 9);
    }
  }
}

const FIXED: readonly WestItem[] = [{ w: 1.25, draw: towelBench }, { w: 0.55, draw: waterCooler }, { w: 0.95, draw: ballRack }, { w: 0.7, draw: (k) => plant(k, 0.9) }];

/** Cartaz com um halter. */
function poster(k: PropKit) {
  k.box(0, -0.36, 0.015, 0.56, 0.72, 0.03, DARK);
  k.box(0, -0.33, 0.02, 0.5, 0.66, 0.03, GOLD);
  k.box(0, 0.03, 0.038, 0.32, 0.04, 0.01, DARK);
  for (const x of [-0.15, 0.15]) { k.box(x, -0.04, 0.038, 0.06, 0.18, 0.012, DARK); k.box(x * 1.35, 0, 0.038, 0.04, 0.1, 0.012, DARK); }
  for (const [y, w] of [[-0.18, 0.38], [-0.26, 0.26]]) k.box(0, y, 0.038, w, 0.04, 0.01, RED);
}

/** O que a sala tem em qualquer nível: banco, bebedouro, bolas, planta, relógio e cartaz. */
export function gymDecor(zone: ZoneConfig) {
  const k = propKit();
  const { xStart: X, zStart: N } = zone.bounds;
  // A primeira estação chega perto da parede oeste: a faixa só fica livre depois dela.
  fillWest(k, zone, FIXED, 2.35);
  if (zone.walls.includes('west')) {
    k.at(X + FACE, Y + 1.45, N + 0.6, EAST, () => wallClock(k));
    k.at(X + FACE, Y + 1.4, N + 1.35, EAST, () => poster(k));
  }
  return k.build();
}
