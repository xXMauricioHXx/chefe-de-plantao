// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { plant } from './props.ts';

const Y: number = CONFIG.floorHeight;

const DARK = '#2a3038';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const WHITE = '#f3f1ea';
const YELLOW = '#f0c34a';
const RED = '#c0392b';
const BLUE = '#264f86';
const GLASS = '#8fd0ef';
const LIGHT = '#fff3c9';

/** Distância do centro do pouso à parede do fundo. */
const PAD_Z = 3;

/** Helicóptero com o nariz para +x. */
function helicopter(k: PropKit, n: number) {
  // Esquis
  for (const z of [-0.6, 0.6]) {
    k.box(0.2, 0.05, z, 2.1, 0.06, 0.08, DARK);
    for (const x of [-0.35, 0.75]) k.box(x, 0.08, z * 0.85, 0.06, 0.32, 0.06, STEEL_DARK);
  }
  // Cabine, com a faixa branca e o vidro na frente
  k.taper(0.1, 0.36, 0, [1.9, 1.05], [2.1, 1.2], 0.4, BLUE);
  k.box(0.1, 0.76, 0, 2.12, 0.12, 1.22, WHITE);
  k.taper(-0.2, 0.88, 0, [1.5, 1.2], [1.1, 0.8], 0.52, BLUE);
  k.taper(0.86, 0.88, 0, [0.62, 1.16], [0.3, 0.8], 0.5, GLASS);
  k.taper(1.28, 0.42, 0, [0.34, 0.8], [0.22, 0.95], 0.4, GLASS);
  for (const z of [-0.55, 0.55]) k.box(0.1, 0.92, z, 0.6, 0.32, 0.06, GLASS);
  // Cauda
  k.box(-1.75, 0.92, 0, 2, 0.24, 0.24, BLUE);
  k.box(-1.6, 0.9, 0, 0.3, 0.28, 0.28, WHITE);
  k.box(-2.66, 0.86, 0, 0.32, 0.8, 0.08, WHITE);
  k.box(-2.5, 1.02, 0, 0.26, 0.05, 0.8, BLUE);
  k.disc(-2.66, 1.4, 0.09, 0.3, 0.02, STEEL, 14);
  // Rotor
  k.tube(-0.1, 1.4, 0, 0.09, 0.14, 0.24, DARK);
  k.at(-0.1, 1.64, 0, 0.5, () => { for (const [w, d] of [[4.1, 0.17], [0.17, 4.1]]) k.box(0, 0, 0, w, 0.035, d, DARK); });
  k.tube(-0.1, 1.64, 0, 0.13, 0.13, 0.1, STEEL);
  k.box(-0.62, 1.4, 0, 0.18, 0.1, 0.3, RED);
  if (n >= 2) for (const z of [-0.72, 0.72]) { k.box(0.1, 0.5, z, 0.9, 0.2, 0.2, STEEL); k.box(0.56, 0.52, z, 0.06, 0.16, 0.16, LIGHT); }
  if (n >= 3) { k.box(1.1, 0.24, 0, 0.26, 0.2, 0.26, DARK); k.box(1.24, 0.28, 0, 0.04, 0.12, 0.18, GLASS); k.box(-0.85, 0.42, 0, 0.3, 0.3, 0.9, YELLOW); }
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const HELIPAD_STATIONS = {
  /** O pouso já vem com a sala; os níveis equipam o helicóptero. */
  helicopter: (k: PropKit, n: number) => {
    k.tube(0, 0, PAD_Z, 2.3, 2.3, 0.02, YELLOW, 28);
    k.tube(0, 0.012, PAD_Z, 2.12, 2.12, 0.02, '#6f7478', 28);
    for (const x of [-0.55, 0.55]) k.box(x, 0.03, PAD_Z, 0.26, 0.012, 1.7, WHITE);
    k.box(0, 0.03, PAD_Z, 1.1, 0.012, 0.26, WHITE);
    k.at(0.35, 0.03, PAD_Z, -0.35, () => helicopter(k, n));
  },
  /** Cada aparência traz mais uma lâmpada. */
  spotlight: (k: PropKit, n: number) => {
    k.box(0, 0, 0.75, 1.3, 0.14, 0.9, STEEL_DARK);
    k.box(0, 0.14, 0.75, 1.16, 0.05, 0.76, DARK);
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * 0.46, 0.19, 0.75, 0, () => {
      k.tube(0, 0, 0, 0.05, 0.08, 0.55, STEEL);
      k.at(0, 0.72, 0, 0.25, () => { k.disc(0, 0, 0, 0.21, 0.34, DARK, 14); k.disc(0, 0, 0.18, 0.18, 0.03, LIGHT, 14); k.box(0, -0.26, 0, 0.1, 0.08, 0.1, STEEL_DARK); }, -0.35);
    });
    k.box(0.5, 0.19, 1.05, 0.2, 0.16, 0.1, YELLOW);
  },
};

export const HELIPAD_SIGN = { text: 'HELIPONTO', w: 1.5, h: 0.36 };

/** O que há em qualquer nível: luzes de pouso, biruta, combustível e extintor. */
export function helipadDecor({ bounds: { xStart: X, xEnd: E, zStart: N, zEnd: S } }: ZoneConfig) {
  const k = propKit();
  // Faixa listrada antes do pouso
  for (let i = 0; i < 15; i++) k.box(X + 1.4 + i * 0.4, Y, S - 2.2, 0.4, 0.012, 0.14, i % 2 ? DARK : YELLOW);
  // Tambores de combustível e extintor
  k.at(E - 1.6, Y, N + 3.4, 0, () => {
    for (const [x, z] of [[0, 0], [0.55, 0.05], [0.28, 0.5]]) { k.tube(x, 0, z, 0.24, 0.24, 0.66, RED, 12); k.tube(x, 0.3, z, 0.25, 0.25, 0.06, WHITE, 12); }
  });
  k.at(E - 0.7, Y, N + 5.1, 0, () => { k.tube(0, 0, 0, 0.09, 0.09, 0.42, RED, 10); k.box(0, 0.42, 0, 0.06, 0.1, 0.14, DARK); });
  // Biruta
  k.at(E - 0.7, Y, S - 1.1, 0, () => {
    k.tube(0, 0, 0, 0.18, 0.2, 0.1, STEEL_DARK, 10);
    k.tube(0, 0.1, 0, 0.035, 0.035, 1.9, STEEL);
    for (let i = 0; i < 4; i++) k.box(-0.16 - i * 0.2, 1.84 - i * 0.04, 0, 0.2, 0.24 - i * 0.035, 0.24 - i * 0.035, i % 2 ? WHITE : '#e07b2f');
  });
  k.at(X + 0.55, Y, S - 0.6, 0, () => plant(k, 0.6));
  return k.build();
}
