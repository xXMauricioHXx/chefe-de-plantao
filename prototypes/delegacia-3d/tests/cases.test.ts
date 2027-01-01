// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_IDS, CHAPTERS, paceOf } from '../src/config/chapters.ts';
import { APPROACHES, CASE_RULES, CASE_TIERS, CASES } from '../src/config/cases.ts';
import { WANTED } from '../src/config/wanted.ts';
import { CASE_ICON } from '../src/components/ui/labels.ts';
import { activeCases, asksApproach, caseConfig, caseOf, closedCases, computerView, newCases, nextCase, stepMinutes, successChance, useCaseStore } from '../src/store/caseStore.ts';
import { useFleetStore } from '../src/store/fleetStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { incomePerMinute } from '../src/store/offlineStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { generateTestCase } from '../src/systems/debugCase.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const cases = () => useCaseStore.getState();
const record = (id: string) => cases().records.find((r) => r.id === id)!;
const view = (id: string) => computerView(record(id));
const titles = () => useNoticeStore.getState().notices.map((n) => n.title);
const accept = (id: string) => { cases().receiveCase(id, NOW); cases().acceptCase(id, NOW); };

beforeEach(() => applySave(null));

test('requisitos dizem o que falta: sala, policiais livres e viatura com lugares', () => {
  accept('museum_heist');
  useStaffStore.getState().recruit('yara_trovao');
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, status: 'in_progress', step: 2 })) });
  const status = () => view('museum_heist').step!.requirements.map((q) => q.ok);
  assert.deepEqual(status(), [false, true, false], 'sem Arsenal; as viaturas iniciais só levam 2');
  assert.match(view('museum_heist').step!.blockedBy!, /Arsenal/);
  useMapStore.getState().setSlot('slot_1', { owned: true, room: 'armory', readyAt: null });
  assert.match(view('museum_heist').step!.blockedBy!, /3 lugares/);
  useFleetStore.setState((s) => ({ vehicles: [...s.vehicles, { id: 'vehicle_9', category: 'tactical', status: 'parked', capacityLevel: 0, busyUntil: null }] }));
  assert.equal(view('museum_heist').step!.blockedBy, null);
  useStaffStore.getState().assign(['ana_prado', 'beto_lima', 'carla_nunes'], 'on_call', 0);
  assert.match(view('museum_heist').step!.blockedBy!, /3 policiais livres \(há 2\)/);
});

test('risco: investigação não falha, interrogatório difícil pode falhar, operação pode ferir', () => {
  for (const [id, step, risk] of [['museum_heist', 0, 'low'], ['forged_bills', 1, 'medium'], ['stolen_cars', 1, 'high'], ['missing_bikes', 0, 'low']] as const) {
    accept(id);
    useCaseStore.setState({ records: cases().records.map((r) => (r.id === id ? { ...r, step } : r)) });
    assert.equal(view(id).step!.risk, risk);
  }
});

test('falha explica a chance que a equipe tinha e avisa quem se feriu', () => {
  accept('stolen_cars');
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, step: 1 })) });
  assert.ok(cases().startStep('stolen_cars', ['ana_prado', 'beto_lima'], 'vehicle_1', NOW).ok);
  cases().advanceCases(NOW + 4 * MIN, (() => { const v = [0.99, 0.99, 0.9, 0, 0.5, 0.9]; return () => v.shift() ?? 0.9; })());
  const { step, history } = view('stolen_cars');
  assert.equal(step, null);
  assert.match(history.at(-1)!.text, /60% de chance.*Feridos: Ana Prado/);
  assert.ok(titles().some((t) => t.startsWith('Caso falhou')));
});

test('cada mudança importante avisa o jogador', () => {
  cases().receiveCase('forged_bills', NOW);
  assert.ok(titles().includes('Chegou um caso novo'));
  cases().acceptCase('forged_bills', NOW);
  assert.deepEqual(titles(), [], 'atendido, o aviso some');
  cases().startStep('forged_bills', ['ana_prado'], null, NOW);
  // Patrulheiro fora da área: 3 min viram 4,2.
  cases().advanceCases(NOW + 6 * MIN, () => 0);
  assert.ok(useNoticeStore.getState().notices.at(-1)!.text.endsWith(CASES.find((c) => c.id === 'forged_bills')!.steps[0].hook!), 'o aviso termina com o gancho');
  assert.deepEqual(view('forged_bills').clues.map((c) => c.kind), ['evidence', 'suspect']);
});

test('recarregar mantém fila, decisões, pistas e histórico', () => {
  CASES.forEach((c) => cases().receiveCase(c.id, NOW));
  cases().rejectCase('missing_bikes', NOW);
  cases().acceptCase('museum_heist', NOW);
  cases().startStep('museum_heist', ['ana_prado', 'beto_lima'], null, NOW);
  cases().advanceCases(NOW + 5 * MIN, () => 0);
  const before = cases().records;
  const text = JSON.stringify(snapshot());
  applySave(null);
  applySave(parseSave(text));
  assert.deepEqual(cases().records, before);
  assert.deepEqual([newCases, activeCases, closedCases].map((f) => f(cases().records).map((r) => r.id)), [CASES.map((c) => c.id).filter((id) => id !== 'missing_bikes' && id !== 'museum_heist'), ['museum_heist'], ['missing_bikes']]);
});

test('Gerar Caso Teste: enche a fila sem repetir e depois recicla um encerrado', () => {
  for (const c of CASES) {
    assert.ok(generateTestCase(NOW).ok);
    assert.equal(cases().records.at(-1)!.id, c.id);
  }
  assert.equal(generateTestCase(NOW).ok, false, 'todos em aberto');
  cases().rejectCase('forged_bills', NOW);
  assert.ok(generateTestCase(NOW).ok);
  assert.deepEqual([record('forged_bills').status, cases().records.length], ['new', CASES.length]);
});

test('cada capítulo libera um tier de casos, avisa uma vez e não repete ao recarregar', () => {
  let now = NOW;
  /** Recusa o que chega, para a fila do telefone não encher. */
  const arrive = () => {
    for (let i = 0; i < 8; i++) {
      cases().advanceCases(now += paceOf(1).caseInterval * 2 * MIN, () => 0);
      newCases(cases().records).forEach((r) => cases().rejectCase(r.id, now));
    }
    return new Set(cases().records.map((r) => CASES.find((c) => c.id === r.id)!.tier).sort());
  };
  const milestones = () => titles().filter((t) => t.includes('liberados!'));
  useGameStore.setState({ calls: 1, chapter: 1 });
  assert.deepEqual([...arrive()], [1]);
  assert.deepEqual(milestones(), []);
  useNoticeStore.getState().clearNotices();
  useGameStore.setState({ chapter: CASE_TIERS[2].chapter });
  cases().advanceCases(now, () => 0);
  assert.deepEqual(milestones(), ['Casos intermediários liberados!']);
  assert.deepEqual([...arrive()], [1, 2], 'os do capítulo 1 ficam no histórico');
  const text = JSON.stringify(snapshot());
  applySave(null);
  applySave(parseSave(text));
  cases().advanceCases(now, () => 0);
  assert.deepEqual(milestones(), []);
  useGameStore.setState({ chapter: CASE_TIERS[3].chapter });
  assert.deepEqual([...arrive()], [1, 2, 3]);
});

test('o primeiro caso chega logo depois do primeiro chamado, sem pedir reputação, e a pista dele é garantida', () => {
  cases().advanceCases(NOW, () => 0.99);
  assert.equal(cases().records.length, 0);
  useGameStore.setState({ calls: CASE_RULES.minCalls, reputation: 0 });
  cases().advanceCases(NOW, () => 0);
  assert.deepEqual([cases().records.map((r) => r.id), cases().clueDue], [[CASES[0].id], true]);
  cases().advanceCases(NOW + paceOf(1).caseInterval * MIN - 1, () => 0);
  assert.equal(cases().records.length, 1);
  cases().advanceCases(NOW + paceOf(1).caseInterval * MIN, () => 0);
  assert.equal(cases().records.length, 2);
});

test('só o capítulo 1 corre mais', () => {
  const [first, ...others] = CHAPTER_IDS.map(paceOf);
  for (const pace of others) for (const key of ['caseInterval', 'caseRepeat', 'quiet'] as const) assert.ok(first[key] < pace[key], key);
  const closed = () => { cases().receiveCase(CASES[0].id, NOW); cases().rejectCase(CASES[0].id, NOW); };
  closed();
  const rest = CASES.filter((c) => c.chapter === 1).slice(1);
  rest.forEach((c) => cases().receiveCase(c.id, NOW));
  assert.equal(nextCase(cases().records, 1, NOW + first.caseRepeat * MIN - 1, () => 0), undefined);
  assert.equal(nextCase(cases().records, 1, NOW + first.caseRepeat * MIN, () => 0)!.id, CASES[0].id);
});

test('Tier 1 é simples; todo tier tem mais de um caso', () => {
  for (const tier of [1, 2, 3]) assert.ok(CASES.filter((c) => c.tier === tier).length > 1);
  for (const c of CASES.filter((c) => c.tier === 1)) assert.ok(c.steps.length <= 2 && c.steps.every((s) => !s.difficulty && !s.requiredRoom), c.id);
});

test('sem casos inéditos, o encerrado há mais tempo volta mais difícil e pagando mais', () => {
  useGameStore.setState({ calls: 1, chapter: CASE_TIERS[2].chapter });
  const step = CHAPTERS[2].stepMinutes * MIN;
  const wait = paceOf(CASE_TIERS[2].chapter).caseRepeat * MIN;
  // Todos os outros recusados um minuto depois: não sobra inédito, e a volta deles ainda não venceu.
  const others = CASES.filter((c) => c.tier <= 2 && c.id !== 'stolen_cars');
  others.forEach((c) => { cases().receiveCase(c.id, NOW); cases().rejectCase(c.id, NOW + step + MIN); });
  accept('stolen_cars');
  useCaseStore.setState({ records: cases().records.map((r) => (r.id === 'stolen_cars' ? { ...r, step: 1 } : r)) });
  const base = caseOf(record('stolen_cars'));
  assert.ok(cases().startStep('stolen_cars', ['ana_prado', 'beto_lima'], 'vehicle_1', NOW).ok);
  // Termina exatamente em `step`, seja qual for a força da equipe.
  useCaseStore.setState({ records: cases().records.map((r) => (r.running ? { ...r, running: { ...r.running, endsAt: NOW + step } } : r)) });
  cases().advanceCases(NOW + step, () => 0);
  assert.equal(record('stolen_cars').status, 'completed');
  cases().advanceCases(NOW + step + wait - 1, () => 0);
  assert.equal(record('stolen_cars').status, 'completed', 'ainda não deu o tempo');
  cases().advanceCases(NOW + step + wait, () => 0);
  assert.deepEqual([record('stolen_cars').status, record('stolen_cars').round, cases().records.length], ['new', 1, others.length + 1]);
  const again = caseOf(record('stolen_cars'));
  assert.ok(again.steps[1].difficulty! > base.steps[1].difficulty! && again.reward.money > base.reward.money);
  assert.equal(again.reward.reputation, base.reward.reputation, 'a reputação é a do capítulo, sem crescer na repetição');
  assert.equal(again.title, base.title, 'o nome não muda');
  assert.deepEqual(again.steps[1].clues, caseConfig('stolen_cars').otherEnding, 'o final é outro');
  assert.equal(cases().receiveCase('stolen_cars', NOW).ok, false, 'em aberto não duplica');
  cases().rejectCase('stolen_cars', NOW + 60 * MIN);
  assert.ok(cases().receiveCase('stolen_cars', NOW + 61 * MIN).ok);
  assert.equal(record('stolen_cars').round, 1, 'recusar não conta como resolvido');
});

test('prêmios em dinheiro acompanham a renda da delegacia', () => {
  cases().receiveCase('missing_bikes', NOW);
  const before = view('missing_bikes').reward;
  useGameStore.setState({ receptionLevel: 20 });
  const after = view('missing_bikes').reward;
  assert.ok(after.money > before.money * 1.5);
  assert.equal(after.reputation, before.reputation);
});

test('capítulo define o tempo da etapa e a reputação do caso', () => {
  accept('night_graffiti');
  const { steps } = caseOf(record('night_graffiti'));
  const found = CHAPTER_IDS.map((chapter) => {
    useGameStore.setState({ chapter });
    return [stepMinutes(steps[1], [], null), caseOf(record('night_graffiti')).reward.reputation];
  });
  assert.deepEqual(found, CHAPTER_IDS.map((c) => [CHAPTERS[c].stepMinutes, 2 * CHAPTERS[c].stepReputation]));
});

test('equipe forte resolve mais rápido: dobro da força, metade do tempo, dentro dos limites', () => {
  accept('stolen_cars');
  const [both, raid] = caseOf(record('stolen_cars')).steps;
  const look = { ...both, officers: 1 };
  const at = (needed: number) => stepMinutes({ ...raid, difficulty: needed }, ['ana_prado', 'beto_lima'], null) / CHAPTERS[1].stepMinutes;
  // Ana (10) e Beto (11), da área: (10 + 11) × 1,25 = 26,25.
  assert.deepEqual([26.25, 21, 26.25 / 2, 1, 1000].map((n) => Number(at(n).toFixed(9))), [1, 0.8, 0.5, 0.5, 1.5]);
  assert.ok(stepMinutes(look, ['ana_prado'], null) > CHAPTERS[1].stepMinutes, 'fora da área, investiga devagar');
  useStaffStore.getState().recruit('karen_dutra');
  assert.ok(stepMinutes(look, ['karen_dutra'], null) < CHAPTERS[1].stepMinutes, 'investigadora, rápido');
});

test('em todos os casos, toda etapa que não é a última termina com um gancho', () => {
  for (const c of CASES) assert.deepEqual(c.steps.map((s) => !!s.hook), c.steps.map((_, i) => i < c.steps.length - 1), c.id);
});

test('50 casos: cada capítulo tem os seus, pagando a média dele, com dois finais e, em metade, alguém da quadrilha', () => {
  assert.equal(new Set(CASES.map((c) => c.id)).size, 50);
  assert.deepEqual(CHAPTER_IDS.map((ch) => CASES.filter((c) => c.chapter === ch).length), [6, 7, 8, 9, 10, 10]);
  for (const ch of CHAPTER_IDS) {
    const list = CASES.filter((c) => c.chapter === ch);
    const mean = (f: (c: typeof list[number]) => number) => list.reduce((sum, c) => sum + f(c), 0) / list.length;
    const near = (value: number, target: number, what: string) => assert.ok(Math.abs(value / target - 1) < 0.05, `capítulo ${ch}, ${what}: ${value} para ${target}`);
    near(mean((c) => c.reward.money), CHAPTERS[ch].casePay.money, 'dinheiro');
    near(mean((c) => c.reward.xp), CHAPTERS[ch].casePay.xp, 'XP');
    const names = WANTED.filter((w) => w.chapter === ch).map((w) => w.alias.replace(/^O /, ''));
    const linked = list.filter((c) => names.some((n) => JSON.stringify(c.steps).includes(n)));
    assert.ok(linked.length >= list.length / 2, `capítulo ${ch}: ${linked.length} citam a quadrilha`);
  }
  for (const c of CASES) {
    assert.equal(c.tier, CHAPTERS[c.chapter].tier, c.id);
    assert.ok(Object.hasOwn(CASE_ICON, c.id), `sem figura: ${c.id}`);
    assert.ok(c.steps.every((s) => s.clues.length > 0) && c.otherEnding.length > 0, c.id);
    assert.notDeepEqual(c.otherEnding, c.steps.at(-1)!.clues, c.id);
    assert.equal(!!c.steps.at(-1)!.difficulty, c.chapter > 1, `${c.id}: a escolha vale do capítulo 2 em diante`);
  }
});

test('chegam primeiro os casos do capítulo; um antigo só de vez em quando, valendo como os de agora', () => {
  const home = () => 0;
  const old = () => 1 - CASE_RULES.oldShare;
  assert.equal(nextCase([], 5, NOW, home)!.chapter, 5);
  assert.equal(nextCase([], 5, NOW, old)!.id, CASES[0].id);
  assert.equal(nextCase([], 1, NOW, old)!.chapter, 1, 'no capítulo 1 não há antigos');
  CASES.filter((c) => c.chapter === 3).forEach((c) => cases().receiveCase(c.id, NOW));
  assert.ok(nextCase(cases().records, 3, NOW, home)!.chapter < 3, 'todos os do capítulo em aberto: vem um antigo');
  cases().rejectCase('port_network', NOW);
  assert.ok(nextCase(cases().records, 3, NOW, home)!.chapter < 3);
  assert.equal(nextCase(cases().records, 3, NOW + paceOf(3).caseRepeat * MIN, home)!.id, 'port_network');
  const at = (chapter: 2 | 5) => { useGameStore.setState({ chapter }); return caseOf({ id: 'stolen_cars', round: 0 }); };
  const [then, now] = [at(2), at(5)];
  const share = caseConfig('stolen_cars').reward.money / CHAPTERS[2].casePay.money;
  assert.equal(then.reward.money, Math.round(CASE_RULES.payMinutes * incomePerMinute() * share));
  assert.equal(now.reward.money, then.reward.money, 'o dinheiro acompanha a renda, não o capítulo');
  assert.ok(now.steps[1].difficulty! > then.steps[1].difficulty! * 3);
});

test('jeito de agir: só na última etapa; troca chance por dinheiro, não muda a reputação e fica no save', () => {
  accept('stolen_cars');
  assert.equal(cases().chooseApproach('stolen_cars', 'calm').ok, false, 'ainda na investigação');
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, step: 1 })) });
  assert.ok(asksApproach(record('stolen_cars')));
  const TEAM = ['ana_prado', 'beto_lima'];
  const now = () => { const c = caseOf(record('stolen_cars')); return { ...c.reward, chance: successChance(c.steps[1], c.tier, TEAM, 'vehicle_1') }; };
  const plain = now();
  for (const id of ['calm', 'bold'] as const) {
    assert.ok(cases().chooseApproach('stolen_cars', id).ok);
    assert.ok(Math.abs(now().chance - plain.chance - APPROACHES[id].chance) < 1e-9);
    assert.ok(Math.abs(now().money - plain.money * APPROACHES[id].money) <= 1);
    assert.deepEqual([now().reputation, now().xp], [plain.reputation, plain.xp]);
  }
  const text = JSON.stringify(snapshot());
  applySave(null);
  applySave(parseSave(text));
  assert.equal(record('stolen_cars').approach, 'bold');
  const money = useGameStore.getState().money;
  assert.ok(cases().startStep('stolen_cars', TEAM, 'vehicle_1', NOW).ok);
  assert.equal(cases().chooseApproach('stolen_cars', 'calm').ok, false, 'a equipe já saiu');
  cases().advanceCases(NOW + 10 * MIN, () => 0);
  assert.ok(Math.abs(useGameStore.getState().money - money - plain.money * APPROACHES.bold.money) <= 1);
  accept('night_graffiti');
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, step: 1 })) });
  assert.equal(asksApproach(record('night_graffiti')), false, 'caso simples não pede escolha');
});
