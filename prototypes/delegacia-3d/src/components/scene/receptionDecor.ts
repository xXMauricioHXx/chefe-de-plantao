// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import { COUNTERS, SLOTS } from '../../config/waypoints.ts';
import { ZONES } from '../../config/zones.ts';
import { propKit } from './propKit.ts';
import { badge, binders, cityMap, corkBoard, fileCabinet, flag, gatePost, magazineRack, microphone, paperTray, plant, printer, sideTable, trashBin, vendingMachine, wallClock, wallWindow, waterCooler, waitingChair } from './props.ts';

const Y: number = CONFIG.floorHeight;
const { xStart: X, zStart: N, zEnd: S } = ZONES.find((z) => z.id === 'reception')!.bounds;
const FACE = CONFIG.wall.thickness;
/** Altura do meio dos quadros. */
const HANG = Y + CONFIG.wall.back * 0.62;
const EAST = Math.PI / 2;
/** Meio da faixa livre entre a face da parede e o primeiro tile em que se anda. */
const STRIP = 0.6;

/** Onde fica a placa com o nome, na parede do fundo. */
export const RECEPTION_SIGN = { x: X + 6.95, y: Y + CONFIG.wall.back * 0.66, z: N + FACE + 0.05, w: 1.8, h: 0.5 };

/**
 * Cenário fixo da Recepção. Tudo o que toca o chão fica na faixa de tiles de parede,
 * em que ninguém anda, então as rotas não mudam.
 */
export function receptionDecor() {
  const k = propKit();
  const north = (x: number, draw: () => void) => k.at(X + x, HANG, N + FACE, 0, draw);
  const west = (z: number, draw: () => void) => k.at(X + FACE, HANG, N + z, EAST, draw);
  const byNorth = (x: number, draw: () => void) => k.at(X + x, Y, N + STRIP - 0.08, 0, draw);
  const byWest = (z: number, draw: () => void) => k.at(X + STRIP - 0.05, Y, N + z, EAST, draw);

  // Parede do fundo, atrás do balcão
  byNorth(0.65, () => plant(k, 1.15));
  north(2.05, () => corkBoard(k, 1.5, 0.95));
  north(3.75, () => cityMap(k, 1.6, 1.05));
  byNorth(4.85, () => flag(k));
  north(5.65, () => badge(k, 1.1));
  byNorth(8.5, () => { fileCabinet(k); k.at(0, 0.96, 0, 0, () => printer(k)); });
  byNorth(9.1, () => { fileCabinet(k); k.at(0, 0.96, 0, 0, () => binders(k)); });
  byNorth(9.7, () => plant(k, 0.7, '#e8e2d6'));

  // Parede oeste, do lado de quem espera
  west(1.85, () => wallWindow(k, 1.3, 0.95));
  byWest(3.05, () => waterCooler(k));
  byWest(3.85, () => magazineRack(k));
  west(4.65, () => wallClock(k));
  west(5.85, () => corkBoard(k, 1.6, 0.95));
  byWest(7.35, () => sideTable(k));
  west(8.7, () => wallWindow(k, 1.3, 0.95));
  byWest(10, () => vendingMachine(k));
  byWest(10.8, () => trashBin(k));

  // Junto da fachada: altas, para aparecer por cima da parede
  for (const [x, size] of [[0.65, 1.35], [5.35, 1.3], [8.6, 1.3], [13.4, 1.35]]) k.at(X + x, Y, S - 0.58, x, () => plant(k, size));

  // Catracas entre a área pública e o corredor, na linha entre dois tiles
  for (const x of [11, 12, 13]) k.at(X + x, Y, N + 0.5, 0, () => gatePost(k));

  // Pinturas e tapetes, rentes ao chão
  k.box(X + 4, Y, N + 8.55, 5.2, 0.012, 3.9, '#8fa3b5');
  k.box(X + 4, Y + 0.004, N + 8.55, 4.9, 0.012, 3.6, '#a9bac8');
  k.box(X + 7, Y, S - 1.75, 2.2, 0.015, 1.3, '#4d5a66');
  k.box(X + 7, Y + 0.004, S - 1.75, 1.95, 0.015, 1.05, '#64727f');
  for (let x = 3; x < 12; x += 0.6) k.box(X + x + 0.2, Y, N + 5.3, 0.38, 0.012, 0.09, '#fbf7ee');
  for (const x of [2.95, 12.05]) for (let z = 4.05; z < 5.3; z += 0.45) k.box(X + x, Y, N + z + 0.12, 0.09, 0.012, 0.28, '#fbf7ee');
  return k.build();
}

const PANEL = '#8d5b3b';
const PANEL_LIGHT = '#a97250';

/** Acabamento e objetos dos balcões já comprados. */
export function counterDetails(desks: number) {
  const k = propKit();
  for (const { tiles, clerk, step } of COUNTERS) {
    if (step > desks) continue;
    const left = tiles[0].x;
    const z = tiles[0].z + 0.5;
    // Frente de madeira com almofadas
    k.box(left + tiles.length / 2, Y + 0.1, z + 0.36, tiles.length - 0.01, 0.83, 0.04, PANEL);
    k.box(left + tiles.length - 0.01, Y + 0.1, z, 0.04, 0.83, 0.7, PANEL);
    k.box(left + tiles.length, Y + 0.22, z, 0.04, 0.58, 0.46, PANEL_LIGHT);
    for (const { x } of tiles) {
      k.box(x + 0.5, Y + 0.22, z + 0.375, 0.74, 0.58, 0.04, PANEL_LIGHT);
      k.box(x + 0.5, Y + 0.3, z + 0.39, 0.56, 0.42, 0.04, PANEL);
    }
    const top = Y + 1.02;
    const me = clerk.x + 0.5;
    k.box(me, top, z - 0.22, 0.42, 0.03, 0.16, '#39434f');
    k.box(me, top + 0.03, z - 0.22, 0.38, 0.01, 0.12, '#c5ced5');
    // Pé e tela do monitor que já existia
    k.box(clerk.x + 1.2, top, z, 0.26, 0.02, 0.2, '#39434f');
    k.box(clerk.x + 1.2, top + 0.06, z - 0.045, 0.44, 0.26, 0.01, '#6fc3ff');
    k.at(clerk.x + 0.12, top, z + 0.15, 0.4, () => microphone(k));
    k.at(clerk.x - 0.45, top, z + 0.02, 0, () => paperTray(k));
    k.at(me + 0.1, top, z + 0.2, 0.25, () => { k.box(0, 0, 0, 0.24, 0.01, 0.3, '#f6f3ea'); k.box(0.03, 0.01, 0, 0.02, 0.015, 0.18, '#3f6fa5'); });
    k.at(clerk.x + 1.65, top, z + 0.1, 0, () => { k.tube(0, 0, 0, 0.05, 0.045, 0.1, '#c0483b'); k.box(0.02, 0.1, 0, 0.012, 0.1, 0.012, '#f0c34a'); });
  }
  return k.build();
}

/** Cadeiras já compradas, viradas para o balcão. */
export function waitingChairs(seats: number) {
  const k = propKit();
  for (const s of SLOTS) if (s.type === 'seat' && s.step <= seats) k.at(s.x + 0.5, Y, s.z + 0.55, Math.PI, () => waitingChair(k, '#35679c'));
  return k.build();
}
