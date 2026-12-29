// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import { ZONES } from '../../config/zones.ts';
import { propKit } from './propKit.ts';
import { badge, bankerLamp, blinds, bookshelf, certificates, cityMap, coatRack, credenza, deskPhone, executiveDesk, flag, officeChair, photoFrame, plant, wallWindow } from './props.ts';

const Y: number = CONFIG.floorHeight;
const { xStart: X, xEnd: E, zStart: N } = ZONES.find((z) => z.id === 'chief_office')!.bounds;
const FACE = CONFIG.wall.thickness;
const HANG = Y + CONFIG.wall.back * 0.65;
const EAST = Math.PI / 2;

/** Mesa encostada na parede do fundo, com a tela virada para a câmera. */
export const CHIEF_DESK = { x: (X + E) / 2, z: N + 1 };
export const CHIEF_DESK_TOP = Y + 0.86;
export const CHIEF_PHONE = { x: CHIEF_DESK.x - 1.1, z: CHIEF_DESK.z + 0.1 };
export const CHIEF_SCREEN = { x: CHIEF_DESK.x + 0.8, z: CHIEF_DESK.z - 0.1 };
const SHELF = { x: X + 0.55, z: CHIEF_DESK.z + 1.6 };
/** O chefe vai do telefone ao computador e à estante. */
export const CHIEF_STOPS = [
  { x: CHIEF_SCREEN.x + 0.5, z: CHIEF_DESK.z + 1 }, { x: CHIEF_PHONE.x, z: CHIEF_DESK.z + 1 }, { x: SHELF.x + 0.95, z: SHELF.z, angle: -Math.PI / 2 },
];
export const CHIEF_SIGN = { x: X + 5.55, y: Y + CONFIG.wall.back * 0.79, z: N + FACE + 0.05, w: 1.9, h: 0.42 };

const DARK = '#22272d';

/** Tudo o que não se mexe na Sala do Chefe. A tela acesa e o fone ficam de fora. */
export function chiefDecor() {
  const k = propKit();
  const { x: dx, z: dz } = CHIEF_DESK;
  const top = CHIEF_DESK_TOP;
  const north = (x: number, y: number, draw: () => void) => k.at(X + x, y, N + FACE, 0, draw);
  const byNorth = (x: number, draw: () => void) => k.at(X + x, Y, N + 0.52, 0, draw);

  // Tapete com friso dourado
  k.box(dx, Y, dz + 1.4, 5, 0.012, 3, '#d9a93c');
  k.box(dx, Y + 0.003, dz + 1.4, 4.86, 0.012, 2.86, '#2f4a70');
  k.box(dx, Y + 0.006, dz + 1.4, 4.5, 0.012, 2.5, '#3f5a7d');

  // Mesa e o que fica sobre ela
  k.at(dx, Y, dz, 0, () => executiveDesk(k));
  const { x: sx, z: sz } = CHIEF_SCREEN;
  k.box(sx, top, sz, 0.5, 0.05, 0.3, DARK);
  k.box(sx, top + 0.05, sz - 0.05, 0.1, 0.2, 0.1, DARK);
  k.box(sx, top + 0.22, sz, 1.25, 0.78, 0.08, DARK);
  k.box(sx, top, sz + 0.42, 0.8, 0.04, 0.25, '#7d8790');
  for (let r = 0; r < 3; r++) k.box(sx, top + 0.04, sz + 0.34 + r * 0.075, 0.74, 0.012, 0.055, '#e8ecef');
  k.box(sx + 0.56, top, sz + 0.44, 0.09, 0.035, 0.14, '#e8ecef');
  const { x: px, z: pz } = CHIEF_PHONE;
  k.at(px, top, pz, 0, () => deskPhone(k));
  k.box(dx - 0.2, top + 0.006, dz + 0.3, 0.72, 0.012, 0.46, '#2f4a3c');
  k.at(dx - 0.2, top + 0.018, dz + 0.3, 0.12, () => { k.box(0, 0, 0, 0.26, 0.01, 0.34, '#f6f3ea'); k.box(0.2, 0, 0, 0.02, 0.015, 0.2, '#d9a93c'); });
  k.at(dx - 1.72, top, dz - 0.2, 0, () => bankerLamp(k));
  k.at(dx - 0.25, top, dz - 0.32, 0.15, () => photoFrame(k));
  k.box(dx + 1.75, top, dz - 0.22, 0.32, 0.1, 0.4, '#e6cf9a');
  k.box(dx + 1.74, top + 0.1, dz - 0.2, 0.3, 0.03, 0.36, '#f6f3ea');
  k.tube(dx + 1.75, top, dz + 0.3, 0.05, 0.045, 0.1, '#264f86');
  k.at(dx, Y, dz + 1.5, Math.PI, () => officeChair(k, '#5a3324'));

  // Parede do fundo
  byNorth(0.68, () => plant(k, 1.15));
  north(1.85, HANG, () => certificates(k));
  byNorth(2.8, () => flag(k));
  north(4, HANG + 0.12, () => badge(k, 1.15));
  north(8, HANG + 0.12, () => cityMap(k, 1.5, 0.95));
  byNorth(7.95, () => credenza(k));

  // Parede oeste
  k.at(SHELF.x, Y, SHELF.z, EAST, () => bookshelf(k));
  // Janela só aqui: é a única parede da sala que dá para fora
  k.at(X + FACE, HANG + 0.12, N + 0.95, EAST, () => { wallWindow(k, 1.2, 0.95); blinds(k, 1.2, 0.95); });
  k.at(X + 0.6, Y, N + 4.05, -0.5, () => coatRack(k));
  return k.build();
}
