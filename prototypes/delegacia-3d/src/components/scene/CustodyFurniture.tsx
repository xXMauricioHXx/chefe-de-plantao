// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, type Group, MathUtils, type MeshBasicMaterial } from 'three';
import { useGameStore } from '../../store/gameStore.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { useNpcStore } from '../../store/npcStore.ts';
import { CELL_DOOR_TIME, isCellOpen } from '../../systems/cellDoors.ts';
import { inView } from '../../systems/view.ts';
import { bookingDecor, BOOKING_SIGN, bookingStations } from './bookingDecor.ts';
import { type Cell, cellDoor, cellGeometry, CELLS, CELLS_SIGN, cellSign, custodyDecor, GATE_SLIDE, gateGeometry, gateLight } from './cellDecor.ts';
import { Pop } from './Pop.tsx';
import { RoomTap } from './RoomTap.tsx';
import { Props, WallSign } from './SceneProps.tsx';

const LOCKED = new Color('#e0483b');
const UNLOCKED = new Color('#55d67c');

/** Porta de correr: fechada, menos enquanto o detento da cela entra ou sai com o policial. */
function CellGate({ cell }: { cell: Cell }) {
  const gate = useRef<Group>(null);
  const light = useRef<MeshBasicMaterial>(null);
  const open = useRef(0);
  const geometry = useMemo(() => gateGeometry(cell), [cell]);
  const door = useMemo(() => cellDoor(cell), [cell]);
  const wasSeen = useRef(false);
  useFrame((_, delta) => {
    const seen = inView(cell.x, cell.z, 4);
    const returned = seen && !wasSeen.current;
    wasSeen.current = seen;
    if (!seen) return;
    const isOpen = isCellOpen(cell.id, door, useNpcStore.getState().npcs, useGameStore.getState().slots);
    // Ao voltar para a tela, a porta já está onde deveria.
    const step = returned ? 1 : delta / CELL_DOOR_TIME;
    open.current = MathUtils.clamp(open.current + (isOpen ? step : -step), 0, 1);
    if (gate.current) gate.current.position.x = MathUtils.smoothstep(open.current, 0, 1) * GATE_SLIDE;
    light.current?.color.copy(isOpen ? UNLOCKED : LOCKED);
  });
  return (
    <>
      <group ref={gate}><Props geometry={geometry} /></group>
      <mesh position={gateLight(cell)} raycast={() => null}>
        <boxGeometry args={[0.13, 0.13, 0.13]} />
        <meshBasicMaterial ref={light} color={LOCKED} />
      </mesh>
    </>
  );
}

/** Beliche, vaso, porta e placa de uma cela. */
function CellFurniture({ cell, beds, isNew }: { cell: Cell; beds: number; isNew: boolean }) {
  const geometry = useMemo(() => cellGeometry(cell, beds), [cell, beds]);
  return (
    <Pop x={cell.x + 1} z={cell.z + 0.5} trigger={beds} onMount={isNew}>
      <Props geometry={geometry} />
      <CellGate cell={cell} />
      <WallSign {...cellSign(cell)} />
    </Pop>
  );
}

/** Móveis do fichamento e das celas já liberadas. Tocar no fichamento chama `onSelect`; nas celas, `onSelectCells`. */
export function CustodyFurniture({ onSelect, onSelectCells }: { onSelect: () => void; onSelectCells: () => void }) {
  const level = useGameStore((s) => s.bookingLevel);
  const desks = useGameStore((s) => s.roomItems.booking_desks);
  const zones = useMapStore((s) => s.zones);
  const beds = useGameStore((s) => s.beds);
  const decor = useMemo(bookingDecor, []);
  const custody = useMemo(custodyDecor, []);
  const stations = useMemo(() => bookingStations(desks), [desks]);
  const started = useRef(false);
  useEffect(() => { started.current = true; }, []);
  return (
    <>
      <Pop x={20.5} z={32} trigger={level + desks}><Props geometry={stations} /></Pop>
      <Props geometry={decor} />
      <WallSign text="FICHAMENTO" {...BOOKING_SIGN} />
      <Props geometry={custody} />
      <WallSign {...CELLS_SIGN} />
      {CELLS.filter(({ zoneId }) => !zoneId || zones.some((z) => z.id === zoneId && z.isUnlocked)).map((c) => (
        <CellFurniture key={c.id} cell={c} beds={beds[c.id]} isNew={started.current} />
      ))}
      <RoomTap zoneId="booking" onSelect={onSelect} />
      {/* A área das trancadas fica por cima e recebe o toque antes. */}
      <RoomTap zoneId="cells" onSelect={onSelectCells} />
      <RoomTap zoneId="cells_south" onSelect={onSelectCells} />
    </>
  );
}
