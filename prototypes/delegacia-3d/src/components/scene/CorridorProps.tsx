// PROTOTYPE - NOT FOR PRODUCTION
import { useMemo } from 'react';
import { currentReach } from '../../store/grid.ts';
import { useMapStore } from '../../store/mapStore.ts';
import { corridorDecor } from './corridorDecor.ts';
import { Props } from './SceneProps.tsx';

/** Enfeites do corredor; crescem junto com ele. */
export function CorridorProps() {
  const reach = useMapStore((s) => currentReach(s.zones));
  const geometry = useMemo(() => corridorDecor(reach), [reach]);
  return <Props geometry={geometry} />;
}
