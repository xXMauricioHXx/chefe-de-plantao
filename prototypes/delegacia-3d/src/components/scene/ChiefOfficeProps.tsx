// PROTOTYPE - NOT FOR PRODUCTION
import { isSeen } from '../../systems/view.ts';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Group, MeshStandardMaterial } from 'three';
import { CONFIG } from '../../config/game.ts';
import { newCases, useCaseStore } from '../../store/caseStore.ts';
import { useDispatchStore } from '../../store/dispatchStore.ts';
import { GameIcon } from '../ui/GameIcon.tsx';
import { usePending } from '../ui/usePending.ts';
import { chiefPerson } from './cast.ts';
import { CHIEF_DESK as DESK, CHIEF_DESK_TOP as TOP, CHIEF_PHONE as PHONE, CHIEF_SCREEN as SCREEN, CHIEF_SIGN, CHIEF_STOPS, chiefDecor } from './chiefDecor.ts';
import { propKit } from './propKit.ts';
import { handset, HANDSET_REST } from './props.ts';
import { RoomTap } from './RoomTap.tsx';
import { Props, WallSign } from './SceneProps.tsx';
import { Worker } from './Worker.tsx';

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

/** Fone que pula, treme e acende enquanto toca. */
function Handset({ ringing }: { ringing: boolean }) {
  const group = useRef<Group>(null);
  const material = useRef<MeshStandardMaterial>(null);
  const geometry = useMemo(() => { const k = propKit(); handset(k); return k.build(); }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const rest = TOP + HANDSET_REST.y;
  useFrame(({ clock }) => {
    if (!group.current || !material.current || !isSeen(group.current)) return;
    // Toca por 1 s e para por 0,6 s.
    const t = clock.elapsedTime % 1.6;
    const on = ringing && t < 1;
    group.current.rotation.z = on ? Math.sin(t * 50) * 0.12 : 0;
    group.current.position.y = rest + (on ? 0.06 : 0);
    material.current.emissiveIntensity = on ? 0.6 : 0;
  });
  return (
    <group ref={group} position={[PHONE.x, rest, PHONE.z + HANDSET_REST.z]}>
      <mesh geometry={geometry} castShadow raycast={() => null}>
        <meshStandardMaterial ref={material} vertexColors flatShading roughness={0.5} emissive="#ff5a3c" emissiveIntensity={0} />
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
  const decor = useMemo(chiefDecor, []);
  const { count, stuck } = usePending();
  return (
    <>
      <Props geometry={decor} />
      <WallSign text="SALA DO CHEFE" {...CHIEF_SIGN} />
      <mesh position={[SCREEN.x, TOP + 0.61, SCREEN.z + 0.05]} raycast={() => null}>
          <planeGeometry args={[1.12, 0.65]} />
          <meshBasicMaterial color="#6fc3ff" />
        </mesh>
      <Handset ringing={waiting > 0} />
      <Worker stops={CHIEF_STOPS} lane={DESK.z + 2.4} person={chiefPerson} />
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
