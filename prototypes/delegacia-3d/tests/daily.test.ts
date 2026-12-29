// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_GROUPS, DAILY_KINDS, DAILY_RULES, DAILY_TASKS, type DailyKind } from '../src/config/daily.ts';
import { reputationForChief } from '../src/config/economy.ts';
import { DAILY_ICON } from '../src/components/ui/labels.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { dayMoney, daysDone, nextMidnight, readyTasks, taskMoney, taskStatus, useDailyStore, weekStart } from '../src/store/dailyStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { dayOf, useMonetizationStore } from '../src/store/monetizationStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { useRewardStore } from '../src/store/rewardStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { advanceAll } from '../src/systems/gameClock.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

// Segunda-feira, 4 de janeiro de 2027, meio-dia no aparelho.
const at = (day: number, hour = 12) => new Date(2027, 0, day, hour).getTime();
const MONDAY = 4;
const daily = () => useDailyStore.getState();
const game = () => useGameStore.getState();
const kinds = () => daily().tasks.map((t) => t.kind);
const wildcards = () => useStaffStore.getState().wildcardTokens;
const open = (day: number, random = () => 0) => daily().advanceDaily(at(day), random);
/** Deixa as tarefas pedidas prontas, sem resgatar. */
const finish = () => {
  useGameStore.setState((s) => ({ served: s.served + 99, transferred: s.transferred + 99, calls: s.calls + 99, patrols: s.patrols + 99 }));
  daily().noteCase({ cases: 9, steps: 9, calm: 9, bold: 9 });
};
const claimAll = () => [0, 1, 2].map((i) => daily().claimTask(i));

beforeEach(() => {
  applySave(null);
  useRewardStore.getState().resetRewards();
  useGameStore.setState({ reputation: reputationForChief(DAILY_RULES.minChiefLevel), chapter: 1 });
});

test('aparecem só no nível mínimo do chefe, uma de cada grupo e com figura', () => {
  useGameStore.setState({ reputation: 0 });
  open(MONDAY);
  assert.deepEqual(daily().tasks, []);
  useGameStore.setState({ reputation: reputationForChief(DAILY_RULES.minChiefLevel) });
  open(MONDAY);
  assert.deepEqual(kinds().map((k) => DAILY_TASKS[k].group), [...DAILY_GROUPS]);
  for (const kind of DAILY_KINDS) assert.ok(DAILY_ICON[kind]);
});

test('não repetem a de ontem e só pedem o que o capítulo permite', () => {
  for (const chapter of [1, 2]) {
    useGameStore.setState({ chapter });
    const seen = new Set<DailyKind>();
    let yesterday: DailyKind[] = [];
    // Sorteio em passos fixos: passa por todas as posições.
    for (let day = 0; day < 40; day++) {
      open(MONDAY + day, () => ((day * day + 3 * day) % 23) / 23);
      const today = kinds();
      assert.ok(today.every((k) => !yesterday.includes(k)));
      today.forEach((k) => seen.add(k));
      yesterday = today;
    }
    assert.deepEqual([seen.has('calm'), seen.has('bold')], [chapter > 1, chapter > 1]);
    if (chapter === 2) assert.equal(seen.size, DAILY_KINDS.length);
  }
});

test('contam só o que foi feito depois que apareceram', () => {
  useGameStore.setState({ served: 500 });
  open(MONDAY);
  const status = () => taskStatus(daily().tasks[0], daily().totals);
  assert.equal(status().progress, 0);
  useGameStore.setState({ served: 539 });
  assert.deepEqual(status(), { progress: 39, target: 40, ready: false });
  assert.equal(daily().claimTask(0), false);
  useGameStore.setState({ served: 700 });
  assert.deepEqual(status(), { progress: 40, target: 40, ready: true });
  assert.equal(readyTasks(daily(), game()), 1);
});

test('cada tarefa paga uma vez; a terceira paga o dia, sem gemas, reputação ou oferta de anúncio', () => {
  open(MONDAY);
  finish();
  const { money, reputation } = game();
  const { gems } = useMonetizationStore.getState();
  const each = taskMoney(), bonus = dayMoney(), before = wildcards();
  daily().claimTask(0);
  daily().claimTask(0);
  assert.equal(game().money, money + each, 'o segundo toque não paga');
  assert.equal(useRewardStore.getState().rewards.length, 0);
  daily().claimTask(1);
  assert.equal(daily().claimTask(2), true);
  assert.equal(game().money, money + 3 * each + bonus);
  assert.equal(wildcards(), before + DAILY_RULES.dayWildcards);
  assert.equal(game().reputation, reputation);
  assert.equal(useMonetizationStore.getState().gems, gems);
  const [reward] = useRewardStore.getState().rewards;
  assert.equal(useRewardStore.getState().doubleReward(reward.id), false);
  assert.deepEqual(reward.items.map((i) => i.kind), ['money', 'wildcards']);
});

test('cinco dias completos, mesmo com falta no meio, dão o prêmio da semana uma vez; segunda recomeça', () => {
  const before = wildcards();
  // Falta na quarta: segunda, terça, quinta, sexta, sábado e domingo.
  for (const day of [0, 1, 3, 4, 5, 6]) { open(MONDAY + day); finish(); claimAll(); }
  assert.equal(wildcards(), before + 6 * DAILY_RULES.dayWildcards + DAILY_RULES.weekWildcards);
  open(MONDAY + 7);
  assert.equal(daysDone(daily(), daily().day), 0);
  finish(); claimAll();
  assert.equal(daysDone(daily(), daily().day), 1);
});

test('prêmio esquecido é entregue quando o dia vira e conta no dia em que foi feito', () => {
  open(MONDAY + 6);
  daily().claimTask(0);
  finish();
  daily().claimTask(0);
  const { money } = game(), before = wildcards(), expected = 2 * taskMoney() + dayMoney();
  open(MONDAY + 7);
  assert.equal(game().money, money + expected);
  assert.equal(wildcards(), before + DAILY_RULES.dayWildcards);
  assert.deepEqual(daily().week, { start: weekStart(dayOf(at(MONDAY))), days: 1 }, 'domingo é da semana que passou');
  assert.equal(daysDone(daily(), daily().day), 0);
  assert.match(useNoticeStore.getState().notices.at(-1)!.text, /prêmio de ontem/);
  const again = game().money;
  open(MONDAY + 7);
  assert.equal(game().money, again, 'no mesmo dia nada muda');
});

test('tarefa incompleta não paga na virada', () => {
  open(MONDAY);
  const { money } = game();
  open(MONDAY + 1);
  assert.equal(game().money, money);
});

test('a semana começa na segunda e o dia acaba à meia-noite do aparelho', () => {
  for (let d = 0; d < 7; d++) assert.equal(weekStart(dayOf(at(MONDAY + d))), '2027-01-04');
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
  assert.equal(nextMidnight(at(MONDAY, 23)), at(MONDAY + 1, 0));
});

test('casos contam etapas, conclusão e o jeito de agir; falha não conta', () => {
  useGameStore.setState({ chapter: 2 });
  const cases = () => useCaseStore.getState();
  const last = (id: string, approach: 'calm' | 'bold') => useCaseStore.setState({ records: cases().records.map((r) => (r.id === id ? { ...r, status: 'in_progress', step: 1, approach } : r)) });
  const run = (roll: number) => {
    cases().receiveCase('stolen_cars', at(MONDAY));
    cases().acceptCase('stolen_cars', at(MONDAY));
    last('stolen_cars', 'bold');
    const r = cases().startStep('stolen_cars', ['ana_prado', 'beto_lima'], 'vehicle_1', at(MONDAY));
    assert.ok(r.ok, r.ok ? '' : r.reason);
    cases().advanceCases(at(MONDAY + 1), () => roll);
  };
  run(0.999);
  assert.deepEqual(daily().totals, { cases: 0, steps: 0, calm: 0, bold: 0 });
  applySave(null);
  useGameStore.setState({ chapter: 2 });
  run(0);
  assert.deepEqual(daily().totals, { cases: 1, steps: 1, calm: 0, bold: 1 });
});

test('o relógio do jogo faz aparecer as tarefas', () => {
  advanceAll(at(MONDAY), () => 0.5);
  assert.equal(daily().tasks.length, 3);
});

test('save: guarda o progresso, aceita saves antigos e conserta só a parte quebrada', () => {
  open(MONDAY);
  daily().noteCase({ cases: 1, steps: 2 });
  finish(); claimAll();
  const saved = JSON.parse(JSON.stringify(snapshot()));
  const { day, tasks, totals, week } = daily();
  applySave(null);
  assert.equal(daily().day, '');
  applySave(parseSave(JSON.stringify(saved)));
  assert.deepEqual({ day: daily().day, tasks: daily().tasks, totals: daily().totals, week: daily().week }, { day, tasks, totals, week });

  const { daily: _, ...old } = saved;
  applySave(parseSave(JSON.stringify(old)));
  assert.equal(daily().day, '');
  assert.equal(game().served, saved.served, 'o resto do save continua');
  applySave(parseSave(JSON.stringify({ ...saved, daily: { ...saved.daily, tasks: [{ kind: 'extinta', startedAt: 0, claimed: false }] } })));
  assert.deepEqual([daily().tasks.length, daily().week.days, daily().totals.steps], [0, 1, totals.steps]);
  applySave(parseSave(JSON.stringify({ ...saved, daily: 'quebrado' })));
  assert.equal(daily().day, '');
});
