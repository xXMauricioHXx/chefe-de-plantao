// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import type { SeizedKind } from '../../config/seizures.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { barredWindow, binders, fileCabinet, officeChair, plant, printer, securityCamera, wallClock } from './props.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const HANG = CONFIG.wall.back * 0.65;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const PAPER = '#f6f3ea';
const RED = '#c0392b';
const GOLD = '#f0c34a';
const CARD = '#c7a26b';

/** Roda ou pneu de frente para +z. */
const wheel = (k: PropKit, x: number, y: number, r: number, z = 0) => { k.disc(x, y, z, r, 0.05, DARK, 12); k.disc(x, y, z + 0.005, r * 0.6, 0.055, STEEL, 10); };

/** O que cada apreensão mostra na prateleira. Cabe em 0,5 x 0,46 x 0,4 m. */
export const SEIZED_MODELS: Record<SeizedKind, (k: PropKit) => void> = {
  speaker: (k) => {
    k.box(0, 0, 0, 0.3, 0.44, 0.28, DARK);
    for (const [y, r] of [[0.15, 0.11], [0.33, 0.065]]) { k.disc(0, y, 0.145, r, 0.02, STEEL_DARK, 14); k.disc(0, y, 0.155, r * 0.5, 0.02, '#4a525c', 10); }
  },
  crowbar: (k) => {
    k.box(0, 0, 0, 0.44, 0.2, 0.26, RED);
    k.box(0, 0.2, 0, 0.46, 0.05, 0.28, '#d94a3a');
    k.box(0, 0.25, 0, 0.2, 0.05, 0.04, DARK);
    k.box(0.02, 0.26, 0.08, 0.46, 0.03, 0.03, '#3f6fa5');
    k.box(0.24, 0.26, 0.05, 0.03, 0.03, 0.09, '#3f6fa5');
  },
  bicycle: (k) => {
    for (const x of [-0.15, 0.15]) { k.disc(x, 0.12, 0, 0.12, 0.03, DARK, 14); k.disc(x, 0.12, 0.004, 0.09, 0.03, '#dfe4e8', 14); }
    k.at(0, 0.12, 0.02, 0, () => {
      k.box(-0.07, 0, 0, 0.18, 0.025, 0.03, '#2e8b62');
      k.box(0.02, 0.13, 0, 0.2, 0.025, 0.03, '#2e8b62');
      k.box(-0.07, 0, 0, 0.025, 0.2, 0.03, '#2e8b62');
      k.box(0.13, 0, 0, 0.025, 0.24, 0.03, '#2e8b62');
      k.box(-0.07, 0.2, 0, 0.12, 0.03, 0.06, DARK);
      k.box(0.13, 0.24, 0, 0.04, 0.025, 0.2, DARK);
    });
  },
  phones: (k) => {
    k.box(0, 0, 0, 0.44, 0.1, 0.32, CARD);
    for (let i = 0; i < 4; i++) k.at(-0.15 + i * 0.1, 0.06, 0, 0, () => { k.box(0, 0, 0, 0.075, 0.2, 0.03, DARK); k.box(0, 0.02, 0.012, 0.06, 0.16, 0.012, ['#6fc3ff', '#7be0a0', '#f0c34a', '#e88fb0'][i]); }, -0.15);
  },
  watches: (k) => {
    k.box(0, 0, 0, 0.44, 0.07, 0.32, '#4a2e1f');
    k.box(0, 0.07, 0, 0.4, 0.01, 0.28, '#7f3a3d');
    for (const x of [-0.12, 0, 0.12]) {
      k.box(x, 0.08, 0, 0.05, 0.015, 0.24, x ? DARK : '#8a5a3c');
      k.tube(x, 0.08, 0, 0.05, 0.05, 0.03, GOLD, 12);
      k.tube(x, 0.11, 0, 0.036, 0.036, 0.006, PAPER, 12);
    }
  },
  laptops: (k) => {
    for (let i = 0; i < 2; i++) k.box(0, i * 0.045, 0.02, 0.42, 0.035, 0.3, i ? '#8b949d' : STEEL);
    k.box(0, 0.09, 0.04, 0.4, 0.025, 0.28, '#c5ced5');
    k.box(0, 0.115, 0.07, 0.32, 0.006, 0.14, DARK);
    k.at(0, 0.11, -0.1, 0, () => { k.box(0, 0, 0, 0.4, 0.27, 0.02, DARK); k.box(0, 0.025, 0.012, 0.36, 0.22, 0.01, '#6fc3ff'); }, -0.2);
  },
  jewels: (k) => {
    k.box(0, 0, 0, 0.36, 0.13, 0.26, '#7c3f63');
    k.at(0, 0.13, -0.12, 0, () => k.box(0, 0, 0, 0.36, 0.2, 0.04, '#94507a'), -0.3);
    k.box(0, 0.13, 0.01, 0.32, 0.01, 0.2, '#e9d3df');
    for (const [x, z, c] of [[-0.09, 0.02, '#6fc3ff'], [0.02, 0.05, '#e0483b'], [0.11, 0, '#6fe3b0']] as const) { k.tube(x, 0.14, z, 0.035, 0.035, 0.03, GOLD, 8); k.leaf(x, 0.16, z, 0.08, 0.06, 0, 0, c); }
  },
  motorbike: (k) => {
    for (const x of [-0.16, 0.16]) wheel(k, x, 0.09, 0.09);
    k.box(0, 0.1, 0, 0.2, 0.1, 0.09, STEEL_DARK);
    k.box(0.04, 0.2, 0, 0.17, 0.08, 0.1, '#e07b2f');
    k.box(-0.1, 0.19, 0, 0.16, 0.05, 0.1, DARK);
    k.box(0.14, 0.1, 0, 0.03, 0.22, 0.04, STEEL);
    k.box(0.13, 0.31, 0, 0.03, 0.025, 0.24, DARK);
    k.box(0.175, 0.24, 0, 0.04, 0.06, 0.07, GOLD);
  },
  cargo: (k) => {
    k.box(0, 0, 0, 0.46, 0.04, 0.36, '#9a6643');
    for (const [x, y, w] of [[-0.11, 0.04, 0.21], [0.12, 0.04, 0.21], [0, 0.22, 0.24]]) { k.box(x, y, 0, w, 0.17, 0.28, CARD); k.box(x, y, 0.002, 0.05, 0.172, 0.28, '#e0483b'); }
  },
  sports_car: (k) => {
    for (const x of [-0.14, 0.14]) for (const z of [-0.09, 0.09]) wheel(k, x, 0.055, 0.055, z);
    k.box(0, 0.05, 0, 0.44, 0.075, 0.2, '#d8342b');
    k.taper(-0.03, 0.125, 0, [0.24, 0.18], [0.13, 0.14], 0.07, '#2c3a47');
    k.box(-0.03, 0.192, 0, 0.13, 0.012, 0.14, '#d8342b');
    k.box(-0.2, 0.14, 0, 0.04, 0.02, 0.2, DARK);
    k.box(0.22, 0.08, 0.06, 0.01, 0.025, 0.04, '#fff3c9');
  },
  painting: (k) => k.at(0, 0, 0, 0, () => {
    k.box(0, 0, 0, 0.44, 0.42, 0.04, '#d9a93c');
    k.box(0, 0.045, 0.012, 0.35, 0.33, 0.04, '#8fc6ea');
    k.box(0, 0.045, 0.018, 0.35, 0.12, 0.04, '#4f8f45');
    k.disc(0.09, 0.29, 0.035, 0.04, 0.02, '#f7e07a', 10);
    k.leaf(-0.08, 0.13, 0.04, 0.17, 0.09, 0, 0, '#2f5f3a');
  }, -0.12),
  briefcase: (k) => {
    k.box(0, 0, 0.04, 0.44, 0.1, 0.28, '#4a2e1f');
    k.at(0, 0.1, -0.09, 0, () => k.box(0, 0, 0, 0.44, 0.26, 0.04, '#5c3a27'), -0.2);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) { k.box(-0.15 + c * 0.1, 0.1, -0.02 + r * 0.12, 0.085, 0.035, 0.1, '#6aa86a'); k.box(-0.15 + c * 0.1, 0.1, -0.02 + r * 0.12, 0.03, 0.038, 0.1, PAPER); }
  },
};

const STEP = 0.62;
/** Do andar mais à vista para o de baixo. */
const ROWS = [0.64, 1.2, 0.08];

/** Saco de prova com lacre vermelho. */
function evidenceBag(k: PropKit, inside: string) {
  k.box(0, 0, 0, 0.2, 0.02, 0.26, '#d5e4ee');
  k.box(0, 0.02, 0.03, 0.1, 0.025, 0.12, inside);
  k.box(0, 0.005, -0.11, 0.205, 0.022, 0.04, RED);
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const EVIDENCE_STATIONS = {
  /** Cada nível traz mais uma coluna de três lugares; as apreensões guardadas aparecem nelas. */
  shelves: (k: PropKit, n: number, stored: readonly SeizedKind[] = []) => {
    const columns = n + 1;
    const left = -(n * STEP) / 2;
    k.box(0, 0.02, 0.17, columns * STEP, 1.66, 0.02, '#59636e');
    for (const y of [0.04, 0.6, 1.16]) { k.box(0, y, 0.45, columns * STEP + 0.06, 0.04, 0.6, STEEL); k.box(0, y - 0.02, 0.755, columns * STEP + 0.06, 0.07, 0.02, '#3f6fa5'); }
    for (let i = 0; i <= columns; i++) for (const z of [0.19, 0.74]) k.box(left - STEP / 2 + i * STEP, 0, z, 0.05, 1.7, 0.05, '#59636e');
    for (let i = 0; i < columns * 3; i++) {
      const x = left + (i % columns) * STEP;
      const y = ROWS[Math.floor(i / columns)];
      const kind = stored[i];
      if (kind) k.at(x, y, 0.45, 0, () => SEIZED_MODELS[kind](k));
      // Etiqueta do lugar: amarela com item, clara sem
      k.box(x, y - 0.045, 0.77, 0.16, 0.05, 0.01, kind ? GOLD : '#dfe4e8');
    }
  },
  /** Cada nível traz mais um carimbo e mais uma caixa já lacrada. */
  seal_desk: (k: PropKit, n: number) => {
    for (const x of [-0.95, 0.95]) {
      k.box(x, 0, 0.72, 0.46, 0.74, 0.84, '#7a4c30');
      for (let r = 0; r < 3; r++) { k.box(x, 0.06 + r * 0.23, 1.145, 0.38, 0.2, 0.02, '#9a6643'); k.box(x, 0.16 + r * 0.23, 1.16, 0.12, 0.025, 0.02, STEEL); }
    }
    k.box(0, 0.12, 0.4, 1.5, 0.62, 0.05, '#7a4c30');
    k.box(0, 0.74, 0.72, 2.5, 0.06, 1, '#d9b98d');
    k.box(-0.05, 0.8, 0.92, 0.9, 0.008, 0.5, '#2f6f5a');
    // Saco aberto na base de corte, com fita e tesoura
    k.at(-0.2, 0.808, 0.94, 0.12, () => evidenceBag(k, DARK));
    k.at(0.12, 0.808, 0.92, -0.1, () => evidenceBag(k, GOLD));
    k.at(-0.98, 0.8, 0.95, 0, () => { k.box(0, 0, 0, 0.12, 0.04, 0.28, DARK); k.box(0, 0.03, -0.02, 0.06, 0.14, 0.14, RED); k.box(0, 0.05, 0.12, 0.07, 0.05, 0.02, STEEL); });
    k.at(0.98, 0.8, 0.5, 0, () => printer(k));
    for (let i = 0; i < 3; i++) {
      if (i < n) k.at(-0.92 + i * 0.52, 0.8, 0.43, 0, () => {
        k.box(0, 0, 0, 0.42, 0.26, 0.32, CARD);
        k.box(0, 0, 0.002, 0.08, 0.265, 0.325, RED);
        k.box(-0.12, 0.08, 0.165, 0.13, 0.1, 0.01, PAPER);
      });
      // Carimbos em um suporte
      if (i < n) k.at(0.72 + i * 0.16, 0.8, 0.98, 0, () => { k.box(0, 0, 0, 0.12, 0.04, 0.12, DARK); k.tube(0, 0.04, 0, 0.025, 0.04, 0.09, ['#a4342a', '#264f86', '#2e8b62'][i]); k.tube(0, 0.13, 0, 0.045, 0.035, 0.05, '#7a4c30'); });
    }
    k.at(-0.85, 0, 1.75, Math.PI + 0.5, () => officeChair(k, '#59636e'));
  },
  /** Cada nível traz mais um cofre. O lugar vago fica marcado no chão. */
  evidence_locker: (k: PropKit, n: number) => {
    for (let i = 0; i < 3; i++) k.at((i - 1) * 0.76, 0, 0.42, 0, () => {
      if (i >= n) { k.box(0, 0, 0, 0.66, 0.012, 0.64, GOLD); k.box(0, 0.003, 0, 0.56, 0.012, 0.54, '#8b857c'); return; }
      k.box(0, 0, 0, 0.7, 1.5, 0.62, '#4d5b6b');
      k.box(0, 0.08, 0.31, 0.6, 1.34, 0.04, '#71829a');
      k.box(0, 0.14, 0.325, 0.5, 1.22, 0.04, '#63748c');
      for (const y of [0.25, 1.1]) k.box(-0.31, y, 0.33, 0.05, 0.16, 0.06, DARK);
      // Volante e teclado
      k.disc(0.02, 0.72, 0.37, 0.13, 0.04, STEEL_DARK, 14);
      k.disc(0.02, 0.72, 0.39, 0.09, 0.04, '#63748c', 14);
      for (const [w, h] of [[0.28, 0.035], [0.035, 0.28]]) k.box(0.02, 0.72 - h / 2, 0.4, w, h, 0.03, STEEL);
      k.disc(0.02, 0.72, 0.42, 0.035, 0.04, GOLD, 8);
      k.box(0.05, 1.06, 0.345, 0.24, 0.2, 0.03, DARK);
      k.box(0.05, 1.19, 0.362, 0.18, 0.045, 0.01, '#55d67c');
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) k.box(-0.01 + c * 0.06, 1.085 + r * 0.05, 0.362, 0.04, 0.03, 0.01, PAPER);
    });
  },
};

export const EVIDENCE_SIGN = { text: 'PROVAS E APREENSÕES', w: 2.3, h: 0.36 };

/** O que a sala tem em qualquer nível: bancada de triagem, arquivo, carrinho, câmera e faixa no chão. A sala é sempre a mesma, na ala oeste. */
export function evidenceDecor({ bounds: { xStart: X, xEnd: E, zStart: N } }: ZoneConfig) {
  const k = propKit();
  // Faixa listrada no chão, na frente dos móveis
  for (let i = 0; i < 22; i++) k.box(X + 1.5 + i * 0.35, Y, N + 2.75, 0.35, 0.012, 0.12, i % 2 ? DARK : GOLD);
  k.at(E - 3.42, Y + HANG + 0.32, N + FACE, 0, () => wallClock(k));
  // Parede oeste, a única que dá para fora
  k.at(X + FACE + 0.02, Y + 1.75, N + FACE + 0.12, 0.9, () => securityCamera(k));
  k.at(X + FACE, Y + HANG + 0.22, N + 1.85, EAST, () => barredWindow(k));
  k.at(X + 0.52, Y, N + 0.75, EAST, () => { fileCabinet(k); k.at(0, 0.96, 0, 0, () => binders(k)); });
  k.at(X + 0.52, Y, N + 2.1, EAST, () => {
    // Bancada de triagem: balança, luvas e lâmpada
    k.box(0, 0.72, 0, 1.5, 0.05, 0.56, STEEL);
    k.box(0, 0.2, 0, 1.4, 0.03, 0.46, STEEL_DARK);
    for (const x of [-0.7, 0.7]) for (const z of [-0.23, 0.23]) k.box(x, 0, z, 0.05, 0.72, 0.05, STEEL_DARK);
    k.box(-0.42, 0.77, 0, 0.34, 0.08, 0.32, '#eef1f3');
    k.box(-0.42, 0.85, -0.02, 0.3, 0.02, 0.24, STEEL_DARK);
    k.box(-0.42, 0.79, 0.165, 0.14, 0.045, 0.01, '#55d67c');
    k.box(0.02, 0.77, 0.02, 0.24, 0.12, 0.16, '#3f8cd0');
    k.box(0.02, 0.89, 0.02, 0.12, 0.03, 0.06, '#e3f3fb');
    k.at(0.45, 0.77, 0.04, 0.2, () => evidenceBag(k, '#8a5a3c'));
    for (const x of [-0.45, 0]) k.box(x, 0.23, 0, 0.38, 0.22, 0.36, '#4d5b6b');
  });
  // Carrinho de carga
  k.at(X + 0.5, Y, N + 3.6, EAST, () => {
    k.box(0, 0.04, 0.12, 0.5, 0.03, 0.3, '#d0662c');
    for (const x of [-0.2, 0.2]) { k.box(x, 0.04, -0.05, 0.04, 1.15, 0.04, '#d0662c'); k.tube(x, 0, -0.1, 0.08, 0.08, 0.12, DARK); }
    for (const y of [0.4, 0.75, 1.17]) k.box(0, y, -0.05, 0.44, 0.04, 0.04, '#d0662c');
    k.box(0, 0.07, 0.12, 0.42, 0.3, 0.26, CARD);
    k.box(0, 0.07, 0.122, 0.07, 0.305, 0.262, RED);
  });
  k.at(X + 0.45, Y, N + 4.25, 0, () => plant(k, 0.6));
  return k.build();
}
