// PROTOTYPE - NOT FOR PRODUCTION
import { FLEET_YARD, GRID, type Bounds, type ExpansionStage, type Side, type ZoneArea, type ZoneConfig, type ZoneId } from '../config/zones.ts';

export interface GridTile {
  x: number;
  z: number;
  zoneId: ZoneId | null;
  walkable: boolean;
  /** Controlado pelo sistema de expansão. */
  locked: boolean;
  /** Móvel que ocupa o tile. */
  occupiedBy?: string;
}

/** O tile existe na grade? Um tile de fora não pode ir para `tileIndex`: cairia na linha vizinha. */
export const inGrid = (x: number, z: number) => x >= GRID.xStart && x < GRID.xEnd && z >= GRID.zStart && z < GRID.zEnd;

/** Posição do tile no vetor da grade. */
export const tileIndex = (x: number, z: number) => (z - GRID.zStart) * GRID.width + x - GRID.xStart;

export const inBounds = (b: Bounds, x: number, z: number) =>
  x >= b.xStart && x < b.xEnd && z >= b.zStart && z < b.zEnd;

export const zoneAreas = (zone: ZoneConfig): readonly ZoneArea[] =>
  zone.areas ?? [{ bounds: zone.bounds, stage: zone.requiredStage }];

/** Maior etapa que já tem alguma sala aberta ou terreno pago. */
export const currentReach = (zones: readonly ZoneConfig[]) =>
  Math.max(0, ...zones.filter((z) => z.isUnlocked || z.slot?.owned).map((z) => z.requiredStage)) as ExpansionStage;

export const isAreaOpen = (zone: ZoneConfig, area: ZoneArea, reach: ExpansionStage) =>
  zone.followsProgress ? area.stage <= reach : zone.isUnlocked || area.stage === 0;

function onSide(b: Bounds, side: Side, x: number, z: number) {
  switch (side) {
    case 'north': return z === b.zStart;
    case 'south': return z === b.zEnd - 1;
    case 'west': return x === b.xStart;
    case 'east': return x === b.xEnd - 1;
  }
}

export const isDoor = (zone: ZoneConfig, x: number, z: number) => zone.doors.some((d) => d.x === x && d.z === z);

const onWallLine = (zone: ZoneConfig, x: number, z: number) =>
  zone.walls.some((side) => onSide(zone.bounds, side, x, z)) ||
  !!zone.innerWalls?.some((w) => inBounds(w.bounds, x, z));

/** Tiles com móvel: índice na grade → id do móvel. */
export type Furniture = ReadonlyMap<number, string>;

/** Gera a grade inteira a partir das zonas e dos móveis. Função pura. */
export function buildGrid(zones: readonly ZoneConfig[], furniture: Furniture = new Map()): GridTile[] {
  const tiles: GridTile[] = Array.from({ length: GRID.width * GRID.depth }, (_, i) => ({
    x: i % GRID.width + GRID.xStart, z: Math.floor(i / GRID.width) + GRID.zStart, zoneId: null, walkable: false, locked: false,
  }));
  const reach = currentReach(zones);
  for (const zone of zones) {
    for (const area of zoneAreas(zone)) {
      const open = isAreaOpen(zone, area, reach);
      for (let z = area.bounds.zStart; z < area.bounds.zEnd; z++) {
        for (let x = area.bounds.xStart; x < area.bounds.xEnd; x++) {
          const wall = onWallLine(zone, x, z) && !isDoor(zone, x, z);
          tiles[tileIndex(x, z)] = { x, z, zoneId: zone.id, walkable: open && !wall, locked: !open };
        }
      }
    }
  }
  for (const [i, id] of furniture) tiles[i] = { ...tiles[i], walkable: false, occupiedBy: id };
  return tiles;
}

/** Área em que a câmera pode ficar: o que está aberto mais a próxima etapa, e a leste até a oficina, para dar para vê-la de perto. */
export function cameraBounds(zones: readonly ZoneConfig[]): Bounds {
  const reach = currentReach(zones);
  const seen = zones.flatMap((zone) => zoneAreas(zone)
    .filter((a) => a.stage <= reach + 1 || isAreaOpen(zone, a, reach))
    .map((a) => a.bounds));
  return {
    xStart: Math.min(...seen.map((s) => s.xStart)),
    xEnd: Math.max(FLEET_YARD.workshopSpots[1].xStart, ...seen.map((s) => s.xEnd)),
    zStart: Math.min(...seen.map((s) => s.zStart)),
    zEnd: Math.max(...seen.map((s) => s.zEnd)),
  };
}

/** Erros de planta, em texto. Vazio = planta válida. */
export function validateZones(zones: readonly ZoneConfig[]): string[] {
  const errors: string[] = [];
  const owner = new Map<number, ZoneId>();
  for (const zone of zones) {
    for (const { bounds: a } of zoneAreas(zone)) {
      if (a.xStart >= a.xEnd || a.zStart >= a.zEnd) errors.push(`${zone.id}: bounds vazio ou invertido`);
      const inside = a.xStart >= zone.bounds.xStart && a.xEnd <= zone.bounds.xEnd
        && a.zStart >= zone.bounds.zStart && a.zEnd <= zone.bounds.zEnd;
      if (!inside) errors.push(`${zone.id}: uma área sai dos bounds da zona`);
      if (a.xStart < GRID.xStart || a.zStart < GRID.zStart || a.xEnd > GRID.xEnd || a.zEnd > GRID.zEnd) {
        errors.push(`${zone.id}: sai da grade de ${GRID.width} x ${GRID.depth}`);
        continue;
      }
      const clash = new Set<ZoneId>();
      for (let z = a.zStart; z < a.zEnd; z++) {
        for (let x = a.xStart; x < a.xEnd; x++) {
          const other = owner.get(tileIndex(x, z));
          if (other) clash.add(other);
          owner.set(tileIndex(x, z), zone.id);
        }
      }
      clash.forEach((other) => errors.push(`${zone.id}: sobrepõe ${other}`));
    }
    for (const d of zone.doors) {
      if (!inBounds(zone.bounds, d.x, d.z) || !onWallLine(zone, d.x, d.z)) {
        errors.push(`${zone.id}: a porta (${d.x}, ${d.z}) não está em uma parede da zona`);
      }
    }
  }
  return errors;
}
