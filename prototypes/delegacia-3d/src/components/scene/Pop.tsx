// PROTOTYPE - NOT FOR PRODUCTION
import { useFrame } from '@react-three/fiber';
import { useRef, type ReactNode } from 'react';
import { type Group, MathUtils } from 'three';

const DURATION = 0.45;
const PEAK_AT = 0.55;

/** Escala de 0,92 a 1,04 e de volta a 1. `p` de 0 a 1. */
const popScale = (p: number) => (p < PEAK_AT
  ? MathUtils.lerp(0.92, 1.04, MathUtils.smoothstep(p, 0, PEAK_AT))
  : MathUtils.lerp(1.04, 1, MathUtils.smoothstep(p, PEAK_AT, 1)));

export interface PopProps {
  /** Centro do pulso no chão. */
  x: number;
  z: number;
  /** O pulso toca quando este valor muda. */
  trigger?: unknown;
  /** Toca também ao aparecer. */
  onMount?: boolean;
  children: ReactNode;
}

/** Pulso curto de escala em volta de um ponto do chão. */
export function Pop({ x, z, trigger, onMount = false, children }: PopProps) {
  const group = useRef<Group>(null);
  const time = useRef(onMount ? 0 : DURATION);
  const seen = useRef(trigger);
  useFrame((_, delta) => {
    if (seen.current !== trigger) {
      seen.current = trigger;
      time.current = 0;
    }
    if (time.current >= DURATION) return;
    time.current = Math.min(DURATION, time.current + delta);
    group.current?.scale.setScalar(popScale(time.current / DURATION));
  });
  return <group ref={group} position={[x, 0, z]}><group position={[-x, 0, -z]}>{children}</group></group>;
}
