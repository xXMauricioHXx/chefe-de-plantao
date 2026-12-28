// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AD_DAILY_LIMIT } from '../src/config/monetization.ts';
import { WANTED } from '../src/config/wanted.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useMissionStore } from '../src/store/missionStore.ts';
import { useNoticeStore } from '../src/store/noticeStore.ts';
import { useRewardStore, type RewardItem } from '../src/store/rewardStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { useWantedStore } from '../src/store/wantedStore.ts';
import { applySave } from '../src/systems/persistence.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const TEAM = ['ana_prado', 'beto_lima'];
const game = () => useGameStore.getState();
const rewards = () => useRewardStore.getState();
const tokens = () => TEAM.map((id) => useStaffStore.getState().members[id].tokens);
const kinds = () => rewards().rewards[0].items.map((i) => i.kind);
const show = (...items: RewardItem[]) => {
  rewards().showReward({ icon: '', title: '', subtitle: '', notes: '', items });
  return rewards().rewards.at(-1)!.id;
};
const solveCase = () => {
  const cases = useCaseStore.getState();
  cases.receiveCase('missing_bikes', NOW);
  cases.acceptCase('missing_bikes', NOW);
  assert.ok(cases.startStep('missing_bikes', TEAM, 'vehicle_1', NOW).ok);
  cases.advanceCases(NOW + 10 * MIN, () => 0);
};

beforeEach(() => applySave(null));

test('caso concluído já vem pago e lista os ganhos na ordem, sem repetir no aviso', () => {
  useMapStore.getState().setSlot('slot_evidence', { owned: true, room: 'evidence', readyAt: null });
  const { money } = game();
  solveCase();
  assert.deepEqual(kinds(), ['money', 'reputation', 'xp', 'tokens', 'seized', 'clue']);
  const [first] = rewards().rewards[0].items;
  assert.equal(game().money - money, first.kind === 'money' && first.amount);
  assert.deepEqual(tokens(), [3, 3]);
  assert.ok(useNoticeStore.getState().notices.every((n) => !n.title.startsWith('Caso concluído')));
});

test('anúncio dobra dinheiro e fichas uma vez só, sem contar para as missões', () => {
  solveCase();
  const { id, items: [first] } = rewards().rewards[0];
  const before = { money: game().money, reputation: game().reputation, xp: game().xp, earned: game().earned };
  assert.equal(rewards().doubleReward(id, NOW), true);
  assert.equal(rewards().doubleReward(id, NOW), false);
  assert.equal(game().money - before.money, first.kind === 'money' && first.amount);
  assert.deepEqual([game().reputation, game().xp, game().earned], [before.reputation, before.xp, before.earned]);
  assert.deepEqual(tokens(), [6, 6]);
});

test('gemas, coringas e reputação não dobram; sem dinheiro nem fichas, o anúncio não é gasto', () => {
  const only = show({ kind: 'gems', amount: 5 }, { kind: 'wildcards', amount: 2 }, { kind: 'reputation', amount: 9 });
  assert.equal(rewards().doubleReward(only, NOW), false);
  const mixed = show({ kind: 'money', amount: 100 }, { kind: 'gems', amount: 5 });
  const { money, gems } = game();
  for (let i = 0; i < AD_DAILY_LIMIT.extra_reward; i++) assert.equal(rewards().doubleReward(i === 0 ? mixed : show({ kind: 'money', amount: 100 }), NOW), true);
  assert.deepEqual([game().money - money, game().gems - gems], [100 * AD_DAILY_LIMIT.extra_reward, 0]);
  const extra = show({ kind: 'money', amount: 100 });
  assert.equal(rewards().doubleReward(extra, NOW), false, 'limite do dia');
  assert.equal(rewards().doubleReward(extra, NOW + DAY), true, 'no dia seguinte volta');
});

test('missão simples paga sem abrir a tela; missão com fichas e Procurado capturado entram na fila, em ordem, e ganhos zerados ficam de fora', () => {
  useGameStore.setState({ served: 5 });
  const { money } = game();
  useMissionStore.getState().claim(0);
  assert.ok(game().money > money);
  assert.equal(rewards().rewards.length, 0);
  useMissionStore.getState().restoreMissions({ activeMissions: [null, { id: 'calls_2', startedAt: 0 }, null], completed: [], rounds: [0, 0, 0] });
  useGameStore.setState({ calls: 3 });
  useMissionStore.getState().claim(1);
  useWantedStore.getState().addClues(3);
  assert.ok(useWantedStore.getState().startOperation(WANTED[0].id, 'vehicle_1', TEAM, NOW).ok);
  useWantedStore.getState().advanceWanted(NOW + 60 * MIN, () => 0);
  assert.deepEqual(rewards().rewards.map((r) => r.title), ['MISSÃO CUMPRIDA', 'PROCURADO CAPTURADO']);
  assert.deepEqual(kinds(), ['money', 'reputation', 'wildcards']);
  assert.match(rewards().rewards[1].notes, /Capturado por Ana Prado/);
  rewards().dismissReward(rewards().rewards[0].id);
  assert.deepEqual(rewards().rewards.map((r) => r.subtitle), [WANTED[0].alias]);
  applySave(null);
  assert.equal(rewards().rewards.length, 0, 'outro jogo não herda prêmios');
});
