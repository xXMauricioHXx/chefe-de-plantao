// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BED_COSTS, BOOKING_LEVELS, BOOKING_MAX, CELL_IDS, CUSTODY, ECONOMY, type BookingLevel } from '../src/config/economy.ts';
import { itemsAtLevels, ROOM_ITEMS } from '../src/config/roomItems.ts';
import { cellsIn, FIXTURES, BUS_QUEUE, PATROL, SLOTS } from '../src/config/waypoints.ts';
import { tileIndex } from '../src/store/grid.ts';
import { useGameStore } from '../src/store/gameStore.ts';
import { useMapStore } from '../src/store/mapStore.ts';
import { bus } from '../src/store/bus.ts';
import { distance, isCuffed } from '../src/store/npc.ts';
import { useNpcStore } from '../src/store/npcStore.ts';
import { cellDoor, CELLS } from '../src/components/scene/cellDecor.ts';
import { CELL_DOOR_TIME, isCellOpen } from '../src/systems/cellDoors.ts';
import { findPath } from '../src/systems/pathfinding.ts';

const game = () => useGameStore.getState();
const map = () => useMapStore.getState();
const npcs = () => useNpcStore.getState().npcs;
const detainees = () => npcs().filter((n) => n.kind === 'detainee');
const officers = () => npcs().filter((n) => n.kind === 'officer');
const DT = 1 / 30;
const run = (seconds: number, check: () => void = () => {}) => {
  for (let t = 0; t < seconds; t += DT) {
    useNpcStore.getState().tick(DT, () => 0.4);
    check();
  }
};

const HOLDING = SLOTS.filter((s) => s.type === 'holding').length;

const upgradeBookingTo = (level: BookingLevel) => {
  useGameStore.setState({ money: 1e12 });
  while (game().bookingLevel < level) game().upgradeBooking();
  // Os itens que a sala inteira trazia neste nível.
  const items = itemsAtLevels(1, level);
  for (const id of ['booking_desks', 'booking_officers'] as const) while (game().roomItems[id] < items[id]) game().upgradeRoomItem(id);
};

beforeEach(() => {
  map().resetMap();
  game().resetGame();
  useNpcStore.getState().resetNpcs();
});

test('toda vaga de custódia e o ônibus são alcançáveis, e os móveis bloqueiam', () => {
  upgradeBookingTo(BOOKING_MAX);
  map().unlockStage(3);
  const stops = [...SLOTS.filter((s) => s.guard), ...BUS_QUEUE];
  for (const s of stops) {
    for (const p of [s, s.guard!]) assert.ok(findPath(map().tiles, PATROL[0], p).length > 0, `${p.x}, ${p.z}`);
  }
  for (const f of FIXTURES) {
    for (const t of f.tiles) assert.equal(map().tiles[tileIndex(t.x, t.z)].occupiedBy, f.id);
  }
});

test('o primeiro detento passa por todos os estados e paga $30 e $120', () => {
  // Cadeiras ocupadas: só a custódia mexe no caixa.
  useGameStore.setState({ slots: SLOTS.map((s) => (s.type === 'seat' ? { ...s, occupiedByNpcId: 'outro' } : s)) });
  const seen: string[] = [];
  const money: Record<string, number> = {};
  let first = '';
  run(90, () => {
    if (game().transferred) return;
    first ||= detainees()[0]?.id ?? '';
    const state = npcs().find((n) => n.id === first)?.state;
    if (state && seen.at(-1) !== state) { seen.push(state); money[state] = game().money; }
  });
  assert.deepEqual(seen, ['led_to_bench', 'on_bench', 'escorted_to_booking', 'being_booked', 'escorted_to_cell', 'jailed',
    'ready_for_transfer', 'escorted_to_bus']);
  assert.equal(money.being_booked, ECONOMY.startMoney);
  assert.equal(money.escorted_to_cell, ECONOMY.startMoney + BOOKING_LEVELS[1].reward);
  assert.ok(game().transferred >= 1);
  assert.equal(game().reputation, 0, 'só dinheiro');
  assert.equal(npcs().some((n) => n.id === first), false);
  assert.equal(game().slots.some((s) => s.occupiedByNpcId === first), false, 'a cela ficou presa');
});

test('na escolta, o detento segue perto do policial e só pisa em tile livre', () => {
  let steps = 0;
  run(120, () => {
    for (const o of officers().filter((n) => n.state === 'escorting')) {
      steps++;
      assert.ok(distance(o, o.partner!) < 3.5, `${distance(o, o.partner!)} m em ${o.partner!.state}`);
    }
    for (const d of detainees()) {
      assert.ok(map().tiles[tileIndex(Math.round(d.x), Math.round(d.z))].walkable, `${d.x}, ${d.z} em ${d.state}`);
    }
  });
  assert.ok(steps > 100);
});

test('10 minutos com 1, 3 e 5 celas, de 1 a 3 camas e até o fichamento 40: ninguém trava e ninguém divide cama ou mesa', () => {
  for (const [stage, level, beds] of [[0, 1, 1], [0, 1, 3], [1, 1, 1], [3, 1, 1], [3, 7, 2], [3, 10, 1], [3, 40, 3]] as const) {
    map().unlockStage(stage);
    upgradeBookingTo(level);
    // Delegacia vazia: aqui as camas podem diminuir de um caso para o outro, o que não acontece no jogo.
    useGameStore.setState({ slots: SLOTS, beds: Object.fromEntries(CELL_IDS.map((id) => [id, beds])) });
    useNpcStore.getState().resetNpcs();
    const open = beds * (1 + (stage >= 1 ? cellsIn('cells') : 0) + (stage >= 3 ? cellsIn('cells_south') : 0));
    const since = new Map<string, { state: string; t: number }>();
    const before = game().transferred;
    let t = 0;
    run(600, () => {
      t += DT;
      const jailed = detainees().filter((d) => d.state === 'jailed' || d.state === 'ready_for_transfer');
      assert.ok(jailed.length <= open);
      assert.equal(new Set(jailed.map((d) => `${d.x},${d.z}`)).size, jailed.length);
      const booked = detainees().filter((d) => d.state === 'being_booked');
      assert.ok(booked.length <= ROOM_ITEMS.booking_desks.count(game().roomItems.booking_desks));
      assert.equal(new Set(booked.map((d) => `${d.x},${d.z}`)).size, booked.length);
      assert.ok(detainees().filter((d) => d.state === 'led_to_bench' || d.state === 'on_bench').length <= HOLDING);
      for (const n of npcs().filter((n) => n.kind !== 'citizen')) {
        const last = since.get(n.id);
        if (last?.state !== n.state) since.set(n.id, { state: n.state, t });
        // No banco há fila de verdade: com uma cama só, três esperam a vez.
        else assert.ok(t - last.t < (n.state === 'on_bench' ? 240 : 120), `${n.id} travou em ${n.state}`);
      }
    });
    assert.ok(game().transferred - before >= 7, `${open} camas: ${game().transferred - before}`);
  }
});

test('a porta da cela já está aberta quando o detento passa, e fechada no resto do tempo', () => {
  map().unlockStage(3);
  upgradeBookingTo(BOOKING_MAX);
  useGameStore.setState({ beds: Object.fromEntries(CELL_IDS.map((id) => [id, 3])) });
  const openFor = new Map(CELLS.map((c) => [c.id, 0]));
  const used = new Set<string>();
  let [opened, total] = [0, 0];
  run(400, () => {
    for (const c of CELLS) {
      const door = cellDoor(c);
      const isOpen = isCellOpen(c.id, door, npcs(), game().slots);
      openFor.set(c.id, isOpen ? openFor.get(c.id)! + DT : 0);
      total++;
      if (isOpen) opened++;
      // Meio tile antes ou depois da grade.
      if (!npcs().some((n) => Math.abs(n.x - door.x) < 0.5 && Math.abs(n.z - door.z) < 0.3)) continue;
      used.add(c.id);
      assert.ok(openFor.get(c.id)! >= CELL_DOOR_TIME, `${c.id} aberta há ${openFor.get(c.id)} s`);
    }
  });
  assert.equal(used.size, CELLS.length, 'todas as celas foram usadas');
  assert.ok(opened > 0 && opened / total < 0.4, `aberta ${opened / total} do tempo`);
});

test('fora da cela, o detento está sempre algemado e nunca sozinho no pátio', () => {
  map().unlockStage(3);
  upgradeBookingTo(BOOKING_MAX);
  useGameStore.setState({ beds: Object.fromEntries(CELL_IDS.map((id) => [id, 3])) });
  const seen = new Set<string>();
  run(300, () => {
    for (const d of detainees()) {
      seen.add(d.state);
      const inside = d.state === 'jailed' || d.state === 'ready_for_transfer';
      assert.equal(isCuffed(d), !inside, d.state);
      if (inside || map().tiles[tileIndex(Math.round(d.x), Math.round(d.z))].zoneId !== 'patio') continue;
      const guard = d.partner ?? npcs().find((n) => n.charges?.includes(d));
      assert.ok(guard, `${d.id} sozinho no pátio em ${d.state}`);
    }
  });
  assert.equal(seen.size, 8, [...seen].join());
});

test('os fluxos não se cruzam: detento fora da Recepção, cidadão fora da custódia', () => {
  const zoneAt = (n: { x: number; z: number }) => map().tiles[tileIndex(Math.round(n.x), Math.round(n.z))].zoneId!;
  for (const [stage, level] of [[0, 1], [4, BOOKING_MAX]] as const) {
    map().unlockStage(stage);
    upgradeBookingTo(level);
    const seen = { detainee: new Set<string>(), citizen: new Set<string>() };
    run(300, () => { for (const n of npcs()) if (n.kind === 'citizen' || n.kind === 'detainee') seen[n.kind].add(zoneAt(n)); });
    assert.deepEqual([...seen.citizen].sort(), ['patio', 'reception']);
    assert.deepEqual([...seen.detainee].filter((z) => !['patio', 'booking', 'cells', 'cells_south'].includes(z)), []);
    assert.ok(seen.detainee.has('cells'));
  }
});

test('o ônibus parte a cada 3 embarques, ninguém embarca com ele fora e ele volta à vaga em cerca de 10 s', () => {
  map().unlockStage(3);
  upgradeBookingTo(BOOKING_MAX);
  useGameStore.setState({ beds: Object.fromEntries(CELL_IDS.map((id) => [id, 3])) });
  const home = { x: bus.x, z: bus.z };
  let [phase, moved, trips, away] = [bus.phase as string, 0, 0, 0];
  run(300, () => {
    const now = game().transferred;
    if (phase !== 'parked') assert.equal(now, moved, 'embarcou com o ônibus fora');
    if (phase === 'parked' && bus.phase === 'leaving') { trips++; assert.equal(now, trips * CUSTODY.busSeats); }
    if (bus.phase !== 'parked') away += DT;
    else assert.deepEqual({ x: bus.x, z: bus.z }, home);
    [phase, moved] = [bus.phase, now];
  });
  assert.ok(trips >= 5, String(trips));
  assert.ok(away / trips > 7 && away / trips < 12, String(away / trips));
  useNpcStore.getState().resetNpcs();
  assert.deepEqual([bus.phase, bus.boarded, bus.x], ['parked', 0, home.x]);
});

test('as celas compradas entram em uso; trancadas, não', () => {
  const take = () => ['a', 'b', 'c', 'd'].map((id) => game().reserveSlot('cell', id)?.id);
  assert.deepEqual(take(), ['cell_1', undefined, undefined, undefined]);
  game().resetGame();
  useGameStore.setState({ money: 1500 });
  game().buyZone('cells', { x: 21, z: 21 });
  assert.deepEqual(take(), ['cell_1', undefined, undefined, undefined], 'em obra');
  game().releaseSlots('a');
  map().finishBuilds(Infinity);
  assert.deepEqual(take(), ['cell_1', 'cell_2', 'cell_3', undefined]);
});

test('reiniciar e mudar o mapa no meio da escolta não travam', () => {
  run(14);
  map().unlockStage(1);
  useGameStore.setState({ money: 5000 });
  game().upgradeReception();
  game().upgradeReception();
  run(120);
  assert.ok(game().transferred > 0);
  map().resetMap();
  game().resetGame();
  useNpcStore.getState().resetNpcs();
  assert.equal(detainees().length, 0);
  run(120);
  assert.ok(game().transferred > 0);
});

test('melhorar o fichamento cobra; policiais e mesas comprados chegam na hora', () => {
  const desks = () => {
    const taken = ['a', 'b', 'c', 'd'].filter((id) => game().reserveSlot('booking', id)).length;
    ['a', 'b', 'c', 'd'].forEach((id) => game().releaseSlots(id));
    return taken;
  };
  useGameStore.setState({ money: BOOKING_LEVELS[2].upgradeCost - 1 });
  game().upgradeBooking();
  assert.equal(game().bookingLevel, 1, 'sem dinheiro não sobe');
  useGameStore.setState({ money: BOOKING_LEVELS[2].upgradeCost + 7 });
  game().upgradeBooking();
  assert.deepEqual([game().money, game().bookingLevel], [7, 2]);
  const seen = [3, 4, 6, 7, 9, 10].map((level) => {
    upgradeBookingTo(level);
    run(DT);
    return [level, officers().length, desks()];
  });
  assert.deepEqual(seen, [[3, 2, 1], [4, 3, 1], [6, 3, 1], [7, 4, 2], [9, 4, 2], [10, 5, 3]]);
  assert.equal(new Set(officers().map((o) => o.id)).size, 5);
  for (let l = 2; l <= BOOKING_MAX; l++) {
    const [a, b] = [BOOKING_LEVELS[l - 1], BOOKING_LEVELS[l]];
    assert.ok(b.upgradeCost > a.upgradeCost && b.reward > a.reward && (l > 10 ? b.duration === a.duration : b.duration < a.duration) && b.carInterval <= a.carInterval, `nível ${l}`);
  }
  upgradeBookingTo(BOOKING_MAX);
  const { money } = game();
  game().upgradeBooking();
  assert.equal(game().money, money, 'nível máximo não cobra');
  game().resetGame();
  useNpcStore.getState().resetNpcs();
  assert.deepEqual([game().bookingLevel, officers().length, desks()], [1, 2, 1]);
});

test('melhorar o fichamento no meio das escoltas não trava ninguém', () => {
  map().unlockStage(1);
  run(20);
  upgradeBookingTo(4);
  run(7);
  upgradeBookingTo(BOOKING_MAX);
  const before = game().transferred;
  run(180);
  assert.ok(game().transferred - before >= 5);
});

test('cama extra cobra, abre vaga só naquela cela e para no máximo; cela trancada não aceita', () => {
  const free = () => {
    const taken = Array.from({ length: 20 }, (_, i) => `x${i}`).filter((id) => game().reserveSlot('cell', id));
    taken.forEach((id) => game().releaseSlots(id));
    return taken.length;
  };
  const [second, third] = BED_COSTS.cell_1;
  useGameStore.setState({ money: second - 1 });
  game().addBed('cell_1');
  assert.deepEqual([free(), game().money], [1, second - 1], 'sem dinheiro');
  useGameStore.setState({ money: second + third + BED_COSTS.cell_2[0] });
  game().addBed('cell_2');
  assert.equal(game().beds.cell_2, 1, 'trancada');
  game().addBed('cell_1');
  assert.equal(free(), 2);
  game().addBed('cell_1');
  game().addBed('cell_1');
  assert.deepEqual([free(), game().money], [3, BED_COSTS.cell_2[0]], 'cheia não cobra');
  map().unlockZone('cells');
  game().addBed('cell_2');
  assert.deepEqual([free(), game().money], [6, 0]);
});

test('mais camas rendem mais transferências', () => {
  const moved = (beds: number) => {
    map().resetMap();
    game().resetGame();
    useNpcStore.getState().resetNpcs();
    map().unlockStage(3);
    upgradeBookingTo(10);
    useGameStore.setState({ beds: Object.fromEntries(CELL_IDS.map((id) => [id, beds])) });
    run(400);
    return game().transferred;
  };
  const [one, two] = [moved(1), moved(2)];
  assert.ok(two > one * 1.4, `${one} e ${two}`);
});
