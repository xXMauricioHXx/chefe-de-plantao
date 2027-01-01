// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { DAILY_GROUPS, DAILY_KINDS, DAILY_RULES, DAILY_TASKS, WELCOME_GIFTS, type DailyKind } from '../config/daily.ts';
import { chiefLevel, tidy } from '../config/economy.ts';
import { STAFF_RULES } from '../config/staff.ts';
import { useGameStore, type GameState } from './gameStore.ts';
import { dayOf } from './monetizationStore.ts';
import { useNoticeStore } from './noticeStore.ts';
import { incomePerMinute } from './offlineStore.ts';
import { useRewardStore } from './rewardStore.ts';
import { staffConfig, useStaffStore } from './staffStore.ts';

/** Total já feito de cada coisa que só as missões do dia contam. */
export type CaseTotals = Record<'cases' | 'steps' | 'calm' | 'bold', number>;
export interface DailyTask {
  kind: DailyKind;
  /** Total do que ela conta quando apareceu. */
  startedAt: number;
  claimed: boolean;
}
export interface DailyData {
  /** Dia das tarefas; vazio = ainda não apareceram. */
  day: string;
  tasks: readonly DailyTask[];
  totals: CaseTotals;
  /** Dias completos seguidos, até o tamanho da sequência, e o último deles. */
  streak: { last: string; days: number };
  /** Presentes de boas-vindas já recebidos e o dia do último. */
  welcome: { last: string; got: number };
}
export interface DailyState extends DailyData {
  /** Soma ao que os casos já fizeram. */
  noteCase: (done: Partial<CaseTotals>) => void;
  /** Entrega o prêmio de todas as tarefas prontas; com as três, também o do dia. Verdadeiro se completou o dia. */
  claimReady: () => boolean;
  /** Entrega o presente de boas-vindas de hoje. Devolve o que deu, ou null se não há nenhum à espera. */
  claimWelcome: (now?: number) => WelcomePrize | null;
  /** Na virada do dia, entrega o que ficou pronto e esquecido e sorteia as próximas. */
  advanceDaily: (now: number, random?: () => number) => void;
  resetDaily: (data?: DailyData) => void;
}

/** O que um presente deu de fato: a pessoa que já era da equipe vira fichas dela. */
export type WelcomePrize = { kind: 'money' | 'wildcards'; amount: number } | { kind: 'staff'; id: string; tokens: number };

/** Véspera de um dia no formato de `dayOf`. */
export function dayBefore(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  // Meio-dia: a mudança do horário de verão não troca o dia.
  return dayOf(new Date(y, m - 1, d - 1, 12).getTime());
}
/** Próxima meia-noite do aparelho (ms). */
export const nextMidnight = (now: number) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); };

type Counted = Pick<GameState, 'served' | 'transferred' | 'calls' | 'patrols' | 'reputation'>;
function totalOf(kind: DailyKind, totals: CaseTotals, game: Counted): number {
  switch (kind) {
    case 'serve': return game.served;
    case 'detainees': return game.transferred;
    case 'calls': case 'patrols': case 'reputation': return game[kind];
    default: return totals[kind];
  }
}

export function taskStatus({ kind, startedAt, claimed }: DailyTask, totals: CaseTotals, game: Counted = useGameStore.getState()) {
  const { target } = DAILY_TASKS[kind];
  const progress = Math.min(target, Math.max(0, totalOf(kind, totals, game) - startedAt));
  return { progress, target, ready: !claimed && progress >= target };
}
const readyIndexes = ({ tasks, totals }: Pick<DailyData, 'tasks' | 'totals'>, game?: Counted) => tasks.flatMap((t, i) => (taskStatus(t, totals, game).ready ? [i] : []));
/** Prêmios à espera de um toque. */
export const readyTasks = (daily: Pick<DailyData, 'tasks' | 'totals'>, game: Counted) => readyIndexes(daily, game).length;

/** Dinheiro de `min` minutos da renda de agora. */
const worth = (min: number) => tidy(Math.max(1, incomePerMinute() * min));
export const taskMoney = () => worth(DAILY_RULES.taskMinutes);
export const dayMoney = () => worth(DAILY_RULES.dayMinutes);
export const STREAK_DAYS = DAILY_RULES.streakWildcards.length;
/** Dias já feitos da sequência em `day`. Zero se ontem não foi completo ou se ontem ela terminou. */
export function streakDone({ streak: { last, days } }: Pick<DailyData, 'streak'>, day: string) {
  if (last === '') return 0;
  if (last === day) return days;
  return last === dayBefore(day) && days < STREAK_DAYS ? days : 0;
}
/** Fichas coringa de completar `day`; depois de completo, as que ele deu. */
export const dayWildcards = (daily: Pick<DailyData, 'streak'>, day: string) =>
  DAILY_RULES.streakWildcards[streakDone(daily, day) - (daily.streak.last === day ? 1 : 0)];

type Welcome = Pick<DailyData, 'welcome'>;
export const WELCOME_DAYS = WELCOME_GIFTS.length;
/** O calendário ainda vale em `day`? No dia do último presente, sim: a sequência de fichas começa no seguinte. */
export const welcomeActive = ({ welcome: { last, got } }: Welcome, day: string) => got < WELCOME_DAYS || last >= day;
/** Há um presente à espera em `day`? Voltar o relógio do aparelho não dá outro. */
export const welcomeReady = ({ welcome: { last, got } }: Welcome, day: string) => got < WELCOME_DAYS && day > last;
/** Dinheiro de um presente, com a renda de agora. */
export const welcomeMoney = (min: number) => worth(min);

const initial = (): DailyData => ({ day: '', tasks: [], totals: { cases: 0, steps: 0, calm: 0, bold: 0 }, streak: { last: '', days: 0 }, welcome: { last: '', got: 0 } });

/** Uma por grupo, fora as de ontem e as que o capítulo ainda não permite. */
function draw(yesterday: readonly DailyTask[], totals: CaseTotals, random: () => number): DailyTask[] {
  const game = useGameStore.getState();
  return DAILY_GROUPS.map((group) => {
    const options = DAILY_KINDS.filter((kind) => {
      const task: { group: string; chapter?: number } = DAILY_TASKS[kind];
      return task.group === group && (task.chapter ?? 1) <= game.chapter && !yesterday.some((t) => t.kind === kind);
    });
    const kind = options[Math.min(options.length - 1, Math.floor(random() * options.length))];
    return { kind, startedAt: totalOf(kind, totals, game), claimed: false };
  });
}

export const useDailyStore = create<DailyState>()((set, get) => {
  /** Paga as tarefas de `ready` e, se foram as que faltavam, o prêmio do dia na sequência. Devolve o que pagou. */
  const pay = (ready: readonly number[]) => {
    const { tasks, day, streak, welcome } = get();
    const claimed = tasks.map((t, i) => (ready.includes(i) ? { ...t, claimed: true } : t));
    const complete = claimed.every((t) => t.claimed);
    const inStreak = complete && !welcomeActive({ welcome }, day);
    const days = inStreak ? streakDone({ streak }, day) + 1 : 0;
    const bonus = complete ? dayMoney() : 0;
    const wildcards = inStreak ? dayWildcards({ streak }, day) : 0;
    const money = taskMoney() * ready.length + bonus;
    useGameStore.getState().credit({ money });
    if (wildcards > 0) useStaffStore.getState().addWildcards(wildcards);
    set({ tasks: claimed, streak: inStreak ? { last: day, days } : streak });
    return { complete, bonus, money, wildcards, days };
  };
  return {
    ...initial(),
    noteCase: (done) => set(({ totals: t }) => ({ totals: { cases: t.cases + (done.cases ?? 0), steps: t.steps + (done.steps ?? 0), calm: t.calm + (done.calm ?? 0), bold: t.bold + (done.bold ?? 0) } })),
    claimReady: () => {
      const ready = readyIndexes(get());
      if (ready.length === 0) return false;
      const { complete, bonus, wildcards, days } = pay(ready);
      if (complete) useRewardStore.getState().showReward({
        icon: 'trophy', title: days === STREAK_DAYS ? 'SEQUÊNCIA COMPLETA' : 'DIA COMPLETO', subtitle: days > 0 ? `Missões do dia · dia ${days} de ${STREAK_DAYS}` : 'Missões do dia', noAd: true,
        items: [{ kind: 'money', amount: bonus }, { kind: 'wildcards', amount: wildcards }],
        notes: days === 0 ? 'Amanhã há três tarefas novas.' : days < STREAK_DAYS ? `Complete amanhã também: ${DAILY_RULES.streakWildcards[days]} fichas coringa.` : 'Amanhã começa uma nova sequência.',
      });
      return complete;
    },
    claimWelcome: (now = Date.now()) => {
      const today = dayOf(now);
      const { welcome } = get();
      if (!welcomeReady({ welcome }, today)) return null;
      const gift = WELCOME_GIFTS[welcome.got];
      const staff = useStaffStore.getState();
      let prize: WelcomePrize;
      if (gift.kind === 'money') {
        prize = { kind: 'money', amount: welcomeMoney(gift.minutes) };
        useGameStore.getState().credit({ money: prize.amount });
      } else if (gift.kind === 'wildcards') {
        prize = { kind: 'wildcards', amount: gift.amount };
        staff.addWildcards(gift.amount);
      } else {
        prize = { kind: 'staff', id: gift.id, tokens: staff.members[gift.id].owned ? STAFF_RULES.duplicateTokens : 0 };
        staff.recruit(gift.id);
        const { name } = staffConfig(gift.id);
        useRewardStore.getState().showReward({
          icon: 'trophy', title: 'SEMANA COMPLETA', subtitle: 'Presente do dia 7', noAd: true,
          items: [prize.tokens > 0 ? { kind: 'tokens', amount: prize.tokens, officerIds: [gift.id] }
            : { kind: 'news', icon: `staff_${gift.id}`, title: `${name} entrou na equipe`, text: 'Investigadora rara: com ela, as investigações dos casos andam mais rápido.' }],
          notes: 'Amanhã começa a sequência: complete as missões do dia para ganhar fichas coringa.',
        });
      }
      set({ welcome: { last: today, got: welcome.got + 1 } });
      return prize;
    },
    advanceDaily: (now, random = Math.random) => {
      const today = dayOf(now);
      const { day, tasks, totals } = get();
      if (day === today || (day === '' && chiefLevel(useGameStore.getState().reputation) < DAILY_RULES.minChiefLevel)) return;
      const forgotten = readyIndexes(get());
      const paid = forgotten.length > 0 ? pay(forgotten) : null;
      set({ day: today, tasks: draw(tasks, totals, random) });
      const late = paid ? ` O prêmio de ontem já está no caixa: $${paid.money.toLocaleString('pt-BR')}${paid.wildcards > 0 ? ` e ${paid.wildcards} ${paid.wildcards === 1 ? 'ficha' : 'fichas'} coringa` : ''}.` : '';
      useNoticeStore.getState().notify({ icon: 'trophy', title: 'Novas missões do dia', text: `Três tarefas para hoje, no botão do troféu.${late}` });
    },
    resetDaily: (data) => {
      const { day, tasks, totals, streak, welcome } = data ?? initial();
      const game = useGameStore.getState();
      // Se a contagem recomeçou (parte quebrada do save), a tarefa não pode ficar impossível.
      set({ day, totals, streak, welcome, tasks: tasks.map((t) => ({ ...t, startedAt: Math.min(t.startedAt, totalOf(t.kind, totals, game)) })) });
    },
  };
});
