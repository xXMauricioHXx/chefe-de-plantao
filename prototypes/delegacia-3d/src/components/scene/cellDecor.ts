// PROTOTYPE - NOT FOR PRODUCTION
/** Celas, corredor dos guardas e passagem até o Fichamento. */
import { CONFIG } from '../../config/game.ts';
import { SLOTS } from '../../config/waypoints.ts';
import { ZONES } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { corkBoard, custodyBench, paperTray, trashBin, wallClock } from './props.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const HEIGHT = CONFIG.wall.inner;
const EAST = Math.PI / 2;
const { xStart: X } = ZONES.find((z) => z.id === 'cells')!.bounds;
const [STEEL, STEEL_DARK, DARK, WHITE, RED, YELLOW] = ['#aeb6be', '#7d8790', '#2a3038', '#eef1f3', '#c0392b', '#f0c34a'];
const BLANKETS = ['#c56a3a', '#5f7f9c', '#7a8a5c'];

/** Distância entre um colchão e o de cima (m). */
const BUNK_GAP = 0.55;

export const CELLS = SLOTS.filter((s) => s.cell?.bed === 1).map((s) => {
  const north = s.z < s.guard!.z;
  return {
    id: s.id, zoneId: s.zoneId, x: s.x, z: s.z,
    /** +1 = a grade fica ao sul da cama. */
    front: north ? 1 : -1,
    /** Cama no fundo, junto da parede. */
    bedZ: north ? s.z - 1.4 : s.z + 2.5,
    barsZ: north ? s.z + 2.5 : s.z - 0.5,
    /** Face da parede oeste da cela: a da cela 1 é a parede da ala; as outras são divisórias no meio do tile. */
    wallX: s.x - 1 === X ? X + FACE : s.x - 0.5 + FACE / 2,
    number: Number(s.id.split('_')[1]),
  };
});
export type Cell = (typeof CELLS)[number];

/** Placa em cima da porta da cela. */
export const cellSign = (c: Cell) => ({ text: `CELA ${c.number}`, x: c.x + 0.5, y: Y + HEIGHT + 0.22, z: c.barsZ + 0.08, w: 0.95, h: 0.28 });

/** Beliche de aço com `beds` andares; frente em +z. Origem no meio, no chão. */
function bunk(k: PropKit, beds: number, seed: number) {
  const top = 0.62 + (beds - 1) * BUNK_GAP + (beds > 1 ? 0.12 : 0);
  for (const x of [-0.84, 0.84]) for (const z of [-0.31, 0.31]) k.box(x, 0, z, 0.06, top, 0.06, STEEL_DARK);
  for (let i = 0; i < beds; i++) {
    const y = 0.32 + i * BUNK_GAP;
    k.box(0, y, 0, 1.7, 0.07, 0.68, STEEL);
    k.box(0, y + 0.07, 0, 1.6, 0.11, 0.6, WHITE);
    for (let s = 0; s < 4; s++) k.box(-0.12 - s * 0.14, y + 0.072, 0.301, 0.05, 0.106, 0.004, '#8fa9c4');
    k.box(0.27, y + 0.09, 0.005, 1.04, 0.11, 0.63, BLANKETS[(i + seed) % 3]);
    k.box(-0.21, y + 0.19, 0.005, 0.12, 0.025, 0.63, '#f6f3ea');
    k.box(-0.58, y + 0.18, 0, 0.32, 0.08, 0.44, '#ffffff');
    if (i > 0) k.box(0.1, y + 0.2, 0.32, 1, 0.04, 0.03, STEEL_DARK);
  }
  for (const x of [-0.84, 0.84]) k.box(x, top - 0.06, 0, 0.05, 0.05, 0.62, STEEL_DARK);
  if (beds > 1) {
    for (const x of [0.52, 0.78]) k.box(x, 0, 0.36, 0.035, top, 0.035, STEEL_DARK);
    for (let y = 0.2; y < top - 0.1; y += 0.24) k.box(0.65, y, 0.36, 0.26, 0.03, 0.03, STEEL);
  }
}

/** Vaso de aço com caixa e pia em cima; encostado na parede, frente em +z. */
function toilet(k: PropKit) {
  k.box(0, 0, 0.1, 0.36, 0.78, 0.18, STEEL);
  k.box(0, 0.78, 0.12, 0.4, 0.06, 0.24, STEEL_DARK);
  k.box(0, 0.835, 0.13, 0.28, 0.01, 0.15, '#59636e');
  k.box(0, 0.84, 0.05, 0.03, 0.1, 0.03, WHITE);
  k.tube(0, 0, 0.32, 0.15, 0.11, 0.36, STEEL, 10);
  k.tube(0, 0.36, 0.32, 0.17, 0.16, 0.035, WHITE, 10);
  k.tube(0, 0.39, 0.32, 0.1, 0.1, 0.012, '#59636e', 10);
}

/** Riscos na parede contando os dias: grupos de quatro cortados por um traço. */
function tally(k: PropKit, groups: number) {
  for (let g = 0; g < groups; g++) {
    const x = (g - (groups - 1) / 2) * 0.27;
    for (let i = 0; i < 4; i++) k.box(x - 0.075 + i * 0.05, -0.08, 0.006, 0.014, 0.17, 0.008, '#e9e3d6');
    k.leaf(x + 0.11, -0.07, 0.008, 0.26, 0.018, 0, 0, '#e9e3d6');
  }
}

/** Uma cela com o número de camas dado. */
export function cellGeometry(c: Cell, beds: number) {
  const k = propKit();
  k.at(c.x + 1, Y, c.bedZ, c.front > 0 ? 0 : Math.PI, () => bunk(k, beds, c.number));
  // Parede oeste, a que a câmera vê: vaso, prateleira e riscos
  const near = c.front > 0 ? c.z - 0.45 : c.z + 1.05;
  k.at(c.wallX, Y, near, EAST, () => toilet(k));
  k.at(c.wallX, Y + 1.25, near + 0.85, EAST, () => tally(k, 2 + (c.number % 2)));
  k.at(c.wallX, Y + 1.3, near, EAST, () => {
    k.box(0, 0, 0.09, 0.46, 0.03, 0.17, STEEL_DARK);
    k.box(-0.12, 0.03, 0.09, 0.05, 0.17, 0.12, '#3f6fa5');
    k.box(-0.06, 0.03, 0.09, 0.05, 0.14, 0.12, RED);
    k.tube(0.1, 0.03, 0.09, 0.04, 0.035, 0.09, YELLOW);
  });
  // Porta: batentes e travessa
  const z = c.barsZ;
  for (const x of [c.x + 0.02, c.x + 0.98]) k.box(x, Y, z, 0.08, HEIGHT, 0.12, '#595654');
  k.box(c.x + 0.5, Y + HEIGHT, z, 1.04, 0.08, 0.13, '#595654');
  // Trilho por onde a porta corre
  for (const y of [Y, Y + HEIGHT - 0.05]) k.box(c.x + 1, y, z + c.front * 0.11, 1.96, 0.04, 0.07, STEEL_DARK);
  return k.build();
}

/** Tile da porta. */
export const cellDoor = (c: Cell) => ({ x: c.x, z: c.barsZ - 0.5 });
/** Quanto a porta corre para o lado, por trás das grades fixas (m). */
export const GATE_SLIDE = 0.92;
/** Luz em cima do batente: vermelha com a porta trancada, verde com ela aberta. */
export const gateLight = (c: Cell) => [c.x + 0.98, Y + HEIGHT + 0.15, c.barsZ] as const;

/** Porta de correr fechada: grade clara com chapa e fechadura. */
export function gateGeometry(c: Cell) {
  const k = propKit();
  k.at(c.x + 0.5, Y + 0.04, c.barsZ + c.front * 0.11, 0, () => {
    const h = HEIGHT - 0.09;
    for (let i = 0; i < 6; i++) k.tube(-0.4 + i * 0.16, 0, 0, 0.028, 0.028, h, STEEL, 6);
    for (const y of [0.02, 0.92, h - 0.07]) k.box(0, y, 0, 0.92, 0.06, 0.05, STEEL_DARK);
    k.box(-0.3, 0.8, 0, 0.24, 0.3, 0.07, '#59636e');
    for (const side of [-1, 1]) { k.box(-0.3, 0.98, side * 0.04, 0.07, 0.07, 0.012, YELLOW); k.box(-0.3, 0.86, side * 0.045, 0.14, 0.035, 0.03, STEEL); }
  });
  return k.build();
}

export const CELLS_SIGN = { text: 'CELAS', x: X + FACE + 0.05, y: Y + 1.6, z: 22.4, w: 1.2, h: 0.4, rotationY: EAST };

/** Mesa estreita do carcereiro, com as câmeras. */
function guardDesk(k: PropKit) {
  k.box(0, 0.74, 0, 1.6, 0.05, 0.62, '#c99663');
  k.box(-0.55, 0, 0, 0.42, 0.74, 0.54, '#7f4f33');
  for (let i = 0; i < 3; i++) { k.box(-0.55, 0.06 + i * 0.22, 0.275, 0.35, 0.19, 0.02, '#a97250'); k.box(-0.55, 0.15 + i * 0.22, 0.295, 0.12, 0.025, 0.02, YELLOW); }
  k.box(0.74, 0, 0, 0.06, 0.74, 0.54, '#7f4f33');
  for (const x of [-0.05, 0.42]) {
    k.box(x, 0.79, -0.1, 0.16, 0.05, 0.14, DARK);
    k.box(x, 0.84, -0.1, 0.44, 0.33, 0.05, DARK);
    // Quatro câmeras por tela
    for (const [i, [cx, cy]] of [[-0.1, 0.02], [0.1, 0.02], [-0.1, 0.165], [0.1, 0.165]].entries()) {
      k.box(x + cx, 0.84 + cy, -0.07, 0.185, 0.13, 0.012, i % 3 ? '#8fb7a4' : '#7fa3b8');
      k.box(x + cx, 0.84 + cy, -0.062, 0.03, 0.07, 0.012, i % 2 ? '#c56a3a' : DARK);
    }
  }
  k.box(0.18, 0.79, 0.17, 0.42, 0.025, 0.14, '#c5ced5');
  k.at(-0.55, 0.79, 0.02, 0, () => paperTray(k));
}

/** Armários com os pertences dos detentos, numerados. */
function lockers(k: PropKit) {
  k.box(0, 0, -0.01, 1.6, 1.7, 0.48, '#4d6b86');
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) {
    const [x, y] = [-0.6 + c * 0.4, 0.06 + r * 0.55];
    k.box(x, y, 0.235, 0.36, 0.5, 0.025, (c + r) % 5 === 1 ? '#7d9cb8' : '#6888a5');
    for (let v = 0; v < 3; v++) k.box(x, y + 0.4 - v * 0.04, 0.25, 0.2, 0.014, 0.01, '#3b5268');
    k.box(x - 0.08, y + 0.2, 0.25, 0.12, 0.07, 0.01, WHITE);
    k.box(x + 0.12, y + 0.18, 0.255, 0.035, 0.09, 0.02, YELLOW);
  }
}

export function extinguisher(k: PropKit) {
  k.tube(0, 0.55, 0.12, 0.08, 0.08, 0.42, RED, 10);
  k.tube(0, 0.97, 0.12, 0.03, 0.07, 0.06, DARK, 8);
  k.box(0.04, 1, 0.12, 0.15, 0.04, 0.03, DARK);
  k.box(0, 0.7, 0.2, 0.09, 0.12, 0.01, WHITE);
  k.box(0, 1.25, 0.015, 0.24, 0.24, 0.02, RED);
  k.leaf(0, 1.28, 0.03, 0.18, 0.09, 0, 0, WHITE);
}

/** Quadro de chaves, uma por cela. */
function keyCabinet(k: PropKit) {
  k.box(0, -0.25, 0.04, 0.62, 0.5, 0.08, STEEL_DARK);
  k.box(0, -0.21, 0.05, 0.54, 0.42, 0.075, '#e9e3d6');
  for (let i = 0; i < 6; i++) {
    const [x, y] = [-0.17 + (i % 3) * 0.17, i < 3 ? 0.1 : -0.09];
    k.box(x, y, 0.095, 0.05, 0.03, 0.03, DARK);
    if (i < 5) { k.disc(x, y - 0.03, 0.1, 0.028, 0.015, YELLOW, 8); k.box(x, y - 0.1, 0.1, 0.016, 0.06, 0.012, YELLOW); }
  }
}

/** Câmera de segurança no alto da parede. */
function securityCamera(k: PropKit) {
  k.box(0, 0, 0.03, 0.1, 0.1, 0.06, STEEL_DARK);
  k.box(0, 0.03, 0.12, 0.04, 0.04, 0.16, STEEL_DARK);
  k.at(0, 0, 0.26, 0.5, () => { k.box(0, 0, 0, 0.13, 0.12, 0.28, WHITE); k.box(0, 0.02, 0.145, 0.09, 0.08, 0.02, DARK); k.box(0.04, 0.09, 0.156, 0.02, 0.02, 0.01, RED); }, 0.25);
}

/** O que fica no corredor e na passagem, abertos desde o começo. Tudo na faixa da parede oeste, em que ninguém anda. */
export function custodyDecor() {
  const k = propKit();
  const west = (z: number, y: number, draw: () => void) => k.at(X + FACE, y, z, EAST, draw);
  const byWest = (z: number, draw: () => void) => k.at(X + 0.53, Y, z, EAST, draw);
  west(20.45, Y, () => extinguisher(k));
  west(21.1, Y + 1.35, () => keyCabinet(k));
  byWest(22.4, () => guardDesk(k));
  west(23.55, Y + 1.72, () => securityCamera(k));
  byWest(24.75, () => lockers(k));
  west(27, Y + 1.35, () => corkBoard(k, 1.3, 0.85));
  byWest(27, () => custodyBench(k, 1.8));
  west(28.35, Y + 1.5, () => wallClock(k));
  byWest(28.4, () => trashBin(k));

  // Linhas amarelas: limite para quem passa em frente às grades
  k.box(20.4, Y, 19.12, 6.4, 0.012, 0.08, YELLOW);
  k.box(20.9, Y, 20.88, 5.4, 0.012, 0.08, YELLOW);
  return k.build();
}
