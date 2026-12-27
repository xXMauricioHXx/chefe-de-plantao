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
  /** Abre as salas cuja obra terminou. */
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

function unlockWhere({ zones, furniture }: MapState, test: (z: ZoneConfig) => boolean) {
  if (!zones.some((z) => !z.isUnlocked && test(z))) return {};
  const used = usedRooms(zones);
  return withGrid(zones.map((z) => {
    if (z.isUnlocked || !test(z)) return z;
    if (!z.slot) return { ...z, isUnlocked: true };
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
  finishBuilds: (now) => {
    const done = (z: ZoneConfig) => z.slot?.readyAt != null && z.slot.readyAt <= now;
    if (get().zones.some(done)) {
      set((s) => withGrid(s.zones.map((z) => (done(z) ? withSlot(z.id, { ...z.slot!, readyAt: null }) : z)), s.furniture));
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
