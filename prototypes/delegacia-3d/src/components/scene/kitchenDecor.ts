// PROTOTYPE - NOT FOR PRODUCTION
/** Peças da Cozinha. Estações: x = 0 no centro, z = 0 na face da parede do fundo, frente para +z. */
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { plant, trashBin, wallClock } from './props.ts';
import { fillWest, type WestItem } from './slotDecor.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const EAST = Math.PI / 2;
const [WOOD, WOOD_DARK, STEEL, STEEL_DARK, DARK, WHITE, RED, CREAM] = ['#9a6643', '#6b4630', '#aeb6be', '#7d8790', '#2a3038', '#f1f3f4', '#c0392b', '#efe6d6'];
const MUGS = ['#c0483b', '#3f6fa5', '#e0a63a', '#4f8f6a', '#efe6d6'];
const FOOD = ['#c0483b', '#e0a63a', '#4f8f6a', '#3f6fa5', '#d98246', '#b9c46a'];

/** Cadeiras em volta da mesa, na ordem em que são liberadas: x, z e para onde olha quem senta. */
export const KITCHEN_CHAIRS = [[-0.95, 2.1, Math.PI / 2], [0.95, 2.1, -Math.PI / 2], [0, 1.15, 0], [0, 3.05, Math.PI]] as const;
const TABLE_Z = 2.1;

const mug = (k: PropKit, x: number, y: number, z: number, color: string) => {
  k.tube(x, y, z, 0.045, 0.04, 0.09, color);
  k.box(x + 0.055, y + 0.02, z, 0.03, 0.05, 0.015, color);
};

/** Armário baixo com portas e puxadores. */
function cabinet(k: PropKit, w: number, doors: number, color = '#e9dfcd') {
  k.box(0, 0, -0.02, w - 0.06, 0.1, 0.52, DARK);
  k.box(0, 0.1, 0, w, 0.76, 0.6, color);
  const each = w / doors;
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * each;
    k.box(x, 0.14, 0.305, each - 0.05, 0.5, 0.025, '#f7f0e3');
    k.box(x, 0.67, 0.305, each - 0.05, 0.16, 0.025, '#f7f0e3');
    k.box(x + (i % 2 ? -1 : 1) * (each / 2 - 0.09), 0.44, 0.33, 0.03, 0.14, 0.03, STEEL_DARK);
    k.box(x, 0.74, 0.33, 0.14, 0.03, 0.03, STEEL_DARK);
  }
}

/** Cafeteira com jarra. As de nível maior são de expresso, em aço. */
function coffeeMaker(k: PropKit, espresso: boolean) {
  const body = espresso ? STEEL : DARK;
  k.box(0, 0, 0, 0.4, 0.05, 0.36, espresso ? STEEL_DARK : DARK);
  k.box(0, 0.05, -0.11, 0.38, 0.36, 0.14, body);
  k.box(0, 0.32, 0.02, 0.4, 0.12, 0.34, body);
  k.box(0.1, 0.36, 0.195, 0.07, 0.04, 0.02, '#55d67c');
  k.box(-0.08, 0.36, 0.195, 0.13, 0.04, 0.02, espresso ? '#6fc3ff' : RED);
  if (espresso) for (const x of [-0.09, 0.09]) { k.tube(x, 0.25, 0.08, 0.035, 0.03, 0.07, DARK, 6); mug(k, x, 0.05, 0.08, WHITE); }
  else { k.tube(0, 0.05, 0.07, 0.085, 0.11, 0.18, '#5a2f1b', 8); k.tube(0, 0.23, 0.07, 0.09, 0.085, 0.03, WHITE, 8); k.box(0.13, 0.09, 0.07, 0.04, 0.12, 0.03, DARK); }
}

function fridge(k: PropKit) {
  k.box(0, 0, 0, 0.58, 0.06, 0.54, DARK);
  k.box(0, 0.06, 0, 0.6, 1.62, 0.58, '#dfe5e9');
  k.box(0, 0.09, 0.3, 0.56, 1, 0.04, WHITE);
  k.box(0, 1.12, 0.3, 0.56, 0.53, 0.04, WHITE);
  k.box(-0.22, 0.68, 0.335, 0.035, 0.34, 0.035, STEEL_DARK);
  k.box(-0.22, 1.17, 0.335, 0.035, 0.24, 0.035, STEEL_DARK);
  // Bilhetes e ímãs
  k.box(0.08, 1.3, 0.325, 0.15, 0.19, 0.01, '#f5dc6b');
  k.box(0.08, 1.47, 0.332, 0.04, 0.04, 0.015, RED);
  k.box(0.13, 0.86, 0.325, 0.12, 0.15, 0.01, '#a9d3ee');
  k.box(0.04, 0.98, 0.332, 0.04, 0.04, 0.015, '#4f8f6a');
}

/** Despensa aberta com latas, caixas e potes. */
function larder(k: PropKit, seed: number) {
  k.box(0, 0, -0.26, 0.6, 1.68, 0.04, WOOD_DARK);
  for (const x of [-0.29, 0.29]) k.box(x, 0, 0, 0.04, 1.68, 0.54, WOOD);
  for (let r = 0; r < 5; r++) k.box(0, 0.04 + r * 0.4, 0, 0.58, 0.04, 0.54, WOOD);
  for (let r = 0; r < 4; r++) {
    const y = 0.08 + r * 0.4;
    for (let i = 0; i < 3; i++) {
      const [x, color] = [-0.17 + i * 0.17, FOOD[(i * 2 + r + seed) % 6]];
      if ((r + seed) % 2) { k.tube(x, y, 0.13, 0.065, 0.065, 0.17, color); k.tube(x, y + 0.17, 0.13, 0.067, 0.067, 0.02, STEEL); k.tube(x, y, -0.05, 0.065, 0.065, 0.17, color); }
      else { k.box(x, y, 0.08, 0.13, 0.24 - (i % 2) * 0.05, 0.2, color); k.box(x, y + 0.07, 0.185, 0.09, 0.07, 0.01, CREAM); }
    }
  }
}

function kitchenChair(k: PropKit) {
  k.box(0, 0.38, 0, 0.44, 0.05, 0.44, WOOD);
  k.box(0, 0.43, 0, 0.38, 0.025, 0.38, RED);
  for (const x of [-0.19, 0.19]) { k.box(x, 0, 0.19, 0.045, 0.38, 0.045, WOOD_DARK); k.box(x, 0, -0.2, 0.045, 0.88, 0.045, WOOD_DARK); }
  for (const y of [0.58, 0.76]) k.box(0, y, -0.2, 0.36, 0.09, 0.03, WOOD);
}

function stove(k: PropKit) {
  k.box(0, 0, 0, 0.7, 0.86, 0.58, STEEL);
  k.box(0, 0.16, 0.295, 0.58, 0.42, 0.02, DARK);
  k.box(0, 0.24, 0.306, 0.44, 0.24, 0.01, '#e08a3c');
  k.box(0, 0.61, 0.325, 0.54, 0.03, 0.03, WHITE);
  for (let i = 0; i < 4; i++) k.disc(-0.24 + i * 0.16, 0.74, 0.3, 0.035, 0.04, DARK, 8);
  k.box(0, 0.86, 0, 0.7, 0.02, 0.58, DARK);
  for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.14]) k.tube(x, 0.88, z, 0.1, 0.1, 0.02, STEEL_DARK);
  k.tube(-0.17, 0.9, 0.14, 0.13, 0.12, 0.17, RED, 10);
  k.tube(-0.17, 1.07, 0.14, 0.05, 0.135, 0.04, '#d9574a', 10);
  k.tube(0.17, 0.9, -0.13, 0.14, 0.11, 0.05, '#39434f', 10);
  k.box(0.17, 0.92, 0.08, 0.035, 0.025, 0.3, WOOD_DARK);
}

/** Pia com torneira, escorredor e pratos. */
function sink(k: PropKit) {
  cabinet(k, 1.1, 2);
  k.box(0, 0.86, 0, 1.14, 0.05, 0.64, STEEL);
  k.box(-0.24, 0.9, 0.04, 0.46, 0.015, 0.36, STEEL_DARK);
  k.box(-0.24, 0.905, 0.04, 0.38, 0.015, 0.28, '#59636e');
  k.box(-0.24, 0.91, -0.2, 0.05, 0.24, 0.05, WHITE);
  k.box(-0.24, 1.12, -0.11, 0.04, 0.04, 0.2, WHITE);
  k.box(0.3, 0.91, 0, 0.4, 0.03, 0.38, WHITE);
  for (let i = 0; i < 4; i++) k.disc(0.3, 1.04, -0.12 + i * 0.08, 0.12, 0.02, i % 2 ? '#a9d3ee' : WHITE, 12);
  k.tube(0.03, 0.91, -0.2, 0.035, 0.045, 0.16, '#4fbf8f', 6);
}

/** Móveis que mudam com o nível do equipamento. */
export const KITCHEN_STATIONS = {
  coffee(k: PropKit, level: number) {
    k.at(0, 0, 0.34, 0, () => cabinet(k, 1.8, 4));
    k.box(0, 0.86, 0.35, 1.86, 0.06, 0.68, '#c99663');
    // Azulejo e prateleira de canecas
    k.box(0, 0.92, 0.01, 1.84, 0.4, 0.02, '#f7f3ea');
    for (let i = 1; i < 8; i++) k.box(-0.92 + i * 0.23, 0.92, 0.021, 0.012, 0.4, 0.004, '#d9d0bf');
    k.box(0, 1.11, 0.021, 1.84, 0.012, 0.004, '#d9d0bf');
    k.box(0, 1.46, 0.13, 1.7, 0.04, 0.24, WOOD);
    for (const x of [-0.7, 0.7]) k.box(x, 1.34, 0.08, 0.04, 0.12, 0.14, WOOD_DARK);
    for (let i = 0; i < 6; i++) mug(k, -0.72 + i * 0.2, 1.5, 0.14, MUGS[i % 5]);
    for (const [i, x] of [0.52, 0.72].entries()) { k.tube(x, 1.5, 0.13, 0.075, 0.075, 0.18, i ? '#e0a63a' : '#5a2f1b'); k.tube(x, 1.68, 0.13, 0.08, 0.08, 0.03, WOOD); }
    for (let i = 0; i < level; i++) k.at((i - (level - 1) / 2) * 0.52, 0.92, 0.3, 0, () => coffeeMaker(k, i > 0));
    k.box(0.82, 0.92, 0.42, 0.14, 0.09, 0.2, '#e9d9b8');
    mug(k, -0.82, 0.92, 0.5, MUGS[1]);
  },
  pantry(k: PropKit, level: number) {
    for (let i = 0; i < level; i++) k.at((i - (level - 1) / 2) * 0.64, 0, 0.32, 0, () => (i === 0 ? fridge(k) : larder(k, i)));
  },
  tables(k: PropKit, level: number) {
    // Cardápio do dia, embaixo da placa
    k.box(0, 0.72, 0.02, 1.05, 0.62, 0.04, WOOD);
    k.box(0, 0.77, 0.03, 0.95, 0.52, 0.04, '#2f4a3c');
    k.box(-0.05, 1.19, 0.055, 0.4, 0.04, 0.006, '#f0c34a');
    [0.62, 0.5, 0.56, 0.4].forEach((w, i) => k.box(-0.36 + w / 2 - 0.03, 1.1 - i * 0.085, 0.055, w, 0.025, 0.006, WHITE));
    for (let i = 0; i < 4; i++) k.box(0.36, 1.1 - i * 0.085, 0.055, 0.1, 0.025, 0.006, '#a9d3ee');
    k.tube(0, 0, TABLE_Z, 1.32, 1.32, 0.012, '#a8483c', 24);
    k.tube(0, 0.004, TABLE_Z, 1.2, 1.2, 0.012, CREAM, 24);
    k.tube(0, 0.008, TABLE_Z, 1.08, 1.08, 0.012, '#c4604f', 24);
    k.tube(0, 0.02, TABLE_Z, 0.09, 0.32, 0.07, WOOD_DARK, 8);
    k.tube(0, 0.05, TABLE_Z, 0.06, 0.06, 0.65, WOOD_DARK, 8);
    k.tube(0, 0.7, TABLE_Z, 0.62, 0.6, 0.06, '#d9b98d', 16);
    KITCHEN_CHAIRS.slice(0, level + 1).forEach(([x, z, angle], i) => {
      k.at(x, 0, z, angle, () => kitchenChair(k));
      k.at(0, 0.76, TABLE_Z, angle, () => {
        k.tube(0, 0, -0.42, 0.13, 0.1, 0.02, WHITE, 12);
        k.tube(0, 0.02, -0.42, 0.07, 0.085, 0.04, ['#d98246', '#8a5a3c', '#b9c46a', '#e0a63a'][i], 7);
        mug(k, 0.2, 0, -0.36, MUGS[i]);
      });
    });
    // Fruteira
    k.tube(0, 0.76, TABLE_Z, 0.15, 0.08, 0.07, WOOD, 10);
    for (const [x, z, color] of [[-0.05, 0.03, RED], [0.06, 0.02, '#e0a63a'], [0, -0.06, '#7fae4a']] as const) k.tube(x, 0.81, TABLE_Z + z, 0.035, 0.05, 0.08, color, 7);
  },
};

export const KITCHEN_SIGN = { text: 'COZINHA', w: 1.5, h: 0.42 };

/** O que fica fixo na sala, na ordem de importância: em um espaço pequeno, entra só o que couber. */
const FIXED: readonly WestItem[] = [
  { w: 0.8, draw: stove }, { w: 1.2, draw: sink }, { w: 0.5, draw: trashBin }, { w: 0.75, draw: (k) => plant(k, 0.95) },
];

export function kitchenDecor(zone: ZoneConfig) {
  const k = propKit();
  const { xStart: X, zStart: N } = zone.bounds;
  fillWest(k, zone, FIXED, 1.05);
  if (zone.walls.includes('west')) k.at(X + FACE, Y + 1.55, N + 1.5, EAST, () => wallClock(k));
  return k.build();
}
