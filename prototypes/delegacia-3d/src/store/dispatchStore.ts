// PROTOTYPE - NOT FOR PRODUCTION
import { moneyScale } from '../config/economy.ts';
import { create } from 'zustand';
import { callBand, callPayMinutes, CALL_RULES, CALL_TYPES, CALLS, PATROL_RULES, type CallType, type Reward } from '../config/calls.ts';
import { CHAPTERS, paceOf } from '../config/chapters.ts';
import { VEHICLES, type VehicleTask } from '../config/vehicles.ts';
import { fail, OK, type Result } from '../systems/result.ts';
import { minutes } from './debugStore.ts';
import { hasFreeCar, useFleetStore, vehicleName } from './fleetStore.ts';
import { useGameStore } from './gameStore.ts';
import { equipmentBonus, equipmentValue } from './mapStore.ts';
import { useNoticeStore } from './noticeStore.ts';
import { incomePerMinute } from './offlineStore.ts';
import { seize } from './seizureStore.ts';
import { availableStaff, leadBuff, staffConfig, teamBoost, useStaffStore } from './staffStore.ts';
import { hurtText, injureTeam, injuryRisk, reserveTeam, rewardFactor, teamTime } from './team.ts';
import { useWantedStore } from './wantedStore.ts';

export interface Patrol {
  id: string;
  vehicleId: string;
  officerIds: readonly string[];
  /** Fim do ciclo atual (ms). Ao vencer, paga e começa outro. */
  endsAt: number;
  cycles: number;
}

export interface Call {
  id: string;
  type: CallType;
  /** `open` = à espera de decisão; `active` = equipe a caminho. */
  status: 'open' | 'active';
  /** Aberto: quando some. Ativo: quando termina. */
  endsAt: number;
  vehicleId: string | null;
  officerIds: readonly string[];
}

/** Mini-relatório de um chamado concluído. */
export interface CallReport { id: string; type: CallType; text: string; reward: Reward; tokens: number; vehicleBroken: boolean }

export interface DispatchData {
  patrols: readonly Patrol[];
  calls: readonly Call[];
  nextCallAt: number;
  nextId: number;
  /** Tipos dos últimos chamados, do mais antigo ao mais novo: ainda não podem voltar. */
  recentCalls: readonly CallType[];
}

export interface DispatchState extends DispatchData {
  /** Últimos relatórios, do mais novo para o mais antigo. Não são salvos. */
  reports: readonly CallReport[];
  /** Desde quando o jogador não tem nada para decidir; null = tem. Não é salvo: com o jogo fechado, não conta. */
  quietSince: number | null;
  startPatrol: (vehicleId: string, officerIds: readonly string[], now?: number, random?: () => number) => Result;
  /** Chama de volta. O ciclo incompleto não paga. */
  stopPatrol: (id: string, now?: number) => Result;
  dispatchCall: (callId: string, vehicleId: string | null, officerIds: readonly string[], now?: number) => Result;
  /** Conclui ciclos e chamados vencidos e gera novos chamados. */
  advanceDispatch: (now: number, random?: () => number) => void;
  /** Com o jogador parado há `paceOf(capítulo).quiet` minutos, adianta um chamado que a equipe livre consegue atender. `busy` = há algo para decidir fora do telefone. */
  ringWhenQuiet: (busy: boolean, now: number, random?: () => number) => void;
  resetDispatch: (data?: DispatchData) => void;
}

const MAX_REPORTS = 20;
const initial = (): DispatchData => ({ patrols: [], calls: [], nextCallAt: 0, nextId: 1, recentCalls: [] });

const cycleTime = (random: () => number) => minutes(PATROL_RULES.minMinutes + random() * (PATROL_RULES.maxMinutes - PATROL_RULES.minMinutes));

/** Minutos de um chamado com a viatura e a equipe escolhidas: quanto mais forte a equipe para o capítulo, mais rápido. */
export function callMinutes(type: CallType, vehicleId: string | null, officerIds: readonly string[]) {
  const vehicle = useFleetStore.getState().vehicles.find((v) => v.id === vehicleId);
  const { minutes: base, task } = CALLS[type];
  const needed = CHAPTERS[useGameStore.getState().chapter].officerStrength * officerIds.length;
  return base * teamTime(officerIds, task, needed) * (1 - teamBoost(officerIds)) * (1 - equipmentValue('city_map', 0)) / (vehicle ? VEHICLES[vehicle.category].speed : 1);
}

/** Recompensa com o bônus de equipamento da viatura e o da equipe (`team`, de `rewardFactor`). O dinheiro é multiplicado por `scale`: sem ele, acompanha o nível da Recepção. */
export function withBonus(reward: Reward, vehicleId: string | null, task: VehicleTask, team = 1, scale = moneyScale(useGameStore.getState().receptionLevel)): Reward {
  const vehicle = useFleetStore.getState().vehicles.find((v) => v.id === vehicleId);
  const bonus = 1 + ((vehicle && VEHICLES[vehicle.category].equipmentBonus[task]) ?? 0);
  return Object.fromEntries(Object.entries(reward).map(([key, value]) => [key, Math.round(value * bonus * team * (key === 'money' ? scale : 1))]));
}

/** Prêmio do chamado, com o dinheiro em minutos da renda de agora. */
const callReward = (type: CallType, vehicleId: string | null, team: number) =>
  withBonus({ ...CALLS[type].reward, money: callPayMinutes(type) }, vehicleId, 'on_call', team, incomePerMinute());

/** O que um chamado paga a quem o despacha: o Console de rádio soma dinheiro nos níveis altos. O atendente não recebe esse extra. */
export function dispatchReward(type: CallType, vehicleId: string | null, officerIds: readonly string[] = []): Reward {
  const paid = callReward(type, vehicleId, officerIds.length > 0 ? rewardFactor(officerIds, CALLS[type].task) : 1);
  return paid.money ? { ...paid, money: Math.round(paid.money * (1 + equipmentBonus('radio_console'))) } : paid;
}

/**
 * Tipos que podem tocar agora: da faixa da reputação, nenhum dos últimos, e só pede viatura se houver uma livre no pátio que leve a equipe.
 * Se todos os que servem tocaram há pouco, volta o mais antigo. Com `staffed`, só os que têm policiais livres de sobra.
 */
export function possibleCalls(recent: readonly CallType[], staffed = false) {
  const { vehicles } = useFleetStore.getState();
  const band = callBand(useGameStore.getState().reputation);
  const types = CALL_TYPES.filter((type) => {
    const { bands: [first, last], vehicles: cars, officers, energyCost } = CALLS[type];
    if (staffed && availableStaff(energyCost).length < officers) return false;
    return band >= first && band <= last && (cars === 0 || hasFreeCar(vehicles, officers));
  });
  const fresh = types.filter((type) => !recent.includes(type));
  return fresh.length > 0 ? fresh : recent.filter((type) => types.includes(type)).slice(0, 1);
}

/** Parte do prêmio que o atendente da Central de Rádio rende, com o chefe do setor; 0 sem a sala. */
export const attendantShare = () => equipmentValue('radio_console', 0) * (1 + leadBuff('radio_center'));
/** O atendente assume este chamado quando o prazo acabar? Os perigosos precisam de equipe. */
export const attendantTakes = (type: CallType) => CALLS[type].task !== 'danger_call' && attendantShare() > 0;
/** As linhas telefônicas encurtam toda espera pelo telefone. */
const phoneWait = (wait: number) => wait * (1 - equipmentValue('phone_lines', 0));
/** Minutos entre um chamado e outro: mínimo e máximo. */
export const callInterval = () => [CALL_RULES.minInterval, CALL_RULES.maxInterval].map(phoneWait);

/** Fichas que cada policial de um chamado recebe. Há chamado só de viatura, sem ninguém para receber. */
export const callTokens = (type: CallType) => (CALLS[type].officers > 0 ? CALL_RULES.tokens : 0);
export const tokenText = (tokens: number) => (tokens > 0 ? `+${tokens} ${tokens === 1 ? 'ficha' : 'fichas'} por policial` : '');

export const useDispatchStore = create<DispatchState>()((set, get) => {
  const { notify } = useNoticeStore.getState();
  const names = (ids: readonly string[]) => ids.map((id) => staffConfig(id).name).join(' e ');

  /** Equipe livre (ou descansando, se cansou) e viatura no pátio, se já não foi para a oficina. */
  const endPatrol = (patrol: Patrol, now: number, broken: boolean) => {
    // Quem se feriu já está na Enfermaria.
    useStaffStore.getState().release(patrol.officerIds.filter((id) => useStaffStore.getState().members[id].status === 'patrolling'), 0);
    if (!broken) useFleetStore.getState().returnVehicle(patrol.vehicleId, 0, now);
    set((s) => ({ patrols: s.patrols.filter((p) => p.id !== patrol.id) }));
  };

  /** Paga os ciclos vencidos. Depois de horas fora, a energia da equipe e a oficina limitam quantos cabem. */
  const advancePatrol = (start: Patrol, now: number, random: () => number) => {
    let patrol = start;
    let end: 'tired' | 'broken' | 'hurt' | null = null;
    let hurt = '';
    const total = { money: 0, orderPoints: 0 };
    let clues = 0;
    let tokens = 0;
    let cycles = 0;
    while (!end && patrol.endsAt <= now) {
      const { money = 0, orderPoints = 0 } = withBonus(PATROL_RULES.reward, patrol.vehicleId, 'on_patrol', rewardFactor(patrol.officerIds, 'patrol'));
      total.money += money;
      total.orderPoints += orderPoints;
      tokens += PATROL_RULES.tokens;
      cycles++;
      if (random() < PATROL_RULES.clueChance) clues++;
      useStaffStore.getState().tire(patrol.officerIds, PATROL_RULES.energyCost);
      const { names: injured } = injureTeam(patrol.officerIds, (m) => injuryRisk(m, 'patrol'), patrol.endsAt, random);
      const { members } = useStaffStore.getState();
      hurt = hurtText(injured);
      if (useFleetStore.getState().wearVehicle(patrol.vehicleId, PATROL_RULES.wearRisk, patrol.endsAt, random)) end = 'broken';
      else if (hurt) end = 'hurt';
      else if (patrol.officerIds.some((id) => members[id].energy < PATROL_RULES.energyCost)) end = 'tired';
      // Se acabou, `endsAt` fica no fim do último ciclo: descanso e reparo contam dali, não de quando o jogo reabriu.
      else patrol = { ...patrol, cycles: patrol.cycles + 1, endsAt: patrol.endsAt + cycleTime(random) };
    }
    if (total.money === 0) return;

    useGameStore.getState().credit(total);
    useGameStore.getState().tally({ patrols: cycles, earned: total.money });
    patrol.officerIds.forEach((id) => useStaffStore.getState().addTokens(id, tokens));
    const vehicle = vehicleName(useFleetStore.getState().vehicles.find((v) => v.id === patrol.vehicleId)!);
    const team = names(patrol.officerIds);
    const ending = { tired: `${team}: fim da patrulha por cansaço.`, broken: 'A viatura foi para a oficina e a patrulha terminou.', hurt: 'A patrulha terminou.' };
    notify({ icon: end === 'broken' ? 'workshop' : 'car_patrol', title: vehicle, text: `${end ? ending[end] : 'Ciclo de patrulha concluído.'}${hurt} ${tokenText(tokens)}.`, reward: total });
    if (clues > 0) useWantedStore.getState().addClues(clues, `Patrulha (${team})`);
    if (end) {
      endPatrol(patrol, patrol.endsAt, end === 'broken');
      useStaffStore.getState().restTired(patrol.officerIds, patrol.endsAt);
    } else set((s) => ({ patrols: s.patrols.map((p) => (p.id === patrol.id ? patrol : p)) }));
  };

  const addReport = (report: CallReport) => set((s) => ({ reports: [report, ...s.reports].slice(0, MAX_REPORTS) }));

  /** O prazo acabou e o atendente resolveu pelo rádio: conta como chamado concluído, sem fichas nem risco. */
  const attend = ({ id, type }: Call) => {
    const reward = callReward(type, null, attendantShare());
    useGameStore.getState().credit(reward);
    useGameStore.getState().tally({ calls: 1, earned: reward.money ?? 0 });
    const text = 'Resolvido pelo atendente da Central de Rádio.';
    addReport({ id, type, text, reward, tokens: 0, vehicleBroken: false });
    notify({ icon: 'room_radio', title: CALLS[type].title, text, reward });
  };

  const finishCall = (call: Call, random: () => number) => {
    const config = CALLS[call.type];
    const reward = dispatchReward(call.type, call.vehicleId, call.officerIds);
    const tokens = callTokens(call.type);
    useGameStore.getState().credit(reward);
    useGameStore.getState().tally({ calls: 1, earned: reward.money ?? 0 });
    call.officerIds.forEach((id) => useStaffStore.getState().addTokens(id, tokens));
    useStaffStore.getState().release(call.officerIds, config.energyCost);
    const hurt = hurtText(injureTeam(call.officerIds, (m) => injuryRisk(m, config.task), call.endsAt, random).names);
    useStaffStore.getState().restTired(call.officerIds, call.endsAt);
    const vehicleBroken = call.vehicleId !== null && useFleetStore.getState().returnVehicle(call.vehicleId, config.wearRisk, call.endsAt, random);
    const found = config.task === 'danger_call' ? seize('call', reward.money ?? 0, config.title, () => random() < CALL_RULES.seizureChance).text : '';
    addReport({ id: call.id, type: call.type, text: config.report + hurt + found, reward, tokens, vehicleBroken });
    notify({ icon: 'item_phone', title: config.title, text: config.report + hurt + found + (tokens > 0 ? ` ${tokenText(tokens)}.` : '') + (vehicleBroken ? ' A viatura foi para a oficina.' : ''), reward });
  };

  const ring = (types: readonly CallType[], now: number, random: () => number) => {
    const [soonest, latest] = callInterval();
    const type = types[Math.floor(random() * types.length)];
    set((s) => ({
      nextId: s.nextId + 1,
      nextCallAt: now + minutes(soonest + random() * (latest - soonest)),
      recentCalls: [...s.recentCalls, type].slice(-CALL_RULES.noRepeat),
      calls: [...s.calls, { id: `call_${s.nextId}`, type, status: 'open', endsAt: now + minutes(CALL_RULES.expiresMinutes), vehicleId: null, officerIds: [] }],
    }));
  };

  return {
    ...initial(),
    reports: [],
    quietSince: null,
    startPatrol: (vehicleId, officerIds, now = Date.now(), random = Math.random) => {
      if (officerIds.length === 0) return fail('Escolha pelo menos um policial.');
      const reserved = reserveTeam(officerIds, vehicleId, PATROL_RULES.energyCost, { staff: 'patrolling', vehicle: 'on_patrol' });
      if (!reserved.ok) return reserved;
      set((s) => ({
        nextId: s.nextId + 1,
        patrols: [...s.patrols, { id: `patrol_${s.nextId}`, vehicleId, officerIds: [...officerIds], endsAt: now + cycleTime(random) * (1 - teamBoost(officerIds)), cycles: 0 }],
      }));
      return OK;
    },
    stopPatrol: (id, now = Date.now()) => {
      const patrol = get().patrols.find((p) => p.id === id);
      if (!patrol) return fail('Esta patrulha já terminou.');
      endPatrol(patrol, now, false);
      return OK;
    },
    dispatchCall: (callId, vehicleId, officerIds, now = Date.now()) => {
      const call = get().calls.find((c) => c.id === callId && c.status === 'open' && c.endsAt > now);
      if (!call) return fail('Este chamado não está mais disponível.');
      const config = CALLS[call.type];
      if (officerIds.length !== config.officers) return fail(`Este chamado pede ${config.officers} policiais.`);
      if ((vehicleId === null ? 0 : 1) !== config.vehicles) return fail(config.vehicles ? 'Este chamado pede uma viatura.' : 'Este chamado não usa viatura.');
      const reserved = reserveTeam(officerIds, vehicleId, config.energyCost, { staff: 'on_call', vehicle: 'on_call' });
      if (!reserved.ok) return reserved;
      const endsAt = now + minutes(callMinutes(call.type, vehicleId, officerIds));
      set((s) => ({ calls: s.calls.map((c) => (c.id === callId ? { ...c, status: 'active', endsAt, vehicleId, officerIds: [...officerIds] } : c)) }));
      return OK;
    },
    advanceDispatch: (now, random = Math.random) => {
      get().patrols.forEach((p) => advancePatrol(p, now, random));
      const due = get().calls.filter((c) => c.endsAt <= now);
      due.filter((c) => c.status === 'active').forEach((c) => finishCall(c, random));
      due.filter((c) => c.status === 'open' && attendantTakes(c.type)).forEach(attend);
      if (due.length > 0) set((s) => ({ calls: s.calls.filter((c) => !due.some((d) => d.id === c.id)) }));

      // Um por vez, mesmo depois de horas fora: ninguém volta para uma pilha de chamados.
      const { calls, nextCallAt, recentCalls } = get();
      if (now < nextCallAt) return;
      if (calls.filter((c) => c.status === 'open').length >= CALL_RULES.maxOpen) return;
      ring(possibleCalls(recentCalls), now, random);
    },
    ringWhenQuiet: (busy, now, random = Math.random) => {
      const { calls, quietSince, recentCalls } = get();
      if (busy || calls.some((c) => c.status === 'open')) {
        if (quietSince !== null) set({ quietSince: null });
        return;
      }
      if (quietSince === null) set({ quietSince: now });
      else if (now - quietSince >= minutes(phoneWait(paceOf(useGameStore.getState().chapter).quiet))) {
        // Sem equipe livre, espera: o chamado toca assim que alguém voltar.
        const types = possibleCalls(recentCalls, true);
        if (types.length > 0) ring(types, now, random);
      }
    },
    resetDispatch: (data) => {
      const { patrols, calls, nextCallAt, nextId, recentCalls } = data ?? initial();
      set({ patrols, calls, nextCallAt, nextId, recentCalls, reports: [], quietSince: null });
      useNoticeStore.getState().clearNotices();
    },
  };
});
