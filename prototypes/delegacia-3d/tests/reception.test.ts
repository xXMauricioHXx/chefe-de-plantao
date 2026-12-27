// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { NPC, RECEPTION_LEVELS, RECEPTION_MAX, type ReceptionLevel } from '../src/config/economy.ts';
import { COUNTERS, PATROL, SLOTS, slotsAtLevel, WAYPOINTS } from '../src/config/waypoints.ts';
import { ZONES } from '../src/config/zones.ts';
import { buildGrid, tileIndex } from '../src/store/grid.ts';
import { useGameStore } from '../src/store/gameStore.ts';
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
    const goals = [...SLOTS.filter((s) => s.unlockedAtLevel <= level && !s.zoneId), ...PATROL, WAYPOINTS.door_wait, WAYPOINTS.exit_point];
    for (const g of goals) assert.ok(findPath(map().tiles, WAYPOINTS.spawn_point, g).length > 0, `${g.x}, ${g.z}`);
    for (const c of COUNTERS) {
      for (const t of c.tiles) assert.equal(map().tiles[tileIndex(t.x, t.z)].occupiedBy, c.unlockedAtLevel <= level ? c.id : undefined);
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
  assert.deepEqual([1, 3, 4, 7, 10].map((l) => slotsAtLevel('seat', l)), [2, 2, 4, 6, 8]);
  assert.deepEqual([1, 6, 7, 10].map((l) => slotsAtLevel('service_desk', l)), [1, 1, 2, 3]);
  for (let l = 2; l <= RECEPTION_MAX; l++) {
    const [a, b] = [RECEPTION_LEVELS[l - 1], RECEPTION_LEVELS[l]];
    assert.ok(b.upgradeCost > a.upgradeCost && b.payment > a.payment && (l > 10 || (b.serviceDuration < a.serviceDuration && b.spawnInterval < a.spawnInterval)), `nível ${l}`);
  }
  useGameStore.setState({ money: 200 });
  game().upgradeReception();
  assert.deepEqual([game().money, game().receptionLevel], [50, 2]);
  game().upgradeReception();
  assert.deepEqual([game().money, game().receptionLevel], [50, 2], 'sem dinheiro não sobe');
  upgradeTo(RECEPTION_MAX);
  const { money } = game();
  game().upgradeReception();
  assert.equal(game().money, money, 'nível máximo não cobra');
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
  assert.ok(game().reputation > 0);
  assert.equal(game().money, 500 + 25 * game().reputation);
});

test('em 5 minutos por nível: vagas nunca se repetem, ninguém trava e a fila não estoura', () => {
  for (const level of [1, 4, 7, 10]) {
    upgradeTo(level);
    const ages = new Map<string, number>();
    const [, warnings] = silenced(() => run(300, () => {
      const held = game().slots.filter((s) => s.occupiedByNpcId);
      assert.ok(held.every((s) => s.unlockedAtLevel <= level));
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
  assert.deepEqual([isOpen(), game().money], [true, 10]);
});

test('o jogo dura: chegar ao nível máximo custa muitas horas de renda', () => {
  // 34,8 atendimentos por minuto foi medido com a Recepção no nível 10; daí em diante só o valor muda.
  let minutes = 0;
  for (let l = 11; l <= RECEPTION_MAX; l++) minutes += RECEPTION_LEVELS[l].upgradeCost / (34.8 * RECEPTION_LEVELS[l - 1].payment);
  assert.ok(minutes / 60 > 40, `${Math.round(minutes / 60)} h`);
  // Nenhum nível sozinho pode virar uma parede.
  for (let l = 11; l <= RECEPTION_MAX; l++) assert.ok(RECEPTION_LEVELS[l].upgradeCost / RECEPTION_LEVELS[l - 1].upgradeCost < 1.35, `nível ${l}`);
});
