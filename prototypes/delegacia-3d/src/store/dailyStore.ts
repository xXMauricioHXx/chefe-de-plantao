// PROTOTYPE - NOT FOR PRODUCTION
import { create } from 'zustand';
import { DAILY_GROUPS, DAILY_KINDS, DAILY_RULES, DAILY_TASKS, type DailyKind } from '../config/daily.ts';
import { chiefLevel, tidy } from '../config/economy.ts';
import { useGameStore, type GameState } from './gameStore.ts';
import { dayOf } from './monetizationStore.ts';
import { useNoticeStore } from './noticeStore.ts';
import { incomePerMinute } from './offlineStore.ts';
import { useRewardStore } from './rewardStore.ts';
import { useStaffStore } from './staffStore.ts';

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
  /** Dias completos na semana que começa em `start`, uma segunda-feira. */
  week: { start: string; days: number };
}
export interface DailyState extends DailyData {
  /** Soma ao que os casos já fizeram. */
  noteCase: (done: Partial<CaseTotals>) => void;
  /** Entrega o prêmio da tarefa pronta. A terceira entrega também o do dia. Verdadeiro se completou o dia. */
  claimTask: (index: number) => boolean;
  /** Na virada do dia, entrega o que ficou pronto e esquecido e sorteia as próximas. */
  advanceDaily: (now: number, random?: () => number) => void;
  resetDaily: (data?: DailyData) => void;
}

/** Segunda-feira da semana de um dia no formato de `dayOf`. */
export function weekStart(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  // Meio-dia: a mudança do horário de verão não troca o dia.
  const date = new Date(y, m - 1, d, 12);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return dayOf(date.getTime());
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
/** Prêmios à espera de um toque. */
export const readyTasks = ({ tasks, totals }: Pick<DailyData, 'tasks' | 'totals'>, game: Counted) => tasks.filter((t) => taskStatus(t, totals, game).ready).length;

/** Dinheiro de `min` minutos da renda de agora. */
const worth = (min: number) => tidy(Math.max(1, incomePerMinute() * min));
export const taskMoney = () => worth(DAILY_RULES.taskMinutes);
export const dayMoney = () => worth(DAILY_RULES.dayMinutes);
/** Dias completos na semana de `day`. */
export const daysDone = ({ week }: Pick<DailyData, 'week'>, day: string) => (week.start === weekStart(day) ? week.days : 0);

const initial = (): DailyData => ({ day: '', tasks: [], totals: { cases: 0, steps: 0, calm: 0, bold: 0 }, week: { start: '', days: 0 } });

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
  /** Paga as tarefas de `ready` e, se foram as que faltavam, o dia e a semana. Devolve o que pagou. */
  const pay = (ready: readonly number[]) => {
    const { tasks, day, week } = get();
    const claimed = tasks.map((t, i) => (ready.includes(i) ? { ...t, claimed: true } : t));
    const complete = claimed.every((t) => t.claimed);
    const days = daysDone({ week }, day) + (complete ? 1 : 0);
    const weekly = complete && days === DAILY_RULES.weekDays;
    const bonus = complete ? dayMoney() : 0;
    const wildcards = (complete ? DAILY_RULES.dayWildcards : 0) + (weekly ? DAILY_RULES.weekWildcards : 0);
    const money = taskMoney() * ready.length + bonus;
    useGameStore.getState().credit({ money });
    if (wildcards > 0) useStaffStore.getState().addWildcards(wildcards);
    set({ tasks: claimed, week: { start: weekStart(day), days } });
    return { complete, weekly, bonus, money, wildcards, days };
  };
  return {
    ...initial(),
    noteCase: (done) => set(({ totals: t }) => ({ totals: { cases: t.cases + (done.cases ?? 0), steps: t.steps + (done.steps ?? 0), calm: t.calm + (done.calm ?? 0), bold: t.bold + (done.bold ?? 0) } })),
    claimTask: (index) => {
      const { tasks, totals } = get();
      if (!tasks[index] || !taskStatus(tasks[index], totals).ready) return false;
      const { complete, weekly, bonus, wildcards, days } = pay([index]);
      if (complete) useRewardStore.getState().showReward({
        icon: 'trophy', title: weekly ? 'SEMANA COMPLETA' : 'DIA COMPLETO', subtitle: 'Missões do dia', noAd: true,
        items: [{ kind: 'money', amount: bonus }, { kind: 'wildcards', amount: wildcards }],
        notes: days < DAILY_RULES.weekDays ? `Dias completos nesta semana: ${days} de ${DAILY_RULES.weekDays}.` : '',
      });
      return complete;
    },
    advanceDaily: (now, random = Math.random) => {
      const today = dayOf(now);
      const { day, tasks, totals } = get();
      if (day === today || (day === '' && chiefLevel(useGameStore.getState().reputation) < DAILY_RULES.minChiefLevel)) return;
      const forgotten = tasks.flatMap((t, i) => (taskStatus(t, totals).ready ? [i] : []));
      const paid = forgotten.length > 0 ? pay(forgotten) : null;
      set({ day: today, tasks: draw(tasks, totals, random) });
      const late = paid ? ` O prêmio de ontem já está no caixa: $${paid.money.toLocaleString('pt-BR')}${paid.wildcards > 0 ? ` e ${paid.wildcards} fichas coringa` : ''}.` : '';
      useNoticeStore.getState().notify({ icon: 'trophy', title: 'Novas missões do dia', text: `Três tarefas para hoje, no botão do troféu.${late}` });
    },
    resetDaily: (data) => {
      const { day, tasks, totals, week } = data ?? initial();
      const game = useGameStore.getState();
      // Se a contagem recomeçou (parte quebrada do save), a tarefa não pode ficar impossível.
      set({ day, totals, week, tasks: tasks.map((t) => ({ ...t, startedAt: Math.min(t.startedAt, totalOf(t.kind, totals, game)) })) });
    },
  };
});
