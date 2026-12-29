// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { bankerLamp, blinds, bookshelf, coatRack, fileCabinet, officeChair, paperTray, pinnedPhoto, plant, redString, wallClock, wallWindow, wantedPoster } from './props.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const HANG = CONFIG.wall.back * 0.65;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const PAPER = '#f6f3ea';
const WOOD = '#8a5a3c';
const WOOD_DARK = '#5c3a27';
const FOLDER = '#e6cf9a';
const HAIR = [DARK, '#6b3a22', '#b98a3a'];

/** Pasta aberta com foto e texto. */
function openFile(k: PropKit) {
  k.box(0, 0, 0, 0.46, 0.012, 0.32, FOLDER);
  k.box(-0.11, 0.012, 0, 0.19, 0.01, 0.27, PAPER);
  for (let i = 0; i < 4; i++) k.box(-0.11, 0.022, -0.08 + i * 0.05, 0.14, 0.004, 0.016, '#9aa3ab');
  k.box(0.11, 0.012, -0.03, 0.14, 0.01, 0.17, '#8fa3b3');
  k.box(0.11, 0.022, -0.05, 0.06, 0.005, 0.07, '#c98f68');
}

/** Lupa deitada na mesa. */
function magnifier(k: PropKit) {
  k.tube(0, 0, 0, 0.09, 0.09, 0.025, '#d9a93c', 14);
  k.tube(0, 0.022, 0, 0.072, 0.072, 0.008, '#bfe0f2', 14);
  k.box(0, 0, 0.16, 0.035, 0.025, 0.16, WOOD_DARK);
}

function caseBox(k: PropKit, color = '#c7a26b') {
  k.box(0, 0, 0, 0.46, 0.27, 0.36, color);
  k.box(0, 0.25, 0, 0.5, 0.05, 0.4, '#e0c495');
  k.box(0, 0.08, 0.185, 0.22, 0.1, 0.01, PAPER);
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const DETECTIVE_STATIONS = {
  /** Cada nível prende mais duas pistas no quadro, ligadas ao suspeito do meio. */
  clue_board: (k: PropKit, n: number) => {
    k.at(0, HANG + 0.08, 0, 0, () => {
      k.box(0, -0.56, 0.02, 2.5, 1.12, 0.04, WOOD_DARK);
      k.box(0, -0.5, 0.03, 2.38, 1, 0.04, '#cf9f68');
      const clues = ([[-0.8, 0.24], [0.8, 0.22], [-0.75, -0.22], [0.78, -0.24], [-0.36, 0.3], [0.38, -0.3]] as const).slice(0, n * 2);
      for (const [x, y] of clues) redString(k, x, y);
      pinnedPhoto(k, 0, 0, 1.5, DARK);
      clues.forEach(([x, y], i) => {
        if (i % 3 !== 1) { pinnedPhoto(k, x, y, 1.05, HAIR[(i + 1) % 3]); return; }
        k.box(x, y - 0.13, 0.055, 0.32, 0.26, 0.02, i % 2 ? '#f5dc6b' : PAPER);
        for (let l = 0; l < 3; l++) k.box(x, y - 0.08 + l * 0.06, 0.067, 0.24, 0.018, 0.008, '#8d7d3c');
      });
    });
    // Armário baixo com caixas de casos
    k.box(0, 0, 0.21, 2.3, 0.4, 0.38, WOOD);
    k.box(0, 0.4, 0.22, 2.36, 0.04, 0.42, WOOD_DARK);
    for (const x of [-0.76, 0, 0.76]) { k.box(x, 0.05, 0.405, 0.7, 0.3, 0.02, '#a97250'); k.box(x, 0.27, 0.42, 0.16, 0.025, 0.02, '#d9a93c'); }
    for (let i = 0; i < n; i++) k.at(-0.85 + i * 0.58, 0.44, 0.2, 0, () => { k.box(0, 0, 0, 0.36, 0.05 + i * 0.03, 0.28, i % 2 ? '#c0483b' : FOLDER); k.box(0.01, 0.05 + i * 0.03, 0, 0.33, 0.015, 0.25, PAPER); });
    k.at(0.9, 0.44, 0.2, 0, () => plant(k, 0.28, '#e8e2d6'));
  },
  /** Cada nível traz mais um arquivo e mais um cartaz. O lugar vago fica com uma caixa. */
  profiles: (k: PropKit, n: number) => {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.64;
      if (i < n) {
        k.at(x, 0, 0.33, 0, () => fileCabinet(k));
        k.box(x + 0.04, 0.96, 0.32, 0.34, 0.05 + i * 0.03, 0.28, i % 2 ? '#3f6fa5' : FOLDER);
        k.box(x + 0.04, 1.01 + i * 0.03, 0.32, 0.31, 0.015, 0.25, PAPER);
        k.at(x, HANG + 0.24, 0, 0, () => wantedPoster(k, HAIR[i]));
      } else k.at(x, 0, 0.3, i ? 0.15 : 0, () => caseBox(k));
    }
  },
  /** Mesa comprida: cada nível traz mais um computador, com a papelada de quem o usa. */
  detective_desks: (k: PropKit, n: number) => {
    for (const x of [-1.05, 1.05]) {
      k.box(x, 0, 0.72, 0.5, 0.74, 0.86, WOOD_DARK);
      for (let r = 0; r < 3; r++) { k.box(x, 0.06 + r * 0.23, 1.155, 0.42, 0.2, 0.02, WOOD); k.box(x, 0.16 + r * 0.23, 1.17, 0.14, 0.025, 0.02, '#d9a93c'); }
    }
    k.box(0, 0.12, 0.4, 1.7, 0.62, 0.05, WOOD_DARK);
    k.box(0, 0.74, 0.72, 2.7, 0.06, 1, WOOD);
    k.box(0, 0.8, 0.72, 2.6, 0.005, 0.9, '#97664a');
    for (let i = 0; i < 3; i++) k.at((i - 1) * 0.86, 0.805, 0, 0, () => {
      if (i >= n) { k.at(0, 0, 0.62, 0, () => paperTray(k)); return; }
      k.box(-0.1, 0, 0.46, 0.26, 0.03, 0.2, DARK);
      k.box(-0.1, 0.03, 0.43, 0.07, 0.1, 0.05, DARK);
      k.box(-0.1, 0.11, 0.46, 0.56, 0.38, 0.06, DARK);
      k.box(-0.1, 0.14, 0.49, 0.5, 0.32, 0.01, '#cfe8f6');
      // Ficha de suspeito na tela
      k.box(-0.25, 0.2, 0.497, 0.14, 0.2, 0.01, '#6b8296');
      k.box(-0.25, 0.27, 0.503, 0.06, 0.08, 0.01, '#c98f68');
      for (let l = 0; l < 4; l++) k.box(0, 0.19 + l * 0.055, 0.497, 0.22, 0.022, 0.01, l === 3 ? '#c0392b' : '#3f6fa5');
      k.box(-0.1, 0, 0.76, 0.44, 0.025, 0.15, '#c5ced5');
      k.at(0.02, 0, 1.03, i % 2 ? -0.15 : 0.12, () => openFile(k));
    });
    k.at(1.2, 0.805, 0.48, 0, () => bankerLamp(k));
    k.at(-1.18, 0.805, 0.98, 0.5, () => magnifier(k));
    k.tube(-1.2, 0.805, 0.5, 0.05, 0.045, 0.1, '#c0483b');
    for (const side of [-1, 1]) k.at(side * 0.9, 0, 1.95, Math.PI - side * 0.4, () => officeChair(k, '#6b4630'));
  },
};

export const DETECTIVE_SIGN = { text: 'DETETIVES', w: 1.7, h: 0.36 };

/** O que a sala tem em qualquer nível: tapete, estante, janela, casacos e enfeites. A sala é sempre a mesma, na ala oeste. */
export function detectiveDecor({ bounds: { xStart: X, xEnd: E, zStart: N } }: ZoneConfig) {
  const k = propKit();
  const middle = (X + E) / 2;
  k.box(middle, Y, N + 2.55, 6.4, 0.012, 2.3, '#c9a05a');
  k.box(middle, Y + 0.003, N + 2.55, 6.24, 0.012, 2.14, '#6e2f33');
  k.box(middle, Y + 0.006, N + 2.55, 5.8, 0.012, 1.7, '#7f3a3d');
  k.at(X + 0.5, Y, N + 0.62, 0, () => coatRack(k, '#a5815a', '#5a4636'));
  k.at(X + 6.65, Y + HANG + 0.32, N + FACE, 0, () => wallClock(k));
  // Parede oeste, a única que dá para fora
  k.at(X + FACE, Y + HANG + 0.1, N + 1.6, EAST, () => { wallWindow(k, 1.2, 0.85); blinds(k, 1.2, 0.85); });
  k.at(X + 0.5, Y, N + 3.25, EAST, () => bookshelf(k));
  k.at(X + 0.62, Y, N + 1.75, 0, () => plant(k, 0.7));
  // Caixas de casos antigos, empilhadas ao lado do quadro
  k.at(X + 3.52, Y, N + 0.5, 0.1, () => { caseBox(k); k.at(0.02, 0.3, 0, -0.15, () => caseBox(k, '#b98f57')); });
  return k.build();
}
