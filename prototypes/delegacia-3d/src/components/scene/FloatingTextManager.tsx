// PROTOTYPE - NOT FOR PRODUCTION
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Group } from 'three';
import { useGameStore, type Popup, type PopupTone } from '../../store/gameStore.ts';

const START_Y = 2;
const RISE = 1.5;
const DURATION = 1.2;
const COLORS: Record<PopupTone, string> = { service: '#22c55e', booking: '#86efac', transfer: '#eab308', spend: '#ffd27a' };

function FloatingText({ popup, labels }: { popup: Popup; labels: RefObject<HTMLElement> }) {
  const group = useRef<Group>(null);
  const text = useRef<HTMLDivElement>(null);
  const time = useRef(0);
  const dismiss = useGameStore((s) => s.dismissPopup);
  useFrame((_, delta) => {
    if (time.current >= DURATION) return;
    time.current += delta;
    const p = Math.min(1, time.current / DURATION);
    if (group.current) group.current.position.y = START_Y + RISE * (1 - (1 - p) ** 2);
    // Some só na metade final, para dar tempo de ler.
    if (text.current) text.current.style.opacity = String(Math.min(1, (1 - p) * 2));
    if (p === 1) dismiss(popup.id);
  });
  return (
    <group ref={group} position={[popup.x + 0.5, START_Y, popup.z + 0.5]}>
      <Html portal={labels} center pointerEvents="none" zIndexRange={[10, 1]}>
        <div ref={text} className={`floating ${popup.tone}`} style={{ color: COLORS[popup.tone] }}>{popup.text}</div>
      </Html>
    </group>
  );
}

/** Ganhos e gastos que sobem na cena. A fila fica no gameStore (`popups`). */
export function FloatingTextManager({ labels }: { labels: RefObject<HTMLElement> }) {
  const popups = useGameStore((s) => s.popups);
  return popups.map((p) => <FloatingText key={p.id} popup={p} labels={labels} />);
}
