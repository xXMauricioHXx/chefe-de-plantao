// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { equipmentMissionId, findMission, MISSION_CATEGORIES, MISSION_GEM_BUDGET, MISSIONS, REPEATABLES, repeatMission } from '../src/config/missions.ts';
import { BED_COSTS } from '../src/config/economy.ts';
import { LAST_CHAPTER } from '../src/config/chapters.ts';
import { EQUIPMENT_IDS, EQUIPMENT_MAX } from '../src/config/equipment.ts';
import { itemsAtLevels } from '../src/config/roomItems.ts';
import { ZONES, type SupportSlotId } from '../src/config/zones.ts';
import { useDispatchStore } from '../src/store/dispatchStore.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { hasRoom, useMapStore } from '../src/store/mapStore.ts';
import { missionStatus, useMissionStore, type ActiveMission } from '../src/store/missionStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { demolishRoom, upgradeEquipment } from '../src/systems/construction.ts';
import { applySave, snapshot } from '../src/systems/persistence.ts';
import { parseSave } from '../src/systems/saveFormat.ts';

const [ECONOMY, POLICING, GROWTH] = [0, 1, 2];
const MIN = 60_000;
const NOW = 1_800_000_000_000;
const game = () => useGameStore.getState();
const map = () => useMapStore.getState();
const staff = () => useStaffStore.getState();
const missions = () => useMissionStore.getState();
const status = (slot: number) =>
  missionStatus(missions().activeMissions[slot], { game: game(), zones: map().zones, members: staff().members });
const ids = () => missions().activeMissions.map((m) => m.id);
/** Põe a missão no espaço dela, começando agora do total dado; o resto da fila anterior vira histórico. */
const at = (id: string, startedAt = 0) => {
  const mission = findMission(id)!;
  const queue = MISSIONS.filter((m) => m.category === mission.category);
  missions().restoreMissions({
    activeMissions: MISSION_CATEGORIES.map((c): ActiveMission | null => (c === mission.category ? { id, startedAt } : null)),
    completed: queue.slice(0, queue.findIndex((m) => m.id === id)).map((m) => m.id), rounds: [0, 0, 0],
  });
};

beforeEach(() => applySave(null));

test('começa com três missões, uma de cada categoria', () => {
  assert.deepEqual(ids(), ['citizens_1', 'detainees_1', 'reception_3']);
  assert.deepEqual(ids().map((id) => findMission(id)!.category), MISSION_CATEGORIES);
});

test('incompleta não paga; completa paga dinheiro e reputação uma vez e só troca o espaço dela', () => {
  const [money, reputation] = [game().money, game().reputation];
  useGameStore.setState({ served: 4 });
  missions().claim(ECONOMY);
  assert.equal(ids()[ECONOMY], 'citizens_1');
  useGameStore.setState({ served: 5 });
  assert.equal(status(ECONOMY).done, true);
  missions().claim(ECONOMY);
  missions().claim(ECONOMY);
  const { reward } = findMission('citizens_1')!;
  assert.deepEqual([game().money - money, game().reputation - reputation, game().gems], [reward.money, reward.reputation, 0]);
  assert.deepEqual(ids(), ['earn_1', 'detainees_1', 'reception_3']);
  assert.deepEqual(missions().completed, ['citizens_1']);
});

test('prêmios opcionais: gemas e fichas coringa', () => {
  at('cells_2_3');
  map().unlockZone('cells');
  missions().claim(GROWTH);
  assert.equal(game().gems, 5);
  at('calls_2');
  useGameStore.setState({ calls: 3 });
  missions().claim(POLICING);
  assert.equal(staff().wildcardTokens, findMission('calls_2')!.reward.wildcards);
});

test('gemas são raras: poucas missões dão, o total cabe no limite e as sem fim não dão', () => {
  const giving = MISSIONS.filter((m) => m.reward.gems);
  assert.ok(giving.length <= MISSIONS.length / 5, `${giving.length} missões dão gemas`);
  assert.ok(giving.reduce((sum, m) => sum + m.reward.gems!, 0) <= MISSION_GEM_BUDGET);
  assert.ok(Object.values(REPEATABLES).flat().every((m) => !m.reward.gems));
});

test('só chamados e patrulhas dão reputação; ids não se repetem e as salas pedidas existem', () => {
  const all = [...MISSIONS, ...MISSION_CATEGORIES.flatMap((c) => REPEATABLES[c].map((r) => repeatMission(c, r, 3)))];
  assert.ok(all.every((m) => m.target > 0 && m.reward.money > 0 && (m.reward.reputation > 0) === ['complete_calls', 'complete_patrols'].includes(m.type)));
  assert.equal(new Set(all.map((m) => m.id)).size, all.length);
  for (const m of all) assert.deepEqual(findMission(m.id), m);
  for (const m of MISSIONS) if (m.type === 'unlock_zone') assert.ok(ZONES.some((z) => z.id === m.zoneId && !z.unlockedByDefault));
  assert.equal(findMission('sauna'), undefined);
  assert.equal(findMission('sauna_r1'), undefined);
});

test('quantidade conta desde o início da missão, não do jogo; prêmio de missão não conta como arrecadação', () => {
  useGameStore.setState({ served: 40 });
  missions().claim(ECONOMY);
  assert.deepEqual([ids()[ECONOMY], status(ECONOMY).progress], ['earn_1', 0]);
  game().earn(300, { x: 0, z: 0 }, 'service');
  game().credit({ money: 5000 });
  assert.equal(status(ECONOMY).progress, 300);
  game().earn(700, { x: 0, z: 0 }, 'service');
  missions().claim(ECONOMY);
  assert.deepEqual([ids()[ECONOMY], status(ECONOMY).progress], ['citizens_2', 0]);
});

test('melhoria ou sala comprada antes da hora já vale quando a missão chega', () => {
  useGameStore.setState({ receptionLevel: 3 });
  map().unlockZone('cells_south');
  assert.equal(status(GROWTH).done, true);
  missions().claim(GROWTH);
  assert.deepEqual([ids()[GROWTH], status(GROWTH).done], ['cells_2_3', false], 'outra sala não vale');
  map().unlockZone('cells');
  assert.equal(status(GROWTH).done, true);
});

test('chamados, patrulhas, contratação, evolução e salas de apoio contam', () => {
  const dispatch = useDispatchStore.getState();
  assert.ok(dispatch.startPatrol('vehicle_1', ['ana_prado', 'beto_lima'], NOW, () => 0.5).ok);
  dispatch.advanceDispatch(NOW, () => 0);
  const [call] = useDispatchStore.getState().calls;
  assert.ok(dispatch.dispatchCall(call.id, 'vehicle_2', ['carla_nunes', 'davi_rocha'], NOW).ok);
  dispatch.advanceDispatch(NOW + 11 * MIN, () => 0.9);
  assert.deepEqual([game().calls, game().patrols], [1, 1]);
  assert.ok(game().earned > 0);

  at('hire_1', 4);
  assert.equal(status(GROWTH).progress, 0);
  staff().recruit('yara_trovao');
  assert.equal(status(GROWTH).done, true);
  at('evolve_1');
  assert.equal(status(GROWTH).done, false);
  useStaffStore.setState((s) => ({ members: { ...s.members, ana_prado: { ...s.members.ana_prado, stars: 2 } } }));
  assert.equal(status(GROWTH).done, true);
  at('build_1');
  map().setSlot('slot_1', { owned: true, room: 'gym', readyAt: NOW });
  assert.equal(status(GROWTH).done, false, 'em obra ainda não vale');
  map().setSlot('slot_1', { owned: true, room: 'gym', readyAt: null });
  assert.equal(status(GROWTH).done, true);
});

test('missão impossível agora espera: a 4ª cama pede outra cela aberta', () => {
  useGameStore.setState({ bookingLevel: 3 });
  at('booking_3');
  missions().claim(GROWTH);
  assert.equal(ids()[GROWTH], 'reception_5', 'só a cela 1: cabem 3 camas');
  map().unlockZone('cells');
  useGameStore.setState({ receptionLevel: 5 });
  missions().claim(GROWTH);
  assert.equal(ids()[GROWTH], 'beds_4', 'volta quando dá para cumprir');
});

test('save parado na missão da Sala do Chefe, que saiu do jogo, recebe outra', () => {
  const raw = JSON.parse(JSON.stringify(snapshot()));
  raw.missions.activeMissions[GROWTH] = { id: 'chief_office', startedAt: 0 };
  raw.unlockedZones = ['chief_office'];
  applySave(parseSave(JSON.stringify(raw)));
  assert.equal(ids()[GROWTH], 'reception_3');
  assert.ok(hasRoom('chief_office'));
});

test('sempre há três: depois da fila vêm missões sem fim, e a meta cresce até um teto', () => {
  map().unlockStage(4);
  useGameStore.setState({ chapter: LAST_CHAPTER, receptionLevel: 50, bookingLevel: 50, roomItems: itemsAtLevels(40, 40), reputation: 1000, beds: Object.fromEntries(Object.entries(BED_COSTS).map(([id, costs]) => [id, costs.length + 1])) });
  const more = () => {
    const g = game();
    useGameStore.setState({ served: g.served + 1e4, transferred: g.transferred + 1e4, earned: g.earned + 1e7, calls: g.calls + 100, patrols: g.patrols + 100, reputation: g.reputation + 1000 });
    const maxed = Object.fromEntries(EQUIPMENT_IDS.map((id) => [id, EQUIPMENT_MAX]));
    map().zones.forEach((z) => { if (z.slot?.room) map().setSlot(z.id as SupportSlotId, { ...z.slot, levels: maxed }); });
    // Equipe toda contratada e no máximo: sobra a missão que é sempre possível.
    useStaffStore.setState((s) => ({ members: Object.fromEntries(Object.entries(s.members).map(([id, m]) => [id, { ...m, owned: true, stars: 5 }])) }));
  };
  for (let i = 0; i < 180; i++) {
    more();
    [ECONOMY, POLICING, GROWTH].forEach((slot) => missions().claim(slot));
    assert.deepEqual(ids().map((id) => findMission(id)!.category), MISSION_CATEGORIES);
  }
  assert.deepEqual(MISSIONS.filter((m) => !missions().completed.includes(m.id)).map((m) => m.id), ['hire_1', 'evolve_1'], 'com a equipe já no máximo, só estas duas não dão para cumprir');
  assert.equal(game().gems, MISSIONS.reduce((sum, m) => sum + (m.reward.gems ?? 0), 0));
  const [citizens] = REPEATABLES.economy;
  assert.equal(repeatMission('economy', citizens, 500).target, repeatMission('economy', citizens, 10).target);
});

test('todo equipamento tem missão nos níveis 2, 3, 5, 8 e 10, e a Recepção e o Fichamento têm as dos seus itens', () => {
  for (const id of EQUIPMENT_IDS) for (const level of [2, 3, 5, 8, 10]) assert.equal(findMission(equipmentMissionId(id, level))?.target, level);
  const parts = new Set(MISSIONS.map((m) => m.part).filter(Boolean));
  assert.equal(parts.size, 6);
  useGameStore.setState({ receptionLevel: 6, bookingLevel: 6 });
  for (const [id, item] of [['reception_7', 'reception_desks'], ['booking_7', 'booking_desks']] as const) {
    at(id);
    assert.deepEqual([status(GROWTH).progress, status(GROWTH).done], [1, false]);
    useGameStore.setState({ receptionLevel: 7, bookingLevel: 7 });
    assert.equal(status(GROWTH).done, false, 'nível da sala não vale');
    useGameStore.setState({ money: 1e6 });
    game().upgradeRoomItem(item);
    assert.equal(status(GROWTH).done, true, id);
  }
});

test('missão de equipamento espera a sala, respeita a pesquisa e não vem duas vezes seguidas', () => {
  const next = () => { useGameStore.setState({ bookingLevel: 5, money: 1e6 }); at('booking_5'); missions().claim(GROWTH); };
  next();
  assert.notEqual(status(GROWTH).mission.type, 'equipment_level', 'nenhuma sala pronta');
  map().setSlot('slot_1', { owned: true, room: 'armory', readyAt: null });
  useGameStore.setState({ money: 1e6, roomItems: itemsAtLevels(7, 7) });
  at('booking_7');
  missions().claim(GROWTH);
  assert.equal(ids()[GROWTH], 'ammo_safe_2');
  assert.ok(upgradeEquipment('ammo_safe').ok);
  missions().claim(GROWTH);
  assert.notEqual(status(GROWTH).mission.type, 'equipment_level');
  // Bancada e coletes pedem a pesquisa no nível 2.
  const queue = MISSIONS.filter((m) => m.category === 'growth').map((m) => m.id);
  const offer = () => {
    missions().restoreMissions({ activeMissions: [null, null, null], completed: queue.filter((id) => id !== 'workbench_2'), rounds: [0, 0, 0] });
    return ids()[GROWTH];
  };
  assert.notEqual(offer(), 'workbench_2');
  assert.ok(upgradeEquipment('research').ok);
  assert.equal(offer(), 'workbench_2');
});

test('demolir a sala troca a missão do equipamento, e ela volta à fila', () => {
  map().setSlot('slot_1', { owned: true, room: 'kitchen', readyAt: null });
  at('coffee_2');
  assert.equal(ids()[GROWTH], 'coffee_2');
  assert.ok(demolishRoom('slot_1').ok);
  assert.notEqual(status(GROWTH).mission.type, 'equipment_level');
  assert.ok(!missions().completed.includes('coffee_2'));
  at('coffee_2');
  assert.notEqual(ids()[GROWTH], 'coffee_2', 'nem um save antigo a deixa parada');
});
