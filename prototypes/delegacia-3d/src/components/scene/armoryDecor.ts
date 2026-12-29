// PROTOTYPE - NOT FOR PRODUCTION
/** Peças do Arsenal. Estações com até 1,44 m: no menor espaço, as quatro dividem 5,8 m de parede. */
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { deskLamp, plant, wallClock } from './props.ts';
import { fillWest, type WestItem } from './slotDecor.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const GUN = '#3a434e';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const PAPER = '#f6f3ea';
const WOOD = '#9a6643';
const GOLD = '#f0c34a';
const BLUE = '#2f5f95';
const OLIVE = '#5f7350';

/** Arma longa deitada na parede, com o cano para +x. */
function longGun(k: PropKit, stock: string, scope: boolean) {
  k.taper(-0.4, -0.06, 0, [0.22, 0.05], [0.2, 0.05], 0.12, stock);
  k.box(-0.14, -0.03, 0, 0.36, 0.09, 0.055, GUN);
  k.box(0.13, -0.015, 0, 0.24, 0.06, 0.06, stock);
  k.box(0.32, 0, 0, 0.32, 0.028, 0.03, GUN);
  k.box(-0.05, -0.15, 0, 0.07, 0.13, 0.045, GUN);
  k.box(-0.24, -0.12, 0, 0.05, 0.1, 0.04, GUN);
  if (scope) k.box(-0.12, 0.08, 0, 0.2, 0.045, 0.045, DARK);
}

/** Colete com placa e bolsos, pendurado. */
function vest(k: PropKit, color: string) {
  k.box(0, 0, 0, 0.32, 0.38, 0.13, color);
  for (const x of [-0.1, 0.1]) k.box(x, 0.38, 0, 0.08, 0.08, 0.12, color);
  k.box(0, 0.24, 0.07, 0.22, 0.07, 0.01, PAPER);
  for (const x of [-0.095, 0, 0.095]) k.box(x, 0.05, 0.075, 0.08, 0.12, 0.03, DARK);
}

function helmet(k: PropKit) {
  k.tube(0, 0, 0, 0.14, 0.16, 0.1, DARK, 10);
  k.tube(0, 0.1, 0, 0.07, 0.14, 0.06, DARK, 10);
  k.box(0, 0.01, 0.13, 0.22, 0.07, 0.05, '#8fc6ea');
}

function ammoBox(k: PropKit, color = OLIVE) {
  k.box(0, 0, 0, 0.28, 0.16, 0.18, color);
  k.box(0, 0.16, 0, 0.3, 0.03, 0.2, '#6f8560');
  k.box(0, 0.19, 0, 0.12, 0.03, 0.03, DARK);
  k.box(0, 0.05, 0.092, 0.16, 0.06, 0.01, GOLD);
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const ARMORY_STATIONS = {
  /** Cada nível pendura mais uma arma no painel. */
  workbench: (k: PropKit, n: number) => {
    // Painel furado
    k.box(0, 0.98, 0.02, 1.4, 0.9, 0.04, '#c99663');
    k.box(0, 1.01, 0.03, 1.34, 0.84, 0.04, '#e0d3bd');
    for (let i = 0; i < n; i++) k.at(0.02, 1.72 - i * 0.24, 0.09, 0, () => longGun(k, i === 1 ? DARK : '#8a5a3c', i > 0));
    // Ferramentas onde falta arma
    if (n < 3) for (const [x, color] of [[-0.4, '#c0392b'], [-0.2, '#3f6fa5']] as const) { k.box(x, 1.1, 0.07, 0.035, 0.2, 0.03, STEEL_DARK); k.box(x, 1.1, 0.075, 0.05, 0.1, 0.04, color); }
    // Bancada com gavetas
    for (const x of [-0.5, 0.5]) {
      k.box(x, 0, 0.45, 0.38, 0.78, 0.7, '#59636e');
      for (let r = 0; r < 3; r++) { k.box(x, 0.06 + r * 0.24, 0.805, 0.32, 0.21, 0.02, '#6d7885'); k.box(x, 0.17 + r * 0.24, 0.82, 0.14, 0.025, 0.02, STEEL); }
    }
    k.box(0, 0.2, 0.4, 0.64, 0.04, 0.56, STEEL_DARK);
    k.at(0, 0.24, 0.45, 0, () => ammoBox(k));
    k.box(0, 0.78, 0.46, 1.44, 0.07, 0.8, WOOD);
    // Pano de limpeza com uma pistola desmontada
    k.box(-0.05, 0.85, 0.58, 0.66, 0.01, 0.42, '#2f6f5a');
    k.box(-0.15, 0.86, 0.5, 0.3, 0.04, 0.07, GUN);
    k.box(-0.24, 0.86, 0.58, 0.07, 0.035, 0.15, GUN);
    k.box(0.14, 0.86, 0.5, 0.2, 0.03, 0.03, STEEL);
    k.box(0.02, 0.86, 0.68, 0.16, 0.03, 0.05, DARK);
    for (let i = 0; i < 4; i++) k.tube(0.14 + i * 0.045, 0.86, 0.68, 0.012, 0.015, 0.06, GOLD, 6);
    // Torno de bancada e óleo
    k.box(0.55, 0.85, 0.62, 0.14, 0.05, 0.2, BLUE);
    for (const z of [0.55, 0.69]) k.box(0.55, 0.9, z, 0.16, 0.11, 0.05, '#3a70ad');
    k.disc(0.55, 0.94, 0.78, 0.05, 0.03, STEEL, 8);
    k.tube(0.36, 0.85, 0.3, 0.035, 0.045, 0.14, GOLD, 8);
    k.at(-0.58, 0.85, 0.34, Math.PI + 0.5, () => deskLamp(k));
  },
  /** Cada nível traz mais um cofre, com caixas de munição em cima. */
  ammo_safe: (k: PropKit, n: number) => {
    for (let i = 0; i < 3; i++) k.at((i - 1) * 0.48, 0, 0.36, 0, () => {
      if (i >= n) { k.box(0, 0, 0, 0.42, 0.012, 0.5, GOLD); k.box(0, 0.003, 0, 0.34, 0.012, 0.42, '#8b857c'); return; }
      k.box(0, 0, 0, 0.45, 0.9, 0.52, '#4a5a4a');
      k.box(0, 0.05, 0.26, 0.39, 0.8, 0.03, '#64785f');
      k.disc(-0.02, 0.44, 0.29, 0.085, 0.03, STEEL_DARK, 12);
      for (const [w, h] of [[0.2, 0.028], [0.028, 0.2]]) k.box(-0.02, 0.44 - h / 2, 0.3, w, h, 0.025, STEEL);
      k.disc(-0.02, 0.44, 0.315, 0.028, 0.03, GOLD, 8);
      k.box(0, 0.66, 0.28, 0.2, 0.1, 0.01, GOLD);
      k.box(0, 0.7, 0.287, 0.13, 0.025, 0.006, DARK);
      k.at(0, 0.9, 0, i % 2 ? 0.2 : -0.1, () => ammoBox(k));
    });
  },
  /** Armário aberto: cada nível traz mais um conjunto de capacete, colete e botas. */
  vests: (k: PropKit, n: number) => {
    k.box(0, 0, 0.03, 1.4, 1.75, 0.06, '#59636e');
    for (let i = 0; i <= 3; i++) k.box(-0.68 + i * 0.4533, 0, 0.27, 0.04, 1.75, 0.5, '#6d7885');
    for (const y of [0, 0.42, 1.28, 1.72]) k.box(0, y, 0.27, 1.4, 0.04, 0.5, y ? STEEL : '#59636e');
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.4533;
      k.box(x, 1.17, 0.27, 0.4, 0.025, 0.025, STEEL_DARK);
      k.box(x, 1.29, 0.525, 0.16, 0.04, 0.01, i < n ? GOLD : '#dfe4e8');
      if (i >= n) continue;
      k.at(x, 1.32, 0.27, 0, () => helmet(k));
      k.at(x, 0.72, 0.29, 0, () => vest(k, [BLUE, DARK, OLIVE][i]));
      for (const f of [-0.08, 0.08]) { k.box(x + f, 0.04, 0.3, 0.1, 0.07, 0.24, DARK); k.box(x + f, 0.1, 0.24, 0.09, 0.14, 0.11, DARK); }
    }
  },
  /** Cada nível traz mais uma tela de projeto. */
  research: (k: PropKit, n: number) => {
    // Planta técnica de um colete
    k.box(0, 1.33, 0.02, 1.3, 0.55, 0.03, PAPER);
    k.box(0, 1.36, 0.03, 1.24, 0.49, 0.03, '#2f5f95');
    k.at(-0.3, 1.41, 0.05, 0, () => {
      k.box(0, 0, 0, 0.26, 0.26, 0.006, '#a9d3ee');
      k.box(0, 0.015, 0.004, 0.23, 0.23, 0.006, '#2f5f95');
      for (const x of [-0.085, 0.085]) k.box(x, 0.26, 0, 0.07, 0.08, 0.006, '#a9d3ee');
      k.box(0, 0.12, 0.008, 0.36, 0.012, 0.006, PAPER);
    });
    k.at(0.25, 1.62, 0.05, 0, () => { k.box(0, 0, 0, 0.44, 0.02, 0.006, PAPER); k.box(-0.14, -0.05, 0, 0.12, 0.09, 0.006, '#a9d3ee'); });
    for (let i = 0; i < 3; i++) k.box(0.25 - i * 0.04, 1.42 + i * 0.045, 0.05, 0.44 - i * 0.08, 0.016, 0.006, '#a9d3ee');
    for (const x of [-0.68, 0.68]) k.box(x, 0, 0.6, 0.05, 0.74, 0.78, STEEL_DARK);
    k.box(0, 0.25, 0.26, 1.32, 0.45, 0.04, '#cdd4da');
    k.box(0, 0.74, 0.6, 1.44, 0.05, 0.86, '#eef1f3');
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * 0.46, 0.79, 0.42, 0, () => {
      k.box(0, 0, 0, 0.2, 0.025, 0.16, DARK);
      k.box(0, 0.02, -0.02, 0.05, 0.08, 0.04, DARK);
      k.box(0, 0.08, 0, 0.43, 0.32, 0.05, DARK);
      k.box(0, 0.105, 0.025, 0.38, 0.27, 0.01, '#17324a');
      if (i % 2) for (let b = 0; b < 5; b++) k.box(-0.13 + b * 0.065, 0.13, 0.032, 0.04, 0.05 + ((b * 3) % 5) * 0.035, 0.006, '#6fe3b0');
      else { k.box(-0.02, 0.24, 0.032, 0.2, 0.05, 0.006, '#6fc3ff'); k.box(0.11, 0.25, 0.032, 0.12, 0.02, 0.006, '#6fc3ff'); k.box(-0.07, 0.17, 0.032, 0.05, 0.08, 0.006, '#6fc3ff'); }
    });
    k.box(0, 0.79, 0.74, 0.42, 0.025, 0.14, '#c5ced5');
    k.at(0.5, 0.79, 0.78, -0.3, () => helmet(k));
    k.at(-0.5, 0.79, 0.8, 0.15, () => { k.box(0, 0, 0, 0.28, 0.01, 0.2, '#2f5f95'); k.box(0, 0.01, 0, 0.2, 0.004, 0.012, PAPER); k.box(0.03, 0.01, 0.05, 0.12, 0.004, 0.012, PAPER); });
  },
};

export const ARMORY_SIGN = { text: 'ARSENAL', w: 1.35, h: 0.36 };

/** Alvo de treino em um cavalete. */
function target(k: PropKit) {
  for (const x of [-0.2, 0.2]) { k.box(x, 0, 0, 0.05, 0.5, 0.05, WOOD); k.box(x, 0, 0, 0.06, 0.05, 0.4, WOOD); }
  k.box(0, 0.42, 0, 0.56, 0.95, 0.04, PAPER);
  k.box(0, 0.5, 0.022, 0.4, 0.42, 0.01, DARK);
  k.disc(0, 1.07, 0.025, 0.13, 0.012, DARK, 12);
  for (const [r, c] of [[0.13, PAPER], [0.09, DARK], [0.045, '#c0392b']] as const) k.disc(0, 0.72, 0.03 + (0.13 - r) * 0.05, r, 0.012, c, 14);
  for (const [x, y] of [[0.05, 0.78], [-0.08, 0.66], [0.02, 1.08]]) k.disc(x, y, 0.045, 0.014, 0.01, GOLD, 6);
}

/** Escudos em um suporte. */
function shields(k: PropKit) {
  k.box(0, 0, 0, 1.1, 0.08, 0.4, STEEL_DARK);
  for (const x of [-0.27, 0.27]) {
    k.box(x, 0.08, 0.02, 0.46, 1.05, 0.05, DARK);
    k.box(x, 0.78, 0.045, 0.32, 0.16, 0.02, '#8fc6ea');
    k.box(x, 0.44, 0.048, 0.36, 0.14, 0.01, PAPER);
    k.box(x, 0.49, 0.055, 0.26, 0.035, 0.006, BLUE);
  }
}

/** Caixotes empilhados. */
function crates(k: PropKit) {
  const crate = (color: string) => {
    k.box(0, 0, 0, 0.6, 0.34, 0.46, color);
    for (const y of [0.02, 0.28]) k.box(0, y, 0.005, 0.62, 0.045, 0.47, '#4d5f41');
    k.box(0, 0.12, 0.235, 0.24, 0.1, 0.01, GOLD);
  };
  crate(OLIVE);
  k.at(0.02, 0.34, 0, 0.12, () => crate('#6f8560'));
  k.at(-0.05, 0.68, 0, -0.1, () => ammoBox(k));
}

const FIXED: readonly WestItem[] = [{ w: 1.15, draw: shields }, { w: 0.7, draw: crates }, { w: 0.65, draw: target }, { w: 0.7, draw: (k) => plant(k, 0.8) }];

/** O que a sala tem em qualquer nível: escudos, caixotes, alvo, planta e relógio. */
export function armoryDecor(zone: ZoneConfig) {
  const k = propKit();
  const { xStart: X, zStart: N } = zone.bounds;
  fillWest(k, zone, FIXED, 0.8);
  if (zone.walls.includes('west')) k.at(X + FACE, Y + 1.62, N + 0.5, EAST, () => wallClock(k));
  return k.build();
}
