// PROTOTYPE - NOT FOR PRODUCTION
import { useMemo } from 'react';
import { CONFIG } from '../../config/game.ts';
import { COUNTERS } from '../../config/waypoints.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { personOf } from './cast.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';
import { Pop } from './Pop.tsx';
import { counterDetails, RECEPTION_SIGN, receptionDecor, waitingChairs } from './receptionDecor.ts';
import { RoomTap } from './RoomTap.tsx';
import { Props, WallSign } from './SceneProps.tsx';

const C = CONFIG.colors;
const FLOOR: number = CONFIG.floorHeight;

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
  const boxes = useMemo(() => COUNTERS.filter((c) => c.step <= desks).flatMap(counter), [desks]);
  const decor = useMemo(receptionDecor, []);
  const details = useMemo(() => counterDetails(desks), [desks]);
  const chairs = useMemo(() => waitingChairs(seats), [seats]);
  return (
    <>
      <Pop x={5} z={31} trigger={level + desks + seats}>
        <Boxes boxes={boxes} roughness={0.7} />
        <Props geometry={details} />
        <Props geometry={chairs} />
      </Pop>
      <Props geometry={decor} />
      <WallSign text="RECEPÇÃO" {...RECEPTION_SIGN} />
      {counters.map((c) => <LowPolyPerson key={c.id} isWorking person={personOf('atendente', c.id)} position={[c.clerk.x + 0.5, FLOOR, c.clerk.z + 0.5]} />)}
      <RoomTap zoneId="reception" onSelect={onSelect} />
    </>
  );
}
