// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { CASE_RULES } from '../config/cases.ts';
import { moneyScale } from '../config/economy.ts';
import { EQUIPMENT, type EquipmentLevel } from '../config/equipment.ts';
import { VEHICLES } from '../config/vehicles.ts';
import { WANTED, WANTED_RULES, WANTED_TIERS, type WantedConfig, type WantedReward } from '../config/wanted.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { minutes } from './debugStore.ts';
import { hasFreeCar, useFleetStore, type FleetVehicle } from './fleetStore.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentLevel, equipmentValue, hasRoom } from './mapStore.ts';
import { useNoticeStore } from './noticeStore.ts';
import { useNpcStore } from './npcStore.ts';
import { useRewardStore } from './rewardStore.ts';
import { seize } from './seizureStore.ts';
import { availableStaff, leadBuff, passiveValue, staffConfig, teamBoost, useStaffStore, type StaffMember } from './staffStore.ts';
import { failureRisk, hurtText, injureTeam, injuryRisk, reserveTeam, strengthOfTeam } from './team.ts';

/** `locked` = falta reputação; `tracking` = juntando pistas; `ready` = pronto para a operação. */
export type WantedStatus = 'locked' | 'tracking' | 'ready' | 'in_operation' | 'captured';

/** Só o que muda. A situação é calculada por `wantedStatus`. */
export interface WantedRecord {
  clues: number;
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
}

export interface WantedState extends WantedData {
  /** Soma ao procurado da vez; o que passar vai para os seguintes. `source` diz de onde veio. Sem ninguém a achar, não faz nada. */
  addClues: (amount: number, source?: string) => void;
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

export function wantedStatus({ tier }: WantedConfig, { clues, running, capturedAt }: WantedRecord, reputation: number): WantedStatus {
  if (capturedAt !== null) return 'captured';
  if (running) return 'in_operation';
  if (reputation < WANTED_TIERS[tier].minReputation) return 'locked';
  return clues >= WANTED_TIERS[tier].clues ? 'ready' : 'tracking';
}

/** Já se sabe quem é? Antes da primeira pista, a lista mostra só uma interrogação. */
export const isRevealed = ({ clues, running, capturedAt }: WantedRecord) => clues > 0 || running !== null || capturedAt !== null;

/** Quem recebe a próxima pista: o primeiro da lista ainda sem todas. */
export const trackedWanted = (records: WantedData['records'], reputation: number) =>
  WANTED.find((w) => wantedStatus(w, records[w.id], reputation) === 'tracking');
export const readyWanted = (records: WantedData['records'], reputation: number) =>
  WANTED.filter((w) => wantedStatus(w, records[w.id], reputation) === 'ready');

/** Localizados para quem já há sala, viatura e policiais livres. */
export function wantedToStart(records: WantedData['records'], reputation: number) {
  if (!hasRoom('chief_office')) return [];
  const free = availableStaff(WANTED_RULES.energyCost).length;
  const { vehicles } = useFleetStore.getState();
  return readyWanted(records, reputation).filter(({ tier }) => {
    const { min } = WANTED_TIERS[tier].officers;
    return free >= min && hasFreeCar(vehicles, min);
  });
}

/** Ainda falta pista para alguém, mesmo trancado? */
export const needsClues = (records: WantedData['records']) =>
  WANTED.some((w) => records[w.id].capturedAt === null && records[w.id].clues < WANTED_TIERS[w.tier].clues);

/** O dinheiro acompanha a renda da delegacia, como nos casos. */
export const wantedReward = ({ reward }: WantedConfig, receptionLevel: number): WantedReward =>
  ({ ...reward, money: Math.round(reward.money * moneyScale(receptionLevel)) });

/** Chance e de onde ela vem, em fração. */
export interface OperationOdds { chance: number; strength: number; vehicle: number; armory: number; passives: number }

/**
 * Chance de captura: 50% com força igual à dificuldade, mais os bônus, entre 5% e 95%.
 * `armoryLevel` é o nível da bancada do armeiro (0 = sem Arsenal); `armoryLead`, o bônus do chefe do Arsenal.
 */
export function calculateOperationOdds({ tier, difficulty }: WantedConfig, vehicle: Pick<FleetVehicle, 'category'> | null, officers: readonly StaffMember[],
  armoryLevel: 0 | EquipmentLevel, armoryLead = 0): OperationOdds {
  const best = (effect: 'high_tier_success' | 'extra_clue') => Math.max(0, ...officers.map((m) => passiveValue(m.id, effect)));
  const odds = {
    strength: strengthOfTeam(officers, 'operation'),
    vehicle: (vehicle && VEHICLES[vehicle.category].equipmentBonus.in_operation) ?? 0,
    armory: (armoryLevel === 0 ? 0 : EQUIPMENT.workbench.values[armoryLevel - 1]) + armoryLead,
    passives: (tier >= 2 ? best('high_tier_success') : 0) + (tier === 3 && best('extra_clue') > 0 ? WANTED_RULES.senseBonus : 0),
  };
  if (officers.length === 0) return { ...odds, chance: 0 };
  const chance = 0.5 * (odds.strength / difficulty) + odds.vehicle + odds.armory + odds.passives;
  return { ...odds, chance: Math.min(CASE_RULES.maxSuccess, Math.max(CASE_RULES.minSuccess, chance)) };
}

/** A chance com a viatura, os policiais e o Arsenal de agora. */
export function currentOdds(config: WantedConfig, vehicleId: string | null, officerIds: readonly string[]) {
  const { members } = useStaffStore.getState();
  const vehicle = useFleetStore.getState().vehicles.find((v) => v.id === vehicleId) ?? null;
  return { vehicle, odds: calculateOperationOdds(config, vehicle, officerIds.map((id) => members[id]), equipmentLevel('workbench'), leadBuff('armory')) };
}

/** Minutos da operação com esteiras, pausa na Cozinha e velocidade da viatura. */
export const operationMinutes = ({ tier }: WantedConfig, vehicle: Pick<FleetVehicle, 'category'> | null, officerIds: readonly string[]) =>
  WANTED_TIERS[tier].minutes * (1 - teamBoost(officerIds)) * (1 - equipmentValue('treadmill', 0)) / (vehicle ? VEHICLES[vehicle.category].speed : 1);

const initial = (): WantedData => ({
  records: Object.fromEntries(WANTED.map((w) => [w.id, { clues: 0, running: null, capturedAt: null, report: null }])), spareClues: 0,
});

export const useWantedStore = create<WantedState>()((set, get) => {
  const { notify } = useNoticeStore.getState();
  const patch = (id: string, change: Partial<WantedRecord>) => set((s) => ({ records: { ...s.records, [id]: { ...s.records[id], ...change } } }));

  const finish = (config: WantedConfig, { endsAt, officerIds, vehicleId, chance }: NonNullable<WantedRecord['running']>, random: () => number) => {
    const staff = useStaffStore.getState();
    const team = officerIds.map((id) => staffConfig(id).name).join(', ');
    const success = random() < chance;
    staff.release(officerIds, WANTED_RULES.energyCost);
    const broken = useFleetStore.getState().returnVehicle(vehicleId, WANTED_RULES.wearRisk[success ? 'success' : 'failure'], endsAt, random);
    const workshop = broken ? ' A viatura foi para a oficina.' : '';

    if (!success) {
      const { names, critical } = injureTeam(officerIds, (m) => failureRisk(m, WANTED_TIERS[config.tier].injuryChance), endsAt, random, true);
      staff.restTired(officerIds, endsAt);
      const report = `Escapou de ${team}: a chance era de ${Math.round(chance * 100)}%. ${names ? `${critical ? 'Feridos com gravidade' : 'Feridos'}: ${names}.` : 'Ninguém se feriu.'}${workshop} As pistas continuam valendo.`;
      patch(config.id, { running: null, report });
      notify({ icon: 'fail', title: `${config.alias} escapou`, text: report });
      return;
    }

    const hurt = hurtText(injureTeam(officerIds, (m) => injuryRisk(m, 'operation', config.tier), endsAt, random).names);
    staff.restTired(officerIds, endsAt);
    const { money, reputation, gems = 0, wildcards = 0 } = wantedReward(config, useGameStore.getState().receptionLevel);
    useGameStore.getState().credit({ money, reputation, gems });
    useGameStore.getState().tally({ earned: money });
    officerIds.forEach((id) => staff.addTokens(id, config.tokens));
    staff.addWildcards(wildcards);
    const jailed = useNpcStore.getState().deliverWanted();
    const seized = seize(config.tier, money, config.alias);
    const report = `Capturado por ${team}. ${jailed ? 'Está a caminho das celas.' : 'Sem cela livre, foi direto para a penitenciária.'}${hurt}${workshop}`;
    patch(config.id, { running: null, capturedAt: endsAt, report: report + seized.text });
    useRewardStore.getState().showReward({
      icon: 'siren', title: 'PROCURADO CAPTURADO', subtitle: config.alias,
      items: [
        { kind: 'money', amount: money }, { kind: 'reputation', amount: reputation }, { kind: 'gems', amount: gems }, { kind: 'wildcards', amount: wildcards },
        { kind: 'tokens', amount: config.tokens, officerIds }, ...(seized.item ? [{ kind: 'seized', item: seized.item.kind } as const] : []),
      ],
      notes: seized.item ? report : report + seized.text,
    });
  };

  return {
    ...initial(),
    addClues: (amount, source = 'A equipe') => {
      if (!needsClues(get().records)) return;
      const { reputation } = useGameStore.getState();
      let left = amount;
      for (let target = trackedWanted(get().records, reputation); target && left > 0; target = trackedWanted(get().records, reputation)) {
        const { clues: needed } = WANTED_TIERS[target.tier];
        const used = Math.min(left, needed - get().records[target.id].clues);
        const clues = get().records[target.id].clues + used;
        left -= used;
        patch(target.id, { clues });
        if (clues < needed) notify({ icon: 'clue', title: `Pista: ${target.alias} (${clues}/${needed})`, text: `${source} revelou um rastro de ${target.name}.` });
        else {
          notify({
            icon: 'siren', title: `${target.alias} foi localizado!`,
            text: hasRoom('chief_office') ? 'Toque na sirene ao lado para montar a operação.' : 'Construa a Sala do Chefe para montar a operação.',
          });
        }
      }
      if (left === 0) return;
      set((s) => ({ spareClues: s.spareClues + left }));
      notify({ icon: 'clue', title: left > 1 ? `${left} pistas guardadas` : 'Pista guardada', text: 'Vai para o próximo procurado que aparecer.' });
    },
    startOperation: (id, vehicleId, officerIds, now = Date.now()) => {
      const config = wantedConfig(id);
      if (!hasRoom('chief_office')) return fail('Requer a Sala do Chefe.');
      if (wantedStatus(config, get().records[id], useGameStore.getState().reputation) !== 'ready') return fail('Este procurado não está pronto para a operação.');
      const { min, max } = WANTED_TIERS[config.tier].officers;
      if (officerIds.length < min || officerIds.length > max) return fail(`Esta operação pede de ${min} a ${max} policiais.`);
      const reserved = reserveTeam(officerIds, vehicleId, WANTED_RULES.energyCost, { staff: 'in_operation', vehicle: 'in_operation' });
      if (!reserved.ok) return reserved;
      const { odds: { chance }, vehicle } = currentOdds(config, vehicleId, officerIds);
      patch(id, { running: { endsAt: now + minutes(operationMinutes(config, vehicle, officerIds)), officerIds: [...officerIds], vehicleId, chance }, report: null });
      return OK;
    },
    advanceWanted: (now, random = Math.random) => {
      for (const config of WANTED) {
        const { running } = get().records[config.id];
        if (running && running.endsAt <= now) finish(config, running, random);
      }
      const { spareClues, records } = get();
      if (spareClues === 0 || !trackedWanted(records, useGameStore.getState().reputation)) return;
      set({ spareClues: 0 });
      get().addClues(spareClues);
    },
    resetWanted: (data) => {
      const { records, spareClues } = data ?? initial();
      set({ records, spareClues });
    },
  };
});
