// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import { SLOTS } from '../../config/waypoints.ts';
import { ZONES } from '../../config/zones.ts';
import { propKit } from './propKit.ts';
import { binders, clerkDesk, custodyBench, fileCabinet, footMarks, heightPanel, officeChair, photoCamera, plant, printer, studioLight, trashBin, wallClock, wantedPoster } from './props.ts';

const Y: number = CONFIG.floorHeight;
const { xStart: X, xEnd: E, zStart: N, zEnd: S } = ZONES.find((z) => z.id === 'booking')!.bounds;
const FACE = CONFIG.wall.thickness;
const HANG = Y + CONFIG.wall.back * 0.6;
const EAST = Math.PI / 2;
const STRIP = 0.55;
const STATIONS = SLOTS.filter((s) => s.type === 'booking');

/** Placa com o nome, na parede oeste. */
export const BOOKING_SIGN = { x: X + FACE + 0.05, y: Y + CONFIG.wall.back * 0.68, z: N + 5.35, w: 1.8, h: 0.5, rotationY: EAST };

/** Cenário fixo do Fichamento. Encostado nas paredes, onde ninguém anda; a mesa do escrivão tem os próprios tiles bloqueados. */
export function bookingDecor() {
  const k = propKit();
  const byWest = (z: number, draw: () => void) => k.at(X + STRIP, Y, N + z, EAST, draw);

  byWest(1.35, () => { fileCabinet(k); k.at(0, 0.96, 0, 0, () => printer(k)); });
  byWest(1.95, () => { fileCabinet(k); k.at(0, 0.96, 0, 0, () => binders(k)); });
  byWest(2.6, () => trashBin(k));
  byWest(5.5, () => custodyBench(k, 2.9));
  k.at(X + FACE, HANG + 0.15, N + 6.7, EAST, () => wallClock(k));
  byWest(7.42, () => plant(k, 0.8));

  k.at(X + 7, Y, N + 5.95, 0, () => { clerkDesk(k); k.at(-0.35, 0, -0.68, 0, () => officeChair(k)); });

  for (const x of [6.6, 9.4]) k.at(X + x, Y, S - 0.6, x, () => plant(k, 1.25));

  // Faixa amarela que separa as fotos da passagem, e capacho da entrada do pátio
  k.box((X + 3 + E - 0.3) / 2, Y, N + 3.95, E - X - 3.3, 0.012, 0.08, '#f0c34a');
  k.box(X + 5, Y, S - 1.6, 1.9, 0.015, 1, '#4d5a66');
  k.box(X + 5, Y + 0.004, S - 1.6, 1.65, 0.015, 0.76, '#64727f');
  return k.build();
}

/** Lugares de foto já comprados, lado a lado na parede do fundo. Onde falta um, há cartazes de procurados. */
export function bookingStations(desks: number) {
  const k = propKit();
  STATIONS.forEach(({ x, z, step }, i) => {
    const mid = x + 0.5;
    if (step > desks) {
      k.at(mid - 0.32, HANG, N + FACE, 0, () => wantedPoster(k, i % 2 ? '#7a4c30' : '#2a3038'));
      k.at(mid + 0.32, HANG, N + FACE, 0, () => wantedPoster(k, i % 2 ? '#2a3038' : '#b9b2a8'));
      return;
    }
    k.at(mid, Y, N + FACE, 0, () => heightPanel(k));
    k.at(mid, Y, z + 0.5, 0, () => footMarks(k));
    k.at(mid, Y, z + 2.45, 0, () => photoCamera(k));
    k.at(mid - 0.36, Y, z + 2.3, -0.25, () => studioLight(k));
  });
  return k.build();
}
