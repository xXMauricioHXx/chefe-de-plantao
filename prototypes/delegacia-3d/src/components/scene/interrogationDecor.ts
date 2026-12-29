// PROTOTYPE - NOT FOR PRODUCTION
import { CONFIG } from '../../config/game.ts';
import { ZONES } from '../../config/zones.ts';
import { propKit } from './propKit.ts';
import { barredWindow, caseBoard, caseShelf, deskLamp, fileCabinet, microphone, oneWayMirror, plant, recordingDesk, securityCamera, tapeRecorder, trashBin, waitingChair, wallClock } from './props.ts';

const Y: number = CONFIG.floorHeight;
const { xStart: X, xEnd: E, zStart: N, zEnd: S } = ZONES.find((z) => z.id === 'interrogation')!.bounds;
const FACE = CONFIG.wall.thickness;
const HANG = Y + CONFIG.wall.back * 0.65;
const EAST = Math.PI / 2;

export const TABLE = { x: (X + E) / 2 - 0.3, z: (N + S) / 2 - 0.4 };
const TOP = Y + 0.8;
/** O suspeito fica de costas para o espelho, de frente para a câmera do jogo. */
export const SUSPECT_SEAT = { x: TABLE.x, z: TABLE.z - 1.1 };
const SHELF = { x: X + 0.5, z: N + 3.1 };
const RECORDER = { x: X + 7.2, z: N + 0.52 };
/** O investigador vai do lado da mesa à bancada de gravação e à prateleira de casos. */
export const INTERROGATION_LANE = TABLE.z + 1.75;
export const INTERROGATION_STOPS = [
  { x: TABLE.x + 1.6, z: TABLE.z, angle: -EAST }, { x: RECORDER.x, z: RECORDER.z + 0.95 }, { x: SHELF.x + 0.95, z: SHELF.z, angle: -EAST },
];
export const INTERROGATION_SIGN = { x: X + 7.45, y: Y + CONFIG.wall.back * 0.8, z: N + FACE + 0.05, w: 2, h: 0.4 };
/** Luz vermelha sobre o espelho: acende enquanto alguém é interrogado. */
export const RECORDING_LIGHT = { x: TABLE.x, y: HANG + 0.62, z: N + FACE + 0.06 };

const DARK = '#2a3038';
const PAPER = '#f6f3ea';

/** Tudo o que não se mexe no Interrogatório. */
export function interrogationDecor() {
  const k = propKit();
  const north = (x: number, y: number, draw: () => void) => k.at(X + x, y, N + FACE, 0, draw);
  const byNorth = (x: number, draw: () => void) => k.at(X + x, Y, N + 0.52, 0, draw);
  const { x: tx, z: tz } = TABLE;

  // Piso marcado em volta da mesa
  k.box(tx, Y, tz, 4, 0.012, 3.4, '#8b8f99');
  k.box(tx, Y + 0.003, tz, 3.84, 0.012, 3.24, '#555963');

  // Mesa de aço presa ao chão, com a argola das algemas do lado do suspeito
  k.box(tx, Y, tz, 1, 0.04, 0.7, DARK);
  k.box(tx, Y + 0.04, tz, 0.3, 0.68, 0.5, DARK);
  k.box(tx, Y + 0.72, tz, 1.8, 0.08, 1, '#aeb6be');
  k.box(tx, TOP, tz, 1.7, 0.006, 0.9, '#c3cad0');
  k.box(tx, TOP, tz - 0.36, 0.26, 0.02, 0.1, DARK);
  for (const side of [-0.06, 0.06]) k.box(tx + side, TOP + 0.02, tz - 0.36, 0.025, 0.06, 0.03, '#e3e8ec');
  k.box(tx, TOP + 0.07, tz - 0.36, 0.145, 0.025, 0.03, '#e3e8ec');

  // Sobre a mesa: pasta do caso, gravador, microfone, luminária e café
  k.at(tx - 0.12, TOP + 0.006, tz + 0.2, 0.1, () => {
    k.box(0, 0, 0, 0.56, 0.012, 0.38, '#e6cf9a');
    k.box(-0.13, 0.012, 0, 0.22, 0.012, 0.31, PAPER);
    for (let i = 0; i < 4; i++) k.box(-0.13, 0.024, -0.1 + i * 0.06, 0.16, 0.004, 0.018, '#9aa3ab');
    k.box(0.13, 0.012, -0.03, 0.16, 0.012, 0.2, '#8fa3b3');
    k.box(0.13, 0.024, -0.05, 0.07, 0.006, 0.08, '#c98f68');
    k.box(0.13, 0.024, 0.03, 0.12, 0.006, 0.06, DARK);
  });
  k.at(tx + 0.54, TOP + 0.006, tz + 0.02, -0.1, () => tapeRecorder(k));
  k.at(tx - 0.42, TOP + 0.006, tz - 0.24, 0, () => microphone(k));
  k.at(tx - 0.68, TOP + 0.006, tz + 0.12, -0.9, () => deskLamp(k));
  k.tube(tx + 0.36, TOP + 0.006, tz + 0.3, 0.05, 0.04, 0.1, PAPER);
  k.tube(tx + 0.36, TOP + 0.1, tz + 0.3, 0.042, 0.042, 0.01, '#6b3a22');
  k.at(SUSPECT_SEAT.x, Y, SUSPECT_SEAT.z, 0, () => waitingChair(k, '#59636e'));
  k.at(tx, Y, tz + 1.1, Math.PI, () => waitingChair(k, CONFIG.colors.chair));

  // Painéis acústicos na parte de baixo da parede do fundo
  for (let i = 0; i < 11; i++) k.box(X + 0.75 + i * 0.85, Y + 0.1, N + FACE + 0.03, 0.79, 0.62, 0.06, i % 2 ? '#58616b' : '#66707b');

  // Parede do fundo
  for (const x of [1.35, 1.95]) byNorth(x, () => fileCabinet(k));
  k.box(X + 1.9, Y + 0.96, N + 0.5, 0.4, 0.05, 0.3, '#e6cf9a');
  north(1.75, HANG + 0.18, () => caseBoard(k));
  north(TABLE.x - X, HANG + 0.05, () => oneWayMirror(k));
  k.box(RECORDING_LIGHT.x, RECORDING_LIGHT.y - 0.07, N + FACE + 0.02, 0.4, 0.14, 0.05, DARK);
  k.at(RECORDER.x, Y, RECORDER.z, 0, () => recordingDesk(k));
  north(8.85, HANG + 0.25, () => wallClock(k));
  byNorth(2.75, () => trashBin(k));
  byNorth(0.62, () => plant(k, 0.9));

  // Parede oeste, a única que dá para fora
  k.at(X + FACE, HANG + 0.25, N + 1.65, EAST, () => barredWindow(k));
  k.at(SHELF.x, Y, SHELF.z, EAST, () => caseShelf(k));
  k.at(X + FACE + 0.02, Y + 1.75, N + FACE + 0.12, 0.9, () => securityCamera(k));
  return k.build();
}
