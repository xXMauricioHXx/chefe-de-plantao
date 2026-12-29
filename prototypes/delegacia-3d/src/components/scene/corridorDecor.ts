// PROTOTYPE - NOT FOR PRODUCTION
/** Enfeites do corredor. Ficam na parede das salas do oeste e na do fundo: a do leste esconde o que se encosta nela. */
import { CONFIG } from '../../config/game.ts';
import type { ExpansionStage } from '../../config/zones.ts';
import { extinguisher } from './cellDecor.ts';
import { propKit, type PropKit } from './propKit.ts';
import { certificates, cityMap, corkBoard, magazineRack, plant, securityCamera, trashBin, vendingMachine, wallClock, wantedPoster, waterCooler } from './props.ts';

const Y: number = CONFIG.floorHeight;
const HANG = CONFIG.wall.back * 0.65;
const EAST = Math.PI / 2;
/** Face da parede das salas do oeste e da parede do fundo. */
const WEST_FACE = 10;
const NORTH_FACE = -3;
const POT = '#e8e2d6';

/** Banco de madeira com pés de metal, de 1,9 m. */
function hallBench(k: PropKit) {
  for (const z of [-0.12, 0.02, 0.16]) k.box(0, 0.4, z, 1.9, 0.05, 0.12, '#a97250');
  for (const y of [0.56, 0.72]) k.box(0, y, -0.2, 1.9, 0.12, 0.04, '#a97250');
  for (const x of [-0.75, 0.75]) { k.box(x, 0, 0.02, 0.06, 0.4, 0.42, '#2a3038'); k.box(x, 0.36, -0.2, 0.06, 0.5, 0.05, '#2a3038'); }
}

/** Retrato emoldurado de um policial. */
function portrait(k: PropKit, skin: string, hair: string) {
  k.box(0, -0.27, 0.02, 0.42, 0.54, 0.04, '#d9a93c');
  k.box(0, -0.23, 0.03, 0.34, 0.46, 0.04, '#bfd3dd');
  k.box(0, -0.23, 0.052, 0.28, 0.17, 0.01, '#264f86');
  k.box(0, -0.08, 0.055, 0.15, 0.17, 0.012, skin);
  k.box(0, 0.06, 0.058, 0.2, 0.06, 0.012, hair);
  k.box(0.07, -0.13, 0.06, 0.03, 0.03, 0.01, '#f0c34a');
}

/** Trechos do corredor, com a etapa em que cada um abre. */
const PARTS: readonly { stage: ExpansionStage; draw: (k: PropKit, wall: (z: number, y: number, draw: () => void) => void, floor: (z: number, draw: () => void) => void) => void }[] = [
  {
    stage: 0,
    draw: (k, wall, floor) => {
      // Ao lado das catracas
      floor(23.5, () => plant(k, 0.95, POT));
      wall(24, 0, () => extinguisher(k));
      // Entre a Sala do Chefe e a Central de Rádio
      floor(18.5, () => trashBin(k));
      floor(20, () => hallBench(k));
      floor(21.45, () => plant(k, 0.85, POT));
      [['#c98f68', '#2a3038'], ['#8a5a3c', '#264f86'], ['#e0b08c', '#6b3a22']].forEach(([skin, hair], i) => wall(20.55 - i * 0.55, HANG + 0.12, () => portrait(k, skin, hair)));
      wall(21.75, 1.72, () => securityCamera(k));
      // Entre a Central de Rádio e o Interrogatório
      floor(16.5, () => plant(k, 0.85, POT));
      floor(15.5, () => waterCooler(k));
      floor(14.5, () => trashBin(k));
      wall(14.75, HANG + 0.12, () => corkBoard(k, 1.1, 0.75));
      wall(16.75, 1.72, () => securityCamera(k));
    },
  },
  {
    stage: 2,
    draw: (k, wall, floor) => {
      // Entre o Interrogatório e os Detetives
      floor(11.45, () => plant(k, 0.95, POT));
      floor(10.3, () => vendingMachine(k));
      floor(9.5, () => trashBin(k));
      wall(9.2, HANG + 0.12, () => wantedPoster(k, '#6b3a22'));
      wall(8.65, HANG + 0.12, () => wantedPoster(k));
      wall(11.75, 1.72, () => securityCamera(k));
      // Entre os Detetives e Provas
      floor(6.5, () => magazineRack(k));
      floor(5, () => hallBench(k));
      floor(3.55, () => plant(k, 0.85, POT));
      wall(5, HANG + 0.15, () => cityMap(k, 1.5, 0.75));
      wall(6.55, HANG + 0.3, () => wallClock(k));
      // Depois de Provas
      floor(1.3, () => plant(k, 0.95, POT));
      floor(0.55, () => trashBin(k));
      wall(1.75, 1.72, () => securityCamera(k));
    },
  },
  {
    stage: 4,
    draw: (k) => {
      const north = (x: number, y: number, draw: () => void) => k.at(x, Y + y, NORTH_FACE, 0, draw);
      const byNorth = (x: number, draw: () => void) => k.at(x, Y, NORTH_FACE + 0.45, 0, draw);
      byNorth(8.6, () => plant(k, 1.05, POT));
      byNorth(9.45, () => trashBin(k));
      north(9.9, 0, () => extinguisher(k));
      north(9.05, 1.72, () => securityCamera(k));
      byNorth(14, () => hallBench(k));
      north(14, HANG + 0.12, () => certificates(k));
      byNorth(15.45, () => plant(k, 1.05, POT));
    },
  },
];

/** Tudo o que enfeita as partes do corredor já abertas até a etapa `reach`. */
export function corridorDecor(reach: ExpansionStage) {
  const k = propKit();
  const wall = (z: number, y: number, draw: () => void) => k.at(WEST_FACE, Y + y, z, EAST, draw);
  const floor = (z: number, draw: () => void) => k.at(WEST_FACE + 0.42, Y, z, EAST, draw);
  for (const part of PARTS) if (part.stage <= reach) part.draw(k, wall, floor);
  return k.build();
}
