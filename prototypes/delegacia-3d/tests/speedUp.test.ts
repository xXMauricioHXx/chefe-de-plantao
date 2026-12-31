// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { moneyScale } from '../src/config/economy.ts';
import { gemsToFinish } from '../src/config/monetization.ts';
import { SUPPORT_ROOMS } from '../src/config/rooms.ts';
import { WANTED } from '../src/config/wanted.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { useDispatchStore } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useRewardStore } from '../src/store/rewardStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { useWantedStore } from '../src/store/wantedStore.ts';
import { refundOf } from '../src/systems/construction.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';
import { finishCallWithGems, finishOperationWithGems, finishStaffWithGems, finishStepWithGems } from '../src/systems/speedUp.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const TEAM = ['ana_prado', 'beto_lima'];
const gems = () => useGameStore.getState().gems;
const cases = () => useCaseStore.getState();
const wanted = () => useWantedStore.getState();
const steal = () => {
  cases().receiveCase('stolen_cars', NOW);
  cases().acceptCase('stolen_cars', NOW);
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, step: 1 })) });
  assert.ok(cases().startStep('stolen_cars', TEAM, 'vehicle_1', NOW).ok);
  return gemsToFinish(cases().records[0].running!.endsAt, NOW);
};

beforeEach(() => { applySave(null); useGameStore.setState({ gems: 1000 }); });

test('preço em gemas: a espera longa tem desconto, e nunca é de graça', () => {
  assert.deepEqual([10, 45, 75, 480].map((m) => gemsToFinish(NOW + m * MIN, NOW)), [13, 42, 63, 279]);
  assert.deepEqual([gemsToFinish(NOW + 1, NOW), gemsToFinish(NOW - MIN, NOW)], [1, 1]);
});

test('caso: gemas mostram o resultado na hora; se der certo, ficam gastas', () => {
  const price = steal();
  assert.ok(finishStepWithGems('stolen_cars', NOW, () => 0).ok);
  assert.deepEqual([cases().records[0].status, gems()], ['completed', 1000 - price]);
  assert.equal(finishStepWithGems('stolen_cars', NOW).ok, false, 'não cobra de novo');
  assert.equal(gems(), 1000 - price);
});

test('caso: se falhar, as gemas voltam e o texto diz isso; sem gemas, nada muda', () => {
  const price = steal();
  useGameStore.setState({ gems: price - 1 });
  assert.equal(finishStepWithGems('stolen_cars', NOW).ok, false);
  assert.ok(cases().records[0].running, 'segue em curso');
  useGameStore.setState({ gems: price });
  assert.ok(finishStepWithGems('stolen_cars', NOW, () => 0.99).ok);
  assert.deepEqual([cases().records[0].status, gems()], ['failed', price]);
  assert.match(cases().records[0].history.at(-1)!.text, /gemas gastas voltaram/);
});

test('captura: gasta se prender, devolve se escapar', () => {
  const [first] = WANTED;
  for (const [roll, back] of [[0, false], [0.99, true]] as const) {
    applySave(null);
    useGameStore.setState({ gems: 100 });
    wanted().addClues(first.clues);
    assert.ok(wanted().startOperation(first.id, 'vehicle_1', TEAM, NOW).ok);
    assert.ok(finishOperationWithGems(first.id, NOW, () => roll).ok);
    assert.deepEqual([wanted().records[first.id].running, gems() === 100], [null, back]);
    if (back) assert.match(wanted().records[first.id].report!, /gemas gastas voltaram/);
  }
});

test('chamado e policial: a espera acaba na hora, só para quem foi pago', () => {
  useDispatchStore.setState({ nextCallAt: Infinity, calls: [{ id: 'c', type: 'disturbance', status: 'open', endsAt: NOW + MIN, vehicleId: null, officerIds: [] }] });
  assert.equal(finishCallWithGems('c', NOW).ok, false, 'sem equipe na rua não há o que acelerar');
  assert.ok(useDispatchStore.getState().dispatchCall('c', 'vehicle_1', TEAM, NOW).ok);
  assert.ok(finishCallWithGems('c', NOW, () => 0.99).ok);
  assert.deepEqual([useDispatchStore.getState().calls.length, useGameStore.getState().calls], [0, 1]);

  const staff = useStaffStore.getState();
  staff.injure('carla_nunes', NOW, 'severe');
  staff.injure('davi_rocha', NOW, 'severe');
  assert.ok(finishStaffWithGems('carla_nunes', NOW).ok);
  const { members } = useStaffStore.getState();
  assert.deepEqual([members.carla_nunes.status, members.davi_rocha.status], ['idle', 'injured']);
  assert.equal(finishStaffWithGems('carla_nunes', NOW).ok, false);
});

test('gemas pagas ficam no save até a etapa acabar', () => {
  steal();
  useCaseStore.setState({ records: cases().records.map((r) => ({ ...r, running: { ...r.running!, gems: 9 } })) });
  applySave(parseSave(JSON.stringify(snapshot())));
  assert.equal(cases().records[0].running!.gems, 9);
});

test('save de antes dos preços novos: dinheiro encolhe como a renda, o resto fica, e o aviso aparece uma vez', () => {
  const slot = { owned: true, room: 'gym' as const, readyAt: null, paid: 12_000_000 };
  const old = JSON.stringify({ ...snapshot(), version: 6, money: 1_000_000, gems: 30, receptionLevel: 20, offline: { money: 50_000, ms: 1 }, slots: { slot_4: slot },
    wanted: { spareClues: 1, records: { [WANTED[0].id]: { clues: 0, stage: 0, running: null, capturedAt: NOW, report: null }, [WANTED[1].id]: { clues: 9, stage: 0, running: null, capturedAt: null, report: null } } } });
  const save = parseSave(old)!;
  const ratio = moneyScale(20) / 1.12 ** 10;
  assert.deepEqual([save.money, save.offline!.money, save.gems], [Math.round(1_000_000 * ratio), Math.round(50_000 * ratio), 30]);
  assert.equal(refundOf(save.slots.slot_4!), SUPPORT_ROOMS.gym.cost / 2, 'demolir não devolve o preço antigo');
  assert.deepEqual([save.wanted!.records[WANTED[1].id].clues, save.wanted!.spareClues], [WANTED[1].clues, 1 + 9 - WANTED[1].clues]);
  applySave(save);
  assert.equal(useRewardStore.getState().rewards[0].title, 'TUDO MAIS BARATO');
  const again = parseSave(JSON.stringify(snapshot()))!;
  assert.deepEqual([again.money, again.repriced], [save.money, undefined]);
  applySave(again);
  assert.equal(useRewardStore.getState().rewards.length, 0);
  assert.equal(parseSave(JSON.stringify({ ...JSON.parse(old), receptionLevel: 9 }))!.money, 1_000_000, 'até o nível 10 a renda não mudou');
});
