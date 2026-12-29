// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type Ref } from 'react';
import type { Group } from 'three';
import { CONFIG } from '../../config/game.ts';
import { isSeen } from '../../systems/view.ts';
import { generatePerson, type PersonSpec } from './personGenerator.ts';
import { makeBody, makeFigure, type Figure } from './personMesh.ts';

const { scale: SCALE, seatedDrop: SEATED_DROP } = CONFIG.person;
/** Radianos do passo por metro andado: com isto o pé não patina no chão. */
const GAIT = { perMeter: 3.7, maxSpeed: 2.6, fullSwingAt: 1 };
const EASE = 12;

/** Uma figura por ficha, dividida por todos que a usam. */
const figures = new WeakMap<PersonSpec, Figure>();
function figureOf(person: PersonSpec) {
  let figure = figures.get(person);
  if (!figure) figures.set(person, figure = makeFigure(generatePerson(person), person.colors));
  return figure;
}

/** Quem se move sem avisar o React: o dono escreve, o boneco lê a cada quadro. `speed` em m/s; `working` = mãos ocupadas; `late` = ainda a caminho, então não senta. */
export interface Pace { speed: number; working?: boolean; late?: boolean }

interface BodyProps {
  /** Em metros, com `y` no piso. */
  position?: [number, number, number];
  /** 0 = de frente para o sul; Math.PI = para o norte. */
  rotationY?: number;
  /** Anda sem sair do lugar, como na esteira. Para quem se desloca, use `pace`. */
  isWalking?: boolean;
  isSeated?: boolean;
  /** Parado, mexendo as mãos como quem digita. */
  isWorking?: boolean;
  /** Mãos presas à frente do corpo. */
  isCuffed?: boolean;
  /** Ritmo de `isWalking` (m/s). */
  walkSpeed?: number;
  pace?: Pace;
  scale?: number;
  ref?: Ref<Group>;
}

/** Personagem do gerador, que anda e senta. A mesma ficha (o mesmo objeto) gera a figura uma vez só: guarde-a fora do desenho. */
export const LowPolyPerson = ({ person, ...props }: BodyProps & { person: PersonSpec }) => <FigureBody figure={figureOf(person)} {...props} />;

export function FigureBody({ figure, position = [0, CONFIG.floorHeight, 0], rotationY = 0, isWalking = false, isSeated = false, isWorking = false, isCuffed = false, walkSpeed = 1.4, pace, scale = SCALE, ref }: BodyProps & { figure: Figure }) {
  const body = useMemo(() => makeBody(figure), [figure]);
  useEffect(() => body.dispose, [body]);
  const gait = useRef({ phase: 0, strength: 0, drop: 0, work: 0, cuffs: isCuffed ? 1 : 0, time: Math.random() * 20 }).current;
  useFrame((_, delta) => {
    const seen = isSeen(body.mesh);
    body.show(seen);
    if (!seen) return;
    const ease = 1 - Math.exp(-EASE * delta);
    const seated = isSeated && !pace?.late;
    const speed = seated ? 0 : pace?.speed ?? (isWalking ? walkSpeed : 0);
    gait.phase = (gait.phase + Math.min(speed, GAIT.maxSpeed) * GAIT.perMeter * delta) % (Math.PI * 2);
    gait.strength += (Math.min(1, speed / GAIT.fullSwingAt) - gait.strength) * ease;
    gait.drop += ((seated ? SEATED_DROP : 0) - gait.drop) * ease;
    gait.work += ((pace?.working ?? isWorking ? 1 : 0) - gait.work) * ease;
    gait.cuffs += ((isCuffed ? 1 : 0) - gait.cuffs) * ease;
    gait.time += delta;
    body.pose(seated, gait.phase, gait.strength, gait.work, gait.time, gait.cuffs);
    body.mesh.position.y = -gait.drop * scale;
  });
  return (
    <group ref={ref} position={position} rotation-y={rotationY}>
      <primitive object={body.mesh} scale={scale} />
    </group>
  );
}
