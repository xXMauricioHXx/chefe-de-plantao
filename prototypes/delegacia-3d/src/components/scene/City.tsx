// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { type BufferGeometry, type InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bus } from '../../store/bus.ts';
import { useNpcStore } from '../../store/npcStore.ts';
import { carAngle, carPosition, createTraffic, greenAxis, type Point, stepTraffic } from '../../systems/traffic.ts';
import { fleetMovers, isGone } from '../../systems/fleetMotion.ts';
import { inView } from '../../systems/view.ts';
import type { CarSpec } from './carGenerator.ts';
import { CIVILIAN_CARS } from './carPresets.ts';
import { blockGeometry, BLOCKS, homeBlockGeometry, lensGeometry, roadGeometry } from './cityDecor.ts';
import { disposeCar, makeCar } from './LowPolyCar.tsx';
import { propMaterial } from './propKit.ts';

const ignoreRay = () => null;
const ROAD_Y = 0.012;
/** Aba parada por muito tempo não vira um salto. */
const MAX_STEP = 0.1;
/** Folga em volta da tela (m): cabe um ônibus e a sombra dele. */
const SEEN_MARGIN = 5;

/** Carro inteiro em uma malha. De longe não se vê a roda girar, e cada modelo custa um desenho. */
function wholeCar(spec: CarSpec) {
  const car = makeCar(spec);
  const parts = [car.body.clone(), ...car.axles.map(({ y, z }) => car.axle.clone().translate(0, y, z))];
  const geometry = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  disposeCar(car);
  geometry.computeBoundingBox();
  return { geometry, length: geometry.boundingBox!.max.z - geometry.boundingBox!.min.z };
}

const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, flatShading: true });
const helper = new Object3D();

/** Carros de passagem, um desenho por modelo. */
function TrafficCars() {
  const models = useMemo(() => CIVILIAN_CARS.map(wholeCar), []);
  useEffect(() => () => models.forEach((m) => m.geometry.dispose()), [models]);
  const traffic = useMemo(() => createTraffic(models.map((m) => m.length)), [models]);
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const lights = useMemo(() => (['x', 'z'] as const).map((axis) => ({
    axis,
    red: { geometry: lensGeometry(axis, true), material: new MeshStandardMaterial({ emissive: '#ff3524' }) },
    green: { geometry: lensGeometry(axis, false), material: new MeshStandardMaterial({ emissive: '#35e06a' }) },
  })), []);
  useEffect(() => () => lights.forEach(({ red, green }) => [red, green].forEach((l) => { l.geometry.dispose(); l.material.dispose(); })), [lights]);
  const groups = useMemo(() => models.map((_, i) => traffic.cars.filter((c) => c.model === i)), [models, traffic]);
  const shown = useRef<ReturnType<typeof greenAxis> | undefined>(undefined);
  useFrame((_, delta) => {
    const police: Point[] = [bus];
    const { car } = useNpcStore.getState();
    if (car) police.push({ x: car.x + 0.5, z: car.z + 0.5 });
    for (const m of fleetMovers) if (!isGone(m)) police.push(m);
    stepTraffic(traffic, Math.min(delta, MAX_STEP), police);
    groups.forEach((cars, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      // Só vai para o desenho quem está na tela.
      let n = 0;
      for (const c of cars) {
        const { x, z } = carPosition(c);
        if (!inView(x, z, SEEN_MARGIN)) continue;
        helper.position.set(x, ROAD_Y, z);
        helper.rotation.y = carAngle(c);
        helper.updateMatrix();
        mesh.setMatrixAt(n++, helper.matrix);
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    });
    const go = greenAxis(traffic.time);
    if (go === shown.current) return;
    shown.current = go;
    for (const { axis, red, green } of lights) {
      const on = go === axis;
      red.material.color.set(on ? '#4a1f1c' : '#ff5a48');
      red.material.emissiveIntensity = on ? 0 : 1;
      green.material.color.set(on ? '#5ff08c' : '#1c3f28');
      green.material.emissiveIntensity = on ? 1 : 0;
    }
  });
  return (
    <>
      {models.map(({ geometry }, i) => groups[i].length > 0 && (
        <instancedMesh key={i} ref={(m) => { meshes.current[i] = m; }} args={[geometry, paint, groups[i].length]} castShadow receiveShadow frustumCulled={false} raycast={ignoreRay} />
      ))}
      {lights.flatMap(({ axis, red, green }) => [red, green].map((l, i) => <mesh key={`${axis}${i}`} geometry={l.geometry} material={l.material} raycast={ignoreRay} />))}
    </>
  );
}

function Static({ make, shadow = false }: { make: () => BufferGeometry; shadow?: boolean }) {
  const geometry = useMemo(make, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={propMaterial} castShadow={shadow} receiveShadow raycast={ignoreRay} />;
}

/** Ruas, quarteirões vizinhos e trânsito. */
export function City() {
  return (
    <>
      <Static make={roadGeometry} />
      <Static make={homeBlockGeometry} shadow />
      {BLOCKS.map((b) => <Static key={b.seed} make={() => blockGeometry(b)} />)}
      <TrafficCars />
    </>
  );
}
