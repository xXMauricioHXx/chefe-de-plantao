// PROTOTYPE - NOT FOR PRODUCTION
/** Formato do save: tipos, leitura segura e migração. Sem acesso ao jogo em andamento. */
import { CALL_RULES, CALLS, type CallType } from '../config/calls.ts';
import { DAILY_GROUPS, DAILY_TASKS } from '../config/daily.ts';
import { APPROACHES, CASES, type Approach } from '../config/cases.ts';
import { CHAPTER_IDS, LAST_CHAPTER, type Chapter } from '../config/chapters.ts';
import { EQUIPMENT, EQUIPMENT_MAX, equipmentIn, type EquipmentId } from '../config/equipment.ts';
import { BED_COSTS, BOOKING_MAX, CELL_IDS, chiefLevel, moneyScale, RECEPTION_MAX, type BookingLevel, type ReceptionLevel } from '../config/economy.ts';
import { itemsAtLevels, maxStep, ROOM_ITEM_IDS, type RoomItemSteps } from '../config/roomItems.ts';
import { findMission, MISSION_CATEGORIES, MISSIONS } from '../config/missions.ts';
import { SUPPORT_ROOMS, type SupportRoomId } from '../config/rooms.ts';
import { SECTOR_IDS, type SectorId } from '../config/sectorBuffs.ts';
import { STAFF } from '../config/staff.ts';
import { TUTORIAL_STEP_IDS } from '../config/tutorialSteps.ts';
import { SEIZED_ITEMS } from '../config/seizures.ts';
import { FLEET_RULES, VEHICLES } from '../config/vehicles.ts';
import { WANTED } from '../config/wanted.ts';
import { isSlotId, ZONES, type SlotState, type SupportSlotId, type ZoneId } from '../config/zones.ts';
import { TRANSITIONS, type CaseData, type CaseRecord } from '../store/caseStore.ts';
import type { Call, DispatchData, Patrol } from '../store/dispatchStore.ts';
import type { FleetData, FleetVehicle } from '../store/fleetStore.ts';
import type { Resources, Totals } from '../store/gameStore.ts';
import { roomFits } from '../store/mapStore.ts';
import type { ActiveMission, PartialMissionData } from '../store/missionStore.ts';
import type { OfflineData } from '../store/offlineStore.ts';
import type { AdUsage } from '../store/monetizationStore.ts';
import { newMember, type StaffMember, type StaffState } from '../store/staffStore.ts';
import type { SeizureData } from '../store/seizureStore.ts';
import { dayBefore, STREAK_DAYS, WELCOME_DAYS, type CaseTotals, type DailyData, type DailyTask } from '../store/dailyStore.ts';
import type { TutorialData } from '../store/tutorialStore.ts';
import { currentWanted, poolClues, type WantedData, type WantedRecord } from '../store/wantedStore.ts';

export const SAVE_VERSION = 7;

/** Parte que existe desde o formato 1. Se ela estiver ruim, o save inteiro é ignorado. */
interface CoreSave extends Resources, Totals {
  chapter: Chapter;
  receptionLevel: ReceptionLevel;
  bookingLevel: BookingLevel;
  roomItems: RoomItemSteps;
  beds: Record<string, number>;
  /** Salas fixas compradas. Slots ficam em `slots`. */
  unlockedZones: ZoneId[];
}

export interface SaveData extends CoreSave {
  version: typeof SAVE_VERSION;
  /** O save era de antes dos preços novos: dinheiro antes e depois da conversão, para avisar o jogador. Nunca é gravado. */
  repriced?: { from: number; to: number };
  /** A história tinha acabado neste save e ganhou capítulos: avisa o jogador. Nunca é gravado. */
  continued?: true;
  slots: Partial<Record<SupportSlotId, SlotState>>;
  /** Obras em andamento nas zonas sem slot: fim de cada uma (ms). */
  works?: Partial<Record<ZoneId, number>>;
  /** Espaço vazio ou quebrado recebe uma missão nova. */
  missions: PartialMissionData;
  /** Partes novas: uma parte ausente ou quebrada recomeça sozinha, sem perder as outras. */
  staff?: Pick<StaffState, 'members' | 'wildcardTokens'>;
  fleet?: FleetData;
  dispatch?: DispatchData;
  cases?: CaseData;
  wanted?: WantedData;
  /** O que está nas prateleiras de Provas e Apreensões. */
  seizures?: SeizureData;
  ads?: AdUsage;
  /** Missões do dia; ausente ou quebrada, vêm novas. */
  daily?: DailyData;
  /** Ganho com o jogo fechado, ainda não coletado. */
  offline?: OfflineData;
  /** Falas da secretária já vistas; ausente em saves antigos, que veem todas. */
  tutorial?: TutorialData;
  /** Último instante em que o jogo estava aberto e à vista (ms). Só existe no save gravado. */
  savedAt?: number;
}

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isTime = (v: unknown): v is number | null => v === null || isAmount(v);
const isText = (v: unknown): v is string => typeof v === 'string';
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);
const isLevel = (v: unknown): v is 1 | 2 | 3 => v === 1 || v === 2 || v === 3;
const oneOf = (v: unknown, options: readonly unknown[]) => options.includes(v);

const STAFF_IDS = STAFF.map((s) => s.id);
const isTeam = (v: unknown): v is string[] => isTextList(v) && v.every((id) => STAFF_IDS.includes(id));

/** Salas que viraram slots: as do formato 1 e, no 7, o Heliponto. Cada slot tem como padrão a sala que ficava ali. */
const OLD_ZONES: Record<string, SupportSlotId> = {
  armory: 'slot_1', investigation: 'slot_2', break_room: 'slot_3', gym: 'slot_4', infirmary: 'slot_5', helipad: 'slot_helipad',
};

/** Até o formato 2, Recepção e Fichamento tinham 3 níveis. Cada um vira o nível de hoje com os mesmos móveis. */
const OLD_LEVELS: Record<number, number> = { 1: 1, 2: 4, 3: 7 };
/** Nível de uma sala, convertido se o save for antigo. Null = inválido. */
function readLevel(raw: unknown, version: unknown, max: number): number | null {
  if (!isCount(version) || version < 3) return isLevel(raw) ? OLD_LEVELS[raw] : null;
  return isCount(raw) && raw >= 1 && raw <= max ? raw : null;
}

/** Item ausente (save de quando a sala melhorava inteira) ou inválido: vale o que o nível da sala trazia. */
function readRoomItems(raw: unknown, old: RoomItemSteps): RoomItemSteps {
  return Object.fromEntries(ROOM_ITEM_IDS.map((id) => {
    const step = isObject(raw) ? raw[id] : undefined;
    return [id, isCount(step) && step >= 1 && step <= maxStep(id) ? step : old[id]];
  })) as RoomItemSteps;
}

/** Celas de antes das camas extras, ou com número inválido, voltam a ter uma. */
function readBeds(raw: unknown): Record<string, number> {
  return Object.fromEntries(CELL_IDS.map((id) => {
    const beds = isObject(raw) ? raw[id] : undefined;
    return [id, isCount(beds) && beds >= 1 && beds <= BED_COSTS[id].length + 1 ? beds : 1];
  }));
}

const before = (version: unknown, format: number) => !isCount(version) || version < format;

/** Preços até o formato 4: da sala e do nível 2 de cada equipamento; o nível 3 custava o triplo. Demolir devolve parte do que foi pago de verdade. */
const OLD_ROOM_COST: Record<SupportRoomId, number> = { kitchen: 1000, armory: 1500, gym: 2000, infirmary: 2000, forensic_lab: 3000, radio_center: 5000, evidence: 10_000, detectives: 20_000, helipad: 0 };
const OLD_UPGRADE_COST: Record<EquipmentId, number> = {
  coffee: 600, pantry: 500, tables: 800, punching_bag: 900, weights: 1000, treadmill: 800, workbench: 1200, vests: 1200, ammo_safe: 1000, research: 1500,
  beds: 1200, medicine: 1000, diagnosis: 800, radio_console: 4000, phone_lines: 3000, city_map: 3000, shelves: 6000, seal_desk: 7000, evidence_locker: 8000,
  clue_board: 15_000, profiles: 10_000, detective_desks: 12_000, helicopter: 0, spotlight: 0,
};

/** Equipamentos, melhorias em curso e valor pago de uma sala. Até o formato 4 eram 3 níveis: cada um vira o nível de hoje com o mesmo efeito. */
function readEquipment(room: SupportRoomId, saved: Raw, version: unknown): Pick<SlotState, 'levels' | 'upgrades' | 'paid'> {
  const ids = equipmentIn(room);
  const raw = isObject(saved.levels) ? saved.levels : {};
  if (before(version, 5)) {
    const old = ids.flatMap((id): [EquipmentId, number][] => (isLevel(raw[id]) ? [[id, raw[id]]] : []));
    return {
      ...(isObject(saved.levels) && { levels: Object.fromEntries(old.map(([id, level]) => [id, OLD_LEVELS[level]])) }),
      paid: OLD_ROOM_COST[room] + old.reduce((sum, [id, level]) => sum + OLD_UPGRADE_COST[id] * [0, 1, 4][level - 1], 0),
    };
  }
  const levels = Object.fromEntries(ids.flatMap((id) => { const v = raw[id]; return isCount(v) && v >= 1 && v <= EQUIPMENT_MAX ? [[id, v]] : []; }));
  const upgrades = Object.entries(isObject(saved.upgrades) ? saved.upgrades : {})
    .filter(([id, time]) => ids.includes(id as EquipmentId) && isAmount(time) && (levels[id] ?? 1) < EQUIPMENT_MAX);
  return {
    ...(isObject(saved.levels) && { levels }), ...(upgrades.length > 0 && { upgrades: Object.fromEntries(upgrades) }), // Pago nos preços do formato 6: vale o que a sala custa hoje, ou demolir renderia mais do que construir.
    ...(isCount(saved.paid) && !before(version, 7) && { paid: saved.paid }),
  };
}

function readWorks(raw: unknown, bought: readonly unknown[]): NonNullable<SaveData['works']> {
  return Object.fromEntries(ZONES.flatMap((z) => (z.buildMinutes && !bought.includes(z.id) && isObject(raw) && isAmount(raw[z.id]) ? [[z.id, raw[z.id]]] : [])));
}

function readSlots(raw: unknown, oldZones: readonly unknown[], oldWorks: unknown, version: unknown): SaveData['slots'] {
  const slots: SaveData['slots'] = {};
  const used = new Set<SupportRoomId>();
  for (const zone of ZONES) {
    if (!isSlotId(zone.id)) continue;
    const id = zone.id;
    const saved = isObject(raw) ? raw[id] : undefined;
    if (isObject(saved) && saved.owned === true && isTime(saved.readyAt)) {
      const room = isText(saved.room) && Object.hasOwn(SUPPORT_ROOMS, saved.room) && roomFits(zone, saved.room as SupportRoomId) && !used.has(saved.room as SupportRoomId) ? saved.room as SupportRoomId : null;
      if (room) used.add(room);
      slots[id] = { owned: true, room, readyAt: room ? saved.readyAt : null, ...(room && readEquipment(room, saved, version)) };
    } else if (oldZones.some((old) => isText(old) && OLD_ZONES[old] === id)) {
      slots[id] = { owned: true, room: zone.defaultRoom ?? null, readyAt: null, ...(zone.defaultRoom && { paid: OLD_ROOM_COST[zone.defaultRoom] }) };
    } else if (id === 'slot_helipad' && isObject(oldWorks) && isAmount(oldWorks.helipad)) {
      // Estava em obra quando ainda era uma área.
      slots[id] = { owned: true, room: 'helipad', readyAt: oldWorks.helipad };
    }
  }
  return slots;
}

function readStaff(raw: unknown): SaveData['staff'] {
  if (!isObject(raw) || !isObject(raw.members) || !isCount(raw.wildcardTokens)) return undefined;
  const saved = raw.members;
  // Pessoa por pessoa: quem entrar no elenco depois começa do zero, sem invalidar os outros.
  const led = new Set<SectorId>();
  const members = Object.fromEntries(STAFF.map((config) => {
    const m = saved[config.id];
    const valid = isObject(m) && typeof m.owned === 'boolean' && oneOf(m.stars, [1, 2, 3, 4, 5]) && isCount(m.tokens)
      && isAmount(m.energy) && isAmount(m.trainedStrength) && isTime(m.busyUntil)
      && oneOf(m.status, ['idle', 'patrolling', 'on_call', 'in_operation', 'resting', 'training', 'injured', 'assigned_lead']);
    if (!valid) return [config.id, newMember(config)];
    // Campos das salas operacionais: não existem em saves anteriores a elas.
    const care = {
      assisted: m.assisted === true, boost: isAmount(m.boost) && m.boost < 1 ? m.boost : 0,
      injury: m.status !== 'injured' ? null : m.injury === 'severe' ? 'severe' as const : 'light' as const,
    };
    // Um chefe por setor; o que não fizer sentido volta a ficar livre.
    const sector = m.status === 'assigned_lead' ? SECTOR_IDS.find((id) => id === m.assignedSectorId && !led.has(id)) ?? null : null;
    if (sector) led.add(sector);
    const lead = { assignedSectorId: sector, taskTime: isAmount(m.taskTime) ? m.taskTime : null, ...(m.status === 'assigned_lead' && { busyUntil: null, ...(!sector && { status: 'idle' as const }) }) };
    return [config.id, { ...(m as unknown as StaffMember), ...care, ...lead, id: config.id }];
  }));
  return { members, wildcardTokens: raw.wildcardTokens };
}

function readFleet(raw: unknown): SaveData['fleet'] {
  const valid = (v: unknown): v is FleetVehicle => isObject(v) && isText(v.id) && isText(v.category) && Object.hasOwn(VEHICLES, v.category)
    && isCount(v.capacityLevel) && isTime(v.busyUntil) && oneOf(v.status, ['parked', 'on_patrol', 'on_call', 'in_operation', 'maintenance']);
  if (!isObject(raw) || !isCount(raw.nextVehicle) || !Array.isArray(raw.vehicles) || !raw.vehicles.every(valid)) return undefined;
  return { vehicles: raw.vehicles, nextVehicle: raw.nextVehicle, extraBays: isCount(raw.extraBays) ? Math.min(raw.extraBays, FLEET_RULES.extraBayCosts.length) : 0 };
}

function readDispatch(raw: unknown): SaveData['dispatch'] {
  if (!isObject(raw) || !isAmount(raw.nextCallAt) || !isCount(raw.nextId)) return undefined;
  const patrol = (p: unknown): p is Patrol => isObject(p) && isText(p.id) && isText(p.vehicleId) && isTeam(p.officerIds) && isAmount(p.endsAt) && isCount(p.cycles);
  const call = (c: unknown): c is Call => isObject(c) && isText(c.id) && isText(c.type) && Object.hasOwn(CALLS, c.type)
    && oneOf(c.status, ['open', 'active']) && isAmount(c.endsAt) && (c.vehicleId === null || isText(c.vehicleId)) && isTeam(c.officerIds);
  if (!Array.isArray(raw.patrols) || !raw.patrols.every(patrol) || !Array.isArray(raw.calls) || !raw.calls.every(call)) return undefined;
  // Saves antigos não têm a lista: começa vazia.
  const recentCalls = isTextList(raw.recentCalls) ? raw.recentCalls.filter((t): t is CallType => Object.hasOwn(CALLS, t)).slice(-CALL_RULES.noRepeat) : [];
  return { patrols: raw.patrols, calls: raw.calls, nextCallAt: raw.nextCallAt, nextId: raw.nextId, recentCalls };
}

function readCases(raw: unknown): SaveData['cases'] {
  if (!isObject(raw) || !isAmount(raw.nextCaseAt) || !Array.isArray(raw.records)) return undefined;
  const running = (r: unknown) => r === null || (isObject(r) && isAmount(r.endsAt) && isTeam(r.officerIds) && (r.vehicleId === null || isText(r.vehicleId)));
  const valid = (r: unknown): r is CaseRecord => {
    if (!isObject(r)) return false;
    const config = CASES.find((c) => c.id === r.id);
    return !!config && isText(r.status) && Object.hasOwn(TRANSITIONS, r.status) && isTime(r.decideBy)
      && isCount(r.step) && r.step < config.steps.length && running(r.running) && isTextList(r.clues)
      && Array.isArray(r.history) && r.history.every((h) => isObject(h) && isAmount(h.at) && isText(h.text));
  };
  // Um caso retirado do jogo sai da lista sem apagar os demais.
  const tierSeen = isLevel(raw.tierSeen) ? raw.tierSeen : 1;
  return { records: raw.records.filter(valid).map((r) => ({ ...r, round: isCount(r.round) ? r.round : 0, approach: isText(r.approach) && Object.hasOwn(APPROACHES, r.approach) ? r.approach as Approach : null })), nextCaseAt: raw.nextCaseAt, tierSeen, clueDue: raw.clueDue === true };
}

/** Até o formato 5, o nível do chefe abria as áreas. Quem já tinha direito a elas não perde. */
const OLD_CHAPTER_CHIEF = [1, 5, 8, 13, 18];
function readChapter(d: Raw, reputation: number): Chapter {
  const saved = CHAPTER_IDS.find((c) => c === d.chapter);
  if (!before(d.version, 6)) return saved ?? 1;
  return OLD_CHAPTER_CHIEF.filter((level) => chiefLevel(reputation) >= level).length as Chapter;
}

/** Procurado por procurado: um novo no jogo ou um registro quebrado começa do zero. */
function readWanted(d: Raw): WantedData {
  const raw = isObject(d.wanted) ? d.wanted : {};
  const saved = isObject(raw.records) ? raw.records : {};
  // Antes dos Procurados, as pistas só eram contadas, junto das patrulhas.
  const old = isObject(d.dispatch) ? d.dispatch.wantedClues : 0;
  const spare = isObject(d.wanted) ? raw.spareClues : old;
  const running = (r: unknown): r is NonNullable<WantedRecord['running']> => isObject(r) && isAmount(r.endsAt) && isTeam(r.officerIds) && isText(r.vehicleId) && isAmount(r.chance) && r.chance <= 1;
  const records = Object.fromEntries(WANTED.map(({ id, clues, stages }): [string, WantedRecord] => {
    const r = isObject(saved[id]) ? saved[id] : {};
    return [id, {
      clues: isCount(r.clues) ? Math.min(r.clues, clues) : 0, stage: isCount(r.stage) && r.stage < stages.length ? r.stage : 0, running: running(r.running) ? r.running : null,
      capturedAt: isAmount(r.capturedAt) ? r.capturedAt : null, report: isText(r.report) ? r.report : null,
    }];
  }));
  // Se o procurado pede menos pistas do que pedia, as que passaram do limite ficam guardadas.
  const extra = WANTED.reduce((sum, { id, clues }) => {
    const r = isObject(saved[id]) ? saved[id] : {};
    return sum + (isCount(r.clues) && !isAmount(r.capturedAt) ? Math.max(0, r.clues - clues) : 0);
  }, 0);
  const data = { records, spareClues: (isCount(spare) ? spare : 0) + extra };
  // Até o formato 5, a ordem era outra: as pistas de quem ainda está solto vão para quem é investigado agora.
  return before(d.version, 6) ? poolClues(data) : data;
}

/** Ordem das missões até o formato 3, quando havia uma por vez e o save guardava só a posição. */
const OLD_MISSIONS = [
  'citizens_1', 'detainees_1', 'reception_3', 'cells_2_3', 'citizens_2', 'booking_3', 'reception_5', 'booking_5', 'detainees_2',
  'cells_4_5', 'detainees_3', 'reception_7', 'booking_7', 'reception_10', 'booking_10',
];

function readMissions(d: Raw, { served, transferred }: Pick<Totals, 'served' | 'transferred'>): PartialMissionData {
  const empty = MISSION_CATEGORIES.map(() => null);
  if (isObject(d.missions)) {
    const { activeMissions, completed, rounds } = d.missions;
    const done = isTextList(completed) ? MISSIONS.filter((m) => completed.includes(m.id)).map((m) => m.id) : [];
    const saved: readonly unknown[] = Array.isArray(activeMissions) ? activeMissions : empty;
    return {
      activeMissions: MISSION_CATEGORIES.map((category, slot): ActiveMission | null => {
        const active = saved[slot];
        const valid = isObject(active) && isText(active.id) && isCount(active.startedAt) && !done.includes(active.id) && findMission(active.id)?.category === category;
        return valid ? { id: active.id as string, startedAt: active.startedAt as number } : null;
      }),
      completed: done,
      rounds: Array.isArray(rounds) && rounds.length === 3 && rounds.every(isCount) ? rounds as unknown as PartialMissionData['rounds'] : [0, 0, 0],
    };
  }
  // Formato antigo: o que veio antes vira histórico e a missão em curso segue no espaço dela, com o progresso.
  const index = isCount(d.currentMissionIndex) ? d.currentMissionIndex : 0;
  const progress = isCount(d.currentMissionProgress) ? d.currentMissionProgress : 0;
  const current = OLD_MISSIONS[index] === undefined ? undefined : findMission(OLD_MISSIONS[index]);
  const total = current?.type === 'serve_citizens' ? served : current?.type === 'process_detainees' ? transferred : 0;
  return {
    activeMissions: MISSION_CATEGORIES.map((category) => (current?.category === category ? { id: current.id, startedAt: Math.max(0, total - progress) } : null)),
    completed: OLD_MISSIONS.slice(0, index), rounds: [0, 0, 0],
  };
}

/** Na mudança para 10 níveis de equipamento, os que o jogador já tinha não pagam os prêmios novos, que são bem maiores. A missão em curso continua valendo. */
function withoutOldPrizes(missions: PartialMissionData, slots: SaveData['slots']): PartialMissionData {
  const levels: Partial<Record<EquipmentId, number>> = Object.assign({}, ...Object.values(slots).map((slot) => slot.levels));
  const active = missions.activeMissions.map((m) => m?.id);
  const had = MISSIONS.filter((m) => m.equipment && m.target <= (levels[m.equipment] ?? 1) && !missions.completed.includes(m.id) && !active.includes(m.id));
  return { ...missions, completed: [...missions.completed, ...had.map((m) => m.id)] };
}

/** Item por item: um quebrado, ou que saiu do jogo, some sem levar os outros. */
function readSeizures(raw: unknown): SaveData['seizures'] {
  if (!isObject(raw) || !Array.isArray(raw.items) || !isCount(raw.nextId)) return undefined;
  const items = raw.items.filter((i) => isObject(i) && isCount(i.id) && isText(i.kind) && Object.hasOwn(SEIZED_ITEMS, i.kind) && isCount(i.value) && isText(i.from));
  return { items: items.slice(0, Math.max(...EQUIPMENT.shelves.values)), nextId: raw.nextId };
}

function readAds(raw: unknown): SaveData['ads'] {
  if (!isObject(raw) || !isText(raw.day) || !isObject(raw.used) || !Object.values(raw.used).every(isCount)) return undefined;
  return { day: raw.day, used: raw.used as AdUsage['used'] };
}

const readOffline = (raw: unknown): SaveData['offline'] =>
  (isObject(raw) && isCount(raw.money) && isAmount(raw.ms) ? { money: raw.money, ms: raw.ms } : undefined);

/** Antes os dias completos eram contados por semana, sem precisar ser seguidos: os já feitos entram na sequência. */
function readStreak(raw: Record<string, unknown>, day: string, dayDone: boolean): DailyData['streak'] {
  const { streak, week } = raw;
  if (isObject(streak) && isText(streak.last) && isCount(streak.days)) return { last: streak.last, days: Math.min(STREAK_DAYS, streak.days) };
  if (!isObject(week) || !isCount(week.days) || week.days === 0 || day === '') return { last: '', days: 0 };
  return { last: dayDone ? day : dayBefore(day), days: Math.min(STREAK_DAYS, week.days) };
}

/** Save de antes do calendário: começa quem ainda está no capítulo 1 e não completou nenhum dia; os outros seguem com a sequência. */
function readWelcome(raw: unknown, chapter: Chapter, streak: DailyData['streak']): DailyData['welcome'] {
  if (isObject(raw) && isText(raw.last) && isCount(raw.got)) return { last: raw.last, got: Math.min(WELCOME_DAYS, raw.got) };
  return { last: '', got: chapter > 1 || streak.last !== '' ? WELCOME_DAYS : 0 };
}

function readDaily(raw: unknown, chapter: Chapter): SaveData['daily'] {
  const none = { last: '', days: 0 };
  const empty: DailyData = { day: '', tasks: [], totals: { cases: 0, steps: 0, calm: 0, bold: 0 }, streak: none, welcome: readWelcome(undefined, chapter, none) };
  if (!isObject(raw) || !isText(raw.day) || !Array.isArray(raw.tasks) || !isObject(raw.totals)) return empty;
  const { cases, steps, calm, bold } = raw.totals;
  const totals = { cases, steps, calm, bold };
  if (!Object.values(totals).every(isCount)) return empty;
  const valid = (t: unknown): t is DailyTask => isObject(t) && isText(t.kind) && Object.hasOwn(DAILY_TASKS, t.kind) && isCount(t.startedAt) && typeof t.claimed === 'boolean';
  const streak = readStreak(raw, raw.day, raw.tasks.every((t) => isObject(t) && t.claimed === true));
  const kept = { totals: totals as CaseTotals, streak, welcome: readWelcome(raw.welcome, chapter, streak) };
  // Uma tarefa que saiu do jogo invalida só o dia: a sequência e as contagens ficam.
  return raw.tasks.length === DAILY_GROUPS.length && raw.tasks.every(valid) ? { day: raw.day, tasks: raw.tasks, ...kept } : { day: '', tasks: [], ...kept };
}

function readTutorial(raw: unknown): SaveData['tutorial'] {
  if (!isObject(raw) || !isTextList(raw.completedStepIds)) return undefined;
  const done = raw.completedStepIds;
  return { completedStepIds: TUTORIAL_STEP_IDS.filter((id) => done.includes(id)), tutorialEnabled: raw.tutorialEnabled !== false };
}

/** Até o formato 6, a renda crescia 12% por nível depois do 10. O dinheiro guardado encolhe na mesma medida que ela. */
const OLD_LATE_INCOME = 1.12;
const HAND_LEVELS = 10;
const incomeChange = (level: number) => moneyScale(level) / OLD_LATE_INCOME ** Math.max(0, level - HAND_LEVELS);

/** Lê um save em texto, do formato atual ou de um anterior. Null se o JSON ou a parte principal não fizer sentido. */
export function parseSave(text: string | null): SaveData | null {
  if (!text) return null;
  let d: unknown;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(d)) return null;
  const { money, gems, reputation, served, transferred, unlockedZones } = d;
  const receptionLevel = readLevel(d.receptionLevel, d.version, RECEPTION_MAX);
  const bookingLevel = readLevel(d.bookingLevel, d.version, BOOKING_MAX);
  if (!isCount(money) || !isCount(gems) || !isCount(reputation) || !isCount(served) || !isCount(transferred)
    || receptionLevel === null || bookingLevel === null || !Array.isArray(unlockedZones)) return null;
  const slots = readSlots(d.slots, unlockedZones, d.works, d.version);
  const wanted = readWanted(d);
  const savedChapter = readChapter(d, reputation);
  // Quem já prendeu o último chefão entra direto no capítulo novo.
  const chapter = Math.max(savedChapter, currentWanted(wanted.records)?.chapter ?? LAST_CHAPTER) as Chapter;
  const old = before(d.version, 7);
  const today = (amount: number) => (old ? Math.round(amount * incomeChange(receptionLevel)) : amount);
  const seizures = readSeizures(d.seizures);
  const offline = readOffline(d.offline);
  return {
    version: SAVE_VERSION,
    ...(old && { repriced: { from: money, to: today(money) } }),
    ...(chapter > savedChapter && { continued: true as const }),
    chapter, money: today(money), gems, reputation, served, transferred, receptionLevel, bookingLevel, roomItems: readRoomItems(d.roomItems, itemsAtLevels(receptionLevel, bookingLevel)), beds: readBeds(d.beds),
    // Contagens criadas no formato 4.
    earned: isCount(d.earned) ? d.earned : 0, calls: isCount(d.calls) ? d.calls : 0, patrols: isCount(d.patrols) ? d.patrols : 0,
    orderPoints: isCount(d.orderPoints) ? d.orderPoints : 0,
    xp: isCount(d.xp) ? d.xp : 0,
    // Uma sala que saiu do jogo é ignorada, sem perder o resto do progresso.
    unlockedZones: ZONES.filter((z) => !z.slot && unlockedZones.includes(z.id)).map((z) => z.id),
    slots,
    works: readWorks(d.works, unlockedZones),
    missions: before(d.version, 5) ? withoutOldPrizes(readMissions(d, { served, transferred }), slots) : readMissions(d, { served, transferred }),
    staff: readStaff(d.staff), fleet: readFleet(d.fleet), dispatch: readDispatch(d.dispatch), cases: readCases(d.cases), wanted, seizures: seizures && { ...seizures, items: seizures.items.map((i) => ({ ...i, value: today(i.value) })) }, ads: readAds(d.ads), daily: readDaily(d.daily, chapter), offline: offline && { ...offline, money: today(offline.money) }, tutorial: readTutorial(d.tutorial),
    ...(isAmount(d.savedAt) && { savedAt: d.savedAt }),
  };
}
