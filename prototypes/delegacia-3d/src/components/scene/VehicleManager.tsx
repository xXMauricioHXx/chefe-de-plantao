// PROTOTYPE - NOT FOR PRODUCTION
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import type { Group, MeshStandardMaterial } from 'three';
import { CONFIG } from '../../config/game.ts';
import { FLEET_RULES, type VehicleCategory } from '../../config/vehicles.ts';
import { FLEET_YARD, PATIO_MARKS, sideYard, ZONES, type Bounds, type TilePos } from '../../config/zones.ts';
import { bus } from '../../store/bus.ts';
import type { Car } from '../../store/custody.ts';
import { GameIcon } from '../ui/GameIcon.tsx';
import { RoomTap } from './RoomTap.tsx';
import { useFleetStore } from '../../store/fleetStore.ts';
import { useNpcStore } from '../../store/npcStore.ts';
import { advanceMover, assignWorkshop, createMover, driveTo, isGone, parkingSpots } from '../../systems/fleetMotion.ts';
import { Boxes, type Box } from './Boxes.tsx';

const FLOOR: number = CONFIG.floorHeight;
const PATIO_COLOR = ZONES.find((z) => z.id === 'patio')!.floorColor;
const WHITE = '#eef1f4';
const BLUE = '#2b5c9e';
const GLASS = '#2a3440';
const TIRE = '#25282c';

const wheels = (x: number, zs: readonly number[]): Box[] =>
  zs.flatMap((z) => [-x, x].map((side) => ({ x: side, z, y: 0, w: 0.22, h: 0.55, d: 0.6, color: TIRE })));

type RoadCategory = Exclude<VehicleCategory, 'transport_bus'>;
interface CarShape { body: string; stripe: string; length: number; height: number; cabin: { z: number; length: number; height: number } }
const SHAPES: Record<RoadCategory, CarShape> = {
  patrol: { body: WHITE, stripe: BLUE, length: 4.2, height: 0.55, cabin: { z: -0.2, length: 2.1, height: 0.5 } },
  rapid_response: { body: BLUE, stripe: '#ffd24a', length: 3.8, height: 0.45, cabin: { z: -0.3, length: 1.7, height: 0.42 } },
  tactical: { body: '#3d444c', stripe: '#8a9199', length: 4.7, height: 0.8, cabin: { z: -0.35, length: 3.4, height: 0.75 } },
};
const roofOf = ({ height, cabin }: CarShape) => 0.25 + height + cabin.height;

/** Centro em (0, 0), frente para +z. */
function carBoxes(shape: CarShape): Box[] {
  const { body, stripe, length, height, cabin } = shape;
  return [
    ...wheels(0.8, [-length * 0.31, length * 0.31]),
    { x: 0, z: 0, y: 0.25, w: 1.7, h: height, d: length, color: body },
    { x: 0, z: 0, y: 0.42, w: 1.74, h: 0.2, d: length + 0.02, color: stripe },
    { x: 0, z: cabin.z, y: 0.25 + height, w: 1.5, h: cabin.height, d: cabin.length, color: GLASS },
    { x: 0, z: cabin.z, y: roofOf(shape), w: 1.45, h: 0.08, d: cabin.length - 0.3, color: body },
  ];
}
const CARS = Object.fromEntries(Object.entries(SHAPES).map(([id, shape]) => [id, carBoxes(shape)])) as Record<RoadCategory, Box[]>;

/** Centro em (0, 0), frente para +z (a rua) e porta do lado do embarque (leste). */
const BUS: Box[] = (() => {
  const [x, z] = [0, 0];
  return [
    ...wheels(1, [-1.9, 1.9]),
    { x, z, y: 0.3, w: 2.2, h: 1.9, d: 5.8, color: '#e3e5e6' },
    { x, z, y: 0.7, w: 2.24, h: 0.18, d: 5.82, color: '#8a9199' },
    { x, z: z + 0.2, y: 1.3, w: 2.26, h: 0.5, d: 4.6, color: GLASS },
    { x: x + 1.1, z: z - 1.5, y: 0.35, w: 0.1, h: 1.6, d: 0.9, color: '#5b636b' },
    { x, z, y: 2.2, w: 2, h: 0.06, d: 5.5, color: '#c9cdd0' },
  ];
})();

/** Carroceria com giroflex. `siren` é lido a cada quadro. */
function CarBody({ category, siren }: { category: RoadCategory; siren: () => boolean }) {
  const red = useRef<MeshStandardMaterial>(null);
  const blue = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const on = siren();
    const odd = Math.floor(clock.elapsedTime * 4) % 2 === 0;
    if (red.current) red.current.emissiveIntensity = on && odd ? 1 : 0;
    if (blue.current) blue.current.emissiveIntensity = on && !odd ? 1 : 0;
  });
  return (
    <>
      <Boxes boxes={CARS[category]} roughness={0.4} />
      {[-0.3, 0.3].map((x, i) => (
        <mesh key={x} position={[x, roofOf(SHAPES[category]) + 0.16, -0.1]} raycast={() => null}>
          <boxGeometry args={[0.55, 0.16, 0.25]} />
          <meshStandardMaterial ref={i ? blue : red} color={i ? '#17356b' : '#6b1f1b'} emissive={i ? '#3f8cff' : '#ff3b30'} emissiveIntensity={0} />
        </mesh>
      ))}
    </>
  );
}

/** Gira aos poucos até `angle`. */
function turnTo(g: Group, angle: number, delta: number) {
  const turn = angle - g.rotation.y;
  g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * delta));
}

const sirenOn = () => true;

/** Viatura que traz detentos. Não faz parte da frota do jogador. */
function CustodyCar({ car }: { car: Car }) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    g.position.set(car.x + 0.5, FLOOR, car.z + 0.5);
    turnTo(g, car.angle, delta);
  });
  return (
    <group ref={group} position={[car.x + 0.5, FLOOR, car.z + 0.5]} rotation-y={-Math.PI / 2}>
      <CarBody category="patrol" siren={sirenOn} />
    </group>
  );
}

/** Ônibus prisional: a posição vem de `bus`, que a simulação move. */
function PrisonBus() {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    g.position.set(bus.x, FLOOR, bus.z);
    turnTo(g, bus.angle, delta);
  });
  return <group ref={group} position={[bus.x, FLOOR, bus.z]} rotation-y={bus.angle}><Boxes boxes={BUS} roughness={0.5} /></group>;
}

/** Aba parada por muito tempo não vira um salto. */
const MAX_STEP = 0.1;

/** Viatura da frota: vai sozinha até `spot`, ou para fora de cena com null. `isNew` = comprada agora, chega pela rua. */
function FleetCar({ category, spot, isNew }: { category: RoadCategory; spot: TilePos | null; isNew: boolean }) {
  const group = useRef<Group>(null);
  const mover = useRef(createMover(isNew ? null : spot)).current;
  const away = useRef(spot === null);
  useLayoutEffect(() => {
    away.current = spot === null;
    driveTo(mover, spot);
  }, [mover, spot]);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    advanceMover(mover, FLEET_RULES.driveSpeed * Math.min(delta, MAX_STEP));
    const wasVisible = g.visible;
    g.visible = !isGone(mover);
    g.position.set(mover.x, FLOOR, mover.z);
    // Ao reaparecer na rua, já vem de frente para onde anda.
    if (wasVisible) turnTo(g, mover.angle, delta);
    else g.rotation.y = mover.angle;
  });
  return (
    <group ref={group} position={[mover.x, FLOOR, mover.z]} rotation-y={mover.angle} visible={!isGone(mover)}>
      <CarBody category={category} siren={() => away.current} />
    </group>
  );
}

/** Oficina: parede baixa ao fundo, armário, pneus e sinalização âmbar. */
const WORKSHOP_PROPS: Box[] = (() => {
  const { xStart: x, zStart: z, xEnd } = FLEET_YARD.workshop;
  const amber = '#f0a53a';
  return [
    { x: (x + xEnd) / 2, z, y: 0, w: xEnd - x, h: CONFIG.wall.height, d: 0.2, color: '#59636e' },
    { x: (x + xEnd) / 2, z, y: CONFIG.wall.height, w: xEnd - x, h: 0.1, d: 0.26, color: amber },
    { x: xEnd + 0.3, z: z + 1, y: 0, w: 0.6, h: 1, d: 1.4, color: '#b5432f' },
    { x: xEnd + 0.3, z: z + 1, y: 1, w: 0.66, h: 0.06, d: 1.46, color: '#59636e' },
    ...[0, 0.24, 0.48].map((y) => ({ x: xEnd + 0.4, z: z + 2.8, y, w: 0.75, h: 0.22, d: 0.75, color: TIRE })),
  ];
})();

/** Área de toque invisível que abre o painel da frota. */
function YardTap({ bounds: b, height, onSelect }: { bounds: Bounds; height: number; onSelect: () => void }) {
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta <= CONFIG.tapSlopPx) onSelect();
  };
  return (
    <mesh onClick={onClick} position={[(b.xStart + b.xEnd) / 2, height / 2, (b.zStart + b.zEnd) / 2]}>
      <boxGeometry args={[b.xEnd - b.xStart, height, b.zEnd - b.zStart]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/** Frota do jogador em cena, conforme o estado de cada veículo no fleetStore. */
function Fleet({ labels }: { labels: RefObject<HTMLElement> }) {
  const vehicles = useFleetStore((s) => s.vehicles);
  const workshop = useRef<Record<string, number>>({});
  const started = useRef(false);
  useEffect(() => { started.current = true; }, []);
  const spots = useMemo(() => {
    workshop.current = assignWorkshop(vehicles, workshop.current);
    return parkingSpots(vehicles, workshop.current);
  }, [vehicles]);
  return spots.map(({ vehicle, spot }) => (
    <group key={vehicle.id}>
      <FleetCar category={vehicle.category as RoadCategory} spot={spot} isNew={started.current} />
      {vehicle.status === 'maintenance' && spot && (
        <Html portal={labels} position={[spot.x, 2.4, spot.z]} center pointerEvents="none" zIndexRange={[10, 1]}>
          <span className="repair" role="img" aria-label="Em manutenção"><GameIcon name="workshop" className="size-5" /></span>
        </Html>
      )}
    </group>
  ));
}

/** Piso e faixas das vagas compradas. */
function ExtraBays() {
  const count = useFleetStore((s) => s.extraBays);
  const boxes = useMemo(() => {
    const slab = (b: Bounds, y: number, h: number, color: string): Box => ({ x: (b.xStart + b.xEnd) / 2, z: (b.zStart + b.zEnd) / 2, y, w: b.xEnd - b.xStart, h, d: b.zEnd - b.zStart, color });
    const line = 0.1;
    if (count === 0) return [];
    return [
      slab({ ...sideYard(count), zEnd: sideYard(0).zStart }, 0, FLOOR, PATIO_COLOR),
      // As mesmas faixas das vagas iniciais, em volta de cada uma.
      ...FLEET_YARD.extraBays.slice(0, count).flatMap((b) => [
        { ...b, xEnd: b.xStart + line }, { ...b, xStart: b.xEnd - line }, { ...b, zEnd: b.zStart + line }, { ...b, zStart: b.zEnd - line },
      ].map((r) => slab(r, FLOOR, 0.02, CONFIG.colors.line))),
    ];
  }, [count]);
  return <Boxes key={count} boxes={boxes} />;
}

/** Frota, oficina, ônibus prisional e a viatura que traz os detentos. Tocar no pátio chama `onSelect`. */
export function VehicleManager({ labels, onSelect }: { labels: RefObject<HTMLElement>; onSelect: () => void }) {
  const car = useNpcStore((s) => s.car);
  const extraBays = useFleetStore((s) => s.extraBays);
  return (
    <>
      <PrisonBus />
      <Boxes boxes={WORKSHOP_PROPS} />
      <ExtraBays />
      <Fleet labels={labels} />
      {car && <CustodyCar car={car} />}
      <RoomTap zoneId="patio" onSelect={onSelect} />
      <YardTap bounds={FLEET_YARD.bounds} height={0.3} onSelect={onSelect} />
      <YardTap bounds={sideYard(extraBays)} height={0.3} onSelect={onSelect} />
      <YardTap bounds={PATIO_MARKS.bus} height={2.2} onSelect={onSelect} />
    </>
  );
}
