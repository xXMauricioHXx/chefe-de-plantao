// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { APPROACHES, CASE_RULES, CASE_TIERS, CASES, unlockedTier, type Approach, type CaseConfig, type CaseStep, type CaseTier, type Clue } from '../config/cases.ts';
import { CHAPTERS, type Chapter } from '../config/chapters.ts';
import { chiefLevel } from '../config/economy.ts';
import type { TaskKind } from '../config/taskFit.ts';
import { VEHICLES } from '../config/vehicles.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { useDailyStore } from './dailyStore.ts';
import { minutes } from './debugStore.ts';
import { hasFreeCar, useFleetStore } from './fleetStore.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentValue, hasRoom, roomName } from './mapStore.ts';
import { useNoticeStore } from './noticeStore.ts';
import { incomePerMinute } from './offlineStore.ts';
import { useRewardStore } from './rewardStore.ts';
import { seize } from './seizureStore.ts';
import { availableStaff, leadBuff, passiveValue, teamBoost, useStaffStore } from './staffStore.ts';
import { failureRisk, hurtText, injureTeam, injuryRisk, refundGems, reserveTeam, strengthOfTeam, teamRisk, teamTime } from './team.ts';
import { needsClues, useWantedStore } from './wantedStore.ts';

export type CaseStatus = 'new' | 'accepted' | 'in_progress' | 'completed' | 'failed' | 'rejected' | 'expired';

/** Mudanças de estado permitidas. Qualquer outra é recusada. */
export const TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  new: ['accepted', 'rejected', 'expired'],
  accepted: ['in_progress'],
  in_progress: ['completed', 'failed'],
  completed: [], failed: [], rejected: [], expired: [],
};
export const canMove = (from: CaseStatus, to: CaseStatus) => TRANSITIONS[from].includes(to);

export interface CaseRecord {
  /** Igual ao id em CASES: há no máximo um registro de cada caso. */
  id: string;
  /** Quantas vezes já foi resolvido antes desta. */
  round: number;
  status: CaseStatus;
  /** Prazo para decidir (ms); null = sem prazo. */
  decideBy: number | null;
  /** Etapa atual, ou a próxima a começar. */
  step: number;
  /** Etapa em andamento; null = à espera do jogador. */
  running: { endsAt: number; officerIds: readonly string[]; vehicleId: string | null; /** Pagas para concluir agora: voltam se falhar. */ gems?: number } | null;
  /** Jeito de agir na última etapa; null = ainda não escolhido, sem efeito. */
  approach: Approach | null;
  /** Texto das pistas descobertas, na ordem. */
  clues: readonly string[];
  history: readonly { at: number; text: string }[];
}

/** O caso como ele é agora, com o prêmio completo. */
export type OpenCase = Omit<CaseConfig, 'reward'> & { reward: CaseConfig['reward'] & { reputation: number } };

/** O que o telefone mostra. Não tem campo de pistas nem de etapas: elas só existem no computador. */
export interface PhoneView {
  id: string; title: string; type: string; summary: string; urgency: CaseConfig['urgency'];
  decideBy: number | null; reward: OpenCase['reward'];
}

/** `low` = não falha; `medium` = pode falhar; `high` = pode falhar e ferir a equipe. */
export type Risk = 'low' | 'medium' | 'high';
/** Algo que a etapa exige. Se `ok` é falso, `text` diz o que falta. */
export interface Requirement { ok: boolean; text: string }

/** O que o computador mostra: só o que já foi descoberto. Antes de aceitar, o mesmo que o telefone. */
export interface ComputerView extends PhoneView {
  tier: CaseTier; status: CaseStatus;
  /** Null se o caso não foi aceito. */
  description: string | null;
  /** Null se o caso não está ativo. */
  step: { objective: string; number: number; count: number; endsAt: number | null; risk: Risk; requirements: readonly Requirement[]; blockedBy: string | null } | null;
  clues: readonly Clue[]; history: CaseRecord['history'];
}

export interface CaseData {
  records: readonly CaseRecord[];
  nextCaseAt: number;
  /** Maior tier já anunciado ao jogador. */
  tierSeen: CaseTier;
  /** O último caso resolvido não deu pista: o próximo dá com certeza. */
  clueDue: boolean;
}

export interface CaseState extends CaseData {
  /** Põe um caso no fim da fila do telefone. */
  receiveCase: (id: string, now?: number) => Result;
  acceptCase: (id: string, now?: number) => Result;
  rejectCase: (id: string, now?: number) => Result;
  /** Escolhe como agir na última etapa. Pode mudar até a equipe sair. */
  chooseApproach: (id: string, approach: Approach) => Result;
  startStep: (id: string, officerIds: readonly string[], vehicleId: string | null, now?: number) => Result;
  /** Conclui etapas, vence prazos e faz chegar novos casos. */
  advanceCases: (now: number, random?: () => number) => void;
  resetCases: (data?: CaseData) => void;
}

const CONFIG = new Map(CASES.map((c) => [c.id, c]));
export const caseConfig = (id: string): CaseConfig => {
  const config = CONFIG.get(id);
  if (!config) throw new Error(`Caso desconhecido: ${id}`);
  return config;
};

/**
 * O caso como ele é desta vez. Os finais se alternam. Um caso de capítulo anterior volta com a dificuldade e o prêmio do atual.
 * O dinheiro vale `CASE_RULES.payMinutes` da renda de agora, mais ou menos conforme o caso e o jeito de agir; a reputação, só o capítulo.
 */
export function caseOf({ id, round, approach = null }: Pick<CaseRecord, 'id' | 'round'> & { approach?: Approach | null }): OpenCase {
  const config = caseConfig(id);
  const times = Math.min(round, CASE_RULES.maxRound);
  const [harder, richer] = [1 + CASE_RULES.repeatDifficulty * times, 1 + CASE_RULES.repeatReward * times];
  const { money, xp } = config.reward;
  const { chapter } = useGameStore.getState();
  // Quem ainda não chegou ao capítulo do caso (só em testes) o encontra como ele é.
  const [here, home] = [CHAPTERS[Math.max(chapter, config.chapter) as Chapter], CHAPTERS[config.chapter]];
  const act = approach && APPROACHES[approach];
  const last = config.steps.length - 1;
  const pay = CASE_RULES.payMinutes * incomePerMinute() * (money / home.casePay.money) * (1 + leadBuff('detectives'));
  return {
    ...config,
    reward: { money: Math.round(pay * richer * (act?.money ?? 1)), reputation: CHAPTERS[chapter].stepReputation * config.steps.length, xp: Math.round(xp * richer * (here.casePay.xp / home.casePay.xp)) },
    steps: config.steps.map((s, i) => ({
      ...s,
      ...(s.difficulty && { difficulty: Math.round(s.difficulty * harder * (here.officerStrength / home.officerStrength)) }),
      ...(i === last && act && { chanceBonus: act.chance }),
      ...(i === last && round % 2 === 1 && { clues: config.otherEnding }),
    })),
  };
}

/** Casos à espera de decisão, do mais antigo para o mais novo. O telefone toca se houver algum. */
export const newCases = (records: readonly CaseRecord[]) => records.filter((r) => r.status === 'new');
export const activeCases = (records: readonly CaseRecord[]) => records.filter((r) => r.status === 'accepted' || r.status === 'in_progress');
/** Os que ocupam um dos lugares de `CASE_RULES.maxOpen`. */
export const openCases = (records: readonly CaseRecord[]) => [...newCases(records), ...activeCases(records)];
export const closedCases = (records: readonly CaseRecord[]) => records.filter((r) => TRANSITIONS[r.status].length === 0);

const closedAt = (record: CaseRecord) => record.history.at(-1)?.at ?? 0;

export function phoneView(record: CaseRecord): PhoneView {
  const { id, decideBy } = record;
  const { title, type, phoneSummary, urgency, reward } = caseOf(record);
  return { id, title, type, summary: phoneSummary, urgency, decideBy, reward };
}

/** Sala, equipe e viatura que a etapa pede, com a situação de agora. */
function stepRequirements(step: CaseStep): Requirement[] {
  const list: Requirement[] = [];
  if (step.requiredRoom) list.push({ ok: hasRoom(step.requiredRoom), text: `Requer ${roomName(step.requiredRoom)}` });
  const free = availableStaff(CASE_RULES.energyCost).length;
  list.push({ ok: free >= step.officers, text: `Requer ${step.officers} ${step.officers > 1 ? 'policiais livres' : 'policial livre'} (há ${free})` });
  if (step.needsVehicle) {
    const seats = step.officers > 1 ? ` com ${step.officers} lugares` : '';
    list.push({
      ok: hasFreeCar(useFleetStore.getState().vehicles, step.officers),
      text: `Requer 1 viatura no pátio${seats}`,
    });
  }
  return list;
}

/** Casos aceitos com a etapa parada: nada acontece até o jogador enviar uma equipe. */
export const waitingCases = (records: readonly CaseRecord[]) => activeCases(records).filter((r) => !r.running);
/** A última etapa, se pode falhar, pede um jeito de agir antes da equipe. */
export const asksApproach = (record: CaseRecord) => {
  const { steps } = caseConfig(record.id);
  return record.step === steps.length - 1 && !!steps[record.step].difficulty;
};
/** O que falta para a etapa parada começar; null = já dá para enviar a equipe. */
export const stepBlock = (record: CaseRecord): string | null => stepRequirements(caseOf(record).steps[record.step]).find((q) => !q.ok)?.text ?? null;
/** Dos parados, os que já podem começar. */
export const casesToStart = (records: readonly CaseRecord[]) => waitingCases(records).filter((r) => stepBlock(r) === null);

const riskOf = ({ kind, difficulty }: CaseStep): Risk => (!difficulty ? 'low' : kind === 'operation' ? 'high' : 'medium');

export function computerView(record: CaseRecord): ComputerView {
  const { tier, description, steps } = caseOf(record);
  const wasAccepted = !['new', 'rejected', 'expired'].includes(record.status);
  const isActive = record.status === 'accepted' || record.status === 'in_progress';
  const step = steps[record.step];
  const requirements = isActive && !record.running ? stepRequirements(step) : [];
  return {
    ...phoneView(record), tier, status: record.status, description: wasAccepted ? description : null,
    step: isActive ? {
      objective: step.objective, number: record.step + 1, count: steps.length, endsAt: record.running?.endsAt ?? null,
      risk: riskOf(step), requirements, blockedBy: requirements.find((q) => !q.ok)?.text ?? null,
    } : null,
    clues: [...caseConfig(record.id).steps.flatMap((s) => s.clues), ...caseConfig(record.id).otherEnding].filter((c) => record.clues.includes(c.text)),
    history: record.history,
  };
}

/** Força somada na etapa, com o bônus que cada líder dá aos outros. */
export function teamStrength(officerIds: readonly string[], task: TaskKind) {
  const { members } = useStaffStore.getState();
  return strengthOfTeam(officerIds.map((id) => members[id]), task);
}

/** Chance de a etapa dar certo: 50% com força igual à dificuldade, mais os bônus. Sem dificuldade, 100%. */
export function successChance(step: CaseStep, tier: CaseTier, officerIds: readonly string[], vehicleId: string | null) {
  if (!step.difficulty) return 1;
  const vehicle = useFleetStore.getState().vehicles.find((v) => v.id === vehicleId);
  const chance = 0.5 * (teamStrength(officerIds, step.kind) / step.difficulty)
    + (tier >= 2 ? Math.max(0, ...officerIds.map((id) => passiveValue(id, 'high_tier_success'))) : 0)
    + (step.kind === 'operation' ? equipmentValue('workbench', 0) + leadBuff('armory') : 0)
    + (step.kind === 'interrogation' ? equipmentValue('profiles', 0) : 0) + equipmentValue('evidence_locker', 0)
    + ((vehicle && VEHICLES[vehicle.category].equipmentBonus.in_operation) ?? 0) + (step.chanceBonus ?? 0);
  return Math.min(CASE_RULES.maxSuccess, Math.max(CASE_RULES.minSuccess, chance));
}

/** Etapas em que alguém pode se ferir. Operação simples, sem dificuldade, não fere: é onde o jogador aprende. */
const isRisky = ({ kind, difficulty }: CaseStep) => kind !== 'operation' || difficulty !== undefined;

/** Maior chance de ferimento da equipe na etapa, já contando a de falhar. */
export const stepRisk = (step: CaseStep, tier: CaseTier, officerIds: readonly string[], vehicleId: string | null) =>
  (isRisky(step) ? teamRisk(officerIds, step.kind, tier, step.kind === 'operation' ? { success: successChance(step, tier, officerIds, vehicleId), injury: CASE_RULES.injuryChance } : undefined) : 0);

/** Chance de um caso resolvido dar uma pista de Procurado, com o quadro dos detetives. */
export const clueChance = () => equipmentValue('clue_board', CASE_RULES.clueChance);

/** Minutos da etapa: os do capítulo, conforme a força da equipe, com laboratório, mesas de detetive, esteiras, negociador, pausa na Cozinha e velocidade da viatura. */
export function stepMinutes(step: CaseStep, officerIds: readonly string[], vehicleId: string | null) {
  const { stepMinutes: base, officerStrength } = CHAPTERS[useGameStore.getState().chapter];
  let time = base * teamTime(officerIds, step.kind, step.difficulty ?? officerStrength * step.officers) * (1 - teamBoost(officerIds));
  if (step.kind === 'operation') time *= 1 - equipmentValue('treadmill', 0);
  if (step.kind === 'investigation' && hasRoom('forensic_lab')) time *= CASE_RULES.labTimeFactor;
  if (step.kind === 'investigation') time *= (1 - leadBuff('forensic_lab')) * (1 - leadBuff('chief_office')) * (1 - equipmentValue('detective_desks', 0));
  if (step.kind === 'interrogation') time *= 1 - Math.max(0, ...officerIds.map((id) => passiveValue(id, 'interrogation_discount')));
  const vehicle = useFleetStore.getState().vehicles.find((v) => v.id === vehicleId);
  return vehicle ? time / VEHICLES[vehicle.category].speed : time;
}

/** O próximo a tocar: quase sempre do capítulo de agora; às vezes, ou na falta dele, de um anterior. Primeiro os inéditos, na ordem da lista; depois os encerrados há mais tempo. */
export function nextCase(records: readonly CaseRecord[], chapter: Chapter, now: number, random: () => number): CaseConfig | undefined {
  const pick = (configs: readonly CaseConfig[]) => {
    const past = (c: CaseConfig) => records.find((r) => r.id === c.id);
    const rested = closedCases(records).filter((r) => closedAt(r) + minutes(CASE_RULES.repeatMinutes) <= now).sort((a, b) => closedAt(a) - closedAt(b));
    return configs.find((c) => !past(c)) ?? rested.map((r) => configs.find((c) => c.id === r.id)).find((c) => c !== undefined);
  };
  const [home, old] = [CASES.filter((c) => c.chapter === chapter), CASES.filter((c) => c.chapter < chapter)];
  return random() >= 1 - CASE_RULES.oldShare ? pick(old) ?? pick(home) : pick(home) ?? pick(old);
}

const initial = (): CaseData => ({ records: [], nextCaseAt: 0, tierSeen: 1, clueDue: false });

export const useCaseStore = create<CaseState>()((set, get) => {
  const find = (id: string) => get().records.find((r) => r.id === id);
  const update = (id: string, change: Partial<CaseRecord>, at: number, text: string) => set((s) => ({
    records: s.records.map((r) => (r.id === id ? { ...r, ...change, history: [...r.history, { at, text }] } : r)),
  }));

  const { notify, dismissNotice } = useNoticeStore.getState();
  const ringText = (id: string) => `Novo caso: ${caseOf(find(id)!).title}.`;

  const decide = (id: string, status: 'accepted' | 'rejected', now: number, text: string): Result => {
    const record = find(id);
    if (!record || !canMove(record.status, status) || (record.decideBy !== null && record.decideBy <= now)) return fail('Este caso não está mais à espera de decisão.');
    update(id, { status, decideBy: null }, now, text);
    useNoticeStore.getState().notices.filter((n) => n.text === ringText(id)).forEach((n) => dismissNotice(n.id));
    return OK;
  };

  const finishStep = (record: CaseRecord, random: () => number) => {
    const { steps, tier, reward, tokens, title } = caseOf(record);
    const step = steps[record.step];
    const { endsAt, officerIds, vehicleId, gems = 0 } = record.running!;
    const staff = useStaffStore.getState();
    const chance = successChance(step, tier, officerIds, vehicleId);
    const success = random() < chance;
    staff.release(officerIds, CASE_RULES.energyCost);
    if (vehicleId) useFleetStore.getState().returnVehicle(vehicleId, CASE_RULES.wearRisk, endsAt, random);

    if (!success) {
      const { names, critical } = step.kind === 'operation'
        ? injureTeam(officerIds, (m) => failureRisk(m, CASE_RULES.injuryChance), endsAt, random, true)
        : injureTeam(officerIds, (m) => injuryRisk(m, step.kind, tier), endsAt, random);
      staff.restTired(officerIds, endsAt);
      const reason = `Falhou em "${step.objective}": a equipe tinha ${Math.round(chance * 100)}% de chance e não conseguiu.${names && ` ${critical ? 'Falha crítica, feridos com gravidade' : 'Feridos'}: ${names}.`}${refundGems(gems)}`;
      update(record.id, { status: 'failed', running: null }, endsAt, reason);
      notify({ icon: 'fail', title: `Caso falhou: ${title}`, text: reason });
      return;
    }
    const hurt = hurtText(isRisky(step) ? injureTeam(officerIds, (m) => injuryRisk(m, step.kind, tier), endsAt, random).names : '');
    staff.restTired(officerIds, endsAt);
    const last = record.step + 1 === steps.length;
    useDailyStore.getState().noteCase({ steps: 1, ...(last && { cases: 1, ...(record.approach && { [record.approach]: 1 }) }) });
    const clues = [...record.clues, ...step.clues.map((c) => c.text).filter((c) => !record.clues.includes(c))];
    if (!last) {
      update(record.id, { step: record.step + 1, running: null, clues }, endsAt, `Etapa concluída: ${step.objective}.${hurt}`);
      notify({ icon: 'item_computer', title, text: `Etapa ${record.step + 1} de ${steps.length} concluída ✓${hurt} ${step.hook ?? `Escolha a equipe para a próxima: ${steps[record.step + 1].objective}.`}` });
      return;
    }
    useGameStore.getState().credit(reward);
    useGameStore.getState().tally({ earned: reward.money });
    officerIds.forEach((id) => staff.addTokens(id, tokens));
    update(record.id, { status: 'completed', running: null, clues }, endsAt, `Caso concluído.${hurt}`);
    // Sem procurado à espera de pistas, o sorteio nem acontece e a garantia fica para depois.
    const useful = needsClues(useWantedStore.getState());
    const found = useful && (get().clueDue || random() < clueChance());
    if (useful) set({ clueDue: !found });
    const seized = seize(tier, reward.money, title);
    const miss = useful && !found ? ' Sem pista de Procurado: o próximo caso resolvido traz uma.' : '';
    useRewardStore.getState().showReward({
      icon: 'success', title: 'CASO CONCLUÍDO', subtitle: title,
      items: [
        { kind: 'money', amount: reward.money }, { kind: 'reputation', amount: reward.reputation }, { kind: 'xp', amount: reward.xp },
        { kind: 'tokens', amount: tokens, officerIds }, ...(seized.item ? [{ kind: 'seized', item: seized.item.kind } as const] : []),
        ...(found ? [{ kind: 'clue' } as const] : []),
      ],
      notes: `${hurt}${seized.item ? '' : seized.text}${miss}`.trim(),
    });
    if (found) useWantedStore.getState().addClues(1, `O caso "${title}"`);
  };

  return {
    ...initial(),
    receiveCase: (id, now = Date.now()) => {
      const last = find(id);
      if (last && TRANSITIONS[last.status].length > 0) return fail('Este caso já foi recebido.');
      const { decisionMinutes } = caseConfig(id);
      const record: CaseRecord = {
        id, round: last ? last.round + (last.status === 'completed' ? 1 : 0) : 0, status: 'new', decideBy: decisionMinutes ? now + minutes(decisionMinutes) : null,
        step: 0, running: null, approach: null, clues: [], history: [{ at: now, text: 'Ligação recebida.' }],
      };
      set((s) => ({ records: [...s.records.filter((r) => r !== last), record] }));
      notify({ icon: 'room_chief', title: 'Chegou um caso novo', text: ringText(id) });
      return OK;
    },
    acceptCase: (id, now = Date.now()) => decide(id, 'accepted', now, 'Caso aceito.'),
    rejectCase: (id, now = Date.now()) => decide(id, 'rejected', now, 'Caso recusado.'),
    chooseApproach: (id, approach) => {
      const record = find(id);
      if (!record || record.running || activeCases([record]).length === 0 || !asksApproach(record)) return fail('Não dá para mudar o jeito de agir agora.');
      set((s) => ({ records: s.records.map((r) => (r === record ? { ...r, approach } : r)) }));
      return OK;
    },
    startStep: (id, officerIds, vehicleId, now = Date.now()) => {
      const record = find(id);
      if (!record || (record.status !== 'accepted' && record.status !== 'in_progress')) return fail('Este caso não está ativo.');
      if (record.running) return fail('A etapa já está em andamento.');
      const { steps, tier } = caseOf(record);
      const step = steps[record.step];
      if (step.requiredRoom && !hasRoom(step.requiredRoom)) return fail(`Requer ${roomName(step.requiredRoom)}`);
      if (officerIds.length !== step.officers) return fail(`Esta etapa pede ${step.officers} policiais.`);
      if ((vehicleId !== null) !== !!step.needsVehicle) return fail(step.needsVehicle ? 'Esta etapa pede uma viatura.' : 'Esta etapa não usa viatura.');
      const reserved = reserveTeam(officerIds, vehicleId, CASE_RULES.energyCost, { staff: 'in_operation', vehicle: 'in_operation' });
      if (!reserved.ok) return reserved;
      // Sexto Sentido: em uma investigação de Tier 3, a primeira pista aparece logo.
      const senses = tier === 3 && step.kind === 'investigation' && officerIds.some((o) => passiveValue(o, 'extra_clue') > 0);
      update(id, {
        status: 'in_progress',
        running: { endsAt: now + minutes(stepMinutes(step, officerIds, vehicleId)), officerIds: [...officerIds], vehicleId },
        clues: senses ? [...record.clues, step.clues[0].text] : record.clues,
      }, now, `Etapa iniciada: ${step.objective}.`);
      return OK;
    },
    advanceCases: (now, random = Math.random) => {
      for (const record of get().records) {
        if (record.running && record.running.endsAt <= now) finishStep(record, random);
        else if (record.status === 'new' && record.decideBy !== null && record.decideBy <= now) {
          update(record.id, { status: 'expired' }, record.decideBy, 'O prazo para responder acabou.');
        }
      }
      const { reputation, chapter } = useGameStore.getState();
      const tier = unlockedTier(chapter);
      if (tier > get().tierSeen) {
        set({ tierSeen: tier });
        notify({ icon: 'folder', title: `${CASE_TIERS[tier].name} liberados!`, text: 'A cidade confia mais em você: casos maiores vão chegar à Sala do Chefe.' });
      }
      // Casos vêm da progressão: precisam de nível de chefe e do capítulo.
      if (now < get().nextCaseAt || chiefLevel(reputation) < CASE_RULES.minChiefLevel || openCases(get().records).length >= CASE_RULES.maxOpen) return;
      const next = nextCase(get().records, chapter, now, random);
      if (!next) return;
      get().receiveCase(next.id, now);
      set({ nextCaseAt: now + minutes(CASE_RULES.intervalMinutes) });
    },
    resetCases: (data) => {
      const { records, nextCaseAt, tierSeen, clueDue } = data ?? initial();
      set({ records, nextCaseAt, tierSeen, clueDue });
    },
  };
});
