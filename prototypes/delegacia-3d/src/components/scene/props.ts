// PROTOTYPE - NOT FOR PRODUCTION
/** Objetos de cenário, reaproveitados de sala em sala. Origem no chão (ou na parede), frente para +z. */
import type { PropKit } from './propKit.ts';

const WOOD = '#9a6643';
const WOOD_DARK = '#7a4c30';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const DARK = '#2a3038';
const PAPER = '#f6f3ea';
const GREENS = ['#4f8f45', '#63a552', '#3f7a3c'];
const COVERS = ['#c0483b', '#3f6fa5', '#e0a63a', '#4f8f6a', '#7c5c9c'];

/** Planta de vaso. `size` 1 = 1,3 m de altura. */
export function plant(k: PropKit, size = 1, pot = '#b5653f') {
  k.tube(0, 0, 0, 0.22 * size, 0.15 * size, 0.34 * size, pot);
  k.tube(0, 0.32 * size, 0, 0.24 * size, 0.24 * size, 0.06 * size, pot);
  k.tube(0, 0.36 * size, 0, 0.19 * size, 0.19 * size, 0.03 * size, '#4a3527');
  [[7, 0.46, 0.85], [6, 0.68, 0.46], [4, 0.92, 0.15]].forEach(([n, length, lean], ring) => {
    for (let i = 0; i < n; i++) k.leaf(0, 0.36 * size, 0, length * size, 0.2 * size, (i / n) * Math.PI * 2 + ring * 0.5, lean, GREENS[(i + ring) % 3]);
  });
}

export function waterCooler(k: PropKit) {
  k.box(0, 0, 0, 0.4, 0.86, 0.38, '#eef1f3');
  k.box(0, 0.5, 0.19, 0.3, 0.26, 0.02, '#c5ced5');
  k.box(-0.07, 0.64, 0.21, 0.05, 0.06, 0.05, '#3f8cd0');
  k.box(0.07, 0.64, 0.21, 0.05, 0.06, 0.05, '#c0483b');
  k.box(0, 0.48, 0.22, 0.26, 0.03, 0.08, STEEL_DARK);
  k.tube(0, 0.86, 0, 0.15, 0.09, 0.07, '#8fc6ea', 10);
  k.tube(0, 0.93, 0, 0.16, 0.16, 0.3, '#7ab9e4', 10);
  k.tube(0, 1.03, 0, 0.17, 0.17, 0.04, '#a9d6f2', 10);
  k.tube(0, 1.23, 0, 0.1, 0.16, 0.05, '#8fc6ea', 10);
}

/** Expositor de folhetos, com quatro andares. */
export function magazineRack(k: PropKit) {
  for (const x of [-0.31, 0.31]) k.box(x, 0, 0, 0.04, 1.15, 0.36, STEEL_DARK);
  for (let r = 0; r < 4; r++) {
    const [y, z] = [0.12 + r * 0.26, 0.12 - r * 0.07];
    k.box(0, y, z, 0.6, 0.03, 0.14, STEEL);
    for (let i = 0; i < 3; i++) k.box(-0.19 + i * 0.19, y + 0.03, z, 0.15, 0.19, 0.05, COVERS[(i + r * 2) % 5]);
    for (let i = 0; i < 3; i++) k.box(-0.19 + i * 0.19, y + 0.14, z + 0.028, 0.11, 0.04, 0.01, PAPER);
  }
}

/** Máquina de lanches. */
export function vendingMachine(k: PropKit) {
  k.box(0, 0, 0, 0.9, 1.65, 0.62, '#2f5f95');
  k.box(-0.12, 0.5, 0.31, 0.58, 1.02, 0.02, '#1d2a38');
  for (let r = 0; r < 4; r++) {
    k.box(-0.12, 0.54 + r * 0.25, 0.33, 0.54, 0.02, 0.03, STEEL);
    for (let i = 0; i < 4; i++) k.box(-0.32 + i * 0.133, 0.56 + r * 0.25, 0.335, 0.09, 0.16, 0.03, COVERS[(i * 2 + r) % 5]);
  }
  k.box(0.32, 0.95, 0.32, 0.16, 0.24, 0.02, STEEL);
  k.box(0.32, 1.26, 0.32, 0.16, 0.1, 0.02, '#7be0a0');
  k.box(-0.12, 0.16, 0.32, 0.5, 0.18, 0.02, DARK);
  k.box(0, 1.56, 0.32, 0.86, 0.06, 0.02, '#f0c34a');
}

export function trashBin(k: PropKit) {
  k.tube(0, 0, 0, 0.18, 0.14, 0.5, STEEL_DARK, 10);
  k.tube(0, 0.5, 0, 0.19, 0.19, 0.05, DARK, 10);
}

/** Mesinha com revistas e um vaso pequeno. */
export function sideTable(k: PropKit) {
  k.box(0, 0.38, 0, 0.95, 0.05, 0.58, WOOD);
  k.box(0, 0.12, 0, 0.85, 0.03, 0.48, WOOD);
  for (const x of [-0.42, 0.42]) for (const z of [-0.24, 0.24]) k.box(x, 0, z, 0.05, 0.38, 0.05, WOOD_DARK);
  k.box(0.2, 0.43, 0.08, 0.22, 0.02, 0.28, COVERS[1]);
  k.box(0.23, 0.45, 0.06, 0.22, 0.02, 0.28, COVERS[0]);
  k.at(-0.24, 0.43, 0, 0, () => plant(k, 0.45, '#e8e2d6'));
}

/** Arquivo de aço com três gavetas. */
export function fileCabinet(k: PropKit) {
  k.box(0, 0, 0, 0.56, 0.96, 0.54, STEEL);
  for (let i = 0; i < 3; i++) {
    k.box(0, 0.05 + i * 0.3, 0.27, 0.5, 0.27, 0.02, '#c3cad0');
    k.box(0, 0.2 + i * 0.3, 0.29, 0.16, 0.03, 0.03, STEEL_DARK);
    k.box(0, 0.25 + i * 0.3, 0.282, 0.14, 0.05, 0.01, PAPER);
  }
}

export function printer(k: PropKit) {
  k.box(0, 0, 0, 0.42, 0.2, 0.36, '#e4e7ea');
  k.box(0, 0.2, -0.05, 0.36, 0.06, 0.24, STEEL_DARK);
  k.box(0, 0.05, 0.22, 0.28, 0.02, 0.14, PAPER);
  k.box(0.13, 0.2, 0.13, 0.1, 0.02, 0.06, '#7be0a0');
}

/** Fila de pastas em pé. */
export function binders(k: PropKit, n = 5) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.09;
    k.box(x, 0, 0, 0.08, 0.3 - (i % 3) * 0.02, 0.24, COVERS[(i * 3) % 5]);
    k.box(x, 0.12, 0.122, 0.05, 0.08, 0.01, PAPER);
  }
}

export function paperTray(k: PropKit) {
  k.box(0, 0, 0, 0.32, 0.02, 0.38, STEEL_DARK);
  for (const x of [-0.16, 0.16]) k.box(x, 0, 0, 0.02, 0.09, 0.38, STEEL_DARK);
  k.box(0, 0, -0.18, 0.32, 0.09, 0.02, STEEL_DARK);
  k.box(0, 0.02, 0.01, 0.26, 0.04, 0.32, PAPER);
}

export function microphone(k: PropKit) {
  k.tube(0, 0, 0, 0.06, 0.07, 0.03, DARK);
  k.leaf(0, 0.02, 0, 0.27, 0.035, 0, -0.35, DARK);
  k.tube(0, 0.25, -0.09, 0.03, 0.03, 0.07, DARK, 6);
}

/** Bandeira azul com losango dourado, em um mastro de 1,9 m. */
export function flag(k: PropKit) {
  k.tube(0, 0, 0, 0.13, 0.17, 0.06, WOOD_DARK);
  k.tube(0, 0.06, 0, 0.02, 0.02, 1.8, '#d9a93c', 6);
  k.leaf(0, 1.84, 0, 0.14, 0.08, 0, 0, '#f0c34a');
  // Três dobras de pano caindo do mastro.
  k.box(0.1, 0.85, 0, 0.17, 0.95, 0.05, '#2f5f95');
  k.box(0.24, 0.76, 0.035, 0.15, 0.96, 0.05, '#3a70ad');
  k.box(0.36, 0.7, 0, 0.12, 0.94, 0.05, '#2f5f95');
  k.box(0.24, 1.14, 0.065, 0.1, 0.24, 0.02, '#f0c34a');
}

/** Catraca: só o pedestal com a luz verde, para ninguém atravessar um braço fechado. */
export function gatePost(k: PropKit) {
  k.box(0, 0, 0, 0.18, 0.78, 0.6, STEEL);
  k.box(0, 0.78, 0, 0.2, 0.05, 0.64, STEEL_DARK);
  k.box(0, 0.6, 0.305, 0.1, 0.08, 0.01, '#55d67c');
  k.box(0, 0.83, 0.18, 0.12, 0.01, 0.16, '#55d67c');
}

/** Assento com encosto atrás (−z) e pés de metal. */
export function waitingChair(k: PropKit, color: string) {
  k.box(0, 0.35, 0.03, 0.6, 0.08, 0.5, color);
  k.box(0, 0.45, -0.25, 0.58, 0.42, 0.06, color);
  k.box(0, 0.3, 0.03, 0.5, 0.05, 0.36, STEEL_DARK);
  for (const x of [-0.24, 0.24]) {
    k.box(x, 0, 0.03, 0.05, 0.32, 0.05, STEEL_DARK);
    k.box(x, 0, 0.03, 0.06, 0.03, 0.46, STEEL_DARK);
    k.box(x, 0.35, -0.22, 0.04, 0.2, 0.04, STEEL_DARK);
  }
}

// ---- Na parede: origem no meio do quadro, encostada na face da parede ----

const frame = (k: PropKit, w: number, h: number, fill: string, wood = '#c99663') => {
  k.box(0, -h / 2, 0.02, w, h, 0.04, wood);
  k.box(0, -h / 2 + 0.05, 0.03, w - 0.1, h - 0.1, 0.04, fill);
};

/** Mural de cortiça com avisos presos. */
export function corkBoard(k: PropKit, w = 1.4, h = 0.75) {
  frame(k, w, h, '#cf9f68');
  const notes: [number, number, number, number, string][] = [
    [-0.36, 0.06, 0.2, 0.36, PAPER], [-0.17, 0.12, 0.13, 0.17, '#f5dc6b'], [-0.17, -0.18, 0.15, 0.2, PAPER],
    [0.04, 0, 0.2, 0.42, PAPER], [0.22, 0.14, 0.12, 0.16, '#a9d3ee'], [0.22, -0.16, 0.13, 0.18, '#f5dc6b'], [0.38, 0.03, 0.15, 0.32, PAPER],
  ];
  for (const [x, y, nw, nh, color] of notes) {
    const [cx, ch] = [x * w, nh * h];
    k.box(cx, y * h - ch / 2, 0.055, nw * w * 0.8, ch, 0.02, color);
    if (color === PAPER) for (let i = 1; i < 4; i++) k.box(cx, y * h + ch / 2 - i * ch * 0.23, 0.067, nw * w * 0.55, 0.018, 0.005, '#9aa3ab');
    k.box(cx, y * h + ch / 2 - 0.035, 0.07, 0.035, 0.035, 0.03, '#c0483b');
  }
}

/** Mapa da cidade: quadras claras, ruas, rio e parque. */
export function cityMap(k: PropKit, w = 1.5, h = 0.8) {
  frame(k, w, h, '#f3efe2');
  const [iw, ih] = [w - 0.14, h - 0.14];
  const tones = ['#dfe6d3', '#e9dfc6', '#d5dfe6'];
  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 4; r++) {
      const park = c === 4 && r > 1;
      const river = c === 1;
      k.box(((c + 0.5) / 6 - 0.5) * iw, (r / 4 - 0.5) * ih + (river ? 0 : 0.012), 0.055, iw / 6 - (river ? 0.05 : 0.03), ih / 4 - (river ? 0 : 0.024), 0.02, river ? '#7fbbe0' : park ? '#8cc07a' : tones[(c + r * 2) % 3]);
    }
  }
  for (const [x, y] of [[0.12, 0.1], [-0.38, -0.2], [0.42, -0.05]]) k.box(x * w, y * h, 0.075, 0.06, 0.06, 0.03, '#c0392b');
}

export function wallClock(k: PropKit) {
  k.disc(0, 0, 0.03, 0.24, 0.06, DARK);
  k.disc(0, 0, 0.04, 0.2, 0.06, PAPER);
  k.box(0, 0, 0.075, 0.025, 0.14, 0.01, DARK);
  k.box(0.05, -0.012, 0.075, 0.1, 0.025, 0.01, DARK);
}

/** Janela com vidro claro e parapeito. */
export function wallWindow(k: PropKit, w = 1.2, h = 0.7) {
  k.box(0, -h / 2, 0.02, w, h, 0.05, '#f4f1ea');
  for (const side of [-1, 1]) {
    k.box(side * (w / 4 - 0.01), -h / 2 + 0.06, 0.035, w / 2 - 0.1, h - 0.12, 0.04, '#bfe0f2');
    k.box(side * (w / 4 - 0.01) - 0.08, -h / 2 + 0.06, 0.04, 0.1, h - 0.12, 0.04, '#e3f3fb');
  }
  k.box(0, -h / 2 - 0.05, 0.06, w + 0.1, 0.05, 0.14, '#e0d8c8');
}

/** Distintivo: escudo azul com borda e estrela douradas. */
export function badge(k: PropKit, size = 1) {
  const shield = (s: number, z: number, color: string) => {
    k.box(0, -0.08 * s, z, 0.52 * s, 0.38 * s, 0.05, color);
    k.leaf(0, -0.4 * s, z, 0.64 * s, 0.735 * s, 0, 0, color);
    k.box(0, 0.26 * s, z, 0.3 * s, 0.08 * s, 0.05, color);
  };
  shield(size, 0.03, '#e2ae3c');
  shield(size * 0.8, 0.05, '#264f86');
  k.disc(0, 0.04 * size, 0.08, 0.12 * size, 0.03, '#f0c34a', 6);
}

/** Cartaz de procurado. */
export function wantedPoster(k: PropKit, hair = DARK) {
  k.box(0, -0.31, 0.012, 0.44, 0.62, 0.02, '#ecdcb4');
  k.box(0, 0.2, 0.025, 0.34, 0.06, 0.01, '#a4342a');
  k.box(0, -0.12, 0.025, 0.3, 0.29, 0.01, '#cdbb90');
  k.box(0, -0.12, 0.032, 0.24, 0.09, 0.01, '#6b7683');
  k.box(0, -0.04, 0.034, 0.12, 0.14, 0.01, '#c98f68');
  k.box(0, 0.07, 0.036, 0.14, 0.05, 0.01, hair);
  k.box(0, -0.19, 0.025, 0.3, 0.025, 0.01, '#7d7258');
  k.box(0, -0.25, 0.025, 0.2, 0.025, 0.01, '#7d7258');
}

/** Painel de altura para a foto do detento; encostado na parede. */
export function heightPanel(k: PropKit, w = 1.84, h = 2) {
  k.box(0, 0, 0.03, w, h, 0.06, '#59636e');
  k.box(0, 0.05, 0.045, w - 0.08, h - 0.09, 0.06, '#f2efe8');
  for (let i = 1; i <= 9; i++) {
    const major = i % 2 === 0;
    const y = i * 0.2;
    if (major) k.box(0, y, 0.08, w - 0.12, 0.035, 0.012, '#6b7683');
    for (const side of [-1, 1]) k.box(side * (w / 2 - 0.13), y + (major ? 0.035 : 0), 0.082, major ? 0.16 : 0.1, 0.05, 0.012, major ? '#264f86' : '#6b7683');
  }
}

/** Câmera fotográfica em um tripé, com refletor ao lado. A lente aponta para −z. */
export function photoCamera(k: PropKit) {
  for (let i = 0; i < 3; i++) k.leaf(0, 0.98, 0, 1.04, 0.05, (i / 3) * Math.PI * 2, Math.PI - 0.26, DARK);
  k.tube(0, 0.92, 0, 0.05, 0.05, 0.14, STEEL_DARK);
  k.box(0, 1.06, 0, 0.34, 0.24, 0.2, '#22272d');
  k.box(0.02, 1.3, 0, 0.13, 0.07, 0.13, '#22272d');
  k.at(0, 1.18, -0.16, 0, () => { k.disc(0, 0, 0, 0.09, 0.14, '#39434f', 10); k.disc(0, 0, -0.075, 0.065, 0.02, '#6fc3ff', 10); });
  k.box(0.13, 1.2, 0.102, 0.05, 0.05, 0.01, '#e0483b');
  k.box(-0.03, 1.12, 0.102, 0.17, 0.13, 0.01, '#6fc3ff');
}

/** Refletor de estúdio, virado para −z. */
export function studioLight(k: PropKit) {
  for (let i = 0; i < 3; i++) k.leaf(0, 0.22, 0, 0.28, 0.04, (i / 3) * Math.PI * 2, 2.2, DARK);
  k.tube(0, 0.04, 0, 0.02, 0.025, 1.5, STEEL_DARK, 6);
  k.box(0, 1.4, 0, 0.36, 0.36, 0.1, DARK);
  k.box(0, 1.42, -0.055, 0.32, 0.32, 0.02, '#fff3c9');
}

/** Pés pintados no chão: onde ficar para a foto. */
export function footMarks(k: PropKit, color = '#f0c34a') {
  k.box(0, 0, 0, 0.86, 0.012, 0.76, color);
  k.box(0, 0.003, 0, 0.76, 0.012, 0.66, '#d6cdc1');
  for (const x of [-0.12, 0.12]) { k.box(x, 0.006, 0.04, 0.12, 0.012, 0.24, color); k.box(x, 0.006, -0.15, 0.1, 0.012, 0.08, color); }
}

/** Banco de metal com barra para algemas. */
export function custodyBench(k: PropKit, w = 2) {
  k.box(0, 0.36, 0, w, 0.07, 0.42, STEEL);
  for (const x of [-w / 2 + 0.15, 0, w / 2 - 0.15]) k.box(x, 0, 0, 0.07, 0.36, 0.34, STEEL_DARK);
  k.box(0, 0.62, -0.2, w, 0.05, 0.05, STEEL_DARK);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) k.box(x, 0.4, -0.2, 0.05, 0.25, 0.05, STEEL_DARK);
  for (const x of [-0.45, 0.4]) { k.box(x, 0.5, -0.16, 0.03, 0.13, 0.03, '#e3e8ec'); k.box(x, 0.47, -0.13, 0.12, 0.03, 0.1, '#e3e8ec'); }
}

/** Mesa do escrivão, de 2 m: computador, leitor de digitais, almofada de tinta e pilha de fichas. Quem usa fica atrás (−z). */
export function clerkDesk(k: PropKit) {
  k.box(0, 0, 0, 1.96, 0.8, 0.72, '#7f4f33');
  for (const x of [-0.49, 0.49]) { k.box(x, 0.12, 0.35, 0.8, 0.56, 0.04, '#a97250'); k.box(x, 0.2, 0.365, 0.62, 0.4, 0.04, '#8d5b3b'); }
  k.box(0, 0.8, 0, 2, 0.06, 0.82, '#d9b98d');
  k.box(-0.35, 0.86, 0.12, 0.24, 0.03, 0.18, DARK);
  k.box(-0.35, 0.89, 0.14, 0.05, 0.1, 0.04, DARK);
  k.box(-0.35, 0.97, 0.12, 0.56, 0.34, 0.05, DARK);
  k.box(-0.35, 0.99, 0.09, 0.5, 0.28, 0.02, '#6fc3ff');
  k.box(-0.35, 0.86, -0.2, 0.44, 0.03, 0.16, '#c5ced5');
  k.box(0.3, 0.86, 0.02, 0.26, 0.1, 0.28, '#39434f');
  k.box(0.3, 0.96, 0.04, 0.17, 0.015, 0.16, '#4be0b4');
  k.box(0.62, 0.86, 0.12, 0.2, 0.03, 0.16, DARK);
  k.box(0.62, 0.89, 0.12, 0.15, 0.01, 0.11, '#4a3c86');
  k.box(0.72, 0.86, -0.18, 0.28, 0.12, 0.34, '#e6cf9a');
  k.box(0.71, 0.98, -0.17, 0.26, 0.02, 0.32, PAPER);
  k.tube(-0.82, 0.86, 0.18, 0.05, 0.045, 0.1, COVERS[1]);
}

/** Cadeira de escritório; encosto em −z. */
export function officeChair(k: PropKit, color = '#2f5f95') {
  for (let i = 0; i < 5; i++) k.leaf(0, 0.05, 0, 0.28, 0.06, (i / 5) * Math.PI * 2, 1.5, DARK);
  k.tube(0, 0.05, 0, 0.035, 0.035, 0.38, STEEL_DARK);
  k.box(0, 0.42, 0, 0.5, 0.09, 0.48, color);
  k.box(0, 0.6, -0.24, 0.46, 0.5, 0.08, color);
  k.box(0, 0.45, -0.25, 0.08, 0.3, 0.04, DARK);
}

/** Mesa executiva de 4 m, vista do lado de quem senta (+z): gavetas dos dois lados e tampo com risque-rabisque. */
export function executiveDesk(k: PropKit) {
  k.box(0, 0.1, -0.4, 3.7, 0.68, 0.06, '#6b4630');
  for (const side of [-1, 1]) {
    k.box(side * 1.6, 0, 0, 0.66, 0.78, 1.05, '#6b4630');
    for (let i = 0; i < 3; i++) {
      k.box(side * 1.6, 0.06 + i * 0.24, 0.53, 0.56, 0.21, 0.03, '#8a5a3c');
      k.box(side * 1.6, 0.16 + i * 0.24, 0.555, 0.16, 0.03, 0.03, '#d9a93c');
    }
  }
  k.box(0, 0.78, 0, 4, 0.08, 1.2, '#8a5a3c');
  k.box(0, 0.86, 0, 3.86, 0.006, 1.06, '#97664a');
}

/** Luminária de banqueiro. */
export function bankerLamp(k: PropKit) {
  k.tube(0, 0, 0, 0.11, 0.13, 0.03, '#c9982f');
  k.tube(0, 0.03, 0, 0.015, 0.015, 0.34, '#d9a93c', 6);
  k.box(0, 0.35, 0.05, 0.42, 0.09, 0.17, '#2e8b62');
  k.box(0, 0.44, 0.05, 0.34, 0.03, 0.11, '#3aa676');
  k.box(0, 0.335, 0.05, 0.36, 0.015, 0.12, '#fff3c9');
}

/** Porta-retrato, virado para +z. */
export function photoFrame(k: PropKit) {
  k.box(0, 0, 0, 0.2, 0.24, 0.03, '#d9a93c');
  k.box(0, 0.025, 0.01, 0.15, 0.19, 0.03, '#bfe0f2');
  for (const [x, h] of [[-0.03, 0.1], [0.035, 0.07]]) { k.box(x, 0.025, 0.02, 0.05, h, 0.02, '#3f6fa5'); k.box(x, 0.025 + h, 0.02, 0.04, 0.04, 0.02, '#c98f68'); }
}

/** Estante cheia: livros, caixas e um troféu. */
export function bookshelf(k: PropKit, w = 1.8, h = 1.75) {
  const [side, back] = ['#5c3a27', '#4a2e1f'];
  k.box(0, 0, -0.2, w, h, 0.05, back);
  for (const x of [-w / 2, 0, w / 2]) k.box(x, 0, 0, 0.06, h, 0.46, side);
  const rows = 4;
  const step = (h - 0.08) / rows;
  for (let r = 0; r <= rows; r++) k.box(0, r * step, 0, w + 0.06, 0.06, 0.48, side);
  for (let r = 0; r < rows; r++) for (const bay of [0, 1]) {
    const y = r * step + 0.06;
    const left = bay ? 0.07 : -w / 2 + 0.07;
    const kind = (r * 2 + bay) % 5;
    if (kind === 3) {
      k.at(left + 0.38, y, 0.05, 0, () => trophy(k, 0.75));
      continue;
    }
    if (kind === 4) { k.box(left + 0.36, y, 0.03, 0.56, 0.24, 0.34, '#c7a26b'); k.box(left + 0.36, y + 0.09, 0.205, 0.2, 0.07, 0.01, PAPER); continue; }
    for (let i = 0; i < 7; i++) k.box(left + 0.05 + i * 0.102, y, 0.04, 0.085, 0.24 + ((i * 7 + r) % 4) * 0.025, 0.28, ['#b5432f', '#3f5f75', '#d9b98d', '#4f7a58', '#6a4a7c'][(i * 2 + r + bay) % 5]);
  }
}

export function trophy(k: PropKit, size = 1) {
  k.box(0, 0, 0, 0.18 * size, 0.09 * size, 0.18 * size, DARK);
  k.tube(0, 0.09 * size, 0, 0.025 * size, 0.05 * size, 0.1 * size, '#d9a93c', 6);
  k.tube(0, 0.19 * size, 0, 0.12 * size, 0.05 * size, 0.18 * size, '#f0c34a', 8);
  for (const x of [-0.13, 0.13]) k.box(x * size, 0.24 * size, 0, 0.03 * size, 0.09 * size, 0.03 * size, '#d9a93c');
}

/** Aparador baixo com cafeteira e troféus. */
export function credenza(k: PropKit) {
  k.box(0, 0, 0, 1.5, 0.66, 0.48, '#6b4630');
  k.box(0, 0.66, 0, 1.58, 0.05, 0.54, '#8a5a3c');
  for (const x of [-0.5, 0, 0.5]) { k.box(x, 0.06, 0.245, 0.45, 0.54, 0.03, '#8a5a3c'); k.box(x + 0.15, 0.32, 0.265, 0.03, 0.12, 0.03, '#d9a93c'); }
  k.box(-0.48, 0.71, 0, 0.28, 0.36, 0.26, DARK);
  k.tube(-0.48, 0.75, 0.16, 0.07, 0.06, 0.13, '#6b3a22');
  k.at(0.06, 0.71, 0, 0, () => trophy(k, 1.1));
  k.at(0.44, 0.71, 0, 0, () => trophy(k, 0.8));
}

/** Cabideiro com casaco e chapéu; sem cores, os da farda. */
export function coatRack(k: PropKit, coat = '#264f86', hat = coat) {
  k.tube(0, 0, 0, 0.2, 0.24, 0.05, WOOD_DARK);
  k.tube(0, 0.05, 0, 0.03, 0.035, 1.75, WOOD_DARK, 6);
  for (let i = 0; i < 4; i++) k.leaf(0, 1.55, 0, 0.28, 0.05, (i / 4) * Math.PI * 2, 0.9, WOOD_DARK);
  k.box(0.17, 0.75, 0.05, 0.16, 0.8, 0.34, coat);
  k.box(0.17, 1.45, 0.05, 0.13, 0.12, 0.24, hat);
  k.box(0.26, 1.2, 0.0, 0.01, 0.07, 0.07, '#f0c34a');
  k.tube(0, 1.76, 0, 0.17, 0.13, 0.09, hat, 10);
  k.tube(0, 1.72, 0, 0.13, 0.13, 0.05, DARK, 10);
}

/** Quatro quadros: diplomas com selo e fotos. */
export function certificates(k: PropKit) {
  [[-0.36, 0.27], [0.36, 0.27], [-0.36, -0.27], [0.36, -0.27]].forEach(([x, y], i) => {
    k.at(x, y, 0, 0, () => {
      frame(k, 0.62, 0.46, i % 3 ? '#bfd3dd' : PAPER, i % 2 ? '#d9a93c' : WOOD_DARK);
      if (i % 3) {
        k.box(0, -0.18, 0.055, 0.5, 0.1, 0.01, '#6f9a62');
        for (const px of [-0.12, 0, 0.12]) { k.box(px, -0.13, 0.062, 0.08, 0.13, 0.01, '#264f86'); k.box(px, 0, 0.062, 0.06, 0.06, 0.01, '#c98f68'); }
      } else {
        k.box(0, 0.09, 0.055, 0.3, 0.035, 0.01, '#264f86');
        for (const ly of [0.03, -0.03]) k.box(0, ly, 0.055, 0.4, 0.018, 0.01, '#9aa3ab');
        k.disc(0.15, -0.1, 0.055, 0.045, 0.02, '#c0392b', 8);
      }
    });
  });
}

/** Persiana meio aberta por cima de uma janela de mesma largura. */
export function blinds(k: PropKit, w: number, h: number) {
  k.box(0, h / 2 - 0.03, 0.08, w + 0.08, 0.09, 0.1, WOOD);
  for (let i = 0; i < 5; i++) k.box(0, h / 2 - 0.12 - i * 0.075, 0.085, w - 0.04, 0.045, 0.05, '#e9dcc3');
}

const PHONE_RED = '#c0392b';
const PHONE_DARK_RED = '#8f2a20';
/** Onde o fone descansa, a partir da base do telefone. */
export const HANDSET_REST = { y: 0.27, z: -0.13 };

/** Telefone de mesa sem o fone: frente inclinada com teclado, luzes de linha, gancho e fio enrolado. */
export function deskPhone(k: PropKit) {
  k.box(0, 0, 0, 0.6, 0.02, 0.52, DARK);
  k.taper(0, 0.02, 0, [0.66, 0.58], [0.54, 0.22], 0.2, PHONE_RED, -0.15);
  k.box(0, 0.22, HANDSET_REST.z - 0.02, 0.46, 0.02, 0.19, PHONE_DARK_RED);
  // Painel na rampa da frente
  k.at(0, 0.122, 0.128, 0, () => {
    k.box(-0.055, 0, 0, 0.36, 0.012, 0.29, DARK);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) k.box(-0.165 + c * 0.11, 0.012, -0.105 + r * 0.07, 0.085, 0.02, 0.05, '#f6f3ea');
    ['#55d67c', '#f0c34a', '#6fc3ff'].forEach((color, i) => k.box(0.195, 0, -0.08 + i * 0.08, 0.07, 0.022, 0.05, color));
  }, 0.58);
  // Gancho
  for (const x of [-0.17, 0.17]) for (const z of [-0.075, 0.075]) k.box(x, 0.23, HANDSET_REST.z + z, 0.07, 0.07, 0.03, DARK);
  // Fio: anéis que saem do lado esquerdo, encostam na mesa e sobem até o fone
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    k.disc(-0.36 - Math.sin(t * Math.PI) * 0.09, 0.05 + t * t * 0.2, 0.12 - t * 0.25, 0.032, 0.012, i % 2 ? DARK : '#4a525c', 7);
  }
}

/** Fone: cabo fino e as duas pontas com bocal. Origem no meio do cabo, deitado em x. */
export function handset(k: PropKit) {
  k.taper(0, 0.05, 0, [0.5, 0.1], [0.4, 0.07], 0.065, '#d94a3a');
  for (const x of [-0.27, 0.27]) {
    k.tube(x, -0.03, 0, 0.07, 0.1, 0.12, '#d94a3a', 10);
    k.tube(x, -0.05, 0, 0.085, 0.085, 0.025, DARK, 10);
    k.tube(x, 0.09, 0, 0.045, 0.07, 0.025, '#e8604e', 10);
  }
}

/** Espelho falso: moldura escura e vidro azulado com reflexos inclinados. */
export function oneWayMirror(k: PropKit, w = 2.6, h = 0.95) {
  k.box(0, -h / 2, 0.02, w, h, 0.06, '#22272d');
  k.box(0, -h / 2 + 0.07, 0.035, w - 0.14, h - 0.14, 0.05, '#6f93a8');
  // Reflexos em degraus, para nenhum sair da moldura
  const rows = 9;
  const step = (h - 0.14) / rows;
  for (const [x, width] of [[-0.85, 0.3], [-0.42, 0.1], [0.55, 0.42]]) {
    for (let r = 0; r < rows; r++) k.box(x + (r - rows / 2) * 0.045, -h / 2 + 0.07 + r * step, 0.05, width, step, 0.03, '#a9cbdb');
  }
  k.box(0, -h / 2 - 0.05, 0.07, w + 0.08, 0.05, 0.14, STEEL_DARK);
}

/** Foto de suspeito presa a um quadro. */
export function pinnedPhoto(k: PropKit, x: number, y: number, s: number, hair: string) {
  k.box(x, y - 0.13 * s, 0.055, 0.22 * s, 0.26 * s, 0.02, PAPER);
  k.box(x, y - 0.08 * s, 0.067, 0.17 * s, 0.18 * s, 0.01, '#8fa3b3');
  k.box(x, y - 0.08 * s, 0.074, 0.13 * s, 0.06 * s, 0.01, '#3b4753');
  k.box(x, y - 0.02 * s, 0.076, 0.07 * s, 0.08 * s, 0.01, '#c98f68');
  k.box(x, y + 0.05 * s, 0.078, 0.08 * s, 0.03 * s, 0.01, hair);
}

/** Linha vermelha do meio do quadro até (x, y), em pedaços pequenos. */
export function redString(k: PropKit, x: number, y: number) {
  for (let i = 0; i <= 14; i++) k.box((x * i) / 14, (y * i) / 14 - 0.012, 0.07, Math.abs(x) / 14 + 0.012, 0.024, 0.012, '#c0392b');
}

/** Quadro da investigação: fotos, bilhetes e linha vermelha ligando tudo ao suspeito do meio. */
export function caseBoard(k: PropKit, w = 1.9, h = 0.8) {
  frame(k, w, h, '#cf9f68', WOOD_DARK);
  const pins: [number, number][] = [[-0.36, 0.2], [-0.32, -0.24], [0.32, 0.24], [0.37, -0.2]];
  for (const [px, py] of pins) redString(k, px * w, py * h);
  pinnedPhoto(k, 0, 0, 1.45, DARK);
  pinnedPhoto(k, pins[0][0] * w, pins[0][1] * h, 1, '#6b3a22');
  pinnedPhoto(k, pins[3][0] * w, pins[3][1] * h, 1, '#b98a3a');
  k.box(pins[1][0] * w, pins[1][1] * h - 0.09, 0.055, 0.26, 0.18, 0.02, '#f5dc6b');
  k.box(pins[2][0] * w, pins[2][1] * h - 0.1, 0.055, 0.3, 0.2, 0.02, PAPER);
  for (let i = 0; i < 3; i++) k.box(pins[2][0] * w, pins[2][1] * h - 0.06 + i * 0.05, 0.067, 0.22, 0.018, 0.008, '#9aa3ab');
}

/** Câmera de vigilância presa à parede, olhando para baixo e para +z. */
export function securityCamera(k: PropKit) {
  k.box(0, -0.07, 0.03, 0.14, 0.14, 0.06, STEEL_DARK);
  k.box(0, -0.02, 0.12, 0.05, 0.05, 0.16, STEEL_DARK);
  k.at(0, -0.04, 0.27, 0, () => {
    k.box(0, 0, 0, 0.18, 0.16, 0.36, '#eef1f3');
    k.box(0, 0.16, 0.03, 0.22, 0.025, 0.42, STEEL);
    k.disc(0, 0.08, 0.19, 0.06, 0.04, DARK, 10);
    k.box(0.06, 0.13, 0.185, 0.025, 0.025, 0.02, '#e0483b');
  }, 0.4);
}

/** Janela alta com grade, para parede externa. */
export function barredWindow(k: PropKit, w = 1.3, h = 0.6) {
  wallWindow(k, w, h);
  for (let i = 0; i < 6; i++) k.box(((i + 0.5) / 6 - 0.5) * (w - 0.1), -h / 2 + 0.03, 0.1, 0.035, h - 0.06, 0.035, '#39434f');
  k.box(0, -0.018, 0.1, w - 0.06, 0.036, 0.04, '#39434f');
}

/** Gravador de rolo. */
export function tapeRecorder(k: PropKit) {
  k.box(0, 0, 0, 0.6, 0.1, 0.42, '#39434f');
  k.box(0, 0.1, 0, 0.56, 0.015, 0.38, STEEL);
  for (const x of [-0.14, 0.14]) {
    k.tube(x, 0.115, -0.05, 0.12, 0.12, 0.03, '#6b3a22', 12);
    k.tube(x, 0.145, -0.05, 0.045, 0.045, 0.012, PAPER, 6);
  }
  ['#e0483b', PAPER, PAPER, PAPER].forEach((color, i) => k.box(-0.15 + i * 0.1, 0.115, 0.14, 0.07, 0.025, 0.05, color));
}

/** Luminária de mesa articulada; a cúpula aponta para −z. */
export function deskLamp(k: PropKit) {
  k.tube(0, 0, 0, 0.12, 0.14, 0.04, DARK, 10);
  k.leaf(0, 0.03, 0, 0.36, 0.04, 0, 0.35, STEEL_DARK);
  k.leaf(0, 0.34, 0.12, 0.32, 0.04, 0, -0.9, STEEL_DARK);
  k.at(0, 0.42, -0.14, 0, () => { k.tube(0, 0, 0, 0.07, 0.17, 0.17, '#f0b83a', 10); k.tube(0, -0.012, 0, 0.14, 0.14, 0.015, '#fff3c9', 10); }, 0.35);
}

/** Bancada de gravação: monitores da câmera, aparelho com luzes e fone. */
export function recordingDesk(k: PropKit) {
  k.box(0, 0.7, 0, 1.7, 0.06, 0.56, WOOD);
  for (const x of [-0.78, 0.78]) k.box(x, 0, 0, 0.06, 0.7, 0.5, STEEL_DARK);
  k.box(0.42, 0.06, 0, 0.6, 0.62, 0.46, '#39434f');
  for (let r = 0; r < 3; r++) {
    k.box(0.42, 0.11 + r * 0.19, 0.235, 0.54, 0.16, 0.02, DARK);
    ['#55d67c', '#f0c34a', '#6fc3ff', '#55d67c'].forEach((color, i) => k.box(0.24 + i * 0.1, 0.17 + r * 0.19, 0.25, 0.05, 0.035, 0.01, color));
  }
  for (const x of [-0.5, 0.08]) {
    k.box(x, 0.76, -0.08, 0.2, 0.04, 0.16, DARK);
    k.box(x, 0.8, -0.1, 0.54, 0.36, 0.06, DARK);
    k.box(x, 0.83, -0.065, 0.48, 0.3, 0.01, '#5f7f8f');
    // A imagem da câmera: a mesa e duas pessoas
    k.box(x, 0.87, -0.058, 0.2, 0.06, 0.008, '#dfe7ec');
    for (const p of [-0.15, 0.15]) { k.box(x + p, 0.87, -0.058, 0.07, 0.11, 0.008, '#28343e'); k.box(x + p, 0.98, -0.058, 0.05, 0.05, 0.008, '#28343e'); }
  }
  k.box(-0.2, 0.76, 0.17, 0.46, 0.025, 0.15, '#c5ced5');
  k.at(0.6, 0.76, 0.06, 0.1, () => tapeRecorder(k), 0);
}

/** Prateleira de aço com caixas de caso etiquetadas. */
export function caseShelf(k: PropKit, w = 1.7) {
  for (const x of [-w / 2, w / 2]) for (const z of [-0.2, 0.2]) k.box(x, 0, z, 0.05, 1.3, 0.05, STEEL_DARK);
  for (let r = 0; r < 3; r++) {
    const y = 0.1 + r * 0.42;
    k.box(0, y, 0, w, 0.04, 0.46, STEEL);
    if (r === 2) { k.at(-0.45, y + 0.04, 0, 0, () => binders(k, 6)); k.at(0.4, y + 0.04, 0, 0, () => paperTray(k)); continue; }
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.54;
      k.box(x, y + 0.04, 0, 0.46, 0.25, 0.38, ['#c7a26b', '#b98f57', '#d3b27e'][(i + r) % 3]);
      k.box(x, y + 0.25, 0, 0.49, 0.05, 0.41, '#e0c495');
      k.box(x, y + 0.1, 0.195, 0.22, 0.1, 0.01, PAPER);
      k.box(x, y + 0.14, 0.202, 0.15, 0.02, 0.01, COVERS[(i + r * 2) % 5]);
    }
  }
}
