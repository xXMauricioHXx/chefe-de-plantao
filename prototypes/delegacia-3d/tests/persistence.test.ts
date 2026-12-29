// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMY } from '../src/config/economy.ts';
import { COUNTERS } from '../src/config/waypoints.ts';
import { tileIndex } from '../src/store/grid.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { missionStatus, useMissionStore } from '../src/store/missionStore.ts';
import { useNpcStore } from '../src/store/npcStore.ts';
import { startClock } from '../src/systems/gameClock.ts';
import { useCaseStore } from '../src/store/caseStore.ts';
import { useDispatchStore } from '../src/store/dispatchStore.ts';
import { useFleetStore } from '../src/store/fleetStore.ts';
import { useMonetizationStore } from '../src/store/monetizationStore.ts';
import { useStaffStore } from '../src/store/staffStore.ts';
import { applySave, resetSave, SAVE_KEY, snapshot, startPersistence } from '../src/systems/persistence.ts';
import { parseSave, SAVE_VERSION } from '../src/systems/saveFormat.ts';

const fakeStorage = (text?: string) => {
  const items = new Map<string, string>(text === undefined ? [] : [[SAVE_KEY, text]]);
  let writes = 0;
  return {
    items,
    writes: () => writes,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => { writes++; items.set(k, v); },
    removeItem: (k: string) => { items.delete(k); },
  };
};
/** Formato 1, da Fase 4: sem `version`, com as salas que hoje são slots. */
const SAVE = {
  money: 1234, gems: 45, reputation: 67, receptionLevel: 3, bookingLevel: 2, served: 50, transferred: 9,
  unlockedZones: ['cells', 'armory'], currentMissionIndex: 4, currentMissionProgress: 6,
};

beforeEach(() => applySave(null));

test('save da Fase 4 é convertido e restaura tudo, inclusive móveis, policiais e progresso da missão', () => {
  const stop = startPersistence(fakeStorage(JSON.stringify(SAVE)));
  stop();
  const { currentMissionIndex, currentMissionProgress, ...kept } = SAVE;
  assert.deepEqual(snapshot(), {
    ...snapshot(), ...kept, version: SAVE_VERSION, receptionLevel: 7, bookingLevel: 4, orderPoints: 0, xp: 0, unlockedZones: ['cells'],
    slots: { slot_1: { owned: true, room: 'armory', readyAt: null, paid: 1500 } },
  });
  const { tiles, zones } = useMapStore.getState();
  const [t] = COUNTERS[1].tiles;
  assert.equal(tiles[tileIndex(t.x, t.z)].occupiedBy, 'counter_2');
  assert.equal(tiles[tileIndex(18, 16)].walkable, true, 'cela 2 aberta');
  assert.equal(useNpcStore.getState().npcs.length, 3);
  const { activeMissions, completed } = useMissionStore.getState();
  assert.deepEqual(completed, ['citizens_1', 'detainees_1', 'reception_3', 'cells_2_3'].slice(0, currentMissionIndex));
  assert.deepEqual(activeMissions.map((m) => m.id), ['citizens_2', 'calls_1', 'booking_3']);
  assert.equal(missionStatus(activeMissions[0], { game: useGameStore.getState(), zones, members: useStaffStore.getState().members }).progress, currentMissionProgress);
});

test('save quebrado, antigo ou sem sentido é ignorado e o jogo começa do zero', () => {
  const bad = ['', '{', 'null', '[]', '42', '{"money":5}', JSON.stringify({ ...SAVE, money: -1 }), JSON.stringify({ ...SAVE, money: 'x' }),
    JSON.stringify({ ...SAVE, receptionLevel: 9 }), JSON.stringify({ ...SAVE, unlockedZones: 'cells' })];
  for (const text of bad) {
    assert.equal(parseSave(text), null, text);
    startPersistence(fakeStorage(text))();
    assert.equal(useGameStore.getState().money, ECONOMY.startMoney);
  }
});

test('níveis das salas: o formato 2 é convertido, o atual vai até 10 e fora disso o save é recusado', () => {
  const levels = (version: number, receptionLevel: number, bookingLevel: number) => {
    const save = parseSave(JSON.stringify({ ...SAVE, version, receptionLevel, bookingLevel }));
    return save && [save.receptionLevel, save.bookingLevel];
  };
  assert.deepEqual([levels(2, 1, 1), levels(2, 2, 3), levels(3, 3, 10), levels(4, 8, 9)], [[1, 1], [4, 7], [3, 10], [8, 9]]);
  assert.deepEqual([levels(2, 4, 1), levels(3, 51, 1), levels(3, 1, 0), levels(3, 1.5, 1)], [null, null, null, null]);
});

test('save de quando a sala melhorava inteira ganha os itens do nível dele; o atual guarda cada item', () => {
  const items = (reception: number, booking: number, roomItems?: unknown) => {
    const save = parseSave(JSON.stringify({ ...SAVE, version: 4, receptionLevel: reception, bookingLevel: booking, roomItems }))!;
    return [save.roomItems.reception_desks, save.roomItems.reception_seats, save.roomItems.booking_desks, save.roomItems.booking_officers];
  };
  assert.deepEqual([items(1, 1), items(7, 4), items(10, 10), items(50, 50)], [[1, 1, 1, 1], [2, 3, 1, 2], [3, 4, 3, 4], [3, 4, 3, 7]]);
  const own = { reception_desks: 1, reception_seats: 4, booking_desks: 2, booking_officers: 1 };
  assert.deepEqual(items(10, 10, own), [1, 4, 2, 1], 'nível alto não dá item que não foi comprado');
  assert.deepEqual(items(10, 10, { ...own, booking_desks: 9, reception_desks: 'x' }), [3, 4, 3, 1], 'inválido volta ao do nível');
  useGameStore.setState({ roomItems: own });
  applySave(parseSave(JSON.stringify(snapshot())));
  assert.deepEqual(useGameStore.getState().roomItems, own);
  assert.equal(useNpcStore.getState().npcs.length, 2);
});

test('sala que não existe mais é ignorada; o resto do save vale', () => {
  const save = parseSave(JSON.stringify({ ...SAVE, unlockedZones: ['cells', 'sauna'], currentMissionIndex: 999 }))!;
  assert.deepEqual(save.unlockedZones, ['cells']);
  applySave(save);
  assert.deepEqual(useMissionStore.getState().activeMissions.map((m) => m.id), ['earn_1', 'calls_1', 'beds_4'], 'terminou a lista antiga: segue com o que não existia');
});

test('várias mudanças seguidas viram uma gravação', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const storage = fakeStorage();
  const stop = startPersistence(storage);
  for (let i = 0; i < 20; i++) useGameStore.getState().credit({ money: 10, gems: 1 });
  assert.equal(storage.writes(), 0);
  t.mock.timers.tick(1000);
  assert.equal(storage.writes(), 1);
  assert.equal(parseSave(storage.items.get(SAVE_KEY)!)!.gems, 20);
  useGameStore.getState().reserveSlot('seat', 'x');
  t.mock.timers.tick(1000);
  assert.equal(storage.writes(), 1, 'NPC sentando não muda o save');
  stop();
});

test('resetar apaga o save, volta ao começo e não regrava sozinho', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const storage = fakeStorage(JSON.stringify(SAVE));
  const stop = startPersistence(storage);
  useGameStore.getState().credit({ money: 10 });
  resetSave(storage);
  t.mock.timers.tick(5000);
  assert.equal(storage.items.has(SAVE_KEY), false);
  assert.deepEqual([useGameStore.getState().money, useMissionStore.getState().activeMissions[0].id, snapshot().unlockedZones], [ECONOMY.startMoney, 'citizens_1', []]);
  stop();
});

test('armazenamento que lança erro não derruba o jogo', (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const broken = () => { throw new Error('bloqueado'); };
  const storage = { getItem: broken, setItem: broken, removeItem: broken };
  const stop = startPersistence(storage);
  useGameStore.getState().credit({ money: 10 });
  t.mock.timers.tick(1000);
  resetSave(storage);
  assert.equal(useGameStore.getState().money, ECONOMY.startMoney);
  stop();
});

/** Deixa uma parte de cada sistema em andamento. */
function busyGame() {
  const now = Date.now();
  useMapStore.getState().setSlot('slot_1', { owned: true, room: 'kitchen', readyAt: now + 60_000 });
  useGameStore.getState().credit({ orderPoints: 7, xp: 9 });
  assert.ok(useDispatchStore.getState().startPatrol('vehicle_1', ['ana_prado', 'beto_lima']).ok);
  useCaseStore.getState().receiveCase('missing_bikes');
  useCaseStore.getState().acceptCase('missing_bikes');
  assert.ok(useCaseStore.getState().startStep('missing_bikes', ['carla_nunes', 'davi_rocha'], 'vehicle_2').ok);
  useStaffStore.getState().recruit('yara_trovao');
  useStaffStore.getState().addWildcards(3);
  useMonetizationStore.getState().registerAd('speed_build');
}

test('formato atual guarda obra, equipe, frota, patrulha, caso e anúncios', () => {
  busyGame();
  const before = snapshot();
  const save = parseSave(JSON.stringify(before));
  applySave(null);
  assert.notDeepEqual(snapshot(), before);
  applySave(save);
  assert.deepEqual(snapshot(), before);
});

test('uma parte quebrada recomeça sozinha, sem perder as outras', () => {
  busyGame();
  for (const part of ['staff', 'fleet', 'dispatch', 'cases', 'ads'] as const) {
    const before = snapshot();
    const save = parseSave(JSON.stringify({ ...before, [part]: { lixo: true } }))!;
    assert.equal(save[part], undefined, part);
    applySave(save);
    assert.equal(useGameStore.getState().orderPoints, 7, part);
    applySave(before);
  }
});

test('ninguém fica preso em tarefa que sumiu do save, nem tarefa sem equipe', () => {
  busyGame();
  const before = snapshot();
  applySave({ ...before, dispatch: undefined });
  assert.equal(useStaffStore.getState().members.ana_prado.status, 'idle');
  assert.equal(useFleetStore.getState().vehicles[0].status, 'parked');
  assert.equal(useStaffStore.getState().members.carla_nunes.status, 'in_operation', 'o caso continua');
  applySave({ ...before, staff: undefined });
  assert.deepEqual(useDispatchStore.getState().patrols, []);
  assert.equal(useCaseStore.getState().records[0].running, null);
  assert.ok(useFleetStore.getState().vehicles.every((v) => v.status === 'parked'));
});

test('sala repetida em dois slots é aceita só uma vez', () => {
  const slot = { owned: true, room: 'gym', readyAt: null };
  const save = parseSave(JSON.stringify({ ...snapshot(), slots: { slot_1: slot, slot_2: slot } }))!;
  assert.deepEqual(save.slots, { slot_1: slot, slot_2: { owned: true, room: null, readyAt: null } });
});

test('as regras novas também disparam a gravação automática', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 });
  const storage = fakeStorage();
  const stops = [startPersistence(storage), startClock()];
  t.mock.timers.tick(1000);
  const writes = storage.writes();
  useStaffStore.getState().addWildcards(1);
  t.mock.timers.tick(1000);
  assert.equal(storage.writes(), writes + 1);
  t.mock.timers.tick(5000);
  assert.equal(storage.writes(), writes + 1, 'relógio parado não regrava');
  stops.forEach((stop) => stop());
});

test('missões ativas, histórico e contagens voltam iguais; espaço quebrado recebe uma nova', () => {
  useGameStore.setState({ beds: { ...useGameStore.getState().beds, cell_1: 3 }, served: 7, calls: 2, patrols: 1, earned: 400 });
  useMissionStore.getState().claim(0);
  useGameStore.getState().tally({ earned: 250 });
  const before = snapshot();
  applySave(null);
  applySave(parseSave(JSON.stringify(before)));
  assert.deepEqual(snapshot(), before);
  assert.deepEqual([before.missions.activeMissions[0], before.missions.completed], [{ id: 'earn_1', startedAt: 400 }, ['citizens_1']]);

  const [first, , third] = before.missions.activeMissions;
  const bad = [{ activeMissions: [first, { id: 'sauna', startedAt: 0 }, third] }, { activeMissions: [first, first, third] }, { activeMissions: [first] }, { activeMissions: 'x', completed: 3, rounds: [1] }];
  for (const change of bad) {
    applySave(parseSave(JSON.stringify({ ...before, missions: { ...before.missions, ...change } })));
    assert.equal(useMissionStore.getState().activeMissions[1].id, 'detainees_1');
    assert.equal(useMissionStore.getState().activeMissions.length, 3);
  }
  // Camas inválidas ou de um save sem elas voltam a uma.
  assert.deepEqual([parseSave(JSON.stringify({ ...before, beds: { cell_1: 9, cell_2: 2 } }))!.beds, parseSave(JSON.stringify({ ...before, beds: undefined }))!.beds].map((b) => [b.cell_1, b.cell_2, b.cell_5]), [[1, 2, 1], [1, 1, 1]]);
  // Contagem menor que o início da missão: não pode ficar impossível.
  applySave(parseSave(JSON.stringify({ ...before, earned: 0 })));
  assert.equal(useMissionStore.getState().activeMissions[0].startedAt, 0);
});
