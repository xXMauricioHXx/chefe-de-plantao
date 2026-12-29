// PROTOTYPE - NOT FOR PRODUCTION
import { roomOfPart, type MissionConfig } from '../config/missions.ts';
import type { RoomItemId } from '../config/roomItems.ts';
import type { TilePos, ZoneConfig, ZoneId } from '../config/zones.ts';
import { missingRequirement, type GameState } from '../store/gameStore.ts';
import { lowestPrice, nextUpgrade } from './construction.ts';
import { EQUIPMENT, equipmentIn } from '../config/equipment.ts';

/** Item em que o painel da Recepção ou do Fichamento abre. */
export type PanelItem = RoomItemId | 'equipment';

/** Painel em que a missão se cumpre. `zone` é uma sala de apoio, um espaço livre ou uma área à venda. */
export type MissionDestination =
  | { panel: 'reception' | 'booking'; item?: PanelItem }
  | { panel: 'cells' | 'calls' | 'patrol' | 'staff' | 'hire' }
  | { panel: 'zone'; id: ZoneId; at: TilePos };

const zonePanel = ({ id, bounds: b }: ZoneConfig): MissionDestination =>
  ({ panel: 'zone', id, at: { x: (b.xStart + b.xEnd - 1) / 2, z: (b.zStart + b.zEnd - 1) / 2 } });

/** Para onde a missão leva o jogador. */
export function missionDestination({ type, zoneId, part, equipment }: MissionConfig, zones: readonly ZoneConfig[], game: Pick<GameState, 'chapter' | 'transferred'>): MissionDestination {
  switch (type) {
    case 'room_part': return { panel: roomOfPart(part!), item: part === 'reception_equipment' || part === 'booking_equipment' ? 'equipment' : part };
    case 'equipment_level': {
      const zone = zones.find((z) => z.slot?.room === EQUIPMENT[equipment!].room);
      return zone ? zonePanel(zone) : { panel: 'reception' };
    }
    case 'process_detainees': case 'add_beds': return { panel: 'cells' };
    case 'complete_calls': return { panel: 'calls' };
    case 'complete_patrols': return { panel: 'patrol' };
    case 'hire_staff': return { panel: 'hire' };
    case 'evolve_staff': return { panel: 'staff' };
    case 'unlock_zone': return zonePanel(zones.find((z) => z.id === zoneId)!);
    case 'build_support': {
      // O espaço mais barato que já dá para comprar; sem nenhum, uma obra em curso.
      const price = (z: ZoneConfig) => lowestPrice(z, zones) ?? Infinity;
      const free = zones.filter((z) => z.slot && !z.slot.room).sort((a, b) => Number(missingRequirement(a, game) !== null) - Number(missingRequirement(b, game) !== null) || price(a) - price(b));
      const zone = free[0] ?? zones.find((z) => z.slot?.readyAt != null);
      return zone ? zonePanel(zone) : { panel: 'reception' };
    }
    case 'upgrade_equipment': {
      const cheapest = (z: ZoneConfig) => Math.min(...equipmentIn(z.slot!.room!).map((id) => { const next = nextUpgrade(id); return next && !next.blockedBy ? next.cost : Infinity; }));
      const [zone] = zones.filter((z) => z.isUnlocked && z.slot?.room && cheapest(z) < Infinity).sort((a, b) => cheapest(a) - cheapest(b));
      return zone ? zonePanel(zone) : { panel: 'reception' };
    }
    // Atender civis, arrecadar e ganhar reputação crescem com a Recepção.
    default: return { panel: 'reception' };
  }
}
