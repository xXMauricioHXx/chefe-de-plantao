// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useRef, type Ref } from 'react';
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, type Group, type Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../../config/game.ts';
import { PALETTE, type CharacterAppearance, type HeadGear } from './characterPresets.ts';

const { scale: SCALE, seatedDrop: SEATED_DROP } = CONFIG.person;
/** Altura do quadril e do ombro, onde pernas e braços giram, e a distância deles até o meio do corpo. */
const HIP = { x: 0.1, y: 0.58 };
const SHOULDER = { x: 0.27, y: 1.08 };
const GAIT = {
  /** Abertura das pernas (rad), quanto os braços acompanham e altura do balanço (m). */
  swing: 0.5, arms: 0.8, bob: 0.03,
  /** Radianos do ciclo por metro andado: com isto o pé não patina no chão. */
  perMeter: 5.2, maxSpeed: 2.6, fullSwingAt: 1,
};
const EASE = 12;

const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });
const metal = new MeshStandardMaterial({ color: PALETTE.gold, roughness: 0.45, metalness: 0.25, flatShading: true });
const badge = new BoxGeometry(0.07, 0.08, 0.02);
const ignoreRay = () => null;

/** Geometria no lugar dela, com a cor gravada nos vértices: assim várias peças viram uma malha só. */
function paint(geometry: BufferGeometry, color: string, x: number, y: number, z: number) {
  const piece = geometry.index ? geometry.toNonIndexed() : geometry;
  piece.deleteAttribute('uv').translate(x, y, z);
  const { r, g, b } = new Color(color);
  piece.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: piece.attributes.position.count }, () => [r, g, b]).flat()), 3));
  return piece;
}
const box = (w: number, h: number, d: number, color: string, x: number, y: number, z = 0) => paint(new BoxGeometry(w, h, d), color, x, y, z);
const tube = (top: number, bottom: number, h: number, sides: number, color: string, y: number) => paint(new CylinderGeometry(top, bottom, h, sides), color, 0, y, 0);

const HEAD_GEAR: Record<HeadGear, () => BufferGeometry[]> = {
  cook: () => [tube(0.19, 0.15, 0.26, 8, '#ffffff', 1.67)],
  nurse: () => [box(0.27, 0.11, 0.18, '#ffffff', 0, 1.59), box(0.09, 0.07, 0.02, '#d23b3b', 0, 1.59, 0.1)],
  fedora: () => [tube(0.13, 0.17, 0.15, 8, '#4a4036', 1.66), tube(0.27, 0.27, 0.03, 10, '#3a3129', 1.58)],
  // Arco, dois fones e o microfone na frente da boca.
  headset: () => [box(0.36, 0.04, 0.07, '#1f2733', 0, 1.59), ...[-1, 1].map((side) => box(0.05, 0.22, 0.1, '#1f2733', side * 0.18, 1.46)), box(0.03, 0.03, 0.16, '#1f2733', 0.15, 1.31, 0.13)],
  goggles: () => [box(0.32, 0.09, 0.08, '#4bb3a7', 0, 1.44, 0.14)],
};

/** Quadril, tronco e cabeça. */
function trunk({ skin, shirt, pants, hair, vest, coat, hasCap, capColor = PALETTE.navy, hasBeard, hasGlasses, headGear }: CharacterAppearance) {
  return [
    box(0.36, 0.14, 0.22, pants, 0, 0.64), box(0.4, 0.44, 0.24, shirt, 0, 0.92),
    tube(0.07, 0.08, 0.1, 6, skin, 1.18), paint(new DodecahedronGeometry(0.19), skin, 0, 1.38, 0), box(0.3, 0.2, 0.3, hair, 0, 1.475, -0.02),
    ...(vest ? [box(0.43, 0.36, 0.28, vest, 0, 0.93)] : []),
    ...(hasCap ? [box(0.31, 0.1, 0.31, capColor, 0, 1.55), box(0.24, 0.03, 0.14, capColor, 0, 1.52, 0.2)] : []),
    ...(hasBeard ? [box(0.22, 0.12, 0.1, hair, 0, 1.29, 0.13)] : []),
    ...(hasGlasses ? [-0.07, 0.07].map((x) => box(0.08, 0.05, 0.03, '#1F2937', x, 1.39, 0.17)) : []),
    ...(coat ? [box(0.41, 0.3, 0.26, shirt, 0, 0.58)] : []),
    ...(headGear ? HEAD_GEAR[headGear]() : []),
  ];
}

/** Perna e braço a partir da junta, que é por onde giram. */
const leg = ({ skin, pants, shorts, shoes = '#23272E' }: CharacterAppearance) =>
  [box(0.14, 0.36, 0.14, pants, 0, -0.18), box(0.12, 0.2, 0.12, shorts ? skin : pants, 0, -0.44), box(0.13, 0.08, 0.22, shoes, 0, -0.54, 0.04)];
const arm = ({ skin, shirt, shortSleeves }: CharacterAppearance) =>
  [box(0.13, 0.22, 0.13, shirt, 0, -0.1), box(0.11, 0.24, 0.11, shortSleeves ? skin : shirt, 0, -0.32), box(0.1, 0.1, 0.1, skin, 0, -0.46)];
/** Perna dobrada no joelho, com o pé no chão depois de descer `SEATED_DROP`. */
const bentLeg = ({ skin, pants, shorts, shoes = '#23272E' }: CharacterAppearance) =>
  [box(0.14, 0.14, 0.4, pants, 0, 0, 0.16), box(0.12, 0.3, 0.12, shorts ? skin : pants, 0, -0.2, 0.3), box(0.13, 0.08, 0.22, shoes, 0, -0.36, 0.34)];

const both = (joint: { x: number; y: number }, limb: () => BufferGeometry[]) => [-1, 1].flatMap((side) => limb().map((g) => g.translate(side * joint.x, joint.y, 0)));

function build(look: CharacterAppearance) {
  return {
    /** Corpo inteiro numa malha: quem está parado ou sentado custa uma chamada de desenho. */
    standing: mergeGeometries([...trunk(look), ...both(HIP, () => leg(look)), ...both(SHOULDER, () => arm(look))]),
    seated: mergeGeometries([...trunk({ ...look, coat: false }), ...both(HIP, () => bentLeg(look)), ...both(SHOULDER, () => arm(look).map((g) => g.rotateX(-0.6)))]),
    /** Partes de quem anda. */
    trunk: mergeGeometries(trunk(look)), leg: mergeGeometries(leg(look)), arm: mergeGeometries(arm(look)),
  };
}
const models = new Map<string, ReturnType<typeof build>>();
/** Um modelo por aparência, dividido por todos que a têm. */
function modelOf(look: CharacterAppearance) {
  const key = JSON.stringify(look);
  if (!models.has(key)) models.set(key, build(look));
  return models.get(key)!;
}

/** Velocidade de quem se move sem avisar o React (m/s): o dono escreve, o boneco lê a cada quadro. */
export interface Pace { speed: number }

export interface LowPolyPersonProps {
  appearance: CharacterAppearance;
  /** Em metros, com `y` no piso. */
  position?: [number, number, number];
  /** 0 = de frente para o sul; Math.PI = para o norte. */
  rotationY?: number;
  /** Anda sem sair do lugar, como na esteira. Para quem se desloca, use `pace`. */
  isWalking?: boolean;
  isSeated?: boolean;
  /** Ritmo de `isWalking` (m/s). */
  walkSpeed?: number;
  pace?: Pace;
  scale?: number;
  ref?: Ref<Group>;
}

/** Personagem facetado e fosco, que anda e senta. */
export function LowPolyPerson({ appearance, position = [0, CONFIG.floorHeight, 0], rotationY = 0, isWalking = false, isSeated = false, walkSpeed = 1.4, pace, scale = SCALE, ref }: LowPolyPersonProps) {
  const body = useRef<Group>(null);
  const still = useRef<Mesh>(null);
  const moving = useRef<Group>(null);
  const limbs = useRef<(Mesh | null)[]>([]);
  const gait = useRef({ phase: 0, strength: 0 }).current;
  const model = modelOf(appearance);
  useFrame((_, delta) => {
    if (!body.current || !still.current || !moving.current) return;
    const ease = 1 - Math.exp(-EASE * delta);
    const speed = isSeated ? 0 : pace?.speed ?? (isWalking ? walkSpeed : 0);
    gait.phase += Math.min(speed, GAIT.maxSpeed) * GAIT.perMeter * delta;
    gait.strength += (Math.min(1, speed / GAIT.fullSwingAt) - gait.strength) * ease;
    const walks = !isSeated && gait.strength > 0.03;
    still.current.visible = !walks;
    moving.current.visible = walks;
    const seat = isSeated ? -SEATED_DROP : 0;
    const bob = Math.abs(Math.sin(gait.phase)) * GAIT.bob * gait.strength;
    body.current.position.y += (seat - body.current.position.y) * ease;
    moving.current.position.y = bob;
    if (!walks) return;
    const swing = Math.sin(gait.phase) * GAIT.swing * gait.strength;
    // Ordem de `LIMBS`: cada braço vai com a perna do outro lado.
    [swing, -swing, -swing * GAIT.arms, swing * GAIT.arms].forEach((angle, i) => { if (limbs.current[i]) limbs.current[i].rotation.x = angle; });
  });
  return (
    <group ref={ref} position={position} rotation-y={rotationY}>
      <group scale={scale}>
        <group ref={body}>
          <mesh ref={still} geometry={isSeated ? model.seated : model.standing} material={matte} castShadow raycast={ignoreRay} />
          <group ref={moving} visible={false}>
            <mesh geometry={model.trunk} material={matte} castShadow raycast={ignoreRay} />
            {LIMBS.map(({ part, x, y }, i) => (
              <mesh key={i} ref={(mesh) => { limbs.current[i] = mesh; }} geometry={model[part]} material={matte} position={[x, y, 0]} castShadow raycast={ignoreRay} />
            ))}
          </group>
          {appearance.hasBadge && <mesh geometry={badge} material={metal} position={[0.11, 0.99, 0.13]} raycast={ignoreRay} />}
        </group>
      </group>
    </group>
  );
}
const LIMBS = [
  { part: 'leg', x: -HIP.x, y: HIP.y }, { part: 'leg', x: HIP.x, y: HIP.y }, { part: 'arm', x: -SHOULDER.x, y: SHOULDER.y }, { part: 'arm', x: SHOULDER.x, y: SHOULDER.y },
] as const;
