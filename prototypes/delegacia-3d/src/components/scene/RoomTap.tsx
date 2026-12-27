// PROTOTYPE - NOT FOR PRODUCTION
import type { ThreeEvent } from '@react-three/fiber';
import { CONFIG } from '../../config/game.ts';
import { ZONES, type ZoneId } from '../../config/zones.ts';
import { zoneAreas } from '../../store/grid.ts';

/** Área de toque invisível sobre o piso de uma sala, parte por parte: o retângulo inteiro das celas cobriria a sala vizinha. Arrastar o mapa não conta como toque. */
export function RoomTap({ zoneId, onSelect }: { zoneId: ZoneId; onSelect: () => void }) {
  const zone = ZONES.find((z) => z.id === zoneId)!;
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta <= CONFIG.tapSlopPx) onSelect();
  };
  return zoneAreas(zone).map(({ bounds: b }, i) => (
    <mesh key={i} onClick={onClick} rotation-x={-Math.PI / 2} position={[(b.xStart + b.xEnd) / 2, 0.1, (b.zStart + b.zEnd) / 2]}>
      <planeGeometry args={[b.xEnd - b.xStart, b.zEnd - b.zStart]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  ));
}
