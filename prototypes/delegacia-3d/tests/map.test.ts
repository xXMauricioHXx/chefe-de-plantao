// PROTOTYPE - NOT FOR PRODUCTION
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GRID, ZONES, type ZoneConfig } from '../src/config/zones.ts';
import { buildGrid, cameraBounds, inGrid, tileIndex, validateZones, type GridTile } from '../src/store/grid.ts';
import { useMapStore } from '../src/store/mapStore.ts';

const map = () => useMapStore.getState();
const tile = (x: number, z: number) => map().tiles[tileIndex(x, z)];
beforeEach(() => map().resetMap());

/** Quantos tiles livres não se alcançam a pé a partir da calçada. */
function unreachable(tiles: readonly GridTile[]) {
  const start = tileIndex(6, GRID.zEnd - 1);
  const seen = new Set([start]);
  const queue = [start];
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const { x, z } = tiles[i];
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      const n = tileIndex(nx, nz);
      if (!inGrid(nx, nz) || seen.has(n) || !tiles[n].walkable) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return tiles.filter((t) => t.walkable && !seen.has(tileIndex(t.x, t.z))).length;
}

test('a planta é válida', () => assert.deepEqual(validateZones(ZONES), []));

test('validateZones aponta sobreposição, saída da grade e porta fora da parede', () => {
  const edit = (id: string, change: Partial<ZoneConfig>) => validateZones(ZONES.map((z) => (z.id === id ? { ...z, ...change } : z))).join('\n');
  const gym = ZONES.find((z) => z.id === 'slot_4')!;
  assert.match(edit('slot_4', { bounds: { ...gym.bounds, xEnd: 9 }, doors: [] }), /sobrepõe/);
  assert.match(edit('slot_4', { bounds: { ...gym.bounds, xStart: GRID.xStart - 1 } }), /sai da grade/);
  assert.match(edit('slot_4', { doors: [{ x: 3, z: -4 }] }), /não está em uma parede/);
});

test('estado inicial: cela 1 e Sala do Chefe abertas, cela 2 e slot 1 trancados', () => {
  for (const [x, z] of [[15, 16], [5, 22]]) assert.equal(tile(x, z).walkable, true);
  for (const [x, z] of [[18, 16], [19, 27]]) {
    assert.equal(tile(x, z).locked, true);
    assert.equal(tile(x, z).walkable, false);
  }
});

test('as celas crescem de 1 para 3 e depois 5', () => {
  // Um tile livre dentro de cada cela.
  const cells = [[15, 16], [18, 16], [21, 16], [18, 23], [21, 23]];
  const openCells = () => cells.filter(([x, z]) => tile(x, z).walkable).length;
  const counts = [openCells()];
  for (const stage of [1, 2, 3] as const) {
    map().unlockStage(stage);
    counts.push(openCells());
  }
  assert.deepEqual(counts, [1, 3, 3, 5]);
});

test('unlockZone libera o piso, mantém as paredes e só mexe naquela sala', () => {
  map().unlockZone('slot_1');
  assert.deepEqual({ ...tile(19, 27) }, { x: 19, z: 27, zoneId: 'slot_1', walkable: true, locked: false });
  assert.equal(tile(19, 25).walkable, false);
  assert.equal(tile(19, 25).locked, false);
  assert.equal(tile(17, 27).walkable, true, 'porta');
  assert.equal(tile(16, 10).locked, true, 'slot 2 continua trancado');
  map().unlockZone('interrogation');
  assert.equal(tile(12, 10).walkable, true, 'corredor acompanha');
});

test('unlockStage abre tudo até a etapa e resetMap volta ao início', () => {
  const before = map().tiles;
  map().unlockStage(3);
  assert.ok(map().zones.every((z) => z.isUnlocked === z.requiredStage <= 3));
  map().resetMap();
  assert.deepEqual(map().tiles, before);
});

test('em qualquer ordem de desbloqueio, dá para chegar a pé em todo tile livre', () => {
  const lockable = ZONES.filter((z) => !z.unlockedByDefault).map((z) => z.id);
  for (let mask = 0; mask < 2 ** lockable.length; mask++) {
    const opened = lockable.filter((_, i) => mask & (1 << i));
    const zones = ZONES.map((z) => ({ ...z, isUnlocked: z.unlockedByDefault || opened.includes(z.id) }));
    assert.equal(unreachable(buildGrid(zones)), 0, `abertas: ${opened.join(', ')}`);
  }
});

test('as alas seguem a planta: comando e investigação a oeste, em ordem, e custódia a leste', () => {
  const at = (id: string) => ZONES.find((z) => z.id === id)!.bounds;
  const west = ['reception', 'chief_office', 'slot_radio', 'interrogation', 'slot_detectives', 'slot_evidence', 'slot_4'];
  west.slice(1).forEach((id, i) => assert.equal(at(id).zEnd, at(west[i]).zStart, `${id} encosta em ${west[i]}`));
  assert.ok(at('slot_1').zEnd === at('booking').zStart && at('slot_1').zStart === at('cells_south').zEnd);
});

test('tileIndex e buildGrid concordam em z negativo', () => {
  map().tiles.forEach((t, i) => assert.equal(tileIndex(t.x, t.z), i));
  assert.deepEqual([inGrid(0, GRID.zStart), inGrid(0, GRID.zStart - 1), inGrid(GRID.xStart - 1, 0), inGrid(GRID.xEnd, 0), inGrid(0, GRID.zEnd)], [true, false, false, false, false]);
});

test('os limites da câmera crescem com o mapa', () => {
  assert.equal(cameraBounds(map().zones).zStart, 14);
  map().unlockStage(3);
  assert.equal(cameraBounds(map().zones).zStart, GRID.zStart);
});
