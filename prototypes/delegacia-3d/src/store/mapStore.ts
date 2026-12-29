// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { EQUIPMENT, type EquipmentId, type EquipmentLevel } from '../config/equipment.ts';
import type { SectorId } from '../config/sectorBuffs.ts';
import { SUPPORT_ROOM_IDS, SUPPORT_ROOMS, type SupportRoomId } from '../config/rooms.ts';
import { ZONES, type ExpansionStage, type SlotState, type SupportSlotId, type ZoneConfig, type ZoneId } from '../config/zones.ts';
import { buildGrid, validateZones, type Furniture, type GridTile } from './grid.ts';

export interface MapState {
  zones: readonly ZoneConfig[];
  /** Grade única; use tileIndex(x, z) para acessar um tile. */
  tiles: readonly GridTile[];
  /** Tiles bloqueados por móveis. */
  furniture: Furniture;
  gridVisible: boolean;
  /** Abre uma zona sem cobrar nem esperar. Em um slot, constrói a sala padrão dele. A compra é buyZone, no gameStore. */
  unlockZone: (id: ZoneId) => void;
  /** Abre todas as zonas até a etapa, inclusive. */
  unlockStage: (stage: ExpansionStage) => void;
  /** Grava a situação de um slot. Regras e cobrança ficam em systems/construction.ts. */
  setSlot: (id: SupportSlotId, slot: SlotState) => void;
  /** Muda o fim da obra de uma zona ou de um slot; null = pronta agora. */
  setWork: (id: ZoneId, readyAt: number | null) => void;
  /** Abre as salas cuja obra terminou e entrega as melhorias de equipamento prontas. */
  finishBuilds: (now: number) => void;
  setFurniture: (furniture: Furniture) => void;
  toggleGrid: () => void;
  /** Volta o mapa ao estado inicial. */
  resetMap: () => void;
}

const original = (id: ZoneId) => ZONES.find((z) => z.id === id)!;
const initialZones = () => ZONES.map((z) => ({ ...z, isUnlocked: z.unlockedByDefault }));
const withGrid = (zones: readonly ZoneConfig[], furniture: Furniture) => ({ zones, furniture, tiles: buildGrid(zones, furniture) });

/** Slot com a situação dada: pronto, assume nome, piso e paredes da sala; senão, volta a ser terreno. */
function withSlot(id: ZoneId, slot: SlotState): ZoneConfig {
  const base = { ...original(id), slot };
  if (!slot.room || slot.readyAt !== null) return { ...base, isUnlocked: false };
  const { name, description, floorColor, floorPattern, floorRoughness, wallColor } = SUPPORT_ROOMS[slot.room];
  return { ...base, name, description, floorColor, floorPattern, floorRoughness, wallColor, isUnlocked: true };
}

/** A sala pode ficar neste slot? As de lugar fixo só no delas, e nenhuma outra ali. */
export const roomFits = ({ id, fixedRoom }: ZoneConfig, room: SupportRoomId) =>
  (fixedRoom ? fixedRoom === room : !ZONES.some((z) => z.id !== id && z.fixedRoom === room));

/** Salas de suporte já construídas ou em obra. */
export const usedRooms = (zones: readonly ZoneConfig[]) => zones.flatMap((z) => (z.slot?.room ? [z.slot.room] : []));

const isDue = (time: number | null | undefined, now: number) => time != null && time <= now;
/** O que já ficou pronto no slot até `now`: a sala e cada melhoria de equipamento. */
function settle(slot: SlotState, now: number): SlotState {
  const { upgrades, ...rest } = slot;
  let { levels } = slot;
  const pending = (Object.entries(upgrades ?? {}) as [EquipmentId, number][]).filter(([id, time]) => {
    if (!isDue(time, now)) return true;
    levels = { ...levels, [id]: (levels?.[id] ?? 1) + 1 };
    return false;
  });
  return { ...rest, readyAt: isDue(slot.readyAt, now) ? null : slot.readyAt, ...(levels && { levels }), ...(pending.length > 0 && { upgrades: Object.fromEntries(pending) }) };
}

/** Obras em andamento: salas, áreas e melhorias de equipamento. */
export const runningWorks = (zones: readonly ZoneConfig[]) => zones.reduce((sum, { slot, readyAt }) =>
  sum + Number((slot?.readyAt ?? readyAt ?? null) !== null) + Object.keys(slot?.upgrades ?? {}).length, 0);

function unlockWhere({ zones, furniture }: MapState, test: (z: ZoneConfig) => boolean) {
  if (!zones.some((z) => !z.isUnlocked && test(z))) return {};
  const used = usedRooms(zones);
  return withGrid(zones.map((z) => {
    if (z.isUnlocked || !test(z)) return z;
    if (!z.slot) return { ...z, isUnlocked: true, readyAt: null };
    let { room } = z.slot;
    if (!room) {
      room = z.defaultRoom && !used.includes(z.defaultRoom) ? z.defaultRoom : SUPPORT_ROOM_IDS.find((r) => roomFits(z, r) && !used.includes(r)) ?? null;
      if (room) used.push(room);
    }
    return withSlot(z.id, { owned: true, room, readyAt: null });
  }), furniture);
}

const errors = validateZones(ZONES);
if (errors.length) throw new Error(`Planta inválida em zones.ts:\n${errors.join('\n')}`);

export const useMapStore = create<MapState>()((set, get) => ({
  ...withGrid(initialZones(), new Map()),
  gridVisible: false,
  unlockZone: (id) => set((s) => unlockWhere(s, (z) => z.id === id)),
  unlockStage: (stage) => set((s) => unlockWhere(s, (z) => z.requiredStage <= stage)),
  setSlot: (id, slot) => set((s) => withGrid(s.zones.map((z) => (z.id === id ? withSlot(id, slot) : z)), s.furniture)),
  setWork: (id, readyAt) => set((s) => withGrid(s.zones.map((z) => {
    if (z.id !== id) return z;
    return z.slot ? withSlot(id, { ...z.slot, readyAt }) : { ...z, readyAt, isUnlocked: readyAt === null };
  }), s.furniture)),
  finishBuilds: (now) => {
    const done = (z: ZoneConfig) => isDue(z.readyAt, now) || (!!z.slot && (isDue(z.slot.readyAt, now) || Object.values(z.slot.upgrades ?? {}).some((time) => isDue(time, now))));
    if (get().zones.some(done)) {
      set((s) => withGrid(s.zones.map((z) => (!done(z) ? z : z.slot ? withSlot(z.id, settle(z.slot, now)) : { ...z, isUnlocked: true, readyAt: null })), s.furniture));
    }
  },
  setFurniture: (furniture) => set((s) => withGrid(s.zones, furniture)),
  toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
  resetMap: () => set((s) => withGrid(initialZones(), s.furniture)),
}));

/** A sala está pronta para uso? Aceita zonas fixas e salas de suporte. */
export const hasRoom = (id: ZoneId | SupportRoomId) =>
  useMapStore.getState().zones.some((z) => z.isUnlocked && (z.id === id || z.slot?.room === id));

/** O setor funciona? A cela 1 já vem aberta, antes de a zona das celas ser comprada. */
export const sectorOpen = (id: SectorId) => id === 'cells' || hasRoom(id);

export const roomName = (id: ZoneId | SupportRoomId) =>
  (id in SUPPORT_ROOMS ? SUPPORT_ROOMS[id as SupportRoomId].name : original(id as ZoneId).name);

/** Nível de um equipamento; 0 se a sala dele não está pronta. */
export function equipmentLevel(id: EquipmentId): 0 | EquipmentLevel {
  const zone = useMapStore.getState().zones.find((z) => z.isUnlocked && z.slot?.room === EQUIPMENT[id].room);
  return zone ? zone.slot!.levels?.[id] ?? 1 : 0;
}

/** Valor da regra do equipamento no nível atual, ou `without` se a sala não existe. */
export function equipmentValue(id: EquipmentId, without: number) {
  const level = equipmentLevel(id);
  return level === 0 ? without : EQUIPMENT[id].values[level - 1];
}

/** Ganho extra do nível em leitos, cadeiras e prateleiras; 0 sem a sala. */
export function equipmentBonus(id: EquipmentId) {
  const level = equipmentLevel(id);
  return level === 0 ? 0 : EQUIPMENT[id].bonus?.values[level - 1] ?? 0;
}
