// PROTOTYPE - NOT FOR PRODUCTION
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Group, MeshStandardMaterial } from 'three';
import { CONFIG } from '../../config/game.ts';
import { ZONES } from '../../config/zones.ts';
import { newCases, useCaseStore } from '../../store/caseStore.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { GameIcon } from '../ui/GameIcon.tsx';
import { usePending } from '../ui/usePending.ts';
import { getCharacterAppearance, PALETTE } from './characterPresets.ts';
import { Boxes, type Box } from './Boxes.tsx';
import { RoomTap } from './RoomTap.tsx';
import { Worker } from './Worker.tsx';

const Y: number = CONFIG.floorHeight;
const { bounds } = ZONES.find((z) => z.id === 'chief_office')!;
/** Mesa encostada na parede do fundo, com a tela virada para a câmera. */
const DESK = { x: (bounds.xStart + bounds.xEnd) / 2, z: bounds.zStart + 1 };
const TOP = Y + 0.86;
const PHONE = { x: DESK.x - 1.1, z: DESK.z + 0.1 };
const SCREEN = { x: DESK.x + 0.8, z: DESK.z - 0.1 };
const WOOD = '#6b4630';
const DARK = '#22272d';
const RED = '#c0392b';

const FURNITURE: Box[] = [
  { x: DESK.x, z: DESK.z + 1.4, y: Y, w: 5, h: 0.02, d: 3, color: '#3f5a7d' },
  // Mesa
  { x: DESK.x, z: DESK.z, y: Y + 0.78, w: 4, h: 0.08, d: 1.2, color: '#8a5a3c' },
  { x: DESK.x - 1.6, z: DESK.z, y: Y, w: 0.6, h: 0.78, d: 1.05, color: WOOD },
  { x: DESK.x + 1.6, z: DESK.z, y: Y, w: 0.6, h: 0.78, d: 1.05, color: WOOD },
  // Monitor, teclado e base do telefone
  { x: SCREEN.x, z: SCREEN.z, y: TOP, w: 0.5, h: 0.05, d: 0.3, color: DARK },
  { x: SCREEN.x, z: SCREEN.z - 0.05, y: TOP + 0.05, w: 0.1, h: 0.2, d: 0.1, color: DARK },
  { x: SCREEN.x, z: SCREEN.z, y: TOP + 0.22, w: 1.25, h: 0.78, d: 0.08, color: DARK },
  { x: SCREEN.x, z: SCREEN.z + 0.42, y: TOP, w: 0.8, h: 0.04, d: 0.25, color: '#cfd6dd' },
  { x: PHONE.x, z: PHONE.z, y: TOP, w: 0.6, h: 0.16, d: 0.5, color: RED },
  // Cadeira
  { x: DESK.x, z: DESK.z + 1.5, y: Y, w: 0.12, h: 0.42, d: 0.12, color: DARK },
  { x: DESK.x, z: DESK.z + 1.5, y: Y + 0.42, w: 0.75, h: 0.14, d: 0.7, color: '#2f3b4a' },
  // Estante na parede oeste
  { x: bounds.xStart + 0.55, z: DESK.z + 1.6, y: Y, w: 0.5, h: 1.5, d: 1.8, color: WOOD },
  ...[0.35, 0.85].flatMap((h) => ['#b5432f', '#d9b98d', '#3f5f75'].map((color, i) =>
    ({ x: bounds.xStart + 0.82, z: DESK.z + 1.05 + i * 0.55, y: Y + h, w: 0.06, h: 0.38, d: 0.45, color }))),
];

/** O chefe vai do telefone ao computador e à estante. */
const CHIEF_STOPS = [{ x: SCREEN.x + 0.5, z: DESK.z + 1 }, { x: PHONE.x, z: DESK.z + 1 }, { x: bounds.xStart + 1.5, z: DESK.z + 1.6, angle: -Math.PI / 2 }];

/** De mangas compridas, para não se confundir com a patrulha. */
const CHIEF = { ...getCharacterAppearance('patrol', 'chief'), shirt: PALETTE.navy, shortSleeves: false };

/** Área de toque invisível e folgada: na tela do celular o objeto tem poucos pixels. */
function PropTap({ x, z, onSelect }: { x: number; z: number; onSelect: () => void }) {
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta <= CONFIG.tapSlopPx) onSelect();
  };
  return (
    <mesh onClick={onClick} position={[x, 1, z]}>
      <boxGeometry args={[1.8, 2, 1.8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/** Fone que treme e acende enquanto toca. */
function Handset({ ringing }: { ringing: boolean }) {
  const group = useRef<Group>(null);
  const material = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (!group.current || !material.current) return;
    // Toca por 1 s e para por 0,6 s.
    const t = clock.elapsedTime % 1.6;
    const on = ringing && t < 1;
    group.current.rotation.z = on ? Math.sin(t * 50) * 0.12 : 0;
    group.current.position.y = TOP + 0.2 + (on ? 0.06 : 0);
    material.current.emissiveIntensity = on ? 0.9 : 0;
  });
  return (
    <group ref={group} position={[PHONE.x, TOP + 0.2, PHONE.z]}>
      <mesh castShadow raycast={() => null}>
        <boxGeometry args={[0.7, 0.12, 0.18]} />
        <meshStandardMaterial ref={material} color="#d94a3a" emissive="#ff5a3c" emissiveIntensity={0} />
      </mesh>
    </group>
  );
}

export interface ChiefOfficePropsProps {
  labels: RefObject<HTMLElement>;
  onOpenPhone: () => void;
  onOpenComputer: () => void;
}

/** Mesa do chefe com telefone e computador. O telefone toca por chamado ou caso novo. Tocar no resto da sala abre o computador. */
export function ChiefOfficeProps({ labels, onOpenPhone, onOpenComputer }: ChiefOfficePropsProps) {
  const cases = useCaseStore((s) => newCases(s.records).length);
  const calls = useDispatchStore((s) => s.calls.filter((c) => c.status === 'open').length);
  const waiting = cases + calls;
  const { count, stuck } = usePending();
  return (
    <>
      <Boxes boxes={FURNITURE} roughness={0.7} />
      <mesh position={[SCREEN.x, TOP + 0.61, SCREEN.z + 0.05]} raycast={() => null}>
          <planeGeometry args={[1.12, 0.65]} />
          <meshBasicMaterial color="#6fc3ff" />
        </mesh>
      <Handset ringing={waiting > 0} />
      <Worker stops={CHIEF_STOPS} lane={DESK.z + 2.4} appearance={CHIEF} />
      <PropTap x={PHONE.x} z={PHONE.z} onSelect={onOpenPhone} />
      <PropTap x={SCREEN.x} z={SCREEN.z} onSelect={onOpenComputer} />
      <RoomTap zoneId="chief_office" onSelect={onOpenComputer} />
      {waiting > 0 && (
        <Html portal={labels} position={[PHONE.x, 2.6, PHONE.z]} center pointerEvents="none" zIndexRange={[10, 1]}>
          <span className={`ringing relative ${count > 0 ? 'right-3' : ''}`} role="img" aria-label="Telefone tocando"><GameIcon name="item_phone" className="size-7" /></span>
        </Html>
      )}
      {count > 0 && (
        <Html portal={labels} position={[SCREEN.x, 2.9, SCREEN.z]} center pointerEvents="none" zIndexRange={[10, 1]}>
          <span className={`ask big relative ${stuck ? 'stuck' : ''} ${waiting > 0 ? 'left-3' : ''}`} role="img" aria-label={stuck ? 'Trabalho parado no computador' : 'Escolha uma equipe no computador'}>?</span>
        </Html>
      )}
    </>
  );
}
