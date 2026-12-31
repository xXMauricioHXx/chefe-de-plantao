// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import type { Chapter } from '../config/chapters.ts';
import { chiefLevel } from '../config/economy.ts';
import { gemsForTokens, MIN_TOKEN_SHARE } from '../config/monetization.ts';
import { getSectorLeadBuff, SECTORS, type SectorId } from '../config/sectorBuffs.ts';
import {
  HIRING, PASSIVES, RARITIES, SPECIAL_LOOK_STARS, STAFF, STAFF_RULES, STAR_BONUS, STAR_COST,
  type InjurySeverity, type PassiveEffect, type StaffConfig, type StaffStatus, type Stars,
} from '../config/staff.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { minutes } from './debugStore.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentBonus, equipmentValue, hasRoom, sectorOpen } from './mapStore.ts';
import { useNoticeStore } from './noticeStore.ts';

/** Parte de um funcionário que muda durante o jogo. */
export interface StaffMember {
  id: string;
  owned: boolean;
  stars: Stars;
  /** Fichas só deste funcionário. */
  tokens: number;
  energy: number;
  /** Força ganha na Academia. */
  trainedStrength: number;
  status: StaffStatus;
  /** Fim do descanso, treino ou recuperação (ms). Nas demais tarefas, quem controla é a própria tarefa. */
  busyUntil: number | null;
  /** Duração total da pausa, treino ou recuperação, no ritmo em que está (ms). Mede a barra de progresso. */
  taskTime: number | null;
  /** Setor que comanda, quando `status` é `assigned_lead`. */
  assignedSectorId: SectorId | null;
  /** Descansando ou ferido: já tem cadeira na Cozinha ou leito na Enfermaria. Sem isso, recupera-se mais devagar. */
  assisted: boolean;
  /** Ganho de velocidade da próxima tarefa, em fração, depois de uma pausa na Cozinha. */
  boost: number;
  injury: InjurySeverity | null;
}

/** O que uma evolução vai consumir, para mostrar antes de confirmar. */
export interface EvolutionQuote { tokens: number; wildcards: number; gems: number }

export type StaffTask = Extract<StaffStatus, 'patrolling' | 'on_call' | 'in_operation'>;

export interface StaffState {
  members: Readonly<Record<string, StaffMember>>;
  /** Fichas que servem para qualquer funcionário. */
  wildcardTokens: number;
  /** Contrata com dinheiro. */
  hire: (id: string) => Result;
  /** Recebe de graça (prêmio ou pacote); se já é da equipe, vira fichas dele. */
  recruit: (id: string) => Result;
  addTokens: (id: string, amount: number) => void;
  addWildcards: (amount: number) => void;
  /** Sobe uma estrela. `accepted` é o custo que o jogador viu: se mudou desde então, nada é gasto. */
  evolve: (id: string, accepted: EvolutionQuote) => Result;
  /** Põe todos em uma tarefa, ou nenhum. */
  assign: (ids: readonly string[], task: StaffTask, energyNeeded: number) => Result;
  /** Fim da tarefa: gasta energia e libera. */
  release: (ids: readonly string[], energySpent: number) => void;
  /** Gasta energia sem tirar da tarefa. */
  tire: (ids: readonly string[], energySpent: number) => void;
  rest: (id: string, now?: number) => Result;
  /** Manda descansar quem está livre e sem energia. Devolve quem foi. */
  restTired: (ids: readonly string[], now: number) => string[];
  train: (id: string, now?: number) => Result;
  /** Manda para a Enfermaria. Só casos chamam isto. */
  injure: (id: string, now?: number, severity?: InjurySeverity) => void;
  /** Põe no comando de um setor. Quem estava lá fica livre; se a pessoa comandava outro, ele fica sem chefe. */
  assignLead: (sectorId: SectorId, id: string) => Result;
  /** Tira o chefe do setor, se houver. */
  removeLead: (sectorId: SectorId) => void;
  /** Encerra descansos, treinos e recuperações vencidos e dá os lugares vagos a quem espera. */
  advanceStaff: (now: number) => void;
  resetStaff: (data?: Pick<StaffState, 'members' | 'wildcardTokens'>) => void;
}

const CONFIG = new Map(STAFF.map((s) => [s.id, s]));
export const staffConfig = (id: string): StaffConfig => {
  const config = CONFIG.get(id);
  if (!config) throw new Error(`Funcionário desconhecido: ${id}`);
  return config;
};

export const newMember = ({ id, starter }: StaffConfig): StaffMember => ({
  id, owned: !!starter, stars: 1, tokens: 0, energy: STAFF_RULES.maxEnergy, trainedStrength: 0, status: 'idle', busyUntil: null, taskTime: null, assignedSectorId: null,
  assisted: false, boost: 0, injury: null,
});

/** Soma das passivas do funcionário com o efeito dado. */
export const passiveValue = (id: string, effect: PassiveEffect) =>
  staffConfig(id).passives.reduce((sum, p) => sum + (PASSIVES[p].effect === effect ? PASSIVES[p].value : 0), 0);

export function strengthOf(member: StaffMember) {
  const { baseStrength, rarity } = staffConfig(member.id);
  return baseStrength * RARITIES[rarity].multiplier * (1 + STAR_BONUS[member.stars]) + member.trainedStrength;
}

export function salaryOf(id: string) {
  const { baseSalary, rarity } = staffConfig(id);
  return Math.round(baseSalary * RARITIES[rarity].multiplier * (1 - passiveValue(id, 'salary_discount')));
}

/** Preço de contratação, em dinheiro. */
export function hireCost(id: string) {
  const { baseStrength, rarity, price } = staffConfig(id);
  return price ?? baseStrength * HIRING[rarity].pricePerStrength;
}
/** Já aparece nos Classificados neste capítulo? */
export const inPool = (id: string, chapter: Chapter) => (staffConfig(id).chapter ?? 1) <= chapter;

/** Energia que uma tarefa de custo `cost` gasta deste funcionário. */
export function energyUse(member: StaffMember, cost: number) {
  const { energyUse: byRarity } = RARITIES[staffConfig(member.id).rarity];
  return Math.round(cost * byRarity * (1 - STAFF_RULES.starEnergySaving * (member.stars - 1)) * equipmentValue('coffee', 1));
}

/** Quem comanda o setor. */
export const leadOf = (sectorId: SectorId, members = useStaffStore.getState().members) =>
  Object.values(members).find((m) => m.assignedSectorId === sectorId);

/** Bônus que vale agora no setor, em fração; 0 sem chefe ou com a sala fechada. */
export function leadBuff(sectorId: SectorId): number {
  const lead = leadOf(sectorId);
  return lead && sectorOpen(sectorId) ? getSectorLeadBuff(sectorId, lead) : 0;
}

/** Força ganha em uma sessão de treino. */
export const trainingGain = (id: string) => equipmentValue('punching_bag', 0) * (1 + passiveValue(id, 'training_bonus')) * (1 + leadBuff('gym'));
export const trainingMinutes = () => equipmentValue('weights', 0);
/** Força que o treino pode dar a este policial: o limite da raridade e o que os Sacos de pancada somam. */
export const trainingLimit = (id: string) => RARITIES[staffConfig(id).rarity].maxTrainedStrength + equipmentBonus('punching_bag');
export const canTrainMore = (m: StaffMember) => m.trainedStrength < trainingLimit(m.id);

/** Quanto a pausa na Cozinha acelera a próxima tarefa da equipe: a média dos bônus. */
export function teamBoost(officerIds: readonly string[]) {
  const { members } = useStaffStore.getState();
  return officerIds.length === 0 ? 0 : officerIds.reduce((sum, id) => sum + members[id].boost, 0) / officerIds.length;
}

/** Parte do tempo normal que a pausa leva em uma cadeira da Cozinha. */
export const kitchenFactor = () => (STAFF_RULES.kitchenRestFactor / (1 + leadBuff('kitchen'))) * (1 - equipmentBonus('tables'));

/** Lugares de recuperação: cadeiras e leitos, e o que cada um faz com o tempo que falta. */
const CARE = {
  resting: { places: () => equipmentValue('tables', 0), factor: kitchenFactor },
  injured: {
    places: () => equipmentValue('beds', 0),
    factor: (m: Pick<StaffMember, 'injury'>) => equipmentValue('medicine', 1) * (m.injury === 'light' ? equipmentValue('diagnosis', 1) : 1) * (1 - leadBuff('infirmary')) * (1 - equipmentBonus('beds')),
  },
} as const;

/** Minutos de cura em um leito, sem a passiva de cada um. */
export const bedMinutes = (injury: InjurySeverity) => STAFF_RULES.injuryMinutes[injury] * CARE.injured.factor({ injury });

/** Quanto já passou da pausa, do treino ou da recuperação, de 0 a 1. */
export function staffProgress(m: StaffMember, now: number) {
  if (m.busyUntil === null || !m.taskTime) return 0;
  return Math.min(1, Math.max(0, 1 - (m.busyUntil - now) / m.taskTime));
}

export const hasSpecialLook = (member: StaffMember) => member.stars >= SPECIAL_LOOK_STARS;

/**
 * Custo da próxima estrela: primeiro as fichas do funcionário, depois as coringa, e gemas só no que faltar.
 * Null = já está no máximo. `gems` pode passar do saldo; quem confere é `evolve`.
 */
export function evolutionQuote(member: StaffMember, wildcardTokens: number): EvolutionQuote | null {
  if (member.stars === 5) return null;
  const cost = STAR_COST[member.stars];
  const tokens = Math.min(member.tokens, cost);
  const wildcards = Math.min(wildcardTokens, cost - tokens);
  return { tokens, wildcards, gems: gemsForTokens(cost - tokens - wildcards) };
}

/** Fichas próprias e coringa que ainda faltam para as gemas poderem completar o resto. */
export function tokensToUnlockGems(member: StaffMember, wildcardTokens: number) {
  if (member.stars === 5) return 0;
  return Math.max(0, Math.ceil(STAR_COST[member.stars] * MIN_TOKEN_SHARE) - member.tokens - wildcardTokens);
}

/** Por que não dá para subir uma estrela agora; null = dá. */
export function evolutionBlock(member: StaffMember, wildcardTokens: number, gems: number): string | null {
  const quote = evolutionQuote(member, wildcardTokens);
  if (!quote) return 'Já está no nível máximo.';
  const short = tokensToUnlockGems(member, wildcardTokens);
  if (short > 0) return `Junte mais ${short} ${short === 1 ? 'ficha' : 'fichas'} para poder completar com gemas.`;
  return gems < quote.gems ? `Gemas insuficientes: faltam ${quote.gems - gems}.` : null;
}

/** Pode subir uma estrela só com fichas. */
export const readyToEvolve = (member: StaffMember, wildcardTokens: number) =>
  member.owned && evolutionQuote(member, wildcardTokens)?.gems === 0;

const initial = () => ({ members: Object.fromEntries(STAFF.map((s) => [s.id, newMember(s)])), wildcardTokens: 0 });

export const useStaffStore = create<StaffState>()((set, get) => {
  const patch = (ids: readonly string[], change: (m: StaffMember) => Partial<StaffMember>) => set((s) => ({
    members: { ...s.members, ...Object.fromEntries(ids.map((id) => [id, { ...s.members[id], ...change(s.members[id]) }])) },
  }));
  const tired = (m: StaffMember, cost: number) => Math.max(0, m.energy - energyUse(m, cost));
  /** Dá cadeiras e leitos vagos a quem está esperando, do que ficaria pronto antes para o último. */
  const fillPlaces = (now: number) => {
    for (const status of ['resting', 'injured'] as const) {
      const group = Object.values(get().members).filter((m) => m.status === status);
      const free = CARE[status].places() - group.filter((m) => m.assisted).length;
      if (free <= 0) continue;
      const next = group.filter((m) => !m.assisted).sort((a, b) => a.busyUntil! - b.busyUntil!).slice(0, free);
      if (next.length > 0) {
        patch(next.map((m) => m.id), (m) => {
          const factor = CARE[status].factor(m);
          return { assisted: true, busyUntil: Math.round(now + Math.max(0, m.busyUntil! - now) * factor), taskTime: m.taskTime && m.taskTime * factor };
        });
      }
    }
  };
  const complete = (m: StaffMember) => {
    const free = { status: 'idle' as const, busyUntil: null, taskTime: null, assisted: false, injury: null };
    const { name } = staffConfig(m.id);
    if (m.status === 'resting') {
      patch([m.id], () => ({ ...free, energy: STAFF_RULES.maxEnergy, boost: m.assisted ? equipmentValue('pantry', 0) : 0 }));
    } else if (m.status === 'training') {
      // Nunca tira força: a sala pode ter saído com alguém acima do limite da raridade.
      const trainedStrength = Math.max(m.trainedStrength, Math.min(trainingLimit(m.id), m.trainedStrength + trainingGain(m.id)));
      patch([m.id], () => ({ ...free, energy: tired(m, STAFF_RULES.trainingEnergy), trainedStrength }));
      useNoticeStore.getState().notify({
        icon: 'strength', title: 'Treino concluído', text: `${name}: +${(trainedStrength - m.trainedStrength).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} de força.`,
      });
    } else {
      patch([m.id], () => free);
      if (m.status === 'injured') useNoticeStore.getState().notify({ icon: 'bandage', title: 'De volta ao serviço', text: `${name} se recuperou.` });
    }
  };
  /** Motivo para o funcionário não poder começar algo agora. */
  const blocked = (id: string, energyNeeded = 0): string | null => {
    const member = get().members[id];
    if (!member?.owned) return 'Este funcionário não faz parte da equipe.';
    const { name } = staffConfig(id);
    if (member.status === 'assigned_lead') return `${name} comanda um setor (${SECTORS[member.assignedSectorId!].name}).`;
    if (member.status !== 'idle') return `${name} não está disponível.`;
    return member.energy < energyNeeded ? `${name} precisa descansar.` : null;
  };

  return {
    ...initial(),
    hire: (id) => {
      const member = get().members[id];
      if (!member) return fail('Funcionário desconhecido.');
      if (member.owned) return fail('Já faz parte da equipe.');
      const { chiefLevel: needed } = HIRING[staffConfig(id).rarity];
      const { reputation, chapter, spend } = useGameStore.getState();
      if (!inPool(id, chapter)) return fail('Ainda não está nos Classificados.');
      if (chiefLevel(reputation) < needed) return fail(`Requer chefe no nível ${needed}.`);
      if (!spend({ money: hireCost(id) })) return fail('Dinheiro insuficiente.');
      return get().recruit(id);
    },
    recruit: (id) => {
      const member = get().members[id];
      if (!member) return fail('Funcionário desconhecido.');
      if (member.owned) get().addTokens(id, STAFF_RULES.duplicateTokens);
      else patch([id], () => ({ owned: true }));
      return OK;
    },
    addTokens: (id, amount) => patch([id], (m) => ({ tokens: m.tokens + amount })),
    addWildcards: (amount) => set((s) => ({ wildcardTokens: s.wildcardTokens + amount })),
    evolve: (id, accepted) => {
      const { members, wildcardTokens } = get();
      const member = members[id];
      if (!member?.owned) return fail('Este funcionário não faz parte da equipe.');
      const quote = evolutionQuote(member, wildcardTokens);
      if (!quote) return fail('Já está no nível máximo.');
      if (quote.tokens !== accepted.tokens || quote.wildcards !== accepted.wildcards || quote.gems !== accepted.gems) {
        return fail('O custo mudou. Confira de novo.');
      }
      const reason = evolutionBlock(member, wildcardTokens, useGameStore.getState().gems);
      if (reason) return fail(reason);
      useGameStore.getState().spend({ gems: quote.gems });
      set({ wildcardTokens: wildcardTokens - quote.wildcards });
      patch([id], (m) => ({ tokens: m.tokens - quote.tokens, stars: (m.stars + 1) as Stars }));
      return OK;
    },
    assign: (ids, task, energyNeeded) => {
      if (new Set(ids).size !== ids.length) return fail('O mesmo policial foi escolhido duas vezes.');
      for (const id of ids) {
        const reason = blocked(id, energyNeeded);
        if (reason) return fail(reason);
      }
      patch(ids, () => ({ status: task, busyUntil: null }));
      return OK;
    },
    release: (ids, energySpent) => patch(ids, (m) => ({ status: 'idle', busyUntil: null, taskTime: null, assignedSectorId: null, boost: 0, energy: tired(m, energySpent) })),
    tire: (ids, energySpent) => patch(ids, (m) => ({ energy: tired(m, energySpent) })),
    rest: (id, now = Date.now()) => {
      const reason = blocked(id);
      if (reason) return fail(reason);
      if (get().members[id].energy >= STAFF_RULES.maxEnergy) return fail('A energia já está cheia.');
      patch([id], () => ({ status: 'resting', assisted: false, busyUntil: now + minutes(STAFF_RULES.restMinutes), taskTime: minutes(STAFF_RULES.restMinutes) }));
      fillPlaces(now);
      return OK;
    },
    restTired: (ids, now) => ids.filter((id) => get().members[id].energy < STAFF_RULES.tiredBelow && get().rest(id, now).ok),
    train: (id, now = Date.now()) => {
      if (!hasRoom('gym')) return fail('Construa a Academia para treinar.');
      const reason = blocked(id, STAFF_RULES.trainingEnergy);
      if (reason) return fail(reason);
      if (!canTrainMore(get().members[id])) return fail('Já chegou ao limite de treino.');
      patch([id], () => ({ status: 'training', busyUntil: now + minutes(trainingMinutes()), taskTime: minutes(trainingMinutes()) }));
      return OK;
    },
    injure: (id, now = Date.now(), severity = 'light') => {
      const time = STAFF_RULES.injuryMinutes[severity] * (1 - passiveValue(id, 'recovery_discount'));
      patch([id], () => ({ status: 'injured', assisted: false, injury: severity, boost: 0, busyUntil: now + minutes(time), taskTime: minutes(time) }));
      fillPlaces(now);
    },
    assignLead: (sectorId, id) => {
      if (!sectorOpen(sectorId)) return fail('Este setor ainda não está aberto.');
      const member = get().members[id];
      const reason = member?.status === 'assigned_lead' ? null : blocked(id);
      if (reason) return fail(reason);
      get().removeLead(sectorId);
      patch([id], () => ({ status: 'assigned_lead', assignedSectorId: sectorId }));
      return OK;
    },
    removeLead: (sectorId) => {
      const lead = leadOf(sectorId, get().members);
      if (lead) patch([lead.id], () => ({ status: 'idle', assignedSectorId: null }));
    },
    advanceStaff: (now) => {
      // Em ordem de término: cada vaga aberta no passado já serve ao próximo da fila.
      for (;;) {
        const [next] = Object.values(get().members).filter((m) => m.busyUntil !== null && m.busyUntil <= now).sort((a, b) => a.busyUntil! - b.busyUntil!);
        if (!next) break;
        complete(next);
        fillPlaces(next.busyUntil!);
      }
      // Sala que acabou de ficar pronta ou de ganhar lugares.
      fillPlaces(now);
    },
    resetStaff: (data) => set(data ? { members: data.members, wildcardTokens: data.wildcardTokens } : initial()),
  };
});

/** Quem está livre e com energia, do mais forte para o mais fraco. */
export const availableStaff = (energyNeeded = 0) => Object.values(useStaffStore.getState().members)
  .filter((m) => m.owned && m.status === 'idle' && m.energy >= energyNeeded)
  .sort((a, b) => strengthOf(b) - strengthOf(a));
