// PROTOTYPE - NOT FOR PRODUCTION
import type { TilePos } from '../config/zones.ts';
import { inGrid, tileIndex, type GridTile } from '../store/grid.ts';

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Distância em 8 direções sem obstáculos. */
function octile(a: TilePos, b: TilePos) {
  const dx = Math.abs(a.x - b.x);
  const dz = Math.abs(a.z - b.z);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
}

/**
 * A* em 8 direções, sem cortar quinas.
 * Devolve os tiles de `start` a `goal`, incluindo os dois, ou [] se não houver caminho.
 * `start` pode estar bloqueado (um móvel surgiu sobre o NPC); os demais, não.
 * `avoid` marca tiles livres que não servem de passagem, como cadeiras; o destino é exceção.
 */
export function findPath(
  grid: readonly GridTile[], start: TilePos, goal: TilePos, avoid: (tile: GridTile) => boolean = () => false,
): TilePos[] {
  const goalIndex = tileIndex(goal.x, goal.z);
  const free = (x: number, z: number) => {
    if (!inGrid(x, z)) return false;
    const tile = grid[tileIndex(x, z)];
    return tile.walkable && !tile.locked && (tileIndex(x, z) === goalIndex || !avoid(tile));
  };
  const inside = inGrid(start.x, start.z);

  if (inside && free(goal.x, goal.z)) {
    const startIndex = tileIndex(start.x, start.z);
    const cost = new Map([[startIndex, 0]]);
    const from = new Map<number, number>();
    const closed = new Set<number>();
    const open = new Map([[startIndex, octile(start, goal)]]);

    while (open.size > 0) {
      let current = -1;
      let best = Infinity;
      for (const [i, f] of open) if (f < best) { best = f; current = i; }
      if (current === goalIndex) {
        const path: TilePos[] = [];
        for (let i: number | undefined = current; i !== undefined; i = from.get(i)) path.push({ x: grid[i].x, z: grid[i].z });
        return path.reverse();
      }
      open.delete(current);
      closed.add(current);
      const { x, z } = grid[current];
      for (const [dx, dz] of STEPS) {
        const next = { x: x + dx, z: z + dz };
        if (!free(next.x, next.z)) continue;
        if (dx !== 0 && dz !== 0 && !(free(next.x, z) && free(x, next.z))) continue;
        const i = tileIndex(next.x, next.z);
        if (closed.has(i)) continue;
        const g = cost.get(current)! + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
        if (g >= (cost.get(i) ?? Infinity)) continue;
        cost.set(i, g);
        from.set(i, current);
        open.set(i, g + octile(next, goal));
      }
    }
  }
  console.warn(`Sem caminho de (${start.x}, ${start.z}) até (${goal.x}, ${goal.z}).`);
  return [];
}
