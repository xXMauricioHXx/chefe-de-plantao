// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, Mesh } from 'three';
import { create } from 'zustand';
import { CONFIG } from '../../config/game.ts';
import { bus } from '../../store/bus.ts';
import { fleetMovers } from '../../systems/fleetMotion.ts';
import { crossingsOf, restOfRoute, updateStreet, type Walker } from '../../systems/street.ts';
import { inView } from '../../systems/view.ts';
import { advanceFrame, nextArrival, useNpcStore, type Npc } from '../../store/npcStore.ts';
import { BENCH_OFFSET } from '../../config/waypoints.ts';
import type { TilePos } from '../../config/zones.ts';
import { isCuffed } from '../../store/npc.ts';
import { personOf } from './cast.ts';
import { LowPolyPerson, type Pace } from './LowPolyPerson.tsx';
import type { PersonRole } from './personPresets.ts';

/** Estados com barra de progresso, e a cor dela. */
const BAR_COLORS: Partial<Record<Npc['state'], string>> = { being_served: '#7ed957', being_booked: '#7ed957', jailed: '#ffb84d' };
const BAR = { width: 1.2, height: 0.2, y: 2.2 };
const TURN_SPEED = 12;
/** O corpo alcança a posição da regra a no máximo isto (m/s): assim senta, levanta e recupera um atraso na calçada sem saltar. */
const CATCH_UP = 4.5;

const ROLE: Record<Npc['kind'], PersonRole> = { citizen: 'civil', officer: 'patrulha', detainee: 'detento', crew: 'patrulha' };

const isWalker = (npc: Npc): npc is Walker => 'route' in npc && !(npc as Walker).leaving;

function NpcBody({ npc }: { npc: Npc }) {
  const ref = useRef<Group>(null);
  const pace = useRef<Pace>({ speed: 0 }).current;
  /** Pontos por onde ainda passar quando a regra já vai adiante: só depois de esperar uma viatura ou de a Recepção acelerar. */
  const trail = useRef<TilePos[]>([]).current;
  const shown = useRef(npc);
  if (shown.current !== npc) {
    if (isWalker(shown.current)) trail.push(...restOfRoute(shown.current));
    shown.current = npc;
  }
  const { id, kind, color } = npc;
  const person = personOf(ROLE[kind], id, color);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g || delta === 0) return;
    const ease = 1 - Math.exp(-TURN_SPEED * delta);
    const x = npc.x + 0.5 + (npc.state === 'on_bench' ? BENCH_OFFSET : 0);
    const goal = { x, z: npc.z + 0.5 };
    const last = trail.at(-1);
    // Atrasado, segue o rastro em vez de cortar caminho.
    if (last && Math.hypot(goal.x - last.x, goal.z - last.z) > 0.3) trail.push(goal);
    while (trail.length > 0 && Math.hypot(trail[0].x - g.position.x, trail[0].z - g.position.z) < 0.15) trail.shift();
    const to = trail[0] ?? goal;
    pace.late = trail.length > 0;
    const dx = to.x - g.position.x, dz = to.z - g.position.z;
    const gap = Math.hypot(dx, dz);
    const share = gap > 0 ? Math.min(1, (CATCH_UP * delta) / gap) : 1;
    pace.speed += ((gap * share) / delta - pace.speed) * ease;
    g.position.x += dx * share;
    g.position.z += dz * share;
    const turn = (trail.length > 0 ? Math.atan2(dx, dz) : npc.angle) - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
  });
  return <LowPolyPerson ref={ref} person={person} pace={pace} isSeated={npc.state === 'waiting' || npc.state === 'on_bench'} isCuffed={isCuffed(npc)} position={useRef<[number, number, number]>([npc.x + 0.5, CONFIG.floorHeight, npc.z + 0.5]).current} rotationY={useRef(npc.angle).current} />;
}

/** Barra de atendimento, fichamento ou pena, sempre de frente para a câmera. */
function ServiceBar({ npc }: { npc: Npc }) {
  const group = useRef<Group>(null);
  const fill = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    if (!group.current || !fill.current) return;
    group.current.visible = inView(npc.x + 0.5, npc.z + 0.5);
    if (!group.current.visible) return;
    group.current.quaternion.copy(camera.quaternion);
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

/** Civis na calçada. Em um store para mudar no mesmo desenho que a lista de NPCs: quem entra ou sai continua sendo o mesmo corpo. */
const useStreet = create<{ walkers: readonly Walker[] }>()(() => ({ walkers: [] }));

/** Avança a calçada, com quem saiu da delegacia neste quadro. */
function advanceStreet(delta: number, before: readonly Npc[]) {
  const { car } = useNpcStore.getState();
  const left = before.filter((n) => n.kind === 'citizen' && n.state === 'despawned').map((n) => n.id);
  const crossings = [bus, ...fleetMovers].flatMap((m) => crossingsOf(m)).concat(car ? crossingsOf(car, 0.5) : []);
  const walkers = updateStreet(Math.min(delta, 0.1), nextArrival(), left, crossings, inView);
  if (walkers !== useStreet.getState().walkers) useStreet.setState({ walkers });
}

/** Avança a simulação e desenha NPCs, civis na calçada e barras de atendimento. */
export function NpcManager() {
  const npcs = useNpcStore((s) => s.npcs);
  const walkers = useStreet((s) => s.walkers);
  useFrame((_, delta) => {
    const before = useNpcStore.getState().npcs;
    advanceFrame(delta);
    advanceStreet(delta, before);
  });
  const inside = new Set(npcs.map((n) => n.id));
  return (
    <>
      {[...npcs, ...walkers.filter((w) => !inside.has(w.id))].map((npc) => <NpcBody key={npc.id} npc={npc} />)}
      {npcs.filter((npc) => BAR_COLORS[npc.state]).map((npc) => <ServiceBar key={npc.id} npc={npc} />)}
    </>
  );
}
