// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/config/cases.ts';
import { EQUIPMENT, EQUIPMENT_IDS, equipmentIn, type EquipmentId, type EquipmentLevel } from '../src/config/equipment.ts';
import type { SupportRoomId } from '../src/config/rooms.ts';
import { FIT_RULES } from '../src/config/taskFit.ts';
import { stepMinutes, successChance, useCaseStore } from '../src/store/caseStore.ts';
import { callMinutes, useDispatchStore } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { equipmentLevel, useMapStore } from '../src/store/mapStore.ts';
import { energyUse, staffProgress, useStaffStore } from '../src/store/staffStore.ts';
import { demolishRoom, nextUpgrade, refundOf, upgradeEquipment } from '../src/systems/construction.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const TEAM = ['ana_prado', 'beto_lima', 'carla_nunes', 'davi_rocha'];
const staff = () => useStaffStore.getState();
const member = (id: string) => staff().members[id];
const left = (id: string) => (member(id).busyUntil! - NOW) / MIN;
const build = (room: SupportRoomId, levels: Partial<Record<EquipmentId, EquipmentLevel>> = {}) =>
  useMapStore.getState().setSlot('slot_1', { owned: true, room, readyAt: null, levels });

beforeEach(() => applySave(null));

test('cada sala operacional tem os equipamentos do GDD, e todo nível melhora', () => {
  assert.deepEqual((['kitchen', 'gym', 'armory', 'infirmary'] as const).map((r) => equipmentIn(r).length), [3, 3, 4, 3]);
  for (const id of EQUIPMENT_IDS) {
    const { values: [a, b, c], costs, effect } = EQUIPMENT[id];
    assert.ok((a < b && b < c) || (a > b && b > c), id);
    assert.ok(costs[0] < costs[1] && effect(a) !== effect(b), id);
  }
});

test('melhorar cobra, sobe um nível, para no 3 e soma no reembolso', () => {
  assert.equal(upgradeEquipment('coffee').ok, false, 'sem Cozinha');
  build('kitchen');
  useGameStore.setState({ money: 599 });
  assert.equal(upgradeEquipment('coffee').ok, false);
  useGameStore.setState({ money: 2400 });
  assert.ok(upgradeEquipment('coffee').ok && upgradeEquipment('coffee').ok);
  assert.deepEqual([useGameStore.getState().money, equipmentLevel('coffee'), equipmentLevel('tables'), nextUpgrade('coffee')], [0, 3, 1, null]);
  assert.equal(upgradeEquipment('coffee').ok, false);
  assert.equal(refundOf('kitchen', { coffee: 3 }), (1000 + 2400) / 2);
  assert.ok(demolishRoom('slot_1').ok);
  assert.equal(useGameStore.getState().money, 1700);
  build('kitchen');
  assert.equal(equipmentLevel('coffee'), 1, 'a sala nova começa do zero');
});

test('armas e coletes não passam do nível da pesquisa', () => {
  build('armory');
  useGameStore.setState({ money: 99_999 });
  assert.match(nextUpgrade('vests')!.blockedBy!, /Pesquisa de equipamentos no nível 2/);
  assert.equal(upgradeEquipment('vests').ok, false);
  assert.ok(upgradeEquipment('ammo_safe').ok, 'munição não depende da pesquisa');
  assert.ok(upgradeEquipment('research').ok && upgradeEquipment('vests').ok);
  assert.equal(upgradeEquipment('vests').ok, false);
});

test('Cozinha: sem cadeira a pausa é lenta; quando vaga uma, o próximo senta', () => {
  staff().tire(TEAM, 50);
  build('kitchen');
  TEAM.slice(0, 3).forEach((id) => staff().rest(id, NOW));
  assert.deepEqual(TEAM.slice(0, 3).map((id) => [member(id).assisted, left(id)]), [[true, 5], [true, 5], [false, 10]]);
  staff().advanceStaff(NOW + 5 * MIN);
  assert.deepEqual([member('ana_prado').status, member('carla_nunes').assisted, left('carla_nunes')], ['idle', true, 7.5]);
});

test('horas com o jogo fechado seguem a mesma fila que o jogo aberto', () => {
  const run = (times: number[]) => {
    applySave(null);
    build('infirmary');
    TEAM.forEach((id, i) => staff().injure(id, NOW + i, 'light'));
    const seen: string[] = [];
    for (const t of times) {
      staff().advanceStaff(NOW + t * MIN);
      TEAM.forEach((id) => { if (member(id).status === 'idle' && !seen.includes(id)) seen.push(id); });
    }
    return JSON.stringify([seen.length, staff().members]);
  };
  assert.equal(run([600]), run(Array.from({ length: 6000 }, (_, i) => (i + 1) / 10)));
});

test('energia: raridade e estrelas gastam menos; o café reduz para todos', () => {
  const use = (id: string) => energyUse(member(id), 20);
  assert.deepEqual(['ana_prado', 'karen_dutra', 'silvia_torres', 'yara_trovao'].map(use), [20, 18, 16, 14]);
  assert.equal(energyUse({ ...member('ana_prado'), stars: 5 }, 100), 88);
  build('kitchen', { coffee: 3 });
  assert.equal(use('ana_prado'), 15);
});

test('pausa na Cozinha acelera só a tarefa seguinte', () => {
  staff().tire(['ana_prado'], 50);
  build('kitchen', { pantry: 2 });
  staff().rest('ana_prado', NOW);
  staff().advanceStaff(NOW + 5 * MIN);
  assert.equal(callMinutes('shoplifting', 'vehicle_1', ['ana_prado']), 2 * 0.9);
  assert.equal(callMinutes('disturbance', 'vehicle_1', ['ana_prado', 'beto_lima']), 2 * 0.95, 'média da equipe');
  useDispatchStore.setState({ calls: [{ id: 'c', type: 'shoplifting', status: 'open', endsAt: NOW + MIN, vehicleId: null, officerIds: [] }] });
  assert.ok(useDispatchStore.getState().dispatchCall('c', 'vehicle_1', ['ana_prado'], NOW).ok);
  useDispatchStore.getState().advanceDispatch(NOW + 2 * MIN, () => 0.9);
  assert.equal(member('ana_prado').boost, 0);
});

test('Academia: tempo, ganho, passiva Atlético e limite da raridade', () => {
  build('gym', { punching_bag: 2, weights: 3 });
  staff().recruit('nilo_serra');
  ['ana_prado', 'nilo_serra'].forEach((id) => assert.ok(staff().train(id, NOW).ok));
  assert.deepEqual([left('ana_prado'), member('ana_prado').status], [1, 'training']);
  assert.equal(staff().assign(['ana_prado'], 'on_call', 0).ok, false);
  assert.equal(demolishRoom('slot_1').ok, false, 'sala em uso');
  staff().advanceStaff(NOW + MIN);
  assert.equal(member('ana_prado').trainedStrength, 1.5);
  assert.ok(Math.abs(member('nilo_serra').trainedStrength - 1.65) < 1e-9);
  useStaffStore.setState((s) => ({ members: { ...s.members, ana_prado: { ...s.members.ana_prado, trainedStrength: 4.5 } } }));
  assert.ok(staff().train('ana_prado', NOW).ok);
  staff().advanceStaff(NOW + MIN);
  assert.equal(member('ana_prado').trainedStrength, 5);
  assert.equal(staff().train('ana_prado', NOW).ok, false);
});

test('Arsenal e esteiras mudam a operação, e só ela', () => {
  const [stakeout] = CASES[0].steps;
  const [evidence, questioning] = CASES.find((c) => c.id === 'forged_bills')!.steps;
  const weak = { ...stakeout, difficulty: 100 };
  const chance = () => successChance(weak, 1, ['ana_prado', 'beto_lima'], 'vehicle_1');
  const before = [chance(), successChance(questioning, 2, ['ana_prado'], null)];
  build('armory', { workbench: 3, research: 3 });
  assert.ok(Math.abs(chance() - before[0] - 0.18) < 1e-9);
  assert.equal(successChance(questioning, 2, ['ana_prado'], null), before[1]);
  build('gym', { treadmill: 2 });
  assert.equal(stepMinutes(stakeout, ['ana_prado', 'beto_lima'], 'vehicle_1'), 3 * 0.9);
  assert.equal(stepMinutes(evidence, ['ana_prado'], null), 4 * FIT_RULES.investigationTime.wrong);
});

test('falha crítica fere com gravidade; os cofres reduzem a chance dela', () => {
  const fail = (critical: number) => {
    applySave(null);
    return (levels?: Partial<Record<EquipmentId, EquipmentLevel>>) => {
      if (levels) build('armory', levels);
      useCaseStore.getState().receiveCase('stolen_cars', NOW);
      useCaseStore.getState().acceptCase('stolen_cars', NOW);
      useCaseStore.setState((s) => ({ records: s.records.map((r) => ({ ...r, step: 1 })) }));
      useCaseStore.getState().startStep('stolen_cars', ['ana_prado', 'beto_lima'], 'vehicle_1', NOW);
      const rolls = [0.99, 0.99, critical, 0, 0.9, 0.9, 0.9];
      useCaseStore.getState().advanceCases(NOW + 4 * MIN, () => rolls.shift()!);
      return member('ana_prado').injury;
    };
  };
  assert.deepEqual([fail(0.35)(), fail(0.45)(), fail(0.35)({}), fail(0.05)({ ammo_safe: 3 })], ['severe', 'light', 'light', 'severe']);
});

test('Enfermaria: leito, remédio, diagnóstico só no leve, Resiliente e sala pronta depois', () => {
  staff().recruit('leo_barreto');
  staff().injure('ana_prado', NOW, 'severe');
  staff().injure('beto_lima', NOW, 'light');
  staff().injure('leo_barreto', NOW, 'light');
  assert.deepEqual([left('ana_prado'), left('beto_lima'), left('leo_barreto')], [30, 15, 13.5]);
  build('infirmary', { beds: 3, medicine: 2, diagnosis: 2 });
  staff().advanceStaff(NOW);
  assert.deepEqual([left('ana_prado'), left('beto_lima'), left('leo_barreto')], [15, 6, 5.4]);
  assert.equal(staff().train('ana_prado', NOW).ok, false);
});

test('barra de recuperação vai de 0 a 1 e não volta quando o ferido ganha um leito', () => {
  staff().injure('ana_prado', NOW, 'severe');
  const progress = (minutes: number) => Number(staffProgress(member('ana_prado'), NOW + minutes * MIN).toFixed(3));
  assert.deepEqual([progress(0), progress(15), progress(30), progress(99)], [0, 0.5, 1, 1]);
  build('infirmary');
  staff().advanceStaff(NOW + 15 * MIN);
  assert.equal(member('ana_prado').assisted, true);
  assert.equal(progress(15), 0.5);
  assert.equal(staffProgress(member('beto_lima'), NOW), 0, 'quem não está ferido');
});

test('barra da pausa e do treino vai de 0 a 1 no tempo da sala', () => {
  build('kitchen');
  staff().tire(['ana_prado'], 50);
  assert.ok(staff().rest('ana_prado', NOW).ok);
  const progress = (minutes: number) => Number(staffProgress(member('ana_prado'), NOW + minutes * MIN).toFixed(3));
  assert.deepEqual([progress(0), progress(2.5), progress(5)], [0, 0.5, 1], 'à mesa: 5 min');
  build('gym', { weights: 2 });
  assert.ok(staff().train('beto_lima', NOW).ok);
  assert.equal(staffProgress(member('beto_lima'), NOW + MIN), 0.5, 'nível 2: sessão de 2 min');
});

test('save guarda níveis e sessões; nível inválido e save anterior são aceitos', () => {
  build('infirmary', { beds: 2 });
  staff().injure('ana_prado', NOW, 'severe');
  const before = snapshot();
  applySave(null);
  applySave(parseSave(JSON.stringify(before)));
  assert.deepEqual(snapshot(), before);
  const raw = JSON.parse(JSON.stringify(before));
  raw.slots.slot_1.levels = { beds: 9, medicine: 3, coffee: 2 };
  for (const key of ['assisted', 'boost', 'injury']) delete raw.staff.members.ana_prado[key];
  const save = parseSave(JSON.stringify(raw))!;
  assert.deepEqual(save.slots.slot_1!.levels, { medicine: 3 });
  const { status, assisted, boost, injury } = save.staff!.members.ana_prado;
  assert.deepEqual([status, assisted, boost, injury], ['injured', false, 0, 'light']);
});
