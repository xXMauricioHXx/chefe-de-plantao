// PROTOTYPE - NOT FOR PRODUCTION
import { useEffect, useMemo, useRef } from 'react';
import { CONFIG } from '../../config/game.ts';
import { SLOTS } from '../../config/waypoints.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { Pop } from './Pop.tsx';
import { RoomTap } from './RoomTap.tsx';

const C = CONFIG.colors;
const Y: number = CONFIG.floorHeight;

const [{ x: DESK_X, z: DESK_Z }, DESK_2, DESK_3] = SLOTS.filter((s) => s.type === 'booking');

/** Mural de altura atrás do detento, câmera na frente e mesa da biometria ao lado. */
const BOOKING: Box[] = [
  { x: DESK_X + 0.5, z: DESK_Z - 0.72, y: Y, w: 2, h: 2, d: 0.08, color: '#f2efe8' },
  ...[0.5, 0.9, 1.3, 1.7].map((h) => ({ x: DESK_X + 0.5, z: DESK_Z - 0.67, y: Y + h, w: 1.9, h: 0.05, d: 0.04, color: '#6b7683' })),
  { x: DESK_X + 0.5, z: DESK_Z + 2.5, y: Y, w: 0.1, h: 1, d: 0.1, color: C.bars },
  { x: DESK_X + 0.5, z: DESK_Z + 2.45, y: Y + 1, w: 0.42, h: 0.3, d: 0.35, color: '#22272d' },
  { x: DESK_X + 3, z: DESK_Z + 0.4, y: Y, w: 2, h: 0.85, d: 0.7, color: C.counter },
  { x: DESK_X + 3, z: DESK_Z + 0.4, y: Y + 0.85, w: 2, h: 0.06, d: 0.8, color: C.counterTop },
  { x: DESK_X + 2.6, z: DESK_Z + 0.3, y: Y + 0.91, w: 0.55, h: 0.38, d: 0.08, color: C.bars },
  { x: DESK_X + 3.6, z: DESK_Z + 0.45, y: Y + 0.91, w: 0.3, h: 0.1, d: 0.3, color: '#4bb3a7' },
];

const { x: DESK2_X, z: DESK2_Z } = DESK_2;
/** Segunda mesa: mural na parede oeste, com a câmera a leste dele. */
const BOOKING_2: Box[] = [
  { x: DESK2_X - 0.72, z: DESK2_Z + 0.5, y: Y, w: 0.08, h: 2, d: 2, color: '#f2efe8' },
  ...[0.5, 0.9, 1.3, 1.7].map((h) => ({ x: DESK2_X - 0.67, z: DESK2_Z + 0.5, y: Y + h, w: 0.04, h: 0.05, d: 1.9, color: '#6b7683' })),
  { x: DESK2_X + 2.5, z: DESK2_Z + 0.5, y: Y, w: 0.1, h: 1, d: 0.1, color: C.bars },
  { x: DESK2_X + 2.45, z: DESK2_Z + 0.5, y: Y + 1, w: 0.35, h: 0.3, d: 0.42, color: '#22272d' },
];

/** Terceira mesa: painel solto atrás do detento, com a câmera logo ao sul dele. */
const BOOKING_3: Box[] = [
  { x: DESK_3.x + 0.5, z: DESK_3.z - 0.5, y: Y, w: 2, h: 2, d: 0.12, color: '#f2efe8' },
  ...[0.5, 0.9, 1.3, 1.7].map((h) => ({ x: DESK_3.x + 0.5, z: DESK_3.z - 0.42, y: Y + h, w: 1.9, h: 0.05, d: 0.04, color: '#6b7683' })),
  { x: DESK_3.x + 0.5, z: DESK_3.z + 1.6, y: Y, w: 0.1, h: 1, d: 0.1, color: C.bars },
  { x: DESK_3.x + 0.5, z: DESK_3.z + 1.55, y: Y + 1, w: 0.42, h: 0.3, d: 0.35, color: '#22272d' },
];

/** Distância entre um colchão e o de cima (m). */
const BUNK_GAP = 0.55;

/** Cama no fundo: nas celas do norte ela ocupa o tile da parede, que ninguém pisa. */
const bed = (x: number, z: number): Box[] => [
  { x: x + 1, z, y: Y, w: 1.7, h: 0.4, d: 0.7, color: C.bars },
  { x: x + 1, z, y: Y + 0.4, w: 1.65, h: 0.1, d: 0.65, color: '#d9dde0' },
  { x: x + 0.4, z, y: Y + 0.5, w: 0.35, h: 0.08, d: 0.5, color: '#ffffff' },
];

/** Beliche: as camas extras ficam em cima da primeira, entre quatro pés. */
const bunk = (x: number, z: number, beds: number): Box[] => [
  ...Array.from({ length: beds }, (_, i) => bed(x, z).slice(i === 0 ? 0 : 1).map((b) => ({ ...b, y: b.y + i * BUNK_GAP }))).flat(),
  ...(beds > 1 ? [0.16, 1.84].flatMap((dx) => [-0.32, 0.32].map((dz) => ({ x: x + dx, z: z + dz, y: Y, w: 0.06, h: 0.7 + (beds - 1) * BUNK_GAP, d: 0.06, color: C.bars }))) : []),
];

const CELLS = SLOTS.filter((s) => s.cell?.bed === 1).map((s) => {
  const z = s.z < s.guard!.z ? s.z - 1.4 : s.z + 1.5;
  return { ...s, boxes: [1, 2, 3].map((beds) => bunk(s.x, z, beds)) };
});

/** Móveis do fichamento e das celas já liberadas. Tocar no fichamento chama `onSelect`; nas celas, `onSelectCells`. */
export function CustodyFurniture({ onSelect, onSelectCells }: { onSelect: () => void; onSelectCells: () => void }) {
  const level = useGameStore((s) => s.bookingLevel);
  const desks = useGameStore((s) => s.roomItems.booking_desks);
  const zones = useMapStore((s) => s.zones);
  const beds = useGameStore((s) => s.beds);
  const booking = useMemo(() => [...BOOKING, ...(desks >= DESK_2.step ? BOOKING_2 : []), ...(desks >= DESK_3.step ? BOOKING_3 : [])], [desks]);
  const started = useRef(false);
  useEffect(() => { started.current = true; }, []);
  return (
    <>
      <Pop x={DESK_X + 0.5} z={DESK_Z + 1.5} trigger={level + desks}><Boxes boxes={booking} roughness={0.8} /></Pop>
      {CELLS.filter(({ zoneId }) => !zoneId || zones.some((z) => z.id === zoneId && z.isUnlocked)).map((c) => (
        <Pop key={c.id} x={c.x + 1} z={c.z + 0.5} trigger={beds[c.id]} onMount={started.current}><Boxes boxes={c.boxes[beds[c.id] - 1]} /></Pop>
      ))}
      <RoomTap zoneId="booking" onSelect={onSelect} />
      {/* A área das trancadas fica por cima e recebe o toque antes. */}
      <RoomTap zoneId="cells" onSelect={onSelectCells} />
      <RoomTap zoneId="cells_south" onSelect={onSelectCells} />
    </>
  );
}
