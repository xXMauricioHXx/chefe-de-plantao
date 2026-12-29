// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, Color, type Group, type Mesh as ThreeMesh, MeshStandardMaterial, Vector3 } from 'three';
import { isSeen } from '../../systems/view.ts';
import { generateCar, type CarSpec, type Mesh } from './carGenerator.ts';

const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, flatShading: true });
const ignoreRay = () => null;
/** Folga em volta da tela (m): cabe o ônibus e a sombra dele. */
const MARGIN = 5;
/** Acima disto num quadro (m), o carro mudou de lugar sem rodar. */
const JUMP = 2;

function toGeometry({ position, color }: Mesh) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(color.flatMap((hex) => { const rgb = new Color(hex).toArray(); return [...rgb, ...rgb, ...rgb]; })), 3));
  geometry.computeVertexNormals();
  return geometry;
}
export function makeCar(spec: CarSpec) {
  const model = generateCar(spec);
  return { ...model, triangles: model.body.color.length + model.axle.color.length * 2, body: toGeometry(model.body), axle: toGeometry(model.axle) };
}
export type CarFigure = ReturnType<typeof makeCar>;
export const disposeCar = ({ body, axle }: CarFigure) => { body.dispose(); axle.dispose(); };

/** Uma figura por ficha, dividida por todos os carros iguais. */
const figures = new WeakMap<CarSpec, CarFigure>();
export function carOf(spec: CarSpec) {
  let car = figures.get(spec);
  if (!car) figures.set(spec, car = makeCar(spec));
  return car;
}

/** Viatura do gerador. As rodas giram conforme ela anda na cena, ou a `speed` (m/s) se ela fica no lugar. `siren` é lido a cada quadro. */
export function LowPolyCar({ car, siren, speed }: { car: CarFigure; siren?: () => boolean; speed?: number }) {
  const group = useRef<Group>(null);
  const wheels = useRef<(ThreeMesh | null)[]>([]);
  const last = useMemo(() => new Vector3(Infinity, 0, 0), []);
  const now = useMemo(() => new Vector3(), []);
  const lamps = useMemo(() => ['#ff3b30', '#3f8cff'].map((color, i) => new MeshStandardMaterial({ color: i ? '#2456a8' : '#a82a24', emissive: color, emissiveIntensity: 0, flatShading: true })), []);
  useEffect(() => () => lamps.forEach((m) => m.dispose()), [lamps]);
  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    group.current.getWorldPosition(now);
    const moved = now.distanceTo(last);
    last.copy(now);
    group.current.visible = isSeen(group.current, MARGIN);
    if (!group.current.visible) return;
    const distance = speed === undefined ? (moved < JUMP ? moved : 0) : speed * delta;
    if (distance > 0) for (const w of wheels.current) if (w) w.rotation.x = (w.rotation.x + distance / car.wheelRadius) % (Math.PI * 2);
    const on = siren?.() ?? false;
    const odd = Math.floor(clock.elapsedTime * 4) % 2 === 0;
    lamps[0].emissiveIntensity = on && odd ? 1.2 : 0;
    lamps[1].emissiveIntensity = on && !odd ? 1.2 : 0;
  });
  return (
    <group ref={group}>
      <mesh geometry={car.body} material={paint} castShadow receiveShadow raycast={ignoreRay} />
      {car.axles.map(({ y, z }, i) => <mesh key={i} ref={(m) => { wheels.current[i] = m; }} geometry={car.axle} material={paint} position={[0, y, z]} castShadow raycast={ignoreRay} />)}
      {car.siren && (
        <group position={car.siren}>
          <mesh position-y={0.04} material={metal} raycast={ignoreRay}><boxGeometry args={[1.12, 0.07, 0.24]} /></mesh>
          <mesh position-y={0.14} material={white} raycast={ignoreRay}><boxGeometry args={[0.24, 0.14, 0.22]} /></mesh>
          {lamps.map((material, i) => <mesh key={i} position={[i ? -0.33 : 0.33, 0.14, 0]} material={material} castShadow raycast={ignoreRay}><boxGeometry args={[0.42, 0.15, 0.24]} /></mesh>)}
        </group>
      )}
    </group>
  );
}
const metal = new MeshStandardMaterial({ color: '#2b3038', roughness: 0.6 });
const white = new MeshStandardMaterial({ color: '#e9ecef', roughness: 0.4 });
