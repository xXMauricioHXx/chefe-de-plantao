// PROTOTYPE - NOT FOR PRODUCTION
import { Html } from '@react-three/drei';
import type { RefObject } from 'react';
import type { GuideId } from '../../config/guide.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { zoneOf } from '../../store/sectors.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { RoomTap } from './RoomTap.tsx';

/** Salas sem painel próprio: tocar nelas abre a explicação. */
const NO_PANEL = ['interrogation', 'helipad'] as const;

/** Toque nas salas sem painel, e a marca invisível da Recepção que a Clara destaca na primeira fala. */
export function SectorTaps({ labels, onExplain }: { labels: RefObject<HTMLElement>; onExplain: (id: GuideId) => void }) {
  const zones = useMapStore((s) => s.zones);
  const welcoming = useTutorialStore((s) => s.activeStepId === 'welcome');
  const reception = zoneOf('reception', zones)?.bounds;
  return (
    <>
      {welcoming && reception && (
        <Html portal={labels} position={[(reception.xStart + reception.xEnd) / 2, 0.3, reception.zStart + 1.4]} center pointerEvents="none">
          <div data-tutorial-id="sector-reception" className="h-12 w-28" />
        </Html>
      )}
      {NO_PANEL.map((id) => zoneOf(id, zones) && <RoomTap key={id} zoneId={id} onSelect={() => onExplain(id)} />)}
    </>
  );
}
