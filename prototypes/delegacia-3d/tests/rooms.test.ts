// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/config/cases.ts';
import { EQUIPMENT, EQUIPMENT_IDS, EQUIPMENT_MAX, equipmentIn, levelEffect, stepEffect, type EquipmentId, type EquipmentLevel } from '../src/config/equipment.ts';
import { SUPPORT_ROOMS, type SupportRoomId } from '../src/config/rooms.ts';
import { stepMinutes, successChance, useCaseStore } from '../src/store/caseStore.ts';
import { callMinutes, useDispatchStore } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { equipmentLevel, equipmentValue, useMapStore } from '../src/store/mapStore.ts';
import { bedMinutes, canTrainMore, energyUse, staffProgress, trainingLimit, useStaffStore } from '../src/store/staffStore.ts';
import { demolishRoom, finishUpgradeWithGems, nextUpgrade, refundOf, runningUpgrade, upgradeEquipment } from '../src/systems/construction.ts';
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
    const { values, costs } = EQUIPMENT[id];
    assert.deepEqual([values.length, costs.length], [EQUIPMENT_MAX, EQUIPMENT_MAX - 1], id);
    for (let level = 2; level <= EQUIPMENT_MAX; level++) {
      assert.notEqual(levelEffect(id, level), levelEffect(id, level - 1), `${id} ${level}`);
      const [first, second] = stepEffect(id, level - 1, level).split(' → ');
      assert.ok(!second.startsWith(`${first} `), `${id} ${level}: ${first} → ${second}`);
      assert.ok(level === 2 || costs[level - 2] > costs[level - 3], id);
    }
    // Sempre para o mesmo lado.
    const up = values[9] > values[0];
    assert.ok(values.every((v, i) => i === 0 || (up ? v >= values[i - 1] : v <= values[i - 1])), id);
  }
});

test('melhorar cobra, sobe um nível, para no máximo e soma no reembolso', () => {
  assert.equal(upgradeEquipment('coffee').ok, false, 'sem Cozinha');
  build('kitchen');
  const { costs } = EQUIPMENT.coffee;
  useGameStore.setState({ money: costs[0] - 1 });
  assert.equal(upgradeEquipment('coffee').ok, false);
  useGameStore.setState({ money: costs[0] + costs[1] });
  assert.ok(upgradeEquipment('coffee').ok && upgradeEquipment('coffee').ok);
  assert.deepEqual([useGameStore.getState().money, equipmentLevel('coffee'), equipmentLevel('tables')], [0, 3, 1]);
  const refund = (SUPPORT_ROOMS.kitchen.cost + costs[0] + costs[1]) / 2;
  assert.equal(refundOf(useMapStore.getState().zones.find((z) => z.id === 'slot_1')!.slot!), refund);
  assert.ok(demolishRoom('slot_1').ok);
  assert.equal(useGameStore.getState().money, refund);
  build('kitchen');
  assert.equal(equipmentLevel('coffee'), 1, 'a sala nova começa do zero');
  build('kitchen', { coffee: EQUIPMENT_MAX });
  assert.deepEqual([nextUpgrade('coffee'), upgradeEquipment('coffee').ok], [null, false]);
});

test('do nível 4 em diante a melhoria leva tempo: o nível atual vale até o fim, e o limite de obras vale para todas', () => {
  build('kitchen', { coffee: 3, pantry: 3, tables: 3 });
  useGameStore.setState({ money: 1e9 });
  assert.ok(upgradeEquipment('coffee', NOW).ok);
  assert.deepEqual([equipmentLevel('coffee'), runningUpgrade('coffee')], [3, { level: 4, readyAt: NOW + 5 * MIN }]);
  assert.equal(upgradeEquipment('coffee', NOW).ok, false, 'uma por vez no mesmo equipamento');
  assert.ok(upgradeEquipment('pantry', NOW + MIN).ok);
  const { money } = useGameStore.getState();
  assert.match((upgradeEquipment('tables', NOW) as { reason: string }).reason, /2 obras/);
  assert.equal(useGameStore.getState().money, money);
  assert.match((demolishRoom('slot_1') as { reason: string }).reason, /melhoria/);
  const save = parseSave(JSON.stringify(snapshot()));
  applySave(null);
  applySave(save);
  useMapStore.getState().finishBuilds(NOW + 5 * MIN);
  assert.deepEqual([equipmentLevel('coffee'), equipmentLevel('pantry'), runningUpgrade('coffee')], [4, 3, null]);
  assert.ok(upgradeEquipment('tables', NOW + 5 * MIN).ok, 'abriu lugar');
  useGameStore.setState({ gems: 1 });
  assert.equal(finishUpgradeWithGems('pantry', NOW + MIN).ok, false);
  useGameStore.setState({ gems: 8 });
  assert.ok(finishUpgradeWithGems('pantry', NOW + MIN).ok);
  assert.deepEqual([useGameStore.getState().gems, equipmentLevel('pantry'), equipmentLevel('tables')], [1, 4, 3]);
  assert.ok(runningUpgrade('tables'), 'a outra continua');
});

test('equipamento de save antigo mantém o efeito, não paga prêmio de missão de novo e devolve o que custou na época', () => {
  build('kitchen', { coffee: 2, tables: 3 });
  const raw = JSON.parse(JSON.stringify(snapshot()));
  raw.version = 4;
  const read = parseSave(JSON.stringify(raw))!;
  assert.deepEqual(read.slots.slot_1!.levels, { coffee: 4, tables: 7 });
  assert.deepEqual([EQUIPMENT.coffee.values[3], EQUIPMENT.tables.values[6]], [0.85, 4]);
  assert.equal(refundOf(read.slots.slot_1!), (1000 + 600 + 800 + 2400) / 2);
  assert.deepEqual(read.missions.completed.filter((id) => /coffee|tables|pantry/.test(id)).sort(), ['coffee_2', 'coffee_3', 'tables_2', 'tables_3', 'tables_nv5']);
  applySave(read);
  assert.deepEqual(parseSave(JSON.stringify(snapshot()))!.slots.slot_1!.levels, { coffee: 4, tables: 7 }, 'converte uma vez só');
});

test('leitos, cadeiras e prateleiras: nos níveis sem lugar novo, melhora outra coisa', () => {
  build('infirmary', { beds: 3 });
  assert.equal(equipmentValue('beds', 0), 1);
  const slow = bedMinutes('severe');
  build('infirmary', { beds: 1 });
  assert.ok(slow < bedMinutes('severe'));
});

test('efeitos do nível 10', () => {
  const top = Object.fromEntries(EQUIPMENT_IDS.map((id) => [id, EQUIPMENT[id].bonus?.values[9] ?? EQUIPMENT[id].values[9]]));
  assert.deepEqual(top, {
    coffee: 0.6, pantry: 0.3, tables: 0.35, punching_bag: 3, weights: 0.5, treadmill: 0.25,
    workbench: 0.225, vests: 0.1, ammo_safe: 0, research: 10, beds: 0.35, medicine: 0.25, diagnosis: 0.55,
    radio_console: 0.15, phone_lines: 0.35, city_map: 0.3, shelves: 0.15, seal_desk: 0.5, evidence_locker: 0.13,
    clue_board: 0.9, profiles: 0.18, detective_desks: 0.33, helicopter: 0.3, spotlight: 0.75,
  });
  assert.deepEqual([EQUIPMENT.punching_bag.values[9], EQUIPMENT.radio_console.values[9]], [3, 0.82]);
});

test('Sacos de pancada nos níveis 8 a 10 aumentam o limite de treino; sem a sala, ninguém perde força', () => {
  const limits = [1, 7, 8, 9, 10].map((level) => { build('gym', { punching_bag: level, weights: 10 }); return trainingLimit('ana_prado'); });
  assert.deepEqual(limits.map((l) => l - limits[0]), [0, 0, 1, 2, 3]);
  const setTrained = (trainedStrength: number) => useStaffStore.setState((s) => ({ members: { ...s.members, ana_prado: { ...s.members.ana_prado, trainedStrength, energy: 100 } } }));
  setTrained(limits[0]);
  assert.ok(canTrainMore(member('ana_prado')) && staff().train('ana_prado', NOW).ok);
  staff().advanceStaff(NOW + MIN);
  assert.equal(member('ana_prado').trainedStrength, limits[4]);
  assert.equal(staff().train('ana_prado', NOW).ok, false);
  build('gym', { punching_bag: 7 });
  assert.equal(canTrainMore(member('ana_prado')), false);
  assert.equal(member('ana_prado').trainedStrength, limits[4]);
});

test('armas e coletes não passam do nível da pesquisa', () => {
  build('armory');
  useGameStore.setState({ money: 1e6 });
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
  build('kitchen', { coffee: 7 });
  assert.equal(use('ana_prado'), 15);
});

test('pausa na Cozinha acelera só a tarefa seguinte', () => {
  const time = { one: callMinutes('shoplifting', 'vehicle_1', ['ana_prado']), two: callMinutes('disturbance', 'vehicle_1', ['ana_prado', 'beto_lima']) };
  staff().tire(['ana_prado'], 50);
  build('kitchen', { pantry: 4 });
  staff().rest('ana_prado', NOW);
  staff().advanceStaff(NOW + 5 * MIN);
  assert.equal(callMinutes('shoplifting', 'vehicle_1', ['ana_prado']), time.one * 0.9);
  assert.equal(callMinutes('disturbance', 'vehicle_1', ['ana_prado', 'beto_lima']), time.two * 0.95, 'média da equipe');
  useDispatchStore.setState({ calls: [{ id: 'c', type: 'shoplifting', status: 'open', endsAt: NOW + MIN, vehicleId: null, officerIds: [] }] });
  assert.ok(useDispatchStore.getState().dispatchCall('c', 'vehicle_1', ['ana_prado'], NOW).ok);
  useDispatchStore.getState().advanceDispatch(NOW + 2 * MIN, () => 0.9);
  assert.equal(member('ana_prado').boost, 0);
});

test('Academia: tempo, ganho, passiva Atlético e limite da raridade', () => {
  build('gym', { punching_bag: 4, weights: 7 });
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
  const time = [stepMinutes(stakeout, ['ana_prado', 'beto_lima'], 'vehicle_1'), stepMinutes(evidence, ['ana_prado'], null)];
  build('armory', { workbench: 7, research: 7 });
  assert.ok(Math.abs(chance() - before[0] - 0.18) < 1e-9);
  assert.equal(successChance(questioning, 2, ['ana_prado'], null), before[1]);
  build('gym', { treadmill: 4 });
  assert.equal(stepMinutes(stakeout, ['ana_prado', 'beto_lima'], 'vehicle_1'), time[0] * 0.9);
  assert.equal(stepMinutes(evidence, ['ana_prado'], null), time[1]);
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
  assert.deepEqual([fail(0.35)(), fail(0.45)(), fail(0.35)({}), fail(0.05)({ ammo_safe: 7 })], ['severe', 'light', 'light', 'severe']);
});

test('Enfermaria: leito, remédio, diagnóstico só no leve, Resiliente e sala pronta depois', () => {
  staff().recruit('leo_barreto');
  staff().injure('ana_prado', NOW, 'severe');
  staff().injure('beto_lima', NOW, 'light');
  staff().injure('leo_barreto', NOW, 'light');
  assert.deepEqual([left('ana_prado'), left('beto_lima'), left('leo_barreto')], [30, 15, 13.5]);
  build('infirmary', { beds: 7, medicine: 4, diagnosis: 4 });
  staff().advanceStaff(NOW);
  const beds = 1 - EQUIPMENT.beds.bonus!.values[6];
  [15, 6, 5.4].forEach((minutes, i) => assert.ok(Math.abs(left(['ana_prado', 'beto_lima', 'leo_barreto'][i]) - minutes * beds) < 1e-3));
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
  build('gym', { weights: 4 });
  assert.ok(staff().train('beto_lima', NOW).ok);
  assert.equal(staffProgress(member('beto_lima'), NOW + MIN), 0.5, 'nível 4: sessão de 2 min');
});

test('save guarda níveis e sessões; nível inválido e save anterior são aceitos', () => {
  build('infirmary', { beds: 2 });
  staff().injure('ana_prado', NOW, 'severe');
  const before = snapshot();
  applySave(null);
  applySave(parseSave(JSON.stringify(before)));
  assert.deepEqual(snapshot(), before);
  const raw = JSON.parse(JSON.stringify(before));
  raw.slots.slot_1.levels = { beds: 11, medicine: 3, coffee: 2 };
  for (const key of ['assisted', 'boost', 'injury']) delete raw.staff.members.ana_prado[key];
  const save = parseSave(JSON.stringify(raw))!;
  assert.deepEqual(save.slots.slot_1!.levels, { medicine: 3 });
  const { status, assisted, boost, injury } = save.staff!.members.ana_prado;
  assert.deepEqual([status, assisted, boost, injury], ['injured', false, 0, 'light']);
});
