// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useRef, type ReactNode } from 'react';
import type { Group } from 'three';
import { CONFIG } from '../../config/game.ts';
import type { CharacterAppearance } from './characterPresets.ts';
import { LowPolyPerson } from './LowPolyPerson.tsx';

const Y: number = CONFIG.floorHeight;
const ORIGIN: [number, number, number] = [0, 0, 0];
const SPEED = 1.3;
const TURN_SPEED = 10;
/** Segundos trabalhando em cada ponto: mínimo e variação. */
const WORK = { min: 3, extra: 4 };

/** Ponto de trabalho, em metros. `angle` = para onde olha: Math.PI é o norte (parede do fundo). */
export interface WorkStop { x: number; z: number; angle?: number }

/**
 * Funcionário da sala: anda entre os pontos e trabalha um pouco em cada um. Só visual: não ocupa a grade nem entra nas regras.
 * Troca de ponto pela faixa livre `lane`, na frente dos móveis, para não atravessá-los.
 */
export function Worker({ stops, lane, appearance, start = 0 }: { stops: readonly WorkStop[]; lane: number; appearance: CharacterAppearance; start?: number }) {
  const group = useRef<Group>(null);
  const first = stops[start % stops.length];
  const s = useRef({ x: first.x, z: first.z, angle: first.angle ?? Math.PI, at: start % stops.length, path: [] as { x: number; z: number }[], wait: 1 + start * 1.7, time: 0 }).current;
  const pace = useRef({ speed: 0 }).current;
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 0.1);
    s.time += dt;
    const moving = s.path.length > 0;
    pace.speed = moving ? SPEED : 0;
    if (moving) {
      const [next] = s.path;
      const gap = Math.hypot(next.x - s.x, next.z - s.z);
      const step = SPEED * dt;
      if (gap > 0.01) s.angle = Math.atan2(next.x - s.x, next.z - s.z);
      if (gap <= step) {
        s.x = next.x;
        s.z = next.z;
        s.path.shift();
        if (s.path.length === 0) s.angle = stops[s.at % stops.length].angle ?? Math.PI;
      } else {
        s.x += ((next.x - s.x) / gap) * step;
        s.z += ((next.z - s.z) / gap) * step;
      }
    } else {
      s.wait -= dt;
      if (s.wait <= 0) {
        s.wait = WORK.min + Math.random() * WORK.extra;
        // Qualquer outro ponto; com um só, fica nele.
        if (stops.length > 1) s.at = (s.at + 1 + Math.floor(Math.random() * (stops.length - 1))) % stops.length;
        const to = stops[s.at % stops.length];
        s.path = [{ x: s.x, z: lane }, { x: to.x, z: lane }, { x: to.x, z: to.z }];
      }
    }
    g.position.set(s.x, Y, s.z);
    const turn = s.angle - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-TURN_SPEED * dt));
    // Inclina e volta enquanto mexe no equipamento.
    g.children[0].rotation.x = moving ? 0 : 0.08 + Math.sin(s.time * 4) * 0.08;
  });
  return <group ref={group} position={[first.x, Y, first.z]}><LowPolyPerson appearance={appearance} pace={pace} position={ORIGIN} /></group>;
}

const MOVES = { exercise: { rate: 7, height: 0.16 }, breathe: { rate: 1.6, height: 0.03 } } as const;

/** Movimento de quem fica no lugar: treinando ou respirando no leito. */
export function Moving({ kind, offset, children }: { kind: keyof typeof MOVES; offset: number; children: ReactNode }) {
  const group = useRef<Group>(null);
  const { rate, height } = MOVES[kind];
  useFrame(({ clock }) => { if (group.current) group.current.position.y = Math.abs(Math.sin(clock.elapsedTime * rate + offset)) * height; });
  return <group ref={group}>{children}</group>;
}
