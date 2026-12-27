// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';
import { CONFIG } from '../../config/game.ts';
import { advanceFrame, useNpcStore, type Npc } from '../../store/npcStore.ts';
import { Person } from './Person.tsx';

/** Estados com barra de progresso, e a cor dela. */
const BAR_COLORS: Partial<Record<Npc['state'], string>> = { being_served: '#7ed957', being_booked: '#7ed957', jailed: '#ffb84d' };
const BAR = { width: 1.2, height: 0.2, y: 2.2 };
const TURN_SPEED = 12;
const BOB = CONFIG.walkBob;

function NpcBody({ npc }: { npc: Npc }) {
  const ref = useRef<Group>(null);
  /** Altura sem o balanço, tempo andando e força do balanço (0 parado, 1 andando). */
  const walk = useRef({ y: CONFIG.floorHeight as number, time: 0, strength: 0 }).current;
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const ease = 1 - Math.exp(-TURN_SPEED * delta);
    const seated = npc.state === 'waiting' ? CONFIG.person.seatedDrop : 0;
    const moved = Math.hypot(npc.x + 0.5 - g.position.x, npc.z + 0.5 - g.position.z) > 1e-4;
    g.position.x = npc.x + 0.5;
    g.position.z = npc.z + 0.5;
    walk.time += delta;
    walk.strength += ((moved ? 1 : 0) - walk.strength) * ease;
    walk.y += (CONFIG.floorHeight - seated - walk.y) * ease;
    g.position.y = walk.y + Math.abs(Math.sin(walk.time * BOB.rate)) * BOB.height * walk.strength;
    const turn = npc.angle - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
  });
  return <Person ref={ref} color={npc.color} hat={npc.kind === 'officer' ? 'police' : undefined} x={npc.x} z={npc.z} />;
}

/** Barra de atendimento, fichamento ou pena, sempre de frente para a câmera. */
function ServiceBar({ npc }: { npc: Npc }) {
  const group = useRef<Group>(null);
  const fill = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    group.current?.quaternion.copy(camera.quaternion);
    if (!fill.current) return;
    const p = Math.max(0.001, Math.min(1, npc.progress));
    fill.current.scale.x = p;
    fill.current.position.x = (-BAR.width * (1 - p)) / 2;
  });
  return (
    <group ref={group} position={[npc.x + 0.5, BAR.y, npc.z + 0.5]}>
      <mesh renderOrder={3} raycast={() => null}>
        <planeGeometry args={[BAR.width + 0.1, BAR.height + 0.1]} />
        <meshBasicMaterial color="#1c222b" depthTest={false} transparent />
      </mesh>
      <mesh ref={fill} renderOrder={4} raycast={() => null}>
        <planeGeometry args={[BAR.width, BAR.height]} />
        <meshBasicMaterial color={BAR_COLORS[npc.state]} depthTest={false} transparent />
      </mesh>
    </group>
  );
}

/** Avança a simulação e desenha NPCs e barras de atendimento. */
export function NpcManager() {
  const npcs = useNpcStore((s) => s.npcs);
  useFrame((_, delta) => advanceFrame(delta));
  return (
    <>
      {npcs.map((npc) => <NpcBody key={npc.id} npc={npc} />)}
      {npcs.filter((npc) => BAR_COLORS[npc.state]).map((npc) => <ServiceBar key={npc.id} npc={npc} />)}
    </>
  );
}
