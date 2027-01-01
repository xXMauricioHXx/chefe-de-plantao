// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_GROUPS, DAILY_KINDS, DAILY_RULES, DAILY_TASKS, WELCOME_GIFTS, type DailyKind } from '../src/config/daily.ts';
import { reputationForChief } from '../src/config/economy.ts';
import { DAILY_ICON } from '../src/components/ui/labels.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { dayMoney, dayBefore, dayWildcards, nextMidnight, readyTasks, taskMoney, taskStatus, streakDone, useDailyStore, welcomeActive, WELCOME_DAYS, welcomeMoney, welcomeReady } from '../src/store/dailyStore.ts';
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
/** Deixa pronta só a primeira tarefa. */
const finishFirst = () => useGameStore.setState((s) => ({ served: s.served + 99, transferred: s.transferred + 99 }));
const claim = () => daily().claimReady();

beforeEach(() => {
  applySave(null);
  useRewardStore.getState().resetRewards();
  useGameStore.setState({ reputation: reputationForChief(DAILY_RULES.minChiefLevel), chapter: 1 });
  // A sequência só corre depois do calendário de boas-vindas.
  useDailyStore.setState({ welcome: { last: '', got: WELCOME_DAYS } });
});

const gift = (day: number) => daily().claimWelcome(at(day));
const newcomer = () => useDailyStore.setState({ welcome: { last: '', got: 0 } });

test('calendário: um presente por dia de visita, na ordem; faltar não zera e voltar o relógio não dá outro', () => {
  newcomer();
  const { money, gems } = game();
  const before = wildcards();
  const expected = welcomeMoney(10);
  assert.deepEqual(gift(MONDAY), { kind: 'money', amount: expected });
  assert.equal(game().money, money + expected);
  assert.equal(gift(MONDAY), null, 'uma vez por dia');
  assert.equal(gift(MONDAY - 1), null, 'relógio para trás');
  assert.equal(wildcards(), before);
  // Faltou terça e quarta.
  assert.deepEqual(gift(MONDAY + 3), { kind: 'wildcards', amount: 3 });
  for (let d = 4; d < 8; d++) assert.ok(gift(MONDAY + d));
  assert.equal(wildcards(), before + 12);
  assert.equal(useStaffStore.getState().members.karen_dutra.owned, false);
  assert.deepEqual(gift(MONDAY + 8), { kind: 'staff', id: 'karen_dutra', tokens: 0 });
  assert.equal(useStaffStore.getState().members.karen_dutra.owned, true);
  assert.equal(useRewardStore.getState().rewards.at(-1)!.items[0].kind, 'news');
  assert.equal(gift(MONDAY + 9), null, 'acabou');
  assert.equal(game().gems, gems, 'sem gemas');
  assert.ok(WELCOME_GIFTS.every((g, i) => (g.kind === 'staff') === (i === WELCOME_DAYS - 1)));
});

test('quem já contratou a pessoa do sétimo dia recebe fichas dela', () => {
  useStaffStore.getState().recruit('karen_dutra');
  useDailyStore.setState({ welcome: { last: '', got: WELCOME_DAYS - 1 } });
  const { tokens } = useStaffStore.getState().members.karen_dutra;
  const prize = gift(MONDAY);
  assert.ok(prize?.kind === 'staff' && prize.tokens > 0);
  assert.equal(useStaffStore.getState().members.karen_dutra.tokens, tokens + prize.tokens);
  assert.equal(useRewardStore.getState().rewards.at(-1)!.items[0].kind, 'tokens');
});

test('com o calendário aberto, o dia completo paga só dinheiro; a sequência começa no dia seguinte ao último presente', () => {
  useDailyStore.setState({ welcome: { last: '', got: WELCOME_DAYS - 1 } });
  const before = wildcards();
  open(MONDAY);
  gift(MONDAY);
  assert.ok(welcomeActive(daily(), daily().day) && !welcomeReady(daily(), daily().day));
  const { money } = game();
  const paid = 3 * taskMoney() + dayMoney();
  finish(); assert.equal(claim(), true);
  assert.equal(game().money, money + paid);
  assert.deepEqual([wildcards(), daily().streak.days], [before, 0]);
  open(MONDAY + 1);
  assert.equal(welcomeActive(daily(), daily().day), false);
  finish(); claim();
  assert.deepEqual([wildcards(), daily().streak.days], [before + 1, 1]);
});

test('save: guarda o calendário; antigo só começa no capítulo 1 e sem nenhum dia completo', () => {
  newcomer();
  open(MONDAY);
  gift(MONDAY);
  const saved = JSON.parse(JSON.stringify(snapshot()));
  const load = (data: object) => { applySave(parseSave(JSON.stringify(data))); return daily().welcome; };
  assert.deepEqual(load(saved), { last: dayOf(at(MONDAY)), got: 1 });
  const { welcome: _, ...old } = saved.daily;
  assert.equal(load({ ...saved, daily: old }).got, 0);
  assert.equal(load({ ...saved, daily: { ...old, streak: { last: '2027-01-03', days: 2 } } }).got, WELCOME_DAYS);
  assert.equal(load({ ...saved, daily: old, chapter: 2 }).got, WELCOME_DAYS);
  assert.equal(load({ ...saved, daily: undefined, chapter: 2 }).got, WELCOME_DAYS);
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
  assert.equal(claim(), false);
  useGameStore.setState({ served: 700 });
  assert.deepEqual(status(), { progress: 40, target: 40, ready: true });
  assert.equal(readyTasks(daily(), game()), 1);
});

test('cada tarefa paga uma vez; a terceira paga o dia, sem gemas, reputação ou oferta de anúncio', () => {
  open(MONDAY);
  finishFirst();
  const { money, reputation } = game();
  const { gems } = useMonetizationStore.getState();
  const each = taskMoney(), bonus = dayMoney(), before = wildcards();
  assert.equal(claim(), false);
  assert.equal(claim(), false);
  assert.equal(game().money, money + each, 'o segundo toque não paga');
  assert.equal(useRewardStore.getState().rewards.length, 0);
  finish();
  assert.equal(claim(), true, 'as duas que faltavam, em um toque só');
  assert.equal(game().money, money + 3 * each + bonus);
  assert.equal(wildcards(), before + DAILY_RULES.streakWildcards[0]);
  assert.equal(game().reputation, reputation);
  assert.equal(useMonetizationStore.getState().gems, gems);
  const [reward] = useRewardStore.getState().rewards;
  assert.equal(useRewardStore.getState().doubleReward(reward.id), false);
  assert.deepEqual(reward.items.map((i) => i.kind), ['money', 'wildcards']);
});

test('cada dia seguido dá mais fichas; depois do quinto, recomeça', () => {
  const got = [];
  for (let d = 0; d < 7; d++) {
    open(MONDAY + d);
    const before = wildcards(), shown = dayWildcards(daily(), daily().day);
    finish(); claim();
    got.push(wildcards() - before);
    assert.equal(shown, got[d], 'a tela mostra o que vai pagar');
    assert.equal(dayWildcards(daily(), daily().day), got[d], 'e continua mostrando depois');
  }
  assert.deepEqual(got, [1, 2, 3, 4, 5, 1, 2]);
});

test('um dia sem completar volta a sequência ao primeiro dia', () => {
  for (const d of [0, 1, 2]) { open(MONDAY + d); finish(); claim(); }
  assert.equal(streakDone(daily(), daily().day), 3);
  // Abriu o jogo, mas não completou.
  open(MONDAY + 3);
  assert.equal(streakDone(daily(), daily().day), 3, 'ainda dá tempo hoje');
  open(MONDAY + 4);
  assert.equal(streakDone(daily(), daily().day), 0);
  finish(); claim();
  // Nem abriu o jogo na véspera.
  open(MONDAY + 6);
  assert.equal(streakDone(daily(), daily().day), 0);
});

test('prêmio esquecido é entregue quando o dia vira e conta no dia em que foi feito', () => {
  open(MONDAY + 6);
  claim();
  finishFirst();
  claim();
  finish();
  const { money } = game(), before = wildcards(), expected = 2 * taskMoney() + dayMoney();
  open(MONDAY + 7);
  assert.equal(game().money, money + expected);
  assert.equal(wildcards(), before + DAILY_RULES.streakWildcards[0]);
  assert.deepEqual(daily().streak, { last: dayOf(at(MONDAY + 6)), days: 1 }, 'conta na véspera');
  assert.equal(streakDone(daily(), daily().day), 1, 'a sequência continua');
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

test('véspera passa pela virada do ano e o dia acaba à meia-noite do aparelho', () => {
  assert.equal(dayBefore('2027-01-01'), '2026-12-31');
  assert.equal(dayBefore('2027-03-01'), '2027-02-28');
  assert.equal(nextMidnight(at(MONDAY, 23)), at(MONDAY + 1, 0));
});

test('save da contagem por semana entra na sequência', () => {
  open(MONDAY);
  const { streak: _, ...old } = JSON.parse(JSON.stringify(snapshot())).daily;
  const load = (daily: object) => { applySave(parseSave(JSON.stringify({ ...snapshot(), daily }))); return useDailyStore.getState().streak; };
  assert.deepEqual(load({ ...old, week: { start: '2027-01-04', days: 2 } }), { last: '2027-01-03', days: 2 });
  assert.deepEqual(load({ ...old, tasks: old.tasks.map((t: object) => ({ ...t, claimed: true })), week: { start: '2027-01-04', days: 1 } }), { last: '2027-01-04', days: 1 });
  assert.deepEqual(load({ ...old, week: { start: '', days: 0 } }), { last: '', days: 0 });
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
  finish(); claim();
  const saved = JSON.parse(JSON.stringify(snapshot()));
  const { day, tasks, totals, streak } = daily();
  applySave(null);
  assert.equal(daily().day, '');
  applySave(parseSave(JSON.stringify(saved)));
  assert.deepEqual({ day: daily().day, tasks: daily().tasks, totals: daily().totals, streak: daily().streak }, { day, tasks, totals, streak });

  const { daily: _, ...old } = saved;
  applySave(parseSave(JSON.stringify(old)));
  assert.equal(daily().day, '');
  assert.equal(game().served, saved.served, 'o resto do save continua');
  applySave(parseSave(JSON.stringify({ ...saved, daily: { ...saved.daily, tasks: [{ kind: 'extinta', startedAt: 0, claimed: false }] } })));
  assert.deepEqual([daily().tasks.length, daily().streak.days, daily().totals.steps], [0, 1, totals.steps]);
  applySave(parseSave(JSON.stringify({ ...saved, daily: 'quebrado' })));
  assert.equal(daily().day, '');
});
