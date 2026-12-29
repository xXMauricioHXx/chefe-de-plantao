// PROTOTYPE - NOT FOR PRODUCTION
import { useMemo } from 'react';
import { CONFIG } from '../../config/game.ts';
import { COUNTERS, SLOTS } from '../../config/waypoints.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { getCharacterAppearance } from './characterPresets.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';
import { Pop } from './Pop.tsx';
import { RoomTap } from './RoomTap.tsx';

const C = CONFIG.colors;
const FLOOR: number = CONFIG.floorHeight;

/** Assento virado para o norte, com encosto ao sul. */
const chair = (x: number, z: number): Box[] => [
  { x: x + 0.5, z: z + 0.5, y: FLOOR, w: 0.6, d: 0.55, h: 0.42, color: C.chair },
  { x: x + 0.5, z: z + 0.82, y: FLOOR, w: 0.6, d: 0.1, h: 0.85, color: C.chair },
];

/** Balcão de três tiles com tampo claro e um monitor. */
const counter = ({ tiles, clerk }: (typeof COUNTERS)[number]): Box[] => {
  const x = tiles.reduce((s, t) => s + t.x + 0.5, 0) / tiles.length;
  const z = tiles[0].z + 0.5;
  return [
    { x, z, y: FLOOR, w: tiles.length, d: 0.7, h: 0.95, color: C.counter },
    { x, z, y: FLOOR + 0.95, w: tiles.length, d: 0.85, h: 0.07, color: C.counterTop },
    { x: clerk.x + 1.2, z, y: FLOOR + 1.02, w: 0.5, d: 0.08, h: 0.35, color: C.bars },
  ];
};

/** Balcões, cadeiras e secretárias já comprados. Tocar na sala chama `onSelect`. */
export function ReceptionFurniture({ onSelect }: { onSelect: () => void }) {
  const level = useGameStore((s) => s.receptionLevel);
  const { reception_desks: desks, reception_seats: seats } = useGameStore((s) => s.roomItems);
  const counters = COUNTERS.filter((c) => c.step <= desks);
  const boxes = useMemo(() => [
    ...COUNTERS.filter((c) => c.step <= desks).flatMap(counter),
    ...SLOTS.filter((s) => s.type === 'seat' && s.step <= seats).flatMap((s) => chair(s.x, s.z)),
  ], [desks, seats]);
  return (
    <>
      <Pop x={5} z={31} trigger={level + desks + seats}><Boxes boxes={boxes} roughness={0.7} /></Pop>
      {counters.map((c) => <LowPolyPerson key={c.id} appearance={getCharacterAppearance('admin', c.id)} position={[c.clerk.x + 0.5, FLOOR, c.clerk.z + 0.5]} />)}
      <RoomTap zoneId="reception" onSelect={onSelect} />
    </>
  );
}
