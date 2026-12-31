// PROTOTYPE - NOT FOR PRODUCTION
/** Obras: escolher a sala, melhorar equipamentos, acelerar e demolir. */
import { endAfterAd, gemsToFinish } from '../config/monetization.ts';
import { EQUIPMENT, EQUIPMENT_IDS, EQUIPMENT_MAX, upgradeMinutes, type EquipmentId, type EquipmentLevel } from '../config/equipment.ts';
import { DEMOLISH_REFUND, SUPPORT_ROOM_IDS, SUPPORT_ROOMS, type SupportRoomId } from '../config/rooms.ts';
import type { SlotState, SupportSlotId, TilePos, ZoneConfig, ZoneId } from '../config/zones.ts';
import { minutes } from '../store/debugStore.ts';
import { missingRequirement, useGameStore, worksBlocker } from '../store/gameStore.ts';
import { equipmentLevel, roomFits, usedRooms, useMapStore } from '../store/mapStore.ts';
import { useMissionStore } from '../store/missionStore.ts';
import { useMonetizationStore } from '../store/monetizationStore.ts';
import { useStaffStore } from '../store/staffStore.ts';
import { fail, OK, type Result } from './result.ts';

const zoneOf = (id: ZoneId) => useMapStore.getState().zones.find((z) => z.id === id)!;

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

/** Quanto a sala e as melhorias dela custaram. */
const paidFor = ({ room, levels = {}, paid }: SlotState) =>
  paid ?? (room ? SUPPORT_ROOMS[room].cost : 0) + EQUIPMENT_IDS.reduce((sum, id) => sum + EQUIPMENT[id].costs.slice(0, (levels[id] ?? 1) - 1).reduce((a, b) => a + b, 0), 0);

/** Metade do que foi pago pela sala e pelas melhorias dela. */
export const refundOf = (slot: SlotState) => Math.floor(paidFor(slot) * DEMOLISH_REFUND);

const slotWith = (id: EquipmentId) => useMapStore.getState().zones.find((z) => z.isUnlocked && z.slot?.room === EQUIPMENT[id].room);

/** Melhoria em andamento: nível a caminho e quando fica pronto. Null = nenhuma. */
export function runningUpgrade(id: EquipmentId): { level: EquipmentLevel; readyAt: number } | null {
  const readyAt = slotWith(id)?.slot!.upgrades?.[id];
  return readyAt === undefined ? null : { level: equipmentLevel(id) + 1, readyAt };
}

/** Próxima melhoria: preço, minutos de obra e o que a impede além do dinheiro. Null = nível máximo. */
export function nextUpgrade(id: EquipmentId): { level: EquipmentLevel; cost: number; minutes: number; blockedBy: string | null } | null {
  const level = equipmentLevel(id);
  if (level === 0 || level === EQUIPMENT_MAX) return null;
  const { costs, cappedBy, chapter } = EQUIPMENT[id];
  const locked = missingRequirement({ requirement: { chapter } }, useGameStore.getState());
  const next = level + 1;
  const time = upgradeMinutes(next);
  const blockedBy = runningUpgrade(id) ? 'Melhoria em andamento'
    : locked ? locked
    : cappedBy && equipmentLevel(cappedBy) <= level ? `Requer ${EQUIPMENT[cappedBy].name} no nível ${next}`
      : time > 0 ? worksBlocker(useMapStore.getState().zones) : null;
  return { level: next, cost: costs[level - 1], minutes: time, blockedBy };
}

/** Paga a melhoria de um equipamento. Até o nível 3 vale na hora; dali em diante leva tempo. */
export function upgradeEquipment(id: EquipmentId, now = Date.now()): Result {
  const zone = slotWith(id);
  if (!zone) return fail('Esta sala não está pronta.');
  const next = nextUpgrade(id);
  if (!next) return fail('Já está no nível máximo.');
  if (next.blockedBy) return fail(next.blockedBy);
  if (!useGameStore.getState().spend({ money: next.cost })) return fail('Dinheiro insuficiente.');
  const slot = { ...zone.slot!, paid: paidFor(zone.slot!) + next.cost };
  useMapStore.getState().setSlot(zone.id as SupportSlotId, next.minutes > 0
    ? { ...slot, upgrades: { ...slot.upgrades, [id]: now + minutes(next.minutes) } }
    : { ...slot, levels: { ...slot.levels, [id]: next.level } });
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
  const busy = worksBlocker(useMapStore.getState().zones);
  if (busy) return fail(busy);
  const cost = buildCost(zone, room);
  if (!game.spend({ money: cost })) return fail('Dinheiro insuficiente.');
  game.showSpend(cost, at);
  useMapStore.getState().setSlot(id, { owned: true, room, readyAt: now + minutes(SUPPORT_ROOMS[room].buildMinutes), paid: SUPPORT_ROOMS[room].cost });
  return OK;
}

/** Fim da obra da zona, seja área ou slot. Null = sem obra. */
export const workEnd = ({ slot, readyAt }: ZoneConfig) => slot?.readyAt ?? readyAt ?? null;
/** Minutos que a obra da zona leva ao todo. */
export const workMinutes = ({ slot, buildMinutes = 0 }: ZoneConfig) => (slot?.room ? SUPPORT_ROOMS[slot.room].buildMinutes : buildMinutes);

/** Quanto já passou de uma obra de `total` minutos, de 0 a 1. */
export const buildProgress = (total: number, readyAt: number, now: number) => Math.min(1, Math.max(0, 1 - (readyAt - now) / minutes(total)));

/** Termina a obra agora, pagando em gemas pelo tempo que falta. */
export function finishBuildWithGems(id: ZoneId, now = Date.now()): Result {
  const end = workEnd(zoneOf(id));
  if (end === null) return fail('Não há obra aqui.');
  if (!useGameStore.getState().spend({ gems: gemsToFinish(end, now) })) return fail('Gemas insuficientes.');
  useMapStore.getState().setWork(id, null);
  return OK;
}

/** O mesmo para a melhoria de um equipamento. */
export function finishUpgradeWithGems(id: EquipmentId, now = Date.now()): Result {
  const zone = slotWith(id);
  const running = runningUpgrade(id);
  if (!zone || !running) return fail('Não há melhoria em andamento.');
  if (!useGameStore.getState().spend({ gems: gemsToFinish(running.readyAt, now) })) return fail('Gemas insuficientes.');
  const { upgrades: { [id]: _, ...others } = {}, ...slot } = zone.slot!;
  useMapStore.getState().setSlot(zone.id as SupportSlotId, { ...slot, levels: { ...slot.levels, [id]: running.level }, ...(Object.keys(others).length > 0 && { upgrades: others }) });
  return OK;
}

/** Corta metade do tempo que falta. Chamar depois de o anúncio terminar. */
export function speedBuildWithAd(id: ZoneId, now = Date.now()): Result {
  const end = workEnd(zoneOf(id));
  if (end === null) return fail('Não há obra aqui.');
  if (!useMonetizationStore.getState().registerAd('speed_build', now)) return fail('Limite de anúncios de hoje atingido.');
  useMapStore.getState().setWork(id, endAfterAd(end, now));
  return OK;
}

/** Derruba a sala e devolve parte do preço dela. O terreno continua do jogador. */
export function demolishRoom(id: SupportSlotId): Result {
  const { slot, fixedRoom } = zoneOf(id);
  if (!slot?.room) return fail('Não há sala para demolir.');
  if (fixedRoom) return fail('Esta sala tem lugar fixo.');
  if (slot.readyAt) return fail('Espere a obra terminar.');
  if (slot.upgrades) return fail('Espere a melhoria terminar.');
  if (roomInUse(slot.room)) return fail('Há policiais usando a sala. Espere eles terminarem.');
  useStaffStore.getState().removeLead(slot.room);
  useMapStore.getState().setSlot(id, { owned: true, room: null, readyAt: null });
  useMissionStore.getState().refreshMissions();
  useGameStore.getState().credit({ money: refundOf(slot) });
  return OK;
}
