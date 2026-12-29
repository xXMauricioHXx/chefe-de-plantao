// PROTOTYPE - NOT FOR PRODUCTION
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import type { Group } from 'three';
import { CONFIG } from '../../config/game.ts';
import { FLEET_RULES, type VehicleCategory } from '../../config/vehicles.ts';
import { FLEET_YARD, PATIO_MARKS, sideYard, ZONES, type Bounds, type TilePos } from '../../config/zones.ts';
import { bus } from '../../store/bus.ts';
import type { Car } from '../../store/custody.ts';
import { GameIcon } from '../ui/GameIcon.tsx';
import { RoomTap } from './RoomTap.tsx';
import { useFleetStore } from '../../store/fleetStore.ts';
import { useNpcStore } from '../../store/npcStore.ts';
import { advanceMover, assignWorkshop, createMover, driveTo, fleetMovers, isGone, parkingSpots } from '../../systems/fleetMotion.ts';
import { waitsForPeople } from '../../systems/street.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { FLEET_CARS } from './carPresets.ts';
import { carOf, LowPolyCar } from './LowPolyCar.tsx';
import { Props, WallSign } from './SceneProps.tsx';
import { workshopDecor, WORKSHOP_SIGN } from './workshopDecor.ts';

const FLOOR: number = CONFIG.floorHeight;
const PATIO_COLOR = ZONES.find((z) => z.id === 'patio')!.floorColor;

type RoadCategory = Exclude<VehicleCategory, 'transport_bus'>;
const CarBody = ({ category, siren }: { category: RoadCategory; siren: () => boolean }) => <LowPolyCar car={carOf(FLEET_CARS[category])} siren={siren} />;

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
  return <group ref={group} position={[bus.x, FLOOR, bus.z]} rotation-y={bus.angle}><LowPolyCar car={carOf(FLEET_CARS.transport_bus)} /></group>;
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
  useEffect(() => { fleetMovers.add(mover); return () => { fleetMovers.delete(mover); }; }, [mover]);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (!waitsForPeople(mover)) advanceMover(mover, FLEET_RULES.driveSpeed * Math.min(delta, MAX_STEP));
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

/** Galpão da oficina: não muda com o jogo. */
function Workshop() {
  const geometry = useMemo(workshopDecor, []);
  return (
    <>
      <Props geometry={geometry} />
      <WallSign {...WORKSHOP_SIGN} />
    </>
  );
}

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
      <Workshop />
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
