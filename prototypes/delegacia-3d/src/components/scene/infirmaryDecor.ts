// PROTOTYPE - NOT FOR PRODUCTION
/** Peças da Enfermaria. No menor espaço, os leitos têm 2,9 m de parede e as outras estações, 1,45 m. */
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { plant, trashBin, wallClock } from './props.ts';
import { fillWest, type WestItem } from './slotDecor.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const WHITE = '#f1f3f4';
const RED = '#d0392e';
const GREEN = '#6fe3b0';
const TEAL = '#55b3a6';
const BOTTLES = ['#e8a33d', '#7a8fd0', TEAL, '#d9785f', '#f3f0e6', '#8fc46a'];

/** Distância entre leitos. O doente e quem o visita usam a mesma. */
export const BED_STEP = 0.98;

const cross = (k: PropKit, y: number, z: number, size: number, color = RED) => { k.box(0, y - size / 6, z, size, size / 3, 0.012, color); k.box(0, y - size / 2, z, size / 3, size, 0.012, color); };

/** Traçado de batimentos, de largura `w`. */
const heartbeat = (k: PropKit, y: number, z: number, w: number, color: string) =>
  [0, 0, 0.02, 0, 0.09, -0.05, 0, 0.02, 0].forEach((h, i) => k.box((i / 8 - 0.5) * w, y + Math.min(h, 0), z, w / 8, Math.abs(h) + 0.014, 0.006, color));

/** Leito com grades, soro e painel de sinais na parede. */
function bed(k: PropKit, sheet: string) {
  for (const x of [-0.34, 0.34]) for (const z of [0.36, 2.1]) k.tube(x, 0, z, 0.05, 0.05, 0.08, DARK);
  k.box(0, 0.08, 1.23, 0.7, 0.06, 1.8, STEEL_DARK);
  k.box(0, 0.14, 1.23, 0.3, 0.22, 1.2, STEEL);
  k.box(0, 0.34, 1.25, 0.8, 0.08, 1.96, STEEL);
  k.box(0, 0.42, 1.25, 0.76, 0.12, 1.9, WHITE);
  k.box(0, 0.54, 1.65, 0.78, 0.035, 1.12, sheet);
  k.box(0, 0.555, 1.1, 0.78, 0.035, 0.14, WHITE);
  k.box(0, 0.54, 0.52, 0.55, 0.1, 0.34, '#ffffff');
  for (const [z, h] of [[0.27, 0.92], [2.24, 0.68]]) { k.box(0, 0.36, z, 0.8, h - 0.36, 0.05, '#dfe6ea'); k.box(0, h - 0.04, z, 0.82, 0.05, 0.07, STEEL); }
  for (const x of [-0.39, 0.39]) { k.box(x, 0.66, 1.05, 0.03, 0.03, 0.8, STEEL); for (const z of [0.68, 1.05, 1.42]) k.box(x, 0.42, z, 0.025, 0.26, 0.025, STEEL); }
  // Prancheta no pé da cama
  k.box(0, 0.42, 2.275, 0.2, 0.22, 0.015, '#9a6643');
  k.box(0, 0.44, 2.285, 0.16, 0.17, 0.01, WHITE);
  // Soro
  k.tube(0.34, 0, 0.13, 0.015, 0.02, 1.4, STEEL, 6);
  k.box(0.34, 1.38, 0.13, 0.2, 0.02, 0.02, STEEL);
  k.box(0.27, 1.14, 0.13, 0.1, 0.2, 0.05, '#cfe8f6');
  k.box(0.27, 1.14, 0.133, 0.1, 0.11, 0.05, '#8fc6ea');
  // Sinais vitais
  k.box(-0.1, 1.02, 0.05, 0.44, 0.32, 0.1, '#dfe6ea');
  k.box(-0.1, 1.06, 0.1, 0.38, 0.24, 0.012, DARK);
  k.at(-0.1, 0, 0, 0, () => heartbeat(k, 1.2, 0.108, 0.34, GREEN));
  k.box(-0.18, 1.09, 0.108, 0.14, 0.035, 0.006, '#6fc3ff');
  k.box(0.01, 1.09, 0.108, 0.1, 0.035, 0.006, '#f0c34a');
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const INFIRMARY_STATIONS = {
  /** Cada nível traz mais um leito, com cortina entre eles. */
  beds: (k: PropKit, n: number) => {
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * BED_STEP, 0, 0, 0, () => {
      bed(k, ['#8fb8d8', '#8fcfc0', '#8fb8d8'][i]);
      if (i === 0) return;
      k.box(-BED_STEP / 2, 1.38, 0.62, 0.03, 0.03, 1.2, STEEL);
      for (let f = 0; f < 5; f++) k.box(-BED_STEP / 2 + (f % 2 ? 0.02 : -0.02), 0.14, 0.12 + f * 0.09, 0.03, 1.24, 0.09, f % 2 ? '#a9d8cf' : '#c3e5de');
    });
  },
  /** Cada nível traz mais uma tela e mais um raio-X na parede. */
  diagnosis: (k: PropKit, n: number) => {
    k.box(0, 0.06, 0.4, 1.36, 0.7, 0.56, '#dfe6ea');
    k.box(0, 0, 0.38, 1.28, 0.06, 0.5, DARK);
    for (let i = 0; i < 3; i++) { k.box((i - 1) * 0.45, 0.1, 0.685, 0.41, 0.62, 0.02, WHITE); k.box((i - 1) * 0.45, 0.6, 0.7, 0.16, 0.025, 0.02, TEAL); }
    k.box(0, 0.76, 0.41, 1.42, 0.05, 0.66, '#f8fafb');
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.46;
      k.at(x, 0.81, 0.3, 0, () => {
        k.box(0, 0, 0, 0.18, 0.03, 0.15, STEEL_DARK);
        k.box(0, 0.03, -0.02, 0.05, 0.06, 0.04, STEEL_DARK);
        k.box(0, 0.08, 0, 0.42, 0.32, 0.05, WHITE);
        k.box(0, 0.11, 0.024, 0.37, 0.26, 0.01, DARK);
        if (i === 1) { k.tube(0, 0.15, 0.027, 0.13, 0.03, 0.18, '#9fb4c4', 9); k.tube(0.02, 0.2, 0.05, 0.05, 0.05, 0.07, '#dfe9f0', 8); } else { heartbeat(k, 0.25, 0.032, 0.33, i ? '#6fc3ff' : GREEN); k.box(0, 0.145, 0.032, 0.28, 0.025, 0.006, '#f0c34a'); }
      });
      // Raio-X aceso: costelas, mão ou crânio
      k.at(x, 1.3, 0, 0, () => {
        k.box(0, 0, 0.03, 0.42, 0.52, 0.06, STEEL);
        k.box(0, 0.035, 0.04, 0.36, 0.45, 0.05, '#23405c');
        const bone = (bx: number, by: number, w: number, h: number) => k.box(bx, by, 0.068, w, h, 0.008, '#d8ecf7');
        if (i === 0) { bone(0, 0.08, 0.03, 0.36); for (let r = 0; r < 4; r++) bone(0, 0.16 + r * 0.065, 0.22 - Math.abs(r - 1) * 0.03, 0.022); }
        if (i === 1) { bone(0, 0.08, 0.1, 0.05); bone(0, 0.15, 0.17, 0.09); for (let f = 0; f < 4; f++) bone(-0.072 + f * 0.048, 0.26, 0.025, [0.13, 0.17, 0.16, 0.11][f]); bone(0.115, 0.17, 0.025, 0.1); }
        if (i === 2) { bone(0, 0.22, 0.2, 0.18); bone(0, 0.12, 0.12, 0.1); for (const e of [-0.045, 0.045]) k.box(e, 0.26, 0.073, 0.05, 0.05, 0.008, '#23405c'); }
      });
    }
    k.box(-0.5, 0.81, 0.6, 0.24, 0.02, 0.16, '#9a6643');
    k.box(-0.5, 0.83, 0.6, 0.2, 0.008, 0.13, WHITE);
    k.tube(0.52, 0.81, 0.6, 0.05, 0.05, 0.12, TEAL, 8);
    k.box(0.1, 0.81, 0.6, 0.36, 0.025, 0.13, '#c5ced5');
  },
  /** Armário de vidro: cada nível enche mais uma coluna. */
  medicine: (k: PropKit, n: number) => {
    k.box(0, 0, 0.27, 1.36, 0.08, 0.46, STEEL_DARK);
    k.box(0, 0.08, 0.04, 1.4, 1.5, 0.06, '#c9dfe6');
    for (let i = 0; i <= 3; i++) k.box((i - 1.5) * 0.4533, 0.08, 0.27, 0.04, 1.5, 0.48, WHITE);
    for (let r = 0; r <= 4; r++) k.box(0, 0.08 + r * 0.37, 0.27, 1.4, 0.035, 0.48, r === 4 ? WHITE : '#dfe6ea');
    k.box(0, 1.595, 0.27, 1.4, 0.06, 0.5, WHITE);
    k.box(0, 1.6, 0.5, 0.4, 0.34, 0.03, WHITE);
    cross(k, 1.77, 0.52, 0.26);
    for (let c = 0; c < n; c++) for (let r = 0; r < 4; r++) k.at((c - 1) * 0.4533, 0.115 + r * 0.37, 0.3, 0, () => {
      if ((c + r) % 4 === 3) { k.box(0, 0, 0, 0.32, 0.2, 0.26, WHITE); k.at(0, 0, 0, 0, () => cross(k, 0.1, 0.135, 0.12)); return; }
      for (let b = 0; b < 3; b++) {
        const color = BOTTLES[(b + c * 2 + r) % 6];
        if ((c + r) % 2) { k.box(-0.12 + b * 0.12, 0, 0, 0.1, 0.16 + (b % 2) * 0.05, 0.16, color); k.box(-0.12 + b * 0.12, 0.05, 0.082, 0.07, 0.05, 0.006, WHITE); } else { k.tube(-0.12 + b * 0.12, 0, 0.02, 0.045, 0.045, 0.14, color, 8); k.tube(-0.12 + b * 0.12, 0.14, 0.02, 0.03, 0.03, 0.05, WHITE, 8); }
      }
    });
  },
};

export const INFIRMARY_SIGN = { text: 'ENFERMARIA', w: 1.8, h: 0.36 };

/** Pia de mãos com espelho baixo, sabão e papel. */
function washBasin(k: PropKit) {
  k.box(0, 0, -0.04, 0.56, 0.72, 0.4, '#dfe6ea');
  for (const x of [-0.14, 0.14]) k.box(x, 0.06, 0.165, 0.25, 0.6, 0.02, WHITE);
  k.box(0, 0.72, 0, 0.62, 0.08, 0.5, '#ffffff');
  k.box(0, 0.795, 0.04, 0.4, 0.01, 0.28, '#9fb4c4');
  k.box(0, 0.8, -0.18, 0.05, 0.2, 0.05, STEEL);
  k.box(0, 0.97, -0.1, 0.04, 0.035, 0.18, STEEL);
  k.tube(0.23, 0.8, -0.1, 0.04, 0.045, 0.14, TEAL, 8);
}

/** Cadeira de rodas vista de lado. */
function wheelchair(k: PropKit) {
  for (const z of [-0.24, 0.24]) {
    k.disc(-0.08, 0.27, z, 0.27, 0.035, DARK, 16);
    k.disc(-0.08, 0.27, z + 0.004, 0.22, 0.035, '#dfe6ea', 16);
    k.disc(-0.08, 0.27, z + 0.01, 0.05, 0.05, STEEL_DARK, 8);
    k.disc(0.27, 0.08, z * 0.85, 0.08, 0.04, DARK, 10);
    k.box(0.02, 0.62, z * 0.9, 0.4, 0.04, 0.05, DARK);
    k.box(-0.22, 0.42, z * 0.9, 0.04, 0.55, 0.04, STEEL);
    k.box(-0.29, 0.94, z * 0.9, 0.16, 0.04, 0.04, DARK);
  }
  k.box(0.02, 0.4, 0, 0.44, 0.07, 0.42, '#3f6fa5');
  k.box(-0.21, 0.46, 0, 0.05, 0.44, 0.42, '#3f6fa5');
  k.box(0.32, 0.12, 0, 0.18, 0.03, 0.34, STEEL_DARK);
  k.box(0.26, 0.14, 0, 0.04, 0.28, 0.3, STEEL);
}

const FIXED: readonly WestItem[] = [{ w: 0.7, draw: washBasin }, { w: 0.95, draw: wheelchair }, { w: 0.45, draw: trashBin }, { w: 0.7, draw: (k) => plant(k, 0.9) }];

/** Quadro de exame de vista. */
function eyeChart(k: PropKit) {
  k.box(0, -0.38, 0.015, 0.5, 0.76, 0.03, STEEL);
  k.box(0, -0.36, 0.02, 0.45, 0.72, 0.03, '#ffffff');
  [[1, 0.13], [2, 0.09], [3, 0.065], [4, 0.045], [5, 0.03]].forEach(([letters, size], r) => {
    const y = [0.18, 0.04, -0.08, -0.18, -0.26][r];
    for (let i = 0; i < letters; i++) { const x = (i - (letters - 1) / 2) * size * 1.45; k.box(x, y, 0.036, size, size, 0.008, DARK); k.box(x + (i % 2 ? 0 : size * 0.15), y + size * 0.3, 0.041, size * 0.7, size * 0.35, 0.006, '#ffffff'); }
  });
}

/** O que a sala tem em qualquer nível: pia, cadeira de rodas, planta, relógio e quadro de vista. */
export function infirmaryDecor(zone: ZoneConfig) {
  const k = propKit();
  const { xStart: X, zStart: N } = zone.bounds;
  // Com três leitos no menor espaço, o primeiro chega perto da parede oeste: a faixa só fica livre depois dele.
  fillWest(k, zone, FIXED, 2.6);
  if (zone.walls.includes('west')) {
    k.at(X + FACE, Y + 1.5, N + 0.6, EAST, () => wallClock(k));
    k.at(X + FACE, Y + 1.4, N + 1.4, EAST, () => eyeChart(k));
  }
  return k.build();
}
