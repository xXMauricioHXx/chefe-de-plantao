// PROTOTYPE - NOT FOR PRODUCTION
import type { InteractionSlot } from '../config/waypoints.ts';
import type { TilePos } from '../config/zones.ts';
import type { Npc } from '../store/npc.ts';

/** A porta abre quando o detento da cela está a esta distância dela (tiles), entrando ou saindo com o policial. */
export const CELL_DOOR_RADIUS = 2.3;
/** Segundos para abrir ou fechar por inteiro. */
export const CELL_DOOR_TIME = 0.22;

/** A porta da cela deve estar aberta agora? Quem só passa em frente, a caminho de outra cela, não abre. */
export const isCellOpen = (cellId: string, door: TilePos, npcs: readonly Npc[], slots: readonly InteractionSlot[]) =>
  npcs.some((n) => (n.state === 'escorted_to_cell' || n.state === 'escorted_to_bus')
    && Math.hypot(n.x - door.x, n.z - door.z) < CELL_DOOR_RADIUS
    && slots.some((s) => s.cell?.id === cellId && s.occupiedByNpcId === n.id));
