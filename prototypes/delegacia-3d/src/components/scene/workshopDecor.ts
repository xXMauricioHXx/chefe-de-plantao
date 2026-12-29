// PROTOTYPE - NOT FOR PRODUCTION
/** Oficina do pátio: galpão aberto, com a parede do fundo cheia e os lados de onde a câmera olha livres. */
import { CONFIG } from '../../config/game.ts';
import { FLEET_YARD } from '../../config/zones.ts';
import { extinguisher } from './cellDecor.ts';
import { propKit, type PropKit } from './propKit.ts';
import { corkBoard, trashBin, wallClock } from './props.ts';

const { xStart: X, xEnd: XE, zStart: N, zEnd: S } = FLEET_YARD.workshop;
const [LEFT, RIGHT] = FLEET_YARD.workshopSpots;
const Y: number = CONFIG.floorHeight;
const WALL_H: number = CONFIG.wall.height;
/** Espessura da parede e da mureta. */
const THICK = 0.2;
const FACE = N + THICK;
/** Meio da faixa entre a última vaga e a mureta leste. */
const SIDE = (RIGHT.xEnd + XE - THICK) / 2;
const EAST = Math.PI / 2;

const BRICK = '#93593f';
const BRICK_LIGHT = '#a96c50';
const BRICK_DARK = '#7a4833';
const CAP: string = CONFIG.colors.wallCap;
const STEEL = '#8d98a3';
const STEEL_DARK = '#59636e';
const DARK = '#2a3038';
const TIRE = '#25282c';
const RED = '#c0402f';
const YELLOW = '#f0b93a';
const BLUE = '#2f5f95';
const WOOD = '#a97250';

export const WORKSHOP_SIGN = { text: 'OFICINA', x: (X + XE) / 2, y: Y + 1.62, z: FACE + 0.05, w: 1.7, h: 0.42 };

/** Parede de tijolo de `w` metros a partir da origem, de frente para +z, com alguns tijolos aparentes. */
function brickWall(k: PropKit, w: number, h: number) {
  k.box(w / 2, 0, -THICK / 2, w, h - 0.1, THICK, BRICK);
  k.box(w / 2, 0, 0.01, w, 0.16, 0.02, BRICK_DARK);
  k.box(w / 2, h - 0.1, -THICK / 2, w + 0.06, 0.1, THICK + 0.08, CAP);
  for (let row = 0; row * 0.22 < h - 0.5; row++) {
    for (let i = 0; i * 0.9 < w - 0.6; i++) {
      const x = 0.3 + i * 0.9 + (row % 3) * 0.28;
      if (x < w - 0.2) k.pane(x, 0.24 + row * 0.22, 0.004, 0.24, 0.09, (i + row) % 3 ? BRICK_DARK : BRICK_LIGHT);
    }
  }
}

/** Altura do vão da estrutura: passa por cima de qualquer viatura. */
const CLEAR = 2.5;

/** Viga de aço em I de `length` metros ao longo de x, a partir da origem. */
function beam(k: PropKit, length: number) {
  for (const y of [0, 0.13]) k.box(length / 2, y, 0, length, 0.03, 0.14, STEEL);
  k.box(length / 2, 0.03, 0, length, 0.1, 0.03, STEEL_DARK);
}

/** Coluna de aço em I, com sapata parafusada. */
function column(k: PropKit, h: number) {
  k.box(0, 0, 0, 0.3, 0.04, 0.3, STEEL_DARK);
  for (const x of [-0.07, 0.07]) k.box(x, 0, 0, 0.03, h, 0.16, STEEL);
  k.box(0, 0, 0, 0.12, h, 0.03, STEEL_DARK);
  for (const y of [0.2, 0.5]) k.box(0, y, 0, 0.18, 0.15, 0.18, YELLOW);
}

/** Bancada de madeira com gavetas, morsa e peças por cima. */
function workbench(k: PropKit) {
  k.box(0, 0.82, 0, 1.9, 0.08, 0.62, WOOD);
  k.box(0, 0.16, 0, 1.7, 0.04, 0.5, STEEL_DARK);
  for (const x of [-0.88, 0.88]) for (const z of [-0.24, 0.24]) k.box(x, 0, z, 0.07, 0.82, 0.07, STEEL_DARK);
  k.box(0.52, 0.2, 0, 0.6, 0.62, 0.52, BLUE);
  for (let i = 0; i < 3; i++) { k.box(0.52, 0.24 + i * 0.19, 0.265, 0.54, 0.16, 0.02, '#3d74b3'); k.box(0.52, 0.33 + i * 0.19, 0.285, 0.2, 0.025, 0.02, CAP); }
  k.box(-0.5, 0.2, 0, 0.5, 0.28, 0.36, '#b98a5a');
  // Morsa
  k.box(-0.62, 0.9, 0.16, 0.2, 0.08, 0.2, DARK);
  for (const z of [0.09, 0.25]) k.box(-0.62, 0.98, z, 0.22, 0.1, 0.05, BLUE);
  k.box(-0.62, 0.93, 0.34, 0.24, 0.025, 0.025, STEEL);
  // Motor aberto, óleo e pano
  k.box(0.02, 0.9, 0, 0.36, 0.2, 0.3, STEEL);
  for (const x of [-0.08, 0.02, 0.12]) k.tube(x, 1.1, 0, 0.04, 0.04, 0.06, DARK);
  k.tube(0.45, 0.9, -0.08, 0.06, 0.06, 0.2, RED, 8);
  k.tube(0.62, 0.9, -0.12, 0.05, 0.05, 0.24, YELLOW, 8);
  k.box(0.72, 0.9, 0.14, 0.24, 0.02, 0.2, '#d9d2c2');
}

/** Painel de ferramentas penduradas, com 1,9 m. */
function toolBoard(k: PropKit) {
  k.box(0, 0, 0.02, 1.9, 0.62, 0.04, '#d8b27c');
  for (const y of [-0.02, 0.62]) k.box(0, y, 0.03, 1.96, 0.04, 0.06, WOOD);
  // Chaves de boca, da maior para a menor
  for (let i = 0; i < 5; i++) {
    const [x, h] = [-0.82 + i * 0.13, 0.4 - i * 0.05];
    k.box(x, 0.52 - h, 0.055, 0.035, h, 0.02, STEEL);
    k.disc(x, 0.52, 0.055, 0.045, 0.025, STEEL, 6);
  }
  // Martelo, serra, chaves de fenda e alicate
  k.box(-0.06, 0.14, 0.055, 0.04, 0.34, 0.03, WOOD);
  k.box(-0.06, 0.46, 0.06, 0.17, 0.07, 0.05, DARK);
  k.box(0.26, 0.38, 0.055, 0.34, 0.09, 0.015, STEEL);
  k.box(0.13, 0.34, 0.06, 0.1, 0.17, 0.03, RED);
  [RED, YELLOW, BLUE].forEach((color, i) => { k.box(0.53 + i * 0.11, 0.36, 0.06, 0.045, 0.16, 0.035, color); k.box(0.53 + i * 0.11, 0.16, 0.055, 0.018, 0.2, 0.018, STEEL); });
  for (const x of [0.14, 0.24]) k.box(x, 0.07, 0.055, 0.03, 0.2, 0.02, RED);
}

/** Pneu deitado, com a roda no meio. */
function flatTire(k: PropKit, y: number) {
  k.tube(0, y, 0, 0.32, 0.35, 0.05, TIRE, 14);
  k.tube(0, y + 0.05, 0, 0.35, 0.35, 0.1, TIRE, 14);
  k.tube(0, y + 0.15, 0, 0.35, 0.32, 0.05, '#33373c', 14);
  k.tube(0, y + 0.17, 0, 0.18, 0.18, 0.04, STEEL, 10);
}

/** Estante com pneus em pé, dois andares. */
function tireRack(k: PropKit) {
  for (const x of [-0.8, 0.8]) for (const z of [-0.22, 0.22]) k.box(x, 0, z, 0.05, 1.5, 0.05, YELLOW);
  for (const y of [0.08, 0.82]) {
    for (const z of [-0.2, 0.2]) k.box(0, y, z, 1.6, 0.05, 0.05, YELLOW);
    for (let i = 0; i < 6; i++) k.at(-0.62 + i * 0.25, y + 0.35, 0, EAST, () => { k.disc(0, 0, 0, 0.31, 0.19, TIRE, 14); k.disc(0, 0, 0, 0.16, 0.2, STEEL, 10); });
  }
}

/** Compressor de ar sobre rodas. */
function compressor(k: PropKit) {
  k.at(0, 0.36, 0, EAST, () => { k.disc(0, 0, 0, 0.21, 0.8, RED, 14); k.disc(0, 0, 0, 0.12, 0.86, '#a03324', 14); });
  for (const x of [-0.28, 0.28]) k.box(x, 0, 0, 0.05, 0.2, 0.34, DARK);
  k.box(-0.14, 0.55, 0, 0.26, 0.22, 0.24, DARK);
  k.tube(0.16, 0.55, 0, 0.09, 0.09, 0.24, STEEL, 10);
  k.disc(0.16, 0.7, 0.1, 0.05, 0.02, CAP, 10);
}

/** Carrinho de ferramentas vermelho, de frente para +z. */
function toolCart(k: PropKit) {
  for (const x of [-0.28, 0.28]) for (const z of [-0.16, 0.16]) k.tube(x, 0, z, 0.05, 0.05, 0.1, DARK);
  k.box(0, 0.1, 0, 0.72, 0.68, 0.46, RED);
  for (let i = 0; i < 4; i++) { k.box(0, 0.14 + i * 0.16, 0.235, 0.66, 0.13, 0.02, '#d65542'); k.box(0, 0.21 + i * 0.16, 0.255, 0.4, 0.025, 0.02, CAP); }
  k.box(0, 0.78, 0, 0.76, 0.04, 0.5, DARK);
  k.box(-0.18, 0.82, 0.02, 0.05, 0.02, 0.34, STEEL);
  k.box(-0.08, 0.82, 0.02, 0.05, 0.02, 0.28, STEEL);
  k.box(0.18, 0.82, 0, 0.24, 0.1, 0.18, YELLOW);
}

/** Tambor de óleo. */
function drum(k: PropKit, color: string) {
  k.tube(0, 0, 0, 0.24, 0.24, 0.78, color, 14);
  for (const y of [0.24, 0.5, 0.76]) k.tube(0, y, 0, 0.255, 0.255, 0.03, STEEL_DARK, 14);
  k.tube(0.1, 0.79, 0, 0.04, 0.04, 0.03, DARK);
}

/** Macaco jacaré, com o cabo para cima. */
function floorJack(k: PropKit) {
  for (const x of [-0.13, 0.13]) k.box(x, 0.05, 0, 0.05, 0.1, 0.66, BLUE);
  for (const z of [-0.28, 0.26]) k.box(0, 0, z, 0.38, 0.1, 0.1, DARK);
  k.box(0, 0.12, 0, 0.12, 0.06, 0.5, YELLOW);
  k.tube(0, 0.18, 0.18, 0.08, 0.08, 0.05, STEEL, 10);
  k.at(0, 0.12, -0.24, 0, () => k.box(0, 0, 0, 0.04, 0.75, 0.04, STEEL), -0.35);
}

function cone(k: PropKit) {
  k.box(0, 0, 0, 0.32, 0.03, 0.32, DARK);
  k.tube(0, 0.03, 0, 0.09, 0.13, 0.16, '#e8672c', 10);
  k.tube(0, 0.19, 0, 0.065, 0.09, 0.1, CAP, 10);
  k.tube(0, 0.29, 0, 0.025, 0.065, 0.16, '#e8672c', 10);
}

/** Coluna do elevador, com os braços recolhidos rente ao chão. `side` 1 = o carro fica a leste. */
function liftPost(k: PropKit, sides: readonly (1 | -1)[]) {
  k.box(0, 0, 0, 0.26, 0.03, 0.6, STEEL_DARK);
  k.box(0, 0, 0, 0.2, 1.9, 0.26, BLUE);
  k.box(0, 1.9, 0, 0.24, 0.08, 0.3, YELLOW);
  k.box(0, 1.2, 0.135, 0.12, 0.2, 0.02, DARK);
  for (const y of [1.33, 1.25]) k.box(0, y, 0.15, 0.04, 0.04, 0.02, y > 1.3 ? '#4cc36a' : RED);
  for (const side of sides) for (const z of [-1, 1]) {
    k.at(side * 0.1, 0.04, z * 0.1, Math.atan2(side * 0.45, z * 0.9), () => { k.box(0, 0, 0.5, 0.1, 0.06, 1, YELLOW); k.tube(0, 0.06, 0.95, 0.08, 0.08, 0.03, DARK, 10); });
  }
}

/** Mancha de óleo no piso. */
function stain(k: PropKit, x: number, z: number, r: number) {
  k.tube(x, Y + 0.01, z, r, r, 0.004, '#3c3a38', 11);
  k.tube(x + r * 0.9, Y + 0.01, z + r * 0.5, r * 0.45, r * 0.45, 0.003, '#3c3a38', 9);
}

/** Construção, elevadores e itens da oficina. As duas vagas ficam livres até as vigas. */
export function workshopDecor() {
  const k = propKit();
  const w = XE - X;
  const stand = (x: number, z: number, draw: () => void, turn = 0) => k.at(x, Y, z, turn, draw);
  const hang = (x: number, y: number, draw: () => void) => k.at(x, Y + y, FACE, 0, draw);

  // Parede do fundo, com pilares, e mureta baixa no lado de onde a câmera olha.
  stand(X, FACE, () => brickWall(k, w, WALL_H));
  for (const x of [X + 0.1, XE - 0.1]) k.box(x, Y, FACE + 0.02, 0.2, WALL_H, 0.1, BRICK_DARK);
  k.box(XE - THICK / 2, Y, (FACE + S) / 2, THICK, 0.3, S - FACE, BRICK);
  k.box(XE - THICK / 2, Y + 0.3, (FACE + S) / 2, THICK + 0.06, 0.07, S - FACE, CAP);
  k.box(X - THICK / 2, Y, FACE + 0.4, THICK, WALL_H - 0.1, 1.2, BRICK);
  k.box(X - THICK / 2, Y + WALL_H - 0.1, FACE + 0.4, THICK + 0.08, 0.1, 1.26, CAP);

  // Estrutura do telhado: colunas nos cantos, vigas em volta e uma no meio, sem telha para se ver dentro.
  const [west, east, back, front] = [X - 0.06, XE - THICK / 2, FACE - THICK / 2, S - 0.2];
  for (const x of [west, east]) { k.box(x, Y + WALL_H, back, 0.14, CLEAR - WALL_H, 0.14, STEEL); stand(x, front, () => column(k, CLEAR)); }
  for (const z of [back, front]) k.at(west - 0.1, Y + CLEAR, z, 0, () => beam(k, east - west + 0.2));
  for (const x of [west, LEFT.xEnd, east]) k.at(x, Y + CLEAR, front, EAST, () => beam(k, front - back));

  // Parede: da esquerda para a direita
  stand(X + 1.2, FACE + 0.36, () => workbench(k));
  hang(X + 1.2, 1.12, () => toolBoard(k));
  hang(X + 2.42, 0, () => extinguisher(k));
  hang(X + 4.75, 1.62, () => wallClock(k));
  hang(X + 5.7, 1.6, () => corkBoard(k, 0.95, 0.5));
  stand(X + 2.95, FACE + 0.3, () => toolCart(k));
  stand(X + 4.45, FACE + 0.3, () => tireRack(k));
  stand(X + 5.95, FACE + 0.32, () => compressor(k));

  // Faixa ao lado da última vaga; tudo baixo, para não tapar a viatura.
  stand(SIDE, 40, () => trashBin(k));
  k.box(SIDE, Y, 41.05, 0.64, 0.08, 1.3, YELLOW);
  k.at(SIDE, Y + 0.08, 40.75, 0, () => drum(k, BLUE));
  k.at(SIDE, Y + 0.08, 41.35, 0, () => drum(k, '#3f7d4f'));
  stand(SIDE, 42.35, () => floorJack(k));
  stand(SIDE, 43.45, () => { for (const y of [0, 0.2, 0.4]) flatTire(k, y); });
  stand(SIDE, 44.3, () => cone(k));

  // Elevador de duas colunas em cada vaga; a do meio serve às duas.
  const mid = (LEFT.zStart + LEFT.zEnd) / 2;
  stand(LEFT.xStart + 0.02, mid, () => liftPost(k, [1]));
  stand(LEFT.xEnd, mid, () => liftPost(k, [1, -1]));
  stand(RIGHT.xEnd - 0.02, mid, () => liftPost(k, [-1]));

  // Piso: manchas, ralo e faixa amarela e preta na entrada
  stain(k, LEFT.xStart + 1.7, 40.6, 0.32);
  stain(k, RIGHT.xStart + 1.2, 43.1, 0.26);
  stain(k, RIGHT.xStart + 1.9, 40.3, 0.18);
  const stripes = Math.round((RIGHT.xEnd - LEFT.xStart) / 0.4);
  for (let i = 0; i < stripes; i++) k.box(LEFT.xStart + 0.2 + i * 0.4, Y + 0.008, S - 0.2, 0.4, 0.012, 0.22, i % 2 ? DARK : YELLOW);
  return k.build();
}
