// PROTOTYPE - NOT FOR PRODUCTION
import { Html } from '@react-three/drei';
import type { RefObject } from 'react';
import { GUIDE, GUIDE_IDS, type GuideId } from '../../config/guide.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { shelfSpace, useSeizureStore } from '../../store/seizureStore.ts';
import { sectorSpot, zoneOf } from '../../store/sectors.ts';
import { InlineIcon } from '../ui/GameIcon.tsx';
import { RoomTap } from './RoomTap.tsx';

/** Salas sem painel próprio: tocar nelas abre a explicação. */
const NO_PANEL = ['interrogation', 'helipad'] as const;

/** Placa com ícone e nome em cada setor aberto. */
export function SectorLabels({ labels, onExplain }: { labels: RefObject<HTMLElement>; onExplain: (id: GuideId) => void }) {
  const zones = useMapStore((s) => s.zones);
  const stored = useSeizureStore((s) => s.items.length);
  return (
    <>
      {GUIDE_IDS.map((id) => {
        const spot = sectorSpot(id, zones);
        if (!spot) return null;
        return (
          <Html key={id} portal={labels} position={[spot.x, 0.3, spot.z]} center pointerEvents="none" zIndexRange={[9, 1]}>
            <div data-tutorial-id={`sector-${id}`} className={`lot sector ${id === 'evidence' && stored >= shelfSpace() ? 'full' : ''}`}>
              <InlineIcon name={GUIDE[id].icon} />{GUIDE[id].name}{id === 'evidence' && ` ${stored}/${shelfSpace()}`}
            </div>
          </Html>
        );
      })}
      {NO_PANEL.map((id) => zoneOf(id, zones) && <RoomTap key={id} zoneId={id} onSelect={() => onExplain(id)} />)}
    </>
  );
}
