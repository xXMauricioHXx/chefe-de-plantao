// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/config/cases.ts';
import { CHAPTERS } from '../src/config/chapters.ts';
import { WANTED } from '../src/config/wanted.ts';
import { CALLS } from '../src/config/calls.ts';
import { chiefLevel, reputationForChief } from '../src/config/economy.ts';
import { HIRING } from '../src/config/staff.ts';
import { FIT_RULES, fitOf, TASK_KINDS, TASKS } from '../src/config/taskFit.ts';
import { stepMinutes, stepRisk, successChance, useCaseStore } from '../src/store/caseStore.ts';
import { useDispatchStore } from '../src/store/dispatchStore.ts';
import { useFleetStore } from '../src/store/fleetStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { rewardFactor, teamRisk } from '../src/store/team.ts';
import { applySave } from '../src/systems/persistence.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const [PATROL, CLERK, DETECTIVE] = ['ana_prado', 'hugo_sales', 'leo_barreto'];
const status = (id: string) => useStaffStore.getState().members[id].status;
const step = (id: string, n: number) => CASES.find((c) => c.id === id)!.steps[n];
const sequence = (...rolls: number[]) => () => rolls.shift() ?? 0.99;
/** Chefe experiente o bastante para a rua ficar perigosa. */
const experienced = () => useGameStore.setState({ reputation: reputationForChief(FIT_RULES.safeUntilChief) });

beforeEach(() => {
  applySave(null);
  [CLERK, DETECTIVE].forEach((id) => useStaffStore.getState().recruit(id));
  useDispatchStore.setState({ nextCallAt: Infinity });
});

test('toda profissão tem uma tarefa ideal, e quem está fora da área nunca corre menos risco', () => {
  for (const p of ['patrol', 'investigation', 'tactical', 'support'] as const) assert.ok(TASK_KINDS.some((t) => fitOf(p, t) === 'ideal'), p);
  for (const { injury, name } of Object.values(TASKS)) if (injury) assert.ok(injury.wrong > injury.ideal, name);
});

test('investigador é melhor em interrogatório e investigação; patrulheiro, em operação', () => {
  const [ask, look, raid] = [step('forged_bills', 1), step('forged_bills', 0), step('stolen_cars', 1)];
  const strength = (id: string, s: typeof ask) => successChance({ ...s, difficulty: 1000 }, 1, [id], null);
  // A 5% mínimos os dois empatam: a dificuldade de verdade mostra a diferença.
  assert.equal(strength(PATROL, ask), 0.05);
  assert.ok(successChance(ask, 2, [DETECTIVE], null) > 2 * successChance(ask, 2, [PATROL], null));
  assert.ok(stepMinutes(look, [DETECTIVE], null) < stepMinutes(look, [PATROL], null));
  assert.ok(stepRisk(ask, 2, [DETECTIVE], null) < stepRisk(ask, 2, [PATROL], null));
  assert.ok(stepRisk(raid, 2, [PATROL], null) < stepRisk(raid, 2, [DETECTIVE], null));
});

test('investigação e casos de Tier 1 não ferem ninguém', () => {
  for (const c of CASES) for (const s of c.steps) if (s.kind === 'investigation' || (c.tier === 1)) assert.equal(stepRisk(s, c.tier, [CLERK, PATROL], null), 0, s.id);
});

test('dá para contratar investigadores antes de os casos de Tier 2 chegarem', () => {
  // O mínimo do capítulo 1: as três capturas e um caso de duas etapas para cada pista.
  const gang = WANTED.filter((w) => w.chapter === 1);
  const reputation = gang.reduce((sum, w) => sum + w.reward.reputation + w.clues * 2 * CHAPTERS[1].stepReputation, 0);
  assert.ok(chiefLevel(reputation) >= HIRING.rare.chiefLevel);
});

test('operação que dá certo também pode ferir, de leve, e o histórico diz quem', () => {
  const cases = () => useCaseStore.getState();
  cases().receiveCase('stolen_cars', NOW);
  cases().acceptCase('stolen_cars', NOW);
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, step: 1 })) });
  assert.ok(cases().startStep('stolen_cars', [PATROL, CLERK], 'vehicle_1', NOW).ok);
  // Dá certo; a viatura não quebra; 0,3 escapa com 20% de risco e fere com 45%; sem pista.
  cases().advanceCases(NOW + 4 * MIN, sequence(0, 0.99, 0.3, 0.3, 0.5));
  const record = cases().records[0];
  assert.equal(record.status, 'completed');
  assert.deepEqual([status(PATROL), status(CLERK), useStaffStore.getState().members[CLERK].injury], ['idle', 'injured', 'light']);
  assert.match(record.history.at(-1)!.text, /Ferido: Hugo Sales/);
});

test('patrulha: errado rende menos e se machuca mais; o ferido vai para a recuperação e o resto volta', () => {
  assert.equal(teamRisk([CLERK], 'patrol'), 0, 'chefe iniciante: a rua ainda é segura');
  experienced();
  assert.ok(teamRisk([CLERK], 'patrol') > teamRisk([PATROL], 'patrol'));
  assert.equal(rewardFactor([PATROL, CLERK], 'patrol'), 0.875);
  assert.ok(useDispatchStore.getState().startPatrol('vehicle_1', [PATROL, CLERK], NOW, () => 0).ok);
  // Sem pista; Ana escapa; Hugo se fere; a viatura não quebra.
  useDispatchStore.getState().advanceDispatch(NOW + 5 * MIN, sequence(0.99, 0.5, 0, 0.5, 0.99));
  assert.deepEqual([useDispatchStore.getState().patrols.length, status(PATROL), status(CLERK)], [0, 'idle', 'injured']);
  assert.equal(useFleetStore.getState().vehicles[0].status, 'parked');
});

test('só chamado perigoso fere; no apoio comunitário, o Suporte rende mais', () => {
  experienced();
  for (const { task } of Object.values(CALLS)) assert.equal(teamRisk([PATROL], task) > 0, task === 'danger_call');
  assert.ok(rewardFactor([CLERK], 'community') > rewardFactor([PATROL], 'community'));
  assert.equal(rewardFactor([], 'call'), 1);
});
