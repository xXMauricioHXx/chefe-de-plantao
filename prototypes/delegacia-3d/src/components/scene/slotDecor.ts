// PROTOTYPE - NOT FOR PRODUCTION
/** Enfeites das salas que o jogador constrói em qualquer espaço livre: ficam na faixa de 1 m junto à parede oeste. */
import { CONFIG } from '../../config/game.ts';
import type { ZoneConfig } from '../../config/zones.ts';
import type { PropKit } from './propKit.ts';

/** Trechos livres da faixa junto à parede oeste, de `from` até perto da parede da frente, sem as portas. */
function westRuns(zone: ZoneConfig, from: number): [number, number][] {
  const { xStart, zStart, zEnd } = zone.bounds;
  const doors = zone.doors.filter((d) => d.x === xStart).map((d) => d.z - zStart).sort((a, b) => a - b);
  const out: [number, number][] = [];
  let start = from;
  for (const door of doors) {
    if (door > start) out.push([start, door]);
    start = Math.max(start, door + 1);
  }
  out.push([start, zEnd - zStart - 0.3]);
  return out;
}

export interface WestItem { w: number; draw: (k: PropKit) => void }

/** Encosta os itens na parede oeste, na ordem de importância: em um espaço pequeno, entra só o que couber. */
export function fillWest(k: PropKit, zone: ZoneConfig, items: readonly WestItem[], from: number) {
  const { xStart, zStart } = zone.bounds;
  const free = westRuns(zone, from).map(([at, end]) => ({ at, end }));
  for (const { w, draw } of items) {
    const run = free.find((r) => r.end - r.at >= w);
    if (!run) continue;
    k.at(xStart + CONFIG.wall.thickness + 0.34, CONFIG.floorHeight, zStart + run.at + w / 2, Math.PI / 2, () => draw(k));
    run.at += w;
  }
}
