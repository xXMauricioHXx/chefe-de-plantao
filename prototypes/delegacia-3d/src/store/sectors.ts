// PROTOTYPE - NOT FOR PRODUCTION
import type { GuideId } from '../config/guide.ts';
import type { TilePos, ZoneConfig } from '../config/zones.ts';

/** Zona aberta em que o setor funciona. As celas valem desde o início, com a cela 1. */
export const zoneOf = (id: GuideId, zones: readonly ZoneConfig[]) =>
  zones.find((z) => (z.isUnlocked || z.id === 'cells') && (z.id === id || z.slot?.room === id));

/** Onde fica a placa do setor, em tiles; null = ainda não aberto. */
export function sectorSpot(id: GuideId, zones: readonly ZoneConfig[]): TilePos | null {
  const zone = zoneOf(id, zones);
  if (!zone) return null;
  // Celas: na entrada da cela 1. Pátio: no ônibus. Os dois já existem antes das compras.
  if (id === 'cells') return { x: 16, z: 20 };
  if (id === 'patio') return { x: 11.5, z: 42 };
  const { bounds: b } = zone;
  const x = (b.xStart + b.xEnd) / 2;
  // No fundo da sala, para não cobrir quem trabalha nela; no fichamento, no meio: atrás ficam os preços das celas.
  return { x, z: id === 'booking' ? (b.zStart + b.zEnd) / 2 : b.zStart + 1.4 };
}
