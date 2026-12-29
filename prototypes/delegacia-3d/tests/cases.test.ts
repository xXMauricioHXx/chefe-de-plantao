// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_IDS, CHAPTERS } from '../src/config/chapters.ts';
import { CASE_RULES, CASE_TIERS, CASES } from '../src/config/cases.ts';
import { activeCases, caseOf, closedCases, computerView, newCases, stepMinutes, useCaseStore } from '../src/store/caseStore.ts';
import { useFleetStore } from '../src/store/fleetStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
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
  assert.match(useNoticeStore.getState().notices.at(-1)!.text, /Escolha a equipe para a próxima: Interrogar/);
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
      cases().advanceCases(now += CASE_RULES.intervalMinutes * MIN, () => 0);
      newCases(cases().records).forEach((r) => cases().rejectCase(r.id, now));
    }
    return new Set(cases().records.map((r) => CASES.find((c) => c.id === r.id)!.tier).sort());
  };
  const milestones = () => titles().filter((t) => t.includes('liberados!'));
  useGameStore.setState({ reputation: 1e6, chapter: 1 });
  assert.deepEqual([...arrive()], [1]);
  assert.deepEqual(milestones(), []);
  useNoticeStore.getState().clearNotices();
  useGameStore.setState({ chapter: CASE_TIERS[2].chapter });
  cases().advanceCases(now, () => 0);
  assert.deepEqual(milestones(), ['Casos intermediários liberados!']);
  assert.deepEqual([...arrive()], [1, 2]);
  const text = JSON.stringify(snapshot());
  applySave(null);
  applySave(parseSave(text));
  cases().advanceCases(now, () => 0);
  assert.deepEqual(milestones(), []);
  useGameStore.setState({ chapter: CASE_TIERS[3].chapter });
  assert.deepEqual([...arrive()], [1, 2, 3]);
});

test('Tier 1 é simples; todo tier tem mais de um caso', () => {
  for (const tier of [1, 2, 3]) assert.ok(CASES.filter((c) => c.tier === tier).length > 1);
  for (const c of CASES.filter((c) => c.tier === 1)) assert.ok(c.steps.length <= 2 && c.steps.every((s) => !s.difficulty && !s.requiredRoom), c.id);
});

test('sem casos inéditos, o encerrado há mais tempo volta mais difícil e pagando mais', () => {
  useGameStore.setState({ reputation: 500, chapter: CASE_TIERS[2].chapter });
  const step = CHAPTERS[2].stepMinutes * MIN;
  const wait = CASE_RULES.repeatMinutes * MIN;
  // Todos os outros recusados um minuto depois: não sobra inédito, e a volta deles ainda não venceu.
  const others = CASES.filter((c) => c.tier <= 2 && c.id !== 'stolen_cars');
  others.forEach((c) => { cases().receiveCase(c.id, NOW); cases().rejectCase(c.id, NOW + step + MIN); });
  accept('stolen_cars');
  useCaseStore.setState({ records: cases().records.map((r) => (r.id === 'stolen_cars' ? { ...r, step: 1 } : r)) });
  const base = caseOf(record('stolen_cars'));
  assert.ok(cases().startStep('stolen_cars', ['ana_prado', 'beto_lima'], 'vehicle_1', NOW).ok);
  cases().advanceCases(NOW + step, () => 0);
  assert.equal(record('stolen_cars').status, 'completed');
  cases().advanceCases(NOW + step + wait - 1, () => 0);
  assert.equal(record('stolen_cars').status, 'completed', 'ainda não deu o tempo');
  cases().advanceCases(NOW + step + wait, () => 0);
  assert.deepEqual([record('stolen_cars').status, record('stolen_cars').round, cases().records.length], ['new', 1, others.length + 1]);
  const again = caseOf(record('stolen_cars'));
  assert.ok(again.steps[1].difficulty! > base.steps[1].difficulty! && again.reward.money > base.reward.money);
  assert.equal(again.reward.reputation, base.reward.reputation, 'a reputação é a do capítulo, sem crescer na repetição');
  assert.match(again.title, /2ª vez/);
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
  assert.ok(after.money > before.money * 3);
  assert.equal(after.reputation, before.reputation);
});

test('capítulo define o tempo da etapa e a reputação do caso', () => {
  accept('night_graffiti');
  const { steps } = caseOf(record('night_graffiti'));
  const found = CHAPTER_IDS.map((chapter) => {
    useGameStore.setState({ chapter });
    return [stepMinutes(steps[1], ['ana_prado'], null), caseOf(record('night_graffiti')).reward.reputation];
  });
  assert.deepEqual(found, CHAPTER_IDS.map((c) => [CHAPTERS[c].stepMinutes, 2 * CHAPTERS[c].stepReputation]));
});
