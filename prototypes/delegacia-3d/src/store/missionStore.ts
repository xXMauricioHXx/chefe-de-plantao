// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { BED_COSTS, chiefLevel } from '../config/economy.ts';
import { EQUIPMENT, EQUIPMENT_IDS, EQUIPMENT_MAX, equipmentIn, equipmentOpen, type EquipmentId } from '../config/equipment.ts';
import {
  findMission, MISSION_CATEGORIES, MISSIONS, REPEATABLES, repeatMission, type MissionConfig, type MissionType,
} from '../config/missions.ts';
import { ROOM_ITEMS } from '../config/roomItems.ts';
import { HIRING } from '../config/staff.ts';
import { missingRequirement, openCells, totalBeds, useGameStore, type GameState } from './gameStore.ts';
import { useMapStore } from './mapStore.ts';
import { useRewardStore } from './rewardStore.ts';
import { inPool, staffConfig, useStaffStore, type StaffMember } from './staffStore.ts';

export interface ActiveMission {
  id: string;
  /** Total do que a missão conta quando ela começou; 0 nas que olham a situação de agora. */
  startedAt: number;
}
type Trio<T> = readonly [T, T, T];

/** O que o save guarda. */
export interface MissionData {
  /** Sempre três, na ordem de MISSION_CATEGORIES. */
  activeMissions: Trio<ActiveMission>;
  /** Ids da fila já resgatados. */
  completed: readonly string[];
  /** Missões sem fim já resgatadas em cada espaço. */
  rounds: Trio<number>;
}
/** Save remendado ou de um formato antigo: espaço vazio recebe a próxima missão. */
export type PartialMissionData = Omit<MissionData, 'activeMissions'> & { activeMissions: readonly (ActiveMission | null)[] };

export interface MissionState extends MissionData {
  /** Entrega o prêmio e põe a próxima missão no mesmo espaço. Se ela não acabou, não faz nada. */
  claim: (slot: number) => void;
  /** Troca a missão que ficou impossível porque a sala dela foi demolida. Ela volta à fila. */
  refreshMissions: () => void;
  /** Volta a um ponto salvo; sem dados, ao começo. Chamar depois de restaurar os outros stores. */
  restoreMissions: (data?: PartialMissionData) => void;
}

export interface MissionStatus { mission: MissionConfig; progress: number; done: boolean }

/** O que as missões observam. */
export interface MissionWorld {
  game: Pick<GameState, 'served' | 'transferred' | 'earned' | 'calls' | 'patrols' | 'reputation' | 'chapter' | 'receptionLevel' | 'bookingLevel' | 'roomItems' | 'beds'>;
  zones: ReturnType<typeof useMapStore.getState>['zones'];
  members: Record<string, StaffMember>;
}
const world = (): MissionWorld => ({
  game: useGameStore.getState(), zones: useMapStore.getState().zones, members: useStaffStore.getState().members,
});

const owned = (members: MissionWorld['members']) => Object.values(members).filter((m) => m.owned);
const equipmentLevels = (zones: MissionWorld['zones']) =>
  zones.reduce((sum, { slot }) => sum + EQUIPMENT_IDS.reduce((s, id) => s + (slot?.levels?.[id] ?? 1) - 1, 0), 0);
const supportRooms = (zones: MissionWorld['zones']) => zones.filter((z) => z.slot?.room && z.isUnlocked).length;

/** Nível do equipamento; 0 sem a sala pronta. */
const equipmentAt = (id: EquipmentId, zones: MissionWorld['zones']) => {
  const zone = zones.find((z) => z.isUnlocked && z.slot?.room === EQUIPMENT[id].room);
  return zone ? zone.slot!.levels?.[id] ?? 1 : 0;
};

/** Total acumulado que a missão observa; null nas que olham a situação de agora. */
export function totalFor(type: MissionType, { game, zones, members }: MissionWorld): number | null {
  switch (type) {
    case 'serve_citizens': return game.served;
    case 'process_detainees': return game.transferred;
    case 'earn_money': return game.earned;
    case 'complete_calls': return game.calls;
    case 'complete_patrols': return game.patrols;
    case 'earn_reputation': return game.reputation;
    case 'hire_staff': return owned(members).length;
    case 'evolve_staff': return owned(members).reduce((sum, m) => sum + m.stars - 1, 0);
    case 'upgrade_equipment': return equipmentLevels(zones);
    default: return null;
  }
}

function progressOf(mission: MissionConfig, startedAt: number, w: MissionWorld): number {
  switch (mission.type) {
    case 'add_beds': return totalBeds(w.game.beds, w.zones);
    case 'build_support': return supportRooms(w.zones);
    case 'unlock_zone': return w.zones.some((z) => z.id === mission.zoneId && z.isUnlocked) ? 1 : 0;
    case 'room_part': {
      const part = mission.part!;
      if (part === 'reception_equipment') return w.game.receptionLevel;
      return part === 'booking_equipment' ? w.game.bookingLevel : ROOM_ITEMS[part].count(w.game.roomItems[part]);
    }
    case 'equipment_level': return equipmentAt(mission.equipment!, w.zones);
    default: return totalFor(mission.type, w)! - startedAt;
  }
}

export function missionStatus({ id, startedAt }: ActiveMission, w: MissionWorld): MissionStatus {
  const mission = findMission(id)!;
  const progress = Math.max(0, Math.min(mission.target, progressOf(mission, startedAt, w)));
  return { mission, progress, done: progress >= mission.target };
}

/** Dá para cumprir agora, tendo dinheiro? Se não dá, a missão espera a vez dela. */
function possible(mission: Pick<MissionConfig, 'type' | 'target' | 'zoneId' | 'equipment'>, { game, zones, members }: MissionWorld): boolean {
  switch (mission.type) {
    case 'unlock_zone': return zones.some((z) => z.id === mission.zoneId && (z.isUnlocked || !missingRequirement(z, game)));
    case 'add_beds': return openCells(zones).reduce((sum, id) => sum + BED_COSTS[id].length + 1, 0) >= mission.target;
    case 'build_support': return zones.filter((z) => z.slot && (z.slot.room || !missingRequirement(z, game))).length >= mission.target;
    case 'equipment_level': {
      const { cappedBy } = EQUIPMENT[mission.equipment!];
      return equipmentAt(mission.equipment!, zones) >= 1 && equipmentOpen(mission.equipment!, game.chapter) && (!cappedBy || equipmentAt(cappedBy, zones) >= mission.target);
    }
    case 'hire_staff': return Object.values(members).some((m) => !m.owned && inPool(m.id, game.chapter) && HIRING[staffConfig(m.id).rarity].chiefLevel <= chiefLevel(game.reputation));
    case 'evolve_staff': return owned(members).some((m) => m.stars < 5);
    case 'upgrade_equipment': return zones.some((z) => z.isUnlocked && z.slot?.room && equipmentIn(z.slot.room).some((id) => equipmentOpen(id, game.chapter) && (z.slot!.levels?.[id] ?? 1) < EQUIPMENT_MAX));
    default: return true;
  }
}

/** Próxima missão do espaço: a primeira da fila que dá para cumprir; sem nenhuma, uma sem fim. Depois de um equipamento vem outro assunto, se houver. */
function nextMission(slot: number, { completed, rounds }: Pick<MissionData, 'completed' | 'rounds'>, w: MissionWorld): ActiveMission {
  const category = MISSION_CATEGORIES[slot];
  const open = MISSIONS.filter((m) => m.category === category && !completed.includes(m.id) && possible(m, w));
  const last = completed.map(findMission).findLast((m) => m?.category === category);
  const queued = (last?.type === 'equipment_level' && open.find((m) => m.type !== 'equipment_level')) || open[0];
  const templates = REPEATABLES[category];
  const round = rounds[slot];
  const turn = templates.map((_, i) => templates[(round + i) % templates.length]);
  const mission = queued ?? repeatMission(category, turn.find((t) => possible(t, w)) ?? templates.at(-1)!, round, w.game.receptionLevel);
  return { id: mission.id, startedAt: totalFor(mission.type, w) ?? 0 };
}

/** Só a de equipamento pode ficar impossível depois de começar: a sala dela pode ser demolida. */
const stranded = ({ id }: ActiveMission, w: MissionWorld) => {
  const mission = findMission(id)!;
  return mission.type === 'equipment_level' && !possible(mission, w);
};

const replace = <T>(list: Trio<T>, slot: number, value: T) => list.map((item, i) => (i === slot ? value : item)) as unknown as Trio<T>;

function start(data?: PartialMissionData): MissionData {
  const w = world();
  const { completed, rounds } = data ?? { completed: [], rounds: [0, 0, 0] as const };
  const activeMissions = MISSION_CATEGORIES.map((_, slot) => {
    const saved = data?.activeMissions[slot];
    if (!saved || stranded(saved, w)) return nextMission(slot, { completed, rounds }, w);
    // Se a contagem recomeçou (parte quebrada do save), a missão não pode ficar impossível.
    return { id: saved.id, startedAt: Math.min(saved.startedAt, totalFor(findMission(saved.id)!.type, w) ?? 0) };
  }) as unknown as MissionData['activeMissions'];
  return { activeMissions, completed, rounds };
}

/** Só missão que dá fichas abre a tela de recompensa. As outras mostram o ganho no próprio cartão. */
export const hasRewardScreen = ({ reward }: MissionConfig) => (reward.wildcards ?? 0) > 0;

export const useMissionStore = create<MissionState>()((set, get) => ({
  ...start(),
  claim: (slot) => {
    const { activeMissions, completed, rounds } = get();
    const active = activeMissions[slot];
    if (!active) return;
    const { mission, done } = missionStatus(active, world());
    if (!done) return;
    const { money, reputation, gems = 0, wildcards = 0 } = mission.reward;
    // Paga antes de escolher: a reputação ganha pode liberar a próxima e não conta para ela.
    useGameStore.getState().credit({ money, reputation, gems });
    if (wildcards > 0) useStaffStore.getState().addWildcards(wildcards);
    if (hasRewardScreen(mission)) useRewardStore.getState().showReward({
      icon: 'trophy', title: 'MISSÃO CUMPRIDA', subtitle: mission.title, notes: '',
      items: [{ kind: 'money', amount: money }, { kind: 'reputation', amount: reputation }, { kind: 'gems', amount: gems }, { kind: 'wildcards', amount: wildcards }],
    });
    const history = MISSIONS.some((m) => m.id === mission.id)
      ? { completed: [...completed, mission.id], rounds } : { completed, rounds: replace(rounds, slot, rounds[slot] + 1) };
    set({ ...history, activeMissions: replace(activeMissions, slot, nextMission(slot, history, world())) });
  },
  refreshMissions: () => {
    const w = world();
    set((s) => ({ activeMissions: s.activeMissions.map((m, slot) => (stranded(m, w) ? nextMission(slot, s, w) : m)) as unknown as MissionData['activeMissions'] }));
  },
  restoreMissions: (data) => set(start(data)),
}));
