// PROTOTYPE - NOT FOR PRODUCTION
import type { GuideId } from '../config/guide.ts';
import type { ZoneConfig } from '../config/zones.ts';

/** Zona aberta em que o setor funciona. As celas valem desde o início, com a cela 1. */
export const zoneOf = (id: GuideId, zones: readonly ZoneConfig[]) =>
  zones.find((z) => (z.isUnlocked || z.id === 'cells') && (z.id === id || z.slot?.room === id));
