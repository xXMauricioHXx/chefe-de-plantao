// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import { propKit, type PropKit } from './propKit.ts';
import { cityMap, corkBoard, deskPhone, handset, HANDSET_REST, microphone, officeChair, plant, wallClock, wallWindow, waterCooler } from './props.ts';

const Y: number = CONFIG.floorHeight;
const FACE = CONFIG.wall.thickness;
const HANG = CONFIG.wall.back * 0.65;
const EAST = Math.PI / 2;

const DARK = '#2a3038';
const PANEL = '#39434f';
const STEEL = '#aeb6be';
const STEEL_DARK = '#7d8790';
const PAPER = '#f6f3ea';
const LIGHTS = ['#55d67c', '#f0c34a', '#6fc3ff', '#e0483b'];

/** Fone de cabeça com microfone, deitado na mesa. */
function headset(k: PropKit) {
  for (const x of [-0.1, 0.1]) k.tube(x, 0, 0, 0.055, 0.055, 0.06, DARK, 8);
  k.box(0, 0.01, -0.13, 0.18, 0.035, 0.035, STEEL_DARK);
  for (const x of [-0.1, 0.1]) k.box(x, 0.01, -0.07, 0.03, 0.035, 0.13, STEEL_DARK);
  k.box(-0.06, 0.01, 0.09, 0.1, 0.02, 0.02, DARK);
}

/** Tela em pé: onda de áudio ou lista de viaturas. */
function monitor(k: PropKit, wave: boolean) {
  k.box(0, 0, 0, 0.5, 0.38, 0.06, DARK);
  k.box(0, 0.03, 0.03, 0.44, 0.32, 0.01, wave ? '#17324a' : '#cfe8f6');
  if (wave) [0.06, 0.14, 0.24, 0.1, 0.2, 0.27, 0.12, 0.05].forEach((h, i) => k.box(-0.175 + i * 0.05, 0.19 - h / 2, 0.037, 0.03, h, 0.01, '#6fe3b0'));
  else for (let r = 0; r < 4; r++) { k.box(-0.16, 0.08 + r * 0.065, 0.037, 0.05, 0.04, 0.01, LIGHTS[r]); k.box(0.04, 0.085 + r * 0.065, 0.037, 0.28, 0.025, 0.01, '#3f6fa5'); }
}

/** Rádio de mão em pé no carregador. */
function handheld(k: PropKit) {
  k.box(0, 0, 0, 0.15, 0.05, 0.14, STEEL_DARK);
  k.box(0, 0.04, 0, 0.1, 0.2, 0.07, DARK);
  k.box(0, 0.15, 0.037, 0.07, 0.05, 0.01, '#6fe3b0');
  k.box(-0.03, 0.24, 0, 0.02, 0.13, 0.02, DARK);
  k.box(0.05, 0, 0.072, 0.025, 0.025, 0.01, '#55d67c');
}

/** Equipamentos por nível. x = 0 no centro; z = 0 na face da parede do fundo. */
export const RADIO_STATIONS = {
  /** Cada nível traz mais uma tela e mais uma caixa de som. */
  radio_console: (k: PropKit, n: number) => {
    for (const x of [-1, 1]) {
      k.box(x, 0, 0.62, 0.4, 0.74, 0.8, PANEL);
      for (let r = 0; r < 3; r++) k.box(x, 0.08 + r * 0.21, 1.025, 0.32, 0.17, 0.02, '#4b5764');
    }
    k.box(0, 0.12, 0.3, 1.7, 0.6, 0.06, PANEL);
    k.box(0, 0.74, 0.62, 2.5, 0.06, 1, STEEL);
    // Torre de rádio atrás, com botões giratórios e luzes
    k.box(0, 0.8, 0.27, 2.4, 0.3, 0.3, DARK);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.39;
      k.box(x, 0.83, 0.425, 0.35, 0.24, 0.015, PANEL);
      k.disc(x - 0.09, 0.95, 0.44, 0.05, 0.03, STEEL, 10);
      for (let l = 0; l < 3; l++) k.box(x + 0.03 + l * 0.05, 0.98, 0.437, 0.03, 0.03, 0.01, LIGHTS[(i + l) % 4]);
      k.box(x + 0.08, 0.88, 0.437, 0.13, 0.04, 0.01, i % 2 ? '#6fe3b0' : '#f0c34a');
    }
    for (let i = 0; i <= n; i++) k.at((i - n / 2) * 0.56, 1.13, 0.27, 0, () => monitor(k, i % 2 === 0));
    // Mesa de controle inclinada
    k.at(0, 0.8, 0.76, 0, () => {
      k.box(0, 0, 0, 1.1, 0.05, 0.38, DARK);
      for (let c = 0; c < 8; c++) {
        k.box(-0.46 + c * 0.13, 0.05, 0.05, 0.02, 0.006, 0.22, STEEL_DARK);
        k.box(-0.46 + c * 0.13, 0.05, 0.05 + ((c * 5) % 4 - 1.5) * 0.045, 0.07, 0.03, 0.045, PAPER);
        k.box(-0.46 + c * 0.13, 0.05, -0.13, 0.07, 0.02, 0.05, LIGHTS[c % 4]);
      }
    }, 0.12);
    k.at(-0.75, 0.8, 0.72, 0.3, () => microphone(k));
    k.at(0.82, 0.8, 0.82, -0.4, () => headset(k));
    k.tube(1.12, 0.8, 0.95, 0.05, 0.04, 0.1, '#264f86');
    // Caixas de som na parede, acima das telas
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * 0.7, 1.62, 0, 0, () => {
      k.box(0, 0, 0.08, 0.46, 0.22, 0.16, DARK);
      for (const x of [-0.1, 0.1]) { k.disc(x, 0.11, 0.165, 0.08, 0.02, STEEL_DARK, 12); k.disc(x, 0.11, 0.175, 0.04, 0.02, PANEL, 10); }
    });
    k.at(-0.85, 0, 1.75, Math.PI + 0.5, () => officeChair(k));
  },
  /** Um telefone por nível, cada um com o seu bloco de anotações. */
  phone_lines: (k: PropKit, n: number) => {
    for (const x of [-1.24, 1.24]) k.box(x, 0, 0.6, 0.06, 0.7, 0.8, '#b9c1c8');
    k.box(0, 0.25, 0.24, 2.44, 0.45, 0.05, '#cdd4da');
    k.box(0, 0.7, 0.6, 2.62, 0.06, 0.94, '#f1f3f4');
    k.box(0, 0.68, 1.06, 2.62, 0.08, 0.03, '#3f6fa5');
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.86;
      if (i < n) {
        k.at(x + 0.06, 0.76, 0.52, 0, () => { deskPhone(k); k.at(0, HANDSET_REST.y, HANDSET_REST.z, 0, () => handset(k)); });
        k.box(x + 0.02, 0.76, 0.94, 0.24, 0.015, 0.18, '#f5dc6b');
        k.box(x + 0.18, 0.76, 0.94, 0.02, 0.018, 0.16, '#264f86');
      } else {
        // Lugar à espera da próxima linha: a tomada e uma pilha de papel
        k.box(x, 0.76, 0.3, 0.14, 0.05, 0.08, STEEL_DARK);
        k.box(x, 0.76, 0.65, 0.3, 0.05, 0.38, PAPER);
      }
      if (i) k.box(x - 0.46, 0.76, 0.36, 0.03, 0.3, 0.4, '#8fb0cc');
    }
    k.at(0.8, 0, 1.75, Math.PI - 0.5, () => officeChair(k));
  },
  /** Mapa grande: cada nível marca mais viaturas e carrega mais rádios de mão. */
  city_map: (k: PropKit, n: number) => {
    k.at(0, HANG + 0.06, 0, 0, () => {
      cityMap(k, 2.3, 1.1);
      [[-0.85, 0.28], [0.3, -0.28], [0.75, 0.3], [-0.15, 0.3], [-0.6, -0.3], [0.05, 0.02]].slice(0, n * 2).forEach(([x, y], i) => {
        k.box(x, y - 0.07, 0.08, 0.2, 0.09, 0.03, i % 2 ? '#264f86' : '#f6f3ea');
        k.box(x, y + 0.02, 0.08, 0.11, 0.05, 0.03, '#8fc6ea');
        k.box(x, y + 0.07, 0.08, 0.06, 0.03, 0.03, '#e0483b');
      });
    });
    k.box(0, 0, 0.2, 2.3, 0.56, 0.34, PANEL);
    for (const x of [-0.76, 0, 0.76]) { k.box(x, 0.05, 0.375, 0.7, 0.45, 0.02, '#4b5764'); k.box(x, 0.4, 0.39, 0.2, 0.03, 0.02, STEEL); }
    k.box(0, 0.56, 0.21, 2.36, 0.04, 0.4, STEEL);
    for (let i = 0; i < n * 2; i++) k.at((i - (n * 2 - 1) / 2) * 0.32, 0.6, 0.24, 0, () => handheld(k));
  },
};

export const RADIO_SIGN = { text: 'CENTRAL DE RÁDIO', w: 2.1, h: 0.36 };

/** Armário de rádio com antena e módulos acesos. */
function radioRack(k: PropKit) {
  k.box(0, 0, 0, 0.7, 1.5, 0.55, DARK);
  for (let r = 0; r < 7; r++) {
    k.box(0, 0.07 + r * 0.2, 0.28, 0.62, 0.17, 0.02, r % 3 === 1 ? '#4b5764' : PANEL);
    for (let i = 0; i < 4; i++) k.box(-0.24 + i * 0.07, 0.13 + r * 0.2, 0.295, 0.04, 0.04, 0.01, LIGHTS[(i + r) % 3]);
    k.box(0.16, 0.12 + r * 0.2, 0.295, 0.2, 0.06, 0.01, STEEL_DARK);
  }
  k.tube(0.2, 1.5, 0, 0.012, 0.02, 0.42, STEEL, 6);
  k.box(-0.12, 1.5, 0, 0.28, 0.08, 0.3, STEEL_DARK);
}

/** O que a sala tem em qualquer nível: carpete, armário de rádio, janela e enfeites. A sala é sempre a mesma, na ala oeste. */
export function radioDecor({ bounds: { xStart: X, xEnd: E, zStart: N } }: ZoneConfig) {
  const k = propKit();
  const middle = (X + E) / 2;
  k.box(middle, Y, N + 2.45, 8, 0.012, 2.2, '#8fa5ba');
  k.box(middle, Y + 0.003, N + 2.45, 7.84, 0.012, 2.04, '#3f5268');
  k.at(X + 0.62, Y, N + 0.6, 0, () => plant(k, 0.85));
  k.at(X + 3.52, Y + HANG + 0.32, N + FACE, 0, () => wallClock(k));
  // Parede oeste, a única que dá para fora
  k.at(X + FACE, Y + HANG + 0.12, N + 1.6, EAST, () => wallWindow(k, 1.2, 0.8));
  k.at(X + 0.5, Y, N + 2.7, EAST, () => radioRack(k));
  k.at(X + FACE, Y + HANG + 0.15, N + 3.65, EAST, () => corkBoard(k, 0.95, 0.7));
  k.at(X + 0.45, Y, N + 3.5, EAST, () => waterCooler(k));
  return k.build();
}
