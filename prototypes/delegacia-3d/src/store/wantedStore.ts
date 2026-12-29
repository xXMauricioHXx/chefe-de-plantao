// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { CASE_RULES } from '../config/cases.ts';
import { CHAPTERS, LAST_CHAPTER, type Chapter } from '../config/chapters.ts';
import { moneyScale } from '../config/economy.ts';
import { EQUIPMENT, type EquipmentLevel } from '../config/equipment.ts';
import { VEHICLES } from '../config/vehicles.ts';
import { WANTED, WANTED_RULES, WANTED_TIERS, type WantedConfig, type WantedReward, type WantedStage } from '../config/wanted.ts';
import { ZONES } from '../config/zones.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { minutes } from './debugStore.ts';
import { hasFreeCar, useFleetStore, type FleetVehicle } from './fleetStore.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentLevel, equipmentValue, hasRoom } from './mapStore.ts';
import { dayOf } from './monetizationStore.ts';
import { useNoticeStore } from './noticeStore.ts';
import { useNpcStore } from './npcStore.ts';
import { useRewardStore } from './rewardStore.ts';
import { seize } from './seizureStore.ts';
import { availableStaff, leadBuff, passiveValue, staffConfig, teamBoost, useStaffStore, type StaffMember } from './staffStore.ts';
import { failureRisk, hurtText, injureTeam, injuryRisk, investigationFactor, reserveTeam, strengthOfTeam } from './team.ts';

/** `locked` = ainda não é a vez dele; `tracking` = juntando pistas; `ready` = pronto para a operação. */
export type WantedStatus = 'locked' | 'tracking' | 'ready' | 'in_operation' | 'captured';

/** Só o que muda. A situação é calculada por `wantedStatus`. */
export interface WantedRecord {
  clues: number;
  /** Partes da captura já vencidas. Uma falha não as desfaz. */
  stage: number;
  /** `chance` é a que o jogador viu ao despachar: nada que mude depois altera o sorteio. */
  running: { endsAt: number; officerIds: readonly string[]; vehicleId: string; chance: number } | null;
  capturedAt: number | null;
  /** Relatório da última operação. */
  report: string | null;
}

export interface WantedData {
  records: Readonly<Record<string, WantedRecord>>;
  /** Pistas achadas quando ninguém precisava delas. Vão para o próximo procurado que aparecer. */
  spareClues: number;
  /** Dia em que o jogo começou: nele as pistas não têm limite. Vazio até o relógio rodar. */
  firstDay: string;
  /** Pistas que já contaram no último dia em que houve alguma. */
  clueDay: { day: string; found: number };
}

/** Em `firstDay`, para quem já jogava antes de haver limite. */
export const NO_FIRST_DAY = '-';

export interface WantedState extends WantedData {
  /** Soma ao procurado da vez, até o limite do dia; o que passar do que ele pede fica guardado para o seguinte. `source` diz de onde veio. */
  addClues: (amount: number, source?: string, now?: number) => void;
  startOperation: (id: string, vehicleId: string, officerIds: readonly string[], now?: number) => Result;
  /** Conclui operações vencidas e entrega as pistas guardadas. */
  advanceWanted: (now: number, random?: () => number) => void;
  resetWanted: (data?: WantedData) => void;
}

const CONFIG = new Map(WANTED.map((w) => [w.id, w]));
export const wantedConfig = (id: string): WantedConfig => {
  const config = CONFIG.get(id);
  if (!config) throw new Error(`Procurado desconhecido: ${id}`);
  return config;
};

type Records = WantedData['records'];

/** O alvo da investigação: o primeiro da história ainda solto. */
export const currentWanted = (records: Records) => WANTED.find((w) => records[w.id].capturedAt === null);

export function wantedStatus(config: WantedConfig, records: Records): WantedStatus {
  const { clues, running, capturedAt } = records[config.id];
  if (capturedAt !== null) return 'captured';
  if (running) return 'in_operation';
  if (config !== currentWanted(records)) return 'locked';
  return clues >= config.clues ? 'ready' : 'tracking';
}

/** Já se sabe quem é? O comparsa aparece com a primeira pista; os outros são entregues por quem foi preso antes. */
export function isRevealed(config: WantedConfig, records: Records) {
  const { clues, running, capturedAt } = records[config.id];
  return clues > 0 || running !== null || capturedAt !== null || (config.role !== 'runner' && config === currentWanted(records));
}

/** Quem recebe a próxima pista; undefined se o alvo já foi localizado ou se não resta ninguém. */
export const trackedWanted = (records: Records) => WANTED.find((w) => wantedStatus(w, records) === 'tracking');
export const readyWanted = (records: Records) => WANTED.filter((w) => wantedStatus(w, records) === 'ready');

/** A parte da captura que vem agora. */
export const stageOf = (config: WantedConfig, records: Records): WantedStage => config.stages[records[config.id].stage];

/** Localizados para quem já há sala, viatura e policiais livres. */
export function wantedToStart(records: Records) {
  if (!hasRoom('chief_office')) return [];
  const free = availableStaff(WANTED_RULES.energyCost).length;
  const { vehicles } = useFleetStore.getState();
  return readyWanted(records).filter(({ tier }) => {
    const { min } = WANTED_TIERS[tier].officers;
    return free >= min && hasFreeCar(vehicles, min);
  });
}

/** Pistas que ainda faltam para prender todos, fora as guardadas. */
const cluesMissing = ({ records, spareClues }: Pick<WantedData, 'records' | 'spareClues'>) =>
  WANTED.reduce((sum, w) => sum + (records[w.id].capturedAt === null ? Math.max(0, w.clues - records[w.id].clues) : 0), 0) - spareClues;
export const needsClues = (data: Pick<WantedData, 'records' | 'spareClues'>) => cluesMissing(data) > 0;

/** Pistas que ainda contam hoje. Infinito no primeiro dia de jogo. */
export function cluesLeftToday({ firstDay, clueDay }: Pick<WantedData, 'firstDay' | 'clueDay'>, now: number) {
  const day = dayOf(now);
  if (firstDay === '' || firstDay === day) return Infinity;
  return Math.max(0, WANTED_RULES.cluesPerDay - (clueDay.day === day ? clueDay.found : 0));
}

/** Tira as pistas de quem está solto e as guarda para o alvo da vez. */
export const poolClues = (data: WantedData): WantedData => {
  const loose = WANTED.filter((w) => data.records[w.id].capturedAt === null && !data.records[w.id].running);
  return {
    ...data, spareClues: data.spareClues + loose.reduce((sum, w) => sum + data.records[w.id].clues, 0),
    records: { ...data.records, ...Object.fromEntries(loose.map((w) => [w.id, { ...data.records[w.id], clues: 0, report: null }])) },
  };
};

/** O dinheiro acompanha a renda da delegacia, como nos casos. */
export const wantedReward = ({ reward }: WantedConfig, receptionLevel: number): WantedReward =>
  ({ ...reward, money: Math.round(reward.money * moneyScale(receptionLevel)) });

/** Chance e de onde ela vem, em fração. */
export interface OperationOdds { chance: number; strength: number; vehicle: number; armory: number; passives: number }

/**
 * Chance de vencer uma parte da captura: 50% com força igual à dificuldade, mais os bônus, entre 5% e 95%. Sem dificuldade, 100%.
 * `armoryLevel` é o nível da bancada do armeiro (0 = sem Arsenal); `armoryLead`, o bônus do chefe do Arsenal.
 */
export function calculateOperationOdds({ tier, kind, difficulty }: Pick<WantedConfig, 'tier'> & Pick<WantedStage, 'kind' | 'difficulty'>, vehicle: Pick<FleetVehicle, 'category'> | null,
  officers: readonly StaffMember[], armoryLevel: 0 | EquipmentLevel, armoryLead = 0): OperationOdds {
  const best = (effect: 'high_tier_success' | 'extra_clue') => Math.max(0, ...officers.map((m) => passiveValue(m.id, effect)));
  const odds = {
    strength: strengthOfTeam(officers, kind),
    vehicle: (vehicle && VEHICLES[vehicle.category].equipmentBonus.in_operation) ?? 0,
    armory: (armoryLevel === 0 ? 0 : EQUIPMENT.workbench.values[armoryLevel - 1]) + armoryLead,
    passives: (tier >= 2 ? best('high_tier_success') : 0) + (tier === 3 && best('extra_clue') > 0 ? WANTED_RULES.senseBonus : 0),
  };
  if (officers.length === 0) return { ...odds, chance: 0 };
  if (difficulty === null) return { ...odds, chance: 1 };
  const chance = 0.5 * (odds.strength / difficulty) + odds.vehicle + odds.armory + odds.passives;
  return { ...odds, chance: Math.min(CASE_RULES.maxSuccess, Math.max(CASE_RULES.minSuccess, chance)) };
}

/** A chance da parte de agora, com a viatura, os policiais e o Arsenal de agora. */
export function currentOdds(config: WantedConfig, vehicleId: string | null, officerIds: readonly string[]) {
  const { members } = useStaffStore.getState();
  const vehicle = useFleetStore.getState().vehicles.find((v) => v.id === vehicleId) ?? null;
  const stage = stageOf(config, useWantedStore.getState().records);
  return { vehicle, odds: calculateOperationOdds({ tier: config.tier, ...stage }, vehicle, officerIds.map((id) => members[id]), equipmentLevel('workbench'), leadBuff('armory')) };
}

/** Minutos de uma parte da captura, com pausa na Cozinha, velocidade da viatura e esteiras ou faro de investigador. */
export const operationMinutes = ({ chapter }: WantedConfig, { kind }: Pick<WantedStage, 'kind'>, vehicle: Pick<FleetVehicle, 'category'> | null, officerIds: readonly string[]) =>
  CHAPTERS[chapter].stepMinutes * (1 - teamBoost(officerIds)) * (kind === 'investigation' ? investigationFactor(officerIds) : 1 - equipmentValue('treadmill', 0))
  / (vehicle ? VEHICLES[vehicle.category].speed : 1);

/** Salas e espaços que abrem ao passar de um capítulo a outro, para contar ao jogador. */
const zonesOpened = (from: Chapter, to: Chapter) => {
  const names = ZONES.filter(({ requirement }) => requirement?.chapter && requirement.chapter > from && requirement.chapter <= to).map((z) => z.name);
  const lots = names.filter((n) => n === 'Espaço livre').length;
  return [...names.filter((n) => n !== 'Espaço livre'), ...(lots > 0 ? [lots > 1 ? `${lots} espaços livres` : '1 espaço livre'] : [])].join(', ');
};

const initial = (): WantedData => ({
  records: Object.fromEntries(WANTED.map((w) => [w.id, { clues: 0, stage: 0, running: null, capturedAt: null, report: null }])), spareClues: 0,
  firstDay: '', clueDay: { day: '', found: 0 },
});

export const useWantedStore = create<WantedState>()((set, get) => {
  const { notify } = useNoticeStore.getState();
  const patch = (id: string, change: Partial<WantedRecord>) => set((s) => ({ records: { ...s.records, [id]: { ...s.records[id], ...change } } }));

  const finish = (config: WantedConfig, { endsAt, officerIds, vehicleId, chance }: NonNullable<WantedRecord['running']>, random: () => number) => {
    const staff = useStaffStore.getState();
    const team = officerIds.map((id) => staffConfig(id).name).join(', ');
    const stage = stageOf(config, get().records);
    const part = get().records[config.id].stage + 1;
    const parts = config.stages.length;
    const success = random() < chance;
    staff.release(officerIds, WANTED_RULES.energyCost);
    const broken = useFleetStore.getState().returnVehicle(vehicleId, WANTED_RULES.wearRisk[success ? 'success' : 'failure'], endsAt, random);
    const workshop = broken ? ' A viatura foi para a oficina.' : '';

    if (!success) {
      const lost = Math.min(stage.failClues, get().records[config.id].clues);
      const { names, critical } = injureTeam(officerIds, (m) => failureRisk(m, WANTED_TIERS[config.tier].injuryChance), endsAt, random, true);
      staff.restTired(officerIds, endsAt);
      const report = `${parts > 1 ? `Etapa ${part} de ${parts}: e` : 'E'}scapou de ${team}. A chance era de ${Math.round(chance * 100)}%. ${names ? `${critical ? 'Feridos com gravidade' : 'Feridos'}: ${names}.` : 'Ninguém se feriu.'}${workshop} Ele mudou de esconderijo: faltam mais ${lost === 1 ? '1 pista' : `${lost} pistas`}.`;
      patch(config.id, { running: null, report, clues: get().records[config.id].clues - lost });
      notify({ icon: 'fail', title: `${config.alias} escapou`, text: report });
      return;
    }

    const hurt = hurtText(injureTeam(officerIds, (m) => injuryRisk(m, stage.kind, config.tier), endsAt, random).names);
    staff.restTired(officerIds, endsAt);
    if (part < parts) {
      const report = `Etapa ${part} de ${parts} concluída: ${stage.objective}.${hurt}${workshop}`;
      patch(config.id, { running: null, stage: part, report });
      notify({ icon: 'siren', title: `${config.alias}: etapa ${part} de ${parts} ✓`, text: `${hurt}${workshop} Escolha a equipe para a próxima: ${config.stages[part].objective}.`.trim() });
      return;
    }
    const { money, reputation, gems = 0, wildcards = 0 } = wantedReward(config, useGameStore.getState().receptionLevel);
    useGameStore.getState().credit({ money, reputation, gems });
    useGameStore.getState().tally({ earned: money });
    officerIds.forEach((id) => staff.addTokens(id, config.tokens));
    staff.addWildcards(wildcards);
    const jailed = useNpcStore.getState().deliverWanted();
    const seized = seize(config.tier, money, config.alias);
    const report = `Capturado por ${team}. ${jailed ? 'Está a caminho das celas.' : 'Sem cela livre, foi direto para a penitenciária.'}${hurt}${workshop}`;
    patch(config.id, { running: null, capturedAt: endsAt, report: report + seized.text });
    const isBoss = config.role === 'boss';
    const { gang, fallen } = CHAPTERS[config.chapter];
    const last = config.chapter === LAST_CHAPTER;
    // Quem veio de um save antigo pode já ter prendido os seguintes, ou já ter as áreas abertas.
    const from = useGameStore.getState().chapter;
    const to = Math.max(from, currentWanted(get().records)?.chapter ?? LAST_CHAPTER) as Chapter;
    if (to > from) useGameStore.setState({ chapter: to });
    useRewardStore.getState().showReward({
      icon: `wanted_${config.id}`, title: isBoss ? (last ? 'O SINDICATO CAIU' : 'CHEFÃO CAPTURADO') : 'PROCURADO CAPTURADO', subtitle: isBoss && !last ? `${config.alias} · ${gang}` : config.alias,
      items: [
        { kind: 'money', amount: money }, { kind: 'reputation', amount: reputation }, { kind: 'gems', amount: gems }, { kind: 'wildcards', amount: wildcards },
        { kind: 'tokens', amount: config.tokens, officerIds }, ...(seized.item ? [{ kind: 'seized', item: seized.item.kind } as const] : []),
        { kind: 'news', icon: 'room_interrogation', title: `${config.alias} falou`, text: `“${config.testimony}”` },
        ...(isBoss ? [{ kind: 'news', icon: 'siren', title: last ? 'Fim da história' : 'Quadrilha derrubada', text: fallen } as const] : []),
        ...(to > from ? [{ kind: 'news', icon: 'build', title: 'Novas áreas para construir', text: `${zonesOpened(from, to)}.` } as const] : []),
      ],
      notes: seized.item ? report : report + seized.text,
    });
  };

  return {
    ...initial(),
    addClues: (amount, source = 'A equipe', now = Date.now()) => {
      const counted = Math.min(amount, cluesLeftToday(get(), now), cluesMissing(get()));
      if (counted <= 0) return;
      const day = dayOf(now);
      set(({ clueDay }) => ({ clueDay: { day, found: (clueDay.day === day ? clueDay.found : 0) + counted } }));
      const today = cluesLeftToday(get(), now) === 0 ? ' Foi a última pista de hoje.' : '';
      const target = trackedWanted(get().records);
      const used = target ? Math.min(counted, target.clues - get().records[target.id].clues) : 0;
      if (target) {
        const clues = get().records[target.id].clues + used;
        patch(target.id, { clues });
        if (clues < target.clues) notify({ icon: 'clue', title: `Pista: ${target.alias} (${clues}/${target.clues})`, text: `${source} revelou um rastro de ${target.name}.${today}` });
        else {
          notify({
            icon: 'siren', title: `${target.alias}: localizado!`,
            text: hasRoom('chief_office') ? 'Toque na sirene ao lado para montar a operação.' : 'Construa a Sala do Chefe para montar a operação.',
          });
        }
      }
      const left = counted - used;
      if (left === 0) return;
      set((s) => ({ spareClues: s.spareClues + left }));
      notify({ icon: 'clue', title: left > 1 ? `${left} pistas guardadas` : 'Pista guardada', text: `Vai para o próximo procurado.${today}` });
    },
    startOperation: (id, vehicleId, officerIds, now = Date.now()) => {
      const config = wantedConfig(id);
      if (!hasRoom('chief_office')) return fail('Requer a Sala do Chefe.');
      if (wantedStatus(config, get().records) !== 'ready') return fail('Este procurado não está pronto para a operação.');
      const { min, max } = WANTED_TIERS[config.tier].officers;
      if (officerIds.length < min || officerIds.length > max) return fail(`Esta operação pede de ${min} a ${max} policiais.`);
      const reserved = reserveTeam(officerIds, vehicleId, WANTED_RULES.energyCost, { staff: 'in_operation', vehicle: 'in_operation' });
      if (!reserved.ok) return reserved;
      const { odds: { chance }, vehicle } = currentOdds(config, vehicleId, officerIds);
      patch(id, { running: { endsAt: now + minutes(operationMinutes(config, stageOf(config, get().records), vehicle, officerIds)), officerIds: [...officerIds], vehicleId, chance }, report: null });
      return OK;
    },
    advanceWanted: (now, random = Math.random) => {
      if (get().firstDay === '') set({ firstDay: dayOf(now) });
      for (const config of WANTED) {
        const { running } = get().records[config.id];
        if (running && running.endsAt <= now) finish(config, running, random);
      }
      // As guardadas já contaram no dia em que foram achadas.
      const { spareClues, records } = get();
      const target = trackedWanted(records);
      if (spareClues === 0 || !target) return;
      const { clues } = records[target.id];
      const used = Math.min(spareClues, target.clues - clues);
      set({ spareClues: spareClues - used });
      patch(target.id, { clues: clues + used });
      notify({ icon: 'clue', title: `${target.alias} (${clues + used}/${target.clues} pistas)`, text: 'As pistas guardadas levaram até aqui.' });
    },
    resetWanted: (data) => {
      const { records, spareClues, firstDay, clueDay } = data ?? initial();
      set({ records, spareClues, firstDay, clueDay });
    },
  };
});
