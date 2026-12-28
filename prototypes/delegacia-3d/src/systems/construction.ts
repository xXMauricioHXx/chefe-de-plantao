// PROTOTYPE - NOT FOR PRODUCTION
/** Obras nos slots de suporte: escolher, acelerar e demolir. */
import { endAfterAd, gemsToFinish } from '../config/monetization.ts';
import { EQUIPMENT, EQUIPMENT_IDS, type EquipmentId, type EquipmentLevel } from '../config/equipment.ts';
import { DEMOLISH_REFUND, SUPPORT_ROOM_IDS, SUPPORT_ROOMS, type SupportRoomId } from '../config/rooms.ts';
import type { SlotState, SupportSlotId, TilePos, ZoneConfig } from '../config/zones.ts';
import { minutes } from '../store/debugStore.ts';
import { missingRequirement, useGameStore } from '../store/gameStore.ts';
import { equipmentLevel, roomFits, usedRooms, useMapStore } from '../store/mapStore.ts';
import { useMissionStore } from '../store/missionStore.ts';
import { useMonetizationStore } from '../store/monetizationStore.ts';
import { useStaffStore } from '../store/staffStore.ts';
import { fail, OK, type Result } from './result.ts';

const zoneOf = (id: SupportSlotId) => useMapStore.getState().zones.find((z) => z.id === id)!;

/** Terreno, se ainda não foi pago, mais a sala. */
export const buildCost = (zone: ZoneConfig, room: SupportRoomId) => (zone.slot?.owned ? 0 : zone.unlockCost) + SUPPORT_ROOMS[room].cost;

/** Salas que ainda podem ser construídas neste espaço. */
export const availableRooms = (zone: ZoneConfig, zones: readonly ZoneConfig[]) => SUPPORT_ROOM_IDS.filter((r) => roomFits(zone, r) && !usedRooms(zones).includes(r));

/** Menor preço para ter algo na zona. Null = nada disponível. */
export function lowestPrice(zone: ZoneConfig, zones: readonly ZoneConfig[]): number | null {
  if (!zone.slot) return zone.unlockCost;
  const prices = availableRooms(zone, zones).map((room) => buildCost(zone, room));
  return prices.length > 0 ? Math.min(...prices) : null;
}

/** Metade do que a sala e as melhorias dela custaram. */
export function refundOf(room: SupportRoomId, levels: SlotState['levels'] = {}) {
  const upgrades = EQUIPMENT_IDS.reduce((sum, id) => sum + EQUIPMENT[id].costs.slice(0, (levels[id] ?? 1) - 1).reduce((a, b) => a + b, 0), 0);
  return Math.floor((SUPPORT_ROOMS[room].cost + upgrades) * DEMOLISH_REFUND);
}

/** Próxima melhoria: preço e o que a impede além do dinheiro. Null = nível máximo. */
export function nextUpgrade(id: EquipmentId): { level: EquipmentLevel; cost: number; blockedBy: string | null } | null {
  const level = equipmentLevel(id);
  if (level === 0 || level === 3) return null;
  const { costs, cappedBy } = EQUIPMENT[id];
  const blocked = cappedBy && equipmentLevel(cappedBy) <= level;
  return { level: (level + 1) as EquipmentLevel, cost: costs[level - 1], blockedBy: blocked ? `Requer ${EQUIPMENT[cappedBy].name} no nível ${level + 1}` : null };
}

/** Melhora um equipamento na hora. */
export function upgradeEquipment(id: EquipmentId): Result {
  const zone = useMapStore.getState().zones.find((z) => z.isUnlocked && z.slot?.room === EQUIPMENT[id].room);
  if (!zone) return fail('Esta sala não está pronta.');
  const next = nextUpgrade(id);
  if (!next) return fail('Já está no nível máximo.');
  if (next.blockedBy) return fail(next.blockedBy);
  if (!useGameStore.getState().spend({ money: next.cost })) return fail('Dinheiro insuficiente.');
  useMapStore.getState().setSlot(zone.id as SupportSlotId, { ...zone.slot!, levels: { ...zone.slot!.levels, [id]: next.level } });
  return OK;
}

/** Quem usa a sala agora. Enquanto houver alguém, ela não pode ser demolida. */
function roomInUse(room: SupportRoomId) {
  const status = ({ kitchen: 'resting', gym: 'training', infirmary: 'injured' } as Partial<Record<SupportRoomId, string>>)[room];
  return Object.values(useStaffStore.getState().members).some((m) => m.status === status && (m.assisted || room === 'gym'));
}

/** Paga e começa a obra. */
export function buildRoom(id: SupportSlotId, room: SupportRoomId, at: TilePos, now = Date.now()): Result {
  const zone = zoneOf(id);
  const game = useGameStore.getState();
  if (zone.slot!.room) return fail('Este espaço já está ocupado.');
  if (!roomFits(zone, room)) return fail(`${SUPPORT_ROOMS[room].name} não pode ficar aqui.`);
  if (!availableRooms(zone, useMapStore.getState().zones).includes(room)) return fail(`A delegacia já tem ${SUPPORT_ROOMS[room].name}.`);
  const missing = missingRequirement(zone, game);
  if (missing) return fail(missing);
  const cost = buildCost(zone, room);
  if (!game.spend({ money: cost })) return fail('Dinheiro insuficiente.');
  game.showSpend(cost, at);
  useMapStore.getState().setSlot(id, { owned: true, room, readyAt: now + minutes(SUPPORT_ROOMS[room].buildMinutes) });
  return OK;
}

/** Quanto da obra já passou, de 0 a 1. */
export const buildProgress = (room: SupportRoomId, readyAt: number, now: number) =>
  Math.min(1, Math.max(0, 1 - (readyAt - now) / minutes(SUPPORT_ROOMS[room].buildMinutes)));

/** Termina a obra agora, pagando em gemas pelo tempo que falta. */
export function finishBuildWithGems(id: SupportSlotId, now = Date.now()): Result {
  const { slot } = zoneOf(id);
  if (!slot?.readyAt) return fail('Não há obra aqui.');
  if (!useGameStore.getState().spend({ gems: gemsToFinish(slot.readyAt, now) })) return fail('Gemas insuficientes.');
  useMapStore.getState().setSlot(id, { ...slot, readyAt: null });
  return OK;
}

/** Corta metade do tempo que falta. Chamar depois de o anúncio terminar. */
export function speedBuildWithAd(id: SupportSlotId, now = Date.now()): Result {
  const { slot } = zoneOf(id);
  if (!slot?.readyAt) return fail('Não há obra aqui.');
  if (!useMonetizationStore.getState().registerAd('speed_build', now)) return fail('Limite de anúncios de hoje atingido.');
  useMapStore.getState().setSlot(id, { ...slot, readyAt: endAfterAd(slot.readyAt, now) });
  return OK;
}

/** Derruba a sala e devolve parte do preço dela. O terreno continua do jogador. */
export function demolishRoom(id: SupportSlotId): Result {
  const { slot, fixedRoom } = zoneOf(id);
  if (!slot?.room) return fail('Não há sala para demolir.');
  if (fixedRoom) return fail('Esta sala tem lugar fixo.');
  if (slot.readyAt) return fail('Espere a obra terminar.');
  if (roomInUse(slot.room)) return fail('Há policiais usando a sala. Espere eles terminarem.');
  useStaffStore.getState().removeLead(slot.room);
  useMapStore.getState().setSlot(id, { owned: true, room: null, readyAt: null });
  useMissionStore.getState().refreshMissions();
  useGameStore.getState().credit({ money: refundOf(slot.room, slot.levels) });
  return OK;
}
