// PROTOTYPE - NOT FOR PRODUCTION
/** Peças do Laboratório, que ainda não tem equipamentos para melhorar. Estações com até 1,92 m: no menor espaço, as três dividem 5,8 m de parede. */
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { plant, printer, trashBin, wallClock } from './props.ts';
import { fillWest, type WestItem } from './slotDecor.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const WHITE = '#f1f3f4';
const PURPLE = '#7c5cc4';
const GLASS = '#d3e9f2';
const LIQUIDS = ['#6fe3b0', '#e8a33d', '#6fc3ff', '#d06fb5', '#f0dc5a'];

/** Bancada branca com portas roxas e tampo claro, de largura `w`. */
function bench(k: PropKit, w: number, doors: number) {
  k.box(0, 0, 0.38, w - 0.1, 0.07, 0.56, DARK);
  k.box(0, 0.07, 0.4, w - 0.04, 0.72, 0.64, '#dfe3ec');
  const each = (w - 0.04) / doors;
  for (let i = 0; i < doors; i++) { const x = (i - (doors - 1) / 2) * each; k.box(x, 0.11, 0.725, each - 0.04, 0.62, 0.02, WHITE); k.box(x, 0.63, 0.74, 0.18, 0.03, 0.02, PURPLE); }
  k.box(0, 0.79, 0.42, w, 0.05, 0.76, '#fafbfc');
}
const TOP = 0.84;

function microscope(k: PropKit) {
  k.box(0, 0, 0, 0.24, 0.05, 0.32, DARK);
  k.box(0, 0.05, -0.11, 0.09, 0.34, 0.08, WHITE);
  k.box(0, 0.17, 0.03, 0.2, 0.025, 0.2, DARK);
  k.box(0, 0.195, 0.03, 0.14, 0.008, 0.05, '#8fd6f0');
  k.box(0, 0.35, -0.02, 0.1, 0.07, 0.24, WHITE);
  k.tube(0, 0.24, 0.05, 0.045, 0.03, 0.12, STEEL_DARK, 8);
  k.at(0, 0.4, 0.05, 0, () => { for (const x of [-0.035, 0.035]) k.tube(x, 0, 0, 0.026, 0.026, 0.14, DARK, 8); }, 0.5);
  for (const x of [-0.065, 0.065]) k.box(x, 0.12, -0.11, 0.05, 0.06, 0.06, PURPLE);
}

/** Frasco cônico, balão ou proveta com líquido colorido. */
function flask(k: PropKit, kind: number, color: string) {
  if (kind === 0) {
    k.tube(0, 0, 0, 0.06, 0.085, 0.08, color, 10);
    k.tube(0, 0.08, 0, 0.025, 0.06, 0.08, GLASS, 10);
    k.tube(0, 0.16, 0, 0.028, 0.028, 0.05, GLASS, 10);
  } else if (kind === 1) {
    k.tube(0, 0, 0, 0.08, 0.05, 0.06, color, 10);
    k.tube(0, 0.06, 0, 0.05, 0.08, 0.05, color, 10);
    k.tube(0, 0.11, 0, 0.025, 0.03, 0.1, GLASS, 10);
  } else {
    k.tube(0, 0, 0, 0.055, 0.055, 0.02, STEEL, 8);
    k.tube(0, 0.02, 0, 0.032, 0.032, 0.12, color, 8);
    k.tube(0, 0.14, 0, 0.034, 0.032, 0.08, GLASS, 8);
  }
}

/** Suporte com tubos de ensaio. */
function testTubes(k: PropKit) {
  for (const y of [0, 0.11]) k.box(0, y, 0, 0.36, 0.02, 0.1, '#9a6643');
  for (const x of [-0.17, 0.17]) k.box(x, 0, 0, 0.02, 0.13, 0.1, '#7a4c30');
  for (let i = 0; i < 5; i++) { const x = -0.13 + i * 0.065; k.tube(x, 0.02, 0, 0.018, 0.018, 0.11, LIQUIDS[i], 7); k.tube(x, 0.13, 0, 0.02, 0.018, 0.06, GLASS, 7); }
}

/** x = 0 no centro; z = 0 na face da parede do fundo. */
export const LAB_STATIONS = {
  /** Bancada de análise: dois microscópios, tubos de ensaio e digitais ampliadas na parede. */
  microscope: (k: PropKit) => {
    bench(k, 1.88, 4);
    k.at(-0.6, TOP, 0.44, 0.15, () => microscope(k));
    k.at(0.62, TOP, 0.44, -0.15, () => microscope(k));
    k.at(0, TOP, 0.26, 0, () => testTubes(k));
    // Placas de vidro e amostras
    for (const [x, z, color] of [[-0.2, 0.58, '#6fe3b0'], [0.02, 0.62, '#d06fb5'], [0.24, 0.57, '#f0dc5a']] as const) { k.tube(x, TOP, z, 0.085, 0.08, 0.02, GLASS, 14); k.tube(x, TOP + 0.02, z, 0.05, 0.05, 0.006, color, 10); }
    // Digitais ampliadas
    for (let p = 0; p < 3; p++) k.at((p - 1) * 0.56, 1.56, 0, 0, () => {
      k.box(0, -0.27, 0.02, 0.46, 0.54, 0.04, STEEL);
      k.box(0, -0.245, 0.03, 0.41, 0.49, 0.04, '#ffffff');
      // Anéis alternados: escuro e branco
      for (let r = 0; r < 6; r++) k.disc((p - 1) * 0.012 * r, 0.03 - r * 0.018, 0.052 + r * 0.003, 0.17 - r * 0.028, 0.01, r % 2 ? '#ffffff' : '#3b4a5a', 14);
      k.box(0, -0.21, 0.054, 0.28, 0.035, 0.008, [PURPLE, '#c0392b', PURPLE][p]);
    });
  },
  /** Computador de DNA: duas telas, centrífuga e impressora. */
  lab_computer: (k: PropKit) => {
    bench(k, 1.88, 4);
    for (const [x, dna] of [[-0.58, true], [0, false]] as const) k.at(x, TOP, 0.3, 0, () => {
      k.box(0, 0, 0, 0.24, 0.03, 0.18, DARK);
      k.box(0, 0.03, -0.02, 0.06, 0.08, 0.04, DARK);
      k.box(0, 0.1, 0, 0.54, 0.38, 0.05, DARK);
      k.box(0, 0.13, 0.024, 0.48, 0.32, 0.01, dna ? '#17233f' : '#e9f4fa');
      if (dna) {
        for (let i = 0; i < 12; i++) {
          const wave = Math.sin(i * 0.6) * 0.09;
          k.box(-0.2 + i * 0.036, 0.29 - Math.abs(wave), 0.032, 0.01, Math.abs(wave) * 2, 0.004, '#8f9fc0');
          k.box(-0.2 + i * 0.036, 0.28 + wave, 0.036, 0.03, 0.024, 0.006, '#6fe3b0');
          k.box(-0.2 + i * 0.036, 0.28 - wave, 0.036, 0.03, 0.024, 0.006, '#d06fb5');
        }
      } else for (let c = 0; c < 5; c++) for (let r = 0; r < 6; r++) if ((c * 3 + r * 5) % 4) k.box(-0.16 + c * 0.08, 0.16 + r * 0.045, 0.032, 0.055, 0.02, 0.006, c === 2 ? '#c0392b' : '#3b4a5a');
    });
    k.box(-0.3, TOP, 0.62, 0.5, 0.025, 0.16, '#c5ced5');
    k.box(0.04, TOP, 0.62, 0.07, 0.03, 0.11, WHITE);
    k.at(0.62, TOP, 0.32, 0, () => {
      k.tube(0, 0, 0, 0.2, 0.22, 0.2, WHITE, 14);
      k.tube(0, 0.2, 0, 0.19, 0.2, 0.03, PURPLE, 14);
      k.tube(0, 0.23, 0, 0.1, 0.17, 0.05, '#bfe0f2', 14);
      k.box(0, 0.06, 0.2, 0.16, 0.08, 0.03, DARK);
      k.box(-0.03, 0.085, 0.217, 0.07, 0.035, 0.006, '#6fe3b0');
    });
    k.at(0.66, TOP, 0.64, 0, () => { for (let i = 0; i < 2; i++) k.at(i * 0.17 - 0.08, 0, 0, 0, () => flask(k, i, LIQUIDS[i * 3])); });
  },
  /** Estante de reagentes com geladeira de amostras. */
  flasks: (k: PropKit) => {
    const [W, C] = [1.22, -0.32];
    k.box(C, 0, 0.03, W, 1.7, 0.05, '#cdd4e0');
    for (const x of [C - W / 2, C + W / 2]) k.box(x, 0, 0.22, 0.04, 1.7, 0.42, STEEL_DARK);
    for (let r = 0; r < 4; r++) {
      const y = 0.08 + r * 0.4;
      k.box(C, y, 0.22, W, 0.035, 0.42, WHITE);
      k.box(C, y - 0.005, 0.435, W, 0.05, 0.015, PURPLE);
      if (r === 0) { for (let i = 0; i < 2; i++) { k.box(C - 0.3 + i * 0.58, y + 0.035, 0.22, 0.48, 0.24, 0.34, ['#c7a26b', '#8fa3b3'][i]); k.box(C - 0.3 + i * 0.58, y + 0.11, 0.395, 0.2, 0.08, 0.008, WHITE); } continue; }
      for (let i = 0; i < 5; i++) k.at(C - 0.46 + i * 0.23, y + 0.035, 0.24, 0, () => flask(k, (i + r) % 3, LIQUIDS[(i * 2 + r) % 5]));
    }
    k.at(0.63, 0, 0.32, 0, () => {
      k.box(0, 0, 0, 0.6, 1.62, 0.56, WHITE);
      k.box(0, 0.08, 0.285, 0.54, 1.32, 0.02, STEEL);
      k.box(0, 0.12, 0.29, 0.44, 1.24, 0.02, '#20384c');
      for (let r = 0; r < 4; r++) {
        k.box(0, 0.16 + r * 0.3, 0.3, 0.44, 0.02, 0.02, STEEL);
        for (let i = 0; i < 4; i++) { k.box(-0.15 + i * 0.1, 0.18 + r * 0.3, 0.303, 0.055, 0.15, 0.012, i % 2 === r % 2 ? '#b3262b' : LIQUIDS[(i + r) % 5]); k.box(-0.15 + i * 0.1, 0.33 + r * 0.3, 0.303, 0.035, 0.025, 0.012, WHITE); }
      }
      k.box(0.25, 0.6, 0.31, 0.03, 0.36, 0.03, DARK);
      k.box(0, 1.46, 0.285, 0.5, 0.11, 0.015, DARK);
      k.box(0.12, 1.49, 0.295, 0.16, 0.05, 0.008, '#6fc3ff');
    });
  },
};

export const LAB_SIGN = { text: 'LABORATÓRIO', w: 1.8, h: 0.36 };

/** Mesa de luz com arma e projéteis para exame. */
function lightTable(k: PropKit) {
  for (const x of [-0.5, 0.5]) for (const z of [-0.2, 0.2]) k.box(x, 0, z, 0.05, 0.74, 0.05, STEEL_DARK);
  k.box(0, 0.74, 0, 1.15, 0.08, 0.56, STEEL);
  k.box(0, 0.82, 0, 1.04, 0.012, 0.46, '#f3fbff');
  k.box(-0.24, 0.832, -0.03, 0.32, 0.045, 0.08, '#3a434e');
  k.box(-0.34, 0.832, 0.06, 0.08, 0.04, 0.15, '#3a434e');
  for (let i = 0; i < 3; i++) { k.tube(0.08 + i * 0.09, 0.832, -0.08, 0.02, 0.022, 0.07, '#d9a93c', 7); k.box(0.08 + i * 0.09, 0.832, 0.02, 0.055, 0.004, 0.03, '#f0c34a'); }
  k.box(0.42, 0.832, 0.02, 0.08, 0.02, 0.36, '#f0c34a');
  for (let i = 0; i < 7; i++) k.box(0.4, 0.853, -0.13 + i * 0.05, 0.04, 0.003, 0.012, DARK);
}

/** Impressora sobre um gaveteiro. */
function printerStand(k: PropKit) {
  k.box(0, 0, 0, 0.56, 0.66, 0.48, '#dfe3ec');
  for (let i = 0; i < 3; i++) { k.box(0, 0.04 + i * 0.21, 0.245, 0.5, 0.18, 0.015, WHITE); k.box(0, 0.15 + i * 0.21, 0.257, 0.16, 0.025, 0.015, PURPLE); }
  k.at(0, 0.66, 0, 0, () => printer(k));
}

const FIXED: readonly WestItem[] = [{ w: 1.25, draw: lightTable }, { w: 0.65, draw: printerStand }, { w: 0.45, draw: trashBin }, { w: 0.7, draw: (k) => plant(k, 0.9) }];

/** Tabela periódica. */
function periodicTable(k: PropKit) {
  k.box(0, -0.31, 0.015, 1.04, 0.62, 0.03, DARK);
  k.box(0, -0.29, 0.02, 1, 0.58, 0.03, '#ffffff');
  const colors = ['#e8806f', '#f0c34a', '#8fc46a', '#6fb6e8', '#b58fe0'];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 11; c++) {
    if ((r === 0 && c > 0 && c < 10) || (r === 1 && c > 1 && c < 7)) continue;
    k.box(-0.42 + c * 0.084, 0.15 - r * 0.095, 0.037, 0.07, 0.08, 0.008, colors[c < 2 ? 0 : c < 6 ? 1 + (r % 2) : c < 9 ? 3 : 4]);
  }
}

/** Mesa de luz, impressora, planta, relógio e tabela periódica. */
export function labDecor(zone: ZoneConfig) {
  const k = propKit();
  const { xStart: X, zStart: N } = zone.bounds;
  fillWest(k, zone, FIXED, 1.15);
  if (zone.walls.includes('west')) {
    k.at(X + FACE, Y + 1.55, N + 0.5, EAST, () => wallClock(k));
    k.at(X + FACE, Y + 1.45, N + 1.4, EAST, () => periodicTable(k));
  }
  return k.build();
}
