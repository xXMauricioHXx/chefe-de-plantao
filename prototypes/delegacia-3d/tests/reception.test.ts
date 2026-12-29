// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKING_LEVELS, NPC, RECEPTION_LEVELS, RECEPTION_MAX, type ReceptionLevel } from '../src/config/economy.ts';
import { desksBeforeSeats, itemsAtLevels, maxStep, nextStepCost, ROOM_ITEMS, spawnInterval } from '../src/config/roomItems.ts';
import { COUNTERS, PATROL, SLOTS, WAYPOINTS } from '../src/config/waypoints.ts';
import { ZONES } from '../src/config/zones.ts';
import { buildGrid, tileIndex } from '../src/store/grid.ts';
import { slotOwned, useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { useNpcStore } from '../src/store/npcStore.ts';
import { findPath } from '../src/systems/pathfinding.ts';

const game = () => useGameStore.getState();
const map = () => useMapStore.getState();
const npcs = () => useNpcStore.getState().npcs;
const citizens = () => npcs().filter((n) => n.kind === 'citizen');
const DT = 1 / 30;
/** Avança a simulação e chama `check` a cada passo. */
const run = (seconds: number, check: () => void = () => {}) => {
  for (let t = 0; t < seconds; t += DT) {
    useNpcStore.getState().tick(DT, () => 0.4);
    check();
  }
};
const upgradeTo = (level: ReceptionLevel) => {
  useGameStore.setState({ money: 1e12 });
  while (game().receptionLevel < level) game().upgradeReception();
  // Os itens que a sala inteira trazia neste nível.
  const items = itemsAtLevels(level, 1);
  for (const id of ['reception_desks', 'reception_seats'] as const) while (game().roomItems[id] < items[id]) game().upgradeRoomItem(id);
};
const silenced = <T>(fn: () => T): [T, number] => {
  const original = console.warn;
  let warnings = 0;
  console.warn = () => { warnings++; };
  try { return [fn(), warnings]; } finally { console.warn = original; }
};

beforeEach(() => {
  map().resetMap();
  game().resetGame();
  useNpcStore.getState().resetNpcs();
});

test('A* contorna paredes, não corta quinas e usa só tiles livres', () => {
  const path = findPath(map().tiles, WAYPOINTS.spawn_point, { x: 11, z: 21 });
  assert.deepEqual(path[0], WAYPOINTS.spawn_point);
  assert.deepEqual(path.at(-1), { x: 11, z: 21 });
  const free = (x: number, z: number) => map().tiles[tileIndex(x, z)].walkable;
  path.slice(1).forEach((p, i) => {
    const a = path[i];
    assert.ok(free(p.x, p.z));
    assert.ok(Math.max(Math.abs(p.x - a.x), Math.abs(p.z - a.z)) === 1);
    assert.ok(free(p.x, a.z) && free(a.x, p.z), 'quina cortada');
  });
});

test('A* sem caminho devolve [] com aviso; no próprio tile devolve só ele', () => {
  const [path, warnings] = silenced(() => findPath(map().tiles, WAYPOINTS.spawn_point, { x: 18, z: 16 }));
  assert.deepEqual(path, []);
  assert.equal(warnings, 1);
  assert.deepEqual(findPath(map().tiles, { x: 6, z: 40 }, { x: 6, z: 40 }), [{ x: 6, z: 40 }]);
});

test('em todos os níveis, vagas e ronda são alcançáveis e o balcão bloqueia', () => {
  for (let level = 1; level <= RECEPTION_MAX; level++) {
    upgradeTo(level);
    const goals = [...SLOTS.filter((s) => slotOwned(s, game().roomItems) && !s.zoneId), ...PATROL, WAYPOINTS.door_wait, WAYPOINTS.exit_point];
    for (const g of goals) assert.ok(findPath(map().tiles, WAYPOINTS.spawn_point, g).length > 0, `${g.x}, ${g.z}`);
    for (const c of COUNTERS) {
      for (const t of c.tiles) assert.equal(map().tiles[tileIndex(t.x, t.z)].occupiedBy, c.step <= game().roomItems.reception_desks ? c.id : undefined);
    }
  }
});

test('desbloquear uma sala mantém os móveis na grade', () => {
  map().unlockStage(4);
  const { x, z } = COUNTERS[0].tiles[0];
  assert.equal(map().tiles[tileIndex(x, z)].walkable, false);
  assert.equal(buildGrid(ZONES)[tileIndex(x, z)].walkable, true);
});

test('tabela de níveis e custo da melhoria', () => {
  assert.deepEqual([1, 2, 3, 4].map(ROOM_ITEMS.reception_seats.count), [2, 4, 6, 8]);
  assert.deepEqual([1, 2, 3].map(ROOM_ITEMS.reception_desks.count), [1, 2, 3]);
  assert.deepEqual([1, 2, 3, 4].map(spawnInterval), [4, 3, 2, 1.5]);
  for (let l = 2; l <= RECEPTION_MAX; l++) {
    const [a, b] = [RECEPTION_LEVELS[l - 1], RECEPTION_LEVELS[l]];
    assert.ok(b.upgradeCost > a.upgradeCost && b.payment > a.payment && (l > 10 || b.serviceDuration < a.serviceDuration), `nível ${l}`);
  }
  useGameStore.setState({ money: RECEPTION_LEVELS[2].upgradeCost + 50 });
  game().upgradeReception();
  assert.deepEqual([game().money, game().receptionLevel], [50, 2]);
  game().upgradeReception();
  assert.deepEqual([game().money, game().receptionLevel], [50, 2], 'sem dinheiro não sobe');
  upgradeTo(RECEPTION_MAX);
  const { money } = game();
  game().upgradeReception();
  assert.equal(game().money, money, 'nível máximo não cobra');
});

test('cada item se compra sozinho: cobra o preço dele, não mexe nos outros e para no máximo', () => {
  for (const id of ['reception_desks', 'reception_seats', 'booking_desks', 'booking_officers'] as const) {
    game().resetGame();
    const before = game().roomItems;
    const cost = nextStepCost(id, 1)!;
    useGameStore.setState({ money: cost - 1 });
    game().upgradeRoomItem(id);
    assert.deepEqual([game().money, game().roomItems], [cost - 1, before], 'sem dinheiro não compra');
    useGameStore.setState({ money: cost + 5 });
    game().upgradeRoomItem(id);
    assert.deepEqual([game().money, game().roomItems, game().receptionLevel, game().bookingLevel], [5, { ...before, [id]: 2 }, 1, 1]);
    useGameStore.setState({ money: 1e12 });
    for (let i = 0; i < 10; i++) game().upgradeRoomItem(id);
    assert.equal(game().roomItems[id], maxStep(id));
    assert.equal(game().money, 1e12 - ROOM_ITEMS[id].costs.slice(1).reduce((sum: number, c) => sum + c, 0));
  }
});

test('soma dos preços até o nível 10, com os itens', () => {
  const total = (levels: Record<number, { upgradeCost: number }>, room: string) => {
    const items = itemsAtLevels(10, 10);
    const bought = Object.entries(ROOM_ITEMS).filter(([, i]) => i.room === room)
      .flatMap(([id, i]) => (i.costs as readonly number[]).slice(0, items[id as keyof typeof items] - 1)).reduce((a, b) => a + b, 0);
    return bought + Array.from({ length: 10 }, (_, i) => levels[i + 1].upgradeCost).reduce((a, b) => a + b, 0);
  };
  assert.deepEqual([total(RECEPTION_LEVELS, 'reception'), total(BOOKING_LEVELS, 'booking')], [239_390, 412_550]);
});

test('cadeira só é recomendada com balcões que deem conta, mas a compra continua livre', () => {
  const needed = (desks: number, seats: number) => desksBeforeSeats({ ...game().roomItems, reception_desks: desks, reception_seats: seats });
  assert.deepEqual([needed(1, 1), needed(2, 1), needed(2, 2), needed(2, 3), needed(3, 3), needed(1, 4)], [2, null, null, 3, null, null]);
  useGameStore.setState({ money: 1e6 });
  game().upgradeRoomItem('reception_seats');
  assert.equal(game().roomItems.reception_seats, 2);
});

test('o primeiro cidadão passa por todos os estados e paga $25', () => {
  // Sem celas, a custódia não rende e o caixa mostra só a recepção.
  useGameStore.setState({ slots: SLOTS.map((s) => (s.type === 'cell' ? { ...s, occupiedByNpcId: 'outro' } : s)) });
  const seen: string[] = [];
  let first = '';
  run(40, () => {
    first ||= citizens()[0]?.id ?? '';
    const state = npcs().find((n) => n.id === first)?.state;
    if (state && seen.at(-1) !== state) seen.push(state);
  });
  assert.deepEqual(seen, ['spawning', 'walking_to_seat', 'waiting', 'walking_to_desk', 'being_served', 'leaving']);
  assert.equal(npcs().some((n) => n.id === first), false);
  assert.ok(game().served > 0);
  assert.deepEqual([game().money, game().reputation], [500 + 25 * game().served, 0], 'só dinheiro');
});

test('em 5 minutos por nível: vagas nunca se repetem, ninguém trava e a fila não estoura', () => {
  for (const level of [1, 4, 7, 10]) {
    upgradeTo(level);
    const ages = new Map<string, number>();
    const [, warnings] = silenced(() => run(300, () => {
      const held = game().slots.filter((s) => s.occupiedByNpcId);
      assert.ok(held.every((s) => slotOwned(s, game().roomItems)));
      assert.ok(held.every((s) => npcs().some((n) => n.id === s.occupiedByNpcId)), 'vaga presa por quem já saiu');
      const still = citizens().filter((n) => n.state === 'waiting' || n.state === 'being_served');
      assert.equal(new Set(still.map((n) => `${n.x},${n.z}`)).size, still.length, 'dois no mesmo lugar');
      assert.ok(citizens().filter((n) => n.state === 'spawning').length <= 1);
      assert.ok(citizens().length <= 20);
      for (const n of citizens()) {
        ages.set(n.id, (ages.get(n.id) ?? 0) + DT);
        assert.ok(ages.get(n.id)! < 90, `${n.id} travou em ${n.state}`);
      }
    }));
    assert.equal(warnings, 0);
  }
});

test('sem cadeira, espera na porta e desiste sem pagar', () => {
  const filler = SLOTS.map((s) => ({ ...s, occupiedByNpcId: 'outro' }));
  useGameStore.setState({ slots: filler });
  run(1);
  const [npc] = citizens();
  run(NPC.doorPatience - 1);
  assert.deepEqual([npc.state, npc.x, npc.z], ['spawning', WAYPOINTS.door_wait.x, WAYPOINTS.door_wait.z]);
  run(1);
  assert.equal(npc.state, 'leaving');
  assert.equal(game().money, 500);
});

test('melhorar com gente andando sobre o balcão novo não trava ninguém', () => {
  const officer = npcs()[0];
  Object.assign(officer, { x: 4, z: 28, state: 'patrolling', path: [{ x: 5, z: 28 }, { x: 9, z: 31 }] });
  upgradeTo(RECEPTION_MAX);
  const [, warnings] = silenced(() => run(10));
  assert.equal(warnings, 0);
  assert.equal(map().tiles[tileIndex(Math.round(officer.x), Math.round(officer.z))].walkable, true);
});

test('comprar sala cobra o preço; sem dinheiro não faz nada; repetir não cobra de novo', () => {
  const at = { x: 20.5, z: 21 };
  const isOpen = () => map().zones.find((z) => z.id === 'cells')!.isUnlocked;
  const cost = ZONES.find((z) => z.id === 'cells')!.unlockCost;
  useGameStore.setState({ money: cost - 1 });
  game().buyZone('cells', at);
  assert.deepEqual([isOpen(), game().money, game().popups.length], [false, cost - 1, 0]);
  useGameStore.setState({ money: cost + 10 });
  game().buyZone('cells', at);
  game().buyZone('cells', at);
  assert.deepEqual([isOpen(), game().money], [false, 10], 'em obra');
  assert.ok(map().zones.find((z) => z.id === 'cells')!.readyAt! > Date.now());
  map().finishBuilds(Infinity);
  assert.equal(isOpen(), true);
});

test('o jogo dura: chegar ao nível máximo custa muitas horas de renda', () => {
  // 34,8 atendimentos por minuto foi medido com a Recepção no nível 10; daí em diante só o valor muda.
  let minutes = 0;
  for (let l = 11; l <= RECEPTION_MAX; l++) minutes += RECEPTION_LEVELS[l].upgradeCost / (34.8 * RECEPTION_LEVELS[l - 1].payment);
  assert.ok(minutes / 60 > 40, `${Math.round(minutes / 60)} h`);
  // Nenhum nível sozinho pode virar uma parede.
  for (let l = 11; l <= RECEPTION_MAX; l++) assert.ok(RECEPTION_LEVELS[l].upgradeCost / RECEPTION_LEVELS[l - 1].upgradeCost < 1.35, `nível ${l}`);
});
